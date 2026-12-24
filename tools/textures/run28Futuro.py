"""Ekrany i hologram run28 „Złoty Karp” (proceduralnie, Pillow; zdjęcia, ryby i śpiewaczka z istniejących grafik mapy).

python tools/textures/run28Futuro.py [--sheet plik.jpg]
`screen_run28_*` to nadruki modeli (materiał `mat_screen_run28_*`), reszta to dekal i hologram mapy.
"""
import argparse
import math
import random
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

sys.dont_write_bytecode = True
from process import HERE, OUT  # noqa: E402
from dc import forbidden_pixels, manifest_entry, update_index  # noqa: E402

AMBER, GREEN, VIOLET, BLUE, WARM = "#ffae1a", "#6dff4a", "#8a5cff", "#3d7bff", "#fff1d6"
INK = "#080b14"
FONTS = "C:/Windows/Fonts/"


def font(size, face="bahnschrift.ttf", weight="Bold"):
    f = ImageFont.truetype(FONTS+face, size)
    if face == "bahnschrift.ttf":
        f.set_variation_by_name(weight)
    return f


def art(folder, name):
    return Image.open(OUT/folder/f"{name}.webp").convert("RGB")


def fit_text(d, words, box, color, face="bahnschrift.ttf", weight="Bold", anchor="mm", most=400):
    """Napis wpisany w prostokąt (x0, y0, x1, y1)."""
    x0, y0, x1, y1 = box
    size = most
    while size > 8:
        f = font(size, face, weight)
        a, b, c, e = d.textbbox((0, 0), words, font=f, anchor="ls")
        if c-a <= x1-x0 and e-b <= y1-y0:
            break
        size -= 2
    x = {"l": x0, "m": (x0+x1)/2, "r": x1}[anchor[0]]
    d.text((x, (y0+y1)/2), words, font=f, fill=color, anchor=anchor)
    return size


def glow(im, radius=8, power=.75):
    soft = im.filter(ImageFilter.GaussianBlur(radius))
    return ImageChops.screen(im, soft.point(lambda v: int(v*power)))


def scan(im, step=4, dim=.82):
    a = np.asarray(im, dtype=np.float32).copy()
    a[::step] *= dim
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def deco_frame(d, w, h, color, m=14, step=16, width=4):
    """Ramka art déco ze schodkami w rogach."""
    for k, line in ((0, width), (9, 2)):
        a, s = m+k, step
        pts = [(a+2*s, a), (w-a-2*s, a), (w-a-2*s, a+s), (w-a-s, a+s), (w-a-s, a+2*s), (w-a, a+2*s),
               (w-a, h-a-2*s), (w-a-s, h-a-2*s), (w-a-s, h-a-s), (w-a-2*s, h-a-s), (w-a-2*s, h-a), (a+2*s, h-a),
               (a+2*s, h-a-s), (a+s, h-a-s), (a+s, h-a-2*s), (a, h-a-2*s), (a, a+2*s), (a+s, a+2*s), (a+s, a+s), (a+2*s, a+s)]
        d.line(pts+pts[:2], fill=color, width=line, joint="curve")


def fan(d, x, y, r, color, n=7, a0=180, a1=360, width=3):
    for q in (1, .62, .3):
        d.arc((x-r*q, y-r*q, x+r*q, y+r*q), a0, a1, fill=color, width=width)
    for i in range(n+1):
        a = math.radians(a0+(a1-a0)*i/n)
        d.line((x+r*.3*math.cos(a), y+r*.3*math.sin(a), x+r*math.cos(a), y+r*math.sin(a)), fill=color, width=width)


