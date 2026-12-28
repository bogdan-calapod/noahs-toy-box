import * as THREE from 'three';

/** Weather is only looks and sound: it never changes how the ship handles. */
export type Mode = 'auto' | 'clear' | 'rain' | 'storm';
const ORDER: Mode[] = ['auto', 'clear', 'rain', 'storm'];
const LEVEL = { clear: 0, rain: 1, storm: 2 };
const ICON = ['☀️', '🌧️', '⛈️'];
// by level: clear, rain, storm
const SKY = [0x8fd3ff, 0x9fb0bd, 0x56606e].map(c => new THREE.Color(c));
const SEA = [0xffffff, 0xb4c3cf, 0x7f93a3].map(c => new THREE.Color(c));
const FOG: [number, number][] = [[90, 230], [65, 170], [40, 120]];
const HEMI = [2, 1.5, 1.1], SUN = [1.6, .9, .65];
const mix = (a: number[], l: number) => { const i = Math.min(1, Math.floor(l)); return a[i] + (a[i + 1] - a[i]) * (l - i); };
const mixC = (a: THREE.Color[], l: number, out: THREE.Color) => { const i = Math.min(1, Math.floor(l)); return out.copy(a[i]).lerp(a[i + 1], l - i); };

const WHITE = new THREE.Color(0xffffff);
const BOX = 35, TOP = 12, BOTTOM = -22; // rain falls in a box around the camera

