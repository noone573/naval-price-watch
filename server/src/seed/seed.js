import bcrypt from 'bcryptjs';
import { buildProducts, hash, DEFAULT_UNITS, groupById } from '@npw/shared/catalog.js';
import { DAY, startOfDay, weekStart, weekIndex, weekDate, isoDate, roundPrice } from '@npw/shared/dates.js';
import { ALL_MODELS, Product, Vendor, User, Submission, FieldRecord, Market, Log, Announcement, SampleHistory, Settings, Otp, newId } from '../models/index.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

const VOLATILITY = { rice: [0.02, 0.006], spices: [0.14, 0.035], vegetables: [0.12, 0.03], fruits: [0.08, 0.02], chicken: [0.04, 0.012], pork: [0.04, 0.01], beef: [0.03, 0.008], carabeef: [0.03, 0.008], eggs: [0.05, 0.012], basic: [0.02, 0.006], fish: [0.09, 0.025], seafood: [0.08, 0.022], rootcrops: [0.07, 0.02] };

function baseSeries(p, curWeek) {
  const h = hash(p.id); const r = rng(h);
  const [amp, sigma] = VOLATILITY[p.groupId] || [0.05, 0.015];
  const drift = (0.015 + (h % 60) / 1000) / 52;
  const phase = (h % 52) / 52 * Math.PI * 2;
  const out = new Array(curWeek + 1); let e = 0;
  for (let t = 0; t <= curWeek; t++) {
    e = 0.72 * e + gauss(r) * sigma;
    out[t] = p.base * Math.exp(drift * (t - curWeek)) * (1 + amp * Math.sin((2 * Math.PI * t) / 52 + phase)) * (1 + e);
  }
  return out;
}

const VENDOR_SEED = [
  ['A-01', 'Maria Santos', 'Santos Rice Trading', ['rice']], ['A-02', 'Jose Reyes', 'Reyes Grains & Basics', ['rice', 'basic']],
  ['B-01', 'Ana Cruz', 'Cruz Spice & Veggie Stall', ['spices', 'vegetables']], ['B-02', 'Pedro Garcia', 'Garcia Highland Greens', ['vegetables']],
  ['B-03', 'Luz Mendoza', 'Mendoza Fruit Stand', ['fruits']], ['B-04', 'Ramon Flores', 'Flores Fruits & Root Crops', ['fruits', 'rootcrops']],
  ['C-01', 'Teresa Villanueva', 'Villanueva Poultry', ['chicken', 'eggs']], ['C-02', 'Carlos Ramos', 'Ramos Chicken & Eggs', ['chicken', 'eggs']],
  ['C-03', 'Rosa Bautista', 'Bautista Meat Shop', ['pork']], ['C-04', 'Antonio Aquino', 'Aquino Pork Stall', ['pork']],
  ['C-05', 'Elena Castillo', 'Castillo Beef & Cara-Beef', ['beef', 'carabeef']], ['C-06', 'Miguel Navarro', 'Navarro Meats', ['beef', 'carabeef']],
  ['D-01', 'Grace Domingo', 'Domingo Fish Vendor', ['fish', 'seafood']], ['D-02', 'Roberto Salazar', 'Salazar Seafoods', ['fish', 'seafood']],
  ['D-03', 'Carmen Torres', 'Torres Sari-sari Produce', ['rootcrops', 'spices', 'basic']], ['E-01', 'Daniel Lim', 'Lim Fresh Produce', ['vegetables', 'fruits']],
];
const SOURCES = ['Ormoc City', 'Tacloban City', 'Local farm (Naval)', 'Caibiran', 'Almeria', 'Cebu City', 'Kawayan', 'Biliran', 'Supplier delivery', 'Local fishermen'];

