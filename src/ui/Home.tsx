import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { player, pool } from '../core/data';
import { cleanName } from '../core/game';
import { useSession } from '../net/session';
import { Btn, Sheet } from './bits';
import { PlayerCard } from './Card';
import { nav, nights } from './nav';
import { Help, SoundBtn } from './App';

const saved = () => { try { return localStorage.getItem('galactico.name') ?? ''; } catch { return ''; } };
export function Home() {
  const x = useSession(); const url = useMemo(() => (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().slice(0, 5), []);
  const [name, setName] = useState(saved), [code, setCode] = useState(url), [on, setOn] = useState(!!url), [help, setHelp] = useState(false), [credits, setCredits] = useState(false), [need, setNeed] = useState('');
  const hero = useMemo(() => { const best = pool('all').filter((p) => p.img && p.o >= 89); const ic = pool('icons').filter((p) => p.img && p.o >= 94); if (!ic.length) ic.push(pool('icons')[0]); const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]; const i = pick(ic), cur = best.filter((p) => p.n !== i.n); const a = pick(cur); let b = pick(cur); while (b === a) b = pick(cur); return [a, i, b].map((p) => player(p.id)); }, []);
  const save = x.saved(), last = x.lastRoom(); const ok = () => { const n = cleanName(name); if (!n) { setNeed('Enter your name so your friends know who is bidding.'); return null; } try { localStorage.setItem('galactico.name', n); } catch { /* */ } return n; };
  return <div className="home">
    <div className="home-top">{nights().length > 0 && <Btn tone="soft" onClick={() => nav.open({ k: 'history', tab: 'past' })}>Past games</Btn>}<Btn tone="soft" onClick={() => setHelp(true)}>How to play</Btn><SoundBtn /></div>
    <div className="fan" aria-hidden="true">{hero.map((p, i) => <motion.div key={p.id} className={`fan-${i}`} initial={{ y: 260, rotate: 0, opacity: 0 }} animate={{ y: 0, rotate: [-11, 0, 11][i], opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 15, delay: [0.12, 0.32, 0.2][i] }}><PlayerCard p={p} /></motion.div>)}</div>
    <div className="home-main">
      <h1 className="logo">Galactico</h1><p className="lead">Outbid your friends for real players, then watch your teams fight it out.</p>
      {x.error && <p className="err" role="alert">{x.error}</p>}
      {x.joining ? <div className="panel joining"><span className="spin" /><p>Finding room {code || last?.code}</p><Btn tone="line" onClick={() => x.leave()}>Cancel</Btn></div> : !on ? <div className="home-cta">
        <Btn big onClick={() => x.local()}>Play on this device<small>Pass and play, or take on bots</small></Btn><Btn big tone="pink" onClick={() => setOn(true)}>Play online<small>Everyone bids from their own phone</small></Btn>
        {save && <Btn tone="line" onClick={() => x.resume()}>Continue your saved game</Btn>}{last && <Btn tone="line" onClick={() => { setCode(last.code); void x.join(last.code, last.name); }}>Rejoin room {last.code}</Btn>}
      </div> : <form className="panel online" onSubmit={(e) => { e.preventDefault(); const n = ok(); if (n && code.length === 5) void x.join(code, n); }}>
        <label>Your name<input value={name} maxLength={14} autoComplete="nickname" onChange={(e) => { setName(e.target.value); setNeed(''); }} placeholder="Manager name" /></label>{need && <p className="err" role="alert">{need}</p>}
        <label>Room code<input className="code-in" value={code} maxLength={5} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABCDE" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
        <Btn type="submit" tone="pink" disabled={code.length !== 5}>Join room</Btn><div className="or"><span>or</span></div><Btn onClick={() => { const n = ok(); if (n) x.host(n); }}>Create a new room</Btn><button type="button" className="link" onClick={() => setOn(false)}>Back</button>
      </form>}
      <footer><button type="button" className="link" onClick={() => setCredits(true)}>Data and photo credits</button><span>Unofficial fan game, not affiliated with any club, league or publisher.</span></footer>
    </div>
    {help && <Help onClose={() => setHelp(false)} />}{credits && <Credits onClose={() => setCredits(false)} />}
  </div>;
}
function Credits({ onClose }: { onClose: () => void }) {
  const [c, set] = useState<string[][] | null>(null), [q, setQ] = useState(''); useMemo(() => { fetch(`${import.meta.env.BASE_URL}data/credits.json`).then((r) => r.json()).then(set, () => set([])); }, []);
  const l = c?.filter((r) => r[0].toLowerCase().includes(q.toLowerCase())) ?? [];
  return <Sheet title="Data and photo credits" onClose={onClose}><p>Ratings are our own. For current players they are worked out from public match records (goals, assists, results, minutes and strength of opposition since 2022, plus market value) in the open <a href="https://github.com/dcaribou/transfermarkt-datasets" target="_blank" rel="noreferrer">transfermarkt-datasets</a> (CC0). Nobody publishes top speed or strength for everyone, so those two are estimates from position, age and height. Players with no top-flight record start on 70. Icon ratings are our judgement of each player at his peak. Form comes from published 2026-27 statistics up to December 2026. Flags by flagcdn.com.</p><p>Photos are from Wikimedia Commons, cropped to fit the cards, under the licence listed for each.</p><p>Sounds, trimmed and mixed, are also from Wikimedia Commons: crowd by <a href="https://commons.wikimedia.org/wiki/File:Arrowhead_Stadium_crowd_noise.wav" target="_blank" rel="noreferrer">Kj1595</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, and so is our edit), applause by Sandermotions, whistle by SpliceSound, wood knocks by stephan and Asud12 (public domain or CC0).</p><input type="search" placeholder="Find a player" aria-label="Find a player" value={q} onChange={(e) => setQ(e.target.value)} />
    <ul className="credits">{l.slice(0, q ? 60 : 200).map((r, i) => <li key={i}><b>{r[0]}</b> <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(r[1].replace(/ /g, '_'))}`} target="_blank" rel="noreferrer">{r[2] || 'Author on file page'}</a>, {r[4] ? <a href={r[4]} target="_blank" rel="noreferrer">{r[3]}</a> : r[3]}</li>)}</ul>{!q && l.length > 200 && <p>Search to see the other {l.length - 200}.</p>}</Sheet>;
}
