"""Hologramy i ekrany lunaparku „Kometa” (run29) rysowane proceduralnie, bez generatora obrazów.

python tools/textures/run29Futuro.py   # public/assets/textures/{holo,screens}/*.webp + manifest.json
Hologramy i ekrany mają czarne tło (hologram jest dodawany do obrazu); ekrany udają matryce LED.
"""

import json
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2] / "public/assets/textures"
FONTS = Path("C:/Windows/Fonts")
AMBER, GREEN, VIOLET, BLUE, WARM = (255, 174, 26), (109, 255, 74), (138, 92, 255), (61, 123, 255), (255, 241, 214)


def font(size, name="bahnschrift.ttf"):
    return ImageFont.truetype(str(FONTS / name), size)


def dim(c, k):
    return tuple(int(v * k) for v in c)


def glow(img, radius=10, power=0.9):
    """Poświata: rozmyta kopia dodana do ostrego rysunku."""
    soft = img.filter(ImageFilter.GaussianBlur(radius)).point(lambda v: int(v * power))
    return ImageChops.add(img, soft)


def led(img, cell):
    """Matryca LED: obraz w rozdzielczości diod, każda dioda to kółko na czarnym tle."""
    w, h = img.width * cell, img.height * cell
    big = img.resize((w, h), Image.NEAREST)
    dot = Image.new("L", (cell * 4, cell * 4), 0)
    ImageDraw.Draw(dot).ellipse((2, 2, cell * 4 - 3, cell * 4 - 3), fill=255)
    dot = dot.resize((cell, cell), Image.LANCZOS)
    mask = Image.new("L", (w, h))
    for y in range(0, h, cell):
        for x in range(0, w, cell):
            mask.paste(dot, (x, y))
    lit = Image.composite(big, Image.new("RGB", (w, h)), mask)
    return ImageChops.add(lit, big.filter(ImageFilter.GaussianBlur(cell)).point(lambda v: int(v * 0.35)))


def star_points(cx, cy, r, n=5, inner=0.42, a0=-math.pi / 2):
    return [
        (cx + (r if i % 2 == 0 else r * inner) * math.cos(a0 + math.pi * i / n),
         cy + (r if i % 2 == 0 else r * inner) * math.sin(a0 + math.pi * i / n))
        for i in range(2 * n)
    ]


# ───────────── hologramy ─────────────

def holo_comet():
    """Kometa nad bramą: gwiazda z siatki linii i warkocz spływający w lewy dolny róg, gdzie wygasza go shader."""
    img = Image.new("RGB", (1024, 1024))
    d = ImageDraw.Draw(img)
    hx, hy = 690, 310
    ux, uy = -math.cos(0.62), math.sin(0.62)
    rng = random.Random(29)

    def tail(s, off):
        """Punkt warkocza: `s` 0…1 wzdłuż, `off` w poprzek; warkocz ugina się ku dołowi."""
        along = 80 + s * 860
        return hx + ux * along - uy * off, hy + uy * along + ux * off + 60 * s * s

    for k in range(24):
        t = k / 23
        color = dim(WARM, 0.7) if k % 6 == 2 else (VIOLET if t < 0.62 else BLUE)
        reach = 0.72 + 0.28 * math.sin(math.pi * t)
        pts = [tail(i / 59 * reach, (0.5 - t) * (160 + 250 * i / 59) + 14 * math.sin(i / 9 + k * 0.7) * i / 59) for i in range(60)]
        for i in range(59):
            d.line([pts[i], pts[i + 1]], fill=dim(color, 0.95 * (1 - i / 59) ** 0.9), width=max(2, int(8 * (1 - i / 80))))
    for i in range(80):
        s = rng.random()
        x, y = tail(s, (rng.random() - 0.5) * (190 + 270 * s))
        r = rng.uniform(2, 5) * (1.2 - s * 0.6)
        d.ellipse((x - r, y - r, x + r, y + r), fill=dim(WARM if i % 3 else AMBER, 1 - s * 0.5))
    # Głowa: gwiazda z kreskowanym wypełnieniem i dwoma pierścieniami orbity.
    star = star_points(hx, hy, 190, 6, 0.5, -math.pi / 2 + 0.2)
    fill = Image.new("RGB", img.size)
    f = ImageDraw.Draw(fill)
    f.polygon(star, fill=dim(AMBER, 0.42))
    for y in range(hy - 200, hy + 200, 12):
        f.line([(hx - 200, y), (hx + 200, y)], fill=(0, 0, 0), width=4)
    img = ImageChops.lighter(img, fill)
    d = ImageDraw.Draw(img)
    d.line(star + star[:2], fill=AMBER, width=11, joint="curve")
    for i in range(0, 12, 2):
        d.line([(hx, hy), star[i]], fill=WARM, width=4)
    d.ellipse((hx - 46, hy - 46, hx + 46, hy + 46), fill=WARM)
    for rx, ry, tilt in ((270, 82, -18), (240, 66, 34)):
        layer = Image.new("RGB", img.size)
        ImageDraw.Draw(layer).ellipse((hx - rx, hy - ry, hx + rx, hy + ry), outline=VIOLET, width=7)
        img = ImageChops.lighter(img, layer.rotate(tilt, center=(hx, hy), resample=Image.BICUBIC))
    return glow(img, 14, 0.8)


