export function download(data, name, type = 'application/octet-stream') {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** A leading = + - @ would run as a formula in Excel, so text cells get a quote in front. */
export const toCsv = (cols, rows) => {
  const cell = (v) => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return `\ufeff${[cols.map((c) => cell(c[0])), ...rows.map((r) => cols.map((c) => cell(typeof c[1] === 'function' ? c[1](r) : r[c[1]])))].map((r) => r.join(',')).join('\r\n')}`;
};
export async function readSheet(file) {
  const XLSX = await import('xlsx');
  const csv = /\.csv$/i.test(file.name);
  // Keep CSV cells as text: SheetJS would otherwise guess month-first dates.
  const wb = csv ? XLSX.read(await file.text(), { type: 'string', raw: true }) : XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const out = [];
  for (const n of wb.SheetNames) {
    const grid = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
    // Statements often start with an address block; the header is the first row naming a date or GSTIN.
    const h = Math.max(0, grid.findIndex((r) => r.filter((c) => c !== '').length >= 2 && r.some((c) => /date|gstin|name/i.test(String(c)))));
    const head = (grid[h] || []).map((c, i) => String(c).trim() || `col${i}`);
    for (const r of grid.slice(h + 1)) if (r.some((c) => c !== '')) out.push(Object.fromEntries(head.map((k, i) => [k, r[i] ?? ''])));
  }
  return out;
}
export const readAsDataUrl = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
/** Shrinks and re-encodes as PNG, so logos in any format embed in the PDF and stay small. */
export async function imageToPng(file, max = 600) {
  const img = new Image();
  img.src = await readAsDataUrl(file);
  await img.decode().catch(() => { throw new Error('That image could not be read.'); });
  const w = img.naturalWidth || 300; const h = img.naturalHeight || 150; const k = Math.min(1, max / Math.max(w, h));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
