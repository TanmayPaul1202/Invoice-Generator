import { PDFDocument } from '@cantoo/pdf-lib';
import QRCode from 'qrcode';
import { Pen, embedImage, makeTyper, onColor } from './core';
import { amountInWords, calc, fmt, num, round } from '../lib/money';
import { STATES } from '../lib/gst';
import { TYPES } from '../lib/documents';
import { showDate } from '../lib/dates';
import { upiUri } from '../lib/share';


const INK = '#14211f'; const MUTE = '#5d6b67'; const RULE = '#d5ddda';
const tint = (hex, k) => `#${[1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('')}`;
const addressLines = (p) => [p.address, [p.city, p.pin].filter(Boolean).join(' '), [STATES[p.state], p.country && p.country !== 'India' ? p.country : ''].filter(Boolean).join(', ')].filter(Boolean).join('\n');

/** credits: value of credit or debit notes already set against this document. */
export async function invoicePdf(doc, biz, { credits = 0 } = {}) {
  const normal = await draw(doc, biz, credits, 1); if (normal.pages !== 2) return normal.save();
  // Just over one page: close up the gaps, but only if that brings everything onto one.
  for (const k of [0.85, 0.65, 0.45]) { const tight = await draw(doc, biz, credits, k); if (tight.pages === 1) return tight.save(); }
  return normal.save();
}
/** k scales the white space, never the type. Below 1, notes and terms also sit beside the signature. */
async function draw(doc, biz, credits, k) {
  const gap = (n) => n * k;
  const t = TYPES[doc.type]; const c = calc(doc); const cur = doc.currency; const T = doc.template || 'studio';
  const accent = /^#[0-9a-f]{6}$/i.test(doc.accent || '') ? doc.accent : '#12355f'; const plain = T === 'minimal'; const A = plain ? INK : accent; const fresh = ['corner', 'poster', 'soft', 'frame'].includes(T); const TA = fresh && onColor(accent) !== '#ffffff' ? INK : A; // light colours are not readable as type
  const show = doc.show || {}; const S = T === 'compact' ? 8 : 9; const m = T === 'compact' ? 30 : T === 'margin' ? 54 : T === 'frame' ? 48 : 42;
  const pdf = await PDFDocument.create();
  const type = await makeTyper(pdf, T === 'ledger' ? 'serif' : 'sans');
  const p = new Pen(pdf, type); const R = p.W - m; const w = R - m; const bottom = p.H - 46;
  const money = (n) => fmt(n, cur);
  const title = (doc.type === 'invoice' && biz.gstin && c.taxTotal ? 'Tax invoice' : t.name);
  pdf.setTitle(`${title} ${doc.number}`); pdf.setAuthor(biz.name || ''); pdf.setCreator('Invoice Generator');
  const logo = biz.logo ? await embedImage(pdf, biz.logo).catch(() => null) : null;
  const sign = show.signature && biz.signature ? await embedImage(pdf, biz.signature).catch(() => null) : null;
  const decorate = () => { if (T === 'margin') p.rect(0, 0, 14, p.H, A); if (T === 'studio') p.rect(0, 0, p.W, 5, A); if (T === 'frame') { p.rect(0, 0, p.W, 11, A); p.rect(0, p.H - 11, p.W, 11, A); p.rect(0, 0, 11, p.H, A); p.rect(p.W - 11, 0, 11, p.H, A); } };
  const newPage = () => { p.addPage(); decorate(); p.y = m; };
  const need = (h) => { if (p.y + h > bottom) { newPage(); return true; } return false; };
  decorate();

  // Header
  const contact = [biz.email, biz.phone, biz.website].filter(Boolean).join('  ·  ');
  const ids = [biz.gstin && `GSTIN ${biz.gstin}`, biz.pan && `PAN ${biz.pan}`].filter(Boolean).join('  ·  ');
  if (T === 'banner' || T === 'soft') {
    const pale = T === 'soft'; const fg = pale ? INK : onColor(accent); const addr = type.wrap(addressLines(biz).replace(/\n/g, ', '), 8, w * 0.58);
    const h = 74 + addr.length * 11 + (contact ? 11 : 0) + (ids ? 11 : 0); p.rect(0, 0, p.W, h, pale ? tint(accent, 0.13) : accent);
    let x = m; if (logo) { p.rect(m, 26, 48, 48, '#ffffff'); p.image(logo, m + 24, 29, 42, 42, 'center'); x += 60; }
    let y = p.block(biz.name || 'Your business', x, 28, w * 0.5, { size: 16, bold: true, color: fg }) + 2;
    for (const l of [...addr, contact, ids].filter(Boolean)) { p.text(l, x, y, { size: 8, color: fg }); y += 11; }
    p.text(title, R, 28, { size: 20, bold: true, color: pale ? TA : fg, align: 'right' }); p.text(doc.number, R, 55, { size: 11, color: fg, align: 'right' });
    p.y = Math.max(h, y + 12) + gap(20);
  } else if (T === 'ledger') {
    let y = 36; if (logo) y += p.image(logo, p.W / 2, y, 140, 46, 'center').h + 8;
    p.text(biz.name || 'Your business', p.W / 2, y, { size: 20, bold: true, align: 'center' }); y += 28;
    for (const l of [...type.wrap(addressLines(biz).replace(/\n/g, ', '), S, w * 0.8), contact, ids].filter(Boolean)) { p.text(l, p.W / 2, y, { size: S, color: MUTE, align: 'center' }); y += 13; }
    y += 6; p.line(m, y, R, y, A, 1.4); p.line(m, y + 3, R, y + 3, A, 0.5);
    p.text(title, p.W / 2, y + 12, { size: 14, bold: true, color: A, align: 'center' }); p.y = y + 42;
  } else if (T === 'poster') {
    const sz = Math.min(42, (42 * w * 0.74) / type.width(title, 42, true)); p.text(title, m, m - 6, { size: sz, bold: true, color: TA }); p.text(doc.number, R, m + sz - 22, { size: 13, bold: true, align: 'right' });
    let y = m + sz + 10; p.rect(m, y, w, 6, A); y += 20; const y0 = y; if (logo) p.image(logo, R, y0, 130, 46, 'right');
    y = p.block(biz.name || 'Your business', m, y, w * 0.6, { size: 13, bold: true }) + 1; for (const l of [addressLines(biz).replace(/\n/g, ', '), contact, ids].filter(Boolean)) y = p.block(l, m, y, w * 0.68, { size: S - 0.5, color: MUTE });
    p.y = Math.max(y, logo ? y0 + 46 : 0) + gap(18);
  } else {
    const big = plain ? 26 : T === 'compact' ? 16 : 22; let y = m; let x = m;
    if (logo) { const s = p.image(logo, m, y, 120, T === 'compact' ? 34 : 46); if (T === 'compact') x += s.w + 10; else y += s.h + 8; }
    y = p.block(biz.name || 'Your business', x, y, w * 0.55, { size: T === 'compact' ? 12 : 14, bold: true }) + 1;
    for (const l of [addressLines(biz), contact, ids].filter(Boolean)) y = p.block(l, x, y, w * 0.55, { size: S - 0.5, color: MUTE });
    const block = T === 'corner'; if (block) { const cw = Math.max(190, type.width(title, big, true) + m + 24); p.rect(p.W - cw, 0, cw, m + big + 32, accent); }
    p.text(title, R, m, { size: big, bold: true, color: block ? onColor(accent) : TA, align: 'right' }); p.text(doc.number, R, m + big + 8, { size: 11, align: 'right', color: block ? onColor(accent) : MUTE });
    p.y = Math.max(y, m + big + 26) + gap(14);
    if (block) p.y += 8; else if (T !== 'studio') { p.line(m, p.y, R, p.y, plain ? INK : A, plain ? 0.8 : 1); p.y += gap(14); }
  }

  // Party and dates
  const top = p.y; const half = w * 0.52;
  const sub = { size: S - 1, color: MUTE };
  p.text(t.side === 'sale' ? (doc.type === 'challan' ? 'Deliver to' : 'Billed to') : 'Vendor', m, top, sub);
  let ly = p.block(doc.party?.name || '—', m, top + 13, half - 20, { size: S + 2, bold: true }) + 1;
  const pt = doc.party || {};
  for (const l of [addressLines(pt), pt.gstin && `GSTIN ${pt.gstin}`, [pt.email, pt.phone].filter(Boolean).join('  ·  ')].filter(Boolean)) ly = p.block(l, m, ly, half - 20, { size: S, color: MUTE });
  if (show.shipTo && doc.shipTo) { p.text('Ship to', m, ly + 6, sub); ly = p.block(doc.shipTo, m, ly + 18, half - 20, { size: S }); }
  const meta = [T === 'ledger' && ['Number', doc.number], ['Date', showDate(doc.date)], doc.due && t.due && [t.due, showDate(doc.due)], doc.reference && ['Reference', doc.reference], ['intra', 'inter'].includes(doc.taxMode) && STATES[pt.state] && ['Place of supply', `${STATES[pt.state]} (${pt.state})`], num(doc.fx) !== 1 && cur !== biz.currency && ['Exchange rate', `1 ${cur} = ${num(doc.fx)} ${biz.currency}`], ...(doc.fields || []).filter((f) => f.label && f.value).map((f) => [f.label, f.value])].filter(Boolean);
  let ry = top; const mx = m + half;
  for (const [k, v] of meta) { p.text(k, mx, ry, { size: S, color: MUTE }); ry = p.block(v, mx + 88, ry, R - mx - 88, { size: S, bold: true }) + 2; }
  p.y = Math.max(ly, ry) + gap(16);

  // Items
  const lines = c.lines.filter((l) => l.name?.trim() || l.gross); const anyTax = doc.taxMode !== 'none' && c.lines.some((l) => l.rate); const N = (v) => fmt(v, cur, { symbol: false });
  const cols = [
    { h: '#', v: (l, i) => String(i + 1), left: true },
    { h: 'Item', flex: true, left: true },
    show.hsn && lines.some((l) => l.hsn) && { h: 'HSN/SAC', v: (l) => l.hsn, left: true },
    { h: 'Qty', v: (l) => `${round(num(l.it.qty), 3)}${l.it.unit ? ` ${l.it.unit}` : ''}` },
    { h: 'Rate', v: (l) => N(num(l.it.rate)) },
    c.lineDiscount > 0 && { h: 'Discount', v: (l) => (l.disc ? N(l.disc) : '—') },
    anyTax && { h: biz.country === 'India' ? 'GST' : 'Tax', v: (l) => `${l.rate}%` },
    { h: `Amount`, v: (l) => N(l.net), bold: true },
  ].filter(Boolean);
  const pad = 7; let used = 0;
  for (const col of cols) if (!col.flex) { col.w = Math.min(110, Math.max(type.width(col.h, S - 0.5, true), ...lines.map((l, i) => type.width(col.v(l, i), S, col.bold)))) + pad * 2; used += col.w; }
  const flex = cols.find((x) => x.flex); flex.w = Math.max(110, w - used);
  const over = used + flex.w - w; if (over > 0) { const k = (w - flex.w) / used; for (const col of cols) if (!col.flex) col.w *= k; }
  let cx = m; for (const col of cols) { col.x = cx; cx += col.w; }
  const cellX = (col) => (col.left ? col.x + pad : col.x + col.w - pad);
  const solid = ['banner', 'margin', 'corner', 'poster'].includes(T); const grid = T === 'ledger' || T === 'compact';
  const head = () => {
    const h = 22;
    if (!plain) p.rect(m, p.y, w, h, solid ? accent : tint(accent, 0.12)); else p.line(m, p.y + h, R, p.y + h, INK, 0.8);
    for (const col of cols) p.text(col.h, cellX(col), p.y + 6.5, { size: S - 0.5, bold: true, color: solid ? onColor(accent) : INK, align: col.left ? 'left' : 'right' });
    if (grid) p.rect(m, p.y, w, h, null, { border: '#aab8b4' });
    p.y += h;
  };
  head();
  lines.forEach((l, i) => {
    const name = type.wrap(l.name || '—', S, flex.w - pad * 2, true); const desc = l.it.desc ? type.wrap(l.it.desc, S - 1, flex.w - pad * 2) : [];
    const lh = S * 1.4; const vp = Math.max(3, gap(T === 'compact' ? 4 : 7)); const h = Math.max(name.length * lh + desc.length * (lh - 1), lh) + vp * 2;
    if (need(Math.min(h, bottom - m - 30))) head();
    const y0 = p.y;
    if (T === 'banner' && i % 2) p.rect(m, y0, w, h, '#f4f7f6');
    for (const col of cols) if (!col.flex) { const s = col.v(l, i); const f = Math.min(1, (col.w - 4) / (type.width(s, S, col.bold) || 1)); p.text(s, cellX(col), y0 + vp, { size: S * f, bold: col.bold, color: col.h === '#' ? MUTE : INK, align: col.left ? 'left' : 'right' }); }
    p.y += vp;
    for (const [arr, o] of [[name, { size: S, bold: true }], [desc, { size: S - 1, color: MUTE }]]) for (const s of arr) { if (p.y + lh > bottom) { newPage(); head(); p.y += vp; } p.text(s, flex.x + pad, p.y, o); p.y += o.bold ? lh : lh - 1; }
    p.y = Math.max(p.y + vp, p.page && p.y > y0 ? y0 + h : p.y + vp);
    if (grid && p.y > y0) { for (const col of cols) p.rect(col.x, y0, col.w, p.y - y0, null, { border: '#aab8b4' }); } else p.line(m, p.y, R, p.y, RULE);
  });
  p.y += gap(14);

  // Totals
  const isGst = doc.taxMode === 'intra' || doc.taxMode === 'inter';
  const taxRows = !anyTax && !c.taxTotal ? [] : c.byRate.filter((r) => r.tax).flatMap((r) => (doc.taxMode === 'intra' ? [[`CGST ${r.rate / 2}%`, r.cgst], [`SGST ${r.rate / 2}%`, r.sgst]] : [[`${isGst ? 'IGST' : 'Tax'} ${r.rate}%`, r.tax]]));
  const rows = [['Subtotal', c.gross], c.lineDiscount + c.docDiscount > 0 && ['Discount', -(c.lineDiscount + c.docDiscount)], ...c.charges.map((x) => [x.name, x.amount]), doc.taxInclusive && c.taxTotal > 0 && ['Taxable value', c.taxable], ...taxRows.map(([k, v]) => [doc.taxInclusive ? `${k} (included)` : k, v]), c.roundOff && ['Round off', c.roundOff]].filter(Boolean);
  const after = [c.tds > 0 && [`TDS ${num(doc.tdsRate)}%`, -c.tds], c.paid > 0 && ['Paid', -c.paid], credits > 0 && [doc.type === 'bill' ? 'Debit notes' : 'Credit notes', -credits]].filter(Boolean);
  const boxW = Math.min(w * 0.46, 236); const bx = R - boxW;
  need(rows.length * 15 + after.length * 15 + 60);
  const y1 = p.y; const pageTotals = p.page; let y = y1;
  for (const [k, v] of rows) { p.text(k, bx, y, { size: S, color: MUTE }); p.text(money(v), R - pad, y, { size: S, align: 'right' }); y += 15; }
  y += 3; const fg = solid ? onColor(accent) : INK;
  if (plain) { p.line(bx, y, R, y, INK, 0.8); } else p.rect(bx - pad, y, boxW + pad, 27, solid ? accent : tint(accent, 0.12));
  p.text('Total', bx, y + 8, { size: S + 2, bold: true, color: fg }); p.text(money(c.total), R - pad, y + 8, { size: S + 2, bold: true, align: 'right', color: fg }); y += 35;
  for (const [k, v] of after) { p.text(k, bx, y, { size: S, color: MUTE }); p.text(money(v), R - pad, y, { size: S, align: 'right' }); y += 15; }
  const due = Math.max(0, round(c.payable - c.paid - credits));
  if (after.length && t.flow > 0) { p.text(due ? 'Balance due' : 'Paid in full', bx, y, { size: S + 1, bold: true, color: TA }); if (due) p.text(money(due), R - pad, y, { size: S + 1, bold: true, align: 'right', color: TA }); y += 18; }

  // Words, bank and UPI sit beside the totals
  let lyy = y1; const lw = w - boxW - 34;
  if (show.words) { p.text('Amount in words', m, lyy, sub); lyy = p.block(amountInWords(c.total, cur), m, lyy + 12, lw, { size: S, bold: true }) + 8; }
  const bank = [['Bank', biz.bankName], ['Account name', biz.accountName], ['Account no.', biz.accountNo], ['IFSC', biz.ifsc], ['SWIFT', biz.swift], ['UPI', biz.upi], ['Pay online', biz.payLink]].filter((x) => x[1]);
  const sells = ['invoice', 'proforma'].includes(doc.type); const qrOn = sells && show.upi && biz.upi && cur === 'INR' && (doc.type === 'proforma' ? c.payable : due) > 0;
  if (sells && show.bank && bank.length) {
    if (lyy + bank.length * 12 + 20 > bottom) { newPage(); lyy = p.y; }
    p.text('Pay to', m, lyy, sub); lyy += 13; for (const [k, v] of bank) { p.text(k, m, lyy, { size: S - 0.5, color: MUTE }); lyy = p.block(v, m + 66, lyy, lw - 66, { size: S - 0.5, lh: 12 }); } lyy += 8;
  }
  if (qrOn) {
    if (lyy + 84 > bottom) { newPage(); lyy = p.y; }
    const q = QRCode.create(upiUri(doc, biz, doc.type === 'proforma' ? c.payable : due), { errorCorrectionLevel: 'M' }).modules; const cell = 72 / q.size;
    for (let r = 0; r < q.size; r++) for (let x = 0; x < q.size; x++) if (q.get(r, x)) { let n = 1; while (x + n < q.size && q.get(r, x + n)) n++; p.rect(m + x * cell, lyy + r * cell, n * cell + 0.05, cell + 0.05, '#000000'); x += n - 1; }
    p.text('Scan to pay', m + 82, lyy + 22, { size: S, bold: true }); p.text(`Any UPI app · ${money(doc.type === 'proforma' ? c.payable : due)}`, m + 82, lyy + 36, { size: S - 1, color: MUTE }); lyy += 84;
  }
  p.y = p.page === pageTotals ? Math.max(y, lyy) + gap(8) : lyy + gap(8);

  const signs = show.signature && (sign || biz.signatory); const beside = k < 1 && signs; const y2 = p.y; const notesW = beside ? w - 190 : w;
  if (signs) {
    need(74); const yy = p.y; p.text(`For ${biz.name || ''}`, R, yy, { size: S - 0.5, color: MUTE, align: 'right' });
    if (sign) p.image(sign, R, yy + 13, 120, 36, 'right'); p.text(biz.signatory || 'Authorised signatory', R, yy + 53, { size: S, bold: true, align: 'right' }); p.y = yy + 72;
  }
  const signed = p.y; if (beside) p.y = y2;
  for (const [name, v] of [['Notes', doc.notes], ['Terms', doc.terms]]) if (v?.trim()) { need(34); p.text(name, m, p.y, { size: S, bold: true }); p.y += 13; for (const l of type.wrap(v, S - 0.5, notesW)) { need(12); p.text(l, m, p.y, { size: S - 0.5, color: MUTE }); p.y += 12; } p.y += gap(8); }
  if (beside) p.y = Math.max(p.y, signed);

  p.pages.forEach((page, i) => {
    p.text(`${doc.number}${p.pages.length > 1 ? `  ·  Page ${i + 1} of ${p.pages.length}` : ''}`, R, p.H - 30, { size: 7.5, color: MUTE, align: 'right', page });
    if (doc.state === 'draft' || doc.state === 'cancelled') { const s = doc.state === 'draft' ? 'DRAFT' : 'CANCELLED'; const sz = 88; const wd = type.width(s, sz, true); const a = Math.PI / 4; p.queue.unshift([page, s, p.W / 2 - (Math.cos(a) * wd) / 2, p.H / 2 - (Math.sin(a) * wd) / 2, { size: sz, bold: true, color: '#14211f', opacity: 0.06, rotate: 45 }]); }
  });
  return { pages: p.pages.length, save: async () => { await p.flush(); return pdf.save(); } };
}
