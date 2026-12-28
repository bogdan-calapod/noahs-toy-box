import * as THREE from 'three';

/**
 * Moving swells. The sea is a disc of triangles (fine near the ship, coarse far away) whose heights follow these waves,
 * and the boats read the very same function, so they rise, tip and roll with the water.
 * The surface only ever rises above the calm level (0), so islands and piers get flooded rather than left standing over a trough.
 */
const SWELLS = [{ a: .5, len: 36, dir: .5, sp: .55 }, { a: .3, len: 29, dir: 1.5, sp: .7 }, { a: .2, len: 48, dir: -.4, sp: .45 }]
  .map(s => { const k = Math.PI * 2 / s.len; return { a: s.a, kx: Math.cos(s.dir) * k, kz: Math.sin(s.dir) * k, w: k * s.sp * 4 }; });

export class Waves {
  amp = 0; // wave height: 0 calm, 0.6 in rain, 20 in a storm
  land: { x: number; z: number; r: number }[] = []; // islands and ports: the sea settles down near them
  t = 0;
  hx = 0; hz = 0; // slope of the last sampled height
  t01 = .5; k = 1; // last sample: 0 trough .. 1 crest, and how strong the waves were here
  readonly geometry: THREE.BufferGeometry;
  readonly foamGeometry: THREE.BufferGeometry; // same triangles and heights, but with a foam-strength alpha per vertex
  private lx: Float32Array; private lz: Float32Array; private flat = true;
  private shore = 22; // distance from the coast over which waves fade away

  /** A disc of radius R: nAng segments around, nRing rings (spacing grows with distance). uv matches a flat plane of side 2R, like the old sea. */
  private frame = 0;
  constructor(R: number, nAng: number, nRing: number, side: number, private every = 1) { // every: redraw the surface on every n-th frame (slow TVs)
    const n = (nAng + 1) * (nRing + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3).fill(1), uv = new Float32Array(n * 2), idx: number[] = [];
    this.lx = new Float32Array(n); this.lz = new Float32Array(n);
    for (let i = 0; i <= nRing; i++) {
      const r = R * Math.pow(i / nRing, 1.7);
      for (let j = 0; j <= nAng; j++) {
        const v = i * (nAng + 1) + j, th = j / nAng * Math.PI * 2, x = Math.cos(th) * r, z = Math.sin(th) * r;
        this.lx[v] = x; this.lz[v] = z; pos.set([x, 0, z], v * 3); nor.set([0, 1, 0], v * 3); uv.set([x / side + .5, -z / side + .5], v * 2);
      }
    }
    for (let i = 0; i < nRing; i++) for (let j = 0; j < nAng; j++) {
      const a = i * (nAng + 1) + j, b = a + 1, c = a + nAng + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); this.geometry = g;
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', g.attributes.position); fg.setAttribute('uv', g.attributes.uv); fg.setIndex(g.index);
    fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 3 ? 0 : 1)), 4)); // r, g, b, alpha
    this.foamGeometry = fg;
  }

  /** Follows the weather: level 0 clear, 1 rain, 2 storm. */
  step(dt: number, level: number) {
    this.t += dt;
    this.amp = level <= 0 ? 0 : level <= 1 ? .6 * level : .6 + 19.4 * (level - 1);
  }

  /** Height of the sea at a world position; also leaves the slope in hx, hz. */
  sample(x: number, z: number) {
    let s = 0, gx = 0, gz = 0;
    for (const w of SWELLS) { const p = w.kx * x + w.kz * z - w.w * this.t, sn = Math.sin(p), cs = Math.cos(p); s += w.a * sn; gx += w.a * w.kx * cs; gz += w.a * w.kz * cs; }
    // calm water by the coast, full waves further out
    let k = 1; const edge = this.shore;
    const land = this.land;
    for (let i = 0; i < land.length; i++) { const l = land[i], dx = x - l.x, dz = z - l.z, lim = l.r + edge + 8, d2 = dx * dx + dz * dz; if (d2 < lim * lim) { const f = (Math.sqrt(d2) - l.r - 8) / edge; if (f < k) k = f; } }
    k = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
    this.hx = this.amp * k * .5 * gx; this.hz = this.amp * k * .5 * gz; this.t01 = .5 + .5 * s * k; this.k = k;
    return this.amp * k * (.5 + .5 * s);
  }

  /** Moves the mesh's vertices; the mesh sits at (ox, 0, oz) in the world. */
  apply(ox: number, oz: number) {
    if (this.amp < .004) { // calm: a flat sea, written once
      if (!this.flat) {
        this.flat = true; const p = this.geometry.attributes.position as THREE.BufferAttribute, nr = this.geometry.attributes.normal as THREE.BufferAttribute;
        const co = this.geometry.attributes.color as THREE.BufferAttribute;
        for (let v = 0; v < p.count; v++) { p.setY(v, 0); nr.setXYZ(v, 0, 1, 0); co.setXYZ(v, 1, 1, 1); }
        const fc = this.foamGeometry.attributes.color as THREE.BufferAttribute; for (let v = 0; v < fc.count; v++) fc.setW(v, 0); fc.needsUpdate = true;
        p.needsUpdate = nr.needsUpdate = co.needsUpdate = true;
      }
      return;
    }
    this.flat = false;
    if (++this.frame % this.every) return;
    const p = this.geometry.attributes.position as THREE.BufferAttribute, nr = this.geometry.attributes.normal as THREE.BufferAttribute, co = this.geometry.attributes.color as THREE.BufferAttribute;
    const depth = Math.min(1, this.amp / 1.5), foamAmt = Math.min(1, Math.max(0, (this.amp - .4) / 2)); // contrast and foam grow with the waves
    const fc = this.foamGeometry.attributes.color as THREE.BufferAttribute, fa = fc.array as Float32Array;
    const pa = p.array as Float32Array, na = nr.array as Float32Array, ca = co.array as Float32Array, lx = this.lx, lz = this.lz;
    for (let v = 0; v < p.count; v++) {
      const y = this.sample(ox + lx[v], oz + lz[v]), ex = this.hx * 1.8, ez = this.hz * 1.8, l = Math.sqrt(ex * ex + 1 + ez * ez), i3 = v * 3;
      pa[i3 + 1] = y; na[i3] = -ex / l; na[i3 + 1] = 1 / l; na[i3 + 2] = -ez / l;
      // troughs darker; foam strongest right at the crest, tapering down the slope
      const t = this.t01, c = 1 - depth * (1 - t) * .55, f = Math.min(1, Math.max(0, (t - .5) / .45));
      ca[i3] = ca[i3 + 1] = ca[i3 + 2] = c; fa[v * 4 + 3] = foamAmt * this.k * f * f * (3 - 2 * f);
    }
    co.needsUpdate = true; fc.needsUpdate = true;
    p.needsUpdate = nr.needsUpdate = true;
  }
}

