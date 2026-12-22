import type { Player, Pos } from './types';
export interface Slot { pos: Pos; x: number; y: number }
export interface Formation { id: string; blurb: string; slots: Slot[] }
const S = (pos: Pos, x: number, y: number): Slot => ({ pos, x, y });
const GK = S('GK', 4, 50);
const B4 = [S('LB', 24, 12), S('CB', 19, 36), S('CB', 19, 64), S('RB', 24, 88)];
const B3 = [S('CB', 20, 26), S('CB', 17, 50), S('CB', 20, 74)];
/** x: own goal 0 → opponent goal 100. y: left touchline 0 → right touchline 100. */
export const FORMATIONS: Formation[] = [
  { id: '4-3-3', blurb: 'Width and pressure from two wingers', slots: [GK, ...B4, S('CDM', 38, 50), S('CM', 50, 30), S('CM', 50, 70), S('LW', 74, 15), S('ST', 80, 50), S('RW', 74, 85)] },
  { id: '4-2-3-1', blurb: 'A number 10 behind a lone striker', slots: [GK, ...B4, S('CDM', 38, 35), S('CDM', 38, 65), S('LM', 62, 14), S('CAM', 62, 50), S('RM', 62, 86), S('ST', 80, 50)] },
  { id: '4-4-2', blurb: 'Two banks of four, two up top', slots: [GK, ...B4, S('LM', 50, 12), S('CM', 45, 37), S('CM', 45, 63), S('RM', 50, 88), S('ST', 78, 38), S('ST', 78, 62)] },
  { id: '4-1-2-1-2', blurb: 'A narrow diamond with two strikers', slots: [GK, ...B4, S('CDM', 36, 50), S('CM', 48, 28), S('CM', 48, 72), S('CAM', 62, 50), S('ST', 79, 37), S('ST', 79, 63)] },
  { id: '4-2-4', blurb: 'All-out attack, thin in midfield', slots: [GK, ...B4, S('CM', 44, 36), S('CM', 44, 64), S('LW', 73, 12), S('ST', 79, 38), S('ST', 79, 62), S('RW', 73, 88)] },
  { id: '4-5-1', blurb: 'Control the middle of the pitch', slots: [GK, ...B4, S('LM', 52, 11), S('CM', 47, 30), S('CDM', 38, 50), S('CM', 47, 70), S('RM', 52, 89), S('ST', 79, 50)] },
  { id: '3-4-3', blurb: 'Three at the back, three in attack', slots: [GK, ...B3, S('LM', 47, 11), S('CM', 43, 37), S('CM', 43, 63), S('RM', 47, 89), S('LW', 74, 20), S('ST', 80, 50), S('RW', 74, 80)] },
  { id: '3-5-2', blurb: 'Wing-backs run the whole flank', slots: [GK, ...B3, S('LWB', 44, 9), S('CDM', 37, 50), S('CM', 50, 31), S('CM', 50, 69), S('RWB', 44, 91), S('ST', 78, 37), S('ST', 78, 63)] },
  { id: '3-4-1-2', blurb: 'A playmaker feeding two strikers', slots: [GK, ...B3, S('LM', 46, 11), S('CM', 41, 37), S('CM', 41, 63), S('RM', 46, 89), S('CAM', 62, 50), S('ST', 79, 37), S('ST', 79, 63)] },
  { id: '5-3-2', blurb: 'A wall of five with two outlets', slots: [GK, S('LWB', 28, 8), ...B3, S('RWB', 28, 92), S('CM', 46, 27), S('CDM', 40, 50), S('CM', 46, 73), S('ST', 76, 38), S('ST', 76, 62)] },
  { id: '5-4-1', blurb: 'Deep, compact and hard to beat', slots: [GK, S('LWB', 28, 8), ...B3, S('RWB', 28, 92), S('LM', 52, 16), S('CM', 43, 38), S('CM', 43, 62), S('RM', 52, 84), S('ST', 77, 50)] },
];
export const formation = (id: string) => FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0];

