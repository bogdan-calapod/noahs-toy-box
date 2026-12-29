import * as THREE from 'three';
import { add, box, mat } from './ships';
import { PALMS, ROCKS, pick, put } from './world';

/** The home island: a loop road, a long straight road to a boat ramp, trees and a few buildings. The car can't leave the road. */
export type Home = {
  x: number; z: number; r: number; group: THREE.Group; phi: number; ramp: { x: number; z: number };
  clamp(p: { x: number; z: number }): void; atRamp(x: number, z: number): boolean;
  start(): { x: number; z: number; a: number }; launch(boatLen: number): { x: number; z: number; a: number };
};
export const GROUND = 1.55; // height of the road

/** `phi` is the direction the ramp points, towards the sea. */
export function makeHome(x: number, z: number, phi: number, rand: () => number): Home {
  const R = 80, grass = R * .88, road = R * .5, w = 5.5, c = Math.cos(phi), s = Math.sin(phi);
  const g = new THREE.Group(); g.position.set(x, 0, z);
  add(g, new THREE.CylinderGeometry(R, R * 1.04, 1.2, 40), 0xf2d58a, 0, .3, 0); // sand, top .9
  add(g, new THREE.CylinderGeometry(grass * .97, grass, 1.2, 40), 0x6fbf4a, 0, .9, 0); // grass, top 1.5
  const ring = (a: number, b: number, color: number, y: number) => add(g, new THREE.RingGeometry(a, b, 72).rotateX(-Math.PI / 2), color, 0, y, 0);
  ring(road - w, road + w, 0x4a4d55, GROUND); ring(road - w, road - w + .3, 0xffffff, GROUND + .02); ring(road + w - .3, road + w, 0xffffff, GROUND + .02);
  const local = new THREE.Group(); local.rotation.y = -phi; g.add(local); // +x = towards the sea
  const u0 = road - w, u1 = grass - 2;
  const strip = (a: number, b: number, v: number, wd: number, color: number, y: number) => add(local, new THREE.PlaneGeometry(b - a, wd).rotateX(-Math.PI / 2), color, (a + b) / 2, y, v);
  strip(u0, u1, 0, w * 2, 0x4a4d55, GROUND + .005); strip(u0, u1, -w + .15, .3, 0xffffff, GROUND + .02); strip(u0, u1, w - .15, .3, 0xffffff, GROUND + .02);
  for (let u = u0 + 3; u < u1 - 3; u += 8) strip(u, u + 3.5, 0, .35, 0xffd23f, GROUND + .02); // dashed middle line
  // the ramp runs on down into the water
  const drop = 2.6, len = 24, slab = box(local, Math.hypot(len, drop), .3, w * 2, 0x9aa0a8, u1 + len / 2 - 2, GROUND - drop / 2 - .15, 0);
  slab.rotation.z = -Math.atan(drop / len);
  for (const v of [-w - .6, w + .6]) box(local, .8, 2.2, .8, 0xffc400, u1 - 1, GROUND + 1, v);
  // trees and buildings stay off the roads and the ramp
  const free = (px: number, pz: number, pad: number) => {
    const d = Math.hypot(px, pz), u = px * c + pz * s, v = -px * s + pz * c;
    return Math.abs(d - road) > w + pad && !(u > u0 - pad && Math.abs(v) < w + pad + 4);
  };
  for (let n = 0, done = 0; n < 200 && done < 34; n++) {
    const a = rand() * 7, d = Math.sqrt(rand()) * grass * .93, px = Math.cos(a) * d, pz = Math.sin(a) * d;
    if (!free(px, pz, 3)) continue;
    put(g, pick(PALMS, rand), 1.1 + rand() * .6, px, 1.45, pz, rand() * 7); done++;
  }
  for (let n = 0, done = 0; n < 100 && done < 4; n++) { // a few houses inside the loop
    const a = rand() * 7, d = rand() * (road - w - 10), px = Math.cos(a) * d, pz = Math.sin(a) * d;
    if (done === 0) { put(g, 'pirate/tower-complete-small', 1.6, px, 1.45, pz, rand() * 7); done++; continue; }
    put(g, 'pirate/structure-roof', 2.2, px, 1.45, pz, rand() * 7); done++;
  }
  for (let n = 0; n < 14; n++) { // rocks along the shore
    const a = rand() * Math.PI * 2, u = Math.cos(a - phi), v = Math.sin(a - phi) * R;
    if (u > 0 && Math.abs(v) < w + 8) continue;
    put(g, pick(ROCKS, rand), 1.6 + rand(), Math.cos(a) * R * .97, .4, Math.sin(a) * R * .97, rand() * 7);
  }
  const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return {
    x, z, r: R, group: g, phi, ramp: { x: x + c * (grass - 6), z: z + s * (grass - 6) },
    clamp(p) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), u = dx * c + dz * s, v = -dx * s + dz * c;
      if (Math.abs(d - road) <= w || (u >= u0 && u <= u1 && Math.abs(v) <= w)) return; // on the road
      const k = d > 0 ? (d > road ? road + w : road - w) / d : 0, bx = d > 0 ? dx * k : road - w, bz = d > 0 ? dz * k : 0; // nearest point on the loop
      const cu = clampN(u, u0, u1), cv = clampN(v, -w, w), rx = cu * c - cv * s, rz = cu * s + cv * c; // nearest point on the straight road
      const [nx, nz] = Math.hypot(bx - dx, bz - dz) < Math.hypot(rx - dx, rz - dz) ? [bx, bz] : [rx, rz];
      p.x = x + nx; p.z = z + nz;
    },
    atRamp(px, pz) { const dx = px - x, dz = pz - z, u = dx * c + dz * s, v = -dx * s + dz * c; return u > grass - 14 && Math.abs(v) < w + 1; },
    start() { const a = phi + Math.PI; return { x: x + Math.cos(a) * road, z: z + Math.sin(a) * road, a: a + Math.PI / 2 }; },
    launch(boatLen) { const u = R + 12 + boatLen * .5; return { x: x + c * u, z: z + s * u, a: phi }; },
  };
}
