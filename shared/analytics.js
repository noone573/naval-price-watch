import { weekDate, roundPrice, isoDate } from './dates.js';

export function projection(points, horizon = 8, lookback = 26) {
  const pts = points.slice(-lookback);
  if (pts.length < 6) return [];
  const a = 0.5, b = 0.15, phi = 0.9;
  let level = pts[0].price, trend = (pts[Math.min(4, pts.length - 1)].price - pts[0].price) / Math.min(4, pts.length - 1);
  for (let i = 1; i < pts.length; i++) { const prev = level; level = a * pts[i].price + (1 - a) * (level + phi * trend); trend = b * (level - prev) + (1 - b) * phi * trend; }
  const last = pts[pts.length - 1];
  const out = [{ week: last.week, date: isoDate(weekDate(last.week)), price: last.price }];
  let damp = 0;
  for (let h = 1; h <= horizon; h++) { damp += phi ** h; out.push({ week: last.week + h, date: isoDate(weekDate(last.week + h)), price: roundPrice(level + damp * trend) }); }
  return out;
}
