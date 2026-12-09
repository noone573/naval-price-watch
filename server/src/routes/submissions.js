import { Router } from 'express';
import { groupById, productLabel } from '@npw/shared/catalog.js';
import { validatePriceValues, priceKeyFor } from '@npw/shared/validate.js';
import { isoDate, weekIndex, weekOfIso } from '@npw/shared/dates.js';
import { Product, Submission, FieldRecord, Market, Vendor, getSettings, newId } from '../models/index.js';
import { priceContext } from '../services/pricing.js';
import { HttpError, requireAdmin, requireVendor, audit } from '../middleware/auth.js';

const r = Router();
const str = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

async function resolveProduct(req, errors) {
  const c = req.body.custom;
  if (!c) {
    const p = await Product.findById(str(req.body.productId, 120));
    if (!p || !p.active) throw new HttpError(400, 'Choose an active product.');
    return { product: p, create: null };
  }
  const g = groupById(str(c.groupId, 20)); if (!g) throw new HttpError(400, 'Choose a commodity group.');
  const name = str(c.name, 60); const subgroup = str(c.subgroup, 60); const unit = str(c.unit, 20);
  const inGroup = await Product.find({ groupId: g.id }).lean();
  const subs = [...new Set(inGroup.map((x) => x.subgroup).filter(Boolean))];
  if (!name) errors.cname = 'Enter the variety name.';
  else if (inGroup.some((x) => norm(x.name) === norm(name))) errors.cname = 'This variety already exists in the list - go back and select it.';
  if (subs.length && !subs.includes(subgroup)) errors.csub = 'Choose a subgroup.';
  if (!(await getSettings()).units.includes(unit)) errors.cunit = 'Choose a unit.';
  return { product: null, create: { _id: `${g.id}:custom-${norm(name).replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 6)}`, name, subgroup, groupId: g.id, unit, base: 0, active: true, custom: true } };
}

async function priceEntry(req, extraChecks) {
  const errors = {};
  const { product, create } = await resolveProduct(req, errors);
  const groupId = product?.groupId || create.groupId;
  const { values, errors: vErrors } = validatePriceValues(groupId, req.body.values);
  Object.assign(errors, vErrors);
  await extraChecks?.(errors);
  if (Object.keys(errors).length) throw new HttpError(400, `Please fix ${Object.keys(errors).length} field${Object.keys(errors).length > 1 ? 's' : ''}. Nothing has been saved.`, { errors });
  let p = product;
  if (create) { p = await Product.create(create); await audit(req, 'Added custom variety', `${groupById(groupId).name} - ${p.name}`); }
  return { p, values, price: values[priceKeyFor(groupId)] };
}

r.post('/submissions', requireVendor, async (req, res) => {
  const { p, values, price } = await priceEntry(req);
  const today = new Date();
  const s = await Submission.create({ vendorId: req.user.id, productId: p.id, groupId: p.groupId, price, values, date: isoDate(today), week: weekIndex(today), status: 'pending', origin: 'vendor' });
  const ctx = await priceContext(); const dev = ctx.deviation(s); const thr = (await getSettings()).anomalyThreshold;
  await audit(req, 'Submitted price', `${groupById(p.groupId).short} - ${productLabel(p)} ₱${price.toFixed(2)}${dev != null && Math.abs(dev) > thr ? ' (flagged)' : ''}`);
  res.status(201).json({ submission: s, product: p, deviation: dev });
});

r.get('/vendor/submissions', requireVendor, async (req, res) => {
  const subs = await Submission.find({ vendorId: req.user.id }).sort({ createdAt: -1 }).lean();
  const products = new Map((await Product.find({ _id: { $in: [...new Set(subs.map((s) => s.productId))] } }).lean()).map((p) => [p._id, p]));
  res.json({ submissions: subs.map(({ _id, ...s }) => { const p = products.get(s.productId); return { id: _id, ...s, product: p ? { id: p._id, name: p.name, subgroup: p.subgroup, groupId: p.groupId, unit: p.unit, active: p.active } : null }; }) });
});

