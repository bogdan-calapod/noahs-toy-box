import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import colormap from './models/colormap.png';
import cat from './models/cat.glb';
import dog from './models/dog.glb';
import bunny from './models/bunny.glb';
import panda from './models/panda.glb';
import fox from './models/fox.glb';
import hamster from './models/hamster.glb';
import penguin from './models/penguin.glb';
import koala from './models/koala.glb';
import elephant from './models/elephant.glb';
import lion from './models/lion.glb';
import monkey from './models/monkey.glb';
import unicorn from './models/unicorn.glb';

/** `voice` is the pitch in Hz of the placeholder call. */
export type Look = { id: string; name: string; model: Uint8Array; card: string; voice: number; foods: string[] };
export const LOOKS: Look[] = [
  { id: 'cat', name: 'Cat', model: cat, card: '#ffe0b8', voice: 700, foods: ['🐟', '🍗', '🥛', '🍤', '💧'] },
  { id: 'dog', name: 'Dog', model: dog, card: '#cfe6ff', voice: 320, foods: ['🦴', '🍖', '🥕', '🍎', '💧'] },
  { id: 'bunny', name: 'Bunny', model: bunny, card: '#ffd6e4', voice: 950, foods: ['🥕', '🥬', '🍎', '🍓', '💧'] },
  { id: 'panda', name: 'Panda', model: panda, card: '#d6f2d0', voice: 380, foods: ['🎋', '🍎', '🍯', '🥕', '💧'] },
  { id: 'fox', name: 'Fox', model: fox, card: '#ffd9c2', voice: 620, foods: ['🍗', '🍓', '🥚', '🍎', '💧'] },
  { id: 'hamster', name: 'Hamster', model: hamster, card: '#fff0b8', voice: 1200, foods: ['🌰', '🌽', '🥕', '🍓', '💧'] },
  { id: 'penguin', name: 'Penguin', model: penguin, card: '#d4ecff', voice: 450, foods: ['🐟', '🍤', '🦐', '🍦', '💧'] },
  { id: 'koala', name: 'Koala', model: koala, card: '#e3e0f5', voice: 420, foods: ['🌿', '🍎', '🍌', '🥕', '💧'] },
  { id: 'elephant', name: 'Elephant', model: elephant, card: '#dde7f0', voice: 220, foods: ['🥜', '🍌', '🍉', '🍎', '💧'] },
  { id: 'lion', name: 'Lion', model: lion, card: '#ffe7a8', voice: 180, foods: ['🍖', '🍗', '🥩', '🥛', '💧'] },
  { id: 'monkey', name: 'Monkey', model: monkey, card: '#f3ddc8', voice: 780, foods: ['🍌', '🥜', '🍉', '🍇', '💧'] },
  { id: 'unicorn', name: 'Unicorn', model: unicorn, card: '#f4d9ff', voice: 860, foods: ['🍭', '🧁', '🍓', '🥕', '💧'] },
];

const texture = new THREE.TextureLoader().load(colormap);
texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false;
texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
export const textureReady = new Promise<void>(done => { const wait = () => texture.image?.complete ? done() : setTimeout(wait, 30); wait(); });

export class Pet {
  static height = 2.9;
  root = new THREE.Group();
  /** seconds left of each temporary reaction */
  chew = 0; talk = 0; hop = 0; yuck = 0; happy = 0; scrub = 0;
  asleep = false; sad = false;
  front = 1;
  private mixer!: THREE.AnimationMixer;
  private clips = new Map<string, THREE.AnimationClip>();
  private current = '';
  ready: Promise<void>;

  constructor(look: Look) {
    const buffer = look.model.slice().buffer as ArrayBuffer;
    this.ready = new GLTFLoader().parseAsync(buffer, '').then((gltf: GLTF) => {
      const model = gltf.scene;
      model.traverse(o => { if (o instanceof THREE.Mesh) { const m = o.material as THREE.MeshStandardMaterial; m.map = texture; m.roughness = .85; m.metalness = 0; m.needsUpdate = true; } });
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      const k = Math.min(Pet.height / size.y, 3.6 / Math.max(size.x, size.z));
      model.scale.setScalar(k); model.position.y = -box.min.y * k;
      this.front = box.max.z * k;
      this.root.add(model);
      this.mixer = new THREE.AnimationMixer(model);
      for (const c of gltf.animations) this.clips.set(c.name, c);
      this.play('idle');
    });
  }

  private play(name: string) {
    if (name === this.current || !this.clips.has(name)) return;
    const next = this.mixer.clipAction(this.clips.get(name)!);
    next.reset().fadeIn(.2).play();
    if (this.current) this.mixer.clipAction(this.clips.get(this.current)!).fadeOut(.2);
    this.current = name;
  }

  /** Stick something on the front of the body so that it moves with the animation. */
  stick(o: THREE.Object3D, x: number, y: number) {
    this.root.updateMatrixWorld(true);
    const hit = new THREE.Raycaster(new THREE.Vector3(x, y, 9), new THREE.Vector3(0, 0, -1)).intersectObject(this.root, true)[0];
    if (!hit) return false;
    o.position.copy(hit.point).z += .02;
    this.root.add(o); this.root.getObjectByName('body')?.attach(o);
    return true;
  }

  update(dt: number) {
    if (!this.mixer) return;
    for (const k of ['chew', 'talk', 'hop', 'yuck', 'happy', 'scrub'] as const) this[k] = Math.max(0, this[k] - dt);
    this.play(this.asleep ? 'sleep' : this.yuck ? 'negative' : this.chew ? 'eat' : this.hop ? 'jump' : this.scrub ? 'shake'
      : this.happy ? 'positive' : this.talk ? 'head-tilt' : this.sad ? 'hurt' : 'idle');
    this.mixer.update(dt);
  }
}
