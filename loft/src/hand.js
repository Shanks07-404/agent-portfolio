// A human hand as one continuous skinned surface.
// Canonical frame (right hand): origin at the wrist joint, +z toward the fingertips, +y the back of the hand,
// +x toward the thumb. A left hand is the same rig mirrored in x.
// Proportions (1 unit = 2 cm): finger lengths and phalanx ratios after adult hand anthropometry
// (middle > ring > index > little; proximal : middle : distal ~ 1 : 0.6 : 0.42).
import * as THREE from 'three';
import { V, smin, smax, ellipsoid, capsule, surfaceNets } from './sdf.js';

const FINGERS = [ // index, middle, ring, little
  { mcp: V(1.42, 0.06, 4.55), base: V(0.78, 0.05, 0.7), yaw: 0.07, len: [2.05, 1.2, 0.86], r: [0.44, 0.4, 0.355, 0.3] },
  { mcp: V(0.47, 0.13, 4.78), base: V(0.25, 0.08, 0.7), yaw: 0.0, len: [2.25, 1.38, 0.92], r: [0.455, 0.415, 0.365, 0.31] },
  { mcp: V(-0.47, 0.05, 4.6), base: V(-0.25, 0.05, 0.75), yaw: -0.06, len: [2.1, 1.3, 0.9], r: [0.43, 0.39, 0.345, 0.295] },
  { mcp: V(-1.33, -0.13, 4.18), base: V(-0.75, 0.0, 0.85), yaw: -0.15, len: [1.65, 0.96, 0.8], r: [0.37, 0.335, 0.3, 0.26] }
];
const THUMB = { cmc: V(1.12, -0.58, 0.7), dir: V(0.68, -0.43, 0.56).normalize(), len: [2.25, 1.55, 1.3], r: [0.62, 0.53, 0.47, 0.41] };
const yawDir = (a) => V(Math.sin(a), 0, Math.cos(a));

// joint chain positions in the bind pose (fingers straight, natural spread)
function chain(f) {
  const d = yawDir(f.yaw), J = [f.mcp.clone()];
  f.len.forEach((L, i) => J.push(J[i].clone().addScaledVector(d, L)));
  return { J, d };
}
const CH = FINGERS.map(chain);
CH.forEach((c, i) => { const r = FINGERS[i].r, J = c.J;
  c.tip = J[3].clone().addScaledVector(c.d, -r[3]);
  c.k1 = J[1].clone().add(V(0, r[1] * 0.42, 0)); c.k1r = V(r[1] * 0.78, r[1] * 0.5, r[1] * 0.62);
  c.k2 = J[2].clone().add(V(0, r[2] * 0.38, 0)); c.k2r = V(r[2] * 0.72, r[2] * 0.45, r[2] * 0.5);
  c.pad = J[2].clone().lerp(J[3], 0.58).add(V(0, -r[3] * 0.3, 0)); c.padr = V(r[3] * 0.98, r[3] * 0.82, FINGERS[i].len[2] * 0.42);
  c.kn = J[0].clone().add(V(0, 0.16, -0.12)); c.knr = V(r[0] * 0.92, r[0] * 0.7, r[0] * 0.85); });
const TJ = (() => { const J = [THUMB.cmc.clone()]; THUMB.len.forEach((L, i) => J.push(J[i].clone().addScaledVector(THUMB.dir, L))); return J; })();
const TT = { tip: TJ[3].clone().addScaledVector(THUMB.dir, -THUMB.r[3]), pad: TJ[2].clone().lerp(TJ[3], 0.55).add(V(0.05, -0.22, 0)), padr: V(THUMB.r[3] * 1.05, THUMB.r[3] * 0.85, 0.6) };
const _q = new THREE.Vector3();
const PALM = { flesh: [V(0.05, -0.3, 2.6), V(1.85, 0.62, 2.0)], thenar: [V(1.15, -0.5, 1.85), V(0.85, 0.72, 1.35)], hypo: [V(-1.32, -0.42, 2.25), V(0.62, 0.6, 1.65)], w0: V(0, -0.08, -2.6), w1: V(0, -0.08, 0.5), hollow: [V(-0.1, -1.05, 2.9), V(1.0, 0.35, 1.2)] };

