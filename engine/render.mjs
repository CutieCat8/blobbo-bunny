// node render.mjs <project/build> stills <frames,csv> <scale>   |   node render.mjs <project/build> video <out.mp4> <scale> <crf>
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { bundle } from "@remotion/bundler"; import { ensureBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
const [build, mode, arg, scale = "1", crf = "18"] = process.argv.slice(2), here = import.meta.dirname;
const candidates = [process.env.BB_CHROME, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe"];
let browserExecutable = candidates.find((p) => p && fs.existsSync(p)) ?? null;
const gl = process.env.BB_GL ?? (process.platform === "linux" && !fs.existsSync("/dev/dri") && !fs.existsSync("/dev/dxg") ? "swangle" : process.platform === "linux" ? "angle-egl" : "angle");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "blobbo-bunny-"));
process.on("exit", () => fs.rmSync(outDir, { recursive: true, force: true }));     // Remotion never cleans these up by itself
if (!browserExecutable) await ensureBrowser();
const serveUrl = await bundle({ entryPoint: path.join(here, "src/index.tsx"), publicDir: path.join(path.resolve(build), "public"), outDir, onProgress: () => {} });
const o = { serveUrl, browserExecutable, chromeMode: browserExecutable ? "chrome-for-testing" : "headless-shell", chromiumOptions: { gl }, timeoutInMilliseconds: 240000, inputProps: { fast: process.env.BB_FAST === "1" }, logLevel: "error" };
const composition = await selectComposition({ id: "Film", ...o });
if (mode === "stills") {
  fs.mkdirSync(path.join(build, "stills"), { recursive: true });
  for (const f of arg.split(",").map(Number)) { const t = Date.now(), output = path.join(build, "stills", `${String(f).padStart(5, "0")}.jpg`); await renderStill({ composition, frame: Math.min(f, composition.durationInFrames - 1), output, imageFormat: "jpeg", jpegQuality: 90, scale: +scale, ...o }); console.log(`${output}  ${((Date.now() - t) / 1000).toFixed(1)}s`); }
} else {
  const t0 = Date.now(); let last = 0; const range = process.env.BB_RANGE?.split("-").map(Number);
  await renderMedia({ composition, ...(range ? { frameRange: range } : {}), codec: "h264", crf: +crf, outputLocation: arg, scale: +scale, audioCodec: "aac", audioBitrate: "192k", imageFormat: "jpeg", jpegQuality: 92, concurrency: process.env.BB_JOBS ? +process.env.BB_JOBS : null, onProgress: ({ renderedFrames: n }) => { if (n >= last + 30) { last = n; const all = range ? range[1] - range[0] + 1 : composition.durationInFrames, s = (Date.now() - t0) / 1000; console.log(`  ${n}/${all} frames, about ${Math.ceil(((s / n) * (all - n)) / 60)} min left`); } }, ...o });
  console.log(arg);
}
process.exit(0);
