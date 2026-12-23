import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { leagueFor, LEAGUES, pool, POOLS } from '../core/data';
import { BUDGETS, MAX_MANAGERS, TIMERS } from '../core/game';
import { KITS } from '../core/kits';
import type { GameState, Manager } from '../core/types';
import { useSession } from '../net/session';
import { Btn, Seg, Sheet, Shirt } from './bits';
import { Face } from './Card';

export function Lobby({ s }: { s: GameState }) {
  const x = useSession(); const host = x.isHost; const st = s.settings; const [kit, setKit] = useState<string | null>(null), [copied, setCopied] = useState(false);
  const total = s.managers.length + st.bots; const link = `${location.origin}${location.pathname}?room=${s.code}`;
  const share = async () => { const d = { title: 'Galactico', text: `Join my football auction. Room code ${s.code}`, url: link }; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share(d); else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } } catch { /* cancelled */ } };
  const faces = useMemo(() => Object.fromEntries(POOLS.map((p) => [p.id, pool(p.id).filter((q) => q.img).sort((a, b) => (p.id === 'form' ? (b.f ?? 0) - (a.f ?? 0) : 0) || b.o - a.o).slice(0, 4)])), []);
  const editing = s.managers.find((m) => m.id === kit); const mine = (m: Manager) => s.mode === 'local' || m.client === x.client;
  const start = <Btn big className="start" disabled={total < 2} onClick={() => x.act({ t: 'start' })}>Start the auction<small>{total < 2 ? 'Add another player or a bot' : `${total} managers, €${st.budget}M each`}</small></Btn>;
  return <div className="lobby">
    <section className="lobby-l">
      {s.mode === 'online' && <div className="roomcode"><p>Room code</p><strong aria-label={s.code.split('').join(' ')}>{s.code.split('').map((c, i) => <span key={i}>{c}</span>)}</strong><Btn tone="soft" onClick={share}>{copied ? 'Link copied' : 'Invite friends'}</Btn></div>}
      <h2>Managers <small>{total} of {MAX_MANAGERS}</small></h2>
      <ul className="mans"><AnimatePresence initial={false}>
        {s.managers.map((m) => <motion.li layout key={m.id} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className={m.online === false ? 'off' : ''}>
          <button type="button" className="kitbtn" disabled={!mine(m)} aria-label={`Change ${m.name}'s kit`} onClick={() => setKit(m.id)}><Shirt kit={m.kit} size={48} /></button>
          {mine(m) ? <input aria-label="Manager name" defaultValue={m.name} key={m.name} maxLength={14} onBlur={(e) => e.target.value.trim() && e.target.value !== m.name && x.act({ t: 'rename', mid: m.id, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /> : <b>{m.name}</b>}
          {s.mode === 'online' && <small>{m.client === s.hostClient ? 'Host' : m.online === false ? 'Away' : 'Ready'}</small>}
          {host && (s.mode === 'local' ? s.managers.length > 1 : m.client !== s.hostClient) && <button type="button" className="x" aria-label={`Remove ${m.name}`} onClick={() => x.act({ t: 'remove', mid: m.id })}><svg viewBox="0 0 24 24" width="18"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button>}
        </motion.li>)}
        {Array.from({ length: st.bots }, (_, i) => <motion.li layout key={'b' + i} className="bot" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}><span className="botface" aria-hidden="true"><svg viewBox="0 0 40 40" width="40"><rect x="6" y="10" width="28" height="22" rx="7" /><circle cx="15" cy="20" r="3" fill="var(--night)" /><circle cx="25" cy="20" r="3" fill="var(--night)" /><path d="M15 27h10M20 10V5" stroke="var(--night)" strokeWidth="2.5" /><circle cx="20" cy="5" r="2.5" /></svg></span><b>Bot manager</b><small>{st.level}</small></motion.li>)}
      </AnimatePresence></ul>
      {s.mode === 'local' && host && total < MAX_MANAGERS + (st.bots ? 1 : 0) && s.managers.length < MAX_MANAGERS && <Btn tone="line" onClick={() => x.act({ t: 'addLocal' })}>Add a player on this device</Btn>}
      {s.mode === 'online' && !x.me && <p className="note">You’re watching this room.</p>}
    </section>
    <section className="lobby-r">
      <h2>Player pool</h2>
      <div className="pools" role="radiogroup" aria-label="Player pool">{POOLS.map((p) => <button type="button" role="radio" aria-checked={st.pool === p.id} disabled={!host} key={p.id} className={`pool p-${p.id}${st.pool === p.id ? ' on' : ''}`} onClick={() => x.act({ t: 'settings', s: { pool: p.id } })}><span className="pool-f">{faces[p.id].map((f) => <Face key={f.id} p={f} />)}</span><b>{p.name}</b><small>{p.blurb}</small></button>)}</div>
      <h2>League for round 1</h2>
      <div className="lgs" role="radiogroup" aria-label="Round 1 league">{LEAGUES.map((l) => { const on = leagueFor(st.league, st.pool) === l.id; return <button type="button" role="radio" aria-checked={on} disabled={!host} key={l.id} className={`lg l-${l.id}${on ? ' on' : ''}`} onClick={() => x.act({ t: 'settings', s: { league: l.id } })}><b>{l.name}</b><small>{l.blurb}</small></button>; })}</div>
      <div className="opts">
        <div><h3>League season</h3><Seg label="League season" value={st.season} disabled={!host} options={[{ v: 'short', l: `Short, ${Math.max(10, total + 6 + (total % 2))} teams` }, { v: 'full', l: 'Full league' }]} onChange={(v) => x.act({ t: 'settings', s: { season: v } })} /></div>
        <div><h3>AI bots</h3><div className="stepper"><button type="button" aria-label="Fewer bots" disabled={!host || st.bots <= 0} onClick={() => x.act({ t: 'settings', s: { bots: st.bots - 1 } })}>−</button><output>{st.bots === 0 ? 'None' : st.bots}</output><button type="button" aria-label="More bots" disabled={!host || total >= MAX_MANAGERS} onClick={() => x.act({ t: 'settings', s: { bots: st.bots + 1 } })}>+</button></div></div>
        <div className={st.bots ? '' : 'mute'}><h3>Bot difficulty</h3><Seg label="Bot difficulty" value={st.level} disabled={!host || !st.bots} options={[{ v: 'easy', l: 'Easy' }, { v: 'medium', l: 'Medium' }, { v: 'hard', l: 'Hard' }]} onChange={(v) => x.act({ t: 'settings', s: { level: v } })} /></div>
        <div><h3>Bid clock</h3><Seg label="Bid clock" value={st.timer} disabled={!host} options={TIMERS.map((v) => ({ v, l: `${v}s` }))} onChange={(v) => x.act({ t: 'settings', s: { timer: v } })} /></div>
        <div><h3>Budget each</h3><Seg label="Budget" value={st.budget} disabled={!host} options={BUDGETS.map((v) => ({ v, l: `€${v}M` }))} onChange={(v) => x.act({ t: 'settings', s: { budget: v } })} /></div>
      </div>
      {host ? start : <p className="waiting"><span className="spin" />Waiting for {s.managers.find((m) => m.client === s.hostClient)?.name ?? 'the host'} to start</p>}
    </section>
    {editing && <Sheet title="Choose your kit" onClose={() => setKit(null)}><div className="kits">{KITS.map((k, i) => { const by = s.managers.find((m) => m.kit === i); return <button type="button" key={i} aria-label={k.name} aria-pressed={editing.kit === i} disabled={!!by && by !== editing} className={editing.kit === i ? 'on' : ''} onClick={() => { x.act({ t: 'kit', mid: editing.id, kit: i }); setKit(null); }}><Shirt kit={i} size={72} dim={!!by && by !== editing} /><small>{by && by !== editing ? by.name : k.name}</small></button>; })}</div></Sheet>}
  </div>;
}
