// Two character styles, one interface. "flat": painted on a card that faces the camera. "block": real 3D rounded blocks.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { NOINK } from "./vendor/ink";
import { drawFace, FaceState } from "./face";
import type { Cast } from "./types";
import type { Pose } from "./motion";
import { toon } from "./mat";
import { look } from "./looks";
import { SoftChar } from "./soft";
import { Person } from "./person";

export const INK = "#20131f";
export interface Char { root: THREE.Object3D; height: number; update(p: Pose, f: FaceState, cam: THREE.Camera, light: THREE.Color): void }
const dark = (c: string, k = 0.8) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
/** the two simpler bodies have no hands to pose: turn forward reaches into raised arms */
const simple = (p: Pose): Pose => ({ ...p, armL: Math.max(p.armL, p.fwdL * 0.95), armR: Math.max(p.armR, p.fwdR * 0.95), squash: p.squash + p.crouch * 0.18, y: p.y });
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { g: c.getContext("2d")!, t }; };

// ---------------------------------------------------------------- flat
const CW = 720, CH = 800, PX = 300, GY = 770; // canvas size, pixels per metre, ground line
export class FlatChar implements Char {
  root = new THREE.Group(); height: number;
  private c = canvas(CW, CH); private mesh: THREE.Mesh; private mat: THREE.MeshBasicMaterial;
  constructor(private o: Cast) {
    const s = o.size ?? 1; this.height = 1.72 * s;
    this.mat = new THREE.MeshBasicMaterial({ map: this.c.t, transparent: true, alphaTest: 0.35 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(CW / PX, CH / PX), this.mat);
    this.mesh.position.y = (GY - CH / 2) / PX; this.mesh.castShadow = true; this.mesh.layers.set(NOINK);
    this.root.add(this.mesh); this.root.userData.base = s;
  }
  update(p0: Pose, f: FaceState, cam: THREE.Camera, light: THREE.Color) {
    const p = simple(p0); if (p.lie) { p.tiltZ += p.lie * 1.5; this.root.position.y += p.lie * 0.2; } this.root.position.y -= p.sit * 0.24;
    this.mat.color.copy(light);
    const cx = cam.position.x - p.x, cz = cam.position.z - p.z;
    this.root.rotation.set(0, Math.atan2(cx, cz), 0);
    // which way the character faces, seen from this camera: -1 .. 1 slides the face across the head; beyond 100 deg we see the back
    const rel = Math.atan2(Math.sin((p.rot * Math.PI) / 180 - Math.atan2(cx, cz)), Math.cos((p.rot * Math.PI) / 180 - Math.atan2(cx, cz)));
    const side = Math.sin(rel), back = Math.cos(rel) < -0.2;
    this.paint(p, { ...f, look: f.look * 0.4 + side * 2.1 }, side, back); this.c.t.needsUpdate = true;
  }
  private paint(p: Pose, f: FaceState, side: number, back: boolean) {
    const g = this.c.g, o = this.o, body = o.body ?? "#ff8a3c", pants = o.pants ?? "#2f4a7d", skin = o.skin ?? "#ffd9b0", W = 11;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH);
    g.translate(CW / 2, GY); g.rotate(p.tiltZ + p.tiltX * side); g.scale(1 + p.squash * 0.7, 1 - p.squash);
    g.lineCap = g.lineJoin = "round"; g.strokeStyle = INK;
    const limb = (x0: number, y0: number, x1: number, y1: number, bx: number, by: number, col: string, w: number) => { for (const [s, lw] of [[INK, w + W * 1.7], [col, w]] as const) { g.strokeStyle = s; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(bx, by, x1, y1); g.stroke(); } };
    const blob = (path: () => void, col: string, w = W) => { g.beginPath(); path(); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
    const hip = -118, sh = -238, sw = 62;
    // legs
    for (const s of [-1, 1]) {
      const a = Math.sin(p.legs + (s > 0 ? Math.PI : 0)) * p.stride, lift = Math.max(0, Math.cos(p.legs + (s > 0 ? Math.PI : 0))) * p.stride * 26, dir = Math.abs(side) > 0.3 ? Math.sign(side) : 1;
      const fx = s * 27 + a * 62 * (Math.abs(side) > 0.3 ? 1 : 0.25) * dir;
      limb(s * 25, hip, fx, -16 - lift, s * 31 + a * 20 * dir, -66, pants, 25);
      blob(() => g.ellipse(fx + 7 * (side || s * 0.6), -12 - lift, 27, 14, 0, 0, 7), dark(o.accent ?? "#f4f1ea", 0.98), 8);
    }
    // arms: 0 hangs down, about 1.5 points sideways, about 2.6 is up
    const arm = (s: number, a: number) => {
      const L = 104, an = s * (0.24 + a), hx = s * sw + Math.sin(an) * L, hy = sh + 26 + Math.cos(an) * L;
      const bend = p.elbow > 0.8 && s > 0; const ex = bend ? s * 24 : hx, ey = bend ? sh - 6 : hy;
      limb(s * (sw - 8), sh + 24, ex, ey, bend ? s * (sw + 74) : (s * sw + ex) / 2 + s * 16, bend ? sh + 62 : (sh + 24 + ey) / 2 + 10, body, 25);
      blob(() => g.arc(ex, ey, 18, 0, 7), skin, 8);
    };
    const far = side >= 0 ? -1 : 1; arm(far, far < 0 ? p.armL : p.armR);
    // body: a soft bell with a shaded side and a pocket stripe
    blob(() => { g.moveTo(-sw + 6, sh); g.quadraticCurveTo(-sw - 14, hip - 30, -sw - 4, hip + 12); g.quadraticCurveTo(0, hip + 30, sw + 4, hip + 12); g.quadraticCurveTo(sw + 14, hip - 30, sw - 6, sh); }, body);
    g.save(); g.clip(); g.fillStyle = "rgba(40,10,60,.17)"; g.beginPath(); g.ellipse(-sw * 1.05, hip - 46, 38, 130, 0, 0, 7); g.fill(); g.fillStyle = o.accent ?? "#fff3d6"; g.fillRect(-90, hip - 30, 180, 15); g.restore();
    arm(-far, -far < 0 ? p.armL : p.armR);
    // head
    g.translate(0, sh - 88 - p.headY * PX * 0.9); g.rotate(p.headTilt);
    const hs = 1.0, hw = o.head === "square" ? 98 : o.head === "pear" ? 96 : 104, hh = o.head === "pear" ? 104 : 94;
    const head = () => { if (o.head === "square") g.roundRect(-hw, -hh, hw * 2, hh * 2, 46); else if (o.head === "pear") { g.moveTo(0, -hh); g.bezierCurveTo(hw * 0.85, -hh, hw * 0.72, -10, hw, 34); g.bezierCurveTo(hw * 1.1, hh * 1.05, -hw * 1.1, hh * 1.05, -hw, 34); g.bezierCurveTo(-hw * 0.72, -10, -hw * 0.85, -hh, 0, -hh); } else g.ellipse(0, 0, hw, hh, 0, 0, 7); };
    const hair = o.hair ?? "#35221f", hat = o.hat ?? "tuft", acc = o.accent ?? "#e9483b";
    if (hat === "bun") blob(() => g.arc(-side * 30, -hh - 22, 38, 0, 7), hair);
    if (hat === "antenna") { limb(0, -hh, 14, -hh - 52, -8, -hh - 30, INK, 2); blob(() => g.arc(14, -hh - 58, 15, 0, 7), acc, 8); }
    for (const s of [-1, 1]) if (hat !== "helmet") blob(() => g.ellipse(s * (hw + 1) - side * 16, 10, 17, 21, 0, 0, 7), skin, 9);
    blob(head, back ? hair : skin, 13);
    g.save(); g.beginPath(); head(); g.clip();
    g.fillStyle = "rgba(70,20,90,.13)"; g.beginPath(); g.ellipse(-hw * 1.0, 24, hw * 0.52, hh * 1.25, 0.1, 0, 7); g.fill();
    if (!back && ["tuft", "bun", "band"].includes(hat)) { g.fillStyle = hair; g.beginPath(); g.moveTo(-hw - 9, -14); g.quadraticCurveTo(-hw * 0.5 + side * 20, -34, side * 34, -hh * 0.62); g.quadraticCurveTo(hw * 0.6 + side * 16, -40, hw + 9, -14); g.lineTo(hw + 9, -hh - 20); g.lineTo(-hw - 9, -hh - 20); g.closePath(); g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); }
    if (hat === "band") { g.fillStyle = acc; g.fillRect(-hw - 9, -hh * 0.66, hw * 2 + 18, 22); g.lineWidth = 7; g.strokeRect(-hw - 9, -hh * 0.66, hw * 2 + 18, 22); }
    g.restore();
    g.beginPath(); head(); g.lineWidth = 13; g.strokeStyle = INK; g.stroke();
    if (hat === "tuft") blob(() => { g.moveTo(-24, -hh + 5); g.quadraticCurveTo(-30, -hh - 32, 6, -hh - 40); g.quadraticCurveTo(-2, -hh - 20, 16, -hh - 26); g.quadraticCurveTo(12, -hh - 6, 28, -hh + 6); }, hair, 9);
    if (!back) { g.save(); g.translate(side * 24, 10); g.scale(1.62 * hs * (1 - 0.18 * Math.abs(side)), 1.62 * hs); drawFace(g, f); g.restore(); }
    if (hat === "cap") { blob(() => { g.moveTo(-hw + 2, -30); g.bezierCurveTo(-hw + 6, -hh - 46, hw - 6, -hh - 46, hw - 2, -30); g.quadraticCurveTo(0, -54, -hw + 2, -30); }, acc); if (!back) blob(() => { const d = side >= 0 ? 1 : -1; g.moveTo(-34 * d + side * 30, -49); g.quadraticCurveTo(60 * d + side * 40, -64, 92 * d + side * 46, -30); g.quadraticCurveTo(40 * d + side * 30, -36, -34 * d + side * 30, -38); }, dark(acc, 0.86), 10); }
    if (hat === "helmet") { blob(() => { g.moveTo(-hw - 12, 22); g.bezierCurveTo(-hw - 22, -hh - 62, hw + 22, -hh - 62, hw + 12, 22); g.lineTo(hw - 8, 22); g.quadraticCurveTo(hw - 4, -38, 0, -42); g.quadraticCurveTo(-hw + 4, -38, -hw + 8, 22); }, acc); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(38, -hh - 6, 24, 10, 0.5, 0, 7); g.fill(); }
    if (hat === "crown") blob(() => { g.moveTo(-54, -hh + 16); g.lineTo(-62, -hh - 48); g.lineTo(-28, -hh - 18); g.lineTo(0, -hh - 62); g.lineTo(28, -hh - 18); g.lineTo(62, -hh - 48); g.lineTo(54, -hh + 16); }, "#ffcb3d", 10);
    if (hat === "farmer") blob(() => { g.moveTo(-164, -30); g.quadraticCurveTo(-40, -hh - 34, 0, -hh - 66); g.quadraticCurveTo(40, -hh - 34, 164, -30); g.quadraticCurveTo(0, -62, -164, -30); }, "#e8c67a");
  }
}

