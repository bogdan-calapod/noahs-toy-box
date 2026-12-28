import * as THREE from 'three';
import { kitUnit } from './kit';

export type P = { x: number; y: number };
export type Vehicle = { kind: 'metro' | 'train' | 'rail' | 'car'; name: string; body: string; stripe: string; nose: string; cars: number; speed: number; steam?: boolean; parts?: string[] /* Kenney train kit: one model per unit */ };
export type Theme = 'tunnel' | 'country' | 'mountain' | 'race' | 'city' | 'desert' | 'snow' | 'beach' | 'toy';
export type Loop = { x: number; y: number; a: number; r: number };

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.6, metal = 0.1, glow = false) {
  const k = [color, rough, metal, glow].join();
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : '#000' }); mats.set(k, m); }
  return m;
}
function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent?.add(o);
  return o;
}
const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
function cyl(r: number, len: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D, axis: 'x' | 'y' | 'z' = 'y', r2 = r) {
  const o = mesh(new THREE.CylinderGeometry(r, r2, len, 20), m, x, y, z, p);
  if (axis === 'x') o.rotation.z = -Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
  return o;
}
/** Extrude a side profile (x = length, y = height) across the width, with rounded edges. */
function body(profile: [number, number][], width: number, m: THREE.Material, p: THREE.Object3D, bevel = 2.5) {
  const s = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return mesh(g, m, 0, 0, 0, p);
}
function wheel(r: number, x: number, z: number, p: THREE.Object3D, wheels: THREE.Object3D[], tyre = '#23252a', hub = '#c9ced6') {
  const w = new THREE.Group(); w.position.set(x, r, z); p.add(w);
  cyl(r, 3.5, mat(tyre, .5, .4), 0, 0, 0, w, 'z');
  cyl(r * .45, 4.2, mat(hub, .3, .8), 0, 0, 0, w, 'z');
  box(r * 1.5, 1.4, 4.4, mat(hub, .3, .8), 0, 0, 0, w);
  w.userData.r = r; wheels.push(w);
  return w;
}

const glass = () => mat('#16324a', .15, .6);

/** A pair of sliding leaves in front of a lit doorway, so an open door is obvious on any livery. */
function door(g: THREE.Group, doors: THREE.Object3D[], x: number, y: number, z: number, h: number, color: THREE.Material) {
  const side = Math.sign(z);
  box(8.4, h, .5, mat('#ffd36b', .5, 0, true), x, y, z + side * .2, g);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group(); leaf.position.set(x + s * 2.2, y, z + side * .9); leaf.userData = { s, x };
    g.add(leaf); doors.push(leaf);
    box(4.3, h + .6, .7, color, 0, 0, 0, leaf); box(2.6, h * .4, .9, glass(), 0, h * .2, 0, leaf);
  }
}

