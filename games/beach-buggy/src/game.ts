import * as THREE from 'three';
import { THEMES, HALF, N, buildTrack, Track } from './tracks';
import { buildBuggy, DRIVERS, PAINT, mat, add } from './buggy';

const TV = localStorage.tv === '1'; // set by the launcher on Android TV
const $ = (id: string) => document.getElementById(id)!;
const LAPS = 3, RATE = 2.1, CRUISE = 31;
const renderer = new THREE.WebGLRenderer({ canvas: $('gl') as HTMLCanvasElement, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 1, 700);
const hemi = new THREE.HemisphereLight(0xffffff, 0x557799, 2), sun = new THREE.DirectionalLight(0xfff2d0, 1.6); sun.position.set(3, 6, 4);
scene.add(hemi, sun);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---- sound (synth) ----
let ac: AudioContext | null = null, engine: { o: OscillatorNode; g: GainNode } | null = null;
const audio = () => { ac ??= new AudioContext(); if (ac.state !== 'running') void ac.resume().catch(() => {}); return ac; };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (ac && ac.state !== 'running') void ac.resume().catch(() => {}); }, true);
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()); });
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide = 0) {
  try {
    const a = audio(), go = () => {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
      g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
    };
    if (a.state === 'running') go(); else void a.resume().then(go, () => {});
  } catch { /* sound is optional */ }
}
function startEngine() {
  try {
    const a = audio(); if (engine) return;
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.value = 60; g.gain.value = .02; o.connect(g).connect(a.destination); o.start(); engine = { o, g };
  } catch { /* sound is optional */ }
}
function stopEngine() { try { engine?.o.stop(); } catch { /* already stopped */ } engine = null; }

// ---- the track and its scenery ----
let track: Track, world = new THREE.Group(); scene.add(world);
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rand = (seed: number) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function distToRoad(x: number, z: number) { let d = 1e9; for (let k = 0; k < N; k += 2) d = Math.min(d, (x - track.x[k]) ** 2 + (z - track.z[k]) ** 2); return Math.sqrt(d); }

