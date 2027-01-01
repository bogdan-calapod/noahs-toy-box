import { ROWS, PER_SCENE, buildLevel, Level } from './levels';

const $ = (id: string) => document.getElementById(id)!;
const cv = $('c') as HTMLCanvasElement, g = cv.getContext('2d')!;
const T = 16, VH = ROWS * T, G = 680, JUMP = -290, RUN = 100;
let VW = 320, CH = VH;
// Whole-number scale only: with a fractional scale some game pixels are one screen pixel wider than others,
// so moving sprites change shape as they cross them and look like they shiver. Spare height becomes sky on top (or up to 16 px of sky is cropped).
function resize() {
  const dpr = devicePixelRatio || 1, dw = innerWidth * dpr, dh = innerHeight * dpr, f = Math.max(1, Math.floor(dh / VH)), s = dh / (f + 1) >= VH - 16 ? f + 1 : f; // may crop up to one empty sky row
  VW = Math.max(240, Math.ceil(dw / s)); CH = Math.max(VH - 16, Math.ceil(dh / s));
  cv.width = VW; cv.height = CH; cv.style.width = VW * s / dpr + 'px'; cv.style.height = CH * s / dpr + 'px';
  g.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();
// On TV the remote does everything, so the touch arrows are hidden.
if (localStorage.tv === '1') for (const id of ['left', 'right', 'jump']) $(id).style.display = 'none';

// ---- sound: square-wave blips ----
let ac: AudioContext | null = null;
const audio = () => { ac ??= new AudioContext(); if (ac.state !== 'running') void ac.resume().catch(() => {}); return ac; };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { if (ac && ac.state !== 'running') void ac.resume().catch(() => {}); }, true);
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()); });
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide = 0) {
  try {
    const a = audio(), go = () => {
      const o = a.createOscillator(), gn = a.createGain(), t = a.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
      gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(gn).connect(a.destination); o.start(t); o.stop(t + dur);
    };
    if (a.state === 'running') go(); else void a.resume().then(go, () => {});
  } catch { /* sound is optional */ }
}
const arp = (notes: number[], step: number, vol = .05) => notes.forEach((n, i) => tone(n, step * 1.6, 'square', vol, i * step));
// a little tune for each level (our own), played on a square wave with a triangle bass
const SONGS = [
  { m: [523, 0, 659, 784, 659, 0, 523, 587, 659, 0, 784, 880, 784, 659, 587, 0, 523, 0, 659, 784, 880, 0, 784, 659, 587, 659, 587, 523, 440, 0, 523, 0], b: [131, 175, 196, 131] },
  { m: [440, 0, 523, 659, 587, 0, 523, 440, 392, 0, 440, 523, 440, 0, 0, 0, 440, 523, 659, 784, 659, 587, 523, 0, 587, 523, 440, 392, 440, 0, 0, 0], b: [110, 131, 98, 110] },
  { m: [784, 0, 659, 0, 523, 0, 659, 784, 880, 0, 784, 0, 659, 0, 0, 0, 659, 0, 587, 0, 523, 0, 587, 659, 523, 0, 440, 0, 392, 0, 0, 0], b: [131, 110, 87, 98] },
];
let musicId = 0, beat = 0;
function startMusic() {
  stopMusic(); beat = 0;
  musicId = window.setInterval(() => {
    if (state !== 'play') return;
    const s = SONGS[li], f = s.m[beat % s.m.length], fast = P.inv > 0;
    if (f) tone(fast ? f * 2 : f, .13, 'square', .022);
    if (beat % 8 === 0) tone(s.b[(beat / 8 | 0) % 4], .5, 'triangle', .06);
    beat++;
  }, 150);
}
function stopMusic() { clearInterval(musicId); }

