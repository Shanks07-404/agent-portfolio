// Merge static meshes that share a material into one draw call, per "owner" group.
// Owners are groups the interactions treat as a unit (userData.key / book / medal) or that move as a whole;
// meshes are merged in their owner's local space, so outlines, picking and animations keep working.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// identical-looking materials created separately -> one shared instance (so their meshes can merge)
export function dedupeMaterials(root) {
  const seen = new Map(); const keyOf = (m) => {
    const t = (x) => (x ? x.uuid : '');
    const c = (x) => (x && x.getHexString ? x.getHexString() : '');
    return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, m.roughness, m.metalness, t(m.map), t(m.normalMap), t(m.roughnessMap), t(m.bumpMap), t(m.emissiveMap), t(m.alphaMap), m.side, m.transparent, m.opacity, m.alphaTest, m.clearcoat, m.toneMapped, m.envMapIntensity, m.vertexColors].join('|');
  };
  let n = 0;
  root.traverse(o => { if (!o.isMesh || Array.isArray(o.material) || o.material.isShaderMaterial || o.material.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) return; const k = keyOf(o.material); const s = seen.get(k); if (s && s !== o.material) { o.material = s; n++; } else if (!s) seen.set(k, o.material); });
  return n;
}

export function mergeStatic(root, skip) {
  root.updateMatrixWorld(true);
  const isOwner = (o) => o === root || o.userData.key || o.userData.book || o.userData.medal || o.userData.owner;
  const buckets = new Map(); // owner.uuid|mat.uuid|cast|recv -> {owner, mat, meshes}
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.keep) return;
    if (o.material.transparent || o.material.alphaTest > 0 || o.frustumCulled === false) return;
    // find owner; bail out if any ancestor is in the skip set (animated parts)
    let p = o.parent, owner = null;
    for (let q = o; q; q = q.parent) { if (skip.has(q)) return; }
    while (p) { if (isOwner(p)) { owner = p; break; } p = p.parent; }
    if (!owner) return;
    const k = owner.uuid + '|' + o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
    if (!buckets.has(k)) buckets.set(k, { owner, mat: o.material, cast: o.castShadow, recv: o.receiveShadow, meshes: [] });
    buckets.get(k).meshes.push(o);
  });
  let removed = 0, added = 0;
  const inv = new THREE.Matrix4();
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    inv.copy(b.owner.matrixWorld).invert();
    const geos = []; let ok = true;
    for (const m of b.meshes) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      if (!g.attributes.uv) { ok = false; break; }
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      geos.push(g);
    }
    if (!ok) continue;
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const mm = new THREE.Mesh(merged, b.mat); mm.castShadow = b.cast; mm.receiveShadow = b.recv; mm.matrixAutoUpdate = false;
    b.owner.add(mm); added++;
    b.meshes.forEach(m => { m.parent.remove(m); removed++; });
  }
  return { removed, added };
}
