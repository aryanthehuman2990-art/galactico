export type Pos = 'GK' | 'CB' | 'LB' | 'RB' | 'LWB' | 'RWB' | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM' | 'LW' | 'RW' | 'ST' | 'CF';
export type PoolId = 'pl' | 'll' | 'all' | 'form' | 'icons';
/** The league your teams play Round 1 in. auto follows the player pool. */
export type LeagueId = 'auto' | 'pl' | 'll' | 'sa' | 'bl' | 'l1' | 'form' | 'icons';
export type Level = 'easy' | 'medium' | 'hard';
export interface Player {
  id: number; n: string; full: string; o: number; p: Pos; a: Pos[]; c: string; nat: string;
  /** outfield: pace shooting passing dribbling defending physical. Keeper: diving handling kicking reflexes speed positioning */
  s: number[];
  /** heading, penalties */
  h: number; fk: number;
  /** form 0..10 and [appearances, goals, assists, clean sheets (-1 unknown)] */
  f?: number; fs?: number[];
  k: PoolId[]; img?: 1; icon?: boolean;
}
export interface SquadEntry { pid: number; price: number }
export interface Manager {
  id: string; name: string; kit: number; kind: 'human' | 'bot'; level?: Level;
  client?: string; online?: boolean;
  budget: number; squad: SquadEntry[];
  formation?: string; lineup?: number[]; ready?: boolean;
}
export interface Settings { pool: PoolId; timer: number; budget: number; bots: number; level: Level; league: LeagueId; season: 'short' | 'full' }
export interface Lot {
  n: number; pid: number; open: number; price: number; leader: string | null; passed: string[];
  deadline: number; status: 'intro' | 'live' | 'sold' | 'unsold'; until: number; bids: number;
  /** latest bids on this lot, newest last: [manager, amount] */
  h?: [string, number][];
}
export type Phase = 'lobby' | 'auction' | 'lineup' | 'r1' | 'r2' | 'r3' | 'done';
/** Playback clock shared by every device: match time = at + (now - from) * speed */
export interface Clock { at: number; from: number; speed: number; paused?: boolean }
export interface GameState {
  v: number; code: string; build: string; mode: 'local' | 'online'; hostClient: string; epoch: number;
  seed: number; phase: Phase; settings: Settings; managers: Manager[];
  deck: number[]; deckPos: number; lot: Lot | null; log: { pid: number; mid: string | null; price: number }[];
  round: { stage: 'intro' | 'play' | 'results' | 'table'; md: number; clock: Clock } | null;
  lineupDeadline: number; pausedAt: number;
}
export const SQUAD = 11;