/** A boat's headlight: a small lamp at the bow and a soft beam. One pair of materials is shared, so fading them is cheap. */
export const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false });
export const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const lampGeo = new THREE.SphereGeometry(1, 10, 8);
export function addHeadlight(boat: THREE.Object3D, into: THREE.Object3D[]) {
  boat.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(boat), s = b.getSize(new THREE.Vector3());
  const y = Math.min(Math.max(s.y * .3, .9), 2.6), len = Math.min(Math.max(s.x * 1.3, 6), 17), r = Math.max(.22, s.x * .03);
  const lamp = new THREE.Mesh(lampGeo, lampMat); lamp.scale.setScalar(r); lamp.position.set(b.max.x - r, y, 0);
  const cone = new THREE.ConeGeometry(len * .3, len, 20, 1, true).translate(0, -len / 2, 0).rotateZ(Math.PI / 2); // apex at the lamp, opening along +x
  const beam = new THREE.Mesh(cone, beamMat); beam.position.copy(lamp.position); beam.rotation.z = -.1; // tipped slightly towards the water
  lamp.visible = beam.visible = false; boat.add(lamp, beam); into.push(lamp, beam);
}

/** Speckled white foam on a see-through background, tiling seamlessly. */
export function foamTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!; let seed = 11; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const blob = (px: number, py: number, rx: number, ry: number, rot: number, a: number) => {
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
      x.save(); x.translate(px + dx, py + dy); x.rotate(rot); x.scale(1, ry / rx);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.6, `rgba(255,255,255,${a * .55})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore();
    }
  };
  for (let i = 0; i < 90; i++) blob(rnd() * 256, rnd() * 256, 5 + rnd() * 12, 3 + rnd() * 6, rnd() * 3.14, .55 + rnd() * .4); // patches
  for (let i = 0; i < 40; i++) blob(rnd() * 256, rnd() * 256, 14 + rnd() * 14, 2 + rnd() * 2, rnd() * 3.14, .5 + rnd() * .35); // streaks
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
