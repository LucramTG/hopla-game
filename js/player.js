import { surface, clampX, clampZ } from './world.js';
import { POSES, BONES, J, N, CENTER, joints, toWorld } from './body.js';

export const G = 16, VMAX = 17, LIVES = 3, HP = 100;
const TAU = Math.PI * 2, R = 0.28, CONTACT = 0.3, STEP_UP = 0.3;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

export const emptyInput = () => ({ mx: 0, mz: 0, jump: false, jumpAt: -9, flip: 0, twist: 0, side: 0, tuck: false, star: false, belly: false, back: false, rag: false });

export class Player {
  // on(navn, data): 'bounce' | 'hurt' | 'life' | 'trick' | 'crash' | 'wall' | 'foam'
  constructor(on = () => {}) {
    this.on = on;
    this.pos = { x: 0, y: 1, z: -4.7 }; this.vel = { x: 0, y: 0, z: 0 };
    this.mode = 'air'; this.yaw = 0; this.t = 0; this.phase = 0; this.run = 0;
    this.pose = [...POSES.stand]; this.grounded = 0; this.combo = this.streak = 0; this.score = 0; this.best = 0;
    this.last = ''; this.groundT = 0; this.blend = 0; this.takeoff = 0; this.jumpUsed = -9;
    this.ride = null; this.rideMax = Infinity;   // rideMax: sekunder, før et dyr bliver træt
    this.turbo = 0; this.gate = Infinity;        // gate: startbommens z, Infinity = åben
    this.j = new Float32Array(N * 3); this.from = new Float32Array(N * 3); this.prev = new Float32Array(N * 3);
    this.heal(); this.resetSpin(); this.build(0);
  }
  heal() { this.lives = LIVES; this.hp = HP; this.out = this.benched = false; this.minZ = -Infinity; }
  // Ude af runden: vent i målområdet, uden point og uden at kunne gå tilbage på banen
  bench(slot, minZ) { this.benched = true; this.minZ = minZ; this.place(slot); }
  hurt(amount) {
    if (this.out) return;
    const dmg = Math.min(this.hp, Math.round(amount)); if (dmg <= 0) return;
    this.hp -= dmg; this.on('hurt', { dmg });
    if (this.hp > 0) return;
    this.lives--; this.out = this.lives === 0; if (!this.out) this.hp = HP;
    if (this.mode !== 'ragdoll') this.startRagdoll(true);
    this.on('life', { lives: this.lives });
  }
  // På maven eller ryggen er kroppens laveste punkt op til 0,85 m over "fødderne" (pos.y)
  low() { return Math.cos(this.side) > 0.8 ? 0.85 * Math.abs(Math.sin(this.flip)) : 0; }
  place(p) {
    this.dismount();
    Object.assign(this.pos, p); this.vel = { x: 0, y: 0, z: 0 }; this.mode = 'air'; this.yaw = 0;
    this.blend = this.turbo = this.combo = this.streak = 0; this.last = ''; this.dent = 0; this.resetSpin(); this.build(0);
  }
  resetSpin() { this.flip = this.side = this.twist = this.wf = this.ws = this.wt = 0; this.starT = this.tuckT = this.airT = this.rest = 0; }

  step(dt, inp) {
    this.t += dt;
    if (inp.rag && this.mode !== 'ragdoll') { inp.rag = false; this.startRagdoll(false); }
    inp.rag = false;
    if (this.mode === 'ragdoll') { this.ragdoll(dt, inp); return; }
    if (this.mode === 'ride') { this.riding(dt, inp); return; }
    const { pos, vel } = this, air = this.mode === 'air';
    const foam = !air && surface(pos.x, pos.z).type === 'foam';
    if (this.turbo > 0) this.turbo -= dt;
    const sp = foam ? 2.4 : (air ? 8 : 6) + (this.turbo > 0 ? 3.5 : 0), acc = air ? 15 : 34;
    if (this.mode !== 'contact') {
      vel.x = toward(vel.x, inp.mx * sp, acc * dt * (air && !inp.mx && !inp.mz ? 0.25 : 1));
      vel.z = toward(vel.z, inp.mz * sp, acc * dt * (air && !inp.mx && !inp.mz ? 0.25 : 1));
      this.move(dt);
    }
    const moving = Math.hypot(inp.mx, inp.mz) > 0.15;
    if (moving && (!air || (!this.flip && !this.side && !this.twist))) {
      let a = Math.atan2(inp.mx, inp.mz) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
      this.yaw += a * Math.min(1, dt * (air ? 5 : 12));
    }
    if (this.mode === 'air') this.air(dt, inp);
    else if (this.mode === 'contact') this.contact(dt, inp);
    else this.ground(dt, inp, moving);
    if (this.mode !== 'ragdoll') this.animate(dt, inp, moving);
  }

