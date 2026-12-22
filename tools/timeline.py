"""film.json -> voice, word times, mouth shapes, sound mix and the timeline.json the engine draws."""
import hashlib, json, re, shutil, subprocess, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE / "vendor")]
import soundbank, voice, words as W
from dsp import SR, integrated, read_wav, true_peak, write_wav

SETS = ["street", "room", "field", "beach", "space", "studio"]
TIMES = ["day", "sunset", "night"]
STYLES = ["soft", "flat", "block"]
LOOKS = ["soft", "ink"]
MOODS = ["neutral", "happy", "sad", "angry", "shock", "smug", "worried", "sleepy", "love"]
ACTS = ["walk", "run", "move", "jump", "spin", "shake", "grow", "fall", "float", "show", "hide", "explode", "turn",
        "wave", "point", "cheer", "laugh", "nod", "no", "think", "dance", "mood", "fly"]
PROPS = ["tuktuk", "car", "crate", "table", "chair", "phone", "tree", "palm", "rocket", "sign", "durian", "coin", "lamp", "rock",
         "planet", "bomb", "cookie", "house", "image", "shape", "ball", "tv", "chest"]
SHOTS = ["close", "medium", "full", "wide", "top", "low", "over", "macro"]
MOVES = ["none", "push", "pull", "orbit", "rise", "sink", "left", "right"]
FX = ["explosion", "confetti", "smoke", "speedlines", "sparkles", "hearts", "rain", "flash", "shake"]


class FilmError(RuntimeError):
    pass


def _opt(errs, where, key, val, allowed):
    if val is not None and val not in allowed:
        import difflib
        near = difflib.get_close_matches(str(val), allowed, 1)
        errs.append(f"{where}: {key} '{val}' does not exist" + (f", did you mean '{near[0]}'?" if near else f". Choose: {', '.join(allowed)}"))


def validate(film, project):
    errs = []
    cast = {c.get("id"): c for c in film.get("cast", [])}
    for c in film.get("cast", []):
        _opt(errs, f"cast {c.get('id')}", "style", c.get("style", "soft"), STYLES)
    if not film.get("scenes"):
        errs.append("film.json has no scenes")
    snd = soundbank.names()
    for i, s in enumerate(film.get("scenes", [])):
        n = f"scene {s.get('id', i + 1)}"
        _opt(errs, n, "set", s.get("set", "studio"), SETS)
        _opt(errs, n, "time", s.get("time", "day"), TIMES)
        ids = {a.get("id") for a in s.get("actors", [])} | {p.get("id") for p in s.get("props", [])}
        for ln in s.get("lines", []):
            if ln.get("who", "narrator") != "narrator" and ln["who"] not in cast:
                errs.append(f"{n}: '{ln['who']}' speaks but is not in cast")
            if not str(ln.get("text", "")).strip():
                errs.append(f"{n}: a line has no text")
        for a in s.get("actors", []):
            if a.get("id") not in cast:
                errs.append(f"{n}: actor '{a.get('id')}' is not in cast")
            _opt(errs, n, "mood", a.get("mood"), MOODS)
        for p in s.get("props", []):
            _opt(errs, n, "prop", p.get("kind"), PROPS)
            if p.get("kind") == "image" and not (project / "assets" / str(p.get("src"))).is_file():
                errs.append(f"{n}: picture assets/{p.get('src')} is missing")
        for o in s.get("actors", []) + s.get("props", []):
            for d in o.get("do", []):
                _opt(errs, n, "act", d.get("act"), ACTS)
                _opt(errs, n, "mood", d.get("mood"), MOODS)
        for c in s.get("camera", []):
            _opt(errs, n, "shot", c.get("shot"), SHOTS)
            _opt(errs, n, "camera move", c.get("move"), MOVES)
            if isinstance(c.get("on"), str) and c["on"] not in ids:
                errs.append(f"{n}: the camera looks at '{c['on']}', which is not in this scene")
        for f in s.get("fx", []):
            _opt(errs, n, "fx", f.get("kind"), FX)
        for x in s.get("sfx", []):
            _opt(errs, n, "sound", x.get("name"), snd)
        if s.get("background") and not (project / "assets" / s["background"]).is_file():
            errs.append(f"{n}: picture assets/{s['background']} is missing")
    _opt(errs, "look", "style", film.get("look", {}).get("style"), LOOKS)
    _opt(errs, "music", "mood", film.get("music", {}).get("mood", "none"), ["none", "file", *soundbank.MOODS])
    if errs:
        raise FilmError("film.json needs fixing:\n  - " + "\n  - ".join(errs))


