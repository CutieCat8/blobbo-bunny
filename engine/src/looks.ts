// Every visual style in one table: which geometry, which surface, which outline, which finish.
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { Uniform } from "three";

export type Surface = "clay" | "toon" | "real" | "facet" | "paper" | "flat" | "wire" | "glow" | "brick" | "cel" | "wash";
export type LookDef = {
  geo: "clay" | "ink"; surface: Surface; cast: "soft" | "person" | "flat" | "block"; ink?: { color: string; near: number; far: number }; ao?: number; env: number;
  bump?: number; bumpSize?: number; stain?: number; tone: "neutral" | "aces" | "none"; twos?: number; milk: number; pixel?: number; paint?: number; bloom?: [number, number];
  grade?: Partial<Grade>; caption: { stroke: string; w: number }; recolor?: (c: THREE.Color) => THREE.Color; sky?: [string, string]; light?: string;
  /** cel looks: how dark the second tone is (0..1) */ shade?: number; /** one flat oval under everybody instead of real shadows */ blob?: string;
};
export type Grade = { sat: number; contrast: number; tint: [number, number, number]; vignette: number; grain: number; halftone: number; hatch: number; levels: number; paper: number; mono: number; scan: number; chroma: number; lift: number; wash: number; blacks: number; cell: number };
const hsl = { h: 0, s: 0, l: 0 }, re = (c: THREE.Color, f: (h: typeof hsl) => [number, number, number]) => { c.getHSL(hsl); return c.setHSL(...f(hsl)); };
const plum = { stroke: "#4a2a3f", w: 0.14 }, black = { stroke: "#20131f", w: 0.17 };

