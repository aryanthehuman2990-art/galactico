import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { install, world, get } from '../src/core/data';
import { sheet, simulate, outcome, type TeamSheet } from '../src/core/match';
import { suggest, FORMATIONS, formation } from '../src/core/formations';
import { startAuction, tickAuction, bid, pass, maxBid, autoFill } from '../src/core/auction';
import { plan } from '../src/core/bots';
import { REACH, reachOf, season, table, winner } from '../src/core/season';
import type { GameState, LeagueId, Level, Manager, PoolId } from '../src/core/types';

fs.mkdirSync('data-raw', { recursive: true });
const log = (...a: unknown[]) => fs.appendFileSync('data-raw/balance.log', a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n');
beforeAll(() => install(JSON.parse(fs.readFileSync('public/data/game.json', 'utf8'))));
const T = (i: number): TeamSheet => { const c = world().clubs[i]; return sheet('c' + i, c.name, c.short, c.kit, c.xi, c.f); };
const vs = (a: TeamSheet, b: TeamSheet, n: number) => { const o = { w: 0, d: 0, l: 0, g: 0, sh: 0, dur: 0, sot: 0, ev: 0, pens: 0 }; for (let i = 0; i < n; i++) { const m = simulate(i % 2 ? b : a, i % 2 ? a : b, i * 7919 + 13); const r = outcome(m); if (r === -1) o.d++; else if ((r === 0) === (i % 2 === 0)) o.w++; else o.l++; o.g += m.score[0] + m.score[1]; o.sh += m.shots[0] + m.shots[1]; o.sot += m.sot[0] + m.sot[1]; o.dur += m.dur; o.ev += m.events.length; o.pens += m.goals.filter((g) => g.pen).length; } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / n).toFixed(2)])) as typeof o; };
export function auctionGame(pool: PoolId, levels: Level[], seed: number) {
  const managers: Manager[] = levels.map((l, i) => ({ id: 'm' + i, name: l + i, kit: i, kind: 'bot', level: l, budget: 0, squad: [] }));
  const s = { v: 0, code: 'X', build: '', mode: 'local', hostClient: '', epoch: 0, seed, phase: 'lobby', settings: { pool, timer: 10, budget: 500, bots: 0, level: 'medium', league: 'auto', season: 'short' }, managers, deck: [], deckPos: 0, lot: null, log: [], round: null, lineupDeadline: 0, pausedAt: 0 } as GameState;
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
    expect(z.r1.teams.size).toBe(Math.max(10, n + 6 + (n % 2))); expect(z.r1.days.length).toBe(z.r1.teams.size - 1); for (const m of s.managers) expect(z.r1.days.flat().filter((f) => f.h === m.id || f.a === m.id).length).toBe(z.r1.teams.size - 1);
    expect(z.r2.teams.size).toBe(36); expect(z.r2.koFrom).toBe(8); expect(z.r2.days.map((d) => d.length)).toEqual([18, 18, 18, 18, 18, 18, 18, 18, 8, 8, 4, 2, 1]);
    const c = new Map<string, Set<string>>(); for (const f of z.r2.days.slice(0, 8).flat()) for (const [a, b] of [[f.h, f.a], [f.a, f.h]]) { const q = c.get(a) ?? new Set(); expect(q.has(b)).toBe(false); q.add(b); c.set(a, q); } for (const q of c.values()) expect(q.size).toBe(8);
    // the right teams come through: 1 to 8 rest, 9 to 24 play off, nobody plays twice in a round, winners go on
    const pos = table([...z.r2.teams.keys()], z.r2, 7).map((r) => r.key); const inDay = (d: number) => z.r2.days[d].flatMap((f) => [f.h, f.a]);
    expect(new Set(inDay(8))).toEqual(new Set(pos.slice(8, 24))); expect(new Set(inDay(9))).toEqual(new Set([...pos.slice(0, 8), ...z.r2.days[8].map((f) => winner(z.r2, f))])); for (let d = 9; d < 12; d++) expect(new Set(inDay(d + 1))).toEqual(new Set(z.r2.days[d].map((f) => winner(z.r2, f))));
    pos.forEach((k, i) => { const r = reachOf(z.r2, k); if (i < 8) expect(r).toBeGreaterThan(1); else if (i > 23) expect(r).toBe(0); else expect(r).toBeGreaterThan(0); });
    expect(z.r3.groups!.every((g) => g.length === 4)).toBe(true); expect(z.r3.days.map((d) => d.length)).toEqual([16, 16, 16, 8, 4, 2, 1]); expect(z.r3.groups!.every((g) => g.filter((k) => k.startsWith('m')).length <= 1)).toBe(true);
    // a signed player never turns out for his old club
    const signed = new Set(s.managers.flatMap((m) => m.squad.map((e) => e.pid))); for (const st of [z.r1, z.r2]) for (const t of st.teams.values()) if (!t.mid) for (const m of t.men) expect(signed.has(m.pid)).toBe(false);
    expect(table([...z.r1.teams.keys()], z.r1, 99).reduce((a, r) => a + r.gf - r.ga, 0)).toBe(0);
    log(n, 'season ms', ms.toFixed(0), [...z.points.values()].map((p) => `${p.r1pos + 1}/${p.r2pos + 1}/${p.r2reach}/${p.reach}/${p.total}`).join(' | '));
  });
  // whatever the pool and league, your teams should land across the table: neither walkovers nor whipping boys
  it.each([['pl', 'auto'], ['ll', 'auto'], ['all', 'bl'], ['form', 'auto'], ['icons', 'auto'], ['icons', 'l1'], ['ll', 'pl']] as [PoolId, LeagueId][])('level: %s players in the %s league', (pool, league) => {
    const r1: number[] = [], r2: number[] = [], r3: number[] = []; let wins = 0, ucl = 0, wc = 0, lifts = ''; const N = 6;
    for (let i = 0; i < N; i++) { const { s } = auctionGame(pool, ['medium', 'hard', 'medium', 'easy'], 400 + i); s.settings.league = league; const z = season(s); lifts = [z.r1, z.r2, z.r3].map((x) => x.lift).join(); for (const p of z.points.values()) { r1.push(p.r1pos + 1); r2.push(p.r2pos + 1); r3.push(REACH.indexOf(p.reach)); if (p.r1pos === 0) wins++; if (p.r2reach === 'Winner') ucl++; if (p.reach === 'Winner') wc++; } }
    const av = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length; log('level', pool, league, 'lift', lifts, 'r1 pos', av(r1).toFixed(1), 'r2 pos', av(r2).toFixed(1), 'r3 reach', av(r3).toFixed(1), `titles of ${N}: ${wins} ${ucl} ${wc}`);
    expect(av(r1)).toBeGreaterThan(2.4); expect(av(r1)).toBeLessThan(6.6); expect(av(r2)).toBeGreaterThan(5); expect(av(r2)).toBeLessThan(23);
  });
  it.each(['pl', 'icons'] as LeagueId[])('full %s season', (league) => { const { s } = auctionGame('all', ['medium', 'medium', 'medium'], 77); s.settings.league = league; s.settings.season = 'full'; const z = season(s); expect(z.r1.teams.size).toBe(league === 'pl' ? 20 : 12); expect(z.r1.days.length).toBe(z.r1.teams.size - 1); });
});
