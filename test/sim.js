// Fælles hjælpere til testene
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, emptyInput } from '../js/player.js';
import { surface, HALL, MAPS, setRace } from '../js/world.js';

export const DT = 1 / 120;
export function sim(secs, drive = () => {}, start = {}) {
  const ev = [], p = new Player((n, d) => ev.push({ n, ...d })), i = emptyInput();
  Object.assign(p.pos, start);
  let top = 0;
  for (let t = 0; t < secs; t += DT) {
    drive(i, p, t); p.step(DT, i); top = Math.max(top, p.pos.y);
    assert.ok(p.j.every(Number.isFinite), 'led skal være endelige tal');
  }
  return { p, ev, top };
}
// Trykker lige ved landing
export const timed = (i, p) => { i.jump = true; if (p.mode === 'contact' && p.ct < 0.02) i.jumpAt = p.t; };

export const randomPlay = (k) => test(`${MAPS[k].name}: tilfældig leg bliver inde i hallen og oven på banen`, () => {
  setRace(k); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 12; n++) sim(60, (i, p) => {
    timed(i, p);
    if (rnd() < 0.02) { const a = rnd() * 6.28; i.mx = Math.sin(a); i.mz = Math.cos(a); }
    if (rnd() < 0.01) { i.flip = Math.round(rnd() * 2 - 1); i.side = Math.round(rnd() * 2 - 1); i.twist = Math.round(rnd() * 2 - 1); }
    if (rnd() < 0.004) i.belly = !i.belly;
    if (rnd() < 0.004) i.back = !i.back;
    if (p.out) p.heal();
    if (rnd() < 0.0005) i.rag = true;
    assert.ok(p.pos.x >= HALL.x0 && p.pos.x <= HALL.x1 && p.pos.z >= HALL.z0 && p.pos.z <= HALL.z1);
    assert.ok((p.mode === 'ragdoll' || p.pos.y + p.low() > surface(p.pos.x, p.pos.z).y - 1.2) && p.pos.y > -2.2 && p.pos.y < 15.5, `y ${p.pos.y} ${p.mode}`);
  });
  setRace(0);
});
