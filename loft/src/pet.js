// The cat's life on the rug. She sleeps curled up in her spot. Slide her the bowl and she gets up,
// walks over, crouches and eats. Throw the yarn in front of her and she walks after it and bats it
// around. Five seconds after she's done (sitting, looking about), she walks back to her spot,
// turns, lies down and curls up again. Stroking her makes her purr.
import * as THREE from 'three';
import { std, phys, group } from './util.js';
import * as T from './tex.js';
import { buildCat, BONES } from './cat.js';

const V3 = THREE.Vector3, Y = new V3(0, 1, 0);
const RUG_Y = 0.8, RUG = { x0: -60, x1: 100, z0: -25, z1: 85 };
const BALL_R = 1.8, GRAV = 490;
const rr = (a, b) => a + Math.random() * (b - a);
const ease = (p) => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const qAxis = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);
const fwdOf = (yaw) => new V3(Math.sin(yaw), 0, Math.cos(yaw));

// ---------- poses ----------
// A pose is every bone's (pitch, yaw, roll) plus the root's (height, pitch, forward shift).
// Leg angles are given in world terms: the angle of each leg bone from straight down, positive = backward.
const NB = BONES.length, BI = Object.fromEntries(BONES.map((b, i) => [b[0], i])), RO = NB * 3;
const BIND = { upper: 0.216, fore: -0.140, paw: -1.155, thigh: -0.588, shin: 0.960, foot: -0.831 };
function mk(def) {
  const a = new Float32Array(NB * 3 + 3);
  for (const [n, v] of Object.entries(def.b || {})) a.set(v, BI[n] * 3);
  if (def.root) a.set(def.root, RO);
  const pitch = (n) => a[BI[n] * 3];
  const legs = (S, front, hind) => {
    const Af = a[RO + 1] + pitch('hips') + pitch('spine1') + pitch('spine2') + pitch('chest'), Ah = a[RO + 1] + pitch('hips');
    if (front) { const u = front[0] - BIND.upper - Af, f = front[1] - BIND.fore - (Af + u), p = front[2] - BIND.paw - (Af + u + f); a[BI['upper' + S] * 3] = u; a[BI['fore' + S] * 3] = f; a[BI['paw' + S] * 3] = p; }
    if (hind) { const t = hind[0] - BIND.thigh - Ah, s = hind[1] - BIND.shin - (Ah + t), f = hind[2] - BIND.foot - (Ah + t + s); a[BI['thigh' + S] * 3] = t; a[BI['shin' + S] * 3] = s; a[BI['foot' + S] * 3] = f; }
  };
  ['L', 'R'].forEach(S => legs(S, (def['front' + S] || def.front), (def['hind' + S] || def.hind)));
  return a;
}
const TAIL_UP = { tail0: [1.05, 0, 0], tail1: [0.35, 0, 0], tail2: [-0.05, 0, 0], tail3: [-0.35, 0, 0], tail4: [-0.5, 0, 0], tail5: [-0.45, 0, 0] };
export const POSE = {
  stand: mk({ b: { neck: [-0.08, 0, 0], head: [0.1, 0, 0], ...TAIL_UP } }),
  loaf: mk({ root: [-6.45, 0, 0], b: { neck: [0.1, 0, 0], head: [0.05, 0, 0], tail0: [-0.35, 0.3, 0], tail1: [0, 0.45, 0], tail2: [0, 0.5, 0], tail3: [0, 0.5, 0], tail4: [0, 0.45, 0], tail5: [0, 0.4, 0] },
    front: [-0.99, -1.57, -1.25], hind: [-1.45, 1.45, -1.2] }),
  curl: mk({ root: [-6.7, 0, 0], b: { hips: [0, 0.42, 0], spine1: [0, 0.52, 0], spine2: [0, 0.5, 0.05], chest: [0, 0.42, 0.1], neck: [0.5, 0.65, 0], head: [0.3, 0.55, -0.5],
    earL: [0.15, 0, 0], earR: [0.15, 0, 0], tail0: [-0.45, -0.55, 0], tail1: [0, -0.55, 0], tail2: [0, -0.55, 0], tail3: [0, -0.5, 0], tail4: [0, -0.5, 0], tail5: [0, -0.45, 0] },
    front: [1.2, -1.45, -1.2], hind: [-1.45, 1.45, -1.2] }),
  sit: mk({ root: [-5.7, 0, 0.6], b: { hips: [-0.62, 0, 0], neck: [0.3, 0, 0], head: [0.32, 0, 0], tail0: [-0.2, 0.5, 0], tail1: [0.3, 0.5, 0], tail2: [0.15, 0.5, 0], tail3: [0, 0.45, 0], tail4: [0, 0.4, 0], tail5: [0, 0.3, 0] },
    front: [0.02, -0.04, -1.2], hind: [-1.25, 1.5, -1.35] }),
  crouch: mk({ root: [-4.6, 0, 0], b: { hips: [-0.12, 0, 0], neck: [1.0, 0, 0], head: [0.55, 0, 0], tail0: [-0.15, 0.4, 0], tail1: [0.1, 0.4, 0], tail2: [0.05, 0.4, 0], tail3: [0, 0.35, 0], tail4: [0, 0.3, 0], tail5: [0, 0.3, 0] },
    front: [0.95, -0.25, -1.2], hind: [-1.3, 1.45, -1.15] }),
  hunt: mk({ root: [-2.6, 0, 0], b: { hips: [-0.05, 0, 0], neck: [0.25, 0, 0], head: [0.25, 0, 0], tail0: [0.2, 0, 0], tail1: [0.05, 0, 0], tail2: [0, 0, 0], tail3: [-0.1, 0, 0], tail4: [-0.2, 0, 0], tail5: [-0.2, 0, 0] },
    front: [0.55, -0.35, -1.2], hind: [-0.95, 1.15, -0.95] })
};
const SW_UP = mk({ frontR: [-2.05, -1.35, -0.7] }), SW_HIT = mk({ frontR: [-0.95, -1.4, -1.3] });

