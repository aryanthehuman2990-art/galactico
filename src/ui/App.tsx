import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { installKits } from '../core/kits';
import { load, player, world } from '../core/data';
import { stageOf } from '../core/game';
import type { GameState } from '../core/types';
import { useSession } from '../net/session';
import { Auction } from './Auction';
import { Btn, Sheet, Shirt } from './bits';
import { Finale } from './Finale';
import { Home } from './Home';
import { Lineup } from './Lineup';
import { Lobby } from './Lobby';
import { keepNight, nav, usePage, type Page } from './nav';
import { Pages } from './Pages';
import { Rounds } from './Rounds';
import { isMuted, setMuted, unlock } from './sound';

const EMOTES = ['👏', '😂', '🔥', '😱', '😭', '🤝'];
export function App() {
  const x = useSession(); const s = x.s; const page = usePage(); const paused = useRef<'a' | 'm' | null>(null); const [ok, setOk] = useState(false), [err, setErr] = useState('');
  const go = () => { setErr(''); load().then(() => { installKits(world() as any); setOk(true); x.reopen(); }, () => setErr('The player database did not load. Check your connection and try again.')); };
  useEffect(go, []);
  useEffect(() => { scrollTo(0, 0); }, [s?.phase, s?.round?.stage === 'play', s?.round?.md]);
  useEffect(() => { // keep the screen awake during a game
    if (!s || s.phase === 'lobby') return; let l: any; const get = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((v: any) => { l = v; }, () => {}); }; get(); document.addEventListener('visibilitychange', get); return () => { document.removeEventListener('visibilitychange', get); l?.release?.(); };
  }, [!s || s.phase === 'lobby']);
  useEffect(() => { if (ok && s?.phase === 'done') keepNight(s); }, [ok, s?.phase, s?.seed]);
  // on one device, looking something up should not cost you a bid: the game waits, and picks up when you come back
  useEffect(() => {
    if (!s || s.mode !== 'local') { paused.current = null; return; }
    if (page && !paused.current) { if (s.phase === 'auction' && !s.pausedAt) { if (x.act({ t: 'pauseAuction', on: true })) paused.current = 'a'; } else if (s.round?.stage === 'play' && !s.round.clock.paused) { if (x.act({ t: 'pauseMatch', on: true })) paused.current = 'm'; } }
    else if (!page && paused.current) { x.act({ t: paused.current === 'a' ? 'pauseAuction' : 'pauseMatch', on: false }); paused.current = null; }
  }, [!!page, s?.mode, s?.phase]);
  if (!ok) return <div className="boot">{err ? <><p>{err}</p><Btn onClick={go}>Try again</Btn></> : <><Shirt kit={0} size={72} /><p>Loading players</p></>}</div>;
  const scene = page ? 'page' : !s ? 'home' : s.phase.startsWith('r') ? 'rounds' : s.phase;
  return <MotionConfig reducedMotion="user"><div className={`app scene-${scene}${s || page ? ' has-nav' : ''}`}>
    {(s || page) && <TopBar page={page} />}
    <motion.main key={scene} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.9, 0.3, 1] }}>
      {page ? <Pages page={page} /> : <>{!s && <Home />}{s?.phase === 'lobby' && <Lobby s={s} />}{s?.phase === 'auction' && <Auction s={s} />}{s?.phase === 'lineup' && <Lineup s={s} />}{s && scene === 'rounds' && <Rounds s={s} />}{s?.phase === 'done' && <Finale s={s} />}</>}
    </motion.main>
    {s?.mode === 'online' && s.phase !== 'lobby' && <Emotes />}
  </div></MotionConfig>;
}
export function SoundBtn() { const [m, set] = useState(isMuted()); return <button type="button" className="icon-btn" aria-label={m ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!m} onClick={() => { unlock(); setMuted(!m); set(!m); }}><svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{m ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.500c1.800 2 1.800 5 0 7M19.800 6c3 3.400 3 8.600 0 12" />}</svg></button>; }
const I = { home: 'M4 11.500 12 4l8 7.500V20h-5.500v-5.500h-5V20H4z', game: 'M7 4.500v15l12.500-7.500z', teams: 'M8.500 3.500 3 7l2.200 4 1.800-.8V20h10v-9.800l1.800.8L21 7l-5.500-3.500c-1 1.700-2.100 2.300-3.500 2.300S9.500 5.200 8.500 3.500z', tables: 'M4 5h16v3.500H4zM4 10.500h16V14H4zM4 16h10v3.500H4z', history: 'M12 4a8 8 0 1 1-7.600 5.500l2.400.8A5.500 5.500 0 1 0 12 6.500V9L7.500 5.300 12 1.500zM11 9.500h2v3l2.500 1.500-1 1.700L11 13.600z' };
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
/** What the game is doing right now, for the button that takes you back to it. */
function doing(s: GameState): string {
  if (s.phase === 'auction' && s.lot) return s.lot.status === 'live' ? `${player(s.lot.pid).n} is up, €${s.lot.price}M` : 'The auction is on'; if (s.phase === 'lineup') return 'Pick your team'; if (s.phase === 'lobby') return 'The lobby'; if (s.phase === 'done') return 'The final standings';
  const r = s.round!, st = stageOf(s); return r.stage === 'play' ? `${st.labels[r.md]} is being played` : r.stage === 'results' ? `${st.labels[r.md]} results` : r.stage === 'intro' ? 'The next round' : 'End of the round';
}
function TopBar({ page }: { page: Page | null }) {
  const x = useSession(); const s = x.s; const [q, setQ] = useState(false); const [help, setHelp] = useState(false);
  const title = s ? { lobby: 'Lobby', auction: 'Auction', lineup: 'Team sheet', r1: 'Round 1 of 3', r2: 'Round 2 of 3', r3: 'Round 3 of 3', done: 'Full time' }[s.phase] : 'Past games';
  const host = s?.managers.find((m) => m.client === s.hostClient); const home = () => { if (s) setQ(true); else nav.close(); }; const k = page?.past ? 'history' : page?.k === 'match' ? 'history' : page?.k ?? 'game';
  const go = (p: Page['k']) => () => nav.open({ k: p }); const leave = (end: boolean) => { setQ(false); if (end) x.leave(); else x.home(); if (nav.get()) nav.close(); const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(history.state, '', u); };
  return <><header className="top"><button type="button" className="logo sm" onClick={home} aria-label="Galactico, home">Galactico</button><b>{title}</b><div className="top-r">
    {s?.mode === 'online' && <span className={`net is-${x.link}`} title={x.link === 'online' ? 'Connected' : 'Reconnecting'}>{s.code}</span>}<button type="button" className="icon-btn" aria-label="How to play" onClick={() => setHelp(true)}><b aria-hidden="true">?</b></button><SoundBtn />{s && <button type="button" className="quit" onClick={() => setQ(true)}>Quit</button>}</div></header>
    <nav className="nav" aria-label="Go to"><button type="button" onClick={home}><Ico d={I.home} />Home</button>{s && <><button type="button" className={k === 'game' ? 'on' : ''} aria-current={k === 'game' ? 'page' : undefined} onClick={() => nav.close()}><Ico d={I.game} />Game</button>
      <button type="button" className={k === 'teams' ? 'on' : ''} aria-current={k === 'teams' ? 'page' : undefined} onClick={go('teams')}><Ico d={I.teams} />Teams</button><button type="button" className={k === 'tables' ? 'on' : ''} aria-current={k === 'tables' ? 'page' : undefined} onClick={go('tables')}><Ico d={I.tables} />Tables</button></>}
      <button type="button" className={k === 'history' ? 'on' : ''} aria-current={k === 'history' ? 'page' : undefined} onClick={go('history')}><Ico d={I.history} />History</button></nav>
    {page && s && <button type="button" className="golive" onClick={() => nav.close()}><span>{doing(s)}{s.mode === 'local' && (s.phase === 'auction' || s.round?.stage === 'play') ? ' (paused for you)' : ''}</span><b>Back to the game</b></button>}
    {s?.mode === 'online' && x.link !== 'online' && <div className="banner">Connection lost. Reconnecting…</div>}
    {x.hostLost && x.link === 'online' && <div className="banner">{host?.name ?? 'The host'} dropped out. Someone else takes over in a few seconds.</div>}
    {help && <Help onClose={() => setHelp(false)} />}
    {q && s && <Sheet title="Leave the game?" onClose={() => setQ(false)}><div className="leave"><Btn onClick={() => leave(false)}>Go to the home screen<small>{s.mode === 'online' ? `Come back any time with “Rejoin room ${s.code}”` : 'The game is saved, carry on whenever you like'}</small></Btn>{s.phase !== 'lobby' && s.phase !== 'done' && x.isHost && <Btn tone="soft" onClick={() => { setQ(false); if (nav.get()) nav.close(); x.act({ t: 'again' }); }}>Start over with the same managers<small>Back to the lobby{s.mode === 'online' ? ', for everyone in the room' : ''}</small></Btn>}<Btn tone="pink" onClick={() => leave(true)}>Quit for good<small>{s.mode === 'online' ? 'You leave the room' : 'This game is deleted'}</small></Btn><Btn tone="line" onClick={() => setQ(false)}>Keep playing</Btn></div></Sheet>}</>;
}
export function Help({ onClose }: { onClose: () => void }) {
  return <Sheet title="How to play" onClose={onClose}><ol className="help">
    <li><b>Bid.</b> Players come up one at a time in random order. Every bid resets the clock, and the highest bid at zero wins. Pass if you don’t want a player. Passing is final for that player.</li>
    <li><b>Fill 11 shirts.</b> You always keep €1M back for each empty shirt, so you can’t get stuck. Sign anyone you like: three strikers is allowed, but someone has to play in goal.</li>
    <li><b>Pick a formation.</b> A player out of position loses rating. We suggest the formation that suits your squad best.</li>
    <li><b>Round 1: a league.</b> Your teams join the league picked in the lobby and play every side once.</li>
    <li><b>Round 2: the Champions League.</b> Eight league-phase matches, then play-offs, last 16, quarter-finals, semi-finals and a final. Ties are one match each.</li>
    <li><b>Round 3: the World Cup.</b> Groups, then knockouts. It pays the most points, so nobody is out of the running early.</li>
    <li><b>Look around.</b> Teams, tables, every past match and every sale are one tap away at any time. In a game on one device, everything pauses while you look.</li>
  </ol><h3>Card colours</h3><p className="tiers"><i className="t-elite">88+</i><i className="t-gold">84 to 87</i><i className="t-blue">80 to 83</i><i className="t-mint">76 to 79</i><i className="t-base">75 and under</i></p></Sheet>;
}
function Emotes() {
  const x = useSession(); const [open, set] = useState(false); if (!x.me && !x.emotes.length) return null;
  return <><div className="emote-air" aria-live="polite"><AnimatePresence>{x.emotes.map((e, i) => { const m = x.s!.managers.find((q) => q.id === e.mid); return <motion.div key={e.id} style={{ right: 16 + (i % 4) * 66 }} initial={{ y: 30, opacity: 0, scale: 0.5 }} animate={{ y: -50, opacity: 1, scale: 1 }} exit={{ y: -160, opacity: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}><span>{e.e}</span>{m && <small>{m.name}</small>}</motion.div>; })}</AnimatePresence></div>
    {x.me && <div className={`emote-dock${open ? ' open' : ''}`}>{open && EMOTES.map((e) => <button type="button" key={e} onClick={() => { x.emote(e); set(false); }}>{e}</button>)}<button type="button" className="emote-t" aria-label="Send a reaction" aria-expanded={open} onClick={() => set(!open)}>{open ? '✕' : '😀'}</button></div>}</>;
}
