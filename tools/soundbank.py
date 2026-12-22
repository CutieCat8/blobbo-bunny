"""Built-in sound effects and music. Everything here is synthesised by code, so there are no samples to license.
Add your own files to sounds/ (see `bb.py sfx import`); a file there replaces a built-in with the same name."""
import json, sys, zlib
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "vendor"))
import sfx_gen as G
import instruments as I
from dsp import SR, bp, fades, hp, lp, modal, ns, phase, rng, st, tt, write_wav

USER = HERE.parent / "sounds"


def _sweep(f0, f1, dur, curve=1.0):
    t = tt(dur)
    return np.sin(phase(f0 * (f1 / f0) ** ((t / dur) ** curve))), t


def pop(r):
    x, t = _sweep(420, 1100, .09); return x * np.exp(-t / .025)
def boing(r):
    t = tt(.7); return np.sin(phase(190 + 130 * np.exp(-t / .25) * np.sin(2 * np.pi * 9 * t))) * np.exp(-t / .22)
def ding(r): return modal(1.4, [(1318, 1, .5), (2637, .5, .3), (3951, .2, .15)], r)
def coin(r):
    x = np.zeros(ns(.7)); a, b = modal(.12, [(988, 1, .08), (1976, .3, .05)], r), modal(.6, [(1319, 1, .22), (2638, .3, .12)], r)
    x[:len(a)] += a; k = ns(.08); x[k:k + len(b)] += b[:len(x) - k]; return x
def boom(r):
    x, t = _sweep(130, 32, 1.8, .4); n = r.standard_normal(len(t))
    return np.tanh(2.2 * x * np.exp(-t / .5)) + lp(n, 700) * np.exp(-t / .35) * 1.6 + hp(n, 2000) * np.exp(-t / .03) * .4
def bigboom(r):
    x, t = _sweep(95, 24, 3.2, .4); n = r.standard_normal(len(t))
    return np.tanh(3 * x * np.exp(-t / 1.0)) + lp(n, 420) * np.exp(-t / .9) * 2.4 + bp(n, 500, 3000) * np.exp(-t / .25) * .7
def thud(r):
    x, t = _sweep(140, 55, .35); return x * np.exp(-t / .08) + lp(r.standard_normal(len(t)), 500) * np.exp(-t / .03)
def punch(r):
    x, t = _sweep(210, 60, .28); return np.tanh(2 * x * np.exp(-t / .06)) + bp(r.standard_normal(len(t)), 800, 3500) * np.exp(-t / .018)
def click(r): return modal(.05, [(2400, 1, .006), (4100, .6, .004)], r)
def riser(r):
    x, t = _sweep(110, 880, 2.0, 1.6); u = t / 2.0; n = bp(r.standard_normal(len(t)), 900, 6000)
    return (x * .35 + np.sin(phase(np.full(len(t), 1.0) * 220 * 4 ** (u ** 1.6))) * .25 + n * .5) * u ** 2
def drop(r):
    x, t = _sweep(900, 60, .9, .7); return x * np.exp(-t / .5)
def laser(r):
    x, t = _sweep(2600, 180, .35, .5); return np.sign(x) * .4 * np.exp(-t / .12)
def error(r):
    t = tt(.45); return (np.sign(np.sin(2 * np.pi * 155 * t)) * .5 + np.sign(np.sin(2 * np.pi * 163 * t)) * .5) * ((t < .18) | (t > .23))
def success(r):
    x = np.zeros(ns(1.1))
    for k, f in enumerate((523, 659, 784, 1047)):
        a = modal(.7, [(f, 1, .25), (f * 2, .4, .12)], r); i = ns(k * .08); x[i:i + len(a)] += a
    return x
def fail(r):
    out = []
    for k, f in enumerate((311, 294, 277, 247)):
        d = .28 if k < 3 else .8; t = tt(d); v = 1 + (.03 * np.sin(2 * np.pi * 5.5 * t) if k == 3 else 0)
        out.append(lp(np.sign(np.sin(phase(f * v * np.ones(len(t))))), 1100) * fades(np.ones(len(t)), .02, .06))
    return np.concatenate(out)
