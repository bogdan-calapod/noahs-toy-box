import * as THREE from 'three';
import carHorn from './sounds/car-horn.mp3';
import { CARS, CarSpec, Car, buildCar } from './cars';
import { LOOPS, along, buildTown, NODES, EDGES, onEdge } from './town';

const TV = localStorage.tv === '1'; // set by the launcher on Android TV
const $ = (id: string) => document.getElementById(id)!;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const renderer = new THREE.WebGLRenderer({ canvas: $('gl') as HTMLCanvasElement, antialias: !TV });
const PR = Math.min(devicePixelRatio, TV ? 1 : 2);
renderer.setPixelRatio(PR);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .3, 900);
scene.background = new THREE.Color(0xbfe6ff);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6f8f5f, 1.9), sun = new THREE.DirectionalLight(0xfff4dd, 1.5); sun.position.set(40, 90, 25);
scene.add(hemi, sun);
function resize() { renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---- sound: recorded horn, synth engine and bumps ----
let ac: AudioContext | null = null, engine: { o: OscillatorNode; g: GainNode } | null = null;
const audio = () => { ac ??= new AudioContext(); if (ac.state !== 'running') void ac.resume().catch(() => {}); return ac; };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (ac && ac.state !== 'running') void ac.resume().catch(() => {}); }, true);
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  try {
    const a = audio(), go = () => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay; o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur); };
    if (a.state === 'running') go(); else void a.resume().then(go, () => {});
  } catch { /* sound is optional */ }
}
let hornBuf: Promise<AudioBuffer> | null = null, hornPlaying = false;
function horn() {
  try {
    const a = audio(); if (hornPlaying) return;
    hornBuf ??= a.decodeAudioData(Uint8Array.from(atob(carHorn.split(',')[1]), ch => ch.charCodeAt(0)).buffer);
    hornPlaying = true;
    void hornBuf.then(buf => { const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = .9; s.connect(g).connect(a.destination); s.onended = () => { hornPlaying = false; }; s.start(); }, () => { hornPlaying = false; });
  } catch { hornPlaying = false; }
}
function startEngine() { try { const a = audio(); if (engine) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; g.gain.value = 0; o.connect(g).connect(a.destination); o.start(); engine = { o, g }; } catch { /* optional */ } }
function stopEngine() { try { engine?.o.stop(); } catch { /* already stopped */ } engine = null; }

// ---- the town ----
const town = buildTown(TV ? 2048 : 4096); scene.add(town.group);
const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
function place(spec: CarSpec) {
  const car = buildCar(spec), sh = new THREE.Mesh(new THREE.PlaneGeometry(spec.L + 1, spec.W + 1).rotateX(-Math.PI / 2), shadowMat); sh.position.y = .03; car.group.add(sh);
  scene.add(car.group); return car;
}

