// The soft 3D look: rounded clay shapes, big softbox light, gentle contact shadows, no outlines.
import { NOINK } from "./vendor/ink";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { drawFace, FaceState } from "./face";
import { coarse, milky, paintMat, toon } from "./mat";
import { hash, Pose } from "./motion";
import type { Cast, Scene } from "./types";

const weld = (g: THREE.BufferGeometry) => { const c = g.clone(); c.deleteAttribute("uv"); return mergeVertices(c); };
/** corners get fewer steps the smaller they are */
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, r > 0.12 ? 3 : r > 0.045 ? 2 : 1, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
/** many coloured shapes baked into one mesh: a whole street costs a few draw calls */
export class Clay {
  private g: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) {
    const q = weld(coarse(geo)), sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sc));
    if (sc.x * sc.y * sc.z < 0 && q.index) q.index.array.reverse();
    const c = milky(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); this.g.push(q); return this;
  }
  /** take over everything from another batch, moved into place */
  absorb(o: Clay, m: THREE.Matrix4) { for (const g of o.g) { g.applyMatrix4(m); this.g.push(g); } o.g.length = 0; return this; }
  box(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, r = 0.06, rx = 0, ry = 0, rz = 0) { return this.add(rbox(w, h, d, r), c, x, y, z, rx, ry, rz); }
  ball(r: number, c: string, x = 0, y = 0, z = 0, s: number | [number, number, number] = 1) { return this.add(new THREE.SphereGeometry(r, r < 0.15 ? 10 : r < 0.4 ? 16 : 24, r < 0.15 ? 8 : r < 0.4 ? 12 : 16), c, x, y, z, 0, 0, 0, s); }
  tube(r0: number, r1: number, h: number, c: string, x = 0, y = 0, z = 0, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r0, r1, h, Math.max(r0, r1) > 1 ? 56 : 18), c, x, y, z, rx, 0, rz); }
  mesh(gloss = 0.15) { const m = new THREE.Mesh(mergeGeometries(this.g), paintMat({ vertex: true, gloss })); m.castShadow = m.receiveShadow = true; this.g.length = 0; return m; }
}