// ---- pixel sprites ----
function sprite(rows: string[], pal: Record<string, string>) {
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d')!;
  rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) { const col = pal[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); } } });
  return c;
}
function flipped(src: HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d')!; x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; }
const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.min(255, Math.round(v * k)); return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const BODY = [
  '....kkkkkk....', '..kkbbbbbbkk..', '.kbbbbbbbbbbk.', '.kbbbwwbbwwbk.', 'kbbbbwkbbwkbbk', 'kbbbbwkbbwkbbk',
  'kbbbbbbbbbbbbk', 'kbbbbbbkkbbbbk', 'kbbbbbbbbbbbbk', 'kdbbbbbbbbbbdk', '.kddbbbbbbddk.', '..kkddddddkk..'];
const FEET: Record<string, string[]> = {
  idle: ['...kffk.kffk..', '...kkkk.kkkk..'], walk1: ['..kffk...kffk.', '..kkkk...kkkk.'],
  walk2: ['....kffkffk...', '....kkkkkkk...'], jump: ['..kffk..kffk..', '..............'] };
export const COLORS = ['#e8443a', '#2f7fe0', '#34b85a', '#f2c230', '#9a55e0', '#ff7ab8'];
const hero = COLORS.map(c => {
  const pal = { k: '#1d1a2a', b: c, d: shade(c, .68), w: '#ffffff', f: '#f08a2a' };
  const r = ['idle', 'walk1', 'walk2', 'jump'].map(f => sprite([...BODY, ...FEET[f]], pal)); return { r, l: r.map(flipped) };
});
const ENEMY = ['..k..........k..', '.kpk........kpk.', '.kppkkkkkkkkppk.', 'kppppppppppppppk', 'kppwwwppppwwwppk', 'kppwkwppppwkwppk', 'kppppppppppppppk',
  'kpppkkkkkkkkpppk', 'kpppkwkwkwkwpppk', 'kppppppppppppppk', '.kppppppppppppk.', '..kkkkkkkkkkkk..'];
const epal = { k: '#1d1a2a', p: '#8a4ad0', w: '#ffffff', d: '#4a2a70' };
const enemyFr = [sprite([...ENEMY, '.kdk........kdk.'], epal), sprite([...ENEMY, '...kdk....kdk...'], epal)];
const cpal = { k: '#5a3a10', y: '#ffd23f', o: '#e89a1a', w: '#ffffff' };
const coinFr = [
  ['..kkkk..', '.kyyyyk.', 'kyywyyok', 'kywyyyok', 'kyyyyyok', 'kyyyyyok', '.kyyook.', '..kkkk..'],
  ['...kk...', '..kyyk..', '..kywk..', '..kyyk..', '..kyyk..', '..kyok..', '..kyok..', '...kk...'],
  ['...kk...', '...yk...', '...wk...', '...yk...', '...yk...', '...ok...', '...ok...', '...kk...'],
].map(r => sprite(r, cpal));

// ---- themes and tiles ----
type Theme = { icon: string; sky: [string, string]; far: string; near: string; dirt: string; dark: string; top: string; topDark: string; brick: string; rock: string; stars?: boolean; cloud: string };
const THEMES: Theme[] = [
  { icon: '🌳', sky: ['#6cc0f0', '#c8ecff'], far: '#8fd08a', near: '#4fae54', dirt: '#b0703a', dark: '#7a4a22', top: '#4ec24a', topDark: '#2e8a34', brick: '#d0603a', rock: '#8a8a94', cloud: '#ffffff' },
  { icon: '🏜️', sky: ['#f59e5a', '#ffe0a0'], far: '#f0c080', near: '#d89858', dirt: '#e0b468', dark: '#b88a40', top: '#f4d88c', topDark: '#d4b060', brick: '#c0683a', rock: '#a07a5a', cloud: '#fff2dc' },
  { icon: '❄️', sky: ['#1a2656', '#3e5492'], far: '#34487a', near: '#243658', dirt: '#6a7a9a', dark: '#4a5a7a', top: '#f4f8ff', topDark: '#bccae4', brick: '#5a6fa0', rock: '#7a8aaa', stars: true, cloud: '#8a9ac8' },
];
const hash = (x: number, y: number) => { let h = x * 374761393 + y * 668265263; h = (h ^ h >> 13) * 1274126177; return ((h ^ h >> 16) >>> 0) / 4294967296; };
function tile(draw: (x: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = c.height = T; draw(c.getContext('2d')!); return c; }
const tiles = THEMES.map(th => {
  const speck = (x: CanvasRenderingContext2D, from: number) => { x.fillStyle = th.dark; for (let i = 0; i < 9; i++) { const a = hash(i, 7), b = hash(i, 9); x.fillRect(a * 14 | 0, from + b * (14 - from) | 0, 2, 2); } };
  return {
    dirt: tile(x => { x.fillStyle = th.dirt; x.fillRect(0, 0, T, T); speck(x, 0); }),
    top: tile(x => { x.fillStyle = th.dirt; x.fillRect(0, 0, T, T); speck(x, 6); x.fillStyle = th.top; x.fillRect(0, 0, T, 5); x.fillStyle = th.topDark; for (let i = 0; i < T; i += 2) x.fillRect(i, 5, 2, (i / 2) % 2 ? 2 : 1); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 0, T, 1); }),
    brick: tile(x => { x.fillStyle = th.brick; x.fillRect(0, 0, T, T); x.fillStyle = 'rgba(0,0,0,.3)'; for (const y of [0, 8]) { x.fillRect(0, y + 7, T, 1); x.fillRect(y ? 4 : 11, y, 1, 7); } x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 0, T, 1); x.fillRect(0, 8, T, 1); }),
    rock: tile(x => { x.fillStyle = th.rock; x.fillRect(1, 1, 14, 14); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(2, 2, 10, 2); x.fillRect(2, 2, 2, 8); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(3, 13, 12, 2); x.fillRect(13, 4, 2, 11); x.fillStyle = '#1d1a2a'; x.fillRect(1, 0, 14, 1); x.fillRect(1, 15, 14, 1); x.fillRect(0, 1, 1, 14); x.fillRect(15, 1, 1, 14); }),
  };
});

