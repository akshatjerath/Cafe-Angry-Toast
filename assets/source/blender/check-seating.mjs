// Vertex-level seating check on the exported GLBs (replaces whole-body bounding boxes, which are far too broad).
// Poses 4 guests at Table 2 and counts skinned vertices inside furniture solids.
import * as THREE from '../node_modules/three/build/three.module.js';
import { GLTFLoader } from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const layout = JSON.parse(fs.readFileSync(new URL('data/cafe-layout.json', root)));
const table = layout.pieces.find(p => p.id === 't2').position;
const anchors = layout.seatAnchors.filter(a => a.table === 't2');
let failed = 0;

for (const file of ['guest.low', 'guest.high']) {
  const buf = fs.readFileSync(new URL(`out/characters/${file}.glb`, import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations.find(a => a.name === 'seated_idle')).play();
  mixer.setTime(1);
  gltf.scene.updateMatrixWorld(true);
  const local = [];
  gltf.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const v = new THREE.Vector3(), pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) local.push(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone());
  });
  const people = anchors.map(a => {
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(a.facing[0], a.facing[1])).setPosition(a.x, 0, a.y);
    return local.map(p => p.clone().applyMatrix4(m));
  });
  const all = people.flat();
  const inTableTop = all.filter(p => p.y > 0.698 && p.y < 0.74 && Math.hypot(p.x - table.x, p.z - table.y) < 0.382).length;
  const inColumn = all.filter(p => p.y > 0.03 && p.y < 0.70 && Math.hypot(p.x - table.x, p.z - table.y) < 0.035).length;
  const benchBack = all.filter(p => p.x < 0.35 - 0.285 + 0.108 && p.y > 0.47 && p.y < 0.93).length;
  const chairBack = all.filter(p => p.x > table.x + 0.635 + 0.16 && p.x < table.x + 0.635 + 0.19 && p.y > 0.70 && p.y < 0.81).length;
  const boxes = people.map(list => new THREE.Box3().setFromPoints(list));
  const bodies = boxes.flatMap((a, i) => boxes.slice(i + 1).map(b => a.intersectsBox(b))).filter(Boolean).length;
  const minY = Math.min(...local.map(p => p.y));
  const underHips = Math.min(...local.filter(p => Math.abs(p.z) < 0.04 && Math.abs(p.x) < 0.14 && p.y > 0.3 && p.y < 0.6).map(p => p.y));
  const width = new THREE.Box3().setFromPoints(local).getSize(new THREE.Vector3()).x;
  const ok = !inTableTop && !inColumn && !benchBack && !chairBack && !bodies && Math.abs(minY) < 0.015 && Math.abs(underHips - 0.46) < 0.03 && width <= 0.405;
  if (!ok) failed++;
  console.log(file, ok ? 'PASS' : 'FAIL', { inTableTop, inColumn, benchBack, chairBack, overlappingBodies: bodies, soleY: +minY.toFixed(3), underHipsY: +underHips.toFixed(3), width: +width.toFixed(3) });
}
// walk clip: while a foot is planted it must move back at the app's walking speed (no sliding)
for (const file of ['guest.low', 'guest.high']) {
  const buf = fs.readFileSync(new URL(`out/characters/${file}.glb`, import.meta.url));
  const g = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
  const seconds = g.animations.find(a => a.name === 'walk_in_place').duration;
  if (Math.abs(seconds - 1) > 0.02) { failed++; console.log(file, 'FAIL walk clip length', seconds); }
  const mixer = new THREE.AnimationMixer(g.scene);
  mixer.clipAction(g.animations.find(a => a.name === 'walk_in_place')).play();
  const foot = g.scene.getObjectByName('joint_foot_L'), at = t => { mixer.setTime(t); g.scene.updateMatrixWorld(true); return foot.getWorldPosition(new THREE.Vector3()); };
  let worst = 0, lift = 0;
  for (let t = 0.05; t < 0.4; t += 1 / 30) { const a = at(t), b = at(t + 1 / 30); worst = Math.max(worst, Math.abs((b.z - a.z) * 30 + 1.2)); lift = Math.max(lift, Math.abs(a.y - 0.07)); }
  const ok = worst < 0.15 && lift < 0.015;
  if (!ok) failed++;
  console.log(file, ok ? 'PASS' : 'FAIL', `walk: planted-foot slip ${worst.toFixed(3)} m/s, height error ${lift.toFixed(3)} m`);
}
// sit_down: a foot touching the floor must not slide along it
for (const file of ['guest.low', 'guest.high']) {
  const buf = fs.readFileSync(new URL(`out/characters/${file}.glb`, import.meta.url));
  const g = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
  const clip = g.animations.find(a => a.name === 'sit_down'), mixer = new THREE.AnimationMixer(g.scene);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce).play().clampWhenFinished = true;
  const foot = g.scene.getObjectByName('joint_foot_L');
  let last = null, slid = 0, travel = 0;
  for (let i = 0; i <= 48; i++) {
    mixer.setTime(Math.min(clip.duration - 1e-4, (i / 48) * clip.duration)); g.scene.updateMatrixWorld(true);
    const p = foot.getWorldPosition(new THREE.Vector3());
    // the app moves the hips back by the same eased amount while this plays, so world position = clip - travel
    const k = i / 48; p.z -= 0.43 * k * k * (3 - 2 * k);
    if (last) { const d = Math.abs(p.z - last.z); travel += d; if (p.y < 0.075 && last.y < 0.075) slid += d; }
    last = p;
  }
  const ok = slid < 0.04;
  if (!ok) failed++;
  console.log(file, ok ? 'PASS' : 'FAIL', `sit_down: foot slides ${slid.toFixed(3)} m while on the floor (of ${travel.toFixed(3)} m travelled)`);
}
process.exit(failed ? 1 : 0);
