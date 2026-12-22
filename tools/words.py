"""Split a line into words, time them against the audio, and turn sound into mouth shapes."""
import re
import numpy as np

TH = re.compile(r"[\u0E00-\u0E7F]")
LEAD, ROUND, WIDE = "เแโใไ", "โอุูวๅ", "ิีึืเแ็"


def split(text, lang="th"):
    """-> tokens with punctuation and spaces attached to the word before, so ''.join(tokens) == text."""
    if TH.search(text):
        try:
            from pythainlp.tokenize import word_tokenize
        except ImportError as e:
            raise RuntimeError("Thai needs: pip install pythainlp") from e
        raw = word_tokenize(text, engine="newmm", keep_whitespace=True)
    else:
        raw = re.findall(r"\s+|[^\s]+", text)
    out = []
    for t in raw:
        # whitespace, punctuation and the repeat sign ๆ belong to the word before
        if out and not re.search(r"[^\W_]", t.replace("ๆ", "")):
            out[-1] += t
        else:
            out.append(t)
    return out


def weight(w):
    """About how many syllables a word takes to say."""
    if TH.search(w):
        n = len(re.findall(r"[เแโใไ]|[ะาำิีึืุู]|ั", w))
        n -= len(re.findall(r"เ[^เแโใไ]{1,3}[าะิีือ]", w)) # เ-า, เ-ีย, เ-ือ are one sound
        cons = len(re.findall(r"[ก-ฮ]", w))
        n = max(n, round(cons / 2.6), 1)
        return n * (2 if "ๆ" in w else 1)
    if re.search(r"\d", w):
        return max(1, 1.4 * len(re.findall(r"\d", w)))
    return max(1, len(re.findall(r"[aeiouy]+", w.lower())))


def envelope(x, sr, fps=100):
    h = sr // fps
    n = max(1, len(x) // h)
    e = np.sqrt((x[: n * h].reshape(n, h) ** 2).mean(1) + 1e-12)
    return np.convolve(e, np.ones(3) / 3, "same")


def trim(x, sr):
    """Drop silence at both ends, keep 40 ms so the first consonant survives."""
    e = envelope(x, sr)
    on = np.where(e > max(e.max() * 0.03, 1e-4))[0]
    if not len(on):
        return x, 0.0
    a, b = max(0, on[0] - 4), min(len(e), on[-1] + 6)
    return x[a * sr // 100: b * sr // 100], a / 100


def time_words(tokens, x, sr, chars=None, cut=0.0):
    """-> [(word, start, end)]. Exact when the provider gave character times, estimated otherwise."""
    dur = len(x) / sr
    if chars and "".join(c for c, _, _ in chars) == "".join(tokens):
        out, i = [], 0
        for t in tokens:
            seg = chars[i: i + len(t)]
            i += len(t)
            out.append((t, max(0, seg[0][1] - cut), min(dur, max(seg[0][1] + 0.05, seg[-1][2]) - cut)))
        return out
    e = envelope(x, sr)
    voiced = (e > max(e.max() * 0.06, 1e-4)).astype(float) if e.max() > 1e-4 else np.ones(len(e))
    clock = np.concatenate([[0], np.cumsum(voiced + 0.02)])          # speech time, pauses nearly free
    clock /= clock[-1]
    w = np.array([weight(t) for t in tokens], float)
    edges = np.concatenate([[0], np.cumsum(w) / w.sum()])
    at = np.interp(edges, clock, np.arange(len(clock)) / 100)
    for k in range(1, len(at) - 1):                                   # snap to the quietest moment nearby
        lo, hi = int(max(at[k - 1] + 0.1, at[k] - 0.09) * 100), int(min(at[k + 1] - 0.1, at[k] + 0.09) * 100)
        if hi > lo and e.max() > 1e-4:
            at[k] = (lo + int(np.argmin(e[lo:hi + 1]))) / 100
    return [(t, float(at[k]), float(min(dur, at[k + 1]))) for k, t in enumerate(tokens)]


def shapes(word):
    """Mouth shapes for one word: A open, E wide, O round, M closed."""
    if TH.search(word):
        s = []
        if word.lstrip(LEAD)[:1] in tuple("มบปพผภ"):
            s.append("M")
        for c in word:
            if c in "โอุูว":
                s.append("O")
            elif c in "เแิีึื":
                s.append("E")
            elif c in "าะัำไใ":
                s.append("A")
        if word.rstrip()[-1:] in tuple("มบป"):
            s.append("M")
    else:
        m = {"a": "A", "i": "E", "e": "E", "y": "E", "o": "O", "u": "O", "w": "O", "m": "M", "b": "M", "p": "M"}
        s = [m[c] for c in word.lower() if c in m]
    out = [c for i, c in enumerate(s) if i == 0 or c != s[i - 1]]
    return out if any(c != "M" for c in out) else out + ["A"]


def mouth(words, x, sr, fps):
    """-> per-frame (openness 0-9, shape). Openness follows the real loudness, shape follows the word."""
    n = int(np.ceil(len(x) / sr * fps)) + 1
    e = envelope(x, sr)
    peak = np.percentile(e, 95) + 1e-9
    loud = np.clip(np.interp(np.arange(n) / fps + 0.02, np.arange(len(e)) / 100, e) / peak, 0, 1) ** 0.6
    if e.max() < 1e-4:                                                # silent provider: flap on syllables
        loud = 0.55 + 0.45 * np.sin(np.arange(n) / fps * 2 * np.pi * 4.5)
    op, sh = [], []
    for f in range(n):
        t = f / fps
        cur = next(((w, a, b) for w, a, b in words if a <= t < b), None)
        if not cur:
            op.append(0); sh.append("M"); continue
        s = shapes(cur[0])
        c = s[min(len(s) - 1, int((t - cur[1]) / max(1e-3, cur[2] - cur[1]) * len(s)))]
        o = int(round(9 * loud[f]))
        op.append(min(o, 1) if c == "M" else (o if o > 1 else 0)); sh.append(c)
    return op, sh
