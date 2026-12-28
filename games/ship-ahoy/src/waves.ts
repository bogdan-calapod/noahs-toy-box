import * as THREE from 'three';

/**
 * Moving swells. The sea is a disc of triangles (fine near the ship, coarse far away) whose heights follow these waves,
 * and the boats read the very same function, so they rise, tip and roll with the water.
 * The surface only ever rises above the calm level (0), so islands and piers get flooded rather than left standing over a trough.
 */
const SWELLS = [{ a: .5, len: 36, dir: .5, sp: .55 }, { a: .3, len: 29, dir: 1.5, sp: .7 }, { a: .2, len: 48, dir: -.4, sp: .45 }]
  .map(s => { const k = Math.PI * 2 / s.len; return { a: s.a, kx: Math.cos(s.dir) * k, kz: Math.sin(s.dir) * k, w: k * s.sp * 4 }; });

export class Waves {
  amp = 0; // wave height: 0 calm, about 1.2 in a storm
  t = 0;
  hx = 0; hz = 0; // slope of the last sampled height
  readonly geometry: THREE.BufferGeometry;
  private lx: Float32Array; private lz: Float32Array; private flat = true;

  /** A disc of radius R: nAng segments around, nRing rings (spacing grows with distance). uv matches a flat plane of side 2R, like the old sea. */
  constructor(R: number, nAng: number, nRing: number, side: number) {
    const n = (nAng + 1) * (nRing + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = [];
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
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); this.geometry = g;
  }

  /** Follows the weather: level 0 clear, 1 rain, 2 storm. */
  step(dt: number, level: number) {
    this.t += dt;
    this.amp = level <= 0 ? 0 : level <= 1 ? .3 * level : .3 + .9 * (level - 1);
  }

  /** Height of the sea at a world position; also leaves the slope in hx, hz. */
  sample(x: number, z: number) {
    let s = 0, gx = 0, gz = 0;
    for (const w of SWELLS) { const p = w.kx * x + w.kz * z - w.w * this.t, sn = Math.sin(p), cs = Math.cos(p); s += w.a * sn; gx += w.a * w.kx * cs; gz += w.a * w.kz * cs; }
    this.hx = this.amp * .5 * gx; this.hz = this.amp * .5 * gz;
    return this.amp * (.5 + .5 * s);
  }

  /** Moves the mesh's vertices; the mesh sits at (ox, 0, oz) in the world. */
  apply(ox: number, oz: number) {
    if (this.amp < .004) { // calm: a flat sea, written once
      if (!this.flat) {
        this.flat = true; const p = this.geometry.attributes.position as THREE.BufferAttribute, nr = this.geometry.attributes.normal as THREE.BufferAttribute;
        for (let v = 0; v < p.count; v++) { p.setY(v, 0); nr.setXYZ(v, 0, 1, 0); } p.needsUpdate = nr.needsUpdate = true;
      }
      return;
    }
    this.flat = false;
    const p = this.geometry.attributes.position as THREE.BufferAttribute, nr = this.geometry.attributes.normal as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v++) {
      const y = this.sample(ox + this.lx[v], oz + this.lz[v]), l = Math.hypot(this.hx, 1, this.hz);
      p.setY(v, y); nr.setXYZ(v, -this.hx / l, 1 / l, -this.hz / l);
    }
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
