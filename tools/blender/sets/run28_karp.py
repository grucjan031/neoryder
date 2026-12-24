"""run28 „Złoty Karp”: parowiec-kasyno (koło łopatkowe, dziób z karpiem, ruletka, automaty, siłownia).
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run28_karp.py -- [--only run28_carp] [--no-preview]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

GOLD, BRASS, CREAM, NAVY, FELT = "mat_run28_gold", "mat_vlt_brass", "mat_mtr_white", "mat_mtr_navy", "mat_run28_felt"
VELVET, INK, WALNUT, HULL, DECK = "mat_blk_violet", "mat_vlt_dark", "mat_res_dark_walnut", "mat_run28_hull", "mat_run28_deck"
WALL, EMER, NERO, MIRROR = "mat_run28_wall", "mat_vlt_emerald", "mat_res_nero_marble", "mat_dc_mirror_tiles"
LINEN = "mat_blk_white"
GOLD_LIGHT = AMBER
H = 3.6
# Kolejność pól prawdziwego koła; 41 na nim nie ma, a mimo to właśnie wypadło (tyle lat ma właściciel statku).
WHEEL = "0 32 15 19 4 21 2 25 17 34 6 27 13 36 11 30 8 23 10 5 24 16 33 1 20 14 31 9 22 18 29 7 28 12 35 3 26".split()


def letters(r, words, x, y, z, size, mat, yaw=0, tilt=0):
    """Napis licem ku +Z obróconym o `yaw` (oś Y); `tilt` odchyla górę liter do tyłu, pi/2 kładzie je na płask."""
    obj = lettering(r, words, x, y, z, size, mat)
    obj.rotation_euler = (pi/2-tilt, 0, yaw)
    return obj


def sheet(r, name, rows, mat):
    """Ekran z teksturą na wygiętej siatce: wiersze od góry, punkty od lewej patrząc na lico."""
    import bmesh
    m, n = len(rows), len(rows[0])
    bm = bmesh.new()
    vs = [[bm.verts.new(ba._city_point(p)) for p in row] for row in rows]
    uv = bm.loops.layers.uv.new("UVMap")
    for i in range(m-1):
        for j in range(n-1):
            face = bm.faces.new((vs[i+1][j], vs[i+1][j+1], vs[i][j+1], vs[i][j]))
            for loop, (a, b) in zip(face.loops, ((i+1, j), (i+1, j+1), (i, j+1), (i, j))):
                loop[uv].uv = b/(n-1), 1-a/(m-1)
    return ba.mesh_object(name, bm, mat, parent=r)


def display(r, x, y, z, w, h, art, back=False, lean=0, rim=GOLD, deep=.05):
    """Ekran w obudowie; `back` odwraca lico ku −Z, `lean` odchyla górę do tyłu (radiany)."""
    s = -1 if back else 1

    def at(u, v, d):
        return (x+s*u, y+v*cos(lean)+d*sin(lean), z+s*(d*cos(lean)-v*sin(lean)))
    for grow, d0, d1, m in ((.05, -deep, -.004, rim), (.03, -deep*.6, .004, INK)):
        a, b = w/2+grow, h/2+grow
        loft(r, "obudowa", [[at(u, v, d) for u, v in ((-a, -b), (a, -b), (a, b), (-a, b))] for d in (d0, d1)], m)
    sheet(r, "ekran", [[at(u, v, .009) for u in (-w/2, w/2)] for v in (h/2, -h/2)], art)


def joint(r, p, axis, rad, width, light=AMBER, mat=GOLD):
    """Przegub robota: mosiężny bęben ze świecącą obręczą z obu stron."""
    x, y, z = p
    d = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis]

    def off(t):
        return (x+d[0]*t, y+d[1]*t, z+d[2]*t)
    rod(r, "przegub", off(-width/2), off(width/2), rad, mat, 14)
    for s in SIDES:
        rod(r, "obrecz_led", off(s*width/2), off(s*(width/2+.006)), rad*.72, light, 14)
        rod(r, "czop", off(s*(width/2+.004)), off(s*(width/2+.014)), rad*.45, INK, 10)


def limb(r, a, b, w0, w1, mat=EMER, trim=GOLD):
    """Zwężająca się osłona ramienia z opaskami przy końcach i przewodem pod spodem."""
    d = [q-p for p, q in zip(a, b)]
    n = hypot(*d)
    for t0, t1, q0, q1, m in ((.1, .9, w0, w1, mat), (.13, .19, w0*1.12, w0*1.12, trim), (.81, .87, w1*1.14, w1*1.14, trim)):
        p, q = ([a[i]+d[i]*t for i in range(3)] for t in (t0, t1))
        ba._city_rod(r, "ramie", tuple(p), tuple(q), q0, m, 10, q1)
    rod(r, "rdzen", a, b, min(w0, w1)*.45, INK, 8)
    sag = .12*n
    wire(r, [(a[0], a[1]-w0*.6, a[2]), (a[0]+d[0]*.5, a[1]+d[1]*.5-w0-sag*.35, a[2]+d[2]*.5), (b[0], b[1]-w1*.6, b[2])], .009, INK, 5)


def bow_half(x):
    """Połowa szerokości pokładu dziobowego; x od 0 (burta prosta) do 15 (stewa)."""
    return 12.5*max(0, 1-(x/15)**2)**.8


@model(9000, (1, .5, .9))
def run28_bow(r):
    # Dziób: x 0…15, oś z = 0; pokład w y = 0, nadburcie 1,05 m, burty do −2,6 m z odchyleniem.
    xs = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13, 13.8, 14.4, 14.8]
    pts = [(x, bow_half(x)) for x in xs]
    prism(r, "poklad", [(x, w-.05) for x, w in pts]+[(x, -w+.05) for x, w in reversed(pts)], "y", -.12, 0, DECK)
    for k in SIDES:
        for (x0, w0), (x1, w1) in zip(pts, pts[1:]+[(15, 0)]):
            low0, low1 = w0*.93, w1*.93
            in0, in1 = x0*.985, x1*.985
            loft(r, "burta", [
                [(in0, -2.6, k*low0), (in1, -2.6, k*low1), (in1, -2.6, k*(low1-.12)), (in0, -2.6, k*(low0-.12))],
                [(x0, -.1, k*w0), (x1, -.1, k*w1), (x1, -.1, k*(w1-.12)), (x0, -.1, k*(w0-.12))],
                [(x0, 1.0, k*(w0+.06)), (x1, 1.0, k*(w1+.06)), (x1, 1.0, k*(w1-.06)), (x0, 1.0, k*(w0-.06))],
            ], HULL)
            beam(r, "porecz", (x0, 1.05, k*w0), (x1, 1.05, k*w1), .2, .1, WALNUT)
            beam(r, "odbojnica", (x0, -.32, k*(w0+.05)), (x1, -.32, k*(w1+.05)), .12, .2, GOLD)
            beam(r, "led", (x0, .965, k*(w0-.085)), (x1, .965, k*(w1-.085)), .03, .035, VIOLET)
            beam(r, "led_burta", (x0, -.62, k*(w0*.995+.02)), (x1, -.62, k*(w1*.995+.02)), .03, .045, VIOLET)
            beam(r, "pas", (x0*.992, -1.5, k*w0*.968), (x1*.992, -1.5, k*w1*.968), .1, .28, NAVY)
            n = max(1, round(hypot(x1-x0, w1-w0)/1.2))
            for i in range(n):
                t = (i+.5)/n
                x, z = x0+(x1-x0)*t, w0+(w1-w0)*t
                box(r, "wrega", x, .5, k*(z-.14), .1, 1.0, .12, CREAM)
    rod(r, "stewa", (14.9, -2.6, 0), (15.05, 1.6, 0), .16, GOLD, 8)
    beam(r, "bukszpryt", (13.4, 1.1, 0), (17.4, 2.5, 0), .3, .3, WALNUT)
    for t in (.25, .55, .85):
        p = (13.4+4*t, 1.1+1.4*t, 0)
        rod(r, "obrecz", (p[0]-.05, p[1]-.02, 0), (p[0]+.05, p[1]+.02, 0), .24, GOLD, 12)


def fish_section(t):
    """Obrys ciała karpia: (połowa wysokości, połowa szerokości) dla t od pyska (0) do nasady ogona (1)."""
    keys = [(0, .1, .08), (.06, .26, .19), (.16, .46, .33), (.3, .64, .42), (.45, .66, .41), (.62, .5, .3), (.8, .3, .17), (1, .19, .08)]
    for (a, h0, w0), (b, h1, w1) in zip(keys, keys[1:]):
        if t <= b:
            f = (t-a)/(b-a)
            f = f*f*(3-2*f)
            return h0+(h1-h0)*f, w0+(w1-w0)*f
    return keys[-1][1:]


@model(16000, (.9, .1, .7))
def run28_carp(r):
    # Galion: karp w skoku, 4,4 m, pysk ku +Z i w górę; łuski jako zachodzące tarczki.
    n = 16

    def spine(t):
        a = -.5+1.75*t
        return (0, 1.55+1.7*cos(a*1.25)-1.45*(1-cos(a*.6)), 1.9-4.0*t)

    def frame(t):
        p, q = spine(max(0, t-.01)), spine(min(1, t+.01))
        d = hypot(q[1]-p[1], q[2]-p[2])
        ty, tz = (q[1]-p[1])/d, (q[2]-p[2])/d
        return spine(t), (0, -tz, ty)
    rings = []
    for i in range(n+1):
        t = i/n
        c, up = frame(t)
        h, w = fish_section(t)
        rings.append([(w*cos(a)*(1-.12*sin(a)), c[1]+up[1]*h*sin(a), c[2]+up[2]*h*sin(a)) for a in (tau*j/14 for j in range(14))])
    loft(r, "cialo", rings, GOLD)
    for row in range(10):
        t = .24+row*.074
        c, up = frame(t)
        c2, _ = frame(min(1, t+.07))
        h, w = fish_section(t)
        for k in SIDES:
            for j in range(5):
                a = -.85+j*.42+(.21 if row % 2 else 0)
                y = h*sin(a)*1.02
                x = k*w*cos(a)*1.03
                p = (x, c[1]+up[1]*y, c[2]+up[2]*y)
                s = .19*(1-.45*t)+.02
                d = (c2[1]-c[1], c2[2]-c[2])
                m = hypot(*d) or 1
                d = (d[0]/m, d[1]/m)
                pts = []
                for v, u in ((-.5, .55), (-.5, -.55), (.2, -.62), (.62, -.3), (.75, 0), (.62, .3), (.2, .62)):
                    lift = .03 if v < 0 else .055
                    pts.append((p[0]+k*lift, p[1]+up[1]*u*s*1.5+d[0]*v*s*1.7, p[2]+up[2]*u*s*1.5+d[1]*v*s*1.7))
                loft(r, "luska", [[(x-k*.05, y, z) for x, y, z in pts], pts], BRASS if (row+j) % 3 else GOLD)
    # Głowa: skrzela, oczy, wąsy, pysk.
    c, up = frame(.22)
    h, w = fish_section(.22)
    for k in SIDES:
        wire(r, [(k*w*1.02*cos(a), c[1]+up[1]*h*sin(a)*.95, c[2]+up[2]*h*sin(a)*.95) for a in (-.95+i*.24 for i in range(9))], .035, BRASS, 6)
        e, eup = frame(.09)
        rod(r, "oko", (k*.22, e[1]+.1, e[2]), (k*.33, e[1]+.12, e[2]), .1, INK, 12)
        rod(r, "zrenica", (k*.32, e[1]+.12, e[2]), (k*.35, e[1]+.125, e[2]), .062, AMBER, 12)
        m0 = spine(.02)
        wire(r, [(k*.1, m0[1]-.05, m0[2]), (k*.3, m0[1]-.2, m0[2]+.22), (k*.42, m0[1]-.42, m0[2]+.2), (k*.5, m0[1]-.5, m0[2]+.05)], .018, BRASS, 5)
        # Płetwy piersiowe i brzuszne: wachlarze z żebrami.
        for t0, size, drop in ((.27, .95, -.35), (.6, .6, -.3)):
            f, fup = frame(t0)
            hh, ww = fish_section(t0)
            root = (k*ww*.8, f[1]-hh*.45, f[2])
            tips = []
            for i in range(6):
                a = -.2+i*.26
                tips.append((root[0]+k*size*.62*cos(a*.5), root[1]+drop*size*.7-size*.25*sin(a), root[2]-size*(.15+.17*i)))
            blanket(r, "pletwa", [[root, tip] for tip in tips], VELVET, .03)
            for tip in tips:
                wire(r, [root, tip], .02, GOLD, 5)
    # Płetwa grzbietowa.
    rows = []
    for i in range(9):
        t = .3+i*.055
        c, up = frame(t)
        h, _ = fish_section(t)
        top = h+.5*(1-(i/8)**1.4)+.08
        rows.append([(0, c[1]+up[1]*h*.9, c[2]+up[2]*h*.9), (0, c[1]+up[1]*top, c[2]+up[2]*top-.12)])
        wire(r, rows[-1], .02, GOLD, 5)
    blanket(r, "grzbietowa", [[(x-.015, y, z) for x, y, z in row] for row in rows], VELVET, .03)
    # Ogon: dwa płaty.
    c, up = frame(1)
    for s in SIDES:
        rows = []
        for i in range(6):
            f = i/5
            tip = (0, c[1]+s*(.25+.95*(1-f)**.9)+.25, c[2]-.55-.75*(1-f*.55))
            rows.append([(0, c[1]+s*.1*(1-f), c[2]), tip])
            wire(r, rows[-1], .024, GOLD, 5)
        blanket(r, "ogon", rows, VELVET, .035)


@model(15000, (.9, .25, 1))
def run28_paddle(r):
    # Koło łopatkowe: oś wzdłuż Z w początku układu, promień 3,9 m, szerokość 12 m.
    rod(r, "wal", (0, 0, -6.6), (0, 0, 6.6), .22, BRASS, 14)
    n = 14
    for z in (-5.8, -1.95, 1.95, 5.8):
        rod(r, "piasta", (0, 0, z-.18), (0, 0, z+.18), .6, GOLD, 18)
        for q, w in ((3.5, .09), (2.2, .06)):
            wire(r, ringpts(0, 0, z, q, "z", 42), w, CREAM, 6)
        if abs(z) > 3:
            s = 1 if z > 0 else -1
            wire(r, ringpts(0, 0, z+s*.1, 3.5, "z", 42), .032, VIOLET, 5)
            wire(r, ringpts(0, 0, z+s*.2, .47, "z", 20), .03, AMBER, 5)
        for i in range(n):
            a = tau*i/n
            beam(r, "szprycha", (.5*cos(a), .5*sin(a), z), (3.75*cos(a), 3.75*sin(a), z), .1, .16, CREAM, up=(0, 0, 1))
            b = a+tau/n
            beam(r, "zastrzal", (2.2*cos(a), 2.2*sin(a), z), (3.5*cos(b), 3.5*sin(b), z), .05, .06, GOLD, up=(0, 0, 1))
    for i in range(n):
        a = tau*i/n
        for u, m in ((3.62, EMER), (3.18, EMER)):
            p = (u*cos(a), u*sin(a))
            loft(r, "lopatka", [[(p[0]+cos(a)*sx*.2-sin(a)*sy*.035, p[1]+sin(a)*sx*.2+cos(a)*sy*.035, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (-6.1, 6.1)], m)


@model(8000, (-.9, .3, 1))
def run28_paddle_frame(r):
    # Ramy koła: od rufy (x = 4,4) do osi, łuk osłony z napędem i lampkami; pochylone zastrzały do wody.
    for z in (-6.9, 6.9):
        beam(r, "ramie", (4.6, .55, z), (-.6, .1, z), .34, .5, HULL)
        beam(r, "ramie_dol", (4.6, -1.6, z), (-.3, -.2, z), .22, .3, CREAM)
        rod(r, "lozysko", (0, 0, z-.25), (0, 0, z+.25), .5, GOLD, 16)
        # Prądnica rzeczna dołożona do łożyska: uzwojenie, pierścień stanu i gruby kabel do rufy.
        s = 1 if z > 0 else -1
        rod(r, "pradnica", (0, 0, z+s*.25), (0, 0, z+s*.62), .66, INK, 20)
        for i in range(12):
            a = tau*i/12
            beam(r, "uzwojenie", (.62*cos(a), .62*sin(a), z+s*.3), (.62*cos(a), .62*sin(a), z+s*.58), .15, .1, BRASS, up=(cos(a), sin(a), 0))
        wire(r, ringpts(0, 0, z+s*.63, .5, "z", 28), .03, VIOLET, 6)
        rod(r, "pokrywa", (0, 0, z+s*.6), (0, 0, z+s*.68), .3, EMER, 16)
        wire(r, [(.4, .45, z+s*.45), (1.2, .85, z+s*.4), (2.6, .75, z+s*.3), (4.4, .85, z+s*.1)], .06, INK, 7)
        arc_pts = ringpts(0, 0, z, 4.25, "z", 20, .1, pi*.78)
        wire(r, arc_pts, .13, HULL, 8)
        for i, p in enumerate(arc_pts):
            if i % 2 == 0:
                form(r, "zarowka", p[0], p[2], [(p[1]+.1, .04, .04, 0), (p[1]+.18, .085, .085, 0), (p[1]+.27, .03, .03, 0)], AMBER, 8)
        for i in (4, 10, 16):
            wire(r, [arc_pts[i], (0, 0, z)], .06, CREAM, 6)
    for a in (.35, .75, 1.15, 1.55, 1.95, 2.35):
        rod(r, "belka", (4.25*cos(a), 4.25*sin(a), -6.9), (4.25*cos(a), 4.25*sin(a), 6.9), .07, CREAM, 6)


@model(3000, (.5, .2, 1))
def run28_funnel(r):
    # Komin 6,4 m z ażurową koroną, bandą i naciągami.
    form(r, "podstawa", 0, 0, [(0, 1.5, 1.5, 0), (.25, 1.5, 1.5, 0), (.4, 1.2, 1.2, 0), (.55, 1.12, 1.12, 0)], HULL, 24)
    form(r, "rura", 0, 0, [(.5, 1.08, 1.08, 0), (4.0, 1.0, 1.0, 0)], CREAM, 24)
    form(r, "banda", 0, 0, [(3.0, 1.06, 1.06, 0), (3.9, 1.04, 1.04, 0)], EMER, 24)
    form(r, "gora", 0, 0, [(4.0, 1.0, 1.0, 0), (5.7, .96, .96, 0)], INK, 24)
    for y in (2.98, 3.92, 5.7):
        wire(r, ringpts(0, y, 0, 1.08, n=28), .05, GOLD, 6)
    wire(r, ringpts(0, 5.45, 0, 1.03, n=28), .035, AMBER, 6)
    for i in range(16):
        a = tau*i/16
        c, s = cos(a), sin(a)
        loft(r, "korona", [[(q*c-w*s, y, q*s+w*c) for w, q in ((-.17, 1.0), (.17, 1.0), (.17, .96), (-.17, .96))] for y in (5.7, 6.05)]
             + [[(1.25*c-w*s, 6.45, 1.25*s+w*c) for w in (-.03, .03, .03, -.03)]], GOLD)
    for i in range(4):
        a = tau*i/4+.785
        wire(r, [(1.05*cos(a), 4.6, 1.05*sin(a)), (2.4*cos(a), .05, 2.4*sin(a))], .018, TRIM, 4)


@model(2600)
def run28_rail(r):
    # Reling 2 m: teakowa poręcz, cztery linki, słupki z mosiężnymi gałkami.
    for x in (-1, 0, 1):
        w = .5 if abs(x) == 1 else 1
        box(r, "slupek", x*(1-.03), .5, 0, .06, 1.0, .06*w+.02, CREAM)
        form(r, "stopka", x*.97, 0, [(0, .07, .07, 0), (.05, .07, .07, 0), (.07, .04, .04, 0)], BRASS, 8)
    for y in (.2, .41, .62, .83):
        rod(r, "linka", (-1, y, 0), (1, y, 0), .017, BRASS if y == .83 else CREAM, 5)
    panel(r, "porecz", 0, 1.05, 0, 2, .08, .14, .02, WALNUT)


# Podstawa ramienia krupiera na obręczy misy (x, z względem środka koła).
ARM = (-2.3, -.76)


@model(8000, (.4, .6, 1))
def run28_roulette_bowl(r):
    # Wielka ruletka, część nieruchoma: podest, misa r = 2,5 m, przegrody; wirnik osobno (y 0,55).
    form(r, "podest", 0, 0, [(0, 2.62, 2.62, 0), (.1, 2.66, 2.66, 0), (.16, 2.56, 2.56, 0), (.7, 2.5, 2.5, 0), (.8, 2.62, 2.62, 0), (.98, 2.64, 2.64, 0), (1.06, 2.56, 2.56, 0), (1.06, 2.36, 2.36, 0), (.86, 2.12, 2.12, 0), (.56, 1.98, 1.98, 0), (.5, .3, .3, 0)], WALNUT, 48)
    wire(r, ringpts(0, 1.06, 0, 2.46, n=56), .04, GOLD, 6)
    wire(r, ringpts(0, .72, 0, 2.55, n=56), .035, AMBER, 6)
    wire(r, ringpts(0, .13, 0, 2.66, n=56), .03, BRASS, 6)
    for i in range(24):
        a = tau*i/24
        c, s = cos(a), sin(a)
        beam(r, "lezena", (2.57*c, .18, 2.57*s), (2.53*c, .66, 2.53*s), .16, .03, BRASS if i % 2 else EMER, up=(c, 0, s))
    for i in range(12):
        a = tau*(i+.5)/12
        c, s = cos(a), sin(a)
        rod(r, "romb", (2.3*c, .93, 2.3*s), (2.18*c, .99, 2.18*s), .05, GOLD, 4)
        rod(r, "czujnik", (2.2*c, .955, 2.2*s), (2.15*c, .985, 2.15*s), .026, WHITE, 6)
    # Tor kulki prowadzi światło, podest unosi się na smudze; przy ramieniu krupiera stoi mosiężny postument.
    wire(r, ringpts(0, .905, 0, 2.2, n=64), .026, VIOLET, 6)
    wire(r, ringpts(0, .045, 0, 2.66, n=56), .03, VIOLET, 5)
    form(r, "postument", ARM[0], ARM[1], [(1.02, .3, .3, 0), (1.09, .3, .3, 0), (1.13, .22, .22, 0), (1.2, .2, .2, 0)], GOLD, 18)
    wire(r, ringpts(ARM[0], 1.14, ARM[1], .235, n=22), .016, AMBER, 5)


@model(17000, (.3, .8, 1))
def run28_roulette_rotor(r):
    # Wirnik: 37 pól (czerń / złoto / zieleń), przegródki i mosiężna wieżyczka z karpiami.
    n = 37
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        m = EMER if i == 0 else INK if i % 2 else GOLD
        for q0, q1, y0, y1, mat in ((1.94, 1.62, .3, .2, m), (1.62, 1.28, .16, .13, INK if m != INK else CREAM)):
            ring = [(q0*cos(a0), y0, q0*sin(a0)), (q0*cos(a1), y0, q0*sin(a1)), (q1*cos(a1), y1, q1*sin(a1)), (q1*cos(a0), y1, q1*sin(a0))]
            loft(r, "pole", [[(x, y-.06, z) for x, y, z in ring], ring], mat)
        beam(r, "przegrodka", (1.62*cos(a0), .19, 1.62*sin(a0)), (1.28*cos(a0), .17, 1.28*sin(a0)), .02, .1, BRASS)
        a = (a0+a1)/2
        obj = letters(r, WHEEL[i], 1.72*cos(a), .249, 1.72*sin(a), .19, INK if m == GOLD else WHITE)
        obj.rotation_euler = (-.303, 0, pi/2-a)
    wire(r, ringpts(0, .312, 0, 1.94, n=60), .016, AMBER, 5)
    wire(r, ringpts(0, .16, 0, 1.27, n=48), .016, AMBER, 5)
    form(r, "stozek", 0, 0, [(.05, 1.3, 1.3, 0), (.14, 1.28, 1.28, 0), (.42, .6, .6, 0), (.55, .32, .32, 0), (.75, .2, .2, 0), (.95, .26, .26, 0), (1.05, .12, .12, 0), (1.3, .1, .1, 0), (1.36, .24, .24, 0), (1.44, .24, .24, 0), (1.47, .2, .2, 0)], WALNUT, 28)
    # Zamiast gałki soczewka projektora.
    form(r, "soczewka", 0, 0, [(1.45, .17, .17, 0), (1.5, .15, .15, 0), (1.54, .09, .09, 0), (1.56, .01, .01, 0)], VIOLET, 18)
    wire(r, ringpts(0, 1.45, 0, .22, n=22), .025, GOLD, 6)
    for y, q in ((.2, 1.16), (.44, .58), (.93, .27)):
        wire(r, ringpts(0, y, 0, q, n=30), .028, GOLD, 6)
    for i in range(4):
        a = tau*i/4
        c, s = cos(a), sin(a)
        wire(r, [(.12*c, 1.2, .12*s), (.4*c, 1.3, .4*s), (.62*c, 1.18, .62*s)], .035, GOLD, 6)
        form(r, "galka", .62*c, .62*s, [(1.08, .02, .02, 0), (1.14, .08, .08, 0), (1.22, .08, .08, 0), (1.28, .02, .02, 0)], GOLD, 10)
    form(r, "kulka", 1.47*cos(.9), 1.47*sin(.9), [(.19, .01, .01, 0), (.22, .055, .055, 0), (.28, .07, .07, 0), (.34, .055, .055, 0), (.37, .01, .01, 0)], LINEN, 10)


def chips(r, x, y, z, count, mats, rad=.032, step=.011):
    for i in range(count):
        drum(r, "zeton", x+.003*sin(i*2.1), z+.003*cos(i*1.7), y+i*step, y+(i+.9)*step, rad, mats[i % len(mats)], 10)


@model(8000, (.4, .55, 1))
def run28_roulette_table(r):
    # Stół do ruletki 3,3 × 1,5 × 0,92 m: misa po lewej, sukno (plansza jako dekal), żetony, stos obstawień.
    slab(r, "blat", 0, .84, 0, 3.3, .08, 1.5, .25, WALNUT)
    slab(r, "sukno", 0, .915, 0, 3.1, .012, 1.3, .2, FELT)
    for x in (-1.1, 1.1):
        form(r, "noga", x, 0, [(0, .42, .36, 0), (.08, .42, .36, 0), (.16, .22, .2, 0), (.45, .15, .15, 0), (.7, .3, .26, 0), (.84, .42, .4, 0)], WALNUT, 12)
        wire(r, [(x+.42*cos(a), .1, .36*sin(a)) for a in (tau*i/16 for i in range(17))], .018, GOLD, 5)
    beam(r, "wiazar", (-1.1, .3, 0), (1.1, .3, 0), .1, .12, WALNUT)
    for z in SIDES:
        box(r, "listwa", 0, .88, z*.752, 2.8, .03, .012, GOLD)
    form(r, "misa", -1.12, 0, [(.92, .48, .48, 0), (1.04, .52, .52, 0), (1.08, .5, .5, 0), (1.07, .43, .43, 0), (.98, .36, .36, 0), (.95, .05, .05, 0)], WALNUT, 24)
    for i in range(18):
        a0, a1 = tau*i/18, tau*(i+1)/18
        ring = [(-1.12+q*cos(a), .995, q*sin(a)) for q, a in ((.37, a0), (.37, a1), (.22, a1), (.22, a0))]
        loft(r, "pole", [[(x, y-.02, z) for x, y, z in ring], ring], (INK, GOLD)[i % 2] if i else EMER)
    form(r, "wiezyczka", -1.12, 0, [(.97, .2, .2, 0), (1.03, .07, .07, 0), (1.14, .05, .05, 0), (1.18, .08, .08, 0), (1.24, .01, .01, 0)], GOLD, 12)
    # Rysunek pól na suknie: siatka 3 × 8 i dwa pola zewnętrzne.
    for i in range(9):
        box(r, "linia", -.45+i*.2, .928, -.12, .012, .004, .72, CREAM)
    for i in range(4):
        box(r, "linia", .35, .928, -.48+i*.24, 1.612, .004, .012, CREAM)
    for i in range(24):
        if (i+i//8) % 3 == 0:
            box(r, "pole", -.35+i % 8*.2, .9275, -.36+i//8*.24, .13, .003, .16, GOLD if i % 2 else INK)
    for x in (-.05, .75):
        box(r, "linia", x, .928, .42, .72, .004, .012, CREAM)
        rod(r, "romb", (x, .926, .33), (x, .93, .33), .06, GOLD if x < 0 else INK, 4)
    for i, (x, z, c) in enumerate(((.0, .3, 7), (.35, -.2, 4), (.7, .15, 9), (.75, .24, 5), (1.0, -.35, 6), (.2, -.42, 3), (1.25, .4, 12), (1.33, .4, 10), (1.25, .5, 8))):
        chips(r, x, .927, z, c, ((GOLD, CREAM), (VELVET, CREAM), (EMER, GOLD), (INK, GOLD))[i % 4])
    beam(r, "grabki", (.2, .94, .62), (1.3, .94, .1), .02, .015, WALNUT)
    wire(r, ringpts(-1.12, 1.083, 0, .47, n=30), .012, VIOLET, 5)
    for z in SIDES:
        box(r, "led", .25, .829, z*.74, 2.3, .016, .014, VIOLET)


@model(7500, (.3, .6, 1))
def run28_poker_table(r):
    # Stół karciany 2,9 × 1,7 m: skórzana banda, sukno pod dekal, karty i żetony przy sześciu miejscach.
    slab(r, "blat", 0, .66, 0, 2.7, .1, 1.5, .5, WALNUT)
    pts = [(-1.4, -.4), (-.95, -.85), (.95, -.85), (1.4, -.4), (1.4, .4), (.95, .85), (-.95, .85), (-1.4, .4)]
    for a, b in zip(pts, pts[1:]+pts[:1]):
        rod(r, "banda", (a[0], .77, a[1]), (b[0], .77, b[1]), .085, "mat_vlt_leather", 10)
        form(r, "naroze", a[0], a[1], [(.7, .06, .06, 0), (.77, .092, .092, 0), (.85, .05, .05, 0)], GOLD, 10)
    prism(r, "sukno", [(x*.96, z*.96) for x, z in pts], "y", .74, .775, FELT)
    form(r, "kolumna", 0, 0, [(0, .75, .5, 0), (.07, .75, .5, 0), (.14, .32, .25, 0), (.4, .22, .18, 0), (.66, .55, .4, 0)], WALNUT, 16)
    # Listwa pod bandą i czytniki dłoni przy miejscach: bez kredytu karty się nie odkryją.
    low = [(x*.985, .672, z*.985) for x, z in pts]
    for a, b in zip(low, low[1:]+low[:1]):
        rod(r, "led", a, b, .012, VIOLET, 5)
    for x, z in ((-.62, .7), (.62, .7), (-.62, -.7), (.62, -.7)):
        form(r, "czytnik", x, z, [(.772, .085, .06, 0), (.786, .08, .055, 0)], INK, 16)
        wire(r, [(x+.07*cos(a), .787, z+.047*sin(a)) for a in (tau*i/16 for i in range(17))], .006, AMBER, 4)
    wire(r, [(.75*cos(a), .08, .5*sin(a)) for a in (tau*i/20 for i in range(21))], .02, GOLD, 5)
    for i in range(6):
        a = tau*i/6+.25
        x, z = 1.05*cos(a), .55*sin(a)
        chips(r, x, .776, z, 4+i*2 % 9, ((GOLD, CREAM), (EMER, CREAM), (VELVET, GOLD))[i % 3])
        chips(r, x+.08, .776, z+.03, 3+i, ((INK, GOLD), (GOLD, CREAM))[i % 2])
        for k in (0, 1):
            chunk(r, "karta", (x*.78+.05*k, .782+.003*k, z*.72+.02*k), (.07, .003, .1), (0, 30*i+12*k, 0), CREAM)
    for i in range(5):
        chunk(r, "wspolna", (-.24+i*.12, .782, 0), (.09, .003, .13), (0, 0, 0), CREAM)
        chunk(r, "znak", (-.24+i*.12, .785, 0), (.035, .003, .035), (0, 45, 0), (INK, GOLD, INK, EMER, GOLD)[i])


def slot(top, accent):
    def build(r):
        # Automat 0,74 × 0,72 × 1,98 m; ekran bębnów to dekal na y 1,28, z 0,33.
        loft(r, "korpus", [[(sx*.35, y, z) for sx in SIDES for z in ((-.34, zf) if sx < 0 else (zf, -.34))] for y, zf in
                           ((0, .28), (.7, .28), (.78, .36), (.92, .36), (1.0, .26), (1.56, .2), (1.6, .29), (1.9, .25), (1.98, .05))], top)
        for k in SIDES:
            for (y0, z0), (y1, z1) in (((0, .29), (.7, .29)), ((1.0, .27), (1.56, .21)), ((1.6, .3), (1.9, .26))):
                beam(r, "listwa", (k*.34, y0, z0), (k*.34, y1, z1), .03, .03, GOLD)
            beam(r, "led", (k*.3, 1.02, .275), (k*.3, 1.54, .222), .022, .016, accent)
        chunk(r, "ramka", (0, 1.28, .222), (.56, .46, .03), (-6, 0, 0), INK)
        chunk(r, "konsola", (0, .87, .37), (.62, .03, .1), (18, 0, 0), BRASS)
        for i, m in enumerate((AMBER, accent, WHITE, AMBER)):
            rod(r, "guzik", (-.2+i*.13, .88, .37), (-.2+i*.13, .905, .38), .032, m, 10)
        box(r, "czolo", 0, 1.75, .27, .58, .2, .03, accent)
        for i in range(5):
            form(r, "gwiazda", -.24+i*.12, .287, [(1.7, .012, .012, 0), (1.75, .026, .018, 0), (1.8, .012, .012, 0)], WHITE if accent != WHITE else AMBER, 6)
        box(r, "tacka", 0, .55, .33, .44, .05, .14, BRASS, .01)
        box(r, "wylot", 0, .62, .285, .3, .1, .02, "mat_brk_dark")
        for i, (x, z) in enumerate(((-.12, .33), (-.03, .36), (.07, .32), (.13, .35))):
            chips(r, x, .576, z, 1+i % 3, (GOLD, CREAM), .026)
        rod(r, "os", (.35, .98, .02), (.42, .98, .02), .07, BRASS, 12)
        rod(r, "dzwignia", (.42, .98, .02), (.44, 1.42, .1), .017, TRIM, 8)
        form(r, "galka", .44, .1, [(1.4, .01, .01, 0), (1.43, .045, .045, 0), (1.49, .045, .045, 0), (1.52, .01, .01, 0)], GOLD, 10)
        form(r, "kopulka", 0, -.08, [(1.98, .12, .12, 0), (2.02, .12, .12, 0), (2.1, .08, .08, 0), (2.13, .01, .01, 0)], AMBER, 12)
    return build


for _n, _top, _a in (("run28_slot_a", EMER, AMBER), ("run28_slot_b", VELVET, GREEN), ("run28_slot_c", NAVY, WHITE)):
    _b = slot(_top, _a)
    _b.__name__ = _n
    model(2600, (.5, .2, 1))(_b)


@model(7000, (.1, .1, 1))
def run28_fortune(r):
    # Koło fortuny r = 1,55 m, oś Z w początku układu, tarcza od z 0 do 0,16.
    n = 20
    mats = (GOLD, NAVY, EMER, CREAM, VELVET)
    for i in range(n):
        a0, a1 = tau*i/n, tau*(i+1)/n
        ring = [(q*cos(a), q*sin(a)) for q, a in ((.35, a0), (1.42, a0), (1.42, a1), (.35, a1))]
        loft(r, "wycinek", [[(x, y, .02) for x, y in ring], [(x, y, .1) for x, y in ring]], mats[i % 5])
        c, s = cos(a0), sin(a0)
        rod(r, "kolek", (1.47*c, 1.47*s, .1), (1.47*c, 1.47*s, .19), .022, BRASS, 6)
        am = (a0+a1)/2
        c, s = cos(am), sin(am)
        # Znak na polu: stos żetonów, romb albo rybka.
        if i % 3 == 0:
            for t in range(3):
                rod(r, "zeton", ((.95+t*.13)*c, (.95+t*.13)*s, .1), ((.95+t*.13)*c, (.95+t*.13)*s, .115), .055, CREAM if mats[i % 5] != CREAM else INK, 10)
        elif i % 3 == 1:
            rod(r, "romb", (1.1*c, 1.1*s, .1), (1.1*c, 1.1*s, .116), .11, CREAM if mats[i % 5] != CREAM else EMER, 4)
        else:
            form_pts = [(1.0+.24*u, .075*v) for u, v in ((0, 0), (.3, 1), (.65, .8), (.85, .15), (1.1, .7), (1.1, -.7), (.85, -.15), (.65, -.8), (.3, -1))]
            loft(r, "rybka", [[(u*c-v*s, u*s+v*c, z) for u, v in form_pts] for z in (.1, .118)], GOLD if mats[i % 5] != GOLD else INK)
    wire(r, ringpts(0, 0, .08, 1.5, "z", 48), .06, GOLD, 8)
    for i in range(30):
        a = tau*i/30
        rod(r, "zarowka", (1.5*cos(a), 1.5*sin(a), .13), (1.5*cos(a), 1.5*sin(a), .165), .028, WHITE if i % 2 else AMBER, 8)
    rod(r, "piasta", (0, 0, 0), (0, 0, .16), .36, WALNUT, 24)
    wire(r, ringpts(0, 0, .15, .34, "z", 24), .03, GOLD, 6)
    rod(r, "galka", (0, 0, .16), (0, 0, .26), .12, GOLD, 16)


@model(2600, (.4, .1, 1))
def run28_fortune_stand(r):
    # Stojak koła: oś na y 1,95; wskaźnik i napis.
    for k in SIDES:
        beam(r, "noga", (k*1.1, .05, -.25), (k*.16, 2.0, -.16), .14, .16, WALNUT)
        beam(r, "stopa", (k*1.1, .06, -.6), (k*1.1, .06, .55), .14, .12, WALNUT)
        beam(r, "zastrzal", (k*1.1, .1, .45), (k*.8, .7, -.2), .06, .08, BRASS)
    beam(r, "rygiel", (-.85, .5, -.23), (.85, .5, -.23), .1, .12, WALNUT)
    rod(r, "os", (0, 1.95, -.28), (0, 1.95, .02), .1, BRASS, 12)
    beam(r, "slup", (0, 1.95, -.2), (0, 3.62, -.12), .12, .1, WALNUT)
    prism(r, "wskaznik", [(-.12, 3.78), (.12, 3.78), (.03, 3.36), (-.03, 3.36)], "z", .16, .22, AMBER)
    box(r, "kaptur", 0, 3.78, .02, .34, .12, .42, GOLD, .02)


@model(9000, (.2, .1, 1))
def run28_stage_arch(r):
    # Portal sceny 9 × 6,6 m: filary, łuk z żarówkami, lambrekin i podpięte kotary; tył w z = 0.
    for k in SIDES:
        box(r, "filar", k*4.3, 2.55, .22, .5, 5.1, .44, WALNUT, .02)
        box(r, "cokol", k*4.3, .25, .25, .66, .5, .52, NERO, .02)
        box(r, "kapitel", k*4.3, 5.1, .25, .7, .24, .54, GOLD, .03)
        for u in (-.12, .12):
            box(r, "kanel", k*4.3+u, 2.7, .447, .05, 4.2, .02, GOLD)
    outer = [(4.55*cos(a), 5.15+1.45*sin(a)) for a in (pi*i/20 for i in range(21))]
    inner = [(4.05*cos(a), 5.15+1.02*sin(a)) for a in (pi*i/20 for i in range(21))]
    for i in range(20):
        prism(r, "luk", [outer[i], outer[i+1], inner[i+1], inner[i]], "z", .02, .42, WALNUT)
        prism(r, "luk_zloto", [(x*1.012, 5.15+(y-5.15)*1.03) for x, y in (outer[i], outer[i+1])]+[(x*.985, 5.15+(y-5.15)*.985) for x, y in (outer[i+1], outer[i])], "z", .1, .46, GOLD)
    for i in range(19):
        a = pi*(i+.5)/19
        x, y = 4.3*cos(a), 5.15+1.23*sin(a)
        rod(r, "zarowka", (x, y, .42), (x, y, .5), .065, WHITE if i % 2 else AMBER, 8)
    for i in range(8):
        for k in SIDES:
            rod(r, "zarowka", (k*4.3, .9+i*.55, .455), (k*4.3, .9+i*.55, .51), .05, AMBER if i % 2 else WHITE, 8)
    form(r, "muszla", 0, .3, [(6.4, .75, .16, 0), (6.62, .62, .16, 0), (6.8, .34, .14, 0), (6.92, .08, .06, 0)], GOLD, 14)
    # Kotary: fałdy sinusoidalne spięte w pasie.
    for k in SIDES:
        rows = []
        for i in range(12):
            f = i/11
            y = 5.7-5.55*f
            pull = .45+.55*(1-sin(min(1, f/.62)*pi/2)**2) if f < .62 else .45+.28*(f-.62)/.38
            rows.append([(k*(4.05-1.75*pull*j/14), y, .16+.09*sin(j*1.9)) for j in range(15)])
        blanket(r, "kotara", rows, VELVET, .04)
        wire(r, [(k*4.05, 2.35, .3), (k*3.6, 2.22, .36), (k*3.22, 2.3, .28)], .05, GOLD, 6)
    for j in range(5):
        x0 = -3.6+j*1.44
        rows = [[(x0+1.44*u/8, 5.85-(.32+.38*sin(pi*u/8))*t/4, .3+.05*sin(t*1.8)) for u in range(9)] for t in range(5)]
        blanket(r, "lambrekin", rows, VELVET, .04)
        wire(r, rows[-1], .03, GOLD, 5)


@model(7600, (.4, .15, 1))
def run28_cage(r):
    # Kasa 3,2 × 2,3 m: lada z marmuru i mosiężna krata z okienkiem; środek grubości w z = 0.
    box(r, "lada_front", 0, .5, 0, 3.2, 1.0, .5, WALNUT, .02)
    box(r, "blat", 0, 1.03, 0, 3.3, .07, .74, NERO, .02)
    for i in range(4):
        panel(r, "plycina", -1.2+i*.8, .52, .26, .66, .7, .03, .04, EMER)
        for y in (.19, .85):
            box(r, "listwa", -1.2+i*.8, y, .275, .62, .02, .015, GOLD)
    for x in (-1.56, -.52, .52, 1.56):
        rod(r, "slup", (x, 1.06, 0), (x, 2.5, 0), .045, GOLD, 10)
        form(r, "galka", x, 0, [(2.5, .03, .03, 0), (2.56, .08, .08, 0), (2.64, .08, .08, 0), (2.7, .01, .01, 0)], GOLD, 10)
    for y in (2.08, 2.42):
        rod(r, "rygiel", (-1.56, y, 0), (1.56, y, 0), .028, GOLD, 8)
    for s in range(3):
        cx = (s-1)*1.04
        for i in range(8):
            x = cx-.455+i*.13
            low = 1.5+.16*cos((x-cx)/.52*pi/2) if s != 2 else 1.06
            rod(r, "pret", (x, low, 0), (x, 2.42, 0), .013, BRASS, 6)
        if s != 2:
            wire(r, [(cx+u*.52, 1.5+.16*cos(u*pi/2), 0) for u in (-1+i*.2 for i in range(11))], .024, GOLD, 6)
        wire(r, [(cx+.17*cos(a), 2.25+.12*sin(a), 0) for a in (tau*i/14 for i in range(15))], .014, GOLD, 5)
    for i, (x, z, c) in enumerate(((-1.25, .2, 14), (-1.17, .2, 10), (-.2, .22, 9), (.1, .16, 16), (.2, .2, 6), (.9, .2, 8))):
        chips(r, x, 1.066, z, c, ((GOLD, CREAM), (EMER, CREAM), (VELVET, GOLD))[i % 3])
    # Skaner siatkówki na giętkim ramieniu i płytka na dłoń przy środkowym okienku; listwy w płycinach lady.
    wire(r, [(-.36, 1.06, .24), (-.36, 1.3, .27), (-.33, 1.5, .3), (-.2, 1.6, .33), (-.1, 1.6, .34)], .024, GOLD, 8)
    rod(r, "skaner", (0, 1.6, .25), (0, 1.6, .38), .115, INK, 20)
    wire(r, ringpts(0, 1.6, .385, .1, "z", 22), .016, GOLD, 6)
    wire(r, ringpts(0, 1.6, .386, .066, "z", 20), .012, GREEN, 6)
    rod(r, "zrenica", (0, 1.6, .38), (0, 1.6, .392), .03, GREEN, 12)
    chunk(r, "plytka", (.22, 1.085, .26), (.26, .03, .2), (14, 0, 0), INK)
    for u, v in ((-.055, 0), (-.02, .012), (.018, .012), (.052, 0)):
        chunk(r, "palec", (.22+u, 1.111, .235-v), (.02, .006, .075), (14, 0, 0), GREEN)
    chunk(r, "dlon", (.22, 1.095, .3), (.12, .006, .055), (14, 0, 0), GREEN)
    for i in range(4):
        box(r, "led", -1.2+i*.8, .16, .272, .62, .014, .014, VIOLET)
    box(r, "led", 0, 2.45, .03, 3.06, .016, .014, AMBER)


CORE_X = .02


@model(14000, (.7, .3, 1))
def run28_engine(r):
    # Maszyna parowa 5,6 × 2,2 × 2,3 m: łoże, dwa leżące cylindry, wodziki; koło zamachowe osobno (oś X, x −2,2, y 1,35).
    box(r, "loze", 0, .16, 0, 5.6, .32, 2.2, INK, .03)
    for z in (-.7, .7):
        box(r, "belka", -.1, .5, z, 5.0, .38, .3, EMER, .02)
        rod(r, "cylinder", (.9, 1.05, z), (2.4, 1.05, z), .42, EMER, 20)
        for x in (.88, 1.4, 1.9, 2.38):
            rod(r, "obrecz", (x, 1.05, z), (x+.08, 1.05, z), .46, BRASS, 20)
        rod(r, "dlawica", (.62, 1.05, z), (.9, 1.05, z), .15, BRASS, 12)
        rod(r, "tloczysko", (-.4, 1.05, z), (.7, 1.05, z), .05, TRIM, 10)
        box(r, "wodzik", -.45, 1.05, z, .34, .34, .3, BRASS, .03)
        for y in (.82, 1.28):
            beam(r, "prowadnica", (-1.0, y, z), (.7, y, z), .2, .05, TRIM)
        beam(r, "korbowod", (-.5, 1.05, z), (-2.0, 1.5, z), .12, .16, TRIM, up=(0, 1, 0))
        box(r, "skrzynka", 1.65, 1.56, z, .8, .24, .34, EMER, .03)
        for i in range(5):
            rod(r, "sruba", (1.35+i*.15, 1.68, z), (1.35+i*.15, 1.71, z), .03, BRASS, 6)
        wire(r, [(1.65, 1.68, z), (1.65, 2.05, z), (1.65, 2.2, z*.6), (1.65, 2.2, 0)], .09, BRASS, 10)
        box(r, "podpora", -2.2, .75, z*.62, .4, .9, .16, INK, .02)
    rod(r, "wal", (-2.2, 1.35, -.95), (-2.2, 1.35, .95), .1, TRIM, 12)
    wire(r, [(1.65, 2.2, 0), (2.6, 2.2, 0), (2.7, 2.1, 0), (2.7, .3, 0)], .1, BRASS, 10)
    # Rdzeń dołożony do starej maszyny: szklana kolumna z plazmą w mosiężnych pierścieniach, z niej zasilanie cylindrów.
    x = CORE_X
    form(r, "gniazdo", x, 0, [(.3, .44, .44, 0), (.52, .44, .44, 0), (.6, .36, .36, 0), (.74, .36, .36, 0)], INK, 20)
    wire(r, ringpts(x, .67, 0, .37, n=28), .022, BLUE, 6)
    form(r, "plazma", x, 0, [(.74, .13, .13, 0), (1.0, .17, .17, 0), (1.3, .1, .1, 0), (1.6, .17, .17, 0), (1.95, .12, .12, 0)], BLUE, 12)
    for i in range(4):
        a = tau*i/4+.4
        rod(r, "cieg", (x+.3*cos(a), .7, .3*sin(a)), (x+.3*cos(a), 2.05, .3*sin(a)), .026, BRASS, 8)
    for y in (.8, 1.1, 1.62, 1.92):
        wire(r, ringpts(x, y, 0, .3, n=26), .034, GOLD, 6)
    form(r, "glowica", x, 0, [(1.95, .34, .34, 0), (2.05, .36, .36, 0), (2.16, .3, .3, 0), (2.26, .2, .2, 0), (2.32, .06, .06, 0)], EMER, 20)
    wire(r, ringpts(x, 2.0, 0, .36, n=26), .02, BLUE, 6)
    for z in SIDES:
        wire(r, [(x+.18, 2.18, z*.12), (x+.45, 2.34, z*.3), (1.05, 2.1, z*.55), (1.3, 1.7, z*.68)], .055, INK, 8)
        rod(r, "zlacze", (1.27, 1.76, z*.67), (1.31, 1.66, z*.685), .085, GOLD, 12)
        rod(r, "led", (1.262, 1.785, z*.665), (1.275, 1.755, z*.671), .07, BLUE, 12)
        wire(r, [(x-.3, .45, z*.25), (-.5, .4, z*.32), (-1.3, .38, z*.3), (-2.4, .36, z*.2)], .04, INK, 7)
    box(r, "pulpit", x, .95, .5, .44, .3, .06, WALNUT, .02)
    for i, u in enumerate((-.1, .1)):
        disc(r, x+u, .97, .53, .085, .03, BRASS, 16)
        disc(r, x+u, .97, .56, .068, .005, CREAM, 16)
        beam(r, "wskazowka", (x+u, .97, .567), (x+u+.05*cos(1+i), .97+.05*sin(1+i), .567), .01, .005, INK, up=(0, 0, 1))
    beam(r, "wspornik", (x, .7, .4), (x, .85, .48), .1, .04, INK)
    rod(r, "regulator", (-.95, .7, 0), (-.95, 2.15, 0), .035, BRASS, 8)
    for k in SIDES:
        wire(r, [(-.95, 2.12, 0), (-.95+k*.3, 1.78, 0), (-.95, 1.5, 0)], .018, BRASS, 5)
        form(r, "kula", -.95+k*.3, 0, [(1.69, .01, .01, 0), (1.72, .075, .075, 0), (1.81, .1, .1, 0), (1.9, .06, .06, 0), (1.92, .01, .01, 0)], GOLD, 10)


@model(3600, (1, .2, .5))
def run28_flywheel(r):
    # Koło zamachowe r = 1,25 m, oś X.
    for q, w, m in ((1.12, .1, INK), (1.24, .045, BRASS)):
        for x in (-.1, 0, .1):
            wire(r, ringpts(x, 0, 0, q, "x", 40), w, m, 6)
    rod(r, "piasta", (-.18, 0, 0), (.18, 0, 0), .2, BRASS, 14)
    for i in range(6):
        a = tau*i/6
        beam(r, "ramie", (0, .15*cos(a), .15*sin(a)), (0, 1.1*cos(a), 1.1*sin(a)), .1, .12, EMER, up=(1, 0, 0))


@model(5200, (.6, .15, 1))
def run28_boiler(r):
    # Kocioł 2,6 × 2,75 × 4,4 m, palenisko ku +Z.
    rod(r, "plaszcz", (0, 1.35, -2.1), (0, 1.35, 1.9), 1.2, INK, 28)
    for z in (-2.0, -1.0, 0, 1.0, 1.85):
        rod(r, "obrecz", (0, 1.35, z), (0, 1.35, z+.09), 1.235, BRASS, 28)
    rod(r, "czolo", (0, 1.35, 1.9), (0, 1.35, 2.02), 1.24, EMER, 28)
    for i in range(20):
        a = tau*i/20
        rod(r, "nit", (1.13*cos(a), 1.35+1.13*sin(a), 2.02), (1.13*cos(a), 1.35+1.13*sin(a), 2.05), .035, BRASS, 6)
    for k in SIDES:
        box(r, "drzwiczki", k*.5, .85, 2.06, .62, .55, .1, INK, .04)
        for i in range(4):
            box(r, "zar", k*.5, .68+i*.11, 2.115, .44, .045, .02, AMBER)
        box(r, "zawias", k*.84, .85, 2.09, .08, .4, .08, BRASS)
        for z in (-1.6, 0, 1.5):
            box(r, "stopa", k*.7, .16, z, .5, .5, .3, INK, .02)
    disc(r, 0, 1.75, 2.02, .24, .06, BRASS, 20)
    disc(r, 0, 1.75, 2.08, .2, .006, CREAM, 20)
    beam(r, "wskazowka", (0, 1.75, 2.09), (.12, 1.83, 2.09), .018, .006, INK, up=(0, 0, 1))
    for x in (-.62, .62):
        rod(r, "wodowskaz", (x, 1.55, 2.08), (x, 2.0, 2.08), .035, GREEN if x > 0 else AMBER, 8)
        for y in (1.52, 2.02):
            box(r, "oprawka", x, y, 2.07, .12, .07, .1, BRASS)
    form(r, "kolpak", 0, -.6, [(2.45, .42, .42, 0), (2.68, .4, .4, 0), (2.78, .2, .2, 0), (2.8, .02, .02, 0)], BRASS, 18)


@model(2600, (.5, .4, 1))
def run28_money(r):
    # Paleta kasy: skrzynki, cegły banknotów i tacki żetonów, 1,2 × 0,95 × 1,0 m.
    for z in (-.38, 0, .38):
        box(r, "legar", 0, .06, z, 1.2, .12, .1, WOOD)
    for i in range(5):
        box(r, "deska", -.48+i*.24, .135, 0, .2, .03, 1.0, WOOD)
    for i in range(3):
        for j in range(2):
            for y in range(3 if (i+j) % 2 else 2):
                x, z = -.38+i*.38, -.24+j*.48
                box(r, "cegla", x, .25+y*.19, z, .34, .175, .43, FELT if (i+y) % 2 else "mat_brk_mint", .015)
                box(r, "opaska", x, .25+y*.19, z, .09, .18, .435, CREAM)
    for i in range(4):
        chips(r, -.45+i*.075, .535, .24, 9+i, (GOLD, CREAM), .034, .012)
    box(r, "tacka", .38, .56, .24, .32, .05, .4, WALNUT)
    for i in range(3):
        rod(r, "rulon", (.28+i*.1, .62, .08), (.28+i*.1, .62, .4), .038, (GOLD, VELVET, EMER)[i], 10)


@model(2600)
def run28_wall(r):
    # Moduł 3 × 3,6 m: cokół, cztery płyciny lakieru w falach, pilastry i gzyms z łuską.
    box(r, "cokol", 0, .12, .035, 3, .24, .07, NERO, .01)
    box(r, "tlo", 0, 1.8, .012, 3, 3.6, .024, WALL)
    for x in (-1.44, 0, 1.44):
        w = .12 if x else .08
        box(r, "pilaster", x, 1.75, .04, w, 3.05, .05, WALNUT)
        box(r, "listwa", x, 1.75, .07, .025, 2.9, .012, GOLD)
    for y in (.98, 3.2):
        box(r, "listwa", 0, y, .035, 3, .05, .05, WALNUT)
        box(r, "listwa_zloto", 0, y+.03, .05, 3, .014, .04, GOLD)
    prism(r, "gzyms", [(0, 3.6), (0, 3.3), (.05, 3.3), (.14, 3.48), (.14, 3.6)], "x", -1.5, 1.5, WALNUT)
    for i in range(10):
        x = -1.35+i*.3
        prism(r, "luska", [(x+.13*cos(a), 3.44-.13*sin(a)) for a in (pi*j/6 for j in range(7))], "z", .1, .135, GOLD if i % 2 else BRASS)


@model(2600)
def run28_wall_mirror(r):
    # Moduł 3 m z łukowym lustrem i parą kinkietów-bąbelków.
    run28_wall(r)
    pts = [(-.62, .55), (.62, .55), (.62, 2.35)]+[(.62*cos(a), 2.35+.55*sin(a)) for a in (pi*i/10 for i in range(1, 10))]+[(-.62, 2.35)]
    prism(r, "rama", [(x*1.13, 1.7+(y-1.7)*1.06) for x, y in pts], "z", .02, .1, GOLD)
    prism(r, "lustro", pts, "z", .1, .112, MIRROR)
    for k in SIDES:
        for j, (dx, y, q) in enumerate(((0, 1.8, .075), (.05, 2.0, .055), (-.03, 2.14, .04))):
            form(r, "banka", k*(1.05+dx), .13, [(y-q, .01, .01, 0), (y-q*.6, q*.8, q*.8, 0), (y, q, q, 0), (y+q*.6, q*.8, q*.8, 0), (y+q, .01, .01, 0)], WHITE, 10)
        rod(r, "trzon", (k*1.05, 1.55, .08), (k*1.05, 1.74, .12), .02, GOLD, 8)


def ext(lit, kind):
    def build(r):
        # Elewacja nadbudówki 3 × 4 m: kremowa blacha, łukowe okno z zasłoną albo bulaje; tył w z = 0.
        box(r, "blacha", 0, 2, .03, 3, 4, .06, HULL)
        box(r, "cokol", 0, .2, .07, 3, .4, .06, NAVY)
        box(r, "listwa", 0, .42, .08, 3, .04, .07, GOLD)
        prism(r, "gzyms", [(0, 4), (0, 3.6), (.08, 3.6), (.2, 3.82), (.2, 4)], "x", -1.5, 1.5, CREAM)
        box(r, "gzyms_listwa", 0, 3.6, .09, 3, .04, .04, GOLD)
        box(r, "led", 0, 3.545, .078, 3, .03, .036, VIOLET if kind == "arch" else AMBER)
        for k in SIDES:
            box(r, "lezena", k*1.44, 2, .08, .12, 3.2, .08, CREAM)
        if kind == "arch":
            pts = [(-.78, .95), (.78, .95), (.78, 2.35)]+[(.78*cos(a), 2.35+.75*sin(a)) for a in (pi*i/12 for i in range(1, 12))]+[(-.78, 2.35)]
            prism(r, "rama", [(x*1.14, 1.9+(y-1.9)*1.09) for x, y in pts], "z", .05, .13, WALNUT)
            prism(r, "szyba", pts, "z", .12, .135, lit)
            if lit == INK:
                # Roleta z włókien świetlnych: łuski karpia, które w nocy zastępują zasłony.
                for row in range(10):
                    y, n = 1.24+row*.2, 3 if row % 2 else 4
                    for i in range(n):
                        x = (i-(n-1)/2)*.4
                        for f, m in ((1, VIOLET), (.5, AMBER if (i*3+row) % 4 == 0 else VIOLET)):
                            pts = [(x+.19*f*cos(a), y-.19*f*sin(a)) for a in (pi*j/6 for j in range(7))]
                            pts = [(u, v) for u, v in pts if abs(u) < .75 and v < 2.33+.7*sqrt(max(0, 1-(u/.76)**2))]
                            if len(pts) > 2:
                                wire(r, [(u, v, .142) for u, v in pts], .009 if f == 1 else .007, m, 3)
                box(r, "szyna", 0, 1.02, .145, 1.5, .03, .02, GOLD)
                box(r, "parapet", 0, .93, .14, 1.8, .06, .16, GOLD, .01)
                return
            for x in (-.26, .26):
                box(r, "szczebel", x, 1.95, .145, .035, 2.0, .02, WALNUT)
            for y in (1.65, 2.35):
                box(r, "szczebel", 0, y, .145, 1.56, .035, .02, WALNUT)
            for k in SIDES:
                rows = [[(k*(.78-.28*(1-.75*sin(pi*min(1, t/5)))*j/5-.02), 2.95-t*.36, .14+.015*sin(j*2.2)) for j in range(6)] for t in range(6)]
                blanket(r, "zaslona", rows, VELVET, .012)
            box(r, "parapet", 0, .93, .14, 1.8, .06, .16, GOLD, .01)
        else:
            for x in (-.7, .7):
                rod(r, "bulaj", (x, 2.0, .05), (x, 2.0, .12), .46, GOLD, 24)
                rod(r, "szyba", (x, 2.0, .12), (x, 2.0, .135), .36, lit, 24)
                for i in range(8):
                    a = tau*i/8
                    rod(r, "nit", (x+.41*cos(a), 2+.41*sin(a), .12), (x+.41*cos(a), 2+.41*sin(a), .145), .028, WALNUT, 6)
                box(r, "zawias", x-.47, 2.0, .11, .12, .2, .06, GOLD)
    return build


for _n, _l, _k in (("run28_ext_arch", WHITE, "arch"), ("run28_ext_arch_dark", INK, "arch"), ("run28_ext_port", WHITE, "port")):
    _b = ext(_l, _k)
    _b.__name__ = _n
    model(4200, (.5, .1, 1))(_b)


@model(2600, (.4, .1, 1))
def run28_porthole(r):
    # Bulaj wewnętrzny dolnego pokładu, tył w z = 0.
    rod(r, "ramka", (0, 0, 0), (0, 0, .1), .42, BRASS, 24)
    rod(r, "szyba", (0, 0, .1), (0, 0, .112), .31, BLUE, 24)
    wire(r, ringpts(0, 0, .1, .36, "z", 24), .035, GOLD, 6)
    for i in range(6):
        a = tau*i/6
        rod(r, "nit", (.37*cos(a), .37*sin(a), .1), (.37*cos(a), .37*sin(a), .15), .03, INK, 6)


@model(9000, (.2, .3, -1))
def run28_helm(r):
    # Mostek: koło sterowe 1,5 m i kolumna (sternik od strony −Z), obok telegraf maszynowy.
    form(r, "kolumna", 0, 0, [(0, .34, .3, 0), (.08, .34, .3, 0), (.16, .2, .18, 0), (.9, .15, .14, 0), (1.1, .2, .2, 0), (1.2, .16, .16, 0)], WALNUT, 14)
    rod(r, "os", (0, 1.05, -.34), (0, 1.05, .12), .07, BRASS, 12)
    wire(r, ringpts(0, 1.05, -.3, .56, "z", 32), .045, WALNUT, 8)
    wire(r, ringpts(0, 1.05, -.3, .4, "z", 32), .02, GOLD, 6)
    rod(r, "piasta", (0, 1.05, -.38), (0, 1.05, -.22), .13, GOLD, 16)
    for i in range(8):
        a = tau*i/8+.2
        rod(r, "szprycha", (.1*cos(a), 1.05+.1*sin(a), -.3), (.7*cos(a), 1.05+.7*sin(a), -.3), .024, WALNUT, 8)
        form_at = (.72*cos(a), 1.05+.72*sin(a))
        rod(r, "uchwyt", (.62*cos(a), 1.05+.62*sin(a), -.3), (*form_at, -.3), .036, GOLD, 8)
    form(r, "telegraf", .95, 0, [(0, .2, .2, 0), (.06, .2, .2, 0), (.12, .09, .09, 0), (.95, .07, .07, 0)], BRASS, 12)
    rod(r, "tarcza", (.95, 1.15, -.08), (.95, 1.15, .08), .24, GOLD, 22)
    for s in SIDES:
        rod(r, "lico", (.95, 1.15, s*.08), (.95, 1.15, s*.088), .2, CREAM, 22)
    beam(r, "dzwignia", (.95, 1.15, -.11), (1.08, 1.5, -.11), .035, .03, INK, up=(0, 0, 1))
    # Autopilot: siłownik na osi z pierścieniem stanu, dwie łapy trzymające wieniec i ekran na wysięgniku.
    rod(r, "silownik", (0, 1.05, -.24), (0, 1.05, -.14), .3, INK, 24)
    wire(r, ringpts(0, 1.05, -.25, .27, "z", 28), .016, AMBER, 6)
    for a in (.62, pi-.62):
        p, q = (.24*cos(a), 1.05+.24*sin(a), -.19), (.54*cos(a), 1.05+.54*sin(a), -.2)
        limb(r, p, q, .045, .035)
        joint(r, p, "z", .06, .09)
        for d in (-.12, .12):
            wire(r, [q, (.6*cos(a+d), 1.05+.6*sin(a+d), -.24), (.58*cos(a+d*.8), 1.05+.58*sin(a+d*.8), -.35)], .017, GOLD, 6)
    wire(r, [(0, 1.18, .05), (-.02, 1.55, .12), (-.3, 1.72, .1), (-.62, 1.72, .06)], .03, BRASS, 8)
    display(r, -.72, 1.72, 0, .66, .44, "mat_screen_run28_autopilot", back=True, lean=.12)
    # Kompas z holograficzną kulą nad kolumną.
    form(r, "kompas", 0, .04, [(1.2, .15, .15, 0), (1.26, .17, .17, 0), (1.3, .12, .12, 0)], GOLD, 16)
    for q, y in ((.13, 1.46), (.09, 1.55), (.09, 1.37)):
        wire(r, ringpts(0, y, .04, q, n=18), .006, GREEN, 4)
    for axis in "xz":
        wire(r, ringpts(0, 1.46, .04, .13, axis, 18), .006, GREEN, 4)
    beam(r, "igla", (-.1, 1.46, .04), (.1, 1.46, .04), .03, .01, AMBER)


@model(9000, (.3, -.4, 1))
def run28_chandelier(r):
    # Żyrandol 3,4 m średnicy: trzy kręgi łusek i kaskada bąbelków; zaczep w y = 3.
    for q, y, m in ((1.6, .9, GOLD), (1.1, .5, BRASS), (.6, .15, GOLD)):
        wire(r, ringpts(0, y, 0, q, n=44), .05, m, 6)
        wire(r, ringpts(0, y-.05, 0, q-.05, n=44), .025, WHITE, 6)
        n = round(q*14)
        for i in range(n):
            a = tau*i/n
            c, s = cos(a), sin(a)
            pts = [(-.12, 0), (.12, 0), (.13, -.16), (0, -.3), (-.13, -.16)]
            loft(r, "luska", [[((q+d)*c-u*s, y+v, (q+d)*s+u*c) for u, v in pts] for d in (.045, .065)], AMBER if i % 3 == 0 else GOLD if i % 3 == 1 else BRASS)
        for i in range(6):
            a = tau*i/6
            wire(r, [(q*cos(a), y, q*sin(a)), (.1*cos(a), 2.2, .1*sin(a))], .01, BRASS, 4)
    for i in range(14):
        a = i*2.4
        q = .1+.035*i
        y = .1+.09*(i*5 % 13)-.35
        s = .05+.02*(i % 3)
        form(r, "banka", q*cos(a), q*sin(a), [(y-s, .01, .01, 0), (y-s*.5, s*.85, s*.85, 0), (y+s*.2, s, s, 0), (y+s*.8, s*.5, s*.5, 0), (y+s, .01, .01, 0)], WHITE if i % 2 else AMBER, 8)
        rod(r, "nitka", (q*cos(a), y+s, q*sin(a)), (q*.4*cos(a), 2.1, q*.4*sin(a)), .005, BRASS, 4)
    rod(r, "trzon", (0, 2.1, 0), (0, 3, 0), .05, GOLD, 10)
    form(r, "podsufitka", 0, 0, [(2.88, .1, .1, 0), (2.94, .32, .32, 0), (3, .34, .34, 0)], GOLD, 20)


@model(4000, (.4, .3, 1))
def run28_capstan(r):
    form(r, "kabestan", 0, 0, [(0, .62, .62, 0), (.1, .62, .62, 0), (.14, .46, .46, 0), (.3, .34, .34, 0), (.6, .3, .3, 0), (.78, .42, .42, 0), (.86, .5, .5, 0), (1.0, .5, .5, 0), (1.06, .3, .3, 0), (1.1, .05, .05, 0)], INK, 18)
    for y, q in ((.88, .51), (.98, .51), (.12, .6)):
        wire(r, ringpts(0, y, 0, q, n=26), .022, GOLD, 5)
    for i in range(8):
        a = tau*i/8
        rod(r, "gniazdo", (.47*cos(a), .93, .47*sin(a)), (.53*cos(a), .93, .53*sin(a)), .045, CREAM, 8)
        beam(r, "zebro", (.42*cos(a), .2, .42*sin(a)), (.4*cos(a), .74, .4*sin(a)), .06, .05, BRASS)
    pts = []
    for i in range(60):
        a = i*.42
        pts.append(((.36+.012*(i % 2))*cos(a), .3+i*.0045, (.36+.012*(i % 2))*sin(a)))
    wire(r, pts, .03, "mat_brk_sand", 5)
    # Napęd cumowania: szafka z pilotem stanu i świecąca obręcz ostrzegawcza bębna.
    wire(r, ringpts(0, 1.0, 0, .505, n=28), .018, AMBER, 5)
    box(r, "naped", -.62, .3, 0, .36, .6, .5, EMER, .03)
    box(r, "naped_listwa", -.62, .61, 0, .38, .03, .52, GOLD)
    for i in range(3):
        box(r, "dioda", -.7+i*.08, .48, .256, .045, .03, .014, (GREEN, AMBER, AMBER)[i])
    for i in range(5):
        box(r, "zaluzja", -.62, .16+i*.055, .254, .24, .02, .014, INK)
    wire(r, [pts[0], (.7, .12, .3), (1.0, .04, .55), (1.25, .035, .4), (1.3, .035, .05)], .03, "mat_brk_sand", 5)


@model(5200, (.6, .25, 1))
def run28_lifeboat(r):
    # Szalupa 4,6 m na żurawikach, pod plandeką; spód stojaka y = 0, oś łodzi X.
    rows = []
    for i in range(11):
        x = -2.3+i*.46
        f = max(0, 1-(x/2.34)**2)**.6
        w, keel, rim = .78*f+.02, 1.02-.42*f, 1.52+.14*(x/2.3)**2
        rows.append([(x, rim, -w), (x, keel+.22, -w*.78), (x, keel, 0), (x, keel+.22, w*.78), (x, rim, w), (x, rim+.02, 0)])
    loft(r, "kadlub", rows, CREAM)
    for k in SIDES:
        wire(r, [(p[4 if k > 0 else 0][0], p[4 if k > 0 else 0][1], p[4 if k > 0 else 0][2]) for p in rows], .04, GOLD, 6)
    ridge = []
    for i in range(9):
        x = -2.0+i*.5
        f = max(0, 1-(x/2.3)**2)**.6
        ridge.append([(x, 1.55, -.76*f), (x, 1.78+.06*sin(i*2), 0), (x, 1.55, .76*f)])
    blanket(r, "plandeka", ridge, NAVY, .03)
    for x in (-1.4, 1.4):
        box(r, "siodlo", x, .5, 0, .12, 1.0, .7, WALNUT, .02)
        box(r, "stopa", x, .05, 0, .3, .1, 1.3, INK)
        wire(r, [(x, 0, -1.0), (x, 1.9, -1.0), (x, 2.5, -.8), (x, 2.75, -.3), (x, 2.7, .1)], .07, HULL, 8)
        wire(r, [(x, 2.68, .05), (x, 1.75, .02)], .02, "mat_brk_sand", 4)


@model(2600, (.8, .3, 1))
def run28_gangway(r):
    # Trap 3 × 2,4 m wzdłuż Z: deski z listwami, słupki i lina; wierzch y = 0.
    box(r, "poklad", 0, -.05, 0, 2.4, .1, 3.2, DECK)
    for i in range(8):
        box(r, "listwa", 0, .008, -1.4+i*.4, 2.2, .016, .06, BRASS)
    for k in SIDES:
        box(r, "belka", k*1.15, -.13, 0, .12, .2, 3.2, WALNUT)
        for z in (-1.45, 0, 1.45):
            rod(r, "slupek", (k*1.15, 0, z), (k*1.15, 1.0, z), .035, GOLD, 8)
            form(r, "galka", k*1.15, z, [(1.0, .02, .02, 0), (1.04, .06, .06, 0), (1.1, .06, .06, 0), (1.14, .01, .01, 0)], GOLD, 8)
        for z0, z1 in ((-1.45, 0), (0, 1.45)):
            wire(r, [(k*1.15, .95-.16*sin(pi*i/6), z0+(z1-z0)*i/6) for i in range(7)], .035, VELVET, 6)


@model(2600)
def run28_lifebuoy(r):
    # Koło ratunkowe z napisem, tył w z = 0.
    wire(r, ringpts(0, 0, .09, .3, "z", 28), .085, CREAM, 10)
    for i in range(4):
        a = tau*i/4+.785
        wire(r, ringpts(0, 0, .09, .3, "z", 4, a-.16, a+.16), .092, EMER, 10)
    lettering(r, "KARP", 0, -.05, .06, .13, GOLD)
    box(r, "tabliczka", 0, 0, .03, .42, .2, .03, NAVY)


def deck_lamp(r):
    form(r, "stopa", 0, 0, [(0, .22, .22, 0), (.08, .22, .22, 0), (.2, .1, .1, 0), (.5, .06, .06, 0), (2.3, .045, .045, 0)], NAVY, 12)
    for y in (.5, 1.4, 2.2):
        wire(r, ringpts(0, y, 0, .065, n=12), .018, GOLD, 5)
    for x, y in ((-.32, 2.25), (.32, 2.25), (0, 2.55)):
        wire(r, [(0, 2.1, 0), (x*.6, 2.05, 0), (x, 2.12, 0)] if x else [(0, 2.3, 0), (0, 2.4, 0), (0, 2.45, 0)], .025, GOLD, 6)
        form(r, "klosz", x, 0, [(y-.12, .03, .03, 0), (y-.07, .1, .1, 0), (y, .13, .13, 0), (y+.08, .1, .1, 0), (y+.13, .02, .02, 0)], WHITE, 12)


@model(2600, (.4, .1, 1))
def run28_deck_lamp(r):
    # Lampa pokładowa 2,7 m z trzema kulami (stoi też na run30).
    deck_lamp(r)


@model(2600, (.4, .1, 1))
def run28_lamp_cam(r):
    # Ta sama lampa z okiem domu: kamera kopułkowa w mosiężnej obejmie i pierścień czuwania.
    deck_lamp(r)
    form(r, "obejma", 0, 0, [(1.62, .06, .06, 0), (1.65, .12, .12, 0), (1.78, .12, .12, 0), (1.82, .06, .06, 0)], INK, 14)
    wire(r, ringpts(0, 1.715, 0, .124, n=20), .013, AMBER, 5)
    beam(r, "ramie_kamery", (0, 1.6, .05), (0, 1.52, .2), .03, .03, GOLD)
    form(r, "kopulka", 0, .2, [(1.4, .02, .02, 0), (1.42, .06, .06, 0), (1.48, .075, .075, 0), (1.52, .085, .085, 0), (1.55, .03, .03, 0)], INK, 12)


@model(5000, (.5, .25, 1))
def run28_chip_tower(r):
    # Rzeźba-osłona: trzy stosy wielkich żetonów (średnica 0,9 m), wys. 1,5 / 1,1 / 0,7 m.
    for x, z, n, mats in ((-.42, -.2, 10, (GOLD, INK)), (.48, -.28, 7, (EMER, CREAM)), (.1, .52, 5, (VELVET, GOLD))):
        for i in range(n):
            dx, dz = .03*sin(i*2.3+x), .03*cos(i*1.7+z)
            y = i*.15
            m = mats[i % 2]
            other = mats[1-i % 2]
            drum(r, "zeton", x+dx, z+dz, y+.005, y+.145, .44, m, 24)
            for j in range(8):
                a = tau*j/8+i*.3
                c, s = cos(a), sin(a)
                loft(r, "znak", [[(x+dx+q*c-w*s, yy, z+dz+q*s+w*c) for w, q in ((-.07, .4), (.07, .4), (.07, .452), (-.07, .452))] for yy in (y+.003, y+.148)], other)
        y = n*.15
        drum(r, "krag", x+.03*sin((n-1)*2.3+x), z+.03*cos((n-1)*1.7+z), y-.01, y+.008, .3, CREAM if mats[0] != CREAM else GOLD, 24)


@model(3000, (.5, .2, 1))
def run28_derrick(r):
    # Maszt ładunkowy 9,6 m; bom wzdłuż +X, blok liny w x = 3,6, y = 8,6.
    form(r, "stopa", 0, 0, [(0, .5, .5, 0), (.18, .5, .5, 0), (.3, .24, .24, 0), (9.2, .13, .13, 0), (9.6, .05, .05, 0)], HULL, 14)
    for y in (.5, 2.6, 8.9):
        wire(r, ringpts(0, y, 0, .24-.012*y, n=16), .03, GOLD, 6)
    beam(r, "bom", (.1, 2.7, 0), (3.6, 8.6, 0), .16, .2, WALNUT)
    wire(r, [(0, 9.3, 0), (3.6, 8.65, 0)], .02, TRIM, 4)
    wire(r, [(0, 9.1, 0), (1.9, 5.85, 0)], .02, TRIM, 4)
    disc(r, 3.6, 8.5, -.08, .16, .16, BRASS, 14)
    box(r, "wciagarka", .45, .55, 0, .4, .4, .5, EMER, .04)
    rod(r, "beben", (.45, .85, -.3), (.45, .85, .3), .16, "mat_brk_sand", 12)
    form(r, "lampa", 0, 0, [(9.55, .05, .05, 0), (9.62, .11, .11, 0), (9.74, .09, .09, 0), (9.8, .02, .02, 0)], AMBER, 10)


@model(7500, (.4, .25, 1))
def run28_tank(r):
    # Akwarium właściciela 2,2 × 0,9 × 1,95 m; karp pływa jako osobny element w y 1,2.
    box(r, "szafka", 0, .35, 0, 2.2, .7, .9, WALNUT, .02)
    for x in (-.72, 0, .72):
        panel(r, "drzwiczki", x, .36, .455, .62, .5, .02, .03, EMER)
        box(r, "uchwyt", x+.22, .36, .475, .03, .12, .02, GOLD)
    box(r, "rama", 0, .74, 0, 2.24, .08, .94, GOLD, .01)
    box(r, "szklo", 0, 1.25, 0, 2.14, .94, .84, GLASS)
    box(r, "piasek", 0, .81, 0, 2.1, .07, .8, "mat_brk_sand")
    box(r, "pokrywa", 0, 1.76, 0, 2.24, .09, .94, WALNUT, .015)
    box(r, "swiatlo", 0, 1.708, 0, 1.9, .015, .3, WHITE)
    for sx in SIDES:
        for sz in SIDES:
            box(r, "slupek", sx*1.09, 1.25, sz*.44, .05, .95, .05, GOLD)
    for x, h, k in ((-.85, .55, 1), (-.7, .35, -1), (.8, .5, -1), (.9, .3, 1)):
        blanket(r, "wodorost", [[(x+.05*k*sin(t*1.5)-.035*(1-t/6), .84+h*t/5, .1*k), (x+.05*k*sin(t*1.5)+.035*(1-t/6), .84+h*t/5, .1*k+.02)] for t in range(6)], "mat_bio_leaf", .01)
    form(r, "wieza", .35, -.15, [(.82, .13, .13, 0), (1.05, .11, .11, 0), (1.07, .15, .15, 0), (1.13, .15, .15, 0), (1.14, .02, .02, 0)], CREAM, 8)
    # Czapka kapitana na pokrywie.
    form(r, "czapka", -.55, 0, [(1.81, .15, .15, 0), (1.87, .15, .15, 0), (1.9, .2, .19, 0), (1.95, .18, .17, 0), (1.96, .02, .02, 0)], LINEN, 16)
    form(r, "otok", -.55, 0, [(1.812, .156, .156, 0), (1.865, .156, .156, 0)], NAVY, 16)
    prism(r, "daszek", [(-.55+.17*cos(a), .06+.2*sin(a)) for a in (pi*i/8 for i in range(9))], "y", 1.808, 1.822, INK)
    rod(r, "znaczek", (-.55, 1.9, .15), (-.55, 1.9, .2), .03, GOLD, 8)
    # Podtrzymywanie życia właściciela: wieża z ekranem i pompą, przewody w pokrywie, butla z tlenem, czujnik w wodzie.
    box(r, "wieza", 1.42, .96, -.04, .52, 1.92, .78, INK, .03)
    box(r, "wieza_czolo", 1.42, .96, .36, .44, 1.8, .03, EMER, .01)
    for y in (.06, 1.9):
        box(r, "wieza_listwa", 1.42, y, -.03, .56, .05, .84, GOLD, .01)
    display(r, 1.42, 1.46, .4, .36, .54, "mat_screen_run28_vitals", deep=.04)
    rod(r, "pompa", (1.42, .84, .3), (1.42, .84, .44), .15, BRASS, 20)
    wire(r, ringpts(1.42, .84, .445, .11, "z", 22), .014, GREEN, 5)
    for i in range(6):
        a = tau*i/6
        beam(r, "lopatka", (1.42+.03*cos(a), .84+.03*sin(a), .447), (1.42+.09*cos(a+.5), .84+.09*sin(a+.5), .447), .025, .006, INK, up=(0, 0, 1))
    for i in range(4):
        box(r, "zaluzja", 1.42, .3+i*.08, .38, .32, .03, .014, INK)
    for z, dy in ((-.2, 0), (0, .06), (.2, .02)):
        wire(r, [(1.42, 1.93, z), (1.36, 2.12+dy, z), (1.0, 2.14+dy, z), (.78, 2.0, z*.8), (.76, 1.8, z*.8)], .032, (INK, "mat_vlt_leather", INK)[round(z*5)+1], 7)
        rod(r, "zlaczka", (.76, 1.78, z*.8), (.76, 1.86, z*.8), .05, GOLD, 10)
    rod(r, "butla", (-1.32, .1, -.12), (-1.32, 1.2, -.12), .14, BRASS, 16)
    form(r, "szyjka", -1.32, -.12, [(1.18, .13, .13, 0), (1.3, .06, .06, 0), (1.4, .04, .04, 0), (1.42, .01, .01, 0)], BRASS, 14)
    for y in (.3, .95):
        wire(r, ringpts(-1.32, y, -.12, .15, n=18), .018, INK, 5)
    form(r, "stopka", -1.32, -.12, [(0, .17, .17, 0), (.1, .17, .17, 0)], INK, 16)
    wire(r, [(-1.32, 1.4, -.12), (-1.3, 1.95, -.1), (-1.0, 2.0, -.06), (-.92, 1.8, -.05)], .022, INK, 6)
    disc(r, -1.32, 1.1, 0, .06, .03, GOLD, 14)
    disc(r, -1.32, 1.1, .03, .045, .004, GREEN, 14)
    for i in range(9):
        x, z = .82+.05*sin(i*2.1), -.1+.05*cos(i*1.7)
        form(r, "babel", x, z, [(.9+i*.085, .004, .004, 0), (.915+i*.085, .017, .017, 0), (.93+i*.085, .004, .004, 0)], WHITE, 6)
    wire(r, [(.45, 1.72, .2), (.46, 1.5, .2), (.42, 1.42, .2)], .008, INK, 4)
    form(r, "czujnik", .42, .2, [(1.36, .008, .008, 0), (1.39, .024, .024, 0), (1.43, .008, .008, 0)], GREEN, 8)


@model(4000, (.5, .3, 1))
def run28_crate(r):
    # Skrzynia żetonów 1,9 × 1,66 × 1,6 m w linowej siatce; pokrywa rozchylona.
    box(r, "pudlo", 0, .62, 0, 1.8, 1.2, 1.5, WALNUT, .02)
    for k in SIDES:
        for x in (-.82, 0, .82):
            box(r, "okucie", x, .62, k*.765, .12, 1.22, .03, GOLD)
        for z in (-.6, .6):
            box(r, "okucie", k*.915, .62, z, .03, 1.22, .12, GOLD)
        for y in (.1, 1.14):
            box(r, "listwa", 0, y, k*.77, 1.84, .1, .03, BRASS)
    for i in range(16):
        x, z = -.72+(i % 8)*.2, -.45+(i//8)*.8+.08*(i % 3)
        for j in range(2+i % 3):
            drum(r, "zeton", x+.02*j, z, 1.2+j*.035, 1.232+j*.035, .13, (GOLD, CREAM, EMER, VELVET)[(i+j) % 4], 12)
    chunk(r, "pokrywa", (0, 1.42, -.42), (1.84, .08, .9), (-24, 0, 0), WALNUT)
    for x in (-.8, .8):
        for z in (-.7, .7):
            wire(r, [(x*1.16, .05, z*1.13), (x*1.16, 1.2, z*1.13), (x*.4, 1.62, z*.3), (0, 1.66, 0)], .02, "mat_brk_sand", 5)


# ───────────── bliska przyszłość dołożona do starego parowca ─────────────

@model(3600, (.8, .4, 1))
def run28_croupier_arm(r):
    # Ramię krupiera na obręczy ruletki: podstawa w y = 0, sięga ku +Z nad pola i trzyma kulkę.
    form(r, "podstawa", 0, 0, [(0, .19, .19, 0), (.05, .19, .19, 0), (.1, .15, .15, 0), (.24, .13, .13, 0)], EMER, 16)
    for y in (.06, .2):
        wire(r, ringpts(0, y, 0, .165 if y < .1 else .135, n=20), .014, GOLD, 5)
    a, b, c = (0, .3, 0), (0, .98, -.12), (0, .74, .72)
    for x in SIDES:
        prism(r, "jarzmo", [(-.09, .18), (.09, .18), (.06, .38), (-.06, .38)], "x", x*.085-.02, x*.085+.02, GOLD)
    limb(r, a, b, .075, .058)
    limb(r, b, c, .058, .042, CREAM)
    joint(r, a, "x", .1, .14)
    joint(r, b, "x", .085, .15)
    joint(r, c, "x", .062, .12)
    # Nadgarstek i trzy palce z kulką.
    rod(r, "nadgarstek", c, (0, .56, .8), .036, INK, 10)
    form(r, "dlon", 0, .81, [(.5, .055, .055, 0), (.54, .07, .07, 0), (.58, .05, .05, 0)], GOLD, 12)
    for i in range(3):
        t = tau*i/3+.3
        wire(r, [(.05*cos(t), .53, .81+.05*sin(t)), (.095*cos(t), .45, .81+.095*sin(t)), (.055*cos(t), .37, .81+.055*sin(t))], .013, GOLD, 6)
    form(r, "kulka", 0, .81, [(.33, .01, .01, 0), (.355, .05, .05, 0), (.4, .068, .068, 0), (.445, .05, .05, 0), (.47, .01, .01, 0)], WHITE, 12)
    wire(r, ringpts(0, .585, .81, .06, n=16), .009, VIOLET, 4)


@model(17000, (.3, .35, 1))
def run28_holo_wheel(r):
    # Hologram nad wirnikiem (środek pierścienia w y = 0): numery koła i wynik 41, którego na kole nie ma.
    q = 1.42
    for i, n in enumerate(WHEEL):
        a = tau*i/37
        letters(r, n, q*cos(a), -.085, q*sin(a), .23, GREEN if n == "0" else WHITE if i % 2 else AMBER, yaw=pi/2-a)
        rod(r, "podzialka", (q*cos(a+tau/74), -.16, q*sin(a+tau/74)), (q*cos(a+tau/74), -.1, q*sin(a+tau/74)), .006, VIOLET, 4)
    for y, k, w in ((-.17, 0, .011), (.17, 0, .011), (.23, .06, .005), (-.23, -.08, .005)):
        wire(r, ringpts(0, y, 0, q+k, n=72), w, VIOLET, 4)
    # Wynik z obu stron i jego ramka.
    for yaw in (0, pi):
        letters(r, "41", 0, .02, .035*cos(yaw), 1.15, GREEN, yaw=yaw)
    for k in range(3):
        for a0 in (.35, pi+.35):
            wire(r, ringpts(0, .4, 0, .82+.05*k, "z", 16, a0+.12*k, a0+pi-.7-.12*k), .011-.002*k, VIOLET, 4)
    # Kulka na orbicie ze smugą.
    a = 1.1
    form(r, "kulka", 1.13*cos(a), 1.13*sin(a), [(-.07, .01, .01, 0), (-.04, .055, .055, 0), (0, .07, .07, 0), (.04, .055, .055, 0), (.07, .01, .01, 0)], WHITE, 10)
    for k, w in ((0, .018), (1, .012), (2, .007)):
        wire(r, ringpts(0, 0, 0, 1.13, "y", 6, a-.12-.42*k, a-.12-.42*(k+1)), w, WHITE, 4)
    # Snop projektora: cienkie promienie od soczewki.
    for i in range(12):
        t = tau*i/12
        rod(r, "promien", (.1*cos(t), -.62, .1*sin(t)), ((q-.05)*cos(t), -.2, (q-.05)*sin(t)), .0035, VIOLET, 3)


@model(9000, (.95, .12, .5))
def run28_holo_carp(r):
    # Karp-hologram 5 m: szkielet z linii światła, pysk ku +Z, środek w początku układu.
    def spine(t):
        return .34*sin(t*4.4-.5)*(.25+t), .1*sin(t*3.1), 2.15-3.6*t

    def ring(t, k=1.0, n=18):
        x, y, z = spine(t)
        h, w = fish_section(t)
        return [(x+k*w*cos(a)*(1-.12*sin(a)), y+k*h*sin(a), z) for a in (tau*j/n for j in range(n+1))]
    for i in range(12):
        t = .015+.985*(i/11)**1.05
        wire(r, ring(t), .026, AMBER, 4)
    for j in range(8):
        a = tau*(j+.5)/8
        wire(r, [ring(i/16, n=16)[0] and (spine(i/16)[0]+fish_section(i/16)[1]*cos(a)*(1-.12*sin(a)), spine(i/16)[1]+fish_section(i/16)[0]*sin(a), spine(i/16)[2]) for i in range(17)], .024, AMBER, 4)
    # Łuski: łuki na bokach między żebrami.
    for row in range(8):
        t = .28+row*.075
        x, y, z = spine(t)
        h, w = fish_section(t)
        for k in SIDES:
            for j in range(4):
                b = -.75+j*.46+(.23 if row % 2 else 0)
                s = .13*(1-.5*t)
                wire(r, [(x+k*w*cos(b+s*2.2*u)*1.03, y+h*sin(b+s*2.2*u)*1.03, z-s*1.9*(1-u*u)) for u in (-1, -.5, 0, .5, 1)], .018, GOLD_LIGHT, 3)
    # Oczy, wąsy, skrzela.
    for k in SIDES:
        x, y, z = spine(.09)
        h, w = fish_section(.09)
        wire(r, ringpts(x+k*w*1.02, y+.08, z, .07, "x", 12), .03, WHITE, 4)
        x, y, z = spine(0)
        wire(r, [(x+k*.07, y-.04, z), (x+k*.24, y-.2, z+.22), (x+k*.36, y-.42, z+.16), (x+k*.42, y-.55, z)], .024, AMBER, 4)
        x, y, z = spine(.2)
        h, w = fish_section(.2)
        wire(r, [(x+k*w*1.04*cos(a), y+h*sin(a), z-.1*cos(a)) for a in (-1+i*.25 for i in range(9))], .03, AMBER, 4)
        # Płetwy parzyste.
        for t0, size, drop in ((.27, 1.0, .5), (.6, .62, .4)):
            x, y, z = spine(t0)
            h, w = fish_section(t0)
            root = (x+k*w*.8, y-h*.5, z)
            tips = [(root[0]+k*size*(.72-.05*i), root[1]-size*drop*(.4+.09*i), root[2]-size*(.12+.16*i)) for i in range(6)]
            for tip in tips:
                wire(r, [root, tip], .02, VIOLET, 3)
            wire(r, tips, .026, VIOLET, 4)
    tops = []
    for i in range(10):
        t = .3+i*.05
        x, y, z = spine(t)
        h, _ = fish_section(t)
        tip = (x, y+h+.52*(1-(i/9)**1.5)+.06, z-.16)
        tops.append(tip)
        wire(r, [(x, y+h*.95, z), tip], .02, VIOLET, 3)
    wire(r, tops, .026, VIOLET, 4)
    x, y, z = spine(1)
    for s in SIDES:
        tips = []
        for i in range(7):
            f = i/6
            tips.append((x+.18*(1-f), y+s*(.12+.95*(1-f)**.9), z-.5-.85*(1-f*.6)))
            wire(r, [(x, y+s*.1*(1-f), z), tips[-1]], .022, VIOLET, 3)
        wire(r, tips, .028, VIOLET, 4)


@model(9000, (.35, .25, 1))
def run28_dealer(r):
    # Krupier-automat 1,95 m wpięty za stołem: słup zamiast nóg, kamizelka z emalii, daszek i świecące oczy. Blat od z = 0,22.
    form(r, "stopa", 0, 0, [(0, .3, .22, 0), (.05, .3, .22, 0), (.09, .2, .16, 0), (.13, .12, .11, 0)], INK, 18)
    wire(r, [(.29*cos(a), .06, .21*sin(a)) for a in (tau*i/20 for i in range(21))], .014, GOLD, 5)
    form(r, "slup", 0, 0, [(.12, .09, .09, 0), (.72, .075, .075, 0)], EMER, 12)
    for y in (.3, .5):
        wire(r, ringpts(0, y, 0, .09, n=14), .014, GOLD, 5)
    wire(r, [(.02, .7, -.12), (.05, .4, -.16), (.03, .1, -.15), (.16, .03, -.18)], .02, INK, 6)
    form(r, "biodra", 0, 0, [(.7, .08, .08, 0), (.76, .15, .11, 0), (.86, .16, .12, 0), (.92, .12, .1, 0)], INK, 16)
    wire(r, [(.165*cos(a), .84, .125*sin(a)) for a in (tau*i/18 for i in range(19))], .013, AMBER, 5)
    form(r, "tors", 0, 0, [(.92, .14, .11, 0), (1.05, .18, .13, 0), (1.24, .235, .155, 0), (1.38, .25, .155, 0), (1.47, .19, .12, 0), (1.51, .08, .07, 0)], EMER, 18)
    # Gors koszuli, klapy, guziki, mucha.
    prism(r, "gors", [(0, .98), (.085, 1.2), (.1, 1.44), (-.1, 1.44), (-.085, 1.2)], "z", .1, .163, CREAM)
    for k in SIDES:
        beam(r, "klapa", (k*.1, 1.45, .142), (k*.012, .99, .15), .035, .03, GOLD, up=(0, 0, 1))
        prism(r, "mucha", [(0, 1.475), (k*.085, 1.515), (k*.085, 1.435)], "z", .13, .165, VELVET)
        for i in range(3):
            # Naramiennik z trzech łusek.
            form(r, "luska", k*(.27+.035*i), 0, [(1.44-.045*i, .02, .02, 0), (1.43-.045*i, .085, .1, 0), (1.38-.045*i, .1, .115, 0), (1.35-.045*i, .095, .11, 0)], GOLD if i % 2 == 0 else BRASS, 12)
    for y in (1.12, 1.24, 1.36):
        rod(r, "guzik", (0, y, .16), (0, y, .176), .014, AMBER, 8)
    # Głowa: emaliowana maska, szczelina z oczami, zielony daszek krupiera.
    rod(r, "szyja", (0, 1.5, 0), (0, 1.62, 0), .05, INK, 10)
    for y in (1.53, 1.565, 1.6):
        wire(r, ringpts(0, y, 0, .055, n=12), .009, BRASS, 4)
    form(r, "glowa", 0, 0, [(1.6, .06, .07, .01), (1.65, .1, .115, .01), (1.75, .118, .13, .005), (1.86, .115, .125, 0), (1.94, .07, .08, 0), (1.96, .02, .02, 0)], CREAM, 16)
    chunk(r, "szczelina", (0, 1.765, .118), (.18, .05, .035), (0, 0, 0), INK)
    for k in SIDES:
        rod(r, "oko", (k*.045, 1.765, .13), (k*.045, 1.765, .142), .018, AMBER, 10)
        rod(r, "ucho", (k*.112, 1.75, 0), (k*.135, 1.75, 0), .042, GOLD, 12)
        rod(r, "ucho_led", (k*.135, 1.75, 0), (k*.14, 1.75, 0), .022, AMBER, 10)
    beam(r, "usta", (-.03, 1.675, .122), (.03, 1.675, .122), .012, .012, GOLD)
    wire(r, [(.12*cos(a), 1.845, .13*sin(a)) for a in (tau*i/18 for i in range(19))], .013, GOLD, 5)
    prism(r, "daszek", [(.15*cos(a), .06+.19*sin(a)) for a in (pi*i/10 for i in range(11))], "y", 1.828, 1.842, EMER)
    # Ramiona: prawe podaje wachlarz kart, lewe przesuwa żetony.
    for k in SIDES:
        sh, el, ha = (k*.29, 1.36, 0), (k*.4, 1.1, .16), (k*.22, 1.03, .5)
        limb(r, sh, el, .056, .046, CREAM)
        limb(r, el, ha, .046, .034, EMER)
        joint(r, sh, "z", .062, .12)
        joint(r, el, "x", .056, .1)
        joint(r, ha, "y", .036, .05)
        for i in range(4):
            u = (i-1.5)*.024
            wire(r, [(ha[0]+u, 1.03, .52), (ha[0]+u*1.5, 1.025, .58), (ha[0]+u*1.3-k*.01, .99, .625)], .0085, GOLD, 5)
    for i in range(5):
        chunk(r, "karta", (-.22+(i-2)*.035, 1.07, .6+.004*i), (.085, .13, .004), (-18, 0, (2-i)*13), CREAM)
        chunk(r, "znak", (-.22+(i-2)*.035, 1.075, .6035+.004*i), (.03, .03, .004), (-18, 0, (2-i)*13+45), (EMER, GOLD, INK, GOLD, EMER)[i])
    chips(r, .22, .93, .62, 6, (GOLD, CREAM))


@model(3600, (.3, .2, 1))
def run28_bar_rail(r):
    # Szyna barmana 6,6 m pod sufitem (y = 0): dwa mosiężne tory, wsporniki, łańcuch kablowy i światło blatu.
    for z in SIDES:
        box(r, "tor", 0, -.17, z*.14, 6.6, .06, .05, GOLD)
        box(r, "led", 0, -.206, z*.14, 6.5, .012, .022, VIOLET)
    for i in range(7):
        x = -3.15+i*1.05
        box(r, "wspornik", x, -.07, 0, .07, .14, .4, INK)
        box(r, "stopka", x, -.012, 0, .18, .024, .46, BRASS)
    for i in range(33):
        box(r, "ogniwo", -3.2+i*.115 if i < 28 else -3.2+27*.115, -.1-(i-27)*.05 if i > 27 else -.1, .24, .1, .045, .05, INK if i % 2 else "mat_brk_dark")
    for x in (-3.3, 3.3):
        box(r, "odbojnik", x, -.15, 0, .06, .16, .4, EMER, .01)
        rod(r, "dioda", (x, -.15, .2), (x, -.15, .212), .025, AMBER, 10)


@model(9500, (.3, .05, 1))
def run28_barman(r):
    # Barman-automat jeżdżący po szynie: zaczep w y = 0, brzuch-karafka, wąsy, muszka i cztery ręce. Przód ku +Z.
    slab(r, "wozek", 0, -.3, 0, .56, .12, .4, .08, EMER)
    for x in SIDES:
        for z in SIDES:
            rod(r, "rolka", (x*.18, -.14, z*.1), (x*.18, -.14, z*.18), .05, BRASS, 12)
    box(r, "wozek_led", 0, -.25, .203, .4, .02, .012, AMBER)
    for y0, y1, q, m in ((-.3, -.62, .085, GOLD), (-.55, -.86, .065, CREAM), (-.82, -1.08, .05, INK)):
        form(r, "teleskop", 0, 0, [(y1, q, q, 0), (y0, q, q, 0)], m, 14)
        wire(r, ringpts(0, y1, 0, q+.008, n=16), .013, GOLD, 5)
    wire(r, [(.1, -.3, -.12), (.18, -.6, -.16), (.1, -.9, -.13), (.16, -1.2, -.14)], .018, INK, 6)
    # Głowa: porcelanowa, z monoklem i mosiężnymi wąsami.
    form(r, "glowa", 0, .02, [(-1.36, .07, .07, 0), (-1.32, .13, .13, 0), (-1.2, .155, .155, 0), (-1.08, .13, .13, 0), (-1.03, .06, .06, 0)], CREAM, 18)
    wire(r, ringpts(0, -1.09, .02, .135, n=20), .015, GOLD, 5)
    for k in SIDES:
        rod(r, "oko", (k*.058, -1.18, .15), (k*.058, -1.18, .182), .034, INK, 12)
        rod(r, "zrenica", (k*.058, -1.18, .182), (k*.058, -1.18, .188), .02, WHITE, 10)
        wire(r, [(0, -1.262, .175), (k*.05, -1.272, .178), (k*.1, -1.25, .165), (k*.13, -1.215, .14)], .015, GOLD, 6)
    wire(r, ringpts(.058, -1.18, .186, .045, "z", 18), .008, GOLD, 5)
    # Tułów: emaliowane barki, szklany brzuch z bursztynową nalewką, kurek pod spodem.
    form(r, "barki", 0, 0, [(-1.62, .24, .19, 0), (-1.55, .29, .2, 0), (-1.45, .25, .18, 0), (-1.38, .1, .1, 0), (-1.35, .07, .07, 0)], EMER, 20)
    form(r, "nalewka", 0, 0, [(-2.04, .1, .1, 0), (-1.96, .19, .17, 0), (-1.82, .225, .19, 0), (-1.72, .215, .18, 0)], AMBER, 18)
    for i in range(10):
        a = tau*i/10
        wire(r, [(.215*cos(a), -1.62, .19*sin(a)), (.25*cos(a), -1.8, .215*sin(a)), (.215*cos(a), -1.97, .19*sin(a)), (.09*cos(a), -2.09, .09*sin(a))], .013, GOLD, 5)
    for y, q in ((-1.63, .23), (-1.97, .215)):
        wire(r, [(q*cos(a), y, q*.86*sin(a)) for a in (tau*i/22 for i in range(23))], .02, GOLD, 6)
    form(r, "kurek", 0, 0, [(-2.24, .022, .022, 0), (-2.18, .03, .03, 0), (-2.14, .09, .09, 0), (-2.07, .11, .11, 0)], BRASS, 14)
    beam(r, "kurek_dzwignia", (-.07, -2.17, .03), (.07, -2.17, .03), .02, .02, INK)
    for k in SIDES:
        prism(r, "mucha", [(0, -1.42), (k*.1, -1.37), (k*.1, -1.475)], "z", .16, .2, VELVET)
    rod(r, "wezel", (0, -1.42, .16), (0, -1.42, .21), .022, GOLD, 8)
    # Cztery ręce: shaker, kieliszek, ściereczka, butelka.
    hands = []
    for k, sh, el, ha, m in ((1, (.29, -1.5, .02), (.54, -1.6, .12), (.42, -1.5, .42), CREAM), (-1, (-.29, -1.5, .02), (-.52, -1.72, .16), (-.36, -1.78, .5), CREAM),
                             (1, (.24, -1.66, -.02), (.5, -1.88, .08), (.52, -1.86, .42), EMER), (-1, (-.24, -1.66, -.02), (-.56, -1.7, -.02), (-.74, -1.42, .16), EMER)):
        limb(r, sh, el, .048, .038, m)
        limb(r, el, ha, .038, .028, m)
        joint(r, sh, "z", .056, .1)
        joint(r, el, "z", .046, .08)
        joint(r, ha, "z", .032, .05)
        hands.append(ha)
    x, y, z = hands[0]
    form(r, "shaker", x-.02, z+.09, [(y-.12, .05, .05, 0), (y+.08, .068, .068, 0), (y+.1, .06, .06, 0), (y+.17, .035, .035, 0), (y+.22, .03, .03, 0), (y+.23, .01, .01, 0)], TRIM, 14)
    wire(r, ringpts(x-.02, y+.09, z+.09, .068, n=16), .008, GOLD, 5)
    x, y, z = hands[1]
    form(r, "kielich", x, z+.08, [(y-.13, .05, .05, 0), (y-.12, .012, .012, 0), (y, .01, .01, 0), (y+.03, .05, .05, 0), (y+.12, .065, .065, 0)], GREEN, 12)
    x, y, z = hands[2]
    blanket(r, "sciereczka", [[(x-.1+.05*j, y+.03-.045*i-.012*sin(j*2), z+.06+.03*sin(i*1.4+j)) for j in range(5)] for i in range(5)], LINEN, .008)
    x, y, z = hands[3]
    form(r, "butelka", x, z+.07, [(y-.16, .05, .05, 0), (y+.06, .052, .052, 0), (y+.12, .02, .02, 0), (y+.22, .018, .018, 0)], VELVET, 12)


@model(5200, (.4, .2, 1))
def run28_cook_arm(r):
    # Ramię kuchenne pod sufitem (y = 0): dwa człony, nóż do filetów i lampka robocza; pracuje przed +Z.
    form(r, "kolnierz", 0, 0, [(-.05, .26, .26, 0), (0, .26, .26, 0)], INK, 20)
    form(r, "kolumna", 0, 0, [(-.42, .13, .13, 0), (-.05, .16, .16, 0)], CREAM, 16)
    for y in (-.08, -.38):
        wire(r, ringpts(0, y, 0, .165 if y > -.1 else .14, n=20), .015, BRASS, 5)
    a, b, c = (0, -.52, 0), (0, -1.05, -.42), (0, -1.55, .3)
    limb(r, a, b, .085, .07, CREAM, BRASS)
    limb(r, b, c, .066, .045, CREAM, BRASS)
    joint(r, a, "x", .12, .2, AMBER, BRASS)
    joint(r, b, "x", .095, .18, AMBER, BRASS)
    joint(r, c, "x", .066, .13, AMBER, BRASS)
    rod(r, "nadgarstek", c, (0, -1.72, .36), .036, INK, 10)
    form(r, "glowica", 0, .37, [(-1.86, .05, .05, 0), (-1.82, .085, .085, 0), (-1.74, .085, .085, 0), (-1.7, .04, .04, 0)], EMER, 14)
    wire(r, ringpts(0, -1.83, .37, .08, n=18), .01, WHITE, 5)
    prism(r, "noz", [(.34, -1.86), (.4, -1.86), (.41, -2.1), (.37, -2.18), (.345, -2.1)], "x", -.005, .005, TRIM)
    beam(r, "chwytak", (.07, -1.8, .37), (.13, -2.0, .42), .02, .03, BRASS)
    beam(r, "chwytak", (-.07, -1.8, .37), (-.13, -2.0, .42), .02, .03, BRASS)
    wire(r, [(.06, -.1, -.1), (.16, -.55, -.3), (.12, -1.0, -.56), (.1, -1.25, -.2), (.06, -1.6, .26)], .018, INK, 6)
    # Fartuch z emblematem: to nadal kuchnia na eleganckim statku.
    box(r, "tabliczka", 0, -.24, .15, .16, .09, .02, GOLD, .005)


def holo_slot(top, accent, sign):
    def build(r):
        # Automat nowej generacji 0,74 × 0,8 × 2,3 m: wygięty ekran od pulpitu po daszek i hologram nagrody nad koroną.
        def curve(t):
            # t 0…1 od pulpitu do daszka: wklęsły łuk (y, z).
            return 1.03+.84*t, .285-.46*t*(1-t)-.02*t+.03*t*t
        front = [(z, y) for y, z in (curve(i/8) for i in range(9))]
        prism(r, "korpus", [(.3, 0), (.3, .58), (.42, .74), (.43, .9), (.31, .985)]+front+[(.31, 1.93), (.2, 2.0), (-.34, 2.0), (-.34, 0)], "x", -.35, .35, top)
        sheet(r, "ekran", [[(x, curve(1-i/10)[0], curve(1-i/10)[1]+.008) for x in (-.3, .3)] for i in range(11)], "mat_screen_run28_slot")
        for k in SIDES:
            wire(r, [(k*.325, curve(i/8)[0], curve(i/8)[1]+.012) for i in range(9)], .017, accent, 6)
            # Boczne lizeny art déco: trzy stopnie.
            for i, (z, y0, y1) in enumerate(((.12, .1, 1.9), (.02, .1, 1.72), (-.08, .1, 1.54))):
                box(r, "lizena", k*.357, (y0+y1)/2, z, .022, y1-y0, .05, GOLD if i % 2 == 0 else BRASS)
            beam(r, "krawedz", (k*.34, .03, .302), (k*.34, .57, .302), .024, .024, GOLD)
        # Pulpit: duży przycisk losowania, czytnik dłoni, dwa klawisze.
        rod(r, "przycisk_kolnierz", (.17, .925, .375), (.17, .955, .36), .075, GOLD, 18)
        rod(r, "przycisk", (.17, .95, .362), (.17, .978, .35), .055, AMBER, 16)
        chunk(r, "czytnik", (-.14, .945, .37), (.2, .02, .115), (28, 0, 0), INK)
        for u in (-.045, -.015, .015, .045):
            chunk(r, "palec", (-.14+u, .969, .352), (.019, .006, .055), (28, 0, 0), accent)
        chunk(r, "dlon", (-.14, .946, .396), (.1, .006, .035), (28, 0, 0), accent)
        # Fartuch: wachlarz z listew i świetlny łuk, tacka wypłat.
        for i in range(7):
            a = pi*(i+.5)/7
            beam(r, "wachlarz", (.05*cos(a), .1+.05*sin(a), .305), (.27*cos(a), .1+.27*sin(a), .305), .02, .014, GOLD, up=(0, 0, 1))
        wire(r, [(.29*cos(a), .1+.29*sin(a), .31) for a in (pi*i/16 for i in range(17))], .012, accent, 5)
        box(r, "tacka", 0, .47, .34, .42, .04, .12, BRASS, .008)
        box(r, "wylot", 0, .535, .3, .3, .08, .012, INK)
        for i, (x, z) in enumerate(((-.11, .34), (-.03, .37), (.07, .33), (.13, .36))):
            chips(r, x, .49, z, 1+i % 3, (GOLD, CREAM), .026)
        # Korona i projektor nagrody.
        for i, w in enumerate((.6, .44, .28)):
            box(r, "korona", 0, 2.018+i*.036, .02, w, .036, .3-.06*i, GOLD if i % 2 == 0 else INK)
        form(r, "soczewka", 0, .02, [(2.108, .06, .06, 0), (2.125, .045, .045, 0), (2.135, .01, .01, 0)], WHITE, 12)
        if sign == "ryba":
            pts = [(.2, 0), (.12, .07), (0, .09), (-.1, .045), (-.2, .1), (-.17, 0), (-.2, -.1), (-.1, -.045), (0, -.09), (.12, -.07), (.2, 0)]
            wire(r, [(x, 2.29+y, .02) for x, y in pts], .01, accent, 5)
            wire(r, ringpts(.12, 2.31, .02, .013, "z", 8), .007, WHITE, 4)
            for x in (-.02, .05):
                wire(r, [(x+.03*cos(a), 2.29+.065*sin(a), .02) for a in (-pi/2+pi*i/6 for i in range(7))], .006, accent, 4)
        elif sign == "koniczyna":
            for i in range(4):
                a = tau*i/4+pi/4
                wire(r, ringpts(.068*cos(a), 2.31+.068*sin(a), .02, .058, "z", 14), .01, accent, 5)
            wire(r, [(0, 2.3, .02), (.02, 2.22, .02), (.055, 2.18, .02)], .01, accent, 5)
        else:
            for q, w in ((.12, .011), (.08, .006)):
                wire(r, ringpts(0, 2.29, .02, q, "z", 22), w, accent, 5)
            letters(r, "41", 0, 2.255, .02, .1, accent)
            letters(r, "41", 0, 2.255, .02, .1, accent, yaw=pi)
    return build


for _n, _top, _a, _s in (("run28_slot_holo_a", EMER, AMBER, "ryba"), ("run28_slot_holo_b", VELVET, GREEN, "koniczyna"), ("run28_slot_holo_c", NAVY, VIOLET, "zeton")):
    _b = holo_slot(_top, _a, _s)
    _b.__name__ = _n
    model(5200, (.5, .2, 1))(_b)


@model(8500, (.35, .2, 1))
def run28_sorter(r):
    # Liczarka żetonów 1,7 × 0,7 × 2,1 m: lej, pięć szklanych rur ze stosami, ekran i szuflady; tył w −Z.
    box(r, "szafa", 0, .42, -.02, 1.7, .84, .66, WALNUT, .02)
    for x in (-.55, 0, .55):
        panel(r, "szuflada", x, .44, .32, .48, .6, .03, .035, EMER)
        box(r, "uchwyt", x, .58, .345, .18, .025, .025, GOLD)
        box(r, "led", x, .7, .338, .4, .014, .01, AMBER)
    box(r, "blat", 0, .86, 0, 1.76, .05, .72, NERO, .01)
    box(r, "plecy", 0, 1.48, -.29, 1.7, 1.2, .1, INK, .01)
    for x in (-.84, .84):
        box(r, "slup", x, 1.46, -.1, .06, 1.18, .36, WALNUT, .01)
        box(r, "slup_listwa", x, 1.46, .085, .066, 1.18, .02, GOLD)
    box(r, "zwienczenie", 0, 2.03, -.1, 1.76, .1, .44, WALNUT, .015)
    box(r, "zwienczenie_led", 0, 1.97, .11, 1.6, .016, .014, VIOLET)
    for i in range(5):
        x = -.68+i*.19
        n = (22, 13, 27, 17, 24)[i]
        mats = ((GOLD, CREAM), (EMER, CREAM), (VELVET, GOLD), (INK, GOLD), (CREAM, GOLD))[i]
        chips(r, x, .9, -.08, n, mats, .062, .03)
        for k in range(4):
            a = tau*k/4+.785
            rod(r, "pret", (x+.078*cos(a), .885, -.08+.078*sin(a)), (x+.078*cos(a), 1.93, -.08+.078*sin(a)), .007, BRASS, 5)
        for y in (.9, 1.92):
            wire(r, ringpts(x, y, -.08, .08, n=16), .014, GOLD, 5)
        wire(r, ringpts(x, .93+n*.03, -.08, .084, n=16), .008, AMBER, 4)
    display(r, .54, 1.55, -.14, .5, .32, "mat_screen_run28_sorter", lean=.1)
    # Podajnik: lej z żetonami i ramię chwytające.
    form(r, "lej", .62, .08, [(.89, .08, .08, 0), (1.0, .1, .1, 0), (1.18, .2, .18, 0), (1.2, .2, .18, 0)], BRASS, 16)
    for i in range(7):
        a = i*2.4
        rod(r, "zeton", (.62+.1*cos(a), 1.19+.008*i, .08+.09*sin(a)), (.62+.1*cos(a), 1.2+.008*i, .08+.09*sin(a)), .05, (GOLD, CREAM, EMER, VELVET)[i % 4], 10)
    a, b, c = (.26, .96, .14), (.22, 1.32, .02), (.02, 1.22, .22)
    form(r, "obrotnica", .26, .14, [(.88, .09, .09, 0), (.94, .08, .08, 0)], INK, 14)
    limb(r, a, b, .04, .032, CREAM)
    limb(r, b, c, .032, .024, CREAM)
    joint(r, a, "z", .05, .08)
    joint(r, b, "z", .042, .07)
    rod(r, "ssawka", c, (.02, 1.08, .24), .014, INK, 8)
    rod(r, "zeton", (.02, 1.06, .24), (.02, 1.075, .24), .05, GOLD, 12)


@model(17000, (.55, .55, 1))
def run28_river_table(r):
    # Holomapa rzeki 4 × 2,2 × 1 m: stół nawigacyjny, nad blatem dno, nabrzeża, mosty i statek na kursie.
    slab(r, "cokol", 0, 0, 0, 3.3, .1, 1.5, .2, INK)
    slab(r, "trzon", 0, .1, 0, 3.1, .62, 1.3, .22, WALNUT)
    for i in range(9):
        for k in SIDES:
            box(r, "lezena", -1.28+i*.32, .41, k*.655, .07, .56, .03, GOLD if i % 2 else BRASS)
    slab(r, "misa", 0, .72, 0, 3.8, .12, 2.0, .26, WALNUT)
    slab(r, "rant", 0, .84, 0, 4.0, .09, 2.2, .3, WALNUT)
    slab(r, "szklo", 0, .925, 0, 3.7, .012, 1.9, .26, INK)
    pts = [(-1.6, -.95), (1.6, -.95), (1.86, -.69), (1.86, .69), (1.6, .95), (-1.6, .95), (-1.86, .69), (-1.86, -.69)]
    for a, b in zip(pts, pts[1:]+pts[:1]):
        rod(r, "rant_led", (a[0], .94, a[1]), (b[0], .94, b[1]), .014, AMBER, 5)
    for k in SIDES:
        box(r, "listwa", 0, .88, k*1.104, 3.3, .05, .012, GOLD)
        for i in range(5):
            rod(r, "pokretlo", (-1.2+i*.6, .88, k*1.1), (-1.2+i*.6, .88, k*1.135), .03, INK if i % 2 else BRASS, 10)

    def bank(x, k):
        return k*(.34+.07*sin(x*2.1+k)+.05*sin(x*4.3))+.18*sin(x*1.3)
    xs = [-1.75+i*.14 for i in range(26)]
    # Nabrzeża, izobaty opadające ku środkowi, siatka przekrojów dna.
    for k in SIDES:
        for d, y, w, m in ((0, 1.06, .012, BLUE), (.09, 1.02, .007, BLUE), (.19, .985, .006, VIOLET)):
            wire(r, [(x, y, bank(x, k)-k*d) for x in xs], w, m, 4)
        wire(r, [(x, 1.06, bank(x, k)+k*.05) for x in xs], .006, BLUE, 3)
    for x in xs[1::3]:
        a, b = bank(x, -1), bank(x, 1)
        wire(r, [(x, 1.06-.11*sin(pi*j/8), a+(b-a)*j/8) for j in range(9)], .005, VIOLET, 3)
    # Miasto z drutów po obu stronach.
    for i in range(18):
        k = 1 if i % 2 else -1
        x = -1.6+i*.19
        z = bank(x, k)+k*(.17+.12*(i*7 % 3)/2)
        if abs(z) > .84:
            continue
        w, h = .05+.012*(i % 3), .14+.09*(i*5 % 4)+(.16 if i in (6, 9) else 0)
        for sx in SIDES:
            for sz in SIDES:
                rod(r, "wieza", (x+sx*w, .95, z+sz*w), (x+sx*w, .95+h, z+sz*w), .005, VIOLET, 3)
        for t in (.5, 1):
            wire(r, [(x+sx*w, .95+h*t, z+sz*w) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))], .005, WHITE if t == 1 and i % 4 == 0 else VIOLET, 3)
    # Dwa mosty.
    for x in (-.62, 1.02):
        a, b = bank(x, -1)-.04, bank(x, 1)+.04
        wire(r, [(x, 1.08+.16*sin(pi*j/12), a+(b-a)*j/12) for j in range(13)], .009, WHITE, 4)
        wire(r, [(x, 1.12, a), (x, 1.12, b)], .009, WHITE, 4)
        for j in range(1, 6):
            z = a+(b-a)*j/6
            rod(r, "wieszak", (x, 1.12, z), (x, 1.08+.16*sin(pi*j/6), z), .004, WHITE, 3)
    # Kurs i statek; „X” na środku rzeki.
    mid = [(x, 1.1, .18*sin(x*1.3)) for x in [-1.3+i*.07 for i in range(27)]]
    for i in range(3, 25, 2):
        rod(r, "kurs", mid[i], mid[i+1], .009, AMBER, 4)
    x, y, z = mid[0]
    prism(r, "statek", [(x-.2, z-.045), (x+.12, z-.045), (x+.21, z), (x+.12, z+.045), (x-.2, z+.045)], "y", 1.07, 1.11, AMBER)
    box(r, "nadbudowka", x-.04, 1.135, z, .2, .05, .06, AMBER)
    for d in (-.09, .03):
        rod(r, "komin", (x+d, 1.15, z), (x+d, 1.22, z), .013, AMBER, 6)
    x, y, z = mid[-1]
    for s in SIDES:
        beam(r, "cel", (x-.07, 1.1, z-s*.07), (x+.07, 1.1, z+s*.07), .022, .012, AMBER)
    wire(r, ringpts(x, 1.1, z, .13, n=20), .007, AMBER, 4)
    rod(r, "cel_slup", (x, 1.1, z), (x, 1.42, z), .005, AMBER, 4)


@model(7000, (.3, .15, 1))
def run28_mast(r):
    # Maszt nawigacyjny na dachu 5,2 m: trójnóg déco, dwie kopuły radarowe, anteny; głowica radaru (osobno) w y 4,5.
    form(r, "stopa", 0, 0, [(0, .95, .95, 0), (.14, .95, .95, 0), (.22, .7, .7, 0)], HULL, 6)
    for i in range(3):
        a = tau*i/3+.5
        beam(r, "noga", (.72*cos(a), .2, .72*sin(a)), (.14*cos(a), 3.5, .14*sin(a)), .12, .12, CREAM)
        for t in (.3, .6):
            b = tau*(i+1)/3+.5
            q = .72-.58*t
            rod(r, "stezenie", (q*cos(a), .2+3.3*t, q*sin(a)), (q*cos(b), .2+3.3*t, q*sin(b)), .035, GOLD, 6)
    rod(r, "slup", (0, .2, 0), (0, 4.42, 0), .09, CREAM, 12)
    for y in (1.0, 1.75, 2.5):
        wire(r, ringpts(0, y, 0, .115, n=16), .03, VIOLET, 5)
    slab(r, "bocianie", 0, 3.5, 0, 1.3, .08, 1.3, .35, HULL)
    wire(r, ringpts(0, 3.9, 0, .62, n=16), .022, GOLD, 5)
    for i in range(8):
        a = tau*i/8
        rod(r, "slupek", (.62*cos(a), 3.56, .62*sin(a)), (.62*cos(a), 3.9, .62*sin(a)), .016, GOLD, 5)
    # Kopuły na wysięgnikach.
    for x, q, y in ((-1.05, .42, 2.35), (1.0, .32, 2.9)):
        beam(r, "wysiegnik", (0, y-.42, 0), (x, y-q-.06, 0), .1, .1, HULL)
        form(r, "talerz", x, 0, [(y-q-.08, q*.5, q*.5, 0), (y-q+.02, q*.75, q*.75, 0)], GOLD, 16)
        form(r, "kopula", x, 0, [(y+q*sin(b), max(.01, q*cos(b)), max(.01, q*cos(b)), 0) for b in (-1.1, -.7, -.3, 0, .4, .8, 1.2, 1.55)], CREAM, 18)
        wire(r, ringpts(x, y, 0, q+.012, n=26), .018, AMBER, 5)
    for x, z, h in ((-.45, -.4, 1.9), (.42, -.45, 1.4), (.5, .4, 1.1)):
        rod(r, "antena", (x, 3.55, z), (x, 3.55+h, z), .014, INK, 5)
        form(r, "kulka", x, z, [(3.53+h, .01, .01, 0), (3.56+h, .04, .04, 0), (3.6+h, .01, .01, 0)], AMBER, 8)
    # Płaska antena satelitarna i reflektor szukacz.
    chunk(r, "plaska", (0, 2.0, .42), (.62, .42, .05), (-28, 0, 0), INK)
    chunk(r, "plaska_rama", (0, 2.0, .41), (.68, .48, .03), (-28, 0, 0), GOLD)
    beam(r, "plaska_ramie", (0, 1.95, .08), (0, 1.98, .4), .06, .06, HULL)
    form(r, "czop_radaru", 0, 0, [(4.36, .16, .16, 0), (4.48, .16, .16, 0), (4.5, .1, .1, 0)], EMER, 14)


@model(1400, (.4, .2, 1))
def run28_radar(r):
    # Obrotowa belka radaru 2,6 m, oś Y w początku układu.
    form(r, "piasta", 0, 0, [(0, .13, .13, 0), (.14, .13, .13, 0), (.2, .07, .07, 0)], GOLD, 14)
    rows = [[(-1.3+.26*i, .1+.2*t, .06+.09*(1-((i-5)/5)**2)*(1 if t in (0, 1) else 1.25)) for i in range(11)] for t in (0, .5, 1)]
    blanket(r, "belka", rows, CREAM, .05)
    for t in (0, 1):
        wire(r, rows[t*2], .022, GOLD, 5)
    wire(r, [(x, y-.045, z+.02) for x, y, z in rows[0]], .014, AMBER, 4)
    beam(r, "wspornik", (0, .12, 0), (0, .18, .12), .5, .06, HULL)


@model(9500, (.3, .12, 1))
def run28_gate(r):
    # Bramka skanu długu nad dywanem przy trapie: światło przejścia 2,5 m, słupy ze szczelinami skanera, zwieńczenie z ekranem.
    for k in SIDES:
        x = k*1.48
        box(r, "cokol", x, .13, 0, .46, .26, .6, NERO, .015)
        box(r, "slup", x, 1.36, 0, .34, 2.3, .44, WALNUT, .02)
        for i, (w, h) in enumerate(((.05, 2.2), (.05, 1.95), (.05, 1.7))):
            box(r, "lizena", x+k*(.03+.06*i), .28+h/2, .232, w-.012, h, .03, GOLD if i % 2 == 0 else BRASS)
        box(r, "szczelina", k*1.3, 1.36, 0, .03, 2.1, .14, INK)
        for z in (-.035, .035):
            box(r, "skaner", k*1.282, 1.36, z, .012, 2.0, .014, VIOLET)
        for y in (.6, 1.1, 1.6):
            rod(r, "czujnik", (k*1.29, y, -.13), (k*1.275, y, -.13), .034, AMBER, 12)
            rod(r, "czujnik", (k*1.29, y, .13), (k*1.275, y, .13), .034, AMBER, 12)
        box(r, "kapitel", x, 2.56, 0, .48, .12, .56, GOLD, .02)
        # Stopniowane skrzydła art déco nad słupem.
        for i in range(4):
            box(r, "skrzydlo", k*(1.62-.13*i), 2.72+.09*i, 0, .1, .2+.18*i, .3, (GOLD, WALNUT)[i % 2], .01)
    box(r, "belka", 0, 2.66, 0, 2.6, .1, .4, WALNUT, .015)
    box(r, "belka_led", 0, 2.605, .12, 2.4, .016, .02, VIOLET)
    box(r, "belka_led", 0, 2.605, -.12, 2.4, .016, .02, VIOLET)
    display(r, 0, 3.0, .15, 2.04, .5, "mat_screen_run28_gate", deep=.1)
    display(r, 0, 3.0, -.15, 2.04, .5, "mat_screen_run28_gate", back=True, deep=.1)
    # Muszla na szczycie i dwie kamery.
    for i in range(9):
        a = pi*(i+.5)/9
        beam(r, "promien", (.1*cos(a), 3.3+.06*sin(a), 0), (.62*cos(a), 3.3+.42*sin(a), 0), .045, .08, GOLD if i % 2 == 0 else EMER, up=(0, 0, 1))
    wire(r, [(.66*cos(a), 3.3+.46*sin(a), 0) for a in (pi*i/18 for i in range(19))], .022, AMBER, 6)
    for k in SIDES:
        rod(r, "kamera", (k*.95, 2.52, .16), (k*.9, 2.46, .34), .05, INK, 12)
        rod(r, "obiektyw", (k*.9, 2.46, .34), (k*.897, 2.457, .35), .034, AMBER, 12)


@model(1400, (.4, .6, 1))
def run28_projector(r):
    # Projektor podłogowy sceny, średnica 1 m, wys. 0,12 m.
    form(r, "talerz", 0, 0, [(0, .5, .5, 0), (.05, .5, .5, 0), (.09, .42, .42, 0), (.09, .34, .34, 0), (.06, .3, .3, 0)], INK, 28)
    wire(r, ringpts(0, .055, 0, .5, n=32), .018, GOLD, 5)
    wire(r, ringpts(0, .092, 0, .38, n=30), .014, VIOLET, 5)
    form(r, "soczewka", 0, 0, [(.055, .24, .24, 0), (.085, .18, .18, 0), (.1, .06, .06, 0)], VIOLET, 20)
    for i in range(8):
        a = tau*i/8
        beam(r, "zebro", (.3*cos(a), .08, .3*sin(a)), (.47*cos(a), .08, .47*sin(a)), .03, .03, GOLD)


@model(1800, (.4, .3, 1))
def run28_core_ring(r):
    # Wirujące uzwojenie rdzenia, oś Y w początku układu.
    wire(r, ringpts(0, 0, 0, .4, n=30), .03, BRASS, 6)
    for i in range(6):
        a = tau*i/6
        c, s = cos(a), sin(a)
        beam(r, "cewka", (.4*c, -.1, .4*s), (.4*c, .1, .4*s), .1, .08, INK, up=(c, 0, s))
        beam(r, "cewka_led", (.445*c, -.07, .445*s), (.445*c, .07, .445*s), .03, .012, BLUE, up=(c, 0, s))


@model(3200, (.4, .3, 1))
def run28_holo_drink(r):
    # Karta drinków „Mułu”: projektor na stolik (średnica 0,3 m) i kieliszek z drutów światła, w nim karp zamiast oliwki.
    form(r, "projektor", 0, 0, [(0, .15, .15, 0), (.02, .15, .15, 0), (.035, .11, .11, 0), (.03, .07, .07, 0)], INK, 20)
    wire(r, ringpts(0, .022, 0, .15, n=22), .008, GOLD, 5)
    form(r, "soczewka", 0, 0, [(.028, .065, .065, 0), (.045, .04, .04, 0), (.05, .01, .01, 0)], VIOLET, 14)
    for y, q in ((.12, .13), (.125, .09), (.56, .2), (.49, .15), (.42, .1)):
        wire(r, ringpts(0, y, 0, q, n=22), .006 if q != .2 else .009, GREEN, 4)
    for i in range(8):
        a = tau*i/8
        wire(r, [(.2*cos(a), .56, .2*sin(a)), (.012*cos(a), .34, .012*sin(a)), (.01*cos(a), .16, .01*sin(a)), (.13*cos(a), .12, .13*sin(a))], .004, GREEN, 3)
    fish = [(.11, 0), (.06, .045), (0, .055), (-.06, .025), (-.12, .06), (-.1, 0), (-.12, -.06), (-.06, -.025), (0, -.055), (.06, -.045), (.11, 0)]
    wire(r, [(x*.8+.02, .56+y*.8+x*.35, 0) for x, y in fish], .008, AMBER, 4)
    wire(r, ringpts(.075, .592, 0, .008, "z", 8), .005, WHITE, 3)
    wire(r, [(-.16, .5, .02), (.22, .68, .02)], .005, WHITE, 4)


main("run28")
