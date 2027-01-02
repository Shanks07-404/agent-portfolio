// Live demo pages for the reader: one small animated sketch per book, drawn on the page canvas.
// Each factory returns { kicker, title, caption, draw(ctx, w, h, t) } with t in seconds.
const INK = '#0b1020', RED = '#a42a18', GREEN = '#2f7d5b', BLUE = '#2f5d8a', MUTED = '#3a4054', GOLD = '#9a6a10', LINE = 'rgba(18,26,46,.32)';
const sans = (s, w = 500) => `${w} ${s}px "Instrument Sans", sans-serif`;
const serif = (s) => `500 ${s}px "STIX Two Text", Georgia, serif`;
const mono = (s) => `600 ${s}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function frame(x, w, h) { x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); }

// GradScope: a real logistic regression, trained by gradient descent while you watch
function gradscope() {
  let r = rnd(7), pts = [], wv = [0, 0, 0], step = 0, last = 0, rest = 0;
  const reset = () => { pts = []; const a = r() * Math.PI; for (let i = 0; i < 46; i++) { const c = i % 2; const cx = c ? 0.32 : 0.68, cy = c ? 0.62 : 0.36; pts.push([cx + (r() - 0.5) * 0.42 + Math.cos(a) * 0.02, cy + (r() - 0.5) * 0.42, c]); } wv = [r() - 0.5, r() - 0.5, 0]; step = 0; rest = 0; };
  reset();
  const loss = () => pts.reduce((s, [px, py, c]) => { const z = wv[0] * (px - 0.5) * 6 + wv[1] * (py - 0.5) * 6 + wv[2]; const p = 1 / (1 + Math.exp(-z)); return s - (c ? Math.log(p + 1e-9) : Math.log(1 - p + 1e-9)); }, 0) / pts.length;
  return {
    kicker: 'live, a real tiny model', title: 'Watch it learn',
    caption: 'Each frame runs one step of gradient descent on these points. The line is where the model is unsure; the loss falls as it learns.',
    draw(x, w, h, t) {
      if (t - last > 1 / 30) { last = t; if (step < 160) { const g = [0, 0, 0]; pts.forEach(([px, py, c]) => { const X = (px - 0.5) * 6, Y = (py - 0.5) * 6; const p = 1 / (1 + Math.exp(-(wv[0] * X + wv[1] * Y + wv[2]))); const e = p - c; g[0] += e * X; g[1] += e * Y; g[2] += e; }); for (let k = 0; k < 3; k++) wv[k] -= 0.35 * g[k] / pts.length; step++; } else if ((rest += 1 / 30) > 2.5) reset(); }
      const ph = h - 90; frame(x, w, ph);
      // shaded halves
      const cell = 18; for (let gx = 0; gx < w; gx += cell) for (let gy = 0; gy < ph; gy += cell) { const X = ((gx + cell / 2) / w - 0.5) * 6, Y = ((gy + cell / 2) / ph - 0.5) * 6; const p = 1 / (1 + Math.exp(-(wv[0] * X + wv[1] * Y + wv[2]))); x.fillStyle = p > 0.5 ? `rgba(47,125,91,${(p - 0.5) * 0.32})` : `rgba(178,50,31,${(0.5 - p) * 0.32})`; x.fillRect(gx, gy, cell, cell); }
      // boundary line w0 X + w1 Y + w2 = 0, kept inside the plot
      x.save(); x.beginPath(); x.rect(0, 0, w, ph); x.clip();
      x.strokeStyle = INK; x.lineWidth = 4; x.beginPath();
      if (Math.abs(wv[1]) > 1e-3) { const yAt = (X) => -(wv[0] * X + wv[2]) / wv[1]; x.moveTo(0, (yAt(-3) / 6 + 0.5) * ph); x.lineTo(w, (yAt(3) / 6 + 0.5) * ph); } x.stroke();
      x.restore();
      pts.forEach(([px, py, c]) => { x.beginPath(); x.arc(px * w, py * ph, 9, 0, 7); x.fillStyle = c ? GREEN : RED; x.fill(); x.strokeStyle = '#f3ecdc'; x.lineWidth = 2; x.stroke(); });
      x.fillStyle = INK; x.font = mono(26); x.fillText(`step ${String(step).padStart(3, ' ')}    loss ${loss().toFixed(3)}`, 0, h - 30);
    }
  };
}

// FourierLens: epicycles (a DFT of a closed path) drawing the shape back
function fourier() {
  const N = 160, path = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; const r = 0.3 + 0.1 * Math.cos(5 * a) + 0.04 * Math.sin(3 * a); path.push([Math.cos(a) * r, Math.sin(a) * r * 0.92]); }
  const C = []; for (let k = -N / 2; k < N / 2; k++) { let re = 0, im = 0; path.forEach(([px, py], n) => { const ph = -2 * Math.PI * k * n / N; re += px * Math.cos(ph) - py * Math.sin(ph); im += px * Math.sin(ph) + py * Math.cos(ph); }); re /= N; im /= N; C.push({ k, amp: Math.hypot(re, im), ph: Math.atan2(im, re) }); }
  C.sort((a, b) => b.amp - a.amp); const use = C.slice(0, 18); let trail = [], lastN = -1;
  return {
    kicker: 'live sketch', title: 'Circles that draw',
    caption: 'A shape split into spinning circles (its Fourier terms). Added tip to tip, they trace the shape again: the same sin and cos features a model learns from.',
    draw(x, w, h, t) {
      const s = Math.min(w, h - 60) * 1.05, cx = w / 2, cy = (h - 60) / 2; frame(x, w, h - 60);
      const tt = (t * 0.12) % 1, n = Math.floor(tt * 400); if (n < lastN) trail = []; lastN = n;
      let px = cx, py = cy;
      use.forEach(c => { const a = c.ph + 2 * Math.PI * c.k * tt, r = c.amp * s; x.strokeStyle = 'rgba(47,93,138,.28)'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, r, 0, 7); x.stroke(); const nx = px + Math.cos(a) * r, ny = py + Math.sin(a) * r; x.strokeStyle = BLUE; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; });
      trail.push([px, py]); x.strokeStyle = RED; x.lineWidth = 4; x.beginPath(); trail.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
      x.beginPath(); x.arc(px, py, 7, 0, 7); x.fillStyle = RED; x.fill();
      x.fillStyle = INK; x.font = mono(26); x.fillText(`${use.length} circles`, 0, h - 16);
    }
  };
}

// Project Hermes: scan lunar terrain for slope and craters, pick a landing zone, call it
function hermes() {
  const G = 36, hgt = []; const r = rnd(11);
  const craters = Array.from({ length: 7 }, () => [r() * G, r() * G, 2 + r() * 4]);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let v = 0.5 + 0.18 * Math.sin(i * 0.31) * Math.cos(j * 0.27) + 0.1 * Math.sin(i * 0.9 + j * 0.7); craters.forEach(([a, b, s]) => { const d = Math.hypot(i - a, j - b) / s; if (d < 1.3) v += d < 1 ? -0.35 * (1 - d * d) : 0.12 * (1.3 - d) / 0.3; }); hgt.push(v); }
  const risk = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const at = (a, b) => hgt[clamp(b, 0, G - 1) * G + clamp(a, 0, G - 1)]; risk.push(Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1))); }
  { const srt = risk.slice().sort((a, b) => a - b), q = srt[Math.floor(srt.length * 0.8)] || 1; for (let k = 0; k < risk.length; k++) risk[k] = risk[k] / q * 0.5; } // top fifth of slopes count as risky
  let best = 0, bs = 1e9; for (let j = 3; j < G - 3; j++) for (let i = 3; i < G - 3; i++) { let s = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) s += risk[(j + b) * G + i + a]; if (s < bs) { bs = s; best = j * G + i; } }
  return {
    kicker: 'live sketch', title: 'Find a safe spot',
    caption: 'The scan scores every patch of the elevation map for slope and craters (red is risky), then picks the calmest landing zone and makes the call.',
    draw(x, w, h, t) {
      const size = Math.min(w, h - 80), cs = size / G, ox = (w - size) / 2; const tt = t % 7, scan = clamp(tt / 3.2, 0, 1) * G;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const v = clamp(hgt[j * G + i], 0, 1); const g = Math.round(90 + v * 130); x.fillStyle = `rgb(${g},${g},${g - 6})`; x.fillRect(ox + i * cs, j * cs, cs + 1, cs + 1); if (j < scan) { const k = clamp(risk[j * G + i], 0, 1); x.fillStyle = k > 0.45 ? `rgba(178,50,31,${0.25 + k * 0.4})` : 'rgba(47,125,91,.22)'; x.fillRect(ox + i * cs, j * cs, cs + 1, cs + 1); } }
      if (tt < 3.2) { x.fillStyle = 'rgba(243,236,220,.9)'; x.fillRect(ox, scan * cs - 2, size, 4); }
      frame(x, w, size);
      if (tt > 3.4) { const bi = best % G, bj = Math.floor(best / G); const px = ox + (bi + 0.5) * cs, py = (bj + 0.5) * cs, rr = cs * 2.6 * (tt < 4 ? (tt - 3.4) / 0.6 : 1); x.strokeStyle = '#1f6f4a'; x.lineWidth = 5; x.strokeRect(px - rr, py - rr, rr * 2, rr * 2);
        if (tt > 4) { const ly = py - 140 * clamp(1 - (tt - 4) / 1.6, 0, 1) - 26; x.fillStyle = INK; x.beginPath(); x.moveTo(px - 16, ly + 18); x.lineTo(px + 16, ly + 18); x.lineTo(px + 9, ly - 10); x.lineTo(px - 9, ly - 10); x.fill(); x.fillRect(px - 20, ly + 18, 6, 10); x.fillRect(px + 14, ly + 18, 6, 10); } }
      x.font = sans(30, 600); x.fillStyle = tt > 4 ? GREEN : MUTED; x.fillText(tt < 3.2 ? 'scanning terrain…' : tt < 4 ? 'zone found' : 'SAFE  ·  descend', 0, h - 22);
    }
  };
}

// ProjectKit: a bill of materials fills in, the faculty interlock clears, a QR code hands it over
function projectkit() {
  const rows = [['Arduino Uno', 2], ['Ultrasonic sensor', 4], ['Servo motor', 2], ['Jumper wire set', 1], ['Soldering station', 1]];
  const qr = rnd(5); const bits = Array.from({ length: 21 * 21 }, () => qr() > 0.5);
  return {
    kicker: 'live sketch', title: 'Request to handover',
    caption: 'A student asks for parts, AI drafts the bill of materials, risky items wait for faculty approval, and a QR code closes the handover at the lab counter.',
    draw(x, w, h, t) {
      const tt = t % 9; frame(x, w, h - 10);
      x.font = sans(28, 600); x.fillStyle = INK; x.fillText('Bill of materials', 28, 56);
      rows.forEach(([n, q], i) => { const on = tt > 0.6 + i * 0.5; const y = 104 + i * 54; x.fillStyle = on ? INK : 'rgba(18,26,46,.25)'; x.font = sans(27, 400); x.fillText(n, 28, y); x.fillText('× ' + q, w - 210, y); if (on) { x.strokeStyle = GREEN; x.lineWidth = 5; x.beginPath(); x.moveTo(w - 90, y - 10); x.lineTo(w - 78, y + 2); x.lineTo(w - 54, y - 24); x.stroke(); } x.fillStyle = LINE; x.fillRect(28, y + 20, w - 56, 2); });
      const iy = 404, ok = tt > 4.6; x.fillStyle = ok ? 'rgba(47,125,91,.14)' : 'rgba(176,125,30,.14)'; x.fillRect(28, iy - 40, w - 56, 66);
      x.fillStyle = ok ? GREEN : GOLD; x.font = sans(27, 600); x.fillText(tt < 3.3 ? '' : ok ? 'Safety interlock: approved by faculty' : 'Safety interlock: waiting for faculty…', 48, iy);
      if (tt > 5.4) { const s = 8, ox = w / 2 - 21 * s / 2, oy = 470; x.fillStyle = '#fff'; x.fillRect(ox - 12, oy - 12, 21 * s + 24, 21 * s + 24); const n = Math.min(441, Math.floor((tt - 5.4) * 400)); for (let k = 0; k < n; k++) if (bits[k] || ((k % 21 < 7 || k % 21 > 13) && (Math.floor(k / 21) < 7) && ((k % 21) % 6 === 0 || Math.floor(k / 21) % 6 === 0))) { x.fillStyle = INK; x.fillRect(ox + (k % 21) * s, oy + Math.floor(k / 21) * s, s, s); } }
    }
  };
}

// Cassini Vivant: frost risk across a vineyard through one cold night
function cassini() {
  const R = 9, V = 14, r = rnd(3), low = Array.from({ length: R }, (_, i) => 0.5 + 0.5 * Math.sin(i * 0.8 + 1.3) + r() * 0.2);
  return {
    kicker: 'live sketch', title: 'A cold night, row by row',
    caption: 'As the night cools, cold air pools in the low rows first. The model flags which rows will hit frost and when, so growers protect only those.',
    draw(x, w, h, t) {
      const tt = (t % 10) / 10, hour = 22 + tt * 8, temp = 9 - tt * 11; const gh = h - 120; frame(x, w, gh);
      for (let i = 0; i < R; i++) { const y = 40 + i * (gh - 70) / (R - 1); const tRow = temp - low[i] * 2.4; const risk = clamp((1.5 - tRow) / 4, 0, 1);
        x.strokeStyle = 'rgba(90,70,40,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(30, y); x.lineTo(w - 30, y); x.stroke();
        for (let k = 0; k < V; k++) { const vx = 46 + k * (w - 92) / (V - 1); x.beginPath(); x.arc(vx, y, 11, 0, 7); x.fillStyle = risk > 0.5 ? `rgba(47,93,138,${0.5 + risk * 0.5})` : risk > 0.15 ? 'rgba(176,125,30,.75)' : 'rgba(47,125,91,.8)'; x.fill(); }
        if (risk > 0.5) { x.fillStyle = BLUE; x.font = sans(22, 600); x.fillText('frost', w - 92, y - 18); } }
      const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 60 / 10) * 10;
      x.fillStyle = INK; x.font = mono(28); x.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}   air ${temp.toFixed(1)}°C`, 0, h - 64);
      x.font = sans(22, 500); [[GREEN, 'safe'], [GOLD, 'watch'], [BLUE, 'frost']].forEach(([c, l], i) => { x.fillStyle = c; x.beginPath(); x.arc(10 + i * 150, h - 22, 9, 0, 7); x.fill(); x.fillStyle = MUTED; x.fillText(l, 28 + i * 150, h - 14); });
    }
  };
}

