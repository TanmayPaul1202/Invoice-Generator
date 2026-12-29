export const STATES = { '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 26: 'Dadra & Nagar Haveli and Daman & Diu', 27: 'Maharashtra', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman & Nicobar Islands', 36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh', 97: 'Other Territory' };
export const STATE_LIST = Object.entries(STATES).sort((a, b) => a[1].localeCompare(b[1]));
export const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28, 40];
const CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function gstinChecksum(first14) {
  let t = 0;
  for (let i = 0; i < 14; i++) { const p = CH.indexOf(first14[i]) * (i % 2 ? 2 : 1); t += Math.floor(p / 36) + (p % 36); }
  return CH[(36 - (t % 36)) % 36];
}
/** Returns '' when valid, otherwise what is wrong. Checks format and check digit, not registration. */
export function gstinError(v) {
  const g = (v || '').trim().toUpperCase();
  if (!g) return '';
  if (g.length !== 15) return `GSTIN has 15 characters; this has ${g.length}`;
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g)) return 'That is not a valid GSTIN format';
  if (!STATES[g.slice(0, 2)]) return `Unknown state code ${g.slice(0, 2)}`;
  if (gstinChecksum(g) !== g[14]) return 'Check digit does not match. Look for a typo';
  return '';
}
/** Tax treatment from the two states; anything outside India or without states keeps a single tax line. */
export function gstMode(business, party) {
  if (business.country !== 'India') return 'single';
  if (party?.country && party.country !== 'India') return 'none';
  if (!business.state || !party?.state) return 'intra';
  return business.state === party.state ? 'intra' : 'inter';
}
