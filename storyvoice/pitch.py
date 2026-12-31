"""Pitch tracking and pitch moving (TD-PSOLA) in plain NumPy."""
import numpy as np

HOP = 0.01


def track(x, sr, low=65, high=400):
    """Pitch in Hz every 10 ms, 0 where the sound is not voiced."""
    n, hop = int(0.045 * sr), int(HOP * sr)
    x = np.pad(np.asarray(x, dtype=np.float64), (n // 2, n))
    count = max(1, (len(x) - n) // hop)
    window = np.hanning(n)
    shape = np.fft.irfft(np.abs(np.fft.rfft(window, 2 * n)) ** 2)[:n]
    floor = np.abs(x).max() * 0.02 + 1e-9
    a, b = int(sr / high), min(int(sr / low), n - 2)
    out = np.zeros(count)
    for i in range(count):
        frame = x[i * hop:i * hop + n]
        if np.sqrt((frame ** 2).mean()) < floor:
            continue
        r = np.fft.irfft(np.abs(np.fft.rfft((frame - frame.mean()) * window, 2 * n)) ** 2)[:n]
        r = r / (r[0] + 1e-12) / np.maximum(shape / shape[0], 0.05)
        lag = a + int(np.argmax(r[a:b] - 0.01 * np.log2(np.arange(a, b) / a)))  # prefers the shorter period
        if r[lag] < 0.5:
            continue
        p, q, s = r[lag - 1], r[lag], r[lag + 1]
        shift = 0.5 * (p - s) / (p - 2 * q + s) if p - 2 * q + s else 0
        out[i] = sr / (lag + np.clip(shift, -0.5, 0.5))
    # remove single-frame jumps
    clean = out.copy()
    for i in range(count):
        near = out[max(0, i - 3):i + 4]
        near = near[near > 0]
        if out[i] and (len(near) < 3 or abs(12 * np.log2(out[i] / np.median(near))) > 5):
            clean[i] = np.median(near) if len(near) >= 4 else 0
    return clean


def semitones(hz):
    return 12 * np.log2(np.asarray(hz) / 100)


def _marks(x, sr, hz):
    """One mark per voice pulse; evenly spaced marks where there is no voice."""
    marks, periods, voiced, at = [], [], [], 0.0
    while at < len(x):
        f = hz[min(int(at / sr / HOP), len(hz) - 1)]
        if f:
            period = sr / f
            reach = int(period * (0.2 if voiced and voiced[-1] else 0.5))
            a, b = max(0, int(at) - reach), min(len(x), int(at) + reach + 1)
            peak = a + int(np.argmax(x[a:b]))
            if marks and peak - marks[-1] < period * 0.5:
                peak = int(at)
            at = peak
        else:
            period = 0.006 * sr
        marks.append(int(at))
        periods.append(period)
        voiced.append(bool(f))
        at = marks[-1] + period
    return np.array(marks), np.array(periods), np.array(voiced)


def move(x, sr, hz, shift):
    """Moves the pitch by shift semitones (one value per 10 ms). Length and voice colour stay the same."""
    x = np.asarray(x, dtype=np.float64)
    if not hz.any():
        return x.astype(np.float32)
    marks, periods, voiced = _marks(x, sr, hz)
    out, weight, at = np.zeros(len(x) + sr), np.zeros(len(x) + sr), float(marks[0])
    padded = np.pad(x, sr // 10)
    while at < len(x):
        k = int(np.argmin(np.abs(marks - at)))
        half = max(8, int(periods[k]))
        grain = padded[marks[k] - half + sr // 10:marks[k] + half + sr // 10] * np.hanning(2 * half)
        a = int(at) - half
        cut = max(0, -a)
        out[a + cut:a + 2 * half] += grain[cut:]
        weight[a + cut:a + 2 * half] += np.hanning(2 * half)[cut:]
        ratio = 2 ** (shift[min(int(at / sr / HOP), len(shift) - 1)] / 12) if voiced[k] else 1
        at += periods[k] / ratio
    return (out / np.maximum(weight, 0.35))[:len(x)].astype(np.float32)
