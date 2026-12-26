import * as THREE from '../vendor/three.min.js';


// Tilbehørets udseende. Hatte og ansigter sidder i hovedets koordinater (radius ca. 0,14, næsen mod +z), rygting i overkroppens.
const cache = new Map(), mat = (color, extra = {}) => { const k = color + JSON.stringify(extra); if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra })); return cache.get(k); };
const glow = (color) => mat(color, { emissive: color, emissiveIntensity: 1.6 }), GOLD = ['#ffc93d', { metalness: 0.55, roughness: 0.28, emissive: '#7a4a00', emissiveIntensity: 0.5 }];
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
const cyl = (a, b, h, n = 20, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ring = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 28, arc), dome = (r) => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
const both = (f) => { f(1); f(-1); };
const horn = (g, m, pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), geo = new THREE.TubeGeometry(c, 12, r, 7), p = geo.attributes.position, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 8) / 12; c.getPointAt(t, q); const k = 1 - t * 0.93; p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); } geo.computeVertexNormals(); put(g, geo, m); };
// En vinge tegnes flad og hængsles ved ryggen, så den kan baske
const wings = (g, points, m, scale, flap) => {
  const s = new THREE.Shape(); points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * scale, y * scale)); const geo = new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), sides = [];
  both((k) => { const w = new THREE.Group(); w.position.set(k * 0.05, 0.06, -0.15); w.scale.x = k; put(w, geo, m); g.add(w); sides.push([w, k]); });
  g.userData.tick = (t) => sides.forEach(([w, k]) => { w.rotation.y = k * (0.35 + Math.sin(t * flap) * 0.28); });
};
const BUILD = {
  party(g) { put(g, cone(0.1, 0.27), mat('#ff3b8d'), 0, 0.26); [0.17, 0.23, 0.29].forEach((y, i) => put(g, ring(0.082 - i * 0.024, 0.01), mat(['#ffe04a', '#4ad9ff', '#7dff6a'][i]), 0, y, 0, Math.PI / 2)); put(g, ball(0.035), mat('#ffe04a'), 0, 0.4); },
  bunny(g) { both((s) => { put(g, new THREE.CapsuleGeometry(0.035, 0.2, 4, 10).scale(1, 1, 0.55), mat('#f7f3ef'), s * 0.06, 0.29, 0, 0, 0, -s * 0.16); put(g, new THREE.CapsuleGeometry(0.018, 0.16, 4, 8).scale(1, 1, 0.4), mat('#ff9fc0'), s * 0.06, 0.29, 0.016, 0, 0, -s * 0.16); }); put(g, ring(0.15, 0.012, Math.PI), mat('#ff6fae')); },
  tophat(g) { const m = mat('#17151d'); put(g, cyl(0.24, 0.24, 0.018, 28), m, 0, 0.115); put(g, cyl(0.155, 0.14, 0.24, 28), m, 0, 0.24); put(g, cyl(0.145, 0.143, 0.045, 28), mat('#e8111f'), 0, 0.146); },
  viking(g) { put(g, dome(0.158), mat('#9aa4b2', { metalness: 0.6, roughness: 0.35 }), 0, 0.03); put(g, ring(0.157, 0.016), mat(...GOLD), 0, 0.045, 0, Math.PI / 2); both((s) => horn(g, mat('#f3e8cf'), [[s * 0.14, 0.08, 0], [s * 0.25, 0.11, 0], [s * 0.28, 0.25, 0.02]], 0.038)); },
  crown(g) { const m = mat(...GOLD); put(g, cyl(0.15, 0.142, 0.075, 24, true), mat('#ffc93d', { ...GOLD[1], side: THREE.DoubleSide }), 0, 0.135); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; put(g, cone(0.034, 0.1, 5), m, Math.sin(a) * 0.148, 0.215, Math.cos(a) * 0.148); put(g, ball(0.016, 8, 6), glow(['#ff2b3d', '#2f9bff'][i % 2]), Math.sin(a) * 0.152, 0.135, Math.cos(a) * 0.152); } },
  wizard(g) { const m = mat('#3b2a9c'); put(g, cyl(0.26, 0.26, 0.016, 28), m, 0, 0.11); put(g, cone(0.15, 0.32, 22), m, 0, 0.27); put(g, cone(0.05, 0.17, 14), m, 0, 0.44, -0.035, -0.5); put(g, cyl(0.136, 0.15, 0.04, 22), mat(...GOLD), 0, 0.135); for (let i = 0; i < 6; i++) { const a = i * 1.05, y = 0.19 + (i % 3) * 0.055, r = 0.15 * (1 - (y - 0.11) / 0.32); put(g, new THREE.OctahedronGeometry(0.018), glow('#ffe04a'), Math.sin(a) * r, y, Math.cos(a) * r); } },
  cap(g) { put(g, dome(0.158), mat('#2f7bff'), 0, 0.035); put(g, cyl(0.12, 0.12, 0.014, 22).scale(1, 1, 1.05), mat('#1b4fb5'), 0, 0.05, 0.13, 0.12); put(g, ball(0.016), mat('#ffffff'), 0, 0.195); },
  cowboy(g) { const m = mat('#8a5528'), b = cyl(0.27, 0.27, 0.016, 30), p = b.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 4.2 * Math.abs(p.getX(i)) ** 2.6); b.computeVertexNormals(); put(g, b, m, 0, 0.1); put(g, cyl(0.105, 0.145, 0.16, 22), m, 0, 0.185); put(g, cyl(0.139, 0.147, 0.03, 22), mat('#2a1710'), 0, 0.125); },
  propeller(g) { ['#ff2b3d', '#ffc21a', '#2f7bff', '#18d18a'].forEach((c, i) => put(g, new THREE.SphereGeometry(0.158, 8, 10, i * Math.PI / 2, Math.PI / 2, 0, Math.PI / 2), mat(c), 0, 0.035)); put(g, cyl(0.01, 0.01, 0.07, 6), mat('#333b4d'), 0, 0.22); const r = new THREE.Group(); r.position.y = 0.26; g.add(r); both((s) => put(r, box(0.15, 0.008, 0.045), mat('#ffc21a'), s * 0.08, 0, 0, s * 0.35)); g.userData.tick = (t) => { r.rotation.y = t * 11; }; },
  horns(g) { both((s) => horn(g, mat('#c4101c'), [[s * 0.075, 0.12, 0.05], [s * 0.13, 0.2, 0.06], [s * 0.115, 0.29, 0.03]], 0.03)); },
  halo(g) { const h = put(g, ring(0.13, 0.016), glow('#ffe68a'), 0, 0.29, 0, Math.PI / 2 - 0.15); g.userData.tick = (t) => { h.position.y = 0.29 + Math.sin(t * 2.2) * 0.012; }; },
  antlers(g) { const m = mat('#cfc8ae'); both((s) => { horn(g, m, [[s * 0.06, 0.11, 0], [s * 0.19, 0.26, -0.03], [s * 0.3, 0.36, 0], [s * 0.28, 0.52, 0.03]], 0.024); horn(g, m, [[s * 0.15, 0.21, -0.02], [s * 0.12, 0.31, 0.03], [s * 0.13, 0.4, 0.05]], 0.016); horn(g, m, [[s * 0.27, 0.33, 0], [s * 0.36, 0.38, 0.03], [s * 0.41, 0.47, 0.03]], 0.015); }); },
  glasses(g) { const m = mat('#b3262e'); both((s) => { put(g, ring(0.034, 0.006), m, s * 0.046, 0.012, 0.142); put(g, box(0.006, 0.008, 0.14), m, s * 0.112, 0.015, 0.075, 0, -s * 0.3); }); put(g, box(0.026, 0.007, 0.007), m, 0, 0.018, 0.146); },
  shades(g) { const m = mat('#08090d', { roughness: 0.12, metalness: 0.5 }); both((s) => { put(g, box(0.08, 0.05, 0.014), m, s * 0.047, 0.01, 0.142, 0, s * 0.16); put(g, box(0.008, 0.012, 0.14), m, s * 0.114, 0.022, 0.07, 0, -s * 0.28); }); put(g, box(0.03, 0.012, 0.012), m, 0, 0.025, 0.148); },
  laser(g) { both((s) => { put(g, ball(0.025), glow('#21f3ff'), s * 0.045, 0.01, 0.127); const b = put(g, cone(0.02, 0.17, 10), mat('#21f3ff', { transparent: true, opacity: 0.35, emissive: '#21f3ff', emissiveIntensity: 1.2, depthWrite: false }), s * 0.05, 0.01, 0.22, Math.PI / 2); b.castShadow = false; }); },
  clown(g) { put(g, ball(0.034), mat('#ff1522', { roughness: 0.25 }), 0, -0.025, 0.15); },
  tash(g) { both((s) => horn(g, mat('#2b1a12'), [[0, -0.052, 0.142], [s * 0.04, -0.062, 0.142], [s * 0.085, -0.036, 0.125], [s * 0.1, -0.012, 0.115]], 0.017)); },
  ninja(g) { const m = mat('#14161d', { side: THREE.DoubleSide }); put(g, new THREE.SphereGeometry(0.142, 22, 8, 0, Math.PI * 2, Math.PI * 0.53, Math.PI * 0.42).scale(0.95, 1.12, 1.03), m); put(g, cyl(0.139, 0.142, 0.045, 24, true), mat('#d3122a', { side: THREE.DoubleSide }), 0, 0.075, 0); both((s) => put(g, box(0.028, 0.15, 0.008), mat('#d3122a'), s * 0.022, 0.01, -0.155, 0.25, 0, s * 0.2)); },
  backpack(g) { put(g, box(0.25, 0.3, 0.13), mat('#ff7a1a'), 0, -0.03, -0.19); put(g, box(0.19, 0.12, 0.05), mat('#c9540a'), 0, -0.1, -0.27); put(g, box(0.255, 0.05, 0.135), mat('#c9540a'), 0, 0.1, -0.19); both((s) => put(g, box(0.035, 0.3, 0.02), mat('#5a2a0c'), s * 0.09, 0.01, 0.13)); },
  cape(g) { const c = new THREE.PlaneGeometry(0.44, 0.78, 8, 10).translate(0, -0.39, 0), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const y = -p.getY(i) / 0.78; p.setX(i, p.getX(i) * (0.8 + y * 0.6)); p.setZ(i, Math.sin(p.getX(i) * 22) * 0.02 * y); } c.computeVertexNormals(); const w = put(g, c, mat('#e01224', { side: THREE.DoubleSide }), 0, 0.19, -0.14, 0.18); put(g, ball(0.024), mat(...GOLD), 0, 0.17, 0.125); g.userData.tick = (t) => { w.rotation.x = 0.24 + Math.sin(t * 3.1) * 0.09; }; },
  angel(g) { wings(g, [[0, 0], [0.12, 0.2], [0.36, 0.38], [0.66, 0.4], [0.62, 0.27], [0.66, 0.22], [0.54, 0.12], [0.57, 0.05], [0.43, -0.02], [0.44, -0.1], [0.28, -0.12], [0.24, -0.22], [0.08, -0.12]], mat('#fbfbff', { emissive: '#8fa0d8', emissiveIntensity: 0.25, side: THREE.DoubleSide }), 1, 4); },
  dragon(g) { wings(g, [[0, 0], [0.14, 0.3], [0.42, 0.52], [0.8, 0.36], [0.6, 0.2], [0.58, 0.02], [0.42, 0.06], [0.34, -0.14], [0.2, -0.02], [0.06, -0.16]], mat('#7a1fd1', { emissive: '#3a0a78', emissiveIntensity: 0.5, side: THREE.DoubleSide }), 1, 5); },
  balloon(g) { const b = new THREE.Group(); b.position.set(0.05, 0.1, -0.14); g.add(b); put(b, cyl(0.004, 0.004, 0.85, 5), mat('#e9ecf8'), 0, 0.425); put(b, ball(0.17, 20, 16).scale(1, 1.18, 1), mat('#ff2b3d', { roughness: 0.18 }), 0, 1.02); put(b, cone(0.03, 0.04, 8), mat('#ff2b3d'), 0, 0.81); g.userData.tick = (t) => { b.rotation.set(-0.12 + Math.sin(t * 1.3) * 0.08, 0, Math.sin(t * 1.7) * 0.1); }; },
  jetpack(g) { const f = []; both((s) => { put(g, cyl(0.065, 0.07, 0.3, 16), mat('#c9d1de', { metalness: 0.6, roughness: 0.3 }), s * 0.08, 0, -0.2); put(g, cone(0.065, 0.09, 16), mat('#e8111f'), s * 0.08, 0.195, -0.2); put(g, cyl(0.035, 0.055, 0.05, 14), mat('#333b4d'), s * 0.08, -0.175, -0.2); const q = put(g, cone(0.045, 0.2, 10), glow('#ff8a1a'), s * 0.08, -0.29, -0.2, Math.PI); q.castShadow = false; f.push(q); }); g.userData.tick = (t) => f.forEach((q, i) => { q.scale.y = 1 + Math.sin(t * 27 + i * 2) * 0.28; }); },
};
export function buildItem(id) { const g = new THREE.Group(); BUILD[id]?.(g); return g; }
const free = (g) => g.traverse((o) => o.geometry?.dispose());

