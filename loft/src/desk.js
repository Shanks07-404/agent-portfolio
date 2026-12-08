// Desk zone: L-desk, monitors with live screens, keyboard, mouse, mug, desk lamp, chair, figure, cat, rack.
import * as THREE from 'three';
import { std, phys, emis, mesh, box, rbox, cyl, sph, lathe, tube, group, rod, extrude, instBoxes, roundedRectShape, D2R } from './util.js';
import * as T from './tex.js';
import { buildCat as buildTabby } from './cat.js';

export function buildDesk(scene, M, R) {
  const g = group('Desk Zone', scene);
  const walnut = T.wood([92, 58, 36], 1, 1024, 256); walnut.repeat.set(1, 1);
  const topMat = std(0xffffff, { map: walnut, roughness: 0.42, metalness: 0 });
  // L-desk: main top + return, 3 cm thick with eased edges
  rbox(130, 2.5, 36, 0.6, topMat, { p: [95, 36.25, -148], parent: g, name: 'Desk Top' });
  rbox(36, 2.5, 56, 0.6, topMat, { p: [143, 36.25, -101.5], parent: g });
  // black steel frame: legs + rails
  const blk = M.steelBlack;
  [[32, -164], [32, -132], [158, -164], [158, -75], [127, -75]].forEach(([x, z]) => { box(2.4, 35, 2.4, blk, { p: [x, 17.5, z], parent: g }); box(4, 0.6, 4, blk, { p: [x, 0.3, z], parent: g }); });
  box(126, 2.4, 2.4, blk, { p: [95, 33.6, -164], parent: g }); box(2.4, 2.4, 89, blk, { p: [158, 33.6, -119.5], parent: g });
  box(31, 2.4, 2.4, blk, { p: [142.5, 33.6, -75], parent: g });
  // cable tray under the desk with a bundle
  box(60, 3, 6, std(0x161618, { metalness: 0.5, roughness: 0.5 }), { p: [95, 31, -160], parent: g });
  tube([[70, 31.5, -160], [95, 31.8, -159.5], [120, 31.5, -160], [122, 25, -165], [124, 5, -168]], 0.5, std(0x0c0c0d, { roughness: 0.6 }), { parent: g });
  // drawer pedestal
  const ped = std(0x1b1c1f, { roughness: 0.55, metalness: 0.3 });
  rbox(30, 27, 30, 0.6, ped, { p: [47, 13.5 + 0.6, -150], parent: g });
  [22, 13.5, 5].forEach((y, i) => { rbox(28, i === 2 ? 9 : 7.6, 0.6, 0.25, std(0x232428, { roughness: 0.5, metalness: 0.3 }), { p: [47, y + 0.6, -134.8], parent: g }); box(10, 0.7, 0.9, M.chrome, { p: [47, y + 2.6, -134.2], parent: g }); });
  cyl(0.9, 0.9, 0.8, blk, { p: [36, 0.4, -138], parent: g }); cyl(0.9, 0.9, 0.8, blk, { p: [58, 0.4, -138], parent: g });

  const desk = { group: g };
  desk.monitors = buildMonitors(g, M);
  buildDeskItems(g, M, desk);
  desk.lamp = buildLamp(g, M);
  desk.chair = buildChair(g, M);
  desk.figure = buildFigure(g, M);
  desk.cat = buildTabby(scene, M, M.LOW);
  desk.rack = buildRack(scene, M);
  return desk;
}

