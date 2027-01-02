// Book reader: an opened project book held in front of the camera. Pages are bendable sheets that turn
// with a real curl (the grabbed corner leads, the paper bows, then settles flat), and the last page of
// every book is a small live demo of the project.
//
// Sharpness: page canvases are drawn at the size the page actually covers on this screen (times the
// pixel ratio), so text maps close to 1:1 onto screen pixels instead of being shrunk and greyed out.
// Smoothness: pages are drawn a piece at a time while the book slides off the shelf, uploaded to the
// GPU before they are needed, and the live demo has its own small texture so only it is re-uploaded.
import * as THREE from 'three';
import { DEMOS } from './demos.js';

const W = 15.8, H = 23.6;       // page
const WC = 16.6, HC = 25.2;     // cover board (same as the shelf book's cover)
const T = 1.6;                  // page-block thickness on each side when open
const SEG = 36, ROWS = 10;
const PX = 768, PY = 1152;      // page layout units (canvases are scaled from these)
const DEMO = { x: 60, y: 250, w: 648, h: 690 }; // live area on the demo page, in layout units
const PAPER = '#f3ecdc', INK = '#0b1020', RED = '#a42a18', MUTED = '#363c50';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const nextTask = () => new Promise(r => setTimeout(r, 0));
const GUT = 0.6, GW = 2.6; // how deep and how wide the pages dip into the spine
const dip = (d) => { const k = Math.max(0, 1 - Math.abs(d) / GW); return -GUT * k * k; };
// bends a flat geometry into the gutter; xFromSpine maps a vertex x to its distance from the spine
function gutter(geo, xFromSpine, onlyTop = false) { const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) if (!onlyTop || a[i + 2] > 0) a[i + 2] += dip(xFromSpine(a[i])); geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); return geo; }

