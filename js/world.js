// Løbsbanen går fra z=0 (start) til z=FINISH. Alt er massive søjler uden overhæng,
// så hele verden er et højdefelt, som både spillere og kludedukker slår op i.
// Der er fem baner i den samme hal, se MAPS. Værten trækker en ny for hvert løb.
export const FINISH = 160;
export const HALL = { x0: -9, x1: 9, z0: -9, z1: 170, h: 17 };
export const SLOPE = 1.28, SLOPE_X = 6.5;       // skrå sidetrampoliner fra |x|=6,5 og ud til væggen
const LANES = [6, 0, -6];
const lane = (l, z, len = 5.4, w = 5.4) => ({ x0: LANES[l] - w / 2, x1: LANES[l] + w / 2, z0: z, z1: z + len });
const row = (z, ...ls) => (ls.length ? ls : [0, 1, 2]).map((l) => ({ ...lane(l, z), y: 0 }));
const island = (x, z, y, s = 3.8) => ({ x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, y, mat: true });
const wide = (l, z, len, y, mat = false) => ({ ...lane(l, z, len, 6), y, mat });

const every = (z, len, y, m = true) => [0, 1, 2].map((l) => wide(l, z, len, y, m));        // et trin i hele banens bredde
const pit = (z0, z1, w = 8.9) => ({ x0: -w, x1: w, z0, z1 });
const ENDS = [...row(-7.4), ...row(152.3), ...row(162.3)];         // start og opløb er ens på alle baner

const arena = {
  name: 'Red Arena', pad: '#e8111f', cloth: null, line: '#ffffff', fog: '#101d3f', sky: '#dbe6ff', foam: ['#1f7bff', '#ffc21a', '#ff3b45', '#5fc4ff', '#f4f6ff'],
  mats: [...ENDS,
    ...row(2.3), ...row(8.3), ...row(14.3), ...row(20.3),            // 1: tilløb
    ...row(63.3), ...row(69.3, 0, 2), ...row(75.3, 1), ...row(81.3, 0, 2), // 4: klodser
    ...[0, 1, 2].map((l) => ({ ...lane(l, 110.3, 6.62), y: 0 })),    // 6: dugen går helt hen til muren
    ...row(122.6)],
  blocks: [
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
    island(0, 143.5, 1.4), island(-6, 143.5, 1.2), island(6, 143.5, 1.2)],
  pits: [pit(27, 43.4), pit(88.2, 107.8, 6.4), pit(129.4, 149.6)], slopes: [{ z0: 88, z1: 108 }],
};
// To store trapper med en skaktern af høje og lave trampoliner imellem
const stairs = {
  name: 'Sky Stairs', pad: '#7a35e0', cloth: '#5a3a9c', line: '#ffd24a', fog: '#2a1450', sky: '#e6d8ff', foam: ['#ffd24a', '#ff8a3d', '#fff1c2', '#b98bff'],
  mats: [...ENDS, ...row(2.3), ...row(8.3), ...row(30.5), ...row(36.5), lane(2, 61.3), ...row(81.3), ...row(87.3), ...row(133.3), ...row(139.3), ...row(145.3)].map((m) => ({ ...m, y: 0 })),
  blocks: [
    ...every(15, 5, 1.2), ...every(20, 5, 2.4), ...every(25, 5, 3.6),
    island(-4, 48, 1.2), island(3.5, 48.5, 1.2), island(0, 53, 1.2), island(-5.5, 56, 1.2), island(5.5, 56, 1.2),
    wide(0, 61, 6, 1.2, true), wide(1, 61, 6, 2.4, true), wide(0, 67, 6, 2.4, true), wide(1, 67, 6, 1.2, true), wide(2, 67, 6, 1.2, true), wide(0, 73, 6, 1.2, true), wide(1, 73, 6, 3.4, true), wide(2, 73, 6, 2.4, true),
    island(0, 97, 0), island(-3.5, 101.5, 1.2), island(3.5, 101.5, 1.2), island(0, 106.5, 1.2),
    ...every(112, 5, 1.2), ...every(117, 5, 2.4), ...every(122, 5, 3.6), ...every(127, 5, 1.2)],
  pits: [pit(45, 59), pit(94, 110)], slopes: [],
};
// Næsten kun skum: spring fra ø til ø hele vejen
const sea = {
  name: 'Foam Sea', pad: '#ff7a1a', cloth: '#1f7f96', line: '#ffffff', fog: '#0b4a66', sky: '#d2f6ff', foam: ['#19b5d8', '#0f8fc2', '#5fe0ee', '#e9fdff'],
  mats: [...ENDS, ...row(2.3), ...row(8.3), ...row(73.3)],
  blocks: [
    [-4, 18.5], [4, 18.5], [0, 23.5], [-5, 28], [4.5, 29], [0, 33.5], [5.5, 38], [-3.5, 39], [1, 44], [-6, 48.5], [5, 49], [-1, 54], [4.5, 59], [-5, 59.5], [0, 64], [-5.5, 68.5], [5.5, 68.5],
    [0, 84], [-5, 88.5, 1.2], [5, 88.5, 1.2], [0, 93, 1.4], [-4.5, 98], [4.5, 98.5], [0, 103.5, 1.2], [6, 108], [-6, 108], [1.5, 112.5], [-3.5, 117, 1.2], [5, 117.5, 1.2], [0, 122, 1.4], [-5.5, 127], [5.5, 127], [0, 131.5], [-4, 136.5, 1.2], [4, 136.5, 1.2], [0, 141.5]].map(([x, z, y = 0]) => island(x, z, y)),
  pits: [pit(15, 71.5), pit(80.5, 145)], slopes: [],
};
// Tre lange kløfter, hvor man kan hoppe fra væg til væg
const canyon = {
  name: 'Neon Canyon', pad: '#0fae5c', cloth: '#1d6b4a', line: '#c8ff3d', fog: '#06301f', sky: '#d9ffe6', foam: ['#c8ff3d', '#18d18a', '#0c8a55', '#f0ffd6'],
  mats: [...ENDS, ...row(2.3), ...row(8.3), ...row(48.3), ...row(54.3), ...row(94.3), ...row(100.3), ...row(140.3), ...row(146.3)],
  blocks: [[0, 20], [-2.5, 25], [2.5, 30], [0, 35.5], [-2.5, 41], [2.5, 66], [-2.5, 71], [0, 76.5], [3, 82], [-3, 82], [0, 87.5], [-3, 112, 1.2], [3, 112], [0, 117.5, 1.2], [3, 123, 1.2], [-3, 123], [0, 128.5, 1.2], [0, 134]].map(([x, z, y = 0]) => island(x, z, y, 3.4)),
  pits: [pit(16.2, 45.8, 6.4), pit(62.2, 91.8, 6.4), pit(108.2, 137.8, 6.4)], slopes: [{ z0: 16, z1: 46 }, { z0: 62, z1: 92 }, { z0: 108, z1: 138 }],
};
// Trampoliner overalt og høje klodser i skiftende baner: find den hurtigste vej. '.' er åben, 1-3 er højden, stort M er med dug
const MAZE = ['...', '.2.', 'M.M', '2.2', '.M.', '22.', '..M', 'MMM', '.3.', '2.2', '.M.', '...', '2.2', '.2.', 'M.M', '.22', 'M..', 'MMM', '3.3', '...', '.2.', '2.2', '.M.', '...'];
const maze = {
  name: 'Candy Maze', pad: '#ff4f9a', cloth: '#7a3f8c', line: '#fff0f7', fog: '#4a1540', sky: '#ffe0f0', foam: ['#ff9ccb', '#fff0f7', '#8fe3ff', '#ffe066'],
  mats: [...ENDS, ...row(2.3), ...MAZE.flatMap((r, i) => [...r].flatMap((c, l) => (c === '.' ? row(8.3 + i * 6, l) : [])))],
  blocks: MAZE.flatMap((r, i) => [...r].flatMap((c, l) => (c === '.' ? [] : [{ ...lane(l, 8.3 + i * 6), y: { M: 1.2, 2: 2.2, 3: 2.35 }[c], mat: c === 'M' }]))),
  pits: [], slopes: [],
};
export const MAPS = [arena, stairs, sea, canyon, maze].map((m) => ({ ...m, area: HALL }));
export const FOAM = { y: -0.95, top: -0.45 };

