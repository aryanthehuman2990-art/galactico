/** Four real recordings, played rarely: the hammer on a sale (with applause for a star), the
 *  referee's whistle, and the crowd on a goal. Everything else in the game stays quiet. */
const VOL = { hammer: 0.95, applause: 0.5, whistle: 0.55, goal: 0.75 }; type Clip = keyof typeof VOL;
let ctx: AudioContext | null = null; const clips: Partial<Record<Clip, AudioBuffer>> = {};
let muted = (() => { try { return localStorage.getItem('galactico.mute') === '1'; } catch { return false; } })();
export const isMuted = () => muted;
export const setMuted = (m: boolean) => { muted = m; try { localStorage.setItem('galactico.mute', m ? '1' : '0'); } catch { /* */ } if (m && ctx) for (const s of live) s.stop(); };
/** Browsers only allow sound after a tap, so this runs on the first one. */
export const unlock = () => {
  try {
    if (!ctx) { ctx = new AudioContext(); const c = ctx; for (const k of Object.keys(VOL) as Clip[]) fetch(`${import.meta.env.BASE_URL}snd/${k}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { clips[k] = b; }).catch(() => { /* play on without it */ }); }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no audio */ }
};
if (typeof addEventListener !== 'undefined') addEventListener('pointerdown', unlock, { passive: true });
const live = new Set<AudioBufferSourceNode>();
/** What has been played, newest last. Read by the browser tests. */
export const played: string[] = [];
function play(k: Clip, at = 0, vol = 1) {
  const b = clips[k]; if (!ctx || muted || !b || ctx.state !== 'running') return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = VOL[k] * vol; s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + at); live.add(s); s.onended = () => live.delete(s); played.push(k); if (played.length > 200) played.shift();
}
export const sfx = {
  sold: (star = false) => { play('hammer', 0.1); if (star) play('applause', 0.35); },
  whistle: (end = false) => { play('whistle'); if (end) { play('whistle', 0.55); play('whistle', 1.1); } },
  goal: () => play('goal'),
};
export const buzz = (p: number | number[]) => { if (!muted) try { navigator.vibrate?.(p); } catch { /* */ } };
