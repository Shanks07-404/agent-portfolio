// A brown tabby with a skeleton, so she can sleep curled up, stand, walk, sit, eat and play.
// The body is sculpted standing (signed distance fields), meshed with surface nets, skinned to
// 27 bones by distance to each sculpted part, and given fur with shells drawn on the same skeleton.
import * as THREE from 'three';
import { std } from './util.js';
import * as T from './tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function ellipsoid(p, c, r) { const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z; const k0 = Math.hypot(x / r.x, y / r.y, z / r.z), k1 = Math.hypot(x / (r.x * r.x), y / (r.y * r.y), z / (r.z * r.z)); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r.x, r.y, r.z); }
const _pa = new THREE.Vector3(), _ba = new THREE.Vector3();
function capsule(p, a, b, ra, rb) { _pa.copy(p).sub(a); _ba.copy(b).sub(a); const h = Math.max(0, Math.min(1, _pa.dot(_ba) / _ba.dot(_ba))); return _pa.sub(_ba.multiplyScalar(h)).length() - (ra + (rb - ra) * h); }

// ---------- skeleton (bind pose = standing, facing +z, paws on y = 0) ----------
const SIDES = { L: -1, R: 1 };
export const BONES = [
  ['root', null, [0, 0, 0]], ['hips', 'root', [0, 10.4, -6.6]], ['spine1', 'hips', [0, 10.5, -2.4]], ['spine2', 'spine1', [0, 10.7, 1.8]], ['chest', 'spine2', [0, 10.7, 4.8]],
  ['neck', 'chest', [0, 11.8, 6.7]], ['head', 'neck', [0, 14.6, 9.5]], ['earL', 'head', [-1.45, 17.75, 11.0]], ['earR', 'head', [1.45, 17.75, 11.0]],
  ...Object.entries(SIDES).flatMap(([S, s]) => [
    ['upper' + S, 'chest', [s * 1.9, 9.6, 5.4]], ['fore' + S, 'upper' + S, [s * 1.85, 5.5, 4.5]], ['paw' + S, 'fore' + S, [s * 1.75, 1.25, 5.1]],
    ['thigh' + S, 'hips', [s * 2.0, 9.4, -7.5]], ['shin' + S, 'thigh' + S, [s * 2.2, 5.5, -4.9]], ['foot' + S, 'shin' + S, [s * 2.05, 2.7, -8.9]]
  ]),
  ['tail0', 'hips', [0, 11.0, -10.1]], ['tail1', 'tail0', [0, 10.4, -12.7]], ['tail2', 'tail1', [0, 9.4, -15.1]], ['tail3', 'tail2', [0, 8.7, -17.5]], ['tail4', 'tail3', [0, 8.7, -19.9]], ['tail5', 'tail4', [0, 9.4, -22.0]]
];
const BP = Object.fromEntries(BONES.map(([n, , p]) => [n, V(...p)]));
const TAILPTS = [BP.tail0, BP.tail1, BP.tail2, BP.tail3, BP.tail4, BP.tail5, V(0, 10.5, -23.8)];