// ---------- page drawing ----------
let K = 1; // canvas pixels per layout unit, set per opening from the screen size
function cnv(w = PX, h = PY, k = K) { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); return [c, x]; }
function texOf(c, renderer) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8; t.wrapS = THREE.RepeatWrapping; return t; }
let grain = null;
function paper(x, spineLeft, num) {
  x.fillStyle = PAPER; x.fillRect(0, 0, PX, PY);
  if (!grain) { const c = document.createElement('canvas'); c.width = c.height = 256; const n = c.getContext('2d'); const d = n.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 120; d.data[i + 1] = 95; d.data[i + 2] = 60; d.data[i + 3] = Math.random() * 14; } n.putImageData(d, 0, 0); grain = c; }
  x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(0, 0, PX, PY);
  const g = x.createLinearGradient(spineLeft ? 0 : PX, 0, spineLeft ? 90 : PX - 90, 0); g.addColorStop(0, 'rgba(80,60,30,.26)'); g.addColorStop(1, 'rgba(80,60,30,0)'); x.fillStyle = g; x.fillRect(0, 0, PX, PY);
  if (num) { x.fillStyle = MUTED; x.font = 'italic 28px "STIX Two Text", Georgia, serif'; x.textAlign = 'center'; x.fillText(String(num), PX / 2, PY - 50); x.textAlign = 'left'; }
}
function wrap(x, text, maxW) { const out = []; let line = ''; text.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
// writes paragraphs from y; shrinks the type (never below `min`) until it fits above maxY
function prose(x, items, y, maxY, { size = 40, min = 30, bullet = false, color = INK, weight = 500 } = {}) {
  for (let s = size; s >= min; s -= 1) {
    x.font = `${weight} ${s}px "STIX Two Text", Georgia, serif`; const lh = s * 1.36, ind = bullet ? 32 : 0;
    const blocks = items.map(t => wrap(x, t, PX - 140 - ind)); const total = blocks.reduce((a, b) => a + b.length * lh + lh * 0.5, 0);
    if (y + total <= maxY || s === min) {
      let yy = y;
      blocks.forEach(ls => { if (bullet) { x.fillStyle = RED; x.fillRect(70, yy - s * 0.34, 11, 11); } x.fillStyle = color; ls.forEach(l => { x.fillText(l, 70 + ind, yy); yy += lh; }); yy += lh * 0.5; });
      return yy;
    }
  }
  return y;
}
function heading(x, kicker, title, y = 130) {
  x.fillStyle = RED; x.font = 'italic 34px "STIX Two Text", Georgia, serif'; x.fillText(kicker, 70, y);
  x.fillStyle = INK; let s = 72; const f = () => { x.font = `600 ${s}px "STIX Two Text", Georgia, serif`; }; f(); while (x.measureText(title).width > PX - 140 && s > 58) { s -= 2; f(); }
  const ls = wrap(x, title, PX - 140); ls.forEach((l, i) => x.fillText(l, 70, y + 78 + i * s * 1.08));
  const yy = y + 78 + (ls.length - 1) * s * 1.08 + 34; x.fillStyle = 'rgba(164,42,24,.6)'; x.fillRect(70, yy, 140, 4); return yy + 70;
}
function label(x, text, y) { x.fillStyle = RED; x.font = 'italic 32px "STIX Two Text", Georgia, serif'; x.fillText(text, 70, y); return y + 50; }

// pulls the readable parts out of a book's card HTML
function parse(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  const txt = (e) => (e && e.textContent || '').trim();
  const kind = txt(d.querySelector('.k')), title = txt(d.querySelector('h2'));
  const tools = txt(d.querySelector('.tools'));
  const paras = [...d.querySelectorAll('p:not(.k):not(.tools)')].map(txt).filter(Boolean);
  const items = [...d.querySelectorAll('li')].map(txt).filter(Boolean);
  const a = d.querySelector('a[href^="http"]'); const link = a ? a.getAttribute('href') : '';
  const isWin = (t) => /\b(1st|2nd|3rd|place|won|winner)\b/i.test(t);
  const sentences = (paras[0] || '').match(/[^.!?]+[.!?]+/g) || [paras[0] || ''];
  const winS = sentences.filter(isWin).map(t => t.trim()), keepS = sentences.filter(t => !isWin(t)).map(t => t.trim());
  const summary = keepS.length ? keepS.join(' ') : (paras[0] || '');
  const wins = [...(keepS.length ? winS : []), ...paras.slice(1).filter(isWin)];
  const lang = (kind.split(',')[1] || '').trim();
  return { kind, title, tools, lang, summary, rest: paras.slice(1).filter(p => !isWin(p)), items, wins, link };
}

function endpaper(b) {
  const [c, x] = cnv(PX, PY, Math.min(K, 0.75)); x.fillStyle = b.col; x.fillRect(0, 0, PX, PY);
  x.globalAlpha = 0.16; x.strokeStyle = b.ink; x.lineWidth = 2;
  for (let i = -PY; i < PX; i += 38) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + PY, PY); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = PAPER; x.fillRect(150, 400, PX - 300, 300);
  x.fillStyle = MUTED; x.textAlign = 'center'; x.font = 'italic 32px "STIX Two Text", Georgia, serif'; x.fillText('from the shelf of', PX / 2, 515);
  x.fillStyle = INK; x.font = '600 48px "STIX Two Text", Georgia, serif'; x.fillText('Vrushank Tipnis', PX / 2, 588); x.textAlign = 'left';
  return c;
}

