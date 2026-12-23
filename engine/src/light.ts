// The light rig: named moods, extra lamps, shafts and lightning, all of which can change while a scene runs.
import * as THREE from "three";
import { look, roomOf } from "./looks";
import { milky } from "./mat";
import { clamp, hash, smooth } from "./motion";
import type { Lamp, LightKey, Scene, V3 } from "./types";
import { NOINK } from "./vendor/ink";

type Mood = { top: string; low: string; sun: string; sunI: number; amb: string; ambI: number; env: number; fill: number; az: number; el: number; rim?: [string, number]; fog?: [string, number, number]; stars?: number; disc?: number; dim?: number; bounce?: string; shaft?: number };
// az: where the light comes from (0 = behind the camera, 90 = screen right, 180 = behind the subject). el: how high.
export const MOODS: Record<string, Mood> = {
  day: { top: "#7cc4ff", low: "#fdf1e2", sun: "#fff0d8", sunI: 2.35, amb: "#dfeaff", ambI: 0.5, env: 0.68, fill: 0.62, az: 35, el: 50 },
  morning: { top: "#9ad0f5", low: "#ffe9cf", sun: "#ffe3b8", sunI: 2.5, amb: "#e6e4ff", ambI: 0.5, env: 0.72, fill: 0.6, az: 70, el: 26, disc: 0.5, shaft: 0.25 },
  golden: { top: "#7fa6e0", low: "#ffd59a", sun: "#ffb765", sunI: 3.3, amb: "#c9b8ea", ambI: 0.42, env: 0.55, fill: 0.5, az: 105, el: 17, rim: ["#ffd08a", 1.6], disc: 1, shaft: 0.3 },
  sunset: { top: "#9d8bea", low: "#ffc7a0", sun: "#ffc48a", sunI: 2.7, amb: "#e3c6ff", ambI: 0.55, env: 0.78, fill: 0.75, az: 35, el: 42 },
  blue: { top: "#27407f", low: "#c3a3d6", sun: "#9db8ff", sunI: 1.3, amb: "#7f97e0", ambI: 0.6, env: 0.6, fill: 0.6, az: -60, el: 30, stars: 0.35 },
  night: { top: "#28306e", low: "#8a80d0", sun: "#cfd8ff", sunI: 1.5, amb: "#8f9bea", ambI: 0.6, env: 0.7, fill: 0.72, az: 35, el: 50, stars: 1 },
  overcast: { top: "#aebccb", low: "#e4e6e8", sun: "#ffffff", sunI: 0.75, amb: "#e8eef5", ambI: 1.0, env: 0.95, fill: 0.5, az: 20, el: 70, fog: ["#d9dee3", 14, 90] },
  storm: { top: "#39435a", low: "#8b93a3", sun: "#b9c8e6", sunI: 0.95, amb: "#7f8cab", ambI: 0.6, env: 0.5, fill: 0.45, az: -40, el: 55, fog: ["#77819a", 9, 60] },
  fog: { top: "#cfd6dc", low: "#dfe4e7", sun: "#ffffff", sunI: 0.8, amb: "#eef3f7", ambI: 0.9, env: 0.85, fill: 0.5, az: 20, el: 60, fog: ["#dce2e6", 3.5, 24] },
  space: { top: "#231f5c", low: "#6a58b8", sun: "#fff4e4", sunI: 2.5, amb: "#c7bcff", ambI: 0.5, env: 0.78, fill: 0.75, az: 35, el: 50, stars: 1 },
  studio: { top: "#ffffff", low: "#ffffff", sun: "#fff3e4", sunI: 2.3, amb: "#ffffff", ambI: 0.6, env: 0.9, fill: 0.7, az: 35, el: 55 },
  noir: { top: "#15161a", low: "#3a3c42", sun: "#ffffff", sunI: 4.2, amb: "#8c93a3", ambI: 0.22, env: 0.24, fill: 0.24, az: 82, el: 34, rim: ["#ffffff", 1.4], fog: ["#1c1e24", 7, 40], dim: 0.16, shaft: 0.5 },
  spotlight: { top: "#14121f", low: "#241f38", sun: "#fff1d6", sunI: 0.25, amb: "#6f6aa8", ambI: 0.22, env: 0.2, fill: 0.18, az: 20, el: 60, rim: ["#8f9bff", 0.9], fog: ["#17142a", 9, 40], dim: 0.13 },
  candle: { top: "#1a1020", low: "#3a1f22", sun: "#ff9d4a", sunI: 1.6, amb: "#7a4a52", ambI: 0.28, env: 0.2, fill: 0.25, az: 15, el: 8, rim: ["#5a6cff", 0.5], fog: ["#1f1218", 6, 30], dim: 0.3, bounce: "#ff8a3a" },
  neon: { top: "#0a0620", low: "#2a0f4a", sun: "#ff4fd8", sunI: 1.9, amb: "#3a48d8", ambI: 0.5, env: 0.4, fill: 0.3, az: -75, el: 24, rim: ["#29e7ff", 3], fog: ["#150a33", 9, 60], dim: 0.16, bounce: "#29e7ff" },
  backlit: { top: "#9cc7ea", low: "#fff2d8", sun: "#fff0cf", sunI: 3.8, amb: "#d9e4ff", ambI: 0.5, env: 0.5, fill: 0.55, az: 168, el: 26, disc: 1, shaft: 0.4 },
  underwater: { top: "#0b5f95", low: "#49c6d6", sun: "#c9fff4", sunI: 1.9, amb: "#4fb4e0", ambI: 0.75, env: 0.6, fill: 0.4, az: 10, el: 80, fog: ["#2b9dbd", 8, 60], shaft: 0.7 },
  horror: { top: "#0d1512", low: "#1f3a2c", sun: "#a6ffc0", sunI: 2.1, amb: "#2c5a48", ambI: 0.22, env: 0.18, fill: 0.05, az: 8, el: -24, rim: ["#ff3b3b", 0.8], fog: ["#12211b", 4, 24], dim: 0.2, bounce: "#7dffa5" },
  fire: { top: "#7a2436", low: "#ff9a4a", sun: "#ff7a2a", sunI: 2.9, amb: "#d86a5a", ambI: 0.7, env: 0.6, fill: 0.6, az: 140, el: 12, rim: ["#ffd23f", 1.8], fog: ["#e0703a", 16, 120], bounce: "#ff6a1f", dim: 0.6 },
  snow: { top: "#a9c9ec", low: "#f4f8fd", sun: "#fff6ea", sunI: 1.9, amb: "#dce9ff", ambI: 0.85, env: 0.9, fill: 0.5, az: 50, el: 32, fog: ["#e9f1fa", 16, 90], bounce: "#e8f2ff" },
};
export const moodOf = (s: Scene) => (s.set === "workroom" && !s.time && !s.light ? roomOf().time : look().light && !s.light ? look().light! : s.set === "space" && !s.light ? "space" : (s.set ?? "studio") === "studio" && !s.light && !s.time ? "day" : s.time ?? "day");
const C = (c: string) => new THREE.Color(c), mixC = (a: THREE.Color, b: string, u: number) => a.lerp(C(b), u);

