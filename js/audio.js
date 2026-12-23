// Al lyd laves i browseren: effekter, publikum og musik. Ingen lydfiler.
let ctx, out, fx, tunes, muted = false, musicOn = true, lively = false, inHall = false, mumble = null, crowd = null, lastCheer = -9;
let onState = () => {};
export const soundRunning = () => ctx?.state === 'running';
export function watchSound(f) { onState = f; }
// Kan kaldes igen og igen: Chrome holder lyden stille, indtil man har klikket eller trykket på en tast
export function initAudio() {
  if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); ctx.addEventListener('statechange', () => onState());
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.55; out.connect(comp);
  fx = ctx.createGain(); fx.connect(out);
  tunes = ctx.createGain(); tunes.gain.value = musicOn ? MUSIC_VOL : 0; tunes.connect(out);
  startMusic();
  makeCrowd().then((c) => { crowd = c; murmur(); }).catch(() => { /* spillet virker også uden publikumslyd */ });
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
export function toggleMute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.55; return muted; }
export function setMusic(on) { musicOn = on; if (tunes) tunes.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.08); }
export function setLively(on) { lively = on; }              // trampolinmusik under løb, ellers elevatormusik
export function setHall(on) { inHall = on; if (mumble) mumble.gain.setTargetAtTime(on ? 0.1 : 0, ctx.currentTime, 0.3); }   // publikumsmumlen kun inde i banen

function tone(type, f0, f1, dur, vol, delay = 0) { if (ctx) note(ctx, fx, type, f0, f1, ctx.currentTime + delay, dur, vol); }
function note(c, dest, type, f0, f1, t, dur, vol) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  bounce: (p, perfect) => { tone('sine', 90 + p * 40, 260 + p * 260, 0.22, 0.35); if (perfect) tone('triangle', 520, 1040, 0.16, 0.16, 0.03); },
  points: (pts, combo = 1, delay = 0) => { if (ctx) pointSound(ctx, fx, ctx.currentTime + delay, pts, combo); },
  crash: () => { tone('sawtooth', 220, 60, 0.35, 0.12); tone('sine', 110, 45, 0.3, 0.35); },
  count: () => tone('square', 440, 440, 0.16, 0.09), go: () => tone('square', 880, 880, 0.5, 0.1),
  finish: () => [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', 523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.35, 0.2, i * 0.11)),
};

// Pointlyd: et dybt "bum", et sug opad, en stigende klokkeløb og glimmer til sidst.
// Flere point giver flere toner, og hver kombo løfter det hele en tone op.
export function pointSound(c, dest, t, pts, combo = 1) {
  const big = Math.min(1, pts / 400), key = [0, 2, 4, 5, 7, 9, 11, 12][Math.min(8, Math.max(1, combo)) - 1], f = (s) => 523.25 * 2 ** ((s + key) / 12);
  note(c, dest, 'sine', 190, 48, t, 0.28, 0.34 + 0.16 * big);
  for (const cents of [-9, 9]) {
    const o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(), len = 0.2 + 0.14 * big;
    o.type = 'sawtooth'; o.detune.value = cents; o.frequency.setValueAtTime(f(-24), t); o.frequency.exponentialRampToValueAtTime(f(0), t + len);
    lp.type = 'lowpass'; lp.Q.value = 7; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(5200, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + len * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
    o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(t + len + 0.15);
  }
  const run = [0, 4, 7, 12, 16, 19, 24].slice(0, 4 + Math.round(3 * big)), gap = 0.052;
  run.forEach((s, i) => {
    const at = t + 0.05 + i * gap, last = i === run.length - 1, dur = last ? 0.75 : 0.26;
    note(c, dest, 'triangle', f(s), f(s), at, dur, 0.2); note(c, dest, 'sine', f(s) * 2.76, f(s) * 2.76, at, dur * 0.45, 0.06);   // klokkeklang
    note(c, dest, 'triangle', f(s), f(s), at + 0.17, dur * 0.8, 0.06);                                                            // ekko
  });
  const end = t + 0.05 + run.length * gap;
  for (const s of [0, 7, 12]) note(c, dest, 'square', f(s), f(s), end, 0.3 + 0.25 * big, 0.03);
  for (let i = 0; i < 5 + 9 * big; i++) { const p = f([24, 28, 31, 36][i % 4]); note(c, dest, 'sine', p, p * 1.01, end + i * 0.04, 0.16, 0.045 * (1 - i / 18)); }
}

/* ---------- Publikum ---------- */
export function cheer(power = 0.6) {
  if (!crowd || ctx.currentTime - lastCheer < 0.45) return;
  lastCheer = ctx.currentTime;
  playCrowd(crowd.cheers[Math.floor(Math.random() * crowd.cheers.length)], 0.5 + 0.9 * Math.min(1, power));
}
export function gasp() { if (crowd) playCrowd(crowd.gasp, 0.6); }
function playCrowd(buffer, vol) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.playbackRate.value = 0.95 + Math.random() * 0.1;
  g.gain.value = vol; s.connect(g).connect(fx); s.start();
}
function murmur() {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = crowd.murmur; s.loop = true; g.gain.value = inHall ? 0.1 : 0; mumble = g; s.connect(g).connect(fx); s.start();
}
const rnd = (a, b) => a + Math.random() * (b - a);
function noise(c, sec) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }

