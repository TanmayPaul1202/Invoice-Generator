export const CURRENCIES = {
  INR: ['₹', 'Indian Rupee'], USD: ['$', 'US Dollar'], EUR: ['€', 'Euro'], GBP: ['£', 'British Pound'], AED: ['AED ', 'UAE Dirham'],
  AUD: ['A$', 'Australian Dollar'], CAD: ['C$', 'Canadian Dollar'], SGD: ['S$', 'Singapore Dollar'], NZD: ['NZ$', 'New Zealand Dollar'],
  JPY: ['¥', 'Japanese Yen'], CNY: ['CN¥', 'Chinese Yuan'], HKD: ['HK$', 'Hong Kong Dollar'], CHF: ['CHF ', 'Swiss Franc'], SEK: ['SEK ', 'Swedish Krona'],
  NOK: ['NOK ', 'Norwegian Krone'], DKK: ['DKK ', 'Danish Krone'], ZAR: ['R ', 'South African Rand'], SAR: ['SAR ', 'Saudi Riyal'], QAR: ['QAR ', 'Qatari Riyal'],
  MYR: ['RM ', 'Malaysian Ringgit'], THB: ['THB ', 'Thai Baht'], IDR: ['Rp ', 'Indonesian Rupiah'], PHP: ['PHP ', 'Philippine Peso'], BDT: ['BDT ', 'Bangladeshi Taka'],
  LKR: ['LKR ', 'Sri Lankan Rupee'], NPR: ['NPR ', 'Nepalese Rupee'], PKR: ['PKR ', 'Pakistani Rupee'], BRL: ['R$', 'Brazilian Real'], MXN: ['MX$', 'Mexican Peso'], NGN: ['NGN ', 'Nigerian Naira'], KES: ['KES ', 'Kenyan Shilling'],
};
export const decimals = (cur) => (cur === 'JPY' ? 0 : 2);
export const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
/** Round half away from zero, nudged so 1.005 becomes 1.01 rather than 1.00. */
export const round = (n, d = 2) => { const f = 10 ** d; const r = Math.round(Math.abs(n) * f * (1 + 1e-12)) / f; return n < 0 && r ? -r : r; };
export const sum = (arr, fn = (x) => x) => round(arr.reduce((t, x) => t + num(fn(x)), 0), 4);

