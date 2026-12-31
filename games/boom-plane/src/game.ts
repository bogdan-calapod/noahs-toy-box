// Boom Plane: a plane crosses the sky again and again; each bomb takes the top floor off a building.
export {};
const $ = (id: string) => document.getElementById(id)!;
const cv = $('c') as HTMLCanvasElement, cx = cv.getContext('2d')!;
const H = 720, GROUND = 640, FLOOR = 46; // world units: the world is 720 high and as wide as the screen needs
let W = 1280, S = 1;
function resize() { const d = Math.min(devicePixelRatio, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; S = cv.height / H; W = cv.width / S; if (towns) newTown(false); }
let towns = 0; addEventListener('resize', resize);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---- sound (synth) ----
let ac: AudioContext | null = null, hum: OscillatorNode | null = null;
const audio = () => { ac ??= new AudioContext(); if (ac.state !== 'running') void ac.resume().catch(() => {}); return ac; };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { audio(); startHum(); }, true);
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()); });
function startHum() {
  if (hum || !ac) return;
  try { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 78; g.gain.value = .012; o.connect(g).connect(ac.destination); o.start(); hum = o; } catch { /* sound is optional */ }
}
function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide = 0) {
  try {
    const a = audio(), go = () => {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
      g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
    };
    if (a.state === 'running') go(); else void a.resume().then(go, () => {});
  } catch { /* sound is optional */ }
}
function boom(big: boolean) {
  tone(big ? 90 : 130, big ? 1 : .55, 'sine', big ? .3 : .22, 0, -60);
  try { // a burst of noise on top
    const a = audio(); if (a.state !== 'running') return;
    const len = Math.floor(a.sampleRate * (big ? .7 : .35)), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = big ? 700 : 1100; g.gain.value = big ? .35 : .22;
    s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start();
  } catch { /* sound is optional */ }
}

// ---- the town ----
type Building = { x: number; w: number; floors: number; shown: number; color: string; roof: number; lit: boolean[]; rust: { f: number; u: number; v: number; s: number; c: number }[]; dead: boolean };
const RUST = ['#7a4a22', '#8b5a2b', '#a0622d', '#5e3a1a', '#b5733a'];
const COLORS = ['#e0604a', '#4f9bd9', '#f0b93a', '#8e6bd1', '#52b788', '#f08a5d', '#ef7aa1', '#6fb7c9'];
let buildings: Building[] = [], stars = 0, rebuildT = 0, winT = 0;
const maxFloors = () => Math.max(1, Math.floor((GROUND - bottomAt(Math.min(PASSES - 1, plane.pass + 1)) - 12) / FLOOR)); // a rebuilt town never blocks the plane's next pass
function newTown(fresh = true) {
  buildings = []; let x = 270 + rnd(0, 40); // nothing right at the left edge, where the plane has only just come in and there is no time to aim
  while (x < W - 110) {
    const w = rnd(100, 150), floors = Math.min(2 + Math.floor(Math.random() * 4), maxFloors());
    buildings.push({ x, w, floors, shown: fresh ? 0 : floors, color: COLORS[Math.floor(Math.random() * COLORS.length)], roof: Math.floor(Math.random() * 3), lit: Array.from({ length: 40 }, () => Math.random() < .7), dead: false,
      rust: Array.from({ length: floors * 16 }, (_, i) => ({ f: Math.floor(i / 16), u: Math.random(), v: Math.random(), s: 3 + Math.floor(Math.random() * 3) * 2, c: Math.floor(Math.random() * RUST.length) })) }); // brown speckles, so the walls look rusty
    x += w + rnd(60, 130);
  }
  towns++; winT = 0; if (fresh) rebuildT = 1.6;
}
const topY = (b: Building) => GROUND - b.shown * FLOOR, logTop = (b: Building) => GROUND - b.floors * FLOOR; // what you see, and where a bomb counts as hitting

