import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream, degrees } from '@cantoo/pdf-lib';
import { canvasBytes, embedImage, hex, imageCanvas, loadPdf, makeTyper, openPdf, pageFrame, renderPage } from './core';

const save = (d) => d.save({ useObjectStreams: true });
export async function pick(bytes, order) {
  const src = await loadPdf(bytes); const out = await PDFDocument.create();
  const pages = await out.copyPages(src, order.map((o) => o.index));
  pages.forEach((p, i) => { if (order[i].turn) p.setRotation(degrees((((p.getRotation().angle + order[i].turn) % 360) + 360) % 360)); out.addPage(p); });
  return save(out);
}
export async function merge(list, tick = () => {}) {
  const out = await PDFDocument.create();
  for (const [i, f] of list.entries()) { const src = await loadPdf(f.bytes).catch((e) => { throw new Error(`${f.name}: ${e.message}`); }); for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p); tick((i + 1) / list.length); }
  return save(out);
}
/** "1-3, 7, 9-" → groups of zero-based indexes. */
export function parseRanges(text, total) {
  const groups = String(text).split(/[,;]/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = s.match(/^(\d+)?\s*(-|–)?\s*(\d+)?$/);
    if (!m || (!m[1] && !m[3])) throw new Error(`“${s}” is not a page range. Try 1-3, 5.`);
    const a = Number(m[1] || 1); const b = m[2] ? Number(m[3] || total) : a;
    if (a < 1 || b > total || a > b) throw new Error(`“${s}” is outside this PDF, which has ${total} page${total === 1 ? '' : 's'}.`);
    return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
  });
  if (!groups.length) throw new Error('Enter at least one page range.');
  return groups;
}
export async function protect(bytes, { password, printing, copying, editing }) {
  const d = await loadPdf(bytes);
  const owner = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
  d.encrypt({ userPassword: password, ownerPassword: owner, permissions: { printing: printing ? 'highResolution' : false, copying: !!copying, modifying: !!editing, annotating: !!editing, fillingForms: !!editing, documentAssembly: !!editing, contentAccessibility: true } });
  return d.save({ useObjectStreams: false });
}
export async function unlock(bytes, password) { return pickAll(await loadPdf(bytes, { password: password || '' })); }
async function pickAll(src) { const out = await PDFDocument.create(); for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p); return save(out); }

