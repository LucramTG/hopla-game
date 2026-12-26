import { Player, emptyInput, LIVES, HP } from './player.js';
import { Avatar, PALETTE, LOOK_KEYS, cleanLook, cleanOutfit } from './avatar.js';
import { Wallet, ITEMS, ESCAPE, packWear, cleanWear } from './shop.js';
import { VAULT_ROOM, REWARD, inCorner, opens } from './vault.js';
import { thumbnail } from './wear.js';
import { buildScene, DENTS } from './scene.js';
import { surface, startSlot, finishSlot, FINISH, MAPS, map, useMap, setRace, pickMap } from './world.js';
import { Chase, GRAVE, GRAVE_START, SECRET, fireLevel } from './secret.js';
import { Fire, setFireScale } from './fire.js';
import { buildConfetti } from './confetti.js';
import { buildGraveyard } from './graveyard.js';
import { Flock, ME } from './flock.js';
import { Net } from './net.js';
import { N, J } from './body.js';
import { initAudio, toggleMute, setMusic, setTune, setHall, soundRunning, watchSound, cheer, gasp, sfx } from './audio.js';

const $ = (id) => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hopla-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hopla-' + k, JSON.stringify(v)); } catch { /* privat browsing */ } } };
const sec = (ms) => (ms / 1000).toFixed(1), nth = (n) => n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'), num = (n) => Math.round(n).toLocaleString('en-US');
const LETTERS = 'ABCDEFGHJKLMNPRSTUVXYZ', DT = 1 / 120, COUNT_MS = 3600, RIDE = 10;

let look = cleanLook(store.get('look', [0, 0, Math.floor(Math.random() * 6), 0])), name = store.get('name', ''), code = '', playing = false;
await Promise.allSettled(['96px Bungee', '500 16px Rubik', '700 52px Rubik'].map((f) => document.fonts.load(f, 'MÅL!')));
// skew retter uret ind efter værten, så alle ser dyrene samme sted
let skew = 0; const clock = () => (Date.now() + skew) / 1000;
const flock = new Flock((i, v, top) => { sfx.creature(top); net.send({ t: 'poke', i, v: v.map((n) => Math.round(n * 100) / 100) }); }, rode);
const view = buildScene($('view'), flock);
const input = emptyInput(), idle = emptyInput(), remotes = new Map(), track = new Map();
const me = new Player(onPlayer);
const wallet = new Wallet(store), outfit = () => [...look, ...packWear(wallet.wear)];
let avatar = new Avatar(view.scene, '', outfit());

/* ---------- Banerne ---------- */
let course = -1;
function setCourse(i) { if (!Number.isInteger(i) || !MAPS[i] || i === course) return false; course = i; setRace(i); view.setCourse(i); return true; }
setCourse(pickMap(-1));
const bestKey = () => (course ? `best-${course}` : 'best');            // hver bane har sin egen rekord

/* ---------- Løbet ---------- */
const race = { phase: 'lobby', t0: 0, fins: [], outs: [], racers: new Set(), deadline: 0 };
const mine = () => race.fins.find((f) => f.pid === net.pid);

