"""Plakaty magazynu Kurogane Arms (run1): python tools/textures/whPosters.py"""

import json
import sys

from PIL import Image, ImageDraw

import dc
from mtrProcedural import HERE, RAW, fit

INK, PAPER, AMBER, OLIVE = (30, 32, 36), (216, 210, 196), (222, 148, 34), (84, 96, 62)
W, H = 1024, 1536


def base(bg, band):
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img)
    d.rectangle((36, 36, W - 36, H - 36), outline=band, width=14)
    d.rectangle((36, H - 150, W - 36, H - 36), fill=band)
    text = "KUROGANE ARMS · MAGAZYN K-09"
    d.text((W / 2, H - 92), text, font=fit(d, text, 820, 60), fill=bg, anchor="mm")
    return img, d


def lines(d, rows):
    for text, y, size, fill, bold in rows:
        d.text((W / 2, y), text, font=fit(d, text, 860, size, bold), fill=fill, anchor="mm")


def helmet():
    img, d = base(PAPER, INK)
    d.pieslice((232, 330, 792, 890), 180, 360, fill=AMBER)
    d.rectangle((172, 604, 852, 660), fill=AMBER)
    d.rectangle((476, 300, 548, 606), fill=(184, 116, 22))
    lines(d, [("KASK CHRONI", 170, 150, INK, True), ("GŁOWĘ", 770, 170, INK, True), ("kamizelka chroni firmę,", 960, 80, INK, False), ("regulamin chroni prezesa", 1060, 80, INK, False), ("ZAŁÓŻ WSZYSTKO", 1240, 120, INK, True)])
    return img


def days():
    img, d = base(INK, AMBER)
    lines(d, [("DNI BEZ", 170, 130, PAPER, True), ("ZGUBIONEJ RAKIETY", 310, 120, PAPER, True), ("rekord: 4", 1090, 90, PAPER, False), ("znalazca proszony o niedotykanie", 1220, 64, AMBER, False)])
    d.rectangle((312, 430, 712, 980), fill=PAPER)
    d.text((W / 2, 705), "3", font=fit(d, "3", 380, 520), fill=INK, anchor="mm")
    d.rectangle((312, 700, 712, 710), fill=PAPER)
    return img


def robot():
    img, d = base(OLIVE, INK)
    for a, b, w in (((512, 930), (512, 700), 120), ((512, 700), (330, 520), 84), ((330, 520), (640, 400), 70)):
        d.line((*a, *b), fill=AMBER, width=w)
    for x, y, r in ((512, 700, 78), (330, 520, 66), (640, 400, 54)):
        d.ellipse((x - r, y - r, x + r, y + r), fill=INK)
    d.rectangle((380, 900, 644, 980), fill=INK)
    d.rectangle((600, 450, 780, 560), fill=PAPER)
    lines(d, [("PRACOWNIK MIESIĄCA", 170, 110, PAPER, True), ("PALETYZATOR PP-4", 1090, 110, AMBER, True), ("nie śpi, nie strajkuje,", 1210, 76, PAPER, False), ("raz pomylił kolegę z paletą", 1300, 70, PAPER, False)])
    return img


def hands():
    img, d = base(AMBER, INK)
    d.polygon([(512, 330), (850, 900), (174, 900)], fill=INK)
    d.polygon([(512, 430), (764, 852), (260, 852)], fill=AMBER)
    d.text((512, 700), "!", font=fit(d, "!", 200, 330), fill=INK, anchor="mm")
    lines(d, [("NIE DOTYKAĆ", 190, 160, INK, True), ("to nie jest makieta", 1000, 100, INK, True), ("poprzednia też nie była", 1130, 80, INK, False), ("(patrz: hala B, dawniej)", 1240, 70, INK, False)])
    return img


POSTERS = {"wh_poster_helmet": (helmet, "Plakat BHP z kaskiem."), "wh_poster_days": (days, "Licznik dni bez zgubionej rakiety."), "wh_poster_robot": (robot, "Pracownik miesiąca: paletyzator."), "wh_poster_hands": (hands, "Ostrzeżenie: to nie jest makieta.")}

if __name__ == "__main__":
    rows = []
    for tid, (make, desc) in POSTERS.items():
        make().save(RAW / f"{tid}.png")
        rows.append({"id": tid, "category": "posters", "width": 512, "height": 768, "description": desc, "subject": desc, "prompt": "Proceduralnie: tools/textures/whPosters.py"})
    path = HERE / "wh-prompts.json"
    path.write_text(json.dumps({"set": "wh", "textures": rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
    dc.build("--partial" in sys.argv, path)
