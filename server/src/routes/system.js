import { Router } from 'express';
import { DAYS } from '@npw/shared/dates.js';
import { ALL_MODELS, Log, getSettings } from '../models/index.js';
import { computeNotices } from '../services/notices.js';
import { seedDatabase } from '../seed/seed.js';
import { HttpError, requireAdmin, audit, clearSession } from '../middleware/auth.js';

const r = Router();
r.use(requireAdmin);

r.get('/notifications', async (_req, res) => res.json({ notices: await computeNotices() }));
r.post('/notifications/read', async (req, res) => {
  const s = await getSettings();
  const ids = req.body.all ? (await computeNotices()).map((n) => n.id) : (Array.isArray(req.body.ids) ? req.body.ids : []).map(String);
  s.readNotices = [...new Set([...s.readNotices, ...ids])].slice(-2000); await s.save();
  res.json({ ok: true });
});
r.post('/notifications/dismiss', async (req, res) => {
  const s = await getSettings(); const id = String(req.body.id ?? '');
  if (id && !s.dismissedNotices.includes(id)) { s.dismissedNotices.push(id); s.dismissedNotices = s.dismissedNotices.slice(-2000); await s.save(); }
  res.json({ ok: true });
});

r.get('/logs', async (_req, res) => res.json({ logs: await Log.find().sort({ time: -1 }).limit(1000) }));

r.get('/settings', async (_req, res) => { const { readNotices, dismissedNotices, reportNotices, ...s } = (await getSettings()).toJSON(); res.json({ settings: s }); });
r.put('/settings', async (req, res) => {
  const b = req.body; const s = await getSettings(); const errors = {};
  const num = (k, min, max, int) => { const v = Number(b[k]); if (b[k] === '' || b[k] == null || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) { errors[k] = `Enter ${int ? 'a whole number' : 'a number'} from ${min} to ${max}.`; return null; } return v; };
  const next = {
    anomalyThreshold: num('anomalyThreshold', 1, 100), overdueDays: num('overdueDays', 1, 60, true), backupRetention: num('backupRetention', 1, 52, true),
    deadlineDay: DAYS.includes(b.deadlineDay) ? b.deadlineDay : (errors.deadlineDay = 'Choose a day.', null),
    deadlineTime: /^\d{2}:\d{2}$/.test(b.deadlineTime || '') ? b.deadlineTime : (errors.deadlineTime = 'Choose a time.', null),
    reportDay: DAYS.includes(b.reportDay) ? b.reportDay : (errors.reportDay = 'Choose a day.', null),
    weightUnit: ['kg', 'g', 'sack'].includes(b.weightUnit) ? b.weightUnit : (errors.weightUnit = 'Choose a unit.', null),
    autoBackup: ['off', 'daily', 'weekly', 'monthly'].includes(b.autoBackup) ? b.autoBackup : (errors.autoBackup = 'Choose a frequency.', null),
  };
  if (Object.keys(errors).length) throw new HttpError(400, 'Settings not saved - please fix the highlighted fields.', { errors });
  const labels = { anomalyThreshold: 'Anomaly threshold %', overdueDays: 'Overdue days', deadlineDay: 'Deadline day', deadlineTime: 'Deadline time', reportDay: 'Report day', weightUnit: 'Weight unit', autoBackup: 'Auto backup', backupRetention: 'Backups kept' };
  const changes = [];
  for (const [k, v] of Object.entries(next)) if (s[k] !== v) { changes.push(`${labels[k]} → ${v}`); s[k] = v; }
  await s.save();
  if (changes.length) await audit(req, 'Changed settings', changes.join('; '));
  res.json({ changes: changes.length });
});

r.get('/backup', async (req, res) => {
  const data = {};
  for (const [name, M] of Object.entries(ALL_MODELS)) data[name] = await M.find().lean();
  const s = await getSettings(); s.lastBackup = new Date(); await s.save();
  await audit(req, 'Downloaded backup', 'Full database (JSON)');
  res.json({ format: 'npw-backup', version: 2, createdAt: new Date().toISOString(), data });
});

r.post('/restore', async (req, res) => {
  const b = req.body;
  if (b?.format !== 'npw-backup' || b.version !== 2 || !b.data || !Array.isArray(b.data.Product) || !Array.isArray(b.data.User)) throw new HttpError(400, 'This file is not a Price Watch server backup (version 2).');
  if (!b.data.User.some((u) => u.status === 'active')) throw new HttpError(400, 'The backup has no active administrator, so nobody could sign in after restoring.');
  for (const [name, M] of Object.entries(ALL_MODELS)) {
    const docs = Array.isArray(b.data[name]) ? b.data[name] : [];
    await M.deleteMany({});
    if (docs.length) await M.insertMany(docs, { ordered: false });
  }
  await audit(req, 'Restored backup', `${b.data.Product.length} products, ${(b.data.Submission || []).length} submissions`);
  res.json({ ok: true });
});

r.post('/reset', async (_req, res) => {
  await seedDatabase();
  clearSession(res);
  res.json({ ok: true });
});

export default r;
