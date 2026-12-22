"""Running a channel: titles, chapters, dead air, retention, what is working elsewhere, and Shorts hiding in a long video.
Everything reads plain files (srt, vtt, csv, json) and prints a decision. Nothing here logs in, uploads or guesses view counts."""
import csv, json, re, statistics
from pathlib import Path

TH = re.compile(r"[\u0E00-\u0E7F]")
MARK = re.compile(r"[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]")
VAGUE = r"\b(amazing|incredible|insane|crazy|ultimate|secret|perfect|everything|best ever)\b|สุดยอด|เจ๋งมาก|ที่สุดในโลก|ปังมาก|สุดปัง"
FILLER = r"^\W*(um+|uh+|er+|ah+|so|okay|ok|right|like|basically|actually|you know|i mean|เอ่อ+|อ่า+|อืม+|คือว่า|แบบว่า|ก็คือ|นะครับ|นะคะ)(\W+(um+|uh+|so|okay|like|เอ่อ+|อ่า+|แบบว่า))*\W*$"


def width(t): return len(MARK.sub("", t))
def stamp(s): s = int(round(s)); return f"{s // 3600}:{s // 60 % 60:02}:{s % 60:02}" if s >= 3600 else f"{s // 60:02}:{s % 60:02}"


def cues(path):
    """srt, vtt, or whisper-style json -> [(start, end, text)]"""
    raw = Path(path).read_text(encoding="utf-8-sig")
    if str(path).endswith(".json"):
        d = json.loads(raw); return [(float(s["start"]), float(s["end"]), s["text"].strip()) for s in (d["segments"] if isinstance(d, dict) else d)]
    sec = lambda t: sum(float(x) * 60 ** i for i, x in enumerate(reversed(t.replace(",", ".").split(":"))))
    out = []
    for b in re.split(r"\n\s*\n", raw.replace("\r", "")):
        m = re.search(r"([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)", b)
        if m: out.append((sec(m[1]), sec(m[2]), re.sub(r"<[^>]+>", "", m[3]).replace("\n", " ").strip()))
    if not out: raise SystemExit(f"no timed lines found in {path}")
    return out


def words(t):
    if TH.search(t):
        from words import split
        return [w.strip().lower() for w in split(t) if w.strip()]
    return re.findall(r"[\w']+", t.lower())


STOP = set("the a an of for to in on and or is are was be with this that it as at by from you your i my we our they he she but so if then what how why ที่ และ ของ ใน เป็น มี ได้ ให้ กับ จะ ก็ นี้ นั้น ว่า แล้ว ไป มา".split())


def title(titles, thumb=""):
    """a title and its thumbnail text are one thing: they must not say the same words twice"""
    rows = []
    for t in titles:
        n, notes, score = width(t), [], 100
        if n > 100: notes.append("over 100 characters: YouTube refuses it"); score -= 60
        elif n > 60: notes.append(f"{n} characters: the end is cut off on desktop"); score -= 15
        if n > 42: notes.append(f"phones show about: \"{t[:40]}…\". Put the point before that"); score -= 8
        if n < 15: notes.append("very short: say what happens"); score -= 15
        if re.search(VAGUE, t, re.I): notes.append("a praise word that could sit on any video: replace it with the fact"); score -= 15
        if not re.search(r"\d|หนึ่ง|สอง|สาม|ร้อย|พัน|ล้าน", t): notes.append("no number or exact detail"); score -= 6
        if sum(c.isupper() for c in t) > .6 * max(1, sum(c.isalpha() for c in t if c.isascii())) and re.search(r"[A-Z]{4}", t): notes.append("mostly capitals: reads as shouting"); score -= 10
        if thumb:
            a, b = set(words(t)) - STOP, set(words(thumb)) - STOP
            if a & b: notes.append(f"title and thumbnail both say: {', '.join(sorted(a & b))}. Let the picture say something new"); score -= 12 * len(a & b)
            if len(words(thumb)) > 5: notes.append("thumbnail text is longer than five words"); score -= 10
        rows.append((max(0, score), t, notes))
    return sorted(rows, reverse=True)


def chapters(cs, target=0):
    """YouTube wants: first at 00:00, three or more, each at least 10 s. Cuts go where the pause is long and the words change."""
    end, n = cs[-1][1], target or max(3, min(12, round(cs[-1][1] / 75)))
    if end < 30: raise SystemExit("under 30 seconds: too short for YouTube chapters")
    score = []
    for i in range(1, len(cs)):
        a, b = (set(w for c in cs[max(0, i - 6):i] for w in words(c[2])) - STOP), (set(w for c in cs[i:i + 6] for w in words(c[2])) - STOP)
        score.append((min(3, cs[i][0] - cs[i - 1][1]) + 1.6 * (1 - len(a & b) / max(1, min(len(a), len(b)))), i))
    pick = [0.0]; keep = {0: 0}
    for _, i in sorted(score, reverse=True):
        t = cs[i][0]
        if len(pick) >= n: break
        if all(abs(t - p) >= max(10, end / n * .45) for p in pick) and end - t >= 10: pick.append(t); keep[len(pick) - 1] = i
    if len(pick) < 3: raise SystemExit("could not find three sections of 10 s or more")
    order = sorted((p, keep[k]) for k, p in enumerate(pick))
    return [(p, cs[i][2][:60]) for p, i in order]


