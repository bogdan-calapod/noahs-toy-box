import * as THREE from 'three';

const mats = new Map<number, THREE.MeshLambertMaterial>();
export const mat = (c: number) => mats.get(c) ?? mats.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c)!;
export function add(to: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); to.add(m); return m;
}
const box = (to: THREE.Object3D, w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0) => add(to, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const ball = (to: THREE.Object3D, r: number, c: number, x = 0, y = 0, z = 0) => add(to, new THREE.SphereGeometry(r, 12, 9), c, x, y, z);

/** The six drivers. Original little animals: a head, two ears, a snout and eyes. */
export const DRIVERS = [
  { name: 'Dog', icon: '🐶', fur: 0xb9783d, ear: 0x6b3f1c, snout: 0xf0d2a8, floppy: true },
  { name: 'Cat', icon: '🐱', fur: 0xf2a33a, ear: 0xf2a33a, snout: 0xffffff, floppy: false },
  { name: 'Frog', icon: '🐸', fur: 0x5ec04a, ear: 0x5ec04a, snout: 0xcdf2a0, floppy: false, bulge: true },
  { name: 'Monkey', icon: '🐵', fur: 0x8a5a2b, ear: 0xe8b98a, snout: 0xe8b98a, floppy: false, round: true },
  { name: 'Panda', icon: '🐼', fur: 0xffffff, ear: 0x1d1d22, snout: 0xffffff, floppy: false, round: true, patches: true },
  { name: 'Fox', icon: '🦊', fur: 0xe8662a, ear: 0xe8662a, snout: 0xffffff, floppy: false },
];
/** Body colours that go with the six drivers (any buggy can carry any driver, but they start paired). */
export const PAINT = [0xd8322f, 0x2f7fd8, 0xf2c200, 0x2fb85a, 0x9a47d8, 0xff8a1f];

function head(d: typeof DRIVERS[number]) {
  const g = new THREE.Group();
  ball(g, .5, d.fur).scale.set(1, .92, 1);
  ball(g, .24, d.snout, .38, -.12, 0).scale.set(1, .8, 1.1); ball(g, .08, 0x222222, .6, -.06, 0);
  for (const z of [-.22, .22]) { ball(g, .1, 0xffffff, .38, .12, z); ball(g, .055, 0x111111, .46, .12, z); }
  for (const z of [-.34, .34]) {
    const e = d.floppy ? box(g, .16, .42, .2, d.ear, 0, -.05, z * 1.25) : d.round ? ball(g, .17, d.ear, 0, .42, z) : add(g, new THREE.ConeGeometry(.17, .38, 4), d.ear, 0, .5, z);
    if (d.floppy) e.rotation.x = z > 0 ? -.4 : .4;
  }
  if ((d as { patches?: boolean }).patches) for (const z of [-.2, .2]) ball(g, .1, 0x1d1d22, .36, .12, z).scale.set(.6, 1, 1.4);
  if ((d as { bulge?: boolean }).bulge) for (const z of [-.2, .2]) { ball(g, .15, d.fur, .1, .5, z); ball(g, .07, 0x111111, .2, .54, z); }
  return g;
}

/** A beach buggy, nose along +x. Returns the group plus the wheels so the game can spin and steer them. */
export function buildBuggy(paint: number, driver: number) {
  const g = new THREE.Group(), wheels: THREE.Object3D[] = [], front: THREE.Object3D[] = [];
  box(g, 3.6, .55, 1.9, paint, 0, .85, 0); box(g, 1.2, .3, 1.7, paint, 1.9, .8, 0).rotation.z = -.25; // chassis, sloping nose
  box(g, .9, .55, 1.3, 0x6b7079, -1.4, 1.25, 0); // engine at the back
  for (const z of [-.5, .5]) cylinderBar(g, z, 0xd8d8d8); // roll bar
  box(g, .5, .35, 1.4, 0xffffff, .6, 1.35, 0); // seat back
  const d = DRIVERS[driver % DRIVERS.length], h = head(d); h.position.set(.2, 2.05, 0); g.add(h); // driver
  box(g, .55, .5, .7, d.fur, .15, 1.5, 0);
  for (const sx of [1.4, -1.35]) for (const sz of [-1.12, 1.12]) {
    const w = new THREE.Group();
    const hold = new THREE.Group(); hold.position.set(sx, .78, sz); g.add(hold); // hold turns for steering, w spins inside it
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.78, .78, .55, 14).rotateX(Math.PI / 2), mat(0x222428)); w.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .6, 8).rotateX(Math.PI / 2), mat(0xf5f5f5)); w.add(hub);
    box(w, 1.1, .12, .62, 0xf5f5f5); w.position.set(0, 0, 0); hold.add(w);
    wheels.push(w); if (sx > 0) front.push(hold);
  }
  return { group: g, wheels, front };
}
function cylinderBar(g: THREE.Group, z: number, c: number) {
  const bar = add(g, new THREE.CylinderGeometry(.07, .07, 1.5, 6), c, -.1, 1.7, z); bar.rotation.z = .12; // upright
  const top = add(g, new THREE.CylinderGeometry(.07, .07, 1.9, 6).rotateZ(Math.PI / 2), c, -.2, 2.45, 0); void top; // cross bar, one per call is fine
}
