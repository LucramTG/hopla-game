let ctx, out, muted = false;
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ctx.destination);
}
export function toggleMute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.5; return muted; }
function tone(type, f0, f1, dur, vol, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  bounce: (p, perfect) => { tone('sine', 90 + p * 40, 260 + p * 260, 0.22, 0.35); if (perfect) tone('triangle', 520, 1040, 0.16, 0.16, 0.03); },
  trick: (c) => [0, 4, 7, 12].slice(0, 2 + Math.min(2, c)).forEach((s, i) => tone('triangle', 523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.2, 0.18, i * 0.07)),
  crash: () => { tone('sawtooth', 220, 60, 0.35, 0.12); tone('sine', 110, 45, 0.3, 0.35); },
  count: () => tone('square', 440, 440, 0.16, 0.09), go: () => tone('square', 880, 880, 0.5, 0.1),
  finish: () => [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', 523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.35, 0.2, i * 0.11)),
};
