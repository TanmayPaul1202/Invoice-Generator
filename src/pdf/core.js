import { PDFDocument, degrees, rgb } from '@cantoo/pdf-lib';
import fontkit from '@cantoo/fontkit';
import sansR from '../assets/fonts/Inter-Regular.ttf?url';
import sansB from '../assets/fonts/Inter-Bold.ttf?url';
import serifR from '../assets/fonts/Serif-Regular.ttf?url';
import serifB from '../assets/fonts/Serif-Bold.ttf?url';

export const A4 = [595.28, 841.89];
const URLS = { sans: [sansR, sansB], serif: [serifR, serifB] };
const cache = {};
const loadFont = (url) => (cache[url] ??= fetch(url).then((r) => { if (!r.ok) throw new Error('Could not load the PDF font.'); return r.arrayBuffer(); }).then((b) => ({ bytes: new Uint8Array(b), chars: new Set(fontkit.create(new Uint8Array(b)).characterSet) })).catch((e) => { delete cache[url]; throw e; }));
export const hex = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
export const onColor = (h) => { const n = parseInt(h.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) > 0.4 ? '#14211f' : '#ffffff'; };
const FALLBACK = 'system-ui, "Nirmala UI", "Noto Sans", "Noto Sans Devanagari", "Microsoft YaHei", sans-serif';
let ctx;
const measureCtx = () => (ctx ??= document.createElement('canvas').getContext('2d'));

/**
 * Text drawing for any script. Text the embedded font covers stays real, selectable text; other scripts
 * (Devanagari, Tamil, Arabic, CJK…) are shaped by the browser and placed as a sharp image.
 */
export async function makeTyper(doc, family = 'sans') {
  doc.registerFontkit(fontkit);
  const [r, b] = await Promise.all(URLS[family].map(loadFont));
  const opt = { subset: true, features: { liga: false, calt: false, clig: false } };
  const fonts = [await doc.embedFont(r.bytes, opt), await doc.embedFont(b.bytes, opt)];
  const clean = (s) => String(s ?? '').replace(/[\t\u00a0\u202f]/g, ' ').replace(/[\u0000-\u001f\u007f\u00ad\u200b\ufeff]/g, '');
  const covers = (s) => { for (const c of s) if (!r.chars.has(c.codePointAt(0))) return false; return true; };
  const css = (size, bold) => `${bold ? 700 : 400} ${size}px ${FALLBACK}`;
  // Split into stretches the font covers and stretches it does not, so one Hindi word does not turn a whole sentence into a picture.
  const parts = (s) => {
    if (covers(s)) return [[s, true]];
    const out = [];
    for (const word of s.split(/( +)/)) { if (!word) continue; const blank = !word.trim(); const ok = blank ? out.at(-1)?.[1] ?? true : covers(word); if (out.length && out.at(-1)[1] === ok) out.at(-1)[0] += word; else out.push([word, ok]); }
    return out;
  };
  const widths = new Map();
  const partWidth = (s, ok, size, bold) => {
    const key = `${bold ? 1 : 0}${s}`; let w = widths.get(key);
    if (w === undefined) { if (ok) w = fonts[bold ? 1 : 0].widthOfTextAtSize(s, 100); else { const c = measureCtx(); c.font = css(100, bold); w = c.measureText(s).width; } widths.set(key, w); }
    return (w * size) / 100;
  };
  const width = (str, size, bold) => parts(clean(str)).reduce((t, [s, ok]) => t + partWidth(s, ok, size, bold), 0);
  const draw = async (page, str, x, y, { size = 10, bold = false, color = '#14211f', rotate = 0, opacity } = {}) => {
    const a = (rotate * Math.PI) / 180;
    for (const [s, ok] of parts(clean(str))) {
      const w = partWidth(s, ok, size, bold);
      if (s.trim()) {
        if (ok) page.drawText(s, { x, y, size, font: fonts[bold ? 1 : 0], color: hex(color), rotate: degrees(rotate), opacity });
        else {
          const k = 4; const h = size * 1.5; const drop = size * 0.42; const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * k) + 2, height: Math.ceil(h * k) });
          const g = c.getContext('2d'); g.font = css(size * k, bold); g.fillStyle = color; g.fillText(s, 0, (h - drop) * k);
          const img = await doc.embedPng(c.toDataURL('image/png'));
          page.drawImage(img, { x: x + Math.sin(a) * drop, y: y - Math.cos(a) * drop, width: c.width / k, height: h, rotate: degrees(rotate), opacity });
        }
      }
      x += Math.cos(a) * w; y += Math.sin(a) * w;
    }
  };
  const wrap = (str, size, max, bold) => {
    const out = [];
    for (const para of String(str ?? '').split(/\r?\n/)) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (width(next, size, bold) <= max) { line = next; continue; }
        if (line) out.push(line);
        while (width(word, size, bold) > max && word.length > 1) { let n = [...word].length - 1; const ch = [...word]; while (n > 1 && width(ch.slice(0, n).join(''), size, bold) > max) n--; out.push(ch.slice(0, n).join('')); word = ch.slice(n).join(''); }
        line = word;
      }
      out.push(line);
    }
    return out;
  };
  return { width, draw, wrap, covers, fonts };
}

