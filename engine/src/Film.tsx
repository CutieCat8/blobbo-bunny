import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import "@fontsource/kanit/700.css";
import "@fontsource/kanit/800.css";
import "@fontsource/kanit/thai-700.css";
import "@fontsource/kanit/thai-800.css";
import { InkPass } from "./vendor/ink";
import { N8AOPostPass } from "n8ao";
import { GradeEffect, look, lookName, PaintEffect, PixelEffect, setLook } from "./looks";
import { Graphics } from "./graphics";
import { LensBlur } from "./vendor/lensblur";
import { Stage } from "./stage";
import { openVideos, preload } from "./things";
import { hash, pop } from "./motion";
import type { Cap, Scene, Timeline } from "./types";

const makeAO = (scene: THREE.Scene, cam: THREE.Camera, size: { width: number; height: number }, fine: boolean, power: number) => { const a = new N8AOPostPass(scene, cam, size.width, size.height), c = a.configuration; c.aoRadius = 0.55; c.distanceFalloff = 0.6; c.intensity = power; c.color = new THREE.Color("#5a2f4a"); c.halfRes = !fine; c.gammaCorrection = false; c.transparencyAware = false; a.setQualityMode(fine ? "Medium" : "Performance"); return a; };

/** labels that point at something in the scene move with it */
const place = (stage: Stage, t: number, cam: THREE.PerspectiveCamera) => document.querySelectorAll<HTMLElement>("[data-on]").forEach((e) => { const q = stage.where(JSON.parse(e.dataset.on!), t, +e.dataset.up!).project(cam); e.style.left = `${(q.x * 0.5 + 0.5) * 100}%`; e.style.top = `${(0.5 - q.y * 0.5) * 100}%`; e.style.visibility = q.z > 1 ? "hidden" : "visible"; });

const World: React.FC<{ s: Scene; tl: Timeline; t: number; drawn: () => void }> = ({ s, tl, t: t0, drawn }) => {
  const { camera, scene, gl, size } = useThree(), advance = useThree((x) => x.advance), fresh = useRef(true), L = look(), cam = camera as THREE.PerspectiveCamera, stage = useMemo(() => new Stage(s, tl, scene, gl), [s, tl, scene, gl]), q = tl.look.quality !== "draft";
  // stop motion looks hold every pose for a few frames; the camera and sound keep their own time
  const n = tl.look.twos ?? L.twos ?? 1, t = n > 1 ? Math.max(s.a, (Math.floor((t0 * tl.fps + 1e-6) / n) * n) / tl.fps) : t0;
  const fx = useMemo(() => ({
    ink: L.ink && tl.look.ink !== false ? new InkPass(scene, cam, { widthNear: L.ink.near, widthFar: L.ink.far, color: L.ink.color } as never) : null, lens: new LensBlur({ maxCoC: 22 }), ao: L.ao && tl.look.ao !== false ? makeAO(scene, cam, size, q, L.ao) : null,
    bloom: L.bloom || tl.look.bloom ? new BloomEffect({ intensity: tl.look.bloom ?? L.bloom![0], luminanceThreshold: L.bloom?.[1] ?? 0.9, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.72, levels: 6 }) : null,
    tone: L.tone === "none" ? null : new ToneMappingEffect({ mode: L.tone === "aces" ? ToneMappingMode.ACES_FILMIC : ToneMappingMode.NEUTRAL }), grade: L.grade || tl.look.grade ? new GradeEffect({ ...L.grade, ...(tl.look.grade as object) }) : null, pixel: L.pixel ? new PixelEffect(L.pixel) : null, paint: L.paint ? new PaintEffect(L.paint) : null,
  }), [scene, cam]);
  useEffect(() => () => { fx.ink?.dispose(); stage.rig.dispose(); }, [fx, stage]);
  const blur = q && tl.look.blur !== false && !L.pixel && !["flat", "wire"].includes(L.surface), P = (o: object | null) => (o ? <primitive object={o} dispose={null} /> : <></>);
  const post = useMemo(() => (<EffectComposer multisampling={q && !L.pixel ? 4 : 0}>{P(fx.ao)}{P(fx.ink)}{P(blur ? fx.lens.pre : null)}{P(blur ? fx.lens.main : null)}{P(fx.paint)}{P(fx.bloom)}{P(fx.tone)}{P(fx.pixel)}{P(fx.grade)}</EffectComposer>), [fx, q, tl]);
  stage.update(t, cam); fx.lens.focus = stage.focus; fx.lens.cInf = stage.blur; if (fx.grade) fx.grade.seed = Math.round(t * tl.fps);
  // one picture per film frame: without this three.js keeps redrawing the same frame until the screenshot is taken
  useEffect(() => { let id = 0, off = false; stage.prepare(t).then(() => { if (off) return; id = requestAnimationFrame(() => { if (fresh.current) advance(performance.now()); fresh.current = false; advance(performance.now()); place(stage, t, cam); if (tl.audit) console.log("AUDIT " + JSON.stringify(stage.audit(t, cam))); drawn(); }); }); return () => { off = true; cancelAnimationFrame(id); }; }, [t0, post, advance, s]);
  return (<><primitive object={stage.root} dispose={null} />{post}</>);
};

