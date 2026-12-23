"""Szyldy pomieszczeń, emblemat posadzki i murale Panoptykonu (run14).

python tools/textures/run14rooms.py [katalog z obrazami murali]
"""
import sys
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "public/assets/textures/decals"
CREAM, INK = "#f2ead6", "#16202c"
TIERS = ("#5d8871", "#c08d3e", "#7a6cab")
ROOMS = (
    ("00", "DEPOZYT OSOBISTY", "zwrot rzeczy po odbyciu kary i spłacie długu"),
    ("01", "ŁAŹNIA PRZYJĘĆ", "woda: 90 sekund / osoba"),
    ("02", "SANITARIAT", "awaria zgłoszona 14 miesięcy temu"),
    ("03", "PRALNIA", "norma dzienna: 240 kompletów"),
    ("10", "CZYTELNIA FIRMOWA", "zbiory: regulamin, tomy I–XII"),
    ("11", "SIŁOWNIA", "za dobre wyniki sprzedaży"),
    ("12", "IZBA CHORYCH", "zwolnienia rozpatruje dział kadr"),
    ("13", "SANITARIAT", "nie dotykać instalacji"),
    ("20", "WARSZTAT PRACY", "każda sztuka skraca wyrok o 4 sekundy"),
    ("21", "KAPLICA LOJALNOŚCI", "nabożeństwo: codziennie, obowiązkowe"),
    ("22", "SALA RESOCJALIZACJI", "proszę nie zdejmować gogli"),
    ("23", "SKŁAD STRAŻY", "wstęp tylko dla personelu"),
)


def font(size, bold=True):
    for name in (("bahnschrift.ttf", "DejaVuSans-Bold.ttf") if bold
                 else ("consola.ttf", "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise OSError("Brak czcionki.")


def fit(d, text, size, width, bold=True):
    while d.textlength(text, font=font(size, bold)) > width:
        size -= 2
    return font(size, bold)


def boards():
    for number, title, note in ROOMS:
        tint = TIERS[int(number[0])]
        im = Image.new("RGB", (1024, 224), tint)
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, 176, 224), fill=INK)
        d.text((88, 112), number, font=font(112), fill=CREAM, anchor="mm")
        d.text((206, 78), title, font=fit(d, title, 86, 780), fill=INK, anchor="lm")
        d.text((208, 166), note, font=fit(d, note, 36, 780, False), fill=INK, anchor="lm")
        d.rectangle((3, 3, 1020, 220), outline=INK, width=6)
        im.save(OUT / f"pr_room_{number}.webp", quality=92, method=6)


def emblem():
    """Oko z podziałką strażniczą; oś widzenia patrzy ku wejściu."""
    n, c = 2048, 1024
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    amber, pale = (226, 160, 58, 235), (214, 208, 190, 225)
    ring = lambda r, w, color: d.ellipse((c-r, c-r, c+r, c+r), outline=color, width=w)
    ring(1000, 46, pale)
    ring(890, 14, amber)
    for i in range(72):
        a = i * pi / 36
        r0 = 780 if i % 6 == 0 else 835
        d.line([(c+cos(a)*r0, c+sin(a)*r0), (c+cos(a)*880, c+sin(a)*880)],
               fill=pale if i % 6 else amber, width=20 if i % 6 == 0 else 9)
    # Powieki jako dwa łuki, tęczówka z segmentami przysłony.
    pts = [(c-720+i*1440/80, c-sin(i*pi/80)*430) for i in range(81)]
    low = [(c+720-i*1440/80, c+sin(i*pi/80)*430) for i in range(81)]
    d.line(pts+low+pts[:2], fill=pale, width=52, joint="curve")
    d.ellipse((c-345, c-345, c+345, c+345), fill=amber)
    for i in range(12):
        a = i * pi / 6
        d.line([(c+cos(a)*175, c+sin(a)*175), (c+cos(a+.42)*345, c+sin(a+.42)*345)],
               fill=(40, 48, 58, 255), width=16)
    d.ellipse((c-172, c-172, c+172, c+172), fill=(40, 48, 58, 255))
    d.ellipse((c-90, c-120, c-20, c-50), fill=pale)
    im.resize((1024, 1024), Image.LANCZOS).save(OUT / "pr_floor_eye.webp", quality=90, method=6)


def murals(folder):
    for name in ("time", "eye", "chalk"):
        source = Path(folder) / f"pr_mural_{name}.png"
        if source.exists():
            Image.open(source).convert("RGB").resize((1024, 683), Image.LANCZOS).save(
                OUT / f"pr_mural_{name}.webp", quality=88, method=6)


if __name__ == "__main__":
    boards()
    emblem()
    if len(sys.argv) > 1:
        murals(sys.argv[1])
