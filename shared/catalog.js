export const FIELD_DEFS = {
  brand:            { label: 'Brand / variety', type: 'text', required: true, placeholder: 'e.g. Dinorado' },
  riceType:         { label: 'Rice type', type: 'select', required: true, options: ['Special (Blue tag)', 'Premium (Yellow tag)', 'Well Milled (White tag)', 'Regular Milled (White tag)', 'NFA Well Milled', 'Corn grain', 'Corn grits', 'Palay'] },
  weightPerSack:    { label: 'Weight per sack/package', type: 'number', unit: 'kg', required: true, min: 0.1 },
  source:           { label: 'Source', type: 'text', required: true, placeholder: 'e.g. Ormoc trader, own farm', list: 'sources' },
  countryOfOrigin:  { label: 'Country of origin', type: 'text', required: true, placeholder: 'e.g. Philippines, Vietnam' },
  supplier:         { label: 'Supplier', type: 'text', required: false, placeholder: 'Supplier name' },
  pricePerKg:       { label: 'Monitored price per kilogram', type: 'number', unit: '₱/kg', required: true, min: 0.01, price: true },
  totalInventory:   { label: 'Total inventory', type: 'number', unit: 'sacks', required: true, min: 0 },
  inventoryLifespan:{ label: 'Inventory lifespan', type: 'number', unit: 'days', required: false, min: 0 },
  storageRating:    { label: 'Storage facility rating', type: 'rating', required: true },
  avgDailySales:    { label: 'Average daily sales', type: 'number', unit: 'sacks/day', required: false, min: 0 },
  volumePurchased:  { label: 'Volume purchased', type: 'number', unitFrom: 'product', required: true, min: 0 },
  volumeSold:       { label: 'Volume sold', type: 'number', unitFrom: 'product', required: true, min: 0 },
  prevailingPrice:  { label: 'Prevailing price', type: 'number', unitFrom: 'price', required: true, min: 0.01, price: true },
  buyingPrice:      { label: 'Buying price', type: 'number', unitFrom: 'price', required: true, min: 0.01 },
  remarks:          { label: 'Remarks', type: 'textarea', required: false, placeholder: 'Optional notes (supply condition, quality, etc.)' },
};

const STD = ['source', 'volumePurchased', 'volumeSold', 'prevailingPrice', 'remarks'];
const BUY = ['prevailingPrice', 'buyingPrice', 'source', 'volumePurchased', 'volumeSold', 'remarks'];
const RICE = ['brand', 'riceType', 'weightPerSack', 'source', 'countryOfOrigin', 'supplier', 'pricePerKg', 'totalInventory', 'inventoryLifespan', 'storageRating', 'avgDailySales', 'remarks'];