export function buildUnit(v: Vehicle, i: number, wheels: THREE.Object3D[], doors: THREE.Object3D[]): THREE.Group {
  if (v.parts) return kitUnit(v.parts[Math.min(i, v.parts.length - 1)], wheels);
  const g = new THREE.Group(), head = i === 0, tail = i === v.cars - 1;
  const paint = mat(v.body, .35, .25), trim = mat(v.stripe, .4, .2), accent = mat(v.nose, .4, .2), dark = mat('#2a2d33', .7, .5), steel = mat('#8d949e', .35, .8);
  if (v.kind === 'car') {
    body([[-32, 6], [32, 6], [34, 11], [22, 15], [6, 16], [-30, 17], [-33, 12]], 30, paint, g, 3);
    body([[-16, 15], [10, 15], [0, 25], [-10, 25]], 24, glass(), g);
    box(12, 1.6, 22, paint, -5, 25.2, 0, g);
    box(56, 1, 7, trim, 0, 17.4, 0, g).rotation.z = -.02;
    for (const z of [-9, 9]) { box(2, 8, 2, dark, -28, 21, z, g); box(2, 3, 5, mat('#fff7c2', .3, 0, true), 33, 11, z * 1.1, g); box(2, 3, 5, mat('#ff2a1f', .3, 0, true), -33, 13, z * 1.1, g); }
    box(9, 2, 36, accent, -30, 26, 0, g);
    for (const x of [-20, 21]) for (const z of [-16, 16]) wheel(8, x, z, g, wheels, '#141416');
    g.scale.setScalar(1.15);
    return g;
  }
  // bogies and couplers
  box(56, 4, 16, dark, 0, 9, 0, g); box(8, 3, 4, dark, -31, 11, 0, g);
  if (v.steam) {
    if (head) {
      const boiler = mat(v.body, .35, .6);
      cyl(10, 40, boiler, 6, 23, 0, g, 'x'); cyl(10.6, 9, dark, 29, 23, 0, g, 'x'); cyl(7, 2, steel, 34, 23, 0, g, 'x');
      for (const x of [-6, 8, 21]) cyl(10.4, 1.6, mat(v.stripe, .25, .9), x, 23, 0, g, 'x');
      cyl(3.2, 12, dark, 27, 37, 0, g, 'y', 2.6); cyl(4.4, 3, dark, 27, 44, 0, g);
      for (const x of [2, 14]) { cyl(4, 6, boiler, x, 34, 0, g); mesh(new THREE.SphereGeometry(4, 16, 10), mat(v.stripe, .25, .9), x, 37, 0, g); }
      box(20, 24, 27, paint, -20, 25, 0, g); box(25, 3, 30, dark, -20, 39, 0, g);
      for (const z of [-13.5, 13.5]) door(g, doors, -20, 25, z, 20, accent);
      body([[30, 4], [40, 4], [31, 16], [30, 16]], 24, accent, g, 1);
      cyl(2.6, 4, mat('#fff3b0', .2, 0, true), 35, 31, 0, g, 'x');
      for (const z of [-11.5, 11.5]) {
        const drive = [-12, 3, 18].map(x => wheel(8, x, z, g, wheels, v.nose));
        wheel(4.5, 30, z, g, wheels, '#23252a');
        // the coupling rod rides on the crank pins, so it circles as the wheels turn
        const rod = box(34, 2, 1.5, steel, 3 + 4.4, 8, z * 1.22, g);
        rod.userData = { follow: drive[1], x0: 3, y0: 8, c: 4.4 };
        wheels.push(rod);
      }
      return g;
    }
    body([[-27, 12], [27, 12], [27, 27], [-27, 27]], 24, mat(i === 1 ? v.body : '#2f5d46', .5, .2), g);
    if (i === 1) for (let n = 0; n < 14; n++) mesh(new THREE.DodecahedronGeometry(5), mat('#17181b', .9), -20 + (n % 7) * 6.5, 28, n < 7 ? -4 : 4, g);
    else { box(58, 4, 26, dark, 0, 29, 0, g); for (let x = -10; x <= 10; x += 10) for (const z of [-12.3, 12.3]) box(7, 8, .6, mat('#ffe9a8', .3, 0, true), x, 21, z, g);
      for (const x of [-20, 20]) for (const z of [-12, 12]) door(g, doors, x, 20, z, 15, accent); }
    for (const x of [-20, -10, 10, 20]) for (const z of [-11, 11]) wheel(5, x, z, g, wheels);
    return g;
  }
  for (const x of [-22, -12, 12, 22]) for (const z of [-10, 10]) wheel(5, x, z, g, wheels);
  const L = 29, fast = v.kind === 'rail';
  const front = head ? (fast ? 26 : 5) : 0, back = tail ? (fast ? 26 : 5) : 0;
  const diesel = v.kind === 'train' && head && v.name === 'Diesel';
  if (diesel) {
    body([[-L, 11], [L, 11], [L, 25], [L - 4, 28], [-6, 28], [-6, 11]], 20, paint, g);
    body([[-L, 11], [-6, 11], [-6, 36], [-L + 3, 36], [-L, 32]], 26, paint, g);
    for (const z of [-13, 13]) { box(7, 8, .6, glass(), -23, 29, z, g); door(g, doors, -13, 24, z, 20, accent); }
    box(.8, 8, 18, glass(), -6, 29, 0, g); box(2, 9, 21, accent, L, 17, 0, g);
    for (let x = 2; x < 24; x += 7) { box(3, 1, 16, dark, x, 28.5, 0, g); box(3, 9, 21, dark, x, 19, 0, g); }
    box(56, 2.5, 25, trim, 0, 13, 0, g);
  } else {
    body([[-L, 11], [L, 11], [L, 18], [L - front, 34], [-L + back, 34], [-L, 18]], 24, paint, g, 3.5);
    // tapered ends have no room for a door
    const doorX = v.kind === 'metro' ? [-13, 13] : fast && head ? [-17] : fast && tail ? [17] : [-18, 18];
    for (const z of [-12.1, 12.1]) {
      box(52, 2.4, .5, trim, 0, 16.5, z, g);
      for (let x = -L + 9 + back; x <= L - 9 - front; x += 9) if (doorX.every(d => Math.abs(d - x) > 8)) box(6.5, 7, .7, glass(), x, 26, z, g);
      for (const x of doorX) door(g, doors, x, 22, z, 18, v.kind === 'metro' ? accent : trim);
    }
    box(36 - (front + back) / 3, 3, 14, steel, (back - front) / 3, 35, 0, g);
    for (const s of [head ? 1 : 0, tail ? -1 : 0]) {
      if (!s) continue;
      if (fast) { const w = box(17, 1, 18, glass(), s * (L - 15), 29, 0, g); w.rotation.z = -s * Math.atan2(16, 26); }
      else { box(.8, 10, 19, glass(), s * (L - 1.2), 25.5, 0, g).rotation.z = s * .27; box(2, 4, 22, accent, s * L, 15, 0, g); }
      for (const z of [-7, 7]) box(2, 2.5, 4, mat(s > 0 ? '#fff7c2' : '#ff2a1f', .3, 0, true), s * L, 18, z, g);
    }
    if (v.name === 'Electric' && head) { for (const s of [-1, 1]) box(1.4, 16, 1.4, dark, s * 5, 42, 0, g).rotation.z = s * .7; box(3, 1.4, 22, dark, 0, 48, 0, g); }
  }
  return g;
}

