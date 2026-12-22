// One face painter for both character styles, so a cast can mix them. Units: the head is about 100 wide, centre (0, 0).
import type { Mood } from "./types";
export type FaceState = { mood: Mood; open: number; shape: string; blink: number; look: number; laugh: number; glasses?: boolean; mustache?: boolean; ink: string; mouthOnly?: boolean };
type G = CanvasRenderingContext2D;
const line = (g: G, pts: number[], w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); pts.length === 6 ? g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]) : g.lineTo(pts[2], pts[3]); g.stroke(); };
const oval = (g: G, x: number, y: number, a: number, b: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), 0, 0, 7); g.fill(); };

export const drawFace = (g: G, f: FaceState) => {
  g.save(); g.lineCap = g.lineJoin = "round"; g.strokeStyle = f.ink;
  const m = f.laugh > 0.3 ? "happy" : f.mood, lx = f.look * 4;
  // eyes: tall ovals with a catch-light; the lids and brows carry the mood
  if (!f.mouthOnly) for (const s of [-1, 1]) {
    const x = s * 19 + lx, y = -2;
    if (f.laugh > 0.3) line(g, [x - 8, y + 3, x, y - 9, x + 8, y + 3], 4.5);
    else if (f.blink > 0.5 || m === "sleepy") line(g, [x - 7, y + 1, x, y + 5, x + 7, y + 1], 4);
    else if (m === "shock") { oval(g, x, y, 11.5, 13.5, f.ink); oval(g, x, y, 8.6, 10.6, "#fff"); oval(g, x + f.look * 2, y, 3.6, 4.2, f.ink); }
    else if (m === "love") { g.fillStyle = "#ee3f62"; g.beginPath(); g.moveTo(x, y + 9); g.bezierCurveTo(x - 18, y - 4, x - 7, y - 14, x, y - 5); g.bezierCurveTo(x + 7, y - 14, x + 18, y - 4, x, y + 9); g.fill(); }
    else { const h = m === "smug" ? 5.5 : 9.5; oval(g, x, y, 6.2, h, f.ink); oval(g, x + 2, y - h * 0.42, 2, 2.4, "#fff"); if (m === "smug") line(g, [x - 8, y - 5, x + 8, y - 5], 4); }
    const b = y - 19, k = m === "angry" ? [6, -3] : m === "worried" || m === "sad" ? [-5, 4] : m === "shock" ? [-7, -7] : m === "smug" && s > 0 ? [-6, -4] : [0, 0];
    if (m !== "neutral" || f.blink < 0.5) line(g, [x - s * 9, b + k[0], x, b - 3 + (k[0] + k[1]) / 2, x + s * 9, b + k[1]], m === "angry" ? 5.5 : 4);
  }
  if (!f.mouthOnly && (m === "love" || m === "happy")) { g.globalAlpha = 0.35; oval(g, -34 + lx, 13, 7, 4.5, "#ff5a6e"); oval(g, 34 + lx, 13, 7, 4.5, "#ff5a6e"); g.globalAlpha = 1; }
  if (!f.mouthOnly && m === "worried") { oval(g, 41, -14, 4, 6, "#7fd0ff"); }
  if (f.glasses) { g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 19 + lx, -1, 15, 14, 0, 0, 7); g.stroke(); } line(g, [-4 + lx, -2, 4 + lx, -2], 4); }
  // mouth: loudness opens it, the vowel shapes it, the mood bends it when it is shut
  const my = 24, x = lx * 1.2, o = f.laugh > 0.3 ? Math.max(6, f.open) : f.open;
  if (o >= 1 && f.shape !== "M") {
    const w = (f.shape === "O" ? 6.5 : f.shape === "E" ? 15 : 11.5) + o * 0.3, h = (f.shape === "O" ? 3.5 : f.shape === "E" ? 2 : 3) + o * (f.shape === "E" ? 0.8 : 1.35), up = m === "happy" || f.laugh > 0.3 ? h * 0.5 : 0;
    const P = new Path2D();
    if (f.shape === "O") P.ellipse(x, my, w, h, 0, 0, 7);
    else { P.moveTo(x - w, my - up); P.quadraticCurveTo(x, my - h * 0.9 + up, x + w, my - up); P.quadraticCurveTo(x + w * 0.8, my + h * 1.5, x, my + h * 1.5); P.quadraticCurveTo(x - w * 0.8, my + h * 1.5, x - w, my - up); }
    P.closePath(); g.fillStyle = "#5b1326"; g.fill(P); g.save(); g.clip(P);
    if (f.shape !== "O") { g.fillStyle = "#fff"; g.fillRect(x - w, my - h - 3, w * 2, h * 0.45 + 4); }
    oval(g, x, my + h * 1.45, w * 0.62, h * 0.7, "#ff7d86"); g.restore(); g.lineWidth = 3.6; g.strokeStyle = f.ink; g.stroke(P);
  } else if (f.shape === "M" && o >= 1) line(g, [x - 9, my, x, my + 1.5, x + 9, my], 4);
  else if (m === "happy" || m === "love") line(g, [x - 13, my - 3, x, my + 11, x + 13, my - 3], 4.2);
  else if (m === "sad" || m === "worried") line(g, [x - 10, my + 5, x, my - 6, x + 10, my + 5], 4.2);
  else if (m === "angry") line(g, [x - 11, my + 4, x, my - 3, x + 11, my + 4], 4.8);
  else if (m === "shock") oval(g, x, my + 2, 5.5, 7.5, "#5b1326");
  else if (m === "smug") line(g, [x - 8, my + 2, x + 4, my + 5, x + 14, my - 5], 4.2);
  else line(g, [x - 8, my, x, my + 4, x + 8, my], 4);
  if (f.mustache) { g.fillStyle = f.ink; g.beginPath(); g.moveTo(lx, 13); g.quadraticCurveTo(lx - 12, 7, lx - 21, 17); g.quadraticCurveTo(lx - 8, 21, lx, 16); g.quadraticCurveTo(lx + 8, 21, lx + 21, 17); g.quadraticCurveTo(lx + 12, 7, lx, 13); g.fill(); }
  g.restore();
};
