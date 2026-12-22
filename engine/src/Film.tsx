import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import "@fontsource/kanit/700.css";
import "@fontsource/kanit/800.css";
import "@fontsource/kanit/thai-700.css";
import "@fontsource/kanit/thai-800.css";
import { InkPass } from "./vendor/ink";
import { N8AOPostPass } from "n8ao";
import { isSoft, setStyle } from "./mat";
import { softbox } from "./soft";
import { LensBlur } from "./vendor/lensblur";
import { Stage } from "./stage";
import { boxTint, haze, preload } from "./things";
import { hash, pop } from "./motion";
import type { Cap, Scene, Timeline } from "./types";

const makeAO = (scene: THREE.Scene, cam: THREE.Camera, size: { width: number; height: number }, fine: boolean) => { const a = new N8AOPostPass(scene, cam, size.width, size.height), c = a.configuration; c.aoRadius = 0.55; c.distanceFalloff = 0.6; c.intensity = 2.6; c.color = new THREE.Color("#5a2f4a"); c.halfRes = !fine; c.gammaCorrection = false; c.transparencyAware = false; a.setQualityMode(fine ? "Medium" : "Performance"); return a; };

const World: React.FC<{ s: Scene; tl: Timeline; t: number; drawn: () => void }> = ({ s, tl, t, drawn }) => {
  const { camera, scene, gl, size } = useThree(), advance = useThree((x) => x.advance), fresh = useRef(true), soft = isSoft(), cam = camera as THREE.PerspectiveCamera, stage = useMemo(() => new Stage(s, tl), [s, tl]), q = tl.look.quality !== "draft";
  const fx = useMemo(() => ({ ink: new InkPass(scene, cam, { widthNear: 6, widthFar: 3 }), lens: new LensBlur({ maxCoC: 22 }), tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), ao: soft ? makeAO(scene, cam, size, q) : null }), [scene, cam]);
  useMemo(() => { if (soft) { scene.fog = haze(s); scene.environment = softbox(gl, boxTint(s)); scene.environmentIntensity = 0.78; const fill = new THREE.DirectionalLight("#fff1e6", 0.75); fill.position.set(-1.5, 1.2, 9); cam.add(fill, fill.target); scene.add(cam); } }, [gl, scene, s]);
  useEffect(() => () => { fx.ink.dispose(); }, [fx]);
  const post = useMemo(() => (<EffectComposer multisampling={q ? 4 : 0}>{fx.ao && tl.look.ao !== false ? <primitive object={fx.ao} dispose={null} /> : <></>}{soft || tl.look.ink === false ? <></> : <primitive object={fx.ink} dispose={null} />}{q && tl.look.blur !== false ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}{q && tl.look.blur !== false ? <primitive object={fx.lens.main} dispose={null} /> : <></>}<primitive object={fx.tone} dispose={null} /></EffectComposer>), [fx, q, tl]);
  stage.update(t, cam); fx.lens.focus = stage.focus; fx.lens.cInf = stage.blur;
  // one picture per film frame: without this three.js keeps redrawing the same frame until the screenshot is taken
  useEffect(() => { const id = requestAnimationFrame(() => { if (fresh.current) advance(performance.now()); fresh.current = false; advance(performance.now()); drawn(); }); return () => cancelAnimationFrame(id); }, [t, post, advance]);
  return (<><primitive object={stage.root} dispose={null} />{post}</>);
};