def when(v, sc, where):
    """Seconds, or 'end', 'line:2', 'word:ระเบิด', 'word:boom#2', each with an optional +0.3 / -0.2."""
    if v is None:
        return sc["a"]
    if isinstance(v, (int, float)):
        return sc["a"] + v
    m = re.match(r"^(.*?)([+-]\d+(?:\.\d+)?)?$", v.strip())
    key, off = m[1].strip(), float(m[2] or 0)
    if key in ("start", ""):
        return sc["a"] + off
    if key == "end":
        return sc["b"] + off
    if key.startswith("line:"):
        k = int(key[5:]) - 1
        if not 0 <= k < len(sc["lines"]):
            raise FilmError(f"{where}: there is no {key} (the scene has {len(sc['lines'])} lines)")
        return sc["lines"][k]["a"] + off
    if key.startswith("word:"):
        want, _, nth = key[5:].partition("#")
        hits = []
        for ln in sc["lines"]:                      # search the running text, so any split of Thai words works
            text = "".join(w["w"] for w in ln["words"]).lower()
            for mm in re.finditer(re.escape(want.lower()), text):
                pos = 0
                for w in ln["words"]:
                    if pos <= mm.start() < pos + len(w["w"]):
                        hits.append(w["a"] + (w["b"] - w["a"]) * (mm.start() - pos) / len(w["w"]))
                        break
                    pos += len(w["w"])
        k = int(nth or 1) - 1
        if k >= len(hits):
            raise FilmError(f"{where}: the word '{want}' is not spoken" + (f" {k + 1} times" if k else "") + " in this scene")
        return hits[k] + off
    raise FilmError(f"{where}: cannot read the time '{v}'")