export const LOOKS: Record<string, LookDef> = {
  // rounded toy shapes, studio light
  soft: { geo: "clay", surface: "clay", cast: "soft", ao: 2.6, env: 1, tone: "neutral", milk: 1, caption: plum },
  // stop motion: fingerprints, two frames per pose, a little wobble
  clay: { geo: "clay", surface: "clay", cast: "soft", ao: 3, env: 0.8, bump: 2.3, bumpSize: 3, stain: 0.05, tone: "neutral", twos: 3, milk: 0.55, grade: { vignette: 0.25, contrast: 1.04 }, caption: plum },
  // physically based, film tone curve
  real: { geo: "clay", surface: "real", cast: "soft", ao: 3.2, env: 1, bump: 0.025, bumpSize: 42, stain: 0.1, tone: "aces", milk: 0, bloom: [0.16, 0.97], grade: { vignette: 0.35, grain: 0.02, contrast: 1.16, sat: 1.3 }, caption: { stroke: "#111318", w: 0.12 } },
  lowpoly: { geo: "clay", surface: "facet", cast: "block", ao: 2, env: 0.9, tone: "neutral", milk: 0.4, caption: { stroke: "#23304a", w: 0.14 } },
  // cut paper: matte fibre, hard little shadows, no gloss
  paper: { geo: "clay", surface: "paper", cast: "flat", ao: 3.4, env: 0.95, bump: 0.05, bumpSize: 60, stain: 0.05, tone: "none", twos: 2, milk: 0.7, grade: { paper: 0.7, sat: 0.92 }, caption: { stroke: "#fff8ea", w: 0.16 } },
  // clean flat vector shapes with glows
  flat: { geo: "clay", surface: "flat", cast: "flat", env: 0, tone: "none", milk: 0, bloom: [0.45, 0.8], grade: { sat: 1.12 }, caption: { stroke: "#1b1c4a", w: 0.14 } },
  // cel shading with ink outlines
  ink: { geo: "ink", surface: "toon", cast: "flat", ink: { color: "#20131f", near: 6, far: 3 }, env: 0, tone: "neutral", milk: 0, caption: black },
  comic: { geo: "ink", surface: "toon", cast: "flat", ink: { color: "#120c14", near: 8, far: 4 }, env: 0, tone: "none", milk: 0, grade: { halftone: 0.5, sat: 1.06, contrast: 1.14, levels: 14, blacks: 0.9, paper: 0.35, tint: [1.02, 0.99, 0.93] }, caption: { stroke: "#120c14", w: 0.2 } },
  // pencil on paper
  sketch: { geo: "clay", surface: "flat", cast: "flat", ink: { color: "#3b3a44", near: 4.5, far: 2.6 }, env: 0, tone: "none", twos: 3, milk: 0.6, grade: { hatch: 0.75, paper: 0.8, sat: 0.55, lift: 0.36 }, caption: { stroke: "#fffdf6", w: 0.18 } },
  // thick brush strokes
  paint: { geo: "clay", surface: "clay", cast: "soft", ao: 2, env: 0.9, stain: 0.3, tone: "neutral", milk: 0.3, paint: 5, twos: 2, grade: { sat: 1.22, paper: 0.35, contrast: 1.05 }, caption: plum },
  noir: { geo: "clay", surface: "real", cast: "soft", ao: 3.5, env: 0.5, stain: 0.1, tone: "aces", milk: 0, light: "noir", bloom: [0.22, 0.88], grade: { mono: 1, grain: 0.055, contrast: 1.1, vignette: 0.7 }, caption: { stroke: "#000", w: 0.12 } },
  neon: { geo: "clay", surface: "glow", cast: "soft", env: 0.35, tone: "neutral", milk: 0, light: "neon", bloom: [1.25, 0.35], grade: { chroma: 0.6, vignette: 0.45, sat: 1.15 }, caption: { stroke: "#12062e", w: 0.14 } },
  pixel: { geo: "clay", surface: "flat", cast: "block", ink: { color: "#17122e", near: 7.5, far: 4.5 }, env: 0, tone: "none", milk: 0, pixel: 4, twos: 3, grade: { levels: 10, sat: 1.2, contrast: 1.08, cell: 8 }, caption: { stroke: "#1a1730", w: 0.2 } },
  // white lines on engineering blue
  blueprint: { geo: "clay", surface: "wire", cast: "soft", ink: { color: "#dff1ff", near: 4, far: 2.4 }, env: 0, tone: "none", milk: 0, sky: ["#0d3b73", "#14508f"], recolor: (c) => re(c, (h) => [0.583, 0.72, 0.2 + h.l * 0.16]), grade: { grain: 0.03 }, caption: { stroke: "#0a2f5e", w: 0.14 } },
  // an old tape
  retro: { geo: "clay", surface: "clay", cast: "soft", ao: 2.4, env: 0.9, tone: "neutral", milk: 0.5, twos: 1, bloom: [0.5, 0.75], grade: { scan: 0.55, chroma: 1, grain: 0.06, vignette: 0.5, tint: [1.06, 0.98, 0.9], lift: 0.05 }, caption: { stroke: "#2b1440", w: 0.14 } },
  // plastic toy bricks: studs on the ground, seams in the walls, square people
  bricks: { geo: "clay", surface: "brick", cast: "person", ao: 2.6, env: 1.1, tone: "neutral", milk: 0.1, twos: 2, bloom: [0.12, 0.96], grade: { sat: 1.12, vignette: 0.15 }, caption: { stroke: "#1d2440", w: 0.15 } },
  // a feature film: deep light, warm against cool, glow
  movie: { geo: "clay", surface: "clay", cast: "person", ao: 3.2, env: 0.85, tone: "aces", milk: 0.1, bloom: [0.55, 0.8], grade: { vignette: 0.42, contrast: 1.08, sat: 1.16 }, caption: { stroke: "#0d1224", w: 0.12 } },
  // hand-drawn television: two tones, thin brown line, warm air
  anime: { geo: "clay", surface: "cel", shade: 0.7, cast: "person", ink: { color: "#4a2c26", near: 3.4, far: 1.7 }, env: 0, tone: "none", milk: 0.15, twos: 2, bloom: [0.22, 0.82], grade: { sat: 1.06, tint: [1.02, 1, 0.96] }, caption: { stroke: "#4a2c26", w: 0.14 } },
  // thick outline, loud flat colour, an oval for a shadow
  cartoon: { geo: "clay", surface: "cel", shade: 0.84, cast: "person", ink: { color: "#17101c", near: 8.5, far: 4.6 }, blob: "#00000040", env: 0, tone: "none", milk: 0, grade: { sat: 1.28, contrast: 1.04 }, caption: { stroke: "#17101c", w: 0.2 } },
  // a picture book: watercolour on rough paper with a sepia pen
  storybook: { geo: "clay", surface: "wash", stain: 0.09, cast: "person", ink: { color: "#6a4a34", near: 3.2, far: 1.9 }, env: 0, tone: "none", milk: 0.3, twos: 2, grade: { wash: 0.9, paper: 0.6, sat: 1, lift: 0.1, tint: [1.02, 1, 0.95] }, caption: { stroke: "#fff8ea", w: 0.16 } },
  // geometry and few colours, no lines at all
  vector: { geo: "clay", surface: "cel", shade: 0.88, cast: "person", blob: "#0000001f", env: 0, tone: "none", milk: 0.1, caption: { stroke: "#1f3b33", w: 0.13 } },
  // fired and glazed, very shiny
  ceramic: { geo: "clay", surface: "real", cast: "soft", ao: 2.6, env: 1.25, tone: "neutral", milk: 0.35, stain: 0.05, bloom: [0.2, 0.95], caption: plum },
};
/** other names people use for the same looks */
export const ALIAS: Record<string, string> = { claymation: "clay", "stop-motion": "clay", "toy-bricks": "bricks", "pixel-art": "pixel", "8-bit": "pixel", "comic-book": "comic", "3d": "movie", "3d-animation": "movie", pixar: "movie", "low-poly": "lowpoly", "retro-low-poly": "lowpoly", "flat-vector": "vector", watercolor: "storybook", watercolour: "storybook", realistic: "real" };
/** what the "workroom" set turns into in each look: colours, the view, the time of day */
export type Room = { wall: string; floor: string; trim: string; desk: string; view: string; time: string; art: string; boards?: string; bricks?: boolean; tiles?: boolean; stripes?: string[]; dado?: string; lights?: boolean };
export const ROOMS: Record<string, Room> = {
  soft: { wall: "#e6dcf3", floor: "#d9b08a", trim: "#fff8ec", desk: "#d9a877", view: "city", time: "day", art: "leaf", boards: "#b98a66" },
  clay: { wall: "#eab678", floor: "#dba27c", trim: "#a8663c", desk: "#b06c40", view: "sand", time: "studio", art: "calendar" },
  bricks: { wall: "#ffcf33", floor: "#2fae4a", trim: "#8a4a2c", desk: "#e07a2f", view: "city", time: "day", art: "chart", stripes: ["#e9d3a4", "#ffcf33", "#2468c8"] },
  pixel: { wall: "#241a5e", floor: "#3a2183", trim: "#5a3fb8", desk: "#4a2f9e", view: "neon", time: "studio", art: "chart", tiles: true },
  comic: { wall: "#b5432f", floor: "#f1e8d2", trim: "#3a2a22", desk: "#6d4a32", view: "burst", time: "day", art: "pop", bricks: true },
  movie: { wall: "#33405e", floor: "#6a4028", trim: "#1f2740", desk: "#7a4c30", view: "moon", time: "night", art: "leaf", boards: "#3f2416", lights: true },
  anime: { wall: "#f2dfb4", floor: "#d2a468", trim: "#8a5a36", desk: "#a56d40", view: "hills", time: "morning", art: "hills", boards: "#a87a48" },
  lowpoly: { wall: "#d5e6f3", floor: "#eaf3fa", trim: "#7a5a48", desk: "#7a5a48", view: "mountains", time: "snow", art: "mountains" },
  cartoon: { wall: "#6a4fc4", floor: "#ff8f2b", trim: "#a8552e", desk: "#b5602f", view: "desert", time: "studio", art: "desert" },
  storybook: { wall: "#fbf0d8", floor: "#e6bd86", trim: "#a06c3e", desk: "#c78f55", view: "tower", time: "morning", art: "hills", boards: "#b27c46" },
  vector: { wall: "#93b096", floor: "#f0dcb4", trim: "#3f7058", desk: "#c98a52", view: "garden", time: "studio", art: "leaf", dado: "#3f7058" },
  neon: { wall: "#1a1140", floor: "#140c30", trim: "#3a2a80", desk: "#2a1c60", view: "neon", time: "neon", art: "chart" },
  noir: { wall: "#8a8a92", floor: "#6a6a70", trim: "#3a3a40", desk: "#55555c", view: "moon", time: "noir", art: "leaf", boards: "#4a4a50" },
};
export const roomOf = () => ROOMS[name] ?? ({ ink: ROOMS.comic, sketch: ROOMS.storybook, paint: ROOMS.anime, flat: ROOMS.vector, paper: ROOMS.vector, real: ROOMS.movie } as Record<string, Room>)[name] ?? ROOMS.soft;
let current: LookDef = LOOKS.soft, name = "soft";
export const setLook = (n = "soft") => { n = ALIAS[n] ?? n; name = n in LOOKS ? n : "soft"; current = LOOKS[name]; };
export const look = () => current; export const lookName = () => name;

