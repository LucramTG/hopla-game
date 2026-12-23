import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, emptyInput } from '../js/player.js';
import { useMap, map, surface, HALL } from '../js/world.js';
import { GRAVE, GRAVE_START, GRAVE_END, Chase, fireLevel, SECRET } from '../js/secret.js';

const DT = 1 / 120;
const timed = (i, p) => { i.jump = true; if (p.mode === 'contact' && p.ct < 0.02) i.jumpAt = p.t; };
// En løber, der sigter efter næste kistelåg og hopper hele tiden
function run(drive, chase = new Chase(), secs = 120) {
  useMap(GRAVE);
  try {
    const p = new Player(), i = emptyInput(); p.place(GRAVE_START); let t = 0, min = 99;
    for (; t < secs && !chase.result; t += DT) { p.gate = t < 2.8 ? -1 : Infinity; drive(i, p, t); p.step(DT, i); chase.update(DT, p.pos.z); if (t > 3) min = Math.min(min, chase.gap); }
    return { p, t, min, result: chase.result };
  } finally { useMap(); }
}
const lids = GRAVE.blocks.filter((b) => b.mat);
const runner = (skill) => (i, p) => {
  if (skill) timed(i, p); else i.jump = true;
  const b = lids.find((q) => q.z1 - 0.8 > p.pos.z && q.z0 - p.pos.z < 7), stone = GRAVE.blocks.find((q) => q.stone && q.z0 > p.pos.z && q.z0 - p.pos.z < 2 && Math.abs((q.x0 + q.x1) / 2 - p.pos.x) < 1);
  const x = stone ? stone.x1 + 0.8 : b && b.x1 - b.x0 < 5 ? (b.x0 + b.x1) / 2 : 0;
  i.mz = 1; i.mx = Math.max(-1, Math.min(1, (x - p.pos.x) * 0.8));
};
for (const skill of [false, true]) test(`man kan slippe væk fra monsteret, timing=${skill}`, (c) => {
  const r = run(runner(skill)); c.diagnostic(`${r.result} efter ${r.t.toFixed(1)} s, z=${r.p.pos.z.toFixed(1)}, tættest ${r.min.toFixed(1)} m`); assert.equal(r.result, 'won');
});
test('står man stille, bliver man fanget', (c) => { const r = run(() => {}); c.diagnostic(`${r.t.toFixed(1)} s`); assert.equal(r.result, 'caught'); });
test('kun frem og hop kan altid gennemføre banen, hvis der ikke er noget monster', () => {
  for (const x of [-6, -3, 0, 3, 6]) {
    const r = run((i, p, t) => { if (!t) p.pos.x = x; i.mz = 1; i.jump = true; if (p.pos.z >= GRAVE_END) p.done = true; }, { result: null, gap: 99, update() {} }, 90);
    assert.ok(r.p.done, `x=${x}: sad fast ved z=${r.p.pos.z.toFixed(1)}`);
  }
});
test('banen skifter til kirkegård og tilbage igen', () => {
  assert.equal(map.area, HALL); useMap(GRAVE); assert.equal(surface(0, 30).type, 'foam'); useMap(); assert.equal(map.area, HALL);
});
test('tricks i træk tælles, også det samme trick, og et styrt nulstiller', () => {
  const p = new Player(); const land = () => { p.mode = 'air'; p.flip = Math.PI * 2; p.land('mat', 5); };
  for (let n = 1; n <= SECRET; n++) { const before = p.score; land(); assert.equal(p.streak, n); assert.ok(p.score > before, 'et trick giver point'); }
  assert.deepEqual([2, 3, 9, 10, 50].map(fireLevel), [0, 1, 1, 2, 2]);
  p.startRagdoll(true); assert.equal(p.streak, 0);
  land(); p.place(GRAVE_START); assert.equal(p.streak, 0);
});
