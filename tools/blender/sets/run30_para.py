"""run30 „Para”: stara łaźnia miejska (basen z żurawiami, sklepienie, szatnie, sauny, pralnia, kotłownia).
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run30_para.py -- [--only run30_fountain] [--no-preview]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

GOLD, BRASS, COPPER, CREAM = "mat_run28_gold", "mat_vlt_brass", "mat_run30_copper", "mat_run30_cream"
TILE, WARMT, MOSAIC, POOL, VAULT = "mat_run30_tile", "mat_run30_tile_warm", "mat_run30_mosaic", "mat_run30_pool", "mat_run30_vault"
VELVET, INK, WALNUT, EMER, NAVY = "mat_blk_violet", "mat_vlt_dark", "mat_res_dark_walnut", "mat_vlt_emerald", "mat_mtr_navy"
LINEN, PINE, MARBLE, NERO, STEEL = "mat_blk_white", "mat_run6_plank", "mat_lux_marble_light", "mat_res_nero_marble", "mat_mtr_steel"
H = 3.6


def ball(r, name, x, y, z, rad, mat, seg=14, sy=1, sz=1, rows=8):
    form(r, name, x, z, [(y-rad*sy*cos(a), max(.004, rad*sin(a)), max(.004, rad*sin(a)*sz), 0) for a in (pi*i/rows for i in range(rows+1))], mat, seg)


def globe(r, x, y, z, rad, mat=WHITE):
    ball(r, "klosz", x, y, z, rad, mat, 16, rows=9)


def tapmodel(r, x, y, z, s=1):
    """Kran: korpus, wylewka ku +Z, dwa kurki."""
    rod(r, "korpus", (x, y, z), (x, y, z+.12*s), .035*s, BRASS, 8)
    wire(r, [(x, y, z+.1*s), (x, y+.05*s, z+.18*s), (x, y+.02*s, z+.25*s), (x, y-.05*s, z+.26*s)], .022*s, BRASS, 7)
    for k in SIDES:
        rod(r, "kurek", (x+k*.09*s, y, z), (x+k*.09*s, y, z+.09*s), .025*s, BRASS, 8)
        for a in (0, pi/2):
            rod(r, "motylek", (x+k*.09*s-.045*s*cos(a), y-.045*s*sin(a), z+.09*s), (x+k*.09*s+.045*s*cos(a), y+.045*s*sin(a), z+.09*s), .01*s, CREAM, 5)


# ───────────── architektura ─────────────
VW, VL = 11, 21


@model(16000, (.25, -.35, 1))
def run30_dome(r):
    # Sklepienie kolebkowe nad basenem: x ±11, z ±10,5; nasada w y 0, klucz 3,6 m; żebra, kasetony, świetlik, lunety.
    def arch(t, d=0):
        a = pi*t
        return ((VW+d)*cos(a), (3.6+d)*sin(a))
    n = 18
    bays = 6
    for i in range(n):
        if i in (8, 9):
            # Świetlik z witrażu: granat, błękit i pojedyncze pola fioletu oraz śniegu.
            for q in range(bays*3):
                z0, z1 = (-VL/2+VL*(q+w)/(bays*3) for w in (0, 1))
                m = (NAVY, NAVY, BLUE, NAVY, VIOLET, NAVY, NAVY, WHITE, NAVY)[(q*2+i*5) % 9]
                loft(r, "witraz", [[(x, y, z) for x, y in (arch(i/n), arch((i+1)/n), arch((i+1)/n, .12), arch(i/n, .12))] for z in (z0, z1)], m)
            continue
        t0, t1 = i/n, (i+1)/n
        (x0, y0), (x1, y1) = arch(t0), arch(t1)
        (X0, Y0), (X1, Y1) = arch(t0, .12), arch(t1, .12)
        loft(r, "plaszcz", [[(x0, y0, z), (x1, y1, z), (X1, Y1, z), (X0, Y0, z)] for z in (-VL/2, VL/2)], VAULT)
    for i in range(n):
        (x0, y0), (x1, y1) = arch(i/n), arch((i+1)/n)
        for j in range(bays+1):
            z = -VL/2+VL*j/bays
            beam(r, "zebro", (x0, y0-.02, z), (x1, y1-.02, z), .34, .3, CREAM, up=(0, 0, 1))
            beam(r, "zlota_listwa", (x0*.985, y0-.2, z), (x1*.985, y1-.2, z), .1, .06, GOLD, up=(0, 0, 1))
    for i in (0, 4, 8, 10, 14, 18):
        x, y = arch(i/n)
        beam(r, "platew", (x, y-.04, -VL/2), (x, y-.04, VL/2), .26, .22, CREAM)
    for j in range(bays):
        for q in (.33, .67):
            z = -VL/2+VL*(j+q)/bays
            (x0, y0), (x1, y1) = arch(8/n), arch(10/n)
            beam(r, "szpros", (x0, y0, z), (0, 3.58, z), .06, .1, GOLD)
            beam(r, "szpros", (0, 3.58, z), (x1, y1, z), .06, .1, GOLD)
    for k in SIDES:
        z = k*VL/2
        pts = [arch(i/24) for i in range(25)]
        prism(r, "luneta", pts, "z", *sorted((z, z+k*.12)), TILE)
        zz = z-k*.02
        wire(r, [(x*.55, .25+y*.72, zz) for x, y in pts], .07, GOLD, 6)
        # Witraż wschodzącego słońca: kliny barw wokół bursztynowej tarczy.
        rim = [(x*.55, .25+y*.72) for x, y in pts]
        for i in range(12):
            wedge = [(0, .28), *rim[i*2:i*2+3]]
            prism(r, "witraz", wedge, "z", *sorted((zz, zz+k*.03)), (BLUE, NAVY, VIOLET, NAVY)[i % 4])
        prism(r, "slonce", [(1.15*cos(pi*i/12), .28+1.0*sin(pi*i/12)) for i in range(13)], "z", *sorted((zz-k*.015, zz+k*.03)), AMBER)
        for i in range(2, 24, 2):
            x, y = pts[i]
            beam(r, "promien", (0, .28, zz), (x*.55, .25+y*.72, zz), .06, .06, CREAM, up=(0, 0, 1))


def column(h, cap):
    def build(r):
        form(r, "plinta", 0, 0, [(0, .36, .36, 0), (.14, .36, .36, 0)], NERO, 4)
        form(r, "baza", 0, 0, [(.12, .3, .3, 0), (.2, .32, .32, 0), (.28, .25, .25, 0), (.34, .27, .27, 0), (.4, .22, .22, 0)], GOLD, 20)
        form(r, "trzon_dol", 0, 0, [(.38, .225, .225, 0), (1.25, .225, .225, 0)], POOL, 20)
        wire(r, ringpts(0, 1.27, 0, .23, n=24), .035, GOLD, 6)
        form(r, "trzon", 0, 0, [(1.28, .21, .21, 0), (h-.62, .19, .19, 0)], CREAM, 16)
        for i in range(8):
            a = tau*i/8
            beam(r, "zlobek", (.2*cos(a), 1.32, .2*sin(a)), (.184*cos(a), h-.66, .184*sin(a)), .035, .02, cap, up=(cos(a), 0, sin(a)))
        form(r, "glowica", 0, 0, [(h-.62, .2, .2, 0), (h-.55, .27, .27, 0), (h-.48, .21, .21, 0), (h-.2, .36, .36, 0), (h-.14, .38, .38, 0)], GOLD, 16)
        for i in range(8):
            a = tau*i/8
            c, s = cos(a), sin(a)
            wire(r, [(.22*c, h-.46, .22*s), (.33*c, h-.3, .33*s), (.42*c, h-.24, .42*s), (.4*c, h-.33, .4*s)], .03, cap, 6)
        box(r, "abakus", 0, h-.07, 0, .8, .14, .8, CREAM, .02)
    return build


for _n, _h, _c in (("run30_column", H-.02, EMER), ("run30_column_warm", H-.02, COPPER)):
    _b = column(_h, _c)
    _b.__name__ = _n
    model(4000, (.5, .15, 1))(_b)


def wallmod(kind, low, up_mat, accent):
    def build(r):
        # Moduł ściany 3 × 3,6 m, tył z = 0: lamperia z glazury, pas mozaiki, pilastry i łuk.
        box(r, "tlo", 0, 1.8, .015, 3, 3.6, .03, up_mat)
        box(r, "lamperia", 0, .78, .04, 3, 1.4, .05, low)
        box(r, "cokol", 0, .1, .06, 3, .2, .09, NERO)
        box(r, "pas", 0, 1.56, .05, 3, .22, .07, MOSAIC)
        for y in (1.44, 1.68):
            box(r, "listwa", 0, y, .065, 3, .035, .1, GOLD)
        box(r, "gzyms", 0, 3.46, .06, 3, .16, .12, CREAM, .01)
        box(r, "gzyms_zloty", 0, 3.36, .05, 3, .04, .1, GOLD)
        for x in (-1.42, 1.42):
            box(r, "pilaster", x, 1.8, .06, .16, 3.3, .09, CREAM)
            box(r, "kapitel", x, 3.24, .08, .22, .16, .13, GOLD)
        if kind == "arch":
            pts = [(-.95, 1.72)]+[(-.95*cos(a), 2.25+.92*sin(a)) for a in (pi*i/14 for i in range(15))]+[(.95, 1.72)]
            prism(r, "nisza", pts, "z", .03, .045, POOL)
            wire(r, [(x, y, .05) for x, y in pts], .045, accent, 6)
            for i in range(5):
                a = pi*(i+.5)/5
                beam(r, "promien", (.25*cos(a), 1.9+.25*sin(a), .05), (.75*cos(a), 2.1+.8*sin(a), .05), .05, .02, GOLD, up=(0, 0, 1))
            form(r, "slonce", 0, .04, [(1.72, .24, .03, 0), (1.95, .2, .03, 0), (2.02, .08, .03, 0)], GOLD, 12)
        elif kind == "lamp":
            prism(r, "ramka", [(-.7, 1.95), (.7, 1.95), (.7, 3.15), (-.7, 3.15)], "z", .03, .05, low)
            wire(r, [(-.7, 1.95, .055), (.7, 1.95, .055), (.7, 3.15, .055), (-.7, 3.15, .055), (-.7, 1.95, .055)], .03, GOLD, 5)
            wire(r, [(0, 2.35, .05), (0, 2.3, .16), (0, 2.4, .22)], .03, BRASS, 6)
            globe(r, 0, 2.55, .22, .14)
    return build


for _n, _a in (("run30_wall_cold", ("plain", TILE, CREAM, BLUE)), ("run30_wall_cold_arch", ("arch", TILE, CREAM, BRASS)), ("run30_wall_cold_lamp", ("lamp", TILE, CREAM, BRASS)),
               ("run30_wall_warm", ("plain", WARMT, CREAM, AMBER)), ("run30_wall_warm_arch", ("arch", WARMT, CREAM, COPPER)), ("run30_wall_warm_lamp", ("lamp", WARMT, CREAM, COPPER))):
    _b = wallmod(*_a)
    _b.__name__ = _n
    model(4000, (.4, .1, 1))(_b)


def ext(kind):
    def build(r):
        # Elewacja frontowa 3 × 4 m, tył z = 0.
        box(r, "plyta", 0, 2, .05, 3, 4, .1, CREAM)
        box(r, "cokol", 0, .4, .1, 3, .8, .2, NERO, .02)
        box(r, "pas", 0, 3.35, .1, 3, .34, .12, MOSAIC)
        for y in (3.15, 3.55):
            box(r, "listwa", 0, y, .12, 3, .06, .18, GOLD)
        box(r, "gzyms", 0, 3.88, .16, 3, .2, .32, CREAM, .02)
        for x in (-1.36, 1.36):
            box(r, "pilaster", x, 1.95, .13, .28, 2.35, .12, TILE)
            box(r, "kapitel", x, 3.04, .15, .28, .16, .2, GOLD)
        if kind == "window":
            pts = [(-.8, 1.0)]+[(-.8*cos(a), 2.1+.75*sin(a)) for a in (pi*i/12 for i in range(13))]+[(.8, 1.0)]
            prism(r, "szyba", pts, "z", .1, .125, AMBER)
            wire(r, [(x, y, .13) for x, y in pts+pts[:1]], .06, WALNUT, 6)
            for x in (-.4, 0, .4):
                box(r, "szczebel", x, 1.9, .14, .04, 1.8, .03, WALNUT)
            box(r, "szczebel", 0, 2.1, .14, 1.6, .05, .03, WALNUT)
            box(r, "parapet", 0, .96, .18, 1.9, .1, .22, CREAM, .01)
        else:
            prism(r, "panel", [(-.85, 1.0), (.85, 1.0), (.85, 2.85), (-.85, 2.85)], "z", .1, .12, POOL)
            wire(r, [(-.85, 1.0, .125), (.85, 1.0, .125), (.85, 2.85, .125), (-.85, 2.85, .125), (-.85, 1.0, .125)], .04, GOLD, 5)
            for i in range(4):
                wire(r, [(-.7+1.4*j/16, 1.35+i*.4+.09*sin(j*tau/8), .13) for j in range(17)], .03, (CREAM, GOLD)[i % 2], 5)
    return build


for _n, _k in (("run30_ext_window", "window"), ("run30_ext_panel", "panel")):
    _b = ext(_k)
    _b.__name__ = _n
    model(3000, (.4, .1, 1))(_b)


@model(3500, (.5, .1, 1))
def run30_portal(r):
    # Portal wejściowy: prześwit 2,6 × 2,8 m, front +Z, z łukiem, falami i daszkiem.
    for k in SIDES:
        box(r, "slup", k*1.65, 1.6, .3, .5, 3.2, .6, TILE, .02)
        box(r, "cokol", k*1.65, .25, .32, .62, .5, .7, NERO, .02)
        box(r, "kapitel", k*1.65, 3.2, .32, .64, .2, .7, GOLD, .02)
        wire(r, [(k*1.65, 2.5, .6), (k*1.65, 2.45, .78), (k*1.65, 2.55, .84)], .035, BRASS, 6)
        globe(r, k*1.65, 2.75, .84, .19)
    box(r, "belka", 0, 3.55, .3, 4.2, .55, .7, CREAM, .02)
    pts = [(2.1*cos(a), 3.8+1.15*sin(a)) for a in (pi*i/18 for i in range(19))]
    prism(r, "tympanon", pts, "z", .05, .5, POOL)
    wire(r, [(x, y, .5) for x, y in pts], .09, GOLD, 6)
    for i in range(3):
        wire(r, [(x, 4.0+i*.26+.06*sin(x*7+i), .53) for x in (-(1.55-i*.42)+(3.1-i*.84)*j/20 for j in range(21))], .035, (WHITE, CREAM, GOLD)[i], 5)
    for i in range(13):
        a = pi*(i+.5)/13
        rod(r, "zarowka", (2.2*cos(a), 3.8+1.25*sin(a), .42), (2.2*cos(a), 3.8+1.25*sin(a), .52), .06, AMBER, 7)


@model(2600)
def run30_rail(r):
    # Balustrada 2 m: mosiężna poręcz i fale.
    for x in (-.945, .945):
        rod(r, "slupek", (x, 0, 0), (x, 1.02, 0), .035, BRASS, 8)
        ball(r, "galka", x, 1.05, 0, .055, GOLD, 8)
    rod(r, "porecz", (-.96, 1.0, 0), (.96, 1.0, 0), .035, BRASS, 8)
    rod(r, "dol", (-.96, .12, 0), (.96, .12, 0), .025, BRASS, 7)
    for i in range(3):
        wire(r, [(-.93+1.86*j/24, .32+i*.22+.08*sin(j*tau/8+i*.9), 0) for j in range(25)], .02, (EMER, CREAM, EMER)[i], 5)


@model(6000, (.4, -.2, 1))
def run30_chandelier(r):
    # Żyrandol z kloszy-kropli; punkt zawieszenia w y 0, dół −2,2.
    rod(r, "lancuch", (0, 0, 0), (0, -1.0, 0), .025, BRASS, 6)
    form(r, "podsufitka", 0, 0, [(-.12, .03, .03, 0), (-.1, .12, .12, 0), (0, .16, .16, 0)], BRASS, 12)
    for q, y, n in ((1.1, -1.5, 8), (.6, -1.15, 5)):
        wire(r, ringpts(0, y, 0, q, n=36), .035, GOLD, 6)
        for i in range(n):
            a = tau*i/n
            c, s = cos(a), sin(a)
            wire(r, [(0, -.95, 0), (q*.5*c, y+.12, q*.5*s), (q*c, y, q*s)], .018, BRASS, 5)
            globe(r, q*c, y-.2, q*s, .13, WHITE)
    form(r, "kropla", 0, 0, [(-2.1, .01, .01, 0), (-1.95, .1, .1, 0), (-1.8, .13, .13, 0), (-1.6, .06, .06, 0), (-1.45, .02, .02, 0)], BLUE, 14)


@model(1500, (.4, -.1, 1))
def run30_pendant(r):
    # Lampa: mosiężna obręcz z mlecznym kloszem; zawieszenie w y 0, dół −0,75.
    rod(r, "pret", (0, 0, 0), (0, -.4, 0), .016, BRASS, 6)
    form(r, "podsufitka", 0, 0, [(-.05, .03, .03, 0), (-.03, .09, .09, 0), (0, .09, .09, 0)], BRASS, 12)
    globe(r, 0, -.56, 0, .19)
    wire(r, ringpts(0, -.56, 0, .2, n=22), .022, BRASS, 5)
    form(r, "czapka", 0, 0, [(-.44, .12, .12, 0), (-.38, .05, .05, 0), (-.36, .02, .02, 0)], BRASS, 12)


# ───────────── basen ─────────────

def crane(r, x, y, z, s, yaw, neck_up):
    """Żuraw z mosiądzu: przód +Z obrócony o yaw."""
    c, q = cos(yaw), sin(yaw)

    def at(px, py, pz):
        return (x+s*(px*c+pz*q), y+s*py, z+s*(-px*q+pz*c))
    body = [(-.55, .92, .06), (-.35, 1.0, .19), (-.05, 1.08, .25), (.25, 1.16, .2), (.42, 1.26, .1)]
    rings = [[at(w*cos(a), py+w*.85*sin(a), pz) for a in (tau*i/12 for i in range(12))] for pz, py, w in body]
    loft(r, "tulow", rings, CREAM)
    neck = [(0, 1.24, .38), (0, 1.42, .52), (0, 1.62, .5), (0, 1.84, .42), (0, 2.02, .48), (0, 2.1, .58)] if neck_up else [(0, 1.24, .38), (0, 1.34, .6), (0, 1.3, .84), (0, 1.12, 1.0), (0, .98, 1.08)]
    wire(r, [at(*p) for p in neck], .055*s, CREAM, 8)
    e = neck[-1]
    d = (0, .02, 1) if neck_up else (0, -.75, .5)
    h = at(*e)
    ball(r, "leb", *h, .085*s, CREAM, 10)
    rod(r, "dziob", h, at(e[0], e[1]+d[1]*.34, e[2]+d[2]*.34), .025*s, GOLD, 7)
    for k in SIDES:
        rod(r, "noga", at(k*.09, 1.0, -.02), at(k*.1, .5, .05), .025*s, BRASS, 6)
        rod(r, "noga", at(k*.1, .5, .05), at(k*.1, 0, -.02), .022*s, BRASS, 6)
        rows = []
        for i in range(7):
            t = i/6
            rows.append([at(k*(.2+1.25*t), 1.2+.55*sin(t*1.9)+.05, .25-.35*t), at(k*(.2+1.12*t), 1.12+.4*sin(t*1.9)-.02, -.35-.28*t+.25*t*t)])
        blanket(r, "skrzydlo", rows, CREAM if neck_up else GOLD, .03*s)
        wire(r, [row[0] for row in rows], .03*s, GOLD, 6)
        for row in rows[1:]:
            wire(r, row, .014*s, GOLD, 4)
    rows = [[at(u*.12, .95, -.5), at(u*.26, .82, -.92)] for u in (-1, -.5, 0, .5, 1)]
    blanket(r, "ogon", rows, GOLD, .025*s)


@model(16000, (.5, .25, 1))
def run30_fountain(r):
    # Fontanna z trzema żurawiami: y 0 = dno basenu; misy, skała, strugi wody.
    form(r, "cokol", 0, 0, [(0, 1.7, 1.7, 0), (.5, 1.7, 1.7, 0), (.62, 1.8, 1.8, 0), (.8, 1.8, 1.8, 0), (.86, 1.6, 1.6, 0), (.86, .5, .5, 0)], MOSAIC, 28)
    wire(r, ringpts(0, .72, 0, 1.81, n=40), .05, GOLD, 6)
    form(r, "trzon", 0, 0, [(.8, .62, .62, 0), (1.0, .42, .42, 0), (1.5, .34, .34, 0), (1.75, .5, .5, 0), (1.95, 1.05, 1.05, 0), (2.08, 1.12, 1.12, 0), (2.12, 1.02, 1.02, 0), (2.02, .3, .3, 0)], CREAM, 24)
    wire(r, ringpts(0, 2.09, 0, 1.12, n=32), .04, GOLD, 6)
    form(r, "woda", 0, 0, [(2.05, .98, .98, 0), (2.07, .98, .98, 0)], BLUE, 24)
    crane(r, 0, 2.05, 0, 1.05, 0, True)
    for i in range(3):
        a = tau*i/3+.6
        crane(r, 1.1*sin(a), .86, 1.1*cos(a), .8, a, i == 1)
        for w in (-.25, .25):
            b = a+w+tau/6
            wire(r, [((1.1+.06*t)*sin(b), 2.05-.035*t*t, (1.1+.06*t)*cos(b)) for t in range(6)], .028, WHITE, 5)


@model(4500, (.5, .4, 1))
def run30_plunge(r):
    # Misa z zimną wodą 2,6 × 2,6 m, rant 0,62 m, schodek i poręcz od +Z.
    for x, z, w, d in ((0, -1.15, 2.6, .3), (0, 1.15, 2.6, .3), (-1.15, 0, .3, 2.0), (1.15, 0, .3, 2.0)):
        box(r, "rant", x, .28, z, w, .56, d, TILE)
        box(r, "kapa", x, .59, z, w+.06, .08, d+.06, CREAM, .015)
    box(r, "dno", 0, .1, 0, 2.0, .2, 2.0, POOL)
    box(r, "woda", 0, .47, 0, 2.0, .02, 2.0, BLUE)
    box(r, "stopien", 0, .15, 1.48, 1.2, .3, .36, CREAM, .01)
    for k in SIDES:
        wire(r, [(k*.5, .05, 1.6), (k*.5, 1.0, 1.55), (k*.5, 1.1, 1.3), (k*.5, 1.0, 1.0), (k*.5, .4, .95)], .028, BRASS, 7)
    for i in range(9):
        a = i*2.4
        chunk(r, "lod", (.75*sin(a)*(.35+.08*i), .5, .75*cos(a)*(.35+.08*i)), (.2, .14, .18), (20*i, 35*i, 0), GLASS if i % 3 else LINEN)


@model(5000, (.5, .45, 1))
def run30_hotpool(r):
    # Okrągła gorąca misa r = 2,5 m z rantem do siedzenia i złotym słońcem na dnie.
    form(r, "misa", 0, 0, [(0, 2.5, 2.5, 0), (.44, 2.5, 2.5, 0), (.5, 2.6, 2.6, 0), (.6, 2.6, 2.6, 0), (.62, 2.1, 2.1, 0), (.3, 2.05, 2.05, 0), (.28, .01, .01, 0)], WARMT, 40)
    form(r, "kapa", 0, 0, [(.605, 2.62, 2.62, 0), (.66, 2.62, 2.62, 0), (.665, 2.1, 2.1, 0), (.61, 2.08, 2.08, 0)], MARBLE, 40)
    form(r, "woda", 0, 0, [(.6, 2.07, 2.07, 0), (.635, 2.07, 2.07, 0), (.636, .01, .01, 0)], EMER, 40)
    wire(r, ringpts(0, .3, 0, 2.52, n=48), .045, COPPER, 6)
    for i in range(16):
        a = tau*i/16
        rod(r, "guz", (2.5*cos(a), .16, 2.5*sin(a)), (2.55*cos(a), .16, 2.55*sin(a)), .06, COPPER, 8)
    for i in range(4):
        a = tau*i/4+.4
        c, s = cos(a), sin(a)
        wire(r, [(2.35*c, .66, 2.35*s), (2.3*c, .95, 2.3*s), (2.05*c, 1.02, 2.05*s), (1.9*c, .86, 1.9*s)], .04, BRASS, 7)
        for t in range(3):
            ball(r, "para", (1.85-.02*t)*c, .8-.1*t, (1.85-.02*t)*s, .03, WHITE, 6, rows=4)


@model(2600, (.5, .3, 1))
def run30_ladder(r):
    # Drabinka basenowa; brzeg w z = 0, woda od +Z, y 0 = posadzka.
    for x in (-.26, .26):
        wire(r, [(x, 0, -.35), (x, .75, -.35), (x, .92, -.2), (x, .92, 0), (x, .7, .12), (x, -1.1, .12)], .025, BRASS, 7)
    for y in (-.95, -.65, -.35):
        box(r, "szczebel", 0, y, .12, .52, .04, .12, CREAM)


@model(2000, (.6, .4, 1))
def run30_duck(r):
    # Gumowa kaczka-prezes w koronie, 0,6 m; pływa w basenie (y 0 = lustro wody).
    form(r, "kadlub", 0, 0, [(-.08, .12, .16, 0), (0, .24, .3, 0), (.12, .27, .33, 0), (.24, .18, .24, -.02), (.28, .03, .04, -.02)], "mat_run29_ochre", 16)
    ball(r, "leb", 0, .42, .14, .16, "mat_run29_ochre", 14)
    chunk(r, "dziob", (0, .4, .32), (.14, .045, .14), (0, 0, 0), GOLD)
    for k in SIDES:
        ball(r, "oko", k*.08, .47, .26, .024, INK, 7, rows=5)
        chunk(r, "skrzydlo", (k*.25, .17, -.04), (.06, .13, .28), (10, 0, 0), "mat_run29_ochre")
    chunk(r, "ogon", (0, .24, -.32), (.14, .1, .14), (35, 0, 0), "mat_run29_ochre")
    form(r, "korona", 0, .14, [(.55, .09, .09, 0), (.62, .1, .1, 0)], GOLD, 10)
    for i in range(5):
        a = tau*i/5
        rod(r, "zab", (.09*cos(a), .61, .14+.09*sin(a)), (.11*cos(a), .7, .14+.11*sin(a)), .02, GOLD, 5)


# ───────────── wyposażenie łaźni ─────────────

@model(2600, (.5, .3, 1))
def run30_bench(r):
    # Marmurowa ława 2 m na wspornikach-ślimacznicach.
    slab(r, "blat", 0, .43, 0, 2.0, .09, .56, .06, MARBLE)
    for x in (-.72, .72):
        prism(r, "noga", [(-.22, 0), (.22, 0), (.16, .1), (.12, .26), (.24, .42), (-.24, .42), (-.12, .26), (-.16, .1)], "x", x-.09, x+.09, TILE)
        for z in (-.26, .26):
            rod(r, "slimak", (x-.1, .36, z*.8), (x+.1, .36, z*.8), .05, GOLD, 10)
    beam(r, "pas", (-.63, .16, 0), (.63, .16, 0), .06, .08, BRASS)


@model(3500, (.5, .3, 1))
def run30_basin(r):
    # Kurna: marmurowa misa przy ścianie z kranem, miedzianą czarką i ręcznikiem; tył z = 0.
    box(r, "plyta", 0, .95, .04, 1.1, 1.5, .08, MOSAIC)
    wire(r, [(-.55, .2, .08), (-.55, 1.7, .08), (.55, 1.7, .08), (.55, .2, .08)], .035, GOLD, 5)
    form(r, "noga", 0, .42, [(0, .2, .18, 0), (.08, .2, .18, 0), (.2, .12, .11, 0), (.5, .14, .13, 0)], MARBLE, 14)
    form(r, "misa", 0, .42, [(.48, .16, .14, 0), (.62, .36, .32, 0), (.78, .42, .36, 0), (.82, .42, .36, 0), (.8, .34, .28, 0), (.66, .22, .18, 0), (.65, .01, .01, 0)], MARBLE, 20)
    form(r, "woda", 0, .42, [(.73, .3, .25, 0), (.74, .3, .25, 0)], BLUE, 18)
    tapmodel(r, 0, 1.15, .08, 1.3)
    form(r, "czarka", .3, .62, [(.83, .05, .05, 0), (.86, .11, .11, 0), (.92, .12, .12, 0), (.9, .1, .1, 0)], COPPER, 12)
    blanket(r, "recznik", [[(-.44+.11*j, 1.45-.16*t, .1+.018*sin(j*2+t)) for j in range(4)] for t in range(5)], VELVET, .018)


@model(4500, (.4, .15, 1))
def run30_showers(r):
    # Rząd trzech natrysków z przepierzeniami, 3 m, tył z = 0.
    box(r, "tlo", 0, 1.25, .03, 3.0, 2.5, .06, POOL)
    rod(r, "rura", (-1.45, 2.3, .14), (1.45, 2.3, .14), .04, BRASS, 8)
    for x in (-1.5, -.5, .5, 1.5):
        box(r, "scianka", x*.985, 1.0, .5, .07, 1.7, .95, TILE)
        box(r, "kapa", x*.985, 1.87, .5, .11, .06, 1.0, CREAM)
        rod(r, "noga", (x*.985, 0, .92), (x*.985, .2, .92), .03, BRASS, 7)
    for x in (-1, 0, 1):
        wire(r, [(x, 2.3, .14), (x, 2.42, .3), (x, 2.36, .5)], .025, BRASS, 6)
        form(r, "sitko", x, .5, [(2.24, .14, .14, 0), (2.27, .14, .14, 0), (2.36, .04, .04, 0)], BRASS, 14)
        for k in SIDES:
            rod(r, "kurek", (x+k*.12, 1.2, .06), (x+k*.12, 1.2, .15), .045, (AMBER if k < 0 else BLUE), 10)
        for i in range(4):
            a = tau*i/4+.4
            rod(r, "struga", (x+.07*cos(a), 2.2, .5+.07*sin(a)), (x+.11*cos(a), 1.75-.12*i, .5+.11*sin(a)), .008, WHITE, 4)
    box(r, "odplyw", 0, .015, .5, 2.8, .03, .16, BRASS)


@model(3000, (.4, .3, 1))
def run30_bucket(r):
    # Wiadro z lodowatą wodą na belce: 2,6 m, łańcuszek z rączką.
    box(r, "stopa", 0, .05, 0, 1.3, .1, 1.1, TILE, .02)
    for x in (-.55, .55):
        beam(r, "slup", (x, .1, -.4), (x, 2.55, -.4), .1, .1, WALNUT)
        beam(r, "ramie", (x, 2.2, -.4), (x, 2.55, .05), .07, .07, WALNUT)
    beam(r, "belka", (-.6, 2.5, .05), (.6, 2.5, .05), .1, .1, WALNUT)
    form(r, "wiadro", 0, .05, [(1.85, .24, .24, 0), (2.3, .31, .31, 0), (2.28, .27, .27, 0), (2.2, .26, .26, 0), (2.2, .01, .01, 0)], PINE, 16)
    for y, q in ((1.95, .262), (2.2, .3)):
        wire(r, ringpts(0, y, .05, q, n=24), .02, COPPER, 5)
    wire(r, [(.3, 2.2, .05), (.42, 1.8, .1), (.42, 1.3, .1)], .012, BRASS, 5)
    ball(r, "raczka", .42, 1.24, .1, .05, CREAM, 8)


def lockers(open_at):
    def build(r):
        # Szafki 2,1 × 0,55 × 2,05 m: trzy kolumny po dwie skrytki, żaluzje, mosiężne numery.
        box(r, "korpus", 0, 1.05, -.03, 2.1, 1.9, .48, WALNUT)
        box(r, "cokol", 0, .06, 0, 2.1, .12, .52, NERO)
        box(r, "wieniec", 0, 2.02, 0, 2.18, .08, .6, WALNUT, .02)
        for i in range(3):
            for j in range(2):
                x, y = -.69+i*.69, .56+j*.93
                if (i, j) == open_at:
                    box(r, "wnetrze", x, y, .215, .6, .84, .02, INK)
                    chunk(r, "drzwi", (x-.42, y, .46), (.03, .82, .55), (0, -18, 0), EMER)
                    blanket(r, "recznik", [[(x-.16+.09*q, y+.3-.12*t, .24+.02*sin(q*2)) for q in range(4)] for t in range(5)], VELVET, .02)
                    continue
                box(r, "drzwi", x, y, .225, .62, .85, .04, EMER)
                for t in range(4):
                    chunk(r, "zaluzja", (x, y+.32-.06*t, .252), (.42, .035, .02), (25, 0, 0), WALNUT)
                rod(r, "numer", (x, y+.02, .245), (x, y+.02, .262), .075, BRASS, 12)
                rod(r, "galka", (x+.24, y-.05, .245), (x+.24, y-.05, .285), .026, BRASS, 8)
    return build


for _n, _o in (("run30_lockers", None), ("run30_lockers_open", (1, 1))):
    _b = lockers(_o)
    _b.__name__ = _n
    model(2600, (.5, .2, 1))(_b)


@model(9000, (.4, .3, 1))
def run30_reception(r):
    # Lada recepcji 4,4 m, klient od +Z: marmurowy blat, dzwonek, ręczniki, tablica z kluczami za plecami osobno.
    pts = [(-2.2, -.4), (2.2, -.4), (2.2, .1), (1.9, .4), (-1.9, .4), (-2.2, .1)]
    prism(r, "cokol", [(x*.98, z*.95) for x, z in pts], "y", 0, .14, NERO)
    prism(r, "korpus", [(x*.97, z*.92) for x, z in pts], "y", .14, 1.02, TILE)
    prism(r, "blat", pts, "y", 1.02, 1.1, MARBLE)
    box(r, "pas", 0, .8, .375, 3.7, .16, .03, MOSAIC)
    for i in range(7):
        x = -1.65+i*.55
        box(r, "lezena", x, .5, .385, .06, .62, .03, GOLD)
    form(r, "dzwonek", .5, .15, [(1.1, .09, .09, 0), (1.13, .09, .09, 0), (1.17, .07, .07, 0), (1.2, .02, .02, 0), (1.22, .02, .02, 0)], GOLD, 14)
    for i in range(3):
        for j in range(4-i):
            slab(r, "recznik", -1.6+i*.42, 1.13+j*.055, .02, .36, .05, .26, .025, (LINEN, VELVET, EMER)[(i+j) % 3])
    box(r, "ksiega", 1.2, 1.12, .0, .5, .04, .34, WALNUT)
    box(r, "kartki", 1.2, 1.145, .0, .46, .02, .3, LINEN)
    form(r, "lampa_stopa", 1.75, -.1, [(1.1, .1, .1, 0), (1.13, .1, .1, 0), (1.16, .02, .02, 0), (1.45, .02, .02, 0)], BRASS, 12)
    globe(r, 1.75, 1.56, -.1, .13)


@model(6000, (.35, .1, 1))
def run30_keyboard(r):
    # Tablica z kluczami i przegródkami 3 × 1,7 m; tył z = 0.
    box(r, "plyta", 0, .85, .06, 3.0, 1.7, .12, WALNUT, .01)
    box(r, "gzyms", 0, 1.72, .1, 3.12, .1, .22, GOLD, .01)
    for i in range(9):
        for j in range(4):
            x, y = -1.3+i*.325, .28+j*.38
            box(r, "wneka", x, y, .122, .27, .3, .006, INK)
            if (i*5+j*3) % 7:
                rod(r, "haczyk", (x, y+.09, .12), (x, y+.09, .17), .01, BRASS, 5)
                form(r, "brelok", x, .165, [(y-.1, .035, .012, 0), (y-.06, .05, .014, 0), (y, .03, .012, 0), (y+.08, .008, .008, 0)], (GOLD, EMER, CREAM)[(i+j) % 3], 8)
            else:
                chunk(r, "list", (x, y-.05, .15), (.18, .02, .1), (12, 10, 0), LINEN)


@model(4500, (.5, .3, 1))
def run30_turnstile(r):
    # Bramka obrotowa 1 m z okrągłą kabłąkową obudową.
    for x in (-.5, .5):
        form(r, "slup", x, 0, [(0, .17, .3, 0), (.1, .17, .3, 0), (.16, .12, .24, 0), (.86, .12, .24, 0), (.96, .15, .28, 0), (1.02, .05, .12, 0)], TILE, 16)
        for y in (.18, .84):
            wire(r, [(x+.125*cos(a), y, .245*sin(a)) for a in (tau*i/18 for i in range(19))], .02, GOLD, 5)
    for i in range(3):
        a = tau*i/3-.5
        rod(r, "ramie", (-.38, .74, 0), (-.38+.6*max(.35, abs(cos(a))), .74+.3*sin(a), .32*cos(a+1)), .025, BRASS, 7)
    ball(r, "piasta", -.37, .74, 0, .07, BRASS, 10)


@model(3200, (.5, .25, 1))
def run30_towels(r):
    # Regał z ręcznikami i drewniakami 1,6 × 1,9 m, tył z = 0.
    for x in (-.78, .78):
        box(r, "bok", x, .95, .2, .05, 1.9, .4, WALNUT)
    for j in range(5):
        y = .08+j*.45
        box(r, "polka", 0, y, .2, 1.56, .04, .4, WALNUT)
        if j < 4:
            for i in range(4):
                x = -.57+i*.38
                if j == 0:
                    for k in SIDES:
                        slab(r, "chodak", x+k*.06, y+.05, .22, .09, .05, .25, .03, PINE)
                        chunk(r, "pasek", (x+k*.06, y+.1, .28), (.09, .03, .06), (0, 0, 0), INK)
                else:
                    for t in range(2+(i+j) % 3):
                        rod(r, "rulon", (x-.14, y+.09+t*.1, .2), (x+.14, y+.09+t*.1, .2), .055, (LINEN, VELVET, EMER, CREAM)[(i+j+t) % 4], 10)


# ───────────── sauny ─────────────

@model(3500, (.5, .4, 1))
def run30_sauna_bench(r):
    # Trójstopniowa ława sauny 3 × 1,8 m, front +Z.
    for j in range(3):
        y, z = .42+j*.42, .55-j*.6
        for i in range(4):
            box(r, "deska", 0, y, z+.21-i*.14, 3.0, .05, .115, PINE, .01)
        for x in (-1.4, 0, 1.4):
            box(r, "noga", x, y/2, z, .08, y, .46, WALNUT)
        box(r, "czolo", 0, y-.12, z+.27, 3.0, .1, .03, PINE)
        box(r, "led", 0, y-.19, z+.265, 2.9, .025, .015, AMBER)
    for x, y in ((-1.1, 1.35), (.9, .93)):
        slab(r, "recznik", x, y, -.65 if y > 1 else -.05, .5, .05, .36, .025, VELVET)


@model(6000, (.5, .3, 1))
def run30_stove(r):
    # Piec z kamieniami 1,3 m, bariera z listew, wiadro i chochla.
    box(r, "korpus", 0, .55, 0, .8, .8, .7, NERO, .04)
    for x in (-.34, .34):
        for z in (-.28, .28):
            rod(r, "noga", (x, 0, z), (x, .16, z), .04, METAL, 8)
    box(r, "palenisko", 0, .5, .355, .46, .32, .02, AMBER)
    for i in range(5):
        box(r, "ruszt", -.18+i*.09, .5, .37, .025, .34, .02, INK)
    for k in SIDES:
        box(r, "zebro", k*.42, .55, 0, .03, .7, .6, COPPER)
    for i in range(22):
        a, q = i*2.4, .07*sqrt(i)
        ball(r, "kamien", q*cos(a), 1.0+.09*(1-q/.35)+.04*sin(i*3.1), q*sin(a)*.85, .1+.02*sin(i*1.7), (CONCRETE, "mat_canal_stone_wall")[i % 2], 7, sy=.75, rows=5)
    for x in (-.62, .62):
        for z in (-.5, 0, .5):
            box(r, "slupek", x, .5, z, .06, 1.0, .06, PINE)
        for y in (.35, .65, .95):
            box(r, "listwa", x, y, 0, .035, .08, 1.12, PINE)
    for y in (.35, .95):
        box(r, "listwa", 0, y, .56, 1.28, .07, .035, PINE)
    rod(r, "komin", (0, 1.0, -.25), (0, 2.6, -.25), .09, METAL, 12)


@model(1600, (.5, .5, 1))
def run30_pail(r):
    # Wiaderko z chochlą, 0,45 m.
    form(r, "wiadro", 0, 0, [(0, .15, .15, 0), (.3, .19, .19, 0), (.29, .165, .165, 0), (.24, .16, .16, 0), (.24, .01, .01, 0)], PINE, 14)
    for y, q in ((.06, .165), (.24, .185)):
        wire(r, ringpts(0, y, 0, q, n=20), .014, COPPER, 5)
    wire(r, [(-.19, .28, 0), (-.12, .44, 0), (.12, .44, 0), (.19, .28, 0)], .012, BRASS, 5)
    rod(r, "trzonek", (.02, .24, .03), (.26, .52, .1), .014, PINE, 6)


# ───────────── pralnia ─────────────

@model(6000, (.45, .15, 1))
def run30_washer(r):
    # Bęben pralniczy 1,5 × 1,3 × 1,9 m, okno od +Z (r 0,45, środek y 0,95, z 0,62); bęben kręci się osobno.
    box(r, "korpus", 0, .95, -.05, 1.5, 1.7, 1.2, "mat_mtr_steel", .05)
    box(r, "cokol", 0, .06, -.05, 1.56, .12, 1.24, INK)
    box(r, "panel", 0, 1.68, .56, 1.4, .3, .06, EMER, .02)
    ring = ringpts(0, .95, .56, .56, "z", 32)
    wire(r, ring, .08, BRASS, 8)
    rod(r, "wnetrze", (0, .95, .54), (0, .95, .556), .52, INK, 28)
    for i in range(3):
        rod(r, "guzik", (-.5+i*.14, 1.68, .59), (-.5+i*.14, 1.68, .62), .04, (AMBER, GREEN, WHITE)[i], 10)
    rod(r, "zegar", (.4, 1.68, .59), (.4, 1.68, .61), .1, CREAM, 18)
    rod(r, "wskazowka", (.4, 1.68, .615), (.45, 1.74, .615), .01, INK, 4)
    box(r, "zawias", -.62, .95, .6, .12, .3, .08, BRASS)
    chunk(r, "klamka", (.62, .95, .66), (.06, .26, .06), (0, 0, 0), BRASS)
    for x in (-.5, .5):
        rod(r, "rura", (x, 1.8, -.4), (x, 2.4, -.4), .06, COPPER, 10)
        form(r, "kolnierz", x, -.4, [(1.8, .1, .1, 0), (1.86, .1, .1, 0)], BRASS, 12)


@model(2500, (.3, .1, 1))
def run30_drum(r):
    # Zawartość bębna r 0,5: obręcz, żebra i kotłujące się pranie; oś Z, środek w 0.
    wire(r, ringpts(0, 0, 0, .47, "z", 28), .03, STEEL, 6)
    for i in range(3):
        a = tau*i/3
        beam(r, "zebro", (.45*cos(a), .45*sin(a), 0), (.24*cos(a+.2), .24*sin(a+.2), 0), .04, .05, STEEL, up=(0, 0, 1))
    for i, m in enumerate((LINEN, VELVET, LINEN, EMER, CREAM, LINEN)):
        a = i*1.05
        ball(r, "pranie", .25*cos(a), .25*sin(a), .01, .16, m, 9, sy=.75, sz=.25, rows=6)


@model(5000, (.4, .2, 1))
def run30_mangle(r):
    # Magiel 2,4 m: dwa walce, prześcieradło, koło zamachowe.
    for x in (-1.1, 1.1):
        prism(r, "stojak", [(-.45, 0), (.45, 0), (.3, .5), (.22, 1.35), (-.22, 1.35), (-.3, .5)], "x", x-.07, x+.07, EMER)
        for y in (.82, 1.1):
            rod(r, "lozysko", (x-.1, y, 0), (x+.1, y, 0), .1, BRASS, 12)
    rod(r, "walec", (-1.03, 1.12, 0), (1.03, 1.12, 0), .15, LINEN, 18)
    rod(r, "walec", (-1.03, .8, 0), (1.03, .8, 0), .15, STEEL, 18)
    blanket(r, "przescieradlo", [[(-.8+.32*j, y, z+.015*sin(j*1.7+i)) for j in range(6)] for i, (y, z) in enumerate(((.98, -.6), (.97, -.3), (.96, 0), (.97, .25), (.86, .42), (.55, .5), (.3, .52)))], LINEN, .02)
    wire(r, ringpts(1.3, .95, 0, .42, "x", 28), .045, COPPER, 7)
    for i in range(5):
        a = tau*i/5
        rod(r, "szprycha", (1.3, .95, 0), (1.3, .95+.4*cos(a), .4*sin(a)), .022, COPPER, 6)
    rod(r, "korba", (1.3, 1.25, .2), (1.52, 1.25, .2), .03, WALNUT, 8)
    box(r, "stol", 0, .92, -.72, 2.0, .05, .5, PINE)


@model(3000, (.4, .15, 1))
def run30_sheets(r):
    # Sznur z praniem 4 m, wysokość zawieszenia 2,3 m; słupki po bokach.
    for x in (-2, 2):
        rod(r, "slupek", (x, 0, 0), (x, 2.4, 0), .04, STEEL, 8)
        form(r, "stopa", x, 0, [(0, .2, .2, 0), (.05, .2, .2, 0), (.07, .05, .05, 0)], INK, 12)
    wire(r, [(-2+4*i/12, 2.3-.12*sin(pi*i/12), 0) for i in range(13)], .012, INK, 5)
    for x0, w, h, m, ph in ((-1.75, 1.2, 1.6, LINEN, 0), (-.4, .5, .85, VELVET, 1), (.25, 1.35, 1.5, LINEN, 2)):
        cols = 9
        blanket(r, "plotno", [[(x0+w*j/(cols-1), 2.3-.12*sin(pi*(x0+w*j/(cols-1)+2)/4)-h*t/5, .05*sin(j*1.3+ph)*(t/5)+.03*sin(t+j*.7)) for j in range(cols)] for t in range(6)], m, .018)
        for j in (0, 1):
            xx = x0+w*(.08+.84*j)
            box(r, "klamerka", xx, 2.3-.12*sin(pi*(xx+2)/4), 0, .03, .1, .04, PINE)


@model(4000, (.5, .3, 1))
def run30_cart(r):
    # Wózek z praniem 1,2 × 0,8 m.
    loft(r, "kosz", [[(sx*w, y, sz*d) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, d in ((.25, .5, .32), (.85, .6, .4))], EMER)
    wire(r, [(-.6, .87, -.4), (.6, .87, -.4), (.6, .87, .4), (-.6, .87, .4), (-.6, .87, -.4)], .03, BRASS, 6)
    for x in (-.42, .42):
        for z in (-.26, .26):
            rod(r, "kolo", (x-.03, .09, z), (x+.03, .09, z), .09, RUBBER, 12)
            rod(r, "widelec", (x, .1, z), (x, .27, z), .02, STEEL, 6)
    for i, m in enumerate((LINEN, CREAM, VELVET, LINEN, EMER, LINEN, CREAM)):
        a = i*2.4
        ball(r, "pranie", .3*cos(a)*(.5+.07*i), .86+.05*sin(i*2), .2*sin(a)*(.5+.07*i), .2, m, 9, sy=.6, rows=6)


# ───────────── kotłownia ─────────────

@model(14000, (.45, .2, 1))
def run30_boiler(r):
    # Kocioł „Bożena” 5 × 2,6 × 3,2 m: miedziany walec wzdłuż X, drzwiczki i tablica zegarów od +Z.
    ybody = 1.65
    for x in (-1.7, 0, 1.7):
        prism(r, "siodlo", [(-1.05, 0), (1.05, 0), (.9, .75), (.5, .5), (-.5, .5), (-.9, .75)], "x", x-.18, x+.18, NERO)
    rod(r, "walec", (-2.3, ybody, 0), (2.3, ybody, 0), 1.2, COPPER, 32)
    for k in SIDES:
        loft(r, "dennica", [[(k*x, ybody+q*cos(a), q*sin(a)) for a in (tau*i/32 for i in range(32))] for x, q in ((2.3, 1.2), (2.48, 1.05), (2.58, .7), (2.62, .05))], COPPER)
    for x in (-2.25, -1.15, 0, 1.15, 2.25):
        wire(r, ringpts(x, ybody, 0, 1.22, "x", 36), .055, BRASS, 6)
        for i in range(16):
            a = tau*i/16
            rod(r, "nit", (x, ybody+1.24*cos(a), 1.24*sin(a)), (x, ybody+1.3*cos(a), 1.3*sin(a)), .03, INK, 6)
    # Palenisko: uchylone drzwiczki z żarem.
    box(r, "palenisko", -.6, .95, 1.12, 1.2, .9, .3, NERO, .03)
    prism(r, "zar", [(-1.0, .62), (-.2, .62), (-.2, 1.05)]+[(-.6+.4*cos(a), 1.05+.2*sin(a)) for a in (pi*i/8 for i in range(1, 8))]+[(-1.0, 1.05)], "z", 1.27, 1.285, AMBER)
    for i in range(4):
        box(r, "ruszt", -.9+i*.2, .86, 1.3, .035, .5, .025, INK)
    chunk(r, "drzwiczki", (.12, .92, 1.5), (.05, .7, .6), (0, 20, 0), NERO)
    # Zegary, zawory, wodowskaz.
    box(r, "tablica", 1.15, 1.75, 1.2, 1.3, .8, .1, WALNUT, .02)
    for i, (x, y, q) in enumerate(((.85, 1.85, .22), (1.4, 1.9, .17), (1.25, 1.52, .11), (1.6, 1.55, .1))):
        rod(r, "zegar", (x, y, 1.24), (x, y, 1.3), q, BRASS, 22)
        rod(r, "tarcza", (x, y, 1.3), (x, y, 1.305), q*.84, WHITE if i < 2 else CREAM, 22)
        b = 2.2-i*.9
        rod(r, "wskazowka", (x, y, 1.315), (x+q*.65*cos(b), y+q*.65*sin(b), 1.315), .012, INK, 4)
    rod(r, "wodowskaz", (2.0, 1.2, 1.05), (2.0, 2.1, .95), .045, GREEN, 10)
    # Szyld z falą i rury w górę.
    for x, q, m in ((-1.5, .2, COPPER), (1.5, .2, COPPER), (0, .32, METAL)):
        form(r, "kolnierz", x, 0, [(ybody+1.1, q+.12, q+.12, 0), (ybody+1.3, q+.12, q+.12, 0)], BRASS, 16)
        rod(r, "rura", (x, ybody+1.2, 0), (x, 4.0, 0), q, m, 16)
    wire(r, [(-2.1, 2.75, .6), (-2.5, 3.1, .6), (-2.5, 1.0, 1.1), (-2.3, .4, 1.1)], .07, BRASS, 8)


@model(6000, (.4, .1, 1))
def run30_manifold(r):
    # Ściana rur 3 × 3 m z zaworami, tył z = 0.
    for i, (x, q, m) in enumerate(((-1.25, .11, COPPER), (-.75, .07, BRASS), (-.35, .14, COPPER), (.25, .07, STEEL), (.65, .11, COPPER), (1.2, .08, BRASS))):
        rod(r, "pion", (x, 0, .2), (x, 3.0, .2), q, m, 12)
        for y in (.5+.3*(i % 3), 2.1+.2*(i % 2)):
            form(r, "kolnierz", x, .2, [(y, q+.05, q+.05, 0), (y+.1, q+.05, q+.05, 0)], BRASS, 12)
    for y, m in ((.9, COPPER), (1.75, STEEL), (2.6, COPPER)):
        rod(r, "poziom", (-1.45, y, .2), (1.45, y, .2), .085, m, 12)
    for x, y, m in ((-.35, 1.35, EMER), (.65, 1.2, "mat_run29_ochre"), (-1.25, 2.1, EMER)):
        wire(r, ringpts(x, y, .5, .2, "z", 20), .028, m, 6)
        rod(r, "trzpien", (x, y, .2), (x, y, .52), .03, BRASS, 8)
        for a in (0, pi/2):
            rod(r, "szprycha", (x-.19*cos(a), y-.19*sin(a), .5), (x+.19*cos(a), y+.19*sin(a), .5), .016, m, 5)
    for x, y in ((.25, 2.15), (1.2, 1.5)):
        rod(r, "zegar", (x, y, .26), (x, y, .34), .13, BRASS, 18)
        rod(r, "tarcza", (x, y, .34), (x, y, .345), .11, WHITE, 18)


@model(3000, (.5, .3, 1))
def run30_coal(r):
    # Skrzynia z węglem i szuflą 1,8 × 1,2 m.
    for x, z, w, d in ((0, -.58, 1.8, .06), (0, .58, 1.8, .06), (-.87, 0, .06, 1.2), (.87, 0, .06, 1.2)):
        box(r, "burta", x, .32, z, w, .64, d, WALNUT)
    for i in range(34):
        a, q = i*2.4, .13*sqrt(i)
        chunk(r, "wegiel", (q*cos(a)*1.02, .56+.24*(1-q/.8)+.04*sin(i*2.7), q*sin(a)*.62), (.2, .16, .18), (31*i, 47*i, 19*i), INK if i % 4 else NERO)
    rod(r, "trzonek", (.3, .7, .2), (1.0, 1.5, .55), .022, PINE, 7)
    chunk(r, "szufla", (.2, .64, .14), (.3, .03, .34), (20, 25, 0), STEEL)


# ───────────── góra ─────────────

@model(4000, (.5, .35, 1))
def run30_massage(r):
    # Stół do masażu 2,1 × 0,8 m z wałkiem i ręcznikiem.
    slab(r, "materac", 0, .72, 0, 2.1, .14, .8, .08, VELVET)
    box(r, "rama", 0, .62, 0, 2.0, .08, .72, WALNUT, .01)
    for x in (-.85, .85):
        for z in (-.28, .28):
            form(r, "noga", x, z, [(0, .04, .04, 0), (.1, .05, .05, 0), (.3, .035, .035, 0), (.6, .05, .05, 0)], GOLD, 10)
    rod(r, "walek", (.78, .84, -.3), (.78, .84, .3), .09, LINEN, 14)
    blanket(r, "recznik", [[(-.5+.12*j, .8+.004*i, -.42+.1*i) if 0 < i < 8 else (-.5+.12*j, .5, -.42 if i == 0 else .42) for i in range(9)] for j in range(5)], EMER, .018)


@model(5000, (.5, .35, 1))
def run30_samovar(r):
    # Stolik herbaciany z samowarem i szklankami, 0,55 m wysokości blatu.
    form(r, "blat", 0, 0, [(.5, .62, .62, 0), (.55, .64, .64, 0), (.56, .6, .6, 0)], WALNUT, 28)
    wire(r, ringpts(0, .53, 0, .64, n=32), .02, GOLD, 5)
    form(r, "noga", 0, 0, [(0, .34, .34, 0), (.05, .34, .34, 0), (.1, .08, .08, 0), (.45, .07, .07, 0), (.5, .25, .25, 0)], WALNUT, 16)
    form(r, "samowar", 0, 0, [(.56, .14, .14, 0), (.6, .14, .14, 0), (.64, .07, .07, 0), (.7, .11, .11, 0), (.85, .19, .19, 0), (1.0, .2, .2, 0), (1.06, .15, .15, 0), (1.1, .16, .16, 0), (1.14, .06, .06, 0), (1.24, .06, .06, 0), (1.26, .1, .1, 0)], COPPER, 20)
    form(r, "czajnik", 0, 0, [(1.27, .06, .06, 0), (1.33, .1, .1, 0), (1.4, .06, .06, 0), (1.43, .015, .015, 0)], CREAM, 14)
    wire(r, [(0, .8, .17), (0, .8, .26), (0, .76, .27)], .018, BRASS, 6)
    for k in SIDES:
        wire(r, [(k*.18, .86, 0), (k*.28, .92, 0), (k*.27, 1.0, 0), (k*.18, 1.0, 0)], .016, GOLD, 6)
    for i in range(5):
        a = tau*i/5+.5
        x, z = .45*cos(a), .45*sin(a)
        form(r, "spodek", x, z, [(.56, .07, .07, 0), (.57, .08, .08, 0)], CREAM, 12)
        form(r, "szklanka", x, z, [(.57, .035, .035, 0), (.62, .03, .03, 0), (.68, .042, .042, 0)], AMBER, 10)


@model(4000, (.4, .35, 1))
def run30_divan(r):
    # Niski szezlong 2,2 × 0,9 m z wałkami i poduszkami, oparcie od −Z.
    box(r, "rama", 0, .16, 0, 2.2, .2, .9, WALNUT, .02)
    for x in (-1.0, 1.0):
        for z in (-.36, .36):
            rod(r, "nozka", (x, 0, z), (x, .1, z), .04, GOLD, 8)
    slab(r, "siedzisko", 0, .34, .04, 2.1, .18, .8, .09, EMER)
    box(r, "oparcie", 0, .62, -.38, 2.1, .5, .14, EMER, .05)
    for x in (-1.0, 1.0):
        rod(r, "walek", (x, .52, -.3), (x, .52, .38), .12, EMER, 14)
        rod(r, "guz", (x, .52, .38), (x, .52, .4), .07, GOLD, 12)
    for x, m, a in ((-.62, VELVET, 14), (-.2, "mat_run29_ochre", -10), (.6, VELVET, -16)):
        chunk(r, "poduszka", (x, .6, -.18), (.4, .36, .13), (-18, a, 0), m)
    for i in range(11):
        rod(r, "cwiek", (-1.0+i*.2, .2, .45), (-1.0+i*.2, .2, .465), .02, GOLD, 7)


@model(3000, (.4, .15, 1))
def run30_screen(r):
    # Parawan z falami, trzy skrzydła, 2,2 × 1,9 m.
    pts = [(-1.05, .18), (-.36, -.16), (.36, .16), (1.05, -.18)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        for y in (.12, 1.85):
            beam(r, "rama", (a[0], y, a[1]), (b[0], y, b[1]), .05, .07, WALNUT)
        for p in (a, b):
            rod(r, "slupek", (p[0], 0, p[1]), (p[0], 1.92, p[1]), .03, GOLD, 7)
        d = hypot(b[0]-a[0], b[1]-a[1])
        nx, nz = -(b[1]-a[1])/d*.012, (b[0]-a[0])/d*.012
        loft(r, "plotno", [[(a[0]+nx, y, a[1]+nz), (b[0]+nx, y, b[1]+nz), (b[0]-nx, y, b[1]-nz), (a[0]-nx, y, a[1]-nz)] for y in (.15, 1.82)], (NAVY, EMER, NAVY)[i])
        for q in range(4):
            for s in SIDES:
                wire(r, [(a[0]+(b[0]-a[0])*t+nx*s*1.6, .45+q*.36+.06*sin(t*tau*1.5+q), a[1]+(b[1]-a[1])*t+nz*s*1.6) for t in (j/12 for j in range(13))], .014, (GOLD, CREAM)[q % 2], 4)


@model(4000, (.4, .3, 1))
def run30_urn(r):
    # Donica-amfora z papirusem, 1,9 m.
    form(r, "amfora", 0, 0, [(0, .2, .2, 0), (.06, .2, .2, 0), (.12, .14, .14, 0), (.35, .3, .3, 0), (.6, .34, .34, 0), (.78, .22, .22, 0), (.86, .28, .28, 0), (.88, .24, .24, 0), (.82, .18, .18, 0)], POOL, 20)
    for y, q in ((.35, .305), (.6, .345), (.87, .28)):
        wire(r, ringpts(0, y, 0, q, n=24), .02, GOLD, 5)
    for i in range(9):
        a = i*2.4
        lean = .12+.05*(i % 4)
        top = (lean*2.1*cos(a), 1.5+.07*(i % 5), lean*2.1*sin(a))
        wire(r, [(.06*cos(a), .8, .06*sin(a)), (lean*cos(a), 1.2, lean*sin(a)), top], .014, "mat_bio_leaf", 5)
        for j in range(7):
            b = tau*j/7+i
            wire(r, [top, (top[0]+.12*cos(b), top[1]+.08, top[2]+.12*sin(b)), (top[0]+.22*cos(b), top[1]-.02, top[2]+.22*sin(b))], .009, "mat_bio_leaf", 4)


@model(5000, (.4, .1, 1))
def run30_clock(r):
    # Zegar halowy r 0,75 z rybami zamiast cyfr; tył z = 0.
    rod(r, "tarcza", (0, 0, 0), (0, 0, .1), .75, WALNUT, 36)
    rod(r, "emalia", (0, 0, .1), (0, 0, .115), .64, WHITE, 36)
    wire(r, ringpts(0, 0, .11, .7, "z", 40), .05, GOLD, 7)
    for i in range(12):
        a = tau*i/12
        rod(r, "godzina", (.52*cos(a), .52*sin(a), .115), (.52*cos(a), .52*sin(a), .125), .05 if i % 3 == 0 else .028, INK, 10)
    beam(r, "wskazowka", (0, 0, .135), (-.2, .28, .135), .05, .015, INK, up=(0, 0, 1))
    beam(r, "wskazowka", (0, 0, .145), (.04, .5, .145), .035, .015, INK, up=(0, 0, 1))
    rod(r, "os", (0, 0, .11), (0, 0, .16), .05, GOLD, 12)


# ───────────── golibroda, dach, drobiazgi ─────────────

@model(5000, (.5, .3, 1))
def run30_barber_chair(r):
    # Fotel golibrody, siedzący patrzy ku +Z.
    form(r, "stopa", 0, 0, [(0, .34, .34, 0), (.05, .34, .34, 0), (.1, .1, .1, 0), (.42, .08, .08, 0)], BRASS, 20)
    slab(r, "siedzisko", 0, .42, 0, .58, .14, .56, .06, EMER)
    chunk(r, "oparcie", (0, .88, -.3), (.54, .74, .12), (-10, 0, 0), EMER)
    chunk(r, "zaglowek", (0, 1.34, -.4), (.3, .18, .1), (-10, 0, 0), EMER)
    for k in SIDES:
        wire(r, [(k*.33, .46, -.22), (k*.34, .72, -.2), (k*.34, .74, .2), (k*.33, .5, .26)], .03, BRASS, 7)
        slab(r, "podlokietnik", k*.34, .74, .0, .09, .05, .42, .02, WALNUT)
        beam(r, "wspornik", (k*.16, .44, .26), (k*.16, .16, .56), .03, .03, BRASS)
    box(r, "podnozek", 0, .15, .6, .42, .04, .16, BRASS)


@model(2500, (.4, .1, 1))
def run30_barber_pole(r):
    # Słupek golibrody 1 m: spirala bursztyn–błękit w szkle; oś Y, dół w 0.
    for a, b in ((0, .12), (.88, 1.0)):
        form(r, "okucie", 0, 0, [(a, .1, .1, 0), ((a+b)/2, .13, .13, 0), (b, .1, .1, 0)], BRASS, 16)
    rod(r, "walec", (0, .12, 0), (0, .88, 0), .085, WHITE, 16)
    for o, m in ((0, AMBER), (pi, BLUE)):
        wire(r, [(.088*cos(o+t*.5), .12+.76*t/24, .088*sin(o+t*.5)) for t in range(25)], .035, m, 5)
    ball(r, "galka", 0, 1.06, 0, .08, GOLD, 12)


@model(6000, (.4, .1, 1))
def run30_vanity(r):
    # Stanowisko golibrody 1,6 m: blat z umywalką, szuflady i rama lustra (tafla 1,2 × 1,1 m, środek y 1,65, z 0,1); tył z = 0.
    box(r, "szafka", 0, .4, .26, 1.6, .8, .5, WALNUT, .01)
    box(r, "blat", 0, .83, .28, 1.68, .06, .58, MARBLE, .01)
    for i in range(4):
        x = -.6+i*.4
        box(r, "szuflada", x, .58, .515, .36, .2, .02, EMER)
        box(r, "drzwiczki", x, .25, .515, .36, .4, .02, EMER)
        rod(r, "galka", (x, .58, .52), (x, .58, .56), .02, BRASS, 8)
    form(r, "misa", 0, .3, [(.86, .26, .19, 0), (.9, .28, .21, 0), (.9, .24, .17, 0), (.862, .1, .08, 0), (.862, .005, .005, 0)], CREAM, 20)
    tapmodel(r, 0, .98, .06, .8)
    for x, y, w, h in ((0, 2.26, 1.44, .12), (0, 1.04, 1.44, .12), (-.66, 1.65, .12, 1.1), (.66, 1.65, .12, 1.1)):
        box(r, "rama", x, y, .06, w, h, .12, GOLD, .01)
    box(r, "tafla", 0, 1.65, .04, 1.2, 1.1, .06, INK)
    for k in SIDES:
        for y in (1.25, 1.65, 2.05):
            globe(r, k*.66, y, .15, .045)
    for i, (x, m) in enumerate(((-.62, BLUE), (-.52, AMBER), (.5, EMER), (.6, GLASS), (.7, AMBER))):
        form(r, "flakon", x, .16+.05*(i % 2), [(.86, .035, .035, 0), (.98, .035, .035, 0), (1.01, .012, .012, 0), (1.05, .015, .015, 0)], m, 10)


@model(6000, (.5, .4, 1))
def run30_tub(r):
    # Balia na dachu r = 1,5 m z klepek, z ławką i schodkami od +Z.
    n = 26
    for i in range(n):
        a = tau*i/n
        c, s = cos(a), sin(a)
        beam(r, "klepka", (1.42*c, 0, 1.42*s), (1.5*c, .98, 1.5*s), .355, .07, PINE if i % 3 else WALNUT, up=(c, 0, s))
    for y, q in ((.2, 1.48), (.72, 1.53)):
        wire(r, ringpts(0, y, 0, q, n=48), .03, BRASS, 6)
    wire(r, ringpts(0, .98, 0, 1.49, n=44), .06, PINE, 6)
    form(r, "woda", 0, 0, [(.8, 1.43, 1.43, 0), (.82, 1.43, 1.43, 0), (.821, .01, .01, 0)], EMER, 36)
    box(r, "stopien", 0, .15, 1.95, 1.0, .3, .36, PINE)
    box(r, "stopien", 0, .32, 1.7, 1.0, .64, .3, PINE)
    for k in SIDES:
        wire(r, [(k*.42, .1, 1.95), (k*.42, 1.1, 1.8), (k*.42, 1.25, 1.55), (k*.42, 1.0, 1.42)], .028, BRASS, 7)


@model(3500, (.4, .15, 1))
def run30_lamp(r):
    # Latarnia uliczna 4 m: żeliwny trzon, trzy kule i miedziana czapa.
    form(r, "stopa", 0, 0, [(0, .28, .28, 0), (.12, .28, .28, 0), (.2, .19, .19, 0), (.6, .16, .16, 0), (.7, .2, .2, 0), (.78, .09, .09, 0)], TILE, 16)
    form(r, "trzon", 0, 0, [(.76, .085, .085, 0), (3.0, .055, .055, 0), (3.05, .1, .1, 0), (3.15, .1, .1, 0), (3.2, .05, .05, 0), (3.55, .05, .05, 0)], INK, 12)
    for y, q in ((.72, .2), (1.7, .08), (3.1, .105)):
        wire(r, ringpts(0, y, 0, q, n=20), .02, GOLD, 5)
    globe(r, 0, 3.72, 0, .2)
    form(r, "czapa", 0, 0, [(3.88, .15, .15, 0), (3.98, .06, .06, 0), (4.08, .015, .015, 0)], COPPER, 12)
    for k in SIDES:
        wire(r, [(0, 2.95, 0), (k*.25, 2.9, 0), (k*.46, 3.02, 0), (k*.5, 3.16, 0)], .028, INK, 6)
        wire(r, [(k*.08, 3.02, 0), (k*.22, 3.08, 0), (k*.28, 2.98, 0), (k*.2, 2.92, 0)], .015, GOLD, 5)
        globe(r, k*.5, 3.34, 0, .18)
        form(r, "czapa", k*.5, 0, [(3.49, .12, .12, 0), (3.57, .04, .04, 0), (3.63, .012, .012, 0)], COPPER, 10)


@model(6000, (.3, .2, 1))
def run30_cat(r):
    # Kot „Zawór” zwinięty w kłębek, 0,5 m.
    form(r, "cialo", 0, 0, [(0, .2, .16, 0), (.06, .26, .2, 0), (.14, .24, .18, 0), (.2, .13, .1, 0), (.22, .02, .02, 0)], INK, 18)
    ball(r, "leb", .17, .13, .1, .095, INK, 14, sy=.85)
    for k in SIDES:
        form(r, "ucho", .17+k*.05, .1, [(.18, .032, .02, 0), (.25, .004, .004, 0)], INK, 6)
        wire(r, [(.17+k*.055, .14, .185), (.17+k*.035, .13, .194), (.17+k*.018, .14, .195)], .006, AMBER, 4)
    wire(r, [(-.2, .06, -.08), (-.28, .05, .06), (-.16, .05, .2), (.02, .05, .23), (.12, .06, .2)], .035, INK, 8)
    ball(r, "skarpeta", .1, .035, .2, .035, LINEN, 8, sy=.6)
    wire(r, [(.09, .1, .06), (.13, .07, .15), (.22, .07, .16)], .014, GOLD, 5)


@model(3500, (.4, .2, 1))
def run30_chimney(r):
    # Komin kotłowni 5 m: cegła, opaski, kołpak.
    form(r, "trzon", 0, 0, [(0, .85, .85, 0), (.5, .85, .85, 0), (.6, .72, .72, 0), (4.6, .58, .58, 0)], "mat_canal_stone_wall", 16)
    for y, q in ((.55, .8), (2.0, .7), (3.4, .65)):
        wire(r, ringpts(0, y, 0, q, n=24), .05, COPPER, 6)
    form(r, "wieniec", 0, 0, [(4.55, .6, .6, 0), (4.7, .76, .76, 0), (4.95, .76, .76, 0), (5.0, .5, .5, 0), (4.8, .48, .48, 0)], TILE, 16)
    for i in range(10):
        chunk(r, "szczebel", (0, .8+i*.38, .76-.014*i), (.36, .03, .1), (0, 0, 0), STEEL)


main("run30")
