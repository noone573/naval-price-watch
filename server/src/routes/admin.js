import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { GROUPS } from '@npw/shared/catalog.js';
import { EMAIL_RE } from '@npw/shared/validate.js';
import { isoDate, weekStart } from '@npw/shared/dates.js';
import { Product, Vendor, User, Submission, FieldRecord } from '../models/index.js';
import { priceContext } from '../services/pricing.js';
import { computeNotices } from '../services/notices.js';
import { HttpError, requireAdmin, audit, endAllSessions } from '../middleware/auth.js';
import { decorate } from './submissions.js';

const r = Router();
r.use(requireAdmin);
const str = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const tempPassword = () => 'tmp-' + crypto.randomBytes(4).toString('hex');

r.get('/badges', async (_req, res) => {
  const [pending, notices] = await Promise.all([Submission.countDocuments({ status: 'pending' }), computeNotices()]);
  res.json({ pending, unread: notices.filter((n) => !n.read).length });
});

r.get('/dashboard', async (_req, res) => {
  const wsIso = isoDate(weekStart(new Date()));
  const [ctx, products, vendors, pendingCount, subsWeek, fieldWeek, pending] = await Promise.all([
    priceContext(), Product.find().lean(), Vendor.find().lean(), Submission.countDocuments({ status: 'pending' }),
    Submission.countDocuments({ date: { $gte: wsIso } }), FieldRecord.countDocuments({ date: { $gte: wsIso } }),
    Submission.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(6).lean(),
  ]);
  const active = products.filter((p) => p.active).length;
  res.json({
    weekStart: wsIso,
    kpis: { activeProducts: active, inactiveProducts: products.length - active, activeVendors: vendors.filter((v) => v.status === 'active').length, pendingVendors: vendors.filter((v) => v.status === 'pending').length, pendingSubmissions: pendingCount, updatesThisWeek: subsWeek + fieldWeek },
    bars: GROUPS.map((g) => ({ groupId: g.id, label: g.short, value: ctx.groupSummary(g.id).avgChange })),
    pending: await decorate(pending),
  });
});

r.get('/vendors', async (_req, res) => {
  const wsIso = isoDate(weekStart(new Date()));
  const [vendors, stats] = await Promise.all([Vendor.find().sort({ stall: 1 }).lean(), Submission.aggregate([{ $group: { _id: '$vendorId', n: { $sum: 1 }, last: { $max: '$date' } } }])]);
  const m = new Map(stats.map((s) => [s._id, s]));
  res.json({ vendors: vendors.map(({ _id, passwordHash, __v, ...v }) => ({ id: _id, ...v, submissions: m.get(_id)?.n || 0, lastSubmission: m.get(_id)?.last || null, thisWeek: (m.get(_id)?.last || '') >= wsIso })) });
});

r.patch('/vendors/:id/status', async (req, res) => {
  const v = await Vendor.findById(req.params.id); if (!v) throw new HttpError(404, 'Vendor not found.');
  const to = req.body.status; if (!['active', 'inactive'].includes(to)) throw new HttpError(400, 'Unknown status.');
  const was = v.status; v.status = to; if (to !== 'active') endAllSessions(v); await v.save();
  await audit(req, was === 'pending' && to === 'active' ? 'Approved vendor registration' : to === 'active' ? 'Activated vendor account' : 'Deactivated vendor account', `Stall ${v.stall}${was === 'pending' ? ' - ' + v.business : ''}`);
  res.json({ vendor: v });
});

r.post('/vendors/:id/reset-password', async (req, res) => {
  const v = await Vendor.findById(req.params.id); if (!v) throw new HttpError(404, 'Vendor not found.');
  const temp = tempPassword(); v.passwordHash = await bcrypt.hash(temp, 10); endAllSessions(v); await v.save();
  await audit(req, 'Reset password', `Stall ${v.stall}`);
  res.json({ temporaryPassword: temp });
});

r.get('/users', async (_req, res) => res.json({ users: (await User.find().sort({ created: 1 })).map((u) => u.toJSON()) }));

async function userInput(b, existing) {
  const name = str(b.name, 80); const email = str(b.email, 80).toLowerCase(); const title = ['Administrator', 'Price Collector', 'Report Officer'].includes(b.title) ? b.title : 'Administrator';
  const errors = {};
  if (!name) errors.name = 'Enter a name.';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email.';
  else if (await User.exists({ email, _id: { $ne: existing?.id } })) errors.email = 'An account with this email already exists.';
  if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', { errors });
  return { name, email, title };
}
r.post('/users', async (req, res) => {
  const data = await userInput(req.body); const temp = tempPassword();
  const u = await User.create({ ...data, passwordHash: await bcrypt.hash(temp, 10), status: 'active', created: isoDate(new Date()) });
  await audit(req, 'Added administrator', u.email);
  res.status(201).json({ user: u, temporaryPassword: temp });
});
r.patch('/users/:id', async (req, res) => {
  const u = await User.findById(req.params.id); if (!u) throw new HttpError(404, 'User not found.');
  Object.assign(u, await userInput(req.body, u)); await u.save();
  await audit(req, 'Updated user', u.email);
  res.json({ user: u });
});
r.patch('/users/:id/status', async (req, res) => {
  const u = await User.findById(req.params.id); if (!u) throw new HttpError(404, 'User not found.');
  if (u.id === req.user.id) throw new HttpError(400, 'You cannot deactivate your own account.');
  const to = req.body.status; if (!['active', 'inactive'].includes(to)) throw new HttpError(400, 'Unknown status.');
  u.status = to; if (to !== 'active') endAllSessions(u); await u.save();
  await audit(req, to === 'active' ? 'Activated user' : 'Deactivated user', u.email);
  res.json({ user: u });
});
r.post('/users/:id/reset-password', async (req, res) => {
  const u = await User.findById(req.params.id); if (!u) throw new HttpError(404, 'User not found.');
  const temp = tempPassword(); u.passwordHash = await bcrypt.hash(temp, 10); endAllSessions(u); await u.save();
  await audit(req, 'Reset password', u.email);
  res.json({ temporaryPassword: temp });
});

export default r;
