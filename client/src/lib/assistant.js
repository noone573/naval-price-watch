import { GROUPS, productLabel } from '@npw/shared/catalog.js';
import { projection } from '@npw/shared/analytics.js';
import { esc, norm, pesoText, toDate } from './format.js';
import { api } from '../api.js';

export const EXAMPLES = ['What is the price of red onion?', 'Which vegetables increased the most this week?', 'Show the trend for Bangus', 'Which pork cuts went down?', 'Forecast for NFA rice', 'Summary of fruits'];

const money = (v, unit) => (v == null ? '-' : esc(pesoText(v)) + (unit ? `<span class="unit">/${esc(unit)}</span>` : ''));
function pct(v) {
  if (v == null || Number.isNaN(v)) return '<span class="chg chg-flat">-</span>';
  const r = Math.round(v * 10) / 10; const cls = r > 0 ? 'chg-up' : r < 0 ? 'chg-down' : 'chg-flat';
  return `<span class="chg ${cls}">${r > 0 ? '▲ +' : r < 0 ? '▼ ' : '■ '}${r.toFixed(1)}%</span>`;
}
const label = (p) => `${esc(productLabel(p))}${p.subgroup && !productLabel(p).includes(p.subgroup) ? ` <span class="muted">(${esc(p.subgroup)})</span>` : ''}`;

function findProducts(q, products) {
  const nq = ' ' + norm(q).replace(/[^a-z0-9 ]/g, ' ') + ' ';
  const hits = [];
  for (const p of products) {
    const names = [p.name, productLabel(p), p.name.replace(/\s*\(.*\)/, ''), ...(p.name.match(/\(([^)]+)\)/)?.[1]?.split('/') || [])].map((n) => norm(n).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()).filter((n) => n.length > 2);
    const m = names.filter((n) => nq.includes(' ' + n + ' ')).sort((x, y) => y.length - x.length)[0];
    if (m) hits.push({ p, len: m.length, full: names[0] === m ? 1 : 0 });
  }
  hits.sort((x, y) => y.len - x.len || y.full - x.full);
  const best = hits.length ? hits[0].len : 0;
  return hits.filter((h) => h.len === best).map((h) => h.p);
}
function findGroup(q) {
  const nq = norm(q);
  const alias = { rice: ['rice', 'corn', 'palay', 'grain'], spices: ['spice', 'onion', 'garlic'], vegetables: ['vegetable', 'veggie', 'gulay'], fruits: ['fruit', 'prutas'], chicken: ['chicken', 'manok', 'poultry'], pork: ['pork', 'baboy'], beef: ['beef', 'baka'], carabeef: ['carabao', 'cara-beef', 'carabeef'], eggs: ['egg', 'itlog'], basic: ['sugar', 'cooking oil', 'basic'], fish: ['fish', 'isda'], seafood: ['seafood', 'sea food', 'shellfish'], rootcrops: ['root crop', 'rootcrop'] };
  return GROUPS.find((g) => alias[g.id].some((a) => nq.includes(a))) || null;
}

export async function answer(q, products) {
  const nq = norm(q);
  if (!nq.trim()) return null;
  const prods = findProducts(q, products); const group = findGroup(q);
  const up = /(increas|rise|rising|went up|higher|up the most|biggest|spike|tumaas)/.test(nq);
  const down = /(decreas|drop|fell|fall|cheaper|went down|lower|bumaba)/.test(nq);
  const fc = /(forecast|predict|projection|next week|next month|outlook)/.test(nq);
  const tr = /(trend|history|historical|past|last \d+|months|over time|since)/.test(nq);
  const hi = /(highest|most expensive|priciest|pinakamahal)/.test(nq);
  const lo = /(lowest|cheapest|least expensive|pinakamura)/.test(nq);

  if (prods.length && !(group && (up || down || hi || lo) && prods.length > 1)) {
    const p = prods[0];
    if (fc || tr) {
      const { points: h } = await api.get(`/public/history/${encodeURIComponent(p.id)}`);
      if (fc) {
        const pr = projection(h, 4);
        if (!pr.length) return `Not enough history for ${label(p)} to project.`;
        return `<p><b>${label(p)}</b> - 4-week projection:</p><ul>${pr.slice(1).map((x) => `<li>Week of ${toDate(x.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}: ~${money(x.price, p.unit)}</li>`).join('')}</ul>`;
      }
      if (!h.length) return `No price history for ${label(p)} yet.`;
      const a12 = h[h.length - 13]?.price, a52 = h[h.length - 53]?.price, now = h[h.length - 1]?.price;
      const mx = h.slice(-52).reduce((m, x) => (x.price > m.price ? x : m), h[h.length - 1]);
      return `<p><b>${label(p)}</b> weekly maximum vendor price:</p><ul><li>Latest: ${money(now, p.unit)}</li><li>12 weeks ago: ${money(a12, p.unit)} (${pct(a12 ? ((now - a12) / a12) * 100 : null)})</li><li>52 weeks ago: ${money(a52, p.unit)} (${pct(a52 ? ((now - a52) / a52) * 100 : null)})</li><li>Highest in the last year: ${money(mx.price, p.unit)}, week of ${toDate(mx.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</li></ul>`;
    }
    const others = prods.slice(1, 4);
    return `<p><b>${label(p)}</b>: highest recorded vendor price this week is <b>${money(p.price, p.unit)}</b>${p.count ? ` from ${p.count} approved vendor report${p.count > 1 ? 's' : ''}` : ''}. Last week: ${money(p.prev, p.unit)} (${pct(p.change)}).</p>${others.length ? `<p class="muted small">Also matched: ${others.map((o) => `${esc(productLabel(o))} (${esc(o.subgroup || o.groupId)})`).join(', ')}.</p>` : ''}`;
  }
  const scope = group ? products.filter((p) => p.groupId === group.id) : products;
  const rows = scope.filter((r) => r.price != null);
  const where = group ? esc(group.name) : 'all commodities';
  if (up || down) {
    const sorted = rows.filter((r) => r.change != null).sort((a, b) => (up ? b.change - a.change : a.change - b.change)).slice(0, 5);
    return `<p>Largest week-on-week ${up ? 'increases' : 'decreases'} in ${where} (based on weekly maximum vendor price):</p><ol>${sorted.map((r) => `<li>${label(r)} - ${money(r.price, r.unit)} ${pct(r.change)}</li>`).join('')}</ol>`;
  }
  if (hi || lo) {
    const sorted = [...rows].sort((a, b) => (hi ? b.price - a.price : a.price - b.price)).slice(0, 5);
    return `<p>${hi ? 'Highest' : 'Lowest'} current prices in ${where}:</p><ol>${sorted.map((r) => `<li>${label(r)} - ${money(r.price, r.unit)}</li>`).join('')}</ol>`;
  }
  if (group) {
    const withChange = scope.filter((r) => r.change != null);
    const avg = withChange.length ? withChange.reduce((a, r) => a + r.change, 0) / withChange.length : null;
    const ups = scope.filter((r) => r.change > 0.05).length, downs = scope.filter((r) => r.change < -0.05).length;
    return `<p><b>${esc(group.name)}</b>: ${rows.length} of ${scope.length} products have approved vendor prices this week. Average week-on-week change: ${pct(avg)}. ${ups} product(s) went up, ${downs} went down.</p>`;
  }
  return `<p>I couldn't match that to a commodity. Try a product name or a group, for example:</p><ul>${EXAMPLES.slice(0, 4).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
}
