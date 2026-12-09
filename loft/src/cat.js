// A sleeping brown tabby, curled up on the rug.
// Body is sculpted as a signed distance field (smooth-unioned ellipsoids, capsules and cones),
// meshed with surface nets, coloured per vertex (agouti, mackerel stripes, white muzzle/chest/paws,
// pink inner ears), then given fur with instanced shells. Whiskers, closed eyes and nose are separate.
import * as THREE from 'three';
import { std, mesh, group, tube, sph } from './util.js';
import * as T from './tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// ellipsoid (approximate, bound-correct enough for meshing), with orientation basis
function ellipsoid(p, c, r, basis) {
  let x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
  if (basis) { const lx = x * basis[0].x + y * basis[0].y + z * basis[0].z, ly = x * basis[1].x + y * basis[1].y + z * basis[1].z, lz = x * basis[2].x + y * basis[2].y + z * basis[2].z; x = lx; y = ly; z = lz; }
  const k0 = Math.hypot(x / r.x, y / r.y, z / r.z), k1 = Math.hypot(x / (r.x * r.x), y / (r.y * r.y), z / (r.z * r.z));
  return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r.x, r.y, r.z);
}
function capsule(p, a, b, ra, rb) { const pa = p.clone().sub(a), ba = b.clone().sub(a); const h = Math.max(0, Math.min(1, pa.dot(ba) / ba.dot(ba))); return pa.sub(ba.multiplyScalar(h)).length() - (ra + (rb - ra) * h); }
function cone(p, tip, base, rb) { // rounded cone from base (radius rb) to tip
  return capsule(p, base, tip, rb, 0.12);
}
const basisFrom = (fwd, up = V(0, 1, 0)) => { const z = fwd.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); return [x, y, z]; };

// ---- the pose ----
const R = 5.6; // spine arc radius (top view)
const arc = (a, r = R, y = 0) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const D = Math.PI / 180;
const HEAD = V(6.4, 4.9, -2.4);
const FACE = V(-0.38, -0.34, -0.86).normalize(); // looking along the curl, a little down and inward
const FB = basisFrom(FACE);
const SIDE = FB[0], UPH = FB[1];
const EARS = [-1, 1].map(s => ({ base: HEAD.clone().addScaledVector(UPH, 1.55).addScaledVector(SIDE, s * 1.45).addScaledVector(FACE, -0.35), tip: HEAD.clone().addScaledVector(UPH, 4.0).addScaledVector(SIDE, s * 2.15).addScaledVector(FACE, 0.05) }));
const MUZZLE = HEAD.clone().addScaledVector(FACE, 2.05).addScaledVector(UPH, -0.7);
const NOSE = HEAD.clone().addScaledVector(FACE, 2.85).addScaledVector(UPH, -0.2);
const PAWS = [-1, 1].map(s => ({ a: arc(10 * D, R - 1.0, 1.0).addScaledVector(SIDE, s * 0.7), b: HEAD.clone().addScaledVector(FACE, 2.2).addScaledVector(UPH, -3.6).addScaledVector(SIDE, s * 1.2 + 0.3) }));
const TAIL = [arc(258 * D, R + 0.3, 1.5), arc(290 * D, R + 1.9, 1.15), arc(322 * D, R + 2.3, 0.95), arc(350 * D, R + 1.9, 0.9), V(7.6, 0.85, -5.6)];

