import { describe, expect, it } from 'vitest';
import { amountInWords, calc, fmt, intWords, round } from '../src/lib/money';
import { gstinChecksum, gstinError, gstMode } from '../src/lib/gst';
import { addMonths, periodRange } from '../src/lib/dates';
import { balanceOf, deriveDoc, newDoc, nextNumber, statusOf, stockLevels, validateDoc } from '../src/lib/documents';
import { ageing, gstReport, journal, partyLedger, profitLoss, trialBalance } from '../src/lib/reports';
import { match2B, matchBank, parseDate, read2B, readBankRows } from '../src/lib/reconcile';
import { runDate, DEFAULTS, readBackup } from '../src/lib/db';
import { decodeShare, encodeShare, upiUri } from '../src/lib/share';
import { einvoiceJson, einvoiceProblems } from '../src/lib/einvoice';
import { toCsv } from '../src/lib/files';

const S = { ...DEFAULTS, state: '29', name: 'Me' };
const line = (o) => ({ name: 'x', qty: 1, rate: 100, disc: '', discType: 'percent', taxRate: 18, ...o });
const doc = (o = {}) => ({ id: 'a', type: 'invoice', number: 'INV-0001', date: '2026-05-10', due: '2026-05-25', state: 'issued', currency: 'INR', fx: 1, taxMode: 'intra', partyId: 'p', party: { name: 'P' }, items: [line()], charges: [], payments: [], ...o });

