// No vehicle may touch another, driving or parked, over ten minutes of street time at 72 Hz and at slow frames.  node tests/street.mjs
import * as THREE from 'three';
import { buildStreet } from '../src/scene/street.js';

// the signs are painted on a canvas, which Node does not have
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

let failed = 0;
for (const dt of [1 / 72, 0.5, 1]) {
  const street = buildStreet(5, 8.2);
  const cars = street.group.children.filter(c => c.isGroup && c.children.some(w => w.isGroup && w.children.length > 1)); // vehicles are the groups with wheels
  const hits = new Set();
  for (let t = 0; t < 600; t += dt) {
    street.update(dt);
    const boxes = cars.map(c => { c.updateMatrixWorld(true); return new THREE.Box3().setFromObject(c); });
    boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j && a.intersectsBox(b)) hits.add(`${i}-${j}`); }));
  }
  const parked = street.parked.map(p => new THREE.Box3(new THREE.Vector3(p.x - p.w / 2, -1, p.y - p.h / 2), new THREE.Vector3(p.x + p.w / 2, 2, p.y + p.h / 2)));
  for (const [i, c] of cars.entries()) { // moving traffic never reaches a parked scooter: compare across the width of its lane
    const a = new THREE.Box3().setFromObject(c);
    if (parked.some(p => a.min.z < p.max.z && a.max.z > p.min.z)) hits.add(`${i}-parked`);
  }
  // pavement furniture leaves the doorway and the passers' two lanes free
  if (street.solids.some(b => b.y - b.h / 2 < 8.2 + 1.8 && b.y + b.h / 2 > 8.2 + 0.8 && b.y < 8.2 + 2)) hits.add('blocks-passers');
  const ok = cars.length === 6 && !hits.size;
  if (!ok) failed++;
  console.log(ok ? 'PASS' : 'FAIL', `${cars.length} vehicles, step ${dt.toFixed(3)} s, touching pairs: ${[...hits].join(' ') || 'none'}`);
}
// headset budget: the street is drawn once per eye, so its triangle count is capped
let triangles = 0;
buildStreet(5, 8.2).group.traverse(o => { if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
if (triangles > 110000) failed++;
console.log(triangles > 110000 ? 'FAIL' : 'PASS', `street triangles ${triangles} (limit 110000)`);
process.exit(failed ? 1 : 0);
