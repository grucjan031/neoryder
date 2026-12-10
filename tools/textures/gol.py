"""Tekstury laboratorium GOLIAT (boss3, zestaw gol): szyldy, godło posadzki i obróbka obrazów.

python tools/textures/gol.py [--partial]
Obrazy: cztery z Codexa, reszta z ComfyUI (`comfyGol.py`).
"""

import json
import math
import sys

from PIL import Image, ImageDraw, ImageEnhance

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
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
