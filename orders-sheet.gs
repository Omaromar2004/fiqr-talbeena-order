/**
 * Fiqr Talbeena — order log
 * Paste this into Extensions → Apps Script of your Google Sheet, then
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Put the web app URL in Vercel as ORDERS_WEBHOOK_URL.
 * Optional: set SECRET below and the same value as ORDERS_WEBHOOK_SECRET in Vercel.
 */
const SECRET = '';

const COLS = [
  ['date', 'Date'], ['quoteNo', 'Quote no.'], ['shop', 'Shop'], ['name', 'Contact'], ['phone', 'Phone'],
  ['email', 'Email'], ['address', 'Address'], ['gstin', 'GSTIN'], ['items', 'Items'],
  ['classic', 'Classic (cartons)'], ['chocolate', 'Chocolate (cartons)'], ['vanilla', 'Vanilla (cartons)'], ['elaichi', 'Elaichi (cartons)'],
  ['cartons', 'Total cartons'], ['boxes', 'Total boxes'], ['fullPrice', 'Full price ₹'], ['discountPerBox', 'Discount ₹/box'],
  ['total', 'Total ₹'], ['notes', 'Notes'], ['emailStatus', 'Email'], ['whatsappStatus', 'WhatsApp'], ['payment', 'Payment status'],
];

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (SECRET && d.secret !== SECRET) return ContentService.createTextOutput('forbidden');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLS.map(c => c[1]));
    sh.getRange(1, 1, 1, COLS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  d.payment = d.payment || 'Pending';
  sh.appendRow(COLS.map(c => d[c[0]] ?? ''));
  return ContentService.createTextOutput('ok');
}