const INSET = 0.5;
export const blockMat = (b) => ({ x0: b.x0 + INSET, x1: b.x1 - INSET, z0: b.z0 + INSET, z1: b.z1 - INSET, y: b.y });

const SQ = Math.hypot(1, SLOPE), UP = [0, 1, 0], POS = [SLOPE / SQ, 1 / SQ, 0], NEG = [-SLOPE / SQ, 1 / SQ, 0];
const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const out = { y: 0, type: 'pad', n: UP };
const set = (y, type, n = UP) => { out.y = y; out.type = type; out.n = n; return out; };

// Den bane, fysikken slår op i. Den hemmelige kirkegård skifter den midlertidigt ud, se secret.js
let race = MAPS[0];
export let map = race;
export function useMap(m = race) { map = m; }
export function setRace(i) { const now = map === race; race = MAPS[i] ?? MAPS[0]; if (now) map = race; }
export const pickMap = (last, r = Math.random()) => { const others = MAPS.map((_, i) => i).filter((i) => i !== last); return others[Math.floor(r * others.length)]; };       // aldrig den samme to gange i træk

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
// Den højeste overflade på nogen af banerne: fantasidyrene skal kunne være der på dem alle
export function highest(x, z) { const was = map; let y = -9; for (const m of MAPS) { map = m; y = Math.max(y, surface(x, z).y); } map = was; return y; }
export const clampX = (x, r) => Math.min(map.area.x1 - r, Math.max(map.area.x0 + r, x));
export const clampZ = (z, r) => Math.min(map.area.z1 - r, Math.max(map.area.z0 + r, z));
export const finishSlot = (i) => ({ x: 7 - (i % 6) * 2.8, y: 0.8, z: FINISH + 4.5 + Math.floor(i / 6) * 1.5 });
export const startSlot = (i) => ({ x: 7 - (i % 6) * 2.8, y: 0.6, z: -4.7 - Math.floor(i / 6) * 1.5 });