// vtdb: keys go into a B+tree; each commit changes the path to the root and the root hash
function vtdb() {
  const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  const all = [12, 47, 5, 33, 71, 20, 58, 9, 64, 26, 88, 40]; let lastK = -1;
  return {
    kicker: 'live sketch', title: 'Every commit, one root hash',
    caption: 'Writes copy only the path from the changed leaf to the root, so the old tree stays intact and each commit has one hash that proves its whole state.',
    draw(x, w, h, t) {
      const k = Math.floor(t / 1.3) % (all.length + 2), keys = all.slice(0, Math.min(k, all.length)).sort((a, b) => a - b), fresh = all[k - 1]; lastK = k;
      frame(x, w, h - 90);
      const per = 3, leaves = []; for (let i = 0; i < keys.length; i += per) leaves.push(keys.slice(i, i + per)); if (!leaves.length) leaves.push([]);
      const lw = Math.min(150, (w - 40) / leaves.length - 14), ly = 400; const pos = leaves.map((_, i) => 20 + i * (w - 40) / leaves.length + ((w - 40) / leaves.length - lw) / 2);
      const hot = leaves.findIndex(l => l.includes(fresh));
      const rx = w / 2 - 120, ry = 90; x.lineWidth = 3;
      leaves.forEach((l, i) => { x.strokeStyle = i === hot ? RED : LINE; x.beginPath(); x.moveTo(w / 2, ry + 70); x.lineTo(pos[i] + lw / 2, ly); x.stroke(); });
      x.fillStyle = hot >= 0 ? 'rgba(178,50,31,.12)' : 'rgba(18,26,46,.06)'; x.fillRect(rx, ry, 240, 70); x.strokeStyle = hot >= 0 ? RED : INK; x.strokeRect(rx, ry, 240, 70);
      x.fillStyle = INK; x.font = mono(24); x.fillText('root ' + fnv(keys.join(',')).slice(0, 6), rx + 22, ry + 44);
      leaves.forEach((l, i) => { x.fillStyle = i === hot ? 'rgba(178,50,31,.12)' : 'rgba(18,26,46,.05)'; x.fillRect(pos[i], ly, lw, 64); x.strokeStyle = i === hot ? RED : INK; x.strokeRect(pos[i], ly, lw, 64); x.fillStyle = INK; x.font = mono(l.length > 2 && lw < 120 ? 18 : 22); x.fillText(l.join(' '), pos[i] + 10, ly + 40); });
      x.fillStyle = INK; x.font = mono(26); x.fillText(fresh !== undefined && k <= all.length ? `commit ${k}: put ${fresh}` : 'replaying from empty…', 0, h - 44);
      x.fillStyle = MUTED; x.font = mono(22); x.fillText('root hash ' + fnv(keys.join(',')), 0, h - 8);
    }
  };
}

