import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SLOTS, stock, RESTOCK, SIZE, prize, ESCAPE, Wallet, packWear, cleanWear } from '../js/shop.js';

const wallet = (d = {}) => new Wallet({ get: (k, x) => (k in d ? structuredClone(d[k]) : x), set: (k, v) => { d[k] = v; } });
test('lageret er ens inden for perioden, helt nyt næste gang, og alle varer dukker op', () => {
  const seen = new Set();
  for (let n = 2960000; n < 2960100; n++) {
    const a = stock(n * RESTOCK), b = stock(n * RESTOCK + RESTOCK - 1), next = stock((n + 1) * RESTOCK);
    assert.deepEqual(a.items, b.items); assert.equal(new Set(a.items).size, SIZE); assert.equal(b.left, 1); assert.equal(a.left, RESTOCK);
    assert.ok(!next.items.some((i) => a.items.includes(i))); a.items.forEach((i) => seen.add(i));
  }
  assert.equal(seen.size, ITEMS.length);
});
test('flere sejre giver flere mønter, og monsteret giver mest', () => {
  assert.ok(prize(1, 2, 5) > prize(1, 2, 0)); assert.ok(prize(1, 4, 0) > prize(1, 2, 0)); assert.ok(prize(1, 2, 0) > prize(2, 2, 0)); assert.ok(prize(1, 1, 0) > 0);
  assert.ok(ESCAPE >= prize(1, 12, 99)); const w = wallet(); w.finish(1, 1); assert.equal(w.wins, 0); w.finish(1, 2); assert.equal(w.wins, 1); assert.equal(w.coins, 140);
});
test('man kan kun købe det, der er på lager, som man har råd til og ikke ejer', () => {
  const now = 2960000 * RESTOCK, item = stock(now).items[0], other = ITEMS.find((i) => !stock(now).items.includes(i)), w = wallet({ coins: 5000 });
  assert.equal(w.buy(other.id, now), false); assert.equal(w.buy('findes-ikke', now), false);
  assert.equal(w.buy(item.id, now), true); assert.equal(w.coins, 5000 - item.price); assert.equal(w.wear[item.slot], item.id);
  assert.equal(w.buy(item.id, now), false); assert.equal(w.coins, 5000 - item.price);
  w.put(item.id, false); assert.equal(w.wear[item.slot], null);
  assert.equal(wallet({ coins: item.price - 1 }).buy(item.id, now), false);
});
import { readFileSync } from 'node:fs';
test('alle varer har et udseende', () => { const src = readFileSync(new URL('../js/wear.js', import.meta.url), 'utf8'); for (const i of ITEMS) assert.match(src, new RegExp(`^  ${i.id}\\(g\\)`, 'm'), i.id); });
test('ødelagte gemte data og netværksdata bliver renset', () => {
  const w = wallet({ coins: 'x', owned: 7, wear: { hat: 'crown' } }); assert.equal(w.coins, 0); assert.deepEqual(w.owned, []); assert.equal(w.wear.hat, null);
  for (const i of ITEMS) { const p = packWear({ [i.slot]: i.id }); assert.deepEqual(cleanWear(p), p); assert.equal(p[SLOTS.indexOf(i.slot)] > 0, true); }
  assert.deepEqual(cleanWear([2, 'a', 999]), [0, 0, 0]); assert.deepEqual(cleanWear(null), [0, 0, 0]);
});
