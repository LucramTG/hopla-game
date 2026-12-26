// Butikken: varer, lager og mønter, uden grafik. Rækkefølgen i ITEMS sendes over nettet, så tilføj kun nye varer til sidst.
export const SLOTS = ['hat', 'face', 'back'];
export const ITEMS = [
  ['party', 'hat', 'Party Hat', 60], ['glasses', 'face', 'Round Glasses', 70], ['backpack', 'back', 'Backpack', 100], ['bunny', 'hat', 'Bunny Ears', 150],
  ['tophat', 'hat', 'Top Hat', 200], ['shades', 'face', 'Sunglasses', 120], ['cape', 'back', 'Hero Cape', 250], ['viking', 'hat', 'Viking Helmet', 300],
  ['crown', 'hat', 'Golden Crown', 600], ['laser', 'face', 'Glowing Eyes', 500], ['angel', 'back', 'Angel Wings', 500], ['wizard', 'hat', 'Wizard Hat', 350],
  ['cap', 'hat', 'Cap', 80], ['clown', 'face', 'Clown Nose', 50], ['balloon', 'back', 'Balloon', 160], ['cowboy', 'hat', 'Cowboy Hat', 180],
  ['propeller', 'hat', 'Propeller Cap', 220], ['tash', 'face', 'Moustache', 90], ['dragon', 'back', 'Dragon Wings', 700], ['horns', 'hat', 'Devil Horns', 250],
  ['halo', 'hat', 'Halo', 450], ['ninja', 'face', 'Ninja Mask', 140], ['jetpack', 'back', 'Jetpack', 800], ['antlers', 'hat', 'Monster Antlers', 900],
].map(([id, slot, name, price]) => ({ id, slot, name, price }));
export const itemOf = (id) => ITEMS.find((i) => i.id === id);

// Nye varer hvert 10. minut, ens for alle. Lige og ulige lagre trækkes fra hver sin halvdel, så alt altid er nyt.
export const RESTOCK = 10 * 60 * 1000, SIZE = 6;
// turn er antallet af ekstra opdateringer; et ulige spring skifter halvdel, så de også giver helt nye varer
export function stock(now, turn = 0) {
  const n = Math.floor(now / RESTOCK) + turn * 100003, half = ITEMS.length / 2, deck = ITEMS.slice(n % 2 ? half : 0, n % 2 ? half * 2 : half);
  let seed = n | 0; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = deck.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [deck[i], deck[k]] = [deck[k], deck[i]]; }
  return { items: deck.slice(0, SIZE).sort((a, b) => a.price - b.price), left: RESTOCK - (now % RESTOCK) };
}

// Præmier. Hver sejr over andre gør de næste sejre 10 mønter mere værd, op til 200 ekstra.
export const ESCAPE = 500;
export function prize(place, players, wins) {
  if (players < 2) return 40;
  return place === 1 ? 100 + 20 * (players - 2) + Math.min(200, 10 * wins) : place === 2 ? 60 : place === 3 ? 45 : 30;
}

// Tegnebogen læses og gemmes hver gang, så flere faner ikke overskriver hinanden
export class Wallet {
  constructor(store) { this.store = store; }
  get coins() { const n = Math.floor(Number(this.store.get('coins', 0))); return n > 0 ? n : 0; }
  get wins() { return Math.max(0, Math.floor(Number(this.store.get('wins', 0))) || 0); }
  get owned() { const o = this.store.get('owned', []); return Array.isArray(o) ? o.filter(itemOf) : []; }
  get wear() { const w = this.store.get('wear', {}), mine = this.owned; return Object.fromEntries(SLOTS.map((s) => [s, itemOf(w?.[s])?.slot === s && mine.includes(w[s]) ? w[s] : null])); }
  get vip() { return this.store.get('vip', false) === true; }
  // Med kodeordet kan man skifte varerne ud, så tit man vil. Næste almindelige lager nulstiller det.
  turn(now) { const r = this.store.get('turn', null); return this.vip && r?.at === Math.floor(now / RESTOCK) && Number.isInteger(r.n) && r.n > 0 ? r.n : 0; }
  stock(now) { return stock(now, this.turn(now)); }
  refresh(now) { if (!this.vip) return false; this.store.set('turn', { at: Math.floor(now / RESTOCK), n: this.turn(now) + 1 }); return true; }
  redeem(n) { if (this.vip) return false; this.store.set('vip', true); this.earn(n); return true; }
  earn(n) { this.store.set('coins', this.coins + n); return n; }
  finish(place, players) { const n = prize(place, players, this.wins); if (players > 1 && place === 1) this.store.set('wins', this.wins + 1); return this.earn(n); }
  buy(id, now) {
    const item = itemOf(id); if (!item || this.owned.includes(id) || this.coins < item.price || !this.stock(now).items.includes(item)) return false;
    this.store.set('coins', this.coins - item.price); this.store.set('owned', [...this.owned, id]); this.put(id, true); return true;
  }
  put(id, on) { const item = itemOf(id); if (item && this.owned.includes(id)) this.store.set('wear', { ...this.wear, [item.slot]: on ? id : null }); }
}
// Tøjet sendes som tre tal efter udseendet: 0 = intet, ellers varens nummer plus 1
export const packWear = (w) => SLOTS.map((s) => ITEMS.findIndex((i) => i.id === w[s]) + 1);
export const cleanWear = (a) => SLOTS.map((s, i) => (Number.isInteger(a?.[i]) && ITEMS[a[i] - 1]?.slot === s ? a[i] : 0));
