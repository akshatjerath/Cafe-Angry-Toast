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
  // thin pieces get a plain box (12 triangles): their rounding is invisible, and rounded edges cost most of the street
  const block = (w, h, d, r = 0.03) => Math.min(w, h, d) < 0.08 ? new THREE.BoxGeometry(w, h, d)
    : new RoundedBoxGeometry(w, h, d, r < 0.07 ? 1 : 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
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

  // one mesh per colour for each vehicle body or bush, to keep headset draw calls low; wheels stay separate so they spin
  const bake = g => {
    const byMat = new Map();
    for (const m of g.children.filter(c => c.isMesh)) {
      m.updateMatrix();
      const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      (byMat.get(m.material) ?? byMat.set(m.material, []).get(m.material)).push(geo);
      m.geometry.dispose(); g.remove(m);
    }
    for (const [material, list] of byMat) { g.add(new THREE.Mesh(mergeGeometries(list), material)); for (const x of list) x.dispose(); }
    return g;
  };
  // footprints the wearer cannot walk or jump into, in plan coordinates (x, y = 3D z)
  const solids = [], solid = (x, y, w, h) => solids.push({ x, y, w, h });

  // ---- ground: pavement tiles, kerb, road ----
  box(44, 0.05, 40, '#8d8a7e', mid, -0.22, D / 2, 0.01);
  for (let x = -18; x <= 22; x += 0.62) box(0.6, 0.05, 2.2, x % 1.24 < 0.62 ? '#b9aea0' : '#ada294', x, -0.12, D + 1.2, 0.008);
  for (let x = -18; x <= 22; x += 1.2) box(1.18, 0.16, 0.16, x % 2.4 < 1.2 ? '#d8d2c6' : '#d4b63c', x, -0.08, D + 2.38);
  box(44, 0.05, 5, '#4f5156', mid, -0.16, D + 4.95, 0.01);
  for (let x = -18; x <= 22; x += 2.4) box(1.1, 0.012, 0.11, '#e9e4d4', x, -0.128, D + 4.95, 0.004);
  box(44, 0.06, 1.7, '#a79d90', mid, -0.12, D + 8.3, 0.01);

  // zebra crossing from the door
  for (let z = D + 2.8; z <= D + 7.1; z += 0.55) box(1.5, 0.012, 0.28, '#e9e4d4', mid + 2.6, -0.126, z, 0.004);

  // ---- the cafe building above and beside the shop ----
  const red = '#b8382a', cream = '#f3e6c6', steel = '#4a4d52', bamboo = ['#6e5333', '#86683f', '#5c442b'];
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
  box(3.9, 0.72, 0.08, '#f6c915', mid - 0.25, 2.74, D + 0.4, 0.05);
  const lettering = (w, h, text, ground, ink, edge, size) => painted(w, h, g => {
    g.fillStyle = ground; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `900 ${size}px system-ui, sans-serif`; g.strokeStyle = edge; g.lineWidth = size / 7; g.strokeText(text, w / 2, h / 2, w - 60);
    g.fillStyle = ink; g.fillText(text, w / 2, h / 2, w - 60);
  });
  sign(3.76, 0.62, lettering(1216, 200, 'ANGRY TOAST', '#f6c915', '#ffffff', '#3a1a10', 136), mid - 0.25, 2.74, D + 0.445);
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
    group.add(bake(g)); swaying.push({ g, phase: x * 1.3 + z });
    return g;
  };
  const leaves = ['#4f7f3c', '#5f9247', '#3f6b33'];
  for (const [x, y] of [[0.2, 4.35], [1.5, 4.15], [2.9, 4.45], [4.3, 4.2], [5.3, 4.6]]) {
    const g = bush(x, y, front + 0.5, 0.2, leaves, 14, 0.62);
    for (let i = 0; i < 16; i++) put(petal.clone().scale(0.055, 0.055, 0.055), i % 3 ? '#f6f3ea' : '#eae4d4', x + Math.sin(i * 2.4) * 0.6, y + Math.cos(i * 1.9) * 0.3, front + 0.7 + (i % 4) * 0.05);
  }
  const tree = (x, z, h) => {
    put(new THREE.CylinderGeometry(0.09, 0.15, h, 7), '#6d4a2f', x, h / 2 - 0.1, z);
    put(new THREE.CylinderGeometry(0.03, 0.07, 0.8, 5), '#6d4a2f', x + 0.25, h - 0.2, z, 0, 0, -0.8);
    bush(x, h + 0.45, z, 0.46, leaves, 13, 0.95);
    bush(x + 0.5, h + 0.95, z - 0.1, 0.34, leaves, 9, 0.7);
  };
  for (const [x, z, h] of [[mid - 5.4, D + 2.0, 2.3], [mid + 6.2, D + 2.0, 2.5], [mid - 8.8, D + 8.3, 2.7], [mid - 1.6, D + 8.3, 2.4], [mid + 5.2, D + 8.3, 2.8]]) tree(x, z, h);

  // ---- neighbours and the far side of the road ----
  const fronts = ['#dcc39c', '#cbd0cf', '#c79f86', '#e8ddc4', '#a9bcb1', '#d6c0ae', '#b4c0cb'];
  const shirtTones = ['#c9577a', '#e9e6df', '#4a76a8', '#d9a52c'];
  const shop = (x, z, face, w, h, i) => {
    box(w - 0.08, h, 1.8, fronts[i % fronts.length], x, h / 2 - 0.1, z, 0.08);
    box(w - 0.7, 1.5, 0.08, '#33424f', x, 0.85, z + face * 0.9);
    for (const dx of [-0.55, 0.55]) box(0.05, 1.5, 0.1, '#c9c4ba', x + dx, 0.85, z + face * 0.91, 0.01);
    put(block(w - 0.45, 0.1, 0.65, 0.04), ['#2f6b57', '#d8a52c', '#41618a'][i % 3], x, 1.82, z + face * 1.1, face * 0.32);
    for (let y = 2.55; y < h - 0.55; y += 1.05) for (const dx of [-w * 0.28, 0, w * 0.28]) { box(0.66, 0.6, 0.07, '#5d7688', x + dx, y, z + face * 0.9); box(0.76, 0.06, 0.14, '#efe9dc', x + dx, y - 0.34, z + face * 0.93); }
    box(w + 0.02, 0.14, 1.95, '#d6cab2', x, h - 0.05, z);
    const out = d => z + face * (0.9 + d);
    for (let y = face > 0 ? 2.75 : 2.25; y < h - 0.9; y += 1.05) { // near side starts above the shop signs
      if ((i + Math.round(y)) % 2) { // grilled balcony
        box(w * 0.7, 0.07, 0.34, '#cbbfa6', x, y, out(0.17));
        box(w * 0.7, 0.035, 0.03, '#3a3c40', x, y + 0.42, out(0.33), 0.008);
        for (let dx = -w * 0.34; dx <= w * 0.34; dx += 0.16) box(0.018, 0.42, 0.018, '#3a3c40', x + dx, y + 0.21, out(0.33), 0.004);
        for (let k = 0; k < 3; k++) box(0.2, 0.28, 0.02, shirtTones[(i + k) % 4], x - 0.5 + k * 0.28, y + 0.24, out(0.3), 0.006);
        put(new THREE.IcosahedronGeometry(0.16, 0), '#4f7f3c', x + w * 0.28, y + 0.2, out(0.2));
      } else {
        box(0.42, 0.3, 0.2, '#dcdcd6', x + w * 0.38 - 0.2, y + 0.12, out(0.1), 0.04); // air conditioner
        box(0.8, 0.06, 0.3, '#8f8676', x - w * 0.28, y + 0.65, out(0.15)); // rain hood
      }
    }
  };
  for (let i = 0; i < 3; i++) { shop(-2.9 - i * 3.9, D - 0.75, 1, 3.8, 3.8 + (i % 2) * 1.2, i + 1); shop(W + 3.1 + i * 3.9, D - 0.75, 1, 3.8, 4.4 - (i % 2) * 0.9, i + 3); }
  for (let i = 0; i < 9; i++) shop(mid - 17 + i * 4.2, D + 10.2, -1, 4.2, 3.7 + ((i * 7) % 4) * 0.9, i);
  // the next-door shop as it really is (owner's call: a real street, real name; plain lettering, no logo artwork)
  box(3.5, 0.62, 0.1, '#0f7a3d', -2.9, 2.2, D + 0.36, 0.04);
  sign(3.3, 0.52, lettering(1016, 160, 'SUBWAY', '#0f7a3d', '#ffd23c', '#ffffff', 124), -2.9, 2.2, D + 0.42);
  for (const [x, text] of [[W + 3.1, 'GENERAL STORES'], [W + 7, 'MEDICAL'], [-6.8, 'TAILORS']]) sign(2.6, 0.4, lettering(1040, 160, text, '#e9e4d4', '#8f2418', '#e9e4d4', 96), x, 2.12, D + 0.52);

  // street furniture
  for (const x of [mid - 3.4, mid + 8]) {
    put(new THREE.CylinderGeometry(0.045, 0.07, 4.2, 8), steel, x, 2.0, D + 2.2);
    box(0.5, 0.06, 0.08, steel, x + 0.22, 4.05, D + 2.2); box(0.24, 0.1, 0.14, '#fff0c2', x + 0.45, 3.99, D + 2.2);
  }
  for (const dx of [-0.2, 0, 0.2]) put(new THREE.IcosahedronGeometry(0.1, 0), leaves[0], W + 1.15 + dx, 0.38, D + 0.45);
  put(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 8), '#b5654a', W + 1.15, 0.06, D + 0.45);

  // ---- vehicles that drive along the road ----
  // one speed per lane, so nothing catches up with the vehicle ahead; both lanes clear the parked car
  const wheels = [];
  // side outline pushed out to the car's width, with a small bevel so the edges catch light
  const profile = (points, width) => {
    const s = new THREE.Shape(); s.moveTo(...points[0]);
    for (const p of points.slice(1)) p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p);
    return new THREE.ExtrudeGeometry(s, { depth: width - 0.1, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -(width - 0.1) / 2);
  };
  const disc = (r, depth) => new THREE.CylinderGeometry(r, r, depth, 18).rotateX(Math.PI / 2);
  const wheel = (parent, x, z, r) => {
    const w = new THREE.Group(); w.position.set(x, r - 0.14, z);
    part(w, disc(r, 0.17), '#1c1d20', 0, 0, 0);
    part(w, disc(r * 0.6, 0.18), '#c3c7cb', 0, 0, 0);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) part(w, new THREE.BoxGeometry(r * 1.05, r * 0.14, 0.19), '#6f757b', 0, 0, 0).rotation.z = a;
    parent.add(w); wheels.push({ w, r });
  };
  const car = colour => {
    const g = new THREE.Group();
    part(g, profile([[-1.24, 0.28], [1.22, 0.28], [1.3, 0.3, 1.28, 0.5], [1.26, 0.68, 1.16, 0.7], [0.5, 0.76], [-0.95, 0.78], [-1.24, 0.72], [-1.31, 0.66, -1.3, 0.45]], 1.2), colour, 0, 0, 0);
    part(g, profile([[-0.92, 0.74], [0.56, 0.74], [0.18, 1.17], [0.02, 1.25, -0.2, 1.25], [-0.54, 1.25, -0.66, 1.18]], 1.06), colour, 0, 0, 0);
    // glass stands a little proud of the cabin sides; the gap between the two panes is the door pillar
    part(g, profile([[-0.2, 0.82], [0.43, 0.82], [0.14, 1.13], [-0.2, 1.16]], 1.1), '#24313d', 0, 0, 0);
    part(g, profile([[-0.78, 0.82], [-0.3, 0.82], [-0.3, 1.16], [-0.62, 1.12]], 1.1), '#24313d', 0, 0, 0);
    part(g, block(0.04, 0.5, 0.92, 0.01), '#38505f', 0.4, 0.97, 0).rotation.z = 0.72; // windscreen
    for (const x of [-1.27, 1.27]) part(g, block(0.12, 0.16, 1.16, 0.05), '#33363b', x, 0.36, 0);
    for (const x of [-1.34, 1.34]) part(g, block(0.02, 0.09, 0.34, 0.005), '#f4f1e6', x, 0.38, 0);
    for (const z of [-0.4, 0.4]) { part(g, block(0.07, 0.1, 0.24, 0.03), '#fff3c4', 1.29, 0.56, z); part(g, block(0.06, 0.12, 0.22, 0.03), '#c8342a', -1.29, 0.6, z); }
    for (const z of [-0.63, 0.63]) part(g, block(0.1, 0.09, 0.12, 0.03), colour, 0.46, 0.82, z);
    for (const x of [-0.82, 0.82]) for (const z of [-0.58, 0.58]) { part(g, disc(0.37, 0.05), '#25262a', x, 0.16, z * 1.02); wheel(g, x, z * 1.07, 0.3); }
    return bake(g);
  };
  const rickshaw = () => { // black and yellow, as on Mumbai streets
    const g = new THREE.Group();
    part(g, block(1.55, 0.55, 1.0, 0.16), '#1d1e21', -0.1, 0.52, 0);
    part(g, block(1.45, 0.14, 1.04, 0.07), '#17181a', -0.12, 1.55, 0);
    part(g, block(1.58, 0.08, 1.02, 0.02), '#f2c230', -0.1, 0.76, 0);
    for (const x of [-0.78, 0.5]) for (const z of [-0.46, 0.46]) part(g, block(0.07, 0.8, 0.07, 0.02), '#1d1e21', x, 1.12, z);
    part(g, block(0.1, 0.62, 0.9, 0.04), '#f2c230', -0.8, 1.12, 0);
    part(g, block(0.62, 0.62, 0.66, 0.22), '#f2c230', 0.88, 0.58, 0);
    part(g, block(0.06, 0.42, 0.8, 0.02), '#7d98ab', 0.72, 1.18, 0);
    part(g, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), '#fff3c4', 1.2, 0.68, 0);
    wheel(g, 1.0, 0, 0.23); for (const z of [-0.52, 0.52]) wheel(g, -0.55, z, 0.25);
    return bake(g);
  };
  // delivery rider: red shirt, black box on the back
  const motorbike = () => {
    const g = new THREE.Group();
    part(g, block(0.8, 0.24, 0.24, 0.1), '#22242a', 0, 0.46, 0);
    part(g, block(0.34, 0.3, 0.28, 0.12), '#c8342a', 0.3, 0.6, 0);
    part(g, block(0.26, 0.5, 0.34, 0.1), '#c8342a', -0.02, 1.0, 0).rotation.z = -0.18;
    part(g, new THREE.IcosahedronGeometry(0.15, 1), '#b3261e', 0.1, 1.4, 0);
    part(g, block(0.5, 0.14, 0.26, 0.05), '#2b3445', 0.08, 0.66, 0);
    part(g, block(0.36, 0.38, 0.4, 0.04), '#17181a', -0.46, 0.86, 0);
    part(g, block(0.05, 0.05, 0.5, 0.02), '#9aa0a4', 0.42, 0.88, 0);
    for (const x of [-0.45, 0.45]) wheel(g, x, 0, 0.24);
    return bake(g);
  };
  for (const [make, x, z, speed] of [[() => car('#e9e6df'), -9, D + 4.4, 2.4], [rickshaw, 3, D + 4.4, 2.4], [() => car('#1f6f78'), 8, D + 5.95, -2.6], [rickshaw, -6, D + 5.95, -2.6], [motorbike, -17, D + 4.4, 2.4], [motorbike, 17, D + 5.95, -2.6]]) {
    const g = make(); g.position.set(x, -0.1, z); if (speed < 0) g.rotation.y = Math.PI;
    group.add(g); moving.push({ g, speed, z });
  }

  // ---- parked scooters, noses to the kerb on both sides ----
  const parked = [];
  const scooter = (x, z, turn, colour) => {
    const at = (geometry, c, dx, y, rz = 0) => put(geometry, c, x + Math.cos(turn) * dx, y, z - Math.sin(turn) * dx, 0, turn, rz);
    at(block(0.52, 0.3, 0.3, 0.13), colour, -0.2, 0.28);
    at(block(0.42, 0.09, 0.24, 0.04), '#17181a', -0.2, 0.48);
    at(block(0.4, 0.07, 0.26, 0.02), '#2a2c30', 0.12, 0.14);
    at(block(0.13, 0.55, 0.3, 0.06), colour, 0.34, 0.42, 0.18);
    at(block(0.07, 0.06, 0.46, 0.02), '#2a2c30', 0.28, 0.74);
    for (const dx of [-0.4, 0.42]) {
      at(disc(0.16, 0.1), '#17181a', dx, 0.06);
      at(disc(0.07, 0.11), '#b9bec3', dx, 0.06);
    }
    parked.push({ x, y: z, w: 0.5, h: 1.15 });
  };
  const paints = ['#9aa1a8', '#25262b', '#8f2418', '#2c4f7c', '#e9e6df', '#1f6f78'];
  for (let i = 0; i < 30; i++) {
    const x = -9 + i * 0.75;
    if (Math.abs(x - mid) > 1.3 && Math.abs(x - (mid + 2.6)) > 1.1) scooter(x, D + 2.97, 1.2, paints[i % 6]); // door and crossing stay open
    if (Math.abs(x - (mid + 2.6)) > 1.1) scooter(x + 0.3, D + 7.3, -1.9, paints[(i + 3) % 6]);
  }

  // ---- red carpet, pavement seating, people ----
  box(10, 0.012, 0.62, '#c8201c', mid, -0.09, D + 1.45, 0.004);
  const sitters = [];
  const person = (x, z, shirt, seated, face) => {
    // each figure is its own group, so a realistic model can take its place
    const figure = new THREE.Group();
    const box = (w, h, d, c, px, py, pz, r) => part(figure, block(w, h, d, r), c, px, py, pz);
    const add = (geometry, c, px, py, pz) => part(figure, geometry, c, px, py, pz);
    const hip = seated ? 0.4 : 0.72;
    for (const side of [-0.09, 0.09]) {
      if (seated) { box(0.34, 0.12, 0.12, '#2b3445', x + face * 0.14, hip, z + side, 0.05); box(0.11, 0.46, 0.11, '#2b3445', x + face * 0.29, 0.14, z + side, 0.04); }
      else box(0.13, 0.82, 0.13, '#2b3445', x, 0.31, z + side, 0.05);
    }
    box(0.24, 0.5, 0.36, shirt, x, hip + 0.3, z, 0.1);
    add(new THREE.IcosahedronGeometry(0.13, 1), '#b9805a', x, hip + 0.7, z);
    add(new THREE.IcosahedronGeometry(0.135, 1), '#241a17', x - face * 0.03, hip + 0.75, z);
    group.add(bake(figure)); sitters.push({ x, z, face, seated, figure });
  };
  const shirts = ['#3b6ea5', '#d9a52c', '#e9e6df', '#8f4a6a'];
  [-2.9, W + 2.0, W + 3.5].forEach((x, i) => {
    put(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 14), '#d79a4e', x, 0.56, D + 0.5);
    put(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 6), '#3a3c40', x, 0.22, D + 0.5);
    for (const face of [1, -1]) {
      box(0.28, 0.07, 0.28, '#5c442b', x - face * 0.42, 0.3, D + 0.5);
      box(0.06, 0.4, 0.06, '#3a3c40', x - face * 0.42, 0.08, D + 0.5);
      person(x - face * 0.42, D + 0.5, shirts[(i * 2 + (face > 0 ? 0 : 1)) % 4], true, face);
    }
    solid(x, D + 0.5, 1.2, 0.55);
  });
  for (const [x, z, i] of [[-5.6, D + 0.5, 1], [W + 5.4, D + 0.45, 0], [mid - 7, D + 8.5, 2], [mid + 2, D + 8.4, 3]]) { person(x, z, shirts[i], false, 1); solid(x, z, 0.3, 0.4); }

  // ---- utility pole, loose wires and festoon lights ----
  const pole = { x: W + 2.7, z: D + 2.2 };
  put(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8), '#6f6a62', pole.x, 2.55, pole.z);
  for (const y of [4.7, 5.0]) box(0.9, 0.06, 0.06, '#4a4d52', pole.x, y, pole.z);
  const strand = (a, b, sag, bulbs) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const curve = new THREE.QuadraticBezierCurve3(from, from.clone().add(to).multiplyScalar(0.5).setY((a[1] + b[1]) / 2 - sag), to);
    put(new THREE.TubeGeometry(curve, 16, 0.008, 4), '#22231f', 0, 0, 0);
    for (let i = 1; i < bulbs; i++) { const p = curve.getPoint(i / bulbs); put(new THREE.IcosahedronGeometry(0.035, 0), '#ffe9a8', p.x, p.y - 0.05, p.z); }
  };
  const top = [pole.x, 4.6, pole.z];
  for (const x of [0.2, 2.6, W + 0.6]) strand(top, [x, 3.15, D + 0.45], 0.5, 14);
  for (const x of [-9, -3, W + 7, W + 12]) strand(top, [x, 4.2, D + 0.2], 0.35, 0);
  for (const dz of [-0.1, 0.1]) strand(top, [pole.x + 18, 4.9, pole.z + dz], 0.3, 0);

  // posts and trunks along the kerb
  for (const x of [mid - 3.4, mid + 8, pole.x, mid - 5.4, mid + 6.2]) solid(x, D + 2.1, 0.34, 0.34);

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
      if (v.g.position.x > 24) v.g.position.x -= 44; else if (v.g.position.x < -20) v.g.position.x += 44; // keeps the gap
      v.g.position.y = -0.1 + Math.sin(t * 11 + v.z) * 0.006; // a little engine shake
    }
    for (const { w, r } of wheels) if (w.parent !== parked) w.rotation.z -= (dt * 2.4) / r * (w.parent.rotation.y ? -1 : 1);
    for (const { g, phase } of swaying) { g.rotation.z = Math.sin(t * 1.3 + phase) * 0.025; g.rotation.x = Math.sin(t * 0.9 + phase) * 0.015; }
  }
  return { group, update, solids, parked, sitters };
}
