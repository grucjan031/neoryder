"""Pomiar nagrań: poziom dBA (okno 100 ms), początek, szczyt, przester. Wymaga numpy, scipy i ffmpeg."""
import os
import shutil
import subprocess

import numpy as np
from scipy.signal import bilinear, lfilter

FF = os.environ.get('FFMPEG') or shutil.which('ffmpeg') or 'ffmpeg'
SR = 44100


def a_weighting():
    f1, f2, f3, f4 = 20.598997, 107.65265, 737.86223, 12194.217
    num = [(2 * np.pi * f4) ** 2 * 10 ** (1.9997 / 20), 0, 0, 0, 0]
    den = np.polymul([1, 4 * np.pi * f4, (2 * np.pi * f4) ** 2], [1, 4 * np.pi * f1, (2 * np.pi * f1) ** 2])
    den = np.polymul(np.polymul(den, [1, 2 * np.pi * f3]), [1, 2 * np.pi * f2])
    return bilinear(num, den, SR)


B, A = a_weighting()


def load(path, channels=1):
    """Plik jako tablica; stereo → mono to średnia kanałów (ffmpeg `-ac 1` zawyżałby o 3 dB)."""
    info = subprocess.run([FF, '-i', path], capture_output=True).stderr
    have = 1 if b' mono' in info else 2
    r = subprocess.run([FF, '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-'],
                       capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.float32).astype(float).reshape(-1, have)
    if channels == 1:
        return x.mean(1)
    return x if have == 2 else np.repeat(x, 2, axis=1)


def env(x, win=0.1, hop=0.005):
    """Czasy początków okien i ich poziom w dBA."""
    w = lfilter(B, A, x, axis=0)
    p = w * w if w.ndim == 1 else (w * w).mean(1)
    n, h = int(win * SR), int(hop * SR)
    if len(p) < n:
        p = np.pad(p, (0, n - len(p)))
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(0, len(p) - n + 1, h)
    return i / SR, 10 * np.log10((c[i + n] - c[i]) / n + 1e-12)


def meas(x):
    """on/tmax w ms; first50: pierwsze 50 ms względem najgłośniejszych 20 ms; cen: środek widma (Hz)."""
    t, e = env(x)
    k = e.argmax()
    t2, e2 = env(x, 0.02, 0.002)
    on = t2[np.argmax(e2 > e2.max() - 20)]
    last = t2[len(e2) - 1 - np.argmax(e2[::-1] > e2.max() - 45)] + 0.02
    spec = np.abs(np.fft.rfft(x if x.ndim == 1 else x.mean(1))) ** 2
    cen = (spec * np.fft.rfftfreq(len(x), 1 / SR)).sum() / (spec.sum() + 1e-12)
    first = e2[(t2 >= on) & (t2 <= on + 0.05)].max() - e2.max()
    return dict(s=round(len(x) / SR, 2), on=round(on * 1000), pk=round(np.abs(x).max(), 2), dba=round(e[k], 1),
                tmax=round((t[k] - on) * 1000), first50=round(first, 1), end=round(last, 2), cen=round(cen),
                clip=int((np.abs(x) > 0.999).sum()))
