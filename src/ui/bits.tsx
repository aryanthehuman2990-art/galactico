import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { flagOf } from '../core/data';
import { kitOf, type Kit } from '../core/kits';
import { sfx, unlock } from './sound';

export const eur = (n: number) => `€${n}M`;
const BODY = 'M22 6 L6 15 L12 30 L19 27 V58 H45 V27 L52 30 L58 15 L42 6 C39 12 36 14 32 14 C28 14 25 12 22 6 Z';
let uidn = 0;
export function KitFill({ k, id }: { k: Kit; id: string }) {
  const { a, b, p } = k;
  return <g clipPath={`url(#${id})`}><rect width="64" height="64" fill={a} />
    {p === 'stripes' && [8, 20, 32, 44, 56].map((x) => <rect key={x} x={x - 3} width="6" height="64" fill={b} />)}
    {p === 'pin' && [10, 17, 24, 31, 38, 45, 52].map((x) => <rect key={x} x={x} width="1.8" height="64" fill={b} />)}
    {p === 'hoops' && [12, 26, 40, 54].map((y) => <rect key={y} y={y} width="64" height="7" fill={b} />)}
    {p === 'halves' && <rect x="32" width="32" height="64" fill={b} />}
    {p === 'sash' && <path d="M8 4 L22 4 L60 58 L46 58 Z" fill={b} />}
    {p === 'band' && <rect y="26" width="64" height="12" fill={b} />}
    {p === 'checks' && Array.from({ length: 64 }, (_, i) => ((i % 8) + Math.floor(i / 8)) % 2 ? <rect key={i} x={(i % 8) * 8} y={Math.floor(i / 8) * 8} width="8" height="8" fill={b} /> : null)}
  </g>;
}
/** A manager is always shown as their shirt. */
export function Shirt({ kit, size = 40, num, dim }: { kit: number; size?: number; num?: string | number; dim?: boolean }) {
  const [id] = useState(() => `sh${uidn++}`); const k = kitOf(kit);
  return <svg className={`shirt${dim ? ' dim' : ''}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id={id}><path d={BODY} /></clipPath></defs><path d={BODY} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={size < 36 ? 6 : 4} strokeLinejoin="round" /><KitFill k={k} id={id} />
    {num !== undefined && <text x="32" y="46" textAnchor="middle" className="shirt-num" fill={k.n} stroke={k.p === 'plain' ? 'none' : k.a} strokeWidth="5" paintOrder="stroke">{num}</text>}</svg>;
}
export function Flag({ nat, w = 22 }: { nat: string; w?: number }) { const src = flagOf(nat); return src ? <img className="flag" src={src} width={w} height={Math.round(w * 0.68)} alt={nat} title={nat} loading="lazy" /> : null; }

type B = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'sun' | 'pink' | 'mint' | 'line' | 'soft'; big?: boolean };
export function Btn({ tone = 'sun', big, className = '', onClick, ...p }: B) { return <button type="button" {...p} className={`btn ${tone}${big ? ' big' : ''} ${className}`} onClick={(e) => { unlock(); sfx.tap(); onClick?.(e); }} />; }
export function Seg<T extends string | number>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{options.map((o) => <button type="button" key={String(o.v)} role="radio" aria-checked={o.v === value} disabled={disabled} className={o.v === value ? 'on' : ''} onClick={() => { unlock(); sfx.tap(); onChange(o.v); }}>{o.l}</button>)}</div>;
}
/** Runs on every animation frame while mounted. */
export function useFrame(f: () => void) { const r = useRef(f); r.current = f; useEffect(() => { let id = 0; const g = () => { r.current(); id = requestAnimationFrame(g); }; id = requestAnimationFrame(g); return () => cancelAnimationFrame(id); }, []); }
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null); useEffect(() => { d.current?.showModal(); }, []);
  return <dialog ref={d} className="sheet" onClose={onClose} onClick={(e) => { if (e.target === d.current) d.current?.close(); }}><div className="sheet-in"><header><h2>{title}</h2><button type="button" className="x" aria-label="Close" onClick={() => d.current?.close()}><svg viewBox="0 0 24 24" width="22"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button></header>{children}</div></dialog>;
}
const COL = ['#ff2e63', '#ffcf1f', '#1fd18a', '#00b3ff', '#ffffff', '#9a5bff'];
export function Confetti({ n = 130, colors = COL }: { n?: number; colors?: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = ref.current!, g = c.getContext('2d')!; const dpr = Math.min(2, devicePixelRatio); const W = (c.width = c.clientWidth * dpr), H = (c.height = c.clientHeight * dpr);
    const P = Array.from({ length: n }, () => ({ x: W * (0.5 + (Math.random() - 0.5) * 0.3), y: H * 0.42, vx: (Math.random() - 0.5) * W * 0.022, vy: -Math.random() * H * 0.022 - H * 0.006, r: Math.random() * 6, s: (5 + Math.random() * 7) * dpr, c: colors[Math.floor(Math.random() * colors.length)] })); let id = 0, k = 0;
    const f = () => { g.clearRect(0, 0, W, H); for (const p of P) { p.vy += H * 0.00042; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += 0.16; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, (p.s / 2) * (0.3 + Math.abs(Math.sin(p.r)))); g.restore(); } if (k++ < 260) id = requestAnimationFrame(f); else g.clearRect(0, 0, W, H); }; f(); return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
