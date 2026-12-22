"""Tekstury laboratorium GOLIAT (boss3, zestaw gol): szyldy, godło posadzki i obróbka obrazów.

python tools/textures/gol.py [--partial]
Obrazy: cztery z Codexa, reszta z ComfyUI (`comfyGol.py`).
"""

import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

import mtr  # noqa: F401  (korekta barw plakatów w dc.prepare)
import dc
from mtrProcedural import HERE, RAW, fit

DARK = (26, 32, 44)
AMBER = (255, 174, 26)
GREEN = (109, 220, 80)
PAPER = (222, 224, 218)
INK = (34, 38, 46)


def plate(text, sub, accent):
    w, h = 2048, 512
    img = Image.new("RGB", (w, h), DARK)
    d = ImageDraw.Draw(img)
    for x in range(-h, w, 96):
        d.polygon([(x, h), (x + 48, h), (x + 48 + 44, h - 44), (x + 44, h - 44)], fill=accent)
    d.text((w / 2, h * 0.36), text, font=fit(d, text, w * 0.9, int(h * 0.5)), fill=PAPER, anchor="mm")
    d.text((w / 2, h * 0.75), sub, font=fit(d, sub, w * 0.84, int(h * 0.16), False), fill=accent, anchor="mm")
    return img


def sheet(title, lines):
    img = Image.new("RGB", (1024, 1024), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1024, 210), fill=DARK)
    d.rectangle((0, 210, 1024, 226), fill=AMBER)
    d.text((512, 108), title, font=fit(d, title, 920, 130), fill=PAPER, anchor="mm")
    for i, t in enumerate(lines):
        d.text((70, 322 + i * 122), t, font=fit(d, t, 890, 74, False), fill=INK, anchor="lm")
    return img


def emblem():
    """Krąg pola prób na posadzkę; klucz zieleni zamienia się w przezroczystość."""
    n = 2048
    c = n / 2
    img = Image.new("RGB", (n, n), (0, 255, 0))
    d = ImageDraw.Draw(img)
    disc = lambda r, fill: d.ellipse((c - r, c - r, c + r, c + r), fill=fill)  # noqa: E731
    disc(1000, (42, 49, 63))
    disc(975, (214, 148, 36))
    disc(905, (42, 49, 63))
    for i in range(48):
        a, b = math.radians(i * 7.5), math.radians(i * 7.5 + 3.75)
        p = [(c + math.cos(t) * r, c + math.sin(t) * r) for t, r in ((a, 905), (b, 905), (b + 0.06, 975), (a + 0.06, 975))]
        d.polygon(p, fill=(42, 49, 63))
    disc(880, (116, 127, 144))
    disc(862, (70, 80, 97))
    for i in range(12):
        a = math.radians(i * 30)
        d.line((c + math.cos(a) * 560, c + math.sin(a) * 560, c + math.cos(a) * 862, c + math.sin(a) * 862), fill=(48, 56, 70), width=14)
    disc(560, (214, 148, 36))
    disc(540, (52, 61, 77))
    text = "ZERO"
    d.text((c, c - 60), text, font=fit(d, text, 800, 330), fill=(222, 224, 218), anchor="mm")
    d.text((c, c + 170), "PROJEKT GOLIAT", font=fit(d, "PROJEKT GOLIAT", 620, 90), fill=(214, 148, 36), anchor="mm")
    return img


def field(n, blobs, seed, rough=0.16):
    """Pole plamy z elips (x, y, rx, ry, kąt) w zakresie −1…1, z postrzępionym brzegiem."""
    v, u = np.mgrid[0:n, 0:n] / (n / 2) - 1
    rng = np.random.default_rng(seed)
    noise = np.zeros((n, n))
    for size, gain in ((9, 1.0), (23, 0.55), (61, 0.3)):
        cell = Image.fromarray((rng.random((size, size)) * 255).astype(np.uint8)).resize((n, n), Image.Resampling.BICUBIC)
        noise += (np.asarray(cell, dtype=np.float32) / 255 - 0.5) * gain
    total = np.zeros((n, n))
    for x, y, rx, ry, a in blobs:
        c, s = math.cos(a), math.sin(a)
        p, q = (u - x) * c + (v - y) * s, -(u - x) * s + (v - y) * c
        total += np.exp(-2.4 * ((p / rx) ** 2 + (q / ry) ** 2))
    return total + noise * rough


def fluid(f, level=0.35, alpha=0.9):
    """Płyn odżywczy: ciemna obwódka, zielone wnętrze i jasny odblask przy brzegu."""
    t = np.clip((f - level) / 0.05, 0, 1)
    depth = np.clip((f - level) / 0.5, 0, 1)[..., None]
    rgb = np.array([34, 74, 40]) * (1 - depth) + np.array([70, 150, 58]) * depth
    rim = ((f > level + 0.05) & (f < level + 0.085))[..., None]
    rgb = np.where(rim, np.array([150, 214, 112]), rgb)
    rgb = np.where((f < level + 0.035)[..., None], np.array([16, 30, 24]), rgb)
    out = np.dstack([rgb, t * 255 * alpha]).astype(np.uint8)
    return Image.fromarray(out, "RGBA").filter(ImageFilter.GaussianBlur(1.1))


def footprint():
    toes = [(-0.42, -0.62, 0.17, 0.2, 0.3), (-0.12, -0.74, 0.17, 0.21, 0.05), (0.2, -0.7, 0.16, 0.2, -0.1), (0.46, -0.52, 0.14, 0.17, -0.3)]
    sole = [(-0.05, -0.18, 0.62, 0.36, 0.1), (0.05, 0.2, 0.42, 0.42, 0), (0.02, 0.56, 0.42, 0.32, 0)]
    drops = [(0.72, 0.1, 0.09, 0.08, 0), (-0.72, 0.3, 0.07, 0.09, 0), (0.62, -0.84, 0.07, 0.06, 0)]
    return fluid(field(768, toes + sole + drops, 5, 0.12), 0.42)


