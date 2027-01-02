// Procedural textures drawn on canvas at load time. No image files needed.
import * as THREE from 'three';

let seed = 1337;
export const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const rr = (a, b) => a + (b - a) * rand();

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// value noise 2D
const P = new Uint8Array(512); for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255, xf = x - Math.floor(x), yf = y - Math.floor(y);
  const a = P[P[xi] + yi] / 255, b = P[P[xi + 1] + yi] / 255, c = P[P[xi] + yi + 1] / 255, d = P[P[xi + 1] + yi + 1] / 255;
  const u = fade(xf), v = fade(yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; }

// Safari on iPad caps total canvas memory; past it, new canvases come out blank (walls went flat and dark).
// Once a static texture is on the GPU its canvas is not needed, so shrink it to free the memory.
export function release(t) { t.onUpdate = () => { const c = t.image; if (c && c.width > 8 && 'getContext' in c) { c.width = 1; c.height = 1; } t.onUpdate = null; }; return t; }
function toTex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return release(t);
}

// height canvas -> normal map canvas
function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height; const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w, h); const img = x.createImageData(w, h); const d = img.data;
  const H = (i, j) => src[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j + 1) - H(i, j - 1)) * strength;
    const l = Math.hypot(dx, dy, 1); const k = (j * w + i) * 4;
    d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}

function pixels(w, h, fn) {
  const [c, x] = canvas(w, h); const img = x.createImageData(w, h); const d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; const v = fn(i, j); d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; d[k + 3] = v[3] ?? 255; }
  x.putImageData(img, 0, 0); return c;
}

// ---- brick (old red-brown loft brick, flemish-ish variation, recessed mortar) ----
export function brick() {
  const W = 1024, H = 1024, cols = 8, rows = 32; const bw = W / cols, bh = H / rows; const m = 5;
  const [c, x] = canvas(W, H); const [hc, hx] = canvas(W, H);
  x.fillStyle = '#5a534c'; x.fillRect(0, 0, W, H); hx.fillStyle = '#202020'; hx.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw / 2;
    for (let k = -1; k < cols + 1; k++) {
      const X = k * bw + off + m / 2, Y = r * bh + m / 2, w = bw - m, h = bh - m;
      const t = rand(); const base = [118 + rr(-22, 18), 58 + rr(-14, 12), 42 + rr(-10, 10)];
      if (t < 0.12) { base[0] -= 30; base[1] -= 18; base[2] -= 12; } // burnt brick
      if (t > 0.93) { base[0] += 24; base[1] += 16; base[2] += 10; } // pale brick
      x.fillStyle = `rgb(${base.map(v => v | 0).join(',')})`; x.fillRect(X, Y, w, h);
      hx.fillStyle = `rgb(${170 + rr(-25, 25) | 0},0,0)`; hx.fillRect(X, Y, w, h);
      // speckle + chips
      for (let s = 0; s < 70; s++) { const sx = X + rand() * w, sy = Y + rand() * h; const v = rr(-30, 25); x.fillStyle = `rgba(${v > 0 ? '255,230,200' : '20,10,5'},${Math.abs(v) / 120})`; x.fillRect(sx, sy, rr(1, 3), rr(1, 2)); }
      if (rand() < 0.3) { hx.fillStyle = '#5a0000'; hx.beginPath(); hx.arc(X + (rand() < .5 ? 2 : w - 2), Y + rand() * h, rr(2, 5), 0, 7); hx.fill(); }
    }
  }
  // grime gradient + soot streaks
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = fbm(i / 90, j / 90, 4); const k = (j * W + i) * 4; const f = 0.78 + n * 0.38; d[k] *= f; d[k + 1] *= f; d[k + 2] *= f; }
  x.putImageData(img, 0, 0);
  // height red channel -> grey for normal
  const hd = hx.getImageData(0, 0, W, H); for (let i = 0; i < hd.data.length; i += 4) { const v = hd.data[i] + fbm((i / 4) % W / 12, ((i / 4) / W) / 12, 2) * 40; hd.data[i] = hd.data[i + 1] = hd.data[i + 2] = v; } hx.putImageData(hd, 0, 0);
  return { map: toTex(c), normalMap: toTex(normalFromHeight(hc, 3), [1, 1], false) };
}

