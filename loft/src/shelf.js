// Shelving wall: steel frame, oak planks, filler books, labelled project books, medals, trophy, objects.
import * as THREE from 'three';
import { std, phys, emis, mesh, box, rbox, cyl, sph, lathe, tube, group, rod, extrude, instBoxes, RoundedBoxGeometry, D2R } from './util.js';
import * as T from './tex.js';

// [x, centreY, width, height, depth] from the scene digest
const FILLER = [[-107.5, 109.8, 2.2, 21.5, 13.8], [-110.4, 109.5, 3.2, 21, 15.6], [-113.7, 112.4, 3.1, 26.8, 15.5], [-118.7, 112, 2.4, 26, 14.9], [-121.5, 108.5, 2.7, 19, 13], [-124.6, 111.9, 3.2, 25.7, 13.9], [-127.3, 108.3, 1.8, 18.6, 13.5], [-151.9, 109.7, 2.7, 21.5, 15.3], [-154.5, 108.6, 2.2, 19.3, 14.9], [-156.6, 108, 1.7, 18.1, 12.3],
  [-45.4, 80.9, 2.1, 25.8, 13.5], [-47.6, 78, 2.1, 20, 14.6], [-50.1, 77.2, 2.5, 18.5, 13], [-52.8, 80, 2.4, 24, 12.4], [-55.5, 79.6, 2.7, 23.1, 15.2], [-70.1, 79, 2.1, 22.1, 12.3], [-72.3, 77.9, 1.9, 19.8, 12.2], [-76.4, 78.2, 1.8, 20.3, 15.1], [-78.6, 78.3, 2.3, 20.5, 12.9], [-81.1, 78.8, 2.2, 21.7, 14.4],
  [-169.8, 78.1, 1.9, 20.2, 12.3], [-172.4, 79.8, 2.9, 23.5, 13], [-175.5, 80.6, 2.8, 25.3, 12.1], [-178.5, 78.5, 2.8, 21, 15.8], [-203.9, 80.1, 3.1, 24.1, 15.8], [-206.8, 78.5, 2.2, 21, 13.4], [-209.1, 80.4, 1.8, 24.8, 13.6], [-213.2, 79.2, 2, 22.4, 15.7], [-215.9, 77.3, 3.1, 18.7, 12.7],
  [-84.2, 46.4, 2.6, 18.8, 15.7], [-86.6, 48.8, 1.8, 23.5, 15.5], [-177.7, 49, 1.8, 24.1, 14.7], [-180.3, 46.8, 3, 19.6, 12.3], [-183.4, 46.9, 2.8, 19.8, 13.8], [-188.5, 47, 3, 20, 13.5], [-191.4, 48.2, 2.5, 22.4, 15], [-193.8, 50, 1.9, 26, 13.8], [-208.4, 49, 2.9, 24, 14.5], [-211, 48.8, 2, 23.5, 15.5], [-213.3, 48.6, 2.1, 23.1, 13.8], [-216, 48, 3, 21.9, 15.4],
  [-48.5, 18.6, 1.6, 25.2, 12.2], [-50.6, 17.1, 2.1, 22.1, 15.5], [-52.8, 18.8, 2, 25.7, 14.3], [-54.9, 17, 1.8, 22, 15.7], [-57.4, 18.8, 2.8, 25.6, 12.4], [-94.3, 17.2, 2.6, 22.4, 14.4], [-96.6, 17.3, 1.8, 22.6, 12.5], [-139.4, 18.8, 2.1, 25.6, 13.7], [-141.5, 16.1, 1.8, 20.3, 14.3], [-143.9, 15.7, 2.6, 19.4, 14.2], [-146.7, 18.2, 2.6, 24.3, 13.2], [-151.7, 18.3, 3, 24.7, 12.6], [-154.4, 16.3, 2, 20.7, 15], [-156.5, 16.9, 2, 21.9, 12],
  [-172.6, 18.4, 2.7, 24.9, 13.6], [-175.8, 17.5, 3.2, 23, 13], [-178.7, 15.2, 2.2, 18.3, 14.5], [-181.2, 17.3, 2.5, 22.7, 14.7], [-185.7, 15.4, 2, 18.8, 15.1], [-188.4, 17.3, 3.1, 22.7, 12.6], [-191, 16.1, 1.7, 20.2, 15.9], [-195.1, 17, 2.1, 21.9, 15.3], [-197.7, 16.2, 2.7, 20.4, 14.8], [-200.7, 17.7, 3, 23.3, 13.1], [-203.6, 15.9, 2.4, 19.8, 15.1], [-208.4, 15.6, 2.8, 19.3, 12], [-211, 17.4, 2, 22.9, 12.6], [-213.4, 15.9, 2.5, 19.8, 14.5], [-216.2, 17.5, 2.7, 22.9, 15.2]];
