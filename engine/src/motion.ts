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
  legs: number; stride: number; armL: number; armR: number; elbow: number; headTilt: number; headY: number; fwdL: number; fwdR: number; bendL: number; bendR: number; handL: string; handR: string; sit: number; crouch: number; lie: number; mood?: Mood; laugh: number; gone: number; look?: number; reach?: { to: string; k: number; v?: [number, number, number] }; up?: { k: number; l: boolean; y: number };
};
export const DUR: Record<string, number> = { walk: 1.6, run: 1, move: 1, fly: 1.4, jump: 0.55, spin: 0.6, shake: 0.5, grow: 0.5, fall: 0.6, float: 99, explode: 0.1, turn: 0.35,
  wave: 1.4, point: 1.3, cheer: 1.4, laugh: 1.4, nod: 0.8, no: 0.9, think: 1.6, dance: 2.4, show: 0.3, hide: 0.2,
  sit: 99, sleep: 99, lie: 99, stand: 0.4, clap: 1.5, shrug: 1, facepalm: 1.4, push: 1.6, pull: 1.6, salute: 1.2, bow: 1.1, crouch: 1.4, climb: 2, swim: 3, type: 2.4, drive: 3, stomp: 1.2, tremble: 1.4, faint: 0.8, punch: 0.45, kick: 0.6, throw: 0.7, pick: 0.6, drop: 0.35, catch: 0.5, eat: 1.6, drink: 1.5, call: 2.2, sneak: 2.2, hop: 1.2, roll: 1.2, wobble: 0.9, flip: 0.75, slide: 0.8, swing: 99, circle: 4, bounce: 1.6, pulse: 1, hero: 1.6, thumbsup: 1.3, peace: 1.3, stop: 1.2, beckon: 1.2, count: 1.4, pray: 1.6, cross: 1.8, hips: 1.8, scratch: 1.4, look: 1.2, squash: 0.4, stretch: 0.5, tip: 0.8, sway: 99, rise: 1.2, hand: 1.2, blowup: 0.5 };
export const durOf = (d: Do) => d.dur ?? DUR[d.act] ?? 1;

const hand = (p: Pose, env: number, l: string, r: string) => { if (env > 0.35) { if (l) p.handL = l; if (r) p.handR = r; } };
const reach = (p: Pose, env: number, to: string) => { if (env > 0.01) p.reach = { to, k: smooth(env) }; };

