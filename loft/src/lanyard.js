// ID card on a lanyard: verlet ribbons + a rigid card (3-particle frame). Drag it, flick it, it swings back.
import * as THREE from 'three';
import { std, phys, mesh, rbox, box, group, roundedRectShape } from './util.js';
import * as T from './tex.js';

const G = 490; // 9.8 m/s² at 50 units per metre

// Monitor body the card must not pass through (AABB, with a small skin)
const OBSTACLES = [{ min: new THREE.Vector3(55.6, 47.8, -164), max: new THREE.Vector3(114.4, 71.4, -156.75) }];

export class Lanyard {
  constructor(scene, anchor) {
    this.group = group('ID Lanyard', scene);
    this.anchor = anchor.clone();
    const N = 12; this.N = N;
    const CW = 4.5, CH = 6.5, RING = 2.0; // ring top sits 2.0 above the card's top edge
    this.CW = CW; this.CH = CH; this.RING = RING;
    // the lanyard is draped over the lamp arm: one strand in front of the arm, one behind, meeting at the ring
    const P = []; const top = anchor.clone();
    const ringY = top.y - 12.2, cx = top.x, cz = top.z + 0.9;
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const t = i / (N - 1); const z0 = s ? top.z - 0.75 : top.z + 0.75; P.push({ p: new THREE.Vector3(cx + (s ? 0.25 : -0.25) * t, top.y + 0.55 - (top.y + 0.55 - ringY - 0.35) * t, z0 + (cz - z0) * t), fixed: i === 0 }); }
    // card frame: ring point + four corners (card plane faces +z)
    const ring = new THREE.Vector3(cx, ringY, cz);
    const tl = new THREE.Vector3(cx - CW / 2, ringY - RING, cz), tr = new THREE.Vector3(cx + CW / 2, ringY - RING, cz);
    const bl = new THREE.Vector3(cx - CW / 2, ringY - RING - CH, cz), br = new THREE.Vector3(cx + CW / 2, ringY - RING - CH, cz);
    P.push({ p: ring }, { p: tl }, { p: tr }, { p: bl }, { p: br });
    P.forEach(o => { o.q = o.p.clone(); });
    this.P = P;
    this.iR = 2 * N; this.iTL = 2 * N + 1; this.iTR = 2 * N + 2; this.iBL = 2 * N + 3; this.iBR = 2 * N + 4; this.iB = this.iBL;
    const C = []; const link = (a, b, stiff = 1) => C.push({ a, b, d: P[a].p.distanceTo(P[b].p), k: stiff });
    for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) link(s * N + i, s * N + i + 1, 1);
    link(N - 1, this.iR); link(2 * N - 1, this.iR);
    // rigid card: every pair of the five frame points
    const F = [this.iR, this.iTL, this.iTR, this.iBL, this.iBR]; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) link(F[i], F[j], 1);
    // keep the two strands a little apart near the arm (they straddle it)
    for (let i = 1; i < 3; i++) link(i, N + i, 0.4);
    this.C = C;
    this.grab = null; this.wind = new THREE.Vector3(); this.gravity = new THREE.Vector3(0, -G, 0);
    this.armDir = new THREE.Vector3(13, 8, 0).normalize();

    // ---- meshes ----
    const ribTex = T.textCanvas(64, 1024, (x, w, h) => { x.fillStyle = '#c23b2e'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 4, h); x.fillRect(w - 4, 0, 4, h); x.save(); x.translate(w / 2 + 9, 0); x.rotate(Math.PI / 2); x.fillStyle = '#f4eedf'; x.font = '600 26px "Instrument Sans", sans-serif'; for (let y = 30; y < h; y += 230) x.fillText('VT-3 · VRUSHANK', y, 0); x.restore(); });
    ribTex.wrapT = THREE.RepeatWrapping;
    this.ribMat = new THREE.MeshStandardMaterial({ map: ribTex, roughness: 0.8, side: THREE.DoubleSide });
    this.ribbons = [0, 1].map(() => { const g = new THREE.BufferGeometry(); const pos = new Float32Array(N * 2 * 3); const uv = new Float32Array(N * 2 * 2); const idx = [];
      for (let i = 0; i < N; i++) { uv.set([0, i / (N - 1), 1, i / (N - 1)], i * 4); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, this.ribMat); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; });
    // card: rounded PVC with printed front/back, punched slot
    this.card = group('ID Card', this.group);
    const shape = roundedRectShape(CW, CH, 0.45); const slot = roundedRectShape(1.6, 0.35, 0.17); slot.getPoints(); const hole = new THREE.Path(slot.getPoints(8).map(p => new THREE.Vector2(p.x, p.y + CH / 2 - 0.55))); shape.holes.push(hole);
    const cg = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 12 }); cg.translate(0, -CH / 2, -0.04);
    // map UVs of the extrude's caps to 0..1
    const uv = cg.attributes.uv, pos = cg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + CW / 2) / CW, (pos.getY(i) + CH) / CH);
    const front = T.textCanvas(450, 650, (x, w, h) => {
      x.fillStyle = '#f4eedf'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1e2b4a'; x.fillRect(0, 0, w, 150); x.fillStyle = '#c23b2e'; x.fillRect(0, 150, w, 10);
      x.fillStyle = '#f4eedf'; x.font = '600 30px "Instrument Sans", sans-serif'; x.fillText('VT-3 · NIGHT LOFT', 30, 110);
      // monogram instead of a photo (privacy)
      x.fillStyle = '#1e2b4a'; x.beginPath(); x.arc(w / 2, 280, 82, 0, 7); x.fill(); x.fillStyle = '#f4eedf'; x.font = '400 92px "STIX Two Text", Georgia, serif'; x.textAlign = 'center'; x.fillText('VT', w / 2, 312);
      x.fillStyle = '#1e2b4a'; x.font = '400 46px "STIX Two Text", Georgia, serif'; x.fillText('Vrushank Tipnis', w / 2, 430);
      x.font = 'italic 26px "STIX Two Text", serif'; x.fillStyle = '#c23b2e'; x.fillText('ML and agentic AI engineer', w / 2, 470);
      x.fillStyle = '#4a5370'; x.font = '500 22px "Instrument Sans", sans-serif'; x.fillText('BITS Pilani, Dubai · Class of 2028', w / 2, 510);
      x.textAlign = 'left'; for (let i = 0; i < 46; i++) { const bw = [2, 3, 5][(i * 7) % 3]; x.fillStyle = '#1e2b4a'; x.fillRect(60 + i * 7.2, 560, bw, 50); }
    });
    const backTex = T.textCanvas(450, 650, (x, w, h) => { x.fillStyle = '#1e2b4a'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(244,238,223,.25)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(w / 2, h / 2, 20 + i * 18, 0, 7); x.stroke(); } x.fillStyle = '#f4eedf'; x.textAlign = 'center'; x.font = '600 28px "Instrument Sans", sans-serif'; x.fillText('IF FOUND, IT\'S PROBABLY', w / 2, h - 110); x.fillText('ON THE LAMP AGAIN', w / 2, h - 74); });
    const edge = phys(0xf4eedf, { roughness: 0.5, clearcoat: 0.2 });
    const frontMat = phys(0xffffff, { map: front, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 });
    const backMat = phys(0xffffff, { map: backTex, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 });
    // ExtrudeGeometry groups: 0 = caps, 1 = sides. Make two meshes so front and back differ.
    const cardMesh = new THREE.Mesh(cg, [frontMat, edge]); cardMesh.castShadow = true; cardMesh.name = 'ID Card'; this.card.add(cardMesh);
    const backMesh = new THREE.Mesh(new THREE.PlaneGeometry(CW - 0.2, CH - 0.2), backMat); backMesh.position.set(0, -CH / 2, -0.081); backMesh.rotation.y = Math.PI; this.card.add(backMesh);
    // metal clip + split ring
    const clip = group('ID Clip', this.card, [0, 0.55, 0]);
    rbox(1.4, 1.3, 0.5, 0.2, std(0xb8bcc2, { metalness: 1, roughness: 0.25 }), { parent: clip });
    mesh(new THREE.TorusGeometry(0.45, 0.09, 8, 20), std(0xb8bcc2, { metalness: 1, roughness: 0.25 }), { p: [0, 1.0, 0], parent: clip });
    // sewn ribbon loop through the split ring (axis along the card's x, around the ring's top wire)
    const red = std(0xb8342a, { roughness: 0.8, side: THREE.DoubleSide });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 24, 1, true), red); band.rotation.z = Math.PI / 2; band.scale.set(1, 1, 1); band.position.set(0, 2.15, 0); band.scale.set(1.55, 1, 0.55); band.castShadow = true; this.card.add(band);
    const sewn = rbox(1.15, 0.7, 0.34, 0.12, std(0x9c2a22, { roughness: 0.85 }), { p: [0, 2.75, 0], parent: this.card });
    box(0.9, 0.05, 0.36, std(0xf4eedf, { roughness: 0.9 }), { p: [0, 2.62, 0], parent: this.card, cast: false });
    box(0.9, 0.05, 0.36, std(0xf4eedf, { roughness: 0.9 }), { p: [0, 2.88, 0], parent: this.card, cast: false });
    this.cardMesh = cardMesh;
  }

  // external acceleration from camera motion (pseudo-force) and tilt (gyro)
  step(dt) {
    const P = this.P; const h = 1 / 240; this.acc = Math.max(0, Math.min((this.acc || 0) + Math.max(0, dt), 1 / 15));
    const half = new THREE.Vector3();
    while (this.acc >= h) { this.acc -= h;
      for (const o of P) {
        if (o.fixed) continue;
        const v = o.p.clone().sub(o.q).multiplyScalar(0.992);
        o.q.copy(o.p); o.p.add(v).addScaledVector(this.gravity, h * h).addScaledVector(this.wind, h * h);
      }
      if (this.grab) { half.copy(P[this.iBR].p).sub(P[this.iBL].p).multiplyScalar(0.5); P[this.iBL].p.lerp(this.grab.target.clone().sub(half), 0.35); P[this.iBR].p.lerp(this.grab.target.clone().add(half), 0.35); }
      for (let it = 0; it < 10; it++) {
        for (const c of this.C) {
          const A = P[c.a], B = P[c.b]; const d = B.p.clone().sub(A.p); const L = d.length() || 1e-6; const diff = (L - c.d) / L * c.k;
          const wa = A.fixed ? 0 : 1, wb = B.fixed ? 0 : 1; const sum = wa + wb || 1;
          A.p.addScaledVector(d, diff * wa / sum); B.p.addScaledVector(d, -diff * wb / sum);
        }
        this.collide();
      }
    }
    this.wind.multiplyScalar(0.9);
    this.render();
  }
  // push points out of the monitor (and keep them above the desk and in front of the wall/lamp)
  collide() {
    const P = this.P; const pts = []; for (let i = 0; i < P.length; i++) if (!P[i].fixed) pts.push(P[i]);
    // also test the mid-points of the card's right and left edges (the monitor's edge is vertical)
    for (const o of pts) this.pushOut(o.p);
    const mids = [[this.iTR, this.iBR], [this.iTL, this.iBL], [this.iBL, this.iBR]];
    for (const [a, b] of mids) { const m = P[a].p.clone().add(P[b].p).multiplyScalar(0.5); const before = m.clone(); this.pushOut(m); const d = m.sub(before); if (d.lengthSq() > 0) { P[a].p.add(d); P[b].p.add(d); } }
  }
  pushOut(p) {
    if (p.y < 38.2) p.y = 38.2; if (p.z < -172) p.z = -172;
    for (const b of OBSTACLES) {
      if (p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z) {
        const dx0 = p.x - b.min.x, dx1 = b.max.x - p.x, dy1 = b.max.y - p.y, dz1 = b.max.z - p.z, dy0 = p.y - b.min.y;
        const m = Math.min(dx0, dx1, dy0, dy1, dz1);
        if (m === dx0) p.x = b.min.x; else if (m === dz1) p.z = b.max.z; else if (m === dx1) p.x = b.max.x; else if (m === dy1) p.y = b.max.y; else p.y = b.min.y;
      }
    }
  }
  impulse(v) { const P = this.P; for (let i = 0; i < P.length; i++) { const o = P[i]; if (o.fixed) continue; const w = i >= this.iR ? 1 : (i % this.N) / (this.N - 1); o.q.addScaledVector(v, -w / 240); } }
  render() {
    const P = this.P, N = this.N; const tl = P[this.iTL].p, tr = P[this.iTR].p, bl = P[this.iBL].p, br = P[this.iBR].p;
    const xAxis = tr.clone().sub(tl).add(br.clone().sub(bl)).normalize(); const topMid = tl.clone().add(tr).multiplyScalar(0.5), botMid = bl.clone().add(br).multiplyScalar(0.5);
    const yAxis = topMid.clone().sub(botMid).normalize(); const zAxis = xAxis.clone().cross(yAxis).normalize(); xAxis.copy(yAxis.clone().cross(zAxis));
    const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis); this.card.quaternion.setFromRotationMatrix(m); this.card.position.copy(topMid);
    // strands run to the ring; the last stretch tucks into the sewn loop through the ring
    const ringTop = P[this.iR].p;
    this.ribbons.forEach((rib, s) => {
      const arr = rib.geometry.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const p = i === N - 1 ? ringTop.clone().addScaledVector(yAxis, 0.9).addScaledVector(zAxis, s ? -0.12 : 0.12) : P[s * N + i].p;
        const next = P[s * N + Math.min(N - 1, i + 1)].p, prev = P[s * N + Math.max(0, i - 1)].p;
        const tan = next.clone().sub(prev).normalize(); let side = tan.clone().cross(zAxis); if (side.lengthSq() < 1e-4) side = xAxis.clone(); side.normalize().multiplyScalar(0.55);
        if (i === 0) side.copy(this.armDir).multiplyScalar(0.55);
        arr.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6);
      }
      rib.geometry.attributes.position.needsUpdate = true; rib.geometry.computeVertexNormals(); rib.geometry.computeBoundingSphere();
    });
  }
  center() { return this.card.localToWorld(new THREE.Vector3(0, -this.CH / 2, 0)); }
}
