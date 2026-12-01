// No vehicle may touch another, driving or parked, over ten minutes of street time at 72 Hz and at slow frames.  node tests/street.mjs
import * as THREE from 'three';
import { buildStreet } from '../src/scene/street.js';

// the signs are painted on a canvas, which Node does not have
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

let failed = 0;
for (const dt of [1 / 72, 0.5, 1]) {
  const street = buildStreet(5, 8.2);
  const cars = street.group.children.filter(c => c.isGroup && c.children.some(w => w.isGroup)); // vehicles are the groups with wheels
  const hits = new Set();
  for (let t = 0; t < 600; t += dt) {
    street.update(dt);
    const boxes = cars.map(c => { c.updateMatrixWorld(true); return new THREE.Box3().setFromObject(c); });
    boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j && a.intersectsBox(b)) hits.add(`${i}-${j}`); }));
  }
  const ok = cars.length === 5 && !hits.size;
  if (!ok) failed++;
  console.log(ok ? 'PASS' : 'FAIL', `${cars.length} vehicles, step ${dt.toFixed(3)} s, touching pairs: ${[...hits].join(' ') || 'none'}`);
}
process.exit(failed ? 1 : 0);
