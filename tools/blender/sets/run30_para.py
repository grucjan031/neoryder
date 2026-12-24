"""run30 „Para”: stara łaźnia miejska (basen z żurawiami, sklepienie, szatnie, sauny, pralnia, kotłownia).
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run30_para.py -- [--only run30_fountain] [--no-preview]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403
from map_kit import ba, bpy  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/"textures"))
import bmesh  # noqa: E402
from run30 import CELLS, CELLS_B, S as ATLAS  # noqa: E402  pola atlasów ekranów

GOLD, BRASS, COPPER, CREAM = "mat_run28_gold", "mat_vlt_brass", "mat_run30_copper", "mat_run30_cream"
TILE, WARMT, MOSAIC, POOL, VAULT = "mat_run30_tile", "mat_run30_tile_warm", "mat_run30_mosaic", "mat_run30_pool", "mat_run30_vault"
VELVET, INK, WALNUT, EMER, NAVY = "mat_blk_violet", "mat_vlt_dark", "mat_res_dark_walnut", "mat_vlt_emerald", "mat_mtr_navy"
LINEN, PINE, MARBLE, NERO, STEEL = "mat_blk_white", "mat_run6_plank", "mat_lux_marble_light", "mat_res_nero_marble", "mat_mtr_steel"
SCREEN, SCREEN_B = "mat_screen_run30", "mat_screen_run30b"
ba.PALETTE[SCREEN] = ba.PALETTE[SCREEN_B] = ((1, 1, 1, 1), .45)
H = 3.6


def screen(r, cell, x, y, z, w, h, yaw=0, tilt=0):
    """Pole atlasu ekranów na prostokącie w × h; lico ku +Z obrócone o `yaw`, `tilt` > 0 patrzy w górę."""
    cx, cy, cw, ch = CELLS.get(cell) or CELLS_B[cell]
    ca, sa, ct, st = cos(yaw), sin(yaw), cos(tilt), sin(tilt)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    verts = []
    for sx, sy in corners:
        u, v, q = sx*w/2, sy*h/2*ct, -sy*h/2*st
        verts.append(bm.verts.new(ba._city_point((x+u*ca+q*sa, y+v, z-u*sa+q*ca))))
    face = bm.faces.new(verts)
    for loop, (sx, sy) in zip(face.loops, corners):
        loop[uv].uv = ((cx+cw*(1+sx)/2)/ATLAS, 1-(cy+ch*(1-sy)/2)/ATLAS)
    return ba.mesh_object("ekran", bm, SCREEN if cell in CELLS else SCREEN_B, parent=r)


def monitor(r, cell, x, y, z, w, h, rim=None, d=.05):
    """Ekran ku +Z w ciemnej obudowie z mosiężną ramką; `z` = tył obudowy."""
    box(r, "obudowa", x, y, z+d/2, w+.07, h+.07, d, INK, .012)
    e = .025
    for sx, sy, ww, hh in ((0, 1, w+.09, e), (0, -1, w+.09, e), (1, 0, e, h+.04), (-1, 0, e, h+.04)):
        box(r, "ramka", x+sx*(w/2+.032), y+sy*(h/2+.032), z+d*.6, ww, hh, d*.9, rim or BRASS)
    screen(r, cell, x, y, z+d+.004, w, h)


def halo(r, x, y, z, rad, mat, thick=.022, n=36, axis="y"):
    """Świetlówka zwinięta w pierścień."""
    wire(r, ringpts(x, y, z, rad, axis, n), thick, mat, 6)


def blade(r, name, root, tip, normal, w0, w1, w2, thick, mat):
    """Płaskie pióro od `root` do `tip`: szerokości u nasady, w 60% i na końcu; `normal` ustala płaszczyznę."""
    d = [b-a for a, b in zip(root, tip)]
    ln = sqrt(sum(v*v for v in d))
    d = [v/ln for v in d]
    k = sum(a*b for a, b in zip(normal, d))
    n = [a-k*b for a, b in zip(normal, d)]
    m = sqrt(sum(v*v for v in n)) or 1
    n = [v/m for v in n]
    c = (d[1]*n[2]-d[2]*n[1], d[2]*n[0]-d[0]*n[2], d[0]*n[1]-d[1]*n[0])
    rings = []
    for t, w in ((0, w0), (.6, w1), (1, w2)):
        p = [a+(b-a)*t for a, b in zip(root, tip)]
        rings.append([tuple(p[i]+c[i]*u*w/2+n[i]*q*thick/2 for i in range(3)) for u, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    loft(r, name, rings, mat)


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
                wire(r, [(-.7+1.4*j/16, 1.35+i*.4+.09*sin(j*tau/8), .135) for j in range(17)], .03, (BLUE, GOLD, WHITE, GOLD)[i], 5)
    return build


for _n, _k in (("run30_ext_window", "window"), ("run30_ext_panel", "panel")):
    _b = ext(_k)
    _b.__name__ = _n
    model(3000, (.4, .1, 1))(_b)


@model(4000, (.5, .1, 1))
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
    wire(r, [(x*.93, 3.8+(y-3.8)*.88, .52) for x, y in pts], .028, BLUE, 6)
    box(r, "listwa_led", 0, 3.26, .56, 2.6, .035, .05, WHITE)
    for k in SIDES:  # Kamery nad wejściem: łaźnia liczy, kto wszedł w butach.
        rod(r, "ramie_kamery", (k*1.2, 3.42, .62), (k*1.2, 3.3, .8), .025, BRASS, 7)
        chunk(r, "kamera", (k*1.2, 3.25, .88), (.13, .12, .26), (18, -k*14, 0), CREAM)
        rod(r, "obiektyw", (k*1.18, 3.215, 1.0), (k*1.175, 3.205, 1.03), .04, AMBER, 10)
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


@model(7000, (.4, -.2, 1))
def run30_chandelier(r):
    # Żyrandol z kloszy-kropli; punkt zawieszenia w y 0, dół −2,2.
    rod(r, "lancuch", (0, 0, 0), (0, -1.0, 0), .025, BRASS, 6)
    form(r, "podsufitka", 0, 0, [(-.12, .03, .03, 0), (-.1, .12, .12, 0), (0, .16, .16, 0)], BRASS, 12)
    for q, y, n in ((1.1, -1.5, 8), (.6, -1.15, 5)):
        wire(r, ringpts(0, y, 0, q, n=36), .035, GOLD, 6)
        halo(r, 0, y+.055, 0, q, WHITE, .018)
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

def crane(r, x, y, z, s, yaw, spread):
    """Żuraw-automat: kremowe skorupy na żarzącym się rdzeniu, mosiężne przeguby, skrzydła z płytkowych piór.
    Przód +Z obrócony o `yaw`; `spread` rozkłada skrzydła i prostuje szyję, inaczej ptak pije ze złożonymi."""
    c, q = cos(yaw), sin(yaw)

    def at(px, py, pz):
        return (x+s*(px*c+pz*q), y+s*py, z+s*(-px*q+pz*c))

    def turn(n):
        return (n[0]*c+n[2]*q, n[1], -n[0]*q+n[2]*c)
    body = [(-.55, .92, .06), (-.35, 1.0, .19), (-.05, 1.08, .25), (.25, 1.16, .2), (.42, 1.26, .1)]

    def ring(pz, k=1):
        for (a, ya, wa), (b, yb, wb) in zip(body, body[1:]):
            if a <= pz <= b:
                t = (pz-a)/(b-a)
                yy, w = ya+(yb-ya)*t, (wa+(wb-wa)*t)*k
                return [at(w*cos(v), yy+w*.85*sin(v), pz) for v in (tau*i/12 for i in range(12))]
    loft(r, "rdzen", [ring(p, .86) for p in (-.5, -.35, -.05, .25, .38)], AMBER)
    for zs in ((-.55, -.35, -.25), (-.18, -.05, .11), (.18, .25, .42)):
        loft(r, "skorupa", [ring(p) for p in zs], CREAM)
    neck = [(1.26, .38), (1.42, .52), (1.62, .5), (1.84, .42), (2.02, .48), (2.1, .58)] if spread else [(1.26, .38), (1.36, .6), (1.3, .84), (1.12, 1.0), (.98, 1.08)]
    neck = [(0, *p) for p in neck]
    for i, (a, b) in enumerate(zip(neck, neck[1:])):
        rod(r, "krag", at(*a), at(*b), .058*s, CREAM, 9)
        ball(r, "przegub", *at(*b), .072*s, AMBER if i % 2 else GOLD, 10, rows=6)
    e = neck[-1]
    d = (.02, 1) if spread else (-.75, .5)
    ball(r, "leb", *at(*e), .1*s, CREAM, 12)
    rod(r, "dziob", at(*e), at(0, e[1]+d[0]*.38, e[2]+d[1]*.38), .045*s, GOLD, 8, .008*s)
    for k in SIDES:
        ball(r, "oko", *at(k*.075, e[1]+.03, e[2]+.045), .036*s, AMBER, 8, rows=5)
        rod(r, "udo", at(k*.09, 1.0, -.02), at(k*.1, .52, .05), .036*s, CREAM, 8)
        rod(r, "silownik", at(k*.13, .9, -.08), at(k*.13, .55, -.02), .016*s, GOLD, 6)
        ball(r, "kolano", *at(k*.1, .5, .05), .055*s, AMBER, 9, rows=6)
        rod(r, "golen", at(k*.1, .5, .05), at(k*.1, .04, -.02), .024*s, BRASS, 7)
        rod(r, "stopa", at(k*.1, 0, .02), at(k*.1, .04, .02), .075*s, BRASS, 10)
        if spread:
            arm = [(k*.18, 1.22, .22), (k*.72, 1.6, .16), (k*1.36, 1.66, -.16)]
            for a, b in zip(arm, arm[1:]):
                beam(r, "ramie", at(*a), at(*b), .075*s, .06*s, GOLD)
            for p, m, w in zip(arm, (GOLD, AMBER, GOLD), (.085, .075, .045)):
                ball(r, "staw", *at(*p), w*s, m, 10, rows=6)
            wire(r, [at(p[0], p[1]+.02, p[2]+.05) for p in arm], .02*s, BLUE, 6)
            for i in range(9):
                t = (i+.35)/9
                u = t*2
                a, b = arm[int(u)], arm[int(u)+1]
                f = u-int(u)
                root = [a[w]+(b[w]-a[w])*f for w in range(3)]
                phi = radians(8+74*t**1.6)
                ln = .5+.24*t
                tip = (root[0]+k*sin(phi)*ln, root[1]-.16-.05*t, root[2]-cos(phi)*ln)
                blade(r, "pioro", at(*root), at(*tip), turn((0, 1, 0)), .13*s, .16*s, .05*s, .02*s, (CREAM, BRASS)[i % 2])
                if i < 6:
                    mid = [root[w]+(tip[w]-root[w])*.5 for w in range(3)]
                    blade(r, "lotka", at(root[0], root[1]+.03, root[2]), at(mid[0], mid[1]+.05, mid[2]), turn((0, 1, 0)), .12*s, .13*s, .06*s, .02*s, EMER)
        else:
            ball(r, "staw", *at(k*.2, 1.16, .2), .085*s, GOLD, 10, rows=6)
            wire(r, [at(k*.24, 1.2, .24), at(k*.31, 1.13, -.02), at(k*.24, 1.0, -.42)], .018*s, BLUE, 6)
            for i in range(5):
                blade(r, "pioro", at(k*(.23+.02*(i % 2)), 1.2-.055*i, .2-.03*i), at(k*(.2-.015*i), 1.02-.05*i, -.72+.1*i),
                      turn((k, .15, 0)), .1*s, .15*s, .05*s, .022*s, (CREAM, BRASS)[i % 2])
    for i in range(5):
        u = (i-2)/2
        blade(r, "ogon", at(u*.06, .94, -.5), at(u*.3, .8-.03*abs(u), -.98+.08*abs(u)), turn((0, 1, 0)), .07*s, .13*s, .05*s, .02*s, (GOLD, CREAM)[i % 2])


@model(20000, (.5, .25, 1))
def run30_fountain(r):
    # Fontanna z trzema żurawiami-automatami: y 0 = dno basenu; misy, świetlne obręcze, strugi wody.
    form(r, "cokol", 0, 0, [(0, 1.7, 1.7, 0), (.5, 1.7, 1.7, 0), (.62, 1.8, 1.8, 0), (.8, 1.8, 1.8, 0), (.86, 1.6, 1.6, 0), (.86, .5, .5, 0)], MOSAIC, 28)
    wire(r, ringpts(0, .72, 0, 1.81, n=40), .05, GOLD, 6)
    halo(r, 0, .53, 0, 1.73, BLUE, .035, 40)
    halo(r, 0, .875, 0, 1.52, WHITE, .025, 40)
    form(r, "trzon", 0, 0, [(.8, .62, .62, 0), (1.0, .42, .42, 0), (1.5, .34, .34, 0), (1.75, .5, .5, 0), (1.95, 1.05, 1.05, 0), (2.08, 1.12, 1.12, 0), (2.12, 1.02, 1.02, 0), (2.02, .3, .3, 0)], CREAM, 24)
    for y, q in ((1.12, .41), (1.3, .385), (1.48, .36)):
        halo(r, 0, y, 0, q, AMBER, .022, 24)
    wire(r, ringpts(0, 2.09, 0, 1.12, n=32), .04, GOLD, 6)
    halo(r, 0, 1.97, 0, 1.09, BLUE, .028, 32)
    form(r, "woda", 0, 0, [(2.05, .98, .98, 0), (2.07, .98, .98, 0)], BLUE, 24)
    crane(r, 0, 2.05, 0, 1.05, 0, True)
    for i in range(3):
        a = tau*i/3+.6
        crane(r, 1.1*sin(a), .86, 1.1*cos(a), .8, a, False)
        for w in (-.25, .25):
            b = a+w+tau/6
            wire(r, [((1.1+.06*t)*sin(b), 2.05-.035*t*t, (1.1+.06*t)*cos(b)) for t in range(6)], .026, BLUE, 5)


@model(5000, (.6, .5, 1))
def run30_crane_drone(r):
    # Żuraw origami, rozpiętość 1,9 m: kremowe płyty, świecące załamania, dwa ciche wirniki; środek w 0, lot ku +Z.
    def plate(name, pts, mat, up=(0, .03, 0)):
        loft(r, name, [pts, [(x+up[0], y+up[1], z+up[2]) for x, y, z in pts]], mat)
    loft(r, "kadlub", [[(w*a, y+h*b, z) for a, b in ((-1, 0), (0, -1), (1, 0), (0, 1))]
                       for z, w, h, y in ((-.36, .02, .03, .02), (-.05, .15, .17, -.02), (.32, .04, .05, .05))], CREAM)
    plate("szyja", [(-.05, .03, .24), (.05, .03, .24), (.03, .46, .64), (-.03, .46, .64)], CREAM, (0, .02, -.05))
    blade(r, "dziob", (0, .47, .6), (0, .36, .9), (0, 1, .4), .09, .07, .012, .05, GOLD)
    plate("ogon", [(-.05, .03, -.28), (.05, .03, -.28), (.015, .42, -.78), (-.015, .42, -.78)], EMER, (0, .02, .05))
    wire(r, [(0, .06, -.3), (0, .44, -.8)], .018, AMBER, 6)
    wire(r, [(0, .03, .27), (0, .45, .67)], .018, AMBER, 6)
    for k in SIDES:
        plate("skrzydlo", [(k*.06, .06, .24), (k*.06, .06, -.26), (k*.52, .26, -.3), (k*.52, .26, .14)], CREAM)
        plate("skrzydlo", [(k*.52, .26, .14), (k*.52, .26, -.3), (k*.98, .16, -.36), (k*.9, .18, -.2)], EMER)
        wire(r, [(k*.06, .08, .25), (k*.52, .29, .15), (k*.9, .21, -.19), (k*.98, .19, -.36)], .022, BLUE, 6)
        wire(r, [(k*.52, .3, .14), (k*.52, .3, -.3)], .018, AMBER, 6)
        halo(r, k*.36, .1, -.08, .14, BRASS, .022, 20)
        form(r, "wirnik", k*.36, -.08, [(.09, .11, .11, 0), (.105, .11, .11, 0)], AMBER, 16)
        ball(r, "oko", k*.045, .47, .66, .025, AMBER, 7, rows=5)


@model(6500, (.5, .45, 1))
def run30_pool_robot(r):
    # Robot „Sum” czyszczący nieckę, 1 m; y 0 = lustro wody, przód +Z. Wyłowił czyjś chodak.
    form(r, "kadlub", 0, 0, [(-.1, .3, .4, 0), (.02, .4, .52, 0), (.1, .4, .52, 0), (.18, .33, .43, 0), (.24, .2, .28, 0), (.26, .02, .03, 0)], CREAM, 24)
    wire(r, [(.41*cos(a), .06, .53*sin(a)) for a in (tau*i/32 for i in range(33))], .03, BLUE, 6)
    wire(r, [(.35*cos(a), .175, .455*sin(a)) for a in (tau*i/28 for i in range(29))], .018, GOLD, 6)
    form(r, "wieczko", 0, -.02, [(.23, .15, .17, 0), (.29, .13, .15, 0), (.3, .02, .02, 0)], EMER, 18)
    for k in SIDES:
        ball(r, "oko", k*.17, .24, .28, .075, BRASS, 12, rows=7)
        rod(r, "zrenica", (k*.17, .25, .32), (k*.17, .255, .365), .05, AMBER, 12)
        wire(r, [(k*.12, .06, .5), (k*.26, .08, .64), (k*.42, .05, .7), (k*.52, .1, .64)], .016, BRASS, 6)
        wire(r, [(k*.08, .03, .52), (k*.14, .02, .68), (k*.24, .03, .78)], .013, BRASS, 5)
        rod(r, "szczotka", (k*.34, 0, .3), (k*.34, .06, .3), .13, LINEN, 14)
        blade(r, "pletwa", (k*.34, .08, -.05), (k*.62, .1, -.3), (0, 1, 0), .16, .2, .06, .025, EMER)
    blade(r, "ogon", (0, .1, -.42), (0, .3, -.78), (1, 0, 0), .1, .2, .3, .03, EMER)
    slab(r, "chodak", .02, .3, -.06, .1, .05, .26, .03, PINE)
    chunk(r, "pasek", (.02, .37, .0), (.1, .03, .08), (0, 0, 0), VELVET)


@model(5500, (.5, .4, 1))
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
    # Agregat z odczytem: pilnuje dwóch stopni, żeby nikt nie musiał rąbać przerębla.
    box(r, "agregat", 0, .62, -1.5, 1.7, 1.24, .36, CREAM, .03)
    box(r, "wieko", 0, 1.26, -1.5, 1.78, .08, .44, EMER, .015)
    for i in range(6):
        box(r, "zaluzja", 0, .2+i*.09, -1.7, 1.4, .04, .05, INK)
    monitor(r, "cold", 0, .92, -1.325, .46, .46)
    for k in SIDES:
        wire(r, [(k*.42, .7, -1.3), (k*.42, 1.08, -1.24), (k*.72, 1.08, -1.24), (k*.72, .7, -1.2), (k*.72, .56, -.98)], .035, COPPER, 7)
        rod(r, "szron", (k*.72, .74, -1.21), (k*.72, .98, -1.235), .05, LINEN, 8)
    for x, z, w, d in ((0, -.985, 1.96, .03), (0, .985, 1.96, .03), (-.985, 0, .03, 1.96), (.985, 0, .03, 1.96)):
        box(r, "led", x, .535, z, w, .04, d, WHITE)
    for i in range(9):
        a = i*2.4
        chunk(r, "lod", (.75*sin(a)*(.35+.08*i), .5, .75*cos(a)*(.35+.08*i)), (.2, .14, .18), (20*i, 35*i, 0), GLASS if i % 3 else LINEN)


@model(7000, (.5, .45, 1))
def run30_hotpool(r):
    # Okrągła gorąca misa r = 2,5 m z rantem do siedzenia i złotym słońcem na dnie.
    form(r, "misa", 0, 0, [(0, 2.5, 2.5, 0), (.44, 2.5, 2.5, 0), (.5, 2.6, 2.6, 0), (.6, 2.6, 2.6, 0), (.62, 2.1, 2.1, 0), (.3, 2.05, 2.05, 0), (.28, .01, .01, 0)], WARMT, 40)
    form(r, "kapa", 0, 0, [(.605, 2.62, 2.62, 0), (.66, 2.62, 2.62, 0), (.665, 2.1, 2.1, 0), (.61, 2.08, 2.08, 0)], MARBLE, 40)
    form(r, "woda", 0, 0, [(.6, 2.07, 2.07, 0), (.635, 2.07, 2.07, 0), (.636, .01, .01, 0)], EMER, 40)
    wire(r, ringpts(0, .3, 0, 2.52, n=48), .045, COPPER, 6)
    halo(r, 0, .575, 0, 2.62, AMBER, .024, 48)
    # Słupek termostatu na rancie, frontem do siedzących i do wejścia z hali.
    form(r, "slupek", -2.32, 0, [(.66, .15, .15, 0), (.7, .15, .15, 0), (.74, .055, .055, 0), (1.12, .05, .05, 0)], BRASS, 14)
    for k, yaw in ((-1, -pi/2), (1, pi/2)):
        screen(r, "dial", -2.32+k*.068, 1.3, 0, .34, .34, yaw)
    rod(r, "tarcza", (-2.385, 1.3, 0), (-2.255, 1.3, 0), .24, INK, 24)
    for x in (-2.38, -2.26):
        halo(r, x, 1.3, 0, .235, BRASS, .022, 24, "x")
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


@model(5500, (.4, .15, 1))
def run30_showers(r):
    # Rząd trzech natrysków z przepierzeniami, 3 m, tył z = 0.
    box(r, "tlo", 0, 1.25, .03, 3.0, 2.5, .06, POOL)
    rod(r, "rura", (-1.45, 2.3, .14), (1.45, 2.3, .14), .04, BRASS, 8)
    for x in (-1.5, -.5, .5, 1.5):
        box(r, "scianka", x*.985, 1.0, .5, .07, 1.7, .95, TILE)
        box(r, "kapa", x*.985, 1.87, .5, .11, .06, 1.0, CREAM)
        rod(r, "noga", (x*.985, 0, .92), (x*.985, .2, .92), .03, BRASS, 7)
        box(r, "led", x*.985, 1.02, .983, .028, 1.5, .02, WHITE)
    for x in (-1, 0, 1):
        wire(r, [(x, 2.3, .14), (x, 2.42, .3), (x, 2.36, .5)], .025, BRASS, 6)
        form(r, "sitko", x, .5, [(2.24, .14, .14, 0), (2.27, .14, .14, 0), (2.36, .04, .04, 0)], BRASS, 14)
        halo(r, x, 2.25, .5, .15, BLUE, .02, 18)
        monitor(r, "bars", x, 1.5, .06, .24, .12, d=.03)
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
        box(r, "led", 0, 1.965, .27, 2.06, .035, .04, WHITE)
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
                # Zamek z wyświetlaczem i przyciskiem: skrytka sama mówi, czy coś trzyma.
                state = ("lock_taken", "lock_gun", "lock_free", "lock_taken", "lock_free", "lock_gun")[i+3*j]
                monitor(r, state, x, y-.02, .24, .3, .15, d=.03)
                rod(r, "przycisk", (x, y-.2, .245), (x, y-.2, .27), .035, GREEN if state == "lock_free" else AMBER, 12)
    return build


for _n, _o in (("run30_lockers", None), ("run30_lockers_open", (1, 1))):
    _b = lockers(_o)
    _b.__name__ = _n
    model(3600, (.5, .2, 1))(_b)


@model(13000, (.4, .3, 1))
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
    # Pan Ryszard: automat recepcyjny wrośnięty w ladę; monokl, wąsy i toczek z epoki, twarz na matrycy.
    x, z = -.35, -.12
    box(r, "led", 0, 1.0, .415, 3.7, .03, .03, AMBER)
    form(r, "podstawa", x, z, [(1.1, .3, .22, 0), (1.14, .3, .22, 0), (1.17, .2, .16, 0)], BRASS, 20)
    form(r, "kamizelka", x, z, [(1.16, .19, .15, 0), (1.3, .22, .17, 0), (1.52, .27, .18, 0), (1.62, .24, .16, 0), (1.66, .1, .1, 0)], EMER, 20)
    for i in range(3):
        rod(r, "guzik", (x, 1.28+i*.1, z+.155+.008*i), (x, 1.28+i*.1, z+.19+.006*i), .02, GOLD, 9)
    for k in SIDES:
        blade(r, "muszka", (x, 1.62, z+.17), (x+k*.13, 1.62, z+.17), (0, 0, 1), .03, .08, .1, .03, GOLD)
        ball(r, "bark", x+k*.28, 1.55, z, .085, BRASS, 12)
        rod(r, "ramie", (x+k*.28, 1.55, z), (x+k*.4, 1.3, z+.1), .05, CREAM, 10)
        ball(r, "lokiec", x+k*.4, 1.3, z+.1, .062, AMBER, 10)
        rod(r, "przedramie", (x+k*.4, 1.3, z+.1), (x+k*.22, 1.16, z+.34), .042, CREAM, 10)
        ball(r, "dlon", x+k*.21, 1.155, z+.36, .055, BRASS, 10)
    wire(r, ringpts(x-.21, 1.2, z+.42, .05, "z", 14), .012, GOLD, 5)
    chunk(r, "zawieszka", (x-.21, 1.125, z+.43), (.07, .1, .02), (0, 12, 0), AMBER)
    rod(r, "szyja", (x, 1.64, z), (x, 1.74, z), .06, BRASS, 12)
    box(r, "glowa", x, 1.9, z, .4, .36, .3, CREAM, .06)
    box(r, "wizjer", x, 1.9, z+.14, .34, .31, .04, INK, .02)
    screen(r, "face_reception", x, 1.9, z+.164, .3, .29)
    for k in SIDES:
        rod(r, "ucho", (x+k*.19, 1.9, z), (x+k*.24, 1.9, z), .075, BRASS, 14)
    # Plecy: kratka głowy i klucz do nakręcania, bo zimą prąd bywa kapryśny.
    for i in range(3):
        box(r, "kratka", x, 1.81+i*.08, z-.152, .24, .03, .012, INK)
    box(r, "stan", x, 2.03, z-.152, .1, .028, .014, AMBER)
    rod(r, "os_klucza", (x, 1.44, z-.15), (x, 1.44, z-.25), .035, BRASS, 10)
    for k in SIDES:
        wire(r, ringpts(x+k*.075, 1.44, z-.25, .06, "z", 14), .022, GOLD, 7)
    form(r, "toczek", x, z, [(2.07, .15, .13, 0), (2.09, .16, .14, 0), (2.2, .15, .13, 0), (2.21, .02, .02, 0)], EMER, 18)
    wire(r, [(x+.162*cos(a), 2.1, z+.142*sin(a)) for a in (tau*i/20 for i in range(21))], .014, GOLD, 5)


@model(6500, (.35, .1, 1))
def run30_keyboard(r):
    # Tablica z kluczami i przegródkami 3 × 1,7 m; tył z = 0.
    box(r, "plyta", 0, .85, .06, 3.0, 1.7, .12, WALNUT, .01)
    box(r, "gzyms", 0, 1.72, .1, 3.12, .1, .22, GOLD, .01)
    for i in range(9):
        for j in range(4):
            x, y = -1.3+i*.325, .28+j*.38
            box(r, "wneka", x, y, .122, .27, .3, .006, INK)
            box(r, "dioda", x, y-.165, .128, .15, .022, .02, AMBER if (i*5+j*3) % 7 else GREEN)
            if (i*5+j*3) % 7:
                rod(r, "haczyk", (x, y+.09, .12), (x, y+.09, .17), .01, BRASS, 5)
                form(r, "brelok", x, .165, [(y-.1, .035, .012, 0), (y-.06, .05, .014, 0), (y, .03, .012, 0), (y+.08, .008, .008, 0)], (GOLD, EMER, CREAM)[(i+j) % 3], 8)
            else:
                chunk(r, "list", (x, y-.05, .15), (.18, .02, .1), (12, 10, 0), LINEN)


@model(12000, (.35, .15, 1))
def run30_turnstile(r):
    # Bramka ze skanerem broni 5,2 × 3,45 m: kołowroty po bokach, środkiem prześwit 2,5 m pod świetlnym łukiem.
    for k in SIDES:
        for x in (1.45, 2.45):
            form(r, "slup", k*x, 0, [(0, .17, .3, 0), (.1, .17, .3, 0), (.16, .12, .24, 0), (.86, .12, .24, 0), (.96, .15, .28, 0), (1.02, .05, .12, 0)], TILE, 16)
            for y in (.18, .84):
                wire(r, [(k*x+.125*cos(a), y, .245*sin(a)) for a in (tau*i/18 for i in range(19))], .02, GOLD, 5)
        for i in range(3):
            a = tau*i/3-.5
            rod(r, "ramie", (k*2.33, .74, 0), (k*(2.33-.6*max(.35, abs(cos(a)))), .74+.3*sin(a), .32*cos(a+1)), .025, BRASS, 7)
        ball(r, "piasta", k*2.32, .74, 0, .07, BRASS, 10)
        for z in SIDES:
            screen(r, "lock_gun", k*2.45, 1.16, z*.03, .26, .13, 0 if z > 0 else pi)
        box(r, "czytnik", k*2.45, 1.16, 0, .31, .18, .05, INK, .01)
        rod(r, "trzpien", (k*2.45, 1.0, 0), (k*2.45, 1.1, 0), .03, BRASS, 8)
    pts = [(-1.45, .95)]+[(-1.45*cos(a), 2.05+1.12*sin(a)) for a in (pi*i/18 for i in range(19))]+[(1.45, .95)]
    for a, b in zip(pts, pts[1:]):
        m = (a[0]+b[0])/2
        beam(r, "luk", (a[0], a[1], 0), (b[0], b[1], 0), .34, .17, CREAM, up=(-m, .2, 0))
    for z in (-.18, .18):
        wire(r, [(x*1.0, y, z) for x, y in pts], .032, GOLD, 6)
    for z in (-.1, .1):
        wire(r, [(x*.935, 2.05+(y-2.05)*.92 if y > 2.05 else y, z) for x, y in pts], .026, AMBER, 6)
    for k in SIDES:  # Cewki skanera na nogach łuku.
        for i in range(3):
            y = 1.25+i*.26
            box(r, "cewka", k*1.45, y, 0, .24, .1, .42, BRASS, .015)
            box(r, "swiatlo", k*1.45, y, 0, .25, .03, .43, AMBER)
    box(r, "kartusz", 0, 3.27, 0, 2.5, .34, .44, INK, .02)
    for z in SIDES:
        for y in (3.09, 3.45):
            box(r, "listwa", 0, y, z*.225, 2.56, .035, .03, GOLD)
        for x in (-1.27, 1.27):
            box(r, "listwa", x, 3.27, z*.225, .035, .36, .03, GOLD)
    screen(r, "gate", 0, 3.27, .228, 1.96, .306)
    box(r, "mozaika", 0, 3.27, -.225, 2.4, .28, .02, MOSAIC)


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
    # Wkład indukcyjny pod kamieniami i odczyt na barierce.
    for y in (.965, 1.02):
        wire(r, [(.41*cos(a), y, .36*sin(a)) for a in (tau*i/24 for i in range(25))], .026, AMBER, 6)
    monitor(r, "bars", 0, 1.12, .54, .34, .17, d=.04)
    rod(r, "wspornik", (0, .95, .56), (0, 1.05, .56), .025, BRASS, 7)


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
    monitor(r, "wash", .3, 1.68, .585, .44, .22, d=.03)  # inne programy: nakładki run30_wash_*
    halo(r, 0, .95, .6, .655, BLUE, .02, 32, "z")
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

@model(18000, (.45, .2, 1))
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
    # Sterownik wpięty w starą tablicę: ekran, dwa ocalałe zegary, kable w dół.
    box(r, "tablica", 1.15, 1.75, 1.2, 1.5, 1.0, .1, WALNUT, .02)
    monitor(r, "boiler", 1.15, 1.98, 1.24, 1.12, .5)
    for i in range(4):
        x = .72+i*.12
        wire(r, [(x, 1.28, 1.24), (x-.02, .95, 1.32), (x+.1*i-.1, .5, 1.22), (x+.14*i-.1, .04, 1.3)], .03, (INK, COPPER)[i % 2], 7)
    # Rdzeń w dennicy: wziernik z żarem, szczęki i przewody chłodzenia.
    rod(r, "kolnierz_rdzenia", (2.5, ybody, 0), (2.74, ybody, 0), .74, NERO, 28)
    halo(r, 2.76, ybody, 0, .7, BRASS, .06, 32, "x")
    rod(r, "zar_rdzenia", (2.72, ybody, 0), (2.77, ybody, 0), .52, AMBER, 28)
    rod(r, "jadro", (2.72, ybody, 0), (2.82, ybody, 0), .2, WHITE, 20)
    for q in (.36, .5):
        halo(r, 2.785, ybody, 0, q, INK, .03, 28, "x")
    for i in range(6):
        a = tau*i/6+.26
        beam(r, "szczeka", (2.79, ybody+.24*cos(a), .24*sin(a)), (2.79, ybody+.8*cos(a), .8*sin(a)), .1, .07, BRASS, up=(1, 0, 0))
    for k in SIDES:
        wire(r, [(2.66, ybody-.5, k*.45), (2.86, ybody-.85, k*.6), (2.8, .4, k*.75), (2.5, .1, k*.85)], .055, COPPER, 8)
    for x in (-.575, .575):
        halo(r, x, ybody, 0, 1.205, AMBER, .03, 36, "x")
    for i, (x, y, q) in enumerate(((.7, 1.45, .13), (1.05, 1.45, .13))):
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


@model(7500, (.4, .1, 1))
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
    rod(r, "zegar", (1.2, 1.5, .26), (1.2, 1.5, .34), .13, BRASS, 18)
    rod(r, "tarcza", (1.2, 1.5, .34), (1.2, 1.5, .345), .11, WHITE, 18)
    # Dołożona automatyka: sterownik na opasce, czujniki przepływu i kable, które omijają ekran bokiem i dołem.
    for path in ([(-1.25, 1.5, .37), (-.8, 1.62, .4), (-.1, 1.86, .4), (-.02, 1.99, .36)], [(-.35, 1.98, .4), (-.24, 1.9, .42), (.08, 1.92, .4), (.1, 1.99, .36)],
                 [(.65, 2.38, .37), (.62, 2.2, .4), (.56, 1.98, .4), (.24, 1.93, .4), (.2, 1.99, .36)]):
        wire(r, path, .016, INK, 6)
    box(r, "opaska", .1, 2.15, .29, 1.1, .05, .1, STEEL)
    monitor(r, "pipe", .1, 2.15, .33, .56, .28)
    for x, y, q, m in ((-1.25, 1.45, .15, AMBER), (-.35, 1.95, .18, GREEN), (.65, 2.35, .15, AMBER)):
        form(r, "czujnik", x, .2, [(y, q, q, 0), (y+.14, q, q, 0)], CREAM, 14)
        halo(r, x, y+.07, .2, q+.005, m, .02, 18)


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
    halo(r, 0, .575, 0, .22, AMBER, .018, 24)  # płyta indukcyjna w blacie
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


@model(7500, (.5, .4, 1))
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
    halo(r, 0, .885, 0, 1.535, AMBER, .024, 48)
    # Panel balii od strony leżaków: temperatura i program ziół.
    rod(r, "slupek", (-1.52, .5, 0), (-1.52, 1.14, 0), .05, BRASS, 10)
    rod(r, "tarcza", (-1.58, 1.32, 0), (-1.46, 1.32, 0), .22, INK, 22)
    for k, yaw in ((-1, -pi/2), (1, pi/2)):
        screen(r, "dial", -1.52+k*.064, 1.32, 0, .31, .31, yaw)
        halo(r, -1.52+k*.055, 1.32, 0, .215, BRASS, .02, 22, "x")
    form(r, "woda", 0, 0, [(.8, 1.43, 1.43, 0), (.82, 1.43, 1.43, 0), (.821, .01, .01, 0)], EMER, 36)
    box(r, "stopien", 0, .15, 1.95, 1.0, .3, .36, PINE)
    box(r, "stopien", 0, .32, 1.7, 1.0, .64, .3, PINE)
    for k in SIDES:
        wire(r, [(k*.42, .1, 1.95), (k*.42, 1.1, 1.8), (k*.42, 1.25, 1.55), (k*.42, 1.0, 1.42)], .028, BRASS, 7)


@model(5000, (.4, .15, 1))
def run30_lamp(r):
    # Latarnia uliczna 4 m: żeliwny trzon, trzy kule i miedziana czapa.
    form(r, "stopa", 0, 0, [(0, .28, .28, 0), (.12, .28, .28, 0), (.2, .19, .19, 0), (.6, .16, .16, 0), (.7, .2, .2, 0), (.78, .09, .09, 0)], TILE, 16)
    form(r, "trzon", 0, 0, [(.76, .085, .085, 0), (3.0, .055, .055, 0), (3.05, .1, .1, 0), (3.15, .1, .1, 0), (3.2, .05, .05, 0), (3.55, .05, .05, 0)], INK, 12)
    for y, q in ((.72, .2), (1.7, .08), (3.1, .105)):
        wire(r, ringpts(0, y, 0, q, n=20), .02, GOLD, 5)
    # Moduł miejski: kamera, głośnik, pierścień stanu i gniazdo ładowania.
    form(r, "modul", 0, 0, [(1.95, .1, .1, 0), (2.0, .15, .15, 0), (2.42, .15, .15, 0), (2.48, .09, .09, 0)], CREAM, 14)
    for y in (2.04, 2.38):
        halo(r, 0, y, 0, .155, AMBER, .022, 18)
    for i in range(3):
        box(r, "glosnik", 0, 2.14+i*.06, .145, .14, .025, .03, INK)
    rod(r, "wysiegnik", (0, 2.3, -.12), (0, 2.34, -.34), .022, INK, 6)
    chunk(r, "kamera", (0, 2.32, -.42), (.1, .1, .22), (-18, 0, 0), CREAM)
    rod(r, "obiektyw", (0, 2.285, -.525), (0, 2.28, -.545), .034, AMBER, 9)
    box(r, "gniazdo", 0, 1.16, .1, .15, .24, .09, EMER, .015)
    box(r, "dioda", 0, 1.23, .15, .09, .03, .015, GREEN)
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


@model(5500, (.4, .2, 1))
def run30_chimney(r):
    # Komin kotłowni 5 m: cegła, opaski, kołpak i dołożony kołnierz filtra ze stanem dymu (+Z).
    form(r, "trzon", 0, 0, [(0, .85, .85, 0), (.5, .85, .85, 0), (.6, .72, .72, 0), (4.6, .58, .58, 0)], "mat_canal_stone_wall", 16)
    for y, q in ((.55, .8), (2.0, .7), (3.4, .65)):
        wire(r, ringpts(0, y, 0, q, n=24), .05, COPPER, 6)
    form(r, "wieniec", 0, 0, [(4.55, .6, .6, 0), (4.7, .76, .76, 0), (4.95, .76, .76, 0), (5.0, .5, .5, 0), (4.8, .48, .48, 0)], TILE, 16)
    for i in range(10):
        chunk(r, "szczebel", (0, .8+i*.38, .76-.014*i), (.36, .03, .1), (0, 0, 0), STEEL)
    form(r, "filtr", 0, 0, [(2.5, .7, .7, 0), (2.56, .84, .84, 0), (3.24, .84, .84, 0), (3.3, .66, .66, 0)], CREAM, 20)
    for y in (2.63, 3.17):
        halo(r, 0, y, 0, .86, GREEN, .045, 28)
    for i in range(10):
        a = tau*(i+.5)/10+pi/2
        rod(r, "lamela", (.85*cos(a), 2.72, .85*sin(a)), (.85*cos(a), 3.08, .85*sin(a)), .045, BRASS, 7)
    monitor(r, "smog", 0, 2.9, .84, .78, .39)
    wire(r, [(.6, 2.55, .42), (.68, 1.9, .4), (.7, .7, .42), (.86, .1, .5)], .035, INK, 6)


# ───────────── bliska przyszłość ─────────────

@model(5000, (.4, .35, 1))
def run30_hydro(r):
    # Wkład hydroponiczny do donic 1,2 × 0,5 m: miedziana taca, paprocie i łuk z lampą wzrostową; y 0 = kapa donicy.
    box(r, "taca", 0, .05, 0, 1.14, .1, .44, COPPER, .015)
    box(r, "podloze", 0, .1, 0, 1.06, .02, .36, INK)
    box(r, "led", 0, .06, .224, .9, .025, .012, GREEN)
    for i in range(7):
        x, z = -.45+.15*i, .07*(-1)**i
        tall = .36+.07*((i*3) % 4)
        for j in range(7):
            a = tau*j/7+i*.9
            c, s = cos(a), sin(a)
            reach = .13+.03*(j % 3)
            mat = ("mat_bio_leaf", "mat_bio_leaf_dark")[(i+j) % 2]
            blade(r, "lisc", (x+.02*c, .1, z+.02*s), (x+reach*c, .1+tall*(.75+.12*(j % 3)), z+reach*.8*s), (-c, .3, -s), .025, .075, .012, .012, mat)
    for k in SIDES:
        rod(r, "slupek", (k*.54, .08, -.18), (k*.54, .74, -.18), .02, BRASS, 7)
        wire(r, [(k*.54, .74, -.18), (k*.53, .84, -.12), (k*.5, .86, 0)], .02, BRASS, 6)
    box(r, "oprawa", 0, .87, 0, 1.06, .05, .13, CREAM, .012)
    box(r, "swietlowka", 0, .838, 0, .98, .025, .07, VIOLET)


@model(6500, (.45, -.25, 1))
def run30_barber_arm(r):
    # Ramię golibrody pod sufitem (y 0): bęben, trzy człony, nożyce i brzytwa nad głową klienta; zasięg ku +Z.
    form(r, "bazowy", 0, 0, [(-.16, .2, .2, 0), (-.12, .26, .26, 0), (0, .3, .3, 0)], BRASS, 22)
    halo(r, 0, -.13, 0, .265, AMBER, .024, 26)
    rod(r, "kolumna", (0, -.12, 0), (0, -.62, 0), .07, CREAM, 14)
    ball(r, "bark", 0, -.66, 0, .12, EMER, 14)
    halo(r, 0, -.66, 0, .125, GOLD, .018, 20, "x")
    beam(r, "ramie", (0, -.68, .06), (0, -.98, .56), .13, .11, CREAM)
    for k in SIDES:
        rod(r, "silownik", (k*.09, -.62, .1), (k*.09, -.94, .5), .02, GOLD, 7)
    rod(r, "lokiec", (-.11, -1.0, .6), (.11, -1.0, .6), .1, AMBER, 16)
    for k in SIDES:
        rod(r, "pokrywa", (k*.11, -1.0, .6), (k*.14, -1.0, .6), .115, BRASS, 16)
    beam(r, "przedramie", (0, -1.06, .58), (0, -1.38, .36), .1, .09, CREAM)
    ball(r, "nadgarstek", 0, -1.42, .33, .075, BRASS, 12)
    monitor(r, "hair", 0, -.8, .5, .36, .135, d=.04)
    # Nożyce, brzytwa i lampka.
    for k in SIDES:
        blade(r, "ostrze", (k*.012, -1.46, .33), (-k*.045, -1.78, .38), (0, .2, 1), .05, .045, .01, .014, STEEL)
        wire(r, ringpts(k*.05, -1.44, .3, .045, "z", 14), .013, GOLD, 5)
    wire(r, [(0, -1.4, .33), (-.2, -1.42, .36), (-.24, -1.52, .4)], .02, BRASS, 6)
    chunk(r, "brzytwa", (-.24, -1.63, .4), (.02, .2, .06), (0, 0, 8), STEEL)
    wire(r, [(0, -1.4, .33), (.18, -1.4, .36), (.23, -1.47, .4)], .02, BRASS, 6)
    form(r, "lampka", .23, .4, [(-1.56, .075, .075, 0), (-1.48, .03, .03, 0)], EMER, 12)
    form(r, "zarnik", .23, .4, [(-1.575, .06, .06, 0), (-1.558, .066, .066, 0)], WHITE, 12)


@model(13000, (.45, .3, 1))
def run30_masseur(r):
    # Stół z robotem-masażystą: czteroręki automat w ręczniku na głowie, rama za stołem (−Z); obwiednia 2,1 × 1,2 m.
    MODELS["run30_massage"][0](r)
    z = -.62
    slab(r, "cokol", 0, 0, z, .8, .12, .36, .06, NERO)
    form(r, "podstawa", 0, z, [(.12, .26, .16, 0), (.3, .2, .14, 0), (.75, .16, .12, 0)], BRASS, 18)
    form(r, "tors", 0, z, [(.74, .2, .14, 0), (.95, .29, .17, 0), (1.25, .33, .18, 0), (1.4, .28, .16, 0), (1.46, .1, .09, 0)], CREAM, 22)
    prism(r, "fartuch", [(-.15, .82), (.15, .82), (.2, 1.24), (-.2, 1.24)], "z", z+.165, z+.19, EMER)
    halo(r, 0, .78, z, .19, AMBER, .022, 24)
    rod(r, "szyja", (0, 1.44, z), (0, 1.54, z), .06, BRASS, 12)
    box(r, "glowa", 0, 1.7, z, .4, .34, .28, CREAM, .07)
    box(r, "wizjer", 0, 1.7, z+.13, .33, .29, .035, INK, .02)
    screen(r, "face_masseur", 0, 1.7, z+.152, .29, .27)
    form(r, "turban", 0, z, [(1.85, .2, .16, 0), (1.9, .24, .19, 0), (2.0, .21, .17, 0), (2.08, .1, .08, 0), (2.1, .02, .02, 0)], LINEN, 16)
    wire(r, [(-.2, 1.92, z+.1), (0, 1.98, z+.19), (.2, 1.9, z+.1)], .035, VELVET, 7)
    for k in SIDES:
        for i, (sy, ex, ey, hx, hz) in enumerate(((1.32, .62, 1.38, .5, .1), (1.02, .5, 1.12, .22, -.02))):
            a, b, c = (k*.31, sy, z+.02), (k*ex, ey, z+.22), (k*hx, .92, hz)
            ball(r, "bark", *a, .095, BRASS, 12)
            rod(r, "ramie", a, b, .055, CREAM, 10)
            ball(r, "lokiec", *b, .07, AMBER, 11)
            rod(r, "przedramie", b, c, .046, CREAM, 10)
            halo(r, c[0], c[1]+.05, c[2], .055, GOLD, .014, 14)
            form(r, "dlon", c[0], c[2], [(.835, .085, .11, 0), (.88, .1, .13, 0), (.94, .06, .08, 0)], LINEN if i else VELVET, 14)
            rod(r, "stempel", (c[0], .81, c[2]), (c[0], .84, c[2]), .07, AMBER, 14)


@model(9000, (.4, .1, 1))
def run30_ir_panel(r):
    # Grzejnik podczerwieni do sauny 1,4 × 1,7 m z biometrią; tył z = 0, y 0 = dół panelu.
    box(r, "rama", 0, .85, .04, 1.4, 1.7, .08, WALNUT, .015)
    box(r, "wneka", -.24, .85, .085, .82, 1.5, .02, INK)
    for i in range(5):
        rod(r, "zarnik", (-.56+i*.16, .2, .12), (-.56+i*.16, 1.5, .12), .032, AMBER, 9)
    for y in (.14, 1.56):
        box(r, "gniazda", -.24, y, .12, .84, .09, .09, BRASS, .01)
    for i in range(6):
        box(r, "zebro", -.64+i*.16, .85, .15, .02, 1.4, .05, COPPER)
    monitor(r, "bio", .44, 1.2, .08, .36, .36)
    rod(r, "czytnik", (.44, .76, .08), (.44, .76, .11), .13, BRASS, 22)
    rod(r, "pole_dloni", (.44, .76, .11), (.44, .76, .116), .105, GREEN, 22)
    for i, h in enumerate((.1, .13, .14, .12)):
        box(r, "palec", .395+i*.03, .74+h*.35, .12, .017, h*.7, .012, INK)
    box(r, "dlon", .44, .72, .12, .11, .07, .012, INK)
    box(r, "kratka", .44, .32, .09, .34, .34, .03, BRASS)
    for i in range(5):
        box(r, "szczelina", .44, .2+i*.06, .108, .28, .025, .01, INK)


@model(8000, (.4, -.35, 1))
def run30_steam_ring(r):
    # Pierścień pary pod sufitem (y 0) nad gorącą misą: miedziany kolektor z dyszami, świetlówki i słój z ziołami.
    for q, y, w in ((1.25, -.62, .075), (.62, -.5, .05)):
        wire(r, ringpts(0, y, 0, q, n=48), w, COPPER, 9)
        halo(r, 0, y-w-.01, 0, q, AMBER, .024, 48)
    for i in range(4):
        a = tau*i/4+pi/4
        c, s = cos(a), sin(a)
        rod(r, "wieszak", (1.25*c, -.6, 1.25*s), (.95*c, 0, .95*s), .024, BRASS, 7)
        rod(r, "lacznik", (.62*c, -.5, .62*s), (1.25*c, -.62, 1.25*s), .035, COPPER, 8)
        form(r, "rozeta", .95*c, .95*s, [(-.03, .1, .1, 0), (0, .1, .1, 0)], BRASS, 12)
    for i in range(10):
        a = tau*i/10
        c, s = cos(a), sin(a)
        rod(r, "dysza", (1.25*c, -.66, 1.25*s), (1.2*c, -.82, 1.2*s), .045, BRASS, 9, .07)
        halo(r, 1.25*c, -.62, 1.25*s, .088, BRASS, .016, 10, "x" if abs(c) < .7 else "z")
    form(r, "sloj", 0, 0, [(-.95, .05, .05, 0), (-.9, .2, .2, 0), (-.55, .24, .24, 0), (-.42, .12, .12, 0)], GREEN, 18)
    for y in (-.88, -.72, -.56):
        halo(r, 0, y, 0, .222+.03*(y+.88), BRASS, .022, 22)
    form(r, "pokrywa", 0, 0, [(-.44, .16, .16, 0), (-.36, .16, .16, 0), (-.3, .07, .07, 0), (0, .07, .07, 0)], BRASS, 16)


@model(9000, (.4, -.1, 1))
def run30_fold_robot(r):
    # Podsufitowa składarka w pralni, szyna 6 m wzdłuż X (y 0 = strop): dwa wózki, chwytak z prześcieradłem i półka z kostkami.
    for z in (-.16, .16):
        box(r, "szyna", 0, -.3, z, 6, .1, .07, STEEL)
        box(r, "stopka", 0, -.255, z, 6, .02, .12, STEEL)
    box(r, "led", 0, -.29, .2, 5.8, .035, .015, WHITE)
    for x in (-2.8, -.95, .95, 2.8):
        box(r, "jarzmo", x, -.24, 0, .1, .06, .5, BRASS)
        rod(r, "wieszak", (x, -.24, 0), (x, 0, 0), .035, STEEL, 8)
        form(r, "plyta", x, 0, [(-.025, .13, .13, 0), (0, .13, .13, 0)], STEEL, 12)
    wire(r, [(-3+6*i/36, -.2-.05*abs(sin(i*pi/6)), -.24) for i in range(37)], .022, INK, 5)
    # Wózek chwytaka.
    x = -1.3
    box(r, "wozek", x, -.42, 0, .56, .2, .5, CREAM, .04)
    monitor(r, "bars", x, -.42, .245, .3, .13, d=.03)
    halo(r, x, -.54, 0, .13, AMBER, .024, 20)
    rod(r, "teleskop", (x, -.5, 0), (x, -.8, 0), .07, BRASS, 12)
    rod(r, "teleskop", (x, -.78, 0), (x, -.98, 0), .045, STEEL, 12)
    box(r, "belka", x, -1.0, 0, 1.1, .07, .1, EMER, .01)
    for k in SIDES:
        for u in (.2, .48):
            chunk(r, "klips", (x+k*u, -1.07, 0), (.06, .1, .09), (0, 0, 0), BRASS)
    blanket(r, "przescieradlo", [[(x-.5+.125*j, -1.08-.085*t, .035*sin(j*1.3+t*.5)+.012*t*sin(j*.8)) for j in range(9)] for t in range(6)], LINEN, .02)
    # Wózek z gotowymi kostkami.
    x = 1.7
    box(r, "wozek", x, -.42, 0, .5, .2, .5, CREAM, .04)
    halo(r, x, -.54, 0, .12, GREEN, .024, 20)
    for k in SIDES:
        rod(r, "ciegno", (x+k*.4, -.98, 0), (x+k*.18, -.5, 0), .022, BRASS, 7)
    box(r, "polka", x, -1.0, 0, 1.0, .05, .5, EMER, .01)
    for i in range(3):
        for j in range(3-i % 2):
            slab(r, "kostka", x-.31+i*.31, -.975+j*.075, 0, .27, .07, .36, .03, (LINEN, VELVET, CREAM)[(i+j) % 3])


@model(12000, (.5, .3, 1))
def run30_stoker(r):
    # Palacz „Zenek”, 1,65 m: gąsienicowy automat z łopatą, który dorzuca do Bożeny; przód +Z.
    for k in SIDES:
        prism(r, "gasienica", [(-.42, .08), (-.34, 0), (.34, 0), (.42, .08), (.42, .2), (.3, .3), (-.3, .3), (-.42, .2)], "x", *sorted((k*.24, k*.42)), RUBBER)
        for z in (-.28, 0, .28):
            rod(r, "kolo", (k*.42, .14, z), (k*.44, .14, z), .09, BRASS, 14)
    box(r, "wanna", 0, .3, 0, .5, .22, .74, NERO, .03)
    form(r, "talia", 0, 0, [(.4, .2, .2, 0), (.5, .16, .16, 0), (.58, .16, .16, 0)], BRASS, 16)
    form(r, "kociolek", 0, 0, [(.56, .24, .22, 0), (.66, .33, .3, 0), (1.0, .34, .31, 0), (1.14, .28, .25, 0), (1.18, .1, .1, 0)], COPPER, 24)
    for y, q in ((.68, .335), (1.0, .345)):
        wire(r, [(q*cos(a), y, q*.91*sin(a)) for a in (tau*i/28 for i in range(29))], .024, BRASS, 6)
    prism(r, "okno", [(-.13, .74), (.13, .74), (.13, .9), (-.13, .9)], "z", .29, .325, AMBER)
    for i in range(3):
        box(r, "ruszt", -.07+i*.07, .82, .33, .022, .19, .02, INK)
    rod(r, "rura", (-.2, 1.05, -.2), (-.2, 1.5, -.26), .05, METAL, 10)
    form(r, "daszek_rury", -.2, -.26, [(1.5, .08, .08, 0), (1.56, .02, .02, 0)], METAL, 10)
    rod(r, "szyja", (0, 1.15, 0), (0, 1.24, 0), .07, BRASS, 12)
    box(r, "glowa", 0, 1.4, .02, .42, .32, .32, NERO, .05)
    screen(r, "face_stoker", 0, 1.4, .184, .32, .28)
    for sx, sy, w, h in ((0, 1, .38, .022), (0, -1, .38, .022), (1, 0, .022, .3), (-1, 0, .022, .3)):
        box(r, "ramka", sx*.18, 1.4+sy*.15, .186, w, h, .03, BRASS)
    form(r, "kaszkiet", 0, .02, [(1.55, .23, .2, 0), (1.6, .25, .22, 0), (1.65, .2, .17, 0), (1.66, .02, .02, 0)], NAVY, 16)
    prism(r, "daszek", [(-.18, .16), (.18, .16), (.12, .33), (-.12, .33)], "y", 1.55, 1.575, INK)
    arms = {1: ((.35, 1.04, 0), (.5, .82, .16), (.3, .74, .44)), -1: ((-.35, 1.04, 0), (-.52, .86, .1), (-.2, .98, .34))}
    for a, b, c in arms.values():
        ball(r, "bark", *a, .1, BRASS, 12)
        rod(r, "ramie", a, b, .055, CREAM, 10)
        ball(r, "lokiec", *b, .07, AMBER, 11)
        rod(r, "przedramie", b, c, .046, CREAM, 10)
        ball(r, "dlon", *c, .06, BRASS, 10)
    rod(r, "trzonek", (-.28, 1.02, .3), (.72, .5, .58), .022, PINE, 8)
    chunk(r, "szufla", (.86, .44, .62), (.34, .03, .28), (0, -14, -24), STEEL)
    for i in range(5):
        chunk(r, "wegiel", (.8+.06*(i % 3), .5+.03*(i % 2), .55+.06*(i//2)), (.09, .08, .1), (31*i, 47*i, 19*i), INK)


@model(9000, (.45, .3, 1))
def run30_exchanger(r):
    # Wymiennik ciepła na dachu 3,6 × 1,7 × 1,9 m: wężownica od +Z, dwa wentylatory, odczyt odzysku i czapa śniegu.
    for x in (-1.5, 1.5):
        box(r, "stopa", x, .08, 0, .3, .16, 1.6, NERO, .01)
    box(r, "wanna", 0, .3, 0, 3.6, .3, 1.6, TILE, .02)
    box(r, "obudowa", 0, 1.02, -.12, 3.5, 1.16, 1.3, CREAM, .03)
    box(r, "wieko", 0, 1.64, -.05, 3.64, .1, 1.64, EMER, .02)
    for x in (-1.74, 1.02):
        box(r, "narozny", x, 1.02, .62, .12, 1.16, .16, CREAM, .015)
    box(r, "wneka", -.36, 1.02, .535, 2.64, 1.12, .02, INK)
    # Wężownica: jedna rura w dziewięciu przebiegach.
    path = []
    for i in range(7):
        y = .54+i*.16
        ends = (-1.52, .8) if i % 2 == 0 else (.8, -1.52)
        for e in ends:
            path.append((e, y, .64))
        if i < 6:
            path.append((ends[1]+(.1 if ends[1] > 0 else -.1), y+.08, .64))
    wire(r, path, .045, COPPER, 8)
    for i in range(6):  # Gorąca strona obiegu: żarzy się między zwojami.
        rod(r, "zar", (-1.5, .62+i*.16, .585), (.78, .62+i*.16, .585), .032, AMBER, 6)
    for x in (-1.1, -.36, .38):
        box(r, "grzebien", x, 1.02, .66, .05, 1.1, .1, BRASS)
    box(r, "led", -.36, .47, .68, 2.5, .03, .03, AMBER)
    monitor(r, "heat", 1.4, 1.28, .54, .56, .28)
    for i in range(4):
        box(r, "zaluzja", 1.4, .62+i*.1, .545, .56, .05, .03, INK)
    for x in (-.85, .85):
        form(r, "gardziel", x, -.05, [(1.68, .58, .58, 0), (1.84, .62, .62, 0), (1.86, .56, .56, 0), (1.74, .52, .52, 0)], BRASS, 24)
        halo(r, x, 1.79, -.05, .5, AMBER, .022, 24)
        for i in range(5):
            a = tau*i/5+x
            blade(r, "lopata", (x+.08*cos(a), 1.76, -.05+.08*sin(a)), (x+.48*cos(a), 1.77, -.05+.48*sin(a)), (.35*sin(a), 1, -.35*cos(a)), .1, .22, .18, .02, STEEL)
        form(r, "piasta", x, -.05, [(1.72, .12, .12, 0), (1.82, .1, .1, 0), (1.84, .01, .01, 0)], INK, 12)
    slab(r, "snieg", 0, 1.69, -.62, 3.5, .1, .4, .1, "mat_nat_snow")
    slab(r, "snieg", 0, 1.69, .5, .7, .08, .4, .08, "mat_nat_snow")
    for i in range(6):
        box(r, "zebro_tyl", -1.4+i*.56, 1.02, -.785, .3, .9, .03, BRASS)
    wire(r, [(1.75, .6, -.3), (1.95, .6, -.3), (1.95, .12, -.3), (1.95, .05, -.75)], .07, COPPER, 9)


@model(3500, (.4, -.1, 1))
def run30_water_board(r):
    # Tablica stanu niecki 2 × 1 m pod galerią (y 0 = strop), ekrany po obu stronach.
    for k in SIDES:
        rod(r, "wieszak", (k*.8, 0, 0), (k*.8, -.16, 0), .035, BRASS, 9)
        form(r, "rozeta", k*.8, 0, [(-.03, .1, .1, 0), (0, .1, .1, 0)], BRASS, 12)
        rod(r, "slimak", (k*1.1, -.66, -.09), (k*1.1, -.66, .09), .12, BRASS, 16)
        rod(r, "oko_slimaka", (k*1.1, -.66, -.1), (k*1.1, -.66, .1), .06, AMBER, 12)
    box(r, "obudowa", 0, -.66, 0, 2.12, 1.06, .14, INK, .02)
    for z in SIDES:
        for sx, sy, w, h in ((0, 1, 2.18, .05), (0, -1, 2.18, .05), (1, 0, .05, 1.06), (-1, 0, .05, 1.06)):
            box(r, "rama", sx*1.065, -.66+sy*.53, z*.07, w, h, .05, GOLD)
        screen(r, "pool", 0, -.66, z*.075, 1.98, .99, 0 if z > 0 else pi)


@model(6000, (.4, .1, 1))
def run30_moon(r):
    # Lewitujący księżyc nad fontanną: mleczny klosz w mosiężnym żyroskopie, trzyma szyk żurawi; środek w 0.
    ball(r, "klosz", 0, 0, 0, .3, WHITE, 20, rows=12)
    halo(r, 0, 0, 0, .5, BRASS, .035, 36)
    halo(r, 0, 0, 0, .43, BLUE, .02, 36, "x")
    halo(r, 0, 0, 0, .43, GOLD, .02, 36, "z")
    for i in range(8):
        a = tau*i/8
        rod(r, "znacznik", (.46*cos(a), 0, .46*sin(a)), (.56*cos(a), 0, .56*sin(a)), .04, AMBER if i % 2 else BRASS, 8)
    form(r, "stateczniki", 0, 0, [(-.52, .02, .02, 0), (-.44, .13, .13, 0), (-.4, .13, .13, 0), (-.36, .05, .05, 0)], BRASS, 16)
    form(r, "ciag", 0, 0, [(-.55, .07, .07, 0), (-.515, .1, .1, 0)], AMBER, 14)


@model(6500, (.5, .35, 1))
def run30_towel_drone(r):
    # Dron ręcznikowy, 1,5 m: cztery wirniki w osłonach, kremowy brzuch, taca z ręcznikami i herbatą; środek w 0, przód +Z.
    form(r, "brzuch", 0, 0, [(-.12, .1, .14, 0), (-.06, .24, .32, 0), (.04, .26, .35, 0), (.12, .18, .25, 0), (.16, .03, .04, 0)], CREAM, 22)
    wire(r, [(.265*cos(a), 0, .355*sin(a)) for a in (tau*i/28 for i in range(29))], .02, GOLD, 6)
    rod(r, "oko", (0, .02, .33), (0, .02, .38), .075, INK, 16)
    rod(r, "soczewka", (0, .02, .38), (0, .02, .395), .05, AMBER, 14)
    for kx in SIDES:
        for kz in SIDES:
            x, z = kx*.5, kz*.44
            beam(r, "ramie", (kx*.18, .04, kz*.18), (x, .06, z), .06, .04, BRASS)
            halo(r, x, .07, z, .26, EMER, .032, 24)
            halo(r, x, .035, z, .262, AMBER if kz < 0 else GREEN, .016, 24)
            rod(r, "silnik", (x, 0, z), (x, .1, z), .05, INK, 12)
            for i in range(3):
                a = tau*i/3+kx
                blade(r, "smiglo", (x+.03*cos(a), .1, z+.03*sin(a)), (x+.23*cos(a), .105, z+.23*sin(a)), (.3*sin(a), 1, -.3*cos(a)), .04, .06, .03, .012, STEEL)
    for kx in SIDES:
        for kz in SIDES:
            rod(r, "ciegno", (kx*.14, -.08, kz*.2), (kx*.26, -.4, kz*.2), .014, BRASS, 6)
    box(r, "taca", 0, -.41, 0, .66, .035, .5, WALNUT, .01)
    for j in range(3):
        slab(r, "recznik", -.12, -.39+j*.07, 0, .32-.02*j, .065, .4, .03, (LINEN, EMER, VELVET)[j])
    form(r, "szklanka", .21, .06, [(-.39, .045, .045, 0), (-.3, .038, .038, 0), (-.22, .052, .052, 0)], AMBER, 12)
    form(r, "cukiernica", .21, -.13, [(-.39, .05, .05, 0), (-.34, .06, .06, 0), (-.31, .02, .02, 0)], GOLD, 12)


@model(6000, (.5, .2, 1))
def run30_bike_charger(r):
    # Słupek ładowania rowerów 1,75 m: zielona glazura, ekran, dwa kable z wtyczkami; tył ku −Z.
    form(r, "stopa", 0, 0, [(0, .24, .2, 0), (.08, .24, .2, 0), (.14, .17, .13, 0)], NERO, 4)
    box(r, "trzon", 0, .72, 0, .3, 1.2, .22, TILE, .03)
    box(r, "glowica", 0, 1.45, 0, .46, .34, .26, CREAM, .05)
    monitor(r, "bike", 0, 1.45, .115, .34, .17, d=.03)
    form(r, "korona", 0, 0, [(1.61, .2, .13, 0), (1.66, .16, .1, 0), (1.7, .05, .04, 0)], COPPER, 14)
    halo(r, 0, 1.28, 0, .135, GREEN, .024, 20)
    box(r, "led", 0, .72, .113, .035, .95, .015, GREEN)
    for k in SIDES:
        box(r, "gniazdo", k*.18, 1.02, .02, .08, .2, .14, BRASS, .015)
        wire(r, [(k*.2, .95, .04), (k*.3, .6, .08), (k*.42, .22, .1), (k*.62, .1, .1), (k*.78, .28, .08), (k*.84, .46, .04)], .02, INK, 6)
        rod(r, "wtyczka", (k*.84, .44, .045), (k*.86, .56, .03), .035, AMBER, 9)


def _wash(cell):
    def draw(r):
        # Nakładka na ekran pralki z innym programem; współrzędne jak w run30_washer.
        box(r, "szybka", .3, 1.68, .623, .44, .22, .008, INK)
        screen(r, cell, .3, 1.68, .628, .44, .22)
    draw.__name__ = f"run30_{cell}"
    model(200, (.3, .1, 1))(draw)


for _c in ("wash_b", "wash_c", "wash_d"):
    _wash(_c)


@model(6500, (-.45, .25, 1))
def run30_price_board(r):
    # Cennik przed wejściem 1,3 × 0,5 × 2,4 m: ekran w zielonej glazurze, nad nim trzy smugi pary; przód +Z.
    slab(r, "stopa", 0, 0, 0, 1.36, .12, .5, .05, NERO)
    box(r, "korpus", 0, 1.03, -.03, 1.2, 1.82, .16, EMER, .02)
    for k in SIDES:
        form(r, "slupek", k*.62, 0, [(.12, .1, .13, 0), (.2, .075, .1, 0), (1.84, .075, .1, 0), (1.94, .1, .13, 0)], TILE, 12)
        for y in (.24, 1.8):
            wire(r, [(k*.62+.08*cos(a), y, .105*sin(a)) for a in (tau*i/14 for i in range(15))], .018, GOLD, 5)
    monitor(r, "price", 0, 1.06, .04, 1.0, 1.43)
    box(r, "led", 0, .22, .07, 1.04, .035, .03, AMBER)
    slab(r, "gzyms", 0, 1.94, 0, 1.5, .08, .36, .03, CREAM)
    slab(r, "snieg", .05, 2.02, -.03, 1.36, .06, .28, .05, "mat_nat_snow")
    for i in range(3):
        wire(r, [(-.2+i*.2+.05*sin(t*.9), 2.04+t*.055, 0) for t in range(9)], .034, AMBER, 7)
    for i in range(6):
        box(r, "zebro", -.45+i*.18, 1.05, -.12, .04, 1.5, .04, BRASS)


@model(9000, (-.35, .2, 1))
def run30_shelter(r):
    # Podgrzewana wiata z ławką i rozkładem, 3 × 1,5 × 2,9 m: tył −Z, promiennik pod falistym daszkiem.
    for k in SIDES:
        form(r, "slup", k*1.38, -.5, [(0, .16, .16, 0), (.1, .16, .16, 0), (.16, .11, .11, 0), (.95, .11, .11, 0), (1.02, .13, .13, 0), (1.06, .06, .06, 0)], TILE, 14)
        for y in (.2, .9):
            halo(r, k*1.38, y, -.5, .115, GOLD, .018, 16)
        rod(r, "trzon", (k*1.38, 1.0, -.5), (k*1.38, 2.52, -.5), .05, BRASS, 10)
        wire(r, [(k*1.38, 1.95, -.5), (k*1.38, 2.2, -.3), (k*1.38, 2.42, .05), (k*1.38, 2.6, .55)], .032, BRASS, 7)
    # Daszek: fala od tyłu ku ulicy, na nim śnieg, na krawędzi świetlówka.
    under = [(-.7+1.5*i/10, 2.5+.2*(i/10)+.07*sin(i/10*tau)) for i in range(11)]
    prism(r, "daszek", under+[(z, y+.08) for z, y in reversed(under)], "x", -1.56, 1.56, EMER)
    prism(r, "snieg", [(z, y+.08) for z, y in under[1:9]]+[(z, y+.17) for z, y in reversed(under[2:8])], "x", -1.44, 1.4, "mat_nat_snow")
    for k in SIDES:
        wire(r, [(k*1.57, y+.04, z) for z, y in under], .045, GOLD, 6)
    box(r, "swietlowka", 0, under[-1][1]+.03, .81, 3.06, .055, .04, WHITE)
    # Promiennik.
    box(r, "oprawa", 0, 2.44, .02, 2.1, .06, .3, BRASS, .01)
    for z in (-.06, .1):
        rod(r, "promiennik", (-1.0, 2.39, z), (1.0, 2.39, z), .036, AMBER, 8)
    for x in (-.8, .8):
        rod(r, "wieszak", (x, 2.44, .02), (x, 2.62, .02), .025, BRASS, 6)
    # Ściana z granatowej emalii: osłania od wiatru, na niej rozkład i trzy smugi pary.
    box(r, "sciana", 0, 1.6, -.5, 2.66, 1.3, .04, NAVY)
    for y in (.95, 2.25):
        box(r, "szyna", 0, y, -.5, 2.7, .06, .08, BRASS)
    monitor(r, "stop", -.48, 1.52, -.47, 1.29, .86)
    for i in range(3):
        wire(r, [(.62+i*.22+.055*sin(t*.8), 1.12+t*.09, -.46) for t in range(10)], .036, AMBER, 7)
    # Ławka: sosnowe listwy, żar pod siedziskiem.
    for i in range(4):
        box(r, "listwa", 0, .46, -.32+i*.14, 2.5, .05, .11, PINE, .008)
    for i in range(2):
        chunk(r, "oparcie", (0, .72+i*.15, -.41-.02*i), (2.5, .11, .04), (-8, 0, 0), PINE)
    for x in (-1.0, 0, 1.0):
        prism(r, "noga", [(-.34, 0), (.2, 0), (.14, .1), (.16, .43), (-.38, .43), (-.28, .1)], "x", x-.05, x+.05, NERO)
    box(r, "grzalka", 0, .455, .165, 2.5, .05, .03, AMBER)
    # Zapomniany ręcznik i termos.
    slab(r, "recznik", .85, .487, -.1, .34, .07, .26, .03, VELVET)
    form(r, "termos", .5, -.12, [(.487, .05, .05, 0), (.7, .05, .05, 0), (.72, .035, .035, 0), (.79, .04, .04, 0)], COPPER, 12)


@model(6000, (.4, .35, 1))
def run30_skylight(r):
    # Świetlik nad sauną 2,7 × 1,7 m: dwuspadowe szkło z ogniwami, jedna kwatera uchylona, nad kalenicą tablica stanu.
    box(r, "skrzynia", 0, .27, 0, 2.6, .54, 1.6, CREAM, .02)
    box(r, "cokol", 0, .07, 0, 2.7, .14, 1.7, TILE, .01)
    for z in SIDES:
        box(r, "led", 0, .47, z*.805, 2.5, .035, .02, AMBER)
        box(r, "okap", 0, .55, z*.82, 2.74, .05, .1, BRASS)
    for k in SIDES:
        box(r, "okap", k*1.32, .55, 0, .1, .05, 1.74, BRASS)
        prism(r, "szczyt", [(-.78, .56), (.78, .56), (0, 1.16)], "x", *sorted((k*1.26, k*1.31)), CREAM)
        for i in range(3):
            box(r, "zaluzja", k*1.315, .68+i*.1, 0, .02, .04, .8-i*.24, INK)
    box(r, "poswiata", 0, .575, 0, 2.5, .02, 1.5, AMBER)

    def pane(x0, x1, side, lift=0):
        # Kwatera od okapu do kalenicy: dół świeci sauną, góra to ogniwa.
        ca, sa = cos(lift), sin(lift)

        def at(x, t, n):
            # Obrót wokół kalenicy (y 1,16): t od kalenicy w dół 0…1, n ponad szkłem.
            y, z = -.6*t+.79*n, .79*t+.6*n
            return (x, 1.17+y*ca+z*sa, side*(z*ca-y*sa))
        for t0, t1, m in ((.5, .98, AMBER), (.04, .5, NAVY)):
            loft(r, "szklo", [[at(x, t0, .0), at(x, t1, .0), at(x, t1, .02), at(x, t0, .02)] for x in (x0, x1)], m)
        for t in (.02, .27, .5, 1):
            beam(r, "szpros", at(x0, t, .02), at(x1, t, .02), .035, .035, GOLD if t in (.27, .5) else BRASS)
        for x in (x0, (x0+x1)/2, x1):
            beam(r, "krokiew", at(x, 0, .02), at(x, 1, .02), .04 if x in (x0, x1) else .025, .04, BRASS)
        return at
    for side in SIDES:
        for i in range(3):
            x0 = -1.24+i*.83
            at = pane(x0+.01, x0+.81, side, .5 if side > 0 and i == 0 else 0)
            if side > 0 and i == 0:
                for x in (x0+.15, x0+.67):
                    rod(r, "silownik", (x, .6, .7), at(x, .8, 0), .02, STEEL, 7)
    rod(r, "kalenica", (-1.32, 1.18, 0), (1.32, 1.18, 0), .05, COPPER, 8)
    # Tablica nad kalenicą, czytelna z obu stron tarasu.
    for x in (-.25, 1.05):
        rod(r, "maszt", (x, 1.15, 0), (x, 1.4, 0), .035, BRASS, 8)
    box(r, "obudowa", .4, 1.68, 0, 1.68, .67, .1, INK, .015)
    for z in SIDES:
        for sx, sy, w, h in ((0, 1, 1.72, .035), (0, -1, 1.72, .035), (1, 0, .035, .67), (-1, 0, .035, .67)):
            box(r, "ramka", .4+sx*.845, 1.68+sy*.335, z*.05, w, h, .04, BRASS)
        screen(r, "skylight", .4, 1.68, z*.056, 1.6, .6, 0 if z > 0 else pi)
    slab(r, "snieg", .4, 2.01, 0, 1.5, .05, .1, .02, "mat_nat_snow")


main("run30")
