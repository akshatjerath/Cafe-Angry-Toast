// Strict collision check: the real guest skeleton, posed as the app poses it, against furniture solids and other guests.
// A pair arrives and leaves at each table, then all three tables together, at 50 ms, 600 ms and 1000 ms frames.
//   node tests/collide.mjs
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as nav from '../src/scene/nav.js';
import { readPlan } from '../scripts/extract-layout.mjs';

const PEOPLE_SCALE = JSON.parse(fs.readFileSync(new URL('../data/asset-manifest.json', import.meta.url))).visitorScale;
const plan = readPlan(), grid = nav.grid(plan);
const person = process.argv[2]; // a file in assets/models/people, else the plain guest
let buf = fs.readFileSync(new URL(person ? `../assets/models/people/${person}.glb` : '../assets/models/characters/guest.low.glb', import.meta.url));
if (person) { // Node cannot decode images: drop materials and textures, the skeleton is what is checked
  const length = buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, 20 + length));
  delete json.images; delete json.textures; delete json.materials; for (const m of json.meshes) for (const p of m.primitives) delete p.material;
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const rest = buf.subarray(20 + length), head = Buffer.from(buf.subarray(0, 20)); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12);
  buf = Buffer.concat([head, text, rest]);
}
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
const mixer = new THREE.AnimationMixer(gltf.scene);
const actions = Object.fromEntries(gltf.animations.map(c => [c.name, mixer.clipAction(c)]));

// body as capsules between joints: [name, from, to, radius]
const PARTS = [['torso', 'joint_torso', 'joint_neck', 0.1], ['pelvis', 'joint_pelvis', 'joint_torso', 0.095], ['head', 'joint_head', 'joint_head', 0.085]];
for (const s of 'LR') PARTS.push([`thigh`, `joint_hip_${s}`, `joint_knee_${s}`, 0.055], [`shin`, `joint_knee_${s}`, `joint_foot_${s}`, 0.04],
  [`upperarm`, `joint_shoulder_${s}`, `joint_elbow_${s}`, 0.03], [`forearm`, `joint_elbow_${s}`, `joint_hand_${s}`, 0.025]);
// the same joints under the names the realistic skeleton uses (children are Bip02)
const prefix = gltf.scene.getObjectByName('Bip02_Pelvis') ? 'Bip02' : 'Bip01';
const BIP = { joint_torso: 'Spine1', joint_neck: 'Neck', joint_pelvis: 'Pelvis', joint_head: 'Head' };
for (const s of 'LR') Object.assign(BIP, { [`joint_hip_${s}`]: `${s}_Thigh`, [`joint_knee_${s}`]: `${s}_Calf`, [`joint_foot_${s}`]: `${s}_Foot`,
  [`joint_shoulder_${s}`]: `${s}_UpperArm`, [`joint_elbow_${s}`]: `${s}_Forearm`, [`joint_hand_${s}`]: `${s}_Hand` });
if (person) for (const p of PARTS) for (const i of [1, 2]) p[i] = `${prefix}_${BIP[p[i]]}`;
const bone = Object.fromEntries(PARTS.flatMap(p => [p[1], p[2]]).map(n => [n, gltf.scene.getObjectByName(n)]));
const cache = new Map();
function pose(clip, at) {
  const t = Math.round(at * 40) / 40, key = clip + t;
  if (!cache.has(key)) {
    mixer.stopAllAction();
    actions[clip].reset().play();
    mixer.setTime(Math.min(t, 0.999) * actions[clip].getClip().duration);
    gltf.scene.updateMatrixWorld(true);
    cache.set(key, PARTS.map(([name, a, b, r]) => ({ name, r, a: bone[a].getWorldPosition(new THREE.Vector3()), b: bone[b].getWorldPosition(new THREE.Vector3()) })));
  }
  return cache.get(key);
}
// the same clip and clip time the renderer uses
function body(a, force, when) {
  const clip = force ?? nav.clipFor(a);
  const at = force ? when : clip === 'walk_in_place' ? (a.phase / 1.2) % 1 : clip === 'sit_down' ? a.sit : clip === 'stand_up' ? 1 - a.sit : 0.25;
  const m = new THREE.Matrix4().makeRotationY(a.heading).scale(new THREE.Vector3().setScalar(person ? PEOPLE_SCALE : 1)).setPosition(a.x, 0, a.y);
  return pose(clip, at).map(p => ({ name: p.name, r: p.r, a: p.a.clone().applyMatrix4(m), b: p.b.clone().applyMatrix4(m) }));
}