describe('money', () => {
  it('rounds halves up', () => { expect(round(1.005)).toBe(1.01); expect(round(-1.005)).toBe(-1.01); expect(round(2.675)).toBe(2.68); expect(round(0.1 + 0.2)).toBe(0.3); });
  it('splits intra-state tax evenly', () => { const c = calc(doc({ items: [line({ rate: 99.99 })] })); expect([c.cgst, c.sgst, c.igst, c.total]).toEqual([9, 9, 0, 117.99]); });
  it('uses IGST across states', () => { const c = calc(doc({ taxMode: 'inter' })); expect([c.igst, c.cgst, c.total]).toEqual([18, 0, 118]); });
  it('spreads a document discount before tax without losing a paisa', () => {
    const c = calc(doc({ discType: 'flat', disc: 10, items: [line(), line(), line({ taxRate: 5 })] }));
    expect(round(c.lines.reduce((t, l) => t + l.share, 0))).toBe(10); expect(c.taxable).toBe(290);
  });
  it('keeps the inclusive price as the total', () => { for (const m of ['intra', 'inter', 'single']) for (const r of [118, 99.99, 1, 333.33]) expect(calc(doc({ taxMode: m, taxInclusive: true, items: [line({ rate: r })] })).total).toBe(r); });
  it('caps discounts, rounds off, taxes charges, deducts TDS', () => {
    expect(calc(doc({ disc: 150 })).total).toBe(0);
    const c = calc(doc({ roundOff: true, tdsRate: 10, items: [line({ rate: 99.99 })], charges: [{ label: 'Freight', amount: 50, taxRate: 18 }] }));
    expect(c.total).toBe(177); expect(c.roundOff).toBe(0.01); expect(c.tds).toBe(15); expect(c.payable).toBe(162);
  });
  it('writes amounts in words', () => {
    expect(amountInWords(1234567.5)).toBe('Rupees Twelve Lakh Thirty-Four Thousand Five Hundred Sixty-Seven and Fifty Paise Only');
    expect(intWords(1234567, false)).toBe('One Million Two Hundred Thirty-Four Thousand Five Hundred Sixty-Seven'); expect(intWords(100000000, true)).toBe('Ten Crore');
  });
  it('groups by lakh', () => expect(fmt(1234567.5)).toBe('₹12,34,567.50'));
});
describe('gst', () => {
  it('validates GSTIN', () => { expect(gstinChecksum('27AAPFU0939F1Z')).toBe('V'); expect(gstinError('27AAPFU0939F1ZV')).toBe(''); expect(gstinError('27AAPFU0939F1ZX')).toMatch(/Check digit/); expect(gstinError('27')).toMatch(/15/); });
  it('chooses treatment', () => { expect(gstMode(S, { state: '27' })).toBe('inter'); expect(gstMode(S, { state: '29' })).toBe('intra'); expect(gstMode(S, { country: 'Spain' })).toBe('none'); expect(gstMode({ country: 'US' }, {})).toBe('single'); });
});
describe('dates', () => {
  it('clamps months', () => { expect(addMonths('2027-01-31', 1)).toBe('2027-02-28'); expect(runDate('2027-01-31', 'monthly', 2)).toBe('2027-03-31'); });
  it('knows the financial year', () => { expect(periodRange('this-fy', 4, '2027-02-10')).toEqual(['2026-04-01', '2027-03-31']); expect(periodRange('this-quarter', 4, '2027-02-10')).toEqual(['2027-01-01', '2027-03-31']); expect(periodRange('last-month', 4, '2027-01-10')).toEqual(['2026-12-01', '2026-12-31']); });
});
describe('documents', () => {
  it('numbers after the highest used', () => { expect(nextNumber('invoice', [doc({ number: 'INV-0009' }), doc({ number: 'INV-3' })], S)).toBe('INV-0010'); });
  it('tracks status through payment and credit', () => {
    const d = doc(); expect(statusOf(d, [d], '2026-05-20')).toBe('Unpaid'); expect(statusOf(d, [d], '2026-06-01')).toBe('Overdue');
    const p = doc({ payments: [{ amount: 18, date: '2026-05-12' }] }); expect(statusOf(p, [p], '2026-05-20')).toBe('Part paid');
    const cn = doc({ id: 'c', type: 'creditnote', sourceId: 'a' }); expect(balanceOf(p, [p, cn])).toBe(0); expect(statusOf(p, [p, cn])).toBe('Paid');
  });
  it('converts across sides without carrying the client', () => { const q = { ...newDoc('quotation', [], S), partyId: 'p', party: { name: 'P' } }; expect(deriveDoc(q, 'invoice', [], S)).toMatchObject({ type: 'invoice', partyId: 'p', sourceId: q.id, state: 'draft' }); });
  it('rejects duplicates and empties', () => { expect(validateDoc(doc({ id: 'b' }), [doc()])[0]).toMatch(/already used/); expect(validateDoc(doc(), [])).toEqual([]); expect(validateDoc(doc({ items: [] }), []).length).toBe(1); });
  it('derives stock', () => { const it0 = [{ id: 'i', openingStock: 10, adjustments: [{ qty: -1 }] }]; const l = [line({ itemId: 'i', qty: 3 })]; expect(stockLevels(it0, [doc({ items: l }), doc({ type: 'bill', items: l }), doc({ items: l, state: 'draft' }), doc({ items: l, type: 'creditnote' })]).i).toBe(12); });
});
describe('books', () => {
  const docs = [
    doc({ payments: [{ amount: 50, date: '2026-05-12', mode: 'Cash' }], tdsRate: 10 }), doc({ id: 'u', currency: 'USD', fx: 83.337, taxMode: 'none', items: [line({ rate: 33.33 })] }),
    doc({ id: 'cn', type: 'creditnote', items: [line({ rate: 20 })] }), doc({ id: 'b', type: 'bill', roundOff: true, items: [line({ rate: 45.55 })], payments: [{ amount: 10, date: '2026-06-01', mode: 'UPI' }] }), doc({ id: 'dn', type: 'debitnote', items: [line({ rate: 5 })] }),
  ];
  const expenses = [{ date: '2026-05-20', category: 'Rent', amount: 30, tax: 5.4, mode: 'Cash' }];
  it('always balances', () => { const j = journal({ docs, expenses }); for (const e of j) expect(round(e.lines.reduce((t, l) => t + l.dr - l.cr, 0))).toBe(0); expect(round(trialBalance(j).reduce((t, l) => t + l.dr - l.cr, 0))).toBe(0); });
  it('nets returns in P&L and tax', () => {
    const all = ['2026-01-01', '2026-12-31']; const pl = profitLoss({ docs, expenses }, all);
    expect(pl.returns).toBe(20); expect(pl.purchases).toBe(40.55); expect(pl.spent).toBe(30);
    const g = gstReport({ docs, expenses }, all); expect(g.out.tax).toBe(14.4); expect(g.net).toBe(round(14.4 - 8.2 + 0.9 - 5.4));
  });
  it('ages and keeps party ledger equal to balances', () => { const a = doc({ payments: [{ amount: 18, date: '2026-05-12', mode: 'UPI' }] }); expect(ageing([a], 'sale', '2026-07-10')[0].d60).toBe(100); expect(partyLedger({ id: 'p' }, [a]).balance).toBe(100); });
});
describe('reconcile', () => {
  it('reads dates day first', () => { expect(parseDate('03/04/2026')).toBe('2026-04-03'); expect(parseDate('3-Apr-26')).toBe('2026-04-03'); expect(parseDate('x')).toBe(''); });
  it('matches each entry once', () => {
    const bank = readBankRows([{ Date: '03/04/2026', Narration: 'NEFT INV-2', Deposit: '1,000.00', Withdrawal: '' }, { Date: '04/04/2026', Narration: 'NEFT', Deposit: '1000', Withdrawal: '' }, { Date: '05/04/2026', Narration: 'FEE', Deposit: '', Withdrawal: '20' }]);
    const r = matchBank(bank, [{ id: 1, date: '2026-04-03', amount: 1000, ref: 'INV-1' }, { id: 2, date: '2026-04-05', amount: 1000, ref: 'INV-2' }]);
    expect(r.matched.map((m) => m.book.id)).toEqual([2, 1]); expect(r.onlyBank[0].amount).toBe(-20);
  });
  it('compares 2B', () => {
    const p = read2B([{ 'GSTIN of supplier': 'G1', 'Invoice number': 'PL/0881', 'Invoice Date': '01/04/2026', 'Taxable Value (₹)': '100', 'Integrated Tax(₹)': '18', 'Central Tax(₹)': '0', 'State/UT Tax(₹)': '0' }, { 'GSTIN of supplier': 'G2', 'Invoice number': '7', 'Taxable Value (₹)': 1 }]);
    expect(match2B(p, [{ id: 1, gstin: 'G1', number: 'PL-881', taxable: 100, tax: 18 }, { id: 2, gstin: 'G3', number: '1', taxable: 1, tax: 0 }]).map((r) => r.status)).toEqual(['Matched', 'Missing in books', 'Missing in 2B']);
  });
});
describe('exchange', () => {
  it('round-trips a share link', async () => { const d = doc({ party: { name: 'नमस्ते & Co' } }); const r = await decodeShare(await encodeShare(d, S)); expect(r.doc.party.name).toBe('नमस्ते & Co'); expect(r.settings.name).toBe('Me'); });
  it('builds UPI links', () => expect(upiUri({ number: 'A 1' }, { upi: 'a@b', name: 'X Y' }, 5)).toBe('upi://pay?pa=a%40b&pn=X%20Y&am=5.00&cu=INR&tn=A%201'));
  it('checks and builds e-invoices', () => {
    expect(einvoiceProblems(doc(), S).length).toBeGreaterThan(3);
    const p = { name: 'P', gstin: '27AAPFU0939F1ZV', state: '27', pin: '400001', address: 'A', city: 'M' };
    const d = doc({ party: p, taxMode: 'inter', disc: 10, items: [line({ hsn: '998391' })] }); const biz = { ...S, ...p, name: 'Me' };
    expect(einvoiceProblems(d, biz)).toEqual([]); const j = einvoiceJson(d, biz)[0];
    expect(j.ItemList[0]).toMatchObject({ TotAmt: 100, Discount: 10, AssAmt: 90, IgstAmt: 16.2 }); expect(j.ValDtls.TotInvVal).toBe(106.2);
  });
  it('defuses formulas in CSV', () => expect(toCsv([['A', 'a'], ['B', 'b']], [{ a: '=1+1', b: -5 }])).toBe("\ufeffA,B\r\n'=1+1,-5"));
  it('refuses foreign backups', () => { expect(() => readBackup('{}')).toThrow(/not a backup/); expect(() => readBackup('x')).toThrow(/JSON/); });
});
