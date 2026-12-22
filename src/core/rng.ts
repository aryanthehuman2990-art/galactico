/** Deterministic RNG. Match results are recomputed on every phone from a seed, so nothing
 *  downstream may use Math.exp/pow/sin: those differ between browser engines. */
export type Rng = { (): number; int(n: number): number; pick<T>(a: readonly T[]): T; weighted<T>(a: readonly T[], w: (t: T) => number): T };
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  const f = (() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.weighted = (arr, w) => {
    let s = 0;
    const ws = arr.map((x) => { const v = Math.max(0, w(x)); s += v; return v; });
    let r = f() * s;
    for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
    return arr[arr.length - 1];
  };
  return f;
}
export function hash(...parts: (string | number)[]): number {
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
export function shuffle<T>(arr: readonly T[], r: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
