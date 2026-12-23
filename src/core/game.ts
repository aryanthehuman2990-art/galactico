import { autoFill, bid, nextLot, pass, setFormation, startAuction, swap, tickAuction } from './auction';
import { BOT_NAMES } from './bots';
import { KITS } from './kits';
import { hash } from './rng';
import { season, type Stage } from './season';
import type { Clock, GameState, Manager, Settings } from './types';

export const MAX_MANAGERS = 8;
export const BUDGETS = [300, 500, 1000], TIMERS = [5, 8, 10, 15];
export type Action =
  | { t: 'join'; client: string; name: string } | { t: 'rename'; mid: string; name: string } | { t: 'kit'; mid: string; kit: number }
  | { t: 'addLocal' } | { t: 'remove'; mid: string } | { t: 'settings'; s: Partial<Settings> } | { t: 'start' }
  | { t: 'bid'; mid: string; amount: number; lot: number } | { t: 'pass'; mid: string; lot: number } | { t: 'finishAuction' }
  | { t: 'formation'; mid: string; id: string } | { t: 'swap'; mid: string; a: number; b: number } | { t: 'ready'; mid: string; on: boolean } | { t: 'kickoff' }
  | { t: 'next' } | { t: 'speed'; v: number } | { t: 'pauseMatch'; on: boolean } | { t: 'skip' } | { t: 'skipRound' } | { t: 'jump'; md: number } | { t: 'pauseAuction'; on: boolean } | { t: 'again' };
/** Actions only the host's device may send. Everyone else may only act for their own manager. */
export const HOST_ONLY = new Set<Action['t']>(['addLocal', 'remove', 'settings', 'start', 'finishAuction', 'kickoff', 'next', 'speed', 'pauseMatch', 'skip', 'skipRound', 'jump', 'pauseAuction', 'again']);

