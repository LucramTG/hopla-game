// Musik og effekter laves i browseren. Publikum er rigtige optagelser fra sounds/.
let ctx, out, fx, tunes, muted = false, musicOn = true, tune = 0, inHall = false, mumble = null, crowd = null, lastCheer = -9;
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
  loadCrowd().then((c) => { crowd = c; murmur(); }).catch(() => { /* spillet virker også uden publikumslyd */ });
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
export function toggleMute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.55; return muted; }
export function setMusic(on) { musicOn = on; if (tunes) tunes.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.08); }
export function setTune(n) { tune = n; }                    // 0: elevatormusik, 1: actionmusik under løb, 2: jagten på kirkegården, 3: stilhed
export function setHall(on) { inHall = on; if (mumble) mumble.gain.setTargetAtTime(on ? MURMUR : 0, ctx.currentTime, 0.3); }   // publikumsmumlen kun inde i banen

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
  creature: (top) => { tone('triangle', top ? 420 : 760, top ? 980 : 430, 0.24, 0.2); tone('sine', top ? 640 : 1150, top ? 1480 : 620, 0.2, 0.1, 0.05); },
  fire: (blue) => { hush(blue ? 900 : 500, blue ? 5200 : 2600, 0.55, 0.3); tone('sawtooth', blue ? 220 : 130, blue ? 880 : 390, 0.4, 0.07); if (blue) tone('sine', 660, 1980, 0.5, 0.1, 0.08); },
  // Mørket: et slag, en dyb brummen, skæve stemmer der glider opad, og et vejrtræk til sidst
  doom: () => {
    tone('sine', 95, 24, 2.6, 0.9); tone('square', 60, 30, 0.5, 0.12); hush(4000, 90, 1.1, 0.4);
    for (const [f, d] of [[55, 0.3], [58.3, 0.3], [82.4, 0.5]]) tone('sawtooth', f, f * 0.94, 3.4, 0.09, d);
    for (const f of [311, 330, 466, 494]) tone('sine', f, f * 1.5, 2.4, 0.045, 1);
    [0.9, 1.35, 1.95, 2.4, 3].forEach((d) => { tone('sine', 72, 34, 0.24, 0.6, d); tone('sine', 62, 30, 0.22, 0.42, d + 0.17); });
    hush(200, 6500, 1.2, 0.35, 2.9);
  },
  roar: () => { for (const [f, d] of [[150, 0], [141, 0.02], [97, 0.05], [203, 0.08]]) tone('sawtooth', f, f * 0.36, 1.3, 0.15, d); hush(1500, 160, 1.3, 0.55); tone('sine', 70, 28, 1.4, 0.5); },
  stomp: (near) => { tone('sine', 70, 26, 0.26, 0.2 + near * 0.7); hush(300, 80, 0.16, 0.06 + near * 0.2); },
  escape: () => [0, 3, 7, 12, 19].forEach((s, i) => tone('triangle', 262 * 2 ** (s / 12), 262 * 2 ** (s / 12), 0.9, 0.16, i * 0.13)),
  coin: (n = 3) => { for (let i = 0; i < n; i++) { tone('square', 988, 988, 0.07, 0.05, i * 0.1); tone('square', 1319, 1319, 0.26, 0.05, i * 0.1 + 0.06); } },
  count: () => tone('square', 440, 440, 0.16, 0.09), go: () => tone('square', 880, 880, 0.5, 0.1),
  finish: () => [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', 523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.35, 0.2, i * 0.11)),
};

// Et sus af støj, der glider fra én klang til en anden
function hush(f0, f1, dur, vol, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  b.buffer = wind ??= noise(ctx, 1.5); b.loop = true; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); b.connect(f).connect(g).connect(fx); b.start(t); b.stop(t + dur + 0.02);
}
let wind;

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