def engine(r):
    t = tt(2.6); f = 34 + 10 * np.clip(t / .6, 0, 1) + 1.5 * np.sin(2 * np.pi * 2.3 * t); p = phase(f)
    x = np.maximum(0, np.sin(p)) ** 6 + .6 * np.maximum(0, np.sin(p * .5 + 1)) ** 8
    return bp(x + .12 * r.standard_normal(len(t)) * x, 90, 2600) * fades(np.ones(len(t)), .08, .5)
def horn(r):
    x = np.zeros(ns(.62)); a = tt(.22)
    s = lp(np.sign(np.sin(2 * np.pi * 415 * a)) + np.sign(np.sin(2 * np.pi * 523 * a)), 2600) * fades(np.ones(len(a)), .01, .03)
    x[:len(s)] += s; k = ns(.32); x[k:k + len(s)] += s; return x
def rocket(r):
    t = tt(3); n = r.standard_normal(len(t)); return (lp(n, 420) * 2 + bp(n, 400, 2500) * .5) * np.clip(t / .5, 0, 1) * fades(np.ones(len(t)), .05, 1.1)
def heartbeat(r):
    x = np.zeros(ns(.9))
    for at, g in ((0, 1), (.24, .7)):
        a, t = _sweep(75, 42, .2); i = ns(at); x[i:i + len(a)] += a * np.exp(-t / .06) * g
    return x
def tick(r): return modal(.08, [(1750, 1, .012), (3300, .5, .007)], r)
def alarm(r):
    t = tt(1.6); return lp(np.sign(np.sin(phase(np.where((t * 2.5) % 1 < .5, 880., 660.)))), 3500) * fades(np.ones(len(t)), .01, .05)
def sparkle(r):
    x = np.zeros(ns(1.3))
    for k in range(11):
        a = modal(.4, [(r.uniform(2200, 6200), .5, .1)], r); i = ns(k * .07); x[i:i + len(a)] += a
    return x
def scratch(r):
    t = tt(.42); f = 900 + 1500 * np.abs(np.sin(2 * np.pi * 3.2 * t)); return bp(np.sin(phase(f)) + .7 * r.standard_normal(len(t)), 500, 5000) * fades(np.ones(len(t)), .005, .05)
