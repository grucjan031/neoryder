"""Proceduralne źródła PNG brakujących tekstur klubu PULS (bez generatora obrazów).

python tools/textures/dcProcedural.py   # zapisuje tools/textures/raw/<id>.png
python tools/textures/dc.py             # potem zwykła obróbka zestawu dc
Decale mają tło #00ff00 (klucz zieleni w dc.py), plakat jest nieprzezroczysty.
"""

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAW = Path(__file__).resolve().parent / "raw"
FONTS = Path("C:/Windows/Fonts")
GREEN = (0, 255, 0)
AMBER = (255, 174, 26)
VIOLET = (138, 92, 255)
WARM = (255, 241, 214)
INK = (28, 34, 70)
S = 1024


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def canvas():
    return Image.new("RGB", (S, S), GREEN)


def paste_rotated(base, layer, angle, center):
    """Wkleja warstwę RGBA obróconą wokół środka; brzegi bez zieleni."""
    rot = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    x = int(center[0] - rot.width / 2)
    y = int(center[1] - rot.height / 2)
    base.paste(rot, (x, y), rot)


def paper(w, h, tone=(236, 230, 214), seed=0, crumple=0.0):
    rng = random.Random(seed)
    img = Image.new("RGBA", (w, h), tone + (255,))
    px = img.load()
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            n = rng.randint(-7, 7)
            if crumple:
                n += int(crumple * 14 * math.sin(x * 0.031 + math.sin(y * 0.017) * 3) * math.cos(y * 0.027))
            c = tuple(max(0, min(255, t + n)) for t in tone) + (255,)
            for dy in (0, 1):
                for dx in (0, 1):
                    if x + dx < w and y + dy < h:
                        px[x + dx, y + dy] = c
    return img


def hand(draw, xy, text, size, fill=INK, bold=False):
    draw.text(xy, text, font=font("comicbd.ttf" if bold else "comic.ttf", size), fill=fill)


