"""Tekstury Muzeum Dobrej Pamięci (run33): numpy i Pillow, obrazy z ComfyUI (tools/textures/run33Paintings.py).

python tools/textures/run33.py [id…]
Powierzchnie, medalion osi czasu, atlasy tabliczek, nadruków i ekranów, teksty sal, obrazy i neony oraz wpisy
w manifest.json i catalog.json. Pola atlasów (`LABELS`, `GOODS`, `CELLS`) czytają zestawy tools/blender/sets/run33_*.py.
"""
import json
import math
import random
import sys
from math import cos, pi, sin
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run31 import HERE, OUT, ROOT, finish, fit, font, neon, noise, register, rgb, surface  # noqa: E402

AMBER, GREEN, VIOLET, BLUE, WHITE = "#ffae1a", "#6dff4a", "#8a5cff", "#3d7bff", "#fff1d6"
NIGHT, INK, CREAM, BRASS, GRAPE, MOSS, SAND = "#232a47", "#12162a", "#efe6cf", "#b8903f", "#584a86", "#4f7a5a", "#c9ad7c"
RAW = ROOT / "artifacts/maps/run33/comfy"
S = 2048
M = 4.5  # metrów na okres tekstur ścian: wysokość kondygnacji


def text_block(d, xy, text, f, fill, width, gap=1.18, anchor="l"):
    """Łamanie wierszy do szerokości; zwraca y pod tekstem."""
    x, y = xy
    size = f.size*gap
    for part in text.split("\n"):
        row = ""
        for word in part.split(" "):
            if row and d.textlength(row+" "+word, font=f) > width:
                d.text((x, y), row, font=f, fill=fill, anchor=anchor+"a")
                y += size
                row = word
            else:
                row = (row+" "+word).strip()
        d.text((x, y), row, font=f, fill=fill, anchor=anchor+"a")
        y += size
    return y


def knot(d, x, y, s, fill, ink=INK, w=6):
    """Znak muzeum: chusteczka zawiązana na węzeł, żeby nie zapomnieć. `s` = wysokość."""
    p = lambda pts: [(x+a*s, y+b*s) for a, b in pts]
    for pts in (
        [(-.04, -.06), (-.2, -.46), (-.44, -.4), (-.4, -.16)],
        [(.04, -.06), (.2, -.46), (.44, -.4), (.4, -.16)],
        [(-.06, .04), (-.42, .48), (-.14, .38), (0, .5), (.14, .38), (.42, .48), (.06, .04)],
    ):
        d.polygon(p(pts), fill=fill)
        q = p(pts)
        d.line([*q, q[0]], fill=ink, width=w, joint="curve")
    d.ellipse((x-.13*s, y-.13*s, x+.13*s, y+.1*s), fill=fill, outline=ink, width=w)


# ───────────── powierzchnie ─────────────

def grid(n=1024):
    import numpy as np
    return np.mgrid[0:n, 0:n]