// ---------- monitors ----------
function screenTerminal() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 600; const x = c.getContext('2d');
  const draw = (t) => {
    x.fillStyle = '#0c1016'; x.fillRect(0, 0, c.width, c.height);
    const gr = x.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, 'rgba(60,90,140,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    // window chrome
    x.fillStyle = '#151b24'; x.fillRect(0, 0, c.width, 44); ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(28 + i * 26, 22, 8, 0, 7); x.fill(); });
    x.fillStyle = '#7d8796'; x.font = '500 22px "JetBrains Mono", Menlo, monospace'; x.fillText('vt-3 — agent — zsh', 640, 30);
    const lines = [
      ['#e8a35a', 'vt-3 › agent online'], ['#cfd6e1', '› what did he build at technocit?'], ['#7d8796', '  read the question, searched 47 records'],
      ['#cfd6e1', '  an enterprise AI agent builder [1]'], ['#cfd6e1', '  and a single sign-on portal [2]'], ['#7d8796', '  sources: projects.json (2 records)'], ['#e8a35a', '› ']
    ];
    x.font = '400 40px "JetBrains Mono", Menlo, monospace';
    lines.forEach(([col, s], i) => { x.fillStyle = col; x.fillText(s, 48, 112 + i * 66); });
    if (Math.floor(t * 2) % 2 === 0) { x.fillStyle = '#e8a35a'; x.fillRect(48 + x.measureText('› ').width, 112 + 6 * 66 - 34, 22, 42); }
    // scanline sheen
    x.fillStyle = 'rgba(255,255,255,.015)'; for (let y = 0; y < c.height; y += 4) x.fillRect(0, y, c.width, 1);
  };
  draw(0); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let lastB = -1; return { tex, draw: (t) => { const b = Math.floor(t * 2) % 2; if (b === lastB) return; lastB = b; draw(t); tex.needsUpdate = true; } };
}
function screenCode() {
  return T.textCanvas(512, 860, (x, w, h) => {
    x.fillStyle = '#0d1117'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#161b22'; x.fillRect(0, 0, 46, h); x.fillStyle = '#3b4250'; x.font = '15px monospace';
    const cols = ['#ff7b72', '#79c0ff', '#d2a8ff', '#a5d6ff', '#7ee787', '#ffa657', '#8b949e'];
    for (let i = 0; i < 46; i++) {
      const y = 22 + i * 18.4; x.fillStyle = '#3b4250'; x.fillText(String(i + 1).padStart(2, ' '), 10, y + 5);
      let X = 58 + (i % 7 === 0 ? 0 : (Math.floor(T.rand() * 3)) * 22); const n = 1 + Math.floor(T.rand() * 5);
      for (let k = 0; k < n; k++) { const ww = T.rr(18, 110); x.fillStyle = cols[(i * 3 + k) % cols.length]; x.globalAlpha = 0.9; x.fillRect(X, y - 6, ww, 9); X += ww + 10; if (X > w - 30) break; }
      x.globalAlpha = 1;
    }
  });
}
function buildMonitors(parent, M) {
  const g = group('Monitors', parent);
  const housing = std(0x18191c, { roughness: 0.42, metalness: 0.35 });
  const bezel = std(0x0a0a0b, { roughness: 0.3 });
  // main 34" ultrawide, slightly curved
  const term = screenTerminal();
  const curve = new THREE.CylinderGeometry(150, 150, 20.2, 64, 1, true, Math.PI - 0.183, 0.366);
  const scr = mesh(curve, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: term.tex, emissiveIntensity: 1.15, roughness: 0.18, metalness: 0, side: THREE.BackSide }), { p: [85, 59.5, -159.75 + 150], parent: g, cast: false, name: 'Monitor Main Screen' });
  // fix texture orientation on inner side of cylinder: flip
  term.tex.wrapS = THREE.RepeatWrapping; term.tex.repeat.x = -1;
  const back = new THREE.CylinderGeometry(150.6, 150.6, 22, 64, 1, true, Math.PI - 0.19, 0.38);
  mesh(back, housing, { p: [85, 59.5, -159.75 + 150], parent: g }).material.side = THREE.DoubleSide;
  // bezel frame edges
  box(1, 22, 1.6, bezel, { p: [56.6, 59.5, -160.9], r: [0, 10.5, 0], parent: g }); box(1, 22, 1.6, bezel, { p: [113.4, 59.5, -160.9], r: [0, -10.5, 0], parent: g });
  box(56.5, 0.9, 1.6, bezel, { p: [85, 70.1, -160.5], parent: g }); box(56.5, 1.4, 1.8, housing, { p: [85, 48.8, -160.5], parent: g });
  rbox(16, 10, 3, 1.4, housing, { p: [85, 59, -162.8], parent: g }); // vesa bump
  // stand: arched neck + foot
  rbox(3.2, 14, 2.2, 0.8, M.alu, { p: [85, 45, -164], r: [-8, 0, 0], parent: g });
  rbox(17, 0.9, 10, 0.45, M.alu, { p: [85, 38.0, -162], parent: g });
  // vertical monitor 24" portrait
  rbox(19, 32, 1.8, 0.5, housing, { p: [128, 61.5, -157.2], r: [0, -12, 0], parent: g });
  const codeTex = screenCode();
  box(17.6, 30.4, 0.1, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: codeTex, emissiveIntensity: 1.0, roughness: 0.2 }), { p: [128.2, 61.5, -156.25], r: [0, -12, 0], parent: g, cast: false, name: 'Monitor Vertical Screen' });
  rbox(2.6, 16, 2.2, 0.8, M.alu, { p: [128.6, 45, -159.2], r: [0, -12, 0], parent: g });
  rbox(12, 0.9, 9, 0.45, M.alu, { p: [128.6, 38.0, -159], r: [0, -12, 0], parent: g });
  // screen light spill onto the desk/figure
  const area = new THREE.RectAreaLight(0x8fb4ff, 2.2, 54, 20); area.position.set(85, 59.5, -159.3); area.lookAt(85, 59.5, -100); g.add(area);
  return { group: g, term, area };
}

