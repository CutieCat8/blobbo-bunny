// One scene: builds the set, cast and props once, then poses everything for any time t (a pure function of t).
import * as THREE from "three";
import { Char, INK, makeChar } from "./chars";
import type { FaceState } from "./face";
import { clamp, hash, lerp, Pose, poseAt, smooth, smoother } from "./motion";
import { Look, makeProp, makeSet } from "./things";
import { NOINK } from "./vendor/ink";
import { isSoft, milky } from "./mat";
import type { CamKey, Fx, Scene, Timeline, V3 } from "./types";

type View = { pos: THREE.Vector3; look: THREE.Vector3; roll: number; blur: number };
const SHOT: Record<string, { d: number; h: number; y: number; blur: number }> = { // distance, camera height, look height (x subject height)
  macro: { d: 1.5, h: 0.72, y: 0.72, blur: 13 }, close: { d: 2.9, h: 0.8, y: 0.74, blur: 10 }, medium: { d: 4.3, h: 0.85, y: 0.62, blur: 6 }, full: { d: 6.2, h: 0.95, y: 0.52, blur: 3 },
  wide: { d: 11, h: 1.7, y: 0.75, blur: 0 }, top: { d: 5.5, h: 4.2, y: 0.3, blur: 0 }, low: { d: 3.6, h: 0.16, y: 0.78, blur: 4 }, over: { d: -3.4, h: 1.25, y: 0.75, blur: 0 },
};
let FXC: Record<string, string[]> = { explosion: ["#fff3b0", "#ffb02e", "#ff6b35", "#e2453c", "#5c5564"], smoke: ["#e9e4ee", "#cfc8d8", "#b5adc2"], confetti: ["#ff5a6e", "#ffd23f", "#36c5f0", "#4fae54", "#c77dff"], sparkles: ["#fff3b0", "#ffffff"], hearts: ["#ff5a6e"], rain: ["#a9dcf2"] };
const heart = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-1, 0.2, -0.45, 0.8, 0, 0.3); s.bezierCurveTo(0.45, 0.8, 1, 0.2, 0, -0.5); return new THREE.ShapeGeometry(s); })();

