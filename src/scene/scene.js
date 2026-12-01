// The single café renderer used by every mode. It draws operational state; it never creates any.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PROFILES } from './quality.js';
import manifest from '../../data/asset-manifest.json';
import * as nav from './nav.js';
import { buildStreet } from './street.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mannequin, pose } from './people.js';

const mats = new Map();
const mat = (color, o) => {
  const key = color + JSON.stringify(o ?? {});
  return mats.get(key) ?? mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o })).get(key);
};
function box(parent, w, h, d, color, x, y, z, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#fff7e9'; g.fillRect(0, 0, 384, 80);
  g.fillStyle = '#593d32'; g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 40, 350);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false })); s.scale.set(1.2, 0.25, 1); return s;
}

// ---- placeholders (replaced by Antigravity's GLBs); origin = footprint centre on the floor ----
function placeholder(p) {
  const g = new THREE.Group(), { w, h } = nav.size(p);
  if (p.kind === 'table') {
    box(g, 0.09, 0.69, 0.09, '#6b6f72', 0, 0, 0);
    box(g, w, 0.05, h, '#c4c8cb', 0, nav.TABLE_H - 0.05, 0, { metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < Math.ceil(p.seats / 2); i++) {
      const z = -h / 2 + ((i + 0.25) * h) / Math.ceil(p.seats / 2), x = w / 2 + nav.CHAIR_DX;
      box(g, 0.32, 0.06, 0.3, '#9e463d', x, nav.SEAT_H - 0.06, z);
      box(g, 0.06, 0.4, 0.06, '#534239', x, 0, z);
      box(g, 0.04, 0.34, 0.28, '#9e463d', x + 0.18, nav.SEAT_H, z);
    }
  } else if (p.kind === 'bench') {
    box(g, w, nav.SEAT_H, h, '#a83a31', 0, 0, 0);
    box(g, 0.1, 0.5, h, '#8d2c27', -w / 2 + 0.05, nav.SEAT_H, 0);
  } else {
    const tall = p.kind === 'counter' ? 0.9 : 0.87;
    box(g, w, tall, h, p.kind === 'counter' ? '#5a1f22' : '#8f9592', 0, 0, 0);
    box(g, w, 0.05, h, '#c7cacc', 0, tall, 0, { metalness: 0.6, roughness: 0.35 });
    if (p.kind === 'counter') for (let i = 0; i < 3; i++) box(g, 0.28, 0.3, 0.18, '#d6d9dc', 0.1, 0.95, -0.9 + i * 0.28, { metalness: 0.7, roughness: 0.3 });
    if (p.kind === 'roaster') box(g, w * 0.6, 0.55, h * 0.55, '#c9ccd0', 0, 0.92, 0, { metalness: 0.7, roughness: 0.3 });
    if (p.kind === 'kitchen') for (let i = 0; i < 4; i++) box(g, w * 0.17, 0.12, h * 0.55, i % 2 ? '#4b4d46' : '#d5caba', -w * 0.36 + i * w * 0.24, 0.92, 0);
  }
  return g;
}

function room(layout) {
  const g = new THREE.Group(), { width: w, depth: d, height: H, entrance: e } = layout, full = new THREE.Group();
  const doorX = layout.entranceX ?? w / 2, left = doorX - e / 2, right = w - doorX - e / 2;
  box(g, w + 0.12, 0.2, d + 0.12, '#6d2a22', w / 2, -0.22, d / 2); // grout
  // photo PXL_20261130_102047438: small red floor tiles (confirm on site)
  const S = 0.3, nx = Math.ceil(w / S), nz = Math.ceil(d / S);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 1), mat('#ffffff'), nx * nz), t = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const sx = Math.min(S, w - i * S), sz = Math.min(S, d - k * S);
    t.scale.set(sx - 0.012, 1, sz - 0.012); t.position.set(i * S + sx / 2, -0.01, k * S + sz / 2); t.updateMatrix();
    tiles.setMatrixAt(i * nz + k, t.matrix); tiles.setColorAt(i * nz + k, c.set((i * 7 + k * 3) % 5 ? '#a8392c' : '#9d3328'));
  }
  tiles.receiveShadow = true; g.add(tiles);
  // low walls always (as the original cutaway); full height only inside the walkthrough
  box(g, 0.08, 1.04, d, '#b6483a', -0.04, 0, d / 2);
  box(g, w, 1.42, 0.08, '#b6483a', w / 2, 0, -0.04);
  const fronts = [[left, left / 2], [right, w - right / 2]];
  for (const [span, x] of fronts) box(g, span, 0.98, 0.04, '#9c443b', x, 0, d, { transparent: true, opacity: 0.45 });
  for (const x of [0.04, left, w - right, w - 0.04]) box(g, 0.08, 1.07, 0.08, '#8d2c27', x, 0, d);
  box(full, 0.08, H - 1.04, d, '#b6483a', -0.04, 1.04, d / 2);
  box(full, w, H - 1.42, 0.08, '#b6483a', w / 2, 1.42, -0.04);
  box(full, 0.08, H, d, '#b6483a', w + 0.04, 0, d / 2);
  for (const [span, x] of fronts) box(full, span, H - 0.98, 0.06, '#a8392c', x, 0.98, d);
  box(full, e, H - 2.3, 0.06, '#a8392c', doorX, 2.3, d);
  const ceiling = box(full, w, 0.06, d, '#f1e6d6', w / 2, H, d / 2); ceiling.castShadow = false;
  for (let i = 0; i < 3; i++) box(full, 0.9, 0.55, 0.03, '#f3e08a', 1.1 + i * 1.45, 1.75, 0.02, { emissive: '#8a7a30' });
  const sign = label('एंग्री टोस्ट  ANGRY TOAST'); sign.material.depthTest = true; sign.scale.set(2.2, 0.46, 1); sign.position.set(w / 2, 2.65, d + 0.1); full.add(sign);
  g.add(full);
  return { group: g, full };
}

