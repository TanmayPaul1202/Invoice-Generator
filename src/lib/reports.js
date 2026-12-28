import { calc, num, round, sum } from './money';
import { TYPES, balanceOf, isLive } from './documents';
import { daysBetween, today } from './dates';

const inRange = (d, [a, b]) => d >= a && d <= b;
const fx = (d) => num(d.fx) || 1;
export const liveDocs = (docs, side, range) => docs.filter((d) => TYPES[d.type].flow && TYPES[d.type].side === side && isLive(d) && (!range || inRange(d.date, range)));

/**
 * Double-entry journal in the base currency, derived from documents, payments and expenses.
 * Every entry balances, so the trial balance does too.
 */
export function journal({ docs, expenses }) {
  const out = [];
  const post = (date, ref, memo, pairs) => {
    const lines = pairs.map(([account, amt]) => ({ account, amt: round(amt) })).filter((l) => l.amt);
    const diff = round(lines.reduce((t, l) => t + l.amt, 0));
    if (diff) { const x = lines.find((l) => l.account === 'Rounding'); if (x) x.amt = round(x.amt - diff); else lines.push({ account: 'Rounding', amt: -diff }); }
    if (lines.length) out.push({ date, ref, memo, lines: lines.filter((l) => l.amt).map((l) => ({ account: l.account, dr: Math.max(l.amt, 0), cr: Math.max(-l.amt, 0) })) });
  };
  for (const d of docs) {
    const t = TYPES[d.type];
    if (!t.flow || !isLive(d)) continue;
    const c = calc(d);
    const k = fx(d) * t.flow;
    const who = d.party?.name || '';
    if (t.side === 'sale') {
      post(d.date, d.number, `${t.name} · ${who}`, [['Accounts receivable', c.payable * k], ['TDS receivable', c.tds * k], [t.flow > 0 ? 'Sales' : 'Sales returns', -c.taxable * k], ['Output tax', -c.taxTotal * k], ['Rounding', -c.roundOff * k]]);
    } else {
      post(d.date, d.number, `${t.name} · ${who}`, [[t.flow > 0 ? 'Purchases' : 'Purchase returns', c.taxable * k], ['Input tax', c.taxTotal * k], ['Rounding', c.roundOff * k], ['TDS payable', -c.tds * k], ['Accounts payable', -c.payable * k]]);
    }
    for (const p of d.payments || []) {
      const amt = num(p.amount) * k * (t.side === 'sale' ? 1 : -1);
      post(p.date, d.number, `Payment · ${who}`, [[p.mode === 'Cash' ? 'Cash' : 'Bank', amt], [t.side === 'sale' ? 'Accounts receivable' : 'Accounts payable', -amt]]);
    }
  }
  for (const e of expenses) post(e.date, e.reference || 'Expense', `${e.category}${e.vendor ? ` · ${e.vendor}` : ''}`, [[`Expense: ${e.category}`, num(e.amount)], ['Input tax', num(e.tax)], [e.mode === 'Cash' ? 'Cash' : 'Bank', -(num(e.amount) + num(e.tax))]]);
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
export function trialBalance(entries) {
  const m = {};
  for (const e of entries) for (const l of e.lines) m[l.account] = round((m[l.account] || 0) + l.dr - l.cr);
  return Object.entries(m).filter(([, v]) => v).map(([account, v]) => ({ account, dr: Math.max(v, 0), cr: Math.max(-v, 0) })).sort((a, b) => a.account.localeCompare(b.account));
}
export function profitLoss(data, range) {
  const m = {};
  for (const e of journal(data)) if (inRange(e.date, range)) for (const l of e.lines) m[l.account] = round((m[l.account] || 0) + l.dr - l.cr);
  const g = (k) => m[k] || 0;
  const expenses = Object.entries(m).filter(([k]) => k.startsWith('Expense: ')).map(([k, v]) => ({ name: k.slice(9), amount: v })).sort((a, b) => b.amount - a.amount);
  const sales = round(-g('Sales'));
  const returns = g('Sales returns');
  const purchases = round(g('Purchases') + g('Purchase returns'));
  const rounding = round(-g('Rounding'));
  const income = round(sales - returns);
  const gross = round(income - purchases);
  const spent = sum(expenses, (e) => e.amount);
  return { sales, returns, income, purchases, gross, expenses, spent, rounding, net: round(gross - spent + rounding) };
}
export function ageing(docs, side, now = today()) {
  const type = side === 'sale' ? 'invoice' : 'bill';
  const m = {};
  for (const d of docs.filter((x) => x.type === type)) {
    const bal = round(balanceOf(d, docs) * fx(d));
    if (!bal) continue;
    const late = d.due ? daysBetween(d.due, now) : 0;
    const b = late <= 0 ? 'current' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'older';
    const key = d.partyId || d.party.name;
    m[key] ??= { name: d.party.name, current: 0, d30: 0, d60: 0, d90: 0, older: 0, total: 0 };
    m[key][b] = round(m[key][b] + bal);
    m[key].total = round(m[key].total + bal);
  }
  return Object.values(m).sort((a, b) => b.total - a.total);
}
export function byParty(docs, side, range) {
  const m = {};
  for (const d of liveDocs(docs, side, range)) {
    const c = calc(d); const k = fx(d) * TYPES[d.type].flow; const key = d.partyId || d.party.name;
    m[key] ??= { name: d.party.name, count: 0, taxable: 0, tax: 0, total: 0 };
    m[key].count += 1;
    m[key].taxable = round(m[key].taxable + c.taxable * k); m[key].tax = round(m[key].tax + c.taxTotal * k); m[key].total = round(m[key].total + c.total * k);
  }
  return Object.values(m).sort((a, b) => b.total - a.total);
}
export function byItem(docs, side, range) {
  const m = {};
  for (const d of liveDocs(docs, side, range)) {
    const k = TYPES[d.type].flow;
    for (const l of calc(d).lines) {
      if (!l.name) continue;
      m[l.name] ??= { name: l.name, hsn: l.hsn, qty: 0, taxable: 0 };
      m[l.name].qty = round(m[l.name].qty + num(l.it.qty) * k, 4); m[l.name].taxable = round(m[l.name].taxable + l.taxable * fx(d) * k);
    }
  }
  return Object.values(m).sort((a, b) => b.taxable - a.taxable);
}
const add = (o, l, k) => { for (const f of ['taxable', 'cgst', 'sgst', 'igst', 'tax']) o[f] = round((o[f] || 0) + l[f] * k); return o; };
export function gstReport({ docs, expenses }, range) {
  const b2b = []; const b2c = {}; const cdnr = []; const hsn = {}; const rates = {};
  const out = {}; const inp = {};
  for (const d of liveDocs(docs, 'sale', range)) {
    const c = calc(d); const k = fx(d); const s = k * TYPES[d.type].flow;
    for (const r of c.byRate) {
      const row = add({ number: d.number, date: d.date, party: d.party.name, gstin: d.party.gstin || '', pos: d.party.state || '', rate: r.rate, total: round(c.total * k) }, r, k);
      if (d.type === 'creditnote') { if (d.party.gstin) cdnr.push(row); else add(b2c[`${row.pos}|${r.rate}`] ??= { pos: row.pos, rate: r.rate }, r, -k); }
      else if (d.party.gstin) b2b.push(row);
      else add(b2c[`${row.pos}|${r.rate}`] ??= { pos: row.pos, rate: r.rate }, r, k);
      add(rates[r.rate] ??= { rate: r.rate }, r, s);
      add(out, r, s);
    }
    for (const l of [...c.lines, ...c.charges]) if (l.taxable) { const h = hsn[`${l.hsn}|${l.rate}`] ??= { hsn: l.hsn || '(missing)', rate: l.rate, qty: 0 }; h.qty = round(h.qty + (l.charge ? 0 : num(l.it.qty)) * TYPES[d.type].flow, 4); add(h, l, s); }
  }
  for (const d of liveDocs(docs, 'purchase', range)) for (const r of calc(d).byRate) add(inp, r, fx(d) * TYPES[d.type].flow);
  const expenseTax = sum(expenses.filter((e) => inRange(e.date, range)), (e) => e.tax);
  return { b2b, b2c: Object.values(b2c), cdnr, hsn: Object.values(hsn), rates: Object.values(rates).sort((a, b) => a.rate - b.rate), out, inp, expenseTax, net: round((out.tax || 0) - (inp.tax || 0) - expenseTax) };
}
export function partyLedger(party, docs) {
  const rows = [];
  for (const d of docs.filter((x) => x.partyId === party.id && TYPES[x.type].flow && isLive(x))) {
    const c = calc(d); const k = fx(d); const sign = TYPES[d.type].flow;
    rows.push({ date: d.date, ref: d.number, docId: d.id, memo: TYPES[d.type].name, amt: round((sign > 0 ? c.payable : c.total) * k * sign) });
    for (const p of d.payments || []) rows.push({ date: p.date, ref: d.number, docId: d.id, memo: `Payment · ${p.mode}`, amt: round(-num(p.amount) * k * sign) });
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amt - a.amt));
  let bal = 0;
  for (const r of rows) { bal = round(bal + r.amt); r.balance = bal; }
  return { rows, balance: bal };
}
/** Payments still outstanding per currency would mislead when added raw, so everything is in base currency. */
export function monthly({ docs }, months) {
  return months.map((ym) => ({
    ym,
    invoiced: round(liveDocs(docs, 'sale').filter((d) => d.date.startsWith(ym)).reduce((t, d) => t + calc(d).total * fx(d) * TYPES[d.type].flow, 0)),
    received: round(docs.filter((d) => d.type === 'invoice' && isLive(d)).reduce((t, d) => t + (d.payments || []).filter((p) => p.date.startsWith(ym)).reduce((s, p) => s + num(p.amount), 0) * fx(d), 0)),
  }));
}