// ---------- sculpt: every part knows which bone moves it ----------
export const HEADC = V(0, 16.0, 11.3), MUZ = V(0, 15.1, 13.5), NOSE = V(0, 15.55, 14.55);
export const EYES = [-1, 1].map(s => ({ s, c: V(s * 1.08, 16.45, 13.42), n: V(s * 0.34, 0.06, 0.94).normalize() }));
const EARS = [-1, 1].map(s => ({ s, base: V(s * 1.45, 17.75, 11.0), tip: V(s * 2.15, 20.5, 11.25) }));
const PARTS = [];
const part = (bone, k, c, R, f, leg) => PARTS.push({ bone, k, c, R, f, leg: !!leg });
const E = (bone, k, c, r, leg) => part(bone, k, c, Math.max(r.x, r.y, r.z), (p) => ellipsoid(p, c, r), leg);
const C = (bone, k, a, b, ra, rb, leg) => part(bone, k, a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2 + Math.max(ra, rb), (p) => capsule(p, a, b, ra, rb), leg);
// torso
E('hips', 1.6, V(0, 10.4, -7.0), V(3.2, 3.3, 3.8)); E('spine1', 1.6, V(0, 10.2, -2.4), V(3.15, 3.45, 4.3)); E('spine2', 1.6, V(0, 10.6, 1.9), V(3.25, 3.65, 4.0)); E('chest', 1.4, V(0, 10.4, 5.4), V(2.85, 3.35, 2.9));
C('neck', 1.2, V(0, 11.6, 6.4), V(0, 14.5, 9.6), 2.2, 1.85);
// head
E('head', 0.9, HEADC, V(2.75, 2.4, 2.55));
[-1, 1].forEach(s => E('head', 0.6, V(s * 1.4, 15.35, 12.4), V(1.35, 1.15, 1.3)));
E('head', 0.5, MUZ, V(1.3, 0.92, 1.08)); E('head', 0.45, V(0, 14.45, 12.95), V(0.95, 0.7, 0.9));
EARS.forEach(e => part(e.s < 0 ? 'earL' : 'earR', 0.45, e.base.clone().lerp(e.tip, 0.5), 2.4, (p) => {
  const ear = capsule(p, e.base, e.tip, 1.2, 0.12); const hollow = capsule(p, e.base.clone().add(V(0, 0.1, 0.7)), e.tip.clone().add(V(0, -0.3, 0.42)), 0.85, 0.08); return Math.max(ear, -hollow);
}));
// legs
Object.entries(SIDES).forEach(([S, s]) => {
  E('upper' + S, 1.0, V(s * 1.7, 10.3, 5.0), V(1.4, 2.6, 1.9), true);
  C('upper' + S, 0.9, V(s * 1.9, 9.4, 5.4), V(s * 1.85, 5.5, 4.5), 1.45, 1.0, true);
  C('fore' + S, 0.6, V(s * 1.85, 5.5, 4.5), V(s * 1.75, 1.25, 5.1), 0.95, 0.72, true);
  E('paw' + S, 0.45, V(s * 1.75, 0.6, 5.8), V(0.95, 0.6, 1.25), true);
  E('thigh' + S, 1.1, V(s * 2.15, 8.4, -6.8), V(1.75, 2.9, 2.5), true);
  C('thigh' + S, 0.9, V(s * 2.0, 9.2, -7.5), V(s * 2.2, 5.5, -4.9), 1.6, 1.1, true);
  C('shin' + S, 0.6, V(s * 2.2, 5.5, -4.9), V(s * 2.05, 2.7, -8.9), 1.0, 0.66, true);
  C('foot' + S, 0.45, V(s * 2.05, 2.7, -8.9), V(s * 1.95, 0.62, -7.9), 0.64, 0.56, true);
  E('foot' + S, 0.4, V(s * 1.95, 0.6, -7.2), V(0.9, 0.6, 1.3), true);
});
// tail
for (let i = 0; i < 6; i++) C('tail' + i, 0.6, TAILPTS[i], TAILPTS[i + 1], 1.05 - i * 0.075, 0.98 - i * 0.075);

function sdf(p) {
  let d = 1e9;
  for (const q of PARTS) { if (p.distanceTo(q.c) - q.R > d + q.k) continue; d = smin(d, q.f(p), q.k); }
  return Math.max(d, -p.y - 0.05);
}

