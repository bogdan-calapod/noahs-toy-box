import trainHorn from './sounds/train-horn.mp3';
import carHorn from './sounds/car-horn.mp3';
import metroLoop from './sounds/metro-loop.mp3';
import { View, type Vehicle, type P, type Theme } from './view3d';
import { kitReady, kitLoaded } from './kit';
type Kind = Vehicle['kind'];

const VEHICLES: Vehicle[] = [
  { kind: 'metro', name: 'Old metro', body: '#e9e6dc', stripe: '#d8322f', nose: '#d8322f', cars: 4, speed: 150 },
  { kind: 'metro', name: 'Silver metro', body: '#c9d1d9', stripe: '#1d5fb8', nose: '#2b2f36', cars: 4, speed: 170 },
  { kind: 'metro', name: 'New metro', body: '#f4f6f8', stripe: '#f2b200', nose: '#20242b', cars: 4, speed: 185 },
  { kind: 'train', name: 'Steam', body: '#1f2b24', stripe: '#d9a440', nose: '#b3261e', cars: 4, speed: 120, steam: true },
  { kind: 'train', name: 'Diesel', body: '#1f57a4', stripe: '#f5f5f5', nose: '#f2b200', cars: 4, speed: 130 },
  { kind: 'train', name: 'Electric', body: '#c4362f', stripe: '#f0e6c8', nose: '#f0e6c8', cars: 4, speed: 150 },
  { kind: 'train', name: 'Sleeper', body: '#2d3f7c', stripe: '#d9d9d9', nose: '#8b1e2d', cars: 5, speed: 135 },
  { kind: 'rail', name: 'Red express', body: '#b5122a', stripe: '#d8d8d8', nose: '#4a4f57', cars: 5, speed: 240 },
  { kind: 'rail', name: 'Night express', body: '#1c2554', stripe: '#d0243a', nose: '#d0243a', cars: 5, speed: 220 },
  // Kenney train kit: [head, middle..., tail]
  { kind: 'metro', name: 'Subway', body: '', stripe: '', nose: '', cars: 4, speed: 175, parts: ['electric-subway-a', 'electric-subway-b', 'electric-subway-b', 'electric-subway-c'] },
  { kind: 'metro', name: 'City metro', body: '', stripe: '', nose: '', cars: 4, speed: 165, parts: ['electric-city-a', 'electric-city-b', 'electric-city-b', 'electric-city-c'] },
  { kind: 'metro', name: 'Green metro', body: '', stripe: '', nose: '', cars: 4, speed: 160, parts: ['electric-square-a', 'electric-square-b', 'electric-square-b', 'electric-square-c'] },
  { kind: 'metro', name: 'Old tram', body: '', stripe: '', nose: '', cars: 2, speed: 110, parts: ['tram-classic', 'tram-classic'] },
  { kind: 'metro', name: 'Modern tram', body: '', stripe: '', nose: '', cars: 2, speed: 130, parts: ['tram-modern', 'tram-modern'] },
  { kind: 'metro', name: 'Round tram', body: '', stripe: '', nose: '', cars: 2, speed: 120, parts: ['tram-round', 'tram-round'] },
  { kind: 'train', name: 'Green steam', body: '', stripe: '', nose: '', cars: 4, speed: 115, steam: true, parts: ['locomotive-a', 'locomotive-passenger-a', 'locomotive-passenger-b', 'locomotive-passenger-a'] },
  { kind: 'train', name: 'Red steam', body: '', stripe: '', nose: '', cars: 4, speed: 115, steam: true, parts: ['locomotive-b', 'locomotive-passenger-b', 'locomotive-passenger-a', 'locomotive-passenger-b'] },
  { kind: 'train', name: 'Blue steam', body: '', stripe: '', nose: '', cars: 4, speed: 120, steam: true, parts: ['locomotive-c', 'locomotive-passenger-a', 'locomotive-passenger-b', 'locomotive-passenger-a'] },
  { kind: 'train', name: 'Coal train', body: '', stripe: '', nose: '', cars: 5, speed: 105, steam: true, parts: ['locomotive-b', 'carriage-coal', 'carriage-dirt', 'carriage-coal', 'carriage-dirt'] },
  { kind: 'train', name: 'Wood train', body: '', stripe: '', nose: '', cars: 5, speed: 105, steam: true, parts: ['locomotive-c', 'carriage-lumber', 'carriage-wood', 'carriage-flatbed-wood', 'carriage-lumber'] },
  { kind: 'train', name: 'Green diesel', body: '', stripe: '', nose: '', cars: 4, speed: 135, parts: ['diesel-box-a', 'diesel-box-b', 'diesel-box-b', 'diesel-box-c'] },
  { kind: 'train', name: 'Orange diesel', body: '', stripe: '', nose: '', cars: 4, speed: 125, parts: ['diesel-a', 'carriage-box', 'carriage-tank', 'carriage-tank-large'] },
  { kind: 'train', name: 'Red diesel', body: '', stripe: '', nose: '', cars: 4, speed: 125, parts: ['diesel-b', 'carriage-box', 'carriage-coal', 'carriage-wood'] },
  { kind: 'train', name: 'Container train', body: '', stripe: '', nose: '', cars: 5, speed: 130, parts: ['diesel-c', 'carriage-container-blue', 'carriage-container-green', 'carriage-container-red', 'carriage-flatbed'] },
  { kind: 'train', name: 'Yellow express', body: '', stripe: '', nose: '', cars: 4, speed: 150, parts: ['electric-double-a', 'electric-double-b', 'electric-double-b', 'electric-double-c'] },
  { kind: 'rail', name: 'Bullet', body: '', stripe: '', nose: '', cars: 5, speed: 260, parts: ['electric-bullet-a', 'electric-bullet-b', 'electric-bullet-b', 'electric-bullet-b', 'electric-bullet-c'] },
  { kind: 'car', name: 'Flame', body: '#e8342a', stripe: '#ffc400', nose: '#ff7a00', cars: 1, speed: 230 },
  { kind: 'car', name: 'Blue bolt', body: '#1677e6', stripe: '#ffffff', nose: '#0b3f80', cars: 1, speed: 250 },
  { kind: 'car', name: 'Green monster', body: '#33b249', stripe: '#1b1b1b', nose: '#b6f000', cars: 1, speed: 190 },
  { kind: 'car', name: 'Purple rocket', body: '#8a3ffc', stripe: '#35e0d0', nose: '#ff4fb0', cars: 1, speed: 270 },
];