// Lille billede af en vare til butikken
export async function thumbnail(renderer, item, size = 200) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20), g = buildItem(item.id), rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  scene.add(new THREE.HemisphereLight('#ffffff', '#7078a0', 2.6)); const l = new THREE.DirectionalLight('#ffffff', 2.4); l.position.set(1, 2, 3); scene.add(l, g); g.userData.tick?.(0.4);
  if (item.slot !== 'back') put(g, ball(0.133, 24, 18).scale(0.93, 1.12, 1), mat('#c9a184'));
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2, back = item.slot === 'back' && !['balloon'].includes(item.id), a = item.slot === 'face' ? 0.35 : 0.5;
  cam.position.set(c.x + Math.sin(a) * r * 3.7, c.y + r * 0.7, c.z + Math.cos(a) * r * 3.7 * (back ? -1 : 1)); cam.lookAt(c);
  // Shaderne oversættes i baggrunden, og pixels hentes uden at vente på grafikkortet
  renderer.setRenderTarget(rt); const ready = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); await ready;
  const px = new Uint8Array(size * size * 4), old = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.setClearAlpha(old); await renderer.readRenderTargetPixelsAsync(rt, 0, 0, size, size, px);
  const e = document.createElement('canvas'); e.width = e.height = size; const x = e.getContext('2d'), d = x.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let i = 0; i < size; i++) { const s = ((size - 1 - y) * size + i) * 4, t = (y * size + i) * 4, k = px[s + 3] / 255; for (let n = 0; n < 3; n++) d.data[t + n] = k ? 255 * Math.min(1, px[s + n] / 255 / k) ** (1 / 2.2) : 0; d.data[t + 3] = px[s + 3]; }
  x.putImageData(d, 0, 0); rt.dispose(); free(g); return e.toDataURL();
}