// Et kor af stemmer gennem vokalfiltre, sus fra mængden og klap
export function renderCrowd({ dur, voices, from, to, formants, claps, hiss }) {
  const rate = 32000, c = new OfflineAudioContext(2, rate * dur, rate), master = c.createGain(); master.connect(c.destination);
  const vowel = c.createGain(); vowel.gain.value = 1;
  for (const [f, q, v] of formants) { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; vowel.connect(b).connect(g).connect(master); }
  for (let i = 0; i < voices; i++) {
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), t = rnd(0, 0.22), len = rnd(0.55, 0.95) * (dur - t - 0.1), base = Math.random() < 0.5 ? rnd(0.75, 1.1) : rnd(1.4, 2.1);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(from * base, t); o.frequency.linearRampToValueAtTime(to * base * rnd(0.92, 1.1), t + len * 0.3); o.frequency.linearRampToValueAtTime(to * base * 0.8, t + len);
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = rnd(4.5, 7.5); depth.gain.value = base * rnd(4, 11); lfo.connect(depth).connect(o.frequency); lfo.start(); 
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(0.05, 0.12), t + rnd(0.06, 0.18)); g.gain.setTargetAtTime(0, t + len * 0.5, len * 0.17);
    p.pan.value = rnd(-0.9, 0.9); o.connect(g).connect(p).connect(vowel); o.start(t); o.stop(dur);
  }
  const n = noise(c, dur), s = c.createBufferSource(), sg = c.createGain(), sf = c.createBiquadFilter(); s.buffer = n; sf.type = 'bandpass'; sf.frequency.value = 1500; sf.Q.value = 0.6;
  sg.gain.setValueAtTime(0, 0); sg.gain.linearRampToValueAtTime(hiss, 0.2); sg.gain.setTargetAtTime(0, dur * 0.4, dur * 0.17); s.connect(sf).connect(sg).connect(master); s.start();
  for (let i = 0; i < claps; i++) {
    const t = rnd(0.12, dur - 0.15) ** 1, k = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); k.buffer = n;
    f.type = 'bandpass'; f.frequency.value = rnd(1000, 2400); f.Q.value = 1.4; p.pan.value = rnd(-1, 1);
    const v = rnd(0.1, 0.32) * (1 - t / dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05); k.connect(f).connect(g).connect(p).connect(master); k.start(t, rnd(0, dur - 0.2), 0.06);
  }
  return c.startRendering().then((b) => normalize(b, 0.75));
}
function normalize(b, peak) {
  let m = 0; for (let ch = 0; ch < b.numberOfChannels; ch++) for (const v of b.getChannelData(ch)) m = Math.max(m, Math.abs(v));
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1); }
  return b;
}
const YEAH = { dur: 2.4, voices: 26, from: 210, to: 330, formants: [[750, 5, 1], [1250, 6, 0.7], [2700, 7, 0.35]], claps: 110, hiss: 0.09 };
const OOH = { dur: 1.5, voices: 22, from: 260, to: 170, formants: [[420, 5, 1], [820, 6, 0.6], [2400, 8, 0.12]], claps: 0, hiss: 0.04 };
async function makeCrowd() {
  const [a, b, c, gasp] = await Promise.all([renderCrowd(YEAH), renderCrowd({ ...YEAH, from: 240, to: 390, voices: 30 }), renderCrowd({ ...YEAH, dur: 2.9, claps: 170 }), renderCrowd(OOH)]);
  // Mumlen: blødt sus, der krydsfader i enderne, så løkken ikke klikker
  const len = 5, sr = ctx.sampleRate, m = ctx.createBuffer(1, sr * len, sr), d = m.getChannelData(0), fade = sr * 0.5, raw = new Float32Array(d.length + fade); let lo = 0, hi = 0;
  for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; lo += (w - lo) * 0.09; hi += (lo - hi) * 0.02; raw[i] = (lo - hi) * (0.8 + 0.2 * Math.sin(i / sr * 5)); }
  for (let i = 0; i < d.length; i++) d[i] = i < fade ? raw[i] * Math.sqrt(i / fade) + raw[d.length + i] * Math.sqrt(1 - i / fade) : raw[i];
  return { cheers: [a, b, c], gasp, murmur: normalize(m, 0.6) };
}

