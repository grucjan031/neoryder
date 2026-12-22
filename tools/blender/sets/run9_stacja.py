"""run9 „Stacja Żurawi”: zegar dworcowy z informacją, stado mosiężnych żurawi pod świetlikiem, żebra sklepienia,
wiaty peronów, siatka bagażowa na wciągarce i pięć modułów ścian (3 × 3,6 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run9_stacja.py -- [--only run9_clock] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
CREAM, NAVY, SAND, OLIVE, PLUM = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet"
TILE = "mat_run9_tile"
LEATHER = "mat_vlt_leather"


def globe(r, x, y, z, q=.2, mat=WHITE):
    form(r, "klosz", x, z, [(y-q, q*.25, q*.25, 0), (y-q*.7, q*.72, q*.72, 0), (y, q, q, 0), (y+q*.7, q*.72, q*.72, 0), (y+q, q*.3, q*.3, 0)], mat, 14)
    drum(r, "oprawa", x, z, y+q*.92, y+q*1.2, q*.4, BRASS, 10)


def face(r, x, y, z, q, turn=0):
    """Tarcza zegara w płaszczyźnie XY, licem ku +Z (turn = ćwiartki wokół osi Y)."""
    def at(u, v, w):
        for _ in range(turn):
            u, w = w, -u
        return x+u, y+v, z+w
    def bar(p, s, m):
        rod(r, "wskazowka", at(*p), at(*s), .035, m, 5)
    rod(r, "tarcza", at(0, 0, 0), at(0, 0, .06), q, WHITE, 32)
    wire(r, [at(q*cos(tau*i/32), q*sin(tau*i/32), .05) for i in range(33)], .055, BRASS, 7)
    for i in range(12):
        a = tau*i/12
        k = .76 if i % 3 == 0 else .84
        rod(r, "godzina", at(q*k*cos(a), q*k*sin(a), .075), at(q*.92*cos(a), q*.92*sin(a), .075), .028 if i % 3 else .042, INK, 4)
    bar((0, 0, .1), (q*.36, q*.36, .1), INK)
    bar((0, 0, .11), (-q*.1, q*.74, .11), INK)
    rod(r, "os", at(0, 0, .06), at(0, 0, .14), .07, BRASS, 10)


def crane(r, x, y, z, a, q=1, flap=0., body=BRASS, wing=CREAM):
    """Origamiowy żuraw w locie; a = kierunek w planie, flap = wychylenie skrzydeł."""
    c, s = cos(a), sin(a)
    def p(f, u, w):
        return x+q*(f*c-w*s), y+q*u, z+q*(f*s+w*c)
    loft(r, "tulow", [[p(f, u+h*sin(tau*i/6), w*cos(tau*i/6)) for i in range(6)] for f, u, h, w in ((-.5, .02, .01, .02), (-.2, 0, .09, .1), (.15, .02, .1, .11), (.42, .1, .04, .04))], body)
    wire(r, [p(.38, .08, 0), p(.62, .2, 0), p(.82, .26, 0), p(1.0, .24, 0)], .026*q, body, 6)
    rod(r, "dziob", p(1.0, .24, 0), p(1.24, .2, 0), .014*q, AMBER, 5)
    for w in (-.03, .03):
        rod(r, "noga", p(-.45, .02, w), p(-1.05, -.05, w), .009*q, INK, 4)
    for sgn in SIDES:
        rows = []
        for t in (0, .5, 1):
            lift = flap*t+.18*sin(pi*t)
            rows.append([p(.24-.2*t-(.52-.3*t)*k/3, .05+lift-.05*k*t, sgn*(.08+1.05*t)) for k in range(4)])
        blanket(r, "skrzydlo", rows, wing, .014*q)
        for k in range(3):
            t = .62+.17*k
            lift = flap*t+.18*sin(pi*t)
            rod(r, "lotka", p(-.12-.1*t, .05+lift-.1, sgn*(.08+1.05*t)), p(-.46+.05*k, lift-.12, sgn*(.18+1.05*t)), .02*q, INK, 4)


@model(13000, (.35, .15, 1))
def run9_clock(r):
    # Kiosk informacji ⌀ 3,6 m z ławą dookoła i kolumną zegarową 6,3 m.
    n = 24
    drum(r, "cokol", 0, 0, 0, .1, 1.8, INK, n)
    form(r, "cokol2", 0, 0, [(.1, 1.72, 1.72, 0), (.38, 1.72, 1.72, 0)], NAVY, n)
    form(r, "lawa", 0, 0, [(.38, 1.78, 1.78, 0), (.46, 1.8, 1.8, 0), (.48, 1.74, 1.74, 0)], WALNUT, n)
    form(r, "oparcie", 0, 0, [(.46, 1.3, 1.3, 0), (1.05, 1.18, 1.18, 0), (1.1, 1.1, 1.1, 0)], WALNUT, n)
    for i in range(12):
        a = tau*(i+.5)/12
        box(r, "swiatlo", 1.735*cos(a), .24, 1.735*sin(a), .09, .05, .09, AMBER)
        rod(r, "listwa", (1.31*cos(a), .5, 1.31*sin(a)), (1.2*cos(a), 1.06, 1.2*sin(a)), .022, BRASS, 5)
    form(r, "trzon", 0, 0, [(1.05, .82, .82, 0), (1.25, .72, .72, 0), (2.5, .6, .6, 0), (2.62, .74, .74, 0), (2.72, .74, .74, 0)], NAVY, 16)
    for i in range(16):
        a = tau*i/16
        rod(r, "kanela", (.745*cos(a), 1.25, .745*sin(a)), (.625*cos(a), 2.5, .625*sin(a)), .022, BRASS, 5)
    for y, q in ((1.24, .76), (2.56, .72), (2.74, .77)):
        wire(r, ringpts(0, y, 0, q, "y", 28), .035, BRASS, 6)
    # Pierścień szyldów: cztery świecące tabliczki kierunkowe.
    for i in range(4):
        a = tau*i/4
        chunk(r, "tablica", (1.0*sin(a), 2.25, 1.0*cos(a)), (1.1, .34, .07), (0, 90*i, 0), INK)
        chunk(r, "strzalka", (1.045*sin(a), 2.25, 1.045*cos(a)), (.95, .2, .02), (0, 90*i, 0), (AMBER, GREEN, AMBER, BLUE)[i])
        rod(r, "wspornik", (.6*sin(a), 2.25, .6*cos(a)), (.98*sin(a), 2.25, .98*cos(a)), .03, BRASS, 6)
    form(r, "slup", 0, 0, [(2.72, .3, .3, 0), (3.0, .22, .22, 0), (3.7, .2, .2, 0), (3.95, .5, .5, 0)], BRASS, 14)
    box(r, "glowica", 0, 4.75, 0, 1.62, 1.62, 1.62, NAVY, .06)
    for y in (3.96, 5.54):
        box(r, "gzyms", 0, y, 0, 1.86, .1, 1.86, BRASS, .02)
    for t, (dx, dz) in enumerate(((0, .81), (.81, 0), (0, -.81), (-.81, 0))):
        face(r, dx, 4.75, dz, .66, t)
    form(r, "kopula", 0, 0, [(5.59, .8, .8, 0), (5.8, .7, .7, 0), (6.0, .42, .42, 0), (6.1, .12, .12, 0)], BRASS, 20)
    globe(r, 0, 6.3, 0, .17, AMBER)
    for sx in SIDES:
        for sz in SIDES:
            globe(r, sx*.98, 3.72, sz*.98, .17)
            rod(r, "ramie", (sx*.4, 3.98, sz*.4), (sx*.98, 3.95, sz*.98), .03, BRASS, 6)


@model(16000, (.3, -.35, 1))
def run9_cranes(r):
    # Stado wisi z obręczy ⌀ 5,2 m; y = 0 to punkt zawieszenia, dół ok. −4,2 m.
    wire(r, ringpts(0, -.18, 0, 2.6, "y", 48), .06, BRASS, 7)
    wire(r, ringpts(0, -.18, 0, 1.3, "y", 32), .045, BRASS, 6)
    for i in range(6):
        a = tau*i/6
        rod(r, "szprycha", (0, -.18, 0), (2.6*cos(a), -.18, 2.6*sin(a)), .035, STEEL, 6)
        rod(r, "ciegno", (0, 0, 0), (1.3*cos(a), -.18, 1.3*sin(a)), .014, INK, 4)
        globe(r, 2.6*cos(a+.26), -.46, 2.6*sin(a+.26), .13, AMBER if i % 2 else WHITE)
    count = 13
    for i in range(count):
        t = i/(count-1)
        a, rad = t*tau*1.75, 2.35-1.1*t
        x, y, z = rad*cos(a), -.95-3.1*t, rad*sin(a)
        rod(r, "linka", (x, -.18, z), (x, y, z), .008, INK, 4)
        crane(r, x, y, z, a+pi/2+.25, .92-.18*t, .42*sin(i*1.9), BRASS if i % 3 else CREAM, (CREAM, CREAM, SAND, NAVY)[i % 4])


@model(2600, (.2, .1, 1))
def run9_bracket(r):
    # Żebro sklepienia: ściana w x = 0, łuk ku +X; góra y = 3,3 (strop), długość 6,6 m.
    def curve(q, k=1.):
        return [(6.6*sin(pi/2*i/12)*k, 3.24*(1-cos(pi/2*i/12))**.8+q, 0) for i in range(13)]
    top, low = curve(.02), curve(0)
    for i in range(12):
        beam(r, "pas", low[i], low[i+1], .16, .1, NAVY)
    beam(r, "gora", (0, 3.24, 0), (6.6, 3.24, 0), .14, .1, NAVY)
    beam(r, "pion", (.05, 0, 0), (.05, 3.24, 0), .16, .1, NAVY)
    for i in range(1, 11):
        x, y, _ = low[i]
        if 3.2-y > .25:
            rod(r, "slupek", (x, y, 0), (x, 3.2, 0), .024, STEEL, 5)
            q = min(.3, (3.2-y)*.32)
            if i % 2 and q > .12:
                wire(r, ringpts(x+.24, 3.2-q-.05, 0, q*.8, "z", 14), .022, BRASS, 5)
    for x, y, _ in low[::3]:
        rod(r, "nit", (x, y, -.09), (x, y, .09), .06, BRASS, 8)
    rod(r, "zwis", (4.4, 3.2, 0), (4.4, 1.98, 0), .02, BRASS, 5)
    globe(r, 4.4, 1.72, 0, .24)


@model(2200)
def run9_canopy(r):
    # Rozwidlone ramiona słupa wiaty: środek w osi słupa, góra y = 2,2.
    for s in SIDES:
        pts = [(s*.08, 0, 0), (s*.35, .7, 0), (s*.95, 1.4, 0), (s*2.0, 1.95, 0), (s*2.7, 2.12, 0)]
        for a, b in zip(pts, pts[1:]):
            beam(r, "ramie", a, b, .13, .09, NAVY)
        beam(r, "gora", (0, 2.14, 0), (s*2.75, 2.14, 0), .08, .1, NAVY)
        for q, x, y in ((.27, .62, 1.72), (.16, 1.25, 1.9)):
            wire(r, ringpts(s*x, y, 0, q, "z", 16), .02, BRASS, 5)
        rod(r, "zwis", (s*2.45, 2.08, 0), (s*2.45, 1.62, 0), .018, BRASS, 5)
        globe(r, s*2.45, 1.4, 0, .19)
    drum(r, "glowica", 0, 0, -.12, .1, .2, BRASS, 12)


def case(r, x, y, z, w, h, d, m, turn=0):
    chunk(r, "walizka", (x, y+h/2, z), (w, h, d), (0, turn, 0), m)
    c, s = cos(radians(turn)), sin(radians(turn))
    for q in (-.28, .28):
        chunk(r, "pas", (x+q*w*c, y+h/2, z-q*w*s), (.05, h+.015, d+.015), (0, turn, 0), BRASS if m != BRASS else INK)
    chunk(r, "raczka", (x, y+h+.03, z), (.2, .05, .04), (0, turn, 0), INK)


@model(7000, (.4, .1, 1))
def run9_luggage(r):
    # Siatka z bagażem na haku: 3,2 × 2,6 × 2,2 m, spód y = 0.
    rng = random.Random(9)
    box(r, "paleta", 0, .08, 0, 2.9, .14, 1.9, WALNUT)
    kinds = (LEATHER, NAVY, OLIVE, SAND, PLUM, BRASS)
    y = .15
    for row, (nx, nz, hh) in enumerate(((4, 3, .52), (4, 2, .5), (3, 2, .46), (2, 1, .4))):
        for i in range(nx):
            for j in range(nz):
                w, d = 2.55/4*.96, 1.7/max(nz, 2)*.9
                case(r, (i-(nx-1)/2)*.68, y, (j-(nz-1)/2)*d*1.06, w, hh*rng.uniform(.8, 1), d, kinds[rng.randrange(6)], rng.uniform(-6, 6))
        y += hh
    for s in SIDES:
        for i in range(5):
            x = -1.3+i*.65
            wire(r, [(x, .1, s*.98), (x*.95, .8, s*1.02), (x*.7, 1.6, s*.72), (x*.25, 2.3, s*.2), (0, 2.5, 0)], .016, HIVIS, 4)
        for q, y0, k in ((1.02, .55, 1.32), (.95, 1.1, 1.18), (.66, 1.65, .85)):
            wire(r, [(-k, y0, s*q), (0, y0-.03, s*(q+.03)), (k, y0, s*q)], .016, HIVIS, 4)
            wire(r, [(s*k, y0, -q), (s*k, y0, q)], .016, HIVIS, 4)
    wire(r, ringpts(0, 2.56, 0, .1, "z", 12), .03, STEEL, 6)


@model(4500)
def run9_wall_alcove(r):
    # Łukowa nisza z ławką i mozaikowym słońcem.
    box(r, "tyl", 0, 1.75, .02, 2.96, 3.5, .04, TILE)
    for s in SIDES:
        box(r, "pilaster", s*1.36, 1.3, .13, .24, 2.6, .24, NAVY, .01)
        box(r, "baza", s*1.36, .12, .15, .3, .24, .28, BRASS, .01)
        box(r, "kapitel", s*1.36, 2.62, .15, .32, .12, .28, BRASS, .01)
    for i in range(12):
        a, b = pi*i/12, pi*(i+1)/12
        beam(r, "luk", (1.36*cos(a), 2.6+.86*sin(a), .13), (1.36*cos(b), 2.6+.86*sin(b), .13), .22, .2, NAVY)
    disc(r, 0, 2.35, .045, .42, .03, AMBER, 24)
    for i in range(11):
        a = pi*(i-.0)/10
        beam(r, "promien", (.5*cos(a), 2.4+.5*sin(a)*.95, .06), (.95*cos(a), 2.4+.72*sin(a), .06), .07, .03, BRASS if i % 2 else CREAM)
    for i in range(3):
        beam(r, "fala", (-1.2, 1.55+i*.16, .055), (1.2, 1.55+i*.16, .055), .06, .03, (BLUE, NAVY, CREAM)[i])
    for i in range(4):
        box(r, "siedzisko", 0, .47, .1+i*.085, 2.3, .04, .07, WALNUT)
    for i in range(3):
        box(r, "oparcie", 0, .72+i*.14, .08, 2.3, .09, .035, WALNUT)
    for s in (-.95, 0, .95):
        box(r, "noga", s, .23, .22, .06, .46, .3, INK)


@model(8000)
def run9_wall_phones(r):
    # Trzy budki telefoniczne z łukowym daszkiem i aparatem.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, NAVY)
    for i in range(3):
        x = -.97+i*.97
        lit = (AMBER, VIOLET, AMBER)[i]
        box(r, "wnetrze", x, 1.35, .05, .8, 1.9, .03, CREAM)
        for s in SIDES:
            box(r, "scianka", x+s*.45, 1.4, .2, .06, 2.4, .36, WALNUT, .008)
        for q in range(8):
            a, b = pi*q/8, pi*(q+1)/8
            beam(r, "daszek", (x+.45*cos(a), 2.6+.34*sin(a), .2), (x+.45*cos(b), 2.6+.34*sin(b), .2), .38, .06, BRASS)
        box(r, "neon", x, 2.62, .24, .72, .16, .05, lit, .01)
        box(r, "aparat", x-.06, 1.5, .14, .34, .52, .16, INK, .02)
        box(r, "ekran", x-.06, 1.66, .225, .24, .12, .01, GREEN)
        for u in range(3):
            for v in range(4):
                box(r, "klawisz", x-.14+u*.08, 1.32+v*.065, .226, .05, .04, .012, CREAM)
        rod(r, "sluchawka", (x+.2, 1.36, .2), (x+.2, 1.66, .2), .03, BRASS, 7)
        wire(r, [(x+.2, 1.36, .2), (x+.24, 1.05, .24), (x+.1, .95, .25), (x-.04, 1.22, .2)], .012, INK, 5)
        box(r, "polka", x, 1.02, .16, .8, .05, .28, WALNUT)
        box(r, "ksiazka", x-.05, 1.08, .18, .3, .07, .2, (SAND, OLIVE, PLUM)[i])
        box(r, "podnozek", x, .12, .18, .84, .24, .32, INK)
    box(r, "gzyms", 0, 3.12, .1, 2.98, .14, .2, BRASS)


@model(9000)
def run9_wall_news(r):
    # Saloniczek prasowy: rzędy okładek, lada, markiza ze świecącym szyldem.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, WALNUT)
    for s in SIDES:
        box(r, "slup", s*1.44, 1.6, .16, .1, 3.2, .3, NAVY)
    rng = random.Random(4)
    cover = (CREAM, SAND, OLIVE, PLUM, NAVY, BRASS, HIVIS)
    for v in range(4):
        y = 1.22+v*.41
        box(r, "listwa", 0, y-.03, .1, 2.74, .035, .12, BRASS)
        for i in range(10):
            x, m = -1.22+i*.27, cover[rng.randrange(7)]
            chunk(r, "okladka", (x, y+.16, .09), (.23, .32, .012), (-8, 0, 0), m)
            chunk(r, "tytul", (x, y+.27, .092), (.19, .05, .012), (-8, 0, 0), INK if m in (CREAM, SAND, BRASS, HIVIS) else CREAM)
            chunk(r, "zdjecie", (x+rng.uniform(-.03, .03), y+.12, .1), (.13, .14, .012), (-8, 0, 0), cover[rng.randrange(7)])
    box(r, "lada", 0, .5, .2, 2.78, 1.0, .34, NAVY, .015)
    box(r, "blat", 0, 1.03, .2, 2.86, .06, .38, SAND)
    for i in range(6):
        box(r, "panel", -1.14+i*.456, .52, .375, .4, .78, .012, WALNUT)
    for i in range(5):
        for q in range(2+i % 3):
            box(r, "stos", -1.1+i*.52, 1.075+q*.035, .22, .32, .03, .24, cover[(i+q) % 7])
    box(r, "szyld", 0, 3.02, .2, 2.86, .32, .3, INK, .02)
    box(r, "swiatlo", 0, 3.02, .355, 2.66, .18, .015, AMBER)
    for i in range(11):
        box(r, "litera", -1.15+i*.23, 3.02, .366, .12, .11, .012, INK)


@model(9000)
def run9_wall_board(r):
    # Klapkowa tablica odjazdów z zegarem; bursztynowe wiersze.
    box(r, "tyl", 0, .55, .05, 2.96, 1.1, .1, WALNUT)
    box(r, "listwa", 0, 1.12, .07, 2.98, .06, .14, BRASS)
    box(r, "obudowa", 0, 2.2, .13, 2.92, 2.04, .24, INK, .03)
    box(r, "rama", 0, 3.27, .14, 2.98, .1, .28, BRASS)
    rng = random.Random(7)
    for v in range(8):
        y = 1.38+v*.17
        for i in range(17):
            if i in (4, 13):
                continue
            box(r, "klapka", -1.3+i*.1625, y, .252, .14, .13, .012, NAVY)
            if rng.random() < .82:
                box(r, "znak", -1.3+i*.1625, y+rng.uniform(-.015, .015), .26, rng.uniform(.045, .09), .075, .008, AMBER if i > 13 else CREAM)
        box(r, "dioda", 1.38, y, .255, .05, .05, .012, GREEN if v % 3 else AMBER)
    face(r, -1.05, 2.95, .25, .22)
    box(r, "naglowek", .3, 2.95, .255, 2.0, .24, .012, AMBER)
    for i in range(8):
        box(r, "litera", -.5+i*.23, 2.95, .266, .13, .14, .01, INK)


@model(5000)
def run9_wall_lockers(r):
    # Skrytki bagażowe: 5 × 5 drzwiczek w trzech barwach, dwie uchylone.
    box(r, "korpus", 0, 1.45, .13, 2.94, 2.9, .24, INK, .01)
    box(r, "gzyms", 0, 2.98, .15, 2.98, .16, .3, BRASS)
    box(r, "swiatlo", 0, 2.98, .306, 2.7, .06, .012, AMBER)
    rng = random.Random(2)
    for i in range(5):
        for v in range(5):
            x, y = -1.14+i*.57, .36+v*.55
            m = (NAVY, SAND, NAVY, PLUM, OLIVE)[(i*2+v*3) % 5]
            if (i, v) in ((1, 2), (3, 3)):
                box(r, "ciemno", x, y, .252, .5, .48, .01, INK)
                chunk(r, "drzwi", (x-.27, y, .36), (.02, .48, .24), (0, 0, 0), m)
                chunk(r, "walizka", (x+.03, y-.08, .26), (.34, .3, .04), (0, 0, 0), LEATHER)
                continue
            box(r, "drzwi", x, y, .26, .52, .5, .03, m, .008)
            box(r, "tabliczka", x-.12, y+.14, .278, .14, .07, .008, BRASS)
            box(r, "zamek", x+.17, y, .28, .06, .1, .016, STEEL)
            box(r, "lampka", x+.17, y+.14, .278, .035, .035, .008, GREEN if rng.random() < .7 else AMBER)


@model(9000, (.3, .35, 1))
def run9_planter(r):
    # Okrągła ława z drzewkiem i kulami lamp: ⌀ 2,6 m, 3,4 m wysokości.
    n = 20
    loft(r, "misa", [[(q*cos(tau*i/n), y, q*sin(tau*i/n)) for i in range(n)] for y, q in ((0, .8), (.1, .82), (.62, .92), (.66, .82), (.58, .78))], NAVY)
    drum(r, "ziemia", 0, 0, .5, .63, .8, "mat_run25_moss", n)
    for i in range(n):
        t, u = tau*(i+.06)/n, tau*(i+.94)/n
        for q in (.98, 1.1, 1.22):
            beam(r, "lawka", (q*cos(t), .44, q*sin(t)), (q*cos(u), .44, q*sin(u)), .1, .05, WALNUT)
        if i % 5 == 0:
            beam(r, "noga", (.86*cos(t), .2, .86*sin(t)), (1.26*cos(t), .4, 1.26*sin(t)), .08, .07, BRASS)
            rod(r, "noga", (1.2*cos(t), 0, 1.2*sin(t)), (1.2*cos(t), .42, 1.2*sin(t)), .035, BRASS, 6)
    wire(r, ringpts(0, .6, 0, .93, "y", 24), .03, BRASS, 5)
    wire(r, [(0, .5, 0), (.08, 1.1, .05), (-.04, 1.7, 0), (.03, 2.4, .04)], .075, "mat_bio_bark", 7)
    rng = random.Random(3)
    for i in range(6):
        a = tau*i/6
        x, y, z = .5*cos(a), 2.15+.35*(i % 2), .5*sin(a)
        wire(r, [(0, 1.6+.1*i, 0), (x*.6, y-.2, z*.6), (x, y, z)], .03, "mat_bio_bark", 5)
        q = rng.uniform(.34, .46)
        form(r, "korona", x, z, [(y-q*.6, q*.5, q*.5, 0), (y-q*.1, q, q*.95, 0), (y+q*.45, q*.7, q*.72, 0), (y+q*.7, q*.2, q*.2, 0)], ("mat_bio_leaf", "mat_bio_leaf_dark", "mat_bio_leaf_lime")[i % 3], 8)
    form(r, "korona", 0, 0, [(2.5, .3, .3, 0), (2.8, .5, .5, 0), (3.15, .34, .34, 0), (3.35, .08, .08, 0)], "mat_bio_leaf", 9)
    for i in range(3):
        a = tau*i/3+.5
        globe(r, .62*cos(a), .86, .62*sin(a), .13)


@model(9000, (.4, .25, 1))
def run9_kiosk(r):
    # Ośmioboczna budka z herbatą: ⌀ 2,6 m, 3,1 m, markiza w pasy i mosiężny samowar.
    n = 8
    def ring(q, y, k=.5):
        return [(q*cos(tau*(i+k)/n), y, q*sin(tau*(i+k)/n)) for i in range(n)]
    loft(r, "cokol", [ring(1.15, 0), ring(1.15, .16)], INK)
    loft(r, "lada", [ring(1.08, .16), ring(1.08, 1.0)], WALNUT)
    loft(r, "blat", [ring(1.26, 1.0), ring(1.26, 1.07)], BRASS)
    for i in range(n):
        a, b = tau*(i+.5)/n, tau*(i+1.5)/n
        m = tau*(i+1)/n
        rod(r, "slup", (1.05*cos(a), 1.07, 1.05*sin(a)), (1.05*cos(a), 2.4, 1.05*sin(a)), .045, BRASS, 7)
        q = (cos(a), sin(a)), (cos(b), sin(b))
        for k in range(4):
            u0, u1 = k/4, (k+1)/4
            f = lambda t, rad, y: ((q[0][0]*(1-t)+q[1][0]*t)*rad, y, (q[0][1]*(1-t)+q[1][1]*t)*rad)  # noqa: E731
            blanket(r, "markiza", [[f(u0, .5, 2.95), f(u1, .5, 2.95)], [f(u0, 1.38, 2.42), f(u1, 1.38, 2.42)], [f(u0, 1.39, 2.26), f(u1, 1.39, 2.26)]], CREAM if (k+i*4) % 2 else NAVY, .02)
        beam(r, "panel", (.97*cos(m-.25), .58, .97*sin(m-.25)), (.97*cos(m+.25), .58, .97*sin(m+.25)), .14, .5, (NAVY, SAND)[i % 2])
        box(r, "czarka", 1.12*cos(m), 1.11, 1.12*sin(m), .1, .08, .1, CREAM, .02)
    drum(r, "dach", 0, 0, 2.94, 3.02, .52, BRASS, 16)
    form(r, "samowar", 0, 0, [(1.07, .2, .2, 0), (1.2, .12, .12, 0), (1.35, .3, .3, 0), (1.75, .32, .32, 0), (1.9, .15, .15, 0), (2.05, .2, .2, 0), (2.1, .05, .05, 0)], BRASS, 14)
    globe(r, 0, 2.62, 0, .16)
    for i in range(5):
        a = tau*i/5
        form(r, "puszka", .7*cos(a), .7*sin(a), [(1.07, .1, .1, 0), (1.32, .1, .1, 0), (1.36, .04, .04, 0)], (OLIVE, PLUM, SAND, NAVY, BRASS)[i], 9)


@model(12000, (.45, .25, 1))
def run9_tram(r):
    # Muzealny wagonik „Żuraw 1” na podeście: 5,4 × 2,2 × 2,9 m, dłuższy bok wzdłuż X.
    box(r, "podest", 0, .12, 0, 5.4, .24, 2.2, WALNUT, .02)
    for z in (-.62, .62):
        box(r, "szyna", 0, .28, z, 5.2, .08, .1, STEEL)
    for x in (-1.5, 1.5):
        for s in SIDES:
            rod(r, "kolo", (x, .56, s*.55), (x, .56, s*.7), .26, INK, 14)
            rod(r, "piasta", (x, .56, s*.7), (x, .56, s*.73), .1, BRASS, 10)
    def hull(k, y0, y1, q=1.):
        pts = [(-2.35, 0), (-2.05, .72), (-1.5, .92), (1.5, .92), (2.05, .72), (2.35, 0), (2.05, -.72), (1.5, -.92), (-1.5, -.92), (-2.05, -.72)]
        loft(r, k, [[(x*q, y, z*q) for x, z in pts] for y in (y0, y1)], {"rama": INK, "pudlo": NAVY, "pas": CREAM, "gzyms": BRASS, "dach": CREAM, "nadstawka": NAVY}[k])
    hull("rama", .5, .72, .96); hull("pudlo", .72, 1.35); hull("pas", 1.35, 1.5, 1.01)
    hull("gzyms", 2.32, 2.42, 1.03); hull("dach", 2.42, 2.58, .97); hull("nadstawka", 2.58, 2.8, .6)
    box(r, "wnetrze", 0, 1.9, 0, 2.9, .8, .5, AMBER)
    for s in SIDES:
        for i in range(6):
            box(r, "slupek", -1.5+i*.6, 1.9, s*.9, .09, .86, .06, WALNUT)
        for i in range(5):
            box(r, "szyba", -1.2+i*.6, 1.93, s*.88, .5, .72, .015, GLASS)
            box(r, "luk", -1.2+i*.6, 2.24, s*.9, .5, .07, .05, BRASS)
        for z in (.72, -.72):
            rod(r, "slupek", (s*2.03, 1.5, z), (s*2.03, 2.34, z), .05, WALNUT, 6)
        rod(r, "reflektor", (s*2.2, 1.12, 0), (s*2.42, 1.12, 0), .17, BRASS, 14)
        rod(r, "szklo", (s*2.42, 1.12, 0), (s*2.44, 1.12, 0), .13, WHITE, 14)
        # Żuraw na burcie.
        w = [(-.7, 1.05), (-.25, 1.22), (.05, 1.05), (.5, 1.25), (.15, .95), (.55, .85), (.0, .88), (-.2, .95)]
        prism(r, "znak", w, "z", *sorted((s*.92, s*.945)), CREAM)
        beam(r, "szyja", (.0, .95, s*.94), (.8, 1.12, s*.94), .04, .03, BRASS)
    wire(r, [(-.5, 2.8, 0), (0, 3.02, 0), (.5, 2.8, 0)], .03, STEEL, 5)
    for x in (-2.55, 2.55):
        for z in (-1.0, 1.0):
            rod(r, "slupek", (x, .24, z), (x, .95, z), .03, BRASS, 7)
        wire(r, [(x, .9, -1.0), (x, .72, 0), (x, .9, 1.0)], .025, PLUM, 5)


if __name__ == "__main__":
    main("run9")
