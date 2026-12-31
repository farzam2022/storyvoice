"""Changing a performance into another voice flattens it. This puts part of the actor's melody and loudness back."""
import numpy as np

from .pitch import HOP, move, semitones, track


def _smooth(v, n):
    return np.convolve(np.pad(v, n // 2, mode="edge"), np.ones(n) / n, "valid")


def _loudness(x, sr, count):
    w = int(0.08 * sr)
    e = np.sqrt(np.convolve(np.asarray(x, dtype=np.float64) ** 2, np.ones(w) / w, "same") + 1e-9)
    return 20 * np.log10(e[np.minimum((np.arange(count) * HOP * sr).astype(int), len(e) - 1)])


def middle(x, sr):
    hz = track(x, sr)
    if not hz.any():
        raise ValueError("no clear voice found in the recording")
    return float(np.median(semitones(hz[hz > 0])))


def restore(actor, converted, sr, actor_middle, my_middle, amount):
    """amount 0 leaves the converted voice alone; 1 copies the actor's melody fully."""
    if amount <= 0:
        return converted
    a, b = track(actor, sr), track(converted, sr)
    if (a > 0).sum() < 5 or (b > 0).sum() < 5:
        return converted
    t = np.arange(len(b))
    melody = np.interp(t, np.flatnonzero(a), semitones(a[a > 0]))
    mine = np.interp(t, np.flatnonzero(b), semitones(b[b > 0]))
    wanted = my_middle + np.clip((melody - actor_middle) * amount, -7, 12)
    out = move(converted, sr, b, np.clip(_smooth(wanted - mine, 9), -4, 4.5))
    la, lb = _loudness(actor, sr, len(b)), _loudness(out, sr, len(b))
    speech = la > la.max() - 35
    gain = np.where(speech, la - lb, 0)
    gain = np.clip(gain - np.median(gain[speech]), -6, 6) * amount * speech
    gain = _smooth(gain, 5)
    return (out * 10 ** (np.interp(np.arange(len(out)) / sr, t * HOP, gain) / 20)).astype(np.float32)
