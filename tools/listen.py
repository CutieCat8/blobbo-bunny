"""A second pair of ears: speech recognition that checks what a voice really said, and writes down what a clip says."""
import re, sys, tarfile, urllib.request
from pathlib import Path
import numpy as np
from voice import HOME, VoiceError, read_audio

NAME = "sherpa-onnx-zipformer-thai-2024-06-20"
URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{NAME}.tar.bz2"
KEEP = ("encoder-epoch-12-avg-5.int8.onnx", "decoder-epoch-12-avg-5.onnx", "joiner-epoch-12-avg-5.int8.onnx", "tokens.txt")


WHISPER = "sherpa-onnx-whisper-base"      # MIT weights, about 100 languages
W_URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{WHISPER}.tar.bz2"


def whisper(lang=""):
    """for every language except Thai, where the recogniser below hears far better"""
    try:
        import sherpa_onnx
    except ImportError as e:
        raise VoiceError("Listening needs: pip install \"sherpa-onnx<2\"") from e
    d = HOME / "models" / WHISPER; keep = ("base-encoder.int8.onnx", "base-decoder.int8.onnx", "base-tokens.txt")
    if not all((d / k).is_file() for k in keep):
        print("  downloading Whisper base once (about 200 MB)..."); d.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(W_URL, timeout=120) as r, tarfile.open(fileobj=r, mode="r|bz2") as t:
            for m in t:
                n = Path(m.name).name
                if n in keep and m.isfile(): (d / n).write_bytes(t.extractfile(m).read())
    return sherpa_onnx.OfflineRecognizer.from_whisper(encoder=str(d / keep[0]), decoder=str(d / keep[1]), tokens=str(d / keep[2]), language=lang, num_threads=2)


def recogniser(lang="th"):
    if lang != "th":
        return whisper("" if lang == "auto" else lang)
    try:
        import sherpa_onnx
    except ImportError as e:
        raise VoiceError("Listening needs: pip install \"sherpa-onnx<2\"") from e
    d = HOME / "models" / NAME
    if not all((d / k).is_file() for k in KEEP):
        print("  downloading the Thai recogniser once (about 700 MB, keeps 160 MB)...")
        d.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(URL, timeout=120) as r, tarfile.open(fileobj=r, mode="r|bz2") as t:
            for m in t:
                n = Path(m.name).name
                if n in KEEP and m.isfile():
                    (d / n).write_bytes(t.extractfile(m).read())
    return sherpa_onnx.OfflineRecognizer.from_transducer(encoder=str(d / KEEP[0]), decoder=str(d / KEEP[1]), joiner=str(d / KEEP[2]), tokens=str(d / KEEP[3]), num_threads=2)


def hear(rec, x, sr):
    if sr != 16000:                               # do it here: the recogniser prints a page of notes when it has to
        from math import gcd
        from scipy.signal import resample_poly
        x = resample_poly(x, 16000 // gcd(sr, 16000), sr // gcd(sr, 16000)); sr = 16000
    s = rec.create_stream(); q = np.zeros(sr // 3, np.float32)
    s.accept_waveform(sr, np.concatenate([q, x.astype(np.float32), q])); rec.decode_stream(s)
    return s.result.text.replace("ํา", "ำ").strip()


def plain(t):
    if not re.search(r"[\u0E00-\u0E7F]", t):
        return re.sub(r"[\W_]+", "", t.lower())
    from pythaitts import num_to_thai
    t = re.sub(r"[๐-๙]+", lambda m: num_to_thai(m[0].translate(str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789"))), t)
    t = re.sub(r"\d+", lambda m: num_to_thai(m[0]), t)
    return re.sub(r"[^\u0E01-\u0E4E]", "", t)


def error(want, got):
    a, b = plain(want), plain(got); p = list(range(len(b) + 1))
    for i, c in enumerate(a, 1):
        q = [i]
        for j, e in enumerate(b, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (c != e)))
        p = q
    return p[-1] / max(1, len(a))


def chunks(x, sr):
    """cut long audio at quiet moments, 4-14 s each"""
    h = sr // 50; e = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)); i = 0
    while i < len(e):
        j = min(len(e), i + 700)
        if j < len(e): j = i + 200 + int(np.argmin(e[i + 200:j]))
        yield i / 50, x[i * h: j * h]; i = j
