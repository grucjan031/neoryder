"""Tekstury koszar (run18, zestaw brk): napisy proceduralne i obróbka.

python tools/textures/brk.py [--partial]
"""

import json
import sys

from PIL import Image, ImageDraw, ImageEnhance

import mtr  # noqa: F401  (korekta barw plakatów w dc.prepare)
import dc
from mtrProcedural import HERE, RAW, fit

OLIVE = (52, 61, 44)
SAND = (214, 200, 158)
AMBER = (232, 168, 46)
INK = (28, 30, 28)
PAPER = (222, 216, 196)


def plate(text, sub=None, w=2048, h=512):
    img = Image.new("RGB", (w, h), OLIVE)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 90, h), fill=AMBER)
    d.text((w / 2 + 45, h * (0.4 if sub else 0.5)), text, font=fit(d, text, w * 0.84, int(h * 0.52)), fill=SAND, anchor="mm")
    if sub:
        d.text((w / 2 + 45, h * 0.79), sub, font=fit(d, sub, w * 0.82, int(h * 0.18), False), fill=AMBER, anchor="mm")
    return img


def sheet(title, lines):
    img = Image.new("RGB", (1024, 1024), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1024, 210), fill=OLIVE)
    d.text((512, 108), title, font=fit(d, title, 920, 130), fill=SAND, anchor="mm")
    for i, t in enumerate(lines):
        d.text((70, 300 + i * 118), t, font=fit(d, t, 890, 72, False), fill=INK, anchor="lm")
    return img


def emblem_round():
    """Koło wycięte z godła, na kluczu zieleni dla dekala."""
    src = Image.open(RAW / "brk_emblem.png").convert("RGB").resize((2048, 2048), Image.LANCZOS)
    mask = Image.new("L", src.size, 0)
    ImageDraw.Draw(mask).ellipse((EDGE, EDGE, 2047 - EDGE, 2047 - EDGE), fill=255)
    out = Image.new("RGB", src.size, (0, 255, 0))
    out.paste(src, mask=mask)
    return out


EDGE = 40
SIGNS = {
    "garrison": ("GARNIZON 7", "Kurogane Arms · wstęp za okazaniem lojalności"),
    "guard": ("WARTOWNIA", "stój, bo tak"),
    "hall": ("HALA APELOWA", "zbiórka 5:00, spóźnieni 4:00"),
    "dorm_a": ("SALA SYPIALNA A", "cisza nocna 22:00"),
    "dorm_b": ("SALA SYPIALNA B", "chrapać w rytmie kompanii"),
    "showers": ("ŁAŹNIA", "ciepła woda: środa"),
    "medical": ("AMBULATORIUM", "ból to raport"),
    "laundry": ("PRALNIA", "skarpety wracają parami"),
    "mess": ("STOŁÓWKA", "jeść w szyku"),
    "kitchen": ("KUCHNIA", "nie pytać o skład"),
    "servery": ("WYDAWANIE POSIŁKÓW", "dokładka po awansie"),
    "gym": ("SIŁOWNIA", "pot oszczędza amunicję"),
    "range": ("STRZELNICA", "broń w dół toru"),
    "armory": ("ZBROJOWNIA", "pobranie za podpisem"),
    "briefing": ("SALA ODPRAW", "pytania po misji"),
    "office": ("DOWÓDCA", "nie pukać, meldować"),
    "exit": ("WYJŚCIE", "przepustka obowiązkowa"),
}
SHEETS = {
    "brk_menu": ("JADŁOSPIS", ["Pon.  grochówka", "Wt.   grochówka bis", "Śr.   krupnik (z grochu)", "Czw.  niespodzianka: groch", "Pt.   ryba, tak mówią", "Dokładka: rozkaz pisemny"]),
    "brk_roster": ("SŁUŻBA", ["Brama ........ Kowal", "Dach ......... Kowal", "Kuchnia ...... Kowal", "Latryna ...... Kowal", "Przepustka ... reszta", "Kowal: proszę o rozmowę"]),
    "brk_rules": ("REGULAMIN", ["1. Rozkaz jest jasny.", "2. Niejasny też.", "3. Łóżko pod linijkę.", "4. Linijkę oddać.", "5. Śmiech po służbie.", "6. Służba trwa."]),
    "brk_range_note": ("STRZELNICA", ["Strzelać do tarcz.", "Instruktor to nie tarcza.", "Łuski liczymy.", "Brakuje 4.", "Wiemy, kto."]),
    "brk_gym_note": ("REKORDY", ["Wyciskanie ... 180 kg", "Martwy ciąg .. 240 kg", "Narzekanie ... 6 h", "Worek nr 2 nie oddaje.", "Worek nr 3 owszem."]),
    "brk_med_note": ("PRZYCHODZISZ Z:", ["kulą ......... poczekaj", "katarem ...... na wartę", "strachem ..... pigułka B", "pytaniem ..... pigułka A", "kotem ........ wejdź!"]),
    "brk_laundry_note": ("ZGUBIONO", ["1 skarpeta, lewa", "1 skarpeta, lewa", "1 skarpeta, lewa", "1 granat (pilne)", "Nie prać granatu."]),
    "brk_office_note": ("DO PODPISU", ["Urlop: Kowal ..... NIE", "Awans: Kowal ..... NIE", "Warta: Kowal ..... TAK", "Nowa kawa ........ TAK", "Hasło pod klawiaturą"]),
}

PUNCH = {"brk_floor_epoxy": 1.4, "brk_wall_block": 1.7, "brk_tile": 1.2}
_prepare = dc.prepare


def prepare(source, item):
    """Mocniejszy rysunek fug: w świetle hemisferycznym drobny kontrast znika."""
    if item["id"] in PUNCH:
        source = ImageEnhance.Contrast(source.convert("RGB")).enhance(PUNCH[item["id"]])
    return _prepare(source, item)


dc.prepare = prepare

if __name__ == "__main__":
    path = HERE / "brk-prompts.json"
    spec = json.loads(path.read_text(encoding="utf8"))
    rows = {t["id"]: t for t in spec["textures"]}
    note = "Proceduralnie: tools/textures/brk.py"

    def add(tid, image, category, w, h, desc, **extra):
        image.save(RAW / f"{tid}.png")
        rows[tid] = {"id": tid, "category": category, "width": w, "height": h, "description": desc, "subject": desc, "prompt": note, **extra}

    add("brk_emblem_round", emblem_round(), "decals", 1024, 1024, "Okrągłe godło garnizonu na posadzkę.", floodKey=True)
    for key, (text, sub) in SIGNS.items():
        add(f"brk_sign_{key}", plate(text, sub), "posters", 1024, 256, f"Szyld: {text}.")
    for tid, (title, lines) in SHEETS.items():
        add(tid, sheet(title, lines), "posters", 512, 512, f"Kartka: {title}.")
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
