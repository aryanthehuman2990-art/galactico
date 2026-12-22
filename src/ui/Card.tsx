import { formBoost, photo } from '../core/data';
import type { Player, PoolId } from '../core/types';
import { Flag } from './bits';

export const tier = (p: Player) => (p.icon ? 'icon' : p.o >= 88 ? 'elite' : p.o >= 84 ? 'gold' : p.o >= 80 ? 'blue' : p.o >= 76 ? 'mint' : 'base');
export const LABELS = (p: Player) => (p.p === 'GK' ? ['Diving', 'Handling', 'Kicking', 'Reflexes', 'Speed', 'Position'] : ['Pace', 'Shooting', 'Passing', 'Dribbling', 'Defending', 'Physical']);
export function Face({ p, className = '' }: { p: Player; className?: string }) {
  const src = photo(p); const ini = p.n.split(/[\s-]+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return src ? <img className={`face ${className}`} src={src} alt={p.n} width={320} height={384} draggable={false} decoding="async" /> :
    <div className={`face none ${className}`} role="img" aria-label={`${p.n}, no photo available`}><svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMax slice"><circle cx="50" cy="46" r="21" /><path d="M8 120c2-32 18-46 42-46s40 14 42 46z" /></svg><span>{ini}</span></div>;
}
const season = (p: Player) => { if (!p.fs) return null; const [m, g, a, cs] = p.fs; if (p.p === 'GK' || (cs >= 0 && ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.p))) return cs >= 0 ? `${m} games, ${cs} clean sheet${cs === 1 ? '' : 's'}` : `${m} games`; return `${g} goal${g === 1 ? '' : 's'}, ${a} assist${a === 1 ? '' : 's'} in ${m}`; };
export function PlayerCard({ p, pool, className = '' }: { p: Player; pool?: PoolId; className?: string }) {
  const L = LABELS(p), b = pool === 'form' ? formBoost(p.f) : 0; const nm = p.n; const s = season(p);
  return <article className={`card t-${tier(p)} ${className}`} aria-label={`${p.n}, ${p.p}, rated ${p.o}`}>
    <div className="card-photo"><Face p={p} /></div>
    <div className="card-rate"><b>{p.o}</b><span>{p.p}</span>{b > 0 && <i>+{b} form</i>}</div>
    <div className="card-body">
      <h3 style={{ fontSize: `${Math.min(12.6, Math.max(6.2, 116 / nm.length))}cqw`, fontVariationSettings: `"wdth" ${nm.length > 15 ? 82 : nm.length > 10 ? 92 : 106}` }}>{nm}</h3>
      <p className="card-meta"><Flag nat={p.nat} /><span className="club">{p.c}</span>{p.a.length > 0 && <span className="alts">also {p.a.slice(0, 2).join(', ')}</span>}</p>
      <dl>{L.map((l, i) => <div key={l}><dt>{l}</dt><dd>{p.s[i]}</dd><i style={{ width: `${Math.max(4, (p.s[i] - 25) * 1.35)}%` }} /></div>)}</dl>
      <p className="card-form">{p.icon ? 'Icon, rated at his peak' : p.f !== undefined ? <><b>{p.f.toFixed(1)}</b> form{s ? `: ${s}` : ''}</> : 'No form data this season'}</p>
    </div>
  </article>;
}
export function Chip({ p, price, right }: { p: Player; price?: number; right?: string }) {
  return <div className={`chip t-${tier(p)}`}><Face p={p} /><span className="chip-o">{p.o}</span><span className="chip-n">{p.n}<small>{p.p}</small></span>{price !== undefined && <span className="chip-p">€{price}M</span>}{right && <span className="chip-p">{right}</span>}</div>;
}
