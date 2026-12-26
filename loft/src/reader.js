// Book reader: an opened project book held in front of the camera. Pages are bendable sheets that turn
// with a real curl (the grabbed corner leads, the paper bows, then settles flat), and one page of every
// book is a small live demo of the project, redrawn while it is on show.
import * as THREE from 'three';
import { DEMOS } from './demos.js';

const W = 15.8, H = 23.6;       // page
const WC = 16.6, HC = 25.2;     // cover board (same as the shelf book's cover)
const T = 1.6;                  // page-block thickness on each side when open
const SEG = 36, ROWS = 10;
const PX = 768, PY = 1152;      // page canvas
const PAPER = '#f3ecdc', INK = '#0b1020', RED = '#a42a18', MUTED = '#3a4054';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------- page drawing ----------
function cnv() { const c = document.createElement('canvas'); c.width = PX; c.height = PY; return [c, c.getContext('2d')]; }
function texOf(c, renderer) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8; t.wrapS = THREE.RepeatWrapping; return t; }
let noiseImg = null;
function paper(x, spineLeft, num) {
  x.fillStyle = PAPER; x.fillRect(0, 0, PX, PY);
  if (!noiseImg) { const [c, n] = cnv(); const d = n.createImageData(PX, PY); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 18; d.data[i] = 120; d.data[i + 1] = 95; d.data[i + 2] = 60; d.data[i + 3] = v; } n.putImageData(d, 0, 0); noiseImg = c; }
  x.drawImage(noiseImg, 0, 0);
  const g = x.createLinearGradient(spineLeft ? 0 : PX, 0, spineLeft ? 90 : PX - 90, 0); g.addColorStop(0, 'rgba(80,60,30,.28)'); g.addColorStop(1, 'rgba(80,60,30,0)'); x.fillStyle = g; x.fillRect(0, 0, PX, PY);
  if (num) { x.fillStyle = MUTED; x.font = 'italic 26px "STIX Two Text", Georgia, serif'; x.textAlign = 'center'; x.fillText(String(num), PX / 2, PY - 52); x.textAlign = 'left'; }
}
function wrap(x, text, maxW) { const out = []; let line = ''; text.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
// writes paragraphs from y; shrinks the type until everything fits above maxY
function prose(x, items, y, maxY, { size = 34, bullet = false, color = INK } = {}) {
  for (let s = size; s >= 22; s -= 1) {
    x.font = `500 ${s}px "STIX Two Text", Georgia, serif`; const lh = s * 1.38, ind = bullet ? 30 : 0;
    const blocks = items.map(t => wrap(x, t, PX - 140 - ind)); const total = blocks.reduce((a, b) => a + b.length * lh + lh * 0.55, 0);
    if (y + total <= maxY || s === 22) {
      x.fillStyle = color; let yy = y;
      blocks.forEach(ls => { if (bullet) { x.fillStyle = RED; x.fillRect(70, yy - s * 0.32, 9, 9); x.fillStyle = color; } ls.forEach(l => { x.fillText(l, 70 + ind, yy); yy += lh; }); yy += lh * 0.55; });
      return yy;
    }
  }
  return y;
}
function heading(x, kicker, title, y = 120) {
  x.fillStyle = RED; x.font = 'italic 32px "STIX Two Text", Georgia, serif'; x.fillText(kicker, 70, y);
  x.fillStyle = INK; let s = 66; x.font = `600 ${s}px "STIX Two Text", Georgia, serif`; while (x.measureText(title).width > PX - 140 && s > 36) { s -= 2; x.font = `600 ${s}px "STIX Two Text", Georgia, serif`; }
  const ls = wrap(x, title, PX - 140); ls.forEach((l, i) => x.fillText(l, 70, y + 72 + i * s * 1.1));
  const yy = y + 72 + (ls.length - 1) * s * 1.1 + 34; x.fillStyle = 'rgba(178,50,31,.55)'; x.fillRect(70, yy, 130, 3); return yy + 64;
}

// pulls the readable parts out of a book's card HTML
function parse(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  const txt = (e) => (e && e.textContent || '').trim();
  const kind = txt(d.querySelector('.k')), title = txt(d.querySelector('h2'));
  const tools = txt(d.querySelector('.tools'));
  const paras = [...d.querySelectorAll('p:not(.k):not(.tools)')].map(txt).filter(Boolean);
  const items = [...d.querySelectorAll('li')].map(txt).filter(Boolean);
  const a = d.querySelector('a[href^="http"]'); const link = a ? a.getAttribute('href') : '';
  const wins = paras.filter(p => /place|won|winner/i.test(p));
  return { kind, title, tools, summary: paras[0] || '', rest: paras.slice(1).filter(p => !wins.includes(p)), items, wins, link };
}

function coverCanvas(b) {
  const [c, x] = cnv();
  x.fillStyle = b.col; x.fillRect(0, 0, PX, PY);
  x.globalAlpha = 0.05; x.fillStyle = '#000'; for (let y = 0; y < PY; y += 3) x.fillRect(0, y, PX, 1); x.globalAlpha = 1;
  x.strokeStyle = b.ink; x.lineWidth = 6; x.strokeRect(50, 50, PX - 100, PY - 100); x.lineWidth = 2; x.strokeRect(68, 68, PX - 136, PY - 136);
  x.fillStyle = b.ink; x.textAlign = 'center';
  x.font = `400 ${b.title.length > 11 ? 92 : 112}px "STIX Two Text", Georgia, serif`; x.fillText(b.title, PX / 2, 380);
  x.font = 'italic 50px "STIX Two Text", Georgia, serif'; x.fillText(b.sub, PX / 2, 470);
  x.lineWidth = 5; x.beginPath(); x.arc(PX / 2, 720, 105, 0, 7); x.stroke(); x.beginPath(); x.ellipse(PX / 2, 720, 165, 52, -0.4, 0, 7); x.stroke(); x.beginPath(); x.arc(PX / 2, 720, 18, 0, 7); x.fill();
  x.font = '500 33px "Instrument Sans", sans-serif'; x.fillText('VRUSHANK TIPNIS', PX / 2, PY - 120); x.textAlign = 'left';
  return c;
}
function endpaper(b) {
  const [c, x] = cnv(); x.fillStyle = b.col; x.fillRect(0, 0, PX, PY);
  x.globalAlpha = 0.16; x.strokeStyle = b.ink; x.lineWidth = 2;
  for (let i = -PY; i < PX; i += 38) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + PY, PY); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = PAPER; x.fillRect(150, 400, PX - 300, 300);
  x.fillStyle = MUTED; x.textAlign = 'center'; x.font = 'italic 30px "STIX Two Text", Georgia, serif'; x.fillText('from the shelf of', PX / 2, 515);
  x.fillStyle = INK; x.font = '400 46px "STIX Two Text", Georgia, serif'; x.fillText('Vrushank Tipnis', PX / 2, 585); x.textAlign = 'left';
  return c;
}

