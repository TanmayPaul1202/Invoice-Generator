# Invoice Generator

GST-ready invoicing, simple accounts and 31 PDF tools in one web app. It has no server: business data is kept in the browser's own database, and PDF files are processed on your device.

## Run it

Needs Node.js 22.12 or newer.

```
git clone https://github.com/TanmayPaul1202/Invoice-Generator
cd Invoice-Generator
npm install
npm start
```

`npm run build` writes a static site to `build/`. Any static host works, including GitHub Pages in a sub-folder. Serve it over HTTPS.

## What it does

**Sales:** invoices, quotations, proforma invoices, delivery challans, credit notes, recurring invoices, clients and a leads board.
**Purchases:** bills, purchase orders, debit notes, expenses with receipts, vendors, items and stock.
**On every document:** CGST/SGST/IGST, HSN/SAC, discounts, extra charges, TDS, round-off, 31 currencies, amount in words, UPI QR code, logo, signature, custom fields, 18 themes built on 10 layouts, and a live preview of the real PDF.
**Accounts:** payments, ageing, profit and loss, GST summaries for GSTR-1, HSN summary, journal, trial balance, client statements, bank and GSTR-2B matching, e-invoice JSON for upload to the IRP.
**PDF tools:** merge, split, remove, extract, organize, scan, compress, repair, OCR, convert to and from Office files and images, edit, rotate, crop, page numbers, watermark, forms, sign, protect, unlock, redact, compare, key sentences.

## Good to know

- Data lives in one browser on one device. Use **Settings > Data and backup** to save and move it.
- Recurring invoices are created when the app is opened, not in the background.
- WhatsApp and email buttons open your own app with the message written. The PDF is downloaded for you to attach.
- A share link contains the whole document, so anyone with the link can read it.
- OCR downloads language data from a public CDN the first time. The PDF itself is not sent.
- Have an accountant check tax figures before you file.

## Tests

```
npm test             # calculations, GST, ledger, matching, fonts
npm run test:e2e     # drives the built app in Chrome or Edge (set BROWSER_PATH if it is not found)
```

## Code

| Folder | Contents |
|---|---|
| `src/lib` | Calculations, GST, documents, reports, storage. No UI |
| `src/pages` | Business screens |
| `src/pdf` | PDF engine, invoice renderer and tool screens |
| `legacy` | The original Create React App version, kept for reference |

Fonts: Inter, Source Serif 4, and IBM Plex Sans, all under the SIL Open Font License.
