// Props and sets, all built from code: no model files to download or license.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { staticFile } from "remotion";
import { isSoft, milky, toon } from "./mat";
import { Clay, softSet, softShop, softTree } from "./soft";
import { NOINK } from "./vendor/ink";
import { brick, cloudHD, cobble, ctex, grass, planks, rep, water } from "./vendor/paint";
import { hash } from "./motion";
import type { Part, Prop, Scene } from "./types";

type M = THREE.Mesh; type Gr = THREE.Group;
const S = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const mesh = (g: THREE.BufferGeometry, c: string | THREE.Material, glow = 0) => { const m = new THREE.Mesh(g, typeof c === "string" ? toon(c, undefined, glow) : c); m.castShadow = m.receiveShadow = true; return m; };
const B = (w: number, h: number, d: number, c: string | THREE.Material, r0 = 0.03, glow = 0) => { const r = isSoft() ? Math.max(0.03, r0 * 1.7) : r0; return mesh(r ? new RoundedBoxGeometry(w, h, d, isSoft() ? 5 : 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), c, glow); };
const C = (r0: number, r1: number, h: number, c: string, n = 24, glow = 0) => mesh(new THREE.CylinderGeometry(r0, r1, h, n), c, glow);
const O = (r: number, c: string, glow = 0) => mesh(new THREE.SphereGeometry(r, 28, 20), c, glow);
const T = (r: number, t: number, c: string) => mesh(new THREE.TorusGeometry(r, t, 12, 36), c);
const rot = <X extends THREE.Object3D>(o: X, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const G = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
const wheel = (r: number, w = 0.12) => { const g = G(rot(C(r, r, w, "#26222b"), 0, 0, Math.PI / 2), rot(C(r * 0.55, r * 0.55, w + 0.02, "#e8e4da"), 0, 0, Math.PI / 2)); g.userData.wheel = r; return g; };

export const textTex = (text: string, w: number, h: number, bg: string, fg: string) => ctex(`txt|${text}|${w}|${h}|${bg}|${fg}`, 1024, Math.round((1024 * h) / w), (g) => {
  const H = g.canvas.height; g.fillStyle = bg; g.fillRect(0, 0, 1024, H); g.strokeStyle = fg; g.lineWidth = 18; g.strokeRect(24, 24, 976, H - 48);
  const lines = text.split("\n"); let px = (H * 0.72) / (lines.length * 1.25); g.font = `700 ${px}px Kanit`; const wide = Math.max(...lines.map((l) => g.measureText(l).width)); if (wide > 900) px *= 900 / wide;
  g.font = `700 ${px}px Kanit`; g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; lines.forEach((l, i) => g.fillText(l, 512, H / 2 + (i - (lines.length - 1) / 2) * px * 1.25 + px * 0.06));
});
const panel = (tex: THREE.Texture, w: number, h: number, glow = false) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: tex }) : toon("#ffffff", tex)); return m; };