export async function pageNumbers(bytes, { position, format, start, from, size }) {
  const d = await loadPdf(bytes); const t = await makeTyper(d); const pages = d.getPages(); const first = Math.max(1, Number(from) || 1) - 1; const n0 = Number(start) || 1;
  const last = n0 + pages.length - first - 1;
  for (let i = first; i < pages.length; i++) {
    const f = pageFrame(pages[i]); const n = n0 + i - first; const s = { n: `${n}`, 'n / total': `${n} / ${last}`, 'Page n': `Page ${n}`, 'Page n of total': `Page ${n} of ${last}` }[format] || `${n}`;
    const w = t.width(s, size); const [v, h] = position.split(' '); const x = h === 'left' ? 32 : h === 'right' ? f.W - 32 - w : (f.W - w) / 2; const y = v === 'top' ? 24 + size : f.H - 24; const at = f.at(x, y);
    await t.draw(pages[i], s, at.x, at.y, { size, rotate: f.R });
  }
  return save(d);
}
export async function watermark(bytes, { text, image, opacity, angle, size, color, tile }) {
  const d = await loadPdf(bytes); const t = await makeTyper(d); const img = image ? await embedImage(d, image) : null;
  for (const page of d.getPages()) {
    const f = pageFrame(page); const k = Math.min(f.W, f.H) / 595; const sz = size * k;
    const w = img ? sz * 4 : t.width(text, sz, true); const h = img ? (w * img.height) / img.width : sz * 0.72; const a = (angle * Math.PI) / 180;
    const spots = []; if (tile) { const sx = Math.max(w * 0.95 + 50 * k, 90 * k); const sy = Math.max(h * 2 + 110 * k, 90 * k); for (let y = sy / 2, r = 0; y < f.H + sy / 2; y += sy, r++) for (let x = (r % 2) * (sx / 2); x < f.W + sx; x += sx) spots.push([x, y]); } else spots.push([f.W / 2, f.H / 2]);
    for (const [cx, cy] of spots) {
      const dx = cx - (Math.cos(a) * w) / 2 + (Math.sin(a) * h) / 2; const dy = cy + (Math.sin(a) * w) / 2 + (Math.cos(a) * h) / 2; const at = f.at(dx, dy);
      if (img) page.drawImage(img, { ...at, width: w, height: h, rotate: degrees(f.R + angle), opacity }); else await t.draw(page, text, at.x, at.y, { size: sz, bold: true, color, rotate: f.R + angle, opacity });
    }
  }
  return save(d);
}
/** marks use display points measured from the top-left of the page as seen. */
export async function applyMarks(bytes, marks) {
  const d = await loadPdf(bytes); const t = await makeTyper(d); const pages = d.getPages();
  for (const m of marks) {
    const page = pages[m.page]; const f = pageFrame(page); const rot = degrees(f.R);
    if (m.type === 'text') { let y = m.y; for (const l of t.wrap(m.text, m.size, Math.max(m.w, 20), m.bold)) { const at = f.at(m.x, y + m.size * 0.95); await t.draw(page, l, at.x, at.y, { size: m.size, bold: m.bold, color: m.color, rotate: f.R }); y += m.size * 1.3; } }
    else if (m.type === 'image') { const img = await embedImage(d, m.src); page.drawImage(img, { ...f.at(m.x, m.y + m.h), width: m.w, height: m.h, rotate: rot }); }
    else if (m.type === 'draw') { for (let i = 1; i < m.points.length; i++) page.drawLine({ start: f.at(...m.points[i - 1]), end: f.at(...m.points[i]), thickness: m.size, color: hex(m.color), lineCap: 1 }); }
    else { const o = { ...f.at(m.x, m.y + m.h), width: m.w, height: m.h, rotate: rot }; if (m.type === 'box') page.drawRectangle({ ...o, borderColor: hex(m.color), borderWidth: 1.5 }); else page.drawRectangle({ ...o, color: hex(m.type === 'whiteout' ? '#ffffff' : m.color), opacity: m.type === 'highlight' ? 0.35 : 1, blendMode: m.type === 'highlight' ? 'Multiply' : undefined }); }
  }
  return save(d);
}
/** Pages with redactions become images, so the text underneath is gone rather than covered. */
export async function redact(bytes, marks, tick = () => {}) {
  const src = await loadPdf(bytes); const view = await openPdf(bytes); const out = await PDFDocument.create(); const total = src.getPageCount();
  for (let i = 0; i < total; i++) {
    const mine = marks.filter((m) => m.page === i);
    if (!mine.length) { const [p] = await out.copyPages(src, [i]); out.addPage(p); } else {
      const { canvas, width, height } = await renderPage(view, i + 1, 2.5); const g = canvas.getContext('2d'); const k = canvas.width / width; g.fillStyle = '#000';
      for (const m of mine) g.fillRect(Math.floor(m.x * k), Math.floor(m.y * k), Math.ceil(m.w * k) + 1, Math.ceil(m.h * k) + 1);
      const img = await out.embedJpg(await canvasBytes(canvas, 'image/jpeg', 0.9)); out.addPage([width, height]).drawImage(img, { x: 0, y: 0, width, height });
    }
    tick((i + 1) / total);
  }
  view.loadingTask.destroy(); return save(out);
}
export async function crop(bytes, m, all) {
  const d = await loadPdf(bytes); const ps = d.getPages(); const ref = pageFrame(ps[m.page]);
  ps.forEach((p, i) => {
    if (!all && i !== m.page) return; const f = pageFrame(p); const kx = f.W / ref.W; const ky = f.H / ref.H;
    const a = f.at(m.x * kx, m.y * ky); const b = f.at((m.x + m.w) * kx, (m.y + m.h) * ky);
    p.setCropBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  });
  return save(d);
}