// capsule whose cross-section is ~12% flatter top-to-bottom, like a real finger
function flatCap(p, a, b, ra, rb) { _q.set(p.x, a.y + (p.y - a.y) * 1.12, p.z); return capsule(_q, a, b, ra, rb) / 1.06; }
function fingerSDF(p, i) {
  const c = CH[i], J = c.J, r = FINGERS[i].r;
  let s = flatCap(p, J[0], J[1], r[0], r[1]);
  s = smin(s, flatCap(p, J[1], J[2], r[1], r[2]), 0.08);
  s = smin(s, flatCap(p, J[2], c.tip, r[2], r[3]), 0.06); // distal capsule ends one radius short, so the tip is round
  // knuckle bumps on the back of the PIP and DIP joints, fat pad under the fingertip
  s = smin(s, ellipsoid(p, c.k1, c.k1r), 0.12);
  s = smin(s, ellipsoid(p, c.k2, c.k2r), 0.1);
  s = smin(s, ellipsoid(p, c.pad, c.padr), 0.12);
  return s;
}
function thumbSDF(p) {
  const r = THUMB.r;
  let s = capsule(p, TJ[0], TJ[1], r[0], r[1]);
  s = smin(s, capsule(p, TJ[1], TJ[2], r[1], r[2]), 0.1);
  s = smin(s, capsule(p, TJ[2], TT.tip, r[2], r[3]), 0.08);
  s = smin(s, ellipsoid(p, TT.pad, TT.padr), 0.12);
  return s;
}
function palmSDF(p) {
  // metacarpals fanned from the carpus, blended into one plate
  // outside a box around the palm, the distance to that box is a safe (lower-bound) answer
  const bx = Math.max(-2.4 - p.x, p.x - 2.7, 0), by = Math.max(-1.7 - p.y, p.y - 1.1, 0), bz = Math.max(-4.3 - p.z, p.z - 5.5, 0);
  const bd = Math.hypot(bx, by, bz); if (bd > 0.6) return bd;
  let s = 1e9;
  for (let i = 0; i < 4; i++) s = smin(s, capsule(p, FINGERS[i].base, CH[i].J[0], 0.5, FINGERS[i].r[0] * 1.02), 0.75);
  s = smin(s, ellipsoid(p, PALM.flesh[0], PALM.flesh[1]), 0.6);     // palm flesh
  s = smin(s, ellipsoid(p, PALM.thenar[0], PALM.thenar[1]), 0.55);  // thenar pad (thumb muscle)
  s = smin(s, ellipsoid(p, PALM.hypo[0], PALM.hypo[1]), 0.55);      // hypothenar pad
  for (let i = 0; i < 4; i++) s = smin(s, ellipsoid(p, CH[i].kn, CH[i].knr), 0.22); // knuckles
  // wrist: oval, ~6 x 4 cm, running back into the sleeve
  _q.set(p.x, p.y * 1.5, p.z); s = smin(s, capsule(_q, PALM.w0, PALM.w1, 1.48, 1.52) / 1.25, 0.7);
  // a shallow hollow in the middle of the palm
  s = smax(s, -ellipsoid(p, PALM.hollow[0], PALM.hollow[1]), 0.35);
  return s;
}
// how far along finger i the point p is past its knuckle (0 at the knuckle, 1 a little further)
function along(p, i) { const c = CH[i], J = c.J[0], d = c.d; return (p.x - J.x) * d.x + (p.y - J.y) * d.y + (p.z - J.z) * d.z; }
const alongThumb = (p) => (p.x - TJ[1].x) * THUMB.dir.x + (p.y - TJ[1].y) * THUMB.dir.y + (p.z - TJ[1].z) * THUMB.dir.z;
function handSDF(p) {
  let s = palmSDF(p);
  for (let i = 0; i < 4; i++) {
    if (capsule(p, CH[i].J[0], CH[i].J[3], 0, 0) - 0.55 > s + 0.4) continue; // far from this finger: skip it
    const t = Math.min(1, Math.max(0, (along(p, i) + 0.1) / 0.9)); s = smin(s, fingerSDF(p, i), 0.4 * (1 - t) + 0.015 * t);
  }
  if (capsule(p, TJ[0], TJ[3], 0, 0) - 0.7 > s + 0.5) return s;
  const tt = Math.min(1, Math.max(0, (alongThumb(p) + 0.3) / 1.0));
  return smin(s, thumbSDF(p), 0.5 * (1 - tt) + 0.02 * tt);
}

