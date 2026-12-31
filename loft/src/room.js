// Room shell, window, city, sky, mezzanine and stairs. Positions follow the Spline scene digest.
import * as THREE from 'three';
import { std, phys, emis, mesh, box, rbox, cyl, sph, lathe, tube, group, rod, extrude, instBoxes, D2R } from './util.js';
import * as T from './tex.js';

export const ROOM = { x0: -227, x1: 292, z0: -176, z1: 264, h: 400 };
export const WIN = { x0: 40, x1: 265, y0: 20, y1: 380, z: -176 };

const skirtMat = () => std(0x18181a, { roughness: 0.6 });
export function buildRoom(scene, M) {
  const root = group('Room', scene);

  // ---------- floor: polished concrete ----------
  const con = T.concrete();
  con.map.repeat.set(4, 3.4); con.roughnessMap.repeat.set(4, 3.4);
  const floorMat = std(0x8a8a8f, { map: con.map, roughnessMap: con.roughnessMap, roughness: 0.55, metalness: 0.0, envMapIntensity: 0.6 });
  box(ROOM.x1 - ROOM.x0, 2, ROOM.z1 - ROOM.z0, floorMat, { p: [(ROOM.x0 + ROOM.x1) / 2, -1, (ROOM.z0 + ROOM.z1) / 2], parent: root, cast: false, name: 'Floor' });

  // ---------- brick walls ----------
  const bk = T.brick();
  const brickMat = (w, h) => { const m = T.release(bk.map.clone()), n = T.release(bk.normalMap.clone()); const rx = w / 86, ry = h / 104; m.repeat.set(rx, ry); n.repeat.set(rx, ry); m.needsUpdate = n.needsUpdate = true; return std(0xffffff, { map: m, normalMap: n, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.92 }); };
  // back wall pieces around the window opening
  const bw = (x0, x1, y0, y1) => box(x1 - x0, y1 - y0, 4, brickMat(x1 - x0, y1 - y0), { p: [(x0 + x1) / 2, (y0 + y1) / 2, ROOM.z0 - 2], parent: root, cast: false });
  bw(ROOM.x0, WIN.x0, 0, ROOM.h); bw(WIN.x1, ROOM.x1, 0, ROOM.h); bw(WIN.x0, WIN.x1, 0, WIN.y0); bw(WIN.x0, WIN.x1, WIN.y1, ROOM.h);
  box(4, ROOM.h, ROOM.z1 - ROOM.z0, brickMat(ROOM.z1 - ROOM.z0, ROOM.h), { p: [ROOM.x0 - 2, ROOM.h / 2, (ROOM.z0 + ROOM.z1) / 2], parent: root, cast: false, name: 'Left Wall' });
  // right wall: painted plaster, dark warm grey
  const plaster = std(0x4a4a4e, { roughness: 0.95, roughnessMap: T.noiseRough(30, 180, 250), bumpMap: T.noiseRough(6, 0, 255), bumpScale: 0.4 });
  box(4, ROOM.h, ROOM.z1 - ROOM.z0, plaster, { p: [ROOM.x1 + 2, ROOM.h / 2, (ROOM.z0 + ROOM.z1) / 2], parent: root, cast: false, name: 'Right Wall' });
  box(ROOM.x1 - ROOM.x0, ROOM.h, 4, brickMat(ROOM.x1 - ROOM.x0, ROOM.h), { p: [(ROOM.x0 + ROOM.x1) / 2, ROOM.h / 2, ROOM.z1 + 2], parent: root, cast: false, name: 'Front Wall' });
  box(ROOM.x1 - ROOM.x0, 8, 3, skirtMat(), { p: [(ROOM.x0 + ROOM.x1) / 2, 4, ROOM.z1 - 1.5], parent: root });

  // ---------- ceiling: board-formed concrete + steel I-beams + duct ----------
  const ceilMat = std(0x1d1d20, { roughness: 0.95, bumpMap: T.noiseRough(10, 0, 255), bumpScale: 0.5 });
  box(ROOM.x1 - ROOM.x0, 2, ROOM.z1 - ROOM.z0, ceilMat, { p: [(ROOM.x0 + ROOM.x1) / 2, ROOM.h + 1, (ROOM.z0 + ROOM.z1) / 2], parent: root, cast: false });
  const steel = M.steelDark;
  const ibeam = [[-6.5, -5.5], [6.5, -5.5], [6.5, -4.3], [0.8, -4.3], [0.8, 4.3], [6.5, 4.3], [6.5, 5.5], [-6.5, 5.5], [-6.5, 4.3], [-0.8, 4.3], [-0.8, -4.3], [-6.5, -4.3]];
  [-125, -25, 75, 175].forEach(z => { const m = extrude(ibeam.map(([a, b]) => [a, b]), ROOM.x1 - ROOM.x0, steel, { p: [(ROOM.x0 + ROOM.x1) / 2, 394.5, z], r: [0, 90, 0], parent: root }, 0.1); m.rotation.set(0, Math.PI / 2, 0); });
  // spiral duct along z with hangers
  const duct = cyl(9, 9, ROOM.z1 - ROOM.z0 - 20, std(0x6b6e72, { metalness: 0.9, roughness: 0.35 }), { p: [215, 372, 44], r: [90, 0, 0], parent: root });
  for (let z = -160; z < 260; z += 18) cyl(9.25, 9.25, 0.6, std(0x55585c, { metalness: 0.9, roughness: 0.4 }), { p: [215, 372, z], r: [90, 0, 0], parent: root });
  for (let z = -140; z < 260; z += 70) { rod([207, 372, z], [207, 394, z], 0.3, steel, root); rod([223, 372, z], [223, 394, z], 0.3, steel, root); }
  // exposed conduit with junction boxes on the left wall
  const cond = std(0x8c8f94, { metalness: 0.85, roughness: 0.35 });
  rod([-224.5, 330, -170], [-224.5, 330, 250], 0.7, cond, root); rod([-224.5, 330, 120], [-224.5, 240, 120], 0.7, cond, root);
  rbox(2.5, 6, 6, 0.4, cond, { p: [-225, 236, 120], parent: root });

  // ---------- skirting ----------
  const skirt = std(0x18181a, { roughness: 0.6 });
  box(3, 8, ROOM.z1 - ROOM.z0, skirt, { p: [ROOM.x0 + 1.5, 4, (ROOM.z0 + ROOM.z1) / 2], parent: root });
  box(WIN.x0 - ROOM.x0, 8, 3, skirt, { p: [(ROOM.x0 + WIN.x0) / 2, 4, ROOM.z0 + 1.5], parent: root });

  // ---------- rug ----------
  const rugMat = std(0xffffff, { map: T.rug(), roughness: 1, bumpMap: T.noiseRough(3, 0, 255), bumpScale: 0.6 });
  rbox(160, 0.8, 110, 0.35, rugMat, { p: [20, 0.4, 30], parent: root, cast: false, name: 'Rug' });

  buildWindow(root, M);
  buildMezzanine(root, M);
  buildStairs(root, M);
  return root;
}

