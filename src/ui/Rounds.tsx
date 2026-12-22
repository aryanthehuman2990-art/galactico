import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { get } from '../core/data';
import { matchTime, stageOf, watchable } from '../core/game';
import { kitOf } from '../core/kits';
import type { MatchResult, TeamSheet } from '../core/match';
import { outcome } from '../core/match';
import { KO, r2Points, reachOf, REACH, scorers, season, table, type Fixture, type Stage } from '../core/season';
import type { GameState } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Confetti, Flag, Shirt, useFrame } from './bits';
import { Face } from './Card';
import { eventAt, PitchView } from './pitch';
import { buzz, sfx } from './sound';

const NAMES = { r1: 'The League', r2: 'Champions League night', r3: 'The World Cup' };
const next1 = (s: GameState) => { const st = stageOf(s), r = s.round!; return r.md + 1 < st.days.length ? st.labels[r.md + 1] : null; };
export function Rounds({ s }: { s: GameState }) { const r = s.round; if (!r) return null; const k = `${s.phase}-${r.stage}-${r.md}`; return <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22 }}>{r.stage === 'intro' ? <Intro s={s} /> : r.stage === 'play' ? <Play s={s} /> : r.stage === 'results' ? <Results s={s} /> : <Wrap s={s} />}</motion.div>; }
function Go({ label, sub, act }: { label: string; sub?: string; act?: () => void }) { const x = useSession(); const h = x.s!.managers.find((m) => m.client === x.s!.hostClient); return x.isHost ? <Btn big onClick={act ?? (() => x.act({ t: 'next' }))}>{label}{sub && <small>{sub}</small>}</Btn> : <p className="waiting"><span className="spin" />Waiting for {h?.name ?? 'the host'} to continue</p>; }
export function Badge({ t, size = 30 }: { t: TeamSheet; size?: number }) { return <span className="badge"><Shirt kit={t.kit} size={size} />{t.flag && size >= 34 && <Flag nat={t.flag} w={Math.round(size * 0.42)} />}</span>; }

