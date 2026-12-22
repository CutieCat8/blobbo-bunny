#!/usr/bin/env python3
"""blobbo-bunny: film.json in, finished film out.

Make a film
  bb.py doctor                         what is installed, what is missing
  bb.py new <folder> [--story NAME]    start a project from an example
  bb.py build <folder>                 voice, word times, lip-sync, physics, sound mix, captions
  bb.py audit <folder>                 faces out of frame, captions on mouths, dull cuts (instant, no drawing)
  bb.py stills <folder> [t t t]        test pictures at these seconds (default: every camera set-up) + contact sheet
  bb.py render <folder> [--draft] [--blur N]   the finished mp4; carries on if it was stopped halfway
  bb.py check <file.mp4 or folder>     frozen or black frames, loudness, length
  bb.py looks <folder> [name ...]      the same moment in every style, to choose from
  bb.py cover <folder> --text "..."    three cover pictures with big text

Voice and sound
  bb.py voices [say "text"]            every voice and character; "say" writes samples to voices-demo/
  bb.py voice <folder>                 list every line that needs a recording (provider "file")
  bb.py listen <folder>                does the voice say what was written?
  bb.py transcribe <video or audio> [--lang th]
  bb.py sfx list | demo | import <zip-or-folder> [--credit "..."]

Pictures from outside models (your own key)
  bb.py gen <folder> "prompt" --provider openai|gemini|fal|replicate|sdwebui|comfyui [--video]

Learn from a clip
  bb.py analyze <video> [--split]      shots, camera moves, colours, loudness, beat, words -> report.html
  bb.py remake <analysis folder> <new folder>   a film.json with the same rhythm and empty lines

Run a channel
  bb.py hook "<line>" ...              score opening lines (Thai or English)
  bb.py title "<title>" ... [--thumb "text"]
  bb.py chapters <subs.srt>            YouTube chapters that follow YouTube's rules
  bb.py trim <subs.srt> [--video v.mp4]   silence, filler and repeats; cuts them if a video is given
  bb.py shorts <subs.srt>              Shorts hiding inside a long video
  bb.py retention <export.csv> [--subs subs.srt]   where people left and what was being said
  bb.py outliers <videos.json>         ideas that beat their own channel
"""
import argparse, json, os, re, shutil, subprocess, sys, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT, ENGINE = HERE.parent, HERE.parent / "engine"
sys.path[:0] = [str(HERE), str(HERE / "vendor")]
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
AUDIO = (".wav", ".mp3", ".ogg", ".flac")


def run(cmd, **k):
    return subprocess.run([str(c) for c in cmd], **k)


def doctor(_):
    from importlib.util import find_spec
    ok = True
    def row(good, name, fix="", need=True):
        nonlocal ok
        ok &= bool(good) or not need
        print(f"  {'ok ' if good else ('NO ' if need else ' - ')} {name}" + ("" if good else f"   -> {fix}"))
    print("Needed")
    row(sys.version_info >= (3, 10), f"Python {sys.version.split()[0]}", "Python 3.10 or newer")
    node = shutil.which("node"); v = run([node, "-v"], capture_output=True, text=True).stdout.strip() if node else ""
    row(node and int(v[1:].split(".")[0]) >= 20, f"Node {v}", "install Node 20 or newer")
    row(shutil.which("ffmpeg"), "ffmpeg", "sudo apt install ffmpeg  |  brew install ffmpeg  |  winget install Gyan.FFmpeg")
    for m in ("numpy", "scipy", "PIL", "pythainlp"):
        row(find_spec(m), m, "pip install -r requirements.txt")
    row((ENGINE / "node_modules/remotion").is_dir(), "engine packages", f"npm install --prefix \"{ENGINE}\"")
    print("Voices (one is enough)")
    row(find_spec("pythaitts"), "paradee     Thai, free, any computer (default)", "pip install pythaitts", False)
    row(find_spec("voxcpm"), "voxcpm      free, runs here, commercial use allowed", "pip install voxcpm", False)
    row(os.getenv("ELEVENLABS_API_KEY"), "elevenlabs  paid", "put ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in the project's .env", False)
    row(find_spec("sherpa_onnx"), "kokoro      English and Chinese, free, any computer", "pip install -r requirements.txt", False)
    row(find_spec("sherpa_onnx"), "piper       about 35 languages, free, licence differs per voice", "pip install -r requirements.txt", False)
    print("\nReady." if ok else "\nFix the lines marked NO first.")
    return 0 if ok else 1


