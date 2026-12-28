import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import colormap from './models/colormap.png';
import pirateColormap from './models/pirate/colormap.png';
import ShipCargoC from './models/ship-cargo-c.glb';
import BoatFishingSmall from './models/boat-fishing-small.glb';
import CargoContainerA from './models/cargo-container-a.glb';
import CargoContainerB from './models/cargo-container-b.glb';
import CargoContainerC from './models/cargo-container-c.glb';
import Buoy from './models/buoy.glb';
import BuoyFlag from './models/buoy-flag.glb';
import ShipCargoA from './models/ship-cargo-a.glb';
import ShipOceanLiner from './models/ship-ocean-liner.glb';
import BoatTugA from './models/boat-tug-a.glb';
import BoatTugC from './models/boat-tug-c.glb';
import BoatSailA from './models/boat-sail-a.glb';
import BoatSpeedA from './models/boat-speed-a.glb';
import BoatRowLarge from './models/boat-row-large.glb';
import BoatHouseA from './models/boat-house-a.glb';
import PirateShipPirateSmall from './models/pirate/ship-pirate-small.glb';
import PirateShipPirateMedium from './models/pirate/ship-pirate-medium.glb';
import PirateShipPirateLarge from './models/pirate/ship-pirate-large.glb';
import PirateShipGhost from './models/pirate/ship-ghost.glb';
import PirateShipWreck from './models/pirate/ship-wreck.glb';
import PirateShipMedium from './models/pirate/ship-medium.glb';
import PirateShipSmall from './models/pirate/ship-small.glb';
import PirateBoatRowSmall from './models/pirate/boat-row-small.glb';
import PiratePalmBend from './models/pirate/palm-bend.glb';
import PiratePalmDetailedStraight from './models/pirate/palm-detailed-straight.glb';
import PiratePalmDetailedBend from './models/pirate/palm-detailed-bend.glb';
import PirateRocksA from './models/pirate/rocks-a.glb';
import PirateRocksB from './models/pirate/rocks-b.glb';
import PirateRocksSandA from './models/pirate/rocks-sand-a.glb';
import PirateRocksSandB from './models/pirate/rocks-sand-b.glb';
import PirateGrassPlant from './models/pirate/grass-plant.glb';
import PiratePatchGrassFoliage from './models/pirate/patch-grass-foliage.glb';
import PirateChest from './models/pirate/chest.glb';
import PirateBarrel from './models/pirate/barrel.glb';
import PirateCrate from './models/pirate/crate.glb';
import PirateCrateBottles from './models/pirate/crate-bottles.glb';
import PirateStructurePlatformDock from './models/pirate/structure-platform-dock.glb';
import PirateStructureRoof from './models/pirate/structure-roof.glb';
import PirateTowerCompleteSmall from './models/pirate/tower-complete-small.glb';
import PirateCannon from './models/pirate/cannon.glb';
import PirateFlagPirateHigh from './models/pirate/flag-pirate-high.glb';