// The cat is built from separate parts so it can move: body, head, ears, front paws and a tail chain.
// Every part is sculpted in the same rest-pose space, then re-centred on its own pivot.
const PH = HEAD.clone().addScaledVector(FACE, -1.6).addScaledVector(UPH, -0.8); // head pivot (top of the neck)
function sdfBody(p) {
  let d = 1e9;
  for (let a = 18; a <= 262; a += 12) {
    const t = (a - 18) / 244; const r = 2.9 + Math.sin(t * Math.PI * 0.9 + 0.25) * 0.6 + t * 0.45;
    d = smin(d, ellipsoid(p, arc(a * D, R, r * 0.8), V(r, r * 0.8, r)), 1.8);
  }
  d = smin(d, ellipsoid(p, arc(236 * D, R + 0.7, 4.0), V(3.2, 2.9, 3.4)), 1.4);
  d = smin(d, capsule(p, arc(238 * D, R - 1.4, 1.2), arc(205 * D, R - 2.2, 0.95), 1.15, 0.8), 1.0);
  d = smin(d, ellipsoid(p, arc(22 * D, R + 0.1, 2.8), V(2.8, 2.6, 2.8)), 1.4);
  d = smin(d, capsule(p, HEAD.clone().addScaledVector(FACE, -1.2).addScaledVector(UPH, -0.8), arc(18 * D, R, 3.2), 1.9, 2.2), 1.0);
  return Math.max(d, -p.y + 0.02);
}
function sdfHead(p) {
  let d = ellipsoid(p, HEAD, V(2.75, 2.35, 2.45), FB);
  // neck stub that reaches back into the body, so a lifted or stretched head never shows a gap
  d = smin(d, capsule(p, HEAD.clone().addScaledVector(FACE, -0.6).addScaledVector(UPH, -0.5), HEAD.clone().addScaledVector(FACE, -3.6).addScaledVector(UPH, -1.3), 1.95, 1.9), 0.9);
  [-1, 1].forEach(s => { d = smin(d, ellipsoid(p, HEAD.clone().addScaledVector(SIDE, s * 1.35).addScaledVector(FACE, 1.0).addScaledVector(UPH, -0.55), V(1.35, 1.2, 1.25), FB), 0.6); });
  d = smin(d, ellipsoid(p, MUZZLE, V(1.3, 0.9, 1.05), FB), 0.5);
  d = smin(d, ellipsoid(p, HEAD.clone().addScaledVector(FACE, 1.6).addScaledVector(UPH, -1.45), V(0.95, 0.7, 0.85), FB), 0.45);
  return d;
}
const sdfEar = (e) => (p) => { const ear = cone(p, e.tip, e.base, 1.2); const hollow = cone(p, e.tip.clone().addScaledVector(FACE, 0.42).addScaledVector(UPH, -0.3), e.base.clone().addScaledVector(FACE, 0.7), 0.85); return Math.max(ear, -hollow); };
const sdfPaw = (pw) => (p) => Math.max(smin(capsule(p, pw.a, pw.b, 1.0, 0.85), ellipsoid(p, pw.b, V(1.0, 0.65, 1.15), FB), 0.4), -p.y + 0.02);
const sdfTail = (i) => (p) => Math.max(capsule(p, TAIL[i], TAIL[i + 1], 1.1 - i * 0.12, 0.98 - i * 0.12), -p.y + 0.02);
const EYES = [-1, 1].map(s => ({ s, c: HEAD.clone().addScaledVector(FACE, 2.35).addScaledVector(UPH, 0.55).addScaledVector(SIDE, s * 1.05), n: FACE.clone().multiplyScalar(0.82).addScaledVector(SIDE, s * 0.5).addScaledVector(UPH, 0.12).normalize() }));

// ---- surface nets ----
function surfaceNets(f, min, max, step) {
  const nx = Math.ceil((max.x - min.x) / step) + 1, ny = Math.ceil((max.y - min.y) / step) + 1, nz = Math.ceil((max.z - min.z) / step) + 1;
  const val = new Float32Array(nx * ny * nz); const p = new THREE.Vector3();
  const idx = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { p.set(min.x + i * step, min.y + j * step, min.z + k * step); val[idx(i, j, k)] = f(p); }
  const cellV = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1); const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corners.map(c => val[idx(i + c[0], j + c[1], k + c[2])]);
    let inside = 0; v.forEach(x => { if (x < 0) inside++; }); if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    edges.forEach(([a, b]) => { if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); const A = corners[a], B = corners[b]; sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++; } });
    cellV[cid(i, j, k)] = pos.length / 3; pos.push(min.x + (i + sx / n) * step, min.y + (j + sy / n) * step, min.z + (k + sz / n) * step);
  }
  const index = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s0 = val[idx(i, j, k)] < 0;
    // edge along +x from (i,j,k): shared by cells (i,j-1,k-1),(i,j,k-1),(i,j,k),(i,j-1,k)
    if (j > 0 && k > 0 && i < nx - 1 && (val[idx(i + 1, j, k)] < 0) !== s0) { const q = [cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k)].map(c => cellV[c]); if (q.every(x => x >= 0)) s0 ? index.push(q[0], q[1], q[2], q[0], q[2], q[3]) : index.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (i > 0 && k > 0 && j < ny - 1 && (val[idx(i, j + 1, k)] < 0) !== s0) { const q = [cid(i - 1, j, k - 1), cid(i - 1, j, k), cid(i, j, k), cid(i, j, k - 1)].map(c => cellV[c]); if (q.every(x => x >= 0)) s0 ? index.push(q[0], q[1], q[2], q[0], q[2], q[3]) : index.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (i > 0 && j > 0 && k < nz - 1 && (val[idx(i, j, k + 1)] < 0) !== s0) { const q = [cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k)].map(c => cellV[c]); if (q.every(x => x >= 0)) s0 ? index.push(q[0], q[1], q[2], q[0], q[2], q[3]) : index.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  }
  return { pos: new Float32Array(pos), index };
}