def new(a):
    p = Path(a.folder)
    if (p / "film.json").exists():
        print("There is already a film.json here. Pick another folder."); return 1
    src = ROOT / "examples" / a.story / "film.json"
    if not src.is_file():
        print("No example called", a.story, "- choose:", ", ".join(sorted(d.name for d in (ROOT / "examples").iterdir() if d.is_dir()))); return 1
    for d in ("assets", "voice"):
        (p / d).mkdir(parents=True, exist_ok=True)
    shutil.copy(src, p / "film.json")
    (p / ".gitignore").write_text(".env\nbuild/\n")
    print(f"Created {p}/film.json (a copy of the '{a.story}' example). Rewrite it, then: bb.py build {p}")


def voice_list(a):
    film = json.loads((Path(a.folder) / "film.json").read_text(encoding="utf-8-sig"))
    print("Record one file per line (wav, mp3 or m4a), in the folder voice/:\n")
    for i, s in enumerate(film["scenes"]):
        for k, ln in enumerate(s.get("lines", [])):
            slot = f"{s.get('id', i + 1)}_{k + 1}"
            have = any((Path(a.folder) / "voice" / (slot + e)).is_file() for e in (*AUDIO, ".m4a"))
            print(f"  [{'x' if have else ' '}] {slot}.wav  {ln.get('who', 'narrator')}: {ln['text']}" + (f"   ({ln['emotion']})" if ln.get("emotion") else ""))


def build(a):
    import timeline
    r = timeline.build(a.folder)
    print(f"{r['seconds']} s, {r['scenes']} scenes, {r['captions']} captions, {r['loudness_lufs']} LUFS")
    if r["noncommercial_voice"]:
        print("NOTE: draft voice (MMS) is licensed CC-BY-NC 4.0. Switch to voxcpm, elevenlabs or file before any monetised upload.")
    return 0


def listen_(a):
    import character, listen, timeline
    from words import TH
    film = timeline.load(a.folder); recs = {}; bad = 0; lang = film.get("lang", "th")
    for slot, ln, cfg in timeline.lines(film, Path(a.folder).resolve()):
        if cfg.get("provider") == "silent": continue
        k = "th" if TH.search(ln["text"]) else lang if lang != "th" else "en"; rec = recs.setdefault(k, None) or recs.__setitem__(k, listen.recogniser(k)) or recs[k]
        x, sr, _ = timeline._speak(ln, cfg, slot, timeline.cache_dir(a.folder)); want = ln.get("say") or ln["text"]; x = character.change(x, sr, *character.CHARACTERS[cfg["character"]][:5]) if cfg.get("character") else x; got = listen.hear(rec, x, sr); e = listen.error(want, got); bad += e > .15
        print(f"{'??' if e > .15 else 'ok'} {slot:12} {100 - 100 * e:3.0f}%  {want}" + (f"\n{'':21}heard: {got}" if e > .05 else ""))
    print("\nLines marked ?? may be mispronounced. Add a \"say\" spelling that sounds right, then listen again. The recogniser also makes mistakes: names and slang can be fine." if bad else "\nEvery line came through clearly.")


def transcribe(a):
    import listen
    from voice import read_audio
    x, sr = read_audio(a.media, 16000); rec = listen.recogniser(a.lang); out = []
    for t, c in listen.chunks(x, sr):
        w = listen.hear(rec, c, sr)
        if w: out.append(f"[{int(t) // 60:02}:{t % 60:05.2f}] {w}"); print(out[-1])
    f = Path(Path(a.media).stem + "-transcript.txt"); f.write_text("\n".join(out) + "\n", encoding="utf-8"); print("->", f)


def _tl(folder):
    f = Path(folder) / "build/public/timeline.json"
    if not f.is_file():
        raise SystemExit(f"Nothing built yet. Run: bb.py build {folder}")
    if f.stat().st_mtime < (Path(folder) / "film.json").stat().st_mtime:
        raise SystemExit(f"film.json changed after the last build. Run: bb.py build {folder}")
    return json.loads(f.read_text(encoding="utf-8"))


