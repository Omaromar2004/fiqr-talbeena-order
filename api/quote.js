/* POST /api/quote
   Body: { items: { classic: 2, chocolate: 1, ... }, customer: { shop, name, phone, email, addr, gstin?, notes? } }
   Re-prices the order on the server, builds the PDF, emails + WhatsApps it, returns the PDF. */
import crypto from 'node:crypto';
import { PRICING, priceOrder } from '../config.js';
import { buildQuotePdf } from './_lib/pdf.js';
import { emailConfigured, sendCustomerEmail, sendBusinessEmail } from './_lib/email.js';
import { waConfigured, sendQuoteWhatsApp } from './_lib/whatsapp.js';
import { money } from './_lib/format.js';

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw new Error('too large'); }
  return JSON.parse(raw || '{}');
}

/* best-effort rate limit (per running instance) */
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, max = 8;
  const list = (hits.get(ip) || []).filter(t => now - t < win);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

const clean = (v, max, keepNewlines = false) =>
  String(v ?? '').replace(keepNewlines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

function validateCustomer(raw = {}) {
  const c = {
    shop: clean(raw.shop, 100),
    name: clean(raw.name, 80),
    phone: String(raw.phone ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''),
    email: clean(raw.email, 120).toLowerCase(),
    addr: clean(raw.addr, 300),
    gstin: clean(raw.gstin, 15).toUpperCase().replace(/\s/g, ''),
    notes: clean(raw.notes, 500, true),
  };
  if (c.shop.length < 2) return [null, 'Please enter your business / shop name.'];
  if (c.name.length < 2) return [null, 'Please enter the contact person’s name.'];
  if (!/^[6-9]\d{9}$/.test(c.phone)) return [null, 'Please enter a valid 10-digit WhatsApp number.'];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) return [null, 'Please enter a valid email address.'];
  if (c.addr.length < 3) return [null, 'Please enter your city or delivery address.'];
  if (c.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(c.gstin)) return [null, 'That GSTIN doesn’t look right. Leave it empty if you don’t have one.'];
  return [c, null];
}

function quoteNumber(date) {
  const ist = new Date(date.getTime() + 5.5 * 3600 * 1000).toISOString();
  const ymd = ist.slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomInt(0, 36 ** 4).toString(36).toUpperCase().padStart(4, '0');
  return `FQ-${ymd}-${rand}`;
}

/* Allow the page to call this API from another domain (e.g. GitHub Pages).
   ALLOWED_ORIGINS: comma-separated, e.g. "https://username.github.io,https://order.fiqrfoods.com" */
function cors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGINS || 'https://omaromar2004.github.io').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.origin;
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

/* Every quotation is added as a row to a Google Sheet (see orders-sheet.gs). */
async function logOrder(q, status) {
  const url = process.env.ORDERS_WEBHOOK_URL;
  if (!url) return;
  const { customer: c, order: o } = q;
  const row = {
    secret: process.env.ORDERS_WEBHOOK_SECRET || '',
    date: new Date(q.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    quoteNo: q.quoteNo, shop: c.shop, name: c.name, phone: '+91 ' + c.phone, email: c.email,
    address: c.addr, gstin: c.gstin || '', notes: c.notes || '',
    items: o.lines.map(l => l.kind === 'combo' ? `${l.name} × ${l.qty}` : `${l.name} × ${l.qty} ctn`).join(', '),
    classic: o.per.classic, chocolate: o.per.chocolate, vanilla: o.per.vanilla, elaichi: o.per.elaichi,
    cartons: o.boxes, boxes: o.packets, fullPrice: o.list, discountPerBox: o.off, total: o.total,
    emailStatus: status.email, whatsappStatus: status.whatsapp,
  };
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(row), redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!r.ok) console.error('Order sheet failed:', r.status);
  } catch (e) { console.error('Order sheet failed:', e.message); }
}

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method not allowed.' });

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (limited(ip)) return send(res, 429, { ok: false, error: 'Too many requests. Please wait a few minutes.' });

  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { ok: false, error: 'Invalid request.' }); }
  if (body?.customer?.website) return send(res, 400, { ok: false, error: 'Invalid request.' }); // honeypot

  const [customer, cErr] = validateCustomer(body?.customer);
  if (cErr) return send(res, 400, { ok: false, error: cErr });

  let order;
  try { order = priceOrder(body?.items); } catch (e) { return send(res, 400, { ok: false, error: e.message }); }

  const date = new Date();
  const q = {
    quoteNo: quoteNumber(date),
    date,
    validUntil: new Date(date.getTime() + PRICING.quoteValidDays * 86400000),
    customer,
    order,
  };

  let pdf;
  try { pdf = await buildQuotePdf(q); }
  catch (e) { console.error('PDF failed', e); return send(res, 500, { ok: false, error: 'Could not create the quotation.' }); }

  const run = async (configured, fn, label) => {
    if (!configured) return 'skipped';
    try { await fn(); return 'sent'; } catch (e) { console.error(`${label} failed:`, e.message); return 'failed'; }
  };
  const [email, whatsapp] = await Promise.all([
    run(emailConfigured(), () => sendCustomerEmail(q, pdf), 'Email'),
    run(waConfigured(), () => sendQuoteWhatsApp({
      to: `91${customer.phone}`, pdf, filename: `${q.quoteNo}.pdf`,
      params: [customer.name, q.quoteNo, money(order.total)],
    }), 'WhatsApp'),
  ]);
  await logOrder(q, { email, whatsapp });
  if (emailConfigured()) await sendBusinessEmail(q, pdf, { email, whatsapp }).catch(e => console.error('Business email failed:', e.message));

  console.log(`Quote ${q.quoteNo} · ${customer.shop} · ${money(order.total)} · email ${email} · whatsapp ${whatsapp}`);
  return send(res, 200, { ok: true, quoteNo: q.quoteNo, total: order.total, email, whatsapp, pdf: pdf.toString('base64') });
}
