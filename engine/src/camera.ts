// The camera: shots say how close, moves say what it does while it is there, glide says how it arrives.
import * as THREE from "three";
import { clamp, hash, lerp, smooth, smoother } from "./motion";
import type { CamKey, Scene, V3 } from "./types";

export type View = { pos: THREE.Vector3; look: THREE.Vector3; roll: number; blur: number; fov: number; focus?: number };
export type Spot = { v: THREE.Vector3; h: number; arr: boolean; face: number; adult?: boolean };
/** a grown-up has a smaller head higher up: shots that are about the face go closer and look higher. [distance x, camera height, look height] */
const ADULT: Record<string, [number, number, number]> = { extreme: [0.5, 0.91, 0.91], macro: [0.42, 0.92, 0.92], close: [0.56, 0.9, 0.86], medium: [0.72, 0.88, 0.74], shoulder: [0.8, 1.02, 0.86], front: [0.6, 0.89, 0.84], profile: [0.6, 0.89, 0.84], hero: [0.9, 0.4, 0.74], dutch: [0.75, 0.72, 0.76], selfie: [0.92, 0.93, 0.9] };
type Shot = { d: number; h: number; y: number; blur: number; ang?: number; roll?: number; fov?: number; rel?: boolean };
// distance, camera height and look height (both x subject height), lens blur, extra angle, roll, lens; rel = measured from where the subject faces
export const SHOT: Record<string, Shot> = {
  extreme: { d: 1.75, h: 0.76, y: 0.76, blur: 15 }, macro: { d: 2.1, h: 0.72, y: 0.72, blur: 13 }, close: { d: 2.9, h: 0.8, y: 0.74, blur: 10 }, medium: { d: 4.3, h: 0.85, y: 0.62, blur: 6 }, full: { d: 6.2, h: 0.95, y: 0.52, blur: 3 },
  wide: { d: 11, h: 1.7, y: 0.75, blur: 0 }, establishing: { d: 17, h: 4.2, y: 1.2, blur: 0, fov: 46 }, top: { d: 5.5, h: 4.2, y: 0.3, blur: 0 }, birdseye: { d: 0.02, h: 7.2, y: 0, blur: 0 }, low: { d: 3.6, h: 0.16, y: 0.78, blur: 4 }, worm: { d: 1.9, h: 0.05, y: 0.95, blur: 5, fov: 58 },
  hero: { d: 3.4, h: 0.3, y: 0.7, blur: 7, ang: 22, fov: 46 }, over: { d: -3.4, h: 1.25, y: 0.75, blur: 0 }, shoulder: { d: -1.9, h: 1.12, y: 0.86, blur: 4, ang: 24, rel: true }, dutch: { d: 3.7, h: 0.6, y: 0.66, blur: 5, roll: 14, ang: 12 }, profile: { d: 3.6, h: 0.8, y: 0.66, blur: 7, ang: 82, rel: true },
  front: { d: 3.4, h: 0.82, y: 0.7, blur: 7, rel: true }, back: { d: -4.2, h: 0.95, y: 0.62, blur: 4, rel: true }, pov: { d: -0.05, h: 0.8, y: 0.8, blur: 0, rel: true, fov: 62 }, two: { d: 5, h: 0.9, y: 0.6, blur: 3 }, telephoto: { d: 14, h: 0.9, y: 0.6, blur: 16, fov: 15 }, insert: { d: 1.9, h: 1.5, y: 0.45, blur: 9, ang: 25 },
  selfie: { d: 0.95, h: 0.98, y: 0.86, blur: 0, ang: 9, fov: 66, rel: true },
};
export const MOVES = ["none", "push", "pull", "orbit", "rise", "sink", "left", "right", "crane", "spiral", "handheld", "dollyzoom", "crash", "tilt", "pan", "track", "fly", "breathe",
  // whole journeys: each is a finished camera path, so one word is enough
  "verticalarc", "arc180", "arc360", "pendulum", "cranedown", "drone", "fpv", "backtrack", "sidetrack", "walkpov"];

