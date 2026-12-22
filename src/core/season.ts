import { get, world } from './data';
import { sheet, simulate, outcome, type MatchResult, type TeamSheet } from './match';
import { hash, rng, shuffle } from './rng';
import type { GameState } from './types';

export interface Fixture { id: string; md: number; h: string; a: string; group?: number; ko?: string; slot?: number }
export interface Row { key: string; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number; form: string[] }
export interface Stage { id: 'r1' | 'r2' | 'r3'; teams: Map<string, TeamSheet>; days: Fixture[][]; labels: string[]; results: Map<string, MatchResult>; groups?: string[][]; replaced: string[] }
export interface Season { r1: Stage; r2: Stage; r3: Stage; points: Map<string, { r1: number; r2: number; r3: number; total: number; r1pos: number; r2pos: number; reach: string }>; champion: string }

export function table(keys: string[], st: Stage, uptoMd: number, group?: number): Row[] {
  const R = new Map(keys.map((k) => [k, { key: k, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] } as Row]));
  st.days.forEach((day, md) => { if (md > uptoMd) return; for (const f of day) {
    if (f.ko || (group !== undefined && f.group !== group)) continue; const m = st.results.get(f.id)!, h = R.get(f.h), a = R.get(f.a); if (!h || !a) continue;
    for (const [x, g, c] of [[h, m.score[0], m.score[1]], [a, m.score[1], m.score[0]]] as const) {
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

function r1(s: GameState, ours: TeamSheet[]): Stage {
  const st: Stage = { id: 'r1', teams: new Map(ours.map((t) => [t.key, t])), days: [], labels: [], results: new Map(), replaced: [] };
  const order = shuffle(ours.map((t) => t.key), rng(hash(s.seed, 'r1'))); let rr = roundRobin(order);
  if (ours.length <= 3) rr = rr.concat(rr.map((d) => d.map(([a, b]) => [b, a] as [string, string])));
  st.days = rr.map((d, md) => d.map(([h, a], i) => ({ id: `1.${md}.${i}`, md, h, a }))); st.labels = rr.map((_, i) => `Matchday ${i + 1}`);
  st.days.flat().forEach((f) => play(st, s.seed, f)); return st;
}
function r2(s: GameState, ours: TeamSheet[]): Stage {
  const clubs = world().clubs.map((c, i) => sheet(`c${i}`, c.name, c.short, c.kit, c.xi, c.f, { flag: c.nat })).sort((a, b) => b.ovr - a.ovr || (a.key < b.key ? -1 : 1));
  const keep = clubs.slice(0, 36 - ours.length), out = clubs.slice(36 - ours.length); const all = [...ours, ...keep];
  const st: Stage = { id: 'r2', teams: new Map(all.map((t) => [t.key, t])), days: [], labels: [], results: new Map(), replaced: out.map((t) => t.name) };
  // try many draws and keep the fairest one: similar opponent strength for each of our teams
  let best: [string, string][][] = [], bs = 1e9; const r = rng(hash(s.seed, 'r2')); const o = (k: string) => st.teams.get(k)!.ovr;
  for (let n = 0; n < 160; n++) {
    const days = roundRobin(shuffle(all.map((t) => t.key), r)).slice(0, 8); const opp = new Map<string, number>(); let derby = 0;
    for (const [h, a] of days.flat()) { opp.set(h, (opp.get(h) ?? 0) + o(a)); opp.set(a, (opp.get(a) ?? 0) + o(h)); if (st.teams.get(h)!.mid && st.teams.get(a)!.mid) derby++; }
    const mine = ours.map((t) => opp.get(t.key)! / 8); const mean = all.reduce((x, t) => x + t.ovr, 0) / 36;
    const sc = mine.reduce((x, v) => x + Math.abs(v - mean), 0) + derby * 0.25; if (sc < bs) { bs = sc; best = days; }
  }
  st.days = best.map((d, md) => d.map(([h, a], i) => ({ id: `2.${md}.${i}`, md, h, a }))); st.labels = best.map((_, i) => `Matchday ${i + 1}`);
  st.days.flat().forEach((f) => play(st, s.seed, f)); return st;
}
export const KO = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
function r3(s: GameState, ours: TeamSheet[]): Stage {
  const nat = world().nations.map((c, i) => sheet(`n${i}`, c.name, c.short, c.kit, c.xi, c.f, { flag: c.name })).sort((a, b) => b.ovr - a.ovr || (a.key < b.key ? -1 : 1));
  const keep = nat.slice(0, 32 - ours.length), out = nat.slice(32 - ours.length); const r = rng(hash(s.seed, 'r3'));
  const st: Stage = { id: 'r3', teams: new Map([...ours, ...keep].map((t) => [t.key, t])), days: [], labels: [], results: new Map(), groups: Array.from({ length: 8 }, () => []), replaced: out.map((t) => t.name) };
  const g = st.groups!; shuffle(ours.map((t) => t.key), r).forEach((k, i) => g[i % 8].push(k));
  // seed the nations into the emptiest groups, strongest first, so every group totals about the same
  for (const t of keep) { const c = g.map((x, i) => ({ i, n: x.length, w: x.reduce((a, k) => a + st.teams.get(k)!.ovr, 0) + r() * 6 })).filter((x) => x.n < 4).sort((a, b) => a.n - b.n || a.w - b.w); g[c[0].i].push(t.key); }
  const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7], r); st.groups = order.map((i) => g[i]);
  st.days = [[], [], []];
  st.groups.forEach((keys, gi) => roundRobin(keys).forEach((d, md) => d.forEach(([h, a], i) => st.days[md].push({ id: `3.${md}.${gi}.${i}`, md, h, a, group: gi }))));
  st.labels = ['Group matchday 1', 'Group matchday 2', 'Group matchday 3']; st.days.flat().forEach((f) => play(st, s.seed, f));
  const pos = st.groups.map((k, i) => table(k, st, 2, i)); const W = (i: number) => pos[i][0].key, U = (i: number) => pos[i][1].key;
  let ties: [string, string][] = [[W(0), U(1)], [W(2), U(3)], [W(4), U(5)], [W(6), U(7)], [W(1), U(0)], [W(3), U(2)], [W(5), U(4)], [W(7), U(6)]];
  KO.forEach((ko, ki) => {
    const md = 3 + ki; const day = ties.map(([h, a], i) => ({ id: `3.${md}.${i}`, md, h, a, ko, slot: i })); st.days.push(day); st.labels.push(ko); day.forEach((f) => play(st, s.seed, f));
    const w = day.map((f) => (outcome(st.results.get(f.id)!) === 0 ? f.h : f.a)); ties = []; for (let i = 0; i + 1 < w.length; i += 2) ties.push([w[i], w[i + 1]]);
  });
  return st;
}
const R1P = [10, 7, 5, 4, 3, 2, 1, 0];
export const REACH = ['Group stage', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Runner-up', 'Winner'];
const R3P = [2, 6, 10, 15, 20, 30];
export const r2Points = (pos: number) => (pos === 0 ? 20 : pos < 8 ? 15 : pos < 16 ? 10 : pos < 24 ? 6 : 2);
export function reachOf(st: Stage, key: string): number {
  let n = 0; for (let md = 3; md < 7; md++) { const f = st.days[md].find((x) => x.h === key || x.a === key); if (!f) return n; n++; if (md === 6) { const w = outcome(st.results.get(f.id)!) === 0 ? f.h : f.a; return w === key ? 5 : 4; } }
  return n;
}
const memo = new Map<string, Season>();
export function season(s: GameState): Season {
  const key = JSON.stringify([s.seed, s.settings.pool, s.managers.map((m) => [m.id, m.name, m.kit, m.formation, m.lineup])]); const c = memo.get(key); if (c) return c;
  const ours = s.managers.map((m) => managerSheet(s, m.id)); const a = r1(s, ours), b = r2(s, ours), d = r3(s, ours);
  const t1 = table([...a.teams.keys()], a, 99).map((r) => r.key), t2 = table([...b.teams.keys()], b, 99).map((r) => r.key);
  const points: Season['points'] = new Map(ours.map((t) => { const p1 = t1.indexOf(t.key), p2 = t2.indexOf(t.key), re = reachOf(d, t.key); const v = { r1: R1P[p1] ?? 0, r2: r2Points(p2), r3: R3P[re] }; return [t.key, { ...v, total: v.r1 + v.r2 + v.r3, r1pos: p1, r2pos: p2, reach: REACH[re] }]; }));
  const champion = ours.map((t) => t.key).sort((x, y) => { const p = points.get(x)!, q = points.get(y)!; return q.total - p.total || q.r3 - p.r3 || p.r2pos - q.r2pos || p.r1pos - q.r1pos; })[0];
  const out = { r1: a, r2: b, r3: d, points, champion }; memo.clear(); memo.set(key, out); return out;
}
/** Goals and match ratings of one team's men over the rounds already played. */
export function scorers(st: Stage, uptoMd: number, only?: (k: string) => boolean) {
  const m = new Map<string, { key: string; i: number; pid: number; g: number; a: number; r: number; n: number }>();
  st.days.forEach((d, md) => { if (md > uptoMd) return; for (const f of d) { const res = st.results.get(f.id)!; for (const s of [0, 1] as const) { const k = s ? f.a : f.h; if (only && !only(k)) continue; const t = st.teams.get(k)!;
    t.men.forEach((man, i) => { const id = `${k}.${i}`; const e = m.get(id) ?? { key: k, i, pid: man.pid, g: 0, a: 0, r: 0, n: 0 }; e.r += res.ratings[s][i]; e.n++; m.set(id, e); });
    for (const g of res.goals) if (g.side === s) { m.get(`${k}.${g.i}`)!.g++; if (g.as !== undefined) m.get(`${k}.${g.as}`)!.a++; } } } });
  return [...m.values()].sort((x, y) => y.g - x.g || y.a - x.a || y.r / y.n - x.r / x.n);
}