// ---- game state ----
type Enemy = { x: number; y: number; vx: number; vy: number; w: number; h: number; alive: boolean; squash: number; dead: boolean; active: boolean };
type Coin = { x: number; y: number; got: boolean };
type Bit = { x: number; y: number; vx: number; vy: number; life: number; c: string; s: number; grav: number };
let lvl: Level, li = 0, ln = 0, color = 0, state: 'pick' | 'play' | 'goal' | 'end' = 'pick', time = 0, coins = 0, cam = 0, goalT = 0, flagY = 0;
let enemies: Enemy[] = [], coinList: Coin[] = [], power: { x: number; y: number; got: boolean } | null = null, bits: Bit[] = [];
const P = { x: 0, y: 0, vx: 0, vy: 0, w: 12, h: 14, ground: false, face: 1, coyote: 0, buffer: 0, hurt: 0, stun: 0, inv: 0, safeX: 0, safeY: 0, anim: 0 };
const held = new Map<number, -1 | 1>();

const solid = (tx: number, ty: number) => {
  if (tx < 0 || tx >= lvl.w) return true; if (ty < 0 || ty >= ROWS) return false;
  const ch = lvl.cols[tx][ty]; return ch === '#' || ch === 'B' || ch === 'R';
};
function moveBox(b: { x: number; y: number; vx: number; vy: number; w: number; h: number }, dt: number) {
  let hitX = false, ground = false;
  b.x += b.vx * dt;
  const t0 = Math.floor(b.y / T), t1 = Math.floor((b.y + b.h - 1) / T);
  if (b.vx > 0) { const tx = Math.floor((b.x + b.w - 1) / T); for (let ty = t0; ty <= t1; ty++) if (solid(tx, ty)) { b.x = tx * T - b.w; hitX = true; break; } }
  else if (b.vx < 0) { const tx = Math.floor(b.x / T); for (let ty = t0; ty <= t1; ty++) if (solid(tx, ty)) { b.x = (tx + 1) * T; hitX = true; break; } }
  b.y += b.vy * dt;
  const l = Math.floor(b.x / T), r = Math.floor((b.x + b.w - 1) / T);
  if (b.vy > 0) { const ty = Math.floor((b.y + b.h - 1) / T); for (let tx = l; tx <= r; tx++) if (solid(tx, ty)) { b.y = ty * T - b.h; b.vy = 0; ground = true; break; } }
  else if (b.vy < 0) { const ty = Math.floor(b.y / T); for (let tx = l; tx <= r; tx++) if (solid(tx, ty)) { b.y = (ty + 1) * T; b.vy = 0; tone(140, .06, 'square', .04); break; } }
  return { hitX, ground };
}
const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function burst(x: number, y: number, n: number, c: string, speed = 90, grav = 300) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = speed * (.4 + Math.random() * .6); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: .5 + Math.random() * .4, c, s: 2, grav }); } }

