import * as THREE from '../vendor/three.min.js';
import { FINISH } from './world.js';

// Fantasidyr, der flyver rundt i hallen. De er kun til pynt og rører ikke spillerne.
// Alle dyr ser mod +z. Hver del er én samlet geometri med farver i hjørnerne.
const tone = new THREE.Color();
function merge(parts) {
  const pos = [], nor = [], col = [];
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); tone.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(tone.r, tone.g, tone.b);
  }
  const out = new THREE.BufferGeometry();
  for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) out.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  return out;
}
const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => [new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z), c];
const cone = (r, h, c, x, y, z, rx = 0, rz = 0) => [new THREE.ConeGeometry(r, h, 10).rotateX(rx).rotateZ(rz).translate(x, y, z), c];
const rod = (r, h, c, x, y, z, rx = 0, rz = 0) => [new THREE.CylinderGeometry(r, r * 0.6, h, 7).rotateX(rx).rotateZ(rz).translate(x, y, z), c];
const eye = (r, x, y, z) => [ball(r, '#ffffff', x, y, z), ball(r * 0.55, '#0b0f1e', x * 1.04, y, z + r * 0.62)];
const eyes = (r, x, y, z) => [...eye(r, x, y, z), ...eye(r, -x, y, z)];
const both = (f) => [f(1), f(-1)];