function inst(geo: THREE.BufferGeometry, color: number, list: { x: number; y: number; z: number; s: number; ry?: number; sy?: number; c?: number }[]) {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length), d = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.scale.set(p.s, p.s * (p.sy ?? 1), p.s); d.rotation.set(0, p.ry ?? 0, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setHex(p.c ?? color)); });
  m.frustumCulled = false; return m;
}
function buildWorld(i: number) {
  scene.remove(world); world = new THREE.Group(); scene.add(world);
  track = buildTrack(i); const th = track.theme, r = rand(i * 977 + 5);
  scene.background = new THREE.Color(th.sky); scene.fog = new THREE.Fog(th.fog, 90, 340);
  hemi.intensity = i === 2 ? 1.1 : 2; hemi.color.setHex(i === 2 ? 0xffb090 : 0xffffff); sun.color.setHex(th.sun);
  add(world, new THREE.CylinderGeometry(270, 275, 1, 40), th.ground, 0, -.5, 0);
  const sea = add(world, new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), th.sea, 0, -1.2, 0);
  if (th.seaGlow) (sea.material as THREE.MeshLambertMaterial) = new THREE.MeshLambertMaterial({ color: th.sea, emissive: 0xff4a00, emissiveIntensity: .8 });
  // the road: a ribbon, with darker bands every few steps so speed is easy to see
  const pos: number[] = [], col: number[] = [], idx: number[] = [], base = new THREE.Color(th.road);
  for (let k = 0; k <= N; k++) {
    const j = k % N, nx = -track.tz[j], nz = track.tx[j], shade = (Math.floor(k / 4) % 2) ? .9 : 1;
    for (const s of [1, -1]) { pos.push(track.x[j] + nx * HALF * s, .06, track.z[j] + nz * HALF * s); col.push(base.r * shade, base.g * shade, base.b * shade); }
    if (k < N) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  world.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // kerbs along both edges
  const kerbs: Parameters<typeof inst>[2] = [];
  for (let k = 0; k < N; k += 2) for (const s of [1, -1]) { const j = k, nx = -track.tz[j], nz = track.tx[j]; kerbs.push({ x: track.x[j] + nx * (HALF + .6) * s, y: .3, z: track.z[j] + nz * (HALF + .6) * s, s: 1, ry: -Math.atan2(track.tz[j], track.tx[j]), c: (k / 2) % 2 ? th.edge[0] : th.edge[1] }); }
  world.add(inst(new THREE.BoxGeometry(3.4, .6, 1.2), 0xffffff, kerbs));
  // start line and gantry
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const cx = cv.getContext('2d')!;
  for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { cx.fillStyle = (a + b) % 2 ? '#fff' : '#111'; cx.fillRect(a * 8, b * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(cv), line = new THREE.Mesh(new THREE.PlaneGeometry(4, HALF * 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
  line.position.set(track.x[0], .09, track.z[0]); line.rotation.y = -Math.atan2(track.tz[0], track.tx[0]); world.add(line);
  const g = new THREE.Group(); g.position.set(track.x[0], 0, track.z[0]); g.rotation.y = -Math.atan2(track.tz[0], track.tx[0]); world.add(g);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(.5, .5, 9, 8), 0xdddddd, 0, 4.5, s * (HALF + 1.5));
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2, 2, HALF * 2 + 4), new THREE.MeshLambertMaterial({ map: tex })); bar.position.y = 9.5; g.add(bar);
  // scenery, never on the road
  const spots: { x: number; z: number; r: number }[] = [];
  for (let n = 0; n < 900 && spots.length < 150; n++) {
    const a = r() * 7, d = Math.sqrt(r()) * 255, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (distToRoad(x, z) > HALF + 7) spots.push({ x, z, r: r() });
  }
  const items = (f: (s: typeof spots[number], i: number) => void) => spots.forEach(f);
  const crowns: Parameters<typeof inst>[2] = [], trunks: Parameters<typeof inst>[2] = [], rocks: Parameters<typeof inst>[2] = [], extra: Parameters<typeof inst>[2] = [];
  if (i === 0) items((s, n) => { // palms, rocks and beach balls
    if (n % 4 === 3) rocks.push({ x: s.x, y: .6, z: s.z, s: 1.4 + s.r * 2, sy: .7, ry: s.r * 7, c: 0x9a9a9a });
    else if (n % 7 === 0) extra.push({ x: s.x, y: 1.6, z: s.z, s: 1.6, c: [0xe5533c, 0x2f7fd8, 0xffc400][n % 3] });
    else { const h = 6 + s.r * 3; trunks.push({ x: s.x, y: h / 2, z: s.z, s: .45, sy: h / .9, c: 0x9a6a3a }); crowns.push({ x: s.x, y: h + .3, z: s.z, s: 3.4, sy: .45, c: 0x3fae4a + (n % 3) * 0x080800 }); }
  });
  else if (i === 1) items((s, n) => { // big trees and mushrooms
    if (n % 5 === 4) { trunks.push({ x: s.x, y: .8, z: s.z, s: .5, sy: 3.4, c: 0xf2ead0 }); crowns.push({ x: s.x, y: 1.9, z: s.z, s: 1.9 + s.r, sy: .6, c: [0xd8322f, 0xf2a33a, 0xb347d8][n % 3] }); }
    else { const h = 9 + s.r * 6; trunks.push({ x: s.x, y: h / 2, z: s.z, s: .9, sy: h / .9, c: 0x6b4a2b }); crowns.push({ x: s.x, y: h + 1, z: s.z, s: 5.2 + s.r * 2, sy: .9, c: [0x2f8a3a, 0x3fa04a, 0x27763a][n % 3] }); }
  });
  else items((s, n) => { // jagged rocks and glowing lava pools
    if (n % 5 === 0) extra.push({ x: s.x, y: .06, z: s.z, s: 5 + s.r * 6, sy: .02, c: 0xff7a1a });
    else rocks.push({ x: s.x, y: 2 + s.r * 3, z: s.z, s: 2 + s.r * 3, sy: 1.8 + s.r, ry: s.r * 7, c: [0x2f2a2c, 0x4a3b3a, 0x3a2f33][n % 3] });
  });
  if (trunks.length) world.add(inst(new THREE.CylinderGeometry(.8, 1, .9, 7), 0xffffff, trunks));
  if (crowns.length) world.add(inst(i === 1 ? new THREE.SphereGeometry(1, 9, 7) : new THREE.SphereGeometry(1, 9, 7), 0xffffff, crowns));
  if (rocks.length) world.add(inst(i === 2 ? new THREE.ConeGeometry(1, 2, 5) : new THREE.DodecahedronGeometry(1, 0), 0xffffff, rocks));
  if (extra.length) world.add(inst(i === 0 ? new THREE.SphereGeometry(1, 10, 8) : new THREE.CylinderGeometry(1, 1, 1, 14), 0xffffff, extra));
  if (i === 2) { const v = add(world, new THREE.ConeGeometry(55, 70, 14), 0x3a2f33, 0, 35, 0); void v; add(world, new THREE.CylinderGeometry(14, 14, 3, 14), 0xff6a1a, 0, 69, 0); } // the volcano in the middle
  buildBoxes();
}

// ---- power-up boxes ----
type Item = 'rocket' | 'boost' | 'shield';
const ICON: Record<Item, string> = { rocket: '🚀', boost: '⚡', shield: '🛡️' };
let boxes: { mesh: THREE.Mesh; x: number; z: number; t: number }[] = [];
function buildBoxes() {
  boxes = [];
  for (let k = 0; k < 8; k++) for (const lane of [-4.5, 0, 4.5]) {
    const j = (k * 50 + 30) % N, x = track.x[j] - track.tz[j] * lane, z = track.z[j] + track.tx[j] * lane;
    const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshLambertMaterial({ color: 0xffc400, emissive: 0xff9000, emissiveIntensity: .6 }));
    m.position.set(x, 2, z); world.add(m); boxes.push({ mesh: m, x, z, t: 0 });
  }
}

