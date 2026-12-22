// The desk keyboard: aluminium case and individually named keycaps that physically travel down when pressed.
// Layout is ANSI-style: number row, QWERTY, home row, bottom letter row, space row.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const ROWS = [
  ['esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'bksp'],
  ['tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
  ['caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'enter'],
  ['lshift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'rshift']
];
const OFF = [0, 0.2, 0.5, 0.8];
export const KW = 1.55, GAP = 0.18, TRAVEL = 0.2; // key pitch ~1.9 cm in room units (1 unit = 2 cm); 4 mm travel

export function buildKeyboard(parent, { caseMat, keyMat } = {}) {
  const kb = new THREE.Group(); kb.name = 'Keyboard'; kb.position.set(85, 37.6, -138); parent.add(kb);
  const tilt = 3 * Math.PI / 180;
  const caseM = new THREE.Mesh(new RoundedBoxGeometry(27, 1.3, 9.2, 3, 0.5), caseMat || new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.6, roughness: 0.38 }));
  caseM.position.y = 0.65; caseM.rotation.x = tilt; caseM.castShadow = caseM.receiveShadow = true; kb.add(caseM);
  const plate = new THREE.Group(); plate.rotation.x = tilt; kb.add(plate);
  const keys = [];
  const add = (name, x, z, w, c) => keys.push({ name, x, z, w, c });
  ROWS.forEach((row, r) => row.forEach((name, i) => add(name, -12.4 + OFF[r] + i * (KW + GAP) + KW / 2, -3.3 + r * (KW + GAP) + 0.3, KW,
    name === 'esc' || name === 'enter' ? 0xc23b2e : 0x3a3d43)));
  const zs = -3.3 + 4 * (KW + GAP) + 0.3;
  add('space', -0.6, zs, 10, 0x3a3d43);
  [['lctrl', -9.6, 2.6], ['lalt', -7.0, 2.6], ['ralt', 8.0, 2.6], ['rctrl', 10.6, 2.6]].forEach(([n, x, w]) => add(n, x, zs, w, 0x2e3136));
  // keycaps: slightly dished tops via a rounded box; one instanced draw call
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
  const inst = new THREE.InstancedMesh(geo, keyMat || new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), keys.length);
  inst.castShadow = inst.receiveShadow = true; inst.name = 'Keycaps';
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const byName = {};
  keys.forEach((k, i) => {
    k.i = i; k.depth = 0; k.base = new THREE.Vector3(k.x, 1.55, k.z); byName[k.name] = k;
    m.compose(k.base, new THREE.Quaternion(), new THREE.Vector3(k.w, 0.7, KW)); inst.setMatrixAt(i, m); inst.setColorAt(i, c.set(k.c));
  });
  plate.add(inst);
  const top = new THREE.Vector3();
  // world-space point on the top centre of a key (before travel)
  function keyTop(name, out = new THREE.Vector3(), dx = 0) { const k = byName[name]; out.set(k.x + dx, 1.9, k.z); return plate.localToWorld(out); }
  function keyNormal(out = new THREE.Vector3()) { out.set(0, 1, 0).applyQuaternion(plate.getWorldQuaternion(new THREE.Quaternion())); return out; }
  // depth 0..1 of travel per key; only rewrites the instances that changed
  const dirty = new Set();
  function setDepth(name, d) { const k = byName[name]; if (!k) return; d = Math.max(0, Math.min(1, d)); if (Math.abs(d - k.depth) > 1e-3) { k.depth = d; dirty.add(k); } }
  function flush() { if (!dirty.size) return; for (const k of dirty) { top.copy(k.base); top.y -= k.depth * TRAVEL; m.compose(top, new THREE.Quaternion(), new THREE.Vector3(k.w, 0.7, KW)); inst.setMatrixAt(k.i, m); } inst.instanceMatrix.needsUpdate = true; dirty.clear(); }
  return { group: kb, plate, keycaps: inst, keys: byName, keyTop, keyNormal, setDepth, flush };
}