// ---- polished concrete floor ----
export function concrete() {
  const W = 1024; const c = pixels(W, W, (i, j) => {
    const n = fbm(i / 160, j / 160, 5), f = fbm(i / 18, j / 18, 3); let v = 70 + n * 55 + f * 14;
    if (rand() < 0.002) v -= 25; return [v * 0.95, v * 0.95, v];
  });
  const x = c.getContext('2d'); x.strokeStyle = 'rgba(10,10,12,.55)'; x.lineWidth = 2; // saw-cut joints
  x.beginPath(); x.moveTo(0, 1); x.lineTo(W, 1); x.moveTo(1, 0); x.lineTo(1, W); x.stroke();
  const r = pixels(256, 256, (i, j) => { const v = 120 + fbm(i / 30, j / 30, 4) * 110; return [v, v, v]; });
  return { map: toTex(c), roughnessMap: toTex(r, [1, 1], false) };
}

// ---- wood (oak-ish planks / desk top) ----
export function wood(tone = [120, 78, 45], planks = 1, w = 1024, h = 256) {
  const c = pixels(w, h, (i, j) => {
    const p = Math.floor(j / (h / planks)); const o = p * 37.7;
    const g = Math.sin((i / w * 6 + fbm(i / 200 + o, j / 14 + o, 3) * 3.2) * 9) * 0.5 + 0.5;
    const n = fbm(i / 60 + o, j / 8 + o, 3);
    const k = 0.72 + g * 0.18 + n * 0.22 - (j % (h / planks) < 2 && planks > 1 ? 0.35 : 0);
    return tone.map(v => Math.min(255, v * k));
  });
  return toTex(c);
}

export function cork() {
  const c = pixels(512, 512, (i, j) => { const n = fbm(i / 3, j / 3, 2), m = fbm(i / 40, j / 40, 3); const v = 0.65 + n * 0.45 + m * 0.2; return [176 * v, 128 * v, 82 * v]; });
  return toTex(c);
}

export function cardboard() {
  const c = pixels(512, 512, (i, j) => { const f = Math.sin(j / 2.1) * 0.03; const n = fbm(i / 50, j / 50, 4); const v = 0.86 + n * 0.22 + f; return [176 * v, 134 * v, 88 * v]; });
  return toTex(c);
}

export function fabric(col = [60, 60, 66], scale = 2) {
  const c = pixels(256, 256, (i, j) => { const w = ((i >> 1) + (j >> 1)) % 2 ? 1.06 : 0.94; const n = fbm(i / 25, j / 25, 3); const v = w * (0.8 + n * 0.35); return col.map(x => Math.min(255, x * v)); });
  return toTex(c, [scale, scale]);
}

export function rug() {
  const W = 1024, H = 704; const [c, x] = canvas(W, H);
  x.fillStyle = '#4a2222'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#c9a76a'; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80);
  x.strokeStyle = '#2a1b2c'; x.lineWidth = 26; x.strokeRect(70, 70, W - 140, H - 140);
  x.strokeStyle = '#b48a52'; x.lineWidth = 4; x.strokeRect(100, 100, W - 200, H - 200);
  // central medallion (kilim-style diamonds)
  const cx = W / 2, cy = H / 2;
  for (let k = 0; k < 5; k++) { const s = 250 - k * 45; x.fillStyle = ['#7a2e2a', '#2a1b2c', '#c49a5c', '#3b5a5a', '#7a2e2a'][k]; x.beginPath(); x.moveTo(cx, cy - s * 0.8); x.lineTo(cx + s * 1.3, cy); x.lineTo(cx, cy + s * 0.8); x.lineTo(cx - s * 1.3, cy); x.closePath(); x.fill(); }
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#c49a5c' : '#3b5a5a'; const X = 140 + i * 68; x.fillRect(X, 120, 22, 22); x.fillRect(X, H - 142, 22, 22); }
  // wear + pile noise
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; const n = fbm(i / 4, j / 4, 2) * 0.3 + fbm(i / 120, j / 120, 3) * 0.35; const f = (0.7 + n) * 0.8; d[k] *= f; d[k + 1] *= f; d[k + 2] *= f; }
  x.putImageData(img, 0, 0); return toTex(c);
}

export function metalBrushed(base = 60) {
  const c = pixels(256, 256, (i, j) => { const v = base + fbm(i / 200, j / 1.5, 2) * 40; return [v, v, v * 1.03]; });
  return toTex(c, [1, 1], false);
}

export function noiseRough(scale = 40, lo = 150, hi = 230) {
  const c = pixels(256, 256, (i, j) => { const v = lo + fbm(i / scale * 8, j / scale * 8, 4) * (hi - lo); return [v, v, v]; });
  return toTex(c, [1, 1], false);
}

// text drawn on a canvas -> texture
export function textCanvas(w, h, draw) { const [c, x] = canvas(w, h); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return release(t); }
