import { calc, num, round } from './money';
import { gstinError } from './gst';

const dmy = (s) => s.split('-').reverse().join('/');
const UQC = { hour: 'OTH', hours: 'OTH', kg: 'KGS', pcs: 'PCS', nos: 'NOS', box: 'BOX', mtr: 'MTR', set: 'SET', ltr: 'LTR' };
/** What stops this document from becoming an e-invoice. */
export function einvoiceProblems(doc, s) {
  const e = [];
  if (!['invoice', 'creditnote'].includes(doc.type)) e.push('Only invoices and credit notes can be e-invoices.');
  if (doc.currency !== 'INR') e.push('The document must be in INR.');
  if (!s.gstin || gstinError(s.gstin)) e.push('Add your valid GSTIN in Settings.');
  if (!doc.party.gstin || gstinError(doc.party.gstin)) e.push('The client needs a valid GSTIN.');
  if (!/^\d{6}$/.test(s.pin || '')) e.push('Add your 6-digit PIN code in Settings.');
  if (!/^\d{6}$/.test(doc.party.pin || '')) e.push('Add the client’s 6-digit PIN code.');
  if (!s.address || !s.city || !doc.party.address || !doc.party.city) e.push('Both addresses need a street and a city.');
  if (doc.items.some((i) => i.name && !/^\d{4,8}$/.test(i.hsn || ''))) e.push('Every item needs a 4 to 8 digit HSN/SAC code.');
  if (!/^[A-Za-z1-9][A-Za-z0-9/-]{0,15}$/.test(doc.number)) e.push('The number must be 16 characters or fewer: letters, digits, / and - only.');
  return e;
}
/** INV-01 v1.1 JSON for the Invoice Registration Portal's bulk upload. The portal, not this app, issues the IRN. */
export function einvoiceJson(doc, s) {
  const c = calc(doc);
  const party = (p) => ({ Gstin: p.gstin, LglNm: p.name, Addr1: p.address.replace(/\s+/g, ' ').slice(0, 100), Loc: p.city, Pin: Number(p.pin), Stcd: p.gstin.slice(0, 2) });
  const all = [...c.lines.filter((l) => l.name), ...c.charges];
  return [{
    Version: '1.1', TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N' },
    DocDtls: { Typ: doc.type === 'creditnote' ? 'CRN' : 'INV', No: doc.number, Dt: dmy(doc.date) },
    SellerDtls: party(s), BuyerDtls: { ...party(doc.party), Pos: doc.party.state || doc.party.gstin.slice(0, 2) },
    ItemList: all.map((l, i) => {
      const service = String(l.hsn).startsWith('99'); const qty = l.charge ? 1 : num(l.it.qty); const discount = l.charge ? 0 : round(l.disc + l.share);
      const tot = round(l.taxable + (doc.taxInclusive ? 0 : discount));
      return { SlNo: String(i + 1), PrdDesc: l.name.slice(0, 300), IsServc: service ? 'Y' : 'N', HsnCd: String(l.hsn), Qty: qty, Unit: UQC[(l.it.unit || '').toLowerCase()] || 'OTH', UnitPrice: round(tot / qty, 3), TotAmt: tot, Discount: doc.taxInclusive ? 0 : discount, AssAmt: l.taxable, GstRt: l.rate, IgstAmt: l.igst, CgstAmt: l.cgst, SgstAmt: l.sgst, TotItemVal: l.total };
    }),
    ValDtls: { AssVal: c.taxable, CgstVal: c.cgst, SgstVal: c.sgst, IgstVal: c.igst, RndOffAmt: c.roundOff, TotInvVal: c.total },
  }];
}
