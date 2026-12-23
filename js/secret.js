// Den hemmelige kirkegård: banens form og jagten, uden grafik. Man kommer hertil med 50 tricks i træk.
export const FIRE = 3, BLUE_FIRE = 10, SECRET = 50;
export const fireLevel = (streak) => (streak >= BLUE_FIRE ? 2 : streak >= FIRE ? 1 : 0);

export const GRAVE_END = 140, GRAVE_START = { x: 0, y: 0.6, z: -3 };
const area = { x0: -7, x1: 7, z0: -30, z1: 152, h: 30 };
const mat = (x, z, w, len) => ({ x0: x - w / 2, x1: x + w / 2, z0: z, z1: z + len, y: 0 });
const lid = (x, z, y = 0, s = 3.8) => ({ x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, y, mat: true });
const step = (z, len, y, m = false) => ({ x0: -6.9, x1: 6.9, z0: z, z1: z + len, y, mat: m });
export const stone = (x, z) => ({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.2, z1: z + 0.2, y: 1.25, stone: true });
export const GRAVE = {
  area, slopes: [],
  mats: [mat(-3.3, 1.5, 5.8, 8), mat(3.3, 1.5, 5.8, 8), mat(0, 11.5, 11, 8), mat(0, 71, 11, 7), mat(-3.3, 80, 5.8, 7), mat(3.3, 80, 5.8, 7), mat(0, 121, 12, 5), mat(0, 134.5, 12, 4)],
  pits: [{ x0: -6.9, x1: 6.9, z0: 22, z1: 50.5 }, { x0: -6.9, x1: 6.9, z0: 90, z1: 118.5 }],
  blocks: [
    stone(-4, 10.5), stone(0.5, 10.5), stone(4.6, 10.5), stone(-2, 20.4), stone(2.4, 20.4),
    lid(0, 25.5), lid(-3.4, 31), lid(2.6, 35.5), lid(-2, 41), lid(2.6, 46.5), lid(-4.6, 47),        // kistelåg over sumpen
    step(53, 5, 1.2, true), step(58, 5, 2.4, true), step(63, 5, 3.6),                               // gravkammerets trappe
    stone(-3, 78.9), stone(3, 78.9), stone(0, 88), stone(-4.8, 88), stone(4.8, 88),
    lid(-2.6, 93.5), lid(2.6, 98.5, 1.2), lid(-2.4, 103.5, 1.2), lid(2.4, 109, 1.4), lid(-2.4, 114.5, 1.2), // søjler
    step(126, 3.5, 1.2, true), step(129.5, 3.5, 2.4),
  ],
};

// Monsteret starter bag spilleren og løber lige frem. Kommer man langt foran, sætter det farten op.
export class Chase {
  constructor() { this.z = GRAVE_START.z - 13; this.t = 0; this.wait = 2.8; this.result = null; }
  update(dt, z) {
    if (this.result) return this.result;
    this.t += dt; this.gap = z - this.z;
    if (this.t < this.wait) return null;
    const speed = Math.min(5, 2 + (this.t - this.wait) * 0.8) + Math.max(0, this.gap - 11) * 0.45;
    this.z += Math.min(9, speed) * dt; this.gap = z - this.z;
    if (z >= GRAVE_END) this.result = 'won'; else if (this.gap < 1.5) this.result = 'caught';
    return this.result;
  }
}
