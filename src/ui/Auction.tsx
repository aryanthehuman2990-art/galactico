import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { canBid, maxBid, STEPS } from '../core/auction';
import { get, group } from '../core/data';
import { SQUAD, type GameState, type Manager } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Confetti, Sheet, Shirt, eur, useFrame } from './bits';
import { Chip, PlayerCard, tier } from './Card';
import { buzz, sfx } from './sound';

export function Auction({ s }: { s: GameState }) {
  const x = useSession(); const l = s.lot; const humans = s.managers.filter((m) => m.kind === 'human'); const seats = s.mode === 'online' ? (x.me ? [x.me] : []) : humans;
  const [view, setView] = useState<string | null>(null), [end, setEnd] = useState(false);
  const leader = l?.leader ? s.managers.find((m) => m.id === l.leader) : undefined; const p = l ? get(l.pid, s.settings.pool) : null;
  const prev = useRef({ n: 0, st: '', bids: 0 });
  useEffect(() => {
    if (!l || !p) return; const q = prev.current;
    if (l.status !== q.st && l.status === 'sold' && q.n === l.n) { sfx.sold(p.o >= (p.icon ? 94 : 88)); buzz([30, 60, 60]); }
    prev.current = { n: l.n, st: l.status, bids: l.bids };
  }, [l?.n, l?.status, l?.bids]);
  // keyboard for a single seat: 1-3 raise, P passes
  useEffect(() => { if (seats.length !== 1) return; const f = (e: KeyboardEvent) => { if (e.repeat || (e.target as HTMLElement).closest('input,dialog')) return; const i = ['1', '2', '3'].indexOf(e.key); const m = seats[0]; if (i >= 0) raise(m, STEPS[i]); if (e.key.toLowerCase() === 'p') doPass(m); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  if (!l || !p) return null;
  const price = (st: number) => (l.leader ? l.price + st : st <= 1 ? l.open : l.open + st);
  const raise = (m: Manager, st: number) => { if (canBid(s, m) && l.status === 'live' && price(st) <= maxBid(m)) x.act({ t: 'bid', mid: m.id, amount: price(st), lot: l.n }); };
  const doPass = (m: Manager) => { if (l.status === 'live' && l.leader !== m.id && !l.passed.includes(m.id)) { x.act({ t: 'pass', mid: m.id, lot: l.n }); } };
  const last = [...s.log].reverse().slice(0, 4); const vm = s.managers.find((m) => m.id === view); const paused = !!s.pausedAt;
  const allHumansDone = humans.every((m) => m.squad.length >= SQUAD) && s.managers.some((m) => m.squad.length < SQUAD);
  return <div className={`auction seats-${seats.length > 1 ? (seats.length > 4 ? 'many' : 'multi') : 'one'}`}>
    <Rivals s={s} seats={seats} onView={setView} />
    <div className="room" aria-hidden="true"><i className={`spot t-${tier(p)}`} key={'b' + l.n} /></div>
    <section className="stage">
      <div className="stage-card">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={l.n} className="deal" initial={{ y: -60, rotateY: 100, opacity: 0, scale: 0.86 }} animate={{ y: 0, rotateY: 0, opacity: 1, scale: 1 }} exit={{ x: leader ? 0 : -260, y: leader ? 320 : 40, scale: 0.45, rotate: leader ? 0 : -14, opacity: 0, transition: { duration: 0.32 } }} transition={{ type: 'spring', stiffness: 170, damping: 19 }}>
            <PlayerCard p={p} pool={s.settings.pool} className={l.status === 'unsold' ? 'gone' : ''} />
            {l.status === 'sold' && leader && <motion.div className="stamp" initial={{ scale: 2.6, opacity: 0, rotate: -22 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }}><b>Sold!</b><span><Shirt kit={leader.kit} size={34} />{leader.name}</span></motion.div>}
            {l.status === 'unsold' && <motion.div className="stamp no" initial={{ scale: 1.6, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: 6 }}><b>No bids</b></motion.div>}
          </motion.div>
        </AnimatePresence>
        {l.status === 'sold' && p.o >= 86 && <Confetti key={l.n} n={90} />}
      </div>
      <div className={`rostrum is-${l.status}`}>
        <Gavel key={l.n} />
        <div className="plate">Lot {l.n}</div>
        <div className="price"><span className="price-l">{l.status === 'sold' ? 'Sold for' : leader ? 'Highest bid' : 'Opening price'}</span><motion.strong key={l.price + '-' + l.bids} initial={{ scale: l.bids ? 1.28 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>{eur(l.price)}</motion.strong>
          <span className="price-w">{leader ? <><Shirt kit={leader.kit} size={30} /><b>{leader.name}</b></> : l.status === 'intro' ? 'Get ready' : 'No bids yet'}</span></div>
        <Clock s={s} />
        <ol className="ladder" aria-label="Bids on this player">{[...(l.h ?? [])].reverse().slice(1, 5).map(([id, a]) => { const m = s.managers.find((q) => q.id === id); return m && <li key={a}><Shirt kit={m.kit} size={22} /><span>{m.name}</span><b>{eur(a)}</b></li>; })}</ol>
      </div>
    </section>
    <section className="desk">
      {allHumansDone && <div className="note row"><span>Your squad{humans.length > 1 ? 's are' : ' is'} full. Watch the rest, or jump ahead.</span>{x.isHost && <Btn tone="mint" onClick={() => x.act({ t: 'finishAuction' })}>Finish the auction</Btn>}</div>}
      {seats.length > 0 && <div className="pads">{seats.map((m) => <Paddle key={m.id} s={s} m={m} solo={seats.length === 1} raise={raise} pass={doPass} price={price} onView={() => setView(m.id)} />)}</div>}
      {seats.length === 0 && <p className="note">You’re watching this auction.</p>}
      <div className="under">{x.isHost && <><Btn tone="line" onClick={() => x.act({ t: 'pauseAuction', on: !paused })}>{paused ? 'Resume auction' : 'Pause'}</Btn><button type="button" className="link" onClick={() => setEnd(true)}>End auction early</button></>}</div>
      <div className="log"><h3>Latest deals</h3>{last.length ? last.map((d) => { const m = s.managers.find((q) => q.id === d.mid); return <div className="deal-r" key={d.pid}>{m ? <Shirt kit={m.kit} size={26} /> : <span className="nob" />}<Chip p={get(d.pid, s.settings.pool)} right={m ? eur(d.price) : 'Unsold'} /></div>; }) : <p className="mutedp">Signings will show up here.</p>}</div>
    </section>
    <Squads s={s} onView={setView} />
    {paused && <div className="veil"><div className="panel"><h2>Auction paused</h2>{x.isHost ? <Btn big onClick={() => x.act({ t: 'pauseAuction', on: false })}>Resume auction</Btn> : <p>Waiting for the host to resume.</p>}</div></div>}
    {vm && <SquadSheet s={s} m={vm} onClose={() => setView(null)} />}
    {end && <Sheet title="End the auction now?" onClose={() => setEnd(false)}><p>Every empty shirt is filled with a lower-rated free agent for €1M.</p><div className="row"><Btn tone="pink" onClick={() => { setEnd(false); x.act({ t: 'finishAuction' }); }}>End and fill squads</Btn><Btn tone="line" onClick={() => setEnd(false)}>Keep bidding</Btn></div></Sheet>}
  </div>;
}
function Clock({ s }: { s: GameState }) {
  const x = useSession(); const bar = useRef<HTMLDivElement>(null), num = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), call = useRef<HTMLParagraphElement>(null);
  const put = (e: HTMLElement | null, v: string) => { if (e && e.textContent !== v) e.textContent = v; };
  useFrame(() => {
    const l = s.lot; if (!l || !bar.current || !box.current) return; const t = s.pausedAt || x.now(); const total = s.settings.timer * 1000; const left = l.status === 'live' ? Math.max(0, l.deadline - t) : l.status === 'intro' ? total : 0;
    bar.current.style.transform = `scaleX(${Math.min(1, left / total)})`; const sec = Math.ceil(left / 1000), hot = l.status === 'live' && left < 3200;
    put(num.current, l.status === 'intro' ? String(s.settings.timer) : String(sec)); box.current.classList.toggle('hot', hot);
    put(call.current, l.status === 'sold' ? 'Gone!' : l.status === 'unsold' ? 'Unsold' : !hot ? (l.leader ? 'Any more bids?' : 'Who starts?') : !l.leader ? 'Anyone at all?' : sec >= 3 ? 'Going once' : sec === 2 ? 'Going twice' : 'Last call');
  });
  return <div className="clock" ref={box}><div className="clock-r"><strong ref={num as any} role="timer" aria-label="Seconds left to bid">{s.settings.timer}</strong><p ref={call} className="call-l" /></div><div className="clock-t"><div ref={bar} /></div></div>;
}
/** Hangs over its block, lifts when the clock runs low and comes down on a sale. */
function Gavel() {
  return <svg className="gavel" viewBox="0 0 120 84" aria-hidden="true"><defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9763a" /><stop offset=".5" stopColor="#96491c" /><stop offset="1" stopColor="#5e2a0d" /></linearGradient></defs>
    <rect x="6" y="70" width="58" height="11" rx="4" fill="url(#gv)" /><g className="gavel-h"><rect x="44" y="40" width="74" height="9" rx="4.500" fill="url(#gv)" /><rect x="18" y="19" width="34" height="50" rx="6" fill="url(#gv)" /><rect x="15" y="26" width="40" height="7" rx="2" fill="#ffd65a" /><rect x="15" y="55" width="40" height="7" rx="2" fill="#ffd65a" /></g></svg>;
}
const NEED = { GK: 1, DEF: 4, MID: 3, FWD: 3 };
export function Counts({ s, m }: { s: GameState; m: Manager }) { const c = { GK: 0, DEF: 0, MID: 0, FWD: 0 }; m.squad.forEach((e) => c[group(get(e.pid, s.settings.pool))]++); return <span className="counts">{(Object.keys(c) as (keyof typeof c)[]).map((k) => <i key={k} className={c[k] === 0 ? 'zero' : c[k] >= NEED[k] ? 'ok' : ''}>{c[k]}<small>{k}</small></i>)}</span>; }
function Rivals({ s, seats, onView }: { s: GameState; seats: Manager[]; onView: (id: string) => void }) {
  const l = s.lot!; const list = s.managers.filter((m) => !(seats.length > 1 && seats.includes(m)) && !(seats.length === 1 && seats[0] === m)); if (!list.length) return <aside className="rivals none" />;
  return <aside className="rivals" aria-label="Other managers">{list.map((m) => { const st = m.squad.length >= SQUAD ? 'Full' : l.leader === m.id ? 'Leading' : l.passed.includes(m.id) ? 'Passed' : ''; return <button type="button" key={m.id} className={`rival${l.leader === m.id ? ' lead' : ''}${l.passed.includes(m.id) || st === 'Full' ? ' out' : ''}${m.online === false ? ' off' : ''}`} onClick={() => onView(m.id)}><Shirt kit={m.kit} size={36} num={m.squad.length} /><span><b>{m.name}</b><small>{m.online === false ? 'Away' : st || eur(m.budget)}</small></span></button>; })}</aside>;
}
function Paddle({ s, m, solo, raise, pass, price, onView }: { s: GameState; m: Manager; solo: boolean; raise: (m: Manager, n: number) => void; pass: (m: Manager) => void; price: (n: number) => number; onView: () => void }) {
  const l = s.lot!; const full = m.squad.length >= SQUAD, lead = l.leader === m.id, out = l.passed.includes(m.id), live = l.status === 'live' && !s.pausedAt, can = canBid(s, m) && live; const mx = maxBid(m);
  const state = full ? 'Squad full' : out ? 'Passed' : lead ? (l.status === 'sold' ? 'Signed!' : solo ? 'You have the highest bid' : 'Highest bid') : '';
  return <div className={`pad${solo ? ' solo' : ''}${lead ? ' lead' : ''}${out ? ' out' : ''}${full ? ' full' : ''}`}>
    <button type="button" className="me" onClick={onView} aria-label={`View ${m.name}'s squad`}><Shirt kit={m.kit} size={solo ? 46 : 38} num={m.squad.length} /><span className="me-n"><b>{m.name}</b>{solo ? <Counts s={s} m={m} /> : <small>{eur(m.budget)}</small>}</span>{solo && <span className="me-b"><b>{eur(m.budget)}</b><small>{full ? 'left over' : `Max bid ${eur(mx)}`}</small></span>}</button>
    {state ? <p className="state">{state}</p> : <div className="bids">{STEPS.map((v) => <button type="button" key={v} className="bidb" disabled={!can || price(v) > mx} aria-label={`${m.name} bids ${eur(price(v))}`} onClick={() => raise(m, v)}><b>{!l.leader && v === 1 ? 'Open' : `+${v}`}</b><small>{eur(price(v))}</small></button>)}</div>}
    <button type="button" className="passb" disabled={!live || !!state} aria-label={`${m.name} passes`} onClick={() => pass(m)}>Pass</button>
  </div>;
}
const ORDER = ['GK', 'DEF', 'MID', 'FWD'];
/** Every squad in the room, filling up as the hammer falls. */
function Squads({ s, onView }: { s: GameState; onView: (id: string) => void }) {
  const l = s.lot!;
  return <section className="squads" aria-label="Squads"><h2>Squads</h2><div className="sq-row">{s.managers.map((m) => {
    const sq = m.squad.map((e) => ({ e, p: get(e.pid, s.settings.pool) })).sort((a, b) => ORDER.indexOf(group(a.p)) - ORDER.indexOf(group(b.p)) || b.p.o - a.p.o); const avg = sq.length ? Math.round(sq.reduce((a, q) => a + q.p.o, 0) / sq.length) : 0; const newest = m.squad.at(-1)?.pid;
    const st = l.leader === m.id ? (l.status === 'sold' ? 'Signed!' : 'Highest bid') : sq.length >= SQUAD ? 'Squad full' : l.passed.includes(m.id) ? 'Passed' : eur(m.budget) + ' left';
    return <article key={m.id} className={`sq${l.leader === m.id ? ' lead' : ''}${m.online === false ? ' off' : ''}`}><button type="button" className="sq-h" onClick={() => onView(m.id)} aria-label={`View ${m.name}'s squad`}><Shirt kit={m.kit} size={42} num={sq.length} /><span><b>{m.name}</b><small>{m.online === false ? 'Away' : st}</small></span>{avg > 0 && <em>{avg}<small>avg</small></em>}</button>
      <ul>{sq.map(({ e, p }) => <li key={p.id} className={`t-${tier(p)}${p.id === newest ? ' new' : ''}`}><i>{p.o}</i><span>{p.n}</span><small>{p.p}</small><b>{eur(e.price)}</b></li>)}</ul>
      {sq.length < SQUAD && <p className="sq-left"><Counts s={s} m={m} /><span>{SQUAD - sq.length} to sign</span></p>}</article>; })}</div></section>;
}
export function SquadSheet({ s, m, onClose }: { s: GameState; m: Manager; onClose: () => void }) {
  const g = ['GK', 'DEF', 'MID', 'FWD'] as const; const nm = { GK: 'Goalkeeper', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards' }; const sq = m.squad.map((e) => ({ e, p: get(e.pid, s.settings.pool) }));
  return <Sheet title={m.name} onClose={onClose}><div className="squad-h"><Shirt kit={m.kit} size={64} num={m.squad.length} /><div><b>{eur(m.budget)} left</b><p>{m.squad.length} of 11 signed{m.squad.length < SQUAD ? `, can bid up to ${eur(maxBid(m))}` : ''}</p></div></div>
    {g.map((k) => <div key={k} className="squad-g"><h3>{nm[k]}</h3>{sq.filter((q) => group(q.p) === k).map((q) => <Chip key={q.p.id} p={q.p} price={q.e.price} />)}{!sq.some((q) => group(q.p) === k) && <p className="mutedp">None yet</p>}</div>)}</Sheet>;
}
