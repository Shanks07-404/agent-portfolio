// Figure geometry: everything that is pure computation (sculpting, meshing, skin weights, the wrist search).
// It runs inside a Web Worker so the page stays responsive while the person is built.
import * as THREE from 'three';
import { V, ellipsoid, capsule, roundBox, model, meshModel, smax, smin } from './sdf.js';
import { buildHandGeometry, solveFinger, FINGERS, undersidePoints } from './hand.js';

const D2R = Math.PI / 180;
export const COL = { hood: 0x34363c, rib: 0x26282d, pants: 0x1d1e23, skin: 0xc08b6a, cheek: 0xc2866a, lip: 0xa86a58, shoe: 0x2b2c31, sole: 0xe9e7e1, cord: 0xd9d5cc, hair: 0x17110e };

const P = (id, k, c, R, f, bones) => ({ id, k, c, R, f, bones });
const E = (id, k, c, r, bones) => P(id, k, c, Math.max(r.x, r.y, r.z), (p) => ellipsoid(p, c, r), bones);
const C = (id, k, a, b, ra, rb, bones) => P(id, k, a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2 + Math.max(ra, rb), (p) => capsule(p, a, b, ra, rb), bones);
const B = (id, k, c, h, r, bones) => P(id, k, c, h.length(), (p) => roundBox(p, c, h, r), bones);


// ---------- hand pose: tilt from forearm pronation, knuckles up from wrist extension ----------
export const PITCH = 11 * D2R, ROLL = 24 * D2R, YAW_IN = 3 * D2R;
export const rootQ = (side) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), side * YAW_IN).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), PITCH)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI));
export const rigQ = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), ROLL);
export const REST_H = [0.03, 0.03, 0.06, 0.12]; // fingertips rest lightly on the home row; the little finger floats a little
export const PREF = { phi: [0.58, 0.52, 0.45, 0.28], th: [0.72, 0.75, 0.7, 0.5] };

// search for the wrist position that puts the fingers in the measured typing posture
// lowest clearance of the palm's underside: above the key tops over the keyboard, above the desk elsewhere
export function clearance(Mx, env, tmp = V(0, 0, 0)) {
  let min = 1e9; const [x0, x1, z0, z1] = env.box;
  for (const q of undersidePoints()) {
    tmp.copy(q).applyMatrix4(Mx);
    const h = (tmp.x > x0 && tmp.x < x1 && tmp.z > z0 && tmp.z < z1)
      ? (tmp.x - env.p.x) * env.n.x + (tmp.y - env.p.y) * env.n.y + (tmp.z - env.p.z) * env.n.z
      : tmp.y - env.desk;
    if (h < min) min = h;
  }
  return min;
}
export const CLEAR = 0.15; // keep ~3 mm of air under the palm

export function solveHome(side, homeRestH, env) {
  const h = side > 0 ? 1 : 0, Q = rootQ(side), S = V(side < 0 ? -1 : 1, 1, 1);
  const cen = homeRestH.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(0.25);
  const Mx = new THREE.Matrix4(), R = new THREE.Matrix4().makeRotationFromQuaternion(rigQ), inv = new THREE.Matrix4(), v = V(0, 0, 0), sol = {};
  let best = 1e9, bestW = null;
  for (let b = 3; b <= 9; b += 0.25) for (let up = -0.5; up <= 4; up += 0.25) for (let lat = -1.5; lat <= 1.5; lat += 0.25) {
    const W = cen.clone().add(V(side * lat, up, b));
    Mx.compose(W, Q, S).multiply(R); inv.copy(Mx).invert();
    let s = 0;
    for (let i = 0; i < 4; i++) {
      v.copy(homeRestH[i]).applyMatrix4(inv).sub(FINGERS[i].mcp).applyAxisAngle(V(0, 1, 0), -FINGERS[i].yaw);
      solveFinger(i, v, sol);
      s += (sol.phi - PREF.phi[i]) ** 2 + 0.7 * (sol.th - PREF.th[i]) ** 2 + 3 * sol.yaw ** 2 + 40 * sol.err ** 2;
    }
    const c = clearance(Mx, env); if (c < CLEAR) s += (CLEAR - c) * 40; // the palm must stay above the keys and desk
    if (s < best) { best = s; bestW = W; }
  }
  return bestW;
}

