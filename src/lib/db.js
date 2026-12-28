import Dexie from 'dexie';
import { deriveDoc, nextNumber, uid } from './documents';
import { addDays, addMonths, daysBetween, today } from './dates';

export const TABLES = ['docs', 'parties', 'items', 'expenses', 'leads', 'recurring', 'settings', 'log'];
export const db = new Dexie('invoice-generator');
db.version(1).stores({ docs: 'id,type,date,partyId', parties: 'id,kind,name', items: 'id,name', expenses: 'id,date', leads: 'id,stage', recurring: 'id,next', settings: 'id', log: '++id,at' });

// Earlier builds saved their own default colour and theme; carry only a colour the user chose. Issued documents keep their look.
const OLD = ['#733dd9', '#0f7a6c'];
const recolour = (x) => { if (x && OLD.includes(x.accent)) x.accent = '#12355f'; };
db.version(2).stores({}).upgrade(async (tx) => {
  await tx.table('settings').toCollection().modify((s) => { recolour(s); s.theme = 'light'; });
  await tx.table('docs').toCollection().modify((d) => { if (d.state === 'draft') recolour(d); });
  await tx.table('recurring').toCollection().modify((r) => recolour(r.doc));
});

export const DEFAULTS = {
  id: 'main', name: '', email: '', phone: '', address: '', city: '', pin: '', state: '', country: 'India', gstin: '', pan: '', website: '', logo: '', signature: '', signatory: '',
  currency: 'INR', fyStart: 4, dueDays: 15, defaultTax: 18, roundOff: true, notes: 'Thank you for your business.', terms: '', template: 'studio', accent: '#12355f', numbering: {},
  bankName: '', accountName: '', accountNo: '', ifsc: '', swift: '', upi: '', payLink: '', theme: 'light', onboarded: false,
};
export const log = (action, detail) => db.log.add({ at: Date.now(), action, detail });
export async function save(table, row, action) {
  await db[table].put({ ...row, updatedAt: Date.now() });
  if (action) await log(action, row.number || row.name || row.title || row.category || '');
}
export async function remove(table, row, label) {
  await db[table].delete(row.id);
  await log(`Deleted ${label}`, row.number || row.name || row.title || row.category || '');
}
export const saveSettings = async (patch) => db.transaction('rw', db.settings, async () => { const cur = (await db.settings.get('main')) || DEFAULTS; await db.settings.put({ ...DEFAULTS, ...cur, ...patch }); });

export const FREQ = { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', halfyearly: 'Half-yearly', yearly: 'Yearly' };
/** nth run counted from the start date, so a schedule on the 31st returns to the 31st after February. */
export function runDate(start, freq, n) {
  if (freq === 'weekly') return addDays(start, 7 * n);
  return addMonths(start, n * { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 }[freq]);
}
/** Creates every invoice that has fallen due. Runs in one transaction, so two open tabs cannot both create it. */
export async function runRecurring(now = today()) {
  return db.transaction('rw', db.recurring, db.docs, db.settings, db.log, async () => {
    const due = (await db.recurring.toArray()).filter((r) => r.active && r.next <= now);
    if (!due.length) return 0;
    const settings = { ...DEFAULTS, ...(await db.settings.get('main')) };
    const docs = await db.docs.toArray();
    let made = 0;
    for (const r of due) {
      let { count, next } = r;
      for (let guard = 0; next <= now && (!r.end || next <= r.end) && guard < 120; guard++) {
        const gap = r.doc.due ? daysBetween(r.doc.date, r.doc.due) : settings.dueDays;
        const d = { ...deriveDoc(r.doc, 'invoice', docs, settings), id: uid(), number: nextNumber('invoice', docs, settings), date: next, due: addDays(next, gap), state: r.autoIssue ? 'issued' : 'draft', recurringId: r.id, reference: r.doc.reference || '', payments: [] };
        delete d.sourceId;
        docs.push(d);
        await db.docs.put(d);
        made += 1;
        count += 1;
        next = runDate(r.start, r.freq, count);
      }
      await db.recurring.put({ ...r, count, next, active: !(r.end && next > r.end) });
    }
    if (made) await db.log.add({ at: Date.now(), action: 'Recurring invoices created', detail: String(made) });
    return made;
  });
}
export async function exportBackup() {
  const out = { app: 'invoice-generator', version: 1, exportedAt: new Date().toISOString() };
  for (const t of TABLES) out[t] = await db[t].toArray();
  return JSON.stringify(out);
}
export function readBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
  if (b?.app !== 'invoice-generator' || !Array.isArray(b.docs)) throw new Error('That file is not a backup from this app.');
  return b;
}
export const restoreBackup = (b) => db.transaction('rw', TABLES.map((t) => db[t]), async () => {
  for (const t of TABLES) { await db[t].clear(); if (Array.isArray(b[t])) await db[t].bulkPut(b[t]); }
});
