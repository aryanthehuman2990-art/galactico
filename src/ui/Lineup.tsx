import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { get } from '../core/data';
import { FORMATIONS, effective, fitClass, formation, suggest } from '../core/formations';
import type { GameState, Manager } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Shirt, useFrame } from './bits';
import { Face } from './Card';

export function Lineup({ s }: { s: GameState }) {
  const x = useSession(); const todo = s.managers.filter((m) => m.kind === 'human' && !m.ready); const [hand, setHand] = useState<string | null>(null);
  const local = s.mode === 'local'; const m = local ? todo[0] : x.me; const humans = s.managers.filter((q) => q.kind === 'human').length;
  if (!m) return <div className="center"><p>Waiting for the other managers to pick their teams.</p>{x.isHost && <Btn onClick={() => x.act({ t: 'kickoff' })}>Start round 1 now</Btn>}</div>;
  if (local && humans > 1 && hand !== m.id) return <div className="center handoff"><Shirt kit={m.kit} size={140} /><h1>{m.name}, you’re up</h1><p>Take the device and pick your formation.</p><Btn big onClick={() => setHand(m.id)}>Show my squad</Btn></div>;
  return <Editor key={m.id} s={s} m={m} />;
}
function Editor({ s, m }: { s: GameState; m: Manager }) {
  const x = useSession(); const [sel, setSel] = useState<number | null>(null); const players = useMemo(() => m.squad.map((e) => get(e.pid, s.settings.pool)), [m.squad]); const sug = useMemo(() => suggest(players), [players]);
  const f = formation(m.formation!); const line = m.lineup!.map((id) => players.find((p) => p.id === id)!); const ovr = line.reduce((a, p, i) => a + effective(p, f.slots[i].pos), 0) / 11; const best = sug[0];
  const xs = f.slots.slice(1).map((z) => z.x), lo = Math.min(...xs), hi = Math.max(...xs);
  const tap = (i: number) => { if (m.ready) return; if (sel === null) setSel(i); else { if (sel !== i) x.act({ t: 'swap', mid: m.id, a: sel, b: i }); setSel(null); } };
  const wait = s.managers.filter((q) => !q.ready); const off = line.filter((p, i) => fitClass(p, f.slots[i].pos) === 'bad').length; const act = useRef<HTMLButtonElement>(null); useEffect(() => { act.current?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, []);
  return <div className="lineup">
    <section className="line-pitch"><div className="pitch"><svg className="pitch-l" viewBox="0 0 68 78" preserveAspectRatio="none" aria-hidden="true"><path d="M1 1H67V77H1ZM1 26H67M14 77V60H54V77M24 77V70H44V77M25 60C28 55 40 55 43 60" /><circle cx="34" cy="26" r="9" /></svg>
      {line.map((p, i) => { const sl = f.slots[i]; const e = Math.round(effective(p, sl.pos)); return <motion.button layout type="button" key={p.id} className={`pl ${fitClass(p, sl.pos)}${sel === i ? ' sel' : ''}`} style={{ left: `${8 + sl.y * 0.84}%`, top: `${i === 0 ? 90.5 : 74 - ((sl.x - lo) / (hi - lo)) * 65}%` }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} onClick={() => tap(i)} aria-pressed={sel === i} aria-label={`${p.n}, playing ${sl.pos}, rated ${e} here`}><span className="pl-f"><Face p={p} /><b>{e}</b></span><span className="pl-n">{p.n.split(' ').slice(-1)[0]}</span><small>{sl.pos}</small></motion.button>; })}</div></section>
    <section className="line-side">
      <div className="line-h"><Shirt kit={m.kit} size={56} /><div><h1>{m.name}</h1><p>{sel === null ? 'Tap two players to swap them.' : `Swap ${line[sel].n} with…`}</p></div><div className="ovr"><b>{ovr.toFixed(1)}</b><small>team rating</small></div></div>
      {off > 0 && <p className="warn">{off === 1 ? 'One player is' : `${off} players are`} well out of position (red) and will play below their rating.</p>}
      <h3>Formation</h3><div className="forms" role="radiogroup" aria-label="Formation">{sug.map((q) => { const F = FORMATIONS.find((z) => z.id === q.id)!; const on = q.id === m.formation; return <button type="button" ref={on ? act : undefined} role="radio" aria-checked={on} disabled={m.ready} key={q.id} className={`form${on ? ' on' : ''}`} onClick={() => { setSel(null); x.act({ t: 'formation', mid: m.id, id: q.id }); }}><svg viewBox="0 0 60 48" aria-hidden="true">{F.slots.map((z, i) => <circle key={i} cx={6 + z.y * 0.48} cy={45 - z.x * 0.5} r="2.900" />)}</svg><span><b>{q.id}</b><small>{F.blurb}</small></span><em>{q.ovr.toFixed(1)}</em>{q.id === best.id && <i className="best">Best fit</i>}</button>; })}</div>
      <div className="line-go">{m.ready ? <><p className="waiting"><span className="spin" />Waiting for {wait.map((q) => q.name).join(', ')}</p><Btn tone="line" onClick={() => x.act({ t: 'ready', mid: m.id, on: false })}>Change my team</Btn>{x.isHost && <Btn onClick={() => x.act({ t: 'kickoff' })}>Start without waiting</Btn>}</> : <Btn big onClick={() => x.act({ t: 'ready', mid: m.id, on: true })}>Lock in {m.formation}{s.mode === 'online' && <small><Left at={s.lineupDeadline} /></small>}</Btn>}</div>
    </section>
  </div>;
}
function Left({ at }: { at: number }) { const x = useSession(); const r = useRef<HTMLSpanElement>(null); useFrame(() => { if (r.current) { const n = Math.max(0, Math.ceil((at - x.now()) / 1000)); const t = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} left`; if (r.current.textContent !== t) r.current.textContent = t; } }); return <span ref={r} />; }
