import { get, group, pool } from './data';
import { canBid, maxBid, nextMin, lotLimit } from './auction';
import { clamp, hash, rng } from './rng';
import { SQUAD, type GameState, type Level, type Manager, type Player } from './types';

export const BOT_NAMES = ['Gaffer Gio', 'Dugout Dana', 'Sir Clive', 'Coach Kofi', 'Mister Lupo', 'Boss Ximena', 'Prof. Haas', 'Big Ange'];
const WANT = { GK: 1, DEF: 4, MID: 3, FWD: 3 } as const;
const TRAITS: Record<Level, { noise: number; need: number; pace: number; react: [number, number]; nudge: number; star: number; steep: number; picky: number }> = {
  // easy bots misjudge prices and barely think about positions; hard bots price tightly, fill gaps and push rivals up
  easy: { noise: 0.5, need: 0.35, pace: 0.35, react: [900, 3600], nudge: 0, star: 1.3, steep: 0.55, picky: 0 },
  medium: { noise: 0.24, need: 0.75, pace: 0.75, react: [600, 2600], nudge: 0.1, star: 1.05, steep: 0.85, picky: 0.6 },
  hard: { noise: 0.09, need: 1, pace: 1.12, react: [450, 2000], nudge: 0.3, star: 1, steep: 1, picky: 1 },
};
/** Price curve: every rating point is worth about 20% more, then scaled so that the players likely
 *  to be bought cost, in total, what the room has to spend. */
const raw = (o: number) => Math.pow(1.21, o - 76);
const cache = new Map<string, [number, number]>();
/** [price scale, rating of the typical player who will end up in a squad] */
function scale(s: GameState): [number, number] {
  const key = `${s.seed}|${s.settings.pool}|${s.managers.length}|${s.settings.budget}`; const c = cache.get(key); if (c) return c;
  const n = s.managers.length * SQUAD; const seen = s.deck.slice(0, Math.ceil(n * 1.35)).map((i) => get(i, s.settings.pool)).sort((a, b) => b.o - a.o).slice(0, n);
  const sum = seen.reduce((a, p) => a + raw(p.o), 0); const v = ((s.settings.budget - SQUAD) * s.managers.length * 0.97) / Math.max(1, sum); const out: [number, number] = [v, seen[Math.floor(n * 0.5)]?.o ?? 78]; cache.set(key, out); return out;
}
export function marketValue(s: GameState, p: Player) { return Math.max(1, Math.round(raw(p.o) * scale(s)[0])); }

export function valuation(s: GameState, m: Manager, p: Player): number {
  const lv = m.level ?? 'medium', tr = TRAITS[lv]; const r = rng(hash(s.seed, m.id, p.id, 'val'));
  const [sc, mid] = scale(s); let v = raw(p.o) * sc; const flat = raw(mid) * sc; v = flat + (v - flat) * tr.steep;
  if (p.o >= 87) v *= tr.star;
  const c = { GK: 0, DEF: 0, MID: 0, FWD: 0 }; let same = 0; for (const e of m.squad) { const q = get(e.pid, s.settings.pool); c[group(q)]++; if (q.p === p.p) same++; }
  const g = group(p), left = SQUAD - m.squad.length; const short = (Object.keys(WANT) as (keyof typeof WANT)[]).reduce((a, k) => a + Math.max(0, WANT[k] - c[k]), 0);
  let need = 1;
  if (g === 'GK') need = c.GK === 0 ? 1.12 : 0.03;
  else if (c[g] >= WANT[g] + 2) need = 0.2;
  else if (c[g] >= WANT[g]) need = short >= left ? 0.12 : 0.62;
  else if (g !== 'MID' && same >= (p.p === 'CB' || p.p === 'ST' ? 3 : 2)) need = 0.6;
  // a keeper is running out of chances to arrive
  if (g === 'GK' && c.GK === 0 && left <= 4) need = 1.7;
  v *= 1 + (need - 1) * tr.need;
  // pacing: compare what I hold per empty shirt with the room's average, and loosen up late
  const open = s.managers.filter((x) => x.squad.length < SQUAD);
  const mine = (m.budget - left) / left, room = open.reduce((a, x) => a + x.budget - (SQUAD - x.squad.length), 0) / Math.max(1, open.reduce((a, x) => a + SQUAD - x.squad.length, 0));
  const start = (s.settings.budget - SQUAD) / SQUAD;
  const infl = clamp(0.7 * (mine / start) + 0.3 * (room / start), 0.12, 5); v *= 1 + (infl - 1) * tr.pace;
  const lotsLeft = lotLimit(s) - s.deckPos, slack = lotsLeft / Math.max(1, open.reduce((a, x) => a + SQUAD - x.squad.length, 0));
  if (left <= 4 && need >= 0.6 && p.o >= mid - 1) v = Math.max(v, mine * 0.85 * tr.pace);
  v *= 1 + (r() * 2 - 1) * tr.noise;
  // with plenty of players still to come, a good manager waits for someone better
  const weak = mid - 2 - p.o; if (weak > 0 && slack > 1.15 && need < 1.5 && r() < tr.picky * Math.min(0.97, 0.45 + weak * 0.14)) return 0;
  if (tr.picky && need < 0.25 && slack > 1.1) return 0;
  // never sink the whole purse into one man unless the squad is nearly done
  const cap = left > 2 ? m.budget * (lv === 'easy' ? 0.62 : left > 7 ? 0.46 : 0.58) : m.budget;
  return Math.floor(clamp(v, 1, Math.min(cap, maxBid(m))));
}
export interface BotPlan { key: string; at: number; act: 'bid' | 'pass'; amount: number }
/** Decide what a bot does next about the current lot and when. Re-planned after every bid. */
export function plan(s: GameState, m: Manager, now: number): BotPlan | null {
  const l = s.lot; if (!l || l.status !== 'live' || !canBid(s, m)) return null;
  const tr = TRAITS[m.level ?? 'medium']; const p = get(l.pid, s.settings.pool); const r = rng(hash(s.seed, m.id, l.n, l.bids, 'act'));
  const limit = valuation(s, m, p), min = nextMin(l); const key = `${l.n}:${l.bids}`;
  const window = Math.max(700, l.deadline - now - 500); const wait = Math.min(window, tr.react[0] + r() * (tr.react[1] - tr.react[0]) + (min > limit * 0.75 ? 300 + r() * 700 : 0));
  // hard bots sometimes push a rival's price a little past their own valuation, but only while it is safe
  const push = r() < tr.nudge && l.leader && min < limit * 1.12 && m.budget > s.settings.budget * 0.35 ? 1.12 : 1;
  if (min > limit * push) return { key, at: now + Math.min(window, 500 + r() * 2200), act: 'pass', amount: 0 };
  const room = limit - min; let step = 0;
  if (room > 60) step = r.pick([14, 19, 24]); else if (room > 25) step = r.pick([4, 9, 9]); else if (room > 8) step = r.pick([1, 4, 4]);
  if (!l.leader && r() < 0.6) step = Math.min(step, 9);
  return { key, at: now + wait, act: 'bid', amount: Math.min(maxBid(m), min + step) };
}
export const poolSize = (s: GameState) => pool(s.settings.pool).length;
