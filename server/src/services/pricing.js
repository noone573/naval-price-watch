import { Product, Submission, SampleHistory } from '../models/index.js';
import { weekIndex, weekDate, weekStart, isoDate } from '@npw/shared/dates.js';

export async function priceContext({ products: given } = {}) {
  const curWeek = weekIndex(new Date());
  const [products, hist, agg] = await Promise.all([
    given || Product.find().lean(),
    SampleHistory.find().lean(),
    Submission.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: { p: '$productId', w: '$week' }, max: { $max: '$price' }, min: { $min: '$price' }, count: { $sum: 1 }, vendors: { $addToSet: '$vendorId' } } },
    ]),
  ]);
  const byId = new Map(products.map((p) => [p._id ?? p.id, p]));
  const sample = new Map(hist.map((h) => [h._id, h.prices]));
  const real = new Map();
  for (const r of agg) {
    if (!real.has(r._id.p)) real.set(r._id.p, new Map());
    real.get(r._id.p).set(r._id.w, r);
  }

  const valueAt = (pid, t) => {
    const r = real.get(pid)?.get(t);
    if (r) return r.max;
    if (t >= curWeek) return null;
    const s = sample.get(pid)?.[t];
    return s == null ? null : s;
  };
  const history = (pid, from = 0) => {
    const out = [];
    for (let t = Math.max(0, from); t <= curWeek; t++) {
      const r = real.get(pid)?.get(t);
      const v = valueAt(pid, t);
      if (v != null) out.push({ week: t, date: isoDate(weekDate(t)), price: v, sample: !r });
    }
    return out;
  };
  const currentMax = (pid) => {
    const r = real.get(pid)?.get(curWeek);
    return r ? { price: r.max, min: r.min, count: r.count, vendors: r.vendors } : { price: null, count: 0, vendors: [] };
  };
  const prevMax = (pid) => valueAt(pid, curWeek - 1);
  const summary = (pid) => {
    const cur = currentMax(pid); const prev = prevMax(pid);
    const change = cur.price != null && prev ? ((cur.price - prev) / prev) * 100 : null;
    return { price: cur.price, prev, change, count: cur.count };
  };
  const groupProducts = (gid, onlyActive = true) => products.filter((p) => p.groupId === gid && (!onlyActive || p.active));
  const groupSummary = (gid) => {
    const rows = groupProducts(gid).map((p) => ({ productId: p._id ?? p.id, ...summary(p._id ?? p.id) }));
    const withChange = rows.filter((r) => r.change != null);
    const avgChange = withChange.length ? withChange.reduce((a, r) => a + r.change, 0) / withChange.length : null;
    return { rows, avgChange, reported: rows.filter((r) => r.price != null).length, total: rows.length };
  };
  const groupIndex = (gid, fromWeek) => {
    const ps = groupProducts(gid).filter((p) => !p.custom);
    const out = [];
    for (let t = fromWeek; t <= curWeek; t++) {
      let sum = 0, n = 0;
      for (const p of ps) { const pid = p._id ?? p.id; const v = valueAt(pid, t), b = valueAt(pid, fromWeek); if (v != null && b) { sum += v / b; n++; } }
      if (n) out.push({ week: t, date: isoDate(weekDate(t)), price: (sum / n) * 100 });
    }
    return out;
  };
  const deviation = (sub) => { const ref = valueAt(sub.productId, (sub.week ?? curWeek) - 1); return ref ? ((sub.price - ref) / ref) * 100 : null; };
  const referenceFor = (sub) => valueAt(sub.productId, (sub.week ?? curWeek) - 1);

  return { curWeek, weekStartIso: isoDate(weekStart(new Date())), products, byId, valueAt, history, currentMax, prevMax, summary, groupProducts, groupSummary, groupIndex, deviation, referenceFor };
}
