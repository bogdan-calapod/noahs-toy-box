import * as THREE from 'three';
import { SHIPS, TRAFFIC, loaded, model, makeShip, makeCargo, rowAnim } from './ships';
import { Island, Port, makeIsland, makePort, buoys, seaTexture, rng } from './world';
import { Weather } from './weather';
import { Smoke } from './smoke';
import { Home, makeHome, GROUND } from './home';
import { buildCar, buildTrailer, HITCH } from './car';
import { Waves, addHeadlight, lampMat, beamMat, foamTexture } from './waves';

const TV = localStorage.tv === '1'; // set by the launcher on Android TV
const $ = (id: string) => document.getElementById(id)!;
const canvas = $('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3ff); scene.fog = new THREE.Fog(0x8fd3ff, 90, 230);
const lights = () => { const sun = new THREE.DirectionalLight(0xfff2d0, 1.6); sun.position.set(3, 6, 4); return [new THREE.HemisphereLight(0xffffff, 0x557799, 2), sun]; };
const [hemi, sun] = lights() as [THREE.HemisphereLight, THREE.DirectionalLight];
scene.add(hemi, sun);
const camera = new THREE.PerspectiveCamera(50, 1, 1, 500);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const SEA = 600, TILE = 24, seaTex = seaTexture();
seaTex.repeat.set(SEA / TILE, SEA / TILE);
const waves = new Waves(SEA / 2 * 1.1, TV ? 48 : 64, TV ? 32 : 42, SEA, TV ? 2 : 1);
const sea = new THREE.Mesh(waves.geometry, new THREE.MeshLambertMaterial({ map: seaTex, vertexColors: true }));
sea.frustumCulled = false; scene.add(sea);
// foam on the wave tips: a see-through copy of the sea, lit by nothing, whose alpha is the foam strength at each vertex
const FOAM = 60, foamTex = foamTexture(); foamTex.repeat.set(SEA / FOAM, SEA / FOAM);
const foam = new THREE.Mesh(waves.foamGeometry, new THREE.MeshBasicMaterial({ map: foamTex, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
foam.frustumCulled = false; foam.visible = false; foam.renderOrder = 1; scene.add(foam);
let seaDrift = 0;

// ---- sound (synth) ----
let ac: AudioContext | null = null;
// One audio context for everything. It is created in a button press (starting a game) so it is allowed to run,
// and it is woken again on every press, in case the browser put it to sleep.
const audio = () => { ac ??= new AudioContext(); if (ac.state !== 'running') void ac.resume().catch(() => {}); return ac; };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (ac && ac.state !== 'running') void ac.resume().catch(() => {}); }, true);
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  const a = audio();
  const go = () => { // a sleeping context has no clock yet: wait until it is running, then schedule
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .05);
    g.gain.setValueAtTime(vol, t + dur * .75); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
  };
  if (a.state === 'running') go(); else void a.resume().then(go, () => {});
}
const weather = new Weather(scene, camera, hemi, sun, sea.material as THREE.MeshLambertMaterial, TV, audio);
document.addEventListener('visibilitychange', () => {
  if (ac) void (document.hidden ? ac.suspend() : ac.resume());
  if (document.hidden) music.pause(); else if (playing) void music.play();
});

// the whole 80 minute track, streamed from its own file; plays while at sea and resumes where it stopped
const music = new Audio('music.mp3');
music.loop = true; music.volume = .3;

// ---- world ----
const world = new THREE.Group(); scene.add(world);
let ports: Port[] = [], seed = 1;
let lamps: THREE.Object3D[] = [], lampK = -1, lampsOn: boolean | null = null; // headlights: on in storms unless the phone's button says otherwise
const chunks = new Map<string, { group: THREE.Group; islands: Island[] }>();
const CHUNK = 110;

