"""Druki, sztandary i mapa Kamiennej Dolnej (PIL, bez generatora obrazów).
python tools/textures/dolna.py [nazwa...]
"""
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "public/assets/textures"
FONTS = ROOT / "public/assets/fonts"
MAP = json.loads(Path(__file__).with_name("dolna-map.json").read_text(encoding="utf-8"))
AMBER, GREEN, VIOLET, BLUE, WHITE = (255, 174, 26), (109, 255, 74), (138, 92, 255), (61, 123, 255), (255, 241, 214)
only = set(sys.argv[1:])


def font(size, face="Rajdhani-SemiBold"):
    f = ImageFont.truetype(str(FONTS / f"{face}.ttf"), size)
    if face.startswith("Caveat"):
        f.set_variation_by_axes([700])
    return f


HAND = "Caveat-Variable"


def noise(w, h, seed, blur):
    n = np.random.default_rng(seed).random((h, w)) * 255
    a = np.asarray(Image.fromarray(n.astype("uint8")).filter(ImageFilter.GaussianBlur(blur)), dtype=float)
    return (a - a.min()) / (a.max() - a.min() + 1e-9)


def worn(img, seed, dark=.35, spots=.0):
    """Zużycie: plamy, ziarno i przetarcia, żeby druk nie był świeży z drukarki."""
    w, h = img.size
    a = np.asarray(img.convert("RGB"), dtype=float)
    m = 1 - dark * noise(w, h, seed, max(w, h) / 24) - .12 * noise(w, h, seed + 1, 1)
    a *= m[..., None]
    if spots:
        s = np.clip((noise(w, h, seed + 2, 9) - (1 - spots)) * 9, 0, 1)
        a = a * (1 - s[..., None] * .6)
    return Image.fromarray(a.clip(0, 255).astype("uint8"))


def save(name, img, folder="posters", quality=88):
    img.save(TEX / folder / f"{name}.webp", quality=quality, method=6)
    print(folder, name, img.size)


def centre(d, x, y, text, f, fill, spacing=0):
    if not spacing:
        d.text((x, y), text, font=f, fill=fill, anchor="mm")
        return
    w = sum(d.textlength(c, font=f) + spacing for c in text) - spacing
    x -= w / 2
    for c in text:
        d.text((x, y), c, font=f, fill=fill, anchor="lm")
        x += d.textlength(c, font=f) + spacing


def bolt(cx, cy, h):
    return [(cx + h * u, cy + h * v) for u, v in ((.1, -.5), (-.24, .06), (-.02, .06), (-.1, .5), (.24, -.08), (.02, -.08))]


