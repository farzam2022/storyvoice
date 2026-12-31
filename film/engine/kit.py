"""Sound effects and music made from scratch, placed on the words of the story.

In a film's sound.py: from kit import *
P(time, effect, loudness, left/right)   places an effect
bars(from, to, chords, beat length, piano, pad)   plays music
S(line)   when a line starts;   mk(line, "word")   when a word is spoken;   END   when the film ends
finish()   mixes everything under the voice
"""

import json
import os
from math import gcd
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

SR = 48000
BUILD = Path(os.environ["FILM_BUILD"])
TT = json.loads((BUILD / "timing.json").read_text())
S = lambda l, w=0: TT[l]["words"][w][1]
END = np.ceil((TT[-1]["end"] + 1.15) * 30) / 30
N = int(round(END * SR))
rs = np.random.default_rng(3)
fx = np.zeros((N, 2))
mu = np.zeros((N, 2))


def T(d):
    return np.arange(int(d * SR)) / SR


def put(b, t, x, g=1, pan=0):
    i = int(t * SR)
    x = x[: max(0, N - i)]
    b[i : i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.2
    b[i : i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.2


def bp(x, lo, hi):
    F = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(F * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4)), len(x))


nz = lambda d: rs.standard_normal(int(d * SR))
env = lambda t, a, d: np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
glide = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)


def fade(x, a=0.05, b=0.1):
    a = int(a * SR)
    b = int(b * SR)
    x = x.copy()
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    return x


def whoosh(d=0.3):
    t = T(d)
    return bp(nz(d), 300, 2600) * np.sin(np.pi * t / d) ** 2 * 0.5


def pop(f=420):
    t = T(0.14)
    return glide(f * (1 + 1.6 * np.exp(-t * 40))) * env(t, 0.002, 0.035)


def boing(f=150, d=0.6):
    t = T(d)
    v = f * (1 + 0.5 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 3) + 0.5 * t)
    return (glide(v) + 0.4 * glide(v * 2)) * env(t, 0.004, 0.2)


def squeak(f=900, d=0.22, up=1.5):
    t = T(d)
    v = f * (1 + (up - 1) * t / d + 0.06 * np.sin(2 * np.pi * 38 * t))
    return np.tanh(2 * glide(v) + 0.5 * glide(v * 2)) * np.sin(np.pi * t / d) ** 0.6 * 0.35


def bell(f=2100):
    x = np.zeros(int(0.8 * SR))
    t = T(0.8)
    for k, a in [(1, 1), (2.4, 0.5), (3.9, 0.3)]:
        x += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * 7 * k**0.5)
    return x * 0.4


def cluck():
    x = np.zeros(int(0.45 * SR))
    for o, f in [(0, 700), (0.12, 760), (0.24, 1150)]:
        t = T(0.1 if o < 0.2 else 0.2)
        y = np.sign(glide(f * (1 + 0.4 * np.sin(np.pi * t / t[-1])))) * np.sin(np.pi * t / t[-1]) * 0.35
        i = int(o * SR)
        x[i : i + len(y)] += y
    return bp(x, 400, 3500)


def thud(f=70, d=0.5):
    t = T(d)
    return glide(f * (1 + 1.5 * np.exp(-t * 30))) * env(t, 0.002, 0.13) + bp(nz(d), 80, 900) * env(t, 0.001, 0.04) * 0.7


def boom():
    t = T(1.3)
    return (
        np.tanh(1.8 * (glide(48 * (1 + 2 * np.exp(-t * 14))) * env(t, 0.003, 0.35) + bp(nz(1.3), 40, 1100) * env(t, 0.003, 0.25) * 2.0))
        * 0.9
    )


def whistle():
    t = T(0.4)
    return glide(1700 - 1500 * t) * np.sin(np.pi * t / 0.4) * 0.2


def deflate(d=0.9):
    t = T(d)
    v = 1100 - 500 * t / d + 120 * np.sin(2 * np.pi * 23 * t)
    return (np.tanh(3 * glide(v)) * 0.22 + bp(nz(d), 1200, 6000) * 0.12) * np.exp(-t * 1.6)


def puffs():
    t = T(0.13)
    return bp(nz(0.13), 500, 4200) * np.sin(np.pi * t / 0.13) * 0.6


def inflate(d=0.5):
    t = T(d)
    return bp(nz(d), 400, 3500) * np.sin(np.pi * t / d) * 0.35 + glide(180 + 420 * (t / d) ** 2) * 0.16 * np.sin(np.pi * t / d)


