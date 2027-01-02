import * as THREE from 'three';
import { mat } from './cars';

/**
 * The play mat: a 240 x 240 foam mat of 6 x 6 puzzle tiles, printed with roads, two roundabouts, a loop,
 * a car park, crossings and flowers (all painted into one texture), with 3D toy buildings, trees, benches,
 * traffic lights and signs standing on it. The mat's middle is (0, 0); x goes right, z goes down the map.
 */
export const HALF = 120, RW = 8; // mat half size, road width
type P = [number, number];
export type Loop = { pts: P[]; len: number[]; total: number };
export type Box = { x: number; z: number; hx: number; hz: number };
export type Circle = { x: number; z: number; r: number };

const ring = (cx: number, cz: number, R: number, n = 72): P[] => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * R, cz + Math.sin(i / n * Math.PI * 2) * R] as P);
function rrect(x0: number, z0: number, x1: number, z1: number, rc: number): P[] {
  const out: P[] = [], arc = (cx: number, cz: number, a0: number) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; out.push([cx + Math.cos(a) * rc, cz + Math.sin(a) * rc]); } };
  arc(x1 - rc, z1 - rc, 0); arc(x0 + rc, z1 - rc, Math.PI / 2); arc(x0 + rc, z0 + rc, Math.PI); arc(x1 - rc, z0 + rc, Math.PI * 1.5);
  return out;
}
function loop(pts: P[]): Loop {
  const len = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  return { pts, len, total: len[pts.length] };
}
/** Point and direction at distance s along a closed loop. */
export function along(l: Loop, s: number) {
  s = ((s % l.total) + l.total) % l.total; let i = 0; while (l.len[i + 1] < s) i++;
  const a = l.pts[i], b = l.pts[(i + 1) % l.pts.length], t = (s - l.len[i]) / (l.len[i + 1] - l.len[i]), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
  return { x: a[0] + dx * t, z: a[1] + dz * t, dx: dx / d, dz: dz / d };
}

// ---- the road plan ----
const A: P = [0, -38], B: P = [0, 52], R = 16;
const outer = rrect(-95, -105, 95, 105, 16), lp = rrect(-78, 22, -42, 82, 10);
const rings: P[][] = [ring(A[0], A[1], R), ring(B[0], B[1], R)];
const straights: [P, P][] = [
  [[0, -105], [0, A[1] - R]], [[0, A[1] + R], [0, B[1] - R]], [[0, B[1] + R], [0, 105]],
  [[-95, A[1]], [-R, A[1]]], [[R, A[1]], [95, A[1]]],
  [[R, B[1]], [95, B[1]]], [[-42, B[1]], [-R, B[1]]], [[-95, B[1]], [-78, B[1]]],
  [[-56, A[1]], [-56, -26]], // car park drive
];
const PARK = { x0: -72, z0: -26, x1: -40, z1: 8 };
export const LOOPS: Loop[] = [loop(outer), loop(rings[0]), loop(rings[1]), loop(lp)];

// ---- the road graph the player's car drives on: edges between junctions, two lanes each ----
export type Edge = { pts: P[]; len: number[]; total: number; a: number; b: number };
export type Node = { x: number; z: number; out: { e: number; end: 0 | 1 }[] };
export const NODES: Node[] = [], EDGES: Edge[] = [];
function dense(pts: P[], closed: boolean): P[] {
  const out: P[] = [], n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}