const LANE = 2;
// ---- traffic: cars that go round the loops (outer road, both roundabouts, the loop) and wait behind you ----
type Npc = { car: Car; loop: number; s: number; v: number; cruise: number; x: number; z: number; a: number; wait: number };
const npcs: Npc[] = [];
const PAINTS = [0xd8332b, 0x2c4f9e, 0xeeeeee, 0x333333, 0xf5c518, 0x2aa5a8, 0x9aa3ad, 0x7ed957, 0xf08a24, 0x8fe3c8];
function spawnTraffic() {
  const plan: [number, number][] = TV ? [[0, 3], [1, 1], [2, 1], [3, 1]] : [[0, 4], [1, 2], [2, 2], [3, 2]];
  let k = 0;
  for (const [loop, n] of plan) for (let i = 0; i < n; i++, k++) {
    const spec = { ...CARS[(k * 5 + 2) % CARS.length], color: PAINTS[(k * 3 + 1) % PAINTS.length] }, cruise = loop === 0 ? 11 + (k % 3) : 7;
    npcs.push({ car: place(spec), loop, s: LOOPS[loop].total * i / n + k * 3, v: cruise, cruise, x: 0, z: 0, a: 0, wait: 0 });
  }
}
function moveTraffic(dt: number) {
  for (const n of npcs) {
    const p = along(LOOPS[n.loop], n.s), rx = -p.dz, rz = p.dx;
    n.x = p.x + rx * LANE; n.z = p.z + rz * LANE; n.a = Math.atan2(p.dz, p.dx);
    // slow down for the player or another car just ahead in the same lane
    const blocked = [{ x: me.x, z: me.z }, ...npcs.filter(o => o !== n && o.loop === n.loop)].some(o => { const dx = o.x - n.x, dz = o.z - n.z, f = dx * p.dx + dz * p.dz, side = Math.abs(dx * rx + dz * rz); return f > 0 && f < 7.5 && side < 2.4; });
    n.v += clamp((blocked ? 0 : n.cruise) - n.v, -30 * dt, 8 * dt); n.s += n.v * dt;
    n.wait = blocked ? n.wait + dt : 0; if (n.wait > 4) { n.wait = -2; if (Math.hypot(n.x - me.x, n.z - me.z) < 30) tone(440, .18, 'square', .04), tone(440, .18, 'square', .04, .24); }
    n.car.group.position.set(n.x, 0, n.z); n.car.group.rotation.y = -n.a;
    for (const w of n.car.wheels) w.rotation.z -= n.v * dt / .36;
  }
}

