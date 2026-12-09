export const DAY = 86400000;
export const EPOCH = new Date(2022, 0, 3);
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
export function weekStart(d) { const x = startOfDay(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
export function weekIndex(d) { return Math.round((weekStart(d) - EPOCH) / (7 * DAY)); }
export function weekDate(i) { const x = new Date(EPOCH); x.setDate(x.getDate() + i * 7); return x; }
export function isoDate(d) { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
export function parseIso(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function weekOfIso(s) { return weekIndex(parseIso(s)); }
export function roundPrice(p) { return p >= 20 ? Math.round(p * 2) / 2 : Math.round(p * 4) / 4; }

export function monthsSinceEpoch(today = new Date()) {
  const out = []; const d = new Date(EPOCH.getFullYear(), 0, 1);
  while (d <= today) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); d.setMonth(d.getMonth() + 1); }
  return out.reverse();
}
export const monthLabel = (m) => new Date(m + '-01T00:00:00').toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