// ---- furniture solids (plan x, height, plan y), dimensions from assets/source/blender/scenery.py ----
const box = (what, x0, x1, h0, h1, z0, z1) => ({ what, d: p => {
  const q = new THREE.Vector3(Math.max(x0 - p.x, 0, p.x - x1), Math.max(h0 - p.y, 0, p.y - h1), Math.max(z0 - p.z, 0, p.z - z1));
  return q.lengthSq() ? q.length() : -Math.min(p.x - x0, x1 - p.x, p.y - h0, h1 - p.y, p.z - z0, z1 - p.z);
} });
const disc = (what, x, z, r, h0, h1) => ({ what, d: p => {
  const out = Math.hypot(p.x - x, p.z - z) - r, up = Math.max(h0 - p.y, p.y - h1);
  return out > 0 || up > 0 ? Math.hypot(Math.max(out, 0), Math.max(up, 0)) : Math.max(out, up);
} });
const solids = [
  box('bench seat', 0.01, 0.45, 0, 0.46, 2.78, 7.60), box('bench back', 0.0, 0.09, 0.46, 0.97, 2.78, 7.60),
  box('staff-side counter', 3.95, 5.05, 0, 0.95, 2.00, 7.10), box('roaster', 3.95, 5.05, 0, 0.95, 7.10, 8.00),
  box('till counter', 2.55, 3.35, 0, 0.95, 2.30, 3.60), box('sink gap', 2.55, 3.35, 0, 0.88, 3.60, 4.30), box('coffee prep counter', 2.55, 3.35, 0, 0.95, 4.30, 8.20),
  box('kitchen partition', 0, 3.9, 0, 2.6, 1.44, 1.52), box('curtain', 3.92, 4.55, 0, 2.35, 1.43, 1.57),
  box('folding chairs', 0.81, 1.69, 0, 0.82, 1.52, 1.54), box('pillar', 0, 0.68, 0, 3, 7.66, 8.2), ...plan.waitSeats.map(w => disc('waiting chair seat', w.x, w.y, 0.13, 0, 0.46)),
  box('front wall', 0, plan.entranceX - plan.entrance / 2, 0, 3, plan.depth, plan.depth + 0.1), box('front wall', plan.entranceX + plan.entrance / 2, plan.width, 0, 3, plan.depth, plan.depth + 0.1),
];
for (const t of plan.pieces.filter(p => p.kind === 'table')) solids.push(disc('table top', t.x, t.y, 0.382, 0.70, 0.74), disc('table column', t.x, t.y, 0.035, 0, 0.70), disc('table foot', t.x, t.y, 0.215, 0, 0.022));

const TOL = 0.025; // soft contact allowed; the pelvis may press 3 cm into the cushion it sits on
const v = new THREE.Vector3();
function hitsFurniture(parts) {
  const out = [];
  for (const p of parts) for (const s of solids) {
    let deepest = 0;
    for (let i = 0; i <= 8; i++) deepest = Math.max(deepest, p.r - s.d(v.lerpVectors(p.a, p.b, i / 8)));
    if (deepest > (p.name === 'pelvis' && /seat/.test(s.what) ? 0.032 : TOL)) out.push({ part: p.name, what: s.what, depth: deepest });
  }
  return out;
}
const line = new THREE.Line3(), onA = new THREE.Vector3();
function between(one, two) {
  let worst = null;
  for (const p of one) for (const q of two) {
    line.set(q.a, q.b);
    for (let i = 0; i <= 6; i++) {
      onA.lerpVectors(p.a, p.b, i / 6);
      const depth = p.r + q.r - onA.distanceTo(line.closestPointToPoint(onA, true, v));
      if (depth > TOL && (!worst || depth > worst.depth)) worst = { part: p.name, what: `guest ${q.name}`, depth };
    }
  }
  return worst;
}