export function fmt(n, cur = 'INR', { symbol = true, compact = false } = {}) {
  const d = decimals(cur);
  const locale = cur === 'INR' ? 'en-IN' : 'en-US';
  const v = round(num(n), d);
  const body = compact && Math.abs(v) >= 1e5
    ? Math.abs(v).toLocaleString(locale, { notation: 'compact', maximumFractionDigits: 2 })
    : Math.abs(v).toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${v < 0 ? '-' : ''}${symbol ? CURRENCIES[cur]?.[0] ?? `${cur} ` : ''}${body}`;
}

/**
 * All document arithmetic lives here; the editor, PDF, reports and ledger read the result.
 * A document-level discount is spread over lines before tax, as GST requires.
 */
export function calc(doc) {
  const d = decimals(doc.currency);
  const r = (n) => round(n, d);
  const taxed = doc.taxMode !== 'none';
  const raw = (doc.items || []).map((it) => {
    const gross = r(num(it.qty) * num(it.rate));
    const disc = Math.min(Math.max(r(it.discType === 'flat' ? num(it.disc) : (gross * num(it.disc)) / 100), 0), Math.max(gross, 0));
    return { it, gross, disc, net: r(gross - disc) };
  });
  const net = r(raw.reduce((t, l) => t + l.net, 0));
  const docDisc = Math.min(Math.max(r(doc.discType === 'flat' ? num(doc.disc) : (net * num(doc.disc)) / 100), 0), Math.max(net, 0));
  let left = docDisc;
  let netLeft = net;
  const lines = raw.map((l) => {
    const share = netLeft ? r((left * l.net) / netLeft) : 0;
    left = r(left - share);
    netLeft = r(netLeft - l.net);
    return tax({ ...l, share, amount: r(l.net - share), rate: num(l.it.taxRate), hsn: l.it.hsn || '', name: l.it.name });
  });
  const charges = (doc.charges || []).filter((c) => num(c.amount)).map((c) => tax({ it: c, name: c.label || 'Charge', amount: r(num(c.amount)), rate: num(c.taxRate), hsn: c.hsn || '', charge: true }));

  function tax(l) {
    const rate = taxed ? l.rate : 0;
    const split = doc.taxMode === 'intra';
    let taxable = l.amount;
    let half = 0;
    let whole = 0;
    if (rate && doc.taxInclusive) {
      const t = l.amount - l.amount / (1 + rate / 100);
      if (split) { half = r(t / 2); taxable = r(l.amount - 2 * half); } else { whole = r(t); taxable = r(l.amount - whole); }
    } else if (rate) {
      if (split) half = r((taxable * rate) / 200); else whole = r((taxable * rate) / 100);
    }
    const taxAmt = split ? r(half * 2) : whole;
    return { ...l, rate, taxable, tax: taxAmt, cgst: half, sgst: half, igst: doc.taxMode === 'inter' ? whole : 0, total: r(taxable + taxAmt) };
  }

  const all = [...lines, ...charges];
  const S = (k, a = all) => r(a.reduce((t, l) => t + l[k], 0));
  const taxable = S('taxable');
  const taxTotal = S('tax');
  const exact = r(taxable + taxTotal);
  const total = doc.roundOff ? round(exact, 0) : exact;
  const tds = r((taxable * num(doc.tdsRate)) / 100);
  const byRate = Object.values(all.reduce((m, l) => {
    const k = l.rate;
    m[k] ??= { rate: k, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 };
    for (const f of ['taxable', 'cgst', 'sgst', 'igst', 'tax']) m[k][f] = r(m[k][f] + l[f]);
    return m;
  }, {})).sort((a, b) => a.rate - b.rate);
  const paid = r((doc.payments || []).reduce((t, p) => t + num(p.amount), 0));
  return {
    lines, charges, byRate, taxable, taxTotal, total, tds, paid,
    gross: r(raw.reduce((t, l) => t + l.gross, 0)), lineDiscount: r(raw.reduce((t, l) => t + l.disc, 0)), docDiscount: docDisc, net,
    cgst: S('cgst'), sgst: S('sgst'), igst: S('igst'), roundOff: r(total - exact), payable: r(total - tds),
  };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const under1000 = (n) => [n >= 100 && `${ONES[Math.floor(n / 100)]} Hundred`, n % 100 >= 20 ? [TENS[Math.floor((n % 100) / 10)], ONES[n % 10]].filter(Boolean).join('-') : ONES[n % 100]].filter(Boolean).join(' ');
export function intWords(n, indian) {
  if (!n) return 'Zero';
  if (indian) {
    const parts = [];
    const crore = Math.floor(n / 1e7);
    if (crore) parts.push(`${intWords(crore, true)} Crore`);
    const lakh = Math.floor((n % 1e7) / 1e5);
    if (lakh) parts.push(`${under1000(lakh)} Lakh`);
    const th = Math.floor((n % 1e5) / 1000);
    if (th) parts.push(`${under1000(th)} Thousand`);
    if (n % 1000) parts.push(under1000(n % 1000));
    return parts.join(' ');
  }
  const parts = [];
  for (const [v, name] of [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand'], [1, '']]) {
    const q = Math.floor(n / v) % 1000;
    if (q) parts.push(`${under1000(q)} ${name}`.trim());
  }
  return parts.join(' ');
}
const UNITS = { INR: ['Rupees', 'Paise'], USD: ['US Dollars', 'Cents'], EUR: ['Euros', 'Cents'], GBP: ['Pounds', 'Pence'], AED: ['Dirhams', 'Fils'], JPY: ['Yen', ''] };
export function amountInWords(n, cur = 'INR') {
  const v = round(Math.abs(num(n)), decimals(cur));
  const whole = Math.floor(v);
  const frac = Math.round((v - whole) * 100);
  const [major, minor] = UNITS[cur] || [CURRENCIES[cur]?.[1] || cur, 'Cents'];
  return `${major} ${intWords(whole, cur === 'INR')}${frac ? ` and ${under1000(frac)} ${minor}` : ''} Only`;
}