// ---------- keyboard, mouse, mug, notebook, headphones ----------
function buildDeskItems(g, M, desk) {
  // keyboard: aluminium case with individual keycaps
  const kb = group('Keyboard', g, [85, 37.6, -138]);
  rbox(27, 1.3, 9.2, 0.5, std(0x2a2c30, { metalness: 0.6, roughness: 0.38 }), { p: [0, 0.65, 0], r: [3, 0, 0], parent: kb });
  const keys = []; const kw = 1.55, gap = 0.18;
  const rows = [[14, 0], [14, 0.2], [13, 0.5], [12, 0.8]];
  rows.forEach(([n, off], r) => { for (let i = 0; i < n; i++) keys.push({ p: [-12.4 + off + i * (kw + gap) + kw / 2, 1.55, -3.3 + r * (kw + gap) + 0.3], s: [kw, 0.7, kw], c: (r === 0 && i === 0) || (r === 2 && i === 12) ? 0xc23b2e : 0x3a3d43 }); });
  keys.push({ p: [-0.6, 1.55, -3.3 + 4 * (kw + gap) + 0.3], s: [10, 0.7, kw], c: 0x3a3d43 });
  [[-9.6, 2.6], [-7.0, 2.6], [8.0, 2.6], [10.6, 2.6]].forEach(([x, w]) => keys.push({ p: [x, 1.55, -3.3 + 4 * (kw + gap) + 0.3], s: [w, 0.7, kw], c: 0x2e3136 }));
  const keyMat = std(0xffffff, { roughness: 0.55 });
  instBoxes(keys, keyMat, kb, new THREE.BoxGeometry(1, 1, 1, 1, 1, 1)).rotation.x = 3 * D2R;
  desk.keyboard = kb;
  // mouse: sculpted lathe-ish body
  const mouseGeo = new THREE.SphereGeometry(1, 32, 16); mouseGeo.scale(1.75, 0.75, 2.8); mouseGeo.translate(0, 0.62, 0);
  const pos = mouseGeo.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.62) pos.setY(i, 0.62 - (0.62 - pos.getY(i)) * 0.25);
  mouseGeo.computeVertexNormals(); mesh(mouseGeo, std(0x1c1d20, { roughness: 0.35 }), { p: [107, 37.55, -137], parent: g });
  box(0.12, 0.2, 2.2, std(0x080808), { p: [107, 39.0, -138.2], parent: g });
  // desk mat
  rbox(54, 0.25, 22, 0.3, std(0x1f2226, { roughness: 0.95, map: T.fabric([40, 44, 50], 6) }), { p: [92, 37.65, -138], parent: g, cast: false });
  // mug: ceramic with handle and coffee
  const mugG = group('Mug', g, [56, 37.5, -141]);
  lathe([[0, 0], [2.1, 0], [2.3, 0.3], [2.3, 5], [2.05, 5], [2.05, 0.6], [0, 0.6]], phys(0xc23b2e, { roughness: 0.25, clearcoat: 0.8 }), { parent: mugG });
  mesh(new THREE.TorusGeometry(1.25, 0.32, 12, 24, Math.PI * 1.2), phys(0xc23b2e, { roughness: 0.25, clearcoat: 0.8 }), { p: [2.3, 2.6, 0], r: [0, 0, -105], parent: mugG });
  cyl(2.0, 2.0, 0.1, std(0x2b1a10, { roughness: 0.15 }), { p: [0, 4.2, 0], parent: mugG });
  // notebook + pen
  const nb = group('Notebook', g, [133, 37.6, -147]); nb.rotation.y = -0.25;
  rbox(11, 0.9, 15, 0.2, std(0x1e2b4a, { roughness: 0.7 }), { p: [0, 0.45, 0], parent: nb });
  box(10.4, 0.6, 14.4, std(0xf4eedf, { roughness: 0.9 }), { p: [0.2, 0.45, 0], parent: nb });
  box(0.7, 0.95, 15.05, std(0xc23b2e), { p: [-5.2, 0.46, 0], parent: nb });
  cyl(0.28, 0.28, 13, std(0x111111, { metalness: 0.6, roughness: 0.3 }), { p: [6.6, 0.3, 0], r: [90, 0, 0], parent: nb }, 12);
  // headphones resting on the desk return
  const hp = group('Headphones', g, [146, 37.6, -92]); hp.rotation.y = 0.6;
  mesh(new THREE.TorusGeometry(6.5, 0.55, 12, 40, Math.PI), std(0x222326, { roughness: 0.5 }), { p: [0, 1.6, 0], r: [-90, 0, 0], parent: hp });
  [-6.5, 6.5].forEach(x => { cyl(3, 3, 1.8, std(0x18191b, { roughness: 0.4 }), { p: [x, 1.4, 0], r: [0, 0, 0], parent: hp }); cyl(2.6, 2.6, 0.4, std(0x2c2d31, { roughness: 1 }), { p: [x, 2.4, 0], parent: hp }); });
  // small succulent
  const pl = group('Succulent', g, [152, 37.6, -158]);
  lathe([[0, 0], [2.4, 0], [2.8, 4], [2.5, 4], [2.1, 0.5], [0, 0.5]], std(0xd8d2c4, { roughness: 0.8 }), { parent: pl });
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.4 + (i % 5) * 0.35; const l = sph(1, std(0x5f8a5a, { roughness: 0.6 }), { p: [Math.cos(a) * r, 4.2 + (i % 3) * 0.3, Math.sin(a) * r], parent: pl }, 10, 8); l.scale.set(0.45, 1.1, 0.45); l.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
}

