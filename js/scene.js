import * as THREE from '../vendor/three.min.js';
import { HALL, MAPS, SLOPE_X, SLOPE, FOAM, FINISH, blockMat } from './world.js';
import { buildCrowd, STAND } from './crowd.js';
import { buildCreatures } from './creatures.js';
import { mergeStatic } from './merge.js';
import { POSES, joints, J, N } from './body.js';

const RED = '#e8111f', NAVY = '#12203f', WHITE = '#ffffff';
export const DENTS = 12;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildScene(canvas, flock) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b1530'); scene.fog = new THREE.Fog('#101d3f', 35, 125);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 220);

  const hemi = new THREE.HemisphereLight('#dbe6ff', '#4a3550', 1.9); scene.add(hemi); let root = scene;
  const sun = new THREE.DirectionalLight('#fff3e2', 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 24, bottom: -24, near: 1, far: 50 });
  scene.add(sun, sun.target);

  const redMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: '#0a1022', roughness: 1 });
  const mesh = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = shadow; root.add(m); return m; };

  mesh(new THREE.PlaneGeometry(18, 180).rotateX(-Math.PI / 2).translate(0, -1.6, 80), dark, false);
  const rounded = (w, h, d, r = 0.14, hole = 0) => {
    const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    if (hole) { const a = w / 2 - hole + r, b = d / 2 - hole + r; s.holes.push(new THREE.Path([[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => new THREE.Vector2(u, v)))); }
    return new THREE.ExtrudeGeometry(s, { depth: h - r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4 }).rotateX(-Math.PI / 2);
  };

  // Trampolindug, der giver efter i en vertex shader
  const dents = { value: Array.from({ length: DENTS }, () => new THREE.Vector4(0, -99, 0, 0)) };
  const weave = canvasTex(128, 128, (g) => {
    g.fillStyle = '#27385e'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 8) { g.fillStyle = 'rgba(150,175,235,.10)'; g.fillRect(i, 0, 3, 128); g.fillStyle = 'rgba(4,8,24,.20)'; g.fillRect(0, i, 128, 3); }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const cloth = (extra) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, ...extra });
    m.onBeforeCompile = (s) => {
      s.uniforms.dents = dents;
      s.vertexShader = `attribute float pin; uniform vec4 dents[${DENTS}];\n` + s.vertexShader
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; float sink = 0.0;
          for (int i = 0; i < ${DENTS}; i++) { vec4 q = dents[i]; if (q.w > 0.0 && abs(q.y - position.y) < 1.2) {
            vec2 r = position.xz - q.xz; float e = q.w * exp(-dot(r, r) * 0.55) * pin; sink = max(sink, e); objectNormal.xz -= r * 1.1 * e; } }
          objectNormal = normalize(objectNormal);`)
        .replace('#include <begin_vertex>', 'vec3 transformed = position - normal * sink;');
    };
    return m;
  };
  const clothMat = cloth({ map: weave }), lineMat = cloth({ color: WHITE, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const pins = (geo, test) => {
    const p = geo.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = Math.min(1, test(p.getX(i), p.getZ(i)) / 0.9);
    geo.setAttribute('pin', new THREE.BufferAttribute(a, 1)); return geo;
  };
  const edge = (m) => (x, z) => Math.max(0, Math.min(x - m.x0, m.x1 - x, z - m.z0, m.z1 - z));
  const addMat = (m, i, clothM = clothMat, lineM = lineMat, to = scene) => {
    const w = m.x1 - m.x0, h = m.z1 - m.z0, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2, y = m.y + (m.y || m.raised ? 0.02 : -0.02);
    const g = new THREE.PlaneGeometry(w, h, Math.ceil(w * 4), Math.ceil(h * 4)).rotateX(-Math.PI / 2).translate(cx, y, cz);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w, uv.getY(k) * h);
    to.add(mesh(pins(g, edge(m)), clothM, false));
    if (i % 3 === 1) { const r = Math.min(w, h) * 0.36; to.add(mesh(pins(new THREE.RingGeometry(r - 0.09, r, 56, 1).rotateX(-Math.PI / 2).translate(cx, y + 0.012, cz), edge(m)), lineM, false)); }
  };
  // Selve banen: polstring, trampoliner, klodser, skum og vægpuder i banens egne farver
  const o = new THREE.Object3D();
  const buildCourse = (m) => {
    const { mats: MATS, blocks: BLOCKS, pits: PITS, slopes: SLOPES } = m, group = new THREE.Group(); root = group;
    const padMat = m.cloth ? new THREE.MeshStandardMaterial({ color: m.pad, roughness: 0.42 }) : redMat, padDouble = new THREE.MeshStandardMaterial({ color: m.pad, roughness: 0.42, side: THREE.DoubleSide });
    const clothM = m.cloth ? cloth({ map: weave, emissive: m.cloth, emissiveIntensity: 0.7 }) : clothMat, lineM = m.cloth ? cloth({ color: m.line, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : lineMat;
    const shape = new THREE.Shape([[HALL.x0, HALL.z0], [HALL.x1, HALL.z0], [HALL.x1, HALL.z1], [HALL.x0, HALL.z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const r of [...MATS, ...PITS]) shape.holes.push(new THREE.Path([[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => new THREE.Vector2(x, -z))));
    mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.1, bevelOffset: -0.02, bevelSegments: 4 }).rotateX(-Math.PI / 2).translate(0, -0.16, 0), padMat, false);
    for (const p of PITS) for (const [x0, x1, z0, z1] of [[p.x0, p.x1, p.z0, p.z0], [p.x0, p.x1, p.z1, p.z1], [p.x0, p.x0, p.z0, p.z1], [p.x1, p.x1, p.z0, p.z1]]) {
      mesh(new THREE.BoxGeometry(Math.max(0.1, x1 - x0), 1.6, Math.max(0.1, z1 - z0)).translate((x0 + x1) / 2, -0.85, (z0 + z1) / 2), padMat, false);
    }
    for (const b of BLOCKS) mesh(rounded(b.x1 - b.x0 - 0.04, b.y + 1.4, b.z1 - b.z0 - 0.04, 0.14, b.mat ? 0.5 : 0).translate((b.x0 + b.x1) / 2, -1.4 + (b.mat ? 0.03 : 0), (b.z0 + b.z1) / 2), padMat);
    MATS.forEach((m, i) => addMat(m, i, clothM, lineM, group)); BLOCKS.filter((b) => b.mat).forEach((b, i) => addMat({ ...blockMat(b), raised: true }, i, clothM, lineM, group));

    // Skrå sidetrampoliner i kløften
    const slen = Math.hypot(HALL.x1 - SLOPE_X, (HALL.x1 - SLOPE_X) * SLOPE), ang = Math.atan(SLOPE);
    for (const s of SLOPES) for (const side of [1, -1]) {
      const n = Math.round((s.z1 - s.z0) / 5), len = (s.z1 - s.z0) / n;
      const tilt = (g) => g.translate(slen / 2, 0, 0).rotateZ(ang).scale(side, 1, 1);
      for (let i = 0; i < n; i++) {
        const z = s.z0 + (i + 0.5) * len;
        const g = new THREE.PlaneGeometry(slen - 0.2, len - 0.5, 14, 18).rotateX(-Math.PI / 2);
        const p = g.attributes.position, a = new Float32Array(p.count), uv = g.attributes.uv;
        for (let k = 0; k < p.count; k++) { a[k] = Math.min(1, Math.min(slen / 2 - 0.1 - Math.abs(p.getX(k)), (len - 0.5) / 2 - Math.abs(p.getZ(k))) / 0.9); uv.setXY(k, uv.getX(k) * slen, uv.getY(k) * len); }
        g.setAttribute('pin', new THREE.BufferAttribute(a, 1));
        mesh(tilt(g).translate(side * SLOPE_X, 0.03, z), clothM, false);
      }
      for (let i = 0; i <= n; i++) mesh(tilt(new THREE.BoxGeometry(slen, 0.14, 0.5)).translate(side * SLOPE_X, 0.01, s.z0 + i * len), padDouble, false);
    }

    // Skumterninger
    const spots = [];
    for (const p of PITS) for (let x = p.x0 + 0.3; x < p.x1; x += 0.52) for (let z = p.z0 + 0.3; z < p.z1; z += 0.52) spots.push([x, z]);
    const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.95 }), spots.length);
    const colors = m.foam.map((c) => new THREE.Color(c));
    spots.forEach(([x, z], i) => {
      o.position.set(x + (Math.random() - 0.5) * 0.25, FOAM.top - 0.2 + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.25);
      o.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); o.updateMatrix(); cubes.setMatrixAt(i, o.matrix); cubes.setColorAt(i, colors[(Math.random() * colors.length) | 0]);
    });
    cubes.receiveShadow = true; cubes.frustumCulled = false; if (spots.length) group.add(cubes);
    for (const s of [1, -1])
      for (let z = HALL.z0; z < HALL.z1; z += 3) if (!SLOPES.some((q) => z > q.z0 - 3 && z < q.z1)) mesh(rounded(0.24, 1.7, 2.92, 0.08).translate(s * (HALL.x1 - 0.06), 0, z + 1.5), padMat, false);
    root = scene; mergeStatic(group); return group;
  };

  // Vægge: mørkeblå med røde springere, røde puder nederst
  const len = HALL.z1 - HALL.z0;
  const wall = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, w, h);
    g.fillStyle = '#182a52'; for (let i = 0; i < 8; i++) g.fillRect(i * 128, 0, 3, h);
    ['star', 'tuck', 'rise', 'fall'].forEach((p, i) => figure(g, p, 128 + i * 256, 210, 92, [0.2, 2.4, -0.3, 0.6][i]));
  });
  wall.wrapS = THREE.RepeatWrapping; wall.repeat.x = len / 34;
  const wallMat = new THREE.MeshStandardMaterial({ map: wall, roughness: 0.95, emissive: '#ffffff', emissiveMap: wall, emissiveIntensity: 0.75 });
  for (const s of [1, -1]) {
    const m = mesh(new THREE.PlaneGeometry(len, HALL.h), wallMat, false); m.rotation.y = -s * Math.PI / 2; m.position.set(s * STAND.outer, HALL.h / 2, (HALL.z0 + HALL.z1) / 2);
  }
  // Tribuner: bander mod banen, trin og et rækværk
  const standMat = new THREE.MeshStandardMaterial({ color: '#1d2f5e', roughness: 0.95 });
  const ad = canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#f4f6ff'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '84px Bungee';
    ['HOPLA!', 'GO GO GO!', 'JUMP HIGHER!', 'COME ON!'].forEach((t, i) => { g.fillStyle = i % 2 ? '#2350b8' : RED; g.fillRect(i * 512, 0, 512, h); g.fillStyle = WHITE; g.fillText(t, i * 512 + 256, 70, 480); });
  });
  ad.wrapS = THREE.RepeatWrapping; ad.repeat.x = len / 25.6;
  const adMat = new THREE.MeshStandardMaterial({ map: ad, roughness: 0.8, emissive: WHITE, emissiveMap: ad, emissiveIntensity: 0.45 }), midZ = (HALL.z0 + HALL.z1) / 2;
  for (const s of [1, -1]) {
    const b = mesh(new THREE.PlaneGeometry(len, 1.6), adMat, false); b.rotation.y = -s * Math.PI / 2; b.position.set(s * HALL.x1, STAND.y - 0.8, midZ);
    const low = mesh(new THREE.PlaneGeometry(len, 1.8), standMat, false); low.rotation.y = -s * Math.PI / 2; low.position.set(s * (HALL.x1 + 0.01), 0.8, midZ);
    for (let r = 0; r < STAND.rows; r++) mesh(new THREE.BoxGeometry(STAND.depth, 1.2, len).translate(s * (STAND.x + (r + 0.5) * STAND.depth), STAND.y + r * STAND.rise - 0.6, midZ), standMat, false);
    mesh(new THREE.BoxGeometry(0.16, 0.12, len).translate(s * (HALL.x1 + 0.08), STAND.y + 0.5, midZ), redMat, false);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), redMat, Math.floor(len / 3)); const q = new THREE.Matrix4();
    for (let i = 0; i < posts.count; i++) posts.setMatrixAt(i, q.makeTranslation(s * (HALL.x1 + 0.08), STAND.y + 0.25, HALL.z0 + 1.5 + i * 3)); posts.frustumCulled = false; scene.add(posts);
  }
  const crowd = buildCrowd(scene), creatures = buildCreatures(scene, flock), endMat = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.95, emissive: NAVY, emissiveIntensity: 0.6 }), wideX = STAND.outer * 2;
  for (const [z, r] of [[HALL.z0 - 0.05, 0], [HALL.z1 + 0.05, Math.PI]]) { const e = mesh(new THREE.PlaneGeometry(wideX, HALL.h), endMat, false); e.position.set(0, HALL.h / 2, z); e.rotation.y = r; }

  const lit = (map) => new THREE.MeshStandardMaterial({ roughness: 0.9, map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.6 });
  const sign = (text, sub) => lit(canvasTex(1024, 968, (g, w, h) => {
    g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = RED; g.fillRect(90, 250, w - 180, 250);
    g.fillStyle = WHITE; g.font = '170px Bungee'; g.fillText(text, w / 2, 435, 790); g.font = '700 48px Rubik'; g.fillText(sub, w / 2, 575);
  }));
  const back = mesh(new THREE.PlaneGeometry(18, HALL.h), sign('HOPLA!', 'Trampoline Race'), false); back.position.set(0, HALL.h / 2, HALL.z0);
  const front = mesh(new THREE.PlaneGeometry(18, HALL.h), sign('FINISH!', 'Nice jumping'), false); front.position.set(0, HALL.h / 2, HALL.z1); front.rotation.y = Math.PI;
  mesh(new THREE.PlaneGeometry(wideX, len).rotateX(Math.PI / 2).translate(0, HALL.h, (HALL.z0 + HALL.z1) / 2), dark, false);

  // Gitterspær og lamper
  const bars = [], lamps = [];
  for (let z = HALL.z0 + 5; z < HALL.z1; z += 8) {
    bars.push([0, 15.2, z, wideX, 0.16, 0.16, 0], [0, 16.7, z, wideX, 0.16, 0.16, 0]);
    for (let x = -15; x < 15; x += 3) bars.push([x + 1.5, 15.95, z, 3.35, 0.09, 0.09, (x / 3) % 2 ? 0.46 : -0.46]);
    lamps.push([-4.5, 14.9, z + 4], [4.5, 14.9, z + 4]);
  }
  const barI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#25345c', roughness: 0.6 }), bars.length);
  bars.forEach(([x, y, z, sx, sy, sz, r], i) => { o.position.set(x, y, z); o.rotation.set(0, 0, r); o.scale.set(sx, sy, sz); o.updateMatrix(); barI.setMatrixAt(i, o.matrix); });
  const lampI = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.14, 0.8), new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false, fog: false }), lamps.length);
  const glow = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(220,232,255,.75)'); r.addColorStop(0.35, 'rgba(170,195,255,.2)'); r.addColorStop(1, 'rgba(140,170,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const glowMat = new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0);
  lamps.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); lampI.setMatrixAt(i, o.matrix); const s = new THREE.Sprite(glowMat); s.position.set(x, y - 0.1, z); s.scale.set(5.5, 3.6, 1); scene.add(s); });
  barI.frustumCulled = lampI.frustumCulled = false; scene.add(barI, lampI);

  // Start- og målportal
  const gate = (z, text, colorA, colorB) => {
    for (const s of [1, -1]) mesh(rounded(0.7, 5, 0.7).translate(s * 8.4, 0, z), redMat);
    const tex = canvasTex(1536, 128, (g, w, h) => {
      const q = 32; for (let x = 0; x < w; x += q) for (let y = 0; y < h; y += q) { g.fillStyle = (x + y) / q % 2 ? colorA : colorB; g.fillRect(x, y, q, q); }
      g.font = '96px Bungee'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(text).width + 70;
      g.fillStyle = RED; g.fillRect(w / 2 - tw / 2, 0, tw, h); g.fillStyle = WHITE; g.fillText(text, w / 2, 70);
    });
    const m = mesh(new THREE.BoxGeometry(17.4, 1.45, 0.3), lit(tex)); m.position.set(0, 5.6, z); m.rotation.y = Math.PI;
  };
  // Advarslen under startportalen. Den hænger i alle baner, for den hører til hallen
  const warning = lit(canvasTex(1536, 512, (g, w, h) => {                       // samme stil som banderne langs siden
    g.textAlign = 'center'; g.textBaseline = 'middle';
    ['DO NOT DO', '50 TRICKS IN A ROW'].forEach((t, i) => { g.fillStyle = i ? '#2350b8' : RED; g.fillRect(0, i * h / 2, w, h / 2); g.fillStyle = WHITE; g.font = `${i ? 124 : 178}px Bungee`; g.fillText(t, w / 2, (i + 0.55) * h / 2, w - 90); });
  }));
  const board = mesh(new THREE.BoxGeometry(5.4, 1.8, 0.1), [dark, dark, dark, dark, dark, warning]); board.position.set(0, 3.65, 0);      // siden mod start (-z)
  for (const s of [1, -1]) mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), dark).position.set(s * 1.9, 4.75, 0);
  gate(0, 'START', NAVY, '#1c3163'); gate(FINISH, 'FINISH', '#101010', WHITE);
  const line = canvasTex(576, 32, (g, w, h) => { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = (x + y) / 16 % 2 ? '#111' : WHITE; g.fillRect(x, y, 16, 16); } });
  mesh(new THREE.PlaneGeometry(17.4, 0.96).rotateX(-Math.PI / 2).translate(0, 0.1, FINISH), new THREE.MeshStandardMaterial({ map: line }), false);
  const barrier = mesh(rounded(16, 0.35, 0.25, 0.08).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ color: '#ffc21a', roughness: 0.5 }));

  mergeStatic(scene, new Set([barrier]));
  // Banerne bygges, første gang de skal bruges
  const courses = new Map(); let shown = null;
  const setCourse = (i) => {
    const m = MAPS[i] ?? MAPS[0]; if (!courses.has(m)) { const g = buildCourse(m); courses.set(m, g); scene.add(g); }
    if (shown) shown.visible = false; shown = courses.get(m); shown.visible = true; scene.fog.color.set(m.fog); hemi.color.set(m.sky);
  };

  let w = 0, h = 0, ratio = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.35 : 1.5), slow = 0, prevT = 0;
  return {
    scene, camera, renderer, barrier, sign: board, crowd, creatures, setCourse,
    // Gør alt klar, mens man er i menuen: baner og effekter bliver tegnet én gang her i stedet for at hakke midt i spillet
    async warm(hidden) {
      const rest = () => new Promise((r) => setTimeout(r, 60));
      for (const m of MAPS) if (!courses.has(m)) { await rest(); const g = buildCourse(m); g.visible = false; courses.set(m, g); scene.add(g); }
      await renderer.compileAsync(scene, camera);
      for (const o of [...hidden, ...courses.values()]) { await rest(); if (o.visible) continue; o.visible = true; renderer.render(scene, camera); o.visible = false; renderer.render(scene, camera); }
    },
    setDents(list) { dents.value.forEach((v, i) => (list[i] ? v.set(...list[i]) : v.set(0, -99, 0, 0))); },
    // Trampoliner til en anden scene, med samme bevægelige dug
    addMats(to, mats, color, line) { const c = cloth({ map: weave, color, emissive: color, emissiveIntensity: 0.12 }), l = cloth({ color: line, emissive: line, emissiveIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.forEach((m, i) => addMat(m, i, c, l, to)); },
    render(focusZ, other) {
      // Sænk opløsningen, hvis maskinen vedvarende ikke kan følge med
      const t = performance.now(), ms = t - prevT; prevT = t;
      if (ms < 200) slow = Math.max(0, slow + (ms > 22 ? 1 : -1));
      if (slow > 40 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.82); slow = 0; w = 0; }
      if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
        w = canvas.clientWidth; h = canvas.clientHeight;
        renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h); camera.fov = camera.aspect < 0.8 ? 76 : 62; camera.updateProjectionMatrix();
      }
      if (other) { renderer.render(other, camera); return; }
      const z = Math.round(focusZ); sun.position.set(5, 26, z - 4); sun.target.position.set(0, 0, z + 5);
      renderer.render(scene, camera);
    },
  };
}

// Vægfigurerne tegnes ud fra spillets egne positurer
function figure(g, pose, x, y, s, rot) {
  const j = joints(POSES[pose], 0, 0, new Float32Array(N * 3)), side = pose === 'tuck';
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = g.fillStyle = RED; g.lineCap = g.lineJoin = 'round';
  const p = (i) => [(side ? j[i * 3 + 2] : j[i * 3]) * s, (1 - j[i * 3 + 1]) * s];
  const path = (w, ...ids) => { g.lineWidth = w * s; g.beginPath(); ids.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](...p(i))); g.stroke(); };
  path(0.13, J.shL, J.elL, J.haL); path(0.13, J.shR, J.elR, J.haR); path(0.17, J.hipL, J.knL, J.ftL); path(0.17, J.hipR, J.knR, J.ftR);
  path(0.26, J.shL, J.shR, J.hipR, J.hipL, J.shL); g.beginPath(); g.arc(...p(J.head), 0.14 * s, 0, 7); g.fill(); g.restore();
}