// ---------- a bendable sheet ----------
function makeLeaf(w, h, front, back, rigid, segs = SEG) {
  const geo = new THREE.PlaneGeometry(w, h, segs, ROWS); geo.translate(w / 2, 0, 0);
  const rest = geo.attributes.position.array.slice();
  // matte paper: diffuse light only, no glossy reflection to grey out the ink
  const mat = (tex, side) => new THREE.MeshLambertMaterial({ map: tex, side, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, toneMapped: false });
  back.repeat.x = -1; back.offset.x = 1; // read correctly once the sheet lies on the left
  const g = new THREE.Group();
  const f = new THREE.Mesh(geo, mat(front, THREE.FrontSide)), bk = new THREE.Mesh(geo, mat(back, THREE.BackSide));
  f.castShadow = bk.castShadow = false; f.receiveShadow = bk.receiveShadow = false;
  g.add(f, bk);
  return { g, geo, rest, w, h, rigid, p: 0, from: 0, to: 0, t0: 0, dur: 1, segs, meshes: [f, bk], dirty: true };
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
      a[i] = x; a[i + 1] = L.rest[i + 1]; a[i + 2] = z + z0;
    }
  }
  pos.needsUpdate = true; L.geo.computeVertexNormals(); L.geo.computeBoundingSphere();
}