// ---- the player's car: it runs along the road graph in its lane ----
// Up/down drive forward/back. Tap left or right to set a blinker: the car takes that turn at the next junction
// (no blinker = the straightest way; at a roundabout entry it goes right). Hold left for half a second = U-turn into the other lane.
const me = { x: -56, z: -28, a: -Math.PI / 2, v: 0, steer: 0, bump: 0 };
const road = { e: 0, s: 0, dir: 1 as 1 | -1, blink: 0 as -1 | 0 | 1, leftT: 0, turned: false, uturn: 0 };
let mine: Car | null = null, choice = 0;
const held = { up: false, down: false, left: false, right: false };
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
function startOnRoad() { // on the car park drive, at the car park end, facing the road
  const n = NODES.findIndex(q => Math.hypot(q.x + 56, q.z + 26) < 1), o = NODES[n].out[0];
  Object.assign(road, { e: o.e, s: o.end === 0 ? 2 : EDGES[o.e].total - 2, dir: o.end === 0 ? 1 : -1, blink: 0, leftT: 0, uturn: 0 });
  const p = lanePos(); Object.assign(me, { x: p.x, z: p.z, a: p.a, v: 0, steer: 0 });
}
function lanePos() { const e = EDGES[road.e], p = onEdge(e, road.s), hx = p.dx * road.dir, hz = p.dz * road.dir; return { x: p.x - hz * LANE, z: p.z + hx * LANE, a: Math.atan2(hz, hx), hx, hz }; }
/** The car ran off the end of its edge: pick the next one at that junction. */
function nextEdge(over: number) {
  const e = EDGES[road.e], m = road.dir * Math.sign(me.v), end: 0 | 1 = m > 0 ? 1 : 0, node = NODES[end ? e.b : e.a];
  const pin = onEdge(e, end ? e.total - .5 : .5), hin = Math.atan2(pin.dz * m, pin.dx * m);
  const opts = node.out.filter(o => !(o.e === road.e && o.end === end)).map(o => {
    const f = EDGES[o.e], q = onEdge(f, o.end === 0 ? 3 : f.total - 3), mo = o.end === 0 ? 1 : -1;
    return { o, mo, d: turnTo(hin, Math.atan2(q.dz * mo, q.dx * mo)) };
  });
  if (!opts.length) { road.s = end ? e.total : 0; me.v = 0; return; } // dead end (car park): stop
  const want = me.v > 0 ? road.blink : 0;
  const pick = want < 0 ? opts.reduce((a, b) => b.d < a.d ? b : a) : want > 0 ? opts.reduce((a, b) => b.d > a.d ? b : a) : opts.reduce((a, b) => Math.abs(b.d) - b.d * .01 < Math.abs(a.d) - a.d * .01 ? b : a);
  if (want && Math.abs(pick.d) > .5) road.blink = 0;
  const f = EDGES[pick.o.e];
  road.e = pick.o.e; road.s = pick.mo > 0 ? over : f.total - over; road.dir = (pick.mo * Math.sign(me.v)) as 1 | -1;
}
function uTurn() { road.dir = -road.dir as 1 | -1; road.blink = 0; road.uturn = 1; me.v = Math.min(me.v, 6); me.a -= .02; tone(520, .08, 'square', .04); tone(390, .1, 'square', .04, .1); }
function drive(dt: number) {
  const thr = (held.up ? 1 : 0) - (held.down ? 1 : 0);
  if (thr > 0) me.v += (me.v < 0 ? 28 : 11) * dt; else if (thr < 0) me.v -= (me.v > 0 ? 28 : 9) * dt; else me.v -= Math.sign(me.v) * Math.min(Math.abs(me.v), 9 * dt);
  me.v = clamp(me.v, -7, 20);
  // hold left = U-turn
  if (held.left) { road.leftT += dt; if (road.leftT >= .5 && !road.turned) { road.turned = true; uTurn(); } } else { road.leftT = 0; road.turned = false; }
  // wait behind a car ahead in the same lane
  { const p = lanePos(), m = Math.sign(me.v); if (m) for (const n of npcs) { const dx = n.x - me.x, dz = n.z - me.z, f = (dx * p.hx + dz * p.hz) * m, side = Math.abs(dx * -p.hz + dz * p.hx); if (f > 0 && f < 6.5 && side < 2.4) { me.v -= m * Math.min(Math.abs(me.v), 40 * dt); break; } } }
  road.s += me.v * road.dir * dt;
  for (let k = 0; k < 3; k++) { const e = EDGES[road.e]; if (road.s > e.total) nextEdge(road.s - e.total); else if (road.s < 0) nextEdge(-road.s); else break; }
  // the car eases onto its lane spot, so corners and U-turns are smooth curves
  const p = lanePos(), k = 1 - Math.exp(-dt * (road.uturn > 0 ? 3.5 : 10)), a0 = me.a;
  me.x += (p.x - me.x) * k; me.z += (p.z - me.z) * k; me.a += turnTo(me.a, p.a) * (1 - Math.exp(-dt * (road.uturn > 0 ? 3.5 : 8)));
  road.uturn = Math.max(0, road.uturn - dt);
  me.steer = dt > 0 ? clamp(turnTo(a0, me.a) / dt / 1.6 * Math.sign(me.v || 1), -1, 1) : 0;
  if (!mine) return;
  mine.group.position.set(me.x, 0, me.z); mine.group.rotation.y = -me.a;
  for (const f of mine.front) f.rotation.y = -me.steer * .45;
  for (const w of mine.wheels) w.rotation.z -= me.v * dt / .36;
  const on = Math.floor(performance.now() / 350) % 2 === 0;
  blinkL.visible = road.blink < 0 && on; blinkR.visible = road.blink > 0 && on;
  $('left').classList.toggle('blink', road.blink < 0); $('right').classList.toggle('blink', road.blink > 0);
  if (engine && ac) { const t = ac.currentTime; engine.o.frequency.setTargetAtTime(48 + Math.abs(me.v) * 3.2, t, .1); engine.g.gain.setTargetAtTime(.012 + Math.abs(me.v) * .0011, t, .1); }
}
function tapTurn(d: -1 | 1) { road.blink = road.blink === d ? 0 : d; tone(road.blink ? 880 : 600, .05, 'square', .03); }
// orange blinker lamps, moved onto whichever car you pick
const blinkL = new THREE.Group(), blinkR = new THREE.Group();
function fitBlinkers(spec: CarSpec) {
  for (const [g, s] of [[blinkL, -1], [blinkR, 1]] as [THREE.Group, number][]) {
    g.clear(); for (const x of [spec.L / 2 + .02, -spec.L / 2 - .02]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.14, .16, .28), new THREE.MeshBasicMaterial({ color: 0xff9a00 })); m.position.set(x, spec.belt - .25, s * (spec.W / 2 - .12)); g.add(m); }
    mine!.group.add(g);
  }
}

