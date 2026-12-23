import { get, leagueClubs, leagueFor, world, type Club } from './data';
import { effective, formation } from './formations';
import { sheet, simulate, outcome, type MatchResult, type TeamSheet } from './match';
import { hash, rng, shuffle } from './rng';
import type { GameState, Player } from './types';

export interface Fixture { id: string; md: number; h: string; a: string; group?: number; ko?: string; slot?: number }
export interface Row { key: string; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number; form: string[] }
export interface Stage { id: 'r1' | 'r2' | 'r3'; teams: Map<string, TeamSheet>; days: Fixture[][]; labels: string[]; results: Map<string, MatchResult>; groups?: string[][]; replaced: string[]; /** first knockout matchday */ koFrom?: number; /** how far clubs were moved to meet your level */ lift: number}
export interface Season { r1: Stage; r2: Stage; r3: Stage; points: Map<string, { r1: number; r2: number; r3: number; total: number; r1pos: number; r2pos: number; r2reach: string; reach: string }>; champion: string }

export function table(keys: string[], st: Stage, uptoMd: number, group?: number, live?: (f: Fixture) => [number, number]): Row[] {
  const R = new Map(keys.map((k) => [k, { key: k, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] } as Row]));
  st.days.forEach((day, md) => { if (md > uptoMd) return; for (const f of day) {
    if (f.ko || (group !== undefined && f.group !== group)) continue; const sc = live && md === uptoMd ? live(f) : st.results.get(f.id)!.score, h = R.get(f.h), a = R.get(f.a); if (!h || !a) continue;
    for (const [x, g, c] of [[h, sc[0], sc[1]], [a, sc[1], sc[0]]] as const) {
      x.p++; x.gf += g; x.ga += c; const o = g > c ? 'W' : g < c ? 'L' : 'D'; x.form.push(o); if (o === 'W') { x.w++; x.pts += 3; } else if (o === 'D') { x.d++; x.pts++; } else x.l++;
    }
  } });
  const ovr = (k: string) => st.teams.get(k)!.ovr;
  return [...R.values()].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || b.w - a.w || ovr(b.key) - ovr(a.key) || (a.key < b.key ? -1 : 1));
}
/** Circle-method round robin: days[i] pairs everyone once. */
export function roundRobin(keys: string[]): [string, string][][] {
  const k = [...keys]; if (k.length % 2) k.push(''); const n = k.length, out: [string, string][][] = [];
  for (let d = 0; d < n - 1; d++) {
    const day: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) { const a = k[i], b = k[n - 1 - i]; if (a && b) day.push((d + i) % 2 ? [b, a] : [a, b]); }
    out.push(day); k.splice(1, 0, k.pop()!);
  }
  return out;
}
export const managerSheet = (s: GameState, id: string) => {
  const m = s.managers.find((x) => x.id === id)!; const men = m.lineup!.map((p) => get(p, s.settings.pool));
  return sheet(m.id, m.name, m.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toUpperCase(), m.kit, men, m.formation!, { mid: m.id });
};
function play(st: Stage, seed: number, f: Fixture) { st.results.set(f.id, simulate(st.teams.get(f.h)!, st.teams.get(f.a)!, hash(seed, st.id, f.id), !!f.ko)); }

