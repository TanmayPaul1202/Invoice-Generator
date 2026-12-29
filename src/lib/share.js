import { calc, fmt } from './money';
import { TYPES, balanceOf } from './documents';
import { showDate } from './dates';

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const BIZ = ['name', 'email', 'phone', 'address', 'city', 'pin', 'state', 'country', 'gstin', 'pan', 'website', 'signatory', 'currency', 'bankName', 'accountName', 'accountNo', 'ifsc', 'swift', 'upi', 'payLink'];

/** The whole document travels inside the link (after the #), so nothing is uploaded. Images are left out to keep it short. */
export async function encodeShare(doc, settings) {
  const { payments, createdAt, updatedAt, partyId, sourceId, ...d } = doc;
  const data = { d: { ...d, payments: (payments || []).map(({ amount, date }) => ({ amount, date })) }, b: Object.fromEntries(BIZ.map((k) => [k, settings[k]])) };
  return b64(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
}
export async function decodeShare(s) {
  const { d, b } = JSON.parse(new TextDecoder().decode(await pipe(unb64(s), new DecompressionStream('deflate-raw'))));
  if (!TYPES[d?.type] || !Array.isArray(d.items)) throw new Error('bad link');
  return { doc: d, settings: b };
}
export const shareUrl = async (doc, settings) => `${location.href.split('#')[0]}#/view/${await encodeShare(doc, settings)}`;

export function messageFor(doc, docs, settings, kind = 'send', link = '') {
  const c = calc(doc); const t = TYPES[doc.type]; const bal = balanceOf(doc, docs);
  const lines = kind === 'remind'
    ? [`Hi ${doc.party.name},`, '', `This is a reminder that ${fmt(bal, doc.currency)} is pending on ${t.name.toLowerCase()} ${doc.number}${doc.due ? `, due ${showDate(doc.due)}` : ''}.`]
    : [`Hi ${doc.party.name},`, '', `Here is ${t.name.toLowerCase()} ${doc.number} dated ${showDate(doc.date)} for ${fmt(c.total, doc.currency)}.${doc.type === 'invoice' && doc.due ? ` Payment is due by ${showDate(doc.due)}.` : ''}`];
  if (doc.type === 'invoice' && settings.upi && doc.currency === 'INR') lines.push(`UPI: ${settings.upi}`);
  if (doc.type === 'invoice' && settings.payLink) lines.push(`Pay online: ${settings.payLink}`);
  if (link) lines.push(`View: ${link}`);
  lines.push('', 'Thank you,', settings.name || '');
  return { subject: `${kind === 'remind' ? 'Payment reminder: ' : ''}${t.name} ${doc.number}${settings.name ? ` from ${settings.name}` : ''}`, body: lines.join('\n') };
}
export const waLink = (phone, text, country) => { let p = String(phone || '').replace(/\D/g, ''); if (p.length === 10 && country === 'India') p = `91${p}`; return `https://wa.me/${p}?text=${encodeURIComponent(text)}`; };
export const mailLink = (email, { subject, body }) => `mailto:${encodeURIComponent(email || '').replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
export const upiUri = (doc, settings, amount) => `upi://pay?${new URLSearchParams({ pa: settings.upi, pn: settings.name || '', am: amount.toFixed(2), cu: 'INR', tn: doc.number }).toString().replace(/\+/g, '%20')}`;
