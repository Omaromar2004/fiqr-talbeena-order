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
  gstin: '',                            // add your GSTIN to show it on quotations
};

export const BANK = {
  bank: 'IndusInd Bank',
  accountName: 'FIQR FOODS',
  account: '257829208722',
  ifsc: 'INDB0002281',
  branch: 'JP Nagar, Mysuru',
  modes: 'NEFT · RTGS · IMPS',
};

export const PRICING = {
  packetsPerBox: 50,
  packetSize: '250g',
  priceBasis: 'packet',                 // rates below are per packet
  // Slab is decided by the bill amount at the first (list) rate.
  // With 50 packets × ₹105 = ₹5,250 a box, that works out to:
  // 1–2 boxes ₹105 · 3–5 boxes ₹100 · 6–9 boxes ₹95 · 10+ boxes ₹90
  tiers: [
    { upTo: 15000,    rate: 105 },
    { upTo: 30000,    rate: 100 },
    { upTo: 50000,    rate: 95  },
    { upTo: Infinity, rate: 90  },
  ],
  gstInclusive: true,
  minBoxes: 1,
  maxBoxes: 9999,
  quoteValidDays: 7,
  bulkFrom: 75000,                      // above this: special price + FiqrMedia mentorship
};

export const FLAVOURS = [
  { id: 'classic',   name: 'Classic',   c: '#7B2D21', c2: '#F1E4CC', tint: '#F4EADA', img: 'assets/classic.webp' },
  { id: 'chocolate', name: 'Chocolate', c: '#4B2E22', c2: '#E3D2C6', tint: '#EFE6DF', img: 'assets/chocolate.webp' },
  { id: 'vanilla',   name: 'Vanilla',   c: '#28406E', c2: '#E0E6F2', tint: '#E8ECF4', img: 'assets/vanilla.webp' },
  { id: 'elaichi',   name: 'Elaichi',   c: '#3E6A48', c2: '#DEE9DF', tint: '#E6EEE6', img: 'assets/elaichi.webp' },
];

/* ---------- pricing logic (single source of truth) ---------- */
const mult = PRICING.priceBasis === 'packet' ? PRICING.packetsPerBox : 1;
export const unit = PRICING.priceBasis === 'packet' ? 'box' : 'carton';   // shown to customers: a 250g pack is a "box", 50 of them make a "carton"
export const boxPriceAt = i => PRICING.tiers[i].rate * mult;
export const LIST_BOX = boxPriceAt(0);

/** Box range covered by each slab, e.g. [{from:1,to:2}, {from:3,to:5}, …] */
export function slabBoxRanges() {
  let from = 1;
  return PRICING.tiers.map(t => {
    const to = t.upTo === Infinity ? Infinity : Math.floor(t.upTo / LIST_BOX);
    const r = { from, to };
    from = to + 1;
    return r;
  });
}

export function pricing(boxes) {
  const T = PRICING.tiers, list = boxes * LIST_BOX;
  let ti = T.findIndex(t => list <= t.upTo);
  if (ti < 0) ti = T.length - 1;
  const boxRate = boxPriceAt(ti), total = boxes * boxRate, last = ti === T.length - 1;
  let pct = 1, toNext = 0, nextRate = null;
  if (!last) {
    const lo = ti === 0 ? 0 : T[ti - 1].upTo, hi = T[ti].upTo;
    pct = Math.max(0, Math.min(1, (list - lo) / (hi - lo)));
    toNext = Math.floor(hi / LIST_BOX) + 1 - boxes;
    nextRate = T[ti + 1].rate;
  }
  return { boxes, packets: boxes * PRICING.packetsPerBox, list, ti, rate: T[ti].rate, boxRate,
           total, savings: list - total, last, pct, toNext, nextRate };
}

/** Clean an {flavourId: boxes} object and price it. Throws on bad input. */
export function priceOrder(items) {
  const lines = [];
  for (const f of FLAVOURS) {
    const q = Number(items?.[f.id] ?? 0);
    if (!Number.isInteger(q) || q < 0 || q > PRICING.maxBoxes) throw new Error(`Invalid quantity for ${f.name}`);
    if (q > 0) lines.push({ ...f, boxes: q });
  }
  const boxes = lines.reduce((s, l) => s + l.boxes, 0);
  if (boxes < PRICING.minBoxes) throw new Error(`Minimum order is ${PRICING.minBoxes} carton`);
  const p = pricing(boxes);
  for (const l of lines) {
    l.packets = l.boxes * PRICING.packetsPerBox;
    l.amount = l.boxes * p.boxRate;
  }
  return { ...p, lines };
}
