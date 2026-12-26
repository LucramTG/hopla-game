import * as THREE from '../vendor/three.min.js';
import { blockMat } from './world.js';
import { mergeStatic } from './merge.js';
import { GRAVE, GRAVE_END } from './secret.js';

// Kirkegården bygges først, når nogen når 50 tricks i træk. view er resultatet fra buildScene.
export function buildGraveyard(view) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#101b22'); scene.fog = new THREE.FogExp2('#16262b', 0.017);
  scene.add(new THREE.HemisphereLight('#a9c9dc', '#2c3a2c', 2.3));
  const moon = new THREE.DirectionalLight('#c8dcff', 3.6); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.04;
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 26, bottom: -26, near: 1, far: 60 }); scene.add(moon, moon.target);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra });
  const earth = std('#3d3b2c'), rock = std('#6c747a', { flatShading: true }), wood = std('#2a201a', { flatShading: true }), iron = std('#14181b', { roughness: 0.6 });
  const add = (geo, mat, to = scene) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const { area } = GRAVE, holes = [...GRAVE.mats, ...GRAVE.pits];

  // Jord med huller til trampoliner og sump
  const path = (r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => new THREE.Vector2(x, -z));
  const ground = new THREE.Shape(path({ x0: -60, x1: 60, z0: area.z0 - 30, z1: area.z1 + 40 }));
  for (const h of holes) ground.holes.push(new THREE.Path(path(h)));
  add(new THREE.ExtrudeGeometry(ground, { depth: 1.8, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -1.8, 0), earth).castShadow = false;
  const swamp = std('#1d3a24', { roughness: 0.15, metalness: 0.3, emissive: '#1c5a2c', emissiveIntensity: 0.35 });
  for (const p of GRAVE.pits) add(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0).rotateX(-Math.PI / 2).translate(0, -0.62, (p.z0 + p.z1) / 2), swamp).castShadow = false;
  add(new THREE.PlaneGeometry(20, 190).rotateX(-Math.PI / 2).translate(0, -1.75, 60), iron).castShadow = false;
  view.addMats(scene, [...GRAVE.mats, ...GRAVE.blocks.filter((b) => b.mat).map((b) => ({ ...blockMat(b), raised: true }))], '#7d5fa8', '#9dffb0');

  // Gravsten: buet top, kors eller obelisk
  const arch = new THREE.Shape(); arch.moveTo(-0.55, 0); arch.lineTo(0.55, 0); arch.lineTo(0.55, 0.75); arch.absarc(0, 0.75, 0.55, 0, Math.PI, false);
  const tomb = new THREE.ExtrudeGeometry(arch, { depth: 0.3, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.15);
  for (const b of GRAVE.blocks) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    if (b.stone) { add(tomb, rock).position.set(cx, 0, cz); continue; }
    if (!b.mat) { add(box(w, b.y + 1.6, d).translate(cx, (b.y - 1.6) / 2, cz), rock); continue; }
    const t = 0.5, h = b.y + 1.6, y = (b.y - 1.6) / 2 + 0.02;                                     // ramme om dugen
    for (const [ww, dd, x, z] of [[w, t, cx, b.z0 + t / 2], [w, t, cx, b.z1 - t / 2], [t, d - 2 * t, b.x0 + t / 2, cz], [t, d - 2 * t, b.x1 - t / 2, cz]]) add(box(ww, h, dd).translate(x, y, z), rock);
  }
  const spots = Array.from({ length: 170 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (8.4 + rnd() * rnd() * 34), z: -40 + rnd() * 215 })), o = new THREE.Object3D();
  const many = (geo, mat, list, put) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((s, i) => { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); put(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
  const lean = (s, y = 0) => { o.position.set(s.x, y, s.z); o.rotation.set((rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.35); o.scale.setScalar(0.8 + rnd() * 0.7); };
  many(tomb, rock, spots.filter((_, i) => i % 3), (s) => lean(s, -0.1));
  const crosses = spots.filter((_, i) => i % 3 === 0).map((s) => ({ ...s, tilt: (rnd() - 0.5) * 0.35, k: 0.9 + rnd() * 0.6 }));
  many(box(0.2, 1.9, 0.2).translate(0, 0.9, 0), rock, crosses, (s) => { o.position.set(s.x, 0, s.z); o.rotation.z = s.tilt; o.scale.setScalar(s.k); });
  many(box(1, 0.2, 0.2).translate(0, 1.3, 0), rock, crosses, (s) => { o.position.set(s.x, 0, s.z); o.rotation.z = s.tilt; o.scale.setScalar(s.k); });
  // Smedejernshegn langs banen
  const posts = []; for (let z = area.z0; z < area.z1; z += 0.62) for (const s of [1, -1]) posts.push({ x: s * 7.35, z });
  many(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 5).translate(0, 0.85, 0), iron, posts, (s) => o.position.set(s.x, 0, s.z));
  many(new THREE.ConeGeometry(0.07, 0.24, 5).translate(0, 1.8, 0), iron, posts, (s) => o.position.set(s.x, 0, s.z));
  for (const s of [1, -1]) for (const y of [0.35, 1.45]) add(box(0.06, 0.07, area.z1 - area.z0).translate(s * 7.35, y, (area.z0 + area.z1) / 2), iron);
  // Døde træer
  const twigs = [], up = new THREE.Vector3(0, 1, 0);
  const grow = (from, dir, len, r, deep) => {
    const to = from.clone().addScaledVector(dir, len); twigs.push({ mid: from.clone().lerp(to, 0.5), dir: dir.clone(), len, r }); if (!deep) return;
    for (let i = 0; i < (deep > 2 ? 3 : 2); i++) grow(to, dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.5 - 0.1, rnd() - 0.5).multiplyScalar(1.7)).normalize(), len * (0.6 + rnd() * 0.2), r * 0.6, deep - 1);
  };
  for (let i = 0; i < 20; i++) grow(new THREE.Vector3((i % 2 ? 1 : -1) * (9.5 + rnd() * 11), -0.2, -22 + i * 9.4), new THREE.Vector3((i % 2 ? -0.16 : 0.16), 1, rnd() * 0.3 - 0.15).normalize(), 2.7 + rnd() * 1.2, 0.3, 4);
  many(new THREE.CylinderGeometry(0.62, 1, 1, 6), wood, twigs, (t) => { o.position.copy(t.mid); o.quaternion.setFromUnitVectors(up, t.dir); o.scale.set(t.r, t.len * 1.06, t.r); });

  // Måne, tågebanker og lygter
  const soft = (c0, c1) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, c0); r.addColorStop(0.4, c1); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const sprite = (map, sx, sy, x, y, z, extra) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true, ...extra })); s.scale.set(sx, sy, 1); s.position.set(x, y, z); scene.add(s); return s; };
  const sky = new THREE.Group(); scene.add(sky);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: '#d9e2cf', fog: false })); disc.position.set(-34, 46, 150); disc.lookAt(0, 0, 0); sky.add(disc);
  for (const [x, y, r] of [[-3, 2, 1.8], [2.5, 3.5, 1.1], [1.5, -3, 2.3], [-4, -3.5, 1]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: '#b9c4b2', fog: false })); c.position.set(x, y, 0.1); disc.add(c); }
  sky.add(sprite(soft('rgba(200,225,205,.5)', 'rgba(130,170,150,.13)'), 80, 80, -34, 46, 151, { fog: false, blending: THREE.AdditiveBlending }));
  const haze = soft('rgba(150,185,170,.34)', 'rgba(120,155,145,.14)');
  const banks = Array.from({ length: 34 }, (_, i) => { const h = 2.6 + rnd() * 1.6; return sprite(haze, 15 + rnd() * 9, h, 0, h * 0.42, -20 + i * 5.2, { opacity: 0.5 }); });
  const lampGlow = soft('rgba(170,255,185,.95)', 'rgba(70,190,110,.2)');
  for (let z = 4; z < GRAVE_END; z += 17) for (const s of [1, -1]) { add(new THREE.CylinderGeometry(0.05, 0.07, 2.7, 6).translate(s * 7.6, 1.35, z), iron); sprite(lampGlow, 2.4, 2.4, s * 7.6, 2.8, z, { blending: THREE.AdditiveBlending }); }
  // Udgangen: en port med lys bagved
  for (const s of [1, -1]) { add(box(1.3, 6, 1.3).translate(s * 6.2, 3, GRAVE_END), rock); add(new THREE.ConeGeometry(1.1, 1.6, 4).rotateY(Math.PI / 4).translate(s * 6.2, 6.8, GRAVE_END), rock); }
  add(box(13.6, 0.8, 0.9).translate(0, 6, GRAVE_END), rock);
  sprite(soft('rgba(255,250,225,1)', 'rgba(255,225,150,.5)'), 24, 18, 0, 3, GRAVE_END + 5, { blending: THREE.AdditiveBlending, fog: false });

  mergeStatic(scene);
  const monster = buildMonster(add, soft); scene.add(monster.group);
  return {
    scene, monster,
    update(t, focusZ, chase) {
      const z = Math.round(focusZ); moon.position.set(-12, 24, z + 14); moon.target.position.set(0, 0, z + 2); sky.position.z = focusZ;
      banks.forEach((b, i) => { b.position.x = Math.sin(t * 0.13 + i * 2.1) * 9; });
      monster.update(t, chase);
    },
  };
}