# --- sztandary ---
def emblem(d, kind, cx, cy, r, ink):
    line = lambda pts, w=14: d.line(pts, fill=ink, width=w, joint="curve")
    if kind == "niecka":  # brama i trzy fale
        d.arc([cx - r * .7, cy - r * .9, cx + r * .7, cy + r * .5], 180, 360, fill=ink, width=26)
        for s in (-1, 1):
            line([(cx + s * r * .66, cy - r * .2), (cx + s * r * .66, cy + r * .35)], 26)
        for k in range(3):
            y = cy + r * (.45 + k * .2)
            line([(cx - r * .8 + i * r * .1, y + math.sin(i * 1.2) * r * .06) for i in range(17)], 13)
    elif kind == "huty":  # młot i kadź z iskrami
        d.polygon([(cx - r * .6, cy), (cx + r * .6, cy), (cx + r * .38, cy + r * .7), (cx - r * .38, cy + r * .7)], fill=ink)
        line([(cx - r * .55, cy + r * .1), (cx + r * .42, cy - r * .72)], 24)
        d.polygon([(cx + r * .2, cy - r * .92), (cx + r * .62, cy - r * .5), (cx + r * .4, cy - r * .3), (cx - r * .02, cy - r * .72)], fill=ink)
        for x, y, q in ((-.62, -.4, 11), (-.3, -.62, 15), (-.78, -.7, 9)):
            d.ellipse([cx + x * r - q, cy + y * r - q, cx + x * r + q, cy + y * r + q], fill=ink)
    elif kind == "bulwar":  # latarnia nad nabrzeżem
        line([(cx, cy + r * .6), (cx, cy - r * .5)], 24)
        d.polygon([(cx - r * .3, cy - r * .5), (cx + r * .3, cy - r * .5), (cx + r * .18, cy - r * .92), (cx - r * .18, cy - r * .92)], fill=ink)
        for s in (-1, 1):
            for k in range(3):
                a = math.radians(20 - k * 28)
                line([(cx + s * r * .42 * math.cos(a), cy - r * .7 - r * .42 * math.sin(a)), (cx + s * r * .8 * math.cos(a), cy - r * .7 - r * .8 * math.sin(a))], 11)
        line([(cx - r * .85, cy + r * .6), (cx + r * .85, cy + r * .6)], 24)
        line([(cx - r * .6, cy + r * .8), (cx + r * .6, cy + r * .8)], 13)
    elif kind == "taras":  # trzy stopnie i roślina
        for k in range(3):
            d.rectangle([cx - r * (.85 - k * .25), cy + r * (.55 - k * .24), cx + r * (.85 - k * .25), cy + r * (.72 - k * .24)], fill=ink)
        line([(cx, cy + r * .1), (cx, cy - r * .8)], 16)
        for y, s in ((-.1, 1), (-.3, -1), (-.5, 1), (-.66, -1)):
            d.ellipse([min(cx, cx + s * r * .46), cy + r * (y - .12), max(cx, cx + s * r * .46), cy + r * (y + .08)], fill=ink)
    elif kind == "korona":  # złamana korona
        d.polygon([(cx - r * .8, cy + r * .5), (cx - r * .86, cy - r * .4), (cx - r * .42, cy + r * .02), (cx - r * .1, cy - r * .75), (cx - r * .02, cy + r * .1), (cx - r * .12, cy + r * .5)], fill=ink)
        d.polygon([(cx + r * .06, cy + r * .62), (cx + r * .14, cy + r * .16), (cx + r * .2, cy - r * .62), (cx + r * .5, cy + r * .08), (cx + r * .95, cy - r * .3), (cx + r * .82, cy + r * .62)], fill=ink)
    else:
        d.ellipse([cx - r * .9, cy - r * .9, cx + r * .9, cy + r * .9], outline=ink, width=26)
        d.polygon(bolt(cx, cy, r * 1.35), fill=ink)


BANNERS = {
    "iskra": ("ISKRA", "jest nas więcej, · niż liczą", (34, 30, 52), AMBER),
    "niecka": ("NIECKA", "komórka 1 · stąd się wychodzi", (30, 48, 74), WHITE),
    "huty": ("HUTY", "komórka 2 · ogień nasz", (92, 58, 20), WHITE),
    "bulwar": ("BULWAR", "komórka 3 · światła nie gasić", (44, 36, 96), WHITE),
    "taras": ("TARAS", "komórka 4 · od zaplecza", (30, 66, 44), WHITE),
    "korona": ("KORONA", "komórka 5 · dwie osoby i kucharz", (58, 60, 72), AMBER),
}


