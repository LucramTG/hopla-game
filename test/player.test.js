import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, emptyInput, trickName } from '../js/player.js';
import { BONES } from '../js/body.js';
import { surface, HALL, FINISH } from '../js/world.js';

const DT = 1 / 120;
function sim(secs, drive = () => {}, start = {}) {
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
const timed = (i, p) => { i.jump = true; if (p.mode === 'contact' && p.ct < 0.02) i.jumpAt = p.t; };

test('uden input falder man til ro', () => assert.equal(sim(12).p.mode, 'ground'));
test('hold giver middel hop, timing giver højere', () => {
  const held = sim(14, (i) => { i.jump = true; }).top, best = sim(14, timed).top;
  assert.ok(held > 2.5 && held < 4.5, `hold ${held}`); assert.ok(best > 8 && best < 9.5, `timing ${best}`);
});
test('ét kort tryk giver en hel salto', () => {
  const { ev } = sim(16, (i, p) => { timed(i, p); i.flip = p.vel.y > 11 && p.airT < 0.35 && p.mode === 'air' ? -1 : 0; });
  assert.ok(ev.some((e) => e.n === 'trick' && e.name.startsWith('Backflip')), JSON.stringify(ev.slice(-5)));
});
test('holder man salto hele tiden, crasher man på et tidspunkt og kommer op igen', () => {
  const { ev, p } = sim(40, (i, p, t) => { timed(i, p); i.flip = t < 25 ? 1 : 0; if (p.out) p.heal(); });
  assert.ok(ev.some((e) => e.n === 'crash')); assert.notEqual(p.mode, 'ragdoll');
});
test('kludedukken holder sammen', () => {
  sim(30, (i, p, t) => {
    timed(i, p); if (p.pos.y > 5) i.rag = true;
    if (p.mode === 'ragdoll') for (const [a, b, l, min] of BONES) if (!min) {
      const d = Math.hypot(...[0, 1, 2].map((k) => p.j[a * 3 + k] - p.j[b * 3 + k]));
      assert.ok(Math.abs(d - l) < l * 0.6, `knogle ${a}-${b}: ${d} mod ${l}`);
    }
  });
});
test('tilfældig leg bliver inde i hallen og oven på banen', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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
});
// En simpel løber: frem, hold hop, og skift bane hvis den sidder fast
function race(skill, x) {
  let stuck = 0, z = -9, side = 0, trickAt = 0;
  return sim(200, (i, p, t) => {
    if (p.pos.z >= FINISH) { p.done ??= t; return; }
    if (skill) timed(i, p); else i.jump = true;
    if (p.pos.z > z + 0.3) { z = p.pos.z; stuck = 0; side *= 0.98; } else stuck += DT;
    if (stuck > 5) { side = p.pos.x > 0 ? -1 : 1; stuck = 0; }
    i.mz = 1; i.mx = side * 0.7;
  }, { x, y: 1, z: -4.7 }).p;
}
for (const x of [-6, 0, 6]) for (const skill of [false, true]) test(`banen kan gennemføres fra x=${x}, timing=${skill}`, (c) => {
  const p = race(skill, x); assert.ok(p.done, `nåede kun z=${p.pos.z.toFixed(1)} x=${p.pos.x.toFixed(1)}`);
  c.diagnostic(`tid ${p.done.toFixed(1)} s`); assert.ok(p.done > 18);
});
for (const x of [-7, -4.2, -1.4, 1.4, 4.2, 7]) test(`man sidder aldrig fast ved kun at holde frem og hop, x=${x}`, () => {
  let done = 0; const { p } = sim(90, (i, p, t) => { i.mz = 1; i.jump = true; if (p.pos.z >= FINISH) done ||= t; }, { x, y: 1, z: -4.7 });
  assert.ok(done, `sad fast ved z=${p.pos.z.toFixed(1)}`);
});
test('startbommen holder', () => {
  const p = sim(6, (i, p) => { p.gate = -0.5; i.mz = 1; i.jump = true; }).p; assert.ok(p.pos.z <= -0.5);
});
test('et landet trick giver turbo', () => {
  let turbo = 0; sim(16, (i, p) => { timed(i, p); i.flip = p.vel.y > 11 && p.airT < 0.35 ? 1 : 0; turbo = Math.max(turbo, p.turbo); });
  assert.ok(turbo > 1);
});
test('mavelanding på dug er sikker, giver point og sender en op at stå igen', () => {
  const { p, ev } = sim(12, (i, p, t) => { timed(i, p); i.belly = t > 5 && t < 9 && p.vel.y < 0; });
  const hits = ev.filter((e) => e.n === 'trick' && e.name === 'Belly landing');
  assert.ok(hits.length >= 2, JSON.stringify(ev)); assert.ok(!ev.some((e) => e.n === 'hurt' || e.n === 'crash'));
  assert.ok(Math.abs(Math.sin(p.flip)) < 0.1);
});
test('ryglanding på dug er sikker, giver point og sender en op at stå igen', () => {
  const { p, ev } = sim(12, (i, p, t) => { timed(i, p); i.back = t > 5 && t < 9 && p.vel.y < 0; });
  const hits = ev.filter((e) => e.n === 'trick' && e.name === 'Back landing');
  assert.ok(hits.length >= 2, JSON.stringify(ev)); assert.ok(!ev.some((e) => e.n === 'hurt' || e.n === 'crash'));
  assert.ok(Math.abs(Math.sin(p.flip)) < 0.1);
});
test('kroppen rører dugen ved mavelanding', () => {
  let seen = 0; sim(8, (i, p) => { timed(i, p); i.belly = p.vel.y < 0 && p.mode === 'air'; if (p.mode === 'contact' && p.rest && p.ct < 0.02) { seen++; const y = Math.min(...[1, 22, 25, 34].map((k) => p.j[k])); assert.ok(y > -0.3 && y < 0.45, `y=${y}`); } });
  assert.ok(seen > 0);
});
const drop = (x, y, z, flip) => sim(3, (i, p, t) => { if (t === 0) { p.flip = flip; p.wf = 0; } if (p.mode === 'air') { p.flip = flip; } }, { x, y, z });
test('forkert landing skader, og hårdest på puderne', () => {
  const mat = drop(0, 5, -4.7, Math.PI), pad = drop(0, 5, -0.8, Math.PI), belly = drop(0, 5, -0.8, Math.PI / 2), back = drop(0, 5, -0.8, -Math.PI / 2), foam = drop(-5, 5, 34.5, Math.PI), high = drop(0, 9, -0.8, 0);
  const dmg = (r) => r.ev.find((e) => e.n === 'hurt')?.dmg ?? 0;
  assert.ok(dmg(mat) > 15 && dmg(mat) < 50, `${dmg(mat)}`); assert.ok(dmg(pad) > dmg(mat)); assert.ok(dmg(belly) > 0); assert.ok(dmg(back) > 0); assert.equal(dmg(foam), 0); assert.ok(dmg(high) > 0);
});
test('tre liv, derefter ude, og heal giver dem igen', () => {
  const ev = [], p = new Player((n, d) => ev.push([n, d])); let n = 0;
  while (!p.out && n++ < 50) p.hurt(40);
  assert.equal(n, 9); assert.deepEqual(ev.filter(([k]) => k === 'life').map(([, d]) => d.lives), [2, 1, 0]);
  const i = emptyInput(); for (let k = 0; k < 600; k++) p.step(DT, i); assert.equal(p.mode, 'ragdoll');
  p.bench({ x: 0, y: 0.8, z: FINISH + 4.5 }, FINISH + 1); i.mz = -1; i.jump = true; i.flip = 1;
  for (let k = 0; k < 2400; k++) { p.step(DT, i); assert.ok(p.pos.z >= FINISH + 1 - 0.01); }
  assert.equal(p.score, 0); assert.ok(p.out);
  p.heal(); Object.assign(i, emptyInput()); for (let k = 0; k < 900; k++) p.step(DT, i); assert.equal(p.mode, 'ground'); assert.equal(p.lives, 3);
});
test('hårdt fald, der koster et liv, vælter figuren og giver nyt helbred', () => {
  const ev = [], p = new Player((n, d) => ev.push([n, d])), i = emptyInput(); p.hp = 5; Object.assign(p.pos, { x: 0, y: 9, z: -0.8 });
  while (p.mode === 'air') p.step(DT, i);
  assert.equal(p.mode, 'ragdoll'); assert.equal(p.lives, 2); assert.equal(p.hp, 100);
  p.place({ x: 0, y: 0.6, z: -4.7 }); for (let k = 0; k < 240; k++) p.step(DT, i);
  assert.equal(p.mode, 'ground'); assert.ok(Math.abs(p.pos.z + 4.7) < 0.1); assert.equal(p.lives, 2);
});
test('tricknavne', () => {
  assert.equal(trickName(-2, 0, 2, false, false), 'Double backflip with full twist');
  assert.equal(trickName(0, 0, 0, false, false), '');
});
