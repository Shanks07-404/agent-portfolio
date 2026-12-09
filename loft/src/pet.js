// The cat's life on the rug: sleeping, being petted (purrs and kneads), eating tossed fish treats,
// and batting a ball of yarn around. Everything here is procedural animation on the rigged cat in cat.js.
import * as THREE from 'three';
import { std, group } from './util.js';
import * as T from './tex.js';
import { buildCat, CAT } from './cat.js';

const V3 = THREE.Vector3;
const Y = new V3(0, 1, 0);
const RUG_Y = 0.8, RUG = { x0: -60, x1: 100, z0: -25, z1: 85 };
const BALL_R = 1.8, GRAV = 490;
const rr = (a, b) => a + Math.random() * (b - a);
const sm = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
const easeIO = (p) => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const basisQ = (fwd) => { const z = fwd.clone().normalize(); const x = Y.clone().cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); const y = z.clone().cross(x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const qAxis = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);

// ---------- purr: brown noise, low-passed, pulsed at ~26 Hz, swelling with each breath ----------
class Purr {
  constructor() { this.ctx = null; this.level = 0; this.idle = 0; }
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = this.ctx = new AC();
        const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
        for (let i = 0; i < len; i++) { b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); d[i] = b * 6; }
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.9;
        const am = ctx.createGain(); am.gain.value = 0.55; const lfo = ctx.createOscillator(); lfo.frequency.value = 26; const lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg).connect(am.gain);
        this.master = ctx.createGain(); this.master.gain.value = 0;
        src.connect(lp).connect(am).connect(this.master).connect(ctx.destination); src.start(); lfo.start();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  }
  update(level, t, dt) {
    if (!this.ctx || !this.master) return;
    const breath = 0.62 + 0.38 * Math.sin(t * Math.PI * 2 * 0.5);
    this.master.gain.setTargetAtTime(Math.min(1, level) * 0.32 * breath, this.ctx.currentTime, 0.08);
    this.idle = level > 0.01 ? 0 : this.idle + dt;
    if (this.idle > 3 && this.ctx.state === 'running') this.ctx.suspend();
  }
}

// ---------- a small fish-shaped treat ----------
function fishGeo() {
  const s = new THREE.Shape(); const n = 18;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2; const x = 0.15 + Math.cos(a) * 0.5, y = Math.sin(a) * 0.27; i ? s.lineTo(x, y) : s.moveTo(x, y); if (i === Math.round(n * 0.5)) { s.lineTo(-0.42, 0.06); s.lineTo(-0.72, 0.3); s.lineTo(-0.62, 0); s.lineTo(-0.72, -0.3); s.lineTo(-0.42, -0.06); } }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -0.1); g.rotateX(-Math.PI / 2); return g;
}

// ---------- the ball of yarn: a core wound with strands, plus a loose thread ----------
function yarnBall(parent) {
  const g = new THREE.Group(); parent.add(g);
  const col = new THREE.Color(0x3d7f95);
  const coreMat = std(col.clone().multiplyScalar(0.7), { roughness: 1 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 0.9, 24, 16), coreMat); core.castShadow = true; g.add(core);
  const strandMat = std(col, { roughness: 0.95, bumpMap: T.noiseRough(2, 60, 200), bumpScale: 0.3 });
  const geos = [];
  for (let k = 0; k < 15; k++) {
    const ax = new V3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const u = new V3(1, 0, 0).cross(ax); if (u.lengthSq() < 0.01) u.set(0, 1, 0).cross(ax); u.normalize(); const w = ax.clone().cross(u);
    const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; pts.push(u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)).multiplyScalar(BALL_R * 0.93)); }
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.13, 5, true));
  }
  const strands = new THREE.Mesh(mergeAll(geos), strandMat); strands.castShadow = true; g.add(strands);
  return { g, strandMat };
}
function mergeAll(geos) { let n = 0, ni = 0; geos.forEach(g => { n += g.attributes.position.count; ni += g.index.count; }); const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni); let o = 0, oi = 0; geos.forEach(g => { pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o; o += g.attributes.position.count; oi += g.index.count; }); const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m; }