// ---------- purr ----------
class Purr {
  constructor() { this.ctx = null; this.idle = 0; }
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
    this.idle = level > 0.01 ? 0 : this.idle + dt; if (this.idle > 3 && this.ctx.state === 'running') this.ctx.suspend();
  }
}

// ---------- props ----------
function mergeAll(geos) { let n = 0, ni = 0; geos.forEach(g => { n += g.attributes.position.count; ni += g.index.count; }); const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni); let o = 0, oi = 0; geos.forEach(g => { pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o; o += g.attributes.position.count; oi += g.index.count; }); const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m; }
function yarnBall(parent) {
  const g = new THREE.Group(); parent.add(g); const col = new THREE.Color(0x3d7f95);
  const core = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 0.9, 24, 16), std(col.clone().multiplyScalar(0.7), { roughness: 1 })); core.castShadow = true; g.add(core);
  const strandMat = std(col, { roughness: 0.95, bumpMap: T.noiseRough(2, 60, 200), bumpScale: 0.3 }); const geos = [];
  for (let k = 0; k < 15; k++) {
    const ax = new V3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); const u = new V3(1, 0, 0).cross(ax); if (u.lengthSq() < 0.01) u.set(0, 1, 0).cross(ax); u.normalize(); const w = ax.clone().cross(u);
    const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; pts.push(u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)).multiplyScalar(BALL_R * 0.93)); }
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.13, 5, true));
  }
  const strands = new THREE.Mesh(mergeAll(geos), strandMat); strands.castShadow = true; g.add(strands);
  return { g, strandMat };
}
// a glazed ceramic bowl with a mound of kibble
function catBowl(parent) {
  const g = new THREE.Group(); parent.add(g);
  const prof = [[0, 0.05], [2.5, 0.05], [2.7, 0.2], [3.25, 1.35], [3.45, 1.75], [3.32, 1.9], [3.1, 1.82], [2.55, 0.75], [2.2, 0.55], [0, 0.55]].map(p => new THREE.Vector2(p[0], p[1]));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), phys(0x1e2b4a, { roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 })); bowl.castShadow = true; bowl.receiveShadow = true; g.add(bowl);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(2.25, 40), phys(0xf4eedf, { roughness: 0.3, clearcoat: 0.6 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.57; g.add(inner);
  const band = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.06, 6, 64), std(0xc23b2e, { roughness: 0.4 })); band.rotation.x = Math.PI / 2; band.position.y = 1.55; g.add(band);
  const n = 34; const kib = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), std(0x8a5a2e, { roughness: 0.75, bumpMap: T.noiseRough(3, 70, 200), bumpScale: 0.25 }), n); kib.castShadow = true; g.add(kib);
  const pieces = []; const m4 = new THREE.Matrix4(), s = new V3();
  for (let i = 0; i < n; i++) { const a = rr(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 1.9; const h = 0.85 + (1 - r / 1.9) * 0.9 + rr(0, 0.25); pieces.push({ p: new V3(Math.cos(a) * r, h, Math.sin(a) * r), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))), s: new V3(rr(0.8, 1.1), rr(0.55, 0.75), rr(0.8, 1.1)) }); }
  pieces.sort((a, b) => b.p.y - a.p.y);
  const setLeft = (k) => { for (let i = 0; i < n; i++) { const pc = pieces[i]; m4.compose(pc.p, pc.q, i >= n - k ? pc.s : s.set(0.0001, 0.0001, 0.0001)); kib.setMatrixAt(i, m4); } kib.instanceMatrix.needsUpdate = true; };
  setLeft(n);
  return { g, setLeft, n };
}

