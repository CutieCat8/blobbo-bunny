"""Take a clip apart so its rhythm can be learned: shots, camera moves, sizes, colours, loudness, beat and words.
Measures what can be measured. What a shot *means*, and whether it was filmed or generated, is for whoever looks at the pictures."""
import html, json, re, subprocess
from pathlib import Path
import numpy as np

GUIDE = "https://github.com/CutieCat8/blobbo-bunny"


def _frames(v, w=160, fps=12):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(v), "-vf", f"fps={fps},scale={w}:-2", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    p = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(v)], capture_output=True, text=True).stdout or "{}")
    s = next((x for x in p.get("streams", []) if x["codec_type"] == "video"), None)
    if not s or r.returncode: raise SystemExit(f"cannot read {v}")
    W, H = s["width"], s["height"]
    if any(abs(int(d.get("rotation", 0))) in (90, 270) for d in s.get("side_data_list", [])): W, H = H, W
    h = 2 * round(w * H / W / 2); n = len(r.stdout) // (w * h * 3)
    if not n: h = 2 * int(w * H / W / 2); n = len(r.stdout) // (w * h * 3)
    return np.frombuffer(r.stdout[: n * w * h * 3], np.uint8).reshape(n, h, w, 3), fps, W, H, float(p["format"]["duration"]), s


def cuts(f, fps):
    """a cut is a jump in colour and in structure that is far above its neighbours"""
    small = f[:, ::4, ::4].astype(np.int16); d = np.abs(np.diff(small, axis=0)).mean((1, 2, 3)); hist = np.stack([np.histogramdd(x.reshape(-1, 3), bins=(6, 6, 6), range=((0, 256),) * 3)[0].ravel() for x in f[:, ::3, ::3]]); hist /= hist.sum(1, keepdims=True)
    c = .5 * np.abs(np.diff(hist, axis=0)).sum(1); out = [0]
    for i in range(len(d)):
        a, b = max(0, i - 6), i + 7; near = np.r_[d[a:i], d[i + 1:b]]; base = np.median(near) if len(near) else 0
        if d[i] > 9 and d[i] > 2.6 * base + 4 and c[i] > .18 and i + 1 - out[-1] >= max(2, int(.2 * fps)): out.append(i + 1)
    k = [0]                                              # a flash is not a shot: join pieces under a quarter of a second to the next one
    for a, b in zip(out, [*out[1:], len(f)]):
        if a and b - a < .26 * fps: continue
        if a: k.append(a)
    return k