const BOXES = [[-139.5, 106, 17.6, 9.9], [-91.1, 75, 12.8, 14.2], [-191.3, 75, 17.7, 17.9], [-57.7, 44, 16.7, 9.1], [-74.6, 44, 12.2, 12.4], [-103.8, 44, 20.4, 10.6], [-122.9, 44, 12.9, 10.9], [-150.2, 44, 14.6, 13.6], [-130, 13, 12.3, 13.2]];
const PLANTS = [[-62.9, 67], [-93.5, 36], [-170.6, 36], [-200.8, 36], [-86.8, 5], [-106.3, 5]];
const GADGETS = [[-162.6, 67], [-42.9, 36], [-136.4, 36], [-65.8, 5], [-76.8, 5], [-117.3, 5], [-165.1, 5]];

export const BOOKS = [
  { name: 'Book TechnoCIT', x: -213, title: 'TechnoCIT', sub: 'AI Intern · 2026', col: '#1f2a44', ink: '#d9b56a', kind: 'internship' },
  { name: 'Book Krutanic', x: -205, title: 'Krutanic', sub: 'Data & ML · 2026', col: '#1d2740', ink: '#d9b56a', kind: 'internship' },
  { name: 'Book Smartlife', x: -197, title: 'Smartlife', sub: 'Data Science · 2025', col: '#22304d', ink: '#d9b56a', kind: 'internship' },
  { name: 'Book Hermes', x: -189, title: 'Project Hermes', sub: 'Python', col: '#8a4b3b', ink: '#f1dfc2', kind: 'repo' },
  { name: 'Book GradScope', x: -181, title: 'GradScope', sub: 'TypeScript', col: '#2f4f4f', ink: '#f1dfc2', kind: 'repo' },
  { name: 'Book FourierLens', x: -93, title: 'FourierLens', sub: 'TypeScript', col: '#6b5b3e', ink: '#f4e6c8', kind: 'repo' },
  { name: 'Book ProjectKit', x: -85, title: 'ProjectKit', sub: 'JavaScript', col: '#4b3b5a', ink: '#f1dfc2', kind: 'repo' },
  { name: 'Book Cassini', x: -77, title: 'Cassini Vivant', sub: 'Python', col: '#5b2a35', ink: '#f1dfc2', kind: 'repo' },
  { name: 'Book vtdb', x: -69, title: 'vtdb', sub: 'Go', col: '#2e5e4e', ink: '#f1dfc2', kind: 'repo' }
];

