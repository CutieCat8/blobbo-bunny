#!/usr/bin/env python3
"""blobbo-bunny: film.json in, finished vertical short out.

  bb.py doctor                         what is installed, what is missing
  bb.py new <folder> [--story NAME]    start a project
  bb.py voice <folder>                 list every line that needs a recording (provider "file")
  bb.py build <folder>                 voice, word times, lip-sync, sound mix, captions
  bb.py listen <folder>                does the voice say what was written? (Thai)
  bb.py stills <folder> [t t t]        test pictures at these seconds (default: every camera set-up) + contact sheet
  bb.py render <folder> [--draft]      the finished mp4
  bb.py check <folder>                 frozen or black frames, loudness, length
  bb.py hook "<line>" ...              score opening lines (Thai or English)
  bb.py sfx list | demo | import <zip-or-folder> [--credit "..."]
  bb.py transcribe <video or audio>    write down what a clip says (Thai)
  bb.py analyze <video>                break a reference clip into shots (contact sheet, cuts, loudness)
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
    row(find_spec("sherpa_onnx"), "mms         drafts only, non-commercial", "pip install sherpa-onnx", False)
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
    import listen, timeline
    from words import TH
    film = timeline.load(a.folder); rec = listen.recogniser(); bad = 0
    for slot, ln, cfg in timeline.lines(film, Path(a.folder).resolve()):
        if not TH.search(ln["text"]): continue
        x, sr, _ = timeline._speak(ln, cfg, slot, timeline.cache_dir(a.folder)); want = ln.get("say") or ln["text"]; got = listen.hear(rec, x, sr); e = listen.error(want, got); bad += e > .15
        print(f"{'??' if e > .15 else 'ok'} {slot:12} {100 - 100 * e:3.0f}%  {want}" + (f"\n{'':21}heard: {got}" if e > .05 else ""))
    print("\nLines marked ?? may be mispronounced. Add a \"say\" spelling that sounds right, then listen again. The recogniser also makes mistakes: names and slang can be fine." if bad else "\nEvery line came through clearly.")


def transcribe(a):
    import listen
    from voice import read_audio
    x, sr = read_audio(a.media, 16000); rec = listen.recogniser(); out = []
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
    ims = [Image.open(f).convert("RGB") for f in files]; w = 270; h = round(w * ims[0].height / ims[0].width)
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


def render(a):
    tl = _tl(a.folder)
    name = re.sub(r"[^\w\u0E00-\u0E7F -]", "", tl["title"]).strip().replace(" ", "-") or "film"
    n = 1
    while (out := Path(a.folder) / f"{name}{'-draft' if a.draft else ''}-v{n}.mp4").exists():
        n += 1
    scale = a.scale or ("0.5" if a.draft else "1")
    return _render(a.folder, "video", out.resolve(), scale, "23" if a.draft else "18", fast=a.draft) or check(argparse.Namespace(folder=a.folder, video=str(out)))


def _probe(v):
    d = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v], capture_output=True, text=True).stdout or "{}")
    if not d.get("streams"):
        raise SystemExit(f"cannot read {v}")
    return d


def check(a):
    vids = [Path(a.video)] if a.video else sorted(Path(a.folder).glob("*.mp4"), key=lambda p: p.stat().st_mtime)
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


def hook(a):
    """Rough, on purpose: it catches weak lines. It cannot predict views."""
    import words
    rows = []
    for t in a.lines:
        syl = sum(words.weight(w) for w in words.split(t)); th = bool(words.TH.search(t))
        num = len(re.findall(r"\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน", t))
        sc = {"specific": min(100, 40 + 30 * num), "stakes": min(100, 30 + 35 * len(re.findall(TH_STAKE if th else EN_STAKE, t, re.I))),
              "curiosity": min(100, 25 + 28 * len(re.findall(TH_GAP if th else EN_GAP, t, re.I)) + 15 * t.strip().endswith("?")),
              "length": 100 if 9 <= syl <= 26 else max(20, 100 - 7 * (9 - syl if syl < 9 else syl - 26)),
              "clean start": 10 if re.match(r"\s*(สวัสดี|วันนี้|ยินดีต้อนรับ|คลิปนี้|hi\b|hey|hello|welcome|today|in this video)", t, re.I) else 100}
        rows.append((round(.6 * sum(sc.values()) / 5 + .4 * min(sc.values())), t, sc))
    for v, t, sc in sorted(rows, reverse=True):
        print(f"{v:3}  {t}\n     " + "  ".join(f"{k} {x}" for k, x in sc.items()) + f"   weakest: {min(sc, key=sc.get)}")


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


def analyze(a):
    v = Path(a.video); d = _probe(v); dur = float(d["format"]["duration"]); out = Path(v.stem + "-analysis"); out.mkdir(exist_ok=True)
    log = run(["ffmpeg", "-hide_banner", "-i", v, "-vf", "scale=160:-2,select='gt(scene,0.32)',showinfo", "-an", "-f", "null", "-"], capture_output=True, text=True).stderr
    cuts = [0.0]
    for t in (float(x) for x in re.findall(r"pts_time:([\d.]+)", log)):
        if t - cuts[-1] > .25: cuts.append(t)
    ends = cuts[1:] + [dur]; rows, files = [], []
    for i, (s, e) in enumerate(zip(cuts, ends)):
        f = out / f"{i + 1:03}.jpg"; run(["ffmpeg", "-v", "error", "-y", "-ss", f"{(s + e) / 2:.3f}", "-i", v, "-frames:v", "1", "-vf", "scale=540:-2", f])
        if f.is_file(): files.append(f); rows.append({"shot": i + 1, "start": round(s, 2), "end": round(e, 2), "length": round(e - s, 2)})
    sheet(files, out / "sheet.jpg", [f"{r['shot']}: {r['start']}s ({r['length']}s)" for r in rows])
    I = re.findall(r"I:\s+(-?[\d.]+) LUFS", run(["ffmpeg", "-hide_banner", "-nostats", "-i", v, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr)
    info = {"seconds": round(dur, 2), "shots": len(rows), "average_shot": round(dur / len(rows), 2), "loudness_lufs": float(I[-1]) if I else None, "list": rows}
    (out / "shots.json").write_text(json.dumps(info, indent=1)); print(f"{info['shots']} shots, {info['average_shot']} s each, {info['loudness_lufs']} LUFS -> {out}/")


def main():
    p = argparse.ArgumentParser(prog="bb.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest="cmd", required=True)
    def add(name, fn, *args):
        q = s.add_parser(name); q.set_defaults(fn=fn)
        for n, k in args: q.add_argument(*n.split(","), **k)
    F = ("folder", {})
    add("doctor", doctor); add("new", new, F, ("--story", {"default": "durian-tuktuk"})); add("voice", voice_list, F); add("build", build, F)
    add("listen", listen_, F); add("transcribe", transcribe, ("media", {}))
    add("stills", stills, F, ("times", {"nargs": "*", "type": float}), ("--scale", {"default": "0.4"}))
    add("render", render, F, ("--draft", {"action": "store_true"}), ("--scale", {})); add("check", check, F, ("--video", {})); add("hook", hook, ("lines", {"nargs": "+"}))
    add("sfx", sfx, ("what", {"choices": ["list", "demo", "import"]}), ("src", {"nargs": "?"}), ("--credit", {})); add("analyze", analyze, ("video", {}))
    a = p.parse_args()
    from timeline import FilmError
    from voice import VoiceError
    try:
        sys.exit(a.fn(a) or 0)
    except (FilmError, VoiceError, KeyError) as e:
        sys.exit(f"\n{e.args[0] if e.args else e}")


if __name__ == "__main__":
    main()
