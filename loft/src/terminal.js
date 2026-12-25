// VT-3 on the main monitor. Visitors type straight onto the screen: the question appears at the prompt, then the answer
// is written back on the screen with the records it came from. Answers come from /api/ask (the site's knowledge base).
import * as THREE from 'three';

const W = 2048, H = 752;                  // matches the curved screen's proportions (about 55 x 20 units)
const TOP = 60;
let PAD = 64, FS = 36, LH = 52, LEFT = 64, MAXW = W - 128; // column layout; phones use a narrower, larger one
const MONO = '"SF Mono", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const COL = { sys: '#e8a35a', you: '#dfe5ee', ans: '#eef2f7', dim: '#7d8796', src: '#8fb4e8', err: '#ff8f7a', hint: '#9aa5b5' };
export const SUGGESTIONS = ['what did he build at TechnoCIT?', "what's his research about?", 'does he know Python?', 'when does he graduate?'];
const HELP = 'commands: help, clear, cv (opens his CV), quick (one-page summary), exit. Anything else is a question for VT-3.';

// the screen before anyone types: a past exchange, so the monitor never looks empty from across the room
const DEMO = [
  { c: COL.sys, s: 'vt-3 › agent online' },
  { c: COL.you, s: '› what did he build at technocit?', you: true },
  { c: COL.dim, s: '  read the question, searched his records' },
  { c: COL.ans, s: '  an enterprise AI agent builder and a single sign-on portal' },
  { c: COL.src, s: '  sources: Enterprise AI agent builder · Enterprise SSO portal' }
];
const WELCOME = [
  { c: COL.sys, s: "vt-3 › I answer questions about Vrushank's work, straight from his records." },
  { c: COL.hint, s: '  try: ' + SUGGESTIONS.join(' · ') },
  { c: COL.dim, s: '  type "help" for commands' }
];