// skin weights: each vertex uses the bones its part allows, weighted by inverse distance to the bone segments
function skinWeights(geo, parts, defs, nearest, power = 4, soft = 0.35) {
  const pos = geo.attributes.position, n = pos.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = new THREE.Vector3();
  const idx = Object.fromEntries(defs.map((d, i) => [d.name, i]));
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i); const part = nearest(p); const cand = part.bones || [defs[0].name];
    const w = cand.map(nm => { const d = defs[idx[nm]]; return [idx[nm], Math.pow(1 / (capsule(p, d.a, d.b, 0, 0) + soft), power)]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = w.reduce((s, x) => s + x[1], 0);
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k] ? w[k][0] : 0; sw[i * 4 + k] = w[k] ? w[k][1] / tot : 0; }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
}
const nearestOf = (parts) => (p) => { let best = 1e9, bp = parts[0]; for (const q of parts) { if (p.distanceTo(q.c) - q.R > best) continue; const d = q.f(p); if (d < best) { best = d; bp = q; } } return bp; };


// body layout: shoulders, elbows, cuffs, bones and the sculpted parts, given the two wrist positions
export function layout(W0) {
  const SH = [V(-9.4, 52.8, -1.6), V(9.4, 52.8, -1.6)], EL = [V(-11.4, 38.7, -6.0), V(11.4, 38.7, -6.0)];
  const CUFF = [0, 1].map(i => { const back = V(0, 0, -1).applyQuaternion(rootQ(i ? 1 : -1)); return [W0[i].clone().addScaledVector(back, 2.3), W0[i].clone().addScaledVector(back, 0.35)]; });
  const side = (i) => i ? 'R' : 'L';
  const boneDefs = [
    { name: 'hips', at: V(0, 28, 1), a: V(0, 22, 1), b: V(0, 31, 1) },
    { name: 'spine', parent: 'hips', at: V(0, 34, 0.6), a: V(0, 31, 0.8), b: V(0, 39, 0.2) },
    { name: 'chest', parent: 'spine', at: V(0, 42, -0.4), a: V(0, 39, 0.2), b: V(0, 50.5, -1.4) },
    { name: 'neck', parent: 'chest', at: V(0, 52.6, -2.4), a: V(0, 52, -2.3), b: V(0, 57, -3.0) },
    { name: 'head', parent: 'neck', at: V(0, 58.2, -3.1), a: V(0, 58, -3.1), b: V(0, 64, -3.6) },
    ...[0, 1].flatMap(i => [
      { name: 'clav' + side(i), parent: 'chest', at: V(i ? 1.6 : -1.6, 51.5, -1.8), a: V(i ? 2 : -2, 51.5, -1.8), b: SH[i] },
      { name: 'upper' + side(i), parent: 'clav' + side(i), at: SH[i], a: SH[i], b: EL[i] },
      { name: 'fore' + side(i), parent: 'upper' + side(i), at: EL[i], a: EL[i], b: CUFF[i][1] }
    ])
  ];
  const torsoB = ['hips', 'spine', 'chest', 'clavL', 'clavR', 'upperL', 'upperR'];
  const parts = [
    // seated legs and sneakers
    E('pants', 1.6, V(0, 30.2, 1.6), V(8.0, 4.8, 7.2), ['hips']),
    ...[-1, 1].flatMap(sd => [
      C('pants', 1.4, V(sd * 4.4, 30.2, -1), V(sd * 5.0, 29.8, -15.5), 4.1, 3.5, ['hips']),
      E('pants', 1.0, V(sd * 5.1, 29.2, -16.3), V(3.4, 3.5, 3.3), ['hips']),
      C('pants', 1.0, V(sd * 5.1, 27.5, -16.8), V(sd * 5.2, 6.2, -17.6), 3.05, 2.35, ['hips']),
      C('rib', 0.6, V(sd * 5.2, 6.4, -17.6), V(sd * 5.2, 4.4, -17.8), 2.45, 2.4, ['hips']),
      B('shoe', 0.9, V(sd * 5.3, 2.7, -20.2), V(2.55, 1.85, 5.0), 1.5, ['hips']),
      B('sole', 0.5, V(sd * 5.3, 0.75, -20.3), V(2.75, 0.75, 5.35), 0.6, ['hips'])
    ]),
    // hoodie torso, leaning a little toward the screen
    E('rib', 1.2, V(0, 31.4, 0.9), V(8.7, 1.7, 6.9), ['hips', 'spine']),
    E('hood', 2.0, V(0, 36.4, 0.3), V(8.2, 6.8, 6.2), torsoB),
    E('hood', 2.2, V(0, 44.8, -0.9), V(9.1, 7.6, 6.3), torsoB),
    E('hood', 2.0, V(0, 50.6, -1.6), V(8.3, 4.6, 5.4), torsoB),
    ...[-1, 1].map(sd => E('hood', 2.2, V(sd * 8.3, 51.6, -1.4), V(3.7, 3.3, 3.7), torsoB)),
    B('hood', 0.6, V(0, 35.6, -6.3), V(5.2, 2.8, 0.55), 0.5, ['spine', 'chest']), // kangaroo pocket
    // hood bunched behind the neck, ribbed neckline, neck
    P('hood', 1.2, V(0, 54.6, 2.9), 7.5, (p) => smax(ellipsoid(p, V(0, 54.6, 2.9), V(6.6, 2.9, 3.7)), -ellipsoid(p, V(0, 55.9, 0.4), V(4.2, 2.8, 3.2)), 0.6), ['chest', 'neck']),
    P('rib', 0.5, V(0, 53.9, -2.4), 4, (p) => { const z = p.z + 2.4; return Math.hypot(Math.hypot(p.x, z * 1.08) - 3.0, p.y - 53.9) - 0.6; }, ['chest', 'neck']),
    C('skin', 1.0, V(0, 53.2, -2.4), V(0, 58.6, -3.2), 2.3, 2.15, ['chest', 'neck']),
    // sleeves: shoulder -> elbow -> wrist; the cuff lines up with the hand, so the wrist bends at the cuff
    ...[0, 1].flatMap(i => {
      const s = side(i), arm = ['chest', 'clav' + s, 'upper' + s, 'fore' + s];
      // a couple of soft folds on the inside of the elbow
      const fold = (p) => capsule(p, EL[i].clone().add(V(0, 0.6, -1.6)), EL[i].clone().add(V(i ? -1.2 : 1.2, 1.2, -2.6)), 0.5, 0.35);
      return [
        C('hood', 1.4, SH[i], EL[i], 2.75, 2.3, arm),
        P('hood', 1.0, EL[i].clone().lerp(CUFF[i][0], 0.5), 9, (p) => smin(capsule(p, EL[i], CUFF[i][0], 2.25, 1.85), fold(p), 0.5), arm),
        C('rib', 0.45, CUFF[i][0], CUFF[i][1], 1.78, 1.68, arm)
      ];
    })
  ];
  return { SH, EL, CUFF, side, boneDefs, parts };
}