const dispose = o => o.traverse(c => {
  if (c.geometry && !c.userData.shared) c.geometry.dispose();
  if (c.isSprite) { c.material.map?.dispose(); c.material.dispose(); }
});

// A character arrives as one mesh per colour. Bake the colours into vertices: 8-10 draw calls become 1-3.
function slim(gltf, keep) {
  const parts = [];
  gltf.scene.traverse(c => { if (c.isSkinnedMesh && !c.material.map && c.material.name !== keep) parts.push(c); });
  if (parts.length < 2) return;
  const geos = parts.map(m => {
    const g = m.geometry.clone(), n = g.attributes.position.count, colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) m.material.color.toArray(colours, i * 3);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(name)) g.deleteAttribute(name);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return g;
  });
  const merged = mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  if (!merged) return; // attribute mismatch: keep the original meshes
  const first = parts[0];
  const mesh = new THREE.SkinnedMesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
  first.parent.add(mesh); mesh.bind(first.skeleton, first.bindMatrix);
  for (const m of parts) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
}

// Free everything a loaded model owns (clones share it, so this runs once per file).
function release(gltf) {
  gltf.scene.traverse(c => {
    if (!c.isMesh) return;
    c.geometry.dispose(); c.skeleton?.dispose();
    for (const m of [c.material].flat()) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
  });
}

const VR_GUESTS = 8;