export async function decorate(subs) {
  const ctx = await priceContext();
  const vendors = new Map((await Vendor.find({ _id: { $in: [...new Set(subs.map((s) => s.vendorId))] } }).lean()).map((v) => [v._id, v]));
  return subs.map(({ _id, ...s }) => {
    const p = ctx.byId.get(s.productId); const v = vendors.get(s.vendorId);
    return { id: _id, ...s, deviation: ctx.deviation(s), reference: ctx.referenceFor(s),
      product: p ? { id: p._id, name: p.name, subgroup: p.subgroup, groupId: p.groupId, unit: p.unit } : null,
      vendor: v ? { id: v._id, business: v.business, name: v.name, stall: v.stall } : null };
  });
}

r.get('/submissions', requireAdmin, async (req, res) => {
  const filter = {};
  if (req.query.vendorId) filter.vendorId = str(req.query.vendorId, 40);
  if (['pending', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
  let q = Submission.find(filter).sort({ createdAt: -1 });
  if (req.query.limit) q = q.limit(Math.min(500, Number(req.query.limit) || 50));
  res.json({ submissions: await decorate(await q.lean()) });
});

r.get('/submissions/:id', requireAdmin, async (req, res) => {
  const s = await Submission.findById(req.params.id).lean(); if (!s) throw new HttpError(404, 'Submission not found.');
  res.json({ submission: (await decorate([s]))[0] });
});

r.post('/submissions/review', requireAdmin, async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map((x) => str(x, 40)).slice(0, 500) : [];
  const status = req.body.status; const note = str(req.body.note, 300);
  if (!ids.length) throw new HttpError(400, 'Select at least one submission.');
  if (!['approved', 'rejected'].includes(status)) throw new HttpError(400, 'Unknown review decision.');
  if (status === 'rejected' && note.length < 10) throw new HttpError(400, 'Please give a reason of at least 10 characters.', { errors: { note: 'Please give a reason of at least 10 characters.' } });
  const subs = await Submission.find({ _id: { $in: ids } });
  for (const s of subs) {
    Object.assign(s, { status, reviewNote: status === 'rejected' ? note : '', reviewedBy: req.user.name, reviewedAt: new Date() });
    await s.save();
    const p = await Product.findById(s.productId).lean(); const v = await Vendor.findById(s.vendorId).lean();
    await audit(req, status === 'approved' ? 'Approved vendor submission' : 'Rejected vendor submission', `${p ? groupById(p.groupId).short + ' - ' + productLabel(p) : s.productId} (Stall ${v?.stall})`);
  }
  res.json({ updated: subs.length });
});

r.get('/field-records', requireAdmin, async (req, res) => {
  const list = await FieldRecord.find().sort({ createdAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 10)).lean();
  const products = new Map((await Product.find({ _id: { $in: list.map((x) => x.productId) } }).lean()).map((p) => [p._id, p]));
  const markets = new Map((await Market.find().lean()).map((m) => [m._id, m]));
  res.json({ records: list.map(({ _id, ...x }) => { const p = products.get(x.productId); return { id: _id, ...x, productName: p ? productLabel(p) : x.productId, unit: p?.unit, marketName: markets.get(x.marketId)?.name || '' }; }) });
});

r.post('/field-records', requireAdmin, async (req, res) => {
  const date = str(req.body.date, 10); const collector = str(req.body.collector, 80); const marketId = str(req.body.marketId, 40);
  let market;
  const { p, values, price } = await priceEntry(req, async (errors) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.date = 'Choose the collection date.';
    else if (date > isoDate(new Date())) errors.date = 'Date cannot be in the future.';
    if (!collector) errors.collector = 'Enter the collector name.';
    market = await Market.findOne({ _id: marketId, status: 'active' });
    if (!market) errors.market = 'Choose an active market.';
  });
  const rec = await FieldRecord.create({ _id: newId('f'), productId: p.id, marketId: market.id, date, week: weekOfIso(date), price, values, collector, origin: 'field' });
  await audit(req, 'Entered field price', `${groupById(p.groupId).short} - ${productLabel(p)} @ ${market.name}`);
  res.status(201).json({ record: rec, product: p, market: { id: market.id, name: market.name } });
});

export default r;
