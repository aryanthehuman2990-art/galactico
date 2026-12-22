import { station, type Ev, type MatchResult, type TeamSheet } from '../core/match';
import { kitOf, type Kit } from '../core/kits';

/** Draws a simulated match with 22 tokens and a ball. Tokens steer towards the same formation
 *  stations the engine used, with the men in the current action pulled to the ball. */
interface Tok { x: number; y: number; vx: number; vy: number }
export interface Frame { ev: Ev | null; idx: number; gap: boolean }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t; const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); const ease = (t: number) => 1 - (1 - t) * (1 - t);
export function eventAt(m: MatchResult, t: number): number { let a = 0, b = m.events.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (m.events[c].t <= t) a = c; else b = c - 1; } return a; }
const patCache = new Map<string, HTMLCanvasElement>();
function token(k: Kit, r: number, key: string): HTMLCanvasElement {
  const id = `${key}|${r.toFixed(1)}`; const c0 = patCache.get(id); if (c0) return c0; if (patCache.size > 60) patCache.clear();
  const s = Math.ceil(r * 2 + 6), c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d')!; const m = s / 2; g.save(); g.beginPath(); g.arc(m, m, r, 0, 7); g.clip(); g.fillStyle = k.a; g.fillRect(0, 0, s, s); g.fillStyle = k.b; const u = r / 3;
  if (k.p === 'stripes') for (let i = -3; i <= 3; i += 2) g.fillRect(m + i * u - u / 2, 0, u, s); if (k.p === 'pin') for (let i = -3; i <= 3; i++) g.fillRect(m + i * u - u * 0.13, 0, u * 0.26, s); if (k.p === 'hoops') for (let i = -3; i <= 3; i += 2) g.fillRect(0, m + i * u - u / 2, s, u);
  if (k.p === 'halves') g.fillRect(m, 0, s, s); if (k.p === 'band') g.fillRect(0, m - u * 0.7, s, u * 1.4); if (k.p === 'sash') { g.translate(m, m); g.rotate(0.8); g.fillRect(-s, -u * 0.75, s * 2, u * 1.5); } if (k.p === 'checks') for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) g.fillRect(m - r + i * u, m - r + j * u, u, u);
  g.restore(); g.beginPath(); g.arc(m, m, r, 0, 7); g.lineWidth = Math.max(1.5, r * 0.17); g.strokeStyle = k.p === 'plain' ? k.b : '#ffffff'; g.stroke(); patCache.set(id, c); return c;
}
export class PitchView {
  private tok: Tok[][] = [[], []]; private lastT = -1; private trail: { x: number; y: number; z: number }[] = []; private kits: [Kit, Kit]; private shake = 0; private W = 0; private H = 0; private port = false; private field: HTMLCanvasElement | null = null; private kick = 0;
  constructor(private c: HTMLCanvasElement, private m: MatchResult, private T: [TeamSheet, TeamSheet], private onKick?: (k: Ev) => void) { const a = kitOf(T[0].kit), b = kitOf(T[1].kit); this.kits = [a, clash(a, b) ? { ...b, a: b.p === 'plain' ? (lum(b.a) > 0.5 ? '#1b1245' : '#ffffff') : b.b, b: b.a, n: b.p === 'plain' ? (lum(b.a) > 0.5 ? '#ffffff' : '#1b1245') : lum(b.b) > 0.5 ? '#14142b' : '#ffffff' } : b]; }
  kitPair() { return this.kits; }
  /** pitch (0..100, 0..100) → canvas pixels; portrait phones get a vertical pitch */
  private at(x: number, y: number): [number, number] { const { W, H } = this; const m = 0.035; if (this.port) return [W * (m + (1 - 2 * m) * (y / 100)), H * (1 - 0.045 - 0.91 * (x / 100))]; return [W * (0.045 + 0.91 * (x / 100)), H * (m + (1 - 2 * m) * (y / 100))]; }
  private size() { const c = this.c, r = Math.min(2.5, devicePixelRatio || 1); const w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (w === this.W && h === this.H) return; c.width = this.W = w; c.height = this.H = h; this.port = h > w; this.field = null; }
  private grass() {
    if (this.field) return this.field; const f = document.createElement('canvas'); f.width = this.W; f.height = this.H; const g = f.getContext('2d')!; const { W, H } = this; g.fillStyle = '#0fa968'; g.fillRect(0, 0, W, H);
    const n = 12; for (let i = 0; i < n; i++) if (i % 2) { const [x0, y0] = this.at((i * 100) / n, -6), [x1, y1] = this.at(((i + 1) * 100) / n, 106); g.fillStyle = '#12b872'; g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); }
    g.strokeStyle = 'rgba(255,255,255,.82)'; g.lineWidth = Math.max(1.5, Math.min(W, H) * 0.0045); const box = (a: number, b: number, c: number, d: number) => { const [x0, y0] = this.at(a, b), [x1, y1] = this.at(c, d); g.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); };
    box(0, 0, 100, 100); box(0, 0, 50, 100); box(0, 20.3, 15.7, 79.7); box(84.3, 20.3, 100, 79.7); box(0, 36.5, 5.2, 63.5); box(94.8, 36.5, 100, 63.5); const s = Math.min(this.port ? W / 68 : H / 68, this.port ? H / 105 : W / 105) * 0.92; const [cx, cy] = this.at(50, 50); g.beginPath(); g.arc(cx, cy, 9.15 * s, 0, 7); g.stroke(); for (const p of [50, 10.5, 89.5]) { const [x, y] = this.at(p, 50); g.beginPath(); g.arc(x, y, s * 0.6, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.28)'; for (const [a, c] of [[-3, 0], [100, 103]]) { const [x0, y0] = this.at(a, 44), [x1, y1] = this.at(c, 56); g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); box(a, 44, c, 56); }
    return (this.field = f);
  }
  draw(t: number): Frame {
    this.size(); const g = this.c.getContext('2d')!; const { W, H, m } = this; const E = m.events; const idx = eventAt(m, t), ev = E[idx], nx = E[idx + 1]; const dt = this.lastT < 0 ? 9 : t - this.lastT; const snap = dt < 0 || dt > 1.6; this.lastT = t;
    const u = cl((t - ev.t) / ev.d, 0, 1), gap = t > ev.t + ev.d; const shot = ev.k === 'shot' || ev.k === 'head' || ev.k === 'pen' || ev.k === 'fk' || ev.k === 'spot'; const carry = ev.k === 'drib' || ev.k === 'tackle';
    if (idx !== this.kick) { if (!snap && idx > this.kick) this.onKick?.(ev); this.kick = idx; }
    if (!W || !H) return { ev, idx, gap };
    // ball
    let bx: number, by: number, z = 0;
    if (!gap) { const q = carry ? u : ease(u); bx = lerp(ev.x0, ev.x1, q); by = lerp(ev.y0, ev.y1, q); if (ev.k === 'long' || ev.k === 'cross' || ev.k === 'corner') z = Math.sin(u * Math.PI) * 5; else if (shot && ev.k !== 'spot' && ev.k !== 'pen') z = Math.sin(u * Math.PI) * 1.6; }
    else { const v = nx ? cl((t - ev.t - ev.d) / Math.max(0.05, nx.t - ev.t - ev.d), 0, 1) : 1; const hold = ev.r === 'goal' ? 0.72 : 0.25; const q = v < hold ? 0 : (v - hold) / (1 - hold); bx = lerp(ev.x1, nx?.x0 ?? ev.x1, q); by = lerp(ev.y1, nx?.y0 ?? ev.y1, q); }
    const so = ev.k === 'spot' || (ev.k === 'whistle' && ev.note === 'PENS'); const goalGap = gap && ev.r === 'goal' && !so;
    // targets
    const side = gap && nx ? nx.side : ev.side; const k = snap ? 1 : 1 - Math.exp(-dt * 4.6), kf = snap ? 1 : 1 - Math.exp(-dt * 11);
    for (const s of [0, 1] as const) for (let i = 0; i < 11; i++) {
      const sl = this.T[s].men[i].slot; const fx = s ? 100 - bx : bx, fy = s ? 100 - by : by; let [x, y] = station(sl, fx, fy, side === s); if (ev.k === 'whistle' || goalGap) { x = Math.min(sl.x * 0.52 + 2, 46); y = sl.y; }
      x += Math.sin(t * 0.9 + i * 2.1 + s) * 0.8; y += Math.cos(t * 0.75 + i * 1.7 + s * 2) * 1; if (s) { x = 100 - x; y = 100 - y; } let f = k;
      if (so) { const taking = s === ev.side && i === ev.i, keep = i === 0; if (ev.k === 'spot' && taking) { x = lerp(80, 88.5, cl(u * 3, 0, 1)); y = 50; if (ev.side) x = 100 - x; f = kf; } else if (keep) { const defends = ev.k === 'spot' ? s !== ev.side : false; const gx = ev.side ? 1.5 : 98.5; x = defends ? gx : ev.side ? 14 : 86; y = defends ? lerp(50, ev.r === 'save' ? ev.y1 : 100 - ev.y1, cl(u * 1.6 - 0.4, 0, 1)) : 16; if (defends) f = kf; } else { x = 50 + (s ? 3 : -3); y = 26 + i * 4.4; } }
      else if (ev.k !== 'whistle') {
        if (goalGap) { if (s === ev.side && i > 0) { const cx = ev.side ? 9 : 91, a = i * 0.63; x = cx + Math.cos(a) * 4.6; y = 16 + Math.sin(a) * 7; if (i === ev.i) { x = cx; y = 15; } f = k * 0.8; } }
        else if (!gap) {
          if (s === ev.side && i === ev.i) { if (carry) { x = bx - (ev.side ? -1 : 1) * 1.1; y = by; f = kf; } else if (u < 0.35) { x = ev.x0; y = ev.y0; f = kf; } }
          if (s === ev.side && i === ev.j && (ev.k === 'pass' || ev.k === 'long' || ((ev.k === 'cross' || ev.k === 'corner') && ev.r !== 'block'))) { x = ev.x1; y = ev.y1; f = snap ? 1 : 1 - Math.exp((-dt * 3.4) / Math.max(0.12, 1 - u)); }
          if (ev.def !== undefined && s !== ev.side && i === ev.def) { const lag = ev.k === 'drib' ? 3.4 : 1.3; x = ev.x1 + (ev.side ? -lag : lag); y = ev.y1 + (ev.k === 'drib' ? 2.6 : 0.4); f = snap ? 1 : 1 - Math.exp((-dt * 3.6) / Math.max(0.1, 1 - u)); }
          if (shot && s !== ev.side && i === 0) { x = ev.side ? 2 : 98; y = lerp(50, cl(ev.y1, 43, 57), cl(u * 1.5 - 0.3, 0, 1)); f = kf; }
          if (ev.r === 'block' && s !== ev.side && i === ev.j) { x = ev.x1; y = ev.y1; f = kf; }
        } else if (nx && s === nx.side && i === nx.i) { x = nx.x0; y = nx.y0; f = kf; }
      }
      const o = (this.tok[s][i] ??= { x, y, vx: 0, vy: 0 }); if (snap) { o.x = x; o.y = y; } else { const dx = (x - o.x) * f, dy = (y - o.y) * f; const cap = 34 * dt + 0.02; const d = Math.hypot(dx, dy); const q = d > cap ? cap / d : 1; o.vx = dx * q; o.vy = dy * q; o.x += o.vx; o.y += o.vy; }
    }
    // when a man carries or receives, glue the ball to his feet
    // paint
    g.save(); if (ev.r === 'goal' && gap && t - ev.t - ev.d < 0.5 && !so) { this.shake = 1 - (t - ev.t - ev.d) * 2; g.translate(Math.sin(t * 90) * this.shake * W * 0.006, Math.cos(t * 70) * this.shake * W * 0.006); }
    g.drawImage(this.grass(), 0, 0); const r = Math.min(W, H) * (this.port ? 0.031 : 0.03); const dpr = Math.min(2.5, devicePixelRatio || 1);
    const holder = !gap && ev.k !== 'whistle' ? ([ev.side, u < 0.55 || carry || shot ? ev.i : ev.k === 'cut' ? -1 : ev.j] as const) : ([-1, -1] as const);
    const all: [number, number][] = []; for (const s of [0, 1]) for (let i = 0; i < 11; i++) all.push([s, i]); all.sort((a, b) => this.at(this.tok[a[0]][a[1]].x, this.tok[a[0]][a[1]].y)[1] - this.at(this.tok[b[0]][b[1]].x, this.tok[b[0]][b[1]].y)[1]);
    g.textAlign = 'center';
    for (const [s, i] of all) { const o = this.tok[s][i], [x, y] = this.at(o.x, o.y); g.fillStyle = 'rgba(4,50,32,.35)'; g.beginPath(); g.ellipse(x + r * 0.25, y + r * 0.55, r * 1.02, r * 0.72, 0, 0, 7); g.fill(); }
    for (const [s, i] of all) {
      const o = this.tok[s][i], [x, y] = this.at(o.x, o.y), hot = holder[0] === s && holder[1] === i; const k0 = this.kits[s]; const kk = i === 0 ? { a: s ? '#8be3ff' : '#ffb3f0', b: '#1b1245', p: 'plain' as const, n: '#1b1245' } : k0; const im = token(kk, r, i === 0 ? 'gk' + s : kk.a + kk.b + kk.p);
      if (hot) { g.beginPath(); g.arc(x, y, r * 1.42, 0, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); } g.drawImage(im, x - im.width / 2, y - im.height / 2);
      const nm = this.T[s].men[i].n.split(' ').slice(-1)[0]; g.font = `${hot ? 800 : 650} ${(hot ? 12 : 9.2) * dpr * (W / dpr > 620 ? 1.15 : 1)}px "Onest Variable", sans-serif`; g.lineJoin = 'round'; g.lineWidth = 3 * dpr; g.strokeStyle = hot ? '#1b1245' : 'rgba(6,64,42,.75)'; g.fillStyle = '#fff'; const ty = y + r + (hot ? 13 : 10) * dpr; g.globalAlpha = hot || s === side || so ? 1 : 0.62; g.strokeText(nm, x, ty); g.fillText(nm, x, ty); g.globalAlpha = 1;
    }
    const [px, py] = this.at(bx, by); const zz = z * r * 0.75; if (!snap && dt > 0) { this.trail.push({ x: px, y: py - zz, z }); if (this.trail.length > 11) this.trail.shift(); } else this.trail = [];
    if ((shot || ev.k === 'long' || ev.k === 'cross' || ev.k === 'corner') && !gap && this.trail.length > 2) { g.lineCap = 'round'; for (let i = 1; i < this.trail.length; i++) { g.strokeStyle = `rgba(255,${shot ? 226 : 255},${shot ? 90 : 255},${(i / this.trail.length) * 0.65})`; g.lineWidth = r * 0.55 * (i / this.trail.length); g.beginPath(); g.moveTo(this.trail[i - 1].x, this.trail[i - 1].y); g.lineTo(this.trail[i].x, this.trail[i].y); g.stroke(); } }
    const br = r * 0.42 * (1 + z * 0.07); g.fillStyle = 'rgba(4,50,32,.45)'; g.beginPath(); g.ellipse(px + 2, py + br * 0.9, br, br * 0.6, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py - zz, br, 0, 7); g.fill(); g.lineWidth = Math.max(1, br * 0.28); g.strokeStyle = '#1b1245'; g.stroke();
    if (ev.k === 'tackle' && !gap && u > 0.72) { g.strokeStyle = ev.r === 'foul' ? '#ffcf1f' : '#fff'; g.lineWidth = r * 0.18; g.globalAlpha = (1 - u) * 3; for (let a = 0; a < 6; a++) { const q = a * 1.05, l0 = r * 1.3, l1 = r * (1.6 + (u - 0.7) * 3); g.beginPath(); g.moveTo(px + Math.cos(q) * l0, py + Math.sin(q) * l0); g.lineTo(px + Math.cos(q) * l1, py + Math.sin(q) * l1); g.stroke(); } g.globalAlpha = 1; }
    g.restore(); return { ev, idx, gap };
  }
}
export const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
function clash(a: Kit, b: Kit) { const d = (p: string, q: string) => { const x = parseInt(p.slice(1), 16), y = parseInt(q.slice(1), 16); return Math.abs((x >> 16) - (y >> 16)) + Math.abs(((x >> 8) & 255) - ((y >> 8) & 255)) + Math.abs((x & 255) - (y & 255)); }; return d(a.a, b.a) < 150; }