function Intro({ s }: { s: GameState }) {
  const st = stageOf(s); const ours = [...st.teams.values()].filter((t) => t.mid); const n = s.phase === 'r1' ? 1 : s.phase === 'r2' ? 2 : 3;
  useEffect(() => { sfx.whistle(); }, []);
  const txt = { r1: ours.length <= 3 ? 'You all play each other, home and away. Bragging rights start here.' : 'You all play each other once. Bragging rights start here.', r2: `Your teams join 36 clubs in the league phase. Eight matches each, one big table.`, r3: 'Thirty-two teams, eight groups. The top two go through, then it’s knockouts all the way to the final.' }[s.phase as 'r1'];
  const top = [...st.teams.values()].filter((t) => !t.mid).sort((a, b) => b.ovr - a.ovr).slice(0, 8);
  return <div className={`intro i-${s.phase}`}><motion.span className="intro-n" initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 130, damping: 16 }}>{n}</motion.span><h1>{NAMES[s.phase as 'r1']}</h1><p className="lead">{txt}</p>
    <div className="intro-t">{ours.map((t, i) => <motion.div key={t.key} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12 + i * 0.06, type: 'spring', stiffness: 200, damping: 20 }}><Shirt kit={t.kit} size={74} num={t.ovr} /><b>{t.name}</b><small>{t.formation}</small></motion.div>)}</div>
    {top.length > 0 && <div className="intro-r"><p>Teams to beat</p><div>{top.map((t) => <span key={t.key}><Badge t={t} size={28} />{t.name}<b>{t.ovr}</b></span>)}</div><p className="mutedp">Making way for you: {st.replaced.join(', ')}.</p></div>}
    <Go label={`Play ${st.labels[0].toLowerCase()}`} /></div>;
}
function Play({ s }: { s: GameState }) {
  const x = useSession(); const st = stageOf(s), r = s.round!; const fx = useMemo(() => watchable(s, r.md), [s.phase, r.md]); const mine = fx.findIndex((f) => x.me && (f.h === x.me.id || f.a === x.me.id)); const [i, setI] = useState(Math.max(0, mine)); const f = fx[Math.min(i, fx.length - 1)];
  const [, bump] = useState(0); const t = useRef(0); const sig = useRef('');
  useFrame(() => { t.current = Math.max(0, matchTime(r.clock, x.now())); const q = fx.map((g) => st.results.get(g.id)!).map((m) => goalsBy(m, t.current).join()).join('|'); if (q !== sig.current) { sig.current = q; bump((n) => n + 1); } });
  return <div className="play"><div className="play-m">
    {fx.length > 1 && <div className="tabs" role="tablist" aria-label="Matches">{fx.map((g, k) => { const m = st.results.get(g.id)!, a = st.teams.get(g.h)!, b = st.teams.get(g.a)!; const sc = goalsBy(m, t.current); return <button type="button" role="tab" aria-selected={k === i} key={g.id} className={k === i ? 'on' : ''} onClick={() => { sfx.tap(); setI(k); }}><Shirt kit={a.kit} size={22} /><span>{tag(a)}</span><b>{sc[0]}-{sc[1]}</b><span>{tag(b)}</span><Shirt kit={b.kit} size={22} /></button>; })}</div>}
    <Match key={f.id} s={s} f={f} st={st} label={st.labels[r.md]} /></div>
    <div className="ctl">{x.isHost ? <><div className="seg" role="radiogroup" aria-label="Playback speed">{[1, 2, 4].map((v) => <button type="button" role="radio" aria-checked={r.clock.speed === v} className={r.clock.speed === v ? 'on' : ''} key={v} onClick={() => { sfx.tap(); x.act({ t: 'speed', v }); }}>{v}x</button>)}</div><Btn tone="line" onClick={() => x.act({ t: 'pauseMatch', on: !r.clock.paused })}>{r.clock.paused ? 'Play' : 'Pause'}</Btn><Btn tone="line" onClick={() => x.act({ t: 'skip' })}>Skip to results</Btn></> : <p className="mutedp">The host controls playback.</p>}</div></div>;
}
const tag = (t: TeamSheet) => (t.mid ? (t.name.length > 9 ? t.name.slice(0, 8) + '…' : t.name) : t.short);
const goalsBy = (m: MatchResult, t: number): [number, number] => { const g: [number, number] = [0, 0]; for (const e of m.events) { if (e.t + e.d > t) break; if (e.r === 'goal' && e.k !== 'spot') g[e.side]++; } return g; };
const say = (T: [TeamSheet, TeamSheet], m: MatchResult, t: number) => {
  const out: { id: number; min: number; txt: string; big?: boolean; side: number }[] = [];
  m.events.forEach((e, id) => {
    if (e.t + e.d * 0.9 > t) return; const n = T[e.side].men[e.i]?.n, o = T[1 - e.side].men; const S = e.k === 'shot' || e.k === 'head' || e.k === 'fk' || e.k === 'pen';
    let x = ''; if (S && e.r === 'goal') { const g = m.goals.find((q) => q.side === e.side && q.i === e.i && q.min === e.min); x = e.k === 'pen' ? `${n} scores the penalty!` : e.k === 'fk' ? `${n} bends in the free kick!` : e.k === 'head' ? `${n} heads it in${g?.as !== undefined ? ` from ${T[e.side].men[g.as].n}’s cross` : ''}!` : `${n} scores${g?.as !== undefined ? `, set up by ${T[e.side].men[g.as].n}` : ''}!`; }
    else if (S && e.r === 'save') x = `${o[0].n} saves from ${n}`; else if (S && e.r === 'wide') x = `${n} ${e.k === 'head' ? 'heads' : 'shoots'} wide`; else if (S && e.r === 'block') x = `${o[e.j].n} blocks ${n}’s shot`;
    else if (e.k === 'tackle' && e.r === 'foul') x = `${o[e.def!].n} fouls ${n}`; else if (e.k === 'tackle') x = `${o[e.def!].n} wins it off ${n}`; else if (e.k === 'cut' && e.xg === undefined && id % 2) x = `${o[e.def!].n} reads the pass`; else if (e.k === 'corner') x = `Corner, ${n} swings it in`;
    else if (e.k === 'spot') x = `${n} ${e.r === 'goal' ? 'scores' : e.r === 'save' ? 'is saved' : 'misses'}`; else if (e.k === 'whistle') x = { KO: '', HT: 'Half time', FT: 'Full time', ET: 'Extra time', AET: 'Full time', PENS: 'Penalties' }[e.note!];
    if (x) out.push({ id, min: e.min, txt: x, big: e.r === 'goal' && e.k !== 'spot', side: e.k === 'whistle' ? -1 : e.k === 'tackle' || e.k === 'cut' || (S && e.r !== 'goal' && e.r !== 'wide') ? 1 - e.side : e.side });
  }); return out;
};
function Match({ s, f, st, label }: { s: GameState; f: Fixture; st: Stage; label: string }) {
  const x = useSession(); const m = st.results.get(f.id)!, T = useMemo(() => [st.teams.get(f.h)!, st.teams.get(f.a)!] as [TeamSheet, TeamSheet], [f.id]); const cv = useRef<HTMLCanvasElement>(null), pv = useRef<PitchView | null>(null), clk = useRef<HTMLElement>(null); const [ix, setIx] = useState(-1); const tr = useRef(0), key = useRef('');
  useEffect(() => { pv.current = new PitchView(cv.current!, m, T, (e) => { if (e.k === 'pass' || e.k === 'long') sfx.kick(); if (e.k === 'whistle') sfx.whistle(e.note === 'FT' || e.note === 'AET'); }); }, [f.id]);
  const c = s.round!.clock; const cRef = useRef(c); cRef.current = c;
  useFrame(() => { const t = Math.min(m.dur - 0.01, Math.max(0, matchTime(cRef.current, x.now()))); tr.current = t; if (!pv.current) return; const fr = pv.current.draw(t); const done = fr.gap || t > fr.ev!.t + fr.ev!.d * 0.9; const k = `${fr.idx}${done}`; const min = `${fr.ev!.min}′`; if (clk.current && clk.current.textContent !== min) clk.current.textContent = min;
    if (k !== key.current) { const was = key.current; key.current = k; setIx(fr.idx * 2 + (done ? 1 : 0)); if (was && done) { if (fr.ev!.r === 'goal') { if (fr.ev!.k === 'spot') sfx.bid(6); else { sfx.goal(); buzz([60, 40, 120]); } } else if (fr.ev!.r === 'save' || fr.ev!.r === 'wide') sfx.ooh(); } } });
  const t = tr.current; const sc = goalsBy(m, t); const lines = useMemo(() => say(T, m, t), [ix]); const cur = m.events[eventAt(m, t)]; const over = t >= cur.t + cur.d; const goal = cur.r === 'goal' && cur.k !== 'spot' && over; const scorer = goal ? T[cur.side].men[cur.i] : null;
  const pens = m.events.filter((e) => e.k === 'spot' && e.t + e.d <= t); const inPens = pens.length > 0 || cur.note === 'PENS'; const pool = s.settings.pool;
  const sh = [0, 1].map((sd) => m.events.filter((e) => e.xg !== undefined && e.side === sd && e.t + e.d <= t)); const hold = [0, 0]; for (const e of m.events) { if (e.t > t) break; if (e.k !== 'whistle') hold[e.side] += e.d; } const ps = Math.round((100 * hold[0]) / Math.max(0.01, hold[0] + hold[1]));
  const note = cur.k === 'whistle' && cur.note !== 'KO' ? { HT: 'Half time', FT: 'Full time', ET: 'Extra time', AET: 'Full time', PENS: 'Penalties' }[cur.note as 'HT'] + (m.pens && pens.length && cur.note !== 'PENS' ? `. ${T[outcome(m) as 0 | 1].name} win on penalties` : '') : null;
  const facePl = scorer && T[cur.side].mid ? get(scorer.pid, pool) : null;
  return <div className="match">
    <div className="board"><div className="bt"><Badge t={T[0]} size={40} /><b>{T[0].name}</b></div><div className="bs"><strong>{sc[0]}<i>-</i>{sc[1]}</strong><span><b ref={clk as any}>0′</b> {label}</span></div><div className="bt r"><Badge t={T[1]} size={40} /><b>{T[1].name}</b></div></div>
    {inPens && <div className="pens" aria-label="Penalty shootout">{[0, 1].map((sd) => <span key={sd}>{pens.filter((e) => e.side === sd).map((e, i) => <i key={i} className={e.r === 'goal' ? 'in' : 'out'} />)}</span>)}</div>}
    <div className="turf"><canvas ref={cv} role="img" aria-label={`${T[0].name} against ${T[1].name}, animated`} />
      <AnimatePresence>{goal && scorer && <motion.div key={'g' + cur.t} className={`goal${facePl ? '' : ' plain'}`} style={{ '--ga': kitOf(T[cur.side].kit).a } as any} initial={{ x: '-110%' }} animate={{ x: 0 }} exit={{ x: '110%' }} transition={{ type: 'spring', stiffness: 220, damping: 25 }}>{facePl && <Face p={facePl} />}<div><strong>Goal!</strong><b>{scorer.n}</b><small>{T[cur.side].name}, {cur.min}′</small></div></motion.div>}
        {note && <motion.div key={note} className="call" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>{note}</motion.div>}</AnimatePresence></div>
    <div className="feed"><ul className="mstats"><li><b>{sh[0].length}</b><span>Shots</span><b>{sh[1].length}</b></li><li><b>{sh[0].filter((e) => e.r === 'goal' || e.r === 'save').length}</b><span>On target</span><b>{sh[1].filter((e) => e.r === 'goal' || e.r === 'save').length}</b></li><li><b>{ps}%</b><span>Possession</span><b>{100 - ps}%</b></li></ul>
      <ol className="lines">{lines.slice(-7).reverse().map((l) => <motion.li layout="position" key={l.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} className={l.big ? 'big' : ''}><small>{l.min}′</small>{l.side >= 0 && <Shirt kit={T[l.side].kit} size={18} />}<span>{l.txt}</span></motion.li>)}</ol></div>
  </div>;
}
export function Score({ st, f, pool, open }: { st: Stage; f: Fixture; pool: GameState['settings']['pool']; open?: boolean }) {
  const m = st.results.get(f.id)!, a = st.teams.get(f.h)!, b = st.teams.get(f.a)!; const w = outcome(m); const [ex, set] = useState(false); const mo = m.motm, mt = (mo.side ? b : a), mp = mt.men[mo.i]; void pool;
  const g = (sd: 0 | 1) => { const by = new Map<number, string[]>(); m.goals.filter((q) => q.side === sd).forEach((q) => by.set(q.i, [...(by.get(q.i) ?? []), `${q.min}′${q.pen ? ' pen' : ''}`])); return [...by].map(([i, l]) => <span key={i}>{(sd ? b : a).men[i].n} {l.join(', ')}</span>); };
  return <div className={`score${a.mid || b.mid ? ' ours' : ''}`}><button type="button" onClick={() => set(!ex)} aria-expanded={ex || !!open}><span className={`st${w === 1 ? ' lost' : ''}`}><Badge t={a} size={26} />{a.name}</span><strong>{m.score[0]}-{m.score[1]}{m.pens && <small>({m.pens[0]}-{m.pens[1]} pens)</small>}{m.aet && !m.pens && <small>(aet)</small>}</strong><span className={`st r${w === 0 ? ' lost' : ''}`}><Badge t={b} size={26} />{b.name}</span></button>
    {(open || ex) && <div className="score-x"><div>{g(0)}</div><div>{g(1)}</div><p>Player of the match: {mp.n} ({mt.name}), {m.ratings[mo.side][mo.i].toFixed(1)}</p>{ex && <p>Shots {m.shots[0]} to {m.shots[1]}, xG {m.xg[0].toFixed(1)} to {m.xg[1].toFixed(1)}, possession {m.poss[0]}% to {m.poss[1]}%</p>}</div>}</div>;
}
export function Table({ s, st, md, group, cut }: { s: GameState; st: Stage; md: number; group?: number; cut?: number[] }) {
  const x = useSession(); const keys = group !== undefined ? st.groups![group] : [...st.teams.keys()]; const rows = table(keys, st, md, group);
  return <table className="tbl"><thead><tr><th /><th className="l">Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>{rows.map((r, i) => { const t = st.teams.get(r.key)!; return <tr key={r.key} className={`${t.mid ? 'ours' : ''}${t.mid && t.mid === x.me?.id ? ' me' : ''}${cut?.includes(i + 1) ? ' cut' : ''}`}><td>{i + 1}</td><td className="l"><span className="tn"><Badge t={t} size={22} /><span>{t.name}</span></span></td><td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td><td>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td><td><b>{r.pts}</b></td></tr>; })}</tbody></table>;
}
function Bracket({ st, md }: { st: Stage; md: number }) {
  return <div className="bracket">{KO.map((k, i) => { const day = i + 3 <= md ? st.days[i + 3] : null; return <div key={k} className="br-c"><h3>{k}</h3>{Array.from({ length: 8 >> i }, (_, j) => { const f = day?.[j]; if (!f) return <div className="tie tbd" key={j}><span>To be decided</span></div>; const m = st.results.get(f.id)!, w = outcome(m); return <div className={`tie${st.teams.get(f.h)!.mid || st.teams.get(f.a)!.mid ? ' ours' : ''}`} key={j}>{[f.h, f.a].map((q, z) => <span key={q} className={w === z ? 'w' : 'l'}><Badge t={st.teams.get(q)!} size={20} /><em>{st.teams.get(q)!.name}</em><b>{m.score[z]}{m.pens && <small> ({m.pens[z]})</small>}</b></span>)}</div>; })}</div>; })}</div>;
}
function Results({ s }: { s: GameState }) {
  const x = useSession(); const st = stageOf(s), r = s.round!, day = st.days[r.md]; const ours = watchable(s, r.md), rest = day.filter((f) => !ours.includes(f)); const [all, setAll] = useState(false); const ko = s.phase === 'r3' && r.md >= 3; const n = next1(s); const pool = s.settings.pool; const me = x.me?.id;
  const myGroup = s.phase === 'r3' ? st.groups!.map((g, i) => ({ g, i })).filter((q) => q.g.some((k) => st.teams.get(k)!.mid)) : [];
  const upcoming = n ? watchable(s, r.md + 1).length : 0; const sorted = [...ours].sort((a, b) => Number(b.h === me || b.a === me) - Number(a.h === me || a.a === me));
  const final = ko && r.md === 6; const champ = final ? st.teams.get(outcome(st.results.get(day[0].id)!) === 0 ? day[0].h : day[0].a)! : null;
  useEffect(() => { if (champ) sfx.fanfare(); }, []);
  return <div className="results">{champ && <div className="champ"><Confetti /><Shirt kit={champ.kit} size={110} /><h1>{champ.name} win the World Cup</h1></div>}<h1 className={champ ? 'hid' : ''}>{st.labels[r.md]}</h1>
    <div className="res-g"><section>{!ours.length && <p className="note">None of your teams are still in it. Here’s how the rest played out.</p>}{sorted.map((f) => <Score key={f.id} st={st} f={f} pool={pool} open />)}
      {rest.length > 0 && (ours.length ? <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Hide other results' : `Show ${rest.length} other result${rest.length === 1 ? '' : 's'}`}</button> : null)}{(all || !ours.length) && <div className="rest">{rest.map((f) => <Score key={f.id} st={st} f={f} pool={pool} />)}</div>}</section>
      <section>{s.phase === 'r1' && <Table s={s} st={st} md={r.md} />}{s.phase === 'r2' && <><p className="key"><i className="k1" />Top 8 <i className="k2" />9 to 24</p><Table s={s} st={st} md={r.md} cut={[8, 24]} /></>}{s.phase === 'r3' && !ko && myGroup.map((q) => <div key={q.i} className="grp"><h3>Group {'ABCDEFGH'[q.i]}</h3><Table s={s} st={st} md={r.md} group={q.i} cut={[2]} /></div>)}{ko && <Bracket st={st} md={r.md} />}</section></div>
    <div className="foot"><Go label={n ? (upcoming ? `Play ${n.toLowerCase()}` : `See ${n.toLowerCase()} results`) : 'See how the round finished'} />{x.isHost && n && <button type="button" className="link" onClick={() => x.act({ t: 'skipRound' })}>Skip to the end of this round</button>}</div></div>;
}
function Wrap({ s }: { s: GameState }) {
  const z = season(s), st = stageOf(s); const id = s.phase as 'r1' | 'r2' | 'r3'; const rows = s.managers.map((m) => ({ m, p: z.points.get(m.id)! })); const tot = (p: (typeof rows)[0]['p']) => p.r1 + (id !== 'r1' ? p.r2 : 0) + (id === 'r3' ? p.r3 : 0); rows.sort((a, b) => tot(b.p) - tot(a.p) || a.p[`r${id === 'r1' ? 1 : 2}pos` as 'r1pos'] - b.p[`r${id === 'r1' ? 1 : 2}pos` as 'r1pos']);
  const top = scorers(st, 99, (k) => !!st.teams.get(k)!.mid).slice(0, 5); const where = (p: (typeof rows)[0]['p'], k: string) => (id === 'r1' ? ord(p.r1pos + 1) : id === 'r2' ? ord(p.r2pos + 1) : REACH[reachOf(st, k)]);
  const champ = id === 'r3' ? null : st.teams.get(table([...st.teams.keys()], st, 99)[0].key)!;
  return <div className="wrap"><h1>{NAMES[id]}: final standings</h1>{champ && <p className="lead"><Shirt kit={champ.kit} size={30} /> {champ.name} finish top{champ.mid ? '' : ' of the table'}.</p>}
    <div className="res-g"><section><h3>Points on the night</h3><ol className="pts">{rows.map((r, i) => <motion.li key={r.m.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07 }}><span className="pn">{i + 1}</span><Shirt kit={r.m.kit} size={42} /><span><b>{r.m.name}</b><small>{where(r.p, r.m.id)}</small></span><em>+{r.p[id]}</em><strong>{tot(r.p)}</strong></motion.li>)}</ol>{id === 'r2' && <p className="mutedp">Winner {r2Points(0)}, top eight {r2Points(3)}, 9th to 16th {r2Points(9)}, 17th to 24th {r2Points(17)}, below that {r2Points(30)}.</p>}</section>
      <section><h3>Your top scorers</h3><ul className="tops">{top.map((q) => { const p = get(q.pid, s.settings.pool), t = st.teams.get(q.key)!; return <li key={q.key + q.i}><Face p={p} /><span><b>{p.n}</b><small>{t.name}</small></span><em>{q.g}<small>goals</small></em><em>{q.a}<small>assists</small></em></li>; })}</ul>{id !== 'r3' && <details><summary>Full table</summary><Table s={s} st={st} md={99} cut={id === 'r2' ? [8, 24] : undefined} /></details>}</section></div>
    <div className="foot"><Go label={id === 'r1' ? 'On to the Champions League' : id === 'r2' ? 'On to the World Cup' : 'Crown the champion'} /></div></div>;
}
export const ord = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
if (location.search.includes('debug')) (window as any).kbs = { stageOf, watchable };
