"""Dopracowanie run31–run33: naklejki na podłogi, plamy światła i sufity sal muzeum. Proceduralne: numpy i Pillow.

python tools/textures/mapTouches.py [id…]
"""
import sys
from math import cos, hypot, pi, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from run31 import AMBER, INK, OUT, fit, font, noise, register, rgb, surface  # noqa: E402
from run32 import BLUE, GREEN, VIOLET, WHITE, neon, worn  # noqa: E402

HONEY, CREAM, COAL, SAGE, PLUM, OCHRE, NAVY = "#d99a2e", "#e8dfc6", "#1b2130", "#5f8a78", "#5a4a86", "#c08a2e", "#2f3b63"


def sheet(w, h, fill=(0, 0, 0, 0)):
    from PIL import Image, ImageDraw
    im = Image.new("RGBA", (w, h), fill)
    return im, ImageDraw.Draw(im)


def ink_text(d, xy, text, size, fill, width, anchor="mm"):
    d.text(xy, text, font=fit(d, text, size, width), fill=fill, anchor=anchor)


def hatch(d, box, step, wide, fill):
    """Skośne pasy przycięte do prostokąta."""
    from PIL import Image, ImageDraw
    x0, y0, x1, y1 = box
    im = Image.new("RGBA", (x1-x0, y1-y0), (0, 0, 0, 0))
    q = ImageDraw.Draw(im)
    h = y1-y0
    for x in range(-h, x1-x0+h, step):
        q.polygon([(x, h), (x+wide, h), (x+wide+h, 0), (x+h, 0)], fill=fill)
    d._image.alpha_composite(im, (x0, y0))


# ───────────── wspólne ─────────────

def light_pool():
    """Miękka plama światła lampy na podłodze: biel, przezroczystość maleje ku brzegowi."""
    import numpy as np
    from PIL import Image
    n = 256
    y, x = np.mgrid[0:n, 0:n]
    r = np.hypot(x-n/2+.5, y-n/2+.5)/(n/2)
    a = np.clip(1-r, 0, 1)**1.7
    out = np.ones((n, n, 4))*255
    out[..., 3] = a*255
    return Image.fromarray(out.astype("uint8"), "RGBA")


# ───────────── run31 ─────────────

