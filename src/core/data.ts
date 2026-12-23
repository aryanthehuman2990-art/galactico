import type { LeagueId, Player, PoolId } from './types';
/** A real or made-up side: its best eleven, and a bench to call on when someone has been bought at the auction. */
export interface Club { name: string; short: string; nat: string; kit: number; f: string; ovr: number; xi: Player[]; b: Player[]; lg?: string; ucl?: 1; icon?: 1; d?: number }
export interface World { clubs: Club[]; nations: Club[]; icons: Club[]; form: Club[] }
interface Bundle { players: Player[]; world: World & { men: Player[] }; flags: Record<string, string>; credits?: unknown }
let B: Bundle | null = null; const byId = new Map<number, Player>();
export function install(b: Bundle) { B = b; byId.clear(); const all = new Map<number, Player>(); for (const p of b.players) { byId.set(p.id, p); all.set(p.id, p); } for (const p of b.world.men) all.set(p.id, p);
  const w = b.world; for (const c of [...w.clubs, ...w.nations, ...w.icons, ...w.form]) for (const k of ['xi', 'b'] as const) c[k] = (c[k] as unknown as (number | Player)[]).map((x) => (typeof x === 'number' ? all.get(x)! : x)); }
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
export const LEAGUES: { id: Exclude<LeagueId, 'auto'>; name: string; blurb: string }[] = [
  { id: 'pl', name: 'Premier League', blurb: 'England' }, { id: 'll', name: 'La Liga', blurb: 'Spain' }, { id: 'sa', name: 'Serie A', blurb: 'Italy' }, { id: 'bl', name: 'Bundesliga', blurb: 'Germany' }, { id: 'l1', name: 'Ligue 1', blurb: 'France' },
  { id: 'form', name: 'In-form league', blurb: 'Ten sides of this season’s hottest' }, { id: 'icons', name: 'Legends league', blurb: 'Ten sides full of icons' },
];
export const leagueFor = (l: LeagueId, p: PoolId): Exclude<LeagueId, 'auto'> => (l !== 'auto' ? l : p === 'all' ? 'pl' : p);
export const leagueName = (l: LeagueId, p: PoolId) => LEAGUES.find((x) => x.id === leagueFor(l, p))!.name;
export const leagueClubs = (l: Exclude<LeagueId, 'auto'>): Club[] => (l === 'icons' ? B!.world.icons : l === 'form' ? B!.world.form.map((c) => ({ ...c, xi: c.xi.map(boosted), b: c.b.map(boosted) })) : B!.world.clubs.filter((c) => c.lg === l));
