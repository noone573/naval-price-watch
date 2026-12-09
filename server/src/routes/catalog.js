import { Router } from 'express';
import { GROUPS, groupById } from '@npw/shared/catalog.js';
import { Product, Submission, FieldRecord, Market, User, getSettings, newId } from '../models/index.js';
import { priceContext } from '../services/pricing.js';
import { HttpError, requireAdmin, audit } from '../middleware/auth.js';
import { leanProduct } from './public.js';

const r = Router();
const str = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const requireSignedIn = (req, _res, next) => next(req.user ? undefined : new HttpError(401, 'Please sign in to continue.'));

async function usageCounts() {
  const [s, f] = await Promise.all([Submission.aggregate([{ $group: { _id: '$productId', n: { $sum: 1 } } }]), FieldRecord.aggregate([{ $group: { _id: '$productId', n: { $sum: 1 } } }])]);
  const m = new Map(); for (const x of [...s, ...f]) m.set(x._id, (m.get(x._id) || 0) + x.n); return m;
}

r.get('/products', async (req, res) => {
  const all = req.user?.role === 'admin' && req.query.all === '1';
  const ctx = await priceContext();
  const used = all ? await usageCounts() : null;
  const list = ctx.products.filter((p) => all || p.active).map((p) => ({ ...leanProduct(p), price: ctx.summary(p._id).price, prev: ctx.prevMax(p._id), ...(used ? { used: used.get(p._id) || 0 } : {}) }));
  res.json({ products: list });
});

async function productInput(body, existing) {
  const groupId = str(body.groupId, 20); const name = str(body.name, 80); const subgroup = str(body.subgroup, 60);
  const settings = await getSettings();
  const unit = str(body.unit, 20);
  const errors = {};
  if (!groupById(groupId)) errors.groupId = 'Choose a commodity group.';
  if (!name) errors.name = 'Enter a product name.';
  if (!settings.units.includes(unit)) errors.unit = 'Choose a unit from the list.';
  if (!errors.name && !errors.groupId) {
    const dupes = await Product.find({ groupId, _id: { $ne: existing?._id } }).lean();
    if (dupes.some((x) => norm(x.name) === norm(name) && norm(x.subgroup) === norm(subgroup))) errors.name = 'A product with this name already exists in this group/subgroup.';
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', { errors });
  return { groupId, name, subgroup, unit, active: body.active !== false };
}

r.post('/products', requireAdmin, async (req, res) => {
  const data = await productInput(req.body);
  const p = await Product.create({ _id: `${data.groupId}:custom-${newId('')}`, ...data, base: 0, custom: true });
  await audit(req, 'Added product', `${groupById(p.groupId).short} - ${p.name}`);
  res.status(201).json({ product: p });
});

r.patch('/products/:id', requireAdmin, async (req, res) => {
  const p = await Product.findById(req.params.id); if (!p) throw new HttpError(404, 'Product not found.');
  if (Object.keys(req.body).length === 1 && 'active' in req.body) {
    p.active = !!req.body.active; await p.save();
    await audit(req, p.active ? 'Activated product' : 'Deactivated product', `${groupById(p.groupId).short} - ${p.name}`);
  } else {
    Object.assign(p, await productInput(req.body, p)); await p.save();
    await audit(req, 'Updated product', `${groupById(p.groupId).short} - ${p.name}`);
  }
  res.json({ product: p });
});

r.delete('/products/:id', requireAdmin, async (req, res) => {
  const p = await Product.findById(req.params.id); if (!p) throw new HttpError(404, 'Product not found.');
  await p.deleteOne();
  await audit(req, 'Removed product', `${groupById(p.groupId)?.short} - ${p.name}`);
  res.json({ ok: true });
});

r.get('/units', async (_req, res) => {
  const [s, counts] = await Promise.all([getSettings(), Product.aggregate([{ $group: { _id: '$unit', n: { $sum: 1 } } }])]);
  const m = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.json({ units: s.units.map((u) => ({ unit: u, products: m[u] || 0 })) });
});
r.post('/units', requireAdmin, async (req, res) => {
  const u = str(req.body.unit, 20).toLowerCase(); const s = await getSettings();
  if (!u) throw new HttpError(400, 'Enter a unit name.', { errors: { unit: 'Enter a unit name.' } });
  if (s.units.includes(u)) throw new HttpError(400, 'That unit already exists.', { errors: { unit: 'That unit already exists.' } });
  s.units.push(u); await s.save(); await audit(req, 'Added unit', u);
  res.status(201).json({ units: s.units });
});
r.delete('/units/:unit', requireAdmin, async (req, res) => {
  const s = await getSettings(); const u = req.params.unit;
  if (await Product.exists({ unit: u })) throw new HttpError(409, 'This unit is in use - reassign those products first.');
  s.units = s.units.filter((x) => x !== u); await s.save(); await audit(req, 'Removed unit', u);
  res.json({ units: s.units });
});

r.get('/groups', (_req, res) => res.json({ groups: GROUPS }));

r.get('/markets', requireSignedIn, async (_req, res) => {
  const [markets, stats] = await Promise.all([Market.find().lean(), FieldRecord.aggregate([{ $group: { _id: '$marketId', n: { $sum: 1 }, last: { $max: '$date' } } }])]);
  const m = new Map(stats.map((s) => [s._id, s]));
  res.json({ markets: markets.map(({ _id, ...x }) => ({ id: _id, ...x, records: m.get(_id)?.n || 0, lastRecord: m.get(_id)?.last || null })) });
});

async function marketInput(b, existing) {
  const data = { name: str(b.name, 80), location: str(b.location, 120), collector: str(b.collector, 80) || 'Unassigned', status: b.status === 'inactive' ? 'inactive' : 'active', sections: str(b.sections, 80), schedule: str(b.schedule, 60), notes: str(b.notes, 500) };
  const errors = {};
  if (!data.name) errors.name = 'Enter the market name.';
  if (!data.location) errors.location = 'Enter the location.';
  if (data.collector !== 'Unassigned' && data.collector !== existing?.collector && !(await User.exists({ name: data.collector, status: 'active' }))) errors.collector = 'Choose an active administrator.';
  if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', { errors });
  return data;
}
r.post('/markets', requireAdmin, async (req, res) => {
  const m = await Market.create({ ...(await marketInput(req.body)), factor: 1 });
  await audit(req, 'Added market', m.name);
  res.status(201).json({ market: m });
});
r.patch('/markets/:id', requireAdmin, async (req, res) => {
  const m = await Market.findById(req.params.id); if (!m) throw new HttpError(404, 'Market not found.');
  if (Object.keys(req.body).length === 1 && 'status' in req.body) { m.status = req.body.status === 'inactive' ? 'inactive' : 'active'; await m.save(); await audit(req, `Set market ${m.status}`, m.name); }
  else { Object.assign(m, await marketInput(req.body, m)); await m.save(); await audit(req, 'Updated market', m.name); }
  res.json({ market: m });
});
r.delete('/markets/:id', requireAdmin, async (req, res) => {
  const m = await Market.findById(req.params.id); if (!m) throw new HttpError(404, 'Market not found.');
  if (await FieldRecord.exists({ marketId: m.id })) throw new HttpError(409, 'This market has field records and cannot be removed. Deactivate it instead.');
  await m.deleteOne(); await audit(req, 'Removed market', m.name);
  res.json({ ok: true });
});

export default r;
