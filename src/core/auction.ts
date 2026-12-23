import { clamp, hash, rng, shuffle } from './rng';
import { get, group, pool } from './data';
import { suggest, assign, formation } from './formations';
import { SQUAD, type GameState, type Lot, type Manager, type Player, type PoolId } from './types';

export const STEPS = [1, 5, 10];
export const INTRO_MS = 1700, SOLD_MS = 2600, UNSOLD_MS = 1300, GRACE_MS = 1100;
const full = (m: Manager) => m.squad.length >= SQUAD;
/** €1M stays reserved for every other empty shirt, so nobody can strand themselves. */
export const maxBid = (m: Manager) => (full(m) ? 0 : m.budget - (SQUAD - m.squad.length - 1));
export const openingPrice = (o: number) => (o >= 90 ? 25 : o >= 87 ? 15 : o >= 84 ? 8 : o >= 81 ? 4 : o >= 78 ? 2 : 1);
export const nextMin = (l: Lot) => (l.leader ? l.price + 1 : l.open);

/** Random order, but every stretch of eleven lots carries a sensible mix of positions, so
 *  goalkeepers don't all turn up at the end. */
export function buildDeck(p: PoolId, seed: number, teams: number): number[] {
  const r = rng(hash(seed, 'deck')); const all = pool(p);
  const q = { GK: [] as Player[], DEF: [] as Player[], MID: [] as Player[], FWD: [] as Player[] };
  for (const x of all) q[group(x)].push(x);
  const need = teams * SQUAD; const share = { GK: 1.35, DEF: 4, MID: 3.4, FWD: 3 };
  const bags = Object.fromEntries((Object.keys(q) as (keyof typeof q)[]).map((g) => {
    // lean towards better players when few teams are in, so small games still see the stars
    const sorted = q[g].sort((a, b) => b.o - a.o || a.id - b.id); const take = Math.min(sorted.length, Math.ceil((need / 11) * share[g] * 3.2) + 8);
    return [g, shuffle(sorted.slice(0, take), r).concat(shuffle(sorted.slice(take), r))];
  })) as typeof q;
  const deck: number[] = []; let carry = 0;
  while (Object.values(bags).some((b) => b.length)) {
    carry += 0.35; const gks = 1 + (carry >= 1 ? 1 : 0); if (carry >= 1) carry -= 1;
    const block = [...bags.GK.splice(0, gks), ...bags.DEF.splice(0, 4), ...bags.MID.splice(0, 3), ...bags.FWD.splice(0, 3)];
    deck.push(...shuffle(block, r).map((x) => x.id));
  }
  return deck;
}
export const lotLimit = (s: GameState) => Math.min(s.deck.length, Math.ceil(s.managers.length * SQUAD * 1.9) + 12);

export function startAuction(s: GameState, now: number) {
  s.phase = 'auction'; s.deck = buildDeck(s.settings.pool, s.seed, s.managers.length); s.deckPos = 0; s.log = [];
  for (const m of s.managers) { m.budget = s.settings.budget; m.squad = []; m.lineup = undefined; m.formation = undefined; m.ready = false; }
  nextLot(s, now);
}
export function nextLot(s: GameState, now: number) {
  if (s.managers.every(full)) { s.lot = null; return finishAuction(s, now); }
  if (s.deckPos >= lotLimit(s)) { autoFill(s); s.lot = null; return finishAuction(s, now); }
  const pid = s.deck[s.deckPos++]; const p = get(pid, s.settings.pool);
  const rich = Math.max(...s.managers.filter((m) => !full(m)).map(maxBid));
  const open = Math.max(1, Math.min(openingPrice(p.o), rich));
  s.lot = { n: s.deckPos, pid, open, price: open, leader: null, passed: [], status: 'intro', until: now + INTRO_MS, deadline: now + INTRO_MS + s.settings.timer * 1000, bids: 0 };
}
export const canBid = (s: GameState, m: Manager) => { const l = s.lot; return !!l && (l.status === 'live' || l.status === 'intro') && !full(m) && !l.passed.includes(m.id) && l.leader !== m.id && maxBid(m) >= nextMin(l); };

