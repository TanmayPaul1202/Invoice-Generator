import { db, DEFAULTS, log } from './db';
import { TYPES, blankItem, newDoc, uid } from './documents';
import { addDays, addMonths, today } from './dates';
import { calc, num } from './money';
import { gstinChecksum, gstMode } from './gst';

const gstin = (st, pan) => { const x = `${st}${pan}1Z`; return x + gstinChecksum(x); };
/** Fictional data for exploring the app. */
export async function loadSample() {
  const settings = { ...DEFAULTS, onboarded: true, sample: true, name: 'Banyan & Bolt Studio', email: 'accounts@example.com', phone: '9000000001', address: '14 Residency Road', city: 'Bengaluru', pin: '560025', state: '29', gstin: gstin('29', 'AABCB1234C'), pan: 'AABCB1234C', signatory: 'Studio Accounts', bankName: 'Example Bank', accountName: 'Banyan & Bolt Studio', accountNo: '000123456789', ifsc: 'EXMP0000123', upi: 'banyanbolt@example', terms: 'Payment due within 15 days of the invoice date.' };
  const P = (kind, name, state, city, pin, pan) => ({ id: uid(), kind, name, state, city, pin, address: '21 Market Street', country: 'India', email: 'billing@example.com', phone: '9000000002', gstin: pan ? gstin(state, pan) : '' });
  const clients = [P('client', 'Marigold Foods Pvt Ltd', '29', 'Mysuru', '570001', 'AAACM4321D'), P('client', 'Tidewater Exports', '27', 'Mumbai', '400001', 'AAACT8765E'), P('client', 'Kite & Co Architects', '29', 'Bengaluru', '560001', 'AAACK2468F'), P('client', 'Neelam Textiles', '24', 'Surat', '395003', 'AAACN1357G'), P('client', 'Asha Verma', '07', 'New Delhi', '110001', '')];
  const vendors = [P('vendor', 'Paperline Supplies', '29', 'Bengaluru', '560010', 'AAACP9753H'), P('vendor', 'CloudNest Hosting', '27', 'Pune', '411001', 'AAACC8642J')];
  const I = (name, rate, taxRate, hsn, unit, openingStock = '', cost = '') => ({ id: uid(), name, rate, taxRate, hsn, unit, cost, trackStock: openingStock !== '', openingStock, reorder: openingStock !== '' ? 15 : '', adjustments: [], desc: '' });
  const items = [I('Brand identity design', 48000, 18, '998391', 'project'), I('Website build', 85000, 18, '998314', 'project'), I('Monthly design retainer', 32000, 18, '998391', 'month'), I('Printed catalogue', 240, 12, '4901', 'pcs', 120, 150), I('Exhibition standee', 2800, 18, '9405', 'pcs', 26, 1700)];
  const docs = []; const T = today();
  const mk = (type, party, date, lines, extra = {}) => {
    const d = { ...newDoc(type, docs, settings), partyId: party.id, party: { ...party }, date, taxMode: gstMode(settings, party), state: 'issued', items: lines.map(([it, qty, rate]) => ({ ...blankItem(), itemId: it.id, name: it.name, hsn: it.hsn, unit: it.unit, qty, rate: rate ?? it.rate, taxRate: it.taxRate })), ...extra };
    d.due = TYPES[type].due ? addDays(date, 15) : '';
    if (d.pay) { const c = calc(d); const on = addDays(date, 11) > T ? T : addDays(date, 11); d.payments = [{ id: uid(), date: on, amount: Math.round(c.payable * d.pay * 100) / 100, mode: 'Bank transfer', ref: '' }]; delete d.pay; }
    docs.push(d); return d;
  };
  const at = (m, day) => { const base = addMonths(`${T.slice(0, 7)}-01`, -m); const x = addDays(base, day - 1); return x > T ? T : x; };
  mk('invoice', clients[0], at(5, 6), [[items[0], 1]], { pay: 1 });
  mk('invoice', clients[1], at(5, 19), [[items[3], 60]], { pay: 1 });
  mk('invoice', clients[2], at(4, 8), [[items[2], 1], [items[4], 3]], { pay: 1 });
  mk('invoice', clients[3], at(4, 20), [[items[1], 1]], { pay: 1 });
  mk('invoice', clients[2], at(3, 8), [[items[2], 1]], { pay: 1 });
  mk('invoice', clients[0], at(3, 15), [[items[3], 45], [items[4], 4]], { pay: 1 });
  mk('invoice', clients[2], at(2, 8), [[items[2], 1]], { pay: 1 });
  mk('invoice', clients[1], at(2, 12), [[items[1], 1]], { pay: 0.5 });
  mk('invoice', clients[4], at(1, 4), [[items[4], 2]], {});
  mk('invoice', clients[3], at(1, 18), [[items[0], 1]], { pay: 1 });
  mk('invoice', clients[2], at(0, 8), [[items[2], 1]], {});
  mk('invoice', clients[0], T, [[items[3], 20]], { state: 'draft' });
  mk('quotation', clients[3], T, [[items[1], 1], [items[0], 1]], {});
  mk('quotation', clients[4], at(1, 2), [[items[4], 6]], { state: 'accepted' });
  mk('purchaseorder', vendors[0], at(1, 6), [[items[3], 80, 150]], {});
  mk('bill', vendors[0], at(3, 4), [[items[3], 60, 150]], { pay: 1, number: 'PL/881' });
  mk('bill', vendors[0], at(1, 9), [[items[4], 5, 1700]], { number: 'PL/934' });
  const E = (m, day, category, vendor, amount, tax = 0) => ({ id: uid(), date: at(m, day), category, vendor, amount, tax, mode: 'Bank transfer', reference: '', notes: '' });
  const expenses = [E(4, 1, 'Rent', '', 22000), E(3, 1, 'Rent', '', 22000), E(2, 1, 'Rent', '', 22000), E(1, 1, 'Rent', '', 22000), E(0, 1, 'Rent', '', 22000), E(2, 11, 'Software', 'CloudNest Hosting', 6400, 1152), E(1, 11, 'Software', 'CloudNest Hosting', 6400, 1152), E(1, 21, 'Travel', '', 9350), E(0, 3, 'Office supplies', 'Paperline Supplies', 2150, 387)];
  const L = (title, company, stage, value, next) => ({ id: uid(), title, company, stage, value, next, email: '', phone: '', notes: [], createdAt: Date.now() });
  const leads = [L('Packaging refresh', 'Neelam Textiles', 'new', 65000, addDays(T, 2)), L('Office signage', 'Kite & Co Architects', 'contacted', 38000, addDays(T, -1)), L('Export catalogue', 'Tidewater Exports', 'proposal', 142000, addDays(T, 5)), L('Annual retainer', 'Marigold Foods Pvt Ltd', 'won', 384000, '')];
  await db.transaction('rw', [db.docs, db.parties, db.items, db.expenses, db.leads, db.settings], async () => {
    await db.docs.bulkPut(docs); await db.parties.bulkPut([...clients, ...vendors]); await db.items.bulkPut(items); await db.expenses.bulkPut(expenses); await db.leads.bulkPut(leads); await db.settings.put(settings);
  });
  await log('Loaded sample data', `${docs.length} documents`);
  return num(docs.length);
}
