// ID card on a lanyard: verlet ribbons + a rigid card (3-particle frame). Drag it, flick it, it swings back.
import * as THREE from 'three';
import { std, phys, mesh, rbox, box, group, roundedRectShape } from './util.js';
import * as T from './tex.js';

const G = 490; // 9.8 m/s² at 50 units per metre

export class Lanyard {
  constructor(scene, anchor) {
    this.group = group('ID Lanyard', scene);
    this.anchor = anchor.clone();
    const N = 11; this.N = N;
    const CW = 4.5, CH = 6.5;
    this.CW = CW; this.CH = CH;
    // particles: strand L (N), strand R (N), card TL, TR, B
    const P = []; const top = anchor.clone();
    for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const t = i / (N - 1); P.push({ p: new THREE.Vector3(top.x + (s ? 0.7 : -0.7) * (1 - t) + (s ? 0.35 : -0.35) * t, top.y - 12 * t, top.z + 0.2 * t), q: null, fixed: i === 0 }); }
    const clipY = top.y - 12.4;
    const tl = new THREE.Vector3(top.x - 0.9, clipY - 0.4, top.z + 0.2), tr = new THREE.Vector3(top.x + 0.9, clipY - 0.4, top.z + 0.2), b = new THREE.Vector3(top.x, clipY - CH - 0.6, top.z + 0.2);
    P.push({ p: tl }, { p: tr }, { p: b });
    P.forEach(o => { o.q = o.p.clone(); o.a = new THREE.Vector3(); });
    this.P = P;
    this.iTL = 2 * N; this.iTR = 2 * N + 1; this.iB = 2 * N + 2;
    // constraints
    const C = []; const link = (a, b, stiff = 1) => C.push({ a, b, d: P[a].p.distanceTo(P[b].p), k: stiff });
    for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) link(s * N + i, s * N + i + 1, 1);
    link(N - 1, this.iTL); link(2 * N - 1, this.iTR);
    link(this.iTL, this.iTR); link(this.iTL, this.iB); link(this.iTR, this.iB);
    // the two strands stay roughly a ribbon-width apart near the top
    for (let i = 1; i < 4; i++) link(i, N + i, 0.3);
    this.C = C;
    this.grab = null; this.wind = new THREE.Vector3(); this.gravity = new THREE.Vector3(0, -G, 0);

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
    this.cardMesh = cardMesh;
  }

  // external acceleration from camera motion (pseudo-force) and tilt (gyro)
  step(dt) {
    const P = this.P; const h = 1 / 240; this.acc = Math.min((this.acc || 0) + dt, 1 / 15);
    while (this.acc >= h) { this.acc -= h;
      for (const o of P) {
        if (o.fixed) continue;
        const v = o.p.clone().sub(o.q).multiplyScalar(0.992);
        o.q.copy(o.p); o.p.add(v).addScaledVector(this.gravity, h * h).addScaledVector(this.wind, h * h);
      }
      if (this.grab) { const o = P[this.grab.i]; o.p.lerp(this.grab.target, 0.35); }
      for (let it = 0; it < 10; it++) {
        for (const c of this.C) {
          const A = P[c.a], B = P[c.b]; const d = B.p.clone().sub(A.p); const L = d.length() || 1e-6; const diff = (L - c.d) / L * c.k;
          const wa = A.fixed ? 0 : 1, wb = B.fixed ? 0 : 1; const sum = wa + wb || 1;
          A.p.addScaledVector(d, diff * wa / sum); B.p.addScaledVector(d, -diff * wb / sum);
        }
        for (const o of P) { if (o.fixed) continue; if (o.p.z < -158.4) o.p.z = -158.4; if (o.p.y < 38.2) o.p.y = 38.2; }
      }
    }
    this.wind.multiplyScalar(0.9);
    this.render();
  }
  impulse(v) { const P = this.P; for (let i = 0; i < P.length; i++) { const o = P[i]; if (o.fixed) continue; const w = i >= this.iTL ? 1 : (i % this.N) / (this.N - 1); o.q.addScaledVector(v, -w / 240); } }
  render() {
    const P = this.P, N = this.N; const tl = P[this.iTL].p, tr = P[this.iTR].p, b = P[this.iB].p;
    const xAxis = tr.clone().sub(tl).normalize(); const topMid = tl.clone().add(tr).multiplyScalar(0.5);
    const yAxis = topMid.clone().sub(b).normalize(); const zAxis = xAxis.clone().cross(yAxis).normalize(); xAxis.copy(yAxis.clone().cross(zAxis));
    const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis); this.card.quaternion.setFromRotationMatrix(m); this.card.position.copy(topMid).addScaledVector(yAxis, -0.25);
    this.ribbons.forEach((rib, s) => {
      const arr = rib.geometry.attributes.position.array;
      for (let i = 0; i < N; i++) {
        const p = P[s * N + i].p; const next = P[s * N + Math.min(N - 1, i + 1)].p, prev = P[s * N + Math.max(0, i - 1)].p;
        const tan = next.clone().sub(prev).normalize(); const side = tan.clone().cross(new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(0.55);
        arr.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6);
      }
      rib.geometry.attributes.position.needsUpdate = true; rib.geometry.computeVertexNormals(); rib.geometry.computeBoundingSphere();
    });
  }
  center() { return this.card.localToWorld(new THREE.Vector3(0, -this.CH / 2, 0)); }
}
