import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { X } from 'lucide-react';
import { db, DEFAULTS } from './lib/db';

const Data = createContext(null);
export const useData = () => useContext(Data);
export function DataProvider({ children }) {
  const v = useLiveQuery(async () => {
    const [docs, parties, items, expenses, leads, recurring, s] = await Promise.all([db.docs.toArray(), db.parties.toArray(), db.items.toArray(), db.expenses.toArray(), db.leads.toArray(), db.recurring.toArray(), db.settings.get('main')]);
    const byName = (a, b) => a.name.localeCompare(b.name);
    return { docs, parties: parties.sort(byName), items: items.sort(byName), expenses, leads, recurring, settings: { ...DEFAULTS, ...s } };
  });
  return v ? <Data.Provider value={v}>{children}</Data.Provider> : <Loading />;
}
const Ui = createContext(null);
export const useUi = () => useContext(Ui);
/** toast(text, bad?) and ask({title, body, yes, danger}) → Promise<boolean>. */
export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([]); const [q, setQ] = useState(null);
  const toast = useCallback((text, bad) => { const id = Math.random(); setToasts((t) => [...t.slice(-2), { id, text, bad }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 7000 : 3500); }, []);
  const ask = useCallback((o) => new Promise((ok) => setQ({ ...o, ok })), []); const v = useMemo(() => ({ toast, ask }), [toast, ask]); const end = (r) => { q.ok(r); setQ(null); };
  return <Ui.Provider value={v}>{children}{q && <Modal title={q.title} onClose={() => end(false)} onSubmit={() => end(true)} yes={q.yes || 'Continue'} danger={q.danger}><p>{q.body}</p></Modal>}<div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`}>{t.text}</div>)}</div></Ui.Provider>;
}
export function Modal({ title, children, onClose, onSubmit, yes, danger, busy }) {
  const ref = useRef(); useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} aria-label={title} onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === ref.current && onClose()}><form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSubmit?.(); }}><header><h2>{title}</h2><button type="button" className="btn ghost icon sm" onClick={onClose} aria-label="Close"><X /></button></header><div className="body">{children}</div>{yes && <footer><button type="button" className="btn" onClick={onClose}>Cancel</button><button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy}>{yes}</button></footer>}</form></dialog>;
}
export function Field({ label, error, hint, className = '', children }) { return <label className={`field ${className}`}><span>{label}</span>{children}{error ? <span className="err">{error}</span> : hint && <span className="hint">{hint}</span>}</label>; }
export function Input({ label, value, onChange, className, error, hint, options, area, ...p }) {
  const id = useId(); const common = { className: 'in', value: value ?? '', onChange: (e) => onChange(e.target.value), ...p };
  const el = area ? <textarea {...common} /> : Array.isArray(options) ? <select {...common}>{options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}</select> : <><input {...common} list={p.suggest ? id : undefined} suggest={undefined} />{p.suggest && <datalist id={id}>{p.suggest.map((s) => <option key={s} value={s} />)}</datalist>}</>;
  return label ? <Field {...{ label, error, hint, className }}>{el}</Field> : el;
}
export const Check = ({ label, checked, onChange }) => <label className="check"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
const TONE = { Paid: 'good', Accepted: 'good', Matched: 'good', Overdue: 'bad', Declined: 'bad', 'Missing in books': 'bad', 'Part paid': 'warn', Unpaid: 'info', Issued: 'info', Converted: 'good', Expired: 'warn', 'Amount differs': 'warn', 'Missing in 2B': 'warn', Low: 'warn', Out: 'bad' };
export const Pill = ({ s }) => <span className={`pill ${TONE[s] || ''}`}>{s}</span>;
export const Empty = ({ icon: I, title, children, action }) => <div className="empty">{I && <I />}<h2>{title}</h2><p>{children}</p>{action && <div className="row">{action}</div>}</div>;
export const Head = ({ title, sub, children }) => <div className="head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row wrap">{children}</div></div>;
export const Tabs = ({ value, onChange, items }) => <div className="tabs" role="tablist">{items.map(([k, l, n]) => <button type="button" role="tab" aria-selected={value === k} key={k} className={`tab ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>{l}{n !== undefined && <small>{n}</small>}</button>)}</div>;
export const Loading = ({ text }) => <div className="center"><div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}><div className="spin" />{text && <span className="mute">{text}</span>}</div></div>;
export function Menu({ label, icon: I, children, primary, name }) {
  const [open, set] = useState(false); const ref = useRef();
  useEffect(() => { if (!open) return undefined; const f = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) set(false); }; document.addEventListener('mousedown', f); document.addEventListener('keydown', f); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', f); }; }, [open]);
  return <div className="pop" ref={ref}><button type="button" className={`btn ${primary ? 'primary' : ''} ${label ? '' : 'icon'}`} aria-expanded={open} aria-label={name || label} onClick={() => set(!open)}>{I && <I />}{label}</button>{open && <div onClick={() => set(false)}>{children}</div>}</div>;
}
/** Re-renders into fresh canvases and swaps them in, so live previews do not flicker. */
export function PdfView({ bytes, scale = 1.6 }) {
  const ref = useRef();
  useEffect(() => { let live = true; let pdf; if (bytes) (async () => { const { openPdf, renderPage } = await import('./pdf/core'); pdf = await openPdf(bytes); const out = []; for (let i = 1; i <= pdf.numPages && live; i++) { const { canvas } = await renderPage(pdf, i, scale); canvas.className = 'sheet'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `Page ${i} of ${pdf.numPages}`); out.push(canvas); } if (live) ref.current?.replaceChildren(...out); })().catch((e) => live && console.error(e)).finally(() => pdf?.loadingTask.destroy()); return () => { live = false; }; }, [bytes, scale]);
  return <div className="sheets" ref={ref}><Loading /></div>;
}
export function useDocPdf(doc, settings, credits = 0, wait = 0) {
  const [s, set] = useState({}); const key = doc ? JSON.stringify([doc, settings, credits]) : '';
  useEffect(() => { if (!key) return undefined; let live = true; const t = setTimeout(async () => { try { const { invoicePdf } = await import('./pdf/invoicePdf'); const bytes = await invoicePdf(doc, settings, { credits }); if (live) set({ bytes }); } catch (e) { console.error(e); if (live) set({ error: e.message }); } }, wait); return () => { live = false; clearTimeout(t); }; }, [key, wait]); // eslint-disable-line
  return s;
}
export const useForm = (init) => { const [v, set] = useState(init); return [v, (k) => (x) => set((o) => ({ ...o, [k]: x })), set]; };