const nodeAt = (x: number, z: number) => { let i = NODES.findIndex(n => Math.hypot(n.x - x, n.z - z) < .5); if (i < 0) { i = NODES.length; NODES.push({ x, z, out: [] }); } return i; };
function addEdge(pts: P[]) {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const a = nodeAt(pts[0][0], pts[0][1]), b = nodeAt(pts[pts.length - 1][0], pts[pts.length - 1][1]), e = EDGES.length;
  EDGES.push({ pts, len, total: len[len.length - 1], a, b }); NODES[a].out.push({ e, end: 0 }); NODES[b].out.push({ e, end: 1 });
}
/** Split a road at the given junction points and add the pieces as edges. */
function split(path: P[], closed: boolean, at: P[]) {
  const d = dense(path, closed), cut = at.map(p => { let bi = 0, bd = 1e9; d.forEach((q, i) => { const dd = Math.hypot(q[0] - p[0], q[1] - p[1]); if (dd < bd) { bd = dd; bi = i; } }); d[bi] = [p[0], p[1]]; return bd < 1.5 ? bi : -1; }).filter(i => i >= 0);
  if (!closed) cut.push(0, d.length - 1);
  const idx = [...new Set(cut)].sort((x, y) => x - y);
  for (let k = 0; k < idx.length - (closed ? 0 : 1); k++) {
    const i0 = idx[k], i1 = idx[(k + 1) % idx.length], piece: P[] = [];
    for (let i = i0; ; i = (i + 1) % d.length) { piece.push(d[i]); if (i === i1 && piece.length > 1) break; }
    addEdge(piece);
  }
}
const ringNodes = (c: P): P[] => [[c[0], c[1] - R], [c[0] + R, c[1]], [c[0], c[1] + R], [c[0] - R, c[1]]];
split(outer, true, [[0, -105], [0, 105], [-95, A[1]], [95, A[1]], [95, B[1]], [-95, B[1]]]);
split(lp, true, [[-42, B[1]], [-78, B[1]]]);
split(rings[0], true, ringNodes(A)); split(rings[1], true, ringNodes(B));
for (const [a, b] of straights) split([a, b], false, a[0] === -95 && a[1] === A[1] ? [[-56, A[1]]] : []);
/** Point and direction (of growing s) at distance s along an edge. */
export function onEdge(e: Edge, s: number) {
  s = Math.max(0, Math.min(e.total, s)); let i = 0; while (i < e.len.length - 2 && e.len[i + 1] < s) i++;
  const a = e.pts[i], b = e.pts[i + 1], t = (s - e.len[i]) / ((e.len[i + 1] - e.len[i]) || 1), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
  return { x: a[0] + dx * t, z: a[1] + dz * t, dx: dx / d, dz: dz / d };
}

