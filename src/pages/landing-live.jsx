import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, Check, MousePointer2 } from 'lucide-react';
import { fmt } from '../lib/money';

const STEPS = [
  ['Pick the client', 'Save a client once and their address, GSTIN and state fill in after that. A mistyped GSTIN is caught before you send.'],
  ['Add the work', 'Type each item or choose a saved one. HSN codes and rates come with it, and the lines add up as you go.'],
  ['GST works itself out', 'Same state gives CGST and SGST. Another state gives IGST. Every rate gets its own line.'],
  ['Get paid', 'The UPI code asks for the exact amount. When the money arrives, record it and the balance closes.'],
];
const ITEMS = [['Brand identity design', '998391', '18%', 48000], ['Website build', '998314', '18%', 85000], ['Printed brochure', '4901', '5%', 25200], ['Design support', '998391', '18%', 16000]];
const TAX = [['CGST 2.5%', 630], ['SGST 2.5%', 630], ['CGST 9%', 13410], ['SGST 9%', 13410]];
const SUB = 174200; const TOTAL = 202280;
const UPI = 'upi://pay?pa=banyanbolt@example&pn=Banyan%20%26%20Bolt%20Studio&am=202280.00&cu=INR&tn=INV-0042';
const inr = (v) => fmt(v, 'INR');
/** Pinning needs motion and enough height. Without either, the finished invoice sits beside the full list. */
const STILL = '(prefers-reduced-motion: reduce), (max-height: 540px)';

/* The whole drawing is a function of one clock, t, in seconds. Scrolling chooses how far the clock may run; it plays forward at a natural pace and rewinds quickly. */
const ENDS = [0, 3.4, 7, 9.2, 12.4];
const span = (t, from, len) => Math.min(1, Math.max(0, (t - from) / len)); const ease = (k) => 1 - (1 - k) ** 3;
const ROW = (i) => 3.6 + i * 0.8; const TAXED = (i) => 7.4 + i * 0.4; const PAID = 11.5;
/** Where the pointer is, in em on the sheet: [time, x, y]. */
const PATH = [[0, 25, 36], [0.5, 12, 10.6], [1.1, 12, 10.6], [1.8, 7, 13], [2.5, 7, 13], [3.6, 11, 18.2], ...ITEMS.slice(1).map((_, i) => [ROW(i + 1), 11, 21 + i * 2.85]), [6.8, 14, 27.6], [7.4, 19.5, 32], [9, 19.5, 38], [9.6, 10.5, 39], [10.8, 10.5, 39], [11.35, 8, 29.6], [12, 8, 29.6], [12.4, 14, 34]];
const CLICKS = [0.5, 2.15, PAID];
const where = (t) => { const i = PATH.findIndex((k) => k[0] >= t); if (i < 1) return PATH.at(i < 0 ? -1 : 0).slice(1); const [a, b] = [PATH[i - 1], PATH[i]]; const k = span(t, a[0], b[0] - a[0]); const e = k * k * (3 - 2 * k); return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; };