// ---------- articulated desk lamp (the lanyard hangs on its upper arm) ----------
function buildLamp(g, M) {
  const L = group('Desk Lamp', g);
  const blk = std(0x161618, { roughness: 0.35, metalness: 0.5 });
  const base = [41, 37.5, -159], elbow = [48.6, 60.2, -159], head = [61.6, 68.2, -159];
  cyl(4.5, 4.8, 1.2, blk, { p: [base[0], base[1] + 0.6, base[2]], parent: L });
  cyl(1.2, 1.2, 1.8, blk, { p: [base[0], base[1] + 1.8, base[2]], parent: L });
  // twin parallel arms with springs
  [-0.9, 0.9].forEach(dz => { rod([base[0], base[1] + 2.4, base[2] + dz], [elbow[0], elbow[1], elbow[2] + dz], 0.42, blk, L); rod([elbow[0], elbow[1], elbow[2] + dz], [head[0], head[1], head[2] + dz], 0.38, blk, L); });
  const spring = []; for (let i = 0; i <= 60; i++) { const t = i / 60; const a = t * Math.PI * 2 * 14; spring.push([base[0] + 1.5 + (elbow[0] - base[0] - 1.5) * t * 0.55 + Math.cos(a) * 0.35, base[1] + 6 + (elbow[1] - base[1]) * t * 0.55, base[2] + Math.sin(a) * 0.35]); }
  tube(spring, 0.08, M.chrome, { parent: L }, 300, 4);
  [base, elbow, head].forEach((p, i) => cyl(i === 0 ? 1.1 : 0.95, i === 0 ? 1.1 : 0.95, 2.6, blk, { p: [p[0], p[1] + (i === 0 ? 2.4 : 0), p[2]], r: [90, 0, 0], parent: L }));
  // shade: spun metal cone pointing down at the keyboard
  const sh = group('Lamp Shade', L, head); sh.rotation.z = 2.35;
  lathe([[0.9, 0], [1.2, 0.4], [3.4, 4.4], [6.0, 7.4], [6.25, 7.6], [6.0, 7.65], [3.3, 4.6], [1.0, 0.6]], new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), { p: [0, -0.6, 0], parent: sh });
  const bulb = sph(1.6, emis(0xffd29a, 4), { p: [0, 3.6, 0], parent: sh, cast: false, name: 'Desk Lamp Bulb' });
  const light = new THREE.SpotLight(0xffc98a, 0, 120, 0.85, 0.6, 1.6); light.position.set(head[0] + 1, head[1] - 2, head[2] + 2); light.target.position.set(66, 37.6, -148); light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.0004; L.add(light, light.target);
  return { group: L, bulb, light, anchor: new THREE.Vector3(54.2, 63.9, -157.2) };
}