// ---- cars ----
type Car = {
  g: THREE.Group; wheels: THREE.Object3D[]; front: THREE.Object3D[]; flame: THREE.Mesh; bubble: THREE.Mesh;
  x: number; z: number; a: number; v: number; idx: number; lap: number; prog: number; lane: number; skill: number; player: boolean;
  item: Item | null; aiT: number; boostT: number; shieldT: number; spinT: number; fin: number; steer: number;
};
let cars: Car[] = [], player: Car, trackIdx = 0, driverIdx = 0;
const projectiles: { mesh: THREE.Mesh; x: number; z: number; a: number; target: Car | null; life: number; from: Car }[] = [];
function makeCar(paint: number, driver: number, isPlayer: boolean): Car {
  const b = buildBuggy(paint, driver); b.group.scale.setScalar(1.35);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(.5, 2.4, 8).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa020 })); flame.position.set(-3.1, 1.3, 0); flame.visible = false; b.group.add(flame);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10), new THREE.MeshLambertMaterial({ color: 0x8fe0ff, transparent: true, opacity: .32 })); bubble.position.y = 1.8; bubble.visible = false; b.group.add(bubble);
  world.add(b.group);
  return { g: b.group, wheels: b.wheels, front: b.front, flame, bubble, x: 0, z: 0, a: 0, v: 0, idx: 0, lap: -1, prog: 0, lane: 0, skill: .9 + Math.random() * .07, player: isPlayer, item: null, aiT: 0, boostT: 0, shieldT: 0, spinT: 0, fin: 0, steer: 0 };
}

// ---- race state ----
let phase: 'pick' | 'count' | 'race' = 'pick', countT = 0, time = 0, finished = 0, endT = 0, shownRank = 0, shownLap = '';
const held = new Map<number, -1 | 1>();
let turboCharges = 2, turboT = 0;