/** Text that types itself. The untyped rest keeps its space, so nothing moves. */
function Type({ t, from, len, children }) {
  const n = Math.round(span(t, from, len) * children.length); const busy = t > from && t < from + len + 0.12;
  return <span className="lv-type">{children.slice(0, n)}{busy && <i className="lv-caret" />}<span className="lv-rest">{children.slice(n)}</span></span>;
}
const BITS = 28;
/** The code is drawn square by square, in a scattered order. */
const Qr = memo(function Qr({ shown }) {
  const [qr, setQr] = useState(null);
  useEffect(() => { let on = true; import('qrcode').then(({ default: Q }) => { const { size, data } = Q.create(UPI, { errorCorrectionLevel: 'L' }).modules; const parts = Array(BITS).fill(''); data.forEach((v, i) => { const x = i % size; const y = Math.floor(i / size); if (v) parts[Math.min(BITS - 1, Math.floor(((x + y) / (2 * size)) * (BITS - 7) + ((x * 7 + y * 13) % 8)))] += `M${x} ${y}h1v1h-1z`; }); if (on) setQr({ size, parts }); }).catch(() => {}); return () => { on = false; }; }, []);
  return <svg viewBox={`0 0 ${qr?.size || 1} ${qr?.size || 1}`} shapeRendering="crispEdges">{qr && <path d={qr.parts.slice(0, shown).join('')} />}</svg>;
});
/** Runs the clock towards the end of the given step. */
function useClock(step, still) {
  const goal = ENDS[step + 1]; const [t, setT] = useState(still ? goal : 0); const now = useRef(t);
  useEffect(() => {
    if (still) { now.current = goal; setT(goal); return undefined; }
    let id; let last = performance.now();
    const tick = (at) => { const dt = Math.min(0.05, Math.max(0, (at - last) / 1000)); last = at; const v = now.current; const rate = v > goal ? -7 : v < ENDS[Math.max(0, step)] ? 5 : 1; now.current = rate < 0 ? Math.max(goal, v + dt * rate) : Math.min(goal, v + dt * rate); setT(now.current); if (now.current !== goal) id = requestAnimationFrame(tick); };
    if (now.current !== goal) id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [goal, step, still]);
  return t;
}
function Paper({ step, still }) {
  const t = useClock(step, still); const [x, y] = where(t); const line = (i) => Math.round(ITEMS[i][3] * ease(span(t, ROW(i) + 0.4, 0.35))); const tax = (i) => Math.round(TAX[i][1] * ease(span(t, TAXED(i) + 0.12, 0.3)));
  const sub = ITEMS.reduce((a, _, i) => a + line(i), 0); const total = sub + TAX.reduce((a, _, i) => a + tax(i), 0); const paid = t >= PAID; const picked = t >= 2.15; const done = t >= ENDS[4];
  const state = (from, to) => ({ 'data-on': t > from ? '' : undefined, 'data-live': !still && t > from && t < to ? '' : undefined }); const click = CLICKS.find((c) => t >= c && t < c + 0.45);
  const label = useMemo(() => `Example tax invoice from Banyan & Bolt Studio to Marigold Foods for ${inr(TOTAL)}, including GST`, []);
  return <div className="lv-paper" role="img" aria-label={label} data-t={t.toFixed(1)}>
    <div className="lv-top"><div><b>Banyan &amp; Bolt Studio</b><small>14 Residency Road, Bengaluru 560025</small></div><div><b>Tax invoice</b><small>INV-0042</small></div></div>
    <div className="lv-bill"><div className="lv-b" {...state(0.5, 2.7)}><small>Billed to</small><b>{picked ? <Type t={t} from={2.15} len={0.3}>Marigold Foods Pvt Ltd</Type> : <span className="lv-ask">Choose a client</span>}</b><span><Type t={t} from={2.25} len={0.5}>21 Market Street, Mysuru 570001</Type></span>
      <div className="lv-menu" data-on={t > 0.6 && !picked ? '' : undefined}><b data-hot={t > 1.65 ? '' : undefined}>Marigold Foods Pvt Ltd</b><span>Marine Drive Traders</span></div></div>
      <div className="lv-b" {...state(2.3, 3.3)}><small>GSTIN</small><b className="lv-ok"><Type t={t} from={2.4} len={0.5}>29AAACM4321D1ZW</Type><BadgeCheck data-on={t > 3 ? '' : undefined} /></b><span><Type t={t} from={2.9} len={0.25}>Karnataka (29)</Type></span></div></div>
    <div className="lv-items"><div className="lv-row lv-th"><span>Item</span><span>HSN/SAC</span><span>GST</span><span>Amount</span></div>{ITEMS.map(([n, h, g], i) => <div key={n} className="lv-b lv-row" {...state(ROW(i), ROW(i) + 0.78)}><b><Type t={t} from={ROW(i)} len={0.36}>{n}</Type></b><span><Type t={t} from={ROW(i) + 0.32} len={0.12}>{h}</Type></span><span><Type t={t} from={ROW(i) + 0.4} len={0.06}>{g}</Type></span><span>{t > ROW(i) + 0.4 && inr(line(i))}</span></div>)}</div>
    <div className="lv-end"><div className="lv-b lv-qr" {...state(9.6, 10.9)}><Qr shown={Math.round(span(t, 9.6, 1.2) * BITS)} /><small><Type t={t} from={10.6} len={0.3}>Scan to pay by UPI</Type></small></div>
      <div className="lv-sum"><div className="lv-b" {...state(ROW(0) + 0.4, ROW(0) + 0.4)}><span>Subtotal</span><span>{inr(sub)}</span></div>{TAX.map(([l], i) => <div key={l} className="lv-b" {...state(TAXED(i), TAXED(i) + 0.4)}><span><Type t={t} from={TAXED(i)} len={0.15}>{l}</Type></span><span>{inr(tax(i))}</span></div>)}<div className="lv-total"><span>Total</span><span className="num">{inr(total)}</span></div></div></div>
    <div className="lv-paid" data-on={t > 10.8 ? '' : undefined} data-paid={paid ? '' : undefined}><i><Check /></i><div><b>{paid ? 'Payment recorded' : 'Record payment'}</b><span>Balance {inr(Math.round(TOTAL * (1 - ease(span(t, PAID, 0.6)))))}</span></div></div>
    {!still && <div className="lv-cursor" data-on={t > 0.05 && !done ? '' : undefined} style={{ transform: `translate(${x}em, ${y}em)` }}>{click !== undefined && <i key={click} />}<MousePointer2 /></div>}
  </div>;
}
/** The homepage story: one invoice fills in, step by step, as the page scrolls. */
export function Live() {
  const root = useRef(); const pin = useRef(); const [still, setStill] = useState(() => matchMedia(STILL).matches); const [at, setAt] = useState(-1); const step = still ? 3 : at;
  useEffect(() => { const m = matchMedia(STILL); const f = () => setStill(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useEffect(() => {
    if (still) return undefined; let id = 0;
    const read = () => { id = 0; if (!root.current) return; const top = root.current.getBoundingClientRect().top; const p = Math.min(1, Math.max(0, (parseFloat(getComputedStyle(pin.current).top) - top) / (root.current.offsetHeight - pin.current.offsetHeight))); root.current.style.setProperty('--p', p.toFixed(4)); setAt(top > innerHeight * 0.45 ? -1 : Math.min(3, Math.floor(p * 4))); };
    const ask = () => { id ||= requestAnimationFrame(read); }; read(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
    return () => { cancelAnimationFrame(id); removeEventListener('scroll', ask); removeEventListener('resize', ask); };
  }, [still]);
  const go = (i) => { if (still) return; const r = root.current; scrollTo({ top: r.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(pin.current).top) + ((i + 0.5) / 4) * (r.offsetHeight - pin.current.offsetHeight), behavior: 'smooth' }); };
  const on = (i) => (step >= i ? '' : undefined);
  return <section className={`live${still ? ' still' : ''}`} ref={root}><div className="lv-pin" ref={pin}><div className="wrap-in lv-in">
    <div className="lv-copy"><h2>One form fills the whole invoice</h2>
      <ol>{STEPS.map(([t, d], i) => <li key={t} data-on={on(i)} data-now={!still && Math.max(0, step) === i ? '' : undefined} style={{ '--i': i }}><button type="button" disabled={still} aria-current={!still && step === i ? 'step' : undefined} onClick={() => go(i)}><b>{t}</b><span><span>{d}</span></span></button></li>)}</ol></div>
    <div className="lv-stage"><Paper step={step} still={still} /></div>
  </div></div></section>;
}
