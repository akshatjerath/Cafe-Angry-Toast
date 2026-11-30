// Outside the glass, walkthrough only: the cafe's own facade as in the owner's street photo (red front, bilingual sign,
// bread-shaped board, bamboo balcony with white bougainvillea, cream upper floor) and a Waterfield Road style street.
// Mid-poly to match the interior assets: bevelled blocks, faceted foliage. Neighbouring shops are generic, not real ones.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function painted(w, h, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildStreet(W, D) {
  const group = new THREE.Group(); group.name = 'street';
  const mats = new Map(), still = new Map(), moving = [], swaying = [];
  const mat = c => mats.get(c) ?? mats.set(c, new THREE.MeshLambertMaterial({ color: c, flatShading: true })).get(c);
  const block = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
  // static pieces are merged per colour, so the whole street costs a few draw calls
  const put = (geometry, colour, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (still.get(colour) ?? still.set(colour, []).get(colour)).push(g);
  };
  const box = (w, h, d, c, x, y, z, r) => put(block(w, h, d, r), c, x, y, z);
  const part = (parent, geometry, colour, x, y, z) => { const m = new THREE.Mesh(geometry, mat(colour)); m.position.set(x, y, z); parent.add(m); return m; };
  const sign = (w, h, texture, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
    m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
  };
  const mid = W / 2, front = D + 0.12;

  // ---- ground: pavement tiles, kerb, road ----
  box(44, 0.05, 40, '#8d8a7e', mid, -0.22, D / 2, 0.01);
  for (let x = -18; x <= 22; x += 0.62) box(0.6, 0.05, 2.2, x % 1.24 < 0.62 ? '#b9aea0' : '#ada294', x, -0.12, D + 1.2, 0.008);
  for (let x = -18; x <= 22; x += 1.2) box(1.18, 0.16, 0.16, x % 2.4 < 1.2 ? '#d8d2c6' : '#d4b63c', x, -0.08, D + 2.38);
  box(44, 0.05, 5, '#4f5156', mid, -0.16, D + 4.95, 0.01);
  for (let x = -18; x <= 22; x += 2.4) box(1.1, 0.012, 0.11, '#e9e4d4', x, -0.128, D + 4.95, 0.004);
  box(44, 0.06, 1.7, '#a79d90', mid, -0.12, D + 8.3, 0.01);

  // ---- the cafe building above and beside the shop ----
  const red = '#a5372d', cream = '#e7ddc8', steel = '#4a4d52', bamboo = ['#6e5333', '#86683f', '#5c442b'];
  box(W + 1.3, 0.18, 0.5, red, mid, 3.12, front + 0.14); // ledge over the sign
  box(0.55, 3.2, 0.2, red, -0.34, 1.5, front); box(0.9, 3.2, 0.2, red, W + 0.5, 1.5, front); // side piers
  for (let x = -0.55; x < W + 0.95; x += 0.075) put(new THREE.CylinderGeometry(0.022, 0.024, 0.92, 6), bamboo[Math.floor(Math.abs(x * 40)) % 3], x, 3.66, front + 0.3);
  for (const y of [3.35, 4.0]) box(W + 1.5, 0.035, 0.035, bamboo[2], mid, y, front + 0.33, 0.012);
  box(W + 1.3, 2.4, 0.3, cream, mid, 4.45, front - 0.15, 0.05);
  box(W + 1.4, 0.16, 0.5, '#d6cab2', mid, 5.72, front - 0.02);
  for (const x of [0.5, 2.0, 3.9]) {
    box(1.15, 1.0, 0.06, steel, x, 4.65, front + 0.01);
    for (const dx of [-0.27, 0.27]) box(0.48, 0.9, 0.03, '#39495a', x + dx, 4.65, front + 0.045, 0.01);
    box(1.3, 0.07, 0.2, '#d6cab2', x, 4.1, front + 0.08);
  }
  box(0.8, 0.34, 0.3, '#d9d9d4', W + 0.35, 2.62, front + 0.2, 0.06); // duct hood
  put(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), '#20211f', 4.98, 2.05, front + 0.02, Math.PI / 2);

  // lit signboard: the cafe's own name, both scripts
  box(3.5, 0.62, 0.08, '#8f2418', mid - 0.25, 2.74, D + 0.4, 0.05);
  sign(3.34, 0.5, painted(1336, 200, g => {
    g.fillStyle = '#f7e0a0'; g.fillRect(0, 0, 1336, 200);
    g.fillStyle = '#7c1f17'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 104px system-ui, sans-serif';
    g.fillText('एंग्री टोस्ट  ANGRY TOAST', 668, 108, 1270);
  }), mid - 0.25, 2.74, D + 0.445);
  for (const x of [1.3, 2.35, 3.4]) put(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), '#fff0c2', x, 2.38, D + 0.36);

  // bread-slice board
  const loaf = new THREE.Shape();
  loaf.moveTo(-0.34, -0.42); loaf.lineTo(0.34, -0.42); loaf.lineTo(0.34, 0.14);
  loaf.bezierCurveTo(0.52, 0.2, 0.5, 0.46, 0.28, 0.45); loaf.bezierCurveTo(0.16, 0.54, -0.16, 0.54, -0.28, 0.45);
  loaf.bezierCurveTo(-0.5, 0.46, -0.52, 0.2, -0.34, 0.14); loaf.closePath();
  put(new THREE.ExtrudeGeometry(loaf, { depth: 0.07, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), '#f2c75c', W + 0.52, 1.72, front + 0.12);
  sign(0.62, 0.62, painted(512, 512, g => {
    g.fillStyle = '#7c1f17'; g.textAlign = 'center'; g.font = '800 70px system-ui, sans-serif';
    g.fillText('COFFEE', 256, 130); g.fillText('&', 256, 205); g.fillText('SANDWICHES', 256, 280, 490);
    g.font = '600 34px system-ui, sans-serif'; g.fillText('MICRO-ROASTERY', 256, 375); g.fillText('HOUSE-BAKED BREAD', 256, 420, 490);
  }), W + 0.52, 1.73, front + 0.225);

  // ---- foliage: faceted clumps, white bougainvillea over the balcony ----
  const clump = new THREE.IcosahedronGeometry(1, 0), petal = new THREE.IcosahedronGeometry(1, 0);
  const bush = (x, y, z, r, colours, count, spread) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, k = Math.sqrt((i + 0.5) / count);
      const m = part(g, clump, colours[i % colours.length], Math.cos(a) * k * spread, Math.sin(a * 1.7) * spread * 0.45, Math.sin(a) * k * spread * 0.5);
      m.scale.setScalar(r * (0.7 + ((i * 7) % 5) / 10)); m.rotation.set(i, i * 2, 0);
    }
    group.add(g); swaying.push({ g, phase: x * 1.3 + z });
    return g;
  };
  const leaves = ['#4f7f3c', '#5f9247', '#3f6b33'];
  for (const [x, y] of [[0.2, 4.35], [1.5, 4.15], [2.9, 4.45], [4.3, 4.2], [5.3, 4.6]]) {
    const g = bush(x, y, front + 0.5, 0.2, leaves, 14, 0.62);
    for (let i = 0; i < 16; i++) { const m = part(g, petal, i % 3 ? '#f6f3ea' : '#eae4d4', Math.sin(i * 2.4) * 0.6, Math.cos(i * 1.9) * 0.3, 0.2 + (i % 4) * 0.05); m.scale.setScalar(0.055); }
  }
  const tree = (x, z, h) => {
    put(new THREE.CylinderGeometry(0.09, 0.15, h, 7), '#6d4a2f', x, h / 2 - 0.1, z);
    put(new THREE.CylinderGeometry(0.03, 0.07, 0.8, 5), '#6d4a2f', x + 0.25, h - 0.2, z, 0, 0, -0.8);
    bush(x, h + 0.45, z, 0.46, leaves, 13, 0.95);
  };
  for (const [x, z, h] of [[mid - 5.4, D + 2.0, 2.3], [mid + 6.2, D + 2.0, 2.5], [mid - 8.8, D + 8.3, 2.7], [mid - 1.6, D + 8.3, 2.4], [mid + 5.2, D + 8.3, 2.8]]) tree(x, z, h);

  // ---- neighbours and the far side of the road ----
  const fronts = ['#d9a066', '#c9cfd6', '#b5654a', '#e4d7b8', '#8fa9a0', '#cdb4a0', '#a9b7c9'];
  const shop = (x, z, face, w, h, i) => {
    box(w - 0.08, h, 1.8, fronts[i % fronts.length], x, h / 2 - 0.1, z, 0.08);
    box(w - 0.7, 1.5, 0.08, '#33424f', x, 0.85, z + face * 0.9);
    for (const dx of [-0.55, 0.55]) box(0.05, 1.5, 0.1, '#c9c4ba', x + dx, 0.85, z + face * 0.91, 0.01);
    put(block(w - 0.45, 0.1, 0.65, 0.04), ['#2f6b57', '#d8a52c', '#41618a'][i % 3], x, 1.82, z + face * 1.1, face * 0.32);
    for (let y = 2.55; y < h - 0.55; y += 1.05) for (const dx of [-w * 0.28, 0, w * 0.28]) { box(0.66, 0.6, 0.07, '#5d7688', x + dx, y, z + face * 0.9); box(0.76, 0.06, 0.14, '#efe9dc', x + dx, y - 0.34, z + face * 0.93); }
    box(w + 0.02, 0.14, 1.95, '#d6cab2', x, h - 0.05, z);
  };
  for (let i = 0; i < 3; i++) { shop(-2.9 - i * 3.9, D - 0.75, 1, 3.8, 3.8 + (i % 2) * 1.2, i + 1); shop(W + 3.1 + i * 3.9, D - 0.75, 1, 3.8, 4.4 - (i % 2) * 0.9, i + 3); }
  for (let i = 0; i < 9; i++) shop(mid - 17 + i * 4.2, D + 10.2, -1, 4.2, 3.7 + ((i * 7) % 4) * 0.9, i);
  // street furniture
  for (const x of [mid - 3.4, mid + 8]) {
    put(new THREE.CylinderGeometry(0.045, 0.07, 4.2, 8), steel, x, 2.0, D + 2.2);
    box(0.5, 0.06, 0.08, steel, x + 0.22, 4.05, D + 2.2); box(0.24, 0.1, 0.14, '#fff0c2', x + 0.45, 3.99, D + 2.2);
  }
  for (const dx of [-0.2, 0, 0.2]) put(new THREE.IcosahedronGeometry(0.1, 0), leaves[0], W + 1.15 + dx, 0.38, D + 0.45);
  put(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 8), '#b5654a', W + 1.15, 0.06, D + 0.45);

  // ---- vehicles that drive along the road ----
  const wheels = [];
  const wheel = (parent, x, z, r) => {
    const w = new THREE.Group(); w.position.set(x, r - 0.14, z);
    part(w, new THREE.CylinderGeometry(r, r, 0.17, 12).rotateX(Math.PI / 2), '#1c1d20', 0, 0, 0);
    part(w, new THREE.BoxGeometry(r * 1.2, r * 0.25, 0.19), '#9aa0a4', 0, 0, 0);
    parent.add(w); wheels.push({ w, r });
  };
  const car = colour => {
    const g = new THREE.Group();
    part(g, block(2.5, 0.5, 1.2, 0.2), colour, 0, 0.46, 0);
    part(g, block(1.45, 0.52, 1.12, 0.24), colour, -0.18, 0.9, 0);
    part(g, block(1.28, 0.3, 1.15, 0.1), '#2c3a46', -0.18, 0.95, 0);
    for (const z of [-0.4, 0.4]) { part(g, block(0.07, 0.12, 0.22, 0.03), '#fff3c4', 1.26, 0.52, z); part(g, block(0.06, 0.12, 0.2, 0.03), '#c8342a', -1.26, 0.52, z); }
    for (const x of [-0.82, 0.82]) for (const z of [-0.58, 0.58]) wheel(g, x, z, 0.3);
    return g;
  };
  const rickshaw = () => { // black and yellow, as on Mumbai streets
    const g = new THREE.Group();
    part(g, block(1.55, 0.55, 1.0, 0.16), '#1d1e21', -0.1, 0.52, 0);
    part(g, block(1.45, 0.14, 1.04, 0.07), '#f2c230', -0.12, 1.55, 0);
    for (const x of [-0.78, 0.5]) for (const z of [-0.46, 0.46]) part(g, block(0.07, 0.8, 0.07, 0.02), '#1d1e21', x, 1.12, z);
    part(g, block(0.1, 0.62, 0.9, 0.04), '#f2c230', -0.8, 1.12, 0);
    part(g, block(0.62, 0.62, 0.66, 0.22), '#f2c230', 0.88, 0.58, 0);
    part(g, block(0.06, 0.42, 0.8, 0.02), '#7d98ab', 0.72, 1.18, 0);
    part(g, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), '#fff3c4', 1.2, 0.68, 0);
    wheel(g, 1.0, 0, 0.23); for (const z of [-0.52, 0.52]) wheel(g, -0.55, z, 0.25);
    return g;
  };
  for (const [make, x, z, speed] of [[() => car('#cfd3d8'), -9, D + 3.7, 2.6], [rickshaw, 3, D + 3.9, 2.0], [() => car('#27577f'), 8, D + 6.15, -3.1], [rickshaw, -6, D + 6.0, -2.2]]) {
    const g = make(); g.position.set(x, -0.1, z); if (speed < 0) g.rotation.y = Math.PI;
    group.add(g); moving.push({ g, speed, z });
  }
  // a parked car outside the door, as in the photo
  const parked = car('#9aa1a8'); parked.position.set(-2.6, -0.1, D + 2.95); group.add(parked);

  for (const [colour, list] of still) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat(colour));
    for (const g of list) g.dispose();
    group.add(mesh);
  }

  let t = 0;
  function update(dt) {
    t += dt;
    for (const v of moving) {
      v.g.position.x += v.speed * dt;
      if (v.g.position.x > 24) v.g.position.x = -20; else if (v.g.position.x < -20) v.g.position.x = 24;
      v.g.position.y = -0.1 + Math.sin(t * 11 + v.z) * 0.006; // a little engine shake
    }
    for (const { w, r } of wheels) if (w.parent !== parked) w.rotation.z -= (dt * 2.4) / r * (w.parent.rotation.y ? -1 : 1);
    for (const { g, phase } of swaying) { g.rotation.z = Math.sin(t * 1.3 + phase) * 0.025; g.rotation.x = Math.sin(t * 0.9 + phase) * 0.015; }
  }
  return { group, update };
}