export function mount(el, props) {
  let layout = props.layout, data = props, walk = !!props.walk;
  const profile = PROFILES[props.quality] ? props.quality : 'standard', P = PROFILES[profile], quality = P.assets;
  const started = performance.now();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: walk ? 'default' : 'low-power' });
  let ratio = Math.min(devicePixelRatio, P.pixelRatio);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = P.shadows;
  el.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff5e2, 0x785a4f, walk ? 3 : 2.2));
  if (walk) scene.add(new THREE.AmbientLight(0xfff1dc, 0.9)); // headsets show the red room much darker than a monitor
  const sun = new THREE.DirectionalLight(0xffefd6, 1.8);
  sun.position.set(3, 10, -3); sun.castShadow = true; sun.shadow.mapSize.setScalar(profile === 'high' ? 1024 : 512);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); sun.shadow.bias = -3e-4; scene.add(sun);

  const { width: W, depth: D } = layout;
  const shell = room(layout); scene.add(shell.group);
  const status = document.createElement('div'); status.className = 'asset-status'; status.setAttribute('role', 'status'); el.append(status);

  // ---- furniture + assets ----
  const pieceNodes = new Map(), labels = new THREE.Group(); scene.add(labels);
  for (const p of layout.pieces) {
    if (p.kind === 'zone') continue;
    const node = placeholder(p); node.position.set(p.x, 0, p.y); node.rotation.y = -THREE.MathUtils.degToRad(p.rotation);
    node.name = `piece_${p.id}`; scene.add(node); pieceNodes.set(p.id, node);
    if (p.kind !== 'table') { const l = label(p.name); l.position.set(p.x, 1.6, p.y); labels.add(l); }
  }
  const doorX = layout.entranceX ?? W / 2;
  const door = label('Street entrance'); door.position.set(doorX, 0.25, D + 0.2); labels.add(door);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map(); // the people files are meshopt-compressed
  const load = path => files.get(path) ?? files.set(path, loader.loadAsync(manifest.base + path)).get(path);
  let pending = 0, failed = 0, dead = false, character = {}, loadMs = null;
  const loaded = [];
  const report = () => { status.textContent = pending ? `Loading models… ${pending} left` : failed ? `${failed} model(s) failed to load. Showing placeholders.` : ''; };
  const fetchAsset = (entry, done) => {
    pending++; report();
    load(entry[quality]).then(gltf => {
      if (dead) return release(gltf);
      loaded.push(gltf); done(gltf);
    }).catch(err => { failed++; console.warn('asset failed', entry.id, err); })
      .finally(() => { pending--; if (!pending) { loadMs = Math.round(performance.now() - started); merge(); } report(); draw(); });
  };
  // Headsets pay per draw call and per eye. Every furniture file brings its own copy of steel, red, black..., so once all
  // are in, the walkthrough bakes the still, solid parts into one mesh per look. The dashboard keeps them separate (it hides walls).
  const still = [];
  let merged = false;
  function merge() {
    if (!walk || merged || dead) return;
    merged = true;
    const looks = new Map();
    scene.updateMatrixWorld(true);
    for (const model of still) model.traverseVisible(c => {
      const m = c.material;
      if (!c.isMesh || c.isInstancedMesh || c.isSkinnedMesh || Array.isArray(m) || m.transparent || m.alphaTest) return;
      const look = [m.name, m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.roughness, m.metalness,
        Object.keys(c.geometry.attributes).sort(), !!c.geometry.index].join('|');
      (looks.get(look) ?? looks.set(look, []).get(look)).push(c);
    });
    for (const meshes of looks.values()) {
      if (meshes.length < 2) continue;
      const parts = meshes.map(c => c.geometry.clone().applyMatrix4(c.matrixWorld)), joined = mergeGeometries(parts);
      for (const p of parts) p.dispose();
      if (!joined) continue; // incompatible buffers: leave those drawn one by one
      const mesh = new THREE.Mesh(joined, meshes[0].material);
      mesh.name = 'merged'; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
      for (const c of meshes) c.visible = false;
    }
  }

  // pieces that share a file (the three table sets) are drawn as instances
  const byFile = new Map();
  for (const entry of manifest.pieces) {
    if (!entry.ready || (entry.id !== 'room' && !layout.pieces.some(p => p.id === entry.id))) continue;
    (byFile.get(entry[quality]) ?? byFile.set(entry[quality], []).get(entry[quality])).push(entry);
  }
  const prepare = c => {
    if (c.name.startsWith('col_')) c.visible = false;
    if (!c.isMesh) return;
    c.castShadow = c.receiveShadow = true; c.userData.shared = true;
    if (!P.windowGlass && c.material.name === 'mat_glass') c.visible = false;
  };
  for (const entries of byFile.values()) fetchAsset(entries[0], gltf => {
    const olds = entries.map(e => (e.id === 'room' ? shell.group : pieceNodes.get(e.id)));
    const model = gltf.scene.clone(true); model.name = entries[0].node; model.traverse(prepare);
    if (entries.length > 1) {
      model.updateMatrixWorld(true);
      model.traverse(c => {
        if (!c.isMesh || !c.visible) return;
        const set = new THREE.InstancedMesh(c.geometry, c.material, olds.length);
        olds.forEach((old, i) => { old.updateMatrix(); set.setMatrixAt(i, old.matrix.clone().multiply(c.matrixWorld)); });
        set.castShadow = set.receiveShadow = true; set.userData.shared = true; set.name = `instances_${entries[0].node}`; scene.add(set);
      });
    } else {
      if (entries[0].id !== 'room') { model.position.copy(olds[0].position); model.rotation.copy(olds[0].rotation); pieceNodes.set(entries[0].id, model); }
      scene.add(model);
      still.push(model);
    }
    for (const old of olds) { scene.remove(old); dispose(old); }
    if (entries[0].id === 'room') shell.model = model;
    showShell();
  });
  // extras are modelled in room coordinates and add detail without replacing a placeholder
  for (const entry of manifest.extras) if (entry.ready) fetchAsset(entry, gltf => {
    const model = gltf.scene.clone(true);
    model.traverse(c => { if (c.name.startsWith('col_')) c.visible = false; c.userData.shared = true; });
    scene.add(model); still.push(model);
  });
  for (const entry of manifest.characters) if (entry.ready) fetchAsset(entry, gltf => {
    slim(gltf, entry.id === 'guest' ? 'mat_shirt' : null);
    character[entry.id] = gltf;
    if (entry.id === 'staff') hireStaff(); else { people.forEach(removePerson); people.clear(); }
    sync();
  });

  // downloaded only for the walkthrough (about 11 MB); until one arrives, or if it fails, the plain guest stands in
  const visitors = new Map();
  if (walk) for (const entry of manifest.visitors) if (entry.ready) fetchAsset(entry, gltf => {
    visitors.set(entry.id, gltf);
    if (visitors.size === manifest.visitors.length) { people.forEach(removePerson); people.clear(); seatStreet(); sync(); }
  });

  function showShell() {
    shell.full.visible = walk;
    shell.model?.traverse(c => { if (/^(wall_|ceiling)/.test(c.name)) c.visible = walk; });
  }

  // takeaway box and cup, drawn on the aisle side of a table only while someone sits there
  const served = new Map(), red = new THREE.MeshStandardMaterial({ color: '#c03a28', roughness: 0.5 });
  const boxShape = new THREE.BoxGeometry(0.11, 0.085, 0.1), cupShape = new THREE.CylinderGeometry(0.037, 0.027, 0.09, 14);
  const plateShape = new THREE.CylinderGeometry(0.085, 0.07, 0.012, 20), breadShape = new THREE.CylinderGeometry(0.062, 0.062, 0.045, 3); // a triangle half
  const white = new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.4 }), bread = new THREE.MeshStandardMaterial({ color: '#d9a35a', roughness: 0.8 });
  const bag = new THREE.MeshStandardMaterial({ color: '#b98a56', roughness: 0.9 }), bagShape = new THREE.BoxGeometry(0.16, 0.2, 0.09);
  // a paper bag with the cup standing in it, held at the right hand's side
  const takeaway = () => {
    const g = new THREE.Group(), sack = new THREE.Mesh(bagShape, bag), cup = new THREE.Mesh(cupShape, red);
    sack.position.y = -0.11; cup.position.y = 0.02; g.add(sack, cup); peopleGroup.add(g); return g;
  };
  const hand = new THREE.Vector3();
  for (const t of layout.pieces.filter(p => p.kind === 'table')) {
    const set = new THREE.Group(), box = new THREE.Mesh(boxShape, red), cup = new THREE.Mesh(cupShape, red);
    box.position.set(0, 0.043, 0.06); cup.position.set(0, 0.045, -0.05);
    const plate = new THREE.Mesh(plateShape, white), sandwich = new THREE.Mesh(breadShape, bread);
    plate.position.set(-0.17, 0.006, 0); sandwich.position.set(-0.17, 0.035, 0); sandwich.rotation.y = 0.5;
    set.add(box, cup, plate, sandwich); set.position.set(t.x + 0.13, nav.TABLE_H, t.y); set.visible = false; scene.add(set); served.set(t.id, set);
  }

  // ---- people: driven only by the agents passed in ----
  const actors = new Map(), people = new Map(), peopleGroup = new THREE.Group(); scene.add(peopleGroup);
  const g = nav.grid(layout);
  const colour = type => (type === 'Delivery' ? '#536279' : type === 'Takeaway' ? '#d79b45' : '#468366');
  const tints = new Map();
  const tinted = (base, color) => tints.get(color) ?? tints.set(color, Object.assign(base.clone(), { color: new THREE.Color(color) })).get(color);
  function makePerson(color, staff, key) {
    // the walkthrough draws real-looking guests; the dashboard keeps the figures whose colour says what each one is doing
    const id = key && visitors.size ? nav.visitorFor(manifest.visitors, key, [...people.values()].map(p => p.visitor)).id : null;
    const visitor = visitors.get(id);
    const gltf = visitor ?? character[staff ? 'staff' : 'guest'];
    if (!gltf) return { node: mannequin(color, staff ? '#cbb48f' : null) };
    const node = cloneSkinned(gltf.scene);
    if (visitor) node.scale.setScalar(manifest.visitorScale); // brings them to a believable height for the seats
    const mixer = new THREE.AnimationMixer(node);
    node.traverse(c => { c.userData.shared = true; });
    const clips = Object.fromEntries(gltf.animations.map(a => [a.name, mixer.clipAction(a)]));
    for (const once of ['sit_down', 'stand_up', 'seated_drink']) if (clips[once]) { clips[once].setLoop(THREE.LoopOnce); clips[once].clampWhenFinished = true; }
    // one model, shirt tinted by service type so the on-screen legend stays true
    if (!staff && !visitor) node.traverse(c => { if (c.isMesh && c.material.name === 'mat_shirt') { c.material = tinted(c.material, color); } });
    return { node, mixer, clips, visitor: id, playing: null, history: [] };
  }
  const removePerson = p => { peopleGroup.remove(p.node); if (p.carry) peopleGroup.remove(p.carry); if (p.sip) peopleGroup.remove(p.sip); p.mixer?.stopAllAction(); };
  function play(p, name) {
    if (name === p.playing || !p.clips[name]) return;
    p.clips[p.playing]?.fadeOut(0.15); p.clips[name].reset().fadeIn(p.playing ? 0.15 : 0).play();
    p.playing = name;
    if (name === 'seated_drink' || p.history.at(-1) === name) return; // a sip is still sitting, as far as the record goes
    p.history.push(name); if (p.history.length > 200) p.history.shift();
  }
  function animate(p, a, dt) {
    if (!p.mixer) return pose(p.node, a);
    let name = nav.clipFor(a);
    p.t = (p.t ?? 0) + dt;
    if (name === 'seated_idle' && a.key && p.clips.seated_drink && nav.sipping(a.key, p.t)) name = 'seated_drink';
    play(p, name);
    const action = p.clips[name];
    if (action) {
      // walking and sitting are positioned by what the actor really did, not by the clock
      const at = name === 'walk_in_place' ? (a.phase / 1.2) % 1 : name === 'sit_down' ? a.sit : name === 'stand_up' ? 1 - a.sit : null;
      action.paused = at !== null;
      if (at !== null) action.time = Math.min(at, 0.999) * action.getClip().duration;
    }
    p.mixer.update(dt);
  }
  const staff = [];
  function hireStaff() {
    for (const p of staff.splice(0)) { scene.remove(p.node); p.mixer?.stopAllAction(); if (!p.mixer) dispose(p.node); }
    for (const [i, s] of (layout.staff ?? []).entries()) {
      const p = makePerson('#c4552d', true); p.node.position.set(s.x, 0, s.y); p.node.rotation.y = s.h; p.node.name = `staff_${i}`;
      if (!p.mixer) pose(p.node, { moving: false, phase: 0, sit: 0 });
      p.role = s.role; scene.add(p.node); staff.push(p);
    }
  }
  hireStaff();
  // outside: the street, and two people walking past with the same character models as the guests
  const street = walk ? buildStreet(W, D) : null, passers = [], diners = [];
  // pavement people become realistic ones once those models are in; until then the block figures stay
  function seatStreet() {
    street?.sitters.forEach((s, i) => {
      const p = makePerson(null, false, `street${i}:${i % 2}`);
      if (!p.visitor) return;
      p.node.position.set(s.x, -0.09, s.z); p.node.rotation.y = s.face * Math.PI / 2; street.group.add(p.node);
      s.figure.visible = false; play(p, s.seated ? 'seated_idle' : 'idle_standing'); p.mixer.update(i * 0.7); diners.push(p);
    });
  }
  if (street) {
    scene.add(street.group);
    const sky = Object.assign(document.createElement('canvas'), { width: 4, height: 256 });
    const ink = sky.getContext('2d'), fade = ink.createLinearGradient(0, 0, 0, 256);
    for (const [at, colour] of [[0, '#6ea8d8'], [0.45, '#bcd9ea'], [0.55, '#f4e4cc'], [1, '#f4e4cc']]) fade.addColorStop(at, colour);
    ink.fillStyle = fade; ink.fillRect(0, 0, 4, 256);
    scene.background = Object.assign(new THREE.CanvasTexture(sky), { colorSpace: THREE.SRGBColorSpace,
      mapping: THREE.EquirectangularReflectionMapping }); // wraps round the viewer, so the horizon stays level in a headset
    scene.fog = new THREE.Fog('#f4e4cc', 18, 48); // far ends of the road melt into the horizon
    for (const [colour, x, z, way] of [['#3b6ea5', -4, D + 1.05, 1], ['#6a8f4e', 9, D + 1.55, -1]]) {
      const p = makePerson(colour); p.node.position.set(x, -0.09, z); p.node.rotation.y = way * Math.PI / 2; street.group.add(p.node);
      passers.push({ p, way, actor: { moving: true, phase: 0, sit: 0, settle: 0 } });
    }
  }
  function outside(dt) {
    if (!street) return;
    street.update(dt);
    for (const p of diners) p.mixer.update(dt);
    for (const { p, way, actor } of passers) {
      const ahead = (viewer.x - p.node.position.x) * way; // passers wait rather than walk through the wearer
      actor.moving = !(walk && ahead > 0 && ahead < 0.7 && Math.abs(viewer.y - p.node.position.z) < 0.5);
      if (!actor.moving) { animate(p, actor, dt); continue; }
      p.node.position.x += way * 0.9 * dt; actor.phase += 0.9 * dt;
      if (p.node.position.x > 12) p.node.position.x = -9; else if (p.node.position.x < -9) p.node.position.x = 12;
      animate(p, actor, dt);
    }
  }
  // staff work only while there is an order to prepare: the simulation replay uses its own frame, other views the shared orders
  const staffBusy = role => {
    if (data.label === 'Simulation floor') return (data.agents ?? []).some(a => a.state === 'Waiting for food');
    const o = window.CafeShell?.orders ?? {};
    return role === 'till' ? !!(o.ready || o.fresh) : !!o.preparing; // till prints and hands over; kitchen and barista prepare
  };

  let first = true;
  function sync() {
    peopleGroup.visible = data.display?.people !== false;
    let list = nav.targets(layout, data.agents ?? [], g);
    // headset budget: draw at most VR_GUESTS in the walkthrough, seated ones first; the dashboard still counts everyone
    if (walk) list = [...list].sort((p, q) => !!q.seat - !!p.seat).slice(0, VR_GUESTS);
    nav.setTargets(layout, g, actors, list);
    // people already there when the view opens start in place instead of all walking in together
    if (first || matchMedia('(prefers-reduced-motion: reduce)').matches) for (const a of actors.values()) {
      if (a.leaving) { actors.delete(a.key); continue; }
      a.x = a.goal.x; a.y = a.goal.y; a.path = []; a.queued = false;
      if (a.seat) { a.plan = nav.seatMove(layout, a.seat); a.sit = a.settle = 1; nav.place(a); }
    }
    first = first && !(data.agents?.length);
    wake();
  }

  const viewer = new THREE.Vector3(); // plan position of the wearer, set every frame
  function frame(dt) {
    if (walk) {
      if (renderer.xr.isPresenting) { eye.getWorldPosition(viewer); viewer.y = viewer.z; }
      else viewer.set(me.x, me.y, 0);
    }
    // slow devices see fewer frames rather than slow-motion people, except through sit and stand transitions
    const { busy, spent } = nav.advance(layout, g, actors, dt);
    dt = spent;
    for (const [key, a] of actors) {
      let p = people.get(key);
      if (!p) { p = makePerson(colour(a.type), false, key); p.node.name = `guest_${key}`; people.set(key, p); peopleGroup.add(p.node); p.node.rotation.y = a.heading; }
      p.node.position.set(a.x, 0, a.y);
      // in the walkthrough, someone standing where your head is would fill the view: do not draw them while you are there
      p.node.visible = !a.queued && !(walk && Math.hypot(a.x - viewer.x, a.y - viewer.y) < 0.6);
      const turn = Math.atan2(Math.sin(a.heading - p.node.rotation.y), Math.cos(a.heading - p.node.rotation.y));
      p.node.rotation.y += a.sit > 0 ? turn : turn * Math.min(1, dt * 10); // exact while sitting: the feet are planted
      animate(p, a, dt);
      const sip = p.playing === 'seated_drink';
      if (sip && !p.sip) { p.sip = new THREE.Mesh(cupShape, red); peopleGroup.add(p.sip); }
      if (p.sip) {
        p.sip.visible = sip && p.node.visible;
        if (sip) { p.hand ??= p.node.getObjectByName('Bip01_R_Hand') ?? p.node.getObjectByName('Bip02_R_Hand'); p.node.updateMatrixWorld(true); p.sip.position.copy(p.hand.getWorldPosition(hand)); }
      }
      if (nav.carries(a)) p.carry ??= takeaway();
      if (p.carry) {
        p.carry.visible = nav.carries(a) && p.node.visible;
        p.hand ??= p.node.getObjectByName('Bip01_R_Hand') ?? p.node.getObjectByName('Bip02_R_Hand') ?? p.node.getObjectByName('joint_hand_R');
        if (p.hand) { p.node.updateMatrixWorld(true); p.carry.position.copy(p.hand.getWorldPosition(hand)); p.carry.position.y -= 0.07; } // wrist to grip
        else p.carry.position.set(a.x + 0.24, 0.9, a.y); // plain stand-in figure has no hand bone
        p.carry.rotation.y = p.node.rotation.y;
      }
    }
    for (const [key, p] of people) if (!actors.has(key)) { removePerson(p); people.delete(key); }
    const shut = document.documentElement.hasAttribute('data-closed'); // shut cafe: nobody, nothing moving
    peopleGroup.visible = !shut && data.display?.people !== false;
    for (const p of staff) p.node.visible = !shut;
    const busyTables = nav.servedTables(actors.values());
    for (const [id, set] of served) set.visible = !shut && busyTables.has(id);
    if (shut) return false; // nothing moves, inside or out
    outside(dt);
    for (const p of staff) if (p.mixer) { play(p, staffBusy(p.role) ? 'staff_work' : 'idle_standing'); p.mixer.update(dt); }
    return busy;
  }

  // ---- heat and routes ----
  // Routes a guest would take, computed on the same walkable grid the characters use. Simulated, not observed.
  let routeCache = null;
  function routes() {
    if (routeCache) return routeCache;
    const door = nav.door(layout), zone = role => layout.pieces.find(p => p.role === role);
    const wait = nav.waitSeats(layout).map(s => nav.seatMove(layout, s).via);
    const seats = layout.pieces.filter(p => p.kind === 'table').map(t => nav.seatMove(layout, nav.seatAnchors(layout, t)[0]));
    const legs = [[door, zone('order')], [door, wait[1]], [door, zone('pickup')], ...seats.map(m => [door, m.via])].filter(l => l[0] && l[1]);
    routeCache = legs.map(([a, b]) => [a, ...g.route(a, b)]);
    for (const m of seats) routeCache.push([m.via, m.stand]);
    return routeCache;
  }
  const overlays = new THREE.Group(); scene.add(overlays);
  function overlay() {
    overlays.traverse(c => { c.geometry?.dispose(); c.material?.dispose(); }); overlays.clear();
    if (data.display?.heat) for (const h of data.frame?.heat ?? []) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.23, 12), new THREE.MeshBasicMaterial({ color: h.weight > 3 ? '#c43b2b' : h.weight > 1 ? '#dda12d' : '#68a46e', transparent: true, opacity: 0.72 }));
      m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.032, h.y); overlays.add(m);
    }
    if (data.display?.paths) for (const path of routes()) overlays.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.map(p => new THREE.Vector3(p.x, 0.04, p.y))), new THREE.LineBasicMaterial({ color: '#466d62' })));
  }

  // ---- cameras ----
  const ortho = new THREE.OrthographicCamera(-7, 7, 5, -5, 0.1, 60);
  ortho.position.set(W / 2 - 11, 11, D / 2 + 5); // from the bench side, as on the layout drawing: kitchen left, street right
  const eye = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  eye.rotation.order = 'YXZ';
  const rig = new THREE.Group(); rig.add(eye); scene.add(rig);
  let camera = walk ? eye : ortho, orbit = null;
  if (!walk) {
    orbit = new OrbitControls(ortho, renderer.domElement);
    orbit.enableRotate = !props.iso; // Isometric holds the fixed view; 3D can be turned
    orbit.target.set(W / 2, 0.35, D / 2); orbit.maxPolarAngle = Math.PI * 0.48; orbit.minZoom = 0.55; orbit.maxZoom = 3; orbit.update();
    orbit.addEventListener('change', () => draw());
  }

  const spawn = { x: doorX, y: D + 0.7 };
  const me = { x: spawn.x, y: spawn.y, yaw: 0, pitch: -0.08, f: 0, s: 0, look: null };
  const solids = nav.solids(layout);
  // the camera stays out of other people's bodies
  const near = (x, y, from = me) => [...actors.values()].some(a => !a.queued && Math.hypot(a.x - x, a.y - y) < 0.55 &&  Math.hypot(a.x - x, a.y - y) < Math.hypot(a.x - from.x, a.y - from.y));
  function goTo(id) {
    const p = nav.viewpoints(layout).find(v => v.id === id);
    if (!p) return;
    if (xr) return xrGo(p);
    Object.assign(me, { x: p.x, y: p.y, yaw: p.yaw, pitch: -0.1, h: p.seated ? nav.SEATED_EYE : nav.EYE });
    move(0); wake();
  }
  let xrGo = () => {};
  function move(dt) {
    const sp = 1.4 * dt, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
    const dx = (-sin * me.f + cos * me.s) * sp, dy = (-cos * me.f - sin * me.s) * sp;
    if (dx || dy) {
      me.h = nav.EYE; // moving means standing up
      const to = nav.glide(layout, me.x, me.y, dx, dy, solids);
      if (!near(to.x, to.y)) Object.assign(me, to);
    }
    eye.position.set(me.x, me.h ?? nav.EYE, me.y); eye.rotation.set(me.pitch, me.yaw, 0);
  }
  const canvas = renderer.domElement;
  const down = e => { me.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
  const drag = e => {
    if (me.look?.id !== e.pointerId) return;
    me.yaw += (e.clientX - me.look.x) * 0.005; me.pitch = Math.max(-1.1, Math.min(1.1, me.pitch + (e.clientY - me.look.y) * 0.005));
    me.look.x = e.clientX; me.look.y = e.clientY;
  };
  const up = () => { me.look = null; };
  if (walk) { canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', drag); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.style.touchAction = 'none'; }

  // ---- render loop: full rate while walking or moving, 12 fps for idle clips, stopped when not visible ----
  let raf = 0, last = 0, onScreen = true, moving = true, slow = 0, samples = 0;
  const hidden = () => !renderer.xr.isPresenting && (!onScreen || (!walk && document.documentElement.classList.contains('previewing')));
  const draw = () => { if (!walk && !raf && !hidden()) renderer.render(scene, camera); };
  const stop = () => { renderer.setAnimationLoop(null); raf = 0; last = 0; };
  function tick(time) {
    if (hidden()) return stop();
    const calm = !walk && !moving;
    if (calm && last && time - last < 80) return;
    const dt = Math.min(1, last ? (time - last) / 1000 : 0.016); last = time;
    moving = frame(dt);
    if (walk) { if (renderer.xr.isPresenting) xrFrame(dt); else move(Math.min(0.05, dt)); }
    renderer.render(scene, camera);
    // drop resolution once frames stay slow (headsets use foveation instead, in xrFrame)
    if (!calm && !renderer.xr.isPresenting) {
      slow += dt; samples++;
      if (samples === 90) {
        if (slow / samples > 0.04 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); renderer.setPixelRatio(ratio); renderer.setSize(el.clientWidth, el.clientHeight); }
        slow = 0; samples = 0;
      }
    }
    const alive = !document.documentElement.hasAttribute('data-closed') && (people.size || staff.some(p => p.mixer)) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!walk && !moving && !alive) stop();
  }
  const wake = () => { moving = true; if (!raf && !hidden()) { raf = 1; renderer.setAnimationLoop(tick); } };
  const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); else stop(); });
  seen.observe(el);

  const resize = new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h || renderer.xr.isPresenting) return;
    const a = w / h, half = Math.max(3.9, 5.5 / a); // fill the stage, and still fit the whole room on narrow ones
    ortho.left = -half * a; ortho.right = half * a; ortho.top = half; ortho.bottom = -half; ortho.updateProjectionMatrix();
    eye.aspect = a; eye.updateProjectionMatrix(); renderer.setSize(w, h); draw();
  });
  resize.observe(el);
  const lost = e => { e.preventDefault(); props.onFailure?.(); };
  canvas.addEventListener('webglcontextlost', lost);

  // ---- WebXR (Quest-style controllers) ----
  let xr = null, xrFrame = () => {};
  async function enterVR(onEnd) {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFramebufferScaleFactor(0.8); // must be set before the session starts
    let settle = 10; // frames until the headset has reported where the head is
    const spot = { x: doorX, y: D - 1 };
    const resetRig = () => { rig.position.set(spot.x, 0, spot.y); rig.rotation.set(0, 0, 0); settle = 10; };
    eye.position.set(0, 0, 0); eye.rotation.set(0, 0, 0); resetRig();
    const marker = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 24), new THREE.MeshBasicMaterial({ color: '#7fe0a0', side: THREE.DoubleSide }));
    marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
    // black-out when the real head moves into furniture or a wall
    const fade = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, depthTest: false, transparent: true, opacity: 0.5 }));
    fade.renderOrder = 99; fade.visible = false; eye.add(fade);
    const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), head = new THREE.Vector3(), point = new THREE.Vector3();
    let aiming = null, stepped = false, at = 1, seated = false, wanted = null;
    const free = (x, y) => nav.walkable(layout, x, y, solids);
    const look = new THREE.Vector3();
    const crowded = (x, y) => [...actors.values(), ...staff.map(p => p.node.position).map(p => ({ x: p.x, y: p.z }))].some(a => !a.queued && Math.hypot(a.x - x, a.y - y) < 0.7);
    // not renderer.xr.getCamera(): it has no parent, so asking it for a world pose ignores where the rig is
    const heading = () => { eye.getWorldDirection(look); return Math.atan2(-look.x, -look.z); };
    const turnBy = a => { // about the wearer's head, so the room does not swing away
      const off = rig.position.clone().sub(head).setY(0).applyAxisAngle(floor.normal, a);
      rig.position.set(head.x + off.x, rig.position.y, head.z + off.z); rig.rotation.y += a; rig.updateMatrixWorld(true);
    };
    xrGo = p => { wanted = p; };
    const arrive = p => {
      turnBy(p.yaw - heading());
      rig.position.x += p.x - head.x; rig.position.z += p.y - head.z;
      // sitting lowers the world to a seated eye height whatever the wearer's real height is
      rig.position.y = p.seated ? Math.min(0, nav.SEATED_EYE - (head.y - rig.position.y)) : 0;
      seated = !!p.seated; rig.updateMatrixWorld(true);
    };
    const controllers = [0, 1].map(i => {
      const c = renderer.xr.getController(i);
      const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]), new THREE.LineBasicMaterial({ color: '#ffffff' }));
      c.add(beam); rig.add(c);
      const start = () => { aiming = c; };
      const end = () => {
        if (aiming === c && marker.visible) {
          eye.getWorldPosition(head);
          rig.position.x += marker.position.x - head.x; rig.position.z += marker.position.z - head.z;
        }
        aiming = null; marker.visible = false;
      };
      c.addEventListener('selectstart', start); c.addEventListener('selectend', end);
      return { c, beam, start, end };
    });
    let frameTime = 1 / 72;
    xrFrame = dt => {
      frameTime += (dt - frameTime) * 0.05;
      renderer.xr.setFoveation(frameTime > 1 / 60 ? 1 : 0.5);
      eye.getWorldPosition(head);
      if (settle > 0 && --settle === 0) { // the head may be metres from the guardian centre: move the room to fit
        arrive(nav.viewpoints(layout)[1]); at = 1; eye.getWorldPosition(head);
      }
      if (wanted && !settle) { arrive(wanted); wanted = null; eye.getWorldPosition(head); }
      fade.visible = !settle && !seated && !free(head.x, head.z); // dims, never blacks out
      if (aiming) {
        ray.ray.origin.setFromMatrixPosition(aiming.matrixWorld);
        ray.ray.direction.set(0, 0, -1).transformDirection(aiming.matrixWorld);
        marker.visible = !!ray.ray.intersectPlane(floor, point) && free(point.x, point.z) && !crowded(point.x, point.z);
        if (marker.visible) marker.position.set(point.x, 0.02, point.z);
      }
      let walkX = 0, walkY = 0, turn = 0, next = false;
      for (const source of session.inputSources) {
        const pad = source.gamepad; if (!pad) continue;
        const x = pad.axes[2] ?? 0, y = pad.axes[3] ?? 0;
        if (source.handedness === 'right') turn = x; else { walkX = x; walkY = y; }
        if (pad.buttons[3]?.pressed) { resetRig(); seated = false; } // thumbstick click
        if (pad.buttons[4]?.pressed) next = true; // A / X
        if (pad.buttons[5]?.pressed) session.end(); // B / Y
      }
      if (next && !stepped) { const points = nav.viewpoints(layout); at = (at + 1) % points.length; wanted = points[at]; }
      stepped = next;
      if (Math.abs(turn) > 0.25) turnBy(-turn * 1.2 * dt); // smooth turn, about 70 degrees a second
      if (Math.hypot(walkX, walkY) > 0.2) {
        if (seated) { seated = false; rig.position.y = 0; }
        const yaw = heading(), step = nav.GLIDE * Math.min(dt, 0.05); // stick forward is -y
        const dx = (-Math.sin(yaw) * -walkY + Math.cos(yaw) * walkX) * step;
        const dz = (-Math.cos(yaw) * -walkY - Math.sin(yaw) * walkX) * step;
        const to = nav.glide(layout, head.x, head.z, dx, dz, solids);
        if (!near(to.x, to.y, { x: head.x, y: head.z })) { rig.position.x += to.x - head.x; rig.position.z += to.y - head.z; }
      }
    };
    session.addEventListener('end', () => {
      xrGo = () => {};
      xrFrame = () => {}; xr = null; renderer.xr.enabled = false;
      for (const { c, beam, start, end } of controllers) { c.removeEventListener('selectstart', start); c.removeEventListener('selectend', end); c.remove(beam); beam.geometry.dispose(); rig.remove(c); }
      scene.remove(marker); eye.remove(fade); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
      onEnd?.();
    });
    xr = session;
    await renderer.xr.setSession(session);
    return session;
  }

  function apply() {
    labels.visible = data.display?.labels !== false && !walk && !!data.display?.labels;
    shell.roof ??= (() => { const m = box(scene, W, 0.09, D, '#d7b99b', W / 2, layout.height, D / 2); return m; })();
    shell.roof.visible = !walk && !!data.display?.roof;
    ortho.zoom = data.zoom ?? 1; ortho.updateProjectionMatrix();
    showShell(); overlay(); sync();
  }
  apply();
  const median = list => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];

  const api = {
    update(next) { data = next; apply(); },
    move(f, s) { me.f = f; me.s = s; },
    reset() { Object.assign(me, { x: spawn.x, y: spawn.y, yaw: 0, pitch: -0.08, h: nav.EYE }); },
    goTo, points: () => nav.viewpoints(layout),
    where: () => ({ x: +me.x.toFixed(2), y: +me.y.toFixed(2), h: me.h ?? nav.EYE }),
    enterVR,
    wake,
    profile,
    // render cost with the GPU forced to finish; valid even when the browser throttles animation
    bench(n = 60) {
      const gl = renderer.getContext(), times = [];
      for (let i = 0; i < n; i++) { const t = performance.now(); renderer.render(scene, camera); gl.finish(); times.push(performance.now() - t); }
      return +median(times).toFixed(2);
    },
    stats: () => ({ profile, loadMs, pixelRatio: ratio, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, jsHeapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }),
    // inspection viewpoints for visual checks: eye level in the walkthrough, straight down in the dashboard view
    look(x, y, yaw, pitch = -0.2, zoom = 3) {
      if (walk) { Object.assign(me, { x, y, yaw, pitch }); move(0); }
      else { orbit.target.set(x, 0.5, y); ortho.position.set(x, 12, y + 0.01); ortho.zoom = zoom; ortho.updateProjectionMatrix(); orbit.update(); }
      renderer.render(scene, camera);
    },
    // plan point -> screen pixel, so checks can draw the canonical plan over the render
    project(x, y, h = 0) {
      const v = new THREE.Vector3(x, h, y).project(camera), r = canvas.getBoundingClientRect();
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    },
    // lets a test step the world without waiting for animation frames
    advance(seconds, step = 0.05) { for (let t = 0; t < seconds - 1e-6; t += step) frame(step); renderer.render(scene, camera); },
    routes: () => routes(),
    clips: () => ({
      available: Object.fromEntries(Object.entries(character).map(([k, g]) => [k, g.animations.map(a => a.name)])),
      guests: [...people].map(([key, p]) => ({ key, playing: p.playing, time: p.clips?.[p.playing]?.time, history: p.history })),
      staff: staff.map(p => ({ role: p.role, playing: p.playing, time: p.clips?.[p.playing]?.time, history: p.history })),
    }),
    street: () => passers.map(x => +x.p.node.position.x.toFixed(2)),
    visible: () => ({ guests: peopleGroup.visible ? people.size : 0, staff: staff.filter(p => p.node.visible).length }),
    debug: () => ({ actors: [...actors.values()].map(a => ({ settle: a.settle, heading: a.heading, queued: a.queued, active: a.active, left: a.path?.length, goal: a.goal, seat: a.seat?.id, key: a.key, x: a.x, y: a.y, sit: a.sit, moving: a.moving })), me: { x: me.x, y: me.y }, info: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } }),
    dispose() {
      dead = true; xr?.end(); stop(); resize.disconnect(); seen.disconnect(); orbit?.dispose();
      canvas.removeEventListener('webglcontextlost', lost); dispose(scene); loaded.forEach(release); tints.forEach(m => m.dispose());
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); status.remove();
    },
  };
  el.cafe = api;
  return api;
}