/* ---------- Musik: 16 takter hoppende trampolinpop, 132 bpm ---------- */
const MUSIC_VOL = 0.5, ELEVATOR_GAIN = 3.2, RACE_GAIN = 2, S16 = 60 / 132 / 4;
const CHORDS = [0, 9, 5, 7, 0, 9, 5, 7, 5, 7, 4, 9, 5, 7, 0, 7], MINOR = new Set([9, 4]);
// Melodi pr. takt: [sekstendedel, halvtoner over C5]
const LEAD = [
  [[0, 7], [3, 7], [6, 12], [10, 9], [12, 7]], [[0, 4], [3, 4], [6, 9], [10, 7], [12, 4]], [[0, 5], [3, 5], [6, 9], [8, 12], [12, 9]], [[0, 7], [2, 9], [4, 11], [8, 14], [12, 11]],
  [[0, 12], [3, 12], [6, 7], [10, 9], [12, 12]], [[0, 9], [3, 9], [6, 4], [10, 7], [12, 9]], [[0, 5], [3, 9], [6, 12], [10, 9], [12, 5]], [[0, 7], [2, 7], [4, 7], [8, 11], [12, 14]],
  [[0, 17], [4, 16], [8, 14], [12, 12]], [[0, 14], [4, 12], [8, 11], [12, 7]], [[0, 11], [3, 11], [6, 16], [10, 14], [12, 11]], [[0, 12], [4, 9], [8, 12], [12, 16]],
  [[0, 17], [3, 16], [6, 14], [10, 12], [12, 9]], [[0, 11], [3, 12], [6, 14], [10, 11], [12, 7]], [[0, 12], [4, 7], [6, 7], [8, 9], [12, 11]], [[0, 12], [6, 12], [8, 14], [12, 11]],
];
const hz = (semi, oct = 0) => 261.63 * 2 ** (semi / 12 + oct);
let hat;
export function scheduleStep(c, dest, n, t, full) {
  hat ??= noise(c, 0.25);
  const bar = Math.floor(n / 16) % 16, s = n % 16, root = CHORDS[bar], third = MINOR.has(root) ? 3 : 4;
  const hiss = (type, freq, dur, vol) => { const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); b.buffer = hat; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); b.connect(f).connect(g).connect(dest); b.start(t, 0, dur); };
  if (s % 4 === 0) note(c, dest, 'sine', 150, 45, t, 0.2, 0.5);                                   // stortromme
  if (s === 4 || s === 12) { hiss('bandpass', 1700, 0.13, 0.32); }                                 // klap
  if (s % 4 === 2 || (full && s % 2 === 1)) hiss('highpass', 7500, 0.045, s % 4 === 2 ? 0.12 : 0.05);
  if (s % 4 === 0 || s % 4 === 2) { const f = hz(root > 6 ? root - 12 : root, s % 4 ? -1 : -2); note(c, dest, 'triangle', f * 0.8, f, t, 0.17, 0.42); } // hoppende oktavbas
  if (s % 4 === 2) for (const k of [0, third, 7]) note(c, dest, 'square', hz((root + k) % 12), hz((root + k) % 12), t, 0.1, 0.035);
  if (full || bar >= 8) for (const [at, semi] of LEAD[bar]) if (at === s) {                       // melodi med et lille "boing"
    note(c, dest, 'triangle', hz(semi, 1) * 0.86, hz(semi, 1), t, 0.24, 0.2); note(c, dest, 'square', hz(semi) * 0.86, hz(semi), t, 0.2, 0.035);
  }
}

