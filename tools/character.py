"""One voice, many people. WORLD splits speech into melody, throat and breath, so each can be changed on its own.

A plain pitch shift moves the throat along with the melody: that is why it sounds like a slowed-down tape.
Here the melody (f0) and the size of the throat (formants) move separately, as they do between real people.
"""
import numpy as np

#            melody  throat  range  breath  shake  tempo
CHARACTERS = {
    "woman":   (1.00, 1.00, 1.00, 0.0, 0.0, 1.00),
    "aunt":    (0.86, 0.96, 1.10, 0.0, 0.0, 1.00),
    "grandma": (0.90, 0.95, 1.10, 0.3, 1.0, 0.90),
    "girl":    (1.22, 1.12, 1.12, 0.0, 0.0, 1.04),
    "boy":     (1.12, 1.14, 1.05, 0.0, 0.0, 1.04),
    "teen":    (0.72, 0.93, 1.00, 0.0, 0.0, 1.05),
    "man":     (0.58, 0.87, 1.00, 0.0, 0.0, 1.00),
    "uncle":   (0.54, 0.84, 1.12, 0.1, 0.0, 0.97),
    "grandpa": (0.60, 0.86, 1.05, 0.4, 1.0, 0.88),
    "giant":   (0.46, 0.76, 0.95, 0.1, 0.0, 0.88),
    "tiny":    (1.50, 1.26, 1.10, 0.0, 0.0, 1.08),
    "robot":   (0.70, 0.95, 0.00, 0.0, 0.0, 1.00),
}


def change(x, sr, melody=1.0, throat=1.0, range=1.0, breath=0.0, shake=0.0):
    try:
        import pyworld as pw
    except ImportError as e:
        raise RuntimeError("Character voices need: pip install pyworld-prebuilt") from e
    y = np.ascontiguousarray(x, np.float64)
    if len(y) < sr // 20 or not np.any(np.abs(y) > 1e-4):
        return x
    f0, t = pw.harvest(y, sr, f0_floor=70, f0_ceil=520)
    sp, ap = pw.cheaptrick(y, f0, t, sr), pw.d4c(y, f0, t, sr)
    on = f0 > 0
    if on.any():
        mid = np.exp(np.log(f0[on]).mean())                  # stretching in octaves keeps Thai tones the right shape
        f0[on] = mid * melody * (f0[on] / mid) ** range
        if shake:
            f0[on] *= 1 + .022 * shake * np.sin(2 * np.pi * 5.3 * t[on]) + .010 * shake * np.sin(2 * np.pi * 8.7 * t[on])
    if throat != 1:
        n = sp.shape[1]; at = np.minimum(np.arange(n) / throat, n - 1); lo = at.astype(int); hi = np.minimum(lo + 1, n - 1); w = at - lo
        ls = np.log(sp + 1e-16); sp = np.ascontiguousarray(np.exp(ls[:, lo] * (1 - w) + ls[:, hi] * w))
        ap = np.ascontiguousarray(ap[:, lo] * (1 - w) + ap[:, hi] * w)
    if breath:
        ap = np.clip(ap + breath * .5 * (1 - ap) * np.linspace(.1, 1, ap.shape[1]), 0, 1)
    z = pw.synthesize(f0, sp, ap, sr)[: len(y)]
    if throat < 1:                                           # nothing is left up there: fade it out softly
        import scipy.signal as sg
        z = sg.sosfiltfilt(sg.butter(4, min(.95, throat * 1.02), "low", output="sos"), z)
    e0, e1 = np.sqrt((y ** 2).mean()), np.sqrt((z ** 2).mean()) + 1e-9
    z = z * e0 / e1
    return (z / max(1.0, np.abs(z).max() / .98)).astype(np.float32)