// ------------------------------------------------------------------ finish: one shader does every print and lens effect
const gradeFrag = /* glsl */ `
uniform float sat, contrast, vignette, grain, halftone, hatch, levels, paper, mono, scan, chroma, lift, seed, wash, blacks, cell; uniform vec3 tint;
// whole-number noise: the usual fract() trick draws stripes once the clock runs for a few seconds
float noise3(vec2 p) { uvec3 v = uvec3(uint(p.x), uint(p.y), floatBitsToUint(seed)) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; return float(v.x >> 8u) / 16777216.; }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float px = min(resolution.x, resolution.y) / 1080.; vec2 p = uv * resolution / px; vec3 c = inputColor.rgb;
#ifdef CHROMA
  vec2 off = (uv - .5) * chroma * .012; c.r = texture2D(inputBuffer, uv + off).r; c.b = texture2D(inputBuffer, uv - off).b;
#endif
#ifdef WASH
  // the pen shakes a little, pigment gathers at the edges and settles into the paper
  vec2 w1 = (vec2(vn(p / 34.), vn(p / 34. + 41.)) - .5) * 7. * px / resolution; c = texture2D(inputBuffer, uv + w1).rgb; vec3 e = vec3(0); for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; e += texture2D(inputBuffer, uv + w1 + vec2(cos(a), sin(a)) * 9. * px / resolution).rgb; } e /= 6.;
  c = mix(c, e, .35 * wash); c *= 1. - wash * clamp(length(e - c) * .9, 0., .3); c = c * (1. - wash * .13 * (vn(p / 150.) + .5 * vn(p / 47.) - .75)) + wash * .03;
#endif
  c = pow(max(c, 0.), vec3(1. / 2.2)); float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, sat); c = (c - .5) * contrast + .5; c = c + lift * (1. - c); c *= tint; l = dot(c, vec3(.299, .587, .114)); c = mix(c, vec3(l), mono);
  if (levels > 0.) { float d = h21(floor(p / 6.)) - .5; if (cell > 0.) { vec2 q = mod(floor(p / cell), 4.); vec2 h = mod(q, 2.), g = floor(q / 2.); d = (4. * (2. * h.x + 3. * h.y - 4. * h.x * h.y) + (2. * g.x + 3. * g.y - 4. * g.x * g.y)) / 16. - .47; d *= .9; } c = floor(c * levels + .5 + (halftone > 0. ? 0. : d * .35)) / levels; }
  if (halftone > 0.) { mat2 r = mat2(.866, -.5, .5, .866); vec2 q = r * p / 13.; float dots = length(fract(q) - .5), size = sqrt(clamp(1. - l, 0., 1.)) * .62; float ink = smoothstep(size + .07, size - .07, dots) * smoothstep(.78, .5, l); c = mix(c, c * .62, ink * halftone); }
  if (hatch > 0.) { float w = vn(p / 26.) * 5.; float a = smoothstep(.55, .95, sin((p.x + p.y) * .42 + w) * .5 + .5), b = smoothstep(.55, .95, sin((p.x - p.y) * .42 + w) * .5 + .5); float k = a * smoothstep(.78, .5, l) + b * smoothstep(.56, .32, l); c = mix(c, c * .52, clamp(k, 0., 1.) * hatch * (.6 + .4 * vn(p / 3.))); }
  if (blacks > 0.) c = mix(c, vec3(.075, .05, .075), smoothstep(.27, .17, l) * blacks);
  if (paper > 0.) { float f = vn(p / 2.3) * .5 + vn(p / vec2(9., 2.6)) * .3 + vn(p / 70.) * .2; c *= 1. - paper * .17 * (1. - f) ; c += paper * .03 * f; }
  if (scan > 0.) { c *= 1. - scan * .22 * (sin(p.y * 1.57) * .5 + .5); c += scan * .05 * smoothstep(.02, .0, abs(fract(uv.y - seed * .004) - .5)); }
  if (grain > 0.) c += (noise3(floor(p / 1.6)) - .5) * grain * 2.;
  vec2 v = (uv - .5) * vec2(resolution.x / resolution.y, 1.) * 1.35; c *= 1. - vignette * smoothstep(.25, 1.05, length(v));
  outputColor = vec4(pow(clamp(c, 0., 1.), vec3(2.2)), inputColor.a);
}`;
const D: Grade = { sat: 1, contrast: 1, tint: [1, 1, 1], vignette: 0, grain: 0, halftone: 0, hatch: 0, levels: 0, paper: 0, mono: 0, scan: 0, chroma: 0, lift: 0, wash: 0, blacks: 0, cell: 0 };
export class GradeEffect extends Effect {
  constructor(g: Partial<Grade>) {
    const v = { ...D, ...g }; const u = new Map<string, Uniform>(Object.entries(v).map(([k, x]) => [k, new Uniform(Array.isArray(x) ? new THREE.Vector3(...x) : x)])); u.set("seed", new Uniform(0));
    super("GradeEffect", gradeFrag, { blendFunction: BlendFunction.NORMAL, attributes: v.chroma || v.wash ? EffectAttribute.CONVOLUTION : EffectAttribute.NONE, uniforms: u, defines: new Map([...(v.chroma ? [["CHROMA", "1"]] : []), ...(v.wash ? [["WASH", "1"]] : [])] as [string, string][]) });
  }
  set seed(v: number) { this.uniforms.get("seed")!.value = v % 997; }
}
const pixelFrag = /* glsl */ `uniform float cell; void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { vec2 s = vec2(cell * min(resolution.x, resolution.y) / 1080.) / resolution; outputColor = texture2D(inputBuffer, (floor(uv / s) + .5) * s); }`;
export class PixelEffect extends Effect { constructor(cell: number) { super("PixelEffect", pixelFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION, uniforms: new Map([["cell", new Uniform(cell * 2)]]) }); } }
// Kuwahara filter: every pixel takes the colour of its calmest neighbourhood, which is what a loaded brush does
const paintFrag = /* glsl */ `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float s = RADIUS / 3. * min(resolution.x, resolution.y) / 1080. * 1.6; vec3 best = inputColor.rgb; float low = 1e9;
  for (int q = 0; q < 4; q++) { vec2 d = vec2(q == 0 || q == 2 ? -1. : 1., q < 2 ? -1. : 1.); vec3 m = vec3(0), v = vec3(0);
    for (int i = 0; i <= 3; i++) for (int j = 0; j <= 3; j++) { vec3 c = texture2D(inputBuffer, uv + vec2(float(i), float(j)) * d * s * texelSize).rgb; m += c; v += c * c; }
    m /= 16.; v = abs(v / 16. - m * m); float e = v.r + v.g + v.b; if (e < low) { low = e; best = m; } }
  outputColor = vec4(best, inputColor.a); }`;
export class PaintEffect extends Effect { constructor(r: number) { super("PaintEffect", paintFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION, defines: new Map([["RADIUS", r.toFixed(1)]]) }); } }
