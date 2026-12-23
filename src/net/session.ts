import { useSyncExternalStore } from 'react';
import { plan, type BotPlan } from '../core/bots';
import { apply, HOST_ONLY, newGame, roomCode, tick, uid, type Action } from '../core/game';
import type { GameState } from '../core/types';
import type { Bus, Link } from './bus';

type Msg = { k: 'state'; s: GameState; now: number } | { k: 'hb'; v: number; epoch: number; host: string; now: number } | { k: 'hi'; name?: string; join?: boolean; v?: number } | { k: 'act'; a: Action } | { k: 'emote'; e: string; mid: string } | { k: 'no'; to: string; why: string };
export interface Emote { id: number; e: string; mid: string }
const SAVE = 'galactico.save', ROOM = 'galactico.room', HOSTED = 'galactico.hosted';
const tab = { get(k: string) { try { return JSON.parse(sessionStorage.getItem(k) ?? 'null'); } catch { return null; } }, set(k: string, v: unknown) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } }, del(k: string) { try { sessionStorage.removeItem(k); } catch { /* */ } } };
const store = { get(k: string) { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }, del(k: string) { try { localStorage.removeItem(k); } catch { /* */ } } };

class Session {
  s: GameState | null = null; client = ''; link: Link = 'connecting'; error = ''; joining = false; emotes: Emote[] = []; hostLost = false;
  private bus: Bus | null = null; private subs = new Set<() => void>(); private rev = 0; private stop: (() => void) | null = null;
  private plans = new Map<string, BotPlan>(); private offset = 0; private offs: number[] = []; private lastHost = 0; private lastHb = 0; private lastHi = 0; private seen = new Map<string, number>(); private name = ''; private joinAt = 0; private en = 0; private gen = 0; private free: (() => void) | null = null;

  sub = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snap = () => this.rev;
  private emit() { this.rev++; this.subs.forEach((f) => f()); }
  get isHost() { return !!this.s && (this.s.mode === 'local' || this.s.hostClient === this.client); }
  get me() { return this.s?.mode === 'online' ? this.s.managers.find((m) => m.client === this.client) : undefined; }
  /** Current time on the host's clock: every deadline in the state is expressed in it. */
  now = () => Date.now() - (this.isHost ? 0 : this.offset);
  paths = () => this.bus?.paths();

  saved(): GameState | null { const x = store.get(SAVE); return x && x.build === __BUILD__ && Date.now() - x.at < 7 * 86400e3 ? x.s : null; }
  lastRoom(): { code: string; client: string; name: string } | null { const x = tab.get(ROOM) ?? store.get(ROOM); return x && Date.now() - x.at < 4 * 3600e3 ? x : null; }
  /** A reload of this tab (phones do this on their own) goes straight back into the game it was in. */
  reopen() { const x = tab.get(ROOM); if (x && !this.s && !this.joining && Date.now() - x.at < 4 * 3600e3) void this.join(x.code, x.name); }

  local() { this.reset(); this.client = 'local'; this.s = newGame('local', 'local', ''); this.act({ t: 'addLocal' }); this.act({ t: 'addLocal' }); this.loop(); }
  resume() { const s = this.saved(); if (!s) return; this.reset(); this.s = s; this.client = 'local'; const d = Date.now() - (store.get(SAVE).at as number); shift(s, d); this.loop(); this.emit(); }
  host(name: string) { this.reset(); this.client = uid(); this.name = name; this.s = newGame('online', this.client, roomCode()); apply(this.s, { t: 'join', client: this.client, name }, Date.now()); this.open(this.s.code); this.loop(); this.emit(); }
  async join(code: string, name: string) {
    this.reset(); const g = this.gen; this.name = name; this.joining = true; this.joinAt = Date.now(); this.emit();
    // same seat as before, unless another window of this browser is sitting in it
    const x = this.lastRoom(); let c = x?.code === code ? x.client : ''; if (c) try { const l = await navigator.locks.query(); if (l.held?.some((k) => k.name === 'galactico.' + c)) c = ''; } catch { /* no lock support */ }
    if (g !== this.gen) return; this.client = c || uid(); const h = tab.get(HOSTED);
    if (c && h && h.s.code === code && h.s.hostClient === c && h.s.build === __BUILD__) { this.s = h.s; shift(this.s!, Date.now() - h.at); this.s!.v++; this.joining = false; }
    this.open(code); this.loop(); this.emit();
  }
  leave() { if (this.s?.mode === 'online' || this.joining) { store.del(ROOM); tab.del(ROOM); tab.del(HOSTED); } if (this.s?.mode === 'local') store.del(SAVE); this.reset(); this.emit(); }
  /** To the home screen, keeping the game: a local one is saved, an online seat is held for when you come back. */
  home() { const s = this.s, me = this.me; if (s?.mode === 'local') this.saveLocal(); if (s?.mode === 'online') { tab.del(ROOM); store.set(ROOM, { code: s.code, client: this.client, name: me?.name ?? this.name, at: Date.now() }); } this.reset(); this.emit(); }
  private reset() { this.gen++; this.free?.(); this.free = null; this.bus?.close(); this.bus = null; this.stop?.(); this.stop = null; this.s = null; this.joining = false; this.error = ''; this.plans.clear(); this.offs = []; this.offset = 0; this.seen.clear(); this.link = 'connecting'; this.hostLost = false; this.emotes = []; this.lastHost = Date.now(); }
  private open(code: string) { store.set(ROOM, { code, client: this.client, name: this.name, at: Date.now() }); const g = this.gen, me = this.client; tab.set(ROOM, { code, client: me, name: this.name, at: Date.now() });
    try { void navigator.locks.request('galactico.' + me, () => new Promise<void>((r) => { if (g !== this.gen) r(); else this.free = r; })); } catch { /* no lock support */ }
    import('./bus').then(({ Bus }) => { if (g !== this.gen) return; this.bus = new Bus(code, me, (f, b) => this.recv(f, b), (l) => { this.link = l; if (l === 'online') { if (this.isHost) this.cast(); else this.hello(); } this.emit(); }); if (this.isHost) this.bus.direct('host', this.s!.epoch); }, () => { this.error = 'The online part of the game did not load. Check your connection and refresh.'; this.joining = false; this.emit(); }); }
  private hello() { this.lastHi = Date.now(); void this.bus?.send({ k: 'hi', name: this.name, join: !this.s || !this.me, v: this.s?.v } satisfies Msg); }