export const uid = () => Math.random().toString(36).slice(2, 10);
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALPHA[b % ALPHA.length]).join('');
export const cleanName = (n: string) => [...n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('');

export function newGame(mode: 'local' | 'online', client: string, code: string): GameState {
  return { v: 1, code, build: __BUILD__, mode, hostClient: client, epoch: 1, seed: crypto.getRandomValues(new Uint32Array(1))[0], phase: 'lobby', settings: { pool: 'pl', timer: 10, budget: 500, bots: 2, level: 'medium', league: 'auto', season: 'short' }, managers: [], deck: [], deckPos: 0, lot: null, log: [], round: null, lineupDeadline: 0, pausedAt: 0 };
}
const freeKit = (s: GameState) => { for (let i = 0; i < KITS.length; i++) if (!s.managers.some((m) => m.kit === i)) return i; return 0; };
const uniqueName = (s: GameState, n: string, self?: string) => { let base = cleanName(n) || 'Manager', x = base, i = 2; while (s.managers.some((m) => m.id !== self && m.name.toLowerCase() === x.toLowerCase())) x = `${[...base].slice(0, 12).join('')} ${i++}`; return x; };
const human = (s: GameState, name: string, client?: string): Manager => ({ id: uid(), name: uniqueName(s, name), kit: freeKit(s), kind: 'human', client, online: true, budget: s.settings.budget, squad: [] });
export const stageOf = (s: GameState): Stage => season(s)[s.phase as 'r1' | 'r2' | 'r3'];
const clock = (now: number, speed = 1): Clock => ({ at: 0, from: now, speed });
export const matchTime = (c: Clock, now: number) => (c.paused ? c.at : c.at + ((now - c.from) / 1000) * c.speed);
const anchor = (c: Clock, now: number) => { c.at = matchTime(c, now); c.from = now; };

/** Applies one action in place. Returns false when the action was not allowed, so nothing is broadcast. */
export function apply(s: GameState, a: Action, now: number): boolean {
  const m = 'mid' in a ? s.managers.find((x) => x.id === a.mid) : undefined;
  switch (a.t) {
    case 'join': {
      const mine = s.managers.find((x) => x.client === a.client); if (mine) { mine.online = true; return true; }
      // someone back on another phone: same name, and that seat is empty
      const seat = s.managers.find((x) => x.kind === 'human' && x.online === false && x.name.toLowerCase() === cleanName(a.name).toLowerCase()); if (seat && s.phase !== 'lobby') { seat.client = a.client; seat.online = true; return true; }
      if (s.phase !== 'lobby') return false;
      if (s.managers.length + s.settings.bots >= MAX_MANAGERS) { if (s.settings.bots > 0) s.settings.bots--; else return false; }
      s.managers.push(human(s, a.name, a.client)); return true;
    }
    case 'addLocal': if (s.phase !== 'lobby' || s.managers.length >= MAX_MANAGERS) return false; if (s.managers.length + s.settings.bots >= MAX_MANAGERS) s.settings.bots--; s.managers.push(human(s, `Player ${s.managers.length + 1}`)); return true;
    case 'rename': if (!m || s.phase !== 'lobby') return false; m.name = uniqueName(s, a.name, m.id); return true;
    case 'kit': if (!m || s.phase !== 'lobby' || !KITS[a.kit] || s.managers.some((x) => x.kit === a.kit)) return false; m.kit = a.kit; return true;
    case 'remove': if (!m || s.phase !== 'lobby' || (s.mode === 'online' && m.client === s.hostClient)) return false; s.managers = s.managers.filter((x) => x !== m); return true;
    case 'settings': {
      if (s.phase !== 'lobby') return false; const n = { ...s.settings, ...a.s };
      n.bots = Math.max(0, Math.min(MAX_MANAGERS - s.managers.length, Math.floor(n.bots))); s.settings = n; return true;
    }
    case 'start': {
      const used = s.managers.length; if (s.phase !== 'lobby' || used < 1 || used + s.settings.bots < 2) return false;
      const names = [...BOT_NAMES].sort((x, y) => hash(s.seed, x) - hash(s.seed, y));
      for (let i = 0; i < s.settings.bots; i++) s.managers.push({ id: 'bot' + i, name: uniqueName(s, names[i]), kit: freeKit(s), kind: 'bot', level: s.settings.level, online: true, budget: s.settings.budget, squad: [] });
      startAuction(s, now); return true;
    }
    case 'bid': return !s.pausedAt && bid(s, a.mid, a.amount, a.lot, now);
    case 'pass': return !s.pausedAt && pass(s, a.mid, a.lot, now);
    case 'pauseAuction': {
      if (s.phase !== 'auction' || !s.lot || a.on === !!s.pausedAt) return false;
      if (a.on) s.pausedAt = now; else { const d = now - s.pausedAt; s.lot.deadline += d; s.lot.until += d; s.pausedAt = 0; } return true;
    }
    case 'finishAuction': if (s.phase !== 'auction') return false; s.pausedAt = 0; autoFill(s); nextLot(s, now); return true;
    case 'formation': return setFormation(s, a.mid, a.id);
    case 'swap': return swap(s, a.mid, a.a, a.b);
    case 'ready': if (!m || s.phase !== 'lineup') return false; m.ready = a.on; if (s.managers.every((x) => x.ready)) begin(s, 'r1'); return true;
    case 'kickoff': if (s.phase !== 'lineup') return false; for (const x of s.managers) x.ready = true; begin(s, 'r1'); return true;
    case 'next': return next(s, now);
    case 'skip': if (s.round?.stage !== 'play') return false; s.round.stage = 'results'; return true;
    case 'skipRound': if (!s.round || s.round.stage === 'table') return false; s.round.md = stageOf(s).days.length - 1; s.round.stage = 'table'; return true;
    case 'jump': if (!s.round || s.round.stage === 'play' || s.round.stage === 'table' || a.md <= s.round.md || !stageOf(s).days[a.md]) return false; enter(s, a.md, now); return true;
    case 'speed': if (s.round?.stage !== 'play' || ![1, 2, 4].includes(a.v)) return false; anchor(s.round.clock, now); s.round.clock.speed = a.v; return true;
    case 'pauseMatch': if (s.round?.stage !== 'play' || !!s.round.clock.paused === a.on) return false; anchor(s.round.clock, now); s.round.clock.paused = a.on; return true;
    case 'again': {
      if (s.phase === 'lobby') return false; s.phase = 'lobby'; s.managers = s.managers.filter((x) => x.kind === 'human');
      for (const x of s.managers) Object.assign(x, { budget: s.settings.budget, squad: [], lineup: undefined, formation: undefined, ready: false });
      s.seed = hash(s.seed, now); s.round = null; s.lot = null; s.log = []; s.deck = []; s.deckPos = 0; s.pausedAt = 0; return true;
    }
  }
}
function begin(s: GameState, p: 'r1' | 'r2' | 'r3') { s.phase = p; s.round = { stage: 'intro', md: 0, clock: clock(0) }; }
export const ourFixtures = (s: GameState, md: number) => { const st = stageOf(s); return st.days[md].filter((f) => st.teams.get(f.h)!.mid || st.teams.get(f.a)!.mid); };
/** Matches worth watching on a matchday: ours, or the final if everyone is out. */
export const watchable = (s: GameState, md: number) => { const f = ourFixtures(s, md); const st = stageOf(s); return f.length ? f : st.koFrom !== undefined && md === st.days.length - 1 ? st.days[md] : []; };
/** The next matchday worth jumping to: two of your teams meeting, the last league day, or your next knockout tie. */
export function nextBig(s: GameState): { md: number; why: string } | null {
  const r = s.round; if (!r) return null; const st = stageOf(s), T = (k: string) => st.teams.get(k)!; const last = (st.koFrom ?? st.days.length) - 1; const from = r.stage === 'intro' ? 1 : r.md + 2;
  if (r.stage !== 'intro' && r.md + 1 > last && r.md + 1 < st.days.length && ourFixtures(s, r.md + 1).length) return null; // never jump over your own knockout tie
  for (let md = from; md < st.days.length; md++) {
    const f = ourFixtures(s, md); const d = f.find((x) => T(x.h).mid && T(x.a).mid); if (d) return { md, why: `${T(d.h).name} v ${T(d.a).name}` };
    if (md === last) return { md, why: st.id === 'r1' ? 'the final day' : st.id === 'r2' ? 'the last league night' : 'the last group games' };
    if (md > last && (f.length || md === st.days.length - 1)) return { md, why: st.labels[md].toLowerCase() };
  }
  return null;
}
function enter(s: GameState, md: number, now: number) { const r = s.round!; const sp = r.clock.speed || 1; r.md = md; r.stage = watchable(s, md).length ? 'play' : 'results'; r.clock = clock(now + 900, sp); }
function next(s: GameState, now: number): boolean {
  const r = s.round; if (!r) return false; const st = stageOf(s); const sp = r.clock.speed || 1;
  if (r.stage === 'intro') { enter(s, 0, now); return true; }
  if (r.stage === 'play') return false;
  if (r.stage === 'results') { if (r.md + 1 < st.days.length) enter(s, r.md + 1, now); else r.stage = 'table'; return true; }
  if (s.phase === 'r1') begin(s, 'r2'); else if (s.phase === 'r2') begin(s, 'r3'); else { s.phase = 'done'; s.round = null; }
  if (s.round) s.round.clock.speed = sp; return true;
}
export const playLength = (s: GameState) => { const st = stageOf(s); return Math.max(...watchable(s, s.round!.md).map((f) => st.results.get(f.id)!.dur)); };
/** Host heartbeat: moves timers on. Returns true when the state changed. */
export function tick(s: GameState, now: number): boolean {
  if (s.phase === 'auction') return !s.pausedAt && tickAuction(s, now);
  if (s.phase === 'lineup' && s.mode === 'online' && now > s.lineupDeadline) return apply(s, { t: 'kickoff' }, now);
  if (s.round?.stage === 'play' && matchTime(s.round.clock, now) > playLength(s) + 1.2) { s.round.stage = 'results'; return true; }
  return false;
}