export function bid(s: GameState, mid: string, amount: number, lotN: number, now: number): boolean {
  const l = s.lot, m = s.managers.find((x) => x.id === mid);
  if (!l || !m || l.n !== lotN || l.status !== 'live' || now > l.deadline + 350) return false;
  if (l.leader === mid || full(m) || l.passed.includes(mid)) return false;
  amount = Math.floor(amount); if (!(amount >= nextMin(l)) || amount > maxBid(m)) return false;
  l.price = amount; l.leader = mid; l.bids++; l.h = [...(l.h ?? []), [mid, amount] as [string, number]].slice(-5); l.deadline = now + s.settings.timer * 1000; settleEarly(s, now); return true;
}
export function pass(s: GameState, mid: string, lotN: number, now: number): boolean {
  const l = s.lot; if (!l || l.n !== lotN || l.status !== 'live' || l.leader === mid || l.passed.includes(mid)) return false;
  if (!s.managers.some((m) => m.id === mid)) return false;
  l.passed.push(mid); settleEarly(s, now); return true;
}
/** Nobody left who could raise: cut the clock to a short "going, going, gone". */
function settleEarly(s: GameState, now: number) {
  const l = s.lot!; if (!s.managers.some((m) => canBid(s, m))) l.deadline = Math.min(l.deadline, now + (l.leader ? GRACE_MS : 350));
}
export function tickAuction(s: GameState, now: number): boolean {
  const l = s.lot; if (!l) return false;
  if (l.status === 'intro') { if (now < l.until) return false; l.status = 'live'; l.deadline = now + s.settings.timer * 1000; settleEarly(s, now); return true; }
  if (l.status === 'live') {
    if (now < l.deadline) return false;
    if (l.leader) {
      const m = s.managers.find((x) => x.id === l.leader)!; m.budget -= l.price; m.squad.push({ pid: l.pid, price: l.price });
      s.log.push({ pid: l.pid, mid: m.id, price: l.price }); l.status = 'sold'; l.until = now + SOLD_MS;
    } else { s.log.push({ pid: l.pid, mid: null, price: 0 }); l.status = 'unsold'; l.until = now + UNSOLD_MS; }
    return true;
  }
  if (now >= l.until) { nextLot(s, now); return true; }
  return false;
}
/** Hands remaining empty shirts to free agents at €1M, choosing players who fit the gaps. */
export function autoFill(s: GameState) {
  const used = new Set(s.managers.flatMap((m) => m.squad.map((x) => x.pid)));
  const free = pool(s.settings.pool).map((p) => get(p.id, s.settings.pool)).filter((p) => !used.has(p.id)).sort((a, b) => a.o - b.o || a.id - b.id);
  const r = rng(hash(s.seed, 'fill'));
  const want = { GK: 1, DEF: 4, MID: 3, FWD: 3 };
  // only bots left bidding: they keep drawing from the deck, so jumping ahead doesn't weaken them
  const onlyBots = s.managers.every((m) => m.kind === 'bot' || full(m)), at = new Map(s.deck.map((id, i) => [id, i]));
  for (const m of s.managers) while (!full(m)) {
    const c = { GK: 0, DEF: 0, MID: 0, FWD: 0 }; for (const e of m.squad) c[group(get(e.pid, s.settings.pool))]++;
    const g = (Object.keys(want) as (keyof typeof want)[]).sort((a, b) => c[a] / want[a] - c[b] / want[b])[0];
    const c1 = free.filter((p) => group(p) === g), c2 = (c1.length ? c1 : free).slice(0, 25); const later = onlyBots && c1.length ? c1.filter((q) => at.has(q.id)).sort((x, y) => at.get(x.id)! - at.get(y.id)!)[0] : undefined; const p = later ?? r.pick(c2);
    free.splice(free.indexOf(p), 1); m.budget = Math.max(0, m.budget - 1); m.squad.push({ pid: p.id, price: 1 }); s.log.push({ pid: p.id, mid: m.id, price: 1 });
  }
}
function finishAuction(s: GameState, now: number) {
  s.phase = 'lineup'; s.lineupDeadline = now + 150_000;
  for (const m of s.managers) {
    const best = suggest(m.squad.map((e) => get(e.pid, s.settings.pool)))[0];
    m.formation = best.id; m.lineup = best.lineup; m.ready = m.kind === 'bot';
  }
}
export function setFormation(s: GameState, mid: string, id: string) {
  const m = s.managers.find((x) => x.id === mid); if (!m || s.phase !== 'lineup' || m.ready) return false;
  m.formation = formation(id).id; m.lineup = assign(m.squad.map((e) => get(e.pid, s.settings.pool)), formation(id)).lineup; return true;
}
export function swap(s: GameState, mid: string, a: number, b: number) {
  const m = s.managers.find((x) => x.id === mid); if (!m?.lineup || s.phase !== 'lineup' || m.ready) return false;
  if (![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < 11)) return false;
  [m.lineup[a], m.lineup[b]] = [m.lineup[b], m.lineup[a]]; return true;
}
export { clamp };