def hall_floor():
    # Lastryko: płyty 1,5 m w dwóch tonach, mosiężne fugi, okruchy.
    import numpy as np
    n = 1024
    y, x = grid(n)
    q = n/3
    u, v = x % q, y % q
    tile = (x//q+3*(y//q)).astype(int)
    col = np.ones((n, n, 3))*np.array(rgb("#77829f"), float)
    for t in (1, 3, 8):
        col[tile == t] = rgb("#67718f")
    rng = np.random.default_rng(3)
    for c, count, r0 in (("#d9d2bd", 520, 3), ("#39415f", 620, 4), ("#a58a55", 170, 3), ("#8f97b8", 420, 5)):
        for cx, cy, r, a in zip(rng.integers(0, n, count), rng.integers(0, n, count), rng.random(count)*r0+1.6, rng.random(count)*pi):
            x0, x1, y0, y1 = max(cx-9, 0), min(cx+10, n), max(cy-9, 0), min(cy+10, n)
            yy, xx = np.mgrid[y0:y1, x0:x1]
            p, w = (xx-cx)*cos(a)+(yy-cy)*sin(a), (yy-cy)*cos(a)-(xx-cx)*sin(a)
            col[y0:y1, x0:x1][abs(p)/r+abs(w)/(r*.62) < 1] = rgb(c)
    shade = .94+.12*noise(n, 4, 8, 4)
    edge = np.minimum(np.minimum(u, q-u), np.minimum(v, q-v))
    col[edge < 3.2] = rgb(BRASS)
    return surface(col, shade, ((edge >= 3.2) & (edge < 5))*.75)


def wall(base, low=None, low_h=0.0, seed=1, rail=3.45, joint=1.5):
    """Ściana galerii: cokół z cieniem, listwa do zawieszania obrazów, spokojny tynk. Zwraca (kolor, cień, tusz, h)."""
    import numpy as np
    n = 1024
    y, x = grid(n)
    h = (n-1-y)/n*M
    col = np.ones((n, n, 3))*np.array(rgb(base), float)
    if low:
        col[h < low_h] = rgb(low)
    shade = .9+.18*noise(n, 5, seed, 5)
    ink = np.zeros((n, n))
    ink[(h < .1)] = .8
    ink = np.maximum(ink, ((h > .1) & (h < .125))*.95)
    if rail:
        b = (h > rail) & (h < rail+.07)
        col[b] = rgb(BRASS)
        ink = np.maximum(ink, ((abs(h-rail) < .012) | (abs(h-rail-.07) < .012))*.9)
    if joint:
        step = n*joint/M
        ink = np.maximum(ink, ((x % step) < 2)*(h > .12)*.55)
    ink = np.maximum(ink, (h > M-.03)*.7)
    return col, shade, ink, h


def drawn(col, draw):
    """Rysunek Pillow na tablicy koloru."""
    import numpy as np
    from PIL import Image, ImageDraw
    im = Image.fromarray(np.clip(col, 0, 255).astype("uint8"))
    draw(ImageDraw.Draw(im))
    return np.asarray(im).astype(float)


def py(h):
    return 1024-h/M*1024


def wall_hall():
    import numpy as np
    col, shade, ink, h = wall("#c3c8d6", "#8d96b4", 1.05, 2, None, 1.5)
    x = grid()[1]
    flute = (h > 1.12) & (h < 4.0)
    shade = shade*np.where(flute, .9+.16*np.abs(np.sin(x*pi/42.6667)), 1)
    ink = np.maximum(ink, flute*((x % 42.6667) < 2)*.28)
    for a in (1.05, 1.12, 4.0, 4.1):
        ink = np.maximum(ink, (abs(h-a) < .012)*.9)
    col[(h > 1.05) & (h < 1.12)] = rgb(BRASS)
    col[(h > 4.0) & (h < 4.1)] = rgb(BRASS)
    return surface(col, shade, ink)


def wall_flood():
    # Dzielnice Dolne: linia wody 2,1 m z datami powodzi.
    import numpy as np
    col, shade, ink, h = wall("#8aa088", "#40594f", 2.1, 5)
    x = grid()[1]
    wave = 2.1+.05*np.sin(x*2*pi/256)+.02*np.sin(x*2*pi/102.4)
    col[h < wave] = rgb("#40594f")
    for k in range(9):
        w = wave-.16-.2*k-.012*k*np.sin(x*2*pi/(256 if k % 2 else 170.6667)+k)
        ink = np.maximum(ink, (abs(h-w) < .011)*(.5-.04*k))
    ink = np.maximum(ink, (abs(h-wave) < .02)*.9)

    def marks(d):
        for i, (year, a) in enumerate((("2041", 1.6), ("2044", 1.95), ("2047", 2.55), ("2052", 3.05))):
            cx = 100+i*256
            d.line((cx-52, py(a), cx+52, py(a)), fill="#efe6cf", width=5)
            d.text((cx, py(a)-6), year, font=font(46), fill="#efe6cf", anchor="mb")
    return surface(drawn(col, marks), shade, ink)


def wall_storm():
    import numpy as np
    col, shade, ink, h = wall("#4c559a", "#343b74", 1.2, 7)
    y, x = grid()
    streak = ((x*2+y) % 128 < 4) & (noise(1024, 32, 9, 1) > .52) & (h > 1.25) & (h < 3.4)
    col[streak] = rgb("#8f98d8")
    ink = np.maximum(ink, (abs(h-1.2) < .015)*.9)

    def cups(d):
        for i in range(4):
            cx, cy = 128+i*256, py(.68)
            d.rounded_rectangle((cx-34, cy-46, cx+34, cy+40), 8, outline="#b8903f", width=5)
            d.arc((cx+20, cy-26, cx+62, cy+20), -90, 90, fill="#b8903f", width=5)
            d.line((cx-60, cy+50, cx+60, cy+50), fill="#b8903f", width=5)
            d.line([(cx-6, cy-34), (cx+10, cy-8), (cx-6, cy-8), (cx+8, cy+24)], fill="#efe6cf", width=5)
    return surface(drawn(col, cups), shade, ink)


def wall_daily():
    # Fryz: rysunki wykopaliskowe codziennych rzeczy.
    col, shade, ink, h = wall("#d3b06a", "#8a6638", 1.0, 11, 3.05)
    import numpy as np
    ink = np.maximum(ink, (abs(h-1.0) < .015)*.9)

    def frieze(d):
        c, w = "#5a3f24", 6
        y = py(3.75)
        for i in range(8):
            x = 64+i*128
            if i % 8 == 0:  # pilot
                d.rounded_rectangle((x-18, y-54, x+18, y+54), 8, outline=c, width=w)
                for a in range(3):
                    for b in range(2):
                        d.ellipse((x-13+b*16, y-36+a*22, x-3+b*16, y-26+a*22), fill=c)
            elif i == 1:  # skarpeta
                d.line([(x-22, y-52), (x+10, y-52), (x+10, y+10), (x+44, y+30), (x+36, y+50), (x-10, y+48), (x-22, y+26), (x-22, y-52)], fill=c, width=w, joint="curve")
            elif i == 2:  # czajnik
                d.arc((x-40, y-30, x+36, y+50), 0, 360, fill=c, width=w)
                d.arc((x-30, y-58, x+26, y+4), 180, 360, fill=c, width=w)
                d.line((x+30, y+4, x+54, y-20), fill=c, width=w)
            elif i == 3:  # gwizdek ładowarki
                d.rounded_rectangle((x-22, y-20, x+22, y+26), 6, outline=c, width=w)
                d.line((x-10, y-20, x-10, y-44), fill=c, width=w)
                d.line((x+10, y-20, x+10, y-44), fill=c, width=w)
                d.arc((x-30, y+20, x+30, y+66), 0, 160, fill=c, width=w)
            elif i == 4:  # kaczka
                d.arc((x-42, y-8, x+34, y+48), 0, 180, fill=c, width=w)
                d.line((x-42, y+18, x+6, y+14), fill=c, width=w)
                d.arc((x-2, y-46, x+40, y+16), 120, 420, fill=c, width=w)
                d.line((x+38, y-14, x+54, y-10), fill=c, width=w)
            elif i == 5:  # parasol
                d.arc((x-48, y-48, x+48, y+44), 180, 360, fill=c, width=w)
                d.line((x-48, y, x+48, y), fill=c, width=w)
                d.line((x, y, x, y+44), fill=c, width=w)
                d.arc((x-20, y+34, x, y+56), 0, 180, fill=c, width=w)
            elif i == 6:  # wózek
                d.line([(x-50, y-44), (x-34, y-44), (x-20, y+16), (x+34, y+16), (x+44, y-28), (x-30, y-28)], fill=c, width=w)
                for k in (-12, 28):
                    d.ellipse((x+k-9, y+28, x+k+9, y+46), outline=c, width=w)
            else:  # toster
                d.rounded_rectangle((x-40, y-16, x+40, y+44), 12, outline=c, width=w)
                d.rounded_rectangle((x-24, y-48, x+22, y-16), 8, outline=c, width=w)
    return surface(drawn(col, frieze), shade, ink)


def wall_robot():
    import numpy as np
    col, shade, ink, h = wall("#7a8399", "#3b4560", 1.3, 13, 3.6)
    y, x = grid()
    band = (h > 1.3) & (h < 1.62)
    col[band] = np.where((((x+y) // 64) % 2 == 0)[..., None], np.array(rgb("#c9a23f"), float), np.array(rgb("#2a3046"), float))[band]
    for a in (1.3, 1.62):
        ink = np.maximum(ink, (abs(h-a) < .015)*.9)
    for a in (.35, 1.1, 1.9, 3.3):
        r = np.hypot((x % 170.6667)-85, (h-a)*1024/M)
        ink = np.maximum(ink, ((r < 9) & (r > 5))*.8)
    return surface(col, shade, ink)


def wall_planet():
    import numpy as np
    col, shade, ink, h = wall("#2f3568", "#262b56", 1.1, 17, None, 0)
    rng = np.random.default_rng(6)

    def sky(d):
        pts = [(int(rng.integers(20, 1004)), int(rng.integers(30, 720))) for _ in range(120)]
        for i, (a, b) in enumerate(pts):
            r = 2+(i % 5 == 0)*4
            d.ellipse((a-r, b-r, a+r, b+r), fill="#cfd4ff" if i % 3 else "#f0d9a0")
        for i in range(0, 60, 4):
            for k in range(3):
                (a, b), (c, e) = pts[i+k], pts[i+k+1]
                if abs(a-c)+abs(b-e) < 420:
                    d.line((a, b, c, e), fill="#6a72b8", width=2)
    ink = np.maximum(ink, (abs(h-1.1) < .015)*.9)
    return surface(drawn(col, sky), shade, ink)


def wall_legend():
    # Gabinet Bajek: wycinanka z chat, lasu i księżyca.
    import numpy as np
    col, shade, ink, h = wall("#75639a", "#493c6b", 1.0, 19, 3.62)
    ink = np.maximum(ink, (abs(h-1.0) < .015)*.9)

    def cut(d):
        rng = random.Random(5)
        base = py(1.0)
        for i in range(16):
            x = i*64+32
            if i % 4 == 1:
                d.polygon([(x-40, base), (x-40, base-60), (x, base-104), (x+40, base-60), (x+40, base)], fill="#2b2447")
                d.rectangle((x-12, base-52, x+12, base-24), fill="#d9a441")
            else:
                t = 90+rng.random()*70
                for k in range(3):
                    w = 34-k*8
                    d.polygon([(x-w, base-k*t*.28), (x+w, base-k*t*.28), (x, base-t*.5-k*t*.28)], fill="#2b2447")
        for cx in (300, 812):
            d.ellipse((cx-44, py(3.1)-44, cx+44, py(3.1)+44), fill="#d9a441")
            d.ellipse((cx-22, py(3.1)-52, cx+60, py(3.1)+30), fill="#75639a")
    return surface(drawn(col, cut), shade, ink)


def wall_white():
    # Ściana w montażu: płyta gipsowa, szpachla, ołówkowe miary.
    import numpy as np
    col, shade, ink, h = wall("#c8cbd3", None, 0, 23, None, 1.5)

    def pencil(d):
        c = "#6b7088"
        for i, (x, a, w, b) in enumerate(((60, 2.3, 210, 1.1), (420, 2.6, 160, 1.5), (700, 2.2, 260, .9))):
            d.rectangle((x, py(a), x+w, py(a-b)), outline=c, width=3)
            d.line((x, py(a), x+w, py(a-b)), fill=c, width=2)
            d.text((x+w/2, py(a)-8), ("PREZES", "PREZES (MNIEJSZY)", "MIEJSCE NA PRAWDĘ")[i], font=font(28), fill=c, anchor="mb")
        for x in range(0, 1024, 341):
            for a in (.5, 1.4, 2.9, 3.8):
                d.ellipse((x+14, py(a)-10, x+36, py(a)+10), fill="#e2e3e6")
    return surface(drawn(col, pencil), shade, ink)


def wall_shop():
    import numpy as np
    col, shade, ink, h = wall("#d8a63c", "#584a86", 1.0, 29, 3.45, 0)
    y, x = grid()
    s = (h > 1.0) & (h < 3.45) & ((x // 128) % 2 == 0)
    col[s] = rgb("#efe0b8")
    ink = np.maximum(ink, (abs(h-1.0) < .015)*.9)
    ink = np.maximum(ink, ((x % 128) < 2)*(h > 1.0)*(h < 3.45)*.5)
    return surface(col, shade, ink)


def wall_back():
    # Zaplecze: farba olejna do wysokości barku, tynk, strzałki i ślady po wózkach.
    import numpy as np
    col, shade, ink, h = wall("#7d8496", "#3d5a66", 1.35, 37, None, 1.5)
    y, x = grid()
    line = (h > 1.35) & (h < 1.44)
    col[line] = rgb(BRASS)
    ink = np.maximum(ink, ((abs(h-1.35) < .012) | (abs(h-1.44) < .012))*.85)
    pipe = (h > 3.62) & (h < 3.78)
    col[pipe] = rgb("#a9afbf")
    ink = np.maximum(ink, ((abs(h-3.62) < .014) | (abs(h-3.78) < .014))*.9)
    ink = np.maximum(ink, pipe*((x % 341) < 5)*.8)

    def marks(d):
        rng = random.Random(8)
        for x0 in (90,):
            for k in range(3):
                u = x0+k*44
                d.polygon([(u, py(1.05)), (u+24, py(.87)), (u, py(.69)), (u+14, py(.69)), (u+38, py(.87)), (u+14, py(1.05))], fill="#8fb0a8")
        for _ in range(9):
            a, b = rng.random()*1024, .22+rng.random()*.5
            d.line((a, py(b), a+40+rng.random()*90, py(b+rng.random()*.03)), fill="#2c4550", width=3)
    return surface(drawn(col, marks), shade, ink)


def wall_garden():
    # Oranżeria: butelkowe kafle do pasa, nad nimi blady tynk z rycinami liści i pędów.
    import numpy as np
    col, shade, ink, h = wall("#a9bba4", "#2f5d55", 1.2, 41, 3.62, 0)
    y, x = grid()
    tile = h < 1.2
    ink = np.maximum(ink, tile*(h > .12)*(((x % 128) < 3) | ((h % .3) < .012))*.55)
    ink = np.maximum(ink, (abs(h-1.2) < .016)*.9)
    col[(h > 1.2) & (h < 1.27)] = rgb(BRASS)

    def plants(d):
        c, leaf = "#5f8270", "#93b096"
        for i, x0 in enumerate((110, 300, 512, 700, 905)):
            top = (3.1, 2.5, 3.3, 2.7, 3.0)[i]
            stem = []
            for k in range(25):
                t = k/24
                stem.append((x0+22*math.sin(t*3+i), py(1.27+(top-1.27)*t)))
            d.line(stem, fill=c, width=5, joint="curve")
            for k in range(3, 24, 3):
                (u, v), side = stem[k], 1 if k % 2 else -1
                size = 74*(1-k/34)
                if i % 3 == 0:
                    d.polygon([(u, v), (u+side*size*.6, v-size*.55), (u+side*size*1.25, v-size*.5), (u+side*size*.75, v-size*.05)], fill=leaf, outline=c, width=3)
                elif i % 3 == 1:
                    for q in (.4, .75, 1.1):
                        d.line((u, v, u+side*size*q, v-size*(1.2-q*.7)), fill=c, width=5)
                else:
                    d.ellipse((min(u, u+side*size), v-size*.62, max(u, u+side*size), v-size*.05), fill=leaf, outline=c, width=3)
            u, v = stem[-1]
            for q in range(9):
                a = q*2*math.pi/9
                d.line((u, v, u+30*math.cos(a), v-30*math.sin(a)), fill=c, width=3)
            d.ellipse((u-9, v-9, u+9, v+9), fill="#d9a441")
    return surface(drawn(col, plants), shade, ink)


def ceiling():
    # Sufit galerii: szerokie, spokojne lamele i szynoprzewody.
    import numpy as np
    n = 1024
    y, x = grid(n)
    u = x % 128
    col = np.ones((n, n, 3))*np.array(rgb("#39425f"), float)
    col[u > 104] = rgb("#262d47")
    shade = .9+.16*noise(n, 6, 31, 4)
    ink = ((u < 2) | ((u > 103) & (u < 105)))*.6
    ink = np.maximum(ink, ((y % 512) < 3)*.5)
    return surface(col, shade, ink)


def parquet():
    # Jodełka 0,6 × 0,15 m.
    import numpy as np
    n, b = 1024, 64
    y, x = grid(n)
    k = (x//b+y//b) % 8
    horiz = k < 4
    row = np.where(horiz, y//b, x//b)
    start = np.where(horiz, (x//b-k) % 16, (y//b-(k-4)) % 16)
    tone = np.random.default_rng(4).random((16, 16))[row % 16, start]
    a = np.where(horiz, x, y)
    c = np.where(horiz, y, x)
    grain = np.sin((c % b)*.55+np.sin(a*.03+tone*20)*1.6)
    shade = (.8+.4*tone)*(1+.05*grain)*(.95+.1*noise(n, 4, 41))
    first = np.where(horiz, k == 0, k == 4)
    ink = (((c % b) < 2) | (first & ((a % b) < 2)))*.8
    return surface("#8a6a48", shade, ink)


def tablecloth():
    # Obrus w kratę, 4 pola na metr, haftowane szklanki.
    import numpy as np
    n, q = 1024, 128
    y, x = grid(n)
    a, b = (x//q) % 2, (y//q) % 2
    col = np.ones((n, n, 3))*np.array(rgb("#d9d6e6"), float)
    col[(a+b) == 1] = rgb("#8f94cc")
    col[(a+b) == 2] = rgb("#4c559a")
    weave = 1+.05*np.sin(x*pi/2)*np.sin(y*pi/2)
    edge = np.minimum(x % q, y % q)
    out = surface(col, weave*(.94+.12*noise(n, 5, 43)), (edge < 2)*.35)
    from PIL import ImageDraw
    d = ImageDraw.Draw(out)
    for i in range(8):
        for j in range(8):
            if not i % 2 and not j % 2:
                cx, cy = i*q+64, j*q+64
                for k in range(4):
                    t = k*pi/2+pi/4
                    d.ellipse((cx+18*cos(t)-9, cy+18*sin(t)-9, cx+18*cos(t)+9, cy+18*sin(t)+9), fill="#b8903f")
    return out


def depth_floor():
    # Mapa głębokości zalanych dzielnic: warstwice, ulice i metry.
    import numpy as np
    n = 1024
    y, x = grid(n)
    f = noise(n, 3, 52, 3)
    lv = np.floor(f*14)
    ramp = np.linspace(0, 1, 15)[lv.astype(int)]
    lo, hi = np.array(rgb("#3c5a55"), float), np.array(rgb("#9db19a"), float)
    col = lo+(hi-lo)*ramp[..., None]
    g = np.abs(((f*14) % 1)-.5)
    ink = np.where(g > .455, .55, 0)

    def streets(d):
        for i in range(8):
            for j in range(8):
                if (i*3+j*5) % 4:
                    d.rectangle((i*128+22, j*128+20, i*128+104, j*128+96), outline="#dfe3c8", width=2)
        for i, t in enumerate(("-2 m", "-4 m", "-7 m", "-3 m", "-9 m", "-5 m")):
            d.text((90+(i*331) % 900, 60+(i*197) % 940), t, font=font(34), fill="#efe6cf")
    return surface(drawn(col, streets), .92+.14*noise(n, 5, 55), ink)


def star_carpet():
    import numpy as np
    from PIL import Image, ImageDraw
    n = 1024
    im = Image.new("RGB", (n, n), "#2a2f5e")
    d = ImageDraw.Draw(im)
    for r in range(100, 760, 110):
        d.ellipse((512-r, 512-r, 512+r, 512+r), outline="#4b5296", width=5)
    rng = np.random.default_rng(9)
    for i in range(70):
        a, b = rng.integers(0, n, 2)
        r = int(rng.integers(3, 9))
        d.polygon([(a, b-2*r), (a+r*.5, b-r*.5), (a+2*r, b), (a+r*.5, b+r*.5), (a, b+2*r), (a-r*.5, b+r*.5), (a-2*r, b), (a-r*.5, b-r*.5)], fill=("#d9b25a", "#aab0ea", "#efe6cf")[i % 3])
    pile = .84+.28*np.random.default_rng(3).random((n//4, n//4)).repeat(4, 0).repeat(4, 1)
    return surface(np.asarray(im).astype(float), pile)


def robot_floor():
    # Plac przeglądu: pola 1,125 m, co któreś z numerem.
    import numpy as np
    n, q = 1024, 256
    y, x = grid(n)
    t = (x//q+y//q) % 2
    col = np.where(t[..., None] == 0, np.array(rgb("#8a91a4"), float), np.array(rgb("#5b6480"), float))
    edge = np.minimum(np.minimum(x % q, q-1-x % q), np.minimum(y % q, q-1-y % q))

    def nums(d):
        for i, (a, b) in enumerate(((0, 1), (2, 0), (3, 2), (1, 3))):
            cx, cy = a*q+128, b*q+128
            d.ellipse((cx-62, cy-62, cx+62, cy+62), outline="#c9a23f", width=8)
            d.text((cx, cy+2), ("7", "12", "31", "4")[i], font=font(76), fill="#c9a23f", anchor="mm")
    return surface(drawn(col, nums), .86+.24*noise(n, 5, 61, 5), (edge < 4)*.85)


def shop_floor():
    import numpy as np
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (1024, 1024), "#cfc7b4")
    d = ImageDraw.Draw(im)
    r = random.Random(8)
    for _ in range(420):
        x, y, s, a = r.random()*1024, r.random()*1024, 6+r.random()*16, r.random()*pi
        p = [(x+s*cos(a+k*2.1+r.random()*.5), y+s*sin(a+k*2.1)) for k in range(3)]
        d.polygon(p, fill=("#584a86", "#d8a63c", "#4f7a5a", "#7a5a3a", "#3f4f8f")[int(r.random()*5)])
    y, x = grid()
    return surface(np.asarray(im).astype(float), .93+.12*noise(1024, 4, 71), (((x % 512) < 4) | ((y % 512) < 4))*.8)


def garden_floor():
    # Jasne płyty w mijankę z mchem w spoinach.
    import numpy as np
    n = 1024
    y, x = grid(n)
    row = y//128
    u = (x+(row % 2)*128) % 256
    v = y % 128
    moss = 6+9*noise(n, 12, 81, 3)
    edge = np.minimum(np.minimum(u, 255-u), np.minimum(v, 127-v))
    tone = np.random.default_rng(8).random((8, 4))[row, ((x+(row % 2)*128) % n)//256]
    col = np.ones((n, n, 3))*np.array(rgb("#b9bfa8"), float)
    m = edge < moss
    col[m] = rgb("#53733f")
    shade = np.where(m, .75+.6*noise(n, 48, 85, 2), .86+.2*tone)*(.94+.12*noise(n, 5, 83))
    return surface(col, shade, ((edge >= moss) & (edge < moss+2.5))*.7)


SURFACES = {
    "run33_floor": (hall_floor, "Lastryko atrium z mosiężnymi fugami"), "run33_wall_hall": (wall_hall, "Ściana atrium z kanelurami"),
    "run33_wall_flood": (wall_flood, "Ściana z linią wody i datami powodzi"), "run33_wall_storm": (wall_storm, "Ściana sali Burza w szklance"),
    "run33_wall_daily": (wall_daily, "Ściana z fryzem codziennych rzeczy"), "run33_wall_robot": (wall_robot, "Ściana galerii robotów"),
    "run33_wall_planet": (wall_planet, "Ściana planetarium"), "run33_wall_legend": (wall_legend, "Ściana Gabinetu Bajek z wycinanką"),
    "run33_wall_white": (wall_white, "Ściana wystawy w montażu"), "run33_wall_shop": (wall_shop, "Ściana sklepu w pasy"),
    "run33_wall_back": (wall_back, "Ściana zaplecza muzeum"), "run33_wall_garden": (wall_garden, "Ściana oranżerii z rycinami"),
    "run33_ceiling": (ceiling, "Sufit galerii z lameli"), "run33_parquet": (parquet, "Parkiet w jodełkę"),
    "run33_cloth": (tablecloth, "Obrus w kratę"), "run33_depth": (depth_floor, "Posadzka: mapa głębokości"),
    "run33_stars": (star_carpet, "Wykładzina planetarium"), "run33_parade": (robot_floor, "Posadzka galerii robotów"),
    "run33_confetti": (shop_floor, "Lastryko sklepu"), "run33_garden": (garden_floor, "Płyty ogrodu z mchem"),
}


# ───────────── medalion ─────────────

def ring_text(im, text, f, fill, cx, cy, r, a0, inside=False):
    """Napis po łuku; `a0` środek w radianach od północy zgodnie z zegarem, czytany z zewnątrz ku środkowi."""
    from PIL import Image, ImageDraw
    d = ImageDraw.Draw(im)
    widths = [d.textlength(c, font=f) for c in text]
    a = a0-sum(widths)/r/2
    for c, w in zip(text, widths):
        mid = a+w/r/2
        box = int(f.size*1.6)
        g = Image.new("L", (box, box))
        ImageDraw.Draw(g).text((box/2, box/2), c, font=f, fill=255, anchor="mm")
        g = g.rotate(-mid*180/pi+(180 if inside else 0), resample=Image.BICUBIC)
        x, y = cx+r*sin(mid), cy-r*cos(mid)
        im.paste(Image.new("RGBA", g.size, fill), (int(x-box/2), int(y-box/2)), g)
        a += w/r


EVENTS = (
    ("ROK 0", "NIC WAŻNEGO"), ("2009", "MIASTO (BEZ ZGODY)"), ("2024", "LUDZIE MAJĄ CZAS"), ("2031", "KUROGANE POMAGA"),
    ("2034", "POMOC PŁATNA"), ("2041", "DOLNE WYBIERA WODĘ"), ("2044", "WODA ZOSTAJE"), ("2047", "OSTATNI CHLEB"),
    ("2051", "BURZA W SZKLANCE"), ("2058", "KSIĘŻYC W LEASINGU"), ("2063", "PAMIĘĆ W CHMURZE"), ("JUTRO", "WŁASNOŚĆ KUROGANE"),
)


def medallion():
    # Oś czasu w posadzce: promień 8,4 m, środek pusty pod gniazdo.
    from PIL import Image, ImageDraw
    n = 2048
    c = n/2
    k = n/17.0  # px na metr
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def disc(r, fill):
        d.ellipse((c-r*k, c-r*k, c+r*k, c+r*k), fill=fill)
    disc(8.45, "#12162a")
    disc(8.38, "#b8903f")
    disc(8.3, "#dcd6c4")
    disc(6.55, "#b8903f")
    disc(6.48, "#3a4472")
    disc(5.0, "#b8903f")
    disc(4.93, "#dcd6c4")
    for i in range(12):
        a = 2*pi*i/12
        p = [(c+r*k*sin(a+w), c-r*k*cos(a+w)) for r, w in ((8.3, -.006), (8.3, .006), (6.55, .007), (6.55, -.007))]
        d.polygon(p, fill="#12162a")
        if i % 2:
            pts = [(c+8.3*k*sin(a+t*pi/60+.006), c-8.3*k*cos(a+t*pi/60+.006)) for t in range(11)]
            pts += [(c+6.55*k*sin(a+t*pi/60), c-6.55*k*cos(a+t*pi/60)) for t in range(10, -1, -1)]
            d.polygon(pts, fill="#c6bfab")
    for i, (year, text) in enumerate(EVENTS):
        a = 2*pi*(i+.5)/12
        ring_text(im, year, font(108), "#232a47", c, c, 7.7*k, a)
        f = font(44)
        ring_text(im, text, f, "#584a86", c, c, 6.95*k, a)
    for i in range(48):
        a = 2*pi*i/48
        r = .09 if i % 4 else .2
        x, y = c+5.75*k*sin(a), c-5.75*k*cos(a)
        d.polygon([(x, y-r*k), (x+r*k*.6, y), (x, y+r*k), (x-r*k*.6, y)], fill="#efe6cf" if i % 4 else "#ffae1a")
    import numpy as np
    a = np.asarray(im).astype(float)
    s = (.92+.14*np.kron(noise(1024, 5, 91), np.ones((2, 2))))[..., None]
    a[..., :3] = np.clip(a[..., :3]*s, 0, 255)
    return Image.fromarray(a.astype("uint8"), "RGBA")


# ───────────── tabliczki ─────────────

PLAQUES = {
    "crane": ("ŻURAW PORTOWY", "Grus portus", "Największy drapieżnik epoki portu. Żywił się kontenerami. Wymarł po podwyżce czynszu."),
    "nest": ("GNIAZDO Z JAJAMI", "ok. 2030", "Jaja unosiły się na wodzie i dzwoniły. Wylęgu nie zaobserwowano. Prosimy nie wysiadywać."),
    "tram": ("TRAMWAJ LINII 4", "2041, kurs trwa", "Opóźnienie: 31 lat. Motorniczy odmówił przesiadki na ponton."),
    "city": ("DZIELNICE DOLNE", "model 1:200", "Mieszkańcy prosili o widok na wodę. Kurogane spełnia życzenia."),
    "doors": ("DRZWI NR 17", "sosna, farba, muł", "Kreski na framudze: wzrost dziecka albo wzrost wody. Zdania są podzielone."),
    "glass": ("BURZA W SZKLANCE", "złapana w 2051", "Ostatnia dzika burza. Nie słodzić. Mieszać tylko w obecności opiekuna."),
    "sugar": ("CUKIER W KOSTKACH", "skala 40:1", "Rozpuszczano w nim smutki. Dawka: dwie łyżeczki na jeden dzień."),
    "throne": ("TRON DOMOWY", "ceramika, XXI w.", "Władca zasiadał samotnie, kilka razy dziennie, i czytał dekrety z telefonu."),
    "sceptre": ("BERŁO RODZINNE", "plastik, 2 × AAA", "Kto je trzymał, ten rządził. Zawsze ginęło w sofie tuż przed bitwą."),
    "chariot": ("RYDWAN KUPIECKI", "stal, moneta 1 zł", "Jedno koło zawsze skręcało w lewo. Badacze wciąż idą za nim."),
    "washer": ("OŁTARZ SKARPET", "1200 obrotów", "Składano mu po jednej skarpecie z pary. Drugiej nie żądał."),
    "ritual": ("RYTUAŁ WIECZORNY", "rekonstrukcja", "Rodzina zasiada przed ogniskiem i milczy. Kapłan zmienia kanał."),
    "basia": ("BASIA-1", "robot kuchenny, 2038", "W 2049 odmówiła gotowania bez soli. Zarząd nazwał to awarią."),
    "herd": ("STADO ODKURZACZY", "Pulvis domesticus", "Żyły dziko pod kanapami. Samca alfa poznać po pełnym worku."),
    "ticket": ("KONTROLER", "ostatni egzemplarz", "Nadal pyta o bilet. Zwiedzających bez biletu uważa za dekorację."),
    "orrery": ("UKŁAD SŁONECZNY", "własność od 2058", "Plutona zwrócono: brak opłacalności. Słońce świeci w abonamencie."),
    "dandelion": ("MLECZ POSPOLITY", "ostatni, 4 mln", "Rósł wszędzie i za darmo. Dlatego go nie doceniono. Nie dmuchać."),
    "lawn": ("TRAWNIK", "1 metr, oryginał", "Dawniej chodzono po nim bez umowy. Dziś prosimy nawet nie myśleć."),
    "book": ("REZONANT", "postać z bajki", "Rodzice straszyli nim dzieci. Dzieci nie dały się przestraszyć. Nie istnieje."),
    "circle": ("PRZEDMIOT NIEZNANY", "brąz, siedem kresek", "Prawdopodobnie podstawka pod garnek. Darczyńca prosił, żeby nie pytać."),
    "head": ("PREZES (W TOKU)", "marmur, 11 ton", "Głowa dotarła pierwsza. Reszta utknęła w cle. Uśmiech dostarczymy osobno."),
    "shadow": ("TEATR CIENI", "lampa, blacha", "Cienie nie mają właściciela. Dział Prawny pracuje nad tym."),
    "zero": ("EKSPONAT 0", "rezonant", "Status: poszukiwany. Miejsce czeka. Rozmiar dobrano z nagrań."),
    "puddle": ("ORYGINALNA KAŁUŻA", "Dolne, 2041", "Dolewana codziennie o 7:00 z konewki, zgodnie z tradycją."),
}
LABELS = {k: ((i % 4)*512, (i//4)*341, 512, 341) for i, k in enumerate(PLAQUES)}


def plaque_atlas():
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (S, S), "#efe6cf")
    d = ImageDraw.Draw(im)
    for i, (key, (title, sub, body)) in enumerate(PLAQUES.items()):
        x, y, w, h = LABELS[key]
        d.rectangle((x, y, x+w-1, y+h-1), fill="#f3ecd9")
        d.rectangle((x, y, x+w-1, y+70), fill=NIGHT)
        d.text((x+20, y+37), title, font=fit(d, title, 52, w-110), fill="#ffe2a8", anchor="lm")
        d.text((x+w-18, y+37), f"{101+i*7}", font=font(34), fill="#b8903f", anchor="rm")
        d.text((x+20, y+94), sub, font=font(34, False), fill=GRAPE, anchor="lm")
        text_block(d, (x+20, y+122), body, font(43), INK, w-36, 1.06)
        d.rectangle((x+3, y+3, x+w-4, y+h-4), outline="#b8903f", width=5)
    return im


# ───────────── nadruki ─────────────
GOODS = {
    "ban_crane": (0, 0, 400, 1100), "ban_sky": (400, 0, 400, 1100), "ban_tale": (800, 0, 400, 1100), "ban_basia": (1200, 0, 400, 1100),
    "ban_knot": (1600, 0, 400, 1100),
    "truck": (0, 1100, 1024, 256), "crate": (1024, 1100, 512, 256), "crate_r": (1536, 1100, 512, 256),
    "page_l": (0, 1356, 512, 512), "page_r": (512, 1356, 512, 512), "tag": (1024, 1356, 256, 384), "card_a": (1280, 1356, 256, 192),
    "card_b": (1536, 1356, 256, 192), "card_c": (1792, 1356, 256, 192), "card_d": (1280, 1548, 256, 192), "box_a": (1536, 1548, 256, 192),
    "box_b": (1792, 1548, 256, 192), "line4": (1024, 1740, 512, 128), "kasa": (1536, 1740, 512, 128),
    "nr17": (0, 1868, 256, 180), "guide": (256, 1868, 256, 180), "keep": (512, 1868, 512, 180), "wet": (1024, 1868, 256, 180),
    "shirt": (1280, 1868, 256, 180), "stamp": (1536, 1868, 256, 180), "r_tag": (1792, 1868, 256, 180),
}


def crane_bird(d, x, y, s, c, w):
    """Szkielet żurawia z kratownic: szyja, dziób, korpus, nogi."""
    p = lambda a, b: (x+a*s, y+b*s)
    d.line([p(-.1, .1), p(.12, -.3), p(.3, -.44)], fill=c, width=w)
    d.line([p(.0, .12), p(.2, -.26), p(.32, -.38)], fill=c, width=w)
    for i in range(6):
        t = i/6
        d.line([p(-.1+.22*t, .1-.4*t), p(.0+.2*(t+.12), .12-.38*(t+.12))], fill=c, width=max(2, w//2))
    d.polygon([p(.28, -.46), p(.36, -.36), p(.6, -.3)], fill=c)
    d.polygon([p(-.42, .06), p(-.06, .02), p(.04, .16), p(-.2, .26)], fill=c)
    for a in (-.24, -.06):
        d.line([p(a, .2), p(a+.04, .36), p(a-.02, .52)], fill=c, width=w)
        d.line([p(a-.1, .52), p(a+.08, .52)], fill=c, width=w)
    for i in range(5):
        d.line([p(-.36+i*.07, .1), p(-.62+i*.09, -.16-i*.03)], fill=c, width=w)


def goods_atlas():
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (S, S), "#efe6cf")
    pen = [None]

    def banner(key, bg, rays, title, sub, pic):
        at_x, at_y, w, h = GOODS[key]
        x = y = 0
        part = Image.new("RGBA", (w, h), bg)
        d = pen[0] = ImageDraw.Draw(part)
        cx, cy = w/2, 430
        for i in range(12):
            a = 2*pi*i/12
            d.polygon([(cx, cy), (cx+300*cos(a), cy+300*sin(a)), (cx+300*cos(a+.26), cy+300*sin(a+.26))], fill=rays)
        d.rectangle((x, y, x+w-1, y+120), fill=bg)
        d.rectangle((x, y+740, x+w-1, y+h-1), fill=bg)
        pic(cx, cy)
        d.text((cx, y+66), "MUZEUM DOBREJ PAMIĘCI", font=font(33), fill="#ffe2a8", anchor="mm")
        yy = y+770
        for row in title.split("\n"):
            f = fit(d, row, 84, w-64)
            d.text((cx, yy), row, font=f, fill="#f3ecd9", anchor="ma")
            yy += f.size*.86
        text_block(d, (cx, yy+20), sub, font(35), "#ffe2a8", w-60, 1.06, "m")
        d.rectangle((x+8, y+8, x+w-9, y+h-9), outline="#b8903f", width=6)
        im.paste(part, (at_x, at_y))
    banner("ban_crane", "#2a3566", "#354280", "WIELKIE\nŻURAWIE", "Olbrzymy, które podnosiły miasto. I czynsze.", lambda x, y: crane_bird(pen[0], x-10, y, 330, "#ffc65a", 12))

    def sky(x, y):
        d = pen[0]
        d.ellipse((x-130, y-130, x+130, y+130), fill="#ffc65a", outline=INK, width=6)
        for r, a, q in ((160, .6, 20), (170, 3.6, 28)):
            d.ellipse((x+r*cos(a)-q, y+r*sin(a)-q, x+r*cos(a)+q, y+r*sin(a)+q), fill="#f3ecd9", outline=INK, width=5)
        d.arc((x-186, y-60, x+186, y+60), 0, 360, fill="#f3ecd9", width=7)
    banner("ban_sky", "#3c3478", "#4a418f", "NIEBO\nSPRZED\nSMOGU", "Seanse co noc. Gwiazdy z archiwum.", sky)

    def tale(x, y):
        d = pen[0]
        d.polygon([(x-120, y+190), (x-90, y-40), (x, y-190), (x+90, y-40), (x+120, y+190)], fill="#1c1a38")
        d.ellipse((x-50, y-90, x+50, y+30), fill="#0e0d20")
        for k in (-1, 1):
            d.ellipse((x+k*20-8, y-40, x+k*20+8, y-24), fill="#ffc65a")
            d.ellipse((x+k*150-26, y-30, x+k*150+26, y+22), fill="#b9a6ff", outline=INK, width=5)
    banner("ban_tale", "#54407e", "#614b91", "REZONANCI:\nBAJKA CZY\nBAJKA?", "Dwie odpowiedzi do wyboru.", tale)

    def robot(x, y):
        d = pen[0]
        d.rounded_rectangle((x-110, y-60, x+110, y+170), 50, fill="#f3ecd9", outline=INK, width=6)
        d.rounded_rectangle((x-76, y-180, x+76, y-70), 34, fill="#f3ecd9", outline=INK, width=6)
        for k in (-1, 1):
            d.ellipse((x+k*34-16, y-144, x+k*34+16, y-112), fill="#ffae1a", outline=INK, width=5)
            d.line([(x+k*108, y-10), (x+k*160, y+50), (x+k*150, y-90)], fill=INK, width=14)
        d.ellipse((x+126, y-136, x+178, y-84), fill="#b8903f", outline=INK, width=5)
        d.rectangle((x-60, y+10, x+60, y+90), fill="#4f7a5a", outline=INK, width=5)
    banner("ban_basia", "#3f5f4a", "#4a6f57", "BASIA-1\nGOTUJE\nSIĘ", "Tylko patrzeć. Zupy nie będzie.", robot)
    banner("ban_knot", "#2a3566", "#354280", "PAMIĘTAMY\nZA CIEBIE", "Fundacja Kurogane. Było lepiej. Będzie nasze.", lambda x, y: knot(pen[0], x, y, 300, "#f3ecd9"))

    d = ImageDraw.Draw(im)

    def cell(key, bg):
        x, y, w, h = GOODS[key]
        d.rectangle((x, y, x+w-1, y+h-1), fill=bg)
        return x, y, w, h
    x, y, w, h = cell("truck", "#2a3566")
    knot(d, x+130, y+130, 190, "#f3ecd9")
    d.text((x+260, y+88), "TRANSPORT PAMIĘCI", font=fit(d, "TRANSPORT PAMIĘCI", 98, 740), fill="#f3ecd9", anchor="lm")
    d.text((x+260, y+176), "MUZEUM DOBREJ PAMIĘCI · OSTROŻNIE, PRZESZŁOŚĆ", font=fit(d, "MUZEUM DOBREJ PAMIĘCI · OSTROŻNIE, PRZESZŁOŚĆ", 44, 740), fill="#ffc65a", anchor="lm")
    x, y, w, h = cell("crate", "#c9a66b")
    d.text((x+w/2, y+80), "NIE RZUCAĆ", font=font(92), fill=INK, anchor="mm")
    d.text((x+w/2, y+176), "HISTORIA W ŚRODKU", font=font(56), fill=INK, anchor="mm")
    d.rectangle((x+10, y+10, x+w-11, y+h-11), outline=INK, width=6)
    x, y, w, h = cell("crate_r", "#c9a66b")
    d.text((x+110, y+128), "R", font=font(250), fill="#54407e", anchor="mm")
    text_block(d, (x+220, y+48), "PROJEKT R\nKURATOROWI\nANI SŁOWA", font(48), INK, 280, 1.2)
    d.rectangle((x+10, y+10, x+w-11, y+h-11), outline="#54407e", width=8)
    # Rozkładana książka.
    x, y, w, h = cell("page_l", "#f0e4c4")
    f = font(43, name="PatrickHand-Regular.ttf")
    d.text((x+w/2, y+34), "O REZONANCIE", font=font(66), fill="#54407e", anchor="ma")
    text_block(d, (x+34, y+118), "Za siedmioma płotami żył Rezonant. Kiedy nucił, kamienie wstawały i szły za nim.\nLudzie pytali, czego chce. „Ciszy” – mówił i odchodził tam, gdzie jej jeszcze trochę było.", f, INK, w-64, 1.06)
    x, y, w, h = cell("page_r", "#f0e4c4")
    text_block(d, (x+34, y+44), "Pewnego dnia przyszli panowie w granatowych płaszczach. Mieli umowę, klatkę i dobre słowo.\nRezonant zanucił po raz ostatni.", f, INK, w-64, 1.06)
    d.rectangle((x+34, y+350, x+w-34, y+450), fill="#d9c795")
    d.text((x+w/2, y+400), "ZAKOŃCZENIE ZMIENIONE PRZEZ WYDAWCĘ", font=fit(d, "ZAKOŃCZENIE ZMIENIONE PRZEZ WYDAWCĘ", 40, w-100), fill="#54407e", anchor="mm")
    x, y, w, h = cell("tag", "#f3ecd9")
    d.rectangle((x+8, y+8, x+w-9, y+h-9), outline="#b8903f", width=8)
    d.text((x+w/2, y+70), "HERBATA", font=font(56), fill=INK, anchor="mm")
    d.line([(x+140, y+110), (x+104, y+190), (x+146, y+190), (x+110, y+276)], fill="#4c559a", width=14)
    d.text((x+w/2, y+318), "BURZOWA", font=font(56), fill="#4c559a", anchor="mm")
    for key, bg, t, s2 in (("card_a", "#2a3566", "POZDROWIENIA", "Z DOLNEGO"), ("card_b", "#584a86", "BYŁO LEPIEJ", "2041"), ("card_c", "#4f7a5a", "TRAWNIK", "DO POWIESZENIA"), ("card_d", "#a87b32", "ŻURAW", "KTÓRY NIE LATAŁ")):
        x, y, w, h = cell(key, bg)
        d.rectangle((x+10, y+10, x+w-11, y+h-11), outline="#f3ecd9", width=5)
        if key == "card_a":
            for i in range(4):
                d.rectangle((x+30+i*52, y+96-i % 2*14, x+66+i*52, y+136), fill="#ffc65a")
            for i in range(3):
                d.arc((x+16+i*76, y+110, x+92+i*76, y+144), 0, 180, fill="#f3ecd9", width=5)
        elif key == "card_d":
            crane_bird(d, x+128, y+98, 90, "#f3ecd9", 6)
        else:
            knot(d, x+w/2, y+112, 80, "#f3ecd9", INK, 4)
        d.text((x+w/2, y+40), t, font=fit(d, t, 38, w-44), fill="#f3ecd9", anchor="mm")
        d.text((x+w/2, y+h-30), s2, font=fit(d, s2, 26, w-44), fill="#ffe2a8", anchor="mm")
    for key, bg, t, s2 in (("box_a", "#d8a63c", "KULA", "Z PRAWDZIWYM SMOGIEM"), ("box_b", "#584a86", "PUZZLE", "BRAKUJE JEDNEGO, CELOWO")):
        x, y, w, h = cell(key, bg)
        d.text((x+w/2, y+76), t, font=font(78), fill=INK if key == "box_a" else "#f3ecd9", anchor="mm")
        d.text((x+w/2, y+144), s2, font=fit(d, s2, 30, w-24), fill=INK if key == "box_a" else "#ffe2a8", anchor="mm")
    x, y, w, h = cell("line4", INK)
    d.text((x+70, y+64), "4", font=font(120), fill="#ffc65a", anchor="mm")
    d.text((x+130, y+66), "DOLNE – DNO", font=fit(d, "DOLNE – DNO", 84, 360), fill="#ffc65a", anchor="lm")
    x, y, w, h = cell("kasa", "#b8903f")
    d.text((x+w/2, y+66), "KASA · WSPOMNIENIA", font=fit(d, "KASA · WSPOMNIENIA", 80, w-40), fill=INK, anchor="mm")
    x, y, w, h = cell("nr17", "#2a3566")
    d.text((x+w/2, y+92), "17", font=font(170), fill="#f3ecd9", anchor="mm")
    x, y, w, h = cell("guide", "#efe6cf")
    d.arc((x+68, y+24, x+188, y+144), 180, 360, fill=INK, width=16)
    for k in (60, 172):
        d.rounded_rectangle((x+k, y+80, x+k+30, y+142), 8, fill="#584a86", outline=INK, width=5)
    x, y, w, h = cell("keep", "#d8a63c")
    d.text((x+w/2, y+60), "NIE DOTYKAĆ", font=font(76), fill=INK, anchor="mm")
    d.text((x+w/2, y+130), "ALARM MA ZŁY DZIEŃ", font=font(48), fill=INK, anchor="mm")
    x, y, w, h = cell("wet", "#ffc65a")
    d.text((x+w/2, y+58), "ŚLISKO", font=font(68), fill=INK, anchor="mm")
    d.text((x+w/2, y+124), "EKSPONAT", font=font(48), fill=INK, anchor="mm")
    x, y, w, h = cell("shirt", "#584a86")
    text_block(d, (x+w/2, y+22), "BYŁEM\nW MUZEUM\nI PAMIĘTAM", font(50), "#ffe2a8", w, 1.0, "m")
    x, y, w, h = cell("stamp", "#c9a66b")
    d.rounded_rectangle((x+16, y+30, x+w-17, y+150), 12, outline="#54407e", width=8)
    d.text((x+w/2, y+90), "POPRAWIONE", font=fit(d, "POPRAWIONE", 70, w-60), fill="#54407e", anchor="mm")
    x, y, w, h = cell("r_tag", "#f3ecd9")
    d.text((x+w/2, y+60), "TROP 14", font=font(64), fill="#54407e", anchor="mm")
    d.text((x+w/2, y+126), "NIE NUCIĆ", font=font(48), fill=INK, anchor="mm")
    return im


# ───────────── ekrany ─────────────
SW, SH = 2048, 1024
CELLS = {
    "ticket": (0, 0, 512, 768), "till": (512, 0, 512, 256), "cams": (1024, 0, 1024, 512), "basia": (512, 256, 512, 256),
    "retouch": (512, 512, 768, 512), "planet": (1280, 512, 512, 256), "alarm": (1280, 768, 512, 256), "eye": (1792, 512, 256, 256),
    "radar": (1792, 768, 256, 256), "blank": (0, 768, 256, 256), "queue": (256, 768, 256, 256),
}


def screen_atlas():
    from PIL import Image, ImageDraw
    atlas = Image.new("RGB", (SW, SH))

    def cell(name, draw, bg="#0b1024", rim=BRASS):
        x, y, w, h = CELLS[name]
        im = Image.new("RGB", (w, h), bg)
        d = ImageDraw.Draw(im)
        draw(d, w, h)
        if rim:
            d.rectangle((5, 5, w-6, h-6), outline=rim, width=4)
        atlas.paste(finish(im, 5, .9), (x, y))

    def ticket(d, w, h):
        knot(d, w/2, 130, 170, "#efe6cf")
        d.text((w/2, 262), "BILETY", font=font(100), fill=AMBER, anchor="mm")
        for i, (a, b) in enumerate((("NORMALNY", "40"), ("ULGOWY (MILCZĄCY)", "20"), ("Z WŁASNĄ PAMIĘCIĄ", "ZAKAZ"), ("PRZEWODNIK AUDIO", "+15"))):
            y = 350+i*92
            d.rounded_rectangle((28, y, w-28, y+78), 12, fill="#1c2650")
            d.text((46, y+40), a, font=fit(d, a, 44, 280), fill=WHITE, anchor="lm")
            d.text((w-46, y+40), b, font=font(48), fill=AMBER if b != "ZAKAZ" else VIOLET, anchor="rm")
        d.text((w/2, 738), "MUZEUM ZAMKNIĘTE", font=font(38), fill=GREEN, anchor="mm")
    cell("ticket", ticket)

    def till(d, w, h):
        d.text((26, 60), "OSTATNI ZWIEDZAJĄCY", font=font(48), fill=WHITE, anchor="lm")
        d.text((26, 132), "WYSZEDŁ: 17:58", font=font(60), fill=GREEN, anchor="lm")
        d.text((26, 204), "ZAPAMIĘTAŁ: ZA DUŻO", font=font(52), fill=AMBER, anchor="lm")
    cell("till", till)

    def cams(d, w, h):
        names = ("ATRIUM", "SZKLANKA", "ROBOTY", "OGRÓD", "MAGAZYN", "SALA R")
        for i, n in enumerate(names):
            x, y = 20+(i % 3)*332, 20+(i//3)*240
            d.rectangle((x, y, x+318, y+228), fill="#141c3a", outline=BLUE, width=3)
            c, m = "#5f74c4", x+160
            if i == 0:
                crane_bird(d, m, y+126, 130, c, 7)
            elif i == 1:
                d.polygon([(m-46, y+64), (m+46, y+64), (m+36, y+188), (m-36, y+188)], outline=c, width=6)
                d.line([(m+8, y+84), (m-16, y+128), (m+12, y+128), (m-8, y+172)], fill=AMBER, width=6)
            elif i == 2:
                d.rounded_rectangle((m-36, y+112, m+36, y+188), 14, outline=c, width=6)
                d.rounded_rectangle((m-26, y+66, m+26, y+106), 10, outline=c, width=6)
            elif i == 3:
                d.line((m, y+188, m, y+110), fill=c, width=6)
                d.ellipse((m-28, y+62, m+28, y+118), outline=c, width=6)
            else:
                for k in range(3):
                    d.rectangle((m-110+k*72, y+124, m-46+k*72, y+188), outline=c, width=6)
                d.rectangle((m-72, y+62, m-8, y+124), outline=c, width=6)
            d.line((x+4, y+190, x+314, y+190), fill="#43539a", width=4)
            d.text((x+14, y+30), n, font=font(38), fill=WHITE, anchor="lm")
            if i == 5:
                d.rectangle((x+4, y+54, x+314, y+224), fill="#0b1024")
                d.text((x+160, y+140), "TEJ SALI NIE MA", font=font(40), fill=VIOLET, anchor="mm")
            else:
                d.ellipse((x+288, y+20, x+304, y+36), fill=GREEN if i != 2 else AMBER)
    cell("cams", cams)

    def basia(d, w, h):
        for k in (-1, 1):
            d.ellipse((w/2+k*110-58, 60, w/2+k*110+58, 176), fill=AMBER)
            d.pieslice((w/2+k*110-58, 60, w/2+k*110+58, 176), 180+k*14, 360+k*14, fill="#0b1024")
        d.arc((w/2-60, 176, w/2+60, 236), 200, 340, fill=AMBER, width=10)
    cell("basia", basia, rim=None)

    def retouch(d, w, h):
        d.text((28, 46), "RETUSZ HISTORII · WERSJA 9", font=font(50), fill=WHITE, anchor="lm")
        for i, t in enumerate(("PRZED", "PO")):
            x = 30+i*362
            d.rectangle((x, 90, x+346, 400), fill="#caa96a" if not i else "#d9c08a")
            d.rectangle((x, 330, x+346, 400), fill="#7a6238")
            for k in range(5):
                if i and k in (1, 2):
                    d.ellipse((x+34+k*62-18, 176, x+34+k*62+18, 212), outline="#7a6238", width=3)
                    continue
                d.ellipse((x+34+k*62-20, 170, x+34+k*62+20, 212), fill="#3a2e1c")
                d.rounded_rectangle((x+34+k*62-28, 214, x+34+k*62+28, 350), 14, fill="#3a2e1c")
            d.text((x+173, 116), t, font=font(44), fill="#3a2e1c", anchor="mm")
        d.text((28, 446), "USUNIĘTO: 2 OSOBY, 1 STRAJK. ZAPISZ?", font=font(46), fill=AMBER, anchor="lm")
        
    cell("retouch", retouch)

    def planet(d, w, h):
        d.text((24, 48), "SEANS 21:00", font=font(52), fill=WHITE, anchor="lm")
        for r, c, a in ((40, AMBER, 0), (76, VIOLET, 1.1), (112, BLUE, 3.9)):
            d.ellipse((384-r, 140-r*.7, 384+r, 140+r*.7), outline="#43539a", width=3)
            d.ellipse((384+r*cos(a)-10, 140+r*.7*sin(a)-10, 384+r*cos(a)+10, 140+r*.7*sin(a)+10), fill=c)
        d.text((24, 120), "GWIAZD: 6104", font=font(38), fill=AMBER, anchor="lm")
        d.text((24, 172), "AUTOR:", font=font(40), fill=WHITE, anchor="lm")
        d.text((24, 214), "NIEZNANY", font=font(40), fill=VIOLET, anchor="lm")
    cell("planet", planet)

    def alarm(d, w, h):
        d.text((w/2, 64), "GABLOTY PANCERNE", font=font(60), fill=WHITE, anchor="mm")
        d.text((w/2, 142), "W PODŁODZE", font=font(72), fill=GREEN, anchor="mm")
        d.text((w/2, 214), "NACISNĄĆ W RAZIE ZACHWYTU", font=font(36), fill=AMBER, anchor="mm")
    cell("alarm", alarm)

    def eye(d, w, h):
        d.ellipse((38, 38, w-38, h-38), fill=AMBER)
        d.ellipse((92, 92, w-92, h-92), fill="#0b1024")
        d.ellipse((108, 84, 140, 116), fill=WHITE)
    cell("eye", eye, rim=None)

    def radar(d, w, h):
        for r in (36, 72, 108):
            d.ellipse((128-r, 128-r, 128+r, 128+r), outline=VIOLET, width=4)
        d.pieslice((20, 20, 236, 236), 290, 330, fill="#3a2a80")
        d.ellipse((160, 64, 180, 84), fill=AMBER)
        d.text((128, 234), "NUCENIE: 1", font=font(30), fill=WHITE, anchor="ms")
    cell("radar", radar)

    def queue(d, w, h):
        d.text((w/2, 56), "KOLEJKA", font=font(48), fill=WHITE, anchor="mm")
        d.text((w/2, 146), "0", font=font(140), fill=GREEN, anchor="mm")
        d.text((w/2, 222), "PROSIMY STAĆ", font=font(34), fill=AMBER, anchor="mm")
    cell("queue", queue)
    return atlas


# ───────────── plansze ─────────────

def board(w, h, bg, seed=1):
    from run31 import paper
    from PIL import ImageDraw
    im = paper(w, h, bg, seed)
    return im, ImageDraw.Draw(im)


INTROS = {
    "hall": ("ATRIUM\nŻURAWIA", "#2a3566", "Zanim powstało Kurogane, w mieście żyły żurawie. Były wielkie, żółte i kompletnie nieefektywne. Badania wykazały, że nigdy nie potrafiły latać, co tłumaczy ich smutek.\n\nSzkielet złożono według instrukcji. Zostało jedenaście śrub."),
    "flood": ("DZIELNICE\nDOLNE", "#3f5a50", "W 2041 roku Dzielnice Dolne postanowiły zamieszkać pod wodą. Decyzja zapadła nagle, w nocy i bez głosowania.\n\nKurogane natychmiast ruszyło z pomocą: ustawiło bramkę na schodach w górę."),
    "storm": ("BURZA\nW SZKLANCE", "#3a427f", "Kiedyś pogodę rozdawano za darmo. Ostatnią dziką burzę schwytano w 2051 roku i podano w szkle, z cukrem.\n\nPrzy zamieszaniu łyżeczką burza sobie przypomina, że jest zła."),
    "daily": ("ŻYCIE\nCODZIENNE", "#8a6638", "Jak żyli ludzie sto lat temu? Nie wiemy, więc opisaliśmy to śmiało.\n\nWszystkie przedmioty są autentyczne. Opisy zatwierdziła komisja, w której nikt nigdy nie robił prania."),
    "robots": ("GALERIA\nROBOTÓW", "#3b4560", "Pierwsze roboty miały pomagać. Potem zaczęły mieć zdanie.\n\nPokazujemy okazy wyłączone, grzeczne i jeden, który tylko udaje. Pytania o zupę prosimy kierować do kuratora, nie do Basi."),
    "planet": ("NIEBO\nSPRZED SMOGU", "#3c3478", "Świadkowie twierdzą, że nad miastem widywano gwiazdy. Odtworzyliśmy je z pocztówek i jednego swetra.\n\nPatrzenie w górę jest wliczone w bilet."),
    "garden": ("OGRÓD\nOSTATNICH ROŚLIN", "#3f5f4a", "Ta kolekcja rosła przy drogach i nikt nie robił jej zdjęć.\n\nProsimy nie oddychać na mlecz. Prosimy w ogóle ograniczyć oddychanie: rośliny są do tego i tak przyzwyczajone."),
    "tales": ("GABINET\nBAJEK", "#54407e", "Rezonanci, płanetniki i uczciwi deweloperzy: stworzenia, w które wierzyli nasi dziadkowie.\n\nNauka jest zgodna: rezonanci nie istnieją. Jeśli widzieli Państwo rezonanta, prosimy o adres."),
    "temp": ("WYSTAWA\nW MONTAŻU", "#6b5a3a", "PREZES: CZŁOWIEK, MARMUR, WIZJA. Otwarcie w czwartek.\n\nTa wystawa zastępuje wystawę o strajku portowym, która nigdy nie powstała i nie wolno pytać, gdzie jest."),
}


def intro(key):
    title, bg, body = INTROS[key]

    def draw():
        im, d = board(768, 1024, bg, len(key))
        d.rectangle((26, 26, 741, 997), outline="#b8903f", width=6)
        y = 70
        for row in title.split("\n"):
            d.text((64, y), row, font=fit(d, row, 128, 640), fill="#f3ecd9", anchor="la")
            y += 118
        d.rectangle((64, y+22, 264, y+32), fill="#ffc65a")
        text_block(d, (64, y+66), body, font(47), "#f3ecd9", 640, 1.12)
        knot(d, 672, 928, 90, "#f3ecd9", INK, 4)
        return im
    return draw


def poster_rules():
    im, d = board(768, 1024, "#e6dcc0", 4)
    d.rectangle((26, 26, 741, 997), outline=NIGHT, width=8)
    d.text((384, 96), "REGULAMIN", font=font(120), fill=NIGHT, anchor="mm")
    y = 180
    for i, t in enumerate(("Nie dotykać eksponatów. Eksponaty nie dotykają Państwa.", "Nie pamiętać na własną rękę.", "Selfie z Prezesem jest obowiązkowe.", "Nucenie w Gabinecie Bajek zgłaszamy ochronie.", "Wyjście tylko przez sklep.")):
        d.ellipse((60, y+6, 128, y+74), fill="#584a86")
        d.text((94, y+41), str(i+1), font=font(56), fill="#f3ecd9", anchor="mm")
        y = max(text_block(d, (156, y), t, font(47), INK, 560, 1.04)+26, y+96)
    knot(d, 660, 910, 100, "#f3ecd9", INK, 5)
    return im


def poster_exit():
    im, d = board(768, 1024, "#d8a63c", 6)
    d.rectangle((26, 26, 741, 997), outline=INK, width=8)
    d.text((384, 130), "WYJŚCIE", font=font(180), fill=INK, anchor="mm")
    d.text((384, 270), "TYLKO", font=font(150), fill="#584a86", anchor="mm")
    d.text((384, 410), "PRZEZ SKLEP", font=fit(d, "PRZEZ SKLEP", 150, 660), fill=INK, anchor="mm")
    d.polygon([(130, 520), (430, 520), (430, 460), (640, 590), (430, 720), (430, 660), (130, 660)], fill=INK)
    text_block(d, (384, 780), "Wspomnienie bez paragonu nie podlega reklamacji.", font(56), INK, 620, 1.08, "m")
    return im


def poster_plan():
    im, d = board(1024, 768, "#e6dcc0", 9)
    d.text((40, 56), "PLAN MUZEUM", font=font(76), fill=NIGHT, anchor="lm")
    d.text((984, 56), "ZWIEDZANIE W PRAWO", font=font(44), fill="#584a86", anchor="rm")
    rooms = (
        (380, 250, 640, 510, "ŻURAW", "#9aa5c8"), (260, 270, 380, 430, "DOLNE", "#7f9a86"), (260, 180, 380, 270, "SZKLANKA", "#7a83c4"),
        (640, 380, 760, 510, "ŻYCIE", "#d3b06a"), (640, 180, 760, 380, "ROBOTY", "#8a91a4"), (420, 510, 580, 620, "KASA", "#c9ad7c"),
        (580, 510, 700, 620, "SKLEP", "#d8a63c"), (260, 110, 760, 180, "TU NIC NIE MA", "#b7b09c"),
    )
    for x0, y0, x1, y1, t, c in rooms:
        d.rectangle((x0, y0, x1, y1), fill=c, outline=INK, width=5)
        d.text(((x0+x1)/2, (y0+y1)/2), t, font=fit(d, t, 44, x1-x0-14), fill=INK, anchor="mm")
    d.arc((400, 270, 620, 490), 60, 390, fill="#f3ecd9", width=16)
    for i, (t, c) in enumerate((("PIĘTRO:", INK), ("NIEBO", "#3c3478"), ("BAJKI", "#54407e"), ("OGRÓD", "#3f5f4a"), ("PREZES", "#6b5a3a"))):
        d.text((800, 220+i*62), t, font=font(52), fill=c, anchor="lm")
    d.text((40, 220), "JESTEŚ", font=font(52), fill=INK, anchor="lm")
    d.text((40, 272), "TUTAJ.", font=font(52), fill=INK, anchor="lm")
    d.text((40, 336), "PO", font=font(52), fill="#584a86", anchor="lm")
    d.text((40, 388), "GODZINACH.", font=font(40), fill="#584a86", anchor="lm")
    d.ellipse((486, 594, 514, 622), fill="#584a86", outline=INK, width=4)
    d.line([(230, 260), (230, 654), (500, 654), (500, 624)], fill="#584a86", width=7, joint="curve")
    d.text((512, 700), "STREFY „TU NIC NIE MA” PROSIMY NIE ZWIEDZAĆ", font=font(42), fill=INK, anchor="mm")
    return im


def frieze_history():
    # Oś czasu Dzielnic Dolnych: woda rośnie, uśmiechy też.
    im, d = board(2048, 512, "#dfd3b2", 12)
    for i in range(6):
        x = i*341
        lvl = 470-i*56
        for k in range(5):
            bx, bh = x+24+k*62, 150+((i*3+k*7) % 5)*26
            d.rectangle((bx, 470-bh, bx+50, 470), fill=("#7a6a8f", "#a87b32", "#5d6f8a")[(i+k) % 3], outline=INK, width=4)
            for a in range(3):
                d.rectangle((bx+12, 470-bh+18+a*44, bx+36, 470-bh+42+a*44), fill="#ffc65a" if (a+k+i) % 3 else "#39415f")
        d.rectangle((x, lvl, x+341, 512), fill="#3f6a66")
        for a in range(3):
            d.arc((x+a*114, lvl-12, x+a*114+114, lvl+14), 180, 360, fill="#dfe8d2", width=5)
        d.rectangle((x, 0, x+341, 96), fill="#2f4740" if i % 2 else "#3f5a50")
        d.text((x+18, 48), ("2040", "2041", "2044", "2047", "2052", "DZIŚ")[i], font=font(58), fill="#ffc65a", anchor="lm")
        t = ("NUDA", "ATRAKCJA", "PLAŻA", "RYBY!", "CISZA", "WYSTAWA")[i]
        d.text((x+328, 50), t, font=fit(d, t, 42, 170), fill="#f3ecd9", anchor="rm")
        d.line((x, 0, x, 512), fill=INK, width=6)
    d.rectangle((3, 3, 2044, 508), outline=INK, width=8)
    return im


def map_r():
    # Mapa poszukiwań za ścianą magazynu.
    im, d = board(1024, 768, "#2a2f4e", 15)
    r = random.Random(3)
    for i in range(14):
        for j in range(9):
            if r.random() < .84:
                x, y = 30+i*70, 110+j*68
                d.rectangle((x, y, x+30+r.random()*30, y+26+r.random()*30), fill="#3a4170", outline="#525b96", width=2)
    d.line([(0, 520), (260, 470), (540, 560), (800, 430), (1024, 470)], fill="#4a5fae", width=34)
    pins = [(130+int(r.random()*760), 150+int(r.random()*500)) for _ in range(13)]+[(612, 380)]
    for a, b in zip(pins, pins[1:]):
        d.line((*a, *b), fill="#b8903f", width=3)
    for i, (x, y) in enumerate(pins):
        q = 13 if i < 13 else 26
        d.ellipse((x-q, y-q, x+q, y+q), fill="#ffc65a" if i < 13 else "#b9a6ff", outline=INK, width=5)
    d.text((660, 376), "TUTAJ?", font=font(56), fill="#b9a6ff", anchor="lm")
    d.rectangle((0, 0, 1024, 92), fill="#54407e")
    d.text((30, 48), "PROJEKT R · KTO NUCI?", font=font(68), fill="#f3ecd9", anchor="lm")
    d.text((994, 48), "TROPY 14", font=font(56), fill="#ffc65a", anchor="rm")
    d.rectangle((0, 700, 1024, 768), fill="#1c2038")
    d.text((30, 734), "MUZEUM NIC O TYM NIE WIE. PROSZĘ NIE MÓWIĆ MUZEUM.", font=font(42), fill="#ffc65a", anchor="lm")
    return im


def photo_wall():
    # Trzy kolejne wersje tej samej fotografii: coraz mniej ludzi.
    from PIL import Image, ImageDraw
    src = painting("band", 640, 640)
    im, d = board(2048, 768, "#c8cbd3", 21)
    for i, t in enumerate(("ORYGINAŁ", "WERSJA 4", "WERSJA 9 (OSTATECZNA)")):
        x = 44+i*670
        p = src.copy()
        q = ImageDraw.Draw(p)
        w = p.width
        for k in ((), (0, 4), (0, 1, 3, 4))[i]:
            cx = w*(.2, .375, .54, .7, .86)[k]
            q.rounded_rectangle((cx-w*.09, w*.28, cx+w*.09, w*.965), 36, fill="#efe6cf", outline="#8a6638", width=4)
            q.ellipse((cx-w*.065, w*.155, cx+w*.065, w*.305), fill="#efe6cf", outline="#8a6638", width=4)
        im.paste(p, (x, 40))
        d.rectangle((x-6, 34, x+646, 686), outline=INK, width=8)
        d.text((x+320, 726), t, font=font(56), fill=INK, anchor="mm")
    return im


def deliveries():
    im, d = board(768, 1024, "#e6dcc0", 18)
    d.rectangle((26, 26, 741, 997), outline=INK, width=8)
    d.text((60, 90), "DOSTAWY", font=font(120), fill=INK, anchor="lm")
    rows = (("Głowa Prezesa", "JEST"), ("Reszta Prezesa", "CŁO"), ("Mlecz, zapas", "BRAK"), ("Kałuża, 40 l", "JEST"), ("Prawda, 1 szt.", "ZWROT"), ("Skrzynia R", "NIE PYTAĆ"), ("Woda do burzy", "JEST"))
    for i, (a, b) in enumerate(rows):
        y = 200+i*96
        d.line((60, y+72, 708, y+72), fill="#a08a5c", width=4)
        d.text((60, y+36), a, font=font(56), fill=INK, anchor="lm")
        d.text((708, y+36), b, font=font(52), fill={"JEST": "#3f6a3a", "NIE PYTAĆ": "#54407e"}.get(b, "#a86a1c"), anchor="rm")
    d.text((384, 930), "kierowca: Zdzisiek", font=font(56, name="Caveat-Variable.ttf"), fill="#584a86", anchor="mm")
    return im


POSTERS = {
    **{f"run33_intro_{k}": (intro(k), f"Tekst sali: {v[0].replace(chr(10), ' ').title()}") for k, v in INTROS.items()},
    "run33_rules": (poster_rules, "Regulamin muzeum"), "run33_exit": (poster_exit, "Wyjście tylko przez sklep"),
    "run33_plan": (poster_plan, "Plan muzeum"), "run33_frieze": (frieze_history, "Fryz: historia Dzielnic Dolnych"),
    "run33_map_r": (map_r, "Mapa poszukiwań rezonantów"), "run33_photos": (photo_wall, "Retusz fotografii"),
    "run33_deliveries": (deliveries, "Lista dostaw"),
}

# ───────────── obrazy ─────────────
# id: (ziarno wybranego wariantu, szerokość, wysokość, opis)
PAINTINGS = {
    "flood": (330, 1024, 576, "Obraz: nocna ulica pod wodą"), "dance": (330, 1024, 576, "Obraz: taniec nad powodzią"),
    "chair": (331, 672, 896, "Portret Prezesa"), "cranes": (332, 1024, 576, "Obraz: żurawie w naturze"),
    "wander": (330, 640, 832, "Drzeworyt: wędrowiec i kamienie"), "cradle": (331, 640, 832, "Drzeworyt: bajka przy piecu"),
    "bell": (330, 640, 832, "Drzeworyt: góra i kręgi dźwięku"), "teastorm": (331, 768, 768, "Obraz: statek w szklance"),
    "cook": (332, 640, 832, "Reklama robota kuchennego"), "moon": (331, 1024, 576, "Obraz: Księżyc w leasingu"),
    "dandelion": (331, 640, 832, "Tablica botaniczna: mlecz"), "nettle": (330, 640, 832, "Tablica botaniczna: pokrzywa"),
    "cave": (332, 1024, 576, "Malowidło: rodzina przy telewizorze"), "sock": (330, 640, 832, "Obraz: ołtarz skarpet"),
    "laundry": (340, 1024, 576, "Obraz: pranie na ulicy"), "tram": (340, 1024, 576, "Obraz: tramwaj w deszczu"),
    "radio": (341, 640, 832, "Obraz: rodzina słucha radia"), "rain": (341, 640, 832, "Obraz: sprzedawca deszczu w słoikach"),
    "smoke": (340, 1024, 576, "Obraz: dymy nad miastem"), "geese": (341, 640, 832, "Drzeworyt: płanetnik nad wsią"),
    "well": (341, 640, 832, "Drzeworyt: grająca studnia"), "thistle": (341, 640, 832, "Tablica botaniczna: ostropest"),
    "plantain": (341, 640, 832, "Tablica botaniczna: babka"), "strike": (340, 1024, 576, "Obraz: strajk portowy, o który nie wolno pytać"),
}


def tame(image):
    """Barwy zastrzeżone w obrazach: czerwień do ugru, cyjan do granatu, magenta do fioletu."""
    import numpy as np
    from PIL import Image
    a = np.asarray(image.convert("HSV")).astype(float)
    h, s = a[..., 0]/255*360, a[..., 1]
    strong = np.clip((s-70)/60, 0, 1)
    out = h.copy()
    red = (h < 20) | (h > 340)
    out = np.where(red, 28, out)
    out = np.where((h >= 165) & (h < 205), 218, out)
    out = np.where((h >= 285) & (h <= 340), 262, out)
    a[..., 0] = np.where(strong > .05, out, h) % 360/360*255
    a[..., 1] = np.where(red | ((h >= 285) & (h <= 340)), s*.82, s)
    return Image.fromarray(a.astype("uint8"), "HSV").convert("RGB")


def painting(key, w, h):
    from PIL import Image, ImageOps
    seed = PAINTINGS[key][0] if key in PAINTINGS else BAND_SEED
    with Image.open(RAW / f"{key}_{seed}.png") as im:
        # Tablice z rycin mają u dołu udawane pismo modelu obrazów: przycięcie brzegu je usuwa.
        bleed = .045 if key in ("thistle", "plantain") else 0
        return ImageOps.fit(tame(im.convert("RGB")), (w, h), Image.LANCZOS, bleed)


BAND_SEED = 331


# ───────────── neony ─────────────

def i_knot(d, x, y, c):
    knot(d, x, y, 250, c, c, 4)


def wide(text, color, icon=None, w=1024):
    def draw(d):
        left = 40
        if icon:
            icon(d, 150, 160, color)
            left = 290
        d.text(((left+w-30)/2, 164), text, font=fit(d, text, 210, w-70-left), fill=color, anchor="mm")
        d.rounded_rectangle((12, 12, w-13, 307), 36, outline=color, width=7)
    return lambda: neon(w, 320, draw)


def big_sign():
    def draw(d):
        knot(d, 200, 256, 380, WHITE, "#000000", 10)
        d.text((430, 150), "MUZEUM", font=font(210), fill=WHITE, anchor="lm")
        d.text((430, 360), "DOBREJ PAMIĘCI", font=fit(d, "DOBREJ PAMIĘCI", 260, 1560), fill=AMBER, anchor="lm")
    return neon(2048, 512, draw)


SIGNS = {
    "run33_sign_muzeum": (big_sign, "Neon Muzeum Dobrej Pamięci"),
    **{f"run33_sign_{k}": (wide(t, c), f"Neon: {t}") for k, t, c in (
        ("dolne", "DZIELNICE DOLNE", GREEN), ("burza", "BURZA W SZKLANCE", BLUE), ("zycie", "ŻYCIE CODZIENNE", AMBER),
        ("roboty", "ROBOTY", WHITE), ("niebo", "NIEBO", VIOLET), ("ogrod", "OGRÓD", GREEN), ("bajki", "GABINET BAJEK", VIOLET),
        ("sklep", "SKLEP", AMBER), ("zaplecze", "TU NIC NIE MA", WHITE), ("prezes", "PREZES", AMBER), ("kasa", "KASA", AMBER))},
}


def jobs():
    out = {f"surfaces/{k}": v for k, v in SURFACES.items()}
    out.update({f"posters/{k}": v for k, v in POSTERS.items()})
    out.update({f"posters/run33_art_{k}": (lambda k=k, w=w, h=h: painting(k, w, h), t) for k, (_, w, h, t) in PAINTINGS.items()})
    out.update({f"signs/{k}": v for k, v in SIGNS.items()})
    out["decals/run33_medalion"] = medallion, "Medalion osi czasu w posadzce atrium"
    out["screens/screen_run33"] = screen_atlas, "Ekrany muzeum"
    out["labels/label_run33"] = plaque_atlas, "Tabliczki eksponatów"
    out["labels/label_run33_goods"] = goods_atlas, "Banery, skrzynie i pamiątki muzeum"
    return out


def save(key, image, text):
    from PIL import Image
    from process import dominant
    category, id_ = key.split("/")
    file = OUT / f"{key}.webp"
    image.save(file, "WEBP", quality=88, method=6, exact=True)
    with Image.open(file) as saved:
        tone = dominant(saved.convert("RGB"))
    base = {"id": id_, "category": category}
    prompt = "Proceduralne: tools/textures/run33.py"
    if "_art_" in id_:
        from run33Paintings import SUBJECTS
        prompt = "ComfyUI SDXL: "+SUBJECTS[id_.split("_art_")[1]][2]
    register(OUT / "manifest.json", {**base, "path": f"{key}.webp", "width": image.width, "height": image.height,
             "dominantColor": tone, "description": text, "bytes": file.stat().st_size})
    register(HERE / "catalog.json", {**base, "width": image.width, "height": image.height, "description": text,
             "subject": text, "prompt": prompt, "set": "run33"})
    print(key, image.size, file.stat().st_size)


def main():
    wanted = set(sys.argv[1:])
    for key, (draw, text) in jobs().items():
        if not wanted or key.split("/")[1] in wanted or key.split("/")[0] in wanted:
            save(key, draw(), text)


if __name__ == "__main__":
    main()