function startRace(t: number, d: number) {
  trackIdx = t; driverIdx = d; audio(); startEngine();
  buildWorld(t); cars = []; projectiles.length = 0; finished = 0; endT = 0; shownRank = 0; shownLap = ''; turboCharges = 2; turboT = 0;
  const others = [0, 1, 2, 3, 4, 5].filter(n => n !== d).sort(() => Math.random() - .5).slice(0, 3);
  [others[0], others[1], d, others[2]].forEach((dr, slot) => {
    const c = makeCar(PAINT[dr], dr, slot === 2), row = slot >> 1, side = slot % 2 ? -1 : 1, j = N - 5 - row * 3; // grid behind the line
    c.idx = j; c.lane = side * 3.4; c.x = track.x[j] - track.tz[j] * c.lane; c.z = track.z[j] + track.tx[j] * c.lane; c.a = Math.atan2(track.tz[j], track.tx[j]);
    c.prog = -N + j; if (c.player) player = c; cars.push(c);
  });
  phase = 'count'; countT = 3.2; time = 0;
  $('pick').hidden = $('box').hidden = $('end').hidden = true; $('hud').hidden = false; $('item').hidden = true; $('big').textContent = '3️⃣';
  camera.position.set(player.x - Math.cos(player.a) * 12, 6, player.z - Math.sin(player.a) * 12); camAng = player.a;
}
let camAng = 0;

function useItem(c: Car) {
  if (!c.item) return; const it = c.item; c.item = null;
  if (c.player) $('item').hidden = true;
  if (it === 'boost') { c.boostT = 1.8; tone(300, .5, 'sawtooth', .08, 0, 500); }
  else if (it === 'shield') { c.shieldT = 7; tone(500, .4, 'sine', .08, 0, 400); }
  else {
    const ahead = cars.filter(o => o !== c && o.prog > c.prog).sort((p, q) => p.prog - q.prog)[0] ?? null;
    const m = new THREE.Mesh(new THREE.ConeGeometry(.5, 2.2, 8).rotateZ(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xff3030, emissive: 0xff3030, emissiveIntensity: .5 }));
    world.add(m); projectiles.push({ mesh: m, x: c.x + Math.cos(c.a) * 3, z: c.z + Math.sin(c.a) * 3, a: c.a, target: ahead, life: 4, from: c });
    tone(900, .45, 'sawtooth', .07, 0, -700);
  }
}
function hit(c: Car) {
  if (c.shieldT > 0) { c.shieldT = 0; tone(700, .25, 'sine', .1, 0, 500); return; }
  c.spinT = 1.2; c.v *= .3; tone(200, .6, 'square', .08, 0, -120);
}