// ---- cameras: behind, left side, right side, top-down ----
const CAMS = ['🚗', '⬅️', '➡️', '🗺️'];
let cam = 0;
const camPos = new THREE.Vector3(me.x, 30, me.z + 20), camLook = new THREE.Vector3(me.x, 0, me.z), want = new THREE.Vector3(), look = new THREE.Vector3();
function cycleCam() { cam = (cam + 1) % CAMS.length; $('camMark').textContent = CAMS[cam]; tone(660, .06, 'square', .04); }
function updateCam(dt: number, snap = false) {
  const fx = Math.cos(me.a), fz = Math.sin(me.a), rx = -fz, rz = fx;
  if (cam === 0) { want.set(me.x - fx * 9, 3.8, me.z - fz * 9); look.set(me.x + fx * 4, 1, me.z + fz * 4); }
  else if (cam === 1 || cam === 2) { const s = cam === 1 ? -1 : 1; want.set(me.x + rx * 8 * s + fx * .8, 2.3, me.z + rz * 8 * s + fz * .8); look.set(me.x + fx * .8, .9, me.z + fz * .8); }
  else { const h = 40 + Math.abs(me.v) * .7; want.set(me.x, h, me.z + h * .2); look.set(me.x, 0, me.z); }
  const k = snap ? 1 : 1 - Math.exp(-dt * (cam === 0 ? 6 : 5));
  camPos.lerp(want, k); camLook.lerp(look, k); camera.position.copy(camPos); camera.lookAt(camLook);
}

// ---- picker: a row of car pictures ----
let state: 'pick' | 'drive' = 'pick';
function thumbnails() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0xd8f0ff); s.add(new THREE.HemisphereLight(0xffffff, 0x88aa88, 2)); const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(3, 5, 4); s.add(d);
  const cm = new THREE.PerspectiveCamera(30, 1.5, .1, 100), out: string[] = [];
  renderer.setPixelRatio(1); renderer.setSize(360, 240, false);
  for (const spec of CARS) {
    const car = buildCar(spec); s.add(car.group); car.group.rotation.y = -2.5;
    cm.position.set(0, 3.2, 10.5); cm.lookAt(0, .75, 0);
    renderer.render(s, cm); out.push(renderer.domElement.toDataURL()); s.remove(car.group);
  }
  resize(); return out;
}
let thumbs: string[] = [];
function showPick() {
  state = 'pick'; stopEngine(); Object.assign(held, { up: false, down: false, left: false, right: false });
  if (!thumbs.length) thumbs = thumbnails();
  const row = $('pick'); row.replaceChildren(); row.hidden = $('box').hidden = false; $('hud').hidden = true;
  CARS.forEach((spec, i) => {
    const b = document.createElement('button'), img = new Image(); img.src = thumbs[i]; img.alt = ''; b.append(img); b.setAttribute('aria-label', spec.name);
    b.addEventListener('click', () => start(i)); row.append(b);
    if (i === choice) focusCard(b);
  });
}
function focusCard(b: HTMLElement | null) { if (!b) return; b.focus({ preventScroll: true }); const row = $('pick'); if (b.parentElement === row) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; }
function moveFocus(dx: number) {
  const list = [...document.querySelectorAll<HTMLElement>('#pick button, #box')].filter(b => !b.closest('[hidden]') && !b.hidden), i = list.indexOf(document.activeElement as HTMLElement);
  focusCard(list[i < 0 ? 0 : clamp(i + dx, 0, list.length - 1)] ?? null);
}
function start(i: number) {
  audio(); choice = i;
  if (mine) scene.remove(mine.group);
  mine = place(CARS[i]);
  fitBlinkers(CARS[i]); startOnRoad();
  drive(0); updateCam(0, true);
  state = 'drive'; $('pick').hidden = $('box').hidden = true; $('hud').hidden = false; $('camMark').textContent = CAMS[cam];
  (document.activeElement as HTMLElement | null)?.blur(); startEngine(); horn();
}

