import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, FileText, Link2, Mail, MessageCircle, Pause, Play } from 'lucide-react';
import { Footer, Header } from '../header';
import { Count, calm, useReveal } from '../motion';
import { CATS, TOOLS } from '../pdf/tools';
import { CURRENCIES, fmt } from '../lib/money';

const DESIGNS = [['studio', 'Studio', 'A clean default for services'], ['banner', 'Banner', 'Your colour across the top'], ['ledger', 'Ledger', 'Serif type and a ruled grid'], ['minimal', 'Minimal', 'Black ink and white space'], ['margin', 'Margin', 'A coloured spine on the left'], ['compact', 'Compact', 'Fits long item lists']];
const FAQ = [
  ['What does it cost?', 'Nothing. There is no plan, trial or account.'],
  ['Where is my data kept?', 'In this browser, on this device. Nothing is sent to a server. Save a backup from Settings often, because clearing browser data clears the app too.'],
  ['Does it file my GST return?', 'No. It prepares the tables and the e-invoice file for you to upload on the government portals. Have your accountant check them first.'],
  ['Can I use it outside India?', `Yes. There are ${Object.keys(CURRENCIES).length} currencies, and changing the country in Settings replaces GST with a single tax rate.`],
  ['Can I use two devices?', 'Yes, by moving a backup file between them. They do not sync by themselves.'],
  ['Are my PDFs uploaded?', 'No. Every PDF tool runs inside your browser.'],
];
const inr = (v) => fmt(v, 'INR'); const rv = (i = 0) => ({ 'data-rv': '', style: { '--d': `${i * 80}ms` } });

