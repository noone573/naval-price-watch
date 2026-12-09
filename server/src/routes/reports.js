import { Router } from 'express';
import { groupById, productLabel } from '@npw/shared/catalog.js';
import { weekDate, isoDate, parseIso, monthLabel } from '@npw/shared/dates.js';
import { projection } from '@npw/shared/analytics.js';
import { Submission, FieldRecord, Market, getSettings, newId } from '../models/index.js';
import { priceContext } from '../services/pricing.js';
import { HttpError, requireAdmin, audit } from '../middleware/auth.js';

const r = Router();
r.use(requireAdmin);
const fmtLong = (iso) => parseIso(iso).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const fmtShort = (iso) => parseIso(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const fullName = (p) => productLabel(p) + (p.subgroup && !productLabel(p).includes(p.subgroup) ? ` (${p.subgroup})` : '');
const avg = (v) => +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);

r.get('/:type', async (req, res) => {
  const ctx = await priceContext();
  const q = req.query; const gFilter = groupById(q.group) ? q.group : '';
  const inGroup = (p) => p && p.active && (!gFilter || p.groupId === gFilter);
  const gName = gFilter ? groupById(gFilter).name : 'All groups';
  const P = (id) => ctx.byId.get(id);

  if (req.params.type === 'daily') {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(q.date || '') ? q.date : null;
    if (!date) throw new HttpError(400, 'Choose a date to generate the report.');
    const [vs, fs] = await Promise.all([Submission.find({ status: 'approved', date }).lean(), FieldRecord.find({ date }).lean()]);
    const rows = [...new Set([...vs, ...fs].map((x) => x.productId))].map(P).filter(inGroup).map((p) => {
      const v = vs.filter((s) => s.productId === p._id).map((s) => s.price); const f = fs.filter((x) => x.productId === p._id).map((x) => x.price);
      return [groupById(p.groupId).short, fullName(p), p.unit, v.length ? Math.max(...v) : null, v.length ? Math.min(...v) : null, v.length, f.length ? avg(f) : null];
    }).sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return res.json({ title: `Daily price report - ${fmtLong(date)}`, subtitle: `${gName}.`, empty: `No approved vendor prices or MASO field records on ${fmtShort(date)}.`,
      columns: [{ label: 'Group', width: 1 }, { label: 'Product', width: 2.4 }, { label: 'Unit', width: 0.6 }, { label: 'Vendor highest', num: true, money: true, width: 1.1 }, { label: 'Vendor lowest', num: true, money: true, width: 1.1 }, { label: 'Vendor reports', num: true, width: 0.9 }, { label: 'MASO field price', num: true, money: true, width: 1.1 }], rows });
  }

  if (req.params.type === 'monthly') {
    if (!/^\d{4}-\d{2}$/.test(q.month || '')) throw new HttpError(400, 'Choose a month.');
    const [y, m] = q.month.split('-').map(Number); const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
    const weeks = [], prevWeeks = [];
    for (let t = 0; t <= ctx.curWeek; t++) { const d = weekDate(t); if (d.getFullYear() === y && d.getMonth() + 1 === m) weeks.push(t); if (d.getFullYear() === py && d.getMonth() + 1 === pm) prevWeeks.push(t); }
    const rows = ctx.products.filter(inGroup).filter((p) => !p.custom).map((p) => {
      const v = weeks.map((t) => ctx.valueAt(p._id, t)).filter((x) => x != null); const pv = prevWeeks.map((t) => ctx.valueAt(p._id, t)).filter((x) => x != null);
      if (!v.length) return null;
      const a = v.reduce((s, x) => s + x, 0) / v.length; const pa = pv.length ? pv.reduce((s, x) => s + x, 0) / pv.length : null;
      return [groupById(p.groupId).short, fullName(p), p.unit, +a.toFixed(2), Math.max(...v), Math.min(...v), pa ? +(((a - pa) / pa) * 100).toFixed(1) : null];
    }).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return res.json({ title: `Monthly price report - ${monthLabel(q.month)}`, subtitle: `${gName}. Based on weekly highest vendor prices (${weeks.length} week${weeks.length === 1 ? '' : 's'}).`, empty: 'No data for this month.',
      columns: [{ label: 'Group', width: 1 }, { label: 'Product', width: 2.4 }, { label: 'Unit', width: 0.6 }, { label: 'Average of weekly highs', num: true, money: true, width: 1.4 }, { label: 'Highest week', num: true, money: true, width: 1.1 }, { label: 'Lowest week', num: true, money: true, width: 1.1 }, { label: 'Change vs prev. month %', num: true, width: 1.3, pct: true }], rows });
  }

  if (req.params.type === 'market') {
    const weeks = [4, 8, 12].includes(Number(q.weeks)) ? Number(q.weeks) : 8;
    const from = isoDate(weekDate(ctx.curWeek - weeks + 1));
    const [markets, recs] = await Promise.all([Market.find().lean(), FieldRecord.find({ date: { $gte: from } }).lean()]);
    const withRecs = new Set(await FieldRecord.distinct('marketId'));
    const mk = markets.filter((m) => withRecs.has(m._id));
    const rows = [...new Set(recs.map((x) => x.productId))].map(P).filter(inGroup).map((p) => {
      const avgs = mk.map((m) => { const v = recs.filter((x) => x.productId === p._id && x.marketId === m._id).map((x) => x.price); return v.length ? avg(v) : null; });
      const vals = avgs.filter((x) => x != null);
      return [groupById(p.groupId).short, productLabel(p), p.unit, ...avgs, vals.length > 1 ? +(((Math.max(...vals) - Math.min(...vals)) / Math.min(...vals)) * 100).toFixed(1) : null];
    }).sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return res.json({ title: `Market comparison - last ${weeks} weeks`, subtitle: `${gName}. Average MASO field-collected price per market since ${fmtShort(from)}.`, empty: 'No MASO field records in this period for the selected group.',
      columns: [{ label: 'Group', width: 1 }, { label: 'Product', width: 2.2 }, { label: 'Unit', width: 0.6 }, ...mk.map((m) => ({ label: m.name, num: true, money: true, width: 1.6 })), { label: 'Spread %', num: true, width: 0.9, pct: true }], rows });
  }

  if (req.params.type === 'history') {
    const p = P(q.product); if (!p) throw new HttpError(400, 'Choose a product.');
    const n = q.period === 'all' ? ctx.curWeek + 1 : [12, 26, 52, 104].includes(Number(q.period)) ? Number(q.period) : 52;
    const from = Math.max(0, ctx.curWeek - n + 1);
    let pts, srcLabel; const proj = q.proj === '1' && !q.market;
    if (q.market) {
      const m = await Market.findById(q.market).lean(); if (!m) throw new HttpError(400, 'Choose a market.');
      pts = (await FieldRecord.find({ productId: p._id, marketId: m._id, date: { $gte: isoDate(weekDate(from)) } }).sort({ date: 1 }).lean()).map((x) => ({ date: x.date, price: x.price }));
      srcLabel = `MASO field-collected at ${m.name}`;
    } else { pts = ctx.history(p._id, from); srcLabel = 'Weekly highest approved vendor price'; }
    const series = [{ name: productLabel(p), points: pts.map(({ date, price }) => ({ date, price })) }];
    if (proj) { const pr = projection(ctx.history(p._id), 8); if (pr.length) series.push({ name: 'Projection', dashed: true, points: pr.map(({ date, price }) => ({ date, price })) }); }
    const rows = pts.map((x, i) => [x.date, +x.price.toFixed(2), i ? +(((x.price - pts[i - 1].price) / pts[i - 1].price) * 100).toFixed(1) : null]).reverse();
    if (series[1]) series[1].points.slice(1).forEach((x) => rows.unshift([x.date + ' (projection)', x.price, null]));
    return res.json({ title: `Historical trend - ${fullName(p)}`, subtitle: `${srcLabel}, per ${p.unit}.${proj ? ' Includes projected trend.' : ''}`, empty: q.market ? 'No MASO field records for this product at this market in the selected period.' : 'No history for this product (custom products start without history).',
      columns: [{ label: 'Week / date', width: 1.6 }, { label: `Price (PHP/${p.unit})`, num: true, money: true, width: 1.2 }, { label: 'Change %', num: true, width: 1, pct: true }], rows, chart: pts.length ? series : null });
  }
  throw new HttpError(404, 'Unknown report type.');
});

r.post('/exported', async (req, res) => {
  const kind = req.body.kind === 'PDF' ? 'PDF' : 'Excel'; const title = String(req.body.title ?? '').slice(0, 200);
  const s = await getSettings();
  s.reportNotices.unshift({ id: newId('rn'), title: `${kind} exported: ${title}`, time: new Date() });
  s.reportNotices = s.reportNotices.slice(0, 20); await s.save();
  await audit(req, `Exported report (${kind})`, title);
  res.json({ ok: true });
});

export default r;