def _render(folder, *args, fast=False):
    if not (ENGINE / "node_modules").is_dir():
        raise SystemExit(f"Install the engine first: npm install --prefix \"{ENGINE}\"")
    return run(["node", ENGINE / "render.mjs", Path(folder) / "build", *args], env={**os.environ, **({"BB_FAST": "1"} if fast else {})}).returncode


def sheet(files, out, labels, cols=5):
    from PIL import Image, ImageDraw
    ims = [Image.open(f).convert("RGB") for f in files]; w = 270 if ims[0].height > ims[0].width else 400; cols = min(cols if w == 270 else 4, len(ims)); h = round(w * ims[0].height / ims[0].width)
    s = Image.new("RGB", (cols * w, -(-len(ims) // cols) * (h + 20)), "#111")
    for i, im in enumerate(ims):
        x, y = i % cols * w, i // cols * (h + 20); s.paste(im.resize((w - 4, h)), (x, y + 20)); ImageDraw.Draw(s).text((x + 4, y + 5), labels[i], fill="#ffd93b")
    s.save(out, quality=88); print("contact sheet:", out)


def stills(a):
    tl = _tl(a.folder)
    at = a.times or sorted({round(min(c["at"] + .55, s["b"] - .05), 2) for s in tl["scenes"] for c in s["camera"]})
    fr = [int(t * tl["fps"]) for t in at]
    d = Path(a.folder) / "build/stills"; shutil.rmtree(d, ignore_errors=True)
    rc = _render(a.folder, "stills", ",".join(map(str, fr)), a.scale)
    fs = [d / f"{f:05}.jpg" for f in fr]
    if not rc and all(f.is_file() for f in fs):
        sheet(fs, Path(a.folder) / "build/sheet.jpg", [f"{t}s" for t in at])
    return rc


def _join(folder, tl, parts, out, blur, crf, rate="16M"):
    """glue the pieces, mix the sub-frames into motion blur, add the sound"""
    lst = parts / "list.txt"; lst.write_text("".join(f"file '{p.name}'\n" for p in sorted(parts.glob("[0-9]*.mp4"))), encoding="utf-8")
    v = ["-c:v", "copy"] if blur == 1 else ["-vf", f"tmix=frames={max(2, blur * 3 // 4)},fps={tl['fps']}:round=down", "-c:v", "libx264", "-crf", crf, "-maxrate", rate, "-bufsize", rate, "-preset", "medium", "-pix_fmt", "yuv420p"]
    return run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-i", lst, "-i", Path(folder) / "build/public/mix.wav", "-map", "0:v", "-map", "1:a", *v, "-c:a", "aac", "-b:a", "192k", "-t", f"{tl['dur']:.3f}", "-movflags", "+faststart", out]).returncode


def render(a):
    import hashlib
    tl = _tl(a.folder); name = re.sub(r"[^\w\u0E00-\u0E7F -]", "", tl["title"]).strip().replace(" ", "-") or "film"; n = 1
    while (out := Path(a.folder) / f"{name}{'-draft' if a.draft else ''}-v{n}.mp4").exists(): n += 1
    scale, blur, crf = a.scale or ("0.5" if a.draft else "1"), max(1, a.blur), "23" if a.draft else "17"
    src = b"".join(p.read_bytes() for p in sorted((ENGINE / "src").rglob("*.ts*"))) + (Path(a.folder) / "build/public/timeline.json").read_bytes()
    parts = Path(a.folder) / "build/parts" / hashlib.sha256(src + f"{scale}|{a.draft}|{blur}".encode()).hexdigest()[:12]
    for old in parts.parent.glob("*"):
        if old != parts: shutil.rmtree(old, ignore_errors=True)
    if _render(a.folder, "parts", parts.resolve(), scale, crf, str(blur), fast=a.draft or a.fast):
        print("The render stopped. Run the same command again: it carries on from the last finished piece."); return 1
    return _join(a.folder, tl, parts, out, blur, crf) or check(argparse.Namespace(target=str(out)))


def _probe(v):
    d = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v], capture_output=True, text=True).stdout or "{}")
    if not d.get("streams"):
        raise SystemExit(f"cannot read {v}")
    return d


