import nodemailer from 'nodemailer';
import { BRAND, BANK, PRICING, unit } from '../../config.js';
import { money, n, fmtDate, esc } from './format.js';
import fs from 'node:fs';

const UPI_QR = fs.readFileSync(new URL('../../assets/upi-qr.png', import.meta.url));

let transporter;
export const emailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: (process.env.SMTP_SECURE ?? String(port === 465)) === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}
const from = () => process.env.MAIL_FROM || `"${BRAND.company}" <${process.env.SMTP_USER}>`;

function customerHtml(q) {
  const { order: o, customer: c } = q;
  const rows = o.lines.map(l => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #ECE4D6;font-size:14px;color:#1E1A15">
        <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${l.c};margin-right:8px"></span>${esc(l.name)}
        <div style="font-size:12px;color:#857C6E;margin-top:2px">${l.kind === 'combo' ? `${n(l.qty)} × ${esc(l.desc)}` : `${n(l.boxes)} carton${l.boxes === 1 ? '' : 's'} · ${money(l.rate)}/box`} · ${n(l.packets)} boxes</div>
      </td>
      <td align="right" style="padding:10px 0;border-bottom:1px solid #ECE4D6;font-size:14px;font-weight:600;color:#1E1A15">${money(l.amount)}</td>
    </tr>`).join('');
  const wa = `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(`Assalamu alaikum, I have paid ${money(o.total)} for quotation ${q.quoteNo} (${c.shop}).\nUTR / reference: `)}`;
  return `<!DOCTYPE html><html><body style="margin:0;background:#FAF6EE;font-family:Manrope,Segoe UI,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF6EE;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:20px;overflow:hidden">
  <tr><td style="background:#1E1A15;padding:26px 28px">
    <div style="font-family:Georgia,serif;letter-spacing:3px;color:#C6A15B;font-size:12px">${esc(BRAND.company)}</div>
    <div style="font-family:Georgia,serif;color:#FFFFFF;font-size:28px;margin-top:6px">${esc(BRAND.product)}</div>
    <div style="color:#BDB4A3;font-size:13px;margin-top:8px">Quotation <b style="color:#E9D196">${esc(q.quoteNo)}</b> · valid until ${fmtDate(q.validUntil)}</div>
  </td></tr>
  <tr><td style="padding:26px 28px 8px;color:#1E1A15;font-size:15px;line-height:1.55">
    Assalamu alaikum ${esc(c.name)},<br><br>
    Thank you for your interest in ${esc(BRAND.product)}. Your quotation for <b>${esc(c.shop)}</b> is attached as a PDF. Here is a summary:
  </td></tr>
  <tr><td style="padding:8px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
      <tr><td style="padding:12px 0 4px;font-size:13px;color:#857C6E">Total cartons</td><td align="right" style="padding:12px 0 4px;font-size:13px;color:#1E1A15">${n(o.boxes)} (${n(o.packets)} boxes)</td></tr>
      ${o.savings > 0 ? `<tr><td style="padding:4px 0;font-size:13px;color:#857C6E">Discount (${money(o.off)}/box)</td><td align="right" style="padding:4px 0;font-size:13px;color:#2F7D4F;font-weight:600">− ${money(o.savings)}</td></tr>` : ''}
      <tr><td style="padding:12px 0;font-size:18px;font-weight:800;color:#1E1A15;border-top:1px dashed #ECE4D6">Total <span style="font-size:12px;font-weight:500;color:#857C6E">incl. GST</span></td>
          <td align="right" style="padding:12px 0;font-size:20px;font-weight:800;color:#1E1A15;border-top:1px dashed #ECE4D6">${money(o.total)}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:10px 28px 4px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1E1A15;border-radius:16px"><tr><td style="padding:20px 22px;color:#FFFFFF">
      <div style="font-size:10px;letter-spacing:2px;color:#C6A15B;font-weight:700">PAY TO OUR COMPANY ACCOUNT</div>
      <div style="font-size:24px;font-weight:800;letter-spacing:1px;margin:6px 0 12px">${esc(BANK.account)}</div>
      <div style="font-size:13px;line-height:1.8;color:#E8E2D6">
        Account name: <b>${esc(BANK.accountName)}</b><br>Bank: ${esc(BANK.bank)}<br>IFSC: <b>${esc(BANK.ifsc)}</b><br>Branch: ${esc(BANK.branch)}<br>Pay by ${esc(BANK.modes)}
      </div>
      <div style="margin-top:16px;padding-top:16px;border-top:1px solid #3A332A">
        <div style="font-size:10px;letter-spacing:2px;color:#C6A15B;font-weight:700">OR PAY BY UPI</div>
        <div style="font-size:18px;font-weight:800;margin:6px 0 12px">${esc(BANK.upi)}</div>
        <img src="cid:upi-qr" width="170" height="170" alt="UPI QR code for ${esc(BANK.upi)}" style="display:block;width:170px;height:170px;border:6px solid #FFFFFF;border-radius:10px;background:#FFFFFF">
        <div style="font-size:12px;color:#BDB4A3;margin-top:8px">Scan with any UPI app (PhonePe, Google Pay, Paytm).</div>
      </div>
      <div style="font-size:12px;color:#BDB4A3;margin-top:10px">Before you pay, check that the account name shows ${esc(BANK.accountName)}.</div>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 28px;font-size:14px;line-height:1.55;color:#1E1A15">
    After paying, please share the payment screenshot or UTR number with us on WhatsApp so we can confirm and process your order.
    <div style="margin-top:16px"><a href="${wa}" style="display:inline-block;background:#1F9D55;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;font-size:14px">Share payment proof on WhatsApp</a></div>
  </td></tr>
  <tr><td style="padding:16px 28px 26px;border-top:1px solid #ECE4D6;font-size:12px;line-height:1.6;color:#857C6E">
    <span style="font-family:Georgia,serif;font-size:14px;color:#1E1A15">JazakAllahu khairan for your trust.</span><br>
    ${esc(BRAND.company)} · ${esc(BRAND.address)}<br>WhatsApp / Call ${esc(BRAND.whatsappDisplay)} · All prices inclusive of GST.
  </td></tr>
</table></td></tr></table></body></html>`;
}

function customerText(q) {
  const { order: o, customer: c } = q;
  return [`Assalamu alaikum ${c.name},`, '', `Your ${BRAND.product} quotation ${q.quoteNo} is attached.`, '',
    ...o.lines.map(l => `${l.name}: ${l.kind === 'combo' ? `${l.qty} × ${l.desc}` : `${l.boxes} carton${l.boxes === 1 ? '' : 's'}`} (${l.packets} boxes) — ${money(l.amount)}`),
    '', o.off ? `Discount: ${money(o.off)}/${unit} (− ${money(o.savings)})` : '', `Total: ${money(o.total)} (incl. GST)`, '',
    `Pay to: ${BANK.accountName}, ${BANK.bank}, A/c ${BANK.account}, IFSC ${BANK.ifsc}, ${BANK.branch}`,
    `Or pay by UPI: ${BANK.upi} (${BANK.accountName}). The UPI QR code is in the PDF.`,
    `Then share the payment screenshot or UTR on WhatsApp ${BRAND.whatsappDisplay}.`, '', 'JazakAllahu khairan.'].join('\n');
}

export async function sendCustomerEmail(q, pdf) {
  await getTransport().sendMail({
    from: from(),
    to: q.customer.email,
    replyTo: process.env.BUSINESS_EMAIL || undefined,
    subject: `Your ${BRAND.product} quotation ${q.quoteNo} — ${money(q.order.total)}`,
    html: customerHtml(q),
    text: customerText(q),
    attachments: [
      { filename: `${q.quoteNo}.pdf`, content: pdf, contentType: 'application/pdf' },
      { filename: 'upi-qr.png', content: UPI_QR, contentType: 'image/png', cid: 'upi-qr' },
    ],
  });
}

/** Internal copy to the business inbox, with the customer's details. */
export async function sendBusinessEmail(q, pdf, status) {
  if (!process.env.BUSINESS_EMAIL) return;
  const { order: o, customer: c } = q;
  const lines = o.lines.map(l => `${l.name}: ${l.kind === 'combo' ? `${l.qty} × ${l.desc}` : `${l.boxes} carton${l.boxes === 1 ? '' : 's'}`}`).join('\n');
  await getTransport().sendMail({
    from: from(),
    to: process.env.BUSINESS_EMAIL,
    replyTo: c.email,
    subject: `New quotation ${q.quoteNo} · ${c.shop} · ${money(o.total)}`,
    text: [`New quotation request`, '',
      `Shop: ${c.shop}`, `Contact: ${c.name}`, `Phone: +91 ${c.phone}`, `Email: ${c.email}`, `Address: ${c.addr}`,
      c.gstin ? `GSTIN: ${c.gstin}` : '', c.notes ? `Notes: ${c.notes}` : '', '',
      lines, '', `Total: ${n(o.boxes)} cartons${o.off ? `, ${money(o.off)}/${unit} off` : ''} = ${money(o.total)} (incl. GST)`,
      o.total > PRICING.bulkFrom ? `Above ${money(PRICING.bulkFrom)}: eligible for bulk price + mentorship.` : '', '',
      `Sent to customer: email ${status.email}, WhatsApp ${status.whatsapp}`,
      `Chat: https://wa.me/91${c.phone}`].filter(l => l !== '').join('\n'),
    attachments: [{ filename: `${q.quoteNo}.pdf`, content: pdf, contentType: 'application/pdf' }],
  });
}
