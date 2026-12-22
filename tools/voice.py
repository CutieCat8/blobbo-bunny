"""Voice providers. Each returns (mono float32 samples, sample_rate, char_times | None).

  paradee     Thai, free, any CPU, nothing extra to download. THE DEFAULT for Thai. Apache-2.0 (PyThaiTTS).
  voxcpm      VoxCPM2 on this computer. Free, Apache-2.0, 30 languages incl. Thai. Needs a decent GPU.
  elevenlabs  ElevenLabs API. Needs ELEVENLABS_API_KEY. Returns exact character times.
  kokoro      Free, any CPU, Apache-2.0. 28 English voices (US, UK) and 8 Chinese. Downloads 130 MB once.
  piper       Free, any CPU, about 35 languages, one voice per download. The licence differs per voice and is printed.
  mms         Meta MMS Thai on CPU. DRAFTS ONLY: the weights are CC-BY-NC 4.0 (non-commercial).
  file        Your own recordings: voice/<scene>_<line>.wav
  silent      No voice. Estimates the timing so you can check pictures without any model.
"""
import base64, hashlib, io, json, os, re, subprocess, tarfile, urllib.error, urllib.request
from pathlib import Path
import numpy as np

HOME = Path(os.getenv("BLOBBO_BUNNY_HOME", Path.home() / ".blobbo-bunny"))
MMS_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-mms-tha.tar.bz2"
MMS_SHA = "e774f69a873806d5be445f107e72c9b3bd828188e1d5002f8ece8886d5528fa5"
_cache = {}


class VoiceError(RuntimeError):
    pass


def load_env(project: Path):
    """KEY=VALUE lines from the project's own .env. Existing variables win."""
    f = project / ".env"
    if f.is_file():
        for line in f.read_text(encoding="utf-8-sig").splitlines():
            k, eq, v = line.strip().partition("=")
            if eq and k and not k.startswith("#"):
                os.environ.setdefault(k.strip(), v.strip().strip("\"'"))


def read_audio(path, sr=48000):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout:
        raise VoiceError(f"could not read {path}: {r.stderr.decode(errors='replace')[-200:]}")
    return np.frombuffer(r.stdout, np.float32).copy(), sr


def _paradee(text, cfg, _):
    if "par" not in _cache:
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            try:
                from pythaitts.pretrained.makham import MakHamTTSParadee
            except ImportError as e:
                raise VoiceError("The Thai voice needs: pip install pythaitts") from e
            _cache["par"] = MakHamTTSParadee()
    m = _cache["par"]
    m.speed = float(cfg.get("speed", 1.0))
    # it speaks one breath at a time: spaces and punctuation become short rests
    parts = [p for p in re.split(r"[\s!?.,…\"“”()]+", text) if p]
    out = []
    for p in parts:
        a = np.asarray(m.generate(p), np.float32).reshape(-1)
        if len(a):
            e = np.where(np.abs(a) > .012)[0]
            out += [a[max(0, e[0] - 500): e[-1] + 1200] if len(e) else a, np.zeros(int(24000 * .07), np.float32)]
    if not out:
        raise VoiceError(f"the Thai voice could not read: {text}")
    return np.concatenate(out[:-1]), 24000, None


def _voxcpm(text, cfg, _):
    try:
        from voxcpm import VoxCPM
    except ImportError as e:
        raise VoiceError("VoxCPM2 is not installed: pip install voxcpm   (needs about 8 GB of GPU memory)") from e
    if "vox" not in _cache:
        _cache["vox"] = VoxCPM.from_pretrained(cfg.get("model", "openbmb/VoxCPM2"), load_denoiser=False)
    m = _cache["vox"]
    style = cfg.get("style", "")
    kw = {}
    if cfg.get("reference"):          # a voice you own or have permission to use
        kw["reference_wav_path"] = str(cfg["reference"])
    wav = m.generate(text=f"({style}){text}" if style else text, cfg_value=2.0, inference_timesteps=10, **kw)
    return np.asarray(wav, np.float32).reshape(-1), int(m.tts_model.sample_rate), None