export class Pet {
  constructor(scene, M, LOW, pos, rotY) {
    this.cat = buildCat(scene, M, LOW, pos, rotY);
    const G = this.G = this.cat.group; G.updateMatrixWorld(true);
    this.purr = new Purr();
    this.t = 0; this.mode = 'sleep'; this.modeT = 0;
    this.s = { awake: 0, eye: 0, pupil: 0.14, earOut: 0, earFwd: 0, pet: 0, petPt: new V3(), petSeen: 0, tailLift: 0, knead: 0 };
    this.headQ = new THREE.Quaternion(); this.headP = CAT.PH.clone();
    this.restN = CAT.NOSE.clone().sub(CAT.PH).normalize(); this.noseLen = CAT.NOSE.distanceTo(CAT.PH); this.restNQ = basisQ(this.restN);
    this.flick = [0, 0]; this.nextFlick = rr(4, 9); this.nextBlink = rr(2, 5); this.blink = 0; this.tailTw = 0; this.nextTw = rr(5, 10);
    this.nextPlay = rr(14, 24); this.swat = null; this.cool = 0; this.swats = 0; this.lastBallMove = -99; this.auto = false;
    this.treats = []; this.eat = null; this.fish = fishGeo(); this.fishMat = std(0xb06a34, { roughness: 0.55, bumpMap: T.noiseRough(2, 80, 220), bumpScale: 0.2 });
    // local frame helpers
    const F = new V3(CAT.FACE.x, 0, CAT.FACE.z).normalize(), S = new V3(CAT.SIDE.x, 0, CAT.SIDE.z).normalize();
    this.Ff = F; this.Sf = S;
    this.treatSpot = new V3(8.9, 0, -4.3); // beside the paws, clear of the tail tip
    this.shoulder = this.cat.paws[0].a.clone().add(this.cat.paws[1].a).multiplyScalar(0.5);
    this.ballHome = this.shoulder.clone().addScaledVector(new V3(0.15, 0, -1).normalize(), 9.8).setY(0); // just past the tail that wraps round the front
    // 2D colliders (world xz) that keep the ball out of the cat
    const W = (v) => G.localToWorld(v.clone());
    const caps = [];
    for (let a = 18; a <= 262; a += 24) caps.push([CAT.R, a, 3.1]);
    this.colliders = [
      ...caps.map(([r, a, rad]) => { const p = W(new V3(Math.cos(a * Math.PI / 180) * r, 0, Math.sin(a * Math.PI / 180) * r)); return { a: p, b: p, r: rad }; }),
      { a: W(new V3(Math.cos(236 * Math.PI / 180) * (CAT.R + 0.7), 0, Math.sin(236 * Math.PI / 180) * (CAT.R + 0.7))), b: null, r: 3.3 },
      { a: W(CAT.HEAD.clone().setY(0)), b: null, r: 2.8 },
      ...CAT.PAWS.map(p => ({ a: W(p.a.clone().setY(0)), b: W(p.b.clone().setY(0)), r: 1.15 })),
      ...CAT.TAIL.slice(0, -1).map((p, i) => ({ a: W(p.clone().setY(0)), b: W(CAT.TAIL[i + 1].clone().setY(0)), r: 1.0 }))
    ].map(c => ({ a: c.a, b: c.b || c.a, r: c.r }));
    // ball + thread
    const root = this.root = group('Cat Toys', scene);
    const yb = yarnBall(root); this.ball = { g: yb.g, p: W(this.ballHome).setY(RUG_Y + BALL_R), v: new V3(), held: false, target: null, dir: new V3(1, 0, 0) };
    this.ball.g.position.copy(this.ball.p); this.ball.g.name = 'Yarn Ball';
    this.thread = { pts: [], prev: [], mesh: null, mat: yb.strandMat, dirty: true };
    const n = 16; const back = this.Ff.clone().addScaledVector(this.Sf, -0.7).normalize().applyQuaternion(G.quaternion);
    for (let i = 0; i < n; i++) { const p = this.ball.p.clone().addScaledVector(back, BALL_R + i * 0.9).setY(RUG_Y + 0.14); p.x += Math.sin(i * 0.9) * 0.6; this.thread.pts.push(p); this.thread.prev.push(p.clone()); }
    this.rebuildThread();
    // hit volume for the ball (slightly larger than the ball)
    this.ballHit = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.5, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); this.ballHit.visible = false; this.ball.g.add(this.ballHit);
  }

  // ---------- inputs ----------
  stroke(worldPt, amount) { this.purr.ensure(); this.s.pet = Math.min(1.6, this.s.pet + amount / 380); this.s.petPt.copy(this.G.worldToLocal(worldPt.clone())); this.s.petSeen = this.t; }
  giveTreat(from) {
    if (this.treats.length >= 3) return false;
    const land = this.G.localToWorld(this.treatSpot.clone().addScaledVector(this.Ff, rr(-0.3, 0.3)).addScaledVector(this.Sf, rr(-0.3, 0.2))).setY(RUG_Y + 0.17);
    const p0 = from.clone(); const tf = 0.95; const v = land.clone().sub(p0).divideScalar(tf); v.y += 0.5 * GRAV * tf;
    const m = new THREE.Mesh(this.fish, this.fishMat); m.castShadow = true; m.position.copy(p0); this.root.add(m);
    this.treats.push({ m, p: p0, v, land, st: 'fly', spin: new V3(rr(-9, 9), rr(-6, 6), rr(-9, 9)), rest: 0 });
    return true;
  }
  tossBall(from) {
    const b = this.ball; b.held = false; const target = this.G.localToWorld(this.ballHome.clone().addScaledVector(this.Sf, rr(-1.5, 1.5)).addScaledVector(this.Ff, rr(-1.2, 0.3)));
    // thrown from the visitor's side: it lands short, bounces, and rolls into paw reach
    const dir = target.clone().sub(from).setY(0).normalize(); const land = target.clone().addScaledVector(dir, -9).setY(RUG_Y + BALL_R); this.clampRug(land);
    b.p.copy(from); const tf = 1.0; b.v.copy(land).sub(b.p).divideScalar(tf); b.v.y += 0.5 * GRAV * tf; b.air = true; b.roll = dir.clone().multiplyScalar(9 * 1.25);
    this.lastBallMove = this.t; this.auto = false; this.wake('watch');
  }
  kickBall(fromCam) { const b = this.ball; if (b.air) return; const d = b.p.clone().sub(fromCam).setY(0).normalize(); d.applyAxisAngle(Y, rr(-0.5, 0.5)); b.v.addScaledVector(d, rr(18, 26)); this.lastBallMove = this.t; this.auto = false; if (this.mode === 'sleep') this.wake('watch'); }
  grabBall() { if (this.ball.air) return; this.ball.held = true; this.ball.target = this.ball.p.clone(); this.auto = false; if (this.mode === 'sleep' || this.mode === 'settle') this.wake('watch'); }
  dragBall(pt) { if (this.ball.held) this.ball.target = pt.clone().setY(RUG_Y + BALL_R); }
  releaseBall() { const b = this.ball; if (!b.held) return; b.held = false; b.v.clampLength(0, 70); }
  get purrLevel() { return this.purrNow || 0; }
  get headWorld() { return this.cat.head.localToWorld(CAT.HEAD.clone().sub(CAT.PH)); }

  wake(mode) { this.mode = mode; this.modeT = 0; if (mode === 'watch') this.cool = rr(0.5, 0.9); }

  // ---------- ball + thread physics ----------
  clampRug(p) { p.x = Math.min(RUG.x1 - BALL_R, Math.max(RUG.x0 + BALL_R, p.x)); p.z = Math.min(RUG.z1 - BALL_R, Math.max(RUG.z0 + BALL_R, p.z)); }
  collide(p, v, r, e = 0.35) {
    let hit = 0;
    for (const c of this.colliders) {
      const ab = c.b.clone().sub(c.a).setY(0); const ap = p.clone().sub(c.a).setY(0); const h = ab.lengthSq() > 1e-6 ? Math.max(0, Math.min(1, ap.dot(ab) / ab.lengthSq())) : 0;
      const q = c.a.clone().addScaledVector(ab, h); const d = new V3(p.x - q.x, 0, p.z - q.z); const L = d.length(); const min = c.r + r;
      if (L < min && L > 1e-5) { d.divideScalar(L); p.addScaledVector(d, min - L); const vn = v.x * d.x + v.z * d.z; if (vn < 0) { hit = Math.max(hit, -vn); v.addScaledVector(d, -(1 + e) * vn); } }
    }
    return hit;
  }
  stepBall(dt) {
    const b = this.ball; const old = b.p.clone();
    if (b.held && b.target) { b.p.lerp(b.target, 1 - Math.exp(-22 * dt)); b.v.copy(b.p).sub(old).divideScalar(Math.max(dt, 1e-3)).setY(0); }
    else if (b.air) {
      b.v.y -= GRAV * dt; b.p.addScaledVector(b.v, dt);
      if (b.p.y <= RUG_Y + BALL_R && b.v.y < 0) { b.p.y = RUG_Y + BALL_R; b.v.y *= -0.32; if (b.roll) { b.v.x = b.roll.x; b.v.z = b.roll.z; b.roll = null; } if (Math.abs(b.v.y) < 25) { b.air = false; b.v.y = 0; } }
    }
    else { b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.exp(-1.25 * dt)); if (b.v.length() < 0.25) b.v.set(0, 0, 0); }
    if (!b.air) b.p.y = RUG_Y + BALL_R;
    // rug edges
    if (!b.air) { if (b.p.x < RUG.x0 + BALL_R || b.p.x > RUG.x1 - BALL_R) b.v.x *= -0.5; if (b.p.z < RUG.z0 + BALL_R || b.p.z > RUG.z1 - BALL_R) b.v.z *= -0.5; this.clampRug(b.p); }
    const bump = b.p.y < RUG_Y + BALL_R + 4 ? this.collide(b.p, b.v, BALL_R) : 0;
    if (bump > 6 && (this.mode === 'sleep' || this.mode === 'settle')) { this.wake('watch'); this.flick = [0.25, 0.25]; }
    const moved = b.p.clone().sub(old).setY(0); const dist = moved.length();
    if (dist > 1e-4) { if (!b.air) b.dir.copy(moved).normalize(); else b.dir.copy(b.v).setY(0).normalize(); const axis = Y.clone().cross(b.dir).normalize(); b.g.quaternion.premultiply(qAxis(axis, dist / BALL_R)); }
    b.g.position.copy(b.p);
    if (b.v.length() > 1.5 || b.held) this.lastBallMove = this.t;
    // thread: verlet rope lying on the rug, its head fixed to the back of the ball
    const P = this.thread.pts, Pp = this.thread.prev; const head = b.p.clone().addScaledVector(b.dir, -BALL_R * 0.92); head.y = Math.max(RUG_Y + 0.5, b.p.y - BALL_R * 0.4);
    let change = 0;
    for (let i = 1; i < P.length; i++) { const p = P[i]; const onRug = p.y <= RUG_Y + 0.15; const vel = p.clone().sub(Pp[i]).multiplyScalar(onRug ? 0.8 : 0.985); Pp[i].copy(p); p.add(vel); p.y -= GRAV * dt * dt; if (p.y < RUG_Y + 0.14) p.y = RUG_Y + 0.14; }
    P[0].copy(head);
    for (let it = 0; it < 6; it++) for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], c = P[i]; const d = c.clone().sub(a); const L = d.length() || 1e-4; const seg = 0.9; if (L > seg) { const fix = d.multiplyScalar((L - seg) / L); if (i === 1) c.sub(fix); else { c.addScaledVector(fix, -0.5); a.addScaledVector(fix, 0.5); } }
      // keep the loose end off the ball and out of the cat
      const tb = c.clone().sub(b.p).setY(0); const tl = tb.length(); if (!b.air && tl < BALL_R + 0.1) c.addScaledVector(tb.normalize(), BALL_R + 0.1 - tl);
    }
    for (let i = 1; i < P.length; i++) { if (P[i].y < RUG_Y + 3) this.collide(P[i], new V3(), 0.12, 0); this.clampRug(P[i]); if (P[i].y < RUG_Y + 0.14) P[i].y = RUG_Y + 0.14; change += P[i].distanceTo(Pp[i]); }
    if (change > 0.01 || dist > 1e-3) this.rebuildThread();
  }
  rebuildThread() {
    const P = this.thread.pts; const pts = P.map(p => p.clone());
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.11, 5, false);
    if (!this.thread.mesh) { this.thread.mesh = new THREE.Mesh(geo, this.thread.mat); this.thread.mesh.castShadow = false; this.thread.mesh.receiveShadow = true; this.root.add(this.thread.mesh); }
    else { this.thread.mesh.geometry.dispose(); this.thread.mesh.geometry = geo; }
  }

  // ---------- treats ----------
  stepTreats(dt) {
    for (const tr of this.treats) {
      if (tr.st === 'fly') {
        tr.v.y -= GRAV * dt; tr.p.addScaledVector(tr.v, dt); tr.m.rotation.x += tr.spin.x * dt; tr.m.rotation.y += tr.spin.y * dt; tr.m.rotation.z += tr.spin.z * dt;
        if (tr.p.y <= RUG_Y + 0.17 && tr.v.y < 0) { tr.p.y = RUG_Y + 0.17; tr.v.y *= -0.25; tr.v.x *= 0.35; tr.v.z *= 0.35; tr.spin.multiplyScalar(0.3); if (Math.abs(tr.v.y) < 12) { tr.st = 'rest'; tr.v.set(0, 0, 0); tr.m.rotation.x = 0; tr.m.rotation.z = 0; } }
        tr.m.position.copy(tr.p);
      } else if (tr.st === 'rest') tr.rest += dt;
    }
  }

  // ---------- the cat ----------
  update(dt, cam, idle) {
    this.t += dt; this.modeT += dt; const t = this.t, s = this.s, c = this.cat;
    this.stepBall(dt); this.stepTreats(dt);
    // petting energy fades when the hand stops
    s.pet = Math.max(0, s.pet - dt * 0.42);
    const ballL = this.G.worldToLocal(this.ball.p.clone());
    const reachD = ballL.clone().sub(this.shoulder).setY(0); const reach = reachD.length();
    const inReach = reach > 4.6 && reach < 11.4 && reachD.normalize().dot(this.Ff) > 0.25;
    const ready = this.treats.find(tr => tr.st === 'rest' || tr.st === 'held');
    const near = this.ball.p.distanceTo(this.G.localToWorld(CAT.HEAD.clone())) < 18 && this.ball.v.length() > 2;
    // ---- state changes ----
    if (ready && this.mode !== 'eat') { this.mode = 'eat'; this.modeT = 0; this.eat = { tr: ready, ph: 'look', t: 0 }; }
    else if (this.mode !== 'eat' && s.pet > 0.18 && this.mode !== 'pet') { this.mode = 'pet'; this.modeT = 0; this.swat = null; }
    switch (this.mode) {
      case 'sleep':
        if (near) this.wake('watch');
        else if (idle && !document.hidden) { this.nextPlay -= dt; if (this.nextPlay <= 0) { this.nextPlay = rr(28, 55); if (inReach || reach < 13) { this.auto = true; this.swats = 0; this.wake('watch'); } } }
        break;
      case 'watch': {
        this.cool -= dt;
        if (!this.swat && inReach && this.cool <= 0 && this.ball.v.length() < 13 && !this.ball.held && this.modeT > 0.5) this.startSwat(ballL);
        const quiet = t - this.lastBallMove;
        if (this.auto && this.swats >= 4 && quiet > 1.2) this.settle();
        else if (!this.swat && quiet > (this.auto ? 3 : 6) && this.modeT > 2) this.settle();
        break; }
      case 'pet': if (s.pet < 0.05 && t - s.petSeen > 1.4) this.settle(); break;
      case 'settle': if (this.modeT > 1.8) { this.mode = 'sleep'; this.modeT = 0; } break;
    }
    // ---- targets per mode ----
    let awake = 0, eye = 0, pupil = 0.2, earOut = 0, earFwd = 0, look = null, lookW = 0, ext = 0, roll = 0, tailLift = 0, knead = 0, maxPitch = -0.95;
    if (this.mode === 'watch') { awake = 1; eye = 1; pupil = 0.62; earFwd = 0.28; look = ballL.clone().setY(RUG_Y + BALL_R); lookW = 1; roll = Math.sin(t * 0.9) * 0.12; tailLift = 0.45; }
    else if (this.mode === 'pet') { awake = 0.55; eye = 0.24 + (Math.sin(t * 0.7) > 0.75 ? -0.2 : 0); pupil = 0.18; earOut = 0.35; const onHead = s.petPt.distanceTo(CAT.HEAD) < 4.5; look = CAT.PH.clone().addScaledVector(this.Ff, 6).addScaledVector(this.Sf, onHead ? 1.5 : 0).add(new V3(0, onHead ? 4.5 : 2.5, 0)); lookW = 0.55; roll = Math.sin(t * 0.8) * (onHead ? 0.32 : 0.16); tailLift = 0.2; knead = Math.min(1, s.pet); }
    else if (this.mode === 'eat') { awake = 1; eye = 0.85; pupil = 0.3; earFwd = 0.12; lookW = 1; maxPitch = -1.0; this.stepEat(dt); look = this.eat ? this.eat.look : null; ext = this.eat ? this.eat.ext : 0; roll = 0; tailLift = 0.25; }
    else if (this.mode === 'settle') { awake = 0; eye = 0; pupil = 0.2; }
    // blinks and ear flicks
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 0.16; this.nextBlink = rr(2.5, 6); } this.blink -= dt; if (this.blink > 0 && eye > 0.3) eye = 0.05;
    this.nextFlick -= dt; if (this.nextFlick < 0) { this.flick[Math.random() < 0.5 ? 0 : 1] = 0.22; this.nextFlick = this.mode === 'sleep' ? rr(5, 12) : rr(3, 7); }
    s.awake = sm(s.awake, awake, awake > s.awake ? 5 : 2.2, dt); s.eye = sm(s.eye, eye, eye > s.eye ? 14 : 6, dt); s.pupil = sm(s.pupil, pupil, 4, dt); s.earOut = sm(s.earOut, earOut, 5, dt); s.earFwd = sm(s.earFwd, earFwd, 6, dt); s.tailLift = sm(s.tailLift, tailLift, 3, dt); s.knead = sm(s.knead, knead, 3, dt);
    // ---- head ----
    let qd = new THREE.Quaternion(), pd = CAT.PH.clone();
    if (s.awake > 0.01 || ext > 0) {
      const tgt = look && lookW > 0 ? look : CAT.PH.clone().addScaledVector(this.Ff, 8).add(new V3(0, -0.5, 0));
      let d = tgt.clone().sub(CAT.PH); const dist = d.length(); d.normalize();
      // clamp yaw (relative to the resting nose direction) and pitch
      const rf = new V3(this.restN.x, 0, this.restN.z).normalize(); let yaw = Math.atan2(rf.clone().cross(new V3(d.x, 0, d.z).normalize()).y, rf.dot(new V3(d.x, 0, d.z).normalize())); yaw = Math.max(-1.35, Math.min(1.35, yaw));
      let pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); pitch = Math.max(maxPitch, Math.min(0.45, pitch));
      const fl = rf.clone().applyAxisAngle(Y, yaw); d = fl.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
      const full = basisQ(d).multiply(this.restNQ.clone().invert()); full.premultiply(qAxis(d, roll));
      qd.slerp(full, Math.max(s.awake, ext > 0 ? 1 : 0));
      pd.addScaledVector(d, Math.min(2.6, Math.max(0, ext)));
      if (this.mode === 'eat' && this.eat && this.eat.ph === 'chew') { pd.y += Math.abs(Math.sin(t * 9)) * 0.22; qd.multiply(qAxis(new V3(1, 0, 0), Math.sin(t * 9) * 0.05)); }
    }
    const breath = Math.sin(t * 1.6);
    if (s.awake < 0.3) pd.y += breath * 0.06 * (1 - s.awake);
    this.headQ.slerp(qd, 1 - Math.exp(-(this.mode === 'eat' ? 7 : 5) * dt)); this.headP.lerp(pd, 1 - Math.exp(-7 * dt));
    c.head.quaternion.copy(this.headQ); c.head.position.copy(this.headP);
    c.body.scale.set(1 + breath * 0.012, 1 + breath * (s.pet > 0.2 ? 0.04 : 0.03), 1 + breath * 0.012);
    // ---- eyes ----
    c.eyes.mat.userData.uPupil.value = s.pupil;
    c.eyes.open.forEach(h => { h.scale.y = Math.max(0.001, s.eye); h.visible = s.eye > 0.07; });
    c.eyes.closed.forEach(m => { m.visible = s.eye < 0.3; });
    // ---- ears ----
    c.ears.forEach((g, i) => {
      const side = i === 0 ? -1 : 1; this.flick[i] = Math.max(0, this.flick[i] - dt);
      const f = this.flick[i] > 0 ? Math.sin((0.22 - this.flick[i]) / 0.22 * Math.PI * 2) * 0.55 : 0;
      g.quaternion.copy(qAxis(CAT.FACE, -side * s.earOut)).multiply(qAxis(CAT.SIDE, s.earFwd)).multiply(qAxis(CAT.UPH, side * f));
    });
    // ---- paws: swat, knead, or rest ----
    this.stepPaws(dt, ballL, s.knead);
    // ---- tail ----
    this.nextTw -= dt; if (this.nextTw < 0) { this.tailTw = 0.7; this.nextTw = this.mode === 'sleep' ? rr(6, 12) : rr(2, 5); } this.tailTw = Math.max(0, this.tailTw - dt);
    const tw = this.tailTw > 0 ? Math.sin((0.7 - this.tailTw) / 0.7 * Math.PI) : 0;
    c.tail.forEach((g, i) => {
      const k = i / (c.tail.length - 1);
      let yawA = 0, lift = 0;
      if (this.mode === 'watch') { yawA = Math.sin(t * 7.5 + i * 0.9) * 0.16 * k; lift = s.tailLift * k * 0.6; }
      else if (this.mode === 'pet') { yawA = Math.sin(t * 1.3 + i * 0.6) * 0.08 * k; lift = s.tailLift * k * 0.5; }
      else { yawA = tw * 0.22 * k * k; lift = tw * 0.25 * k * k + s.tailLift * k * 0.3; }
      const perp = Y.clone().cross(g.userData.dir).normalize();
      g.quaternion.copy(qAxis(Y, yawA)).multiply(qAxis(perp, -lift));
    });
    this.purrNow = s.pet > 0.05 ? Math.min(1, s.pet * 1.3) : 0; if (this.mode === 'eat' && s.pet > 0.05) this.purrNow *= 0.6;
    this.purr.update(this.purrNow, t, dt);
  }
  settle() { this.mode = 'settle'; this.modeT = 0; this.swat = null; this.auto = false; this.nextPlay = rr(30, 60); }

  startSwat(ballL) {
    const c = this.cat; const scores = c.paws.map(p => p.dir.dot(ballL.clone().sub(p.a).setY(0).normalize()));
    const i = scores[0] > scores[1] ? 0 : 1; this.swat = { i, u: 0, dur: rr(0.42, 0.55), hit: false, tgt: ballL.clone() }; this.cool = rr(0.6, 1.3);
  }
  stepPaws(dt, ballL, knead) {
    const c = this.cat;
    c.paws.forEach((p, i) => {
      let q = p.restQ.clone(), slide = 0, stretch = 0;
      if (this.swat && this.swat.i === i) {
        const sw = this.swat; sw.u += dt / sw.dur; const u = Math.min(1, sw.u);
        sw.tgt.lerp(ballL, 0.5);
        const to = sw.tgt.clone().setY(RUG_Y + BALL_R * 0.8).sub(p.a); const D = to.length(); to.normalize();
        const need = Math.max(0, D - BALL_R * 0.6 - p.L);
        const raise = p.dir.clone().lerp(to, 0.5).add(new V3(0, 1.1, 0)).normalize();
        let d, w;
        if (u < 0.38) { w = easeIO(u / 0.38); d = p.dir.clone().lerp(raise, w).normalize(); }
        else if (u < 0.6) { w = easeIO((u - 0.38) / 0.22); d = raise.clone().lerp(to, w).normalize(); slide = Math.min(1.6, need * 0.5) * w; stretch = Math.min(0.55, Math.max(0, need - 1.6) / p.L) * w; }
        else { w = easeIO((u - 0.6) / 0.4); const hitD = to; d = hitD.clone().lerp(p.dir, w).normalize(); slide = Math.min(1.6, need * 0.5) * (1 - w); stretch = Math.min(0.55, Math.max(0, need - 1.6) / p.L) * (1 - w); }
        q = basisQ(d);
        if (!sw.hit && u >= 0.52) {
          sw.hit = true;
          const tip = p.a.clone().addScaledVector(d, slide + p.L * (1 + stretch));
          if (tip.distanceTo(ballL.clone().setY(RUG_Y + BALL_R * 0.8)) < BALL_R + 2.2) {
            // on her own she pats it sideways so it stays close; a thrown ball gets a proper swipe
            const radial = ballL.clone().sub(this.shoulder).setY(0).normalize(); let out;
            if (this.auto) { const tan = radial.clone().applyAxisAngle(Y, Math.PI / 2); const toHome = this.ballHome.clone().sub(ballL).setY(0); let sgn = toHome.length() > 1 ? Math.sign(tan.dot(toHome)) || 1 : (Math.random() < 0.5 ? -1 : 1); out = tan.multiplyScalar(sgn).addScaledVector(radial, -0.12).normalize(); }
            else out = radial.applyAxisAngle(Y, (Math.random() < 0.5 ? -1 : 1) * rr(0.35, 0.9));
            const sp = this.auto ? rr(3.5, 5.5) : rr(12, 20);
            const wv = this.G.localToWorld(out.clone()).sub(this.G.position).setY(0).normalize();
            this.ball.v.copy(wv.multiplyScalar(sp)); this.lastBallMove = this.t; this.swats++;
          }
        }
        if (sw.u >= 1) this.swat = null;
      } else if (knead > 0.02) {
        const ph = Math.max(0, Math.sin(this.t * 3.4 + i * Math.PI));
        const d = p.dir.clone().add(new V3(0, 0.32 * ph * knead, 0)).normalize(); q = basisQ(d); slide = -0.25 * ph * knead;
      }
      p.pivot.quaternion.slerp(q, 1 - Math.exp(-(this.swat && this.swat.i === i ? 40 : 10) * dt));
      p.pivot.position.copy(p.a).addScaledVector(p.dir, slide); p.pivot.scale.z = 1 + stretch;
    });
  }
  stepEat(dt) {
    const e = this.eat; if (!e) return; e.t += dt; const tr = e.tr; const head = this.cat.head;
    const trL = this.G.worldToLocal(tr.p.clone());
    if (e.ph === 'look') { e.look = trL.clone().add(new V3(0, 2.5, 0)); e.ext = 0; if (e.t > 0.7) { e.ph = 'reach'; e.t = 0; } }
    else if (e.ph === 'reach') {
      e.look = trL.clone().add(new V3(0, 0.6, 0)); const D = e.look.distanceTo(CAT.PH); e.ext = Math.max(0, D - this.noseLen) * Math.min(1, e.t / 0.45);
      if (e.t > 0.6) { e.ph = 'chew'; e.t = 0; tr.st = 'held'; }
    } else if (e.ph === 'chew') {
      e.look = CAT.PH.clone().addScaledVector(this.Ff, 7).add(new V3(0, -1.5, 0)); e.ext = 0;
      const mouth = head.localToWorld(CAT.MUZZLE.clone().sub(CAT.PH).addScaledVector(CAT.FACE, 0.9).addScaledVector(CAT.UPH, -0.8));
      tr.p.copy(mouth); tr.m.position.copy(mouth); tr.m.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion())); tr.m.scale.setScalar(Math.max(0.001, 1 - e.t / 1.5));
      if (e.t > 1.5) { this.root.remove(tr.m); this.treats.splice(this.treats.indexOf(tr), 1); e.ph = 'lick'; e.t = 0; }
    } else if (e.ph === 'lick') {
      e.look = CAT.PH.clone().addScaledVector(this.Ff, 7).add(new V3(0, 0, 0)); e.ext = 0;
      const tg = this.cat.tongue; const k = Math.max(0, Math.sin(e.t / 0.45 * Math.PI)); tg.visible = k > 0.02; tg.scale.setScalar(Math.max(0.001, k)); tg.rotation.x = -k * 0.4;
      if (e.t > 0.9) { tg.visible = false; this.eat = null; const next = this.treats.find(x => x.st === 'rest'); if (next) this.eat = { tr: next, ph: 'look', t: 0 }; else { this.mode = 'settle'; this.modeT = 0; this.s.pet = Math.max(this.s.pet, 0); this.nextPlay = rr(25, 50); } }
    }
  }
}
