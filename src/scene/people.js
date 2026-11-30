// Placeholder jointed mannequin (1.70 m, faces +Z) used until character GLBs are marked ready.
import * as THREE from 'three';

const THIGH = 0.43, SHIN = 0.43, ANKLE = 0.07, STRIDE = 1.2; // STRIDE = metres per walk cycle
const SKIN = '#a97150', HAIR = '#2b1d18', PANTS = '#35405a', SHOE = '#221d1b';

const mats = new Map();
const mat = c => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })).get(c);
const geos = {
  thigh: new THREE.CapsuleGeometry(0.065, THIGH - 0.09, 3, 8), shin: new THREE.CapsuleGeometry(0.048, SHIN - 0.07, 3, 8),
  foot: new THREE.BoxGeometry(0.09, 0.07, 0.22), pelvis: new THREE.CylinderGeometry(0.13, 0.12, 0.16, 12),
  torso: new THREE.CylinderGeometry(0.155, 0.12, 0.42, 12), neck: new THREE.CylinderGeometry(0.045, 0.05, 0.09, 8),
  head: new THREE.SphereGeometry(0.105, 18, 14), hair: new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  upper: new THREE.CapsuleGeometry(0.036, 0.22, 3, 8), fore: new THREE.CapsuleGeometry(0.03, 0.2, 3, 8),
  hand: new THREE.SphereGeometry(0.036, 8, 6), apron: new THREE.BoxGeometry(0.22, 0.5, 0.02),
};

function part(geo, color, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geos[geo], mat(color));
  m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}
const joint = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

export function mannequin(shirt, apron) {
  const root = new THREE.Group(), hips = joint(root, 0, 0.9);
  part('pelvis', PANTS, hips, 0, 0.03).scale.z = 0.72;
  part('torso', shirt, hips, 0, 0.31).scale.z = 0.68;
  part('neck', SKIN, hips, 0, 0.55);
  part('head', SKIN, hips, 0, 0.67).scale.set(0.92, 1.1, 0.98);
  part('hair', HAIR, hips, 0, 0.69, -0.008).rotation.x = -0.35;
  if (apron) part('apron', apron, hips, 0, 0.12, 0.115);
  const legs = [-0.08, 0.08].map(x => {
    const hip = joint(hips, x, 0);
    part('thigh', PANTS, hip, 0, -THIGH / 2);
    const knee = joint(hip, 0, -THIGH);
    part('shin', PANTS, knee, 0, -SHIN / 2);
    const ankle = joint(knee, 0, -SHIN);
    part('foot', SHOE, ankle, 0, -ANKLE + 0.035, 0.05);
    return { hip, knee, ankle };
  });
  const arms = [-1, 1].map(s => {
    const shoulder = joint(hips, s * 0.172, 0.48);
    part('upper', shirt, shoulder, 0, -0.14);
    const elbow = joint(shoulder, 0, -0.28);
    part('fore', SKIN, elbow, 0, -0.13);
    part('hand', SKIN, elbow, 0, -0.27);
    return { shoulder, elbow };
  });
  root.userData = { hips, legs, arms };
  return root;
}

// Two-bone solve so the foot lands exactly at (forward z, ankle height y).
function leg(l, hipY, z, y) {
  const drop = hipY - y, d = Math.min(Math.hypot(z, drop), THIGH + SHIN - 1e-4);
  const bend = Math.acos(d / (THIGH + SHIN)), aim = Math.atan2(z, drop);
  l.hip.rotation.x = -(aim + bend); l.knee.rotation.x = 2 * bend; l.ankle.rotation.x = aim - bend;
}

// phase = metres actually walked, so the planted foot moves back exactly as fast as the body moves forward.
export function pose(root, { moving, phase, sit }) {
  const { hips, legs, arms } = root.userData;
  const stand = moving ? 0.87 : 0.928, hipY = stand + (0.53 - stand) * sit;
  hips.position.y = hipY;
  legs.forEach((l, i) => {
    const u = (phase / STRIDE + i * 0.5) % 1;
    let z = 0, y = ANKLE;
    if (moving) {
      if (u < 0.5) z = STRIDE / 4 - u * STRIDE; // stance
      else { const k = (u - 0.5) * 2; z = -STRIDE / 4 + (k * STRIDE) / 2; y += Math.sin(k * Math.PI) * 0.09; }
    }
    leg(l, hipY, z + 0.43 * sit, y); // seated: feet forward of the hips (the hips move back, the feet stay)
  });
  arms.forEach((a, i) => {
    const swing = moving ? Math.sin((phase / STRIDE) * Math.PI * 2 + (i ? Math.PI : 0)) * 0.35 : 0;
    a.shoulder.rotation.x = swing * (1 - sit) - 0.35 * sit;
    a.elbow.rotation.x = -0.15 * (1 - sit) - 1.35 * sit; // seated hands rest just above the 0.74 m table
  });
}