// ---------- office chair ----------
function buildChair(g, M) {
  const C = group('Chair', g, [85, 0, -113]);
  const blk = std(0x141416, { roughness: 0.45, metalness: 0.3 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + Math.PI / 2; const ax = Math.cos(a), az = Math.sin(a);
    const arm = rbox(1.8, 1.4, 14, 0.5, blk, { p: [ax * 7, 3.4, az * 7], parent: C }); arm.rotation.y = -a + Math.PI / 2; arm.rotation.x = 0.08;
    const w = group('', C, [ax * 13.5, 1.3, az * 13.5]); cyl(1.3, 1.3, 1.1, std(0x0c0c0d, { roughness: 0.5 }), { r: [0, 0, 90], parent: w }, 20); box(0.6, 1.8, 1.6, blk, { p: [0, 1.4, 0], parent: w });
  }
  cyl(2.2, 2.6, 2.4, blk, { p: [0, 3.8, 0], parent: C });
  cyl(1.1, 1.1, 10, M.chrome, { p: [0, 10, 0], parent: C });
  cyl(1.6, 1.6, 5, blk, { p: [0, 7, 0], parent: C });
  box(10, 1.5, 12, blk, { p: [0, 20.6, 0], parent: C });
  // seat: cushioned, fabric
  const fab = std(0xffffff, { map: T.fabric([42, 44, 50], 3), roughness: 0.95 });
  rbox(26, 4, 25, 1.8, fab, { p: [0, 23.5, 0], parent: C, name: 'Chair Seat' });
  // backrest: frame + mesh panel, with lumbar curve
  const back = group('Chair Back', C, [0, 37, 13]); back.rotation.x = 6 * D2R;
  const frameShape = roundedRectShape(25, 24, 5); frameShape.holes.push(new THREE.Path(roundedRectShape(22, 21, 4).getPoints(24)));
  const fg = new THREE.ExtrudeGeometry(frameShape, { depth: 1.6, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, curveSegments: 16 }); fg.translate(0, 0, -0.8);
  mesh(fg, blk, { parent: back });
  const meshTex = T.textCanvas(128, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 3; for (let i = -w; i < w * 2; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); } });
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping; meshTex.repeat.set(6, 6); meshTex.colorSpace = THREE.NoColorSpace;
  box(22, 21, 0.2, new THREE.MeshStandardMaterial({ color: 0x1a1b1e, alphaMap: meshTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), { parent: back });
  // spine connecting seat to back
  rbox(3, 18, 1.6, 0.7, blk, { p: [0, 27, 13.5], r: [8, 0, 0], parent: C });
  // armrests
  [-13.5, 13.5].forEach(x => { rbox(1.6, 9, 1.6, 0.6, blk, { p: [x, 28.5, 2], parent: C }); rbox(3.2, 1.4, 11, 0.6, std(0x1c1d20, { roughness: 0.7 }), { p: [x, 33.4, 1], parent: C }); });
  return C;
}