// Tracks live in a 1000 x 560 world. `loop` is closed; `branch` is an alternative
// route that leaves at control point `from` and rejoins at control point `to`.
type Track = { name: string; use?: 'car' | 'both'; ramps?: number[]; loops?: [number, number][]; theme: Theme; loop: number[][]; branch?: { from: number; to: number; via: number[][] }; stations: [number, string][] };
const TRACKS: Track[] = [
  { name: 'Metro M2', theme: 'tunnel',
    loop: [[150,150],[370,120],[630,120],[850,150],[900,290],[850,430],[630,460],[370,460],[150,430],[100,290]],
    branch: { from: 1, to: 6, via: [[520,200],[520,380]] },
    stations: [[0,'Pipera'],[3,'Aviatorilor'],[5,'Universitate'],[8,'Unirii']] },
  { name: 'Countryside', theme: 'country',
    loop: [[130,170],[300,100],[500,170],[720,100],[880,200],[860,420],[650,470],[420,410],[200,470],[100,330]],
    branch: { from: 2, to: 7, via: [[570,290]] },
    stations: [[1,'Ploiești'],[6,'Brașov']] },
  { name: 'Mountains', theme: 'mountain',
    loop: [[140,120],[420,110],[470,280],[620,300],[700,120],[880,140],[890,440],[640,460],[470,420],[300,470],[110,420],[210,280]],
    stations: [[0,'Sinaia'],[7,'Predeal']] },
  { name: 'Race track', theme: 'race', use: 'car', ramps: [10],
    loop: [[160,140],[350,130],[500,280],[660,430],[850,420],[900,280],[850,140],[660,130],[500,280],[350,430],[160,420],[90,280]],
    stations: [] },
  { name: 'City', theme: 'city', use: 'both',
    loop: [[120,120],[500,120],[880,120],[880,280],[680,280],[680,450],[400,450],[120,450],[120,290]],
    branch: { from: 1, to: 6, via: [[500,280],[400,300]] },
    stations: [[0,'North'],[5,'Center']] },
  { name: 'Mega loop', theme: 'toy', use: 'car', loops: [[2, 105], [8, 75]],
    loop: [[130,140],[300,120],[500,120],[700,120],[880,150],[920,290],[870,430],[700,450],[500,450],[300,450],[120,420],[80,280]],
    stations: [] },
  { name: 'Desert jumps', theme: 'desert', use: 'car', ramps: [1, 6],
    loop: [[120,150],[380,120],[640,160],[880,120],[900,300],[730,320],[880,460],[560,450],[380,330],[250,460],[100,380]],
    stations: [] },
  { name: 'Snow', theme: 'snow', use: 'car',
    loop: [[130,130],[320,110],[380,270],[540,270],[600,110],[860,130],[880,300],[720,330],[840,460],[520,450],[300,400],[140,450],[100,280]],
    branch: { from: 1, to: 5, via: [[470,100]] },
    stations: [] },
  { name: 'Seaside', theme: 'beach', use: 'car', ramps: [3],
    loop: [[110,200],[260,110],[420,210],[580,110],[740,210],[890,130],[900,380],[720,460],[500,400],[280,460],[110,380]],
    stations: [] },
];

function spline(c: number[][], k2 = 1): { pts: P[]; at: number[] } {
  const pts: P[] = [], at: number[] = [], n = c.length;
  for (let i = 0; i < n; i++) {
    at.push(pts.length);
    const [a, b, d, e] = [c[(i - 1 + n) % n], c[i], c[(i + 1) % n], c[(i + 2) % n]];
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      const f = (k: number) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t);
      pts.push({ x: f(0) * k2, y: f(1) * k2 });
    }
  }
  return { pts, at };
}

