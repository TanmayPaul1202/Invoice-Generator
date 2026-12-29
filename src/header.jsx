import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, Search, Settings, X } from 'lucide-react';

export const NAV = [
  ['Sales', [['/docs/invoice', 'Invoices'], ['/docs/quotation', 'Quotations'], ['/docs/proforma', 'Proforma invoices'], ['/docs/challan', 'Delivery challans'], ['/docs/creditnote', 'Credit notes'], ['/recurring', 'Recurring invoices'], ['/clients', 'Clients'], ['/leads', 'Leads']]],
  ['Purchases', [['/docs/bill', 'Bills'], ['/docs/purchaseorder', 'Purchase orders'], ['/docs/debitnote', 'Debit notes'], ['/expenses', 'Expenses'], ['/vendors', 'Vendors'], ['/items', 'Items and stock']]],
  ['Accounts', [['/reports', 'Reports'], ['/reconcile', 'Bank and GSTR-2B matching'], ['/activity', 'Activity log']]],
];
/** One header for the whole site. onSearch is passed only where saved data is available. */
export function Header({ onSearch }) {
  const [open, setOpen] = useState(''); const [panel, setPanel] = useState(false); const ref = useRef(); const { pathname } = useLocation();
  useEffect(() => { setOpen(''); setPanel(false); }, [pathname]);
  useEffect(() => { if (!open) return undefined; const f = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(''); }; document.addEventListener('mousedown', f); document.addEventListener('keydown', f); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', f); }; }, [open]);
  const here = (l) => l.some(([to]) => pathname.startsWith(to));
  return <header className="site"><div className="bar-in"><Link to="/" className="brand"><img src="./favicon.svg" alt="" />Invoice Generator</Link>
    <nav ref={ref} className={panel ? 'open' : ''} aria-label="Main">{NAV.map(([n, l]) => <div className="nav-g" key={n}><button type="button" className={here(l) ? 'on' : ''} aria-expanded={open === n} onClick={() => setOpen(open === n ? '' : n)}>{n}<ChevronDown /></button><div className={`nav-m ${open === n ? 'show' : ''}`}><strong>{n}</strong>{l.map(([to, t]) => <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>{t}</Link>)}</div></div>)}<Link to="/pdf" className={`nav-l ${pathname.startsWith('/pdf') ? 'on' : ''}`}>PDF tools</Link><Link to="/settings" className="nav-l only-s">Settings</Link></nav>
    <div className="nav-r">{onSearch && <button type="button" className="btn ghost icon" aria-label="Search (Ctrl K)" title="Search (Ctrl K)" onClick={onSearch}><Search /></button>}<Link to="/settings" className="btn ghost icon set" aria-label="Settings" title="Settings"><Settings /></Link><Link to="/edit/invoice/new" className="btn gold">New invoice</Link><button type="button" className="btn ghost icon burger" aria-label={panel ? 'Close menu' : 'Open menu'} aria-expanded={panel} onClick={() => setPanel(!panel)}>{panel ? <X /> : <Menu />}</button></div></div></header>;
}
const MORE = ['More', [['/pdf', 'PDF tools'], ['/settings', 'Settings'], ['/settings?tab=data', 'Backup']]];
const FootLinks = ({ group: [name, links] }) => <section className={links.length > 6 ? 'wide' : undefined}><h2>{name}</h2><ul>{links.map(([to, t]) => <li key={to}><Link to={to}>{t}</Link></li>)}</ul></section>;
export const Footer = () => <footer className="foot"><div className="wrap-in"><div className="ft-main"><div className="ft-lead"><Link className="ft-brand" to="/"><img src="./favicon.svg" alt="" />Invoice Generator</Link><p>GST invoices, accounts and PDF tools in one place.</p><Link className="btn gold" to="/edit/invoice/new">New invoice</Link></div><nav aria-label="Footer">{[...NAV, MORE].map((g) => <FootLinks key={g[0]} group={g} />)}</nav></div>
  <p className="ft-note"><span>Your data stays in this browser, on this device.</span><Link to="/settings?tab=data">Save a backup</Link></p></div></footer>;