const N = (s) => PDFName.of(s);
/** Re-encodes images inside the file; text and vectors stay as they are. Never returns something larger than the input. */
export async function compress(bytes, level, tick = () => {}) {
  const d = await loadPdf(bytes); const cfg = { light: null, balanced: { max: 1600, q: 0.72 }, strong: { max: 1000, q: 0.5 } }[level]; let changed = 0;
  if (cfg) {
    const objs = d.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(N('Subtype')) === N('Image'));
    const masks = new Set(objs.flatMap(([, o]) => ['SMask', 'Mask'].map((k) => o.dict.get(N(k))).filter(Boolean).map(String)));
    for (const [i, [ref, o]] of objs.entries()) {
      tick((i + 1) / objs.length);
      if (masks.has(String(ref)) || o.dict.has(N('Decode')) || o.dict.lookup(N('ImageMask'))?.toString() === 'true' || o.dict.lookup(N('Mask')) instanceof PDFArray) continue;
      try { const c = await imageOf(d, o); if (!c) continue; const k = Math.min(1, cfg.max / Math.max(c.width, c.height)); const s = document.createElement('canvas'); s.width = Math.max(1, Math.round(c.width * k)); s.height = Math.max(1, Math.round(c.height * k)); const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height);
        const jpg = await canvasBytes(s, 'image/jpeg', cfg.q); if (jpg.length >= o.contents.length * 0.95) continue;
        const dict = PDFDict.fromMapWithContext(new Map(o.dict.entries()), d.context); for (const x of ['DecodeParms', 'Length']) dict.delete(N(x));
        dict.set(N('Filter'), N('DCTDecode')); dict.set(N('ColorSpace'), N('DeviceRGB')); dict.set(N('BitsPerComponent'), PDFNumber.of(8)); dict.set(N('Width'), PDFNumber.of(s.width)); dict.set(N('Height'), PDFNumber.of(s.height));
        d.context.assign(ref, PDFRawStream.of(dict, jpg)); changed++;
      } catch { /* leave an image we cannot decode untouched */ }
    }
  }
  const out = await save(d); return out.length < bytes.length ? { bytes: out, changed } : { bytes, changed: 0 };
}
async function imageOf(d, o) {
  const f = o.dict.lookup(N('Filter')); const names = f instanceof PDFArray ? f.asArray().map(String) : f ? [String(f)] : []; const cs = o.dict.lookup(N('ColorSpace'));
  let n = { '/DeviceRGB': 3, '/DeviceGray': 1 }[String(cs)]; if (cs instanceof PDFArray && String(cs.lookup(0)) === '/ICCBased') n = cs.lookup(1)?.dict?.lookup(N('N'))?.asNumber();
  if (n !== 1 && n !== 3) return null;
  if (names.length === 1 && names[0] === '/DCTDecode') return imageCanvas(new Blob([o.contents], { type: 'image/jpeg' }), 1e5);
  if (names.length !== 1 || names[0] !== '/FlateDecode' || o.dict.has(N('DecodeParms')) || o.dict.lookup(N('BitsPerComponent'))?.asNumber() !== 8) return null;
  const w = o.dict.lookup(N('Width')).asNumber(); const h = o.dict.lookup(N('Height')).asNumber(); const raw = decodePDFRawStream(o).decode(); if (raw.length < w * h * n) return null;
  const px = new ImageData(w, h); for (let i = 0, j = 0; i < w * h; i++) { px.data[i * 4] = raw[j]; px.data[i * 4 + 1] = raw[n === 3 ? j + 1 : j]; px.data[i * 4 + 2] = raw[n === 3 ? j + 2 : j]; px.data[i * 4 + 3] = 255; j += n; }
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').putImageData(px, 0, 0); return c;
}
export async function repair(bytes, tick = () => {}) {
  try { const d = await loadPdf(bytes, { throwOnInvalidObject: false }); const out = await pickAll(d); const v = await openPdf(out); const ok = v.numPages > 0; v.loadingTask.destroy(); if (ok) return { bytes: out, note: `Rebuilt the file structure. ${d.getPageCount()} page(s) recovered with text intact.` }; } catch (e) { if (e.code === 'password') throw e; }
  const v = await openPdf(bytes).catch(() => { throw new Error('No readable pages were found in this file, so it could not be repaired.'); }); const out = await rasterise(v, tick); return { bytes: out, note: `${v.numPages} page(s) recovered as images. The text is visible but can no longer be selected.` };
}
async function rasterise(v, tick) { const out = await PDFDocument.create(); for (let i = 1; i <= v.numPages; i++) { const r = await renderPage(v, i, 2); const img = await out.embedJpg(await canvasBytes(r.canvas)); out.addPage([r.width, r.height]).drawImage(img, { x: 0, y: 0, width: r.width, height: r.height }); tick(i / v.numPages); } return save(out); }