const G = [
  {
    id: 'rice', name: 'Rice / Corn / Palay', short: 'Rice & Corn', icon: 'grain', fields: RICE, unit: 'kg', base: 52,
    products: [
      ['NFA Rice (Well Milled)', 'NFA Rice', 'kg', 38],
      ['Special (Blue tag)', 'Imported Commercial Rice', 'kg', 62],
      ['Premium (Yellow tag)', 'Imported Commercial Rice', 'kg', 56],
      ['Well Milled (White tag)', 'Imported Commercial Rice', 'kg', 50],
      ['Regular Milled (White tag)', 'Imported Commercial Rice', 'kg', 46],
      ['Special (Blue tag)', 'Local Commercial Rice', 'kg', 64],
      ['Premium (Yellow tag)', 'Local Commercial Rice', 'kg', 57],
      ['Well Milled (White tag)', 'Local Commercial Rice', 'kg', 51],
      ['Regular Milled (White tag)', 'Local Commercial Rice', 'kg', 47],
      ['Yellow Corn Grain', 'Corn', 'kg', 32],
      ['Yellow Corn Grits', 'Corn', 'kg', 44],
      ['White Corn Grain', 'Corn', 'kg', 34],
      ['White Corn Grits', 'Corn', 'kg', 46],
      ['Fresh', 'Palay', 'kg', 19],
      ['Dried', 'Palay', 'kg', 24],
    ],
  },
  {
    id: 'spices', name: 'Spices', short: 'Spices', icon: 'pepper', fields: STD, unit: 'kg', base: 160,
    products: [
      ['Red Onion (Imported)', '', 'kg', 150], ['Red Onion', '', 'kg', 180], ['Spring Onion', '', 'pack', 20],
      ['Onion White (Imported)', '', 'kg', 140], ['Garlic (Imported)', '', 'kg', 145], ['Garlic (Native)', '', 'kg', 320],
      ['Ginger', '', 'kg', 160], ['Sweet Pepper', '', 'kg', 230], ['Chilli (Labuyo)', '', 'kg', 300],
      ['Tomato', '', 'kg', 80], ['Lemonsito (Kalamansi)', '', 'kg', 75],
    ],
  },
  {
    id: 'vegetables', name: 'Vegetables', short: 'Vegetables', icon: 'leaf', fields: STD, unit: 'kg', base: 80,
    products: [
      ...['Ampalaya', 'Sitao', 'Pechay (Native)', 'Kalabasa (Squash)', 'Talong (Eggplant)', 'Kamatis (Tomato)', 'Upo', 'Pipino', 'Batong (Pole Beans)', 'Egg Plant', 'Radish', 'Singkamas']
        .map((n, i) => [n, 'Lowland', 'kg', [110, 90, 70, 45, 90, 80, 50, 60, 85, 90, 65, 55][i]]),
      ...['Cabbage (Scorpio)', 'Carrots', 'Cauliflower', 'White Potato', 'Baguio Beans', 'Pechay (Baguio) Umbok', 'Chinese Pechay', 'Chayote', 'Okra', 'Kangkong', 'Lettuce']
        .map((n, i) => [n, 'Highland', 'kg', [85, 110, 160, 100, 120, 90, 95, 55, 70, 45, 180][i]]),
    ],
  },
  {
    id: 'fruits', name: 'Fruits', short: 'Fruits', icon: 'apple', fields: STD, unit: 'kg', base: 100,
    products: [
      ['Calamansi', '', 'gatos', 25], ['Banana (Lakatan)', '', 'kg', 90], ['Banana (Latundan)', '', 'kg', 70],
      ['Banana (Saba/Cardava)', '', 'kg', 50], ['Banana (Stampilko)', '', 'kg', 55], ['Apple', '', 'kg', 180],
      ['Grapes', '', 'kg', 260], ['Papaya', '', 'kg', 55], ['Carabao Mango', '', 'kg', 160], ['Indian Mango', '', 'kg', 90],
      ['Watermelon', '', 'kg', 60], ['Pomelo', '', 'kg', 110], ['Lemon', '', 'kg', 200], ['Pears', '', 'kg', 190],
      ['Dalandan', '', 'kg', 100], ['Rambutan', '', 'kg', 90], ['Orange', '', 'kg', 170], ['Kiat-kiat', '', 'kg', 140],
      ['Pineapple', '', 'kg', 70], ['Mangosteen', '', 'kg', 150], ['Lansones', '', 'kg', 110], ['Jackfruit', '', 'kg', 60],
      ['Dragon Fruit', '', 'kg', 170], ['Santol', '', 'kg', 60],
    ],
  },
  {
    id: 'chicken', name: 'Chicken', short: 'Chicken', icon: 'drumstick', fields: STD, unit: 'kg', base: 200,
    products: [['Whole', '', 'kg', 200], ['Thigh', '', 'kg', 220], ['Wings', '', 'kg', 230], ['Feet', '', 'kg', 120], ['Skin', '', 'kg', 110], ['Cuts', '', 'kg', 210], ['Liver', '', 'kg', 180], ['Breast', '', 'kg', 240], ['Gizzard', '', 'kg', 190], ['Giniling', '', 'kg', 230]],
  },
  {
    id: 'pork', name: 'Pork', short: 'Pork', icon: 'meat', fields: STD, unit: 'kg', base: 320,
    products: [['Head', 240], ['Kasim (Shoulder)', 330], ['Hock (Pata)', 300], ['Loin (Lomo)', 350], ['Ribs', 340], ['Liempo', 380], ['Pigue (Ham)', 340], ['Feet', 220], ['Maskara', 230], ['Liver (Atay)', 250], ['Entrils (Tinae)', 220], ['Strips', 340], ['Ground (Giling)', 320], ['Sinigang Cut', 300], ['Adobo Cut', 330], ['Pork Steak', 350], ['Pork Chop', 350], ['Bones', 150]]
      .map(([n, b]) => [n, '', 'kg', b]),
  },
  {
    id: 'beef', name: 'Beef', short: 'Beef', icon: 'meat', fields: STD, unit: 'kg', base: 420,
    products: [['Head', 260], ['Maskara', 280], ['Chuck (Batok)', 420], ['Brisket (Pecho)', 430], ['Ribs (Tadyang)', 410], ['Flank (Camto)', 420], ['Tenderloin', 560], ['Sirloin (Tapadera)', 480], ['Round (Pigue)', 450], ['Shank (Tiil)', 380], ['Skin', 180], ['Liver (Atay)', 300], ['Entrils (Tinae)', 260], ['Bones', 180]]
      .map(([n, b]) => [n, '', 'kg', b]),
  },
  {
    id: 'carabeef', name: 'Cara-Beef (Carabao)', short: 'Cara-Beef', icon: 'meat', fields: STD, unit: 'kg', base: 380,
    products: [['Head', 240], ['Chuck (Paypay/Laitiran)', 380], ['Brisket (Pecho)', 390], ['Ribs (Tadyang)', 370], ['Flank (Camto)', 380], ['Tenderloin', 480], ['Sirloin (Tapadera)', 430], ['Round (Pigue)', 410], ['Shank (Tiil)', 350], ['Skin', 160], ['Liver (Atay)', 280], ['Entrils (Tinae)', 240]]
      .map(([n, b]) => [n, '', 'kg', b]),
  },
  {
    id: 'eggs', name: 'Eggs', short: 'Eggs', icon: 'egg', fields: BUY, unit: 'piece', base: 8,
    products: [['Jumbo', 10.5], ['Extra Large', 9.5], ['Large', 9], ['Medium', 8.25], ['Small', 7.5], ['Pewee', 6.5]].map(([n, b]) => [n, '', 'piece', b]),
  },
  {
    id: 'basic', name: 'Other Basic Commodities', short: 'Basic', icon: 'box', fields: BUY, unit: 'kg', base: 80,
    products: [['Refined', 'Sugar', 'kg', 92], ['Brown', 'Sugar', 'kg', 80], ['350 mL', 'Cooking Oil', 'bottle', 55], ['1L', 'Cooking Oil', 'bottle', 120]],
  },
  {
    id: 'fish', name: 'Fish', short: 'Fish', icon: 'fish', fields: BUY, unit: 'kg', base: 220,
    products: ['Bangus', 'Tilapia', 'Galunggong (Local)', 'Galunggong (Imported)', 'Alumahan', 'Sapsap', 'Tamban', 'Baga-Baga', 'Lapu-Lapu', 'Tulingan', 'Banisil', 'Lagaw', 'Malatindok', 'Matambaka', 'Dalagang Bukid', 'Talho', 'Salamin', 'Bat-og', 'Yellowfin', 'Hasa-Hasa', 'Manlawaan', 'Sagisihon', 'Larayan', 'Danggit', 'Pangalwan', 'Tangigue', 'Lapis', 'Bulis (cut)', 'Timbungan', 'Salay-Salay', 'Budloy', 'Pilas', 'Bagulan', 'Lambay', 'Mamsa', 'Lipti', 'Noos', 'Tasi', 'Adlo', 'Lumuan', 'Pagi (Stingray)', 'Lari', 'Kadlitan', 'Bolinao', 'Malasugi', 'Barilis', 'Bilong-Bilong', 'Lusod', 'Dangay', 'Tawa-ay', 'Puti-an', 'Buraw', 'Marapati']
      .map((n) => [n, '', 'kg']),
  },
  {
    id: 'seafood', name: 'Sea Foods', short: 'Sea Foods', icon: 'shell', fields: BUY, unit: 'kg', base: 350,
    products: [['Lukon (Prawn)', 550], ['Pasayan (Shrimp)', 420], ['Alimango (Crab)', 600], ['Hipon (Shrimp)', 300], ['Kugita (Octopus)', 320], ['Imbao (Clam)', 160], ['Tahong (Mussel)', 140], ['Gusaw (Shellfish)', 180], ['Lokot (Sea Snail)', 150], ['Bawo (Shell/Clam)', 140]].map(([n, b]) => [n, '', 'kg', b]),
  },
  {
    id: 'rootcrops', name: 'Root Crops', short: 'Root Crops', icon: 'root', fields: BUY, unit: 'kg', base: 70,
    products: [['Sweet Potato', 60], ['Cassava', 45], ['Taro (Gabi)', 80], ['Kuryoso', 70], ['Ube', 120]].map(([n, b]) => [n, '', 'kg', b]),
  },
];

export const DEFAULT_UNITS = ['kg', 'pack', 'piece', 'gatos', 'bottle', 'sack', 'bundle', 'tray'];

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const GROUPS = G.map(({ products, ...g }) => g);

export function buildProducts() {
  const out = [];
  for (const g of G) {
    for (const [name, sub, unit, base] of g.products) {
      const id = `${g.id}:${slug(sub ? sub + '-' + name : name)}`;
      const b = base ?? Math.round(g.base * (0.6 + (hash(id) % 1000) / 1000 * 1.0));
      out.push({ id, name, subgroup: sub || '', groupId: g.id, unit: unit || g.unit, base: b, active: true, custom: false });
    }
  }
  return out;
}

export function groupById(id) { return GROUPS.find((g) => g.id === id); }

export function productLabel(p) { return p.subgroup && !p.name.includes(p.subgroup) && ['rice', 'basic'].includes(p.groupId) ? `${p.subgroup} - ${p.name}` : p.name; }