function routes(t: Track, k = 1) {
  const main = spline(t.loop, k);
  if (!t.branch) return { main: main.pts, alt: null as P[] | null, at: main.at, fork: -1 };
  const { from, to, via } = t.branch;
  const alt = spline([...t.loop.slice(0, from + 1), ...via, ...t.loop.slice(to)], k);
  return { main: main.pts, alt: alt.pts as P[] | null, at: main.at, fork: main.at[from] };
}

// ---------- sound (synthesised, no asset files) ----------
let ac: AudioContext | null = null;
function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.08, delay = 0) {
  ac ??= new AudioContext();
  if (ac.state === 'suspended') void ac.resume();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}

// ---------- recorded sounds (inlined by the build, so they work from file://) ----------
const clips = new Map<string, Promise<AudioBuffer>>();
function clip(url: string) {
  ac ??= new AudioContext();
  let c = clips.get(url);
  if (!c) { c = ac.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)).buffer); clips.set(url, c); }
  return c;
}
async function play(url: string, volume: number, loop = false) {
  const buffer = await clip(url), a = ac!;
  if (a.state === 'suspended') void a.resume();
  const src = a.createBufferSource(), gain = a.createGain();
  src.buffer = buffer; src.loop = loop; gain.gain.value = volume;
  src.connect(gain).connect(a.destination); src.start();
  return { src, gain };
}
const horn = (k: Kind) => void play(k === 'car' ? carHorn : trainHorn, .9);

/** Metro interior noise behind every train ride; louder the faster it goes. */
let ride: ReturnType<typeof play> | null = null;
function ambience() {
  const wanted = mode === 'play' && veh.kind !== 'car';
  if (wanted && !ride) ride = play(metroLoop, 0, true);
  const current = ride;
  if (!current) return;
  if (!wanted) { ride = null; void current.then(r => r.src.stop()); return; }
  void current.then(r => r.gain.gain.setTargetAtTime(.12 + Math.min(1, speed / 200) * .5, ac!.currentTime, .3));
}
// silence everything when the app goes to the background
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()); });
const tap = () => tone(660, .08, 'sine', .15); // menu feedback
const chime = () => [659, 523, 784].forEach((f, i) => tone(f, .35, 'sine', .2, i * .22));

// ---------- state ----------
const cv = document.getElementById('c') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
let W = 0, H = 0, U = 1;
let mode: 'vehicle' | 'track' | 'play' = 'vehicle';
let tab: Kind = 'metro';
let veh = VEHICLES[0], track = TRACKS[0], R = routes(track, 2);
let useAlt = false, curAlt = false, idx = 0, speed = 0, going = false, turbo = false;
let trail: P[] = [];
let doors = 0, clack = 0, homeHeld = 0;
let lane = 0, hop = 0, score = 0, airborne = false;
const held = new Map<number, -1 | 1>(); // pointer id -> steering direction
const steer = () => Math.sign([...held.values()].reduce((a: number, b) => a + b, 0));
let stars: { x: number; y: number; wait: number }[] = [];
let ramps: { x: number; y: number; a: number }[] = [];
// other cars: scenery that moves; they can be dodged or driven straight through
let traffic: { i: number; lane: number; speed: number }[] = [];
const TRAFFIC = ['#f5f5f5', '#ffc400', '#ff4fb0', '#16c2c2', '#7a5230'];
const LANE = 40;
type Loop = { x: number; y: number; a: number; r: number; i: number };
let loops: Loop[] = [];
let inLoop: Loop | null = null, theta = 0;
const LOOP_SHIFT = 24; // a loop enters on one side of the road and leaves on the other
type Btn = { x: number; y: number; w: number; h: number; tap: () => void; hold?: -1 | 1 };
let buttons: Btn[] = [], homeBtn: Btn | null = null;