export function createReader({ scene, camera, renderer }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const body = new THREE.Group(); root.add(body); // shifted so the closed book, then the spread, sits centred
  let book = null, leaves = [], at = 0, active = false, live = null, demoTex = null, demoLeaf = -1, lastDemo = 0, drag = null, onChange = () => {};
  const st = { pose: null, poseFrom: null, poseT0: 0, poseDur: 1, done: null };

  function clear() {
    body.children.slice().forEach(o => { body.remove(o); o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); [].concat(m.material).forEach(mt => { mt.map && mt.map.dispose(); mt.dispose(); }); } }); });
    leaves = []; live = null; demoTex = null; demoLeaf = -1;
  }

  // builds the book for one shelf entry: cover, two turning leaves, and the last page
  function build(b, html) {
    clear(); const P = parse(html); book = { b, P };
    const intern = b.kind === 'internship';
    const pages = [];
    // 1 right: title page
    { const [c, x] = cnv(); paper(x, true, 1); let y = heading(x, P.kind, P.title, 150); y = prose(x, [P.summary], y, PY - 420, { size: 38 });
      x.fillStyle = MUTED; x.font = 'italic 30px "STIX Two Text", Georgia, serif'; x.fillText(intern ? 'Turn the page for what I built there.' : 'Turn the page to see it run.', 70, PY - 140); pages.push(c); }
    // 2 left: details
    { const [c, x] = cnv(); paper(x, false, 2); let y = heading(x, intern ? 'what I did' : 'how it works', intern ? 'The work' : P.title, 120);
      const list = P.items.length ? P.items : [P.summary, ...P.rest].filter(Boolean); prose(x, list, y, PY - 110, { size: 34, bullet: P.items.length > 0 }); pages.push(c); }
    // 3 right: live demo (canvas redrawn while visible)
    const demo = DEMOS[b.name]; const [dc, dx] = cnv(); paper(dx, true, 3); pages.push(dc);
    // 4 left: wins and tools
    { const [c, x] = cnv(); paper(x, false, 4); let y = heading(x, 'the record', P.wins.length ? 'What it won' : 'In short', 120);
      const lines = [...P.wins, ...P.rest.filter(r => r !== P.summary)]; if (!lines.length) lines.push(P.summary);
      y = prose(x, lines, y, PY - 360, { size: 34 });
      if (P.tools) { x.fillStyle = RED; x.font = 'italic 28px "STIX Two Text", Georgia, serif'; x.fillText('built with', 70, Math.max(y + 20, PY - 300)); prose(x, [P.tools], Math.max(y + 70, PY - 250), PY - 110, { size: 32, color: MUTED }); }
      pages.push(c); }
    // 5 right: the end
    { const [c, x] = cnv(); paper(x, true, 5); let y = heading(x, 'the end', P.link ? 'See the code' : 'Thanks for reading', 150);
      const host = P.link ? P.link.replace(/^https?:\/\//, '') : '';
      y = prose(x, P.link ? ['Everything in this book is on GitHub:', host, 'Use Open on GitHub below the book, or put the book back on the shelf.'] : ['Put the book back on the shelf, or pick another one.'], y, PY - 120, { size: 34 }); pages.push(c); }

    const tx = pages.map(c => texOf(c, renderer));
    const coverT = texOf(coverCanvas(b), renderer), endT = texOf(endpaper(b), renderer);
    // back board under everything, and the two page blocks
    const boardM = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.col), roughness: 0.65 });
    const blockM = new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.95 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(WC, HC, 0.35), boardM); board.position.set(WC / 2, 0, -T - 0.2); body.add(board);
    const rBlock = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), blockM); rBlock.position.set(W / 2 + 0.1, 0, -T / 2 - 0.02); body.add(rBlock);
    const lBlock = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), blockM.clone()); lBlock.position.set(-W / 2 - 0.1, 0, -T / 2 - 0.02); lBlock.scale.z = 0.001; lBlock.visible = false; body.add(lBlock);
    const lBoard = new THREE.Mesh(new THREE.BoxGeometry(WC, HC, 0.35), boardM.clone()); lBoard.position.set(-WC / 2, 0, -T - 0.2); lBoard.visible = false; body.add(lBoard);
    book.lBlock = lBlock; book.lBoard = lBoard;
    // last right-hand page lies on the right block
    const last = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tx[4], emissive: 0xffffff, emissiveMap: tx[4], emissiveIntensity: 0.3, toneMapped: false }));
    last.position.set(W / 2 + 0.1, 0, 0.004); body.add(last);
    // leaves: cover (rigid), then two pages
    const cover = makeLeaf(WC, HC, coverT, endT, true, 4);
    const l1 = makeLeaf(W, H, tx[0], tx[1], false), l2 = makeLeaf(W, H, tx[2], tx[3], false);
    l1.g.position.x = l2.g.position.x = 0.1;
    leaves = [cover, l1, l2];
    leaves.forEach((L, i) => { L.zR = 0.03 + (leaves.length - i) * 0.025; L.zL = i === 0 ? -T - 0.02 : 0.02 + i * 0.025; L.dir = 1; body.add(L.g); shape(L, 0, L.zR, L.zL, 1); });
    live = demo ? demo() : null; demoTex = tx[2]; demoLeaf = 2; book.demoCanvas = dc; book.demoCtx = dx;
    at = 0; drawDemo(0, true);
  }

  function drawDemo(t, force) {
    if (!live || !book) return;
    const vis = at === 2 || leaves[1].p > 0.02 && leaves[2].p < 0.98 || force;
    if (!vis) return;
    if (!force && t - lastDemo < 1 / 30) return; lastDemo = t;
    const x = book.demoCtx; paper(x, true, 3);
    x.fillStyle = RED; x.font = 'italic 30px "STIX Two Text", Georgia, serif'; x.fillText(live.kicker || 'live', 70, 120);
    x.fillStyle = INK; x.font = '600 52px "STIX Two Text", Georgia, serif'; x.fillText(live.title, 70, 190);
    x.save(); x.beginPath(); x.rect(60, 240, PX - 120, 700); x.clip(); x.translate(60, 240); live.draw(x, PX - 120, 700, t); x.restore();
    x.fillStyle = MUTED; prose(x, [live.caption], 1000, PY - 96, { size: 29, color: MUTED });
    demoTex.needsUpdate = true;
  }

  // ---------- poses ----------
  function readingPose() {
    camera.updateMatrixWorld(true);
    const th = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect, tall = asp < 1;
    const fracW = tall ? 0.94 : 0.54, fracH = tall ? 0.46 : 0.66;
    const D = Math.max(HC / (fracH * 2 * th), (2 * WC + 1) / (fracW * 2 * th * asp));
    const visH = 2 * D * th;
    // a little below centre: clear of the name in the corner, above the page controls
    const pos = camera.localToWorld(new THREE.Vector3(0, tall ? visH * 0.04 : -visH * 0.02, -D));
    const q = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0, 0)));
    return { pos, q };
  }
  // the shelf book's world pose that lines up with the reader's closed cover
  function shelfPoseFor(pose) {
    const qShelf = pose.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
    const zCover = leaves.length ? leaves[0].zR : 0.1;
    // reader closed: cover centre at body (WC/2, 0, zCover) with body shifted by -WC/2
    const coverW = pose.pos.clone().add(new THREE.Vector3(0, 0, zCover).applyQuaternion(pose.q));
    const pos = coverW.sub(new THREE.Vector3(3.25, 0, 0).applyQuaternion(qShelf));
    return { pos, rot: new THREE.Euler().setFromQuaternion(qShelf) };
  }
  function setPose(p) { root.position.copy(p.pos); root.quaternion.copy(p.q); }
  function moveTo(p, dur, done) { st.poseFrom = { pos: root.position.clone(), q: root.quaternion.clone() }; st.pose = p; st.poseT0 = performance.now(); st.poseDur = dur; st.done = done; }

  // ---------- turning ----------
  function turnTo(i, target, dur, dir = 1) { const L = leaves[i]; L.from = L.p; L.to = target; L.t0 = performance.now(); L.dur = Math.max(1, dur * Math.abs(target - L.p)); L.dir = dir; L.anim = true; }
  function go(n) {
    if (!active || drag) return false;
    if (leaves.some(L => L.anim)) return false;
    const next = clamp(at + n, 1, leaves.length); if (next === at) return false;
    if (n > 0) turnTo(at, 1, 1100); else turnTo(at - 1, 0, 1100);
    at = next; onChange(at); return true;
  }

  function open(b, html, fromShelfPose, done) {
    build(b, html); active = true; root.visible = true;
    const target = readingPose(); setPose(target); body.position.x = -WC / 2;
    onChange(0);
    // cover swings open, then the first page turns straight to the demo
    setTimeout(() => { turnTo(0, 1, 1250); at = 1; onChange(1); }, 60);
    setTimeout(() => { if (active && at === 1 && !drag) { turnTo(1, 1, 1150); at = 2; onChange(2); } done && done(); }, 1700);
  }
  function close(done) {
    if (!active) { done && done(); return; }
    drag = null; const order = []; for (let i = leaves.length - 1; i >= 0; i--) if (leaves[i].p > 0.001 || leaves[i].to > 0) order.push(i);
    let k = 0; const step = () => { if (k >= order.length) { setTimeout(() => { at = 0; active = false; done && done(shelfPoseFor({ pos: root.position.clone(), q: root.quaternion.clone() })); }, order.length ? 520 : 0); return; } turnTo(order[k++], 0, 700); setTimeout(step, 230); };
    onChange(0); step();
  }
  function hide() { root.visible = false; active = false; clear(); book = null; }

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
    if (i < 1 || i >= leaves.length) { drag = { tap: true, right, x0: cx, idle: true }; return true; }
    drag = { i, right, x0: cx, y0: cy, ppu: pxPerUnit(), p0: leaves[i].p, moved: false };
    return true;
  }
  function move(cx) {
    if (!drag || drag.idle) return;
    const dx = cx - drag.x0; if (Math.abs(dx) > 6) drag.moved = true; if (!drag.moved) return;
    const L = leaves[drag.i]; L.anim = false; L.dir = drag.right ? 1 : -1;
    const span = drag.ppu * W * 1.7;
    L.p = clamp(drag.right ? -dx / span : 1 - dx / span, 0, 1);
  }
  function up(cx) {
    if (!drag) return false; const d = drag; drag = null;
    if (d.idle || !d.moved) { go(d.right ? 1 : -1); return true; }
    const L = leaves[d.i];
    const done = d.right ? L.p > 0.3 : L.p < 0.7;
    if (d.right) { if (done) { turnTo(d.i, 1, 900, 1); at = d.i + 1; } else turnTo(d.i, 0, 700, 1); }
    else { if (done) { turnTo(d.i, 0, 900, -1); at = d.i; } else turnTo(d.i, 1, 700, -1); }
    onChange(at); return true;
  }

  // ---------- per frame ----------
  function update(t) {
    if (!root.visible) return;
    const now = performance.now();
    if (st.pose) { const k = easeIO(clamp((now - st.poseT0) / st.poseDur, 0, 1)); root.position.lerpVectors(st.poseFrom.pos, st.pose.pos, k); root.quaternion.slerpQuaternions(st.poseFrom.q, st.pose.q, k); if (k >= 1) { const d = st.done; st.pose = null; st.done = null; d && d(); } }
    leaves.forEach((L, i) => {
      if (L.anim) { const k = clamp((now - L.t0) / L.dur, 0, 1); const e = i === 0 ? easeIO(k) : 1 - Math.pow(1 - k, 3) * (1 - k * 0.2); L.p = L.from + (L.to - L.from) * e; if (k >= 1) { L.p = L.to; L.anim = false; } }
      if (L.p !== L.shownP) { shape(L, L.p, L.zR, L.zL, L.dir || 1); L.shownP = L.p; }
    });
    if (book) {
      // the left cover lies low; the left page block builds up as pages are turned onto it
      const c = leaves[0] ? leaves[0].p : 0, g = leaves[1] ? smooth(0.55, 1, leaves[1].p) : 0;
      body.position.x = -WC / 2 * (1 - smooth(0, 0.85, c));
      book.lBoard.visible = c > 0.5; book.lBlock.visible = g > 0.001; book.lBlock.scale.z = Math.max(0.001, g); book.lBlock.position.z = -T - 0.02 + T * g / 2;
    }
    drawDemo(t, false);
  }

  return {
    open, close, hide, update, go, down, move, up,
    get active() { return active; }, get page() { return at; }, get pages() { return leaves.length; }, get dragging() { return !!drag; },
    set onChange(f) { onChange = f; },
    readingPose, shelfPoseFor, setPose,
    reframe() { if (active) setPose(readingPose()); },
    debugTurn(i, p, dir = 1) { const L = leaves[i]; if (!L) return; L.anim = false; L.dir = dir; L.p = p; },
  };
}
