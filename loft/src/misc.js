// Mezzanine props, neon, pendants, research workbench, drone, pinboard, plant, boxes.
import * as THREE from 'three';
import { std, phys, emis, mesh, box, rbox, cyl, sph, lathe, tube, group, rod, extrude, instBoxes, D2R } from './util.js';
import * as T from './tex.js';

export function buildMisc(scene, M) {
  const out = {};
  out.telescope = buildTelescope(scene, M);
  out.beanbag = buildBeanbag(scene, M);
  out.mezzLamp = buildMezzLamp(scene, M);
  buildCrate(scene, M);
  out.neon = buildNeon(scene, M);
  out.pendants = buildPendants(scene, M);
  out.research = buildResearch(scene, M);
  out.plant = buildPlant(scene, M);
  buildBoxes(scene, M);
  return out;
}

// ---------- refractor telescope on a tripod, aimed out of the window ----------
function buildTelescope(scene, M) {
  const G = group('Telescope', scene);
  const white = phys(0xeeeeea, { roughness: 0.3, clearcoat: 0.6 });
  const black = std(0x121214, { roughness: 0.45, metalness: 0.4 });
  const rot = [-57, 0, -69];
  const part = (geo, mat, p) => mesh(geo, mat, { p, r: rot, parent: G });
  part(new THREE.CylinderGeometry(3.5, 3.5, 40, 40), white, [-70, 203, -104]);
  part(new THREE.CylinderGeometry(4.3, 4.1, 10, 40, 1, true), black, [-46.7, 208, -111.6]).material = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6, side: THREE.DoubleSide });
  // objective lens: dark glass with a hint of coating colour
  const lensPos = new THREE.Vector3(-46.7, 208, -111.6);
  const ax = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...rot.map(a => a * D2R)));
  part(new THREE.CylinderGeometry(3.4, 3.4, 0.4, 40), new THREE.MeshPhysicalMaterial({ color: 0x0a1020, roughness: 0.02, metalness: 0.3, iridescence: 0.8, iridescenceIOR: 1.4 }), lensPos.clone().addScaledVector(ax, -1).toArray());
  // tube rings + cradle
  [-6, 6].forEach(t => part(new THREE.TorusGeometry(3.7, 0.55, 10, 40), black, new THREE.Vector3(-70, 203, -104).addScaledVector(ax, t).toArray()).rotateX(Math.PI / 2));
  part(new THREE.CylinderGeometry(2.0, 2.4, 5, 24), black, [-91.4, 198.4, -97]);
  // diagonal + eyepiece
  part(new THREE.CylinderGeometry(1.1, 1.1, 3.5, 20), black, [-93.4, 198.0, -96.4]);
  const ep = sph(1.3, black, { p: [-95.2, 196.6, -96.1], parent: G }); ep.scale.set(1, 1.3, 1);
  // finder scope
  part(new THREE.CylinderGeometry(0.8, 0.8, 12, 20), white, [-69, 207.8, -104.3]);
  part(new THREE.CylinderGeometry(1.0, 0.8, 2.4, 20), black, new THREE.Vector3(-69, 207.8, -104.3).addScaledVector(ax, 6).toArray());
  // alt-az mount head
  rbox(5, 4, 5, 0.6, black, { p: [-73.5, 198.5, -100.5], parent: G }); rod([-73.5, 200, -100.5], [-71, 202, -102.5], 0.6, black, G);
  const knob = cyl(1.4, 1.4, 0.8, black, { p: [-73.5, 198.5, -97.6], r: [90, 0, 0], parent: G });
  // tripod: aluminium legs with spreader tray, feet on the deck (y 150)
  const alu = M.alu; const top = [-73.5, 196, -100.5];
  const feet = [[-60, 150, -100.5], [-81, 150, -89], [-81, 150, -112]];
  feet.forEach(f => { rod(top, f, 0.75, alu, G); rod([top[0] + (f[0] - top[0]) * 0.55, top[1] + (f[1] - top[1]) * 0.55, top[2] + (f[2] - top[2]) * 0.55], f, 0.95, black, G); sph(1.1, std(0x0a0a0a, { roughness: 0.9 }), { p: [f[0], 150.8, f[2]], parent: G }); });
  const trayY = 172; const mid = feet.map(f => [top[0] + (f[0] - top[0]) * 0.5, trayY, top[2] + (f[2] - top[2]) * 0.5]);
  mid.forEach(m => rod([top[0], trayY, top[2]], m, 0.35, black, G));
  cyl(5, 5, 0.5, black, { p: [top[0], trayY - 0.4, top[2]], parent: G });
  return G;
}

