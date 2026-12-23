"""run25 „Projekt EDEN”: organizm matka, żywe ściany, moduły laboratorium i kapsuła na suwnicy.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run25_eden.py -- [--only run25_heart] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from flora_kit import *  # noqa: F403


@model(42000, (.5, .12, 1))
def run25_heart(r):
    # Organizm matka: rozsadzony zbiornik 4,4 m, bulwiasty pień, mięsożerny kwiat w y ≈ 4,8 i konary do stropu 6,4 m.
    rng = random.Random(25)
    form(r, "cokol", 0, 0, [(0, 2.25, 2.25, 0), (.1, 2.3, 2.3, 0), (.42, 2.3, 2.3, 0), (.5, 2.2, 2.2, 0)], FRAME, 32)
    wire(r, ringpts(0, .3, 0, 2.31, n=48), .035, GREEN, 6)
    for i in range(16):
        a = tau*i/16
        box_x, box_z = 2.28*cos(a), 2.28*sin(a)
        rod(r, "sruba", (box_x, .1, box_z), (box_x, .16, box_z), .05, STEEL, 6)
    # Resztki walca: słupy ramy, wyszczerbione tafle szkła i zerwana pokrywa.
    for i in range(8):
        a = tau*i/8+.2
        top = (4.1, 1.5, 3.4, 4.1, 2.1, 4.1, 1.2, 3.0)[i]
        lean = 0 if top > 4 else .25
        rod(r, "slup", (2.05*cos(a), .5, 2.05*sin(a)), ((2.05+lean)*cos(a), top, (2.05+lean)*sin(a)), .06, STEEL, 8)
        rows = []
        for j in range(5):
            b = a+.08+(tau/8-.16)*j/4
            rows.append([(2.05*cos(b), .5, 2.05*sin(b)), (2.05*cos(b), .5+max(.3, (top-.6)*(.35+.65*rng.random())), 2.05*sin(b))])
        blanket(r, "tafla", rows, GLASS, .02)
    wire(r, ringpts(0, 4.1, 0, 2.05, n=20, a0=-.8, a1=2.2), .08, STEEL, 8)
    # Pień: bulwa z żebrami, zwężenie i kielich.
    n = 18
    levels = ((.4, 1.5), (.75, 1.35), (1.2, 1.1), (1.8, 1.25), (2.4, 1.12), (3.0, .74), (3.6, .52), (4.2, .5), (4.7, .72))
    rings = []
    for y, q in levels:
        rings.append([((q*(1+.13*cos(i*tau/n*6+y*1.7)))*cos(tau*i/n)+.12*sin(y*1.3), y, (q*(1+.13*cos(i*tau/n*6+y*1.7)))*sin(tau*i/n)) for i in range(n)])
    loft(r, "pien", rings, TRUNK)
    for i in range(9):
        a = tau*i/9+.1
        q = 1.3+.12*(i % 3)
        pod(r, q*cos(a)+.05, 1.5+.45*(i % 3), q*sin(a), .26, AMBER if i % 4 == 0 else GREEN)
    # Kwiat: dwa okółki płatków, zębaty kielich i świecące gardło.
    for ring_n, y0, out, up, w, mat in ((7, 4.6, 1.75, .35, .95, PETAL), (6, 4.72, 1.15, .95, .72, GOLD)):
        for i in range(ring_n):
            a = tau*i/ring_n+(.4 if mat == GOLD else 0)
            c, s = cos(a), sin(a)
            rows = []
            for j in range(7):
                t = j/6
                q = .45+out*t
                y = y0+up*sin(t*pi*.75)-(.55 if mat == PETAL else .1)*t**2.4
                k = w*(.35+1.05*sin(pi*min(1, t*.86+.1))**.8)*(1-t**6*.9)
                rows.append([(q*c-k*u*s*.5, y+.16*abs(u)*k, q*s+k*u*c*.5) for u in (-1, -.5, 0, .5, 1)])
            blanket(r, "platek", rows, mat, .03)
    form(r, "gardlo", .05, 0, [(4.66, .62, .62, 0), (4.95, .5, .5, 0), (5.1, .3, .3, 0), (5.16, .05, .05, 0)], AMBER, 16)
    for i in range(12):
        a = tau*i/12
        rod(r, "zab", (.05+.55*cos(a), 4.85, .55*sin(a)), (.05+.68*cos(a+.2), 5.38, .68*sin(a+.2)), .05, SHELL, 5, .004)
    # Konary do stropu i korzenie przelewające się przez cokół.
    for i, (a, reach) in enumerate(((.5, 2.3), (1.9, 2.8), (3.3, 2.2), (4.6, 2.9), (5.6, 2.4))):
        c, s = cos(a), sin(a)
        pts = root(r, [(.6*c, 2.6, .6*s), (1.3*c, 3.4, 1.3*s), (1.5*c-.3*s, 4.6, 1.5*s+.3*c), (reach*.8*c, 5.6, reach*.8*s), (reach*c+.3*s, 6.38, reach*s-.3*c)], .2, .09, BARK)
        for k in (6, 9, 12, 14):
            x, y, z = pts[k]
            for m in (-1, 1):
                b = a+m*(1.2+.3*k/12)
                leaf(r, (x, y, z), (x+.75*cos(b), y+.1-.3*(k > 10), z+.75*sin(b)), .34, LEAVES[(i+k+m) % 6])
    for i in range(9):
        a = tau*i/9+.25
        c, s = cos(a), sin(a)
        q = 2.5+.35*(i % 3)
        root(r, [(1.0*c, 1.0, 1.0*s), (1.8*c, .74, 1.8*s), (2.32*c-.1*s, .56, 2.32*s+.1*c), (2.5*c-.2*s, .12, 2.5*s+.2*c), ((q+.4)*c-.6*s, .05, (q+.4)*s+.6*c)], .21, .05, TRUNK)
    for i in range(16):
        a = tau*i/16+.1
        q = 1.6+.35*rng.random()
        leaf(r, (q*.7*cos(a), .52, q*.7*sin(a)), ((q+.35)*cos(a), 1.05+.3*rng.random(), (q+.35)*sin(a)), .32, LEAVES[i % 6])


def creepers(w, h, seed, n, moss=True):
    """Żywa ściana: poduszki mchu, kilka pędów i liście wychodzące od muru. Tył w z = 0."""
    def build(r):
        rng = random.Random(seed)
        if moss:
            for i in range(int(w*h/2.6)):
                x, y = rng.uniform(-w/2+.5, w/2-.5), rng.uniform(.4, h-.4)
                q = rng.uniform(.45, .85)
                pts = [(x+q*(1+.22*sin(5*a+i))*cos(a), max(.02, min(h, y+q*(.8+.2*cos(3*a+i))*sin(a)))) for a in (tau*k/14 for k in range(14))]
                pts = [(max(-w/2, min(w/2, u)), v) for u, v in pts]
                prism(r, "mech", pts, "z", .004+.003*(i % 5), .05+.012*(i % 5), MOSS)
        for i in range(n):
            x = -w/2+w*(i+.5)/n+rng.uniform(-.15, .15)
            pts, y = [], 0
            top = h*rng.uniform(.72, 1)
            while y < top:
                pts.append((max(-w/2+.1, min(w/2-.1, x)), y, .08+.05*rng.random()))
                x += rng.uniform(-.28, .28)
                y += h/7
            pts.append((max(-w/2+.1, min(w/2-.1, x)), top, .06))
            line = root(r, pts, .085, .02, BARK if i % 2 else TRUNK, 6)
            for k in range(2, len(line), 2):
                px, py, pz = line[k]
                side = 1 if (k//2+i) % 2 else -1
                s = rng.uniform(.34, .56)
                leaf(r, (px, py, pz), (px+side*s*.8, py+rng.uniform(-.28, .12), pz+s*.5), s*.55, LEAVES[(k+i) % 6])
            if i % 2:
                px, py, pz = line[len(line)*2//3]
                pod(r, px, py, pz+.16, .1, GREEN if i % 4 == 1 else AMBER)
    return build


for _n, _w, _h, _s, _c in (("a", 4.4, 6.2, 1, 6), ("b", 3.6, 5.6, 2, 5), ("low_a", 3.2, 3.6, 3, 5), ("low_b", 2.4, 3.2, 4, 3)):
    _f = creepers(_w, _h, _s, _c)
    _f.__name__ = "run25_vines_"+_n
    model(14000, (.35, .1, 1))(_f)


@model(5200, (.5, -.3, 1))
def run25_hang(r):
    # Pnącza zwisające ze stropu; mocowanie w y = 0, koniec ok. −2,2 m.
    rng = random.Random(7)
    for i in range(6):
        a = tau*i/6
        x, z = .28*cos(a), .28*sin(a)
        drop = (1.2, 2.2, 1.5, 1.9, .9, 1.7)[i]
        line = root(r, [(x*.5, 0, z*.5), (x*1.2, -drop*.35, z*1.2), (x*.9, -drop*.7, z*1.4), (x*1.4, -drop, z*1.1)], .06, .018, BARK, 5)
        for k in range(2, len(line), 2):
            px, py, pz = line[k]
            b = a+k*1.9
            leaf(r, (px, py, pz), (px+.34*cos(b), py-.16, pz+.34*sin(b)), .22, LEAVES[(k+i) % 6])
        if i in (1, 3):
            pod(r, x*1.4, -drop-.1, z*1.1, .12, GREEN if i == 1 else AMBER)
    form(r, "mech", 0, 0, [(-.16, .2, .2, 0), (-.1, .5, .5, 0), (-.01, .62, .62, 0), (0, .6, .6, 0)], MOSS, 12)


@model(9000, (.5, .3, 1))
def run25_trap(r):
    # Mutant doniczkowy: rozwarta pułapka 2,6 m z zębami, w pękniętej misie hodowlanej.
    form(r, "misa", 0, 0, [(0, .6, .6, 0), (.08, .72, .72, 0), (.55, .8, .8, 0), (.62, .84, .84, 0), (.62, .7, .7, 0), (.5, .66, .66, 0)], SHELL, 20)
    form(r, "ziemia", 0, 0, [(.45, .69, .69, 0), (.57, .5, .5, 0), (.6, .1, .1, 0)], MOSS, 16)
    line = root(r, [(0, .5, 0), (.16, 1.1, -.1), (-.08, 1.7, 0), (.05, 2.15, .2)], .15, .09, LEAF_D, 8)
    for i, (a, k) in enumerate(((.4, 3), (2.4, 4), (4.3, 5), (5.4, 7), (1.4, 8), (3.4, 2))):
        x, y, z = line[k]
        leaf(r, (x, y, z), (x+.95*cos(a), y+.18, z+.95*sin(a)), .42, LEAVES[i], .2, .12)
    # Szczęki: dwie muszle rozwarte ku +Z.
    for s, mat in ((1, GOLD), (-1, PETAL)):
        rows = []
        for j in range(7):
            t = j/6
            row = []
            for i in range(9):
                a = pi*(i/8)
                q = .52*sin(pi*(.12+.88*t))**.6
                row.append((.05+q*1.05*cos(a), 2.25+s*(.06+.42*t*(.5+.5*sin(a))), .12+.95*t*sin(a)*.95))
            rows.append(row)
        blanket(r, "szczeka", rows, mat, .05)
        for i in range(9):
            a = pi*(i+.0)/8
            x, y, z = rows[-1][i]
            rod(r, "zab", (x, y, z), (x*.97, y-s*.24, z+.1*sin(a)), .035, SHELL, 5, .003)
    form(r, "jezyk", .05, .3, [(2.24, .2, .22, 0), (2.32, .24, .3, 0), (2.38, .12, .16, 0)], AMBER, 10)


def lab_frame(r, w=3, h=3.8):
    box(r, "cokol", 0, .1, .035, w, .2, .07, INK)
    box(r, "pas", 0, 1.06, .02, w, .1, .04, FRAME)
    box(r, "gora", 0, h-.12, .04, w, .24, .08, FRAME)
    for k in SIDES:
        box(r, "slupek", k*(w/2-.04), h/2, .035, .08, h, .07, FRAME)


@model(2200)
def run25_wall_lab(r):
    # Moduł 3 m: panele, listwa instalacyjna z gniazdami i świetlna szczelina.
    lab_frame(r)
    for i in SIDES:
        panel(r, "panel", i*.72, 2.3, .035, 1.36, 2.3, .05, .05, PANEL)
        panel(r, "panel_dol", i*.72, .6, .03, 1.36, .72, .04, .04, SHELL)
    box(r, "kanal", 0, 1.22, .07, 2.8, .2, .1, STEEL, .015)
    for i in range(5):
        box(r, "gniazdo", -1.1+i*.55, 1.22, .125, .16, .1, .02, INK, .01)
        box(r, "dioda", -1.1+i*.55+.11, 1.22, .125, .025, .025, .02, GREEN if i % 2 else AMBER)
    box(r, "szczelina", 0, 3.5, .045, 2.7, .05, .03, WHITE)


@model(4200)
def run25_wall_pipes(r):
    # Moduł 3 m z rurami pożywki, manometrami i zaworami.
    lab_frame(r)
    box(r, "tlo", 0, 2.2, .015, 2.9, 3.0, .03, FRAME)
    for i, (x, q, m) in enumerate(((-1.1, .1, STEEL), (-.8, .06, GREEN), (-.55, .06, STEEL), (.2, .13, SHELL), (.62, .06, AMBER), (.85, .06, STEEL), (1.15, .09, STEEL))):
        rod(r, "rura", (x, .2, .06+q), (x, 3.56, .06+q), q, m, 10)
        for y in (.9, 2.1, 3.2):
            rod(r, "obejma", (x, y-.03, .06+q), (x, y+.03, .06+q), q*1.25, INK, 10)
    for x, y in ((-.18, 1.6), (.2, 2.5), (-1.1, 1.5)):
        disc(r, x, y, .24, .13, .05, SHELL, 14)
        disc(r, x, y, .29, .105, .008, INK, 14)
        beam(r, "wskazowka", (x, y, .302), (x+.06, y+.05, .302), .012, .006, AMBER)
    for x, y in ((.62, 1.4), (-.55, 2.6)):
        wire(r, ringpts(x, y, .24, .13, "z", 12), .018, HIVIS, 6)
        for a in (0, pi/3, 2*pi/3):
            rod(r, "szprycha", (x-.13*cos(a), y-.13*sin(a), .24), (x+.13*cos(a), y+.13*sin(a), .24), .01, HIVIS, 5)


@model(7000)
def run25_wall_specimen(r):
    # Moduł 3 m: podświetlone gabloty z okazami w płynie.
    lab_frame(r)
    panel(r, "panel", 0, 2.1, .02, 2.86, 2.9, .04, .05, PANEL)
    rng = random.Random(3)
    for i in range(3):
        x = -.92+i*.92
        glow = (GREEN, AMBER, VIOLET)[i]
        box(r, "wneka", x, 2.1, .05, .74, 1.5, .02, INK)
        for k in SIDES:
            box(r, "rama", x+k*.39, 2.1, .11, .06, 1.62, .16, STEEL, .01)
        for y in (1.32, 2.88):
            box(r, "rama", x, y, .11, .84, .08, .18, STEEL, .01)
        box(r, "swiatlo", x, 2.81, .1, .62, .03, .08, glow)
        box(r, "swiatlo", x, 1.385, .1, .62, .02, .08, glow)
        # Okaz: spiralny zarodek pędu z listkami.
        pts = [(x+.2*(1-t/9)*cos(t*.8), 1.6+t*.11, .11+.03*sin(t*.8)) for t in range(10)]
        wire(r, pts, .035, (LEAF_L, GOLD, PETAL)[i], 6)
        for k in range(2, 9, 2):
            px, py, pz = pts[k]
            s = 1 if k % 4 else -1
            leaf(r, (px, py, pz), (px+s*.2, py+.08, pz+.03), .13, (LEAF, LEAF_D, LEAF_B)[i])
        form(r, "oko", x, .13, [(2.5, .02, .015, 0), (2.56, .07, .04, 0), (2.63, .07, .04, 0), (2.69, .02, .015, 0)], glow, 8)
        panel(r, "etykieta", x, 1.16, .06, .5, .12, .03, .02, HIVIS)


@model(9000)
def run25_wall_broken(r):
    # Moduł 3 m rozerwany od środka: wygięte panele, korzenie i liście z wyrwy.
    lab_frame(r)
    box(r, "wyrwa", 0, 2.0, .01, 2.9, 3.2, .02, INK)
    for x, y, w, h, t in ((-1.05, 2.6, .7, 1.7, (0, 14, -5)), (1.08, 2.75, .66, 1.4, (0, -18, 7)), (-1.0, .75, .8, 1.0, (4, 8, 3)), (.95, .8, .9, 1.1, (-6, -10, -4)), (.1, 3.25, 1.2, .5, (16, 0, 4))):
        chunk(r, "plat", (x, y, .13), (w, h, .04), t, PANEL)
    rng = random.Random(11)
    for i in range(7):
        a = -1.2+.4*i
        line = root(r, [(.1+.15*sin(i), 1.9, .03), (.1+.45*sin(a), 1.9+.4*cos(i*1.7), .2), (.1+1.1*sin(a), 1.9+1.0*cos(i*1.7), .18), (.1+1.35*sin(a), max(.1, 1.9+1.5*cos(i*1.7)), .07)], .12, .03, BARK if i % 2 else TRUNK, 6)
        for k in (4, 7, 10):
            x, y, z = line[k]
            leaf(r, (x, y, z), (x+rng.uniform(-.4, .4), y+rng.uniform(-.2, .25), z+.3), .26, LEAVES[(i+k) % 6])
    for x, y in ((0, 1.7), (.35, 2.3), (-.35, 2.1)):
        pod(r, x, y, .2, .15, GREEN)


@model(6000, (.55, .25, 1))
def run25_pod_crane(r):
    # Kapsuła hodowlana na suwnicy 2,2 × 2,4 × 2,2 m: spada jako osłona. Spód y = 0.
    form(r, "podstawa", 0, 0, [(0, .95, .95, 0), (.08, 1.08, 1.08, 0), (.4, 1.08, 1.08, 0), (.5, .95, .95, 0)], FRAME, 20)
    form(r, "szklo", 0, 0, [(.5, .82, .82, 0), (1.0, .92, .92, 0), (1.5, .9, .9, 0), (1.9, .72, .72, 0)], GLASS, 20)
    form(r, "glowica", 0, 0, [(1.86, .8, .8, 0), (1.95, .92, .92, 0), (2.15, .86, .86, 0), (2.3, .4, .4, 0)], FRAME, 20)
    for i in range(6):
        a = tau*i/6
        wire(r, [(1.0*cos(a), .45, 1.0*sin(a)), (1.04*cos(a), 1.2, 1.04*sin(a)), (.88*cos(a), 1.95, .88*sin(a))], .05, HIVIS if i % 2 else STEEL, 6)
    wire(r, ringpts(0, .44, 0, 1.06, n=32), .03, GREEN, 6)
    root(r, [(0, .5, 0), (.2, .9, .1), (-.15, 1.3, -.1), (.1, 1.7, .1)], .16, .07, TRUNK, 7)
    for i in range(8):
        a = tau*i/8
        leaf(r, (.1*cos(a), .8+.1*i, .1*sin(a)), (.6*cos(a), 1.0+.09*i, .6*sin(a)), .28, LEAVES[i % 6])
    pod(r, .1, 1.7, .1, .2, AMBER)
    for i in range(4):
        a = tau*i/4+.4
        rod(r, "ciegno", (.7*cos(a), 2.16, .7*sin(a)), (.05*cos(a), 2.4, .05*sin(a)), .03, STEEL, 6)


@model(1600, (.5, .35, 1))
def run25_catwalk(r):
    # Przęsło pomostu 2 m × 1,7 m: wierzch y = 0, konstrukcja pod spodem; poręcz po stronie −Z.
    for z in SIDES:
        box(r, "podluznica", 0, -.11, z*.8, 2, .2, .08, FRAME)
    box(r, "plyta", 0, -.03, 0, 2, .06, 1.6, STEEL)
    for i in range(4):
        box(r, "ryfel", -.75+i*.5, .003, 0, .03, .012, 1.3, FRAME)
    for x in SIDES:
        box(r, "poprzecznica", x*.8, -.16, 0, .08, .1, 1.6, FRAME)
    box(r, "krawedz", 0, .03, -.82, 2, .1, .04, HIVIS)
    for x in (-.96, 0):
        rod(r, "slupek", (x, 0, -.82), (x, 1.08, -.82), .025, FRAME, 6)
    for y, q in ((1.08, .035), (.55, .018)):
        rod(r, "porecz", (-1, y, -.82), (1, y, -.82), q, HIVIS if y > 1 else STEEL, 6)


@model(3600, (.5, .35, 1))
def run25_steps(r):
    # Schody techniczne 6,6 × 3,2 m, szer. 1,7; w górę ku −X od x = 3,3 (y 0) do x = −3,3 (y 3,2).
    n, run, rise, w = 17, 6.6, 3.2, 1.7
    for i in range(n):
        y = rise-rise*i/n
        x = -run/2+run*(i+.5)/n
        box(r, "stopien", x, y-.1, 0, run/n+.02, .2, w-.1, STEEL)
        if i % 4 == 0:
            box(r, "nosek", x+run/n/2, y-.02, 0, .03, .05, w-.1, HIVIS)
    for k in SIDES:
        z = k*(w/2-.02)
        beam(r, "policzek", (-run/2, rise-.16, z), (run/2, -.02+.1, z), .05, .24, FRAME)
        for i in range(0, n, 3):
            x, y = -run/2+run*(i+.5)/n, rise-rise*i/n
            rod(r, "slupek", (x, y-.1, z), (x, y+.98, z), .022, FRAME, 6)
        rod(r, "porecz", (-run/2, rise+1.05, z), (run/2, 1.05, z), .033, HIVIS, 6)
        rod(r, "porecz", (-run/2, rise+.52, z), (run/2, .52, z), .018, STEEL, 6)


def tank(r, glow):
    # Wspólna obudowa zbiornika: cokół, pierścienie światła, przezroczysty walec i pokrywa z przewodami.
    form(r, "cokol", 0, 0, [(0, .74, .74, 0), (.12, .75, .75, 0), (.42, .7, .7, 0), (.5, .62, .62, 0)], FRAME, 20)
    form(r, "pokrywa", 0, 0, [(3.02, .62, .62, 0), (3.1, .72, .72, 0), (3.34, .74, .74, 0), (3.44, .5, .5, 0)], FRAME, 20)
    for y in (.5, 3.0):
        wire(r, ringpts(0, y, 0, .62, n=28), .035, glow, 6)
        rod(r, "lampa", (0, y+(.005 if y < 1 else -.02), 0), (0, y+(.02 if y < 1 else -.005), 0), .5, glow, 20)
    form(r, "szklo", 0, 0, [(.5, .6, .6, 0), (3.02, .6, .6, 0)], GLASS, 24)
    for i in range(4):
        a = tau*i/4+pi/4
        rod(r, "slupek", (.66*cos(a), .4, .66*sin(a)), (.66*cos(a), 3.1, .66*sin(a)), .035, STEEL, 7)
    box(r, "panel", 0, .26, .74, .4, .2, .05, STEEL, .02)
    box(r, "ekran", 0, .27, .77, .3, .1, .01, glow)
    for s in (-1, 1):
        wire(r, [(s*.3, 3.4, -.1), (s*.36, 3.52, -.3), (s*.2, 3.5, -.6), (s*.3, 3.1, -.74)], .05, STEEL, 7)
    for i in range(9):
        a, y = i*2.4, .8+.24*i
        rod(r, "babel", (.42*cos(a), y, .42*sin(a)), (.42*cos(a), y+.04, .42*sin(a)), .025, WHITE, 6)


@model(9000, (.4, .15, 1))
def run25_tank_sleeper(r):
    # Śpiący humanoid zawieszony w płynie, skulony, podpięty do pokrywy, z pędami na ramionach.
    tank(r, AMBER)
    skin, vein = "mat_bio_white", "mat_bio_leaf_lime"
    form(r, "tors", 0, 0, [(1.42, .15, .12, 0), (1.62, .17, .13, 0), (1.95, .23, .15, 0), (2.1, .2, .12, 0), (2.18, .08, .08, 0)], skin, 12)
    form(r, "glowa", 0, .07, [(2.16, .08, .09, 0), (2.26, .13, .15, 0), (2.42, .14, .17, 0), (2.54, .06, .08, 0)], skin, 12)
    for s in (-1, 1):
        wire(r, [(s*.2, 2.04, 0), (s*.32, 1.76, .1), (s*.16, 1.56, .3), (s*.03, 1.66, .34)], .055, skin, 8)
        wire(r, [(s*.09, 1.46, 0), (s*.17, 1.3, .32), (s*.13, .98, .1), (s*.11, .84, .22)], .075, skin, 8)
        wire(r, [(s*.2, 2.06, .02), (s*.34, 1.9, .14), (s*.26, 1.62, .28)], .014, vein, 5)
        rod(r, "oko", (s*.055, 2.33, .2), (s*.055, 2.33, .235), .02, AMBER, 7)
        wire(r, [(s*.05, 2.5, .02), (s*.16, 2.72, -.06), (s*.1, 3.0, 0)], .022, STEEL, 6)
    for i in range(5):
        wire(r, [(0, 1.5+i*.13, -.12), (.1*(-1)**i, 1.55+i*.13, -.26), (.2*(-1)**i, 1.7+i*.14, -.3)], .016, vein, 5)


@model(9000, (.4, .15, 1))
def run25_tank_bloom(r):
    # Kwiat wyhodowany w płynie: skręcona łodyga, liście, kielich z pręcikami i korzenie.
    tank(r, GREEN)
    stem = [(0, .52, 0), (.12, .9, .05), (-.1, 1.3, .08), (.08, 1.7, -.05), (0, 2.1, 0)]
    wire(r, stem, .06, "mat_bio_leaf_dark", 8)
    for i in range(6):
        a = i*1.1
        wire(r, [(0, .6, 0), (.25*cos(a), .7, .25*sin(a)), (.42*cos(a), .54, .42*sin(a))], .028, "mat_bio_trunk", 6)
    for i in range(8):
        a, y = i*2.4, .85+i*.15
        wire(r, [(0, y, 0), (.2*cos(a), y+.12, .2*sin(a)), (.44*cos(a), y-.02, .44*sin(a))], .018, "mat_bio_leaf_dark", 5)
        form(r, "lisc", .34*cos(a), .34*sin(a), [(y-.02, .04, .03, 0), (y+.07, .13, .05, 0), (y+.2, .02, .02, 0)], ("mat_bio_leaf", "mat_bio_leaf_lime")[i % 2], 8)
    for i in range(7):
        a = tau*i/7
        wire(r, [(.03*cos(a), 2.1, .03*sin(a)), (.22*cos(a), 2.24, .22*sin(a)), (.4*cos(a), 2.52, .4*sin(a)), (.46*cos(a), 2.44, .46*sin(a))], .06, "mat_bio_petal", 6)
        wire(r, [(0, 2.12, 0), (.1*cos(a+.4), 2.4, .1*sin(a+.4)), (.16*cos(a+.4), 2.62, .16*sin(a+.4))], .014, "mat_bio_petal_gold", 5)
        rod(r, "pylnik", (.16*cos(a+.4), 2.6, .16*sin(a+.4)), (.16*cos(a+.4), 2.67, .16*sin(a+.4)), .035, AMBER, 7)
    form(r, "serce", 0, 0, [(2.08, .1, .1, 0), (2.2, .13, .13, 0), (2.34, .04, .04, 0)], AMBER, 10)


@model(9000, (.4, .15, 1))
def run25_tank_jelly(r):
    # Kolonia dzwonów z długimi parzydełkami.
    tank(r, BLUE)
    for n, (x, z, y, q, m, core) in enumerate((( -.08, .05, 2.3, .34, "mat_bio_petal", VIOLET), (.2, -.12, 1.55, .24, "mat_bio_leaf_blue", GREEN), (-.22, .14, 1.05, .18, "mat_bio_petal", BLUE))):
        form(r, "dzwon", x, z, [(y, q, q, 0), (y+q*.3, q*1.02, q*1.02, 0), (y+q*.75, q*.78, q*.78, 0), (y+q*1.05, q*.3, q*.3, 0)], m, 16)
        form(r, "jadro", x, z, [(y-.05, q*.3, q*.3, 0), (y, q*.5, q*.5, 0), (y+.03, q*.2, q*.2, 0)], core, 10)
        wire(r, ringpts(x, y, z, q, n=20), .014, core, 5)
        for i in range(9):
            a = tau*i/9+n
            long = q*(1.5+.7*(i % 3))
            wire(r, [(x+q*.8*cos(a), y, z+q*.8*sin(a)), (x+q*.6*cos(a+.5), y-long*.35, z+q*.6*sin(a+.5)), (x+q*.8*cos(a+.2), y-long*.7, z+q*.8*sin(a+.2)), (x+q*.5*cos(a+.6), y-long, z+q*.5*sin(a+.6))], .011, m if i % 2 else core, 4)


if __name__ == "__main__":
    main("run25")