const tuktuk = (c: string): Gr => {
  const y = "#ffd23f", g = G(
    S(B(1.3, 0.34, 2.1, c, 0.12), 0, 0.52, -0.25), S(B(1.3, 0.55, 0.12, c, 0.05), 0, 0.92, -1.24), S(B(1.1, 0.16, 0.6, "#7a2f3c", 0.07), 0, 0.78, -0.86), S(B(1.1, 0.5, 0.14, "#7a2f3c", 0.07), 0, 1.02, -1.12),
    S(B(0.6, 0.62, 0.5, c, 0.16), 0, 0.72, 1.0), S(B(0.62, 0.1, 0.52, y, 0.04), 0, 0.96, 1.0), S(B(0.5, 0.14, 0.4, "#7a2f3c", 0.06), 0, 0.78, 0.35),
    S(B(1.5, 0.12, 2.5, y, 0.06), 0, 1.98, -0.12), S(B(1.36, 0.16, 0.06, c, 0.02), 0, 1.87, 1.1), S(B(1.36, 0.1, 0.06, c, 0.02), 0, 1.87, -1.32),
    S(rot(C(0.05, 0.05, 0.62, "#3a3541"), 0, 0, Math.PI / 2), 0, 1.16, 0.86), S(rot(C(0.045, 0.045, 0.36, "#3a3541"), 0.5), 0, 1.02, 0.94),
    S(rot(C(0.13, 0.13, 0.1, "#fff6cf", 24, 0.7), Math.PI / 2), 0, 0.82, 1.27), S(wheel(0.26), 0, 0.26, 1.02), S(wheel(0.28), -0.56, 0.28, -0.82), S(wheel(0.28), 0.56, 0.28, -0.82), S(B(0.74, 0.07, 0.3, y, 0.03), 0, 0.56, 1.02));
  for (const x of [-0.62, 0.62]) { g.add(S(C(0.035, 0.035, 1.25, "#3a3541"), x, 1.36, -1.2), S(rot(C(0.035, 0.035, 1.12, "#3a3541"), -0.12), x, 1.42, 1.02), S(B(0.04, 0.12, 1.2, y, 0.02), x * 1.06, 0.72, -0.5)); }
  return g;
};
const car = (c: string) => { const g = G(S(B(1.5, 0.5, 3, c, 0.18), 0, 0.58, 0), S(B(1.3, 0.5, 1.5, c, 0.2), 0, 1.0, -0.2), S(B(1.32, 0.34, 1.2, "#a9dcf2", 0.1), 0, 1.02, -0.2)); for (const x of [-0.7, 0.7]) for (const z of [-0.95, 0.95]) g.add(S(wheel(0.3, 0.2), x, 0.3, z)); for (const x of [-0.5, 0.5]) g.add(S(O(0.12, "#fff6cf", 0.6), x, 0.62, 1.47)); return g; };
const clayTree = () => { const k = new Clay(); softTree(k, 0, 0); return G(k.mesh()); };
const tree = () => isSoft() ? clayTree() : G(S(C(0.12, 0.17, 1.3, "#7a5236"), 0, 0.65, 0), S(O(0.72, "#4fae54"), 0, 1.75, 0), S(O(0.5, "#62c05f"), 0.46, 1.5, 0.22), S(O(0.52, "#43994d"), -0.45, 1.55, -0.1), S(O(0.45, "#6fca66"), 0.05, 2.25, 0.05));
const palm = () => { const g = new THREE.Group(); for (let i = 0; i < 7; i++) g.add(S(C(0.1 - i * 0.004, 0.12 - i * 0.004, 0.46, i % 2 ? "#9a7148" : "#876039"), Math.sin(i * 0.23) * 0.22, 0.22 + i * 0.42, 0)); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, l = mesh(new THREE.SphereGeometry(0.75, 12, 8), i % 2 ? "#4fae54" : "#3f9a4c"); l.scale.set(1, 0.09, 0.26); g.add(S(rot(l, 0, -a, -0.42), 0.22 + Math.cos(a) * 0.62, 2.98, Math.sin(a) * 0.62)); } return g; };
const rocket = (c: string) => { const g = G(S(C(0.38, 0.45, 1.5, "#f6f3ea"), 0, 1.15, 0), S(mesh(new THREE.ConeGeometry(0.38, 0.75, 28), c), 0, 2.27, 0), S(rot(C(0.17, 0.17, 0.08, "#7fd0ff"), Math.PI / 2), 0, 1.45, 0.38), S(rot(T(0.18, 0.04, c), 0), 0, 1.45, 0.4), S(C(0.3, 0.4, 0.22, "#4a4452"), 0, 0.3, 0)); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 6; g.add(S(rot(B(0.1, 0.7, 0.5, c, 0.04), 0, -a + Math.PI / 2, 0), Math.cos(a) * 0.55, 0.5, Math.sin(a) * 0.55)); } return g; };
const durian = () => { const g = G(S(O(0.5, "#b9b63a"), 0, 0.5, 0), S(C(0.05, 0.07, 0.24, "#7a5236"), 0, 1.08, 0)); for (let i = 0; i < 90; i++) { const y = 1 - ((i + 0.5) / 90) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), s = mesh(new THREE.ConeGeometry(0.085, 0.2, 5), i % 3 ? "#a7a531" : "#c9c54a"); s.position.copy(n).multiplyScalar(0.55).add(new THREE.Vector3(0, 0.5, 0)); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); g.add(s); } return g; };
const phone = (p: Prop) => G(S(B(0.8, 1.6, 0.1, "#26222b", 0.09), 0, 0.8, 0), S(panel(p.src ? picture(p.src) : textTex(p.text ?? "?", 0.7, 1.46, p.color ?? "#36c5f0", "#ffffff"), 0.7, 1.46, true), 0, 0.8, 0.056));
const house = (p: Prop) => { if (!isSoft()) return inkHouse(p); const k = new Clay(); softShop(k, 0, 0, 0, 3.4, 1, 6); return G(k.mesh()); };
const inkHouse = (p: Prop) => shop(p.color ?? "#f2b35e", 3.4, 3.2, 2.6, 7);
const chest = (c: string) => G(S(B(1.2, 0.55, 0.8, c, 0.04), 0, 0.28, 0), S(rot(mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 24, 1, false, 0, Math.PI), c), 0, 0, Math.PI / 2), 0, 0.55, 0), S(B(0.18, 0.24, 0.06, "#ffcb3d", 0.02), 0, 0.52, 0.41));

