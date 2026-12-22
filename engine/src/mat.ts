import * as THREE from "three";
export type LookStyle = "soft" | "ink";
let style: LookStyle = "soft";
export const setStyle = (s: LookStyle) => { style = s; };
export const isSoft = () => style === "soft";
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 208, 208, 208, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const cache = new Map<string, THREE.Material>();
const hsl = { h: 0, s: 0, l: 0 };
/** soft look: pull harsh colours towards clean, slightly milky ones */
export const milky = (c: string) => { const k = new THREE.Color(c); k.getHSL(hsl); return k.setHSL(hsl.h, hsl.s * 0.9, hsl.l < 0.2 ? 0.12 + hsl.l * 0.6 : Math.min(0.96, hsl.l * 0.93 + 0.06)); };
/** "toon" = three-step cartoon shading in the ink look, matte clay in the soft look. gloss 0..1 */
export const toon = (color: string, map?: THREE.Texture, glow = 0, gloss = 0.22): THREE.Material => {
  const k = `${style}|${color}|${map?.uuid ?? ""}|${glow}|${gloss}`; let m = cache.get(k);
  if (!m) {
    if (style === "soft") { const c = map ? new THREE.Color(color) : milky(color); m = new THREE.MeshStandardMaterial({ color: c, map: map ?? null, roughness: 0.86 - gloss * 0.7, metalness: 0, envMapIntensity: 1, emissive: glow ? c : new THREE.Color("#000"), emissiveIntensity: glow * 0.9 }); }
    else m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, map: map ?? null, emissive: glow ? color : "#000", emissiveIntensity: glow });
    cache.set(k, m);
  }
  return m;
};
