// node render.mjs <project/build> stills <frames,csv> <scale>   |   node render.mjs <project/build> parts <folder> <scale> <crf> <motion blur samples>
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { bundle } from "@remotion/bundler"; import { ensureBrowser, makeCancelSignal, openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
const [build, mode, arg, scale = "1", crf = "18", sub = "1"] = process.argv.slice(2), here = import.meta.dirname;
const candidates = [process.env.BB_CHROME, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"];
const browserExecutable = candidates.find((p) => p && fs.existsSync(p)) ?? null;
let gl = process.env.BB_GL ?? (process.platform === "linux" && !fs.existsSync("/dev/dri") && !fs.existsSync("/dev/dxg") ? "swangle" : process.platform === "linux" ? "angle-egl" : "angle");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "blobbo-bunny-"));
process.on("exit", () => fs.rmSync(outDir, { recursive: true, force: true }));     // Remotion never cleans these up by itself
if (!browserExecutable) await ensureBrowser();
const serveUrl = await bundle({ entryPoint: path.join(here, "src/index.tsx"), publicDir: path.join(path.resolve(build), "public"), outDir, onProgress: () => {} });
const chromeMode = browserExecutable ? "chrome-for-testing" : "headless-shell", open = () => openBrowser("chrome", { browserExecutable, chromeMode, chromiumOptions: { gl }, logLevel: "error" });
let puppeteerInstance = await open(), trying = gl !== "swangle";
const onBrowserLog = (l) => { if (!trying && l.type === "error" && !/404|favicon/.test(l.text)) console.error("  page: " + l.text.slice(0, 300)); };
const options = () => ({ serveUrl, browserExecutable, chromeMode, chromiumOptions: { gl }, puppeteerInstance, timeoutInMilliseconds: 240000, inputProps: { fast: process.env.BB_FAST === "1", sub: +sub }, logLevel: "error", onBrowserLog });
let o = options();
const composition = await selectComposition({ id: "Film", ...o });
if (trying) {                                              // a graphics card that is listed is not always one that works
  const probe = path.join(outDir, "probe.jpg"), quiet = console.error; console.error = () => {};
  try { await renderStill({ composition, frame: 0, output: probe, imageFormat: "jpeg", scale: 0.1, ...o, timeoutInMilliseconds: 60000 }); } catch (e) { if (process.env.BB_GL) throw e; console.log("  no usable graphics card here: drawing with the processor, which is slower"); await puppeteerInstance.close({ silent: true }); gl = "swangle"; puppeteerInstance = await open(); o = options(); }
  console.error = quiet; trying = false;
}
// a browser can vanish halfway (out of memory, a driver hiccup): open a new one and draw that piece again instead of losing the film
const gone = /clos|disconnect|crash|target|socket|protocol error|ECONNRE/i; let lost = null;
process.on("unhandledRejection", (e) => { if (gone.test(`${e?.name} ${e?.message}`) || /cancel/i.test(e?.message)) lost = e; else { console.error(e); process.exit(1); } });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), alive = () => Promise.race([puppeteerInstance.connection.send("Browser.getVersion").then(() => true, () => false), wait(8000).then(() => false)]);
const renew = async () => { console.log("  the browser stopped: opening a new one"); lost = null; await Promise.race([puppeteerInstance.close({ silent: true }).catch(() => {}), wait(5000)]); puppeteerInstance = await open(); o = options(); };
// the renderer sometimes waits for ever on a browser that is gone, so ask the browser itself
const watch = async (stop) => { while (!stop.done) { await wait(4000); if (!stop.done && !(await alive())) throw new Error("browser closed"); } };
const again = async (job) => { for (let n = 1; ; n++) { if (!(await alive())) await renew(); const stop = {}; try { return await Promise.race([job(), watch(stop)]); } catch (e) { if (n === 3 || !(lost || gone.test(`${e?.name} ${e?.message}`))) throw e; await renew(); } finally { stop.done = true; } } };
if (mode === "stills") {
  fs.mkdirSync(path.join(build, "stills"), { recursive: true });
  for (const f of arg.split(",").map(Number)) { const t = Date.now(), output = path.join(build, "stills", `${String(f).padStart(5, "0")}.jpg`); await again(() => renderStill({ composition, frame: Math.min(f, composition.durationInFrames - 1), output, imageFormat: "jpeg", jpegQuality: 90, scale: +scale, ...o })); console.log(`${output}  ${((Date.now() - t) / 1000).toFixed(1)}s`); }
} else {
  // short pieces: a render that stops halfway carries on from the last finished piece next time
  let cancel; const rate = Math.round((composition.width * composition.height * scale * scale * composition.fps * 0.25) / 1000);      // film grain never compresses: without a ceiling it makes files ten times too big
  const N = composition.durationInFrames, size = 60 * +sub, t0 = Date.now(); let did = 0; fs.mkdirSync(arg, { recursive: true });
  const todo = []; for (let a = 0; a < N; a += size) { const f = path.join(arg, `${String(a).padStart(6, "0")}.mp4`); if (!fs.existsSync(f)) todo.push([a, Math.min(N, a + size) - 1, f]); } const left = todo.reduce((n, [a, b]) => n + b - a + 1, 0); if (left < N) console.log(`  carrying on: ${N - left} of ${N} frames were already done`);
  for (const [a, b, f] of todo) { await again(() => { cancel?.(); const c = makeCancelSignal(); cancel = c.cancel; return renderMedia({ cancelSignal: c.cancelSignal, composition, frameRange: [a, b], muted: true, codec: "h264", crf: +crf, encodingMaxRate: `${rate}k`, encodingBufferSize: `${rate * 2}k`, x264Preset: "medium", outputLocation: f + ".tmp.mp4", scale: +scale, imageFormat: "jpeg", jpegQuality: 93, concurrency: process.env.BB_JOBS ? +process.env.BB_JOBS : gl === "swangle" ? Math.max(1, Math.min(os.cpus().length, Math.floor(os.totalmem() / 2.5e9))) : null,      // drawing on the processor keeps one core busy per page
      ...o }); }); fs.renameSync(f + ".tmp.mp4", f); did += b - a + 1; const s = (Date.now() - t0) / 1000; console.log(`  ${N - left + did}/${N} frames, about ${Math.ceil(((s / did) * (left - did)) / 60)} min left`); }
}
await puppeteerInstance.close({ silent: true }); process.exit(0);