def slot():
    """Wygięty ekran automatu 512 × 768: trzy rzędy bębnów, linia wygranej i nieśmiertelne „PRAWIE!”."""
    w, h = 512, 768
    im = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(im)
    for i in range(9):
        fan(d, 32+i*56, 120, 40, "#1d1648", 5, width=2)
    reels = art("screens", "run28_reels")
    fish, clover = reels.crop((122, 192, 374, 420)), reels.crop((656, 192, 908, 420))
    chip = Image.new("RGB", (252, 228), "#0a0438")
    c = ImageDraw.Draw(chip)
    c.ellipse((46, 34, 206, 194), fill=AMBER)
    c.ellipse((66, 54, 186, 174), fill="#1b1050", outline=WARM, width=5)
    for i in range(8):
        a = math.tau*i/8
        c.line((126+62*math.cos(a), 114+62*math.sin(a), 126+80*math.cos(a), 114+80*math.sin(a)), fill="#1b1050", width=16)
    c.text((126, 116), "41", font=font(72), fill=WARM, anchor="mm")
    rows = [(clover, chip, fish), (fish, fish, clover), (chip, clover, chip)]
    for j, row in enumerate(rows):
        for i, tile in enumerate(row):
            t = tile.resize((146, 132), Image.Resampling.LANCZOS)
            if j != 1:
                t = Image.fromarray((np.asarray(t)*.42).astype(np.uint8))
            im.paste(t, (30+i*153, 196+j*140))
    for i in range(4):
        d.rectangle((24+i*153, 186, 29+i*153, 620), fill="#b97708")
    d.rectangle((20, 330, 492, 472), outline=AMBER, width=5)
    for x, s in ((8, 1), (504, -1)):
        d.polygon([(x, 380), (x+s*22, 401), (x, 422)], fill=AMBER)
    title = reels.crop((236, 44, 790, 160)).resize((444, 93), Image.Resampling.LANCZOS)
    im.paste(ImageChops.screen(title, im.crop((34, 36, 478, 129))), (34, 36))
    d.line((70, 156, 442, 156), fill=VIOLET, width=4)
    fit_text(d, "WYGRANA: NASTĘPNYM RAZEM", (34, 640, 478, 676), GREEN)
    fit_text(d, "KREDYT 0", (34, 694, 200, 740), WARM, anchor="lm")
    fit_text(d, "PŁAĆ DŁONIĄ ▼", (230, 694, 478, 740), AMBER, face="segoeuib.ttf", anchor="rm")
    return scan(glow(im, 6, .45))


def gate():
    """Nadproże bramki przy trapie, 1024 × 256."""
    im = Image.new("RGB", (1024, 256), INK)
    d = ImageDraw.Draw(im)
    deco_frame(d, 1024, 256, VIOLET, 10, 14)
    for x in (100, 924):
        fan(d, x, 176, 66, AMBER)
    fit_text(d, "SKAN DŁUGU", (190, 40, 834, 138), AMBER)
    fit_text(d, "DZIŚ ZERO. O ŚWICIE ZOBACZYMY.", (190, 158, 834, 204), WARM, weight="SemiBold")
    return scan(glow(im, 8, .6))