function Deck() {
  const [i, setI] = useState(0); const [play, setPlay] = useState(() => !calm()); const [hold, setHold] = useState(false); const n = DESIGNS.length;
  useEffect(() => { if (!play || hold) return undefined; const t = setInterval(() => setI((x) => (x + 1) % n), 3400); return () => clearInterval(t); }, [play, hold, n]);
  return <div className="deck" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
    <div className="deck-in">{DESIGNS.map(([k, name], x) => { const p = (x - i + n) % n; return <img key={k} className={`p${p}`} src={`./previews/${k}.webp`} width="952" height="1347" alt={p ? '' : `Example tax invoice in the ${name} design`} aria-hidden={p > 0} />; })}
      <div className="paid"><i><Check /></i><div><b>{inr(202280)}</b><span>Example payment, by UPI</span></div></div></div>
    <div className="deck-nav">{DESIGNS.map(([k, name], x) => <button type="button" key={k} aria-pressed={x === i} onClick={() => { setI(x); setPlay(false); }}>{name}</button>)}<button type="button" className="pp" aria-label={play ? 'Pause the slideshow' : 'Play the slideshow'} onClick={() => setPlay(!play)}>{play ? <Pause /> : <Play />}</button></div>
  </div>;
}
function Gst() {
  const [amt, setAmt] = useState('50000'); const [rate, setRate] = useState(18); const [same, setSame] = useState(true); const base = Math.min(1e10, Math.max(0, Number(amt) || 0)); const tax = Math.round(base * rate) / 100; const half = Math.round(tax * 50) / 100;
  const rows = same ? [['CGST', rate / 2, half], ['SGST', rate / 2, tax - half]] : [['IGST', rate, tax]];
  return <div className="calc" data-rv=""><div className="calc-in"><label><span>Amount before tax</span><div className="amt"><b>₹</b><input inputMode="decimal" value={amt} aria-label="Amount before tax" onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} /></div></label>
    <div><span>GST rate</span><div className="seg">{[5, 18, 40].map((r) => <button type="button" key={r} aria-pressed={r === rate} onClick={() => setRate(r)}>{r}%</button>)}</div></div>
    <div><span>Your client is in</span><div className="seg"><button type="button" aria-pressed={same} onClick={() => setSame(true)}>Your state</button><button type="button" aria-pressed={!same} onClick={() => setSame(false)}>Another state</button></div></div></div>
    <div className="calc-out"><div><span>Taxable value</span><Count value={base} format={inr} /></div>{rows.map(([l, r, v]) => <div key={l} className="tax"><span>{l} at {r}%</span><Count value={v} format={inr} /></div>)}<div className="tot"><span>Invoice total</span><Count value={base + tax} format={inr} /></div></div></div>;
}
function Tools() {
  const [cat, setCat] = useState('organize');
  return <><div className="h-tabs" role="group" aria-label="Kind of tool" data-rv="">{CATS.map(([k, n]) => <button type="button" key={k} aria-pressed={k === cat} onClick={() => setCat(k)}>{n}</button>)}</div><div className="h-tools" key={cat}>{TOOLS.filter((t) => t.cat === cat).map((t, i) => <Link key={t.id} to={`/pdf/${t.id}`} className="card tool" style={{ '--d': `${i * 45}ms` }}><span className="tico"><t.icon /></span><h3>{t.name}</h3><p>{t.desc}</p></Link>)}</div><p className="h-more"><Link to="/pdf">See all {TOOLS.length} PDF tools <ArrowRight /></Link></p></>;
}
export function Landing() {
  const ref = useReveal();
  return <div className="home" ref={ref}><Header />
    <section className="h-hero"><div className="wrap-in"><div className="h-copy"><h1>GST invoices your clients will <em>take seriously</em></h1><p>Fill in one form, choose a design and send a clean PDF. Quotations, purchase bills, expenses and accounts are here when you need them.</p><div className="row wrap"><Link className="btn gold big" to="/edit/invoice/new">Create an invoice</Link><a className="btn big clear" href="#designs" onClick={(e) => { e.preventDefault(); document.getElementById('designs').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); }}>See the designs</a></div><p className="h-fine">Free. No account. Your data stays in your browser.</p></div><Deck /></div></section>

    <section className="h-sec"><div className="wrap-in"><div className="h-head" data-rv=""><h2>From first quote to closed books</h2><p>Each step fills in the next one, so nothing is typed twice.</p></div><div className="bento">
      <Link to="/edit/quotation/new" className="b-card wide" {...rv(0)}><div className="b-art conv"><span><FileText />QUO-0018<small>Accepted</small></span><i><ArrowRight /></i><span className="on"><FileText />INV-0042<small>Ready to send</small></span></div><h3>Quote, then convert</h3><p>When the client agrees, a quotation or proforma becomes an invoice in one click.</p></Link>
      <Link to="/edit/invoice/new" className="b-card gold" {...rv(1)}><div className="b-art send"><span><MessageCircle />WhatsApp</span><span><Mail />Email</span><span><Link2 />Private link</span></div><h3>Send it your way</h3><p>Share the PDF or a link that opens without an account.</p></Link>
      <Link to="/docs/invoice" className="b-card navy" {...rv(0)}><div className="b-art pay"><div><span>Received</span><b>₹1,20,000</b></div><div className="track"><i /></div><div><span>Still to come</span><b>₹82,280</b></div></div><h3>Get paid in full</h3><p>The UPI code carries the exact balance. Record part payments and TDS, and send a reminder when it is late.</p></Link>
      <Link to="/reports" className="b-card wide" {...rv(1)}><div className="b-art graph" aria-hidden="true">{[38, 52, 44, 68, 60, 82, 74, 100].map((h, i) => <i key={i} style={{ '--h': `${h}%`, '--d': `${200 + i * 60}ms` }} />)}</div><h3>Close the month</h3><p>Bills, expenses and stock sit in the same books. Read profit and loss, ageing and GST tables, then match them to your bank.</p></Link>
    </div></div></section>

    <section className="h-sec tint" id="designs"><div className="wrap-in"><div className="h-head" data-rv=""><h2>Six designs, all in your colour</h2><p>These are real files from the app, using example data. Choose one to start with it.</p></div><div className="h-designs">{DESIGNS.map(([k, n, d], i) => <Link key={k} to={`/edit/invoice/new?design=${k}`} {...rv(i % 3)}><div className="shot"><img src={`./previews/${k}.webp`} width="952" height="1347" loading="lazy" alt={`${n} invoice design`} /><span className="btn gold">Use this design</span></div><b>{n}</b><span>{d}</span></Link>)}</div></div></section>

    <section className="h-sec h-ink"><div className="wrap-in h-split"><div data-rv=""><h2>Try the GST part now</h2><p>Change the amount, the rate or the state. The app does the same on every invoice, checks GSTINs as you type, and builds the return tables for you.</p><Link className="btn clear" to="/reports">Open GST reports</Link></div><Gst /></div></section>

    <section className="h-sec"><div className="wrap-in"><div className="h-head" data-rv=""><h2>PDF tools that keep files on your computer</h2><p>Merge, sign, compress or convert. Nothing is uploaded, whatever the file.</p></div><Tools /></div></section>

    <section className="h-sec tint"><div className="wrap-in h-split"><div data-rv=""><h2>Good to know before you start</h2></div><div className="h-faq">{FAQ.map(([q, a], i) => <details key={q} {...rv(i)}><summary>{q}<ChevronDown /></summary><p>{a}</p></details>)}</div></div></section>
    <section className="h-end"><div className="wrap-in" data-rv=""><h2>Send your first invoice today</h2><Link className="btn primary big" to="/edit/invoice/new">Start now <ArrowRight /></Link></div></section>
    <Footer /></div>;
}
