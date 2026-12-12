# Fiqr Talbeena — Wholesale Order Page

A one-page order form. Customers pick cartons. The price per box drops by bill slab. They tap **Get quotation**, and a branded PDF quotation with bank details is emailed and sent on WhatsApp to them. You get a copy by email.

## Files

| File | What it is |
|---|---|
| `index.html` | The order page (design, animations, quotation form) |
| `config.js` | **Edit here:** prices, slabs, flavours, WhatsApp number, bank details |
| `assets/` | Pack photos (from the brochure) |
| `api/quote.js` | Server endpoint: re-checks prices, makes the PDF, sends email + WhatsApp |
| `api/_lib/` | PDF layout, email and WhatsApp code |
| `.env.example` | List of secret settings (copy to `.env`; never share or commit it) |

## Pricing (in `config.js`)

The rate is per 250g box, and 50 boxes make a carton. The slab is set by the bill amount at ₹105:

| Bill at ₹105 | Rate | Cartons |
|---|---|---|
| up to ₹15,000 | ₹105 | 1–2 |
| up to ₹30,000 | ₹100 | 3–5 |
| up to ₹50,000 | ₹95 | 6–9 |
| above ₹50,000 | ₹90 | 10+ |

All prices include GST. The minimum order is 1 carton. The server always recalculates prices itself, so a quotation can't be faked from the browser.

## Run it on your computer

```powershell
npm install
npm run dev
```

Open http://localhost:3000. Without a `.env` file the PDF still works, but email and WhatsApp are skipped.

## Put it live on your own domain (recommended: Vercel, free tier)

1. Put this folder in a GitHub repository. `.env` is ignored automatically.
2. On vercel.com: **Add New → Project**, then import the repository. Keep the defaults and deploy.
3. **Settings → Environment Variables:** add each value from `.env.example` (see below), then redeploy.
4. **Settings → Domains:** add your domain (e.g. `order.fiqrfoods.com`). Then add the DNS record Vercel shows at your domain registrar.

## Email setup (SMTP)

Use a mailbox on your domain, e.g. `orders@yourdomain.com` from Hostinger, Zoho or Google Workspace. Then fill in:

`SMTP_HOST`, `SMTP_PORT` (465), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `BUSINESS_EMAIL`

`BUSINESS_EMAIL` gets a copy of every quotation, with the customer's phone, email and address.
For Google Workspace, use an *App Password*, not your normal password.

## WhatsApp setup (WhatsApp Business Cloud API by Meta)

1. Go to business.facebook.com, open **WhatsApp Manager**, and add a phone number. Verify your business if Meta asks.
   > ⚠️ A number connected to the Cloud API usually can't be used in the normal WhatsApp app at the same time. Use a separate number for automatic messages, or check whether Meta's "coexistence" option is available for your number.
2. Create a **System User** and a permanent access token with the `whatsapp_business_messaging` permission. Set it as `WA_TOKEN`.
3. Copy the **Phone number ID**. Set it as `WA_PHONE_NUMBER_ID`.
4. Create a message template and wait for approval (usually minutes):
   - **Name:** `quotation` · **Category:** Utility · **Language:** English (`en`)
   - **Header:** Document
   - **Body:**
     ```
     Assalamu alaikum {{1}}, thank you for your interest in Fiqr Talbeena.
     Your quotation {{2}} for {{3}} (incl. GST) is attached, with our bank details for payment.
     After paying, please reply here with the payment screenshot or UTR number. JazakAllahu khairan.
     ```
   - Sample values: `Ahmed`, `FQ-261212-AB12`, `₹45,000`
5. Set `WA_TEMPLATE=quotation` and `WA_TEMPLATE_LANG=en`.

Meta charges a small fee per business-started conversation. Check current rates for India in WhatsApp Manager.

## Changing things later

- **Prices or slabs:** edit `PRICING.tiers` in `config.js`. The page, PDF and emails all update.
- **WhatsApp number, address, GSTIN:** edit `BRAND` in `config.js`.
- **Bank details:** edit `BANK` in `config.js`.
- **Pack photos:** replace the files in `assets/`, keeping the same names.