def check(a):
    t = Path(a.target); vids = [t] if t.is_file() else sorted(t.glob("*.mp4"), key=lambda p: p.stat().st_mtime)
    if not vids:
        print("No mp4 to check yet."); return 1
    v = vids[-1]; d = _probe(v); bad = []
    log = run(["ffmpeg", "-hide_banner", "-nostats", "-i", v, "-vf", "blackdetect=d=0.2:pix_th=0.04,freezedetect=n=0.0006:d=0.5", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    for m in re.finditer(r"black_start:([\d.]+) black_end:([\d.]+)", log): bad.append(f"black picture {m[1]}-{m[2]} s")
    for m in re.finditer(r"freeze_start: ([\d.]+)", log): bad.append(f"frozen picture from {float(m[1]):.1f} s")
    I = re.findall(r"I:\s+(-?[\d.]+|-inf) LUFS", log); P = re.findall(r"Peak:\s+(-?[\d.]+|-inf) dBFS", log)
    if not any(s["codec_type"] == "audio" for s in d["streams"]): bad.append("no sound")
    if I and float(I[-1]) < -17: bad.append(f"quiet: {I[-1]} LUFS (aim for about -14)")
    if P and float(P[-1]) > -0.3: bad.append(f"peaks too hot: {P[-1]} dBFS")
    s = next(s for s in d["streams"] if s["codec_type"] == "video")
    print(f"{v}: {s['width']}x{s['height']}, {float(d['format']['duration']):.1f} s, {I[-1] if I else '?'} LUFS, peak {P[-1] if P else '?'} dBFS")
    print("\n".join("  ! " + b for b in bad) if bad else "  clean")
    return 1 if bad else 0


TH_STAKE = "ตาย|พัง|ระเบิด|เสีย|แพ้|ห้าม|อย่า|หยุด|หาย|เจ๊ง|เสี่ยง|อันตราย|ผิด|จับ|หนี|รอด|สุดท้าย"
TH_GAP = "ทำไม|ยังไง|อะไร|แต่|จนกระทั่ง|ก่อนที่|ไม่มีใคร|เกือบ|ความลับ|จริงๆ|ถ้า|ทั้งที่|แค่|กลับ"
EN_STAKE, EN_GAP = r"\b(lose|lost|die|dead|broke|never|stop|risk|fail|explod\w+|illegal|worst|last)\b", r"\b(why|how|what|but|until|before|nobody|almost|except|if|yet|only|just)\b"


def hook_score(t):
    """Rough, on purpose: it catches weak lines. It cannot predict views."""
    import words
    syl = sum(words.weight(w) for w in words.split(t)); th = bool(words.TH.search(t))
    num = len(re.findall(r"\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน", t))
    sc = {"specific": min(100, 40 + 30 * num), "stakes": min(100, 30 + 35 * len(re.findall(TH_STAKE if th else EN_STAKE, t, re.I))),
          "curiosity": min(100, 25 + 28 * len(re.findall(TH_GAP if th else EN_GAP, t, re.I)) + 15 * t.strip().endswith("?")),
          "length": 100 if 9 <= syl <= 26 else max(20, 100 - 7 * (9 - syl if syl < 9 else syl - 26)),
          "clean start": 10 if re.match(r"\s*(สวัสดี|วันนี้|ยินดีต้อนรับ|คลิปนี้|hi\b|hey|hello|welcome|today|in this video)", t, re.I) else 100}
    return round(.6 * sum(sc.values()) / 5 + .4 * min(sc.values())), sc


def hook(a):
    for v, t, sc in sorted(((*hook_score(t)[:1], t, hook_score(t)[1]) for t in a.lines), key=lambda r: -r[0]):
        print(f"{v:3}  {t}\n     " + "  ".join(f"{k} {x}" for k, x in sc.items()) + f"   weakest: {min(sc, key=sc.get)}")


def title(a):
    import channel
    for v, t, notes in channel.title(a.titles, a.thumb): print(f"{v:3}  {t}" + "".join(f"\n     - {n}" for n in notes))


def chapters(a):
    import channel
    print("\n".join(f"{channel.stamp(t)} {x}" for t, x in channel.chapters(channel.cues(a.subs), a.count))); print("\n(The names are the first words spoken there: rewrite each as a promise.)")


def trim(a):
    import channel
    cs = channel.cues(a.subs); cuts = channel.trim(cs, a.floor); gone = sum(e - b for b, e, *_ in cuts)
    for b, e, k, t in cuts: print(f"  {b:8.2f} - {e:8.2f}  {k}  {t[:60]}")
    print(f"{len(cuts)} cuts, {gone:.1f} s shorter: {channel.stamp(cs[-1][1])} -> {channel.stamp(cs[-1][1] - gone)}")
    if a.video and cuts:
        out = Path(a.video).with_name(Path(a.video).stem + "-trimmed.mp4"); return channel.apply_trim(a.video, cuts, out) or print("->", out)


def shorts(a):
    import channel
    for v, s, e, first, last in channel.shorts(channel.cues(a.subs)): print(f"{channel.stamp(s)} - {channel.stamp(e)}  ({e - s:.0f} s)\n   opens: {first[:80]}\n   ends:  {last[:80]}")


def retention(a):
    import channel
    cs = channel.cues(a.subs) if a.subs else None; r = channel.retention(a.csv, cs, a.length); u = r["unit"]; at = lambda t: channel.stamp(t) if u == "s" else f"{t:.0f}%"
    print(f"average watched: {r['average']:.0f}%\nopening: lost {r['opening'][1]:.0f} points by {at(r['opening'][0])}" + ("  <- fix the first line before anything else" if r["opening"][1] > 35 else ""))
    for t, d, said in r["cliffs"]: print(f"cliff:   -{d:.1f} at {at(t)}" + (f"   while saying: {said[:70]}" if said else ""))
    print(f"leak:    {r['slide']:.1f} points a {'minute' if u == 's' else 'tenth'} through the middle")
    for t, d in r["again"]: print(f"replayed: +{d:.1f} at {at(t)}   (people went back for this: make more of it)")


def outliers(a):
    import channel
    rows, thin = channel.outliers(json.loads(Path(a.videos).read_text(encoding="utf-8-sig")), a.min)
    for m, v in rows: print(f"{m:5.1f}x  {v['title']}  ({v['channel']}, {v['views']:,})")
    if thin: print("too few videos to judge (4 needed):", ", ".join(thin))
    if not rows: print("nothing beat its own channel by that much")


def gen(a):
    import gen as G
    from voice import load_env
    load_env(Path(a.folder)); film = Path(a.folder) / "film.json"; look = a.look or (json.loads(film.read_text(encoding="utf-8-sig")).get("look", {}).get("style", "soft") if film.is_file() else None)
    try: f = G.make(a.prompt, a.folder, a.provider, a.name, None if look == "none" else look, model=a.model, shape=a.shape, video=a.video, cutout=a.cutout, seconds=a.seconds)
    except G.GenError as e: print(e); return 1
    print(f"{f}\nUse it: \"background\": \"{f.name}\"  or  {{\"kind\": \"{'video' if f.suffix in ('.mp4', '.webm', '.gif') else 'image'}\", \"src\": \"{f.name}\", \"at\": [0, -1]}}")


def audit(a):
    _tl(a.folder); b = Path(a.folder) / "build"
    r = run(["node", ENGINE / "audit.mjs", b / "public"], capture_output=True, text=True)
    if r.returncode: print(r.stderr[-900:]); return 1
    rows = json.loads((b / "audit.json").read_text(encoding="utf-8"))
    for x in rows: print(f"  {x['t']:6.2f}s  {x['scene']}: {x['what']}\n           -> {x['fix']}")
    print(f"{len(rows)} things to look at" if rows else "clean: faces, captions and cuts are fine"); return 0


def looks(a):
    import timeline
    tl = _tl(a.folder); t = a.at if a.at is not None else min(tl["scenes"][0]["a"] + 1.2, tl["scenes"][0]["b"] - .1); f = Path(a.folder) / "build/public/timeline.json"; keep = f.read_text(encoding="utf-8"); files, names = [], a.names or timeline.LOOKS
    try:
        for n in names:
            d = json.loads(keep); d["look"] = {**d["look"], "style": n}; f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
            if _render(a.folder, "stills", str(int(t * tl["fps"])), "0.4", fast=True): return 1
            o = Path(a.folder) / f"build/look-{n}.jpg"; shutil.move(Path(a.folder) / f"build/stills/{int(t * tl['fps']):05}.jpg", o); files.append(o)
    finally: f.write_text(keep, encoding="utf-8")
    sheet(files, Path(a.folder) / "build/looks.jpg", names, 6)


def cover(a):
    """three layouts of the same moment: people choose the cover before they choose the video"""
    tl = _tl(a.folder); s = tl["scenes"][0]; t = a.at if a.at is not None else min(s["a"] + .8, s["b"] - .1); f = Path(a.folder) / "build/public/timeline.json"; keep = f.read_text(encoding="utf-8"); out = Path(a.folder) / "covers"; out.mkdir(exist_ok=True); W, H = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080)}[a.shape]; files = []
    try:
        wide, one = W > H, a.text.replace("\\n", "\n"); flat = one.replace("\n", " "); fit = lambda t, most, room: round(min(most, room / max(2.5, max(len(re.sub(r"[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]", "", q)) for q in t.split("\n")) * .62)))
        for i, (g, near, shift, lift) in enumerate((
                ({"kind": "title", "text": one, "x": 27 if wide else 50, "y": 46 if wide else 17, "w": 52 if wide else 94, "size": fit(one, 300 if wide else 230, 900 if wide else 1000)}, .62 if wide else .74, -.85 if wide else 0, 0 if wide else .32),
                ({"kind": "big", "text": one, "x": 73 if wide else 50, "y": 50 if wide else 80, "w": 52 if wide else 96, "size": fit(one, 330 if wide else 300, 900 if wide else 1000), "tilt": -5}, .6 if wide else .74, .85 if wide else 0, 0 if wide else -.3),
                ({"kind": "tape", "text": flat, "y": 80 if wide else 74, "scale": 1.7}, .58 if wide else .74, 0, -.12))):
            d = json.loads(keep); d.update(w=W, h=H, caps=[]); q = next(x for x in d["scenes"] if x["a"] <= t < x["b"]); q["show"] = [{**g, "at": t - 3, "until": t + 3}]; c = dict(([c for c in q["camera"] if c["at"] <= t] or [{}])[-1]); base = {"extreme": 1.75, "macro": 2.1, "close": 2.9, "medium": 4.3, "wide": 11, "establishing": 17, "low": 3.6, "hero": 3.4, "two": 5}.get(c.get("shot"), 6.2)
            q["camera"] = [{**c, "at": q["a"], "move": "none", "shot": a.shot or "full", "dist": max(2.0, c.get("dist", base) * near), "shift": shift, "lift": lift, "height": c.get("height", .75)}]
            d["look"].pop("quality", None); f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
            if _render(a.folder, "stills", str(int(t * tl["fps"])), "1", fast=a.draft): return 1
            o = out / f"cover-{i + 1}.jpg"; shutil.move(Path(a.folder) / f"build/stills/{int(t * tl['fps']):05}.jpg", o); files.append(o)
    finally: f.write_text(keep, encoding="utf-8")
    sheet(files, out / "covers.jpg", ["1 title", "2 big", "3 tape"], 3)