def move(f):
    """camera movement from how the whole picture shifts and grows between the first and last frames of a shot"""
    if len(f) < 4: return "still", {}
    try: import cv2
    except ImportError: return "not measured (pip install opencv-python-headless)", {}
    g = [cv2.cvtColor(x, cv2.COLOR_RGB2GRAY) for x in f[:: max(1, len(f) // 14)]]; zoom, dx, dy, jit = 0.0, 0.0, 0.0, []
    for a, b in zip(g, g[1:]):
        p = cv2.goodFeaturesToTrack(a, 140, .01, 5)
        if p is None or len(p) < 12: continue
        q, ok, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None); k = ok.ravel() == 1
        if k.sum() < 10: continue
        M, _ = cv2.estimateAffinePartial2D(p[k], q[k], ransacReprojThreshold=1.2)
        if M is None: continue
        s = float(np.hypot(M[0, 0], M[1, 0])); c = np.array([a.shape[1] / 2, a.shape[0] / 2, 1]); t = M @ c - c[:2]; zoom += np.log(s); dx += t[0] / a.shape[1]; dy += t[1] / a.shape[0]; jit.append(t / a.shape[1])
    m = {"zoom": round(float(zoom), 3), "x": round(float(dx), 3), "y": round(float(dy), 3)}; j = float(np.std(np.diff(np.array(jit), axis=0))) if len(jit) > 3 else 0
    if j > .013 and abs(zoom) < .12: return "handheld", m
    k = max((abs(zoom) / .06, "push" if zoom > 0 else "pull"), (abs(dx) / .07, "right" if dx < 0 else "left"), (abs(dy) / .07, "sink" if dy < 0 else "rise"))
    return (k[1] if k[0] > 1 else "still"), m


def palette(f, k=5):
    x = f[:, ::6, ::6].reshape(-1, 3).astype(float); x = x[:: max(1, len(x) // 4000)]; r = np.random.default_rng(3); c = x[r.choice(len(x), k, replace=False)]
    for _ in range(12):
        a = ((x[:, None] - c) ** 2).sum(-1).argmin(1); c = np.stack([x[a == i].mean(0) if (a == i).any() else c[i] for i in range(k)])
    n = np.bincount(a, minlength=k); return ["#%02x%02x%02x" % tuple(int(v) for v in c[i]) for i in np.argsort(-n) if n[i]]


def beat(x, sr):
    """tempo from the spacing of sudden sounds; None when nothing repeats"""
    h = sr // 100; e = np.log1p(200 * np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1))); o = np.maximum(0, np.diff(e)); o -= o.mean()
    if len(o) < 400 or not o.any(): return None, []
    ac = np.correlate(o, o, "full")[len(o) - 1:]; lag = np.arange(30, 100); s = ac[lag] / ac[0] * np.exp(-.5 * (np.log2(6000 / lag / 115) / .9) ** 2); i = int(s.argmax())
    if ac[lag[i]] / ac[0] < .12: return None, []
    P = lag[i]; ph = max(range(P), key=lambda q: o[q::P].sum()); return round(6000 / P, 1), [(ph + P * j) / 100 for j in range(int((len(o) - ph) / P))]


def split(video, out):
    """voice.wav and music.wav out of a finished mix (Spleeter, runs offline after one download)"""
    import voice, soundfile as sf
    S = voice._sherpa(); d = voice._fetch("https://github.com/k2-fsa/sherpa-onnx/releases/download/source-separation-models/sherpa-onnx-spleeter-2stems-fp16.tar.bz2", "sherpa-onnx-spleeter-2stems-fp16", "34 MB")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-f", "f32le", "-ac", "2", "-ar", "44100", "-"], capture_output=True).stdout; x = np.frombuffer(raw, np.float32).reshape(-1, 2)
    m = S.OfflineSourceSeparation(S.OfflineSourceSeparationConfig(model=S.OfflineSourceSeparationModelConfig(spleeter=S.OfflineSourceSeparationSpleeterModelConfig(vocals=str(d / "vocals.fp16.onnx"), accompaniment=str(d / "accompaniment.fp16.onnx")), num_threads=2)))
    r = m.process(sample_rate=44100, samples=np.ascontiguousarray(x.T))
    for name, stem in zip(("voice", "music"), r.stems): sf.write(out / f"{name}.wav", np.asarray(stem.data).T, r.sample_rate)
    return out / "voice.wav"


def run(video, lang="th", apart=False):
    import bb, listen
    from voice import VoiceError, read_audio
    v = Path(video); f, fps, W, H, dur, st = _frames(v); out = Path(v.stem + "-analysis"); out.mkdir(exist_ok=True); b = [*cuts(f, fps), len(f)]; rows, files = [], []
    try: x, sr = read_audio(v, 16000)
    except VoiceError: x, sr = np.zeros(1600, np.float32), 16000
    sound = np.abs(x).max() > 1e-3; bpm, beats = beat(x, sr) if sound else (None, []); words = []; ear = x
    if sound and apart: ear = read_audio(split(v, out), 16000)[0]          # words are easier to hear without the music
    if sound:
        try:
            rec = listen.recogniser(lang)
            for t, c in listen.chunks(ear, sr):
                w = listen.hear(rec, c, sr)
                if w: words.append({"at": round(t, 2), "until": round(t + len(c) / sr, 2), "text": w})
        except VoiceError as e: print(e)
    for i, (s, e) in enumerate(zip(b, b[1:])):
        c = f[s:e]; mv, m = move(c); jpg = out / f"{i + 1:03}.jpg"; subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{(s + e) / 2 / fps:.3f}", "-i", str(v), "-frames:v", "1", "-vf", "scale=540:-2", str(jpg)])
        if not jpg.is_file(): continue
        files.append(jpg); motion = float(np.abs(np.diff(c[:, ::4, ::4].astype(np.int16), axis=0)).mean()) if len(c) > 1 else 0
        rows.append({"shot": i + 1, "start": round(s / fps, 2), "end": round(min(dur, e / fps), 2), "length": round((e - s) / fps, 2), "camera": mv, "measured": m, "light": round(float(c.mean()) / 255, 2), "movement": round(motion, 1), "colours": palette(c), "on_beat": bool(beats and s and min(abs(s / fps - q) for q in beats) < .09), "words": " ".join(w["text"] for w in words if w["at"] < e / fps and w["until"] > s / fps)[:160]})
    loud = re.findall(r"I:\s+(-?[\d.]+) LUFS", subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(v), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr)
    L = [r["length"] for r in rows]; info = {"file": v.name, "seconds": round(dur, 2), "size": [W, H], "shots": len(rows), "average_shot": round(dur / len(rows), 2), "median_shot": round(float(np.median(L)), 2), "first_cut": rows[0]["end"], "loudness_lufs": float(loud[-1]) if loud and sound else None, "bpm": bpm, "cuts_on_beat": f"{sum(r['on_beat'] for r in rows)}/{len(rows) - 1}" if bpm else None, "transcript": words, "list": rows}
    (out / "shots.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8"); bb.sheet(files, out / "sheet.jpg", [f"{r['shot']}: {r['start']}s ({r['length']}s) {r['camera'][:8]}" for r in rows]); report(info, out)
    print(f"{info['shots']} shots, {info['average_shot']} s each (middle {info['median_shot']}), first cut at {info['first_cut']} s, {info['loudness_lufs']} LUFS, {bpm or 'no steady'} bpm\n-> {out}/report.html, sheet.jpg, shots.json" + (", voice.wav, music.wav" if sound and apart else ""))


def report(d, out):
    E = html.escape; T = d["seconds"]
    bars = "".join(f'<a href="#s{r["shot"]}" title="{r["shot"]}: {r["length"]} s" style="left:{r["start"] / T * 100:.2f}%;width:{r["length"] / T * 100:.2f}%;background:{(r["colours"] or ["#999"])[0]}"></a>' for r in d["list"])
    rows = "".join(f'<section id="s{r["shot"]}"><img src="{r["shot"]:03}.jpg" alt="shot {r["shot"]}"><div><h2>{r["shot"]}<small>{r["start"]} – {r["end"]} s</small></h2><p><b>{r["length"]} s</b> · camera: <b>{E(r["camera"])}</b>{" · on the beat" if r["on_beat"] else ""}</p><p class="c">{"".join(f"<i style=background:{c}></i>" for c in r["colours"])}</p><p>{E(r["words"])}</p></div></section>' for r in d["list"])
    facts = [("Length", f"{T} s"), ("Shots", d["shots"]), ("Average shot", f"{d['average_shot']} s"), ("First cut", f"{d['first_cut']} s"), ("Loudness", f"{d['loudness_lufs']} LUFS" if d["loudness_lufs"] else "–"), ("Tempo", f"{d['bpm']} bpm" if d["bpm"] else "–"), ("Cuts on the beat", d["cuts_on_beat"] or "–")]
    (out / "report.html").write_text(f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{E(d["file"])}: shot by shot</title><style>
body{{font:17px/1.55 system-ui,sans-serif;margin:0 auto;max-width:900px;padding:32px 20px;background:#fffaf4;color:#2b2338}}h1{{font-size:28px;margin:0 0 20px}}dl{{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:14px;margin:0 0 24px}}dt{{font-size:13px;color:#766b84}}dd{{margin:0;font-weight:700;font-size:20px}}nav{{position:relative;height:44px;margin-bottom:32px}}nav a{{position:absolute;top:0;bottom:0;border-right:2px solid #fffaf4;border-radius:4px}}section{{display:flex;gap:22px;padding:20px 0;border-top:1px solid #eadfd3}}section img{{width:150px;border-radius:10px;align-self:flex-start}}h2{{margin:0;font-size:22px}}h2 small{{font-weight:400;font-size:15px;color:#766b84;margin-left:10px}}p{{margin:6px 0}}.c i{{display:inline-block;width:30px;height:18px;border-radius:5px;margin-right:4px}}</style>
<h1>{E(d["file"])}</h1><dl>{"".join(f"<div><dt>{k}</dt><dd>{v}</dd></div>" for k, v in facts)}</dl><nav>{bars}</nav>{rows}</html>''', encoding="utf-8")


def remake(folder, new):
    """the rhythm of the clip as an empty film: same shot lengths and camera moves, none of its words, people or pictures"""
    d = json.loads((Path(folder) / "shots.json").read_text(encoding="utf-8")); p = Path(new)
    if (p / "film.json").exists(): print("There is already a film.json there."); return 1
    size, scenes, cam, t0 = ["close", "full", "medium", "low", "wide", "hero"], [], [], 0.0; W, H = d["size"]; group = []
    for i, r in enumerate(d["list"]):
        group.append(r)
        if r["end"] - group[0]["start"] >= 6 or r is d["list"][-1]:
            a = group[0]["start"]; talk = any(q["words"] for q in group)
            scenes.append({"id": f"part{len(scenes) + 1}", "set": "studio", "color": group[0]["colours"][0], "dur": round(group[-1]["end"] - a, 2), "lines": [{"who": "hero", "text": f"(your line, about {max(2, round((group[-1]['end'] - a) * 4.5))} syllables)"}] if talk else [], "actors": [{"id": "hero", "at": [0, 0]}],
                           "camera": [{"at": round(q["start"] - a, 2), "shot": size[(q["shot"] - 1) % 6], "on": "hero", "angle": (12, -14, 22)[q["shot"] % 3], "move": q["camera"] if q["camera"] in ("push", "pull", "left", "right", "rise", "sink", "handheld") else "push"} for q in group]}); group = []
    f = {"title": "", "lang": "th", "size": [1080, 1920] if H > W else [1920, 1080] if W > H else [1080, 1080], "voice": {"provider": "silent"}, "music": {"mood": "playful"}, "look": {"style": "soft"}, "cast": [{"id": "hero"}], "scenes": scenes}
    (p / "assets").mkdir(parents=True, exist_ok=True); (p / "film.json").write_text(json.dumps(f, ensure_ascii=False, indent=1), encoding="utf-8"); print(f"{p}/film.json: {len(scenes)} scenes, {d['seconds']} s, {d['shots']} camera set-ups. Write your own story into it.")
