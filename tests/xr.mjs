// Headset turn, jump spot and trigger teleport, run on the code in scene.js with a faked headset pose.  node tests/xr.mjs [scene.js]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import * as nav from '../src/scene/nav.js';
import { buildStreet } from '../src/scene/street.js';
import { readPlan } from '../scripts/extract-layout.mjs';

// the street paints its signs on a canvas, which Node does not have
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };
const layout = readPlan();

const src = readFileSync(process.argv[2] ?? new URL('../src/scene/scene.js', import.meta.url), 'utf8').replace(/\r/g, '');
const cut = (from, to) => { const a = src.indexOf(from); assert.ok(a >= 0, from); return src.slice(a, src.indexOf(to, a) + to.length); };
const code = [cut('const heading =', '};') /* one line */, cut('const turnBy =', '\n    };'), cut('const arrive =', '\n    };'), cut('const end = () =>', '\n      };')].join('\n');

// same hierarchy and matrix handling as three's WebXRManager: the XR camera has no parent, the app camera sits on the rig
const rig = new THREE.Group(), eye = new THREE.PerspectiveCamera(), xrCam = new THREE.PerspectiveCamera();
rig.add(eye);
const local = new THREE.Vector3(0.4, 1.6, -0.3); // wearer stands off the guardian centre
const render = () => {
  for (const c of [eye, xrCam]) c.position.copy(local);
  rig.updateMatrixWorld(true); xrCam.updateMatrix();
  xrCam.matrixWorld.multiplyMatrices(rig.matrixWorld, xrCam.matrix);
};
const realHead = () => local.clone().applyMatrix4(rig.matrixWorld);
const head = new THREE.Vector3(), marker = { visible: true, position: new THREE.Vector3() };
const world = { rig, eye, head, marker, look: new THREE.Vector3(), floor: new THREE.Plane(new THREE.Vector3(0, 1, 0)), nav: { SEATED_EYE: 1.15 },
  renderer: { xr: { getCamera: () => xrCam } } };
const { turnBy, arrive, end } = new Function(...Object.keys(world), `let aiming = 1, seated = false; const c = 1;\n${code}\nreturn { turnBy, arrive, end };`)(...Object.values(world));

let failed = 0;
const check = (name, at, want) => {
  rig.updateMatrixWorld(true);
  const off = Math.hypot(at.x - want.x, at.z - want.z);
  if (off > 0.01) failed++;
  console.log(off > 0.01 ? 'FAIL' : 'PASS', name, `off by ${off.toFixed(2)} m`);
};
const frameStart = () => { render(); world.renderer.xr.getCamera(); eye.getWorldPosition(head); if (src.includes('xr.getCamera().getWorldPosition(head)')) xrCam.getWorldPosition(head); };

rig.position.set(2.2, 0, 7); frameStart();
let before = realHead(); turnBy(Math.PI / 2); rig.updateMatrixWorld(true);
check('stick turn spins you in place', realHead(), before);

frameStart(); arrive({ x: 1.95, y: 3, yaw: 0 }); rig.updateMatrixWorld(true);
check('A button lands on the jump spot', realHead(), { x: 1.95, z: 3 });

frameStart(); marker.visible = true; marker.position.set(2, 0.02, 5); end(); rig.updateMatrixWorld(true);
check('trigger teleport lands on the green ring', realHead(), marker.position);

// ---- trigger teleport ring: not on a person ----
const line = start => src.split('\n').find(l => l.trim().startsWith(start)) ?? '';
const aimCode = cut('if (aiming) {', '\n      }');
const showsRing = (target, actors) => {
  const spot = { visible: false, position: new THREE.Vector3() };
  const hand = new THREE.Object3D(); hand.position.set(target.x, 1.5, target.y); hand.rotation.x = -Math.PI / 2; hand.updateMatrixWorld(true); // pointing straight down
  const env = { nav, THREE, layout, street: buildStreet(layout.width, layout.depth), staff: [], actors: new Map(actors.map((a, i) => [i, a])),
    marker: spot, aiming: hand, ray: new THREE.Raycaster(), floor: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), point: new THREE.Vector3() };
  new Function(...Object.keys(env), [line('const solids ='), line('const free ='), line('const crowded ='), aimCode].join('\n'))(...Object.values(env));
  return spot.visible;
};
const expect = (name, got, want) => { if (got !== want) failed++; console.log(got === want ? 'PASS' : 'FAIL', name); };
const clear = { x: 1.7, y: 6.0 };
expect('ring shows on empty floor', showsRing(clear, []), true);
expect('no ring on a person', showsRing(clear, [{ x: 1.8, y: 6.1 }]), false);
process.exit(failed ? 1 : 0);
