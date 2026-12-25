"""Ślady na ścianach i podłodze czerpni Seweryna (PIL, bez generatora obrazów).
python tools/textures/mentor.py
kz_echo_scar: zdrapany znak Kręgu; kz_chalk_forks: kreskowany zapis ćwiczeń; kz_chalk_ring: krąg do ćwiczeń na posadzce.
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "public/assets/textures/decals"
N = 1024
S = 2


def grain(seed, blur=1.2):
    noise = np.random.default_rng(seed).random((N, N)) * 255
    img = Image.fromarray(noise.astype("uint8")).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img, dtype=float)
    return (a - a.min()) / (a.max() - a.min())


def mask():
    img = Image.new("L", (N * S, N * S), 0)
    return img, ImageDraw.Draw(img)


def down(img):
    return np.asarray(img.resize((N, N), Image.LANCZOS), dtype=float) / 255


def save(name, rgb, alpha):
    data = np.dstack([rgb, np.clip(alpha, 0, 1) * 255]).astype("uint8")
    Image.fromarray(data, "RGBA").save(OUT / f"{name}.webp", quality=88, method=6)
    print(name, round(float(alpha.mean()), 3))


def flat(color):
    return np.ones((N, N, 3)) * np.array(color, dtype=float)


def line(d, pts, w, fill=255):
    d.line([(x * S, y * S) for x, y in pts], fill=fill, width=int(w * S), joint="curve")


def scar():
    rng = random.Random(19)
    img, d = mask()
    c = N / 2
    # Znak: pierścień, dwanaście kresek świec, pion struny i łuki echa po obu stronach.
    for r, w in ((420, 26), (372, 7)):
        d.ellipse([(c - r) * S, (c - r) * S, (c + r) * S, (c + r) * S], outline=255, width=int(w * S))
    for i in range(12):
        a = i * math.tau / 12
        line(d, [(c + math.sin(a) * 384, c - math.cos(a) * 384), (c + math.sin(a) * 408, c - math.cos(a) * 408)], 22)
    line(d, [(c, c - 290), (c, c + 290)], 26)
    for r in (90, 165, 240):
        for start in (-48, 132):
            d.arc([(c - r) * S, (c - r) * S, (c + r) * S, (c + r) * S], start, start + 96, fill=255, width=int(20 * S))
    paint = down(img.filter(ImageFilter.GaussianBlur(1.5)))
    # Farba starła się nierówno; siódma świeca zdrapana do tynku.
    paint *= np.clip(grain(1, 26) * 1.5 - 0.15, 0.12, 1) * (0.55 + 0.45 * grain(2, 1.0))
    img, d = mask()
    for _ in range(330):
        a = rng.gauss(-0.55, 0.32)
        x, y = rng.gauss(c, 215), rng.gauss(c, 215)
        l = rng.uniform(60, 330)
        bend = rng.uniform(-18, 18)
        pts = [(x - math.cos(a) * l / 2, y - math.sin(a) * l / 2), (x + bend * math.sin(a), y - bend * math.cos(a)),
               (x + math.cos(a) * l / 2, y + math.sin(a) * l / 2)]
        line(d, pts, rng.choice((2, 3, 3, 5, 7)), rng.randint(130, 255))
    for _ in range(70):
        a = 6 * math.tau / 12 + rng.gauss(0, 0.09)
        r = rng.uniform(365, 440)
        x, y = c + math.sin(a) * r, c - math.cos(a) * r
        line(d, [(x - 34, y + rng.uniform(-16, 16)), (x + 34, y + rng.uniform(-16, 16))], rng.choice((3, 5)), 255)
    cuts = down(img.filter(ImageFilter.GaussianBlur(0.8)))
    # Rysy zdejmują farbę i same zostają jako jaśniejszy tynk.
    kept = np.clip(paint - cuts * 0.8, 0, 1)
    rgb = flat((142, 116, 226))
    plaster = flat((171, 166, 160)) * (0.8 + 0.2 * grain(4, 1.4))[..., None]
    near = down(Image.fromarray((np.clip(paint, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(40)).resize((N, N)))
    scratch = cuts * np.clip(0.1 + near * 1.2, 0, 0.42)
    alpha = np.maximum(kept * 0.92, scratch)
    w = (kept * 0.92 / np.maximum(alpha, 1e-3))[..., None]
    save("kz_echo_scar", rgb * w + plaster * (1 - w), alpha)


def chalk(img, seed, color=(226, 219, 200), level=0.85):
    a = down(img.filter(ImageFilter.GaussianBlur(1.2))) * np.clip(grain(seed, 1.1) * 1.7 - 0.25, 0, 1)
    a *= np.clip(grain(seed + 1, 40) * 1.4 + 0.1, 0.3, 1)
    return flat(color), a * level


def forks():
    # Dziewięć rzędów kresek po pięć i mały widelec na końcu tych, w których się udało.
    rng = random.Random(5)
    img, d = mask()
    y = 110
    for row in range(9):
        x = 70 + rng.uniform(-10, 10)
        for _ in range(rng.randint(4, 7)):
            for k in range(4):
                line(d, [(x + k * 17, y + rng.uniform(-5, 5)), (x + k * 17 + rng.uniform(-6, 6), y + 62 + rng.uniform(-6, 6))], 5)
            line(d, [(x - 10, y + 54), (x + 62, y + 8)], 5)
            x += 104
        if row % 3 == 1 or row == 8:
            line(d, [(x + 20, y + 70), (x + 20, y + 42)], 6)
            line(d, [(x + 4, y - 4), (x + 4, y + 28), (x + 20, y + 42), (x + 36, y + 28), (x + 36, y - 4)], 6)
        y += 94
    save("kz_chalk_forks", *chalk(img, 8))


def ring():
    rng = random.Random(6)
    img, d = mask()
    c = N / 2
    for r, w in ((470, 9), (455, 4), (300, 5), (140, 5)):
        pts = [(c + math.cos(t * math.tau / 160) * (r + rng.uniform(-3, 3)), c + math.sin(t * math.tau / 160) * (r + rng.uniform(-3, 3))) for t in range(161)]
        line(d, pts, w)
    for i in range(24):
        a = i * math.tau / 24
        r0 = 420 if i % 6 else 330
        line(d, [(c + math.cos(a) * r0, c + math.sin(a) * r0), (c + math.cos(a) * 452, c + math.sin(a) * 452)], 5 if i % 6 else 8)
    # Odciski stóp w środku, otarte od lat stania w tym samym miejscu.
    for s in (-1, 1):
        d.ellipse([(c + s * 46 - 24) * S, (c - 62) * S, (c + s * 46 + 24) * S, (c + 22) * S], fill=170)
        d.ellipse([(c + s * 44 - 17) * S, (c + 30) * S, (c + s * 44 + 17) * S, (c + 66) * S], fill=170)
    save("kz_chalk_ring", *chalk(img, 11, level=0.7))


scar()
forks()
ring()
