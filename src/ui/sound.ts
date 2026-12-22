/** All sound is synthesised, so there is nothing to download. */
let ctx: AudioContext | null = null; let muted = (() => { try { return localStorage.getItem('galactico.mute') === '1'; } catch { return false; } })();
export const isMuted = () => muted;
export const setMuted = (m: boolean) => { muted = m; try { localStorage.setItem('galactico.mute', m ? '1' : '0'); } catch { /* */ } };
export const unlock = () => { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* no audio */ } };
function tone(f: number, d: number, o: { type?: OscillatorType; v?: number; at?: number; to?: number } = {}) {
  if (!ctx || muted) return; const t = ctx.currentTime + (o.at ?? 0), g = ctx.createGain(), s = ctx.createOscillator(); s.type = o.type ?? 'triangle'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v ?? 0.16, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(g).connect(ctx.destination); s.start(t); s.stop(t + d + 0.02);
}
function noise(d: number, f: number, v: number, at = 0, attack = 0.02, q = 0.8) {
  if (!ctx || muted) return; const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g).connect(ctx.destination); s.start(t);
}
export const sfx = {
  tap: () => tone(520, 0.05, { v: 0.06 }),
  deal: (o = 80) => { noise(0.28, 2200, 0.12); if (o >= 88) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { at: 0.25 + i * 0.07, v: 0.1 })); else if (o >= 84) [523, 784].forEach((f, i) => tone(f, 0.25, { at: 0.25 + i * 0.08, v: 0.08 })); },
  bid: (n = 0) => { const f = 392 * Math.pow(1.045, Math.min(n, 18)); tone(f, 0.12, { type: 'square', v: 0.07 }); tone(f * 1.5, 0.16, { at: 0.05, v: 0.12 }); },
  tick: (urgent: boolean) => tone(urgent ? 1180 : 820, 0.05, { type: 'square', v: urgent ? 0.07 : 0.035 }),
  sold: () => { noise(0.09, 900, 0.5); tone(150, 0.16, { type: 'sine', v: 0.45, to: 70 }); noise(0.09, 900, 0.5, 0.17); tone(150, 0.2, { type: 'sine', v: 0.45, at: 0.17, to: 60 }); [523, 659, 784].forEach((f, i) => tone(f, 0.3, { at: 0.36 + i * 0.06, v: 0.09 })); },
  unsold: () => { tone(300, 0.18, { v: 0.09, to: 200 }); },
  pass: () => tone(240, 0.08, { v: 0.05 }),
  whistle: (long = false) => { for (const f of [2350, 2480]) { tone(f, long ? 0.7 : 0.28, { type: 'sine', v: 0.06 }); if (long) tone(f, 0.5, { type: 'sine', v: 0.06, at: 0.8 }); } },
  kick: () => { tone(170, 0.05, { type: 'sine', v: 0.09, to: 90 }); },
  goal: () => { noise(2.3, 900, 0.34, 0, 0.12, 0.5); noise(2.0, 1700, 0.13, 0.05, 0.2, 0.5); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, { at: 0.05 + i * 0.09, type: 'sawtooth', v: 0.045 })); },
  ooh: () => noise(0.9, 620, 0.16, 0, 0.18, 0.7),
  fanfare: () => { [392, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 1 : 0.24, { at: [0, 0.16, 0.32, 0.48, 0.64, 0.86][i], type: 'sawtooth', v: 0.07 })); noise(3, 1000, 0.25, 0.5, 0.5, 0.5); },
};
export const buzz = (p: number | number[]) => { if (!muted) try { navigator.vibrate?.(p); } catch { /* */ } };