def holo_ghost():
    """Duch tunelu: prześcieradło ze smug, dziury na oczy i usta, zakłócony dół."""
    img = Image.new("RGB", (768, 1024))
    w, h, cx = 768, 1024, 384
    d = ImageDraw.Draw(img)

    def half(y):
        t = (y - 70) / 760
        return 0 if t < 0 else 40 + 175 * math.sin(min(1, t * 2.1) * math.pi / 2) + 95 * t * t

    for y in range(70, 850, 9):
        q = half(y) - 18 * math.sin(y * 0.045)
        shade = 0.36 + 0.24 * math.sin(y * 0.021) ** 2
        wob = 10 * math.sin(y * 0.03) * (y / 850)
        d.line([(cx - q + wob, y), (cx + q + wob, y)], fill=dim(WARM, shade), width=5)
    left = [(cx - half(y) + 10 * math.sin(y * 0.03) * (y / 850), y) for y in range(70, 850, 8)]
    right = [(cx + half(y) + 10 * math.sin(y * 0.03) * (y / 850), y) for y in range(70, 850, 8)]
    hem = []
    for i in range(41):
        t = i / 40
        x = left[-1][0] + (right[-1][0] - left[-1][0]) * t
        hem.append((x, 845 + 34 * math.sin(t * math.pi * 7)))
    d.line(left[::-1] + right + hem[::-1], fill=GREEN, width=9, joint="curve")
    # Fałdy i ręce wyciągnięte do gościa.
    for k in (-0.55, -0.2, 0.2, 0.55):
        d.line([(cx + k * half(y) + 8 * math.sin(y * 0.02 + k), y) for y in range(430, 840, 10)], fill=dim(GREEN, 0.55), width=5)
    # Rękawy: obrys z rozszerzonej maski, środek w tych samych smugach co płótno.
    sleeves = Image.new("L", (w, h))
    m = ImageDraw.Draw(sleeves)
    for s in (-1, 1):
        arm = [(cx + s * (150 + 25 * i), 440 - 95 * math.sin(i * 0.3)) for i in range(8)]
        for i, (x, y) in enumerate(arm):
            r = 46 - 2.6 * i
            m.ellipse((x - r, y - r, x + r, y + r), fill=255)
            if i:
                m.line([arm[i - 1], (x, y)], fill=255, width=int(2 * r))
    rim = ImageChops.subtract(sleeves, sleeves.filter(ImageFilter.MinFilter(15)))
    smear = Image.new("RGB", (w, h))
    f = ImageDraw.Draw(smear)
    for y in range(0, h, 9):
        f.line([(0, y), (w, y)], fill=dim(WARM, 0.55), width=5)
    img.paste(smear, (0, 0), sleeves)
    img.paste(GREEN, (0, 0), rim)
    d = ImageDraw.Draw(img)
    for s in (-1, 1):
        d.ellipse((cx + s * 70 - 42, 205, cx + s * 70 + 42, 310), fill=(0, 0, 0), outline=GREEN, width=9)
        d.ellipse((cx + s * 62 - 13, 255, cx + s * 62 + 13, 283), fill=GREEN)
    d.ellipse((cx - 46, 345, cx + 46, 460), fill=(0, 0, 0), outline=GREEN, width=8)
    # Rozjechane linie obrazu: projektor jest stary.
    for y0, dy, shift in ((330, 14, 42), (560, 20, -36), (705, 12, 58)):
        band = img.crop((0, y0, w, y0 + dy))
        img.paste((0, 0, 0), (0, y0, w, y0 + dy))
        img.paste(band, (shift, y0))
    return glow(img, 9, 0.75)