function newWorld() {
  world.clear(); chunks.clear();
  seed = Math.random() * 1e9 | 0;
  const rand = rng(seed), a = rand() * Math.PI * 2, d = 150 + rand() * 60;
  const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
  // piers face each other, give or take, so the way in is open
  ports = [makePort(0, 0, a + (rand() - .5), 0xe5533c, rand), makePort(bx, bz, a + Math.PI + (rand() - .5), 0x2f62c4, rand)];
  for (const p of ports) world.add(p.group, buoys(p));
  // the home island lies off to the side of the route, its ramp facing the first port
  const ha = a + (rand() < .5 ? 1 : -1) * Math.PI / 2, hx = ports[0].x + Math.cos(ha) * 150, hz = ports[0].z + Math.sin(ha) * 150;
  home = makeHome(hx, hz, Math.atan2(ports[0].z - hz, ports[0].x - hx), rand); world.add(home.group);
}

// scenery islands appear around the ship as it goes, the same ones every time you come back
function updateChunks(x: number, z: number) {
  const cx = Math.round(x / CHUNK), cz = Math.round(z / CHUNK);
  for (let i = cx - 2; i <= cx + 2; i++) for (let j = cz - 2; j <= cz + 2; j++) {
    const key = `${i},${j}`; if (chunks.has(key)) continue;
    const rand = rng(seed ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663)), group = new THREE.Group(), islands: Island[] = [];
    const s = { x: (i + rand() * .6 - .3) * CHUNK, z: (j + rand() * .6 - .3) * CHUNK, r: 6 + rand() * 9 };
    const clear = ports.every(p => Math.hypot(p.x - s.x, p.z - s.z) > 60) && lineDistance(s.x, s.z) > s.r + 16 && Math.hypot(home.x - s.x, home.z - s.z) > home.r + s.r + 25;
    if (rand() < .75 && clear) { islands.push(s); group.add(makeIsland(s, rand)); }
    world.add(group); chunks.set(key, { group, islands });
  }
  for (const [key, c] of chunks) {
    const [i, j] = key.split(',').map(Number);
    if (Math.abs(i - cx) > 3 || Math.abs(j - cz) > 3) { world.remove(c.group); chunks.delete(key); }
  }
}
/** Distance to the straight route between the two ports, which is kept free. */
function lineDistance(x: number, z: number) {
  const [a, b] = ports, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
const islandsNear = () => [...ports, home, ...[...chunks.values()].flatMap(c => c.islands)];

// ---- ships ----
let spec = SHIPS[0], ship: ReturnType<typeof makeShip>; // built once a ship is picked, after the models load
const me = { x: 0, z: 0, a: 0, v: 0, going: false };
let cargo: THREE.Group[] = [], others: { group: THREE.Group; a: number; v: number; r: number; liner: number; sunk: number }[] = [];
let load: { t: number; unload: boolean; port: Port; crates: THREE.Group[] } | null = null;
let served: Port | null = null, playing = false, dest = 0, time = 0;
// funnel smoke on the big liners, and a sinking if the player rams another boat
const smoke = new Smoke(scene, TV ? 40 : 90);
const FUNNELS = [-3.5, 3]; // along the ocean liner model, in model units; the stacks rise to about 7.4
const LINER_SCALE = { liner: .45, cruise: .7 } as const;
let curShip = 0, sunk = 0, puffT = 0, myR = 3;
// every game starts on the home island: drive the car and trailer along the road to the ramp, launch the boat, then sail
let mode: 'drive' | 'sail' = 'sail', home: Home;
let carObj: ReturnType<typeof buildCar>, trailerObj: ReturnType<typeof buildTrailer>, boatLen = 8, boatLift = 0;
const hitchAt = { x: 0, z: 0 }, CAR = { speed: 11, turn: 1.6 }, parked = { x: 0, z: 0, a: 0 }; // parked: where the car waits while the boat is out
const nearRamp = () => { const L = home.launch(boatLen); return Math.hypot(me.x - L.x, me.z - L.z) < 14 + boatLen * .5; };
/** Back on the trailer: the boat (with any cargo) vanishes from the water and sits on the trailer again, and you drive the car. */
function retrieve() {
  if (mode !== 'sail' || sunk || load || !nearRamp()) return;
  for (let i = 0; i < 18; i++) smoke.emit(new THREE.Vector3(me.x + (Math.random() - .5) * boatLen, .2, me.z + (Math.random() - .5) * boatLen), { color: 0xffffff, size: .9, rise: 4, life: 1.4, grow: 1.2, alpha: .75, wind: [0, 0] });
  world.remove(ship.group); trailerObj.group.add(ship.group);
  ship.group.position.set(trailerObj.boatX, trailerObj.top + boatLift, 0); ship.group.rotation.set(0, 0, 0);
  Object.assign(me, parked, { v: 0, going: false }); mode = 'drive'; $('go').textContent = '▶️'; $('cargo').hidden = true;
  tone(180, .25, 'sine', .12); tone(260, .5, 'sine', .1, .1);
}
function launch() {
  if (mode !== 'drive' || sunk) return;
  const L = home.launch(boatLen); Object.assign(parked, { x: me.x, z: me.z, a: me.a });
  trailerObj.group.remove(ship.group); world.add(ship.group); // the boat leaves the trailer, which stays parked on the ramp
  Object.assign(me, { x: L.x, z: L.z, a: L.a, v: 0, going: false }); mode = 'sail'; $('go').textContent = '▶️'; $('cargo').hidden = true;
  for (let i = 0; i < 18; i++) smoke.emit(new THREE.Vector3(L.x + (Math.random() - .5) * boatLen, .2, L.z + (Math.random() - .5) * boatLen), { color: 0xffffff, size: .9, rise: 4, life: 1.4, grow: 1.2, alpha: .75, wind: [0, 0] });
  tone(260, .25, 'sine', .12); tone(180, .5, 'sine', .1, .1);
}
const funnel = new THREE.Vector3();
function emitFunnels(g: THREE.Object3D, scale: number, busy: boolean) {
  for (const z of FUNNELS) {
    funnel.set(z * scale, 7.4 * scale, 0); g.localToWorld(funnel);
    smoke.emit(funnel, { size: scale * 1.3, rise: busy ? 3.2 : 2, life: busy ? 2.8 : 2.2, grow: 2.6, alpha: busy ? .28 : .18, color: busy ? 0x8c8c8c : 0xdcdcdc });
  }
}
const radius = (g: THREE.Object3D) => Math.max(1, new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).x * .35);
function sink() {
  sunk = .001; me.going = false; held.clear(); load = null; $('cargo').hidden = true;
  tone(190, .9, 'sine', .16); tone(120, 1.4, 'sine', .16, .35); tone(70, 1.6, 'triangle', .14, .8);
}

