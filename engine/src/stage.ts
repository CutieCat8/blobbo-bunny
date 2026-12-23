// One scene: builds the set, cast and props once, then poses everything for any time t (a pure function of t).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Char, INK, makeChar } from "./chars";
import type { FaceState } from "./face";
import { clamp, durOf, hash, lerp, Pose, poseAt, smooth } from "./motion";
import { makeProp, makeSet, seek } from "./things";
import { finish } from "./mat";
import { Camera, SHOT } from "./camera";
import { LightRig, moodOf, MOODS } from "./light";
import { look } from "./looks";
import { chunk } from "./props";
import { Air } from "./weather";
import type { SoftChar } from "./soft";
import { Person } from "./person";
import { NOINK } from "./vendor/ink";
import { isSoft, milky, paintMat } from "./mat";
import type { Fx, Prop, Scene, Timeline, V3 } from "./types";

export let FXC: Record<string, string[]> = { explosion: ["#fff3b0", "#ffb02e", "#ff6b35", "#e2453c", "#5c5564"], smoke: ["#e9e4ee", "#cfc8d8", "#b5adc2"], confetti: ["#ff5a6e", "#ffd23f", "#36c5f0", "#4fae54", "#c77dff"], sparkles: ["#fff3b0", "#ffffff"], hearts: ["#ff5a6e"], rain: ["#a9dcf2"], splash: ["#bfeaff", "#8fd8f2", "#ffffff"], dust: ["#e8dcc8", "#d8c8b0"], sparks: ["#fff3b0", "#ffb02e", "#ff7a2a"], fire: ["#fff0a8", "#ffb02e", "#ff7a2a", "#e2453c"], bubbles: ["#dff6ff"], notes: ["#6aa1ee", "#ff6f7d", "#ffb454"], coins: ["#ffcf4d"], shock: ["#ffffff"], magic: ["#d9b8ff", "#8fe8ff", "#fff3b0"], poof: ["#ffffff", "#f0e8f5"] };
const note = (() => { const a = new THREE.CircleGeometry(0.2, 20), g = new THREE.Shape(); a.scale(1.15, 0.85, 1); g.moveTo(0.15, 0); g.lineTo(0.22, 0); g.lineTo(0.22, 0.62); g.quadraticCurveTo(0.5, 0.55, 0.42, 0.28); g.quadraticCurveTo(0.56, 0.62, 0.15, 0.85); g.closePath(); return mergeGeometries([a.toNonIndexed(), new THREE.ShapeGeometry(g).toNonIndexed()])!; })();
const heart = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-1, 0.2, -0.45, 0.8, 0, 0.3); s.bezierCurveTo(0.45, 0.8, 1, 0.2, 0, -0.5); return new THREE.ShapeGeometry(s); })();