// ---------- surface nets ----------
function surfaceNets(f, min, max, step) {
  const nx = Math.ceil((max.x - min.x) / step) + 1, ny = Math.ceil((max.y - min.y) / step) + 1, nz = Math.ceil((max.z - min.z) / step) + 1;
  const val = new Float32Array(nx * ny * nz); const p = new THREE.Vector3();
  const idx = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { p.set(min.x + i * step, min.y + j * step, min.z + k * step); val[idx(i, j, k)] = f(p); }
  const cellV = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1); const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0; for (let c = 0; c < 8; c++) { v[c] = val[idx(i + corners[c][0], j + corners[c][1], k + corners[c][2])]; if (v[c] < 0) inside++; }
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) { if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); const A = corners[a], B = corners[b]; sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++; } }
    cellV[cid(i, j, k)] = pos.length / 3; pos.push(min.x + (i + sx / n) * step, min.y + (j + sy / n) * step, min.z + (k + sz / n) * step);
  }
  const index = [];
  const quad = (q, s0) => { if (q.every(x => x >= 0)) s0 ? index.push(q[0], q[1], q[2], q[0], q[2], q[3]) : index.push(q[0], q[2], q[1], q[0], q[3], q[2]); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s0 = val[idx(i, j, k)] < 0;
    if (j > 0 && k > 0 && (val[idx(i + 1, j, k)] < 0) !== s0) quad([cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k)].map(c => cellV[c]), s0);
    if (i > 0 && k > 0 && (val[idx(i, j + 1, k)] < 0) !== s0) quad([cid(i - 1, j, k - 1), cid(i - 1, j, k), cid(i, j, k), cid(i, j, k - 1)].map(c => cellV[c]), s0);
    if (i > 0 && j > 0 && (val[idx(i, j, k + 1)] < 0) !== s0) quad([cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k)].map(c => cellV[c]), s0);
  }
  return { pos: new Float32Array(pos), index };
}

// ---------- coat: brown mackerel tabby, white muzzle, bib, belly and socks ----------
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function coat(p, n) {
  const base = new THREE.Color(0x8d7660), dark = new THREE.Color(0x2f251d), light = new THREE.Color(0xeae3d7), pink = new THREE.Color(0xd0938e), warm = new THREE.Color(0xa98b6b);
  const c = new THREE.Color(); const nn = T.fbm(p.x * 0.5 + 7, p.z * 0.5 + p.y * 0.3, 3); const brk = T.fbm(p.x * 1.3 + 3, p.z * 1.3 + p.y, 2);
  c.copy(base).lerp(warm, Math.max(0, nn - 0.45) * 0.8);
  let stripe = 0, white = 0, fur = 0.26;
  const onHead = p.distanceTo(HEADC) < 3.5 && p.z > 8.8, onTail = p.z < -10.0 && p.y > 6.5 && Math.abs(p.x) < 1.6, onLeg = (Math.abs(p.x) > 1.0 && p.y < 7.2) || p.y < 3.5;
  if (onHead) {
    const fx = p.x, fy = p.y - HEADC.y, fz = p.z - HEADC.z;
    if (fy > 0.7 && fz > -0.4 && Math.abs(fx) < 1.5) stripe = Math.pow(Math.max(0, Math.sin(fx * 5.4)), 4) * 0.85; // forehead "M"
    if (Math.abs(fy + 0.25 + Math.abs(fx) * 0.1) < 0.18 && Math.abs(fx) > 1.65 && fz < 1.4) stripe = Math.max(stripe, 0.6); // cheek line
    fur = 0.14;
  } else if (onTail) {
    const tt = (-p.z - 10) / 14; stripe = Math.pow(Math.max(0, Math.sin(tt * 30)), 2) * 0.9; if (tt > 0.88) stripe = 0.95; fur = 0.32;
  } else if (onLeg) {
    stripe = Math.pow(Math.max(0, Math.sin(p.y * 1.7 + nn * 1.5)), 4) * 0.55 * smooth(1.5, 4, p.y); fur = 0.18;
  } else {
    const along = p.z * 1.45 + nn * 2.4 + Math.abs(p.x) * 0.35; stripe = Math.pow(Math.max(0, Math.sin(along)), 5) * 0.85 * smooth(8.6, 11.5, p.y) * (0.55 + smooth(0.3, 0.6, brk) * 0.45);
    if (Math.abs(p.x) < 0.5 && n.y > 0.85) stripe = Math.max(stripe, 0.45); // dorsal line
  }
  // white areas
  white = Math.max(white, 1 - smooth(1.0, 1.7, p.distanceTo(MUZ))); white = Math.max(white, 1 - smooth(0.8, 1.4, p.distanceTo(V(0, 14.4, 12.9))));
  if (p.z > 5.5 && p.y < 11.5 && p.y > 6.5 && !onHead && n.z > 0.2) white = Math.max(white, 0.85 * smooth(0.2, 0.6, n.z)); // bib
  if (n.y < -0.45 && p.y > 4 && !onTail) white = Math.max(white, 0.75); // belly
  if (p.y < 1.7) white = Math.max(white, 0.95); // socks
  if (onLeg && Math.abs(p.x) < 1.9 && p.y < 7) white = Math.max(white, 0.45); // inner legs
  c.lerp(dark, Math.min(1, stripe)); c.lerp(light, Math.min(1, white));
  // ears: pink inside, darker backs and tips
  EARS.forEach(e => { const ax = e.tip.clone().sub(e.base); const h = Math.max(0, Math.min(1, p.clone().sub(e.base).dot(ax) / ax.lengthSq())); if (p.distanceTo(e.base.clone().addScaledVector(ax, h)) < 1.45 && h > 0.06) { c.copy(n.z > 0.2 ? pink : base.clone().lerp(dark, 0.3 + h * 0.5)); fur = 0.06; } });
  // around the eyes: a little lighter, very short fur (no dark rings)
  let ed = 9; EYES.forEach(E => { ed = Math.min(ed, p.distanceTo(E.c)); }); if (ed < 1.25) { c.lerp(light, 0.22 * (1 - ed / 1.25)); fur = Math.min(fur, 0.04 + ed * 0.08); }
  if (p.distanceTo(MUZ) < 1.6) fur = Math.min(fur, 0.09);
  if (p.y < 1.8) fur = Math.min(fur, 0.12);
  return { c, fur };
}

