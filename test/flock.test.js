import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, emptyInput } from '../js/player.js';
import { Flock } from '../js/flock.js';
import { surface, HALL } from '../js/world.js';

const DT = 1 / 120;
// Et dyr, der er sat til at holde stille, og en spiller i nærheden
function meet(place, vel, secs = 1, input = {}) {
  const pokes = [], ev = [], f = new Flock((i, v, top) => pokes.push({ i, v, top })), c = f.list[0]; f.list.length = 1; c.speed = 0; c.phase = 0; c.y = 5;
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
  const f = new Flock(), c = f.list[0]; f.update(0, 0); const p = new Player(); p.place({ x: c.p.x, y: c.p.y + 1, z: c.p.z }); p.flip = Math.PI; p.vel.y = -9;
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