const Caption: React.FC<{ c: Cap; t: number; tl: Timeline }> = ({ c, t, tl }) => {
  const o = tl.captions, size = o.size ?? 84, k = 0.86 + 0.14 * pop((t - c.a) / 0.12);
  return (<div style={{ position: "absolute", left: 50, right: 50, top: `${o.y ?? 73}%`, textAlign: "center", fontFamily: "Kanit", fontWeight: 800, fontSize: size, lineHeight: 1.5, whiteSpace: "pre-wrap", transform: `scale(${k})`, color: o.color ?? "#fff", WebkitTextStroke: `${size * (isSoft() ? 0.14 : 0.17)}px ${isSoft() ? "#4a2a3f" : "#20131f"}`, paintOrder: "stroke fill", textShadow: "0 6px 0 rgba(32,19,31,.45)" }}>
    {c.w.map((w, i) => <span key={i} style={{ color: t >= w.a - 0.02 && t < (c.w[i + 1]?.a ?? c.b + 9) - 0.02 ? o.accent ?? "#ffd93b" : undefined }}>{i === c.w.length - 1 ? w.w.trimEnd() : w.w}</span>)}</div>);
};
const SpeedLines: React.FC<{ f: number; o: number }> = ({ f, o }) => (<svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, opacity: o }}>{Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * 6.283 + hash(i + Math.floor(f / 2) * 7) * 0.12, r = 620 + hash(i * 3 + Math.floor(f / 2)) * 260, w = 0.012 + hash(i + 5) * 0.016; const P = (q: number, R: number) => `${540 + Math.cos(q) * R},${960 + Math.sin(q) * R * 1.35}`; return <polygon key={i} points={`${P(a, r)} ${P(a - w, 1700)} ${P(a + w, 1700)}`} fill="#fff" />; })}</svg>);

export const Film: React.FC<{ tl: Timeline | null; fast: boolean }> = ({ tl }) => {
  const f = useCurrentFrame(), { fps, width, height } = useVideoConfig(), [h] = useState(() => delayRender("fonts and pictures")), [ok, set] = useState(false), t = f / fps;
  useEffect(() => { if (!tl) return; setStyle(tl.look.style ?? "soft"); Promise.all([preload(tl.scenes), document.fonts.load("700 40px Kanit", "กขค abc"), document.fonts.load("800 40px Kanit", "กขค abc")]).then(() => { set(true); continueRender(h); }); }, [tl, h]);
  const pending = useRef<number | null>(null); useLayoutEffect(() => { if (!tl || !ok) return; const d = delayRender("drawing frame " + f); pending.current = d; return () => continueRender(d); }, [f, tl, ok]);
  if (!tl || !ok) return null;
  const i = Math.max(0, tl.scenes.findIndex((s) => f < Math.round(s.b * fps))), s = tl.scenes[f >= Math.round(tl.dur * fps) ? tl.scenes.length - 1 : i], cap = tl.captions.show === false ? undefined : tl.caps.find((c) => t >= c.a - 0.03 && t < c.b);
  let white = 0, lines = 0; for (const x of s.fx) { const u = t - x.at; if (u < 0) continue; if (x.kind === "flash" || x.kind === "explosion") white = Math.max(white, 0.95 - u / (x.kind === "flash" ? x.dur ?? 0.25 : 0.14)); if (x.kind === "speedlines" && u < (x.dur ?? 0.6)) lines = 0.85; }
  if (s.transition === "flash") white = Math.max(white, 1 - (t - s.a) / 0.2);
  const next = tl.scenes[tl.scenes.indexOf(s) + 1], black = Math.max(s.transition === "fade" ? 1 - (t - s.a) / 0.3 : 0, next?.transition === "fade" ? 1 - (s.b - t) / 0.3 : 0);
  return (<AbsoluteFill style={{ background: "#20131f" }}>
    <ThreeCanvas key={s.id} frameloop="never" width={width} height={height} dpr={Math.min(2, window.devicePixelRatio || 1)} shadows={isSoft() ? "variance" : true} gl={{ preserveDrawingBuffer: true, antialias: false, stencil: false }} camera={{ fov: 40, near: 0.1, far: 400 }}><World s={s} tl={tl} t={t} drawn={() => { if (pending.current !== null) continueRender(pending.current); }} /></ThreeCanvas>
    {lines > 0 && <SpeedLines f={f} o={lines} />}
    {white > 0 && <AbsoluteFill style={{ background: "#fff", opacity: white }} />}
    {black > 0 && <AbsoluteFill style={{ background: "#000", opacity: black }} />}
    {cap && <Caption c={cap} t={t} tl={tl} />}
    <Audio src={staticFile("mix.wav")} />
  </AbsoluteFill>);
};