def trim(cs, floor=.6):
    """-> cuts: silence, lines that are only filler, and a sentence started twice"""
    out = []
    for i, (a, b, t) in enumerate(cs):
        if i and a - cs[i - 1][1] > floor: out.append((cs[i - 1][1] + .12, a - .08, "silence", ""))
        if re.match(FILLER, t, re.I): out.append((a, b, "filler", t))
        elif i + 1 < len(cs):
            x, y = words(t)[:4], words(cs[i + 1][2])[:4]
            if len(x) >= 3 and x[:3] == y[:3]: out.append((a, b, "said twice, keep the second", t))
    return [(a, b, k, t) for a, b, k, t in out if b - a > .15]


def apply_trim(video, cuts, out):
    import subprocess
    keep = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b, *_ in cuts)
    return subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf", f"select='not({keep})',setpts=N/FRAME_RATE/TB", "-af", f"aselect='not({keep})',asetpts=N/SR/TB", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", str(out)]).returncode


def retention(path, cs=None, length=0):
    """the audience-retention csv from YouTube Studio: what the opening lost, sudden drops, and the slow leak"""
    pts = []
    for r in csv.reader(Path(path).read_text(encoding="utf-8-sig").splitlines()):
        v = [re.sub(r"[%,\s]", "", c) for c in r]
        try: pts.append((float(v[0]), float(v[1])))
        except (ValueError, IndexError): continue
    if len(pts) < 5: raise SystemExit("expected two columns: position, and percent still watching")
    if max(p for _, p in pts) <= 2.5: pts = [(x, p * 100) for x, p in pts]
    top = max(x for x, _ in pts); L = length or (cs[-1][1] if cs else 0)
    if L and top <= 1.01: pts = [(x * L, p) for x, p in pts]
    elif L and top <= 100.5 and abs(L - top) > 5: pts = [(x / 100 * L, p) for x, p in pts]
    unit = "s" if L or top > 101 else "%"
    end, first = pts[-1][0], pts[0][1]
    at = lambda s: min(pts, key=lambda q: abs(q[0] - s))[1]
    early = min(30, end * .1) if unit == "s" else 5
    drops = sorted(((pts[i][1] - pts[i + 1][1], pts[i][0]) for i in range(len(pts) - 1) if pts[i][0] > early * .5), reverse=True)
    mean = statistics.mean(d for d, _ in drops); sd = statistics.pstdev(d for d, _ in drops); cliffs = [(t, d) for d, t in drops if d > mean + 2 * sd and d > 1][:5]
    rises = [(pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1) if pts[i + 1][1] - pts[i][1] > .8 and pts[i][0] > early]
    said = lambda t: next((c[2] for c in cs or [] if c[0] <= t <= c[1] + .8), "")
    return {"unit": unit, "opening": (early, first - at(early)), "cliffs": [(t, d, said(t)) for t, d in sorted(cliffs)], "slide": (at(end * .15) - at(end * .85)) / max(1e-6, (.7 * end) / (60 if unit == "s" else 10)), "again": sorted(rises, key=lambda r: -r[1])[:3], "average": statistics.mean(p for _, p in pts)}


def outliers(videos, least=2.0):
    """rank ideas, not channel size: each video against the middle of its own channel"""
    by = {}
    for v in videos: by.setdefault(v["channel"], []).append(v)
    out, thin = [], []
    for ch, vs in by.items():
        if len(vs) < 4: thin.append(ch); continue
        for v in vs:
            med = statistics.median(x["views"] for x in vs if x is not v)
            if med and v["views"] / med >= least: out.append((v["views"] / med, v))
    return sorted(out, key=lambda x: -x[0]), thin


def shorts(cs, lo=15, hi=55, n=5):
    """stretches that start on a hook, end on a full stop, and stand on their own"""
    import bb
    best = []
    for i in range(len(cs)):
        if re.match(r"\W*(and|but|so|because|then|or|แล้วก็|และ|เพราะ|ซึ่ง|ก็เลย)\b", cs[i][2], re.I): continue
        h = bb.hook_score(cs[i][2] + (" " + cs[i + 1][2] if i + 1 < len(cs) and width(cs[i][2]) < 25 else ""))[0]
        for j in range(i, len(cs)):
            d = cs[j][1] - cs[i][0]
            if d > hi: break
            if d < lo: continue
            clean = bool(re.search(r"[.!?…]$|ครับ$|ค่ะ$|นะ$", cs[j][2])) or (j + 1 < len(cs) and cs[j + 1][0] - cs[j][1] > .6); gap = sum(max(0, cs[k + 1][0] - cs[k][1] - .3) for k in range(i, j))
            best.append((h + 14 * clean - 8 * gap - abs(d - 32) * .4, cs[i][0], cs[j][1], cs[i][2], cs[j][2]))
    out = []
    for b in sorted(best, reverse=True):
        if all(b[2] <= o[1] or b[1] >= o[2] for o in out): out.append(b)
        if len(out) == n: break
    return out