function stepCar(c: Car, dt: number) {
  const T = track;
  let best = c.idx, bd = 1e9;
  for (let o = -20; o <= 20; o++) { const k = (c.idx + o + N) % N, dx = c.x - T.x[k], dz = c.z - T.z[k], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = k; } }
  if (c.idx > N * .75 && best < N * .25) c.lap++; else if (c.idx < N * .25 && best > N * .75) c.lap--;
  c.idx = best; c.prog = c.lap * N + best;
  if (c.lap >= LAPS && !c.fin) { c.fin = ++finished; if (c.player) { endT = 1.4; tone(523, .2, 'triangle', .1); tone(659, .2, 'triangle', .1, .2); tone(784, .4, 'triangle', .1, .4); } }
  let steer = 0;
  if (phase === 'race') {
    if (c.player && !c.fin) steer = Math.sign([...held.values()].reduce((a, b) => a + b, 0));
    else { // computers, and your own buggy once you've finished, follow the road
      const k = (c.idx + 8) % N, tx = T.x[k] - T.tz[k] * c.lane, tz = T.z[k] + T.tx[k] * c.lane;
      steer = clamp(turnTo(c.a, Math.atan2(tz - c.z, tx - c.x)) * 2.5, -1, 1);
      if (!c.player && c.item) { c.aiT -= dt; if (c.aiT <= 0) useItem(c); }
    }
  }
  c.steer += (steer - c.steer) * Math.min(1, dt * 10);
  const fast = c.boostT > 0 ? 1.65 : 1; let target = 0;
  if (phase === 'race') {
    if (c.player) target = CRUISE * fast;
    else { const gap = player.prog - c.prog; target = CRUISE * c.skill * (gap > 16 ? 1.12 : gap < -6 ? .85 : 1) * fast; } // stay close to the player either way
    if (c.spinT > 0) target = 5;
    if (c.fin && c.player) target = CRUISE * .8;
  }
  c.v += (target - c.v) * Math.min(1, dt * (target > c.v ? 1.6 : 3));
  c.a += c.steer * RATE * dt * (.35 + .65 * Math.min(1, c.v / 18));
  c.x += Math.cos(c.a) * c.v * dt; c.z += Math.sin(c.a) * c.v * dt;
  // soft walls: never off the road, never stuck
  const nx = -T.tz[c.idx], nz = T.tx[c.idx], off = (c.x - T.x[c.idx]) * nx + (c.z - T.z[c.idx]) * nz, lim = HALF - 1.5;
  if (Math.abs(off) > lim) {
    const ex = off - Math.sign(off) * lim; c.x -= nx * ex; c.z -= nz * ex; c.v *= 1 - Math.min(.9, dt * 2);
    c.a += turnTo(c.a, Math.atan2(T.tz[c.idx], T.tx[c.idx])) * Math.min(1, dt * 4);
  }
  if (c.boostT > 0) c.boostT -= dt; if (c.shieldT > 0) c.shieldT -= dt;
  let spin = 0; if (c.spinT > 0) { c.spinT -= dt; spin = (1 - Math.max(0, c.spinT) / 1.2) * Math.PI * 4; }
  c.g.position.set(c.x, Math.sin(time * 9 + c.lane) * .05 * Math.min(1, c.v / 10), c.z); c.g.rotation.set(0, -c.a + spin, 0);
  for (const w of c.wheels) w.rotation.z -= c.v * dt / .86; for (const f of c.front) f.rotation.y = -c.steer * .45;
  c.flame.visible = c.boostT > 0; c.flame.scale.x = .8 + Math.random() * .5; c.bubble.visible = c.shieldT > 0;
}