// Points on the underside of the palm, wrist and thumb base (canonical frame), found by marching down
// through the palm's surface. Used to keep the hand from sinking into the keyboard or desk.
let _under = null;
export function undersidePoints() {
  if (_under) return _under;
  const pts = [], p = V(0, 0, 0);
  for (let x = -2.4; x <= 2.81; x += 0.4) for (let z = -1.6; z <= 5.21; z += 0.4) {
    for (let y = 1.6; y >= -3.2; y -= 0.04) { p.set(x, y, z); if (palmSDF(p) < 0) { for (let yy = y; yy >= -3.2; yy -= 0.02) { p.set(x, yy, z); if (palmSDF(p) >= 0) { pts.push(V(x, yy, z)); break; } } break; } }
  }
  _under = pts; return pts;
}

// bones used for skinning; each has a segment (a -> b) for distance weighting
const BONES = (() => {
  const B = [{ name: 'wrist', parent: -1, at: V(0, 0, 0), a: V(0, 0, -2.6), b: V(0, 0, 0.6), rot: null }];
  FINGERS.forEach((f, i) => {
    const mc = B.length; B.push({ name: 'mc' + i, parent: 0, at: f.base, a: f.base, b: CH[i].J[0], finger: i });
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), f.yaw);
    B.push({ name: 'p' + i, parent: mc, at: CH[i].J[0], a: CH[i].J[0], b: CH[i].J[1], rot: q, finger: i });
    B.push({ name: 'm' + i, parent: mc + 1, at: CH[i].J[1], a: CH[i].J[1], b: CH[i].J[2], finger: i });
    B.push({ name: 'd' + i, parent: mc + 2, at: CH[i].J[2], a: CH[i].J[2], b: CH[i].J[3], finger: i });
  });
  // thumb frame: z along the thumb, x perpendicular in the palm plane, so +x rotation curls it toward the palm
  const z = THUMB.dir, x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const t0 = B.length; B.push({ name: 't0', parent: 0, at: TJ[0], a: TJ[0], b: TJ[1], rot: tq, finger: 4 });
  B.push({ name: 't1', parent: t0, at: TJ[1], a: TJ[1], b: TJ[2], finger: 4 });
  B.push({ name: 't2', parent: t0 + 1, at: TJ[2], a: TJ[2], b: TJ[3], finger: 4 });
  return B;
})();

const SKIN = { base: new THREE.Color(0xc08b6a), palm: new THREE.Color(0xcf9c80), knuckle: new THREE.Color(0xb27a5e), tip: new THREE.Color(0xc98670) };

