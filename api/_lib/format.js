const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-IN');
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

export const money = v => inr.format(v);
export const n = v => num.format(v);
export const fmtDate = d => dateFmt.format(d);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Indian-system amount in words: 1,52,500 -> "Rupees One Lakh Fifty Two Thousand Five Hundred Only" */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = v => v < 20 ? ONES[v] : TENS[Math.floor(v / 10)] + (v % 10 ? ' ' + ONES[v % 10] : '');
const three = v => {
  const h = Math.floor(v / 100), r = v % 100;
  return [h ? ONES[h] + ' Hundred' : '', r ? two(r) : ''].filter(Boolean).join(' ');
};
function words(v) {
  const crore = Math.floor(v / 1e7), lakh = Math.floor(v % 1e7 / 1e5), th = Math.floor(v % 1e5 / 1e3), rest = v % 1e3;
  return [crore ? words(crore) + ' Crore' : '', lakh ? two(lakh) + ' Lakh' : '', th ? two(th) + ' Thousand' : '', rest ? three(rest) : '']
    .filter(Boolean).join(' ');
}
export const amountInWords = v => `Rupees ${Math.round(v) ? words(Math.round(v)) : 'Zero'} Only`;
