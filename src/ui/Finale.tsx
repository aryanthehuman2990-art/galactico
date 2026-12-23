import { motion } from 'motion/react';
import { useMemo } from 'react';
import { marketValue } from '../core/bots';
import { get, leagueName } from '../core/data';
import { scorers, season } from '../core/season';
import type { GameState } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Confetti, Shirt, eur } from './bits';
import { Face } from './Card';
import { nav } from './nav';
import { ord } from './Rounds';


export function Finale({ s }: { s: GameState }) {
  const x = useSession(); const z = season(s);
  const rank = [...s.managers].sort((a, b) => (a.id === z.champion ? -1 : b.id === z.champion ? 1 : z.points.get(b.id)!.total - z.points.get(a.id)!.total)); const w = rank[0];
  const aw = useMemo(() => {
    const all = new Map<string, { pid: number; key: string; g: number; a: number; r: number; n: number }>(); for (const st of [z.r1, z.r2, z.r3]) for (const q of scorers(st, 99, (k) => !!st.teams.get(k)!.mid)) { const k = `${q.key}.${q.pid}`; const e = all.get(k) ?? { pid: q.pid, key: q.key, g: 0, a: 0, r: 0, n: 0 }; e.g += q.g; e.a += q.a; e.r += q.r; e.n += q.n; all.set(k, e); }
    const l = [...all.values()]; const by = (f: (q: (typeof l)[0]) => number) => [...l].sort((a, b) => f(b) - f(a))[0]; const deals = s.managers.flatMap((m) => m.squad.map((e) => ({ m, e, p: get(e.pid, s.settings.pool), v: marketValue(s, get(e.pid, s.settings.pool)) }))); const steal = [...deals].sort((a, b) => b.v - b.e.price - (a.v - a.e.price))[0], big = [...deals].sort((a, b) => b.e.price - a.e.price)[0];
    const boot = by((q) => q.g), make = by((q) => q.a), star = by((q) => q.r / q.n); const M = (k: string) => s.managers.find((m) => m.id === k)!;
    return [{ t: 'Golden boot', pid: boot.pid, m: M(boot.key), v: `${boot.g} goals` }, { t: 'Playmaker', pid: make.pid, m: M(make.key), v: `${make.a} assists` }, { t: 'Player of the night', pid: star.pid, m: M(star.key), v: `${(star.r / star.n).toFixed(2)} average rating` }, { t: 'Bargain of the auction', pid: steal.p.id, m: steal.m, v: `${eur(steal.e.price)}, worth about ${eur(steal.v)}` }, { t: 'Record signing', pid: big.p.id, m: big.m, v: eur(big.e.price) }];
  }, []);
  return <div className="finale"><Confetti n={220} />
    <motion.div className="fin-top" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 13 }}><Shirt kit={w.kit} size={190} num={1} /><h1>{w.name} wins the night</h1><p className="lead">{z.points.get(w.id)!.total} points across three rounds</p></motion.div>
    <ol className="pts fin">{rank.map((m, i) => { const p = z.points.get(m.id)!; return <motion.li key={m.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.08 }}><span className="pn">{i + 1}</span><Shirt kit={m.kit} size={42} /><span><b>{m.name}</b><small>{leagueName(s.settings.league, s.settings.pool)} {ord(p.r1pos + 1)}, Champions League {p.r2reach.toLowerCase()}, World Cup {p.reach.toLowerCase()}</small></span><strong>{p.total}</strong></motion.li>; })}</ol>
    <h2>Awards</h2><div className="awards">{aw.map((a) => <div key={a.t} className="award"><Face p={get(a.pid, s.settings.pool)} /><div><small>{a.t}</small><b>{get(a.pid, s.settings.pool).n}</b><span>{a.v}</span><span className="who"><Shirt kit={a.m.kit} size={20} />{a.m.name}</span></div></div>)}</div>
    <div className="row fin-l"><Btn tone="soft" onClick={() => nav.open({ k: 'history' })}>Every match</Btn><Btn tone="soft" onClick={() => nav.open({ k: 'tables' })}>Final tables</Btn><Btn tone="soft" onClick={() => nav.open({ k: 'history', tab: 'past' })}>Past games</Btn></div>
    {x.isHost ? <Btn big onClick={() => x.act({ t: 'again' })}>Play again<small>Same managers, new auction</small></Btn> : <p className="waiting"><span className="spin" />Waiting for the host to start another game</p>}</div>;
}
