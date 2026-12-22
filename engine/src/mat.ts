import * as THREE from "three";
import { look, lookName } from "./looks";
export const isSoft = () => look().geo === "clay";
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 208, 208, 208, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const cache = new Map<string, THREE.Material>();
const hsl = { h: 0, s: 0, l: 0 };
/** pull harsh colours towards clean, slightly milky ones, as much as the look wants */
export const milky = (c: string) => { const L = look(), m = L.milk, k = new THREE.Color(c); k.getHSL(hsl); k.setHSL(hsl.h, hsl.s * (1 - 0.1 * m), hsl.l + m * ((hsl.l < 0.2 ? 0.12 + hsl.l * 0.6 : Math.min(0.96, hsl.l * 0.93 + 0.06)) - hsl.l)); return L.recolor ? L.recolor(k) : k; };

// fingerprints, paper fibre, stains: noise that sticks to the object, so nothing needs texture files or UVs
const NOISE = /* glsl */ `varying vec3 vObj; float n3h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(n3h(i), n3h(i + vec3(1,0,0)), f.x), mix(n3h(i + vec3(0,1,0)), n3h(i + vec3(1,1,0)), f.x), f.y), mix(mix(n3h(i + vec3(0,0,1)), n3h(i + vec3(1,0,1)), f.x), mix(n3h(i + vec3(0,1,1)), n3h(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export const surface = <T extends THREE.Material>(m: T): T => {
  const L = look(), b = L.bump ?? 0, s = L.stain ?? 0; if (!b && !s) return m;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${s ? `diffuseColor.rgb *= 1. + ${s.toFixed(3)} * (n3(vObj * 5.) * 1.3 + n3(vObj * 17.) * .7 - 1.);` : ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${b ? `{ float h = n3(vObj * ${(L.bumpSize ?? 10).toFixed(1)}) + .5 * n3(vObj * ${((L.bumpSize ?? 10) * 2.3).toFixed(1)}); vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - ${(b * 0.03).toFixed(4)} * g); }` : ""}`);
  };
  m.customProgramCacheKey = () => `${lookName()}|surface`; return m;
};
/** a material for the current look; colour may come from vertices (vertex = true) */
export const paintMat = (o: { color?: THREE.Color; map?: THREE.Texture | null; glow?: number; gloss?: number; vertex?: boolean; side?: THREE.Side }): THREE.Material => {
  const k = look().surface, color = o.color ?? new THREE.Color("#fff"), gloss = o.gloss ?? 0.22, base = { color, map: o.map ?? null, vertexColors: !!o.vertex, side: o.side ?? THREE.FrontSide }, em = { emissive: o.glow ? color : new THREE.Color("#000"), emissiveIntensity: (o.glow ?? 0) * 0.9 };
  if (k === "toon") return new THREE.MeshToonMaterial({ ...base, ...em, gradientMap: ramp });
  if (k === "flat" || k === "wire") return new THREE.MeshLambertMaterial({ ...base, ...em });
  if (k === "paper") return surface(new THREE.MeshLambertMaterial({ ...base, ...em }));
  if (k === "facet") return new THREE.MeshStandardMaterial({ ...base, ...em, flatShading: true, roughness: 0.9 });
  if (k === "real") return surface(gloss > 0.5 || lookName() === "ceramic" ? new THREE.MeshPhysicalMaterial({ ...base, ...em, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.16 }) : new THREE.MeshStandardMaterial({ ...base, ...em, roughness: 0.72 - gloss * 0.5 }));
  if (k === "glow") { // dark bodies with lit edges
    const m = new THREE.MeshStandardMaterial({ ...base, ...em, roughness: 0.35, metalness: 0.2 });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.4) * smoothstep(.97, .85, dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)); outgoingLight = outgoingLight * .5 + diffuseColor.rgb * rim * 2.2;\n#include <opaque_fragment>"); }; m.customProgramCacheKey = () => "glow"; return m;
  }
  return surface(new THREE.MeshStandardMaterial({ ...base, ...em, roughness: 0.86 - gloss * 0.7 }));
};
/** cached solid colour. gloss 0..1 */
export const toon = (color: string, map?: THREE.Texture, glow = 0, gloss = 0.22): THREE.Material => {
  const k = `${lookName()}|${color}|${map?.uuid ?? ""}|${glow}|${gloss}`; let m = cache.get(k);
  if (!m) cache.set(k, (m = paintMat({ color: map ? new THREE.Color(color) : milky(color), map, glow, gloss })));
  return m;
};

/** low-poly looks need shapes with few faces, not only flat shading: rebuild round shapes with fewer steps */
export const coarse = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  if (look().surface !== "facet") return g; const p = (g as unknown as { parameters?: Record<string, number> & { points?: THREE.Vector2[] } }).parameters; if (!p) return g;
  if (g.type === "SphereGeometry") return new THREE.SphereGeometry(p.radius, Math.max(3, Math.min(p.widthSegments, p.radius > 0.3 ? 11 : p.radius > 0.1 ? 8 : 6)), Math.max(3, Math.min(p.heightSegments, p.radius > 0.3 ? 8 : 5)), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  if (g.type === "CapsuleGeometry") return new THREE.CapsuleGeometry(p.radius, p.length ?? p.height, 2, 7);
  if (g.type === "CylinderGeometry") return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, Math.min(p.radialSegments, 8), 1, !!p.openEnded, p.thetaStart, p.thetaLength);
  if (g.type === "ConeGeometry") return new THREE.ConeGeometry(p.radius, p.height, Math.min(p.radialSegments, 7));
  if (g.type === "TorusGeometry") return new THREE.TorusGeometry(p.radius, p.tube, 5, 12, p.arc);
  if (g.type === "LatheGeometry") return new THREE.LatheGeometry(p.points!.filter((_, i, a) => i % 5 === 0 || i === a.length - 1), 9);
  return g;
};
