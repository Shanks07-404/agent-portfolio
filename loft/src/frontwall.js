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
  lorenz: (x, w, h) => { x.fillStyle = PAPER; x.fillRect(0, 0, w, h); let X = 0.1, Y = 0, Zz = 0; x.strokeStyle = INK; x.lineWidth = 0.8; x.globalAlpha = 0.75; x.beginPath(); for (let i = 0; i < 9000; i++) { const dt = 0.006; const dx = 10 * (Y - X), dy = X * (28 - Zz) - Y, dz = X * Y - 8 / 3 * Zz; X += dx * dt; Y += dy * dt; Zz += dz * dt; const px = w / 2 + X * w * 0.017, py = h * 0.9 - Zz * h * 0.0135; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); x.globalAlpha = 1; x.fillStyle = RED; x.font = `italic ${w * 0.07}px "STIX Two Text", serif`; x.fillText('σ = 10, ρ = 28, β = 8/3', w * 0.08, h * 0.1); },
  fourier: (x, w, h) => { x.fillStyle = '#111620'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(232,163,90,.9)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= w; i++) { let s = 0; for (let k = 1; k < 16; k += 2) s += Math.sin(k * i / w * Math.PI * 4) / k; const y = h / 2 - s * h * 0.3; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.strokeStyle = 'rgba(244,238,223,.35)'; x.lineWidth = 1; let cx = w * 0.16, cy = h / 2; for (let k = 1; k < 8; k += 2) { const r = h * 0.3 / k * 0.9; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); cx += r * 0.7; cy -= r * 0.5; } x.fillStyle = PAPER; x.font = `500 ${h * 0.09}px "Instrument Sans", sans-serif`; x.fillText('Σ sin(kx)/k', w * 0.04, h * 0.92); },
  attention: (x, w, h) => { x.fillStyle = PAPER; x.fillRect(0, 0, w, h); const n = 10, cs = w * 0.07, ox = w * 0.15, oy = h * 0.14; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.exp(-Math.abs(i - j) * 0.6) * 0.8 + T.rand() * 0.2; x.fillStyle = `rgba(194,59,46,${v})`; x.fillRect(ox + j * cs, oy + i * cs, cs - 1, cs - 1); } x.fillStyle = INK; x.font = `${w * 0.11}px "STIX Two Text", serif`; x.fillText('softmax', w * 0.15, h * 0.78); x.font = `italic ${w * 0.065}px "STIX Two Text", serif`; x.fillText('(QKᵀ / √d) V', w * 0.15, h * 0.87); },
  golden: (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); x.strokeStyle = INK; x.lineWidth = 1.2; let s = w * 0.8, X = w * 0.1, Y = h * 0.1 + (h * 0.8 - s * 0.618) / 2; const sq = []; let dir = 0, a = s * 0.618, bx = X, by = Y, bw = s, bh = a; x.strokeRect(bx, by, bw, bh); x.strokeStyle = RED; x.lineWidth = 2.5; x.beginPath(); let cx = X + a, cy = Y + a, r = a; for (let i = 0; i < 8; i++) { const st = Math.PI + i * Math.PI / 2; x.arc(cx, cy, r, st, st + Math.PI / 2); const nr = r * 0.618; const ang = st + Math.PI / 2; cx += Math.cos(ang) * (r - nr); cy += Math.sin(ang) * (r - nr); r = nr; } x.stroke(); x.fillStyle = INK; x.font = `italic ${w * 0.12}px "STIX Two Text", serif`; x.textAlign = 'center'; x.fillText('φ = 1.618…', w / 2, h * 0.92); },
  // Real Madrid supporter: white and gold, no crest (original artwork only)
  madrid: (x, w, h) => { x.fillStyle = '#f7f5ef'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9a227'; x.fillRect(0, h * 0.06, w, h * 0.012); x.fillRect(0, h * 0.92, w, h * 0.012);
    x.strokeStyle = '#1f2a5a'; x.lineWidth = w * 0.008; for (let k = 0; k < 7; k++) { x.globalAlpha = 0.12 + k * 0.03; x.beginPath(); x.ellipse(w / 2, h * 0.58, w * (0.2 + k * 0.045), h * (0.07 + k * 0.016), 0, Math.PI, 2 * Math.PI); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#c9a227'; for (let k = 0; k < 5; k++) { const cx = w * (0.3 + k * 0.1), cy = h * 0.2, r = w * 0.028; x.beginPath(); for (let a = 0; a < 10; a++) { const rr = a % 2 ? r * 0.45 : r, t = -Math.PI / 2 + a * Math.PI / 5; x.lineTo(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr); } x.closePath(); x.fill(); }
    x.fillStyle = '#1f2a5a'; x.textAlign = 'center'; x.font = `600 ${w * 0.16}px "STIX Two Text", serif`; x.fillText('Hala', w / 2, h * 0.4); x.fillText('Madrid', w / 2, h * 0.52);
    const bx = w / 2, by = h * 0.72, br = w * 0.09; x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); x.strokeStyle = '#1f2a5a'; x.lineWidth = w * 0.01; x.stroke(); x.fillStyle = '#1f2a5a'; x.beginPath(); for (let a = 0; a < 5; a++) { const t = -Math.PI / 2 + a * 2 * Math.PI / 5; x.lineTo(bx + Math.cos(t) * br * 0.38, by + Math.sin(t) * br * 0.38); } x.closePath(); x.fill();
    x.fillStyle = '#5a5a66'; x.font = `italic ${w * 0.055}px "STIX Two Text", serif`; x.fillText('a Real Madrid supporter', w / 2, h * 0.86); x.textAlign = 'left'; },
  // markets: a candlestick chart with a moving average
  markets: (x, w, h) => { x.fillStyle = '#0f141c'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(244,238,223,.08)'; x.lineWidth = 1; for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(w * 0.08, h * (0.15 + k * 0.11)); x.lineTo(w * 0.92, h * (0.15 + k * 0.11)); x.stroke(); }
    let v = 0.55, r = T.rand; const n = 22, cw = (w * 0.84) / n, ma = []; const Y = (q) => h * (0.78 - q * 0.55);
    for (let k = 0; k < n; k++) { const o = v; v = Math.max(0.08, Math.min(0.95, v + (Math.sin(k * 0.7) * 0.05 + (r() - 0.42) * 0.09))); const c = v, hi = Math.max(o, c) + r() * 0.04, lo = Math.min(o, c) - r() * 0.04; const up = c >= o, cx = w * 0.08 + k * cw + cw / 2;
      x.strokeStyle = x.fillStyle = up ? '#3fb27f' : '#e0574a'; x.lineWidth = Math.max(1, w * 0.004); x.beginPath(); x.moveTo(cx, Y(hi)); x.lineTo(cx, Y(lo)); x.stroke(); x.fillRect(cx - cw * 0.32, Y(Math.max(o, c)), cw * 0.64, Math.max(2, Math.abs(Y(o) - Y(c)))); ma.push([cx, c]); }
    x.strokeStyle = '#e8a35a'; x.lineWidth = w * 0.007; x.beginPath(); ma.forEach(([cx], k) => { const s5 = ma.slice(Math.max(0, k - 4), k + 1); const m = s5.reduce((a, q) => a + q[1], 0) / s5.length; k ? x.lineTo(cx, Y(m)) : x.moveTo(cx, Y(m)); }); x.stroke();
    x.fillStyle = '#f4eedf'; x.font = `600 ${w * 0.1}px "STIX Two Text", serif`; x.fillText('Markets', w * 0.08, h * 0.12); x.fillStyle = 'rgba(244,238,223,.6)'; x.font = `${w * 0.045}px "Instrument Sans", sans-serif`; x.fillText('price, volume and a 5-day average', w * 0.08, h * 0.9); },
  // puzzles: a sudoku grid and a Rubik's cube
  puzzles: (x, w, h) => { x.fillStyle = '#f4eedf'; x.fillRect(0, 0, w, h); const g = [[5,3,0,0,7,0,0,0,0],[6,0,0,1,9,5,0,0,0],[0,9,8,0,0,0,0,6,0],[8,0,0,0,6,0,0,0,3],[4,0,0,8,0,3,0,0,1],[7,0,0,0,2,0,0,0,6],[0,6,0,0,0,0,2,8,0],[0,0,0,4,1,9,0,0,5],[0,0,0,0,8,0,0,7,9]];
    const S = h * 0.8, ox = w * 0.06, oy = h * 0.1, c = S / 9; x.fillStyle = '#1e2b4a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${c * 0.62}px "STIX Two Text", serif`;
    g.forEach((row, j) => row.forEach((d, i) => { if (d) x.fillText(String(d), ox + i * c + c / 2, oy + j * c + c / 2 + 1); }));
    for (let k = 0; k <= 9; k++) { x.strokeStyle = '#1e2b4a'; x.lineWidth = k % 3 ? 1 : 3; x.beginPath(); x.moveTo(ox + k * c, oy); x.lineTo(ox + k * c, oy + S); x.stroke(); x.beginPath(); x.moveTo(ox, oy + k * c); x.lineTo(ox + S, oy + k * c); x.stroke(); }
    const cx = w * 0.76, cy = h * 0.52, e = h * 0.2, cols = ['#c23b2e', '#f2f2f2', '#2f6fd1', '#f0c419', '#2f9e4f', '#ef7d22'];
    const quad = (pts, col) => { x.fillStyle = col; x.strokeStyle = '#111'; x.lineWidth = 2; x.beginPath(); pts.forEach(([px, py], k) => k ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.fill(); x.stroke(); };
    const u = e / 3; const P = (a, b, q) => [cx + (a - b) * u * 0.866, cy + (a + b) * u * 0.5 - q * u];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) quad([P(a, b, 3), P(a + 1, b, 3), P(a + 1, b + 1, 3), P(a, b + 1, 3)], cols[(a * 3 + b * 2) % 6]); // top
    for (let a = 0; a < 3; a++) for (let q = 0; q < 3; q++) quad([P(a, 3, q), P(a + 1, 3, q), P(a + 1, 3, q + 1), P(a, 3, q + 1)], cols[(a + q * 2 + 1) % 6]); // left
    for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) quad([P(3, b, q), P(3, b + 1, q), P(3, b + 1, q + 1), P(3, b, q + 1)], cols[(b * 2 + q + 3) % 6]); // right
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; },
  // teaching: a chalkboard mid-explanation
  teaching: (x, w, h) => { x.fillStyle = '#23402f'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.04)'; for (let k = 0; k < 40; k++) x.fillRect(T.rand() * w, T.rand() * h, w * 0.2, 2);
    x.fillStyle = 'rgba(244,240,230,.92)'; x.font = `italic ${h * 0.13}px "STIX Two Text", serif`; x.fillText('teach it to learn it', w * 0.07, h * 0.24);
    x.font = `${h * 0.15}px "STIX Two Text", serif`; x.fillText('a² + b² = c²', w * 0.1, h * 0.52); x.font = `${h * 0.11}px "STIX Two Text", serif`; x.fillText('3² + 4² = 25 = 5²', w * 0.1, h * 0.72);
    x.strokeStyle = 'rgba(244,240,230,.85)'; x.lineWidth = 2; x.beginPath(); x.moveTo(w * 0.7, h * 0.85); x.lineTo(w * 0.92, h * 0.85); x.lineTo(w * 0.7, h * 0.45); x.closePath(); x.stroke();
    x.fillStyle = '#e9e4d8'; x.fillRect(w * 0.08, h * 0.88, w * 0.1, h * 0.04); },
  // volleyball and athletics: a ball over the net and the lanes of a track
  // volleyball and athletics: an original spike poster (leaping player, ball, speed lines) over track lanes
  sport: (x, w, h) => { x.fillStyle = '#123b4a'; x.fillRect(0, 0, w, h);
    const bx = w * 0.7, by = h * 0.2; x.save(); x.translate(bx, by); for (let k = 0; k < 26; k++) { const a = -Math.PI * 0.95 + k * 0.075; x.strokeStyle = k % 2 ? 'rgba(244,238,223,.16)' : 'rgba(244,238,223,.07)'; x.lineWidth = w * 0.012; x.beginPath(); x.moveTo(Math.cos(a) * w * 0.08, Math.sin(a) * w * 0.08); x.lineTo(Math.cos(a) * w, Math.sin(a) * w); x.stroke(); } x.restore();
    x.fillStyle = 'rgba(244,238,223,.09)'; for (let j = 0; j < h; j += 7) for (let i = (j / 7) % 2 * 3.5; i < w * 0.5; i += 7) { x.beginPath(); x.arc(i, j, 1.6 * (1 - i / (w * 0.5)), 0, 7); x.fill(); }
    x.fillStyle = '#c23b2e'; x.fillRect(0, h * 0.78, w, h * 0.22); x.strokeStyle = '#f4eedf'; x.lineWidth = Math.max(1.5, h * 0.01); [0.81, 0.975].forEach(yy => { x.beginPath(); x.moveTo(0, h * yy); x.lineTo(w, h * yy); x.stroke(); });
    const nx = w * 0.5; x.strokeStyle = '#f4eedf'; x.lineWidth = w * 0.006; x.beginPath(); x.moveTo(nx, h * 0.78); x.lineTo(nx, h * 0.36); x.stroke(); x.fillStyle = '#f4eedf'; x.fillRect(nx - w * 0.15, h * 0.36, w * 0.3, h * 0.018);
    x.strokeStyle = 'rgba(244,238,223,.55)'; x.lineWidth = 1; for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(nx - w * 0.15, h * (0.36 + k * 0.03)); x.lineTo(nx + w * 0.15, h * (0.36 + k * 0.03)); x.stroke(); }
    // the player: simple shapes, mid-air, hitting arm up and back
    const px = w * 0.34, py = h * 0.34, u = h * 0.06; x.fillStyle = '#f4eedf'; x.strokeStyle = '#f4eedf'; x.lineCap = 'round';
    x.beginPath(); x.arc(px + u * 0.4, py - u * 2.1, u * 0.75, 0, 7); x.fill();
    const limb = (ax, ay, bx2, by2, cx2, cy2, wd) => { x.lineWidth = wd; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx2, by2); x.lineTo(cx2, cy2); x.stroke(); };
    x.lineWidth = u * 1.25; x.beginPath(); x.moveTo(px + u * 0.2, py - u * 1.2); x.lineTo(px - u * 0.3, py + u * 1.4); x.stroke();
    limb(px + u * 0.1, py - u * 0.9, px + u * 1.2, py - u * 2.2, px + u * 2.4, py - u * 3.0, u * 0.5);
    limb(px, py - u * 0.8, px - u * 1.2, py - u * 0.2, px - u * 1.6, py + u * 0.6, u * 0.45);
    limb(px - u * 0.3, py + u * 1.3, px + u * 0.7, py + u * 2.3, px + u * 0.2, py + u * 3.3, u * 0.6);
    limb(px - u * 0.4, py + u * 1.3, px - u * 1.6, py + u * 2.0, px - u * 2.4, py + u * 1.4, u * 0.6);
    const br = h * 0.07, qx = px + u * 3.2, qy = py - u * 3.4; x.fillStyle = '#f0c419'; x.beginPath(); x.arc(qx, qy, br, 0, 7); x.fill(); x.strokeStyle = '#123b4a'; x.lineWidth = 1.5; [0, 2.1, 4.2].forEach(a => { x.beginPath(); x.arc(qx + Math.cos(a) * br * 0.9, qy + Math.sin(a) * br * 0.9, br, a + 2.2, a + 4.1); x.stroke(); });
    x.strokeStyle = 'rgba(240,196,25,.6)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(qx - br * 1.4 - k * 4, qy - br * 0.6 + k * br * 0.6); x.lineTo(qx - br * 3.2 - k * 6, qy - br * 1.6 + k * br * 0.6); x.stroke(); }
    x.lineCap = 'butt'; x.fillStyle = '#f4eedf'; x.font = `italic 700 ${h * 0.15}px "STIX Two Text", serif`; x.textAlign = 'right'; x.fillText('Spike.', w * 0.95, h * 0.68);
    x.textAlign = 'left'; x.font = `600 ${h * 0.07}px "Instrument Sans", sans-serif`; x.fillStyle = '#f4eedf'; x.fillText('volleyball  /  athletics', w * 0.05, h * 0.918); },
};

