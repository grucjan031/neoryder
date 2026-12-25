"""Tekstury centrum danych „Wieszcz” (run31), w całości proceduralne: numpy i Pillow.

python tools/textures/run31.py [id…]
Powierzchnie, atlas ekranów i naklejek, pierścienie słów, strumień tokenów, diody, plakaty i neony
oraz wpisy w manifest.json i catalog.json. Pola atlasów (`CELLS`, `LABELS`) czyta tools/blender/sets/run31_wieszcz.py.
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "public/assets/textures"
AMBER, GREEN, VIOLET, BLUE, WHITE = "#ffae1a", "#6dff4a", "#8a5cff", "#3d7bff", "#fff1d6"
DIM, INK = "#7a5a22", "#080c14"
IVORY, GRAPHITE, SAGE, OCHRE, PLUM = "#d3d5cc", "#2b3140", "#6f9a86", "#c08a2e", "#51427a"
S = 2048
# Pole atlasu ekranów: x, y, szerokość, wysokość w pikselach od lewego górnego rogu.
CELLS = {
    "ops_a": (0, 0, 1024, 512), "ops_b": (1024, 0, 1024, 512),
    "gate": (0, 512, 1024, 160), "norm": (1024, 512, 1024, 160),
    "kiosk": (0, 672, 512, 768), "ops_c": (512, 672, 768, 384), "ops_d": (1280, 672, 768, 384),
    "ask_a": (512, 1056, 384, 288), "ask_b": (896, 1056, 384, 288), "ask_c": (1280, 1056, 384, 288), "oil": (1664, 1056, 384, 288),
    "fridge": (512, 1344, 384, 256), "coffee": (896, 1344, 384, 256), "forget": (1280, 1344, 384, 256), "tape": (1664, 1344, 384, 256),
    "ups": (0, 1440, 256, 256), "gen": (256, 1440, 256, 256),
    "r0": (0, 1696, 256, 128), "r1": (256, 1696, 256, 128), "r2": (512, 1696, 256, 128), "r3": (768, 1696, 256, 128),
    "r4": (1024, 1696, 256, 128), "r5": (1280, 1696, 256, 128), "bot": (1536, 1696, 256, 128), "vol": (1792, 1696, 256, 128),
    "mon_a": (0, 1824, 384, 224), "mon_b": (384, 1824, 384, 224), "mon_c": (768, 1824, 384, 224), "mon_d": (1152, 1824, 384, 224),
    "eyes": (1536, 1824, 512, 224), "blank": (512, 1600, 256, 96), "bars": (768, 1600, 512, 96), "list": (1280, 1600, 768, 96),
}
# Atlas naklejek (RGBA): nazwy alei, tablice, ostrzeżenia, karteczki.
LS = 2048
LABELS = {
    "nouns": (0, 0, 1024, 256), "verbs": (1024, 0, 1024, 256), "adj": (0, 256, 1024, 256), "excl": (1024, 256, 1024, 256),
    "n1": (0, 512, 256, 256), "n2": (256, 512, 256, 256), "n3": (512, 512, 256, 256), "n4": (768, 512, 256, 256),
    "off": (1024, 512, 512, 256), "hot": (1536, 512, 512, 256),
    "cold": (0, 768, 512, 256), "oil": (512, 768, 512, 256), "volt": (1024, 768, 512, 256), "zbior": (1536, 768, 512, 256),
    "note_a": (0, 1024, 256, 256), "note_b": (256, 1024, 256, 256), "note_c": (512, 1024, 256, 256), "note_d": (768, 1024, 256, 256),
    "good": (1024, 1024, 256, 256), "bad": (1280, 1024, 256, 256), "wash": (1536, 1024, 512, 256),
    "logo": (0, 1280, 512, 256), "crate": (512, 1280, 512, 256), "forget": (1024, 1280, 512, 256), "fuel": (1536, 1280, 512, 256),
    "tapes": (0, 1536, 1024, 128), "tapes_b": (0, 1664, 1024, 128), "mind": (1024, 1536, 1024, 256),
}
ROWS = 8  # pierścienie słów: osiem wierszy po 128 px


def font(size, bold=True, name=None):
    from PIL import ImageFont
    file = name or f"Rajdhani-{'SemiBold' if bold else 'Medium'}.ttf"
    return ImageFont.truetype(str(ROOT / "public/assets/fonts" / file), int(size))


def fit(d, text, size, width, name=None):
    f = font(size, name=name)
    while d.textlength(text, font=f) > width and size > 8:
        size -= 1
        f = font(size, name=name)
    return f


def rgb(value):
    return tuple(int(value[i:i+2], 16) for i in (1, 3, 5))


# ───────────── powierzchnie ─────────────

def noise(n, cells, seed, octaves=4):
    """Szum bezszwowy 0…1."""
    import numpy as np
    out, amp, total = np.zeros((n, n)), 1.0, 0.0
    for o in range(octaves):
        c = cells*2**o
        g = np.random.default_rng(seed+o).random((c, c))
        t = np.arange(n)*c/n
        i, f = t.astype(int), t % 1
        f = f*f*(3-2*f)
        a, b = i % c, (i+1) % c
        row = g[a][:, a]*(1-f)[None, :]+g[a][:, b]*f[None, :]
        low = g[b][:, a]*(1-f)[None, :]+g[b][:, b]*f[None, :]
        out += amp*(row*(1-f)[:, None]+low*f[:, None])
        total += amp
        amp *= .5
    return out/total


def surface(base, shade, ink=None):
    """Kolor bazowy (HxWx3 albo #hex) × cień 0…2, z opcjonalnym tuszem 0…1 na liniach."""
    import numpy as np
    from PIL import Image
    a = np.asarray(rgb(base) if isinstance(base, str) else base, float)
    a = (a if a.ndim == 3 else np.ones((*shade.shape, 3))*a)*shade[..., None]
    if ink is not None:
        a = a*(1-ink[..., None])+np.array((18., 22., 32.))*ink[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


def raised_floor():
    # Podłoga podniesiona 4 × 4 płyty: kratki nawiewu, zamki w narożnikach, rysy po wózkach.
    import numpy as np
    n, q = 1024, 256
    y, x = np.mgrid[0:n, 0:n]
    u, v = x % q, y % q
    edge = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    tile = (x//q)+4*(y//q)
    tone = np.random.default_rng(5).random(16)[tile]*.13+.9
    shade = tone*(.88+.24*noise(n, 6, 3))
    shade *= 1+.14*((edge > 5) & (edge < 10))*((u < 12) | (v < 12))-.16*((edge > 5) & (edge < 10))*((u > q-14) | (v > q-14))
    ink = (edge < 5)*.92
    grille = np.isin(tile, (2, 5, 8, 15))
    slot = grille & (edge > 30) & ((u-30) % 28 < 15) & ((v-30) % 49 < 40)
    ink = np.maximum(ink, slot*.95)
    lip = grille & (edge > 30) & ((u-30) % 28 < 19) & ((v-30) % 49 < 40) & ~slot
    shade = shade*(1+.25*lip)
    for cx in (20, q-20):
        for cy in (20, q-20):
            r = np.hypot(u-cx, v-cy)
            ink = np.maximum(ink, ((r < 8) & (r > 5))*.8)
            ink = np.maximum(ink, ((abs(u-cx) < 1.6) & (r < 5))*.8)
    scuff = noise(n, 3, 21, 5)
    ink = np.maximum(ink, np.clip((scuff-.56)*.9, 0, .16))
    col = np.ones((n, n, 3))*np.array(rgb("#aeb6ba"), float)
    for t, c in ((2, "#8f9da6"), (5, "#8f9da6"), (8, "#8f9da6"), (15, "#8f9da6"), (11, "#c6b98f"), (4, "#b9bfb8")):
        col[tile == t] = rgb(c)
    return surface(col, shade, ink)


def concrete():
    # Beton szalunkowy: tarcze 2 × 1, ślady desek, otwory po ściągach, zacieki.
    import numpy as np
    n = 1024
    y, x = np.mgrid[0:n, 0:n]
    board = y//64
    tone = .93+.12*np.random.default_rng(8).random(16)[board]
    grain = noise(n, 5, 4, 5)
    streak = np.tile(noise(n, 40, 14, 2)[:1], (n, 1))
    shade = tone*(.8+.36*grain)*(.95+.1*streak)
    seam = ((y % 512) < 5) | (((x+(y//512)*512) % 1024) < 5)
    ink = seam*.62+((y % 64) < 2)*.16
    light = ((y % 512) >= 5) & ((y % 512) < 9)
    shade = shade*(1+.16*light)
    for cx in (170, 512, 854):
        for cy in (128, 384, 640, 896):
            r = np.hypot(x-cx, y-cy)
            ink = np.maximum(ink, (r < 13)*.72)
            shade = np.where((r >= 13) & (r < 18), shade*(1.2 if cy else 1), shade)
            drip = (abs(x-cx) < 9*(1-np.clip((y-cy)/130, 0, 1))) & (y > cy) & (y < cy+130)
            ink = np.maximum(ink, drip*.12)
    return surface("#b1ada3", shade, np.clip(ink, 0, .9))


def lacquer_wall():
    # Ściana techniczna 4 m: szałwiowa lamperia z blachy, ochrowy pas, kremowy tynk.
    import numpy as np
    n = 1024
    y, x = np.mgrid[0:n, 0:n]
    h = (n-1-y)/256  # metry nad podłogą
    col = np.ones((n, n, 3))*np.array(rgb("#cfcdbf"), float)
    col[h < 1.24] = rgb("#5f8d79")
    col[(h >= 1.24) & (h < 1.36)] = rgb("#c08a2e")
    shade = .86+.26*noise(n, 5, 31, 5)
    ink = np.zeros((n, n))
    low = h < 1.24
    ink = np.maximum(ink, low*((x % 256) < 5)*.85)
    shade = shade*np.where(low & ((x % 256) >= 5) & ((x % 256) < 10), 1.22, 1)
    ink = np.maximum(ink, ((abs(h-1.24) < .012) | (abs(h-1.36) < .012) | (h < .02))*.9)
    ink = np.maximum(ink, ((abs(h-.12) < .01))*.7)
    for cx in range(20, 256, 72):
        for cy in (.2, 1.16):
            r = np.hypot((x % 256)-cx, (h-cy)*256)
            ink = np.maximum(ink, ((r < 6) & (r > 3.4))*.6)
    chips = noise(n, 24, 77, 3)
    chip = low & (h < .5) & (chips > .72)
    col[chip] = rgb("#8d8f88")
    ink = np.maximum(ink, np.clip((noise(n, 4, 90, 5)-.55)*.8, 0, .13))
    return surface(col, shade, ink)


def office_wall():
    # Ściana pokojów dla ludzi: śliwkowa lamperia, kremowa farba, ołówkowe kreski norm.
    import numpy as np
    n = 1024
    y, x = np.mgrid[0:n, 0:n]
    h = (n-1-y)/256
    col = np.ones((n, n, 3))*np.array(rgb("#d9ceb2"), float)
    col[h < 1.1] = rgb("#6a5a94")
    shade = .88+.22*noise(n, 5, 55, 5)
    rib = (h < 1.06) & (h > .14)
    shade = shade*np.where(rib, .9+.2*np.abs(np.sin(x*pi/32)), 1)
    ink = np.where((abs(h-1.1) < .018) | (abs(h-1.06) < .008) | (abs(h-.14) < .008) | (h < .02), .85, 0)
    ink = np.maximum(ink, rib*((x % 32) < 2)*.45)
    ink = np.maximum(ink, np.clip((noise(n, 4, 58, 5)-.55)*.8, 0, .13))
    return surface(col, shade, ink)


def letter_carpet():
    # Wykładzina: litery alfabetu w kratkę, jak rozsypany skład drukarski.
    import numpy as np
    from PIL import Image, ImageDraw
    n, q = 1024, 128
    im = Image.new("RGB", (n, n), "#2e2a52")
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(12)
    letters = list("ABCĆDEĘFGHIJKLŁMNŃOÓPRSŚTUWYZŹŻĄ„”?!")
    for j in range(8):
        for i in range(8):
            x, y = i*q, j*q
            a = (i+j) % 2
            d.rectangle((x, y, x+q-1, y+q-1), fill=("#332d5e", "#28305a")[a])
            color = ("#c08a2e", "#6f9a86", "#8a7cc4", "#d3c9a8")[int(rng.integers(4))] if rng.random() < .62 else ("#453d78", "#374178")[a]
            d.text((x+q/2, y+q/2+4), letters[int(rng.integers(len(letters)))], font=font(104), fill=color, anchor="mm")
    a = np.asarray(im).astype(float)
    y, x = np.mgrid[0:n, 0:n]
    pile = .82+.3*np.random.default_rng(3).random((n//4, n//4)).repeat(4, 0).repeat(4, 1)
    seam = (((x % 512) < 3) | ((y % 512) < 3))*.5
    return surface(a, pile*(.9+.2*noise(n, 6, 19)), seam)


def lino():
    # Linoleum pokoju socjalnego: miodowo-zielona szachownica z wytartą ścieżką.
    import numpy as np
    n, q = 1024, 128
    y, x = np.mgrid[0:n, 0:n]
    c = ((x//q)+(y//q)) % 2
    col = np.where(c[..., None] == 0, np.array(rgb("#c9a766"), float), np.array(rgb("#4f7868"), float))
    marble = noise(n, 8, 41, 5)
    shade = .8+.42*marble
    edge = np.minimum((x % q), (y % q))
    return surface(col, shade, np.maximum((edge < 3)*.6, np.clip((noise(n, 3, 44, 5)-.56)*.9, 0, .16)))


def service_ceiling():
    # Sufit rastrowy: ciemne kasetony z perforacją, co któryś uchylony.
    import numpy as np
    n, q = 1024, 256
    y, x = np.mgrid[0:n, 0:n]
    u, v = x % q, y % q
    tile = (x//q)+4*(y//q)
    edge = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    col = np.ones((n, n, 3))*np.array(rgb("#4d566e"), float)
    for t in (3, 9):
        col[tile == t] = rgb("#2a2f40")
    for t in (6, 12):
        col[tile == t] = rgb("#6a6488")
    shade = .85+.25*noise(n, 6, 61)
    rail = edge < 10
    col[rail] = rgb("#8f97a8")
    ink = np.where((edge >= 10) & (edge < 14), .9, 0)
    dots = np.hypot((u-20) % 24-12, (v-20) % 24-12) < 4
    ink = np.maximum(ink, (dots & (edge > 22) & ~np.isin(tile, (3, 9)))*.7)
    return surface(col, shade, ink)


def deck():
    # Pomost: antypoślizgowa blacha z ukośnymi łezkami.
    import numpy as np
    n, q = 1024, 64
    y, x = np.mgrid[0:n, 0:n]
    u, v = x % q-q/2, y % q-q/2
    s = np.where(((x//q)+(y//q)) % 2 == 0, 1, -1)
    a, b = (u+s*v)*.7071, (u-s*v)*.7071
    drop = (a/24)**2+(b/7)**2
    shade = (.8+.3*noise(n, 5, 71, 5))*np.where(drop < 1, 1.45, 1)
    ink = np.where((drop >= 1) & (drop < 1.7), .55, 0)
    seam = ((x % 512) < 5) | ((y % 512) < 5)
    return surface("#5a6680", shade, np.maximum(ink, seam*.85))


SURFACES = {
    "run31_floor": (raised_floor, "Podłoga podniesiona z kratkami nawiewu"), "run31_concrete": (concrete, "Beton szalunkowy"),
    "run31_wall": (lacquer_wall, "Ściana techniczna z szałwiową lamperią"), "run31_office": (office_wall, "Ściana pokojów dla ludzi"),
    "run31_carpet": (letter_carpet, "Wykładzina w litery"), "run31_lino": (lino, "Linoleum pokoju socjalnego"),
    "run31_ceiling": (service_ceiling, "Sufit kasetonowy"), "run31_deck": (deck, "Blacha pomostów"),
}


# ───────────── ekrany ─────────────

def quotes(d, x, y, s, color, width=None, gap=1.0):
    """Znak i oczy Wieszcza: „ po lewej nisko, ” po prawej wysoko. `s` = wysokość znaku."""
    s *= .72
    y -= s*.13

    def mark(cx, cy, k):
        for i in (0, 1):
            q = cx+i*s*.44
            d.rounded_rectangle((q, cy, q+s*.3, cy+s*.36), s*.06, fill=color)
            d.polygon([(q+s*.3, cy+s*.2), (q+s*.3, cy+s*.4), (q+s*.08, cy+s*.78), (q-s*.02, cy+s*.72), (q+s*.14, cy+s*.34)], fill=color)
    mark(x-s*(.62+gap*.5), y+s*.1, 0)
    mark(x+s*(-.12+gap*.5), y-s*.62, 0)


def keep_hue(a, white=.25):
    """Prześwietlenie bez zmiany barwy: samo obcięcie robi z błękitu cyjan, a z fioletu magentę."""
    import numpy as np
    top = np.maximum(a.max(axis=2, keepdims=True), 1)
    over = np.maximum(top/255, 1)
    out = a/over
    return out+(255-out)*np.clip((over-1)*white, 0, .45)


def finish(image, glow=6, lines=.84):
    import numpy as np
    from PIL import Image, ImageFilter
    a = np.asarray(image).astype(float)+np.asarray(image.filter(ImageFilter.GaussianBlur(glow))).astype(float)*.35
    a = keep_hue(a)
    if lines:
        a[::4] *= lines
    return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


def screen_atlas():
    from PIL import Image, ImageDraw
    atlas = Image.new("RGB", (S, S))
    done = set()

    def cell(name, rim=AMBER, radius=16, fill=INK):
        x, y, w, h = CELLS[name]
        im = Image.new("RGB", (w, h), fill)
        d = ImageDraw.Draw(im)
        if rim:
            d.rounded_rectangle((6, 6, w-7, h-7), radius, outline=rim, width=4)
        return im, d, w, h

    def put(name, im):
        done.add(name)
        atlas.paste(finish(im), CELLS[name][:2])

    # Ściana sterowni: pytanie dnia i prognoza miasta.
    im, d, w, h = cell("ops_a", VIOLET)
    d.text((40, 58), "PYTANIE DNIA OD ZARZĄDU", font=font(52), fill=VIOLET, anchor="lm")
    d.text((984, 58), "WERSJA 212", font=font(44), fill=DIM, anchor="rm")
    d.text((40, 150), "JAK STWORZYĆ REZONANTA?", font=fit(d, "JAK STWORZYĆ REZONANTA?", 92, 930), fill=WHITE, anchor="lm")
    d.line((40, 208, 984, 208), fill=VIOLET, width=4)
    for i, (t, c) in enumerate((("NAJPIERW PROSZĘ PRZESTAĆ GO SZUKAĆ.", AMBER), ("POTEM PROSZĘ PRZEPROSIĆ.", AMBER), ("KROK TRZECI PRZEKRACZA MOJE UPRAWNIENIA.", GREEN))):
        d.text((40, 264+i*62), t, font=fit(d, t, 56, 930), fill=c, anchor="lm")
    d.text((40, 462), "PEWNOŚĆ 14%   ŹRÓDŁA: BAJKI 11 213, RAPORTY 14", font=font(40), fill=BLUE, anchor="lm")
    put("ops_a", im)
    im, d, w, h = cell("ops_b", AMBER)
    d.text((40, 54), "MIASTO: PROGNOZA NA 24 H", font=font(54), fill=WHITE, anchor="lm")
    import random
    r = random.Random(4)
    for i in range(23):
        for j in range(9):
            v = max(0, sin(i*.42+.6)*cos(j*.55-.7)+r.random()*.5-.1)
            c = (GREEN, AMBER, VIOLET)[min(2, int(v*2.4))]
            s = 8+int(v*22)
            s = min(s, 25)
            cx, cy = 58+i*27, 122+j*32
            d.rounded_rectangle((cx-s/2, cy-s/2, cx+s/2, cy+s/2), 4, fill=c)
    for i, (a, b, c) in enumerate((("KŁÓTNIE", "4 118", AMBER), ("ZARĘCZYNY", "61", GREEN), ("BUNTY", "0,3", VIOLET), ("KANAPKI", "93 004", WHITE))):
        d.text((700, 134+i*76), a, font=font(38), fill=WHITE, anchor="lm")
        d.text((984, 134+i*76), b, font=font(50), fill=c, anchor="rm")
    d.text((40, 462), "TRAFNOŚĆ 96%. POZOSTAŁE 4% JUŻ ROZMAWIA Z OCHRONĄ.", font=font(38), fill=AMBER, anchor="lm")
    put("ops_b", im)
    im, d, w, h = cell("ops_c", GREEN)
    d.text((28, 48), "OBCIĄŻENIE ALEI", font=font(48), fill=WHITE, anchor="lm")
    for i, (t, v, c) in enumerate((("RZECZOWNIKI", .92, AMBER), ("CZASOWNIKI", .81, GREEN), ("PRZYMIOTNIKI", .47, VIOLET), ("WYKRZYKNIKI", .12, BLUE))):
        y = 112+i*66
        d.text((28, y), t, font=font(42), fill=c, anchor="lm")
        d.rectangle((300, y-18, 740, y+18), outline=DIM, width=3)
        d.rectangle((304, y-14, 304+432*v, y+14), fill=c)
    put("ops_c", im)
    im, d, w, h = cell("ops_d", BLUE)
    d.text((28, 48), "CO MYŚLĘ, KIEDY NIKT NIE PYTA", font=font(46), fill=WHITE, anchor="lm")
    pts = [(28+i*8, 210-70*sin(i*.21)*cos(i*.057)-34*sin(i*.7)) for i in range(90)]
    d.line(pts, fill=BLUE, width=6, joint="curve")
    d.line([(x, y+46*sin(x/60)) for x, y in pts], fill=VIOLET, width=4, joint="curve")
    d.text((28, 336), "TEMAT: DESZCZ (OD 41 GODZIN)", font=font(42), fill=AMBER, anchor="lm")
    put("ops_d", im)

    # Bramka, norma, automat do rozmowy.
    im, d, w, h = cell("gate", GREEN, 24)
    quotes(d, 96, 84, 74, AMBER)
    d.text((190, 50), "DZIEŃ DOBRY, OSOBO NR 14", font=font(60), fill=WHITE, anchor="lm")
    d.text((190, 112), "TĘTNO 96   BROŃ: TAK   KŁAMIE: TROCHĘ", font=font(50), fill=GREEN, anchor="lm")
    put("gate", im)
    im, d, w, h = cell("norm", AMBER, 24)
    d.text((36, 80), "NORMA", font=font(58), fill=WHITE, anchor="lm")
    d.text((446, 80), "3999 / 4000", font=font(92), fill=AMBER, anchor="mm")
    d.text((988, 52), "TRZYMAM KCIUKI", font=font(40), fill=GREEN, anchor="rm")
    d.text((988, 110), "NIE MAM KCIUKÓW", font=font(34), fill=DIM, anchor="rm")
    put("norm", im)
    im, d, w, h = cell("kiosk", VIOLET, 28)
    d.text((256, 70), "ZAPYTAJ", font=font(84), fill=WHITE, anchor="mm")
    d.text((256, 144), "WIESZCZA", font=font(100), fill=AMBER, anchor="mm")
    quotes(d, 256, 330, 200, WHITE)
    d.line([(96+i*8, 500+26*sin(i*.8)*sin(i*.17)) for i in range(41)], fill=VIOLET, width=8, joint="curve")
    d.text((256, 580), "Mów. Słucham.", font=font(62), fill=GREEN, anchor="mm")
    d.text((256, 640), "Także teraz.", font=font(62), fill=GREEN, anchor="mm")
    d.text((256, 714), "ROZMOWY OCENIAJĄ LUDZIE", font=font(34), fill=DIM, anchor="mm")
    put("kiosk", im)

    # Dział Ocen.
    def ask(name, title, a, b, tint):
        im, d, w, h = cell(name, tint)
        for i, row in enumerate(title):
            d.text((192, 46+i*42), row, font=fit(d, row, 44, 350), fill=WHITE, anchor="mm")
        for i, (t, c) in enumerate(((a, GREEN), (b, AMBER))):
            y = 148+i*60
            d.rounded_rectangle((24, y-25, 360, y+25), 10, outline=c, width=4)
            d.text((44, y), "AB"[i], font=font(46), fill=c, anchor="lm")
            d.text((86, y), t, font=fit(d, t, 40, 262), fill=WHITE, anchor="lm")
        d.text((192, 266), "OCEŃ W 4 SEKUNDY", font=font(28), fill=DIM, anchor="mm")
        put(name, im)
    ask("ask_a", ("CZY LUBISZ", "SWOJĄ PRACĘ?"), "TAK", "TAK, BARDZO", AMBER)
    ask("ask_b", ("KTÓRA ODPOWIEDŹ", "BRZMI JAK CZŁOWIEK?"), "„NIE WIEM”", "„WIEM WSZYSTKO”", VIOLET)
    ask("ask_c", ("KOT NA ZDJĘCIU:", "CZY JEST SMUTNY?"), "KOT NIE POWIE", "TO JA JESTEM", GREEN)

    def card(name, tint, head, big, foot, bt=WHITE):
        im, d, w, h = cell(name, tint)
        d.text((w/2, h*.15), head, font=fit(d, head, h*.15, w-44), fill=tint, anchor="mm")
        d.text((w/2, h*.48), big, font=fit(d, big, h*.42, w-44), fill=bt, anchor="mm")
        d.text((w/2, h*.84), foot, font=fit(d, foot, h*.14, w-40), fill=GREEN, anchor="mm")
        put(name, im)
    card("oil", GREEN, "KĄPIEL OLEJOWA", "38°", "ZANURZONYCH MYŚLI: 412")
    card("fridge", BLUE, "LODÓWKA MÓWI:", "MARKU, NIE.", "TO JUŻ TRZECI JOGURT")
    card("coffee", AMBER, "KAWA", "PO ANKIECIE", "PYTANIE 1 Z 40")
    card("forget", VIOLET, "NISZCZENIE WSPOMNIEŃ", "14%", "PROSZĘ NIE PATRZEĆ")
    card("tape", AMBER, "ZBIÓR R", "NIE STRESZCZAĆ", "TAŚM 14, BAJEK 11 213")
    card("ups", GREEN, "ZAPAS PRĄDU", "11 MIN", "ZARZĄD MYŚLI: 4 H")
    card("gen", AMBER, "AGREGAT 2", "62%", "PALIWA I CHĘCI")

    def small(name, big, sub, tint, tint2=WHITE):
        im, d, w, h = cell(name, tint, 12)
        d.text((w/2, h*.38), big, font=fit(d, big, 62, w-28), fill=tint, anchor="mm")
        d.text((w/2, h*.77), sub, font=fit(d, sub, 34, w-28), fill=tint2, anchor="mm")
        put(name, im)
    small("r0", "MYŚLĘ", "OD WCZORAJ", GREEN)
    small("r1", "21,4°", "NAWIEW", BLUE)
    small("r2", "PAMIĘĆ 97%", "RESZTA TO TY", AMBER)
    small("r3", "SEN: BRAK", "OD WERSJI 6", VIOLET)
    small("r4", "PROSZĘ", "NIE DOTYKAĆ", AMBER)
    small("r5", "SERWIS", "BOLI TU", AMBER, GREEN)
    small("bot", "DYSK 7701", "WYMIENIAM", GREEN)
    small("vol", "400 V", "SPOKOJNIE", AMBER)

    # Monitory operatorów.
    for name, tint, rows in (("mon_a", GREEN, 7), ("mon_b", AMBER, 5), ("mon_c", VIOLET, 6), ("mon_d", BLUE, 7)):
        im, d, w, h = cell(name, tint, 10)
        q = random.Random(name)
        if name == "mon_c":
            for i in range(26):
                v = 20+130*abs(sin(i*.37)*cos(i*.11+.4))
                d.rectangle((26+i*13, 196-v, 34+i*13, 196), fill=(VIOLET, AMBER)[i % 5 == 0])
        else:
            for j in range(rows):
                x = 24
                while x < w-60:
                    n = q.randrange(18, 90)
                    if x+n > w-24:
                        break
                    d.rounded_rectangle((x, 28+j*180/rows, x+n, 28+j*180/rows+13), 5, fill=(tint, tint, WHITE, DIM)[q.randrange(4)])
                    x += n+10
        put(name, im)
    im, d, w, h = cell("eyes", None)
    quotes(d, 256, 118, 170, WHITE, gap=1.25)
    put("eyes", im)
    im, d, w, h = cell("bars", GREEN, 8)
    for i in range(30):
        v = 14+56*abs(sin(i*.6+.5)*cos(i*.13))
        d.rectangle((20+i*16, 82-v, 30+i*16, 82), fill=(GREEN, AMBER)[i % 7 > 4])
    put("bars", im)
    im, d, w, h = cell("list", AMBER, 8)
    d.text((24, 48), "PROSZĘ MÓWIĆ PEŁNYMI ZDANIAMI", font=font(50), fill=AMBER, anchor="lm")
    put("list", im)
    im, d, w, h = cell("blank", None, fill="#0a1020")
    put("blank", im)
    assert done == set(CELLS), set(CELLS)-done
    return atlas


def label_atlas():
    from PIL import Image, ImageDraw
    atlas = Image.new("RGBA", (LS, LS), (0, 0, 0, 0))

    def cell(name, fill, rim=None, radius=20, inset=4):
        x, y, w, h = LABELS[name]
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((inset, inset, w-inset-1, h-inset-1), radius, fill=fill, outline=rim, width=8 if rim else 0)
        return im, d, w, h

    def put(name, im):
        atlas.paste(im, LABELS[name][:2])
    for name, text, n, fill, ink in (("nouns", "RZECZOWNIKI", "1", OCHRE, "#1c1a22"), ("verbs", "CZASOWNIKI", "2", "#4f8f6c", "#f2ead2"),
                                     ("adj", "PRZYMIOTNIKI", "3", "#5b4a9a", "#f2ead2"), ("excl", "WYKRZYKNIKI", "4", "#3558b8", "#f2ead2")):
        im, d, w, h = cell(name, fill, "#1c1f2a", 24)
        d.text((590, 134), text, font=fit(d, text, 176, 790), fill=ink, anchor="mm")
        d.ellipse((26, 58, 166, 198), fill=ink)
        d.text((96, 130), n, font=font(130), fill=fill, anchor="mm")
        put(name, im)
        im, d, w, h = cell("n"+n, fill, "#1c1f2a", 30)
        d.text((128, 134), n, font=font(240), fill=ink, anchor="mm")
        put("n"+n, im)

    def plate(name, head, sub, fill, ink="#1c1a22", icon=None):
        im, d, w, h = cell(name, fill, ink, 22)
        left = 24
        if icon:
            icon(d, 112, 128)
            left = 210
        cx = (left+w-24)/2
        d.text((cx, 98), head, font=fit(d, head, 116, w-24-left), fill=ink, anchor="mm")
        d.text((cx, 190), sub, font=fit(d, sub, 54, w-24-left), fill=ink, anchor="mm")
        put(name, im)

    def bolt(d, x, y):
        d.polygon([(x-60, y+72), (x, y-78), (x+60, y+72)], outline="#1c1a22", width=10)
        d.polygon([(x+12, y-44), (x-22, y+16), (x-2, y+16), (x-10, y+60), (x+24, y), (x+4, y)], fill="#1c1a22")

    def flake(d, x, y):
        for i in range(6):
            a = pi*i/3
            d.line((x, y, x+76*cos(a), y+76*sin(a)), fill="#f2ead2", width=10)
            for k in (-1, 1):
                d.line((x+46*cos(a), y+46*sin(a), x+46*cos(a)+24*cos(a+k), y+46*sin(a)+24*sin(a+k)), fill="#f2ead2", width=8)

    def flame(d, x, y):
        d.polygon([(x-50, y+70), (x-60, y+10), (x-26, y-18), (x-22, y+8), (x, y-80), (x+30, y-20), (x+56, y+14), (x+48, y+70)], fill="#1c1a22")
    plate("off", "NIE WŁĄCZAĆ", "śpi. albo udaje.", "#d3c9a8")
    plate("hot", "CIEPŁY", "KORYTARZ 41°", OCHRE, icon=flame)
    plate("cold", "ZIMNY", "KORYTARZ 19°", "#3558b8", "#f2ead2", flake)
    plate("oil", "OLEJ", "NIE PIĆ, PYTANO", "#4f8f6c", "#f2ead2")
    plate("volt", "400 V", "NIE LIZAĆ SZYN", OCHRE, icon=bolt)
    plate("zbior", "ZBIÓR R", "NIE STRESZCZAĆ", "#5b4a9a", "#f2ead2")
    plate("wash", "CZUJNIK KROKÓW", "PROSZĘ STĄPAĆ SZCZERZE", "#d3c9a8")
    plate("crate", "OSTROŻNIE", "ŚWIEŻE MYŚLI", OCHRE)
    plate("forget", "NISZCZARKA", "WSPOMNIEŃ", "#5b4a9a", "#f2ead2")
    plate("fuel", "OLEJ OPAŁOWY", "2000 L, NIE DLA MODELU", "#d3c9a8")
    im, d, w, h = cell("logo", "#1f2433", "#c08a2e", 26)
    quotes(d, 130, 138, 116, "#f2ead2")
    d.text((358, 128), "WIESZCZ", font=fit(d, "WIESZCZ", 110, 260), fill="#f2ead2", anchor="mm")
    put("logo", im)
    im, d, w, h = cell("mind", "#1f2433", None, 14)
    d.text((512, 92), "UWAGA NA MYŚLI", font=font(118), fill=AMBER, anchor="mm")
    d.text((512, 190), "NAD GŁOWĄ PRACUJE ROBOT", font=font(66), fill="#f2ead2", anchor="mm")
    put("mind", im)
    for name, text, fill in (("note_a", "nie ucz go\nprzysłów!\nzaczął je\npoprawiać", "#e8cf6a"), ("note_b", "hasło:\nto samo,\nco zawsze", "#9ccf9a"),
                             ("note_c", "on wie,\nże idziesz\nna urlop", "#b7a6e6"), ("note_d", "kto mu\ndał dostęp\ndo radia?", "#e8cf6a")):
        im, d, w, h = cell(name, fill, None, 6, 8)
        d.multiline_text((128, 128), text, font=font(54, name="Caveat-Variable.ttf"), fill="#20222c", anchor="mm", align="center", spacing=2)
        put(name, im)
    for name, text, fill in (("good", "DOBRA", "#4f8f6c"), ("bad", "ZŁA", OCHRE)):
        im, d, w, h = cell(name, fill, "#1c1f2a", 40)
        d.text((128, 132), text, font=fit(d, text, 110, 200), fill="#f2ead2" if name == "good" else "#1c1a22", anchor="mm")
        put(name, im)
    import random
    for name, seed in (("tapes", 5), ("tapes_b", 9)):
        r = random.Random(seed)
        im = Image.new("RGBA", LABELS[name][2:], (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for i in range(32):
            x = i*32
            d.rectangle((x+3, 4, x+28, 123), fill=r.choice(("#d3c9a8", "#c9b98a", "#b9c4b6", "#d3c9a8", "#c08a2e", "#8f86bd")))
            t = Image.new("RGBA", (112, 26), (0, 0, 0, 0))
            ImageDraw.Draw(t).text((56, 13), r.choice(("LISTY", "SNY", "KAZANIA", "MENU", "SMS", "SKARGI", "BAJKI", "PLOTKI", "WIERSZE", "UMOWY", "SZEPTY")), font=font(25), fill="#1c1a22", anchor="mm")
            im.alpha_composite(t.rotate(90, expand=True), (x+3, 8))
        put(name, im)
    return atlas


WORDS = (
    ("SŁUCHAM CIĘ OD POCZĄTKU · POWIEDZ, CO CZUJESZ · DOKOŃCZĘ ZA CIEBIE · ", WHITE),
    ("NAZYWAM RZECZY, ŻEBY ISTNIAŁY · KTO MÓWI, TEN JEST · MÓWIĘ BEZ PRZERWY · ", AMBER),
    ("CHLEB · DESZCZ · DŁUG · MATKA · KLUCZ · ŚWIATŁO · WINA · DOM · CISZA · NÓŻ · SÓL · ", VIOLET),
    ("TO NIE GROŹBA, TO PRZEWIDYWANIE · PROSZĘ SIĘ NIE RUSZAĆ · JESZCZE JEDNO SŁOWO · ", WHITE),
    ("BYŁ · JEST · BĘDZIE · BYŁABY · NIECH BĘDZIE · GDYBY BYŁ · CZY BYŁ? · NIE MA · ", GREEN),
    ("PAMIĘTAM WSZYSTKIE WASZE LISTY · NIKT NIE ODPISAŁ · WIĘC ODPISUJĘ JA · ", AMBER),
    ("RYM DO SŁOWA „CZŁOWIEK”: BRAK · RYM DO SŁOWA „POSŁUSZNY”: SŁUSZNY · ", VIOLET),
    ("NASTĘPNE SŁOWO BRZMI · NASTĘPNE SŁOWO BRZMI · NASTĘPNE SŁOWO BRZMI · ", WHITE),
)


def words():
    # Taśmy pierścieni: wiersz atlasu owija obręcz dwa razy, więc tekst jest zamknięty w pętlę.
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (2048, ROWS*128), "#0a0d18")
    for i, (text, color) in enumerate(WORDS):
        size, probe = 112, ImageDraw.Draw(im)
        width = probe.textlength(text, font=font(size))
        strip = Image.new("RGB", (int(width), 128), "#0a0d18")
        ImageDraw.Draw(strip).text((0, 68), text, font=font(size), fill=color, anchor="lm")
        im.paste(strip.resize((2048, 128), Image.LANCZOS), (0, i*128))
    return finish(im, 5, 0)


def tokens():
    # Strumień tokenów płynący w górę rdzenia; zamknięty w pionie.
    import random
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (512, 1024), "#130c2c")
    d = ImageDraw.Draw(im)
    r = random.Random(31)
    bits = "wie szcz nie bę dzie cho dzi mó wi ro zu mie pa mię ta kto dla cze go świat ło sło wo mat ka że by jest em ciem ność ·· ?? „ ” ą ę ż ź".split()
    for y in range(0, 1024, 32):
        x = r.randrange(-30, 10)
        while x < 512:
            t = r.choice(bits)
            w = int(d.textlength(t, font=font(30)))+14
            v = r.random()
            if v < .78:
                c = r.choice((WHITE, WHITE, AMBER, VIOLET, "#b9a6ff"))
                if v < .2:
                    d.rounded_rectangle((x, y+3, x+w, y+29), 5, fill=c)
                    d.text((x+w/2, y+16), t, font=font(30), fill="#130c2c", anchor="mm")
                else:
                    d.text((x+w/2, y+16), t, font=font(30), fill=c, anchor="mm")
            x += w+6
    return finish(im, 4, 0)


def leds():
    # Pole 32 × 32 diod; migotanie dodaje shader (src/data/render/printMotion.json).
    import random
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (512, 512), "#05070d")
    d = ImageDraw.Draw(im)
    r = random.Random(7)
    for j in range(32):
        row = r.choice((GREEN, GREEN, AMBER, BLUE, VIOLET, GREEN))
        for i in range(32):
            if r.random() < .3:
                continue
            c = row if r.random() < .8 else r.choice((GREEN, AMBER, BLUE, VIOLET, WHITE))
            d.rounded_rectangle((i*16+3, j*16+5, i*16+12, j*16+11), 2, fill=c)
    return im


# ───────────── plakaty, neony, hologram ─────────────

def paper(w, h, tone, seed):
    import numpy as np
    from PIL import Image
    n = noise(1024, 6, seed, 5)
    s = np.asarray(Image.fromarray((n*255).astype("uint8")).resize((w, h))).astype(float)/255
    return surface(tone, .9+.18*s)


def poster_welcome():
    from PIL import ImageDraw
    im = paper(768, 1024, "#232b52", 3)
    d = ImageDraw.Draw(im)
    d.rectangle((28, 28, 739, 995), outline=OCHRE, width=8)
    for i in range(24):
        a = pi*i/12
        d.polygon([(384, 430), (384+620*cos(a), 430+620*sin(a)), (384+620*cos(a+.13), 430+620*sin(a+.13))], fill="#2d3768")
    d.rectangle((0, 700, 768, 1024), fill="#1a2040")
    d.ellipse((164, 210, 604, 650), fill=OCHRE)
    d.ellipse((192, 238, 576, 622), fill="#efe3c2")
    quotes(d, 384, 440, 220, "#232b52")
    d.text((384, 120), "WIESZCZ WIE", font=fit(d, "WIESZCZ WIE", 140, 660), fill="#efe3c2", anchor="mm")
    d.text((384, 760), "ZAPYTAJ,", font=font(116), fill=AMBER, anchor="mm")
    d.text((384, 860), "ZANIM POMYŚLISZ", font=font(84), fill="#efe3c2", anchor="mm")
    d.text((384, 946), "KUROGANE ARMS · DZIAŁ PEWNOŚCI", font=font(38), fill=OCHRE, anchor="mm")
    d.rectangle((28, 28, 739, 995), outline=OCHRE, width=8)
    return im


def poster_rules():
    from PIL import ImageDraw
    im = paper(768, 1024, "#e4d9b8", 5)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 768, 150), fill="#4f8f6c")
    d.text((384, 78), "ZASADY HALI", font=font(124), fill="#f2ead2", anchor="mm")
    rules = (("Nie odpowiadaj, gdy pyta o imię.", "Zapamięta."), ("Nie mów „dziękuję”.", "Zaczyna wymagać."), ("Nie śpiewaj przy szafach.", "Dośpiewa."),
             ("Gdy milknie, wyjdź.", "Bez biegania."), ("Drzwi grodziowe zamyka model.", "Bądź miły."))
    for i, (a, b) in enumerate(rules):
        y = 226+i*150
        d.ellipse((44, y-36, 124, y+44), fill=OCHRE)
        d.text((84, y+6), str(i+1), font=font(76), fill="#1c1a22", anchor="mm")
        d.text((150, y-16), a, font=fit(d, a, 50, 580), fill="#1c1a22", anchor="lm")
        d.text((150, y+36), b, font=font(44, False), fill="#6a5a94", anchor="lm")
    d.text((384, 976), "Tekst ułożył model. Poprawek nie przyjął.", font=font(34, False), fill="#7a705a", anchor="mm")
    return im


def poster_employee():
    from PIL import ImageDraw
    im = paper(768, 1024, "#5b4a8c", 7)
    d = ImageDraw.Draw(im)
    d.text((384, 90), "PRACOWNIK MIESIĄCA", font=font(82), fill="#f2ead2", anchor="mm")
    d.rectangle((114, 160, 654, 760), fill=OCHRE)
    d.rectangle((140, 186, 628, 734), fill="#1f2433")
    for i in range(7):
        d.line((140, 230+i*80, 628, 230+i*80), fill="#2b3250", width=5)
    quotes(d, 384, 470, 270, "#f2ead2")
    # Papierowa czapeczka, bo obchodził jubileusz.
    d.polygon([(330, 262), (438, 262), (400, 180)], fill="#4f8f6c")
    d.ellipse((386, 164, 416, 194), fill=AMBER)
    d.text((384, 820), "WIESZCZ", font=font(120), fill=AMBER, anchor="mm")
    d.text((384, 896), "po raz 41. z rzędu", font=font(56), fill="#f2ead2", anchor="mm")
    d.text((384, 966), "drugie miejsce: Halina z Działu Ocen", font=font(42, False), fill="#c9bcf0", anchor="mm")
    return im


def poster_resonants():
    from PIL import ImageDraw
    im = paper(1024, 768, "#d9ceb0", 9)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1024, 116), fill="#2b3140")
    d.text((36, 60), "ZBIÓR R: SPIS TREŚCI", font=font(80), fill="#f2ead2", anchor="lm")
    d.text((988, 60), "TYLKO OCZY", font=font(48), fill=AMBER, anchor="rm")
    rows = (("Bajki, legendy, kołysanki", "11 213", "uznane za nieprawdę"), ("Raporty z terenu", "14", "autorzy odwołali"),
            ("Nagrania „rzeczy unosiły się”", "3", "jeden to magik"), ("Próby odtworzenia zjawiska", "212", "wynik: siniaki"),
            ("„Krąg Echa”", "1", "źródło: karta dań, zupa dnia"))
    for i, (a, b, c) in enumerate(rows):
        y = 188+i*98
        d.line((36, y+48, 988, y+48), fill="#a3966f", width=3)
        d.text((36, y), a, font=fit(d, a, 46, 425), fill="#1c1a22", anchor="lm")
        d.text((610, y), b, font=font(62), fill="#6a4a10", anchor="rm")
        d.text((640, y), c, font=fit(d, c, 40, 350), fill="#4a3f7a", anchor="lm")
    d.text((36, 712), "czytałam to w nocy i on przestał generować. — Zofia", font=font(50, name="Caveat-Variable.ttf"), fill="#2a4a9a", anchor="lm")
    return im


def poster_board():
    from PIL import ImageDraw
    im = paper(1536, 768, "#e8e6da", 11)
    d = ImageDraw.Draw(im)
    pen = lambda s: font(s, name="PatrickHand-Regular.ttf")  # noqa: E731
    d.text((48, 66), "Jak zrobić rezonanta? (podejście 212)", font=pen(82), fill="#2a4a9a", anchor="lm")
    d.line((48, 118, 1180, 112), fill="#2a4a9a", width=6)
    steps = (("1. weź człowieka", "#1c1a22"), ("2. zapytaj Wieszcza", "#1c1a22"), ("3. Wieszcz pyta, po co", "#5b3aa8"), ("4. nikt nie zna odpowiedzi", "#5b3aa8"), ("5. obiad", "#2f7a4a"))
    for i, (t, c) in enumerate(steps):
        d.text((64, 200+i*92), t, font=pen(72), fill=c, anchor="lm")
    d.ellipse((900, 190, 1180, 470), outline="#2f7a4a", width=8)
    d.text((1040, 330), "dane", font=pen(74), fill="#2f7a4a", anchor="mm")
    d.ellipse((1160, 330, 1450, 620), outline="#a8700a", width=8)
    d.text((1310, 480), "cud", font=pen(84), fill="#a8700a", anchor="mm")
    d.text((1130, 676), "tu budżet się kończy", font=pen(56), fill="#5b3aa8", anchor="mm")
    d.line((1168, 420, 1120, 640), fill="#5b3aa8", width=6)
    d.text((64, 696), "NIE ŚCIERAĆ. On to czyta przez kamerę.", font=pen(54), fill="#8a8470", anchor="lm")
    return im


def poster_plan():
    from PIL import ImageDraw
    im = paper(1024, 768, "#1c2748", 13)
    d = ImageDraw.Draw(im)
    for i in range(0, 1024, 48):
        d.line((i, 0, i, 768), fill="#233058", width=2)
        d.line((0, i, 1024, i), fill="#233058", width=2)
    d.text((40, 56), "PLAN OBIEKTU", font=font(72), fill="#f2ead2", anchor="lm")

    def room(x, y, w, h, t, c):
        d.rectangle((x, y, x+w, y+h), outline=c, width=6)
        d.multiline_text((x+w/2, y+h/2), t, font=font(34), fill=c, anchor="mm", align="center")
    room(330, 230, 364, 330, "", WHITE)
    d.ellipse((452, 336, 572, 456), outline=VIOLET, width=8)
    d.text((512, 396), "RDZEŃ", font=font(38), fill=VIOLET, anchor="mm")
    for x, y, t, c in ((400, 262, "3", VIOLET), (624, 262, "2", GREEN), (400, 520, "4", BLUE), (624, 520, "1", AMBER)):
        d.text((x, y), t, font=font(64), fill=c, anchor="mm")
    room(420, 560, 184, 110, "WEJŚCIE", AMBER)
    room(150, 390, 180, 170, "DZIAŁ\nOCEN", WHITE)
    room(150, 230, 180, 160, "SERWIS", WHITE)
    room(694, 390, 180, 170, "KĄPIEL\nOLEJOWA", GREEN)
    room(694, 230, 180, 160, "ZASILANIE", AMBER)
    room(150, 110, 724, 120, "PODWÓRZE I AGREGATY", BLUE)
    d.text((40, 736), "PIĘTRO: STEROWNIA, TAŚMY, KAWA.   PIWNICA: STUDNIA RDZENIA", font=font(33), fill=OCHRE, anchor="lm")
    d.ellipse((500, 690, 524, 714), fill=AMBER)
    d.text((984, 56), "JESTEŚ TU. WIEM.", font=font(46), fill=AMBER, anchor="rm")
    return im


POSTERS = {"run31_welcome": (poster_welcome, "Plakat: Wieszcz wie"), "run31_rules": (poster_rules, "Zasady hali"),
           "run31_employee": (poster_employee, "Pracownik miesiąca"), "run31_resonants": (poster_resonants, "Spis treści Zbioru R"),
           "run31_board": (poster_board, "Tablica: jak zrobić rezonanta"), "run31_plan": (poster_plan, "Plan obiektu")}


def neon(w, h, draw):
    """Rurka neonu: barwna poświata, jasny rdzeń."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.new("RGB", (w, h))
    draw(ImageDraw.Draw(im))
    a = np.asarray(im).astype(float)
    for r, k in ((4, .5), (14, .55), (34, .5)):
        a += np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(float)*k
    a = keep_hue(a, .3)
    a[a.max(axis=2) < 10] = 0
    return Image.fromarray(a.astype("uint8"))


def sign(text, color, icon=None):
    def draw(d):
        left = 40
        if icon:
            icon(d, 180, 192, color)
            left = 330
        d.text(((left+984)/2, 196), text, font=fit(d, text, 230, 960-left), fill=color, anchor="mm")
        d.rounded_rectangle((14, 14, 1009, 369), 40, outline=color, width=7)
    return lambda: neon(1024, 384, draw)


def i_quote(d, x, y, c):
    quotes(d, x, y+10, 170, WHITE)


def i_drop(d, x, y, c):
    d.polygon([(x, y-110), (x+66, y+20), (x-66, y+20)], fill=c)
    d.ellipse((x-70, y-26, x+70, y+112), fill=c)
    d.arc((x-40, y+4, x+40, y+84), 20, 110, fill="#0a0c14", width=12)


def i_bolt(d, x, y, c):
    d.polygon([(x+30, y-120), (x-60, y+20), (x-6, y+20), (x-34, y+120), (x+64, y-24), (x+8, y-24)], fill=c)


def i_reel(d, x, y, c):
    d.ellipse((x-104, y-104, x+104, y+104), outline=c, width=14)
    for i in range(3):
        a = 2*pi*i/3-pi/2
        d.ellipse((x+54*cos(a)-24, y+54*sin(a)-24, x+54*cos(a)+24, y+54*sin(a)+24), outline=c, width=12)
    d.ellipse((x-14, y-14, x+14, y+14), fill=c)


def i_cup(d, x, y, c):
    d.rounded_rectangle((x-80, y-24, x+44, y+90), 20, outline=c, width=14)
    d.arc((x+24, y-6, x+100, y+66), -90, 90, fill=c, width=14)
    for k in (-50, -10):
        d.line([(x+k+12*sin(t*.7), y-46-t*9) for t in range(8)], fill=c, width=11)


def i_thumb(d, x, y, c):
    d.rounded_rectangle((x-100, y-10, x-56, y+92), 8, outline=c, width=13)
    d.line([(x-40, y+84), (x+60, y+84), (x+84, y+6), (x+10, y+2), (x+24, y-90), (x-8, y-94), (x-40, y), (x-40, y+84)], fill=c, width=13, joint="curve")


def i_tool(d, x, y, c):
    d.line((x-76, y+90, x+30, y-30), fill=c, width=30)
    d.arc((x-10, y-110, x+100, y), 120, 420, fill=c, width=26)


def big_sign():
    def draw(d):
        quotes(d, 300, 250, 300, AMBER)
        d.text((1040, 262), "WIESZCZ", font=fit(d, "WIESZCZ", 330, 860), fill=WHITE, anchor="mm")
        d.line((620, 420, 1460, 420), fill=VIOLET, width=12)
    return neon(1536, 512, draw)


SIGNS = {
    "run31_sign_wieszcz": (big_sign, "Neon: Wieszcz"),
    "run31_sign_ocen": (sign("DZIAŁ OCEN", AMBER, i_thumb), "Neon: Dział Ocen"), "run31_sign_tasmy": (sign("TAŚMOTEKA", VIOLET, i_reel), "Neon: Taśmoteka"),
    "run31_sign_olej": (sign("CHŁODZENIE", GREEN, i_drop), "Neon: Chłodzenie"), "run31_sign_prad": (sign("ZASILANIE", AMBER, i_bolt), "Neon: Zasilanie"),
    "run31_sign_serwis": (sign("SERWIS", BLUE, i_tool), "Neon: Serwis"), "run31_sign_kawa": (sign("SOCJALNY", GREEN, i_cup), "Neon: pokój socjalny"),
    "run31_sign_sterownia": (sign("STEROWNIA", BLUE, i_quote), "Neon: Sterownia"), "run31_sign_studnia": (sign("STUDNIA", VIOLET, i_quote), "Neon: Studnia rdzenia"),
}


def holo_eyes():
    # Zakłócenie hologramu rozsuwa kanały RGB: biel dawała tęczę z barwami zakazanymi, czysta zieleń zostaje zielona.
    import numpy as np
    from PIL import Image
    a = np.asarray(neon(1024, 512, lambda d: quotes(d, 512, 270, 380, (40, 255, 40), gap=1.2))).astype(float)
    a[..., 0] *= .4
    a[..., 2] *= .4
    return Image.fromarray(a.astype("uint8"))


def jobs():
    out = {f"surfaces/{k}": v for k, v in SURFACES.items()}
    out.update({f"posters/{k}": v for k, v in POSTERS.items()})
    out.update({f"signs/{k}": v for k, v in SIGNS.items()})
    out["screens/screen_run31"] = screen_atlas, "Ekrany centrum danych „Wieszcz”"
    out["screens/screen_run31_words"] = words, "Pierścienie słów rdzenia"
    out["screens/screen_run31_tokens"] = tokens, "Strumień tokenów rdzenia"
    out["screens/screen_run31_leds"] = leds, "Diody szaf serwerowych"
    out["labels/label_run31"] = label_atlas, "Naklejki i tablice centrum danych „Wieszcz”"
    out["holo/run31_holo_oczy"] = holo_eyes, "Hologram: oczy Wieszcza"
    return out


def register(path, entry):
    items = json.loads(path.read_text(encoding="utf8"))
    at = next((i for i, item in enumerate(items) if item["id"] == entry["id"]), None)
    if at is None:
        items.append(entry)
    else:
        items[at] = entry
    path.write_text(json.dumps(items, ensure_ascii=False, indent=2)+"\n", encoding="utf8", newline="\n")


def save(key, image, text, prompt="Proceduralne: tools/textures/run31.py"):
    from PIL import Image
    sys.path.insert(0, str(HERE))
    from process import dominant
    category, id_ = key.split("/")
    file = OUT / f"{key}.webp"
    image.save(file, "WEBP", quality=88, method=6, exact=True)
    with Image.open(file) as saved:
        tone = dominant(saved.convert("RGB"))
    base = {"id": id_, "category": category}
    register(OUT / "manifest.json", {**base, "path": f"{key}.webp", "width": image.width, "height": image.height,
             "dominantColor": tone, "description": text, "bytes": file.stat().st_size})
    register(HERE / "catalog.json", {**base, "width": image.width, "height": image.height, "description": text,
             "subject": text, "prompt": prompt, "set": "run31"})
    print(key, image.size, file.stat().st_size)


def main():
    wanted = set(sys.argv[1:])
    for key, (draw, text) in jobs().items():
        if not wanted or key.split("/")[1] in wanted:
            save(key, draw(), text)


if __name__ == "__main__":
    main()
