// Standalone viewer for the desk figure's hands (same code as the loft).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildFigure } from '../src/figure.js';
import { buildKeyboard } from '../src/keyboard.js';

const LOW = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15161a);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.5, 2000);

// lights: warm key from the desk lamp side, cool fill from the monitors, rim from behind
const key = new THREE.DirectionalLight(0xffe2c4, 2.4); key.position.set(40, 90, -150); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 300 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
key.target.position.set(85, 38, -130); scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0x9fb4ff, 0.9); fill.position.set(110, 70, -200); scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.6); rim.position.set(85, 80, -60); scene.add(rim);
scene.add(new THREE.HemisphereLight(0x8890a0, 0x2a2420, 0.5));

// desk top and keyboard, matched to the loft
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const desk = new THREE.Mesh(new RoundedBoxGeometry(130, 2.5, 36, 3, 0.6), std(0x6b4630, { roughness: 0.45 })); desk.position.set(95, 36.25, -148); desk.receiveShadow = true; scene.add(desk);
const mat = new THREE.Mesh(new RoundedBoxGeometry(46, 0.3, 22, 2, 0.12), std(0x1b1c1f, { roughness: 0.95 })); mat.position.set(88, 37.65, -140); mat.receiveShadow = true; scene.add(mat);
const board = buildKeyboard(scene, { caseMat: std(0x2a2c30, { metalness: 0.6, roughness: 0.38 }), keyMat: std(0xffffff, { roughness: 0.55 }) });

// the figure itself
const __t0 = performance.now(); const fig = buildFigure(scene, {}, LOW, board); fig.ready.then(() => { console.log("figure ready ms", Math.round(performance.now() - __t0)); document.body.classList.add("ready"); });


const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 8; controls.maxDistance = 140;
const VIEWS = {
  hands: { p: [85, 52, -166], t: [85, 41, -136] },
  above: { p: [85, 62, -128], t: [85, 39, -137] },
  side: { p: [52, 46, -134], t: [85, 41, -134] },
  full: { p: [40, 72, -205], t: [85, 45, -118] },
  face: { p: [72, 64, -150], t: [85, 61, -118] }
};
let fly = null;
function go(name, instant) { const v0 = VIEWS[name]; const k = camera.aspect < 1 ? Math.min(2.2, 1.1 / camera.aspect) : 1; const tv = new THREE.Vector3(...v0.t); const v = { t: v0.t, p: new THREE.Vector3(...v0.p).sub(tv).multiplyScalar(k).add(tv).toArray() }; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name)); if (instant) { camera.position.set(...v.p); controls.target.set(...v.t); return; } fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v.p), t1: new THREE.Vector3(...v.t), k: 0 }; }
go('hands', true);
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));

let speed = 1, playing = true;
const speedBtn = document.getElementById('speed'), playBtn = document.getElementById('play');
speedBtn.addEventListener('click', () => { speed = speed === 1 ? 0.25 : 1; speedBtn.textContent = speed === 1 ? 'Slow motion' : 'Normal speed'; speedBtn.setAttribute('aria-pressed', speed !== 1); });
playBtn.addEventListener('click', () => { playing = !playing; playBtn.textContent = playing ? 'Pause' : 'Play'; });

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
let t = 0, last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing) { t += dt * speed; fig.update(t, dt * speed); }
  if (fly) { fly.k = Math.min(1, fly.k + dt / 0.9); const e = fly.k < 0.5 ? 2 * fly.k * fly.k : 1 - Math.pow(-2 * fly.k + 2, 2) / 2; camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.k >= 1) fly = null; }
  controls.update(); renderer.render(scene, camera);
});
window.__view = { camera, controls, fig, scene, go: (p, t) => { fly = null; camera.position.set(...p); controls.target.set(...t); } };