// ---------- fur shader (skinned): shells pushed out along the bind normal ----------
function furMat(isShell) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float furLen; attribute float shell; attribute vec3 restPos; varying float vShell; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShell = shell; vRest = restPos;\ntransformed += normal * furLen * shell; transformed.y -= furLen * shell * shell * 0.3;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShell; varying vec3 vRest;\nfloat h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }')
      .replace('#include <color_fragment>', isShell
        ? '#include <color_fragment>\nfloat strand = n3(vRest * 9.0) * 0.75 + n3(vRest * 23.0) * 0.25;\nif (strand < vShell * 0.95 + 0.04) discard;\ndiffuseColor.rgb *= mix(0.82, 1.06, vShell) * (0.92 + strand * 0.16);'
        : '#include <color_fragment>\ndiffuseColor.rgb *= 0.8;');
  };
  m.customProgramCacheKey = () => isShell ? 'catshell3' : 'catskin3';
  return m;
}

// ---------- eyes with lids ----------
function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04 });
  const uPupil = { value: 0.14 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPupil = uPupil;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP; uniform float uPupil;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vEP.xy / 0.6; float r = length(q);
      vec3 iris = mix(vec3(0.93, 0.74, 0.22), vec3(0.55, 0.62, 0.18), smoothstep(0.1, 0.9, r));
      iris *= 0.9 + 0.12 * sin(atan(q.y, q.x) * 27.0);
      iris = mix(iris, vec3(0.2, 0.15, 0.06), smoothstep(0.86, 0.99, r));
      float py = mix(0.8, 0.66, uPupil);
      float pupil = 1.0 - smoothstep(0.92, 1.04, pow(q.x / uPupil, 2.0) + pow(q.y / py, 2.0));
      diffuseColor.rgb = mix(iris, vec3(0.012), pupil);`);
  };
  m.customProgramCacheKey = () => 'cateye3'; m.userData.uPupil = uPupil; return m;
}

export function buildCat(scene, LOW) {
  const G = new THREE.Group(); G.name = 'Cat'; scene.add(G);
  // bones
  const bones = {}; const list = [];
  BONES.forEach(([n, par, p]) => { const b = new THREE.Bone(); b.name = n; const pp = par ? BP[par] : V(0, 0, 0); b.position.copy(V(...p)).sub(pp); bones[n] = b; list.push(b); (par ? bones[par] : G).add(b); b.userData.bind = b.position.clone(); });
  G.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  // mesh + skin weights
  const net = surfaceNets(sdf, V(-6.2, -0.3, -25.4), V(6.2, 21.4, 16.2), LOW ? 0.36 : 0.3);
  const nV = net.pos.length / 3; const nrm = new Float32Array(net.pos.length), col = new Float32Array(net.pos.length), fur = new Float32Array(nV);
  const si = new Uint16Array(nV * 4), sw = new Float32Array(nV * 4); const boneIdx = Object.fromEntries(list.map((b, i) => [b.name, i]));
  const p = new THREE.Vector3(), q = new THREE.Vector3(), e = 0.05;
  for (let i = 0; i < nV; i++) {
    p.fromArray(net.pos, i * 3);
    const gx = sdf(q.copy(p).setX(p.x + e)) - sdf(q.copy(p).setX(p.x - e)), gy = sdf(q.copy(p).setY(p.y + e)) - sdf(q.copy(p).setY(p.y - e)), gz = sdf(q.copy(p).setZ(p.z + e)) - sdf(q.copy(p).setZ(p.z - e));
    const l = Math.hypot(gx, gy, gz) || 1; const n = V(gx / l, gy / l, gz / l); n.toArray(nrm, i * 3);
    const { c, fur: fl } = coat(p, n); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; fur[i] = fl;
    // weights: closeness to each sculpted part, summed per bone
    const acc = {};
    for (const part of PARTS) { const d = part.f(p); const w = Math.exp(-Math.max(0, d + 0.35) * 2.6) * (part.leg ? 0.8 : 1); if (w > 1e-4) acc[part.bone] = Math.max(acc[part.bone] || 0, w); }
    const top = Object.entries(acc).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = top.reduce((s, x) => s + x[1], 0) || 1;
    top.forEach(([bn, w], k) => { si[i * 4 + k] = boneIdx[bn]; sw[i * 4 + k] = w / sum; });
  }
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.BufferAttribute(net.pos, 3)); base.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); base.setAttribute('color', new THREE.BufferAttribute(col, 3));
  base.setAttribute('furLen', new THREE.BufferAttribute(fur, 1)); base.setAttribute('shell', new THREE.BufferAttribute(new Float32Array(nV), 1)); base.setAttribute('restPos', new THREE.BufferAttribute(net.pos, 3));
  base.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); base.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); base.setIndex(net.index);
  // shells: the same surface repeated with a growing shell value
  const N = LOW ? 7 : 11; const shellG = new THREE.BufferGeometry(); const tot = nV * N;
  const rep = (src, size, Tp) => { const out = new Tp(tot * size); for (let s = 0; s < N; s++) out.set(src, s * nV * size); return out; };
  ['position', 'normal', 'color', 'restPos'].forEach(a => shellG.setAttribute(a, new THREE.BufferAttribute(rep(base.attributes[a].array, 3, Float32Array), 3)));
  shellG.setAttribute('furLen', new THREE.BufferAttribute(rep(fur, 1, Float32Array), 1));
  shellG.setAttribute('skinIndex', new THREE.BufferAttribute(rep(si, 4, Uint16Array), 4)); shellG.setAttribute('skinWeight', new THREE.BufferAttribute(rep(sw, 4, Float32Array), 4));
  const sh = new Float32Array(tot); for (let s = 0; s < N; s++) sh.fill((s + 1) / N, s * nV, (s + 1) * nV); shellG.setAttribute('shell', new THREE.BufferAttribute(sh, 1));
  const ix = new Uint32Array(net.index.length * N); for (let s = 0; s < N; s++) for (let k = 0; k < net.index.length; k++) ix[s * net.index.length + k] = net.index[k] + s * nV; shellG.setIndex(new THREE.BufferAttribute(ix, 1));
  const skin = new THREE.SkinnedMesh(base, furMat(false)); skin.name = 'Cat Skin'; skin.castShadow = true; skin.receiveShadow = true; skin.frustumCulled = false;
  const coatM = new THREE.SkinnedMesh(shellG, furMat(true)); coatM.name = 'Cat Fur'; coatM.castShadow = false; coatM.receiveShadow = true; coatM.frustumCulled = false;
  G.add(skin, coatM); skin.bind(skeleton); coatM.bind(skeleton);

  // face details live on the head bone (positions relative to its bind)
  const H = bones.head, hp = BP.head; const rel = (v) => v.clone().sub(hp);
  const eMat = eyeMaterial(); const lidMat = std(0x7a6450, { roughness: 0.9 }); const lineMat = std(0x241a14, { roughness: 0.6 });
  const eyes = EYES.map(E => {
    const g = new THREE.Group(); g.position.copy(rel(E.c)); const bz = E.n, bx = V(0, 1, 0).cross(bz).normalize(), by = bz.clone().cross(bx);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz)); g.rotateZ(-E.s * 0.16); H.add(g);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 28, 18), eMat); ball.scale.set(1, 0.92, 0.62); g.add(ball);
    // upper lid: a fur-coloured shell that rotates down over the eye, with a thin dark rim
    const lid = new THREE.Group(); g.add(lid);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidMat); cap.scale.set(1.04, 1, 0.7); lid.add(cap);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.035, 6, 32, Math.PI), lineMat); rim.rotation.x = Math.PI / 2; rim.scale.set(1.04, 0.7, 1); rim.rotation.z = Math.PI; lid.add(rim);
    const low = new THREE.Mesh(new THREE.SphereGeometry(0.655, 24, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), lidMat); low.scale.set(1.03, 1, 0.7); g.add(low);
    return { g, lid };
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10), std(0xc0807a, { roughness: 0.45 })); nose.position.copy(rel(NOSE)); nose.scale.set(1.2, 0.78, 0.85); H.add(nose);
  const tongue = new THREE.Group(); tongue.position.copy(rel(MUZ.clone().add(V(0, -0.62, 0.78)))); H.add(tongue);
  const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), std(0xd9787a, { roughness: 0.35 })); tg.scale.set(0.42, 0.11, 0.7); tg.position.z = 0.45; tongue.add(tg); tongue.scale.setScalar(0.001); tongue.visible = false;
  const wMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.4, transparent: true, opacity: 0.8 });
  [-1, 1].forEach(s => { for (let k = 0; k < 5; k++) {
    const o = MUZ.clone().add(V(s * 1.0, 0.12 - k * 0.2, 0.35)); const dir = V(s, 0.12 - k * 0.09, 0.45 - k * 0.05).normalize(); const L = 4.0 - Math.abs(k - 2) * 0.4;
    const pts = [0, 0.33, 0.66, 1].map(t => rel(o.clone().addScaledVector(dir, L * t).add(V(0, -t * t * 0.45, 0))));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.016, 3), wMat); H.add(m);
  } });
  // invisible hit volumes riding on the bones
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hb = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hitMat); hb.scale.set(3.8, 3.9, 9.5); hb.position.set(0, 0, 0.2); hb.visible = false; bones.spine1.add(hb);
  const hh = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), hitMat); hh.position.copy(rel(HEADC)); hh.visible = false; H.add(hh);
  return { group: G, bones, skeleton, eyes, eyeMat: eMat, tongue, hits: [hb, hh], meshes: [skin, coatM] };
}
