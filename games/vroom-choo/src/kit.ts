// Kenney "Train Kit" 1.1 (CC0, licence in models/). The .glb files have their texture reference stripped; colormap.png is applied here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import colormap from './models/colormap.png';
import M_carriage_box from './models/train-carriage-box.glb';
import M_carriage_coal from './models/train-carriage-coal.glb';
import M_carriage_container_blue from './models/train-carriage-container-blue.glb';
import M_carriage_container_green from './models/train-carriage-container-green.glb';
import M_carriage_container_red from './models/train-carriage-container-red.glb';
import M_carriage_dirt from './models/train-carriage-dirt.glb';
import M_carriage_flatbed from './models/train-carriage-flatbed.glb';
import M_carriage_flatbed_wood from './models/train-carriage-flatbed-wood.glb';
import M_carriage_lumber from './models/train-carriage-lumber.glb';
import M_carriage_tank from './models/train-carriage-tank.glb';
import M_carriage_tank_large from './models/train-carriage-tank-large.glb';
import M_carriage_wood from './models/train-carriage-wood.glb';
import M_diesel_a from './models/train-diesel-a.glb';
import M_diesel_b from './models/train-diesel-b.glb';
import M_diesel_box_a from './models/train-diesel-box-a.glb';
import M_diesel_box_b from './models/train-diesel-box-b.glb';
import M_diesel_box_c from './models/train-diesel-box-c.glb';
import M_diesel_c from './models/train-diesel-c.glb';
import M_electric_bullet_a from './models/train-electric-bullet-a.glb';
import M_electric_bullet_b from './models/train-electric-bullet-b.glb';
import M_electric_bullet_c from './models/train-electric-bullet-c.glb';
import M_electric_city_a from './models/train-electric-city-a.glb';
import M_electric_city_b from './models/train-electric-city-b.glb';
import M_electric_city_c from './models/train-electric-city-c.glb';
import M_electric_double_a from './models/train-electric-double-a.glb';
import M_electric_double_b from './models/train-electric-double-b.glb';
import M_electric_double_c from './models/train-electric-double-c.glb';
import M_electric_square_a from './models/train-electric-square-a.glb';
import M_electric_square_b from './models/train-electric-square-b.glb';
import M_electric_square_c from './models/train-electric-square-c.glb';
import M_electric_subway_a from './models/train-electric-subway-a.glb';
import M_electric_subway_b from './models/train-electric-subway-b.glb';
import M_electric_subway_c from './models/train-electric-subway-c.glb';
import M_locomotive_a from './models/train-locomotive-a.glb';
import M_locomotive_b from './models/train-locomotive-b.glb';
import M_locomotive_c from './models/train-locomotive-c.glb';
import M_locomotive_passenger_a from './models/train-locomotive-passenger-a.glb';
import M_locomotive_passenger_b from './models/train-locomotive-passenger-b.glb';
import M_tram_classic from './models/train-tram-classic.glb';
import M_tram_modern from './models/train-tram-modern.glb';
import M_tram_round from './models/train-tram-round.glb';