def glitch(r): return np.repeat(r.uniform(-1, 1, ns(.35) // 90 + 1), 90)[:ns(.35)] * (np.repeat(r.random(12) > .35, ns(.35) // 12 + 1)[:ns(.35)])
def camera(r):
    x = np.zeros(ns(.22)); a = click(r); x[:len(a)] += a; i = ns(.09); x[i:i + len(a)] += a * .8; return x + bp(r.standard_normal(len(x)), 2000, 7000) * np.exp(-tt(.22) / .03) * .3
def slurp(r):
    t = tt(.5); return bp(r.standard_normal(len(t)), 500, 2600) * (.5 + .5 * np.sin(2 * np.pi * 26 * t)) * (t / .5)
def step(r): return G.stroll_step(r)
def rain(r): return bp(r.standard_normal(ns(5)), 900, 9000) * .5 * fades(np.ones(ns(5)), .6, .8)

SFX = {
    "pop": pop, "boing": boing, "ding": ding, "coin": coin, "boom": boom, "bigboom": bigboom, "thud": thud, "punch": punch, "click": click,
    "riser": riser, "drop": drop, "laser": laser, "error": error, "success": success, "fail": fail, "engine": engine, "horn": horn,
    "rocket": rocket, "heartbeat": heartbeat, "tick": tick, "alarm": alarm, "sparkle": sparkle, "scratch": scratch, "glitch": glitch,
    "camera": camera, "slurp": slurp, "step": step, "rain": rain,
    "whoosh": lambda r: G.whoosh(.45, r), "whoosh_big": lambda r: G.whoosh(.9, r, f_lo=180, f_hi=1500), "splash": G.splash_big, "bubbles": lambda r: G.bubbles(1.6, r, 26),
    "crack": G.wood_crack, "tear": G.timber_tear, "hammer": G.hammer_hit, "snap": G.bolt_snap, "creak": lambda r: G.creak(.9, r),
    "clink": G.clink, "crowd_cheer": lambda r: sum(_pad(G.hurrah(r, r.uniform(110, 260), r.uniform(.9, 1.2)), ns(1.8)) for _ in range(9)),
    "applause": lambda r: G.applause(2.6, r), "oof": G.oof, "whoa": G.whoa, "birds": lambda r: G.bird_chirps(5, r), "crickets": lambda r: G.crickets(5, r),
    "wind": lambda r: G.breeze(5, r), "drum_hit": lambda r: I.timpani(65, .9, r), "cymbal": lambda r: I.cymbal(.7, r), "snare": lambda r: I.snare(.8, r),
}

from moresounds import MORE
SFX.update(MORE)


def _pad(x, n):
    x = x if x.ndim == 1 else x.mean(-1 if x.shape[-1] == 2 else 0)
    return np.pad(x, (0, max(0, n - len(x))))[:n]


def names():
    return sorted(set(SFX) | {p.stem for p in USER.glob("*.*") if p.suffix.lower() in (".wav", ".mp3", ".ogg", ".flac")})


def get(name, take=0):
    """-> stereo float array at 48 kHz, peak 1.0"""
    for p in USER.glob(name + ".*"):
        if p.suffix.lower() in (".wav", ".mp3", ".ogg", ".flac"):
            from voice import read_audio
            x = read_audio(p)[0]; break
    else:
        if name not in SFX:
            import difflib
            near = difflib.get_close_matches(name, names(), 3)
            raise KeyError(f"no sound called '{name}'." + (f" Did you mean {', '.join(near)}?" if near else ""))
        x = np.asarray(SFX[name](rng(zlib.crc32(name.encode()) % 99991 + take * 7)), float)
    if x.ndim == 2 and x.shape[0] == 2 and x.shape[1] != 2:
        x = x.T
    x = st(x) if x.ndim == 1 else x
    if x.shape[0] == 2 and x.shape[1] != 2:
        x = x.T
    return x / (np.abs(x).max() + 1e-9)


# ---- music: a small loop composer. (bpm, scale root midi, chords as semitone offsets, lead, density)
MOODS = {
    "playful": (112, 60, [(0, 4, 7), (9, 12, 16), (5, 9, 12), (7, 11, 14)], "pluck", .75),
    "mystery": (84, 57, [(0, 3, 7), (-4, 0, 3), (5, 8, 12), (-5, -1, 2)], "musicbox", .5),
    "epic": (96, 50, [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)], "brass", .45),
    "chill": (78, 60, [(0, 4, 7, 11), (-3, 0, 4, 7), (5, 9, 12, 16), (-5, -1, 2, 5)], "vibes", .45),
    "chase": (148, 57, [(0, 3, 7), (0, 3, 7), (-4, 0, 3), (-2, 2, 5)], "pluck", .95),
    "lofi": (74, 58, [(0, 3, 7, 10), (5, 8, 12, 15), (-2, 2, 5, 9), (3, 7, 10, 14)], "vibes", .4),
    "spooky": (70, 53, [(0, 3, 6), (-1, 2, 5), (0, 3, 6), (1, 4, 8)], "musicbox", .35),
    "heroic": (124, 53, [(0, 4, 7), (5, 9, 12), (7, 11, 14), (0, 4, 7)], "brass", .6),
    "sad": (62, 57, [(0, 3, 7), (-4, 0, 3), (-7, -4, 0), (-5, -1, 2)], "vibes", .35),
    "thai": (96, 60, [(0, 2, 7), (2, 4, 9), (-3, 0, 4), (0, 4, 7)], "ranat", .85),
    "synthwave": (104, 57, [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)], "synth", .9),
    "corporate": (110, 60, [(0, 4, 7), (-5, -1, 2), (-3, 0, 4), (5, 9, 12)], "glock", .7),
    "circus": (132, 60, [(0, 4, 7), (7, 11, 14), (0, 4, 7), (5, 9, 12)], "whistle", .8),
    "arcade": (150, 60, [(0, 4, 7), (-3, 0, 4), (5, 9, 12), (7, 11, 14)], "square", .95),
    "lullaby": (66, 65, [(0, 4, 7), (5, 9, 12), (0, 4, 7), (7, 11, 14)], "musicbox", .55),
}
DRUMS = ("playful", "chase", "epic", "heroic", "synthwave", "arcade", "circus", "corporate", "lofi")