export class Weather {
  mode: Mode = 'auto';
  level = 0; // 0 clear, 1 rain, 2 storm; moves slowly towards the target
  private target = 0; private autoT = 30; private flash = 0; private flashT = 6; private thunderIn = 0;
  private rain: THREE.LineSegments; private drops: Float32Array; private pos: Float32Array; private N: number;
  private noise?: AudioBuffer; private hiss?: GainNode; private hissNow = -1;
  private tmp = new THREE.Color();

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, private hemi: THREE.HemisphereLight, private sun: THREE.DirectionalLight,
              private seaMat: THREE.MeshLambertMaterial, tv: boolean, private audio: () => AudioContext) {
    this.N = tv ? 220 : 520; // fewer streaks for old TVs
    this.drops = new Float32Array(this.N * 3); this.pos = new Float32Array(this.N * 6);
    for (let i = 0; i < this.N; i++) this.drops.set([(Math.random() * 2 - 1) * BOX, BOTTOM + Math.random() * (TOP - BOTTOM), (Math.random() * 2 - 1) * BOX], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setDrawRange(0, 0);
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd8e8ff, transparent: true, opacity: .55, fog: false, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
  }

  /** Back to a clear sky, automatic, at the start of a game. */
  reset() { this.mode = 'auto'; this.level = this.target = 0; this.autoT = 25 + Math.random() * 20; this.flash = 0; this.flashT = 6; this.thunderIn = 0; this.silence(); this.apply(); }
  /** auto -> clear -> rain -> storm -> auto */
  cycle() { this.mode = ORDER[(ORDER.indexOf(this.mode) + 1) % ORDER.length]; if (this.mode === 'auto') this.autoT = 20 + Math.random() * 20; return this.mode; }
  icon() { return ICON[this.mode === 'auto' ? Math.round(this.level) : LEVEL[this.mode]]; }

  update(dt: number) {
    if (this.mode === 'auto') {
      this.autoT -= dt;
      if (this.autoT <= 0) { // drift to a neighbouring kind of weather
        const r = Math.random(), t = this.target;
        this.target = t === 0 ? (r < .75 ? 1 : 0) : t === 1 ? (r < .35 ? 2 : r < .75 ? 0 : 1) : 1;
        this.autoT = 45 + Math.random() * 45;
      }
    } else this.target = LEVEL[this.mode];
    this.level += Math.max(-dt / 6, Math.min(dt / 6, this.target - this.level)); // six seconds to change
    this.apply(dt);
  }

  private apply(dt = 0) {
    const l = this.level;
    // lightning: a quick double flash, thunder a moment later
    if (l > 1.4 && dt) {
      this.flashT -= dt;
      if (this.flashT <= 0) { this.flash = 1.3; this.flashT = 5 + Math.random() * 7; this.thunderIn = .4 + Math.random() * 1.3; }
    }
    this.flash = Math.max(0, this.flash - dt * 3);
    const fl = this.flash > 1 || (this.flash > .45 && this.flash < .8) ? 0 : Math.min(1, this.flash); // gap between the two flashes
    if (this.thunderIn > 0 && dt && (this.thunderIn -= dt) <= 0) { try { this.thunder(); } catch { /* ignore */ } }

    const sky = mixC(SKY, l, this.tmp).lerp(WHITE, fl * .7);
    (this.scene.background as THREE.Color).copy(sky);
    const fog = this.scene.fog as THREE.Fog; fog.color.copy(sky); fog.near = mix(FOG.map(f => f[0]), l); fog.far = mix(FOG.map(f => f[1]), l);
    this.hemi.intensity = mix(HEMI, l) + fl * 2.2; this.sun.intensity = mix(SUN, l) + fl * 1.5;
    mixC(SEA, l, this.seaMat.color);

    // rain streaks, moving with the camera; storms slant in the wind
    const frac = l <= 1 ? l * .5 : .5 + (l - 1) * .5, n = l < .03 ? 0 : Math.floor(this.N * frac);
    this.rain.visible = n > 0; this.rain.geometry.setDrawRange(0, n * 2); this.rain.position.copy(this.camera.position);
    if (n && dt) {
      const speed = 28 + l * 10, wind = l > 1 ? (l - 1) * 14 : 0, len = .9 + l * .5, norm = Math.hypot(wind, speed), tx = wind / norm * len, ty = speed / norm * len;
      const d = this.drops, p = this.pos;
      for (let i = 0; i < n; i++) {
        let x = d[i * 3] + wind * dt, y = d[i * 3 + 1] - speed * dt, z = d[i * 3 + 2];
        if (y < BOTTOM) { y += TOP - BOTTOM; x = (Math.random() * 2 - 1) * BOX; z = (Math.random() * 2 - 1) * BOX; }
        if (x > BOX) x -= BOX * 2;
        d[i * 3] = x; d[i * 3 + 1] = y; d[i * 3 + 2] = z;
        p.set([x, y, z, x - tx, y + ty, z], i * 6);
      }
      (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    if (dt) this.hissLevel(l < .03 ? 0 : .04 + l * .035);
  }

  // ---- sound: filtered noise for rain and thunder ----
  private buf(a: AudioContext) { return (this.noise ??= (() => { const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })()); }
  private hissLevel(v: number) {
    if (Math.abs(v - this.hissNow) < .003) return; // only when it really changes: a new gain event every frame piles up
    try { this.setHiss(v); } catch { /* sound must never stop the game */ }
  }
  private setHiss(v: number) {
    this.hissNow = v;
    if (!this.hiss) {
      if (v === 0) return;
      const a = this.audio(), src = a.createBufferSource(), f = a.createBiquadFilter(); this.hiss = a.createGain(); this.hiss.gain.value = 0;
      src.buffer = this.buf(a); src.loop = true; f.type = 'highpass'; f.frequency.value = 1500;
      src.connect(f).connect(this.hiss).connect(a.destination); src.start();
    }
    this.hiss.gain.setTargetAtTime(v, this.hiss.context.currentTime, .5);
  }
  /** no rain sound, e.g. when leaving the sea */
  silence() { this.hissNow = -1; try { if (this.hiss) this.hiss.gain.setTargetAtTime(0, this.hiss.context.currentTime, .1); } catch { /* ignore */ } this.rain.visible = false; }
  private thunder() {
    const a = this.audio(), src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
    src.buffer = this.buf(a); f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(70, t + 1.8);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.25, t + .06); g.gain.exponentialRampToValueAtTime(.001, t + 2);
    src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + 2);
  }
}