// best level finished per scene, so the level picker can show stars
const done: number[] = (() => { try { const v = JSON.parse(localStorage.hopDone || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } })();
function markDone() { done[li] = Math.max(done[li] ?? -1, ln); try { localStorage.hopDone = JSON.stringify(done); } catch { /* private mode */ } }

function loadLevel(i: number, n = 0) {
  li = i; ln = n; lvl = buildLevel(i, n); time = 0; bits = []; goalT = 0; flagY = 0;
  enemies = lvl.ents.filter(e => e.k === 'E').map(e => ({ x: e.x * T + 1, y: e.y * T + 4, vx: -24, vy: 0, w: 14, h: 12, alive: true, squash: 0, dead: false, active: false }));
  coinList = lvl.ents.filter(e => e.k === 'o').map(e => ({ x: e.x * T + 3, y: e.y * T + 3, got: false }));
  const s = lvl.ents.find(e => e.k === 'S'); power = s ? { x: s.x * T + 2, y: s.y * T + 2, got: false } : null;
  let gy = 0; while (gy < ROWS && !solid(lvl.start, gy)) gy++;
  Object.assign(P, { x: lvl.start * T + 2, y: gy * T - P.h, vx: 0, vy: 0, ground: false, face: 1, coyote: 0, buffer: 0, hurt: 0, stun: 0, inv: 0, safeX: lvl.start * T + 2, safeY: gy * T - P.h });
  cam = 0; state = 'play';
  $('lvl').textContent = Array.from({ length: PER_SCENE }, (_, k) => k < n ? '🚩' : k === n ? THEMES[i].icon : '⚪').join('');
  $('coins').textContent = '🪙 ' + coins;
  $('pick').hidden = $('box').hidden = $('end').hidden = true; $('hud').hidden = false;
  document.body.style.background = THEMES[i].sky[0]; startMusic();
}
function jump() { if (state === 'play') P.buffer = .16; }

function step(dt: number) {
  time += dt;
  const ctl = state === 'play' && P.stun <= 0;
  const dir = ctl ? Math.sign([...held.values()].reduce((a: number, b) => a + b, 0)) : 0;
  if (P.stun > 0) P.stun -= dt;
  else { const want = dir * RUN, acc = P.ground ? 1100 : 750; P.vx += Math.sign(want - P.vx) * Math.min(Math.abs(want - P.vx), acc * dt); }
  if (dir) P.face = dir;
  P.coyote = P.ground ? .1 : P.coyote - dt; P.buffer -= dt;
  if (state === 'play' && P.buffer > 0 && P.coyote > 0) { P.vy = JUMP; P.buffer = 0; P.coyote = 0; tone(280, .16, 'square', .05, 0, 420); }
  if (state === 'goal' && P.ground && goalT > .6) { P.vy = -160; } // happy hops at the flag
  P.vy = Math.min(P.vy + G * dt, 380);
  const r = moveBox(P, dt); P.ground = r.ground;
  if (P.ground && solid(Math.floor(P.x / T), Math.floor((P.y + P.h) / T)) && solid(Math.floor((P.x + P.w - 1) / T), Math.floor((P.y + P.h) / T))) { P.safeX = P.x; P.safeY = P.y; }
  if (P.y > VH + 30) { // fell down a gap: back on the last safe ground, no harm done
    Object.assign(P, { x: P.safeX, y: P.safeY - 2, vx: 0, vy: 0, hurt: 1.2 }); tone(500, .35, 'square', .05, 0, -350);
  }
  P.hurt -= dt; if (P.inv > 0) { P.inv -= dt; if (Math.random() < dt * 30) bits.push({ x: P.x + Math.random() * P.w, y: P.y + Math.random() * P.h, vx: 0, vy: -20, life: .4, c: `hsl(${Math.random() * 360},100%,70%)`, s: 2, grav: 0 }); }
  P.anim += Math.abs(P.vx) * dt;

  for (const e of enemies) {
    if (e.dead) { e.vy += G * dt; e.y += e.vy * dt; e.x += e.vx * dt; continue; }
    if (!e.alive) { e.squash -= dt; continue; }
    if (!e.active) { if (e.x < cam + VW + 48) e.active = true; else continue; }
    e.vy = Math.min(e.vy + G * dt, 380); const m = moveBox(e, dt);
    if (m.hitX) e.vx = -e.vx;
    else if (m.ground) { const ax = e.vx > 0 ? e.x + e.w : e.x - 1; if (!solid(Math.floor(ax / T), Math.floor((e.y + e.h) / T))) e.vx = -e.vx; } // turn at ledges
    if (state !== 'play' || !overlap(P, e)) continue;
    if (P.inv > 0) { e.dead = true; e.vy = -220; e.vx = P.vx >= 0 ? 60 : -60; tone(660, .12, 'square', .05, 0, 700); burst(e.x + 7, e.y + 6, 10, '#ffe36a'); }
    else if (P.vy > 30 && P.y + P.h - e.y < 10) { e.alive = false; e.squash = .5; P.vy = P.buffer > 0 || held.size ? JUMP * .85 : -210; tone(240, .12, 'square', .06, 0, -140); burst(e.x + 7, e.y + 10, 8, '#c9a0ff', 70); }
    else if (P.hurt <= 0) { P.hurt = 1.5; P.stun = .35; P.vx = (P.x + P.w / 2 < e.x + e.w / 2 ? -1 : 1) * 170; P.vy = -170; tone(180, .3, 'sawtooth', .05, 0, -80); }
  }
  enemies = enemies.filter(e => !(e.dead && e.y > VH + 40) && !(!e.alive && !e.dead && e.squash <= 0));
  for (const c of coinList) if (!c.got && overlap(P, { x: c.x, y: c.y, w: 10, h: 10 })) { c.got = true; coins++; $('coins').textContent = '🪙 ' + coins; tone(988, .06, 'square', .05); tone(1319, .18, 'square', .05, .06); burst(c.x + 5, c.y + 5, 6, '#ffd23f', 60, 0); }
  if (power && !power.got && overlap(P, { x: power.x, y: power.y + Math.sin(time * 4) * 2, w: 12, h: 12 })) { power.got = true; P.inv = 10; arp([523, 659, 784, 1047, 1319], .06); burst(power.x + 6, power.y + 6, 16, '#ffffff', 120, 0); }
  if (state === 'play' && P.x + P.w > lvl.flag * T + 6) { state = 'goal'; goalT = 0; markDone(); held.clear(); P.vx = 0; arp([523, 659, 784, 1047, 784, 1047], .11, .06); }
  if (state === 'goal') {
    goalT += dt; flagY = Math.min(1, goalT / 1.2);
    if (Math.random() < dt * 20) burst(lvl.flag * T + 8 + (Math.random() - .5) * 120, 40 + Math.random() * 60, 6, `hsl(${Math.random() * 360},90%,65%)`, 80, 120);
    if (goalT > 2.8) { if (ln < PER_SCENE - 1) loadLevel(li, ln + 1); else showEnd(); }
  }
  for (const b of bits) { b.life -= dt; b.vy += b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
  bits = bits.filter(b => b.life > 0);
  const want = Math.max(0, Math.min(lvl.w * T - VW, P.x + 6 - VW * .4)); cam += (want - cam) * Math.min(1, dt * 8);
}
function update(dt: number) { if (state === 'play' || state === 'goal') { step(dt / 2); step(dt / 2); } }

// ---- drawing ----
function draw() {
  const th = THEMES[li], tl = tiles[li], cx = Math.round(cam);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, CH); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, VW, CH);
  g.translate(0, CH - VH); // the level sits on the bottom edge
  if (th.stars) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = (hash(i, 1) * 900 - cx * .05) % VW, y = hash(i, 2) * 110; g.fillRect((x + VW) % VW | 0, y | 0, 1, 1); } g.fillStyle = '#fff6c8'; g.fillRect(VW - 60, 18, 14, 14); g.fillStyle = th.sky[0]; g.fillRect(VW - 55, 16, 12, 12); }
  else { g.fillStyle = li ? '#fff2a8' : '#fff6a0'; g.fillRect(VW - 56, 16, 18, 18); }
  g.fillStyle = th.cloud; for (let i = 0; i < 6; i++) { const x = ((i * 137 - cx * .15) % (VW + 80) + VW + 80) % (VW + 80) - 40, y = 14 + hash(i, 3) * 50 | 0; g.fillRect(x | 0, y, 30, 6); g.fillRect((x | 0) + 6, y - 5, 16, 5); g.fillRect((x | 0) + 4, y + 6, 22, 3); }
  for (const [k, col, base, amp] of [[.3, th.far, 120, 26], [.6, th.near, 146, 18]] as [number, string, number, number][]) {
    g.fillStyle = col;
    for (let x = 0; x < VW; x += 4) { const wx = x + cx * k, h = Math.round((Math.sin(wx / 60) * amp + Math.sin(wx / 23) * amp * .35) / 4) * 4; g.fillRect(x, base - h, 4, VH); }
  }
  const c0 = Math.max(0, Math.floor(cx / T)), c1 = Math.min(lvl.w - 1, Math.ceil((cx + VW) / T));
  for (let x = c0; x <= c1; x++) for (let y = 0; y < ROWS; y++) {
    const ch = lvl.cols[x][y]; if (ch === '.') continue;
    const img = ch === '#' ? (y > 0 && lvl.cols[x][y - 1] !== '#' ? tl.top : tl.dirt) : ch === 'B' ? tl.brick : tl.rock;
    g.drawImage(img, x * T - cx, y * T);
  }
  // the flag
  const fx = lvl.flag * T - cx + 7; let fg = 0; while (fg < ROWS && !solid(lvl.flag, fg)) fg++;
  g.fillStyle = '#e8e8e8'; g.fillRect(fx, fg * T - 130, 2, 130); g.fillStyle = '#ffd23f'; g.fillRect(fx - 2, fg * T - 136, 6, 6);
  const fy = Math.round(fg * T - 24 - flagY * 100); g.fillStyle = COLORS[color];
  for (let i = 0; i < 14; i++) g.fillRect(fx + 2, fy + i, 20 - Math.abs(7 - i) * 2.6 | 0, 1);
  g.fillStyle = '#fff'; g.fillRect(fx + 6, fy + 5, 4, 4);
  // coins, power gem, enemies
  const cf = [0, 1, 2, 1][Math.floor(time * 8) % 4];
  for (const c of coinList) if (!c.got && c.x - cx > -12 && c.x - cx < VW + 12) g.drawImage(coinFr[cf], c.x - cx + 1, c.y + 1);
  if (power && !power.got) {
    const px = power.x - cx, py = Math.round(power.y + Math.sin(time * 4) * 2);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.abs(x - 5.5) + Math.abs(y - 5.5); if (d > 6) continue; g.fillStyle = d > 5 ? '#1d1a2a' : `hsl(${(time * 200 + y * 30) % 360},95%,${d < 2 ? 85 : 62}%)`; g.fillRect(px + x, py + y, 1, 1); }
  }
  for (const e of enemies) {
    const ex = Math.round(e.x) - cx - 1, ey = Math.round(e.y - 1);
    if (!e.alive && !e.dead) { g.drawImage(enemyFr[0], ex, ey + 8, 16, 5); continue; }
    if (e.dead) { g.save(); g.translate(ex + 8, ey + 6); g.scale(1, -1); g.drawImage(enemyFr[0], -8, -6); g.restore(); continue; }
    g.drawImage(enemyFr[Math.floor(time * 6) % 2], ex, ey);
  }
  // the hero
  if (!(P.hurt > 0 && Math.floor(time * 14) % 2)) {
    const fr = !P.ground ? 3 : Math.abs(P.vx) > 10 ? 1 + (Math.floor(P.anim / 10) % 2) : 0;
    const ci = P.inv > 0 && !(P.inv < 2 && Math.floor(time * 8) % 2) ? Math.floor(time * 14) % COLORS.length : color;
    g.drawImage((P.face < 0 ? hero[ci].l : hero[ci].r)[fr], Math.round(P.x) - cx - 1, Math.round(P.y));
  }
  for (const b of bits) { g.fillStyle = b.c; g.fillRect(Math.round(b.x) - cx, Math.round(b.y), b.s, b.s); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (P.inv > 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(VW / 2 - 41, 30, 82, 6); g.fillStyle = `hsl(${time * 300 % 360},95%,65%)`; g.fillRect(VW / 2 - 40, 31, 80 * P.inv / 10, 4); }
}

