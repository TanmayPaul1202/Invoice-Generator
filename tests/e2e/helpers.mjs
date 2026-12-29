import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const BROWSERS = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
/** How long to wait for a page. Generous, because a laptop on battery can run at half speed. */
const WAIT = 20000;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function start(name) {
  const exe = BROWSERS.find((b) => b && existsSync(b)); if (!exe) throw new Error('Set BROWSER_PATH to Chrome or Edge.');
  const dir = path.join(process.env.E2E_OUT || tmpdir(), `invoice-e2e-${name}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(path.join(dir, 'in'), { recursive: true });
  const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-first-run'] }); const cdp = await browser.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir }); const errors = []; let bad = 0;
  const open = async (w = 1440, h = 900) => { const p = await browser.newPage(); await p.setViewport({ width: w, height: h }); p.on('pageerror', (e) => errors.push(`${p.url()} ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errors.push(`${p.url()} ${m.text()}`)); p.setDefaultTimeout(WAIT); return p; };
  const check = (label, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${info !== '' ? ` · ${info}` : ''}`); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { check(label, false, e.message.split('\n')[0]); const pg = (await browser.pages()).at(-1); await pg.screenshot({ path: `${dir}/fail-${label.replace(/\W+/g, '-')}.png` }).catch(() => {}); } };
  const file = async (match, ms = WAIT) => { for (let t = 0; t < ms; t += 100) { const f = readdirSync(dir).find((x) => match.test(x) && !x.endsWith('.png') && x !== 'in' && !x.endsWith('.crdownload')); if (f) { await sleep(120); return new Uint8Array(readFileSync(path.join(dir, f))); } await sleep(100); } throw new Error(`no download matching ${match}`); };
  const put = (n, b) => { const f = path.join(dir, 'in', n); writeFileSync(f, b); return f; };
  const done = async () => { check('no browser errors', !errors.length, [...new Set(errors)].slice(0, 6).join(' | ')); await browser.close(); await server.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASSED', dir); process.exit(bad ? 1 : 0); };
  return { url, dir, open, check, step, file, put, done, errors };
}
/** Waits until an element stops moving, so a click during a page or menu animation cannot miss it. */
const still = (h) => h.evaluate(async (e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((k) => setTimeout(k, 60)); let was = ''; for (let i = 0; i < 40; i++) { const r = e.getBoundingClientRect(); const now = `${r.x},${r.y},${r.width}`; if (now === was) return; was = now; await new Promise((k) => setTimeout(k, 35)); } });
export const click = async (p, text, sel = 'button,a,label') => { const h = await p.waitForFunction((t, s) => [...document.querySelectorAll(s)].reverse().find((e) => e.textContent.trim() === t && e.offsetParent && !e.disabled), {}, text, sel); await still(h); await h.asElement().click(); };
export const fill = async (p, label, v) => { const h = await p.waitForFunction((l) => [...document.querySelectorAll('.field')].reverse().find((f) => f.firstElementChild.textContent.trim().startsWith(l) && f.offsetParent)?.querySelector('input,textarea,select'), {}, label); const el = h.asElement(); if (await el.evaluate((e) => e.nodeName === 'SELECT')) { await el.select(v); return; } await el.evaluate((e, x) => { Object.getOwnPropertyDescriptor(e.nodeName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(e, x); e.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
export const aria = async (p, label, v, n = 0) => { await p.waitForSelector(`[aria-label="${label}"]`); const el = (await p.$$(`[aria-label="${label}"]`))[n]; await el.evaluate((e) => { e.focus(); e.select(); }); await p.keyboard.type(v); };
export const has = (p, text, timeout = WAIT) => p.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);
export async function pdfInfo(bytes, password) { const m = await import('pdfjs-dist/legacy/build/pdf.mjs'); const d = await m.getDocument({ data: bytes.slice(), password, verbosity: 0 }).promise; const text = []; const sizes = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); text.push((await p.getTextContent()).items.map((x) => x.str).join(' ')); const v = p.getViewport({ scale: 1 }); sizes.push([Math.round(v.width), Math.round(v.height), p.rotate]); } return { n: d.numPages, text, sizes }; }
