import type { Player, PoolId } from './types';
export interface World { clubs: { name: string; short: string; nat: string; kit: number; f: string; xi: Player[] }[]; nations: { name: string; short: string; kit: number; f: string; xi: Player[] }[] }
interface Bundle { players: Player[]; world: World; flags: Record<string, string>; credits?: unknown }
let B: Bundle | null = null; const byId = new Map<number, Player>();
export function install(b: Bundle) { B = b; byId.clear(); for (const p of b.players) byId.set(p.id, p); }
export async function load() { if (!B) { const r = await fetch(`${import.meta.env.BASE_URL}data/game.json?v=${__BUILD__}`); if (!r.ok) throw new Error('Player data did not load'); install(await r.json()); } return B!; }
export const player = (id: number): Player => byId.get(id)!;
export const world = () => B!.world;
export const flagOf = (nat: string) => { const c = B!.flags[nat]; return c ? `${import.meta.env.BASE_URL}flags/${c}.webp` : null; };
export const photo = (p: Player) => (p.img ? `${import.meta.env.BASE_URL}photos/${p.id}.webp` : null);
export const pool = (id: PoolId) => B!.players.filter((p) => p.k.includes(id));
/** In the form pool a player on a hot streak plays above their base rating. */
export const formBoost = (f = 0) => (f >= 9.5 ? 4 : f >= 9 ? 3 : f >= 8.2 ? 2 : f >= 7.4 ? 1 : 0);
export function boosted(p: Player): Player { const b = formBoost(p.f); return b ? { ...p, o: Math.min(97, p.o + b), s: p.s.map((v) => Math.min(99, v + b)), h: p.h + b } : p; }
export const get = (id: number, pl: PoolId) => (pl === 'form' ? boosted(player(id)) : player(id));
export const group = (p: Player): 'GK' | 'DEF' | 'MID' | 'FWD' => p.p === 'GK' ? 'GK' : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.p) ? 'DEF' : ['ST', 'CF', 'LW', 'RW'].includes(p.p) ? 'FWD' : 'MID';
export const POOLS: { id: PoolId; name: string; blurb: string }[] = [
  { id: 'pl', name: 'Premier League', blurb: 'All 20 clubs, 2026-27 squads' },
  { id: 'll', name: 'La Liga', blurb: 'All 20 clubs, 2026-27 squads' },
  { id: 'all', name: 'All current players', blurb: 'The best 420 from every league' },
  { id: 'form', name: 'Best current form', blurb: 'This season’s hottest, with rating boosts' },
  { id: 'icons', name: 'Icons', blurb: 'Pelé to Pirlo, in their prime' },
];