/** Top-down drawing surface. y is the top of the text box; text is queued because the fallback is asynchronous. */
export class Pen {
  constructor(doc, type, size = A4) { this.doc = doc; this.type = type; this.size = size; this.pages = []; this.queue = []; this.addPage(); }
  addPage() { this.page = this.doc.addPage(this.size); this.pages.push(this.page); this.y = 0; return this.page; }
  get W() { return this.size[0]; }
  get H() { return this.size[1]; }
  text(str, x, y, { size = 9, bold, color, align = 'left', opacity, rotate, page = this.page } = {}) {
    const w = align === 'left' ? 0 : this.type.width(str, size, bold);
    this.queue.push([page, str, align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, this.H - y - size * 0.93, { size, bold, color, opacity, rotate }]);
  }
  /** Returns the y below the last line. */
  block(str, x, y, max, o = {}) { const size = o.size || 9; const lh = o.lh || size * 1.42; for (const l of this.type.wrap(str, size, max, o.bold)) { this.text(l, x, y, o); y += lh; } return y; }
  rect(x, y, w, h, color, o = {}) { this.page.drawRectangle({ x, y: this.H - y - h, width: w, height: h, color: color ? hex(color) : undefined, borderColor: o.border ? hex(o.border) : undefined, borderWidth: o.border ? o.bw || 0.6 : undefined, opacity: o.opacity }); }
  line(x1, y1, x2, y2, color = '#d5ddda', t = 0.6) { this.page.drawLine({ start: { x: x1, y: this.H - y1 }, end: { x: x2, y: this.H - y2 }, thickness: t, color: hex(color) }); }
  image(img, x, y, maxW, maxH, align = 'left') { const k = Math.min(maxW / img.width, maxH / img.height); const w = img.width * k; const h = img.height * k; this.page.drawImage(img, { x: align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y: this.H - y - h, width: w, height: h }); return { w, h }; }
  async flush() { for (const q of this.queue) await this.type.draw(...q); this.queue = []; }
}

export async function embedImage(doc, src) {
  const bytes = typeof src === 'string' ? Uint8Array.from(atob(src.split(',')[1]), (c) => c.charCodeAt(0)) : src;
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return doc.embedPng(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return doc.embedJpg(bytes);
  const c = await imageCanvas(new Blob([bytes]));
  return doc.embedPng(await canvasBytes(c, 'image/png'));
}
/** Decodes any image the browser knows, applying the camera's EXIF rotation. */
export async function imageCanvas(blob, max = 4000) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => { throw new Error('One of the images could not be read. Try JPG or PNG.'); });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}
export const canvasBytes = (c, type = 'image/jpeg', q = 0.85) => new Promise((ok, no) => c.toBlob(async (b) => (b ? ok(new Uint8Array(await b.arrayBuffer())) : no(new Error('This page is too large to render.'))), type, q));

let lib;
export const pdfjs = () => (lib ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([m, w]) => { m.GlobalWorkerOptions.workerSrc = w.default; return m; }).catch((e) => { lib = null; throw e; }));
export async function openPdf(bytes, password) {
  const m = await pdfjs();
  const at = (p) => new URL(`pdfjs/${p}/`, document.baseURI).href;
  try { return await m.getDocument({ data: bytes.slice(), password, cMapUrl: at('cmaps'), cMapPacked: true, standardFontDataUrl: at('standard_fonts'), wasmUrl: at('wasm'), iccUrl: at('iccs') }).promise; } catch (e) {
    if (e?.name === 'PasswordException') throw Object.assign(new Error(password ? 'That password is not correct.' : 'This PDF is password-protected. Use Unlock PDF first.'), { code: 'password' });
    throw new Error('This file could not be read as a PDF. Try Repair PDF.');
  }
}
export async function renderPage(pdf, n, scale = 1, canvas = document.createElement('canvas')) {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(scale, Math.sqrt(24e6 / (base.width * base.height))) });
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, background: '#ffffff' }).promise;
  return { canvas, width: base.width, height: base.height };
}
export async function loadPdf(bytes, opts) {
  try { return await PDFDocument.load(bytes, opts); } catch (e) {
    if (/encrypt|password/i.test(`${e?.name} ${e?.message}`)) throw Object.assign(new Error(opts?.password ? 'That password is not correct.' : 'This PDF is password-protected. Use Unlock PDF first.'), { code: 'password' });
    throw new Error('This file could not be read as a PDF. Try Repair PDF.');
  }
}
/** Size of the page as displayed, plus a map from display points (top-left origin) to PDF space, allowing for rotation and crop. */
export function pageFrame(page) {
  const b = page.getCropBox(); const R = (((page.getRotation().angle % 360) + 360) % 360);
  const side = R % 180 !== 0;
  const W = side ? b.height : b.width; const H = side ? b.width : b.height;
  const at = (dx, dy) => ({ 0: { x: b.x + dx, y: b.y + b.height - dy }, 90: { x: b.x + dy, y: b.y + dx }, 180: { x: b.x + b.width - dx, y: b.y + dy }, 270: { x: b.x + b.width - dy, y: b.y + b.height - dx } })[R];
  return { W, H, R, at };
}