// ---- plane, bombs, effects ----
const plane = { x: -150, y: 150, t: 0, cool: 0, base: 150, pass: 0, mode: 'fly' as 'fly' | 'crash' | 'done', speed: 230, vy: 0, spin: 0, win: false, wait: 0 };
const STEP = 48, PASSES = 8, SKY = 150; // each pass is 48 lower; get through all 8 without touching a building and you win
const bottomAt = (pass: number) => SKY + pass * STEP + 36; // the lowest point of the plane (wheels) on a pass
const topOf = (b: Building) => topY(b) - 12;             // a building's top, with its roof
const tooTall = (b: Building, pass: number) => !b.dead && topOf(b) < bottomAt(pass);
const bombs: { x: number; y: number; vx: number; vy: number; a: number }[] = [];
type Fx = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; color: string; kind: 'brick' | 'puff' | 'ring' | 'star' | 'smoke'; rot: number };
const fx: Fx[] = [];
let shake = 0, shownScore = -1;
function dust(x: number, y: number, n: number, color = '#e9e2d3') { for (let i = 0; i < n; i++) fx.push({ x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-60, 60), vy: rnd(-90, -10), life: rnd(.7, 1.3), max: 1.3, r: rnd(14, 28), color, kind: 'puff', rot: 0 }); }
function bricks(x: number, y: number, w: number, color: string, n: number) { for (let i = 0; i < n; i++) fx.push({ x: x + rnd(-w / 2, w / 2), y, vx: rnd(-230, 230), vy: rnd(-420, -120), life: rnd(1, 1.6), max: 1.6, r: rnd(6, 13), color, kind: 'brick', rot: rnd(0, 6) }); }
function crash(b: Building) {
  plane.mode = 'crash'; plane.speed = 90; plane.vy = -120; boom(false); shake = 12; tone(300, .8, 'sawtooth', .1, 0, -220);
  fx.push({ x: plane.x + 20, y: plane.y, vx: 0, vy: 0, life: .5, max: .5, r: 24, color: '#ffd23f', kind: 'ring', rot: 0 });
  dust(plane.x, plane.y, 8, '#6b6b6b'); bricks(b.x + b.w / 2, topY(b), b.w, b.color, 8);
}
function drop() {
  if (plane.cool > 0 || plane.mode !== 'fly') return; plane.cool = .45;
  bombs.push({ x: plane.x + 10, y: plane.y + 30, vx: 190, vy: 40, a: 0 });
  tone(1300, .8, 'sine', .07, 0, -1000);
}
function hitBuilding(b: Building, x: number) {
  b.floors--; const y = topY(b);
  fx.push({ x, y, vx: 0, vy: 0, life: .45, max: .45, r: 20, color: '#ffd23f', kind: 'ring', rot: 0 });
  bricks(x, y, b.w, b.color, 12); dust(x, y, 7); shake = Math.max(shake, 8);
  if (b.floors <= 0) {
    b.dead = true; boom(true); dust(b.x + b.w / 2, GROUND - 20, 14); bricks(b.x + b.w / 2, GROUND - 40, b.w, b.color, 16); shake = 16; stars++;
    for (let i = 0; i < 8; i++) fx.push({ x: b.x + b.w / 2, y: GROUND - 60, vx: rnd(-160, 160), vy: rnd(-380, -160), life: 1.6, max: 1.6, r: rnd(14, 22), color: '#ffd23f', kind: 'star', rot: 0 });
    tone(523, .15, 'triangle', .1, .1); tone(784, .3, 'triangle', .1, .25);
  } else boom(false);
}