def counter_lines():
    img = canvas()
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rng = random.Random(15)
    # Trzy kreski białego proszku: gęsty rdzeń i rozsypane ziarna.
    for i, y in enumerate((390, 470, 550)):
        x0, x1 = 230 + i * 12, 700 - i * 20
        for _ in range(5200):
            t = rng.random()
            x = x0 + (x1 - x0) * t
            spread = 9 + 7 * math.sin(t * math.pi)
            yy = y + rng.gauss(0, spread * 0.45)
            r = rng.choice((1, 1, 2, 2, 3))
            g = rng.randint(222, 255)
            d.ellipse((x - r, yy - r, x + r, yy + r), fill=(g, g, g, 255))
        for _ in range(260):
            x = rng.uniform(x0 - 30, x1 + 30)
            yy = y + rng.gauss(0, 26)
            d.ellipse((x - 1, yy - 1, x + 1, yy + 1), fill=(235, 235, 235, 255))
    # Czarna karta z bursztynowym logo (fikcyjne, bez marki).
    card = Image.new("RGBA", (380, 240), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((0, 0, 379, 239), 22, fill=(16, 17, 22, 255), outline=(70, 74, 88, 255), width=3)
    cd.rectangle((36, 70, 96, 112), fill=(150, 126, 70, 255))
    cd.polygon([(300, 40), (340, 80), (300, 120), (260, 80)], outline=AMBER + (255,), width=6)
    cd.text((36, 170), "KUROGANE · 0451", font=font("bahnschrift.ttf", 26), fill=(190, 194, 206, 255))
    for x in range(36, 344, 4):
        cd.line((x, 216, x + 2, 216), fill=(60, 64, 76, 255))
    # Krawędź karty zgarnia proszek w linię.
    for _ in range(900):
        x = rng.uniform(640, 760)
        yy = rng.uniform(600, 680)
        d.point((x, yy), fill=(240, 240, 240, 255))
    img.paste(layer, (0, 0), layer)
    paste_rotated(img, card, -24, (690, 690))
    return img


def vip_list():
    img = canvas()
    board = Image.new("RGBA", (560, 760), (0, 0, 0, 0))
    bd = ImageDraw.Draw(board)
    bd.rounded_rectangle((0, 0, 559, 759), 26, fill=(30, 32, 40, 255))
    sheet = paper(500, 680, seed=2)
    sd = ImageDraw.Draw(sheet)
    sd.text((40, 30), "LISTA VIP", font=font("bahnschrift.ttf", 58), fill=(24, 26, 32))
    sd.text((40, 98), "PULS · PIĄTEK · STREFA 0", font=font("bahnschrift.ttf", 24), fill=(90, 92, 100))
    names = ["M. Szron +2", "płk. K. Vane", "Tymon L.", "Bajt", "dr I. Wolan", "Nadia K. +1", "Mira"]
    for i, name in enumerate(names):
        y = 160 + i * 66
        sd.line((40, y + 52, 460, y + 52), fill=(170, 176, 196), width=2)
        hand(sd, (52, y), name, 40)
        if name.startswith("płk"):
            sd.ellipse((36, y - 6, 330, y + 62), outline=(40, 60, 170), width=4)
        if name == "Bajt":
            sd.line((44, y + 28, 170, y + 22), fill=INK, width=5)
            hand(sd, (190, y + 4), "wpuścić tylnymi drzwiami", 26, fill=(40, 60, 170))
    board.paste(sheet, (30, 50), sheet)
    bd.rounded_rectangle((180, 8, 380, 78), 14, fill=(160, 166, 182, 255), outline=(90, 94, 108, 255), width=4)
    bd.rectangle((240, 34, 320, 52), fill=(60, 64, 76, 255))
    paste_rotated(img, board, 7, (S / 2, S / 2))
    return img


def napkin():
    img = canvas()
    sheet = paper(620, 620, tone=(242, 240, 232), seed=3, crumple=1.0)
    sd = ImageDraw.Draw(sheet)
    # Plama po szklance: brązowy pierścień.
    for r, c in ((150, (196, 160, 118)), (144, (214, 188, 152)), (156, (222, 200, 170))):
        sd.ellipse((330 - r, 360 - r, 330 + r, 360 + r), outline=c, width=6)
    hand(sd, (60, 120), "szafka 19", 70)
    hand(sd, (60, 210), "— nie otwieraj", 52)
    sd.line((70, 300, 420, 290), fill=INK, width=4)
    # Wytłoczony brzeg serwetki.
    for i in range(0, 620, 20):
        for edge in ((i, 8), (i, 610), (8, i), (610, i)):
            sd.ellipse((edge[0] - 3, edge[1] - 3, edge[0] + 3, edge[1] + 3), fill=(220, 216, 204))
    paste_rotated(img, sheet, -11, (S / 2, S / 2))
    return img


def wristband():
    img = canvas()
    band = Image.new("RGBA", (860, 150), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    bd.rectangle((0, 0, 859, 149), fill=(52, 34, 104, 255))
    bd.rectangle((0, 10, 859, 18), fill=VIOLET + (255,))
    bd.rectangle((0, 132, 859, 140), fill=VIOLET + (255,))
    bd.text((40, 38), "PULS — STREFA 0", font=font("bahnschrift.ttf", 64), fill=WARM)
    rng = random.Random(7)
    x = 600
    while x < 820:
        w = rng.choice((3, 5, 8))
        bd.rectangle((x, 34, x + w, 116), fill=(240, 236, 226, 255))
        x += w + rng.choice((3, 5, 7))
    # Zerwany koniec: poszarpana krawędź.
    for y in range(0, 150, 6):
        cut = 820 + rng.randint(-24, 30)
        bd.rectangle((cut, y, 859, y + 6), fill=(0, 0, 0, 0))
    paste_rotated(img, band, 28, (S / 2, S / 2))
    return img


def spill():
    img = canvas()
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rng = random.Random(11)
    blobs = [(512 + rng.gauss(0, 80), 512 + rng.gauss(0, 60), rng.uniform(50, 120)) for _ in range(12)]
    for x, y, r in blobs:
        d.ellipse((x - r, y - r * 0.8, x + r, y + r * 0.8), fill=(196, 118, 18, 210))
    layer = layer.filter(ImageFilter.GaussianBlur(10))
    al = layer.split()[3].point(lambda a: 230 if a > 110 else 0)
    layer.putalpha(al)
    hl = ImageDraw.Draw(layer)
    for x, y, r in blobs[:6]:
        hl.ellipse((x - r * 0.3, y - r * 0.5, x + r * 0.1, y - r * 0.3), fill=(255, 214, 140, 230))
    img.paste(layer, (0, 0), layer)
    d = ImageDraw.Draw(img)
    # Odłamek szkła i plaster cytryny.
    d.polygon([(700, 300), (790, 280), (760, 400)], fill=(200, 214, 230), outline=(240, 246, 255))
    d.line((712, 304, 768, 380), fill=(255, 255, 255), width=3)
    d.ellipse((300, 600, 440, 740), fill=(230, 206, 60), outline=(250, 236, 140), width=8)
    for k in range(8):
        a = k * math.pi / 4
        d.line((370, 670, 370 + 58 * math.cos(a), 670 + 58 * math.sin(a)), fill=(250, 236, 140), width=4)
    return img


def confetti():
    img = canvas()
    d = ImageDraw.Draw(img)
    rng = random.Random(19)
    cols = [AMBER, VIOLET, (109, 255, 74), (61, 123, 255), WARM, (200, 170, 90)]
    for _ in range(260):
        x, y = rng.gauss(512, 190), rng.gauss(512, 190)
        if not (60 < x < 964 and 60 < y < 964):
            continue
        w, h = rng.uniform(10, 26), rng.uniform(6, 14)
        a = rng.uniform(0, math.pi)
        c = rng.choice(cols)
        if c == (109, 255, 74):
            c = (90, 200, 60)  # z dala od klucza #00ff00
        pts = [
            (x + math.cos(a) * w - math.sin(a) * h, y + math.sin(a) * w + math.cos(a) * h),
            (x - math.cos(a) * w - math.sin(a) * h, y - math.sin(a) * w + math.cos(a) * h),
            (x - math.cos(a) * w + math.sin(a) * h, y - math.sin(a) * w - math.cos(a) * h),
            (x + math.cos(a) * w + math.sin(a) * h, y + math.sin(a) * w - math.cos(a) * h),
        ]
        d.polygon(pts, fill=tuple(min(255, int(v * rng.uniform(0.75, 1))) for v in c))
    for _ in range(5):  # złamane świetliki
        x, y, a = rng.uniform(250, 770), rng.uniform(250, 770), rng.uniform(0, math.pi)
        c = rng.choice([AMBER, VIOLET, (61, 123, 255)])
        L = rng.uniform(50, 90)
        d.line((x, y, x + L * math.cos(a), y + L * math.sin(a)), fill=c, width=16)
        d.line((x, y, x + L * math.cos(a), y + L * math.sin(a)), fill=tuple(min(255, v + 60) for v in c), width=6)
    return img


def poster_rules():
    W = 1254
    img = Image.new("RGB", (W, W), (14, 18, 34))
    d = ImageDraw.Draw(img)
    for y in range(W):
        t = y / W
        d.line((0, y, W, y), fill=(int(14 + 10 * t), int(18 + 6 * t), int(34 + 22 * t)))
    d.rectangle((40, 40, W - 40, W - 40), outline=AMBER, width=6)
    d.rectangle((58, 58, W - 58, W - 58), outline=(70, 60, 120), width=2)
    title = font("bahnschrift.ttf", 104)
    d.text((W / 2, 170), "ZASADY KLUBU PULS", font=title, fill=WARM, anchor="mm")
    d.line((140, 250, W - 140, 250), fill=VIOLET, width=5)
    rules = ["1. Bez broni na parkiecie", "2. Implanty bojowe zgłoś w szatni", "3. Ochrona Kurogane ma zawsze rację"]
    body = font("bahnschrift.ttf", 54)
    for i, r in enumerate(rules):
        y = 400 + i * 190
        d.rounded_rectangle((120, y - 70, W - 120, y + 70), 18, fill=(24, 28, 52), outline=(60, 54, 110), width=3)
        d.text((160, y), r, font=body, fill=AMBER if i == 2 else WARM, anchor="lm")
    d.text((W / 2, W - 130), "NARUSZENIE ZASAD = WYPROSZENIE · PULS · SEKTOR NOCNY", font=font("bahnschrift.ttf", 34), fill=(150, 140, 190), anchor="mm")
    # Zużycie: zarysowania i zagięcia.
    rng = random.Random(5)
    for _ in range(40):
        x, y = rng.uniform(0, W), rng.uniform(0, W)
        d.line((x, y, x + rng.uniform(-60, 60), y + rng.uniform(-8, 8)), fill=(60, 66, 90), width=1)
    d.line((0, W * 0.52, W, W * 0.5), fill=(30, 36, 60), width=3)
    return img


MAKERS = {
    "dc_ee_counter_lines": counter_lines,
    "dc_ee_vip_list": vip_list,
    "dc_ee_napkin": napkin,
    "dc_ee_wristband": wristband,
    "dc_floor_spill": spill,
    "dc_floor_confetti": confetti,
    "dc_poster_rules": poster_rules,
}

if __name__ == "__main__":
    RAW.mkdir(exist_ok=True)
    for tex_id, make in MAKERS.items():
        make().save(RAW / f"{tex_id}.png")
        print(tex_id)