export const poseAt = (acts: Do[], t: number, at: number[] = [0, 0], face = 0, seed = 0): Pose => {
  const start = at.length === 3 ? at : [at[0] ?? 0, 0, at[1] ?? 0];
  const p: Pose = { x: start[0], y: start[1], z: start[2], rot: face, tiltX: 0, tiltZ: 0, scale: 1, squash: 0, visible: acts.find((d) => d.act === "show" || d.act === "hide")?.act !== "show",
    legs: 0, stride: 0, armL: 0, armR: 0, elbow: 0, headTilt: 0, headY: 0, fwdL: 0, fwdR: 0, bendL: 0, bendR: 0, handL: "relax", handR: "relax", sit: 0, crouch: 0, lie: 0, laugh: 0, gone: -1 };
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
      case "wave": hand(p, env, "", "open"); if (env > 0.01) p.up = { k: smooth(env), l: false, y: 1.2 + 0.09 * Math.sin(u0 * 13) }; p.armR += env * (2.5 + 0.35 * Math.sin(u0 * 13)); p.elbow += env * 0.3; p.headTilt += env * 0.1; break;
      case "point": { p.armR += env * 1.55; p.tiltX += env * 0.08; hand(p, env, "", "point"); if (d.what && env > 0.01) p.reach = { to: "@" + d.what, k: smooth(env) }; break; }
      case "cheer": hand(p, env, "fist", "fist"); if (env > 0.01) p.up = { k: smooth(env), l: true, y: 1.36 + 0.07 * Math.sin(u0 * 14) }; p.armL += env * (2.6 + 0.2 * Math.sin(u0 * 14)); p.armR += env * (2.6 + 0.2 * Math.cos(u0 * 14)); p.y += env * Math.abs(Math.sin(u0 * 9)) * 0.16; break;
      case "laugh": p.laugh = Math.max(p.laugh, env); p.squash += env * 0.07 * Math.sin(u0 * 24); p.tiltX -= env * 0.12; break;
      case "nod": p.headY -= env * 0.07 * (0.5 + 0.5 * Math.sin(u0 * 15)); break;
      case "no": p.headTilt += env * 0.16 * Math.sin(u0 * 15); break;
      case "think": p.armR += env * 2.0; p.elbow += env * 1.5; p.headTilt += env * 0.14; reach(p, env, "chin"); break;
      // ---- hands and arms
      case "clap": { const c = 0.5 + 0.5 * Math.sin(u0 * 15); p.fwdL += env * 1.25; p.fwdR += env * 1.25; p.bendL += env * (0.5 + c * 0.35); p.bendR += env * (0.5 + c * 0.35); hand(p, env, "open", "open"); p.headY -= env * 0.02 * c; break; }
      case "shrug": p.armL += env * 0.75; p.armR += env * 0.75; p.bendL += env * 1.1; p.bendR += env * 1.1; p.headTilt += env * 0.16; p.squash -= env * 0.035; hand(p, env, "open", "open"); break;
      case "facepalm": p.fwdR += env * 2.15; p.bendR += env * 1.5; p.headY -= env * 0.09; p.headTilt += env * 0.05 * Math.sin(u0 * 9); hand(p, env, "", "open"); reach(p, env, "face"); break;
      case "salute": p.armR += env * 1.75; p.bendR += env * 1.9; hand(p, env, "", "open"); reach(p, env, "brow"); break;
      case "thumbsup": p.fwdR += env * 1.35; p.bendR += env * 0.25; hand(p, env, "", "thumb"); p.headY -= env * 0.02 * Math.sin(u0 * 12); break;
      case "peace": p.fwdR += env * 2.1; p.bendR += env * 0.7; hand(p, env, "", "peace"); p.headTilt += env * 0.14; break;
      case "stop": p.fwdR += env * 1.6; hand(p, env, "", "open"); break;
      case "beckon": p.fwdR += env * 1.5; p.bendR += env * (0.8 + 0.5 * Math.sin(u0 * 11)); hand(p, env, "", "open"); break;
      case "count": p.fwdR += env * 1.9; p.bendR += env * 0.6; hand(p, env, "", ["point", "peace", "three", "open"][Math.min(3, Math.floor(u * (d.k ?? 3)))]); break;
      case "pray": p.fwdL += env * 1.5; p.fwdR += env * 1.5; p.bendL += env * 0.95; p.bendR += env * 0.95; hand(p, env, "open", "open"); p.tiltX += env * 0.24; p.headY -= env * 0.05; break;                                  // the Thai wai
      case "cross": p.fwdL += env * 0.95; p.fwdR += env * 0.95; p.bendL += env * 1.45; p.bendR += env * 1.45; hand(p, env, "fist", "fist"); break;
      case "hips": p.armL += env * 0.55; p.armR += env * 0.55; p.bendL += env * -1.5; p.bendR += env * -1.5; hand(p, env, "fist", "fist"); break;
      case "scratch": p.armR += env * 2.35; p.bendR += env * (1.25 + 0.2 * Math.sin(u0 * 26)); p.headTilt -= env * 0.12; reach(p, env, "top"); break;
      case "hero": if (env > 0.01) p.up = { k: smooth(env), l: false, y: 1.62 }; p.armL += env * 0.6; p.bendL += env * -1.5; p.armR += env * 2.95; hand(p, env, "fist", "fist"); p.headY += env * 0.03; break;
      case "hand": hand(p, env, d.what ?? "open", d.what ?? "open"); p.fwdR += env * 1.6; break;
      case "push": p.fwdL += env * 1.5; p.fwdR += env * 1.5; p.tiltX += env * 0.32; hand(p, env, "open", "open"); p.legs += u0 * 7; p.stride = Math.max(p.stride, env * 0.35); p.x += env * 0.02 * Math.sin(u0 * 20); break;
      case "pull": p.fwdL += env * 1.4; p.fwdR += env * 1.4; p.bendL += env * 0.4; p.bendR += env * 0.4; p.tiltX -= env * 0.3; hand(p, env, "fist", "fist"); break;
      case "punch": { const w = u < 0.35 ? -smooth(u / 0.35) * 0.6 : lerp(-0.6, 1, 1 - (1 - (u - 0.35) / 0.65) ** 3); if (on) { p.fwdR += Math.max(0.2, 1.55 * Math.abs(w)); p.bendR += w < 0 ? 1.5 : 0; p.rot -= w * 24; p.tiltX += Math.max(0, w) * 0.2; hand(p, 1, "fist", "fist"); } break; }
      case "kick": if (on) { const w = Math.sin(u * Math.PI); p.legs = -Math.PI / 2; p.stride = Math.max(p.stride, w * 1.35); p.tiltX -= w * 0.25; p.armL += w * 0.9; p.armR += w * 0.6; } break;
      case "throw": if (on) { const w = u < 0.45 ? smooth(u / 0.45) : 1 - smooth((u - 0.45) / 0.2); p.armR += w * 2.3; p.fwdR += u > 0.45 ? smooth((u - 0.45) / 0.15) * (1 - smooth((u - 0.75) / 0.25)) * 1.5 : 0; p.bendR += w * 1.1; p.tiltX += u > 0.45 ? 0.24 * Math.sin(((u - 0.45) / 0.55) * Math.PI) : -0.2 * w; } break;
      case "pick": p.tiltX += env * 0.55; p.fwdL += env * 1.1; p.fwdR += env * 1.1; p.crouch = Math.max(p.crouch, env * 0.6); break;
      case "drop": p.fwdL += env * 1.1; p.fwdR += env * 1.1; hand(p, env, "open", "open"); break;
      case "catch": p.armL += env * 0.9; p.armR += env * 0.9; p.fwdL += env * 1.1; p.fwdR += env * 1.1; hand(p, env, "open", "open"); break;
      case "eat": case "drink": { const c = d.act === "eat" ? 0.5 + 0.5 * Math.sin(u0 * 8) : smooth(u * 3); p.fwdR += env * (1.45 + 0.65 * c); p.bendR += env * (0.8 + 0.65 * c); hand(p, env, "", "hold"); reach(p, env * (0.35 + 0.65 * c), "mouth"); if (d.act === "drink") p.headY += env * 0.05 * c; break; }
      case "call": p.armR += env * 1.55; p.bendR += env * 2.1; p.headTilt += env * 0.14; hand(p, env, "", "fist"); reach(p, env, "ear"); break;
      case "type": p.fwdL += env * (1.05 + 0.06 * Math.sin(u0 * 27)); p.fwdR += env * (1.05 + 0.06 * Math.sin(u0 * 31 + 1)); p.bendL += env * 0.35; p.bendR += env * 0.35; p.headY -= env * 0.05; break;
      case "drive": p.fwdL += env * (1.3 + 0.15 * Math.sin(u0 * 2.6)); p.fwdR += env * (1.3 - 0.15 * Math.sin(u0 * 2.6)); hand(p, env, "fist", "fist"); p.y += env * 0.012 * Math.sin(u0 * 29); break;
      // ---- whole body
      case "sit": p.sit = Math.max(p.sit, smooth(u0 / 0.35) * (on ? 1 : 0)); break;
      case "stand": p.sit *= 1 - smooth(u); p.lie *= 1 - smooth(u); break;
      case "sleep": case "lie": p.lie = Math.max(p.lie, smooth(u0 / 0.6)); if (d.act === "sleep") p.mood = "sleepy"; p.squash += 0.02 * Math.sin(u0 * 1.8); break;
      case "faint": { const e = u * u; p.lie = Math.max(p.lie, e); if (u0 > D && u0 < D + 0.25) p.squash += 0.16 * Math.sin(((u0 - D) / 0.25) * Math.PI); break; }
      case "bow": p.tiltX += env * 0.75; break;
      case "crouch": p.crouch = Math.max(p.crouch, env); break;
      case "sneak": { const to = d.to ?? [p.x, p.z], dx = to[0] - p.x, dz = to[to.length - 1] - p.z; if (on) { p.rot = (Math.atan2(dx, dz) * 180) / Math.PI; p.legs = u0 * 5.5; p.stride = env * 0.7; p.crouch = Math.max(p.crouch, env * 0.55); p.fwdL += env * 1.15; p.fwdR += env * 1.15; p.bendL += env * 0.5; p.bendR += env * 0.5; p.tiltX += env * 0.26; } p.x += dx * u; p.z += dz * u; break; }
      case "climb": if (on) { p.fwdL += env * (2.4 + 0.5 * Math.sin(u0 * 7)); p.fwdR += env * (2.4 - 0.5 * Math.sin(u0 * 7)); p.legs = u0 * 7; p.stride = env * 0.5; } p.y += ((d.to?.[1] ?? p.y + 1.5) - p.y) * u; break;
      case "swim": if (on) { p.tiltX += env * 1.15; p.armL += env * (1.6 + Math.sin(u0 * 4.4)); p.armR += env * (1.6 + Math.sin(u0 * 4.4)); p.legs = u0 * 11; p.stride = env * 0.45; p.y += env * 0.12 * Math.sin(u0 * 4.4); } if (d.to) { const T = d.to.length === 3 ? d.to : [d.to[0], p.y, d.to[1]]; if (on) p.rot = (Math.atan2(T[0] - p.x, T[2] - p.z) * 180) / Math.PI; p.x += (T[0] - p.x) * u; p.y += (T[1] - p.y) * u; p.z += (T[2] - p.z) * u; } break;
      case "stomp": if (on) { p.legs = u0 * 14; p.stride = env * 0.75; p.y += env * 0.07 * Math.abs(Math.sin(u0 * 14)); p.bendL += env * 0.8; p.bendR += env * 0.8; hand(p, env, "fist", "fist"); } break;
      case "tremble": if (on) { p.x += env * 0.014 * Math.sin(u0 * 83); p.tiltZ += env * 0.022 * Math.sin(u0 * 71); p.fwdL += env * 0.9; p.fwdR += env * 0.9; p.bendL += env * 1.3; p.bendR += env * 1.3; } break;
      case "flip": if (on) { const w = 0.16, v = clamp((u - w) / (0.88 - w)); p.y += 4 * v * (1 - v) * (d.height ?? 1.1); p.tiltX -= smoother(v) * Math.PI * 2 * (d.k ?? 1); p.squash += u < w ? 0.2 * Math.sin((u / w) * Math.PI) : u > 0.88 ? 0.2 * Math.sin(((u - 0.88) / 0.12) * Math.PI) : 0; p.crouch = Math.max(p.crouch, Math.sin(v * Math.PI)); } break;
      case "slide": case "roll": { const to = d.to ?? [p.x + 1, p.z], dx = to[0] - p.x, dz = to[to.length - 1] - p.z, e = 1 - (1 - u) ** 2.4; if (d.act === "roll") { const r = d.height ?? 0.4, a = (Math.hypot(dx, dz) * e) / r; p.rot = (Math.atan2(dx, dz) * 180) / Math.PI; p.tiltX += a; } p.x += dx * e; p.z += dz * e; break; }
      case "look": p.look = (d.by ?? 0) / 40 * (on ? env : 0); break;
      // ---- things that are not alive can act too
      case "hop": if (on) { const v = (u0 * 2.6) % 1; p.y += env * 4 * v * (1 - v) * (d.height ?? 0.25); p.squash += env * (v < 0.12 || v > 0.9 ? 0.1 : -0.03); } break;
      case "bounce": if (on) { const q = u0 * 1.9, n = Math.floor(q), v = q - n; p.y += (d.height ?? 0.9) * 0.62 ** n * 4 * v * (1 - v); p.squash += v < 0.09 || v > 0.94 ? 0.2 * 0.7 ** n : 0; } break;
      case "wobble": p.squash += (d.k ?? 1) * 0.3 * Math.exp(-u0 * 3.6) * Math.sin(u0 * 19); break;                                  // jelly
      case "squash": p.squash += 0.42 * (d.k ?? 1) * Math.sin(u * Math.PI); break;
      case "stretch": p.squash -= 0.34 * (d.k ?? 1) * Math.sin(u * Math.PI); break;
      case "pulse": if (on) p.scale *= 1 + 0.12 * (d.k ?? 1) * env * Math.sin(u0 * 9); break;
      case "blowup": p.scale *= 1 + ((d.k ?? 1.4) - 1) * smooth(u) + (on ? 0.04 * Math.sin(u0 * 50) * u : 0); break;
      case "swing": p.tiltZ += (d.k ?? 1) * 0.5 * Math.sin(u0 * 2.6) * (on ? smooth(u0 / 0.3) : 0) ; break;
      case "sway": p.tiltZ += (d.k ?? 1) * 0.1 * Math.sin(u0 * 1.9); break;
      case "tip": p.tiltZ -= (d.k ?? 1) * (Math.PI / 2) * (1 - Math.abs(Math.cos(u * 4.2)) * (1 - u) ** 1.5) * (u >= 1 ? 1 : 1); break;
      case "circle": { const a = u0 * ((Math.PI * 2) / D) * (d.k ?? 1), r = d.height ?? 1.5; p.x += Math.sin(a) * r; p.z += (Math.cos(a) - 1) * r; p.rot = (a * 180) / Math.PI + 90; break; }
      case "rise": p.y += ((d.to?.[1] ?? 2) - p.y) * smoother(u); break;
      case "dance": if (on) { p.x += env * 0.16 * Math.sin(u0 * 7.4); p.tiltZ += env * 0.14 * Math.sin(u0 * 7.4); p.y += env * 0.09 * Math.abs(Math.sin(u0 * 7.4)); p.armL += env * (1.4 + Math.sin(u0 * 7.4)); p.armR += env * (1.4 - Math.sin(u0 * 7.4)); } break;
    }
  }
  return p;
};