const net = new Net({
  status: (t, s) => { $('status').textContent = t; $('status').dataset.s = s; },
  hello: () => ({ name, look: outfit(), score: me.score }),
  ready(snap) {
    if (Number.isFinite(snap?.clock)) skew = snap.clock - Date.now();
    if (setCourse(snap?.map) && !secret) me.place(startSlot(net.pid));
    if (Array.isArray(snap?.rides)) for (const r of snap.rides) if (Array.isArray(r) && remotes.has(r[1])) otherRode(r[1], r[0], true);
    if (me.ride) net.send({ t: 'ride', i: flock.list.indexOf(me.ride.c), on: true });
    if (snap && snap.phase !== 'lobby') {
      race.fins = Array.isArray(snap.fins) ? snap.fins : [];
      if (snap.phase === 'count' || snap.phase === 'race') begin(Number(snap.wait) || 0, snap.fins, Array.isArray(snap.outs) ? snap.outs : []);
      else race.phase = 'done';
    } else if (race.phase === 'count' || race.phase === 'race') { race.phase = 'lobby'; me.gate = Infinity; revive(); say('The connection changed. Start a new race'); }
    ui();
  },
  snapshot: () => ({ map: course, phase: race.phase, wait: race.t0 - performance.now(), fins: race.fins, outs: race.outs, clock: Date.now() + skew, rides: flock.list.flatMap((c, i) => (c.rider === null ? [] : [[i, c.rider === ME ? net.pid : c.rider]])) }),
  joined(pid, info) {
    info.look = cleanOutfit(info.look);
    remotes.set(pid, { info, buf: [], av: new Avatar(view.scene, info.name, info.look), fire: null, burn: 0, seen: false }); remotes.get(pid).av.group.visible = false;
    if (net.isHost && (race.phase === 'count' || race.phase === 'race')) race.racers.add(pid);
    if (net.online) say(`${info.name} joined`); ui();
  },
  left(pid) { const r = remotes.get(pid); if (!r) return; flock.drop(pid); r.av.dispose(); r.fire?.dispose(); remotes.delete(pid); race.racers.delete(pid); ui(); },
  state(pid, j) { const r = remotes.get(pid); if (!r) return; r.buf.push({ t: performance.now(), j }); if (r.buf.length > 30) r.buf.shift(); },
  msg(pid, m) {
    if (m.t === 'poke') { if (flock.poke(m.i, m.v) && net.isHost) net.relay({ t: 'poke', i: m.i, v: m.v }, pid); return; }
    if (m.t === 'ride') { const who = net.isHost ? pid : m.pid ?? 0; if (remotes.has(who)) otherRode(who, m.i, !!m.on); if (net.isHost) net.relay({ t: 'ride', i: m.i, on: !!m.on, pid }, pid); return; }
    if (m.t === 'wear') { const who = net.isHost ? pid : m.pid ?? 0, r = remotes.get(who), w = cleanWear(m.w); if (r) { r.info.look = [...r.info.look.slice(0, 4), ...w]; r.av.wear(w); } if (net.isHost) net.relay({ t: 'wear', w, pid }, pid); return; }
    if (m.t === 'fire') { const who = net.isHost ? pid : m.pid ?? 0, r = remotes.get(who), n = [0, 1, 2].includes(m.n) ? m.n : 0; if (r) r.burn = n; if (net.isHost) net.relay({ t: 'fire', n, pid }, pid); return; }
    if (net.isHost) {
      if (m.t === 'want') hostStart();
      else if (m.t === 'fin') hostFinish(pid, Number(m.time));
      else if (m.t === 'out') hostOut(pid);
      else if (m.t === 'score') { setScore(pid, m.score); net.relay({ t: 'score', pid, score: Number(m.score) || 0 }, pid); }
    } else if (m.t === 'start') { newCourse(m.map); begin(COUNT_MS); }
    else if (m.t === 'fin') finished(m.f);
    else if (m.t === 'out') wentOut(m.o);
    else if (m.t === 'done') endRace();
    else if (m.t === 'score') setScore(m.pid ?? 0, m.score);
  },
});
function setScore(pid, s) {
  const r = remotes.get(pid); if (!r) return;
  const n = Number(s) || 0; if (n > r.info.score) hurray(Math.abs((r.z ?? 0) - me.pos.z) < 40 ? 0.4 : 0.15);
  r.info.score = n;
}
// Publikum jubler, både i lyd og på tribunen
function hurray(power) { if (!playing || secret) return; cheer(power); view.crowd.cheer(0.45 + power * 0.8); }
function hostStart() {
  if (race.phase === 'count' || race.phase === 'race') return;
  race.racers = new Set([0, ...remotes.keys()]); race.deadline = 0;
  const next = pickMap(course); net.send({ t: 'start', map: next }); newCourse(next); begin(COUNT_MS);
}
function newCourse(i) { setCourse(i); if (!secret) $('pop').replaceChildren(); say(`Map: ${MAPS[course].name}`); }
function hostFinish(pid, time) {
  if (race.phase !== 'race' || race.fins.some((f) => f.pid === pid)) return;
  const now = performance.now() - race.t0; if (!(Math.abs(now - time) < 2500)) time = now;
  const f = { pid, time, place: race.fins.length + 1, name: pid === net.pid ? name : remotes.get(pid)?.info.name ?? 'Jumper', n: Math.max(race.racers.size, remotes.size + 1) };
  if (!race.deadline) race.deadline = performance.now() + 45000;
  net.send({ t: 'fin', f }); finished(f);
}
// Mistet alle tre liv: ude af dette løb, men med igen i det næste
const isOut = (pid) => race.outs.some((o) => o.pid === pid);
function hostOut(pid) {
  if (race.phase !== 'race' || isOut(pid) || race.fins.some((f) => f.pid === pid)) return;
  const o = { pid, name: pid === net.pid ? name : remotes.get(pid)?.info.name ?? 'Jumper' };
  net.send({ t: 'out', o }); wentOut(o);
}
function wentOut(o) { if (!o || isOut(o.pid)) return; race.outs.push(o); if (o.pid !== net.pid) say(`${o.name} is out`); ui(); }
function revive() { if (me.out) me.heal(); health(); }
// Værten afslutter løbet, når alle er i mål, eller 45 s efter den første
setInterval(() => {
  if (!net.isHost || race.phase !== 'race') return;
  const left = [...race.racers].filter((p) => !isOut(p) && !race.fins.some((f) => f.pid === p));
  if (!left.length || (race.deadline && performance.now() > race.deadline)) { net.send({ t: 'done' }); endRace(); }
}, 400);
function begin(wait, fins = [], outs = []) {
  race.phase = 'count'; race.t0 = performance.now() + wait; race.fins = [...fins]; race.outs = [...outs]; race.sent = false; race.beep = 9;
  closeShop(); leaveSecret(); cancelRestart(); me.heal(); health(); me.place(startSlot(net.pid)); me.gate = -0.5; cam.yaw = 0; ui();
}
function finished(f) {
  if (!f || race.fins.some((x) => x.pid === f.pid)) return;
  race.fins.push(f);
  if (f.pid === net.pid) {
    const bonus = f.n > 1 ? [500, 300, 200][f.place - 1] ?? 100 : 0;
    const best = store.get(bestKey(), 0); if (!best || f.time < best) store.set(bestKey(), f.time);
    big(f.n > 1 ? `${nth(f.place)} place` : 'Finished!'); sfx.finish(); hurray(1); confetti.fire(me.pos.x, me.pos.z);
    pop(`${sec(f.time)} seconds${!best || f.time < best ? ', new personal best on this map' : ''}`, bonus);
    earn(wallet.finish(f.place, f.n));
    if (bonus) { addScore(bonus); sfx.points(bonus, 1, 0.65); }
  } else say(`${f.name} finished ${nth(f.place)}`);
  ui();
}
function endRace() { if (race.phase !== 'race') return; race.phase = 'done'; me.gate = Infinity; revive(); ui(); }
// Man er steget op på et dyr eller hoppet af det
const ANIMAL = { hval: 'unicorn whale', kanin: 'jelly bunny', bigris: 'bee pig', kattefisk: 'catfish', kyklop: 'squid monster', drage: 'rainbow dragon' };
function rode(i, on, before) {
  net.send({ t: 'ride', i, on }); if (!on || !playing) return;
  const animal = ANIMAL[flock.list[i].name], owner = remotes.get(before); sfx.creature(true); if (owner) hurray(0.6);
  say(document.body.classList.contains('touch') ? 'Back flip: up. Front flip: down. Jump: hop off' : 'V: up. F: down. Space: jump off');
  say(owner ? `You stole ${owner.info.name}'s ${animal}!` : `You are riding a ${animal}!`);
}
function otherRode(pid, i, on) {
  if (!on) return flock.release(i, pid);
  if (flock.setRider(i, pid) !== ME) return;
  me.startRagdoll(false); say(`${remotes.get(pid)?.info.name ?? 'Someone'} stole your ${ANIMAL[flock.list[i].name]}!`);
}
function addScore(n) { me.score += n; net.send({ t: 'score', score: me.score }); }

