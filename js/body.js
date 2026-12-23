// Skelet med 13 led. Fremad er +z, op er +y, venstre side er +x.
export const J = { head: 0, shL: 1, shR: 2, elL: 3, elR: 4, haL: 5, haR: 6, hipL: 7, hipR: 8, knL: 9, knR: 10, ftL: 11, ftR: 12 };
export const N = 13;
export const CENTER = 1.0;          // rotationspunkt over fødderne
const UA = 0.28, FA = 0.27, TH = 0.43, SH = 0.42;

// [armfrem, armud, albue, hoftefrem, hofteud, knæ, foroverbøjning]
export const POSES = {
  stand:  [0.1, 0.18, 0.25, 0.0, 0.07, 0.02, 0.0],
  crouch: [-0.7, 0.35, 0.5, 0.95, 0.12, 1.5, 0.45],
  rise:   [2.95, 0.12, 0.1, 0.0, 0.05, 0.05, -0.05],
  fall:   [1.2, 1.0, 0.25, 0.3, 0.16, 0.45, 0.05],
  flip:   [2.3, 0.25, 0.5, 0.75, 0.06, 0.9, 0.25],
  twist:  [1.0, 0.1, 2.1, 0.0, 0.02, 0.03, 0.0],
  tuck:   [1.05, 0.12, 0.9, 2.15, 0.12, 2.35, 0.55],
  belly:  [2.5, 0.55, 0.35, -0.12, 0.16, 0.3, -0.2],
  back:   [1.25, 1.0, 0.25, 0.55, 0.2, 0.4, 0.18],
  ride:   [1.25, 0.15, 0.35, 1.25, 0.75, 1.25, 0.15],
  star:   [1.57, 1.5, 0.0, 0.1, 0.85, 0.0, 0.0],
};

export function joints(p, phase, run, o) {
  const [ap, as, el, hp, hs, kn, lean] = p;
  const sl = Math.sin(lean), cl = Math.cos(lean), hy = 0.92;
  const put = (i, x, y, z) => { o[i * 3] = x; o[i * 3 + 1] = y; o[i * 3 + 2] = z; };
  const up = (i, x, d) => put(i, x, hy + d * cl, d * sl);
  up(J.head, 0, 0.77);
  for (const side of [1, -1]) {
    const L = side > 0, sw = Math.sin(phase + (L ? 0 : Math.PI)) * run;
    const sh = L ? J.shL : J.shR, eb = L ? J.elL : J.elR, ha = L ? J.haL : J.haR;
    const hi = L ? J.hipL : J.hipR, k = L ? J.knL : J.knR, f = L ? J.ftL : J.ftR;
    up(sh, side * 0.19, 0.5);
    limb(o, sh, eb, UA, ap + lean * 0.5 - sw * 0.9, as, side);
    limb(o, eb, ha, FA, ap + lean * 0.5 - sw * 0.9 + el + run * 0.9, as, side);
    put(hi, side * 0.1, hy, 0);
    const th = hp + sw * 0.95;
    limb(o, hi, k, TH, th, hs, side);
    limb(o, k, f, SH, th - kn - run * (0.35 + 0.75 * Math.max(0, Math.cos(phase + (L ? 0 : Math.PI)))), hs, side);
  }
  return o;
}
function limb(o, a, b, len, pitch, spread, side) {
  const c = Math.cos(spread);
  o[b * 3] = o[a * 3] + side * Math.sin(spread) * len;
  o[b * 3 + 1] = o[a * 3 + 1] - Math.cos(pitch) * c * len;
  o[b * 3 + 2] = o[a * 3 + 2] + Math.sin(pitch) * c * len;
}

// q = Y(yaw) · X(flip) · Z(side) · Y(twist), roteret om kropscentret
export function toWorld(o, pos, yaw, flip, side, twist, lift) {
  const cf = Math.cos(flip), sf = Math.sin(flip), cs = Math.cos(side), ss = Math.sin(side);
  const ct = Math.cos(twist), st = Math.sin(twist), cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let i = 0; i < N * 3; i += 3) {
    let x = o[i], y = o[i + 1] - CENTER, z = o[i + 2], t;
    t = x * ct + z * st; z = -x * st + z * ct; x = t;
    t = x * cs - y * ss; y = x * ss + y * cs; x = t;
    t = y * cf - z * sf; z = y * sf + z * cf; y = t;
    t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
    o[i] = x + pos.x; o[i + 1] = y + CENTER + lift + pos.y; o[i + 2] = z + pos.z;
  }
}

// Afstande til kludedukken: [a, b, længde, min?]
const rest = joints(POSES.stand, 0, 0, new Float32Array(N * 3));
const d = (a, b) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
const fix = (a, b) => [a, b, d(a, b), false];
export const BONES = [
  fix(J.shL, J.elL), fix(J.elL, J.haL), fix(J.shR, J.elR), fix(J.elR, J.haR),
  fix(J.hipL, J.knL), fix(J.knL, J.ftL), fix(J.hipR, J.knR), fix(J.knR, J.ftR),
  fix(J.shL, J.shR), fix(J.hipL, J.hipR), fix(J.shL, J.hipL), fix(J.shR, J.hipR), fix(J.shL, J.hipR), fix(J.shR, J.hipL),
  fix(J.head, J.shL), fix(J.head, J.shR),
  [J.head, J.hipL, 0.62, true], [J.head, J.hipR, 0.62, true],
  [J.shL, J.haL, 0.22, true], [J.shR, J.haR, 0.22, true],
  [J.hipL, J.ftL, 0.32, true], [J.hipR, J.ftR, 0.32, true],
  [J.knL, J.knR, 0.13, true], [J.ftL, J.ftR, 0.13, true],
  [J.knL, J.shL, 0.3, true], [J.knR, J.shR, 0.3, true],
];