function update(dt: number) {
  plane.t += dt; plane.cool -= dt;
  if (plane.mode === 'fly') {
    plane.x += plane.speed * dt;
    plane.base += (SKY + plane.pass * STEP - plane.base) * Math.min(1, dt * 1.5);
    plane.y = plane.base + Math.sin(plane.t * 1.6) * 24 * (1 - plane.pass / PASSES);
    if (plane.x > W + 160) { // off the right edge, back in from the left, a little lower
      plane.pass++;
      if (plane.pass >= PASSES) { plane.mode = 'done'; plane.win = true; plane.wait = .4; tone(659, .2, 'triangle', .1); tone(784, .2, 'triangle', .1, .2); tone(988, .5, 'triangle', .1, .4); }
      else { plane.x = -160; $('left').textContent = '✈️ ' + '●'.repeat(PASSES - plane.pass) + '○'.repeat(plane.pass); }
    }
    for (const b of buildings) if (!b.dead && plane.x + 70 > b.x && plane.x - 60 < b.x + b.w && plane.y + 36 > topOf(b)) { crash(b); break; }
  } else if (plane.mode === 'crash') { // nose down and into the ground
    plane.vy += 700 * dt; plane.x += plane.speed * dt; plane.y += plane.vy * dt; plane.spin += dt * 3.5;
    if (plane.y >= GROUND - 30) {
      plane.mode = 'done'; plane.win = false; plane.wait = 1; boom(true); shake = 18; dust(plane.x, GROUND - 20, 14, '#8a8a8a');
      fx.push({ x: plane.x, y: GROUND - 30, vx: 0, vy: 0, life: .7, max: .7, r: 30, color: '#ffd23f', kind: 'ring', rot: 0 });
      bricks(plane.x, GROUND - 40, 60, '#d93a3a', 14);
    }
  } else if ((plane.wait -= dt) <= 0 && $('end').hidden) showEnd();
  if (plane.mode !== 'done' && Math.random() < dt * 14) fx.push({ x: plane.x - 70, y: plane.y + 8, vx: -20, vy: -8, life: 1, max: 1, r: 9, color: '#ffffff', kind: 'smoke', rot: 0 });
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i], oy = b.y; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a = Math.atan2(b.vy, b.vx);
    let gone = false;
    for (const bd of buildings) if (!bd.dead && b.x >= bd.x && b.x <= bd.x + bd.w && b.y >= logTop(bd) && oy < logTop(bd) + 30) { hitBuilding(bd, b.x); gone = true; break; }
    if (!gone && b.y >= GROUND) { dust(b.x, GROUND, 5, '#b9a778'); fx.push({ x: b.x, y: GROUND, vx: 0, vy: 0, life: .3, max: .3, r: 14, color: '#ffd23f', kind: 'ring', rot: 0 }); boom(false); gone = true; }
    if (gone) bombs.splice(i, 1);
  }
  for (const b of buildings) if (b.shown < b.floors) b.shown = Math.min(b.floors, b.shown + dt * 4); else if (b.shown > b.floors) b.shown = Math.max(b.floors, b.shown - dt * 7); // new floors rise, bombed floors drop away
  rebuildT -= dt; shake *= Math.pow(.02, dt);
  if (buildings.length && buildings.every(b => b.dead) && !winT) { winT = 2.2; tone(659, .2, 'triangle', .1, .3); tone(784, .2, 'triangle', .1, .5); tone(988, .5, 'triangle', .1, .7); }
  if (winT > 0) { winT -= dt; if (winT <= 0) newTown(); }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt; if (f.life <= 0) { fx.splice(i, 1); continue; }
    f.x += f.vx * dt; f.y += f.vy * dt; f.rot += dt * 6;
    if (f.kind === 'brick' || f.kind === 'star') { f.vy += 700 * dt; if (f.y > GROUND - f.r && f.vy > 0) { f.y = GROUND - f.r; f.vy *= -.35; f.vx *= .6; } }
    if (f.kind === 'puff') f.r += dt * 18;
    if (f.kind === 'ring') f.r += dt * 170;
  }
  if (shownScore !== stars) { shownScore = stars; $('score').textContent = '⭐ ' + stars; }
}