  act = (a: Action): boolean => {
    if (!this.s) return false; if (this.isHost) return this.commit(a);
    if (HOST_ONLY.has(a.t)) return false; void this.bus?.send({ k: 'act', a } satisfies Msg); return true;
  };
  private commit(a: Action | null): boolean {
    const n = structuredClone(this.s!); const ok = a ? apply(n, a, Date.now()) : tick(n, Date.now()); if (!ok) return false; n.v++; this.s = n; this.saveLocal(); this.cast(); this.emit(); return true;
  }
  private saveLocal() { if (this.s?.mode === 'local') store.set(SAVE, { s: this.s, build: __BUILD__, at: Date.now() }); }
  private cast() { if (this.s?.mode === 'online' && this.isHost) { this.lastHb = Date.now(); tab.set(HOSTED, { s: this.s, at: Date.now() }); void this.bus?.send({ k: 'state', s: this.s, now: Date.now() } satisfies Msg); } }
  emote(e: string) { const m = this.me; if (!m) return; this.pop(e, m.id); void this.bus?.send({ k: 'emote', e, mid: m.id } satisfies Msg); }
  private pop(e: string, mid: string) { const x = { id: ++this.en, e, mid }; this.emotes = [...this.emotes.slice(-7), x]; this.emit(); setTimeout(() => { this.emotes = this.emotes.filter((y) => y !== x); this.emit(); }, 2600); }

