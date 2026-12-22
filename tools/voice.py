"""Voice providers. Each returns (mono float32 samples, sample_rate, char_times | None).

  paradee     Thai, free, any CPU, nothing extra to download. THE DEFAULT for Thai. Apache-2.0 (PyThaiTTS).
  voxcpm      VoxCPM2 on this computer. Free, Apache-2.0, 30 languages incl. Thai. Needs a decent GPU.
  elevenlabs  ElevenLabs API. Needs ELEVENLABS_API_KEY. Returns exact character times.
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


def _mms(text, cfg, _):
    try:
        import sherpa_onnx
    except ImportError as e:
        raise VoiceError("The draft voice needs: pip install sherpa-onnx") from e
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


PROVIDERS = {"paradee": _paradee, "voxcpm": _voxcpm, "elevenlabs": _elevenlabs, "mms": _mms, "file": _file, "silent": _silent}


def say(text, cfg, slot):
    p = cfg.get("provider", "paradee")
    if p not in PROVIDERS:
        raise VoiceError(f"unknown voice provider '{p}'. Choose one of: {', '.join(PROVIDERS)}")
    plain = text
    for word in sorted(cfg.get("dict") or {}, key=len, reverse=True):      # respell before any voice sees it; longest first
        text = text.replace(word, cfg["dict"][word])
    x, sr, chars = PROVIDERS[p](text, cfg, slot)
    return x, sr, chars if text == plain else None      # letter times only fit the caption when nothing was respelled