function showEnd() {
  state = 'end'; stopMusic(); $('final').textContent = '🏆 🪙' + coins; $('end').hidden = false;
  $('end').querySelectorAll('.conf').forEach(e => e.remove());
  for (let i = 0; i < 24; i++) { const s = document.createElement('span'); s.className = 'conf'; s.textContent = ['🎉', '⭐', '🪙', '✨'][i % 4]; s.style.left = (i * 4.2 + Math.random() * 3) + '%'; s.style.animationDelay = (-Math.random() * 3) + 's'; $('end').append(s); }
  ($('again') as HTMLElement).focus();
}

// ---- picker: colour, then scene, then level (a ⬅️ card goes back a step) ----
function heroImg(i: number) { const img = new Image(), c = document.createElement('canvas'); c.width = 14; c.height = 14; c.getContext('2d')!.drawImage(hero[i].r[0], 0, 0); img.src = c.toDataURL(); img.alt = ''; return img; }
function showPick(stage: 'color' | 'scene' | 'level') {
  state = 'pick'; stopMusic(); held.clear();
  const row = $('pick'); row.replaceChildren(); row.hidden = $('box').hidden = false; $('hud').hidden = $('end').hidden = true; document.body.style.background = '#7ec8f0';
  row.className = stage;
  let focus: HTMLElement | null = null;
  const card = (fill: (b: HTMLButtonElement) => void, go: () => void) => { const b = document.createElement('button'); fill(b); b.addEventListener('click', () => { audio(); go(); }); row.append(b); return b; };
  if (stage !== 'color') card(b => { b.textContent = '⬅️'; b.className = 'back'; b.setAttribute('aria-label', 'Back'); }, () => showPick(stage === 'level' ? 'scene' : 'color'));
  if (stage === 'color') for (let i = 0; i < COLORS.length; i++) { const b = card(b => { b.append(heroImg(i)); b.style.background = shade(COLORS[i], 1.25); }, () => { color = i; showPick('scene'); }); if (i === color) focus = b; }
  else if (stage === 'scene') for (let i = 0; i < THEMES.length; i++) { const b = card(b => { b.textContent = THEMES[i].icon; b.style.background = THEMES[i].sky[0]; }, () => { li = i; showPick('level'); }); if (i === li) focus = b; }
  else {
    const best = done[li] ?? -1;
    for (let k = 0; k < PER_SCENE; k++) {
      const b = card(b => { b.innerHTML = `<span>${k + 1}</span><i>${k <= best ? '⭐' : ''}</i>`; b.style.background = THEMES[li].sky[0]; b.style.color = li === 2 ? '#fff' : '#223'; b.setAttribute('aria-label', 'Level ' + (k + 1)); }, () => { coins = 0; loadLevel(li, k); });
      if (k === Math.min(best + 1, PER_SCENE - 1)) focus = b;
    }
  }
  focusCard(focus ?? row.firstElementChild as HTMLElement);
}
function focusCard(b: HTMLElement | null) { if (!b) return; b.focus({ preventScroll: true }); const row = $('pick'); if (b.parentElement === row) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; }
function moveFocus(dx: number) {
  const list = [...document.querySelectorAll<HTMLElement>('#pick button, #box')].filter(b => !b.closest('[hidden]') && !b.hidden), i = list.indexOf(document.activeElement as HTMLElement);
  focusCard(list[i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + dx))] ?? null);
}

