import { FIELD_DEFS, groupById } from './catalog.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PH_MOBILE_RE = /^(09|\+639)\d{9}$/;
export const STALL_RE = /^[A-Z]{1,2}-?\d{1,3}$/;

export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Use at least 8 characters including a letter and a number.';
  if (pw.length > 128) return 'Use at most 128 characters.';
  return null;
}
export const phoneProblem = (v) => (v && !PH_MOBILE_RE.test(String(v).replace(/\s/g, '')) ? 'Use a PH mobile format, e.g. 09171234567.' : null);

export function priceKeyFor(groupId) { return groupById(groupId)?.fields.includes('pricePerKg') ? 'pricePerKg' : 'prevailingPrice'; }

export function validatePriceValues(groupId, raw = {}) {
  const g = groupById(groupId);
  const values = {}; const errors = {};
  if (!g) return { values, errors: { _: 'Unknown commodity group.' } };
  for (const key of g.fields) {
    const f = FIELD_DEFS[key];
    const v = raw[key];
    if (f.type === 'rating') {
      const n = Number(v);
      if (v == null || v === '') { if (f.required) errors[key] = 'Choose a rating from 1 to 5.'; continue; }
      if (!Number.isInteger(n) || n < 1 || n > 5) { errors[key] = 'Choose a rating from 1 to 5.'; continue; }
      values[key] = n; continue;
    }
    const s = String(v ?? '').trim();
    if (!s) { if (f.required) errors[key] = `${f.label} is required.`; continue; }
    if (f.type === 'number') {
      const clean = s.replace(/,/g, '');
      if (!/^\d+(\.\d{1,2})?$/.test(clean)) { errors[key] = 'Enter a number (up to 2 decimal places), without letters or symbols.'; continue; }
      const n = parseFloat(clean);
      if (f.min != null && n < f.min) { errors[key] = f.min > 0 ? 'Must be greater than 0.' : 'Cannot be negative.'; continue; }
      if (f.price && n > 100000) { errors[key] = 'That price looks too large. Check the amount.'; continue; }
      values[key] = n;
    } else if (f.type === 'select') {
      if (!f.options.includes(s)) { errors[key] = `Choose a valid ${f.label.toLowerCase()}.`; continue; }
      values[key] = s;
    } else {
      values[key] = s.slice(0, f.type === 'textarea' ? 500 : 120);
    }
  }
  if (values.volumeSold != null && values.volumePurchased != null && values.volumeSold > values.volumePurchased) errors.volumeSold = 'Volume sold cannot be more than volume purchased.';
  return { values, errors };
}
