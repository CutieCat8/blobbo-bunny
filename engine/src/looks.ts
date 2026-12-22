// Every visual style in one table: which geometry, which surface, which outline, which finish.
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { Uniform } from "three";

export type Surface = "clay" | "toon" | "real" | "facet" | "paper" | "flat" | "wire" | "glow";
export type LookDef = {
  geo: "clay" | "ink"; surface: Surface; cast: "soft" | "flat" | "block"; ink?: { color: string; near: number; far: number }; ao?: number; env: number;
  bump?: number; bumpSize?: number; stain?: number; tone: "neutral" | "aces" | "none"; twos?: number; milk: number; pixel?: number; paint?: number; bloom?: [number, number];
  grade?: Partial<Grade>; caption: { stroke: string; w: number }; recolor?: (c: THREE.Color) => THREE.Color; sky?: [string, string]; light?: string;
};
export type Grade = { sat: number; contrast: number; tint: [number, number, number]; vignette: number; grain: number; halftone: number; hatch: number; levels: number; paper: number; mono: number; scan: number; chroma: number; lift: number };
const hsl = { h: 0, s: 0, l: 0 }, re = (c: THREE.Color, f: (h: typeof hsl) => [number, number, number]) => { c.getHSL(hsl); return c.setHSL(...f(hsl)); };
const plum = { stroke: "#4a2a3f", w: 0.14 }, black = { stroke: "#20131f", w: 0.17 };