const rr = (x: number, y: number, w: number, h: number, r: number, fill: string, c = g) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const circle = (x: number, y: number, r: number, fill: string, c = g) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const text = (s: string, x: number, y: number, size: number, fill = '#fff', c = g) => { c.fillStyle = fill; c.font = `bold ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };

const goStop = () => { going = !going; if (going) doors = 0; };
const doDoors = () => { if (speed < 5) { doors = 4; chime(); } else tone(180, .2, 'square'); }; // doors stay shut while moving
const flipSwitch = () => { useAlt = !useAlt; tone(useAlt ? 700 : 500, .15, 'triangle', .2); };

function start() {
  R = routes(track, 2); useAlt = curAlt = false; speed = 0; going = turbo = false; doors = 0;
  const m = R.main;
  idx = R.at[track.stations[0]?.[0] ?? 0];
  // prefill the trail so trailing coaches are already on the rails
  trail = [];
  for (let i = 200; i >= 0; i--) trail.push(m[(Math.floor(idx) - i + m.length * 2) % m.length]);
  mode = 'play';
  const car = veh.kind === 'car';
  cam = car ? 1 : 0; // steering only makes sense from behind
  lane = hop = score = 0; airborne = false; held.clear();
  const offset = (i: number, side: number) => { const a = m[i % m.length], b = m[(i + 1) % m.length], h = Math.atan2(b.y - a.y, b.x - a.x); return { x: a.x - Math.sin(h) * side, y: a.y + Math.cos(h) * side, a: h }; };
  inLoop = null; theta = 0;
  loops = car ? (track.loops ?? []).map(([ci, r]) => ({ ...offset(R.at[ci], 0), r, i: R.at[ci] })) : [];
  ramps = car ? (track.ramps ?? []).map(ci => offset(R.at[ci] + 12, 0)) : [];
  stars = car ? Array.from({ length: 14 }, (_, n) => ({ ...offset(Math.floor((n + .5) * m.length / 14), [-34, 0, 34, 0][n % 4]), wait: 0 })).filter(s => loops.every(l => Math.hypot(l.x - s.x, l.y - s.y) > l.r + 60)) : [];
  view3d.load(track.theme, R.alt ? [R.main, R.alt] : [R.main], track.stations.map(([ci, n]) => [R.main[R.at[ci]], n]), veh, ramps, loops);
  view3d.setStars(stars);
  traffic = car ? TRAFFIC.map((_, n) => ({ i: (idx + (n + .6) * m.length / TRAFFIC.length) % m.length, lane: n % 2 ? 30 : -30, speed: 90 + (n % 3) * 20 })) : [];
  view3d.setTraffic(car ? TRAFFIC : []);
}

function update(dt: number) {
  if (mode !== 'play') return;
  const target = going ? veh.speed * (turbo ? 1.7 : 1) : 0;
  speed += Math.max(-260 * dt, Math.min(120 * dt, target - speed));
  doors = Math.max(0, doors - dt);
  for (const t of traffic) {
    const a = R.main[Math.floor(t.i)], b = R.main[(Math.floor(t.i) + 1) % R.main.length];
    t.i = (t.i + t.speed * dt / (Math.hypot(b.x - a.x, b.y - a.y) || 1)) % R.main.length;
  }
  if (inLoop) {
    // no stopping upside down: the car keeps a minimum speed until it is out
    theta += Math.max(speed, 270) * dt / inLoop.r;
    if (theta >= Math.PI * 2) { inLoop = null; lane = LOOP_SHIFT; }
    return;
  }
  // line up with the entrance shortly before a loop
  for (const l of loops) {
    const ahead = (l.i - Math.floor(idx) + R.main.length) % R.main.length;
    if (ahead < 16 && speed > 0) lane += (-LOOP_SHIFT - lane) * Math.min(1, dt * 8);
  }
  if (veh.kind === 'car') {
    lane = Math.max(-LANE, Math.min(LANE, lane + steer() * 110 * dt));
    const c = carPose();
    for (const s of stars) {
      s.wait = Math.max(0, s.wait - dt);
      if (!s.wait && Math.hypot(s.x - c.x, s.y - c.y) < 30) { s.wait = 12; score++; tone(880, .12, 'sine', .2); tone(1320, .2, 'sine', .2, .08); }
    }
    if (!hop && speed > 60 && ramps.some(r => Math.hypot(r.x - c.x, r.y - c.y) < 34)) { hop = .001; airborne = true; tone(330, .5, 'sine', .15); tone(660, .4, 'sine', .12, .15); }
    if (hop) { hop += dt / .8; if (hop >= 1) { hop = 0; airborne = false; tone(90, .15, 'square', .1); } }
    // near a fork, the side of the road he is on picks the way
    if (R.alt && speed > 0) {
      const ahead = (Math.floor(idx) - R.fork + R.main.length) % R.main.length;
      if (ahead > R.main.length - 14) {
        const o = R.main[R.fork], u = R.main[R.fork + 30], v = R.alt[R.fork + 30];
        const side = Math.sign((u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x));
        useAlt = lane * side > 8;
      }
    }
  }
  let left = speed * dt;
  while (left > 0.001) {
    const path = curAlt && R.alt ? R.alt : R.main;
    const i = Math.floor(idx), a = path[i % path.length], b = path[(i + 1) % path.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 0.001, f = idx - i;
    const step = Math.min(left, len * (1 - f));
    left -= step;
    let nf = f + step / len;
    if (nf >= 0.999999) {
      idx = (i + 1) % path.length;
      // both routes share every point up to the fork, so switching there is seamless
      if (idx === R.fork) curAlt = useAlt;
      if (idx === 0) idx = 0;
    } else idx = i + nf;
    const p = curAlt && R.alt ? R.alt : R.main;
    const j = Math.floor(idx), q = p[j % p.length], r = p[(j + 1) % p.length], t = idx - j;
    trail.push({ x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t });
    const l = Number.isInteger(idx) ? loops.find(l => l.i === idx) : undefined;
    if (l) { inLoop = l; theta = 0; lane = -LOOP_SHIFT; tone(300, .5, 'sine', .15); tone(450, .5, 'sine', .15, .25); tone(600, .8, 'sine', .15, .5); break; }
  }
  if (trail.length > 1500) trail.splice(0, trail.length - 1200);
  // trains have the recorded ride loop; cars keep a synthetic engine note
  clack += speed * dt;
  if (clack > 90) { clack = 0; if (veh.kind === 'car') tone(70 + speed / 4, .09, 'sawtooth', .025); }
}

function carPose() {
  if (inLoop) {
    const { x, y, a, r } = inLoop, off = LOOP_SHIFT * (theta / Math.PI - 1), f = r * Math.sin(theta);
    return { x: x + Math.cos(a) * f - Math.sin(a) * off, y: y + Math.sin(a) * f + Math.cos(a) * off, a };
  }
  const p = along(0);
  return { x: p.x - Math.sin(p.a) * lane, y: p.y + Math.cos(p.a) * lane, a: p.a + steer() * (speed > 0 ? .22 : 0) };
}

function trafficPose(t: { i: number; lane: number }) {
  const j = Math.floor(t.i), f = t.i - j, a = R.main[j], b = R.main[(j + 1) % R.main.length], h = Math.atan2(b.y - a.y, b.x - a.x);
  const x = a.x + (b.x - a.x) * f - Math.sin(h) * t.lane, y = a.y + (b.y - a.y) * f + Math.cos(h) * t.lane;
  const lift = Math.max(0, ...ramps.map(r => 15 * (1 - Math.hypot(r.x - x, r.y - y) / 70)));
  return { x, y, a: h, lift };
}

// ---------- drawing ----------
function along(dist: number): P & { a: number } {
  for (let i = trail.length - 1; i > 0; i--) {
    const a = trail[i], b = trail[i - 1], l = Math.hypot(a.x - b.x, a.y - b.y);
    if (l >= dist && l > 0) { const t = dist / l; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: Math.atan2(a.y - b.y, a.x - b.x) }; }
    dist -= l;
  }
  return { ...trail[0], a: 0 };
}

function stroke(c: CanvasRenderingContext2D, pts: P[], w: number, color: string, dash: number[] = []) {
  c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.lineJoin = 'round';
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.stroke(); c.setLineDash([]);
}

const BG = { toy: '#c89b6a', desert: '#e3b778', snow: '#e8f1f8', beach: '#ecd9a0', tunnel: '#3a3f4b', country: '#7ec850', mountain: '#6aa86a', race: '#58a548', city: '#b9bcc2' };
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function scenery(c: CanvasRenderingContext2D, t: Track, lines: P[]) {
  seed = 7 + TRACKS.indexOf(t);
  for (let n = 0; n < 130; n++) {
    const x = rnd() * 1400 - 200, y = rnd() * 860 - 150, k = rnd();
    if (lines.some(p => Math.hypot(p.x - x, p.y - y) < 55)) continue;
    if (t.theme === 'tunnel') rr(x, y, 14, 14, 3, '#4a505e', c);
    else if (t.theme === 'city') { rr(x - 22, y - 22, 44, 44, 5, ['#e07a5f', '#f2cc8f', '#81b29a', '#6d8fc7'][n % 4], c); for (const d of [-12, 4]) rr(x + d, y - 8, 9, 9, 1, '#fff', c); }
    else if (t.theme === 'mountain' && k < .35) { c.fillStyle = '#8d8f94'; c.beginPath(); c.moveTo(x - 34, y + 24); c.lineTo(x, y - 34); c.lineTo(x + 34, y + 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 12, y - 14); c.lineTo(x, y - 34); c.lineTo(x + 12, y - 14); c.fill(); }
    else if (t.theme === 'race' && k < .3) rr(x - 16, y - 10, 32, 20, 4, ['#e8342a', '#ffc400', '#1677e6'][n % 3], c);
    else if (t.theme === 'toy') rr(x - 14, y - 14, 28, 28, 5, ['#e8342a', '#ffc400', '#1677e6', '#33b249'][n % 4], c);
    else if (t.theme === 'desert') { rr(x - 5, y - 18, 10, 36, 5, '#3f8f4f', c); rr(x - 15, y - 8, 30, 8, 4, '#3f8f4f', c); }
    else if (t.theme === 'snow') { circle(x, y + 3, 17, '#2f6b55', c); circle(x - 3, y - 4, 10, '#fff', c); }
    else if (t.theme === 'beach' && y > 470) circle(x, y + 60, 45, '#3aa7d8', c);
    else { circle(x, y + 3, 17, '#2f7d32', c); circle(x - 4, y - 3, 11, '#4ca64f', c); }
  }
}

function drawTrack(c: CanvasRenderingContext2D, t: Track, road: boolean) {
  const r = routes(t), all = r.alt ? [r.main, r.alt] : [r.main];
  c.fillStyle = BG[t.theme]; c.fillRect(-2000, -2000, 5000, 5000);
  scenery(c, t, all.flat());
  if (road) {
    for (const l of all) stroke(c, l, 62, '#fff');
    for (const l of all) stroke(c, l, 52, t.theme === 'toy' ? '#ff7a00' : '#4b4f57');
    for (const l of all) stroke(c, l, 3, '#ffd84d', [16, 16]);
  } else {
    for (const l of all) stroke(c, l, 40, t.theme === 'tunnel' ? '#666d7c' : '#a89f91');
    for (const l of all) stroke(c, l, 30, '#6b4a2f', [6, 10]);
    for (const l of all) { stroke(c, l, 20, '#d6dade'); stroke(c, l, 14, t.theme === 'tunnel' ? '#666d7c' : '#a89f91'); }
    for (const l of all) stroke(c, l, 14, '#6b4a2f', [6, 10]);
  }
  for (const [ci, size] of t.loops ?? []) {
    const p = r.main[r.at[ci]];
    for (const [w, col] of [[30, '#1d5fb8'], [18, '#ffc400']] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(p.x, p.y - size * .7, size * .7, 0, 7); c.stroke(); }
  }
  for (const [ci, name] of t.stations) {
    const p = r.main[r.at[ci]], y = p.y < 280 ? p.y - 45 : p.y + 45;
    rr(p.x - 70, y - 16, 140, 32, 8, '#fff', c);
    text(name, p.x, y, 20, '#1d3a8a', c);
  }
}

function fit(x: number, y: number, w: number, h: number) {
  const s = Math.min(w / 1000, h / 560);
  g.translate(x + (w - 1000 * s) / 2, y + (h - 560 * s) / 2); g.scale(s, s);
  return { s, ox: x + (w - 1000 * s) / 2, oy: y + (h - 560 * s) / 2 };
}

function button(x: number, y: number, w: number, h: number, fill: string, tap: () => void) {
  rr(x, y + 5 * U, w, h, 20 * U, 'rgba(0,0,0,.25)'); rr(x, y, w, h, 20 * U, fill);
  buttons.push({ x, y, w, h, tap });
}

const gl = document.getElementById('gl') as HTMLCanvasElement;
const view3d = new View(gl);
const thumbs = new Map(VEHICLES.map(v => { const i = new Image(); if (!v.parts) i.src = view3d.thumbnail(v); return [v, i]; }));
void kitReady.then(() => { for (const v of VEHICLES) if (v.parts) thumbs.get(v)!.src = view3d.thumbnail(v); });
let cam = 0, dtLast = 0;

function draw() {
  buttons = []; homeBtn = null;
  gl.style.display = mode === 'play' ? 'block' : 'none';
  g.clearRect(0, 0, W, H);
  if (mode !== 'play') { g.fillStyle = '#7ec850'; g.fillRect(0, 0, W, H); }
  if (mode === 'vehicle') {
    const tabs: [Kind, string, string][] = [['metro', 'Metro', '#1d5fb8'], ['train', 'CFR', '#2d3f7c'], ['rail', 'Fast', '#b5122a'], ['car', 'Cars', '#f07800']];
    const bw = 80 * U; // toy box: back to the launcher
    button(10 * U, 10 * U, bw, bw, '#ffc400', () => { location.href = '../index.html'; });
    text('🧸', 10 * U + bw / 2, 50 * U, 40 * U);
    const tw = (W - 50 * U - bw - 10 * U) / 4;
    tabs.forEach(([k, label, col], i) => {
      const x = 20 * U + bw + i * (tw + 10 * U);
      button(x, 10 * U, tw, 80 * U, col, () => { tab = k; tap(); });
      if (tab === k) { g.strokeStyle = '#fff'; g.lineWidth = 6 * U; g.beginPath(); g.roundRect(x, 10 * U, tw, 80 * U, 20 * U); g.stroke(); }
      text(label, x + tw / 2, 50 * U, 30 * U);
    });
    const list = VEHICLES.filter(v => v.kind === tab);
    const rows = list.length === 4 ? 2 : list.length <= 3 ? 1 : list.length <= 8 ? 2 : 3, cols = Math.ceil(list.length / rows);
    const cw = (W - (cols + 1) * 14 * U) / cols, ch = (H - 110 * U - rows * 14 * U) / rows;
    list.forEach((v, i) => {
      const x = 14 * U + (i % cols) * (cw + 14 * U), y = 108 * U + Math.floor(i / cols) * (ch + 14 * U);
      button(x, y, cw, ch, '#fff', () => { if (v.parts && !kitLoaded) return; veh = v; mode = 'track'; tap(); }); // models still loading
      const iw = Math.min(cw * .96, (ch - 40 * U) * 2);
      g.drawImage(thumbs.get(v)!, x + (cw - iw) / 2, y + (ch - 40 * U - iw / 2) / 2 + 4 * U, iw, iw / 2);
      text(v.name, x + cw / 2, y + ch - 24 * U, 24 * U, '#223');
    });
  } else if (mode === 'track') {
    const shown = TRACKS.filter(t => t.use === 'both' || (t.use === 'car') === (veh.kind === 'car'));
    const rows = Math.ceil((shown.length + 1) / 3);
    const cw = (W - 4 * 14 * U) / 3, ch = (H - (rows + 1) * 14 * U) / rows;
    button(14 * U, 14 * U, cw, ch, '#ffc400', () => { mode = 'vehicle'; });
    text('⬅', 14 * U + cw / 2, 14 * U + ch / 2, 90 * U, '#223');
    shown.forEach((t, i) => {
      const n = i + 1, x = 14 * U + (n % 3) * (cw + 14 * U), y = 14 * U + Math.floor(n / 3) * (ch + 14 * U);
      button(x, y, cw, ch, BG[t.theme], () => { track = t; start(); chime(); });
      g.save(); g.beginPath(); g.roundRect(x, y, cw, ch, 20 * U); g.clip(); fit(x, y, cw, ch); drawTrack(g, t, veh.kind === 'car'); g.restore();
      rr(x + cw * .15, y + ch - 38 * U, cw * .7, 32 * U, 10 * U, 'rgba(0,0,0,.6)');
      text(t.name, x + cw / 2, y + ch - 22 * U, 22 * U);
    });
  } else drawPlay();
  if (mode !== 'play') drawRemote();
}

// ---------- remote (TV): arrows move a ring between buttons, OK presses, holding Back/Escape leaves ----------
let kbd = false, focus: { x: number; y: number } | null = null, escHeld = 0;
function drawRemote() {
  if (escHeld) { // fills like the home button while Back is held
    const f = Math.min(1, (performance.now() - escHeld) / 1000), cx = W / 2, cy = H / 2, r = 70 * U;
    circle(cx, cy, r + 8 * U, 'rgba(0,0,0,.5)');
    g.fillStyle = '#ffc400'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); g.fill();
    text('🏠', cx, cy, 50 * U);
  }
  if (!kbd) return;
  const b = focused();
  if (!b) return;
  g.lineWidth = 8 * U; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(b.x - 4 * U, b.y - 4 * U, b.w + 8 * U, b.h + 8 * U, 24 * U); g.stroke();
  g.lineWidth = 3 * U; g.strokeStyle = '#e8284a'; g.beginPath(); g.roundRect(b.x - 8 * U, b.y - 8 * U, b.w + 16 * U, b.h + 16 * U, 28 * U); g.stroke();
}
function focused(): Btn | null {
  const at = focus && buttons.find(b => hit(b, focus!.x, focus!.y));
  if (at) return at;
  const first = (mode === 'vehicle' ? buttons[5] : mode === 'track' ? buttons[1] : null) ?? buttons[0] ?? null;
  if (first) focus = { x: first.x + first.w / 2, y: first.y + first.h / 2 };
  return first;
}
function moveFocus(dx: number, dy: number) {
  const f = focused(); if (!f) return;
  const fx = f.x + f.w / 2, fy = f.y + f.h / 2;
  let best: Btn | null = null, bs = 1e9;
  for (const b of buttons) {
    if (b === f) continue;
    const vx = b.x + b.w / 2 - fx, vy = b.y + b.h / 2 - fy, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
    if (along <= 1) continue;
    const sc = along + 2 * across; if (sc < bs) { bs = sc; best = b; }
  }
  if (best) { focus = { x: best.x + best.w / 2, y: best.y + best.h / 2 }; tap(); }
}

function drawPlay() {
  const bar = 120 * U;
  const car = veh.kind === 'car';
  const poses = car ? [carPose()] : Array.from({ length: veh.cars }, (_, i) => along(i * 63));
  view3d.moveTraffic(traffic.map(trafficPose));
  view3d.render(dtLast, poses, speed, doors > 0, cam, R.alt ? R.main[R.fork] : null, useAlt, inLoop ? inLoop.r * (1 - Math.cos(theta)) + 1 : Math.sin(Math.PI * hop) * 42, stars.map(s => !s.wait), inLoop ? { ...inLoop, theta } : null,
    loops.find(l => l === inLoop || Math.hypot(l.x - poses[0].x, l.y - poses[0].y) < 230) ?? null);
  if (car) {
    const s = 108 * U;
    ([-1, 1] as const).forEach((d, i) => {
      const bx = 14 * U + i * (s + 16 * U), by = H - s - 16 * U;
      button(bx, by, s, s, steer() === d ? '#ffc400' : 'rgba(255,255,255,.85)', () => {});
      buttons[buttons.length - 1].hold = d;
      text(d < 0 ? '◀' : '▶', bx + s / 2, by + s / 2, 54 * U, '#223');
    });
    rr((W - bar) / 2 - 65 * U, 10 * U, 130 * U, 56 * U, 28 * U, 'rgba(0,0,0,.45)');
    text(`⭐ ${score}`, (W - bar) / 2, 38 * U, 32 * U);
  }

  rr(W - bar, 0, bar, H, 0, 'rgba(0,0,0,.35)');
  const x = W - bar + 12 * U, w = bar - 24 * U;
  const slot = (H - 20 * U) / 4, bh = slot - 10 * U;
  const icon = (s: string, i: number, scale = 1) => text(s, x + w / 2, 12 * U + i * slot + bh / 2, Math.min(52 * U, bh * .55) * scale);
  button(x, 12 * U, w, bh, going ? '#e53935' : '#2eaf4a', goStop);
  icon(going ? 'STOP' : 'GO', 0, .65);
  button(x, 12 * U + slot, w, bh, turbo ? '#ff7a00' : '#6b7280', () => { turbo = !turbo; });
  icon('⚡', 1);
  button(x, 12 * U + 2 * slot, w, bh, '#1677e6', () => horn(veh.kind));
  icon('📣', 2);
  if (veh.kind !== 'car') { // only trains have doors
    button(x, 12 * U + 3 * slot, w, bh, '#8a3ffc', doDoors);
    icon('🚪', 3);
  }

  // junction switch: the arrow shows where the next pass through the fork goes
  if (R.alt && !car) {
    const s = 92 * U;
    button(W - bar - s - 12 * U, H - s - 14 * U, s, s, useAlt ? '#ff7a00' : '#ffc400', flipSwitch);
    text(useAlt ? '↪' : '⬆', W - bar - s / 2 - 12 * U, H - s / 2 - 14 * U, 56 * U, '#223');
  }
  const cs = 64 * U;
  button(20 * U + cs, 10 * U, cs, cs, 'rgba(255,255,255,.85)', () => { cam = (cam + 1) % 3; });
  text('🎥', 20 * U + cs * 1.5, 10 * U + cs / 2, 34 * U);
  // home needs a one-second hold so it isn't hit by accident
  const hs = 64 * U;
  homeBtn = { x: 10 * U, y: 10 * U, w: hs, h: hs, tap: () => {} };
  rr(homeBtn.x, homeBtn.y, hs, hs, 16 * U, 'rgba(255,255,255,.85)');
  if (homeHeld) rr(homeBtn.x, homeBtn.y + hs * (1 - Math.min(1, (performance.now() - homeHeld) / 1000)), hs, hs * Math.min(1, (performance.now() - homeHeld) / 1000), 8 * U, '#ffc400');
  text('🏠', homeBtn.x + hs / 2, homeBtn.y + hs / 2, 34 * U);
}

// ---------- input & loop ----------
const hit = (b: Btn, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
let homePointer = -1;
cv.addEventListener('pointerdown', e => {
  if (homeBtn && hit(homeBtn, e.clientX, e.clientY)) { homeHeld = performance.now(); homePointer = e.pointerId; return; }
  const b = [...buttons].reverse().find(b => hit(b, e.clientX, e.clientY));
  if (b?.hold) held.set(e.pointerId, b.hold); else b?.tap();
  dtLast = 0; draw(); // refresh hit areas so a second touch can't use the previous screen
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { held.delete((e as PointerEvent).pointerId); if ((e as PointerEvent).pointerId === homePointer) homeHeld = 0; });
const DIRS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// A held remote key must act once. Some TV WebViews don't flag repeats, so remember which keys are already down.
const down = new Set<string>();
addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') { if (!rep) escHeld = homeHeld = performance.now(); return; }
  const d = DIRS[e.key]; if (!d && e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); kbd = true;
  if (mode !== 'play') {
    if (d) moveFocus(d[0], d[1]); else if (!rep) { focused()?.tap(); focus = null; dtLast = 0; draw(); }
    return;
  }
  const car = veh.kind === 'car';
  if (e.key === 'ArrowLeft') { if (car) held.set(-10, -1); else if (!rep && R.alt) flipSwitch(); }
  else if (e.key === 'ArrowRight') { if (car) held.set(-11, 1); else if (!rep) turbo = !turbo; }
  else if (rep) return;
  else if (d && d[1] < 0) goStop(); // up: go/stop
  else if (d) { if (car) turbo = !turbo; else doDoors(); } // down: doors (trains) or turbo (cars)
  else horn(veh.kind); // OK: horn
});
addEventListener('keyup', e => {
  down.delete(e.key);
  if (e.key === 'ArrowLeft') held.delete(-10); if (e.key === 'ArrowRight') held.delete(-11);
  if (e.key === 'Escape') escHeld = homeHeld = 0;
});
addEventListener('pointerdown', () => { kbd = false; }, true);
cv.addEventListener('contextmenu', e => e.preventDefault());

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  U = Math.min(W / 800, H / 420);
  view3d.resize(W, H);
}
addEventListener('resize', resize); resize();

let last = performance.now();
function frame(now: number) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
  if (homeHeld && now - homeHeld > 1000) {
    homeHeld = escHeld = 0; going = false; focus = null;
    if (mode === 'vehicle') location.href = '../index.html'; else mode = 'vehicle';
  }
  dtLast = dt; update(dt); draw(); ambience();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
