import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User, Vendor, Log } from '../models/index.js';

export const COOKIE = 'npw_session';

export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}

export function setSession(res, { role, id, sessionVersion = 0 }) {
  const token = jwt.sign({ role, id, sv: sessionVersion }, config.jwtSecret, { expiresIn: `${config.sessionHours}h`, algorithm: 'HS256' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: config.sessionHours * 3600000, path: '/' });
}
export function clearSession(res) { res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.isProd, path: '/' }); }
export function endAllSessions(doc) { doc.sessionVersion = (doc.sessionVersion || 0) + 1; }

export async function loadUser(req, _res, next) {
  req.user = null;
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  try {
    const { role, id, sv } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const doc = role === 'admin' ? await User.findById(String(id)) : role === 'vendor' ? await Vendor.findById(String(id)) : null;
    if (doc && doc.status === 'active' && (doc.sessionVersion || 0) === sv) { req.user = { ...doc.toJSON(), role }; req.account = doc; }
  } catch {}
  next();
}

export const requireRole = (role) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
  if (req.user.role !== role) return next(new HttpError(403, `This action is only for ${role === 'admin' ? 'MASO administrators' : 'vendors'}.`));
  next();
};
export const requireAdmin = requireRole('admin');
export const requireVendor = requireRole('vendor');

export const actorName = (u) => (u ? (u.role === 'vendor' ? `${u.name} (Stall ${u.stall})` : u.name) : 'System');
export async function audit(req, action, target) {
  await Log.create({ actor: actorName(req.user), action, target, time: new Date(), sample: false });
}