// head and hair, in figure space (the head bone pivot is HP)
export function headLayout(boneDefs) {
  const HP = boneDefs.find(d => d.name === 'head').at; // head bone pivot
  const HC = V(0, 62.6, -4.0);
  const headParts = [
    E('skin', 1.1, HC.clone().add(V(0, 0.6, 0.4)), V(3.95, 4.55, 4.7)),                    // cranium
    E('skin', 1.0, V(0, 60.2, -6.1), V(3.05, 3.0, 2.7)),                                      // face
    E('skin', 0.6, V(0, 58.0, -7.55), V(1.2, 0.9, 1.0)),                                    // chin
    ...[-1, 1].map(sd => C('skin', 0.9, V(sd * 2.7, 59.6, -3.6), V(sd * 1.15, 58.0, -6.9), 0.62, 0.52)), // jaw
    ...[-1, 1].map(sd => E('cheek', 0.9, V(sd * 2.3, 61.4, -6.75), V(1.0, 0.62, 0.8))),          // cheekbones
    E('skin', 0.8, V(0, 63.35, -7.55), V(2.9, 0.55, 0.85)),                                      // brow ridge
    C('skin', 0.35, V(0, 62.7, -8.55), V(0, 60.95, -9.55), 0.26, 0.36),                          // nose bridge
    E('skin', 0.3, V(0, 60.7, -9.4), V(0.38, 0.36, 0.38)),                                      // nose tip
    ...[-1, 1].map(sd => E('skin', 0.25, V(sd * 0.45, 60.55, -9.0), V(0.28, 0.24, 0.3))),      // nostril wings
    E('lip', 0.3, V(0, 59.42, -8.68), V(1.0, 0.27, 0.38)), E('lip', 0.3, V(0, 59.0, -8.6), V(0.9, 0.28, 0.38)),
    ...[-1, 1].map(sd => P('skin', 0.4, V(sd * 3.95, 62.0, -3.6), 1.5, (p) => smax(ellipsoid(p, V(sd * 3.95, 62.0, -3.6), V(0.45, 1.35, 0.95)), -ellipsoid(p, V(sd * 4.3, 62.0, -3.5), V(0.28, 0.95, 0.6)), 0.2))), // ears
    C('skin', 0.8, V(0, 56.3, -3.0), V(0, 59.0, -3.4), 2.2, 2.2)
  ];
  const sockets = [-1, 1].map(sd => [V(sd * 1.45, 62.45, -8.05), V(0.92, 0.6, 0.72)]);
  const hm = model(headParts); const mouth = [V(0, 59.2, -8.98), V(0.92, 0.045, 0.3)];
  const headSDF = { ev: (p) => { let d = hm.ev(p); for (const [c, r] of sockets) d = smax(d, -ellipsoid(p, c, r), 0.35); return smax(d, -ellipsoid(p, mouth[0], mouth[1]), 0.05); }, blend: hm.blend };
  // hair: short, textured, combed back; ears left uncovered
  // hairline: about a third of the face above the brows at the front, down to the nape at the back
  const hairY = (z) => z < -6.5 ? 66.2 : z < -3 ? 66.2 - (z + 6.5) / 3.5 * 5.0 : z < 0 ? 61.2 - (z + 3) / 3 * 2.3 : 58.9;
  const hairSDF = { ev: (p) => {
    const shell = ellipsoid(p, V(0, 63.5, -3.7), V(4.35, 4.95, 5.1)) - 0.09 * Math.sin(p.x * 9 + p.z * 1.3 + Math.sin(p.z * 2.1) * 2) - 0.06 * Math.sin(p.y * 5 + p.x * 3);
    let d = smax(shell, hairY(p.z) - p.y, 0.4);
    for (const sd of [-1, 1]) d = smax(d, -ellipsoid(p, V(sd * 4.1, 61.6, -3.6), V(1.1, 1.7, 1.35)), 0.4);
    return smax(d, -ellipsoid(p, V(0, 62.0, -9.6), V(4.2, 3.0, 1.6)), 0.4);
  } };
  return { HP, HC, headParts, hm, headSDF, hairSDF };
}