// Build the bind-pose geometry once (shared by both hands): positions, normals, colours, skin indices and weights.
export function buildHandGeometry(LOW) {
  const step = LOW ? 0.105 : 0.08;
  const net = surfaceNets(handSDF, V(-2.5, -3.6, -2.7), V(5.4, 1.5, 8.6), step);
  const n = net.pos.length / 3;
  const nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), e = step * 0.3, c = new THREE.Color();
  const segD = (b) => capsule(p, b.a, b.b, 0, 0);
  for (let i = 0; i < n; i++) {
    p.fromArray(net.pos, i * 3);
    const gx = handSDF(q.copy(p).setX(p.x + e)) - handSDF(q.copy(p).setX(p.x - e)), gy = handSDF(q.copy(p).setY(p.y + e)) - handSDF(q.copy(p).setY(p.y - e)), gz = handSDF(q.copy(p).setZ(p.z + e)) - handSDF(q.copy(p).setZ(p.z - e));
    const l = Math.hypot(gx, gy, gz) || 1; const nx = gx / l, ny = gy / l, nz = gz / l; nrm[i * 3] = nx; nrm[i * 3 + 1] = ny; nrm[i * 3 + 2] = nz;
    // which part owns this point: a finger, the thumb or the palm
    let owner = -1, best = palmSDF(p) - 0.05;
    for (let k = 0; k < 4; k++) { const d = fingerSDF(p, k); if (d < best && along(p, k) > -0.35) { best = d; owner = k; } }
    const dt = thumbSDF(p); if (dt < best && alongThumb(p) > -0.6) owner = 4;
    // candidate bones for that part, weighted by inverse distance to each bone segment
    const cand = BONES.map((b, j) => j).filter(j => { const b = BONES[j]; if (j === 0) return true; if (owner === -1) return b.name.startsWith('mc') || b.name === 't0' || (b.name.startsWith('p') && Math.abs(CH[b.finger].J[0].x - p.x) < 0.75); return b.finger === owner || (b.name === 'mc' + owner); });
    const w = cand.map(j => [j, Math.pow(1 / (segD(BONES[j]) + 0.06), 6)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = w.reduce((s, x) => s + x[1], 0);
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k] ? w[k][0] : 0; sw[i * 4 + k] = w[k] ? w[k][1] / tot : 0; }
    // colour: lighter palm, warmer knuckles, rosier fingertips
    c.copy(SKIN.base);
    if (ny < -0.3) c.lerp(SKIN.palm, Math.min(1, (-ny - 0.3) * 1.6) * 0.7);
    if (owner >= 0 && owner < 4) { const t = along(p, owner) / (FINGERS[owner].len[0] + FINGERS[owner].len[1] + FINGERS[owner].len[2]); if (t > 0.82) c.lerp(SKIN.tip, (t - 0.82) * 3.5); }
    if (ny > 0.4) { let k = 0; for (let f = 0; f < 4; f++) { k = Math.max(k, Math.exp(-p.distanceToSquared(CH[f].J[0]) / 0.18), Math.exp(-p.distanceToSquared(CH[f].J[1]) / 0.08) * 0.8); } c.lerp(SKIN.knuckle, k * 0.55); }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(net.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(net.index); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
  return g;
}

// fingernail: a curved plate that wraps the top of the distal phalanx, with a pale free edge
function nailGeometry(L, r) {
  const g = new THREE.BufferGeometry(), pos = [], col = [], idx = [], NU = 10, NV = 8;
  const bed = new THREE.Color(0xd8a08c), edge = new THREE.Color(0xf0e2d6);
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const v = j / NV, u = i / NU * 2 - 1;
    const round = v < 0.25 ? Math.sqrt(1 - Math.pow(1 - v / 0.25, 2)) : 1; // rounded cuticle end
    const a = u * 0.95 * round; const rr = r * (1 - 0.12 * v) + 0.025;
    pos.push(Math.sin(a) * rr, Math.cos(a) * rr - 0.02, L * (0.28 + 0.66 * v));
    const c = bed.clone().lerp(edge, v > 0.86 ? (v - 0.86) / 0.14 : 0); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- planar finger IK: MCP flexion + PIP flexion, DIP coupled to PIP (DIP ~ 0.7 x PIP, as in real fingers) ----------
const DIP_K = 0.7;
function fk(i, phi, th) {
  const f = FINGERS[i], [P, M, D] = f.len, r3 = f.r[3];
  const cz = D - r3 * 0.35, cy = r3 * 0.82; // pad contact point in the distal phalanx frame (forward, down)
  const a1 = phi, a2 = phi + th, a3 = phi + th * (1 + DIP_K);
  return [P * Math.cos(a1) + M * Math.cos(a2) + cz * Math.cos(a3) - cy * Math.sin(a3), P * Math.sin(a1) + M * Math.sin(a2) + cz * Math.sin(a3) + cy * Math.cos(a3)];
}
// target v in the knuckle frame (x across, y up, z forward) -> { yaw, phi (MCP), th (PIP) }
export function solveFinger(i, v, out = {}) {
  const yaw = Math.max(-0.35, Math.min(0.35, Math.atan2(v.x, v.z)));
  const u = Math.hypot(v.x, v.z), w = -v.y, dist = Math.hypot(u, w);
  let lo = -0.05, hi = 1.75; const r0 = Math.hypot(...fk(i, 0, lo));
  let th;
  if (dist >= r0) th = lo; else { for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; const r = Math.hypot(...fk(i, 0, mid)); if (r > dist) lo = mid; else hi = mid; } th = (lo + hi) / 2; }
  const e = fk(i, 0, th); let phi = Math.atan2(w, u) - Math.atan2(e[1], e[0]);
  phi = Math.max(-0.45, Math.min(1.45, phi));
  const c = Math.cos(phi), sn = Math.sin(phi); out.err = Math.hypot(e[0] * c - e[1] * sn - u, e[0] * sn + e[1] * c - w);
  out.yaw = yaw; out.phi = phi; out.th = th; return out;
}

// One hand instance: mirrored for the left, bones, nails, and pose controls.
export function createHand(side, geo, skinMat, nailMat) {
  const root = new THREE.Group(); root.name = side > 0 ? 'Right Hand' : 'Left Hand';
  if (side < 0) root.scale.x = -1;
  const rig = new THREE.Group(); root.add(rig); // canonical frame; the arm sets root's position / orientation
  const bones = BONES.map(b => { const bone = new THREE.Bone(); bone.name = b.name; return bone; });
  BONES.forEach((b, j) => {
    const bone = bones[j];
    if (b.parent < 0) { bone.position.copy(b.at); rig.add(bone); }
    else { const pa = BONES[b.parent]; const pw = worldOf(b.parent); bone.position.copy(b.at.clone().sub(pw.pos).applyQuaternion(pw.q.clone().invert())); bones[b.parent].add(bone); }
    if (b.rot) { const pw = b.parent >= 0 ? worldOf(b.parent).q : new THREE.Quaternion(); bone.quaternion.copy(pw.clone().invert().multiply(b.rot)); }
  });
  function worldOf(j) { // bind-pose world transform of bone j in canonical space
    let pos = V(0, 0, 0), q = new THREE.Quaternion(); const path = []; for (let k = j; k >= 0; k = BONES[k].parent) path.unshift(k);
    for (const k of path) { const bb = bones[k]; pos = pos.add(bb.position.clone().applyQuaternion(q)); q = q.clone().multiply(bb.quaternion); }
    return { pos, q };
  }
  const skeleton = new THREE.Skeleton(bones);
  const mesh = new THREE.SkinnedMesh(geo, skinMat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  rig.add(mesh); rig.updateMatrixWorld(true); mesh.bind(skeleton);
  const B = Object.fromEntries(bones.map(b => [b.name, b]));
  // nails ride on the distal bones
  FINGERS.forEach((f, i) => { const nm = new THREE.Mesh(nailGeometry(f.len[2], f.r[2] * 0.9), nailMat); nm.castShadow = true; B['d' + i].add(nm); });
  { const nm = new THREE.Mesh(nailGeometry(THUMB.len[2], THUMB.r[2] * 0.88), nailMat); nm.castShadow = true; B.t2.add(nm); }
  const bindQ = bones.map(b => b.quaternion.clone());
  const tmpQ = new THREE.Quaternion(), ax = V(1, 0, 0), ay = V(0, 1, 0);
  // pose a finger: yaw (side to side) and flexion at MCP / PIP / DIP, all in radians
  function setFinger(i, yaw, phi, th) {
    const p = B['p' + i], m = B['m' + i], d = B['d' + i], jp = bones.indexOf(p);
    p.quaternion.copy(bindQ[jp]).multiply(tmpQ.setFromAxisAngle(ay, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(ax, phi));
    m.quaternion.setFromAxisAngle(ax, th); d.quaternion.setFromAxisAngle(ax, th * DIP_K);
  }
  function setThumb(a0, a1, a2, abd = 0) {
    const t0 = B.t0, j0 = bones.indexOf(t0);
    t0.quaternion.copy(bindQ[j0]).multiply(tmpQ.setFromAxisAngle(ay, abd)).multiply(new THREE.Quaternion().setFromAxisAngle(ax, a0));
    B.t1.quaternion.setFromAxisAngle(ax, a1); B.t2.quaternion.setFromAxisAngle(ax, a2);
  }
  function setCup(k) { B.mc2.quaternion.setFromAxisAngle(V(0, 0, 1), -0.03 * k).multiply(tmpQ.setFromAxisAngle(ax, 0.05 * k)); B.mc3.quaternion.setFromAxisAngle(V(0, 0, 1), -0.07 * k).multiply(tmpQ.setFromAxisAngle(ax, 0.1 * k)); }
  // knuckle (MCP) joint of finger i in the rig's canonical frame, after the metacarpal cup
  const kn = (i, out = new THREE.Vector3()) => { B['mc' + i].updateWorldMatrix(true, false); return rig.worldToLocal(B['p' + i].getWorldPosition(out)); };
  // world position of the thumb's pad
  const thumbPad = V(0, -THUMB.r[3] * 0.95, THUMB.len[2] - THUMB.r[3] * 0.6);
  const thumbTip = (out = new THREE.Vector3()) => { B.t2.updateWorldMatrix(true, false); return B.t2.localToWorld(out.copy(thumbPad)); };
  return { root, rig, mesh, bones: B, setFinger, setThumb, setCup, knuckle: kn, thumbTip, FINGERS, THUMB, side };
}
export { FINGERS, THUMB };