export function createTerminal({ api = '/api/ask' } = {}) {
  const hooks = { onLinks: () => {}, onCommand: () => {} }; // set by the page
  const onLinks = (l) => hooks.onLinks(l), onCommand = (c) => hooks.onCommand(c);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let log = DEMO.slice(), fresh = true;     // fresh: still showing the demo
  let input = '', caret = 0, active = false, busy = false, dirty = true, lastBlink = -1, lastDraw = 0;
  const asked = []; let recall = -1;
  const wrapCache = new Map();

  const font = () => { x.font = `400 ${FS}px ${MONO}`; };
  // word-wrap text to the screen width; continuation lines keep the entry's indent
  function wrap(s) {
    const key = s; if (wrapCache.has(key)) return wrapCache.get(key);
    font(); const max = MAXW; const indent = (s.match(/^\s*(› )?/) || [''])[0].replace('›', ' ');
    const out = []; let line = '';
    for (const word of s.split(/(\s+)/)) {
      if (x.measureText(line + word).width > max && line.trim()) { out.push(line.replace(/\s+$/, '')); line = indent + word.replace(/^\s+/, ''); }
      else line += word;
      while (x.measureText(line).width > max) { let k = line.length; while (k > 1 && x.measureText(line.slice(0, k)).width > max) k--; out.push(line.slice(0, k)); line = indent + line.slice(k); }
    }
    out.push(line); if (wrapCache.size > 400) wrapCache.clear(); wrapCache.set(key, out); return out;
  }

  function render(t) {
    x.fillStyle = '#0c1016'; x.fillRect(0, 0, W, H);
    const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(60,90,140,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // window chrome
    x.fillStyle = '#151b24'; x.fillRect(0, 0, W, 48); ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(30 + i * 28, 24, 9, 0, 7); x.fill(); });
    x.fillStyle = '#7d8796'; x.font = `500 23px ${MONO}`; x.textAlign = 'center'; x.fillText('vt-3 — ask about Vrushank — zsh', W / 2, 32); x.textAlign = 'left';
    // lines: the log, then the prompt
    const rows = [];
    for (const e of log) {
      let s = e.s; if (e.dots) s += '.'.repeat(1 + Math.floor(t * 3) % 3);
      const ws = wrap(s); const total = ws.reduce((n, w) => n + w.length, 0);
      let left = e.reveal === undefined ? Infinity : (e.reveal / Math.max(1, s.length)) * total; // wrapping adds indents; reveal by share
      for (const w of ws) { if (left <= 0) break; rows.push({ c: e.c, s: left < w.length ? w.slice(0, Math.ceil(left)) : w }); left -= w.length; }
    }
    const promptRows = wrap('› ' + input + ' ');
    const maxRows = Math.floor((H - TOP - 30) / LH);
    const all = [...rows, ...promptRows.map((s, i) => ({ c: COL.sys, s, prompt: i }))];
    const view = all.slice(Math.max(0, all.length - maxRows));
    font();
    view.forEach((r, i) => {
      const y = TOP + 40 + i * LH;
      if (r.prompt !== undefined) {
        // the prompt marker in orange, the visitor's text in white
        const s = r.s; if (r.prompt === 0) { x.fillStyle = COL.sys; x.fillText('›', LEFT, y); x.fillStyle = COL.you; x.fillText(s.slice(1), LEFT + x.measureText('›').width, y); }
        else { x.fillStyle = COL.you; x.fillText(s, LEFT, y); }
      } else { x.fillStyle = r.c; x.fillText(r.s, LEFT, y); }
    });
    // caret: where the visitor's text cursor is
    if (!busy && Math.floor(t * 2) % 2 === 0) {
      const before = wrap('› ' + input.slice(0, caret) + '​'); const row = before.length - 1, col = before[row].replace('​', '');
      const vi = all.length - promptRows.length + row - Math.max(0, all.length - maxRows);
      if (vi >= 0 && vi < view.length) { x.fillStyle = COL.sys; x.globalAlpha = active ? 1 : 0.7; x.fillRect(LEFT + x.measureText(col).width, TOP + 40 + vi * LH - FS + 4, 17, FS + 6); x.globalAlpha = 1; }
    }
    // scanline sheen
    x.fillStyle = 'rgba(255,255,255,.015)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 1);
    tex.needsUpdate = true;
  }

  function streamTo(entry, text, cps = 110) {
    entry.s = text; entry.reveal = 0; entry.t0 = null; dirty = true;
    return new Promise(res => { entry.cps = cps; entry.done = res; });
  }
  function push(e) { log.push(e); if (log.length > 120) log = log.slice(-120); dirty = true; return e; }

  async function submit(raw) {
    const q = (raw ?? input).replace(/\s+/g, ' ').trim(); if (!q || busy) return;
    if (fresh) { log = WELCOME.slice(); fresh = false; }
    input = ''; caret = 0; asked.push(q); recall = -1;
    push({ c: COL.you, s: '› ' + q, you: true });
    const cmd = q.toLowerCase().replace(/[.!?]+$/, '');
    if (cmd === 'clear' || cmd === 'cls') { log = []; onLinks([]); dirty = true; return; }
    if (cmd === 'help' || cmd === '?') { push({ c: COL.dim, s: '  ' + HELP }); push({ c: COL.hint, s: '  try: ' + SUGGESTIONS.join(' · ') }); return; }
    if (cmd === 'cv' || cmd === 'resume' || cmd === 'quick' || cmd === 'quick view' || cmd === 'exit' || cmd === 'quit') {
      const which = cmd === 'resume' ? 'cv' : cmd === 'quick view' ? 'quick' : cmd === 'quit' ? 'exit' : cmd;
      push({ c: COL.dim, s: which === 'cv' ? '  opening his CV in a new tab' : which === 'quick' ? '  opening the quick view' : '  bye' }); onCommand(which); return;
    }
    busy = true; onLinks([]);
    const status = push({ c: COL.dim, s: '  reading the question, searching his records', dots: true });
    let res;
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }) });
      res = await r.json().catch(() => null);
      if (!r.ok || !res || res.error) throw new Error(res && res.error ? res.error : 'unavailable');
    } catch (err) {
      status.dots = false; status.s = '  ' + (err && err.message && err.message !== 'unavailable' && !/fetch|JSON|network/i.test(err.message) ? err.message : "couldn't reach VT-3 just now. Try again, or type quick for the one-page summary."); status.c = COL.err;
      busy = false; dirty = true; return;
    }
    status.dots = false; status.s = res.known ? `  read the question, searched ${res.records} records` : '  read the question, found nothing on file for that';
    const a = push({ c: res.known ? COL.ans : COL.hint, s: '' });
    await streamTo(a, '  ' + res.text);
    const links = (res.links || []).filter(l => l && l.label);
    if (res.known && links.length) push({ c: COL.src, s: '  sources: ' + links.map(l => l.label).join(' · ') });
    busy = false; dirty = true; onLinks(links);
  }

  function step(t, dt) {
    for (const e of log) if (e.reveal !== undefined && e.reveal < e.s.length) {
      if (e.t0 == null) e.t0 = t;
      e.reveal = Math.min(e.s.length, (t - e.t0) * e.cps); dirty = true; // by the clock, so slow devices aren't slower
      if (e.reveal >= e.s.length && e.done) { const d = e.done; e.done = null; d(); }
    }
    const blink = Math.floor(t * 2) % 2; if (blink !== lastBlink) { lastBlink = blink; dirty = true; }
    if (log.some(e => e.dots)) { const d = Math.floor(t * 3) % 3; if (d !== step.d) { step.d = d; dirty = true; } }
    // redraw at most 30 times a second, and only when something changed
    if (dirty && t - lastDraw > 1 / 30) { lastDraw = t; dirty = false; render(t); }
  }
  let lastT = 0;
  render(0);
  return {
    tex, hooks,
    draw(t) { const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t; step(t, dt); },
    // f = share of the screen's width the text uses (1 on laptops and tablets, ~0.6 on phones, where the camera sees the middle)
    setColumn(f) { f = Math.max(0.4, Math.min(1, f)); FS = f < 0.6 ? 44 : 36; LH = f < 0.6 ? 62 : 52; const colW = W * f; LEFT = (W - colW) / 2 + PAD; MAXW = colW - PAD * 2; wrapCache.clear(); dirty = true; },
    setActive(on) { active = on; if (on && fresh) { log = WELCOME.slice(); fresh = false; } dirty = true; },
    setInput(v, pos) { input = v.slice(0, 300); caret = Math.max(0, Math.min(input.length, pos ?? input.length)); dirty = true; },
    // arrow-up / arrow-down through earlier questions
    recall(dir) { if (!asked.length) return null; recall = recall < 0 ? asked.length : recall; recall = Math.max(0, Math.min(asked.length, recall + dir)); return recall >= asked.length ? '' : asked[recall]; },
    submit,
    get busy() { return busy; }
  };
}
