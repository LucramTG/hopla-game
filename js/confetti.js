import * as THREE from '../vendor/three.min.js';
import { HALL } from './world.js';

// Konfetti i hele hallen: halvdelen drysser ned over banen, resten skydes op fra siderne omkring spilleren
const COUNT = 2600, LIFE = 9, COLORS = ['#ff2b3d', '#ffc21a', '#2f7bff', '#18d18a', '#ff6fae', '#ffffff', '#a35bff'].map((c) => new THREE.Color(c));
export function buildConfetti(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.27), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), COUNT), o = new THREE.Object3D(), bits = [];
  for (let i = 0; i < COUNT; i++) { mesh.setColorAt(i, COLORS[i % COLORS.length]); bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, w: 0, s: 0, wait: 0, floor: 0 }); }
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); let t = LIFE;
  return {
    mesh,
    fire(x, z) {
      t = 0; mesh.visible = true;
      bits.forEach((b, i) => {
        const side = i % 4 < 2 ? 1 : -1; b.a = Math.random() * 6.3; b.w = 3 + Math.random() * 8; b.s = Math.random() * 6.3; b.floor = 0.05 + Math.random() * 0.05;
        if (i % 2) { b.p.set((Math.random() * 2 - 1) * 8.7, 13 + Math.random() * 2, HALL.z0 + Math.random() * (HALL.z1 - HALL.z0)); b.v.set(0, -1, 0); b.wait = Math.random() * 3.5; }
        else { b.p.set(side * 8.6, 1.2, z + (Math.floor(i / 4) % 7 - 3) * 3.2); b.v.set(-side * (2 + Math.random() * 9), 9 + Math.random() * 10, (Math.random() - 0.5) * 7); b.wait = (Math.floor(i / 4) % 3) * 0.55; }
      });
    },
    stop() { t = LIFE; mesh.visible = false; },
    update(dt) {
      if (t >= LIFE) { mesh.visible = false; return; }
      t += dt; const fade = Math.min(1, (LIFE - t) / 1.2);
      bits.forEach((b, i) => {
        if (b.wait > t) o.scale.setScalar(0);
        else {
          if (b.p.y > b.floor) {
            const k = Math.exp(-1.5 * dt); b.v.x = b.v.x * k + Math.sin(b.s + t * 3) * 1.6 * dt; b.v.z = b.v.z * k + Math.cos(b.s + t * 2.4) * 1.6 * dt; b.v.y = Math.max(-2.6, b.v.y * k - 7 * dt); b.p.addScaledVector(b.v, dt); b.a += b.w * dt;
            b.p.x = Math.min(8.8, Math.max(-8.8, b.p.x));
          } else b.p.y = b.floor;
          o.scale.setScalar(Math.max(0, fade));
        }
        o.position.copy(b.p); if (b.p.y <= b.floor) o.rotation.set(-Math.PI / 2, 0, b.s); else o.rotation.set(b.a, b.s, b.a * 0.6); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
