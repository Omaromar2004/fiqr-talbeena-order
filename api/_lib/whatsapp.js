/* WhatsApp Business Cloud API (Meta).
   Sends the quotation PDF using an approved template with a DOCUMENT header.
   See README for the template to create in WhatsApp Manager. */
const GRAPH = `https://graph.facebook.com/${process.env.WA_API_VERSION || 'v21.0'}`;

export const waConfigured = () => Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_NUMBER_ID && process.env.WA_TEMPLATE);

async function call(path, init) {
  const res = await fetch(`${GRAPH}/${process.env.WA_PHONE_NUMBER_ID}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`WhatsApp ${path} failed: ${data?.error?.message || res.status}`);
  return data;
}

/**
 * @param {string} to       full number with country code, e.g. "919876543210"
 * @param {Buffer} pdf
 * @param {string} filename
 * @param {string[]} params body variables {{1}}, {{2}}, {{3}} …
 */
export async function sendQuoteWhatsApp({ to, pdf, filename, params }) {
  const fd = new FormData();
  fd.append('messaging_product', 'whatsapp');
  fd.append('type', 'application/pdf');
  fd.append('file', new Blob([pdf], { type: 'application/pdf' }), filename);
  const media = await call('media', { method: 'POST', body: fd });

  await call('messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: process.env.WA_TEMPLATE,
        language: { code: process.env.WA_TEMPLATE_LANG || 'en' },
        components: [
          { type: 'header', parameters: [{ type: 'document', document: { id: media.id, filename } }] },
          { type: 'body', parameters: params.map(t => ({ type: 'text', text: String(t) })) },
        ],
      },
    }),
  });
}
