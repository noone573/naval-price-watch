export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pesoText = (v) => (v == null || Number.isNaN(v) ? '-' : '₱' + Number(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function fmtDate(d, opts = { month: 'short', day: 'numeric', year: 'numeric' }) { if (!d) return '-'; const x = typeof d === 'string' && d.length === 10 ? new Date(d + 'T00:00:00') : new Date(d); return x.toLocaleDateString('en-PH', opts); }
export function fmtDateTime(d) { if (!d) return '-'; return new Date(d).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
export function timeAgo(d) { const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago'; }
export function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
export function download(filename, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
export const toDate = (iso) => new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
export const chartPoints = (pts) => pts.map((p) => ({ date: toDate(p.date), price: p.price }));