export class Pet {
  constructor(scene, M, LOW, bed, bedYaw, front) {
    this.cat = buildCat(scene, LOW); this.G = this.cat.group; this.POSE = POSE;
    this.bed = new V3(bed[0], RUG_Y, bed[2]); this.bedYaw = bedYaw; this.fwd0 = new V3(front[0], 0, front[1]).normalize(); // fwd0: from her bed toward the viewer
    this.pos = this.bed.clone(); this.yaw = bedYaw;
    this.purr = new Purr(); this.t = 0;
    this.pose = new Float32Array(POSE.curl); this.from = new Float32Array(POSE.curl); this.targetPose = POSE.curl; this.blendT = 1; this.blendDur = 1;
    this.state = 'sleep'; this.stT = 0; this.queue = []; this.task = null; this.walk = null; this.eat = null; this.swat = null;
    this.speed = 0; this.gait = 0; this.gaitW = 0; this.playLeft = 0; this.playEnd = 0; this.huntT = 0;
    this.look = { yaw: 0, pitch: 0 }; this.lids = 0; this.pupil = 0.2; this.blink = 0; this.nextBlink = 3;
    this.s = { pet: 0, petSeen: -9 }; this.ear = [0, 0]; this.nextFlick = rr(4, 9); this.tailTw = 0; this.nextTw = rr(5, 10);
    // props
    this.root = group('Cat Toys', scene);
    const bw = catBowl(this.root); this.bowl = { ...bw, on: false, p: new V3(), slide: null, left: bw.n }; bw.g.visible = false; bw.g.name = 'Cat Bowl';
    const yb = yarnBall(this.root); this.ball = { g: yb.g, p: new V3(), v: new V3(), held: false, target: null, dir: new V3(1, 0, 0), air: false, roll: null }; this.ball.g.name = 'Yarn Ball';
    this.ballHit = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.5, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); this.ballHit.visible = false; this.ball.g.add(this.ballHit);
    this.bowlHit = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 3, 12), new THREE.MeshBasicMaterial({ visible: false })); this.bowlHit.visible = false; this.bowlHit.position.y = 1; this.bowl.g.add(this.bowlHit);
    // the yarn starts beside her bed
    const f = this.fwd0, side = new V3(f.z, 0, -f.x);
    this.ball.p.copy(this.bed).addScaledVector(f, 13).addScaledVector(side, 9).setY(RUG_Y + BALL_R); this.ball.g.position.copy(this.ball.p);
    this.thread = { pts: [], prev: [], mesh: null, mat: yb.strandMat };
    for (let i = 0; i < 16; i++) { const p = this.ball.p.clone().addScaledVector(side, -(BALL_R + i * 0.9)).setY(RUG_Y + 0.14); p.addScaledVector(f, Math.sin(i * 0.8) * 0.7); this.thread.pts.push(p); this.thread.prev.push(p.clone()); }
    this.rebuildThread();
    this.applyPose(); this.place();
  }

  // ---------- public actions ----------
  feed(from) {
    this.purr.ensure();
    if (this.bowl.on && (this.bowl.left > 0 || this.bowl.slide)) return 'full';
    const f = this.fwd0, side = new V3(f.z, 0, -f.x);
    const spot = this.bed.clone().addScaledVector(f, 21).addScaledVector(side, -9); spot.y = RUG_Y;
    const dir = from.clone().sub(spot).setY(0).normalize(); const start = spot.clone().addScaledVector(dir, 36);
    this.bowl.setLeft(this.bowl.n); this.bowl.left = this.bowl.n; this.bowl.on = true; this.bowl.g.visible = true;
    this.bowl.slide = { s: this.t, d: 1.6, a: start, b: spot, r0: rr(-1, 1), out: false }; this.bowl.p.copy(start); this.bowl.g.position.copy(start);
    this.enqueue('eat'); return 'ok';
  }
  tossBall(from) {
    const b = this.ball; b.held = false;
    const f = this.fwd0, side = new V3(f.z, 0, -f.x);
    const land = this.bed.clone().addScaledVector(f, rr(17, 21)).addScaledVector(side, rr(4, 8)).setY(RUG_Y + BALL_R); this.clampRug(land, BALL_R + 2);
    const dir = land.clone().sub(from).setY(0).normalize();
    b.p.copy(from); const tf = 1.0; b.v.copy(land).sub(b.p).divideScalar(tf); b.v.y += 0.5 * GRAV * tf; b.air = true; b.roll = dir.multiplyScalar(rr(4, 7));
    this.enqueue('play');
  }
  kickBall(fromCam) { const b = this.ball; if (b.air) return; const d = b.p.clone().sub(fromCam).setY(0).normalize().applyAxisAngle(Y, rr(-0.5, 0.5)); b.v.addScaledVector(d, rr(14, 20)); this.enqueue('play'); }
  grabBall() { if (!this.ball.air) { this.ball.held = true; this.ball.target = this.ball.p.clone(); } }
  dragBall(pt) { if (this.ball.held) this.ball.target = pt.clone().setY(RUG_Y + BALL_R); }
  releaseBall() { const b = this.ball; if (!b.held) return; b.held = false; b.v.clampLength(0, 60); this.enqueue('play'); }
  stroke(worldPt, amount) { this.purr.ensure(); this.s.pet = Math.min(1.6, this.s.pet + amount / 380); this.s.petSeen = this.t; }
  get purrLevel() { return this.purrNow || 0; }
  headWorld(out = new V3()) { return this.cat.bones.head.getWorldPosition(out); }
  enqueue(k) {
    if (this.task === k) { if (k === 'play') { this.playLeft = Math.max(this.playLeft, 3); this.playEnd = this.t + 25; } return; }
    if (!this.queue.includes(k)) this.queue.push(k);
    if (this.state === 'sleep' || this.state === 'lie1' || this.state === 'lie2') this.go('wake');
    else if (this.state === 'idle' || this.state === 'return' || this.state === 'turnbed') { this.walk = null; this.blendTo(POSE.stand, 0.5); this.nextTask(); }
  }

  // ---------- state machine ----------
  go(st) { this.state = st; this.stT = 0; }
  blendTo(pose, dur) { this.from.set(this.pose); this.blendT = 0; this.blendDur = dur; this.targetPose = pose; }
  nextTask() {
    this.task = this.queue.shift() || null;
    if (this.task === 'eat') { const to = this.bowl.slide ? this.bowl.slide.b : this.bowl.p; const off = to.clone().sub(this.pos).setY(0).normalize(); this.walkTo(to.clone().addScaledVector(off, -9.5), 0.8, () => { this.eat = null; this.go('eat'); }); }
    else if (this.task === 'play') { this.playLeft = 4; this.playEnd = this.t + 28; this.go('play'); }
    else this.toIdle();
  }
  toIdle() { this.task = null; this.blendTo(POSE.sit, 0.7); this.go('idle'); }
  walkTo(target, stop, done, st = 'walk') { this.walk = { target: target.clone(), stop, done }; if (this.targetPose !== POSE.stand) this.blendTo(POSE.stand, 0.45); this.go(st); }
  taskDone() { this.task = null; if (this.queue.length) this.nextTask(); else this.toIdle(); }

  update(dt, cam) {
    this.t += dt; this.stT += dt; const t = this.t, s = this.s;
    this.stepBowl(dt); this.stepBall(dt);
    s.pet = Math.max(0, s.pet - dt * 0.42);
    let lookAt = null, lid = 1, pupil = 0.22, tailAct = 0, gaitWant = 0;
    const st = this.state;
    if (st === 'sleep') { lid = s.pet > 0.15 ? 0.22 : 0; }
    else if (st === 'wake') { pupil = 0.4; if (this.stT > 0.7) { this.blendTo(POSE.loaf, 0.6); this.go('rise1'); } }
    else if (st === 'rise1') { if (this.stT > 0.6) { this.blendTo(POSE.stand, 0.7); this.go('rise2'); } }
    else if (st === 'rise2') { if (this.stT > 0.7) this.nextTask(); }
    else if (st === 'walk' || st === 'return') { gaitWant = this.stepWalk(dt); lookAt = this.walk ? this.walk.target.clone().setY(6) : null; tailAct = 0.3; }
    else if (st === 'eat') { this.stepEat(dt); lookAt = this.bowl.p.clone().setY(1); pupil = 0.3; }
    else if (st === 'play') { gaitWant = this.stepPlay(dt); lookAt = this.ball.p; pupil = 0.65; tailAct = 1; }
    else if (st === 'idle') {
      lid = s.pet > 0.15 ? 0.3 : 1; lookAt = cam ? cam.position : null; if (s.pet > 0.15) this.stT = Math.min(this.stT, 2);
      if (this.stT > 5.7) { this.blendTo(POSE.stand, 0.6); this.go('stand'); }
    }
    else if (st === 'stand') { if (this.stT > 0.6) this.walkTo(this.bed, 0.6, () => this.go('turnbed'), 'return'); }
    else if (st === 'turnbed') { gaitWant = this.turnTo(this.bedYaw, dt, 2.2) * 0.8; this.pos.lerp(this.bed, 1 - Math.exp(-3 * dt)); if (Math.abs(wrapA(this.bedYaw - this.yaw)) < 0.05) { this.blendTo(POSE.loaf, 0.8); this.go('lie1'); } }
    else if (st === 'lie1') { lid = 0.6; this.pos.lerp(this.bed, 1 - Math.exp(-3 * dt)); if (this.stT > 0.8) { this.blendTo(POSE.curl, 1.0); this.go('lie2'); } }
    else if (st === 'lie2') { lid = 0.15; if (this.stT > 1.0) { this.go('sleep'); if (this.bowl.on && this.bowl.left === 0) this.bowlOut(); } }
    // pose blend, then gait and the swat on top
    this.blendT = Math.min(1, this.blendT + dt / Math.max(0.01, this.blendDur));
    const k = ease(this.blendT), tg = this.targetPose, P = this.pose;
    for (let i = 0; i < P.length; i++) P[i] = this.from[i] + (tg[i] - this.from[i]) * k;
    this.gaitW += (gaitWant - this.gaitW) * (1 - Math.exp(-8 * dt));
    if (this.gaitW > 0.01) this.addGait(dt);
    if (this.swat) this.stepSwat(dt);
    // head: look at what matters, lean into a hand when petted
    let ty = 0, tp = 0;
    if (lookAt && st !== 'sleep') { const hw = this.headWorld(); const d = lookAt.clone().sub(hw); const fw = fwdOf(this.yaw); const fl = d.clone().setY(0).normalize(); ty = clamp(Math.atan2(fw.clone().cross(fl).y, fw.dot(fl)), -1.1, 1.1); tp = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, 0.7); if (st !== 'play' && st !== 'idle') tp *= 0.3; }
    if (s.pet > 0.1 && (st === 'sleep' || st === 'idle')) { ty += Math.sin(t * 0.8) * 0.15; tp -= 0.35 * Math.min(1, s.pet); }
    this.look.yaw += (ty - this.look.yaw) * (1 - Math.exp(-5 * dt)); this.look.pitch += (tp - this.look.pitch) * (1 - Math.exp(-5 * dt));
    const ni = BI.neck * 3, hi = BI.head * 3;
    P[ni + 1] += this.look.yaw * 0.45; P[hi + 1] += this.look.yaw * 0.55; P[ni] += this.look.pitch * 0.4; P[hi] += this.look.pitch * 0.6;
    if (s.pet > 0.1 && st === 'sleep') { P[ni] -= 0.3 * Math.min(1, s.pet); P[hi + 2] += Math.sin(t * 0.8) * 0.12; }
    // breathing, tail, ears
    const br = Math.sin(t * (st === 'sleep' ? 1.6 : 2.4));
    P[BI.spine2 * 3] += br * 0.012; P[RO] += br * (st === 'sleep' ? 0.06 : 0.02);
    this.nextTw -= dt; if (this.nextTw < 0) { this.tailTw = 0.8; this.nextTw = st === 'sleep' ? rr(6, 12) : rr(2, 4); } this.tailTw = Math.max(0, this.tailTw - dt);
    const tw = this.tailTw > 0 ? Math.sin((0.8 - this.tailTw) / 0.8 * Math.PI) : 0;
    for (let i = 0; i < 6; i++) { const j = BI['tail' + i] * 3; const kk = i / 5; P[j + 1] += tw * 0.25 * kk + (tailAct ? Math.sin(t * (tailAct > 0.5 ? 7 : 2.5) + i * 0.7) * 0.12 * kk * tailAct : 0); }
    this.nextFlick -= dt; if (this.nextFlick < 0) { this.ear[Math.random() < 0.5 ? 0 : 1] = 0.25; this.nextFlick = st === 'sleep' ? rr(5, 12) : rr(3, 7); }
    ['earL', 'earR'].forEach((n, i) => { this.ear[i] = Math.max(0, this.ear[i] - dt); const fl = this.ear[i] > 0 ? Math.sin((0.25 - this.ear[i]) / 0.25 * Math.PI * 2) * 0.5 : 0; const j = BI[n] * 3; P[j + 1] += (i ? 1 : -1) * fl; P[j + 2] += (i ? -1 : 1) * (s.pet > 0.2 ? 0.35 : 0); if (st === 'play') P[j] -= 0.15; });
    // eyes
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 0.15; this.nextBlink = rr(2.5, 6); } this.blink -= dt;
    if (this.blink > 0 && lid > 0.4) lid = 0.05;
    this.lids += (lid - this.lids) * (1 - Math.exp(-(lid > this.lids ? 9 : 16) * dt)); this.pupil += (pupil - this.pupil) * (1 - Math.exp(-4 * dt));
    this.cat.eyeMat.userData.uPupil.value = this.pupil;
    this.cat.eyes.forEach(e => { e.lid.rotation.x = 1.25 + (-1.0 - 1.25) * this.lids; });
    this.applyPose(); this.place();
    this.purrNow = s.pet > 0.05 ? Math.min(1, s.pet * 1.3) : 0; this.purr.update(this.purrNow, t, dt);
  }
  place() { this.G.position.set(this.pos.x, RUG_Y, this.pos.z); this.G.rotation.y = this.yaw; }
  applyPose() {
    const P = this.pose, b = this.cat.bones; const e = new THREE.Euler(0, 0, 0, 'YXZ');
    BONES.forEach(([n], i) => { e.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); b[n].quaternion.setFromEuler(e); });
    b.root.position.set(0, P[RO], P[RO + 2]); b.root.rotation.x = P[RO + 1];
  }

  // ---------- locomotion ----------
  turnTo(yaw, dt, rate) { const d = wrapA(yaw - this.yaw); const step = clamp(d, -rate * dt, rate * dt); this.yaw = wrapA(this.yaw + step); return Math.min(1, Math.abs(d) * 1.5); }
  stepWalk(dt) {
    const w = this.walk; if (!w) return 0;
    const to = w.target.clone().sub(this.pos).setY(0); const dist = to.length(); const want = Math.atan2(to.x, to.z); const d = wrapA(want - this.yaw);
    const fw = fwdOf(this.yaw);
    if (dist < w.stop + 0.4 || (dist < 3 && Math.abs(d) > 1.2)) { this.speed = Math.max(0, this.speed - 40 * dt); this.pos.addScaledVector(fw, this.speed * dt); if (this.speed < 1.5) { const done = w.done; this.walk = null; this.speed = 0; done && done(); } return this.speed / 16; }
    this.turnTo(want, dt, 2.4);
    const maxS = Math.abs(d) > 0.9 ? 3 : Math.min(16, (dist - w.stop) * 2.2 + 3);
    this.speed += clamp(maxS - this.speed, -30 * dt, 22 * dt);
    this.pos.addScaledVector(fw, this.speed * dt); this.clampRug(this.pos, 8);
    return Math.max(this.speed / 16, Math.min(0.6, Math.abs(d)));
  }
  addGait(dt) {
    const P = this.pose, w = this.gaitW; const f = 0.55 + Math.max(this.speed, 4) * 0.07; this.gait = (this.gait + dt * f) % 1;
    const A = 0.36;
    const leg = (S, hind, ph) => {
      const p = (this.gait + ph) % 1; let sw, lift;
      if (p < 0.62) { sw = -A + 2 * A * (p / 0.62); lift = 0; } else { const u = (p - 0.62) / 0.38; sw = A - 2 * A * ease(u); lift = Math.sin(u * Math.PI); }
      if (!hind) { P[BI['upper' + S] * 3] += sw * w; P[BI['fore' + S] * 3] += -0.15 * lift * w; P[BI['paw' + S] * 3] += 1.1 * lift * w; }
      else { P[BI['thigh' + S] * 3] += sw * w; P[BI['shin' + S] * 3] += 0.55 * lift * w; P[BI['foot' + S] * 3] += -0.75 * lift * w; }
    };
    leg('L', true, 0); leg('L', false, 0.25); leg('R', true, 0.5); leg('R', false, 0.75);
    P[RO] += -Math.abs(Math.sin(this.gait * Math.PI * 4)) * 0.25 * w;
    const sway = Math.sin(this.gait * Math.PI * 2) * 0.05 * w; P[BI.hips * 3 + 1] += sway; P[BI.chest * 3 + 1] -= sway;
  }
  clampRug(p, m) { p.x = clamp(p.x, RUG.x0 + m, RUG.x1 - m); p.z = clamp(p.z, RUG.z0 + m, RUG.z1 - m); }

  // ---------- eating ----------
  stepEat(dt) {
    if (!this.eat) this.eat = { ph: 'face', t: 0, bite: 0 };
    const e = this.eat; e.t += dt;
    if (e.ph === 'face') { const to = this.bowl.p.clone().sub(this.pos); const want = Math.atan2(to.x, to.z); this.turnTo(want, dt, 2.5); if ((Math.abs(wrapA(want - this.yaw)) < 0.06 && !this.bowl.slide) || e.t > 2.5) { this.blendTo(POSE.crouch, 0.6); e.ph = 'down'; e.t = 0; } }
    else if (e.ph === 'down') { if (e.t > 0.6) { e.ph = 'chew'; e.t = 0; } }
    else if (e.ph === 'chew') {
      const P = this.pose; const c = Math.sin(this.t * 10); P[BI.head * 3] += c * 0.06; P[BI.neck * 3] += Math.max(0, c) * 0.04;
      e.bite += dt; if (e.bite > 0.45 && this.bowl.left > 0) { e.bite = 0; this.bowl.left = Math.max(0, this.bowl.left - 4); this.bowl.setLeft(this.bowl.left); }
      if (this.bowl.left === 0) { this.blendTo(POSE.stand, 0.6); e.ph = 'lick'; e.t = 0; }
    } else if (e.ph === 'lick') {
      const tg = this.cat.tongue; const k = e.t > 0.6 ? Math.max(0, Math.sin((e.t - 0.6) / 0.45 * Math.PI)) : 0; tg.visible = k > 0.02; tg.scale.setScalar(Math.max(0.001, k)); tg.rotation.x = -k * 0.5;
      if (e.t > 1.6) { tg.visible = false; this.eat = null; this.taskDone(); }
    }
  }
  stepBowl(dt) {
    const s = this.bowl.slide; if (!s) return;
    const u = Math.min(1, (this.t - s.s) / s.d); const k = s.out ? u * u : 1 - Math.pow(1 - u, 3);
    this.bowl.p.lerpVectors(s.a, s.b, k); this.bowl.g.position.copy(this.bowl.p); this.bowl.g.rotation.y = s.r0 * (1 - k) * 0.6;
    if (u >= 1) { this.bowl.slide = null; if (s.out) { this.bowl.on = false; this.bowl.g.visible = false; } }
  }
  bowlOut() { const p = this.bowl.p.clone(); const away = p.clone().sub(this.bed).setY(0).normalize(); this.bowl.slide = { s: this.t, d: 1.3, a: p, b: p.clone().addScaledVector(away, 45), r0: 0, out: true }; }

  // ---------- play ----------
  stepPlay(dt) {
    const b = this.ball; const fw = fwdOf(this.yaw);
    const chest = this.pos.clone().addScaledVector(fw, 9); const dist = b.p.clone().sub(chest).setY(0).length();
    if (this.swat) return 0;
    if (this.t > this.playEnd || (this.playLeft <= 0 && b.v.length() < 2)) { this.taskDone(); return 0; }
    if (b.air || b.held) { this.speed = Math.max(0, this.speed - 30 * dt); this.turnTo(Math.atan2(b.p.x - this.pos.x, b.p.z - this.pos.z), dt, 2); if (this.targetPose !== POSE.hunt) this.blendTo(POSE.hunt, 0.5); return 0.3; }
    if (dist > 5.0 || b.v.length() > 9) {
      // follow it, aiming to stop with the ball just in front of her chest
      if (this.targetPose !== POSE.stand) this.blendTo(POSE.stand, 0.4);
      const to = b.p.clone().addScaledVector(b.v, 0.25).sub(this.pos).setY(0); const want = Math.atan2(to.x, to.z); const d = wrapA(want - this.yaw); this.turnTo(want, dt, 3);
      const maxS = Math.abs(d) > 0.9 ? 3 : clamp((to.length() - 11) * 2.4, 0, 19);
      this.speed += clamp(maxS - this.speed, -40 * dt, 30 * dt); this.pos.addScaledVector(fw, this.speed * dt); this.clampRug(this.pos, 8);
      return Math.max(this.speed / 16, Math.min(0.6, Math.abs(d)));
    }
    // close: face it, crouch a moment, then bat it
    this.speed = Math.max(0, this.speed - 40 * dt);
    const want = Math.atan2(b.p.x - this.pos.x, b.p.z - this.pos.z); this.turnTo(want, dt, 2.5);
    if (this.targetPose !== POSE.hunt) { this.blendTo(POSE.hunt, 0.35); this.huntT = this.t; }
    if (this.playLeft > 0 && this.t - this.huntT > 0.6 && Math.abs(wrapA(want - this.yaw)) < 0.25) this.swat = { u: 0, hit: false };
    return this.speed / 16;
  }
  stepSwat(dt) {
    const sw = this.swat; sw.u += dt / 0.5; const u = Math.min(1, sw.u); const P = this.pose;
    for (const n of ['upperR', 'foreR', 'pawR']) for (let c = 0; c < 3; c++) {
      const i = BI[n] * 3 + c, base = P[i]; let v;
      if (u < 0.45) v = base + (SW_UP[i] - base) * ease(u / 0.45); else if (u < 0.62) v = SW_UP[i] + (SW_HIT[i] - SW_UP[i]) * ease((u - 0.45) / 0.17); else v = SW_HIT[i] + (base - SW_HIT[i]) * ease((u - 0.62) / 0.38);
      P[i] = v;
    }
    P[BI.upperR * 3 + 2] -= Math.sin(u * Math.PI) * 0.25;
    if (!sw.hit && u >= 0.55) {
      sw.hit = true; this.cat.group.updateMatrixWorld(true); const paw = this.cat.bones.pawR.getWorldPosition(new V3());
      if (paw.setY(0).distanceTo(this.ball.p.clone().setY(0)) < BALL_R + 4) {
        // bat it sideways, and back toward her corner of the rug if it has wandered off
        const zc = this.bed.clone().addScaledVector(this.fwd0, 16); const toC = zc.sub(this.ball.p).setY(0); const dC = toC.length(); toC.normalize();
        const out = fwdOf(this.yaw).applyAxisAngle(Y, (Math.random() < 0.5 ? -1 : 1) * rr(0.6, 1.3)); out.lerp(toC, clamp((dC - 5) / 12, 0, 0.85)).normalize();
        this.ball.v.copy(out.multiplyScalar(rr(7, 12)));
      }
      this.playLeft--;
    }
    if (sw.u >= 1) this.swat = null;
  }

  // ---------- yarn physics ----------
  colliders() { const fw = fwdOf(this.yaw); const list = [{ c: this.pos.clone().addScaledVector(fw, 1), r: 3.4 }, { c: this.pos.clone().addScaledVector(fw, -6), r: 3.4 }]; if (this.bowl.on) list.push({ c: this.bowl.p.clone(), r: 3.5 }); return list; }
  stepBall(dt) {
    const b = this.ball; const old = b.p.clone();
    if (b.held && b.target) { b.p.lerp(b.target, 1 - Math.exp(-22 * dt)); b.v.copy(b.p).sub(old).divideScalar(Math.max(dt, 1e-3)).setY(0); }
    else if (b.air) { b.v.y -= GRAV * dt; b.p.addScaledVector(b.v, dt); if (b.p.y <= RUG_Y + BALL_R && b.v.y < 0) { b.p.y = RUG_Y + BALL_R; b.v.y *= -0.32; if (b.roll) { b.v.x = b.roll.x; b.v.z = b.roll.z; b.roll = null; } if (Math.abs(b.v.y) < 25) { b.air = false; b.v.y = 0; } } }
    else { b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.exp(-1.3 * dt)); if (b.v.length() < 0.25) b.v.set(0, 0, 0); }
    if (!b.air) { b.p.y = RUG_Y + BALL_R; if (b.p.x < RUG.x0 + BALL_R || b.p.x > RUG.x1 - BALL_R) b.v.x *= -0.5; if (b.p.z < RUG.z0 + BALL_R || b.p.z > RUG.z1 - BALL_R) b.v.z *= -0.5; this.clampRug(b.p, BALL_R); }
    if (b.p.y < RUG_Y + BALL_R + 4) for (const c of this.colliders()) { const d = b.p.clone().sub(c.c).setY(0); const L = d.length(); const m = c.r + BALL_R; if (L < m && L > 1e-4) { d.divideScalar(L); b.p.addScaledVector(d, m - L); const vn = b.v.x * d.x + b.v.z * d.z; if (vn < 0) b.v.addScaledVector(d, -1.4 * vn); } }
    const moved = b.p.clone().sub(old).setY(0); const dist = moved.length();
    if (dist > 1e-4) { b.dir.copy(b.air ? b.v.clone().setY(0) : moved).normalize(); b.g.quaternion.premultiply(qAxis(Y.clone().cross(b.dir).normalize(), dist / BALL_R)); }
    b.g.position.copy(b.p);
    const Pt = this.thread.pts, Pp = this.thread.prev; const head = b.p.clone().addScaledVector(b.dir, -BALL_R * 0.92); head.y = Math.max(RUG_Y + 0.5, b.p.y - BALL_R * 0.4);
    let change = 0;
    for (let i = 1; i < Pt.length; i++) { const p = Pt[i]; const onRug = p.y <= RUG_Y + 0.15; const vel = p.clone().sub(Pp[i]).multiplyScalar(onRug ? 0.8 : 0.985); Pp[i].copy(p); p.add(vel); p.y -= GRAV * dt * dt; if (p.y < RUG_Y + 0.14) p.y = RUG_Y + 0.14; }
    Pt[0].copy(head);
    for (let it = 0; it < 6; it++) for (let i = 1; i < Pt.length; i++) {
      const a = Pt[i - 1], c = Pt[i]; const d = c.clone().sub(a); const L = d.length() || 1e-4; if (L > 0.9) { const fix = d.multiplyScalar((L - 0.9) / L); if (i === 1) c.sub(fix); else { c.addScaledVector(fix, -0.5); a.addScaledVector(fix, 0.5); } }
      const tb = c.clone().sub(b.p).setY(0); const tl = tb.length(); if (!b.air && tl < BALL_R + 0.1) c.addScaledVector(tb.normalize(), BALL_R + 0.1 - tl);
    }
    for (let i = 1; i < Pt.length; i++) { this.clampRug(Pt[i], 0.2); if (Pt[i].y < RUG_Y + 0.14) Pt[i].y = RUG_Y + 0.14; change += Pt[i].distanceTo(Pp[i]); }
    if (change > 0.01 || dist > 1e-3) this.rebuildThread();
  }
  rebuildThread() {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(this.thread.pts.map(p => p.clone())), 60, 0.11, 5, false);
    if (!this.thread.mesh) { this.thread.mesh = new THREE.Mesh(geo, this.thread.mat); this.thread.mesh.receiveShadow = true; this.root.add(this.thread.mesh); }
    else { this.thread.mesh.geometry.dispose(); this.thread.mesh.geometry = geo; }
  }
}