const texCache = new Map<string, THREE.Texture>();
export const preload = async (scenes: Scene[]) => { const all = new Set(scenes.flatMap((s) => [s.background, ...s.props.map((p) => p.src)]).filter(Boolean) as string[]); await Promise.all([...all].map(async (f) => { if (!texCache.has(f)) { const t = await new THREE.TextureLoader().loadAsync(staticFile(`assets/${f}`)); t.colorSpace = THREE.SRGBColorSpace; texCache.set(f, t); } })); };
export const picture = (f: string) => texCache.get(f)!;

const shape = (parts: Part[]) => G(...parts.map((q) => { const s = q.size, gl = q.glow ? 0.9 : 0, m: M = q.geo === "ball" ? O(s[0], q.color, gl) : q.geo === "cylinder" ? C(s[0], s[1] ?? s[0], s[2] ?? 1, q.color, 28, gl) : q.geo === "cone" ? mesh(new THREE.ConeGeometry(s[0], s[1] ?? 1, 28), q.color, gl) : q.geo === "torus" ? T(s[0], s[1] ?? 0.1, q.color) : B(s[0], s[1] ?? s[0], s[2] ?? s[0], q.color, 0.04, gl); const r = (q.turn ?? [0, 0, 0]).map((d) => (d * Math.PI) / 180); return S(rot(m, r[0], r[1], r[2]), ...(q.at ?? [0, 0, 0])); }));