export const POSTERS = [
  { id: 'euler', x: -69, y: 164, w: 42, h: 58, frame: 'black', title: 'Euler’s identity' },
  { id: 'mandel', x: -14, y: 179, w: 50, h: 65, frame: 'black', title: 'The Mandelbrot set' },
  { id: 'madrid', x: 51, y: 151, w: 58, h: 80, frame: 'oak', title: 'Hala Madrid' },
  { id: 'lorenz', x: 114, y: 189, w: 45, h: 60, frame: 'clip', title: 'The Lorenz attractor' },
  { id: 'fourier', x: 114, y: 116, w: 45, h: 30, frame: 'black', title: 'A square wave from sines' },
  { id: 'markets', x: 171, y: 172, w: 50, h: 60, frame: 'black', title: 'Markets' },
  { id: 'sport', x: 171, y: 104, w: 50, h: 40, frame: 'black', title: 'Volleyball and athletics' },
  { id: 'attention', x: 229, y: 184, w: 42, h: 55, frame: 'oak', title: 'AI: attention, as a heatmap' },
  { id: 'golden', x: 229, y: 119, w: 42, h: 42, frame: 'clip', title: 'The golden ratio' },
  { id: 'teaching', x: -69, y: 104, w: 42, h: 32, frame: 'black', title: 'Teaching' },
  { id: 'puzzles', x: -14, y: 109, w: 50, h: 35, frame: 'black', title: 'Sudoku and the Rubik’s cube' }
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
