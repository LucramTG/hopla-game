import { surface, highest, FINISH, HALL } from './world.js';

// Fantasidyrenes bevægelse og sammenstød, uden grafik. Hvert dyr følger en fast rute efter uret
// og har en forskydning (off), som skub ændrer, og som en fjeder trækker tilbage til ruten.
const NAMES = ['hval', 'kanin', 'bigris', 'kattefisk', 'kyklop'], RADIUS = { hval: 1.15, kanin: 1, bigris: 0.85, kattefisk: 0.92, kyklop: 0.98, drage: 0.75 };
export const LINKS = 16, linkSize = (i) => 1.25 - i * 0.06, linkLag = (i) => 0.12 + i * 0.13;
const BODY = 0.3, PULL = 1.7, DRAG = 1.1, MAX = 22;

export function flight(c, t, out) {
  const a = t * c.speed + c.phase;
  if (c.dragon) { out.x = 6 * Math.sin(a * 5); out.y = 8.2 + 1.3 * Math.sin(a * 7); out.z = FINISH / 2 + 82 * Math.cos(a); }
  else { out.x = c.ax * Math.sin(a); out.y = c.y + 0.8 * Math.sin(a * 2.3); out.z = c.z + c.az * Math.cos(a); }
  return out;
}

// Dragens krop er led på en snor efter hovedet
function trail(c) {
  let to = c.p;
  c.links.forEach((q, i) => {
    const len = i ? 0.72 : 0.95, x = q.x - to.x, y = q.y - to.y, z = q.z - to.z, d = Math.hypot(x, y, z);
    if (d > len) { const k = len / d; q.x = to.x + x * k; q.y = to.y + y * k; q.z = to.z + z * k; }
    to = q;
  });
}
function routes() {
  const list = [];
  for (let i = 0; i < 15; i++) {                            // et dyr for cirka hver 10 meter, skiftevis lavt og højt
    const name = NAMES[i % NAMES.length], r = RADIUS[name];
    const c = { name, r, z: 9 + i * 9.9, y: [3.6, 7, 4.8, 8.4][i % 4], ax: 4.6 + (i % 3) * 0.8, az: 5 + (i % 4) * 0.8, speed: (i % 2 ? -1 : 1) * (0.34 + (i % 5) * 0.05), phase: i * 2.4 };
    // Der skal være plads til at løbe under dyret hele vejen rundt
    for (let a = 0; a < 6.28; a += 0.1) c.y = Math.max(c.y, highest(c.ax * Math.sin(a), c.z + c.az * Math.cos(a)) + r + 2.7);
    c.y = Math.min(c.y, 10.5); list.push(c);
  }
  for (const phase of [0, Math.PI]) list.push({ name: 'drage', r: RADIUS.drage, dragon: true, speed: 0.07, phase });
  return list;
}

// ME er en selv. Andre ryttere kendes på deres pid (0 og op).
export const ME = -1, SEAT = { hval: 1.05, kanin: 1.05, bigris: 0.85, kattefisk: 0.9, kyklop: 1.02, drage: 0.75 };
const REST = 3, TOP = 12.5;

