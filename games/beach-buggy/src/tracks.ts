/** The three tracks: a closed loop each, sampled into points with a direction and a sideways normal. */
export type Theme = {
  id: string; name: string; icon: string; sky: number; fog: number; ground: number; sea: number; road: number; edge: [number, number]; stripe: number;
  seaGlow?: boolean; sun: number;
};
export const THEMES: Theme[] = [
  { id: 'beach', name: 'Beach', icon: '🏖️', sky: 0x8fd3ff, fog: 0xbfe6ff, ground: 0xf2d58a, sea: 0x2b93d1, road: 0xc9a46a, edge: [0xe5533c, 0xffffff], stripe: 0xffffff, sun: 0xfff2d0 },
  { id: 'jungle', name: 'Jungle', icon: '🌴', sky: 0x9be0a8, fog: 0xc6ecc9, ground: 0x4fae4f, sea: 0x3a7a58, road: 0x8a5a33, edge: [0xf2b200, 0x3a2a14], stripe: 0xe8d9a0, sun: 0xfff6c0 },
  { id: 'volcano', name: 'Volcano', icon: '🌋', sky: 0x4a2a3a, fog: 0x6a3a40, ground: 0x3c3134, sea: 0xff6a1a, road: 0x57504f, edge: [0xff7a1a, 0x2b2b2b], stripe: 0xffb347, seaGlow: true, sun: 0xffc9a0 },
];
export const HALF = 8.5; // half the road width
export const N = 400;    // samples round the loop

const shapes: ((t: number) => [number, number])[] = [
  t => { const r = 135 + 24 * Math.sin(2 * t + .5) + 10 * Math.sin(3 * t); return [r * Math.cos(t), r * Math.sin(t)]; },
  t => { const r = 128 + 20 * Math.sin(3 * t) + 8 * Math.sin(5 * t + 1); return [r * Math.cos(t), r * Math.sin(t)]; },
  t => [175 * Math.cos(t) + 14 * Math.sin(3 * t), 98 * Math.sin(t) + 20 * Math.sin(2 * t)],
];

export type Track = { theme: Theme; x: Float32Array; z: Float32Array; tx: Float32Array; tz: Float32Array; len: number; step: number };
export function buildTrack(i: number): Track {
  const f = shapes[i], x = new Float32Array(N), z = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N);
  for (let k = 0; k < N; k++) { const [px, pz] = f(k / N * Math.PI * 2); x[k] = px; z[k] = pz; }
  // resample to equal spacing so cars move at an even rate along it
  let len = 0; for (let k = 0; k < N; k++) len += Math.hypot(x[(k + 1) % N] - x[k], z[(k + 1) % N] - z[k]);
  const ex = new Float32Array(N), ez = new Float32Array(N); let acc = 0, seg = 0, segLen = Math.hypot(x[1] - x[0], z[1] - z[0]);
  for (let k = 0; k < N; k++) {
    const want = k * len / N;
    while (acc + segLen < want && seg < N - 1) { acc += segLen; seg++; segLen = Math.hypot(x[(seg + 1) % N] - x[seg], z[(seg + 1) % N] - z[seg]); }
    const u = (want - acc) / segLen, b = (seg + 1) % N; ex[k] = x[seg] + (x[b] - x[seg]) * u; ez[k] = z[seg] + (z[b] - z[seg]) * u;
  }
  for (let k = 0; k < N; k++) { const a = (k + 1) % N, b = (k + N - 1) % N, dx = ex[a] - ex[b], dz = ez[a] - ez[b], l = Math.hypot(dx, dz); tx[k] = dx / l; tz[k] = dz / l; }
  return { theme: THEMES[i], x: ex, z: ez, tx, tz, len, step: len / N };
}