def holo_duck():
    """Cel strzelnicy: kaczka z pierścieniami tarczy i punktami."""
    img = Image.new("RGB", (768, 768))
    d = ImageDraw.Draw(img)
    c = 384
    for i, r in enumerate((306, 246, 186)):
        d.ellipse((c - r, c - 60 - r, c + r, c - 60 + r), outline=(GREEN, AMBER, GREEN)[i], width=9)
    for a in range(0, 360, 90):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        d.line([(c + 276 * x, c - 60 + 276 * y), (c + 336 * x, c - 60 + 322 * y)], fill=GREEN, width=9)
    body = Image.new("RGB", img.size)
    b = ImageDraw.Draw(body)
    b.ellipse((225, 300, 530, 490), fill=dim(AMBER, 0.6), outline=AMBER, width=9)
    b.polygon([(236, 360), (165, 300), (250, 440)], fill=dim(AMBER, 0.6))
    b.ellipse((420, 180, 570, 330), fill=dim(AMBER, 0.75), outline=AMBER, width=9)
    b.polygon([(560, 245), (640, 265), (560, 290)], fill=WARM)
    b.ellipse((500, 228, 524, 252), fill=(0, 0, 0))
    b.arc((290, 330, 440, 450), 10, 170, fill=WARM, width=9)
    for y in range(180, 500, 11):
        b.line([(150, y), (660, y)], fill=(0, 0, 0), width=3)
    img = ImageChops.lighter(img, body)
    d = ImageDraw.Draw(img)
    d.text((c, 575), "+50", font=font(104), fill=WARM, anchor="mm")
    return glow(img, 9, 0.75)


# ───────────── ekrany LED ─────────────

def text(d, xy, value, size, fill, anchor="la", bold=True):
    d.text(xy, value, font=font(size, "arialbd.ttf" if bold else "arial.ttf"), fill=fill, anchor=anchor)


def screen_scores():
    """Tablica wyników autodromu: 256 × 128 diod."""
    img = Image.new("RGB", (256, 128))
    d = ImageDraw.Draw(img)
    d.fontmode = "1"
    d.rectangle((0, 0, 255, 21), fill=dim(VIOLET, 0.55))
    text(d, (6, 3), "AUTODROM", 16, WARM)
    text(d, (250, 3), "SEZON 1/1", 16, AMBER, "ra")
    for i, (name, hits, c) in enumerate((
        ("KIEROWNIK", "9999", AMBER), ("ZENOBIA", "4120*", GREEN), ("STRÓŻ", "77", GREEN), ("KUROGANE", "0", BLUE),
    )):
        y = 27 + i * 17
        text(d, (6, y), f"{i+1}.", 15, dim(c, 0.8))
        text(d, (26, y), name, 15, c)
        text(d, (250, y), hits, 15, c, "ra")
        for x in range(150 if i else 146, 196, 5):
            d.point((x, y + 12), fill=dim(c, 0.5))
    d.line((0, 97, 255, 97), fill=dim(VIOLET, 0.8))
    text(d, (6, 101), "* WIEDZIAŁA WCZEŚNIEJ", 10, dim(GREEN, 0.85))
    text(d, (6, 113), "NASTĘPNY PRZEJAZD: CZEKAMY NA GOŚCI", 10, WARM)
    return led(img, 4)


def screen_rim():
    """Ekran obwodowy karuzeli: konie w galopie i kometa, 128 × 32 diody."""
    img = Image.new("RGB", (128, 32))
    d = ImageDraw.Draw(img)
    rng = random.Random(7)
    for _ in range(34):
        d.point((rng.randrange(128), rng.randrange(20)), fill=dim((WARM, VIOLET, BLUE)[rng.randrange(3)], rng.uniform(0.35, 0.9)))
    for i in range(46):
        d.line((64 + i, 10 - i * 0.1, 65 + i, 10 - i * 0.1), fill=dim(AMBER, i / 46))
        d.line((70 + i, 13 - i * 0.12, 71 + i, 13 - i * 0.12), fill=dim(VIOLET, i / 46))
    d.polygon(star_points(114, 7, 7, 5), fill=AMBER)
    horse = [(0, 5), (2, 3), (5, 4), (11, 4), (14, 0), (17, 0), (19, 3), (16, 4), (14, 8), (17, 11), (15, 11), (12, 8), (5, 8), (1, 11), (0, 10), (3, 7), (2, 5)]
    for i, c in enumerate((WARM, VIOLET, AMBER)):
        ox, oy = 4 + i * 27, 17 + (i % 2) * 2
        d.polygon([(ox + x, oy + y) for x, y in horse], fill=c)
    d.line((0, 31, 127, 31), fill=dim(BLUE, 0.9))
    return led(img, 8)