// ---------- seated figure in a hoodie, typing ----------
function buildFigure(g, M) {
  const F = group('Figure', g, [85, 0, -113]);
  const hood = std(0xffffff, { map: T.fabric([44, 46, 52], 4), roughness: 0.95 });
  const pants = std(0xffffff, { map: T.fabric([24, 25, 28], 4), roughness: 0.95 });
  const skin = phys(0xc08b6a, { roughness: 0.55, sheen: 0.3 });
  const cap = (r, l, mat, p, rot, parent = F) => { const m = mesh(new THREE.CapsuleGeometry(r, l, 8, 16), mat, { p, r: rot, parent }); return m; };
  // pelvis + torso (slightly hunched toward the screen)
  cap(7.2, 4, pants, [0, 28, 1], [90, 0, 90]);
  const torso = group('Torso', F, [0, 28, 1]); torso.rotation.x = -10 * D2R;
  const tg = new THREE.LatheGeometry([[0, 0], [7.6, 0.5], [8.6, 6], [9.2, 14], [8.8, 20], [6.5, 24.5], [2.5, 26], [0, 26.2]].map(p => new THREE.Vector2(p[0], p[1])), 40); tg.scale(1.15, 1, 0.78);
  mesh(tg, hood, { p: [0, 0, 0], parent: torso });
  // kangaroo pocket + hem ribbing
  rbox(11, 5, 1, 0.8, hood, { p: [0, 6.5, -6.6], parent: torso });
  cyl(8.9, 8.9, 2.2, std(0xffffff, { map: T.fabric([38, 40, 46], 8), roughness: 1 }), { p: [0, 1, 0], s: [1.15, 1, 0.78], parent: torso });
  // neck + head inside the hood
  cyl(2.4, 2.8, 4, skin, { p: [0, 27.5, -1], parent: torso });
  const head = group('Head', torso, [0, 33.5, -2]);
  const hg = new THREE.SphereGeometry(5.6, 32, 24); hg.scale(0.92, 1.08, 1); mesh(hg, skin, { parent: head });
  mesh(new THREE.SphereGeometry(5.85, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x1a1310, { roughness: 0.9 }), { p: [0, 0.6, 0.6], s: [0.93, 1, 1], parent: head }); // hair
  // hood: open shell around the head, falling onto the shoulders
  const hoodG = new THREE.SphereGeometry(7.6, 40, 28, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.78); hoodG.scale(1, 1.08, 1.12);
  const hoodM = mesh(hoodG, new THREE.MeshStandardMaterial({ map: hood.map, roughness: 0.95, side: THREE.DoubleSide }), { p: [0, 33.8, 0.4], r: [0, 180, 0], parent: torso });
  // headphones over the hood
  mesh(new THREE.TorusGeometry(7.2, 0.6, 10, 40, Math.PI), std(0x1b1c1f, { roughness: 0.4 }), { p: [0, 34.5, -1.6], r: [0, 0, 0], parent: torso });
  [-7.4, 7.4].forEach(x => cyl(2.6, 2.6, 2, std(0x141416, { roughness: 0.4 }), { p: [x, 33.5, -1.6], r: [0, 0, 90], parent: torso }));
  // shoulders + arms reaching to the keyboard (animated)
  const arms = [];
  [-1, 1].forEach(sd => {
    const sh = group('Arm', torso, [sd * 9.3, 21.5, -0.5]);
    sph(4, hood, { parent: sh });
    const upper = group('', sh); upper.rotation.set(50 * D2R, 0, sd * -8 * D2R);
    cap(3.1, 9, hood, [0, -6.5, 0], [0, 0, 0], upper);
    const elbow = group('', upper, [0, -12.5, 0]); elbow.rotation.x = 35 * D2R;
    cap(2.7, 9, hood, [0, -6, 0], [0, 0, 0], elbow);
    cyl(2.9, 2.9, 2, std(0xffffff, { map: T.fabric([38, 40, 46], 8), roughness: 1 }), { p: [0, -11, 0], parent: elbow });
    const hand = group('', elbow, [0, -13.6, 0]);
    rbox(4, 1.6, 4.6, 0.7, skin, { p: [0, -1.2, 0], r: [10, 0, 0], parent: hand });
    arms.push({ sh, upper, elbow, hand, sd });
  });
  // legs: thighs forward along -z on the seat, shins down, sneakers
  [-1, 1].forEach(sd => {
    cap(3.4, 13, pants, [sd * 5, 28.5, -7], [90, 0, 0]);
    cap(2.9, 18, pants, [sd * 5.2, 15, -15.5], [-6, 0, 0]);
    const shoe = group('Shoe', F, [sd * 5.3, 0, -18]);
    rbox(5.2, 2.4, 10, 1.1, std(0xe8e6e0, { roughness: 0.7 }), { p: [0, 1.2, -1.2], parent: shoe });
    rbox(5, 3.2, 8.4, 1.6, std(0x2a2b2f, { roughness: 0.8 }), { p: [0, 3.2, -0.6], parent: shoe });
    box(3.8, 0.3, 4, std(0xc23b2e), { p: [0, 4.8, -1.8], parent: shoe });
  });
  return { group: F, arms, head, torso };
}