function buildBeanbag(scene, M) {
  const g = new THREE.SphereGeometry(1, 64, 40); const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = T.fbm(v.x * 2 + 5, v.z * 2 + v.y * 1.5 + 3, 3);
    let y = v.y; if (y < -0.25) y = -0.25 - (y + 0.25) * 0.12; // flat bottom
    const dent = Math.max(0, 1 - Math.hypot(v.x + 0.15, v.z - 0.1) * 1.6) * (v.y > 0.3 ? 0.35 : 0);
    const r = 1 + (n - 0.5) * 0.12; v.set(v.x * r, (y - dent) * r, v.z * r); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.scale(27.6, 22, 25.3);
  const tex = T.textCanvas(512, 512, (x, w, h) => { x.fillStyle = '#8f2a25'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 6) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i, 0, 2, h); x.fillStyle = 'rgba(255,200,180,.06)'; x.fillRect(i + 3, 0, 2, h); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  const m = mesh(g, std(0xffffff, { map: tex, roughness: 0.95 }), { p: [-165, 150 + 0.25 * 22 + 0.4, -120], parent: scene, name: 'Beanbag' });
  return m;
}

function buildMezzLamp(scene, M) {
  const g = group('Mezz Lamp', scene, [-210, 150, -160]);
  const blk = std(0x161618, { roughness: 0.4, metalness: 0.5 });
  cyl(7, 7.5, 1.6, blk, { p: [0, 0.8, 0], parent: g }); rod([0, 1.6, 0], [0, 76, 0], 0.6, M.brass, g);
  lathe([[4, 0], [8.6, -11], [8.4, -11.2], [3.8, -0.2]], new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0.25 }), { p: [0, 84, 0], parent: g });
  const bulb = sph(1.8, emis(0xffd8a8, 4), { p: [0, 77, 0], parent: g, cast: false, name: 'Mezz Lamp Bulb' });
  return { group: g, bulb };
}

function buildCrate(scene, M) {
  const g = group('Mezz Crate', scene, [-130, 150, -160]);
  const wd = std(0xffffff, { map: T.wood([168, 124, 80], 1, 512, 64), roughness: 0.8 });
  for (let i = 0; i < 3; i++) { [[0, 12.5], [0, -12.5]].forEach(([x, z]) => box(25, 5.5, 1.2, wd, { p: [x, 3.5 + i * 6.8, z], parent: g })); [[12.5, 0], [-12.5, 0]].forEach(([x]) => box(1.2, 5.5, 25, wd, { p: [x, 3.5 + i * 6.8, 0], parent: g })); }
  box(25, 1, 25, wd, { p: [0, 0.5, 0], parent: g });
  // vinyl records standing inside
  for (let i = 0; i < 16; i++) { const s = group('', g, [-10 + i * 1.3, 11.6, 0]); s.rotation.z = (i % 5 - 2) * 0.04; box(0.6, 21, 21, std([0x1e2b4a, 0xc23b2e, 0xe8e0cc, 0x1a1a1a, 0xd9b56a][i % 5], { roughness: 0.75 }), { parent: s }); }
}

// ---------- neon "VT-3" on an acrylic backer ----------
function buildNeon(scene, M) {
  const g = group('Neon VT-3', scene, [1.7, 194.5, -174.5]);
  const glass = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2b24, emissiveIntensity: 4.2, roughness: 0.3, toneMapped: false });
  const off = new THREE.MeshStandardMaterial({ color: 0x3a1210, roughness: 0.3 });
  const strokes = [
    [[-27, 8], [-25.5, 3], [-22.6, -4], [-20.5, -9], [-18.2, -4], [-15, 4], [-12.4, 9.4], [-10.6, 10]],
    [[-12, 8.6], [-6, 9.6], [2, 9.4], [7.6, 8.2]],
    [[-1.6, 9.2], [-1.8, 2], [-2.4, -5], [-4, -8.6], [-6.4, -8.4]],
    [[7.4, 0.4], [11.4, 0.6]],
    [[14.6, 7.2], [18, 9.8], [22.4, 9.2], [23.4, 5.6], [20.6, 2.6], [17.8, 1.4], [21.6, 0.4], [25.2, -2.6], [24.6, -7.4], [20.2, -9.6], [15.2, -7.6]]
  ];
  const tubes = strokes.map(s => tube(s.map(([x, y]) => [x, y, 1.2]), 0.72, glass, { parent: g, cast: false }, 80, 10));
  // clear acrylic backer + standoffs + transformer
  box(60, 25, 0.5, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0, transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false }), { p: [0, 0, 0], parent: g, cast: false });
  [[-28, 11], [28, 11], [-28, -11], [28, -11]].forEach(([x, y]) => cyl(0.6, 0.6, 1.6, M.chrome, { p: [x, y, -0.5], r: [90, 0, 0], parent: g }, 12));
  rbox(6, 3.5, 2.5, 0.3, std(0x1a1a1c), { p: [30, -22, -0.6], parent: g }); tube([[28, -20, -0.5], [26, -14, -0.4], [20, -12.5, 0]], 0.25, std(0x111), { parent: g });
  return { group: g, tubes, glass };
}

