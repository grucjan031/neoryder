"""run31 „Wieszcz”: centrum danych modelu językowego Kurogane Arms (rdzeń, szafy, chłodzenie, zasilanie, pokoje ludzi).
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run31_wieszcz.py -- [--only run31_core] [--no-preview]
Pola ekranów i naklejek pochodzą z tools/textures/run31.py.
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403
from map_kit import ba  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/"textures"))
import bmesh  # noqa: E402
from run31 import CELLS, LABELS, LS, ROWS, S as ATLAS  # noqa: E402

IVORY, GRAPH, SAGE = "mat_run31_ivory", "mat_run31_graphite", "mat_run31_sage"
OCHRE, PLUM, ROYAL = "mat_run31_ochre", "mat_run31_plum", "mat_run31_royal"
CONC, FLOOR, DECK = "mat_run31_concrete", "mat_run31_floor", "mat_run31_deck"
STEEL, INK, WALNUT, PINE = "mat_mtr_steel", "mat_vlt_dark", "mat_res_dark_walnut", "mat_run6_plank"
COPPER, CREAM = "mat_run30_copper", "mat_run30_cream"
SCREEN, WORDS, TOKENS, LEDS, LABEL = "mat_screen_run31", "mat_screen_run31_words", "mat_screen_run31_tokens", "mat_screen_run31_leds", "mat_label_run31"
for _m, _c in ((SCREEN, (1, 1, 1, 1)), (WORDS, (.6, .5, 1, 1)), (TOKENS, (.5, .35, 1, 1)), (LEDS, (.3, .9, .3, 1)), (LABEL, (.9, .85, .7, 1))):
    ba.PALETTE[_m] = (_c, .45)
H = 3.6
CABLES = (OCHRE, SAGE, PLUM, ROYAL, IVORY)


# ───────────── pomocnicze ─────────────

def quad(r, corners, uvs, mat, name="ekran"):
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap")
    face = bm.faces.new([bm.verts.new(ba._city_point(c)) for c in corners])
    for loop, uv in zip(face.loops, uvs):
        loop[layer].uv = uv
    return ba.mesh_object(name, bm, mat, parent=r)


def plane(x, y, z, w, h, yaw=0, tilt=0):
    """Narożniki prostokąta licem ku +Z obróconego o `yaw`; `tilt` > 0 patrzy w górę."""
    ca, sa, ct, st = cos(yaw), sin(yaw), cos(tilt), sin(tilt)
    out = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        u, v, q = sx*w/2, sy*h/2*ct, -sy*h/2*st
        out.append((x+u*ca+q*sa, y+v, z-u*sa+q*ca))
    return out


def atlas_uv(cell, size):
    cx, cy, cw, ch = cell
    return [((cx+cw*u)/size, 1-(cy+ch*v)/size) for u, v in ((0, 1), (1, 1), (1, 0), (0, 0))]


def screen(r, cell, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(CELLS[cell], ATLAS), SCREEN)


def label(r, cell, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(LABELS[cell], LS), LABEL, "naklejka")


def flat_label(r, cell, x, y, z, w, d, yaw=0):
    return label(r, cell, x, y, z, w, d, yaw, pi/2)


def leds(r, x, y, z, w, h, rng, yaw=0, pitch=.024):
    """Pole diod: `pitch` metra na diodę, przypadkowy wycinek tekstury 32 × 32."""
    nu, nv = max(1, round(w/pitch)), max(1, round(h/pitch))
    a, b = rng.randrange(32)/32, rng.randrange(32)/32
    u, v = nu/32, nv/32
    return quad(r, plane(x, y, z, w, h, yaw), ((a, b), (a+u, b), (a+u, b+v), (a, b+v)), LEDS, "diody")


def monitor(r, cell, x, y, z, w, h, rim=GRAPH, d=.05):
    """Ekran ku +Z w obudowie; `z` = tył obudowy."""
    box(r, "obudowa", x, y, z+d/2, w+.08, h+.08, d, rim, .012)
    screen(r, cell, x, y, z+d+.004, w, h)


def halo(r, x, y, z, rad, mat, thick=.022, n=36, axis="y"):
    wire(r, ringpts(x, y, z, rad, axis, n), thick, mat, 6)


def ball(r, name, x, y, z, rad, mat, seg=12, rows=7):
    form(r, name, x, z, [(y-rad*cos(a), max(.004, rad*sin(a)), max(.004, rad*sin(a)), 0) for a in (pi*i/rows for i in range(rows+1))], mat, seg)


def loom(r, pts, rad=.018, n=3, mats=CABLES, spread=.045, along=(1, 0, 0)):
    """Wiązka równoległych przewodów."""
    for i in range(n):
        q = (i-(n-1)/2)*spread
        wire(r, [tuple(p[k]+along[k]*q for k in range(3)) for p in pts], rad, mats[i % len(mats)], 5)


def tray(r, x0, x1, y, z, w=.4, seed=1):
    """Drabinka kablowa wzdłuż X z luźno ułożonymi przewodami."""
    rng = random.Random(seed)
    for k in SIDES:
        box(r, "podluznica", (x0+x1)/2, y, z+k*w/2, x1-x0, .07, .025, OCHRE)
    n = max(2, round((x1-x0)/.5))
    for i in range(n+1):
        box(r, "szczebel", x0+(x1-x0)*i/n*.98+.01, y-.02, z, .03, .02, w, OCHRE)
    m = 6
    for i in range(m):
        q = z-w*.38+w*.76*i/(m-1)
        wire(r, [(x0+(x1-x0)*j/6, y+.022+.012*rng.random(), q+(rng.random()-.5)*.03*(j not in (0, 6))) for j in range(7)], .021, CABLES[i % 5], 5)


def smooth(points, steps=4):
    """Krzywa Catmulla-Roma przez punkty: kable bez kantów."""
    p = [points[0], *points, points[-1]]
    out = []
    for i in range(1, len(p)-2):
        for j in range(steps):
            t = j/steps
            out.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) for a, b, c, d in zip(*p[i-1:i+3])))
    return [*out, points[-1]]


def funnel(r, name, rings, mat):
    """Powłoka między pierścieniami bez denek (lejki tub)."""
    bm = bmesh.new()
    rows = [[bm.verts.new(ba._city_point(p)) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    return ba.mesh_object(name, bm, mat, parent=r)


def quoted(r, x, y, z, s, mat, gap=1.0, d=.05):
    """Znak Wieszcza „ ” jako bryła licem ku +Z; `s` wysokość znaku."""
    def mark(cx, cy):
        for i in (0, 1):
            q = cx+i*s*.44
            prism(r, "cudzyslow", [(q, cy), (q, cy-s*.36), (q+s*.12, cy-s*.36), (q-s*.02, cy-s*.72), (q+s*.1, cy-s*.78), (q+s*.3, cy-s*.4), (q+s*.3, cy)], "z", z, z+d, mat)
    mark(x-s*(.62+gap*.5), y-s*.1)
    mark(x+s*(-.12+gap*.5), y+s*.62)


def named(name, budget, view, build):
    build.__name__ = name
    model(budget, view)(build)


# ───────────── architektura ─────────────

def wallmod(kind):
    def build(r):
        # Moduł 3 × 3,6 m, tył z = 0; lamperia i pas z materiału ściany zostają widoczne między bryłami.
        rng = random.Random(kind)
        box(r, "cokol", 0, .08, .05, 3, .16, .1, GRAPH)
        box(r, "gzyms", 0, 3.5, .05, 3, .2, .1, GRAPH)
        box(r, "pas", 0, 1.3, .03, 3, .12, .06, OCHRE, .008)
        for x in (-1.44, 1.44):
            box(r, "pilaster", x, 1.8, .06, .12, 3.24, .12, IVORY, .012)
            for y in (.5, 2.0, 3.1):
                rod(r, "nit", (x, y, .12), (x, y, .128), .018, STEEL, 6)
        if kind == "panel":
            for x in (-.72, .72):
                box(r, "kaseta", x, 2.4, .045, 1.18, 1.6, .05, IVORY, .02)
                for i in range(7):
                    box(r, "zaluzja", x, 1.86+i*.18, .078, 1.0, .05, .03, SAGE)
            box(r, "swiatlo", 0, 3.3, .07, 2.6, .05, .05, WHITE)
        elif kind == "duct":
            box(r, "kanal", -.55, 2.4, .13, .8, 2.0, .24, STEEL, .02)
            for y in (1.7, 2.4, 3.1):
                box(r, "kolnierz", -.55, y, .13, .88, .05, .3, GRAPH)
            for i in range(5):
                box(r, "kratka", -.55, 1.95+i*.06, .255, .6, .03, .02, INK)
            for i in range(4):
                x = .35+i*.13
                rod(r, "peszel", (x, 1.4, .09), (x, 3.42, .09), .035, CABLES[i], 7)
            for y in (1.8, 2.9):
                box(r, "uchwyt", .55, y, .09, .62, .06, .1, GRAPH)
            box(r, "puszka", 1.12, 2.3, .09, .36, .5, .14, SAGE, .02)
            leds(r, 1.12, 2.4, .165, .26, .1, rng)
            label(r, "volt", 1.12, 2.2, .165, .28, .14)
        elif kind == "screen":
            monitor(r, "bars", 0, 2.55, .05, 1.76, .33, GRAPH)
            monitor(r, "list", 0, 2.1, .05, 1.76, .22, GRAPH)
            for k in SIDES:
                box(r, "glosnik", k*1.18, 2.35, .09, .26, .72, .12, GRAPH, .02)
                for i in range(6):
                    box(r, "szczelina", k*1.18, 2.08+i*.11, .152, .18, .03, .01, INK)
                rod(r, "przewod", (k*.7, 2.8, .08), (k*.7, 3.4, .08), .02, OCHRE, 6)
            box(r, "swiatlo", 0, 3.3, .07, 2.6, .05, .05, WHITE)
        else:
            # Betonowe żebra z oświetloną szczeliną.
            for x in (-.95, -.48, 0, .48, .95):
                prism(r, "zebro", [(x-.13, 0), (x+.13, 0), (x+.07, .12), (x-.07, .12)], "y", 1.42, 3.3, CONC)
            box(r, "polka", 0, 3.34, .09, 2.7, .06, .18, GRAPH)
            box(r, "swiatlo", 0, 3.3, .13, 2.6, .025, .06, AMBER)
    return build


for _k in ("rib", "panel", "duct", "screen"):
    named("run31_wall_"+_k, 4000, (.4, .1, 1), wallmod(_k))


def officemod(kind):
    def build(r):
        # Ściana pokojów dla ludzi: śliwkowe lamele, półka, drobiazgi.
        box(r, "cokol", 0, .07, .04, 3, .14, .08, WALNUT)
        box(r, "listwa", 0, 1.12, .035, 3, .06, .07, WALNUT, .008)
        box(r, "gzyms", 0, 3.5, .05, 3, .2, .1, PLUM)
        for x in (-1.44, 1.44):
            box(r, "pilaster", x, 1.8, .05, .12, 3.24, .1, PLUM, .012)
        if kind == "shelf":
            for y, w in ((1.75, 2.2), (2.45, 1.7)):
                box(r, "polka", 0, y, .16, w, .05, .3, WALNUT, .008)
                for k in SIDES:
                    beam(r, "wspornik", (k*(w/2-.15), y-.03, .02), (k*(w/2-.15), y-.03, .28), .03, .05, OCHRE)
            rng = random.Random(3)
            x = -.95
            while x < .4:
                h, w = .2+rng.random()*.14, .04+rng.random()*.05
                box(r, "segregator", x, 1.775+h/2, .16, w, h, .2, CABLES[rng.randrange(5)], .004)
                x += w+.008
            form(r, "doniczka", .8, .16, [(1.775, .07, .07, 0), (1.93, .1, .1, 0)], OCHRE, 10)
            for i in range(9):
                a = tau*i/9
                wire(r, [(.8, 1.92, .16), (.8+.12*cos(a), 2.12, .16+.09*sin(a)), (.8+.24*cos(a), 2.05+.06*(i % 3), .17+.12*sin(a))], .016, SAGE, 4)
            form(r, "kubek", -.5, .16, [(2.475, .045, .045, 0), (2.58, .05, .05, 0)], ROYAL, 10)
            box(r, "radio", .2, 2.58, .16, .4, .2, .16, SAGE, .03)
            rod(r, "galka", (.32, 2.58, .24), (.32, 2.58, .26), .03, OCHRE, 10)
            wire(r, [(.05, 2.68, .16), (-.1, 3.0, .16)], .006, STEEL, 4)
        else:
            # Tablica z karteczkami.
            box(r, "tablica", 0, 2.2, .04, 2.1, 1.3, .05, WALNUT, .01)
            box(r, "korek", 0, 2.2, .068, 1.98, 1.18, .02, "mat_blm_pine" if "mat_blm_pine" in ba.PALETTE else PINE)
            for i, (c, x, y) in enumerate((("note_a", -.68, 2.42), ("note_b", -.16, 2.5), ("note_c", .4, 2.36), ("note_d", .72, 2.02), ("good", -.3, 1.95), ("bad", .1, 1.9))):
                s = .34 if i < 4 else .24
                label(r, c, x, y, .082+.002*i, s, s)
                ball(r, "pinezka", x, y+s*.4, .095, .014, CABLES[i % 5], 6, 4)
        box(r, "swiatlo", 0, 3.34, .11, 2.5, .04, .05, WHITE)
    return build


for _k in ("shelf", "cork"):
    named("run31_wall_office_"+_k, 5000, (.4, .1, 1), officemod(_k))


@model(4500, (.4, .1, 1))
def run31_wall_base(r):
    # Piwnica: rury wzdłuż betonu i ława kablowa.
    box(r, "cokol", 0, .1, .04, 3, .2, .08, SAGE)
    for y, rad, m in ((2.95, .1, SAGE), (2.66, .07, ROYAL), (2.44, .05, OCHRE)):
        rod(r, "rura", (-1.5, y, .16), (1.5, y, .16), rad, m, 10)
        for x in (-.9, .9):
            rod(r, "kolnierz", (x-.03, y, .16), (x+.03, y, .16), rad+.03, STEEL, 10)
    for x in (-1.1, 1.1):
        box(r, "wspornik", x, 2.68, .05, .08, .9, .1, GRAPH)
    rod(r, "zejscie", (.2, 2.95, .16), (.2, .9, .16), .06, SAGE, 9)
    drum_y = .9
    rod(r, "zawor", (.2, drum_y+.1, .16), (.2, drum_y-.1, .16), .09, STEEL, 9)
    wire(r, ringpts(.2, drum_y, .34, .12, "z", 14), .016, OCHRE, 5)
    for a in (0, pi/2):
        rod(r, "szprycha", (.2-.12*cos(a), drum_y-.12*sin(a), .34), (.2+.12*cos(a), drum_y+.12*sin(a), .34), .01, OCHRE, 5)
    rod(r, "wrzeciono", (.2, drum_y, .16), (.2, drum_y, .34), .02, STEEL, 6)
    rod(r, "zejscie", (.2, .8, .16), (.2, 0, .16), .06, SAGE, 9)


@model(4500, (.4, .1, 1))
def run31_wall_base_sign(r):
    # Co czwarty moduł: ta sama ściana z tabliczką, żeby żart nie powtarzał się co trzy metry.
    run31_wall_base(r)
    box(r, "tabliczka", -.65, 1.5, .02, .56, .3, .03, GRAPH)
    label(r, "oil", -.65, 1.5, .038, .5, .25)


def ext(kind):
    def build(r):
        # Elewacja 3 × 4 m: ryflowane panele, żaluzje czerpni, pas ochry.
        box(r, "plyta", 0, 2, .04, 3, 4, .08, GRAPH)
        box(r, "cokol", 0, .3, .1, 3, .6, .2, CONC, .02)
        box(r, "pas", 0, 3.3, .1, 3, .16, .1, OCHRE)
        box(r, "gzyms", 0, 3.86, .14, 3, .24, .28, IVORY, .02)
        if kind == "flute":
            for i in range(10):
                x = -1.35+i*.3
                prism(r, "ryfel", [(x-.13, .08), (x+.13, .08), (x+.08, .17), (x-.08, .17)], "y", .62, 3.2, IVORY)
        else:
            box(r, "rama", 0, 1.9, .1, 2.7, 2.4, .12, IVORY, .02)
            box(r, "wneka", 0, 1.9, .165, 2.44, 2.14, .02, INK)
            for i in range(10):
                chunk(r, "zaluzja", (0, .95+i*.21, .2), (2.42, .03, .16), (32, 0, 0), SAGE)
            for x in (-.8, 0, .8):
                box(r, "slupek", x, 1.9, .27, .05, 2.2, .04, IVORY)
            label(r, "volt", 1.02, 3.0, .297, .5, .25)
    return build


for _k in ("flute", "louvre"):
    named("run31_ext_"+_k, 3000, (.4, .1, 1), ext(_k))

RX, RZ0, RZ1 = 16, -15, 15


@model(16000, (.25, -.35, 1))
def run31_roof(r):
    # Dach hali: x ±16, z ±15 od środka, nasada y 0, strop środka y 3,2; żebra, świetliki i korona nad rdzeniem.
    prof = [(-16, 0), (-9, 3.0), (-6, 3.3), (6, 3.3), (9, 3.0), (16, 0)]
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(prof, prof[1:])):
        loft(r, "plaszcz", [[(x0, y0, z), (x1, y1, z), (x1, y1+.14, z), (x0, y0+.14, z)] for z in (RZ0, RZ1)], "mat_run31_ceiling" if i in (1, 2, 3) else CONC)
    bays = 6
    for j in range(bays+1):
        # Skrajne żebra cofnięte o 2 cm od lica ściany szczytowej.
        z = RZ0+(RZ1-RZ0)*j/bays+{0: .02, bays: -.02}.get(j, 0)
        for (x0, y0), (x1, y1) in zip(prof, prof[1:]):
            beam(r, "zebro", (x0, y0-.1, z), (x1, y1-.1, z), .5, .3, IVORY, up=(0, 0, 1))
            beam(r, "listwa", (x0, y0-.37, z), (x1, y1-.37, z), .05, .1, OCHRE, up=(0, 0, 1))
    for j in range(bays):
        z = RZ0+(RZ1-RZ0)*(j+.5)/bays
        for k in SIDES:
            # Świetlik w połaci: nocne niebo za mlecznym szkłem.
            for q, m in ((.34, ROYAL), (.66, PLUM)):
                (x0, y0), (x1, y1) = prof[0], prof[1]
                a, b = q-.12, q+.12
                beam(r, "swietlik", (k*(x0+(x1-x0)*a), y0+(y1-y0)*a-.03, z), (k*(x0+(x1-x0)*b), y0+(y1-y0)*b-.03, z), .05, 3.4, m, up=(0, 0, 1))
                beam(r, "ramka", (k*(x0+(x1-x0)*(a-.02)), y0+(y1-y0)*(a-.02)-.04, z), (k*(x0+(x1-x0)*(a-.01)), y0+(y1-y0)*(a-.01)-.04, z), .09, 3.6, IVORY, up=(0, 0, 1))
                beam(r, "ramka", (k*(x0+(x1-x0)*(b+.01)), y0+(y1-y0)*(b+.01)-.04, z), (k*(x0+(x1-x0)*(b+.02)), y0+(y1-y0)*(b+.02)-.04, z), .09, 3.6, IVORY, up=(0, 0, 1))
            if abs(z) > 4:
                box(r, "oprawa", k*3.6, 3.14, z, .34, .12, 3.2, GRAPH, .02)
                box(r, "swiatlo", k*3.6, 3.07, z, .24, .03, 3.0, WHITE)
    # Kanały powietrza wzdłuż kalenicy.
    for k in SIDES:
        rod(r, "kanal", (k*7.1, 2.45, RZ0+.3), (k*7.1, 2.45, RZ1-.3), .42, STEEL, 14)
        for j in range(12):
            z = RZ0+1.3+j*2.5
            rod(r, "pierscien", (k*7.1, 2.45, z-.04), (k*7.1, 2.45, z+.04), .46, GRAPH, 14)
            chunk(r, "nawiewnik", (k*6.9, 2.02, z+1.1), (.5, .16, .8), (0, 0, k*18), INK)
    # Korona: pierścień, z którego wyrastają korzenie rdzenia (środek w z 0).
    form(r, "korona", 0, 0, [(3.36, 4.2, 4.2, 0), (2.9, 4.2, 4.2, 0), (2.7, 3.7, 3.7, 0), (2.7, 3.2, 3.2, 0), (3.36, 3.2, 3.2, 0)], IVORY, 32)
    halo(r, 0, 2.72, 0, 3.95, VIOLET, .05, 48)
    for i in range(16):
        a = tau*i/16
        c, s = cos(a), sin(a)
        far = 5.6+1.6*(i % 3)
        wire(r, smooth([(1.8*c, 2.98, 1.8*s), (3.1*c, 2.55, 3.1*s), (4.4*c, 2.45, 4.4*s), (far*c*.98, 2.7, far*s), (far*c+c*1.2, 3.2 if abs(far*c+c*1.2) < 6 else 2.9, far*s+s*1.2)], 3), .09+.03*(i % 3), CABLES[i % 5], 7)


def railing(r, w):
    # Balustrada długości w: ochrowe rurki i pas blachy perforowanej.
    h = w/2
    for x in (-h+.04, h-.04):
        box(r, "slupek", x, .53, 0, .05, 1.06, .06, GRAPH, .008)
    rod(r, "porecz", (-h, 1.07, 0), (h, 1.07, 0), .032, OCHRE, 8)
    rod(r, "srodek", (-h+.04, .78, 0), (h-.04, .78, 0), .018, OCHRE, 6)
    box(r, "bortnica", 0, .0975, 0, w-.08, .125, .02, OCHRE)
    box(r, "ramka", 0, .45, 0, w-.14, .035, .03, STEEL)
    box(r, "ramka", 0, .2, 0, w-.14, .035, .03, STEEL)
    n = round(w*6)
    for i in range(n):
        box(r, "pret", -h+.12+i*(w-.24)/(n-1), .325, 0, .03, .22, .015, STEEL)


@model(1600, (.5, .1, 1))
def run31_rail(r):
    railing(r, 2)


@model(1600, (.5, .1, 1))
def run31_rail_15(r):
    railing(r, 1.5)


@model(1600, (.5, .1, 1))
def run31_rail_10(r):
    railing(r, 1)


@model(6000, (.4, .6, 1))
def run31_basin(r):
    # Niecka chłodziwa u stopy rdzenia: rant r 4,5–4,95, wysokość 0,5, króćce i drabinka zaworów.
    n = 32
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        def sector(rin, rout, y0, y1, mat, name):
            loft(r, name, [[(q*cos(a), y, q*sin(a)) for q, y in ((rin, y0), (rout, y0), (rout, y1), (rin, y1))] for a in (a0, a1)], mat)
        sector(4.5, 4.95, 0, .12, OCHRE if i % 2 else GRAPH, "cokol")
        sector(4.5, 4.86, .12, .44, SAGE, "plaszcz")
        sector(4.46, 4.92, .44, .5, IVORY, "rant")
        sector(4.4, 4.46, .3, .48, VIOLET, "swiatlo")
    for i in range(16):
        a = tau*(i+.5)/16
        c, s = cos(a), sin(a)
        box(r, "zebro", 4.88*c, .28, 4.88*s, .09, .32, .09, GRAPH)
    for i in range(4):
        a = tau*(i+.5)/4
        c, s = cos(a), sin(a)
        rod(r, "kroc", (4.7*c, .24, 4.7*s), (5.15*c, .24, 5.15*s), .11, STEEL, 12)
        rod(r, "kolnierz", (5.1*c, .24, 5.1*s), (5.16*c, .24, 5.16*s), .17, OCHRE, 12)
        rod(r, "trzpien", (4.99*c, .3, 4.99*s), (4.99*c, .56, 4.99*s), .02, STEEL, 6)
        wire(r, ringpts(4.99*c, .56, 4.99*s, .11, n=14), .014, AMBER, 5)


@model(9000, (.4, .6, 1))
def run31_kerb(r):
    # Cembrowina studni: otwór r 5, balustrada r 5,55, wierzch cembrowiny 0,28.
    n = 48
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        def sector(rin, rout, y0, y1, mat, name):
            loft(r, name, [[(q*cos(a), y, q*sin(a)) for q, y in ((rin, y0), (rout, y0), (rout, y1), (rin, y1))] for a in (a0, a1)], mat)
        sector(5.0, 5.85, 0, .26, GRAPH, "cembrowina")
        sector(5.0, 5.16, .26, .3, VIOLET if i % 6 else IVORY, "swiatlo")
        sector(5.62, 5.85, .26, .285, OCHRE, "pas")
        sector(4.92, 5.0, -.42, .3, IVORY, "krawedz")
        # Kołnierz od spodu zakrywa schodkową krawędź stropu studni.
        sector(4.92, 5.8, -.47, -.4, IVORY, "kolnierz")
    for i in range(24):
        a = tau*i/24
        c, s = cos(a), sin(a)
        rod(r, "slupek", (5.5*c, .26, 5.5*s), (5.5*c, 1.12, 5.5*s), .032, GRAPH, 7)
    wire(r, ringpts(0, 1.12, 0, 5.5, n=48), .036, OCHRE, 7)
    for y in (.55, .84):
        wire(r, ringpts(0, y, 0, 5.5, n=48), .016, OCHRE, 5)


@model(1500, (.5, .15, 1))
def run31_column(r):
    # Filar galerii, 3,58 m: beton w stalowym płaszczu do 1,3 m i ramiona pod strop.
    form(r, "trzon", 0, 0, [(0, .24, .24, 0), (3.2, .24, .24, 0)], CONC, 8)
    form(r, "plaszcz", 0, 0, [(0, .3, .3, 0), (1.24, .3, .3, 0), (1.28, .26, .26, 0)], SAGE, 8)
    form(r, "opaska", 0, 0, [(1.28, .28, .28, 0), (1.4, .28, .28, 0)], OCHRE, 8)
    form(r, "glowica", 0, 0, [(3.2, .26, .26, 0), (3.46, .46, .46, 0), (3.58, .46, .46, 0)], GRAPH, 8)
    halo(r, 0, 3.17, 0, .27, AMBER, .018, 16)


@model(1500, (.4, -.2, 1))
def run31_lamp(r):
    # Podwieszana belka świetlna 1,8 m; zawieszenie y 0, dół −0,72.
    for x in (-.7, .7):
        rod(r, "linka", (x, 0, 0), (x, -.6, 0), .008, STEEL, 4)
        box(r, "stopka", x, -.015, 0, .1, .03, .1, GRAPH)
    prism(r, "oprawa", [(-.12, -.68), (-.05, -.58), (.05, -.58), (.12, -.68)], "x", -.9, .9, GRAPH)
    box(r, "swiatlo", 0, -.69, 0, 1.74, .03, .17, WHITE)
    for x in (-.91, .91):
        box(r, "koniec", x, -.63, 0, .03, .14, .26, OCHRE, .008)


# ───────────── rdzeń ─────────────

def fins(r, y0, y1, r0, r1, n, seed, tilt=0):
    """Warstwa: promieniste „stronice” serwerów wokół osi, ze świecącym grzbietem."""
    rng = random.Random(seed)
    for i in range(n):
        a = tau*i/n+tilt
        c, s = cos(a), sin(a)
        q = r1-.22*rng.random()*(i % 3 > 0)
        m = (IVORY, GRAPH, IVORY, PLUM)[i % 4]
        beam(r, "stronica", (r0*c, (y0+y1)/2, r0*s), (q*c, (y0+y1)/2, q*s), .055, y1-y0, m)
        glow = (AMBER, VIOLET, WHITE, VIOLET, GREEN)[rng.randrange(5)]
        h = (y1-y0)*(.3+.5*rng.random())
        beam(r, "grzbiet", (q*c, (y0+y1)/2, q*s), ((q+.02)*c, (y0+y1)/2, (q+.02)*s), .03, h, glow)
    for y in (y0-.04, y1+.04):
        form(r, "pokrywa", 0, 0, [(y-.05, r0+.3, r0+.3, 0), (y-.05, r1+.06, r1+.06, 0), (y+.05, r1+.06, r1+.06, 0), (y+.05, r0+.3, r0+.3, 0)], GRAPH, 32)
        halo(r, 0, y, 0, r1+.08, OCHRE, .028, 32)


def horn(r, a, y, r0, r1, mouth, rise, mat):
    """Tuba gramofonu wyrastająca z rdzenia pod kątem `a`."""
    c, s = cos(a), sin(a)
    rings, inner = [], []
    for t, w in ((0, .1), (.35, .13), (.6, .2), (.8, .34), (.93, .52), (1, .72)):
        q = r0+(r1-r0)*t
        cy = y+rise*t*t
        up = 2*rise*t/(r1-r0)
        ln = sqrt(1+up*up)
        # Pierścień prostopadły do osi tuby.
        for out, g in ((rings, mouth*w), (inner, mouth*w-.012)):
            out.append([(q*c+g*(-s*cos(b)-c*up/ln*sin(b)), cy+g*sin(b)/ln, q*s+g*(c*cos(b)-s*up/ln*sin(b))) for b in (tau*i/14 for i in range(14))])
    # Powłoka zewnętrzna i odwrócona wewnętrzna: widać głąb tuby, nie zaślepkę.
    funnel(r, "tuba", rings, mat)
    funnel(r, "gardlo", [e[::-1] for e in inner[2:]], OCHRE if mat != OCHRE else INK)
    e = rings[-1]
    wire(r, e+e[:1], .035, OCHRE, 5)
    m = [sum(p[k] for p in rings[3])/14 for k in range(3)]
    ball(r, "glos", *m, .13*mouth, AMBER, 10, 6)


@model(34000, (.35, .1, 1))
def run31_core(r):
    # Wieszcz: y 0 = podłoga hali; stopa w basenie −4,4, korzenie sięgają 11,1; promień do 3,45.
    form(r, "cokol", 0, 0, [(-4.4, 3.3, 3.3, 0), (-4.1, 3.3, 3.3, 0), (-4.0, 2.9, 2.9, 0), (-3.7, 2.7, 2.7, 0), (-3.55, 2.2, 2.2, 0)], CONC, 32)
    halo(r, 0, -4.02, 0, 3.12, VIOLET, .05, 40)
    # Kręgosłup: szklana kolumna, w której tokeny płyną w górę.
    n = 24
    y0, y1 = -3.6, 9.6
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        u0, u1 = i/n*3, (i+1)/n*3
        q = 1.08
        quad(r, [(q*sin(a0), y0, q*cos(a0)), (q*sin(a1), y0, q*cos(a1)), (q*sin(a1), y1, q*cos(a1)), (q*sin(a0), y1, q*cos(a0))],
             ((u0, 0), (u1, 0), (u1, 13.2/4.5), (u0, 13.2/4.5)), TOKENS, "tokeny")
    for i in range(8):
        a = tau*(i+.5)/8
        c, s = cos(a), sin(a)
        beam(r, "prowadnica", (1.17*c, y0, 1.17*s), (1.17*c, y1, 1.17*s), .07, .09, OCHRE, up=(c, 0, s))
    # Cztery maszty niosą warstwy i pierścienie słów.
    for i in range(4):
        a = tau*(i+.5)/4
        c, s = cos(a), sin(a)
        rod(r, "maszt", (3.3*c, -4.2, 3.3*s), (3.3*c, 9.4, 3.3*s), .1, IVORY, 10)
        for y in (-3.2, .4, 4.9, 6.9, 9.2):
            rod(r, "obejma", (3.3*c, y-.09, 3.3*s), (3.3*c, y+.09, 3.3*s), .15, OCHRE, 10)
            beam(r, "ramie", (1.2*c, y, 1.2*s), (3.3*c, y, 3.3*s), .1, .12, GRAPH)
        for k in (-.16, .16):
            wire(r, [((3.3+.1)*cos(a+k*.4), y, (3.3+.1)*sin(a+k*.4)) for y in (-4.0, -2, 0, 3, 6, 9.2)], .035, CABLES[i], 5)
    fins(r, -3.3, -1.7, 1.25, 2.45, 28, 1)
    fins(r, -.3, 1.15, 1.25, 2.95, 36, 2, .05)
    fins(r, 2.75, 3.05, 1.25, 2.3, 24, 3)
    fins(r, 8.55, 9.15, 1.25, 2.5, 28, 5, .03)
    # Osiem tub: głos. Dwie mniejsze wyżej wołają na galerię.
    for i in range(8):
        horn(r, tau*(i+.5)/8, 3.35, 1.15, 2.95, .92, .5, (IVORY, PLUM)[i % 2])
    form(r, "talerz", 0, 0, [(4.62, 1.2, 1.2, 0), (4.7, 3.1, 3.1, 0), (4.86, 3.1, 3.1, 0), (4.94, 1.2, 1.2, 0)], GRAPH, 32)
    halo(r, 0, 4.78, 0, 3.13, AMBER, .035, 40)
    # Głowa: cztery ściany ekranów, nad nimi oczy z cudzysłowów.
    for i in range(4):
        yaw = i*pi/2
        c, s = cos(yaw), sin(yaw)
        def at(x, y, z):
            return (x*c+z*s, y, -x*s+z*c)
        loft(r, "czolo", [[at(-2.02, y, 1.2), at(2.02, y, 1.2), at(2.02, y, 2.36), at(-2.02, y, 2.36)] for y in (4.94, 7.75)], GRAPH)
        for y0_, y1_, m in ((5.0, 5.12, OCHRE), (6.44, 6.52, OCHRE), (7.62, 7.74, OCHRE)):
            loft(r, "rama", [[at(-2.1, y, 2.3), at(2.1, y, 2.3), at(2.1, y, 2.45), at(-2.1, y, 2.45)] for y in (y0_, y1_)], m)
        x, _, z = at(0, 0, 2.365)
        screen(r, "eyes", x, 7.07, z, 2.32, 1.02, yaw)
        for k in SIDES:
            x, _, z = at(k*1.6, 0, 2.37)
            screen(r, "bars", x, 7.07, z, .74, .9, yaw)
    form(r, "kark", 0, 0, [(7.75, 2.6, 2.6, 0), (7.95, 1.9, 1.9, 0), (8.3, 1.3, 1.3, 0)], IVORY, 24)
    # Korzenie do korony dachu i pęki kabli do basenu.
    for i in range(14):
        a = tau*i/14
        c, s = cos(a), sin(a)
        q = 2.1+.5*(i % 3)
        wire(r, smooth([(1.0*c, 9.2, 1.0*s), (1.15*c, 9.7, 1.15*s), (1.5*c, 10.2, 1.5*s), (q*.9*c, 10.6, q*.9*s), ((q+.35)*c, 11.0, (q+.35)*s)]), .1+.035*(i % 2), CABLES[i % 5], 7)
        b = a+.2
        wire(r, smooth([(2.2*cos(b), -3.3, 2.2*sin(b)), (2.9*cos(b), -3.45, 2.9*sin(b)), (3.35*cos(b), -3.9, 3.35*sin(b)), (3.45*cos(b), -4.38, 3.45*sin(b))], 3), .07, CABLES[(i+2) % 5], 6)


def ring(rad, h, row, wraps=2):
    def build(r):
        # Obręcz słów: tekst na zewnątrz czyta się od lewej, gdy obręcz obraca się w ujemną stronę.
        n = 48
        v0, v1 = 1-(row+1)/ROWS+.004, 1-row/ROWS-.004
        for i in range(n):
            a0, a1 = tau*i/n, tau*(i+1)/n
            p = [(sin(a0), cos(a0)), (sin(a1), cos(a1))]
            u = (i/n*wraps, (i+1)/n*wraps)
            q = rad
            quad(r, [(q*p[0][0], -h/2, q*p[0][1]), (q*p[1][0], -h/2, q*p[1][1]), (q*p[1][0], h/2, q*p[1][1]), (q*p[0][0], h/2, q*p[0][1])],
                 ((u[0], v0), (u[1], v0), (u[1], v1), (u[0], v1)), WORDS, "slowa")
            loft(r, "obrecz", [[(e*x, y, e*z) for e, y in ((q-.05, -h/2-.05), (q-.005, -h/2-.05), (q-.005, h/2+.05), (q-.05, h/2+.05))] for x, z in p], GRAPH)
        for y in (-h/2-.05, h/2+.05):
            wire(r, ringpts(0, y, 0, rad-.01, n=48), .035, OCHRE, 5)
        for i in range(6):
            a = tau*i/6
            ball(r, "rolka", (rad-.09)*cos(a), -h/2-.05, (rad-.09)*sin(a), .07, STEEL, 8, 5)
    return build


for _n, _r, _h, _w in (("a", 3.8, .8, 0), ("b", 3.8, .8, 1), ("c", 3.8, .8, 5), ("d", 3.0, .6, 2)):
    named("run31_ring_"+_n, 6000, (.3, .25, 1), ring(_r, _h, _w))


# ───────────── szafy ─────────────
RD, CW = 1.0, .6  # głębokość szafy i szerokość jednej kolumny


def shell(r, x, h, side=GRAPH, top=True):
    """Rama kolumny .6 m: boki, cokół, wieniec; lico +Z, tył −Z."""
    for k in SIDES:
        box(r, "bok", x+k*(CW/2-.015), h/2, 0, .03, h, RD, side)
        # Słupki wystają 6 mm przed lico boków.
        for z in (RD/2-.019, -RD/2+.019):
            box(r, "slupek", x+k*(CW/2-.045), h/2, z, .05, h-.12, .05, STEEL)
    box(r, "cokol", x, .05, 0, CW-.03, .1, RD-.04, INK)
    if top:
        box(r, "wieniec", x, h-.035, 0, CW-.02, .07, RD, side, .01)


def units(r, x, h, seed, tones, low=.12, gap=.1, screens=()):
    """Wsad kolumny: czoła serwerów różnej wysokości, z uchwytami, kratką i diodami."""
    rng = random.Random(seed)
    y = low
    z = RD/2-.06
    box(r, "wsad", x, (h+low)/2-.05, -.03, CW-.11, h-low-.12, RD-.2, INK)
    while y < h-.14:
        u = min(rng.choice((.09, .09, .135, .18, .27)), h-.1-y)
        if u < .06:
            break
        yc = y+u/2
        if rng.random() < gap:
            y += u
            continue
        tone = tones[rng.randrange(len(tones))]
        box(r, "czolo", x, yc, z, CW-.11, u-.014, .05, tone, .006 if u > .1 else 0)
        f = z+.026
        kind = rng.randrange(4)
        w = CW-.2
        if u > .22 and screens and rng.random() < .8:
            screen(r, screens[rng.randrange(len(screens))], x-.07, yc, f+.002, .27, .135)
            leds(r, x+.16, yc, f+.002, .1, u-.08, rng)
        elif kind == 0:
            leds(r, x-.06, yc, f+.002, w-.1, max(.024, u-.07), rng)
        elif kind == 1:
            for i in range(4):
                box(r, "kaseta", x-.16+i*.092, yc, f+.004, .078, u-.04, .01, INK)
            leds(r, x+.19, yc, f+.002, .048, u-.045, rng)
        elif kind == 2:
            for i in range(max(1, int((u-.03)/.035))):
                box(r, "szczelina", x-.05, y+.028+i*.035, f+.002, w-.13, .014, .006, INK)
            leds(r, x+.18, yc, f+.002, .072, .024, rng)
        else:
            leds(r, x+.02, yc, f+.002, .24, .024, rng)
            box(r, "pasek", x-.17, yc, f+.003, .06, u-.04, .008, CABLES[rng.randrange(5)])
        if u > .1:
            for k in SIDES:
                box(r, "uchwyt", x+k*(CW/2-.075), yc, f+.018, .014, u*.6, .03, STEEL)
        y += u


def rear(r, x, h, seed):
    """Tył szafy: perforowane drzwi, wiązki i czerwonawo-ciepła listwa wydmuchu (bursztyn)."""
    rng = random.Random(seed*7+1)
    z = -RD/2
    box(r, "drzwi", x, h/2+.02, z+.012, CW-.07, h-.22, .024, STEEL)
    for i in range(int((h-.4)/.13)):
        box(r, "perforacja", x, .24+i*.13, z-.003, CW-.17, .085, .008, INK)
    box(r, "zar", x-.21, h*.55, z-.008, .022, h*.6, .012, AMBER)
    loom(r, [(x+.17, .15, z-.035), (x+.17+.02*rng.random(), h*.4, z-.05), (x+.16, h*.75, z-.04), (x+.17, h-.02, z-.02)], .017, 3, CABLES, .04)


def flank(r, h, side):
    # Boki kwartału: dwa tłoczone panele, żaluzja i zatrzaski zamiast gładkiej płyty.
    tone = {GRAPH: STEEL, IVORY: SAGE, PLUM: GRAPH}[side]
    for s in SIDES:
        x = s*(CW+.004)
        for y0, y1 in ((.16, h*.48), (h*.48+.07, h-.14)):
            box(r, "panel", x, (y0+y1)/2, 0, .018, y1-y0, RD-.24, tone, .006)
        for i in range(7):
            box(r, "szczelina", s*(CW+.014), .34+i*.07, -.02, .01, .028, RD-.5, INK)
        box(r, "zatrzask", s*(CW+.016), h*.48+.035, RD/2-.2, .012, .05, .12, OCHRE)
        box(r, "pas", s*(CW+.014), h-.3, 0, .01, .05, RD-.32, OCHRE)


def rack(kind, h=(2.25, 2.25)):
    def build(r):
        # Dwie kolumny po .6 m, lico +Z, wydmuch −Z.
        for i, x in enumerate((-CW/2, CW/2)):
            hh, seed = h[i], sum(map(ord, kind))+i*31
            if kind == "blade":
                shell(r, x, hh)
                units(r, x, hh, seed, (GRAPH, IVORY, GRAPH, STEEL), screens=("r0", "r2"))
            elif kind == "memory":
                shell(r, x, hh, IVORY)
                units(r, x, hh, seed, (IVORY, SAGE, IVORY, STEEL), screens=("r2", "r3"))
            elif kind == "tall":
                shell(r, x, hh, PLUM if i else GRAPH)
                units(r, x, hh, seed, (GRAPH, STEEL, PLUM), gap=.05, screens=("r1", "r4"))
            elif kind == "net":
                shell(r, x, hh, GRAPH)
                units(r, x, hh, seed, (INK, GRAPH, OCHRE), gap=.2, screens=("r1",))
                rng = random.Random(seed)
                # Gąszcz krosówek przed czołem.
                for q in range(16):
                    y0_, y1_ = .4+rng.random()*(hh-.7), .4+rng.random()*(hh-.7)
                    x0, x1 = x-.2+.4*rng.random(), x-.2+.4*rng.random()
                    wire(r, [(x0, y0_, RD/2-.03), (x0, y0_-.06, RD/2+.05), ((x0+x1)/2, min(y0_, y1_)-.12, RD/2+.075), (x1, y1_-.06, RD/2+.05), (x1, y1_, RD/2-.03)], .011, CABLES[q % 5], 4)
            rear(r, x, hh, seed)
            if hh > 2.3:
                box(r, "nadstawka", x, hh+.05, .1, .4, .1, .5, STEEL, .01)
        for i, x in enumerate((-CW/2, CW/2)):
            loom(r, [(x, h[i]-.01, -.2), (x, h[i]+.1, -.2), (x+.02, h[i]+.2, -.25)], .02, 3, CABLES, .05)
        flank(r, min(h), {"memory": IVORY, "tall": PLUM}.get(kind, GRAPH))
    return build


named("run31_rack_blade", 7000, (.5, .15, 1), rack("blade", (2.25, 2.25)))
named("run31_rack_memory", 7000, (.5, .15, 1), rack("memory", (2.1, 2.4)))
named("run31_rack_tall", 8000, (.5, .15, 1), rack("tall", (2.75, 2.75)))
named("run31_rack_net", 9000, (.5, .15, 1), rack("net", (2.25, 2.1)))


@model(6000, (.5, .15, 1))
def run31_rack_disk(r):
    # Regał dyskowy obsługiwany przez robota: komory z kasetami, świecące szczeliny, prowadnica u góry.
    h = 2.3
    rng = random.Random(8)
    box(r, "korpus", 0, h/2, -.06, 1.2, h, .86, GRAPH)
    box(r, "cokol", 0, .05, 0, 1.188, .1, .988, INK)
    for x in (-.59, 0, .59):
        box(r, "slupek", x, h/2, .42, .035, h, .14, IVORY)
    rows = 11
    for j in range(rows+1):
        box(r, "polka", 0, .14+j*.19, .42, 1.2, .018, .14, IVORY)
    for j in range(rows):
        for i in range(12):
            x = -.54+i*.098+(.0 if i < 6 else 0)
            if abs(x) < .03 or rng.random() < .1:
                continue
            m = (STEEL, GRAPH, STEEL, PLUM, OCHRE)[rng.randrange(5)]
            box(r, "kaseta", x, .235+j*.19, .44+(.05 if rng.random() < .07 else 0), .076, .155, .1, m)
        leds(r, 0, .165+j*.19, .492, 1.1, .024, rng)
    for x in (-.3, .3):
        rear(r, x, h, int(x*10)+9)
    flank(r, h, GRAPH)


@model(6500, (.6, .2, 1))
def run31_rack_open(r):
    # Szafa w serwisie: drzwi otwarte, szuflada wysunięta, płyta na kablach, karteczka.
    for i, x in enumerate((-CW/2, CW/2)):
        shell(r, x, 2.25, SAGE if i else GRAPH)
        units(r, x, 2.25, 77+i, (GRAPH, STEEL, SAGE), gap=.45)
        rear(r, x, 2.25, 40+i)
    box(r, "szuflada", -.3, 1.12, .78, .48, .09, .62, STEEL, .006)
    box(r, "wnetrze", -.3, 1.17, .8, .42, .02, .54, INK)
    for i in range(5):
        box(r, "kosc", -.46+i*.08, 1.22, .72, .012, .1, .3, SAGE)
    for x in (-.42, -.2):
        box(r, "radiator", x, 1.21, .98, .13, .07, .12, COPPER)
    leds(r, -.3, 1.12, 1.094, .3, .024, random.Random(2))
    for k in (-.5, -.12):
        wire(r, [(k, 1.12, .48), (k, .86, .62), (k, .95, .9), (k+.05, 1.08, 1.02)], .012, CABLES[int(k*10) % 5], 4)
    # Drzwi odchylone na zewnątrz.
    chunk(r, "drzwi", (.72, 1.18, .76), (.03, 2.0, .54), (0, 14, 0), STEEL)
    for j in range(9):
        chunk(r, "perforacja", (.703, .36+j*.2, .76), (.012, .13, .42), (0, 14, 0), INK)
    label(r, "note_c", .38, 1.75, .475, .17, .17)
    box(r, "tablica", .3, 1.42, .478, .4, .22, .02, GRAPH)
    screen(r, "r5", .3, 1.42, .49, .36, .18)


@model(6500, (.5, .15, 1))
def run31_rack_dead(r):
    # Szafa „NIE WŁĄCZAĆ”: poprzednik Wieszcza, kremowa maszyna z bębnami taśm, oplątana łańcuchem.
    box(r, "korpus", 0, 1.1, 0, 1.2, 2.2, .96, CREAM, .03)
    box(r, "cokol", 0, .06, 0, 1.22, .12, 1.0, INK)
    box(r, "pas", 0, .74, .49, 1.2, .1, .02, SAGE)
    box(r, "okno", 0, 1.62, .485, 1.06, .72, .02, INK)
    for k in SIDES:
        x = k*.28
        rod(r, "szpula", (x, 1.64, .49), (x, 1.64, .54), .21, STEEL, 20)
        rod(r, "tasma", (x, 1.64, .5), (x, 1.64, .53), .16, WALNUT, 16)
        rod(r, "piasta", (x, 1.64, .53), (x, 1.64, .56), .05, OCHRE, 10)
        for i in range(3):
            a = tau*i/3+.3*k
            rod(r, "otwor", (x+.12*cos(a), 1.64+.12*sin(a), .538), (x+.12*cos(a), 1.64+.12*sin(a), .546), .035, INK, 8)
    for i in range(12):
        box(r, "klawisz", -.44+i*.08, 1.02, .5, .055, .05, .03, (OCHRE, CREAM, SAGE)[i % 3])
    box(r, "lampka", .46, 1.14, .5, .05, .05, .03, AMBER)
    for y0, y1 in ((.35, 2.02), (2.02, .35)):
        pts = [(-.62, y0, .1), (-.61, y0, .5), (0, (y0+y1)/2, .575), (.61, y1, .5), (.62, y1, .1)]
        wire(r, pts, .028, STEEL, 6)
        for i in range(1, 12):
            t = i/12
            ball(r, "ogniwo", -.6+1.2*t, y0+(y1-y0)*t, .5+.08*sin(pi*t), .04, STEEL, 6, 4)
    box(r, "klodka", 0, 1.16, .62, .16, .16, .07, OCHRE, .02)
    wire(r, ringpts(0, 1.24, .62, .055, "z", 10, 0, pi), .016, STEEL, 5)
    label(r, "off", 0, .5, .505, .72, .36)
    rear(r, 0, 2.1, 5)


@model(3000, (.5, .15, 1))
def run31_rack_empty(r):
    # Pusta rama po wyjętej szafie: niskie resztki, zwisające kable.
    for i, x in enumerate((-CW/2, CW/2)):
        for kx in SIDES:
            for kz in SIDES:
                box(r, "slupek", x+kx*(CW/2-.03), 1.12, kz*(RD/2-.03), .05, 2.24, .05, STEEL)
        for y in (.06, 2.2):
            for kz in SIDES:
                box(r, "rama", x, y, kz*(RD/2-.03), CW, .06, .05, STEEL)
            for kx in SIDES:
                box(r, "rama", x+kx*(CW/2-.03), y, 0, .05, .06, RD, STEEL)
    for y in (.5, 1.2, 1.75):
        box(r, "polka", -.3 if y < 1.5 else .3, y, 0, .52, .02, .9, STEEL)
    box(r, "resztka", -.3, .62, .1, .48, .2, .7, GRAPH, .01)
    leds(r, -.3, .62, .453, .36, .072, random.Random(4))
    for i in range(7):
        x = -.45+i*.15
        d = .5+.35*((i*5) % 7)/7
        wire(r, [(x, 2.2, -.2+.05*i), (x+.03, 2.2-d*.6, -.15+.05*i), (x-.04, 2.2-d, -.05+.05*i)], .014, CABLES[i % 5], 5)
    box(r, "pudlo", .3, 1.87, .1, .46, .22, .5, PINE, .01)
    label(r, "crate", .3, 1.87, .353, .4, .2)


def aisle(n, cell):
    def build(r):
        # Brama korytarza między rzędami: prześwit 2,2 × 2,3 m, tablica z nazwą części mowy.
        for k in SIDES:
            box(r, "slup", k*1.16, 1.32, 0, .12, 2.64, .24, IVORY, .015)
            box(r, "swiatlo", k*1.095, 1.3, .06, .015, 2.2, .03, (AMBER, GREEN, VIOLET, BLUE)[n-1])
            for i in range(5):
                box(r, "pas_kurtyny", k*(1.06-i*.012), 1.25, -.07, .01, 2.2, .09, GLASS)
        box(r, "belka", 0, 2.62, 0, 2.44, .5, .26, IVORY, .02)
        for s, yaw in ((.134, 0), (-.134, pi)):
            label(r, cell, 0, 2.62, s, 1.88, .47, yaw)
        rod(r, "napęd", (-.95, 2.92, 0), (.95, 2.92, 0), .05, STEEL, 8)
    return build


for _i, _c in enumerate(("nouns", "verbs", "adj", "excl")):
    named(f"run31_aisle_{_i+1}", 1200, (.4, .1, 1), aisle(_i+1, _c))


@model(900, (.5, .5, 1))
def run31_aisle_roof(r):
    # Szklany daszek korytarza 1,2 m (oś Z), rozpiętość 2,2; leży na szafach, spód y 0.
    for z in (-.58, .58):
        for a, b in (((-1.16, .02, z), (0, .42, z)), ((0, .42, z), (1.16, .02, z))):
            beam(r, "krokiew", a, b, .05, .05, IVORY)
    for k in SIDES:
        beam(r, "szyba", (k*1.14, .04, 0), (k*.03, .42, 0), 0.015, 1.12, GLASS, up=(0, 0, 1))
    rod(r, "kalenica", (0, .44, -.6), (0, .44, .6), .035, OCHRE, 7)


@model(5000, (.5, .5, 1))
def run31_tray(r):
    # Drabinka kablowa 3 m wzdłuż X, spód y 0, podwieszona na prętach 0,9 m.
    tray(r, -1.5, 1.5, .06, 0, .5, 3)
    for x in (-1.1, 1.1):
        for k in SIDES:
            rod(r, "wieszak", (x, .04, k*.27), (x, .9, k*.27), .01, STEEL, 5)
        box(r, "trawers", x, .02, 0, .05, .04, .62, GRAPH)
    for i in range(3):
        wire(r, [(-.7+i*.5, .1, .2), (-.68+i*.5, -.05, .3), (-.66+i*.5, -.35-.1*i, .28)], .016, CABLES[i], 5)


@model(5000, (.3, .4, 1))
def run31_robot_rail(r):
    # Szyna robota: 8,4 m wzdłuż X, spód y 2,62, rozpięta między rzędami szaf (z ±1,6).
    for k in SIDES:
        box(r, "szyna", 0, 2.75, k*.17, 8.4, .12, .06, OCHRE)
        box(r, "listwa_pradowa", 0, 2.66, k*.17, 8.3, .03, .03, COPPER)
    for i in range(6):
        x = -4.1+i*1.64
        box(r, "poprzeczka", x, 2.86, 0, .12, .1, 3.5, GRAPH, .01)
        for k in SIDES:
            box(r, "stojak", x, 2.58, k*1.68, .1, .6, .12, GRAPH)
            box(r, "stopa", x, 2.31, k*1.68, .26, .03, .3, STEEL)
    wire(r, [(-4.1+8.2*i/40, 2.98-.05*abs(sin(i*pi/4)), .4) for i in range(41)], .03, INK, 5)
    for x in (-4.2, 4.2):
        box(r, "odboj", x, 2.75, 0, .08, .22, .5, GRAPH, .01)
    label(r, "mind", 0, 2.99, .06, 1.2, .3)
    box(r, "tablica", 0, 2.99, .03, 1.24, .32, .04, GRAPH)


@model(4500, (.6, .1, 1))
def run31_robot(r):
    # Robot wymieniający dyski: wózek wisi na szynie (y 0 = wierzch szyny), chwytak niesie kasetę; dół −0,62.
    box(r, "wozek", 0, -.02, 0, .62, .16, .46, IVORY, .03)
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "rolka", (kx*.22, .06, kz*.2), (kx*.22, .06, kz*.27), .07, STEEL, 12)
    rod(r, "obrotnica", (0, -.1, 0), (0, -.2, 0), .16, GRAPH, 16)
    box(r, "korpus", 0, -.32, 0, .46, .26, .36, IVORY, .05)
    for k, yaw in ((1, 0), (-1, pi)):
        screen(r, "bot", 0, -.32, k*.184, .32, .16, yaw)
    for k in SIDES:
        beam(r, "ramie", (k*.25, -.3, 0), (k*.4, -.44, .2), .06, .08, OCHRE)
        beam(r, "przedramie", (k*.4, -.44, .2), (k*.13, -.52, .44), .05, .06, GRAPH)
        ball(r, "przegub", k*.4, -.44, .2, .05, STEEL, 8, 5)
    box(r, "kaseta", 0, -.54, .47, .2, .15, .16, STEEL, .008)
    leds(r, 0, -.54, .552, .15, .048, random.Random(3))
    for k in SIDES:
        rod(r, "oko", (k*.09, -.2, .16), (k*.09, -.2, .2), .035, AMBER, 10)
    wire(r, [(-.2, .06, -.1), (-.34, -.06, -.16), (-.3, -.24, -.12), (-.2, -.3, -.05)], .018, OCHRE, 5)


@model(1800, (.5, .8, 1))
def run31_tile_lift(r):
    # Zdjęta płyta podłogi: otwór z kablami 1,2 × 1,2 (płytki), obok płyta z przyssawką.
    box(r, "dno", 0, .008, 0, 1.2, .012, 1.2, INK)
    for k in SIDES:
        box(r, "ramka", k*.61, .02, 0, .05, .04, 1.26, STEEL)
        box(r, "ramka", 0, .02, k*.61, 1.26, .04, .05, STEEL)
    rng = random.Random(6)
    for i in range(9):
        z = -.5+i*.125
        wire(r, [(-.58, .035, z), (-.2, .05+.02*rng.random(), z+.12*(rng.random()-.5)), (.2, .05, z+.12*(rng.random()-.5)), (.58, .035, z)], .03, CABLES[i % 5], 5)
    chunk(r, "plyta", (.98, .3, .1), (.6, .05, .6), (0, 0, 62), "mat_run31_ivory")
    chunk(r, "przyssawka", (.93, .34, .1), (.12, .06, .34), (0, 0, 62), OCHRE)


@model(3600, (.5, .4, 1))
def run31_trunk(r):
    # Korzeń: pęk grubych przewodów 3,6 m wzdłuż X w obejmach, wysokość 0,95.
    lay = ((-.24, .22, .21, 0), (.24, .22, .21, 1), (0, .24, .2, 4), (-.2, .56, .18, 2), (.18, .58, .18, 3), (0, .82, .13, 0))
    for z, y, q, m in lay:
        wire(r, [(-1.8, y, z), (-.9, y+.02, z+.02), (0, y-.01, z-.015), (.9, y+.015, z), (1.8, y, z)], q, CABLES[m], 9)
    for x in (-1.35, 0, 1.35):
        pts = [(x, .02, -.5), (x, .5, -.48), (x, .84, -.27), (x, .97, 0), (x, .84, .27), (x, .5, .48), (x, .02, .5)]
        for a, b in zip(pts, pts[1:]):
            beam(r, "obejma", a, b, .1, .05, GRAPH)
        box(r, "swiatlo", x, .985, 0, .04, .02, .24, VIOLET)
        for k in SIDES:
            box(r, "stopa", x, .02, k*.52, .2, .04, .12, STEEL)


@model(5000, (.5, .15, 1))
def run31_hoist(r):
    # Szafa w transporcie: opasana pasami, na palecie z drewna; zawiesie u góry (y 2,9).
    box(r, "paleta", 0, .07, 0, 1.36, .14, 1.16, PINE, .01)
    box(r, "szafa", 0, 1.22, 0, 1.2, 2.14, .98, GRAPH, .02)
    rng = random.Random(9)
    for x in (-.3, .3):
        for i in range(6):
            box(r, "czolo", x, .45+i*.3, .492, .5, .24, .03, (IVORY, STEEL, SAGE)[(i+int(x*10)) % 3], .01)
            leds(r, x, .45+i*.3, .509, .3, .048, rng)
    for y in (.7, 1.75):
        box(r, "pas", 0, y, 0, 1.24, .07, 1.04, OCHRE)
    label(r, "crate", 0, 1.23, .515, .7, .35)
    for kx in SIDES:
        for kz in SIDES:
            beam(r, "lina", (kx*.56, 2.28, kz*.44), (0, 2.86, 0), .025, .025, STEEL)
    ball(r, "hak", 0, 2.88, 0, .08, OCHRE, 10, 6)


@model(4200, (.5, .25, 1))
def run31_cart(r):
    # Wózek serwisowy: laptop, części, kubek.
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "noga", (kx*.42, .08, kz*.24), (kx*.42, .98, kz*.24), .02, STEEL, 6)
            rod(r, "kolko", (kx*.42-.025, .06, kz*.24), (kx*.42+.025, .06, kz*.24), .06, INK, 10)
    for y in (.3, .92):
        box(r, "blat", 0, y, 0, .94, .04, .58, SAGE, .01)
    box(r, "laptop", -.15, .955, .02, .4, .02, .28, GRAPH)
    monitor(r, "mon_a", -.15, 1.09, -.15, .36, .21, GRAPH, .015)
    for i in range(3):
        box(r, "serwer", .02, .37+i*.1, 0, .7, .09, .46, (GRAPH, IVORY, STEEL)[i], .006)
        leds(r, 0, .37+i*.1, .234, .4, .024, random.Random(i))
    form(r, "kubek", .3, .1, [(.94, .04, .04, 0), (1.04, .045, .045, 0)], OCHRE, 10)
    wire(r, ringpts(.36, .55, .3, .12, "z", 14), .015, OCHRE, 5)
    rod(r, "raczka", (.52, .98, -.24), (.52, .98, .24), .02, OCHRE, 7)


if __name__ == "__main__":
    main("run31")
