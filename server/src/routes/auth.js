import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { GROUPS } from '@npw/shared/catalog.js';
import { EMAIL_RE, STALL_RE, passwordProblem, phoneProblem } from '@npw/shared/validate.js';
import { config } from '../config.js';
import { User, Vendor, Otp, Log } from '../models/index.js';
import { HttpError, setSession, clearSession, endAllSessions, audit } from '../middleware/auth.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Wait a few minutes and try again.' } });
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const OTP_MINUTES = 5;

r.get('/me', (req, res) => res.json({ user: req.user }));

r.post('/vendor/login', limiter, async (req, res) => {
  const stall = str(req.body.stall, 10).toUpperCase(); const pw = String(req.body.password ?? '');
  if (!stall || !pw) throw new HttpError(400, 'Enter your stall number and password.');
  const v = await Vendor.findOne({ stall });
  if (!v || !(await bcrypt.compare(pw, v.passwordHash))) throw new HttpError(401, 'Stall number or password is incorrect.');
  if (v.status === 'pending') throw new HttpError(403, 'Your registration is still waiting for approval.');
  if (v.status !== 'active') throw new HttpError(403, 'This vendor account is deactivated. Please contact the market office.');
  v.lastLogin = new Date(); await v.save();
  setSession(res, { role: 'vendor', id: v.id, sessionVersion: v.sessionVersion });
  req.user = { ...v.toJSON(), role: 'vendor' };
  await audit(req, 'Signed in', `Vendor stall ${v.stall}`);
  res.json({ user: req.user });
});

async function issueOtp(user) {
  await Otp.deleteMany({ userId: user.id });
  const code = String(crypto.randomInt(100000, 1000000));
  const otp = await Otp.create({ userId: user.id, codeHash: await bcrypt.hash(code, 8), expiresAt: new Date(Date.now() + OTP_MINUTES * 60000) });
  return { otpId: otp.id, email: user.email, expiresAt: otp.expiresAt, ...(config.showOtp ? { demoCode: code } : {}) };
}

r.post('/admin/login', limiter, async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase(); const pw = String(req.body.password ?? '');
  if (!EMAIL_RE.test(email) || !pw) throw new HttpError(400, 'Enter a valid email address and password.');
  const u = await User.findOne({ email });
  if (!u || !(await bcrypt.compare(pw, u.passwordHash))) throw new HttpError(401, 'Email or password is incorrect.');
  if (u.status !== 'active') throw new HttpError(403, 'This administrator account is deactivated.');
  res.json(await issueOtp(u));
});

r.post('/admin/resend', limiter, async (req, res) => {
  const old = await Otp.findById(str(req.body.otpId, 40));
  if (!old) throw new HttpError(400, 'This sign-in attempt has expired. Start again.');
  const u = await User.findById(old.userId);
  if (!u || u.status !== 'active') throw new HttpError(400, 'This sign-in attempt has expired. Start again.');
  res.json(await issueOtp(u));
});

r.post('/admin/verify', limiter, async (req, res) => {
  const code = str(req.body.code, 6);
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter all 6 digits.');
  const otp = await Otp.findById(str(req.body.otpId, 40));
  if (!otp || otp.expiresAt < new Date()) throw new HttpError(400, 'This code has expired. Select "Resend code".');
  if (!(await bcrypt.compare(code, otp.codeHash))) {
    otp.tries += 1;
    if (otp.tries >= 3) { await otp.deleteOne(); throw new HttpError(400, 'Too many incorrect attempts. Request a new code.'); }
    await otp.save();
    const left = 3 - otp.tries;
    throw new HttpError(400, `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.`);
  }
  await otp.deleteOne();
  const u = await User.findById(otp.userId);
  if (!u || u.status !== 'active') throw new HttpError(403, 'This administrator account is deactivated.');
  u.lastLogin = new Date(); await u.save();
  setSession(res, { role: 'admin', id: u.id, sessionVersion: u.sessionVersion });
  req.user = { ...u.toJSON(), role: 'admin' };
  await audit(req, 'Signed in (OTP verified)', 'Session');
  res.json({ user: req.user });
});

r.post('/register', limiter, async (req, res) => {
  const b = req.body; const errors = {};
  const name = str(b.name, 80), business = str(b.business, 80), stall = str(b.stall, 10).toUpperCase(), phone = str(b.phone, 13);
  const groups = Array.isArray(b.groups) ? [...new Set(b.groups.filter((g) => GROUPS.some((x) => x.id === g)))] : [];
  if (!name) errors.name = 'Enter your full name.';
  if (!business) errors.business = 'Enter your business name.';
  if (!stall) errors.stall = 'Enter your stall number.';
  else if (!STALL_RE.test(stall)) errors.stall = 'Use a format like A-01.';
  else if (await Vendor.exists({ stall })) errors.stall = 'This stall number is already registered.';
  if (phoneProblem(phone)) errors.phone = phoneProblem(phone);
  if (!groups.length) errors.groups = 'Select at least one commodity group.';
  const pp = passwordProblem(b.password); if (pp) errors.password = pp;
  if (Object.keys(errors).length) throw new HttpError(400, 'Please fix the highlighted fields.', { errors });
  const v = await Vendor.create({ stall, name, business, groups, phone, passwordHash: await bcrypt.hash(b.password, 10), status: 'pending', joined: new Date().toISOString().slice(0, 10) });
  await Log.create({ actor: `${name} (Stall ${stall})`, action: 'Vendor registered (pending approval)', target: `Stall ${stall} - ${business}` });
  res.status(201).json({ vendor: { stall: v.stall, business: v.business, status: v.status } });
});

r.post('/logout', async (req, res) => {
  if (req.user) { await audit(req, 'Signed out', 'Session'); endAllSessions(req.account); await req.account.save(); }
  clearSession(res);
  res.json({ ok: true });
});

export default r;