// body er kroppen, wing er venstre vinge (spejles), tail svinger bagtil, legs hænger og dingler
const KINDS = {
  hval: {                                                   // hval med enhjørningehorn og sommerfuglevinger
    size: 1.25, flap: 3.2, body: [ball(1, '#3f8cff', 0, 0, 0, 0.85, 0.8, 1.35), ball(0.95, '#dff0ff', 0, -0.16, 0.08, 0.8, 0.72, 1.3), cone(0.13, 0.95, '#ffc21a', 0, 0.95, 0.95, 0.6), ...eyes(0.2, 0.55, 0.2, 0.95), ball(0.13, '#ff8fc2', 0.62, -0.12, 0.98), ball(0.13, '#ff8fc2', -0.62, -0.12, 0.98)],
    wing: [ball(0.75, '#ff5fae', 0.85, 0, 0.3, 1.1, 0.07, 0.75), ball(0.55, '#ffc21a', 0.7, 0.01, -0.45, 1, 0.08, 0.8), ball(0.25, '#ffffff', 1.05, 0.02, 0.35, 1, 0.2, 0.8)], at: [0.55, 0.45, 0],
    tail: [ball(0.4, '#3f8cff', 0, 0, -0.35, 0.7, 0.6, 1.5), ...both((s) => ball(0.42, '#2a6fe0', s * 0.38, 0.05, -0.95, 1.1, 0.16, 0.65))], end: [0, 0.1, -1.1],
  },
  kanin: {                                                  // vandmand med kaninører
    size: 1.1, flap: 0, pulse: 1, body: [[new THREE.SphereGeometry(0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), '#ff8fd0'], ball(0.9, '#ffd3ee', 0, -0.08, 0, 1, 0.24, 1), ...both((s) => ball(0.2, '#ff8fd0', s * 0.34, 1.35, -0.1, 0.9, 3, 0.55)), ...both((s) => ball(0.13, '#fff0fa', s * 0.34, 1.35, 0.02, 0.8, 3.2, 0.5)), ...eyes(0.2, 0.32, 0.36, 0.78), ball(0.1, '#e8111f', 0, 0.16, 0.94), ...both((s) => [new THREE.BoxGeometry(0.11, 0.2, 0.05).translate(s * 0.065, -0.05, 0.95), '#ffffff'])],
    legs: Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; return rod(0.08, 1.7 + (i % 3) * 0.35, i % 2 ? '#b06bff' : '#6fe3ff', Math.cos(a) * 0.55, -0.85 - (i % 3) * 0.17, Math.sin(a) * 0.55); }), hip: [0, -0.1, 0],
  },
  bigris: {                                                 // gris med bistriber og bivinger
    size: 0.95, flap: 26, body: [ball(0.85, '#ff9fb8', 0, 0, 0, 0.92, 0.9, 1.1), ...[-0.5, -0.05].map((z) => [new THREE.TorusGeometry(0.72 - Math.abs(z + 0.05) * 0.2, 0.14, 8, 22).translate(0, 0, z), '#1a1a22']), [new THREE.TorusGeometry(0.72, 0.12, 8, 22).translate(0, 0, -0.27), '#ffc21a'], [new THREE.CylinderGeometry(0.27, 0.3, 0.3, 14).rotateX(Math.PI / 2).translate(0, -0.05, 0.98), '#ff7096'], ...both((s) => ball(0.07, '#7a2440', s * 0.1, -0.05, 1.12)), ...eyes(0.17, 0.33, 0.34, 0.78), ...both((s) => cone(0.18, 0.38, '#ff7096', s * 0.45, 0.8, 0.4, 0.3, -s * 0.4)), ...both((s) => rod(0.025, 0.55, '#1a1a22', s * 0.2, 1.02, 0.62, 0.5, -s * 0.3)), ...both((s) => ball(0.09, '#ffc21a', s * 0.29, 1.27, 0.76)), cone(0.1, 0.4, '#1a1a22', 0, 0, -1.08, -Math.PI / 2)],
    wing: [ball(0.6, '#cfeeff', 0.65, 0, 0.1, 1.05, 0.05, 0.55), ball(0.4, '#eaf8ff', 0.5, 0, -0.4, 1.05, 0.06, 0.55)], at: [0.25, 0.75, -0.1],
    legs: [[0.35, 0.4], [-0.35, 0.4], [0.35, -0.4], [-0.35, -0.4]].map(([x, z]) => rod(0.12, 0.5, '#ff7096', x, -0.25, z)), hip: [0, -0.62, 0],
  },
  kattefisk: {                                              // halvt kat, halvt fisk
    size: 1.1, flap: 7, body: [ball(0.8, '#ff9a2e', 0, 0, 0, 0.7, 0.85, 1.3), ball(0.74, '#ff9a2e', 0, 0.12, 0.75, 1, 0.9, 0.8), ball(0.4, '#fff1dc', 0, -0.12, 1.15, 1, 0.7, 0.6), ...both((s) => cone(0.25, 0.5, '#ff9a2e', s * 0.42, 0.9, 0.7, 0, -s * 0.25)), ...both((s) => cone(0.14, 0.34, '#ff8fc2', s * 0.42, 0.87, 0.8, 0, -s * 0.25)), ...eyes(0.2, 0.32, 0.3, 1.17), cone(0.09, 0.12, '#e8111f', 0, -0.02, 1.43, Math.PI), ...[-0.35, 0, 0.35].flatMap((a) => both((s) => rod(0.018, 0.8, '#ffffff', s * 0.62, -0.14 + a * 0.3, 1.25, 0, Math.PI / 2 + s * a * 0.6))), ...[-0.5, -0.15].map((z) => [new THREE.TorusGeometry(0.6 + z * 0.12, 0.07, 6, 20).scale(0.9, 1.08, 1).translate(0, 0, z), '#c9560a']), cone(0.35, 0.7, '#18b87a', 0, 0.85, -0.25, -0.6)],
    wing: [ball(0.6, '#18b87a', 0.6, 0, -0.15, 1.1, 0.07, 0.6), ball(0.35, '#8ff0c4', 0.75, 0.01, -0.15, 1, 0.14, 0.5)], at: [0.5, -0.05, 0.1],
    tail: [ball(0.3, '#ff9a2e', 0, 0, -0.25, 0.7, 0.9, 1.6), ball(0.45, '#18b87a', 0, 0.35, -0.85, 0.12, 1, 0.65), ball(0.45, '#18b87a', 0, -0.35, -0.85, 0.12, 1, 0.65)], end: [0, 0, -0.95],
  },
  kyklop: {                                                 // enøjet blæksprutte med flagermusvinger
    size: 1.05, flap: 5, body: [ball(0.9, '#7ddc3f', 0, 0, 0, 1, 1.05, 0.95), ...eye(0.5, 0, 0.18, 0.62), ball(0.52, '#4fae1c', 0, 0.36, 0.56, 1.05, 0.72, 0.95), ...both((s) => cone(0.15, 0.6, '#ffc21a', s * 0.5, 0.98, 0, 0, -s * 0.5)), ball(0.36, '#3a1030', 0, -0.44, 0.66, 1.15, 0.4, 0.6), ...both((s) => cone(0.07, 0.2, '#ffffff', s * 0.2, -0.4, 0.88, Math.PI)), ...[[0.6, 0.5, -0.3], [-0.5, 0.6, -0.4], [0.2, 0.3, -0.8], [-0.7, 0, -0.35]].map((q) => ball(0.16, '#b06bff', ...q))],
    wing: [ball(0.7, '#8a3ff0', 0.8, 0, 0, 1.2, 0.06, 0.6), ...[0.45, 0.9, 1.3].map((x) => cone(0.2, 0.55, '#6a22cc', x, 0, -0.45, -Math.PI / 2))], at: [0.7, 0.25, -0.1],
    legs: Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return rod(0.13, 1.15, i % 2 ? '#7ddc3f' : '#b06bff', Math.cos(a) * 0.5, -0.55, Math.sin(a) * 0.45, Math.sin(a) * -0.35, Math.cos(a) * 0.35); }), hip: [0, -0.6, 0],
  },
};
const DRAGON = {
  size: 1, flap: 4, body: [ball(0.72, '#ff3b6b', 0, 0, 0, 1, 0.9, 1.1), ball(0.5, '#ff7a9b', 0, -0.12, 0.72, 0.95, 0.6, 1), ...both((s) => ball(0.08, '#5a0c22', s * 0.18, 0.02, 1.16)), ...eyes(0.24, 0.36, 0.5, 0.36), ...both((s) => cone(0.12, 0.8, '#ffc21a', s * 0.4, 0.85, -0.35, -0.7, -s * 0.3)), ...both((s) => rod(0.03, 1.2, '#ffffff', s * 0.72, -0.1, 0.75, 0, Math.PI / 2 + s * 0.35))],
  wing: [ball(0.7, '#ffc21a', 0.85, 0, -0.2, 1.2, 0.06, 0.6), ball(0.4, '#ff7a1a', 0.95, 0.01, -0.2, 1, 0.12, 0.5)], at: [0.5, 0.2, -0.4],
};

