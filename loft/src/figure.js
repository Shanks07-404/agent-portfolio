// The person at the desk: a sculpted figure in a hoodie (signed distance fields, smooth-meshed),
// arms resting clear of the desk edge, and hands with real fingers that type on the home row.
import * as THREE from 'three';
import { V, ellipsoid, capsule, roundBox, model, meshModel, smax } from './sdf.js';
import { std } from './util.js';

const COL = { hood: 0x34363c, rib: 0x26282d, pants: 0x1d1e23, skin: 0xc08b6a, shoe: 0x2b2c31, sole: 0xe9e7e1, tag: 0xc23b2e, cord: 0xd9d5cc, hair: 0x18120f, lip: 0xa8705a };
const P = (id, k, c, R, f) => ({ id, k, c, R, f });
const E = (id, k, c, r) => P(id, k, c, Math.max(r.x, r.y, r.z), (p) => ellipsoid(p, c, r));
const C = (id, k, a, b, ra, rb) => P(id, k, a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2 + Math.max(ra, rb), (p) => capsule(p, a, b, ra, rb));
const B = (id, k, c, h, r) => P(id, k, c, h.length(), (p) => roundBox(p, c, h, r));

// fabric / skin shading: a fine knit (or pores) from object-space noise, so close-ups don't look flat
function clothMat(kind) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'skin' ? 0.55 : kind === 'hair' ? 0.75 : 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    const freq = kind === 'skin' ? '9.0' : kind === 'hair' ? '5.0, 5.0, 26.0' : '7.0';
    const amp = kind === 'skin' ? '0.05' : kind === 'hair' ? '0.35' : '0.12';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nfloat fh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\n float nz = fn(vObj * vec3(${freq})) * 0.6 + fn(vObj * vec3(${freq}) * 2.7) * 0.4; diffuseColor.rgb *= 1.0 - ${amp} + nz * ${amp} * 2.0;`);
  };
  m.customProgramCacheKey = () => 'figure-' + kind; return m;
}

const paint = (geo, c) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };

// ---------- a hand: sculpted palm + three-joint fingers and a thumb ----------
function buildHand(s, skinMat, nailMat, LOW) {
  const hand = new THREE.Group();
  const tx = s; // thumb side, in hand space (x)
  const parts = [
    B('skin', 0.4, V(0, 0, 2.6), V(1.95, 0.5, 2.4), 0.45),
    C('skin', 0.35, V(-1.8, 0.1, 4.75), V(1.8, 0.1, 4.75), 0.48, 0.48), // knuckle ridge
    E('skin', 0.45, V(tx * 1.7, -0.2, 1.6), V(0.85, 0.65, 1.5)), // thumb muscle
    C('skin', 0.5, V(0, -0.1, -0.4), V(0, 0, 1.0), 0.9, 1.0), // wrist
    ...[-1.45, -0.48, 0.48, 1.42].map(x => E('skin', 0.3, V(x, 0.3, 4.7), V(0.46, 0.3, 0.48))) // knuckles
  ];
  const m = model(parts); const col = new THREE.Color(COL.skin);
  const g = meshModel(m, V(-3.4, -2, -2.8), V(3.4, 2, 6.2), LOW ? 0.16 : 0.12, (m, p, c) => c.copy(col));
  const palm = new THREE.Mesh(g, skinMat); palm.castShadow = true; palm.receiveShadow = true; hand.add(palm);
  // fingers: index next to the thumb
  const defs = [
    { x: 1.45, len: [2.15, 1.35, 1.0], r: [0.44, 0.4, 0.36], spread: 0.06, rest: [0.32, 0.78, 0.36] },
    { x: 0.48, len: [2.35, 1.5, 1.05], r: [0.45, 0.41, 0.37], spread: 0.0, rest: [0.36, 0.82, 0.38] },
    { x: -0.48, len: [2.2, 1.42, 1.0], r: [0.43, 0.39, 0.35], spread: -0.05, rest: [0.36, 0.82, 0.38] },
    { x: -1.42, len: [1.75, 1.12, 0.9], r: [0.39, 0.35, 0.32], spread: -0.12, rest: [0.3, 0.74, 0.34] }
  ];
  const skinC = new THREE.Color(COL.skin);
  const seg = (len, r, parent) => { const geo = new THREE.CapsuleGeometry(r, len, 6, 14); geo.rotateX(Math.PI / 2); geo.translate(0, 0, len / 2); paint(geo, skinC); const mm = new THREE.Mesh(geo, skinMat); mm.castShadow = true; parent.add(mm); return mm; };
  const fingers = defs.map(d => {
    const base = new THREE.Group(); base.position.set(tx * d.x, 0.15, 4.85); base.rotation.y = tx * d.spread; hand.add(base);
    const j = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    base.add(j[0]); seg(d.len[0], d.r[0], j[0]);
    j[1].position.z = d.len[0]; j[0].add(j[1]); seg(d.len[1], d.r[1], j[1]);
    j[2].position.z = d.len[1]; j[1].add(j[2]); seg(d.len[2], d.r[2], j[2]);
    const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nailMat); nail.scale.set(d.r[2] * 0.78, 0.07, d.r[2] * 1.1); nail.position.set(0, d.r[2] * 0.86, d.len[2] * 0.62); j[2].add(nail);
    const tip = new THREE.Object3D(); tip.position.set(0, -d.r[2] * 0.5, d.len[2] + d.r[2] * 0.6); j[2].add(tip);
    j.forEach((q, i) => { q.rotation.x = d.rest[i]; });
    return { j, rest: d.rest, tip, press: 0, t0: -9 };
  });
  // thumb: angled in under the index finger, toward the space bar
  const tb = new THREE.Group(); tb.position.set(tx * 2.15, -0.45, 1.9); tb.rotation.set(0.55, -tx * 0.55, -tx * 0.5); hand.add(tb);
  const t1 = new THREE.Group(); tb.add(t1); seg(1.9, 0.53, t1);
  const t2 = new THREE.Group(); t2.position.z = 1.9; t1.add(t2); seg(1.5, 0.47, t2);
  const tn = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nailMat); tn.scale.set(0.38, 0.07, 0.5); tn.position.set(0, 0.42, 1.0); t2.add(tn);
  t2.rotation.x = 0.35;
  const thumb = { j: [t1, t2], rest: [0, 0.35], press: 0, t0: -9 };
  return { hand, fingers, thumb };
}

export function buildFigure(g, M, LOW) {
  const F = new THREE.Group(); F.name = 'Figure'; F.position.set(85, 0, -113); g.add(F);
  const skinMat = clothMat('skin'), hoodMat = clothMat('cloth'), hairMat = clothMat('hair');
  const nailMat = std(0xe0b4a4, { roughness: 0.35 });
  // ---- hands first: place them so the fingertips rest on the home row, then shape the arms to them ----
  const KEY_TOP = 39.55, HOME_Z = -24.55; // keycap tops and the home row, in figure space
  const hands = [-1, 1].map(s => {
    const h = buildHand(s, skinMat, nailMat, LOW);
    const W = V(s < 0 ? -5.7 : 5.0, 41, -16.5);
    const f = V(-s * 0.2, -0.42, -1).normalize(); const x = V(0, 1, 0).cross(f).normalize(); const y = f.clone().cross(x);
    h.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, f)); h.hand.position.copy(W); F.add(h.hand);
    F.updateMatrixWorld(true);
    const tip = F.worldToLocal(h.fingers[1].tip.getWorldPosition(new THREE.Vector3()));
    W.y += (KEY_TOP + 0.05) - tip.y; W.z += HOME_Z - tip.z; h.hand.position.copy(W);
    return { ...h, s, W, f, base: W.clone() };
  });
  // ---- body ----
  const SH = [V(-9.3, 50.6, -1.6), V(9.3, 50.6, -1.6)], EL = [V(-12.2, hands[0].W.y - 0.9, -5.6), V(12.0, hands[1].W.y - 0.9, -5.6)];
  const parts = [
    // seated legs and sneakers
    E('pants', 1.6, V(0, 30.2, 1.6), V(8.0, 4.8, 7.2)),
    ...[-1, 1].flatMap(sd => [
      C('pants', 1.4, V(sd * 4.4, 30.2, -1), V(sd * 5.0, 29.8, -15.5), 4.1, 3.5),
      E('pants', 1.0, V(sd * 5.1, 29.2, -16.3), V(3.4, 3.5, 3.3)),
      C('pants', 1.0, V(sd * 5.1, 27.5, -16.8), V(sd * 5.2, 6.2, -17.6), 3.05, 2.35),
      C('rib', 0.6, V(sd * 5.2, 6.4, -17.6), V(sd * 5.2, 4.4, -17.8), 2.45, 2.4),
      B('shoe', 0.9, V(sd * 5.3, 2.7, -20.2), V(2.55, 1.85, 5.0), 1.5),
      B('sole', 0.5, V(sd * 5.3, 0.75, -20.3), V(2.75, 0.75, 5.35), 0.6),
    ]),
    // hoodie torso, leaning a little toward the screen
    E('rib', 1.2, V(0, 31.4, 0.9), V(8.7, 1.7, 6.9)),
    E('hood', 2.0, V(0, 36, 0.3), V(8.3, 6.6, 6.3)),
    E('hood', 2.2, V(0, 43.6, -0.9), V(9.2, 7.0, 6.4)),
    E('hood', 2.0, V(0, 48.6, -1.6), V(8.4, 4.4, 5.5)),
    ...[-1, 1].map(sd => E('hood', 2.2, V(sd * 8.5, 49.8, -1.4), V(4.3, 3.5, 4.0))),
    B('hood', 0.6, V(0, 35.2, -6.35), V(5.2, 2.8, 0.55), 0.5), // kangaroo pocket
    // hood bunched behind the neck
    P('hood', 1.2, V(0, 52.3, 2.9), 7.5, (p) => smax(ellipsoid(p, V(0, 52.3, 2.9), V(6.6, 2.9, 3.7)), -ellipsoid(p, V(0, 53.6, 0.4), V(4.2, 2.8, 3.2)), 0.6)),
    P('rib', 0.5, V(0, 51.6, -2.4), 4, (p) => { const x = p.x, z = p.z + 2.4; const q = Math.hypot(Math.hypot(x, z * 1.08) - 3.05, p.y - 51.6); return q - 0.62; }),
    C('skin', 1.0, V(0, 51, -2.3), V(0, 56.2, -3.1), 2.35, 2.25), // neck
    // sleeves: shoulder → elbow → wrist, with ribbed cuffs ending at the hand
    ...hands.flatMap((h, i) => {
      const S = SH[i], El = EL[i], W = h.W; const back = W.clone().sub(El).normalize();
      return [
        C('hood', 1.4, S, El, 2.75, 2.35),
        C('hood', 0.9, El, W.clone().addScaledVector(back, -2.3), 2.3, 1.85),
        C('rib', 0.4, W.clone().addScaledVector(back, -2.4), W.clone().addScaledVector(back, -0.6), 1.75, 1.6)
      ];
    })
  ];
  const body = model(parts);
  const tint = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, new THREE.Color(v)]));
  const bodyGeo = meshModel(body, V(-16, -0.3, -27), V(16, 58.5, 9.5), LOW ? 0.5 : 0.38, (m, p, c) => m.blend(p, tint, c));
  const bodyMesh = new THREE.Mesh(bodyGeo, hoodMat); bodyMesh.name = 'Figure Body'; bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; F.add(bodyMesh);
  // ---- head (its own group so it can move a little), hair and headphones ----
  const PIV = V(0, 55.6, -3.0);
  const head = new THREE.Group(); head.position.copy(PIV); F.add(head);
  const HC = V(0, 60.6, -3.9);
  const headParts = [
    E('skin', 1.2, HC, V(4.85, 5.85, 5.45)),
    E('skin', 1.1, V(0, 57.3, -6.7), V(3.55, 2.6, 3.1)),
    C('skin', 0.5, V(0, 59.9, -8.9), V(0, 58.9, -9.55), 0.42, 0.52), // nose
    E('lip', 0.3, V(0, 57.1, -9.05), V(1.3, 0.35, 0.5)),
    ...[-1, 1].map(sd => E('skin', 0.5, V(sd * 4.8, 60.1, -3.6), V(0.8, 1.75, 1.25))),
    C('skin', 0.8, V(0, 55.2, -3.0), V(0, 57.5, -3.4), 2.3, 2.3)
  ];
  const hm = model(headParts);
  const hg = meshModel(hm, V(-6.2, 53.5, -11), V(6.2, 67.2, 2.5), LOW ? 0.24 : 0.18, (m, p, c) => m.blend(p, tint, c)); hg.translate(-PIV.x, -PIV.y, -PIV.z);
  const headMesh = new THREE.Mesh(hg, skinMat); headMesh.castShadow = true; head.add(headMesh);
  // hair: a textured shell over the skull, above a hairline that sits higher at the forehead
  const hairY = (z) => z > -2.5 ? 57.2 : 57.2 + (-(z + 2.5)) * 0.95;
  const hair = model([P('hair', 0.5, HC, 7.5, (p) => {
    const shell = ellipsoid(p, V(0, 61.2, -3.6), V(5.3, 6.2, 5.9)) - 0.18 * Math.sin(p.x * 3.1 + p.z * 1.7) * Math.sin(p.y * 2.3 + p.x);
    return smax(smax(shell, hairY(p.z) - p.y, 0.5), -ellipsoid(p, V(0, 59.6, -9.5), V(4.2, 3.2, 1.5)), 0.5);
  })]);
  const hairGeo = meshModel(hair, V(-6.4, 55.5, -10.5), V(6.4, 68, 3.2), LOW ? 0.24 : 0.18, (m, p, c) => c.copy(tint.hair)); hairGeo.translate(-PIV.x, -PIV.y, -PIV.z);
  const hairMesh = new THREE.Mesh(hairGeo, hairMat); hairMesh.castShadow = true; head.add(hairMesh);
  const eyeMat = std(0x16110e, { roughness: 0.15 }), white = std(0xece6df, { roughness: 0.3 }), browMat = std(COL.hair, { roughness: 0.9 });
  [-1, 1].forEach(sd => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), white); e.scale.set(1, 0.72, 0.5); e.position.set(sd * 1.75 - PIV.x, 61.05 - PIV.y, -8.55 - PIV.z); head.add(e);
    const i = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), eyeMat); i.position.set(sd * 1.72 - PIV.x, 60.98 - PIV.y, -8.8 - PIV.z); head.add(i);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.4, 4, 8), browMat); b.rotation.z = Math.PI / 2 + sd * 0.12; b.position.set(sd * 1.8 - PIV.x, 62.25 - PIV.y, -8.55 - PIV.z); head.add(b);
  });
  const cordMat = std(COL.cord, { roughness: 0.8 }), agMat = std(0x8a8d93, { metalness: 0.7, roughness: 0.35 });
  [-1, 1].forEach(sd => {
    const pts = [V(sd * 1.5, 51.4, -6.3), V(sd * 1.8, 48.5, -7.35), V(sd * 2.05, 45.2, -7.95), V(sd * 2.1, 44.2, -8.0)];
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.2, 8), cordMat); t.castShadow = true; F.add(t);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.9, 10), agMat); a.position.set(sd * 2.1, 43.8, -8.0); F.add(a);
  });
  const hpMat = std(0x1b1c1f, { roughness: 0.4 }), padMat = std(0x111113, { roughness: 0.8 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(6.15, 0.5, 12, 48, Math.PI), hpMat); band.position.set(0, 61.4 - PIV.y, -3.5 - PIV.z); head.add(band);
  [-1, 1].forEach(sd => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1.6, 32), hpMat); cup.rotation.z = Math.PI / 2; cup.position.set(sd * 5.9, 60.2 - PIV.y, -3.5 - PIV.z); head.add(cup);
    const pad = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.55, 10, 28), padMat); pad.rotation.y = Math.PI / 2; pad.position.set(sd * 5.15, 60.2 - PIV.y, -3.5 - PIV.z); head.add(pad);
  });
  // ---- typing: one keystroke at a time, mostly index and middle fingers, thumbs on the space bar ----
  let next = 0, pause = 0, nextPause = 6 + Math.random() * 6;
  function update(t, dt) {
    if (t > nextPause && pause <= 0) { pause = 1.2 + Math.random() * 1.8; nextPause = t + pause + 6 + Math.random() * 8; }
    pause -= dt;
    if (pause <= 0 && t > next) {
      next = t + 0.1 + Math.random() * 0.12;
      const h = hands[Math.random() < 0.5 ? 0 : 1]; const r = Math.random();
      const target = r < 0.13 ? h.thumb : h.fingers[r < 0.45 ? 0 : r < 0.72 ? 1 : r < 0.9 ? 2 : 3];
      target.t0 = t;
    }
    hands.forEach((h, i) => {
      const k = pause > 0 ? 0 : 1;
      h.hand.position.set(h.base.x + Math.sin(t * 0.7 + i * 2) * 0.25 * k, h.base.y + Math.sin(t * 1.3 + i) * 0.05, h.base.z + Math.sin(t * 0.5 + i) * 0.12);
      const lift = pause > 0 ? Math.min(1, -pause + 1.2) : 0;
      h.fingers.forEach(f => {
        const u = (t - f.t0) / 0.17; const p = u >= 0 && u < 1 ? Math.sin(u * Math.PI) : 0; const pre = u > -0.6 && u < 0 ? Math.sin((u + 0.6) / 0.6 * Math.PI) * 0.12 : 0;
        f.j[0].rotation.x = f.rest[0] + p * 0.3 - pre - lift * 0.15; f.j[1].rotation.x = f.rest[1] + p * 0.1; f.j[2].rotation.x = f.rest[2];
      });
      const u = (t - h.thumb.t0) / 0.18; const p = u >= 0 && u < 1 ? Math.sin(u * Math.PI) : 0; h.thumb.j[1].rotation.x = h.thumb.rest[1] + p * 0.35;
    });
    head.rotation.set(Math.sin(t * 0.5) * 0.03 + (pause > 0 ? -0.04 : 0), Math.sin(t * 0.23) * 0.07, 0);
  }
  return { group: F, head, hands: hands.map(h => h.hand), update };
}
