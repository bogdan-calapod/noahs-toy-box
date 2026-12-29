import * as THREE from 'three';

/** Puffs of smoke, steam and bubbles. A fixed pool of little spheres is reused, oldest first, so it costs nothing to leave running. */
const geo = new THREE.IcosahedronGeometry(1, 0);
type Puff = { mesh: THREE.Mesh; life: number; max: number; size: number; vx: number; vy: number; vz: number; grow: number; alpha: number };

export class Smoke {
  private puffs: Puff[]; private next = 0;
  constructor(scene: THREE.Scene, n: number) {
    this.puffs = Array.from({ length: n }, () => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd8d8d8, transparent: true, depthWrite: false }));
      mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, max: 1, size: 1, vx: 0, vy: 0, vz: 0, grow: 1, alpha: .5 };
    });
  }
  /** Starts one puff at a world position. */
  emit(p: THREE.Vector3, o: { color?: number; size?: number; rise?: number; life?: number; grow?: number; alpha?: number; wind?: [number, number] } = {}) {
    const q = this.puffs[this.next++ % this.puffs.length], r = Math.random;
    q.max = q.life = (o.life ?? 2.6) * (.8 + r() * .4); q.size = (o.size ?? 1) * (.8 + r() * .4); q.grow = o.grow ?? 2.2; q.alpha = o.alpha ?? .5;
    const w = o.wind ?? [1.2, .4]; q.vx = w[0] + (r() - .5) * .8; q.vz = w[1] + (r() - .5) * .8; q.vy = (o.rise ?? 2.4) * (.8 + r() * .4);
    (q.mesh.material as THREE.MeshBasicMaterial).color.setHex(o.color ?? 0xd8d8d8);
    q.mesh.position.copy(p); q.mesh.scale.setScalar(q.size); q.mesh.visible = true;
  }
  update(dt: number) {
    for (const q of this.puffs) {
      if (q.life <= 0) continue;
      q.life -= dt; if (q.life <= 0) { q.mesh.visible = false; continue; }
      const k = 1 - q.life / q.max; // 0 new .. 1 gone
      q.mesh.position.x += q.vx * dt; q.mesh.position.y += q.vy * dt * (1 - k * .6); q.mesh.position.z += q.vz * dt;
      q.mesh.scale.setScalar(q.size * (1 + k * q.grow));
      (q.mesh.material as THREE.MeshBasicMaterial).opacity = q.alpha * Math.min(1, k * 8) * (1 - k);
    }
  }
  clear() { for (const q of this.puffs) { q.life = 0; q.mesh.visible = false; } }
}
