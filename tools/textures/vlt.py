"""Tekstury krypty danych (run17, zestaw vlt): napisy proceduralne i obróbka.

python tools/textures/vlt.py [--partial]
"""

import json
import sys

from PIL import Image, ImageDraw, ImageEnhance

import mtr  # noqa: F401  (korekta barw plakatów w dc.prepare)
import dc
from mtrProcedural import HERE, RAW, fit, font

INK = (20, 22, 30)
BRASS = (222, 170, 72)
PAPER = (226, 218, 196)
GREEN = (150, 214, 130)


def plate(text, sub=None, w=2048, h=512):
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img)
    d.rectangle((24, 24, w - 25, h - 25), outline=BRASS, width=10)
    d.text((w / 2, h * (0.4 if sub else 0.5)), text, font=fit(d, text, w * 0.86, int(h * 0.5)), fill=BRASS, anchor="mm")
    if sub:
        d.text((w / 2, h * 0.76), sub, font=fit(d, sub, w * 0.84, int(h * 0.17), False), fill=PAPER, anchor="mm")
    return img


def sheet(title, lines, bg=PAPER, fg=INK, stamp=None):
    img = Image.new("RGB", (1024, 1024), bg)
    d = ImageDraw.Draw(img)
    d.text((512, 120), title, font=fit(d, title, 900, 120), fill=fg, anchor="mm")
    d.line((70, 205, 954, 205), fill=fg, width=8)
    for i, t in enumerate(lines):
        y = 300 + i * 108
        if t.startswith("#"):
            d.rectangle((80, y - 34, 80 + len(t) * 26, y + 34), fill=fg)
            continue
        d.text((80, y), t, font=fit(d, t, 870, 66, False), fill=fg, anchor="lm")
    if stamp:
        s = Image.new("RGBA", (760, 170), (0, 0, 0, 0))
        e = ImageDraw.Draw(s)
        e.rectangle((6, 6, 753, 163), outline=(70, 70, 170, 255), width=12)
        e.text((380, 85), stamp, font=fit(e, stamp, 690, 110), fill=(70, 70, 170, 255), anchor="mm")
        s = s.rotate(9, expand=True, resample=Image.BICUBIC)
        img.paste(s, (200, 780), s)
    return img


ITEMS = {
    "vlt_sign_archive": (1024, 256, "Szyld archiwum.", lambda: plate("ARCHIWUM GŁÓWNE", "cisza obowiązuje także po śmierci")),
    "vlt_sign_crypt": (1024, 256, "Szyld krypty.", lambda: plate("KRYPTA DANYCH", "poziom −6 · dostęp: nikt")),
    "vlt_sign_exit": (1024, 256, "Szyld wyjścia.", lambda: plate("WYJŚCIE", "rewizja osobista i pamięci")),
    "vlt_sign_cold": (1024, 256, "Szyld zimnej serwerowni.", lambda: plate("ZIMNA SERWEROWNIA", "4 °C · zamykać drzwi")),
    "vlt_sign_zero": (1024, 256, "Szyld Depozytu 0.", lambda: plate("DEPOZYT 0", "to pomieszczenie nie istnieje")),
    "vlt_sign_office": (1024, 256, "Szyld gabinetu.", lambda: plate("GŁÓWNA ARCHIWISTKA", "pukać w alfabecie Morse'a")),
    "vlt_sign_scan": (1024, 256, "Szyld sali skanów.", lambda: plate("SALA SKANÓW", "oryginały spalić po użyciu")),
    "vlt_sign_lobby": (1024, 256, "Szyld śluzy.", lambda: plate("KUROGANE ARMS", "pamiętamy za ciebie")),
    "vlt_rules": (512, 512, "Regulamin archiwum.", lambda: sheet("REGULAMIN", ["1. Nie czytać.", "2. Nie pamiętać.", "3. Nie pytać o punkt 4.", "#############", "5. Zwracać długopisy."])),
    "vlt_ee_19": (512, 512, "Easter egg: skrytka 19.", lambda: sheet("SKRYTKA 19", ["Depozytariusz: Pikuś", "Zawartość: Pikuś", "Karmić o 19:00.", "Nie otwierać.", "(sam otwiera)"])),
    "vlt_ee_witness": (512, 512, "Easter egg: ekran gabinetu.", lambda: sheet("USUNĄĆ ŚWIADKÓW?", ["> zaznaczono: 1 (Ty)", "> [T]ak   [N]ie", "> domyślnie: T", "> brak klawisza N", "_"], (8, 16, 12), GREEN)),
    "vlt_ee_disk": (512, 512, "Easter egg: stan dysku.", lambda: sheet("STAN PAMIĘCI", ["Broń orbitalna ... 2%", "Szantaże ......... 9%", "Zdjęcia kotów ... 88%", "Wolne ............ 1%", "Hasło: 0451"], (8, 14, 34), (190, 205, 250))),
    "vlt_ee_run0": (512, 512, "Easter egg: opis kasety.", lambda: sheet("KASETA RUN 0", ["Nie odtwarzać.", "Poprzedni widz nadal", "ogląda.", "#################"], stamp="ŚCIŚLE TAJNE")),
    "vlt_ee_file": (512, 512, "Easter egg: akta Vane'a.", lambda: sheet("AKTA: PŁK. K. VANE", ["Cel: ############", "Słabość: zapiekanki", "#################", "Bajt: „czytałem, nudne”"], stamp="TAJNE")),
}

def mosaic_round():
    """Koło wycięte z mozaiki, na kluczu zieleni dla dekala."""
    src = Image.open(RAW / "vlt_mosaic.png").convert("RGB").resize((2048, 2048), Image.LANCZOS)
    mask = Image.new("L", src.size, 0)
    ImageDraw.Draw(mask).ellipse((ROUND, ROUND, 2047 - ROUND, 2047 - ROUND), fill=255)
    out = Image.new("RGB", src.size, (0, 255, 0))
    out.paste(src, mask=mask)
    return out


ROUND = 40
PUNCH = {"vlt_floor_stone": 1.5, "vlt_wall_stone": 2.0, "vlt_steel_vault": 1.4}
_prepare = dc.prepare


def prepare(source, item):
    """Mocniejszy rysunek fug i nitów: w świetle hemisferycznym drobny kontrast znika."""
    if item["id"] in PUNCH:
        source = ImageEnhance.Contrast(source.convert("RGB")).enhance(PUNCH[item["id"]])
        source = ImageEnhance.Brightness(source).enhance(1.35)
    return _prepare(source, item)


dc.prepare = prepare

if __name__ == "__main__":
    path = HERE / "vlt-prompts.json"
    spec = json.loads(path.read_text(encoding="utf8"))
    rows = {t["id"]: t for t in spec["textures"]}
    mosaic_round().save(RAW / "vlt_mosaic_round.png")
    rows["vlt_mosaic_round"] = {"id": "vlt_mosaic_round", "category": "decals", "width": 1024, "height": 1024,
                                "floodKey": True, "description": "Okrągła mozaika krypty: oko archiwum.",
                                "subject": "vlt_mosaic", "prompt": "Koło z vlt_mosaic: tools/textures/vlt.py"}
    for tid, (w, h, desc, make) in ITEMS.items():
        make().save(RAW / f"{tid}.png")
        rows[tid] = {"id": tid, "category": "posters", "width": w, "height": h, "description": desc,
                     "subject": desc, "prompt": "Proceduralnie: tools/textures/vlt.py"}
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