export function buildShelf(scene, M) {
  const S = group('Shelving', scene);
  // frame: black steel angle uprights with slot holes, cross braces at the back
  const slot = T.textCanvas(32, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; for (let y = 6; y < h; y += 16) x.fillRect(w * 0.35, y, w * 0.3, 8); });
  slot.colorSpace = THREE.NoColorSpace; slot.wrapT = THREE.RepeatWrapping; slot.repeat.set(1, 8);
  const upMat = std(0x141517, { metalness: 0.6, roughness: 0.45 });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0.6, roughness: 0.45, alphaMap: slot, alphaTest: 0.5, side: THREE.DoubleSide });
  [-220, -160, -100, -40].forEach(x => {
    [-171.5, -152.5].forEach(z => { box(2.6, 140, 0.4, slotMat, { p: [x, 70, z + 0.9], parent: S }); box(0.4, 140, 2.2, upMat, { p: [x - 1.1, 70, z], parent: S }); });
    box(2.4, 0.8, 19, upMat, { p: [x, 0.4, -162], parent: S }); box(2.4, 0.8, 19, upMat, { p: [x, 139.6, -162], parent: S });
  });
  // X-braces on the back of each bay
  [-190, -130, -70].forEach(cx => { rod([cx - 29, 3, -172.2], [cx + 29, 137, -172.2], 0.35, upMat, S, 6); rod([cx + 29, 3, -172.2], [cx - 29, 137, -172.2], 0.35, upMat, S, 6); });
  // oak planks with a darker front edge
  const plankTex = T.wood([140, 98, 60], 1, 1024, 128); plankTex.repeat.set(1.5, 1);
  const plank = std(0xffffff, { map: plankTex, roughness: 0.55 });
  [5, 36, 67, 98, 129].forEach(y => { rbox(183, 2, 20, 0.35, plank, { p: [-130, y, -162.5], parent: S, name: 'Shelf Plank' }); box(183, 0.9, 1, M.steelBlack, { p: [-130, y - 1.4, -152.6], parent: S }); });
  // warm LED strips under each plank (aluminium channel + diffuser) lighting the shelf below
  const strips = [];
  [36, 67, 98, 129].forEach(y => {
    box(176, 0.5, 1.2, M.alu, { p: [-130, y - 1.25, -155.2], parent: S, cast: false });
    const d = box(175, 0.2, 0.8, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc58a, emissiveIntensity: 2.2, toneMapped: false }), { p: [-130, y - 1.55, -155.2], parent: S, cast: false, name: 'Shelf LED' });
    strips.push({ d });
  });
  const ra = new THREE.RectAreaLight(0xffc28a, 0, 176, 128); ra.position.set(-130, 70, -150); ra.lookAt(-130, 70, -175); S.add(ra); strips.ra = ra;

  // filler books: rounded boards + cream page block peeking at the top
  const palette = [0x5b2a2a, 0x2a3a5c, 0x2e4a3a, 0x8a6a2c, 0xd8cfb8, 0x1c1c1e, 0x9a4a2c, 0x3d3550, 0x6a7a6a, 0xb8a888, 0x4a2a1c, 0x1f3f4f];
  const cov = [], pages = [], bands = [];
  FILLER.forEach(([x, y, w, h, d], i) => {
    const lean = (i % 9 === 4) ? 4 : 0;
    const c = palette[(i * 7 + (i >> 2)) % palette.length];
    cov.push({ p: [x, y, -163 + (15.5 - d) / 2 * 0], s: [w, h, d], r: [0, 0, lean], c });
    pages.push({ p: [x, y + 0.35, -163 - 0.4], s: [w * 0.82, h - 0.5, d - 0.6], r: [0, 0, lean] });
    if (i % 3 !== 1) bands.push({ p: [x, y + h * 0.36, -163 + d / 2 + 0.03], s: [w * 1.0, 0.45, 0.06], r: [0, 0, lean], c: 0xc8a560 });
    if (i % 4 === 0) bands.push({ p: [x, y - h * 0.32, -163 + d / 2 + 0.03], s: [w * 1.0, 0.35, 0.06], r: [0, 0, lean], c: 0xc8a560 });
  });
  instBoxes(cov, std(0xffffff, { roughness: 0.7 }), S, new RoundedBoxGeometry(1, 1, 1, 2, 0.08));
  instBoxes(pages, std(0xefe6d2, { roughness: 0.95, map: T.textCanvas(64, 64, (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(120,100,70,.18)'; for (let i = 0; i < w; i += 2) x.fillRect(i, 0, 1, h); }) }), S);
  instBoxes(bands, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.35 }), S);
  // a horizontal stack in the middle bay for realism
  [0, 1, 2, 3].forEach(k => rbox(16 - k * 1.3, 2.2, 12 - k * 0.6, 0.15, std([0x2a3a5c, 0xd8cfb8, 0x5b2a2a, 0x1c1c1e][k], { roughness: 0.7 }), { p: [-61 + k * 0.4, 6 + 1.1 + k * 2.2, -163], r: [0, k * 4 - 6, 0], parent: S }));

  // fabric storage bins with handle cut-outs
  const binMat = std(0xffffff, { map: T.fabric([70, 66, 60], 3), roughness: 1 });
  BOXES.forEach(([x, y, w, h], i) => { rbox(w, h, 15, 0.8, binMat, { p: [x, y, -162], parent: S }); rbox(w * 0.42, 1.6, 0.4, 0.6, std(0x141414), { p: [x, y + h * 0.28, -154.4], parent: S, cast: false }); });
  // small pothos plants in concrete pots
  PLANTS.forEach(([x, py]) => { const pg = group('Shelf Plant', S, [x, py + 1, -161]); lathe([[0, 0], [3.2, 0], [3.6, 6], [3.3, 6], [2.9, 0.6], [0, 0.6]], std(0x9c9a95, { roughness: 0.9 }), { parent: pg }); cyl(3.2, 3.2, 0.3, std(0x2a1d14, { roughness: 1 }), { p: [0, 5.6, 0], parent: pg }); for (let k = 0; k < 11; k++) { const a = k * 2.39, r = 1 + (k % 4); const l = mesh(new THREE.CircleGeometry(1.8, 12), std(0x4f7a43, { roughness: 0.6, side: THREE.DoubleSide }), { p: [Math.cos(a) * r, 6.5 + (k % 3) * 1.8 - (k > 7 ? 4 : 0), Math.sin(a) * r * 0.6 + 2], r: [-50 + k * 9, a * 57, 20], parent: pg }); l.scale.set(0.8, 1.15, 1); } });
  // gadgets: tiny SBC cases / speakers with status LED
  const gLeds = [];
  GADGETS.forEach(([x, py], i) => { const gg = group('Gadget', S, [x, py + 1, -162]); rbox(8, 5.5 + (i % 3) * 2, 6, 0.8, std([0x202226, 0xd9d4c8, 0x2e3a4a][i % 3], { roughness: 0.5 }), { p: [0, 2.75 + (i % 3), 0], parent: gg }); for (let k = 0; k < 4; k++) box(5, 0.25, 0.1, std(0x0a0a0a), { p: [0, 1.5 + k * 0.9, 3.02], parent: gg, cast: false }); gLeds.push(sph(0.45, emis(i % 2 ? 0x3cff7a : 0x58a6ff, 4), { p: [3, 4.8 + (i % 3) * 2, 3.05], parent: gg, cast: false, name: 'Gadget LED' })); });
  // moon model on a stand (plank 2)
  const mm = group('Moon Model', S, [-116.5, 68, -162]);
  cyl(5, 6, 1.6, std(0x1a1a1c, { roughness: 0.4 }), { p: [0, 0.8, 0], parent: mm }); rod([0, 1.6, 0], [0, 4, 0], 0.5, M.brass, mm);
  const moonMap = T.textCanvas(512, 256, (x, w, h) => { x.fillStyle = '#cfcac0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { const r = T.rr(2, i < 20 ? 40 : 9); x.fillStyle = `rgba(80,78,74,${T.rr(0.08, 0.35)})`; x.beginPath(); x.arc(T.rand() * w, T.rr(0.1, 0.9) * h, r, 0, 7); x.fill(); } });
  sph(6.8, std(0xffffff, { map: moonMap, roughness: 0.95, bumpMap: moonMap, bumpScale: 0.6 }), { p: [0, 10.8, 0], parent: mm });

  const books = buildProjectBooks(S, M);
  const medals = buildMedals(S, M);
  const trophy = buildTrophy(S, M);
  return { group: S, books, medals, trophy, gLeds, strips };
}

// ---------- the nine labelled books (projects + internships) ----------
// spine and cover are drawn at high resolution so titles stay sharp in the Work close-up
function cloth(x, w, h, a) { x.globalAlpha = a; x.fillStyle = '#000'; for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1); x.fillStyle = '#fff'; for (let X = 0; X < w; X += 3) x.fillRect(X, 0, 1, h); x.globalAlpha = 1; }
function spineTex(b) {
  return T.textCanvas(256, 1024, (x, w, h) => {
    x.fillStyle = b.col; x.fillRect(0, 0, w, h); cloth(x, w, h, 0.05);
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(0.2, 'rgba(255,255,255,.08)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // gold-foil rules at head and tail
    const foil = x.createLinearGradient(0, 0, w, 0); foil.addColorStop(0, b.ink); foil.addColorStop(0.45, '#fff3cf'); foil.addColorStop(0.55, b.ink); foil.addColorStop(1, b.ink);
    x.fillStyle = foil; [[64, 10], [84, 3], [h - 87, 3], [h - 74, 10]].forEach(([y, t]) => x.fillRect(22, y, w - 44, t));
    // emblem under the head rules
    x.strokeStyle = b.ink; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, 140, 18, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, 140, 5, 0, 7); x.fillStyle = b.ink; x.fill();
    // title, centred between the rules, reading top to bottom
    const size = Math.min(118, 1500 / Math.max(6, b.title.length));
    x.save(); x.translate(w / 2, (190 + h - 180) / 2); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `500 ${size}px "STIX Two Text", Georgia, serif`; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 2; x.shadowOffsetY = 2; x.fillStyle = foil; x.fillText(b.title, 0, 0); x.restore();
    // kind, small caps above the tail rules
    x.save(); x.translate(w / 2, h - 130); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 30px "Instrument Sans", sans-serif'; x.globalAlpha = 0.85; x.fillStyle = b.ink; x.fillText(b.kind === 'internship' ? 'INTERNSHIP' : 'PROJECT', 0, 0); x.restore();
    const img = x.getImageData(0, 0, w, h); for (let k = 0; k < img.data.length; k += 4) { const n = (T.rand() - 0.5) * 8; img.data[k] += n; img.data[k + 1] += n; img.data[k + 2] += n; } x.putImageData(img, 0, 0);
  });
}
function coverTex(b) {
  // drawn in 1024x1536 units onto a 768x1152 canvas: sharp enough held up close, 44% less memory
  return T.textCanvas(768, 1152, (x) => { x.scale(0.75, 0.75); const w = 1024, h = 1536;
    x.fillStyle = b.col; x.fillRect(0, 0, w, h); cloth(x, w, h, 0.045);
    x.strokeStyle = b.ink; x.lineWidth = 8; x.strokeRect(68, 68, w - 136, h - 136); x.lineWidth = 3; x.strokeRect(92, 92, w - 184, h - 184);
    x.fillStyle = b.ink; x.textAlign = 'center';
    x.font = `400 ${b.title.length > 11 ? 124 : 152}px "STIX Two Text", Georgia, serif`; x.fillText(b.title, w / 2, 500);
    x.font = 'italic 68px "STIX Two Text", Georgia, serif'; x.fillText(b.sub, w / 2, 620);
    x.lineWidth = 6; x.beginPath(); x.arc(w / 2, 960, 140, 0, 7); x.stroke(); x.beginPath(); x.ellipse(w / 2, 960, 220, 68, -0.4, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, 960, 24, 0, 7); x.fill();
    x.font = '500 44px "Instrument Sans", sans-serif'; x.fillText('VRUSHANK TIPNIS', w / 2, h - 160);
    const img = x.getImageData(0, 0, x.canvas.width, x.canvas.height); for (let k = 0; k < img.data.length; k += 4) { const n = (T.rand() - 0.5) * 8; img.data[k] += n; img.data[k + 1] += n; img.data[k + 2] += n; } x.putImageData(img, 0, 0);
  });
}
export function pageTex(lines, title) {
  return T.textCanvas(1024, 1536, (x, w, h) => { x.scale(2, 2); w /= 2; h /= 2;
    x.fillStyle = '#f3ecdc'; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(90,70,40,.18)'); g.addColorStop(0.08, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // large, dark type so the page reads when the book is held up in front of the camera
    x.fillStyle = '#b2321f'; x.font = 'italic 44px "STIX Two Text", serif'; x.fillText(title || '', 44, 100);
    x.fillStyle = 'rgba(178,50,31,.5)'; x.fillRect(44, 122, 120, 2);
    x.fillStyle = '#121a2e'; x.font = '400 31px "STIX Two Text", Georgia, serif';
    let y = 178; lines.forEach(s => { const words = s.split(' '); let line = ''; words.forEach(wd => { if (x.measureText(line + wd).width > w - 88) { x.fillText(line, 44, y); y += 42; line = ''; } line += wd + ' '; }); x.fillText(line, 44, y); y += 60; });
  });
}

function buildProjectBooks(S, M) {
  const out = {};
  BOOKS.forEach(b => {
    const G = group(b.name, S.parent, [b.x, 111.5, -162.77]); // root-level like the Spline groups
    const coverMat = std(0xffffff, { map: coverTex(b), roughness: 0.6 });
    const plainMat = std(new THREE.Color(b.col), { roughness: 0.65 });
    const spineMat = std(0xffffff, { map: spineTex(b), roughness: 0.55, bumpMap: null });
    const pagesTexSide = T.textCanvas(256, 64, (x, w, h) => { x.fillStyle = '#efe7d4'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(110,90,60,.22)'; for (let i = 0; i < h; i += 2) x.fillRect(0, i, w, 1); });
    const pageMat = std(0xffffff, { map: pagesTexSide, roughness: 0.95 });
    // page block (inset)
    box(5.5, 24.2, 16.2, pageMat, { p: [0, 0, -0.35], parent: G });
    // back cover (left, -x) fixed
    box(0.4, 25.2, 17, plainMat, { p: [-3.05, 0, 0], parent: G });
    // spine: rounded strip across the front
    const sg = new THREE.CylinderGeometry(3.25, 3.25, 25.2, 24, 1, false, -Math.PI / 2, Math.PI); sg.scale(1, 1, 0.32);
    const sp = mesh(sg, spineMat, { p: [0, 0, 8.3], parent: G });
    // UV of the half cylinder maps 0..1 around -> fine for the vertical title
    // front cover (+x) on a hinge at the spine so the book can open
    const hinge = group('Hinge', G, [3.05, 0, 8.3]);
    const insideMat = std(0xe9e0cb, { roughness: 0.9 });
    const coverMats = [coverMat, insideMat, plainMat, plainMat, plainMat, plainMat]; // +x face shows the printed cover
    mesh(new THREE.BoxGeometry(0.4, 25.2, 17), coverMats, { p: [0, 0, -8.3], parent: hinge });
    // inner first page (revealed when the cover swings open)
    const first = box(0.05, 23.6, 15.8, std(0xffffff, { map: null, roughness: 0.95 }), { p: [2.8, 0, -0.35], parent: G, cast: false });
    out[b.name] = { group: G, hinge, first, data: b, home: G.position.clone(), coverMat };
  });
  return out;
}

// ---------- hanging medals with pendulum swing ----------
function buildMedals(S, M) {
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd8a63a, metalness: 1, roughness: 0.28, clearcoat: 0.4 });
  const make = (name, x, stripes, label) => {
    const pivot = group(name, S.parent, [x, 93.5, -171.2]); // hook point
    // brass hook
    tube([[0, 0.8, -0.6], [0, 1.6, 0], [0, 0.8, 0.5], [0, -0.2, 0.3]], 0.18, M.brass, { parent: pivot }, 16, 6);
    // V ribbon: two strips with printed stripes
    const rt = T.textCanvas(64, 256, (c, w, h) => { const n = stripes.length; stripes.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / n, 0, w / n + 1, h); }); c.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); });
    const rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.85, side: THREE.DoubleSide });
    [-1, 1].forEach(s => { const r = mesh(new THREE.PlaneGeometry(1.5, 10.2), rm, { p: [s * 0.75, -5, 0.2], r: [0, 0, s * 8], parent: pivot }); });
    // ring + disc with raised rim and embossed star
    mesh(new THREE.TorusGeometry(0.7, 0.18, 8, 20), gold, { p: [0, -10.6, 0.2], parent: pivot });
    const disc = group('Disc', pivot, [0, -14.5, 0.4]);
    lathe([[0, -0.35], [3.3, -0.35], [3.55, -0.1], [3.55, 0.1], [3.3, 0.35], [2.9, 0.35], [2.8, 0.22], [0, 0.22]], gold, { r: [90, 0, 0], parent: disc }, 64);
    const star = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.9 : 2.1; star.push([Math.cos(a) * r, Math.sin(a) * r]); }
    extrude(star, 0.12, gold, { p: [0, 0, 0.3], parent: disc }, 0.05);
    out.push({ pivot, name, label });
    return pivot;
  };
  const out = [];
  make('Medal Hermes', -141.5, ['#1e2b4a', '#f4eedf', '#c23b2e', '#f4eedf', '#1e2b4a'], 'Space Week × Supernova');
  make('Medal ThinkAI26', -132.5, ['#5b2a35', '#d9b56a', '#5b2a35'], "MTC ThinkAI'26");
  return out.map(m => ({ ...m, ang: new THREE.Vector2(0, 0), vel: new THREE.Vector2(0, 0) }));
}

function buildTrophy(S, M) {
  const T0 = group('Trophy', S.parent, [-152.5, 68, -162]);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd8a63a, metalness: 1, roughness: 0.22, clearcoat: 0.5 });
  rbox(9, 3.2, 9, 0.4, std(0x2a1a12, { roughness: 0.45 }), { p: [0, 1.6, 0], parent: T0 });
  box(5, 1.2, 0.1, std(0xd8a63a, { metalness: 1, roughness: 0.3 }), { p: [0, 1.7, 4.52], parent: T0, cast: false });
  lathe([[0, 3.2], [2.6, 3.2], [2.6, 3.7], [0.9, 4.3], [0.6, 6.5], [1.4, 7.4], [0.6, 7.9], [3.8, 9.2], [5.2, 12.4], [5.6, 16.6], [5.4, 16.8], [4.9, 12.6], [3.5, 9.6], [0.5, 8.6], [0, 8.6]], gold, { parent: T0 }, 64);
  [-1, 1].forEach(s => mesh(new THREE.TorusGeometry(2.2, 0.35, 10, 24, Math.PI * 1.2), gold, { p: [s * 5.6, 13.2, 0], r: [0, 0, s > 0 ? -100 : 100 + 180 - 36], parent: T0 }));
  return T0;
}
