// The wall behind the starting camera: a salon-hung poster wall of things I like, and the door out.
import * as THREE from 'three';
import { std, phys, emis, mesh, box, rbox, cyl, sph, group, rod, D2R } from './util.js';
import * as T from './tex.js';

const Z = 264; // inner face of the front wall
const INK = '#1e2b4a', RED = '#c23b2e', PAPER = '#f4eedf';

function poster(w, h, draw) { return T.textCanvas(Math.round(w * 14), Math.round(h * 14), draw); }

// ---- original poster artwork (no third-party designs) ----
const ART = {
  euler: (x, w, h) => { x.fillStyle = INK; x.fillRect(0, 0, w, h); x.fillStyle = PAPER; x.textAlign = 'center'; x.font = `italic ${w * 0.22}px "STIX Two Text", serif`; x.fillText('e', w * 0.28, h * 0.48); x.font = `italic ${w * 0.11}px "STIX Two Text", serif`; x.fillText('iπ', w * 0.42, h * 0.36); x.font = `${w * 0.16}px "STIX Two Text", serif`; x.fillText('+ 1 = 0', w * 0.66, h * 0.48); x.fillStyle = RED; x.fillRect(w * 0.15, h * 0.58, w * 0.7, 3); x.fillStyle = 'rgba(244,238,223,.7)'; x.font = `500 ${w * 0.045}px "Instrument Sans", sans-serif`; x.fillText('FIVE CONSTANTS. ONE LINE.', w / 2, h * 0.68); },
  mandel: (x, w, h) => { const img = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const cr = -2.2 + i / w * 3.0, ci = -1.6 + j / h * 3.2 * (h / w) * (w / h); let zr = 0, zi = 0, n = 0; while (n < 60 && zr * zr + zi * zi < 4) { const t = zr * zr - zi * zi + cr; zi = 2 * zr * zi + ci; zr = t; n++; } const k = (j * w + i) * 4; const v = n === 60 ? 0 : n / 60; img.data[k] = 20 + 230 * Math.pow(v, 0.5); img.data[k + 1] = 30 + 120 * v; img.data[k + 2] = 70 + 60 * (1 - v); img.data[k + 3] = 255; } x.putImageData(img, 0, 0); x.fillStyle = PAPER; x.font = `500 ${w * 0.05}px "Instrument Sans", sans-serif`; x.fillText('z → z² + c', w * 0.08, h * 0.94); },
  moon: (x, w, h) => { x.fillStyle = '#0b0f1a'; x.fillRect(0, 0, w, h); const cx = w / 2, cy = h * 0.4, r = w * 0.34; const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r); g.addColorStop(0, '#e9e4d8'); g.addColorStop(1, '#8e8a80'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,68,64,${T.rr(0.1, 0.3)})`; x.beginPath(); x.arc(cx + T.rr(-r, r) * 0.8, cy + T.rr(-r, r) * 0.8, T.rr(2, r * 0.16), 0, 7); x.fill(); } x.strokeStyle = RED; x.lineWidth = 3; x.beginPath(); x.arc(cx + r * 0.18, cy + r * 0.02, 8, 0, 7); x.stroke(); x.fillStyle = PAPER; x.textAlign = 'center'; x.font = `${w * 0.085}px "STIX Two Text", serif`; x.fillText('Tranquility Base', w / 2, h * 0.82); x.font = `500 ${w * 0.04}px "Instrument Sans", sans-serif`; x.fillStyle = 'rgba(244,238,223,.75)'; x.fillText('0.6741° N · 23.4730° E · 20 JULY 1969', w / 2, h * 0.88); },
  lorenz: (x, w, h) => { x.fillStyle = PAPER; x.fillRect(0, 0, w, h); let X = 0.1, Y = 0, Zz = 0; x.strokeStyle = INK; x.lineWidth = 0.8; x.globalAlpha = 0.75; x.beginPath(); for (let i = 0; i < 9000; i++) { const dt = 0.006; const dx = 10 * (Y - X), dy = X * (28 - Zz) - Y, dz = X * Y - 8 / 3 * Zz; X += dx * dt; Y += dy * dt; Zz += dz * dt; const px = w / 2 + X * w * 0.017, py = h * 0.9 - Zz * h * 0.0135; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); x.globalAlpha = 1; x.fillStyle = RED; x.font = `italic ${w * 0.07}px "STIX Two Text", serif`; x.fillText('σ = 10, ρ = 28, β = 8/3', w * 0.08, h * 0.1); },
  fourier: (x, w, h) => { x.fillStyle = '#111620'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(232,163,90,.9)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= w; i++) { let s = 0; for (let k = 1; k < 16; k += 2) s += Math.sin(k * i / w * Math.PI * 4) / k; const y = h / 2 - s * h * 0.3; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.strokeStyle = 'rgba(244,238,223,.35)'; x.lineWidth = 1; let cx = w * 0.16, cy = h / 2; for (let k = 1; k < 8; k += 2) { const r = h * 0.3 / k * 0.9; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); cx += r * 0.7; cy -= r * 0.5; } x.fillStyle = PAPER; x.font = `500 ${h * 0.09}px "Instrument Sans", sans-serif`; x.fillText('Σ sin(kx)/k', w * 0.04, h * 0.92); },
  hohmann: (x, w, h) => { x.fillStyle = '#10141f'; x.fillRect(0, 0, w, h); const cx = w / 2, cy = h * 0.42; x.fillStyle = '#e8a35a'; x.beginPath(); x.arc(cx, cy, w * 0.05, 0, 7); x.fill(); x.strokeStyle = 'rgba(244,238,223,.5)'; x.lineWidth = 1.5; [0.2, 0.36].forEach(r => { x.beginPath(); x.arc(cx, cy, w * r, 0, 7); x.stroke(); }); x.strokeStyle = RED; x.setLineDash([6, 5]); x.lineWidth = 2.5; x.beginPath(); x.ellipse(cx - w * 0.08, cy, w * 0.28, w * 0.265, 0, Math.PI, Math.PI * 2); x.stroke(); x.setLineDash([]); x.fillStyle = '#6fa8dc'; x.beginPath(); x.arc(cx - w * 0.2, cy, 6, 0, 7); x.fill(); x.fillStyle = '#d0703c'; x.beginPath(); x.arc(cx + w * 0.36, cy, 5, 0, 7); x.fill(); x.fillStyle = PAPER; x.textAlign = 'center'; x.font = `${w * 0.09}px "STIX Two Text", serif`; x.fillText('Hohmann', w / 2, h * 0.84); x.font = `500 ${w * 0.04}px "Instrument Sans", sans-serif`; x.fillText('EARTH → MARS · 259 DAYS', w / 2, h * 0.9); },
  attention: (x, w, h) => { x.fillStyle = PAPER; x.fillRect(0, 0, w, h); const n = 10, cs = w * 0.07, ox = w * 0.15, oy = h * 0.14; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.exp(-Math.abs(i - j) * 0.6) * 0.8 + T.rand() * 0.2; x.fillStyle = `rgba(194,59,46,${v})`; x.fillRect(ox + j * cs, oy + i * cs, cs - 1, cs - 1); } x.fillStyle = INK; x.font = `${w * 0.11}px "STIX Two Text", serif`; x.fillText('softmax', w * 0.15, h * 0.78); x.font = `italic ${w * 0.065}px "STIX Two Text", serif`; x.fillText('(QKᵀ / √d) V', w * 0.15, h * 0.87); },
  golden: (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); x.strokeStyle = INK; x.lineWidth = 1.2; let s = w * 0.8, X = w * 0.1, Y = h * 0.1 + (h * 0.8 - s * 0.618) / 2; const sq = []; let dir = 0, a = s * 0.618, bx = X, by = Y, bw = s, bh = a; x.strokeRect(bx, by, bw, bh); x.strokeStyle = RED; x.lineWidth = 2.5; x.beginPath(); let cx = X + a, cy = Y + a, r = a; for (let i = 0; i < 8; i++) { const st = Math.PI + i * Math.PI / 2; x.arc(cx, cy, r, st, st + Math.PI / 2); const nr = r * 0.618; const ang = st + Math.PI / 2; cx += Math.cos(ang) * (r - nr); cy += Math.sin(ang) * (r - nr); r = nr; } x.stroke(); x.fillStyle = INK; x.font = `italic ${w * 0.12}px "STIX Two Text", serif`; x.textAlign = 'center'; x.fillText('φ = 1.618…', w / 2, h * 0.92); },
  life: (x, w, h) => { x.fillStyle = '#0d1117'; x.fillRect(0, 0, w, h); const c = w / 20; const glider = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]; for (let g = 0; g < 4; g++) glider.forEach(([a, b]) => { x.fillStyle = g === 3 ? '#3cff7a' : `rgba(60,255,122,${0.15 + g * 0.2})`; x.fillRect((a + 2 + g * 4) * c, (b + 2 + g * 1.5) * c, c - 2, c - 2); }); x.fillStyle = PAPER; x.font = `500 ${h * 0.09}px "Instrument Sans", sans-serif`; x.fillText('B3/S23', w * 0.06, h * 0.9); },
  podiums: (x, w, h) => { x.fillStyle = RED; x.fillRect(0, 0, w, h); x.fillStyle = PAPER; x.textAlign = 'center'; x.font = `${h * 0.36}px "STIX Two Text", serif`; x.fillText('5', w * 0.22, h * 0.62); x.textAlign = 'left'; x.font = `${h * 0.12}px "STIX Two Text", serif`; x.fillText('podiums,', w * 0.38, h * 0.42); x.fillText('4 of them first', w * 0.38, h * 0.58); x.font = `500 ${h * 0.065}px "Instrument Sans", sans-serif`; x.fillText('HACKATHONS · 2024–2026', w * 0.38, h * 0.74); }
};

export const POSTERS = [
  { id: 'euler', x: -69, y: 164, w: 42, h: 58, frame: 'black', title: 'Euler’s identity' },
  { id: 'mandel', x: -14, y: 179, w: 50, h: 65, frame: 'black', title: 'The Mandelbrot set' },
  { id: 'moon', x: 51, y: 151, w: 58, h: 80, frame: 'oak', title: 'Tranquility Base, 1969' },
  { id: 'lorenz', x: 114, y: 189, w: 45, h: 60, frame: 'clip', title: 'The Lorenz attractor' },
  { id: 'fourier', x: 114, y: 116, w: 45, h: 30, frame: 'black', title: 'A square wave from sines' },
  { id: 'hohmann', x: 171, y: 161, w: 50, h: 68, frame: 'black', title: 'A Hohmann transfer to Mars' },
  { id: 'attention', x: 229, y: 184, w: 42, h: 55, frame: 'oak', title: 'Attention, as a heatmap' },
  { id: 'golden', x: 229, y: 119, w: 42, h: 42, frame: 'clip', title: 'The golden ratio' },
  { id: 'life', x: -69, y: 104, w: 42, h: 32, frame: 'black', title: 'Conway’s Game of Life' },
  { id: 'podiums', x: -14, y: 109, w: 50, h: 35, frame: 'black', title: 'Five hackathon podiums' }
];

export function buildFrontWall(scene, M) {
  const P = group('Posters', scene);
  const black = std(0x121214, { roughness: 0.45, metalness: 0.2 });
  const oak = std(0xffffff, { map: T.wood([150, 108, 66], 1, 256, 64), roughness: 0.55 });
  const glass = phys(0xffffff, { transparent: true, opacity: 0.07, roughness: 0.04, depthWrite: false });
  POSTERS.forEach(p => {
    const g = group(p.title, P, [p.x, p.y, Z]); g.rotation.y = Math.PI;
    const tex = poster(p.w, p.h, ART[p.id]);
    if (p.frame === 'clip') {
      box(p.w, p.h, 0.08, std(0xffffff, { map: tex, roughness: 0.85 }), { p: [0, 0, 0.3], parent: g, cast: false });
      [-p.w * 0.32, p.w * 0.32].forEach(cx => { box(2.4, 1.6, 0.6, black, { p: [cx, p.h / 2 - 0.4, 0.7], parent: g }); });
      rod([-p.w * 0.32, p.h / 2 + 0.6, 0.6], [-p.w * 0.32, p.h / 2 + 3, 0.2], 0.15, M.chrome, g, 6); rod([p.w * 0.32, p.h / 2 + 0.6, 0.6], [p.w * 0.32, p.h / 2 + 3, 0.2], 0.15, M.chrome, g, 6);
    } else {
      const fm = p.frame === 'oak' ? oak : black; const b = 1.4, mat = 3;
      box(p.w + mat * 2, p.h + mat * 2, 0.3, std(0xf6f2ea, { roughness: 0.9 }), { p: [0, 0, 0.4], parent: g, cast: false });
      box(p.w, p.h, 0.05, std(0xffffff, { map: tex, roughness: 0.8 }), { p: [0, 0, 0.6], parent: g, cast: false });
      const W = p.w + mat * 2 + b * 2, H = p.h + mat * 2 + b * 2;
      box(W, b, 1.8, fm, { p: [0, H / 2 - b / 2, 0.9], parent: g }); box(W, b, 1.8, fm, { p: [0, -H / 2 + b / 2, 0.9], parent: g });
      box(b, H, 1.8, fm, { p: [W / 2 - b / 2, 0, 0.9], parent: g }); box(b, H, 1.8, fm, { p: [-W / 2 + b / 2, 0, 0.9], parent: g });
      box(W - b, H - b, 0.05, glass, { p: [0, 0, 1.75], parent: g, cast: false, recv: false });
    }
  });
  // ceiling track with wall-washer heads + one area light grazing the wall
  box(300, 1.6, 2.4, black, { p: [80, 300, 240], parent: P });
  for (let i = 0; i < 6; i++) { const x = -40 + i * 48; const h = group('Track Head', P, [x, 298, 240]); cyl(1.4, 1.8, 6, black, { p: [0, -4, 1.2], r: [-35, 0, 0], parent: h }); cyl(1.3, 1.3, 0.2, emis(0xffe2b8, 3, { toneMapped: false }), { p: [0, -6.4, 3.1], r: [-35, 0, 0], parent: h, cast: false }); }
  const wash = new THREE.RectAreaLight(0xffdcae, 0, 300, 10); wash.position.set(80, 250, 250); wash.lookAt(80, 140, 264); P.add(wash);

  // ---- the door: oak slab in a steel frame, frosted glass strip, lever handle, light leaking under it ----
  const D = group('Door', scene, [-140, 0, Z]); D.rotation.y = Math.PI;
  const steel = std(0x1a1b1e, { metalness: 0.6, roughness: 0.4 });
  box(4, 112, 4, steel, { p: [-25, 56, 1], parent: D }); box(4, 112, 4, steel, { p: [25, 56, 1], parent: D }); box(54, 4, 4, steel, { p: [0, 110, 1], parent: D });
  const doorTex = T.wood([118, 82, 50], 1, 256, 1024); doorTex.repeat.set(1, 1);
  const slab = rbox(46, 106, 2.6, 0.3, std(0xffffff, { map: doorTex, roughness: 0.5 }), { p: [0, 53.2, 1.6], parent: D });
  // frosted vision strip lit from the corridor
  box(6, 56, 0.4, new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffd9a8, emissiveIntensity: 0.9, roughness: 0.3 }), { p: [-12, 62, 3.0], parent: D, cast: false, name: 'Door Glass' });
  box(7.4, 57.4, 0.6, steel, { p: [-12, 62, 2.8], parent: D });
  // lever handle + rose + deadbolt + kick plate + hinges
  cyl(1.6, 1.6, 0.6, M.chrome, { p: [17, 50, 3.1], r: [90, 0, 0], parent: D });
  rbox(9, 1.2, 1.2, 0.5, M.chrome, { p: [13.5, 50, 4.4], parent: D });
  cyl(1.2, 1.2, 0.6, M.chrome, { p: [17, 60, 3.1], r: [90, 0, 0], parent: D });
  box(42, 9, 0.2, std(0x9a9da2, { metalness: 0.9, roughness: 0.35 }), { p: [0, 5.5, 3.0], parent: D, cast: false });
  [20, 53, 86].forEach(y => box(1, 7, 1.4, M.chrome, { p: [-23.4, y, 2.6], parent: D }));
  // warm corridor light leaking under the door
  const leak = new THREE.Mesh(new THREE.PlaneGeometry(46, 18), new THREE.MeshBasicMaterial({ map: T.textCanvas(64, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,200,140,.55)'); g.addColorStop(1, 'rgba(255,200,140,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  leak.rotation.x = -Math.PI / 2; leak.rotation.z = Math.PI; leak.position.set(0, 0.15, 10); D.add(leak);
  // doormat, light switch, a pair of sneakers
  rbox(40, 0.8, 22, 0.3, std(0xffffff, { map: T.fabric([70, 58, 44], 6), roughness: 1 }), { p: [0, 0.4, 16], parent: D, cast: false });
  rbox(5, 8, 0.6, 0.6, std(0xeeeae2, { roughness: 0.6 }), { p: [34, 58, 0.4], parent: D }); box(1.6, 2.6, 0.5, std(0xd8d3c8), { p: [34, 58, 0.8], parent: D });
  [[-30, 14, 0.3], [-23, 15, -0.2]].forEach(([x, z, r]) => { const s = group('Sneaker', D, [x, 0, z]); s.rotation.y = r; rbox(5.2, 2.4, 10.5, 1.1, std(0xe8e6e0, { roughness: 0.7 }), { p: [0, 1.2, 0], parent: s }); rbox(5, 3.6, 8, 1.6, std(0x2a2b2f, { roughness: 0.8 }), { p: [0, 3.4, 0.6], parent: s }); box(3.8, 0.3, 3.6, std(0xc23b2e), { p: [0, 5.2, -0.6], parent: s }); });
  return { posters: P, door: D, wash };
}