def voices(a):
    import character, voice
    if a.what != "say":
        print("Thai (paradee) characters:", ", ".join(character.CHARACTERS), "\n  use: \"voice\": {\"character\": \"uncle\"}   (they work on every provider)\n\nEnglish and Chinese (kokoro):", ", ".join(voice.KOKORO_VOICES), "\n\nOther languages (piper): names look like es_ES-davefx-medium, de_DE-thorsten-medium, fr_FR-siwis-medium. See references/voice.md"); return
    from dsp import write_wav; from timeline import _resample; import numpy as np
    d = Path("voices-demo"); d.mkdir(exist_ok=True); x, sr, _ = voice.say(a.text or "ลุงขับตุ๊กตุ๊กไปดวงจันทร์ แล้วลืมกระเป๋าตังค์", {}, "")
    for n, c in character.CHARACTERS.items(): y = _resample(character.change(x, sr, *c[:5]), sr, c[5]); write_wav(str(d / f"{n}.wav"), np.stack([y, y]) * .8); print(d / f"{n}.wav")


def analyze_(a):
    import analyze; return analyze.run(a.video, a.lang, a.split)


def remake(a):
    import analyze; return analyze.remake(a.analysis, a.folder)


def sfx(a):
    import soundbank
    if a.what == "list":
        print("sounds:", ", ".join(soundbank.names())); print("music:", ", ".join(soundbank.MOODS)); return
    if a.what == "demo":
        soundbank.demo("sounds-demo.wav"); print("sounds-demo.wav:", ", ".join(soundbank.names())); return
    src = Path(a.src or ""); dst = ROOT / "sounds"; dst.mkdir(exist_ok=True); done = []
    if not a.src or not src.exists():
        print("Give a zip or folder: bb.py sfx import pack.zip --credit \"Pack name, CC0, link\""); return 1
    clean = lambda n: re.sub(r"[^\w-]+", "_", Path(n).stem).strip("_").lower()
    if src.is_dir():
        for f in src.rglob("*"):
            if f.suffix.lower() in AUDIO: shutil.copy(f, dst / (clean(f.name) + f.suffix.lower())); done.append(clean(f.name))
    else:
        with zipfile.ZipFile(src) as z:
            for i in z.infolist():
                n = i.filename.replace("\\", "/")
                if Path(n).suffix.lower() in AUDIO and "__MACOSX" not in n and i.file_size < 60_000_000:
                    (dst / (clean(n) + Path(n).suffix.lower())).write_bytes(z.read(i)); done.append(clean(n))   # our own file name, never the archive's path
    with open(dst / "CREDITS.md", "a", encoding="utf-8") as f:
        f.write(f"- {a.credit or src.name + ' (licence not recorded, fill this in)'}: {', '.join(sorted(done))}\n")
    print(f"added {len(done)} sounds:", ", ".join(sorted(done)))
    if not a.credit: print("Write the source and licence in sounds/CREDITS.md before you publish.")