// Hvor et dyr er til tiden t. De fleste kredser om hver sit sted, dragerne flyver hele banen igennem.
export function flight(c, t, out) {
  const a = t * c.speed + c.phase;
  return c.dragon ? out.set(6 * Math.sin(a * 5), 9.6 + 1.5 * Math.sin(a * 7), FINISH / 2 + 82 * Math.cos(a))
    : out.set(c.ax * Math.sin(a), c.y + 0.8 * Math.sin(a * 2.3), c.z + c.az * Math.cos(a));
}

const LINKS = 16, RAINBOW = ['#ff3b6b', '#ff7a1a', '#ffc21a', '#18b87a', '#2f7bff', '#b06bff'];
export function buildCreatures(scene) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
  const piece = (geo, parent, at = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.position.set(...at); parent.add(m); return m; };
  const kinds = Object.fromEntries(Object.entries({ ...KINDS, drage: DRAGON }).map(([n, k]) => [n, { ...k, geo: Object.fromEntries(['body', 'wing', 'tail', 'legs'].filter((p) => k[p]).map((p) => [p, merge(k[p])])) }]));
  const link = merge([ball(0.5, '#ffffff'), cone(0.16, 0.45, '#ffffff', 0, 0.6, 0)]), linkMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  const make = (name, path) => {
    const k = kinds[name], g = new THREE.Group(), c = { ...path, name, k, g, near: 1, beat: Math.random() * 9 };
    c.body = piece(k.geo.body, g);
    if (k.wing) { c.wings = [1, -1].map((s) => { const w = piece(k.geo.wing, g, [k.at[0] * s, k.at[1], k.at[2]]); w.scale.x = s; return w; }); }
    if (k.tail) c.tail = piece(k.geo.tail, g, k.end); if (k.legs) c.legs = piece(k.geo.legs, g, k.hip);
    if (path.dragon) {
      c.links = new THREE.InstancedMesh(link, linkMat, LINKS); c.links.castShadow = true; c.links.frustumCulled = false; scene.add(c.links);
      for (let i = 0; i < LINKS; i++) c.links.setColorAt(i, tone.set(RAINBOW[i % RAINBOW.length]));
    }
    scene.add(g); return c;
  };
  const names = Object.keys(KINDS), list = [];
  for (let i = 0; i < 15; i++) {                            // et dyr for cirka hver 10 meter, skiftevis lavt og højt
    const dir = i % 2 ? -1 : 1;
    list.push(make(names[i % names.length], { z: 9 + i * 10.2, y: [5.2, 8.2, 6.4, 9.4][i % 4], ax: 4.6 + (i % 3) * 0.8, az: 5 + (i % 4) * 0.8, speed: dir * (0.34 + (i % 5) * 0.05), phase: i * 2.4 }));
  }
  for (const phase of [0, Math.PI]) list.push(make('drage', { dragon: true, speed: 0.07, phase }));

  const next = new THREE.Vector3(), o = new THREE.Object3D(), p = new THREE.Vector3();
  return {
    list,
    // Tiden kommer fra uret, så alle i banen ser dyrene omtrent samme sted
    update(t, camera) {
      for (const c of list) {
        const { k, g } = c, b = t + c.beat;
        flight(c, t, g.position); flight(c, t + 0.15, next); g.lookAt(next); g.rotateZ(Math.sin(b * 0.9) * 0.15);
        // Et dyr lige foran kameraet krymper væk, så det ikke dækker for banen
        c.near = Math.min(1, Math.max(0.001, (g.position.distanceTo(camera.position) - 3) / 3)); g.scale.setScalar(k.size * c.near);
        if (c.wings) { const f = Math.sin(b * k.flap) * 0.65 + 0.2; c.wings[0].rotation.z = f; c.wings[1].rotation.z = -f; }
        if (c.tail) c.tail.rotation.y = Math.sin(b * 3.4) * 0.5;
        if (c.legs) { c.legs.rotation.x = 0.3 + Math.sin(b * 2.2) * 0.22; c.legs.rotation.z = Math.sin(b * 1.7) * 0.16; }
        if (k.pulse) { const q = Math.sin(b * 3) * 0.09; c.body.scale.set(1 + q, 1 - q, 1 + q); }
        if (!c.links) continue;
        for (let i = 0; i < LINKS; i++) {                   // kroppen følger hovedets spor
          const at = t - 0.12 - i * 0.13; flight(c, at, o.position); flight(c, at + 0.1, next); o.lookAt(next);
          o.scale.setScalar((1.25 - i * 0.06) * Math.min(1, Math.max(0.001, (p.copy(o.position).distanceTo(camera.position) - 3) / 3))); o.updateMatrix(); c.links.setMatrixAt(i, o.matrix);
        }
        c.links.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
