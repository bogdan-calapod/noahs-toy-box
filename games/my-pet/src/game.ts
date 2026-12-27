import * as THREE from 'three';
import { LOOKS, Pet, textureReady, type Look } from './pet';

type Stat = 'health' | 'food' | 'fun' | 'energy';
type Save = Record<Stat, number> & { dirt: number; at: number };
const STATS: [Stat, string, string][] = [['health', '❤️', '#ff4f5e'], ['food', '🍗', '#ff9f1c'], ['fun', '⚽', '#2ec46a'], ['energy', '🌙', '#6a6cf0']];
// points lost per minute while playing
const DECAY: Record<Stat, number> = { health: 0, food: 7, fun: 6, energy: 3 };
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ---------- sound: synthesised placeholders until recordings are added ----------
let ac: AudioContext | null = null;
function tone(from: number, to: number, dur: number, type: OscillatorType = 'sine', vol = .15, delay = 0) {
  ac ??= new AudioContext();
  if (ac.state === 'suspended') void ac.resume();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  voice: (hz: number) => { tone(hz * .75, hz * 1.25, .16, 'triangle', .2); tone(hz * 1.25, hz * .7, .3, 'triangle', .2, .16); },
  munch: () => { for (let i = 0; i < 4; i++) tone(180, 90, .08, 'square', .06, i * .28); },
  pop: () => tone(500, 1200, .08),
  yuck: () => tone(300, 140, .5, 'sawtooth', .08),
  good: () => [523, 659, 784].forEach((f, i) => tone(f, f, .25, 'sine', .15, i * .13)),
  snore: () => tone(130, 80, .9, 'triangle', .1),
};

// ---------- scene ----------
const canvas = $<HTMLCanvasElement>('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 2, .1, 100);
const hemi = new THREE.HemisphereLight('#fff6e8', '#a8805c', 1.7);
const sun = new THREE.DirectionalLight('#fff0d8', 1.8); sun.position.set(-4, 7, 6);
scene.add(hemi, sun);

const flat = (color: string, rough = .85) => new THREE.MeshStandardMaterial({ color, roughness: rough });
function add(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = scene) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o;
}
const wallMat = flat('#ffd9a8'), skyMat = new THREE.MeshBasicMaterial({ color: '#8fd3ff' });
add(new THREE.PlaneGeometry(60, 30), wallMat, 0, 8, -4);
add(new THREE.PlaneGeometry(60, 30), flat('#c98f5a'), 0, -.05, 0).rotation.x = -Math.PI / 2;
add(new THREE.CircleGeometry(2.7, 48), flat('#e8637a'), 0, 0, .2).rotation.x = -Math.PI / 2;
add(new THREE.CircleGeometry(2.1, 48), flat('#ffb3bf'), 0, .01, .2).rotation.x = -Math.PI / 2;
add(new THREE.PlaneGeometry(2.6, 2.2), flat('#ffffff'), -4.3, 3.4, -3.95);
add(new THREE.PlaneGeometry(2.3, 1.9), skyMat, -4.3, 3.4, -3.94);
const orb = add(new THREE.CircleGeometry(.33, 32), new THREE.MeshBasicMaterial({ color: '#ffd23e' }), -4.8, 3.8, -3.93);
add(new THREE.BoxGeometry(.08, 1.9, .05), flat('#ffffff'), -4.3, 3.4, -3.9);
add(new THREE.BoxGeometry(2.3, .08, .05), flat('#ffffff'), -4.3, 3.4, -3.9);
for (const [y, c] of [[2.4, '#1677e6'], [3.5, '#33b249']] as const) {
  add(new THREE.BoxGeometry(2.4, .14, .5), flat('#8a5a32'), 4.3, y, -3.7);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.3, .5 + (i % 2) * .2, .35), flat(i % 2 ? c : '#ffc400'), 3.5 + i * .45, y + .35, -3.7);
}
const bed = new THREE.Group(); bed.visible = false; scene.add(bed);
add(new THREE.TorusGeometry(1.75, .38, 20, 48), flat('#5b7fe0'), 0, .3, 0, bed).rotation.x = Math.PI / 2;
add(new THREE.CylinderGeometry(1.75, 1.75, .15, 48), flat('#aebcf5'), 0, .08, 0, bed);