// TechnoCIT: agents hand questions to the specialist that owns them
function technocit() {
  const nodes = { you: [0.12, 0.5, 'You'], router: [0.45, 0.5, 'Router agent'], hr: [0.82, 0.18, 'HR agent'], fin: [0.82, 0.5, 'Finance agent'], it: [0.82, 0.82, 'IT agent'] };
  const qs = [['How many leave days do I have?', 'hr'], ['Was my March invoice paid?', 'fin'], ['Reset my VPN password', 'it']];
  return {
    kicker: 'live sketch', title: 'Agents that hand off',
    caption: 'One agent takes the question, sees it belongs to another domain, and delegates it over an agent-to-agent protocol to the specialist, which answers back.',
    draw(x, w, h, t) {
      const gh = h - 120, P = (k) => [nodes[k][0] * w, nodes[k][1] * gh]; frame(x, w, gh);
      const cyc = Math.floor(t / 4) % qs.length, tt = (t % 4) / 4, [q, dest] = qs[cyc];
      const legs = [['you', 'router'], ['router', dest], [dest, 'router'], ['router', 'you']];
      x.lineWidth = 3; ['hr', 'fin', 'it'].forEach(k => { x.strokeStyle = k === dest ? 'rgba(178,50,31,.6)' : LINE; const [a, b] = P('router'), [c, d] = P(k); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); });
      x.strokeStyle = LINE; x.beginPath(); x.moveTo(...P('you')); x.lineTo(...P('router')); x.stroke();
      Object.keys(nodes).forEach(k => { const [a, b] = P(k); const on = k === dest || k === 'router' || k === 'you'; x.fillStyle = on ? (k === dest ? 'rgba(178,50,31,.14)' : 'rgba(18,26,46,.08)') : 'rgba(18,26,46,.03)'; x.beginPath(); x.arc(a, b, 46, 0, 7); x.fill(); x.strokeStyle = k === dest ? RED : INK; x.lineWidth = 3; x.stroke(); x.fillStyle = INK; x.font = sans(22, 500); x.textAlign = 'center'; x.fillText(nodes[k][2], a, b + 80); x.textAlign = 'left'; });
      const li = Math.min(3, Math.floor(tt * 4)), lt = tt * 4 - li; const [s, e] = legs[li]; const [a, b] = P(s), [c, d] = P(e); const mx = a + (c - a) * lt, my = b + (d - b) * lt;
      x.beginPath(); x.arc(mx, my, 13, 0, 7); x.fillStyle = li < 2 ? BLUE : GREEN; x.fill();
      x.fillStyle = INK; x.font = serif(28); x.fillText('“' + q + '”', 0, h - 66);
      x.fillStyle = MUTED; x.font = sans(22, 500); x.fillText(li === 0 ? 'asked' : li === 1 ? 'delegated to ' + nodes[dest][2] : li === 2 ? 'answered' : 'back to you', 0, h - 24);
    }
  };
}

