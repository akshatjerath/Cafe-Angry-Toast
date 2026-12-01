// Headset turn, jump spot and trigger teleport, run on the code in scene.js with a faked headset pose.  node tests/xr.mjs [scene.js]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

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
process.exit(failed ? 1 : 0);