def spill():
    rng = np.random.default_rng(23)
    blobs = [(0, 0, 0.55, 0.5, 0)]
    for i in range(15):
        a = i / 15 * math.tau + rng.uniform(-0.15, 0.15)
        d = rng.uniform(0.35, 0.62)
        blobs.append((math.cos(a) * d, math.sin(a) * d, rng.uniform(0.16, 0.3), rng.uniform(0.06, 0.12), a))
        e = d + rng.uniform(0.14, 0.24)
        blobs.append((math.cos(a) * e, math.sin(a) * e, 0.05, 0.05, 0))
    return fluid(field(1024, blobs, 9), 0.36, 0.85)


def claws():
    """Cztery wyżłobienia po pazurach: ciemne dno i jasna, wyszczerbiona krawędź."""
    n = 1024
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rng = np.random.default_rng(31)
    for i in range(4):
        x0, y0, length = 190 + i * 185, 120 + abs(i - 1.4) * 70, 700 - abs(i - 1.6) * 110
        left, right = [], []
        for j in range(29):
            t = j / 28
            w = 30 * math.sin(math.pi * min(1, t * 1.05 + 0.02)) ** 0.6 + 2
            x, y = x0 + 90 * t * t - 40 * t, y0 + t * length
            left.append((x - w * rng.uniform(0.75, 1.2), y))
            right.append((x + w * rng.uniform(0.75, 1.2), y))
        shape = left + right[::-1]
        d.polygon([(x + (9 if k < len(left) else 13), y + 5) for k, (x, y) in enumerate(shape)], fill=(168, 168, 164, 255))
        d.polygon([(x - 12 if k < len(left) else x, y) for k, (x, y) in enumerate(shape)], fill=(100, 100, 98, 255))
        d.polygon(shape, fill=(17, 17, 17, 255))
    return img.filter(ImageFilter.GaussianBlur(0.8))


SIGNS = {
    "goliat": ("PROJEKT GOLIAT", "oddział medycyny bojowej Kurogane Arms", AMBER),
    "chamber": ("KOMORA ZERO", "szkło pancerne, gwarancja dożywotnia", AMBER),
    "surgery": ("SALA ZABIEGOWA", "znieczulenie w pakiecie premium", GREEN),
    "nursery": ("ZBIORNIKI 1–8", "nie pukać w szybę, odpukują", GREEN),
    "control": ("STEROWNIA", "czerwonego guzika nie ma, jest pomarańczowy", AMBER),
}
SHEETS = {
    "gol_note_feed": ("KARMIENIE", ["6:00   40 kg białka", "12:00  40 kg białka", "18:00  stażysta", "(skreślić 18:00!)", "Nie patrzeć w oczy."]),
    "gol_note_safety": ("DNI BEZ WYPADKU", ["Rekord: 2", "Dziś: 0", "Wczoraj: też 0", "Cel: 1", "Premia: odwołana"]),
    "gol_note_order": ("ZAMÓWIENIE", ["Spodnie, rozmiar 14XL", "Kajdany, mocniejsze", "Szyba, NAPRAWDĘ gruba", "Melisa, 200 litrów", "Nowy kierownik"]),
}
TONE = {  # (kontrast, jasność)
    "gol_skin": (0.62, 1.35),
    "gol_floor": (1.25, 1.0),
    "gol_wall": (1.15, 1.0),
}
_prepare = dc.prepare


def prepare(source, item):
    # Dekale z własnym kanałem alfa omijają kluczowanie zieleni (płyn jest zielony).
    if item["category"] == "decals" and source.mode == "RGBA":
        return dc.clamp_reserved_hsv(source.resize((item["width"], item["height"]), Image.Resampling.LANCZOS))
    if item["id"] in TONE:
        contrast, light = TONE[item["id"]]
        source = ImageEnhance.Contrast(source.convert("RGB")).enhance(contrast)
        source = ImageEnhance.Brightness(source).enhance(light)
    return _prepare(source, item)


dc.prepare = prepare

if __name__ == "__main__":
    path = HERE / "gol-prompts.json"
    spec = json.loads(path.read_text(encoding="utf8"))
    rows = {t["id"]: t for t in spec["textures"] if t["id"] not in ("gol_specimen", "gol_tissue")}

    def add(tid, image, category, w, h, desc, **extra):
        image.save(RAW / f"{tid}.png")
        rows[tid] = {"id": tid, "category": category, "width": w, "height": h, "description": desc, "subject": desc, "prompt": "Proceduralnie: tools/textures/gol.py", **extra}

    for key, (text, sub, accent) in SIGNS.items():
        add(f"gol_sign_{key}", plate(text, sub, accent), "posters", 1024, 256, f"Szyld: {text}.")
    for tid, (title, lines) in SHEETS.items():
        add(tid, sheet(title, lines), "posters", 512, 512, f"Kartka: {title}.")
    add("gol_emblem", emblem(), "decals", 1024, 1024, "Krąg pola prób na posadzkę hali.", floodKey=True)
    add("gol_footprint", footprint(), "decals", 512, 512, "Ślad stopy GOLIATA w płynie odżywczym.")
    add("gol_spill", spill(), "decals", 1024, 1024, "Rozlany płyn odżywczy przy Komorze Zero.")
    add("gol_claws", claws(), "decals", 512, 512, "Cztery wyżłobienia po pazurach.")
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
