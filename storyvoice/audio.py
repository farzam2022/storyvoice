import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

SR = 24000


def resample(x, sr, to):
    if sr == to:
        return np.asarray(x, dtype=np.float32)
    from scipy.signal import resample_poly
    g = np.gcd(sr, to)
    return resample_poly(x, to // g, sr // g).astype(np.float32)


def read(path, to=SR):
    """Reads any audio macOS can open, as mono."""
    try:
        x, sr = sf.read(path, dtype="float32", always_2d=True)
    except sf.LibsndfileError:
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "x.wav"
            done = subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", str(path), str(wav)], capture_output=True)
            if done.returncode:
                raise ValueError(f"cannot read the audio in {path}") from None
            x, sr = sf.read(wav, dtype="float32", always_2d=True)
    return resample(x.mean(1), sr, to)


def trim(x, sr=SR):
    loud = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.02)
    if not len(loud):
        return x
    x = x[max(0, loud[0] - int(0.03 * sr)):loud[-1] + int(0.1 * sr)].copy()
    fade = min(len(x) // 2, int(0.02 * sr))
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade:] *= np.linspace(1, 0, fade)
    return x


def level(x):
    loud = x[np.abs(x) > np.abs(x).max() * 0.05]
    return float(np.sqrt((loud ** 2).mean())) if len(loud) else 1e-6


def longest_pause(x, sr=SR):
    hop = int(0.01 * sr)
    e = np.sqrt((x[:len(x) // hop * hop].reshape(-1, hop) ** 2).mean(1))
    on = np.flatnonzero(e > e.max() * 0.03)
    return float(np.diff(on).max() * 0.01) if len(on) > 1 else 0.0