export async function seedDatabase({ log = console.log } = {}) {
  const TODAY = startOfDay(new Date());
  const CUR_WEEK = weekIndex(TODAY);
  const products = buildProducts();
  const series = new Map(products.map((p) => [p.id, baseSeries(p, CUR_WEEK)]));
  const S = (p) => series.get(p.id);

  const [vendorHash, adminHash, collectorHash, reportsHash] = await Promise.all(['vendor123', 'admin123', 'collect123', 'reports123'].map((pw) => bcrypt.hash(pw, 10)));
  const vendors = VENDOR_SEED.map(([stall, name, business, groups], i) => ({
    id: 'v' + (i + 1), stall, name, business, groups, passwordHash: vendorHash,
    status: stall === 'E-01' ? 'pending' : 'active', phone: '', email: '',
    section: groups.includes('fish') || groups.includes('seafood') ? 'Fish Section' : groups.some((g) => ['pork', 'beef', 'carabeef', 'chicken'].includes(g)) ? 'Meat Section' : 'Dry & Produce Section',
    marketId: 'm1', permit: '', address: 'Naval, Biliran', suppliers: [{ name: 'Local supplier', location: SOURCES[i % SOURCES.length], items: 'Assorted' }],
    joined: isoDate(new Date(2023, i % 12, 1 + i)), lastLogin: null,
  }));

  const r = rng(20261126);
  const submissions = [];
  const ws = weekStart(TODAY);
  const daysSoFar = Math.max(1, Math.round((TODAY - ws) / DAY) + 1);
  const overdue = new Set(['v15']);
  const makeSub = (p, v, price, day, status) => {
    const g = groupById(p.groupId); const vol = Math.round(10 + r() * 90); const values = {};
    if (g.id === 'rice') Object.assign(values, { brand: 'House brand', riceType: p.subgroup === 'Corn' ? (p.name.includes('Grits') ? 'Corn grits' : 'Corn grain') : p.subgroup === 'Palay' ? 'Palay' : p.subgroup === 'NFA Rice' ? 'NFA Well Milled' : p.name, weightPerSack: 25, source: SOURCES[Math.floor(r() * 4)], countryOfOrigin: p.subgroup.startsWith('Imported') ? 'Vietnam' : 'Philippines', supplier: 'Local supplier', pricePerKg: price, totalInventory: Math.round(20 + r() * 80), inventoryLifespan: 30, storageRating: 3 + Math.floor(r() * 3), avgDailySales: Math.round(2 + r() * 8), remarks: '' });
    else Object.assign(values, { source: SOURCES[Math.floor(r() * SOURCES.length)], volumePurchased: vol, volumeSold: Math.round(vol * (0.5 + r() * 0.45)), prevailingPrice: price, remarks: '' });
    if (g.fields.includes('buyingPrice')) values.buyingPrice = roundPrice(price * (0.78 + r() * 0.1));
    const created = new Date(day.getTime() + (7 + Math.floor(r() * 9)) * 3600000);
    return { _id: newId('s'), vendorId: v.id, productId: p.id, groupId: p.groupId, price, values, date: isoDate(day), week: weekIndex(day), createdAt: created, status, reviewNote: '', reviewedBy: status === 'approved' ? 'MASO Administrator' : null, reviewedAt: status === 'approved' ? created : null, origin: 'vendor', sample: true };
  };
  for (const p of products) {
    const sellers = vendors.filter((v) => v.status === 'active' && !overdue.has(v.id) && v.groups.includes(p.groupId));
    const pick = sellers.filter(() => r() < 0.85).slice(0, 3);
    if (!pick.length && sellers.length) pick.push(sellers[0]);
    for (const v of pick) {
      const day = new Date(ws.getTime() + Math.floor(r() * daysSoFar) * DAY);
      submissions.push(makeSub(p, v, roundPrice(S(p)[CUR_WEEK] * (0.985 + r() * 0.07)), day, 'approved'));
    }
  }
  const findP = (id) => products.find((x) => x.id === id); const findV = (id) => vendors.find((x) => x.id === id);
  for (const [pid, vid, f] of [['rice:local-commercial-rice-premium-yellow-tag', 'v1', 1.02], ['spices:red-onion', 'v3', 1.24], ['vegetables:highland-carrots', 'v4', 0.98], ['fruits:banana-lakatan', 'v5', 1.01], ['chicken:whole', 'v7', 1.03], ['pork:liempo', 'v9', 1.19], ['beef:tenderloin', 'v11', 1.0], ['fish:bangus', 'v13', 1.05], ['seafood:alimango-crab', 'v14', 0.78], ['eggs:large', 'v8', 1.02], ['basic:cooking-oil-1l', 'v2', 1.0], ['rootcrops:ube', 'v6', 1.04]]) {
    const p = findP(pid), v = findV(vid); if (!p || !v) continue;
    submissions.push(makeSub(p, v, roundPrice(S(p)[CUR_WEEK] * f), TODAY, 'pending'));
  }
  for (const [pid, vid, f, note] of [['spices:garlic-native', 'v3', 1.6, 'Price is far above the prevailing range observed this week. Please re-check the per-kg amount.'], ['pork:pork-chop', 'v10', 0.5, 'Entered value appears to be per ½ kg, not per kg. Please resubmit the per-kg price.']]) {
    const p = findP(pid), v = findV(vid); if (!p || !v) continue;
    const s = makeSub(p, v, roundPrice(S(p)[CUR_WEEK] * f), new Date(TODAY.getTime() - DAY), 'rejected');
    Object.assign(s, { reviewNote: note, reviewedBy: 'MASO Administrator', reviewedAt: new Date(TODAY.getTime() - DAY / 2) });
    submissions.push(s);
  }
  const old = findP('rootcrops:cassava');
  submissions.push(makeSub(old, findV('v15'), roundPrice(S(old)[CUR_WEEK - 2]), new Date(ws.getTime() - 10 * DAY), 'approved'));

  const markets = [
    { id: 'm1', name: 'Naval Public Market', location: 'Naval, Biliran', status: 'active', collector: 'Field Collector', sections: 'Dry goods, Produce, Meat', schedule: 'Tuesdays, 7:00 AM', factor: 1, notes: 'Main market.' },
    { id: 'm2', name: 'Naval Public Market - Fish & Seafood Section', location: 'Naval, Biliran', status: 'active', collector: 'Field Collector', sections: 'Fish, Sea foods', schedule: 'Tuesdays, 5:30 AM', factor: 0.97, notes: 'Fish and seafood stalls.' },
    { id: 'm3', name: 'Satellite Market', location: 'To be announced', status: 'inactive', collector: 'Unassigned', sections: 'Produce', schedule: 'Not scheduled', factor: 1.04, notes: 'Not monitored yet.' },
  ];
  const key = products.filter((p) => (hash(p.id) % 7 === 0) || ['rice:nfa-rice-nfa-rice-well-milled', 'spices:red-onion', 'chicken:whole', 'pork:liempo', 'fish:bangus', 'eggs:large', 'basic:sugar-refined'].includes(p.id));
  const fieldRecords = [];
  for (let w = CUR_WEEK - 11; w <= CUR_WEEK; w++) {
    const d = new Date(weekDate(w).getTime() + DAY);
    if (d > TODAY) continue;
    for (const m of markets.filter((x) => x.status === 'active')) {
      for (const p of key) {
        if (m.id === 'm2' && !['fish', 'seafood'].includes(p.groupId) && hash(p.id + m.id) % 3) continue;
        const price = roundPrice(S(p)[w] * m.factor * (0.98 + r() * 0.05));
        fieldRecords.push({ _id: newId('f'), productId: p.id, marketId: m.id, date: isoDate(d), week: w, price, values: { prevailingPrice: price, source: SOURCES[Math.floor(r() * SOURCES.length)] }, collector: m.collector, origin: 'maso', createdAt: d, sample: true });
      }
    }
  }
  const users = [
    { _id: 'u1', name: 'MASO Administrator', email: 'admin@maso.demo', passwordHash: adminHash, title: 'Administrator', status: 'active', created: '2024-01-08' },
    { _id: 'u2', name: 'Field Collector', email: 'collector@maso.demo', passwordHash: collectorHash, title: 'Price Collector', status: 'active', created: '2024-02-12' },
    { _id: 'u3', name: 'Report Officer', email: 'reports@maso.demo', passwordHash: reportsHash, title: 'Report Officer', status: 'inactive', created: '2024-05-20' },
  ];
  const t = (h) => new Date(Date.now() - h * 3600000);
  const logs = [
    ['MASO Administrator', 'Signed in (OTP verified)', 'Session', 1], ['Field Collector', 'Entered field price', 'Chicken - Whole @ Naval Public Market', 3],
    ['MASO Administrator', 'Approved vendor submission', 'Pork - Liempo (Stall C-03)', 5], ['MASO Administrator', 'Rejected vendor submission', 'Spices - Garlic (Native) (Stall B-01)', 20],
    ['MASO Administrator', 'Exported report (PDF)', 'Weekly price report', 26], ['Report Officer', 'Generated monthly report', 'October price summary', 50],
    ['MASO Administrator', 'Updated product', 'Fruits - Calamansi (unit: gatos)', 72], ['MASO Administrator', 'Activated vendor account', 'Stall D-03', 96],
    ['MASO Administrator', 'Changed settings', 'Anomaly threshold → 15%', 120], ['Field Collector', 'Entered field price', 'Fish - Bangus @ Fish & Seafood Section', 150],
    ['MASO Administrator', 'Deactivated user', 'Report Officer', 200], ['MASO Administrator', 'Added product', 'Vegetables - Lettuce', 260],
  ].map(([actor, action, target, h]) => ({ _id: newId('l'), actor, action, target, time: t(h), sample: true }));
  const announcements = [
    { _id: 'a1', title: 'Weekly price submission reminder', body: 'Please submit your stall prices before the weekly deadline shown on your dashboard.', date: isoDate(TODAY), sample: true },
    { _id: 'a2', title: 'Use per-kilogram prices', body: 'Unless the product says otherwise (pack, gatos, piece, bottle), enter prices per kilogram.', date: isoDate(new Date(TODAY.getTime() - 3 * DAY)), sample: true },
    { _id: 'a3', title: 'Monthly market cleanup', body: 'Stalls close at 3:00 PM on the last Saturday of the month for cleaning.', date: isoDate(new Date(TODAY.getTime() - 9 * DAY)), sample: true },
  ];
  const histories = products.filter((p) => p.base > 0).map((p) => ({ _id: p.id, prices: S(p).slice(0, CUR_WEEK).map((v) => roundPrice(v * 1.03)) }));

  await Promise.all([...Object.values(ALL_MODELS), Otp].map((M) => M.deleteMany({})));
  await Product.insertMany(products.map(({ id, ...p }) => ({ _id: id, ...p })));
  await Vendor.insertMany(vendors.map(({ id, ...v }) => ({ _id: id, ...v })));
  await User.insertMany(users);
  await Submission.insertMany(submissions);
  await FieldRecord.insertMany(fieldRecords);
  await Market.insertMany(markets.map(({ id, ...m }) => ({ _id: id, ...m })));
  await Log.insertMany(logs);
  await Announcement.insertMany(announcements);
  await SampleHistory.insertMany(histories);
  await Settings.create({ _id: 'settings', units: [...DEFAULT_UNITS] });
  log(`[seed] ${products.length} products, ${vendors.length} vendors, ${submissions.length} submissions, ${fieldRecords.length} field records, ${histories.length} sample histories (weeks 0-${CUR_WEEK - 1}).`);
}

export async function seedIfEmpty() {
  if (await Product.estimatedDocumentCount()) return false;
  console.log('[seed] Empty database - loading sample data...');
  await seedDatabase();
  return true;
}
