import { addDays, today, daysBetween } from './dates';
import { calc, num, round, sum } from './money';

/** side: whose money it is. flow: +1 raises what is owed, -1 lowers it, 0 has no accounting effect. */
export const TYPES = {
  invoice: { name: 'Invoice', plural: 'Invoices', prefix: 'INV-', side: 'sale', flow: 1, stock: -1, to: ['creditnote', 'challan'], due: 'Due date' },
  quotation: { name: 'Quotation', plural: 'Quotations', prefix: 'QUO-', side: 'sale', flow: 0, to: ['invoice', 'proforma', 'challan'], due: 'Valid until' },
  proforma: { name: 'Proforma invoice', plural: 'Proforma invoices', prefix: 'PRO-', side: 'sale', flow: 0, to: ['invoice', 'challan'], due: 'Valid until' },
  challan: { name: 'Delivery challan', plural: 'Delivery challans', prefix: 'DC-', side: 'sale', flow: 0, to: ['invoice'], due: 'Deliver by' },
  creditnote: { name: 'Credit note', plural: 'Credit notes', prefix: 'CN-', side: 'sale', flow: -1, stock: 1, to: [] },
  purchaseorder: { name: 'Purchase order', plural: 'Purchase orders', prefix: 'PO-', side: 'purchase', flow: 0, to: ['bill'], due: 'Deliver by' },
  bill: { name: 'Purchase bill', plural: 'Purchase bills', prefix: 'BILL-', side: 'purchase', flow: 1, stock: 1, to: ['debitnote'], due: 'Due date' },
  debitnote: { name: 'Debit note', plural: 'Debit notes', prefix: 'DN-', side: 'purchase', flow: -1, stock: -1, to: [] },
};
export const PAY_MODES = ['Bank transfer', 'UPI', 'Cash', 'Card', 'Cheque', 'Other'];
export const uid = () => crypto.randomUUID();
export const blankItem = () => ({ id: uid(), name: '', desc: '', hsn: '', qty: 1, unit: '', rate: '', disc: '', discType: 'percent', taxRate: 18 });

export function nextNumber(type, docs, settings) {
  const cfg = settings.numbering?.[type] || {};
  const prefix = cfg.prefix ?? TYPES[type].prefix;
  const used = docs.filter((d) => d.type === type && d.number.startsWith(prefix) && /^\d+$/.test(d.number.slice(prefix.length))).map((d) => Number(d.number.slice(prefix.length)));
  return prefix + String(Math.max(num(cfg.start) || 1, ...used.map((n) => n + 1))).padStart(cfg.pad ?? 4, '0');
}

export function newDoc(type, docs, settings) {
  const date = today();
  const rate = settings.country === 'India' ? num(settings.defaultTax ?? 18) : num(settings.defaultTax ?? 0);
  return {
    id: uid(), type, number: nextNumber(type, docs, settings), date, due: TYPES[type].due ? addDays(date, settings.dueDays ?? 15) : '', state: 'draft', partyId: '', party: {},
    currency: settings.currency, fx: 1, taxMode: settings.country === 'India' ? 'intra' : 'single', taxInclusive: false, roundOff: !!settings.roundOff,
    items: [{ ...blankItem(), taxRate: rate }], charges: [], disc: '', discType: 'percent', tdsRate: '', payments: [], fields: [], reference: '',
    notes: TYPES[type].side === 'sale' ? settings.notes || '' : '', terms: TYPES[type].side === 'sale' ? settings.terms || '' : '',
    template: settings.template || 'studio', accent: settings.accent || '#12355f', show: { bank: true, upi: true, signature: true, words: true, hsn: settings.country === 'India' }, createdAt: Date.now(),
  };
}

export function deriveDoc(src, type, docs, settings) {
  const base = newDoc(type, docs, settings);
  const sameSide = TYPES[src.type].side === TYPES[type].side;
  return {
    ...base, ...structuredClone({ currency: src.currency, fx: src.fx, taxMode: src.taxMode, taxInclusive: src.taxInclusive, roundOff: src.roundOff, items: src.items, charges: src.charges, disc: src.disc, discType: src.discType, template: src.template, accent: src.accent, show: src.show, fields: src.fields, notes: src.notes, terms: src.terms }),
    ...(sameSide ? { partyId: src.partyId, party: structuredClone(src.party) } : {}),
    ...(type === src.type ? { tdsRate: src.tdsRate, reference: src.reference } : { sourceId: src.id, reference: src.number }),
  };
}

/** Credit or debit notes issued against a document. */
export const creditsFor = (doc, docs) => round(docs.filter((d) => d.sourceId === doc.id && TYPES[d.type].flow === -1 && isLive(d)).reduce((t, d) => t + calc(d).total, 0));
export const isLive = (d) => d.state !== 'draft' && d.state !== 'cancelled';
export function balanceOf(doc, docs) {
  if (TYPES[doc.type].flow !== 1 || !isLive(doc)) return 0;
  const c = calc(doc);
  return Math.max(0, round(c.payable - c.paid - creditsFor(doc, docs)));
}
export function statusOf(doc, docs, now = today()) {
  if (doc.state === 'draft') return 'Draft';
  if (doc.state === 'cancelled') return 'Cancelled';
  if (TYPES[doc.type].flow === 1) {
    const bal = balanceOf(doc, docs);
    if (bal <= 0) return 'Paid';
    if (doc.due && doc.due < now) return 'Overdue';
    return calc(doc).paid > 0 ? 'Part paid' : 'Unpaid';
  }
  if (doc.state === 'accepted') return 'Accepted';
  if (doc.state === 'rejected') return 'Declined';
  if (docs.some((d) => d.sourceId === doc.id && d.state !== 'cancelled')) return 'Converted';
  if (['quotation', 'proforma'].includes(doc.type) && doc.due && doc.due < now) return 'Expired';
  return 'Issued';
}
export const overdueDays = (doc) => (doc.due ? Math.max(0, daysBetween(doc.due, today())) : 0);

export function validateDoc(doc, docs) {
  const e = [];
  if (!doc.number.trim()) e.push('Add a document number.');
  else if (docs.some((d) => d.id !== doc.id && d.type === doc.type && d.number.trim().toLowerCase() === doc.number.trim().toLowerCase() && (doc.type !== 'bill' || d.partyId === doc.partyId))) e.push(`${TYPES[doc.type].name} number ${doc.number} is already used.`);
  if (!doc.date) e.push('Add a date.');
  if (doc.due && doc.due < doc.date) e.push(`${TYPES[doc.type].due} is before the document date.`);
  if (!doc.party?.name?.trim()) e.push(`Choose a ${TYPES[doc.type].side === 'sale' ? 'client' : 'vendor'}.`);
  if (!doc.items.some((i) => i.name.trim())) e.push('Add at least one item with a name.');
  if (doc.items.some((i) => i.name.trim() && num(i.qty) <= 0)) e.push('Every item needs a quantity above zero.');
  if (doc.items.some((i) => num(i.rate) < 0)) e.push('Item rates cannot be negative.');
  if (num(doc.fx) <= 0) e.push('Exchange rate must be above zero.');
  return e;
}

/** Stock is always derived from documents, so it cannot drift from them. */
export function stockLevels(items, docs) {
  const m = Object.fromEntries(items.map((i) => [i.id, num(i.openingStock) + sum(i.adjustments || [], (a) => a.qty)]));
  for (const d of docs) {
    const s = TYPES[d.type].stock;
    if (!s || !isLive(d)) continue;
    for (const l of d.items) if (l.itemId in m) m[l.itemId] = round(m[l.itemId] + s * num(l.qty), 4);
  }
  return m;
}