// ---- drawing ----
function drawBuilding(b: Building) {
  const n = Math.ceil(b.shown), bottom = GROUND;
  for (let f = 0; f < n; f++) {
    const y = bottom - (f + 1) * FLOOR, part = Math.min(1, b.shown - f), h = FLOOR * part; if (h <= 0) continue;
    cx.fillStyle = b.color; cx.fillRect(b.x, bottom - f * FLOOR - h, b.w, h);
    cx.fillStyle = 'rgba(0,0,0,.13)'; cx.fillRect(b.x, bottom - f * FLOOR - 4, b.w, 4); // a line between floors
    for (const r of b.rust) if (r.f === f && r.v * FLOOR < h - r.s) { cx.fillStyle = RUST[r.c]; cx.fillRect(Math.round(b.x + r.u * (b.w - r.s)), Math.round(bottom - f * FLOOR - h + r.v * FLOOR), r.s, r.s); }
    if (part < 1) continue;
    const cols = Math.max(2, Math.floor(b.w / 38)), gap = b.w / cols;
    for (let c = 0; c < cols; c++) { cx.fillStyle = b.lit[(f * 5 + c) % 40] ? '#fff3a6' : '#87a9bf'; cx.fillRect(b.x + c * gap + gap / 2 - 9, y + 11, 18, 22); }
  }
  const ty = topY(b);
  if (b.shown >= b.floors - .01 && b.floors > 0) { // the roof only stays on the top floor
    cx.fillStyle = 'rgba(0,0,0,.28)';
    if (b.roof === 0) cx.fillRect(b.x - 5, ty - 9, b.w + 10, 9);
    else if (b.roof === 1) { cx.beginPath(); cx.moveTo(b.x - 6, ty); cx.lineTo(b.x + b.w / 2, ty - 34); cx.lineTo(b.x + b.w + 6, ty); cx.fill(); }
    else { cx.fillRect(b.x - 5, ty - 9, b.w + 10, 9); cx.fillStyle = '#555'; cx.fillRect(b.x + b.w / 2 - 2, ty - 42, 4, 33); cx.fillStyle = '#e8284a'; cx.beginPath(); cx.arc(b.x + b.w / 2, ty - 44, 5, 0, 7); cx.fill(); }
  }
  if (n > 0) { cx.fillStyle = '#6b4a2b'; cx.fillRect(b.x + b.w / 2 - 12, GROUND - 34, 24, 34); } // door
}
function drawPlane() {
  cx.save(); cx.translate(plane.x, plane.y); cx.rotate(plane.mode === 'fly' ? Math.sin(plane.t * 1.6 + 1.2) * .06 : plane.mode === 'crash' ? .4 + plane.spin * .4 : 0);
  cx.fillStyle = '#d93a3a'; cx.beginPath(); cx.ellipse(0, 0, 72, 25, 0, 0, 7); cx.fill();                 // body
  cx.fillStyle = '#b52c2c'; cx.beginPath(); cx.moveTo(-58, -4); cx.lineTo(-92, -38); cx.lineTo(-74, -38); cx.lineTo(-40, -10); cx.fill(); // tail
  cx.fillStyle = '#f2f2f2'; cx.beginPath(); cx.ellipse(-12, 4, 28, 13, -.2, 0, 7); cx.fill();            // wing
  cx.fillStyle = '#bfe7ff'; cx.beginPath(); cx.arc(18, -18, 17, Math.PI, 0); cx.fill();                    // cockpit glass
  cx.fillStyle = '#e8b27a'; cx.beginPath(); cx.arc(18, -20, 11, 0, 7); cx.fill();                           // pilot
  cx.fillStyle = '#333'; cx.fillRect(10, -25, 18, 6); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(15, -22, 3, 0, 7); cx.arc(24, -22, 3, 0, 7); cx.fill(); // goggles
  cx.fillStyle = '#444'; cx.beginPath(); cx.arc(-10, 30, 9, 0, 7); cx.arc(30, 29, 9, 0, 7); cx.fill();    // wheels
  cx.strokeStyle = '#333'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(-10, 22); cx.lineTo(-10, 30); cx.moveTo(30, 22); cx.lineTo(30, 29); cx.stroke();
  cx.save(); cx.translate(74, 0); cx.fillStyle = '#f2c200'; cx.beginPath(); cx.arc(0, 0, 7, 0, 7); cx.fill(); // propeller
  cx.rotate(plane.t * 40); cx.fillStyle = '#555'; cx.fillRect(-3, -30, 6, 60); cx.restore();
  cx.restore();
}
function draw() {
  cx.setTransform(S, 0, 0, S, 0, 0);
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7cc8f5'); g.addColorStop(1, '#d8f1ff'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  cx.fillStyle = '#ffe566'; cx.beginPath(); cx.arc(W * .62, 120, 54, 0, 7); cx.fill();
  cx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 5; i++) { const x = ((i * 330 + plane.t * 14 * (1 + i % 2)) % (W + 300)) - 150, y = 70 + (i * 97) % 220; cx.beginPath(); cx.ellipse(x, y, 70, 24, 0, 0, 7); cx.ellipse(x + 40, y - 14, 46, 26, 0, 0, 7); cx.ellipse(x - 40, y - 8, 40, 20, 0, 0, 7); cx.fill(); }
  cx.save(); if (shake > .3) cx.translate(rnd(-shake, shake), rnd(-shake, shake));
  cx.fillStyle = '#7cc86a'; cx.fillRect(-20, GROUND, W + 40, H - GROUND + 20); cx.fillStyle = '#5eac52'; cx.fillRect(-20, GROUND, W + 40, 10);
  if (plane.mode === 'fly') drawPlane(); // low passes go behind the buildings; a crash is in front
  for (const b of buildings) if (!b.dead) drawBuilding(b);
  if (plane.mode === 'crash') drawPlane();
  for (const b of buildings) if (plane.mode === 'fly' && tooTall(b, plane.pass) && (plane.x < b.x + b.w + 260) && Math.sin(plane.t * 9) > -.3) { cx.font = '54px sans-serif'; cx.textAlign = 'center'; cx.fillText('⚠️', b.x + b.w / 2, topY(b) - 18 - (b.roof ? 34 : 0)); } // this one would be hit on this pass
  for (const f of fx) {
    const a = Math.max(0, f.life / f.max); cx.globalAlpha = f.kind === 'ring' ? a : f.kind === 'smoke' ? a * .6 : Math.min(1, a * 1.5);
    if (f.kind === 'brick') { cx.save(); cx.translate(f.x, f.y); cx.rotate(f.rot); cx.fillStyle = f.color; cx.fillRect(-f.r, -f.r * .6, f.r * 2, f.r * 1.2); cx.restore(); }
    else if (f.kind === 'ring') { cx.strokeStyle = f.color; cx.lineWidth = 10; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.stroke(); cx.fillStyle = '#ff8a1f'; cx.globalAlpha = a * .7; cx.beginPath(); cx.arc(f.x, f.y, f.r * .7, 0, 7); cx.fill(); }
    else if (f.kind === 'star') { cx.fillStyle = f.color; cx.font = f.r * 2 + 'px sans-serif'; cx.textAlign = 'center'; cx.fillText('★', f.x, f.y); }
    else { cx.fillStyle = f.color; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.fill(); }
    cx.globalAlpha = 1;
  }
  for (const b of bombs) { cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a); cx.fillStyle = '#2b2d33'; cx.beginPath(); cx.ellipse(0, 0, 20, 12, 0, 0, 7); cx.fill(); cx.fillStyle = '#e8284a'; cx.beginPath(); cx.moveTo(-14, 0); cx.lineTo(-30, -11); cx.lineTo(-30, 11); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(4, -3, 6, 6); cx.restore(); }
  cx.restore();
}

