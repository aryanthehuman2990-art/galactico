import { clamp, rng, type Rng } from './rng';
import { effective, formation, type Slot } from './formations';
import type { Player } from './types';

/** The match is a chain of on-ball actions. The chain decides the score AND is the replay script:
 *  what you watch is exactly what was simulated. Home always attacks towards x = 100. */
export interface TeamSheet { key: string; name: string; short: string; kit: number; flag?: string; mid?: string; ovr: number; att: number; mid_: number; def: number; formation: string; men: Man[] }
export interface Man { pid: number; n: string; slot: Slot; o: number; s: number[]; h: number; fk: number; gk: boolean }
export type Kind = 'kick' | 'pass' | 'long' | 'cross' | 'drib' | 'tackle' | 'cut' | 'shot' | 'head' | 'pen' | 'corner' | 'fk' | 'whistle' | 'spot';
export interface Ev {
  t: number; d: number; k: Kind; side: 0 | 1; i: number; j: number;
  x0: number; y0: number; x1: number; y1: number;
  /** shots: goal | save | wide | block */
  r?: 'goal' | 'save' | 'wide' | 'block' | 'foul'; xg?: number; min: number; def?: number; note?: 'HT' | 'FT' | 'ET' | 'AET' | 'PENS' | 'KO';
}
export interface Goal { side: 0 | 1; i: number; min: number; as?: number; pen?: boolean }
export interface MatchResult {
  home: string; away: string; score: [number, number]; pens?: [number, number]; aet?: boolean; goals: Goal[];
  shots: [number, number]; sot: [number, number]; xg: [number, number]; poss: [number, number]; saves: [number, number];
  events: Ev[]; dur: number; ratings: [number[], number[]]; motm: { side: 0 | 1; i: number };
}

export function sheet(key: string, name: string, short: string, kit: number, players: Player[], fid: string, extra: Partial<TeamSheet> = {}): TeamSheet {
  const f = formation(fid);
  const men = players.map((p, i): Man => {
    const o = effective(p, f.slots[i].pos), r = o / p.o, gkSlot = f.slots[i].pos === 'GK';
    let s = p.s.map((v) => v * r);
    if (gkSlot && p.p !== 'GK') s = [o, o, 40, o, p.s[0], o];
    if (!gkSlot && p.p === 'GK') s = [p.s[4] * 0.8, 25, p.s[2] * 0.5, 30, 25, 50];
    return { pid: p.id, n: p.n, slot: f.slots[i], o, s, h: p.h * r, fk: p.fk, gk: gkSlot };
  });
  const avg = (l: Man[]) => (l.length ? l.reduce((a, m) => a + m.o, 0) / l.length : 0);
  const line = (a: number, b: number) => avg(men.filter((m) => m.slot.x >= a && m.slot.x < b));
  return { key, name, short, kit, men, formation: fid, ovr: Math.round(avg(men)), att: Math.round(line(60, 101)), mid_: Math.round(line(35, 60)), def: Math.round(line(0, 35)), ...extra };
}

/** Where a man stands (his team attacking towards 100) given the ball, shared by engine and renderer. */
export function station(s: Slot, bx: number, by: number, attacking: boolean): [number, number] {
  if (s.pos === 'GK') return [clamp(3 + bx * 0.1, 3, 13), 50 + (by - 50) * 0.16];
  const x = attacking ? s.x * 0.74 + bx * 0.44 - 1 : s.x * 0.62 + bx * 0.42 - 15;
  const cap = attacking ? 91 : 76;
  const y = s.y + (by - s.y) * (attacking ? 0.14 : 0.27);
  return [clamp(x, attacking ? 9 : 6, cap), clamp(y, 5, 95)];
}
const dist = (ax: number, ay: number, bx: number, by: number) => { const dx = (ax - bx) * 1.05, dy = (ay - by) * 0.68; return Math.sqrt(dx * dx + dy * dy); };