def debtors():
    """Tablica dłużników jako ekran: te same portrety w jednej barwie, stan długu i kaczka poza wszelkim podejrzeniem."""
    src = art("posters", "run28_debtors")
    w, h = src.size
    gray = ImageOps.autocontrast(ImageOps.grayscale(src).filter(ImageFilter.UnsharpMask(3, 120)), 1)
    a = np.asarray(gray, dtype=np.float32)/255
    low, high = np.array([7, 9, 20]), np.array([255, 184, 60])
    im = Image.fromarray((low+(high-low)*(a[..., None]**1.35)*.82).clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w, 132), fill=INK)
    fit_text(d, "DŁUŻNICY — KURS O ŚWICIE", (34, 24, 800, 104), AMBER, anchor="lm")
    d.ellipse((842, 52, 866, 76), fill=GREEN)
    fit_text(d, "NA ŻYWO", (878, 44, 1000, 84), GREEN, anchor="lm")
    d.line((24, 122, w-24, 122), fill=VIOLET, width=5)
    states = ["ZALEGA", "SPŁACA", "ZALEGA", "PŁYNIE", "ZALEGA",
              "PŁYNIE", "ZALEGA", "NIETYKALNA", "SPŁACA", "PŁYNIE",
              "ZALEGA", "PŁYNIE", "ZALEGA", "W RZECE", "SPŁACA"]
    tint = {"ZALEGA": AMBER, "SPŁACA": GREEN, "PŁYNIE": BLUE, "W RZECE": VIOLET, "NIETYKALNA": WARM}
    for i, state in enumerate(states):
        x, y = 96+(i % 5)*208, 232+(i//5)*204
        x0, x1, y0, y1 = x-84, x+84, y-88, y+92
        for sx, px in ((1, x0), (-1, x1)):
            for sy, py in ((1, y0), (-1, y1)):
                d.line((px, py+sy*26, px, py, px+sx*26, py), fill=tint[state], width=5)
        d.rectangle((x0, y1-30, x1, y1+4), fill=INK, outline=tint[state], width=3)
        fit_text(d, state, (x0+8, y1-26, x1-8, y1), tint[state], most=30)
    return scan(glow(im, 5, .3))


def vitals():
    """Panel podtrzymywania życia właściciela, 512 × 768."""
    im = Image.new("RGB", (512, 768), INK)
    d = ImageDraw.Draw(im)
    deco_frame(d, 512, 768, GREEN, 10, 14)
    fit_text(d, "WŁAŚCICIEL", (60, 48, 452, 104), WARM)
    d.line((60, 122, 452, 122), fill=GREEN, width=3)
    for x in range(48, 470, 28):
        d.line((x, 140, x, 330), fill="#10301c", width=2)
    for y in range(146, 331, 26):
        d.line((48, y, 464, y), fill="#10301c", width=2)
    beat, pts = [(0, 0), (.2, 0), (.27, .14), (.34, 0), (.4, -.16), (.47, 1), (.55, -.4), (.62, 0), (.74, .2), (.84, 0), (1, 0)], []
    for i in range(3):
        pts += [(48+(i+u)*138, 262-v*92) for u, v in beat]
    d.line(pts, fill=GREEN, width=7, joint="curve")
    for i, (k, v, c) in enumerate((("TĘTNO", "41", GREEN), ("WODA", "12°C", BLUE), ("TLEN", "98%", GREEN), ("KARMIENIE", "BLOKADA", AMBER), ("PODPIS", "PŁETWA", AMBER))):
        y = 340+i*66
        fit_text(d, k, (52, y+12, 240, y+50), WARM, weight="SemiBold", anchor="lm", most=38)
        fit_text(d, v, (250, y+6, 460, y+56), c, anchor="rm", most=54)
        d.line((52, y+64, 460, y+64), fill="#1c4a2a", width=2)
    fit_text(d, "STATEK NALEŻY DO RYBY", (52, 690, 460, 720), GREEN, weight="SemiBold")
    return scan(glow(im, 6, .5))


def autopilot():
    """Ekran autopilota na mostku, 768 × 512."""
    im = Image.new("RGB", (768, 512), INK)
    d = ImageDraw.Draw(im)
    deco_frame(d, 768, 512, AMBER, 10, 14)

    def bank(y0, s):
        return [(40+i*23, y0+s*(26*math.sin(i*.42)+14*math.sin(i*1.1))) for i in range(19)]
    for y0, s in ((190, 1), (410, -1)):
        pts = bank(y0, s)
        for k in range(4):
            d.line([(x, y-s*k*16) for x, y in pts], fill=(BLUE, "#23489c", "#182f68", "#101f44")[k], width=5-k, joint="curve")
    route = [(60+i*18, 300+30*math.sin(i*.35)) for i in range(20)]
    for i in range(0, 18, 2):
        d.line((*route[i], *route[i+1]), fill=AMBER, width=6)
    x, y = route[0]
    d.polygon([(x-14, y-16), (x+26, y), (x-14, y+16)], fill=WARM)
    x, y = route[-1]
    d.line((x-16, y-16, x+16, y+16), fill=AMBER, width=8)
    d.line((x-16, y+16, x+16, y-16), fill=AMBER, width=8)
    fit_text(d, "AUTOPILOT", (56, 40, 440, 92), AMBER, anchor="lm")
    for i, (k, v) in enumerate((("CEL", "ŚRODEK RZEKI"), ("ODBICIE", "O ŚWICIE"), ("PASAŻER", "BILET POWROTNY: 0"), ("STERNIK", "ZBĘDNY"))):
        y = 120+i*88
        fit_text(d, k, (496, y, 720, y+24), WARM, weight="SemiBold", anchor="lm", most=26)
        fit_text(d, v, (496, y+30, 722, y+66), GREEN if i < 3 else VIOLET, anchor="lm", most=38)
    return scan(glow(im, 6, .5))


def sorter():
    """Licznik żetonów w liczarni, 512 × 320."""
    im = Image.new("RGB", (512, 320), INK)
    d = ImageDraw.Draw(im)
    deco_frame(d, 512, 320, AMBER, 8, 12)
    fit_text(d, "ŻETONY W DOMU", (44, 34, 468, 76), WARM, weight="SemiBold")
    fit_text(d, "1 204 881", (44, 92, 468, 180), AMBER)
    d.line((44, 200, 468, 200), fill=VIOLET, width=4)
    fit_text(d, "BRAKUJE: 1", (44, 214, 468, 250), GREEN)
    fit_text(d, "DOM WIDZI, KTO MA.", (44, 260, 468, 290), GREEN, weight="SemiBold")
    return scan(glow(im, 6, .5))


def lola():
    """Lola Sum z afisza jako hologram 512 × 1024: sylwetka w fiolecie, cekiny w bursztynie."""
    src = art("posters", "run28_show").crop((60, 360, 520, 1024)).resize((920, 1328), Image.Resampling.LANCZOS)
    body = [(583, 62), (600, 85), (612, 115), (624, 125), (638, 152), (630, 170), (605, 180), (600, 205), (597, 258),
            (640, 270), (676, 290), (691, 330), (689, 400), (674, 500), (692, 600), (720, 690), (737, 712), (792, 726),
            (832, 766), (800, 762), (740, 750), (712, 738), (686, 700), (657, 632), (655, 700), (641, 760), (645, 840),
            (660, 900), (700, 970), (760, 1040), (840, 1110), (920, 1165), (920, 1328), (0, 1328), (0, 1195), (90, 1180),
            (180, 1140), (280, 1060), (360, 970), (410, 890), (425, 820), (410, 740), (396, 660), (398, 620), (345, 690),
            (300, 742), (215, 775), (180, 766), (230, 730), (285, 705), (320, 630), (360, 540), (383, 470), (385, 330),
            (400, 285), (440, 270), (500, 260), (440, 235), (415, 200), (420, 170), (445, 130), (450, 95), (480, 65), (530, 48)]
    mask = Image.new("L", src.size)
    ImageDraw.Draw(mask).polygon(body, fill=255)
    # Wygładzenie łamanej obrysu przed dorysowaniem mikrofonu.
    mask = mask.filter(ImageFilter.GaussianBlur(9)).point(lambda v: 255 if v > 118 else 0)
    m = ImageDraw.Draw(mask)
    m.rounded_rectangle((659, 148, 726, 236), 26, fill=255)
    m.rectangle((689, 236, 710, 1120), fill=255)
    rgb = np.asarray(src, dtype=np.float32)/255
    lum = rgb.max(axis=2)
    gold = np.clip((rgb[..., 0]-rgb[..., 2]-.22)*3, 0, 1)
    detail = np.abs(np.asarray(src.convert("L").filter(ImageFilter.GaussianBlur(5)), dtype=np.float32)/255-np.asarray(src.convert("L"), dtype=np.float32)/255)
    level = np.clip(lum**1.1*.95+detail*2.6+.12, 0, 1)[..., None]
    violet, amber = np.array([138, 92, 255])/255, np.array([255, 174, 26])/255
    out = level*(violet*(1-gold[..., None])+amber*gold[..., None])
    inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.4)), dtype=np.float32)/255
    im = Image.fromarray((out*inner[..., None]*255).clip(0, 255).astype(np.uint8))
    rim = ImageChops.subtract(mask.filter(ImageFilter.MaxFilter(7)), mask.filter(ImageFilter.MinFilter(9)))
    line = ImageOps.colorize(rim, "black", "#d9ccff")
    im = ImageChops.screen(im, line)
    canvas = Image.new("RGB", (664, 1328))
    canvas.paste(im, (-190, 0))
    fade = np.ones(canvas.size[::-1], dtype=np.float32)
    ramp = np.clip(np.minimum(np.arange(664), 663-np.arange(664))/90, 0, 1)
    fade *= ramp[None, :]
    canvas = Image.fromarray((np.asarray(canvas)*fade[..., None]).astype(np.uint8))
    return scan(glow(canvas.resize((512, 1024), Image.Resampling.LANCZOS), 7, .6), 5, .7)