  private sync(now: number) { this.lastHost = Date.now(); this.offs.push(Date.now() - now); if (this.offs.length > 12) this.offs.shift(); this.offset = Math.min(...this.offs); if (this.hostLost) { this.hostLost = false; this.emit(); } }
  private recv(from: string, b: Msg) {
    if (b.k === 'emote') { if (typeof b.e === 'string' && b.e.length < 9 && this.s?.managers.some((m) => m.id === b.mid && m.client === from)) this.pop(b.e, b.mid); return; }
    if (b.k === 'state') {
      const cur = this.s, n = b.s; if (n.hostClient !== from) return;
      // a newer epoch wins (someone took over as host); equal epochs are settled by id so everyone agrees
      if (cur) { const newer = n.epoch > cur.epoch || (n.epoch === cur.epoch && n.hostClient < cur.hostClient); if (n.epoch < cur.epoch || (n.epoch === cur.epoch && n.hostClient > cur.hostClient)) { if (this.isHost) this.cast(); return; } if (!newer && (this.isHost || n.v < cur.v)) return; if (newer) this.offs = []; }
      if (n.build !== __BUILD__) { this.error = 'This room is running a different version of the game. Refresh the page and join again.'; this.joining = false; this.emit(); return; }
      const first = !cur || cur.epoch !== n.epoch; this.s = n; this.sync(b.now); this.error = '';
      if (this.joining && (this.me || n.phase !== 'lobby')) this.joining = false; if (!this.me && n.phase === 'lobby' && Date.now() - this.lastHi > 1500) this.hello();
      if (first) this.bus?.direct('guest', n.epoch); this.emit(); return;
    }
    if (b.k === 'hb') { if (!this.s || this.isHost) { if (this.isHost && b.host !== this.client && b.epoch < this.s!.epoch) this.cast(); if (!this.s) this.hello(); return; } if (b.epoch < this.s.epoch) return; this.sync(b.now); if (b.v !== this.s.v || b.epoch !== this.s.epoch) this.hello(); return; }
    if (b.k === 'no') { if (b.to === this.client) { this.error = b.why; this.joining = false; this.emit(); } return; }
    if (!this.isHost || !this.s) return;
    this.seen.set(from, Date.now());
    if (b.k === 'hi') {
      const known = this.s.managers.find((m) => m.client === from);
      if (known && known.online) { if (b.v !== this.s.v) this.cast(); return; }
      if (b.join || known) { if (!this.commit({ t: 'join', client: from, name: String(b.name ?? 'Manager') })) { if (this.s.phase === 'lobby') void this.bus?.send({ k: 'no', to: from, why: 'This room is full. Ask the host to free up a spot.' } satisfies Msg); else this.cast(); } } else this.cast();
      return;
    }
    if (b.k === 'act') {
      const a = b.a; if (HOST_ONLY.has(a.t) || a.t === 'join') return; const mine = this.s.managers.find((m) => m.client === from); if (!mine || !('mid' in a) || a.mid !== mine.id) return;
      if (!this.commit(a)) this.cast();
    }
  }
  private loop() {
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),80)'], { type: 'text/javascript' }))); w.onmessage = () => this.beat(); this.stop = () => w.terminate();
  }
  private beat() {
    const t = Date.now(), s = this.s;
    if (this.isHost && s) {
      if (s.phase === 'auction' && s.lot?.status === 'live' && !s.pausedAt) for (const m of s.managers) if (m.kind === 'bot') {
        const key = `${s.lot.n}:${s.lot.bids}`; let p = this.plans.get(m.id); if (!p || p.key !== key) { p = plan(s, m, t) ?? { key, at: Infinity, act: 'pass', amount: 0 }; this.plans.set(m.id, p); }
        if (t >= p.at) { this.plans.set(m.id, { ...p, at: Infinity }); if (this.commit(p.act === 'bid' ? { t: 'bid', mid: m.id, amount: p.amount, lot: s.lot.n } : { t: 'pass', mid: m.id, lot: s.lot.n })) return; }
      }
      this.commit(null);
      if (s.mode === 'online') {
        if (t - this.lastHb > 2500) { this.lastHb = t; void this.bus?.send({ k: 'hb', v: this.s!.v, epoch: this.s!.epoch, host: this.client, now: t } satisfies Msg); }
        for (const m of this.s!.managers) if (m.kind === 'human' && m.client !== this.client) { const on = t - (this.seen.get(m.client!) ?? 0) < 13000; if (!this.seen.has(m.client!)) this.seen.set(m.client!, t); else if (on !== m.online) { const n = structuredClone(this.s!); n.managers.find((x) => x.id === m.id)!.online = on; n.v++; this.s = n; this.cast(); this.emit(); } }
      }
      return;
    }
    if (this.joining && !s) { if (t - this.lastHi > 2500) this.hello(); if (t - this.joinAt > 22000 && !this.error) { this.error = this.link === 'online' ? 'No room answered to that code. Check the code, and that the host still has the game open.' : 'Could not reach the online relays. Check your connection and try again.'; this.joining = false; this.reset2(); this.emit(); } return; }
    if (s?.mode === 'online') {
      if (t - this.lastHi > 4000) this.hello();
      const gone = t - this.lastHost; if (gone > 6000 && !this.hostLost && this.link === 'online') { this.hostLost = true; this.emit(); }
      // the host's phone went to sleep or left: the next connected player carries the game on
      if (this.me && this.link === 'online') { const order = s.managers.filter((m) => m.kind === 'human' && m.online && m.client !== s.hostClient); const i = order.findIndex((m) => m.client === this.client); if (i >= 0 && gone > 9000 + i * 4000) this.takeOver(); }
    }
  }
  private reset2() { const e = this.error; this.reset(); this.error = e; }
  private takeOver() {
    const n = structuredClone(this.s!); shift(n, this.offset); const idle = Date.now() - this.lastHost; if (n.phase === 'auction' && n.lot && !n.pausedAt) { n.lot.deadline += idle; n.lot.until += idle; } if (n.round) n.round.clock.from += 0;
    const old = n.managers.find((m) => m.client === n.hostClient); if (old) old.online = false; n.hostClient = this.client; n.epoch++; n.v++; this.s = n; this.hostLost = false; this.seen.clear(); this.plans.clear(); this.bus?.direct('host', n.epoch); this.cast(); this.emit();
  }
}
function shift(s: GameState, d: number) { if (s.lot) { s.lot.deadline += d; s.lot.until += d; } if (s.pausedAt) s.pausedAt += d; s.lineupDeadline += d; if (s.round) s.round.clock.from += d; }
export const session = new Session();
export function useSession() { useSyncExternalStore(session.sub, session.snap); return session; }
if (import.meta.env.DEV || location.search.includes('debug')) (window as any).kb = session;