const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const nudge = (p: Player, d: number): Player => (d ? { ...p, o: p.o + d, h: p.h + d, s: p.s.map((v) => v + d) } : p);
/** A club without the men who were bought at the auction: the best man on the bench steps in for each. */
function clubSheet(key: string, c: Club, gone: Set<number>, lift: number, flag?: string): TeamSheet {
  const f = formation(c.f), bench = c.b.filter((p) => !gone.has(p.id)); const d = lift + (c.d ?? 0);
  const xi = c.xi.map((p, i) => { if (!gone.has(p.id)) return p; bench.sort((a, b) => effective(b, f.slots[i].pos) - effective(a, f.slots[i].pos)); return bench.length && effective(bench[0], f.slots[i].pos) > 40 ? bench.shift()! : p; });
  return sheet(key, c.name, c.short, c.kit, xi.map((p) => nudge(p, d)), c.f, flag ? { flag } : {});
}
/** Clubs in strength order, moved up (or half way down) so the best quarter of them are about as good as your squads plus `edge`. */
function field(s: GameState, ours: TeamSheet[], clubs: Club[], id: string, edge: number, flag: (c: Club) => string | undefined): { sheets: TeamSheet[]; lift: number } {
  const gone = new Set(s.managers.flatMap((m) => m.squad.map((e) => e.pid))); const mk = (l: number) => clubs.map((c, i) => clubSheet(id + i, c, gone, l, flag(c)));
  const raw = mk(0).map((t) => t.ovr).sort((a, b) => b - a); const gap = mean(ours.map((t) => t.ovr)) + edge - mean(raw.slice(0, Math.ceil(raw.length / 4)));
  const lift = Math.round(Math.max(-5, Math.min(12, gap > 0 ? gap : gap * 0.5))); return { sheets: mk(lift).sort((a, b) => b.ovr - a.ovr || (a.key < b.key ? -1 : 1)), lift };
}
function days(st: Stage, seed: number, n: string, rr: [string, string][][], label: (i: number) => string) { rr.forEach((d, md) => { const day = d.map(([h, a], i) => ({ id: `${n}.${md}.${i}`, md, h, a })); st.days.push(day); st.labels.push(label(md)); day.forEach((f) => play(st, seed, f)); }); }
/** Single-match knockouts to a final. Winners of neighbouring ties meet next. */
function knock(st: Stage, seed: number, n: string, ties: [string, string][], names: string[]) {
  st.koFrom ??= st.days.length;
  for (const ko of names) { const md = st.days.length; const day = ties.map(([h, a], i) => ({ id: `${n}.${md}.${i}`, md, h, a, ko, slot: i })); st.days.push(day); st.labels.push(ko); day.forEach((f) => play(st, seed, f)); const w = day.map((f) => winner(st, f)); ties = []; for (let i = 0; i + 1 < w.length; i += 2) ties.push([w[i], w[i + 1]]); }
}
export const winner = (st: Stage, f: Fixture) => (outcome(st.results.get(f.id)!) === 0 ? f.h : f.a);

