export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const addDays = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };
/** Month arithmetic clamped to month end: 31 Jan + 1 month = 28/29 Feb. */
export const addMonths = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const showDate = (s) => (s ? utc(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
export const monthLabel = (ym) => utc(`${ym}-01`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });

/** Preset periods. The financial year starts in the month set in Settings (April in India). */
export function periodRange(key, fyStart = 4, now = today()) {
  const [y, m] = now.split('-').map(Number);
  const month = (yy, mm) => [`${yy}-${String(mm).padStart(2, '0')}-01`, addDays(addMonths(`${yy}-${String(mm).padStart(2, '0')}-01`, 1), -1)];
  const fy = m >= fyStart ? y : y - 1;
  const fyFrom = `${fy}-${String(fyStart).padStart(2, '0')}-01`;
  switch (key) {
    case 'this-month': return month(y, m);
    case 'last-month': { const p = addMonths(`${now.slice(0, 7)}-01`, -1).split('-').map(Number); return month(p[0], p[1]); }
    case 'this-quarter': { const off = Math.floor(((m - fyStart + 12) % 12) / 3) * 3; const f = addMonths(fyFrom, off); return [f, addDays(addMonths(f, 3), -1)]; }
    case 'this-fy': return [fyFrom, addDays(addMonths(fyFrom, 12), -1)];
    case 'last-fy': { const f = addMonths(fyFrom, -12); return [f, addDays(fyFrom, -1)]; }
    default: return ['0000-01-01', '9999-12-31'];
  }
}