// ---------------------------------------------------------------- characters
export const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { g: c.getContext("2d")!, t }; };
export const M = (g: THREE.BufferGeometry, c: string, gloss = 0.22) => { const m = new THREE.Mesh(coarse(g), toon(c, undefined, 0, gloss)); m.castShadow = m.receiveShadow = true; return m; };
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
export const lathe = (pts: number[][]) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1]))).getPoints(40).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 40);
const R = 0.43; // head radius
/** a small cartoon hand: palm, three fingers and a thumb that can curl one by one */
export class Hand {
  root = new THREE.Group(); private f: THREE.Group[] = [];
  constructor(skin: string, private side: number) {
    const palm = M(new THREE.SphereGeometry(0.074, 22, 16), skin); palm.scale.set(1, 1.02, 0.72); this.root.add(palm);
    for (let i = 0; i < 4; i++) { const th = i === 3, g = new THREE.Group(), r = th ? 0.026 : 0.0265, m = M(new THREE.CapsuleGeometry(r, th ? 0.036 : 0.046, 6, 12), skin); m.position.y = -(th ? 0.036 : 0.042); g.add(m); if (th) { g.position.set(-side * 0.055, -0.004, 0.03); } else g.position.set((i - 1) * 0.041 * side, -0.052 + (i === 1 ? -0.006 : 0), 0.004); this.f.push(g); this.root.add(g); }
  }
  pose(k: string) {
    const C: Record<string, number[]> = { relax: [0.55, 0.5, 0.55, 0.4], open: [0, 0, 0, 0], fist: [2.2, 2.2, 2.2, 1.6], point: [0, 2.2, 2.2, 1.6], thumb: [2.2, 2.2, 2.2, -0.35], peace: [0, 0, 2.2, 1.6], three: [0, 0, 0, 1.6], hold: [1.2, 1.2, 1.2, 1] }, c = C[k] ?? C.relax;
    for (let i = 0; i < 3; i++) this.f[i].rotation.set(-c[i], 0, (i - 1) * 0.2 * this.side * (c[i] < 0.2 ? 1 : 0)); if (k === "thumb") this.f[3].rotation.set(-1.57, 0, 0); else this.f[3].rotation.set(-c[3] * 0.7, 0, -this.side * (1.05 - Math.min(1, c[3]) * 0.55)); this.root.rotation.y = k === "thumb" ? 0 : this.side * -1.1;
  }
}
export class SoftChar {
  root = new THREE.Group(); height: number;
  private hips = new THREE.Group(); private head = new THREE.Group(); private legs: THREE.Group[] = []; private arms: THREE.Group[] = []; private fore: THREE.Group[] = []; hands: Hand[] = []; private ears: THREE.Object3D[] = []; private snoutOut = 0; private reachArm = -1;
  private eyes: { dot: THREE.Group; arc: THREE.Mesh; heart: THREE.Mesh; white: THREE.Mesh; brow: THREE.Mesh; s: number }[] = []; private cheeks: THREE.Mesh[] = []; private drop: THREE.Mesh; private c = canvas(512, 384);
  constructor(o: Cast) {
    const s = o.size ?? 1; this.height = 1.66 * s; this.root.userData.base = s;
    const body = o.body ?? "#ff9a5c", pants = o.pants ?? "#5b78c7", skin = o.skin ?? "#ffd3b0", acc = o.accent ?? "#ffd05a", hair = o.hair ?? "#5a3a33", hat = o.hat ?? ((o.species ?? "human") === "human" ? "tuft" : "none"), dk = "#3b2530";
    this.root.add(this.hips);
    for (const x of [-0.125, 0.125]) { const l = new THREE.Group(); l.position.set(x, 0.36, 0); l.add(at(M(new THREE.CapsuleGeometry(0.098, 0.13, 8, 20), pants), 0, -0.12, 0)); const shoe = at(M(new THREE.SphereGeometry(0.13, 24, 18), acc, 0.4), 0, -0.285, 0.045); shoe.scale.set(0.95, 0.62, 1.32); l.add(shoe); this.legs.push(l); this.root.add(l); }
    const top = M(lathe([[0, 0.3], [0.2, 0.3], [0.285, 0.38], [0.275, 0.52], [0.215, 0.68], [0.15, 0.79], [0, 0.83]]), body); top.scale.z = 0.88; const hem = M(new THREE.TorusGeometry(0.262, 0.038, 14, 44), acc); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.9; this.hips.add(top, at(hem, 0, 0.4, 0));
    for (const x of [-1, 1]) { const a = at(new THREE.Group(), x * 0.2, 0.7, 0); a.add(at(M(new THREE.CapsuleGeometry(0.076, 0.13, 8, 18), body), 0, -0.08, 0)); const f = at(new THREE.Group(), 0, -0.17, 0); f.add(at(M(new THREE.CapsuleGeometry(0.066, 0.09, 8, 18), body), 0, -0.05, 0)); const hd = new Hand(skin, x); hd.root.position.set(0, -0.165, 0.005); hd.root.rotation.y = x * -1.1; f.add(hd.root); this.hands.push(hd); a.add(f); this.arms.push(a); this.fore.push(f); this.hips.add(a); }
    this.head.position.y = 0.8; this.hips.add(this.head); const H = at(new THREE.Group(), 0, 0.37, 0); this.head.add(H);
    const sk = o.head === "square" ? M(new RoundedBoxGeometry(0.86, 0.78, 0.78, 8, 0.3), skin) : M(o.head === "pear" ? lathe([[0, -0.4], [0.3, -0.37], [0.46, -0.16], [0.42, 0.1], [0.27, 0.34], [0, 0.44]]) : new THREE.SphereGeometry(R, 48, 36), skin); if (o.head !== "square") sk.scale.set(1.06, 0.95, 0.98); H.add(sk);
    const Z = (x: number, y: number, k = 1) => (o.head === "square" ? 0.385 : Math.sqrt(Math.max(0.01, 1 - (x / (R * 1.06)) ** 2 - (y / (R * 0.95)) ** 2)) * R * 0.98) * k; // front of the head at x, y
    const kind = o.species ?? "human", beast = kind !== "human";
    if (!beast) for (const x of [-1, 1]) { const e = at(M(new THREE.SphereGeometry(0.085, 20, 16), skin), x * 0.445, -0.03, -0.01); e.scale.set(0.55, 1, 0.85); H.add(e); }
    const nose = at(M(new THREE.SphereGeometry(0.04, 18, 14), "#" + new THREE.Color(skin).lerp(new THREE.Color("#ff7f6a"), 0.28).getHexString()), 0, -0.065, Z(0, -0.065) + 0.012); nose.scale.set(1.15, 0.85, 0.8); if (!beast) H.add(nose); else this.animal(kind, H, skin, o.accent ?? "#fff3e2", dk, Z);
    for (const x of [-1, 1]) {
      const ex = x * 0.152, ey = 0.02, ez = Z(ex, ey), g = at(new THREE.Group(), ex, ey, ez - 0.012); g.rotation.y = x * 0.32;
      const white = M(new THREE.SphereGeometry(0.093, 28, 20), "#ffffff", 0.8); white.scale.set(1, 1.12, 0.32); white.position.z = -0.006;
      const dot = new THREE.Group(), b = M(new THREE.SphereGeometry(0.052, 28, 20), dk, 1); b.scale.set(0.86, 1.3, 0.55); const hi = new THREE.MeshBasicMaterial({ color: "#fff" }), h1 = at(new THREE.Mesh(new THREE.SphereGeometry(0.0155, 12, 10), hi), 0.014, 0.03, 0.026), h2 = at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), hi), -0.014, -0.026, 0.026); dot.add(b, h1, h2);
      const arc = M(new THREE.TorusGeometry(0.047, 0.0125, 10, 24, Math.PI), dk); arc.position.set(0, -0.02, 0.014);
      const hs = new THREE.Shape(); hs.moveTo(0, -0.07); hs.bezierCurveTo(-0.12, 0.02, -0.055, 0.1, 0, 0.045); hs.bezierCurveTo(0.055, 0.1, 0.12, 0.02, 0, -0.07); const heart = M(new THREE.ExtrudeGeometry(hs, { depth: 0.012, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4 }), "#ff5f7e", 0.6);
      const brow = M(new THREE.CapsuleGeometry(0.0155, 0.062, 6, 12), hair); brow.position.set(0, 0.125, -0.012); g.add(white, dot, arc, heart, brow); H.add(g); this.eyes.push({ dot, arc, heart, white, brow, s: x });
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), new THREE.MeshStandardMaterial({ color: "#ff8d8d", roughness: 0.9, transparent: true, opacity: 0.55 })); ch.scale.set(1.15, 0.72, 0.16); const cx = x * 0.262, cy = -0.085; at(ch, cx, cy, Z(cx, cy) - 0.002); ch.rotation.y = x * 0.68; H.add(ch); this.cheeks.push(ch);
      if (o.glasses) { const gl = at(M(new THREE.TorusGeometry(0.112, 0.013, 12, 36), dk, 0.7), ex, ey, ez + 0.032); gl.rotation.y = x * 0.2; H.add(gl); }
      if (o.mustache) { const mu = at(M(new THREE.SphereGeometry(0.066, 20, 14), hair), x * 0.058, -0.13, Z(0.05, -0.13) + 0.012); mu.scale.set(1.25, 0.5, 0.5); mu.rotation.z = x * -0.32; H.add(mu); }
    }
    if (o.glasses) { const br = at(M(new THREE.CapsuleGeometry(0.011, 0.05, 6, 10), dk, 0.7), 0, 0.03, Z(0, 0) + 0.045); br.rotation.z = Math.PI / 2; H.add(br); }
    // the mouth is painted on a patch that hugs the head
    const patch = new THREE.Mesh(o.head === "square" ? new THREE.PlaneGeometry(0.4, 0.3) : new THREE.SphereGeometry(R * 1.012, 32, 24, Math.PI / 2 - 0.5, 1, Math.PI / 2 + 0.02, 0.75), new THREE.MeshBasicMaterial({ map: this.c.t, transparent: true, depthWrite: false, toneMapped: true })); if (o.head === "square") patch.position.set(0, -0.2, 0.395); else patch.scale.set(1.06, 0.95, 0.98); patch.position.z += this.snoutOut; patch.layers.set(NOINK); H.add(patch);
    this.drop = at(M(new THREE.SphereGeometry(0.038, 16, 12), "#8fd8ff", 0.9), 0.33, 0.16, Z(0.33, 0.16) + 0.02); this.drop.scale.set(0.8, 1.25, 0.6); H.add(this.drop);
    // hair and hats
    const cap = (k: number, th: number, tilt: number, c: string, gloss = 0.22) => { const m = M(new THREE.SphereGeometry(R * k, 44, 30, 0, Math.PI * 2, 0, th), c, gloss); (m.material as THREE.Material) = (m.material as THREE.Material).clone(); (m.material as THREE.Material).side = THREE.DoubleSide; m.scale.set(1.06, 0.97, 1); m.rotation.x = tilt; H.add(m); return m; };
    const lump = (r: number, c: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rz = 0) => { const m = at(M(new THREE.SphereGeometry(r, 24, 18), c), x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz; H.add(m); return m; };
    const fringe = () => { cap(1.075, 1.5, -0.62, hair); for (let i = 0; i < 6; i++) { const a = -0.95 + i * 0.38, x = Math.sin(a) * R * 0.98; lump(0.115, hair, x, 0.255 - Math.abs(a) * 0.055, Math.cos(a) * R * 0.86, 1.05, 0.82, 0.62, -a * 0.5); } };
    if (["tuft", "bun", "band"].includes(hat)) fringe();
    if (hat === "tuft") { lump(0.075, hair, 0.02, 0.47, 0.02, 0.8, 1.6, 0.8, -0.5); lump(0.055, hair, -0.05, 0.46, 0.03, 0.8, 1.4, 0.8, 0.45); }
    if (hat === "bun") { lump(0.185, hair, 0, 0.55, -0.09); const t = at(M(new THREE.TorusGeometry(0.1, 0.03, 12, 28), acc), 0, 0.43, -0.06); t.rotation.x = Math.PI / 2 - 0.15; H.add(t); }
    if (hat === "band") { const t = M(new THREE.TorusGeometry(R * 1.06, 0.048, 14, 60), acc); t.scale.set(1.05, 1, 0.8); t.rotation.x = Math.PI / 2 - 0.16; H.add(at(t, 0, 0.215, 0.01)); lump(0.05, acc, 0.4, 0.2, -0.2, 0.7, 1.7, 0.6, 0.5); }
    if (hat === "cap") { cap(1.09, 1.42, -0.12, acc); const b = lump(0.27, acc, 0, 0.13, 0.42, 1.12, 0.13, 0.95); b.rotation.x = 0.16; lump(0.045, acc, 0, 0.475, -0.05, 1, 0.6, 1); cap(1.045, 1.8, -0.75, hair); }
    if (hat === "helmet") { cap(1.17, 1.72, -0.34, acc, 0.75); const t = M(new THREE.TorusGeometry(R * 1.15, 0.03, 12, 60), "#fff7ea"); t.scale.set(1.06, 1, 1); t.rotation.x = Math.PI / 2 - 0.34; H.add(at(t, 0, -0.06, -0.02)); }
    if (hat === "crown") { cap(1.045, 1.5, -0.6, hair); const y = 0.42; const t = at(M(new THREE.CylinderGeometry(0.25, 0.23, 0.12, 36), "#ffcf4d", 0.8), 0, y, 0); H.add(t); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; lump(0.045, "#ffcf4d", Math.sin(a) * 0.235, y + 0.12, Math.cos(a) * 0.235, 0.9, 1.5, 0.9); } lump(0.04, "#ff6f7d", 0, y, 0.24); }
    if (hat === "farmer") { const m = at(M(lathe([[0, 0.36], [0.07, 0.33], [0.34, 0.13], [0.7, -0.05], [0.73, -0.08], [0.68, -0.09], [0.3, 0.04], [0, 0.1]]), "#f0d08c"), 0, 0.27, 0); H.add(m); }
    if (hat === "antenna") { H.add(at(M(new THREE.CapsuleGeometry(0.015, 0.18, 6, 10), dk), 0, 0.5, 0)); lump(0.065, acc, 0, 0.64, 0); }
  }
  /** ears, muzzles, horns and tails. The body, acting and lip-sync stay the same */
  private animal(kind: string, H: THREE.Group, skin: string, pale: string, dk: string, Z: (x: number, y: number) => number) {
    const add = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0], gloss = 0.22) => { const m = at(M(g, c, gloss), x, y, z); m.scale.set(...s); m.rotation.set(...r); H.add(m); return m; }, ball = (r: number) => new THREE.SphereGeometry(r, 26, 20), pink = "#ff9fae", deep = "#" + new THREE.Color(skin).multiplyScalar(0.72).getHexString();
    const muzzle = (w: number, h: number, d: number, c = pale, y = -0.15) => { this.snoutOut = Z(0, y) - 0.05 + 0.2 * d * Math.sqrt(Math.max(0.05, 1 - ((-0.19 - y) / (0.2 * h)) ** 2)) - Z(0, -0.19) + 0.006; return add(ball(0.2), c, 0, y, Z(0, y) - 0.05, [w, h, d]); }, snout = (y = -0.075, z = 0.07, c = dk, s: [number, number, number] = [1.25, 0.85, 0.8]) => add(ball(0.038), c, 0, y, Z(0, y) + z, s, [0, 0, 0], 0.8), tail = (g: THREE.BufferGeometry, c: string, y: number, z: number, r: [number, number, number], s: [number, number, number] = [1, 1, 1]) => { const m = at(M(g, c), 0, y, z); m.rotation.set(...r); m.scale.set(...s); this.hips.add(m); };
    if (kind === "cat" || kind === "fox") { for (const x of [-1, 1]) { this.ears.push(add(new THREE.ConeGeometry(0.15, kind === "fox" ? 0.36 : 0.28, 24), skin, x * 0.27, 0.42, 0, [1, 1, 0.6], [0, 0, -x * 0.35])); add(new THREE.ConeGeometry(0.09, 0.19, 20), pink, x * 0.27, 0.4, 0.055, [1, 1, 0.5], [0, 0, -x * 0.35]); for (const q of [-1, 0, 1]) add(new THREE.CapsuleGeometry(0.0045, 0.17, 4, 6), dk, x * 0.33, -0.12 + q * 0.035, Z(0.28, -0.12) + 0.02, [1, 1, 1], [0, x * 0.5, Math.PI / 2 + q * 0.16 * x]); } muzzle(0.72, 0.46, 0.42, kind === "fox" ? "#fff6ea" : pale); snout(-0.085, 0.055, "#ff8a9a", [1, 0.75, 0.7]); tail(new THREE.CapsuleGeometry(kind === "fox" ? 0.09 : 0.045, 0.42, 8, 16), skin, 0.55, -0.32, [-0.75, 0, 0.2]); if (kind === "fox") tail(ball(0.095), "#fff6ea", 0.76, -0.5, [0, 0, 0], [1, 1.3, 1]); }
    else if (kind === "dog") { for (const x of [-1, 1]) this.ears.push(add(ball(0.15), deep, x * 0.43, 0.1, -0.01, [0.42, 1.35, 0.8], [0, 0, x * 0.22])); muzzle(0.95, 0.66, 0.75); snout(-0.085, 0.13, dk, [1.5, 1.05, 0.9]); add(ball(0.12), deep, 0.17, 0.05, Z(0.17, 0.05) - 0.09, [1, 1.1, 0.8]); tail(new THREE.CapsuleGeometry(0.045, 0.22, 8, 16), skin, 0.52, -0.3, [-0.6, 0, 0]); }
    else if (kind === "rabbit") { for (const x of [-1, 1]) { this.ears.push(add(new THREE.CapsuleGeometry(0.085, 0.36, 10, 22), skin, x * 0.16, 0.62, -0.03, [1, 1, 0.6], [0, 0, -x * 0.16])); add(new THREE.CapsuleGeometry(0.045, 0.3, 8, 18), pink, x * 0.163, 0.62, 0.022, [1, 1, 0.45], [0, 0, -x * 0.16]); add(ball(0.09), pale, x * 0.062, -0.125, Z(0.06, -0.125) - 0.005, [0.9, 0.72, 0.55]); } snout(-0.075, 0.05, "#ff8a9a", [0.95, 0.7, 0.7]); tail(ball(0.1), pale, 0.42, -0.27, [0, 0, 0]); }
    else if (kind === "bear" || kind === "panda") { const e = kind === "panda" ? "#3a3541" : skin; for (const x of [-1, 1]) { this.ears.push(add(ball(0.125), e, x * 0.32, 0.33, 0, [1, 1, 0.6])); if (kind === "bear") add(ball(0.075), pale, x * 0.32, 0.33, 0.05, [1, 1, 0.5]); else add(ball(0.115), e, x * 0.165, 0.005, Z(0.165, 0.005) - 0.1, [0.95, 1.2, 0.85], [0, 0, x * 0.35]); } muzzle(0.82, 0.58, 0.6); snout(-0.085, 0.1, dk, [1.35, 0.95, 0.8]); tail(ball(0.07), e, 0.42, -0.27, [0, 0, 0]); }
    else if (kind === "pig") { for (const x of [-1, 1]) this.ears.push(add(new THREE.ConeGeometry(0.11, 0.2, 20), deep, x * 0.28, 0.36, 0.04, [1, 1, 0.5], [0.5, 0, -x * 0.5])); add(new THREE.CylinderGeometry(0.1, 0.11, 0.09, 26), "#ff9fb0", 0, -0.085, Z(0, -0.085) + 0.02, [1.15, 1, 0.85], [Math.PI / 2, 0, 0]); for (const x of [-1, 1]) add(ball(0.02), deep, x * 0.042, -0.085, Z(0, -0.085) + 0.066, [0.8, 1.2, 0.5]); tail(new THREE.TorusGeometry(0.05, 0.017, 8, 20, 5), skin, 0.47, -0.27, [0, Math.PI / 2, 0]); }
    else if (kind === "frog") { for (const x of [-1, 1]) add(ball(0.13), skin, x * 0.17, 0.25, Z(0.17, 0.2) - 0.16); add(ball(0.3), pale, 0, -0.2, Z(0, -0.2) - 0.24, [1.15, 0.62, 0.86]); }
    else if (kind === "elephant") { for (const x of [-1, 1]) { this.ears.push(add(ball(0.27), skin, x * 0.55, 0.06, -0.06, [0.95, 1.15, 0.2], [0, x * -0.3, x * 0.15])); add(ball(0.19), pink, x * 0.55, 0.05, -0.02, [0.95, 1.15, 0.16], [0, x * -0.3, x * 0.15]); } for (let i = 0; i < 8; i++) add(ball(0.085 - i * 0.0045), skin, 0, -0.07 - i * 0.052, Z(0, -0.07) + 0.03 + Math.sin(i * 0.42) * 0.09 + (i > 5 ? 0.03 : 0), [1, 0.9, 1]); tail(new THREE.CapsuleGeometry(0.02, 0.2, 6, 10), skin, 0.5, -0.28, [-0.4, 0, 0]); }
    else if (kind === "monkey") { for (const x of [-1, 1]) { this.ears.push(add(ball(0.12), skin, x * 0.46, 0.02, 0, [0.6, 1, 0.8])); add(ball(0.08), pale, x * 0.49, 0.02, 0.03, [0.5, 1, 0.8]); add(ball(0.16), pale, x * 0.14, 0.05, Z(0.14, 0.05) - 0.125, [1, 1.1, 0.88]); } muzzle(1.15, 0.72, 0.52, pale, -0.16); snout(-0.09, 0.05, deep, [1, 0.6, 0.6]); tail(new THREE.TorusGeometry(0.17, 0.03, 10, 28, 4.2), skin, 0.6, -0.36, [0, Math.PI / 2, 0.6]); }
    else if (kind === "buffalo") { for (const x of [-1, 1]) { for (let i = 0; i < 10; i++) { const u = i / 9; add(ball(0.066 - u * 0.045), "#e9e2d6", x * (0.24 + Math.sin(u * 2) * 0.34), 0.3 + (1 - Math.cos(u * 2)) * 0.17, -0.02); } this.ears.push(add(ball(0.12), deep, x * 0.5, 0.1, 0, [1.3, 0.55, 0.45], [0, 0, x * -0.15])); add(ball(0.022), dk, x * 0.055, -0.085, Z(0, -0.09) + 0.135, [0.8, 1.2, 0.5]); } muzzle(1.05, 0.72, 0.85, "#b9b2c4", -0.14); }
    else if (kind === "chick") { add(new THREE.ConeGeometry(0.062, 0.13, 18), "#ffab2e", 0, -0.06, Z(0, -0.06) + 0.05, [1.3, 1, 0.8], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) add(ball(0.055), skin, (i - 1) * 0.06, 0.44 - Math.abs(i - 1) * 0.03, 0, [0.7, 1.5, 0.7], [0, 0, (1 - i) * 0.4]); }
    else if (kind === "robot") { for (const x of [-1, 1]) add(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 24), pale, x * 0.46, 0, 0, [1, 1, 1], [0, 0, Math.PI / 2], 0.7); add(new THREE.CapsuleGeometry(0.014, 0.16, 6, 10), dk, 0, 0.47, 0); add(ball(0.055), "#ff6f61", 0, 0.6, 0, [1, 1, 1], [0, 0, 0], 0.8); }
    else if (kind === "alien") { for (const x of [-1, 1]) { add(new THREE.CapsuleGeometry(0.014, 0.2, 6, 10), skin, x * 0.14, 0.5, 0, [1, 1, 1], [0, 0, -x * 0.35]); add(ball(0.055), pale, x * 0.19, 0.63, 0, [1, 1, 1], [0, 0, 0], 0.8); } add(ball(0.085), skin, 0, 0.13, Z(0, 0.13) - 0.03, [1, 0.4, 0.6]); }
  }
  /** where something held in the right (or both) hands should be */
  grip(both: boolean) { const v = new THREE.Vector3(); this.root.updateMatrixWorld(true); this.hands[1].root.getWorldPosition(v); if (both) { const w = new THREE.Vector3(); this.hands[0].root.getWorldPosition(w); v.lerp(w, 0.5); } return v; }
  update(p: Pose, f: FaceState) {
    this.root.rotation.set(p.tiltX, (p.rot * Math.PI) / 180, p.tiltZ, "YXZ"); this.root.scale.multiply(new THREE.Vector3(1 + p.squash * 0.6, 1 - p.squash, 1 + p.squash * 0.6));
    this.legs[0].rotation.x = Math.sin(p.legs) * p.stride; this.legs[1].rotation.x = -Math.sin(p.legs) * p.stride;
    [p.armL, p.armR].forEach((a, i) => { const s = i ? 1 : -1, big = Math.max(0, a - 0.7), out = 0.3 + (big ? a * 0.94 : Math.max(0, a) * 0.5); this.arms[i].rotation.set(big ? -0.3 : -a * 0.8, 0, s * out); this.fore[i].rotation.set(big ? 0 : -0.25 - Math.max(0, a) * 0.7, 0, s * (big ? 0.12 : -0.1)); });
    [[p.fwdL, p.bendL], [p.fwdR, p.bendR]].forEach(([w, b], i) => { if (Math.abs(w) < 0.02 && Math.abs(b) < 0.02) return; const s = i ? 1 : -1, k = Math.min(1, Math.abs(w) / 0.6), A = this.arms[i].rotation, F = this.fore[i].rotation; A.x = A.x * (1 - k) - w; A.z = A.z * (1 - k * 0.75); F.x = F.x * (1 - k) - b * (k > 0.3 ? 0.55 : 0.1); F.z += -s * b * (k > 0.3 ? 0.62 : -1); });
    // hands that must land somewhere exact (mouth, ear, brow, a thing being pointed at) go straight there; a cartoon arm may stretch
    this.arms.forEach((a, i) => { a.scale.set(1, 1, 1); this.hands[i].root.scale.set(1, 1, 1); });
    if (p.up) for (const i of p.up.l ? [0, 1] : [1]) { const a = this.arms[i], d = new THREE.Vector3((i ? 1 : -1) * 0.6, p.up.y, 0.16).sub(a.position), s = 1 + (d.length() / 0.345 - 1) * p.up.k; a.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()), p.up.k); this.fore[i].rotation.x *= 1 - p.up.k; this.fore[i].rotation.z *= 1 - p.up.k; a.scale.y = s; this.hands[i].root.scale.y = 1 / s; }
    if (p.reach) { const T: Record<string, number[]> = { face: [0.04, 1.1, 0.6], brow: [0.33, 1.32, 0.36], ear: [0.47, 1.1, 0.12], top: [0.2, 1.58, 0.16], chin: [0.1, 0.88, 0.42], mouth: [0.06, 1.0, 0.47] }, r = p.reach, far = !!r.v, v = far ? new THREE.Vector3(...r.v!) : new THREE.Vector3(...(T[r.to] ?? T.chin)); let i = 1; if (far) { this.root.updateMatrixWorld(true); this.hips.worldToLocal(v); i = v.x < -0.05 ? 0 : 1; }
      const a = this.arms[i], d = v.sub(a.position), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()), st = far ? 1.12 : L / 0.345; a.quaternion.slerp(q, r.k); this.fore[i].rotation.x *= 1 - r.k; this.fore[i].rotation.z *= 1 - r.k; const s = 1 + (st - 1) * r.k; a.scale.y = s; this.hands[i].root.scale.y = 1 / s; this.reachArm = far ? i : -1; } else this.reachArm = -1;
    this.hands[0].pose(p.handL); this.hands[1].pose(p.handR); if (this.reachArm === 0) { this.hands[0].pose("point"); this.hands[1].pose("relax"); this.arms[1].rotation.set(0, 0, 0.3); }
    // sitting folds the legs forward, crouching shortens them, lying down tips the whole body back
    const down = p.sit * 0.2 + p.crouch * 0.17; this.legs.forEach((l, i) => { l.rotation.x -= p.sit * 1.45; l.rotation.z = p.sit * (i ? 0.16 : -0.16); l.scale.y = 1 - p.crouch * 0.42; l.position.y = 0.36 - down; }); this.hips.position.y = -down; this.hips.rotation.x = p.crouch * 0.16;
    if (p.lie) { this.root.rotation.x -= p.lie * 1.45; this.root.position.y += p.lie * 0.24 * (this.root.userData.base ?? 1); }
    this.ears.forEach((e, i) => { e.rotation.x = Math.sin(p.legs * 2 + i) * p.stride * 0.12 + p.headY * 2; });
    if (p.elbow > 0.8 && !p.reach) { this.arms[1].rotation.set(-1.2, 0, 0.12); this.fore[1].rotation.set(-1.35, 0, -0.5); }
    this.head.rotation.set(p.headY * -2.5, f.look * 0.13 + (p.look ?? 0), p.headTilt); this.head.position.y = 0.8 + p.headY * 0.3;
    const m = f.laugh > 0.3 ? "happy" : f.mood, joy = f.laugh > 0.3, shut = f.blink > 0.5 || m === "sleepy";
    for (const e of this.eyes) {
      e.heart.visible = m === "love" && !shut; e.arc.visible = joy || (shut && m !== "shock"); e.arc.rotation.z = joy ? 0 : Math.PI; e.arc.position.y = joy ? -0.02 : 0.02; e.dot.visible = !e.arc.visible && !e.heart.visible; e.white.visible = m === "shock";
      const lid = m === "smug" ? 0.62 : m === "angry" ? 0.82 : 1, big = m === "shock" ? 0.62 : m === "happy" ? 1.08 : 1; e.dot.scale.set(big, big * lid, 1); e.dot.position.set(f.look * 0.016, m === "smug" ? -0.012 : 0, m === "shock" ? 0.02 : 0);
      const inner = m === "angry" ? -0.5 : m === "worried" || m === "sad" ? 0.42 : m === "smug" && e.s > 0 ? 0.3 : 0.05; e.brow.rotation.z = Math.PI / 2 - e.s * inner; /* above 0: the inner end goes up */ e.brow.position.y = (m === "shock" ? 0.17 : m === "angry" ? 0.098 : m === "smug" ? (e.s > 0 ? 0.135 : 0.1) : 0.128); }
    for (const c of this.cheeks) (c.material as THREE.MeshStandardMaterial).opacity = m === "happy" || m === "love" ? 0.75 : 0.42;
    this.drop.visible = m === "worried";
    const g = this.c.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 384); g.translate(256, 190); g.scale(6.2, 6.2); g.translate(0, -24); drawFace(g, { ...f, look: 0, ink: "#6b2f38", mouthOnly: true, mustache: false, glasses: false }); this.c.t.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- sets