function update(dt: number) {
  time += dt;
  if (phase === 'count') {
    countT -= dt; const n = Math.ceil(countT);
    const t = n >= 3 ? '3️⃣' : n === 2 ? '2️⃣' : n === 1 ? '1️⃣' : '🏁';
    if ($('big').textContent !== t) { $('big').textContent = t; tone(n > 0 ? 440 : 880, n > 0 ? .2 : .5, 'square', .07); }
    if (countT <= 0) { phase = 'race'; setTimeout(() => { if (phase === 'race') $('big').textContent = ''; }, 900); }
  }
  turboT += dt; if (turboT >= 6 && turboCharges < 2) { turboT = 0; turboCharges++; }
  if (turboCharges >= 2) turboT = 0;
  for (const c of cars) stepCar(c, dt);
  // cars push each other apart, softly
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d < 4.4 && d > .01) { const p = (4.4 - d) / 2; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p; }
  }
  // power-up boxes
  for (const b of boxes) {
    b.mesh.rotation.y += dt * 2; b.mesh.rotation.x += dt; b.mesh.position.y = 2 + Math.sin(time * 3 + b.x) * .3;
    if (b.t > 0) { b.t -= dt; b.mesh.visible = b.t <= 0; continue; }
    for (const c of cars) if (!c.item && Math.hypot(c.x - b.x, c.z - b.z) < 3) {
      c.item = (['rocket', 'boost', 'shield'] as Item[])[Math.floor(Math.random() * 3)]; c.aiT = 1.5 + Math.random() * 3; b.t = 5; b.mesh.visible = false;
      if (c.player) { $('item').textContent = ICON[c.item]; $('item').hidden = false; tone(660, .15, 'triangle', .09); tone(990, .2, 'triangle', .09, .12); }
      break;
    }
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt;
    if (p.target) p.a += turnTo(p.a, Math.atan2(p.target.z - p.z, p.target.x - p.x)) * Math.min(1, dt * 5);
    p.x += Math.cos(p.a) * 75 * dt; p.z += Math.sin(p.a) * 75 * dt; p.mesh.position.set(p.x, 1.6, p.z); p.mesh.rotation.y = -p.a;
    if (p.target && Math.hypot(p.target.x - p.x, p.target.z - p.z) < 2.8) { hit(p.target); p.life = 0; }
    if (p.life <= 0) { world.remove(p.mesh); projectiles.splice(i, 1); }
  }
  // chase camera
  camAng += turnTo(camAng, player.a) * Math.min(1, dt * 3);
  const want = new THREE.Vector3(player.x - Math.cos(camAng) * 12, 6 + player.v * .03, player.z - Math.sin(camAng) * 12);
  camera.position.lerp(want, Math.min(1, dt * 5)); camera.lookAt(player.x + Math.cos(camAng) * 7, 1.6, player.z + Math.sin(camAng) * 7);
  camera.fov += ((62 + (player.boostT > 0 ? 12 : 0)) - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
  if (engine) { engine.o.frequency.value = 55 + player.v * 3.2 + (player.boostT > 0 ? 40 : 0); engine.g.gain.value = phase === 'pick' ? 0 : .018; }
  // hud
  const order = [...cars].sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog)), rank = order.indexOf(player) + 1;
  if (rank !== shownRank) { shownRank = rank; $('place').textContent = ['', '🥇', '🥈', '🥉', '4️⃣'][rank]; }
  const lapTxt = '🏁 ' + clamp(player.lap + 1, 1, LAPS) + '/' + LAPS; if (lapTxt !== shownLap) { shownLap = lapTxt; $('lap').textContent = lapTxt; }
  $('turbo').textContent = '🔥' + (turboCharges > 0 ? ' ' + '•'.repeat(turboCharges) : ''); $('turbo').style.opacity = turboCharges > 0 ? '1' : '.5';
  if (endT > 0) { endT -= dt; if (endT <= 0) showEnd(); }
}
function showEnd() {
  $('medal').textContent = ['', '🥇', '🥈', '🥉'][player.fin] ?? '🐚'; $('end').hidden = false;
  $('end').querySelectorAll('.conf').forEach(e => e.remove());
  for (let i = 0; i < 26; i++) { const s = document.createElement('span'); s.className = 'conf'; s.textContent = ['🎉', '⭐', '🎊', '✨'][i % 4]; s.style.left = (i * 4 + Math.random() * 3) + '%'; s.style.animationDelay = (-Math.random() * 3) + 's'; $('end').append(s); }
  focusCard($('again'));
}

