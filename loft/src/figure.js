// The person at the desk. Body, head and hands are sculpted from signed-distance shapes and skinned to skeletons,
// so the arms follow the hands and the hands are one continuous surface. Typing is driven by real text
// (see typist.js); posture follows measurements of keyboard users:
//   wrists extended ~15-20 deg, ulnar deviation ~10-15 deg, forearms pronated ~60-65 deg (hands tilted toward the
//   little finger rather than flat), index MCP flexed ~30-35 deg and little MCP ~15 deg.
import * as THREE from 'three';
import { V } from './sdf.js';
import { std } from './util.js';
import { createHand, solveFinger, FINGERS } from './hand.js';
import { COL, rootQ, rigQ, REST_H, layout, headLayout, fromData, computeFigure, clearance, CLEAR } from './figureGeo.js';
import WORKER_SRC from '../gen/figure-worker.txt';
import { createTypist, Spring3, HOME } from './typist.js';
import { TRAVEL } from './keyboard.js';

// cloth / skin / hair shading: fine object-space noise so close-ups have texture
function surfaceMat(kind, skinning) {
  const skin = kind === 'skin';
  const m = skin ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x8a3a2a) })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'hair' ? 0.72 : 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    const freq = skin ? '14.0' : kind === 'hair' ? '6.0, 6.0, 30.0' : '7.0';
    const amp = skin ? '0.035' : kind === 'hair' ? '0.32' : '0.12';
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nfloat fh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\n float nz = fn(vObj * vec3(${freq})) * 0.6 + fn(vObj * vec3(${freq}) * 2.7) * 0.4; diffuseColor.rgb *= 1.0 - ${amp} + nz * ${amp} * 2.0;`);
  };
  m.customProgramCacheKey = () => 'figure-' + kind + (skinning ? '-sk' : ''); return m;
}

// a small skeleton helper: bones with figure-space bind positions and identity rotations
function skeletonOf(defs) {
  const bones = {}, list = [];
  defs.forEach(d => { const b = new THREE.Bone(); b.name = d.name; bones[d.name] = b; list.push(b); d.bone = b; if (d.parent) { b.position.copy(d.at.clone().sub(defs.find(x => x.name === d.parent).at)); bones[d.parent].add(b); } else b.position.copy(d.at); });
  return { bones, list, defs };
}
function irisTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, '#2a170c'); g.addColorStop(0.35, '#4a2a14'); g.addColorStop(0.8, '#5c3a1e'); g.addColorStop(1, '#1d120b');
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.strokeStyle = 'rgba(120,80,40,.35)'; for (let i = 0; i < 60; i++) { const a = i / 60 * 7; x.beginPath(); x.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); x.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); x.stroke(); }
  x.fillStyle = '#050403'; x.beginPath(); x.arc(64, 64, 21, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildFigure(g, M, LOW, board) {
  const F = new THREE.Group(); F.name = 'Figure'; F.position.set(85, 0, -113); g.add(F);
  g.updateMatrixWorld(true);
  const skinMat = surfaceMat('skin', true), clothMat = surfaceMat('cloth', true), headSkin = surfaceMat('skin', false), hairMat = surfaceMat('hair', false);
  const nailMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const tint = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, new THREE.Color(v)]));

  // ---------- keyboard frame in figure space ----------
  const keyCache = {};
  const keyPos = (k) => keyCache[k] || (keyCache[k] = F.worldToLocal(board.keyTop(k)));
  const KN = board.keyNormal(); const P0 = keyPos('g').clone();
  const heightOf = (p, k) => p.clone().sub(k ? keyPos(k) : P0).dot(KN);

  const homeRest = [0, 1].map(h => HOME[h].map((k, f) => keyPos(k).clone().addScaledVector(KN, REST_H[f])));

  // the sculpting (about a second of maths) runs in a worker; the person appears when it is done
  let api = null, resolveReady; const ready = new Promise(r => { resolveReady = r; });
  // keyboard footprint (the case) and desk height, in figure space, for keeping the palms clear
  const kbC = F.worldToLocal(board.group.getWorldPosition(V(0, 0, 0)));
  const env = { p: P0.toArray(), n: KN.toArray(), box: [kbC.x - 13.6, kbC.x + 13.6, kbC.z - 4.8, kbC.z + 4.8], desk: 37.5 };
  const ENV = { p: P0.clone(), n: KN.clone(), box: env.box, desk: env.desk };
  const input = { LOW, homeRest: homeRest.map(h => h.map(p => p.toArray())), env };
  const finish = (res) => { if (api) return; api = assemble(res); resolveReady(); };
  const fallback = () => setTimeout(() => finish(computeFigure(input)), 0);
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = (e) => { w.terminate(); URL.revokeObjectURL(url); finish(e.data); };
    w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); w.terminate(); fallback(); };
    w.postMessage(input);
  } catch (err) { fallback(); }

  function assemble(res) {
  const W0 = res.W0.map(a => V(...a));
  // ---------- hands ----------
  const handGeo = fromData(res.hand); handGeo.boundingSphere.radius += 3;
  const hands = [-1, 1].map((side, h) => {
    const hand = createHand(side, handGeo, skinMat, nailMat);
    hand.root.position.copy(W0[h]); hand.root.quaternion.copy(rootQ(side)); hand.rig.quaternion.copy(rigQ);
    F.add(hand.root); hand.root.updateMatrixWorld(true);
    hand.Q = rootQ(side).clone(); hand.back = V(0, 0, -1).applyQuaternion(hand.Q); // from the wrist toward the elbow
    return hand;
  });

  // ---------- body ----------
  const L = layout(W0); const { SH, EL, CUFF, side, boneDefs } = L;
  const sk = skeletonOf(boneDefs);
  const bodyGeo = fromData(res.body);
  const bodyMesh = new THREE.SkinnedMesh(bodyGeo, clothMat); bodyMesh.name = 'Figure Body'; bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; bodyMesh.frustumCulled = false;
  F.add(sk.bones.hips); F.add(bodyMesh); F.updateMatrixWorld(true);
  bodyMesh.bind(new THREE.Skeleton(sk.list), bodyMesh.matrixWorld);

  // drawstrings hang from the chest
  const chestAt = boneDefs.find(d => d.name === 'chest').at;
  const cordMat = std(COL.cord, { roughness: 0.8 }), agMat = std(0x8a8d93, { metalness: 0.7, roughness: 0.35 });
  [-1, 1].forEach(sd => {
    const pts = [V(sd * 1.5, 53.6, -6.3), V(sd * 1.8, 50.6, -7.4), V(sd * 2.05, 47.2, -8.0), V(sd * 2.1, 46.2, -8.05)].map(p => p.sub(chestAt));
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.2, 8), cordMat); t.castShadow = true; sk.bones.chest.add(t);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.9, 10), agMat); a.position.set(sd * 2.1, 45.8, -8.05).sub(chestAt); sk.bones.chest.add(a);
  });

  const H = headLayout(boneDefs), HP = H.HP, head = sk.bones.head;
  const hg = fromData(res.head);
  const headMesh = new THREE.Mesh(hg, headSkin); headMesh.castShadow = true; head.add(headMesh);
  // eyes: whites, irises that track, lids that blink
  const white = new THREE.MeshPhysicalMaterial({ color: 0xd9d1c7, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTexture(), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02 });
  const lidMat = surfaceMat('skin', false);
  const eyes = [-1, 1].map(sd => {
    const e = new THREE.Group(); e.position.set(sd * 1.45, 62.4, -7.8).sub(HP); head.add(e);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 20), white); e.add(ball);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), irisMat); iris.position.z = -0.565; iris.rotation.y = Math.PI; e.add(iris);
    const lidG = new THREE.SphereGeometry(0.63, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); const geoC = new Float32Array(lidG.attributes.position.count * 3).fill(0); lidG.setAttribute('color', new THREE.BufferAttribute(geoC.map((_, i) => [tint.skin.r, tint.skin.g, tint.skin.b][i % 3]), 3));
    const upper = new THREE.Mesh(lidG, lidMat); upper.position.copy(e.position); head.add(upper);
    const lower = new THREE.Mesh(lidG, lidMat); lower.position.copy(e.position); lower.rotation.x = Math.PI - 0.38; head.add(lower);
    return { e, upper, lower };
  });
  const browMat = std(0x2a1c14, { roughness: 0.9 });
  [-1, 1].forEach(sd => {
    const pts = [V(sd * 0.5, 63.55, -8.62), V(sd * 1.4, 63.85, -8.55), V(sd * 2.3, 63.65, -8.1)].map(p => p.sub(HP));
    const b = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.085, 6), browMat); head.add(b);
  });
  const hairGeo = fromData(res.hair);
  const hairMesh = new THREE.Mesh(hairGeo, hairMat); hairMesh.castShadow = true; head.add(hairMesh);
  // headphones
  const hpMat = std(0x1b1c1f, { roughness: 0.4 }), padMat = std(0x111113, { roughness: 0.8 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(4.95, 0.42, 12, 48, Math.PI), hpMat); band.scale.y = 1.24; band.position.set(0, 62.0, -3.6).sub(HP); head.add(band);
  [-1, 1].forEach(sd => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.4, 32), hpMat); cup.rotation.z = Math.PI / 2; cup.position.set(sd * 5.15, 61.9, -3.6).sub(HP); head.add(cup);
    const pad = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.5, 10, 28), padMat); pad.rotation.y = Math.PI / 2; pad.position.set(sd * 4.5, 61.9, -3.6).sub(HP); head.add(pad);
  });

  // ---------- typing ----------
  const typist = createTypist();
  const tips = [0, 1].map(h => homeRest[h].map(p => new Spring3(p)));
  const thumbH = [0.45, 0.1], thumbV = [0, 0], thumbS = [null, null], lift = [0, 0], reachLift = [0, 0];
  const relM = new THREE.Matrix4(), Finv = new THREE.Matrix4();
  const aim = V(0, 0, 0), Y = V(0, 1, 0), j = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], c = V(0, 0, 0);
  const planeH = (q) => (q.x - P0.x) * KN.x + (q.y - P0.y) * KN.y + (q.z - P0.z) * KN.z;
  // is point q over the footprint of the key that event ev is pressing?
  const onKey = (q, ev) => { if (!ev) return true; const kp = keyPos(ev.key), k = board.keys[ev.key]; return Math.abs(q.x - kp.x) < k.w / 2 - 0.05 && Math.abs(q.z - kp.z) < 0.72; };
  const overKb = (q) => q.x > ENV.box[0] && q.x < ENV.box[1] && q.z > ENV.box[2] && q.z < ENV.box[3];
  // height of the thumb's lowest edge above the key tops (its two outer bones and the tip)
  function thumbLow(hand) {
    const B = hand.bones, T = hand.THUMB; B.t2.updateWorldMatrix(true, false);
    F.worldToLocal(B.t1.getWorldPosition(j[0])); F.worldToLocal(B.t2.getWorldPosition(j[1])); F.worldToLocal(B.t2.localToWorld(j[2].set(0, 0, T.len[2] - T.r[3] * 0.6)));
    // over the space bar the thumb may go down with the key; anywhere else it must stay above the key tops
    let onSpace = 1e9, other = 1e9; const sp = { key: 'space' };
    for (let s = 0; s < 2; s++) for (const u of [0.34, 0.67, 1]) { c.lerpVectors(j[s], j[s + 1], u); const r = (T.r[s + 1] + (T.r[s + 2] - T.r[s + 1]) * u) * 1.08, hh = planeH(c) - r; if (overKb(c) && onKey(c, sp)) onSpace = Math.min(onSpace, hh); else other = Math.min(other, hh); }
    return Math.min(onSpace, other - TRAVEL * 1.05 - 0.03);
  }
  // how far finger f must rise so no part of it is below the key tops (and its tip not below the requested pad height)
  function fingerDeficit(hand, f, want, ev) {
    const B = hand.bones, L = FINGERS[f].len, R = FINGERS[f].r;
    B['d' + f].updateWorldMatrix(true, false);
    F.worldToLocal(B['p' + f].getWorldPosition(j[0])); F.worldToLocal(B['m' + f].getWorldPosition(j[1])); F.worldToLocal(B['d' + f].getWorldPosition(j[2]));
    F.worldToLocal(B['d' + f].localToWorld(j[3].set(0, 0, L[2] - R[3] * 0.6)));
    let def = 0;
    for (let s = 0; s < 3; s++) for (const u of [0.34, 0.67, 1]) {
      c.lerpVectors(j[s], j[s + 1], u); if (!overKb(c)) continue;
      const r = (R[s] + (R[s + 1] - R[s]) * u) * 1.08, h = planeH(c) - r;
      def = Math.max(def, (s === 2 && onKey(c, ev)) ? want - h : (s === 2 ? Math.min(0.03, want) : 0.05) - h);
    }
    return def;
  }
  const shifts = [new Spring3(V(0, 0, 0)), new Spring3(V(0, 0, 0))];
  const REACH = [1.7, 1.2, 1.2, 1.5], GAIN = [0.15, 0.32];
  const pressed = new Set(); const sol = {}; const tmp = V(0, 0, 0), tmpW = V(0, 0, 0);
  const gazeMon = V(85, 59.5, -160), gazeSide = V(122, 58, -150), gazeKbd = V(85, 39.5, -137);
  let headYaw = 0, headPitch = 0, eyeYaw = 0, eyePitch = 0, nextBlink = 2, blinkT = -1, lastGaze = null;

  function solveThumb(hand, h, want, dt = 0) { // flex the thumb until its pad is `want` above the space bar
    let lo = -1.4, hi = 2.0;
    // the base joint (CMC) does most of the work; the two thumb joints stay softly bent
    const pose = (s) => { hand.setThumb(s * 0.6, 0.2 + 0.1 * s, 0.32 + 0.12 * s, -0.08); return thumbLow(hand); };
    const dir = pose(hi) < pose(lo) ? 1 : -1;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; const hgt = pose(mid); if ((hgt > want) === (dir > 0)) lo = mid; else hi = mid; }
    // limit how fast the thumb joint can swing, so a pose change never snaps
    let s = (lo + hi) / 2; if (dt > 0 && thumbS[h] !== null) s = thumbS[h] + Math.max(-6 * dt, Math.min(6 * dt, s - thumbS[h]));
    thumbS[h] = s; return pose(s);
  }
  function armIK(i, W) {
    const up = sk.bones['upper' + side(i)], fo = sk.bones['fore' + side(i)], cl = sk.bones['clav' + side(i)];
    const S = F.worldToLocal(up.getWorldPosition(V(0, 0, 0)));
    const L1 = SH[i].distanceTo(EL[i]), L2 = EL[i].distanceTo(W0[i]);
    const d = Math.min(L1 + L2 - 1e-3, Math.max(0.5, S.distanceTo(W))); const dir = W.clone().sub(S).normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pole = EL[i].clone().sub(SH[i]); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E2 = S.clone().addScaledVector(dir, a).addScaledVector(pole, hh);
    const qU = new THREE.Quaternion().setFromUnitVectors(EL[i].clone().sub(SH[i]).normalize(), E2.clone().sub(S).normalize());
    const parentQ = cl.getWorldQuaternion(new THREE.Quaternion()); up.quaternion.copy(parentQ.invert().multiply(qU));
    const qF = new THREE.Quaternion().setFromUnitVectors(W0[i].clone().sub(EL[i]).normalize(), W.clone().sub(E2).normalize());
    fo.quaternion.copy(qU.clone().invert().multiply(qF));
  }

  function update(t, dt) {
    dt = Math.min(dt, 0.05);
    F.updateMatrixWorld(true); Finv.copy(F.matrixWorld).invert();
    typist.ensure(t); typist.prune(t);
    const think = typist.thinking(t);
    const now = new Set();
    for (let h = 0; h < 2; h++) {
      const hand = hands[h];
      // 1) fingertip targets from the key events
      const over = V(0, 0, 0); const acc = V(0, 0, 0); let n = 0, overLen = 0;
      const targets = [];
      for (let f = 0; f < 4; f++) {
        const { prev, next } = typist.state(h, f, t);
        let ev = null, hgt = 0;
        if (prev && t < prev.tUp) { ev = prev; hgt = -TRAVEL * 1.05; }                         // holding the key down
        else if (next && next.tDown - t < 0.045) { ev = next; hgt = -TRAVEL * 1.05; }            // striking
        else if (next && next.tDown - t < 0.24) { ev = next; hgt = 0.4; }                        // travelling to the next key, above it
        else if (prev && t - prev.tUp < 0.07) { ev = prev; hgt = 0.3; }                          // lifting off
        let tg;
        if (ev) { tg = keyPos(ev.key).clone().add(V(ev.dx, 0, ev.dz)).addScaledVector(KN, hgt); const off = tg.clone().sub(homeRest[h][f]); off.addScaledVector(KN, -off.dot(KN)); const L = off.length(); if (L > REACH[f] && L - REACH[f] > overLen) { overLen = L - REACH[f]; over.copy(off).multiplyScalar((L - REACH[f]) / L); } acc.add(off); n++; }
        else tg = homeRest[h][f].clone().addScaledVector(KN, think * 0.55 + Math.sin(t * 1.3 + f + h * 2) * 0.02);
        targets.push({ tg, ev });
      }
      // 2) the hand follows its fingers a little (the right hand more than the left), and lifts while thinking
      const st = over.add(acc.multiplyScalar(n ? GAIN[h] / n : 0)).addScaledVector(KN, think * 0.35);
      const sh = shifts[h].step(st, 15, dt);
      hand.root.position.copy(W0[h]).add(sh).add(V(0, Math.sin(t * 1.5 + h) * 0.02, 0));
      hand.root.quaternion.copy(hand.Q).premultiply(tmpQ.setFromAxisAngle(V(0, 1, 0), -sh.x * 0.035));
      hand.setCup(0.6 + think * 0.4);
      hand.root.updateMatrixWorld(true);
      // never let the palm sink into the keys or desk: rise at once if needed, settle back slowly
      relM.copy(Finv).multiply(hand.rig.matrixWorld);
      const need = Math.max(0, CLEAR - clearance(relM, ENV));
      lift[h] = need > lift[h] ? need : lift[h] + (need - lift[h]) * (1 - Math.exp(-dt * 4));
      if (lift[h] + reachLift[h] > 1e-4) { hand.root.position.addScaledVector(KN, lift[h] + reachLift[h]); hand.root.updateMatrixWorld(true); }
      // 3) fingertips move on springs; keys go down only as far as the fingertip pushes them
      let residual = 0;
      for (let f = 0; f < 4; f++) {
        const { tg, ev } = targets[f];
        const p = tips[h][f].step(tg, ev ? 55 : 28, dt);
        const hk = heightOf(p, ev ? ev.key : null); if (hk < -TRAVEL) p.addScaledVector(KN, -TRAVEL - hk);
        if (ev && hk < 0) { now.add(ev.key); board.setDepth(ev.key, -hk / TRAVEL); }
        // finger IK in the hand's own frame, then a collision pass: the hand is tilted, so a finger's lowest edge can sit
        // below its pad. Check points along all three bones against the key tops and lift the aim until nothing sinks in.
        aim.copy(p); const want = Math.max(-TRAVEL, heightOf(p));
        let def = 0;
        for (let it = 0; it < 6; it++) {
          tmpW.copy(aim); F.localToWorld(tmpW); hand.rig.worldToLocal(tmpW);
          tmpW.sub(FINGERS[f].mcp).applyAxisAngle(Y, -FINGERS[f].yaw);
          solveFinger(f, tmpW, sol); hand.setFinger(f, sol.yaw, sol.phi, sol.th);
          def = fingerDeficit(hand, f, want, ev);
          if (def < 0.004) break;
          aim.addScaledVector(KN, def);
        }
        residual = Math.max(residual, def);
      }
      // a finger that still can't clear the keys on its own lifts the whole hand a little (next frame); it settles back after
      reachLift[h] = residual > 0.004 ? reachLift[h] + residual * 1.2 : reachLift[h] * Math.exp(-dt * 3);
      // 4) thumb: hovers over the space bar, strikes it with the side of its tip
      const { prev, next } = typist.state(h, 4, t);
      // the right thumb rests just above the space bar and presses with a small movement; the left one floats higher
      let want = (h === 1 ? 0.1 : 0.45) + think * 0.25, ev = null;
      if (prev && t < prev.tUp) { want = -TRAVEL * 1.02; ev = prev; } else if (next && next.tDown - t < 0.06) { want = -TRAVEL * 1.02; ev = next; } else if (next && next.tDown - t < 0.22) want = 0.12;
      const w = ev ? 38 : 22; const sub = Math.max(1, Math.ceil(dt * 240)), hdt = dt / sub;
      for (let k = 0; k < sub; k++) { const a = w * w * (want - thumbH[h]) - 2 * w * thumbV[h]; thumbV[h] += a * hdt; thumbH[h] += thumbV[h] * hdt; }
      const got = solveThumb(hand, h, Math.max(-TRAVEL, thumbH[h]), dt);
      if (ev && got < 0) { now.add('space'); board.setDepth('space', -got / TRAVEL); }
    }
    for (const k of pressed) if (!now.has(k)) board.setDepth(k, 0);
    pressed.clear(); now.forEach(k => pressed.add(k)); board.flush();

    // body: breathing, a small lean toward the busier hand, arms reach the wrists
    const br = Math.sin(t * Math.PI * 2 / 4.2);
    sk.bones.chest.position.set(0, 8 + br * 0.07, -1.0); sk.bones.chest.rotation.x = -br * 0.006;
    sk.bones.spine.rotation.z = -shifts[1].p.x * 0.006 - shifts[0].p.x * 0.004; sk.bones.spine.rotation.x = think * 0.02;
    F.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) armIK(i, hands[i].root.position);

    // head and eyes: mostly on the monitor; glances at the keyboard after a slip, away while thinking
    const gz = typist.glance(t); const gt = gz === 'kbd' ? gazeKbd : gz === 'side' ? gazeSide : gazeMon;
    if (gz !== lastGaze) { lastGaze = gz; if (Math.random() < 0.7) nextBlink = Math.min(nextBlink, t + 0.02); }
    const hw = F.localToWorld(HP.clone()); const dv = gt.clone().sub(hw);
    const yaw = Math.atan2(-dv.x, -dv.z), pitch = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
    const k1 = 1 - Math.exp(-dt * 7), k2 = 1 - Math.exp(-dt * 30);
    headYaw += (yaw * 0.75 - headYaw) * k1; headPitch += (pitch * 0.7 + 0.05 - headPitch) * k1;
    eyeYaw += (yaw - headYaw - eyeYaw) * k2; eyePitch += (pitch - headPitch - eyePitch) * k2;
    head.rotation.set(headPitch + Math.sin(t * 0.6) * 0.008, headYaw + Math.sin(t * 0.21) * 0.02, Math.sin(t * 0.33) * 0.01, 'YXZ');
    sk.bones.neck.rotation.set(headPitch * 0.25, headYaw * 0.2, 0, 'YXZ');
    eyes.forEach(e => e.e.rotation.set(-Math.max(-0.35, Math.min(0.35, eyePitch)), Math.max(-0.5, Math.min(0.5, eyeYaw)), 0, 'YXZ'));
    if (t > nextBlink && blinkT < 0) { blinkT = 0; nextBlink = t + 2 + Math.random() * 4; }
    let close = 0; if (blinkT >= 0) { blinkT += dt; close = blinkT < 0.07 ? blinkT / 0.07 : Math.max(0, 1 - (blinkT - 0.07) / 0.12); if (blinkT > 0.19) blinkT = -1; }
    const look = Math.max(0, -eyePitch) * 0.6; // lids follow the eyes down
    eyes.forEach(e => { e.upper.rotation.set(0.3 - look - close * 0.78, 0, 0); e.lower.rotation.set(Math.PI - 0.38 - close * 0.1, 0, 0); });
  }
  const tmpQ = new THREE.Quaternion();
  update(0.0, 0.016);
  return { update, head, hands, debug: { W0, hands, homeRest, solveThumb, heightOf, F, keyPos, board, thumbLow } };
  }
  return { group: F, ready, update: (t, dt) => { if (api) api.update(t, dt); }, get debug() { return api && api.debug; } };
}
