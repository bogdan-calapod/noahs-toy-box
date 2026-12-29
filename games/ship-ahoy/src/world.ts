import * as THREE from 'three';
import { add, box, cyl, model, Model } from './ships';

export type Island = { x: number; z: number; r: number };
export type Port = Island & { dock: THREE.Vector3; pier: THREE.Vector3; heading: number; color: number; group: THREE.Group };

export function rng(seed: number) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function blob(to: THREE.Object3D, r: number, h: number, color: number, y: number, rand: () => number) {
  const g = new THREE.CylinderGeometry(r * .9, r, h, 18), p = g.attributes.position;
  const bumps = Array.from({ length: 18 }, () => .86 + rand() * .2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = bumps[(Math.round(Math.atan2(z, x) / (Math.PI * 2) * 18) + 18) % 18];
    if (x || z) p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.computeVertexNormals(); add(to, g, color, 0, y, 0);
}

export const PALMS = ['pirate/palm-bend', 'pirate/palm-detailed-straight', 'pirate/palm-detailed-bend'] as const;
export const ROCKS = ['pirate/rocks-a', 'pirate/rocks-b', 'pirate/rocks-sand-a', 'pirate/rocks-sand-b'] as const;
export const pick = <T>(list: readonly T[], rand: () => number) => list[Math.floor(rand() * list.length)];
export function put(to: THREE.Object3D, name: Model, scale: number, x: number, y: number, z: number, turn = 0) {
  const m = model(name, scale); m.position.set(x, y, z); m.rotation.y = turn; to.add(m); return m;
}

export function makeIsland(spec: Island, rand: () => number) {
  const g = new THREE.Group(); g.position.set(spec.x, 0, spec.z);
  blob(g, spec.r, .9, 0xf2d58a, .2, rand); blob(g, spec.r * .72, .8, 0x6fbf4a, .8, rand);
  const r = spec.r * .55, spot = (k = 1) => { const a = rand() * 7, d = Math.sqrt(rand()) * r * k; return [Math.cos(a) * d, Math.sin(a) * d]; };
  for (let i = 0; i < spec.r / 3; i++) { const [x, z] = spot(); put(g, pick(PALMS, rand), .9 + rand() * .5, x, 1.1, z, rand() * 7); }
  for (let i = 0; i < 3; i++) { const [x, z] = spot(1.2); put(g, rand() < .5 ? 'pirate/grass-plant' : 'pirate/patch-grass-foliage', .8, x, 1.15, z, rand() * 7); }
  const [x, z] = spot(.5), what = rand();
  if (what < .35) put(g, pick(ROCKS, rand), spec.r / 8, x, 1, z, rand() * 7);
  else if (what < .5) put(g, 'pirate/structure-roof', 1.2, x, 1.1, z, rand() * 7);
  else if (what < .62) put(g, 'pirate/chest', 1.8, x, 1.2, z, rand() * 7);
  else if (what < .72) put(g, 'pirate/flag-pirate-high', 1.3, x, 1.1, z, rand() * 7);
  else if (what < .85) put(g, 'pirate/tower-complete-small', .9, x, 1.1, z, rand() * 7);
  const a = rand() * 7;
  if (rand() < .4) put(g, pick(ROCKS, rand), .7, Math.cos(a) * spec.r, 0, Math.sin(a) * spec.r, rand() * 7);
  else if (rand() < .2) put(g, 'pirate/ship-wreck', .6, Math.cos(a) * spec.r, -.4, Math.sin(a) * spec.r, rand() * 7).rotation.z = .2;
  return g;
}

/** An island with a wooden pier, a lighthouse and houses, facing `heading`. */
export function makePort(x: number, z: number, heading: number, color: number, rand: () => number): Port {
  const r = 18, g = new THREE.Group(); g.position.set(x, 0, z);
  blob(g, r, 1.1, 0xf2d58a, .2, rand); blob(g, r * .75, .8, 0x6fbf4a, .9, rand);
  const local = new THREE.Group(); local.rotation.y = -heading; g.add(local); // +x = towards the sea
  for (let i = 0; i < 5; i++) put(local, 'pirate/structure-platform-dock', 1.5, r - 1.2 + i * 3.6, -.8, 0);
  // the striped lighthouse tells the two ports apart
  for (let i = 0; i < 7; i++) { const y = 1.8 + i * 1.3; cyl(local, 1.7 - i * .11, 1.3, i % 2 ? 0xffffff : color, 5, y, -9, 1.59 - i * .11, 14); }
  cyl(local, 1, 1.1, 0xfff27a, 5, 11, -9); add(local, new THREE.ConeGeometry(1.4, 1.2, 14), color, 5, 12.1, -9);
  for (const [hx, hz] of [[9, 7], [3, 9], [-4, 4]]) {
    box(local, 3, 2.2, 3, 0xfff1d6, hx, 2.3, hz); add(local, new THREE.ConeGeometry(2.6, 1.6, 4), color, hx, 4.2, hz).rotation.y = Math.PI / 4;
  }
  put(local, 'pirate/tower-complete-small', 1.2, -4, 1.3, -5);
  put(local, 'pirate/structure-roof', 1.3, 11, 1.2, -6);
  for (const [bx, bz] of [[14, 3], [14.8, 4.4], [13.4, 4.8]]) put(local, 'pirate/barrel', 1.2, bx, .8, bz);
  put(local, 'pirate/crate', 1.6, 14, .8, -3, .4); put(local, 'pirate/crate-bottles', 1.6, 12.6, 1.2, -3.6);
  put(local, 'pirate/cannon', 1.6, 12, 1.2, 4, Math.PI / 2);
  for (const [px, pz] of [[-10, -9], [-11, 6], [-2, 13], [-9, 0], [6, -13]]) put(local, pick(PALMS, rand), 1.2, px, 1.2, pz, rand() * 7);
  const dir = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading)), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const at = (d: number, s: number) => new THREE.Vector3(x, 0, z).addScaledVector(dir, d).addScaledVector(side, s);
  const dock = at(r + 8, 4.4);
  return { x, z, r, heading, color, group: g, dock, pier: at(r + 8, 0).setY(1.3) };
}

/** A ring of buoys marks where to stop. */
export function buoys(port: Port) {
  const g = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, x = port.dock.x + Math.cos(a) * 8, z = port.dock.z + Math.sin(a) * 8;
    if (Math.hypot(x - port.x, z - port.z) < port.r + 9) continue;
    g.add(model(i % 3 ? 'buoy' : 'buoy-flag', 1.2).translateX(x).translateZ(z));
  }
  return g;
}

export function seaTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!, rand = rng(7);
  x.fillStyle = '#2b93d1'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.lineCap = 'round';
  for (let i = 0; i < 18; i++) { const px = 20 + rand() * 210, py = 12 + rand() * 232; x.beginPath(); x.moveTo(px - 11, py); x.quadraticCurveTo(px, py - 7, px + 11, py); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