// ---------- pendant lamps: spun-steel domes with Edison bulbs ----------
function buildPendants(scene, M) {
  const defs = [[100, 170, -100], [30, 170, 30], [262, 166, -30]];
  return defs.map(([x, y, z], i) => {
    const pivot = group('Pendant ' + i, scene, [x, 400, z]);
    const L = 400 - y;
    rod([0, 0, 0], [0, -L + 4.6, 0], 0.3, std(0x0c0c0c, { roughness: 0.7 }), pivot, 8);
    cyl(3.5, 3.5, 1.4, std(0x161618, { metalness: 0.5, roughness: 0.4 }), { p: [0, -0.7, 0], parent: pivot });
    const shade = group('Shade', pivot, [0, -L, 0]);
    lathe([[1.6, 4.6], [2.2, 4.2], [4.2, 2.6], [7, -1.4], [8.2, -4.4], [8.0, -4.6], [6.8, -1.6], [4.0, 2.3], [2.0, 3.9], [1.5, 4.3]], new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.6, roughness: 0.38, side: THREE.DoubleSide }), { parent: shade });
    lathe([[1.9, 3.8], [3.9, 2.2], [6.6, -1.6], [7.8, -4.3]], new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.8, side: THREE.BackSide, emissive: 0xffd2a0, emissiveIntensity: 0.15 }), { parent: shade, cast: false });
    cyl(1.3, 1.3, 2.4, M.brass, { p: [0, 3.2, 0], parent: shade });
    const bulbGlass = new THREE.MeshPhysicalMaterial({ color: 0xffd9a6, emissive: 0xffb15e, emissiveIntensity: 1.2, transmission: 0, roughness: 0.05, transparent: true, opacity: 0.55 });
    const bulb = lathe([[0, -5.6], [1.6, -5.4], [2.6, -4.2], [2.7, -2.6], [1.8, -0.4], [1.2, 1.8], [0, 1.8]], bulbGlass, { parent: shade, cast: false, name: 'Pendant Bulb' });
    const fil = tube([[-0.8, -1.2, 0], [-0.5, -3.4, 0], [0, -3.8, 0], [0.5, -3.4, 0], [0.8, -1.2, 0]], 0.12, new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }), { parent: shade, cast: false }, 24, 4);
    const light = new THREE.PointLight(0xffb878, 0, 520, 1.6); light.position.set(0, -L - 3, 0); pivot.add(light);
    if (i < 2) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.002; light.shadow.radius = 4; light.shadow.camera.near = 2; }
    return { pivot, light, bulb, fil, ang: new THREE.Vector2(), vel: new THREE.Vector2(), len: L };
  });
}

