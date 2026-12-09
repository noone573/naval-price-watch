import { groupById, productLabel } from '@npw/shared/catalog.js';
import { DAYS, isoDate, weekStart, startOfDay } from '@npw/shared/dates.js';
import { Submission, Vendor, getSettings } from '../models/index.js';
import { priceContext } from './pricing.js';

const peso = (v, unit) => (v == null ? '-' : '₱' + Number(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (unit ? '/' + unit : ''));
const fmtDate = (d) => (d ? new Date(typeof d === 'string' && d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '-');

export async function computeNotices() {
  const [settings, ctx, subs, vendors] = await Promise.all([getSettings(), priceContext(), Submission.find().lean(), Vendor.find().lean()]);
  const TODAY = startOfDay(new Date()); const thr = settings.anomalyThreshold; const wsIso = isoDate(weekStart(TODAY));
  const vById = new Map(vendors.map((v) => [v._id, v]));
  const out = [];
  for (const s of subs) {
    if (s.date < wsIso || s.status === 'rejected') continue;
    const d = ctx.deviation(s); if (d == null || Math.abs(d) <= thr) continue;
    const p = ctx.byId.get(s.productId), v = vById.get(s.vendorId); if (!p) continue;
    out.push({ id: 'an-' + s._id, type: 'anomaly', sev: Math.abs(d) > thr * 2 ? 'bad' : 'warn', time: new Date(s.createdAt).toISOString(), title: `Price anomaly: ${productLabel(p)} (${groupById(p.groupId).short})`,
      body: `Stall ${v?.stall} submitted ${peso(s.price, p.unit)} - ${d > 0 ? '+' : ''}${d.toFixed(1)}% vs the previous week's highest ${peso(ctx.referenceFor(s))}. Status: ${s.status}.`,
      meta: { Product: productLabel(p), Vendor: `${v?.business} (${v?.stall})`, Date: fmtDate(s.date) }, link: `/admin/price-validation?id=${s._id}`, linkLabel: 'Review submission' });
  }
  const cutoff = isoDate(new Date(TODAY.getTime() - settings.overdueDays * 86400000));
  const lastBy = new Map(); for (const s of subs) if (!lastBy.has(s.vendorId) || lastBy.get(s.vendorId) < s.date) lastBy.set(s.vendorId, s.date);
  for (const v of vendors.filter((x) => x.status === 'active')) {
    const last = lastBy.get(v._id);
    if (!last || last < cutoff) out.push({ id: `od-${v._id}-${wsIso}`, type: 'overdue', sev: 'warn', time: new Date(TODAY.getTime() + 8 * 3600000).toISOString(), title: `Overdue submission: ${v.business}`,
      body: `No price submission in the last ${settings.overdueDays} days. Deadline: ${settings.deadlineDay} ${settings.deadlineTime}.`, meta: { Vendor: `${v.name} (Stall ${v.stall})`, 'Last submission': last ? fmtDate(last) : 'never' }, link: '/admin/vendors', linkLabel: 'Open vendors' });
  }
  for (const v of vendors.filter((x) => x.status === 'pending')) out.push({ id: 'reg-' + v._id, type: 'account', sev: 'info', time: new Date(v.joined + 'T09:00:00').toISOString(), title: `New vendor registration: ${v.business}`, body: `Stall ${v.stall} is waiting for approval.`, meta: { Vendor: v.name, Date: fmtDate(v.joined) }, link: '/admin/vendors', linkLabel: 'Approve or decline' });
  const pm = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1);
  const pmKey = `${pm.getFullYear()}-${String(pm.getMonth() + 1).padStart(2, '0')}`;
  out.push({ id: 'rep-m-' + pmKey, type: 'report', sev: 'info', time: new Date(TODAY.getFullYear(), TODAY.getMonth(), 1, 8).toISOString(), title: `Monthly report ready: ${pm.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}`, body: 'The monthly price report for last month can now be generated and exported.', meta: { Date: fmtDate(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1)) }, link: '/admin/reports?type=monthly', linkLabel: 'Open report' });
  const rdDate = new Date(weekStart(TODAY).getTime() + DAYS.indexOf(settings.reportDay) * 86400000);
  if (rdDate <= TODAY) out.push({ id: 'rep-w-' + isoDate(rdDate), type: 'report', sev: 'info', time: new Date(rdDate.getTime() + 8 * 3600000).toISOString(), title: `Weekly report day (${settings.reportDay})`, body: 'Prepare the weekly price report for the week.', meta: { Date: fmtDate(rdDate) }, link: '/admin/reports?type=daily', linkLabel: 'Open reports' });
  for (const r of settings.reportNotices) out.push({ id: r.id, type: 'report', sev: 'ok', time: new Date(r.time).toISOString(), title: r.title, body: 'Export generated from the report on screen.', meta: { Date: new Date(r.time).toLocaleString('en-PH') } });
  const read = new Set(settings.readNotices); const dismissed = new Set(settings.dismissedNotices);
  return out.filter((n) => !dismissed.has(n.id)).map((n) => ({ ...n, read: read.has(n.id) })).sort((a, b) => b.time.localeCompare(a.time));
}