// Et højt, sultent hjorteskelet i en laset kappe, der kaster sig fremad på lange arme
function buildMonster(add, soft) {
  const group = new THREE.Group(), std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const bone = std('#cfc8ae', { flatShading: true }), dark = std('#17191d', { side: THREE.DoubleSide, flatShading: true }), red = new THREE.MeshBasicMaterial({ color: '#ff1a10', fog: false });
  const seg = (a, b, r0, r1, mat, to) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), m = add(new THREE.CylinderGeometry(r1, r0, d.length(), 7), mat, to); m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
  const body = new THREE.Group(); group.add(body);
  const cloak = new THREE.ConeGeometry(1.75, 4.2, 18, 7, true), p = cloak.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), n = Math.sin(i * 12.9) * 0.5 + Math.sin(i * 4.7) * 0.5; p.setX(i, p.getX(i) * (1 + n * 0.16)); if (y < -2) p.setY(i, y + n * 0.75); }
  cloak.computeVertexNormals(); add(cloak, dark, body).position.set(0, 2.1, -0.5);
  add(new THREE.SphereGeometry(0.85, 10, 8).scale(1.45, 0.9, 1), dark, body).position.set(0, 3.55, 0);
  for (let i = 0; i < 5; i++) { const r = add(new THREE.TorusGeometry(0.62 - i * 0.05, 0.05, 5, 14, Math.PI), bone, body); r.position.set(0, 3.35 - i * 0.28, 0.5); r.rotation.x = Math.PI / 2 - 0.2; }
  const head = new THREE.Group(); head.position.set(0, 4.3, 0.75); body.add(head);
  add(new THREE.SphereGeometry(0.5, 10, 8).scale(0.85, 0.9, 1), bone, head);
  add(new THREE.CylinderGeometry(0.17, 0.36, 1.05, 7).rotateX(Math.PI / 2 + 0.22), bone, head).position.set(0, -0.2, 0.72);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.36, 0.1); head.add(jaw); add(new THREE.CylinderGeometry(0.1, 0.25, 1.05, 6).rotateX(Math.PI / 2), bone, jaw).position.z = 0.55;
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
    add(new THREE.ConeGeometry(0.045, 0.26, 4).rotateX(Math.PI), bone, head).position.set(s * (0.25 - i * 0.02), -0.46 - i * 0.03, 0.4 + i * 0.14);
    add(new THREE.ConeGeometry(0.04, 0.2, 4), bone, jaw).position.set(s * (0.2 - i * 0.02), 0.14, 0.35 + i * 0.13);
  }
  const shine = soft('rgba(255,70,40,.95)', 'rgba(255,10,0,.22)');
  for (const s of [1, -1]) {
    add(new THREE.SphereGeometry(0.115, 8, 8), red, head).position.set(s * 0.24, 0.1, 0.4);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: shine, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.scale.set(1.2, 1.2, 1); g.position.set(s * 0.24, 0.1, 0.52); head.add(g);
    seg([s * 0.25, 0.3, 0], [s * 0.8, 1.15, -0.2], 0.1, 0.075, bone, head); seg([s * 0.8, 1.15, -0.2], [s * 1.35, 1.75, 0.05], 0.075, 0.05, bone, head); seg([s * 1.35, 1.75, 0.05], [s * 1.3, 2.4, 0.2], 0.05, 0.01, bone, head);
    seg([s * 0.6, 0.85, -0.12], [s * 0.45, 1.6, 0.15], 0.06, 0.01, bone, head); seg([s * 0.8, 1.15, -0.2], [s * 0.85, 1.95, -0.1], 0.06, 0.01, bone, head); seg([s * 1.35, 1.75, 0.05], [s * 1.85, 2.1, 0.2], 0.05, 0.01, bone, head);
  }
  const arms = [1, -1].map((s) => {
    const arm = new THREE.Group(), fore = new THREE.Group(); arm.position.set(s * 1.1, 3.6, 0.2); body.add(arm); fore.position.set(s * 0.55, -1.6, 0.2); arm.add(fore);
    seg([0, 0, 0], [s * 0.55, -1.6, 0.2], 0.2, 0.13, dark, arm); seg([0, 0, 0], [0, -1.75, 0.7], 0.13, 0.09, dark, fore);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.15; seg([x * 0.6, -1.75, 0.7], [x * 1.7, -1.95, 1.2], 0.05, 0.035, bone, fore); seg([x * 1.7, -1.95, 1.2], [x * 2, -2.25, 1.5], 0.035, 0.004, bone, fore); }
    return { arm, fore };
  });
  return {
    group,
    update(t, chase) {
      const run = chase.t > chase.wait, rise = Math.min(1, chase.t / 1.8), w = t * (run ? 7.5 : 1.5), near = Math.max(0, 1 - (chase.gap ?? 20) / 9);
      group.position.set(Math.sin(t * 0.9) * (run ? 1.1 : 0), -5.5 * (1 - rise) ** 2 + (run ? Math.abs(Math.sin(w)) * 0.45 : 0), chase.z);
      body.rotation.set(run ? 0.3 + Math.sin(w * 2) * 0.05 : 0, 0, Math.sin(w) * 0.07); head.rotation.set((run ? -0.28 : -0.1) - near * 0.15, Math.sin(t * 2.3) * 0.12, Math.sin(t * 3.1) * 0.12);
      jaw.rotation.x = 0.25 + Math.abs(Math.sin(t * (run ? 6 : 2))) * 0.35 + near * 0.25;
      arms.forEach(({ arm, fore }, i) => { const k = Math.sin(w + i * Math.PI); arm.rotation.x = run ? -0.95 + k * 0.75 : -0.35 + k * 0.1; fore.rotation.x = run ? -0.5 - k * 0.4 : -0.25; });
    },
  };
}