// ---------- research corner: workbench, boards, bench supply, drone, pinboard, poster ----------
function buildResearch(scene, M) {
  const Z = group('Research Zone', scene);
  const steel = M.steelBlack;
  const block = std(0xffffff, { map: T.wood([150, 106, 66], 9, 1024, 512), roughness: 0.6 }); block.map.repeat.set(1, 1);
  rbox(33, 2.5, 95, 0.4, block, { p: [273, 44, -30], parent: Z, name: 'Workbench Top' });
  [[259, -75], [287, -75], [259, 15], [287, 15]].forEach(([x, z]) => box(2.4, 43, 2.4, steel, { p: [x, 21.5, z], parent: Z }));
  rbox(30, 1.5, 92, 0.3, block, { p: [273, 15, -30], parent: Z });
  box(2, 2, 92, steel, { p: [259, 40, -30], parent: Z }); box(2, 2, 92, steel, { p: [287, 40, -30], parent: Z });
  // parts organiser on the lower shelf
  for (let i = 0; i < 3; i++) { rbox(14, 9, 18, 0.5, std(0x2f3a48, { roughness: 0.6 }), { p: [270, 20.5, -60 + i * 22], parent: Z }); for (let k = 0; k < 3; k++) box(13, 2.4, 0.4, std(0xd9b56a, { roughness: 0.5 }), { p: [263, 17.5 + k * 3, -60 + i * 22], r: [0, 90, 0], parent: Z }); }
  // magnetic LED work-light bar on the wall above the bench
  box(1.6, 1.6, 80, M.alu, { p: [290, 88, -30], parent: Z });
  const bar = box(0.3, 0.9, 78, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff1de, emissiveIntensity: 2.5, toneMapped: false }), { p: [289.1, 87.6, -30], parent: Z, cast: false, name: 'Bench LED' });
  const benchArea = new THREE.RectAreaLight(0xfff0dc, 0, 78, 1.5); benchArea.position.set(288.8, 87.4, -30); benchArea.lookAt(250, 44, -30); Z.add(benchArea);
  // ESD mat
  rbox(26, 0.3, 66, 0.3, std(0x2c5a6a, { roughness: 0.9 }), { p: [270, 45.4, -36], parent: Z, cast: false });
  // four IoT dev boards
  const pcb = T.textCanvas(256, 384, (x, w, h) => { x.fillStyle = '#0f5a3a'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(200,170,90,.55)'; x.lineWidth = 2; for (let i = 0; i < 40; i++) { x.beginPath(); let X = T.rand() * w, Y = T.rand() * h; x.moveTo(X, Y); for (let k = 0; k < 4; k++) { if (k % 2) X += T.rr(-60, 60); else Y += T.rr(-60, 60); x.lineTo(X, Y); } x.stroke(); } x.fillStyle = '#d6c27a'; for (let i = 0; i < 70; i++) { x.beginPath(); x.arc(T.rand() * w, T.rand() * h, 2.5, 0, 7); x.fill(); } x.fillStyle = '#f4f4f4'; x.font = '14px monospace'; x.fillText('VT-IOT rev2', 14, h - 14); });
  const boardMat = std(0xffffff, { map: pcb, roughness: 0.5 });
  const leds = [];
  [-62, -45, -28, -11].forEach((z, i) => {
    const b = group('IoT Board ' + i, Z, [266, 45.6, z]);
    rbox(9, 0.6, 13, 0.2, boardMat, { p: [0, 0.3, 0], parent: b });
    rbox(3.6, 0.6, 4.8, 0.1, std(0xb8bcc2, { metalness: 0.9, roughness: 0.3 }), { p: [-1.6, 0.9, -3], parent: b }); // shielded module
    [-3.8, 3.8].forEach(x => box(0.9, 1.1, 10, std(0x111111), { p: [x, 1.15, 0.5], parent: b }));
    box(2.4, 1, 1.6, std(0xc0c4c8, { metalness: 0.9, roughness: 0.3 }), { p: [0, 1, 6.4], parent: b });
    leds.push(sph(0.55, emis([0x3cff7a, 0xff4a3c, 0x58a6ff, 0xffb03c][i], 5), { p: [3, 1.1, 5], parent: b, cast: false, name: 'IoT LED' }));
  });
  // jumper wires between boards
  [[[266, 47, -55], [262, 51, -48], [266, 47, -40]], [[264, 47, -36], [259, 52, -30], [265, 47, -22]], [[267, 47, -18], [272, 50, -6], [276, 47, 2]]].forEach((pts, i) => tube(pts, 0.22, std([0xc23b2e, 0xf1c40f, 0x1e88e5][i], { roughness: 0.5 }), { parent: Z }, 24, 6));
  // bench power supply facing the room (-x)
  const ps = group('Bench Power Supply', Z, [278, 45.5, 5]);
  rbox(11, 7, 8, 0.6, std(0x24272c, { roughness: 0.45, metalness: 0.3 }), { p: [0, 3.5, 0], parent: ps });
  box(0.3, 6.2, 7.2, std(0x15171a), { p: [-5.55, 3.5, 0], parent: ps });
  const disp = T.textCanvas(256, 64, (x, w, h) => { x.fillStyle = '#060606'; x.fillRect(0, 0, w, h); x.font = 'bold 44px monospace'; x.fillStyle = '#ff3b2a'; x.fillText('12.0', 8, 48); x.fillStyle = '#3cff7a'; x.fillText('0.42', 136, 48); });
  box(0.1, 1.8, 6, new THREE.MeshBasicMaterial({ map: disp, toneMapped: false }), { p: [-5.75, 5, 0], r: [0, 0, 0], parent: ps, cast: false }).rotation.y = 0;
  [-2, 0, 2].forEach((z, k) => cyl(0.7, 0.7, 0.8, std(0x0c0c0c, { roughness: 0.4 }), { p: [-5.9, 2.4, z], r: [0, 0, 90], parent: ps }));
  [[-2.8, 0xc23b2e], [-1.6, 0x111111]].forEach(([z, c]) => cyl(0.35, 0.35, 0.6, std(c), { p: [-5.9, 1, z], r: [0, 0, 90], parent: ps }));
  tube([[272, 46.5, 2.2], [268, 46, -2], [268, 47, -8]], 0.2, std(0xc23b2e), { parent: Z }, 16, 6); tube([[272, 46.5, 3.4], [266, 46, 0], [264, 47, -6]], 0.2, std(0x111111), { parent: Z }, 16, 6);
  // multimeter + soldering station
  const mm = group('Multimeter', Z, [274, 45.6, -72]); mm.rotation.y = 0.3;
  rbox(6, 1.6, 10, 0.8, std(0xf1c40f, { roughness: 0.5 }), { p: [0, 0.8, 0], parent: mm }); box(4.2, 0.2, 3, new THREE.MeshBasicMaterial({ color: 0x9bb89a }), { p: [0, 1.65, -2.6], parent: mm, cast: false }); cyl(1.4, 1.4, 0.5, std(0x111), { p: [0, 1.8, 1.4], parent: mm });
  const ss = group('Soldering Station', Z, [281, 45.6, -48]);
  rbox(7, 4.5, 8, 0.5, std(0x2a2d32, { roughness: 0.5 }), { p: [0, 2.25, 0], parent: ss });
  box(0.1, 1.4, 3.4, new THREE.MeshBasicMaterial({ map: T.textCanvas(128, 48, (x, w, h) => { x.fillStyle = '#050505'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff6a2a'; x.font = 'bold 34px monospace'; x.fillText('350°', 10, 38); }), toneMapped: false }), { p: [-3.56, 3, 0], parent: ss, cast: false });
  const coil = []; for (let i = 0; i <= 50; i++) { const a = i / 50 * Math.PI * 12; coil.push([-6 + Math.cos(a) * 1.4, 1.5 + i * 0.12, 9 + Math.sin(a) * 1.4]); } tube(coil, 0.14, M.chrome, { parent: ss }, 200, 4);
  rod([-6, 3, 9], [-9, 9.5, 13], 0.45, std(0x1a1a1a), ss); rod([-9, 9.5, 13], [-10.2, 12, 14.6], 0.14, M.chrome, ss);

  // pinboard: cork, frame, papers, sticky notes, pins, red string
  const PB = group('Pinboard Group', Z, [290.2, 120, -30]); PB.rotation.y = -Math.PI / 2;
  rbox(88, 56, 1.2, 0.3, std(0x2a1d14, { roughness: 0.5 }), { p: [0, 0, -0.6], parent: PB });
  box(84.5, 52.5, 0.6, std(0xffffff, { map: T.cork(), roughness: 1 }), { p: [0, 0, 0.1], parent: PB, name: 'Pinboard' });
  const paper = (w, h, draw, p, r) => box(w, h, 0.05, std(0xffffff, { map: T.textCanvas(Math.round(w * 16), Math.round(h * 16), draw), roughness: 0.9 }), { p: [p[0], p[1], 0.5 + (p[2] || 0)], r: [0, 0, r || 0], parent: PB, cast: false });
  paper(26, 18, (x, w, h) => { x.fillStyle = '#f4eedf'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1e2b4a'; x.lineWidth = 3; x.strokeRect(20, 20, 90, 50); x.strokeRect(160, 20, 90, 50); x.strokeRect(300, 20, 90, 50); x.strokeRect(160, 160, 90, 50); x.beginPath(); x.moveTo(110, 45); x.lineTo(160, 45); x.moveTo(250, 45); x.lineTo(300, 45); x.moveTo(345, 70); x.lineTo(345, 185); x.lineTo(250, 185); x.moveTo(160, 185); x.lineTo(65, 185); x.lineTo(65, 70); x.stroke(); x.fillStyle = '#1e2b4a'; x.font = '22px serif'; ['Monitor', 'Analyze', 'Plan', 'Execute'].forEach((s, i) => x.fillText(s, [30, 168, 318, 168][i], [52, 52, 52, 192][i])); x.fillStyle = '#c23b2e'; x.font = 'italic 22px serif'; x.fillText('MAPE-K + memory', 20, h - 18); }, [-24, 10], -0.04);
  paper(20, 24, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.font = 'bold 20px serif'; x.fillText('Data-Integrity Verification', 18, 36); x.fillText('for RAG-based IDS', 18, 60); x.font = '12px serif'; for (let i = 0; i < 22; i++) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(18, 90 + i * 12, (i % 7 === 6 ? 70 : 140), 5); x.fillRect(172, 90 + i * 12, (i % 5 === 4 ? 60 : 140), 5); } }, [3, 8], 0.03);
  paper(22, 16, (x, w, h) => { x.fillStyle = '#f4eedf'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1e2b4a'; x.lineWidth = 2; x.beginPath(); x.moveTo(30, 20); x.lineTo(30, h - 30); x.lineTo(w - 20, h - 30); x.stroke(); x.strokeStyle = '#c23b2e'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 300; i++) { const X = 30 + i, Y = h - 40 - 180 * Math.exp(-i / 60) * 0.9 - 10 * Math.sin(i / 7) * Math.exp(-i / 90); i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.fillStyle = '#1e2b4a'; x.font = 'italic 18px serif'; x.fillText('loss', 36, 34); }, [27, 11], 0.05);
  const sticky = (p, col, txt, r) => paper(7.5, 7.5, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, 0, w, 14); x.fillStyle = '#2b2b2b'; x.font = '18px "Comic Sans MS", cursive'; txt.split('|').forEach((s, i) => x.fillText(s, 10, 42 + i * 24)); }, p, r);
  sticky([-6, -14], '#ffd84a', 'ship v2|fri', 0.08); sticky([12, -15], '#ff9fb1', 'MSN 26|deadline', -0.06); sticky([-34, -16], '#9fe3c5', 'ask prof|re: memory', 0.03);
  paper(14, 11, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h * 0.75); g.addColorStop(0, '#1b2a4a'); g.addColorStop(1, '#c46a3a'); x.fillStyle = g; x.fillRect(10, 10, w - 20, h * 0.68); x.fillStyle = '#111'; x.beginPath(); x.moveTo(10, h * 0.6); x.lineTo(w * 0.4, h * 0.38); x.lineTo(w * 0.7, h * 0.55); x.lineTo(w - 10, h * 0.42); x.lineTo(w - 10, h * 0.7); x.lineTo(10, h * 0.7); x.fill(); }, [30, -13], -0.08);
  const pins = [[-24, 19], [3, 19.5], [27, 18.5], [-6, -10.5], [12, -11.5], [-34, -12.5], [30, -8]];
  pins.forEach(([px, py]) => { sph(0.75, std(0xc23b2e, { roughness: 0.3 }), { p: [px, py, 1.6], parent: PB }); rod([px, py, 0.4], [px, py, 1.4], 0.12, M.chrome, PB, 6); });
  tube([[-24, 19, 1.3], [-10, 14, 1.2], [3, 19.5, 1.3]], 0.12, std(0xc23b2e), { parent: PB, cast: false }, 20, 4); tube([[3, 19.5, 1.3], [8, 4, 1.2], [12, -11.5, 1.3]], 0.12, std(0xc23b2e), { parent: PB, cast: false }, 20, 4);
  // Hermes poster
  const poster = T.textCanvas(520, 740, (x, w, h) => { x.fillStyle = '#0d1424'; x.fillRect(0, 0, w, h); for (let k = 0; k < 18; k++) { x.strokeStyle = `rgba(232,163,90,${0.15 + k * 0.03})`; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; const r = 40 + k * 11 + T.fbm(Math.cos(a) * 2 + k * 0.3, Math.sin(a) * 2, 2) * 30; const X = w / 2 + Math.cos(a) * r, Y = 330 + Math.sin(a) * r * 0.8; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); } x.fillStyle = '#3cff7a'; x.beginPath(); x.arc(w / 2 + 30, 340, 8, 0, 7); x.fill(); x.strokeStyle = '#3cff7a'; x.strokeRect(w / 2 + 14, 324, 32, 32); x.fillStyle = '#f4eedf'; x.font = '400 64px "STIX Two Text", serif'; x.fillText('Project', 40, 610); x.fillText('Hermes', 40, 676); x.font = '500 18px "Instrument Sans", sans-serif'; x.fillStyle = '#e8a35a'; x.fillText('SAFE · DIVERT · ABORT', 40, 712); x.fillText('1ST · SPACE WEEK × SUPERNOVA', 40, 60); });
  const po = group('Hermes Poster', Z, [290.4, 110, 85]); po.rotation.y = -Math.PI / 2;
  box(26, 37, 0.4, std(0xffffff, { map: poster, roughness: 0.6 }), { parent: po, cast: false });
  box(27.4, 38.4, 0.6, std(0x111111, { roughness: 0.4 }), { p: [0, 0, -0.4], parent: po });
  box(26, 37, 0.05, phys(0xffffff, { transparent: true, opacity: 0.08, roughness: 0.05 }), { p: [0, 0, 0.3], parent: po, cast: false });

  // brass picture light over the poster
  const picBar = cyl(0.9, 0.9, 20, M.brass, { p: [288.5, 131, 85], r: [90, 0, 0], parent: Z });
  rod([291, 131, 85], [288.5, 131, 85], 0.5, M.brass, Z);
  box(0.2, 0.6, 18, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd9a8, emissiveIntensity: 2, toneMapped: false }), { p: [288.1, 130.4, 85], parent: Z, cast: false });
  const picLight = new THREE.SpotLight(0xffd2a0, 0, 80, 0.9, 0.7, 1.4); picLight.position.set(287.5, 130, 85); picLight.target.position.set(290, 105, 85); Z.add(picLight, picLight.target);
  // the drone (separate group, hovers)
  const D = group('Drone', scene, [266, 78.68, -20]);
  const carbon = std(0x1b1c1f, { roughness: 0.35, metalness: 0.4, map: T.textCanvas(64, 64, (x, w, h) => { for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { x.fillStyle = ((i + j) / 4) % 2 ? '#222428' : '#16171a'; x.fillRect(i, j, 4, 4); } }) });
  rbox(9, 2.4, 9, 0.8, carbon, { p: [0, 0, 0], parent: D });
  rbox(5, 1.8, 7, 0.5, std(0x2b3a4a, { roughness: 0.5 }), { p: [0, 2, 0], parent: D }); // battery
  box(5.4, 0.3, 1, std(0xc23b2e), { p: [0, 2.95, 0], parent: D });
  const rotors = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    rod([0, 0, 0], [sx * 7.6, 0.4, sz * 7.6], 0.55, carbon, D, 8);
    const mt = cyl(1.1, 1.2, 2, std(0x2a2b2f, { metalness: 0.7, roughness: 0.3 }), { p: [sx * 7.6, 1.4, sz * 7.6], parent: D });
    const prop = group('Prop', D, [sx * 7.6, 2.6, sz * 7.6]);
    [0, Math.PI].forEach(a => { const bl = box(4.4, 0.12, 0.9, std(0x101012, { roughness: 0.3 }), { p: [Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2], r: [6, -a * 57.3, 0], parent: prop }); });
    const blur = mesh(new THREE.CircleGeometry(4.5, 32), new THREE.MeshBasicMaterial({ color: 0x9aa3b0, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }), { p: [sx * 7.6, 2.62, sz * 7.6], r: [-90, 0, 0], parent: D, cast: false });
    rotors.push(prop);
  });
  const dLed = sph(0.6, emis(0x3cff7a, 6), { p: [0, -0.2, 4.6], parent: D, cast: false, name: 'Drone LED' });
  const gim = sph(1.3, std(0x111), { p: [0, -2, 3], parent: D }); cyl(0.6, 0.6, 0.4, phys(0x0a1020, { roughness: 0.05 }), { p: [0, -2.1, 4.2], r: [90, 0, 0], parent: D });
  return { zone: Z, pinboard: PB, drone: D, rotors, leds: [...leds, dLed], poster: po, bar, benchArea, picLight, picBar };
}

