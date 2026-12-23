// Time of day: sunrise, morning, afternoon, sunset, dusk, night — from the visitor's local clock.
// computeEnv(hour) blends keyframes; the scene reads the result to set sky, sun/moon, city, interior lamps and exposure.
import * as THREE from 'three';

const K = (h, o) => ({ h, ...o });
const N = { sky: ['#05070f', '#0d1730', '#2a2a3e'], stars: 1, moon: 1, sun: 0, sunCol: '#ffb27a', hemiSky: '#3a4a78', hemiGround: '#1a120c', hemi: 0.6, fillCol: '#6f86c8', fill: 0.7, lamps: 1, exposure: 1.2, fog: '#070912', day: 0, shaftCol: '#9fb8ff', shaft: 1, glow: 1, env: 0.12 };
const SR = { sky: ['#2d3b66', '#d1897a', '#f6b47c'], stars: 0.15, moon: 0, sun: 1.05, sunCol: '#ffae72', hemiSky: '#a2a6c4', hemiGround: '#3a2a20', hemi: 1.0, fillCol: '#f0b68a', fill: 3.2, lamps: 0.45, exposure: 1.05, fog: '#6a5a66', day: 0.65, shaftCol: '#ffc08a', shaft: 0.9, glow: 0.3, env: 0.35 };
const MO = { sky: ['#3f7fc4', '#8cbbe5', '#dde8f0'], stars: 0, moon: 0, sun: 1.55, sunCol: '#fff1dc', hemiSky: '#bcd4f0', hemiGround: '#5a4a3a', hemi: 1.55, fillCol: '#cfe2ff', fill: 6, lamps: 0, exposure: 0.88, fog: '#9fb3c8', day: 1, shaftCol: '#fff0d8', shaft: 0.45, glow: 0, env: 0.6 };
const AF = { sky: ['#3a78c2', '#86b6e6', '#d3e3ef'], stars: 0, moon: 0, sun: 1.7, sunCol: '#fff6e8', hemiSky: '#c2d8f2', hemiGround: '#5e4c3a', hemi: 1.65, fillCol: '#d6e6ff', fill: 6.5, lamps: 0, exposure: 0.9, fog: '#a3b8cc', day: 1, shaftCol: '#fff4e2', shaft: 0.4, glow: 0, env: 0.65 };
const LA = { ...AF, sunCol: '#ffe2bc', sun: 1.55, fillCol: '#f2dcc0', fill: 5, hemiSky: '#cfc6d8', exposure: 0.92, shaftCol: '#ffd9a8', shaft: 0.6 };
const SS = { sky: ['#28305c', '#cf6848', '#f4a35a'], stars: 0, moon: 0, sun: 1.3, sunCol: '#ff9450', hemiSky: '#9a8ab0', hemiGround: '#3a2418', hemi: 1.0, fillCol: '#ffb07a', fill: 3.2, lamps: 0.65, exposure: 1.08, fog: '#5a3a44', day: 0.45, shaftCol: '#ffa060', shaft: 1.6, glow: 0.25, env: 0.3 };
const DU = { sky: ['#0f1838', '#4a3a6a', '#b06a5a'], stars: 0.5, moon: 0.6, sun: 0.25, sunCol: '#ff8a5a', hemiSky: '#5a5a90', hemiGround: '#20160e', hemi: 0.75, fillCol: '#8a7ab0', fill: 1.2, lamps: 1, exposure: 1.15, fog: '#1a1626', day: 0, shaftCol: '#b0a0ff', shaft: 0.6, glow: 0.8, env: 0.16 };
const FRAMES = [K(0, N), K(5.2, N), K(6.3, SR), K(8, MO), K(12, AF), K(16.3, LA), K(18.2, SS), K(19.4, DU), K(20.8, N), K(24, N)];

export const PHASES = [
  { name: 'Sunrise', hour: 6.4 }, { name: 'Morning', hour: 9.5 }, { name: 'Afternoon', hour: 14 }, { name: 'Sunset', hour: 18.2 }, { name: 'Night', hour: 22.5 }
];
export function phaseName(h) { h = ((h % 24) + 24) % 24; if (h >= 5.2 && h < 7.2) return 'Sunrise'; if (h >= 7.2 && h < 11.5) return 'Morning'; if (h >= 11.5 && h < 17.2) return 'Afternoon'; if (h >= 17.2 && h < 19.6) return 'Sunset'; return 'Night'; }

const C = (s) => new THREE.Color(s);
function mix(a, b, t) {
  const o = {};
  for (const k of Object.keys(a)) {
    const x = a[k], y = b[k];
    if (Array.isArray(x)) o[k] = x.map((c, i) => C(c).lerp(C(y[i]), t));
    else if (typeof x === 'string') o[k] = C(x).lerp(C(y), t);
    else o[k] = x + (y - x) * t;
  }
  return o;
}
export function computeEnv(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < FRAMES.length - 2 && FRAMES[i + 1].h <= h) i++;
  const a = FRAMES[i], b = FRAMES[i + 1]; let t = (h - a.h) / (b.h - a.h || 1); t = t * t * (3 - 2 * t);
  const e = mix(a, b, t);
  // the sun arcs left to right in front of the window, from 6:00 to 18:40
  const phi = (h - 6) / 12.7 * Math.PI;
  e.sunUp = phi > 0 && phi < Math.PI;
  e.sunPos = new THREE.Vector3(150 - Math.cos(phi) * 900, Math.max(-60, Math.sin(phi) * 720 + 30), -720);
  e.moonPos = new THREE.Vector3(350, 420, -650);
  e.hour = h;
  return e;
}
