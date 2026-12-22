import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { canBid, maxBid, STEPS } from '../core/auction';
import { get, group } from '../core/data';
import { SQUAD, type GameState, type Manager } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Confetti, Sheet, Shirt, eur, useFrame } from './bits';
import { Chip, PlayerCard, tier } from './Card';
import { buzz, sfx } from './sound';

export function Auction({ s }: { s: GameState }) {
  const x = useSession(); const l = s.lot; const humans = s.managers.filter((m) => m.kind === 'human'); const seats = s.mode === 'online' ? (x.me ? [x.me] : []) : humans;
  const [step, setStep] = useState(0); const [view, setView] = useState<string | null>(null), [end, setEnd] = useState(false);
  const leader = l?.leader ? s.managers.find((m) => m.id === l.leader) : undefined; const p = l ? get(l.pid, s.settings.pool) : null;
  const prev = useRef({ n: 0, st: '', bids: 0 });
  useEffect(() => {
    if (!l || !p) return; const q = prev.current;
    if (l.n !== q.n) { sfx.deal(p.o); setStep(0); } if (l.bids > q.bids && l.n === q.n) { sfx.bid(l.bids); buzz(12); }
    if (l.status !== q.st) { if (l.status === 'sold') { sfx.sold(); buzz([30, 60, 60]); } if (l.status === 'unsold') sfx.unsold(); } prev.current = { n: l.n, st: l.status, bids: l.bids };
  }, [l?.n, l?.status, l?.bids]);
  // keyboard for a single seat: 1-4 raise, P passes
  useEffect(() => { if (seats.length !== 1) return; const f = (e: KeyboardEvent) => { if (e.repeat || (e.target as HTMLElement).closest('input,dialog')) return; const i = ['1', '2', '3', '4'].indexOf(e.key); const m = seats[0]; if (i >= 0) raise(m, STEPS[i]); if (e.key.toLowerCase() === 'p') doPass(m); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  if (!l || !p) return null;
  const price = (st: number) => (l.leader ? l.price + st : st <= 1 ? l.open : l.open + st);
  const raise = (m: Manager, st: number) => { if (canBid(s, m) && l.status === 'live' && price(st) <= maxBid(m)) x.act({ t: 'bid', mid: m.id, amount: price(st), lot: l.n }); };
  const doPass = (m: Manager) => { if (l.status === 'live' && l.leader !== m.id && !l.passed.includes(m.id)) { sfx.pass(); x.act({ t: 'pass', mid: m.id, lot: l.n }); } };
  const last = [...s.log].reverse().slice(0, 6); const vm = s.managers.find((m) => m.id === view); const paused = !!s.pausedAt;
  const allHumansDone = humans.every((m) => m.squad.length >= SQUAD) && s.managers.some((m) => m.squad.length < SQUAD);
  return <div className={`auction seats-${seats.length > 1 ? (seats.length > 4 ? 'many' : 'multi') : 'one'}`}>
    <Rivals s={s} seats={seats} onView={setView} />
    <div className={`beam t-${tier(p)}`} key={'b' + l.n} aria-hidden="true" />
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
      <div className="hammer">
        <div className="price"><span className="price-l">{l.status === 'sold' ? 'Sold for' : leader ? 'Highest bid' : 'Opening price'}</span><motion.strong key={l.price + '-' + l.bids} initial={{ scale: l.bids ? 1.28 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>{eur(l.price)}</motion.strong>
          <span className="price-w">{leader ? <><Shirt kit={leader.kit} size={30} /><b>{leader.name}</b></> : l.status === 'intro' ? 'Get ready' : 'No bids yet'}</span></div>
        <Clock s={s} />
      </div>
    </section>
    <section className="desk">
      {allHumansDone && <div className="note row"><span>Your squad{humans.length > 1 ? 's are' : ' is'} full. Watch the rest, or jump ahead.</span>{x.isHost && <Btn tone="mint" onClick={() => x.act({ t: 'finishAuction' })}>Finish the auction</Btn>}</div>}
      {seats.length === 1 && <Solo s={s} m={seats[0]} raise={raise} pass={doPass} price={price} onView={() => setView(seats[0].id)} />}
      {seats.length > 1 && <><div className="steps" role="radiogroup" aria-label="Raise by">{STEPS.map((v, i) => <button type="button" role="radio" aria-checked={i === step} className={i === step ? 'on' : ''} key={v} onClick={() => { sfx.tap(); setStep(i); }}>+{v}</button>)}</div>
        <div className="pads">{seats.map((m) => { const can = canBid(s, m) && l.status === 'live' && !paused, full = m.squad.length >= SQUAD, amt = price(STEPS[step]), lead = l.leader === m.id, out = l.passed.includes(m.id);
          return <div key={m.id} className={`pad${lead ? ' lead' : ''}${out ? ' out' : ''}${full ? ' full' : ''}`}><button type="button" className="pad-info" onClick={() => setView(m.id)} aria-label={`View ${m.name}'s squad`}><Shirt kit={m.kit} size={34} /><span><b>{m.name}</b><small>{eur(m.budget)}, {m.squad.length}/11</small></span></button>
            <div className="pad-b"><button type="button" className="pad-bid" disabled={!can || amt > maxBid(m)} onClick={() => raise(m, STEPS[step])}>{full ? 'Squad full' : lead ? 'Leading' : out ? 'Passed' : amt > maxBid(m) ? 'Too much' : <>Bid {eur(amt)}</>}</button><button type="button" className="pad-pass" disabled={!can && !(l.status === 'live' && !lead && !out && !full)} onClick={() => doPass(m)}>Pass</button></div></div>; })}</div></>}
      {seats.length === 0 && <p className="note">You’re watching this auction.</p>}
      <div className="under">{x.isHost && <><Btn tone="line" onClick={() => x.act({ t: 'pauseAuction', on: !paused })}>{paused ? 'Resume auction' : 'Pause'}</Btn><button type="button" className="link" onClick={() => setEnd(true)}>End auction early</button></>}</div>
      <div className="log"><h3>Latest deals</h3>{last.length ? last.map((d) => { const m = s.managers.find((q) => q.id === d.mid); return <div className="deal-r" key={d.pid}>{m ? <Shirt kit={m.kit} size={26} /> : <span className="nob" />}<Chip p={get(d.pid, s.settings.pool)} right={m ? eur(d.price) : 'Unsold'} /></div>; }) : <p className="mutedp">Signings will show up here.</p>}</div>
    </section>
    {paused && <div className="veil"><div className="panel"><h2>Auction paused</h2>{x.isHost ? <Btn big onClick={() => x.act({ t: 'pauseAuction', on: false })}>Resume auction</Btn> : <p>Waiting for the host to resume.</p>}</div></div>}
    {vm && <SquadSheet s={s} m={vm} onClose={() => setView(null)} />}
    {end && <Sheet title="End the auction now?" onClose={() => setEnd(false)}><p>Every empty shirt is filled with a lower-rated free agent for €1M.</p><div className="row"><Btn tone="pink" onClick={() => { setEnd(false); x.act({ t: 'finishAuction' }); }}>End and fill squads</Btn><Btn tone="line" onClick={() => setEnd(false)}>Keep bidding</Btn></div></Sheet>}
  </div>;
}
function Clock({ s }: { s: GameState }) {
  const x = useSession(); const bar = useRef<HTMLDivElement>(null), num = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null); const last = useRef(99);
  useFrame(() => {
    const l = s.lot; if (!l || !bar.current || !num.current || !box.current) return; const t = s.pausedAt || x.now(); const total = s.settings.timer * 1000; const left = l.status === 'live' ? Math.max(0, l.deadline - t) : l.status === 'intro' ? total : 0;
    bar.current.style.transform = `scaleX(${Math.min(1, left / total)})`; const sec = Math.ceil(left / 1000), hot = l.status === 'live' && left < 3200; const txt = l.status === 'live' && left > 0 ? String(sec) : l.status === 'intro' ? String(s.settings.timer) : '0'; if (num.current.textContent !== txt) num.current.textContent = txt; box.current.classList.toggle('hot', hot);
    if (l.status === 'live' && sec !== last.current && !s.pausedAt) { if (sec <= 3 && sec > 0) { sfx.tick(sec === 1); if (sec === 1) buzz(20); } last.current = sec; }
  });
  return <div className="clock" ref={box} role="timer" aria-label="Seconds left to bid"><strong ref={num as any}>{s.settings.timer}</strong><div className="clock-t"><div ref={bar} /></div></div>;
}
const NEED = { GK: 1, DEF: 4, MID: 3, FWD: 3 };
export function Counts({ s, m }: { s: GameState; m: Manager }) { const c = { GK: 0, DEF: 0, MID: 0, FWD: 0 }; m.squad.forEach((e) => c[group(get(e.pid, s.settings.pool))]++); return <span className="counts">{(Object.keys(c) as (keyof typeof c)[]).map((k) => <i key={k} className={c[k] === 0 ? 'zero' : c[k] >= NEED[k] ? 'ok' : ''}>{c[k]}<small>{k}</small></i>)}</span>; }
function Rivals({ s, seats, onView }: { s: GameState; seats: Manager[]; onView: (id: string) => void }) {
  const l = s.lot!; const list = s.managers.filter((m) => !(seats.length > 1 && seats.includes(m)) && !(seats.length === 1 && seats[0] === m)); if (!list.length) return <aside className="rivals none" />;
  return <aside className="rivals" aria-label="Other managers">{list.map((m) => { const st = m.squad.length >= SQUAD ? 'Full' : l.leader === m.id ? 'Leading' : l.passed.includes(m.id) ? 'Passed' : ''; return <button type="button" key={m.id} className={`rival${l.leader === m.id ? ' lead' : ''}${l.passed.includes(m.id) || st === 'Full' ? ' out' : ''}${m.online === false ? ' off' : ''}`} onClick={() => onView(m.id)}><Shirt kit={m.kit} size={36} num={m.squad.length} /><span><b>{m.name}</b><small>{m.online === false ? 'Away' : st || eur(m.budget)}</small></span></button>; })}</aside>;
}
function Solo({ s, m, raise, pass, price, onView }: { s: GameState; m: Manager; raise: (m: Manager, n: number) => void; pass: (m: Manager) => void; price: (n: number) => number; onView: () => void }) {
  const l = s.lot!; const full = m.squad.length >= SQUAD, lead = l.leader === m.id, out = l.passed.includes(m.id), live = l.status === 'live' && !s.pausedAt, can = canBid(s, m) && live; const mx = maxBid(m); const ov = useMemo(() => (m.squad.length ? Math.round(m.squad.reduce((a, e) => a + get(e.pid, s.settings.pool).o, 0) / m.squad.length) : 0), [m.squad.length]);
  return <div className={`solo${lead ? ' lead' : ''}`}>
    <button type="button" className="me" onClick={onView}><Shirt kit={m.kit} size={46} num={m.squad.length} /><span className="me-n"><b>{m.name}</b><Counts s={s} m={m} /></span><span className="me-b"><b>{eur(m.budget)}</b><small>{full ? `Squad avg ${ov}` : `Max bid ${eur(mx)}`}</small></span></button>
    {full ? <p className="state">Your 11 is complete{ov ? `, average ${ov}` : ''}.</p> : out ? <p className="state">You passed on this one.</p> : lead ? <p className="state win">You have the highest bid.</p> : <div className="bids">{STEPS.map((v) => <button type="button" key={v} className="bidb" disabled={!can || price(v) > mx} onClick={() => raise(m, v)}><b>{eur(price(v))}</b><small>{!l.leader && v === 1 ? 'Open' : `+${v}`}</small></button>)}</div>}
    {!full && !lead && !out && <button type="button" className="passb" disabled={!live} onClick={() => pass(m)}>Pass</button>}
  </div>;
}
export function SquadSheet({ s, m, onClose }: { s: GameState; m: Manager; onClose: () => void }) {
  const g = ['GK', 'DEF', 'MID', 'FWD'] as const; const nm = { GK: 'Goalkeeper', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards' }; const sq = m.squad.map((e) => ({ e, p: get(e.pid, s.settings.pool) }));
  return <Sheet title={m.name} onClose={onClose}><div className="squad-h"><Shirt kit={m.kit} size={64} num={m.squad.length} /><div><b>{eur(m.budget)} left</b><p>{m.squad.length} of 11 signed{m.squad.length < SQUAD ? `, can bid up to ${eur(maxBid(m))}` : ''}</p></div></div>
    {g.map((k) => <div key={k} className="squad-g"><h3>{nm[k]}</h3>{sq.filter((q) => group(q.p) === k).map((q) => <Chip key={q.p.id} p={q.p} price={q.e.price} />)}{!sq.some((q) => group(q.p) === k) && <p className="mutedp">None yet</p>}</div>)}</Sheet>;
}
