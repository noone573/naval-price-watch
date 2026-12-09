import { Router } from 'express';
import { GROUPS } from '@npw/shared/catalog.js';
import { EMAIL_RE, phoneProblem } from '@npw/shared/validate.js';
import { Vendor, Market, Announcement } from '../models/index.js';
import { HttpError, requireVendor, audit } from '../middleware/auth.js';

const r = Router();
r.use(requireVendor);
const str = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const SECTIONS = ['Dry & Produce Section', 'Meat Section', 'Fish Section', 'Other'];

r.get('/announcements', async (_req, res) => res.json({ announcements: await Announcement.find().sort({ date: -1 }) }));

r.put('/profile', async (req, res) => {
  const b = req.body; const errors = {};
  const data = {
    name: str(b.name, 80), phone: str(b.phone, 13), email: str(b.email, 80), address: str(b.address, 120), business: str(b.business, 80), permit: str(b.permit, 40),
    section: SECTIONS.includes(b.section) ? b.section : 'Other',
    groups: Array.isArray(b.groups) ? [...new Set(b.groups.filter((g) => GROUPS.some((x) => x.id === g)))] : [],
    suppliers: (Array.isArray(b.suppliers) ? b.suppliers : []).slice(0, 20).map((s) => ({ name: str(s?.name, 80), location: str(s?.location, 80), items: str(s?.items, 120) })).filter((s) => s.name || s.location || s.items),
    marketId: str(b.marketId, 40),
  };
  if (!data.name) errors.name = 'Enter your full name.';
  if (!data.business) errors.business = 'Enter your business name.';
  if (phoneProblem(data.phone)) errors.phone = phoneProblem(data.phone);
  if (data.email && !EMAIL_RE.test(data.email)) errors.email = 'Enter a valid email address.';
  if (!data.groups.length) errors.groups = 'Select at least one category.';
  if (!(await Market.exists({ _id: data.marketId }))) errors.marketId = 'Choose a market.';
  if (Object.keys(errors).length) throw new HttpError(400, `Profile not saved - fix ${Object.keys(errors).length} field${Object.keys(errors).length > 1 ? 's' : ''}.`, { errors });
  const v = await Vendor.findByIdAndUpdate(req.user.id, data, { returnDocument: 'after' });
  await audit(req, 'Updated vendor profile', `Stall ${v.stall}`);
  res.json({ user: { ...v.toJSON(), role: 'vendor' } });
});

export default r;