// ---------- a bendable sheet ----------
// matte paper: diffuse light only, and no tone mapping, so ink stays dark in any light
const paperMat = (tex, side) => new THREE.MeshLambertMaterial({ map: tex, side, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, toneMapped: false });
function makeLeaf(w, h, frontMat, backTex, rigid, segs = SEG) {
  const geo = new THREE.PlaneGeometry(w, h, segs, ROWS); geo.translate(w / 2, 0, 0);
  const rest = geo.attributes.position.array.slice();
  backTex.repeat.x = -1; backTex.offset.x = 1; // reads correctly once the sheet lies on the left
  const g = new THREE.Group();
  const f = new THREE.Mesh(geo, frontMat), bk = new THREE.Mesh(geo, paperMat(backTex, THREE.BackSide));
  g.add(f, bk);
  return { g, geo, rest, w, h, rigid, p: 0, from: 0, to: 0, t0: 0, dur: 1, segs };
}
// lays the sheet out for turn progress p (0 = flat on the right, 1 = flat on the left)
function shape(L, p, zR, zL, dir) {
  const pos = L.geo.attributes.position, a = pos.array, th = p * Math.PI, s = Math.sin(th);
  const bend = L.rigid ? 0 : 1.25 * s * dir, lead = L.rigid ? 0 : 0.55 * s * dir;
  const z0 = zR + (zL - zR) * smooth(0.15, 0.95, p);
  const n = L.segs + 1, ds = L.w / L.segs;
  for (let r = 0; r <= ROWS; r++) {
    const vn = r / ROWS; // row 0 is the top edge (PlaneGeometry builds top to bottom)
    let x = 0, z = 0;
    for (let c = 0; c < n; c++) {
      const i = (r * n + c) * 3;
      if (c > 0) { const u = (c - 0.5) / L.segs; const ang = clamp(th + bend * (u - 0.5) + lead * u * (vn - 0.5) * 2, 0, Math.PI); x += Math.cos(ang) * ds; z += Math.sin(ang) * ds; }
      a[i] = x; a[i + 1] = L.rest[i + 1]; a[i + 2] = z + z0 + (L.rigid ? 0 : dip(c * ds) * (1 - s));
    }
  }
  pos.needsUpdate = true; L.geo.computeVertexNormals(); L.geo.computeBoundingSphere();
}