// ---------- sleeping cat on the rug ----------
function buildCat(scene, M) {
  const C = group('Cat', scene, [50, 0, 47]);
  const furTex = T.textCanvas(512, 256, (x, w, h) => { x.fillStyle = '#9c9590'; x.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(60,55,52,.55)'; x.beginPath(); const X = i * 38 + T.rr(-6, 6); x.ellipse(X, h / 2, 7, h * 0.48, 0, 0, 7); x.fill(); } const img = x.getImageData(0, 0, w, h); for (let k = 0; k < img.data.length; k += 4) { const n = T.rand() * 26 - 13; img.data[k] += n; img.data[k + 1] += n; img.data[k + 2] += n; } x.putImageData(img, 0, 0); });
  const fur = std(0xffffff, { map: furTex, roughness: 1 });
  const belly = std(0xe9e4dc, { roughness: 1 });
  const body = group('Cat Body', C, [0, 0, 0]);
  const bg = new THREE.SphereGeometry(1, 40, 28); bg.scale(10.5, 4.6, 7.6); const bm = mesh(bg, fur, { p: [0, 4.4, 0], parent: body });
  sph(1, belly, { p: [1, 2.8, 4.2], s: [7.5, 2.4, 3.2], parent: body });
  // head tucked against the body, resting on paws
  const head = group('Cat Head', C, [8.2, 4.2, 3.4]); head.rotation.set(0, -0.5, 0.15);
  const hg = new THREE.SphereGeometry(1, 32, 24); hg.scale(3.9, 3.3, 3.6); mesh(hg, fur, { parent: head });
  sph(1, belly, { p: [1.9, -0.9, 0.2], s: [1.9, 1.5, 2.1], parent: head });
  [-1, 1].forEach(s => { const e = mesh(new THREE.ConeGeometry(1.4, 2.6, 4), fur, { p: [-0.6, 2.9, s * 1.8], r: [s * 18, 0, -12], parent: head }); mesh(new THREE.ConeGeometry(0.9, 1.8, 4), std(0xc9928a, { roughness: 0.9 }), { p: [-0.35, 2.75, s * 1.8], r: [s * 18, 0, -12], parent: head }); });
  [-1, 1].forEach(s => box(0.08, 0.12, 1.1, std(0x111111), { p: [3.3, 0.4, s * 1.2], r: [0, 0, 10], parent: head })); // closed eyes
  sph(0.35, std(0xc98a86), { p: [3.75, -0.3, 0], parent: head });
  // front paws
  [-1.4, 1.4].forEach(dz => sph(1, belly, { p: [10.8, 1.2, 4.2 + dz], s: [2.6, 1.1, 1.3], parent: C }));
  // tail curled around the front
  tube([[-9.5, 2.4, -2], [-10, 1.6, 4], [-5, 1.3, 8.4], [3, 1.2, 8.8], [9, 1.2, 7.4]], 1.25, fur, { parent: C }, 64, 12);
  return { group: C, body: bm };
}

// ---------- 42U server rack with perforated door ----------
function buildRack(scene, M) {
  const R = group('Server Rack', scene, [-12.5, 0, -156]);
  const blk = std(0x111214, { roughness: 0.5, metalness: 0.5 });
  rbox(31, 95, 31, 0.6, blk, { p: [0, 47.5, -0.4], parent: R });
  // door: frame + perforated panel (alpha holes) so the servers read through
  const holes = T.textCanvas(64, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(8 + i * 16 + (j % 2) * 8, 8 + j * 16, 5.2, 0, 7); x.fill(); } });
  holes.colorSpace = THREE.NoColorSpace; holes.wrapS = holes.wrapT = THREE.RepeatWrapping; holes.repeat.set(14, 44);
  const doorPanel = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, alphaMap: holes, alphaTest: 0.5, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide });
  box(27, 89, 0.3, doorPanel, { p: [0, 47.5, 15.4], parent: R, cast: false });
  [[-14.4, 0], [14.4, 0]].forEach(([x]) => box(2.2, 95, 1.4, blk, { p: [x, 47.5, 15.4], parent: R }));
  box(31, 3, 1.4, blk, { p: [0, 1.5, 15.4], parent: R }); box(31, 3, 1.4, blk, { p: [0, 93.5, 15.4], parent: R });
  rbox(1.2, 10, 1.6, 0.5, M.chrome, { p: [12, 50, 16.6], parent: R }); // handle
  // servers inside
  const units = []; const leds = [];
  for (let u = 0; u < 10; u++) {
    const y = 8 + u * 8.4, h = u % 3 === 0 ? 7.6 : 3.6;
    units.push({ p: [0, y, 10], s: [26, h, 8], c: u % 4 === 2 ? 0x2b2d31 : 0x1d1f22 });
    for (let k = 0; k < 4; k++) leds.push({ p: [-10 + k * 1.6, y + h / 2 - 1, 14.2], s: [0.7, 0.7, 0.3], c: [0x3cff7a, 0x3cff7a, 0xffb03c, 0x58a6ff][(u + k) % 4] });
    units.push({ p: [8, y, 14.1], s: [7, h * 0.7, 0.2], c: 0x0d0e10 }); // drive bay
  }
  instBoxes(units, std(0xffffff, { roughness: 0.5, metalness: 0.4 }), R);
  const ledMesh = instBoxes(leds, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), R); ledMesh.castShadow = false;
  // top vent + cable exit
  for (let i = 0; i < 6; i++) box(20, 0.3, 1.2, std(0x050505), { p: [0, 95.05, -10 + i * 3.5], parent: R, cast: false });
  return { group: R, leds: ledMesh, ledCount: leds.length };
}