// the two staff stand where the renderer puts them
const staff = plan.staff.map(w => ({ x: w.x, y: w.y, heading: w.h })).map(w => ({ ...w, body: body({ ...w, moving: false, sit: 0, phase: 0, settle: 0 }) }));
const waiting = id => ({ id, size: 2, type: 'Dine-in', state: 'Waiting for a seat' });
const party = (id, table) => ({ id, size: 2, type: 'Dine-in', table, state: 'Dining' });
const found = new Map();
let samples = 0, bad = 0;
const seated = new Set();
function run(name, agents, actors, dt) {
  nav.setTargets(plan, grid, actors, nav.targets(plan, agents, grid));
  for (let i = 0; i < 6000; i++) {
    const { busy } = nav.advance(plan, grid, actors, dt);
    const up = [...actors.values()].filter(a => !a.queued), bodies = up.map(a => body(a));
    samples++;
    let frameBad = false;
    const note = (a, h, other) => {
      frameBad = true;
      const move = a.settle > 0 && a.settle < 1 ? 'settling' : a.sit > 0 && a.sit < 1 ? 'sitting/standing' : a.sit >= 1 ? 'seated' : a.moving ? 'walking' : 'standing';
      const key = `${h.part} into ${h.what} while ${move}`;
      const e = found.get(key) ?? found.set(key, { frames: 0, depth: 0, example: `${name}, ${a.seat?.id ?? 'no seat'}${other ? ' / ' + (other.seat?.id ?? 'no seat') : ''}` }).get(key);
      e.frames++; e.depth = Math.max(e.depth, h.depth);
    };
    up.forEach((a, k) => { for (const w of staff) if (Math.hypot(a.x - w.x, a.y - w.y) < 1.2) { const h = between(bodies[k], w.body); if (h) { h.what = 'staff'; note(a, h); } } });
    up.forEach((a, k) => {
      if (a.seat && a.sit >= 1 && a.settle >= 1) seated.add(a.seat.id);
      for (const h of hitsFurniture(bodies[k])) note(a, h);
      if (actions.seated_drink && a.sit >= 1 && a.settle >= 1 && !a.moving) for (const when of [0.15, 0.5, 0.85]) for (const h of hitsFurniture(body(a, 'seated_drink', when))) note(a, h); // the arm on its way to the mouth
      for (let j = k + 1; j < up.length; j++) if (Math.hypot(a.x - up[j].x, a.y - up[j].y) < 1.2) { const h = between(bodies[k], bodies[j]); if (h) note(a, h, up[j]); }
    });
    if (frameBad) bad++;
    if (!busy) return;
  }
  throw new Error(`${name}: never settled`);
}

for (const dt of [0.05, 0.6, 1.0]) {
  for (const table of ['t1', 't2', 't3']) {
    const actors = new Map();
    run(`${table} arrive @${dt}s`, [party(1, table)], actors, dt);
    run(`${table} leave @${dt}s`, [], actors, dt);
    if (actors.size) throw new Error(`${table}: ${actors.size} guests never left`);
  }
  // the real journey: wait in the waiting zone, then be assigned each table in turn
  for (const table of ['t1', 't2', 't3']) {
    const actors = new Map();
    run(`${table} party waits @${dt}s`, [waiting(1)], actors, dt);
    run(`${table} walks from waiting to seats @${dt}s`, [party(1, table)], actors, dt);
    run(`${table} leaves after waiting @${dt}s`, [], actors, dt);
  }
  const queue = new Map();
  run(`seated while others wait @${dt}s`, [party(1, 't2'), waiting(2)], queue, dt);
  run(`second party sits @${dt}s`, [party(1, 't2'), party(2, 't1')], queue, dt);
  run(`both leave @${dt}s`, [], queue, dt);
  const all = new Map(), full = ['t1', 't2', 't3'].map((t, i) => party(i + 1, t));
  run(`all tables arrive @${dt}s`, full, all, dt);
  run(`t2 leaves from a full room @${dt}s`, [full[0], full[2]], all, dt);
  run(`rest leave @${dt}s`, [], all, dt);
}

const bench = () => [...seated].filter(id => /^t\d/.test(id)).length;
console.log(`${samples} drawn frames checked, ${bad} with a collision; bench places reached: ${bench()}/6`);
for (const [key, e] of [...found].sort((a, b) => b[1].depth - a[1].depth)) console.log(`FAIL ${key}: ${e.frames} samples, deepest ${(e.depth * 100).toFixed(1)} cm (${e.example})`);
if (!found.size) console.log('PASS no collisions');
process.exit(found.size || bench() !== 6 ? 1 : 0);
