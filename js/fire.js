import * as THREE from '../vendor/three.min.js';
import { J } from './body.js';

// Ild på fødderne: 1 = orange, 2 = blå. Partiklerne bliver hængende i luften, så der kommer et spor efter et hop.
const COUNT = 220, FEET = [J.ftL, J.ftR];
const scale = { value: 600 };
export const setFireScale = (h) => { scale.value = h; };
export class Fire {
  constructor(scene) {
    this.level = 0; this.next = 0; this.due = 0; this.live = 0; this.old = new Float32Array(6);
    this.p = new Float32Array(COUNT * 3).fill(-99); this.v = new Float32Array(COUNT * 3); this.a = new Float32Array(COUNT * 2).fill(9); this.span = new Float32Array(COUNT);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('age', new THREE.BufferAttribute(this.a, 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { h: scale, blue: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 age; uniform float h; varying float k; varying float seed;
        void main() { k = age.x; seed = age.y; vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q;
          float size = k < 1.0 ? mix(0.34, 0.07, k) * (0.7 + 0.6 * seed) : 0.0; gl_PointSize = size * h * projectionMatrix[1][1] / max(0.1, -q.z); }`,
      fragmentShader: `uniform float blue; varying float k; varying float seed;
        void main() { if (k >= 1.0) discard; vec2 u = gl_PointCoord * 2.0 - 1.0; u.x += 0.25 * sin(u.y * 4.0 + seed * 40.0 + k * 9.0) * (1.0 - u.y); u.x *= 1.0 + 0.7 * max(0.0, -u.y);
          float d = max(0.0, 1.0 - length(u)); if (d <= 0.0) discard;
          vec3 hot = mix(vec3(1.0, 0.62, 0.16), vec3(0.3, 0.75, 1.0), blue), mid = mix(vec3(1.0, 0.25, 0.02), vec3(0.03, 0.3, 1.0), blue), end = mix(vec3(0.6, 0.04, 0.0), vec3(0.12, 0.05, 0.85), blue);
          vec3 c = k < 0.35 ? mix(hot, mid, k / 0.35) : mix(mid, end, (k - 0.35) / 0.65);
          gl_FragColor = vec4(c, pow(d, 1.4) * (1.0 - k) * 0.5); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.visible = false; this.move(scene);
  }
  move(scene) { this.scene?.remove(this.points); this.scene = scene; scene.add(this.points); this.a.fill(9); this.live = 0; }
  update(j, level, dt) {
    if (level) { this.level = level; this.mat.uniforms.blue.value = level === 2 ? 1 : 0; }
    if (!level && this.live <= 0) { this.points.visible = false; this.fresh = false; return; }
    const { p, v, a, span, old } = this; this.live = Math.max(0, this.live - dt);
    for (let i = 0; i < COUNT; i++) {
      if (a[i * 2] >= 1) continue;
      a[i * 2] += dt / span[i]; v[i * 3 + 1] += 2.2 * dt; const s = Math.exp(-3 * dt); v[i * 3] *= s; v[i * 3 + 2] *= s;
      for (let n = 0; n < 3; n++) p[i * 3 + n] += v[i * 3 + n] * dt;
    }
    if (level) {
      this.points.visible = true; this.live = 0.8; this.due += dt * (level === 2 ? 300 : 210);
      const make = Math.min(40, Math.floor(this.due)); this.due = Math.min(1, this.due - make);
      for (let m = 0; m < make; m++) {
        const f = m % 2, q = FEET[f] * 3, i = this.next = (this.next + 1) % COUNT, t = this.fresh ? Math.random() : 1;
        for (let n = 0; n < 3; n++) { p[i * 3 + n] = old[f * 3 + n] + (j[q + n] - old[f * 3 + n]) * t + (Math.random() - 0.5) * 0.13; v[i * 3 + n] = (Math.random() - 0.5) * 0.7; }
        v[i * 3 + 1] += 0.7 + Math.random() * 0.9; a[i * 2] = 0; a[i * 2 + 1] = Math.random(); span[i] = (level === 2 ? 0.45 : 0.36) + Math.random() * 0.3;
      }
    }
    FEET.forEach((k, f) => { for (let n = 0; n < 3; n++) old[f * 3 + n] = j[k * 3 + n]; }); this.fresh = true;
    this.geo.attributes.position.needsUpdate = this.geo.attributes.age.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.points); this.geo.dispose(); this.mat.dispose(); }
}