def tick(f=1800):
    t = T(0.05)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 110)


def page():
    t = T(0.11)
    return bp(nz(0.11), 1200, 7000) * np.sin(np.pi * t / 0.11) ** 2 * 0.5


def ding():
    return bell(1320)


def creak(d=0.8):
    t = T(d)
    p = (np.cumsum(28 + 30 * np.sin(np.pi * t / d)) / SR) % 1
    return bp((p < 0.12) * 1.0 - 0.12, 250, 2200) * np.sin(np.pi * t / d) * 0.9


def rumble(d):
    t = T(d)
    x = bp(nz(d), 35, 260) * 2.2 * (1 + 0.4 * np.sin(2 * np.pi * 13 * t))
    p = (t * 7.5) % 1
    return fade(x * 0.5 + bp(nz(d), 900, 3500) * np.exp(-p * 18) * 0.35 + 0.25 * np.sign(np.sin(2 * np.pi * 44 * t)) * 0.3, 0.12, 0.35)


def crick(d):
    t = T(d)
    return fade(np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 31 * t) > 0) * ((t % 0.62) < 0.3) * 0.16, 0.05, 0.1)


def birds(d):
    x = np.zeros(int(d * SR))
    q = 0.3
    while q < d - 0.4:
        f = rs.uniform(2600, 4200)
        for j in range(rs.integers(2, 5)):
            t = T(0.07)
            y = glide(f * (1 + 0.25 * np.sin(np.pi * t / 0.07))) * np.sin(np.pi * t / 0.07) * 0.08
            i = int((q + j * 0.1) * SR)
            if i + len(y) < len(x):
                x[i : i + len(y)] += y
        q += rs.uniform(0.9, 2)
    return x


def water(d):
    t = T(d)
    return fade(bp(nz(d), 200, 1500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t)) * 0.22, 0.2, 0.3)


P = lambda t, x, g=1, p=0: put(fx, t, x, g, p)


def wind(d, g=0.2):
    t = T(d)
    return fade(bp(nz(d), 120, 700) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t)) * g, 0.3, 0.4)


def riser(d):
    t = T(d)
    return bp(nz(d), 300, 3000) * (t / d) ** 2.5 * 0.6


def hit():
    t = T(1.6)
    return (
        np.tanh(1.5 * glide(42 * (1 + 1.6 * np.exp(-t * 18))) * env(t, 0.004, 0.5)) * 0.8 + bp(nz(1.6), 60, 500) * env(t, 0.004, 0.12) * 0.5
    )


def cloth(d=0.35):
    t = T(d)
    return bp(nz(d), 500, 3200) * np.sin(np.pi * t / d) * 0.25


def tape(d):
    t = T(d)
    return fade(bp(nz(d), 700, 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * 0.12, 0.05, 0.1)


def alarm(d):
    t = T(d)
    p = (t % 1.1) / 1.1
    f = np.where(p < 0.5, 440, 350)
    return fade(bp(np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / SR)), 200, 1500) * 0.3, 0.03, 0.25)


def hum(d, f=50):
    t = T(d)
    return fade(
        (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) + 0.25 * np.sin(2 * np.pi * 3 * f * t)) * 0.12
        + bp(nz(d), 80, 500) * 0.08,
        0.3,
        0.3,
    )


def beep(f=880, d=0.16):
    t = T(d)
    return np.sin(2 * np.pi * f * t) * np.minimum(1, np.minimum(t, d - t) / 0.01) * 0.5


def heart():
    t = T(0.5)
    return (
        glide(52 * (1 + 0.8 * np.exp(-t * 30))) * env(t, 0.006, 0.07)
        + np.roll(glide(48 * (1 + 0.8 * np.exp(-t * 30))) * env(t, 0.006, 0.06), int(0.2 * SR)) * 0.7
    )


def roar(d):
    t = T(d)
    return fade(bp(nz(d), 30, 420) * 1.6 + bp(nz(d), 500, 2500) * 0.2, 0.05, 0.2)


def scrape(d):
    t = T(d)
    return fade(bp(nz(d), 60, 900) * (0.7 + 0.3 * np.sin(2 * np.pi * 11 * t)) * 0.8, 0.15, 0.25)


def ring_():
    t = T(0.5)
    return (np.sin(2 * np.pi * 1250 * t) + np.sin(2 * np.pi * 1560 * t)) * (np.sin(2 * np.pi * 22 * t) > 0) * np.exp(-t * 2) * 0.15