function place(o: { group: THREE.Group; a: number }, initial: boolean) {
  let a = 0, x = 0, z = 0;
  for (let t = 0; t < 12; t++) { // not on dry land
    a = Math.random() * Math.PI * 2; const d = initial ? 30 + Math.random() * 100 : 140;
    x = me.x + Math.cos(a) * d; z = me.z + Math.sin(a) * d;
    if (islandsNear().every(i => Math.hypot(x - i.x, z - i.z) > i.r + 12)) break;
  }
  o.group.position.set(x, 0, z);
  o.a = a + Math.PI + (Math.random() - .5) * 1.6;
}

function start(i: number) {
  audio(); // the press that starts a game is allowed to start the sound
  spec = SHIPS[i]; curShip = i; sunk = 0; smoke.clear(); newWorld();
  lamps = []; lampK = -1; lampsOn = null;
  ship = makeShip(spec.kind); myR = radius(ship.group);
  const bb = new THREE.Box3().setFromObject(ship.group), size = bb.getSize(new THREE.Vector3()); boatLen = size.x; boatLift = -bb.min.y;
  addHeadlight(ship.group, lamps);
  carObj = buildCar(); trailerObj = buildTrailer(size.x, size.z); world.add(carObj.group, trailerObj.group);
  trailerObj.group.add(ship.group); ship.group.position.set(trailerObj.boatX, trailerObj.top + boatLift, 0); ship.group.rotation.set(0, 0, 0); // the boat rides the trailer
  const st = home.start(); mode = 'drive';
  Object.assign(me, { x: st.x, z: st.z, a: st.a, v: 0, going: false });
  hitchAt.x = me.x - Math.cos(me.a) * (HITCH + trailerObj.La); hitchAt.z = me.z - Math.sin(me.a) * (HITCH + trailerObj.La); // where the trailer's axle is
  cargo = []; load = null; served = null; dest = 0;
  others = Array.from({ length: 10 }, (_, n) => {
    const [name, scale] = TRAFFIC[(n + seed) % TRAFFIC.length];
    const g = model(name, scale), o = { group: g, a: 0, v: 3 + Math.random() * 3, r: radius(g), liner: name === 'ship-ocean-liner' ? scale : 0, sunk: 0 };
    addHeadlight(o.group, lamps); place(o, true); world.add(o.group); return o;
  });
  wake.forEach(w => { w.life = 0; w.mesh.visible = false; world.add(w.mesh); });
  updateChunks(me.x, me.z); playing = true;
  void music.play(); weather.reset(); $('weather').textContent = weather.icon(); $('weather').classList.add('auto');
  $('pick').hidden = $('box').hidden = true; $('hud').hidden = false; $('go').textContent = '▶️';
  const k0 = Math.max(1, boatLen / 14); camera.position.set(me.x - Math.cos(me.a) * 22 * k0, 17 * k0, me.z - Math.sin(me.a) * 22 * k0);
}