const FILES = { 'ship-cargo-c': ShipCargoC, 'boat-fishing-small': BoatFishingSmall, 'cargo-container-a': CargoContainerA, 'cargo-container-b': CargoContainerB, 'cargo-container-c': CargoContainerC, 'buoy': Buoy, 'buoy-flag': BuoyFlag, 'ship-cargo-a': ShipCargoA, 'ship-ocean-liner': ShipOceanLiner, 'boat-tug-a': BoatTugA, 'boat-tug-c': BoatTugC, 'boat-sail-a': BoatSailA, 'boat-speed-a': BoatSpeedA, 'boat-row-large': BoatRowLarge, 'boat-house-a': BoatHouseA, 'pirate/ship-pirate-small': PirateShipPirateSmall, 'pirate/ship-pirate-medium': PirateShipPirateMedium, 'pirate/ship-pirate-large': PirateShipPirateLarge, 'pirate/ship-ghost': PirateShipGhost, 'pirate/ship-wreck': PirateShipWreck, 'pirate/ship-medium': PirateShipMedium, 'pirate/ship-small': PirateShipSmall, 'pirate/boat-row-small': PirateBoatRowSmall, 'pirate/palm-bend': PiratePalmBend, 'pirate/palm-detailed-straight': PiratePalmDetailedStraight, 'pirate/palm-detailed-bend': PiratePalmDetailedBend, 'pirate/rocks-a': PirateRocksA, 'pirate/rocks-b': PirateRocksB, 'pirate/rocks-sand-a': PirateRocksSandA, 'pirate/rocks-sand-b': PirateRocksSandB, 'pirate/grass-plant': PirateGrassPlant, 'pirate/patch-grass-foliage': PiratePatchGrassFoliage, 'pirate/chest': PirateChest, 'pirate/barrel': PirateBarrel, 'pirate/crate': PirateCrate, 'pirate/crate-bottles': PirateCrateBottles, 'pirate/structure-platform-dock': PirateStructurePlatformDock, 'pirate/structure-roof': PirateStructureRoof, 'pirate/tower-complete-small': PirateTowerCompleteSmall, 'pirate/cannon': PirateCannon, 'pirate/flag-pirate-high': PirateFlagPirateHigh };
export type Model = keyof typeof FILES;
const models = new Map<Model, THREE.Group>();
// each Kenney kit has its own colour map
function kit(url: string) {
  const map = new THREE.Texture();
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter;
  const ready = new THREE.ImageLoader().loadAsync(url).then(img => { map.image = img; map.needsUpdate = true; });
  return { material: new THREE.MeshLambertMaterial({ map }), ready };
}
const water = kit(colormap), pirates = kit(pirateColormap);
/** Parses every Kenney model once; await before building anything. */
export const loaded = (async () => {
  await Promise.all([water.ready, pirates.ready]);
  // one at a time: parsing all of them at once runs a 1 GB TV out of memory
  for (const n of Object.keys(FILES) as Model[]) {
    const gltf = await new GLTFLoader().parseAsync(new Uint8Array(FILES[n]).buffer, '');
    const material = (n.startsWith('pirate/') ? pirates : water).material;
    gltf.scene.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = material; });
    models.set(n, gltf.scene);
  }
})();
/** A copy of a model, bow along +x. */
export function model(n: Model, scale = 1) {
  const g = new THREE.Group(), m = models.get(n)!.clone();
  m.rotation.y = Math.PI / 2; m.scale.setScalar(scale); g.add(m); return g;
}
/** Traffic: [model, scale]. */
export const TRAFFIC: [Model, number][] = [['pirate/ship-medium', .7], ['ship-cargo-a', 1], ['pirate/ship-pirate-medium', .7], ['boat-tug-a', 1.6], ['pirate/ship-ghost', .7], ['boat-sail-a', 1.6], ['ship-ocean-liner', .7], ['pirate/boat-row-small', 1.3], ['pirate/ship-small', .7], ['boat-speed-a', 1.5], ['boat-house-a', 1.3], ['pirate/ship-pirate-large', .7], ['boat-tug-c', 1.6], ['boat-row-large', 1.3]];

export type Kind = 'corsair' | 'raider' | 'galleon' | 'ghost' | 'container' | 'fishing' | 'cargoA' | 'liner' | 'cruise' | 'tug' | 'tugSmall' | 'sail' | 'speed' | 'rowLarge' | 'house' | 'merchant' | 'sailer' | 'rowSmall';
export const SHIPS: { kind: Kind; name: string; speed: number; turn: number; horn: number }[] = [
  { kind: 'corsair', name: 'Little pirate', speed: 12, turn: 1.5, horn: 175 },
  { kind: 'raider', name: 'Pirate ship', speed: 11, turn: 1.2, horn: 147 },
  { kind: 'galleon', name: 'Big pirate', speed: 10, turn: 1, horn: 110 },
  { kind: 'ghost', name: 'Ghost ship', speed: 11, turn: 1.2, horn: 196 },
  { kind: 'container', name: 'Container ship', speed: 9, turn: .9, horn: 82 },
  { kind: 'fishing', name: 'Fishing boat', speed: 10, turn: 1.6, horn: 220 },
  { kind: 'cargoA', name: 'Cargo ship', speed: 9, turn: .9, horn: 90 },
  { kind: 'liner', name: 'Ocean liner', speed: 9, turn: .8, horn: 73 },
  { kind: 'cruise', name: 'Cruise ship', speed: 8, turn: .7, horn: 62 },
  { kind: 'tug', name: 'Tugboat', speed: 8, turn: 1.4, horn: 120 },
  { kind: 'tugSmall', name: 'Little tug', speed: 8, turn: 1.7, horn: 160 },
  { kind: 'sail', name: 'Sailboat', speed: 9, turn: 1.5, horn: 247 },
  { kind: 'speed', name: 'Speedboat', speed: 15, turn: 1.8, horn: 262 },
  { kind: 'rowLarge', name: 'Rowboat', speed: 6, turn: 2, horn: 330 },
  { kind: 'house', name: 'Houseboat', speed: 6, turn: 1.1, horn: 131 },
  { kind: 'merchant', name: 'Merchant ship', speed: 10, turn: 1.2, horn: 165 },
  { kind: 'sailer', name: 'Little sailer', speed: 11, turn: 1.5, horn: 185 },
  { kind: 'rowSmall', name: 'Pirate rowboat', speed: 6, turn: 2, horn: 350 },
];