/** a photo studio made of light panels, turned into reflections and fill light */
const softbox = (gl: THREE.WebGLRenderer, m: Mood) => {
  const s = new THREE.Scene(), panel = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); };
  const top = m.stars ? "#c4cdff" : m.sun, side = m.stars ? "#6f79c8" : m.top; s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ color: C(side).multiplyScalar(0.62), side: THREE.BackSide })));
  panel(top, 3.2, 22, 16, 5, 15, 7); panel(side, 1.3, 14, 14, -16, 5, 3); panel(top, 1.1, 10, 16, 16, 4, -4); panel(m.stars ? "#6b6bb0" : m.low, 0.75, 40, 40, 0, -8, 0);
  const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, 0.06).texture; p.dispose(); return t;
};

const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C("#fff") }, low: { value: C("#fff") }, sunC: { value: C("#fff") }, dir: { value: new THREE.Vector3(0, 1, 0) }, disc: { value: 0 }, stars: { value: 0 }, t: { value: 0 } },
  vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 top, low, sunC, dir; uniform float disc, stars, t; varying vec3 d; float h(vec3 p) { p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  void main() { vec3 n = normalize(d); vec3 c = mix(low, top, clamp(n.y * 1.75, 0., 1.)); float a = max(dot(n, dir), 0.); c += disc * sunC * (smoothstep(.9965, .998, a) * 1.6 + pow(a, 22.) * .32);
  if (stars > 0.) { vec3 q = n * 62.; vec3 i = floor(q); float r = h(i); vec3 o = fract(q) - .5; float k = step(.972, r) * smoothstep(.2 + .22 * h(i + 3.), .0, length(o)) * (.7 + .3 * sin(t * 2.5 + r * 900.)); c += stars * k * vec3(1., .97, .86) * smoothstep(-.02, .25, n.y); } gl_FragColor = vec4(c, 1.); }`,
});

export class LightRig {
  root = new THREE.Group(); sun = new THREE.DirectionalLight(); card = C("#fff"); flash = 0;
  private hemi = new THREE.HemisphereLight(); private fill = new THREE.DirectionalLight("#fff1e6"); private rim?: THREE.DirectionalLight; private sky?: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private keys: LightKey[]; private envs = new Map<string, THREE.Texture>(); private lamps: { o: Lamp; l: THREE.SpotLight | THREE.PointLight; cone?: THREE.Mesh; bulb?: THREE.Mesh }[] = []; private shafts?: THREE.Group; private studio: string | null = null; private ink = look().geo === "ink";
  constructor(private s: Scene, private scene: THREE.Scene, private gl: THREE.WebGLRenderer) {
    const first = moodOf(s), L = s.light; this.keys = !L ? [{ at: s.a, use: first }] : typeof L === "string" ? [{ at: s.a, use: L }] : Array.isArray(L) ? L : [{ ...L, at: s.a, use: L.use ?? first }];
    if (this.keys[0].at > s.a) this.keys.unshift({ at: s.a, use: first });
    const set = s.set ?? "studio", soft = look().geo === "clay"; if (set === "studio" && !s.background) this.studio = s.color ?? "#ffcf8f";
    if (set !== "room" && !s.background) { this.sky = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 24), skyMat()); this.sky.layers.set(NOINK); this.sky.renderOrder = -10; this.root.add(this.sky); }
    const sh = this.sun.shadow; this.sun.castShadow = !look().blob; sh.mapSize.setScalar(soft ? 1024 : 2048); if (soft) { sh.radius = look().surface === "paper" ? 2.5 : 5; sh.blurSamples = 8; } const c = sh.camera; c.left = c.bottom = -11; c.right = c.top = 11; c.near = 0.5; c.far = 50; sh.bias = -0.0006; sh.normalBias = 0.06;
    this.root.add(this.sun, this.sun.target, this.hemi, this.fill, this.fill.target);
    if (this.keys.some((k) => this.mood(k).rim)) { this.rim = new THREE.DirectionalLight(); this.root.add(this.rim, this.rim.target); }
    if (this.keys.some((k) => this.mood(k).shaft)) { this.shafts = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35 + hash(i) * 0.5, 1.5 + hash(i + 4) * 1.4, 26, 20, 1, true), beam("#fff", 0)); m.position.set((i - 2) * 2.6 + hash(i + 9), 0, -3 - hash(i + 2) * 5); m.layers.set(NOINK); this.shafts.add(m); } this.root.add(this.shafts); }
    const lamps = [...(s.lamps ?? [])]; if (this.keys.some((k) => k.use === "spotlight") && !lamps.length) lamps.push({ kind: "spot", at: [0.6, 6.5, 2.4], power: 1, angle: 17 });
    for (const o of lamps) {
      const col = o.color ?? "#ffe6bd", spot = (o.kind ?? "spot") === "spot", l = spot ? new THREE.SpotLight(col, 1, 0, ((o.angle ?? 22) * Math.PI) / 180, 0.45, 1.4) : new THREE.PointLight(col, 1, 14, 1.6); l.position.set(...(o.at as V3)); this.root.add(l);
      const e: (typeof this.lamps)[0] = { o, l }; if (spot) { this.root.add((l as THREE.SpotLight).target); if (o.beam !== false) { e.cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 36, 1, true), beam(col, 0.16)); e.cone.layers.set(NOINK); this.root.add(e.cone); } } else if (o.bulb !== false) { e.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(2) })); e.bulb.position.copy(l.position); this.root.add(e.bulb); } this.lamps.push(e);
    }
    scene.add(this.root);
  }
  private mood(k: LightKey): Mood { return { ...(MOODS[k.use ?? "day"] ?? MOODS.day), ...(k.color ? { sun: k.color } : {}), ...(k.from !== undefined ? { az: k.from } : {}), ...(k.high !== undefined ? { el: k.high } : {}), ...(k.haze ? { fog: [k.hazeColor ?? (MOODS[k.use ?? "day"] ?? MOODS.day).low, 14 / k.haze, 90 / k.haze] as [string, number, number] } : {}) }; }
  private env(k: LightKey) { const n = k.use ?? "day"; let e = this.envs.get(n); if (!e) this.envs.set(n, (e = softbox(this.gl, this.mood(k)))); return e; }
  update(t: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, spot: (on: string | V3 | undefined, t: number) => { v: THREE.Vector3; h: number }) {
    let i = 0; while (i + 1 < this.keys.length && this.keys[i + 1].at <= t + 1e-4) i++;
    const k = this.keys[i], g = i ? (k.glide ?? 0) : 0, u = g ? smooth((t - k.at) / g) : 1, a = this.mood(this.keys[Math.max(0, i - 1)]), b = this.mood(k), N = (x: number, y: number) => x + (y - x) * u, M = (x: string, y: string) => mixC(C(x), y, u), ka = this.keys[Math.max(0, i - 1)].power ?? 1, kp = N(ka, k.power ?? 1);
    const L = look(), ink = this.ink, flat = L.surface === "flat" || L.surface === "wire", boost = L.surface === "wash" ? 1.32 : L.blob ? 0.84 : L.surface === "cel" ? 0.95 : ink ? 1.08 : flat ? 0.95 : 1, fl = 1 + this.flash * 2.5;
    const az = (N(a.az, b.az) * Math.PI) / 180, el = (N(a.el, b.el) * Math.PI) / 180, dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const flick = (k.use === "candle" || k.use === "fire" ? 0.88 + 0.16 * Math.sin(t * 21) * Math.sin(t * 13.7 + 1) + 0.06 * hash(Math.floor(t * 15)) : 1) * kp;
    const tx = cam.position.x * 0.3, tz = focus.z - 1; this.sun.color.copy(M(a.sun, b.sun)); if (L.surface === "cel" || L.surface === "wash") this.sun.color.lerp(C("#fff"), 0.45); this.sun.intensity = Math.min(N(a.sunI, b.sunI), L.surface === "cel" ? 2.55 : 9) * boost * flick * fl; this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx, 0, tz).addScaledVector(dir, 13.2); if (el < 0) this.sun.position.y = Math.max(this.sun.position.y, -3); this.sun.castShadow = el > 0.05 && !look().blob; this.sun.target.updateMatrixWorld();
    // looks without reflections need more sky light to stay readable
    this.hemi.color.copy(M(a.amb, b.amb)); this.hemi.groundColor.copy(M(a.bounce ?? "#ffd9c4", b.bounce ?? "#ffd9c4")); this.hemi.intensity = N(a.ambI, b.ambI) * (ink ? 2.5 : flat ? 3 : L.surface === "paper" ? 2.6 : L.env === 0 ? 2.6 : 1) * kp * (1 + this.flash);
    this.fill.intensity = N(a.fill, b.fill) * (ink ? 0 : flat ? 0.4 : 1) * kp; this.fill.position.copy(cam.position).addScaledVector(new THREE.Vector3(0, 1, 0), 1.2); this.fill.target.position.copy(focus); this.fill.target.updateMatrixWorld();
    if (this.rim) { const r0 = a.rim ?? [b.rim?.[0] ?? "#fff", 0], r1 = b.rim ?? [r0[0], 0]; this.rim.color.copy(M(r0[0] as string, r1[0] as string)); this.rim.intensity = N(r0[1] as number, r1[1] as number) * kp; const w = new THREE.Vector3().subVectors(focus, cam.position).setY(0).normalize(); this.rim.position.copy(focus).addScaledVector(w, 6).add(new THREE.Vector3(-w.z * -Math.sign(Math.sin(az) || 1) * -4, 4.5, w.x * -Math.sign(Math.sin(az) || 1) * -4)); this.rim.target.position.copy(focus); this.rim.target.updateMatrixWorld(); }
    if (L.env) { this.scene.environment = this.env(u > 0.5 ? k : this.keys[Math.max(0, i - 1)]); this.scene.environmentIntensity = N(a.env, b.env) * L.env * kp * (1 + this.flash * 0.6); }
    const dim = N(a.dim ?? 1, b.dim ?? 1); let top = M(a.top, b.top), low = M(a.low, b.low);
    if (this.studio) { const c = milky(this.studio), hi = c.clone().lerp(C("#fff"), 0.45 * dim); top = c.multiplyScalar(dim); low = hi.multiplyScalar(0.35 + 0.65 * dim); if (dim < 0.5) { const f = (b.fog ?? a.fog)?.[0] ?? "#17142a"; top = C(f); low = C(f); } }
    if (L.sky) { top = C(L.sky[0]); low = C(L.sky[1]); }
    if (this.flash) { top.lerp(C("#fff"), this.flash * 0.6); low.lerp(C("#fff"), this.flash * 0.6); }
    if (this.sky) { const q = this.sky.material.uniforms; q.top.value.copy(top); q.low.value.copy(low); q.sunC.value.copy(this.sun.color); q.dir.value.copy(dir); q.disc.value = this.studio ? 0 : N(a.disc ?? 0, b.disc ?? 0); q.stars.value = this.studio || L.sky ? 0 : N(a.stars ?? 0, b.stars ?? 0); q.t.value = t; this.sky.position.set(cam.position.x, 0, cam.position.z); }
    // haze: hides the edge of a studio, gives distance to streets and fields
    const set = this.s.set ?? "studio", base: [number, number] | null = this.s.background ? null : this.studio ? [10, 34] : set === "room" || set === "space" ? null : set === "beach" || ink ? [60, 260] : [22, 120], fa = a.fog ?? (base ? [a.low, ...base] : null), fb = b.fog ?? (base ? [b.low, ...base] : null);
    if (fb || fa) { const A = (fa ?? [fb![0], 200, 400]) as [string, number, number], B = (fb ?? [fa![0], 200, 400]) as [string, number, number], fc = b.fog && !L.sky ? M(A[0], B[0]) : low; if (!(this.scene.fog instanceof THREE.Fog)) this.scene.fog = new THREE.Fog("#fff", 1, 2); const f = this.scene.fog as THREE.Fog; f.color.copy(fc); f.near = N(A[1], B[1]); f.far = N(A[2], B[2]); if (b.fog && this.sky && !this.studio && !L.sky) this.sky.material.uniforms.low.value.copy(fc); } else this.scene.fog = null;
    if (this.shafts) { const p = N(a.shaft ?? 0, b.shaft ?? 0) * kp; this.shafts.visible = p > 0.01; this.shafts.position.set(focus.x, 5, focus.z - 1); this.shafts.rotation.z = -Math.sin(az) * 0.6; this.shafts.children.forEach((c, j) => { const q = ((c as THREE.Mesh).material as THREE.ShaderMaterial).uniforms; q.c.value.copy(this.sun.color); q.k.value = p * 0.17 * (0.7 + 0.3 * Math.sin(t * 0.7 + j * 2)); }); }
    for (const e of this.lamps) {
      const from = e.o.at0 ?? this.s.a, on = clamp((t - from) / 0.12) * (e.o.off !== undefined ? 1 - clamp((t - e.o.off) / 0.12) : 1), fk = e.o.flicker ? (hash(Math.floor(t * 14)) > 0.24 ? 1 : 0.15) : 1, p = (e.o.power ?? 1) * on * fk;
      if (e.l instanceof THREE.SpotLight) { const w = spot(e.o.on, t), aim = w.v.clone(); aim.y += w.h * 0.45; if (e.o.sweep) { aim.x += Math.sin(t * 1.3 + e.l.position.x) * e.o.sweep; aim.z += Math.cos(t * 0.9 + e.l.position.x) * e.o.sweep * 0.5; } e.l.target.position.copy(aim); e.l.target.updateMatrixWorld(); e.l.intensity = p * 95; if (e.cone) { const v = aim.clone().sub(e.l.position), len = v.length() * 1.25, r = Math.tan(e.l.angle) * len; e.cone.scale.set(r, len, r); e.cone.position.copy(e.l.position).addScaledVector(v.normalize(), len / 2); e.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), v); (e.cone.material as THREE.ShaderMaterial).uniforms.k.value = 0.16 * p; } }
      else { e.l.intensity = p * 14; if (e.bulb) e.bulb.visible = p > 0.05; }
    }
    this.card.copy(C("#ffffff")).lerp(this.sun.color, 0.35).multiplyScalar(clamp(0.35 + 0.65 * Math.min(1.1, (this.sun.intensity * 0.28 + this.hemi.intensity * (ink ? 0.25 : 0.4) + (L.env ? this.scene.environmentIntensity * 0.35 : 0))), 0.3, 1));
  }
  dispose() { this.envs.forEach((e) => e.dispose()); }
}
// light you can see in dusty air: brightest near the lamp, fading along the beam and at its edges
const beam = (c: string, k: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { c: { value: C(c) }, k: { value: k } },
  vertexShader: "varying float y; varying vec3 n, v; void main() { y = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "uniform vec3 c; uniform float k; varying float y; varying vec3 n, v; void main() { gl_FragColor = vec4(c, k * pow(abs(dot(n, v)), 1.6) * smoothstep(0., .9, y)); }" });