export const LOOKS: Record<string, LookDef> = {
  // rounded toy shapes, studio light
  soft: { geo: "clay", surface: "clay", cast: "soft", ao: 2.6, env: 1, tone: "neutral", milk: 1, caption: plum },
  // stop motion: fingerprints, two frames per pose, a little wobble
  clay: { geo: "clay", surface: "clay", cast: "soft", ao: 3, env: 0.8, bump: 0.4, bumpSize: 9, stain: 0.09, tone: "neutral", twos: 3, milk: 0.55, grade: { vignette: 0.25, contrast: 1.04 }, caption: plum },
  // physically based, film tone curve
  real: { geo: "clay", surface: "real", cast: "soft", ao: 3.2, env: 1, bump: 0.025, bumpSize: 42, stain: 0.1, tone: "aces", milk: 0, bloom: [0.16, 0.97], grade: { vignette: 0.35, grain: 0.02, contrast: 1.16, sat: 1.3 }, caption: { stroke: "#111318", w: 0.12 } },
  lowpoly: { geo: "clay", surface: "facet", cast: "block", ao: 2, env: 0.9, tone: "neutral", milk: 0.4, caption: { stroke: "#23304a", w: 0.14 } },
  // cut paper: matte fibre, hard little shadows, no gloss
  paper: { geo: "clay", surface: "paper", cast: "flat", ao: 3.4, env: 0.95, bump: 0.05, bumpSize: 60, stain: 0.05, tone: "none", twos: 2, milk: 0.7, grade: { paper: 0.7, sat: 0.92 }, caption: { stroke: "#fff8ea", w: 0.16 } },
  // clean flat vector shapes with glows
  flat: { geo: "clay", surface: "flat", cast: "flat", env: 0, tone: "none", milk: 0, bloom: [0.45, 0.8], grade: { sat: 1.12 }, caption: { stroke: "#1b1c4a", w: 0.14 } },
  // cel shading with ink outlines
  ink: { geo: "ink", surface: "toon", cast: "flat", ink: { color: "#20131f", near: 6, far: 3 }, env: 0, tone: "neutral", milk: 0, caption: black },
  comic: { geo: "ink", surface: "toon", cast: "flat", ink: { color: "#120c14", near: 8, far: 4 }, env: 0, tone: "none", milk: 0, grade: { halftone: 0.75, sat: 1.18, contrast: 1.1, levels: 7 }, caption: { stroke: "#120c14", w: 0.2 } },
  // pencil on paper
  sketch: { geo: "clay", surface: "flat", cast: "flat", ink: { color: "#3b3a44", near: 4.5, far: 2.6 }, env: 0, tone: "none", twos: 3, milk: 0.6, grade: { hatch: 0.75, paper: 0.8, sat: 0.55, lift: 0.36 }, caption: { stroke: "#fffdf6", w: 0.18 } },
  // thick brush strokes
  paint: { geo: "clay", surface: "clay", cast: "soft", ao: 2, env: 0.9, stain: 0.3, tone: "neutral", milk: 0.3, paint: 5, twos: 2, grade: { sat: 1.22, paper: 0.35, contrast: 1.05 }, caption: plum },
  noir: { geo: "clay", surface: "real", cast: "soft", ao: 3.5, env: 0.5, stain: 0.1, tone: "aces", milk: 0, light: "noir", bloom: [0.22, 0.88], grade: { mono: 1, grain: 0.055, contrast: 1.1, vignette: 0.7 }, caption: { stroke: "#000", w: 0.12 } },
  neon: { geo: "clay", surface: "glow", cast: "soft", env: 0.35, tone: "neutral", milk: 0, light: "neon", bloom: [1.25, 0.35], grade: { chroma: 0.6, vignette: 0.45, sat: 1.15 }, caption: { stroke: "#12062e", w: 0.14 } },
  pixel: { geo: "clay", surface: "flat", cast: "block", ink: { color: "#1a1730", near: 7, far: 4 }, env: 0, tone: "none", milk: 0, pixel: 6, twos: 3, grade: { levels: 9, sat: 1.15 }, caption: { stroke: "#1a1730", w: 0.2 } },
  // white lines on engineering blue
  blueprint: { geo: "clay", surface: "wire", cast: "soft", ink: { color: "#dff1ff", near: 4, far: 2.4 }, env: 0, tone: "none", milk: 0, sky: ["#0d3b73", "#14508f"], recolor: (c) => re(c, (h) => [0.583, 0.72, 0.2 + h.l * 0.16]), grade: { grain: 0.03 }, caption: { stroke: "#0a2f5e", w: 0.14 } },
  // an old tape
  retro: { geo: "clay", surface: "clay", cast: "soft", ao: 2.4, env: 0.9, tone: "neutral", milk: 0.5, twos: 1, bloom: [0.5, 0.75], grade: { scan: 0.55, chroma: 1, grain: 0.06, vignette: 0.5, tint: [1.06, 0.98, 0.9], lift: 0.05 }, caption: { stroke: "#2b1440", w: 0.14 } },
  // fired and glazed, very shiny
  ceramic: { geo: "clay", surface: "real", cast: "soft", ao: 2.6, env: 1.25, tone: "neutral", milk: 0.35, stain: 0.05, bloom: [0.2, 0.95], caption: plum },
};
let current: LookDef = LOOKS.soft, name = "soft";
export const setLook = (n = "soft") => { name = n in LOOKS ? n : "soft"; current = LOOKS[name]; };
export const look = () => current; export const lookName = () => name;

