"""Tekstury fabryki chipów Kurogane Arms (run32), w całości proceduralne: numpy i Pillow.

python tools/textures/run32.py [id…]
Powierzchnie, atlas ekranów, atlas naklejek (płytki krzemowe, laminaty, numery kroków), plakaty, neony i hologram
oraz wpisy w manifest.json i catalog.json. Pola atlasów (`CELLS`, `LABELS`) czyta tools/blender/sets/run32_fabryka.py.
"""
import random
import sys
from math import cos, pi, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from run31 import (  # noqa: E402
    AMBER, BLUE, DIM, GREEN, INK, OCHRE, OUT, VIOLET, WHITE, finish, fit, font, i_bolt, i_cup, i_drop, i_tool, neon, noise, paper, register, rgb, sign, surface,
)

CREAM, NAVY, MINT, HONEY, LILAC, COAL = "#e6dfcb", "#263150", "#9ec7a4", "#d99a35", "#8e80c4", "#1c1a22"
S = LS = 2048
CELLS = {
    "line": (0, 0, 1024, 512), "yield": (1024, 0, 1024, 512),
    "litho": (0, 512, 1024, 256), "days": (1024, 512, 1024, 256),
    "menu": (0, 768, 512, 768), "melt": (512, 768, 512, 384), "wafer": (1024, 768, 512, 384), "eye": (1536, 768, 512, 384),
    "etch": (512, 1152, 384, 288), "bath": (896, 1152, 384, 288), "saw": (1280, 1152, 384, 288), "test": (1664, 1152, 384, 288),
    "pack": (512, 1440, 384, 288), "ship": (896, 1440, 384, 288), "wash": (1280, 1440, 384, 288), "rser": (1664, 1440, 384, 288),
    "air": (0, 1536, 512, 256), "robot": (0, 1792, 512, 256), "stop": (512, 1728, 512, 320),
    "m0": (1024, 1728, 256, 160), "m1": (1280, 1728, 256, 160), "m2": (1536, 1728, 256, 160), "m3": (1792, 1728, 256, 160),
    "m4": (1024, 1888, 256, 160), "m5": (1280, 1888, 256, 160), "m6": (1536, 1888, 256, 160), "m7": (1792, 1888, 256, 160),
}
LABELS = {
    **{f"s{i+1}": ((i % 8)*256, (i//8)*256, 256, 256) for i in range(10)},
    "logo": (512, 256, 512, 256), "chem": (1024, 256, 512, 256), "gown": (1536, 256, 512, 256),
    "disc_a": (0, 512, 512, 512), "disc_b": (512, 512, 512, 512), "board": (1024, 512, 1024, 512),
    "crate": (0, 1024, 512, 256), "crate_r": (512, 1024, 512, 256), "door": (1024, 1024, 512, 256), "robot": (1536, 1024, 512, 256),
    "acid": (0, 1280, 512, 256), "steam": (512, 1280, 512, 256), "bin": (1024, 1280, 512, 256), "soup": (1536, 1280, 512, 256),
    "note_a": (0, 1536, 256, 256), "note_b": (256, 1536, 256, 256), "note_c": (512, 1536, 256, 256), "note_d": (768, 1536, 256, 256),
    "tray": (1024, 1536, 512, 256), "keys": (1536, 1536, 512, 256),
    "hazard": (0, 1792, 1024, 128), "arrows": (1024, 1792, 1024, 128), "names": (0, 1920, 1024, 128), "mask": (1024, 1920, 256, 128),
    "collar": (1280, 1920, 512, 128), "floor4": (1792, 1920, 256, 128),
}
STEPS = (("KRZEM", AMBER), ("CIĘCIE", BLUE), ("PŁUKANIE", GREEN), ("ŚWIATŁO", AMBER), ("TRAWIENIE", VIOLET),
         ("BADANIE", BLUE), ("MONTAŻ", WHITE), ("TEST", GREEN), ("PAKOWANIE", AMBER), ("WYSYŁKA", GREEN))
SOLID = {AMBER: HONEY, BLUE: "#4666c8", GREEN: "#5fa86a", VIOLET: "#7a66c0", WHITE: CREAM}


def grid(n):
    import numpy as np
    return np.mgrid[0:n, 0:n]


# ───────────── powierzchnie ─────────────

def clean_floor():
    # Podłoga sali czystej: perforowane płyty 60 cm, lśniące, z jasną fugą; co ósma pełna.
    import numpy as np
    n, q = 1024, 256
    y, x = grid(n)
    u, v = x % q, y % q
    tile = x//q+4*(y//q)
    edge = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    tone = np.random.default_rng(3).random(16)[tile]*.1+.93
    shade = tone*(.92+.14*noise(n, 5, 8, 5))
    hole = np.hypot((u-28) % 25-12, (v-28) % 25-12)
    field = (edge > 26) & ~np.isin(tile, (3, 10))
    ink = np.where(field & (hole < 5.2), .82, 0)
    shade = shade*np.where(field & (hole >= 5.2) & (hole < 7.4) & (((u-28) % 25) > 12), 1.14, 1)
    ink = np.maximum(ink, (edge < 4)*.72)
    shade = shade*np.where((edge >= 4) & (edge < 9), 1.12, 1)
    ink = np.maximum(ink, np.clip((noise(n, 3, 17, 5)-.57)*.9, 0, .12))
    col = np.ones((n, n, 3))*np.array(rgb("#cfcfc2"), float)
    col[np.isin(tile, (3, 10))] = rgb("#b7bfae")
    return surface(col, shade, ink)


def clean_wall():
    # Ściana sali czystej 4 m: panele 1 m z zaokrągloną fugą, miodowy pas z numerami osi, listwa odbojowa.
    import numpy as np
    n = 1024
    y, x = grid(n)
    h = (n-1-y)/256
    col = np.ones((n, n, 3))*np.array(rgb("#d9d5c4"), float)
    col[h < 1.02] = rgb("#b9c4b0")
    col[(h >= 1.02) & (h < 1.2)] = rgb("#d99a35")
    shade = .92+.14*noise(n, 4, 21, 5)
    u = x % 256
    ink = np.where((u < 4) & ((h < 1.02) | (h > 1.2)), .7, 0)
    shade = shade*np.where((u >= 4) & (u < 14), 1.09, 1)*np.where(u > 244, .93, 1)
    ink = np.maximum(ink, ((abs(h-1.02) < .012) | (abs(h-1.2) < .012) | (h < .025) | (abs(h-.16) < .008))*.85)
    slot = (h > 2.3) & (h < 2.52) & (u > 60) & (u < 200) & ((u-60) % 20 < 9) & ((x//256) % 2 == 0)
    ink = np.maximum(ink, slot*.75)
    ink = np.maximum(ink, np.clip((noise(n, 4, 40, 5)-.57)*.7, 0, .1))
    return surface(col, shade, ink)


def wet_floor():
    # Posadzka strefy mokrej: oliwkowa żywica, kratki odpływu, wyżarte plamy i ślady wózków.
    import numpy as np
    n = 1024
    y, x = grid(n)
    base_ = noise(n, 6, 51, 5)
    col = np.ones((n, n, 3))*np.array(rgb("#7f8a6a"), float)
    burn = noise(n, 5, 63, 5)
    pale = np.clip((burn-.58)*7, 0, 1)[..., None]
    col = col*(1-pale)+np.array(rgb("#b9ab7c"), float)*pale
    shade = .78+.4*base_
    ring = np.abs(burn-.58) < .008
    ink = np.where(ring, .4, 0)
    ink = np.maximum(ink, np.clip((noise(n, 3, 70, 5)-.55)*1.1, 0, .22))
    u, v = (x-384) % 1024, (y-448) % 1024
    drain = (u < 256) & (v < 128)
    ink = np.where(drain, ((u % 22) < 11)*.9, ink)
    rim = (u < 268) & (v < 140) & ~((u > 12) & (v > 12) & (u < 256) & (v < 128))
    shade = np.where(drain, 1.1, shade)
    ink = np.where(rim, .75, ink)
    for c in (300, 700):
        t = np.abs(y-c-12*np.sin(x/1024*2*pi)) < 9
        ink = np.maximum(ink, t*np.clip(noise(n, 9, c, 3)-.3, 0, 1)*.5)
    return surface(col, shade, ink)


def grimy():
    # Beton zaplecza: zielona olejna lamperia, zacieki, łuszcząca się farba. Metr = 256 px.
    import numpy as np
    n = 1024
    y, x = grid(n)
    h = (n-1-y)/256
    grain, flake = noise(n, 6, 81, 5), noise(n, 9, 85, 5)
    col = np.ones((n, n, 3))*np.array(rgb("#a69f8d"), float)
    low = h < 1.5+.02*np.sin(x/1024*4*pi)
    col[low] = rgb("#6d8263")
    peel = low & (flake > .66)
    col[peel] = rgb("#b3ab97")
    shade = .76+.42*grain
    streak = np.tile(noise(n, 42, 96, 2)[:1], (n, 1))
    run = np.clip((streak-.6)*3, 0, 1)*np.clip((h-.2)/3.6, 0, 1)
    ink = np.clip(run*.42, 0, .4)
    ink = np.maximum(ink, (low & (abs(flake-.66) < .012))*.6)
    ink = np.maximum(ink, ((abs(h-1.5) < .014) | (h < .03))*.7)
    ink = np.maximum(ink, ((x % 512 < 3) & ~low)*.45)
    crack = np.abs(noise(n, 3, 99, 5)-.5) < .0035
    ink = np.maximum(ink, crack*.6)
    return surface(col, shade, ink)


def glaze():
    # Kafle 12,5 cm w strefie mokrej: seledyn i krem, zacieki i kilka wymienionych nie do pary.
    import numpy as np
    n, q = 1024, 64
    y, x = grid(n)
    u, v = x % q, y % q
    i, j = x//q, y//q
    r = np.random.default_rng(23)
    tone = r.random((16, 16))[j, i]
    col = np.ones((n, n, 3))*np.array(rgb("#9cbd9c"), float)
    col[tone > .7] = rgb("#aecbab")
    col[j % 8 == 2] = rgb("#e0d4b0")
    col[(tone > .975)] = rgb("#d99a35")
    edge = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    shade = (.9+.16*noise(n, 5, 27, 4))*np.where((u+v) < 26, 1.16, 1)
    ink = (edge < 2.5)*.66
    ink = np.maximum(ink, np.clip((np.tile(noise(n, 30, 33, 2)[:1], (n, 1))-.62)*2, 0, .25))
    return surface(col, shade, ink)


def canteen_floor():
    # Lastryko stołówki: krem z musztardowymi i oliwkowymi okruchami, mosiężne listwy co 1 m.
    import numpy as np
    from PIL import Image, ImageDraw
    n = 1024
    im = Image.new("RGB", (n, n), "#cdbf98")
    d = ImageDraw.Draw(im)
    r = random.Random(6)
    for _ in range(2600):
        cx, cy, s = r.random()*n, r.random()*n, 3+r.random()*10
        c = r.choice(("#b98a35", "#6f8a5c", "#6a5a94", "#efe6cb", "#54607c", "#a89a74"))
        shape = [(s*(.6+.5*r.random())*cos(2*pi*k/6), s*(.6+.5*r.random())*sin(2*pi*k/6)) for k in range(6)]
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -20 < cx+ox < n+20 and -20 < cy+oy < n+20:
                    d.polygon([(cx+ox+a, cy+oy+b) for a, b in shape], fill=c)
    y, x = grid(n)
    a = np.asarray(im).astype(float)
    edge = np.minimum(x % 512, y % 512)
    a[edge < 6] = rgb("#c08a2e")
    return surface(a, .9+.18*noise(n, 5, 14), ((edge >= 6) & (edge < 9))*.7+np.clip((noise(n, 3, 45, 5)-.57)*.8, 0, .12))


def canteen_wall():
    # Ściana stołówki 4 m: krem, a niżej szeroki wzór ze ścieżek układu scalonego.
    import numpy as np
    from PIL import Image, ImageDraw
    n = 1024
    im = Image.new("RGB", (n, n), "#dccfa9")
    d = ImageDraw.Draw(im)
    d.rectangle((0, 660, n, n), fill="#4c6a5a")
    r = random.Random(12)
    for k in range(9):
        y0 = 690+k*34
        x = 0
        color = ("#d99a35", "#86a88a", "#e0d4b0")[k % 3]
        pts = [(0, y0)]
        level = y0
        while x < n:
            x += 64*r.randint(1, 3)
            pts.append((min(x, n), level))
            step = r.choice((-34, 34, 0)) if x < n-128 else y0-level
            if x < n and step:
                level += step
                pts.append((min(x+abs(step), n), level))
                x += abs(step)
        pts[-1] = (n, y0)
        d.line(pts, fill=color, width=7, joint="curve")
        for px, py in pts[1:-1:3]:
            d.ellipse((px-10, py-10, px+10, py+10), fill=color)
            d.ellipse((px-4, py-4, px+4, py+4), fill="#4c6a5a")
    d.rectangle((0, 640, n, 662), fill="#c08a2e")
    d.rectangle((0, 990, n, n), fill="#2f3a4c")
    y, x = grid(n)
    return surface(np.asarray(im).astype(float), .9+.18*noise(n, 5, 57), np.clip((noise(n, 4, 58, 5)-.56)*.8, 0, .12)+((abs(y-640) < 3) | (abs(y-662) < 3))*.7)


def filter_ceiling():
    # Strop filtrów: plaster miodu w kasetonach 1,2 m, między nimi rama z zaworkami.
    import numpy as np
    n, q = 1024, 512
    y, x = grid(n)
    u, v = x % q, y % q
    edge = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    a, b = 32, 32*3**.5
    d1 = np.hypot((u % a)-a/2, (v % b)-b/2)
    d2 = np.hypot(((u+a/2) % a)-a/2, ((v+b/2) % b)-b/2)
    cell = np.minimum(d1, d2)
    col = np.ones((n, n, 3))*np.array(rgb("#7f8695"), float)
    lit = ((x//q)+(y//q)) % 2 == 0
    col[lit & (edge > 34)] = rgb("#a9a68f")
    frame = edge < 34
    col[frame] = rgb("#5b6478")
    ink = np.where(~frame & (cell > 13.2), .8, 0)
    shade = np.where(~frame, 1.12-cell/60, 1)*(.92+.14*noise(n, 5, 61))
    ink = np.maximum(ink, ((edge < 3) | (abs(edge-34) < 2.5))*.88)
    for cx in (17, q-17):
        for cy in (17, q-17):
            r = np.hypot(u-cx, v-cy)
            ink = np.maximum(ink, ((r < 9) & (r > 6))*.8)
    return surface(col, shade, ink)


def mesh_deck():
    # Pomost z kraty Wema: gęste płaskowniki, poprzeczki, spawy.
    import numpy as np
    n = 1024
    y, x = grid(n)
    bar = (x % 32) < 9
    cross = (y % 128) < 12
    tone = .85+.3*noise(n, 5, 72, 5)
    shade = tone*np.where(cross, 1.28, np.where(bar, 1.12, .5))
    ink = np.where(~bar & ~cross, .72, 0)
    ink = np.maximum(ink, (((x % 32) == 9) | ((y % 128) == 12))*.8)
    seam = ((x % 512) < 8) | ((y % 512) < 8)
    shade = np.where(seam, tone*1.35, shade)
    ink = np.where(seam, 0, ink)
    return surface("#79869a", shade, ink)


def facade():
    # Elewacja: blacha falista w ciepłej szarości z szerokim miodowym pasem ścieżki układu.
    import numpy as np
    n = 1024
    y, x = grid(n)
    rib = np.abs(((x % 64)/64)-.5)*2
    col = np.ones((n, n, 3))*np.array(rgb("#9aa0a0"), float)
    band = (y > 420) & (y < 520)
    col[band] = rgb("#d99a35")
    shade = (.78+.34*rib)*(.86+.24*noise(n, 5, 88, 5))
    ink = ((x % 64) < 3)*.5
    ink = np.maximum(ink, ((abs(y-420) < 4) | (abs(y-520) < 4) | (y % 512 < 4))*.8)
    ink = np.maximum(ink, np.clip((np.tile(noise(n, 36, 91, 2)[:1], (n, 1))-.6)*2, 0, .25)*(y > 520))
    return surface(col, shade, ink)


SURFACES = {
    "run32_clean": (clean_floor, "Perforowana podłoga sali czystej"), "run32_panel": (clean_wall, "Panele ścienne sali czystej"),
    "run32_wet": (wet_floor, "Wyżarta posadzka strefy mokrej"), "run32_grimy": (grimy, "Beton zaplecza z olejną lamperią"),
    "run32_glaze": (glaze, "Seledynowe kafle z zaciekami"), "run32_terrazzo": (canteen_floor, "Lastryko stołówki"),
    "run32_canteen": (canteen_wall, "Ściana stołówki ze wzorem ścieżek"), "run32_filter": (filter_ceiling, "Strop filtrów powietrza"),
    "run32_mesh": (mesh_deck, "Krata pomostów"), "run32_facade": (facade, "Elewacja fabryki"),
}


# ───────────── płytki i laminaty ─────────────

def wafer(n, seed, notch=True):
    """Tęczowa płytka krzemowa z rastrem układów; barwy bez cyjanu i magenty."""
    import numpy as np
    from PIL import Image
    y, x = np.mgrid[0:n, 0:n]
    c = (n-1)/2
    r, a = np.hypot(x-c, y-c)/c, np.arctan2(y-c, x-c)
    stops = [np.array(rgb(v), float) for v in ("#5a4fa8", "#d99a35", "#e9d9a0", "#6fae6a", "#4666c8", "#5a4fa8")]
    t = ((a/(2*pi)+.5+seed*.13+r*.35) % 1)*(len(stops)-1)
    i = np.minimum(t.astype(int), len(stops)-2)
    f = (t-i)[..., None]
    st = np.array(stops)
    col = st[i]*(1-f)+st[i+1]*f
    col = col*.62+np.array((150., 150., 158.))*.38
    q = n/15
    u, v = (x+q/2) % q, (y+q/2) % q
    street = (u < 3) | (v < 3)
    inner = r < .92
    col[street & inner] *= .35
    die = ((x//(q/3))+(y//(q/3))) % 2 == 0
    col[die & inner & ~street] *= .87
    col[(r > .92)] = (128, 132, 146)
    alpha = (r < .985)*255
    if notch:
        alpha[(np.hypot(x-c, y-(n-1)) < n*.03)] = 0
    col[(r > .955)] *= .5
    return Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha]).astype("uint8"), "RGBA")


def laminate(w, h):
    # Płyta główna: ścieżki, gniazda, podstawka pod układ, obrys opisowy.
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (w, h), "#2f5c40")
    d = ImageDraw.Draw(im)
    r = random.Random(32)
    for _ in range(120):
        x, y = r.randrange(0, w, 16), r.randrange(0, h, 16)
        pts = [(x, y)]
        for _ in range(r.randint(2, 5)):
            dx, dy = r.choice(((96, 0), (0, 64), (48, 48), (-48, 48), (64, 0)))
            x, y = x+dx, y+dy
            pts.append((x, y))
        d.line(pts, fill=r.choice(("#7fae6a", "#c9a24a", "#4f8a58")), width=5, joint="curve")
        d.ellipse((x-7, y-7, x+7, y+7), fill="#d9b85a")
    for cx in (w*.27, w*.73):
        s = h*.3
        d.rectangle((cx-s, h/2-s, cx+s, h/2+s), fill="#1c2230", outline="#d9b85a", width=7)
        for k in range(12):
            q = cx-s+(k+.5)*2*s/12
            d.rectangle((q-4, h/2-s-20, q+4, h/2-s), fill="#d9b85a")
            d.rectangle((q-4, h/2+s, q+4, h/2+s+20), fill="#d9b85a")
    for k in range(9):
        x = w*.45+(k % 3)*36
        y = 60+(k//3)*140
        d.rectangle((x, y, x+24, y+76), fill="#191c26", outline="#c9c2a8", width=3)
    d.rectangle((10, 10, w-11, h-11), outline="#c9c2a8", width=5)
    for x in (34, w-35):
        for y in (34, h-35):
            d.ellipse((x-16, y-16, x+16, y+16), fill="#0e121c", outline="#d9b85a", width=6)
    d.rectangle((w/2-215, h-70, w/2+215, h-20), fill="#2f5c40")
    d.text((w/2, h-44), "KA-7 WIESZCZ · REW. 213", font=font(40), fill="#e6dfcb", anchor="mm")
    return im


# ───────────── ekrany ─────────────

def screen_atlas():
    from PIL import Image, ImageDraw
    atlas, done = Image.new("RGB", (S, S)), set()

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

    # Linia dziesięciu kroków: schemat, na którym Twoja kropka zawsze jest odpadem.
    im, d, w, h = cell("line", AMBER)
    d.text((40, 54), "LINIA 10 KROKÓW", font=font(58), fill=WHITE, anchor="lm")
    d.text((984, 54), "TAKT 3,0 S", font=font(48), fill=GREEN, anchor="rm")
    pos = [(110+i*195, 160) for i in range(5)]+[(890-i*195, 320) for i in range(5)]
    d.line(pos[:5]+[(1002, 160), (1002, 320)]+pos[5:], fill=DIM, width=12, joint="curve")
    for i, ((x, y), (t, c)) in enumerate(zip(pos, STEPS)):
        d.ellipse((x-34, y-34, x+34, y+34), fill=c)
        d.text((x, y+3), str(i+1), font=font(50), fill=INK, anchor="mm")
        d.text((x, y+62), t, font=fit(d, t, 36, 170), fill=c, anchor="mm")
    d.text((40, 456), "KROK 0: TY.  STATUS: NIEPLANOWANY PYŁ", font=font(44), fill=AMBER, anchor="lm")
    put("line", im)
    im, d, w, h = cell("yield", GREEN)
    r = random.Random(5)
    for j in range(17):
        for i in range(17):
            u, v = i-8, j-8
            if u*u+v*v > 70:
                continue
            bad = r.random() < .08+.0025*(u*u+v*v)
            d.rectangle((52+i*24, 46+j*24, 72+i*24, 66+j*24), fill=AMBER if bad else (GREEN if r.random() > .12 else BLUE))
    d.ellipse((38, 34, 480, 476), outline=WHITE, width=5)
    d.text((740, 74), "UZYSK", font=font(56), fill=WHITE, anchor="mm")
    d.text((740, 180), "91,4%", font=font(170), fill=GREEN, anchor="mm")
    for i, (t, c) in enumerate((("DOBRE: DO WIESZCZA", GREEN), ("ZŁE: DO CZAJNIKÓW", AMBER), ("BARDZO ZŁE: DO ZARZĄDU", VIOLET))):
        d.text((526, 316+i*62), t, font=fit(d, t, 50, 460), fill=c, anchor="lm")
    put("yield", im)
    im, d, w, h = cell("litho", AMBER, 24)
    d.text((40, 62), "NAŚWIETLANIE", font=font(74), fill=AMBER, anchor="lm")
    d.text((984, 62), "WARSTWA 41 / 88", font=font(54), fill=WHITE, anchor="rm")
    d.rectangle((40, 112, 984, 150), outline=DIM, width=4)
    d.rectangle((46, 118, 46+int(932*41/88), 144), fill=AMBER)
    d.text((40, 204), "DOKŁADNOŚĆ: 2 ATOMY.  PROSZĘ NIE KICHAĆ.", font=font(52), fill=WHITE, anchor="lm")
    put("litho", im)
    im, d, w, h = cell("days", BLUE, 24)
    d.text((40, 76), "DNI BEZ WYPADKU", font=font(60), fill=WHITE, anchor="lm")
    d.text((984, 80), "0", font=font(120), fill=AMBER, anchor="rm")
    d.line((40, 132, 984, 132), fill=DIM, width=4)
    d.text((40, 190), "DNI BEZ RAPORTU O WYPADKU", font=font(52), fill=WHITE, anchor="lm")
    d.text((984, 190), "2 190", font=font(88), fill=GREEN, anchor="rm")
    put("days", im)
    im, d, w, h = cell("menu", GREEN, 28)
    d.text((256, 70), "STOŁÓWKA", font=font(92), fill=WHITE, anchor="mm")
    for i, (t, p, c) in enumerate((("ZUPA KRZEMOWA", "3", AMBER), ("KOTLET Z NADZORU", "7", AMBER), ("PIEROGI SERYJNE", "5", AMBER), ("KOMPOT (CZYSTY)", "1", GREEN), ("KOMPOT (ZWYKŁY)", "0", DIM))):
        y = 176+i*76
        d.text((32, y), t, font=fit(d, t, 52, 380), fill=c, anchor="lm")
        d.text((480, y), p, font=font(60), fill=WHITE, anchor="rm")
    d.line((32, 548, 480, 548), fill=GREEN, width=4)
    d.text((256, 604), "PRZERWA: 11 MINUT", font=font(50), fill=WHITE, anchor="mm")
    d.text((256, 664), "GRYZIENIE WLICZONE", font=font(46), fill=AMBER, anchor="mm")
    put("menu", im)
    im, d, w, h = cell("melt", AMBER)
    d.text((28, 52), "WYCIĄGANIE KRYSZTAŁU", font=fit(d, "WYCIĄGANIE KRYSZTAŁU", 50, 456), fill=WHITE, anchor="lm")
    d.text((28, 160), "1414°C", font=font(128), fill=AMBER, anchor="lm")
    d.line([(28+i*8, 270-16*sin(i*.3)-i*.6) for i in range(58)], fill=GREEN, width=7, joint="curve")
    d.text((28, 336), "2 MM NA MINUTĘ, BEZ POŚPIECHU", font=fit(d, "2 MM NA MINUTĘ, BEZ POŚPIECHU", 40, 456), fill=GREEN, anchor="lm")
    put("melt", im)
    im, d, w, h = cell("wafer", VIOLET)
    w1 = wafer(300, 1).convert("RGBA")
    im.paste(w1, (20, 42), w1)
    d.text((410, 90), "PYŁEK", font=font(56), fill=WHITE, anchor="mm")
    d.text((410, 180), "1", font=font(130), fill=AMBER, anchor="mm")
    d.text((410, 270), "WINNY:", font=font(46), fill=WHITE, anchor="mm")
    d.text((410, 326), "MAREK", font=font(56), fill=VIOLET, anchor="mm")
    put("wafer", im)
    im, d, w, h = cell("eye", BLUE)
    for k in range(6):
        for j in range(5):
            x, y = 40+k*74, 40+j*62
            d.rectangle((x, y, x+62, y+50), outline=BLUE, width=3)
            for m in range(3):
                d.line((x+8, y+10+m*14, x+20+((k*7+j*5+m*11) % 34), y+10+m*14), fill=(GREEN, AMBER, WHITE)[(k+j+m) % 3], width=4)
    d.ellipse((172, 92, 334, 254), outline=AMBER, width=9)
    d.line((306, 236, 400, 330), fill=AMBER, width=15)
    d.text((250, 356), "×40 000: TO KANAPKA", font=font(38), fill=WHITE, anchor="mm")
    put("eye", im)

    def card(name, tint, head, big, foot, bt=WHITE):
        im, d, w, h = cell(name, tint)
        d.text((w/2, h*.15), head, font=fit(d, head, h*.16, w-44), fill=tint, anchor="mm")
        d.text((w/2, h*.48), big, font=fit(d, big, h*.42, w-44), fill=bt, anchor="mm")
        d.text((w/2, h*.84), foot, font=fit(d, foot, h*.15, w-40), fill=GREEN if tint != GREEN else AMBER, anchor="mm")
        put(name, im)
    card("etch", VIOLET, "PLAZMA", "13,56 MHz", "NIE GRZAĆ OBIADU")
    card("bath", GREEN, "KĄPIEL 7 Z 9", "80°C", "CZYSTSZA NIŻ SUMIENIE ZARZĄDU")
    card("saw", BLUE, "DRUT DIAMENTOWY", "41 KM", "PLASTRÓW: 1 204")
    card("test", GREEN, "PYTANIE TESTOWE", "2 + 2 = ?", "ODPOWIEDŹ: A KTO PYTA?")
    card("pack", AMBER, "SKRZYŃ DZIŚ", "4 116", "PUSTYCH: NIE LICZYMY")
    card("ship", BLUE, "TRANSPORT", "DO WIEŻY", "ADRESAT: ON SAM")
    card("wash", GREEN, "PRALNIA", "WIRUJE", "KOMBINEZON 14: ZNÓW TY")
    card("rser", VIOLET, "SERIA R", "SZTUK 14", "ZAMÓWIENIE: BRAK. WYKONAĆ.")
    im, d, w, h = cell("air", GREEN)
    d.text((256, 62), "PRYSZNIC POWIETRZNY", font=fit(d, "PRYSZNIC POWIETRZNY", 54, 460), fill=WHITE, anchor="mm")
    d.text((256, 136), "PROSZĘ SIĘ OBRÓCIĆ", font=fit(d, "PROSZĘ SIĘ OBRÓCIĆ", 62, 460), fill=GREEN, anchor="mm")
    d.text((256, 206), "Z WDZIĘKIEM", font=font(52), fill=AMBER, anchor="mm")
    put("air", im)
    im, d, w, h = cell("robot", AMBER)
    d.text((256, 58), "PRACOWNIK MIESIĄCA", font=fit(d, "PRACOWNIK MIESIĄCA", 52, 460), fill=WHITE, anchor="mm")
    d.text((256, 136), "RAMIĘ NR 4", font=font(84), fill=AMBER, anchor="mm")
    d.text((256, 206), "URLOP: NIE ROZUMIE PYTANIA", font=fit(d, "URLOP: NIE ROZUMIE PYTANIA", 44, 460), fill=GREEN, anchor="mm")
    put("robot", im)
    im, d, w, h = cell("stop", AMBER)
    d.text((256, 60), "ZATRZYMANIE LINII", font=fit(d, "ZATRZYMANIE LINII", 58, 460), fill=WHITE, anchor="mm")
    d.text((256, 158), "41 000", font=font(120), fill=AMBER, anchor="mm")
    d.text((256, 232), "KREDYTÓW NA SEKUNDĘ", font=fit(d, "KREDYTÓW NA SEKUNDĘ", 46, 460), fill=AMBER, anchor="mm")
    d.text((256, 284), "POTRĄCIMY Z PENSJI", font=font(38), fill=GREEN, anchor="mm")
    put("stop", im)
    r = random.Random(9)
    for i in range(8):
        c = (AMBER, GREEN, BLUE, VIOLET)[i % 4]
        im, d, w, h = cell(f"m{i}", c, 12)
        if i % 3 == 0:
            for k in range(9):
                b = 14+r.random()*96
                d.rectangle((24+k*24, 138-b, 40+k*24, 138), fill=(c, WHITE)[k == 4])
        elif i % 3 == 1:
            d.line([(20+k*8, 82+38*sin(k*.5+i)*cos(k*.13)) for k in range(28)], fill=c, width=6, joint="curve")
            d.line((20, 130, 236, 130), fill=DIM, width=4)
        else:
            for k in range(5):
                d.text((22, 30+k*25), f"{r.randrange(1000, 9999)}", font=font(27), fill=c, anchor="lm")
                d.rectangle((90, 22+k*25, 90+r.randrange(30, 140), 37+k*25), fill=(c, WHITE)[k % 2])
        put(f"m{i}", im)
    missing = set(CELLS)-done
    assert not missing, missing
    return atlas


# ───────────── naklejki ─────────────

def label_atlas():
    from PIL import Image, ImageDraw
    atlas, done = Image.new("RGBA", (LS, LS), (0, 0, 0, 0)), set()

    def cell(name, fill, rim=None, radius=20, inset=4):
        x, y, w, h = LABELS[name]
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((inset, inset, w-inset-1, h-inset-1), radius, fill=fill, outline=rim, width=8 if rim else 0)
        return im, d, w, h

    def put(name, im):
        done.add(name)
        atlas.paste(im, LABELS[name][:2])
    for i, (_, c) in enumerate(STEPS):
        im, d, w, h = cell(f"s{i+1}", SOLID[c], COAL, 128, 8)
        d.text((128, 136), str(i+1), font=font(200 if i < 9 else 160), fill=COAL, anchor="mm")
        put(f"s{i+1}", im)

    def plate(name, head, sub, fill, ink=COAL):
        im, d, w, h = cell(name, fill, ink, 22)
        d.text((w/2, 98), head, font=fit(d, head, 116, w-48), fill=ink, anchor="mm")
        d.text((w/2, 190), sub, font=fit(d, sub, 54, w-48), fill=ink, anchor="mm")
        put(name, im)
    plate("chem", "ROZTWÓR 7", "NIE MIESZAĆ Z ROZTWOREM 7", "#8fb98f")
    plate("gown", "KOMBINEZONY", "ROZMIAR: PRZYBLIŻONY", CREAM)
    plate("crate", "UKŁADY KA-7", "NIE WSTRZĄSAĆ. MYŚLĄ.", HONEY)
    plate("crate_r", "SERIA R", "ZABAWKI (WPISAĆ: ZABAWKI)", "#7a66c0", CREAM)
    plate("door", "TYLKO PRZEZ ŚLUZĘ", "te drzwi nie istnieją", CREAM)
    plate("robot", "RAMIĘ NR 4", "NIE KARMIĆ", "#4666c8", CREAM)
    plate("acid", "KWAS", "SZCZYPIE", HONEY)
    plate("steam", "PARA", "CO KILKA SEKUND", CREAM)
    plate("bin", "ODRZUTY", "DO CZAJNIKÓW", "#5fa86a")
    plate("soup", "ZUPA KRZEMOWA", "MOŻE ZAWIERAĆ ZUPĘ", CREAM)
    im, d, w, h = cell("logo", NAVY, "#d99a35", 26)
    d.text((256, 98), "KUROGANE", font=fit(d, "KUROGANE", 120, 440), fill=CREAM, anchor="mm")
    d.text((256, 194), "DZIAŁ KRZEMU", font=font(62), fill=HONEY, anchor="mm")
    put("logo", im)
    for name, seed in (("disc_a", 1), ("disc_b", 4)):
        put(name, wafer(512, seed))
    put("board", laminate(1024, 512))
    for name, text, fill in (("note_a", "ramię 4\nmacha,\nnie\nodmachiwać", "#e8cf6a"), ("note_b", "kto położył\nkanapkę\npod mikro-\nskopem?", "#9ccf9a"),
                             ("note_c", "drzwi\npodparte,\nbo śluza\nśpiewa", "#b7a6e6"), ("note_d", "zmiana 3\nszuka\nzmiany 2", "#e8cf6a")):
        im, d, w, h = cell(name, fill, None, 6, 8)
        d.multiline_text((128, 128), text, font=font(48, name="Caveat-Variable.ttf"), fill="#20222c", anchor="mm", align="center", spacing=0)
        put(name, im)
    # Tacka z gotowymi układami.
    im, d, w, h = cell("tray", "#2b3140", None, 10, 0)
    for i in range(8):
        for j in range(4):
            x, y = 14+i*62, 10+j*61
            d.rectangle((x, y, x+50, y+48), fill="#c9a24a")
            d.rectangle((x+7, y+7, x+43, y+41), fill="#1c2230")
            d.rectangle((x+15, y+14, x+35, y+34), fill=("#8e80c4", "#d99a35", "#5fa86a")[(i*3+j) % 3])
    put("tray", im)
    im, d, w, h = cell("keys", "#2b3140", None, 14, 0)
    for i in range(12):
        for j in range(5):
            c = (CREAM, HONEY, MINT, LILAC)[0 if (i*5+j*7) % 11 else 1+(i+j) % 3]
            d.rounded_rectangle((12+i*41, 14+j*47, 46+i*41, 54+j*47), 7, fill=c)
    put("keys", im)
    for name, a, b in (("hazard", HONEY, COAL), ("arrows", None, HONEY)):
        im = Image.new("RGBA", LABELS[name][2:], (0, 0, 0, 0) if a is None else a)
        d = ImageDraw.Draw(im)
        for k in range(-1, 9):
            x = k*128
            d.polygon([(x, 128), (x+64, 128), (x+128, 0), (x+64, 0)] if a else [(x+10, 14), (x+50, 14), (x+104, 64), (x+50, 114), (x+10, 114), (x+64, 64)], fill=b)
        put(name, im)
    im = Image.new("RGBA", LABELS["names"][2:], (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for k, t in enumerate(("HALINA", "MAREK", "ZOFIA", "JUREK", "IRENA", "RAMIĘ 4", "ANTEK", "???")):
        d.rounded_rectangle((k*128+6, 20, k*128+121, 108), 10, fill=CREAM, outline=COAL, width=5)
        d.text((k*128+64, 66), t, font=fit(d, t, 50, 100), fill=COAL, anchor="mm")
    put("names", im)
    im, d, w, h = cell("mask", "#7a66c0", COAL, 14)
    d.text((128, 68), "MASKA R", font=font(52), fill=CREAM, anchor="mm")
    put("mask", im)
    im, d, w, h = cell("collar", "#2b2450", "#8a5cff", 14)
    d.text((256, 68), "R-14 · OBROŻA CICHA", font=fit(d, "R-14 · OBROŻA CICHA", 60, 470), fill="#cfc2ff", anchor="mm")
    put("collar", im)
    im, d, w, h = cell("floor4", CREAM, COAL, 14)
    d.text((128, 68), "NIE STÓJ", font=font(60), fill=COAL, anchor="mm")
    put("floor4", im)
    missing = set(LABELS)-done
    assert not missing, missing
    return atlas


# ───────────── plakaty ─────────────

def suit(d, x, y, s, fill, line=COAL, helm=AMBER):
    """Ludzik w kombinezonie: `s` = wysokość."""
    k = s/10
    d.rounded_rectangle((x-1.7*k, y-6.4*k, x+1.7*k, y-2.6*k), k, fill=fill, outline=line, width=max(3, int(k*.22)))
    for a in (-1, 1):
        d.line((x+a*1.6*k, y-5.8*k, x+a*2.9*k, y-3.4*k), fill=fill, width=int(1.1*k))
        d.rounded_rectangle((x+a*.95*k-.75*k, y-3*k, x+a*.95*k+.75*k, y), .5*k, fill=fill, outline=line, width=max(3, int(k*.22)))
    d.ellipse((x-1.7*k, y-9.8*k, x+1.7*k, y-6.2*k), fill=fill, outline=line, width=max(3, int(k*.22)))
    d.rounded_rectangle((x-1.1*k, y-8.9*k, x+1.1*k, y-7.6*k), .4*k, fill=helm, outline=line, width=max(3, int(k*.18)))


def poster_dust():
    from PIL import ImageDraw
    im = paper(768, 1024, "#3a4a7c", 3)
    d = ImageDraw.Draw(im)
    r = random.Random(2)
    for _ in range(260):
        x, y, q = r.randrange(768), r.randrange(150, 760), r.random()*7+2
        d.ellipse((x-q, y-q, x+q, y+q), fill=r.choice(("#5a6ba4", "#d99a35", "#8e80c4")))
    d.ellipse((134, 190, 634, 690), fill="#d99a35", outline=COAL, width=10)
    suit(d, 384, 668, 420, CREAM)
    d.text((384, 92), "PYŁ TO WRÓG", font=font(132), fill=CREAM, anchor="mm")
    d.rectangle((0, 760, 768, 1024), fill=COAL)
    d.text((384, 836), "TY TEŻ JESTEŚ Z PYŁU", font=fit(d, "TY TEŻ JESTEŚ Z PYŁU", 92, 700), fill=AMBER, anchor="mm")
    d.text((384, 924), "prosimy zostać na zewnątrz", font=font(56, False), fill=CREAM, anchor="mm")
    d.text((384, 984), "KUROGANE ARMS · DZIAŁ KRZEMU", font=font(34), fill=HONEY, anchor="mm")
    return im


def poster_gown():
    from PIL import ImageDraw
    im = paper(768, 1024, CREAM, 5)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 768, 130), fill="#5fa86a")
    d.text((384, 70), "JAK WŁOŻYĆ KOMBINEZON", font=fit(d, "JAK WŁOŻYĆ KOMBINEZON", 90, 700), fill=CREAM, anchor="mm")
    steps = ("Buty.", "Drugie buty na buty.", "Kaptur. Oddychać oszczędnie.", "Zamek. Do końca. Jeszcze.", "Przypomnieć sobie o toalecie.", "Zdjąć wszystko.")
    for i, t in enumerate(steps):
        y = 212+i*126
        d.ellipse((40, y-44, 128, y+44), fill=("#d99a35", "#7a66c0")[i > 3], outline=COAL, width=6)
        d.text((84, y+4), str(i+1), font=font(76), fill=COAL if i < 4 else CREAM, anchor="mm")
        d.text((160, y), t, font=fit(d, t, 60, 460), fill=COAL, anchor="lm")
        suit(d, 690, y+52, 104, ("#c9c2a8", "#c9c2a8", "#a9c4a8", "#a9c4a8", "#8e80c4", "#d99a35")[i])
        d.line((40, y+62, 728, y+62), fill="#b9ad8c", width=3)
    d.text((384, 976), "Rekord zmiany: 41 minut (Jurek, nadal w środku)", font=font(38, False), fill="#6a5a94", anchor="mm")
    return im


def poster_robot():
    from PIL import ImageDraw
    im = paper(768, 1024, "#5b4a8c", 7)
    d = ImageDraw.Draw(im)
    d.text((384, 66), "PRACOWNIK MIESIĄCA", font=font(80), fill=CREAM, anchor="mm")
    d.rectangle((114, 150, 654, 770), fill=HONEY)
    d.rectangle((140, 176, 628, 744), fill="#1f2a48")
    line = [(384, 700), (384, 600), (270, 430), (470, 330)]
    d.line(line, fill=CREAM, width=62, joint="curve")
    d.line(line, fill=HONEY, width=16, joint="curve")
    d.rectangle((280, 676, 488, 744), fill="#8894a8", outline=COAL, width=6)
    for x, y in line[1:]:
        d.ellipse((x-44, y-44, x+44, y+44), fill="#8894a8", outline=COAL, width=7)
    for k in (-1, 1):
        d.line((470, 330, 470+k*40, 250), fill="#8894a8", width=20)
    d.ellipse((440, 192, 500, 252), fill=AMBER)
    d.polygon([(428, 196), (512, 196), (470, 122)], fill="#5fa86a", outline=COAL)
    d.text((384, 830), "RAMIĘ NR 4", font=font(116), fill=AMBER, anchor="mm")
    d.text((384, 910), "nie spóźnia się, nie je, nie pyta", font=font(50), fill=CREAM, anchor="mm")
    d.text((384, 972), "drugie miejsce: Ramię nr 3", font=font(44, False), fill="#c9bcf0", anchor="mm")
    return im


def poster_plan():
    from PIL import ImageDraw
    im = paper(1024, 768, "#1c2748", 13)
    d = ImageDraw.Draw(im)
    for i in range(0, 1024, 48):
        d.line((i, 0, i, 768), fill="#233058", width=2)
        d.line((0, i, 1024, i), fill="#233058", width=2)
    d.text((36, 50), "LINIA: IDŹ ZA POJEMNIKAMI", font=font(62), fill=CREAM, anchor="lm")

    def room(x0, x1, z0, z1, t, c, n=""):
        q = lambda x, z: (512+x*15, 372+z*11)  # noqa: E731
        (a, b), (e, f) = q(x0, z0), q(x1, z1)
        d.rectangle((a, b, e, f), outline=c, width=6)
        d.multiline_text(((a+e)/2, (b+f)/2), t, font=font(32), fill=c, anchor="mm", align="center")
        if n:
            d.ellipse((a+8, b+8, a+46, b+46), fill=c)
            d.text((a+27, b+28), n, font=font(34), fill="#1c2748", anchor="mm")
    room(-30, -12, 14, 26, "KRYSZTAŁY", AMBER, "1")
    room(-12, 4, 14, 26, "HOL", WHITE)
    room(4, 16, 14, 26, "CIĘCIE", BLUE, "2")
    room(16, 30, 14, 26, "PŁUKANIE", GREEN, "3")
    room(-18, 18, -8, 14, "", AMBER, "4")
    d.text((512, 405), "HALA ŚWIATŁA", font=font(60), fill=AMBER, anchor="mm")
    room(-30, -18, -8, 14, "TRAWIENIE", VIOLET, "5")
    room(18, 30, -8, 14, "MEDIA\n(BRUD)", OCHRE)
    room(-30, -14, -20, -8, "BADANIE", BLUE, "6")
    room(-14, 8, -20, -8, "MONTAŻ", WHITE, "7")
    room(8, 30, -20, -8, "TEST, PACZKI", GREEN, "8")
    d.text((36, 730), "PIĘTRO: STOŁÓWKA, PRALNIA, WIATR.   DÓŁ: TO, O CO NIE PYTAMY", font=font(34), fill=HONEY, anchor="lm")
    d.text((988, 100), "JESTEŚ W HOLU. ZDEJMIJ BUTY.", font=font(40), fill=AMBER, anchor="rm")
    return im


def poster_series():
    from PIL import ImageDraw
    im = paper(1024, 768, "#d9ceb0", 9)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1024, 112), fill="#5b4a9a")
    d.text((36, 58), "SERIA R: KARTA WYROBU", font=font(66), fill=CREAM, anchor="lm")
    d.text((988, 58), "14 SZTUK", font=font(54), fill=AMBER, anchor="rm")
    d.arc((60, 170, 420, 560), 100, 440, fill="#2b3140", width=46)
    d.arc((60, 170, 420, 560), 118, 250, fill="#8a5cff", width=12)
    d.rounded_rectangle((180, 500, 300, 600), 14, fill="#c9a24a", outline=COAL, width=7)
    d.rectangle((208, 522, 272, 578), fill="#1c2230")
    d.text((240, 660), "wymiar: szyja", font=font(44), fill="#4a3f7a", anchor="mm")
    rows = (("Przeznaczenie", "nie dotyczy"), ("Odbiorca", "Zbiór R, wieża"), ("Działanie", "ucisza echo"), ("Próby", "patrz: nie patrz"), ("Zużyte sztuki", "13"), ("Podpis", "zamazany, dwa razy"))
    for i, (a, b) in enumerate(rows):
        y = 180+i*80
        d.text((470, y), a, font=font(44), fill="#6a5a3a", anchor="lm")
        d.text((988, y), b, font=fit(d, b, 48, 230), fill=COAL, anchor="rm")
        d.line((470, y+38, 988, y+38), fill="#a3966f", width=3)
    d.text((470, 690), "Czternasta wróciła. Pusta. — Irena", font=font(42, name="Caveat-Variable.ttf"), fill="#2a4a9a", anchor="lm")
    return im


def poster_board():
    from PIL import ImageDraw
    im = paper(1536, 768, "#e8e6da", 11)
    d = ImageDraw.Draw(im)
    pen = lambda s: font(s, name="PatrickHand-Regular.ttf")  # noqa: E731
    d.text((48, 66), "Tablica pomysłów załogi (czytamy wszystkie!)", font=pen(74), fill="#2a4a9a", anchor="lm")
    d.line((48, 116, 1290, 110), fill="#2a4a9a", width=6)
    rows = (("okno", "ODRZUCONO: wpada pył", "#1c1a22"), ("krzesła dla zmiany nocnej", "ODRZUCONO: krzesła pylą", "#1c1a22"), ("premia", "wydrukowano ulotkę o premii", "#5b3aa8"),
            ("żeby Ramię nr 4 przestało machać", "ono nie macha. ono liczy.", "#5b3aa8"), ("co to jest seria R?", "pomysłodawca zmienił miejsce pracy", "#a8700a"))
    for i, (a, b, c) in enumerate(rows):
        y = 194+i*96
        d.text((60, y), "· "+a, font=fit(d, a, 62, 690, "PatrickHand-Regular.ttf"), fill="#2f7a4a", anchor="lm")
        d.text((800, y), b, font=fit(d, b, 62, 690, "PatrickHand-Regular.ttf"), fill=c, anchor="lm")
    d.text((60, 702), "Dziękujemy! Nagrodą jest dalsza praca.", font=pen(58), fill="#8a8470", anchor="lm")
    return im


POSTERS = {"run32_dust": (poster_dust, "Plakat: pył to wróg"), "run32_gown": (poster_gown, "Instrukcja kombinezonu"),
           "run32_robot": (poster_robot, "Pracownik miesiąca: Ramię nr 4"), "run32_plan": (poster_plan, "Plan linii"),
           "run32_series": (poster_series, "Karta wyrobu serii R"), "run32_ideas": (poster_board, "Tablica pomysłów załogi")}


# ───────────── neony, hologram ─────────────

def step_sign(n, text, color):
    def draw(d):
        d.ellipse((44, 56, 316, 328), outline=color, width=16)
        d.text((180, 200), str(n), font=font(220 if n < 10 else 170), fill=color, anchor="mm")
        d.text((670, 200), text, font=fit(d, text, 210, 610), fill=color, anchor="mm")
        d.line((356, 330, 984, 330), fill=color, width=8)
    return lambda: neon(1024, 384, draw)


def big_sign():
    def draw(d):
        d.text((768, 196), "KUROGANE KRZEM", font=fit(d, "KUROGANE KRZEM", 300, 1400), fill=WHITE, anchor="mm")
        # Ścieżki układu zamiast podkreślenia.
        for k, c in enumerate((AMBER, AMBER, GREEN)):
            y = 356+k*42
            d.line([(90, y), (420+k*60, y), (460+k*60, y+26), (1060-k*70, y+26), (1100-k*70, y), (1446, y)], fill=c, width=10, joint="curve")
            for x in (90, 1446):
                d.ellipse((x-15, y-15, x+15, y+15), fill=c)
    return neon(1536, 512, draw)


def floor_lane():
    """Pas marszruty „za pojemnikami”: dwie linie, strzałki w stronę +X, przetarta farba."""
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (1024, 256), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for y in (14, 226):
        d.rectangle((0, y, 1024, y+16), fill=HONEY)
    for x in (150, 662):
        d.polygon([(x, 70), (x+58, 70), (x+116, 128), (x+58, 186), (x, 186), (x+58, 128)], fill=HONEY)
    wafer_x = 420
    d.ellipse((wafer_x-44, 84, wafer_x+44, 172), outline=HONEY, width=9)
    for q in (-20, 0, 20):
        d.line((wafer_x-34, 128+q, wafer_x+34, 128+q), fill=HONEY, width=5)
        d.line((wafer_x+q, 94, wafer_x+q, 162), fill=HONEY, width=5)
    return worn(im, 7)


def floor_marks():
    """Numery etapów na podłogę: dziesięć pól jedno pod drugim, wybiera je `textureBand`."""
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (256, 2560), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i in range(10):
        y = i*256
        d.ellipse((10, y+10, 246, y+246), fill=HONEY)
        d.ellipse((26, y+26, 230, y+230), outline=COAL, width=7)
        d.text((128, y+134), str(i+1), font=font(150 if i < 9 else 122), fill=COAL, anchor="mm")
    return worn(im, 11)


def worn(im, seed):
    """Zdarta farba: przerzedzony kanał alfa."""
    import numpy as np
    from PIL import Image, ImageChops
    rng = np.random.default_rng(seed)
    w, h = im.size
    soft = Image.fromarray((rng.random((h//16+1, w//16+1))*255).astype("uint8")).resize((w, h), 3)
    fine = Image.fromarray((rng.random((h//3+1, w//3+1))*255).astype("uint8")).resize((w, h), 3)
    a = np.asarray(soft, float)*.65+np.asarray(fine, float)*.35
    mask = np.clip(262-(a-182)*7, 90, 255).astype("uint8")
    im.putalpha(ImageChops.multiply(im.getchannel("A"), Image.fromarray(mask)))
    return im


def i_fan(d, x, y, c):
    for k in range(4):
        a = pi*k/2+.4
        d.pieslice((x-105+34*cos(a), y-105+34*sin(a), x+105+34*cos(a), y+105+34*sin(a)), 57*a+20, 57*a+70, fill=c)
    d.ellipse((x-18, y-18, x+18, y+18), fill=WHITE)


def i_drum(d, x, y, c):
    d.rounded_rectangle((x-96, y-104, x+96, y+104), 18, outline=c, width=13)
    d.ellipse((x-58, y-40, x+58, y+76), outline=c, width=12)
    d.line([(x-40+k*8, y+24+8*sin(k)) for k in range(11)], fill=c, width=9)


SIGNS = {
    "run32_sign_krzem": (big_sign, "Neon: Kurogane Krzem"),
    **{f"run32_sign_{i+1}": (step_sign(i+1, t, c), f"Neon: krok {i+1}, {t.lower()}") for i, (t, c) in enumerate(STEPS)},
    "run32_sign_stolowka": (sign("STOŁÓWKA", GREEN, i_cup), "Neon: stołówka"), "run32_sign_pralnia": (sign("PRALNIA", BLUE, i_drum), "Neon: pralnia"),
    "run32_sign_wiatr": (sign("WIATR", WHITE, i_fan), "Neon: wentylatornia"), "run32_sign_media": (sign("MEDIA", AMBER, i_tool), "Neon: media"),
    "run32_sign_scieki": (sign("ŚCIEKI", GREEN, i_drop), "Neon: ścieki"), "run32_sign_proznia": (sign("PRÓŻNIA", VIOLET, i_bolt), "Neon: próżnia"),
}


def holo_chip():
    # Układ scalony obracany nad rampą: sama zieleń, bez tęczy z zakłóceń.
    import numpy as np
    from PIL import Image

    def draw(d):
        g = (40, 255, 40)
        d.rounded_rectangle((156, 156, 612, 612), 30, outline=g, width=14)
        d.rounded_rectangle((246, 246, 522, 522), 18, outline=g, width=9)
        for k in range(9):
            q = 190+k*48
            for a, b in ((60, 150), (618, 708)):
                d.line((a, q, b, q), fill=g, width=11)
                d.line((q, a, q, b), fill=g, width=11)
        d.text((384, 356), "KA-7", font=font(130), fill=g, anchor="mm")
        d.text((384, 452), "MYŚLI ZA CIEBIE", font=fit(d, "MYŚLI ZA CIEBIE", 60, 250), fill=g, anchor="mm")
    a = np.asarray(neon(768, 768, draw)).astype(float)
    a[..., 0] *= .4
    a[..., 2] *= .4
    return Image.fromarray(a.astype("uint8"))


def jobs():
    out = {f"surfaces/{k}": v for k, v in SURFACES.items()}
    out.update({f"posters/{k}": v for k, v in POSTERS.items()})
    out.update({f"signs/{k}": v for k, v in SIGNS.items()})
    out["screens/screen_run32"] = screen_atlas, "Ekrany fabryki chipów"
    out["labels/label_run32"] = label_atlas, "Naklejki, płytki i laminaty fabryki chipów"
    out["decals/run32_lane"] = floor_lane, "Pas marszruty na podłodze: strzałki i płytka"
    out["decals/run32_steps"] = floor_marks, "Numery etapów linii na podłogę, dziesięć pól"
    out["holo/run32_holo_chip"] = holo_chip, "Hologram: układ KA-7"
    return out


def save(key, image, text):
    from PIL import Image
    from process import dominant
    category, id_ = key.split("/")
    file = OUT / f"{key}.webp"
    image.save(file, "WEBP", quality=88, method=6, exact=True)
    with Image.open(file) as saved:
        tone = dominant(saved.convert("RGB"))
    row = {"id": id_, "category": category}
    register(OUT / "manifest.json", {**row, "path": f"{key}.webp", "width": image.width, "height": image.height,
             "dominantColor": tone, "description": text, "bytes": file.stat().st_size})
    register(HERE / "catalog.json", {**row, "width": image.width, "height": image.height, "description": text,
             "subject": text, "prompt": "Proceduralne: tools/textures/run32.py", "set": "run32"})
    print(key, image.size, file.stat().st_size)


def main():
    wanted = set(sys.argv[1:])
    for key, (draw, text) in jobs().items():
        if not wanted or key.split("/")[1] in wanted:
            save(key, draw(), text)


if __name__ == "__main__":
    main()
