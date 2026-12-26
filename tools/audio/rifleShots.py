"""Strzały karabinów zbudowane z nagrań M417N (shot_rifle_1..3) i własnych warstw.

Uruchomienie z katalogu repo (wymaga numpy, scipy i ffmpeg):
    python tools/audio/rifleShots.py [katalog_na_wav_z_seriami]

Zapisuje public/assets/sfx/shot_<id>_<n>.mp3 i wypisuje `sampleGains` do sfx.json.
Nowy karabin = nowy wpis w GUNS.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import bilinear, butter, lfilter, resample_poly, sosfilt

SR = 44100
SFX = Path("public/assets/sfx")
# Głośność dźwięku w danych × tuning.audio.sampleGain.
LEVEL = 0.4 * 0.6

# pitch: przestrojenie nagrania; hold/decay: pełna moc i wybrzmienie (s);
# band: pasmo nagrania (Hz); drive: nasycenie; thump: (Hz od, Hz do, s, siła);
# clack: (Hz, opóźnienie s, siła) mechanizm; zap: (Hz od, Hz do, s, siła); dba: poziom w grze.
GUNS = {
    "ar19": dict(pitch=1.3, hold=0.035, decay=0.032, band=(450, 15000), drive=1.2,
                 thump=(190, 95, 0.035, 0.35), clack=(3600, 0.042, 0.22),
                 zap=(3400, 1300, 0.045, 0.3), dba=-31, rate=13),
    "ak94": dict(pitch=0.84, hold=0.06, decay=0.05, band=(70, 7000), drive=3.0,
                 thump=(135, 60, 0.075, 0.9), clack=(1250, 0.058, 0.5),
                 zap=(900, 260, 0.07, 0.3), dba=-29, rate=10),
    "augA9": dict(pitch=0.95, hold=0.035, decay=0.045, band=(160, 1900), drive=1.0,
                  thump=(230, 150, 0.06, 0.6), clack=(1700, 0.055, 0.1),
                  zap=(1050, 520, 0.12, 1.0), dba=-31, rate=12),
    "scarX": dict(pitch=0.66, hold=0.085, decay=0.095, band=(45, 9000), drive=2.2,
                  thump=(100, 42, 0.13, 1.3), clack=(820, 0.085, 0.25),
                  zap=(2400, 180, 0.06, 0.35), dba=-28, rate=8.5),
    "famasF3": dict(pitch=1.5, hold=0.022, decay=0.018, band=(420, 16000), drive=1.8,
                    thump=(300, 170, 0.025, 0.45), clack=(5200, 0.03, 0.3),
                    zap=(5200, 2300, 0.03, 0.55), dba=-31, rate=18),
    "acrX": dict(pitch=1.0, hold=0.055, decay=0.05, band=(1100, 5000), drive=1.0,
                 thump=(330, 240, 0.05, 0.35), clack=(7500, 0.06, 0.4),
                 zap=(1750, 1600, 0.16, 1.1), dba=-30, rate=10.5),
    "m260": dict(pitch=0.75, hold=0.04, decay=0.03, band=(90, 2600), drive=3.5,
                 thump=(165, 85, 0.05, 1.1), clack=(2900, 0.04, 0.6),
                 zap=(500, 200, 0.04, 0.3), dba=-30, rate=12),
    "qbz195": dict(pitch=1.6, hold=0.015, decay=0.016, band=(600, 3200), drive=1.2,
                   thump=(620, 380, 0.045, 1.3), clack=(2600, 0.034, 0.25),
                   zap=(1200, 700, 0.03, 0.5), dba=-32, rate=15),
    "svd30": dict(pitch=1.15, hold=0.05, decay=0.2, band=(500, 16000), drive=1.6,
                  thump=(140, 55, 0.07, 0.6), clack=(3100, 0.15, 0.3),
                  zap=(7000, 900, 0.06, 1.0), dba=-28, rate=3.6),
    "halny": dict(pitch=0.9, hold=0.05, decay=0.07, band=(120, 5000), drive=1.2,
                  thump=(150, 70, 0.09, 0.6), clack=(6000, 0.02, 0.1),
                  zap=(620, 1500, 0.2, 1.1), dba=-29, rate=10),
}


def a_weight():
    f1, f2, f3, f4 = 20.598997, 107.65265, 737.86223, 12194.217
    w = 2 * np.pi
    num = [(w * f4) ** 2 * 10 ** (1.9997 / 20), 0, 0, 0, 0]
    den = np.polymul([1, 2 * w * f4, (w * f4) ** 2], [1, 2 * w * f1, (w * f1) ** 2])
    den = np.polymul(np.polymul(den, [1, w * f3]), [1, w * f2])
    return bilinear(num, den, SR)


B, A = a_weight()


def loudness(x):
    """Najgłośniejsze 100 ms, dBA."""
    y = lfilter(B, A, np.r_[x, np.zeros(SR // 5)])
    c = np.cumsum(np.r_[0, y * y])
    w = SR // 10
    return 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def decode(path):
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR)]
    raw = subprocess.run([*cmd, "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(raw.stdout, "<f4").astype(float)


def encode(path, x):
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1"]
    cmd += ["-i", "-", "-map_metadata", "-1", "-b:a", "128k", str(path)]
    subprocess.run(cmd, input=x.astype("<f4").tobytes(), check=True)


def sweep(f0, f1, dur, n):
    """Ton opadający wykładniczo z wybrzmieniem."""
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / (dur / 2.5))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur / 2.2))


def add(x, y, delay=0.0):
    i = int(delay * SR)
    y = y[: len(x) - i]
    x[i : i + len(y)] += y


def build(g, source, rng):
    n = int((g["hold"] + g["decay"] * 7 + 0.05) * SR)
    vary = rng.uniform(0.97, 1.03)
    x = resample_poly(source, 100, round(100 * g["pitch"] * vary))
    start = np.argmax(np.abs(x) > 0.15 * np.abs(x).max())
    x = np.pad(x[start:], (0, n))[:n]
    x = sosfilt(butter(2, g["band"], "bandpass", fs=SR, output="sos"), x)
    x = np.tanh(x / np.abs(x).max() * g["drive"]) / np.tanh(g["drive"])
    t = np.arange(n) / SR
    x *= np.exp(-np.maximum(0, t - g["hold"]) / g["decay"])
    f0, f1, dur, gain = g["thump"]
    add(x, sweep(f0 * vary, f1, dur, n) * gain)
    f0, f1, dur, gain = g["zap"]
    add(x, sweep(f0 * vary, f1, dur, n) * gain)
    freq, delay, gain = g["clack"]
    noise = rng.standard_normal(n) * np.exp(-t / 0.006)
    band = (freq * 0.75, min(freq * 1.35, SR * 0.45))
    noise = sosfilt(butter(2, band, "bandpass", fs=SR, output="sos"), noise)
    add(x, noise / np.abs(noise).max() * gain, delay * rng.uniform(0.95, 1.05))
    # Start bez trzasku (0,5 ms) i wygaszenie końca.
    ramp = int(0.0005 * SR)
    x[:ramp] *= np.linspace(0, 1, ramp)
    tail = int(0.02 * SR)
    x[-tail:] *= np.linspace(1, 0, tail)
    return x / np.abs(x).max() * 0.85


def burst(takes, gains, g, rng):
    """Seria w tempie broni: karabiny 12 strzałów, FAMAS cztery serie po 3."""
    groups = g["rate"] == 18
    times = [k / g["rate"] for k in range(12)]
    if groups:
        times = [s * 0.42 + k / 18 for s in range(4) for k in range(3)]
    out = np.zeros(int((times[-1] + 1.2) * SR))
    for t in times:
        k = rng.integers(len(takes))
        add(out, takes[k] * gains[k] * LEVEL, t)
    return out


def main():
    sources = [decode(SFX / f"shot_rifle_{i}.mp3") for i in (1, 2, 3)]
    demo = []
    for index, (gun, g) in enumerate(GUNS.items()):
        rng = np.random.default_rng(1900 + index)
        takes, gains = [], {}
        for i, source in enumerate(sources, 1):
            path = SFX / f"shot_{gun}_{i}.mp3"
            encode(path, build(g, source, rng))
            x = decode(path)
            takes.append(x)
            gains[path.name] = round(10 ** ((g["dba"] - loudness(x * LEVEL)) / 20), 2)
        print(json.dumps({f"shot_{gun}": gains}))
        demo.append(burst(takes, list(gains.values()), g, rng))
    if len(sys.argv) > 1:
        out = Path(sys.argv[1])
        out.mkdir(parents=True, exist_ok=True)
        for gun, x in zip(GUNS, demo):
            wavfile.write(out / f"seria-{gun}.wav", SR, (np.clip(x * 2, -1, 1) * 32767).astype("<i2"))
        x = np.concatenate(demo) * 2
        wavfile.write(out / "wszystkie-karabiny.wav", SR, (np.clip(x, -1, 1) * 32767).astype("<i2"))


if __name__ == "__main__":
    main()