// ---------- monstera in a ceramic pot ----------
function buildPlant(scene, M) {
  const P = group('Big Plant', scene, [250, 0, -150]);
  lathe([[0, 0], [8, 0], [9.6, 2], [10.4, 18], [10.8, 20], [10.0, 20], [9.6, 18.2], [8.6, 2.6], [0, 2.6]], phys(0xd9d3c7, { roughness: 0.45, clearcoat: 0.3 }), { parent: P });
  cyl(9.7, 9.7, 0.6, std(0x2a1d14, { roughness: 1 }), { p: [0, 18.6, 0], parent: P });
  // leaf shape with fenestrations
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-6, 2, -9, 9, -7, 15); s.bezierCurveTo(-5, 19, -1.5, 20, 0, 18); s.bezierCurveTo(1.5, 20, 5, 19, 7, 15); s.bezierCurveTo(9, 9, 6, 2, 0, 0);
  [[-4.2, 8], [-4.6, 12.5], [4.2, 8.5], [4.4, 13]].forEach(([x, y]) => { const h = new THREE.Path(); h.absellipse(x, y, 1.6, 0.6, 0, Math.PI * 2, false, x < 0 ? 0.5 : -0.5); s.holes.push(h); });
  const lg = new THREE.ShapeGeometry(s, 24); const lp = lg.attributes.position;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i); lp.setZ(i, -Math.abs(x) * 0.18 * (x * x) / 30 + Math.sin(y / 18 * Math.PI) * 1.5); }
  lg.computeVertexNormals();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f5a2c, roughness: 0.45, side: THREE.DoubleSide, map: T.textCanvas(128, 128, (x, w, h) => { x.fillStyle = '#3b6a34'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(150,200,120,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, 0); for (let k = 1; k < 7; k++) { x.moveTo(w / 2, h - k * 16); x.lineTo(w * 0.1, h - k * 16 - 20); x.moveTo(w / 2, h - k * 16); x.lineTo(w * 0.9, h - k * 16 - 20); } x.stroke(); }) });
  const leaves = [[261.8, 35.6, -154.4, 36.7], [262.7, 32.6, -158.1, 35], [258.4, 35.8, -165.1, 42.7], [253.6, 46.4, -161.6, 55.9], [245.2, 51.2, -171.8, 73.4], [237.4, 38.9, -163.8, 49.1], [231.2, 44.4, -165.6, 64.8], [233.3, 41.8, -152.1, 51.7], [237, 36.8, -147.5, 39.4], [239.3, 48.5, -139.9, 61.5], [241.2, 41.2, -136.2, 50.2], [247.8, 55, -135.5, 73.9], [253.5, 47.8, -135.8, 60.4], [259.5, 33.4, -140.2, 34.1], [271.2, 42.5, -137.6, 62.4], [263, 39.8, -147.7, 44.6]];
  const stemMat = std(0x3e6a34, { roughness: 0.6 });
  leaves.forEach(([x, y, z, L], i) => {
    const base = new THREE.Vector3(250 + (x - 250) * 0.1, 19, -150 + (z + 150) * 0.1); const tip = new THREE.Vector3(x, y + L * 0.35, z); const dir = tip.clone().sub(base); dir.y = 0; const outward = dir.clone().normalize();
    const mid = base.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, L * 0.12, 0));
    tube([base.toArray().map((v, k) => v - [250, 0, -150][k]), mid.toArray().map((v, k) => v - [250, 0, -150][k]), tip.toArray().map((v, k) => v - [250, 0, -150][k])], 0.45, stemMat, { parent: P }, 20, 6);
    const leaf = mesh(lg, leafMat, { p: [tip.x - 250, tip.y, tip.z + 150], parent: P });
    const sc = 0.55 + L / 120; leaf.scale.set(sc, sc, sc);
    leaf.lookAt(new THREE.Vector3(x, y, z).add(outward.clone().multiplyScalar(40)).add(new THREE.Vector3(0, -12 - (i % 3) * 6, 0)));
    leaf.rotateX(-Math.PI / 2 + 0.25); leaf.rotateZ((i % 2 ? 1 : -1) * 0.2);
  });
  return P;
}

