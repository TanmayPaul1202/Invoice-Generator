import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Footer, Header } from '../header';
import { calm } from '../motion';
import { Live } from './landing-live';
import { Themes } from './landing-themes';
import { TOOLS } from '../pdf/tools';
import { THEMES } from '../pdf/templates';
import { CURRENCIES } from '../lib/money';
import { TYPES } from '../lib/documents';

const DESIGNS = ['studio', 'banner', 'ledger', 'cobalt', 'margin', 'marigold'].map((k) => [k, THEMES[k].name]);
const FAQ = [
  ['What does it cost?', 'Nothing. There is no plan, trial or account.'],
  ['Where is my data kept?', 'In this browser, on this device. Nothing is sent to a server. Save a backup from Settings often, because clearing browser data clears the app too.'],
  ['Does it file my GST return?', 'No. It prepares the tables and the e-invoice file for you to upload on the government portals. Have your accountant check them first.'],
  ['Can I use it outside India?', `Yes. There are ${Object.keys(CURRENCIES).length} currencies, and changing the country in Settings replaces GST with a single tax rate.`],
  ['Can I use two devices?', 'Yes, by moving a backup file between them. They do not sync by themselves.'],
  ['Are my PDFs uploaded?', 'No. Every PDF tool runs inside your browser.'],
];

const OTHER = Object.keys(TYPES).filter((k) => k !== 'invoice');
const POPULAR = ['merge', 'compress', 'edit', 'sign', 'pdf-to-word'].map((id) => TOOLS.find((t) => t.id === id));

function Fan() {
  const [i, setI] = useState(0); const [play, setPlay] = useState(() => !calm()); const [hold, setHold] = useState(false); const n = DESIGNS.length;
  useEffect(() => { if (!play || hold) return undefined; const t = setInterval(() => setI((x) => (x + 1) % n), 3400); return () => clearInterval(t); }, [play, hold, n]);
  const pick = (x) => { setI(x); setPlay(false); };
  return <div className="fan" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
    <div className="fan-in">{DESIGNS.map(([k, name], x) => { const p = (x - i + n) % n; const d = p > n / 2 ? p - n : p; return <img key={k} className={d === n / 2 ? 'away' : undefined} style={{ '--x': d, '--y': Math.abs(d), zIndex: 5 - Math.abs(d) }} src={`./previews/${k}.webp`} width="952" height="1347" alt={d ? '' : `Example tax invoice in the ${name} design`} aria-hidden={d !== 0} onClick={() => pick(x)} />; })}</div>
  </div>;
}
export function Landing() {
  return <div className="home"><Header />
    <section className="h-hero"><div className="wrap-in"><div className="h-copy"><h1>GST invoices your clients will take seriously</h1><p>Fill in one form, choose a design and send a clean PDF. Quotations, purchase bills, expenses and accounts are here when you need them.</p><div className="row wrap"><Link className="btn big ink" to="/edit/invoice/new">Create an invoice</Link><a className="btn big line-ink" href="#designs" onClick={(e) => { e.preventDefault(); document.getElementById('designs').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); }}>See the designs</a></div><p className="h-fine">Free. No account. Your data stays in your browser.</p></div><Fan /></div></section>
    <Live />

    <Themes />

    <section className="h-strip"><div className="wrap-in">
      <div><h2>More than invoices</h2><ul>{OTHER.map((k) => <li key={k}><Link to={`/edit/${k}/new`}>{TYPES[k].name}</Link></li>)}</ul></div>
      <div><h2>PDF tools, with nothing uploaded</h2><ul>{POPULAR.map((t) => <li key={t.id}><Link to={`/pdf/${t.id}`}>{t.name}</Link></li>)}<li><Link className="all" to="/pdf">All {TOOLS.length} tools <ArrowRight /></Link></li></ul></div>
    </div></section>

    <section className="h-sec tint"><div className="wrap-in h-split"><div><h2>Good to know before you start</h2></div><div className="h-faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown /></summary><p>{a}</p></details>)}</div></div></section>
    <section className="h-end"><div className="wrap-in"><h2>Send your first invoice today</h2><Link className="btn primary big" to="/edit/invoice/new">Start now <ArrowRight /></Link></div></section>
    <Footer /></div>;
}