def music(mood, dur, seed=1):
    if mood not in MOODS:
        raise KeyError(f"no music mood '{mood}'. Choose: none, {', '.join(MOODS)}")
    bpm, root, chords, lead, dens = MOODS[mood]
    r, beat = rng(seed + zlib.crc32(mood.encode()) % 997), 60 / bpm
    out = np.zeros((ns(dur + 4), 2))
    def put(x, t, g, p=0.0):
        x = np.asarray(x); x = x if x.ndim == 1 else (x if x.shape[-1] == 2 else x.T).mean(1)
        i = ns(t); x = x[: len(out) - i]
        if len(x):
            out[i:i + len(x), 0] += x * g * (1 - max(0, p)); out[i:i + len(x), 1] += x * g * (1 + min(0, p))
    rhythm = [r.random(8) < dens for _ in range(2)]; steps = [r.integers(0, 6, 8) for _ in range(2)]
    cache = {}
    def note(kind, m, d=.5):
        k = (kind, m, round(d, 2))
        if k not in cache:
            f = I.m2f(m)
            cache[k] = {"pluck": lambda: I.pluck(f, .7, r), "musicbox": lambda: I.musicbox(f, .6, r), "vibes": lambda: I.vibes(f, .6, r),
                        "brass": lambda: I.brass(f, d, .8, r, "tuba"), "bass": lambda: I.pluck(f, .9, r, 1.1, .2), "glock": lambda: I.glock(f * 2, .5, r), "ranat": lambda: modal(.6, [(f, 1, .12), (f * 3.9, .22, .03)], r),
                        "synth": lambda: lp(sum(np.sign(np.sin(2 * np.pi * f * q * tt(.5))) for q in (1, 1.006, .5)), 1800) * np.exp(-tt(.5) / .16) * .3, "square": lambda: lp(np.sign(np.sin(2 * np.pi * f * 2 * tt(.22))), 6000) * np.exp(-tt(.22) / .09) * .35,
                        "whistle": lambda: np.sin(phase(f * 2 * (1 + .006 * np.sin(2 * np.pi * 6 * tt(.4))))) * fades(np.ones(ns(.4)), .02, .15) * .5}[kind]()
        return cache[k]
    pads, bar = {}, 0
    while bar * 4 * beat < dur:
        t0, c = bar * 4 * beat, chords[bar % 4]
        if bar % 4 not in pads:
            pads[bar % 4] = I.pad([I.m2f(root + n) for n in c], 4 * beat, .5, r)
        put(pads[bar % 4], t0, .16)
        for b in ((0, 1, 2, 3) if mood in ("chase", "synthwave", "arcade") else (0, 2)):
            put(note("bass", root - 24 + c[0] % 12), t0 + b * beat, .5)
        for k in range(8):
            if rhythm[(bar // 2) % 2][k]:
                s = steps[(bar // 2) % 2][k]; m = root + 12 * (lead != "brass") + c[s % len(c)] + 12 * (s >= len(c))
                put(note(lead, m, beat * .45), t0 + k * beat / 2, .34, .25 if k % 2 else -.25)
        if mood in DRUMS:
            for b in (1, 3):
                put(I.snare(.35, r), t0 + b * beat, .16)
        if mood in ("epic", "chase", "heroic") and bar % 2 == 0:
            put(I.timpani(I.m2f(38), .7, r), t0, .4)
        bar += 1
    out = out[: ns(dur)]
    n = ns(.8); out[-n:] *= np.linspace(1, 0, n)[:, None]
    return out / (np.abs(out).max() + 1e-9)


def demo(path):
    parts = [np.vstack([get(n)[: SR * 2] * .5, np.zeros((SR // 4, 2))]) for n in names()]
    write_wav(path, np.vstack(parts).T)