function showEnd() {
  $('final').textContent = (plane.win ? '🏆 ' : '💥 ') + '⭐ ' + stars; $('end').hidden = false; $('drop').hidden = true;
  $('end').querySelectorAll('.conf').forEach(e => e.remove());
  if (plane.win) for (let i = 0; i < 24; i++) { const s = document.createElement('span'); s.className = 'conf'; s.textContent = ['🎉', '⭐', '🎊', '✨'][i % 4]; s.style.left = (i * 4.2 + Math.random() * 3) + '%'; s.style.animationDelay = (-Math.random() * 3) + 's'; $('end').append(s); }
  ($('again') as HTMLElement).focus();
}
function restart() {
  stars = 0; shownScore = -1; Object.assign(plane, { x: -150, y: SKY, base: SKY, pass: 0, mode: 'fly', speed: 230, cool: 0, vy: 0, spin: 0, win: false }); bombs.length = 0; fx.length = 0;
  $('end').hidden = true; $('drop').hidden = false; $('left').textContent = '✈️ ' + '●'.repeat(PASSES); newTown();
}
$('again').addEventListener('click', restart);
// ---- controls: the button, a tap anywhere, or OK on a remote ----
$('drop').addEventListener('pointerdown', e => { e.stopPropagation(); drop(); $('drop').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('drop').addEventListener(n, () => $('drop').classList.remove('on'));
cv.addEventListener('pointerdown', drop);
let homeTimer = 0;
$('home').addEventListener('pointerdown', e => { e.stopPropagation(); homeTimer = window.setTimeout(() => { location.href = '../index.html'; }, 900); $('home').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('home').addEventListener(n, () => { clearTimeout(homeTimer); $('home').classList.remove('on'); });
addEventListener('contextmenu', e => e.preventDefault());
const down = new Set<string>(); // a held remote key acts once
addEventListener('blur', () => down.clear());
addEventListener('keydown', e => {
  const rep = e.repeat || down.has(e.key); down.add(e.key);
  if (e.key === 'Escape') { if (!rep) $('home').dispatchEvent(new PointerEvent('pointerdown')); return; }
  if (!$('end').hidden) return; // the again button takes the keys
  if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (!rep) drop(); }
});
addEventListener('keyup', e => { down.delete(e.key); if (e.key === 'Escape') { $('home').dispatchEvent(new PointerEvent('pointerup')); clearTimeout(homeTimer); } });

resize(); newTown(); $('left').textContent = '✈️ ' + '●'.repeat(PASSES);
let last = performance.now();
const loop = (now: number) => { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); draw(); loopId = requestAnimationFrame(loop); };
let loopId = requestAnimationFrame(loop);
(window as any).__plane = { update, draw, plane, buildings: () => buildings, bombs, drop, stop: () => cancelAnimationFrame(loopId), stars: () => stars, fx, restart };