const wake = Array.from({ length: 30 }, () => {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(.6, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  mesh.visible = false; return { mesh, life: 0 };
});
let wakeNext = 0, wakeT = 0;

// ---- cargo ----
const portHere = () => ports.find(p => Math.hypot(p.dock.x - me.x, p.dock.z - me.z) < 9) ?? null;
function startCargo() {
  if (mode === 'drive') { launch(); return; }
  if (nearRamp()) { retrieve(); return; }
  const port = portHere(); if (!port || load || sunk) return;
  const unload = cargo.length > 0;
  me.going = false; me.v = 0; $('go').textContent = '▶️';
  const crates = unload ? cargo : ship.deck.map((_, i) => { const c = makeCargo(spec.kind, i); c.visible = false; world.add(c); return c; });
  if (unload) for (const c of crates) world.attach(c);
  load = { t: 0, unload, port, crates };
}
const EACH = .55;
function updateCargo(dt: number) {
  const l = load!, before = Math.floor(l.t / EACH); l.t += dt;
  const n = l.crates.length;
  for (let i = 0; i < n; i++) {
    const c = l.crates[l.unload ? n - 1 - i : i], k = Math.max(0, Math.min(1, l.t / EACH - i));
    if (k <= 0) continue;
    const slot = ship.group.localToWorld(ship.deck[l.unload ? n - 1 - i : i].clone());
    const shore = l.port.pier.clone().setY(1.5);
    const [from, to] = l.unload ? [slot, shore] : [shore, slot];
    c.visible = !(l.unload && k >= 1);
    c.position.lerpVectors(from, to, k); c.position.y += Math.sin(k * Math.PI) * 4;
    c.rotation.y = -me.a;
  }
  if (Math.floor(l.t / EACH) > before && before < n) tone(330 + before * 40, .15, 'square', .06);
  if (l.t < n * EACH) return;
  if (l.unload) { for (const c of l.crates) world.remove(c); cargo = []; }
  else { for (const c of l.crates) ship.group.attach(c); cargo = l.crates; }
  [523, 659, 784].forEach((f, i) => tone(f, .25, 'triangle', .12, i * .12));
  served = l.port; dest = ports.indexOf(l.port) ^ 1; load = null;
}

// ---- controls ----
const held = new Map<number, -1 | 1>();
for (const [id, dir] of [['left', -1], ['right', 1]] as const) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { held.set(e.pointerId, dir); b.classList.add('on'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, e => { held.delete((e as PointerEvent).pointerId); b.classList.remove('on'); });
}
$('go').addEventListener('pointerdown', () => { if (load || sunk) return; me.going = !me.going; $('go').textContent = me.going ? '⏹️' : '▶️'; });
$('horn').addEventListener('pointerdown', () => { if (mode === 'drive') { tone(420, .2, 'square', .07); tone(530, .25, 'square', .06, .25); return; } tone(spec.horn, 1.1, 'sawtooth', .12); tone(spec.horn * 1.26, 1.1, 'sawtooth', .08); });
$('cargo').addEventListener('pointerdown', startCargo);
// auto -> sun -> rain -> storm -> auto; the corner mark shows automatic
const cycleWeather = () => { $('weather').classList.toggle('auto', weather.cycle() === 'auto'); $('weather').textContent = weather.icon(); };
$('weather').addEventListener('pointerdown', cycleWeather);
$('lamp').addEventListener('pointerdown', () => { lampsOn = lampK <= 0; }); // toggles whatever the lights are doing now
if (TV) $('lamp').hidden = true; // phone only
if (TV) $('horn').hidden = true; // on TV the remote's OK does the weather (tap) and the horn (hold)
let homeTimer = 0;
function toPick() { playing = false; music.pause(); weather.silence(); held.clear(); $('hud').hidden = true; $('pick').hidden = $('box').hidden = false; }
$('home').addEventListener('pointerdown', () => { homeTimer = window.setTimeout(toPick, 900); $('home').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('home').addEventListener(n, () => { clearTimeout(homeTimer); $('home').classList.remove('on'); });
$('box').addEventListener('click', () => { location.href = '../index.html'; });
addEventListener('contextmenu', e => e.preventDefault());

// ---- remote (TV): arrows steer or move a ring between cards, OK picks, holding Back/Escape leaves ----
const goBtn = () => $('go').dispatchEvent(new PointerEvent('pointerdown'));
const hornBtn = () => $('horn').dispatchEvent(new PointerEvent('pointerdown'));
// phone: arrow buttons scroll the ship row (hidden on TV, where the remote does it)
for (const [id, dir] of [['pl', -1], ['pr', 1]] as const) {
  if (TV) $(id).hidden = true;
  $(id).addEventListener('click', () => { const row = $('pick'); row.scrollLeft += dir * row.clientWidth * .6; });
}
// focus a card and scroll it to the middle of the row (old TV WebViews don't always scroll on focus)
function focusCard(b: HTMLElement | null | undefined) {
  if (!b) return;
  b.focus({ preventScroll: true });
  const row = $('pick');
  if (b.parentElement === row) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
}
function moveFocus(dx: number, dy: number) {
  const list = [...document.querySelectorAll<HTMLButtonElement>('#pick button, #box')].filter(b => !b.closest('[hidden]') && !b.hidden);
  const f = list.find(b => b === document.activeElement);
  if (!f) { focusCard(list[0]); return; }
  const r = f.getBoundingClientRect(); let best: HTMLElement | null = null, bs = 1e9;
  for (const b of list) {
    if (b === f) continue;
    const q = b.getBoundingClientRect(), vx = q.x + q.width / 2 - r.x - r.width / 2, vy = q.y + q.height / 2 - r.y - r.height / 2;
    const along = vx * dx + vy * dy; if (along <= 1) continue;
    const sc = along + 2 * Math.abs(vx * dy - vy * dx); if (sc < bs) { bs = sc; best = b; }
  }
  focusCard(best);
}
// A held remote key must act once. Some TV WebViews don't flag repeats, so remember which keys are already down.
const down = new Set<string>();
addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') { // hold to leave: back to the ships, or to the toy box from the ship picker
    if (rep) return;
    if (playing) $('home').dispatchEvent(new PointerEvent('pointerdown'));
    else { $('box').classList.add('on'); homeTimer = window.setTimeout(() => { location.href = '../index.html'; }, 900); }
    return;
  }
  if (e.key === 'w' && playing && !TV) { if (!rep) cycleWeather(); return; } // the Android shell sends 'w' for a few spare remote keys
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d && e.key !== 'Enter' && e.key !== ' ') return;
  if (!playing) { if (d) { e.preventDefault(); moveFocus(d[0], d[1]); } else if (!document.activeElement || document.activeElement === document.body) { e.preventDefault(); moveFocus(1, 0); } return; }
  e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur();
  if (e.key === 'ArrowLeft') held.set(-10, -1); else if (e.key === 'ArrowRight') held.set(-11, 1);
  else if (rep) return;
  else if (d && d[1] < 0) goBtn(); // up: go/stop
  else if (d) { if (!$('cargo').hidden) startCargo(); } // down: load/unload
  else if (TV) { okFired = false; clearTimeout(okTimer); okTimer = window.setTimeout(() => { okFired = true; hornBtn(); }, 450); } // OK: tap = weather, hold = horn
  else hornBtn(); // OK: horn
});
let okTimer = 0, okFired = false;
addEventListener('keyup', e => {
  down.delete(e.key);
  if (TV && playing && (e.key === 'Enter' || e.key === ' ')) { clearTimeout(okTimer); if (!okFired) cycleWeather(); okFired = false; }
  if (e.key === 'ArrowLeft') held.delete(-10); if (e.key === 'ArrowRight') held.delete(-11);
  if (e.key === 'Escape') { $('home').dispatchEvent(new PointerEvent('pointerup')); clearTimeout(homeTimer); $('box').classList.remove('on'); }
});