TEXTURES = {
    "screen_run28_slot": ("screens", slot, "Wygięty ekran automatu kasyna"),
    "screen_run28_gate": ("screens", gate, "Nadproże bramki skanu długu"),
    "screen_run28_vitals": ("screens", vitals, "Odczyty życiowe karpia-właściciela"),
    "screen_run28_autopilot": ("screens", autopilot, "Autopilot parowca"),
    "screen_run28_sorter": ("screens", sorter, "Licznik żetonów"),
    "run28_debtors_live": ("screens", debtors, "Cyfrowa tablica dłużników"),
    "run28_holo_lola": ("holo", lola, "Lola Sum, hologram na scenie"),
}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheet")
    opts = parser.parse_args()
    random.seed(28)
    catalog, manifest, done = [], [], []
    for name, (category, draw, description) in TEXTURES.items():
        im = draw()
        path = OUT/category/f"{name}.webp"
        im.save(path, "WEBP", quality=88, method=6)
        with Image.open(path) as probe:
            bad = forbidden_pixels(probe.convert("RGB"))
            if bad:
                raise ValueError(f"{name}: {bad} pikseli w barwach zastrzeżonych")
            item = {"id": name, "category": category, "width": im.width, "height": im.height, "description": description}
            manifest.append(manifest_entry(item, path, probe))
        catalog.append({**item, "subject": description, "prompt": "Proceduralnie: tools/textures/run28Futuro.py", "set": "run28"})
        done.append(im)
        print(f"{category}/{name}.webp {path.stat().st_size} B")
    update_index(HERE/"catalog.json", catalog)
    update_index(OUT/"manifest.json", manifest)
    if opts.sheet:
        sheet = Image.new("RGB", (4*420, 2*620), "#303642")
        for i, im in enumerate(done):
            im = ImageOps.contain(im, (400, 600))
            sheet.paste(im, (10+(i % 4)*420, 10+(i//4)*620))
        sheet.save(opts.sheet)
