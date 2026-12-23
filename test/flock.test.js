import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, emptyInput } from '../js/player.js';
import { Flock } from '../js/flock.js';
import { surface, HALL } from '../js/world.js';

const DT = 1 / 120;
// Et dyr, der er sat til at holde stille, og en spiller i nærheden
function meet(place, vel, secs = 1, input = {}) {
  const pokes = [], ev = [], f = new Flock((i, v, top) => pokes.push({ i, v, top })), c = f.list[0]; f.list.length = 1; c.rest = 99; c.speed = 0; c.phase = 0; c.y = 5;
  f.update(0, 0); const p = new Player((n, d) => ev.push({ n, ...d })), inp = Object.assign(emptyInput(), input);
  p.place({ x: c.p.x + place[0], y: c.p.y + place[1], z: c.p.z + place[2] }); Object.assign(p.vel, vel); let far = 0;
  const home = { ...c.p };
  for (let t = 0; t < secs; t += DT) { f.update(t, DT); p.step(DT, inp); f.touch(p, inp); far = Math.max(far, Math.hypot(c.off.x, c.off.y, c.off.z)); }
  return { f, c, p, pokes, ev, far, home };
}
test('lander man oven på et dyr, hopper man videre, og dyret synker', () => {
  const { pokes, ev, c, p } = meet([0, 3, 0], { x: 0, y: -4, z: 0 }, 0.6);
  assert.equal(pokes.length, 1); assert.ok(pokes[0].top); assert.ok(ev.some((e) => e.n === 'bounce')); assert.ok(p.vel.y > 0); assert.ok(c.off.y < -0.3);
});
test('landing på hovedet på et dyr gør ikke ondt', () => {
  const f = new Flock(), c = f.list[0]; f.update(0, 0); c.rest = 9; const p = new Player(); p.place({ x: c.p.x, y: c.p.y + 1, z: c.p.z }); p.flip = Math.PI; p.vel.y = -9;
  f.touch(p, emptyInput()); assert.equal(p.mode, 'air'); assert.equal(p.hp, 100); assert.ok(p.vel.y > 0);
});
test('ramt fra siden eller nedefra flyver dyret væk og kommer tilbage', () => {
  const side = meet([0, -0.8, -2.2], { x: 0, y: 3, z: 8 }, 0.5); assert.equal(side.pokes[0].top, false); assert.ok(side.c.off.z > 1, `z ${side.c.off.z}`);
  const under = meet([0, -3.2, 0], { x: 0, y: 9, z: 0 }, 0.5); assert.ok(under.c.off.y > 0.8, `y ${under.c.off.y}`);
  for (let t = 0; t < 12; t += DT) side.f.update(t, DT); assert.ok(Math.hypot(side.c.off.x, side.c.off.y, side.c.off.z) < 0.1);
});
test('hårde og ugyldige skub holder dyrene i hallen', () => {
  const f = new Flock();
  for (const bad of [[99, [1, 1, 1]], [0, [NaN, 0, 0]], [0, 'x'], [0, [1]], ['constructor', [1, 1, 1]]]) assert.equal(f.poke(...bad), false);
  for (let k = 0, t = 0; t < 60; t += 1 / 60, k++) {
    if (k % 30 === 0) f.list.forEach((c, i) => f.poke(i, [(k % 7 - 3) * 1e6, (k % 5 - 2) * 1e6, (k % 3 - 1) * 1e6]));
    f.update(t, 1 / 60);
    for (const { p, r } of f.list) assert.ok(Math.abs(p.x) <= HALL.x1 - r + 1e-6 && p.y <= 13.5 && p.z > HALL.z0 && p.z < HALL.z1 && Number.isFinite(p.y));
  }
});
test('man kan løbe under dyrene uden at støde på dem', () => {
  const f = new Flock(); let low = 99;
  for (let t = 0; t < 120; t += 0.05) { f.update(t, 0); for (const { p, r } of f.list) low = Math.min(low, p.y - r - surface(p.x, p.z).y); }
  assert.ok(low > 1.8, `mindste frihøjde ${low}`);
});

function rider(i = 0) {
  const log = [], f = new Flock(() => {}, (k, on, before) => log.push([k, on, before])), c = f.list[i], p = new Player(), inp = emptyInput(); f.update(0, 0);
  p.place({ x: c.p.x, y: c.p.y + 1, z: c.p.z }); p.vel.y = -5; let t = 0;
  const go = (secs) => { for (const end = t + secs; t < end; t += DT) { f.update(t, DT); p.step(DT, inp); f.touch(p, inp); } };
  go(0.1); return { log, f, c, p, inp, go };
}
test('man stiger op, styrer, flyver op og ned og springer af', () => {
  const { log, c, p, inp, go, f } = rider(); assert.equal(p.mode, 'ride'); assert.deepEqual(log, [[0, true, null]]);
  const z = c.p.z, y = c.p.y; inp.mz = 1; inp.flip = -1; go(1); assert.ok(c.p.z > z + 5); assert.ok(c.p.y > y + 3);
  assert.ok(Math.abs(p.pos.x - c.p.x) < 0.01 && Math.abs(p.pos.z - c.p.z) < 0.01);
  inp.mz = 0; inp.flip = 1; go(5); assert.ok(c.p.y >= surface(c.p.x, c.p.z).y + c.r - 0.01);
  inp.flip = 0; inp.jump = true; inp.jumpAt = p.t; go(0.1); assert.equal(p.mode, 'air'); assert.ok(p.vel.y > 5); assert.equal(c.rider, null); assert.deepEqual(log.at(-1), [0, false, null]);
  go(1); assert.notEqual(p.ride?.c, c);                     // dyret hviler, så man lander ikke straks på det igen
  for (let t = 100; t < 160; t += DT) f.update(t, DT); assert.ok(Math.hypot(c.off.x, c.off.y, c.off.z) < 0.2);
});
test('rytteren holdes i hallen og bag startbommen og bliver smidt af, når dyret er træt', () => {
  const { c, p, inp, go } = rider(3); inp.mz = 1; inp.mx = 1; inp.flip = -1; go(30);
  assert.ok(c.p.x <= HALL.x1 - c.r + 1e-6 && c.p.z <= HALL.z1 && c.p.y <= 12.5); assert.equal(p.mode, 'ride');
  p.gate = -0.5; go(0.1); assert.ok(c.p.z <= -0.5); p.rideMax = 10; go(0.1); assert.equal(p.ride, null);
});
test('en anden kan stjæle dyret, og man slipper det ved flytning og fald', () => {
  const { f, c, p, log } = rider(); assert.equal(f.setRider(0, 4), -1); p.startRagdoll(false); assert.equal(p.mode, 'ragdoll'); assert.equal(c.rider, 4); assert.equal(log.length, 1);
  f.carry(c, { x: 1, y: 8, z: 50 }, 0, 1); assert.ok(Math.abs(c.p.z - 50) < 0.01); f.drop(4); assert.equal(c.rider, null);
  assert.equal(f.setRider('length', 2), undefined); assert.equal(f.setRider(99, 2), undefined);
  const b = rider(16); b.p.place({ x: 0, y: 1, z: 0 }); assert.equal(b.c.rider, null); assert.equal(b.p.mode, 'air');
});