// ---------- world ----------
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function ribbon(path: P[], off: number, width: number, y: number, m: THREE.Material, parent: THREE.Object3D, dash = 0) {
  const pos: number[] = [], idx: number[] = [], n = path.length;
  for (let i = 0; i <= n; i++) {
    const a = path[(i - 1 + n) % n], p = path[i % n], b = path[(i + 1) % n];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
    for (const s of [off - width / 2, off + width / 2]) pos.push(p.x + nx * s, y, p.y + ny * s);
    if (i < n && (!dash || Math.floor(i / dash) % 2 === 0)) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; parent.add(o);
}

function canvasTex(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function speckle(base: string, dots: string[], repeat: number) {
  const t = canvasTex(256, 256, c => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { c.fillStyle = dots[i % dots.length]; c.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 3); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); return t;
}

function scatter(n: number, paths: P[], clear: number, fn: (x: number, z: number) => void) {
  for (let i = 0, done = 0; i < n * 6 && done < n; i++) {
    const x = rnd() * 2900 - 450, z = rnd() * 1900 - 450;
    if (paths.some(p => (p.x - x) ** 2 + (p.y - z) ** 2 < clear * clear)) continue;
    fn(x, z); done++;
  }
}
function instances(geo: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number, number][], parent: THREE.Object3D) {
  const o = new THREE.InstancedMesh(geo, m, at.length), d = new THREE.Object3D();
  at.forEach(([x, y, z, s], i) => { d.position.set(x, y, z); d.scale.setScalar(s); d.rotation.y = i * 2.4; d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
  o.castShadow = o.receiveShadow = true; parent.add(o);
}

type Spot = { x: number; y: number; a: number; name: string };
/** Find room for each platform: along the track, beside it, clear of every line and other platform. */
function placeStations(main: P[], all: P[], stations: [P, string][]): Spot[] {
  const out: Spot[] = [];
  for (const [p, name] of stations) {
    const start = main.reduce((best, q, i) => Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(main[best].x - p.x, main[best].y - p.y) ? i : best, 0);
    search: for (let k = 0; k < main.length; k += 2) for (const dir of [1, -1]) {
      const i = (start + k * dir + main.length) % main.length, b = main[(i + 1) % main.length], q = main[i];
      const a = Math.atan2(b.y - q.y, b.x - q.x), c = Math.cos(a), s = Math.sin(a);
      for (const dist of [50, 58, 68]) for (const side of c >= 0 ? [-1, 1] : [1, -1]) {
        const x = q.x - s * dist * side, y = q.y + c * dist * side;
        const onTrack = all.some(t => Math.abs((t.x - x) * c + (t.y - y) * s) < 108 && Math.abs((t.y - y) * c - (t.x - x) * s) < 43);
        if (!onTrack && out.every(o => Math.hypot(o.x - x, o.y - y) > 200)) { out.push({ x, y, a, name }); break search; }
      }
    }
  }
  return out;
}

function buildWorld(theme: Theme, paths: P[][], stations: [P, string][], road: boolean, ramps: { x: number; y: number; a: number }[], loops: Loop[]) {
  const g = new THREE.Group(), track = paths.flat();
  const places = road ? [] : placeStations(paths[0], track, stations);
  // scenery keeps off the platforms as well as the track
  const all = [...track, ...places.flatMap(p => [-60, 0, 60].map(d => ({ x: p.x + Math.cos(p.a) * d, y: p.y + Math.sin(p.a) * d })))];
  seed = 11 + theme.length * 97;
  const ground = { toy: ['#c89b6a', '#bd8f5e', '#d2a878'], desert: ['#d9a866', '#c99655', '#e8bd80'], snow: ['#e9f0f7', '#dbe6f0', '#ffffff'], beach: ['#e6cf94', '#d9c084', '#f2dfab'], tunnel: ['#43474f', '#3a3e45', '#4d525b'], country: ['#6f9a3c', '#5f8a31', '#86ad48'], mountain: ['#5d8049', '#4e7040', '#779a5c'], race: ['#5c9c3a', '#4f8d31', '#70b14b'], city: ['#9a9c9f', '#8d9093', '#a9abae'] }[theme];
  const floor = mesh(new THREE.PlaneGeometry(7000, 7000), new THREE.MeshStandardMaterial({ map: speckle(ground[0], ground, 24), roughness: 1 }), 1000, -.5, 560, g);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

  for (const p of paths) {
    if (road) {
      ribbon(p, 0, 124, .3, mat('#b9b3a4', 1), g); ribbon(p, 0, 112, .6, mat(theme === 'toy' ? '#ff7a00' : '#3d4046', .7), g);
      for (const s of [-52, 52]) ribbon(p, s, 3, .9, mat('#f4f4f4', .8), g);
      ribbon(p, 0, 3, .9, mat('#ffd23e', .8), g, 5);
    } else {
      ribbon(p, 0, 46, .4, new THREE.MeshStandardMaterial({ map: speckle('#8d8377', ['#6f675d', '#a89f91', '#59534b'], 1), roughness: 1 }), g);
      ribbon(p, 0, 38, .9, mat('#837a6e', 1), g);
      const sleepers: number[][] = []; let acc = 0;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y);
        for (; acc < l; acc += 9) sleepers.push([a.x + (b.x - a.x) * acc / l, a.y + (b.y - a.y) * acc / l, Math.atan2(b.y - a.y, b.x - a.x)]);
        acc -= l;
      }
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(4.5, 2, 32), mat('#54391f', .9), sleepers.length), d = new THREE.Object3D();
      sleepers.forEach(([x, z, a], i) => { d.position.set(x, 1.6, z); d.rotation.y = -a; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.receiveShadow = true; g.add(im);
      for (const s of [-10, 10]) { ribbon(p, s, 2.4, 4, mat('#d8dde3', .25, .9), g); ribbon(p, s, 4, 3, mat('#6c5446', .5, .7), g); }
    }
  }

  const spots = (n: number, clear: number, y: number, min: number, max: number) => { const a: [number, number, number, number][] = []; scatter(n, all, clear, (x, z) => { const s = min + rnd() * (max - min); a.push([x, y * s, z, s]); }); return a; };
  const trees = (n: number) => {
    const pine = spots(n, 75, 38, .7, 1.4);
    instances(new THREE.ConeGeometry(20, 56, 8), mat('#2f6b34', .9), pine, g);
    instances(new THREE.CylinderGeometry(3, 4, 14, 6), mat('#6b4426', 1), pine.map(([x, , z, s]) => [x, 6 * s, z, s]), g);
    const leafy = spots(n / 2, 75, 30, .7, 1.3);
    instances(new THREE.IcosahedronGeometry(21, 1), mat('#c98a2e', .9), leafy.filter((_, i) => i % 3 === 0), g);
    instances(new THREE.IcosahedronGeometry(21, 1), mat('#4f8c35', .9), leafy.filter((_, i) => i % 3), g);
    instances(new THREE.CylinderGeometry(3, 4, 20, 6), mat('#6b4426', 1), leafy.map(([x, , z, s]) => [x, 9 * s, z, s]), g);
  };
  const windows = (wall: string) => new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, c => { c.fillStyle = wall; c.fillRect(0, 0, 128, 128); c.fillStyle = '#2b4156'; for (let x = 10; x < 120; x += 30) for (let y = 12; y < 120; y += 30) c.fillRect(x, y, 16, 18); }), roughness: .8 });
  const house = (x: number, z: number, w: number, h: number, d: number, m: THREE.Material, roof: string) => { box(w, h, d, m, x, h / 2, z, g); box(w + 4, 4, d + 4, mat(roof, .8), x, h + 2, z, g); box(w * .25, 7, d * .25, mat('#777c82', .7), x + w * .2, h + 7, z, g); };

  if (theme === 'city') {
    const walls = ['#c9785a', '#e3c48f', '#8fae9d', '#8aa3c4', '#d8d2c6'].map(windows);
    scatter(70, all, 130, (x, z) => house(x, z, 60 + rnd() * 40, 45 + rnd() * 90, 55 + rnd() * 30, walls[Math.floor(rnd() * 5)], '#5b4a44'));
    trees(30);
  } else if (theme === 'tunnel') {
    for (let x = -300; x <= 2300; x += 130) for (const z of [-90, 1210]) { box(28, 130, 28, mat('#6b7079', .8), x, 65, z, g); box(70, 10, 6, mat('#eef6ff', .3, 0, true), x + 65, 95, z, g); }
    box(2900, 190, 20, windows('#3f6fa8'), 1000, 95, -160, g);
    scatter(80, all, 70, (x, z) => { cyl(4, 34, mat('#555a63', .6, .5), x, 17, z, g); mesh(new THREE.SphereGeometry(7, 10, 8), mat('#ffe2a0', .4, 0, true), x, 37, z, g); });
  } else if (theme === 'toy') {
    const cols = ['#e8342a', '#ffc400', '#1677e6', '#33b249'];
    scatter(90, all, 160, (x, z) => { const s = 26 + rnd() * 34, c = mat(cols[Math.floor(rnd() * 4)], .5); box(s, s, s, c, x, s / 2, z, g).rotation.y = rnd() * 3; cyl(s * .22, 7, c, x, s + 3, z, g); });
    box(4200, 700, 30, mat('#8fc3e8', 1), 1000, 350, -800, g);
  } else if (theme === 'desert') {
    const cacti = spots(90, 95, 24, .6, 1.5);
    instances(new THREE.CapsuleGeometry(6, 36, 4, 10), mat('#3f8f4f', .9), cacti, g);
    instances(new THREE.CapsuleGeometry(4, 18, 4, 8).rotateZ(Math.PI / 2), mat('#3f8f4f', .9), cacti.map(([x, , z, s]) => [x, 24 * s, z, s]), g);
    instances(new THREE.DodecahedronGeometry(16), mat('#b0764a', 1), spots(70, 85, 5, .4, 1.8), g);
    for (let i = 0; i < 12; i++) { const h = 140 + rnd() * 200, x = -600 + i * 280, z = -600 - rnd() * 250; cyl(110, h, mat('#b5653c', 1), x, h / 2, z, g, 'y', 160); cyl(112, 20, mat('#d08a58', 1), x, h - 30, z, g); }
  } else if (theme === 'snow') {
    const pine = spots(170, 95, 38, .7, 1.5);
    instances(new THREE.ConeGeometry(20, 56, 8), mat('#2f6b55', .9), pine, g);
    instances(new THREE.ConeGeometry(11, 24, 8), mat('#ffffff', .6), pine.map(([x, , z, s]) => [x, 57 * s, z, s]), g);
    scatter(14, all, 90, (x, z) => { [[14, 13], [10, 33], [7, 47]].forEach(([r, y]) => mesh(new THREE.SphereGeometry(r, 16, 12), mat('#ffffff', .6), x, y, z, g)); cyl(1.6, 9, mat('#ff7a00'), x, 47, z + 9, g, 'z', .2); cyl(5, 9, mat('#222'), x, 57, z, g); });
    for (let i = 0; i < 16; i++) { const h = 250 + rnd() * 250, x = -700 + i * 220, z = -650 - rnd() * 300; mesh(new THREE.ConeGeometry(h * .8, h, 7), mat('#dfeaf5', .8), x, h / 2, z, g); }
  } else if (theme === 'beach') {
    const sea = mesh(new THREE.PlaneGeometry(7000, 2600), mat('#2f9fd0', .25, .2), 1000, .1, -1500, g); sea.rotation.x = -Math.PI / 2; sea.castShadow = false;
    scatter(70, all, 100, (x, z) => { if (z < -150) return; const h = 50 + rnd() * 30; cyl(3.5, h, mat('#8a5a32', 1), x, h / 2, z, g, 'y', 6); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; const l = mesh(new THREE.SphereGeometry(20, 8, 6), mat('#3f9a3a', .9), x + Math.cos(a) * 17, h - 2, z + Math.sin(a) * 17, g); l.scale.set(1.2, .14, .35); l.rotation.set(0, -a, -.25); } });
    scatter(22, all, 90, (x, z) => { if (z < -150) return; cyl(1.5, 34, mat('#eee'), x, 17, z, g); mesh(new THREE.ConeGeometry(24, 11, 10), mat(['#e8342a', '#ffc400', '#8a3ffc'][Math.floor(rnd() * 3)], .7), x, 36, z, g); });
    for (let i = 0; i < 5; i++) { const x = i * 500, z = -500 - rnd() * 400; box(60, 12, 20, mat('#fff'), x, 6, z, g); mesh(new THREE.ConeGeometry(24, 60, 3), mat('#e8342a'), x, 44, z, g); }
  } else {
    trees(theme === 'race' ? 90 : 190);
    instances(new THREE.DodecahedronGeometry(12), mat('#8b8d8f', 1), spots(70, 60, 5, .4, 1.6), g);
    instances(new THREE.ConeGeometry(5, 10, 5), mat('#8fb04a', 1), spots(500, 40, 4, .5, 1.3), g);
    if (theme === 'country') {
      const brick = windows('#a8543c');
      scatter(9, all, 140, (x, z) => house(x, z, 100, 50 + rnd() * 20, 70, brick, '#6d3b30'));
      scatter(4, all, 110, (x, z) => { cyl(10, 170, mat('#e8e4dc', .8), x, 85, z, g, 'y', 14); for (const y of [125, 155]) cyl(12, 14, mat('#c0392b', .8), x, y, z, g); });
    }
    const peaks = theme === 'mountain' ? 26 : 10;
    for (let i = 0; i < peaks; i++) {
      const x = -700 + i * 3400 / peaks + rnd() * 120, z = -620 - rnd() * 300, h = (theme === 'mountain' ? 360 : 170) + rnd() * 180;
      mesh(new THREE.ConeGeometry(h * .8, h, 7), mat('#6d7681', 1), x, h / 2, z, g);
      mesh(new THREE.ConeGeometry(h * .8 * .32, h * .32, 7), mat('#f5f8fc', .8), x, h * .85, z, g);
    }
    if (theme === 'race') scatter(14, all, 90, (x, z) => { box(70, 18, 30, mat(['#e8342a', '#ffc400', '#1677e6'][Math.floor(rnd() * 3)], .6), x, 9, z, g); box(74, 3, 34, mat('#eee'), x, 34, z, g); for (const s of [-33, 33]) box(3, 34, 3, mat('#999'), x + s, 17, z, g); });
  }

  for (const r of road ? ramps : []) {
    const k = new THREE.Group(); k.position.set(r.x, 0, r.y); k.rotation.y = -r.a; g.add(k);
    body([[-34, 0], [16, 0], [16, 15]], 104, mat('#ff7a00', .5), k, 1);
    for (const z of [-30, 0, 30]) box(4, 1, 16, mat('#fff'), 0, 10.6, z, k).rotation.z = .29;
  }

  for (const l of loops) {
    const k = new THREE.Group(); k.position.set(l.x, 0, l.y); k.rotation.y = -l.a; g.add(k);
    // local x runs along the road, z across it
    const strip = (z0: number, z1: number, r0: number, r1: number, color: string) => {
      const pos: number[] = [], idx: number[] = [], n = 72;
      for (let i = 0; i <= n; i++) {
        const t = i / n * Math.PI * 2, shift = 24 * (i / n * 2 - 1);
        for (const [z, r] of [[z0, r0], [z1, r1]]) pos.push(r * Math.sin(t), l.r - r * Math.cos(t), shift + z);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .5, side: THREE.DoubleSide }), 0, 0, 0, k);
    };
    strip(-27, 27, l.r + 1.5, l.r + 1.5, '#ff7a00');
    for (const z of [-27, 27]) strip(z, z, l.r - 8, l.r + 3, '#ffc400');
    for (const z of [-64, 64]) box(13, l.r * 2 + 25, 13, mat('#1d5fb8', .5), 0, l.r + 12, z, k);
    box(16, 10, 144, mat('#1d5fb8', .5), 0, l.r * 2 + 26, 0, k);
    mesh(new THREE.SphereGeometry(11, 16, 12), mat('#e8342a', .4), 0, l.r * 2 + 40, 0, k);
  }

  for (const { x, y, a, name } of places) {
    const k = new THREE.Group(); k.position.set(x, 0, y); k.rotation.y = -a; g.add(k);
    box(160, 7, 34, mat('#c9c4b8', .9), 0, 3.5, 0, k);
    for (const s of [-66, 66]) box(5, 48, 5, mat('#394150', .5, .6), s, 31, 0, k);
    box(156, 5, 30, mat('#b0413a', .6), 0, 56, 0, k);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(384, 96, c => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, 384, 96, 24); c.fill(); c.fillStyle = '#1d3a8a'; c.font = 'bold 52px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 192, 50); }) }));
    sign.position.set(x, 80, y); sign.scale.set(76, 19, 1); g.add(sign);
  }
  return g;
}

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 2, 5, 9000);
  sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  hemi = new THREE.HemisphereLight('#cfe4ff', '#6b5a3e', 1.3);
  world = new THREE.Group();
  units: THREE.Group[] = [];
  wheels: THREE.Object3D[] = [];
  doors: THREE.Object3D[] = [];
  puffs: THREE.Mesh[] = [];
  marker: THREE.Mesh;
  look = new THREE.Vector3();
  veh!: Vehicle;
  traffic: THREE.Group[] = [];
  stars: THREE.Mesh[] = [];
  spots: { x: number; y: number }[] = [];
  open = 0; puffT = 0; snap = true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 1400 });
    this.sun.shadow.bias = -.0008;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(26, 4, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffc400' }));
    this.marker.rotation.x = Math.PI / 2;
  }

  resize(w: number, h: number) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  setStars(at: { x: number; y: number }[]) {
    const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 6 : 13, a = i * Math.PI / 5 + Math.PI / 2; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: false }).translate(0, 0, -2);
    this.stars = at.map(p => { const s = mesh(geo, mat('#ffcc00', .3, .4, true), p.x, 20, p.y); this.scene.add(s); return s; });
  }

  setTraffic(colors: string[]) {
    this.scene.remove(...this.traffic);
    this.traffic = colors.map((body, i) => {
      const u = buildUnit({ kind: 'car', name: '', body, stripe: '#ffffff', nose: i % 2 ? '#2b2f36' : body, cars: 1, speed: 0 }, 0, this.wheels, []);
      this.scene.add(u); return u;
    });
  }
  moveTraffic(at: { x: number; y: number; a: number; lift: number }[]) {
    at.forEach((p, i) => { this.traffic[i].position.set(p.x, p.lift, p.y); this.traffic[i].rotation.y = -p.a; });
  }

  /** Portrait of a vehicle for the menu. */
  thumbnail(v: Vehicle): string {
    const s = new THREE.Scene(), n = v.kind === 'car' ? 1 : 2;
    for (let i = 0; i < n; i++) { const u = buildUnit({ ...v, cars: n }, i, [], []); u.position.x = -i * 63; s.add(u); }
    const sun = new THREE.DirectionalLight('#fff', 2.5); sun.position.set(60, 120, 90);
    s.add(sun, new THREE.HemisphereLight('#fff', '#667', 1.6));
    const cam = new THREE.PerspectiveCamera(22, 2, 1, 2000), cx = -(n - 1) * 31;
    const d = n === 1 ? 170 : 255; cam.position.set(cx + d * .55, 20 + d * .32, d * .77); cam.lookAt(cx, 18, 0);
    // thumbnails can be drawn after the game started, so put the renderer back exactly as it was
    const r = this.renderer, ratio = r.getPixelRatio(), size = r.getSize(new THREE.Vector2()), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
    r.setPixelRatio(1); r.setSize(480, 240, false); r.setClearColor('#ffffff', 1);
    r.render(s, cam);
    const url = r.domElement.toDataURL();
    r.setPixelRatio(ratio); r.setSize(size.x, size.y, false); r.setClearColor(clear, alpha);
    return url;
  }

  load(theme: Theme, paths: P[][], stations: [P, string][], v: Vehicle, ramps: { x: number; y: number; a: number }[], loops: Loop[]) {
    this.scene.remove(...this.stars, this.world, ...this.units, ...this.puffs, this.marker);
    this.world.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.veh = v; this.wheels = []; this.doors = []; this.puffs = []; this.snap = true;
    const sky = { toy: '#bfe3fa', desert: '#f2d3a0', snow: '#cfdded', beach: '#9bd4f2', tunnel: '#14171d', country: '#a9cdea', mountain: '#b7d3ee', race: '#8fc6f2', city: '#c3d4e3' }[theme];
    this.scene.background = new THREE.Color(sky); this.scene.fog = new THREE.Fog(sky, theme === 'tunnel' ? 700 : 1500, theme === 'tunnel' ? 2400 : 4200);
    this.sun.intensity = theme === 'tunnel' ? 1.4 : 2.6;
    this.world = buildWorld(theme, paths, stations, v.kind === 'car', ramps, loops);
    this.stars = [];
    this.units = Array.from({ length: v.cars }, (_, i) => buildUnit(v, i, this.wheels, this.doors));
    this.scene.add(this.world, ...this.units);
  }

  render(dt: number, poses: { x: number; y: number; a: number }[], speed: number, doorsOpen: boolean, cam: number, fork: P | null, useAlt: boolean, lift: number, visible: boolean[], loop: (Loop & { theta: number }) | null, watch: Loop | null) {
    poses.forEach((p, i) => { this.units[i].position.set(p.x, this.veh.kind === 'car' ? lift : 4, p.y); this.units[i].rotation.y = -p.a; });
    this.units[0].rotation.order = 'YZX'; this.units[0].rotation.z = loop ? loop.theta : 0;
    this.stars.forEach((s, i) => { s.visible = visible[i]; s.rotation.y += dt * 2.5; });
    for (const w of this.wheels) {
      const f = w.userData.follow as THREE.Object3D | undefined;
      if (f) { w.position.x = w.userData.x0 + w.userData.c * Math.cos(f.rotation.z); w.position.y = w.userData.y0 + w.userData.c * Math.sin(f.rotation.z); } // coupling rod
      else w.rotation.z -= speed * dt / w.userData.r;
    }
    this.open += ((doorsOpen ? 1 : 0) - this.open) * Math.min(1, dt * 5);
    for (const d of this.doors) d.position.x = d.userData.x + d.userData.s * (2.2 + this.open * 4);

    const h = poses[0];
    if (this.veh.steam && (this.puffT += dt * (1.5 + speed / 25)) > 1) {
      this.puffT = 0;
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5, 1), new THREE.MeshStandardMaterial({ color: '#eef0f2', transparent: true, roughness: 1, depthWrite: false }));
      s.position.set(h.x + Math.cos(h.a) * 27, 50, h.y + Math.sin(h.a) * 27); this.puffs.push(s); this.scene.add(s);
    }
    this.puffs = this.puffs.filter(s => {
      const age = (s.userData.age = (s.userData.age ?? 0) + dt);
      s.position.y += 40 * dt; s.position.x += 9 * dt; s.scale.setScalar(1 + age * .7);
      const m = s.material as THREE.MeshStandardMaterial; m.opacity = .7 * (1 - age / 1.8);
      if (age < 1.8) return true;
      this.scene.remove(s); s.geometry.dispose(); m.dispose(); return false;
    });

    if (fork) {
      this.marker.position.set(fork.x, 8, fork.y); (this.marker.material as THREE.MeshBasicMaterial).color.set(useAlt ? '#ff7a00' : '#ffc400');
      this.scene.add(this.marker);
    } else this.scene.remove(this.marker);

    // 0: side view that keeps its heading, 1: behind the driver, 2: whole map
    const mid = poses[Math.floor(poses.length / 3)];
    const target = new THREE.Vector3(mid.x, 15, mid.y), pos = new THREE.Vector3(mid.x + 90, 190, mid.y + 330);
    if (cam === 1) { target.set(h.x + Math.cos(h.a) * 90, 20, h.y + Math.sin(h.a) * 90); pos.set(h.x - Math.cos(h.a) * 190, 110, h.y - Math.sin(h.a) * 190); pos.y = 160; }
    if (cam === 2) { const k = Math.max(1, 2.1 / this.camera.aspect); target.set(1000, 0, 590); pos.set(1000, 1550 * k, 590 + 850 * k); }
    if (watch && cam !== 2) {
      // watch from the side so the whole loop is visible
      const s = Math.cos(watch.a) >= 0 ? 1 : -1, d = watch.r * 4.2;
      target.set(watch.x, watch.r * .9, watch.y);
      pos.set(watch.x - Math.sin(watch.a) * d * s - Math.cos(watch.a) * d * .45, watch.r * 1.7, watch.y + Math.cos(watch.a) * d * s - Math.sin(watch.a) * d * .45);
    }
    const ease = this.snap ? 1 : 1 - Math.exp(-dt * 4); this.snap = false;
    this.camera.position.lerp(pos, ease); this.look.lerp(target, ease); this.camera.lookAt(this.look);
    this.sun.target.position.copy(this.look); this.sun.position.copy(this.look).add(new THREE.Vector3(-250, 500, 220));
    this.renderer.render(this.scene, this.camera);
  }
}
