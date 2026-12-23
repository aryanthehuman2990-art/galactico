import { useEffect, useMemo, useRef, useState } from 'react';
import { get, group } from '../core/data';
import { formation } from '../core/formations';
import { matchTime } from '../core/game';
import { outcome } from '../core/match';
import { scorers, type Fixture, type Stage } from '../core/season';
import type { Clock, GameState, Manager } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Shirt, eur, useFrame } from './bits';
import { Chip } from './Card';
import { Badge, Bracket, Match, ord, Score, Table } from './Rounds';
import { dropNight, nav, nights, ROUNDS, roundName, shownMd, stageFor, started, usePage, type Night, type Page, type RoundId } from './nav';

const when = (at: number) => new Date(at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export function Pages({ page }: { page: Page }) {
  const x = useSession(); const night = page.past ? nights().find((n) => n.at === page.past) : undefined; const s = page.past ? night?.s ?? null : x.s;
  const body = page.k === 'history' ? <History s={s} page={page} night={night} /> : !s ? <p className="note">This game is no longer on this device.</p> : page.k === 'teams' ? <Teams s={s} /> : page.k === 'tables' ? <Tables s={s} page={page} /> : <Report key={page.id} s={s} id={page.id!} />;
  return <div className="page">{night && <div className="past-bar"><span>Looking back at {when(night.at)}</span><nav aria-label="This past game">{([['history', 'Matches'], ['tables', 'Tables'], ['teams', 'Teams']] as const).map(([k, l]) => <button type="button" key={k} className={page.k === k ? 'on' : ''} onClick={() => nav.open({ k, past: page.past })}>{l}</button>)}</nav><button type="button" className="link" onClick={() => nav.open({ k: 'history', tab: 'past' })}>All past games</button></div>}{body}</div>;
}
function Tabs<T extends string>({ value, set, options, label }: { value: T; set: (v: T) => void; options: { v: T; l: string; off?: boolean }[]; label: string }) {
  return <div className="ptabs" role="tablist" aria-label={label}>{options.map((o) => <button type="button" role="tab" key={o.v} aria-selected={o.v === value} className={`${o.v === value ? 'on' : ''}${o.off ? ' off' : ''}`} onClick={() => set(o.v)}>{o.l}</button>)}</div>;
}
/* ---------------------------------------------------------------- teams */
function record(s: GameState, id: string) { const r = { w: 0, d: 0, l: 0 }; for (const q of ROUNDS) { const st = stageFor(s, q), top = shownMd(s, q); st.days.forEach((d, md) => { if (md > top) return; for (const f of d) { if (f.h !== id && f.a !== id) continue; const o = outcome(st.results.get(f.id)!); if (o === -1) r.d++; else if ((o === 0) === (f.h === id)) r.w++; else r.l++; } }); } return r; }
function Teams({ s }: { s: GameState }) {
  const x = useSession(); const [id, set] = useState(x.me?.id ?? s.managers.find((m) => m.kind === 'human')?.id ?? s.managers[0]?.id); const m = s.managers.find((q) => q.id === id) ?? s.managers[0]; const on = started(s);
  const st = useMemo(() => { const g = new Map<number, { g: number; a: number; r: number; n: number }>(); if (!on) return g; for (const q of ROUNDS) for (const e of scorers(stageFor(s, q), shownMd(s, q), (k) => k === m.id)) { const c = g.get(e.pid) ?? { g: 0, a: 0, r: 0, n: 0 }; c.g += e.g; c.a += e.a; c.r += e.r; c.n += e.n; g.set(e.pid, c); } return g; }, [s.v, s.seed, m.id]);
  if (!m) return null; const rec = on ? record(s, m.id) : null;
  return <><h1>Teams</h1><div className="mpick" role="tablist" aria-label="Manager">{s.managers.map((q) => <button type="button" role="tab" aria-selected={q === m} key={q.id} className={q === m ? 'on' : ''} onClick={() => set(q.id)}><Shirt kit={q.kit} size={34} /><span>{q.name}</span></button>)}</div>
    <div className="team-h"><Shirt kit={m.kit} size={72} num={on ? undefined : m.squad.length} /><div><h2>{m.name}</h2><p>{on ? `${m.formation}, played ${rec!.w + rec!.d + rec!.l}: won ${rec!.w}, drew ${rec!.d}, lost ${rec!.l}` : s.phase === 'lobby' ? 'The auction has not started yet.' : `${m.squad.length} of 11 signed, ${eur(m.budget)} left`}</p></div></div>
    {m.squad.length > 0 ? <Roster s={s} m={m} on={on} st={st} /> : s.phase === 'auction' && <p className="note">No signings yet.</p>}</>;
}
function Roster({ s, m, on, st }: { s: GameState; m: Manager; on: boolean; st: Map<number, { g: number; a: number; r: number; n: number }> }) {
  const f = on ? formation(m.formation!) : null; const price = new Map(m.squad.map((e) => [e.pid, e.price])); const G = ['GK', 'DEF', 'MID', 'FWD'];
  const ids = on ? m.lineup! : [...m.squad].map((e) => e.pid).sort((a, b) => G.indexOf(group(get(a, s.settings.pool))) - G.indexOf(group(get(b, s.settings.pool))));
  return <ul className="roster">{ids.map((id, i) => { const p = get(id, s.settings.pool), q = st.get(id); return <li key={id}><span className="ros-p">{f ? f.slots[i].pos : p.p}</span><Chip p={p} price={price.get(id)} />{on && <span className="ros-s">{q && q.n ? <><b>{q.g}</b> goals <b>{q.a}</b> assists <b>{(q.r / q.n).toFixed(1)}</b> avg</> : 'Yet to play'}</span>}</li>; })}</ul>;
}
/* --------------------------------------------------------------- tables */
function Tables({ s, page }: { s: GameState; page: Page }) {
  const cur = (ROUNDS as string[]).includes(s.phase) ? (s.phase as RoundId) : 'r1'; const r = ((page.tab as RoundId) ?? cur); const top = started(s) ? shownMd(s, r) : -1;
  return <><h1>Tables and results</h1><Tabs label="Competition" value={r} set={(v) => nav.swap({ ...page, tab: v })} options={ROUNDS.map((q) => ({ v: q, l: roundName(s, q), off: !started(s) || shownMd(s, q) < 0 }))} />
    {top < 0 ? <p className="note">{r === s.phase ? `${roundName(s, r)} kicks off as soon as you press play.` : r === 'r1' ? `The ${roundName(s, r)} starts once every team is picked.` : r === 'r2' ? `The Champions League starts after the ${roundName(s, 'r1')}.` : 'The World Cup starts after the Champions League final.'}</p> : <Comp key={r} s={s} st={stageFor(s, r)} top={top} />}</>;
}
function Comp({ s, st, top }: { s: GameState; st: Stage; top: number }) {
  const last = Math.min(top, st.days.length - 1); const [md, set] = useState(last); useEffect(() => set(last), [last]); const ko = st.koFrom ?? 99; const [ours, setOurs] = useState(false); const day = st.days[md].filter((f) => !ours || st.teams.get(f.h)!.mid || st.teams.get(f.a)!.mid);
  const best = scorers(st, last).slice(0, 8);
  return <div className="res-g">{last >= ko && <section className="wide"><h2>Knockouts</h2><Bracket st={st} md={last} /></section>}
    <section><div className="mdpick"><button type="button" aria-label="Previous matchday" disabled={md === 0} onClick={() => set(md - 1)}>‹</button><h2>{st.labels[md]}</h2><button type="button" aria-label="Next matchday" disabled={md >= last} onClick={() => set(md + 1)}>›</button></div>
      <label className="only"><input type="checkbox" checked={ours} onChange={(e) => setOurs(e.target.checked)} />Only our teams</label>
      {day.length ? day.map((f) => <Score key={f.id} st={st} f={f} />) : <p className="note">None of your teams played here.</p>}</section>
    <section>{st.groups ? st.groups.map((_, i) => <div key={i} className="grp"><h3>Group {'ABCDEFGH'[i]}</h3><Table st={st} md={Math.min(last, 2)} group={i} cut={[2]} /></div>) : <><h2>{st.id === 'r2' ? 'League phase' : 'Table'}</h2>{st.id === 'r2' && <Key />}<Table st={st} md={last} cut={st.id === 'r2' ? [8, 24] : undefined} /></>}
      <h2>Top scorers</h2><ol className="scor">{best.map((q) => { const t = st.teams.get(q.key)!; return <li key={q.key + q.i} className={t.mid ? 'ours' : ''}><Badge t={t} size={26} /><span><b>{t.men[q.i].n}</b><small>{t.name}</small></span><em>{q.g}</em></li>; })}</ol></section></div>;
}
export const Key = () => <p className="key"><i className="k1" />Top 8: last 16 <i className="k2" />9 to 24: play-offs</p>;
/* -------------------------------------------------------------- history */
function History({ s, page, night }: { s: GameState | null; page: Page; night?: Night }) {
  const tab = !s ? 'past' : page.tab ?? (started(s) ? 'matches' : s.log.length ? 'deals' : 'past');
  return <><h1>{night ? 'The night in full' : 'History'}</h1>{s && <Tabs label="History" value={tab} set={(v) => nav.swap({ ...page, tab: v })} options={[{ v: 'matches', l: 'Matches' }, { v: 'deals', l: 'Auction' }, ...(night ? [] : [{ v: 'past', l: 'Past games' }])]} />}
    {night && <ol className="pts">{night.rows.map((r, i) => <li key={r.id}><span className="pn">{i + 1}</span><Shirt kit={r.kit} size={38} /><span><b>{r.name}</b><small>{night.league} {ord(r.r1)}, Champions League {r.r2.toLowerCase()}, World Cup {r.r3.toLowerCase()}</small></span><strong>{r.total}</strong></li>)}</ol>}
    {tab === 'matches' && s ? <Matches s={s} /> : tab === 'deals' && s ? <Deals s={s} /> : <Past />}</>;
}
function Matches({ s }: { s: GameState }) {
  const [who, set] = useState(''); if (!started(s)) return <p className="note">Every match your teams play is kept here, ready to watch again.</p>;
  const list = [...ROUNDS].reverse().map((r) => { const st = stageFor(s, r), top = shownMd(s, r); const fx: Fixture[] = st.days.slice(0, Math.max(0, top + 1)).flatMap((d) => d.filter((f) => (who ? f.h === who || f.a === who : st.teams.get(f.h)!.mid || st.teams.get(f.a)!.mid))).reverse(); return { r, st, fx }; }).filter((q) => q.fx.length);
  return <><div className="mpick" role="radiogroup" aria-label="Show matches for"><button type="button" role="radio" aria-checked={!who} className={who ? '' : 'on'} onClick={() => set('')}><span>Everyone</span></button>{s.managers.map((m) => <button type="button" role="radio" aria-checked={who === m.id} key={m.id} className={who === m.id ? 'on' : ''} onClick={() => set(m.id)}><Shirt kit={m.kit} size={30} /><span>{m.name}</span></button>)}</div>
    {!list.length && <p className="note">No matches played yet.</p>}{list.map(({ r, st, fx }) => <section key={r} className="hist"><h2>{roundName(s, r)}</h2>{st.days.map((_, md) => md).reverse().map((md) => { const l = fx.filter((f) => f.md === md); return l.length ? <div key={md} className="hist-d"><h3>{st.labels[md]}</h3>{l.map((f) => <Line key={f.id} st={st} f={f} />)}</div> : null; })}</section>)}</>;
}
function Line({ st, f }: { st: Stage; f: Fixture }) { const past = usePage()?.past; const m = st.results.get(f.id)!, a = st.teams.get(f.h)!, b = st.teams.get(f.a)!, w = outcome(m); return <button type="button" className="hline" onClick={() => nav.open({ k: 'match', id: f.id, past })} aria-label={`${a.name} ${m.score[0]} ${b.name} ${m.score[1]}, open match`}><span className={w === 1 ? 'lost' : ''}><Badge t={a} size={26} />{a.name}</span><strong>{m.score[0]}-{m.score[1]}{m.pens && <small>{m.pens[0]}-{m.pens[1]} pens</small>}</strong><span className={`r${w === 0 ? ' lost' : ''}`}>{b.name}<Badge t={b} size={26} /></span></button>; }
function Deals({ s }: { s: GameState }) {
  const [by, set] = useState<'time' | 'price'>('time'); const l = s.log.map((d, i) => ({ ...d, i })); const show = by === 'price' ? l.filter((d) => d.mid).sort((a, b) => b.price - a.price) : l.reverse(); if (!l.length) return <p className="note">Every sale will be listed here once the auction starts.</p>;
  return <><Tabs label="Order" value={by} set={set} options={[{ v: 'time', l: 'Latest first' }, { v: 'price', l: 'Biggest fees' }]} /><ul className="deals">{show.map((d) => { const m = s.managers.find((q) => q.id === d.mid); return <li key={d.i}><small>{d.i + 1}</small>{m ? <Shirt kit={m.kit} size={28} /> : <span className="nob" />}<Chip p={get(d.pid, s.settings.pool)} right={m ? eur(d.price) : 'Unsold'} /></li>; })}</ul></>;
}
function Past() {
  usePage(); const l = nights(); if (!l.length) return <p className="note">Finished games are kept on this device. Play one to the end and it will show up here.</p>;
  return <ul className="nights">{l.map((n) => { const ok = n.build === __BUILD__; return <li key={n.at}><Shirt kit={n.rows[0].kit} size={64} num={1} /><div><b>{n.rows[0].name} won with {n.rows[0].total} points</b><small>{when(n.at)}, {n.mode === 'online' ? `room ${n.code}` : 'on this device'}, {n.league}</small><p>{n.rows.slice(1).map((r) => `${r.name} ${r.total}`).join(', ')}</p></div><span className="row">{ok ? <Btn tone="soft" onClick={() => nav.open({ k: 'history', past: n.at })}>Look back</Btn> : <small className="mutedp">Played on an older version, so only the result is kept.</small>}<button type="button" className="link" onClick={() => dropNight(n.at)}>Remove</button></span></li>; })}</ul>;
}
/* ---------------------------------------------------------------- match */
function Report({ s, id }: { s: GameState; id: string }) {
  const r = `r${id[0]}` as RoundId; const st = started(s) ? stageFor(s, r) : null; const f = st?.days.flat().find((q) => q.id === id); const [watch, setWatch] = useState(false);
  if (!st || !f || f.md > shownMd(s, r)) return <p className="note">That match has not been played yet.</p>;
  const m = st.results.get(f.id)!; const T = [st.teams.get(f.h)!, st.teams.get(f.a)!];
  return <><button type="button" className="link backl" onClick={() => nav.back()}>Back</button><h1>{roundName(s, r)}: {st.labels[f.md].toLowerCase()}</h1>
    {watch ? <Replay s={s} st={st} f={f} stop={() => setWatch(false)} /> : <><Score st={st} f={f} open bare /><Btn className="watch" onClick={() => setWatch(true)}>Watch this match</Btn>
      <ul className="cmp">{([['Shots', m.shots], ['On target', m.sot], ['Expected goals', m.xg.map((v) => v.toFixed(1))], ['Possession', m.poss.map((v) => `${v}%`)], ['Saves', m.saves]] as [string, (string | number)[]][]).map(([l, v]) => { const a = parseFloat(String(v[0])), b = parseFloat(String(v[1])); return <li key={l}><b>{v[0]}</b><span>{l}</span><b>{v[1]}</b><i style={{ '--p': `${a + b ? (100 * a) / (a + b) : 50}%` } as any} /></li>; })}</ul>
      <div className="res-g">{T.map((t, sd) => <section key={t.key}><h2><Badge t={t} size={34} /> {t.name}</h2><ol className="rates">{t.men.map((p, i) => { const g = m.goals.filter((q) => q.side === sd && q.i === i).length; const v = m.ratings[sd as 0 | 1][i]; return <li key={i}><small>{p.slot.pos}</small><span>{p.n}{g > 0 && <em>{g === 1 ? 'Goal' : `${g} goals`}</em>}</span><b className={v >= 7.5 ? 'hi' : v < 5.8 ? 'lo' : ''}>{v.toFixed(1)}</b></li>; })}</ol></section>)}</div></>}</>;
}
function Replay({ s, st, f, stop }: { s: GameState; st: Stage; f: Fixture; stop: () => void }) {
  const [c, set] = useState<Clock>(() => ({ at: 0, from: Date.now() + 500, speed: 1 })); const t = () => matchTime(c, Date.now()); const [end, setEnd] = useState(false); const dur = st.results.get(f.id)!.dur; const e = useRef(false);
  useFrame(() => { const q = t() >= dur; if (q !== e.current) { e.current = q; setEnd(q); } });
  return <div className="play"><Match s={s} f={f} st={st} label={st.labels[f.md]} clock={c} now={Date.now} /><div className="ctl"><div className="seg" role="radiogroup" aria-label="Playback speed">{[1, 2, 4].map((v) => <button type="button" role="radio" aria-checked={c.speed === v} className={c.speed === v ? 'on' : ''} key={v} onClick={() => set({ ...c, at: t(), from: Date.now(), speed: v })}>{v}x</button>)}</div>{end ? <Btn tone="line" onClick={() => set({ at: 0, from: Date.now(), speed: c.speed })}>Watch again</Btn> : <Btn tone="line" onClick={() => set({ ...c, at: t(), from: Date.now(), paused: !c.paused })}>{c.paused ? 'Play' : 'Pause'}</Btn>}<Btn tone="line" onClick={stop}>Match report</Btn></div></div>;
}