// ---------------------------------------------------------------- block
const box = (w: number, h: number, d: number, r: number, col: string) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), toon(col)); m.castShadow = m.receiveShadow = true; return m; };
export class BlockChar implements Char {
  root = new THREE.Group(); height: number;
  private hips = new THREE.Group(); private head = new THREE.Group(); private legs: THREE.Group[] = []; private arms: THREE.Group[] = []; private fore: THREE.Group[] = []; private c = canvas(512, 512);
  constructor(o: Cast) {
    const s = o.size ?? 1; this.height = 1.74 * s; this.root.userData.base = s;
    const body = o.body ?? "#2f8fe0", pants = o.pants ?? "#33415e", skin = o.skin ?? "#f2b888", acc = o.accent ?? "#ffcb3d", hair = o.hair ?? "#3a2620", hat = o.hat ?? "cap";
    this.root.add(this.hips);
    const torso = box(0.56, 0.52, 0.36, 0.11, body); torso.position.y = 0.66; const belt = box(0.575, 0.1, 0.375, 0.05, acc); belt.position.y = 0.47; this.hips.add(torso, belt);
    for (const x of [-0.145, 0.145]) { const l = new THREE.Group(); l.position.set(x, 0.42, 0); const leg = box(0.23, 0.4, 0.26, 0.07, pants); leg.position.y = -0.17; const shoe = box(0.25, 0.14, 0.36, 0.06, dark(acc, 0.95)); shoe.position.set(0, -0.35, 0.04); l.add(leg, shoe); this.legs.push(l); this.root.add(l); }
    for (const x of [-1, 1]) { const a = new THREE.Group(); a.position.set(x * 0.35, 0.85, 0); const up = box(0.18, 0.28, 0.2, 0.07, body); up.position.y = -0.1; const f = new THREE.Group(); f.position.y = -0.21; const lo = box(0.165, 0.22, 0.18, 0.07, skin); lo.position.y = -0.09; const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), toon(skin)); hand.position.y = -0.23; hand.castShadow = true; f.add(lo, hand); a.add(up, f); this.arms.push(a); this.fore.push(f); this.hips.add(a); }
    this.head.position.y = 0.93; this.hips.add(this.head);
    const sq = o.head === "square", H = box(0.82, 0.72, 0.7, sq ? 0.12 : 0.24, skin); H.position.y = 0.38; this.head.add(H);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: this.c.t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.set(0, 0.36, 0.353); face.layers.set(NOINK); this.head.add(face);
    for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), toon(skin)); e.scale.set(0.5, 1, 0.8); e.position.set(x * 0.42, 0.33, 0); this.head.add(e); }
    const add = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = true; this.head.add(m); return m; };
    if (hat === "cap") { add(box(0.86, 0.26, 0.76, 0.12, acc), 0, 0.71, -0.02); add(box(0.6, 0.07, 0.34, 0.03, dark(acc, 0.85)), 0, 0.62, 0.45); add(box(0.86, 0.3, 0.2, 0.08, hair), 0, 0.45, -0.29); }
    else if (hat === "helmet") { add(box(0.96, 0.5, 0.88, 0.22, acc), 0, 0.66, -0.06); add(box(0.96, 0.42, 0.4, 0.12, acc), 0, 0.38, -0.28); }
    else if (hat === "crown") { add(box(0.62, 0.13, 0.55, 0.03, "#ffcb3d"), 0, 0.79, 0); for (const x of [-0.24, 0, 0.24]) add(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), toon("#ffcb3d")), x, 0.94, 0.2); }
    else if (hat === "farmer") add(new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.42, 28), toon("#e8c67a")), 0, 0.88, 0);
    else if (hat === "antenna") { add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26), toon(INK)), 0, 0.86, 0); add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), toon(acc)), 0, 1.02, 0); }
    else if (hat !== "none") { add(box(0.88, 0.3, 0.78, 0.14, hair), 0, 0.69, -0.03); add(box(0.88, 0.42, 0.26, 0.1, hair), 0, 0.46, -0.27); if (hat === "bun") add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), toon(hair)), 0, 0.96, -0.12); if (hat === "band") add(box(0.9, 0.1, 0.8, 0.05, acc), 0, 0.6, 0); if (hat === "tuft") { const t = add(box(0.16, 0.22, 0.16, 0.06, hair), 0.06, 0.9, 0); t.rotation.z = -0.4; } }
  }
  update(p0: Pose, f: FaceState) {
    const p = simple(p0); this.hips.position.y = -p.sit * 0.22; this.legs.forEach((l) => (l.position.y = 0.42 - p.sit * 0.22));
    this.root.rotation.set(p.tiltX - p.lie * 1.45, (p.rot * Math.PI) / 180, p.tiltZ, "YXZ");
    this.root.scale.multiply(new THREE.Vector3(1 + p.squash * 0.6, 1 - p.squash, 1 + p.squash * 0.6));
    this.legs[0].rotation.x = Math.sin(p.legs) * p.stride * 0.95 - p.sit * 1.45; this.legs[1].rotation.x = -Math.sin(p.legs) * p.stride * 0.95 - p.sit * 1.45;
    // small swings go front to back, big raises go out to the side
    [p.armL, p.armR].forEach((a, i) => { const s = i ? 1 : -1, big = Math.max(0, a - 0.9); this.arms[i].rotation.set(big ? -0.25 : -a * 0.9, 0, s * (0.1 + (big ? a : 0))); this.fore[i].rotation.set(i ? -p.elbow * 1.2 : 0, 0, 0); });
    if (p.elbow > 0.8) { this.arms[1].rotation.set(-1.15, 0, -0.35); this.fore[1].rotation.set(-1.75, 0, 0); }
    this.head.rotation.set(p.headY * -2.5, 0, p.headTilt); this.head.position.y = 0.93 + p.headY * 0.4;
    const g = this.c.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 512); g.translate(256, 250); g.scale(4.1, 4.1); drawFace(g, f); this.c.t.needsUpdate = true;
  }
}
export const makeChar = (c: Cast): Char => { const k = c.style ?? (c.species ? "soft" : look().cast); return k === "person" ? new Person(c) : k === "block" ? new BlockChar(c) : k === "flat" ? new FlatChar(c) : new SoftChar(c); };