export class Stage {
  root = new THREE.Group(); look: Look; blur = 0; focus = 5;
  private chars = new Map<string, Char>(); private props: { g: THREE.Group; id?: string }[] = []; private fx: { f: Fx; g: THREE.Group }[] = [];
  constructor(private s: Scene, private tl: Timeline) {
    if (isSoft()) FXC = { ...FXC, explosion: ["#fff6d0", "#ffd05a", "#ff9f5c", "#ff8a80", "#c9bcd6"] };
    this.look = makeSet(s, this.root);
    for (const a of s.actors) { const c = makeChar(tl.cast.find((x) => x.id === a.id)!); this.chars.set(a.id, c); this.root.add(c.root); }
    for (const p of s.props) { const g = makeProp(p); this.props.push({ g, id: p.id }); this.root.add(g); }
    for (const f of s.fx) if (FXC[f.kind]) { const g = new THREE.Group(), n = { explosion: 95, smoke: 18, confetti: 90, sparkles: 22, hearts: 14, rain: 160 }[f.kind]!, cols = f.color ? [f.color] : FXC[f.kind];
      for (let i = 0; i < n; i++) { const geo = f.kind === "hearts" ? heart : f.kind === "confetti" ? new THREE.PlaneGeometry(0.1, 0.16) : f.kind === "sparkles" ? new THREE.OctahedronGeometry(0.09) : f.kind === "rain" ? new THREE.BoxGeometry(0.015, 0.5, 0.015) : new THREE.IcosahedronGeometry(0.5, isSoft() ? 5 : 2); const m = new THREE.Mesh(geo, isSoft() && ["explosion", "smoke"].includes(f.kind) ? new THREE.MeshStandardMaterial({ color: milky(cols[Math.floor(hash(i * 3 + 1) * cols.length)]), roughness: 1, transparent: f.kind === "smoke", emissive: new THREE.Color(f.kind === "explosion" ? "#ff7a30" : "#000"), emissiveIntensity: 0.25 }) : new THREE.MeshBasicMaterial({ color: cols[Math.floor(hash(i * 3 + 1) * cols.length)], side: THREE.DoubleSide, transparent: true })); if (f.kind !== "explosion") m.layers.set(NOINK); g.add(m); }
      this.fx.push({ f, g }); this.root.add(g); }
  }
  private pose(id: string, t: number): { p: Pose; h: number } | null {
    const a = this.s.actors.find((x) => x.id === id); if (a) return { p: poseAt(a.do, t, a.at, a.face, a.id.length * 1.7), h: this.chars.get(id)!.height * (a.scale ?? 1) };
    const i = this.s.props.findIndex((x) => x.id === id); if (i < 0) return null; const q = this.s.props[i], b = this.props[i].g; b.userData.h ??= (() => { const k = b.clone(); k.position.set(0, 0, 0); k.rotation.set(0, 0, 0); k.scale.setScalar(1); k.visible = true; return new THREE.Box3().setFromObject(k).max.y; })();
    const p = poseAt(q.do, t, q.at, q.face); p.squash = 0; return { p, h: Math.max(0.5, b.userData.h * (q.scale ?? 1)) };
  }
  private spot(on: string | V3 | undefined, t: number) {
    if (Array.isArray(on)) return { v: new THREE.Vector3(...on), h: 1.7, arr: true, face: 0 };
    const id = on ?? this.s.talk.find((k) => t >= k.a && t < k.b && this.chars.has(k.who))?.who ?? this.s.actors[0]?.id ?? this.s.props.find((p) => p.id)?.id, r = id ? this.pose(id, t) : null;
    return r ? { v: new THREE.Vector3(r.p.x, r.p.y, r.p.z), h: r.h * Math.max(0.3, r.p.gone >= 0 ? 1 : r.p.scale), arr: false, face: 0 } : { v: new THREE.Vector3(), h: 1.7, arr: false, face: 0 };
  }
  private view(k: CamKey, t: number, end: number): View {
    // a calm camera: it follows where the subject walks, not every hop
    const c = SHOT[k.shot ?? "full"], now = this.spot(k.on, t), calm = new THREE.Vector3(); for (let i = 0; i < 5; i++) calm.add(this.spot(k.on, Math.max(k.at, t - i * 0.07)).v); calm.multiplyScalar(0.2);
    const H = this.spot(k.on, k.at).h, tall = Math.max(0.6, H / 1.7), u = clamp((t - k.at) / Math.max(0.4, end - k.at)), a = k.amount ?? 1; let d = (k.dist ?? c.d * tall), ang = ((k.angle ?? 0) * Math.PI) / 180, y = 0, sx = 0;
    const mv = k.move ?? "push";                       // nothing ever holds perfectly still
    if (mv === "push") d *= 1 - 0.13 * a * u; else if (mv === "pull") d *= 1 + 0.22 * a * smooth(u); else if (mv === "orbit") ang += (u - 0.5) * 0.7 * a; else if (mv === "rise") y += 1.2 * a * smooth(u) * tall; else if (mv === "sink") y -= 0.8 * a * smooth(u) * tall; else if (mv === "left") sx -= 0.8 * a * (u - 0.5); else if (mv === "right") sx += 0.8 * a * (u - 0.5);
    const look = new THREE.Vector3(calm.x + sx * Math.cos(ang), (now.arr ? now.v.y : calm.y + H * c.y), calm.z - sx * Math.sin(ang));
    const pos = new THREE.Vector3(calm.x + Math.sin(ang) * d + sx * Math.cos(ang), Math.max(0.12, (now.arr ? now.v.y : calm.y) + (k.height ?? H * c.h) + y), calm.z + Math.cos(ang) * d - sx * Math.sin(ang));
    if (k.shot === "top") pos.z = calm.z + Math.cos(ang) * d * 0.55;
    return { pos, look, roll: ((k.roll ?? 0) * Math.PI) / 180, blur: k.blur ?? c.blur };
  }
  private camera(t: number, cam: THREE.PerspectiveCamera) {
    const ks = this.s.camera; let i = 0; while (i + 1 < ks.length && ks[i + 1].at <= t + 1e-4) i++;
    const end = (j: number) => ks[j + 1]?.at ?? this.s.b, v = this.view(ks[i], t, end(i)), g = ks[i].glide ?? 0;
    if (i && g && t < ks[i].at + g) { const u = smoother((t - ks[i].at) / g), o = this.view(ks[i - 1], t, end(i - 1)); v.pos.lerpVectors(o.pos, v.pos, u); v.look.lerpVectors(o.look, v.look, u); v.roll = lerp(o.roll, v.roll, u); v.blur = lerp(o.blur, v.blur, u); }
    let sh = 0; for (const f of this.s.fx) { const x = t - f.at; if ((f.kind === "shake" || f.kind === "explosion") && x >= 0) sh += Math.max(0, 1 - x / (f.dur ?? 0.6)) ** 2 * (f.size ?? 1) * 0.12; }
    const fr = Math.round(t * this.tl.fps); cam.position.copy(v.pos); cam.position.x += sh * (hash(fr) - 0.5) * 2; cam.position.y += sh * (hash(fr + 77) - 0.5) * 2;
    cam.fov = 40; cam.near = 0.1; cam.far = 400; cam.up.set(Math.sin(v.roll), Math.cos(v.roll), 0); cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.blur = v.blur; this.focus = v.pos.distanceTo(v.look);
  }
  private face(id: string, t: number, p: Pose, base: string | undefined, c: { glasses?: boolean; mustache?: boolean }): FaceState {
    const f = Math.round(t * this.tl.fps), seg = this.tl.mouths[id]?.find((m) => f >= m.f && f < m.f + m.o.length), k = seg ? f - seg.f : 0, sd = id.length * 3.1 + id.charCodeAt(0);
    // blinks at uneven gaps of about 2-5 s
    const slot = Math.floor(t / 3.1 + sd), b0 = (slot - sd + 0.15 + hash(slot) * 0.7) * 3.1, blink = t > b0 && t < b0 + 0.13 ? 1 : 0;
    return { mood: (p.mood ?? base ?? "neutral") as FaceState["mood"], open: seg ? +seg.o[k] : 0, shape: seg ? seg.s[k] : "M", blink, look: Math.sin(Math.floor(t / 1.9 + sd) * 7.7) * 0.5, laugh: p.laugh, ink: INK, glasses: c.glasses, mustache: c.mustache };
  }
  update(t: number, cam: THREE.PerspectiveCamera) {
    this.camera(t, cam);
    for (const a of this.s.actors) {
      const c = this.chars.get(a.id)!, spec = this.tl.cast.find((x) => x.id === a.id)!, p = this.pose(a.id, t)!.p, talking = this.s.talk.find((k) => k.who === a.id && t >= k.a && t < k.b);
      if (talking && p.armR < 0.5 && !p.stride) { const e = smooth((t - talking.a) / 0.25) * smooth((talking.b - t) / 0.25); p.armR += e * (0.34 + 0.24 * Math.sin(t * 5.3)); p.armL += e * (0.24 + 0.2 * Math.sin(t * 4.1 + 1)); p.headTilt += e * 0.05 * Math.sin(t * 6.1); p.y += e * 0.015 * Math.abs(Math.sin(t * 6.1)); }
      if (a.hold === "sit") { p.legs = 0; p.stride = 0; }
      c.root.visible = p.visible; c.root.position.set(p.x, p.y, p.z); c.root.scale.setScalar(c.root.userData.base * (a.scale ?? 1) * p.scale);
      c.update(p, this.face(a.id, t, p, a.mood, spec), cam, this.look.light);
    }
    this.s.props.forEach((q, i) => {
      const { g } = this.props[i], p = poseAt(q.do, t, q.at, q.face), v = p.squash * (q.do.some((d) => d.act === "jump" || d.act === "fall") ? 1 : 0); g.visible = p.visible; g.position.set(p.x, p.y, p.z);
      g.rotation.set(q.do.some((d) => d.act === "run" || d.act === "walk") ? 0 : p.tiltX, (p.rot * Math.PI) / 180, p.tiltZ, "YXZ"); const k = (q.scale ?? 1) * p.scale; g.scale.set(k * (1 + v * 0.6), k * (1 - v), k * (1 + v * 0.6));
      const o = poseAt(q.do, this.s.a, q.at, q.face), dist = Math.hypot(p.x - o.x, p.z - o.z); g.traverse((w) => { if (w.userData.wheel) w.rotation.x = dist / w.userData.wheel; });
    });
    for (const { f, g } of this.fx) this.particles(f, g, t);
    // the shadow box follows the action
    const tx = cam.position.x * 0.3, tz = this.focus < 9 ? cam.position.z - this.focus * 1.0 : cam.position.z - 9; this.look.sun.target.position.set(tx, 0, tz); this.look.sun.position.set(tx + 5, 10, tz + 7); this.look.sun.target.updateMatrixWorld();
  }
  private particles(f: Fx, g: THREE.Group, t: number) {
    const x = t - f.at, D = f.dur ?? ({ explosion: 1.3, smoke: 1.6, confetti: 2.6, sparkles: 1.2, hearts: 1.8, rain: 99 }[f.kind] ?? 1), u = x / D, k = f.size ?? 1; g.visible = x >= 0 && u < 1; if (!g.visible) return;
    g.position.copy(this.spot(f.on ?? [0, 0, 0], f.at).v); if (f.kind !== "rain" && f.kind !== "smoke") g.position.y += Array.isArray(f.on) ? 0 : 0.7;
    g.children.forEach((o, i) => {
      const m = o as THREE.Mesh, a = hash(i) * 6.283, b = hash(i + 100), c = hash(i + 200), mat = m.material as THREE.MeshBasicMaterial;
      if (f.kind === "explosion") { const e = 1 - (1 - Math.min(1, u * 1.7)) ** 3, r = (0.15 + b * 1.5) * e * k, y = Math.max(0, c * 2.1 - 0.25 - b * 0.35) * e * k, q = FXC.explosion, hot = clamp(u * 1.5 + b * 0.55 - 0.12) * (q.length - 1.001), n = Math.floor(hot); m.position.set(Math.cos(a) * r, y + u * u * 1.1 * k, Math.sin(a) * r); m.scale.setScalar(Math.max(0.001, (0.42 + c * 0.45) * k * Math.sin(Math.min(1, u * 6) * 1.57) * (1 - smooth((u - 0.45 - b * 0.15) / 0.4)))); if (!f.color) mat.color.set(q[n]).lerp(new THREE.Color(q[n + 1]), hot - n); }
      else if (f.kind === "smoke") { const v = (u * 1.5 + b) % 1; m.position.set(Math.cos(a) * 0.35 * k * (1 + v), v * 1.9 * k, Math.sin(a) * 0.35 * k); m.scale.setScalar(Math.max(0.001, (0.25 + v * 0.7) * k)); mat.opacity = 0.75 * (1 - v) * smooth((1 - u) * 4); }
      else if (f.kind === "confetti") { const v = x * 1.1; m.position.set(Math.cos(a) * (0.6 + b * 2.4) * Math.min(1, v) * k, 0.4 + (2.6 + c * 2) * v - 2.3 * v * v, Math.sin(a) * (0.6 + b * 2) * Math.min(1, v) * k); m.rotation.set(x * 7 + i, x * 5 + i * 2, i); mat.opacity = smooth((1 - u) * 5); }
      else if (f.kind === "rain") m.position.set((hash(i) - 0.5) * 14, 7 - ((x * 11 + b * 7) % 7), (c - 0.5) * 12);
      else { m.position.set(Math.cos(a) * (0.5 + b) * k, c * 1.7 * k - 0.4 + u * (f.kind === "hearts" ? 1.4 : 0.4), Math.sin(a) * (0.4 + b * 0.5) * k); m.scale.setScalar(Math.max(0.001, (f.kind === "hearts" ? 0.24 : 1.1) * Math.sin(clamp(u * 1.6 - b * 0.6) * Math.PI))); if (f.kind === "sparkles") m.rotation.y = x * 5; }
    });
  }
}
