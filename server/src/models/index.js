import mongoose from 'mongoose';

const { Schema, model } = mongoose;
export const newId = (p = '') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const toJSON = {
  virtuals: false,
  versionKey: false,
  transform: (_doc, ret) => { ret.id = ret._id; delete ret._id; delete ret.passwordHash; delete ret.sessionVersion; return ret; },
};
const opts = (extra = {}) => ({ toJSON, toObject: toJSON, ...extra });
const id = (prefix) => ({ type: String, default: () => newId(prefix) });

export const Product = model('Product', new Schema({
  _id: id('p'), name: { type: String, required: true, trim: true }, subgroup: { type: String, default: '' },
  groupId: { type: String, required: true, index: true }, unit: { type: String, required: true },
  base: { type: Number, default: 0 }, active: { type: Boolean, default: true }, custom: { type: Boolean, default: false },
}, opts()));

const Supplier = new Schema({ name: String, location: String, items: String }, { _id: false });
export const Vendor = model('Vendor', new Schema({
  _id: id('v'), stall: { type: String, required: true, unique: true }, name: { type: String, required: true }, business: { type: String, required: true },
  groups: [String], passwordHash: { type: String, required: true }, status: { type: String, enum: ['pending', 'active', 'inactive'], default: 'pending' },
  phone: { type: String, default: '' }, email: { type: String, default: '' }, section: { type: String, default: '' }, marketId: { type: String, default: 'm1' },
  permit: { type: String, default: '' }, address: { type: String, default: '' }, suppliers: [Supplier], joined: String, lastLogin: Date,
  sessionVersion: { type: Number, default: 0 },
}, opts()));

export const User = model('User', new Schema({
  _id: id('u'), name: { type: String, required: true }, email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true }, role: { type: String, default: 'admin' }, title: { type: String, default: 'Administrator' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' }, lastLogin: Date, created: String,
  sessionVersion: { type: Number, default: 0 },
}, opts()));

export const Submission = model('Submission', new Schema({
  _id: id('s'), vendorId: { type: String, index: true }, productId: { type: String, index: true }, groupId: String,
  price: Number, values: { type: Schema.Types.Mixed, default: {} }, date: { type: String, index: true }, week: { type: Number, index: true },
  createdAt: { type: Date, default: Date.now }, status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  reviewNote: { type: String, default: '' }, reviewedBy: { type: String, default: null }, reviewedAt: { type: Date, default: null },
  origin: { type: String, default: 'vendor' }, sample: { type: Boolean, default: false },
}, opts()));

export const FieldRecord = model('FieldRecord', new Schema({
  _id: id('f'), productId: { type: String, index: true }, marketId: { type: String, index: true }, date: { type: String, index: true }, week: Number,
  price: Number, values: { type: Schema.Types.Mixed, default: {} }, collector: String, origin: { type: String, default: 'field' },
  createdAt: { type: Date, default: Date.now }, sample: { type: Boolean, default: false },
}, opts()));

export const Market = model('Market', new Schema({
  _id: id('m'), name: { type: String, required: true }, location: String, status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  collector: String, sections: String, schedule: String, factor: { type: Number, default: 1 }, notes: String,
}, opts()));

export const Log = model('Log', new Schema({
  _id: id('l'), actor: String, action: String, target: String, time: { type: Date, default: Date.now, index: true }, sample: { type: Boolean, default: false },
}, opts()));

export const Announcement = model('Announcement', new Schema({
  _id: id('a'), title: String, body: String, date: String, sample: { type: Boolean, default: false },
}, opts()));

export const SampleHistory = model('SampleHistory', new Schema({ _id: String, prices: [Number] }, opts()));

const ReportNotice = new Schema({ id: String, title: String, time: Date }, { _id: false });
export const Settings = model('Settings', new Schema({
  _id: { type: String, default: 'settings' },
  anomalyThreshold: { type: Number, default: 15 }, overdueDays: { type: Number, default: 7 },
  deadlineDay: { type: String, default: 'Friday' }, deadlineTime: { type: String, default: '17:00' }, reportDay: { type: String, default: 'Monday' },
  currency: { type: String, default: 'PHP' }, currencySymbol: { type: String, default: '₱' }, weightUnit: { type: String, default: 'kg' }, decimals: { type: Number, default: 2 },
  autoBackup: { type: String, default: 'weekly' }, backupRetention: { type: Number, default: 4 }, lastBackup: Date,
  units: [String], readNotices: [String], dismissedNotices: [String], reportNotices: [ReportNotice],
}, opts()));

export const Otp = model('Otp', new Schema({
  _id: id('o'), userId: String, codeHash: String, expiresAt: { type: Date, index: { expires: 0 } }, tries: { type: Number, default: 0 },
}, opts()));

export async function getSettings() {
  return (await Settings.findById('settings')) || Settings.create({ _id: 'settings' });
}

export const ALL_MODELS = { Product, Vendor, User, Submission, FieldRecord, Market, Log, Announcement, SampleHistory, Settings };