function onPlayer(type, d) {
  if (!playing) return;
  if (type === 'bounce') sfx.bounce(d.power, d.perfect);
  else if (type === 'tired') say('Your creature got tired!');
  else if (type === 'crash') { sfx.crash(); if (d.crash && !secret) gasp(); }
  else if (type === 'hurt') { pop(`Ouch! ${d.dmg} damage`); health(); $('hit').classList.remove('on'); void $('hit').offsetWidth; $('hit').classList.add('on'); }
  else if (type === 'life') lostLife(d.lives);
  else if (type === 'trick') { sfx.points(d.pts, d.combo); hurray(Math.min(1, 0.35 + d.pts / 500)); showTrick(d); net.send({ t: 'score', score: me.score }); streak(d.streak); }
}

let restart = 0;
const cancelRestart = () => { clearTimeout(restart); restart = 0; };
function lostLife(lives) {
  health();
  if (secret) return endSecret(false);
  cancelRestart();
  if (lives) {
    big(lives === 1 ? '1 life left' : `${lives} lives left`);
    // Lad faldet ses, og send så spilleren tilbage til start. Uret kører videre.
    if (!mine()) restart = setTimeout(() => { restart = 0; me.place(startSlot(net.pid)); say('Back to the start!'); }, 1300);
    return;
  }
  big('Out!', 2200);
  // Ude af runden: efter faldet venter man ved målstregen på de andre
  restart = setTimeout(() => {
    restart = 0; if (race.phase !== 'race' && race.phase !== 'done') return;
    if (me.out) { me.bench(finishSlot(net.pid), FINISH + 1); say('You are out of this round. Wait here at the finish'); } else me.place(finishSlot(net.pid));
  }, 2200);
  if (race.phase === 'race') { if (net.isHost) hostOut(net.pid); else net.send({ t: 'out' }); }
  else setTimeout(() => { if (me.out && race.phase !== 'race') { revive(); say('You have three new lives'); } }, 2500);
}
function health() {
  $('hearts').textContent = '♥'.repeat(me.lives) + '♡'.repeat(LIVES - me.lives);
  $('life').querySelector('b').style.transform = `scaleX(${me.hp / HP})`; $('life').classList.toggle('low', me.hp <= 35);
  $('life').setAttribute('aria-label', `${me.lives} lives, ${me.hp} percent health`);
}

