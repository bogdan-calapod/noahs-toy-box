import * as THREE from 'three';
import { box, mat } from './ships';

/** The toy racer from Vroom Choo (same shape, scaled down), and a trailer sized for the boat it carries. */
const S = .085; // Vroom Choo's car is 66 units long
export const HITCH = 33 * S + .35; // from the car's middle back to the trailer's hitch

function body(profile: [number, number][], width: number, color: number, to: THREE.Object3D, bevel = 2.5) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y))), { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  g.translate(0, 0, -(width - bevel * 2) / 2); const m = new THREE.Mesh(g, mat(color)); to.add(m); return m;
}
const tyre = (to: THREE.Object3D, r: number, x: number, y: number, z: number, wd: number) => {
  const w = new THREE.Group(); w.position.set(x, y, z); to.add(w);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, wd, 14).rotateX(Math.PI / 2), mat(0x1d1f23)); w.add(t);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, wd * 1.2, 10).rotateX(Math.PI / 2), mat(0xc9ced6)); w.add(h);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, r * .18, wd * 1.25), mat(0xc9ced6)); w.add(sp);
  return w;
};

export function buildCar() {
  const g = new THREE.Group(), car = new THREE.Group(), wheels: THREE.Object3D[] = []; car.scale.setScalar(S); g.add(car);
  body([[-32, 6], [32, 6], [34, 11], [22, 15], [6, 16], [-30, 17], [-33, 12]], 30, 0xd8322f, car, 3);
  body([[-16, 15], [10, 15], [0, 25], [-10, 25]], 24, 0x16324a, car);
  box(car, 12, 1.6, 22, 0xd8322f, -5, 25.2, 0); box(car, 56, 1, 7, 0xffffff, 0, 17.4, 0);
  for (const z of [-9, 9]) { box(car, 2, 3, 5, 0xfff7c2, 33, 11, z * 1.1); box(car, 2, 3, 5, 0xff2a1f, -33, 13, z * 1.1); }
  for (const x of [-20, 21]) for (const z of [-16, 16]) wheels.push(tyre(car, 8, x, 8, z, 3.5));
  return { group: g, wheels, r: 8 * S };
}

export function buildTrailer(boatLen: number, boatBeam: number) {
  const g = new THREE.Group(), wheels: THREE.Object3D[] = []; // the origin is the hitch; the trailer reaches back along -x
  const L = boatLen + .8, W = Math.max(2.4, boatBeam * .8), tongue = 2.4, fy = .85, grey = 0x666b74;
  box(g, tongue, .18, .18, grey, -tongue / 2, fy, 0);
  for (const z of [-W / 2, W / 2]) box(g, L, .2, .2, grey, -(tongue + L / 2), fy, z);
  for (let i = 0; i <= 3; i++) box(g, .2, .2, W, grey, -(tongue + L * i / 3), fy, 0);
  for (const z of [-W * .3, W * .3]) box(g, L * .9, .14, .4, 0x8a5a2b, -(tongue + L / 2), fy + .17, z); // the boat rests on these
  const ax = tongue + L * .65;
  for (const z of [-(W / 2 + .2), W / 2 + .2]) wheels.push(tyre(g, .55, -ax, .55, z, .4));
  box(g, .3, .3, .3, 0xd8322f, -.1, fy + .1, 0);
  return { group: g, wheels, La: ax, boatX: -(tongue + L / 2), top: fy + .24, r: .55 };
}