def _speak(ln, cfg, slot, cache):
    text = (ln.get("say") or ln["text"]).strip()
    key = hashlib.sha256(json.dumps([text, {k: str(v) for k, v in cfg.items() if k not in ("project", "tempo", "pitch")}], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:20]
    f, j = cache / f"{key}.npy", cache / f"{key}.json"
    if cfg.get("provider") != "file" and f.is_file() and j.is_file():
        meta = json.loads(j.read_text()); return np.load(f), meta["sr"], meta["chars"]
    x, sr, chars = voice.say(text, cfg, slot)
    if cfg.get("provider") != "file":
        np.save(f, x); j.write_text(json.dumps({"sr": sr, "chars": chars}))
    return x, sr, chars


def _resample(x, sr, tempo, pitch=0.0):
    """to 48 kHz; tempo and pitch (semitones) change independently. Lower or higher pitch turns one voice into a cast."""
    r = 2 ** (pitch / 12)
    af = (f"asetrate={int(sr * r)}," if pitch else "") + (f"atempo={tempo / r:.4f}," if abs(tempo / r - 1) > .005 else "")
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", f"{af}aresample={SR}", "-f", "f32le", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()


def _groups(ws, limit):
    """caption groups: a few words at a time, broken at punctuation and pauses"""
    g, out = [], []
    for k, w in enumerate(ws):
        g.append(k)
        n = len(re.sub(r"[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s]", "", "".join(ws[i]["w"] for i in g)))
        nxt = len(re.sub(r"[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s]", "", ws[k + 1]["w"])) if k + 1 < len(ws) else 99
        if k + 1 == len(ws) or n + nxt > limit or re.search(r"[\s,.!?…]$", w["w"]) and n >= 4 or ws[k + 1]["a"] - w["b"] > .3:
            out.append(g); g = []
    return out


def load(project):
    film = json.loads((Path(project) / "film.json").read_text(encoding="utf-8-sig"))
    voice.load_env(Path(project)); validate(film, Path(project)); return film


def cache_dir(project):
    c = Path(project).resolve() / "build/cache"; c.mkdir(parents=True, exist_ok=True); return c


def lines(film, project):
    """-> (slot, line, voice settings) for every spoken line"""
    cast = {c["id"]: c for c in film.get("cast", [])}
    for si, s in enumerate(film["scenes"]):
        for li, ln in enumerate(s.get("lines", [])):
            cfg = {**film.get("voice", {}), **cast.get(ln.get("who", "narrator"), {}).get("voice", {}), **ln.get("voice", {}), "project": str(project)}
            if ln.get("emotion"):
                cfg["style"] = ", ".join(x for x in (cfg.get("style"), ln["emotion"]) if x)
            yield f"{s.get('id', si + 1)}_{li + 1}", ln, cfg


def build(project):
    project = Path(project).resolve()
    film = json.loads((project / "film.json").read_text(encoding="utf-8-sig"))
    voice.load_env(project)
    validate(film, project)
    fps, lang = film.get("fps", 30), film.get("lang", "th")
    cast = {c["id"]: c for c in film.get("cast", [])}
    pub, cache = project / "build/public", project / "build/cache"
    if pub.exists():
        shutil.rmtree(pub)
    pub.mkdir(parents=True); cache.mkdir(parents=True, exist_ok=True)
    if (project / "assets").is_dir():
        shutil.copytree(project / "assets", pub / "assets")

    t, scenes, clips, caps, mouths = 0.0, [], [], [], {}
    for si, s in enumerate(film["scenes"]):
        sid = str(s.get("id", si + 1))
        sc = {"a": t, "lines": []}
        cur = t + s.get("lead", 0.12)
        for li, ln in enumerate(s.get("lines", [])):
            who = ln.get("who", "narrator")
            cfg = {**film.get("voice", {}), **cast.get(who, {}).get("voice", {}), **ln.get("voice", {}), "project": str(project)}
            if ln.get("emotion"):
                cfg["style"] = ", ".join(x for x in (cfg.get("style"), ln["emotion"]) if x)
            tempo, pitch = float(cfg.pop("tempo", 1)), float(cfg.pop("pitch", 0))
            x, sr, chars = _speak(ln, cfg, f"{sid}_{li + 1}", cache)
            if cfg.get("provider") != "silent":
                x, cut = W.trim(x, sr)
            else:
                cut = 0
            if tempo != 1:
                chars = [(c, a / tempo, b / tempo) for c, a, b in chars] if chars else None; cut /= tempo
            x = _resample(x, sr, tempo, pitch)
            text = ln["text"].strip()
            tw = W.time_words(W.split(text, lang), x, SR, chars if not ln.get("say") else None, cut)
            cur += ln.get("gap", 0.0 if li == 0 else 0.14)
            ws = [{"w": w, "a": round(cur + a, 3), "b": round(cur + b, 3)} for w, a, b in tw]
            sc["lines"].append({"who": who, "a": cur, "b": cur + len(x) / SR, "text": text, "words": ws})
            clips.append((cur, x, cfg.get("provider")))
            if who != "narrator":
                op, sh = W.mouth(tw, x, SR, fps)
                mouths.setdefault(who, []).append({"f": round(cur * fps), "o": "".join(map(str, op)), "s": "".join(sh)})
            for g in _groups(ws, film.get("captions", {}).get("max", 14)):
                caps.append({"a": ws[g[0]]["a"], "b": ws[g[-1]]["b"], "who": who, "w": [ws[i] for i in g]})
            cur += len(x) / SR
        end = max(cur + s.get("tail", 0.35), t + s.get("dur", 1.0 if s.get("lines") else 2.0))
        sc["b"] = t = round(end * fps) / fps
        n = f"scene {sid}"
        T = lambda v: round(when(v, sc, n), 3)
        out = {k: v for k, v in s.items() if k not in ("lines", "sfx", "fx", "camera", "actors", "props")}
        out.update(id=sid, a=sc["a"], b=sc["b"], talk=[{"who": l["who"], "a": l["a"], "b": l["b"]} for l in sc["lines"]])
        for kind in ("actors", "props"):
            out[kind] = [{**o, "do": sorted(({**d, "at": T(d.get("at"))} for d in o.get("do", [])), key=lambda d: d["at"])} for o in s.get(kind, [])]
        out["camera"] = sorted(({**c, "at": T(c.get("at"))} for c in s.get("camera", [{"shot": "full"}])), key=lambda c: c["at"])
        out["fx"] = [{**f, "at": T(f.get("at"))} for f in s.get("fx", [])]
        sc["sfx"] = [{**x, "at": T(x.get("at"))} for x in s.get("sfx", [])]
        scenes.append(out); sc["n"] = n; clips_sfx = sc["sfx"]
        out["_sfx"] = clips_sfx
    dur = t
    for k in range(len(caps) - 1):                       # hold a caption until the next one unless there is a real pause
        if caps[k + 1]["a"] - caps[k]["b"] < .45:
            caps[k]["b"] = caps[k + 1]["a"]

    mix_info = mix(film, project, dur, clips, [x for s in scenes for x in s.pop("_sfx")], pub, project / "build")
    tl = {"fps": fps, "w": film.get("size", [1080, 1920])[0], "h": film.get("size", [1080, 1920])[1], "dur": dur, "title": film.get("title", ""),
          "cast": film.get("cast", []), "look": film.get("look", {}), "captions": film.get("captions", {}), "scenes": scenes, "caps": caps, "mouths": mouths}
    (pub / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False), encoding="utf-8")
    _text_files(film, caps, scenes, project)
    return {"seconds": round(dur, 2), "scenes": len(scenes), "captions": len(caps), **mix_info}


