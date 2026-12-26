import * as THREE from '../vendor/three.min.js';
import { HALL } from './world.js';

export const STAND = { x: HALL.x1 + 0.15, y: 3.3, rows: 6, depth: 1.2, rise: 0.78 };
STAND.outer = STAND.x + STAND.rows * STAND.depth;

// Én tilskuer. Del 0 = trøje, 1 = hud, 2 = mørkt. "lift" er positionen med armene i vejret.
function person() {
  const pos = [], nor = [], part = [], lift = [];
  const add = (geo, p, up) => {
    const g = geo.index ? geo.toNonIndexed() : geo, h = up ? up(g.clone()) : g, a = g.attributes.position, n = g.attributes.normal, b = h.attributes.position;
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); lift.push(b.getX(i), b.getY(i), b.getZ(i)); part.push(p); }
  };
  add(new THREE.CylinderGeometry(0.15, 0.13, 0.6, 5, 1, true).translate(0, 0.3, 0), 2);
  add(new THREE.CylinderGeometry(0.16, 0.2, 0.56, 6, 1, true).scale(1.15, 1, 0.75).translate(0, 0.86, 0), 0);
  add(new THREE.SphereGeometry(0.185, 6, 4).translate(0, 1.33, 0), 1);
  add(new THREE.SphereGeometry(0.2, 6, 2, 0, Math.PI * 2, 0, Math.PI * 0.48).rotateX(-0.55).translate(0, 1.35, -0.015), 2);
  for (const s of [1, -1]) {
    const arm = () => new THREE.BoxGeometry(0.09, 0.52, 0.09).translate(0, -0.26, 0);
    const g = arm().rotateX(-0.5).rotateZ(s * 0.2).translate(s * 0.22, 1.08, 0);
    add(g, 1, () => arm().rotateZ(s * (Math.PI - 0.55)).translate(s * 0.22, 1.08, 0).toNonIndexed());
  }
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('lift', f(lift, 3)); g.setAttribute('part', f(part, 1));
  return g;
}

const SHIRTS = ['#f0202d', '#f0202d', '#f5f7ff', '#2f7bff', '#ffc21a', '#18b87a', '#ff6fae', '#8fb4ff'], SKINS = ['#f6cfae', '#e3ac82', '#b97a50', '#7d4d31'];
export function buildCrowd(scene) {
  const uni = { time: { value: 0 }, cheer: { value: 0 } }, base = person(), len = HALL.z1 - HALL.z0;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: uni.time, uCheer: uni.cheer });
    s.vertexShader = 'attribute vec3 lift; attribute float part; attribute float phase; attribute vec3 skin; uniform float uTime; uniform float uCheer;\n' + s.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\n if (part > 1.5) vColor.rgb = vec3(0.025, 0.03, 0.06); else if (part > 0.5) vColor.rgb = skin;')
      .replace('#include <begin_vertex>', `float ex = uCheer * (0.45 + 0.55 * fract(phase * 7.31)), up = smoothstep(0.12, 0.45, ex);
        vec3 transformed = mix(position, lift, up);
        transformed.x += (lift.y - position.y) * up * sin(uTime * 9.0 + phase * 40.0) * 0.14;
        transformed.y += abs(sin(uTime * (4.0 + 3.0 * fract(phase * 3.7)) + phase * 6.283)) * (0.025 + 0.34 * ex);`);
  };
  const o = new THREE.Object3D(), color = new THREE.Color(), chunk = len / 7;
  // Delt i stykker, så tilskuere uden for billedet ikke tegnes
  for (const side of [1, -1]) for (let c = 0; c < 7; c++) {
    const spots = [];
    for (let r = 0; r < STAND.rows; r++) for (let z = HALL.z0 + c * chunk + 0.5 + (r % 2) * 0.45; z < HALL.z0 + (c + 1) * chunk; z += 0.95) if (Math.random() > 0.12) spots.push([r, z]);
    const g = base.clone(), m = new THREE.InstancedMesh(g, mat, spots.length), phase = new Float32Array(spots.length), skin = new Float32Array(spots.length * 3);
    spots.forEach(([r, z], i) => {
      o.position.set(side * (STAND.x + (r + 0.5) * STAND.depth), STAND.y + r * STAND.rise, z + (Math.random() - 0.5) * 0.2);
      o.rotation.y = -side * Math.PI / 2 + (Math.random() - 0.5) * 0.5; const k = 0.85 + Math.random() * 0.25; o.scale.setScalar(k); o.updateMatrix();
      m.setMatrixAt(i, o.matrix); m.setColorAt(i, color.set(SHIRTS[(Math.random() * SHIRTS.length) | 0]));
      phase[i] = Math.random(); color.set(SKINS[(Math.random() * SKINS.length) | 0]).toArray(skin, i * 3);
    });
    g.setAttribute('phase', new THREE.InstancedBufferAttribute(phase, 1)); g.setAttribute('skin', new THREE.InstancedBufferAttribute(skin, 3));
    m.computeBoundingSphere(); scene.add(m);
  }
  let level = 0;
  return {
    cheer(v) { level = Math.min(1.25, Math.max(level, v)); },
    update(t, dt) { level *= Math.exp(-dt * 0.75); uni.time.value = t; uni.cheer.value += (Math.min(1, level) - uni.cheer.value) * (1 - Math.exp(-dt * 9)); },
  };
}
