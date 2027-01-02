// Night loft — Three.js rebuild of the Spline scene, with physics, gyro and silhouette highlights.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { std, phys, emis, D2R } from './util.js';
import * as T from './tex.js';
import { buildRoom, buildCity } from './room.js';
import { buildDesk } from './desk.js';
import { buildShelf } from './shelf.js';
import { buildMisc } from './misc.js';
import { buildFrontWall } from './frontwall.js';
import { computeEnv, PHASES, phaseName } from './daylight.js';
import { Lanyard } from './lanyard.js';
import { SUGGESTIONS } from './terminal.js';
import { createReader } from './reader.js';
import { mergeStatic, dedupeMaterials } from './merge.js';
import { classify } from '../../src/lib/analytics/sources.ts';
import { PAGES, ALIAS, BOOKS as BOOK_HTML, MEDALS as MEDAL_HTML } from './content.js';

const Q = new URLSearchParams(location.search);

// One anonymous visit for the /admin dashboard, same rules and event as the rest of the site:
// skipped under Do Not Track / GPC and for automated browsers, counted once per tab session.
function countVisit() {
  try {
    if (Q.has('pose') || !/^\/(loft\/?(index\.html)?)?$/.test(location.pathname)) return;
    const n = navigator;
    if (n.doNotTrack === '1' || n.globalPrivacyControl) return;
    if (n.webdriver && localStorage.getItem('vt3_analytics_test') !== '1') return;
    const seen = JSON.parse(sessionStorage.getItem('vt3_sent') || '[]');
    if (seen.includes('visit')) return;
    sessionStorage.setItem('vt3_sent', JSON.stringify([...seen, 'visit']));
    const where = classify({ tag: Q.get('src') ?? Q.get('ref') ?? Q.get('utm_source'), referrer: document.referrer, selfHost: location.hostname.replace(/^www\./, ''), path: location.pathname });
    const body = JSON.stringify({ t: 'visit', ...where, dev: matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop' });
    if (!(navigator.sendBeacon && navigator.sendBeacon('/api/t', new Blob([body], { type: 'text/plain' })))) fetch('/api/t', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch (e) { /* counting must never break the page */ }
}
// Quality tiers: phones (small touch screens) get the light setting; tablets and computers render sharp.
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
const LOW = Q.has('low') || PHONE;
const TABLET = !LOW && matchMedia('(pointer: coarse)').matches;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STILL = Q.get('pose'); // ?pose=landing|ID Lanyard|... renders a still for checks

// ---------- no WebGL: point to the plain site instead of a stuck loader ----------
const glOK = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
if (!glOK) {
  const p = document.createElement('p'); p.className = 'nogl';
  p.innerHTML = 'This browser can\'t show the 3D loft. <a href="/quick">See everything on one page</a>.';
  document.body.appendChild(p); document.getElementById('loader')?.classList.add('off');
  throw new Error('WebGL unavailable');
}
countVisit();

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!STILL });
let PR = Math.min(devicePixelRatio, LOW ? 1 : 1.25);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true; // each light below refreshes on its own schedule
RectAreaLightUniformsLib.init();
// iPad Safari can drop the WebGL context (e.g. when the tab is backgrounded). Texture canvases are freed
// after upload to stay under Safari's canvas memory cap, so rebuild by reloading instead of restoring.
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
renderer.domElement.addEventListener('webglcontextrestored', () => { location.reload(); });

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070912, 0.00055);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.12;

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 1, 4000);
camera.rotation.order = 'XYZ';

// shared materials
const M = {
  steelDark: std(0x1a1b1e, { metalness: 0.75, roughness: 0.42 }),
  steelBlack: std(0x111214, { metalness: 0.6, roughness: 0.45 }),
  chrome: std(0xd6d9de, { metalness: 1, roughness: 0.15 }),
  alu: std(0xb9bcc2, { metalness: 0.95, roughness: 0.3 }),
  brass: std(0xc59a4a, { metalness: 1, roughness: 0.3 })
};
M.LOW = LOW;

// ---------- build the loft ----------
const room = buildRoom(scene, M);
const floorMat = scene.getObjectByName('Floor')?.material;
const city = buildCity(scene, M);
const desk = buildDesk(scene, M);
const shelf = buildShelf(scene, M);
const misc = buildMisc(scene, M);
const lanyard = new Lanyard(scene, desk.lamp.anchor);
const front = buildFrontWall(scene, M);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0x3a4a78, 0x1a120c, 0.6); scene.add(hemi);
const moon = new THREE.DirectionalLight(0x9fb6ff, 1.7);
moon.position.set(350, 420, -650); moon.target.position.set(60, 0, 20); scene.add(moon, moon.target);
moon.castShadow = true; moon.shadow.autoUpdate = false; desk.lamp.light.shadow.autoUpdate = false; moon.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(moon.shadow.camera, { left: -360, right: 360, top: 360, bottom: -360, near: 300, far: 1600 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.6;
const windowFill = new THREE.RectAreaLight(0x6f86c8, 0.7, 225, 360); windowFill.position.set(152.5, 200, -174); windowFill.lookAt(152.5, 150, 100); scene.add(windowFill);
const neonLight = new THREE.PointLight(0xff2a22, 0, 260, 1.5); neonLight.position.set(2, 192, -160); scene.add(neonLight);
const mezzLight = new THREE.PointLight(0xffc48a, 0, 320, 1.6); mezzLight.position.set(-210, 222, -152); scene.add(mezzLight);
const benchLight = misc.pendants[2].light;
const sconceLight = new THREE.PointLight(0xffb070, 0, 260, 1.6); sconceLight.position.set(-212, 118, 107); scene.add(sconceLight);
const sconces = [[-223, 118, 40], [-223, 118, 175]].map(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const blk = std(0x151517, { metalness: 0.6, roughness: 0.4 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1, 24), blk); plate.rotation.z = Math.PI / 2; g.add(plate);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 6, 10), blk); arm.rotation.z = Math.PI / 2; arm.position.x = 3.5; g.add(arm);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc890, emissiveIntensity: 3 })); bulb.position.set(7, 0, 0); g.add(bulb);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 6, 24, Math.PI), blk); r.position.set(7, 0, 0); r.rotation.set(0, i / 6 * Math.PI, 0); g.add(r); }
  const cage = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.2, 6, 24), blk); cage.position.set(7, 0, 0); cage.rotation.y = Math.PI / 2; g.add(cage);
  return { g, bulb };
});

// ---------- atmosphere: moonbeam shafts + dust ----------
const shaftMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(0x9fb8ff) }, uStr: { value: 1 } },
  vertexShader: 'varying float vT; varying vec2 vU; void main(){ vT = uv.y; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform float uOn; uniform float uTime; uniform vec3 uCol; uniform float uStr; varying float vT; varying vec2 vU; void main(){ float a = (1.0 - vT) * smoothstep(0.0, 0.12, vT) * 0.05 * uStr; a *= 0.75 + 0.25 * sin(vU.x * 40.0 + uTime * 0.3); gl_FragColor = vec4(uCol * a * uOn, 1.0); }'
});
const shafts = [];
function setShaftDir(dir) {
  const L = 420; const pts = [[40, 380], [265, 380], [265, 20], [40, 20]];
  for (let k = 0; k < 4; k++) {
    const a = pts[k], b = pts[(k + 1) % 4];
    const A = new THREE.Vector3(a[0], a[1], -176), B = new THREE.Vector3(b[0], b[1], -176);
    const v = [A, B, B.clone().addScaledVector(dir, L), A.clone().addScaledVector(dir, L)].flatMap(p => p.toArray());
    if (!shafts[k]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const mm = new THREE.Mesh(g, shaftMat); mm.frustumCulled = false; mm.renderOrder = 5; scene.add(mm); shafts[k] = mm; }
    else { shafts[k].geometry.attributes.position.array.set(v); shafts[k].geometry.attributes.position.needsUpdate = true; }
  }
}
setShaftDir(new THREE.Vector3(60, 0, 20).sub(moon.position).normalize());
const dust = (() => {
  const n = LOW ? 260 : 600; const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3); const sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([T.rr(-200, 280), T.rr(5, 300), T.rr(-170, 200)], i * 3); sd[i] = T.rand() * 100; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: 'attribute float seed; uniform float uTime; uniform float uPx; varying float vA; void main(){ vec3 p = position; p.x += sin(uTime*0.07 + seed)*6.0; p.y += sin(uTime*0.05 + seed*1.7)*8.0; p.z += cos(uTime*0.06 + seed*0.7)*6.0; vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * 90.0 / -mv.z; vA = 0.35 + 0.65 * fract(seed*13.37); }',
    fragmentShader: 'uniform float uOn; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * 0.22 * vA * uOn; gl_FragColor = vec4(vec3(1.0,0.92,0.82)*a, 1.0); }' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts); return mat;
})();

