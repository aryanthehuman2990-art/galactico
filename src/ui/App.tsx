import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { installKits } from '../core/kits';
import { load, world } from '../core/data';
import { useSession } from '../net/session';
import { Auction } from './Auction';
import { Btn, Sheet, Shirt } from './bits';
import { Finale } from './Finale';
import { Home } from './Home';
import { Lineup } from './Lineup';
import { Lobby } from './Lobby';
import { Rounds } from './Rounds';
import { isMuted, setMuted, unlock } from './sound';

const EMOTES = ['👏', '😂', '🔥', '😱', '😭', '🤝'];
export function App() {
  const x = useSession(); const s = x.s; const [ok, setOk] = useState(false), [err, setErr] = useState('');
  const go = () => { setErr(''); load().then(() => { installKits(world() as any); setOk(true); x.reopen(); }, () => setErr('The player database did not load. Check your connection and try again.')); };
  useEffect(go, []);
  useEffect(() => { scrollTo(0, 0); }, [s?.phase, s?.round?.stage === 'play', s?.round?.md]);
  useEffect(() => { // keep the screen awake during a game
    if (!s || s.phase === 'lobby') return; let l: any; const get = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((v: any) => { l = v; }, () => {}); }; get(); document.addEventListener('visibilitychange', get); return () => { document.removeEventListener('visibilitychange', get); l?.release?.(); };
  }, [!s || s.phase === 'lobby']);
  if (!ok) return <div className="boot">{err ? <><p>{err}</p><Btn onClick={go}>Try again</Btn></> : <><Shirt kit={0} size={72} /><p>Loading players</p></>}</div>;
  const scene = !s ? 'home' : s.phase.startsWith('r') ? 'rounds' : s.phase;
  return <MotionConfig reducedMotion="user"><div className={`app scene-${scene}`}>
    {s && <TopBar />}
    <AnimatePresence mode="wait" initial={false}><motion.main key={scene} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.28, ease: [0.2, 0.9, 0.3, 1] }}>
      {!s && <Home />}{s?.phase === 'lobby' && <Lobby s={s} />}{s?.phase === 'auction' && <Auction s={s} />}{s?.phase === 'lineup' && <Lineup s={s} />}{s && scene === 'rounds' && <Rounds s={s} />}{s?.phase === 'done' && <Finale s={s} />}
    </motion.main></AnimatePresence>
    {s?.mode === 'online' && s.phase !== 'lobby' && <Emotes />}
  </div></MotionConfig>;
}
export function SoundBtn() { const [m, set] = useState(isMuted()); return <button type="button" className="icon-btn" aria-label={m ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!m} onClick={() => { unlock(); setMuted(!m); set(!m); }}><svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{m ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.500c1.800 2 1.800 5 0 7M19.800 6c3 3.400 3 8.600 0 12" />}</svg></button>; }
function TopBar() {
  const x = useSession(); const s = x.s!; const [q, setQ] = useState(false); const [help, setHelp] = useState(false);
  const title = { lobby: 'Lobby', auction: 'Auction', lineup: 'Team sheet', r1: 'Round 1', r2: 'Round 2', r3: 'Round 3', done: 'Full time' }[s.phase];
  const host = s.managers.find((m) => m.client === s.hostClient);
  return <><header className="top"><button type="button" className="logo sm" onClick={() => setQ(true)} aria-label="Leave game">Kickbid</button><b>{title}</b><div className="top-r">
    {s.mode === 'online' && <span className={`net is-${x.link}`} title={x.link === 'online' ? 'Connected' : 'Reconnecting'}>{s.code}</span>}<button type="button" className="icon-btn" aria-label="How to play" onClick={() => setHelp(true)}><b aria-hidden="true">?</b></button><SoundBtn /></div></header>
    {s.mode === 'online' && x.link !== 'online' && <div className="banner">Connection lost. Reconnecting…</div>}
    {x.hostLost && x.link === 'online' && <div className="banner">{host?.name ?? 'The host'} dropped out. Someone else takes over in a few seconds.</div>}
    {help && <Help onClose={() => setHelp(false)} />}
    {q && <Sheet title="Leave this game?" onClose={() => setQ(false)}><p>{s.mode === 'online' ? 'You can rejoin from the home screen with the same code.' : 'This game will be discarded.'}</p><div className="row"><Btn tone="pink" onClick={() => { const c = s.mode === 'online' ? { code: s.code, client: x.client, name: x.me?.name ?? '', at: Date.now() } : null; x.leave(); if (c) try { localStorage.setItem('kickbid.room', JSON.stringify(c)); } catch { /* */ } history.replaceState(null, '', location.pathname); }}>Leave game</Btn><Btn tone="line" onClick={() => setQ(false)}>Keep playing</Btn></div></Sheet>}</>;
}
export function Help({ onClose }: { onClose: () => void }) {
  return <Sheet title="How to play" onClose={onClose}><ol className="help">
    <li><b>Bid.</b> Players come up one at a time in random order. Every bid resets the clock, and the highest bid at zero wins. Pass if you don’t want a player. Passing is final for that player.</li>
    <li><b>Fill 11 shirts.</b> You always keep €1M back for each empty shirt, so you can’t get stuck. Sign anyone you like: three strikers is allowed, but someone has to play in goal.</li>
    <li><b>Pick a formation.</b> A player out of position loses rating. We suggest the formation that suits your squad best.</li>
    <li><b>Play three rounds.</b> A league between your teams, a Champions League league phase against real clubs, then a World Cup against real nations.</li>
    <li><b>Win the night.</b> Each round pays points. The World Cup pays most, so nobody is out of it early.</li>
  </ol><h3>Card colours</h3><p className="tiers"><i className="t-elite">88+</i><i className="t-gold">84 to 87</i><i className="t-blue">80 to 83</i><i className="t-mint">76 to 79</i><i className="t-base">75 and under</i></p></Sheet>;
}
function Emotes() {
  const x = useSession(); const [open, set] = useState(false); if (!x.me && !x.emotes.length) return null;
  return <><div className="emote-air" aria-live="polite"><AnimatePresence>{x.emotes.map((e, i) => { const m = x.s!.managers.find((q) => q.id === e.mid); return <motion.div key={e.id} style={{ right: 16 + (i % 4) * 66 }} initial={{ y: 30, opacity: 0, scale: 0.5 }} animate={{ y: -50, opacity: 1, scale: 1 }} exit={{ y: -160, opacity: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}><span>{e.e}</span>{m && <small>{m.name}</small>}</motion.div>; })}</AnimatePresence></div>
    {x.me && <div className={`emote-dock${open ? ' open' : ''}`}>{open && EMOTES.map((e) => <button type="button" key={e} onClick={() => { x.emote(e); set(false); }}>{e}</button>)}<button type="button" className="emote-t" aria-label="Send a reaction" aria-expanded={open} onClick={() => set(!open)}>{open ? '✕' : '😀'}</button></div>}</>;
}