// ---- loop ----
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
function update(dt: number) {
  time += dt;
  waves.step(dt, weather.level); waves.land = islandsNear();
  if (load) updateCargo(dt);
  const driving = mode === 'drive', sp = driving ? CAR.speed : spec.speed, tn = driving ? CAR.turn : spec.turn;
  me.v += ((me.going ? sp : 0) - me.v) * Math.min(1, dt * 1.5);
  const steer = load || sunk ? 0 : Math.sign([...held.values()].reduce((a: number, b) => a + b, 0));
  me.a += steer * tn * dt * (.5 + .5 * me.v / sp); // can still turn on the spot
  me.x += Math.cos(me.a) * me.v * dt; me.z += Math.sin(me.a) * me.v * dt;
  // bumping into land just slides you off it; the car can't leave its road
  if (driving) home.clamp(me);
  else for (const i of islandsNear()) {
    const dx = me.x - i.x, dz = me.z - i.z, d = Math.hypot(dx, dz), min = i.r + 2.5;
    if (d < min && d > 0) { me.x = i.x + dx / d * min; me.z = i.z + dz / d * min; }
  }
  updateChunks(me.x, me.z);
  // boats ride the waves: up and down with the surface, tipped along its slope, plus a left-right rock in rough water
  const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const bob = (p: THREE.Object3D, a: number, phase: number) => {
    const h = waves.sample(p.position.x, p.position.z), ca = Math.cos(a), sa = Math.sin(a), amp = Math.min(1, waves.amp / 1.2) * Math.min(1, waves.k); // rock in proportion to the swell here
    const pitch = lim(Math.atan(waves.hx * ca + waves.hz * sa), .35), roll = lim(Math.atan(-waves.hx * sa + waves.hz * ca), .35);
    p.position.y = Math.sin(time * 2 + phase) * .12 + h * .95 + Math.sin(time * 1.7 + phase * 2) * .12 * amp;
    p.rotation.set(Math.sin(time * 1.6 + phase) * .03 - roll * .7 + Math.sin(time * 1.15 + phase * 1.7) * .14 * amp, -a, Math.sin(time * 1.2 + phase) * .02 + pitch * .8 + Math.sin(time * .9 + phase) * .05 * amp, 'YXZ');
  };
  if (!driving) { ship.group.position.set(me.x, 0, me.z); bob(ship.group, me.a, 0); }
  if (sunk > 0) { // stern first, then under the waves; a moment later the game starts over
    sunk += dt; me.v *= Math.max(0, 1 - dt * 2);
    ship.group.position.y -= sunk * sunk * 2.4; ship.group.rotation.z += Math.min(sunk * .5, 1.1); ship.group.rotation.x += Math.sin(sunk * 4) * .1;
    if (Math.random() < dt * 30 && sunk < 2.4) smoke.emit(new THREE.Vector3(me.x + (Math.random() - .5) * myR * 2, .3, me.z + (Math.random() - .5) * myR), { color: 0xffffff, size: .7, rise: 1.4, life: 1.6, grow: 1.6, alpha: .7, wind: [0, 0] });
    if (sunk > 3.4) { start(curShip); return; }
  }
  if (driving) { // the trailer's axle trails behind the hitch, so it follows round bends
    const hx = me.x - Math.cos(me.a) * HITCH, hz = me.z - Math.sin(me.a) * HITCH;
    let vx = hx - hitchAt.x, vz = hz - hitchAt.z; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    hitchAt.x = hx - vx * trailerObj.La; hitchAt.z = hz - vz * trailerObj.La;
    trailerObj.group.position.set(hx, GROUND, hz); trailerObj.group.rotation.y = -Math.atan2(vz, vx);
    carObj.group.position.set(me.x, GROUND, me.z); carObj.group.rotation.y = -me.a;
    for (const w of carObj.wheels) w.rotation.z -= me.v * dt / .085 / 8;
    for (const w of trailerObj.wheels) w.rotation.z -= me.v * dt / trailerObj.r;
  } else rowAnim(ship.group, dt, me.v);
  ship.group.updateMatrixWorld();
  others.forEach((o, n) => {
    const p = o.group.position;
    for (const i of islandsNear()) if (Math.hypot(p.x - i.x, p.z - i.z) < i.r + 14) { o.a += turnTo(o.a, Math.atan2(p.z - i.z, p.x - i.x)) * dt * 2; break; }
    p.x += Math.cos(o.a) * o.v * dt; p.z += Math.sin(o.a) * o.v * dt; bob(o.group, o.a, n + 1); rowAnim(o.group, dt, o.v);
    if (o.sunk > 0) { // the boat you hit goes down as well, then a new one sails in from far away
      o.sunk += dt; o.v *= Math.max(0, 1 - dt * 2.5);
      p.y -= o.sunk * o.sunk * 2.4; o.group.rotation.z += Math.min(o.sunk * .5, 1.1);
      if (Math.random() < dt * 24 && o.sunk < 2.4) smoke.emit(new THREE.Vector3(p.x + (Math.random() - .5) * o.r * 2, .3, p.z + (Math.random() - .5) * o.r), { color: 0xffffff, size: .7, rise: 1.4, life: 1.6, grow: 1.6, alpha: .7, wind: [0, 0] });
      if (o.sunk > 3.4) { o.sunk = 0; o.v = 3 + Math.random() * 3; place(o, false); }
      return;
    }
    if (Math.hypot(p.x - me.x, p.z - me.z) > 170) place(o, false);
    if (!sunk && !driving && Math.hypot(p.x - me.x, p.z - me.z) < (o.r + myR) * .8) { o.sunk = .001; sink(); } // ramming another boat: both go down
  });
  puffT -= dt;
  if (puffT <= 0) {
    puffT = TV ? .32 : .16;
    if (!sunk && !driving && (spec.kind === 'liner' || spec.kind === 'cruise')) emitFunnels(ship.group, LINER_SCALE[spec.kind], me.going);
    for (const o of others) if (o.liner && Math.hypot(o.group.position.x - me.x, o.group.position.z - me.z) < 90) { o.group.updateMatrixWorld(); emitFunnels(o.group, o.liner, true); }
  }
  smoke.update(dt);
  wakeT -= dt;
  if (wakeT <= 0 && me.v > 2 && !driving) {
    const w = wake[wakeNext++ % wake.length]; wakeT = .1; w.life = 1; w.mesh.visible = true;
    const wx = me.x - Math.cos(me.a) * 5 + (Math.random() - .5), wz = me.z - Math.sin(me.a) * 5 + (Math.random() - .5);
    w.mesh.position.set(wx, .08 + waves.sample(wx, wz), wz);
  }
  for (const w of wake) if (w.life > 0) { w.life -= dt / 2.5; w.mesh.scale.setScalar(2 - w.life); (w.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, w.life * .7); w.mesh.visible = w.life > 0; }

  // the sea follows the ship; sliding the texture keeps the waves still in the world
  sea.position.set(me.x, 0, me.z); seaDrift += dt * .004 * weather.level; seaTex.offset.set((me.x / TILE + seaDrift) % 1, (-me.z / TILE + seaDrift * .6) % 1);
  waves.apply(me.x, me.z);
  foam.visible = waves.amp > .2; foam.position.copy(sea.position); foamTex.offset.set((me.x / FOAM + seaDrift * 2) % 1, (-me.z / FOAM + seaDrift) % 1);
  const swell = driving ? 0 : ship.group.position.y * .6; // the camera rides the swell a little, so big waves are felt
  const ck = driving ? Math.max(1, boatLen / 14) : 1, want = new THREE.Vector3(me.x - Math.cos(me.a) * 22 * ck, 17 * ck + swell, me.z - Math.sin(me.a) * 22 * ck);
  camera.position.lerp(want, Math.min(1, dt * 3));
  camera.lookAt(me.x + Math.cos(me.a) * 7, 1 + swell, me.z + Math.sin(me.a) * 7);
  weather.update(dt);
  const lk = lampsOn !== null ? +lampsOn : Math.round(Math.max(0, Math.min(1, (weather.level - 1) / .6)) * 20) / 20; // 0..1 in steps, so materials change rarely; the phone's button overrides the weather
  $('lamp').classList.toggle('off', lk === 0);
  if (lk !== lampK) { lampK = lk; beamMat.opacity = .2 * lk; for (const l of lamps) l.visible = lk > 0; lampMat.color.setHex(0xfff6c8).multiplyScalar(.6 + .4 * lk); }
  const wi = weather.icon(); if ($('weather').textContent !== wi) $('weather').textContent = wi;

  const here = driving ? null : portHere(), atRamp = driving && home.atRamp(me.x, me.z);
  if (served && here !== served) served = null;
  const can = !!here && here !== served && !load;
  const ramp = !driving && !sunk && !load && nearRamp();
  $('cargo').hidden = !can && !atRamp && !ramp; if (atRamp) $('cargo').textContent = '🚤⬇️'; else if (ramp) $('cargo').textContent = TV ? '🚤⬇️' : '🚤⬆️'; else if (can) $('cargo').textContent = TV || cargo.length ? '📦⬇️' : '📦⬆️'; // on TV always a down arrow, like the remote's down key
  const to = ports[dest], tx = driving ? home.ramp.x : to.dock.x, tz = driving ? home.ramp.z : to.dock.z; // by car the arrow points to the ramp
  $('arrow').style.background = driving ? '#ffc400' : '#' + to.color.toString(16).padStart(6, '0');
  $('arrow').style.transform = `rotate(${turnTo(me.a, Math.atan2(tz - me.z, tx - me.x))}rad)`;
}

// ---- ship cards ----
function portraits() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(400, 300);
  const cam = new THREE.PerspectiveCamera(35, 4 / 3, .1, 100); cam.lookAt(0, 0, 0);
  SHIPS.forEach((s, i) => {
    const sc = new THREE.Scene(), g = makeShip(s.kind).group; sc.add(...lights(), g);
    const ball = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    cam.position.set(9, 6, 11).setLength(ball.radius * 3.1).add(ball.center); cam.lookAt(ball.center); r.render(sc, cam);
    const b = document.createElement('button'), img = new Image(); img.src = r.domElement.toDataURL(); img.alt = '';
    b.append(img, s.name); b.addEventListener('click', () => start(i)); $('pick').append(b);
  });
  r.dispose(); r.forceContextLoss();
}
void loaded.then(portraits);

let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
  if (playing) { update(dt); renderer.render(scene, camera); }
});
(window as any).__ahoy = { music, me, ports: () => ports, update, render: () => renderer.render(scene, camera), stop: () => renderer.setAnimationLoop(null), view: (x: number, y: number, z: number) => { camera.position.set(me.x + x, y, me.z + z); camera.lookAt(me.x, 1.5, me.z); renderer.render(scene, camera); } };