/** Round 1: your teams join a league of real clubs (or ten made-up sides). Short season: about ten teams, strong to weak. */
function r1(s: GameState, ours: TeamSheet[]): Stage {
  const id = leagueFor(s.settings.league, s.settings.pool); const { sheets, lift } = field(s, ours, leagueClubs(id), 'l', 0.5, () => undefined);
  let size = s.settings.season === 'full' ? (id === 'icons' || id === 'form' ? sheets.length + ours.length : sheets.length) : Math.max(10, ours.length + 6); size += size % 2; size = Math.min(size, sheets.length + ours.length); size -= size % 2;
  const n = size - ours.length; const pick = n >= sheets.length ? sheets : s.settings.season === 'full' ? sheets.slice(0, n) : Array.from({ length: n }, (_, i) => sheets[Math.round((i * (sheets.length - 1)) / Math.max(1, n - 1))]);
  const all = [...ours, ...pick]; const st: Stage = { id: 'r1', teams: new Map(all.map((t) => [t.key, t])), days: [], labels: [], results: new Map(), replaced: s.settings.season === 'full' ? sheets.slice(n).map((t) => t.name) : [], lift };
  days(st, s.seed, '1', roundRobin(shuffle(all.map((t) => t.key), rng(hash(s.seed, 'r1')))), (i) => `Matchday ${i + 1}`); return st;
}
export const R2KO = ['Play-offs', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
/** Round 2: 36 teams, eight league-phase matches, then play-offs and knockouts, drawn the way UEFA does it. */
function r2(s: GameState, ours: TeamSheet[]): Stage {
  const { sheets: clubs, lift } = field(s, ours, world().clubs.filter((c) => c.ucl), 'c', 1, (c) => c.nat);
  const keep = clubs.slice(0, 36 - ours.length), out = clubs.slice(36 - ours.length); const all = [...ours, ...keep];
  const st: Stage = { id: 'r2', teams: new Map(all.map((t) => [t.key, t])), days: [], labels: [], results: new Map(), replaced: out.map((t) => t.name), lift };
  // try many draws and keep the fairest one: similar opponent strength for each of our teams
  let best: [string, string][][] = [], bs = 1e9; const r = rng(hash(s.seed, 'r2')); const o = (k: string) => st.teams.get(k)!.ovr;
  for (let n = 0; n < 160; n++) {
    const draw = roundRobin(shuffle(all.map((t) => t.key), r)).slice(0, 8); const opp = new Map<string, number>(); let derby = 0;
    for (const [h, a] of draw.flat()) { opp.set(h, (opp.get(h) ?? 0) + o(a)); opp.set(a, (opp.get(a) ?? 0) + o(h)); if (st.teams.get(h)!.mid && st.teams.get(a)!.mid) derby++; }
    const mine = ours.map((t) => opp.get(t.key)! / 8); const avg = mean(all.map((t) => t.ovr));
    const sc = mine.reduce((x, v) => x + Math.abs(v - avg), 0) + derby * 0.25; if (sc < bs) { bs = sc; best = draw; }
  }
  days(st, s.seed, '2', best, (i) => `Matchday ${i + 1}`);
  // 1 to 8 go straight through, 9 to 24 play off. Seeds: 9 meets 24, 10 meets 23 and so on; 1 waits for 16 or 17
  const p = table(all.map((t) => t.key), st, 7).map((r) => r.key); const seeds = [0, 7, 3, 4, 1, 6, 2, 5];
  // drawn in bracket order, so each play-off sits next to the last-16 tie it feeds
  knock(st, s.seed, '2', seeds.map((i) => [p[15 - i], p[16 + i]]), ['Play-offs']);
  const po = st.days[8].map((f) => winner(st, f)); knock(st, s.seed, '2', seeds.map((i, k) => [p[i], po[k]]), R2KO.slice(1)); return st;
}
export const KO = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
function r3(s: GameState, ours: TeamSheet[]): Stage {
  const { sheets: nat, lift } = field(s, ours, world().nations, 'n', 1.5, (c) => c.name);
  const keep = nat.slice(0, 32 - ours.length), out = nat.slice(32 - ours.length); const r = rng(hash(s.seed, 'r3'));
  const st: Stage = { id: 'r3', teams: new Map([...ours, ...keep].map((t) => [t.key, t])), days: [], labels: [], results: new Map(), groups: Array.from({ length: 8 }, () => []), replaced: out.map((t) => t.name), lift };
  const g = st.groups!; shuffle(ours.map((t) => t.key), r).forEach((k, i) => g[i % 8].push(k));
  // seed the nations into the emptiest groups, strongest first, so every group totals about the same
  for (const t of keep) { const c = g.map((x, i) => ({ i, n: x.length, w: x.reduce((a, k) => a + st.teams.get(k)!.ovr, 0) + r() * 6 })).filter((x) => x.n < 4).sort((a, b) => a.n - b.n || a.w - b.w); g[c[0].i].push(t.key); }
  const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7], r); st.groups = order.map((i) => g[i]);
  st.days = [[], [], []];
  st.groups.forEach((keys, gi) => roundRobin(keys).forEach((d, md) => d.forEach(([h, a], i) => st.days[md].push({ id: `3.${md}.${gi}.${i}`, md, h, a, group: gi }))));
  st.labels = ['Group matchday 1', 'Group matchday 2', 'Group matchday 3']; st.days.flat().forEach((f) => play(st, s.seed, f));
  const pos = st.groups.map((k, i) => table(k, st, 2, i)); const W = (i: number) => pos[i][0].key, U = (i: number) => pos[i][1].key;
  const ties: [string, string][] = [[W(0), U(1)], [W(2), U(3)], [W(4), U(5)], [W(6), U(7)], [W(1), U(0)], [W(3), U(2)], [W(5), U(4)], [W(7), U(6)]];
  knock(st, s.seed, '3', ties, KO); return st;
}
export const R1P = [20, 16, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0];
export const REACH = ['Group stage', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Runner-up', 'Winner'];
export const R2REACH = ['League phase', 'Play-offs', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Runner-up', 'Winner'];
export const R2P = [2, 5, 9, 13, 18, 23, 30], R3P = [3, 8, 13, 19, 26, 35];
/** How far a team got: 0 for out before the knockouts, last entry of the list for winning it. */
export function reachOf(st: Stage, key: string, uptoMd = 99): number {
  const from = st.koFrom!, n = st.days.length - from; let r = 0;
  for (let k = 0; k < n && from + k <= uptoMd; k++) { const f = st.days[from + k].find((x) => x.h === key || x.a === key); if (!f) { if (r) return r; continue; } r = k + 1; if (k === n - 1 && winner(st, f) === key) return n + 1; if (winner(st, f) !== key) return r; } return r;
}
const memo = new Map<string, Season>();
export function season(s: GameState): Season {
  const key = JSON.stringify([s.seed, s.settings.pool, s.settings.league, s.settings.season, s.managers.map((m) => [m.id, m.name, m.kit, m.formation, m.lineup])]); const c = memo.get(key); if (c) return c;
  const ours = s.managers.map((m) => managerSheet(s, m.id)); const a = r1(s, ours), b = r2(s, ours), d = r3(s, ours);
  const t1 = table([...a.teams.keys()], a, 99).map((r) => r.key), t2 = table([...b.teams.keys()], b, 99).map((r) => r.key);
  const points: Season['points'] = new Map(ours.map((t) => { const p1 = t1.indexOf(t.key), p2 = t2.indexOf(t.key), re = reachOf(d, t.key), r2e = reachOf(b, t.key); const v = { r1: R1P[p1] ?? 0, r2: R2P[r2e], r3: R3P[re] }; return [t.key, { ...v, total: v.r1 + v.r2 + v.r3, r1pos: p1, r2pos: p2, r2reach: R2REACH[r2e], reach: REACH[re] }]; }));
  const champion = ours.map((t) => t.key).sort((x, y) => { const p = points.get(x)!, q = points.get(y)!; return q.total - p.total || q.r3 - p.r3 || q.r2 - p.r2 || p.r2pos - q.r2pos || p.r1pos - q.r1pos; })[0];
  const out = { r1: a, r2: b, r3: d, points, champion }; if (memo.size > 3) memo.delete(memo.keys().next().value!); memo.set(key, out); return out;
}
/** Goals and match ratings of one team's men over the rounds already played. */
export function scorers(st: Stage, uptoMd: number, only?: (k: string) => boolean) {
  const m = new Map<string, { key: string; i: number; pid: number; g: number; a: number; r: number; n: number }>();
  st.days.forEach((d, md) => { if (md > uptoMd) return; for (const f of d) { const res = st.results.get(f.id)!; for (const s of [0, 1] as const) { const k = s ? f.a : f.h; if (only && !only(k)) continue; const t = st.teams.get(k)!;
    t.men.forEach((man, i) => { const id = `${k}.${i}`; const e = m.get(id) ?? { key: k, i, pid: man.pid, g: 0, a: 0, r: 0, n: 0 }; e.r += res.ratings[s][i]; e.n++; m.set(id, e); });
    for (const g of res.goals) if (g.side === s) { m.get(`${k}.${g.i}`)!.g++; if (g.as !== undefined) m.get(`${k}.${g.as}`)!.a++; } } } });
  return [...m.values()].sort((x, y) => y.g - x.g || y.a - x.a || y.r / y.n - x.r / x.n);
}
