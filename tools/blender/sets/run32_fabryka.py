"""run32, fabryka chipów Kurogane Arms, część pierwsza: ściany, taśmy, kolej pojemników, ramiona robotów i maszyny linii.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run32_fabryka.py -- [--only run32_litho] [--no-preview]
Pola ekranów i naklejek pochodzą z tools/textures/run32.py.
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run31_wieszcz import *  # noqa: F403
from run31_wieszcz import MODELS, atlas_uv, ba, ball, chunk, funnel, halo, named, plane, quad, ringpts, smooth  # noqa: E402
import run32 as tex  # noqa: E402  (tools/textures, ścieżkę dodaje run31_wieszcz)

MODELS.clear()  # modele run31 mają własny skrypt

CREAM, HONEY, NAVY, MINT = ["mat_run32_"+n for n in ("cream", "honey", "navy", "mint")]
LILAC, COBALT, COAL, SILVER = ["mat_run32_"+n for n in ("lilac", "cobalt", "coal", "silver")]
PANEL, GRIMY, GLAZE, MESH, FACADE, FILTER = ["mat_run32_"+n for n in ("panel", "grimy", "glaze", "mesh", "facade", "filter")]
SCREEN, LABEL = "mat_screen_run32", "mat_label_run32"
for _m, _c in ((SCREEN, (1, 1, 1, 1)), (LABEL, (.9, .85, .7, 1))):
    ba.PALETTE[_m] = (_c, .45)


# ───────────── pomocnicze ─────────────

def screen(r, cell, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(tex.CELLS[cell], tex.S), SCREEN)


def label(r, cell, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(tex.LABELS[cell], tex.LS), LABEL, "naklejka")


def flat(r, cell, x, y, z, w, d, yaw=0):
    return label(r, cell, x, y, z, w, d, yaw, pi/2)


def disc_top(r, cell, x, y, z, rad, n=20):
    """Płytka krzemowa leżąca na płasko: koło z teksturą atlasu bez pustych rogów."""
    cx, cy, cw, ch = tex.LABELS[cell]
    pts, uvs = [], []
    for i in range(n):
        a = tau*i/n
        pts.append((x+rad*cos(a), y, z+rad*sin(a)))
        uvs.append(((cx+cw*(.5+.48*cos(a)))/tex.LS, 1-(cy+ch*(.5+.48*sin(a)))/tex.LS))
    return quad(r, pts[::-1], uvs[::-1], LABEL, "plytka")


def monitor(r, cell, x, y, z, w, h, yaw=0, rim=COAL, d=.05):
    ca, sa = cos(yaw), sin(yaw)
    chunk(r, "obudowa", (x+sa*d/2, y, z+ca*d/2), (w+.08, h+.08, d), (0, yaw*180/pi, 0), rim)
    screen(r, cell, x+sa*(d+.004), y, z+ca*(d+.004), w, h, yaw)


def pipe(r, pts, rad, mat, sides=8, flanges=()):
    wire(r, pts, rad, mat, sides)
    for a, b in flanges:
        rod(r, "kolnierz", a, b, rad*1.45, SILVER, sides)


def wheel(r, x, y, z, rad, mat=HONEY, axis="z"):
    """Kółko zaworu w płaszczyźnie prostopadłej do `axis`."""
    wire(r, ringpts(x, y, z, rad, axis, 12), .016, mat, 5)
    for a in (0, pi/2):
        u, v = rad*cos(a), rad*sin(a)
        d = {"z": (u, v, 0), "x": (0, u, v), "y": (u, 0, v)}[axis]
        rod(r, "szprycha", (x-d[0], y-d[1], z-d[2]), (x+d[0], y+d[1], z+d[2]), .011, mat, 5)


def dial(r, x, y, z, rad=.09, mat=CREAM):
    rod(r, "tarcza", (x, y, z), (x, y, z+.04), rad, COAL, 12)
    rod(r, "skala", (x, y, z+.04), (x, y, z+.046), rad*.82, mat, 12)
    beam(r, "wskazowka", (x, y, z+.05), (x+rad*.5, y+rad*.4, z+.05), .012, .006, COAL, up=(0, 0, 1))


def hazard(r, x0, x1, y, z, h=.08, yaw=0):
    """Pas ostrzegawczy z naklejki, licem +Z."""
    label(r, "hazard", (x0+x1)/2, y, z, x1-x0, h, yaw)


def feet(r, w, d, h=.08, mat=COAL):
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "stopa", (kx*w/2, 0, kz*d/2), (kx*w/2, h, kz*d/2), .05, mat, 8)


def skin(r, axis, at, w, y0, y1, c=0, rim=SILVER, fill=None, tag=None, cols=1):
    """Obróbka gołej ścianki (tył albo bok maszyny): ramka, pola, żaluzja, zawiasy i numer.
    `axis` z = ścianka prostopadła do Z, `at` ze znakiem kierunku na zewnątrz."""
    s = 1 if at > 0 else -1
    yaw = {("z", 1): 0, ("z", -1): pi, ("x", 1): pi/2, ("x", -1): -pi/2}[axis, s]

    def put(u, y, du, dy, d, m):
        q = at+s*d/2
        if axis == "z":
            box(r, "ramka", c+u, y, q, du, dy, d, m)
        else:
            box(r, "ramka", q, y, c+u, d, dy, du, m)
    h, cy, part = y1-y0, (y0+y1)/2, w/cols
    for y in (y0, y1):
        put(0, y, w, .05, .03, rim)
    for i in range(cols+1):
        put(-w/2+i*part, cy, .05, h, .03, rim)
    for i in range(cols):
        u = -w/2+(i+.5)*part
        if fill:
            put(u, cy, part-.16, h-.16, .012, fill)
        n = 6 if h > 1.2 else 4
        low = i % 2 == 0
        for j in range(n):
            put(u, (y0+.16 if low else y1-.16-(n-1)*.07)+j*.07, part*.6, .03, .026, COAL)
        if h > 1 and part > .5:
            y = y1-.42 if low else y0+.4
            put(u, y, part*.62, .3, .022, rim)
            put(u+part*.2, y, .05, .12, .05, HONEY)
        if i == 0 and tag and h > 1:
            q = at+s*.02
            label(r, tag, *((c+u, cy, q) if axis == "z" else (q, cy, c+u)), min(.5, part*.7), min(.25, part*.35) if tag not in STEP else min(.3, part*.6), yaw)


STEP = {"s%d" % i for i in range(1, 11)}


# ───────────── ściany ─────────────

def cleanmod(kind):
    def build(r):
        # Moduł 3 × 3,6 m, tył z = 0: zaokrąglone kremowe panele, miodowa listwa odbojowa, świetlna fuga u góry.
        rng = random.Random(kind)
        box(r, "cokol", 0, .1, .05, 3, .2, .1, NAVY, .015)
        box(r, "odboj", 0, 1.08, .06, 3, .14, .12, HONEY, .03)
        box(r, "gzyms", 0, 3.48, .07, 3, .24, .14, CREAM, .03)
        box(r, "swiatlo", 0, 3.33, .08, 2.8, .04, .06, WHITE)
        for x in (-1.46, 1.46):
            box(r, "slup", x, 1.75, .04, .08, 3.2, .08, SILVER, .01)
        if kind == "hatch":
            for x in (-.72, .72):
                box(r, "panel", x, 2.2, .04, 1.3, 1.94, .06, CREAM, .05)
                box(r, "dolny", x, .62, .04, 1.3, .66, .06, MINT, .04)
            box(r, "klapa", .72, 2.24, .08, .86, 1.2, .04, SILVER, .05)
            for y in (1.8, 2.7):
                box(r, "zawias", .3, y, .1, .05, .16, .04, COAL)
            rod(r, "rygiel", (1.05, 2.24, .1), (1.05, 2.24, .15), .06, HONEY, 10)
            for q, m in ((.24, SILVER), (.19, LILAC), (.1, COAL)):
                rod(r, "gniazdo", (-.72, 2.55, .07), (-.72, 2.55, .115-q*.12), q, m, 16)
            for q in range(3):
                rod(r, "sruba", (-.72+.215*cos(q*tau/3), 2.55+.215*sin(q*tau/3), .09), (-.72+.215*cos(q*tau/3), 2.55+.215*sin(q*tau/3), .1), .02, COAL, 6)
            for i in range(5):
                box(r, "szczelina", -.72, 1.6+i*.06, .072, .8, .025, .02, COAL)
        elif kind == "plain":
            # Spokojny moduł pod plakaty: szeroka tafla, śruby, szczeliny przy brzegach.
            box(r, "tafla", 0, 2.2, .035, 2.7, 1.94, .05, CREAM, .05)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, MINT, .04)
            for x in (-1.24, 1.24):
                for y in (1.34, 3.06):
                    rod(r, "sruba", (x, y, .055), (x, y, .075), .035, COAL, 8)
                for i in range(4):
                    box(r, "szczelina", x, 2.02+i*.08, .062, .12, .028, .02, COAL)
            for i in range(3):
                box(r, "zebro", -.8+i*.8, .62, .075, .5, .06, .02, SILVER)
        elif kind == "cabinet":
            # Przeszklona szafa: rękawice, butelki i pudełka na wafle.
            box(r, "plecy", 0, 2.2, .03, 2.7, 1.94, .05, NAVY, .02)
            box(r, "dolny", 0, .62, .05, 2.7, .66, .08, LILAC, .04)
            for x in (-1.32, 0, 1.32):
                box(r, "bok", x, 2.2, .14, .06, 1.94, .24, SILVER, .01)
            for y in (1.24, 1.86, 2.48, 3.15):
                box(r, "polka", 0, y, .14, 2.64, .05, .24, SILVER, .006)
            for y, k in ((1.265, 0), (1.885, 1), (2.505, 2)):
                x = -1.22
                while x < 1.1:
                    w = rng.choice((.16, .22, .3))
                    if -.2 < x+w/2 < .1 and abs(x+w/2) < w/2+.05:
                        x = .06
                    h = .22+rng.random()*.2
                    c = rng.choice((CREAM, HONEY, MINT, LILAC, COBALT))
                    if k == 1 or rng.random() < .3:
                        rod(r, "butla", (x+w/2, y, .14), (x+w/2, y+h, .14), w*.4, c, 9)
                        rod(r, "korek", (x+w/2, y+h, .14), (x+w/2, y+h+.05, .14), w*.18, COAL, 7)
                    else:
                        box(r, "pudelko", x+w/2, y+h/2, .14, w, h, .16, c, .012)
                    x += w+.05
            for x in (-.12, .12):
                box(r, "uchwyt", x, 2.0, .27, .03, .4, .03, HONEY, .008)
        elif kind == "glove":
            # Komora rękawicowa wpuszczona w ścianę.
            box(r, "rama", 0, 2.2, .1, 2.5, 1.7, .18, CREAM, .06)
            box(r, "szyba", 0, 2.35, .195, 2.2, 1.0, .015, GLASS)
            box(r, "wnetrze", 0, 2.35, .1, 2.2, 1.0, .17, NAVY)
            for x in (-.7, .1):
                rod(r, "pierscien", (x, 1.62, .16), (x, 1.62, .24), .17, HONEY, 16)
                rod(r, "otwor", (x, 1.62, .24), (x, 1.62, .245), .13, COAL, 16)
                form(r, "rekawica", x, .3, [(1.28, .045, .04, 0), (1.42, .07, .05, 0), (1.6, .1, .08, -.02)], LILAC, 8)
            for i in range(3):
                rod(r, "kolba", (-.8+i*.5, 1.88, .12), (-.8+i*.5, 2.2, .12), .07, (GREEN, AMBER, VIOLET)[i], 10)
            box(r, "swiatlo2", 0, 2.88, .15, 2, .03, .05, WHITE)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, MINT, .04)
        elif kind == "gauge":
            box(r, "panel", 0, 2.2, .04, 2.74, 1.94, .06, CREAM, .05)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, MINT, .04)
            for i in range(4):
                x = -1.05+i*.42
                rod(r, "rurka", (x, 1.25, .12), (x, 3.3, .12), .035, (HONEY, SILVER, COBALT, LILAC)[i], 8)
                dial(r, x, 2.55-.18*(i % 2), .15, .13)
                box(r, "zlacze", x, 1.7, .12, .1, .14, .1, SILVER, .01)
            monitor(r, "m%d" % rng.randint(0, 7), .95, 2.5, .07, .66, .41)
            box(r, "klawisze", .95, 2.0, .09, .6, .24, .05, COAL, .01)
            label(r, "keys", .95, 2.0, .118, .5, .2)
        elif kind == "rinse":
            # Stanowisko płukania: umywalka z czujnikiem, prysznic do oczu, węże na bębnach.
            box(r, "panel", 0, 2.2, .04, 2.74, 1.94, .06, MINT, .05)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, CREAM, .04)
            box(r, "niecka", -.62, 1.36, .18, 1.2, .2, .26, SILVER, .05)
            box(r, "odplyw", -.62, 1.462, .18, 1.0, .006, .17, NAVY)
            for x in (-.95, -.3):
                wire(r, [(x, 1.75, .07), (x, 1.88, .1), (x, 1.9, .2), (x, 1.78, .24)], .025, SILVER, 7)
            rod(r, "syfon", (-.62, 1.28, .16), (-.62, .2, .16), .04, SILVER, 8)
            for x in (-.16, .16):
                rod(r, "oczomyjka", (.85+x, 1.62, .2), (.85+x, 1.7, .2), .07, HONEY, 10)
            rod(r, "trzon", (.69, 1.62, .2), (1.01, 1.62, .2), .022, SILVER, 6)
            rod(r, "trzon", (.85, 1.62, .2), (.85, 1.62, .06), .03, SILVER, 6)
            for x, c in ((-.8, COBALT), (.1, LILAC)):
                rod(r, "beben", (x, 2.62, .07), (x, 2.62, .2), .27, c, 18)
                rod(r, "piasta", (x, 2.62, .2), (x, 2.62, .23), .09, SILVER, 10)
                wire(r, ringpts(x, 2.62, .215, .19, "z", 16), .022, HONEY, 6)
                wire(r, [(x+.19, 2.6, .215), (x+.24, 2.3, .2), (x+.2, 2.12, .2)], .022, HONEY, 6)
            label(r, "acid", .95, 2.6, .075, .6, .3)
        elif kind == "lockers":
            # Wieszak kombinezonów: trzy skafandry z kapturami, kosz na ochraniacze.
            box(r, "plecy", 0, 2.2, .035, 2.74, 1.94, .05, CREAM, .05)
            box(r, "dolny", 0, .62, .1, 2.7, .66, .18, COBALT, .04)
            for i in range(4):
                box(r, "schowek", -1.0+i*.667, .62, .195, .58, .5, .02, (CREAM, HONEY, CREAM, LILAC)[i], .02)
                rod(r, "galka", (-.82+i*.667, .66, .2), (-.82+i*.667, .66, .235), .03, COAL, 8)
            rod(r, "drazek", (-1.3, 3.02, .17), (1.3, 3.02, .17), .024, SILVER, 7)
            for i, c in enumerate((CREAM, MINT, CREAM, LILAC)):
                x = -1.0+i*.62
                wire(r, [(x, 3.02, .17), (x, 2.93, .17), (x-.17, 2.82, .17), (x+.17, 2.82, .17), (x, 2.93, .17)], .011, COAL, 5)
                form(r, "skafander", x, .16, [(1.3, .16, .06, 0), (1.5, .17, .07, 0), (2.1, .17, .075, 0), (2.55, .21, .08, 0), (2.8, .2, .07, 0), (2.88, .07, .05, 0)], c, 12)
                for k in SIDES:
                    form(r, "rekaw", x+k*.225, .16, [(1.95, .045, .04, 0), (2.4, .055, .05, 0), (2.76, .06, .05, 0)], c, 8)
                rod(r, "zamek", (x, 1.5, .236), (x, 2.7, .236), .008, COAL, 4)
                rod(r, "szybka", (x, 2.62, .23), (x, 2.62, .248), .05, HONEY, 10)
            box(r, "swiatlo2", 0, 3.12, .1, 2.4, .03, .04, WHITE)
        elif kind == "wafers":
            # Ściana chwały: płytki krzemowe w ramach, każda z inną wadą.
            box(r, "tafla", 0, 2.2, .035, 2.74, 1.94, .05, NAVY, .04)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, CREAM, .04)
            for x in (-1.15, 0, 1.15):
                box(r, "zebro", x, .62, .08, .06, .6, .04, HONEY)
            tones = (LILAC, HONEY, MINT, COBALT, SILVER, HONEY, LILAC, MINT)
            for i in range(8):
                x, y = -1.02+(i % 4)*.68, 2.64-(i//4)*.86
                rod(r, "ramka", (x, y, .06), (x, y, .085), .3, SILVER, 24)
                rod(r, "plytka", (x, y, .085), (x, y, .1), .27, tones[i], 24)
                for k in range(-2, 3):
                    w = 2*(.25**2-(k*.09)**2)**.5
                    box(r, "siatka", x+k*.09, y, .102, .008, w, .004, COAL)
                    box(r, "siatka", x, y+k*.09, .102, w, .008, .004, COAL)
                box(r, "podpis", x, y-.37, .07, .34, .07, .015, CREAM)
            box(r, "swiatlo2", 0, 3.09, .12, 2.5, .03, .05, WHITE)
        elif kind == "ducts":
            # Laminarny nawiew: pionowe kanały z klapami i filtr przy podłodze.
            box(r, "plecy", 0, 2.2, .03, 2.74, 1.94, .05, CREAM, .03)
            for i, x in enumerate((-.92, 0, .92)):
                box(r, "kanal", x, 2.32, .15, .62, 2.0, .22, SILVER, .03)
                for y in (1.42, 2.1, 2.8):
                    box(r, "kolnierz", x, y, .15, .68, .06, .26, COBALT, .01)
                box(r, "okno", x, 2.45, .262, .3, .42, .01, NAVY, .01)
                for k in range(3):
                    box(r, "klapka", x, 2.32+k*.13, .272, .28, .035, .02, (MINT, HONEY, LILAC)[i])
                rod(r, "silownik", (x+.2, 1.76, .26), (x+.2, 1.95, .26), .035, HONEY, 8)
            box(r, "filtr", 0, .64, .09, 2.7, .72, .16, NAVY, .03)
            for i in range(20):
                box(r, "faldka", -1.24+i*.1305, .64, .175, .05, .58, .02, CREAM)
        elif kind == "pass":
            # Śluza podawcza: dwoje drzwiczek, lampki stanu, wózek na szynie.
            box(r, "panel", 0, 2.2, .04, 2.74, 1.94, .06, CREAM, .05)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, LILAC, .04)
            box(r, "rama", -.3, 2.1, .13, 1.7, 1.2, .2, SILVER, .05)
            for x, c in ((-.7, GREEN), (.1, AMBER)):
                box(r, "wneka", x, 2.1, .225, .68, .96, .02, NAVY, .02)
                box(r, "drzwi", x, 2.1, .24, .6, .86, .02, GLASS)
                box(r, "pudlo", x, 1.82, .236, .4, .24, .02, HONEY)
                rod(r, "uchwyt", (x+.24, 1.95, .27), (x+.24, 2.25, .27), .018, COAL, 6)
                rod(r, "lampka", (x, 2.82, .07), (x, 2.82, .13), .055, c, 10)
            rod(r, "szyna", (-1.3, 1.36, .16), (1.3, 1.36, .16), .03, HONEY, 7)
            monitor(r, "m%d" % rng.randint(0, 7), 1.02, 2.62, .07, .5, .31)
            for i in range(4):
                box(r, "przycisk", .86+(i % 2)*.3, 2.1-(i//2)*.28, .08, .2, .18, .04, (MINT, HONEY, LILAC, COBALT)[i], .02)
        else:
            # Interkom, tablica i poręcz.
            box(r, "panel", 0, 2.2, .04, 2.74, 1.94, .06, CREAM, .05)
            box(r, "dolny", 0, .62, .04, 2.7, .66, .06, MINT, .04)
            monitor(r, ("days", "litho")[kind == "litho"], -.2, 2.5, .07, 1.9, .475)
            for i in range(6):
                rod(r, "glosnik", (1.05+(i % 2)*.12, 2.3+(i//2)*.12, .07), (1.05+(i % 2)*.12, 2.3+(i//2)*.12, .075), .035, COAL, 8)
            for k, c in enumerate((GREEN, AMBER, VIOLET)):
                rod(r, "lampka", (-1.1+k*.13, 2.0, .07), (-1.1+k*.13, 2.0, .1), .035, c, 8)
            wire(r, [(-1.3, 1.5, .07), (-1.3, 1.5, .17), (1.3, 1.5, .17), (1.3, 1.5, .07)], .028, SILVER, 7)
    return build


for _k in ("hatch", "glove", "gauge", "screen", "plain", "cabinet", "rinse", "lockers", "wafers", "ducts", "pass"):
    named("run32_wall_"+_k, 5000, (.4, .1, 1), cleanmod(_k))


def dirtymod(kind):
    def build(r):
        # Zaplecze: goły beton z rurami, szafką, wentylatorem albo półką; każdy moduł ma inną sylwetkę.
        box(r, "cokol", 0, .12, .05, 3, .24, .1, COAL)
        box(r, "ceownik", 0, 3.42, .1, 3, .16, .2, COBALT, .01)
        if kind == "pipes":
            for y, rad, m in ((3.05, .11, HONEY), (2.75, .08, MINT), (2.5, .06, SILVER)):
                rod(r, "rura", (-1.5, y, .2), (1.5, y, .2), rad, m, 10)
            for x in (-1.0, 1.0):
                box(r, "wspornik", x, 2.78, .06, .1, .8, .12, COAL)
            pipe(r, [(-.3, 2.75, .2), (-.3, 1.5, .2), (.35, 1.1, .2), (.35, 0, .2)], .07, MINT, 9)
            rod(r, "zawor", (-.3, 1.72, .2), (-.3, 1.94, .2), .1, SILVER, 9)
            wheel(r, -.3, 1.83, .38, .15)
            rod(r, "trzpien", (-.3, 1.83, .2), (-.3, 1.83, .38), .02, SILVER, 6)
            form(r, "zaciek", .35, .32, [(.004, .3, .22, 0), (.012, .24, .16, 0)], MINT, 10)
            label(r, "acid", -1.0, 1.7, .012, .6, .3)
        elif kind == "plain":
            # Goły beton pod plakat: przewód przy suficie i zacieki przy podłodze.
            for y, m in ((3.2, MINT), (3.1, HONEY)):
                rod(r, "przewod", (-1.5, y, .06), (1.5, y, .06), .035, m, 7)
            for x in (-1.2, 0, 1.2):
                box(r, "obejma", x, 3.15, .05, .06, .24, .1, COAL)
            for x, w in ((-.9, .3), (.3, .22), (1.0, .36)):
                form(r, "zaciek", x, .16, [(.004, w, .1, 0), (.012, w*.8, .07, 0)], MINT, 9)
        elif kind == "fusebox":
            box(r, "szafka", -.55, 1.75, .14, .95, 1.4, .26, CREAM, .02)
            for i in range(4):
                for j in range(3):
                    box(r, "bezpiecznik", -.83+j*.28, 1.28+i*.28, .28, .16, .18, .05, (HONEY, COAL, COBALT)[(i+j) % 3], .008)
            for i in range(4):
                wire(r, [(-.85+i*.2, 2.45, .12), (-.85+i*.2, 2.9, .12), (.2+i*.12, 3.1, .12), (.2+i*.12, 3.34, .12)], .026, (HONEY, MINT, LILAC, COBALT)[i], 6)
            box(r, "druga", .85, 1.5, .1, .6, .8, .18, HONEY, .02)
            label(r, "robot", .85, 1.6, .192, .5, .25)
            rod(r, "dzwignia", (1.05, 1.2, .2), (1.05, 1.42, .3), .025, COAL, 6)
        elif kind == "vent":
            box(r, "rama", 0, 2.0, .1, 1.9, 1.9, .2, SILVER, .03)
            rod(r, "gardziel", (0, 2, .2), (0, 2, .215), .8, COAL, 24)
            for i in range(7):
                a = tau*i/7
                chunk(r, "lopata", (.4*cos(a), 2+.4*sin(a), .24), (.62, .24, .02), (24, 0, a*180/pi), HONEY)
            rod(r, "piasta", (0, 2, .21), (0, 2, .3), .13, COAL, 12)
            for i in range(5):
                rod(r, "pret", (-.84, 1.36+i*.32, .32), (.84, 1.36+i*.32, .32), .014, SILVER, 5)
            for k in SIDES:
                rod(r, "slupek", (k*.8, 1.12, .32), (k*.8, 2.88, .32), .018, SILVER, 5)
            for i, c in enumerate((MINT, HONEY)):
                form(r, "tasiemka", -.4+i*.8, .4, [(1.5, .03, .006, .1), (1.78, .03, .006, .02), (1.96, .03, .006, 0)], c, 6)
        elif kind == "hoses":
            # Zwoje węży na hakach, kaseta z gaśnicą i zjazd rury.
            for x, c in ((-1.0, HONEY), (-.15, COBALT)):
                box(r, "hak", x, 2.42, .1, .12, .12, .2, COAL)
                for k in range(3):
                    wire(r, [(x+(.34-.03*k)*cos(tau*q/18), 2.06+(.42-.03*k)*sin(tau*q/18), .1+.055*k) for q in range(19)], .034, c, 7)
                wire(r, [(x+.2, 1.72, .2), (x+.26, 1.3, .22), (x+.1, 1.0, .2)], .034, c, 7)
                rod(r, "koncowka", (x+.1, 1.0, .2), (x+.04, .84, .2), .05, SILVER, 8)
            box(r, "kaseta", .95, 1.6, .14, .78, 1.2, .26, CREAM, .02)
            box(r, "szyba", .95, 1.6, .275, .62, 1.0, .01, NAVY)
            rod(r, "gasnica", (.95, 1.2, .25), (.95, 1.8, .25), .12, HONEY, 12)
            rod(r, "glowica", (.95, 1.8, .25), (.95, 1.92, .25), .05, COAL, 8)
            wire(r, [(.95, 1.9, .25), (1.13, 1.8, .27), (1.13, 1.4, .27)], .018, COAL, 5)
            rod(r, "rura", (-1.5, 3.08, .16), (1.5, 3.08, .16), .09, SILVER, 10)
            label(r, "acid", .95, 2.5, .012, .6, .3)
        elif kind == "boards":
            # Naprawy: blachy różnej wielkości, taśma, kratka rewizyjna i skrobana kartka.
            for x, y, w, h, c, q in ((-.92, 1.5, .9, 1.4, SILVER, .02), (-.1, 2.2, .94, 1.2, MINT, .035), (.95, 1.35, .86, 1.1, HONEY, .028), (.1, .95, .8, .7, COBALT, .03)):
                box(r, "blacha", x, y, q+.01, w, h, .03, c, .008)
                for i in SIDES:
                    for j in SIDES:
                        rod(r, "nit", (x+i*(w/2-.06), y+j*(h/2-.06), q+.02), (x+i*(w/2-.06), y+j*(h/2-.06), q+.04), .022, COAL, 7)
            box(r, "krata", .98, 2.5, .05, .7, .6, .08, COAL, .01)
            for i in range(6):
                box(r, "listwa", .98, 2.28+i*.09, .1, .6, .03, .02, SILVER)
            wire(r, [(-1.4, 3.1, .1), (-.6, 2.95, .1), (.2, 3.08, .1), (.98, 2.8, .1)], .03, HONEY, 6)
            label(r, "note_b", -.1, 2.3, .055, .42, .42)
        else:
            for y in (.7, 1.35, 2.0):
                box(r, "polka", 0, y, .24, 2.6, .05, .44, SILVER, .006)
            for x in (-1.26, 0, 1.26):
                box(r, "stojak", x, 1.1, .24, .05, 2.1, .42, COAL)
            rng = random.Random(8)
            for y in (.725, 1.375, 2.025):
                x = -1.1
                while x < 1.05:
                    w = .14+rng.random()*.22
                    h = .2+rng.random()*.26
                    if rng.random() < .55:
                        rod(r, "kanister", (x+w/2, y, .24), (x+w/2, y+h, .24), w*.46, rng.choice((HONEY, MINT, LILAC, COBALT)), 9)
                    else:
                        box(r, "pudlo", x+w/2, y+h/2, .24, w, h, .3, rng.choice((CREAM, HONEY, NAVY)), .01)
                    x += w+.05
            label(r, "chem", 0, 2.75, .02, 1.0, .5)
    return build


for _k in ("pipes", "fusebox", "vent", "shelf", "plain", "hoses", "boards"):
    named("run32_wall_dirty_"+_k, 5000, (.4, .1, 1), dirtymod(_k))


def messmod(kind):
    def build(r):
        # Stołówka i pralnia: drewniana listwa, półka, tablica.
        box(r, "cokol", 0, .08, .04, 3, .16, .08, NAVY)
        box(r, "listwa", 0, 1.42, .04, 3, .08, .08, WALNUT, .008)
        box(r, "gzyms", 0, 3.5, .06, 3, .2, .12, MINT, .02)
        for x in (-1.45, 1.45):
            box(r, "pilaster", x, 1.8, .05, .1, 3.2, .1, MINT, .012)
        if kind == "shelf":
            box(r, "polka", 0, 1.95, .17, 2.3, .05, .32, WALNUT, .008)
            rng = random.Random(4)
            for i in range(7):
                form(r, "kubek", -1.0+i*.17, .17, [(1.975, .05, .05, 0), (2.09, .06, .06, 0)], (HONEY, MINT, LILAC, COBALT, CREAM)[i % 5], 9)
            for i in range(9):
                box(r, "talerz", .55, 1.985+i*.018, .17, .26, .014, .26, CREAM, .004)
            form(r, "doniczka", .98, .17, [(1.975, .08, .08, 0), (2.14, .11, .11, 0)], HONEY, 10)
            for i in range(10):
                a = tau*i/10
                wire(r, [(.98, 2.12, .17), (.98+.13*cos(a), 2.36+rng.random()*.1, .18+.09*sin(a)), (.98+.27*cos(a), 2.24, .2+.13*sin(a))], .017, MINT, 4)
            for i in range(5):
                rod(r, "haczyk", (-.8+i*.4, 1.86, .06), (-.8+i*.4, 1.86, .14), .014, SILVER, 6)
                wire(r, ringpts(-.8+i*.4, 1.76, .12, .06, "z", 10), .012, (HONEY, LILAC)[i % 2], 5)
        else:
            box(r, "tablica", 0, 2.35, .04, 2.2, 1.3, .05, WALNUT, .01)
            box(r, "korek", 0, 2.35, .068, 2.06, 1.16, .02, PINE)
            for i, (c, x, y) in enumerate((("note_a", -.7, 2.6), ("note_b", -.2, 2.42), ("note_c", .3, 2.66), ("note_d", .76, 2.4), ("s9", -.72, 2.12), ("s5", .26, 2.1))):
                s = .38 if i < 4 else .22
                label(r, c, x, y, .082+.002*i, s, s)
                ball(r, "pinezka", x, y+s*.4, .095, .015, (HONEY, MINT, COBALT)[i % 3], 6, 4)
        box(r, "swiatlo", 0, 3.34, .12, 2.5, .04, .05, WHITE)
    return build


for _k in ("shelf", "cork"):
    named("run32_mess_"+_k, 5000, (.4, .1, 1), messmod(_k))


def ext(kind):
    def build(r):
        # Elewacja 3 × 4 m.
        box(r, "plyta", 0, 2, .04, 3, 4, .08, FACADE)
        box(r, "cokol", 0, .3, .1, 3, .6, .2, COAL, .02)
        box(r, "gzyms", 0, 3.86, .14, 3, .26, .28, CREAM, .02)
        for x in (-1.42, 1.42):
            box(r, "slup", x, 2.1, .1, .16, 3.2, .16, SILVER, .01)
        if kind == "pipes":
            for i, m in enumerate((HONEY, MINT, SILVER)):
                pipe(r, [(-.6+i*.35, .6, .2), (-.6+i*.35, 2.4+i*.3, .2), (1.5, 2.4+i*.3, .2)], .09, m, 9)
            for y in (1.2, 2.1):
                box(r, "obejma", -.25, y, .17, 1.0, .07, .22, COAL)
        else:
            box(r, "rama", 0, 1.95, .12, 2.3, 1.9, .14, CREAM, .03)
            box(r, "wneka", 0, 1.95, .195, 2.1, 1.7, .01, COAL)
            for i in range(7):
                chunk(r, "zaluzja", (0, 1.24+i*.24, .24), (2.1, .03, .17), (34, 0, 0), SILVER)
            label(r, "steam", 0, 3.25, .09, .7, .35)
    return build


for _k in ("pipes", "louvre"):
    named("run32_ext_"+_k, 3000, (.4, .1, 1), ext(_k))


@model(2200, (.5, .2, 1))
def run32_column(r):
    # Słup galerii 3,98 m: ośmiokąt z odbojem i pierścieniem światła.
    rod(r, "trzon", (0, 0, 0), (0, 3.98, 0), .19, CREAM, 8)
    rod(r, "stopa", (0, 0, 0), (0, .12, 0), .32, COAL, 8)
    rod(r, "odboj", (0, .5, 0), (0, 1.15, 0), .225, HONEY, 8)
    for y in (.6, .84, 1.06):
        rod(r, "pas", (0, y, 0), (0, y+.07, 0), .231, COAL, 8)
    rod(r, "swiatlo", (0, 3.42, 0), (0, 3.48, 0), .215, AMBER, 8)
    rod(r, "glowica", (0, 3.72, 0), (0, 3.98, 0), .32, COAL, 8, .4)


@model(500, (.4, -.4, 1))
def run32_lamp(r):
    # Belka świetlna pod stropem (spód y -0,1), 2,2 m.
    box(r, "oprawa", 0, -.04, 0, 2.2, .08, .3, SILVER, .02)
    box(r, "klosz", 0, -.09, 0, 2.06, .025, .2, WHITE)


def handrail(w):
    def build(r):
        # Balustrada z perforowaną płytą, wys. 1,1 m.
        for x in (-w/2+.03, w/2-.03):
            box(r, "slupek", x, .55, 0, .05, 1.1, .06, COAL, .008)
        box(r, "porecz", 0, 1.08, 0, w, .06, .09, HONEY, .015)
        box(r, "bortnica", 0, .09, 0, w, .18, .03, SILVER)
        n = round(w/.25)
        for i in range(n):
            x = -w/2+w*(i+.5)/n
            box(r, "blaszka", x, .62, 0, w/n-.07, .72, .02, (CREAM, MINT)[i % 2], .02)
    return build


for _n, _w in (("", 2), ("_15", 1.5), ("_10", 1)):
    named("run32_rail"+_n, 900, (.4, .15, 1), handrail(_w))


# ───────────── kolej pojemników ─────────────

@model(1500, (.5, .1, 1))
def run32_pod(r):
    # Pojemnik na płytki; początek w styku z szyną, spód y -0,98, jazda ku +Z.
    box(r, "wozek", 0, -.07, 0, .34, .12, .52, COAL, .02)
    for z in (-.17, .17):
        for k in SIDES:
            rod(r, "kolo", (k*.1, -.01, z), (k*.16, -.01, z), .055, HONEY, 8)
    box(r, "chwytak", 0, -.18, 0, .2, .12, .2, SILVER)
    box(r, "pokrywa", 0, -.26, 0, .62, .08, .56, HONEY, .03)
    box(r, "dno", 0, -.94, 0, .66, .08, .6, COAL, .02)
    for k in SIDES:
        box(r, "bok", k*.3, -.6, 0, .04, .62, .54, CREAM, .015)
    box(r, "tyl", 0, -.6, -.26, .58, .62, .03, CREAM)
    # Okno: bursztynowa szyba, za nią stos płytek.
    for i in range(6):
        rod(r, "plytka", (0, -.86+i*.095, .02), (0, -.845+i*.095, .02), .245, (AMBER, SILVER)[i % 2], 12)
    box(r, "ramka", 0, -.31, .27, .6, .04, .03, COAL)
    box(r, "swiatelko", 0, -.93, .305, .3, .03, .02, GREEN)
    label(r, "s4", .324, -.6, 0, .3, .3, pi/2)
    label(r, "s4", -.324, -.6, 0, .3, .3, -pi/2)


@model(1200, (.6, .1, 1))
def run32_ingot(r):
    # Walec krzemu na zawiesiu: początek w styku z szyną, oś walca wzdłuż jazdy, spód y -0,86.
    box(r, "wozek", 0, -.07, 0, .3, .12, .7, COAL, .02)
    for z in (-.42, .42):
        for k in SIDES:
            beam(r, "ramie", (k*.12, -.1, z*.6), (k*.27, -.5, z), .05, .03, HONEY)
        wire(r, ringpts(0, -.58, z, .27, "z", 14), .028, HONEY, 6)
    rod(r, "walec", (0, -.58, -.6), (0, -.58, .6), .24, SILVER, 18)
    rod(r, "stozek", (0, -.58, .6), (0, -.58, .8), .24, SILVER, 18, .05)
    rod(r, "stopka", (0, -.58, -.7), (0, -.58, -.6), .16, SILVER, 14)
    for k in range(4):
        a = pi/4+k*pi/2
        box(r, "grzbiet", .24*cos(a), -.58+.24*sin(a), 0, .02, .02, 1.18, CREAM)


HELIX = dict(rad=2.7, y0=3.85, y1=8.9, turns=4)


@model(16000, (.4, .3, 1))
def run32_spiral(r):
    # Bufor spiralny: kolumna, cztery zwoje szyny (styk y 8,9 → 3,85 przy południowym punkcie), kosz u dołu.
    rad, y0, y1, turns = HELIX["rad"], HELIX["y0"], HELIX["y1"], HELIX["turns"]
    rod(r, "cokol", (0, 0, 0), (0, .35, 0), 1.7, COAL, 20)
    rod(r, "rant", (0, .35, 0), (0, .42, 0), 1.72, HONEY, 20)
    form(r, "podstawa", 0, 0, [(.42, 1.25, 1.25, 0), (1.4, 1.0, 1.0, 0), (2.4, .62, .62, 0)], CREAM, 16)
    for i in range(8):
        a = tau*i/8+.2
        rod(r, "lampka", (1.24*cos(a), .7, 1.24*sin(a)), (1.2*cos(a), .95, 1.2*sin(a)), .07, (AMBER, GREEN)[i % 2], 8)
    rod(r, "kolumna", (0, 2.4, 0), (0, 9.9, 0), .5, SILVER, 14)
    for k in range(6):
        y = 3.1+k*1.25
        rod(r, "opaska", (0, y, 0), (0, y+.1, 0), .54, HONEY, 14)
        rod(r, "zar", (0, y+.3, 0), (0, y+.75, 0), .515, AMBER, 14)
    # Zwoje: kierunek od południa ku zachodowi, schodzą w dół.
    n = turns*20
    def at(t, q, dy=0):
        a = -tau*turns*t
        return (q*sin(a), y1+(y0-y1)*t+dy, q*cos(a))
    for q, m, w in ((rad-.1, SILVER, .05), (rad+.1, SILVER, .05), (rad, COAL, .06)):
        wire(r, [at(i/n, q, .03 if m == SILVER else .1) for i in range(n+1)], w, m, 5)
    wire(r, [at(i/n, rad+.16, .1) for i in range(n+1)], .02, AMBER, 4)
    for i in range(turns*8):
        t = (i+.5)/(turns*8)
        beam(r, "wspornik", at(t, .5, .5), at(t, rad+.12, .15), .07, .08, HONEY)
    rod(r, "korona", (0, 9.9, 0), (0, 10.3, 0), .8, COAL, 14)


@model(3500, (.5, .15, 1))
def run32_lift(r):
    # Podnośnik pojemników: styk szyny z y 0 na y 5,05, jazda ku -X u góry. Maszt za plecami (+X), łańcuchy.
    for k in SIDES:
        box(r, "maszt", .5, .85, k*.42, .14, 9.4, .14, HONEY, .02)
        box(r, "stopa", .5, -3.81, k*.42, .3, .08, .3, COAL)
        for i in range(10):
            box(r, "ogniwo", .4, -.3+i*.6, k*.42, .06, .26, .05, COAL)
    for i in range(10):
        box(r, "rozpora", .5, -3.4+i*.95, 0, .08, .08, .8, SILVER)
    for y in (-.62, 5.3):
        rod(r, "walek", (.42, y, -.5), (.42, y, .5), .13, SILVER, 12)
    box(r, "naped", .5, 5.55, 0, .5, .4, 1.1, COAL, .03)
    label(r, "robot", .24, 5.55, 0, .6, .3, -pi/2)
    for k in SIDES:
        box(r, "prowadnica", 0, 2.5, k*.13, .04, 5.0, .04, SILVER)
        box(r, "wysiegnik", .26, 5.0, k*.13, .5, .05, .05, COAL)
        box(r, "wysiegnik", .26, .06, k*.13, .5, .05, .05, COAL)


# ───────────── taśmy ─────────────

def rollers(r, y, w, n, length=2.0):
    for i in range(n):
        z = -length/2+length*(i+.5)/n
        rod(r, "rolka", (-w/2, y, z), (w/2, y, z), .038, SILVER, 7)


@model(1600, (.7, .4, 1))
def run32_belt(r):
    # Taśma montażowa 2 m wzdłuż Z, wierzch rolek y 0,9.
    for k in SIDES:
        box(r, "bok", k*.42, .84, 0, .07, .2, 2, CREAM, .012)
        box(r, "listwa", k*.46, .84, 0, .015, .05, 2, HONEY)
        for z in (-.7, .7):
            box(r, "noga", k*.36, .38, z, .08, .76, .08, COAL)
            box(r, "stopa", k*.36, .02, z, .16, .04, .16, HONEY)
    rollers(r, .862, .78, 10)
    box(r, "rynna", 0, .7, 0, .66, .05, 1.96, NAVY)
    box(r, "ciegno", 0, .25, -.7, .7, .05, .05, SILVER)
    box(r, "ciegno", 0, .25, .7, .7, .05, .05, SILVER)


@model(1500, (.7, .4, 1))
def run32_belt_low(r):
    # Niska taśma skrzyń 2 m wzdłuż Z, wierzch y 0,6, boki pełne.
    for k in SIDES:
        box(r, "bok", k*.62, .3, 0, .08, .6, 2, HONEY, .015)
        for i in range(4):
            box(r, "szczelina", k*.665, .3, -.75+i*.5, .012, .22, .34, COAL)
    box(r, "rdzen", 0, .26, 0, 1.16, .5, 1.98, COAL)
    rollers(r, .562, 1.16, 9)
    label(r, "arrows", .667, .52, 0, 1.6, .12, pi/2)


def liftmodel(w, y0, y1, budget, name):
    def build(r):
        # Podnośnik pionowy: cztery słupy, łańcuchy i osłony; środek w osi toru, podłoga y 0.
        top = y1+1.7 if y0 < .8 else y1+.85
        for kx in SIDES:
            for kz in SIDES:
                box(r, "slup", kx*w/2, top/2, kz*w/2, .1, top, .1, HONEY, .015)
                box(r, "stopa", kx*w/2, .03, kz*w/2, .24, .06, .24, COAL)
        for y in (top-.05, y0*.45):
            for k in SIDES:
                box(r, "rygiel", 0, y, k*w/2, w, .1, .08, COAL)
                box(r, "rygiel", k*w/2, y, 0, .08, .1, w, COAL)
        for k in SIDES:
            # Łańcuch po bokach toru jazdy (oś X toru: boki ±Z).
            box(r, "prowadnica", 0, (y0+top)/2, k*(w/2-.02), .12, top-y0, .05, SILVER)
            for i in range(int((top-y0)/.3)):
                box(r, "ogniwo", 0, y0+.15+i*.3, k*(w/2-.07), .07, .16, .05, COAL)
        box(r, "naped", 0, top+.16, 0, w*.6, .34, w*.5, CREAM, .04)
        rod(r, "lampa", (w*.2, top+.33, 0), (w*.2, top+.5, 0), .08, AMBER, 10)
        hazard(r, -w/2+.06, w/2-.06, y0*.45+.12, w/2+.06, .1)
        hazard(r, -w/2+.06, w/2-.06, y0*.45+.12, -w/2-.06, .1, pi)
    named(name, budget, (.6, .25, 1), build)


liftmodel(1.14, .9, 2.7, 1500, "run32_boardlift")
liftmodel(1.56, .6, 3.0, 1500, "run32_cratelift")


def bridge(w, name, sides):
    def build(r):
        # Podwieszany odcinek taśmy 2 m wzdłuż Z; wierzch rolek y 0, spód y -0,24.
        for k in SIDES:
            box(r, "bok", k*w/2, -.06, 0, .07, .3, 2, HONEY, .012)
        box(r, "spod", 0, -.2, 0, w, .05, 2, COAL)
        rollers(r, -.04, w-.06, 9)
        for z in (-.8, .8):
            hazard(r, -w/2, w/2, -.24, z, .001)
        for k in SIDES:
            label(r, "hazard", k*(w/2+.037), -.06, 0, 1.9, .12, k*pi/2)
    named(name, 900, (.6, -.25, 1), build)


bridge(.84, "run32_bridge", 1)
bridge(1.24, "run32_bridge_wide", 1)


@model(700, (.6, .5, 1))
def run32_blank(r):
    # Taca z gołą płytą: zanim ramię położy na niej układy.
    box(r, "taca", 0, .03, 0, .7, .06, .56, COAL, .012)
    for k in SIDES:
        box(r, "rant", k*.33, .075, 0, .03, .05, .54, HONEY)
    box(r, "laminat", 0, .08, 0, .6, .025, .46, "mat_run32_mint")
    flat(r, "board", 0, .094, 0, .58, .44)


@model(900, (.6, .5, 1))
def run32_tray(r):
    # Taca z płytą główną, spód y 0, jazda ku +Z.
    box(r, "taca", 0, .03, 0, .7, .06, .56, COAL, .012)
    for k in SIDES:
        box(r, "rant", k*.33, .075, 0, .03, .05, .54, HONEY)
    box(r, "laminat", 0, .08, 0, .6, .025, .46, "mat_run32_mint")
    flat(r, "board", 0, .094, 0, .58, .44)
    for x in (-.15, .15):
        box(r, "radiator", x, .115, 0, .13, .04, .13, SILVER)
        for i in range(4):
            box(r, "zebro", x-.045+i*.03, .15, 0, .01, .04, .12, SILVER)
    box(r, "zlacze", 0, .12, -.19, .3, .05, .04, CREAM)


@model(1500, (.6, .3, 1))
def run32_crate(r):
    # Skrzynia wysyłkowa 1,05 × 1,25 × 1,05 na podstawce, spód y 0.
    box(r, "podstawka", 0, .05, 0, 1.12, .1, 1.12, COAL, .012)
    box(r, "skrzynia", 0, .67, 0, 1.0, 1.12, 1.0, CREAM, .03)
    for kx in SIDES:
        for kz in SIDES:
            box(r, "naroznik", kx*.49, .67, kz*.49, .1, 1.16, .1, HONEY, .015)
    for y in (.4, .95):
        for k in SIDES:
            box(r, "tasma", 0, y, k*.505, .9, .05, .012, COBALT)
            box(r, "tasma", k*.505, y, 0, .012, .05, .9, COBALT)
    for i in range(4):
        label(r, "crate", .507*sin(i*pi/2), .68, .507*cos(i*pi/2), .7, .35, i*pi/2)
    for k in SIDES:
        box(r, "uchwyt", k*.3, 1.25, 0, .06, .05, .3, COAL)


# ───────────── ramiona robotów ─────────────

ARM = dict(shoulder=.78, upper=1.0, fore=.95, hand=.42)


@model(700, (.5, .3, 1))
def run32_arm_base(r):
    # Postument ramienia: 0,5 m, stoi obok taśmy.
    prism(r, "cokol", [(-.34, -.24), (-.24, -.34), (.24, -.34), (.34, -.24), (.34, .24), (.24, .34), (-.24, .34), (-.34, .24)], "y", 0, .42, COAL)
    box(r, "pas", 0, .36, 0, .72, .06, .72, HONEY, .01)
    rod(r, "lozysko", (0, .42, 0), (0, .5, 0), .27, SILVER, 14)
    label(r, "robot", 0, .2, .345, .4, .2)


@model(1100, (.5, .3, 1))
def run32_arm_turn(r):
    # Obrotnica: podstawa y 0,5, oś barku y 0,78.
    rod(r, "talerz", (0, .5, 0), (0, .58, 0), .28, CREAM, 14)
    for k in SIDES:
        prism(r, "policzek", [(-.16, .56), (.16, .56), (.13, .86), (0, .92), (-.13, .86)], "x", *sorted((k*.13, k*.21)), CREAM)
    rod(r, "os", (-.25, .78, 0), (.25, .78, 0), .11, COAL, 12)
    box(r, "naped", 0, .68, -.24, .24, .24, .2, COAL, .03)
    for k in SIDES:
        rod(r, "dekiel", (k*.25, .78, 0), (k*.262, .78, 0), .08, AMBER, 12)


@model(900, (.8, .2, .5))
def run32_arm_upper(r):
    # Ramię 1,0 m ku +Z, przegub w początku układu.
    prism(r, "belka", [(-.02, .1), (.98, .075), (1.02, 0), (.98, -.075), (-.02, -.1)], "x", -.1, .1, CREAM)
    rod(r, "bark", (-.12, 0, 0), (.12, 0, 0), .14, HONEY, 12)
    rod(r, "lokiec", (-.13, 0, 1.0), (.13, 0, 1.0), .12, COAL, 12)
    for k in SIDES:
        box(r, "wneka", k*.103, 0, .5, .012, .07, .6, HONEY)
    wire(r, [(0, .12, .05), (0, .2, .35), (0, .18, .75), (0, .08, 1.0)], .024, NAVY, 6)


@model(900, (.8, .2, .5))
def run32_arm_fore(r):
    # Przedramię 0,95 m ku +Z.
    prism(r, "belka", [(-.05, .085), (.9, .05), (.95, 0), (.9, -.05), (-.05, -.085)], "x", -.075, .075, CREAM)
    rod(r, "nadgarstek", (-.095, 0, .95), (.095, 0, .95), .085, HONEY, 10)
    box(r, "silnik", 0, .1, .02, .16, .14, .26, COAL, .02)
    box(r, "swiatlo", 0, .075, .5, .03, .02, .5, AMBER)


@model(700, (.5, .1, 1))
def run32_arm_hand(r):
    # Chwytak pod nadgarstkiem: koniec palców y -0,42.
    rod(r, "trzpien", (0, -.2, 0), (0, 0, 0), .05, SILVER, 10)
    box(r, "glowica", 0, -.22, 0, .26, .09, .16, COAL, .02)
    for k in SIDES:
        box(r, "palec", k*.11, -.33, 0, .035, .18, .1, HONEY, .008)
    rod(r, "oko", (0, -.22, .08), (0, -.22, .1), .025, GREEN, 8)


@model(300, (.5, .5, 1))
def run32_chip(r):
    # Układ KA-7 w chwytaku, wierzch y 0, bok 0,18 m.
    box(r, "korpus", 0, -.02, 0, .18, .035, .18, NAVY, .005)
    box(r, "czapka", 0, 0, 0, .11, .02, .11, SILVER, .004)
    for i in range(6):
        for k in SIDES:
            box(r, "noga", -.075+i*.03, -.035, k*.1, .012, .02, .03, HONEY)


# ───────────── krzem ─────────────

@model(7000, (.35, .1, 1))
def run32_puller(r):
    # Piec do wyciągania kryształów: 2,2 × 6,4 m, żar w wizjerze, nad nim szklana rura (oś x = z = 0, y 2,5–5,5).
    prism(r, "podest", [(-1.1, -.9), (-.9, -1.1), (.9, -1.1), (1.1, -.9), (1.1, .9), (.9, 1.1), (-.9, 1.1), (-1.1, .9)], "y", 0, .22, COAL)
    form(r, "kadz", 0, 0, [(.22, .92, .92, 0), (.5, 1.0, 1.0, 0), (1.7, 1.0, 1.0, 0), (2.1, .8, .8, 0), (2.42, .5, .5, 0)], CREAM, 18)
    for y in (.62, 1.62):
        rod(r, "obrecz", (0, y, 0), (0, y+.09, 0), 1.03, HONEY, 18)
    # Wizjer z żarem.
    rod(r, "ramka", (0, 1.15, .93), (0, 1.15, 1.08), .34, SILVER, 18)
    rod(r, "zar", (0, 1.15, 1.08), (0, 1.15, 1.09), .27, AMBER, 18)
    for a in range(6):
        q = tau*a/6
        rod(r, "sruba", (.31*cos(q), 1.15+.31*sin(q), 1.08), (.31*cos(q), 1.15+.31*sin(q), 1.11), .025, COAL, 6)
    rod(r, "szyjka", (0, 2.4, 0), (0, 2.56, 0), .52, HONEY, 16)
    # Kolumna: trzy pręty, szkło i pierścienie; w środku jedzie kryształ.
    for i in range(3):
        a = tau*i/3+pi/6
        rod(r, "kolumna", (.52*cos(a), 2.5, .52*sin(a)), (.52*cos(a), 5.6, .52*sin(a)), .045, SILVER, 8)
    for y in (3.5, 4.55):
        wire(r, ringpts(0, y, 0, .5, "y", 18), .03, HONEY, 6)
    funnel(r, "szklo", [ringpts(0, y, 0, .44, "y", 16)[:-1] for y in (2.56, 5.5)], GLASS)
    form(r, "glowica", 0, 0, [(5.5, .56, .56, 0), (5.75, .62, .62, 0), (6.1, .5, .5, 0), (6.4, .3, .3, 0)], CREAM, 16)
    box(r, "naped", 0, 6.05, -.45, .5, .5, .5, COAL, .04)
    for k in SIDES:
        pipe(r, smooth([(k*.9, .5, -.6), (k*1.05, 1.4, -.8), (k*.75, 2.6, -.75), (k*.5, 4.4, -.6), (k*.35, 5.7, -.5)]), .055, (MINT, COBALT)[k > 0], 7)
    box(r, "pulpit", .98, 1.0, .72, .5, .9, .34, NAVY, .03)
    screen(r, "melt", .98, 1.34, .895, .42, .315)
    label(r, "s1", -.72, 1.1, .74, .42, .42, -.72)
    beam(r, "drabina", (-.95, .2, -.75), (-.95, 5.4, -.55), .04, .04, SILVER)


@model(700, (.4, .2, 1))
def run32_crystal(r):
    # Kryształ w rurze pieca: początek przy zaczepie, walec w dół do y -1,9, lina w górę 1 m.
    rod(r, "lina", (0, 0, 0), (0, 1.0, 0), .015, COAL, 5)
    form(r, "walec", 0, 0, [(-1.9, .2, .2, 0), (-.55, .24, .24, 0), (-.3, .2, .2, 0), (-.06, .04, .04, 0), (0, .02, .02, 0)], SILVER, 16)
    rod(r, "zar", (0, -2.02, 0), (0, -1.88, 0), .19, AMBER, 16)


@model(5000, (.5, .3, 1))
def run32_hopper(r):
    # Zasyp polikrzemu: lej na nogach, w nim błyszczące bryły; wysokość 2,7.
    for kx in SIDES:
        for kz in SIDES:
            beam(r, "noga", (kx*.75, 0, kz*.75), (kx*.62, 1.6, kz*.62), .09, .09, HONEY)
    ring = lambda q, y: [(-q, y, -q), (q, y, -q), (q, y, q), (-q, y, q)]  # noqa: E731
    funnel(r, "lej", [ring(.22, .75), ring(.8, 1.6), ring(.8, 2.3), ring(.74, 2.3), ring(.74, 1.62)], CREAM)
    box(r, "rant", 0, 2.3, .8, 1.72, .08, .1, COBALT)
    box(r, "rant", 0, 2.3, -.8, 1.72, .08, .1, COBALT)
    for k in SIDES:
        box(r, "rant", k*.8, 2.3, 0, .1, .08, 1.6, COBALT)
    box(r, "zasuwa", 0, .7, 0, .5, .16, .5, COAL, .02)
    box(r, "warstwa", 0, 2.02, 0, 1.44, .1, 1.44, SILVER)
    rng = random.Random(3)
    for i in range(34):
        x, z = (rng.random()-.5)*1.3, (rng.random()-.5)*1.3
        s = .14+rng.random()*.18
        chunk(r, "krzem", (x, 2.1+.24*(1-hypot(x, z)), z), (s, s*.8, s*.9), (rng.random()*90, rng.random()*90, rng.random()*90), (SILVER, "mat_trim", SILVER)[i % 3])
    label(r, "s1", 0, 1.98, .815, .5, .5)
    beam(r, "slizg", (0, .62, .1), (0, .3, .95), .4, .05, SILVER)


@model(4000, (.45, .2, 1))
def run32_ingotbox(r):
    # Szafa trawienia walców: kolej wchodzi i wychodzi przez szczelinę u góry (oś X); 2,0 × 4,0 × 1,8.
    for k in SIDES:
        box(r, "sciana", 0, 1.2, k*.82, 2.0, 2.4, .12, CREAM, .03)
        box(r, "gora", 0, 3.5, k*.6, 2.0, 1.0, .56, CREAM, .03)
    box(r, "spod", 0, 1.2, 0, 2.0, 2.4, 1.55, NAVY)
    box(r, "strop", 0, 3.94, 0, 2.0, .1, 1.8, COAL)
    for z in SIDES:
        box(r, "okno", 0, 1.7, z*.886, 1.3, .7, .02, MINT)
        box(r, "poswiata", 0, 1.38, z*.9, 1.2, .05, .015, GREEN)
        for x in (-.72, .72):
            box(r, "ramka", x, 1.7, z*.9, .07, .84, .04, HONEY)
        for y in (1.3, 2.1):
            box(r, "ramka", 0, y, z*.9, 1.5, .07, .04, HONEY)
    monitor(r, "melt", .5, .85, .88, .5, .375)
    label(r, "acid", -.5, .85, .885, .6, .3)
    for x in (-.8, .8):
        box(r, "kurtyna", x, 2.72, 0, .02, .55, .6, LILAC)
    for x in (-1, 1):
        skin(r, "x", x, 1.5, .1, 2.3, fill=COBALT, tag="robot" if x < 0 else "acid", cols=2)
    for x in (-1, 1):
        for k in SIDES:
            skin(r, "x", x, .5, 3.08, 3.88, c=k*.6, fill=MINT)


# ───────────── cięcie i płukanie ─────────────

@model(6500, (.4, .25, 1))
def run32_wiresaw(r):
    # Piła drutowa 3,2 × 2,5 × 1,9: komora otwarta od +Z, rolki z drutem, bęben pyłu. Ramka jeździ osobno (y 1,25).
    box(r, "podstawa", 0, .4, 0, 3.2, .8, 1.9, CREAM, .04)
    box(r, "tyl", 0, 2.05, -.8, 3.2, 2.5, .3, CREAM, .03)
    for k in SIDES:
        box(r, "wieza", k*1.35, 2.05, 0, .5, 2.5, 1.8, CREAM, .05)
        box(r, "pas", k*1.35, 3.1, .02, .52, .1, 1.8, HONEY)
    box(r, "dach", 0, 3.36, -.1, 3.2, .16, 1.7, NAVY, .04)
    box(r, "swiatlo", 0, 3.26, .4, 2.0, .04, .08, WHITE)
    for y in (1.05, 1.85):
        for k in SIDES:
            rod(r, "walek", (k*.85, y, -.6), (k*.85, y, .7), .15, COAL, 14)
            for i in range(9):
                rod(r, "drut", (k*.85, y, -.5+i*.13), (k*.85, y, -.47+i*.13), .156, HONEY, 14)
    for i in range(9):
        z = -.485+i*.13
        box(r, "nitka", 0, 1.21, z, 1.7, .012, .012, SILVER)
        box(r, "nitka", 0, 2.0, z, 1.7, .012, .012, SILVER)
    monitor(r, "saw", 1.35, 1.7, .9, .42, .315)
    label(r, "s2", -1.35, 1.7, .91, .4, .4)
    for i in range(4):
        rod(r, "przycisk", (-1.5+i*.1, 1.1, .9), (-1.5+i*.1, 1.1, .93), .03, (GREEN, AMBER, BLUE, WHITE)[i], 8)
    box(r, "rynna", 0, .84, .55, 1.9, .06, .7, MINT)
    pipe(r, [(-.9, .5, .96), (-.9, .5, 1.1), (-.9, .1, 1.1), (.4, .1, 1.1)], .05, HONEY, 7)
    hazard(r, -1.55, 1.55, .72, .956, .1)
    skin(r, "z", -.95, 3.0, .98, 3.02, rim=SILVER, fill=MINT, tag="s2", cols=3)
    skin(r, "z", -.95, 3.0, .1, .72, rim=COAL, cols=2)
    for x in (-1.6, 1.6):
        skin(r, "x", x, 1.6, .98, 2.98, rim=SILVER, fill=CREAM, tag="logo")


@model(1500, (.4, .3, 1))
def run32_sawload(r):
    # Uchwyt z walcem krzemu, do połowy pociętym na plastry; zjeżdża na drut. Początek na osi walca.
    box(r, "uchwyt", 0, .34, 0, .5, .16, 1.0, HONEY, .02)
    box(r, "zawias", 0, .5, 0, .14, .22, .5, COAL)
    rod(r, "walec", (0, 0, 0), (0, 0, .52), .26, SILVER, 18)
    for i in range(6):
        z = -.06-i*.085
        rod(r, "plaster", (0, 0, z-.028), (0, 0, z), .26, (SILVER, "mat_trim")[i % 2], 18)


@model(5000, (.45, .2, 1))
def run32_loader(r):
    # Wieża załadunku: kolej kończy się lub zaczyna w szczelinie u góry (od -X); 1,6 × 4,0 × 1,6.
    box(r, "korpus", 0, 1.35, 0, 1.6, 2.7, 1.6, CREAM, .05)
    box(r, "tyl", .55, 3.35, 0, .5, 1.3, 1.6, CREAM, .03)
    for k in SIDES:
        box(r, "bok", -.1, 3.35, k*.66, 1.4, 1.3, .28, CREAM, .03)
    box(r, "dach", 0, 3.95, 0, 1.6, .1, 1.6, NAVY)
    box(r, "wnetrze", .28, 3.35, 0, .06, 1.2, 1.04, COAL)
    box(r, "zar", .24, 3.8, 0, .03, .06, .9, AMBER)
    box(r, "pas", 0, 2.72, 0, 1.64, .12, 1.64, HONEY, .02)
    for i in range(4):
        q = i*pi/2
        if i in (0, 2):
            chunk(r, "okno", (0, 1.75, cos(q)*.81), (1.1, .8, .02), (0, 0, 0), NAVY)
            for j in range(4):
                rod(r, "plytki", (-.36+j*.24, 1.45, cos(q)*.826), (-.36+j*.24, 2.05, cos(q)*.826), .075, (SILVER, AMBER)[j % 2], 8)
        label(r, "arrows", .806*sin(q), .5, .806*cos(q), 1.2, .15, q)
    monitor(r, "wafer", -.2, .95, .8, .5, .375)
    for x in (-.8, .8):
        skin(r, "x", x, 1.4, .66, 2.56, fill=MINT, tag="logo")


@model(6500, (.35, .4, 1))
def run32_wetbench(r):
    # Wanny płuczące 5,2 × 1,15 m: pięć kąpieli w różnych barwach, rynny, parapet z grzybkami; brzeg y 1,0.
    box(r, "korpus", 0, .45, 0, 5.2, .9, 1.15, CREAM, .04)
    box(r, "cokol", 0, .06, 0, 5.1, .12, 1.05, COAL)
    box(r, "rant", 0, .95, .53, 5.24, .1, .12, SILVER, .02)
    box(r, "rant", 0, .95, -.53, 5.24, .1, .12, SILVER, .02)
    for i in range(6):
        box(r, "grodz", -2.55+i*1.02, .95, 0, .1, .1, 1.0, SILVER, .01)
    for i, m in enumerate((MINT, COBALT, LILAC, MINT, HONEY)):
        x = -2.04+i*1.02
        box(r, "ciecz", x, .88, 0, .92, .02, .94, m)
        box(r, "poswiata", x, .895, -.44, .8, .02, .03, (GREEN, BLUE, VIOLET, GREEN, AMBER)[i])
        box(r, "klapa", x, .5, .585, .86, .62, .03, (MINT, CREAM)[i % 2], .02)
        rod(r, "galka", (x+.32, .7, .6), (x+.32, .7, .64), .035, HONEY, 8)
        pipe(r, [(x, .15, -.6), (x, 1.15, -.6), (x, 1.15, -.42)], .03, SILVER, 6)
    monitor(r, "bath", 2.2, 1.45, -.5, .42, .315)
    rod(r, "maszt", (2.2, .95, -.5), (2.2, 1.3, -.5), .025, COAL, 6)
    label(r, "s3", -2.04, .5, .604, .4, .4)
    # Szyny suwnicy nad wannami, na słupach.
    for x in (-2.72, 2.72):
        for k in SIDES:
            box(r, "slup", x, 1.45, k*.62, .09, 2.9, .09, HONEY, .01)
        box(r, "rygiel", x, 2.88, 0, .09, .09, 1.3, HONEY)
    for k in SIDES:
        box(r, "szyna", 0, 2.92, k*.5, 5.6, .08, .08, SILVER)
    for x in (-2.6, 2.6):
        skin(r, "x", x, 1.0, .16, .84, fill=MINT)
    skin(r, "z", -.575, 5.0, .16, .84, fill=MINT, cols=5)


@model(900, (.5, .1, 1))
def run32_dipper(r):
    # Wózek suwnicy z koszem płytek na linkach: początek na szynie, kosz y -1,45…-1,0.
    box(r, "wozek", 0, .08, 0, .5, .16, 1.1, COAL, .03)
    rod(r, "lampa", (0, .16, 0), (0, .26, 0), .06, GREEN, 8)
    for k in SIDES:
        rod(r, "linka", (0, -.95, k*.25), (0, 0, k*.25), .016, SILVER, 5)
    box(r, "belka", 0, -.98, 0, .1, .06, .62, HONEY)
    for k in SIDES:
        box(r, "bok", k*.2, -1.25, 0, .03, .42, .56, CREAM)
    for i in range(7):
        rod(r, "plytka", (0, -1.24, -.24+i*.075), (0, -1.24, -.225+i*.075), .19, (SILVER, AMBER)[i % 2], 12)


# ───────────── litografia ─────────────

@model(20000, (.25, .2, 1))
def run32_litho(r):
    # Maszyna litograficzna 11 × 6,4 × 5,5 m. Wnęka naświetlania od +Z (x ±2,3), tunel pojemników wzdłuż X
    # w osi z -1,2 (y 2,75–4,05), tuba światła biegnie górą i schodzi obiektywem nad stolik.
    box(r, "fundament", 0, .12, 0, 11, .24, 5.5, COAL, .03)
    for k in SIDES:
        x = k*3.95
        # Moduł boczny: dolny korpus, wierzch nad tunelem, zaokrąglone czoło.
        box(r, "korpus", x, 1.5, 0, 3.0, 2.5, 5.2, CREAM, .12)
        box(r, "polka", x, 2.7, .95, 3.0, .12, 3.4, HONEY, .03)
        box(r, "tyl", x, 3.4, -2.35, 3.0, 1.35, .5, CREAM, .06)
        box(r, "przod", x, 3.4, 1.0, 3.0, 1.35, 3.1, CREAM, .12)
        box(r, "gora", x, 4.5, -.1, 3.0, .9, 5.0, CREAM, .16)
        # Okna tunelu od przodu nie istnieją: pojemniki widać przez wizjery i we wnęce.
        for i in range(3):
            q = x-.95+i*.95
            rod(r, "wizjer", (q, 3.4, 2.54), (q, 3.4, 2.6), .33, HONEY, 18)
            rod(r, "szklo", (q, 3.4, 2.6), (q, 3.4, 2.61), .26, AMBER, 18)
        box(r, "klapa", x, 1.5, 2.6, 2.4, 1.7, .05, (MINT, CREAM)[k > 0], .06)
        for i in range(3):
            box(r, "zebro", x-.7+i*.7, 1.5, 2.64, .08, 1.5, .04, SILVER)
        box(r, "pas", x, .5, 2.6, 2.9, .16, .06, NAVY)
        hazard(r, x-1.4, x+1.4, .3, 2.66, .12)
        for z in (-1.6, 0, 1.6):
            box(r, "szczyt", k*5.46, 1.5, z, .05, 1.8, 1.2, (MINT, SILVER, MINT)[int(z/1.6)+1], .05)
        # Dach: chłodnice i rury.
        box(r, "chlodnica", x, 5.15, -1.2, 2.2, .5, 1.8, SILVER, .04)
        for i in range(7):
            box(r, "lamela", x-.9+i*.3, 5.42, -1.2, .06, .1, 1.7, COAL)
        pipe(r, smooth([(k*5.2, .3, -2.65), (k*5.25, 2.5, -2.8), (k*4.8, 4.6, -2.7), (k*3.6, 5.3, -2.4)]), .13, (HONEY, COBALT)[k > 0], 9)
        for y in (3.0, 3.35, 3.7):
            box(r, "x", x, y, -2.61, 2.6, .05, .02, COAL)
    # Wnęka: plecy z tunelem (szkło), granitowy stół, boki.
    box(r, "plecy", 0, 1.5, -2.35, 4.9, 2.5, .5, NAVY, .02)
    box(r, "plecy2", 0, 1.5, -.25, 4.9, 2.4, .2, NAVY)
    box(r, "strop", 0, 4.35, -.6, 4.9, .5, 4.1, CREAM, .1)
    box(r, "szyba", 0, 3.4, -.2, 4.7, 1.3, .03, GLASS)
    box(r, "tylna", 0, 3.4, -2.35, 4.9, 1.35, .1, NAVY)
    box(r, "podtunel", 0, 2.7, -1.2, 4.9, .08, 1.9, COAL)
    box(r, "stol", 0, .55, 1.15, 4.6, .7, 2.6, SILVER, .04)
    box(r, "granit", 0, .93, 1.15, 4.4, .06, 2.4, COAL, .01)
    for x in (-1.6, 1.6):
        box(r, "szyna", x, .97, 1.15, .1, .03, 2.2, HONEY)
    box(r, "poswiata", 0, 2.55, -.12, 4.4, .06, .05, AMBER)
    for k in SIDES:
        box(r, "listwa", k*2.4, 1.6, 1.6, .06, 2.0, .06, AMBER)
    # Obiektyw: stopniowana tuba z pierścieniami i mosiądzem.
    z = 1.2
    form(r, "obiektyw", 0, z, [(1.62, .3, .3, 0), (1.72, .5, .5, 0), (2.2, .56, .56, 0), (2.22, .72, .72, 0), (3.0, .78, .78, 0), (3.02, .92, .92, 0), (4.2, .92, .92, 0), (4.22, 1.05, 1.05, 0), (5.1, 1.05, 1.05, 0), (5.5, .7, .7, 0)], CREAM, 24)
    for y, q in ((1.95, .58), (2.55, .79), (2.85, .8), (3.4, .945), (3.85, .945), (4.7, 1.075)):
        rod(r, "pierscien", (0, y, z), (0, y+.09, z), q, HONEY, 24)
    for y, q in ((3.6, .93), (4.45, 1.06)):
        rod(r, "zar", (0, y, z), (0, y+.06, z), q, AMBER, 24)
    for i in range(10):
        a = tau*i/10
        rod(r, "sruba", (.985*cos(a), 4.86, z+.985*sin(a)), (1.1*cos(a), 4.86, z+1.1*sin(a)), .05, COAL, 6)
    # Snop światła na stoliku.
    form(r, "snop", 0, z, [(1.0, .16, .16, 0), (1.62, .27, .27, 0)], AMBER, 16)
    # Tuba światła nad maszyną: źródło po prawej, soczewki, kolano w obiektyw.
    rod(r, "tuba", (4.4, 5.75, z), (.5, 5.75, z), .4, GLASS, 18)
    rod(r, "promien", (4.4, 5.75, z), (0, 5.75, z), .1, AMBER, 10)
    for x in (.7, 1.6, 2.5, 3.4, 4.3):
        rod(r, "obejma", (x-.07, 5.75, z), (x+.07, 5.75, z), .47, HONEY, 18)
        rod(r, "soczewka", (x-.02, 5.75, z), (x+.02, 5.75, z), .36, CREAM, 18)
        box(r, "wspornik", x, 5.18, z, .12, .7, .5, COAL)
    form(r, "zrodlo", 4.75, z, [(4.95, .6, .6, 0), (5.3, .72, .72, 0), (6.1, .72, .72, 0), (6.35, .45, .45, 0)], CREAM, 18)
    rod(r, "zrodlo_zar", (4.75, 5.6, z), (4.75, 5.8, z), .735, AMBER, 18)
    form(r, "kolano", 0, z, [(5.5, .72, .72, 0), (6.1, .62, .62, 0), (6.4, .3, .3, 0)], CREAM, 20)
    # Czoło: numer kroku, nazwa, ekran postępu, pulpit.
    label(r, "logo", -3.95, 4.55, 2.42, 1.6, .8)
    label(r, "s4", 3.4, 4.55, 2.42, .8, .8)
    monitor(r, "litho", 3.95, 2.05, 2.66, 1.9, .475)
    monitor(r, "wafer", -4.4, 1.75, 2.66, .72, .54)
    monitor(r, "m0", -3.45, 1.85, 2.66, .56, .35)
    label(r, "keys", -3.95, 1.2, 2.67, .8, .4)
    # Stopień i poręcz przed wnęką.
    box(r, "stopien", 0, .34, 2.62, 4.6, .2, .3, HONEY, .02)


@model(900, (.5, .5, 1))
def run32_stage(r):
    # Stolik z płytką pod obiektywem, spód y 0.
    box(r, "wozek", 0, .04, 0, .8, .08, .8, SILVER, .02)
    box(r, "lustro", .37, .1, 0, .05, .08, .78, CREAM)
    box(r, "lustro", 0, .1, -.37, .78, .08, .05, CREAM)
    rod(r, "uchwyt", (0, .08, 0), (0, .1, 0), .33, COAL, 20)
    rod(r, "krawedz", (0, .1, 0), (0, .112, 0), .3, SILVER, 20)
    disc_top(r, "disc_a", 0, .1145, 0, .3)


@model(6000, (.4, .25, 1))
def run32_coater(r):
    # Ciąg lakierowania 4 × 2,3 × 1,2: trzy okna z wirówkami, półka pojemników.
    box(r, "korpus", 0, 1.15, 0, 4, 2.3, 1.2, CREAM, .06)
    box(r, "cokol", 0, .08, 0, 4.04, .16, 1.24, NAVY)
    box(r, "dach", 0, 2.32, 0, 3.6, .1, .9, HONEY, .03)
    for i in range(3):
        x = -1.35+i*1.1
        box(r, "rama", x, 1.45, .6, .98, .92, .05, HONEY, .03)
        box(r, "wneka", x, 1.45, .628, .86, .8, .01, COAL)
        box(r, "poswiata", x, 1.79, .64, .8, .04, .02, AMBER)
        form(r, "misa", x, .66, [(1.1, .2, .03, 0), (1.2, .36, .05, 0)], SILVER, 14)
        rod(r, "krazek", (x, 1.24, .645), (x, 1.26, .645), .28, (AMBER, GREEN, AMBER)[i], 14)
        beam(r, "dysza", (x+.3, 1.75, .65), (x+.04, 1.4, .66), .03, .03, SILVER)
        box(r, "szufla", x, .55, .61, .9, .6, .04, MINT, .03)
    monitor(r, "litho", 1.55, 1.95, .6, .7, .175)
    monitor(r, "m2", 1.55, 1.5, .6, .56, .35)
    label(r, "keys", 1.55, 1.1, .606, .6, .3)
    box(r, "szufla", 1.55, .55, .61, .7, .6, .04, SILVER, .03)
    for i in range(4):
        for j in range(3):
            box(r, "szczelina", -1.5+i*1.0, .4+j*.5, -.605, .7, .06, .02, COAL)
    box(r, "tyl", 0, 1.9, -.61, 3.2, .3, .04, HONEY, .02)
    for i in range(3):
        pipe(r, [(-1.4+i*.3, 2.3, -.3), (-1.4+i*.3, 2.75, -.3), (-1.4+i*.3, 2.75, .2), (-1.4+i*.3, 2.3, .2)], .05, (HONEY, MINT, COBALT)[i], 7)
    for x in (-2, 2):
        skin(r, "x", x, 1.0, .3, 2.1, fill=MINT)


@model(6000, (.45, .2, 1))
def run32_stocker(r):
    # Regał buforowy 2,2 × 2,4 × 0,9: dziewięć gniazd z pojemnikami, z obu stron.
    for x in (-1.06, 1.06):
        box(r, "bok", x, 1.2, 0, .08, 2.4, .9, NAVY, .02)
    for y in (.06, .84, 1.62, 2.38):
        box(r, "polka", 0, y, 0, 2.1, .07, .9, SILVER, .01)
    box(r, "przegroda", 0, 1.2, 0, 2.1, 2.3, .03, COAL)
    rng = random.Random(6)
    for k in SIDES:
        for i in range(3):
            for j in range(3):
                x, y = -.68+i*.68, .1+j*.78
                if rng.random() < .22:
                    box(r, "puste", x, y+.3, k*.03, .3, .06, .02, AMBER)
                    continue
                m = (CREAM, CREAM, HONEY, MINT)[rng.randrange(4)]
                box(r, "pojemnik", x, y+.32, k*.24, .52, .56, .36, m, .03)
                box(r, "okno", x, y+.32, k*.425, .4, .4, .012, COAL)
                for q in range(4):
                    box(r, "plytka", x, y+.2+q*.085, k*.434, .34, .018, .012, (AMBER, SILVER)[q % 2])
                box(r, "dioda", x+.2, y+.61, k*.42, .05, .03, .02, GREEN if rng.random() < .7 else VIOLET)
        hazard(r, -1.0, 1.0, 2.38, k*.456, .07, 0 if k > 0 else pi)
    for x in (-1.1, 1.1):
        skin(r, "x", x, .78, .16, 2.26, rim=HONEY, fill=COBALT, tag="robot" if x < 0 else "crate")


@model(4500, (.45, .25, 1))
def run32_metro(r):
    # Stanowisko pomiarowe: granitowy stół, bramka z okiem, monitor i taboret operatora od +Z.
    box(r, "cokol", 0, .35, 0, 1.7, .7, 1.0, CREAM, .04)
    box(r, "granit", 0, .78, 0, 1.8, .16, 1.1, COAL, .02)
    for k in SIDES:
        box(r, "noga", k*.62, 1.25, -.2, .14, .8, .3, SILVER, .02)
    box(r, "brama", 0, 1.72, -.2, 1.5, .2, .34, CREAM, .04)
    rod(r, "oko", (0, 1.62, -.2), (0, 1.15, -.2), .12, HONEY, 14, .06)
    rod(r, "zar", (0, 1.15, -.2), (0, 1.12, -.2), .055, GREEN, 10)
    rod(r, "krazek", (0, .86, -.2), (0, .885, -.2), .36, SILVER, 20)
    disc_top(r, "disc_b", 0, .888, -.2, .34)
    monitor(r, "eye", -.55, 1.18, .3, .48, .36)
    label(r, "keys", -.05, .862, .42, .44, .2, 0, pi/2)
    box(r, "szufla", 0, .35, .51, 1.3, .4, .03, MINT, .02)
    label(r, "note_b", .55, .4, .53, .22, .22)
    for x in (-.85, .85):
        skin(r, "x", x, .84, .08, .64, fill=MINT)
    skin(r, "z", -.5, 1.56, .08, .64, fill=MINT, cols=2)


# ───────────── trawienie, badanie, cięcie ─────────────

@model(9000, (.35, .35, 1))
def run32_etcher(r):
    # Klaster trawienia: ośmiokąt 3,4 m, sześć komór z fioletowymi wizjerami, szklana kopuła nad obrotnicą (y 1,1).
    prism(r, "cokol", [(1.05*cos(tau*i/8+pi/8), 1.05*sin(tau*i/8+pi/8)) for i in range(8)], "y", 0, 1.0, NAVY)
    prism(r, "rant", [(1.12*cos(tau*i/8+pi/8), 1.12*sin(tau*i/8+pi/8)) for i in range(8)], "y", 1.0, 1.08, HONEY)
    funnel(r, "kopula", [ringpts(0, y, 0, q, "y", 16)[:-1] for y, q in ((1.08, .95), (1.45, .85), (1.7, .55), (1.78, .2))], GLASS)
    rod(r, "szczyt", (0, 1.76, 0), (0, 1.86, 0), .22, HONEY, 12)
    for i in range(6):
        a = tau*i/6
        s, c = sin(a), cos(a)
        deg = a*180/pi
        chunk(r, "komora", (1.35*s, .85, 1.35*c), (.95, 1.5, .8), (0, deg, 0), CREAM)
        chunk(r, "wieko", (1.35*s, 1.66, 1.35*c), (1.0, .14, .86), (0, deg, 0), (HONEY, MINT)[i % 2])
        rod(r, "cewka", (1.35*s, 1.73, 1.35*c), (1.35*s, 2.1, 1.35*c), .28, SILVER, 14)
        rod(r, "zar", (1.35*s, 1.86, 1.35*c), (1.35*s, 1.95, 1.35*c), .295, VIOLET, 14)
        rod(r, "wizjer", (1.74*s, 1.1, 1.74*c), (1.79*s, 1.1, 1.79*c), .22, HONEY, 14)
        rod(r, "plazma", (1.79*s, 1.1, 1.79*c), (1.8*s, 1.1, 1.8*c), .17, VIOLET, 14)
        chunk(r, "noga", (1.4*s, .06, 1.4*c), (.9, .12, .7), (0, deg, 0), COAL)
        wire(r, smooth([(1.35*s, 2.1, 1.35*c), (1.2*s, 2.35, 1.2*c), (.6*s, 2.3, .6*c), (0, 2.05, 0)]), .035, (COBALT, HONEY)[i % 2], 6)
    rod(r, "wezel", (0, 1.86, 0), (0, 2.15, 0), .16, COAL, 10)
    label(r, "s5", 0, .5, 1.76, .34, .34)
    for i in range(1, 6):
        a = tau*i/6
        for q in range(3):
            chunk(r, "zaluzja", (1.76*sin(a), .34+q*.1, 1.76*cos(a)), (.6, .045, .03), (0, a*180/pi, 0), COAL)


@model(1200, (.5, .5, 1))
def run32_platen(r):
    # Obrotnica w kopule: sześć ramion z płytkami, promień 0,75.
    rod(r, "piasta", (0, 0, 0), (0, .22, 0), .13, HONEY, 12)
    for i in range(6):
        a = tau*i/6
        beam(r, "ramie", (0, .12, 0), (.5*sin(a), .12, .5*cos(a)), .07, .03, SILVER)
        rod(r, "krazek", (.55*sin(a), .13, .55*cos(a)), (.55*sin(a), .15, .55*cos(a)), .19, (AMBER, SILVER, VIOLET)[i % 3], 14)


@model(3500, (.4, .15, 1))
def run32_gascab(r):
    # Szafa gazów: trzy butle za szybą, manometry; 1,5 × 2,3 × 0,6, tył z = -0,3.
    box(r, "tyl", 0, 1.15, -.27, 1.5, 2.3, .06, COBALT, .01)
    for k in SIDES:
        box(r, "bok", k*.72, 1.15, 0, .06, 2.3, .6, COBALT, .01)
    for y in (.05, 2.27):
        box(r, "poziom", 0, y, 0, 1.5, .1, .6, COBALT, .01)
    for i, m in enumerate((HONEY, MINT, LILAC)):
        x = -.44+i*.44
        form(r, "butla", x, 0, [(.1, .17, .17, 0), (1.35, .17, .17, 0), (1.55, .08, .08, 0), (1.7, .05, .05, 0)], m, 12)
        dial(r, x, 1.85, .1, .08)
        pipe(r, [(x, 1.68, 0), (x, 2.05, 0), (.6, 2.1, 0)], .02, SILVER, 6)
    box(r, "rama", 0, 1.15, .29, .07, 2.1, .04, SILVER)
    box(r, "szyba", 0, 1.15, .28, 1.38, 2.08, .012, GLASS)
    label(r, "acid", -.36, .5, .295, .5, .25)
    skin(r, "z", -.3, 1.4, .14, 2.18, fill=NAVY, tag="acid", cols=2)
    for x in (-.75, .75):
        skin(r, "x", x, .5, .14, 2.18, fill=NAVY)


@model(6500, (.4, .15, 1))
def run32_scope(r):
    # Mikroskop elektronowy 1,8 × 3,5 × 1,4: kolumna, komora z oknem, stolik i siedzisko operatora obok.
    box(r, "stol", 0, .45, 0, 1.9, .9, 1.4, CREAM, .05)
    box(r, "blat", 0, .94, 0, 2.0, .1, 1.5, COAL, .02)
    box(r, "komora", 0, 1.3, -.1, 1.0, .62, .9, SILVER, .05)
    rod(r, "okno", (0, 1.3, .35), (0, 1.3, .39), .2, HONEY, 16)
    rod(r, "zar", (0, 1.3, .39), (0, 1.3, .4), .15, BLUE, 16)
    form(r, "kolumna", 0, -.1, [(1.6, .34, .34, 0), (1.9, .34, .34, 0), (1.92, .24, .24, 0), (2.5, .24, .24, 0), (2.52, .3, .3, 0), (3.0, .3, .3, 0), (3.2, .18, .18, 0), (3.5, .1, .1, 0)], CREAM, 18)
    for y, q in ((1.74, .355), (2.1, .26), (2.3, .26), (2.75, .32)):
        rod(r, "obrecz", (0, y, -.1), (0, y+.08, -.1), q, HONEY, 18)
    rod(r, "swit", (0, 2.62, -.1), (0, 2.68, -.1), .315, BLUE, 18)
    for k in SIDES:
        pipe(r, smooth([(k*.2, 2.9, -.2), (k*.6, 2.7, -.45), (k*.7, 1.8, -.6), (k*.6, 1.0, -.6)]), .045, (LILAC, COBALT)[k > 0], 7)
    monitor(r, "eye", .72, 1.4, .3, .42, .315)
    label(r, "keys", .62, .994, .52, .44, .2, 0, pi/2)
    label(r, "note_b", -.72, 1.12, .3, .24, .24)
    box(r, "kanapka", -.62, 1.03, .45, .26, .05, .2, HONEY, .015)
    box(r, "ser", -.62, 1.065, .45, .28, .02, .21, CREAM)
    box(r, "kanapka", -.62, 1.1, .45, .25, .05, .19, HONEY, .015)
    label(r, "s6", 0, .5, .71, .42, .42)
    for x in (-.95, .95):
        skin(r, "x", x, 1.2, .1, .82, fill=MINT)
    skin(r, "z", -.7, 1.7, .1, .82, fill=LILAC, cols=2)


@model(6000, (.45, .25, 1))
def run32_dicer(r):
    # Cięcie na układy: 2,6 × 4,0 × 1,8; od góry wpada kolej (od -X, oś z 0), z boku +X wychodzi taśma (y 0,9).
    box(r, "korpus", 0, .42, 0, 2.6, .84, 1.8, CREAM, .05)
    box(r, "tyl", 0, 1.7, -.72, 2.6, 1.8, .36, CREAM, .04)
    for k in SIDES:
        box(r, "czolo", -1.12, 1.7, k*.62, .36, 1.8, .56, CREAM, .04)
        box(r, "wieza", 0, 3.3, k*.7, 2.6, 1.4, .4, CREAM, .04)
    box(r, "wierzch", 0, 2.55, 0, 2.6, .14, 1.8, HONEY, .03)
    box(r, "dach", 0, 3.95, 0, 2.6, .1, 1.8, NAVY)
    box(r, "zaslona", .9, 3.3, 0, .1, 1.3, 1.0, COAL)
    box(r, "blat", 0, .87, .1, 2.2, .05, 1.2, SILVER)
    rod(r, "uchwyt", (-.2, .9, .15), (-.2, .93, .15), .5, COAL, 20)
    disc_top(r, "disc_a", -.2, .936, .15, .46)
    box(r, "szyba", .1, 1.7, .88, 2.0, 1.5, .02, GLASS)
    box(r, "swiatlo", .1, 2.44, .6, 1.8, .04, .1, WHITE)
    monitor(r, "yield", -.45, 3.3, .9, 1.4, .7)
    label(r, "s6", .7, 3.3, .91, .6, .6)
    hazard(r, -1.25, 1.25, .76, .91, .1)
    skin(r, "z", -.9, 2.5, .12, .78, fill=MINT, cols=3)
    skin(r, "z", -.9, 2.5, .96, 2.44, fill=SILVER, tag="robot", cols=3)
    skin(r, "z", -.9, 2.5, 2.7, 3.86, fill=MINT, cols=2)


@model(500, (.5, .2, 1))
def run32_blade(r):
    # Głowica tarczy diamentowej, początek na osi tarczy.
    rod(r, "tarcza", (0, 0, -.012), (0, 0, .012), .28, SILVER, 22)
    rod(r, "piasta", (0, 0, -.05), (0, 0, .05), .09, HONEY, 12)
    box(r, "oslona", 0, .22, 0, .5, .24, .14, CREAM, .03)
    box(r, "ramie", 0, .6, 0, .14, .6, .14, COAL)


# ───────────── montaż, test, pakowanie ─────────────

@model(3500, (.5, .25, 1))
def run32_oven(r):
    # Piec tunelowy nad taśmą, 2,4 m wzdłuż Z: prześwit |x| < 0,46, y 0,86–1,3.
    for k in SIDES:
        box(r, "sciana", k*.62, .85, 0, .28, 1.7, 2.4, CREAM, .04)
        box(r, "listwa", k*.775, 1.2, 0, .03, .1, 2.2, HONEY)
        for i in range(4):
            box(r, "okno", k*.765, .8, -.9+i*.6, .02, .3, .4, AMBER)
            box(r, "ramka", k*.77, .63, -.9+i*.6, .03, .04, .46, COAL)
    prism(r, "strop", [(-.76, 1.3), (.76, 1.3), (.76, 1.55), (.5, 1.82), (-.5, 1.82), (-.76, 1.55)], "z", -1.2, 1.2, CREAM)
    box(r, "grzebien", 0, 1.84, 0, .9, .08, 2.0, NAVY)
    for i in range(5):
        box(r, "zebro", 0, 1.9, -.8+i*.4, .8, .08, .06, SILVER)
    for z in (-1.2, 1.2):
        box(r, "zar", 0, 1.29, z*.99, .8, .04, .03, AMBER)
        box(r, "rama", 0, 1.42, z, 1.0, .14, .06, HONEY, .02)
    for z in (-.6, .6):
        rod(r, "komin", (0, 1.7, z), (0, 2.6, z), .14, SILVER, 12)
        rod(r, "kaptur", (0, 2.5, z), (0, 2.62, z), .2, COAL, 12)
    label(r, "steam", -.78, 1.45, 0, .5, .25, -pi/2)
    label(r, "steam", .78, 1.45, 0, .5, .25, pi/2)


@model(3500, (.5, .2, 1))
def run32_press(r):
    # Prasa radiatorów nad taśmą (oś taśmy Z): prześwit |x| < 0,5; głowica jeździ osobno, y 1,2–2,0.
    for k in SIDES:
        box(r, "slup", k*.72, 1.5, 0, .34, 3.0, .9, COBALT, .04)
        box(r, "pas", k*.72, 1.1, 0, .36, .12, .92, HONEY)
        rod(r, "tlok", (k*.42, 1.6, -.2), (k*.42, 2.7, -.2), .05, SILVER, 9)
        hazard(r, k*.72-.16, k*.72+.16, .6, .456, .1)
    box(r, "belka", 0, 2.95, 0, 1.9, .6, 1.0, COBALT, .05)
    box(r, "naped", 0, 3.4, 0, .8, .4, .7, CREAM, .05)
    label(r, "logo", 0, 2.95, .506, .9, .45)
    label(r, "logo", 0, 2.95, -.506, .9, .45, pi)
    box(r, "spod", 0, .74, 0, 1.1, .1, .9, COAL)
    for k in SIDES:
        rod(r, "lampa", (k*.8, 3.25, 0), (k*.8, 3.45, 0), .07, AMBER, 10)


@model(500, (.5, .2, 1))
def run32_presshead(r):
    # Głowica prasy, spód y 0.
    box(r, "stopa", 0, .06, 0, .7, .12, .56, SILVER, .02)
    box(r, "blok", 0, .3, 0, .82, .36, .64, HONEY, .03)
    for i in range(3):
        box(r, "x", -.24+i*.24, .3, .325, .1, .24, .012, COAL)
    rod(r, "sworzen", (0, .48, 0), (0, 1.3, 0), .12, SILVER, 12)


@model(1600, (.5, .15, 1))
def run32_fence(r):
    # Panel wygrodzenia robota 2 × 2 m, słupki na końcach.
    for x in (-.97, .97):
        box(r, "slupek", x, 1.02, 0, .06, 2.04, .06, HONEY, .008)
        box(r, "stopa", x, .02, 0, .16, .04, .2, COAL)
    for y in (.22, 1.98):
        box(r, "rygiel", 0, y, 0, 1.9, .05, .04, COAL)
    for i in range(12):
        rod(r, "pret", (-.87+i*.158, .24, 0), (-.87+i*.158, 1.96, 0), .009, SILVER, 4)
    for y in (.66, 1.1, 1.54):
        rod(r, "poziom", (-.95, y, 0), (.95, y, 0), .009, SILVER, 4)
    label(r, "robot", 0, 1.42, .02, .5, .25)
    label(r, "robot", 0, 1.42, -.02, .5, .25, pi)


@model(3500, (.45, .2, 1))
def run32_reels(r):
    # Stojak szpul z elementami: dwa rzędy barwnych krążków, 1,8 × 1,9 × 0,7.
    for k in SIDES:
        prism(r, "stojak", [(-.35, 0), (.35, 0), (.1, 1.9), (-.1, 1.9)], "x", *sorted((k*.86, k*.92)), COAL)
    for j, y in enumerate((.55, 1.25)):
        rod(r, "os", (-.88, y, 0), (.88, y, 0), .025, SILVER, 7)
        for i in range(8):
            x = -.72+i*.205
            m = (HONEY, MINT, LILAC, COBALT, CREAM)[(i*3+j) % 5]
            for q in (-.055, .055):
                rod(r, "szpula", (x+q-.008, y, 0), (x+q+.008, y, 0), .29, m, 16)
            rod(r, "tasma", (x-.05, y, 0), (x+.05, y, 0), .2, COAL, 12)
    box(r, "daszek", 0, 1.93, 0, 1.9, .06, .4, HONEY, .01)


@model(8000, (.45, .15, 1))
def run32_tester(r):
    # Wieża testów: wlot taśmy od -X (y 0,9), 2,4 × 3,6 × 2,4, na ścianach szuflady z płytami i ekrany pytań.
    box(r, "korpus", .2, 1.8, 0, 2.0, 3.6, 2.3, CREAM, .06)
    for k in SIDES:
        box(r, "ucho", -1.0, 1.8, k*.86, .5, 3.6, .6, CREAM, .05)
    box(r, "nadproze", -1.0, 2.6, 0, .5, 2.0, 1.3, CREAM, .04)
    box(r, "gardziel", -.82, 1.2, 0, .1, 1.0, 1.2, COAL)
    box(r, "zar", -1.2, 1.56, 0, .06, .05, 1.1, GREEN)
    box(r, "pas", 0, 3.3, 0, 2.5, .14, 2.36, HONEY, .02)
    for k in SIDES:
        yaw = 0 if k > 0 else pi
        for i in range(3):
            for j in range(5):
                x, y = -.45+i*.62, .4+j*.42
                box(r, "szuflada", x, y, k*1.16, .56, .36, .04, (MINT, CREAM, SILVER)[(i+j) % 3], .02)
                box(r, "raczka", x, y+.08, k*1.2, .3, .03, .03, COAL)
                box(r, "dioda", x-.2, y-.1, k*1.185, .06, .04, .02, (GREEN, GREEN, AMBER)[(i*2+j) % 3])
        monitor(r, "test", .45, 2.75, k*1.15, .76, .57, yaw)
        label(r, "s8", -.45, 2.75, k*1.16, .56, .56, yaw)
    for i in range(3):
        monitor(r, "m%d" % (i*2+1), 1.2, 2.6, -.7+i*.7, .5, .31, pi/2)
        box(r, "kratka", 1.21, 1.0, -.7+i*.7, .03, 1.2, .5, COAL)


@model(700, (.5, .3, 1))
def run32_drawer(r):
    # Wysuwana szuflada testera z płytą, front +Z, początek na licu.
    box(r, "front", 0, 0, 0, .56, .36, .05, HONEY, .02)
    box(r, "raczka", 0, .08, .045, .3, .03, .03, COAL)
    box(r, "dno", 0, -.12, -.42, .5, .03, .8, SILVER)
    box(r, "laminat", 0, -.09, -.4, .44, .02, .62, "mat_run32_mint")
    flat(r, "board", 0, -.078, -.4, .6, .42, pi/2)


@model(2600, (.5, .35, 1))
def run32_rejects(r):
    # Kosz odrzutów: połamane płyty i układy z wyrokiem „do czajników”.
    for k in SIDES:
        box(r, "bok", k*.58, .5, 0, .06, .9, .9, MINT, .01)
        box(r, "czolo", 0, .5, k*.45, 1.2, .9, .06, MINT, .01)
    box(r, "rant", 0, .96, .46, 1.26, .06, .1, HONEY)
    box(r, "rant", 0, .96, -.46, 1.26, .06, .1, HONEY)
    box(r, "wypelnienie", 0, .74, 0, 1.1, .08, .84, COAL)
    rng = random.Random(9)
    for i in range(22):
        chunk(r, "odrzut", ((rng.random()-.5)*.95, .82+rng.random()*.16, (rng.random()-.5)*.7), (.2+rng.random()*.2, .02, .14+rng.random()*.14), (rng.random()*50-25, rng.random()*180, rng.random()*50-25), ("mat_run32_mint", NAVY, SILVER, HONEY)[i % 4])
    label(r, "bin", 0, .5, .485, .8, .4)
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "kolko", (kx*.5-.03, .06, kz*.36), (kx*.5+.03, .06, kz*.36), .06, COAL, 9)
    for x in (-.61, .61):
        skin(r, "x", x, .78, .12, .86, rim=HONEY, fill=CREAM)


@model(6000, (.45, .2, 1))
def run32_packer(r):
    # Pakowarka 3,0 × 3,2 × 2,6: skrzynie wyjeżdżają ku +X (taśma y 0,6, prześwit 1,5 m), z boku rolki folii.
    box(r, "tyl", -1.2, 1.6, 0, .6, 3.2, 2.6, COBALT, .05)
    for k in SIDES:
        box(r, "bok", .2, 1.6, k*1.04, 2.3, 3.2, .52, CREAM, .05)
        for i, m in enumerate((HONEY, LILAC, MINT)):
            x = -.5+i*.62
            rod(r, "rolka", (x, 2.3, k*1.3), (x, 2.3, k*1.42), .26, m, 16)
            rod(r, "os", (x, 2.3, k*1.42), (x, 2.3, k*1.46), .06, COAL, 8)
        yaw = 0 if k > 0 else pi
        monitor(r, "pack", -.35, 1.35, k*1.3, .72, .54, yaw)
        label(r, "s9", .75, 1.35, k*1.31, .54, .54, yaw)
        hazard(r, -.9, 1.3, .4, k*1.306, .14, yaw)
    box(r, "wierzch", .2, 2.75, 0, 2.3, .9, 1.7, CREAM, .05)
    box(r, "pas", .2, 3.1, 0, 2.36, .12, 2.62, HONEY, .02)
    box(r, "wnetrze", -.85, 1.4, 0, .1, 1.7, 1.5, COAL)
    box(r, "tor", .2, .28, 0, 2.3, .56, 1.5, COAL)
    for i in range(7):
        box(r, "frędzel", 1.3, 1.98, -.68+i*.227, .015, .62, .2, LILAC)
    box(r, "zar", 1.32, 2.33, 0, .04, .05, 1.4, AMBER)
    skin(r, "x", -1.5, 2.4, .12, 3.08, rim=HONEY, fill=NAVY, tag="crate", cols=3)


@model(3000, (.5, .25, 1))
def run32_pallet(r):
    # Paleta czterech skrzyń, jedna otwarta z wiórami; 2,2 × 2,0 × 1,2.
    box(r, "paleta", 0, .08, 0, 2.3, .16, 1.25, PINE, .01)
    for i, (x, y, m) in enumerate(((-.56, .16, CREAM), (.56, .16, CREAM), (-.5, 1.04, HONEY))):
        box(r, "skrzynia", x, y+.43, 0, 1.02, .86, 1.05, m, .03)
        for k in SIDES:
            label(r, ("crate", "crate_r")[i == 1], x, y+.45, k*.531, .7, .35, 0 if k > 0 else pi)
            box(r, "tasma", x, y+.74, k*.53, 1.0, .05, .012, COBALT)
            box(r, "tasma", x+k*.515, y+.74, 0, .012, .05, 1.03, COBALT)
            for z in (-.44, .44):
                box(r, "listwa", x+k*.518, y+.43, z, .02, .8, .1, WALNUT)
            if i == 2 or (k > 0) == (x > 0):
                label(r, ("crate", "crate_r")[i == 1], x+k*.521, y+.42, 0, .66, .33, k*pi/2)
    rng = random.Random(2)
    box(r, "wieko", .72, 1.1, .1, .9, .05, .8, WALNUT)
    for i in range(12):
        a = rng.random()*tau
        wire(r, [(.6+.3*cos(a), 1.13, .3*sin(a)), (.6+.34*cos(a+.5), 1.24, .34*sin(a+.5)), (.6+.3*cos(a+1), 1.14, .3*sin(a+1))], .014, HONEY, 4)


@model(7000, (.5, .25, 1))
def run32_truck(r):
    # Naczepa tyłem do rampy (otwarta ku +Z), 2,9 × 3,9 × 6: w środku rolki i ściana skrzyń, środkowa to koniec taśmy.
    for k in SIDES:
        box(r, "bok", k*1.4, 2.25, -3, .1, 3.0, 6, COBALT, .02)
        for i in range(7):
            box(r, "wrega", k*1.33, 2.2, -.5-i*.7, .05, 2.9, .09, SILVER)
        for y in (1.1, 2.9):
            box(r, "listwa", k*1.32, y, -2.4, .05, .1, 4.4, HONEY)
        for i in range(8):
            box(r, "zebro", k*1.47, 2.25, -.4-i*.75, .05, 2.8, .08, SILVER)
        box(r, "drzwi", k*2.05, 2.25, .12, 1.2, 2.9, .1, COBALT, .02)
        label(r, "logo", k*2.05, 2.5, .175, .9, .45)
        rod(r, "rygiel", (k*2.3, .9, .19), (k*2.3, 3.6, .19), .025, SILVER, 6)
        box(r, "pas", k*1.41, 2.2, -3, .16, .3, 5.8, HONEY)
        for z in (-1.4, -2.7):
            rod(r, "kolo", (k*1.46, .45, z), (k*1.76, .45, z), .45, COAL, 18)
            rod(r, "felga", (k*1.76, .45, z), (k*1.78, .45, z), .22, SILVER, 12)
        prism(r, "blotnik", [(-3.3, .95), (-3.15, 1.05), (-.95, 1.05), (-.8, .95)], "x", *sorted((k*1.46, k*1.8)), COAL)
    box(r, "dach", 0, 3.8, -3, 2.9, .12, 6, COBALT, .02)
    box(r, "podloga", 0, .42, -3, 2.8, .3, 6, COAL)
    box(r, "rama", 0, 3.72, 0, 2.9, .2, .14, HONEY)
    box(r, "tyl", 0, 2.2, -5.95, 2.8, 3.1, .1, NAVY)
    box(r, "swiatlo", 0, 3.7, -1.6, .1, .04, 2.4, WHITE)
    for z in range(9):
        rod(r, "rolka", (-.55, .575, -.3-z*.45), (.55, .575, -.3-z*.45), .03, SILVER, 6)
    for x in (-.93, .93):
        for y in (.57, 1.72):
            box(r, "ladunek", x, y+.56, -5.2, .72, 1.12, 1.2, CREAM, .03)
            label(r, "crate", x, y+.6, -4.595, .6, .3)
    box(r, "ladunek", 0, 2.45, -5.2, 1.08, 1.12, 1.2, CREAM, .03)
    label(r, "crate", 0, 2.5, -4.595, .8, .4)


@model(3500, (.5, .3, 1))
def run32_cart(r):
    # Wózek międzyoperacyjny 1,3 × 1,35 × 0,75: dwie półki, pojemniki, kaseta płytek i zapomniany kubek.
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "kolko", (kx*.52, .07, kz*.28-.03), (kx*.52, .07, kz*.28+.03), .07, COAL, 10)
            box(r, "slupek", kx*.6, .56, kz*.32, .05, .86, .05, SILVER)
    for y in (.2, .62, 1.0):
        box(r, "polka", 0, y, 0, 1.26, .05, .72, SILVER if y < 1 else CREAM, .01)
    pipe(r, [(.62, 1.0, -.28), (.76, 1.12, -.28), (.76, 1.12, .28), (.62, 1.0, .28)], .022, HONEY, 6)
    for x, y, m in ((-.32, .225, HONEY), (.28, .225, MINT), (.0, .645, LILAC)):
        box(r, "pojemnik", x, y+.16, 0, .48, .32, .5, m, .03)
        for k in SIDES:
            for q in range(3):
                box(r, "szczelina", x, y+.09+q*.07, k*.255, .34, .02, .012, COAL)
    box(r, "kaseta", -.28, 1.12, 0, .5, .2, .42, NAVY, .02)
    for q in range(7):
        rod(r, "plytka", (-.46+q*.06, 1.2, 0), (-.45+q*.06, 1.2, 0), .16, (SILVER, AMBER, SILVER)[q % 3], 14)
    form(r, "kubek", .3, .16, [(1.025, .045, .045, 0), (1.13, .05, .05, 0)], HONEY, 10)
    label(r, "tray", .24, 1.03, -.1, .4, .2, 0, pi/2)
    for k in SIDES:
        label(r, "arrows", 0, .2, k*.364, 1.0, .05, 0 if k > 0 else pi)


@model(1500, (.45, .3, 1))
def run32_barrier(r):
    # Barierka strefy światła 1,9 × 1,05: dwa słupki, dwie taśmy i tabliczka „nie stój”.
    for x in (-.88, .88):
        rod(r, "stopa", (x, 0, 0), (x, .05, 0), .17, COAL, 14)
        rod(r, "slupek", (x, .05, 0), (x, .98, 0), .035, HONEY, 10)
        ball(r, "galka", x, 1.0, 0, .055, HONEY, 8, 5)
    for y in (.52, .86):
        box(r, "tasma", 0, y, 0, 1.72, .07, .02, NAVY)
        for k in SIDES:
            hazard(r, -.84, .84, y, k*.013, .055, 0 if k > 0 else pi)
    box(r, "tabliczka", 0, .69, 0, .44, .24, .03, COAL)
    for k in SIDES:
        label(r, "floor4", 0, .69, k*.019, .4, .2, 0 if k > 0 else pi)


@model(3000, (.45, .3, 1))
def run32_toolbox(r):
    # Wózek serwisowy 1,1 × 1,15 × 0,6: szuflady, jedna otwarta, imadło, klucze i zapasowa dłoń ramienia nr 4.
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "kolko", (kx*.42, .08, kz*.2-.03), (kx*.42, .08, kz*.2+.03), .08, COAL, 10)
    box(r, "korpus", 0, .55, 0, 1.06, .78, .56, COBALT, .03)
    box(r, "blat", 0, .97, 0, 1.1, .06, .6, HONEY, .015)
    for j in range(4):
        out = .2 if j == 2 else 0
        y = .28+j*.17
        box(r, "szuflada", 0, y, .27+out/2, .94, .14, .04+out, SILVER if out else CREAM, .01)
        box(r, "raczka", 0, y+.02, .3+out, .6, .025, .03, COAL)
    for i in range(5):
        rod(r, "klucz", (-.36+i*.16, .7, .42), (-.3+i*.16, .7, .3), .02, COAL, 6)
    box(r, "imadlo", -.36, 1.08, .05, .18, .16, .26, NAVY, .02)
    rod(r, "sruba", (-.36, 1.08, .18), (-.36, 1.08, .32), .022, SILVER, 8)
    box(r, "dlon", .2, 1.05, 0, .16, .1, .16, HONEY, .02)
    for a in (-.6, 0, .6):
        beam(r, "palec", (.28, 1.05, a*.12), (.46, 1.12, a*.3), .035, .035, COAL)
        beam(r, "palec", (.46, 1.12, a*.3), (.52, 1.02, a*.34), .03, .03, COAL)
    label(r, "robot", .2, 1.004, .2, .3, .15, 0, pi/2)
    skin(r, "z", -.28, .96, .24, .86, fill=NAVY, cols=2)


if __name__ == "__main__":
    main("run32")