def steps(t0, t1, dt=0.6, g=0.5):
    t = t0
    while t < t1 - 0.05:
        P(t, thud(95, 0.22), g, rs.uniform(-0.3, 0.3))
        t += dt


def glowS(d=1.0):
    t = T(d)
    return fade(
        (np.sin(2 * np.pi * 196 * t) + 0.6 * np.sin(2 * np.pi * 207 * t) + 0.3 * np.sin(2 * np.pi * 392 * t)) * 0.22
        + bp(nz(d), 900, 4000) * 0.03,
        min(0.25, d * 0.3),
        min(0.5, d * 0.4),
    )


def splash(d=0.5):
    t = T(d)
    return bp(nz(d), 500, 5000) * env(t, 0.01, 0.1) * 0.8 + sum(
        glide(500 * q * (1 + 0.5 * t / d)) * env(np.maximum(0, t - 0.05 * n), 0.004, 0.03) * (t > 0.05 * n) * 0.3
        for n, q in enumerate([1, 1.5, 1.2, 2])
    )


def tap(d):
    t = T(d)
    return fade(bp(nz(d), 700, 6500) * (0.8 + 0.2 * np.sin(2 * np.pi * 5 * t)) * 0.3, 0.12, 0.3)


def puffout():
    t = T(0.22)
    return bp(nz(0.22), 300, 2200) * env(t, 0.008, 0.05) * 0.5


def slam():
    t = T(1.5)
    return thud(52, 1.5)[: len(t)] * 1.1 + sum(
        np.sin(2 * np.pi * f * t) * np.exp(-t * (4 + n * 2)) * 0.12 for n, f in enumerate([310, 523, 871, 1290])
    )


def murmur(d):
    t = T(d)
    x = bp(nz(d), 180, 900)
    return fade(x * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 1.7 * t + 1))) * 0.6, 0.1, 0.2)


def swell(d, g=1, lo=90, hi=1300):
    t = T(d)
    p = rs.uniform(0, 6)
    return fade(
        (
            bp(nz(d), lo, hi) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.19 * t + p))
            + bp(nz(d), 1500, 6000) * 0.18 * np.maximum(0, np.sin(2 * np.pi * 0.27 * t + p + 1)) ** 2
        )
        * 0.42
        * g,
        0.15,
        0.35,
    )


def rainS(d):
    t = T(d)
    x = bp(nz(d), 1400, 9000) * 0.22 + bp(nz(d), 300, 1200) * 0.08
    return fade(x, 0.12, 0.25)


def thunder():
    t = T(2.6)
    return bp(nz(2.6), 25, 240) * (np.exp(-t * 1.6) * (1 + 0.6 * np.sin(2 * np.pi * 3.3 * t))) * 2.6 * np.minimum(1, t / 0.02)


def boom():
    t = T(2.2)
    return (
        np.tanh(2 * glide(38 * (1 + 2.2 * np.exp(-t * 14))) * env(t, 0.003, 0.6)) * 0.9 + bp(nz(2.2), 40, 900) * env(t, 0.003, 0.35) * 1.3
    )


def horn(d=1.5, f=92):
    t = T(d)
    return fade(
        bp(
            np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + 0.7 * np.sin(2 * np.pi * f * 1.5 * t) + 0.4 * np.sin(2 * np.pi * f * 2 * t))),
            60,
            1100,
        )
        * 0.4,
        0.12,
        0.5,
    )


def gullS(n=2):
    x = np.zeros(int((0.45 * n + 0.3) * SR))
    for q in range(n):
        t = T(0.34)
        y = (
            np.tanh(
                1.6 * glide(1500 * (1 + 0.35 * np.sin(np.pi * t / 0.34) - 0.25 * t / 0.34))
                + 0.5 * glide(3000 * (1 + 0.35 * np.sin(np.pi * t / 0.34) - 0.25 * t / 0.34))
            )
            * np.sin(np.pi * t / 0.34) ** 0.7
            * 0.22
        )
        i = int(q * 0.45 * SR)
        x[i : i + len(y)] += y
    return x


def flaps(n=5):
    x = np.zeros(int((0.11 * n + 0.2) * SR))
    for q in range(n):
        t = T(0.1)
        y = bp(nz(0.1), 200, 2200) * np.sin(np.pi * t / 0.1) * 0.5
        i = int(q * 0.11 * SR)
        x[i : i + len(y)] += y
    return x


def sprung():
    t = T(0.5)
    return (
        glide(620 * (1 + 0.05 * np.sin(2 * np.pi * 28 * t))) * np.exp(-t * 9) * 0.35
        + glide(1370 * (1 + 0.04 * np.sin(2 * np.pi * 31 * t))) * np.exp(-t * 13) * 0.2
    )