const toData = (g) => { const d = { index: g.index.array }; for (const k of Object.keys(g.attributes)) d[k] = g.attributes[k].array; return d; };
export function fromData(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3));
  if (d.color) g.setAttribute('color', new THREE.BufferAttribute(d.color, 3));
  if (d.skinIndex) { g.setAttribute('skinIndex', new THREE.BufferAttribute(d.skinIndex, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(d.skinWeight, 4)); }
  g.setIndex(new THREE.BufferAttribute(d.index, 1)); g.computeBoundingSphere(); return g;
}
export const transferables = (r) => [r.hand, r.body, r.head, r.hair].flatMap(d => Object.values(d).map(a => a.buffer));

// input: { LOW, homeRest: [[x,y,z] x4] x2 } -> W0 and the four meshes as typed arrays
export function computeFigure({ LOW, homeRest, env }) {
  const HR = homeRest.map(h => h.map(a => V(...a)));
  const E = { p: V(...env.p), n: V(...env.n), box: env.box, desk: env.desk };
  const W0 = [solveHome(-1, HR[0], E), solveHome(1, HR[1], E)];
  const tint = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, new THREE.Color(v)]));
  const hand = buildHandGeometry(LOW);
  const L = layout(W0);
  const body = model(L.parts);
  const bodyGeo = meshModel(body, V(-16, -0.3, -27), V(16, 59.5, 9.5), LOW ? 0.5 : 0.38, (m, p, c) => m.blend(p, tint, c));
  skinWeights(bodyGeo, L.parts, L.boneDefs, nearestOf(L.parts));
  const H = headLayout(L.boneDefs), HP = H.HP;
  const hg = meshModel(H.headSDF, V(-5.0, 55.5, -10.8), V(5.0, 68.5, 1.8), LOW ? 0.2 : 0.12, (m, p, c) => H.hm.blend(p, tint, c)); hg.translate(-HP.x, -HP.y, -HP.z);
  const hairGeo = meshModel(H.hairSDF, V(-5.2, 57.5, -10.2), V(5.2, 69.2, 2.4), LOW ? 0.22 : 0.13, (m, p, c) => c.copy(tint.hair)); hairGeo.translate(-HP.x, -HP.y, -HP.z);
  return { W0: W0.map(w => w.toArray()), hand: toData(hand), body: toData(bodyGeo), head: toData(hg), hair: toData(hairGeo) };
}
