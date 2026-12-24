"""run29 „Kometa”: opuszczone wesołe miasteczko (karuzela, diabelski młyn, statek, autodrom, tunel strachu, budy)
po modernizacji z bliskiej przyszłości: mechaniczne rumaki, listwy LED, hologramy, automaty i czujniki Kurogane.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run29_kometa.py -- [--only run29_gate] [--no-preview]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

GOLD, CREAM, NAVY, OCHRE = "mat_run28_gold", "mat_mtr_white", "mat_mtr_navy", "mat_run29_ochre"
VELVET, INK, WALNUT, EMER = "mat_blk_violet", "mat_vlt_dark", "mat_res_dark_walnut", "mat_vlt_emerald"
STRIPES, BOARDS, ROUND, SPOOK = "mat_run29_stripes", "mat_run29_boards", "mat_run29_rounding", "mat_run29_spook"
MIRROR, LINEN, LEAF = "mat_dc_mirror_tiles", "mat_blk_white", "mat_bio_leaf"
RIM, TICKET, READER, SMILE, OOPS, SCORES = ["mat_screen_run29_"+n for n in ("rim", "ticket", "reader", "smile", "oops", "scores")]


def ball(r, name, x, y, z, rad, mat, seg=12, sy=1, sz=1, rows=7):
    form(r, name, x, z, [(y-rad*sy*cos(a), max(.004, rad*sin(a)), max(.004, rad*sin(a)*sz), 0) for a in (pi*i/rows for i in range(rows+1))], mat, seg)


def bulb(r, x, y, z, mat=AMBER, s=.07):
    form(r, "zarowka", x, z, [(y-s, s*.5, s*.5, 0), (y-s*.2, s, s, 0), (y+s*.5, s*.8, s*.8, 0), (y+s, .006, .006, 0)], mat, 7)


def display(r, mat, corners):
    """Ekran z teksturą: rogi lewy-dół, prawy-dół, prawy-góra, lewy-góra widziane od frontu."""
    import bmesh
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    face = bm.faces.new([bm.verts.new(ba._city_point(p)) for p in corners])
    for loop, coord in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = coord
    ba.mesh_object("ekran", bm, mat, parent=r)


def flat(r, mat, x, y, z, w, h, tilt=0):
    """Ekran frontem do +Z, odchylony do tyłu o `tilt` stopni."""
    c, q = cos(radians(tilt)), sin(radians(tilt))
    display(r, mat, [(x+u*w/2, y+v*h/2*c, z-v*h/2*q) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


def ring(r, x, y, z, rad, axis, w, mat, n=20, sides=4):
    wire(r, ringpts(x, y, z, rad, axis, n), w, mat, sides)


def joint(r, a, b, rad, light, shell=INK):
    """Przegub: bęben z jasnym pierścieniem na obu czołach."""
    rod(r, "przegub", a, b, rad, shell, 12)
    d = [q-p for p, q in zip(a, b)]
    n = hypot(*d)
    for p, k in ((a, -1), (b, 1)):
        q = [u+k*v/n*.008 for u, v in zip(p, d)]
        rod(r, "swiatlo", tuple(p), tuple(q), rad*.62, light, 10)
        rod(r, "oska", tuple(q), tuple(u+k*v/n*.01 for u, v in zip(q, d)), rad*.3, GOLD, 8)


def star_pts(cx, cy, rad, n=5, inner=.42, a0=pi/2):
    return [(cx+(rad if i % 2 == 0 else rad*inner)*cos(a0+pi*i/n), cy+(rad if i % 2 == 0 else rad*inner)*sin(a0+pi*i/n)) for i in range(2*n)]


def star(r, cx, cy, z0, z1, rad, mat, **kw):
    prism(r, "gwiazda", star_pts(cx, cy, rad, **kw), "z", z0, z1, mat)


def oval(r, name, pts, radii, mat, seg=10):
    """Bryła obła wzdłuż łamanej: pierścienie o promieniach (poziomy, pionowy) prostopadłe do osi w płaszczyźnie YZ."""
    rings = []
    for i, (p, (rx, ry)) in enumerate(zip(pts, radii)):
        a, b = pts[max(0, i-1)], pts[min(len(pts)-1, i+1)]
        d = hypot(b[1]-a[1], b[2]-a[2]) or 1
        ty, tz = (b[1]-a[1])/d, (b[2]-a[2])/d
        rings.append([(p[0]+rx*cos(t), p[1]+tz*ry*sin(t), p[2]-ty*ry*sin(t)) for t in (tau*j/seg for j in range(seg))])
    loft(r, name, rings, mat)


# ───────────── karuzela ─────────────

@model(9000, (.6, .5, 1))
def run29_carousel_base(r):
    # Podest r = 5,7 m, y 0…0,5, i lustrzany słup środkowy do 4,7 m. Baldachim i konie obracają się osobno.
    form(r, "podest", 0, 0, [(0, 5.7, 5.7, 0), (.42, 5.7, 5.7, 0), (.5, 5.62, 5.62, 0), (.5, 1.4, 1.4, 0)], WALNUT, 40)
    wire(r, ringpts(0, .46, 0, 5.7, n=48), .045, GOLD, 6)
    wire(r, ringpts(0, .05, 0, 5.76, n=48), .035, VIOLET, 4)
    for i in range(40):
        a = tau*i/40
        c, s = cos(a), sin(a)
        beam(r, "deska", (5.71*c, .22, 5.71*s), (5.73*c, .22, 5.73*s), .62, .3, (VELVET, CREAM)[i % 2], up=(0, 1, 0))
        if i % 2 == 0:
            bulb(r, 5.76*c, .22, 5.76*s, AMBER, .06)
    n = 10
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        q = 1.4
        ring = [(q*cos(a0), q*sin(a0)), (q*cos(a1), q*sin(a1))]
        for y0, y1, mat, off in ((.5, 1.05, ROUND, 0), (1.05, 3.6, MIRROR, -.03), (3.6, 4.7, ROUND, 0)):
            k = 1+off
            loft(r, "slup", [[(x*k, y, z*k) for x, z in ring]+[(0, y, 0)] for y in (y0, y1)], mat)
        rod(r, "listwa", (q*cos(a0), .5, q*sin(a0)), (q*cos(a0), 4.7, q*sin(a0)), .055, GOLD, 6)
        for y in (1.05, 3.6):
            rod(r, "gzyms", (q*cos(a0), y, q*sin(a0)), (q*cos(a1), y, q*sin(a1)), .05, GOLD, 6)
        bulb(r, 1.5*cos(a0), 3.6, 1.5*sin(a0))
        for y in (1.2, 3.45):
            rod(r, "listwa_led", (q*cos(a0)*.99, y, q*sin(a0)*.99), (q*cos(a1)*.99, y, q*sin(a1)*.99), .022, VIOLET, 4)


@model(15000, (.7, -.15, 1))
def run29_carousel_top(r):
    # Baldachim: y 4,2…7,4, r = 6,1 m; pasy płótna, na przemian tablice z lustrami i ekrany LED, nad szczytem
    # hologram komety, która okrąża zwornik razem z końmi.
    n = 20
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        m = (VELVET, CREAM)[i % 2]
        for (q0, y0), (q1, y1) in zip([(6.1, 5.2), (4.2, 5.75), (2.1, 6.5)], [(4.2, 5.75), (2.1, 6.5), (.25, 7.1)]):
            quad = [(q0*cos(a0), y0, q0*sin(a0)), (q0*cos(a1), y0, q0*sin(a1)), (q1*cos(a1), y1, q1*sin(a1)), (q1*cos(a0), y1, q1*sin(a0))]
            loft(r, "plotno", [[(x, y-.05, z) for x, y, z in quad], quad], m)
        if i % 2 == 0:
            b = a0+tau/n
            c, s = cos(b), sin(b)
            # Tablica obwodowa z łukowatym dołem.
            w = 6.1*sin(tau/n)
            pts = [(-w, 5.45), (w, 5.45), (w, 4.55), (w*.6, 4.3), (0, 4.5), (-w*.6, 4.3), (-w, 4.55)]
            led = i % 4 == 0
            loft(r, "tablica", [[(q*c-u*s, y, q*s+u*c) for u, y in pts] for q in (5.98, 6.1)], INK if led else ROUND)
            if led:
                display(r, RIM, [(6.112*c-u*s, y, 6.112*s+u*c) for u, y in ((1.66, 4.58), (-1.66, 4.58), (-1.66, 5.37), (1.66, 5.37))])
            wire(r, [(6.14*c-u*s, y-.07, 6.14*s+u*c) for u, y in ((-w, 4.55), (-w*.6, 4.3), (0, 4.5), (w*.6, 4.3), (w, 4.55))], .024, VIOLET, 4)
            for u, y in ((-w, 5.45), (0, 5.62), (w*.5, 5.5), (-w*.5, 5.5)):
                bulb(r, 6.12*c-u*s, y, 6.12*s+u*c, AMBER, .075)
            wire(r, [(6.13*c-u*s, y, 6.13*s+u*c) for u, y in pts+pts[:1]], .035, GOLD, 5)
            beam(r, "krokiew", (1.4*c, 4.6, 1.4*s), (6*c, 4.9, 6*s), .1, .16, GOLD)
    for q, y in ((5.9, 4.95), (3.3, 4.75), (4.6, 4.82)):
        wire(r, ringpts(0, y, 0, q, n=40), .04, CREAM, 6)
    form(r, "zwornik", 0, 0, [(6.95, .34, .34, 0), (7.12, .42, .42, 0), (7.2, .3, .3, 0), (7.36, .36, .36, 0), (7.4, .1, .1, 0)], GOLD, 14)
    form(r, "soczewka", 0, 0, [(7.38, .24, .24, 0), (7.46, .16, .16, 0), (7.49, .02, .02, 0)], VIOLET, 12)
    # Hologram: głowa komety i osiem smug na łuku wokół osi, każda cieńsza ku końcowi.
    q0, y0 = 1.75, 8.35
    star(r, q0, y0, -.02, .02, .42, AMBER, n=6, inner=.45)
    ball(r, "jadro", q0, y0, 0, .15, AMBER, 8, rows=5)
    for tilt in (.35, -.5):
        wire(r, [(q0+.56*cos(t), y0+.56*sin(t)*sin(tilt), .56*sin(t)*cos(tilt)) for t in (tau*i/20 for i in range(21))], .014, VIOLET, 4)
    for k in range(8):
        off, m = (k-3.5)/3.5, (VIOLET, AMBER, BLUE, VIOLET)[k % 4]
        for a, b, w in ((.22, 1.25, .02), (1.33, 2.3, .013), (2.4, 3.1+.4*sin(k*2.3), .008)):
            wire(r, [((q0+off*(.1+.16*t))*cos(-t), y0+.1*off*sin(k*1.7)+.16*sin(k*2.4)*t*.5-.07*t*t, (q0+off*(.1+.16*t))*sin(-t)) for t in (a+(b-a)*j/5 for j in range(6))], w, m, 4)
    for t in (0, -1.4, -2.7):
        rod(r, "promien", (0, 7.48, 0), (q0*.86*cos(t), y0-.22, q0*.86*sin(t)), .006, VIOLET, 3)


def horse(coat, mane, cloth, lift):
    def build(r):
        # Koń karuzelowy 1,75 m, przód +Z, pion wzdłuż Y; y = 0 to podłoga podestu.
        y0 = 1.05+lift
        oval(r, "tulow", [(0, y0+.02, -.62), (0, y0+.05, -.5), (0, y0+.03, -.2), (0, y0, .12), (0, y0+.06, .42), (0, y0+.14, .58)],
             [(.1, .12), (.22, .25), (.23, .25), (.22, .24), (.2, .25), (.1, .15)], coat, 14)
        oval(r, "szyja", [(0, y0+.02, .4), (0, y0+.28, .6), (0, y0+.52, .72), (0, y0+.68, .76)], [(.17, .23), (.13, .19), (.1, .15), (.09, .12)], coat, 12)
        oval(r, "glowa", [(0, y0+.74, .68), (0, y0+.72, .8), (0, y0+.62, .98), (0, y0+.5, 1.14), (0, y0+.47, 1.19)], [(.06, .08), (.1, .13), (.08, .11), (.062, .075), (.04, .05)], coat, 12)
        for k in SIDES:
            loft(r, "ucho", [[(k*.05+dx, y0+.82, .72+dz) for dx, dz in ((-.03, -.03), (.03, -.03), (.02, .03), (-.02, .03))], [(k*.07+dx, y0+.98, .74+dz) for dx, dz in ((-.006, -.006), (.006, -.006), (.006, .006), (-.006, .006))]], coat)
            rod(r, "oko", (k*.08, y0+.7, .87), (k*.1, y0+.7, .88), .024, INK, 8)
            # Nogi w skoku: przednie podwinięte, tylne wyciągnięte.
            for pts in ([(k*.13, y0-.1, .45), (k*.14, y0-.3, .72), (k*.14, y0-.55, .6), (k*.14, y0-.6, .52)],
                        [(k*.13, y0-.05, -.5), (k*.14, y0-.36, -.62), (k*.14, y0-.55, -.86), (k*.14, y0-.72, -.94)]):
                oval(r, "noga", pts, [(.075, .11), (.055, .065), (.036, .042), (.04, .045)], coat, 8)
                e, f = pts[-1], pts[-2]
                d = hypot(e[1]-f[1], e[2]-f[2]) or 1
                p = (e[0], e[1]+(e[1]-f[1])/d*.1, e[2]+(e[2]-f[2])/d*.1)
                rod(r, "kopyto", e, p, .052, GOLD, 8)
            blanket(r, "czaprak", [[(k*(.05+.19*sin(min(1.35, t*.42))+.012), y0+.27-.075*t-.01*t*t*.5, -.28+.09*j) for j in range(7)] for t in range(5)], cloth, .014)
            wire(r, [(k*.245, y0-.03, -.28+.09*j) for j in range(7)], .014, GOLD, 5)
            wire(r, [(k*.1, y0+.6, 1.0), (k*.13, y0+.45, .75), (k*.1, y0+.36, .2)], .012, GOLD, 5)
            rod(r, "strzemie", (k*.25, y0+.05, .05), (k*.27, y0-.2, .05), .012, GOLD, 5)
        for i in range(8):
            t = i/7
            y, z = y0+.84-.62*t, .7-.42*t
            chunk(r, "grzywa", (.05*(1 if i % 2 else -1), y, z-.02), (.09, .16, .13), (-35+20*sin(i*2.1), 0, 14*(1 if i % 2 else -1)), mane)
        wire(r, [(0, y0+.12, -.62), (0, y0+.2, -.8), (0, y0+.02, -.96), (0, y0-.25, -.98), (.02, y0-.42, -.9)], .075, mane, 7)
        oval(r, "siodlo", [(0, y0+.3, -.26), (0, y0+.27, -.1), (0, y0+.27, .08), (0, y0+.33, .2)], [(.13, .08), (.15, .05), (.13, .05), (.08, .08)], WALNUT, 10)
        wire(r, ringpts(0, y0+.62, 1.02, .1, "z", 12), .014, GOLD, 5)
        rod(r, "drazek", (0, -.25, -.02), (0, 4.6, -.02), .036, GOLD, 10)
        for i in range(26):
            y = .2+i*.16
            a = i*.9
            chunk(r, "skret", (.036*cos(a), y, -.02+.036*sin(a)), (.022, .1, .022), (0, 0, 0), CREAM)
    return build


def steed(r, y0, z0, z1):
    """Odsłonięty środek konia od z0 do z1: kręgosłup, żebra i świecący akumulator."""
    n = max(3, int((z1-z0)/.11))
    for i in range(n+1):
        z = z0+(z1-z0)*i/n
        chunk(r, "krag", (0, y0+.2+.03*sin(i*.9), z), (.085, .07, .07), (0, 0, 0), CREAM if i % 2 else INK)
        if i < n:
            q = z+.05
            for k in SIDES:
                wire(r, [(k*.03, y0+.19, q), (k*.17, y0+.13, q), (k*.215, y0-.02, q), (k*.15, y0-.17, q), (k*.03, y0-.22, q)], .017, (CREAM, GOLD)[i % 2], 5)
    rod(r, "mostek", (0, y0-.225, z0+.05), (0, y0-.225, z1-.03), .024, INK, 6)
    rod(r, "akumulator", (0, y0-.02, z0+.06), (0, y0-.02, z1-.05), .1, VIOLET, 10)
    for z in (z0+.05, (z0+z1)/2, z1-.05):
        rod(r, "obejma", (0, y0-.02, z-.02), (0, y0-.02, z+.02), .118, INK, 10)


def steel_leg(r, k, pts, light):
    """Noga: udo na dwóch siłownikach, świecące kolano, osłona goleni, kopyto."""
    a, b, c, e = [(k*x, y, z) for x, y, z in pts]
    beam(r, "udo", a, b, .05, .085, INK)
    rod(r, "silownik", (a[0]+k*.045, a[1]-.02, a[2]-.05), (b[0]+k*.04, b[1], b[2]-.03), .016, GOLD, 6)
    rod(r, "silownik", (a[0]+k*.045, a[1]-.02, a[2]+.05), (b[0]+k*.04, b[1], b[2]+.03), .016, CREAM, 6)
    joint(r, (b[0]-.05, b[1], b[2]), (b[0]+.05, b[1], b[2]), .058, light)
    oval(r, "golen", [b, tuple((u+v)/2 for u, v in zip(b, c)), c], [(.03, .035), (.046, .055), (.026, .03)], CREAM, 8)
    joint(r, (c[0]-.036, c[1], c[2]), (c[0]+.036, c[1], c[2]), .038, light)
    beam(r, "peciny", c, e, .035, .045, INK)
    d = hypot(e[1]-c[1], e[2]-c[2]) or 1
    rod(r, "kopyto", e, (e[0], e[1]+(e[1]-c[1])/d*.1, e[2]+(e[2]-c[2])/d*.1), .052, GOLD, 8)


FORELEG = ((.13, -.08, .45), (.14, -.3, .72), (.14, -.55, .6), (.14, -.6, .52))
HINDLEG = ((.13, -.05, -.5), (.14, -.36, -.62), (.14, -.55, -.86), (.14, -.72, -.94))


def steel_rear(r, y0, light):
    for k in SIDES:
        joint(r, (k*.1, y0-.03, -.5), (k*.2, y0-.03, -.5), .135, light, CREAM)
        steel_leg(r, k, [(x, y0+y, z) for x, y, z in HINDLEG], light)
    oval(r, "zad", [(0, y0+.17, -.36), (0, y0+.15, -.52), (0, y0+.06, -.64)], [(.1, .06), (.13, .08), (.05, .05)], CREAM, 10)
    for i in range(5):
        u = (i-2)*.035
        wire(r, [(u*.4, y0+.12, -.62), (u, y0+.2, -.8), (u*1.7, y0+.02, -.97), (u*2, y0-.25, -1.0), (u*1.4, y0-.45+.03*(i % 2), -.9)], .014, light, 4)


def tack(r, y0):
    """Siodło, wodze i skręcany drążek wspólne dla wszystkich koni."""
    oval(r, "siodlo", [(0, y0+.3, -.26), (0, y0+.27, -.1), (0, y0+.27, .08), (0, y0+.33, .2)], [(.13, .08), (.15, .05), (.13, .05), (.08, .08)], WALNUT, 10)
    rod(r, "drazek", (0, -.25, -.02), (0, 4.6, -.02), .036, GOLD, 10)
    for i in range(26):
        chunk(r, "skret", (.036*cos(i*.9), .2+i*.16, -.02+.036*sin(i*.9)), (.022, .1, .022), (0, 0, 0), CREAM)


@model(6500, (1, .25, .5))
def run29_horse_mech(r):
    # Mechaniczny rumak w pozie konia z karuzeli: ażurowy tułów, maska z laki, grzywa i ogon ze światłowodów.
    y0 = 1.12
    steed(r, y0, -.42, .36)
    steel_rear(r, y0, AMBER)
    for k in SIDES:
        joint(r, (k*.1, y0-.02, .44), (k*.19, y0-.02, .44), .12, AMBER, CREAM)
        steel_leg(r, k, [(x, y0+y, z) for x, y, z in FORELEG], AMBER)
        rod(r, "silownik_szyi", (k*.08, y0+.06, .56), (k*.05, y0+.56, .84), .018, GOLD, 6)
    neck = [(y0+.08, .42), (y0+.3, .6), (y0+.52, .71), (y0+.7, .76)]
    wire(r, [(0, y, z) for y, z in neck], .05, INK, 7)
    for i, (w, h) in enumerate(((.13, .15), (.11, .13), (.09, .11))):
        (ya, za), (yb, zb) = neck[i], neck[i+1]
        oval(r, "luska", [(0, ya+(yb-ya)*t, za+(zb-za)*t) for t in (.12, .5, .82)], [(w*.85, h*.85), (w, h), (w*.8, h*.8)], CREAM, 10)
    oval(r, "maska", [(0, y0+.79, .7), (0, y0+.76, .82), (0, y0+.66, 1.0), (0, y0+.55, 1.17)], [(.05, .05), (.098, .1), (.075, .075), (.05, .045)], CREAM, 12)
    beam(r, "zuchwa", (0, y0+.6, .8), (0, y0+.44, 1.1), .075, .045, INK)
    for k in SIDES:
        joint(r, (k*.04, y0+.66, .8), (k*.09, y0+.66, .8), .05, AMBER)
        rod(r, "oko", (k*.085, y0+.74, .9), (k*.098, y0+.74, .905), .03, AMBER, 10)
        loft(r, "ucho", [[(k*.05+dx, y0+.84, .74+dz) for dx, dz in ((-.025, -.02), (.025, -.02), (.018, .02), (-.018, .02))], [(k*.075+dx, y0+1.0, .73+dz) for dx, dz in ((-.005, -.005), (.005, -.005), (.005, .005), (-.005, .005))]], GOLD)
        wire(r, [(k*.09, y0+.6, 1.02), (k*.14, y0+.44, .76), (k*.1, y0+.36, .2)], .012, GOLD, 5)
    for i in range(9):
        t = i/8
        y, z = y0+.86-.62*t, .7-.36*t
        u = .035*(1 if i % 2 else -1)
        wire(r, [(u*.3, y, z), (u, y+.03, z-.1), (u*2, y-.1, z-.2), (u*2.4, y-.22, z-.19)], .013, AMBER, 4)
    tack(r, y0)


@model(7000, (1, .25, .5))
def run29_horse_half(r):
    # Koń w trakcie wymiany: malowane drewno do połowy tułowia, dalej mechanika. Złota obręcz trzyma krawędź.
    y0 = 1.0
    oval(r, "tulow", [(0, y0+.03, .0), (0, y0, .14), (0, y0+.06, .42), (0, y0+.14, .58)], [(.23, .25), (.22, .24), (.2, .25), (.1, .15)], NAVY, 14)
    ring(r, 0, y0+.03, -.01, .238, "z", .022, GOLD, 16, 5)
    oval(r, "szyja", [(0, y0+.02, .4), (0, y0+.28, .6), (0, y0+.52, .72), (0, y0+.68, .76)], [(.17, .23), (.13, .19), (.1, .15), (.09, .12)], NAVY, 12)
    oval(r, "glowa", [(0, y0+.74, .68), (0, y0+.72, .8), (0, y0+.62, .98), (0, y0+.5, 1.14), (0, y0+.47, 1.19)], [(.06, .08), (.1, .13), (.08, .11), (.062, .075), (.04, .05)], NAVY, 12)
    for k in SIDES:
        loft(r, "ucho", [[(k*.05+dx, y0+.82, .72+dz) for dx, dz in ((-.03, -.03), (.03, -.03), (.02, .03), (-.02, .03))], [(k*.07+dx, y0+.98, .74+dz) for dx, dz in ((-.006, -.006), (.006, -.006), (.006, .006), (-.006, .006))]], NAVY)
        rod(r, "oko", (k*.08, y0+.7, .87), (k*.1, y0+.7, .88), .026, VIOLET, 8)
        pts = [(k*x, y0+y, z) for x, y, z in FORELEG]
        oval(r, "noga", pts, [(.075, .11), (.055, .065), (.036, .042), (.04, .045)], NAVY, 8)
        rod(r, "kopyto", pts[-1], (pts[-1][0], pts[-1][1]-.05, pts[-1][2]-.085), .052, GOLD, 8)
        wire(r, [(k*.1, y0+.6, 1.0), (k*.13, y0+.45, .75), (k*.1, y0+.36, .2)], .012, GOLD, 5)
    for i in range(8):
        t = i/7
        chunk(r, "grzywa", (.05*(1 if i % 2 else -1), y0+.84-.62*t, .68-.42*t), (.09, .16, .13), (-35+20*sin(i*2.1), 0, 14*(1 if i % 2 else -1)), CREAM)
    steed(r, y0, -.42, -.02)
    steel_rear(r, y0, VIOLET)
    tack(r, y0)


for _n, _a in (("run29_horse_a", (CREAM, OCHRE, VELVET, .12)), ("run29_horse_b", (NAVY, CREAM, OCHRE, -.05)), ("run29_horse_c", (OCHRE, INK, EMER, .05))):
    _b = horse(*_a)
    _b.__name__ = _n
    model(6000, (1, .25, .5))(_b)


# ───────────── diabelski młyn ─────────────
WR, GN = 9, 16


@model(16000, (.35, .2, 1))
def run29_wheel(r):
    # Koło obrotowe: oś Z w początku układu, r = 9 m; gondole (16) dokłada element spinner.
    rod(r, "piasta", (0, 0, -1.5), (0, 0, 1.5), .5, GOLD, 16)
    for z in (-1.15, 1.15):
        for q, w, m in ((WR, .11, VELVET), (WR-.75, .06, CREAM), (4.6, .06, CREAM)):
            wire(r, ringpts(0, 0, z, q, "z", 48), w, m, 6)
        rod(r, "tarcza", (0, 0, z-.06), (0, 0, z+.06), 1.25, ROUND, 24)
        star(r, 0, 0, z+(.07 if z > 0 else -.13), z+(.13 if z > 0 else -.07), 1.0, AMBER)
        for i in range(GN):
            a = tau*i/GN
            c, s = cos(a), sin(a)
            beam(r, "szprycha", (.9*c, .9*s, z), (WR*c, WR*s, z), .09, .13, CREAM, up=(0, 0, 1))
            b = a+tau/GN
            beam(r, "krzyz", ((WR-.75)*c, (WR-.75)*s, z), (WR*cos(b), WR*sin(b), z), .045, .05, GOLD, up=(0, 0, 1))
            # Listwa LED na szprysze: trzy odcinki rosnące ku obręczy jak warkocz komety.
            zl = z+(.09 if z > 0 else -.09)
            for t0, t1 in ((1.5, 2.6), (3.0, 4.4), (4.85, 8.05)):
                beam(r, "listwa_led", (t0*c, t0*s, zl), (t1*c, t1*s, zl), .055, .05, (AMBER, VIOLET)[i % 2], up=(0, 0, 1))
        for q, w, m in ((WR+.14, .035, VIOLET), (4.6, .045, BLUE), (1.3, .05, AMBER)):
            wire(r, ringpts(0, 0, z+(.09 if z > 0 else -.09), q, "z", 48), w, m, 4)
        for i in range(24):
            a = tau*i/24
            rod(r, "zarowka", ((WR+.12)*cos(a), (WR+.12)*sin(a), z), ((WR+.29)*cos(a), (WR+.29)*sin(a), z), .08, (AMBER, WHITE)[i % 2], 6)
    for i in range(GN):
        a = tau*i/GN
        rod(r, "os_gondoli", (WR*cos(a), WR*sin(a), -1.2), (WR*cos(a), WR*sin(a), 1.2), .06, GOLD, 8)


def gondola(paint, roof, light):
    def build(r):
        # Kapsuła z modernizacji: zawieszenie w (0, 0, 0), dno w y −2,15; obły kosz, żebra panoramiczne, pierścień LED.
        prof = [(-2.15, .3, .27), (-2.04, .62, .55), (-1.78, .86, .77), (-1.45, .93, .83)]
        form(r, "kosz", 0, 0, [(y, a, b, 0) for y, a, b in prof], paint, 16)
        form(r, "wnetrze", 0, 0, [(-1.46, .8, .7, 0), (-1.44, .8, .7, 0)], INK, 14)
        form(r, "kopula", 0, 0, [(-.68, .9, .8, 0), (-.62, .9, .8, 0), (-.4, .72, .64, 0), (-.2, .4, .36, 0), (-.06, .13, .13, 0)], roof, 16)
        for y, w, m in ((-1.42, .035, GOLD), (-.65, .03, GOLD), (-1.56, .022, light)):
            k = .95 if y > -1.5 else .915
            wire(r, [(k*cos(t), y, k*.89*sin(t)) for t in (tau*i/20 for i in range(21))], w, m, 5)
        for i in range(8):
            t = tau*(i+.5)/8
            wire(r, [(q*cos(t), y, q*.89*sin(t)) for y, q in ((-1.42, .94), (-1.05, 1.0), (-.68, .9))], .024, INK if i % 2 else GOLD, 5)
        rod(r, "plafon", (0, -.66, 0), (0, -.72, 0), .34, light, 12)
        for k in SIDES:
            box(r, "lawka", k*.5, -1.28, 0, .3, .07, .8, INK, .02)
            star(r, 0, -1.8, *sorted((k*.74, k*.82)), .17, CREAM)
    return build


for _n, _a in (("run29_gondola_a", (VELVET, CREAM, VIOLET)), ("run29_gondola_b", (OCHRE, VELVET, AMBER)), ("run29_gondola_c", (NAVY, OCHRE, WHITE))):
    _b = gondola(*_a)
    _b.__name__ = _n
    model(2600, (.7, .3, 1))(_b)


@model(4000, (.6, .3, 1))
def run29_gondola_13(r):
    # Gondola nr 13, jedyna ze starego typu: zdjęta z koła, przechylona na bok, dno na ziemi; numer z listew.
    g = 12
    c, s = cos(radians(g)), sin(radians(g))

    def tip(x, y, z):
        return (x*c-(y+2.15)*s, x*s+(y+2.15)*c+.1, z)
    for ring0, mat in ((((-2.15, .5, .45), (-2.0, .7, .6), (-1.45, .78, .68)), INK),):
        loft(r, "wanna", [[tip(sx*w, y, sz*d) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, d in ring0], mat)
    loft(r, "daszek", [[tip(q*cos(a), y, q*.9*sin(a)) for a in (tau*i/14 for i in range(14))] for y, q in ((-.55, .92), (-.5, .92), (-.2, .4), (-.06, .12))], VELVET)
    for x in (-.68, .68):
        for z in (-.58, .58):
            rod(r, "slupek", tip(x, -1.5, z), tip(x, -.5, z), .028, GOLD, 6)
    for z in (-.7, .7):
        for a, b in (((-.35, -1.55), (-.35, -1.98)), ((0, -1.55), (.3, -1.55)), ((.05, -1.76), (.3, -1.76)), ((0, -1.98), (.3, -1.98)), ((.3, -1.55), (.3, -1.98))):
            beam(r, "cyfra", tip(a[0], a[1], z), tip(b[0], b[1], z), .06, .04, AMBER, up=(0, 0, 1))
    for i in range(5):
        chunk(r, "klin", (-.55+.28*i, .05, .5*(-1)**i), (.34, .1, .2), (0, 30*i, 8), WALNUT)


@model(7000, (.6, .1, 1))
def run29_wheel_frame(r):
    # Podpory młyna: oś w (0, 0, 0), stopy w y −11,6; po dwie nogi z każdej strony, stężenia, silnik.
    for z in (-1.9, 1.9):
        k = 1 if z > 0 else -1
        rod(r, "lozysko", (0, 0, z-.25), (0, 0, z+.25), .62, GOLD, 18)
        for sx in SIDES:
            beam(r, "noga", (sx*.25, -.2, z), (sx*5.2, -11.5, z+k*.75), .42, .42, VELVET, up=(0, 0, 1))
            beam(r, "pas", (sx*.3, -.4, z+k*.24), (sx*5.15, -11.3, z+k*.98), .1, .04, CREAM, up=(0, 0, 1))
            form(r, "stopa", sx*5.25, z+k*.76, [(-11.6, .62, .55, 0), (-11.25, .62, .55, 0), (-11.1, .4, .36, 0)], CONCRETE, 4)
        for t in (.36, .68):
            y = -.2-11.3*t
            beam(r, "stezenie", (-(.25+4.95*t), y, z+k*.75*t), (.25+4.95*t, y, z+k*.75*t), .18, .22, CREAM, up=(0, 0, 1))
        for i in range(6):
            for sx in SIDES:
                t0, t1 = .06+i*.15, .06+i*.15+.1
                beam(r, "listwa_led", *((sx*(.25+4.95*t), -.2-11.3*t, z+k*(.75*t+.27)) for t in (t0, t1)), .07, .05, (AMBER, VIOLET)[i % 2], up=(0, 0, 1))
    # Napęd po wymianie: obudowa z żebrami chłodzenia, pierścień silnika i pasek stanu.
    box(r, "silnik", 0, -11.0, 2.9, 1.8, 1.1, .9, INK, .06)
    for i in range(7):
        box(r, "zebro", -.72+i*.24, -10.42, 2.9, .05, .1, .8, METAL)
    for z in (2.43, 3.36):
        box(r, "stan", 0, -10.72, z, 1.3, .06, .02, BLUE)
        for x in (-.6, .6):
            box(r, "kratka", x, -11.1, z, .4, .42, .02, METAL)
    rod(r, "kolo", (0, -10.6, 2.2), (0, -10.6, 2.44), .55, GOLD, 18)
    ring(r, 0, -10.6, 2.19, .42, "z", .03, BLUE, 18)
    beam(r, "kanal", (.9, -11.3, 2.9), (4.4, -11.4, 2.75), .2, .16, METAL)


# ───────────── statek-wahadło ─────────────

@model(9000, (.4, .25, 1))
def run29_ship(r):
    # Statek na ramionach: oś Z w (0, 0, 0), kadłub 8,6 m w y ok. −6; buja się przez spinner.swingRad.
    rod(r, "wal", (0, 0, -1.5), (0, 0, 1.5), .26, GOLD, 14)
    xs = [-4.4, -3.9, -3, -1.8, -.6, .6, 1.8, 3, 3.9, 4.4]

    def keel(x):
        return -6.9+1.55*(abs(x)/4.4)**2.6
    rings = []
    for x in xs:
        w = 1.15*(1-(abs(x)/4.55)**4)
        y, top = keel(x), -5.45+1.45*(abs(x)/4.4)**2.2
        rings.append([(x, top, -w-.05), (x, (y+top)/2, -w*.95), (x, y, -w*.4), (x, y, w*.4), (x, (y+top)/2, w*.95), (x, top, w+.05)])
    loft(r, "kadlub", rings, BOARDS)
    for k in (0, 5):
        wire(r, [ring[k] for ring in rings], .08, GOLD, 6)
    for k in (1, 4):
        wire(r, [(x, y, z*1.03) for x, y, z in (ring[k] for ring in rings)], .05, OCHRE, 6)
        for ring in rings[1:-1]:
            x, y, z = ring[k]
            rod(r, "bulaj", (x, y+.28, z*1.02), (x, y+.28, z*1.09), .2, GOLD, 10)
            rod(r, "szklo", (x, y+.28, z*1.09), (x, y+.28, z*1.1), .14, (VIOLET, AMBER)[int(abs(x)*2) % 2], 10)
    for k, m in ((0, VIOLET), (5, VIOLET), (2, BLUE), (3, BLUE)):
        wire(r, [(x, y+(.1 if k in (0, 5) else .02), z*1.08) for x, y, z in (ring_[k] for ring_ in rings)], .026, m, 4)
    for i, x in enumerate((-2.9, -1.9, -.95, .95, 1.9, 2.9)):
        y = keel(x)+.95
        box(r, "lawka", x, y, 0, .5, .12, 1.9, WALNUT, .02)
        box(r, "oparcie", x+(.24 if x > 0 else -.24), y+.35, 0, .08, .6, 1.9, VELVET, .02)
        rod(r, "porecz", (x-(.32 if x > 0 else -.32), y+.5, -.95), (x-(.32 if x > 0 else -.32), y+.5, .95), .03, GOLD, 6)
    for k in SIDES:
        # Dziób i rufa: ślimacznice z kometą.
        pts = [(k*(4.35+.55*sin(t*.5)), -4.0+1.25*sin(t*.38)+.12*t, 0) for t in range(5)]
        wire(r, pts, .17, GOLD, 8)
        star(r, k*5.0, -2.55, -.07, .07, .42, AMBER)
        for z in (-1.0, 1.0):
            beam(r, "ramie", (0, 0, z*1.2), (k*2.7, -5.35, z*1.06), .14, .18, CREAM, up=(0, 0, 1))
        beam(r, "rozporka", (k*1.35, -2.7, -1.15), (k*1.35, -2.7, 1.15), .1, .1, CREAM)
    for z in (-1.2, 1.2):
        beam(r, "ramie", (0, 0, z), (0, -5.5, z*.95), .12, .16, CREAM, up=(0, 0, 1))
        for i in range(7):
            rod(r, "zarowka", (0, -.7-i*.7, z), (0, -.7-i*.7, z*1.12), .08, (AMBER, VIOLET)[i % 2], 6)


@model(4000, (.5, .15, 1))
def run29_ship_frame(r):
    # Kozły statku: oś w (0, 0, 0), stopy w y −7,9; podest napędu pod kadłubem.
    for z in (-2.0, 2.0):
        k = 1 if z > 0 else -1
        rod(r, "lozysko", (0, 0, z-.3), (0, 0, z+.2), .42, GOLD, 16)
        for sx in SIDES:
            beam(r, "noga", (sx*.2, -.1, z), (sx*3.4, -7.8, z+k*.35), .34, .34, NAVY, up=(0, 0, 1))
            box(r, "stopa", sx*3.42, -7.8, z+k*.35, .9, .2, .8, CONCRETE, .02)
            for i in range(5):
                t0, t1 = .08+i*.18, .08+i*.18+.12
                beam(r, "listwa_led", *((sx*(.2+3.2*t), -.1-7.7*t, z+k*(.35*t+.19)) for t in (t0, t1)), .06, .04, (AMBER, VIOLET)[i % 2], up=(0, 0, 1))
        beam(r, "stezenie", (-1.95, -4.4, z+k*.2), (1.95, -4.4, z+k*.2), .16, .2, CREAM, up=(0, 0, 1))
        star(r, 0, .75, z-.05, z+.05, .5, AMBER)
    box(r, "naped", 0, -7.62, 0, 2.4, .5, 1.4, INK, .05)
    for z in (-.71, .71):
        box(r, "stan", 0, -7.55, z, 1.9, .06, .02, BLUE)
    rod(r, "opona", (0, -7.35, -.3), (0, -7.35, .3), .3, RUBBER, 16)


# ───────────── autodrom ─────────────

def bumper(paint, trim, lamp, mast):
    def build(r):
        # Samochodzik poduszkowy 1,75 × 1,15 m, przód +Z: gumowy fartuch, świecący spód, dwa wentylatory z tyłu.
        # Wersja z masztem nadal ma pantograf do 3,2 m, reszta bierze prąd z płyty.
        pts = [(.57*cos(a)*(1-.12*max(0, sin(a))), .88*sin(a)) for a in (tau*i/20 for i in range(20))]
        loft(r, "fartuch", [[(x*q, y, z*q) for x, z in pts] for y, q in ((.09, .9), (.16, 1.0), (.26, 1.02), (.36, .93))], RUBBER)
        prism(r, "poduszka", [(x*.86, z*.86) for x, z in pts], "y", 0, .1, lamp)
        wire(r, [(x*1.03, .27, z*1.03) for x, z in pts+pts[:1]], .014, GOLD, 4)
        rings = []
        for z, w, y in ((-.72, .34, .52), (-.6, .45, .62), (-.45, .47, .6), (.05, .47, .55), (.3, .45, .66), (.55, .36, .6), (.74, .2, .46)):
            rings.append([(-w, .34, z), (-w*.96, y-.06, z), (-w*.6, y, z), (w*.6, y, z), (w*.96, y-.06, z), (w, .34, z)])
        loft(r, "nadwozie", rings, paint)
        box(r, "wneka", 0, .575, -.18, .66, .1, .5, INK, .02)
        box(r, "siedzisko", 0, .56, -.28, .62, .12, .34, trim, .04)
        chunk(r, "oparcie", (0, .82, -.5), (.64, .5, .1), (-12, 0, 0), trim)
        beam(r, "kolumna", (0, .6, .28), (0, .84, .12), .04, .04, GOLD)
        chunk(r, "wolant", (0, .87, .1), (.32, .05, .06), (30, 0, 0), INK)
        chunk(r, "zegar", (0, .72, .27), (.3, .1, .02), (-40, 0, 0), lamp)
        # Reflektor: jedna listwa przez cały nos.
        wire(r, [(x, .5, z) for x, z in ((-.4, .5), (-.3, .67), (-.14, .755), (.14, .755), (.3, .67), (.4, .5))], .03, lamp, 5)
        for k in SIDES:
            beam(r, "pas", (k*.47, .5, -.5), (k*.45, .52, .3), .02, .08, GOLD)
            rod(r, "tunel", (k*.22, .5, -.68), (k*.22, .5, -.88), .16, INK, 14)
            ring(r, k*.22, .5, -.885, .13, "z", .018, lamp, 14)
            for i in range(4):
                a = tau*i/4+k*.4
                beam(r, "lopata", (k*.22, .5, -.885), (k*.22+.11*cos(a), .5+.11*sin(a), -.885), .05, .012, GOLD, up=(0, 0, 1))
        prism(r, "strzala", star_pts(0, .42, .11), "z", .86, .875, CREAM)
        if mast:
            rod(r, "maszt", (0, .6, -.62), (0, 3.05, -.72), .022, METAL, 7)
            chunk(r, "slizg", (0, 3.1, -.74), (.3, .03, .12), (0, 0, 0), GOLD)
            blanket(r, "proporzec", [[(.0, 1.9, -.68), (.0, 1.62, -.68)], [(.02, 1.84, -.9), (.02, 1.68, -.9)], [(-.01, 1.76, -1.08), (-.01, 1.74, -1.08)]], trim, .012)
        else:
            for k in SIDES:
                wire(r, [(k*.3, .95, -.56), (k*.32, 1.12, -.66), (k*.2, 1.2, -.72)], .022, GOLD, 5)
            rod(r, "belka", (-.2, 1.2, -.72), (.2, 1.2, -.72), .024, lamp, 6)
    return build


for _n, _a in (("run29_bumper_a", (VELVET, OCHRE, VIOLET, False)), ("run29_bumper_b", (OCHRE, NAVY, AMBER, True)), ("run29_bumper_c", (NAVY, CREAM, BLUE, False))):
    _b = bumper(*_a)
    _b.__name__ = _n
    model(3000, (.7, .5, 1))(_b)


@model(3000, (.3, .1, 1))
def run29_scoreboard(r):
    # Tablica wyników autodromu 5,6 × 3,3 m, tył w z = 0: matryca LED w ramie z żarówek i kometą na szczycie.
    box(r, "tablica", 0, 1.5, .1, 5.5, 2.9, .2, INK, .04)
    for y in (.06, 2.94):
        box(r, "rama", 0, y, .12, 5.6, .12, .28, GOLD, .02)
    for k in SIDES:
        box(r, "rama", k*2.74, 1.5, .12, .12, 2.9, .28, GOLD, .02)
        beam(r, "listwa_led", (k*2.62, .2, .21), (k*2.62, 2.8, .21), .05, .03, VIOLET, up=(0, 0, 1))
        for i in range(3):
            box(r, "zaczep", k*1.8, .4+i*1.1, .01, .4, .16, .02, METAL)
        chunk(r, "glosnik", (k*2.35, 3.16, .16), (.55, .3, .26), (0, 0, 0), INK)
        ring(r, k*2.35, 3.16, .3, .1, "z", .02, AMBER, 12)
    flat(r, SCORES, 0, 1.5, .206, 5.1, 2.55)
    star(r, .55, 3.35, .08, .16, .36, AMBER, n=6, inner=.45)
    for i, m in enumerate((VIOLET, AMBER, BLUE)):
        wire(r, [(.3-.42*t, 3.3-.1*i+.05*t-.012*t*t, .12) for t in range(5)], .03, m, 5)


@model(3000, (.5, .15, 1))
def run29_column(r):
    # Słup autodromu 4,6 m: skręcone pasy i głowica z żarówkami.
    form(r, "baza", 0, 0, [(0, .3, .3, 0), (.3, .3, .3, 0), (.42, .17, .17, 0)], WALNUT, 8)
    form(r, "trzon", 0, 0, [(.4, .14, .14, 0), (4.1, .14, .14, 0)], CREAM, 12)
    pts = [(.145*cos(i*.55), .45+i*.12, .145*sin(i*.55)) for i in range(31)]
    wire(r, pts, .035, VELVET, 5)
    form(r, "glowica", 0, 0, [(4.05, .16, .16, 0), (4.3, .36, .36, 0), (4.45, .42, .42, 0), (4.6, .42, .42, 0)], GOLD, 12)
    for i in range(8):
        a = tau*i/8
        bulb(r, .43*cos(a), 4.38, .43*sin(a), AMBER, .06)


# ───────────── brama i budy ─────────────

@model(14000, (.25, .12, 1))
def run29_gate(r):
    # Brama wejściowa 15 × 9,6 m, prześwit 8,4 × 4,4 m, front +Z; neon KOMETA wisi osobno na łuku.
    for k in SIDES:
        x = k*5.6
        box(r, "wieza", x, 2.6, 0, 2.4, 5.2, 1.5, BOARDS, .03)
        for y, h, m in ((.25, .5, WALNUT), (2.7, .2, GOLD), (5.1, .3, GOLD)):
            box(r, "gzyms", x, y, 0, 2.6, h, 1.7, m, .03)
        for zz in (-.76, .76):
            z = zz
            prism(r, "wneka", [(x-.7, .8), (x+.7, .8), (x+.7, 1.9)]+[(x+.7*cos(a), 1.9+.6*sin(a)) for a in (pi*i/10 for i in range(1, 10))]+[(x-.7, 1.9)], "z", *sorted((z, z+(.05 if z > 0 else -.05))), ROUND)
            star(r, x, 3.85, *sorted((z, z+(.08 if z > 0 else -.08))), .62, AMBER)
            # Nisza jest pokazem świetlnym: łuki LED jeden w drugim i kreska komety.
            e = z+(.07 if z > 0 else -.07)
            for j, m in enumerate((VIOLET, VIOLET, AMBER)):
                q = .6-.17*j
                wire(r, [(x-q, .92, e), (x-q, 1.9, e)]+[(x-q*cos(a), 1.9+q*.86*sin(a), e) for a in (pi*i/8 for i in range(1, 8))]+[(x+q, 1.9, e), (x+q, .92, e)], .02, m, 4)
            star(r, x, 1.45, *sorted((z, e)), .16, WHITE)
            for sx in SIDES:
                beam(r, "listwa_led", (x+sx*1.19, .6, e*.99), (x+sx*1.19, 5.0, e*.99), .045, .045, VIOLET, up=(0, 0, 1))
                for i in range(12):
                    rod(r, "zarowka", (x+sx*1.05, .75+i*.36, z), (x+sx*1.05, .75+i*.36, z+(.1 if z > 0 else -.1)), .065, (AMBER, WHITE)[i % 2], 6)
        # Namiotowy hełm z proporcem.
        n = 12
        for i in range(n):
            a0, a1 = tau*i/n, tau*(i+1)/n
            for (q0, y0), (q1, y1) in zip([(1.5, 5.25), (.85, 6.2), (.35, 7.4)], [(.85, 6.2), (.35, 7.4), (.05, 8.6)]):
                loft(r, "helm", [[(x+q*cos(a), y, q*sin(a)) for q, y, a in ((q0, y0, a0), (q0, y0, a1), (q1, y1, a1), (q1, y1, a0))], [(x, y0+.1, 0)]*4], (VELVET, CREAM)[i % 2])
        ball(r, "kula", x, 8.7, 0, .16, GOLD, 10)
        rod(r, "drzewce", (x, 8.8, 0), (x, 9.6, 0), .025, GOLD, 6)
        blanket(r, "proporzec", [[(x+.03+.17*j, 9.55-.05*j-.02*sin(j*1.7), .05*sin(j*1.5)), (x+.03+.17*j, 9.2+.03*j-.02*sin(j*1.7), .05*sin(j*1.5))] for j in range(6)], OCHRE, .014)
    # Łuk: dwa pasy i pole pod neon.
    for zz in (-.4, .4):
        out = [(6.0*cos(a), 4.3+2.6*sin(a)) for a in (pi*(.12+.76*i/18) for i in range(19))]
        inn = [(4.6*cos(a), 4.2+1.0*sin(a)) for a in (pi*(.04+.92*i/18) for i in range(19))]
        prism(r, "luk", out+inn[::-1], "z", *sorted((zz, zz*.55)), NAVY)
        for line, w, m in ((out, .09, GOLD), (inn, .07, GOLD)):
            wire(r, [(x, y, zz) for x, y in line], w, m, 6)
        for i, (x, y) in enumerate(out[::1]):
            rod(r, "zarowka", (x, y+.12, zz), (x, y+.28, zz), .085, (AMBER, VIOLET)[i % 2], 6)
        for i, (x, y) in enumerate(inn[1:-1]):
            k = 1 if zz > 0 else -1
            rod(r, "zarowka", (x, y+.12, zz), (x, y+.12, zz+k*.1), .065, WHITE, 6)
    # Kometa nad łukiem jest hologramem (szyld `holo` w mapie): trzy projektory na wspornikach i belka czujników w prześwicie.
    for x in (-2.6, 0, 2.6):
        y = 6.9-.07*abs(x)
        beam(r, "wspornik", (x, 6.2, 0), (x, y, 0), .16, .16, TRIM)
        form(r, "projektor", x, 0, [(y-.02, .2, .2, 0), (y+.08, .36, .36, 0), (y+.2, .36, .36, 0), (y+.26, .27, .27, 0)], INK, 14)
        ring(r, x, y+.14, 0, .365, "y", .022, GOLD, 18)
        form(r, "soczewka", x, 0, [(y+.25, .22, .22, 0), (y+.32, .14, .14, 0), (y+.34, .02, .02, 0)], VIOLET, 12)
    wire(r, [(-2.6, 6.75, -.12), (-1.3, 6.62, -.16), (0, 6.82, -.12), (1.3, 6.62, -.16), (2.6, 6.75, -.12)], .03, INK, 5)
    for x in (-2.9, 0, 2.9):
        y = 4.2+sqrt(1-(x/4.6)**2)
        rod(r, "uchwyt", (x, y, 0), (x, y-.22, 0), .035, METAL, 6)
        ball(r, "czujnik", x, y-.3, 0, .13, INK, 12)
        ring(r, x, y-.3, 0, .132, "y", .016, BLUE, 14)


def android(r, x, y, z, s, coat, light, hands):
    """Popiersie automatu (y = podstawa popiersia, przód +Z): maska z laki, odsłonięta szyja, świecące oczy; `hands` punkty dłoni."""
    hy = y+.66*s
    ball(r, "czaszka", x, hy+.02*s, z-.03*s, .135*s, INK, 12, sy=1.2)
    oval(r, "maska", [(x, hy+.16*s, z+.0*s), (x, hy+.1*s, z+.07*s), (x, hy, z+.085*s), (x, hy-.1*s, z+.07*s), (x, hy-.165*s, z+.04*s)], [(.05*s, .04*s), (.115*s, .06*s), (.12*s, .07*s), (.085*s, .06*s), (.03*s, .03*s)], CREAM, 12)
    chunk(r, "nos", (x, hy-.02*s, z+.155*s), (.022*s, .06*s, .03*s), (-12, 0, 0), CREAM)
    chunk(r, "usta", (x, hy-.085*s, z+.135*s), (.05*s, .014*s, .02*s), (0, 0, 0), OCHRE)
    for k in SIDES:
        rod(r, "oko", (x+k*.048*s, hy+.025*s, z+.135*s), (x+k*.048*s, hy+.025*s, z+.155*s), .02*s, light, 8)
        wire(r, [(x+k*.03*s, hy+.13*s, z+.09*s), (x+k*.09*s, hy+.06*s, z+.12*s), (x+k*.095*s, hy-.05*s, z+.11*s)], .004*s, GOLD, 4)
        joint(r, (x+k*.11*s, hy, z-.01*s), (x+k*.145*s, hy, z-.01*s), .05*s, light, GOLD)
    rod(r, "szyja", (x, y+.4*s, z-.02*s), (x, hy-.1*s, z-.01*s), .035*s, INK, 8)
    for k in SIDES:
        rod(r, "ciegno", (x+k*.07*s, y+.41*s, z), (x+k*.045*s, hy-.1*s, z+.01*s), .011*s, GOLD, 5)
    form(r, "tulow", x, z-.02*s, [(y, .2*s, .14*s, 0), (y+.16*s, .235*s, .15*s, 0), (y+.32*s, .27*s, .13*s, 0), (y+.4*s, .17*s, .1*s, 0), (y+.43*s, .06*s, .06*s, 0)], coat, 14)
    ring(r, x, y+.415*s, z-.01*s, .1*s, "y", .014*s, GOLD, 14)
    rod(r, "rdzen", (x, y+.24*s, z+.1*s), (x, y+.24*s, z+.135*s), .035*s, light, 10)
    for k, (hx, hh, hz) in zip(SIDES, hands):
        a, e = (x+k*.29*s, y+.32*s, z-.01*s), (x+k*.36*s, y+.08*s, z+.1*s)
        ball(r, "bark", *a, .075*s, GOLD, 10, rows=6)
        rod(r, "ramie", a, e, .036*s, coat, 8)
        ball(r, "lokiec", *e, .042*s, INK, 8, rows=5)
        rod(r, "przedramie", e, (hx, hh, hz), .03*s, CREAM, 8)
        ball(r, "dlon", hx, hh, hz, .04*s, CREAM, 8, rows=5)
        for i in range(4):
            u = (i-1.5)*.02*s
            wire(r, [(hx+u, hh, hz+.02*s), (hx+u-k*.012*s, hh+.012*s, hz+.06*s), (hx+u-k*.03*s, hh-.015*s, hz+.09*s)], .008*s, CREAM, 4)


@model(9000, (.5, .3, 1))
def run29_ticket(r):
    # Kasa biletowa: ośmiokąt 2,2 m, okienko od +Z, daszek z pasów; w środku automat-bileterka, z boku ekran z cennikiem.
    pts = [(1.1*cos(a), 1.1*sin(a)) for a in (tau*(i+.5)/8 for i in range(8))]
    prism(r, "cokol", [(x*1.06, z*1.06) for x, z in pts], "y", 0, .16, WALNUT)
    for i in range(8):
        (x0, z0), (x1, z1) = pts[i], pts[(i+1) % 8]
        front = i in (0, 1, 2)
        loft(r, "plycina", [[(x0, y, z0), (x1, y, z1), (x1*.94, y, z1*.94), (x0*.94, y, z0*.94)] for y in ((.16, 1.05) if front else (.16, 2.4))], (BOARDS, ROUND)[i % 2])
        if front:
            if i == 0:
                loft(r, "monitor", [[(x0, y, z0), (x1, y, z1), (x1*.94, y, z1*.94), (x0*.94, y, z0*.94)] for y in (1.05, 2.1)], INK)
                u = [(x0*(1-t)+x1*t, z0*(1-t)+z1*t) for t in (.96, .04)]
                display(r, TICKET, [(px*1.006, y, pz*1.006) for (px, pz), y in ((u[0], 1.15), (u[1], 1.15), (u[1], 2.0), (u[0], 2.0))])
            else:
                loft(r, "szyba", [[(x0, y, z0), (x1, y, z1), (x1*.97, y, z1*.97), (x0*.97, y, z0*.97)] for y in (1.1, 2.1)], GLASS)
            loft(r, "nadproze", [[(x0, y, z0), (x1, y, z1), (x1*.94, y, z1*.94), (x0*.94, y, z0*.94)] for y in (2.1, 2.4)], ROUND)
        rod(r, "slupek", (x0, .16, z0), (x0, 2.4, z0), .05, GOLD, 6)
        a0, a1 = tau*(i+.5)/8, tau*(i+1.5)/8
        loft(r, "daszek", [[(1.45*cos(a0), 2.4, 1.45*sin(a0)), (1.45*cos(a1), 2.4, 1.45*sin(a1)), (0, 2.4, 0)], [(.06*cos(a0), 3.5, .06*sin(a0)), (.06*cos(a1), 3.5, .06*sin(a1)), (0, 3.5, 0)]], (VELVET, CREAM)[i % 2])
        bulb(r, 1.47*cos(a0), 2.38, 1.47*sin(a0))
        rod(r, "listwa_led", (1.46*cos(a0), 2.36, 1.46*sin(a0)), (1.46*cos(a1), 2.36, 1.46*sin(a1)), .018, VIOLET, 4)
    box(r, "lada", 0, 1.07, 1.12, .95, .06, .34, WALNUT, .01)
    android(r, 0, 1.06, .42, .98, NAVY, AMBER, ((-.24, 1.16, .74), (.24, 1.16, .74)))
    form(r, "czapka", 0, .39, [(1.84, .15, .15, 0), (1.87, .15, .15, 0), (1.95, .12, .12, 0), (1.97, .02, .02, 0)], VELVET, 14)
    form(r, "otok", 0, .39, [(1.835, .154, .154, 0), (1.868, .154, .154, 0)], GOLD, 14)
    ball(r, "kula", 0, 3.6, 0, .13, AMBER, 10)
    rod(r, "swiatlo", (0, 2.36, 0), (0, 2.39, 0), .4, WHITE, 12)


@model(2600, (.5, .35, 1))
def run29_reader(r):
    # Czytnik opasek przed atrakcją, 1,36 m: obły słupek, odchylona tarcza z ekranem i zielonym pierścieniem.
    form(r, "stopa", 0, 0, [(0, .25, .25, 0), (.06, .25, .25, 0), (.12, .15, .15, 0)], INK, 16)
    form(r, "slupek", 0, 0, [(.1, .12, .1, 0), (.5, .085, .07, 0), (.92, .1, .08, 0), (1.02, .07, .06, 0)], VELVET, 12)
    ring(r, 0, .14, 0, .15, "y", .014, VIOLET, 16)
    ring(r, 0, .9, 0, .1, "y", .018, GOLD, 14)
    c, q = cos(radians(28)), sin(radians(28))

    def at(u, v, w):
        return u, 1.12+v*c+w*q, .03+w*c-v*q
    for rad, w0, w1, m, n in ((.25, -.05, .03, CREAM, 18), (.225, .03, .04, INK, 18)):
        rod(r, "tarcza", at(0, 0, w0), at(0, 0, w1), rad, m, n)
    wire(r, [at(.225*cos(a), .225*sin(a), .04) for a in (tau*i/20 for i in range(21))], .017, GREEN, 5)
    display(r, READER, [at(u*.15, v*.15, .044) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


def oracle(r, x, y, z, s, hall):
    """Zenobia: automat-wróżka w turbanie nad kryształową kulą; za głową pierścień zodiaku. `hall` tło wnęki."""
    ring(r, x, y+.62*s, z-.2*s, .33*s, "z", .014*s, AMBER, 24)
    for i in range(12):
        a = tau*i/12
        rod(r, "znak", (x+.4*s*cos(a), y+.62*s+.4*s*sin(a), z-.21*s), (x+.4*s*cos(a), y+.62*s+.4*s*sin(a), z-.195*s), .024*s, (VIOLET, AMBER)[i % 2], 6)
    android(r, x, y, z-.05*s, s, VELVET, VIOLET, ((x-.17*s, y+.13*s, z+.17*s), (x+.17*s, y+.13*s, z+.17*s)))
    form(r, "turban", x, z-.07*s, [(y+.76*s, .15*s, .155*s, 0), (y+.8*s, .185*s, .18*s, 0), (y+.88*s, .16*s, .16*s, 0), (y+.95*s, .07*s, .07*s, 0), (y+.98*s, .01, .01, 0)], VELVET, 14)
    rod(r, "klejnot", (x, y+.8*s, z+.1*s), (x, y+.8*s, z+.13*s), .032*s, AMBER, 8)
    form(r, "podstawka", x, z+.21*s, [(y-.02*s, .1*s, .09*s, 0), (y+.03*s, .07*s, .07*s, 0)], GOLD, 12)
    ball(r, "kula", x, y+.12*s, z+.21*s, .1*s, VIOLET, 14, rows=9)


@model(7500, (.4, .1, 1))
def run29_zenobia(r):
    # Szafka wróżbity na ścianę 1,2 × 1,6 × 0,5 m, tył w z = 0, dół w y = 0; przycisk mechanizmu jest pod nią.
    box(r, "tyl", 0, .74, .02, 1.16, 1.3, .04, INK)
    box(r, "polka", 0, .06, .24, 1.2, .12, .48, WALNUT, .015)
    box(r, "czolo", 0, .06, .487, 1.02, .07, .02, AMBER)
    for k in SIDES:
        box(r, "bok", k*.56, .8, .22, .08, 1.5, .44, ROUND)
        rod(r, "kolumna", (k*.56, .12, .45), (k*.56, 1.36, .45), .035, GOLD, 8)
        blanket(r, "kotara", [[(k*(.5-.09*(1-t/5)*(j % 2)-.16*(1-t/5)), 1.36-t*.24, .4+.02*j-.01*(j % 2)) for j in range(3)] for t in range(6)], VELVET, .014)
    arcp = [(.6*cos(a), 1.36+.34*sin(a)) for a in (pi*i/10 for i in range(11))]
    prism(r, "tympanon", arcp, "z", 0, .46, ROUND)
    wire(r, [(x, y, .465) for x, y in arcp], .026, GOLD, 6)
    wire(r, [(x*.86, 1.36+(y-1.36)*.86+.02, .468) for x, y in arcp], .013, VIOLET, 4)
    star(r, 0, 1.5, .46, .485, .1, AMBER)
    oracle(r, 0, .18, .23, .9, INK)


def stall_shell(r, cloth):
    """Buda 5 × 2,8 × 3,3 m, otwarta od +Z; lada na z = 1,3."""
    box(r, "tyl", 0, 1.35, -1.32, 5, 2.7, .1, BOARDS)
    for k in SIDES:
        box(r, "bok", k*2.45, 1.35, -.3, .1, 2.7, 2.0, BOARDS)
        for z in (-1.3, 1.3):
            box(r, "slup", k*2.45, 1.45, z, .14, 2.9, .14, GOLD)
    box(r, "lada", 0, .5, 1.18, 4.9, 1.0, .34, ROUND)
    box(r, "blat", 0, 1.03, 1.18, 5.0, .07, .56, WALNUT, .015)
    beam(r, "listwa_led", (-2.42, .975, 1.4), (2.42, .975, 1.4), .02, .03, VIOLET)
    n = 10
    for i in range(n):
        x0, x1 = -2.7+5.4*i/n, -2.7+5.4*(i+1)/n
        m = (cloth, CREAM)[i % 2]
        prof = [(-1.5, 3.3), (.2, 3.15), (1.5, 2.85), (2.0, 2.55)]
        for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
            loft(r, "dach", [[(x0, y0-d, z0), (x1, y0-d, z0), (x1, y1-d, z1), (x0, y1-d, z1)] for d in (.045, 0)], m)
        c = (x0+x1)/2
        prism(r, "zabek", [(x0, 2.56), (x1, 2.56), (x1, 2.36), (c, 2.2), (x0, 2.36)], "z", 1.98, 2.02, m)
        bulb(r, x0, 2.5, 2.08, (AMBER, WHITE)[i % 2], .06)


def duck(r, x, y, z, s, yaw=0, body=OCHRE):
    """Kaczuszka: przód +Z obrócony o yaw."""
    c, q = cos(yaw), sin(yaw)

    def at(px, pz):
        return x+s*(px*c+pz*q), z+s*(-px*q+pz*c)
    form(r, "kaczka", x, z, [(y, .1*s, .1*s, 0), (y+.12*s, .36*s, .36*s, 0), (y+.3*s, .42*s, .42*s, 0), (y+.5*s, .26*s, .26*s, 0), (y+.56*s, .02, .02, 0)], body, 12)
    hx, hz = at(0, .16)
    ball(r, "leb", hx, y+.72*s, hz, .24*s, body, 12)
    bx, bz = at(0, .44)
    chunk(r, "dziob", (bx, y+.68*s, bz), (.2*s, .07*s, .2*s), (0, yaw*180/pi, 0), GOLD)
    for k in SIDES:
        ex, ez = at(k*.12, .35)
        ball(r, "oko", ex, y+.78*s, ez, .035*s, INK, 7)
        wx, wz = at(k*.36, -.05)
        chunk(r, "skrzydlo", (wx, y+.34*s, wz), (.1*s, .2*s, .42*s), (12, yaw*180/pi, 0), body)
    tx, tz = at(0, -.42)
    chunk(r, "ogon", (tx, y+.4*s, tz), (.2*s, .16*s, .2*s), (30, yaw*180/pi, 0), body)


@model(14000, (.35, .15, 1))
def run29_stall_shoot(r):
    # Strzelnica: tor kaczek na falach i tarcze; plansza tarcz jako dekal na tylnej ścianie (z −1,26).
    stall_shell(r, VELVET)
    for j, (y, z) in enumerate(((.95, -.55), (.6, -.1))):
        pts = [(-2.35, 0)]+[(-2.35+4.7*i/28, y+.08*sin(i*1.4+j)) for i in range(29)]+[(2.35, 0)]
        prism(r, "fala", pts, "z", z, z+.04, (NAVY, EMER)[j])
    for i in range(6):
        duck(r, -1.95+i*.78, .92, -.62, .42, pi/2)
    for x, tilt in ((-1.4, 8), (.3, -6), (1.7, 14)):
        chunk(r, "kolba", (x-.32, 1.13, 1.2), (.32, .1, .05), (0, tilt, 0), WALNUT)
        chunk(r, "zamek", (x-.06, 1.14, 1.2), (.24, .09, .07), (0, tilt, 0), INK)
        chunk(r, "lufa", (x+.2, 1.135, 1.2-.2*sin(radians(tilt))), (.46, .05, .05), (0, tilt, 0), CREAM)
        chunk(r, "emiter", (x+.43, 1.135, 1.2-.43*sin(radians(tilt))), (.05, .06, .06), (0, tilt, 0), GREEN)
        wire(r, [(x+.4, 1.1, 1.2), (x+.5, .95, 1.0), (x+.45, .4, .95)], .01, INK, 4)
    # Projektory celów stoją na listwie przed kaczkami z blachy.
    box(r, "szyna", 0, .86, -.3, 4.4, .06, .1, INK)
    for x in (-1.15, 1.15):
        form(r, "projektor", x, -.3, [(.88, .13, .1, 0), (.96, .15, .12, 0), (1.02, .1, .08, 0)], INK, 12)
        form(r, "soczewka", x, -.3, [(1.02, .08, .07, 0), (1.05, .04, .04, 0), (1.06, .01, .01, 0)], GREEN, 10)
    for k in SIDES:
        for i in range(3):
            duck(r, k*2.1, 1.55+i*.42, -1.0, .3, 0, (CREAM, OCHRE, VELVET)[i])
            box(r, "polka", k*2.1, 1.53+i*.42, -1.05, .5, .03, .4, WALNUT)


@model(14000, (.35, .15, 1))
def run29_stall_rings(r):
    # Rzut kółkiem: stopnie z butelkami, nagrody pod dachem.
    stall_shell(r, EMER)
    for i in range(3):
        box(r, "stopien", 0, .35+.25*i, -.2-.42*i, 4.4, .06, .4, WALNUT)
        box(r, "czolo", 0, .18+.25*i, -.02-.42*i, 4.4, .3, .03, ROUND)
        for j in range(8):
            x = -1.95+j*.56+(.2 if i % 2 else 0)
            form(r, "butelka", x, -.2-.42*i, [(.38+.25*i, .055, .055, 0), (.56+.25*i, .055, .055, 0), (.64+.25*i, .02, .02, 0), (.72+.25*i, .022, .022, 0)], ("mat_neon_green", GOLD, "mat_neon_blue", CREAM)[(i+j) % 4], 8)
    for i, (x, z) in enumerate(((-1.6, 1.1), (-1.35, 1.25), (.4, 1.15), (.9, 1.2), (1.8, 1.1))):
        wire(r, [(x+.1*cos(a), 1.08+.02*(i % 2), z+.1*sin(a)) for a in (tau*q/14 for q in range(15))], .013, (AMBER, VELVET, OCHRE)[i % 3], 5)
    for i in range(6):
        x = -1.95+i*.78
        rod(r, "sznurek", (x, 2.95, -.4), (x, 2.55, -.4), .008, INK, 4)
        plush(r, x, 1.95, -.4, .36, (VELVET, OCHRE, CREAM, EMER)[i % 4])


def plush(r, x, y, z, s, m):
    """Miś z frędzlami: siedzący, przód +Z."""
    ball(r, "brzuch", x, y+.38*s, z, .4*s, m, 12)
    ball(r, "leb", x, y+1.0*s, z+.04*s, .32*s, m, 12)
    ball(r, "pyszczek", x, y+.94*s, z+.32*s, .13*s, CREAM, 8)
    ball(r, "nos", x, y+.98*s, z+.45*s, .045*s, INK, 6)
    for k in SIDES:
        ball(r, "ucho", x+k*.25*s, y+1.26*s, z, .12*s, m, 8)
        ball(r, "oko", x+k*.12*s, y+1.08*s, z+.32*s, .035*s, INK, 6)
        rod(r, "lapa", (x+k*.32*s, y+.62*s, z+.05*s), (x+k*.52*s, y+.3*s, z+.26*s), .11*s, m, 8)
        rod(r, "noga", (x+k*.2*s, y+.16*s, z+.12*s), (x+k*.3*s, y+.12*s, z+.55*s), .13*s, m, 8)


@model(6000, (.5, .3, 1))
def run29_duck_big(r):
    # Główna nagroda: kaczka 2 m w cylindrze dyrektora.
    duck(r, 0, 0, 0, 2.0)
    form(r, "cylinder", 0, .3, [(1.86, .52, .52, 0), (1.9, .52, .52, 0), (1.92, .32, .32, 0), (2.4, .34, .34, 0), (2.42, .02, .02, 0)], VELVET, 18)
    form(r, "wstazka", 0, .3, [(1.93, .335, .335, 0), (2.02, .338, .338, 0)], GOLD, 18)
    for k in SIDES:
        loft(r, "mucha", [[(k*.02, 1.16, .62), (k*.02, 1.24, .62), (k*.02, 1.24, .68), (k*.02, 1.16, .68)], [(k*.3, 1.06, .6), (k*.3, 1.34, .6), (k*.3, 1.34, .68), (k*.3, 1.06, .68)]], VELVET)


@model(14000, (.6, .25, 1))
def run29_wagon(r):
    # Wóz wróżki 4,4 × 2,2 m, drzwi i schodki od +Z, koła, beczkowy dach.
    box(r, "pudlo", 0, 1.75, 0, 4.2, 2.1, 2.0, BOARDS, .02)
    box(r, "rama", 0, .72, 0, 4.4, .16, 2.1, WALNUT, .02)
    arcp = [(1.2*cos(a), 2.78+.75*sin(a)) for a in (pi*i/12 for i in range(13))]
    loft(r, "dach", [[(x, y, z) for z, y in arcp] for x in (-2.35, 2.35)], VELVET)
    for x in (-2.35, -1.2, 0, 1.2, 2.35):
        wire(r, [(x, y+.03, z*1.01) for z, y in arcp], .045, GOLD, 6)
    for x in (-1.5, 1.5):
        for z in (-1.12, 1.12):
            wire(r, ringpts(x, .55, z, .52, "z", 20), .05, GOLD, 6)
            rod(r, "piasta", (x, .55, z-.08), (x, .55, z+.08), .1, GOLD, 10)
            for i in range(8):
                a = tau*i/8
                beam(r, "szprycha", (x+.08*cos(a), .55+.08*sin(a), z), (x+.5*cos(a), .55+.5*sin(a), z), .04, .05, OCHRE, up=(0, 0, 1))
    box(r, "drzwi", -.9, 1.7, 1.02, .9, 1.85, .05, VELVET)
    star(r, -.9, 2.2, 1.045, 1.07, .22, AMBER)
    # Okno-scena: Zenobia jest automatem i pracuje dalej.
    box(r, "tlo", .9, 1.9, 1.01, 1.4, 1.14, .03, INK)
    for y, h, d in ((1.32, .1, .56), (2.5, .1, .56)):
        box(r, "rama_okna", .9, y, 1.27, 1.5, h, d, GOLD, .015)
    box(r, "stan", .9, 1.32, 1.555, 1.2, .045, .02, AMBER)
    for k in SIDES:
        rod(r, "kolumna", (.9+k*.69, 1.36, 1.5), (.9+k*.69, 2.46, 1.5), .035, GOLD, 8)
        blanket(r, "zaslona", [[(.9+k*(.66-.1*(j % 2)*(1-t/5)-.18*(1-t/5)), 2.44-.21*t, 1.12+.12*j) for j in range(4)] for t in range(6)], VELVET, .016)
    oracle(r, .9, 1.4, 1.25, .98, INK)
    for i in range(3):
        box(r, "stopien", -.9, .18+.2*i, 1.55-.2*i, .95, .06, .28, WALNUT)
    for k in SIDES:
        beam(r, "policzek", (-.9+k*.48, .1, 1.68), (-.9+k*.48, .72, 1.1), .04, .12, WALNUT)
        wire(r, [(2.2*k, 2.75, 1.1), (2.45*k, 2.6, 1.2), (2.45*k, 2.4, 1.2)], .02, GOLD, 5)
        bulb(r, 2.45*k, 2.32, 1.2, VIOLET, .1)
        beam(r, "listwa_led", (-2.1, 2.76, k*1.215), (2.1, 2.76, k*1.215), .03, .03, VIOLET)
    prism(r, "ksiezyc", [(.9+.3*cos(a), 2.95+.3*sin(a)) for a in (.7+i*.42 for i in range(12))]+[(1.03+.21*cos(a), 3.0+.21*sin(a)) for a in (.95+4.05-i*.4 for i in range(11))], "z", 1.2, 1.24, AMBER)


@model(4000, (.5, .15, 1))
def run29_striker(r):
    # Siłomierz 5,2 m: wieża ze skalą, dzwon, kowadło i młot.
    box(r, "podstawa", 0, .12, .35, 1.5, .24, 1.6, WALNUT, .03)
    box(r, "wieza", 0, 2.6, -.2, .7, 4.8, .2, ROUND, .02)
    for k in SIDES:
        box(r, "listwa", k*.36, 2.6, -.2, .06, 4.8, .26, GOLD)
        beam(r, "zastrzal", (k*.7, .24, -.4), (k*.33, 1.7, -.25), .07, .07, GOLD)
        for i in range(12):
            rod(r, "zarowka", (k*.36, .5+i*.38, -.07), (k*.36, .5+i*.38, .01), .055, (AMBER, VIOLET)[i % 2], 6)
    box(r, "szyna", 0, 2.5, -.08, .1, 4.4, .04, METAL)
    for i in range(14):
        box(r, "poziom", 0, .72+i*.21, -.085, .46, .11, .03, INK if i > 6 else (GREEN, GREEN, GREEN, AMBER, AMBER, VIOLET, VIOLET)[i])
    chunk(r, "ciezarek", (0, 2.1, -.04), (.2, .16, .1), (0, 0, 0), VELVET)
    box(r, "wynik", 0, 4.12, -.05, .78, .56, .12, INK, .02)
    for a, b in (((-.17, .17), (-.17, -.17)), ((.05, .17), (.24, .17)), ((.08, 0), (.24, 0)), ((.05, -.17), (.24, -.17)), ((.24, .17), (.24, -.17))):
        beam(r, "cyfra", (a[0], 4.12+a[1], .015), (b[0], 4.12+b[1], .015), .045, .02, AMBER, up=(0, 0, 1))
    form(r, "dzwon", 0, -.02, [(4.75, .26, .26, 0), (4.8, .25, .25, 0), (4.95, .17, .17, 0), (5.1, .12, .12, 0), (5.2, .03, .03, 0)], GOLD, 14)
    form(r, "kowadlo", 0, .7, [(.24, .28, .28, 0), (.4, .2, .2, 0), (.5, .26, .26, 0), (.56, .26, .26, 0), (.57, .02, .02, 0)], RUBBER, 14)
    rod(r, "trzonek", (.95, .06, .2), (.62, 1.25, .1), .03, WALNUT, 7)
    rod(r, "mlot", (.8, 1.2, -.03), (.44, 1.35, .22), .13, EMER, 12)


@model(16000, (.3, .15, 1))
def run29_face(r):
    # Fasada tunelu strachu 9 × 7,6 m, front +Z, paszcza 3,2 × 3,1 m; tył w z = 0.
    m0, m1 = -1.6, 1.6
    for x0, x1, y0, y1 in ((-4.5, m0, 0, 5.2), (m1, 4.5, 0, 5.2), (m0, m1, 3.1, 5.2)):
        box(r, "sciana", (x0+x1)/2, (y0+y1)/2, .15, x1-x0, y1-y0, .3, SPOOK)
    # Twarz: owal z policzkami, wysunięty o 0,5 m.
    face = [(3.3*cos(a), 3.6+2.7*sin(a)) for a in (pi*(-.18+1.36*i/22) for i in range(23))]
    mouth = [(m1, 1.95), (m1, 2.4), (1.2, 2.95), (.5, 3.1), (-.5, 3.1), (-1.2, 2.95), (m0, 2.4), (m0, 1.95)]
    loft(r, "twarz", [[(x, y, .3) for x, y in face+mouth[::-1]], [(x*.96, 3.6+(y-3.6)*.96, .85) for x, y in face]+[(x*1.03, y+.03, .85) for x, y in mouth[::-1]]], CREAM)
    def gear(x, y, rad, teeth, z, mat):
        prism(r, "tryb", [(x+q*cos(a), y+q*sin(a)) for i in range(teeth) for a, q in ((tau*(i+.0)/teeth, rad*.8), (tau*(i+.25)/teeth, rad), (tau*(i+.5)/teeth, rad), (tau*(i+.75)/teeth, rad*.8))], "z", z, z+.06, mat)
        rod(r, "os", (x, y, z), (x, y, z+.1), rad*.25, INK, 8)

    # Prawa połowa jest po serwisie: zamiast policzka otwarta komora z trybami, zamiast oka obiektyw.
    ball(r, "policzek", -2.35, 2.75, .8, .62, OCHRE, 14, sz=.5)
    rod(r, "komora", (2.35, 2.8, .8), (2.35, 2.8, .9), .66, INK, 18)
    ring(r, 2.35, 2.8, .9, .66, "z", .06, GOLD, 22, 6)
    gear(2.12, 2.98, .3, 9, .91, GOLD)
    gear(2.56, 2.68, .24, 8, .91, OCHRE)
    for i in range(3):
        wire(r, [(1.95+.1*i, 2.5, .92), (2.05+.12*i, 2.34-.05*i, 1.02), (2.35+.1*i, 2.28-.07*i, 1.0), (2.62+.08*i, 2.36, .9)], .028, (VIOLET, INK, AMBER)[i], 5)
    for i in range(4):
        rod(r, "dioda", (2.44+.12*i, 3.12-.03*i*i, .9), (2.44+.12*i, 3.12-.03*i*i, .93), .034, GREEN, 6)
    wire(r, [(.28, 5.9, .87), (.34, 5.3, .87), (.2, 4.7, .87), (.42, 4.3, .87), (.34, 3.9, .87)], .022, INK, 4)
    for i, (x, y) in enumerate(((.5, 5.5), (.42, 5.0), (.62, 3.75), (2.7, 4.4), (2.35, 5.0))):
        rod(r, "sruba", (x, y, .84), (x, y, .88), .05, GOLD, 6)
    for rad, z, m in ((.72, .9, INK), (.6, 1.02, GOLD), (.52, 1.1, INK), (.4, 1.2, INK)):
        rod(r, "obiektyw", (1.12, 4.3, .8), (1.12, 4.3, z), rad, m, 20)
    ring(r, 1.12, 4.3, 1.11, .46, "z", .035, VIOLET, 24, 5)
    rod(r, "teczowka", (1.08, 4.24, 1.2), (1.08, 4.24, 1.22), .3, AMBER, 18)
    for i in range(6):
        a = tau*i/6
        beam(r, "przyslona", (1.08+.31*cos(a), 4.24+.31*sin(a), 1.225), (1.08+.2*cos(a+.9), 4.24+.2*sin(a+.9), 1.225), .03, .02, INK, up=(0, 0, 1))
    rod(r, "zrenica", (1.08, 4.24, 1.22), (1.08, 4.24, 1.24), .1, INK, 12)
    ball(r, "oczodol", -1.15, 4.35, .8, .74, VELVET, 16, sz=.45)
    ball(r, "bialko", -1.12, 4.3, .98, .56, LINEN, 16, sz=.5)
    rod(r, "teczowka", (-1.02, 4.15, 1.2), (-1.02, 4.13, 1.29), .26, AMBER, 16)
    rod(r, "zrenica", (-1.02, 4.14, 1.29), (-1.02, 4.13, 1.31), .11, INK, 12)
    for k in SIDES:
        wire(r, [(k*(.5+.3*t), 5.02+.16*sin(t*.9)-.02*t, 1.02-.05*t) for t in range(5)], .1, INK, 7)
        for i in range(7):
            a = .15+i*.34
            x, y = k*(3.15+.35*sin(i*1.9)), 2.6+i*.48
            ball(r, "wlosy", x, y, .5, .5+.08*sin(i*2.3), EMER, 9, sz=.7)
        # Zęby nad i pod paszczą.
        for i in range(4):
            x = k*(.22+i*.4)
            y = 3.08 if i < 2 else 2.92-.2*(i-2)
            loft(r, "zab", [[(x-.17, y+.08, .5), (x+.17, y+.08, .5), (x+.17, y+.08, .9), (x-.17, y+.08, .9)], [(x-.03, y-.42, .66), (x+.03, y-.42, .66), (x+.03, y-.42, .74), (x-.03, y-.42, .74)]], LINEN)
        wire(r, [(k*1.68, .25, .75), (k*1.72, 1.2, .82), (k*1.7, 2.3, .85)], .14, VELVET, 8)
    wire(r, [(x*1.06, y+.06, .88) for x, y in mouth], .15, VELVET, 8)
    wire(r, [(x*1.06, y+.06, 1.03) for x, y in mouth], .03, VIOLET, 5)
    ball(r, "nos", 0, 3.72, 1.15, .42, GOLD, 14)
    # Kapelusz z gwiazdami.
    form(r, "rondo", 0, .45, [(5.75, 2.5, .55, 0), (5.9, 2.5, .55, 0), (5.95, 1.6, .45, 0)], VELVET, 24)
    form(r, "kapelusz", 0, .45, [(5.9, 1.45, .42, 0), (6.6, 1.0, .36, 0), (7.4, .42, .22, 0), (7.7, .1, .1, 0)], STRIPES, 20)
    ball(r, "pompon", .1, 7.75, .45, .22, AMBER, 10)
    star(r, 0, 6.35, .8, .86, .32, AMBER)
    for k in SIDES:
        for i in range(12):
            rod(r, "zarowka", (k*4.3, .4+i*.4, .3), (k*4.3, .4+i*.4, .42), .07, (VIOLET, GREEN)[i % 2], 6)
    box(r, "gzyms", 0, 5.2, .15, 9.1, .16, .5, GOLD)


@model(4500, (.6, .3, 1))
def run29_spook_car(r):
    # Wagonik tunelu: 1,3 × 1,9 m, przód +Z, z nietoperzem na masce.
    loft(r, "pudlo", [[(sx*w, y, z) for sx, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))] for y, w, z0, z1 in ((.2, .5, -.8, .75), (.45, .62, -.92, .92), (.85, .64, -.94, .82))], SPOOK)
    loft(r, "oparcie", [[(sx*.62, y, z) for sx, z in ((-1, a), (1, a), (1, b), (-1, b))] for y, a, b in ((.8, -.95, -.72), (1.45, -1.08, -.96))], VELVET)
    box(r, "siedzisko", 0, .68, -.45, 1.08, .16, .5, VELVET, .04)
    box(r, "wnetrze", 0, .845, .05, 1.1, .02, 1.3, INK)
    rod(r, "drazek", (-.6, 1.02, .1), (.6, 1.02, .1), .035, GOLD, 8)
    for x in (-.5, .5):
        for z in (-.6, .6):
            rod(r, "kolo", (x-.06, .16, z), (x+.06, .16, z), .16, METAL, 12)
    for k in SIDES:
        wire(r, [(k*.64, .86, -.9), (k*.65, .88, 0), (k*.63, .86, .8)], .035, GOLD, 6)
        prism(r, "skrzydlo", [(0, .62), (k*.2, .8), (k*.5, .78), (k*.42, .6), (k*.3, .63), (k*.2, .54), (k*.08, .56)], "z", .93, .955, INK)
        rod(r, "slepia", (k*.06, .68, .955), (k*.06, .68, .97), .025, AMBER, 8)


@model(3000, (.4, .1, 1))
def run29_ghost(r):
    # Duch na sprężynie, 2,3 m: prześcieradło z falbanami, świecące oczy.
    rows = []
    for i in range(9):
        t = i/8
        q = .06+.42*sin(min(1, t*1.7)*pi/2)+.22*t*t
        y = 2.3-1.75*t
        n = 24
        rows.append([((q+(.09*t*t)*sin(j*tau/6*1.0*4/4*1.0))*cos(tau*j/n), y-(.12*t*t*sin(j*tau/4)), (q*.85+(.09*t*t)*sin(j*tau/6))*sin(tau*j/n)) for j in range(n+1)])
    blanket(r, "plotno", rows, LINEN, .02)
    for k in SIDES:
        rod(r, "oko", (k*.14, 1.92, .36), (k*.14, 1.92, .45), .085, GREEN, 10)
        wire(r, [(k*.42, 1.45, .1), (k*.72, 1.55, .32), (k*.86, 1.42, .5)], .11, LINEN, 8)
    ball(r, "usta", 0, 1.62, .44, .1, INK, 10, sy=1.5, sz=.5)
    wire(r, [(.12*cos(i*.9), .06+i*.022, .12*sin(i*.9)) for i in range(28)], .02, METAL, 5)
    form(r, "stopa", 0, 0, [(0, .3, .3, 0), (.05, .3, .3, 0), (.06, .05, .05, 0)], METAL, 14)


@model(2600, (.5, .5, 1))
def run29_ghost_rig(r):
    # Projektor ducha, 0,46 m: kopuła z soczewką, trzy odchylone reflektory, zwój kabla i skrzynka sterownika.
    form(r, "stopa", 0, 0, [(0, .36, .36, 0), (.05, .36, .36, 0), (.09, .27, .27, 0), (.22, .24, .24, 0), (.27, .17, .17, 0)], INK, 16)
    ring(r, 0, .1, 0, .275, "y", .016, GREEN, 18)
    form(r, "soczewka", 0, 0, [(.27, .13, .13, 0), (.32, .09, .09, 0), (.335, .01, .01, 0)], GREEN, 12)
    for i in range(3):
        a = tau*i/3+.5
        c, q = cos(a), sin(a)
        beam(r, "ramie", (.24*c, .1, .24*q), (.38*c, .3, .38*q), .04, .04, GOLD)
        rod(r, "reflektor", (.37*c, .29, .37*q), (.3*c, .42, .3*q), .075, METAL, 12)
        rod(r, "szklo", (.3*c, .42, .3*q), (.296*c, .428, .296*q), .06, GREEN, 12)
    chunk(r, "sterownik", (-.5, .11, .12), (.2, .22, .3), (0, 20, 0), CREAM)
    for i in range(3):
        rod(r, "dioda", (-.42+.012*i, .16, .06+.06*i), (-.4+.012*i, .16, .06+.06*i), .016, (GREEN, AMBER, GREEN)[i], 6)
    wire(r, [(-.42, .05, .1), (-.3, .02, .32), (0, .02, .42), (.3, .02, .36), (.46, .02, .08), (.4, .02, -.3), (.1, .02, -.46)], .018, INK, 5)


@model(3000, (.5, .4, 1))
def run29_coffin(r):
    # Trumna stojąca 2,2 m z wychylonym kościotrupem; tył w z = 0.
    pts = [(-.34, 0), (.34, 0), (.52, 1.55), (.3, 2.2), (-.3, 2.2), (-.52, 1.55)]
    prism(r, "skrzynia", pts, "z", 0, .1, WALNUT)
    for a, b in zip(pts, pts[1:]+pts[:1]):
        beam(r, "bok", (a[0], a[1], .24), (b[0], b[1], .24), .48, .07, WALNUT, up=(0, 0, 1))
    prism(r, "obicie", [(x*.88, .06+y*.95) for x, y in pts], "z", .1, .12, VELVET)
    ball(r, "czaszka", 0, 1.72, .42, .15, LINEN, 12, sy=1.15)
    for k in SIDES:
        ball(r, "oczodol", k*.055, 1.74, .55, .038, GREEN, 8)
        beam(r, "udo", (k*.1, .95, .3), (k*.13, .5, .34), .06, .06, LINEN)
        beam(r, "goleń", (k*.13, .5, .34), (k*.12, .08, .3), .05, .05, LINEN)
        wire(r, [(k*.2, 1.42, .32), (k*.42, 1.25, .55), (k*.3, 1.35, .85)], .035, LINEN, 6)
        for i in range(4):
            wire(r, [(k*.02, 1.42-i*.1, .28), (k*(.18-.01*i), 1.4-i*.1, .36), (k*.05, 1.36-i*.1, .47)], .018, LINEN, 5)
    rod(r, "kregoslup", (0, .95, .28), (0, 1.58, .32), .035, LINEN, 7)
    chunk(r, "miednica", (0, .95, .32), (.26, .1, .14), (0, 0, 0), LINEN)
    chunk(r, "zuchwa", (0, 1.55, .47), (.14, .05, .12), (14, 0, 0), LINEN)


@model(3000, (.4, .1, 1))
def run29_tree(r):
    # Dykta: upiorne drzewo 3,2 m z powykręcanymi gałęziami, dziuplą-paszczą i ślepiami.
    def limb(pts, w0, w1):
        n = len(pts)-1
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            a, b = pts[max(0, i-1)], pts[min(n, i+1)]
            d = hypot(b[0]-a[0], b[1]-a[1])
            nx, ny, w = -(b[1]-a[1])/d, (b[0]-a[0])/d, w0+(w1-w0)*(i/n)**.7
            left.append((x+nx*w, y+ny*w))
            right.append((x-nx*w, y-ny*w))
        prism(r, "galaz", left+right[::-1], "z", -.03, .03, EMER)
    limb([(0, 0), (-.03, .5), (.06, 1.1), (.02, 1.6), (-.12, 2.1), (-.02, 2.6), (.16, 3.2)], .34, .02)
    for k in SIDES:
        limb([(k*.02, 1.3), (k*.4, 1.62), (k*.8, 1.78), (k*1.0, 2.1), (k*.92, 2.5), (k*1.08, 2.85)], .16, .012)
        limb([(k*.78, 1.76), (k*1.15, 1.8), (k*1.4, 2.02), (k*1.62, 1.98)], .07, .012)
        limb([(k*.95, 2.0), (k*1.25, 2.3), (k*1.3, 2.62)], .05, .01)
        limb([(-.06, 2.0), (k*.35, 2.35), (k*.4, 2.75), (k*.62, 2.95)], .08, .01)
        limb([(k*.2, .32), (k*.5, .12), (k*.78, .03)], .11, .02)
        rod(r, "oko", (k*.15, 1.28, .03), (k*.13, 1.28, .055), .075, AMBER, 10)
        rod(r, "zrenica", (k*.13, 1.26, .055), (k*.13, 1.26, .065), .03, INK, 8)
    prism(r, "paszcza", [(-.2, 1.0), (-.1, .93), (0, 1.0), (.1, .93), (.2, 1.0), (.14, .72), (.05, .8), (-.05, .72), (-.14, .8)], "z", .03, .045, INK)
    beam(r, "stopa", (-.6, .05, 0), (.6, .05, 0), .5, .1, WALNUT)
    beam(r, "zastrzal", (0, .08, -.25), (.02, .9, -.02), .06, .06, WALNUT)


# ───────────── kolejka górska ─────────────

def coaster_path(t):
    """Tor tła: x −30…30, trzy garby; zwraca (x, y)."""
    x = -30+60*t
    return x, 7.2+5.2*cos((x+20)*.21)*(.55+.45*cos(x*.055))+1.6*sin(x*.09)


@model(20000, (.15, .1, 1))
def run29_coaster(r):
    # Drewniana kolejka za płotem: 60 m długości (oś X), najwyższy garb 14 m; dekoracja tła.
    n = 60
    pts = [coaster_path(i/n) for i in range(n+1)]
    for z in (-.55, .55):
        wire(r, [(x, y, z) for x, y in pts], .09, OCHRE, 5)
    wire(r, [(x, y-.32, 0) for x, y in pts], .13, CREAM, 5)
    wire(r, [(x, y+.1, .55) for x, y in pts], .045, VIOLET, 4)
    for i, (x, y) in enumerate(pts):
        beam(r, "prog", (x, y-.12, -.75), (x, y-.12, .75), .12, .08, WALNUT)
        if i % 3 == 0:
            for z in (-1.1, 1.1):
                beam(r, "slup", (x, 0, z*1.35), (x, y-.2, z*.6), .2, .2, CREAM, up=(0, 0, 1))
            levels = int(y//3)
            for q in range(1, levels+1):
                yy = q*3-.6
                if yy < y-.6:
                    zz = 1.1*(1.35-.75*yy/y)
                    beam(r, "rygiel", (x, yy, -zz), (x, yy, zz), .1, .14, CREAM)
            if i+3 <= n:
                x1, y1 = pts[i+3]
                for q in range(levels+1):
                    a, b = q*3, min(q*3+3, y1-.4)
                    if a < min(y, y1)-1:
                        beam(r, "krzyz", (x, a+.1, 1.2), (x1, b, 1.1), .07, .12, CREAM, up=(0, 0, 1))
            bulb(r, x, y+.12, .75, (AMBER, VIOLET, WHITE)[(i//3) % 3], .16)


@model(5000, (.7, .35, 1))
def run29_coaster_car(r):
    # Wagon kolejki-komety: 1,3 × 2,4 × 1,3 m, przód +Z, dwa rzędy siedzeń.
    rings = [[(-w, .28, z), (-w*1.04, y, z), (-w*.5, y+b, z), (w*.5, y+b, z), (w*1.04, y, z), (w, .28, z)] for z, w, y, b in ((-1.15, .5, .85, .02), (-.95, .6, .92, .02), (.35, .62, .85, .02), (.7, .56, .95, .1), (1.0, .4, .8, .1), (1.25, .12, .5, .04))]
    loft(r, "kadlub", rings, NAVY)
    for z in (-.62, .1):
        box(r, "wneka", 0, .9, z, .98, .06, .56, INK, .01)
        box(r, "siedzisko", 0, .88, z-.05, .94, .12, .4, OCHRE, .03)
        chunk(r, "oparcie", (0, 1.18, z-.3), (.96, .56, .1), (-8, 0, 0), OCHRE)
        rod(r, "drazek", (-.55, 1.12, z+.22), (.55, 1.12, z+.22), .03, GOLD, 7)
    for k in SIDES:
        wire(r, [(k*(w*1.04+.01), y, z) for z, w, y in ((-1.15, .5, .85), (-.95, .6, .92), (.35, .62, .85), (.7, .56, .95), (1.0, .4, .8), (1.25, .12, .5))], .035, GOLD, 6)
        for i, m in enumerate((AMBER, VIOLET, AMBER)):
            beam(r, "warkocz", (k*.63, .5+.11*i, -1.0), (k*(.64-.02*i), .5+.11*i, .3), .02, .05, m)
        chunk(r, "sanie", (k*.46, .12, -.05), (.16, .24, 1.9), (0, 0, 0), INK)
        beam(r, "cewka", (k*.55, .1, -.95), (k*.55, .1, .85), .03, .06, BLUE)
        for z in (-.7, -.05, .6):
            box(r, "klamra", k*.46, .2, z, .2, .1, .12, GOLD)
    prism(r, "gwiazda", star_pts(0, .62, .22), "z", 1.18, 1.27, AMBER)


@model(1200, (.6, .5, 1))
def run29_rail(r):
    # Odcinek toru tunelu 1 m wzdłuż X: dwie szyny, podkłady, złącza; wysokość 7 cm.
    for z in (-.42, .42):
        box(r, "szyna", 0, .045, z, 1, .05, .06, METAL)
        box(r, "stopka", 0, .015, z, 1, .014, .13, TRIM)
        for x in (-.25, .25):
            rod(r, "sruba", (x, .02, z+.09), (x, .035, z+.09), .018, GOLD, 6)
    for x in (-.25, .25):
        box(r, "podklad", x, .006, 0, .16, .012, 1.2, WALNUT)


# ───────────── wyposażenie alejek ─────────────

def fence(broken):
    def build(r):
        # Płot parku 3 × 3,2 m z desek, gwiazda i żarówki; brakujące deski w wersji dziurawej.
        for x in (-1.44, 1.44):
            box(r, "slup", x, 1.6, 0, .12, 3.2, .16, WALNUT)
            star(r, x, 3.35, -.03, .03, .2, OCHRE)
        for y in (.5, 2.5):
            box(r, "rygiel", 0, y, -.07, 2.8, .12, .06, WALNUT)
        n = 10
        for i in range(n):
            if broken and i in (3, 7):
                continue
            x = -1.26+i*.28
            top = 2.75+.3*sin(pi*(i+.5)/n)+(.06 if i % 2 else 0)
            tilt = 5 if broken and i in (4, 6) else 0
            chunk(r, "deska", (x, (top+.08)/2, .0), (.255, top-.08, .035), (0, 0, tilt), BOARDS)
        for i in range(6):
            bulb(r, -1.2+i*.48, 2.62+.28*sin(pi*(i+.5)/6), .06, (AMBER, WHITE)[i % 2], .05)
    return build


for _n, _k in (("run29_fence", 0), ("run29_fence_broken", 1)):
    _b = fence(_k)
    _b.__name__ = _n
    model(2600, (.4, .1, 1))(_b)


def queue_rail(half, arches):
    def build(r):
        # Barierka kolejki: rurki i półkoliste przęsła; długość 2 · half.
        q = half-.07
        for x in (-q, q):
            rod(r, "slupek", (x, 0, 0), (x, 1.02, 0), .04, GOLD, 8)
            form(r, "galka", x, 0, [(1.0, .055, .055, 0), (1.06, .055, .055, 0), (1.1, .03, .03, 0)], VELVET, 8)
            ring(r, x, 1.035, 0, .056, "y", .012, VIOLET, 8)
            form(r, "stopka", x, 0, [(0, .07, .1, 0), (.03, .07, .1, 0), (.05, .04, .04, 0)], METAL, 10)
        rod(r, "porecz", (-q, .95, 0), (q, .95, 0), .032, CREAM, 8)
        rod(r, "dol", (-q, .18, 0), (q, .18, 0), .025, CREAM, 7)
        beam(r, "listwa_led", (-q+.06, .912, 0), (q-.06, .912, 0), .026, .014, VIOLET)
        for x in arches:
            wire(r, [(x+.28*cos(a), .92-.38*sin(a), 0) for a in (pi*i/8 for i in range(9))], .02, VELVET, 5)
            rod(r, "pret", (x, .18, 0), (x, .54, 0), .018, VELVET, 5)
    return build


for _n, _h, _a in (("run29_queue_rail", 1, (-.6, 0, .6)), ("run29_queue_rail_short", .75, (-.33, .33))):
    _b = queue_rail(_h, _a)
    _b.__name__ = _n
    model(2600)(_b)


@model(5000, (.5, .1, 1))
def run29_lamp(r):
    # Latarnia parkowa 4,1 m po wymianie głowicy: trzy świecące jądra w obręczach jak orbity komety, na słupie głośnik z czujnikiem.
    form(r, "baza", 0, 0, [(0, .26, .26, 0), (.12, .26, .26, 0), (.2, .15, .15, 0), (.7, .1, .1, 0), (.78, .14, .14, 0), (.84, .07, .07, 0)], NAVY, 10)
    rod(r, "slup", (0, .8, 0), (0, 3.7, 0), .06, NAVY, 10)
    pts = [(.063*cos(i*.8), .9+i*.1, .063*sin(i*.8)) for i in range(29)]
    wire(r, pts, .018, GOLD, 4)
    form(r, "modul", 0, 0, [(2.05, .07, .07, 0), (2.1, .12, .12, 0), (2.42, .12, .12, 0), (2.48, .07, .07, 0)], NAVY, 12)
    for y, m in ((2.15, VIOLET), (2.37, GOLD)):
        ring(r, 0, y, 0, .122, "y", .014, m, 14)
    for i in range(3):
        a = tau*i/3+.5
        c, s = cos(a), sin(a)
        wire(r, [(0, 3.2, 0), (.25*c, 3.12, .25*s), (.5*c, 3.2, .5*s), (.54*c, 3.36, .54*s)], .03, GOLD, 6)
        ball(r, "jadro", .54*c, 3.62, .54*s, .15, WHITE, 16, rows=10)
        wire(r, [((.54+.25*cos(t))*c, 3.62+.25*sin(t), (.54+.25*cos(t))*s) for t in (tau*j/18 for j in range(19))], .02, GOLD, 5)
        wire(r, [(.54*c+.25*cos(t), 3.62+.09*sin(t+a), .54*s+.25*sin(t)) for t in (tau*j/18 for j in range(19))], .011, VIOLET, 4)
    star(r, 0, 4.0, -.03, .03, .26, AMBER)


@model(7500, (.45, .25, 1))
def run29_cotton(r):
    # Samojezdny wózek z watą cukrową 1,7 × 1 m: uśmiech z diod na froncie, ramię kręci watę nad misą, koła z silnikami.
    box(r, "skrzynia", 0, .72, 0, 1.6, .7, .9, ROUND, .03)
    box(r, "blat", 0, 1.1, 0, 1.76, .06, 1.02, WALNUT, .01)
    box(r, "listwa_led", 0, 1.055, .505, 1.66, .025, .02, VIOLET)
    for k in SIDES:
        box(r, "naroznik", k*.79, .72, .42, .09, .74, .1, GOLD, .02)
        for z in (-.5, .5):
            x = k*.5
            rod(r, "kolo", (x, .3, z-.06), (x, .3, z+.06), .3, INK, 18)
            e = z+(.065 if z > 0 else -.065)
            rod(r, "piasta", (x, .3, z), (x, .3, e), .2, INK, 14)
            ring(r, x, .3, e, .17, "z", .018, VIOLET, 16)
            rod(r, "oska", (x, .3, z), (x, .3, e*1.03), .05, GOLD, 8)
    box(r, "ekran_rama", 0, .74, .455, 1.12, .54, .05, INK, .02)
    flat(r, SMILE, 0, .74, .483, .98, .49)
    for k in SIDES:
        rod(r, "czujnik", (k*.66, .9, .45), (k*.66, .9, .5), .055, INK, 10)
        rod(r, "soczewka", (k*.66, .9, .5), (k*.66, .9, .506), .032, BLUE, 8)
    form(r, "misa", -.3, 0, [(1.13, .2, .2, 0), (1.3, .38, .38, 0), (1.34, .38, .38, 0), (1.3, .3, .3, 0), (1.18, .1, .1, 0)], METAL, 16)
    ball(r, "klab", -.3, 1.36, 0, .22, VELVET, 10, sy=.5)
    # Ramię: trzy człony z przegubami, w chwytaku patyk z gotową porcją.
    arm = [(.62, 1.13, -.12), (.66, 1.72, -.22), (.12, 1.98, -.08), (-.22, 1.86, .04)]
    form(r, "cokol", .62, -.12, [(1.12, .15, .15, 0), (1.2, .13, .13, 0), (1.24, .08, .08, 0)], INK, 12)
    for (p, q), w in zip(zip(arm, arm[1:]), (.055, .045, .032)):
        rod(r, "czlon", p, q, w, CREAM, 8)
    for x, y, z in arm[1:3]:
        joint(r, (x, y, z-.07), (x, y, z+.07), .075, AMBER)
    for k in SIDES:
        wire(r, [arm[3], (-.24+k*.035, 1.8, .04), (-.25+k*.02, 1.73, .04)], .012, INK, 5)
    rod(r, "patyk", (-.24, 1.86, .04), (-.3, 1.4, .02), .012, LINEN, 5)
    for i, (dx, y, q) in enumerate(((0, 1.62, .17), (.09, 1.52, .13), (-.1, 1.52, .13), (-.02, 1.74, .1))):
        ball(r, "wata", -.27+dx, y, .03, q, (VELVET, CREAM)[i % 2], 8)
    for x, z, m in ((.28, .3, CREAM), (.5, .28, OCHRE), (.05, -.34, VELVET)):
        rod(r, "patyk", (x, 1.12, z), (x, 1.4, z), .012, LINEN, 5)
        for dx, dy, q in ((0, 1.5, .13), (.06, 1.6, .1), (-.05, 1.62, .1)):
            ball(r, "wata", x+dx, dy, z, q, m, 8)
    for x in (-.8, .8):
        for z in (-.44, .44):
            rod(r, "slupek", (x, 1.1, z), (x, 2.2, z), .025, GOLD, 6)
    n = 8
    for i in range(n):
        x0, x1 = -.95+1.9*i/n, -.95+1.9*(i+1)/n
        for k in SIDES:
            loft(r, "daszek", [[(x0, y-d, z), (x1, y-d, z), (x1, y1-d, z1), (x0, y1-d, z1)] for d in (.03, 0) for y, z, y1, z1 in ((2.15, k*.62, 2.55, 0),)], (VELVET, CREAM)[i % 2])


def bellows(r, pts, rad, mat=INK):
    """Karbowany przegub maskotki: pierścienie co kilka centymetrów na giętkiej rurze."""
    wire(r, pts, rad*.8, mat, 8)
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        for t in (.25, .75):
            c = (ax+(bx-ax)*t, ay+(by-ay)*t, az+(bz-az)*t)
            d = hypot(bx-ax, by-ay, bz-az) or 1
            u = [(q-p)/d*.022 for p, q in zip((ax, ay, az), (bx, by, bz))]
            rod(r, "karb", tuple(p-q for p, q in zip(c, u)), tuple(p+q for p, q in zip(c, u)), rad, mat, 10)


def mitten(r, x, y, z, k, up):
    ball(r, "rekawica", x, y, z, .12, CREAM, 12, rows=7)
    for i in range(3):
        a = (i-1)*.45
        rod(r, "palec", (x+.05*sin(a), y+up*.06, z), (x+.17*sin(a), y+up*.2*cos(a), z), .042, CREAM, 8)
    rod(r, "kciuk", (x-k*.06, y, z+.02), (x-k*.18, y+up*.05, z+.05), .036, CREAM, 8)
    ring(r, x, y-up*.1, z, .085, "y", .03, GOLD, 12, 5)


def star_antenna(r, x, y, z, tilt):
    """Kometa na sprężystej antenie; `tilt` przechyla ją na bok."""
    top = (x+tilt*.5, y+.34, z)
    wire(r, [(x, y, z), (x+tilt*.12, y+.18, z), top], .018, GOLD, 5)
    star(r, top[0], top[1]+.12, z-.03, z+.03, .16, AMBER)
    for i, m in enumerate((VIOLET, VIOLET)):
        wire(r, [(top[0]-.12-.1*t, top[1]+.13-.07*i+.03*t-.015*t*t, z) for t in range(4)], .014, m, 4)


@model(6500, (.35, .15, 1))
def run29_mascot(r):
    # Kometek, robot-maskotka 2,1 m: ekran zamiast twarzy, macha do gości, których nie ma.
    for k in SIDES:
        form(r, "but", k*.24, .06, [(0, .17, .26, 0), (.1, .18, .27, 0), (.2, .13, .18, -.03), (.24, .1, .1, -.05)], OCHRE, 14)
        bellows(r, [(k*.23, .22, 0), (k*.21, .4, 0), (k*.17, .58, 0)], .085)
    form(r, "brzuch", 0, 0, [(.52, .2, .18, 0), (.6, .34, .3, 0), (.8, .4, .36, 0), (1.0, .36, .32, 0), (1.18, .24, .21, 0), (1.22, .12, .12, 0)], VELVET, 18)
    ring(r, 0, .62, 0, .35, "y", .03, GOLD, 20, 5)
    star(r, 0, .86, .3, .39, .2, AMBER)
    for y in (1.04, 1.12):
        rod(r, "guzik", (0, y, .28-.6*(y-1.04)), (0, y, .33-.6*(y-1.04)), .03, GOLD, 8)
    ball(r, "glowa", 0, 1.58, 0, .42, CREAM, 18, sy=.94, sz=.92, rows=10)
    chunk(r, "wizjer", (0, 1.58, .3), (.66, .42, .2), (0, 0, 0), INK)
    flat(r, SMILE, 0, 1.58, .403, .6, .36)
    for k in SIDES:
        joint(r, (k*.37, 1.58, 0), (k*.45, 1.58, 0), .13, VIOLET, GOLD)
        ball(r, "bark", k*.33, 1.08, 0, .1, GOLD, 10, rows=6)
    star_antenna(r, 0, 1.94, 0, .1)
    bellows(r, [(.36, 1.08, 0), (.56, 1.2, .04), (.66, 1.42, .06), (.68, 1.6, .06)], .066)
    mitten(r, .69, 1.74, .06, 1, 1)
    bellows(r, [(-.36, 1.06, 0), (-.5, .9, .05), (-.52, .74, .14)], .066)
    mitten(r, -.53, .6, .18, -1, -1)


@model(6500, (.5, .3, 1))
def run29_mascot_broken(r):
    # Drugi Kometek siedzi zepsuty 1,5 m: głowa na bok, otwarty brzuch, ręka leży obok, na ekranie krzyżyk.
    for k in SIDES:
        bellows(r, [(k*.18, .26, .1), (k*.27, .2, .42), (k*.32, .15, .68)], .085)
        oval(r, "but", [(k*.33, .02, .8), (k*.34, .17, .8), (k*.35, .33, .78), (k*.35, .42, .76)], [(.14, .1), (.17, .12), (.16, .11), (.08, .06)], OCHRE, 12)
    form(r, "brzuch", 0, -.05, [(0, .3, .28, 0), (.1, .38, .34, 0), (.34, .4, .36, 0), (.56, .36, .32, -.02), (.74, .24, .21, -.04), (.78, .12, .12, -.04)], VELVET, 18)
    # Klapa serwisowa: wnęka z płytką, wyprute przewody.
    chunk(r, "wneka", (0, .4, .27), (.42, .34, .1), (0, 0, 0), INK)
    chunk(r, "klapa", (.36, .4, .42), (.03, .34, .34), (0, 24, 0), CREAM)
    for i in range(3):
        box(r, "plytka", -.11+.11*i, .47, .325, .08, .12, .02, (GREEN, INK, AMBER)[i])
    for i, m in enumerate((VIOLET, GOLD, INK, AMBER)):
        wire(r, [(-.14+.09*i, .32, .31), (-.16+.1*i, .2, .46), (-.2+.13*i, .03, .56+.05*(i % 2)), (-.24+.15*i, .02, .72)], .014, m, 5)
    t = radians(-24)
    c, q = cos(t), sin(t)

    def tip(x, y, z):
        return -.06+x*c-y*q, 1.1+x*q+y*c, .04+z
    loft(r, "glowa", [[tip(max(.01, .42*sin(b))*cos(a), -.4*cos(b), max(.01, .39*sin(b))*sin(a)) for a in (tau*i/18 for i in range(18))] for b in (pi*j/10 for j in range(11))], CREAM)
    loft(r, "wizjer", [[tip(u*.33, v*.21, z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (.2, .4)], INK)
    display(r, OOPS, [tip(u*.3, v*.18, .404) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for k in SIDES:
        rod(r, "ucho", tip(k*.37, 0, 0), tip(k*.45, 0, 0), .13, GOLD, 12)
        rod(r, "swiatlo", tip(k*.45, 0, 0), tip(k*.457, 0, 0), .08, INK if k > 0 else VIOLET, 10)
    wire(r, [tip(0, .38, 0), tip(-.06, .52, .02), tip(-.24, .58, .06), tip(-.36, .5, .1)], .018, GOLD, 5)
    sx, sy, sz = tip(-.42, .42, .1)
    star(r, sx, sy, sz-.03, sz+.03, .16, AMBER)
    bellows(r, [(-.34, .62, -.04), (-.52, .42, .04), (-.56, .2, .14)], .066)
    mitten(r, -.57, .12, .2, -1, 1)
    ball(r, "bark", .33, .62, -.05, .1, INK, 10, rows=6)
    for i in range(3):
        wire(r, [(.38, .62, -.05), (.46+.03*i, .6-.04*i, -.03+.03*i), (.5+.02*i, .48-.05*i, .0+.02*i)], .012, (AMBER, VIOLET, GOLD)[i], 4)
    bellows(r, [(.62, .08, .1), (.76, .08, .3), (.78, .08, .5)], .066)
    ball(r, "bark", .6, .1, .06, .09, GOLD, 10, rows=6)
    ball(r, "rekawica", .78, .11, .62, .12, CREAM, 12, sy=.8, rows=7)
    for i in range(3):
        rod(r, "palec", (.74+.05*i, .1, .68), (.66+.12*i, .07, .82), .042, CREAM, 8)


# ───────────── zaplecze techniczne i Kurogane ─────────────

@model(3500, (.5, .1, 1))
def run29_sentry(r):
    # Słupek nadzoru Kurogane 4,3 m dostawiony do płotu: głowica z niebieskim okiem, kamera, antena, skrzynka i kabel.
    box(r, "blok", 0, .16, 0, .56, .32, .46, INK, .03)
    for x in (-.2, .2):
        rod(r, "kotwa", (x, .3, .14), (x, .36, .14), .03, INK, 6)
    prism(r, "maszt", [(-.12, .1), (.12, .1), (.08, -.1), (-.08, -.1)], "y", .3, 3.5, INK)
    beam(r, "listwa_led", (0, 1.2, .105), (0, 2.7, .105), .025, .02, BLUE)
    box(r, "skrzynka", 0, .84, .16, .3, .46, .14, INK, .02)
    for i in range(3):
        rod(r, "dioda", (-.08+.08*i, .98, .23), (-.08+.08*i, .98, .24), .018, (BLUE, BLUE, BLUE)[i], 6)
    lettering(r, "KUROGANE", 0, .76, .232, .045, CREAM)
    loft(r, "glowica", [[(sx*w, y, z0+d*sz) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, d, z0 in ((3.4, .14, .12, 0), (3.52, .24, .2, .02), (3.86, .27, .22, .04), (4.0, .2, .16, 0))], INK)
    wire(r, [(-.262, 3.7, .06), (-.24, 3.7, .272), (.24, 3.7, .272), (.262, 3.7, .06)], .03, BLUE, 5)
    box(r, "daszek", 0, 4.02, .02, .5, .04, .44, INK, .01)
    rod(r, "antena", (.12, 4.0, -.06), (.12, 4.34, -.06), .012, INK, 5)
    beam(r, "ramie", (0, 3.1, .06), (0, 3.02, .4), .06, .06, INK)
    chunk(r, "kamera", (0, 2.98, .52), (.15, .14, .34), (18, 0, 0), CREAM)
    rod(r, "obiektyw", (0, 2.92, .68), (0, 2.905, .72), .05, INK, 10)
    rod(r, "soczewka", (0, 2.905, .72), (0, 2.903, .726), .032, BLUE, 8)
    wire(r, [(.1, .62, .12), (.2, .4, .16), (.27, .1, .2), (.32, .02, .1), (.5, .02, -.1)], .02, INK, 5)


@model(3500, (.5, .25, 1))
def run29_charger(r):
    # Stanowisko ładowania konia: pierścień indukcyjny r = 0,5 m, y 0…0,2, i słupek z ekranem oraz przewodem za ogonem (−Z).
    form(r, "podest", 0, 0, [(0, .52, .52, 0), (.13, .52, .52, 0), (.2, .46, .46, 0)], INK, 20)
    ring(r, 0, .08, 0, .522, "y", .022, VIOLET, 24)
    ring(r, 0, .2, 0, .3, "y", .012, AMBER, 20)
    for i in range(6):
        a = tau*(i+.5)/6
        box(r, "klamra", .47*cos(a), .16, .47*sin(a), .09, .06, .09, GOLD, .01)
    prism(r, "slupek", [(-.17, -.6), (.17, -.6), (.13, -.82), (-.13, -.82)], "y", 0, 1.5, INK)
    prism(r, "czolo", [(-.13, -.6), (.13, -.6), (.12, -.575), (-.12, -.575)], "y", .5, 1.42, CREAM)
    for i in range(6):
        box(r, "poziom", 0, .62+.085*i, -.572, .16, .05, .012, GREEN if i < 4 else INK)
    ring(r, 0, 1.27, -.572, .075, "z", .013, VIOLET, 14)
    wire(r, [(.15, 1.1, -.7), (.36, .92, -.62), (.4, .5, -.5), (.3, .24, -.36), (.16, .21, -.2)], .026, INK, 6)
    box(r, "daszek", 0, 1.52, -.71, .42, .04, .3, GOLD, .01)


@model(5000, (.45, .25, 1))
def run29_battery(r):
    # Bank baterii 2,4 × 2,1 × 0,86 m, przód +Z: dwanaście modułów ze wskaźnikami, szyny prądowe i zadaszenie.
    box(r, "rama", 0, .1, 0, 2.4, .2, .86, METAL, .02)
    box(r, "tyl", 0, 1.05, -.38, 2.36, 1.8, .06, INK)
    for x in (-1.17, -.39, .39, 1.17):
        box(r, "slupek", x, 1.05, .0, .07, 1.8, .82, INK)
    for c in range(3):
        for j in range(4):
            x, y = (c-1)*.78, .4+j*.43
            box(r, "modul", x, y, .02, .66, .37, .72, (CREAM, OCHRE)[(c*2+j) % 5 == 3], .03)
            box(r, "panel", x-.06, y+.03, .385, .4, .2, .02, INK, .008)
            level = (4, 3, 4, 2, 4, 1, 3, 4, 4, 2, 4, 3)[c*4+j]
            for i in range(4):
                box(r, "wskaznik", x-.2+.095*i, y+.03, .4, .07, .13, .014, (AMBER if level < 3 else GREEN) if i < level else METAL)
            chunk(r, "uchwyt", (x+.24, y, .41), (.05, .22, .05), (0, 0, 0), INK)
    for i, m in enumerate((AMBER, VIOLET, BLUE)):
        wire(r, [(-1.0+.78*i, 1.86, .1+.08*i), (-.9+.78*i, 1.94, .1+.08*i), (1.0, 1.94-.03*i, -.1+.12*i), (1.27, 1.7, -.1+.12*i), (1.28, .1, -.1+.12*i)], .03, INK, 6)
        ring(r, -1.0+.78*i, 1.89, .1+.08*i, .05, "y", .014, m, 10)
    loft(r, "zadaszenie", [[(x, 2.02+.12*(z+.5)-d, z) for x, z in ((-1.3, -.5), (1.3, -.5), (1.3, .56), (-1.3, .56))] for d in (.05, 0)], INK)
    chunk(r, "tabliczka", (.72, .1, .436), (.6, .13, .01), (0, 0, 0), OCHRE)
    lettering(r, "PARK MA ŻYĆ", .72, .075, .444, .055, INK)


@model(2200, (.5, -.1, 1))
def run29_parasol(r):
    # Parasol strefy jedzenia r = 1,4 m, 1,0…2,95 m: osiem klinów, pierścień świetlny pod spodem, panel słoneczny na szczycie.
    rod(r, "maszt", (0, .9, 0), (0, 2.85, 0), .03, GOLD, 8)
    n = 8
    for i in range(n):
        a0, a1, c = tau*i/n, tau*(i+1)/n, tau*(i+.5)/n
        m = (VELVET, CREAM)[i % 2]
        for (q0, y0), (q1, y1) in zip([(1.4, 2.36), (.75, 2.66)], [(.75, 2.66), (.1, 2.84)]):
            quad = [(q0*cos(a0), y0, q0*sin(a0)), (q0*cos(a1), y0, q0*sin(a1)), (q1*cos(a1), y1, q1*sin(a1)), (q1*cos(a0), y1, q1*sin(a0))]
            loft(r, "klin", [[(x, y-.03, z) for x, y, z in quad], quad], m)
        loft(r, "falbana", [[(q*1.4*cos(a0), 2.35, q*1.4*sin(a0)), (q*1.4*cos(a1), 2.35, q*1.4*sin(a1)), (q*1.36*cos(c), 2.2, q*1.36*sin(c))] for q in (.985, 1.0)], m)
        rod(r, "zebro", (.05*cos(a0), 2.5, .05*sin(a0)), (1.36*cos(a0), 2.33, 1.36*sin(a0)), .014, GOLD, 5)
    ring(r, 0, 2.4, 0, .62, "y", .026, WHITE, 24, 6)
    form(r, "zwornik", 0, 0, [(2.8, .16, .16, 0), (2.86, .2, .2, 0), (2.9, .06, .06, 0)], INK, 8)
    ball(r, "kula", 0, 2.94, 0, .05, AMBER, 8)


@model(2600, (.4, .15, 1))
def run29_photo(r):
    # Plansza do zdjęć 2,4 × 2,1 m z otworami na twarze; malowidło jako dekal na froncie (+Z, z 0,06).
    for x0, x1, y0, y1 in ((-1.2, -.62, .1, 2.1), (-.28, .28, .1, 2.1), (.62, 1.2, .1, 2.1), (-.62, -.28, .1, 1.45), (.28, .62, .1, 1.45), (-.62, -.28, 1.85, 2.1), (.28, .62, 1.85, 2.1)):
        box(r, "plyta", (x0+x1)/2, (y0+y1)/2, 0, x1-x0, y1-y0, .08, NAVY)
    for y in (.1, 2.1):
        box(r, "rama", 0, y, 0, 2.5, .09, .14, GOLD)
    for x in (-1.22, 1.22):
        box(r, "rama", x, 1.05, 0, .09, 2.1, .14, GOLD)
        beam(r, "noga", (x, .02, .4), (x, .9, 0), .06, .06, WALNUT)
        beam(r, "noga", (x, .02, -.5), (x, 1.2, 0), .06, .06, WALNUT)
    for x in (-.45, .45):
        wire(r, [(x+.18*cos(a), 1.65+.21*sin(a), .05) for a in (tau*i/16 for i in range(17))], .025, GOLD, 5)


@model(3000, (.5, .3, 1))
def run29_bin(r):
    # Kosz na śmieci: żaba z otwartym pyskiem, 1,1 m, przód +Z.
    form(r, "brzuch", 0, 0, [(0, .3, .3, 0), (.1, .4, .38, 0), (.45, .46, .44, 0), (.7, .42, .4, 0)], EMER, 16)
    form(r, "pas", 0, 0, [(.2, .44, .42, 0), (.3, .465, .445, 0)], OCHRE, 16)
    loft(r, "warga", [[(.42*cos(a), .7, .4*sin(a)) for a in (tau*i/16 for i in range(16))], [(.44*cos(a), .78, .42*sin(a)) for a in (tau*i/16 for i in range(16))]], CREAM)
    form(r, "gardlo", 0, 0, [(.785, .36, .34, 0), (.79, .02, .02, 0)], INK, 16)
    loft(r, "leb", [[(.44*cos(a), .8+.26*max(0, -sin(a)), -.05+.4*sin(a)) for a in (pi+pi*i/10 for i in range(11))], [(.36*cos(a), 1.02+.12*max(0, -sin(a)), -.12+.34*sin(a)) for a in (pi+pi*i/10 for i in range(11))]], EMER)
    form(r, "czubek", 0, -.18, [(.95, .4, .24, 0), (1.06, .32, .2, 0), (1.12, .1, .08, 0)], EMER, 14)
    for k in SIDES:
        ball(r, "oko", k*.22, 1.12, -.04, .12, LINEN, 10)
        ball(r, "zrenica", k*.22, 1.13, .06, .05, INK, 8)
        ball(r, "lapa", k*.34, .06, .3, .12, EMER, 8, sy=.5)


@model(7000, (.5, .25, 1))
def run29_tent(r):
    # Namiot cyrkowy r = 4,6 m, wysokość 7,8 m, zasznurowane wejście od +Z.
    n = 24
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        m = (VELVET, CREAM)[i % 2]
        prof = [(4.5, 0), (4.6, 2.6), (2.6, 4.2), (1.0, 5.9), (.12, 7.0)]
        for (q0, y0), (q1, y1) in zip(prof, prof[1:]):
            quad = [(q0*cos(a0), y0, q0*sin(a0)), (q0*cos(a1), y0, q0*sin(a1)), (q1*cos(a1), y1, q1*sin(a1)), (q1*cos(a0), y1, q1*sin(a0))]
            loft(r, "plotno", [quad, [(x*.98, y, z*.98) for x, y, z in quad]], m)
        c = (a0+a1)/2
        loft(r, "zabek", [[(4.66*cos(a0), 2.62, 4.66*sin(a0)), (4.66*cos(a1), 2.62, 4.66*sin(a1)), (4.72*cos(c), 2.15, 4.72*sin(c))], [(4.62*cos(a0), 2.62, 4.62*sin(a0)), (4.62*cos(a1), 2.62, 4.62*sin(a1)), (4.68*cos(c), 2.15, 4.68*sin(c))]], (CREAM, VELVET)[i % 2])
        if i % 2:
            bulb(r, 4.72*cos(a0), 2.66, 4.72*sin(a0), AMBER, .08)
            wire(r, [(4.62*cos(a0), 2.6, 4.62*sin(a0)), (5.5*cos(a0), .05, 5.5*sin(a0))], .015, LINEN, 4)
    rod(r, "maszt", (0, 6.9, 0), (0, 7.6, 0), .06, GOLD, 8)
    blanket(r, "flaga", [[(.05+.2*j, 7.55-.02*j+.03*sin(j*1.6), .06*sin(j*1.4)), (.05+.2*j, 7.15+.03*j+.03*sin(j*1.6), .06*sin(j*1.4))] for j in range(6)], OCHRE, .015)
    for k in SIDES:
        blanket(r, "poly", [[(k*(.06+.42*t/5), 2.5-t*.5, 4.5+.03*sin(j*2.2)+.02*j) for j in (0, 1)] for t in range(6)], NAVY, .02)
    for i in range(5):
        rod(r, "sznur", (-.14-.05*i, 2.2-.4*i, 4.56), (.14+.05*i, 2.0-.4*i, 4.56), .018, GOLD, 5)


@model(5000, (.5, .25, 1))
def run29_control(r):
    # Budka operatora 1,9 × 1,9 × 2,9 m: szyby z trzech stron, pulpit z dźwigniami.
    box(r, "podstawa", 0, .1, 0, 1.96, .2, 1.96, WALNUT, .02)
    for x, z, w, d in ((0, .92, 1.8, .08), (-.92, 0, .08, 1.8), (.92, 0, .08, 1.8)):
        box(r, "scianka", x, .65, z, w, .9, d, ROUND)
        box(r, "szyba", x, 1.7, z, w-.1, 1.15, .03 if d < 1 else d-.1, GLASS) if d < 1 else box(r, "szyba", x, 1.7, z, .03, 1.15, d-.1, GLASS)
    box(r, "tyl", 0, 1.25, -.92, 1.8, 2.1, .08, BOARDS)
    for x in (-.92, .92):
        for z in (-.92, .92):
            box(r, "slupek", x, 1.3, z, .12, 2.2, .12, GOLD)
    ring = [(-1.18, -1.18), (1.18, -1.18), (1.18, 1.18), (-1.18, 1.18)]
    loft(r, "dach", [[(x*q, y, z*q) for x, z in ring] for y, q in ((2.38, 1), (2.48, 1), (2.8, .5), (3.05, .08))], VELVET)
    wire(r, [(x, 2.43, z) for x, z in ring+ring[:1]], .045, GOLD, 6)
    star(r, 0, 3.2, -.03, .03, .22, AMBER)
    for i in range(5):
        bulb(r, -.96+i*.48, 2.36, 1.19, (AMBER, WHITE)[i % 2], .055)
    box(r, "pulpit", 0, 1.0, .62, 1.6, .1, .5, METAL, .02)
    for i, m in enumerate((AMBER, GREEN, VIOLET, WHITE)):
        rod(r, "guzik", (-.6+i*.18, 1.05, .6), (-.6+i*.18, 1.08, .6), .045, m, 8)
    for x in (.25, .5):
        rod(r, "dzwignia", (x, 1.05, .62), (x, 1.4, .5), .022, METAL, 6)
        ball(r, "galka", x, 1.43, .49, .05, OCHRE, 8)
    for x, m in ((-.42, VIOLET), (.42, BLUE)):
        chunk(r, "monitor", (x, 1.62, .66), (.6, .38, .04), (-8, 0, 0), INK)
        for i in range(5):
            chunk(r, "wykres", (x-.2+.1*i, 1.52+.02*(i*3 % 4), .632), (.06, .1+.04*(i*3 % 4), .012), (-8, 0, 0), m)
        rod(r, "wysiegnik", (x, 1.05, .74), (x, 1.5, .7), .02, METAL, 6)
    rod(r, "maszt", (.7, 2.6, -.7), (.7, 3.35, -.7), .025, METAL, 6)
    form(r, "czujka", .7, -.7, [(3.3, .1, .1, 0), (3.36, .14, .14, 0), (3.5, .14, .14, 0), (3.56, .08, .08, 0)], INK, 12)
    wire(r, ringpts(.7, 3.43, -.7, .142, n=14), .02, VIOLET, 4)
    rod(r, "lampa", (0, 2.3, 0), (0, 2.36, 0), .25, WHITE, 12)


def facade(kind):
    def build(r):
        # Moduł ściany budynku 3 × 4,2 m, front +Z, tył w z = 0, głębokość 0,16 m.
        box(r, "plyta", 0, 2.1, .03, 3, 4.2, .06, BOARDS)
        box(r, "cokol", 0, .25, .09, 3, .5, .12, WALNUT)
        box(r, "gzyms", 0, 4.05, .11, 3, .3, .16, ROUND)
        for x in (-1.45, 1.45):
            box(r, "lizena", x, 2.1, .09, .1, 4.2, .12, GOLD)
        for i in range(6):
            bulb(r, -1.25+i*.5, 3.82, .14, (AMBER, WHITE)[i % 2], .06)
        if kind == "window":
            box(r, "szyba", 0, 2.2, .075, 1.5, 1.4, .02, AMBER)
            for x in (-.8, 0, .8):
                box(r, "rama", x, 2.2, .1, .1, 1.6, .08, CREAM)
            for y in (1.45, 2.2, 2.95):
                box(r, "rama", 0, y, .1, 1.7, .1, .08, CREAM)
            for k, a in ((-1, 0), (1, 1)):
                chunk(r, "deska", (.1*k, 2.0+.55*a, .15), (1.8, .17, .03), (0, 0, 8*k), WALNUT)
        elif kind == "arch":
            prism(r, "wneka", [(-.95, .7), (.95, .7), (.95, 2.4)]+[(.95*cos(a), 2.4+.8*sin(a)) for a in (pi*i/12 for i in range(1, 12))]+[(-.95, 2.4)], "z", .06, .09, STRIPES)
            wire(r, [(-.95, .7, .1), (-.95, 2.4, .1)]+[(-.95*cos(a), 2.4+.8*sin(a), .1) for a in (pi*i/12 for i in range(1, 12))]+[(.95, 2.4, .1), (.95, .7, .1)], .04, GOLD, 6)
            star(r, 0, 1.85, .09, .13, .5, OCHRE)
        else:
            # Skrzynka zasilania dołożona po latach: peszel wzdłuż desek i trzy diody.
            box(r, "skrzynka", .72, 1.55, .12, .46, .66, .14, METAL, .02)
            box(r, "okienko", .72, 1.68, .195, .3, .16, .012, INK)
            for i, m in enumerate((AMBER, AMBER, AMBER)):
                rod(r, "dioda", (.62+.1*i, 1.68, .2), (.62+.1*i, 1.68, .207), .025, m, 6)
            for i in range(3):
                x = .6+.12*i
                wire(r, [(x, 1.88, .11), (x, 2.5+.16*i, .1), (x-.12, 2.62+.16*i, .1), (-1.4, 2.62+.16*i, .1)], .022, INK, 5)
            for x in (-1.0, -.3):
                box(r, "obejma", x, 2.78, .1, .07, .44, .05, METAL)
    return build


for _n, _k in (("run29_facade", "plain"), ("run29_facade_window", "window"), ("run29_facade_arch", "arch")):
    _b = facade(_k)
    _b.__name__ = _n
    model(2600, (.4, .1, 1))(_b)


main("run29")