/* ---------- Elevatormusik til lobbyen: langsom bossanova i F ---------- */
const E16 = 60 / 104 / 4;
const E_CHORDS = [[5, 9, 12, 16], [2, 5, 9, 12], [7, 10, 14, 17], [0, 4, 10, 14], [9, 12, 16, 19], [2, 6, 12, 16], [7, 10, 14, 17], [0, 4, 10, 14]];
// [sekstendedel, halvtoner over C5, længde i sekstendedele]
const E_LEAD = [
  [[0, 16, 3], [3, 14, 3], [6, 12, 5], [12, 9, 4]], [[0, 14, 7], [8, 12, 2], [10, 9, 6]], [[0, 10, 3], [3, 14, 3], [6, 17, 5], [12, 14, 4]], [[0, 16, 9], [10, 12, 2], [12, 10, 4]],
  [[0, 12, 3], [3, 16, 3], [6, 19, 6], [12, 16, 4]], [[0, 18, 7], [8, 14, 4], [12, 12, 4]], [[0, 14, 3], [3, 12, 3], [6, 10, 4], [10, 9, 3], [13, 7, 3]], [[0, 4, 3], [3, 7, 3], [6, 10, 4], [10, 9, 6]],
];
export function scheduleElevator(c, dest, n, t) {
  hat ??= noise(c, 0.25);
  const bar = Math.floor(n / 16) % 16, s = n % 16, ch = E_CHORDS[bar % 8], calm = bar >= 8;
  if (bar === 0 && s === 0) for (const [k, d] of [[19, 0], [16, 0.32]]) note(c, dest, 'sine', hz(k, 1), hz(k, 1), t + d, 1.3, 0.09);      // elevatorens "ding dong"
  const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); b.buffer = hat; f.type = 'highpass'; f.frequency.value = 6000;   // shaker
  g.gain.setValueAtTime(0.0005, t); g.gain.linearRampToValueAtTime(s % 4 === 0 ? 0.045 : 0.022, t + 0.02); g.gain.linearRampToValueAtTime(0.0001, t + 0.08); b.connect(f).connect(g).connect(dest); b.start(t, 0, 0.1);
  if ((bar % 2 ? [4, 10] : [0, 6, 12]).includes(s)) note(c, dest, 'triangle', 1750, 1650, t, 0.045, 0.09);                                    // kantslag
  const root = ch[0] > 6 ? ch[0] - 12 : ch[0];
  if (s === 0 || s === 8) note(c, dest, 'triangle', hz(root + (s ? 7 : 0), -2), hz(root + (s ? 7 : 0), -2), t, 0.62, 0.42);                    // bas: grundtone og kvint
  if (s === 6 || s === 14) note(c, dest, 'triangle', hz(root + (s === 6 ? 7 : 0), -2), hz(root + (s === 6 ? 7 : 0), -2), t, 0.24, 0.24);
  if ([0, 3, 6, 10, 12].includes(s)) for (const k of ch) { note(c, dest, 'sine', hz(k), hz(k), t, s === 6 || s === 12 ? 0.55 : 0.32, 0.075); note(c, dest, 'triangle', hz(k), hz(k), t, 0.14, 0.02); } // elpiano
  for (const [at, k, len] of E_LEAD[bar % 8]) if (at === s && !(calm && at % 4 === 3)) {                                                       // vibrafon, roligere anden gang
    const d = len * E16 + 0.45, oct = calm ? 0 : 1; note(c, dest, 'sine', hz(k, oct), hz(k, oct), t, d, 0.17); note(c, dest, 'sine', hz(k, oct + 2), hz(k, oct + 2), t, d * 0.3, 0.025);
  }
}
function startMusic() {
  const bus = [0, 1].map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(tunes); return g; });
  let n = 0, next = ctx.currentTime + 0.1, mode = null;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (mode !== lively) {                                    // skift nummer med en kort overgang
      mode = lively; n = 0; next = ctx.currentTime + 0.12;
      bus[0].gain.setTargetAtTime(mode ? 0 : ELEVATOR_GAIN, ctx.currentTime, 0.06); bus[1].gain.setTargetAtTime(mode ? RACE_GAIN : 0, ctx.currentTime, 0.06);
    }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.35) {
      if (musicOn && !muted) { if (mode) scheduleStep(ctx, bus[1], n, next, true); else scheduleElevator(ctx, bus[0], n, next); }
      n++; next += mode ? S16 : E16;
    }
  }, 90);
}
