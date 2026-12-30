import { useEffect, useRef, useState } from 'react';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A number that runs from its last value to the new one. */
export function Count({ value, format }) {
  const [shown, set] = useState(() => (calm() ? value : 0)); const last = useRef(shown);
  useEffect(() => {
    if (calm() || document.hidden) { last.current = value; set(value); return undefined; }
    const from = last.current; const t0 = performance.now(); let id;
    const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 650)); const v = k === 1 ? value : from + (value - from) * (1 - (1 - k) ** 4); last.current = v; set(v); if (k < 1) id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [value]);
  return <span className="num">{format(shown)}</span>;
}