/* ---------- Publikum: rigtige optagelser, se sounds/CREDITS.md ---------- */
const CLIPS = ['roar', 'rise', 'chant', 'gasp', 'applause', 'hurray', 'murmur'], MURMUR = 0.4;
async function loadCrowd() {
  const got = await Promise.allSettled(CLIPS.map(async (n) => {
    const r = await fetch(new URL(`../sounds/${n}.m4a`, import.meta.url)); if (!r.ok) throw new Error(`${n}: ${r.status}`);
    return [n, await ctx.decodeAudioData(await r.arrayBuffer())];
  }));
  return Object.fromEntries(got.filter((g) => g.status === 'fulfilled').map((g) => g.value));
}
let turn = 0, voices = [];
export function cheer(power = 0.6) {
  if (!crowd || ctx.currentTime - lastCheer < 0.45) return;
  lastCheer = ctx.currentTime; const p = Math.min(1, power);
  fadeOld();
  play(['roar', 'rise'][turn++ % 2], 0.45 + 0.55 * p, -0.25);
  if (p > 0.3) play('applause', 0.25 + 0.35 * p, 0.45, 0.12);
  if (p > 0.55) play('hurray', 0.25 * p, -0.5, 0.05);
  if (p > 0.95) play('chant', 0.7, 0.1, 1.1);
}
export function gasp() { fadeOld(); play('gasp', 0.75, 0); }
// Det forrige brøl tones ned, så mange tricks i træk ikke bliver til støj
function fadeOld() { for (const g of voices) g.gain.setTargetAtTime(0, ctx.currentTime + 0.1, 0.35); voices = []; }
function play(name, vol, pan, delay = 0) {
  const b = crowd?.[name]; if (!b) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = vol; s.connect(g);
  if (ctx.createStereoPanner) { const q = ctx.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(fx); } else g.connect(fx);
  s.start(ctx.currentTime + delay); voices.push(g);
}
function murmur() {
  if (!crowd.murmur) return;
  const s = ctx.createBufferSource(); mumble = ctx.createGain(); s.buffer = crowd.murmur; s.loop = true; mumble.gain.value = inHall ? MURMUR : 0; s.connect(mumble).connect(fx); s.start();
}
function noise(c, sec) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }

/* ---------- Musik: 16 takter actionrock i a-mol, 160 bpm ---------- */
const MUSIC_VOL = 0.5, ELEVATOR_GAIN = 3.2, RACE_GAIN = 1.2, S16 = 60 / 160 / 4;
const CHORDS = [9, 5, 0, 7, 9, 5, 2, 4, 5, 7, 9, 9, 5, 7, 4, 4], MINOR = new Set([9, 2]);
// Melodi pr. takt: [sekstendedel, halvtoner over C5, længde i sekstendedele]
const LEAD = [
  [[0, 9, 3], [3, 9, 3], [6, 12, 2], [8, 16, 4], [12, 14, 2], [14, 12, 2]], [[0, 12, 3], [3, 9, 3], [6, 5, 2], [8, 9, 6], [14, 11, 2]],
  [[0, 12, 3], [3, 12, 3], [6, 14, 2], [8, 16, 4], [12, 19, 4]], [[0, 14, 6], [6, 11, 2], [8, 14, 4], [12, 11, 2], [14, 7, 2]],
  [[0, 9, 3], [3, 9, 3], [6, 12, 2], [8, 16, 4], [12, 17, 2], [14, 16, 2]], [[0, 17, 3], [3, 16, 3], [6, 12, 2], [8, 9, 6], [14, 12, 2]],
  [[0, 14, 3], [3, 14, 3], [6, 17, 2], [8, 21, 4], [12, 17, 4]], [[0, 16, 3], [3, 16, 3], [6, 20, 2], [8, 23, 8]],
  [[0, 21, 6], [6, 17, 2], [8, 12, 8]], [[0, 23, 6], [6, 19, 2], [8, 14, 8]], [[0, 24, 6], [6, 21, 2], [8, 16, 4], [12, 21, 4]], [[0, 19, 3], [3, 16, 3], [6, 12, 2], [8, 9, 8]],
  [[0, 21, 3], [3, 21, 3], [6, 17, 2], [8, 21, 4], [12, 24, 4]], [[0, 23, 3], [3, 23, 3], [6, 19, 2], [8, 23, 4], [12, 26, 4]], [[0, 28, 6], [6, 26, 2], [8, 23, 8]], [[0, 20, 2], [2, 23, 2], [4, 20, 2], [6, 16, 2], [8, 20, 8]],
];
const hz = (semi, oct = 0) => 261.63 * 2 ** (semi / 12 + oct);
let hat;
export function scheduleStep(c, dest, n, t) {
  hat ??= noise(c, 0.25);
  const bar = Math.floor(n / 16) % 16, s = n % 16, root = CHORDS[bar], third = MINOR.has(root) ? 3 : 4, low = root > 6 ? root - 12 : root, fill = bar % 8 === 7 && s >= 8;
  const hiss = (type, freq, dur, vol) => { const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); b.buffer = hat; b.loop = true; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); b.connect(f).connect(g).connect(dest); b.start(t); b.stop(t + dur); };
  // Rå savtakker gennem et filter, der lukker sig: bruges til bas, guitar og melodi
  const saw = (freqs, dur, vol, bright) => {
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.automationRate = 'k-rate'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(bright * 0.3, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + dur); f.connect(g).connect(dest);
    for (const p of freqs) for (const cents of [-8, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = p; o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + dur + 0.02); }
  };
  if (s % 4 === 0 || s === 10 || (bar % 2 && s === 7)) note(c, dest, 'sine', 185, 46, t, 0.17, 0.6);                    // stortromme med ekstra spark
  if (s === 4 || s === 12 || fill) { const v = fill ? 0.35 + (s - 8) * 0.07 : 1; hiss('bandpass', 2100, 0.16, 0.5 * v); note(c, dest, 'triangle', 260, 150, t, 0.1, 0.3 * v); }   // lilletromme og hvirvel
  if (s === 0 && bar % 8 === 0) hiss('highpass', 4200, 1.3, 0.2);                                       // bækken ved hver ny del
  hiss('highpass', 8000, s % 4 === 2 ? 0.09 : 0.035, s % 4 === 2 ? 0.13 : 0.06);                                       // hihat
  if (s % 4 !== 1) saw([hz(low, s === 14 ? -1 : -2)], S16 * 0.95, s % 4 ? 0.2 : 0.26, s % 4 ? 900 : 1500);             // galopperende bas
  if ([0, 3, 6, 10].includes(s)) saw([hz(low, -1), hz(low + 7, -1), hz(low, 0)], s === 10 ? 0.4 : 0.16, 0.055, 2600);  // kvintakkorder
  if (bar >= 8) { const p = hz(root + [0, third, 7, 12][s % 4], 1); note(c, dest, 'square', p, p, t, 0.08, 0.022); }   // hurtige brudte akkorder i anden del
  for (const [at, semi, len] of LEAD[bar]) if (at === s) {                                                             // melodi med ekko
    const d = len * S16, p = hz(semi, 0); saw([p, p * 2], d, 0.06, 4800);
    note(c, dest, 'triangle', p * 2, p * 2, t + S16 * 3, d, 0.045);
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
/* ---------- Kirkegården: hektisk jagtmusik i c-mol med skæve strygere og en klokke ---------- */
const C16 = 60 / 152 / 4, CHASE_GAIN = 1.5, CREEP = [0, 0, 1, 0, 0, 3, 1, -1], STAB = [[12, 13, 18], [11, 12, 17], [15, 16, 21], [12, 18, 23]];
export function scheduleChase(c, dest, n, t) {
  hat ??= noise(c, 0.25);
  const bar = Math.floor(n / 16) % 8, s = n % 16;
  if (s % 2 === 0) { const f = hz(CREEP[s / 2] + (bar % 4 === 3 ? 1 : 0), -2); note(c, dest, 'sawtooth', f, f, t, 0.15, 0.17); note(c, dest, 'triangle', f, f, t, 0.17, 0.3); }   // krybende bas
  if ([0, 3, 8, 11].includes(s)) note(c, dest, 'sine', s % 8 ? 95 : 120, 38, t, 0.24, s % 8 ? 0.45 : 0.62);                          // hjerteslag
  if (s === 4 || s === 12 || (bar % 4 === 3 && s > 9)) { note(c, dest, 'triangle', 190, 70, t, 0.16, 0.4); const b = c.createBufferSource(), g = c.createGain(); b.buffer = hat; g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12); b.connect(g).connect(dest); b.start(t, 0, 0.12); }
  if (bar >= 2 && (s === 0 || s === 6 || (bar % 2 && s === 10))) for (const k of STAB[bar % 4]) note(c, dest, 'sawtooth', hz(k), hz(k) * 0.985, t, 0.13, 0.05);     // strygere, der skærer
  if (bar >= 4) { const f = hz(24 + (s % 2) + (bar % 2) * 3); note(c, dest, 'triangle', f, f, t, 0.09, 0.05); }                       // sitrende halvtoner
  if (s === 0 && bar % 2 === 0) for (const [m, v] of [[1, 0.16], [2.76, 0.07], [5.4, 0.03]]) note(c, dest, 'sine', hz(0) * m, hz(0) * m * 0.998, t, 2.4, v);        // kirkeklokke
}
function startMusic() {
  const bus = [0, 1, 2].map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(tunes); return g; });
  let n = 0, next = ctx.currentTime + 0.1, mode = null; const LEVEL = [ELEVATOR_GAIN, RACE_GAIN, CHASE_GAIN], STEP = [E16, S16, C16, E16];
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (mode !== tune) {                                    // skift nummer med en kort overgang
      mode = tune; n = 0; next = ctx.currentTime + 0.12;
      bus.forEach((b, i) => b.gain.setTargetAtTime(i === mode ? LEVEL[i] : 0, ctx.currentTime, 0.06));
    }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.35) {
      if (musicOn && !muted) { if (mode === 0) scheduleElevator(ctx, bus[0], n, next); else if (mode === 1) scheduleStep(ctx, bus[1], n, next); else if (mode === 2) scheduleChase(ctx, bus[2], n, next); }
      n++; next += STEP[mode];
    }
  }, 90);
}
