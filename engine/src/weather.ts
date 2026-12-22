// Things in the air. One instanced mesh per kind, positions worked out from the time alone.
import * as THREE from "three";
import { milky } from "./mat";
import { hash } from "./motion";
import type { Weather } from "./types";
import { NOINK } from "./vendor/ink";

type W = { n: number; geo: () => THREE.BufferGeometry; col: string[]; fall: number; sway: number; size: number; spin: number; streak?: boolean; up?: boolean; glow?: boolean; o: number };
export const WEATHER: Record<string, W> = {
  rain: { n: 900, geo: () => new THREE.BoxGeometry(0.012, 0.5, 0.012), col: ["#cfe6ff"], fall: 13, sway: 0, size: 1, spin: 0, streak: true, o: 0.55 },
  snow: { n: 700, geo: () => new THREE.IcosahedronGeometry(0.035, 1), col: ["#ffffff"], fall: 0.95, sway: 0.5, size: 1, spin: 0, o: 0.89 },
  leaves: { n: 110, geo: () => { const g = new THREE.SphereGeometry(0.1, 8, 5); g.scale(1, 0.08, 0.55); return g; }, col: ["#ff9f5c", "#ffcf4d", "#e2683f", "#c9d06a"], fall: 0.9, sway: 1.3, size: 1, spin: 2.6, o: 1 },
  petals: { n: 150, geo: () => { const g = new THREE.SphereGeometry(0.065, 8, 5); g.scale(1, 0.1, 0.7); return g; }, col: ["#ffb3c7", "#ffd9e4", "#ff9fb8"], fall: 0.6, sway: 1.2, size: 1, spin: 2.2, o: 1 },
  dust: { n: 260, geo: () => new THREE.IcosahedronGeometry(0.012, 0), col: ["#fff3d6"], fall: 0.05, sway: 0.5, size: 1, spin: 0, glow: true, o: 0.6 },
  embers: { n: 220, geo: () => new THREE.IcosahedronGeometry(0.02, 0), col: ["#ffb02e", "#ff6a2a", "#ffe08a"], fall: 1.1, sway: 0.8, size: 1, spin: 0, up: true, glow: true, o: 1 },
  fireflies: { n: 70, geo: () => new THREE.IcosahedronGeometry(0.032, 1), col: ["#e8ff8a", "#fff3a0"], fall: 0.04, sway: 1.5, size: 1, spin: 0, glow: true, o: 1 },
  bubbles: { n: 90, geo: () => new THREE.SphereGeometry(0.07, 16, 12), col: ["#dff6ff"], fall: 0.8, sway: 0.4, size: 1, spin: 0, up: true, o: 0.45 },
  ash: { n: 300, geo: () => new THREE.IcosahedronGeometry(0.024, 0), col: ["#8a8390", "#b5aeb8"], fall: 0.5, sway: 0.7, size: 1, spin: 1, o: 0.9 },
  money: { n: 70, geo: () => new THREE.BoxGeometry(0.3, 0.008, 0.15), col: ["#7fcf9a", "#a5e0b6"], fall: 1.3, sway: 1, size: 1, spin: 3, o: 1 },
  stars: { n: 90, geo: () => new THREE.OctahedronGeometry(0.05), col: ["#fff3b0", "#ffffff"], fall: 0.25, sway: 0.3, size: 1, spin: 1.5, glow: true, o: 1 },
};
export class Air {
  root = new THREE.Group(); private list: { w: Weather; d: W; m: THREE.InstancedMesh; n: number }[] = [];
  constructor(ws: Weather[]) { for (const w of ws) { const d = WEATHER[w.kind]; if (!d) continue; const n = Math.min(2500, Math.round(d.n * (w.amount ?? 1))), mat = d.glow || d.streak || d.o < 0.9 ? new THREE.MeshBasicMaterial({ transparent: true, opacity: d.o, depthWrite: false, toneMapped: true }) : new THREE.MeshLambertMaterial(), m = new THREE.InstancedMesh(d.geo(), mat, n); m.frustumCulled = false; if (d.glow || d.streak || d.o < 0.9) m.layers.set(NOINK); const q = w.color ? [w.color] : d.col; for (let i = 0; i < n; i++) { const c = milky(q[i % q.length]); m.setColorAt(i, d.glow ? c.multiplyScalar(1.7) : c); } this.root.add(m); this.list.push({ w, d, m, n }); } }
  update(t: number, cam: THREE.Vector3, focus: THREE.Vector3) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), c = cam.clone().lerp(focus, 0.55);
    for (const { w, d, m, n } of this.list) {
      const on = t >= (w.at ?? 0) && t < (w.until ?? 1e9); m.visible = on; if (!on) continue; const wind = w.wind ?? 0, box = d.streak ? [13, 9, 13] : [11, 7, 11];
      for (let i = 0; i < n; i++) {
        const a = hash(i), b = hash(i + 3000), e = hash(i + 6000), sp = d.fall * (0.75 + 0.5 * hash(i + 9000)), y0 = b * box[1] + (d.up ? 1 : -1) * t * sp, y = ((y0 % box[1]) + box[1]) % box[1], wrap = (v: number, s: number, o: number) => o + ((((v - o) % s) + s * 1.5) % s) - s / 2, sw = Math.sin(t * (0.7 + a) + i) * d.sway * 0.4;
        P.set(wrap(a * box[0] + wind * t * (d.streak ? 5 : 1.6) + sw, box[0], c.x), Math.max(0, c.y - 3.2) + y, wrap(e * box[2] + Math.cos(t * (0.5 + b) + i) * d.sway * 0.3, box[2], c.z)); E.set(d.spin * t * (0.5 + a) + i, d.spin * t * (0.4 + b), d.streak ? wind * 0.32 : i); if (d.streak) { E.x = 0; E.y = 0; } Q.setFromEuler(E);
        const tw = w.kind === "fireflies" ? Math.max(0.02, Math.sin(t * (1 + a * 1.5) + i * 7)) : 1; S.setScalar((w.size ?? 1) * (0.6 + 0.8 * b) * tw); if (d.streak) S.set(1, 0.7 + b * 0.6, 1); S.multiplyScalar(Math.min(1, Math.max(0, (P.distanceTo(cam) - 1.2) / 1.2)) || 1e-6); /* nothing right against the lens */ M.compose(P, Q, S); m.setMatrixAt(i, M);
      } m.instanceMatrix.needsUpdate = true;
    }
  }
}