function buildBoxes(scene, M) {
  const card = T.cardboard();
  const mat = std(0xffffff, { map: card, roughness: 0.9 });
  const tape = std(0xb59a6a, { roughness: 0.35 });
  const label = (txt) => std(0xffffff, { map: T.textCanvas(256, 128, (x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.fillStyle = '#222'; x.font = 'bold 54px "Arial Narrow", sans-serif'; x.fillText(txt, 14, 80); }), transparent: true, roughness: 0.9 });
  [[-145, 10, 115, 30, 20, 23, 0, 'BOOKS'], [-140, 27.5, 113, 22, 15, 18, 0.18, 'CABLES'], [-110, 6.5, 125, 20, 13, 20, -0.3, 'FRAGILE']].forEach(([x, y, z, w, h, d, ry, t]) => {
    const g = group('Moving Box', scene, [x, y, z]); g.rotation.y = ry;
    rbox(w, h, d, 0.35, mat, { parent: g });
    box(w + 0.1, 0.12, 4.5, tape, { p: [0, h / 2 + 0.05, 0], parent: g }); box(0.12, h * 0.4, 4.5, tape, { p: [w / 2 + 0.05, h * 0.3, 0], parent: g }); box(0.12, h * 0.4, 4.5, tape, { p: [-w / 2 - 0.05, h * 0.3, 0], parent: g });
    box(w * 0.5, h * 0.3, 0.05, label(t), { p: [0, 0, d / 2 + 0.05], parent: g, cast: false });
  });
}