def _elevenlabs(text, cfg, _):
    key = os.getenv("ELEVENLABS_API_KEY")
    vid = cfg.get("voice_id") or os.getenv("ELEVENLABS_VOICE_ID")
    if not key or not vid:
        raise VoiceError("ElevenLabs needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in the project's .env")
    base = os.getenv("ELEVENLABS_BASE_URL", "https://api.elevenlabs.io")
    style = cfg.get("style", "")
    sent = f"[{style}] {text}" if style and cfg.get("tags") else text
    body = {"text": sent, "model_id": cfg.get("model", "eleven_v3")}
    req = urllib.request.Request(f"{base}/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128",
                                 json.dumps(body).encode(), {"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            d = json.load(r)
    except urllib.error.HTTPError as e:
        raise VoiceError(f"ElevenLabs answered {e.code}: {e.read().decode(errors='replace')[:300]}") from e
    HOME.mkdir(parents=True, exist_ok=True)
    tmp = HOME / f"tts-{os.getpid()}.mp3"
    tmp.write_bytes(base64.b64decode(d["audio_base64"]))
    x, sr = read_audio(tmp)
    tmp.unlink()
    al = d.get("alignment")
    times = None
    if al:
        ch, a, b = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
        skip = len(sent) - len(text)
        if "".join(ch) == sent:
            times = list(zip(ch, a, b))[skip:]
    return x, sr, times


KOKORO = "kokoro-int8-multi-lang-v1_0"
KOKORO_URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{KOKORO}.tar.bz2"
KOKORO_VOICES = {n: i for i, n in enumerate(
    "af_alloy af_aoede af_bella af_heart af_jessica af_kore af_nicole af_nova af_river af_sarah af_sky am_adam am_echo am_eric am_fenrir am_liam am_michael am_onyx am_puck am_santa "
    "bf_alice bf_emma bf_isabella bf_lily bm_daniel bm_fable bm_george bm_lewis".split())} | {n: 45 + i for i, n in enumerate("zf_xiaobei zf_xiaoni zf_xiaoxiao zf_xiaoyi zm_yunjian zm_yunxi zm_yunxia zm_yunyang".split())}


def _fetch(url, name, size):
    d = HOME / "models" / name
    if not (d / ".done").is_file():
        print(f"  downloading {name} once ({size})..."); d.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(url, timeout=120) as r, tarfile.open(fileobj=r, mode="r|bz2") as t:
                t.extractall(d.parent, filter="data")
        except urllib.error.HTTPError as e:
            raise VoiceError(f"{name} is not in the list of voices (error {e.code}). See references/voice.md for how names are built.") from e
        (d / ".done").touch()
    return d


def _sherpa():
    try:
        import sherpa_onnx as S; return S
    except ImportError as e:
        raise VoiceError("This voice needs: pip install \"sherpa-onnx<2\"") from e


def _samples(a, text):
    if not len(a.samples):
        raise VoiceError(f"this voice could not read: {text}")
    return np.asarray(a.samples, np.float32), a.sample_rate, None


def _piper(text, cfg, _):
    S = _sherpa(); name = cfg.get("voice_id", "en_US-ryan-medium")
    if name not in _cache:
        d = _fetch(f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-{name}.tar.bz2", f"vits-piper-{name}", "about 65 MB")
        card = next(iter(d.glob("MODEL_CARD*")), None); lic = [ln.strip(" *-") for ln in card.read_text(encoding="utf-8", errors="replace").splitlines() if "licen" in ln.lower()] if card else []
        print(f"  {name}: {lic[0] if lic else 'no licence stated in its model card'}  <- check this before earning money with it")
        v = S.OfflineTtsVitsModelConfig(model=str(next(d.glob("*.onnx"))), tokens=str(d / "tokens.txt"), data_dir=str(d / "espeak-ng-data"))
        _cache[name] = S.OfflineTts(S.OfflineTtsConfig(model=S.OfflineTtsModelConfig(vits=v, num_threads=2)))
    return _samples(_cache[name].generate(text, sid=int(cfg.get("speaker", 0)), speed=float(cfg.get("speed", 1.0))), text)


def _kokoro(text, cfg, _):
    S = _sherpa(); name = cfg.get("voice_id", "am_michael")
    if name not in KOKORO_VOICES:
        raise VoiceError(f"no Kokoro voice '{name}'. Choose: {', '.join(KOKORO_VOICES)}. For other languages use the piper provider.")
    gb = name[0] == "b"; key = "kokoro-gb" if gb else "kokoro"
    if key not in _cache:
        d = _fetch(KOKORO_URL, KOKORO, "130 MB"); f = lambda n: str(d / n)
        k = S.OfflineTtsKokoroModelConfig(model=f("model.int8.onnx"), voices=f("voices.bin"), tokens=f("tokens.txt"), data_dir=f("espeak-ng-data"), dict_dir=f("dict"), lexicon=f("lexicon-gb-en.txt" if gb else "lexicon-us-en.txt") + "," + f("lexicon-zh.txt"))
        _cache[key] = S.OfflineTts(S.OfflineTtsConfig(model=S.OfflineTtsModelConfig(kokoro=k, num_threads=2)))
    return _samples(_cache[key].generate(text, sid=KOKORO_VOICES[name], speed=float(cfg.get("speed", 1.0))), text)


def _mms(text, cfg, _):
    try:
        import sherpa_onnx
    except ImportError as e:
        raise VoiceError("The draft voice needs: pip install \"sherpa-onnx<2\"") from e
    d = HOME / "models/vits-mms-tha"
    if not (d / "model.onnx").is_file():
        print("  downloading the draft Thai voice (non-commercial licence)...")
        data = urllib.request.urlopen(MMS_URL, timeout=120).read()
        if hashlib.sha256(data).hexdigest() != MMS_SHA:
            raise VoiceError("draft voice download did not match its checksum")
        d.mkdir(parents=True, exist_ok=True)
        with tarfile.open(fileobj=io.BytesIO(data)) as t:
            for n in ("model.onnx", "tokens.txt"):
                (d / n).write_bytes(t.extractfile(f"vits-mms-tha/{n}").read())
    if "mms" not in _cache:
        v = sherpa_onnx.OfflineTtsVitsModelConfig(model=str(d / "model.onnx"), tokens=str(d / "tokens.txt"))
        _cache["mms"] = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=v, num_threads=2)))
    a = _cache["mms"].generate(re.sub(r"[!?.,…]", " ", text).replace("ำ", "ํา"), sid=0, speed=float(cfg.get("speed", 1.0)))
    return np.asarray(a.samples, np.float32), a.sample_rate, None


