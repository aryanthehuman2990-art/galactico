import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { install, world, get } from '../src/core/data';
import { sheet, simulate, outcome, type TeamSheet } from '../src/core/match';
import { suggest, FORMATIONS, effective, formation } from '../src/core/formations';
import { startAuction, tickAuction, bid, pass, maxBid, autoFill } from '../src/core/auction';
import { plan } from '../src/core/bots';
import { season, table } from '../src/core/season';
import type { GameState, Level, Manager, PoolId } from '../src/core/types';

const log = (...a: unknown[]) => fs.appendFileSync('data-raw/balance.log', a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
beforeAll(() => install(JSON.parse(fs.readFileSync('public/data/game.json', 'utf8'))));
const T = (i: number): TeamSheet => { const c = world().clubs[i]; return sheet('c' + i, c.name, c.short, c.kit, c.xi, c.f); };
const vs = (a: TeamSheet, b: TeamSheet, n: number) => { const o = { w: 0, d: 0, l: 0, g: 0, sh: 0, dur: 0, sot: 0, ev: 0, pens: 0 }; for (let i = 0; i < n; i++) { const m = simulate(i % 2 ? b : a, i % 2 ? a : b, i * 7919 + 13); const r = outcome(m); if (r === -1) o.d++; else if ((r === 0) === (i % 2 === 0)) o.w++; else o.l++; o.g += m.score[0] + m.score[1]; o.sh += m.shots[0] + m.shots[1]; o.sot += m.sot[0] + m.sot[1]; o.dur += m.dur; o.ev += m.events.length; o.pens += m.goals.filter((g) => g.pen).length; } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / n).toFixed(2)])) as typeof o; };
export function auctionGame(pool: PoolId, levels: Level[], seed: number) {
  const managers: Manager[] = levels.map((l, i) => ({ id: 'm' + i, name: l + i, kit: i, kind: 'bot', level: l, budget: 0, squad: [] }));
  const s = { v: 0, code: 'X', build: '', mode: 'local', hostClient: '', epoch: 0, seed, phase: 'lobby', settings: { pool, timer: 10, budget: 500, bots: 0, level: 'medium' }, managers, deck: [], deckPos: 0, lot: null, log: [], round: null, lineupDeadline: 0, pausedAt: 0 } as GameState;
  let now = 0; startAuction(s, now); let lots = 0;
  while (s.phase === 'auction') {
    const l = s.lot!; if (l.status === 'live') { const ps = managers.map((m) => ({ m, p: plan(s, m, now) })).filter((x) => x.p).sort((a, b) => a.p!.at - b.p!.at); const x = ps[0];
      if (x && x.p!.at < l.deadline) { now = x.p!.at; if (x.p!.act === 'bid') { expect(bid(s, x.m.id, x.p!.amount, l.n, now)).toBe(true); } else pass(s, x.m.id, l.n, now); continue; } now = l.deadline; } else now = l.until;
    if (tickAuction(s, now)) lots++; if (lots > 5000) throw new Error('stuck');
  }
  return { s, now };
}
describe('match engine', () => {
  it('is deterministic', () => expect(simulate(T(0), T(5), 42)).toEqual(simulate(T(0), T(5), 42)));
  it('strength decides most games, upsets happen', () => {
    const even = vs(T(2), T(6), 700), gap4 = vs(T(0), T(4), 700), gap8 = vs(T(0), T(23), 700), big = vs(T(0), T(20), 700);
    log({ even, gap4, gap8, big }); expect(even.g).toBeGreaterThan(2.1); expect(even.g).toBeLessThan(3.7); expect(gap8.w).toBeGreaterThan(0.55); expect(gap8.w).toBeLessThan(0.86); expect(big.w).toBeGreaterThan(0.72); expect(gap4.w).toBeGreaterThan(gap4.l);
  });
  it('no formation dominates', () => { const c = world().clubs[2]; const pl = c.xi; const base = sheet('b', 'b', 'b', 0, suggest(pl).find((x) => x.id === '4-3-3')!.lineup.map((i) => pl.find((p) => p.id === i)!), '4-3-3');
    const flat = (id: string) => { const f = formation(id); const t = sheet(id, id, id, 0, f.slots.map((s, i) => ({ ...pl[i], p: s.pos, a: [], s: s.pos === 'GK' ? [85, 85, 80, 85, 50, 85] : [82, s.x > 60 ? 84 : 65, 80, 82, s.x < 40 ? 84 : 60, 78], o: 84, h: 72, fk: 75, id: i + 1 })), id); return t; }; void base;
    const ref = flat('4-3-3'); const out = FORMATIONS.map((f) => { const r = vs(flat(f.id), ref, 400); return [f.id, +(r.w * 3 + r.d).toFixed(2), r.g]; }); log(out); for (const o of out) { expect(o[1]).toBeGreaterThan(1.0); expect(o[1]).toBeLessThan(1.8); } });
  it('knockouts always have a winner', () => { let p = 0; for (let i = 0; i < 400; i++) { const m = simulate(T(2), T(6), i, true); expect(outcome(m)).not.toBe(-1); if (m.pens) p++; } expect(p).toBeGreaterThan(10); });
});
describe('auction with bots', () => {
  it.each([['pl', 4], ['ll', 6], ['all', 8], ['form', 3], ['icons', 8], ['icons', 2]] as [PoolId, number][])('%s with %i managers completes', (pool, n) => {
    const lv = (['easy', 'medium', 'hard'] as Level[]); const { s, now } = auctionGame(pool, Array.from({ length: n }, (_, i) => lv[i % 3]), 99 + n);
    const ids = s.managers.flatMap((m) => m.squad.map((x) => x.pid)); expect(new Set(ids).size).toBe(n * 11);
    for (const m of s.managers) { expect(m.squad.length).toBe(11); expect(m.budget).toBeGreaterThanOrEqual(0); expect(m.squad.reduce((a, x) => a + x.price, 0) + m.budget).toBe(500); }
    log(pool, n, 'lots', s.log.length, 'mins', (now / 60000).toFixed(1), s.managers.map((m) => `${m.level} ovr ${suggest(m.squad.map((e) => get(e.pid, pool)))[0].ovr} left ${m.budget} gk ${m.squad.filter((e) => get(e.pid, pool).p === 'GK').length} top ${Math.max(...m.squad.map((x) => x.price))}`));
  });
  it('harder bots build better squads', () => { const sum = { easy: 0, medium: 0, hard: 0 }; const N = 24; for (let i = 0; i < N; i++) { const { s } = auctionGame('all', i % 2 ? ['easy', 'medium', 'hard'] : ['hard', 'easy', 'medium'], 1000 + i); for (const m of s.managers) sum[m.level!] += suggest(m.squad.map((e) => get(e.pid, 'all')))[0].ovr / N; } log(sum); expect(sum.hard).toBeGreaterThan(sum.medium); expect(sum.medium).toBeGreaterThan(sum.easy); });
  it('autofill completes squads and maxBid protects slots', () => { const { s } = auctionGame('pl', ['easy', 'easy'], 5); for (const m of s.managers) { m.squad = m.squad.slice(0, 4); m.budget = 7; expect(maxBid(m)).toBe(1); } autoFill(s); for (const m of s.managers) expect(m.squad.length).toBe(11); });
});
describe('season', () => {
  it.each([2, 3, 5, 8])('%i managers: three valid rounds', (n) => {
    const { s } = auctionGame('all', Array(n).fill('medium'), 7 + n); const t0 = performance.now(); const z = season(s); const ms = performance.now() - t0;
    expect(z.r2.teams.size).toBe(36); expect(z.r2.days.length).toBe(8); const c = new Map<string, Set<string>>(); for (const f of z.r2.days.flat()) for (const [a, b] of [[f.h, f.a], [f.a, f.h]]) { const q = c.get(a) ?? new Set(); expect(q.has(b)).toBe(false); q.add(b); c.set(a, q); } for (const q of c.values()) expect(q.size).toBe(8);
    expect(z.r3.groups!.every((g) => g.length === 4)).toBe(true); expect(z.r3.days.map((d) => d.length)).toEqual([16, 16, 16, 8, 4, 2, 1]); expect(z.r3.groups!.every((g) => g.filter((k) => k.startsWith('m')).length <= 1)).toBe(true);
    expect(table([...z.r1.teams.keys()], z.r1, 99).reduce((a, r) => a + r.gf - r.ga, 0)).toBe(0);
    log(n, 'season ms', ms.toFixed(0), [...z.points.values()].map((p) => `${p.r1pos + 1}/${p.r2pos + 1}/${p.reach}/${p.total}`).join(' | '), 'fair ovr', s.managers.map((m) => effective(get(m.lineup![0], 'all'), 'GK')));
  });
});