def mk(l, p, n=0):
    return S(l, next(i for i, w in enumerate(TT[l]["words"]) if w[0].startswith(p) and i >= n))


# music
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def pad(m, d):
    t = T(d)
    x = 0
    for dt in (-0.12, 0, 0.11):
        for k in range(1, 7):
            x = x + np.sin(2 * np.pi * hz(m + dt) * k * t + k * dt * 20) / k**1.9
    return fade(x * (0.85 + 0.15 * np.sin(2 * np.pi * 0.31 * t)), min(0.7, d * 0.35), min(0.9, d * 0.35))


def piano(m, d=2.2):
    t = T(d)
    x = sum(np.sin(2 * np.pi * hz(m) * k * (1 + 0.0004 * k * k) * t) * np.exp(-t * (1.6 + k * 1.3)) / k**1.5 for k in range(1, 8))
    return fade(x * np.minimum(1, t / 0.004), 0.002, 0.3)


def pulse():
    t = T(0.3)
    return glide(46 * (1 + 1.2 * np.exp(-t * 35))) * np.exp(-t * 12)


M = lambda t, x, g, p=0: put(mu, t, x, g, p)
Am, F_, C, G_, Dm, E7 = (
    (45, [57, 60, 64]),
    (41, [57, 60, 65]),
    (48, [55, 60, 64]),
    (43, [55, 59, 62]),
    (38, [57, 62, 65]),
    (40, [56, 59, 64]),
)


def bars(t0, t1, ch, beat=0, pn=0.3, pd=0.12):
    n = len(ch)
    d = (t1 - t0) / n
    for i, (r, c) in enumerate(ch):
        a = t0 + i * d
        L = min(d + 0.6, N / SR - a - 0.01)
        M(a, pad(r - 12, L), pd * 1.5)
        for j, m in enumerate(c):
            M(a, pad(m, L), pd * 0.6, (j - 1) * 0.5)
        ns = [c[0] + 12, c[2] + 12, c[1] + 12, c[2] + 12]
        if pn:
            for j, m in enumerate(ns):
                M(a + j * d / 4, piano(m), pn * (1 if j == 0 else 0.65), (-1) ** j * 0.25)
        if beat:
            for j in range(int(round(d / beat))):
                M(a + j * beat, pulse(), 0.55 if j % 2 == 0 else 0.3)


def finish(clearer=()):
    """clearer: numbers of lines that need quieter music and effects."""
    global mu, fx
    vo, sr = sf.read(BUILD / "story.wav")
    vo = vo if vo.ndim == 1 else vo.mean(1)
    k = gcd(sr, SR)
    vo = resample_poly(vo, SR // k, sr // k)
    vo = vo * 0.09 / np.sqrt((vo[np.abs(vo) > 0.01] ** 2).mean())
    vo = np.tanh(np.pad(vo, (0, max(0, N - len(vo))))[:N] / 0.8) * 0.8
    smooth = lambda x, s: np.convolve(np.pad(x, int(s * SR), mode="edge"), np.ones(int(s * SR)) / int(s * SR), "same")[
        int(s * SR) : -int(s * SR)
    ]
    duck = smooth(1 - 0.62 * np.clip(np.sqrt(smooth(vo**2, 0.12)) / 0.05, 0, 1), 0.12)[:, None]
    loud = mu[np.abs(mu).max(1) > 1e-3]
    if len(loud):
        mu *= 0.031 / np.sqrt((loud**2).mean())
    effects = np.tanh(fx * 0.30 / 0.5) * 0.5
    bed = (mu * duck + effects * (0.15 + 0.85 * duck) * 0.55) * 0.8
    gain = np.ones(N)
    for l in clearer:
        gain[int((TT[l]["start"] - 0.05) * SR) : int((TT[l]["end"] + 0.05) * SR)] = 0.55
    bed *= smooth(gain, 0.25)[:, None]
    db = lambda x: 20 * np.log10(np.sqrt((x**2).mean()) + 1e-9)
    for q in TT:
        a, b = int(q["start"] * SR), int(q["end"] * SR)
        over = db(vo[a:b]) - db(bed[a:b])
        if over < 9:
            print(f"line {q['i']}: the voice is only {over:.0f} dB above the music and effects; try finish(clearer=[{q['i']}])")
    mix = vo[:, None] + bed
    sf.write(BUILD / "mix.wav", mix / np.abs(mix).max() * 0.9, SR)
