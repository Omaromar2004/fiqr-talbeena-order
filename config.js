/* =========================================================
   Shared config: used by the order page AND the quote API.
   Change prices, slabs, contact or bank details here only.
   (This file is public: never put passwords or API keys here.)
   ========================================================= */

/* Where the page sends quotation requests.
   '/api/quote' works when the whole project is hosted on Vercel.
   On GitHub Pages (static only), set this to your Vercel API, e.g.
   'https://fiqr-talbeena-order.vercel.app/api/quote' */
export const API_URL =
  typeof location !== 'undefined' && location.hostname.endsWith('github.io')
    ? 'https://fiqr-talbeena-order.vercel.app/api/quote'
    : '/api/quote';

export const BRAND = {
  company: 'FIQR FOODS',
  group: 'FIQRGROUPS',
  product: 'Fiqr Talbeena',
  tagline: 'Roasted barley porridge with dry fruits',
  whatsapp: '917829208722',            // country code + number, no "+"
  whatsappDisplay: '+91 78292 08722',
  address: '1130/12A, 9th Main, SJH Road, Vidyaranyapuram, Mysuru, Karnataka',
  fssai: '11226335000135',
  gstin: '29AFUPO5312G2Z1',
};

export const BANK = {
  bank: 'IndusInd Bank',
  accountName: 'FIQR FOODS',
  account: '257829208722',
  ifsc: 'INDB0002281',
  branch: 'JP Nagar, Mysuru',
  modes: 'NEFT · RTGS · IMPS · UPI',
  upi: '7829208722-6@ybl',             // PhonePe UPI ID; QR image is assets/upi-qr.png
  upiQr: 'assets/upi-qr.png',
};

export const PRICING = {
  packetsPerBox: 50,                    // 50 boxes (250g) in one carton
  packetSize: '250g',
  // Discount per box, decided by the bill at full price (before discount).
  // "over": the bill must be ABOVE this amount.
  tiers: [
    { over: 0,      off: 0  },
    { over: 40000,  off: 5  },
    { over: 75000,  off: 10 },
    { over: 100000, off: 15 },
  ],
  gstInclusive: true,
  minBoxes: 1,                          // minimum cartons
  maxBoxes: 9999,
  quoteValidDays: 7,
  bulkFrom: Infinity,                   // bulk note switched off (discount slabs cover it)
};

/* price = price per 250g box, incl. GST */
export const FLAVOURS = [
  { id: 'classic',   name: 'Classic',   price: 115, c: '#7B2D21', c2: '#F1E4CC', tint: '#F4EADA', img: 'assets/classic.webp' },
  { id: 'chocolate', name: 'Chocolate', price: 120, c: '#4B2E22', c2: '#E3D2C6', tint: '#EFE6DF', img: 'assets/chocolate.webp' },
  { id: 'vanilla',   name: 'Vanilla',   price: 120, c: '#28406E', c2: '#E0E6F2', tint: '#E8ECF4', img: 'assets/vanilla.webp' },
  { id: 'elaichi',   name: 'Elaichi',   price: 120, c: '#3E6A48', c2: '#DEE9DF', tint: '#E6EEE6', img: 'assets/elaichi.webp' },
];

/* Combo packs: "each" cartons of every flavour */
export const COMBOS = [
  { id: 'combo1', name: 'Combo of 4', each: 1, c: '#B08A44' },
];
for (const k of COMBOS) {
  k.cartons = k.each * FLAVOURS.length;
  k.desc = `${k.each} carton${k.each > 1 ? 's' : ''} of each flavour · ${k.cartons} cartons`;
}

/* ---------- pricing logic (single source of truth) ---------- */
export const unit = 'box';
const BOX = PRICING.packetsPerBox;
export const comboListPrice = k => FLAVOURS.reduce((s, f) => s + k.each * BOX * f.price, 0);

/** items: { classic: cartons, …, combo1: packs, … } */
export function pricing(items = {}) {
  const T = PRICING.tiers;
  const qty = id => Math.max(0, Number(items[id]) || 0);
  const per = Object.fromEntries(FLAVOURS.map(f => [f.id, qty(f.id)]));   // cartons per flavour, combos included
  for (const k of COMBOS) for (const f of FLAVOURS) per[f.id] += qty(k.id) * k.each;
  const boxes = FLAVOURS.reduce((s, f) => s + per[f.id], 0);             // total cartons
  const packets = boxes * BOX;                                             // total 250g boxes
  const list = FLAVOURS.reduce((s, f) => s + per[f.id] * BOX * f.price, 0);
  let ti = 0;
  T.forEach((t, i) => { if (list > t.over) ti = i; });
  const off = T[ti].off, total = list - off * packets, last = ti === T.length - 1;
  let pct = 1, toNextAmt = 0, nextOff = null, nextOver = null;
  if (!last) {
    const lo = T[ti].over, hi = T[ti + 1].over;
    pct = Math.max(0, Math.min(1, (list - lo) / (hi - lo)));
    toNextAmt = hi - list + 1; nextOff = T[ti + 1].off; nextOver = hi;
  }
  const lines = [];
  for (const f of FLAVOURS) { const q = qty(f.id); if (q) lines.push({ kind: 'flavour', id: f.id, name: f.name, c: f.c, qty: q, boxes: q, packets: q * BOX, rate: f.price - off, amount: q * BOX * (f.price - off), desc: `${BOX} × ${PRICING.packetSize} boxes per carton` }); }
  for (const k of COMBOS) { const q = qty(k.id); if (q) { const pk = q * k.cartons * BOX; lines.push({ kind: 'combo', id: k.id, name: k.name, c: k.c, qty: q, boxes: q * k.cartons, packets: pk, rate: null, amount: q * (comboListPrice(k) - off * k.cartons * BOX), desc: k.desc }); } }
  return { boxes, packets, list, ti, off, total, savings: list - total, last, pct, toNextAmt, nextOff, nextOver, per, lines };
}

/** Validate an items object from the browser and price it. Throws on bad input. */
export function priceOrder(items) {
  const clean = {};
  for (const x of [...FLAVOURS, ...COMBOS]) {
    const q = Number(items?.[x.id] ?? 0);
    if (!Number.isInteger(q) || q < 0 || q > PRICING.maxBoxes) throw new Error(`Invalid quantity for ${x.name}`);
    clean[x.id] = q;
  }
  const p = pricing(clean);
  if (p.boxes < PRICING.minBoxes) throw new Error(`Minimum order is ${PRICING.minBoxes} carton`);
  return p;
}