const FILES: Record<string, Uint8Array> = {
  'carriage-box': M_carriage_box,
  'carriage-coal': M_carriage_coal,
  'carriage-container-blue': M_carriage_container_blue,
  'carriage-container-green': M_carriage_container_green,
  'carriage-container-red': M_carriage_container_red,
  'carriage-dirt': M_carriage_dirt,
  'carriage-flatbed': M_carriage_flatbed,
  'carriage-flatbed-wood': M_carriage_flatbed_wood,
  'carriage-lumber': M_carriage_lumber,
  'carriage-tank': M_carriage_tank,
  'carriage-tank-large': M_carriage_tank_large,
  'carriage-wood': M_carriage_wood,
  'diesel-a': M_diesel_a,
  'diesel-b': M_diesel_b,
  'diesel-box-a': M_diesel_box_a,
  'diesel-box-b': M_diesel_box_b,
  'diesel-box-c': M_diesel_box_c,
  'diesel-c': M_diesel_c,
  'electric-bullet-a': M_electric_bullet_a,
  'electric-bullet-b': M_electric_bullet_b,
  'electric-bullet-c': M_electric_bullet_c,
  'electric-city-a': M_electric_city_a,
  'electric-city-b': M_electric_city_b,
  'electric-city-c': M_electric_city_c,
  'electric-double-a': M_electric_double_a,
  'electric-double-b': M_electric_double_b,
  'electric-double-c': M_electric_double_c,
  'electric-square-a': M_electric_square_a,
  'electric-square-b': M_electric_square_b,
  'electric-square-c': M_electric_square_c,
  'electric-subway-a': M_electric_subway_a,
  'electric-subway-b': M_electric_subway_b,
  'electric-subway-c': M_electric_subway_c,
  'locomotive-a': M_locomotive_a,
  'locomotive-b': M_locomotive_b,
  'locomotive-c': M_locomotive_c,
  'locomotive-passenger-a': M_locomotive_passenger_a,
  'locomotive-passenger-b': M_locomotive_passenger_b,
  'tram-classic': M_tram_classic,
  'tram-modern': M_tram_modern,
  'tram-round': M_tram_round,
};
// these models have their nose at -z instead of +z
const FLIP = new Set(['diesel-b']);
const SCALE = 22; // a Kenney unit is 2.6 long -> about 57 here, like the toy units
const models = new Map<string, THREE.Group>();
export let kitLoaded = false;

const map = new THREE.Texture();
map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter;
const material = new THREE.MeshStandardMaterial({ map, roughness: .55, metalness: .05 });

/** Parses the models one at a time (a small TV runs out of memory doing them all at once). */
export const kitReady = (async () => {
  const img = await new THREE.ImageLoader().loadAsync(colormap);
  map.image = img; map.needsUpdate = true;
  for (const n of Object.keys(FILES)) {
    const gltf = await new GLTFLoader().parseAsync(new Uint8Array(FILES[n]).buffer, '');
    gltf.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = material; m.castShadow = m.receiveShadow = true; } });
    models.set(n, gltf.scene);
  }
  kitLoaded = true;
})();

const dark = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: .6, metalness: .3 });
const spoke = new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: .4, metalness: .6 });

/**
 * A wheel in the model's frame: `at` is its centre. The model's bogies are solid blocks with no real wheels, so each
 * gets four small ones (dark disc, three light spokes). The loco's own wheel meshes can pass `existing`.
 * The pivot spins around its local z, like the hand-built wheels, which View.render turns by rotation.z.
 */
function spinner(parent: THREE.Object3D, at: THREE.Vector3, r: number, angle: number, wheels: THREE.Object3D[], existing?: THREE.Object3D) {
  const holder = new THREE.Object3D(), pivot = new THREE.Object3D();
  holder.position.copy(at); holder.rotation.y = angle; holder.add(pivot); parent.add(holder);
  if (existing) { existing.position.set(0, 0, 0); existing.rotation.y -= angle; pivot.add(existing); }
  else {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .09, 16).rotateX(Math.PI / 2), dark);
    pivot.add(disc);
    for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, r * .22, .11), spoke); sp.rotation.z = k * Math.PI / 3; pivot.add(sp); }
  }
  pivot.userData.r = r * SCALE; wheels.push(pivot);
}

/** One train unit, nose along +x like the hand-built ones. Its wheels are added to `wheels` to be spun. */
export function kitUnit(name: string, wheels: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group(), m = models.get(name)!.clone(), flip = FLIP.has(name);
  m.rotation.y = Math.PI / 2 + (flip ? Math.PI : 0); m.scale.setScalar(SCALE);
  // pivot z must point along the unit's z (the axle): model -x, or +x when flipped
  const angle = flip ? Math.PI / 2 : -Math.PI / 2;
  const bogies: THREE.Object3D[] = [], loose: THREE.Object3D[] = [];
  m.traverse(o => { if (/^wheels-/.test(o.name)) bogies.push(o); else if (/^wheel(_\d+)?$/.test(o.name)) loose.push(o); });
  for (const b of bogies) for (const dz of [-.195, .195]) for (const x of [-.5, .5]) spinner(m, new THREE.Vector3(x, b.position.y - .175, b.position.z + dz), .18, angle, wheels);
  for (const w of loose) spinner(m, w.position.clone(), .27, angle, wheels, w);
  g.add(m); return g;
}