  move(dt) {
    const { pos, vel } = this, foot = pos.y + this.low();
    for (const a of ['x', 'z']) {
      const v = vel[a]; if (!v) continue;
      const next = pos[a] + v * dt, probe = next + Math.sign(v) * R;
      const s = a === 'x' ? surface(probe, pos.z) : surface(pos.x, probe);
      if (s.type !== 'slope' && s.y > foot + STEP_UP) {
        const d = s.y - foot;
        // Kantklatring: når man næsten toppen, trækker man sig op
        if (this.mode === 'air' && d < 0.95 && !this.flip && !this.side) { vel.y = Math.max(vel.y, Math.sqrt(2 * G * d) + 0.4); continue; }
        vel[a] = -v * 0.35;
        if (Math.abs(v) > 3) this.on('wall');
      } else pos[a] = next;
    }
    pos.x = clampX(pos.x, 0.4); pos.z = Math.max(this.minZ, Math.min(this.gate, clampZ(pos.z, 0.4)));
  }

  air(dt, inp) {
    const { pos, vel } = this;
    vel.y -= G * dt; pos.y += vel.y * dt; this.airT += dt;
    this.best = Math.max(this.best, pos.y);
    // Rotation: slip knappen, og kroppen retter sig selv op ved næste hele omgang
    const fast = inp.tuck ? 1.45 : inp.star ? 0.7 : 1;
    const lay = inp.belly ? 1 : inp.back ? -1 : 0;
    if (inp.flip) this.rest = 0;
    if (!inp.flip && (lay || this.rest)) {                // drej ned på mave eller ryg, eller op at stå igen bagefter
      const base = lay * Math.PI / 2, goal = base + TAU * Math.round((this.flip - base) / TAU);
      this.wf = toward(this.wf, clamp((goal - this.flip) * 9, -9, 9), 70 * dt); this.flip += this.wf * dt;
    } else this.wf = this.spin('flip', this.wf, inp.flip * 7.6 * fast, dt, TAU, 1.3);
    this.ws = this.spin('side', this.ws, inp.side * 7 * fast, dt, TAU, 1.3);
    this.wt = this.spin('twist', this.wt, inp.twist * 10, dt, lay ? TAU : Math.PI, 0.7);
    if (inp.star) this.starT += dt;
    if (inp.tuck) this.tuckT += dt;
    const s = surface(pos.x, pos.z);
    const foot = pos.y + this.low();
    if (foot > s.y || (vel.y > 0 && s.type !== 'slope')) return;
    if (s.type === 'slope') {
      const [nx, ny, nz] = s.n, vn = -(vel.x * nx + vel.y * ny + vel.z * nz);
      pos.y += s.y - foot;
      if (vn <= 0) return;
      const ok = this.land(s.type, vn); if (!ok) return;
      const k = vn + Math.max(5, Math.min(12, vn * (inp.jump ? 1 : 0.8)));
      vel.x += nx * k; vel.y += ny * k; vel.z += nz * k; pos.y += 0.02;
      this.dent = 0.35; this.takeoff = pos.y;
      this.on('bounce', { power: vn / VMAX });
      return;
    }
    const vin = -vel.y, type = s.type; pos.y += s.y - foot; vel.y = 0;
    if (!this.land(type, vin)) return;
    if (type === 'mat' && (vin > 3 || inp.jump)) {
      this.mode = 'contact'; this.ct = 0; this.vin = vin; this.base = s.y;
      this.dent = clamp(vin * 0.042, 0.08, 0.7); vel.x *= 0.88; vel.z *= 0.88;
    } else {
      this.mode = 'ground';
      if (type === 'foam') { this.on('foam'); vel.x *= 0.2; vel.z *= 0.2; }
    }
  }
  spin(key, w, target, dt, unit, commit) {
    const a = this[key];
    if (target) w = toward(w, target, 34 * dt);
    else if (a || w) {
      const s = a >= 0 ? 1 : -1, m = Math.abs(a);
      const goal = s * unit * (m < commit ? 0 : Math.ceil((m - 0.45) / unit));
      w = toward(w, clamp((goal - a) * 7, -7.6, 7.6), 60 * dt);
      if (Math.abs(goal - a) < 0.02 && Math.abs(w) < 0.4) { this[key] = goal; return 0; }
    }
    this[key] = a + w * dt;
    return w;
  }

