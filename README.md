# Invoice Generator

GST-ready invoicing, simple accounts and 31 PDF tools in one web app. It has no server: business data is kept in the browser's own database, and PDF files are processed on your device.

![The homepage: a headline above a fan of invoice designs](docs/homepage.webp)

## Run it

Needs Node.js 22.12 or newer.

```
git clone https://github.com/TanmayPaul1202/Invoice-Generator
cd Invoice-Generator
npm install
npm start
```

Then open the address it prints, usually http://localhost:5173. To look around with example data, open **Sales > Invoices** and choose **Try it with sample data**.

`npm run build` writes a static site to `build/`. Any static host works, including GitHub Pages in a sub-folder. Serve it over HTTPS.

## What it does

- **Sales:** invoices, quotations, proforma invoices, delivery challans, credit notes, recurring invoices, clients and a leads board.
- **Purchases:** bills, purchase orders, debit notes, expenses with receipts, vendors, items and stock.
- **On every document:** CGST/SGST/IGST, HSN/SAC, discounts, extra charges, TDS, round-off, 31 currencies, amount in words, UPI QR code, logo, signature, custom fields and a live preview of the real PDF.
- **Accounts:** payments, ageing, profit and loss, GST summaries for GSTR-1, HSN summary, journal, trial balance, client statements, bank and GSTR-2B matching, e-invoice JSON for upload to the IRP.
- **PDF tools:** merge, split, remove, extract, organize, scan, compress, repair, OCR, convert to and from Office files and images, edit, rotate, crop, page numbers, watermark, forms, sign, protect, unlock, redact, compare, key sentences.

## Themes

There are 18 themes. Each one is a page layout with a colour, and you can change either one in the editor. Set the default for new documents in **Settings > Documents**.

<p><img src="public/previews/cobalt.webp" width="19%" alt="Cobalt theme">
<img src="public/previews/marigold.webp" width="19%" alt="Marigold theme">
<img src="public/previews/rosewood.webp" width="19%" alt="Rosewood theme">
<img src="public/previews/evergreen.webp" width="19%" alt="Evergreen theme">
<img src="public/previews/midnight.webp" width="19%" alt="Midnight theme"></p>

| Layout | Themes |
|---|---|
| Studio | Studio |
| Banner | Banner, Midnight, Terracotta |
| Ledger | Ledger, Heritage |
| Minimal | Minimal |
| Margin | Margin, Indigo |
| Compact | Compact |
| Corner | Marigold, Lagoon |
| Poster | Cobalt, Ember |
| Soft | Rosewood, Sage |
| Frame | Evergreen, Plum |

If an invoice would just spill onto a second page, its spacing closes up so that it fits on one. The type size never changes, and longer invoices keep their normal spacing.

To add a theme, edit `src/pdf/templates.js`, then run `npm run previews` to draw its preview images.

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

The browser suites run side by side. On a slow computer, or a laptop on battery, that can cause timeouts. If it does, build once and run them one at a time:

```
npm run build
node tests/e2e/business.mjs flow
node tests/e2e/business.mjs pages
node tests/e2e/pdf-tools.mjs
node tests/e2e/motion.mjs
```

On Windows, if `npm test` reports "no tests", open the folder with a capital drive letter (`D:\`, not `d:\`).

## Code

| Folder | Contents |
|---|---|
| `src/lib` | Calculations, GST, documents, reports, storage. No UI |
| `src/pages` | Business screens |
| `src/pdf` | PDF engine, invoice renderer, themes and tool screens |
| `scripts` | Draws the theme preview images |
| `tests` | Unit tests, with the browser tests in `tests/e2e` |
| `legacy` | The original Create React App version, kept for reference |

Fonts: Inter, Source Serif 4, and IBM Plex Sans, all under the SIL Open Font License.
