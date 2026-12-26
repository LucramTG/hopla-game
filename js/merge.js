import * as THREE from '../vendor/three.min.js';

// Samler ting, der aldrig flytter sig, til få store stykker, så grafikkortet får langt færre tegnekald.
// Stykkerne er delt pr. 45 m, så det uden for billedet stadig kan springes over.
export function mergeStatic(root, keep = new Set()) {
  root.updateMatrixWorld(true); const groups = new Map(), inverse = root.matrixWorld.clone().invert();
  for (const m of [...root.children]) {
    if (!m.isMesh || m.isInstancedMesh || keep.has(m) || Array.isArray(m.material) || m.children.length || !m.visible) continue;
    m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld), long = b.max.z - b.min.z > 60;
    const names = Object.keys(m.geometry.attributes).sort().join(), k = [m.material.uuid, m.castShadow, m.receiveShadow, names, long ? 'x' : Math.floor((b.min.z + b.max.z) / 90)].join('|');
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => { const g = m.geometry.index ? m.geometry : m.geometry.clone(); if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g.applyMatrix4(m.matrixWorld.clone().premultiply(inverse)); });
    const out = new THREE.BufferGeometry();
    for (const n of Object.keys(parts[0].attributes)) {
      const size = parts[0].attributes[n].itemSize, all = new Float32Array(parts.reduce((s, g) => s + g.attributes[n].count * size, 0)); let at = 0;
      for (const g of parts) { all.set(g.attributes[n].array, at); at += g.attributes[n].count * size; } out.setAttribute(n, new THREE.BufferAttribute(all, size));
    }
    const index = new Uint32Array(parts.reduce((s, g) => s + g.index.count, 0)); let at = 0, base = 0;
    for (const g of parts) { for (let i = 0; i < g.index.count; i++) index[at++] = g.index.array[i] + base; base += g.attributes.position.count; }
    out.setIndex(new THREE.BufferAttribute(index, 1));
    const m = new THREE.Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; root.add(m);
    for (const old of list) { root.remove(old); old.geometry.dispose(); }
  }
}
