import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TEMPLATES, THEMES } from '../pdf/templates';

const LIST = Object.entries(THEMES);
/** Every theme as a real preview: choose a small one to see it large, then start an invoice with it. */
export function Themes() {
  const [[on, before], set] = useState(['cobalt', null]); const t = THEMES[on]; const pick = (k) => k !== on && set([k, on]);
  const warm = (k) => { new Image().src = `./previews/${k}.webp`; };
  return <section className="h-sec themes" id="designs" style={{ '--c': t.accent }}><div className="wrap-in">
    <div className="h-head" data-rv=""><h2>Pick from {LIST.length} invoice themes</h2><p>Each preview is a real PDF from the app. Choose a theme, then change its colour whenever you like.</p></div>
    <div className="th-box" data-rv=""><div className="th-stage">{[before, on].filter(Boolean).map((k) => <img key={k} className={k === on ? 'th-new' : 'th-old'} src={`./previews/${k}.webp`} width="952" height="1347" loading={before ? 'eager' : 'lazy'} alt={k === on ? `Example tax invoice in the ${THEMES[k].name} theme` : ''} />)}</div>
      <div className="th-side"><div className="th-now"><div aria-live="polite" key={on}><h3>{t.name}</h3><p>{t.note}</p></div><Link className="btn primary big" to={`/edit/invoice/new?design=${on}`}>Use this theme <ArrowRight /></Link></div>
        <div className="th-grid" role="group" aria-label="Invoice themes">{LIST.map(([k, x]) => <button type="button" key={k} aria-pressed={k === on} title={`${TEMPLATES[x.template]} layout`} style={{ '--t': x.accent }} onPointerEnter={() => warm(k)} onFocus={() => warm(k)} onClick={() => pick(k)}><span><img src={`./previews/small/${k}.webp`} width="240" height="340" loading="lazy" alt="" /></span>{x.name}</button>)}</div></div></div>
  </div></section>;
}