// Krutanic: seasonal sales bars, then a price estimate for a car listing
function krutanic() {
  const m = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], v = m.map((_, i) => 0.45 + 0.3 * Math.sin((i - 2) / 12 * Math.PI * 2) + (i > 9 ? 0.2 : 0) + 0.05 * Math.sin(i * 2.3));
  return {
    kicker: 'live sketch', title: 'From raw sales to a price',
    caption: 'Raw transactions become monthly trends that show the seasonal peaks. A Random Forest trained on 2,500+ car records then estimates a fair price.',
    draw(x, w, h, t) {
      const tt = t % 9, gh = 360; frame(x, w, gh + 20);
      const bw = (w - 60) / 12; m.forEach((l, i) => { const k = clamp((tt - i * 0.12) / 0.6, 0, 1); const bh = v[i] * (gh - 70) * k; x.fillStyle = i > 9 || i === 3 ? RED : BLUE; x.globalAlpha = 0.8; x.fillRect(30 + i * bw + 6, gh - 20 - bh, bw - 12, bh); x.globalAlpha = 1; x.fillStyle = MUTED; x.font = sans(20, 500); x.textAlign = 'center'; x.fillText(l, 30 + i * bw + bw / 2, gh + 8); x.textAlign = 'left'; });
      if (tt > 2.2) { x.fillStyle = RED; x.font = sans(22, 600); x.fillText('seasonal peaks', w - 210, 52); }
      const cy = gh + 60; x.fillStyle = 'rgba(18,26,46,.05)'; x.fillRect(0, cy, w, h - cy - 10); x.strokeStyle = LINE; x.strokeRect(0, cy, w, h - cy - 10);
      x.fillStyle = INK; x.font = sans(24, 600); x.fillText('Listing: 2018 hatchback, 62,000 km, petrol', 22, cy + 46);
      x.font = sans(22, 400); x.fillStyle = MUTED; x.fillText('Random Forest estimate', 22, cy + 86);
      const est = Math.round(clamp((tt - 3.5) / 1.8, 0, 1) * 41500 / 100) * 100; x.fillStyle = tt > 5.3 ? GREEN : INK; x.font = mono(44); x.fillText(est.toLocaleString('en-US'), 22, cy + 160);
    }
  };
}