export const makeProp = (p: Prop): Gr => {
  const c = p.color;
  switch (p.kind) {
    case "tuktuk": return tuktuk(c ?? "#e2453c");
    case "car": return car(c ?? "#3aa0e8");
    case "tree": return tree();
    case "palm": return palm();
    case "rocket": return rocket(c ?? "#e2453c");
    case "durian": return durian();
    case "phone": return phone(p);
    case "house": return house(p);
    case "chest": return chest(c ?? "#9a5f34");
    case "shape": return shape(p.parts ?? []);
    case "crate": { const g = G(S(B(0.9, 0.9, 0.9, isSoft() ? "#e6b67c" : toon("#d9a566", planks()), 0.03), 0, 0.45, 0)); for (const y of [0.07, 0.83]) g.add(S(B(0.95, 0.12, 0.95, "#a8733f", 0.02), 0, y, 0)); return g; }
    case "table": { const g = G(S(B(1.9, 0.1, 0.95, c ?? "#c98d54", 0.03), 0, 0.8, 0)); for (const x of [-0.82, 0.82]) for (const z of [-0.36, 0.36]) g.add(S(C(0.045, 0.04, 0.76, "#8a5c34"), x, 0.38, z)); return g; }
    case "chair": { const g = G(S(B(0.6, 0.08, 0.6, c ?? "#e2453c", 0.03), 0, 0.5, 0), S(B(0.6, 0.65, 0.08, c ?? "#e2453c", 0.03), 0, 0.88, -0.28)); for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) g.add(S(C(0.035, 0.03, 0.5, "#6a4630"), x, 0.25, z)); return g; }
    case "sign": { const w = p.w ?? 1.8, h = p.h ?? 0.9; return G(S(C(0.05, 0.05, 1.5, "#5c5564"), 0, 0.75, -0.06), S(B(w, h, 0.08, "#3a3541", 0.02), 0, 1.5 + h / 2 - 0.1, 0), S(panel(textTex(p.text ?? "", w, h, c ?? "#ffd23f", "#20131f"), w - 0.06, h - 0.06, true), 0, 1.5 + h / 2 - 0.1, 0.045)); }
    case "coin": return G(S(rot(C(0.42, 0.42, 0.1, "#ffcb3d", 36), Math.PI / 2), 0, 0.45, 0), S(T(0.33, 0.03, "#e59a1c"), 0, 0.45, 0.055));
    case "lamp": return G(S(C(0.07, 0.1, 3.2, "#4a4452"), 0, 1.6, 0), S(B(0.9, 0.08, 0.1, "#4a4452"), 0.35, 3.2, 0), S(O(0.17, "#fff1b8", 1.2), 0.75, 3.1, 0));
    case "rock": { const m = mesh(new THREE.IcosahedronGeometry(0.5, 1), c ?? "#9a94a4"); m.scale.set(1.2, 0.8, 1); return G(S(m, 0, 0.35, 0)); }
    case "planet": return G(S(O(1, c ?? "#ff9b54"), 0, 1, 0), S(rot(T(1.5, 0.08, "#ffe3a6"), 1.3, 0.3), 0, 1, 0));
    case "bomb": return G(S(O(0.45, "#2b2733"), 0, 0.45, 0), S(C(0.12, 0.12, 0.16, "#5c5564"), 0, 0.95, 0), S(rot(C(0.025, 0.025, 0.3, "#d9b27a"), 0, 0, 0.5), -0.07, 1.14, 0), S(O(0.07, "#ffb02e", 1.6), -0.15, 1.28, 0));
    case "cookie": { const g = G(S(C(0.55, 0.55, 0.16, "#d99a4e", 32), 0, 0.08, 0)); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i * 1.35); g.add(S(O(0.06, "#4d2c1b"), Math.cos(a) * r, 0.16, Math.sin(a) * r)); } return g; }
    case "ball": return G(S(O(0.4, c ?? "#ff5a6e"), 0, 0.4, 0));
    case "tv": return G(S(B(1.8, 1.15, 0.2, "#26222b", 0.06), 0, 0.75, 0), S(panel(p.src ? picture(p.src) : textTex(p.text ?? "TV", 1.65, 1, c ?? "#36c5f0", "#fff"), 1.65, 1, true), 0, 0.75, 0.105), S(B(0.7, 0.2, 0.36, "#26222b"), 0, 0.1, 0));
    case "image": { const t = picture(p.src!), i = t.image as HTMLImageElement, h = p.h ?? 1.6, w = p.w ?? (h * i.width) / i.height, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.1 })); m.castShadow = true; m.layers.set(NOINK); return G(S(m, 0, h / 2, 0)); }
  }
  return new THREE.Group();
};