export { SHOT };
export class Stage {
  root = new THREE.Group(); rig: LightRig; blur = 0; focus = 5; look = new THREE.Vector3(); private cam: Camera; private air?: Air; private pieces: (THREE.Object3D | null)[] = []; private ropes: { m: THREE.Mesh; i: number; to: number[] }[] = []; private bolts: { f: Fx; g: THREE.Group }[] = [];
  private chars = new Map<string, Char>(); private blobs: THREE.Mesh[] = []; private props: { g: THREE.Group; id?: string }[] = []; private fx: { f: Fx; g: THREE.Group }[] = [];
  constructor(private s: Scene, private tl: Timeline, scene: THREE.Scene, gl: THREE.WebGLRenderer) {
    if (isSoft()) FXC = { ...FXC, explosion: ["#fff6d0", "#ffd05a", "#ff9f5c", "#ff8a80", "#c9bcd6"] };
    const mood = moodOf(s); this.rig = new LightRig(s, scene, gl); makeSet(s, this.root, typeof s.light === "string" ? s.light : mood, !!MOODS[mood]?.stars && (s.set !== "space"));
    // toy bricks: whatever is on the ground gets studs in its own colour
    if (look().surface === "brick" && !["underwater", "sky", "clouds"].includes(s.set ?? "")) { this.root.updateMatrixWorld(true); const ray = new THREE.Raycaster(new THREE.Vector3(0.4, 6, 2.2), new THREE.Vector3(0, -1, 0)); ray.layers.enable(NOINK); const hit = ray.intersectObject(this.root, true).find((h) => (h.object as THREE.Mesh).isMesh && h.point.y < 0.6 && h.face); if (hit) { const c = (hit.object as THREE.Mesh).geometry.attributes.color, m = ((hit.object as THREE.Mesh).material as THREE.MeshStandardMaterial).color, col = c ? new THREE.Color().fromBufferAttribute(c as THREE.BufferAttribute, hit.face!.a) : m, q = 0.3, nx = 34, nz = 30, I = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.088, 0.092, 0.055, 18), paintMat({ color: col, gloss: 0.5 }), nx * nz); for (let i = 0; i < nx * nz; i++) I.setMatrixAt(i, new THREE.Matrix4().makeTranslation(((i % nx) - nx / 2 + 0.5) * q, hit.point.y + 0.026, 5.6 - Math.floor(i / nx) * q)); I.receiveShadow = I.castShadow = true; this.root.add(I); } }
    if (look().blob) for (const a of s.actors) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: look().blob!.slice(0, 7), transparent: true, opacity: parseInt(look().blob!.slice(7), 16) / 255, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.layers.set(NOINK); m.userData.id = a.id; this.blobs.push(m); this.root.add(m); }
    this.cam = new Camera(s, (on, t) => this.spot(on, t), tl.w / tl.h); if (s.weather?.length) { this.air = new Air(s.weather); this.root.add(this.air.root); }
    for (const a of s.actors) { const w = tl.cast.find((x) => x.id === a.id)!, c = makeChar(w); finish(c.root, w.finish); this.chars.set(a.id, c); this.root.add(c.root); }
    for (const p of s.props) { const g = makeProp(p); this.props.push({ g, id: p.id }); this.root.add(g); }
    for (const f of s.fx) if (FXC[f.kind]) { const g = new THREE.Group(), n = { explosion: 95, smoke: 18, confetti: 90, sparkles: 22, hearts: 14, rain: 160, splash: 60, dust: 26, sparks: 50, fire: 34, bubbles: 24, notes: 9, coins: 26, shock: 3, magic: 46, poof: 22 }[f.kind]!, cols = f.color ? [f.color] : FXC[f.kind];
      for (let i = 0; i < n; i++) { const geo = f.kind === "hearts" ? heart : f.kind === "notes" ? note : f.kind === "coins" ? new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18) : f.kind === "shock" ? new THREE.TorusGeometry(1, 0.035, 8, 60) : f.kind === "sparks" ? new THREE.BoxGeometry(0.02, 0.02, 0.16) : f.kind === "magic" ? new THREE.OctahedronGeometry(0.055) : ["splash", "bubbles"].includes(f.kind) ? new THREE.IcosahedronGeometry(0.07, 2) : f.kind === "confetti" ? new THREE.PlaneGeometry(0.1, 0.16) : f.kind === "sparkles" ? new THREE.OctahedronGeometry(0.09) : f.kind === "rain" ? new THREE.BoxGeometry(0.015, 0.5, 0.015) : new THREE.IcosahedronGeometry(0.5, isSoft() ? 5 : 2); const m = new THREE.Mesh(geo, isSoft() && look().surface !== "wire" && ["explosion", "smoke", "dust", "poof", "coins"].includes(f.kind) ? new THREE.MeshStandardMaterial({ color: milky(cols[Math.floor(hash(i * 3 + 1) * cols.length)]), roughness: 1, transparent: ["smoke", "dust", "poof"].includes(f.kind), emissive: new THREE.Color(f.kind === "explosion" ? "#ff7a30" : "#000"), emissiveIntensity: 0.25 }) : new THREE.MeshBasicMaterial({ color: cols[Math.floor(hash(i * 3 + 1) * cols.length)], side: THREE.DoubleSide, transparent: true })); if (f.kind !== "explosion") m.layers.set(NOINK); g.add(m); }
      this.fx.push({ f, g }); this.root.add(g); }
    for (const f of s.fx) if (f.kind === "lightning") { const g = new THREE.Group(), v: THREE.Vector3[] = []; let x = (hash(f.at * 7) - 0.5) * 9; for (let i = 0; i <= 12; i++) { v.push(new THREE.Vector3(x, 22 - i * 1.85, -15)); x += (hash(i + f.at * 13) - 0.5) * 2.4; } const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(f.color ?? "#e8f1ff").multiplyScalar(3), fog: false }), bolt = (p: THREE.Vector3[], r: number) => { for (let i = 0; i < p.length - 1; i++) { const d = p[i + 1].clone().sub(p[i]), c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, d.length(), 6), m); c.position.copy(p[i]).lerp(p[i + 1], 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.layers.set(NOINK); g.add(c); } }; bolt(v, 0.09); for (const j of [4, 7]) { const b = [v[j]]; for (let i = 1; i < 5; i++) b.push(b[i - 1].clone().add(new THREE.Vector3((hash(j + i) - 0.3) * (j === 4 ? 1.6 : -1.6), -1.1, 0))); bolt(b, 0.045); } this.bolts.push({ f, g }); this.root.add(g); }
    for (const b of s.baked?.bodies ?? []) { if (b.piece) { const m = chunk(b.piece.size, b.piece.color, b.piece.n); m.visible = false; this.root.add(m); this.pieces.push(m); } else this.pieces.push(null); if (b.rope) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), new THREE.MeshLambertMaterial({ color: "#6a5a52" })); this.ropes.push({ m, i: this.pieces.length - 1, to: b.rope }); this.root.add(m); } }
  }
  /** where the physics run says body i is at time t */
  private bakedAt(i: number, t: number) { const B = this.s.baked!, b = B.bodies[i], n = b.p.length / 7 - 1, x = Math.max(0, Math.min(n, (t - this.s.a) / B.step - b.from)), k = Math.floor(x), u = x - k, o = k * 7, q = Math.min(n, k + 1) * 7, P = b.p; return { on: (t - this.s.a) / B.step >= b.from - 0.01 && (b.gone === undefined || (t - this.s.a) / B.step < b.gone), v: new THREE.Vector3(lerp(P[o], P[q], u), lerp(P[o + 1], P[q + 1], u), lerp(P[o + 2], P[q + 2], u)), r: new THREE.Quaternion(P[o + 3], P[o + 4], P[o + 5], P[o + 6]).slerp(new THREE.Quaternion(P[q + 3], P[q + 4], P[q + 5], P[q + 6]), u) }; }
  private bodyOf(i: number) { return this.s.baked?.bodies.findIndex((b) => b.prop === i) ?? -1; }
  /** pictures that move have to be fetched before a frame can be drawn */
  async prepare(t: number) { const s = this.s, all = [...(s.background ? [{ src: s.background, start: 0, rate: 1, loop: true }] : []), ...s.props.filter((p) => p.src)] as Prop[]; await Promise.all(all.map((p) => seek(p.src!, t - s.a + (p.start ?? 0), p.rate ?? 1, p.loop ?? true))); }
  private pose(id: string, t: number): { p: Pose; h: number } | null {
    const a = this.s.actors.find((x) => x.id === id); if (a) return { p: poseAt(a.do, t, a.at, a.face, a.id.length * 1.7), h: this.chars.get(id)!.height * (a.scale ?? 1) };
    const i = this.s.props.findIndex((x) => x.id === id); if (i < 0) return null; const q = this.s.props[i], b = this.props[i].g; b.userData.h ??= (() => { const k = b.clone(); k.position.set(0, 0, 0); k.rotation.set(0, 0, 0); k.scale.setScalar(1); k.visible = true; return new THREE.Box3().setFromObject(k).max.y; })();
    const p = poseAt(q.do, t, q.at, q.face); p.squash = 0; const bi = this.bodyOf(i); if (bi >= 0) { const b = this.bakedAt(bi, t); p.x = b.v.x; p.y = b.v.y; p.z = b.v.z; } return { p, h: Math.max(0.5, b.userData.h * (q.scale ?? 1)) };
  }
  private spot(on: string | V3 | undefined, t: number) {
    if (Array.isArray(on)) return { v: new THREE.Vector3(...on), h: 1.7, arr: true, face: 0 };
    const id = on ?? this.s.talk.find((k) => t >= k.a && t < k.b && this.chars.has(k.who))?.who ?? this.s.actors[0]?.id ?? this.s.props.find((p) => p.id)?.id, r = id ? this.pose(id, t) : null;
    return r ? { v: new THREE.Vector3(r.p.x, r.p.y, r.p.z), h: r.h * Math.max(0.3, r.p.gone >= 0 ? 1 : r.p.scale), arr: false, face: (r.p.rot * Math.PI) / 180, adult: this.chars.get(id!) instanceof Person } : { v: new THREE.Vector3(), h: 1.7, arr: false, face: 0 };
  }
  private camera(t: number, cam: THREE.PerspectiveCamera) {
    const v = this.cam.at(t), hits = (this.s.baked?.hits ?? []).filter((h) => h.k > 0.35).map((h) => ({ t: h.t, k: Math.min(0.06, h.k * 0.03) })), j = this.cam.shake(t, this.tl.fps, hits);
    cam.position.copy(v.pos); cam.position.x += j.x; cam.position.y += j.y; cam.layers.enable(NOINK); cam.fov = v.fov; cam.near = 0.1; cam.far = 400; cam.up.set(Math.sin(v.roll), Math.cos(v.roll), v.pos.distanceTo(new THREE.Vector3(v.look.x, v.pos.y, v.look.z)) < 0.05 ? -1 : 0); cam.lookAt(v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.blur = v.blur; this.look.copy(v.look); this.focus = v.focus ?? v.pos.distanceTo(v.look);
  }
  private face(id: string, t: number, p: Pose, base: string | undefined, c: { glasses?: boolean; mustache?: boolean }): FaceState {
    const f = Math.round(t * this.tl.fps), seg = this.tl.mouths[id]?.find((m) => f >= m.f && f < m.f + m.o.length), k = seg ? f - seg.f : 0, sd = id.length * 3.1 + id.charCodeAt(0);
    // blinks at uneven gaps of about 2-5 s
    const slot = Math.floor(t / 3.1 + sd), b0 = (slot - sd + 0.15 + hash(slot) * 0.7) * 3.1, blink = t > b0 && t < b0 + 0.13 ? 1 : 0;
    return { mood: (p.mood ?? base ?? "neutral") as FaceState["mood"], open: seg ? +seg.o[k] : 0, shape: seg ? seg.s[k] : "M", blink, look: Math.sin(Math.floor(t / 1.9 + sd) * 7.7) * 0.5, laugh: p.laugh, ink: INK, glasses: c.glasses, mustache: c.mustache };
  }
  /** a point just above something, for labels */
  where(on: string | V3, t: number, up: number) { const r = this.spot(on, t); if (!r.arr) r.v.y += r.h * up + 0.06; return r.v; }
  /** what the picture check needs: where every head is on screen, and who is speaking */
  audit(t: number, cam: THREE.PerspectiveCamera) {
    const P = (v: THREE.Vector3) => { const q = v.clone().project(cam); return [+(q.x * 0.5 + 0.5).toFixed(3), +(0.5 - q.y * 0.5).toFixed(3), q.z > 1 ? 0 : 1]; };
    return { t: +t.toFixed(3), scene: this.s.id, heads: this.s.actors.map((a) => { const r = this.pose(a.id, t)!; const top = new THREE.Vector3(r.p.x, r.p.y + r.h * (1 - r.p.lie * 0.7), r.p.z), chin = new THREE.Vector3(r.p.x, r.p.y + r.h * 0.5 * (1 - r.p.lie * 0.5), r.p.z), back = Math.cos((r.p.rot * Math.PI) / 180 - Math.atan2(cam.position.x - r.p.x, cam.position.z - r.p.z)); return { id: a.id, on: r.p.visible, top: P(top), chin: P(chin), front: +back.toFixed(2), talk: this.s.talk.some((k) => k.who === a.id && t >= k.a && t < k.b) }; }) };
  }
  update(t: number, cam: THREE.PerspectiveCamera) {
    this.camera(t, cam); const selfie = this.cam.holder(t, "selfie"), eyes = this.cam.holder(t, "pov");
    for (const a of this.s.actors) {
      const c = this.chars.get(a.id)!, spec = this.tl.cast.find((x) => x.id === a.id)!, p = this.pose(a.id, t)!.p, talking = this.s.talk.find((k) => k.who === a.id && t >= k.a && t < k.b);
      if (talking && p.armR < 0.5 && !p.stride) { const e = smooth((t - talking.a) / 0.25) * smooth((talking.b - t) / 0.25); p.armR += e * (0.34 + 0.24 * Math.sin(t * 5.3)); p.armL += e * (0.24 + 0.2 * Math.sin(t * 4.1 + 1)); p.headTilt += e * 0.05 * Math.sin(t * 6.1); p.y += e * 0.015 * Math.abs(Math.sin(t * 6.1)); }
      if (a.hold === "sit") { p.legs = 0; p.stride = 0; p.sit = 1; } if (a.seat) p.y += a.seat * p.sit; const grip = this.holding(a.id, t); if (grip) { p.fwdR = Math.max(p.fwdR, grip.both ? 1.15 : 0.95); p.bendR = Math.max(p.bendR, 0.5); if (grip.both) { p.fwdL = Math.max(p.fwdL, 1.15); p.bendL = Math.max(p.bendL, 0.5); } if (p.handR === "relax") p.handR = "hold"; }
      if (p.reach?.to[0] === "@") { const q = this.spot(p.reach.to.slice(1), t); p.reach = { ...p.reach, v: [q.v.x, q.v.y + q.h * 0.5, q.v.z] }; }
      if (selfie === a.id) { const r = (p.rot * Math.PI) / 180, q = cam.position.clone().add(new THREE.Vector3(Math.cos(r) * -0.3, -0.24, -Math.sin(r) * -0.3)); p.reach = { to: "cam", k: 1, v: [q.x, q.y, q.z] }; p.look = 0; }
      c.root.visible = p.visible && eyes !== a.id; c.root.position.set(p.x, p.y, p.z); c.root.scale.setScalar(c.root.userData.base * (a.scale ?? 1) * p.scale);
      c.update(p, this.face(a.id, t, p, a.mood, spec), cam, this.rig.card);
    }
    for (const m of this.blobs) { const c = this.chars.get(m.userData.id)!, a = this.s.actors.find((x) => x.id === m.userData.id)!, y = Math.max(0, c.root.position.y - (a.seat ?? 0)), k = (0.2 + c.height * 0.2) * (a.scale ?? 1) * Math.max(0.3, 1 - y * 0.35); m.visible = c.root.visible; m.position.set(c.root.position.x, 0.014, c.root.position.z); m.scale.set(k * 1.35, k * 0.62, 1); }
    this.s.props.forEach((q, i) => {
      const { g } = this.props[i], p = poseAt(q.do, t, q.at, q.face), v = p.squash * (q.do.some((d) => d.act === "jump" || d.act === "fall") ? 1 : 0); g.visible = p.visible; g.position.set(p.x, p.y, p.z);
      g.rotation.set(q.do.some((d) => d.act === "run" || d.act === "walk") ? 0 : p.tiltX, (p.rot * Math.PI) / 180, p.tiltZ, "YXZ"); const k = (q.scale ?? 1) * p.scale; g.scale.set(k * (1 + v * 0.6), k * (1 - v), k * (1 + v * 0.6));
      const o = poseAt(q.do, this.s.a, q.at, q.face), dist = Math.hypot(p.x - o.x, p.z - o.z); g.traverse((w) => { if (w.userData.wheel) w.rotation.x = dist / w.userData.wheel; if (w.userData.flame) { w.scale.set(1 + 0.12 * Math.sin(t * 17 + w.userData.flame), 1 + 0.2 * Math.sin(t * 13 + w.userData.flame * 2) + 0.1 * Math.sin(t * 29), 1); } });
      const bi = this.bodyOf(i); if (bi >= 0) { const b = this.bakedAt(bi, t); g.position.copy(b.v); g.quaternion.copy(b.r); g.visible = p.visible && b.on; g.scale.setScalar((q.scale ?? 1) * p.scale); }
      const h = q.id ? this.held(q.id, t) : null; if (h) { const c = this.chars.get(h.who) as unknown as SoftChar; if (c?.grip) { g.position.copy(c.grip(h.both)); const y = (this.pose(q.id!, t)?.h ?? 0.4) * (h.both ? 0.35 : 0.3); g.position.y -= y; g.rotation.set(0, this.chars.get(h.who)!.root.rotation.y, 0, "YXZ"); } if (h.fly !== undefined) { const u = h.fly, T = h.to!, s0 = g.position.clone(); g.position.set(lerp(s0.x, T[0], u), lerp(s0.y, T[1], u) + 4 * u * (1 - u) * h.arc, lerp(s0.z, T[2], u)); g.rotation.x += u * 9; } }
    });
    for (const { f, g } of this.fx) this.particles(f, g, t);
    this.root.children.forEach((o) => { const w = o.userData.swim; if (w) { const a = w.a + t * w.s * 2; o.position.set(Math.cos(a) * w.r, w.y + Math.sin(t + w.a) * 0.3, Math.sin(a) * w.r - 5); o.rotation.y = -a; } });
    (this.s.baked?.bodies ?? []).forEach((b, i) => { const m = this.pieces[i]; if (m) { const q = this.bakedAt(i, t); m.visible = q.on; m.position.copy(q.v); m.quaternion.copy(q.r); } });
    for (const r of this.ropes) { const a = new THREE.Vector3(...(r.to as V3)), b = this.bakedAt(r.i, t).v, d = b.clone().sub(a), i = this.s.baked!.bodies[r.i].prop; if (i !== undefined) b.y += this.pose(this.s.props[i].id ?? "", t)?.h ?? 0; d.copy(b).sub(a); r.m.position.copy(a).lerp(b, 0.5); r.m.scale.set(1, d.length(), 1); r.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    this.rig.flash = 0; for (const { f, g } of this.bolts) { const x = t - f.at; g.visible = x >= 0 && x < 0.32 && !(x > 0.1 && x < 0.16); if (x >= 0 && x < 0.6) this.rig.flash = Math.max(this.rig.flash, (1 - x / 0.6) ** 2 * (x > 0.1 && x < 0.16 ? 0.3 : 1)); }
    this.air?.update(t, cam.position, this.look);
    const near = this.look.clone(); if (this.focus > 9) near.copy(cam.position).lerp(this.look, 9 / this.focus); this.rig.update(t, cam, near, (on, x) => this.spot(on, x));
  }
  /** the thing an actor carries: "pick" takes it, "drop" or "throw" lets it go */
  private carry(t: number) { const m = new Map<string, { who: string; both: boolean; since: number }>(), ev: { t: number; who: string; d: Scene["actors"][0]["do"][0] }[] = []; for (const a of this.s.actors) { if (a.hold && a.hold !== "sit") m.set(a.hold, { who: a.id, both: a.hands === "both", since: 0 }); for (const d of a.do) if (["pick", "drop", "throw", "catch"].includes(d.act) && d.what) ev.push({ t: d.at + (d.act === "pick" ? durOf(d) * 0.5 : d.act === "throw" ? durOf(d) * 0.55 : d.act === "drop" ? durOf(d) * 0.4 : 0), who: a.id, d }); } ev.sort((a, b) => a.t - b.t); const fly = new Map<string, { t: number; who: string; d: (typeof ev)[0]["d"] }>(); for (const e of ev) { if (e.t > t) break; if (e.d.act === "pick" || e.d.act === "catch") { m.set(e.d.what!, { who: e.who, both: e.d.hand === "both", since: e.t }); fly.delete(e.d.what!); } else { m.delete(e.d.what!); fly.set(e.d.what!, e); } } return { m, fly }; }
  private holding(id: string, t: number) { for (const v of this.carry(t).m.values()) if (v.who === id) return v; return null; }
  private held(prop: string, t: number): { who: string; both: boolean; fly?: number; to?: number[]; arc: number } | null {
    const { m, fly } = this.carry(t), h = m.get(prop); if (h) return { who: h.who, both: h.both, arc: 0 }; const f = fly.get(prop); if (!f) return null; const a = this.pose(f.who, f.t)!.p, r = (a.rot * Math.PI) / 180, far = f.d.act === "throw" ? f.d.k ?? 2.4 : 0.45, to = f.d.to ? (f.d.to.length === 3 ? f.d.to : [f.d.to[0], 0, f.d.to[1]]) : [a.x + Math.sin(r) * far, 0, a.z + Math.cos(r) * far], u = clamp((t - f.t) / (f.d.act === "throw" ? 0.45 + far * 0.12 : 0.3)); return { who: f.who, both: false, fly: f.d.act === "drop" ? u * u : u, to, arc: f.d.act === "throw" ? f.d.height ?? 0.9 : 0 };
  }
  private particles(f: Fx, g: THREE.Group, t: number) {
    const x = t - f.at, D = f.dur ?? ({ explosion: 1.3, smoke: 1.6, confetti: 2.6, sparkles: 1.2, hearts: 1.8, rain: 99, splash: 1, dust: 1.1, sparks: 0.7, fire: 99, bubbles: 2.4, notes: 2, coins: 1.7, shock: 0.6, magic: 1.6, poof: 0.6 }[f.kind] ?? 1), u = x / D, k = f.size ?? 1; g.visible = x >= 0 && u < 1; if (!g.visible) return;
    g.position.copy(this.spot(f.on ?? [0, 0, 0], f.at).v); if (f.kind !== "rain" && f.kind !== "smoke") g.position.y += Array.isArray(f.on) ? 0 : 0.7;
    g.children.forEach((o, i) => {
      const m = o as THREE.Mesh, a = hash(i) * 6.283, b = hash(i + 100), c = hash(i + 200), mat = m.material as THREE.MeshBasicMaterial;
      if (f.kind === "explosion") { const e = 1 - (1 - Math.min(1, u * 1.7)) ** 3, r = (0.15 + b * 1.5) * e * k, y = Math.max(0, c * 2.1 - 0.25 - b * 0.35) * e * k, q = FXC.explosion, hot = clamp(u * 1.5 + b * 0.55 - 0.12) * (q.length - 1.001), n = Math.floor(hot); m.position.set(Math.cos(a) * r, y + u * u * 1.1 * k, Math.sin(a) * r); m.scale.setScalar(Math.max(0.001, (0.42 + c * 0.45) * k * Math.sin(Math.min(1, u * 6) * 1.57) * (1 - smooth((u - 0.45 - b * 0.15) / 0.4)))); if (!f.color) mat.color.set(q[n]).lerp(new THREE.Color(q[n + 1]), hot - n); }
      else if (f.kind === "smoke") { const v = (u * 1.5 + b) % 1; m.position.set(Math.cos(a) * 0.35 * k * (1 + v), v * 1.9 * k, Math.sin(a) * 0.35 * k); m.scale.setScalar(Math.max(0.001, (0.25 + v * 0.7) * k)); mat.opacity = 0.75 * (1 - v) * smooth((1 - u) * 4); }
      else if (f.kind === "confetti") { const v = x * 1.1; m.position.set(Math.cos(a) * (0.6 + b * 2.4) * Math.min(1, v) * k, 0.4 + (2.6 + c * 2) * v - 2.3 * v * v, Math.sin(a) * (0.6 + b * 2) * Math.min(1, v) * k); m.rotation.set(x * 7 + i, x * 5 + i * 2, i); mat.opacity = smooth((1 - u) * 5); }
      else if (["splash", "sparks", "coins"].includes(f.kind)) { const v = (f.kind === "sparks" ? 3.4 : f.kind === "coins" ? 3.8 : 3) * (0.5 + b) * k, sp = (0.3 + c * 0.9) * k * (f.kind === "sparks" ? 2 : 1), y = v * x - 4.9 * x * x * (f.kind === "coins" ? 0.9 : 1), floor = y < -0.65, q = floor ? x : x; m.position.set(Math.cos(a) * sp * q, Math.max(-0.65, y), Math.sin(a) * sp * q); if (f.kind === "sparks") { m.lookAt(m.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(Math.cos(a) * sp, v - 9.8 * x, Math.sin(a) * sp))); mat.opacity = 1 - u; } else if (f.kind === "coins") m.rotation.set(x * 9 + i, i, floor ? 0 : x * 6); m.scale.setScalar(Math.max(0.001, (f.kind === "splash" ? 0.5 + c : 1) * smooth((1 - u) * 4))); }
      else if (f.kind === "dust" || f.kind === "poof") { const e = 1 - (1 - u) ** 3, r = (f.kind === "poof" ? 0.75 : 1.2) * k * (0.35 + b * 0.75); m.position.set(Math.cos(a) * r * e, (f.kind === "poof" ? (c - 0.35) * 1.1 : 0.08 + c * 0.3) * k * e - (f.kind === "dust" ? 0.66 : 0), Math.sin(a) * r * e); m.scale.setScalar(Math.max(0.001, (0.22 + c * 0.34) * k * Math.sin(Math.min(1, u * 5) * 1.57))); mat.opacity = 0.85 * (1 - smooth((u - 0.25) / 0.75)); }
      else if (f.kind === "fire") { const v = (x * (0.9 + b * 0.7) + c) % 1, q = FXC.fire, h = v * (q.length - 1.01), n = Math.floor(h); m.position.set(Math.cos(a) * 0.3 * k * (1 - v * 0.7) + Math.sin(x * 7 + i) * 0.05, -0.6 + v * 1.5 * k, Math.sin(a) * 0.3 * k * (1 - v * 0.7)); m.scale.setScalar(Math.max(0.001, 0.52 * k * (1 - v) * Math.min(1, v * 8))); mat.color.set(q[n]).lerp(new THREE.Color(q[n + 1]), h - n); mat.opacity = 0.92 * (1 - v * 0.6) * smooth((1 - u) * 90); }
      else if (f.kind === "bubbles" || f.kind === "notes") { const v = clamp(u * 1.5 - b * 0.5); m.position.set(Math.cos(a) * 0.35 * k + Math.sin(x * 3 + i) * 0.12, v * 1.7 * k, Math.sin(a) * 0.2); m.scale.setScalar(Math.max(0.001, (f.kind === "notes" ? 0.42 : 0.7 + c) * Math.sin(v * Math.PI))); m.rotation.z = f.kind === "notes" ? Math.sin(x * 4 + i) * 0.3 : 0; mat.opacity = f.kind === "bubbles" ? 0.5 : 1; }
      else if (f.kind === "shock") { const v = clamp(u * 1.35 - i * 0.16); m.rotation.x = Math.PI / 2; m.position.y = -0.62; m.scale.set(0.2 + v * 3.2 * k, 0.2 + v * 3.2 * k, 1); mat.opacity = v > 0 ? (1 - v) * 0.8 : 0; }
      else if (f.kind === "magic") { const v = (u * 1.4 + b) % 1, r = 0.75 * k * (1 - v * 0.55); m.position.set(Math.cos(a + x * 5) * r, -0.6 + v * 2 * k, Math.sin(a + x * 5) * r); m.scale.setScalar(Math.max(0.001, (0.6 + c) * Math.sin(v * Math.PI) * smooth((1 - u) * 5))); m.rotation.y = x * 6; }
      else if (f.kind === "rain") m.position.set((hash(i) - 0.5) * 14, 7 - ((x * 11 + b * 7) % 7), (c - 0.5) * 12);
      else { m.position.set(Math.cos(a) * (0.5 + b) * k, c * 1.7 * k - 0.4 + u * (f.kind === "hearts" ? 1.4 : 0.4), Math.sin(a) * (0.4 + b * 0.5) * k); m.scale.setScalar(Math.max(0.001, (f.kind === "hearts" ? 0.24 : 1.1) * Math.sin(clamp(u * 1.6 - b * 0.6) * Math.PI))); if (f.kind === "sparkles") m.rotation.y = x * 5; }
    });
  }
}