// ---------- post-processing ----------
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 0 }));
composer.setPixelRatio(renderer.getPixelRatio());
composer.addPass(new RenderPass(scene, camera));
let gtao = null;
if (!LOW) { gtao = new GTAOPass(scene, camera, innerWidth, innerHeight); gtao.updateGtaoMaterial({ radius: 6, distanceExponent: 1.4, thickness: 2, scale: 1.2, samples: 12 }); gtao.blendIntensity = 0.85; gtao.enabled = Q.has('hq'); composer.addPass(gtao); }
const outline = new OutlinePass(new THREE.Vector2(innerWidth, innerHeight), scene, camera);
Object.assign(outline, { edgeStrength: 5, edgeGlow: 0.9, edgeThickness: 1.6, pulsePeriod: 2.4 }); outline.visibleEdgeColor.set(0xffb070); outline.hiddenEdgeColor.set(0x6b3a10);
composer.addPass(outline);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.55, 0.9); composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 c = vUv - 0.5; float r = dot(c,c);
      vec2 off = c * r * 0.006; vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col *= 1.0 - smoothstep(0.18, 0.75, r) * 0.55;
      col += (h(vUv * uRes + fract(uTime) * 100.0) - 0.5) * 0.035;
      gl_FragColor = vec4(col, 1.0); }` });
composer.addPass(finish);
const smaa = new SMAAPass(innerWidth * PR, innerHeight * PR); smaa.enabled = !LOW; composer.addPass(smaa);

// ---------- adaptive quality: measure real frame times after the intro, then step resolution/effects ----------
function setPR(v) { PR = v; renderer.setPixelRatio(v); composer.setPixelRatio(v); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); dust.uniforms.uPx.value = v; }
const Qs = { samples: [], steps: 0, settled: Q.has('hq') || Q.has('low') || !!STILL, wait: 0 };
// Watches real frame times and only ever steps quality down: resolution, then glow, then resolution again.
// It never raises quality on its own (that used to push laptops on fast-refresh screens past what their
// graphics could hold), and it keeps watching, so a laptop that slows down later (battery, heat) adapts.
function quality(now, dt) {
  if (Qs.settled || !introDone || document.hidden || glide) { Qs.samples.length = 0; return; }
  if (now < Qs.wait) return;
  Qs.samples.push(dt * 1000); if (Qs.samples.length < 120) return;
  const s = Qs.samples.slice().sort((a, b) => a - b), med = s[s.length >> 1], p90 = s[Math.floor(s.length * 0.9)]; Qs.samples.length = 0;
  if (Q.has('debug')) console.log('quality', med.toFixed(1), p90.toFixed(1), 'ms at pr', PR, 'bloom', bloom.enabled);
  if (med > 18.5 || p90 > 30) {
    Qs.steps++;
    if (PR > 1) setPR(Math.max(1, PR - 0.25));
    else if (bloom.enabled) bloom.enabled = false;
    else if (PR > 0.8) { setPR(0.8); smaa.enabled = false; }
    else Qs.settled = true;
    Qs.wait = now + 800;
  } else Qs.wait = now + 4000; // fine for now; look again in a few seconds
  if (Qs.steps > 6) Qs.settled = true;
}

// ---------- intro light sequence (same timings as the Spline script) ----------
const emitters = [];
const E = (obj, target, kind = 'emissive') => { if (!obj) return null; const e = { obj, target, kind, v: 0 }; emitters.push(e); return e; };
const LAMP = new Set(), SOFT = new Set(), DESKL = new Set(); let lampF = 1;
const classF = (o) => LAMP.has(o) ? lampF : SOFT.has(o) ? Math.max(0.4, lampF) : DESKL.has(o) ? Math.max(0.3, lampF) : 1;
const setLevel = (e, v) => { e.v = v; const o = e.obj; v *= classF(o); if (e.kind === 'light') o.intensity = e.target * v; else if (e.kind === 'emissive') { o.traverse?.(m => { if (m.material && m.material.emissiveIntensity !== undefined) { m.material.userData.base ??= m.material.emissiveIntensity; m.material.emissiveIntensity = m.material.userData.base * v; } }); } else if (e.kind === 'uniform') o.value = e.target * v; else if (e.kind === 'visible') o.visible = v > 0.5; };
const seq = [];
const at = (t, list, flick) => seq.push({ t, list: list.filter(Boolean), flick });
const pend = misc.pendants;
at(0.6, [E(pend[1].light, 3200, 'light'), E(pend[1].bulb, 1), E(pend[1].fil, 1, 'visible')], true);
at(0.95, [E(pend[2].light, 2300, 'light'), E(pend[2].bulb, 1), E(pend[2].fil, 1, 'visible')], true);
at(1.3, [E(pend[0].light, 3400, 'light'), E(pend[0].bulb, 1), E(pend[0].fil, 1, 'visible')], true);
at(1.8, [E(desk.lamp.light, 2400, 'light'), E(desk.lamp.bulb, 1)], true);
at(2.1, [E(desk.monitors.group, 1), E(desk.monitors.area, 2.2, 'light')], false);
at(2.9, [E(misc.neon.group, 1), E(neonLight, 1800, 'light')], true);
at(3.4, [E(misc.mezzLamp.group, 1), E(mezzLight, 2400, 'light')], true);
at(1.55, [...sconces.map(s => E(s.bulb, 1)), E(sconceLight, 1500, 'light')], true);
at(3.5, [E(desk.rack.leds, 1, 'visible')], false);
at(3.2, [...shelf.strips.map(s => E(s.d, 1)), E(shelf.strips.ra, 0.7, 'light'), E(misc.research.bar, 1), E(misc.research.benchArea, 60, 'light'), E(misc.research.picBar, 1)], true);
at(3.7, [...misc.research.leds.map(l => E(l, 1)), ...shelf.gLeds.map(l => E(l, 1))], false);
at(3.05, [E(front.wash, 3.5, 'light')], true);
at(0.2, [E(shaftMat.uniforms.uOn, 1, 'uniform'), E(dust.uniforms.uOn, 1, 'uniform')], false);
[...pend.flatMap(p => [p.light, p.bulb, p.fil]), misc.mezzLamp.group, mezzLight, ...sconces.map(s => s.bulb), sconceLight].forEach(o => LAMP.add(o));
[...shelf.strips.map(s => s.d), shelf.strips.ra, misc.research.bar, misc.research.benchArea, misc.research.picBar, front.wash].forEach(o => SOFT.add(o));
[desk.lamp.light, desk.lamp.bulb].forEach(o => DESKL.add(o));
emitters.forEach(e => setLevel(e, 0));

// ---------- time of day: the visitor's local clock picks sunrise, morning, afternoon, sunset or night ----------
const LIGHT_TARGET = new THREE.Vector3(60, 0, 20);
const lastDir = new THREE.Vector3();
function applyEnv(e) {
  const u = city.skyMat.uniforms; u.top.value.copy(e.sky[0]); u.mid.value.copy(e.sky[1]); u.hor.value.copy(e.sky[2]);
  city.stars.material.opacity = 0.85 * e.stars; city.stars.visible = e.stars > 0.02;
  city.moon.visible = e.moon > 0.05; city.halo.visible = e.moon > 0.05; city.halo.material.opacity = e.moon;
  city.sun.visible = e.sunUp && e.sun > 0.1; city.sun.position.copy(e.sunPos); city.sun.material.color.copy(e.sunCol);
  if (e.sunUp && e.sun >= Math.max(0.3, e.moon * 1.7)) { moon.position.copy(e.sunPos); moon.color.copy(e.sunCol); moon.intensity = e.sun; }
  else { moon.position.copy(e.moonPos); moon.color.set(0x9fb6ff); moon.intensity = 1.7 * Math.max(e.moon, 0.35); }
  const dir = LIGHT_TARGET.clone().sub(moon.position).normalize(); if (dir.distanceTo(lastDir) > 0.002) { setShaftDir(dir); lastDir.copy(dir); moon.shadow.needsUpdate = true; }
  shaftMat.uniforms.uCol.value.copy(e.shaftCol); shaftMat.uniforms.uStr.value = e.shaft;
  hemi.color.copy(e.hemiSky); hemi.groundColor.copy(e.hemiGround); hemi.intensity = e.hemi;
  windowFill.color.copy(e.fillCol); windowFill.intensity = e.fill;
  renderer.toneMappingExposure = e.exposure; scene.fog.color.copy(e.fog); scene.environmentIntensity = e.env;
  // daylight: bloom only for things that really glow (lamps, screens), not sun glints on the floor or white paper
  bloom.threshold = 0.9 + 0.9 * e.day; bloom.strength = 0.7 - 0.35 * e.day;
  // the polished floor mirrors lamps at night; in daylight it goes matte so the low sun doesn't glare off it
  if (floorMat) floorMat.roughness = 0.55 + 0.4 * e.day;
  city.towerMats.forEach(t => { const dayMap = e.day > 0.35; const want = dayMap ? t.day : t.night; if (t.mat.map !== want) { t.mat.map = want; t.mat.needsUpdate = true; } if (dayMap) { const k = 0.45 + 0.55 * e.day; t.mat.color.setRGB(k, k, k); } else t.mat.color.set(0x10131c); t.mat.emissiveIntensity = 0.75 * Math.pow(1 - e.day, 2); });
  city.glow.material.opacity = e.glow;
  lampF = e.lamps; emitters.forEach(x => setLevel(x, x.v));
}
const fixedHour = Q.has('hour') ? +Q.get('hour') : null;
const localHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
let envHour = fixedHour ?? localHour(), envAnim = null, preview = -1, lastClock = 0;
applyEnv(computeEnv(envHour));
const clockEl = document.getElementById('clock');
function updateClock() {
  // just the visitor's local time; the room follows it
  const d = new Date(); clockEl.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function setHour(target) { const delta = ((target - envHour) % 24 + 24) % 24; envAnim = { s: performance.now(), h0: envHour, d: delta, dur: 1400 + delta * 160 }; }
updateClock();

// ---------- camera choreography ----------
// 360° look-around: the camera rides an obstacle-aware ring around the room centre, always facing inward
const C = new THREE.Vector3(71, 105, 45);
const TH0 = Math.atan2(104, 205);
const orbit = { th: Q.has('th') ? (+Q.get('th')) * D2R : TH0, vel: 0 };
function blocked(x, z) { return (x < -16 && z < -46) || (x < -166 && z > -64 && z < 106) || (x > 246 && z > -84 && z < 24); }
function orbitPos(th, out = new THREE.Vector3()) {
  const dx = Math.sin(th), dz = Math.cos(th), m = 16; let d = 230;
  if (dx > 1e-4) d = Math.min(d, (292 - m - C.x) / dx); if (dx < -1e-4) d = Math.min(d, (-227 + m - C.x) / dx);
  if (dz > 1e-4) d = Math.min(d, (264 - m - C.z) / dz); if (dz < -1e-4) d = Math.min(d, (-176 + m - C.z) / dz);
  while (d > 40 && blocked(C.x + dx * d, C.z + dz * d)) d -= 3;
  return out.set(C.x + dx * d, C.y, C.z + dz * d);
}
const orbitEuler = (th, pitch = -3, yawOff = 0) => new THREE.Euler(pitch * D2R, th + yawOff * D2R, 0, 'YXZ'); // yaw first, then pitch: keeps vertical lines vertical at every turn
const BASE = { p: orbitPos(TH0), r: orbitEuler(TH0) };
const START = BASE.p.clone().add(new THREE.Vector3(0, 35, 12));
const ease = (p) => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
function aim(p, t) { const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...p), new THREE.Vector3(...t), new THREE.Vector3(0, 1, 0)); return new THREE.Euler().setFromRotationMatrix(m, 'XYZ'); }
let baseFov = 45;
function fitFov() { const a = innerWidth / innerHeight; baseFov = a < 1.3 ? Math.min(78, 2 * Math.atan(Math.tan(22.5 * D2R) * 1.3 / a) / D2R) : 45; camera.fov = baseFov; camera.aspect = a; camera.updateProjectionMatrix(); }
// zoom: narrows the lens and aims toward what you zoomed at (wheel, pinch, + and - keys)
const zoom = { amt: 0, target: 0, yaw: 0, pitch: 0 };
function zoomAt(cx, cy, delta) {
  if (!introDone || glide) return;
  if (delta > 0) { const ty = Math.tan(camera.fov * D2R / 2); const nx = cx / innerWidth * 2 - 1, ny = -(cy / innerHeight) * 2 + 1; zoom.yaw += -Math.atan(nx * ty * camera.aspect) * 0.45; zoom.pitch += Math.atan(ny * ty) * 0.45; }
  zoom.target = Math.max(0, Math.min(1, zoom.target + delta)); clampZoom(); outline.selectedObjects = []; hovered = null;
}
function clampZoom() { zoom.yaw = Math.max(-0.7, Math.min(0.7, zoom.yaw)); zoom.pitch = Math.max(-0.5, Math.min(0.5, zoom.pitch)); }
fitFov();

let mx = 0, my = 0, px = 0, py = 0;
let t0 = performance.now(), skipped = RM || !!STILL, introDone = false;
let glide = null, focused = null;
const camNow = { p: START.clone(), q: new THREE.Quaternion().setFromEuler(BASE.r) };
const prevCam = new THREE.Vector3(), camVel = new THREE.Vector3(), camAcc = new THREE.Vector3();

function glideTo(pos, quat, done, dur = 1400) { zoom.target = 0; glide = { s: performance.now(), d: dur, p0: camNow.p.clone(), q0: camNow.q.clone(), p1: pos.clone(), q1: quat.clone(), done }; }
// per-frame smoothing tuned at 60 fps, made frame-rate independent (same feel on 120 Hz screens)
const ease60 = (k, dt) => 1 - Math.pow(1 - k, Math.max(0, dt) * 60);
// Per-screen framing for close-ups: phones use mcam/mtgt, tablet-shaped screens (narrower than 16:10) tcam/ttgt, when a page has them.
const SHAPE = () => innerWidth < 700 ? 'm' : innerWidth / innerHeight < 1.6 ? 't' : '';
const camOf = (pg) => pg[SHAPE() + 'cam'] || pg.cam;
const tgtOf = (pg) => pg[SHAPE() + 'tgt'] || pg.tgt;
const qFromEuler = (e) => new THREE.Quaternion().setFromEuler(e);

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
const card = $('card'), tag2 = $('tag2'), hint = $('hint');
let tagTimer = 0;
function tag(text) { tag2.textContent = text; tag2.classList.add('on'); clearTimeout(tagTimer); tagTimer = setTimeout(() => tag2.classList.remove('on'), 1600); }
function showCard(html) {
  card.innerHTML = html; card.classList.add('on'); card.scrollTop = 0;
  card.querySelectorAll('[data-back]').forEach(b => b.onclick = backToLoft);
  card.querySelectorAll('[data-quick]').forEach(b => b.onclick = (e) => { e.preventDefault(); window.__openQuick && window.__openQuick(); });
  card.querySelectorAll('[data-put]').forEach(b => b.onclick = () => putBack(() => showCard(PAGES.Shelving.html)));
  card.querySelectorAll('[data-work]').forEach(b => b.onclick = () => showCard(PAGES.Shelving.html));
}
$('skip').onclick = () => { skipped = true; };
hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to turn around. Tap a glowing dot.' : 'Drag to turn around the room. Hover anything that glows.';
const doneUI = () => { $('me').classList.add('on'); hint.classList.add('on'); $('skip').classList.add('off'); $('turns').classList.add('on'); setTimeout(() => showGuide(), 900); };

// ---------- merge static meshes (draw calls) ----------
[misc.neon.group, misc.mezzLamp.group, desk.lamp.group, misc.research.drone, ...misc.pendants.map(p => p.pivot)].forEach(o => o.userData.owner = true);
Object.values(shelf.books).forEach(b => b.group.userData.book = b.data.name);
shelf.medals.forEach(m => m.pivot.userData.medal = m.name); shelf.trophy.userData.medal = 'Trophy';
const KEYROOTS = { 'Posters': [front.posters], 'Door': [front.door], 'Monitors': [desk.monitors.group, desk.keyboard], 'Shelving': [shelf.group], 'Research Zone': [misc.research.zone, misc.research.drone], 'ID Lanyard': [lanyard.group], 'Telescope': [misc.telescope] };
Object.entries(KEYROOTS).forEach(([k, l]) => l.forEach(o => o.userData.key = k));
const skip = new Set([lanyard.group, desk.cat.body, desk.figure.group, ...misc.research.rotors, ...Object.values(shelf.books).map(b => b.hinge), ...misc.pendants.map(p => p.fil)]);
const deduped = dedupeMaterials(scene);
const mergeInfo = mergeStatic(scene, skip); mergeInfo.deduped = deduped;
if (Q.has('debug')) console.log('merged', mergeInfo);

// ---------- interaction targets ----------
const KEY = {
  'Monitors': [desk.monitors.group, desk.keyboard],
  'Shelving': [shelf.group, ...Object.values(shelf.books).map(b => b.group), ...shelf.medals.map(m => m.pivot), shelf.trophy],
  'Research Zone': [misc.research.zone, misc.research.drone],
  'ID Lanyard': [lanyard.group],
  'Telescope': [misc.telescope],
  'Posters': [front.posters],
  'Door': [front.door]
};
const pickables = [];
Object.entries(KEY).forEach(([k, list]) => list.forEach(o => { o.userData.key = k; o.traverse(m => { if (m.isMesh || m.isInstancedMesh) pickables.push(m); }); }));
Object.entries(shelf.books).forEach(([n, b]) => b.group.userData.book = n);
shelf.medals.forEach(m => m.pivot.userData.medal = m.name);
shelf.trophy.userData.medal = 'Trophy';
const raycaster = new THREE.Raycaster(); const ndc = new THREE.Vector2();
// generous invisible hit volumes so the landing view never has dead gaps between parts
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const proxies = [
  ['Shelving', [-130, 70, -160], [190, 142, 26]], ['Monitors', [102, 58, -158], [86, 34, 14]], ['Research Zone', [272, 92, -20], [44, 120, 130]],
  ['ID Lanyard', [51, 50, -158], [9, 27, 7]], ['Telescope', [-72, 182, -102], [56, 72, 34]],
  ['Posters', [85, 150, 260], [360, 140, 8]], ['Door', [-140, 56, 260], [56, 114, 8]]
].map(([k, p, s]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), proxyMat); m.position.set(...p); m.userData.key = k; scene.add(m); return m; });
function pick(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  let hit = raycaster.intersectObjects(pickables, false)[0];
  if (!hit && !focused) hit = raycaster.intersectObjects(proxies, false)[0];
  if (!hit) return null;
  let o = hit.object, key = null, book = null, medal = null;
  while (o) { if (o.userData.book && !book) book = o.userData.book; if (o.userData.medal && !medal) medal = o.userData.medal; if (o.userData.key) { key = o.userData.key; break; } o = o.parent; }
  return key ? { key, book, medal, point: hit.point, object: hit.object } : null;
}
const outlineFor = (h) => {
  if (!h) return [];
  if (focused === 'Shelving') { if (h.book) return [shelf.books[h.book].group]; if (h.medal === 'Trophy') return [shelf.trophy]; if (h.medal) return [shelf.medals.find(m => m.name === h.medal).pivot]; return []; }
  if (focused) return [];
  return KEY[h.key];
};

// ---------- books ----------
const books = shelf.books; const BY = 111.5, BZ = -162.77;
// each book gets its own first-page material (identical blank materials were merged at load, so every book showed the last page)
// the inside page is never seen any more (the reader opens books), so it stays plain paper: no 6 MB canvas per book
Object.values(books).forEach(b => { b.first.material = b.first.material.clone(); b.first.material.color.set(0xf3ecdc); b.state = { p: b.home.clone(), r: new THREE.Euler(), open: 0 }; });
const tweens = new Map();
function tween(n, p, r, open, dur, done) { const b = books[n]; tweens.set(n, { s: performance.now(), d: dur, p0: b.state.p.clone(), r0: b.state.r.clone(), o0: b.state.open, p1: p, r1: r, o1: open, done }); }
let openBook = null, busy = false, hoverBook = null, hoverTimer = 0;
const home = (n) => books[n].home.clone();
// where an opened book is held: in front of the camera, sized to the screen, beside the card (left of it on wide
// screens, above it on tall ones). The open spread's centre is ~(5, 0, 7.5) in the book's own frame.
const BOOK_TILT = new THREE.Euler(-6 * D2R, -64 * D2R, 2 * D2R);
function bookFront() {
  camera.updateMatrixWorld(true);
  const th = Math.tan(camera.fov * D2R / 2), asp = camera.aspect, tall = asp < 1;
  const fracW = tall ? 0.86 : 0.5, fracH = tall ? 0.42 : 0.74;
  const D = 1.35 * Math.max(25 / (fracH * 2 * th), 33 / (fracW * 2 * th * asp));
  const visH = 2 * D * th, visW = visH * asp;
  const local = tall ? new THREE.Vector3(visW * 0.04, visH * 0.1, -D) : new THREE.Vector3(-visW * 0.15, -visH * 0.01, -D);
  const q = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(BOOK_TILT));
  const pos = camera.localToWorld(local).sub(new THREE.Vector3(5, 0, 7.5).applyQuaternion(q));
  return { pos, rot: new THREE.Euler().setFromQuaternion(q) };
}
// the book slides off the shelf, turns to face you closed, then the reader takes over: the cover opens and
// the pages turn with a real curl, straight to the book's live demo page
const reader = createReader({ scene, camera, renderer });
const bookBar = $('bookBar'), bookPage = $('bookPage'), bookRepo = $('bookRepo');
reader.onChange = (at) => { bookPage.textContent = at <= 1 ? 'Page 1 of 3' : 'Pages 2 and 3 of 3'; $('bookPrev').disabled = at <= 1; $('bookNext').disabled = at >= reader.pages; };
function pullOut(n) {
  if (busy) return;
  const go = () => {
    busy = true; openBook = n; card.classList.remove('on');
    const b = books[n]; const x0 = b.home.x;
    // the pages are drawn and uploaded while the book travels, so the open itself never stalls
    reader.load(b.data, BOOK_HTML[n].html, b.coverMat);
    const front = reader.shelfPoseFor(reader.readingPose());
    const a = document.createElement('div'); a.innerHTML = BOOK_HTML[n].html; const link = a.querySelector('a[href^="http"]');
    bookRepo.hidden = !link; if (link) bookRepo.href = link.getAttribute('href');
    tween(n, new THREE.Vector3(x0, BY + 3, BZ + 20), new THREE.Euler(), 0, 520, () => {
      tween(n, front.pos, front.rot, 0, 950, () => {
        // the reader's cover (the same material) takes the shelf copy's place in the same frame
        reader.open((ok) => { busy = false; if (!ok) bookBar.classList.remove('on'); }, () => { b.group.visible = false; });
        bookBar.classList.add('on');
      });
    });
  };
  if (openBook && openBook !== n) putBack(go); else if (!openBook) go();
}
function putBack(done) {
  const n = openBook; if (!n) { done && done(); return; }
  busy = true; card.classList.remove('on'); bookBar.classList.remove('on'); const b = books[n];
  const toShelf = () => tween(n, new THREE.Vector3(b.home.x, BY + 3, BZ + 20), new THREE.Euler(), 0, 760, () => tween(n, home(n), new THREE.Euler(), 0, 420, () => { busy = false; openBook = null; done && done(); }));
  if (!reader.active) { tween(n, b.state.p.clone(), b.state.r.clone(), 0, 300, toShelf); return; }
  reader.close((pose) => { b.state.p.copy(pose.pos); b.state.r.copy(pose.rot); b.group.position.copy(pose.pos); b.group.rotation.copy(pose.rot); b.hinge.rotation.y = 0; b.state.open = 0; b.group.visible = true; reader.hide(); toShelf(); });
}
$('bookPrev').onclick = () => reader.go(-1);
$('bookNext').onclick = () => reader.go(1);
$('bookBack').onclick = () => { if (!busy) putBack(() => showCard(PAGES.Shelving.html)); };
function hoverLift(n) {
  if (openBook === n || busy) return;
  if (hoverBook && hoverBook !== n && hoverBook !== openBook) tween(hoverBook, home(hoverBook), new THREE.Euler(), 0, 220);
  hoverBook = n; tween(n, new THREE.Vector3(books[n].home.x, BY + 3.5, BZ + 2), new THREE.Euler(0, 0, 0), 0, 220);
}
function hoverDrop() { if (hoverBook && hoverBook !== openBook && !busy) tween(hoverBook, home(hoverBook), new THREE.Euler(), 0, 260); hoverBook = null; }

// ---------- pages ----------
function openPage(key) {
  const pg = PAGES[key]; if (!pg || focused || glide || !introDone) return;
  focused = key; tag2.classList.remove('on'); $('guide').classList.remove('on'); hint.classList.remove('on'); outline.selectedObjects = [];
  if (key === 'ID Lanyard') lanyard.impulse(new THREE.Vector3(0, 0, 60));
  if (key === 'Monitors') { termFocus(); document.body.classList.add('term'); } // focus inside the tap, so phones and iPads open their keyboard
  glideTo(new THREE.Vector3(...camOf(pg)), qFromEuler(aim(camOf(pg), tgtOf(pg))), () => key === 'Monitors' ? enterTerminal() : showCard(pg.html));
}
function backToLoft() {
  if (focused === 'Monitors') leaveTerminal();
  const leave = () => { card.classList.remove('on'); glideTo(orbitPos(orbit.th), qFromEuler(orbitEuler(orbit.th)), () => { focused = null; }); };
  if (openBook) putBack(leave); else leave();
}
addEventListener('keydown', (e) => { if (e.target === termIn && e.key !== 'Escape') return; if (reader.active && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { reader.go(e.key === 'ArrowRight' ? 1 : -1); return; } if (introDone && (e.key === '+' || e.key === '=' || e.key === '-')) { zoomAt(innerWidth / 2, innerHeight / 2, e.key === '-' ? -0.2 : 0.2); return; } if (e.key === 'Escape' && zoom.target > 0.03) { zoom.target = 0; return; } if (!focused && introDone && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { orbit.vel = Math.max(-0.9, Math.min(0.9, orbit.vel + (e.key === 'ArrowLeft' ? 1 : -1) * 0.6)); markTurned(); return; } if (e.key !== 'Escape' || !focused || glide || busy) return; if (openBook) putBack(() => showCard(PAGES.Shelving.html)); else backToLoft(); });

// ---------- VT-3 terminal on the main monitor ----------
const term = desk.monitors.term, termIn = $('termIn'), termBar = $('termBar'), termChips = $('termChips'), termHint = $('termHint');
const TOUCH = matchMedia('(pointer: coarse)').matches;
termHint.textContent = TOUCH ? 'Tap the screen to type your question.' : 'Type your question on the screen and press Enter.';
function termFocus() { try { termIn.focus({ preventScroll: true }); } catch (e) { termIn.focus(); } }
function chips(items) {
  termChips.innerHTML = '';
  items.forEach(it => {
    const el = document.createElement(it.url ? 'a' : 'button');
    el.textContent = it.label;
    if (it.url) {
      const u = new URL(it.url, location.href);
      if (u.origin === location.origin && u.pathname === '/quick') { el.href = '/quick'; el.onclick = (e) => { e.preventDefault(); window.__openQuick && window.__openQuick(); }; }
      else { el.href = u.href; el.target = '_blank'; el.rel = 'noopener'; }
    } else { el.type = 'button'; el.onclick = () => { termFocus(); term.submit(it.ask); }; }
    termChips.appendChild(el);
  });
}
const suggest = () => chips(SUGGESTIONS.map(s => ({ label: s, ask: s })));
term.hooks.onLinks = (links) => { if (links.length) {
    // every on-file source lives in the quick view: one button for those, plus any outside links (code on GitHub)
    const own = links.filter(l => new URL(l.url, location.href).pathname === '/quick'), out = links.filter(l => !own.includes(l));
    chips([...(own.length ? [{ label: 'Open in the quick view', url: '/quick' }] : []), ...out.slice(0, 3)]); termHint.textContent = 'Sources:'; } else { termChips.innerHTML = ''; termHint.textContent = TOUCH ? 'Tap the screen to type your question.' : 'Type your question and press Enter.'; } };
term.hooks.onCommand = (cmd) => {
  if (cmd === 'cv') $('cvBtn').click();
  else if (cmd === 'quick') window.__openQuick && window.__openQuick();
  else if (cmd === 'exit') setTimeout(backToLoft, 400);
};
function enterTerminal() { term.setColumn(SHAPE() === 'm' ? 0.44 : SHAPE() === 't' ? 0.88 : 1); term.setActive(true); termBar.classList.add('on'); document.body.classList.add('term'); suggest(); if (!TOUCH) termFocus(); }
function leaveTerminal() { term.setActive(false); termBar.classList.remove('on'); document.body.classList.remove('term'); termIn.value = ''; term.setInput(''); termIn.blur(); keyboardShift(); }
const syncInput = () => term.setInput(termIn.value, termIn.selectionStart ?? termIn.value.length);
termIn.addEventListener('input', syncInput);
document.addEventListener('selectionchange', () => { if (document.activeElement === termIn) syncInput(); });
termIn.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); if (term.busy) return; const q = termIn.value; termIn.value = ''; term.setInput(''); term.submit(q); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { const v = term.recall(e.key === 'ArrowUp' ? -1 : 1); if (v !== null) { e.preventDefault(); termIn.value = v; termIn.setSelectionRange(v.length, v.length); syncInput(); } }
});
termIn.addEventListener('blur', () => { if (focused === 'Monitors' && !TOUCH) setTimeout(() => { if (focused === 'Monitors' && !$('qv').classList.contains('on') && document.activeElement === document.body) termFocus(); }, 0); });
$('termBack').onclick = () => { if (focused === 'Monitors' && !glide) backToLoft(); };
// on-screen keyboards: frame the monitor in the part of the screen the keyboard leaves visible
const vv = window.visualViewport;
function keyboardShift() {
  const hidden = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
  const k = focused === 'Monitors' && document.activeElement === termIn && hidden > 80 ? hidden : 0;
  if (k) camera.setViewOffset(innerWidth, innerHeight, 0, k * 0.5, innerWidth, innerHeight); else camera.clearViewOffset();
  termBar.style.transform = k ? `translate(-50%, ${-k}px)` : '';
}
if (vv) { vv.addEventListener('resize', keyboardShift); vv.addEventListener('scroll', keyboardShift); }
termIn.addEventListener('focus', () => setTimeout(keyboardShift, 60)); termIn.addEventListener('blur', () => setTimeout(keyboardShift, 60));

// ---------- pointer ----------
let readerPtr = false, hovered = null, downAt = null, dragging = false, turning = false, turnHold = 0, lastTurnX = 0, lastTurnT = 0, lastTurnY = 0;
const ptrs = new Map(); let pinch = null;
const pdist = () => { const a = [...ptrs.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) { zoom.target = Math.max(0, Math.min(1, pinch.z0 + Math.log(pdist() / pinch.d0) * 0.9)); return; }
  if (dragging) { dragTo(e.clientX, e.clientY); return; }
  if (readerPtr) { reader.move(e.clientX); return; }
  const zoomed = zoom.target > 0.03;
  if (downAt && introDone && !glide && (!focused || zoomed) && (turning || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 7)) {
    if (!turning) { turning = true; lastTurnX = e.clientX; lastTurnY = e.clientY; lastTurnT = performance.now(); outline.selectedObjects = []; hovered = null; markTurned(); }
    const now = performance.now(), dx = e.clientX - lastTurnX, dy = e.clientY - lastTurnY;
    if (zoomed) { const k2 = 0.0022 * camera.fov / 45; zoom.yaw += dx * k2; zoom.pitch += dy * k2; clampZoom(); }
    else { const k = (e.pointerType === 'touch' ? 0.0034 : 0.0022); orbit.th += dx * k; orbit.vel = Math.max(-1.1, Math.min(1.1, dx * k / Math.max(0.012, (now - lastTurnT) / 1000))); }
    lastTurnX = e.clientX; lastTurnY = e.clientY; lastTurnT = now; canvas.style.cursor = 'grabbing'; return;
  }
  if (!introDone || glide || e.pointerType === 'touch') return;
  const h = pick(e.clientX, e.clientY);
  const sig = h ? (focused === 'Shelving' ? (h.book || h.medal || '') : (focused ? '' : h.key)) : '';
  if (Q.has('debug')) console.log('hover', sig, hovered && hovered.sig, h && h.key);
  if (sig !== (hovered?.sig || '')) {
    hovered = h ? { ...h, sig } : null; outline.selectedObjects = outlineFor(h).filter(Boolean);
    canvas.style.cursor = sig ? 'pointer' : (focused === 'ID Lanyard' && h?.key === 'ID Lanyard' ? 'grab' : 'default');
    if (focused === 'Shelving') { if (h?.book) { hoverLift(h.book); if (openBook !== h.book) tag(BOOK_HTML[h.book].label + ' · click to pull out'); } else hoverDrop(); if (h?.medal) { tag(MEDAL_HTML[h.medal].label + ' · click to see the win'); kickMedal(h.medal, 0.6); } }
    else if (!focused && h) { tag(PAGES[h.key].label + ' · click to open'); if (h.key === 'ID Lanyard') lanyard.impulse(new THREE.Vector3(T.rr(-30, 30), 0, 25)); }
  }
});
canvas.addEventListener('pointerdown', (e) => {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const a = [...ptrs.values()]; pinch = { d0: pdist(), z0: zoom.target }; turning = false; downAt = null; dragging = false; lanyard.grab = null; if (zoom.target < 0.03) zoomAt((a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2, 0.001); return; }
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (focused === 'Shelving' && reader.active && !busy && reader.down(e.clientX, e.clientY)) { readerPtr = true; downAt = null; canvas.setPointerCapture(e.pointerId); return; }
  if (focused === 'ID Lanyard' && !glide) { const h = pick(e.clientX, e.clientY); if (h && h.key === 'ID Lanyard') { dragging = true; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; dragTo(e.clientX, e.clientY); } }
});
const lift = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
addEventListener('pointercancel', (e) => { lift(e); turning = false; downAt = null; if (readerPtr) { readerPtr = false; reader.up(NaN); } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.max(-0.25, Math.min(0.25, -e.deltaY * 0.0012))); }, { passive: false });
addEventListener('pointerup', (e) => {
  const wasPinch = !!pinch; lift(e); if (wasPinch || ptrs.size) { downAt = null; turning = false; return; }
  if (dragging) { dragging = false; lanyard.grab = null; canvas.style.cursor = 'grab'; return; }
  if (readerPtr) { readerPtr = false; reader.up(e.clientX); return; }
  if (turning) { turning = false; downAt = null; canvas.style.cursor = 'default'; if (performance.now() - lastTurnT > 80 || zoom.target > 0.03) orbit.vel = 0; return; }
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 8) { downAt = null; return; }
  downAt = null; if (!introDone || glide || e.target !== canvas) return;
  if (focused === 'Monitors') { termFocus(); return; }
  const h = pick(e.clientX, e.clientY); if (Q.has('debug')) console.log('click', h && h.key, h && h.book, h && h.medal, focused); if (!h) return;
  if (focused === 'Shelving') {
    if (h.book) { if (openBook === h.book) putBack(() => showCard(PAGES.Shelving.html)); else pullOut(h.book); }
    else if (h.medal) { kickMedal(h.medal, 2.2); putBack(() => showCard(MEDAL_HTML[h.medal].html)); }
    return;
  }
  if (focused === 'ID Lanyard' && h.key === 'ID Lanyard') { lanyard.impulse(new THREE.Vector3(T.rr(-40, 40), 30, 80)); return; }
  if (focused) return;
  openPage(h.key);
});
const dragPlane = new THREE.Plane(); const dragHit = new THREE.Vector3();
function dragTo(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  const c = lanyard.P[lanyard.iB].p; dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), c);
  if (raycaster.ray.intersectPlane(dragPlane, dragHit)) lanyard.grab = { i: lanyard.iB, target: dragHit.clone() };
}

// medals: damped pendulums (x = toward camera, z = sideways)
function kickMedal(name, s) { const m = shelf.medals.find(m => m.name === name); if (m) { m.vel.x += T.rr(-1, 1) * s; m.vel.y += T.rr(0.4, 1) * s; } }

// ---------- phone / iPad: gyro, a short guide, and hotspots (there's no hover on touch) ----------
const coarse = matchMedia('(pointer: coarse)').matches;
const clampU = (v) => Math.max(-1, Math.min(1, v));
const gravityTilt = new THREE.Vector3();
// Turning the phone turns the view (integrated rotation rate), tilting it looks up and down,
// and the hanging things feel the tilt. iOS asks for permission from a tap; Android starts at once.
let gyroOn = false, gyroYaw = 0, gyroPitch = 0, lastMotion = 0, b0 = null;
function onMotion(ev) {
  const r = ev.rotationRate; if (!r || r.alpha == null && r.beta == null && r.gamma == null) return;
  const now = performance.now(); const dt = lastMotion ? Math.min(0.1, (now - lastMotion) / 1000) : 0; lastMotion = now; if (!dt) return;
  const ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
  const a = ((ang % 360) + 360) % 360; const rb = r.beta || 0, rg = r.gamma || 0;
  let yaw = a === 90 ? rb : a === 270 ? -rb : a === 180 ? -rg : rg; let pitch = a === 90 ? -rg : a === 270 ? rg : a === 180 ? -rb : rb;
  if (Math.abs(yaw) < 1.5) yaw = 0; if (Math.abs(pitch) < 1.5) pitch = 0;
  if (!focused && !glide && introDone && zoom.target < 0.03) { gyroYaw += yaw * D2R * dt; gyroPitch = Math.max(-0.42, Math.min(0.42, gyroPitch + pitch * D2R * dt)); }
  else if (zoom.target >= 0.03) { zoom.yaw += yaw * D2R * dt; zoom.pitch += pitch * D2R * dt; clampZoom(); }
  else { mx = clampU(mx + yaw * dt / 25); my = clampU(my - pitch * dt / 25); }
}
let lastAlpha = null, lastBeta = null;
function onOrient(ev) {
  if (ev.gamma == null || ev.beta == null) return; if (b0 === null) b0 = ev.beta; gravityTilt.set(clampU(ev.gamma / 45), 0, clampU((ev.beta - b0) / 45));
  // fallback for devices that report orientation but no rotation rate: use the change in heading and tilt
  if (lastMotion && performance.now() - lastMotion < 1000) { lastAlpha = ev.alpha; lastBeta = ev.beta; return; }
  if (ev.alpha != null && lastAlpha != null && !focused && !glide && introDone && zoom.target < 0.03) { let d = ev.alpha - lastAlpha; if (d > 180) d -= 360; if (d < -180) d += 360; if (Math.abs(d) > 0.15) gyroYaw += d * D2R; const db = ev.beta - lastBeta; if (Math.abs(db) > 0.15) gyroPitch = Math.max(-0.42, Math.min(0.42, gyroPitch + db * D2R)); }
  lastAlpha = ev.alpha; lastBeta = ev.beta;
}
async function enableTilt() {
  if (gyroOn) return true;
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') { const r = await DeviceMotionEvent.requestPermission(); if (r !== 'granted') return false; }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { try { await DeviceOrientationEvent.requestPermission(); } catch (e) {} }
    addEventListener('devicemotion', onMotion); addEventListener('deviceorientation', onOrient); gyroOn = true;
    return true;
  } catch (err) { return false; }
}
const needsTiltTap = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
const guide = $('guide');
if (coarse) {
  $('guideText').textContent = 'Tap a glowing dot to open that part of the room. Drag or turn your phone to look around, and pinch to zoom in.';
  const tiltDone = (ok) => { ['tilt', 'tilt2'].forEach(id => { const b = $(id); b.textContent = ok ? 'Tilt on' : 'Tilt unavailable'; b.disabled = true; }); };
  const askTilt = async () => tiltDone(await enableTilt());
  $('tilt').onclick = askTilt; $('tilt2').onclick = askTilt; $('tilt2').style.display = '';
  // try straight away (Android grants silently); otherwise the first touch on the room asks (iOS needs a tap)
  enableTilt().then(ok => { if (ok) tiltDone(true); else canvas.addEventListener('pointerdown', () => askTilt(), { once: true }); });
} else { $('tilt').style.display = 'none'; $('guideText').textContent = 'Hover anything that glows and click to open it. Drag or use the arrow keys to turn around, and scroll to zoom in.'; }
$('gotit').onclick = () => { guide.classList.remove('on'); try { localStorage.setItem('loft-guide', '1'); } catch (e) {} };
let guideShown = false; const showGuide = () => { if (guideShown || STILL) return; guideShown = true; let seen = false; try { seen = localStorage.getItem('loft-guide') === '1'; } catch (e) {} if (!seen || coarse) guide.classList.add('on'); };
function markTurned() { $('turnhint').classList.add('off'); }
// on-screen turn buttons (hold to turn)
[['turnL', 1], ['turnR', -1]].forEach(([id, d]) => { const b = $(id); const on = (e) => { e.preventDefault(); turnHold = d; markTurned(); }; const off = () => { turnHold = 0; }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); });
// hotspots: a pulsing dot + label pinned to each object
const ANCHORS = { 'Monitors': [99, 64, -158], 'Shelving': [-130, 104, -152], 'Research Zone': [270, 96, -24], 'ID Lanyard': [51, 45, -157.8], 'Telescope': [-62, 208, -106], 'Posters': [85, 200, 262], 'Door': [-140, 96, 262] };
const hotWrap = $('hots'); const hots = Object.entries(ANCHORS).map(([key, p]) => {
  const el = document.createElement('button'); el.className = 'hot'; el.type = 'button'; el.setAttribute('aria-label', 'Open ' + PAGES[key].label);
  el.innerHTML = '<i></i><span>' + PAGES[key].label + '</span>'; el.onclick = (e) => { e.stopPropagation(); openPage(key); }; hotWrap.appendChild(el);
  return { key, el, v: new THREE.Vector3(...p) };
});
const SHOW_HOTS = coarse || Q.has('hots');
const fwd = new THREE.Vector3(), rel = new THREE.Vector3(), pv = new THREE.Vector3();
function updateHots() {
  const on = SHOW_HOTS && introDone && !focused && !glide;
  hotWrap.classList.toggle('on', on); if (!on) return;
  camera.getWorldDirection(fwd);
  for (const h of hots) {
    rel.copy(h.v).sub(camera.position); const facing = rel.dot(fwd) / rel.length();
    pv.copy(h.v).project(camera); const vis = facing > 0.35 && Math.abs(pv.x) < 0.95 && Math.abs(pv.y) < 0.92;
    h.el.style.opacity = vis ? 1 : 0; h.el.style.pointerEvents = vis ? 'auto' : 'none';
    if (vis) h.el.style.transform = `translate(${(pv.x + 1) / 2 * innerWidth}px, ${(1 - pv.y) / 2 * innerHeight}px)`;
  }
}

// ---------- resize ----------
addEventListener('resize', () => { fitFov(); setTimeout(() => reader.reframe(), 0); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); outline.setSize(innerWidth, innerHeight); finish.uniforms.uRes.value.set(innerWidth, innerHeight); });

// ---------- loop ----------
let last = performance.now(), frame = 0;
const tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion();
function tick(now) {
  if (window.__loftPaused) { requestAnimationFrame(tick); return; } // the quick view is open over the loft: stop drawing
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  let t = (now - t0) / 1000;
  if (skipped && !introDone) { t0 = now - 6000; t = 6; }
  if (!introDone) {
    for (const s of seq) { const d = t - s.t; const on = d >= 0.55 || (d >= 0 && (!s.flick || Math.sin(d * 55) > 0.15)); const lvl = d < 0 ? 0 : on ? (d >= 0.55 ? 1 : 0.85) : 0.05; s.list.forEach(e => setLevel(e, lvl)); }
    if (t > 3.9) doneUI(); if (t > 4.6) introDone = true;
  }
  // camera
  const e = ease(clamp01(t / 4.4)); px += (mx - px) * ease60(0.05, dt); py += (my - py) * ease60(0.05, dt); const k = introDone ? 1 : e;
  if (glide) {
    const q = clamp01((now - glide.s) / glide.d), k2 = ease(q);
    camNow.p.lerpVectors(glide.p0, glide.p1, k2); camNow.q.slerpQuaternions(glide.q0, glide.q1, k2);
    if (q >= 1) { const d = glide.done; glide = null; d && d(); }
  } else if (!focused && !introDone) {
    camNow.p.set(START.x + (BASE.p.x - START.x) * e + px * 14 * k, START.y + (BASE.p.y - START.y) * e - py * 6 * k, START.z + (BASE.p.z - START.z) * e);
    tmpE.set(BASE.r.x - py * 2.5 * k * D2R, BASE.r.y - px * 4 * k * D2R, 0, 'YXZ'); camNow.q.setFromEuler(tmpE);
  } else if (!focused) {
    if (!turning) { orbit.th += orbit.vel * dt; orbit.vel *= Math.pow(0.15, dt); if (Math.abs(orbit.vel) < 0.002) orbit.vel = 0; }
    if (turnHold) orbit.th += turnHold * 0.5 * dt;
    if (gyroYaw) { orbit.th += gyroYaw; gyroYaw = 0; }
    const tp = orbitPos(orbit.th); const right = new THREE.Vector3(Math.cos(orbit.th), 0, -Math.sin(orbit.th));
    tp.addScaledVector(right, px * 14).add(new THREE.Vector3(0, -py * 6, 0));
    camNow.p.lerp(tp, STILL ? 1 : ease60(0.09, dt));
    camNow.q.setFromEuler(orbitEuler(orbit.th, -3 - py * 2.5 + gyroPitch / D2R, -px * 4));
  } else {
    // focused: a gentle breathing parallax so close-ups aren't frozen
    const pg = PAGES[focused]; const base = new THREE.Vector3(...camOf(pg)); const bq = qFromEuler(aim(camOf(pg), tgtOf(pg)));
    camNow.p.lerp(base.clone().add(new THREE.Vector3(px * 2.5, -py * 1.5, 0)), ease60(0.08, dt));
    tmpQ.setFromEuler(new THREE.Euler(-py * 0.8 * D2R, -px * 1.2 * D2R, 0)); camNow.q.slerp(bq.clone().multiply(tmpQ), ease60(0.08, dt));
  }
  if (STILL && Q.has('cam')) { const c = Q.get('cam').split(',').map(Number), g = Q.get('tgt').split(',').map(Number); camNow.p.set(...c); camNow.q.copy(qFromEuler(aim(c, g))); }
  else if (STILL && STILL !== 'landing' && PAGES[STILL]) { const pg = PAGES[STILL]; camNow.p.set(...camOf(pg)); camNow.q.copy(qFromEuler(aim(camOf(pg), tgtOf(pg)))); }
  camera.position.copy(camNow.p); camera.quaternion.copy(camNow.q);
  zoom.amt += (zoom.target - zoom.amt) * Math.min(1, dt * 6);
  if (zoom.target < 0.01) { const f = 1 - Math.min(1, dt * 4); zoom.yaw *= f; zoom.pitch *= f; }
  if (zoom.amt > 0.0005 || Math.abs(zoom.yaw) > 1e-4) { const w = Math.min(1, zoom.amt * 3 + 0.0001); tmpQ.setFromEuler(new THREE.Euler(zoom.pitch * w, zoom.yaw * w, 0, 'YXZ')); camera.quaternion.multiply(tmpQ); }
  const fz = baseFov * (1 - 0.72 * zoom.amt); if (Math.abs(camera.fov - fz) > 0.01) { camera.fov = fz; camera.updateProjectionMatrix(); }
  // camera acceleration -> pseudo-force on hanging things
  const v = camera.position.clone().sub(prevCam).divideScalar(Math.max(dt, 1e-3)); camAcc.copy(v).sub(camVel).divideScalar(Math.max(dt, 1e-3)); camVel.copy(v); prevCam.copy(camera.position);
  const wind = STILL ? new THREE.Vector3() : camAcc.clone().multiplyScalar(-0.02).clampLength(0, 60);

  // physics
  lanyard.wind.add(wind.clone().multiplyScalar(0.5)).add(new THREE.Vector3(Math.sin(t * 0.7) * 6, 0, Math.sin(t * 0.43) * 5));
  lanyard.gravity.set(gravityTilt.x * 160, -490, gravityTilt.z * 160);
  lanyard.step(dt);
  for (const m of shelf.medals) { const acc = new THREE.Vector2(-m.ang.x * 38 - m.vel.x * 2.4 + wind.x * 0.004 + gravityTilt.x * 2, -m.ang.y * 38 - m.vel.y * 2.4 - wind.z * 0.004); m.vel.addScaledVector(acc, dt); m.ang.addScaledVector(m.vel, dt); m.ang.y = Math.max(m.ang.y, -0.05); m.pivot.rotation.set(m.ang.y, 0, m.ang.x); }
  for (const p of misc.pendants) { const g = 490 / p.len; const acc = new THREE.Vector2(-p.ang.x * g - p.vel.x * 0.5 + Math.sin(t * 0.3 + p.len) * 0.0015 + wind.x * 0.00004, -p.ang.y * g - p.vel.y * 0.5 + Math.cos(t * 0.27 + p.len) * 0.0015); p.vel.addScaledVector(acc, dt); p.ang.addScaledVector(p.vel, dt); p.pivot.rotation.set(p.ang.y, 0, p.ang.x); }
  reader.update(t);
  // book tweens
  tweens.forEach((tw, n) => { const b = books[n]; const q = clamp01((now - tw.s) / tw.d), kk = ease(q); b.state.p.lerpVectors(tw.p0, tw.p1, kk); b.state.r.set(tw.r0.x + (tw.r1.x - tw.r0.x) * kk, tw.r0.y + (tw.r1.y - tw.r0.y) * kk, tw.r0.z + (tw.r1.z - tw.r0.z) * kk); b.state.open = tw.o0 + (tw.o1 - tw.o0) * kk; b.group.position.copy(b.state.p); b.group.rotation.copy(b.state.r); b.hinge.rotation.y = -b.state.open * 150 * D2R; if (q >= 1) { tweens.delete(n); tw.done && tw.done(); } });

  // idle life
  if (t > 3.5) {
    const D = misc.research.drone; D.position.set(266, 78.68 + Math.sin(t * 1.6) * 3, -20); D.rotation.set(Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.4) * 0.26, Math.cos(t * 1.1) * 0.03);
    misc.research.rotors.forEach((r, i) => r.rotation.y += (i % 2 ? 1 : -1) * 1.1);
    desk.figure.update(t, dt);
    desk.cat.body.scale.set(1 + Math.sin(t * 1.6) * 0.012, 1 + Math.sin(t * 1.6) * 0.03, 1 + Math.sin(t * 1.6) * 0.012);
  }
  if (introDone) {
    const leds = desk.rack.leds; if (now % 250 < 20) { const c = new THREE.Color(); for (let i = 0; i < 6; i++) { const j = (Math.random() * leds.count) | 0; leds.getColorAt(j, c); c.multiplyScalar(Math.random() > 0.3 ? 1.6 : 0.3); c.r = Math.min(c.r, 1); c.g = Math.min(c.g, 1); c.b = Math.min(c.b, 1); if (c.r + c.g + c.b < 0.15) c.setHex([0x3cff7a, 0xffb03c, 0x58a6ff][j % 3]); leds.setColorAt(j, c); } leds.instanceColor.needsUpdate = true; }
    desk.monitors.term.draw(t);
  }
  updateHots();
  if (envAnim) { const q = clamp01((now - envAnim.s) / envAnim.dur); envHour = envAnim.h0 + envAnim.d * ease(q); applyEnv(computeEnv(envHour)); if (q >= 1) envAnim = null; }
  else if (preview < 0 && fixedHour === null && now - lastClock > 30000) { lastClock = now; envHour = localHour(); applyEnv(computeEnv(envHour)); updateClock(); }
  $('turns').classList.toggle('hide', !!focused || !!glide);
  document.body.classList.toggle('focus', !!focused); // header steps back while a section is open
  shaftMat.uniforms.uTime.value = t; dust.uniforms.uTime.value = t; finish.uniforms.uTime.value = t;
  // spread shadow work: the moon's map and the desk lamp's map refresh on different frames, so no frame
  // carries both (that pairing every third frame was a regular hitch on laptop graphics)
  { const f = frame++ % 4; if (f === 0) moon.shadow.needsUpdate = true; else if (f === 2) desk.lamp.light.shadow.needsUpdate = true; }
  quality(now, dt);
  composer.render(dt);
  requestAnimationFrame(tick);
}
if (STILL) { $('me').classList.add('on'); }
requestAnimationFrame(tick);
window.__loft = { scene, camera, renderer, PAGES, books, reader, lanyard, pick, outline, get introDone() { return introDone; }, openPage: (k) => { introDone = true; openPage(k); }, pullOut: (n) => pullOut(n), get focused() { return focused; } };