// ---- colour: brown mackerel tabby with white bib, muzzle and socks ----
function colours(pos, normals) {
  const n = pos.length / 3; const col = new Float32Array(n * 3), fur = new Float32Array(n);
  const base = new THREE.Color(0x8b7560), dark = new THREE.Color(0x2e241c), light = new THREE.Color(0xe9e2d6), pink = new THREE.Color(0xc98d88), warm = new THREE.Color(0xa88a6a);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const ang = Math.atan2(p.z, p.x); const rad = Math.hypot(p.x, p.z);
    const nn = T.fbm(p.x * 0.6 + 7, p.z * 0.6 + p.y * 0.4, 3);
    // mackerel stripes run around the body (across the spine), broken by noise
    const along = ang * 14 + nn * 2.2 + p.y * 0.25; const brk = T.fbm(p.x * 1.4 + 3, p.z * 1.4 + p.y, 2);
    let stripe = Math.pow(Math.max(0, Math.sin(along)), 5) * 0.85 * Math.min(1, Math.max(0, (p.y - 1.2) / 2.5)) * (0.55 + Math.min(1, Math.max(0, (brk - 0.3) * 3)) * 0.45);
    const dorsal = Math.max(0, 1 - Math.abs(rad - R) / 1.6) * Math.min(1, Math.max(0, (p.y - 4.2) / 1.2)); stripe = Math.max(stripe, dorsal * 0.55);
    const dHead = p.distanceTo(HEAD), onHead = dHead < 3.6;
    if (onHead) { const fwdd = p.clone().sub(HEAD).dot(FACE), side = p.clone().sub(HEAD).dot(SIDE), up = p.clone().sub(HEAD).dot(UPH); stripe = (up > 0.6 && fwdd > -0.5 && Math.abs(side) < 1.6) ? Math.pow(Math.max(0, Math.sin(side * 5.2)), 4) * 0.9 : (Math.abs(up + 0.3) < 0.25 && Math.abs(side) > 1.3 ? 0.7 : 0); }
    // tail rings
    let tailT = -1; for (let k = 0; k < TAIL.length - 1; k++) { const a = TAIL[k], b = TAIL[k + 1]; const ab = b.clone().sub(a); const h = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); if (p.distanceTo(a.clone().addScaledVector(ab, h)) < 1.6) { tailT = (k + h) / (TAIL.length - 1); break; } }
    if (tailT >= 0 && rad > R + 0.4) stripe = Math.pow(Math.max(0, Math.sin(tailT * 26)), 2) * 0.95 * (tailT > 0.85 ? 1.3 : 1);
    // white areas: muzzle/chin, bib, paws, inner belly
    let white = 0;
    white = Math.max(white, 1 - Math.min(1, Math.max(0, (p.distanceTo(MUZZLE) - 1.2) / 0.7)));
    white = Math.max(white, 1 - Math.min(1, Math.max(0, (p.distanceTo(HEAD.clone().addScaledVector(FACE, 1.9).addScaledVector(UPH, -1.6)) - 0.9) / 0.6)));
    PAWS.forEach(pw => { white = Math.max(white, 1 - Math.min(1, Math.max(0, (p.distanceTo(pw.b) - 1.2) / 0.8))); });
    if (rad < R - 2.4 && p.y < 3.2 && !onHead) white = Math.max(white, 0.75);
    if (ang > -0.1 && ang < 0.7 && rad < R + 0.5 && p.y < 4 && !onHead) white = Math.max(white, 0.65); // bib
    c.copy(base).lerp(warm, Math.max(0, nn - 0.45) * 0.8);
    c.lerp(dark, Math.min(1, stripe));
    c.lerp(light, Math.min(1, white));
    // inner ears pink + dark ear backs/tips
    EARS.forEach(e => { const ax = e.tip.clone().sub(e.base); const h = Math.max(0, Math.min(1, p.clone().sub(e.base).dot(ax) / ax.lengthSq())); const dd = p.distanceTo(e.base.clone().addScaledVector(ax, h)); if (dd < 1.45 && h > 0.05) { const front = normals ? (normals[i * 3] * FACE.x + normals[i * 3 + 1] * FACE.y + normals[i * 3 + 2] * FACE.z) : 0; c.copy(front > 0.15 ? pink : base.clone().lerp(dark, 0.35 + h * 0.5)); } });
    // dark rims around the eyes, short fur there so the open eyes aren't buried
    let eyeD = 9; EYES.forEach(E => { eyeD = Math.min(eyeD, p.distanceTo(E.c)); });
    if (eyeD < 0.95) c.lerp(dark, Math.min(1, (0.95 - eyeD) / 0.3) * 0.85);
    col.set([c.r, c.g, c.b], i * 3);
    fur[i] = onHead ? (dHead < 2.0 ? 0.1 : 0.2) : (tailT >= 0 ? 0.36 : 0.3);
    EARS.forEach(e => { if (p.distanceTo(e.base) < 2.6) fur[i] = 0.07; });
    PAWS.forEach(pw => { if (p.distanceTo(pw.b) < 1.6) fur[i] = 0.16; });
    if (eyeD < 1.0) fur[i] = 0.015;
  }
  return { col, fur };
}


