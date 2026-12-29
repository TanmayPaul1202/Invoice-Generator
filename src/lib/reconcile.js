import { num, round } from './money';
import { daysBetween } from './dates';

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const find = (row, names) => { const keys = Object.keys(row); for (const n of names) { const k = keys.find((x) => norm(x).includes(norm(n))); if (k !== undefined && row[k] !== '') return row[k]; } return ''; };
/** Accepts ISO, dd/mm/yyyy, dd-Mon-yy and Date objects. Day-first, as Indian bank statements are. */
export function parseDate(v) {
  if (v instanceof Date && !Number.isNaN(+v)) return new Date(+v + 12 * 36e5 - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/. ]([A-Za-z]{3,9}|\d{1,2})[-/. ](\d{2,4})/);
  if (!m) return '';
  const mon = /^\d/.test(m[2]) ? Number(m[2]) : ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
  if (mon < 1 || mon > 12) return '';
  return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${String(mon).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
export function readBankRows(rows) {
  return rows.map((r, i) => {
    const credit = num(find(r, ['credit', 'deposit', 'paid in']));
    const debit = num(find(r, ['debit', 'withdraw', 'paid out']));
    const amt = credit || debit ? credit - Math.abs(debit) : num(find(r, ['amount']));
    return { id: i, date: parseDate(find(r, ['date'])), text: String(find(r, ['description', 'narration', 'particular', 'details', 'remark'])), amount: round(amt) };
  }).filter((r) => r.date && r.amount);
}
/** Each book entry is used once. Exact amount within the window, nearest date first, reference in the narration breaks ties. */
export function matchBank(bank, book, windowDays = 5) {
  const pairs = [];
  for (const b of bank) for (const k of book) {
    const gap = Math.abs(daysBetween(b.date, k.date));
    if (Math.abs(b.amount - k.amount) < 0.005 && gap <= windowDays) pairs.push({ b, k, score: gap - (k.ref && norm(b.text).includes(norm(k.ref)) ? 100 : 0) });
  }
  pairs.sort((x, y) => x.score - y.score);
  const ub = new Map(); const uk = new Set();
  for (const p of pairs) if (!ub.has(p.b.id) && !uk.has(p.k.id)) { ub.set(p.b.id, p.k); uk.add(p.k.id); }
  return { matched: bank.filter((b) => ub.has(b.id)).map((b) => ({ ...b, book: ub.get(b.id) })), onlyBank: bank.filter((b) => !ub.has(b.id)), onlyBook: book.filter((k) => !uk.has(k.id)) };
}
export function read2B(rows) {
  return rows.map((r, i) => {
    const parts = ['integrated tax', 'central tax', 'state/ut tax'].map((n) => num(find(r, [n])));
    const alt = [num(find(r, ['igst'])), num(find(r, ['cgst'])), num(find(r, ['sgst']))];
    return { id: i, gstin: String(find(r, ['gstin'])).trim().toUpperCase(), party: String(find(r, ['trade', 'legal', 'supplier name', 'party'])), number: String(find(r, ['invoice number', 'invoice no', 'document number', 'note number'])), date: parseDate(find(r, ['invoice date', 'document date', 'date'])), taxable: num(find(r, ['taxable'])), tax: round((parts.some(Boolean) ? parts : alt).reduce((a, b) => a + b, 0)) };
  }).filter((r) => r.gstin && r.number);
}
const invNo = (s) => norm(s).replace(/0+(?=\d)/g, '');
export function match2B(portal, bills, tolerance = 1) {
  const used = new Set();
  const rows = portal.map((p) => {
    const b = bills.find((x) => !used.has(x.id) && x.gstin === p.gstin && invNo(x.number) === invNo(p.number));
    if (!b) return { ...p, status: 'Missing in books' };
    used.add(b.id);
    const diff = round(b.tax - p.tax);
    return { ...p, book: b, diff, status: Math.abs(diff) <= tolerance && Math.abs(b.taxable - p.taxable) <= tolerance ? 'Matched' : 'Amount differs' };
  });
  return [...rows, ...bills.filter((b) => !used.has(b.id)).map((b) => ({ ...b, id: `b${b.id}`, book: b, status: 'Missing in 2B' }))];
}