// ---------- steel-framed factory window + sill ----------
function buildWindow(root, M) {
  const g = group('Window', root);
  const frame = std(0x16171a, { metalness: 0.6, roughness: 0.45 });
  [40, 96.25, 152.5, 208.75, 265].forEach(x => box(3.5, 363, 6, frame, { p: [x, 200, WIN.z], parent: g }));
  [20, 92, 164, 236, 308, 380].forEach(y => box(225, 3.5, 5, frame, { p: [152.5, y, WIN.z], parent: g }));
  // thin glazing bars (each big pane split in 2x2 like old factory glazing)
  const bar = std(0x16171a, { metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 4; i++) { const x = 68.1 + i * 56.25; box(1.2, 360, 2.4, bar, { p: [x, 200, WIN.z + 0.4], parent: g, cast: false }); }
  for (let j = 0; j < 5; j++) { const y = 56 + j * 72; box(225, 1.2, 2.4, bar, { p: [152.5, y, WIN.z + 0.4], parent: g, cast: false }); }
  // glass: faint reflection, lets the city through
  const glass = phys(0x9fb4c8, { roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.08, envMapIntensity: 1.2, depthWrite: false });
  box(225, 360, 0.3, glass, { p: [152.5, 200, WIN.z - 0.6], parent: g, cast: false, recv: false });
  // interior sill ledge
  rbox(229, 2.2, 10, 0.4, std(0x5f5d5a, { roughness: 0.7 }), { p: [152.5, 21, WIN.z + 3], parent: g });
  // window latch handles on alternate panes
  const brass = M.brass;
  [[124, 128], [180, 200], [236, 128]].forEach(([x, y]) => { rbox(1.2, 5, 1, 0.3, brass, { p: [x, y, WIN.z + 3.3], parent: g }); });
}

// ---------- mezzanine: steel frame, oak deck, railings ----------
function buildMezzanine(root, M) {
  const g = group('Mezzanine', root);
  const steel = M.steelDark;
  const x0 = -225, x1 = -30, z0 = -175, z1 = -60, top = 150;
  // perimeter C-channel (shown as deep beams) + joists
  box(x1 - x0, 9, 3, steel, { p: [(x0 + x1) / 2, top - 8.5, z1 - 1.5], parent: g });
  box(3, 9, z1 - z0, steel, { p: [x1 - 1.5, top - 8.5, (z0 + z1) / 2], parent: g });
  for (let x = x0 + 18; x < x1; x += 24) box(2, 6, z1 - z0 - 3, steel, { p: [x, top - 7, (z0 + z1) / 2], parent: g });
  // oak planks
  const deckTex = T.wood([128, 88, 52], 8, 1024, 512); deckTex.repeat.set(2, 1);
  const deck = std(0xffffff, { map: deckTex, roughness: 0.55 });
  box(x1 - x0, 3, z1 - z0, deck, { p: [(x0 + x1) / 2, top - 1.5, (z0 + z1) / 2], parent: g, name: 'Mezzanine Deck' });
  // nosing strip
  box(x1 - x0, 1.2, 1.4, M.steelDark, { p: [(x0 + x1) / 2, top + 0.2, z1 + 0.4], parent: g });
  // posts with base plates
  [[-33, -172], [-33, -63]].forEach(([x, z]) => { box(4, top - 4, 4, steel, { p: [x, (top - 4) / 2, z], parent: g }); box(10, 0.8, 10, steel, { p: [x, 0.4, z], parent: g }); [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]].forEach(([a, b]) => cyl(0.5, 0.5, 0.8, M.chrome, { p: [x + a, 1, z + b], parent: g }, 8)); });
  // railings (side along x=-30.5, front along z=-60.5, opening for the stairs at x<-175)
  const rail = std(0x111214, { metalness: 0.7, roughness: 0.4 });
  const H = 48;
  const side = (a, b) => { rod(a, b, 0.9, rail, g); };
  side([-30.5, top + H, -173], [-30.5, top + H, -61]);
  side([-31, top + H, -60.5], [-175, top + H, -60.5]);
  [-165, -138, -111, -84].forEach(z => box(1.6, H, 1.6, rail, { p: [-30.5, top + H / 2, z], parent: g }));
  [-58, -81, -104, -127, -150, -173].forEach(x => box(1.6, H, 1.6, rail, { p: [x, top + H / 2, -60.5], parent: g }));
  box(1.6, H, 1.6, rail, { p: [-30.5, top + H / 2, -60.5], parent: g });
  // three tensioned cables between posts (industrial)
  const cable = std(0x9a9da2, { metalness: 0.9, roughness: 0.3 });
  [12, 24, 36].forEach(h => { rod([-30.5, top + h, -173], [-30.5, top + h, -61], 0.25, cable, g, 6); rod([-31, top + h, -60.5], [-173, top + h, -60.5], 0.25, cable, g, 6); });
}