export const softTree = (k: Clay, x: number, z: number, s = 1, c = ["#7fcf8a", "#93dc98", "#6cc07c"]) => { k.tube(0.1 * s, 0.15 * s, 1.1 * s, "#b98562", x, 0.55 * s, z); k.ball(0.62 * s, c[0], x, 1.55 * s, z); k.ball(0.46 * s, c[1], x + 0.42 * s, 1.32 * s, z + 0.2 * s); k.ball(0.46 * s, c[2], x - 0.42 * s, 1.36 * s, z + 0.05 * s); k.ball(0.42 * s, c[1], x - 0.05 * s, 2.02 * s, z + 0.08 * s); };
const PUFF = [[0, 0.3, 0, 1.5], [-1.35, 0.05, 0.1, 1.1], [1.4, 0, 0, 1.15], [0.65, 0.85, -0.2, 1.05], [-0.6, 0.75, 0.2, 0.95], [-2.35, -0.3, 0, 0.7], [2.45, -0.3, 0.1, 0.75]];
const cloud = (k: Clay, x: number, y: number, z: number, s: number, i: number) => { const f = i % 2 ? 1 : -1; for (const [px, py, pz, r] of PUFF) k.ball(r * s * (0.9 + hash(i * 7 + px) * 0.2), "#ffffff", x + px * f * s, y + py * s, z + pz * s, [1, 0.9, 1]); };
const WALL = ["#ffd9a0", "#ffb8a6", "#a9e0d2", "#ffeccb", "#d9c3f2", "#aed2f5"], AWN = ["#ff7f73", "#5cc29a", "#6aa1ee", "#ffb454"];
export const softShop = (k: Clay, x: number, z: number, ry: number, w: number, floors: number, n: number) => {
  const h = 1.9 + floors * 1.35, wall = WALL[Math.floor(hash(n) * 6)], aw = AWN[n % 4], c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const B = (bw: number, bh: number, bd: number, col: string, lx: number, ly: number, lz: number, r = 0.06, rx = 0) => { const q = rbox(bw, bh, bd, r); if (rx) q.rotateX(rx); k.add(q, col, ...P(lx, ly, lz), 0, ry); };
  B(w, h, 2.8, wall, 0, h / 2, 0, 0.16); B(w + 0.14, 0.2, 2.94, "#fff8ec", 0, h + 0.02, 0, 0.09); B(w * 0.5, 0.42, 1, "#fff8ec", 0, h + 0.28, -0.4, 0.1);
  for (let f = 0; f < floors; f++) for (const lx of [-w * 0.24, w * 0.24]) { const y = 2.55 + f * 1.35; B(w * 0.33, 0.9, 0.12, "#fff8ec", lx, y, 1.4, 0.05); B(w * 0.27, 0.76, 0.12, hash(n * 7 + f + lx) > 0.7 ? "#ffe59c" : "#8cc8e8", lx, y, 1.43, 0.04); B(w * 0.37, 0.09, 0.26, "#fff8ec", lx, y - 0.5, 1.46, 0.04); if (hash(n * 3 + f * 5 + lx) > 0.45) for (let i = 0; i < 3; i++) k.ball(0.1, ["#7fcf8a", "#ff9fae", "#93dc98"][i], ...P(lx + (i - 1) * 0.17, y - 0.4, 1.52)); }
  B(w * 0.8, 1.3, 0.12, "#fff8ec", 0, 0.68, 1.39, 0.05); B(w * 0.42, 1.12, 0.12, "#8cc8e8", -w * 0.14, 0.64, 1.42, 0.04); B(w * 0.22, 1.12, 0.12, "#c98f6a", w * 0.24, 0.6, 1.42, 0.05);
  const N = 7; for (let i = 0; i < N; i++) B((w * 0.94) / N, 0.09, 0.95, i % 2 ? "#fff8ec" : aw, (i - (N - 1) / 2) * ((w * 0.94) / N), 1.6, 1.82, 0.04, 0.36);
};
export type SoftPal = { top: string; low: string; ground: string };
export const softSet = (s: Scene, root: THREE.Group, night: boolean) => {
  const k = new Clay(), set = s.set ?? "studio", flat = (w: number, d: number, c: string, x: number, y: number, z: number, h = 0.2, r = 0.08) => k.box(w, h, d, c, x, y - h / 2, z, r);
  const poles = (xs: number[], n: number) => { for (const x of xs) for (let i = 0; i < n; i++) { const z = 1.4 - i * 8; k.tube(0.06, 0.085, 4.9, "#c9a68c", x, 2.45, z); k.box(1, 0.1, 0.1, "#c9a68c", x, 4.55, z, 0.04); for (const q of [-0.4, 0.4]) k.ball(0.055, "#fff8ec", x + q, 4.66, z); } for (const x of xs) for (const q of [-0.4, 0.4]) { const v: THREE.Vector3[] = []; for (let i = 0; i <= (n - 1) * 8; i++) { const u = i / 8; v.push(new THREE.Vector3(x + q, 4.68 - 0.5 * Math.sin((u % 1) * Math.PI), 1.4 - u * 8)); } k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), v.length * 2, 0.016, 6), "#8a7480"); } };
  if (set === "street") {
    flat(300, 300, "#a8dba0", 0, -0.02, -60); flat(6.2, 130, "#a9a6bd", 0, 0.02, -40, 0.3); for (let i = 0; i < 26; i++) flat(0.16, 1.3, "#fff8ec", 0, 0.036, 6 - i * 3.6, 0.03, 0.014);
    for (const x of [-1, 1]) { flat(2.9, 130, "#f0dfcf", x * 4.6, 0.16, -40, 0.3, 0.1); for (let i = 0; i < 12; i++) softShop(k, x * 7.6, 2.4 - i * 3.75, (-x * Math.PI) / 2, 3.5, 1 + Math.floor(hash(i * 2 + (x > 0 ? 1 : 0) + 5) * 3), i * 2 + (x > 0 ? 1 : 0)); for (let i = 0; i < 6; i++) { const z = -2.6 - i * 7.6; k.tube(0.26, 0.2, 0.34, "#ff9f7a", x * 3.75, 0.33, z); for (let j = 0; j < 4; j++) k.ball(0.2, ["#7fcf8a", "#93dc98", "#6cc07c", "#7fcf8a"][j], x * 3.75 + (j % 2 ? 0.13 : -0.13), 0.66 + (j > 1 ? 0.17 : 0), z + (j % 3 ? 0.1 : -0.1)); } }
    softShop(k, -4, -44, 0, 6.6, 4, 3); softShop(k, 3.4, -44, 0, 6.6, 5, 8); poles([-3.45, 3.45], 6);
  } else if (set === "field") {
    flat(300, 300, "#a5dd96", 0, 0, -60); for (let i = 0; i < 7; i++) k.ball(15, i % 2 ? "#97d58b" : "#b3e4a0", -72 + i * 24, -2, -62 - hash(i) * 14, [1.2, 0.5, 1]); for (let i = 0; i < 22; i++) { const a = (hash(i) - 0.5) * 3, r = 8 + hash(i + 50) * 24; softTree(k, Math.sin(a) * r, -Math.cos(a) * r, 0.9 + hash(i + 9) * 0.5); }
    for (let i = 0; i < 46; i++) { const a = hash(i + 200) * 6.28, r = 1.9 + hash(i + 300) * 9, x = Math.cos(a) * r, z = Math.sin(a) * r; if (i % 2) { k.tube(0.012, 0.012, 0.16, "#6cc07c", x, 0.08, z); for (let j = 0; j < 5; j++) k.ball(0.036, ["#ff9fae", "#fff", "#ffd05a"][i % 3], x + Math.cos(j * 1.257) * 0.045, 0.18, z + Math.sin(j * 1.257) * 0.045); k.ball(0.03, "#ffb454", x, 0.19, z); } else for (let j = 0; j < 3; j++) k.add(new THREE.ConeGeometry(0.03, 0.2, 8), "#86cc7e", x + (j - 1) * 0.05, 0.09, z, 0, 0, (1 - j) * 0.3); }
  } else if (set === "beach") {
    flat(300, 130, "#ffe6b8", 0, 0, 40); k.box(300, 0.3, 160, "#ffe6b8", 0, -0.55, -60, 0.05); for (let i = 0; i < 3; i++) k.ball(7 + i * 2, "#8fcfae", -40 + i * 34, -1.5, -86, [1.3, 0.62, 1]); for (const [x, z, l] of [[-3.6, -4, 0.22], [4.4, -5, -0.25], [-7, -6.5, 0.15]]) { for (let i = 0; i < 9; i++) k.tube(0.13 - i * 0.006, 0.16 - i * 0.006, 0.42, i % 2 ? "#d1a27a" : "#c2916b", x + Math.sin(i * 0.2) * l * 2, 0.2 + i * 0.37, z); const X = x + Math.sin(1.8) * l * 2; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; for (let j = 0; j < 4; j++) k.ball(0.3 - j * 0.045, i % 2 ? "#7fcf8a" : "#6cc07c", X + Math.cos(a) * (0.3 + j * 0.34), 3.5 - j * j * 0.075, z + Math.sin(a) * (0.3 + j * 0.34), [1, 0.3, 1]); } k.ball(0.14, "#b97b55", X + 0.14, 3.24, z + 0.12); k.ball(0.14, "#b97b55", X - 0.12, 3.22, z + 0.14); }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(300, 90), new THREE.MeshStandardMaterial({ color: night ? "#5a78c8" : "#7fd6ea", roughness: 0.22 })); w.rotation.x = -Math.PI / 2; w.position.set(0, -0.02, -70); w.receiveShadow = true; root.add(w); for (let i = 0; i < 60; i++) k.ball(0.35 + hash(i) * 0.25, "#ffffff", -26 + i * 0.9, -0.02, -25.2 + Math.sin(i * 0.5) * 0.35, [1.6, 0.18, 0.8]);
  } else if (set === "space") {
    root.add(new THREE.Mesh()); k.add(new THREE.SphereGeometry(30, 96, 64), s.color ?? "#e8dff2", 0, -30, 0); for (let i = 0; i < 18; i++) { const a = hash(i) * 6.28, r = 3.4 + hash(i + 40) * 10, q = 0.3 + hash(i + 80) * 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r, y = Math.sqrt(900 - r * r) - 30; k.add(new THREE.TorusGeometry(q, q * 0.2, 14, 36), "#f3ecfa", x, y, z, Math.PI / 2); k.ball(q * 0.92, "#cfc2e0", x, y - q * 0.04, z, [1, 0.08, 1]); } k.ball(5, "#8cc8f0", 15, 17, -52); for (let i = 0; i < 9; i++) k.ball(1.3 + hash(i) * 1.1, "#a6dda0", 15 + (hash(i + 3) - 0.5) * 7, 17 + (hash(i + 7) - 0.5) * 7, -48.4, [1, 0.8, 0.5]);
  } else if (set === "room") {
    const wall = s.color ?? "#ffd9b8"; flat(12, 22, "#e8bd92", 0, 0, 7, 0.2, 0.02); for (let i = 0; i < 15; i++) flat(0.02, 22, "#d6a67c", -5.6 + i * 0.8, 0.004, 7, 0.01, 0.004); k.box(12, 9, 0.2, wall, 0, 4.5, -4, 0.02); k.box(0.2, 9, 9, wall, -5, 4.5, 0.4, 0.02); k.box(0.2, 9, 9, wall, 5, 4.5, 0.4, 0.02); k.box(12, 0.26, 0.12, "#fff8ec", 0, 0.13, -3.86, 0.04); k.tube(1.95, 1.95, 0.05, "#ff9f94", 0, 0.03, 0.2); k.tube(1.6, 1.6, 0.05, "#ffb8ae", 0, 0.036, 0.2);
    k.box(2.3, 1.9, 0.16, "#fff8ec", -1.8, 2.55, -3.88, 0.08); k.box(1, 1.6, 0.1, night ? "#5b6fc4" : "#bfe6ff", -2.33, 2.55, -3.82, 0.05); k.box(1, 1.6, 0.1, night ? "#5b6fc4" : "#bfe6ff", -1.27, 2.55, -3.82, 0.05); k.box(2.6, 0.14, 0.42, "#fff8ec", -1.8, 1.56, -3.76, 0.06); k.tube(0.16, 0.12, 0.24, "#ff9f7a", -1.1, 1.75, -3.7); for (let i = 0; i < 4; i++) k.ball(0.13, "#7fcf8a", -1.1 + (i % 2 ? 0.09 : -0.09), 1.96 + (i > 1 ? 0.12 : 0), -3.7); k.box(1.7, 0.12, 0.42, "#c98f6a", 2.1, 2.3, -3.72, 0.05); ["#ff7f73", "#6aa1ee", "#5cc29a", "#ffd05a", "#d9c3f2"].forEach((c, i) => k.box(0.17, 0.46 + hash(i) * 0.16, 0.28, c, 1.55 + i * 0.2, 2.6, -3.72, 0.04)); k.tube(0.03, 0.03, 4.6, "#8a7480", 0.9, 6.6, -1.4); k.ball(0.34, "#ffe9b0", 0.9, 4.25, -1.4, [1, 0.8, 1]);
  } else flat(300, 300, s.color ?? "#ffcf8f", 0, 0, 0, 0.2, 0.01);
  root.add(k.mesh());
  if (["street", "field", "beach"].includes(set)) { const c = new Clay(); if (night) c.ball(6, "#fff3c4", 34, 52, -80); else for (let i = 0; i < 9; i++) { const a = -1.5 + (i / 8) * 3; cloud(c, Math.sin(a) * 70, 15 + hash(i) * 24, -Math.cos(a) * 70, 2 + hash(i + 4) * 1.4, i); } const m = c.mesh(0); m.castShadow = m.receiveShadow = false; const mt = m.material as THREE.MeshStandardMaterial; if (mt.emissive) mt.emissive = new THREE.Color(["sunset", "golden"].includes(s.time ?? "") ? "#ffb59a" : "#ffffff"); mt.fog = false; mt.emissiveIntensity = night ? 0.9 : 0.32; root.add(m); }
};
export const SPECIES = ["human", "cat", "fox", "dog", "rabbit", "bear", "panda", "pig", "frog", "elephant", "monkey", "buffalo", "chick", "robot", "alien"];