  // Returnerer false hvis landingen endte som kludedukke
  land(type, vin) {
    const flips = Math.floor((Math.abs(this.flip) + 0.9) / TAU), sides = Math.floor((Math.abs(this.side) + 0.9) / TAU);
    const halves = Math.floor((Math.abs(this.twist) + 0.6) / Math.PI);
    const upright = Math.cos(this.flip) * Math.cos(this.side), hard = type === 'pad';
    const flat = Math.cos(this.side) > 0.8 && Math.cos(this.twist) > 0.6 ? Math.sin(this.flip) : 0;
    const belly = flat > 0.825, back = flat < -0.825, lying = belly || back;
    if (type !== 'foam' && ((upright < 0.5 && !lying) || (lying && hard))) {
      this.combo = 0; this.last = ''; this.startRagdoll(true);
      this.hurt((8 + vin * 1.8) * (hard ? 1.7 : 1)); return false;          // skumgraven er altid blød
    }
    if (hard && vin > 13) { this.hurt((vin - 13) * 7 + 5); if (this.mode === 'ragdoll') return false; }
    const name = trickName(this.flip > 0 ? flips : -flips, sides, halves, this.starT > 0.35, flips + sides > 0 && this.tuckT > 0.3, belly ? 'belly landing' : back ? 'back landing' : '');
    if (name && !this.out) {
      let pts = Math.round(100 * flips ** 1.4 + 120 * sides ** 1.4 + 40 * halves ** 1.2) + (this.starT > 0.35 ? 50 : 0) + (lying ? 60 : 0);
      const clean = upright > 0.95; if (clean) pts += 25;
      if (name === this.last) pts = Math.round(pts / 2); else this.combo = Math.min(8, this.combo + 1);
      this.last = name; pts *= this.combo; this.score += pts;
      this.streak++;                                      // tricks i træk uden styrt eller pause
      this.turbo = Math.min(4, Math.max(0, this.turbo) + 0.7 + pts / this.combo / 160);
      this.on('trick', { name, pts, combo: this.combo, clean, streak: this.streak });
    }
    this.yaw += this.twist;
    const keep = (a) => a - Math.round(a / TAU) * TAU;
    const f = keep(this.flip), s = keep(this.side);
    this.resetSpin(); this.flip = f; this.side = s; this.rest = lying && type !== 'foam' ? Math.sign(flat) * Math.PI / 2 : 0;
    return true;
  }