// ---------- open-tread steel stair ----------
function buildStairs(root, M) {
  const g = group('Stairs', root);
  const steel = M.steelDark;
  const treadTex = T.wood([118, 80, 48], 1, 512, 128);
  const tread = std(0xffffff, { map: treadTex, roughness: 0.6 });
  for (let i = 0; i < 15; i++) {
    const y = 9 + i * 10, z = 85 - i * 10;
    rbox(46, 2.4, 11, 0.5, tread, { p: [-200, y, z], parent: g });
    // tread brackets
    box(2, 4, 9, steel, { p: [-222.5, y - 2.5, z], parent: g }); box(2, 4, 9, steel, { p: [-177.5, y - 2.5, z], parent: g });
  }
  // stringers: flat plates at 45°
  const len = 212; [-224.5, -175.5].forEach(x => { const m = box(2, 14, len, steel, { p: [x, 76, 15], parent: g }); m.rotation.x = 45 * D2R; });
  // handrail with brackets
  const hr = std(0x111214, { metalness: 0.7, roughness: 0.35 });
  rod([-175, 46, 92], [-175, 196, -58], 0.9, hr, g);
  for (let i = 0; i < 6; i++) { const t = i / 5; const y = 30 + t * 150, z = 92 - t * 150; rod([-175, y - 2, z], [-175, y + 15, z], 0.6, hr, g); }
}