/* ---------- Butikken ---------- */
const shop = $('shop'), pictures = new Map(); let stocked = '';
// Varebillederne tegnes et ad gangen, så spillet ikke hakker, når butikken åbner
const queue = new Map(); let drawing = 0;
function picture(img, i) {
  if (pictures.has(i)) { img.src = pictures.get(i); return; }
  queue.set(i, [...(queue.get(i) ?? []), img]); drawing ||= setTimeout(draw, 30);
}
async function draw() {
  const i = queue.keys().next().value; if (!i) { drawing = 0; return; }
  try { pictures.set(i, await thumbnail(view.renderer, i, 160)); for (const m of queue.get(i)) m.src = pictures.get(i); } catch { /* varen kan stadig købes uden billede */ }
  queue.delete(i); drawing = setTimeout(draw, 20);
}
function purse() { for (const e of document.querySelectorAll('.coins')) e.textContent = num(wallet.coins); }
function earn(n) { purse(); say(`+${num(n)} coins`); setTimeout(() => sfx.coin(n >= ESCAPE ? 8 : 3), 500); }
function dressed() { const w = packWear(wallet.wear); avatar.wear(w); net.send({ t: 'wear', w }); fillShop(); }
function card(item, label, cls, off, act) {
  const li = el('li', null, wallet.wear[item.slot] === item.id ? 'on' : ''), img = el('img'), b = el('button', label, cls); picture(img, item); img.alt = ''; b.type = 'button'; b.disabled = off; b.dataset.id = item.id; b.setAttribute('aria-label', `${label}: ${item.name}`);
  b.addEventListener('click', act); li.append(img, el('span', item.name), b); return li;
}
const wearCard = (i) => { const on = wallet.wear[i.slot] === i.id; return card(i, on ? 'Take off' : 'Wear', 'wear', false, () => { wallet.put(i.id, !on); dressed(); }); };
function fillShop() {
  const { items } = wallet.stock(Date.now()), owned = wallet.owned, focus = document.activeElement?.dataset?.id, box = document.activeElement?.closest?.('ul')?.id; stocked = items.map((i) => i.id).join(); purse(); $('refresh').hidden = !wallet.vip;
  $('stock').replaceChildren(...items.map((i) => (owned.includes(i.id) ? card(i, 'Owned', '', true, null) : card(i, wallet.coins < i.price ? `Need ${num(i.price)}` : `Buy for ${num(i.price)}`, '', wallet.coins < i.price, () => { if (wallet.buy(i.id, Date.now())) { sfx.coin(2); dressed(); } else fillShop(); }))));
  $('closet').replaceChildren(...(owned.length ? ITEMS.filter((i) => owned.includes(i.id)).map(wearCard) : [el('li', 'Nothing yet. Things you buy show up here.', 'none')]));
  if (focus) (box && $(box).querySelector(`[data-id="${focus}"]:not(:disabled)`) || $('closet').querySelector(`[data-id="${focus}"]`))?.focus();
}
function tickShop() { if (shop.hidden) return; const { items, left } = wallet.stock(Date.now()), s = Math.ceil(left / 1000); $('restock').textContent = `New accessories in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (items.map((i) => i.id).join() !== stocked) fillShop(); }
function openShop() { release(); shop.hidden = false; fillShop(); tickShop(); $('shopClose').focus(); }
function closeShop() { if (vault.open) vault.close(); if (shop.hidden) return; shop.hidden = true; document.activeElement?.blur?.(); }
$('refresh').addEventListener('click', () => { if (wallet.refresh(Date.now())) { sfx.coin(1); fillShop(); } });
// Det hemmelige hjørne. Vinduet åbner én gang, hver gang man går derhen.
const vault = $('vault'); let cornered = false;
function corner() {
  const there = code === VAULT_ROOM && race.phase === 'lobby' && !secret && !me.out && inCorner(me.pos);
  if (there && !cornered && shop.hidden) { if (wallet.vip) say('You already know the secret'); else { release(); $('word').value = ''; $('wordError').textContent = ''; vault.showModal(); } }
  cornered = there;
}
$('vaultForm').addEventListener('submit', async (e) => {
  e.preventDefault(); let ok = false; try { ok = await opens($('word').value); } catch { $('wordError').textContent = 'This browser cannot check the password.'; return; }
  if (!vault.open) return;
  if (!ok) { $('wordError').textContent = 'Wrong password.'; $('word').select(); return; }
  vault.close(); if (wallet.redeem(REWARD)) { earn(REWARD); big('Secret unlocked', 2600); say('Endless shop refreshes'); cheer(1); confetti.fire(me.pos.x, me.pos.z); }
});
$('vaultClose').addEventListener('click', () => vault.close()); vault.addEventListener('close', () => { release(); document.activeElement?.blur?.(); });
setInterval(tickShop, 500); purse();
$('shopOpen').addEventListener('click', openShop); $('shopClose').addEventListener('click', closeShop);
shop.addEventListener('click', (e) => { if (e.target === shop) closeShop(); });
shop.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return closeShop(); if (e.key !== 'Tab') return;
  const all = [...shop.querySelectorAll('button:not(:disabled)')], end = e.shiftKey ? all[0] : all.at(-1); if (document.activeElement === end) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); }
});

/* ---------- Tricks i træk: ild på fødderne og den hemmelige kirkegård ---------- */
let secret = null, grave = null, burn = 0; const fire = new Fire(view.scene), confetti = buildConfetti(view.scene), dark = $('dark');
function streak(n) {
  if (n === SECRET && !secret && !me.out) { startSecret(); return; }
  if (fireLevel(n) === fireLevel(n - 1)) return;
  const blue = fireLevel(n) === 2; sfx.fire(blue); say(blue ? `${n} tricks in a row: BLUE FIRE!` : `${n} tricks in a row: your feet are on fire!`);
}
const tell = (text) => { dark.firstElementChild.textContent = text; dark.classList.add('told'); };
const later = (ms, f) => { const s = secret; setTimeout(() => { if (secret === s) f(); }, ms); };
// Skærmen bliver sort, teksten dukker op, og imens bygges kirkegården. De andre ser en forsvinde fra banen.
function startSecret() {
  closeShop();
  const j = Float32Array.from(me.j); for (let i = 1; i < j.length; i += 3) j[i] -= 60;
  secret = { phase: 'dark', j, z: me.pos.z, lives: me.lives, hp: me.hp, chase: null, beat: 0 };
  cancelRestart(); setTune(3); setHall(false); sfx.doom(); $('pop').replaceChildren(); $('trick').replaceChildren(); $('big').textContent = ''; dark.className = 'on';
  later(900, () => tell('u were not supposed to come this far'));
  later(1700, () => { grave ??= buildGraveyard(view); view.renderer.compileAsync(grave.scene, view.camera); });
  later(4800, () => {
    useMap(GRAVE); me.heal(); health(); me.place(GRAVE_START); me.gate = -1; avatar.move(grave.scene); fire.move(grave.scene); document.body.classList.add('secret');
    secret.phase = 'chase'; secret.chase = new Chase(); cam.yaw = Math.PI; cam.pitch = 0.12; setTune(2); sfx.roar(); dark.className = ''; $('chase').hidden = false;
    later(2300, () => { big('Run!', 1300); });
  });
}
function endSecret(won) {
  if (secret?.phase !== 'chase') return;
  secret.phase = 'end'; setTune(3); if (won) sfx.escape(); else sfx.roar();
  later(won ? 500 : 250, () => { dark.className = 'on'; tell(won ? 'you got away... this time' : 'it got you'); });
  later(2900, () => { leaveSecret(); me.place(startSlot(net.pid)); cam.yaw = 0; cam.pitch = 0.3; say('Back to the start!'); if (won) earn(wallet.earn(ESCAPE)); });
}
// Tilbage til hallen uden at flytte spilleren: bruges også, når et nyt løb begynder, eller man går
function leaveSecret() {
  if (!secret) return;
  const { lives, hp, phase } = secret; secret = null; useMap(); dark.className = ''; $('chase').hidden = true; $('dread').style.opacity = 0; document.body.classList.remove('secret');
  if (phase !== 'dark') { avatar.move(view.scene); fire.move(view.scene); me.lives = lives; me.hp = hp; me.out = false; health(); }
  me.gate = race.phase === 'count' ? -0.5 : Infinity; setHall(playing); ui();
}
function chase(dt) {
  const { chase: c } = secret; if (secret.phase !== 'chase') return;
  if (c.t > 2.3) me.gate = Infinity;
  const r = c.update(dt, me.pos.z), near = Math.min(1, Math.max(0, 1 - (c.gap - 1.5) / 11));
  if (c.t > c.wait && (secret.beat += dt) > 0.42) { secret.beat = 0; sfx.stomp(near); secret.shake = near * 0.16; }
  $('dread').style.opacity = near * 0.9; $('chase').firstElementChild.textContent = `It is ${Math.max(1, Math.round(c.gap))} m behind you`; $('chase').querySelector('b').style.transform = `scaleX(${near})`;
  if (r) endSecret(r === 'won');
}

/* ---------- Visning ---------- */
function pop(text, pts) { const e = el('div', text); if (pts) e.append(el('em', '+' + num(pts))); $('pop').prepend(e); while ($('pop').children.length > 3) $('pop').lastChild.remove(); setTimeout(() => e.remove(), 1750); }
// Tricknavnet slår ind bogstav for bogstav, og flere point giver en vildere farve
let trickT;
function showTrick(d) {
  const box = $('trick'), card = el('div', null, d.pts >= 900 ? 'epic' : d.pts >= 350 ? 'great' : ''), title = el('strong'), len = d.name.length; let i = 0;
  title.setAttribute('aria-label', d.name); title.style.setProperty('--fit', Math.min(1, 17 / len).toFixed(3));
  for (const word of d.name.split(' ')) { const w = el('span', null, 'word'); w.setAttribute('aria-hidden', 'true'); for (const ch of word) { const c = el('b', ch); c.style.animationDelay = `${Math.round(i++ * Math.min(26, 420 / len))}ms`; w.append(c); } title.append(w, ' '); }
  const info = el('p'); info.append(el('em', '+' + num(d.pts))); if (d.combo > 1) info.append(el('i', `Combo x${d.combo}`)); if (d.streak > 1) info.append(el('i', `${d.streak} in a row`)); if (d.clean) info.append(el('i', 'Clean!'));
  card.style.setProperty('--tilt', `${(Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5)}deg`); card.append(title, info); box.replaceChildren(card);
  clearTimeout(trickT); trickT = setTimeout(() => card.remove(), 1900);
}
const say = (t) => { if (playing) pop(t); };
let bigT; function big(t, ms = 1600) { $('big').textContent = t; clearTimeout(bigT); bigT = setTimeout(() => { $('big').textContent = ''; }, ms); }
function ui() {
  const busy = race.phase === 'count' || race.phase === 'race', n = remotes.size + 1;
  if (!secret) setTune(busy ? 1 : 0); document.body.classList.toggle('racing', race.phase !== 'lobby'); $('startBox').hidden = busy; $('start').textContent = race.phase === 'done' ? 'New race' : 'Start race';
  $('startHint').textContent = n > 1 ? `${n} players ready` : 'Send the link to your friends, or race the clock alone';
  if (net.online) { $('status').textContent = n > 1 ? `${n} players on the course` : 'Online, waiting for players'; }
  $('results').hidden = race.phase !== 'done';
  results();
}
function results() {
  if (race.phase === 'done') $('resList').replaceChildren(...[...race.fins, ...race.outs].map((f) => { const li = el('li'); li.append(el('span', f.place ? `${f.place}.` : '–'), el('span', f.name), el('span', f.place ? `${sec(f.time)} s` : 'Out'), el('span', `${num(f.pid === net.pid ? me.score : remotes.get(f.pid)?.info.score ?? 0)} p`)); return li; }));
}
function board() {
  const all = [{ pid: net.pid, name, score: me.score, z: secret ? secret.z : me.pos.z, look, me: true }, ...[...remotes].map(([pid, r]) => ({ pid, name: r.info.name, score: r.info.score, z: r.z ?? -5, look: r.info.look }))];
  const place = (p) => race.fins.find((f) => f.pid === p.pid)?.place ?? (isOut(p.pid) ? 999 : 99);
  if (race.phase === 'lobby') all.sort((a, b) => b.score - a.score); else all.sort((a, b) => place(a) - place(b) || b.z - a.z);
  results();
  $('board').replaceChildren(...all.map((p, i) => { const li = el('li', null, p.me ? 'me' : ''); li.append(el('span', i + 1), el('span', p.name + (race.phase !== 'lobby' && isOut(p.pid) ? ' (out)' : '')), el('span', num(p.score))); return li; }));
  const keep = new Set(all.map((p) => p.pid));
  for (const [k, e] of track) if (!keep.has(k)) { e.remove(); track.delete(k); }
  for (const p of all) {
    let e = track.get(p.pid); if (!e) { e = el('b'); $('track').append(e); track.set(p.pid, e); }
    e.className = p.me ? 'me' : ''; e.style.background = PALETTE.shirt[p.look[2]]; e.style.left = Math.min(100, Math.max(0, p.z / FINISH * 100)) + '%';
  }
}

/* ---------- Styring ---------- */
const keys = new Set(), touch = { x: 0, y: 0, flip: 0, twist: 0, side: 0, tuck: false, star: false, belly: false, back: false, jump: false };
const isTyping = (e) => e.target instanceof HTMLInputElement;
const press = () => { input.jumpAt = me.t; };
addEventListener('keydown', (e) => {
  if (!playing || !shop.hidden || vault.open || isTyping(e) || e.metaKey || e.ctrlKey) return;
  if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') press(); else if (e.code === 'KeyR') input.rag = true;
  else if (e.code === 'KeyM') say(toggleMute() ? 'Sound off' : 'Sound on'); else if (e.code === 'KeyN') music(!musicOn); else if (e.code === 'KeyH') document.body.classList.toggle('nohelp');
});
let musicOn = store.get('music', true) !== false;
function music(on) { musicOn = on; store.set('music', on); setMusic(on); musicLabel(); }
function musicLabel() { for (const b of document.querySelectorAll('.music')) { b.textContent = !musicOn ? 'Music: off' : soundRunning() ? 'Music: on' : 'Click to start the music'; b.classList.toggle('wait', musicOn && !soundRunning()); b.setAttribute('aria-pressed', musicOn && soundRunning()); } }
for (const b of document.querySelectorAll('.music')) {
  let waiting = false; b.addEventListener('pointerdown', () => { waiting = musicOn && !soundRunning(); });
  // Det første klik starter lyden og må ikke samtidig slå musikken fra
  b.addEventListener('click', () => { b.blur(); if (waiting) { waiting = false; initAudio(); } else music(!musicOn); });
}
watchSound(musicLabel); music(musicOn);
// Browsere tillader først lyd efter et klik eller tastetryk
for (const t of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(t, initAudio, { capture: true, passive: true });
initAudio();          // nogle browsere tillader lyd med det samme
addEventListener('keyup', (e) => keys.delete(e.code));
const release = () => { keys.clear(); Object.assign(touch, { x: 0, y: 0, flip: 0, twist: 0, side: 0, tuck: false, star: false, belly: false, back: false, jump: false }); };
addEventListener('blur', release);
const cam = { yaw: 0, pitch: 0.3, y: 2, z: 0, x: 0, dragT: -9 };
function readInput() {
  const k = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0);
  let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + touch.x, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + touch.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  input.mx = s * y - c * x; input.mz = c * y + s * x;
  input.jump = !!k('Space') || touch.jump; input.flip = k('KeyF', 'KeyI') - k('KeyV', 'KeyK') || touch.flip; input.twist = k('KeyB', 'KeyJ') - k('KeyG', 'KeyL') || touch.twist;
  input.side = k('KeyE') - k('KeyQ') || touch.side; input.tuck = !!(k('ShiftLeft') || k('ShiftRight')) || touch.tuck; input.star = !!k('KeyC') || touch.star; input.belly = !!k('KeyX') || touch.belly; input.back = !!k('KeyZ') || touch.back;
}
$('view').addEventListener('pointerdown', (e) => { if (!playing) return; document.activeElement?.blur?.(); cam.id = e.pointerId; cam.px = e.clientX; cam.py = e.clientY; $('view').setPointerCapture(e.pointerId); });
$('view').addEventListener('pointermove', (e) => { if (cam.id !== e.pointerId) return; cam.yaw -= (e.clientX - cam.px) * 0.005; cam.pitch = Math.min(1.1, Math.max(-0.05, cam.pitch + (e.clientY - cam.py) * 0.004)); cam.px = e.clientX; cam.py = e.clientY; cam.dragT = performance.now(); });
for (const t of ['pointerup', 'pointercancel']) $('view').addEventListener(t, (e) => { if (cam.id === e.pointerId) cam.id = null; });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
const stick = $('stick'), knob = stick.firstElementChild;
const stickMove = (e) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.max(1, Math.hypot(x, y)); touch.x = x / l; touch.y = y / l; knob.style.transform = `translate(${touch.x * 40}px,${-touch.y * 40}px)`; };
stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); stickMove(e); });
stick.addEventListener('pointermove', (e) => { if (stick.hasPointerCapture(e.pointerId)) stickMove(e); });
for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, () => { touch.x = touch.y = 0; knob.style.transform = ''; });
for (const b of document.querySelectorAll('#keys button')) {
  const [k, v] = b.dataset.k.split(':');
  const set = (on) => { b.classList.toggle('on', on); if (k === 'rag') { if (on) input.rag = true; } else touch[k] = v ? (on ? +v : 0) : on; if (on && k === 'jump') press(); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => set(false));
}
document.addEventListener('contextmenu', (e) => { if (playing) e.preventDefault(); });

/* ---------- Menu ---------- */
const LABEL = { skin: 'Skin', hair: 'Hair', shirt: 'Shirt', shorts: 'Shorts' };
const COLOR = { skin: ['Light', 'Golden', 'Brown', 'Dark'], hair: ['Black', 'Brown', 'Blond', 'Red'], shirt: ['Red', 'Blue', 'Yellow', 'Green', 'White', 'Pink'], shorts: ['Blue', 'Navy', 'Red', 'White'] };
LOOK_KEYS.forEach((k, i) => {
  const f = el('fieldset'), row = el('div', null, 'sw'); f.append(el('legend', LABEL[k]), row);
  PALETTE[k].forEach((c, n) => {
    const l = el('label'), r = el('input'), s = el('span'); r.type = 'radio'; r.name = k; r.checked = look[i] === n; r.setAttribute('aria-label', COLOR[k][n]); s.style.background = c;
    r.addEventListener('change', () => { look[i] = n; store.set('look', look); avatar.dispose(); avatar = new Avatar(view.scene, '', outfit()); }); l.append(r, s); row.append(l);
  });
  $('looks').append(f);
});
$('name').value = name;
const hash = () => location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
if (hash().length === 5) { $('code').value = hash(); $('create').textContent = `Join course ${hash()}`; $('create').dataset.join = '1'; }
$('form').addEventListener('submit', (e) => {
  e.preventDefault(); if (document.activeElement === $('code')) return $('join').click();
  play($('create').dataset.join ? hash() : Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => LETTERS[n % LETTERS.length]).join(''));
});
$('join').addEventListener('click', () => {
  const c = $('code').value.toUpperCase().trim(); if (!/^[A-Z0-9]{5}$/.test(c)) { $('menuError').textContent = 'The course code is 5 letters or numbers.'; return $('code').focus(); }
  play(c);
});
function play(c) {
  name = $('name').value.trim() || 'Jumper'; store.set('name', name); code = c; history.replaceState(null, '', '#' + c);
  document.activeElement?.blur(); initAudio(); setHall(true); playing = true; document.body.classList.remove('menu'); $('roomCode').textContent = c;
  me.place(startSlot(Math.floor(Math.random() * 6))); me.score = 0; me.heal(); health(); ui(); net.join(c);
}
// Tilbage til startskærmen. De andre spiller videre, og banekoden står klar, hvis man vil ind igen.
function leave() {
  closeShop(); leaveSecret(); playing = false; cancelRestart(); setHall(false); initAudio(); net.leave(); release(); cam.id = null;
  Object.assign(race, { phase: 'lobby', fins: [], outs: [], racers: new Set(), deadline: 0, sent: false });
  me.gate = Infinity; me.score = 0; me.heal(); me.place({ x: 0, y: 1, z: -4.7 }); ui();
  clearTimeout(bigT); $('big').textContent = ''; $('pop').replaceChildren(); $('trick').replaceChildren(); confetti.stop();
  $('code').value = code; code = ''; history.replaceState(null, '', location.pathname + location.search);
  $('create').textContent = 'Create a new course'; delete $('create').dataset.join; $('menuError').textContent = '';
  document.body.classList.add('menu');
}
$('leave').addEventListener('click', leave);
addEventListener('hashchange', () => { if (hash().length === 5 && hash() !== code) location.reload(); });
$('start').addEventListener('click', () => { $('start').blur(); initAudio(); if (net.isHost) hostStart(); else net.send({ t: 'want' }); });
$('share').addEventListener('click', async () => {
  $('share').blur(); let ok = true; try { await navigator.clipboard.writeText(location.href); } catch { ok = false; }
  $('shareText').textContent = ok ? 'Link copied' : 'Copy the address above'; setTimeout(() => { $('shareText').textContent = 'Copy link'; }, 2200);
});

/* ---------- Hovedløkke ---------- */
const tmp = new Float32Array(N * 3), dentList = [];
function remoteUpdate(r, now) {
  const b = r.buf, t = now - 110; if (!b.length) return;
  while (b.length > 2 && b[1].t < t) b.shift();
  const a = b[0], c = b[1] ?? a, k = c.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t))) : 1;
  const jump = Math.abs(a.j[2] - c.j[2]) > 5;
  for (let i = 0; i < tmp.length; i++) tmp[i] = jump ? c.j[i] : a.j[i] + (c.j[i] - a.j[i]) * k;
  r.z = (tmp[J.hipL * 3 + 2] + tmp[J.hipR * 3 + 2]) / 2; r.pos = { x: (tmp[J.hipL * 3] + tmp[J.hipR * 3]) / 2, y: tmp[J.hipL * 3 + 1] - 0.92, z: r.z }; r.yaw = Math.atan2(tmp[J.hipR * 3 + 2] - tmp[J.hipL * 3 + 2], tmp[J.hipL * 3] - tmp[J.hipR * 3]); r.av.update(tmp); r.av.group.visible = true;
}
function dent(j) {
  let lo = 0; for (let i = 1; i < N; i++) if (j[i * 3 + 1] < j[lo * 3 + 1]) lo = i;
  const x = lo >= 11 ? (j[33] + j[36]) / 2 : j[lo * 3], z = lo >= 11 ? (j[35] + j[38]) / 2 : j[lo * 3 + 2], s = surface(x, z), d = s.y - j[lo * 3 + 1] + 0.09;
  if ((s.type === 'mat' || s.type === 'slope') && d > 0 && d < 3 && dentList.length < DENTS) dentList.push([x, s.y, z, Math.min(0.8, d)]);
}
let last = performance.now(), acc = 0, sendT = 0, boardT = 0;
function step(now, dt) {
  if (race.phase === 'count') {
    const left = Math.ceil((race.t0 - now) / 1000);
    if (now >= race.t0) { race.phase = 'race'; me.gate = Infinity; big('Go!', 900); sfx.go(); hurray(0.7); }
    else if (left !== race.beep && left <= 3) { race.beep = left; big(left, 1000); sfx.count(); }
  }
  let inp = input;
  if (playing) readInput();
  else { inp = idle; idle.jump = true; if (me.mode === 'contact') idle.jumpAt = me.t; idle.flip = me.vel.y > 10 && me.airT < 0.3 ? (Math.floor(me.t / 4) % 2 ? 1 : -1) : 0; }
  if (secret && secret.phase !== 'chase') { acc = 0; return; }       // mørkt: alt står stille
  acc = Math.min(acc + dt, 0.1);
  if (secret) chase(dt); else flock.update(clock(), dt);
  me.rideMax = race.phase === 'race' ? RIDE : Infinity;
  while (acc >= DT) { me.step(DT, inp); if (playing && !secret) flock.touch(me, inp); acc -= DT; }
  if (!secret && race.phase === 'race' && !race.sent && !me.out && !restart && me.pos.z >= FINISH) { race.sent = true; const time = now - race.t0; if (net.isHost) hostFinish(net.pid, time); else net.send({ t: 'fin', time }); }
}
function camera(dt, now) {
  const p = me.pos, c = view.camera, k = 1 - Math.exp(-dt * 9), ky = 1 - Math.exp(-dt * 5);
  if (!playing) {
    const wide = innerWidth > 700, a = Math.sin(now / 5000) * 0.35; cam.x = p.x; cam.z = p.z; cam.y = p.y + 1;
    c.position.set(p.x + Math.sin(a) * 6.5 + (wide ? 1.8 : 0), 2.6 + p.y * 0.4, p.z + Math.cos(a) * 7); c.position.z = Math.max(p.z + 3, c.position.z);
    c.lookAt(p.x + (wide ? -2.2 : 0) + 0, p.y * 0.75 + (wide ? 1 : -2.4), p.z); return;
  }
  const run = secret?.chase, HALL = map.area;
  if (run && run.t < 3.4) { const k = Math.min(1, Math.max(0, (run.t - 1.9) / 1.1)); cam.yaw = Math.PI * (1 - k * k * (3 - 2 * k)); cam.pitch = 0.12 + 0.18 * k; }     // først ser man monsteret rejse sig
  else if (cam.id == null && now - cam.dragT > 1500 && (input.mx || input.mz)) { const y = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)); cam.yaw = y * Math.exp(-dt * 1.6); cam.pitch += (0.3 - cam.pitch) * (1 - Math.exp(-dt * 1.6)); }
  if (Math.abs(p.z - cam.z) > 12) cam.z = p.z, cam.x = p.x, cam.y = p.y + 1.2;
  cam.x += (p.x * 0.85 - cam.x) * k; cam.z += (p.z - cam.z) * k; cam.y += (p.y + 1.2 - cam.y) * ky;
  let dist = 7.4 + Math.min(3, Math.max(0, p.y) * 0.25); if (run && run.t > 3) dist = Math.max(3.4, Math.min(dist, run.gap - 4.5));
  const h = Math.cos(cam.pitch) * dist;
  const cx = Math.min(HALL.x1 - 0.5, Math.max(HALL.x0 + 0.5, cam.x - Math.sin(cam.yaw) * h)), cz = Math.min(HALL.z1 - 0.5, Math.max(HALL.z0 + 0.5, cam.z - Math.cos(cam.yaw) * h));
  cam.floor = (cam.floor ?? 0) + (surface(cx, cz).y + 0.7 - (cam.floor ?? 0)) * ky;
  c.position.set(cx, Math.min(14, Math.max(cam.floor, cam.y + 0.4 + Math.sin(cam.pitch) * dist)), cz);
  const aside = run ? 2.4 * Math.max(0, Math.min(1, (2.9 - run.t) / 1)) : 0; c.position.x += aside;      // et skridt til siden, så man ser monsteret bag figuren
  if (secret?.shake > 0.002) { c.position.y += Math.sin(now * 0.09) * secret.shake; secret.shake *= Math.exp(-dt * 7); }
  c.lookAt(cam.x + Math.sin(cam.yaw) * 1.5, cam.y, cam.z + Math.cos(cam.yaw) * 1.5);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  step(now, dt); avatar.update(me.j); dentList.length = 0; dent(me.j);
  const lit = playing ? fireLevel(me.streak) : 0; fire.update(me.j, lit, dt); if (lit !== burn) { burn = lit; net.send({ t: 'fire', n: lit }); }
  for (const r of remotes.values()) { remoteUpdate(r, now); if (r.burn || r.fire) (r.fire ??= new Fire(view.scene)).update(r.av.j, r.burn, dt); if (r.av.group.visible) dent(r.av.j); }
  for (const c of flock.list) { const r = c.rider !== null && c.rider !== ME && remotes.get(c.rider); if (r?.pos) flock.carry(c, { x: r.pos.x, y: r.pos.y + 0.92, z: r.pos.z }, r.yaw, dt); }
  confetti.update(dt); view.crowd.update(now / 1000, dt); view.setDents(dentList); view.barrier.visible = me.gate < 9; view.sign.visible = playing;       // på startskærmen ville skiltet dække for figuren
  camera(dt, now); view.creatures.update(flock.t, view.camera); setFireScale(view.renderer.domElement.height);
  if (playing) {
    if (now - sendT > 48) { sendT = now; net.sendState(secret ? secret.j : me.j); }
    if (now - boardT > 200) { boardT = now; board(); corner(); }
    const f = mine(); $('race').hidden = race.phase === 'lobby';
    $('clock').textContent = sec(f ? f.time : race.phase === 'race' ? now - race.t0 : 0);
    const tired = me.ride && me.rideMax < 99, bar = tired ? 1 - me.ride.t / me.rideMax : me.turbo / 4;
    $('turbo').classList.toggle('on', bar > 0); $('turbo').querySelector('span').textContent = tired ? 'Ride' : 'Turbo'; $('turbo').querySelector('b').style.transform = `scaleX(${Math.min(1, Math.max(0, bar))})`;
  }
  if (secret?.chase) { grave.update(now / 1000, me.pos.z, secret.chase); view.render(me.pos.z, grave.scene); } else view.render(me.pos.z);
}
requestAnimationFrame(frame);
setTimeout(async () => { try { await view.warm([confetti.mesh, fire.points]); for (const i of wallet.stock(Date.now()).items) picture(new Image(), i); } catch { /* spillet virker også uden forberedelse */ } }, 400);
if (location.hostname === 'localhost') window.__hopla = { me, net, race, remotes, input, step, frame, cam, view, keys, flock, streak, confetti, showTrick, wallet, avatar: () => avatar, endSecret, setCourse, get course() { return course; }, get secret() { return secret; }, get grave() { return grave; } };
