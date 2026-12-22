import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const D2R = Math.PI / 180;

export function std(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o }); }
export function phys(color, o = {}) { return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...o }); }
export function emis(color, intensity = 2, o = {}) { return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 1, ...o }); }

export function mesh(geo, mat, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (o.p) m.position.set(...o.p);
  if (o.r) m.rotation.set(o.r[0] * D2R, o.r[1] * D2R, o.r[2] * D2R);
  if (o.s) m.scale.set(...o.s);
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true;
  if (o.name) m.name = o.name;
  if (o.parent) o.parent.add(m);
  return m;
}
export const box = (w, h, d, mat, o) => mesh(new THREE.BoxGeometry(w, h, d), mat, o);
export const rbox = (w, h, d, r, mat, o) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), mat, o);
export const cyl = (rt, rb, h, mat, o, seg = 32) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, o);
export const sph = (r, mat, o, ws = 32, hs = 20) => mesh(new THREE.SphereGeometry(r, ws, hs), mat, o);
export const lathe = (pts, mat, o, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat, o);
export const tube = (pts, r, mat, o, seg = 64, rs = 10, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, rs, closed), mat, o);
export function group(name, parent, p) { const g = new THREE.Group(); g.name = name || ''; if (p) g.position.set(...p); if (parent) parent.add(g); return g; }

// a straight rod between two points
export function rod(a, b, r, mat, parent, seg = 12) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m;
}

// extrude a 2D shape (array of [x,y]) along z with bevel
export function extrude(pts, depth, mat, o = {}, bevel = 0.2) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  if (o.holes) o.holes.forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  g.translate(0, 0, -depth / 2); return mesh(g, mat, o);
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}

// instanced boxes: list of {p:[x,y,z], s:[w,h,d], r?:[..], c?:color}
export function instBoxes(list, mat, parent, geo = new THREE.BoxGeometry(1, 1, 1)) {
  const im = new THREE.InstancedMesh(geo, mat, list.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  list.forEach((b, i) => { e.set(...(b.r || [0, 0, 0]).map(a => a * D2R)); q.setFromEuler(e); m4.compose(new THREE.Vector3(...b.p), q, new THREE.Vector3(...b.s)); im.setMatrixAt(i, m4); if (b.c !== undefined) im.setColorAt(i, col.set(b.c)); });
  im.castShadow = im.receiveShadow = true; if (parent) parent.add(im); return im;
}

export { mergeGeometries, RoundedBoxGeometry };