// ---------- the city behind the window ----------
export function buildCity(scene, M) {
  const g = group('City', scene);
  // sky dome gradient
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x05070f) }, mid: { value: new THREE.Color(0x0d1730) }, hor: { value: new THREE.Color(0x2a2a3e) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, mid, hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(hor, mid, smoothstep(-0.05, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h)); gl_FragColor = vec4(c, 1.); }'
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat); sky.position.set(150, 0, -200); g.add(sky);
  // stars
  const sg = new THREE.BufferGeometry(); const sp = [];
  for (let i = 0; i < 700; i++) { const a = T.rr(-1.2, 1.2), b = T.rr(0.08, 0.9); const r = 1300; sp.push(150 + Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, -200 - Math.cos(a) * Math.cos(b) * r); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false })); g.add(stars);
  // moon with maria
  const moonTex = T.textCanvas(512, 256, (x, w, h) => { x.fillStyle = '#dcd8cc'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const r = T.rr(2, i < 18 ? 46 : 10); x.fillStyle = `rgba(90,88,84,${T.rr(0.08, i < 18 ? 0.35 : 0.25)})`; x.beginPath(); x.arc(T.rand() * w, T.rr(0.15, 0.85) * h, r, 0, 7); x.fill(); } });
  const moon = sph(20, new THREE.MeshBasicMaterial({ map: moonTex, color: 0xfff6e6, fog: false }), { p: [270, 245, -600], parent: g, cast: false, recv: false }); moon.rotation.y = 2.2;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.textCanvas(256, 256, (x, w) => { const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,245,220,.55)'); gr.addColorStop(0.25, 'rgba(200,210,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.set(180, 180, 1); halo.position.set(270, 245, -605); g.add(halo);

  // towers: facade texture with lit windows
  const towers = [[433.4, 31.7, -546.2, 56.7, 143.4, 34.5], [409.1, 98.5, -370.2, 58.4, 277, 40.8], [389.4, 40.5, -399.6, 28.1, 161.1, 43.8], [369.2, 3.9, -340.3, 59.8, 87.8, 28.8], [349.7, 72.9, -569.6, 27.8, 225.9, 31.1], [327.7, 86.5, -436.9, 34.6, 253, 30.3], [304.7, -3.5, -480, 62.3, 73.1, 43.5], [276.7, 90.3, -391.5, 29.6, 260.5, 42.6], [257.7, 89.6, -413.2, 45.2, 259.2, 29.5], [234.5, 94.7, -447.9, 27.6, 269.4, 32.1], [213, 26.5, -457.7, 43.9, 133, 54.3], [191, 29.5, -498.1, 61.7, 139, 32.9], [171.9, 102.9, -537, 33, 285.7, 42.6], [145.2, 65.8, -473.7, 52.5, 211.6, 37.3], [128.7, 69, -332.4, 52, 218, 35.9], [108.7, 97.8, -399.2, 48.2, 275.6, 44.3], [81.8, 109.5, -498.4, 49.1, 298.9, 48.5], [60.3, 93.2, -403.8, 33.8, 266.3, 52.5], [41.9, 73.9, -463.4, 26.7, 227.8, 25], [12.6, 86.7, -431, 62.5, 253.4, 53.4], [-2.8, 28.7, -550.4, 44, 137.4, 47.1], [-22.2, 77.2, -456.7, 56.3, 234.4, 32.6], [-45.5, 8.2, -404.2, 48.2, 96.3, 36.8], [-66.7, 95.2, -363.9, 61.2, 270.4, 54.1], [-87.3, 16.8, -468.9, 26.9, 113.6, 32.8], [-110.3, 64.1, -559.6, 43.4, 208.2, 37]];
  // each tower gets a night facade (lit windows) and a day facade (concrete + sky-reflecting glass) with the same grid
  const facade = (w, h, i) => {
    const cols = Math.max(3, Math.round(w / 7)), rows = Math.max(6, Math.round(h / 9));
    const cells = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ r, c, lit: T.rand() < 0.15, warm: T.rand() < 0.8, a: T.rr(0.4, 0.9), g: T.rand() });
    const tone = [[188, 186, 182], [168, 172, 178], [205, 196, 182], [150, 156, 166]][i % 4];
    const night = T.textCanvas(256, 512, (x, W, H) => { const cw = W / cols, ch = H / rows; x.fillStyle = '#0b0e18'; x.fillRect(0, 0, W, H);
      cells.forEach(k => { x.fillStyle = k.lit ? (k.warm ? `rgba(255,${190 | 0},${120},${0.7 + k.g * 0.3})` : 'rgba(170,200,255,.85)') : `rgba(30,38,56,${k.a})`; x.fillRect(k.c * cw + cw * 0.18, k.r * ch + ch * 0.2, cw * 0.64, ch * 0.55); });
      x.fillStyle = 'rgba(0,0,0,.35)'; for (let c = 0; c <= cols; c++) x.fillRect(c * cw - 1, 0, 2, H); });
    const day = T.textCanvas(256, 512, (x, W, H) => { const cw = W / cols, ch = H / rows; x.fillStyle = `rgb(${tone.join(',')})`; x.fillRect(0, 0, W, H);
      const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#9cc0e4'); sky.addColorStop(1, '#4a6688');
      cells.forEach(k => { x.fillStyle = sky; x.globalAlpha = 0.75 + k.g * 0.25; x.fillRect(k.c * cw + cw * 0.18, k.r * ch + ch * 0.2, cw * 0.64, ch * 0.55); }); x.globalAlpha = 1;
      x.fillStyle = 'rgba(0,0,0,.12)'; for (let c = 0; c <= cols; c++) x.fillRect(c * cw - 1, 0, 2, H); for (let r = 0; r <= rows; r++) x.fillRect(0, r * ch - 1, W, 1); });
    return { night, day };
  };
  const towerMats = [];
  towers.forEach(([x, y, z, w, h, d], i) => {
    const fx = facade(w, h, i);
    const mat = new THREE.MeshStandardMaterial({ color: 0x10131c, emissive: 0xffffff, emissiveMap: fx.night, emissiveIntensity: 0.75, map: fx.night, roughness: 0.8, metalness: 0.2 });
    towerMats.push({ mat, ...fx });
    const m = box(w, h, d, mat, { p: [x, y, z], parent: g, cast: false, recv: false });
    // roof gear: water tank or antenna
    if (i % 3 === 0) cyl(4, 4, 7, std(0x1a1d26), { p: [x + w * 0.2, y + h / 2 + 3.5, z], parent: g, cast: false });
    if (i % 4 === 1) { rod([x, y + h / 2, z], [x, y + h / 2 + 22, z], 0.4, std(0x222), g); sph(0.9, emis(0xff2a2a, 6), { p: [x, y + h / 2 + 22.5, z], parent: g, cast: false, name: 'Aircraft Light' }); }
  });
  // street glow far below
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1200, 300), new THREE.MeshBasicMaterial({ map: T.textCanvas(64, 256, (x, w, h) => { const gr = x.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,150,80,.45)'); gr.addColorStop(0.5, 'rgba(120,90,120,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.position.set(150, -60, -330); g.add(glow);
  // the sun: a bright disc with a soft bloom, only by day
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.textCanvas(256, 256, (x, w) => { const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,245,1)'); gr.addColorStop(0.12, 'rgba(255,246,220,1)'); gr.addColorStop(0.2, 'rgba(255,220,170,.45)'); gr.addColorStop(1, 'rgba(255,200,150,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  sun.scale.set(260, 260, 1); g.add(sun);
  return { group: g, stars, skyMat, moon, halo, towerMats, glow, sun };
}
