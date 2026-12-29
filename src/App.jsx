import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, createHashRouter, useLocation, useNavigate, useRouteError } from 'react-router-dom';
import { DataProvider, Loading, UiProvider, useData, useUi } from './ui';
import { runRecurring } from './lib/db';
import { TYPES } from './lib/documents';
import { Footer, Header, NAV } from './header';
import { calm } from './motion';
import { TOOLS } from './pdf/tools';

const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const docsP = () => import('./pages/documents.jsx'); const editP = () => import('./pages/editor.jsx'); const bizP = () => import('./pages/business.jsx'); const numP = () => import('./pages/numbers.jsx'); const setP = () => import('./pages/settings.jsx'); const pdfP = () => import('./pdf/pages.jsx');
const el = (load, name, props) => { const C = page(load, name); return <C {...props} />; };

function applyTheme(t) { const dark = t === 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem('theme', t); } catch { /* storage blocked */ } }

function Shell() {
  const { settings } = useData(); const { toast } = useUi(); const [find, setFind] = useState(false); const loc = useLocation();
  useEffect(() => { applyTheme(settings.theme); }, [settings.theme]);
  useEffect(() => { const run = () => runRecurring().then((n) => n && toast(`${n} recurring invoice${n > 1 ? 's' : ''} created`)).catch((e) => toast(`Recurring invoices could not run: ${e.message}`, true)); run(); const t = setInterval(run, 36e5); return () => clearInterval(t); }, [toast]);
  useEffect(() => { const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(true); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const page = useRef(); useEffect(() => { scrollTo(0, 0); if (!calm()) page.current.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); }, [loc.pathname]);
  return <><Header onSearch={() => setFind(true)} /><main ref={page}><Suspense fallback={<Loading />}><Outlet /></Suspense></main><Footer />{find && <Palette onClose={() => setFind(false)} />}</>;
}
function Palette({ onClose }) {
  const { docs, parties } = useData(); const go = useNavigate(); const [q, setQ] = useState(''); const [i, setI] = useState(0); const ref = useRef(); useEffect(() => { ref.current.showModal(); }, []);
  const all = useMemo(() => [...Object.entries(TYPES).map(([k, t]) => [`New ${t.name.toLowerCase()}`, `/edit/${k}/new`, 'Create']), ...NAV.flatMap(([, l]) => l.map(([to, n]) => [n, to, 'Go to'])), ['PDF tools', '/pdf', 'Go to'], ['Settings', '/settings', 'Go to'], ...TOOLS.map((t) => [t.name, `/pdf/${t.id}`, 'PDF tool']), ...docs.map((d) => [`${d.number} ${d.party?.name || ''}`, `/doc/${d.id}`, TYPES[d.type].name]), ...parties.map((p) => [p.name, `/party/${p.id}`, p.kind === 'client' ? 'Client' : 'Vendor'])], [docs, parties]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); const hits = all.filter(([n, , k]) => words.every((w) => `${n} ${k}`.toLowerCase().includes(w))).slice(0, 40); const pick = (h) => { if (h) { onClose(); go(h[1]); } };
  const key = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, hits.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(i - 1, 0)); } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[i]); } };
  return <dialog ref={ref} className="palette" aria-label="Search" onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === ref.current && onClose()}><input className="in" autoFocus placeholder="Document, client, page or PDF tool" aria-label="Search" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={key} /><ul>{hits.map((h, n) => <li key={h[1] + h[0]} className={n === i ? 'on' : ''} ref={n === i ? (x) => x?.scrollIntoView({ block: 'nearest' }) : undefined} onMouseMove={() => setI(n)} onClick={() => pick(h)}><span className="clip">{h[0]}</span><span>{h[2]}</span></li>)}{!hits.length && <li className="mute">Nothing matches “{q}”.</li>}</ul></dialog>;
}
function Crash() { const e = useRouteError(); console.error(e); return <div className="center"><div className="empty"><h2>{e?.status === 404 ? 'There is no page here' : 'This page stopped working'}</h2><p>{e?.status === 404 ? 'The link may be old or incomplete.' : 'Your saved data is safe in this browser. Reload to carry on.'}</p><div className="row"><button type="button" className="btn primary" onClick={() => { location.hash = '#/docs/invoice'; location.reload(); }}>Go to invoices</button></div></div></div>; }

export const router = createHashRouter([
  { path: '/', element: <Suspense fallback={<Loading />}>{el(() => import('./pages/landing.jsx'), 'Landing')}</Suspense>, errorElement: <Crash /> },
  { path: '/view/:data', element: <UiProvider><Suspense fallback={<Loading />}>{el(docsP, 'Shared')}</Suspense></UiProvider>, errorElement: <Crash /> },
  { element: <UiProvider><DataProvider><Shell /></DataProvider></UiProvider>, errorElement: <Crash />, children: [
    { path: 'dashboard', element: <Navigate to="/docs/invoice" replace /> }, { path: 'docs/:type', element: el(docsP, 'DocList') }, { path: 'doc/:id', element: el(docsP, 'DocPage') }, { path: 'edit/:type/:id', element: el(editP, 'Editor') },
    { path: 'clients', element: el(bizP, 'Parties', { kind: 'client' }) }, { path: 'vendors', element: el(bizP, 'Parties', { kind: 'vendor' }) }, { path: 'party/:id', element: el(bizP, 'PartyPage') }, { path: 'items', element: el(bizP, 'Items') }, { path: 'expenses', element: el(bizP, 'Expenses') }, { path: 'leads', element: el(bizP, 'Leads') }, { path: 'recurring', element: el(bizP, 'Recurring') },
    { path: 'reports', element: el(numP, 'Reports') }, { path: 'reconcile', element: el(numP, 'Reconcile') }, { path: 'activity', element: el(setP, 'Activity') }, { path: 'settings', element: el(setP, 'SettingsPage') }, { path: 'pdf', element: el(pdfP, 'ToolsHome') }, { path: 'pdf/:tool', element: el(pdfP, 'ToolPage') },
  ] },
]);
