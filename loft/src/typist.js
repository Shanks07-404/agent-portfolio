// Text-driven typing: turns lines of code into timed key events, then drives fingertip targets.
// Timing follows keystroke studies of everyday typists (Dhakal et al., CHI 2018; Feit et al., CHI 2016):
//   inter-key intervals are right-skewed (log-normal here, median ~150 ms for a ~70 wpm programmer),
//   keys are held ~105-130 ms, so the next key often goes down before the last comes up ("rollover"),
//   hand alternation is a little faster and same-finger pairs ~70 ms slower, ~5% of keys are corrections,
//   and fingers start travelling to their next key during the current keystroke (preparation).
import * as THREE from 'three';

// touch-typing finger map: [hand (0 left, 1 right), finger (0 index, 1 middle, 2 ring, 3 little, 4 thumb)]
const MAP = {};
const put = (keys, h, f) => keys.split(' ').forEach(k => { MAP[k] = [h, f]; });
put('esc 1 tab q caps a lshift z lctrl', 0, 3); put('2 w s x', 0, 2); put('3 e d c', 0, 1); put('4 5 r t f g v b', 0, 0);
put('6 7 y u h j n m', 1, 0); put('8 i k ,', 1, 1); put('9 o l .', 1, 2); put("0 - = bksp p [ ] \\ ; ' enter / rshift", 1, 3);
export const HOME = [['f', 'd', 's', 'a'], ['j', 'k', 'l', ';']];
const SHIFTED = { '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/', '~': 'esc' };
const ROWS = ['esc1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];
function neighbour(k) { for (const r of ROWS) { const i = r.indexOf(k); if (i >= 0) { const j = i + (Math.random() < 0.5 ? -1 : 1); return r[Math.max(0, Math.min(r.length - 1, j))]; } } return k; }

const LINES = [
  'const hits = await db.search(query, { k: 5 });',
  'if (!hits.length) return "Not in my records yet.";',
  'for (const h of hits) sources.push(h.id);',
  'const answer = await agent.reply(query, hits);',
  'return { answer, sources };',
  'export async function ask(question) {',
  'const rows = await vtdb.scan("projects", { limit: 20 });',
  'def rank(jobs, profile):',
  'scores = model.predict(features(jobs, profile))',
  'return sorted(zip(jobs, scores), key=lambda x: -x[1])',
  'tx.put("visits", id, { at: Date.now(), src });',
  'await tx.commit();',
  'git commit -m "Add retry to the pager"',
  'npm run test -- --watch',
  'const fit = ranker.score(jd, me);'
];

const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const logn = (median, sigma) => median * Math.exp(sigma * gauss());

export function createTypist() {
  const events = [[[], [], [], [], []], [[], [], [], [], []]]; // per hand, per finger
  const thinks = [], glances = [];
  let t = 1.0, line = 0, last = null;
  const holdOf = (k) => Math.max(0.07, Math.min(0.17, (k === 'space' ? 0.12 : 0.11) + gauss() * 0.02));
  const lastUp = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
  function press(key, iki, extra = {}) {
    const [h, f0] = MAP[key] || [1, 4]; const f = key === 'space' ? 4 : f0; const hand = key === 'space' ? (Math.random() < 0.85 ? 1 : 0) : h;
    let tDown = t + iki;
    if (last && last.hand === hand && last.finger === f && last.key !== key) tDown += 0.07; // same finger, new key: it has to lift and travel
    if (last && last.hand !== hand) tDown -= 0.015;                                       // hand alternation is a bit quicker
    tDown = Math.max(tDown, lastUp[hand][f] + 0.05);
    const tUp = tDown + (extra.hold || holdOf(key));
    const e = { key, hand, finger: f, tDown, tUp, dx: gauss() * (f === 3 ? 0.06 : 0.1), dz: gauss() * 0.08 }; // fingers land near, not exactly on, the key centre
    events[hand][f].push(e); lastUp[hand][f] = tUp; t = tDown; last = e; return e;
  }
  function typeChar(ch, err = true) {
    let key = ch, shift = false;
    if (ch === ' ') key = 'space'; else if (ch === '\n') key = 'enter';
    else if (SHIFTED[ch]) { key = SHIFTED[ch]; shift = true; } else if (ch >= 'A' && ch <= 'Z') { key = ch.toLowerCase(); shift = true; }
    if (!MAP[key] && key !== 'space') return;
    let iki = Math.max(0.065, logn(0.15, 0.32));
    if (/[0-9\-=]/.test(key) && key.length === 1) iki += 0.06;     // number row is a reach
    if (shift || /[\[\];',.\/\\]/.test(key)) iki += 0.07;           // symbols and capitals are slower
    if (Math.random() < 0.06 && ch !== ' ') iki += rnd(0.1, 0.35);  // brief hesitation mid-line
    if (shift) { // the opposite little finger holds shift
      const side = MAP[key][0] === 0 ? 'rshift' : 'lshift';
      const s = press(side, iki * 0.6, { hold: 0.3 }); const k = press(key, 0.065);
      s.tUp = k.tUp + 0.03; lastUp[s.hand][s.finger] = s.tUp; return k;
    }
    return press(key, iki);
  }
  function typeLine(text) {
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/[a-z]/.test(ch) && Math.random() < 0.035) { // slip: hit a neighbour, notice after 0-2 more keys, back up, retype
        const wrong = neighbour(ch); typeChar(wrong);
        const run = Math.min(text.length - 1 - i, Math.floor(Math.random() * 3));
        for (let k = 1; k <= run; k++) typeChar(text[i + k]);
        glances.push({ t0: t + 0.15, t1: t + 0.9 });
        t += rnd(0.25, 0.5);
        for (let k = 0; k <= run; k++) press('bksp', Math.max(0.09, 0.13 + gauss() * 0.03), { hold: 0.09 });
        t += 0.1;
        for (let k = 0; k <= run; k++) typeChar(text[i + k]);
        i += run; continue;
      }
      typeChar(ch);
    }
    typeChar('\n');
    // between lines: read, think, sometimes look away for a few seconds
    if (Math.random() < 0.25) { const d = rnd(2.0, 4.5); thinks.push({ t0: t + 0.3, t1: t + d }); t += d; if (Math.random() < 0.5) glances.push({ t0: t + 0.2 - d * 0.5, t1: t + 0.2 - d * 0.5 + 0.8, where: 'side' }); }
    else t += Math.max(0.3, logn(0.7, 0.4));
  }
  function ensure(now) { while (t < now + 4) { typeLine(LINES[line % LINES.length]); line++; } }
  function prune(now) { for (const h of events) for (const l of h) while (l.length > 2 && l[1].tUp < now - 1) l.shift(); while (thinks.length && thinks[0].t1 < now - 1) thinks.shift(); while (glances.length && glances[0].t1 < now - 1) glances.shift(); }
  // for a finger: the event it is holding, the next one coming, and the last one done
  function state(hand, finger, now) {
    const l = events[hand][finger]; let prev = null, next = null;
    for (const e of l) { if (e.tDown <= now) prev = e; else { next = e; break; } }
    return { prev, next };
  }
  const thinking = (now) => { for (const k of thinks) if (now >= k.t0 && now < k.t1) return Math.min(1, (now - k.t0) / 0.4, (k.t1 - now) / 0.3); return 0; };
  const glance = (now) => { for (const g of glances) if (now >= g.t0 && now < g.t1) return g.where || 'kbd'; return null; };
  return { ensure, prune, state, thinking, glance, MAP, HOME, events };
}

// Critically damped spring for a fingertip (no overshoot, smooth acceleration like a real finger).
export class Spring3 {
  constructor(p) { this.p = p.clone(); this.v = new THREE.Vector3(); }
  step(target, w, dt) {
    const n = Math.max(1, Math.ceil(dt / (1 / 240))); const h = dt / n;
    for (let i = 0; i < n; i++) { const ax = w * w * (target.x - this.p.x) - 2 * w * this.v.x, ay = w * w * (target.y - this.p.y) - 2 * w * this.v.y, az = w * w * (target.z - this.p.z) - 2 * w * this.v.z; this.v.x += ax * h; this.v.y += ay * h; this.v.z += az * h; this.p.x += this.v.x * h; this.p.y += this.v.y * h; this.p.z += this.v.z * h; }
    return this.p;
  }
}