const toy = new THREE.Group(); toy.visible = false; scene.add(toy);
add(new THREE.SphereGeometry(.42, 32, 24), flat('#e8342a', .35), 0, 0, 0, toy);
add(new THREE.TorusGeometry(.425, .07, 12, 40), flat('#ffc400', .35), 0, 0, 0, toy);

/** Emoji drawn on a sprite: food, medicine, bubbles, hearts. */
const textures = new Map<string, THREE.Texture>();
function emoji(ch: string, size: number) {
  let tex = textures.get(ch);
  if (!tex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; g.font = '100px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70);
    tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; textures.set(ch, tex);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.setScalar(size); scene.add(s); return s;
}
type Particle = { s: THREE.Sprite; v: THREE.Vector3; life: number };
let particles: Particle[] = [];
function puff(ch: string, at: THREE.Vector3, size = .45, up = 1.2) {
  const s = emoji(ch, size); s.position.copy(at);
  particles.push({ s, v: new THREE.Vector3((Math.random() - .5) * 1.2, up + Math.random() * .5, 0), life: 1.3 });
}

// ---------- state ----------
let pet: Pet | null = null, look: Look, save: Save;
let mode: 'none' | 'food' | 'play' | 'wash' = 'none';
let busy = 0, snoreT = 0, saveT = 0, washed = 0;
const spots: THREE.Mesh[] = [];
type Flight = { s: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; arc: number; done: () => void };
let flights: Flight[] = [];
const mouthAt = () => new THREE.Vector3(0, 1.15, pet!.front + .25);

const key = (l: Look) => `toybox.pet.${l.id}`;
function load(l: Look): Save {
  const fresh: Save = { health: 90, food: 55, fun: 50, energy: 80, dirt: 40, at: Date.now() };
  try {
    const s: Save = { ...fresh, ...JSON.parse(localStorage.getItem(key(l)) ?? '{}') };
    // time away makes the pet a bit hungry and rested, but it is never in a bad way on return
    const minutes = Math.min(600, (Date.now() - s.at) / 60000);
    if (minutes > 2) { s.food = Math.max(30, s.food - minutes * .5); s.fun = Math.max(30, s.fun - minutes * .5); s.energy = clamp(s.energy + minutes); s.dirt = Math.min(60, s.dirt + minutes * .2); }
    return s;
  } catch { return fresh; }
}
function store() { if (!pet) return; save.at = Date.now(); try { localStorage.setItem(key(look), JSON.stringify(save)); } catch { /* storage is optional */ } }

async function choose(l: Look) {
  if (pet) return;
  look = l; save = load(l);
  const chosen = pet = new Pet(l); scene.add(chosen.root);
  $('pick').style.display = $('box').style.display = 'none'; $('hud').style.display = 'block';
  setMode('none'); sfx.voice(l.voice); chosen.happy = 1.5;
  await chosen.ready;
  if (pet !== chosen) return;
  // mud patches, placed on whatever this animal has at that spot
  spots.length = 0;
  for (const [x, y] of [[-.8, 1.1], [.75, .9], [.35, 2.1], [-.45, .7], [.9, 1.8]]) {
    const mud = new THREE.MeshStandardMaterial({ color: '#5f4024', roughness: 1, transparent: true });
    const patch = new THREE.Mesh(new THREE.CircleGeometry(.17, 9), mud);
    for (const [dx, dy, k] of [[.2, .07, .5], [-.17, -.12, .42], [.04, -.2, .3]]) { const drop = new THREE.Mesh(patch.geometry, mud); drop.position.set(dx, dy, .001); drop.scale.setScalar(k); patch.add(drop); }
    if (chosen.stick(patch, x, y)) spots.push(patch);
  }
}
function leave() {
  store(); if (pet) scene.remove(pet.root); pet = null; setMode('none'); sleep(false);
  flights.forEach(f => scene.remove(f.s)); flights = []; busy = 0; turn = 0; turnFrom = null;
  $('pick').style.display = 'flex'; $('box').style.display = 'block'; $('hud').style.display = 'none';
}

function setMode(m: typeof mode) {
  mode = m; toy.visible = m === 'play'; toy.position.set(-2.2, .45, 1.2);
  for (const [id, b] of Object.entries(actionButtons)) b.classList.toggle('on', id === m);
  const tray = $('tray'); tray.textContent = '';
  if (m === 'food') for (const food of look.foods) button(tray, food, () => feed(food));
  if (m === 'wash') washed = 0;
}
function fly(s: THREE.Object3D, to: THREE.Vector3, dur: number, arc: number, done: () => void) {
  flights.push({ s, from: s.position.clone(), to, t: 0, dur, arc, done });
}

function feed(food: string) {
  if (!pet || busy > 0) return;
  if (save.food > 95) { pet.yuck = .8; sfx.yuck(); return; } // full: shakes its head
  busy = 2;
  const s = emoji(food, .75); s.position.set(0, .4, 3.5);
  fly(s, mouthAt(), .7, 1, () => {
    scene.remove(s); pet!.chew = 1.2; pet!.happy = 1.6; sfx.munch();
    save.food = clamp(save.food + (food === '💧' ? 8 : 18)); save.dirt = clamp(save.dirt + 4);
    puff('❤️', mouthAt(), .4);
  });
}
function throwBall(x: number) {
  if (!pet || busy > 0) return;
  if (save.energy < 12) { pet.yuck = .6; puff('💤', new THREE.Vector3(.8, 3.3, 1)); return; } // too tired
  busy = 1.6; sfx.pop();
  toy.position.set(x, .45, 2.4);
  fly(toy, new THREE.Vector3(x * .25, 1.4, pet.front + .4), .6, 1.2, () => {
    pet!.hop = .8; pet!.happy = 1.4; sfx.voice(look.voice); puff('⭐', toy.position.clone());
    save.fun = clamp(save.fun + 14); save.energy = clamp(save.energy - 4); save.dirt = clamp(save.dirt + 6);
    fly(toy, new THREE.Vector3(x < 0 ? 2.2 : -2.2, .45, 1.2), .8, 1.4, () => sfx.pop());
  });
}
function medicine() {
  if (!pet || busy > 0) return;
  setMode('none');
  if (save.health > 80) { pet.yuck = .9; sfx.yuck(); puff('👍', new THREE.Vector3(1.2, 3.2, 1), .6); return; } // not sick, no medicine
  busy = 2.4;
  const s = emoji('🥄', .9); s.position.set(2.4, .6, 2.6);
  fly(s, mouthAt(), .8, .6, () => {
    scene.remove(s); pet!.yuck = .9; sfx.yuck();
    setTimeout(() => { if (!pet) return; pet.happy = 1.2; sfx.good(); save.health = clamp(save.health + 35); for (let i = 0; i < 5; i++) puff('✨', new THREE.Vector3((Math.random() - .5) * 2, 2 + Math.random(), 1.4)); }, 900);
  });
}
function sleep(on: boolean) {
  if (!pet) { bed.visible = false; }
  else { pet.asleep = on; bed.visible = on; }
  hemi.intensity = on ? .45 : 1.7; sun.intensity = on ? .35 : 1.8;
  wallMat.color.set(on ? '#6f6590' : '#ffd9a8'); skyMat.color.set(on ? '#14204a' : '#8fd3ff');
  (orb.material as THREE.MeshBasicMaterial).color.set(on ? '#f4f1d0' : '#ffd23e');
  actionButtons.sleep?.classList.toggle('on', on);
}

// ---------- UI ----------
function button(parent: HTMLElement, label: string, tap: () => void) {
  const b = document.createElement('button'); b.textContent = label;
  b.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
  parent.append(b); return b;
}
const actionButtons: Record<string, HTMLButtonElement> = {};
const toggle = (m: typeof mode) => { if (pet?.asleep) return; sfx.pop(); setMode(mode === m ? 'none' : m); };
for (const [id, icon, tap] of [
  ['food', '🍽️', () => toggle('food')], ['play', '⚽', () => toggle('play')], ['wash', '🧽', () => toggle('wash')],
  ['medicine', '💊', () => { if (!pet?.asleep) medicine(); }], ['sleep', '🛏️', () => { if (busy > 0) return; setMode('none'); sleep(!pet?.asleep); }],
] as const) actionButtons[id] = button($('actions'), icon, tap);

const bars = {} as Record<Stat, { box: HTMLElement; fill: HTMLElement }>;
for (const [id, icon, color] of STATS) {
  const box = document.createElement('div'); box.className = 'stat'; box.textContent = icon;
  const bar = document.createElement('div'); bar.className = 'bar';
  const fill = document.createElement('i'); fill.style.background = color;
  bar.append(fill); box.append(bar); $('stats').append(box); bars[id] = { box, fill };
}

// home needs a one second hold; the toy box button leads back to the launcher
let hold = 0;
$('home').addEventListener('pointerdown', () => { $('home').classList.add('on'); hold = window.setTimeout(leave, 900); });
for (const n of ['pointerup', 'pointerleave', 'pointercancel']) $('home').addEventListener(n, () => { clearTimeout(hold); $('home').classList.remove('on'); });
$('box').addEventListener('click', () => { location.href = '../index.html'; });

// touching the scene: stroke the pet, throw the ball, or scrub
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
let down = false, last = { x: 0, y: 0 }, bubbleT = 0;
let turnFrom: number | null = null, turn = 0; // drag to look around the pet; it swings back on release
function hitPet(e: PointerEvent) {
  pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  // a generous target made of two spheres is kinder to small fingers than exact geometry
  for (const [y, r] of [[2.1, 1.3], [.9, 1.4]]) { const p = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(0, y, .2), r), new THREE.Vector3()); if (p) return p; }
  return null;
}
canvas.addEventListener('pointerdown', e => {
  if (!pet) return;
  down = true; last = { x: e.clientX, y: e.clientY };
  const p = hitPet(e);
  if (p && mode !== 'wash') turnFrom = e.clientX;
  if (pet.asleep) { sfx.snore(); return; }
  if (mode === 'play') throwBall(pointer.x * 3);
  else if (p && mode !== 'wash') { pet.happy = 1.2; pet.talk = .5; sfx.voice(look.voice); puff('❤️', p); save.fun = clamp(save.fun + 1); }
});
canvas.addEventListener('pointermove', e => {
  // one swipe across the screen is a full turn
  if (turnFrom !== null) turn = (e.clientX - turnFrom) / innerWidth * Math.PI * 2.5;
  const p = pet && hitPet(e);
  if (!down || !pet || mode !== 'wash' || pet.asleep || !p) return;
  const moved = Math.hypot(e.clientX - last.x, e.clientY - last.y); last = { x: e.clientX, y: e.clientY };
  save.dirt = clamp(save.dirt - moved * .045); pet.scrub = .3; washed += moved; bubbleT += moved;
  if (bubbleT > 45) { bubbleT = 0; p.z += .6; puff('🫧', p, .5, .4); tone(700 + Math.random() * 600, 1400, .06, 'sine', .06); }
  if (save.dirt === 0 && washed > 900) { setMode('none'); pet.happy = 1.5; sfx.good(); for (let i = 0; i < 6; i++) puff('✨', new THREE.Vector3((Math.random() - .5) * 2.4, 1.5 + Math.random() * 2, 1.5)); }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { down = false; turnFrom = null; });

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const d = 11 * Math.max(1, 1.7 / camera.aspect);
  camera.position.set(0, 3.2, d); camera.lookAt(0, 1.6, 0); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
document.addEventListener('visibilitychange', () => { if (document.hidden) store(); if (ac) void (document.hidden ? ac.suspend() : ac.resume()); });
addEventListener('pagehide', store);

// portraits for the selection screen, rendered from the real models with one shared renderer
async function portraits() {
  await textureReady;
  const shot = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  shot.setSize(300, 300);
  const cam = new THREE.PerspectiveCamera(26, 1, .1, 50); cam.position.set(3.4, 3.6, 9); cam.lookAt(0, 1.45, 0);
  for (const l of LOOKS) {
    const s = new THREE.Scene(), p = new Pet(l);
    const b = document.createElement('button'), img = document.createElement('img');
    img.alt = ''; b.style.background = l.card; b.append(img, l.name); b.addEventListener('click', () => void choose(l)); $('pick').append(b);
    await p.ready; p.update(0);
    const key1 = new THREE.DirectionalLight('#fff0d8', 1.8); key1.position.set(-4, 7, 6);
    s.add(p.root, key1, new THREE.HemisphereLight('#fff6e8', '#a8805c', 1.7));
    shot.render(s, cam); img.src = shot.domElement.toDataURL();
  }
  shot.dispose(); shot.forceContextLoss();
}
void portraits();

let previous = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - previous) / 1000); previous = now;
  if (!pet) return;
  busy = Math.max(0, busy - dt);

  for (const [id] of STATS) save[id] = clamp(save[id] - DECAY[id] * dt / 60);
  save.dirt = clamp(save.dirt + 2 * dt / 60);
  if (pet.asleep) {
    save.energy = clamp(save.energy + 5 * dt);
    if ((snoreT += dt) > 2.4) { snoreT = 0; sfx.snore(); puff('💤', new THREE.Vector3(1, 2.8, 1.2), .6, .7); }
    if (save.energy === 100) { sleep(false); pet.happy = 1.5; sfx.voice(look.voice); }
  }
  // neglect makes the pet poorly, good care slowly heals
  const neglected = save.food < 20 || save.energy < 10 || save.dirt > 75;
  save.health = clamp(save.health + (neglected ? -6 : .5) * dt / 60);
  if (save.health < 15) save.health = 15; // it gets poorly, never worse than that
  pet.sad = save.health < 45 || save.food < 20 || save.fun < 20;

  const running = flights; flights = [];
  flights.unshift(...running.filter(f => {
    f.t = Math.min(1, f.t + dt / f.dur);
    f.s.position.lerpVectors(f.from, f.to, f.t).y += Math.sin(f.t * Math.PI) * f.arc;
    f.s.rotation.x += dt * 6;
    if (f.t < 1) return true;
    f.done(); return false;
  }));
  particles = particles.filter(p => {
    p.life -= dt; p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = Math.min(1, p.life * 2);
    if (p.life > 0) return true;
    scene.remove(p.s); p.s.material.dispose(); return false;
  });
  spots.forEach((s, i) => { const o = clamp((save.dirt - i * 12) * 4) / 100; (s.material as THREE.MeshStandardMaterial).opacity = o * .85; s.visible = o > .02; });

  for (const [id] of STATS) { bars[id].fill.style.width = `${save[id]}%`; bars[id].box.classList.toggle('low', save[id] < 30); }
  actionButtons.medicine.classList.toggle('low', save.health < 45);
  actionButtons.wash.classList.toggle('low', save.dirt > 70);

  // while held it follows the finger; let go and it takes the short way back to facing the front
  if (turnFrom === null) { turn = Math.atan2(Math.sin(turn), Math.cos(turn)); turn *= Math.exp(-dt * 8); }
  pet.root.rotation.y = turn;
  pet.update(dt);
  if ((saveT += dt) > 3) { saveT = 0; store(); }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