// ---------------------------------------------------------------- sets
const facade = (col: string, w: number, h: number, seed: number) => ctex(`shop|${col}|${w}|${h}|${seed}`, 512, Math.round((512 * h) / w), (g, r) => {
  const H = g.canvas.height, f = Math.max(1, Math.round((h - 1.6) / 1.5)), base = (H * 1.7) / h; g.fillStyle = col; g.fillRect(0, 0, 512, H);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "60,20,60"},.05)`; g.beginPath(); g.ellipse(r() * 512, r() * H, 20 + r() * 60, 8 + r() * 22, 0, 0, 7); g.fill(); }
  g.lineWidth = 7; g.strokeStyle = "#20131f"; const row = (H - base) / f;
  for (let y = 0; y < f; y++) for (let x = 0; x < 3; x++) { const X = 50 + x * 148, Y = 24 + y * row, hh = row * 0.62; g.fillStyle = r() > 0.75 ? "#ffe59a" : "#6fb3cf"; g.fillRect(X, Y, 112, hh); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(X + 10, Y + 8, 28, hh - 16); g.strokeRect(X, Y, 112, hh); g.beginPath(); g.moveTo(X + 56, Y); g.lineTo(X + 56, Y + hh); g.stroke(); g.fillStyle = "#fff6e4"; g.fillRect(X - 8, Y + hh, 128, 12); g.strokeRect(X - 8, Y + hh, 128, 12); }
  const Y = H - base; g.fillStyle = "#5d6b78"; g.fillRect(40, Y + base * 0.26, 432, base); for (let i = 0; i < 14; i++) { g.strokeStyle = "rgba(20,10,30,.35)"; g.lineWidth = 3; g.beginPath(); g.moveTo(40, Y + base * 0.26 + i * 14); g.lineTo(472, Y + base * 0.26 + i * 14); g.stroke(); }
  g.strokeStyle = "#20131f"; g.lineWidth = 8; g.strokeRect(40, Y + base * 0.26, 432, base);
});
const shop = (col: string, w: number, h: number, d: number, seed: number): Gr => {
  const front = toon("#ffffff", facade(col, w, h, seed)), side = toon(col), b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, side]); b.castShadow = b.receiveShadow = true;
  const aw = ["#e2453c", "#2f9e6b", "#3a78d8", "#f0862e"][seed % 4]; return G(S(b, 0, h / 2, 0), S(B(w + 0.16, 0.18, d + 0.16, "#fff3dd", 0.03), 0, h + 0.05, 0), S(rot(B(w - 0.2, 0.07, 0.95, aw, 0.02), 0.3), 0, 1.52, d / 2 + 0.42));
};
const PAL = { day: { top: "#2f8fe6", low: "#cfeeff", sun: "#fff1d6", sunI: 2.7, amb: "#b9c8ff", ambI: 1.35, card: "#ffffff" }, sunset: { top: "#6a4bb0", low: "#ffb36b", sun: "#ffb066", sunI: 2.9, amb: "#b590e0", ambI: 1.25, card: "#ffdcc0" }, night: { top: "#0c1238", low: "#33418a", sun: "#d3dbff", sunI: 2.0, amb: "#9da8ea", ambI: 1.5, card: "#b9c2ee" },  space: { top: "#0b0a2a", low: "#2b1a5e", sun: "#fff4e0", sunI: 2.6, amb: "#a9a2f0", ambI: 1.5, card: "#fbf6ff" } } as const;
const SOFT = { day: { top: "#7cc4ff", low: "#fdf1e2", sun: "#fff0d8", sunI: 2.5, amb: "#dfeaff", ambI: 0.55 }, sunset: { top: "#9d8bea", low: "#ffc7a0", sun: "#ffc48a", sunI: 2.7, amb: "#e3c6ff", ambI: 0.55 }, night: { top: "#28306e", low: "#8a80d0", sun: "#cfd8ff", sunI: 1.5, amb: "#8f9bea", ambI: 0.6 }, space: { top: "#231f5c", low: "#6a58b8", sun: "#fff4e4", sunI: 2.5, amb: "#c7bcff", ambI: 0.5 } } as const;
export const boxTint = (s: Scene) => { const p = SOFT[s.set === "space" ? "space" : s.time ?? "day"]; return s.time === "night" && s.set !== "space" ? { top: "#c4cdff", side: "#6f79c8", floor: "#6b6bb0" } : { top: p.sun, side: s.set === "space" ? "#8d7fe0" : p.top, floor: p.low }; };
/** distance haze in the soft look: hides the horizon of a studio, gives streets and fields depth */
export const haze = (s: Scene) => { if (s.background) return null; const set = s.set ?? "studio"; if (set === "studio") return new THREE.Fog(milky(s.color ?? "#ffcf8f").lerp(new THREE.Color("#fff"), 0.45), 10, 34); return set === "street" || set === "field" ? new THREE.Fog(SOFT[s.time ?? "day"].low, 22, 120) : null; };
export type Look = { light: THREE.Color; sun: THREE.DirectionalLight };

export const makeSet = (s: Scene, root: THREE.Group): Look => {
  const set = s.set ?? "studio", P = PAL[set === "space" ? "space" : s.time ?? "day"], studio = set === "studio", indoor = set === "room";
  const sky = (top: string, low: string) => { const g = new THREE.SphereGeometry(140, 32, 24), c = new Float32Array(g.attributes.position.count * 3), a = new THREE.Color(low), b = new THREE.Color(top), q = new THREE.Color(); for (let i = 0; i < c.length / 3; i++) { q.copy(a).lerp(b, Math.min(1, Math.max(0, g.attributes.position.getY(i) / 80))); q.toArray(c, i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.layers.set(NOINK); m.renderOrder = -10; root.add(m); };
  const ground = (t: THREE.Texture | null, c: string, n = 1, size = 200) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), toon(c, t ? rep(t, n, n) : undefined)); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; root.add(m); return m; };
  const plate = (w: number, d: number, x: number, z: number, y: number, m: THREE.Material) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), m); q.receiveShadow = true; root.add(S(q, x, y - 0.1, z)); };
  const clouds = (n: number) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: cloudHD(i % 4), transparent: true, depthWrite: false, color: P.card, fog: false })); const a = -2.6 + (i / n) * 5.2; S(m, Math.sin(a) * 90, 24 + hash(i) * 26, -Math.cos(a) * 90); m.lookAt(0, 10, 0); m.layers.set(NOINK); m.renderOrder = -9; root.add(m); } };
  const stars = () => { const g = new THREE.BufferGeometry(), v: number[] = []; for (let i = 0; i < 700; i++) { const a = hash(i) * 6.283, y = (set === "space" ? 2 : 1) * hash(i + 999) - (set === "space" ? 1 : 0), r = Math.sqrt(1 - Math.min(1, y * y)); v.push(Math.cos(a) * r * 130, y * 130, Math.sin(a) * r * 130); } g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: "#fff", size: 0.7, fog: false, depthWrite: false, transparent: true })); p.layers.set(NOINK); p.renderOrder = -9; root.add(p); };
  const soft = isSoft(), Q = SOFT[set === "space" ? "space" : s.time ?? "day"];
  if (s.background) { const t = picture(s.background), i = t.image as HTMLImageElement, m = new THREE.Mesh(new THREE.PlaneGeometry((40 * i.width) / i.height, 40), new THREE.MeshBasicMaterial({ map: t, depthWrite: false, fog: false })); m.layers.set(NOINK); m.renderOrder = -10; root.add(S(m, 0, 11, -28)); ground(null, s.color ?? "#d8cdbd"); }
  else if (soft) { const c = s.color ?? "#ffcf8f"; if (studio) sky("#" + milky(c).getHexString(), "#" + milky(c).lerp(new THREE.Color("#fff"), 0.45).getHexString()); else if (!indoor) sky(Q.top, Q.low); softSet(s, root); }
  else if (studio) { const c = s.color ?? "#ffb84d"; sky(c, "#" + new THREE.Color(c).lerp(new THREE.Color("#fff"), 0.35).getHexString()); ground(null, c); }
  else if (set === "space") { sky("#0b0a2a", "#2b1a5e"); stars(); const g = mesh(new THREE.SphereGeometry(30, 64, 48), s.color ?? "#c9c2d8"); root.add(S(g, 0, -30, 0)); for (let i = 0; i < 16; i++) { const a = hash(i) * 6.28, r = 3 + hash(i + 40) * 10, k = 0.3 + hash(i + 80); root.add(S(rot(C(k, k * 1.1, 0.12, "#a59dba"), 0, 0, 0), Math.cos(a) * r, Math.sqrt(900 - r * r) - 30, Math.sin(a) * r)); } root.add(S(O(5, "#5aa9e6"), 24, 26, -70)); }
  else if (indoor) { const wall = s.color ?? "#f0b27a"; ground(planks(), "#e2b07c", 40); for (const [w, x, z, r] of [[12, 0, -4, 0], [12, -5, 0, Math.PI / 2], [12, 5, 0, -Math.PI / 2]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 5.5), toon(wall)); m.receiveShadow = true; root.add(S(rot(m, 0, r), x, 2.75, z), S(rot(B(w, 0.25, 0.1, "#fff3dd"), 0, r), x, 0.12, z + (r ? 0 : 0.05))); } root.add(S(B(2.3, 1.9, 0.12, "#fff3dd"), -1.9, 2.5, -3.95), S(new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshBasicMaterial({ color: P.low })), -1.9, 2.5, -3.87), S(B(0.08, 1.6, 0.05, "#fff3dd"), -1.9, 2.5, -3.84), S(B(1.6, 0.1, 0.4, "#9a5f34"), 2.2, 2.2, -3.75)); ["#e2453c", "#3a78d8", "#2f9e6b", "#ffcb3d"].forEach((c, i) => root.add(S(B(0.16, 0.5 + hash(i) * 0.15, 0.28, c, 0.01), 1.7 + i * 0.2, 2.52, -3.74))); const rug = C(1.9, 1.9, 0.03, "#c8525c", 48); root.add(S(rug, 0, 0.015, 0.2)); }
  else {
    sky(P.top, P.low); s.time === "night" ? stars() : clouds(9);
    if (set === "beach") { ground(null, "#f4dba0"); const w = new THREE.Mesh(new THREE.PlaneGeometry(300, 120), toon("#58c4e6", rep(water(), 26, 11))); root.add(S(rot(w, -Math.PI / 2), 0, 0.04, -68)); const foam = new THREE.Mesh(new THREE.PlaneGeometry(300, 0.7), new THREE.MeshBasicMaterial({ color: P.card })); root.add(S(rot(foam, -Math.PI / 2), 0, 0.05, -8.1)); for (const [x, z] of [[-4.2, -4], [5, -5.5], [-8, -6]]) root.add(S(rot(palm(), 0, x), x, 0, z)); for (let i = 0; i < 3; i++) { const h = O(6 + i * 2, "#5f9e7d"); h.scale.y = 0.7; root.add(S(h, -40 + i * 34, 0, -100)); } }
    else {
      ground(grass(), "#8fd069", 60);
      if (set === "street") {
        plate(6.4, 120, 0, -30, 0.02, toon("#6d6a78")); for (let i = 0; i < 26; i++) plate(0.14, 1.4, 0, 8 - i * 3.6, 0.028, toon("#fff3dd"));
        for (const x of [-4.7, 4.7]) plate(3, 120, x, -30, 0.14, toon("#d8cfc4", rep(cobble(), 2, 60)));
        const cols = ["#f6c66b", "#ef8f7a", "#8fcfc0", "#f3e2bd", "#c7a4e0", "#8fb8ea"]; for (const sd of [-1, 1]) for (let i = 0; i < 12; i++) { const k = i * 2 + (sd > 0 ? 1 : 0), w = 3.6, h = 3.2 + Math.floor(hash(k + 5) * 3) * 1.5; root.add(S(rot(shop(cols[Math.floor(hash(k) * 6)], w, h, 3, k), 0, (-sd * Math.PI) / 2), sd * 7.7, 0, 3 - i * 3.75)); }
        root.add(S(shop("#ef8f7a", 7, 7.7, 3, 2), -4, 0, -46), S(shop("#8fcfc0", 7, 9.2, 3, 3), 3.4, 0, -46));
        for (const x of [-3.5, 3.5]) for (let i = 0; i < 6; i++) { const z = 1 - i * 8; root.add(S(C(0.07, 0.09, 5.4, "#7d6a5c", 10), x, 2.7, z), S(B(1.1, 0.09, 0.09, "#7d6a5c", 0), x, 5, z)); }
        for (const x of [-3.9, -3.1, 3.1, 3.9]) { const v: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const u = i / 8; v.push(new THREE.Vector3(x, 5.05 - 0.5 * Math.sin((u % 1) * Math.PI), 1 - u * 8)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 80, 0.018, 5), toon("#20131f")); root.add(m); }
      } else { for (let i = 0; i < 26; i++) { const a = (hash(i) - 0.5) * 3.4, r = 9 + hash(i + 50) * 26; root.add(S(tree(), Math.sin(a) * r, 0, -Math.cos(a) * r)); } for (let i = 0; i < 5; i++) { const h = O(16, "#7cc05f"); h.scale.y = 0.45; root.add(S(h, -60 + i * 30, -1, -80 - hash(i) * 10)); } for (let i = 0; i < 40; i++) { const a = hash(i + 200) * 6.28, r = 2.2 + hash(i + 300) * 9; root.add(S(O(0.06, ["#ff7d86", "#fff", "#ffd23f"][i % 3]), Math.cos(a) * r, 0.12, Math.sin(a) * r)); } }
    }
  }
  const sun = new THREE.DirectionalLight(soft ? Q.sun : P.sun, soft ? Q.sunI : studio ? 2.2 : P.sunI); if (soft) { sun.shadow.radius = 5; sun.shadow.blurSamples = 8; } sun.position.set(5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.setScalar(soft ? 1024 : 2048); const c = sun.shadow.camera; c.left = c.bottom = -11; c.right = c.top = 11; c.near = 0.5; c.far = 50; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  root.add(sun, sun.target, new THREE.HemisphereLight(soft ? Q.amb : P.amb, soft ? "#ffd9c4" : indoor ? "#d9a67a" : "#8d86a8", soft ? Q.ambI : studio || indoor ? 1.7 : P.ambI));
  return { light: new THREE.Color(P.card), sun };
};
export { brick };
