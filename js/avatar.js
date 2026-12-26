import * as THREE from '../vendor/three.min.js';
import { J, N } from './body.js';
import { ITEMS, cleanWear } from './shop.js';
import { buildItem } from './wear.js';

export const PALETTE = {
  skin: ['#f6cfae', '#e3ac82', '#b97a50', '#7d4d31'],
  hair: ['#1d1a1f', '#5a3420', '#d9a441', '#c4482a'],
  shirt: ['#f0202d', '#2f7bff', '#ffc21a', '#18b87a', '#f5f7ff', '#ff6fae'],
  shorts: ['#2350b8', '#14203c', '#f0202d', '#f5f7ff'],
};
export const LOOK_KEYS = Object.keys(PALETTE);
// Udseende plus tilbehør, sådan som det sendes til de andre
export const cleanOutfit = (l) => [...cleanLook(l), ...cleanWear(Array.isArray(l) ? l.slice(4) : null)];
export const cleanLook = (l) => LOOK_KEYS.map((k, i) => (Number.isInteger(l?.[i]) && l[i] >= 0 && l[i] < PALETTE[k].length ? l[i] : 0));

const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12);
const GEO = {
  torso: cap(0.15, 0.3).scale(1.28, 1, 0.82), hips: cap(0.135, 0.06).scale(1.25, 1, 0.9),
  neck: cap(0.05, 0.1), head: new THREE.SphereGeometry(0.135, 20, 16).scale(0.93, 1.12, 1),
  hair: new THREE.SphereGeometry(0.146, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.96, 1.1, 1.03),
  eye: new THREE.SphereGeometry(0.017, 8, 8), upper: cap(0.05, 0.24), sleeve: cap(0.066, 0.1), fore: cap(0.042, 0.23), hand: new THREE.SphereGeometry(0.055, 10, 8),
  thigh: cap(0.075, 0.33), short: cap(0.096, 0.2), shin: cap(0.055, 0.36), foot: cap(0.047, 0.13).rotateX(Math.PI / 2).translate(0, -0.03, 0.06),
};
const EYE = new THREE.MeshBasicMaterial({ color: '#17131a' });
const Y = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
const X1 = new THREE.Vector3(), Y1 = new THREE.Vector3(), Z1 = new THREE.Vector3(), M = new THREE.Matrix4();

function label(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.font = '700 52px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,14,32,.85)'; g.fillStyle = '#fff';
  g.strokeText(text, 256, 50); g.fillText(text, 256, 50);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false })); s.scale.set(2.4, 0.45, 1);
  return s;
}

export class Avatar {
  constructor(scene, name, look) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.j = new Float32Array(N * 3);
    const col = Object.fromEntries(LOOK_KEYS.map((k, i) => [k, new THREE.MeshStandardMaterial({ color: PALETTE[k][look[i]], roughness: 0.72 })]));
    this.mats = Object.values(col);
    const mk = (geo, mat, parent = this.group) => { const m = new THREE.Mesh(GEO[geo], mat); m.castShadow = true; parent.add(m); return m; };
    this.torso = mk('torso', col.shirt); this.hips = mk('hips', col.shorts); this.neck = mk('neck', col.skin);
    this.head = new THREE.Group(); this.group.add(this.head); mk('head', col.skin, this.head);
    const hair = mk('hair', col.hair, this.head); hair.rotation.x = -0.32; hair.position.y = 0.012;
    for (const s of [1, -1]) { const e = mk('eye', EYE, this.head); e.position.set(s * 0.045, 0.01, 0.127); }
    this.limbs = [];
    for (const [sh, el, ha, hi, kn, ft] of [[J.shL, J.elL, J.haL, J.hipL, J.knL, J.ftL], [J.shR, J.elR, J.haR, J.hipR, J.knR, J.ftR]]) {
      const add = (geo, mat, from, to, t = 0.5) => this.limbs.push([mk(geo, mat), from, to, t]);
      add('upper', col.skin, sh, el); add('sleeve', col.shirt, sh, el, 0.28); add('fore', col.skin, el, ha); add('hand', col.skin, el, ha, 1.08);
      add('thigh', col.skin, hi, kn); add('short', col.shorts, hi, kn, 0.38); add('shin', col.skin, kn, ft);
    }
    this.feet = [[mk('foot', col.skin), J.knL, J.ftL], [mk('foot', col.skin), J.knR, J.ftR]];
    if (name) { this.label = label(name); this.group.add(this.label); }
    this.worn = []; this.wear(look.slice(4));
  }
  // Tre tal: hat, ansigt og ryg, se packWear i shop.js
  wear(list) {
    for (const g of this.worn) { g.removeFromParent(); g.traverse((o) => o.geometry?.dispose()); }
    this.worn = cleanWear(list).flatMap((n, i) => { if (!n) return []; const g = buildItem(ITEMS[n - 1].id); (i === 2 ? this.torso : this.head).add(g); return [g]; });
  }
  move(scene) { this.scene.remove(this.group); this.scene = scene; scene.add(this.group); }
  basis(obj) { M.makeBasis(X1, Y1, Z1); obj.quaternion.setFromRotationMatrix(M); }
  update(j) {
    this.j.set(j);
    const v = (o, i) => o.fromArray(j, i * 3);
    const hx = (j[J.hipL * 3] + j[J.hipR * 3]) / 2, hy = (j[J.hipL * 3 + 1] + j[J.hipR * 3 + 1]) / 2, hz = (j[J.hipL * 3 + 2] + j[J.hipR * 3 + 2]) / 2;
    v(a, J.shL); v(b, J.shR); X1.subVectors(a, b).normalize(); a.add(b).multiplyScalar(0.5);
    Y1.set(a.x - hx, a.y - hy, a.z - hz).normalize(); Z1.crossVectors(X1, Y1).normalize(); X1.crossVectors(Y1, Z1);
    this.torso.position.set(hx, hy, hz).lerp(a, 0.6); this.basis(this.torso);
    this.hips.position.set(hx, hy, hz).addScaledVector(Y1, 0.02); this.basis(this.hips);
    d.copy(X1); v(b, J.head); this.head.position.copy(b); this.neck.position.lerpVectors(a, b, 0.42);
    Y1.subVectors(b, a).normalize(); this.neck.quaternion.setFromUnitVectors(Y, Y1);
    Z1.crossVectors(d, Y1).normalize(); X1.crossVectors(Y1, Z1); this.basis(this.head);
    const fx = Z1.x, fy = Z1.y, fz = Z1.z;
    for (const [m, i, k, t] of this.limbs) { v(a, i); v(b, k); m.position.lerpVectors(a, b, t); m.quaternion.setFromUnitVectors(Y, d.subVectors(b, a).normalize()); }
    for (const [m, i, k] of this.feet) {
      v(a, i); v(b, k); Y1.subVectors(a, b).normalize(); Z1.set(fx, fy, fz).addScaledVector(Y1, -(fx * Y1.x + fy * Y1.y + fz * Y1.z));
      if (Z1.lengthSq() < 0.01) Z1.set(Y1.y, -Y1.x, 0.01);
      Z1.normalize(); X1.crossVectors(Y1, Z1); m.position.copy(b); this.basis(m);
    }
    const t = performance.now() / 1000; for (const g of this.worn) g.userData.tick?.(t);
    if (this.label) this.label.position.set(j[0], Math.max(j[1], hy) + (this.worn.length ? 0.78 : 0.5), j[2]);
  }
  dispose() {
    this.wear(null); this.scene.remove(this.group); this.mats.forEach((m) => m.dispose());
    if (this.label) { this.label.material.map.dispose(); this.label.material.dispose(); }
  }
}
