import { useSyncExternalStore } from 'react';
import { leagueName } from '../core/data';
import { season, type Season, type Stage } from '../core/season';
import type { GameState } from '../core/types';

/** The pages you can jump to from any screen. The game itself is "no page". They sit in the browser's own
 *  history, so the back button and a phone's back swipe work as expected. */
export interface Page { k: 'teams' | 'tables' | 'history' | 'match'; tab?: string; id?: string; /** a finished night kept on this device */ past?: number }
let page: Page | null = null; const subs = new Set<() => void>(); const emit = () => subs.forEach((f) => f());
const same = (a: Page | null, b: Page | null) => JSON.stringify(a) === JSON.stringify(b);
export const nav = {
  get: () => page,
  open(p: Page) { if (same(p, page)) return; page = p; history.pushState({ gal: p }, ''); scrollTo(0, 0); emit(); },
  /** Switching a tab inside a page does not add a step to go back through. */
  swap(p: Page) { page = p; history.replaceState({ gal: p }, ''); emit(); },
  close() { if (!page) return; page = null; history.pushState({ gal: null }, ''); scrollTo(0, 0); emit(); },
  back() { if (history.state?.gal) history.back(); else nav.close(); },
};
if (typeof addEventListener !== 'undefined') { addEventListener('popstate', (e) => { page = (e.state?.gal as Page) ?? null; scrollTo(0, 0); emit(); }); }
export const usePage = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => page);

export type RoundId = 'r1' | 'r2' | 'r3'; export const ROUNDS: RoundId[] = ['r1', 'r2', 'r3'];
export const roundName = (s: GameState, r: RoundId) => (r === 'r1' ? leagueName(s.settings.league, s.settings.pool) : r === 'r2' ? 'Champions League' : 'World Cup');
/** The last matchday whose results may be shown, so that nothing is given away early. -1 before a ball is kicked. */
export function shownMd(s: GameState, r: RoundId): number {
  const order = ['lobby', 'auction', 'lineup', 'r1', 'r2', 'r3', 'done']; const a = order.indexOf(s.phase), b = order.indexOf(r); if (a < b) return -1; if (a > b) return 99;
  const q = s.round!; return q.stage === 'intro' ? -1 : q.stage === 'play' ? q.md - 1 : q.stage === 'table' ? 99 : q.md;
}
export const started = (s: GameState) => s.phase === 'r1' || s.phase === 'r2' || s.phase === 'r3' || s.phase === 'done';
export const stageFor = (s: GameState, r: RoundId): Stage => season(s)[r];

/** Finished nights, kept on this device only. */
export interface Night { at: number; seed: number; build: string; mode: string; code: string; league: string; rows: { id: string; name: string; kit: number; total: number; r1: number; r2: string; r3: string }[]; s: GameState }
const KEY = 'galactico.history';
export function nights(): Night[] { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
export function keepNight(s: GameState) {
  const l = nights(); if (l.some((n) => n.seed === s.seed)) return; const z: Season = season(s);
  const rows = s.managers.map((m) => { const p = z.points.get(m.id)!; return { id: m.id, name: m.name, kit: m.kit, total: p.total, r1: p.r1pos + 1, r2: p.r2reach, r3: p.reach }; }).sort((a, b) => (a.id === z.champion ? -1 : b.id === z.champion ? 1 : b.total - a.total));
  l.unshift({ at: Date.now(), seed: s.seed, build: __BUILD__, mode: s.mode, code: s.code, league: leagueName(s.settings.league, s.settings.pool), rows, s: { ...s, deck: [], lot: null } });
  for (let n = 20; n > 0; n -= 5) try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, n))); return; } catch { /* full: keep fewer */ }
}
export function dropNight(at: number) { try { localStorage.setItem(KEY, JSON.stringify(nights().filter((n) => n.at !== at))); } catch { /* */ } emit(); }