/** Rating points lost when a specialist plays another role. */
const NEAR: Record<Pos, Partial<Record<Pos, number>>> = {
  GK: {},
  CB: { LB: 6, RB: 6, CDM: 5, LWB: 9, RWB: 9, CM: 11 },
  LB: { LWB: 1, RB: 4, CB: 6, LM: 5, RWB: 5, CDM: 8, LW: 8, CM: 9 },
  RB: { RWB: 1, LB: 4, CB: 6, RM: 5, LWB: 5, CDM: 8, RW: 8, CM: 9 },
  LWB: { LB: 1, LM: 3, RWB: 4, RB: 5, LW: 6, CB: 8, CM: 8 },
  RWB: { RB: 1, RM: 3, LWB: 4, LB: 5, RW: 6, CB: 8, CM: 8 },
  CDM: { CM: 2, CB: 5, CAM: 6, LB: 8, RB: 8, LM: 9, RM: 9 },
  CM: { CDM: 2, CAM: 2, LM: 5, RM: 5, LW: 8, RW: 8, CB: 10, LB: 9, RB: 9, LWB: 8, RWB: 8, ST: 10 },
  CAM: { CM: 2, CF: 1, LM: 3, RM: 3, LW: 3, RW: 3, ST: 4, CDM: 7 },
  LM: { LW: 1, RM: 2, RW: 3, LWB: 4, CAM: 3, CM: 5, LB: 7, ST: 6, RWB: 6 },
  RM: { RW: 1, LM: 2, LW: 3, RWB: 4, CAM: 3, CM: 5, RB: 7, ST: 6, LWB: 6 },
  LW: { LM: 1, RW: 2, RM: 3, ST: 3, CF: 3, CAM: 3, LWB: 8, CM: 8 },
  RW: { RM: 1, LW: 2, LM: 3, ST: 3, CF: 3, CAM: 3, RWB: 8, CM: 8 },
  ST: { CF: 1, CAM: 4, LW: 4, RW: 4, LM: 7, RM: 7, CM: 11 },
  CF: { ST: 1, CAM: 1, LW: 3, RW: 3, LM: 6, RM: 6, CM: 8 },
};
export function penalty(p: Player, slot: Pos): number {
  if (p.p === slot) return 0;
  if (slot === 'GK') return 52;
  if (p.p === 'GK') return 45;
  let best = p.a.includes(slot) ? 0.5 : (NEAR[p.p][slot] ?? 16);
  for (const a of p.a) best = Math.min(best, (NEAR[a]?.[slot] ?? 16) + 1);
  return best;
}
export const effective = (p: Player, slot: Pos) => Math.max(20, p.o - penalty(p, slot));
export const fitClass = (p: Player, slot: Pos): 'good' | 'ok' | 'bad' => { const x = penalty(p, slot); return x <= 2 ? 'good' : x <= 6 ? 'ok' : 'bad'; };

/** Hungarian assignment: squad → slots maximising total effective rating. Returns player per slot. */
export function assign(players: Player[], f: Formation): { lineup: number[]; total: number } {
  const n = 11, INF = 1e9;
  const cost = (i: number, j: number) => 100 - effective(players[j], f.slots[i].pos);
  const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = Array(n + 1).fill(INF), used = Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = INF, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) {
        const cur = cost(i0 - 1, j - 1) - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const lineup = Array(n).fill(0); let total = 0;
  for (let j = 1; j <= n; j++) { lineup[p[j] - 1] = players[j - 1].id; total += effective(players[j - 1], f.slots[p[j] - 1].pos); }
  return { lineup, total };
}
export interface Suggestion { id: string; lineup: number[]; ovr: number }
export function suggest(players: Player[]): Suggestion[] {
  return FORMATIONS.map((f) => { const a = assign(players, f); return { id: f.id, lineup: a.lineup, ovr: Math.round((a.total / 11) * 10) / 10 }; }).sort((a, b) => b.ovr - a.ovr);
}