def mat():
    """Mata uziemiająca pod stanowiskiem naprawy."""
    im, d = sheet(1024, 768)
    d.rounded_rectangle((10, 10, 1013, 757), 46, fill="#33514c", outline=COAL, width=12)
    d.rounded_rectangle((44, 44, 979, 723), 26, outline=HONEY, width=12)
    for y in range(92, 690, 30):
        for x in range(92+(y//30 % 2)*17, 940, 34):
            d.ellipse((x-6, y-6, x+6, y+6), fill="#2a4440")
    d.rounded_rectangle((180, 268, 844, 500), 20, fill="#2a4440")
    ink_text(d, (512, 340), "STREFA UZIEMIONA", 110, CREAM, 610)
    ink_text(d, (512, 440), "najpierw dotknij siebie, potem serwera", 56, HONEY, 610)
    d.line((884, 640, 884, 690), fill=CREAM, width=9)
    for i, w in enumerate((40, 26, 12)):
        d.line((884-w, 690+i*14, 884+w, 690+i*14), fill=CREAM, width=7)
    return im


def parts():
    """Rozebrany serwer ułożony na płachcie, z podpisami."""
    im, d = sheet(1280, 896)
    d.polygon([(22, 40), (1250, 16), (1266, 872), (12, 884)], fill="#c9c2ad", outline=COAL)
    d.line([(22, 40), (1250, 16), (1266, 872), (12, 884), (22, 40)], fill=COAL, width=10)
    for x in (430, 850):
        d.line((x, 30, x+6, 876), fill="#aaa38f", width=5)
    d.line((18, 460, 1260, 448), fill="#aaa38f", width=5)

    def part(box, fill, r=8):
        d.rounded_rectangle([v+9 if i < 2 else v+9 for i, v in enumerate(box)], r, fill="#8f8874")
        d.rounded_rectangle(box, r, fill=fill, outline=COAL, width=7)
    part((70, 90, 520, 210), "#5b6475")
    for i in range(9):
        d.rectangle((96+i*45, 112, 126+i*45, 188), fill="#39414f")
    part((70, 260, 520, 420), "#4d7565")
    for i in range(3):
        d.rectangle((110+i*135, 296, 190+i*135, 376), fill="#2b3140", outline=CREAM, width=4)
    for x, y in ((650, 150), (800, 150), (950, 150)):
        part((x-62, y-62, x+62, y+62), "#39414f")
        d.ellipse((x-50, y-50, x+50, y+50), fill="#2b3140", outline="#7e8798", width=5)
        for k in range(7):
            a = k*2*pi/7
            d.line((x, y, x+44*cos(a), y+44*sin(a)), fill="#7e8798", width=10)
        d.ellipse((x-13, y-13, x+13, y+13), fill=HONEY)
    for i in range(6):
        part((600+i*68, 262, 646+i*68, 420), (PLUM, OCHRE, "#4d7565")[i % 3], 4)
        for k in range(4):
            d.rectangle((610+i*68, 280+k*30, 636+i*68, 300+k*30), fill=COAL)
    pts = [(1070, 90), (1190, 130), (1110, 220), (1200, 300), (1080, 350), (1190, 420)]
    for w, c in ((22, COAL), (12, HONEY)):
        d.line(pts, fill=c, width=w, joint="curve")
    for i in range(14):
        x, y = 92+(i % 7)*62, 520+(i//7)*62
        d.ellipse((x-15, y-15, x+15, y+15), fill="#7e8798", outline=COAL, width=5)
        d.line((x-8, y-8, x+8, y+8), fill=COAL, width=5)
    x, y = 640, 560
    d.ellipse((x-22, y-22, x+22, y+22), fill=HONEY, outline=COAL, width=6)
    d.line((x-11, y+11, x+11, y-11), fill=COAL, width=6)
    d.line((x+30, y+18, x+120, y+66), fill=COAL, width=6)
    ink_text(d, (766, 652), "ta została", 74, COAL, 330, "lm")
    part((900, 500, 1200, 600), "#7a5a3a")
    ink_text(d, (1050, 551), "POZWOLENIE", 60, CREAM, 270)
    ink_text(d, (640, 780), "kolejność składania zna tylko Wieszcz", 92, COAL, 1120)
    return im


def missing():
    """Obrys po wyjętej szafie: przerywana taśma i dopisek obsługi."""
    im, d = sheet(768, 768)
    for i in range(8):
        a, b = 40+i*88, 40+i*88+56
        for q in (30, 722):
            d.rectangle((a, q, b, q+16), fill=HONEY)
            d.rectangle((q, a, q+16, b), fill=HONEY)
    ink_text(d, (384, 300), "TU STAŁA SZAFA 212", 92, HONEY, 620)
    ink_text(d, (384, 400), "odeszła na własną prośbę", 64, CREAM, 620)
    d.arc((300, 470, 468, 610), 20, 160, fill=HONEY, width=14)
    for x in (340, 428):
        d.ellipse((x-12, 480, x+12, 504), fill=HONEY)
    return worn(im, 21)


def volt():
    """Pole pod bateriami: kreskowana obwódka i ostrzeżenie czytelne z dwóch stron."""
    im, d = sheet(1024, 1536)
    for box in ((20, 20, 1004, 100), (20, 1436, 1004, 1516), (20, 100, 100, 1436), (924, 100, 1004, 1436)):
        hatch(d, box, 84, 42, rgb(HONEY)+(255,))
    d.rectangle((20, 20, 1004, 1516), outline=HONEY, width=9)
    d.rectangle((100, 100, 924, 1436), outline=HONEY, width=9)
    return worn(im, 23)


def volt_text():
    im, d = sheet(1024, 256)
    d.polygon([(96, 26), (186, 214), (20, 214)], fill=HONEY)
    d.polygon([(108, 76), (76, 142), (100, 142), (88, 196), (130, 126), (104, 126), (122, 76)], fill=COAL)
    ink_text(d, (610, 84), "800 V · NIE GŁASKAĆ", 124, HONEY, 760)
    ink_text(d, (610, 190), "baterie pamiętają", 82, CREAM, 760)
    return worn(im, 25)


def route():
    """Pas z grotami; kierunek +X."""
    im, d = sheet(1024, 192)
    for y in (8, 168):
        d.rectangle((0, y, 1024, y+16), fill=CREAM)
    for x in (90, 346, 602, 858):
        d.polygon([(x, 50), (x+46, 50), (x+96, 96), (x+46, 142), (x, 142), (x+50, 96)], fill=HONEY)
    return worn(im, 27)


# ───────────── run32 ─────────────

def patches():
    """Łatany asfalt: jaśniejsze i ciemniejsze prostokąty, smołowane szwy, pęknięcia."""
    import numpy as np
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(5)
    w, h = 2048, 1024
    im, d = sheet(w, h)
    for x0, y0, x1, y1, c, a in ((60, 80, 760, 470, "#565a63", 150), (690, 380, 1240, 900, "#23262e", 165), (1330, 90, 1960, 560, "#4c505a", 150), (150, 640, 560, 930, "#2a2d36", 150), (1430, 660, 1900, 950, "#5e626b", 120)):
        d.rectangle((x0, y0, x1, y1), fill=rgb(c)+(a,))
        for (p, q, r, s) in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
            n = 14
            pts = [(p+(r-p)*i/n+rng.normal(0, 3), q+(s-q)*i/n+rng.normal(0, 3)) for i in range(n+1)]
            d.line(pts, fill=(14, 15, 20, 235), width=int(rng.integers(10, 17)), joint="curve")
    for x, y, a, n in ((760, 260, .3, 16), (1240, 700, -.5, 13), (560, 760, .1, 10), (980, 120, 1.0, 11), (1960, 480, 2.6, 12)):
        pts = [(x, y)]
        for _ in range(n):
            a += rng.normal(0, .38)
            pts.append((pts[-1][0]+36*cos(a), pts[-1][1]+36*sin(a)))
        d.line(pts, fill=(13, 14, 19, 220), width=8, joint="curve")
        d.line([(u+3, v+5) for u, v in pts], fill=(110, 112, 122, 90), width=3)
    grain = noise(1024, 40, 3, 3)
    g = np.asarray(Image.fromarray((grain*255).astype("uint8")).resize((w, h)), float)
    a = np.asarray(im).astype(float)
    a[..., :3] = np.clip(a[..., :3]*(.75+g[..., None]/255*.5), 0, 255)
    return Image.fromarray(a.astype("uint8"), "RGBA")


def docks():
    """Pola załadunku 1–3 jedno pod drugim; wybiera je `textureBand`."""
    im, d = sheet(1024, 2304)
    for i, note in enumerate(("odbiór: ręce czyste", "odbiór: ręce policzone", "odbiór: bez pytań")):
        y = i*768
        d.rectangle((16, y+16, 1008, y+752), outline=HONEY, width=22)
        hatch(d, (38, y+38, 986, y+112), 96, 48, rgb(HONEY)+(255,))
        d.text((74, y+400), str(i+1), font=font(430), fill=HONEY, anchor="lm")
        ink_text(d, (330, y+330), "RAMPA", 210, HONEY, 640, "lm")
        ink_text(d, (336, y+470), note, 84, CREAM, 630, "lm")
        d.line((336, y+560, 940, y+560), fill=HONEY, width=10)
        for k in range(6):
            d.rectangle((336+k*104, y+590, 400+k*104, y+626), fill=HONEY)
    return worn(im, 31)


def walkway():
    """Przejście dla pieszych przez drogę wózków: pasy i napis."""
    im, d = sheet(1536, 768)
    for i in range(8):
        d.rectangle((40+i*188, 40, 150+i*188, 560), fill=CREAM)
    ink_text(d, (768, 670), "PIESI MAJĄ PIERWSZEŃSTWO PO WÓZKACH", 130, HONEY, 1440)
    return worn(im, 33)


def sign_r():
    """Szyld linii R: piktogram obroży i napis."""
    def draw(d):
        d.arc((40, 40, 230, 230), 125, 55, fill=VIOLET, width=26)
        d.rounded_rectangle((104, 196, 166, 246), 10, fill=AMBER)
        d.text((270, 148), "SERIA R", font=fit(d, "SERIA R", 190, 480), fill=VIOLET, anchor="lm")
    return neon(768, 288, draw)


# ───────────── run33 ─────────────

def rug():
    """Okrągły dywan salonowy: pasy i wzór z pilotów, kubków i kapci."""
    from PIL import Image, ImageDraw
    n = 1024
    im, d = sheet(n, n)
    c = n/2
    for r, col in ((506, COAL), (496, PLUM), (440, OCHRE), (420, "#394680"), (300, OCHRE), (284, "#7a6bb0"), (150, OCHRE), (136, NAVY)):
        d.ellipse((c-r, c-r, c+r, c+r), fill=col)
    for k in range(48):
        a = k*2*pi/48
        d.line((c+446*cos(a), c+446*sin(a), c+490*cos(a), c+490*sin(a)), fill=CREAM, width=7)
    for k in range(9):
        a = k*2*pi/9
        t, q = sheet(150, 150)
        if k % 3 == 0:
            q.rounded_rectangle((50, 12, 100, 138), 14, fill=CREAM, outline=COAL, width=5)
            for i in range(6):
                q.ellipse((58+(i % 2)*20, 40+(i//2)*26, 72+(i % 2)*20, 54+(i//2)*26), fill=PLUM)
        elif k % 3 == 1:
            q.rounded_rectangle((32, 44, 98, 120), 10, fill=HONEY, outline=COAL, width=5)
            q.arc((84, 56, 128, 104), -90, 90, fill=COAL, width=9)
        else:
            for s in (24, 82):
                q.rounded_rectangle((s, 18, s+46, 132), 22, fill=SAGE, outline=COAL, width=5)
                q.chord((s+4, 22, s+42, 84), 180, 360, fill=CREAM)
        t = t.rotate(-a*180/pi-90, resample=Image.BICUBIC)
        im.alpha_composite(t, (int(c+360*cos(a)-75), int(c+360*sin(a)-75)))
    d = ImageDraw.Draw(im)
    for k in range(12):
        a = k*pi/6
        d.polygon([(c+215*cos(a-.1), c+215*sin(a-.1)), (c+268*cos(a), c+268*sin(a)), (c+215*cos(a+.1), c+215*sin(a+.1)), (c+166*cos(a), c+166*sin(a))], fill=CREAM)
    d.text((c, c), "DOM", font=font(120), fill=CREAM, anchor="mm")
    return im


def hopscotch():
    """Klasy z kredy na szkolnej macie; na jasnym lastryku sama kreda ginęła."""
    im, d = sheet(512, 1536)
    d.rounded_rectangle((6, 6, 505, 1529), 34, fill="#2b3a4d", outline=COAL, width=10)
    d.rounded_rectangle((24, 24, 487, 1511), 22, outline=HONEY, width=6)
    y, k = 1390, 1
    for a in (1, 1, 2, 1, 2, 1):
        w = 170
        for i in range(a):
            x = 256-(a*w)/2+i*w
            d.rectangle((x, y-w, x+w, y), outline=CREAM, width=9)
            d.text((x+w/2, y-w/2), str(k), font=font(120), fill=(HONEY, CREAM, "#a59cf0")[k % 3], anchor="mm")
            k += 1
        y -= w
    d.pieslice((116, y-140, 396, y+140), 180, 360, outline=CREAM, width=9)
    ink_text(d, (256, y-50), "PREMIA", 80, HONEY, 220)
    ink_text(d, (256, 1452), "szkolenie wstępne", 66, CREAM, 420)
    return im


def footprints():
    """Ślady zwiedzających prowadzące do pralki i z powrotem w jednej skarpecie."""
    im, d = sheet(1024, 256)
    for i in range(8):
        x, y = 60+i*124, 84 if i % 2 else 170
        c = PLUM if i % 2 else "#a8641e"
        d.ellipse((x-6, y-26, x+58, y+26), fill=c)
        d.ellipse((x-44, y-18, x-8, y+18), fill=c)
        if i % 2:
            for q in range(4):
                d.ellipse((x+54+(q % 2)*4, y-24+q*14, x+68+(q % 2)*4, y-12+q*14), fill=c)
    return worn(im, 43)


def leaves():
    """Rozsypane liście, płatki i puch mlecza."""
    import numpy as np
    rng = np.random.default_rng(9)
    im, d = sheet(1024, 1024)
    for _ in range(95):
        r = 440*rng.random()**.6
        a = rng.random()*2*pi
        x, y = 512+r*cos(a), 512+r*sin(a)
        t = rng.random()*2*pi
        s = 14+rng.random()*20
        col = ("#7f9a4c", "#b9923f", "#5f8a58", "#c9b04c", "#6f7f45")[int(rng.integers(5))]
        ax, ay = cos(t), sin(t)
        pts = []
        for k in range(13):
            u = k/12*2-1
            pts.append((u, (1-u*u)*.42))
        for k in range(11, 0, -1):
            u = k/12*2-1
            pts.append((u, -(1-u*u)*.42))
        poly = [(x+s*(u*ax-v*ay), y+s*(u*ay+v*ax)) for u, v in pts]
        d.polygon(poly, fill=col, outline=COAL)
        d.line((x-s*ax, y-s*ay, x+s*ax, y+s*ay), fill=COAL, width=2)
    for _ in range(26):
        x, y = 512+rng.normal(0, 190), 512+rng.normal(0, 190)
        a = rng.random()*2*pi
        d.line((x, y, x+22*cos(a), y+22*sin(a)), fill=CREAM, width=3)
        for k in range(7):
            b = a+(k-3)*.32
            d.line((x+22*cos(a), y+22*sin(a), x+22*cos(a)+16*cos(b), y+22*sin(a)+16*sin(b)), fill=CREAM, width=2)
    return im


def bed_plan():
    """Grządka wrysowana w posadzkę: ziemia, krawężnik z cegły, drobne siewki."""
    import numpy as np
    rng = np.random.default_rng(12)
    im, d = sheet(1024, 512)
    d.rounded_rectangle((8, 8, 1016, 504), 80, fill="#8a7a66", outline=COAL, width=10)
    for i in range(30):
        x = 20+i*34
        for y in (14, 452):
            d.line((x, y, x, y+46), fill=COAL, width=5)
    d.rounded_rectangle((60, 60, 964, 452), 48, fill="#4a3a2e", outline=COAL, width=9)
    for _ in range(420):
        x, y = rng.uniform(80, 944), rng.uniform(80, 432)
        q = rng.uniform(2, 7)
        d.ellipse((x-q, y-q, x+q, y+q), fill=("#5d4a3a", "#3a2d25", "#6b5745")[int(rng.integers(3))])
    for i in range(9):
        for k in range(3):
            x, y = 130+i*96+rng.normal(0, 8), 140+k*116+rng.normal(0, 8)
            for a in (-2.5, -1.57, -.64, .6, 2.5):
                e = (x+30*cos(a), y+30*sin(a))
                d.line((x, y, *e), fill="#3f6a3a", width=8)
                d.ellipse((e[0]-13, e[1]-9, e[0]+13, e[1]+9), fill="#7fae55", outline=COAL, width=3)
    return im


def grid(n=1024):
    import numpy as np
    return np.mgrid[0:n, 0:n]


def ceil_slats():
    """Życie codzienne: ciepłe drewniane lamele, jak w dawnym salonie."""
    import numpy as np
    n = 1024
    y, x = grid(n)
    k = x//128
    u = x % 128
    tone = np.random.default_rng(3).random(8)[k]*.22+.86
    grainy = noise(n, 4, 7, 5)
    grain = .5+.5*np.sin((x*.13+grainy*30))
    shade = tone*(.9+.12*grain)
    ink = ((u < 9) | (u > 119))*.9
    joint = ((y+k*300) % 1024 < 6)*.7
    return surface("#a87f52", shade, np.maximum(ink, joint))


def ceil_waves():
    """Dzielnice Dolne: spód wody widziany z dna."""
    import numpy as np
    n = 1024
    y, x = grid(n)
    t = 2*pi/n
    a = np.sin(3*t*x+1.8*np.sin(2*t*y))+np.sin(4*t*y+1.5*np.sin(3*t*x+1))+.6*np.sin(5*t*(x+y))
    line = np.exp(-(np.abs(a)/.13)**2)
    shade = .82+.12*noise(n, 5, 4, 4)
    col = np.ones((n, n, 3))*np.array(rgb("#33557a"), float)
    col = col*(1-line[..., None]*.55)+np.array(rgb("#a9c4dc"), float)*line[..., None]*.55
    return surface(col, shade)


def ceil_coffer():
    """Kasa: kasetony z rozetą, kość słoniowa i mosiądz."""
    import numpy as np
    n, q = 1024, 512
    y, x = grid(n)
    u, v = x % q, y % q
    e = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    shade = np.where(e < 60, 1.05, np.where(e < 92, .78, .92))*(.95+.08*noise(n, 6, 8, 3))
    r = np.hypot(u-q/2, v-q/2)
    ang = np.arctan2(v-q/2, u-q/2)
    col = np.ones((n, n, 3))*np.array(rgb("#b9b19c"), float)
    brass = (np.abs(e-76) < 5) | ((r < 74+14*np.cos(ang*8)) & (r > 24))
    col[brass] = rgb("#b98f45")
    ink = ((e > 57) & (e < 62)) | ((e > 90) & (e < 95)) | (np.abs(r-(76+14*np.cos(ang*8))) < 3) | (np.abs(r-24) < 3)
    return surface(col, shade, ink*.75)


def ceil_grid():
    """Pracownia: jasny ruszt z płytami, dwie płyty wyjęte przez retuszerów."""
    import numpy as np
    n, q = 1024, 256
    y, x = grid(n)
    u, v = x % q, y % q
    tile = x//q+4*(y//q)
    e = np.minimum(np.minimum(u, q-1-u), np.minimum(v, q-1-v))
    tone = np.random.default_rng(6).random(16)[tile]*.12+.86
    dots = (hypot_grid(u % 32-16, v % 32-16) < 3.4) & (e > 22)
    shade = tone*np.where(e < 14, 1.14, 1)*(1-.3*dots)
    col = np.ones((n, n, 3))*np.array(rgb("#8e94a6"), float)
    col[np.isin(tile, (6, 13)) & (e >= 14)] = rgb("#2b3146")
    return surface(col, shade, ((e > 12) & (e < 17))*.8)


def hypot_grid(a, b):
    import numpy as np
    return np.hypot(a, b)


def marble():
    """Marmur Prezesa: przygaszona kość z szarymi i ugrowymi żyłami, nie prześwietla się pod reflektorem."""
    import numpy as np
    n = 1024
    y, x = grid(n)
    t = 2*pi/n
    warp = noise(n, 3, 2, 5)*2*pi
    vein = np.abs(np.sin((2*t*x+3*t*y)+warp*1.6))
    fine = np.abs(np.sin((5*t*x-2*t*y)+noise(n, 5, 9, 5)*2*pi*1.4))
    col = np.ones((n, n, 3))*np.array(rgb("#cfc8b8"), float)
    k = np.exp(-(vein/.07)**2)[..., None]
    q = np.exp(-(fine/.045)**2)[..., None]*.6
    col = col*(1-k*.6)+np.array(rgb("#6d7080"), float)*k*.6
    col = col*(1-q*.45)+np.array(rgb("#a5824e"), float)*q*.45
    return surface(col, .9+.14*noise(n, 4, 5, 4))


JOBS = {
    "decals/light_pool": (light_pool, "Plama światła lampy na podłodze", "run31"),
    "decals/run31_mata": (mat, "Mata uziemiająca serwisu", "run31"),
    "decals/run31_czesci": (parts, "Rozebrany serwer na płachcie", "run31"),
    "decals/run31_obrys": (missing, "Obrys po wyjętej szafie 212", "run31"),
    "decals/run31_wolty": (volt, "Kreskowane pole pod bateriami", "run31"),
    "decals/run31_wolty_napis": (volt_text, "Ostrzeżenie na podłodze zasilania", "run31"),
    "decals/run31_trasa": (route, "Pas z grotami do zejść", "run31"),
    "decals/run32_laty": (patches, "Łatany asfalt rampy", "run32"),
    "decals/run32_doki": (docks, "Pola załadunku 1–3, wybiera textureBand", "run32"),
    "decals/run32_piesi": (walkway, "Przejście dla pieszych przez drogę wózków", "run32"),
    "signs/run32_sign_r": (sign_r, "Neon: Seria R", "run32"),
    "decals/run33_dywan": (rug, "Okrągły dywan salonowy", "run33"),
    "decals/run33_klasy": (hopscotch, "Klasy z kredy na macie", "run33"),
    "decals/run33_slady": (footprints, "Ślady but i bosa stopa", "run33"),
    "decals/run33_liscie": (leaves, "Rozsypane liście i puch", "run33"),
    "decals/run33_grzadka": (bed_plan, "Grządka w posadzce ogrodu", "run33"),
    "surfaces/run33_ceil_lamele": (ceil_slats, "Sufit: drewniane lamele", "run33"),
    "surfaces/run33_ceil_fale": (ceil_waves, "Sufit: spód wody", "run33"),
    "surfaces/run33_ceil_kasetony": (ceil_coffer, "Sufit: kasetony z rozetą", "run33"),
    "surfaces/run33_ceil_ruszt": (ceil_grid, "Sufit: ruszt pracowni", "run33"),
    "surfaces/run33_marmur": (marble, "Marmur rzeźb Prezesa", "run33"),
}


def save(key, image, text, group):
    from PIL import Image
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
             "subject": text, "prompt": "Proceduralne: tools/textures/mapTouches.py", "set": group})
    print(key, image.size, file.stat().st_size)


if __name__ == "__main__":
    wanted = set(sys.argv[1:])
    for key, (draw, text, group) in JOBS.items():
        if not wanted or key.split("/")[1] in wanted:
            save(key, draw(), text, group)