export async function imagesToPdf(files, { page, margin, look }, tick = () => {}) {
  const d = await PDFDocument.create();
  for (const [i, f] of files.entries()) {
    const c = await imageCanvas(new Blob([f.bytes])); const g = c.getContext('2d', { willReadFrequently: true });
    if (look && look !== 'colour') { const px = g.getImageData(0, 0, c.width, c.height); (look === 'bw' ? scanBw : grey)(px); g.putImageData(px, 0, 0); }
    const clear = !look && /\.(png|webp|gif|svg)$/i.test(f.name); const img = clear ? await d.embedPng(await canvasBytes(c, 'image/png')) : await d.embedJpg(await canvasBytes(c, 'image/jpeg', 0.88));
    const m = Number(margin) || 0; let size = [c.width * 0.75 + m * 2, c.height * 0.75 + m * 2]; if (page !== 'fit') { size = page === 'letter' ? [612, 792] : [595.28, 841.89]; if (c.width > c.height) size.reverse(); }
    const k = Math.min((size[0] - m * 2) / c.width, (size[1] - m * 2) / c.height); const w = c.width * k; const h = c.height * k; d.addPage(size).drawImage(img, { x: (size[0] - w) / 2, y: (size[1] - h) / 2, width: w, height: h }); tick((i + 1) / files.length);
  }
  return save(d);
}
const lum = (p, i) => p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114;
function grey({ data: p }) { for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (lum(p, i) - 128) * 1.15 + 138)); }
/** Local threshold over an integral image, so shadows across a photographed page do not turn black. */
export function scanBw({ data: p, width: w, height: h }) {
  const I = new Float64Array((w + 1) * (h + 1)); const L = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { const v = lum(p, (y * w + x) * 4); L[y * w + x] = v; row += v; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const s = Math.max(8, Math.round(Math.max(w, h) / 40));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - s); const b = Math.min(w, x + s); const c = Math.max(0, y - s); const e = Math.min(h, y + s); const mean = (I[e * (w + 1) + b] - I[c * (w + 1) + b] - I[e * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (e - c)); const v = L[y * w + x] < mean * 0.86 ? 0 : 255; const i = (y * w + x) * 4; p[i] = p[i + 1] = p[i + 2] = v; }
}
export async function formFields(bytes) {
  const d = await loadPdf(bytes); return d.getForm().getFields().map((f) => { const kind = { PDFTextField: 'text', PDFCheckBox: 'check', PDFDropdown: 'select', PDFRadioGroup: 'select', PDFOptionList: 'select' }[f.constructor.name] || (f.setText ? 'text' : f.check ? 'check' : f.getOptions ? 'select' : '');
    let value = ''; try { value = kind === 'text' ? f.getText() || '' : kind === 'check' ? f.isChecked() : [f.getSelected()].flat()[0] || ''; } catch { /* unreadable value */ } return { name: f.getName(), kind, value, options: kind === 'select' ? f.getOptions() : [], long: kind === 'text' && f.isMultiline(), max: kind === 'text' ? f.getMaxLength() : undefined }; }).filter((f) => f.kind);
}
export async function fillForm(bytes, values, flatten) {
  const d = await loadPdf(bytes); const t = await makeTyper(d); const form = d.getForm();
  for (const f of form.getFields()) { const v = values[f.getName()]; if (v === undefined) continue; if (f.setText) f.setText(v || undefined); else if (f.check) { if (v) f.check(); else f.uncheck(); } else if (f.select) { if (v) f.select(v); else f.clear?.(); } }
  form.updateFieldAppearances(t.fonts[0]); if (flatten) form.flatten({ updateFieldAppearances: false }); return d.save({ updateFieldAppearances: false });
}