def mix(film, project, dur, clips, sfx, pub, bdir):
    n = int(dur * SR) + 1
    v, fxb = np.zeros((n, 2)), np.zeros((n, 2))
    for at, x, _ in clips:
        i = int(at * SR); k = min(len(x), n - i)
        lvl = np.sqrt((x ** 2).mean()) if len(x) else 0
        if k > 0 and lvl > 1e-5:
            v[i:i + k] += (x[:k] * .11 / lvl)[:, None]            # every line equally loud
    take = {}
    for e in sfx:
        take[e["name"]] = take.get(e["name"], -1) + 1
        y = soundbank.get(e["name"], take[e["name"]]) * .42 * 10 ** (e.get("gain", 0) / 20)
        i = max(0, int(e["at"] * SR)); y = y[: n - i]; fxb[i:i + len(y)] += y
    mu, m = film.get("music", {}), np.zeros((n, 2))
    if mu.get("mood", "none") == "file":
        x = voice.read_audio(project / "assets" / mu["src"])[0]
        m = np.resize(x, n)[:, None] * np.ones((1, 2)) / (np.abs(x).max() + 1e-9)
    elif mu.get("mood", "none") != "none":
        x = soundbank.music(mu["mood"], dur, mu.get("seed", 1)); m[: len(x)] = x[:n]
    hop = SR // 100
    speech = np.array([np.abs(v[i:i + hop]).max() > .01 for i in range(0, n, hop)], float)
    k = np.hanning(41); duck = np.interp(np.arange(n) / hop, np.arange(len(speech)), np.convolve(speech, k / k.sum(), "same"))
    m *= (.20 * 10 ** (mu.get("gain", 0) / 20) * (1 - .55 * duck))[:, None]
    y = v + fxb + m
    if np.abs(y).max() > 1e-5:
        y *= 10 ** ((-14 - integrated(y.T)) / 20)
        for _ in range(2):                                        # look-ahead peak limiter
            blk = 48; p = np.abs(y).max(1); p = np.pad(p, (0, -len(p) % blk)).reshape(-1, blk).max(1)
            g = np.minimum(1, .84 / np.maximum(p, 1e-9)); w = 25
            g = np.lib.stride_tricks.sliding_window_view(np.pad(g, w, mode="edge"), 2 * w + 1).min(1)
            y *= np.interp(np.arange(n), np.arange(len(g)) * blk + blk / 2, g)[:, None]
    write_wav(str(pub / "mix.wav"), y.T)
    for name, a in (("voice", v), ("sfx", fxb), ("music", m)):
        write_wav(str(bdir / f"stem_{name}.wav"), np.clip(a, -1, 1).T)
    loud = integrated(y.T) if np.abs(y).max() > 1e-5 else None
    return {"loudness_lufs": round(float(loud), 1) if loud is not None else None,
            "noncommercial_voice": any(p == "mms" for _, _, p in clips)}


def _stamp(s):
    ms = int(round(s * 1000)); return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def _text_files(film, caps, scenes, project):
    srt = [f"{i + 1}\n{_stamp(c['a'])} --> {_stamp(c['b'])}\n{''.join(w['w'] for w in c['w']).strip()}\n" for i, c in enumerate(caps)]
    (project / "build/captions.srt").write_text("\n".join(srt), encoding="utf-8")
    out = [f"# {film.get('title', 'Transcript')}", ""]
    for s, o in zip(film["scenes"], scenes):
        for ln, tk in zip(s.get("lines", []), o["talk"]):
            out.append(f"[{tk['a']:6.2f}] {tk['who']}: {ln['text']}")
    (project / "build/transcript.txt").write_text("\n".join(out) + "\n", encoding="utf-8")
