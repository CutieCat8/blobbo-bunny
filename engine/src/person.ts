// A grown-up body: about five and a half heads tall, with knees and elbows that bend, so it can walk past the camera in any look.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { NOINK } from "./vendor/ink";
import { drawFace, FaceState } from "./face";
import { look } from "./looks";
import { clamp, lerp, Pose } from "./motion";
import { at, canvas, Hand, lathe, M } from "./soft";
import type { Cast } from "./types";

const HIP = 0.94, THIGH = 0.43, SHIN = 0.42, SOLE = 0.09, UP = 0.27, FORE = 0.31, DOWN = new THREE.Vector3(0, -1, 0), PI = Math.PI;
const scaled = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.scale.set(x, y, z); return o; };
const shade = (c: string, k: number) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
/** one smooth skull with a narrower jaw; the mouth is painted on a slightly larger piece of the same shape */
const skull = (r: number, ...a: number[]) => { const g = new THREE.SphereGeometry(r, 48, 36, ...a), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.135, k = Math.max(0, -y); p.setXYZ(i, p.getX(i) * (0.92 - 0.2 * k * k), p.getY(i) * 1.17, p.getZ(i) * (1 - 0.1 * k * k) + 0.016 * k); } g.computeVertexNormals(); return g; };
export const OUTFITS = ["office", "tshirt", "dress", "coat"];
export class Person {
  root = new THREE.Group(); height: number; hands: Hand[] = [];
  private hips = new THREE.Group(); private head = new THREE.Group(); private thighs: THREE.Group[] = []; private shins: THREE.Group[] = []; private feet: THREE.Group[] = []; private arms: THREE.Group[] = []; private fore: THREE.Group[] = []; private skirt?: THREE.Mesh;
  private eyes: { g: THREE.Group; dot: THREE.Object3D; lid: THREE.Mesh; white: THREE.Mesh; shut: THREE.Group; brow: THREE.Mesh; s: number }[] = []; private c = canvas(512, 384); private dress: boolean;
  constructor(o: Cast) {
    const s = o.size ?? 1, bricks = look().surface === "brick"; this.height = 1.89 * s; this.root.userData.base = s; const wear = o.outfit ?? "office", dress = (this.dress = wear === "dress"), coat = wear === "coat";
    const top = o.body ?? (coat ? "#2c2a33" : dress ? "#c8323c" : "#f6f4ef"), pants = o.pants ?? (coat ? "#26242c" : "#2c3a55"), skin = o.skin ?? "#eeb48e", acc = o.accent ?? "#b3242e", hair = o.hair ?? "#3f2a22", dk = "#241a1c", shoe = dress ? acc : "#25222a", hat = o.hat ?? "tuft";
    const ball = (r: number) => new THREE.SphereGeometry(r, 26, 20);
    /** a limb that narrows towards the end; toy bricks get square ones */
    const limb = (r0: number, r1: number, len: number, c: string) => { const m = bricks ? M(new RoundedBoxGeometry(r0 * 2.05, len + r1 * 1.2, r0 * 2.05, 2, 0.02), c, 0.5) : M(lathe([[0, r0 * 0.95], [r0 * 0.72, r0 * 0.66], [r0, 0], [lerp(r0, r1, 0.5) * 1.02, -len * 0.5], [r1, -len], [r1 * 0.7, -len - r1 * 0.66], [0, -len - r1 * 0.95]].reverse()), c); if (bricks) m.position.y = -len / 2; return m; };
    this.root.add(this.hips);
    for (const x of [-1, 1]) {
      const l = at(new THREE.Group(), x * (bricks ? 0.105 : 0.088), HIP, 0), k = at(new THREE.Group(), 0, -THIGH, 0), f = at(new THREE.Group(), 0, -SHIN, 0); l.add(limb(0.092, 0.07, THIGH, dress ? skin : pants), k); k.add(limb(0.071, 0.052, SHIN - 0.02, dress ? skin : pants), f);
      if (bricks) f.add(at(M(new RoundedBoxGeometry(0.19, 0.1, 0.3, 2, 0.02), shoe, 0.5), 0, -0.04, 0.05)); else { const b = scaled(at(M(ball(0.066), shoe, 0.6), 0, -0.022, 0.062), 0.92, 0.72, 2), h = scaled(at(M(ball(0.06), shoe, 0.6), 0, -0.005, -0.012), 0.95, 1.05, 1.1), q = scaled(at(M(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 26), shade(shoe, 0.6)), 0, -0.077, 0.05), 0.94, 1, 1.95); f.add(b, h, q); if (dress) h.add(at(M(new THREE.CylinderGeometry(0.02, 0.014, 0.07, 10), shoe), 0, -0.05, -0.03)); }
      this.thighs.push(l); this.shins.push(k); this.feet.push(f); this.hips.add(l);
    }
    if (bricks) { this.hips.add(at(M(new RoundedBoxGeometry(0.4, 0.14, 0.24, 2, 0.02), pants, 0.5), 0, HIP + 0.02, 0)); const g = new THREE.CylinderGeometry(0.205, 0.262, 0.46, 4, 1); g.rotateY(PI / 4); const b = M(g, top, 0.5); b.scale.z = 0.66; this.hips.add(at(b, 0, 1.235, 0)); }
    else {
      this.hips.add(scaled(at(M(ball(0.155), dress ? top : pants), 0, HIP + 0.015, 0), 1.02, 0.72, 0.8));
      const b = M(lathe([[0, 0.955], [0.148, 0.96], [0.152, 1.02], [dress ? 0.118 : 0.15, 1.12], [0.176, 1.27], [0.182, 1.36], [0.13, 1.44], [0.062, 1.485], [0, 1.49]]), top); b.scale.z = 0.74; this.hips.add(b);
      if (!dress && !coat) { const belt = M(new THREE.TorusGeometry(0.15, 0.017, 10, 40), "#1f1a1d", 0.5); belt.rotation.x = PI / 2; belt.scale.y = 0.76; this.hips.add(at(belt, 0, 0.985, 0), at(M(new RoundedBoxGeometry(0.05, 0.036, 0.016, 2, 0.006), "#d9b45a", 0.8), 0, 0.985, 0.124)); }
      if (dress) { const k = M(lathe([[0.02, 1.13], [0.118, 1.12], [0.15, 1.0], [0.19, 0.8], [0.235, 0.55], [0.24, 0.54], [0.2, 0.56], [0.02, 0.62]].reverse()), top); k.scale.z = 0.86; this.skirt = k; this.hips.add(k); }
      if (coat) { const k = M(lathe([[0.03, 1.1], [0.158, 1.08], [0.178, 0.9], [0.205, 0.62], [0.225, 0.42], [0.215, 0.41], [0.03, 0.6]].reverse()), top); k.scale.z = 0.84; this.skirt = k; this.hips.add(k); for (let i = 0; i < 4; i++) this.hips.add(at(M(ball(0.012), shade(top, 1.9)), 0.03, 1.36 - i * 0.1, 0.13 + (i === 3 ? -0.012 : 0))); }
    }
    const front = bricks ? 0.128 : 0.133; if (wear === "office") { const kn = at(M(new RoundedBoxGeometry(0.042, 0.04, 0.03, 2, 0.01), acc), 0, 1.425, front - 0.035), sh = new THREE.Shape(); sh.moveTo(-0.014, 0.18); sh.lineTo(0.014, 0.18); sh.lineTo(0.032, -0.15); sh.lineTo(0, -0.195); sh.lineTo(-0.032, -0.15); const t = M(new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), acc); t.rotation.x = -0.07; this.hips.add(kn, at(t, 0, 1.235, front + 0.008)); for (const x of [-1, 1]) { const c = M(new RoundedBoxGeometry(0.06, 0.05, 0.02, 2, 0.008), top); c.rotation.set(-0.5, x * 0.55, x * -0.5); this.hips.add(at(c, x * 0.042, 1.462, front - 0.055)); } }
    if (coat) this.hips.add(at(M(new THREE.CylinderGeometry(0.066, 0.078, 0.09, 28), shade(top, 0.8)), 0, 1.485, 0));
    this.hips.add(at(M(new THREE.CylinderGeometry(0.05, 0.058, 0.12, 24), skin), 0, 1.51, -0.006));
    const bare = wear === "tshirt" || dress, cuff = coat ? shade(top, 1.35) : top;
    for (const x of [-1, 1]) {
      const a = at(new THREE.Group(), x * (bricks ? 0.235 : 0.17), bricks ? 1.4 : 1.378, 0), f = at(new THREE.Group(), 0, -UP, 0); a.add(limb(bare && !dress ? 0.062 : 0.058, 0.046, UP, dress ? skin : top), f); if (wear === "tshirt" && !bricks) { a.add(at(M(new THREE.CylinderGeometry(0.066, 0.072, 0.15, 24), top), 0, -0.08, 0)); }
      f.add(limb(0.047, 0.036, FORE - 0.09, bare ? skin : top)); if (!bare) f.add(at(M(new THREE.CylinderGeometry(0.042, 0.043, 0.045, 24), cuff), 0, -FORE + 0.095, 0)); const hd = new Hand(skin, x), w = at(new THREE.Group(), 0, -FORE + 0.035, 0); w.scale.setScalar(0.64); w.add(hd.root); f.add(w); this.hands.push(hd); this.arms.push(a); this.fore.push(f); this.hips.add(a);
    }
    this.head.position.y = 1.525; this.head.scale.setScalar(1.1); this.hips.add(this.head); const H = at(new THREE.Group(), 0, 0.155, 0.012); this.head.add(H); const blush = "#" + new THREE.Color(skin).lerp(new THREE.Color("#e8604c"), 0.16).getHexString();
    if (bricks) H.add(M(new RoundedBoxGeometry(0.25, 0.27, 0.25, 4, 0.055), skin, 0.5)); else H.add(M(look().surface === "facet" ? new THREE.IcosahedronGeometry(0.14, 1).scale(0.9, 1.12, 1) : skull(0.135), skin));
    const Z = bricks ? 0.127 : 0.129; H.add(scaled(at(M(ball(0.0225), blush), 0, -0.024, Z + 0.01), 0.82, 1.25, 1.3)); if (!bricks) for (const x of [-1, 1]) H.add(scaled(at(M(ball(0.031), blush), x * 0.121, -0.012, -0.006), 0.45, 1.15, 0.8));
    for (const x of [-1, 1]) {
      const g = at(new THREE.Group(), x * (bricks ? 0.056 : 0.058), 0.026, bricks ? 0.121 : 0.109); g.rotation.y = bricks ? 0 : x * 0.62; const white = scaled(M(ball(0.03), "#ffffff", 0.7), 1, 1.12, 0.5), dot = new THREE.Group(); dot.add(scaled(at(M(ball(0.0175), dk, 1), 0, 0, 0.0105), 1, 1.12, 0.5), at(new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 8), new THREE.MeshBasicMaterial({ color: "#fff" })), 0.005, 0.007, 0.0195));
      const lid = M(new THREE.SphereGeometry(0.0325, 24, 14, 0, PI * 2, 0, PI / 2), skin); lid.scale.set(1.02, 1.12, 0.58); const brow = M(new THREE.CapsuleGeometry(0.0095, 0.04, 6, 10), hair); brow.position.set(0, 0.054, 0.012); const shut = new THREE.Group(), line = M(new THREE.TorusGeometry(0.024, 0.0042, 8, 20, PI), dk); line.rotation.z = PI; line.position.set(0, 0.004, 0.0165); shut.add(scaled(M(ball(0.0305), skin), 1.02, 1.12, 0.5), line); g.add(white, dot, lid, brow, shut); H.add(g); this.eyes.push({ g, dot, lid, white, shut, brow, s: x });
      if (o.glasses) { const gl = at(M(new THREE.TorusGeometry(0.039, 0.0055, 10, 30), dk, 0.7), x * 0.052, 0.024, Z + 0.012); gl.rotation.y = x * 0.18; const arm = at(M(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 6), dk), x * 0.112, 0.028, 0.06); arm.rotation.x = PI / 2; H.add(gl, arm); }
      if (o.mustache) { const mu = scaled(at(M(ball(0.024), hair), x * 0.02, -0.06, Z + 0.002), 1.35, 0.5, 0.6); mu.rotation.z = x * -0.25; H.add(mu); }
    }
    const patch = new THREE.Mesh(bricks ? new THREE.PlaneGeometry(0.17, 0.13) : skull(0.1375, PI / 2 - 0.62, 1.24, PI / 2 + 0.16, 0.86), new THREE.MeshBasicMaterial({ map: this.c.t, transparent: true, depthWrite: false })); if (bricks) patch.position.set(0, -0.08, Z); patch.layers.set(NOINK); H.add(patch);
    // hair: a cap that leaves the face free, then a style on top
    const lump = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rz = 0, c = hair) => { const m = scaled(at(M(ball(r), c), x, y, z), sx, sy, sz); m.rotation.z = rz; H.add(m); return m; };
    const cap = (k: number, th: number, tilt: number, c = hair) => { const m = M(bricks ? new RoundedBoxGeometry(0.29 * k, 0.12, 0.29 * k, 3, 0.04) : new THREE.SphereGeometry(0.135 * k, 36, 24, 0, PI * 2, 0, th), c); if (bricks) m.position.set(0, 0.12, -0.012); else { m.scale.set(0.95, 1.2, 1.04); m.rotation.x = tilt; m.material = (m.material as THREE.Material).clone(); (m.material as THREE.Material).side = THREE.DoubleSide; } H.add(m); return m; };
    if (hat !== "none") { cap(1.07, 1.62, hat === "tuft" ? -0.7 : -0.42); if (bricks) { const b = M(new RoundedBoxGeometry(0.29, 0.2, 0.08, 3, 0.03), hair); H.add(at(b, 0, 0.03, -0.12)); } }
    if (["tuft", "bun", "bob", "long"].includes(hat)) { if (hat === "tuft") { lump(0.07, -0.028, 0.128, 0.058, 1.28, 0.62, 0.98, 0.16); lump(0.066, 0.036, 0.137, 0.05, 1.2, 0.66, 1.02, -0.2); lump(0.05, -0.078, 0.11, 0.034, 0.8, 0.8, 1.2, 0.5); lump(0.05, 0.086, 0.112, 0.03, 0.72, 0.8, 1.2, -0.5); for (const x of [-1, 1]) lump(0.02, x * 0.12, 0.025, 0.03, 0.4, 1.6, 0.8); } else { lump(0.085, -0.045, 0.093, 0.068, 0.98, 0.56, 0.86, 0.22); lump(0.085, 0.045, 0.093, 0.068, 0.98, 0.56, 0.86, -0.22); for (const x of [-1, 1]) lump(0.05, x * 0.108, 0.06, 0.035, 0.55, 1.15, 1.1, x * 0.1); } }
    if (hat === "bob" || hat === "long") { const n = hat === "bob" ? 1 : 1.9; for (const x of [-1, 1]) lump(0.07, x * 0.115, -0.03 - (n - 1) * 0.09, -0.015, 0.55, 1.65 * n, 1.25, x * 0.05); lump(0.12, 0, -0.03 - (n - 1) * 0.12, -0.075, 1.12, 1.18 * n, 0.62); }
    if (hat === "bun") lump(0.065, 0, 0.14, -0.13, 1, 1, 1);
    if (hat === "cap") { cap(1.16, 1.45, -0.14, acc); const b = lump(0.09, 0, 0.066, 0.14, 1.15, 0.12, 1.05, 0, acc); b.rotation.x = 0.14; }
    if (hat === "helmet") cap(1.24, 1.7, -0.3, acc); if (hat === "band") { const t = M(new THREE.TorusGeometry(0.139, 0.016, 10, 44), acc); t.rotation.x = PI / 2 - 0.2; t.scale.set(0.94, 1.02, 1); H.add(at(t, 0, 0.085, 0)); }
    if (hat === "crown") { H.add(at(M(new THREE.CylinderGeometry(0.1, 0.09, 0.05, 30), "#ffcf4d", 0.8), 0, 0.165, 0)); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; lump(0.018, Math.sin(a) * 0.094, 0.21, Math.cos(a) * 0.094, 0.9, 1.6, 0.9, 0, "#ffcf4d"); } }
    if (hat === "farmer") H.add(at(M(lathe([[0, 0.14], [0.03, 0.13], [0.13, 0.05], [0.27, -0.02], [0.28, -0.03], [0.26, -0.034], [0.11, 0.015], [0, 0.04]]), "#e8c67e"), 0, 0.1, 0));
  }
  grip(both: boolean) { const v = new THREE.Vector3(); this.root.updateMatrixWorld(true); this.hands[1].root.getWorldPosition(v); if (both) { const w = new THREE.Vector3(); this.hands[0].root.getWorldPosition(w); v.lerp(w, 0.5); } return v; }
  /** two-bone arm: put the hand on a point (in body space), elbow hanging down and out */
  private put(i: number, to: THREE.Vector3, k: number) {
    if (k <= 0) return; const a = this.arms[i], f = this.fore[i], s = i ? 1 : -1, d = to.clone().sub(a.position), L = clamp(d.length(), 0.12, UP + FORE - 0.004), dir = d.normalize(), ca = clamp((UP * UP + L * L - FORE * FORE) / (2 * UP * L), -1, 1), pole = new THREE.Vector3(s * 0.55, -1, -0.25); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = dir.clone().multiplyScalar(ca * UP).addScaledVector(pole, Math.sqrt(1 - ca * ca) * UP), q = new THREE.Quaternion().setFromUnitVectors(DOWN, elbow.clone().normalize()), r = dir.clone().multiplyScalar(L).sub(elbow).normalize().applyQuaternion(q.clone().invert()); a.quaternion.slerp(q, k); f.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(DOWN, r), k);
  }
  update(p: Pose, f: FaceState) {
    this.root.rotation.set(p.tiltX * (p.stride ? 0.6 : 1), (p.rot * PI) / 180, p.tiltZ, "YXZ"); this.root.scale.multiply(new THREE.Vector3(1 + p.squash * 0.5, 1 - p.squash * 0.8, 1 + p.squash * 0.5));
    // legs: the swinging leg folds at the knee, the other one carries the body, and the hips sink until a foot touches the floor
    const ph = p.legs * 0.86, amp = p.stride * (this.dress ? 0.5 : 0.68), run = clamp((p.stride - 0.62) / 0.35), low = clamp(p.crouch * 0.34, 0, 0.5); let deep = 0; const base = this.root.userData.base ?? 1;
    const sitY = 0.12 + Math.max(0, this.root.position.y / base) * p.sit;                   // seat height: the shins reach down to the floor from there
    this.thighs.forEach((l, i) => {
      const q = ph + i * PI, th = amp * (Math.sin(q) + 0.12), swing = Math.max(0, Math.cos(q)) ** 1.3, kn = p.stride * ((0.95 + run * 0.9) * swing + 0.12) + run * 0.25, cr = Math.acos(1 - low); let a = th + cr, b = kn + cr * 2, ft = clamp(b - a, -0.35, 0.75) * 0.75 - Math.max(0, -Math.sin(q)) * p.stride * 0.35 * (swing > 0.2 ? -1 : 0.4);
      if (p.sit > 0) { const h = clamp((sitY - 0.02) / SHIN, 0, 1), shin = Math.acos(h); a = lerp(a, PI / 2 - 0.04, p.sit); b = lerp(b, PI / 2 - shin, p.sit); ft = lerp(ft, -shin * 0.2, p.sit); }
      if (p.lie) { a *= 1 - p.lie; b = lerp(b, 0.08, p.lie); ft = lerp(ft, 0.5, p.lie); }
      l.rotation.set(-a, 0, p.sit * (i ? 0.1 : -0.1)); this.shins[i].rotation.x = b; this.feet[i].rotation.x = a - b + ft * (p.stride ? 0.5 : 0); deep = Math.max(deep, THIGH * Math.cos(a) + SHIN * Math.cos(a - b)); });
    const bob = p.stride && p.stride <= 0.62 ? (p.stride / 0.6) * 0.05 * Math.abs(Math.sin(p.legs)) / base : 0, drop = lerp(HIP - SOLE - deep, HIP - 0.12, p.sit) * (1 - p.lie); this.hips.position.y = -drop - bob; this.hips.rotation.x = p.crouch * 0.12; this.hips.rotation.y = p.stride * 0.1 * Math.sin(ph); if (this.skirt) { this.skirt.rotation.x = -p.sit * 0.9; this.skirt.scale.z = 0.86 + p.stride * 0.42; }
    // arms
    const sw = p.stride ? (p.stride / 0.6) * 0.8 * Math.sin(p.legs) : 0;
    [p.armL - sw, p.armR + sw].forEach((a, i) => { const s = i ? 1 : -1, big = Math.max(0, a - 0.7), out = (this.skirt ? 0.31 : 0.09) + (big ? a * 0.98 : Math.max(0, a) * 0.42); this.arms[i].rotation.set((big ? -0.15 : -Math.max(0, a) * 0.5) - (i ? -1 : 1) * -amp * 0.75 * Math.sin(ph), 0, s * out); this.fore[i].rotation.set(big ? -0.15 : -0.16 - Math.max(0, a) * 1.15 - p.stride * (0.25 + run), 0, s * (big ? 0.1 : -0.06)); });
    [[p.fwdL, p.bendL], [p.fwdR, p.bendR]].forEach(([w, b], i) => { if (Math.abs(w) < 0.02 && Math.abs(b) < 0.02) return; const s = i ? 1 : -1, k = Math.min(1, Math.abs(w) / 0.6), A = this.arms[i].rotation, F = this.fore[i].rotation; A.x = A.x * (1 - k) - w; A.z *= 1 - k * 0.6; F.x = F.x * (1 - k) - b * 0.8; F.z += -s * b * (k > 0.3 ? 0.4 : -0.6); });
    if (p.handR === "hold" && p.fwdR >= 0.9) { const both = p.fwdL >= 1.1; this.arms.forEach((a, i) => { if (!i && !both) return; const s = i ? 1 : -1; a.rotation.set(-0.12, 0, s * 0.12); this.fore[i].rotation.set(-1.42, 0, -s * (both ? 0.42 : 0.12)); }); if (both) p.handL = "hold"; }
    if (p.elbow > 0.8 && !p.reach) this.put(1, new THREE.Vector3(0.13, 1.66, 0.05), 1);
    if (p.up) for (const i of p.up.l ? [0, 1] : [1]) this.put(i, new THREE.Vector3((i ? 1 : -1) * 0.34, 1.4 + (p.up.y - 0.7) * 0.75, 0.1), p.up.k);
    let far = -1; if (p.reach) { const T: Record<string, number[]> = { face: [0.03, 1.66, 0.2], brow: [0.1, 1.75, 0.13], ear: [0.16, 1.68, 0.03], top: [0.07, 1.9, 0.05], chin: [0.04, 1.55, 0.17], mouth: [0.03, 1.6, 0.18] }, r = p.reach, v = r.v ? new THREE.Vector3(...r.v) : new THREE.Vector3(...((T[r.to] ?? T.chin) as [number, number, number])); let i = 1; if (r.v) { this.root.updateMatrixWorld(true); this.hips.worldToLocal(v); i = v.x < -0.03 ? 0 : 1; far = i; } this.put(i, v, r.k); }
    this.hands[0].pose(far === 0 ? "point" : p.handL); this.hands[1].pose(far === 0 ? "relax" : p.handR);
    if (p.lie) { this.root.rotation.x -= p.lie * 1.5; this.root.position.y += p.lie * 0.13 * base; }
    this.head.rotation.set(p.headY * -2, f.look * 0.1 + (p.look ?? 0) - this.hips.rotation.y, p.headTilt * 0.7);
    const joy = f.laugh > 0.3, m = joy ? "happy" : f.mood, shut = f.blink > 0.5 || m === "sleepy" || joy;
    for (const e of this.eyes) { const half = m === "smug" ? 0.32 : m === "angry" ? 0.24 : m === "sad" ? 0.28 : m === "shock" ? -0.25 : -0.1; e.lid.rotation.x = lerp(-0.62, 1.42, shut ? 1 : clamp(0.2 + half * 0.8)); e.lid.scale.y = 1.13; e.dot.visible = e.white.visible = e.lid.visible = !shut; e.shut.visible = shut; e.shut.children[1].rotation.z = joy ? 0 : PI; e.shut.children[1].position.y = joy ? -0.012 : 0.006; e.dot.position.set(f.look * 0.007, m === "smug" ? -0.004 : 0, 0); e.dot.scale.setScalar(m === "shock" ? 0.72 : 1); e.dot.position.z = m === "shock" ? 0.005 : 0; const inner = m === "angry" ? -0.42 : m === "worried" || m === "sad" ? 0.38 : 0.06; e.brow.rotation.z = PI / 2 - e.s * inner; e.brow.position.y = m === "shock" ? 0.066 : m === "angry" ? 0.043 : m === "smug" && e.s > 0 ? 0.06 : 0.052; }
    const g = this.c.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 384); g.translate(256, 176); g.scale(6.4, 6.4); g.translate(0, -24); drawFace(g, { ...f, look: 0, ink: "#6b2f38", mouthOnly: true, mustache: false, glasses: false }); this.c.t.needsUpdate = true;
  }
}