// one fur material shared by every part: instanced shells pushed out along the normal
function furMaterial(SHELLS) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShells = { value: SHELLS };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float furLen; attribute vec3 restPos; uniform float uShells; varying float vShell; varying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat shell = float(gl_InstanceID) / (uShells - 1.0); vShell = shell; vLocal = restPos;\ntransformed += objectNormal * furLen * shell; transformed.y -= furLen * shell * shell * 0.25;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShell; varying vec3 vLocal;\nfloat h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat strand = n3(vLocal * 14.0) * 0.7 + n3(vLocal * 36.0) * 0.3;\nif (vShell > 0.0 && strand < vShell * 0.92 + 0.05) discard;\ndiffuseColor.rgb *= mix(0.42, 1.08, vShell) * (0.9 + strand * 0.2);');
  };
  mat.customProgramCacheKey = () => 'catfur2-' + SHELLS;
  return mat;
}

// mesh one field into a furred part, re-centred on its pivot
function part(name, f, min, max, step, pivot, mat, SHELLS, parent) {
  const net = surfaceNets(f, min, max, step);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(net.pos, 3)); geo.setIndex(net.index);
  const nrm = new Float32Array(net.pos.length); const p = new THREE.Vector3(), q = new THREE.Vector3(), e = 0.05;
  for (let i = 0; i < net.pos.length; i += 3) {
    p.set(net.pos[i], net.pos[i + 1], net.pos[i + 2]);
    const gx = f(q.copy(p).setX(p.x + e)) - f(q.copy(p).setX(p.x - e)), gy = f(q.copy(p).setY(p.y + e)) - f(q.copy(p).setY(p.y - e)), gz = f(q.copy(p).setZ(p.z + e)) - f(q.copy(p).setZ(p.z - e));
    const l = Math.hypot(gx, gy, gz) || 1; nrm[i] = gx / l; nrm[i + 1] = gy / l; nrm[i + 2] = gz / l;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const { col, fur } = colours(net.pos, nrm);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('furLen', new THREE.BufferAttribute(fur, 1));
  geo.setAttribute('restPos', new THREE.BufferAttribute(net.pos.slice(), 3));
  geo.translate(-pivot.x, -pivot.y, -pivot.z);
  geo.computeBoundingSphere(); geo.boundingSphere.radius += 1;
  const m = new THREE.InstancedMesh(geo, mat, SHELLS); const I = new THREE.Matrix4();
  for (let i = 0; i < SHELLS; i++) m.setMatrixAt(i, I);
  m.castShadow = true; m.receiveShadow = true; m.name = name; parent.add(m); return m;
}
const bounds = (pts, pad) => { const b = new THREE.Box3().setFromPoints(pts); b.min.subScalar(pad); b.max.addScalar(pad); return [b.min, b.max]; };
const pivotAt = (name, parent, at, parentAt) => { const g = new THREE.Group(); g.name = name; g.position.copy(at).sub(parentAt || new THREE.Vector3()); parent.add(g); return g; };