const Caption: React.FC<{ c: Cap; t: number; tl: Timeline }> = ({ c, t, tl }) => {
  const o = tl.captions, size = o.size ?? (tl.w > tl.h ? 58 : 84), k = 0.86 + 0.14 * pop((t - c.a) / 0.12);
  return (<div style={{ position: "absolute", left: 50, right: 50, top: `${o.y ?? (tl.w > tl.h ? 82 : 73)}%`, textAlign: "center", fontFamily: "Kanit", fontWeight: 800, fontSize: size, lineHeight: 1.5, whiteSpace: "pre-wrap", transform: `scale(${k})`, color: o.color ?? (["paper", "sketch", "storybook"].includes(lookName()) ? "#3a2f3d" : "#fff"), WebkitTextStroke: `${size * (o.stroke === "none" ? 0 : look().caption.w)}px ${o.stroke && o.stroke !== "none" ? o.stroke : look().caption.stroke}`, paintOrder: "stroke fill", textShadow: "0 6px 0 rgba(32,19,31,.45)" }}>
    {c.w.map((w, i) => <span key={i} style={{ color: t >= w.a - 0.02 && t < (c.w[i + 1]?.a ?? c.b + 9) - 0.02 ? o.accent ?? (["paper", "sketch", "storybook"].includes(lookName()) ? "#e2502f" : "#ffd93b") : undefined }}>{i === c.w.length - 1 ? w.w.trimEnd() : w.w}</span>)}</div>);
};
const SpeedLines: React.FC<{ f: number; o: number }> = ({ f, o }) => (<svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, opacity: o }}>{Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * 6.283 + hash(i + Math.floor(f / 2) * 7) * 0.12, r = 620 + hash(i * 3 + Math.floor(f / 2)) * 260, w = 0.012 + hash(i + 5) * 0.016; const P = (q: number, R: number) => `${540 + Math.cos(q) * R},${960 + Math.sin(q) * R * 1.35}`; return <polygon key={i} points={`${P(a, r)} ${P(a - w, 1700)} ${P(a + w, 1700)}`} fill="#fff" />; })}</svg>);

export const Film: React.FC<{ tl: Timeline | null; fast: boolean; sub?: number }> = ({ tl }) => {
  const f = useCurrentFrame(), { fps, width, height } = useVideoConfig(), [h] = useState(() => delayRender("fonts and pictures")), [ok, set] = useState(false), t = f / fps;
  useEffect(() => { if (!tl) return; setLook(tl.look.style); Promise.all([openVideos(tl.videos).then(() => preload(tl.scenes)), document.fonts.load("700 40px Kanit", "กขค abc"), document.fonts.load("800 40px Kanit", "กขค abc")]).then(() => { set(true); continueRender(h); }); }, [tl, h]);
  const pending = useRef<number | null>(null); useLayoutEffect(() => { if (!tl || !ok) return; const d = delayRender("drawing frame " + f); pending.current = d; return () => continueRender(d); }, [f, tl, ok]);
  if (!tl || !ok) return null;
  const i = Math.max(0, tl.scenes.findIndex((s) => f < Math.round(s.b * fps))), s = tl.scenes[f >= Math.round(tl.dur * fps) ? tl.scenes.length - 1 : i], cap = tl.captions.show === false ? undefined : tl.caps.find((c) => t >= c.a - 0.03 && t < c.b);
  setLook(s.look ?? tl.look.style);                       // a scene may be drawn in a look of its own
  let white = 0, lines = 0; for (const x of s.fx) { const u = t - x.at; if (u < 0) continue; if (x.kind === "flash" || x.kind === "explosion") white = Math.max(white, 0.95 - u / (x.kind === "flash" ? x.dur ?? 0.25 : 0.14)); if (x.kind === "speedlines" && u < (x.dur ?? 0.6)) lines = 0.85; }
  if (s.transition === "flash") white = Math.max(white, 1 - (t - s.a) / 0.2);
  const next = tl.scenes[tl.scenes.indexOf(s) + 1], black = Math.max(s.transition === "fade" ? 1 - (t - s.a) / 0.3 : 0, next?.transition === "fade" ? 1 - (s.b - t) / 0.3 : 0);
  return (<AbsoluteFill style={{ background: "#20131f" }}>
    <ThreeCanvas key={s.id} frameloop="never" width={width} height={height} dpr={Math.min(2, window.devicePixelRatio || 1)} shadows={look().geo === "clay" ? "variance" : true} gl={{ preserveDrawingBuffer: true, antialias: false, stencil: false }} camera={{ fov: 40, near: 0.1, far: 400 }}><World s={s} tl={tl} t={t} drawn={() => { if (pending.current !== null) continueRender(pending.current); }} /></ThreeCanvas>
    {s.show?.length ? <Graphics list={s.show} t={t} w={width} h={height} tl={tl} /> : null}
    {lines > 0 && <SpeedLines f={f} o={lines} />}
    {white > 0 && <AbsoluteFill style={{ background: "#fff", opacity: white }} />}
    {black > 0 && <AbsoluteFill style={{ background: "#000", opacity: black }} />}
    {cap && <Caption c={cap} t={t} tl={tl} />}
    <Audio src={staticFile("mix.wav")} />
  </AbsoluteFill>);
};