// ---- controls ----
if (TV) for (const id of ['left', 'right', 'up', 'down', 'horn', 'cam']) $(id).style.display = 'none';
function press(k: keyof typeof held) { if (held[k]) return; held[k] = true; if (k === 'right' && state === 'drive') tapTurn(1); }
function release(k: keyof typeof held) { if (!held[k]) return; if (k === 'left' && state === 'drive' && road.leftT < .5) tapTurn(-1); held[k] = false; }
for (const [id, k] of [['left', 'left'], ['right', 'right'], ['up', 'up'], ['down', 'down']] as const) {
  const b = $(id);
  b.addEventListener('pointerdown', () => { press(k); b.classList.add('on'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { release(k); b.classList.remove('on'); });
}
$('horn').addEventListener('pointerdown', () => horn());
$('cam').addEventListener('click', () => cycleCam());
let homeTimer = 0;
$('home').addEventListener('pointerdown', () => { homeTimer = window.setTimeout(showPick, 900); $('home').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('home').addEventListener(n, () => { clearTimeout(homeTimer); $('home').classList.remove('on'); });
$('box').addEventListener('click', () => { location.href = '../index.html'; });
addEventListener('contextmenu', e => e.preventDefault());
const down = new Set<string>(); // a held remote key acts once (TV WebViews may not set e.repeat)
let okTimer = 0, okFired = false;
addEventListener('blur', () => { down.clear(); Object.assign(held, { up: false, down: false, left: false, right: false }); });
const KEYS: Record<string, keyof typeof held> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') {
    if (rep) return;
    if (state === 'drive') $('home').dispatchEvent(new PointerEvent('pointerdown'));
    else { $('box').classList.add('on'); homeTimer = window.setTimeout(() => { location.href = '../index.html'; }, 900); }
    return;
  }
  if (state === 'pick') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); moveFocus(e.key === 'ArrowLeft' ? -1 : 1); } return; }
  if (KEYS[e.key]) { e.preventDefault(); press(KEYS[e.key]); }
  else if ((e.key === 'Enter' || e.key === ' ') && !rep) { e.preventDefault(); okFired = false; clearTimeout(okTimer); okTimer = window.setTimeout(() => { okFired = true; horn(); }, 450); } // OK: tap = camera, hold = horn
});
addEventListener('keyup', e => {
  down.delete(e.key);
  if (KEYS[e.key]) release(KEYS[e.key]);
  if ((e.key === 'Enter' || e.key === ' ') && state === 'drive') { clearTimeout(okTimer); if (!okFired) cycleCam(); okFired = false; }
  if (e.key === 'Escape') { $('home').dispatchEvent(new PointerEvent('pointerup')); clearTimeout(homeTimer); $('box').classList.remove('on'); }
});

// ---- loop ----
spawnTraffic();
let last = performance.now();
function frame(now: number) {
  const dt = Math.max(0, Math.min(1 / 20, (now - last) / 1000)); last = now;
  if (state === 'drive') { drive(dt); moveTraffic(dt); updateCam(dt); renderer.render(scene, camera); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
showPick();
const auto = /drive=(\d)(?:,(\d))?/.exec(location.hash); if (auto) { cam = +(auto[2] ?? 0); start(+auto[1]); } // #drive=car[,camera] (for testing)
(window as any).__town = { road, press, release, EDGES, NODES, me, held, drive, moveTraffic, updateCam, npcs, cycleCam, render: () => renderer.render(scene, camera), cam: () => cam, setCam: (c: number) => { cam = c; } };