const HALF = 33;
export function simulate(home: TeamSheet, away: TeamSheet, seed: number, knockout = false): MatchResult {
  const r: Rng = rng(seed); const T = [home, away] as const; const ev: Ev[] = [];
  const res = { score: [0, 0] as [number, number], shots: [0, 0] as [number, number], sot: [0, 0] as [number, number], xg: [0, 0] as [number, number], saves: [0, 0] as [number, number] };
  const goals: Goal[] = []; const hold = [0, 0]; const perf = [Array(11).fill(6.2), Array(11).fill(6.2)] as [number[], number[]];
  let t = 0, minBase = 0, t0 = 0, minLen = 45, half = HALF;
  // everything below is in the attacking side's own frame; push() converts to pitch coordinates
  let side: 0 | 1 = 0, who = 0, x = 50, y = 50, last = -1;
  // the form of the day: a small random lift or drop per side keeps upsets alive
  const day = [(r() - 0.5) * 3.4, (r() - 0.5) * 3.4];
  const X = (s: number, v: number) => (s === 0 ? v : 100 - v), Y = X;
  const minute = () => Math.min(minBase + minLen, minBase + Math.floor(((t - t0) / half) * minLen) + 1);
  const push = (k: Kind, d: number, i: number, j: number, x1: number, y1: number, o: Partial<Ev> = {}) => {
    ev.push({ t, d, k, side, i, j, x0: X(side, x), y0: Y(side, y), x1: X(side, x1), y1: Y(side, y1), min: minute(), ...o });
    t += d; hold[side] += d;
  };
  const man = (s: number, i: number) => T[s].men[i];
  const val = (s: number, i: number, w: number[]) => { const m = man(s, i); let v = 0, z = 0; for (let k = 0; k < 6; k++) { v += m.s[k] * w[k]; z += w[k]; } return m.o * 0.55 + (v / z) * 0.45 + day[s]; };
  const place = (s: number, i: number, att: boolean) => station(man(s, i).slot, x, y, att);
  /** nearest opponent (not the keeper) to a point given in the attacking frame */
  const marker = (px: number, py: number): [number, number] => {
    const o = 1 - side; let b = 1, bd = 1e9;
    for (let i = 1; i < 11; i++) {
      const [sx, sy] = station(man(o, i).slot, 100 - x, 100 - y, false);
      const d = dist(100 - sx, 100 - sy, px, py) + r() * 7; if (d < bd) { bd = d; b = i; }
    }
    return [b, bd];
  };
  const turnover = (i: number, px: number, py: number) => { side = (1 - side) as 0 | 1; x = 100 - px; y = 100 - py; who = i; last = -1; };
  const kickoff = (s: 0 | 1) => { side = s; x = 50; y = 50; who = 10; last = -1; };
  const keeperBall = () => { turnover(0, 95, 50); };

  function shoot(k: 'shot' | 'head' | 'pen' | 'fk', assist: number) {
    const g = man(1 - side, 0), m = man(side, who); const d = dist(x, y, 100, 50);
    const gk = g.o * 0.6 + (g.s[0] + g.s[3] + g.s[5]) * 0.1333 + day[1 - side];
    let q: number;
    if (k === 'pen') q = 0.75 + (m.fk - 75) * 0.003 - (gk - 80) * 0.004;
    else {
      const wide = Math.abs(y - 50);
      const base = k === 'head' ? 0.17 : k === 'fk' ? 0.09 : d < 9 ? 0.5 : d < 14 ? 0.4 : d < 19 ? 0.28 : d < 25 ? 0.15 : 0.065;
      const [mk, md] = marker(x, y);
      const press = k === 'fk' ? 0 : (val(1 - side, mk, [1, 0, 0, 0, 6, 2]) - 76) * 0.012 + (md < 5 ? 0.14 : 0);
      const sk = k === 'head' ? m.h * 0.45 + m.o * 0.35 + m.s[5] * 0.2 + day[side] : val(side, who, [0.6, 8, 0, 1.4, 0, 0.6]);
      q = base * clamp(1 + (sk - 77) * 0.033 - (gk - 80) * 0.03 - press - (wide > 22 ? 0.35 : 0), 0.16, 2.4);
    }
    q = clamp(q, 0.008, 0.93); res.shots[side]++; res.xg[side] += q;
    const roll = r(); const onT = k === 'pen' ? 0.12 : 0.24 + q * 0.35;
    const gy = 50 + (r() - 0.5) * 9;
    const dur = k === 'pen' ? 1.5 : 0.5 + d * 0.011;
    if (roll < q) {
      res.score[side]++; res.sot[side]++; perf[side][who] += k === 'pen' ? 0.8 : 1.15; if (assist >= 0) perf[side][assist] += 0.7;
      perf[1 - side][0] -= 0.25;
      push(k, dur, who, 0, 101.5, gy, { r: 'goal', xg: q });
      goals.push({ side, i: who, min: ev[ev.length - 1].min, as: assist >= 0 ? assist : undefined, pen: k === 'pen' });
      const s = side; t += 2.6; kickoff((1 - s) as 0 | 1);
    } else if (roll < q + onT) {
      res.sot[side]++; res.saves[1 - side]++; perf[1 - side][0] += 0.28; perf[side][who] += 0.1;
      push(k, dur, who, 0, 97, gy, { r: 'save', xg: q });
      if (r() < 0.42 && k !== 'pen') corner(); else keeperBall();
    } else if (roll < q + onT + 0.2 && k !== 'pen') {
      const [b] = marker(Math.min(97, x + 6), y); perf[1 - side][b] += 0.15;
      push(k, 0.35, who, b, Math.min(97, x + 5), 50 + (y - 50) * 0.8, { r: 'block', xg: q });
      if (r() < 0.4) corner(); else turnover(b, Math.min(97, x + 5), 50 + (y - 50) * 0.8);
    } else {
      perf[side][who] -= 0.06;
      push(k, dur, who, 0, 102, gy + (gy > 50 ? 1 : -1) * (6 + r() * 11), { r: 'wide', xg: q }); keeperBall();
    }
  }
  function cross(k: 'cross' | 'corner') {
    const box = Array.from({ length: 10 }, (_, i) => i + 1).filter((i) => i !== who && (man(side, i).slot.x > 44 || (k === 'corner' && man(side, i).slot.pos === 'CB')));
    const tgt = r.weighted(box, (i) => { const q = (man(side, i).h - 35) / 20; return q * q * (man(side, i).slot.x > 70 ? 2 : 1); });
    const px = 88 + r() * 5, py = 40 + r() * 20; const [mk] = marker(px, py); const d = man(1 - side, mk), m = man(side, tgt);
    const p = 0.31 + (val(side, who, [0, 0, 6, 2, 0, 0]) - 76) * 0.006 + (m.h * 0.6 + m.s[5] * 0.4 - (d.h * 0.4 + d.s[4] * 0.4 + d.s[5] * 0.2)) * 0.007;
    if (r() < clamp(p, 0.1, 0.62)) { push(k, 0.95, who, tgt, px, py); const a = who; who = tgt; x = px; y = py; last = a; shoot(r() < 0.72 ? 'head' : 'shot', a); }
    else { push(k, 0.95, who, mk, px, py, { r: 'block', def: mk }); perf[1 - side][mk] += 0.12; turnover(mk, px, py); push('long', 0.8, who, who, clamp(x + 22, 5, 60), clamp(y + (r() - 0.5) * 50, 8, 92)); x = clamp(x + 22, 5, 60); if (r() < 0.45) { const [b] = marker(x, y); turnover(b, x, y); } }
  }
  function corner() {
    const top = r() < 0.5; const tk = r.weighted([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (i) => { const q = (man(side, i).s[2] - 40) / 20; return q * q * q; });
    t += 0.9; who = tk; x = 99.5; y = top ? 1 : 99; cross('corner');
  }

  function act() {
    const m = man(side, who); const d = dist(x, y, 100, 50);
    if (who === 0) {
      const long = r() < 0.3; const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((i) => (man(side, i).slot.x > 55) === long);
      return pass(r.pick(pool.length ? pool : [5]), long);
    }
    const role = m.slot.x > 70 ? 1.5 : m.slot.x > 55 ? 1.25 : m.slot.x > 40 ? 0.9 : 0.45;
    const pS = (d < 12 ? 1 : d < 18 ? 0.85 : d < 24 ? 0.55 : d < 31 ? 0.2 : 0) * role * (0.6 + (m.s[1] - 45) * 0.012);
    const u = r();
    if (u < pS) return shoot('shot', last);
    const wide = y < 24 || y > 76;
    if (x > 74 && wide && r() < 0.42) return cross('cross');
    if (r() < clamp(0.2 + (m.s[3] - 74) * 0.007 + (wide ? 0.06 : 0) - (m.slot.x < 30 ? 0.14 : 0), 0.04, 0.5)) return dribble();
    const mates = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((i) => i !== who);
    const tgt = r.weighted(mates, (i) => {
      const [px, py] = place(side, i, true); const dd = dist(px, py, x, y); const fwd = px - x;
      const near = dd < 5 ? 0.25 : dd < 26 ? 1.3 : dd < 40 ? 0.45 : 0.1;
      return near * (fwd > 4 ? 2.3 : fwd > -6 ? 0.85 : 0.32) * (0.5 + (man(side, i).o - 55) * 0.017);
    });
    pass(tgt, false);
  }
  function pass(tgt: number, long: boolean) {
    let [px, py] = place(side, tgt, true); px = clamp(px + (r() - 0.35) * 8, 4, 95); py = clamp(py + (r() - 0.5) * 9, 3, 97);
    const dd = dist(px, py, x, y); const [mk, md] = marker(px, py);
    const a = who === 0 ? man(side, 0).o * 0.5 + man(side, 0).s[2] * 0.5 : val(side, who, [0, 0, 7, 2, 0, 0]);
    const b = val(1 - side, mk, [1.5, 0, 0, 0, 7, 1.5]);
    const p = 0.93 + (a - b) * 0.0085 - dd * 0.003 - (px > 76 ? 0.045 : px > 58 ? 0.015 : 0) + (md > 9 ? 0.05 : 0) + (val(side, tgt, [2, 0, 1, 5, 0, 1]) - b) * 0.003;
    const dur = 0.38 + dd * 0.0125;
    if (r() < clamp(p, 0.28, 0.97)) { push(long || dd > 34 ? 'long' : 'pass', dur, who, tgt, px, py); perf[side][who] += px > x + 12 ? 0.035 : 0.012; last = who; who = tgt; x = px; y = py; }
    else { push('cut', dur, who, tgt, px, py, { def: mk }); perf[side][who] -= 0.035; perf[1 - side][mk] += 0.09; turnover(mk, px, py); }
  }
  function dribble() {
    const nx = clamp(x + 6 + r() * 11, 4, 94), ny = clamp(y + (r() - 0.5) * 16 + (x > 72 ? (50 - y) * 0.28 : 0), 4, 96);
    const [mk] = marker((x + nx) / 2, (y + ny) / 2);
    const a = val(side, who, [3, 0, 0, 7, 0, 1]), b = val(1 - side, mk, [2.4, 0, 0, 0, 7, 2]);
    const p = 0.63 + (a - b) * 0.0125 - (x > 76 ? 0.1 : 0);
    const u = r(), dur = 0.75 + r() * 0.3;
    if (u < p) { push('drib', dur, who, who, nx, ny, { def: mk }); perf[side][who] += 0.05; perf[1 - side][mk] -= 0.02; x = nx; y = ny; return; }
    if (u > 0.93 || (x > 60 && u > 0.88)) {
      const box = nx > 85 && ny > 22 && ny < 78; if (!box || r() < 0.4) {
        push('tackle', dur, who, mk, nx, ny, { r: 'foul', def: mk }); x = nx; y = ny; perf[1 - side][mk] -= 0.12; t += 0.7;
        const best = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((q, i) => (man(side, i).fk > man(side, q).fk ? i : q), 1);
        if (box) { who = best; x = 89.5; y = 50; t += 1.1; return shoot('pen', -1); }
        if (dist(x, y, 100, 50) < 27 && Math.abs(y - 50) < 28) { who = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((q, i) => (man(side, i).s[1] + man(side, i).s[2] > man(side, q).s[1] + man(side, q).s[2] ? i : q), 1); t += 0.8; return shoot('fk', -1); }
        return;
      }
    }
    push('tackle', dur, who, mk, nx, ny, { def: mk }); perf[1 - side][mk] += 0.11; perf[side][who] -= 0.04; turnover(mk, nx, ny);
  }
  const mark = (note: Ev['note'], d: number) => { ev.push({ t, d, k: 'whistle', side: 0, i: 0, j: 0, x0: 50, y0: 50, x1: 50, y1: 50, min: minute(), note }); t += d; };
  const period = (s: 0 | 1, base: number, len: number, h: number, note: Ev['note']) => {
    minBase = base; minLen = len; half = h; t0 = t; mark(note, 1); t0 = t; kickoff(s); let n = 0;
    while (t - t0 < h && n++ < 400) act();
  };
  period(0, 0, 45, HALF, 'KO'); mark('HT', 1.8); period(1, 45, 45, HALF, 'KO');
  let aet = false, pens: [number, number] | undefined;
  if (knockout && res.score[0] === res.score[1]) { aet = true; mark('ET', 1.8); period(0, 90, 15, 10, 'KO'); period(1, 105, 15, 10, 'KO'); }
  if (knockout && res.score[0] === res.score[1]) {
    mark('PENS', 2); pens = [0, 0]; const order = [0, 1].map((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].sort((a, b) => man(s, b).fk - man(s, a).fk || a - b)); const taken = [0, 0];
    for (let n = 0; n < 40; n++) {
      const s = (n % 2) as 0 | 1; side = s; who = order[s][taken[s] % 10]; x = 89.5; y = 50; const g = man(1 - s, 0);
      const good = r() < clamp(0.76 + (man(s, who).fk - 75) * 0.0035 - (g.o - 80) * 0.004, 0.45, 0.94);
      const gy = 50 + (r() < 0.5 ? -1 : 1) * (2 + r() * 2.2);
      push('spot', 1.15, who, 0, good ? 101.5 : 97.5, gy, { r: good ? 'goal' : r() < 0.7 ? 'save' : 'wide' }); t += 0.95; taken[s]++; if (good) pens[s]++;
      if (n < 10) { const left = [5 - taken[0], 5 - taken[1]]; if (pens[0] > pens[1] + left[1] || pens[1] > pens[0] + left[0]) break; }
      else if (taken[0] === taken[1] && pens[0] !== pens[1]) break;
    }
    if (pens[0] === pens[1]) pens[r() < 0.5 ? 0 : 1]++;
  }
  mark(aet ? 'AET' : 'FT', 2);
  const w = outcome({ score: res.score, pens });
  for (const s of [0, 1] as const) for (let i = 0; i < 11; i++) {
    const conceded = res.score[1 - s];
    if (man(s, i).slot.x < 30) perf[s][i] += conceded === 0 ? 0.7 : -0.18 * conceded;
    perf[s][i] = Math.round(clamp(perf[s][i] + (w === s ? 0.35 : w === -1 ? 0 : -0.25), 3.5, 10) * 10) / 10;
  }
  let motm = { side: 0 as 0 | 1, i: 0 }, mb = -1;
  for (const s of [0, 1] as const) perf[s].forEach((v, i) => { if (v > mb) { mb = v; motm = { side: s, i }; } });
  const h = hold[0] + hold[1];
  const ph = Math.round((hold[0] / h) * 100);
  return { home: home.key, away: away.key, ...res, pens, aet, goals, poss: [ph, 100 - ph], events: ev, dur: t, ratings: perf, motm };
}
/** 0 home win, 1 away win, -1 draw (penalties count) */
export function outcome(m: Pick<MatchResult, 'score' | 'pens'>): 0 | 1 | -1 {
  if (m.score[0] !== m.score[1]) return m.score[0] > m.score[1] ? 0 : 1;
  if (m.pens) return m.pens[0] > m.pens[1] ? 0 : 1;
  return -1;
}