// points every unit along every road, for "is this spot on a road?"
const roadPts: P[] = [];
for (const path of [outer, lp, ...rings]) for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k < n; k++) roadPts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
for (const [a, b] of straights) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) roadPts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
export function roadDist(x: number, z: number) { let d = 1e9; for (const p of roadPts) { const dd = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (dd < d) d = dd; } return Math.sqrt(d); }
const inPark = (x: number, z: number, m = 0) => x > PARK.x0 - m && x < PARK.x1 + m && z > PARK.z0 - m && z < PARK.z1 + m;
const rnd = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- painting the mat ----
function paint(size: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!, S = size / (HALF * 2);
  const X = (x: number) => (x + HALF) * S, r = rnd(7);
  c.fillStyle = '#4cb847'; c.fillRect(0, 0, size, size);
  // foam texture: fine speckles
  for (let i = 0; i < size * 10; i++) { c.fillStyle = r() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,40,0,.08)'; c.fillRect(r() * size, r() * size, S * .25, S * .25); }
  const stroke = (pts: P[], closed: boolean) => { c.beginPath(); c.moveTo(X(pts[0][0]), X(pts[0][1])); for (const p of pts.slice(1)) c.lineTo(X(p[0]), X(p[1])); if (closed) c.closePath(); c.stroke(); };
  const all: [P[], boolean][] = [[outer, true], [lp, true], ...rings.map(p => [p, true] as [P[], boolean]), ...straights.map(s => [s as P[], false] as [P[], boolean])];
  c.lineJoin = c.lineCap = 'round';
  // car park
  c.fillStyle = '#5d6166'; c.fillRect(X(PARK.x0) - S * .4, X(PARK.z0) - S * .4, (PARK.x1 - PARK.x0 + .8) * S, (PARK.z1 - PARK.z0 + .8) * S);
  c.fillStyle = '#b3b6b9'; c.fillRect(X(PARK.x0), X(PARK.z0), (PARK.x1 - PARK.x0) * S, (PARK.z1 - PARK.z0) * S);
  c.strokeStyle = '#fff'; c.lineWidth = S * .35; c.setLineDash([]);
  for (let x = PARK.x0 + 2; x <= PARK.x1 - 2; x += 5) { c.beginPath(); c.moveTo(X(x), X(PARK.z1 - 1)); c.lineTo(X(x), X(PARK.z1 - 8)); c.stroke(); }
  c.fillStyle = '#fff'; c.font = `bold ${S * 4}px sans-serif`; c.textAlign = 'center';
  for (let x = PARK.x0 + 4.5; x < PARK.x1 - 2; x += 5) c.fillText('P', X(x), X(PARK.z1 - 3));
  // road edges, then the grey, then dashed centre lines
  c.strokeStyle = '#5d6166'; c.lineWidth = (RW + .8) * S; for (const [p, cl] of all) stroke(p, cl);
  c.strokeStyle = '#a4a7aa'; c.lineWidth = RW * S; for (const [p, cl] of all) stroke(p, cl);
  c.strokeStyle = '#ffffff'; c.lineWidth = .5 * S; c.setLineDash([2.2 * S, 2.4 * S]); c.lineCap = 'butt'; for (const [p, cl] of all) stroke(p, cl); c.setLineDash([]);
  // junctions: clear the centre lines where roads meet, then zebra crossings a little way out
  c.fillStyle = '#a4a7aa';
  for (const [a, b] of straights) for (const [e, o] of [[a, b], [b, a]] as [P, P][]) {
    c.beginPath(); c.arc(X(e[0]), X(e[1]), RW / 2 * S, 0, Math.PI * 2); c.fill();
    const dx = o[0] - e[0], dz = o[1] - e[1], d = Math.hypot(dx, dz); if (d < 16) continue;
    const ux = dx / d, uz = dz / d, cx = e[0] + ux * 7, cz = e[1] + uz * 7;
    c.save(); c.translate(X(cx), X(cz)); c.rotate(Math.atan2(uz, ux)); c.fillStyle = '#f4f4f4';
    for (let k = -3; k <= 3; k++) c.fillRect(-1.1 * S, (k * 1.1 - .35) * S, 2.2 * S, .7 * S);
    c.restore(); c.fillStyle = '#a4a7aa';
  }
  // a pond and a curved white fence in the park
  c.fillStyle = '#2f8fd8'; c.beginPath(); c.ellipse(X(66), X(8), 12 * S, 7 * S, .3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#bfe4ff'; c.lineWidth = .5 * S; c.beginPath(); c.ellipse(X(66), X(8), 9 * S, 4.5 * S, .3, 3.6, 5.2); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = .5 * S; c.beginPath(); c.arc(X(40), X(40), 22 * S, 3.5, 4.9); c.stroke();
  for (let a = 3.5; a < 4.9; a += .08) { c.beginPath(); c.moveTo(X(40 + Math.cos(a) * 21), X(40 + Math.sin(a) * 21)); c.lineTo(X(40 + Math.cos(a) * 23), X(40 + Math.sin(a) * 23)); c.stroke(); }
  // flowers: red and white dots on stalks
  for (let i = 0; i < 160; i++) {
    const x = (r() * 2 - 1) * 116, z = (r() * 2 - 1) * 116; if (roadDist(x, z) < RW || inPark(x, z, 3) || Math.hypot(x - 66, z - 8) < 14) continue;
    c.strokeStyle = '#2e7d32'; c.lineWidth = .25 * S; c.beginPath(); c.moveTo(X(x), X(z)); c.lineTo(X(x - .6), X(z + 1.6)); c.stroke();
    for (const [dx, dz, col] of [[0, 0, '#e53935'], [.9, 1, '#ffffff']] as [number, number, string][]) { c.fillStyle = col; c.beginPath(); c.arc(X(x + dx), X(z + dz), .55 * S, 0, 7); c.fill(); c.fillStyle = '#ffd54f'; c.beginPath(); c.arc(X(x + dx), X(z + dz), .2 * S, 0, 7); c.fill(); }
  }
  // puzzle tile seams with little jigsaw tabs
  c.strokeStyle = 'rgba(20,70,20,.45)'; c.lineWidth = .22 * S;
  for (let k = -80; k <= 80; k += 40) for (const vert of [true, false]) {
    c.beginPath();
    for (let t = -HALF; t < HALF; t += 5) {
      const s = ((t + HALF) / 5) % 2 ? 1 : -1, pt = (a: number, b: number) => vert ? [X(k + b), X(a)] : [X(a), X(k + b)];
      const p0 = pt(t, 0), p1 = pt(t + 1.8, 0), p2 = pt(t + 1.8, s * .9), p3 = pt(t + 3.2, s * .9), p4 = pt(t + 3.2, 0), p5 = pt(t + 5, 0);
      c.moveTo(p0[0], p0[1]); for (const p of [p1, p2, p3, p4, p5]) c.lineTo(p[0], p[1]);
    }
    c.stroke();
  }
  return cv;
}

// ---- 3D props ----
function windowsTex(wall: string, win: string, cols: number, rows: number) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d')!;
  c.fillStyle = wall; c.fillRect(0, 0, 128, 128);
  const w = 128 / cols, h = 128 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { c.fillStyle = '#263449'; c.fillRect(i * w + w * .18, j * h + h * .2, w * .64, h * .6); c.fillStyle = win; c.fillRect(i * w + w * .24, j * h + h * .26, w * .52, h * .48); c.fillStyle = '#263449'; c.fillRect(i * w + w * .48, j * h + h * .26, w * .04, h * .48); }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stripeTex(a: string, b: string, n: number) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const c = cv.getContext('2d')!;
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(i * 64 / n, 0, 64 / n + 1, 8); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export type Town = { group: THREE.Group; boxes: Box[]; circles: Circle[] };

export function buildTown(texSize: number): Town {
  const group = new THREE.Group(), boxes: Box[] = [], circles: Circle[] = [], r = rnd(11);
  const tex = new THREE.CanvasTexture(paint(texSize)); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const matTop = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
  group.add(matTop);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 1, HALF * 2), mat(0x3e9a3a)); edge.position.y = -.51; group.add(edge);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mat(0xc99a63)); floor.position.y = -1.02; group.add(floor);
  for (let i = -8; i <= 8; i++) { const plank = new THREE.Mesh(new THREE.BoxGeometry(1400, .02, .15), mat(0xa97a45)); plank.position.set(0, -1, i * 24 + 12 * Math.sign(i)); if (Math.abs(i * 24) > HALF + 4) group.add(plank); }

  const add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; group.add(o); return o; };
  const building = (x: number, z: number, w: number, h: number, d: number, wall: string, win: string, roof = 0xeeeeee) => {
    const side = new THREE.MeshLambertMaterial({ map: windowsTex(wall, win, Math.max(2, Math.round(w / 2.2)), Math.max(2, Math.round(h / 2.4)) ) }), sideD = new THREE.MeshLambertMaterial({ map: windowsTex(wall, win, Math.max(2, Math.round(d / 2.2)), Math.max(2, Math.round(h / 2.4))) }), top = mat(roof);
    add(new THREE.BoxGeometry(w, h, d), [sideD, sideD, top, top, side, side], x, h / 2, z);
    const rim = add(new THREE.BoxGeometry(w + .4, .4, d + .4), mat(roof), x, h + .2, z); rim.scale.y = 1;
    boxes.push({ x, z, hx: w / 2, hz: d / 2 });
  };
  const house = (x: number, z: number, ry: number, awning: string) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 4.2, 5), [mat(0xf5f5f5), mat(0xf5f5f5), mat(0xeeeeee), mat(0xeeeeee), new THREE.MeshLambertMaterial({ map: windowsTex('#f5f5f5', '#4f8fe0', 2, 1) }), mat(0xf5f5f5)]); body.position.y = 2.1; g.add(body);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, .1), mat(0x1f5fbf)); door.position.set(-1.6, .9, 2.52); g.add(door);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(6.6, .25, 2.6), new THREE.MeshLambertMaterial({ map: stripeTex(awning, '#ffffff', 10) })); aw.position.set(0, 4.5, 1.6); aw.rotation.x = .35; g.add(aw);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, .4, 5.4), mat(0xd84a35)); roof.position.y = 4.4; g.add(roof);
    const c = Math.abs(Math.cos(ry)) > .5; boxes.push({ x, z, hx: (c ? 3.3 : 2.8), hz: (c ? 2.8 : 3.3) });
  };
  const crown = new THREE.IcosahedronGeometry(1, 1), trunk = new THREE.CylinderGeometry(.35, .5, 2.4, 7);
  const trunks: THREE.Matrix4[] = [], crowns: [THREE.Matrix4, number][] = [], m4 = (x: number, y: number, z: number, sc: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
  const tree = (x: number, z: number, s = 1) => { // drawn as instances at the end (one draw call for all trunks, one for all crowns)
    trunks.push(m4(x, 1.2 * s, z, s));
    const greens = [0x5fcf8f, 0x3fae6a];
    for (const [dx, dy, dz, rr, k] of [[0, 3.4, 0, 1.9, 0], [1.1, 2.8, .4, 1.4, 1], [-1, 2.9, -.3, 1.5, 1], [.2, 4.3, -.2, 1.3, 0]] as number[][]) crowns.push([m4(x + dx * s, dy * s, z + dz * s, rr * s), greens[k]]);
    circles.push({ x, z, r: 1.4 * s });
  };
  const bench = (x: number, z: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g);
    for (const [w, h, d, y, zz] of [[4, .2, 1, .9, 0], [4, .8, .2, 1.5, -.45]] as number[][]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(0xe0382c)); m.position.set(0, y, zz); g.add(m); }
    for (const sx of [-1.6, 1.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .9, .9), mat(0xb02018)); l.position.set(sx, .45, 0); g.add(l); }
    circles.push({ x, z, r: 2 });
  };
  const pole = (x: number, z: number, h: number) => { add(new THREE.CylinderGeometry(.12, .12, h, 6), mat(0x333a44), x, h / 2, z); circles.push({ x, z, r: .5 }); };
  const trafficLight = (x: number, z: number, ry: number) => {
    pole(x, z, 4);
    const g = new THREE.Group(); g.position.set(x, 4.6, z); g.rotation.y = ry; group.add(g);
    const box = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.6, .5), mat(0x222222)); g.add(box);
    [0xe53935, 0xffb300, 0x43a047].forEach((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: c })); l.position.set(.26, .5 - i * .5, 0); g.add(l); });
  };
  const sign = (x: number, z: number, ry: number, kind: number) => {
    pole(x, z, 2.6);
    const g = new THREE.Group(); g.position.set(x, 3, z); g.rotation.y = ry; group.add(g);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .08, 20).rotateZ(Math.PI / 2), mat(kind ? 0xd32f2f : 0x1565c0)); g.add(disc);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.1, .25, 1), mat(0xffffff)); bar.position.x = .05; if (!kind) bar.rotation.x = Math.PI / 2; g.add(bar);
  };
  const barrier = (x: number, z: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(5, 1, .25), new THREE.MeshLambertMaterial({ map: stripeTex('#f6b73c', '#222222', 10) })); b.position.y = 1.3; g.add(b);
    for (const sx of [-2.2, 2.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 1.6, .25), mat(0x222222)); p.position.set(sx, .8, 0); g.add(p); }
    const c = Math.abs(Math.cos(ry)) > .5; boxes.push({ x, z, hx: c ? 2.6 : .4, hz: c ? .4 : 2.6 });
  };

  // roundabout A: three office blocks side by side
  building(-4.5, A[1] + 2, 5, 7, 6, '#1f5fbf', '#f6b04a', 0xffffff);
  building(0, A[1] - 1, 5, 10, 6, '#f5f5f5', '#2f6fd0', 0xd0d8e0);
  building(4.5, A[1] + 2.5, 5, 6, 6, '#e0473a', '#f6b04a', 0xffffff);
  // roundabout B: a toy castle with a clock tower
  {
    const [cx, cz] = B; add(new THREE.BoxGeometry(12, 4.5, 7), mat(0xf0b860), cx, 2.25, cz); boxes.push({ x: cx, z: cz, hx: 6, hz: 3.5 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(1, 1, .6), mat(0x1f3fa0), cx - 5 + i * 2, 5, cz + s * 3.2);
    add(new THREE.BoxGeometry(3, 3, .2), mat(0x2f8f6a), cx, 1.5, cz + 3.55);
    for (const [tx, tz] of [[-6.5, -3.5], [6.5, -3.5], [-6.5, 3.5], [6.5, 3.5]]) { add(new THREE.CylinderGeometry(1.1, 1.1, 7, 12), mat(0xf5f5f5), cx + tx, 3.5, cz + tz); add(new THREE.ConeGeometry(1.5, 3, 12), mat(0xd32f2f), cx + tx, 8.5, cz + tz); circles.push({ x: cx + tx, z: cz + tz, r: 1.3 }); }
    add(new THREE.BoxGeometry(2.4, 9, 2.4), mat(0x2f8f6a), cx, 4.5, cz); add(new THREE.ConeGeometry(2, 3, 4), mat(0xd32f2f), cx, 10.5, cz).rotation.y = Math.PI / 4;
    const face = add(new THREE.CylinderGeometry(.9, .9, .1, 20).rotateX(Math.PI / 2), mat(0xf6d27a), cx, 7.5, cz + 1.25); face.rotation.y = 0;
    add(new THREE.BoxGeometry(.1, .7, .06), mat(0x222222), cx, 7.7, cz + 1.32); add(new THREE.BoxGeometry(.5, .1, .06), mat(0x222222), cx + .2, 7.5, cz + 1.32);
  }
  // the loop: a big shop with a red and white striped roof
  {
    const cx = -60, cz = 52; add(new THREE.BoxGeometry(14, 4.5, 20), [mat(0xf5f5f5), new THREE.MeshLambertMaterial({ map: windowsTex('#f5f5f5', '#4f8fe0', 4, 1) }), mat(0xeeeeee), mat(0xeeeeee), mat(0xf5f5f5), mat(0xf5f5f5)], cx, 2.25, cz);
    const roof = add(new THREE.BoxGeometry(15, .5, 21), new THREE.MeshLambertMaterial({ map: stripeTex('#e0382c', '#ffffff', 14) }), cx, 4.75, cz); roof.rotation.y = 0;
    boxes.push({ x: cx, z: cz, hx: 7, hz: 10 });
  }
  // houses, offices and shops around the map
  house(-62, -72, 0, '#e0382c'); house(-30, -80, 0, '#1f5fbf'); house(40, 84, Math.PI, '#e0382c'); house(72, 80, Math.PI, '#f6b73c'); house(-20, 92, Math.PI, '#e0382c');
  building(55, -74, 12, 9, 9, '#f5f5f5', '#2f6fd0', 0x90a0b0); building(78, -60, 7, 6, 7, '#1f5fbf', '#f6b04a');
  building(30, -68, 6, 5, 6, '#e0473a', '#f6b04a'); building(-20, 20, 7, 5, 7, '#f6b73c', '#2f6fd0');
  // the park: benches, a barrier, trees
  bench(40, 14, Math.PI / 2); bench(40, 28, Math.PI / 2); bench(70, 28, Math.PI); barrier(-86, -86, Math.PI / 2); barrier(84, 95, 0);
  // traffic lights at roundabout A's entries and signs here and there
  trafficLight(-R - 4, A[1] + 5.5, Math.PI); trafficLight(R + 4, A[1] - 5.5, 0); trafficLight(-5.5, A[1] - R - 4, Math.PI / 2); trafficLight(5.5, A[1] + R + 4, -Math.PI / 2);
  sign(-20, B[1] - 6, Math.PI, 1); sign(20, B[1] + 6, 0, 0); sign(6, -100, -Math.PI / 2, 1); sign(-6, 100, Math.PI / 2, 0); sign(-90, 40, Math.PI, 0);
  // trees: fixed ones, then random ones on free grass
  for (const [x, z] of [[-80, -58], [-42, -56], [-12, -62], [20, -90], [40, -50], [85, -85], [60, 40], [80, 20], [28, 0], [-28, -12], [-14, 8], [-28, 38], [20, 70], [60, 92], [-86, 8]]) tree(x, z);
  let tries = 0;
  while (tries++ < 400 && circles.length < 75) {
    const x = (r() * 2 - 1) * 114, z = (r() * 2 - 1) * 114;
    if (roadDist(x, z) < RW / 2 + 3.5 || inPark(x, z, 4) || Math.hypot(x - 66, z - 8) < 14) continue;
    if (boxes.some(b => Math.abs(x - b.x) < b.hx + 3 && Math.abs(z - b.z) < b.hz + 3) || circles.some(c => Math.hypot(x - c.x, z - c.z) < c.r + 4)) continue;
    tree(x, z, .8 + r() * .5);
  }
  const ti = new THREE.InstancedMesh(trunk, mat(0xe0a050), trunks.length); trunks.forEach((m, i) => ti.setMatrixAt(i, m));
  const ci = new THREE.InstancedMesh(crown, new THREE.MeshLambertMaterial({ color: 0xffffff }), crowns.length), col = new THREE.Color();
  crowns.forEach(([m, c], i) => { ci.setMatrixAt(i, m); ci.setColorAt(i, col.setHex(c)); });
  ti.frustumCulled = ci.frustumCulled = false; group.add(ti, ci);
  return { group, boxes, circles };
}
