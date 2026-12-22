// Small signed-distance toolkit: shapes, smooth union, and a surface-nets mesher
// that only samples finely near the surface (a coarse pass finds the band).
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const smax = (a, b, k) => -smin(-a, -b, k);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export function ellipsoid(p, c, r) { const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z; const k0 = Math.hypot(x / r.x, y / r.y, z / r.z), k1 = Math.hypot(x / (r.x * r.x), y / (r.y * r.y), z / (r.z * r.z)); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r.x, r.y, r.z); }
const _pa = new THREE.Vector3(), _ba = new THREE.Vector3();
export function capsule(p, a, b, ra, rb) { _pa.copy(p).sub(a); _ba.copy(b).sub(a); const h = Math.max(0, Math.min(1, _pa.dot(_ba) / _ba.dot(_ba))); return _pa.sub(_ba.multiplyScalar(h)).length() - (ra + (rb - ra) * h); }
export function roundBox(p, c, h, r) { const qx = Math.abs(p.x - c.x) - h.x + r, qy = Math.abs(p.y - c.y) - h.y + r, qz = Math.abs(p.z - c.z) - h.z + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; }

// A model is a list of parts { f(p) -> distance, c: centre, R: bound radius, k: blend, id }.
// eval returns the blended distance; nearest returns the id of the closest part (for colouring).
export function model(parts) {
  const ev = (p) => { let d = 1e9; for (const q of parts) { if (p.distanceTo(q.c) - q.R > d + q.k) continue; d = smin(d, q.f(p), q.k); } return d; };
  const nearest = (p) => { let best = 1e9, id = null; for (const q of parts) { if (p.distanceTo(q.c) - q.R > best) continue; const d = q.f(p); if (d < best) { best = d; id = q.id; } } return id; };
  // soft colour: blend the parts within a short distance of the closest one, so seams don't stair-step
  const blend = (p, tint, out) => { let ds = []; let best = 1e9; for (const q of parts) { if (p.distanceTo(q.c) - q.R > best + 0.6) continue; const d = q.f(p); ds.push([q.id, d]); if (d < best) best = d; } let w = 0; out.setRGB(0, 0, 0); for (const [id, d] of ds) { if (d > best + 0.6) continue; const k = Math.exp(-(d - best) / 0.12); const c = tint[id]; out.r += c.r * k; out.g += c.g * k; out.b += c.b * k; w += k; } out.r /= w; out.g /= w; out.b /= w; return out; };
  return { ev, nearest, blend };
}

export function surfaceNets(f, min, max, step) {
  const nx = Math.ceil((max.x - min.x) / step) + 1, ny = Math.ceil((max.y - min.y) / step) + 1, nz = Math.ceil((max.z - min.z) / step) + 1;
  const val = new Float32Array(nx * ny * nz); const p = new THREE.Vector3();
  const idx = (i, j, k) => i + nx * (j + ny * k);
  // coarse pass every 4th sample; fine samples far from the surface reuse the coarse value
  const C = 4, cx = Math.ceil(nx / C) + 1, cy = Math.ceil(ny / C) + 1, cz = Math.ceil(nz / C) + 1; const coarse = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { p.set(min.x + i * C * step, min.y + j * C * step, min.z + k * C * step); coarse[i + cx * (j + cy * k)] = f(p); }
  const band = C * step * 1.15; // nearest coarse sample is within ~0.87*C*step; SDFs here are ~1-Lipschitz
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const vc = coarse[Math.round(i / C) + cx * (Math.round(j / C) + cy * Math.round(k / C))];
    if (Math.abs(vc) > band) { val[idx(i, j, k)] = vc; continue; }
    p.set(min.x + i * step, min.y + j * step, min.z + k * step); val[idx(i, j, k)] = f(p);
  }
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

// Mesh a model into a BufferGeometry with gradient normals and per-vertex colour from the nearest part.
export function meshModel(m, min, max, step, colourOf) {
  const net = surfaceNets(m.ev, min, max, step);
  const n = net.pos.length / 3; const nrm = new Float32Array(net.pos.length), col = new Float32Array(net.pos.length);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), e = step * 0.25, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.fromArray(net.pos, i * 3);
    const gx = m.ev(q.copy(p).setX(p.x + e)) - m.ev(q.copy(p).setX(p.x - e)), gy = m.ev(q.copy(p).setY(p.y + e)) - m.ev(q.copy(p).setY(p.y - e)), gz = m.ev(q.copy(p).setZ(p.z + e)) - m.ev(q.copy(p).setZ(p.z - e));
    const l = Math.hypot(gx, gy, gz) || 1; nrm[i * 3] = gx / l; nrm[i * 3 + 1] = gy / l; nrm[i * 3 + 2] = gz / l;
    colourOf(m, p, c); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(net.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(net.index);
  g.computeBoundingSphere(); return g;
}