export function createReader({ scene, camera, renderer }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const body = new THREE.Group(); root.add(body); // shifted so the closed book, then the spread, sits centred
  let book = null, leaves = [], at = 0, active = false, drag = null, onChange = () => {}, building = null, buildId = 0;
  const Z_COVER = 0.03 + 2 * 0.025;

  function clear() {
    body.children.slice().forEach(o => { body.remove(o); o.traverse(m => { if (!m.isMesh) return; m.geometry.dispose(); if (m.userData.shared) return; [].concat(m.material).forEach(mt => { mt.map && mt.map.dispose(); mt.dispose(); }); }); });
    if (book && book.demoTex) book.demoTex.dispose();
    leaves = []; book = null;
  }

  // how many canvas pixels each layout unit should get so a page maps about 1:1 onto the screen
  function pickScale(pose) {
    const a = pose.pos.clone().project(camera), b = pose.pos.clone().add(new THREE.Vector3(W, 0, 0).applyQuaternion(pose.q)).project(camera);
    const pagePx = Math.abs(b.x - a.x) * innerWidth / 2 * renderer.getPixelRatio();
    return clamp(pagePx / PX * 1.1, 0.55, 1.5);
  }

  // draws one book's pages a piece at a time (so the slide-out never stutters) and uploads them early
  async function prepare(b, html, coverMat) {
    const id = ++buildId; K = pickScale(readingPose());
    const P = parse(html), intern = b.kind === 'internship', demoF = DEMOS[b.name];
    const live = demoF ? demoF() : null;
    const out = { b, P, live, coverMat, tex: [] };
    const step = async (fn) => { if (id !== buildId) throw new Error('stale'); fn(); await nextTask(); };
    // page 1 (right): title and what it is
    await step(() => { const [c, x] = cnv(); paper(x, true, 1); let y = heading(x, P.kind, P.title, 300);
      y = prose(x, [P.summary], y, PY - 300, { size: 44, min: 34 });
      if (intern && P.tools) { y = label(x, 'built with', y + 20); prose(x, [P.tools], y, PY - 120, { size: 36, min: 30, color: MUTED }); }
      x.fillStyle = MUTED; x.font = 'italic 32px "STIX Two Text", Georgia, serif'; x.fillText(intern ? 'Turn the page for the work.' : 'Turn the page for the record and a live demo.', 70, PY - 130);
      out.tex[0] = texOf(c, renderer); });
    // page 2 (left): what I did, or the record
    await step(() => { const [c, x] = cnv(); paper(x, false, 2);
      if (P.items.length) { const y = heading(x, intern ? 'what I did' : 'how it works', 'The work', 130); prose(x, P.items, y, PY - 110, { size: 40, min: 30, bullet: true }); }
      else { let y = heading(x, P.wins.length ? 'the record' : 'details', 'At a glance', 130);
        if (P.wins.length) { y = label(x, 'won', y); y = prose(x, P.wins, y, PY - 420, { size: 42, min: 32 }) + 16; }
        if (P.rest.length) { y = label(x, 'also', y); y = prose(x, P.rest, y, PY - 420, { size: 38, min: 30 }) + 16; }
        y = label(x, 'built with', y); y = prose(x, [P.tools || P.lang], y, PY - 260, { size: 40, min: 32 }) + 16;
        if (P.link) { y = label(x, 'the code', y); prose(x, [P.link.replace(/^https?:\/\//, '')], y, PY - 110, { size: 32, min: 26, color: MUTED }); } }
      out.tex[1] = texOf(c, renderer); });
    // page 3 (right, last): demo page background, and the live area's own small canvas
    await step(() => { const [c, x] = cnv(); paper(x, true, 3);
      if (live) { x.fillStyle = RED; x.font = 'italic 34px "STIX Two Text", Georgia, serif'; x.fillText(live.kicker || 'live', 70, 130);
        x.fillStyle = INK; let ts = 56; x.font = `600 ${ts}px "STIX Two Text", Georgia, serif`; while (x.measureText(live.title).width > PX - 140 && ts > 40) { ts -= 2; x.font = `600 ${ts}px "STIX Two Text", Georgia, serif`; } x.fillText(live.title, 70, 205);
        prose(x, [live.caption], DEMO.y + DEMO.h + 60, PY - 96, { size: 31, min: 26, color: MUTED }); }
      out.tex[2] = texOf(c, renderer);
      const [dc, dx] = cnv(DEMO.w, DEMO.h, Math.min(K, 1)); out.demoCtx = dx; out.demoTex = texOf(dc, renderer); });
    await step(() => { out.endT = texOf(endpaper(b), renderer); });
    // upload now, while the book is still travelling, instead of on the first frame it shows
    for (const t of [...out.tex, out.endT, out.demoTex]) await step(() => renderer.initTexture(t));
    return out;
  }

  // assembles the prepared book: cover (the shelf book's own cover), one turning page, the demo page
  function assemble(out) {
    clear(); book = out; const { b, tex } = out;
    const boardM = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.col), roughness: 0.65 });
    const blockM = new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.95 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(WC, HC, 0.35), boardM); board.position.set(WC / 2, 0, -T - 0.2); body.add(board);
    const blockGeo = (side) => gutter(new THREE.BoxGeometry(W, H, T, 24, 1, 1), (x) => side > 0 ? x + W / 2 : W / 2 - x, true);
    const rBlock = new THREE.Mesh(blockGeo(1), blockM); rBlock.position.set(W / 2, 0, -T / 2 - 0.02); body.add(rBlock);
    const lBlock = new THREE.Mesh(blockGeo(-1), blockM.clone()); lBlock.position.set(-W / 2, 0, -T / 2 - 0.02); lBlock.scale.z = 0.001; lBlock.visible = false; body.add(lBlock);
    const lBoard = new THREE.Mesh(new THREE.BoxGeometry(WC, HC, 0.35), boardM.clone()); lBoard.position.set(-WC / 2, 0, -T - 0.2); lBoard.visible = false; body.add(lBoard);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, HC, 16, 1, false, Math.PI / 2, Math.PI), boardM); spine.position.set(0, 0, -T - 0.2); body.add(spine);
    book.lBlock = lBlock; book.lBoard = lBoard;
    // the demo page lies on the right block, with the live area on top of it
    const last = new THREE.Mesh(gutter(new THREE.PlaneGeometry(W, H, 64, 1), (x) => x + W / 2), paperMat(tex[2], THREE.FrontSide)); last.position.set(W / 2, 0, 0.004); body.add(last);
    if (out.live) { const dw = W * DEMO.w / PX, dh = H * DEMO.h / PY;
      const cx = W * (DEMO.x + DEMO.w / 2) / PX;
      const live = new THREE.Mesh(gutter(new THREE.PlaneGeometry(dw, dh, 64, 1), (x) => x + cx), paperMat(out.demoTex, THREE.FrontSide)); live.userData.shared = true; // demoTex is disposed in clear()
      live.position.set(cx, H / 2 - H * (DEMO.y + DEMO.h / 2) / PY, 0.05); live.renderOrder = 1; body.add(live); } // sits just above the page curve
    // cover: the same material as the book on the shelf, so the hand-off is seamless
    const frontMat = out.coverMat ? out.coverMat : paperMat(out.endT, THREE.FrontSide);
    const cover = makeLeaf(WC, HC, frontMat, out.endT, true, 4); if (out.coverMat) cover.g.children[0].userData.shared = true;
    const l1 = makeLeaf(W, H, paperMat(tex[0], THREE.FrontSide), tex[1], false);
    leaves = [cover, l1];
    leaves.forEach((L, i) => { L.zR = 0.03 + (leaves.length - i) * 0.025; L.zL = i === 0 ? -T - 0.02 : 0.045; L.dir = 1; body.add(L.g); shape(L, 0, L.zR, L.zL, 1); L.shownP = 0; });
    at = 0; drawDemo(0, true);
  }

  let lastDemo = 0;
  function drawDemo(t, force) {
    if (!book || !book.live) return;
    const vis = force || at === 2 || (leaves[1] && leaves[1].p > 0.02);
    if (!vis || (!force && t - lastDemo < 1 / 30)) return; lastDemo = t;
    const x = book.demoCtx; x.save(); x.translate(-DEMO.x, -DEMO.y); paper(x, true, 0); x.restore();
    x.save(); x.beginPath(); x.rect(0, 0, DEMO.w, DEMO.h); x.clip(); book.live.draw(x, DEMO.w, DEMO.h, t); x.restore();
    book.demoTex.needsUpdate = true;
  }

  // ---------- poses ----------
  function readingPose() {
    camera.updateMatrixWorld(true);
    const th = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect, tall = asp < 1;
    const fracW = tall ? 0.96 : 0.62, fracH = tall ? 0.5 : 0.76;
    const D = Math.max(HC / (fracH * 2 * th), (2 * WC + 1) / (fracW * 2 * th * asp));
    const visH = 2 * D * th;
    // a little below centre: clear of the name in the corner, above the page controls
    const pos = camera.localToWorld(new THREE.Vector3(0, tall ? visH * 0.04 : -visH * 0.025, -D));
    const q = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, 0)));
    return { pos, q };
  }
  // the shelf book's world pose that lines up with the reader's closed cover
  function shelfPoseFor(pose) {
    const qShelf = pose.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
    const coverW = pose.pos.clone().add(new THREE.Vector3(0, 0, Z_COVER).applyQuaternion(pose.q));
    const pos = coverW.sub(new THREE.Vector3(3.25, 0, 0).applyQuaternion(qShelf));
    return { pos, rot: new THREE.Euler().setFromQuaternion(qShelf) };
  }
  function setPose(p) { root.position.copy(p.pos); root.quaternion.copy(p.q); }

  // ---------- turning ----------
  function turnTo(i, target, dur, dir = 1) { const L = leaves[i]; L.from = L.p; L.to = target; L.t0 = performance.now(); L.dur = Math.max(1, dur * Math.abs(target - L.p)); L.dir = dir; L.anim = true; }
  function go(n) {
    if (!active || drag) return false;
    if (leaves.some(L => L.anim)) return false;
    const next = clamp(at + n, 1, leaves.length); if (next === at) return false;
    if (n > 0) turnTo(at, 1, 1150); else turnTo(at - 1, 0, 1150);
    at = next; onChange(at); return true;
  }

  // starts drawing the pages straight away; open() waits for them
  function load(b, html, coverMat) { building = prepare(b, html, coverMat).catch(() => null); return building; }
  async function open(done, shown) {
    const out = await building; building = null; if (!out) { done && done(false); return; }
    assemble(out); active = true; root.visible = true; setPose(readingPose()); body.position.x = -WC / 2;
    onChange(0); update(performance.now() / 1000); shown && shown();
    // cover swings open, then the page turns over to the live demo
    setTimeout(() => { turnTo(0, 1, 1300); at = 1; onChange(1); }, 40);
    setTimeout(() => { if (active && at === 1 && !drag) { turnTo(1, 1, 1250); at = 2; onChange(2); } done && done(true); }, 1750);
  }
  function close(done) {
    if (!active) { done && done(); return; }
    drag = null; const order = []; for (let i = leaves.length - 1; i >= 0; i--) if (leaves[i].p > 0.001 || leaves[i].to > 0) order.push(i);
    let k = 0; const step = () => { if (k >= order.length) { setTimeout(() => { at = 0; active = false; done && done(shelfPoseFor({ pos: root.position.clone(), q: root.quaternion.clone() })); }, order.length ? 640 : 0); return; } turnTo(order[k++], 0, 760); setTimeout(step, 300); };
    onChange(0); step();
  }
  function hide() { root.visible = false; active = false; clear(); }

  // ---------- dragging a page with the pointer ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hitX(cx, cy) {
    ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const meshes = []; body.traverse(o => { if (o.isMesh) meshes.push(o); });
    const h = ray.intersectObjects(meshes, false)[0]; if (!h) return null;
    return body.worldToLocal(h.point.clone()).x;
  }
  function pxPerUnit() { const a = root.localToWorld(new THREE.Vector3(0, 0, 0)).project(camera), b = root.localToWorld(new THREE.Vector3(W, 0, 0)).project(camera); return Math.abs(b.x - a.x) * innerWidth / 2 / W; }
  function down(cx, cy) {
    if (!active || leaves.some(L => L.anim)) return false;
    const x = hitX(cx, cy); if (x === null) return false;
    const right = x > 0; const i = right ? at : at - 1;
    if (i < 1 || i >= leaves.length) { drag = { right, x0: cx, idle: true }; return true; }
    drag = { i, right, x0: cx, ppu: pxPerUnit(), moved: false };
    return true;
  }
  function move(cx) {
    if (!drag || drag.idle) return;
    const dx = cx - drag.x0; if (Math.abs(dx) > 6) drag.moved = true; if (!drag.moved) return;
    const L = leaves[drag.i]; L.anim = false; L.dir = drag.right ? 1 : -1;
    const span = drag.ppu * W * 1.7;
    L.p = clamp(drag.right ? -dx / span : 1 - dx / span, 0, 1);
  }
  function up() {
    if (!drag) return false; const d = drag; drag = null;
    if (d.idle || !d.moved) { go(d.right ? 1 : -1); return true; }
    const L = leaves[d.i];
    const done = d.right ? L.p > 0.3 : L.p < 0.7;
    if (d.right) { if (done) { turnTo(d.i, 1, 950, 1); at = d.i + 1; } else turnTo(d.i, 0, 700, 1); }
    else { if (done) { turnTo(d.i, 0, 950, -1); at = d.i; } else turnTo(d.i, 1, 700, -1); }
    onChange(at); return true;
  }

  // ---------- per frame ----------
  function update(t) {
    if (!root.visible) return;
    const now = performance.now();
    leaves.forEach((L) => {
      if (L.anim) { const k = clamp((now - L.t0) / L.dur, 0, 1); L.p = L.from + (L.to - L.from) * easeIO(k); if (k >= 1) { L.p = L.to; L.anim = false; } }
      if (L.p !== L.shownP) { shape(L, L.p, L.zR, L.zL, L.dir || 1); L.shownP = L.p; }
    });
    if (book) {
      // the left cover lies low; the left page block builds up as the page is turned onto it
      const c = leaves[0] ? leaves[0].p : 0, g = leaves[1] ? smooth(0.55, 1, leaves[1].p) : 0;
      body.position.x = -WC / 2 * (1 - smooth(0, 0.9, c));
      book.lBoard.visible = c > 0.5; book.lBlock.visible = g > 0.001; book.lBlock.scale.z = Math.max(0.001, g); book.lBlock.position.z = -T - 0.02 + T * g / 2;
    }
    drawDemo(t, false);
  }

  return {
    load, open, close, hide, update, go, down, move, up,
    get active() { return active; }, get page() { return at; }, get pages() { return leaves.length; }, get dragging() { return !!drag; },
    set onChange(f) { onChange = f; },
    readingPose, shelfPoseFor, setPose,
    reframe() { if (active) setPose(readingPose()); },
    debugTurn(i, p, dir = 1) { const L = leaves[i]; if (!L) return; L.anim = false; L.dir = dir; L.p = p; },
  };
}