export class Camera {
  constructor(private s: Scene, private spot: (on: string | V3 | undefined, t: number) => Spot, private aspect: number) {}
  private view(k: CamKey, t: number, end: number): View {
    // a calm camera: it follows where the subject walks, not every hop
    let c = SHOT[k.shot ?? "full"] ?? SHOT.full; const sp = (x: number) => this.pair(k, x), now = sp(t), calm = new THREE.Vector3(), lag = ["track", "backtrack", "sidetrack", "walkpov"].includes(k.move ?? "") || k.shot === "selfie" ? 0.02 : 0.07; for (let i = 0; i < 5; i++) calm.add(sp(Math.max(k.at, t - i * lag)).v); calm.multiplyScalar(0.2);
    const near = now.adult ? ADULT[k.shot ?? ""] : undefined; if (near) c = { ...c, d: c.d * near[0], h: near[1], y: near[2] };
    const H = sp(k.at).h, tall = Math.max(0.6, H / 1.7), u = clamp((t - k.at) / Math.max(0.4, end - k.at)), a = k.amount ?? 1, D2R = Math.PI / 180, wide = this.aspect > 1 ? 0.8 : this.aspect > 0.7 ? 0.92 : 1; let fov = k.lens ? 2 * Math.atan(12 / k.lens) / D2R : c.fov ?? 40, d = k.dist ?? c.d * tall * wide, ang = ((k.angle ?? 0) + (c.ang ?? 0)) * D2R + (c.rel ? now.face : 0), y = 0, sx = k.shift ?? 0, ty = k.lift ?? 0, tx = 0, roll = ((k.roll ?? 0) + (c.roll ?? 0)) * D2R; const jit = new THREE.Vector3(), mv = k.move ?? (k.shot === "selfie" ? "handheld" : "push"); let el: number | undefined, glance = 0;                       // nothing ever holds perfectly still
    switch (mv) {
      case "push": d *= 1 - 0.13 * a * u; break; case "pull": d *= 1 + 0.22 * a * smooth(u); break; case "orbit": ang += (u - 0.5) * 0.7 * a; break; case "rise": y += 1.2 * a * smooth(u) * tall; break; case "sink": y -= 0.8 * a * smooth(u) * tall; break; case "left": sx -= 0.8 * a * (u - 0.5); break; case "right": sx += 0.8 * a * (u - 0.5); break;
      case "crane": y += 3.4 * a * smoother(u) * tall; d *= 1 + 0.35 * a * smoother(u); break; case "spiral": ang += u * Math.PI * 1.6 * a; y += 1.5 * a * smooth(u) * tall; d *= 1 - 0.25 * smooth(u); break;
      case "handheld": { const n = (q: number) => Math.sin(t * 1.9 + q) * 0.5 + Math.sin(t * 3.7 + q * 2.3) * 0.3 + Math.sin(t * 7.1 + q * 3.1) * 0.12; jit.set(n(0) * 0.055, n(4) * 0.045, n(9) * 0.03).multiplyScalar(a); roll += n(2) * 0.012 * a; d *= 1 - 0.05 * u; break; }
      case "dollyzoom": { const e = smoother(u) * a, f0 = fov, f1 = f0 * (1 + 0.95 * e); d *= Math.tan((f0 / 2) * D2R) / Math.tan((f1 / 2) * D2R); fov = f1; break; }                     // the subject keeps its size while the world stretches
      case "crash": d *= 1 - 0.38 * a * (1 - (1 - clamp((t - k.at) / 0.22)) ** 4); break; case "tilt": ty += (smoother(u) - 1) * 1.1 * a * tall; break; case "pan": tx += (smoother(u) - 0.5) * 2.4 * a; break; 
      case "verticalarc": { const e = smoother(u); el = lerp(1.5, 0.06, e) * a + 0.06 * (1 - a); d *= lerp(1.9, 1, e); roll += lerp(0.42, 0, e) * a; break; }                      // from straight above, down and round to the face
      case "arc180": ang += (smooth(u) - 0.5) * Math.PI * a; d *= 1 + 0.2 * smooth(u); break; case "arc360": ang += lerp(u, smooth(u), 0.4) * Math.PI * 2 * a; break;
      case "pendulum": { const w = Math.cos(u * Math.PI * 1.7), v = -Math.sin(u * Math.PI * 1.7); ang += w * 0.85 * a; roll += v * 0.13 * a; y += (w * w * 0.55 - 0.2) * a * tall; d *= 1 + 0.12 * w * w; break; }        // hung on a rope: high at the ends, low and level in the middle
      case "cranedown": { const e = smoother(u); y += 6.2 * a * (1 - e) * tall; d *= lerp(2.5, 1, e); break; }
      case "drone": { const e = smoother(Math.min(1, u * 1.04)); y += 10.5 * a * (1 - e) * tall; d *= lerp(5.2, 1, e); ang += (1 - e) * 0.25 * a; break; }
      case "fpv": if (!k.path?.length) { const e = smooth(u), n = (x: number) => Math.sin(x * Math.PI * 2.2) * (1 - x) ** 1.2 * 1.5; ang += n(e) * a; roll += (n(Math.min(1, e + 0.02)) - n(Math.max(0, e - 0.02))) * -2.2 * a; d *= lerp(4, 1, e); y += (Math.sin(e * Math.PI * 1.5) * 0.9 + 0.6) * (1 - e) * a * tall; fov = lerp(76, fov, e ** 2); } break;     // small, fast and banking into its turns
      case "backtrack": case "sidetrack": if (!c.rel) ang += now.face; if (mv === "sidetrack") ang += Math.PI / 2; jit.set(0, Math.sin(t * 7.4) * 0.008 * a, 0); break;
      case "walkpov": { const st = Math.sin(t * 5.6); jit.set(0, Math.abs(st) * -0.045 * a, 0); roll += Math.sin(t * 2.8) * 0.014 * a; glance = (Math.sin(t * 0.9 + 0.6) * 0.32 + Math.sin(t * 2.1) * 0.07) * a; break; }
      case "breathe": d *= 1 + 0.02 * a * Math.sin(t * 1.4); break;
    }
    const look = new THREE.Vector3(calm.x + (sx + tx) * Math.cos(ang), (now.arr ? now.v.y : calm.y + H * c.y) + ty, calm.z - (sx + tx) * Math.sin(ang)), pos = new THREE.Vector3(calm.x + Math.sin(ang) * d + sx * Math.cos(ang), Math.max(0.05, (now.arr ? now.v.y : calm.y) + (k.height ?? H * c.h) + y), calm.z + Math.cos(ang) * d - sx * Math.sin(ang)).add(jit);
    if (k.shot === "top") pos.z = calm.z + Math.cos(ang) * d * 0.55;
    if (k.shot === "pov") { look.set(pos.x + Math.sin(now.face) * 5, pos.y - 0.15, pos.z + Math.cos(now.face) * 5); if (glance) look.set(pos.x + Math.sin(now.face + glance) * 5, pos.y - 0.15, pos.z + Math.cos(now.face + glance) * 5); }
    if (el !== undefined) pos.set(look.x + Math.sin(ang) * Math.cos(el) * d, Math.max(0.05, look.y + Math.sin(el) * d), look.z + Math.cos(ang) * Math.cos(el) * d);
    if (k.path?.length) { const P = k.path.map((q) => new THREE.Vector3(...(q as V3))), e = mv === "fly" ? smooth(u) : lerp(u, smooth(u), 0.5); pos.copy(P.length > 1 ? new THREE.CatmullRomCurve3(P, false, "centripetal").getPoint(e) : P[0]); if (!k.on && P.length > 1 && k.shot === undefined) look.copy(new THREE.CatmullRomCurve3(P, false, "centripetal").getPoint(Math.min(1, e + 0.06))).add(new THREE.Vector3(0, -0.1, e > 0.93 ? -1 : 0)); }
    return { pos, look, roll, blur: k.blur ?? c.blur, fov, focus: k.focus ? this.spot(k.focus, t).v.distanceTo(pos) : undefined };
  }
  /** a two-shot frames the middle of a pair */
  private pair(k: CamKey, t: number): Spot { const a = this.spot(k.on, t); if (!k.with) return a; const b = this.spot(k.with, t), gap = a.v.distanceTo(b.v); return { v: a.v.clone().lerp(b.v, 0.5), h: Math.max(a.h, b.h, k.dist ? 0 : gap * 0.95), arr: false, face: 0 }; }
  /** who holds the camera right now ("selfie"), or whose eyes it is ("pov") */
  holder(t: number, shot: string) { const ks = this.s.camera; let i = 0; while (i + 1 < ks.length && ks[i + 1].at <= t + 1e-4) i++; return ks[i].shot === shot ? (typeof ks[i].on === "string" ? (ks[i].on as string) : this.s.actors[0]?.id) : undefined; }
  at(t: number): View {
    const ks = this.s.camera; let i = 0; while (i + 1 < ks.length && ks[i + 1].at <= t + 1e-4) i++;
    const end = (j: number) => ks[j + 1]?.at ?? this.s.b, k = ks[i], v = this.view(k, t, end(i)), g = k.glide ?? (k.ease === "whip" ? 0.26 : 0);
    if (i && g && t < k.at + g) { const x = (t - k.at) / g, u = k.ease === "whip" ? smooth(x ** 0.7) : k.ease === "snap" ? 1 - (1 - x) ** 5 : k.ease === "linear" ? x : smoother(x), o = this.view(ks[i - 1], t, end(i - 1)); v.pos.lerpVectors(o.pos, v.pos, u); v.look.lerpVectors(o.look, v.look, u); v.roll = lerp(o.roll, v.roll, u) + (k.ease === "whip" ? Math.sin(u * Math.PI) * 0.12 : 0); v.blur = lerp(o.blur, v.blur, u) + (k.ease === "whip" ? Math.sin(u * Math.PI) * 14 : 0); v.fov = lerp(o.fov, v.fov, u); }
    return v;
  }
  /** jolts from explosions, landings and "shake" */
  shake(t: number, fps: number, hits: { t: number; k: number }[]) {
    let sh = 0; for (const f of this.s.fx) { const x = t - f.at; if ((f.kind === "shake" || f.kind === "explosion" || f.kind === "lightning") && x >= 0) sh += Math.max(0, 1 - x / (f.dur ?? 0.6)) ** 2 * (f.size ?? 1) * (f.kind === "lightning" ? 0.03 : 0.12); }
    for (const h of hits) { const x = t - h.t; if (x >= 0 && x < 0.35) sh += (1 - x / 0.35) ** 2 * h.k; }
    const f = Math.round(t * fps); return { x: sh * (hash(f) - 0.5) * 2, y: sh * (hash(f + 77) - 0.5) * 2 };
  }
}
