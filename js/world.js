// Løbsbanen går fra z=0 (start) til z=FINISH. Alt er massive søjler uden overhæng,
// så hele verden er et højdefelt, som både spillere og kludedukker slår op i.
export const FINISH = 160;
export const HALL = { x0: -9, x1: 9, z0: -9, z1: 170, h: 17 };
export const SLOPE = 1.28, SLOPE_X = 6.5;       // skrå sidetrampoliner fra |x|=6,5 og ud til væggen
const LANES = [6, 0, -6];
const lane = (l, z, len = 5.4, w = 5.4) => ({ x0: LANES[l] - w / 2, x1: LANES[l] + w / 2, z0: z, z1: z + len });
const row = (z, ...ls) => (ls.length ? ls : [0, 1, 2]).map((l) => ({ ...lane(l, z), y: 0 }));
const island = (x, z, y, s = 3.8) => ({ x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, y, mat: true });
const wide = (l, z, len, y, mat = false) => ({ ...lane(l, z, len, 6), y, mat });

export const MATS = [
  ...row(-7.4),
  ...row(2.3), ...row(8.3), ...row(14.3), ...row(20.3),            // 1: tilløb
  ...row(63.3), ...row(69.3, 0, 2), ...row(75.3, 1), ...row(81.3, 0, 2), // 4: klodser
  ...[0, 1, 2].map((l) => ({ ...lane(l, 110.3, 6.62), y: 0 })), // dugen går helt hen til muren
                                                  // 6: muren
  ...row(122.6),
  ...row(152.3), ...row(162.3),                                    // 8: opløb
];
export const BLOCKS = [
  // 2: øer i skumgraven
  island(-5.5, 30, 0, 4), island(1.5, 30.5, 0, 4), island(5.8, 35.5, 0, 4),
  island(-1, 36, 0, 4), island(-6, 40, 0, 4), island(3, 40.5, 0, 4),
  // 3: trappen
  ...[0, 1, 2].flatMap((l) => [wide(l, 45, 6, 1.2, true), wide(l, 51, 6, 2.4, true), wide(l, 57, 6, 3.6)]),
  // 4: klodser
  { ...lane(1, 69.3), y: 2.2 }, { ...lane(0, 75.3), y: 2.2 }, { ...lane(2, 75.3), y: 2.2 }, { ...lane(1, 81.3), y: 1.2, mat: true },
  // 5: kløften
  island(0, 92, 0, 3.4), island(-3, 97.5, 0, 3.4), island(3, 97.5, 0, 3.4), island(0, 103.5, 0, 3.4),
  // 6: muren, med en trappe i højre bane som den langsomme vej
  wide(0, 117, 5, 3.6), wide(1, 117, 5, 3.6), wide(2, 117, 2, 1.2), wide(2, 119, 3, 2.4),
  // 7: søjlerne
  island(-5.5, 132.5, 1.2), island(0, 132.5, 1.2), island(5.5, 132.5, 1.2),
  island(-3.5, 138, 1.4), island(3.5, 138, 1.4),
  island(0, 143.5, 1.4), island(-6, 143.5, 1.2), island(6, 143.5, 1.2),
];
export const PITS = [
  { x0: -8.9, x1: 8.9, z0: 27, z1: 43.4 },
  { x0: -6.4, x1: 6.4, z0: 88.2, z1: 107.8 },
  { x0: -8.9, x1: 8.9, z0: 129.4, z1: 149.6 },
];
export const SLOPES = [{ z0: 88, z1: 108 }];
export const FOAM = { y: -0.95, top: -0.45 };

const INSET = 0.5;
export const blockMat = (b) => ({ x0: b.x0 + INSET, x1: b.x1 - INSET, z0: b.z0 + INSET, z1: b.z1 - INSET, y: b.y });

const SQ = Math.hypot(1, SLOPE), UP = [0, 1, 0], POS = [SLOPE / SQ, 1 / SQ, 0], NEG = [-SLOPE / SQ, 1 / SQ, 0];
const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const out = { y: 0, type: 'pad', n: UP };
const set = (y, type, n = UP) => { out.y = y; out.type = type; out.n = n; return out; };

// Den bane, fysikken slår op i. Den hemmelige kirkegård skifter den ud, se secret.js
const RACE = { area: HALL, mats: MATS, blocks: BLOCKS, pits: PITS, slopes: SLOPES };
export let map = RACE;
export function useMap(m = RACE) { map = m; }

// Genbruger ét resultatobjekt: læs værdierne før næste kald.
export function surface(x, z) {
  if (Math.abs(x) > SLOPE_X) for (const s of map.slopes) {
    if (z > s.z0 && z < s.z1) return set((Math.abs(x) - SLOPE_X) * SLOPE, 'slope', x > 0 ? NEG : POS);
  }
  for (const b of map.blocks) if (inside(b, x, z)) return set(b.y, b.mat && inside(blockMat(b), x, z) ? 'mat' : 'pad');
  for (const p of map.pits) if (inside(p, x, z)) return set(FOAM.y, 'foam');
  for (const m of map.mats) if (inside(m, x, z)) return set(0, 'mat');
  return set(0, 'pad');
}
export const clampX = (x, r) => Math.min(map.area.x1 - r, Math.max(map.area.x0 + r, x));
export const clampZ = (z, r) => Math.min(map.area.z1 - r, Math.max(map.area.z0 + r, z));
export const finishSlot = (i) => ({ x: 7 - (i % 6) * 2.8, y: 0.8, z: FINISH + 4.5 + Math.floor(i / 6) * 1.5 });
export const startSlot = (i) => ({ x: 7 - (i % 6) * 2.8, y: 0.6, z: -4.7 - Math.floor(i / 6) * 1.5 });