// ------------------------------------------------------------------ finish: one shader does every print and lens effect
const gradeFrag = /* glsl */ `
uniform float sat, contrast, vignette, grain, halftone, hatch, levels, paper, mono, scan, chroma, lift, seed; uniform vec3 tint;
// whole-number noise: the usual fract() trick draws stripes once the clock runs for a few seconds
float noise3(vec2 p) { uvec3 v = uvec3(uint(p.x), uint(p.y), floatBitsToUint(seed)) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; return float(v.x >> 8u) / 16777216.; }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float px = min(resolution.x, resolution.y) / 1080.; vec2 p = uv * resolution / px; vec3 c = inputColor.rgb;
#ifdef CHROMA
  vec2 off = (uv - .5) * chroma * .012; c.r = texture2D(inputBuffer, uv + off).r; c.b = texture2D(inputBuffer, uv - off).b;
#endif
  c = pow(max(c, 0.), vec3(1. / 2.2)); float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, sat); c = (c - .5) * contrast + .5; c = c + lift * (1. - c); c *= tint; l = dot(c, vec3(.299, .587, .114)); c = mix(c, vec3(l), mono);
  if (levels > 0.) { float d = h21(floor(p / 6.)) - .5; c = floor(c * levels + .5 + (halftone > 0. ? 0. : d * .35)) / levels; }
  if (halftone > 0.) { mat2 r = mat2(.866, -.5, .5, .866); vec2 q = r * p / 13.; float dots = length(fract(q) - .5), size = sqrt(clamp(1. - l, 0., 1.)) * .62; float ink = smoothstep(size + .07, size - .07, dots) * smoothstep(.78, .5, l); c = mix(c, c * .62, ink * halftone); }
  if (hatch > 0.) { float w = vn(p / 26.) * 5.; float a = smoothstep(.55, .95, sin((p.x + p.y) * .42 + w) * .5 + .5), b = smoothstep(.55, .95, sin((p.x - p.y) * .42 + w) * .5 + .5); float k = a * smoothstep(.78, .5, l) + b * smoothstep(.56, .32, l); c = mix(c, c * .52, clamp(k, 0., 1.) * hatch * (.6 + .4 * vn(p / 3.))); }
  if (paper > 0.) { float f = vn(p / 2.3) * .5 + vn(p / vec2(9., 2.6)) * .3 + vn(p / 70.) * .2; c *= 1. - paper * .17 * (1. - f) ; c += paper * .03 * f; }
  if (scan > 0.) { c *= 1. - scan * .22 * (sin(p.y * 1.57) * .5 + .5); c += scan * .05 * smoothstep(.02, .0, abs(fract(uv.y - seed * .004) - .5)); }
  if (grain > 0.) c += (noise3(floor(p / 1.6)) - .5) * grain * 2.;
  vec2 v = (uv - .5) * vec2(resolution.x / resolution.y, 1.) * 1.35; c *= 1. - vignette * smoothstep(.25, 1.05, length(v));
  outputColor = vec4(pow(clamp(c, 0., 1.), vec3(2.2)), inputColor.a);
}`;
const D: Grade = { sat: 1, contrast: 1, tint: [1, 1, 1], vignette: 0, grain: 0, halftone: 0, hatch: 0, levels: 0, paper: 0, mono: 0, scan: 0, chroma: 0, lift: 0 };
export class GradeEffect extends Effect {
  constructor(g: Partial<Grade>) {
    const v = { ...D, ...g }; const u = new Map<string, Uniform>(Object.entries(v).map(([k, x]) => [k, new Uniform(Array.isArray(x) ? new THREE.Vector3(...x) : x)])); u.set("seed", new Uniform(0));
    super("GradeEffect", gradeFrag, { blendFunction: BlendFunction.NORMAL, attributes: v.chroma ? EffectAttribute.CONVOLUTION : EffectAttribute.NONE, uniforms: u, defines: new Map(v.chroma ? [["CHROMA", "1"]] : []) });
  }
  set seed(v: number) { this.uniforms.get("seed")!.value = v % 997; }
}
const pixelFrag = /* glsl */ `uniform float cell; void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { vec2 s = vec2(cell * resolution.y / 1920.) / resolution; outputColor = texture2D(inputBuffer, (floor(uv / s) + .5) * s); }`;
export class PixelEffect extends Effect { constructor(cell: number) { super("PixelEffect", pixelFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION, uniforms: new Map([["cell", new Uniform(cell * 2)]]) }); } }
// Kuwahara filter: every pixel takes the colour of its calmest neighbourhood, which is what a loaded brush does
const paintFrag = /* glsl */ `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float s = RADIUS / 3. * resolution.y / 1920. * 1.6; vec3 best = inputColor.rgb; float low = 1e9;
  for (int q = 0; q < 4; q++) { vec2 d = vec2(q == 0 || q == 2 ? -1. : 1., q < 2 ? -1. : 1.); vec3 m = vec3(0), v = vec3(0);
    for (int i = 0; i <= 3; i++) for (int j = 0; j <= 3; j++) { vec3 c = texture2D(inputBuffer, uv + vec2(float(i), float(j)) * d * s * texelSize).rgb; m += c; v += c * c; }
    m /= 16.; v = abs(v / 16. - m * m); float e = v.r + v.g + v.b; if (e < low) { low = e; best = m; } }
  outputColor = vec4(best, inputColor.a); }`;
export class PaintEffect extends Effect { constructor(r: number) { super("PaintEffect", paintFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION, defines: new Map([["RADIUS", r.toFixed(1)]]) }); } }