  contact(dt, inp) {
    this.ct += dt; this.settle(dt);
    this.pos.y = this.base - this.low() - this.dent * Math.sin(Math.PI * Math.min(1, this.ct / CONTACT));
    if (this.ct < CONTACT) return;
    const hit = this.t - CONTACT;                       // tidspunkt for landing
    const perfect = inp.jumpAt > hit - 0.2 && inp.jumpAt < hit + 0.17 && inp.jumpAt !== this.jumpUsed;
    this.jumpUsed = inp.jumpAt;
    let v = this.vin * 0.72;
    if (perfect) v = Math.max(this.vin, 6.5) + 2.3;
    else if (inp.jump) v = this.vin < 10.5 ? Math.min(10.5, Math.max(this.vin, 6) + 1.3) : this.vin * 0.93;
    v = Math.min(VMAX, this.rest ? Math.max(v, 6) : v); this.pos.y = this.base - this.low(); this.dent = 0;
    if (v < 3.2) { this.mode = 'ground'; return; }
    this.launch(v);
    this.on('bounce', { power: v / VMAX, perfect });
  }
  launch(v) { this.vel.y = v; this.mode = 'air'; this.takeoff = this.best = this.pos.y; this.airT = 0; this.groundT = 0; this.side = 0; if (!this.rest) this.flip = 0; }
  // Landet oven på et flyvende dyr. Det er blødt, så man kommer ikke til skade
  rebound(vin, inp) {
    this.land('foam', vin); this.takeoff = this.pos.y;
    this.vel.y = inp.jump ? clamp(vin + 1.5, 10.5, 15) : clamp(vin * 0.85, 7, 12); this.on('bounce', { power: this.vel.y / VMAX });
  }
  // ride = { c, seat, fly(vel, dt), release() }, se flock.js
  mount(ride) {
    this.dismount(); this.ride = ride; Object.assign(ride, { t: 0, since: this.t, from: { ...this.pos } });
    this.mode = 'ride'; this.resetSpin(); this.dent = 0; this.vel.y = 0;
  }
  dismount() { const r = this.ride; if (!r) return false; this.ride = null; this.mode = 'air'; this.takeoff = this.best = this.pos.y; this.airT = this.groundT = 0; r.release(); return true; }
  riding(dt, inp) {
    const { pos, vel, ride } = this, p = ride.c.p; ride.t += dt;
    vel.x = toward(vel.x, inp.mx * 9, 18 * dt); vel.z = toward(vel.z, inp.mz * 9, 18 * dt); vel.y = toward(vel.y, -inp.flip * 6.5, 24 * dt);
    if (Math.hypot(inp.mx, inp.mz) > 0.15) { const a = Math.atan2(inp.mx, inp.mz) - this.yaw; this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); }
    ride.fly(vel, dt);
    const k = Math.min(1, ride.t / 0.35), w = k * k * (3 - 2 * k), goal = { x: p.x, y: p.y + ride.seat - 0.92, z: p.z };
    for (const a of ['x', 'y', 'z']) pos[a] = ride.from[a] + (goal[a] - ride.from[a]) * w;
    const e = 1 - Math.exp(-13 * dt); for (let i = 0; i < 7; i++) this.pose[i] += (POSES.ride[i] - this.pose[i]) * e;
    this.run *= 1 - e; this.grounded *= 1 - e; this.build(dt);
    // Et nyt tryk på hop: spring af
    if (inp.jumpAt > ride.since && inp.jumpAt !== this.jumpUsed) { this.jumpUsed = inp.jumpAt; this.dismount(); vel.y = 9.5; this.on('bounce', { power: 0.6 }); }
    else if (ride.t > this.rideMax) { this.dismount(); vel.y = 6; this.on('tired'); }
  }
  dollVel() { const a = J.hipL * 3, d = (k) => (this.j[a + k] - this.prev[a + k]) * 120; return { x: d(0), y: d(1), z: d(2) }; }
  settle(dt) { const k = Math.exp(-16 * dt); this.flip = this.rest + (this.flip - this.rest) * k; this.side *= k; }

  ground(dt, inp, moving) {
    this.settle(dt); this.groundT += dt;
    if (this.groundT > 1.2) { this.combo = this.streak = 0; this.last = ''; }
    const s = surface(this.pos.x, this.pos.z);
    if (s.type === 'slope' || s.y < this.pos.y + this.low() - 0.05) { this.mode = 'air'; this.takeoff = this.pos.y; return; }
    this.pos.y = s.y - this.low();
    if (inp.jump && this.groundT > 0.06) { this.launch(s.type === 'mat' ? 7.6 : 6.9); this.on('bounce', { power: 0.35 }); }
  }

  animate(dt, inp, moving) {
    const speed = Math.hypot(this.vel.x, this.vel.z), g = this.mode === 'ground';
    let want = POSES.stand, rate = 14;
    if (this.mode !== 'ground' && (this.rest || ((inp.belly || inp.back) && !inp.flip))) { want = (this.rest || (inp.belly ? 1 : -1)) > 0 ? POSES.belly : POSES.back; rate = 13; }
    else if (this.mode === 'contact') { want = this.ct < CONTACT * 0.6 ? POSES.crouch : POSES.stand; rate = 18; }
    else if (!g) {
      if (inp.tuck) want = POSES.tuck;
      else if (inp.star) want = POSES.star;
      else if (Math.abs(this.wf) + Math.abs(this.ws) > 2.5) want = POSES.flip;
      else if (Math.abs(this.wt) > 2.5) want = POSES.twist;
      else want = this.vel.y > -1 ? POSES.rise : POSES.fall;
      rate = 11;
    }
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 7; i++) this.pose[i] += (want[i] - this.pose[i]) * k;
    this.run += ((g && moving ? Math.min(1, speed / 4) : 0) - this.run) * k;
    this.phase += speed * dt * 2.9;
    this.grounded += ((this.mode === 'air' || this.rest ? 0 : 1) - this.grounded) * (1 - Math.exp(-25 * dt));
    this.build(dt);
  }
  build(dt) {
    const o = joints(this.pose, this.phase, this.run, this.j);
    const lift = (0.07 - Math.min(o[J.ftL * 3 + 1], o[J.ftR * 3 + 1])) * this.grounded;
    toWorld(o, this.pos, this.yaw, this.flip, this.side, this.twist, lift);
    if (this.blend > 0) {
      this.blend = Math.max(0, this.blend - dt / 0.4);
      const b = this.blend * this.blend * (3 - 2 * this.blend);
      for (let i = 0; i < o.length; i++) o[i] += (this.from[i] - o[i]) * b;
    }
  }

  startRagdoll(crash) {
    this.dismount();
    const { j, prev, pos, vel } = this, dt = 1 / 120;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), kick = crash ? 0.6 : 1;
    // vinkelhastighed i verden: salto om kroppens tværakse, sidelæns om fremad, skrue om lodret
    const wx = cy * this.wf + sy * this.ws, wz = -sy * this.wf + cy * this.ws, wy = this.wt;
    for (let i = 0; i < N * 3; i += 3) {
      const rx = j[i] - pos.x, ry = j[i + 1] - pos.y - CENTER, rz = j[i + 2] - pos.z;
      prev[i] = j[i] - (vel.x + (wy * rz - wz * ry) * kick) * dt;
      prev[i + 1] = j[i + 1] - ((crash ? 2.5 : vel.y) + (wz * rx - wx * rz) * kick) * dt;
      prev[i + 2] = j[i + 2] - (vel.z + (wx * ry - wy * rx) * kick) * dt;
    }
    this.mode = 'ragdoll'; this.rt = 0; this.combo = this.streak = 0; this.last = ''; this.acc = 0; this.rspeed = 9;
    this.on('crash', { crash });
  }
  ragdoll(dt, inp) {
    // Fast skridt på 1/120 kræves af prev-hastighederne
    const h = 1 / 120; this.acc += dt; this.rt += dt;
    while (this.acc >= h - 1e-9) { this.acc -= h; this.ragStep(h, inp); }
    const { j, pos } = this, a = J.hipL * 3, b = J.hipR * 3;
    pos.x = (j[a] + j[b]) / 2; pos.z = (j[a + 2] + j[b + 2]) / 2; pos.y = (j[a + 1] + j[b + 1]) / 2 - 0.3;
    if (this.out && !this.benched) return;               // lige slået ud: bliv liggende
    if ((this.rt > 0.9 && this.rspeed < 1.6) || this.rt > 2.2 || (this.rt > 0.6 && this.t - inp.jumpAt < 0.1)) this.recover();
  }
  ragStep(h, inp) {
    const { j, prev } = this; let sum = 0;
    for (let i = 0; i < N * 3; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = clamp((j[i + k] - prev[i + k]) * 0.9985, -0.2, 0.2);
        prev[i + k] = j[i + k];
        j[i + k] += v + (k === 1 ? -G : k ? inp.mz * 3 : inp.mx * 3) * h * h;
        sum += v * v;
      }
    }
    this.rspeed = Math.sqrt(sum / N) / h;
    for (let it = 0; it < 6; it++) for (const [a, b, len, min] of BONES) {
      const A = a * 3, B = b * 3, x = j[B] - j[A], y = j[B + 1] - j[A + 1], z = j[B + 2] - j[A + 2];
      const d = Math.hypot(x, y, z) || 1e-4;
      if (min && d >= len) continue;
      const k = (d - len) / d / 2;
      j[A] += x * k; j[A + 1] += y * k; j[A + 2] += z * k; j[B] -= x * k; j[B + 1] -= y * k; j[B + 2] -= z * k;
    }
    for (let i = 0; i < N * 3; i += 3) {
      const r = i ? 0.08 : 0.14;
      j[i] = clampX(j[i], r); j[i + 2] = Math.max(this.minZ, Math.min(this.gate, clampZ(j[i + 2], r)));
      const s = surface(j[i], j[i + 2]), top = s.y + r;
      if (j[i + 1] >= top) continue;
      if (s.type !== 'slope' && top - j[i + 1] > 0.45 && surface(prev[i], prev[i + 2]).y < s.y - 0.2) {
        j[i] = prev[i]; j[i + 2] = prev[i + 2]; continue;         // siden af en klods
      }
      const t = surface(j[i], j[i + 2]), soft = t.type === 'mat' || t.type === 'slope';
      const vy = j[i + 1] - prev[i + 1], fr = t.type === 'foam' ? 0.6 : soft ? 0.97 : 0.88;
      const [nx, , nz] = t.n;
      j[i + 1] = top;
      const up = vy < 0 ? -vy * (soft ? 0.82 : 0.15) : vy;
      prev[i + 1] = top - up;
      prev[i] = j[i] - (j[i] - prev[i]) * fr - nx * up; prev[i + 2] = j[i + 2] - (j[i + 2] - prev[i + 2]) * fr - nz * up;
    }
  }
  recover() {
    const { j, prev, pos } = this, a = J.hipL * 3, b = J.hipR * 3;
    this.from.set(j); this.blend = 1;
    this.vel = { x: (j[a] - prev[a]) * 60, y: 0, z: (j[a + 2] - prev[a + 2]) * 60 };
    this.yaw = Math.atan2(-(j[a + 2] - j[b + 2]), j[a] - j[b]);
    // Ligger dukken op ad en klods, rejser man sig ved siden af den og ikke ovenpå
    if (surface(pos.x, pos.z).y > pos.y + 0.8) {
      const c = surface(j[a], j[a + 2]).y < surface(j[b], j[b + 2]).y ? a : b;
      pos.x = j[c]; pos.z = j[c + 2];
    }
    const y = surface(pos.x, pos.z).y;
    pos.y = Math.max(y, (j[a + 1] + j[b + 1]) / 2 - 0.92);
    this.mode = pos.y > y + 0.05 ? 'air' : 'ground';
    this.groundT = 0; this.takeoff = this.best = pos.y; this.resetSpin(); this.pose = [...POSES.crouch];
  }
}

const COUNT = ['', '', 'double ', 'triple ', 'quadruple ', 'quintuple '];
export function trickName(flips, sides, halves, star, tuck, lying) {
  const parts = [], n = Math.abs(flips);
  if (n) parts.push((COUNT[n] ?? `${n}x `) + (flips > 0 ? 'front flip' : 'backflip'));
  if (sides) parts.push((COUNT[sides] ?? `${sides}x `) + 'side flip');
  if (halves) {
    if (!parts.length) parts.push(`${halves * 180}-degree turn`);
    else parts.push(halves === 1 ? 'half twist' : halves === 2 ? 'full twist' : `${halves / 2} twist`);
  }
  if (star) parts.push('star');
  if (lying) parts.push(lying);
  if (!parts.length) return '';
  const s = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' with ' + parts.at(-1) : parts[0];
  return s[0].toUpperCase() + s.slice(1) + (tuck ? ' (tucked)' : '');
}