const mats = new Map<number, THREE.Material>();
export const mat = (c: number) => mats.get(c) ?? mats.set(c, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })).get(c)!;
export function add(to: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); to.add(m); return m;
}
export const box = (to: THREE.Object3D, w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0) => add(to, new THREE.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (to: THREE.Object3D, r: number, h: number, c: number, x = 0, y = 0, z = 0, top = r, seg = 10) => add(to, new THREE.CylinderGeometry(top, r, h, seg), c, x, y, z);

const PIRATE_DECK: [number, number][] = [[1.2, -.8], [1.2, .8], [-.6, -.8], [-.6, .8], [2.6, 0]];
const pirate = (model: Model, scale: number) => ({ model, scale, deck: PIRATE_DECK, layers: 1 });
// Newer hulls set rayY: where the cargo-spot rays start (above any mast or sail). Spots were picked from the models' top profiles.
const HULLS: Record<Kind, { model: Model; scale: number; deck: [number, number][]; layers: number; rayY?: number }> = {
  corsair: pirate('pirate/ship-pirate-small', .8),
  raider: pirate('pirate/ship-pirate-medium', .75),
  galleon: pirate('pirate/ship-pirate-large', .75),
  ghost: pirate('pirate/ship-ghost', .75),
  container: { model: 'ship-cargo-c', scale: 1, deck: [[1.6, -.75], [1.6, .75], [-1, -.75], [-1, .75]], layers: 2 },
  cargoA: { model: 'ship-cargo-a', scale: 1, deck: [[-3.5, -.75], [-3.5, .75], [0, -.75], [0, .75]], layers: 1, rayY: 4.4 },
  liner: { model: 'ship-ocean-liner', scale: .45, deck: [[-3.1, -.5], [-3.1, .5], [3.1, -.5], [3.1, .5]], layers: 1, rayY: 5 },
  cruise: { model: 'ship-ocean-liner', scale: .7, deck: [[-4.9, -.78], [-4.9, .78], [4.9, -.78], [4.9, .78]], layers: 1, rayY: 7.3 }, // same size as the traffic liner
  tug: { model: 'boat-tug-a', scale: 2, deck: [[-2, -1], [-2, 1], [1, -1], [1, 1]], layers: 1, rayY: 5.5 },
  tugSmall: { model: 'boat-tug-c', scale: 2, deck: [[-1, -1], [-1, 1], [1, -1], [1, 1]], layers: 1, rayY: 4.6 },
  sail: { model: 'boat-sail-a', scale: 1.8, deck: [[-1.8, -.96], [-1.8, .96], [0, -.96], [0, .96]], layers: 1, rayY: 9.5 },
  speed: { model: 'boat-speed-a', scale: 2.2, deck: [[-1.1, -1.17], [-1.1, 1.17], [1.1, -1.17], [1.1, 1.17]], layers: 1, rayY: 4.3 },
  rowLarge: { model: 'boat-row-large', scale: 2.2, deck: [[-1.6, 0], [0, 0], [1.6, 0]], layers: 1, rayY: 3 },
  house: { model: 'boat-house-a', scale: 1.5, deck: [[-1.5, -1.2], [-1.5, 1.2], [1.5, -1.2], [1.5, 1.2]], layers: 1, rayY: 4.3 },
  merchant: pirate('pirate/ship-medium', .75),
  sailer: pirate('pirate/ship-small', .8),
  rowSmall: { model: 'pirate/boat-row-small', scale: 2.4, deck: [[-1.4, 0], [0, 0], [1.4, 0]], layers: 1, rayY: 3 },
  fishing: { model: 'boat-fishing-small', scale: 1.5, deck: [[-1.4, -.5], [-1.4, .5], [-2.2, -.5], [-2.2, .5]], layers: 1 },
};

const CONTAINERS = new Set<Kind>(['container', 'cargoA']);

/** Builds a ship; `deck` is where cargo goes, found by looking down onto the model. */
export function makeShip(kind: Kind) {
  const h = HULLS[kind], group = model(h.model, h.scale);
  group.updateMatrixWorld(true);
  const down = new THREE.Raycaster(), deck: THREE.Vector3[] = [];
  for (let layer = 0; layer < h.layers; layer++) for (const [x, z] of h.deck) {
    down.set(new THREE.Vector3(x, h.rayY ?? 2.4, z), new THREE.Vector3(0, -1, 0));
    const y = down.intersectObject(group, true)[0]?.point.y ?? 1;
    deck.push(new THREE.Vector3(x, y + layer * .85 + (CONTAINERS.has(kind) ? 0 : .28), z));
  }
  return { group, deck };
}

/** One piece of cargo for a ship: chests, containers or fish crates. */
export function makeCargo(kind: Kind, i: number) {
  const g = new THREE.Group();
  if (CONTAINERS.has(kind)) g.add(model((['cargo-container-a', 'cargo-container-b', 'cargo-container-c'] as const)[i % 3], .8));
  else if (kind !== 'fishing') {
    g.add(model('pirate/chest', .9));
  } else {
    box(g, .85, .45, .75, 0xc99555);
    for (const z of [-.18, .18]) { add(g, new THREE.SphereGeometry(.22, 8, 6), 0x9fc3d6, 0, .28, z).scale.set(1.5, .6, .7); add(g, new THREE.ConeGeometry(.12, .22, 6), 0x9fc3d6, -.4, .28, z).rotation.z = -Math.PI / 2; }
  }
  return g;
}
