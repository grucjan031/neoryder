"""Tekstury biosfery (run19, zestaw bio): tablice proceduralne i obróbka.

python tools/textures/bio.py [--partial]
"""

import json
import sys

from PIL import Image, ImageDraw, ImageEnhance

import mtr  # noqa: F401  (korekta barw plakatów w dc.prepare)
import dc
from mtrProcedural import HERE, RAW, fit

GREEN = (38, 70, 50)
LIME = (156, 196, 92)
INK = (30, 40, 34)
PAPER = (226, 228, 212)


def plate(text, sub):
    w, h = 2048, 512
    img = Image.new("RGB", (w, h), GREEN)
    d = ImageDraw.Draw(img)
    d.rectangle((0, h - 34, w, h), fill=LIME)
    d.text((w / 2, h * 0.38), text, font=fit(d, text, w * 0.88, int(h * 0.5)), fill=PAPER, anchor="mm")
    d.text((w / 2, h * 0.76), sub, font=fit(d, sub, w * 0.84, int(h * 0.17), False), fill=LIME, anchor="mm")
    return img


def board(title, lines):
    img = Image.new("RGB", (1024, 1024), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1024, 220), fill=GREEN)
    d.rectangle((0, 220, 1024, 236), fill=LIME)
    d.text((512, 112), title, font=fit(d, title, 920, 130), fill=PAPER, anchor="mm")
    for i, t in enumerate(lines):
        d.text((70, 330 + i * 126), t, font=fit(d, t, 890, 74, False), fill=INK, anchor="lm")
    return img


SIGNS = {
    "eden": ("BIOSFERA EDEN-7", "ostatni las w promieniu 400 km"),
    "exit": ("WYJŚCIE", "strzepnij pająki przed śluzą"),
}
BOARDS = {
    "bio_board_rules": ("REGULAMIN", ["1. Nie karmić roślin.", "2. Zwłaszcza palcami.", "3. Wąż ma pierwszeństwo.", "4. Tlen w cenie biletu.", "5. Wydech płatny osobno."]),
    "bio_board_snake": ("WĄŻ ZIELONY", ["Długość: 2 m", "Jad: w abonamencie", "Lubi: spokój, kostki", "Imię: Grzegorz", "Nie wołać po imieniu."]),
    "bio_board_spider": ("PAJĄK OGRODOWY", ["Nogi: 8 (sprawdzono)", "Oczy: widzi cię", "Zjada: drony kurierskie", "Nie tupać.", "On też nie tupie."]),
    "bio_board_tree": ("DRZEWO ZERO", ["Wiek: 112 lat", "Wysokość: 21 m", "Właściciel: Kurogane", "Cień: 4 kredyty/min", "Przytulanie: gratis"]),
    "bio_board_butterfly": ("MOTYLE", ["Świecą same z siebie.", "Bateria: nektar", "Aktualizacja: wiosną", "Wiosna: odwołana", "Nie łapać, to personel."]),
    "bio_board_map": ("ŚCIEŻKI", ["Krąg mały: jezioro", "Krąg duży: dżungla", "Kładka: widok na wodospad", "Północ: wyjście", "Zgubiłeś się? To gratis."]),
}

PUNCH = {"bio_path": 1.35, "bio_moss": 1.5}
_prepare = dc.prepare


def prepare(source, item):
    """Mocniejszy rysunek fug: w świetle hemisferycznym drobny kontrast znika."""
    if item["id"] in PUNCH:
        source = ImageEnhance.Contrast(source.convert("RGB")).enhance(PUNCH[item["id"]])
    return _prepare(source, item)


dc.prepare = prepare

if __name__ == "__main__":
    path = HERE / "bio-prompts.json"
    spec = json.loads(path.read_text(encoding="utf8"))
    rows = {t["id"]: t for t in spec["textures"]}

    def add(tid, image, w, h, desc):
        image.save(RAW / f"{tid}.png")
        rows[tid] = {"id": tid, "category": "posters", "width": w, "height": h, "description": desc, "subject": desc, "prompt": "Proceduralnie: tools/textures/bio.py"}

    for key, (text, sub) in SIGNS.items():
        add(f"bio_sign_{key}", plate(text, sub), 1024, 256, f"Szyld: {text}.")
    for tid, (title, lines) in BOARDS.items():
        add(tid, board(title, lines), 512, 512, f"Tablica: {title}.")
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