def main():
    p = argparse.ArgumentParser(prog="bb.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest="cmd", required=True)
    def add(name, fn, *args):
        q = s.add_parser(name); q.set_defaults(fn=fn)
        for n, k in args: q.add_argument(*n.split(","), **k)
    F = ("folder", {})
    add("doctor", doctor); add("new", new, F, ("--story", {"default": "durian-tuktuk"})); add("voice", voice_list, F); add("build", build, F)
    add("listen", listen_, F); add("transcribe", transcribe, ("media", {}), ("--lang", {"default": "th"}))
    add("stills", stills, F, ("times", {"nargs": "*", "type": float}), ("--scale", {"default": "0.4"}))
    add("render", render, F, ("--draft", {"action": "store_true"}), ("--fast", {"action": "store_true", "help": "full size, simpler lens and edges"}), ("--scale", {}), ("--blur", {"type": int, "default": 1, "help": "motion blur samples, 4 looks good and takes 4 times as long"}))
    add("check", check, ("target", {})); add("audit", audit, F); add("looks", looks, F, ("names", {"nargs": "*"}), ("--at", {"type": float}))
    add("cover", cover, F, ("--text", {"required": True}), ("--at", {"type": float}), ("--shot", {}), ("--shape", {"default": "9:16", "choices": ["9:16", "16:9", "1:1"]}), ("--draft", {"action": "store_true"}))
    add("voices", voices, ("what", {"nargs": "?"}), ("text", {"nargs": "?"})); add("hook", hook, ("lines", {"nargs": "+"})); add("title", title, ("titles", {"nargs": "+"}), ("--thumb", {"default": ""}))
    add("sfx", sfx, ("what", {"choices": ["list", "demo", "import"]}), ("src", {"nargs": "?"}), ("--credit", {})); add("analyze", analyze_, ("video", {}), ("--lang", {"default": "th"}), ("--split", {"action": "store_true"})); add("remake", remake, ("analysis", {}), F)
    add("chapters", chapters, ("subs", {}), ("--count", {"type": int, "default": 0})); add("trim", trim, ("subs", {}), ("--video", {}), ("--floor", {"type": float, "default": .6})); add("shorts", shorts, ("subs", {}))
    add("retention", retention, ("csv", {}), ("--subs", {}), ("--length", {"type": float, "default": 0})); add("outliers", outliers, ("videos", {}), ("--min", {"type": float, "default": 2.0}))
    add("gen", gen, F, ("prompt", {}), ("--provider", {"default": "openai"}), ("--name", {}), ("--model", {}), ("--shape", {"default": "9:16"}), ("--look", {}), ("--video", {"action": "store_true"}), ("--cutout", {"action": "store_true"}), ("--seconds", {"type": int, "default": 5}))
    a = p.parse_args()
    from timeline import FilmError
    from voice import VoiceError
    try:
        sys.exit(a.fn(a) or 0)
    except (FilmError, VoiceError, KeyError) as e:
        sys.exit(f"\n{e.args[0] if e.args else e}")


if __name__ == "__main__":
    main()