// Smartlife: messy vendor records turned into clean codes
function smartlife() {
  const rows = [['steel rod 12 mm (Vendor A)', 'STL-ROD-012'], ['ROD, STEEL, 12MM - vB', 'STL-ROD-012'], ['Copper wire 2.5sqmm', 'CU-WIR-025'], ['cu wire 2.5 mm² roll', 'CU-WIR-025'], ['PVC pipe 1in', 'PVC-PIP-025'], ['pipe pvc 25mm (Vendor C)', 'PVC-PIP-025']];
  return {
    kicker: 'live sketch', title: 'One part, one code',
    caption: 'Different vendors name the same part six ways. The encoding turns every record into one clean code, so 500+ records can finally be counted and compared.',
    draw(x, w, h, t) {
      const tt = t % 9; frame(x, w, h - 20);
      x.font = sans(22, 600); x.fillStyle = MUTED; x.fillText('as received', 24, 50); x.fillText('encoded', w - 220, 50);
      rows.forEach(([a, b], i) => { const y = 120 + i * 92, k = clamp((tt - 0.5 - i * 0.7) / 0.6, 0, 1);
        x.fillStyle = INK; x.font = mono(21); x.globalAlpha = 1 - k * 0.55; x.fillText(a, 24, y); x.globalAlpha = 1;
        if (k > 0) { x.strokeStyle = 'rgba(178,50,31,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(24 + x.measureText(a).width + 12, y - 8); x.lineTo(w - 240, y - 8); x.stroke(); const n = Math.floor(b.length * k); x.fillStyle = b.startsWith('STL') ? BLUE : b.startsWith('CU') ? GOLD : GREEN; x.font = mono(26); x.fillText(b.slice(0, n), w - 220, y); } });
      if (tt > 5.3) { x.fillStyle = INK; x.font = sans(24, 600); x.fillText('6 records, 3 parts', 24, h - 56); }
    }
  };
}

export const DEMOS = {
  'Book GradScope': gradscope, 'Book FourierLens': fourier, 'Book Hermes': hermes, 'Book ProjectKit': projectkit,
  'Book Cassini': cassini, 'Book vtdb': vtdb, 'Book TechnoCIT': technocit, 'Book Krutanic': krutanic, 'Book Smartlife': smartlife,
};
