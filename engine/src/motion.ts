// Every moving thing (characters and props) shares one clock: a list of acts turned into a pose at time t.
import type { Do, Mood } from "./types";

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
export const smoother = (x: number) => { const u = clamp(x); return u * u * u * (u * (6 * u - 15) + 10); };
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** 0 -> 1 with a little overshoot */
export const pop = (x: number) => { const u = clamp(x); return 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; };
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export type Pose = {
  x: number; y: number; z: number; rot: number; tiltX: number; tiltZ: number; scale: number; squash: number; visible: boolean;
  legs: number; stride: number; armL: number; armR: number; elbow: number; headTilt: number; headY: number; mood?: Mood; laugh: number; gone: number;
};
const DUR: Record<string, number> = { walk: 1.6, run: 1, move: 1, fly: 1.4, jump: 0.55, spin: 0.6, shake: 0.5, grow: 0.5, fall: 0.6, float: 99, explode: 0.1, turn: 0.35,
  wave: 1.4, point: 1.3, cheer: 1.4, laugh: 1.4, nod: 0.8, no: 0.9, think: 1.6, dance: 2.4, show: 0.3, hide: 0.2 };
export const durOf = (d: Do) => d.dur ?? DUR[d.act] ?? 1;

export const poseAt = (acts: Do[], t: number, at: number[] = [0, 0], face = 0, seed = 0): Pose => {
  const start = at.length === 3 ? at : [at[0] ?? 0, 0, at[1] ?? 0];
  const p: Pose = { x: start[0], y: start[1], z: start[2], rot: face, tiltX: 0, tiltZ: 0, scale: 1, squash: 0, visible: acts.find((d) => d.act === "show" || d.act === "hide")?.act !== "show",
    legs: 0, stride: 0, armL: 0, armR: 0, elbow: 0, headTilt: 0, headY: 0, laugh: 0, gone: -1 };
  // restless idle: hips, head and arms on periods that never line up, so nobody freezes
  p.squash += 0.012 * Math.sin(t * 2.9 + seed); p.headTilt += 0.03 * Math.sin(t * 1.7 + seed * 2) + 0.015 * Math.sin(t * 4.1 + seed);
  p.armL += 0.06 * Math.sin(t * 2.1 + seed); p.armR += 0.06 * Math.sin(t * 2.5 + seed + 2);
  for (const d of acts) {
    const u0 = t - d.at; if (u0 < 0) break;
    const D = durOf(d), u = clamp(u0 / D), on = u0 < D, env = on ? smooth(u0 / 0.14) * smooth((D - u0) / 0.16) : 0;
    if (d.mood) p.mood = d.mood;
    switch (d.act) {
      case "walk": case "run": case "move": case "fly": {
        const to = d.to ?? [p.x, p.z], T = to.length === 3 ? to : [to[0], p.y, to[1]];
        const e = d.act === "walk" || d.act === "run" ? lerp(u, smooth(u), 0.35) : smoother(u), dx = T[0] - p.x, dz = T[2] - p.z, dist = Math.hypot(dx, dz);
        if (d.act !== "move" && on && dist > 0.05) p.rot = (Math.atan2(dx, dz) * 180) / Math.PI;
        p.x += dx * e; p.y += (T[1] - p.y) * e; p.z += dz * e;
        if (on && (d.act === "walk" || d.act === "run")) {
          const steps = (dist * e) / (d.act === "run" ? 1.15 : 0.62), a = env;
          p.legs = steps * Math.PI; p.stride = a * (d.act === "run" ? 1 : 0.6); p.y += a * Math.abs(Math.sin(steps * Math.PI)) * (d.act === "run" ? 0.13 : 0.05);
          p.tiltX += a * (d.act === "run" ? 0.2 : 0.06); p.armL += a * Math.sin(steps * Math.PI) * 0.8; p.armR -= a * Math.sin(steps * Math.PI) * 0.8;
        }
        if (on && d.act === "fly") { p.y += Math.sin(u * Math.PI) * (d.height ?? 1.2); p.tiltX += env * 0.35; }
        break;
      }
      case "jump": if (on) { const w = 0.18, v = clamp((u - w) / (0.86 - w)); p.y += 4 * v * (1 - v) * (d.height ?? 0.7); p.squash += u < w ? 0.2 * Math.sin((u / w) * Math.PI) : u > 0.86 ? 0.22 * Math.sin(((u - 0.86) / 0.14) * Math.PI) : -0.08; p.armL += env * 1.6; p.armR += env * 1.6; } break;
      case "spin": p.rot += 360 * (d.k ?? 1) * smoother(u); break;
      case "turn": p.rot = lerp(p.rot, d.by ?? 0, smoother(u)); break;
      case "shake": if (on) { p.x += Math.sin(u0 * 74) * 0.05 * (d.k ?? 1) * (1 - u); p.tiltZ += Math.sin(u0 * 61) * 0.05 * (d.k ?? 1) * (1 - u); } break;
      case "grow": p.scale *= lerp(1, d.k ?? 1.5, pop(u)); break;
      case "show": p.visible = true; p.scale *= Math.max(0.001, pop(u)); break;
      case "hide": p.scale *= Math.max(0.001, 1 - smooth(u)); if (u >= 1) p.visible = false; break;
      case "fall": { const e = u * u; p.y += ((d.to?.[1] ?? 0) - p.y) * e; p.tiltX += (d.k ?? 0) * e; if (u0 >= D && u0 < D + 0.25) p.squash += 0.3 * Math.sin(((u0 - D) / 0.25) * Math.PI); break; }
      case "float": if (on) p.y += (d.height ?? 0.25) * (Math.sin(u0 * 2.2 - Math.PI / 2) + 1) * 0.5; break;
      case "explode": p.visible = false; p.gone = u0; break;
      case "wave": p.armR += env * (2.5 + 0.35 * Math.sin(u0 * 13)); p.elbow += env * 0.3; p.headTilt += env * 0.1; break;
      case "point": p.armR += env * 1.55; p.tiltX += env * 0.08; break;
      case "cheer": p.armL += env * (2.6 + 0.2 * Math.sin(u0 * 14)); p.armR += env * (2.6 + 0.2 * Math.cos(u0 * 14)); p.y += env * Math.abs(Math.sin(u0 * 9)) * 0.16; break;
      case "laugh": p.laugh = Math.max(p.laugh, env); p.squash += env * 0.07 * Math.sin(u0 * 24); p.tiltX -= env * 0.12; break;
      case "nod": p.headY -= env * 0.07 * (0.5 + 0.5 * Math.sin(u0 * 15)); break;
      case "no": p.headTilt += env * 0.16 * Math.sin(u0 * 15); break;
      case "think": p.armR += env * 2.0; p.elbow += env * 1.5; p.headTilt += env * 0.14; break;
      case "dance": if (on) { p.x += env * 0.16 * Math.sin(u0 * 7.4); p.tiltZ += env * 0.14 * Math.sin(u0 * 7.4); p.y += env * 0.09 * Math.abs(Math.sin(u0 * 7.4)); p.armL += env * (1.4 + Math.sin(u0 * 7.4)); p.armR += env * (1.4 - Math.sin(u0 * 7.4)); } break;
    }
  }
  return p;
};
