import * as THREE from 'three';

/** Everyday street cars, built in code from a side profile: body, glass cabin, roof, wheels, lights. No brands. */
export type CarSpec = {
  name: string; color: number; L: number; W: number; H: number; belt: number; clear: number;
  hood: number; trunk: number; rakeF: number; rakeR: number; extra?: 'taxi' | 'stripes' | 'bed' | 'rails';
};
export const CARS: CarSpec[] = [
  { name: 'Hatchback', color: 0xf5c518, L: 3.9, W: 1.8, H: 1.5, belt: .95, clear: .3, hood: 1.0, trunk: .12, rakeF: .75, rakeR: .35 },
  { name: 'Sedan', color: 0x2aa5a8, L: 4.6, W: 1.85, H: 1.45, belt: .9, clear: .3, hood: 1.25, trunk: .85, rakeF: .7, rakeR: .55 },
  { name: 'Sports', color: 0x7ed957, L: 4.4, W: 1.9, H: 1.22, belt: .78, clear: .22, hood: 1.5, trunk: .7, rakeF: .95, rakeR: .9, extra: 'stripes' },
  { name: 'SUV', color: 0x2c4f9e, L: 4.6, W: 1.95, H: 1.8, belt: 1.15, clear: .45, hood: 1.1, trunk: .12, rakeF: .55, rakeR: .15, extra: 'rails' },
  { name: 'Estate', color: 0xd8332b, L: 4.8, W: 1.85, H: 1.5, belt: .92, clear: .3, hood: 1.2, trunk: .1, rakeF: .7, rakeR: .2 },
  { name: 'Pickup', color: 0xf08a24, L: 5.0, W: 1.95, H: 1.75, belt: 1.05, clear: .45, hood: 1.2, trunk: 1.75, rakeF: .45, rakeR: .08, extra: 'bed' },
  { name: 'Van', color: 0xeeeeee, L: 4.9, W: 1.95, H: 2.0, belt: 1.05, clear: .35, hood: .55, trunk: .05, rakeF: .7, rakeR: .06 },
  { name: 'Taxi', color: 0xffd21f, L: 4.6, W: 1.85, H: 1.45, belt: .9, clear: .3, hood: 1.25, trunk: .85, rakeF: .7, rakeR: .55, extra: 'taxi' },
  { name: 'City car', color: 0x8fe3c8, L: 3.2, W: 1.65, H: 1.55, belt: .95, clear: .28, hood: .55, trunk: .08, rakeF: .6, rakeR: .2 },
];

const mats = new Map<number, THREE.MeshLambertMaterial>();
export const mat = (c: number) => { let m = mats.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c }); mats.set(c, m); } return m; };

/** Extrude a side profile (x along the car, y up) across the car's width, centred. */
function side(pts: [number, number][], width: number, bevel: number) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(width - bevel * 2) / 2); return g;
}

export type Car = { group: THREE.Group; wheels: THREE.Object3D[]; front: THREE.Object3D[]; spec: CarSpec };

/** The car faces +x; its origin is on the ground under its middle. */
export function buildCar(spec: CarSpec): Car {
  const { L, W, H, belt, clear, hood, trunk, rakeF, rakeR } = spec, g = new THREE.Group(), b = .12, hx = L / 2;
  const body = new THREE.Mesh(side([[-hx + .1, clear], [hx - .1, clear], [hx, clear + .2], [hx, belt - .2], [hx - .25, belt - .05], [hx - hood, belt], [-hx + trunk, belt], [-hx + .05, belt - .05], [-hx, belt - .25], [-hx, clear + .2]], W - .02, b), mat(spec.color));
  g.add(body);
  // glass cabin and a roof slab in the body colour
  const xr = -hx + trunk + .05, xf = hx - hood - .05, top = H - .08;
  g.add(new THREE.Mesh(side([[xr, belt], [xf, belt], [xf - rakeF, top], [xr + rakeR, top]], W - .28, 0), mat(0x263449)));
  const roofL = (xf - rakeF) - (xr + rakeR) + .12, roof = new THREE.Mesh(new THREE.BoxGeometry(roofL, .1, W - .22), mat(spec.color));
  roof.position.set(((xf - rakeF) + (xr + rakeR)) / 2, top + .02, 0); g.add(roof);
  // pillars between the windows so it reads as a car, not a box of glass
  const pillar = (x: number) => { const p = new THREE.Mesh(new THREE.BoxGeometry(.12, top - belt, W - .24), mat(spec.color)); p.position.set(x, (top + belt) / 2, 0); g.add(p); };
  if (xf - xr > 2.2) pillar((xr + rakeR + xf - rakeF) / 2);
  // lights and bumpers
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(.08, .16, .34), mat(0xfff6c8)); hl.position.set(hx + .01, belt - .25, s * (W / 2 - .3)); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.08, .16, .3), mat(0xe02020)); tl.position.set(-hx - .01, belt - .25, s * (W / 2 - .3)); g.add(tl);
  }
  for (const x of [hx + .02, -hx - .02]) { const bp = new THREE.Mesh(new THREE.BoxGeometry(.12, .16, W - .1), mat(0x3a3a3a)); bp.position.set(x, clear + .12, 0); g.add(bp); }
  // extras
  if (spec.extra === 'taxi') { const t = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, .8), mat(0xffffff)); t.position.set(roof.position.x, top + .18, 0); g.add(t); const c = new THREE.Mesh(new THREE.BoxGeometry(L - .4, .14, .02), mat(0x222222)); for (const s of [-1, 1]) { const m = c.clone(); m.position.set(0, (belt + clear) / 2 + .1, s * (W / 2 + .005)); g.add(m); } }
  if (spec.extra === 'stripes') for (const s of [-.22, .22]) { const st = new THREE.Mesh(new THREE.BoxGeometry(L - .3, .02, .16), mat(0x1c1c1c)); st.position.set(0, belt + .01, s); st.scale.x = 1; const h = st.clone(); h.scale.set(hood / (L - .3), 1, 1); h.position.x = hx - hood / 2; g.add(h); const t = st.clone(); t.scale.set(roofL / (L - .3), 1, 1); t.position.set(roof.position.x, top + .08, s); g.add(t); }
  if (spec.extra === 'rails') for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(roofL - .2, .06, .06), mat(0x222222)); r.position.set(roof.position.x, top + .12, s * (W / 2 - .25)); g.add(r); }
  if (spec.extra === 'bed') { const bed = new THREE.Mesh(new THREE.BoxGeometry(trunk - .25, .06, W - .4), mat(0x2b2b2b)); bed.position.set(-hx + trunk / 2 + .05, belt + .01, 0); g.add(bed); }
  // wheels: dark tyre, light hub; front ones steer
  const wheels: THREE.Object3D[] = [], front: THREE.Object3D[] = [], r = Math.max(.34, clear + .08), tyre = new THREE.CylinderGeometry(r, r, .3, 14).rotateX(Math.PI / 2), hub = new THREE.CylinderGeometry(r * .5, r * .5, .32, 10).rotateX(Math.PI / 2);
  const wx = hx - Math.min(.85, L * .2);
  for (const x of [wx, -wx]) for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(x, r, s * (W / 2 - .12)); g.add(pivot);
    const w = new THREE.Group(); w.add(new THREE.Mesh(tyre, mat(0x1e1e1e)), new THREE.Mesh(hub, mat(0xcfd4da))); pivot.add(w); wheels.push(w);
    if (x > 0) front.push(pivot);
  }
  body.position.y = 0; g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = false; });
  return { group: g, wheels, front, spec };
}