def banner(name):
    title, motto, base, ink = BANNERS[name]
    w, h = 512, 1536
    img = Image.new("RGB", (w, h), base)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 90], fill=tuple(int(c * .6) for c in base))
    for y in (150, h - 330):
        d.rectangle([40, y, w - 40, y + 12], fill=ink)
    emblem(d, name, w // 2, 470, 190, ink)
    centre(d, w // 2, 860, title, font(150 if len(title) < 6 else 126), ink, 6)
    words = motto.split(" · ")
    for i, t in enumerate(words):
        centre(d, w // 2, 1010 + i * 78, t, font(68, HAND), tuple(int(c * .9) for c in ink))
    # Podpisy ludzi z komórki na dole płótna.
    rng = random.Random(name)
    names = "Ola Bo Tymek Ida Zenek Kot Ruda Pit Jaga Lis Nel Wit Maks Kropka Bas Gosia Rem Uszek Fela Tar".split()
    for i in range(16):
        f, k = font(rng.randrange(34, 50), HAND), rng.uniform(.5, .8)
        d.text((36 + (i % 4) * 118 + rng.randrange(-8, 8), 1240 + (i // 4) * 62 + rng.randrange(-8, 8)), rng.choice(names), font=f, fill=tuple(int(c * k) for c in ink))
    # Splot i fałdy.
    a = np.asarray(img, dtype=float)
    x = np.arange(w)
    fold = 1 + .13 * np.sin(x / 41 + 1.3) + .06 * np.sin(x / 17)
    weave = 1 + .05 * ((np.arange(h)[:, None] // 2 + x[None] // 2) % 2)
    img = Image.fromarray((a * fold[None, :, None] * weave[..., None]).clip(0, 255).astype("uint8"))
    save(f"dol_banner_{name}", worn(img, len(name) * 7, .4, .22))


# --- mapa miasta ---
def city_map():
    w, h = MAP["size"]
    rng = random.Random(77)
    img = Image.new("RGB", (w, h), (7, 11, 24))
    d = ImageDraw.Draw(img)
    for x in range(0, w, 64):
        d.line([(x, 0), (x, h)], fill=(13, 20, 40))
    for y in range(0, h, 64):
        d.line([(0, y), (w, y)], fill=(13, 20, 40))
    zones = {
        "NIECKA": ([(40, 380), (330, 350), (500, 520), (520, 850), (60, 860)], (34, 60, 112)),
        "HUTY": ([(500, 500), (640, 420), (900, 330), (960, 560), (900, 850), (530, 850)], (92, 60, 20)),
        "BULWAR": ([(980, 440), (1220, 420), (1560, 500), (1620, 700), (1500, 850), (960, 850)], (58, 44, 128)),
        "TARAS": ([(1080, 190), (1520, 130), (1580, 470), (1240, 400), (1100, 400)], (34, 84, 54)),
        "KORONA": ([(1590, 90), (1990, 70), (1990, 560), (1650, 640), (1590, 470)], (96, 92, 84)),
    }
    river = [(0, 300), (260, 250), (520, 380), (780, 260), (1000, 380), (1060, 620), (1300, 800), (1620, 760), (1840, 860), (2048, 850)]
    curve = []
    for i in range(len(river) - 1):
        for k in range(12):
            t = k / 12
            p0, p1, p2, p3 = river[max(0, i - 1)], river[i], river[i + 1], river[min(len(river) - 1, i + 2)]
            curve.append(tuple(.5 * ((2 * p1[a]) + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3) for a in (0, 1)))
    fill = Image.new("RGB", (w, h))
    fd = ImageDraw.Draw(fill)
    for poly, c in zones.values():
        fd.polygon(poly, fill=tuple(int(v * .32) for v in c))
    img = ImageChops.add(img, fill)
    # Kwartały zabudowy przycięte do dzielnic.
    blocks = Image.new("RGB", (w, h))
    bd = ImageDraw.Draw(blocks)
    for poly, c in zones.values():
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).polygon(poly, fill=255)
        layer = Image.new("RGB", (w, h))
        ld = ImageDraw.Draw(layer)
        a = rng.uniform(-.25, .25)
        for i in range(-30, 60):
            for j in range(-30, 60):
                if rng.random() < .16:
                    continue
                u, v = min(xs) + i * 30, min(ys) + j * 24
                x, y = u * math.cos(a) - (v - min(ys)) * math.sin(a), v * math.cos(a) + (u - min(xs)) * math.sin(a)
                k = rng.uniform(.5, 1.25)
                pw, ph = rng.uniform(12, 25), rng.uniform(9, 19)
                ld.rectangle([x, y, x + pw, y + ph], fill=tuple(int(min(255, q * k)) for q in c))
        blocks.paste(layer, mask=mask)
    img = ImageChops.add(img, blocks.point(lambda v: int(v * .55)))
    d = ImageDraw.Draw(img)
    d.line(curve, fill=(10, 18, 44), width=64, joint="curve")
    d.line(curve, fill=(26, 58, 140), width=46, joint="curve")
    d.line(curve, fill=(40, 88, 196), width=3, joint="curve")
    for poly, c in zones.values():
        d.line(poly + poly[:1], fill=tuple(min(255, int(v * 1.7)) for v in c), width=4, joint="curve")
    # Linie metra; przerywana to „ta, której nie ma”.
    marks = MAP["marks"]
    lines = [
        (WHITE, [(140, 470), (330, 560), (610, 540), (860, 520), (1160, 480), (1500, 610), (1740, 330)]),
        (AMBER, [(250, 640), (390, 730), (640, 760), (760, 640), (960, 400), (1300, 330), (1640, 470)]),
    ]
    for c, pts in lines:
        d.line(pts, fill=tuple(int(v * .55) for v in c), width=7, joint="curve")
        for p in pts:
            d.ellipse([p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9], fill=(7, 11, 24), outline=c, width=3)
    ghost = [(140, 470), (200, 800), (640, 860), (1080, 690), (1330, 700), (1800, 190)]
    for (x0, y0), (x1, y1) in zip(ghost, ghost[1:]):
        n = int(math.hypot(x1 - x0, y1 - y0) / 26)
        for i in range(n):
            a, b = i / n, (i + .55) / n
            d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=GREEN, width=5)
    glow = img.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * .6))
    img = ImageChops.add(img, glow)
    d = ImageDraw.Draw(img)
    for name, (x, y) in {"NIECKA": (150, 415), "HUTY": (560, 640), "BULWAR": (1250, 780), "TARAS": (1180, 235), "KORONA": (1880, 480)}.items():
        centre(d, x, y, name, font(58), WHITE, 7)
    d.text((40, 30), "NEO-RYD", font=font(92), fill=AMBER)
    d.text((44, 122), "stan na dziś. Zielone odbite, reszta czeka", font=font(48, HAND), fill=WHITE)
    d.text((250, 818), "linia, której nie ma", font=font(44, HAND), fill=GREEN)
    d.text((40, 505), "tu jesteśmy", font=font(46, HAND), fill=GREEN)
    d.text((1690, 40), "Maszt. Kiedyś.", font=font(52, HAND), fill=WHITE)
    for x, y in marks.values():
        d.ellipse([x - 26, y - 26, x + 26, y + 26], outline=(150, 150, 170), width=3)
    save("screen_dolna_map", img, "screens", 90)


def mark(name, ink, tick):
    s = 256
    img = Image.new("RGB", (s, s), (9, 12, 24))
    d = ImageDraw.Draw(img)
    d.rectangle([10, 10, s - 10, s - 10], outline=ink, width=16)
    if tick:
        d.line([(58, 134), (108, 186), (200, 72)], fill=ink, width=34, joint="curve")
    else:
        d.ellipse([92, 92, 164, 164], outline=ink, width=16)
        for a in range(4):
            c, q = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
            d.line([(128 + c * 50, 128 + q * 50), (128 + c * 88, 128 + q * 88)], fill=ink, width=14)
    save(name, img)


# --- tablice ---
def paper(d, rng, x, y, w, h, tone=(214, 206, 184)):
    k = rng.uniform(.82, 1)
    d.rectangle([x + 6, y + 8, x + w + 6, y + h + 8], fill=(14, 13, 16))
    d.rectangle([x, y, x + w, y + h], fill=tuple(int(c * k) for c in tone))
    d.rectangle([x + w / 2 - 26, y - 10, x + w / 2 + 26, y + 14], fill=(176, 150, 82))


def fallen():
    """Ściana poległych: nazwiska na blaszkach, puste miejsca zostawione."""
    w, h = 2048, 1024
    rng = random.Random(12)
    img = Image.new("RGB", (w, h), (30, 32, 42))
    d = ImageDraw.Draw(img)
    centre(d, w / 2, 86, "ZOSTAJĄ NA LIŚCIE OBECNYCH", font(104), WHITE, 8)
    first = "Anna Borys Celina Dawid Edyta Filip Gaja Henryk Ida Jakub Kinga Leon Marta Natan Olga Piotr Róża Szymon Tola Urszula Wiktor Zuza Jan Łucja Emil Hanka Karol Sara Tadeusz Mila".split()
    last = "Wrona Sadowy Kmieć Bielik Ogrodnik Tama Lenart Wieczorek Zator Morawa Kos Gruda Sikora Jezierska Polny Rusin Hajduk Brzoza Kaleta Mrozek Duda Lipiec Stolarz Zięba Węgiel".split()
    f = font(40)
    for row in range(13):
        for col in range(8):
            x, y = 44 + col * 246, 168 + row * 64
            if row == 12 and col > 2:
                d.rectangle([x, y, x + 228, y + 48], outline=(64, 66, 78), width=2)
                continue
            q = rng.uniform(.62, .95)
            d.rectangle([x, y, x + 228, y + 48], fill=tuple(int(c * q) for c in (150, 142, 118)))
            for sx in (x + 8, x + 220):
                d.ellipse([sx - 3, y + 21, sx + 3, y + 27], fill=(40, 38, 36))
            name = f"{rng.choice(first)[0]}. {rng.choice(last)}"
            centre(d, x + 114, y + 25, name, f, (24, 22, 24))
    save("dol_fallen", worn(img, 5, .35))


def ops():
    """Tablica operacji: meldunki z komórek, godziny i nitki."""
    w, h = 1536, 1024
    rng = random.Random(3)
    img = Image.new("RGB", (w, h), (52, 40, 30))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 110], fill=(24, 26, 36))
    d.text((40, 14), "OPERACJE", font=font(92), fill=AMBER)
    d.text((470, 36), "co wróciło, to odhaczyć. co nie wróciło, to do Szrona", font=font(58, HAND), fill=WHITE)
    notes = [
        ("NIECKA 04:10", "3 zwroty, 0 strat", "ktoś zgubił but"), ("HUTY 05:30", "prąd odcięty na zmianę B", "zmiana B dziękuje"),
        ("BULWAR 21:00", "ulotki: 400 sztuk", "zostało 0. dobrze"), ("TARAS 23:15", "wejście od zaplecza", "hasło: nawóz"),
        ("KORONA 02:00", "kucharz potwierdza", "deser bez zmian"), ("KURIER 7", "trasa Huty–Targ", "wrócił z ciastem"),
        ("PATROL PIN", "tunel K-4 czysty", "szczury też czyste"), ("SKŁAD 22:40", "14 osób, 6 skrzyń", "światła zgasić"),
        ("LECZNICA", "potrzebne bandaże", "i ciepłe ręce"),
    ]
    spots = []
    for i, (a, b, c) in enumerate(notes):
        x, y = 50 + (i % 3) * 495 + rng.randrange(-14, 14), 160 + (i // 3) * 280 + rng.randrange(-12, 12)
        paper(d, rng, x, y, 420, 222)
        d.text((x + 20, y + 16), a, font=font(54), fill=(30, 30, 44))
        d.text((x + 20, y + 80), b, font=font(36), fill=(40, 38, 40))
        d.text((x + 20, y + 132), c, font=font(50, HAND), fill=(52, 60, 128))
        spots.append((x + 210, y + 4))
        if i % 4 != 3:
            d.line([(x + 344, y + 36), (x + 362, y + 58), (x + 398, y + 14)], fill=(38, 110, 48), width=9, joint="curve")
    for a, b in ((0, 5), (5, 1), (2, 4), (3, 6), (7, 8)):
        d.line([spots[a], spots[b]], fill=AMBER, width=4)
    save("dol_ops", worn(img, 8, .28))


def sheet(name, size, lines, seed, tone=(206, 196, 170)):
    """Kartka: lista (tekst, rozmiar, krój, barwa, y)."""
    img = Image.new("RGB", size, tone)
    d = ImageDraw.Draw(img)
    for text, px, face, fill, y in lines:
        centre(d, size[0] / 2, y, text, font(px, face) if face else font(px), fill)
    save(name, worn(img, seed, .3, .12))


def leaflet():
    w, h = 768, 1024
    img = Image.new("RGB", (w, h), (216, 206, 180))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 330], fill=(26, 24, 40))
    d.polygon(bolt(w / 2, 165, 260), fill=AMBER)
    centre(d, w / 2, 420, "NIE JESTEŚ", font(140), (26, 24, 40))
    centre(d, w / 2, 545, "NA RATY", font(170), (26, 24, 40))
    for i, t in enumerate(("Implant można oddać. Dług nie jest twój.", "Radio Iskra, co noc po dwunastej.", "Przeczytaj i podaj dalej.")):
        centre(d, w / 2, 690 + i * 62, t, font(42), (46, 40, 52))
    centre(d, w / 2, 930, "nie wyrzucać, grzeje w bucie", font(56, HAND), (52, 60, 128))
    save("dol_leaflet", worn(img, 31, .2))


def routes():
    w, h = 1024, 768
    rng = random.Random(6)
    img = Image.new("RGB", (w, h), (28, 34, 48))
    d = ImageDraw.Draw(img)
    d.text((34, 14), "KURIERZY", font=font(84), fill=GREEN)
    d.text((390, 34), "biegać po prawej!", font=font(62, HAND), fill=WHITE)
    rows = [("1", "Huty, złomowisko", "Mgła", "wróciła"), ("2", "Targ, lampy", "Olek", "w drodze"), ("3", "Taras, szklarnia", "Pinezka", "w drodze"),
            ("4", "Korona, kuchnia", "nikt", "od wtorku"), ("5", "Port, dźwig nr 9", "Skoczek", "wrócił mokry"), ("6", "Niecka, pralnia", "Bas", "śpi")]
    f = font(46)
    for i, row in enumerate(rows):
        y = 140 + i * 100
        d.rectangle([30, y, w - 30, y + 84], fill=(40, 48, 68) if i % 2 else (34, 41, 58))
        for x, t, c in zip((54, 120, 560, 770), row, (GREEN, WHITE, AMBER, WHITE)):
            d.text((x, y + 16), t, font=f, fill=c)
    save("dol_routes", worn(img, 14, .25))


def floor_decals():
    """Napisy z szablonu na posadzce."""
    for name, text, arrow in (("dol_floor_hq", "SZTAB", "up"), ("dol_floor_med", "SZPITAL", "left"), ("dol_floor_press", "DRUKARNIA", "left"), ("dol_floor_arms", "ZBROJOWNIA", "left"), ("dol_floor_kitchen", "KUCHNIA", "right"), ("dol_floor_exit", "NA GÓRĘ", "up")):
        w, h = 1024, 512
        m = Image.new("L", (w, h), 0)
        d = ImageDraw.Draw(m)
        size = 190
        while d.textlength(text, font=font(size)) > 900:
            size -= 6
        centre(d, w / 2, 372, text, font(size), 255)
        pts = {"up": [(512, 30), (640, 160), (556, 160), (556, 250), (468, 250), (468, 160), (384, 160)]}
        pts["left"] = [(300, 140), (430, 30), (430, 100), (720, 100), (720, 180), (430, 180), (430, 250)]
        pts["right"] = [(w - x, y) for x, y in pts["left"]]
        d.polygon(pts[arrow], fill=255)
        a = np.asarray(m, dtype=float) / 255 * np.clip(noise(w, h, len(text), 7) * 1.7 - .1, .15, 1) * (.6 + .4 * noise(w, h, 5, 1))
        rgb = np.ones((h, w, 3)) * np.array((232, 196, 120) if arrow != "left" else (222, 220, 206))
        Image.fromarray(np.dstack([rgb, a * 235]).astype("uint8"), "RGBA").save(TEX / "decals" / f"{name}.webp", quality=88, method=6)
        print("decals", name)


def murals():
    """Murale z `comfyDolna.py` (raw/ poza repozytorium): poskromiona paleta, podpis i nierówny brzeg farby."""
    from boss2 import tame_palette
    raw = Path(__file__).with_name("raw")
    for i, (name, (w, h), text) in enumerate((
        ("bread", (1344, 704), "NIKT NIE JE SAM"),
        ("lamps", (1536, 640), "KAŻDY WKRĘCA JEDNĄ"),
        ("train", (1536, 640), "BEZ WAS NIE ODJEŻDŻA"),
        ("city", (1536, 640), "KORZENIE MAMY TUTAJ"),
        ("medic", (1024, 1024), "NAJPIERW RĘCE, POTEM PYTANIA"),
    )):
        src = raw / f"dol_mural_{name}.png"
        if not src.exists():
            print("brak", src)
            continue
        im = Image.fromarray(tame_palette(np.asarray(Image.open(src).convert("RGB"), dtype=float)).astype("uint8")).resize((w, h), Image.LANCZOS)
        size = 96
        while (tw := ImageDraw.Draw(im).textlength(text, font=font(size, "Rajdhani-SemiBold"))) > w * .86:
            size -= 4
        band = Image.new("L", (w, h), 0)
        d = ImageDraw.Draw(band)
        y = h - size * .95
        rng = random.Random(i)
        for k in range(5):
            e = 34 + rng.randint(-14, 20)
            d.rectangle((w / 2 - tw / 2 - e, y - size * .5 + k * size * .2, w / 2 + tw / 2 + rng.randint(20, 54), y - size * .3 + k * size * .2 + 2), fill=255)
        im.paste((22, 20, 52), mask=band.filter(ImageFilter.GaussianBlur(1.5)))
        centre(ImageDraw.Draw(im), w / 2, y, text, font(size, "Rajdhani-SemiBold"), AMBER if i % 2 else (246, 232, 204))
        im = worn(im, 60 + i, .3, .1)
        # Brzeg farby: wałek nie dojeżdża równo.
        yy, xx = np.mgrid[0:h, 0:w]
        edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
        a = (edge > 4 + 26 * noise(w, h, 90 + i, 14)) * 255
        im = im.convert("RGBA")
        im.putalpha(Image.fromarray(a.astype("uint8")).filter(ImageFilter.GaussianBlur(1.2)))
        save(f"dol_mural_{name}", im, quality=84)


def stencil(name, w, h, draw, seed, ink=(232, 210, 150), alpha=225):
    """Farba z szablonu na posadzce: przetarta maska, jeden kolor."""
    m = Image.new("L", (w, h), 0)
    draw(ImageDraw.Draw(m), w, h)
    a = np.asarray(m, dtype=float) / 255 * np.clip(noise(w, h, seed, 7) * 1.8 - .15, .12, 1) * (.6 + .4 * noise(w, h, seed + 1, 1))
    rgb = np.ones((h, w, 3)) * np.array(ink)
    Image.fromarray(np.dstack([rgb, a * alpha]).astype("uint8"), "RGBA").save(TEX / "decals" / f"{name}.webp", quality=86, method=6)
    print("decals", name)


def places():
    """Wolne miejsca pierwszych tygodni: obrysy namiotów, prycz i ław, stopy drugiego szeregu."""
    def frame(d, w, h, m=16, t=12, dash=90, gap=46):
        for x in range(m, w - m, dash + gap):
            for y in (m, h - m - t):
                d.rectangle((x, y, min(x + dash, w - m), y + t), fill=255)
        for y in range(m, h - m, dash + gap):
            for x in (m, w - m - t):
                d.rectangle((x, y, x + t, min(y + dash, h - m)), fill=255)

    def tent(n, who):
        def draw(d, w, h):
            frame(d, w, h)
            centre(d, w / 2, h * .36, f"NAMIOT {n}", font(150, "Rajdhani-SemiBold"), 255)
            centre(d, w / 2, h * .64, who, font(96, HAND), 255)
        return draw
    stencil("dol_spot_tent_a", 1024, 832, tent(3, "dla tych, co dopiero idą"), 71)
    stencil("dol_spot_tent_b", 1024, 832, tent(4, "zajęty: Hutnicy, od piątku"), 72)

    def table(d, w, h):
        frame(d, w, h, dash=80, gap=40)
        centre(d, w / 2, h * .36, "TU STANIE STÓŁ", font(118, "Rajdhani-SemiBold"), 255)
        centre(d, w / 2, h * .68, "(jak przyjdzie dwunasty głodny)", font(70, HAND), 255)
    stencil("dol_spot_table", 1024, 512, table, 73)

    def bed(d, w, h):
        frame(d, w, h, dash=70, gap=36)
        c = w / 2
        d.rectangle((c - 26, h * .2, c + 26, h * .2 + 200), fill=255)
        d.rectangle((c - 100, h * .2 + 74, c + 100, h * .2 + 126), fill=255)
        centre(d, c, h * .62, "WOLNE", font(120, "Rajdhani-SemiBold"), 255)
        centre(d, c, h * .77, "i oby tak zostało", font(66, HAND), 255)
    stencil("dol_spot_bed", 512, 1024, bed, 74, (214, 222, 206))

    def feet(d, w, h):
        for s in (-1, 1):
            c = w / 2 + s * 92
            d.ellipse((c - 52, 70, c + 52, 330), fill=255)
            d.rounded_rectangle((c - 42, 300, c + 42, 440), 36, fill=255)
            d.rectangle((c - 60, 292, c + 60, 318), fill=0)
    stencil("dol_spot_feet", 512, 512, feet, 75)

    def row(d, w, h):
        centre(d, w / 2, h * .36, "DRUGI SZEREG", font(170, "Rajdhani-SemiBold"), 255)
        centre(d, w / 2, h * .74, "szukamy ludzi. Może być Twój sąsiad.", font(72, HAND), 255)
    stencil("dol_spot_row", 1024, 320, row, 76)


INK = (40, 36, 40)
PEN = (52, 60, 128)
JOBS = {
    "banners": lambda: [banner(n) for n in BANNERS],
    "map": city_map,
    "marks": lambda: (mark("dol_mark_ok", GREEN, True), mark("dol_mark_open", VIOLET, False)),
    "fallen": fallen,
    "ops": ops,
    "leaflet": leaflet,
    "routes": routes,
    "floor": floor_decals,
    "murals": murals,
    "places": places,
    "sheets": lambda: (
        sheet("dol_menu", (640, 960), [("KUCHNIA DOLNA", 84, None, INK, 80), ("dziś", 70, HAND, PEN, 170), ("ZUPA", 150, None, INK, 290), ("jutro", 70, HAND, PEN, 410), ("ZUPA", 150, None, INK, 530), ("w niedzielę", 70, HAND, PEN, 650), ("ZUPA Z CZYMŚ", 88, None, INK, 750), ("dokładka: zapytaj oczami", 56, HAND, PEN, 870)], 41),
        sheet("dol_drill", (640, 960), [("PLAC ĆWICZEŃ", 88, None, INK, 80), ("06:00  bieg", 66, None, INK, 210), ("07:00  też bieg", 66, None, INK, 300), ("09:00  osłony", 66, None, INK, 390), ("11:00  nosze", 66, None, INK, 480), ("13:00  cisza", 66, None, INK, 570), ("Kto padnie, temu", 72, HAND, PEN, 710), ("ktoś poda rękę.", 72, HAND, PEN, 780), ("To też ćwiczenie.", 72, HAND, PEN, 850)], 42),
        sheet("dol_triage", (640, 960), [("PRZYJĘCIA", 104, None, INK, 90), ("1. krwawi", 78, None, INK, 230), ("2. nie krwawi,", 78, None, INK, 340), ("a powinien", 78, None, INK, 420), ("3. mówi, że nic", 78, None, INK, 530), ("mu nie jest", 78, None, INK, 610), ("Trójki przyjmujemy", 70, HAND, PEN, 760), ("poza kolejką.", 70, HAND, PEN, 830)], 43, (196, 204, 196)),
    ),
}
for key, job in JOBS.items():
    if not only or key in only:
        job()