def _file(text, cfg, slot):
    for ext in (".wav", ".mp3", ".m4a", ".flac", ".ogg"):
        p = Path(cfg["project"]) / "voice" / f"{slot}{ext}"
        if p.is_file():
            return (*read_audio(p), None)
    raise VoiceError(f"missing recording voice/{slot}.wav  ->  \"{text}\"")


def _silent(text, cfg, _):
    from words import weight
    return np.zeros(int(48000 * max(0.5, weight(text) * 0.2)), np.float32), 48000, None


PROVIDERS = {"paradee": _paradee, "kokoro": _kokoro, "piper": _piper, "voxcpm": _voxcpm, "elevenlabs": _elevenlabs, "mms": _mms, "file": _file, "silent": _silent}


def say(text, cfg, slot):
    p = cfg.get("provider", "paradee")
    if p not in PROVIDERS:
        raise VoiceError(f"unknown voice provider '{p}'. Choose one of: {', '.join(PROVIDERS)}")
    plain = text
    for word in sorted(cfg.get("dict") or {}, key=len, reverse=True):      # respell before any voice sees it; longest first
        text = text.replace(word, cfg["dict"][word])
    x, sr, chars = PROVIDERS[p](text, cfg, slot)
    return x, sr, chars if text == plain else None      # letter times only fit the caption when nothing was respelled
