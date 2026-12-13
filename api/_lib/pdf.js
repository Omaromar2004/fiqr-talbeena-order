import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import { BRAND, BANK, PRICING, unit } from '../../config.js';
import { money, n, fmtDate, amountInWords } from './format.js';

const font = name => fs.readFileSync(new URL(`../_fonts/${name}.ttf`, import.meta.url));
const FONTS = {
  reg: font('Manrope_400Regular'),
  semi: font('Manrope_600SemiBold'),
  bold: font('Manrope_700Bold'),
  disp: font('Marcellus_400Regular'),
};
const UPI_QR = fs.readFileSync(new URL('../../assets/upi-qr.png', import.meta.url));
const C = { dark: '#1E1A15', gold: '#C6A15B', gold2: '#E9D196', muted: '#857C6E', line: '#ECE4D6',
            cream: '#FAF6EE', ink: '#1E1A15', green: '#2F7D4F', soft: '#BDB4A3' };

/**
 * @param {{quoteNo:string, date:Date, validUntil:Date, customer:object, order:object}} q
 * @returns {Promise<Buffer>}
 */
export function buildQuotePdf(q) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4', margin: 0, font: FONTS.reg,
      info: { Title: `Quotation ${q.quoteNo}`, Author: BRAND.company, Subject: `${BRAND.product} wholesale quotation` },
    });
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    for (const [k, v] of Object.entries(FONTS)) doc.registerFont(k, v);

    const W = doc.page.width, H = doc.page.height, M = 40, CW = W - M * 2;
    const { order: o, customer: c } = q;

    /* ---------- header band ---------- */
    doc.rect(0, 0, W, 106).fill(C.dark);
    doc.font('disp').fontSize(11).fillColor(C.gold).text(BRAND.company, M, 28, { characterSpacing: 3 });
    doc.font('disp').fontSize(30).fillColor('#FFFFFF').text(BRAND.product, M, 44);
    doc.font('semi').fontSize(7.5).fillColor(C.gold).text(BRAND.tagline.toUpperCase(), M, 82, { characterSpacing: 1.6 });
    const rx = W - M - 220;
    doc.font('bold').fontSize(8.5).fillColor(C.gold).text('QUOTATION', rx, 28, { width: 220, align: 'right', characterSpacing: 2.5 });
    doc.font('bold').fontSize(15).fillColor('#FFFFFF').text(q.quoteNo, rx, 43, { width: 220, align: 'right' });
    doc.font('reg').fontSize(9).fillColor(C.soft)
      .text(`Date: ${fmtDate(q.date)}`, rx, 65, { width: 220, align: 'right' })
      .text(`Valid until: ${fmtDate(q.validUntil)}`, rx, 78, { width: 220, align: 'right' });

    /* ---------- from / to ---------- */
    const colW = (CW - 24) / 2;
    const block = (x, label, title, lines) => {
      doc.font('bold').fontSize(7.5).fillColor(C.gold).text(label, x, 128, { characterSpacing: 1.8 });
      doc.font('bold').fontSize(11.5).fillColor(C.ink).text(title, x, 141, { width: colW });
      doc.font('reg').fontSize(9).fillColor(C.muted);
      for (const l of lines.filter(Boolean)) doc.text(l, x, doc.y + 2, { width: colW, lineGap: 1 });
      return doc.y;
    };
    const yFrom = block(M, 'FROM', BRAND.company, [
      BRAND.address,
      `WhatsApp / Call ${BRAND.whatsappDisplay}`,
      BRAND.gstin && `GSTIN: ${BRAND.gstin}`,
      `FSSAI Lic. No. ${BRAND.fssai}`,
    ]);
    const yTo = block(M + colW + 24, 'QUOTATION FOR', c.shop, [
      c.name,
      `+91 ${c.phone}`,
      c.email,
      c.addr,
      c.gstin && `GSTIN: ${c.gstin}`,
    ]);

    /* ---------- items table ---------- */
    let y = Math.max(yFrom, yTo) + 18;
    const cols = [
      { k: '#', x: M + 10, w: 16, a: 'left' },
      { k: 'Item', x: M + 30, w: 170, a: 'left' },
      { k: 'Cartons', x: M + 200, w: 60, a: 'right' },
      { k: 'Boxes', x: M + 262, w: 70, a: 'right' },
      { k: `Rate / ${unit}`, x: M + 334, w: 80, a: 'right' },
      { k: 'Amount', x: M + 416, w: CW - 426, a: 'right' },
    ];
    doc.roundedRect(M, y, CW, 26, 8).fill(C.cream);
    doc.font('bold').fontSize(8).fillColor(C.muted);
    for (const col of cols) doc.text(col.k.toUpperCase(), col.x, y + 9, { width: col.w, align: col.a, characterSpacing: .8 });
    y += 26;
    o.lines.forEach((l, i) => {
      const cy = y + 9;
      doc.font('reg').fontSize(9.5).fillColor(C.muted).text(String(i + 1), cols[0].x, cy, { width: cols[0].w });
      doc.circle(cols[1].x + 4, cy + 5.5, 4).fill(l.c);
      doc.font('semi').fontSize(10.5).fillColor(C.ink).text(l.name, cols[1].x + 14, cy - 1, { width: cols[1].w - 14 });
      doc.font('reg').fontSize(7.5).fillColor(C.muted).text(l.kind === 'combo' ? `${n(l.qty)} × ${l.desc}` : l.desc, cols[1].x + 14, cy + 12, { width: cols[1].w - 14 });
      doc.font('reg').fontSize(10).fillColor(C.ink)
        .text(n(l.boxes), cols[2].x, cy, { width: cols[2].w, align: 'right' })
        .text(n(l.packets), cols[3].x, cy, { width: cols[3].w, align: 'right' })
        .text(l.rate ? money(l.rate) : 'Mixed', cols[4].x, cy, { width: cols[4].w, align: 'right' });
      doc.font('semi').fontSize(10).fillColor(C.ink).text(money(l.amount), cols[5].x, cy, { width: cols[5].w, align: 'right' });
      y += 33;
      doc.moveTo(M, y).lineTo(M + CW, y).lineWidth(.7).strokeColor(C.line).stroke();
    });

    /* ---------- totals ---------- */
    y += 12;
    const sx = M + CW - 250, sw = 250;
    const row = (label, value, color = C.ink) => {
      doc.font('reg').fontSize(9.5).fillColor(C.muted).text(label, sx, y, { width: 150 });
      doc.font('semi').fontSize(9.5).fillColor(color).text(value, sx + 100, y, { width: sw - 100, align: 'right' });
      y += 17;
    };
    const ty = y;
    row('Total cartons', `${n(o.boxes)} (${n(o.packets)} boxes)`);
    if (o.savings > 0) {
      row('At full price', money(o.list));
      row(`Discount (${money(o.off)} / ${unit})`, `− ${money(o.savings)}`, C.green);
    }
    y += 4;
    doc.roundedRect(sx, y, sw, 46, 10).fill(C.dark);
    doc.font('bold').fontSize(8).fillColor(C.gold).text('TOTAL', sx + 14, y + 12, { characterSpacing: 1.6 });
    doc.font('reg').fontSize(7.5).fillColor(C.soft).text('Inclusive of GST', sx + 14, y + 25);
    doc.font('bold').fontSize(18).fillColor(C.gold2).text(money(o.total), sx + 90, y + 13, { width: sw - 104, align: 'right' });
    const totalsBottom = y + 46;

    // amount in words (left of totals)
    doc.font('bold').fontSize(7.5).fillColor(C.gold).text('AMOUNT IN WORDS', M, ty, { characterSpacing: 1.6 });
    doc.font('semi').fontSize(9.5).fillColor(C.ink).text(amountInWords(o.total), M, ty + 14, { width: CW - sw - 30, lineGap: 2 });
    if (c.notes) {
      doc.font('bold').fontSize(7.5).fillColor(C.gold).text('YOUR NOTES', M, doc.y + 12, { characterSpacing: 1.6 });
      doc.font('reg').fontSize(9).fillColor(C.muted).text(c.notes, M, doc.y + 4, { width: CW - sw - 30, height: 60, ellipsis: true });
    }

    /* ---------- footer (drawn on every page) ---------- */
    function drawFooter() {
      const fy = H - 44;
      doc.moveTo(M, fy).lineTo(M + CW, fy).lineWidth(.7).strokeColor(C.line).stroke();
      doc.font('disp').fontSize(11).fillColor(C.ink).text('JazakAllahu khairan for your trust.', M, fy + 12);
      doc.font('reg').fontSize(7.5).fillColor(C.muted)
        .text(`${BRAND.company} · A company of ${BRAND.group}`, M, fy + 11, { width: CW, align: 'right' })
        .text(`WhatsApp / Call ${BRAND.whatsappDisplay} · FSSAI Lic. No. ${BRAND.fssai}`, M, fy + 22, { width: CW, align: 'right' });
    }

    /* ---------- payment details ---------- */
    const terms = [
      'All prices are inclusive of GST.',
      `This quotation is valid until ${fmtDate(q.validUntil)}.`,
      `Discount slabs (on the bill at full price): above ${PRICING.tiers.slice(1).map(t => `${money(t.over)} ${money(t.off)} off`).join(', above ')} per ${unit}.`,
      'Your order is processed once payment is confirmed.',
    ];
    if (o.total > PRICING.bulkFrom) terms.push(`Your bill is above ${money(PRICING.bulkFrom)}: contact us for a special bulk price and free FiqrMedia marketing mentorship.`);
    doc.font('reg').fontSize(8);
    const termsH = 13 + terms.reduce((h, t) => h + doc.heightOfString(`•  ${t}`, { width: CW }) + 1, 0);
    y = Math.max(totalsBottom, doc.y) + 16;
    const ph = 176;
    if (y + ph + 14 + termsH > H - 50) {             // too long for one page: payment + terms go on page 2
      drawFooter();
      doc.addPage({ size: 'A4', margin: 0 });
      doc.font('bold').fontSize(7.5).fillColor(C.gold).text(`QUOTATION ${q.quoteNo} · CONTINUED`, M, M, { characterSpacing: 1.6 });
      y = M + 24;
    }
    doc.roundedRect(M, y, CW, ph, 14).fill(C.dark);
    const px = M + 20;
    const qs = 104, qx = M + CW - 20 - qs, qy = y + 14;           // UPI QR on the right
    const lw = qx - 18 - px;                                       // width left of the QR
    doc.roundedRect(qx - 4, qy - 4, qs + 8, qs + 8, 8).fill('#FFFFFF');
    doc.image(UPI_QR, qx, qy, { width: qs, height: qs });
    doc.font('bold').fontSize(7).fillColor(C.gold).text('SCAN TO PAY · UPI', qx - 4, qy + qs + 9, { width: qs + 8, align: 'center', characterSpacing: 1.2 });
    doc.font('bold').fontSize(7.5).fillColor(C.gold).text('PAY TO OUR COMPANY ACCOUNT', px, y + 16, { characterSpacing: 1.8 });
    doc.font('bold').fontSize(22).fillColor('#FFFFFF').text(BANK.account, px, y + 28, { characterSpacing: 1 });
    doc.font('reg').fontSize(8.5).fillColor(C.soft).text(`Pay by ${BANK.modes}`, px, y + 34, { width: lw, align: 'right' });
    const fields = [['ACCOUNT NAME', BANK.accountName], ['BANK', BANK.bank], ['IFSC', BANK.ifsc], ['BRANCH', BANK.branch]];
    const fw = lw / 4;
    fields.forEach(([k, v], i) => {
      doc.font('bold').fontSize(7).fillColor(C.gold).text(k, px + fw * i, y + 62, { characterSpacing: 1.4 });
      doc.font('semi').fontSize(10.5).fillColor('#FFFFFF').text(v, px + fw * i, y + 73, { width: fw - 8 });
    });
    doc.font('bold').fontSize(7).fillColor(C.gold).text('UPI ID', px, y + 104, { characterSpacing: 1.4 });
    doc.font('semi').fontSize(10.5).fillColor('#FFFFFF').text(`${BANK.upi}  ·  ${BANK.accountName}`, px + 44, y + 101.5, { width: lw - 44 });
    doc.moveTo(px, y + 132).lineTo(qx - 14, y + 132).lineWidth(.6).strokeColor('#3A332A').stroke();
    doc.font('semi').fontSize(8.5).fillColor(C.gold2)
      .text(`After you pay: send the payment screenshot or UTR number on WhatsApp ${BRAND.whatsappDisplay}. We confirm your payment and process your order.`, px, y + 139, { width: CW - 40 });
    doc.font('reg').fontSize(7.8).fillColor(C.soft)
      .text(`Before you pay, check that the account name shows ${BANK.accountName}. If anything looks different, call us first.`, px, doc.y + 3, { width: CW - 40 });

    /* ---------- terms ---------- */
    y += ph + 14;
    doc.font('bold').fontSize(7.5).fillColor(C.gold).text('TERMS', M, y, { characterSpacing: 1.8 });
    doc.font('reg').fontSize(8).fillColor(C.muted);
    let tyy = y + 13;
    for (const t of terms) { doc.text(`•  ${t}`, M, tyy, { width: CW }); tyy = doc.y + 1; }

    drawFooter();
    doc.end();
  });
}