// eyes: a glossy almond with an iris and a pupil that can narrow to a slit or open wide
function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
  const uPupil = { value: 0.14 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPupil = uPupil;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP; uniform float uPupil;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vEP.xy; float r = length(q);
      vec3 iris = mix(vec3(0.86, 0.68, 0.16), vec3(0.42, 0.52, 0.13), smoothstep(0.15, 0.85, r));
      iris *= 0.85 + 0.3 * sin(atan(q.y, q.x) * 23.0) * 0.25;
      iris = mix(iris, vec3(0.08, 0.06, 0.03), smoothstep(0.78, 0.97, r));
      float py = mix(0.82, 0.7, uPupil);
      float pupil = 1.0 - smoothstep(0.9, 1.05, pow(q.x / uPupil, 2.0) + pow(q.y / py, 2.0));
      diffuseColor.rgb = mix(iris, vec3(0.015), pupil);`);
  };
  m.customProgramCacheKey = () => 'cateye';
  m.userData.uPupil = uPupil;
  return m;
}

export const CAT = { HEAD, FACE, UPH, SIDE, PH, NOSE, MUZZLE, R, PAWS, TAIL, EARS, FB };

export function buildCat(scene, M, LOW, pos = [50, 0, 47], rotY = Math.PI + 0.1) {
  const G = group('Cat', scene, pos); G.rotation.y = rotY;
  const SHELLS = LOW ? 9 : 18; const mat = furMaterial(SHELLS);
  const ZERO = new THREE.Vector3();

  const body = group('Cat Body', G);
  part('Cat Fur', sdfBody, V(-12, -0.2, -12), V(13, 10.5, 11.5), LOW ? 0.32 : 0.27, ZERO, mat, SHELLS, body);

  // head
  const head = pivotAt('Cat Head', G, PH);
  part('Cat Head Fur', sdfHead, ...bounds([HEAD, HEAD.clone().addScaledVector(FACE, -3.6).addScaledVector(UPH, -1.3)], 3.3), LOW ? 0.24 : 0.2, PH, mat, SHELLS, head);
  const ears = EARS.map((e, i) => { const g = pivotAt('Cat Ear', head, e.base, PH); part('Cat Ear Fur', sdfEar(e), ...bounds([e.base, e.tip], 1.6), 0.16, e.base, mat, SHELLS, g); g.userData.rest = { base: e.base, tip: e.tip }; return g; });
  const rel = (v) => v.clone().sub(PH);
  // closed eyes (curved lids) and open eyes
  const lidMat = std(0x16110d, { roughness: 0.5 });
  const closed = [], open = [];
  const eMat = eyeMaterial(); const eGeo = new THREE.SphereGeometry(1, 28, 18);
  EYES.forEach(E => {
    const s = E.s, c = E.c;
    const pts = [-1, -0.5, 0, 0.5, 1].map(t => rel(c.clone().addScaledVector(SIDE, s * t * 0.55).addScaledVector(UPH, -Math.abs(t) * 0.12 + (t * s > 0 ? -t * s * 0.1 : 0)).addScaledVector(FACE, -Math.abs(t) * 0.18 + 0.02)).toArray());
    closed.push(tube(pts, 0.07, lidMat, { parent: head, cast: false }, 12, 5));
    const holder = new THREE.Group(); holder.position.copy(rel(c.clone().addScaledVector(E.n, -0.16))); head.add(holder);
    const bz = E.n, bx = UPH.clone().cross(bz).normalize(), by = bz.clone().cross(bx);
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz)); holder.rotateZ(-s * 0.18);
    const eye = new THREE.Mesh(eGeo, eMat); eye.scale.set(0.56, 0.4, 0.26); eye.castShadow = false; holder.add(eye);
    holder.scale.y = 0.001; holder.visible = false; open.push(holder);
  });
  const nose = sph(0.34, std(0xb87470, { roughness: 0.45 }), { p: rel(NOSE).toArray(), parent: head, cast: false }); nose.scale.set(1.25, 0.8, 0.9);
  tube([rel(NOSE.clone().addScaledVector(UPH, -0.25)).toArray(), rel(NOSE.clone().addScaledVector(UPH, -0.6).addScaledVector(FACE, -0.05)).toArray()], 0.035, lidMat, { parent: head, cast: false }, 4, 4);
  // tongue for licking after a meal
  const tongue = new THREE.Group(); tongue.position.copy(rel(MUZZLE.clone().addScaledVector(FACE, 0.75).addScaledVector(UPH, -0.62))); head.add(tongue);
  tongue.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(SIDE, UPH, FACE));
  const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), std(0xd9787a, { roughness: 0.35 })); tg.scale.set(0.42, 0.11, 0.7); tg.position.z = 0.45; tongue.add(tg); tongue.scale.setScalar(0.001); tongue.visible = false;
  const wMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.4, transparent: true, opacity: 0.85 });
  [-1, 1].forEach(s => { for (let k = 0; k < 5; k++) {
    const o = MUZZLE.clone().addScaledVector(SIDE, s * 1.0).addScaledVector(UPH, 0.12 - k * 0.2).addScaledVector(FACE, 0.35);
    const dir = SIDE.clone().multiplyScalar(s).addScaledVector(FACE, 0.45 - k * 0.05).addScaledVector(UPH, 0.12 - k * 0.09).normalize();
    const L = 4.2 - Math.abs(k - 2) * 0.4;
    tube([0, 0.33, 0.66, 1].map(t => rel(o.clone().addScaledVector(dir, L * t).addScaledVector(UPH, -t * t * 0.45)).toArray()), 0.016, wMat, { parent: head, cast: false }, 10, 3);
  } });

  // front paws: each in a frame whose z runs from shoulder to toes, so it can aim and stretch
  const paws = PAWS.map((pw, i) => {
    const dir = pw.b.clone().sub(pw.a); const L = dir.length(); dir.normalize();
    const bx = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), by = dir.clone().cross(bx);
    const restQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, dir));
    const g = pivotAt('Cat Paw', G, pw.a); g.quaternion.copy(restQ);
    const inner = new THREE.Group(); inner.quaternion.copy(restQ).invert(); g.add(inner);
    part('Cat Paw Fur', sdfPaw(pw), ...bounds([pw.a, pw.b], 1.7), 0.2, pw.a, mat, SHELLS, inner);
    return { pivot: g, a: pw.a.clone(), b: pw.b.clone(), dir, L, restQ };
  });

  // tail: a chain of pivots, each segment hanging off the one before
  const tail = []; let parent = G, parentAt = null;
  for (let i = 0; i < TAIL.length - 1; i++) {
    const g = pivotAt('Cat Tail', parent, TAIL[i], parentAt);
    part('Cat Tail Fur', sdfTail(i), ...bounds([TAIL[i], TAIL[i + 1]], 1.6), 0.22, TAIL[i], mat, SHELLS, g);
    g.userData.dir = TAIL[i + 1].clone().sub(TAIL[i]).normalize(); tail.push(g); parent = g; parentAt = TAIL[i];
  }

  // invisible hit volumes (picking the fur itself would test every shell)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const bodyHit = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hitMat); bodyHit.scale.set(10, 5.5, 10); bodyHit.position.set(0.5, 2.5, -0.5); bodyHit.visible = false; G.add(bodyHit);
  const headHit = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8), hitMat); headHit.position.copy(rel(HEAD)); headHit.visible = false; head.add(headHit);
  return { group: G, body, head, ears, eyes: { open, closed, mat: eMat }, tongue, paws, tail, hits: [bodyHit, headHit] };
}