// ---- controls ----
for (const [id, dir] of [['left', -1], ['right', 1]] as const) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { held.set(e.pointerId, dir); b.classList.add('on'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, e => { held.delete((e as PointerEvent).pointerId); b.classList.remove('on'); });
}
$('jump').addEventListener('pointerdown', () => { jump(); $('jump').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => $('jump').classList.remove('on'));
$('again').addEventListener('click', () => { coins = 0; loadLevel(li, 0); });
let homeTimer = 0;
$('home').addEventListener('pointerdown', () => { homeTimer = window.setTimeout(() => showPick('level'), 900); $('home').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('home').addEventListener(n, () => { clearTimeout(homeTimer); $('home').classList.remove('on'); });
$('box').addEventListener('click', () => { location.href = '../index.html'; });
addEventListener('contextmenu', e => e.preventDefault());
const down = new Set<string>(); // a held remote key acts once
addEventListener('blur', () => down.clear()); document.addEventListener('visibilitychange', () => down.clear());
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') {
    if (rep) return;
    if (state !== 'pick') $('home').dispatchEvent(new PointerEvent('pointerdown'));
    else { $('box').classList.add('on'); homeTimer = window.setTimeout(() => { location.href = '../index.html'; }, 900); }
    return;
  }
  if (state === 'pick') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); moveFocus(e.key === 'ArrowLeft' ? -1 : 1); } return; }
  if (state === 'end') return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }
  if (e.key === 'ArrowLeft') held.set(-10, -1); else if (e.key === 'ArrowRight') held.set(-11, 1);
  else if (!rep && (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) jump();
});
addEventListener('keyup', e => {
  down.delete(e.key);
  if (e.key === 'ArrowLeft') held.delete(-10); if (e.key === 'ArrowRight') held.delete(-11);
  if (e.key === 'Escape') { $('home').dispatchEvent(new PointerEvent('pointerup')); clearTimeout(homeTimer); $('box').classList.remove('on'); }
});

let last = performance.now(), loopId = 0;
const loop = (now: number) => { const dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000)); last = now; if (state !== 'pick') { update(dt); draw(); } loopId = requestAnimationFrame(loop); };
loopId = requestAnimationFrame(loop);
showPick('color');
const auto = /play=(\d),(\d)(?:,(\d))?/.exec(location.hash); if (auto) { color = +auto[2]; coins = 0; loadLevel(+auto[1], +(auto[3] ?? 0)); } // #play=scene,colour[,level] (for testing)
(window as any).__hop = { P, held, jump, update, draw, lvl: () => lvl, enemies: () => enemies, state: () => state, coins: () => coins, stop: () => cancelAnimationFrame(loopId), li: () => li, ln: () => ln, loadLevel };