export class Flock {
  // onPoke(i, [x, y, z], top): spilleren har ramt dyr nummer i. onRide(i, on, før): spilleren er steget op eller af
  constructor(onPoke = () => {}, onRide = () => {}) {
    this.onPoke = onPoke; this.onRide = onRide; this.t = 0;
    this.list = routes().map((c) => ({ ...c, p: flight(c, 0, {}), path: {}, off: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, hit: 0, wait: 0, rest: 0, rider: null, grip: 0, yaw: 0, links: c.dragon ? Array.from({ length: LINKS }, (_, i) => flight(c, -linkLag(i), {})) : [] }));
  }
  update(t, dt) {
    this.t = t;
    for (const c of this.list) {
      const { p, off, vel } = c, q = flight(c, t, c.path); c.hit *= Math.exp(-dt * 2.5); c.wait -= dt; c.rest -= dt;
      if (c.rider !== null) { for (const k of ['x', 'y', 'z']) { off[k] = p[k] - q[k]; vel[k] = 0; } trail(c); continue; }
      // Fjederen har en øvre grænse, så et dyr, der er fløjet langt væk, vender hjem i roligt tempo
      const pull = PULL * Math.min(1, 6 / (Math.hypot(off.x, off.y, off.z) || 1));
      for (const k of ['x', 'y', 'z']) { vel[k] = (vel[k] - off[k] * pull * dt) * Math.exp(-DRAG * dt); off[k] += vel[k] * dt; }
      // Dyret preller af på vægge, gulv og loft
      const lo = { x: HALL.x0 + c.r, z: HALL.z0 + c.r }, hi = { x: HALL.x1 - c.r, z: HALL.z1 - c.r, y: 13.5 };
      for (const k of ['x', 'z', 'y']) {
        const at = q[k] + off[k], min = k === 'y' ? surface(p.x, p.z).y + c.r : lo[k], to = Math.min(hi[k], Math.max(min, at));
        if (to !== at) { off[k] = to - q[k]; if ((to > at) !== (vel[k] > 0)) vel[k] *= -0.6; }
        p[k] = to;
      }
      trail(c);
    }
  }
  // Man stiger op. Sidder der en anden, er dyret nu stjålet
  mount(me, i) {
    const c = this.list[i], before = c.rider; c.rider = ME; c.hit = 0.6; c.yaw = me.yaw;
    me.mount({
      c, seat: SEAT[c.name],
      fly: (v, dt) => {
        const { p } = c, put = (k, lo, hi) => { const to = p[k] + v[k] * dt; p[k] = Math.min(hi, Math.max(lo, to)); if (p[k] !== to) v[k] = 0; };
        put('x', HALL.x0 + c.r, HALL.x1 - c.r); put('z', Math.max(HALL.z0 + c.r, me.minZ), Math.min(HALL.z1 - c.r, me.gate)); put('y', -9, TOP);
        const floor = surface(p.x, p.z).y + c.r; if (p.y < floor) { p.y = Math.min(floor, p.y + 16 * dt); v.y = Math.max(0, v.y); }
        c.yaw = me.yaw;
      },
      release: () => this.release(i, ME),
    });
    this.onRide(i, true, before);
  }
  release(i, who) {
    const c = this.list[i]; if (!c || c.rider !== who) return;
    c.rider = null; c.rest = REST; if (who === ME) this.onRide(i, false, null);
  }
  // En anden spiller er steget op. Returnerer den tidligere rytter, eller undefined hvis beskeden er ugyldig
  setRider(i, pid) {
    const c = Number.isInteger(i) && this.list[i]; if (!c) return undefined;
    this.drop(pid); const before = c.rider; c.rider = pid; c.grip = 0; c.hit = 0.6; return before;
  }
  drop(pid) { this.list.forEach((c, i) => { if (c.rider === pid) this.release(i, pid); }); }
  // Et dyr med en anden rytter følger rytterens hofter
  carry(c, hips, yaw, dt) {
    c.grip = Math.min(1, c.grip + dt / 0.4); c.yaw = yaw;
    c.p.x += (hips.x - c.p.x) * c.grip; c.p.y += (hips.y - SEAT[c.name] - c.p.y) * c.grip; c.p.z += (hips.z - c.p.z) * c.grip; trail(c);
  }
  poke(i, v) {
    const c = Number.isInteger(i) && this.list[i]; if (!c || !Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) return false;
    ['x', 'y', 'z'].forEach((k, n) => { c.vel[k] = Math.min(MAX, Math.max(-MAX, c.vel[k] + v[n])); }); c.hit = 1; return true;
  }
  // Kaldes efter hvert fysikskridt for ens egen spiller
  touch(me, inp) {
    const { pos } = me, doll = me.mode === 'ragdoll', v = doll ? me.dollVel() : me.vel;
    const a = pos.y + (doll ? 0.3 : me.low() + BODY), b = Math.max(a, pos.y + (doll ? 0.3 : 1.45));
    this.list.forEach((c, i) => {
      if (me.ride?.c === c || Math.abs(c.p.z - pos.z) > (c.dragon ? 20 : 4)) return;
      if (this.bump(me, inp, c, i, c.p, c.r, v, a, b, doll)) return;
      for (let k = 0; k < c.links.length; k++) if (this.bump(me, inp, c, i, c.links[k], 0.5 * linkSize(k), v, a, b, doll)) return;
    });
  }
  bump(me, inp, c, i, q, r, v, a, b, doll) {
    const y = Math.min(b, Math.max(a, q.y)), dx = me.pos.x - q.x, dy = y - q.y, dz = me.pos.z - q.z, d = Math.hypot(dx, dy, dz), deep = r + BODY - d;
    if (deep <= 0) return false;
    const nx = d > 1e-3 ? dx / d : 0, ny = d > 1e-3 ? dy / d : 1, nz = d > 1e-3 ? dz / d : 0;
    if (me.mode === 'air' && ny > 0.45 && v.y < 0) {       // landet ovenpå: hop videre
      const vin = -v.y, push = [v.x * 0.5, -3 - vin * 0.5, v.z * 0.5];
      if (c.rest <= 0) { me.land('foam', vin); this.mount(me, i); return true; }
      me.pos.y += deep; me.rebound(vin, inp); this.poke(i, push); c.wait = 0.3; this.onPoke(i, push, true); return true;
    }
    if (c.wait > 0) return true;
    // Ramt fra siden eller nedefra: dyret får farten, og spilleren mister lidt
    const vn = Math.min(0, v.x * nx + v.y * ny + v.z * nz), s = Math.max(5, -vn * 1.5), push = [-nx * s, -ny * s + 1, -nz * s];
    if (!doll) { v.x -= nx * vn * 0.6; v.z -= nz * vn * 0.6; if (me.mode === 'air') v.y -= ny * vn * 0.6; }
    this.poke(i, push); c.wait = 0.3; this.onPoke(i, push, false); return true;
  }
}
