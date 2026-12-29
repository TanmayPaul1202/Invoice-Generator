import { num } from './money';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** cols: [label, key or fn, isNumber] */
export async function tablePdf(title, sub, cols, rows) {
  const { htmlToPdf } = await import('../pdf/convert'); const val = (c, r) => { const v = typeof c[1] === 'function' ? c[1](r) : r[c[1]]; return c[2] && v !== '' ? num(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v; };
  return htmlToPdf(`<h2>${esc(title)}</h2><p>${esc(sub)}</p><table><tr>${cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(val(c, r))}</td>`).join('')}</tr>`).join('')}</table>`, { landscape: cols.length > 7 });
}
