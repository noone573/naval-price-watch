import { Router } from 'express';
import { GROUPS } from '@npw/shared/catalog.js';
import { isoDate, weekIndex } from '@npw/shared/dates.js';
import { priceContext } from '../services/pricing.js';
import { getSettings } from '../models/index.js';
import { HttpError } from '../middleware/auth.js';

const r = Router();
export const leanProduct = ({ _id, __v, ...p }) => ({ id: _id, ...p });

r.get('/meta', async (_req, res) => {
  const s = await getSettings();
  res.json({ curWeek: weekIndex(new Date()), today: isoDate(new Date()), settings: { anomalyThreshold: s.anomalyThreshold, overdueDays: s.overdueDays, deadlineDay: s.deadlineDay, deadlineTime: s.deadlineTime, currencySymbol: s.currencySymbol, reportDay: s.reportDay }, units: s.units });
});

r.get('/summary', async (_req, res) => {
  const ctx = await priceContext();
  const products = ctx.products.filter((p) => p.active).map((p) => ({ ...leanProduct(p), ...ctx.summary(p._id) }));
  const groups = GROUPS.map((g) => {
    const gs = ctx.groupSummary(g.id);
    const top = gs.rows.filter((x) => x.price != null).sort((a, b) => b.count - a.count)[0] || gs.rows[0];
    return { id: g.id, avgChange: gs.avgChange, reported: gs.reported, total: gs.total, topProductId: top?.productId || null, spark: top ? ctx.history(top.productId, ctx.curWeek - 11) : [] };
  });
  res.json({ curWeek: ctx.curWeek, weekStart: ctx.weekStartIso, products, groups });
});

r.get('/history/:pid', async (req, res) => {
  const ctx = await priceContext();
  if (!ctx.byId.has(req.params.pid)) throw new HttpError(404, 'Product not found.');
  res.json({ productId: req.params.pid, points: ctx.history(req.params.pid, Number(req.query.from) || 0) });
});

r.get('/group-index', async (req, res) => {
  const ctx = await priceContext();
  const ids = String(req.query.groups || '').split(',').filter((g) => GROUPS.some((x) => x.id === g)).slice(0, 4);
  const from = Math.max(0, Math.min(ctx.curWeek, Number(req.query.from) || 0));
  res.json({ series: ids.map((id) => ({ groupId: id, points: ctx.groupIndex(id, from) })) });
});

export default r;