def screen_ticket():
    """Ekran kasy: 96 × 96 diod."""
    img = Image.new("RGB", (96, 96))
    d = ImageDraw.Draw(img)
    d.fontmode = "1"
    d.rectangle((0, 0, 95, 15), fill=dim(AMBER, 0.75))
    text(d, (48, 8), "BILETY", 13, (10, 10, 16), "mm")
    for i, (a, b, c) in enumerate((("NORMALNY", "20", WARM), ("ULGOWY", "12", WARM), ("DUCH", "0", GREEN))):
        text(d, (4, 20 + i * 14), a, 11, c)
        text(d, (92, 20 + i * 14), b, 11, c, "ra")
    d.line((0, 65, 95, 65), fill=dim(VIOLET, 0.9))
    text(d, (48, 73), "PARK CZYNNY", 11, VIOLET, "mm")
    text(d, (48, 86), "BRAMA NIE", 11, AMBER, "mm")
    return led(img, 6)


def screen_reader():
    """Czytnik opasek przy atrakcji: 64 × 64 diody."""
    img = Image.new("RGB", (64, 64))
    d = ImageDraw.Draw(img)
    d.fontmode = "1"
    for r in (15, 10, 5):
        d.arc((32 - r, 28 - r, 32 + r, 28 + r), 215, 325, fill=GREEN, width=2)
    d.rectangle((29, 28, 35, 34), fill=WARM)
    text(d, (32, 44), "PRZYŁÓŻ", 11, WARM, "mm")
    text(d, (32, 56), "OPASKĘ", 11, AMBER, "mm")
    return led(img, 6)


def screen_smile():
    """Twarz robotów obsługi: uśmiech z diod, 48 × 24."""
    img = Image.new("RGB", (48, 24))
    d = ImageDraw.Draw(img)
    for x in (13, 34):
        d.arc((x - 5, 4, x + 5, 14), 180, 360, fill=AMBER, width=2)
    d.arc((16, 5, 31, 20), 20, 160, fill=AMBER, width=2)
    for x in (5, 42):
        d.rectangle((x - 1, 14, x + 1, 15), fill=VIOLET)
    return led(img, 10)


def screen_oops():
    """Twarz zepsutej maskotki: jedno oko, drugie zgubiło diody, 48 × 24."""
    img = Image.new("RGB", (48, 24))
    d = ImageDraw.Draw(img)
    d.arc((8, 4, 18, 14), 180, 360, fill=AMBER, width=2)
    for a, b in (((30, 5), (37, 12)), ((37, 5), (30, 12))):
        d.line((a, b), fill=VIOLET, width=2)
    d.line([(16, 18), (20, 16), (24, 18), (28, 16), (32, 18)], fill=AMBER, width=2)
    for x in (21, 22, 43):
        d.line((x, 0, x, 23), fill=dim(BLUE, 0.4))
    return led(img, 10)


OUT = [
    ("run29_holo_comet", "holo", holo_comet, "Hologram komety nad bramą lunaparku"),
    ("run29_holo_ghost", "holo", holo_ghost, "Hologram ducha z tunelu strachu"),
    ("run29_holo_duck", "holo", holo_duck, "Holograficzny cel strzelnicy: kaczka"),
    ("screen_run29_scores", "screens", screen_scores, "Tablica wyników autodromu"),
    ("screen_run29_rim", "screens", screen_rim, "Ekran obwodowy karuzeli"),
    ("screen_run29_ticket", "screens", screen_ticket, "Ekran kasy biletowej"),
    ("screen_run29_reader", "screens", screen_reader, "Ekran czytnika opasek"),
    ("screen_run29_smile", "screens", screen_smile, "Twarz robota obsługi"),
    ("screen_run29_oops", "screens", screen_oops, "Twarz zepsutej maskotki"),
]


def main():
    path = ROOT / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    known = {entry["id"]: entry for entry in manifest}
    for name, folder, draw, about in OUT:
        img = draw()
        file = ROOT / folder / f"{name}.webp"
        img.save(file, quality=88, method=6)
        mean = img.resize((1, 1), Image.BOX).getpixel((0, 0))
        entry = {
            "id": name, "category": folder, "path": f"{folder}/{name}.webp", "width": img.width, "height": img.height,
            "dominantColor": "#%02x%02x%02x" % mean, "description": about, "bytes": file.stat().st_size,
        }
        if name in known:
            known[name].update(entry)
        else:
            manifest.append(entry)
        print(name, img.size, entry["bytes"])
    path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