// ---- controls ----
for (const [id, dir] of [['left', -1], ['right', 1]] as const) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { held.set(e.pointerId, dir); b.classList.add('on'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, e => { held.delete((e as PointerEvent).pointerId); b.classList.remove('on'); });
}
function turbo() { if (phase !== 'race' || turboCharges < 1 || player.boostT > 0.6) return; turboCharges--; turboT = 0; player.boostT = 1.3; tone(300, .5, 'sawtooth', .08, 0, 500); }
$('turbo').addEventListener('pointerdown', turbo);
$('item').addEventListener('pointerdown', () => { if (phase === 'race') useItem(player); });
$('again').addEventListener('click', () => startRace(trackIdx, driverIdx));
let homeTimer = 0;
function toPick() { stopEngine(); phase = 'pick'; held.clear(); $('hud').hidden = true; $('end').hidden = true; $('box').hidden = false; showPick('buggy'); }
$('home').addEventListener('pointerdown', () => { homeTimer = window.setTimeout(toPick, 900); $('home').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('home').addEventListener(n, () => { clearTimeout(homeTimer); $('home').classList.remove('on'); });
$('box').addEventListener('click', () => { location.href = '../index.html'; });
addEventListener('contextmenu', e => e.preventDefault());

// ---- picker: first the track, then the buggy ----
function showPick(stage: 'track' | 'buggy') {
  const row = $('pick'); row.replaceChildren(); row.hidden = false; $('box').hidden = false;
  const list = stage === 'track' ? THEMES.map(t => ({ icon: t.icon, name: t.name, bg: '#' + t.ground.toString(16).padStart(6, '0'), dark: t.id !== 'beach' })) : DRIVERS.map((d, i) => ({ icon: d.icon, name: d.name, bg: '#' + PAINT[i].toString(16).padStart(6, '0'), dark: true }));
  list.forEach((it, i) => {
    const b = document.createElement('button'), ic = document.createElement('i'); ic.textContent = it.icon; b.append(ic, it.name); b.style.background = it.bg;
    if (it.dark) b.style.color = '#fff';
    b.addEventListener('click', () => { if (stage === 'track') { trackIdx = i; showPick('buggy'); } else startRace(trackIdx, i); });
    row.append(b);
  });
  row.scrollLeft = 0; focusCard(row.firstElementChild as HTMLElement);
}
function focusCard(b: HTMLElement | null) {
  if (!b) return; b.focus({ preventScroll: true });
  const row = $('pick'); if (b.parentElement === row) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
}
function moveFocus(dx: number) {
  const list = [...document.querySelectorAll<HTMLElement>('#pick button, #box')].filter(b => !b.closest('[hidden]') && !b.hidden), i = list.indexOf(document.activeElement as HTMLElement);
  if (i < 0) { focusCard(list[0]); return; } focusCard(list[clamp(i + dx, 0, list.length - 1)] ?? null);
}
const down = new Set<string>();
addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') { // hold to leave: back to the picker, or to the toy box from the picker
    if (rep) return;
    if (phase !== 'pick') $('home').dispatchEvent(new PointerEvent('pointerdown'));
    else { $('box').classList.add('on'); homeTimer = window.setTimeout(() => { location.href = '../index.html'; }, 900); }
    return;
  }
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[e.key];
  if (d === undefined && e.key !== 'Enter' && e.key !== ' ') return;
  if (phase === 'pick' || !$('end').hidden) { if (d) { e.preventDefault(); moveFocus(d); } else if (!document.activeElement || document.activeElement === document.body) { e.preventDefault(); moveFocus(1); } return; }
  e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur();
  if (e.key === 'ArrowLeft') held.set(-10, -1); else if (e.key === 'ArrowRight') held.set(-11, 1);
  else if (rep) return;
  else if (e.key === 'ArrowUp') turbo(); // up: turbo
  else if (e.key === 'Enter' || e.key === ' ') useItem(player); // OK: power-up
});
addEventListener('keyup', e => {
  down.delete(e.key);
  if (e.key === 'ArrowLeft') held.delete(-10); if (e.key === 'ArrowRight') held.delete(-11);
  if (e.key === 'Escape') { $('home').dispatchEvent(new PointerEvent('pointerup')); clearTimeout(homeTimer); $('box').classList.remove('on'); }
});

// ---- loop ----
let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
  if (phase !== 'pick') { update(dt); renderer.render(scene, camera); }
});
scene.background = new THREE.Color(0x8fd3ff);
void mat; showPick('track');
const auto = /race=(\d),(\d)/.exec(location.hash); if (auto) startRace(+auto[1], +auto[2]); // #race=track,buggy starts straight away (for testing)
(window as any).__buggy = { held, track: () => track, player: () => player, boxes: () => boxes, update, startRace, cars: () => cars, render: () => renderer.render(scene, camera), stop: () => renderer.setAnimationLoop(null), phase: () => phase, camera };
