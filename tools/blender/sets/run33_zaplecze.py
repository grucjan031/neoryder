"""run33 Muzeum Dobrej Pamięci, część trzecia: sklep, Prezes w kawałkach, pracownia, magazyn i rampa dostaw.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run33_zaplecze.py -- [--only run33_head] [--no-preview]
"""
import random
import sys
from math import exp
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run33_sale import *  # noqa: F403
from run33_sale import MODELS, flatshape, pose  # noqa: E402

MODELS.clear()


# ───────────── Prezes ─────────────

@model(13000, (.35, .15, 1))
def run33_head(r):
    # Marmurowa głowa Prezesa, ok. 3,1 m, na podkładach; miejsce na uśmiech czeka na dostawę.
    before = set(r.children)
    M = MARBLE

    bell = lambda u, v: exp(-u*u-v*v)  # noqa: E731
    # Profil: wysokość, półszerokość, przód, tył.
    keys = [(-.02, .5, .3, .62), (.3, .52, .36, .68), (.4, .6, .7, .7), (.55, .68, .84, .74), (.8, .78, .88, .84), (1.1, .87, .88, .95), (1.5, .93, .88, 1.08), (1.9, .96, .9, 1.16), (2.3, .95, .88, 1.14), (2.62, .84, .74, 1.0), (2.86, .62, .52, .74), (3.0, .34, .28, .4), (3.05, .06, .05, .07)]

    def prof(y):
        for p, q in zip(keys, keys[1:]):
            if y <= q[0]:
                t = (y-p[0])/(q[0]-p[0])
                t = t*t*(3-2*t)*.5+t*.5
                return [p[m]+(q[m]-p[m])*t for m in (1, 2, 3)]
        return keys[-1][1:]

    def face(x, y):
        k = abs(x)
        z = .19*bell((k-.36)/.27, (y-2.02)/.085)+.1*bell(x/.16, (y-2.0)/.1)
        z -= .33*bell((k-.38)/.2, (y-1.78)/.13)
        z += .2*bell((k-.38)/.16, (y-1.75)/.075)
        z += .15*bell((k-.6)/.2, (y-1.42)/.14)-.13*bell((k-.56)/.2, (y-1.0)/.2)
        z -= .09*bell((k-.36-.25*(1.2-y))/.06, (y-1.06)/.16)
        t = min(1, max(0, (1.98-y)/.64))
        amp = .12+.4*t if y > 1.34 else .52*max(0, 1-(1.34-y)/.1)
        z += amp*exp(-(x/(.075+.07*t))**2)
        z += .15*bell((k-.15)/.07, (y-1.36)/.07)
        z += .1*bell(x/.4, (y-1.02)/.17)-.07*bell(x/.3, (y-.74)/.06)
        z += .24*bell(x/.28, (y-.54)/.13)-.03*bell(x/.03, (y-.5)/.08)
        z += .05*bell(x/.5, (y-2.24)/.12)
        return z

    # Kąty gęściej z przodu.
    half = [0, .035, .07, .105, .14, .18, .22, .27, .32, .37, .42, .48, .54, .6, .67, .74, .82, .92, 1.04, 1.18, 1.34, 1.55, 1.8, 2.05, 2.3, 2.55, 2.8, 3.0]
    angles = [*half, pi, *[tau-a for a in reversed(half[1:])]]
    levels = [-.02, .3, .36, .42, .48, .54, .6, .67, .74, .81, .88, .95, 1.02, 1.09, 1.16, 1.22, 1.26, 1.3, 1.34, 1.38, 1.43, 1.48, 1.54, 1.6, 1.65, 1.69, 1.73, 1.77, 1.81, 1.86, 1.92, 1.97, 2.02, 2.08, 2.15, 2.23, 2.31, 2.36, 2.41, 2.47, 2.54, 2.62, 2.71, 2.8, 2.88, 2.95, 3.01, 3.05]
    rings, hair = [], []
    for y in levels:
        w, f, b = prof(y)
        out, wig = [], []
        for a in angles:
            s, c = sin(a), cos(a)
            e = 2/2.3
            x = w*abs(s)**e*(1 if s >= 0 else -1)
            z = (f if c > 0 else b)*abs(c)**e*(1 if c >= 0 else -1)
            front = max(0, min(1, c*2.2))
            z += face(x, y)*front
            # Włosy: linia nad czołem opada do skroni i karku, fale zaczesane do tyłu.
            line = 2.38-.1*(1-min(1, abs(x)/.5)) if c > .5 else 2.38-(.5-c)*1.25
            h = .09+.035*sin(17*x+2.5*z+3*y) if y > line else -.09
            g = sqrt(x*x+z*z) or 1
            h = max(h, -.6*g)
            wig.append((x*(1+h/g), y+(.07 if y > 2.6 else 0), z*(1+h/g)))
            out.append((x, y, z))
        rings.append(out)
        hair.append(wig)
    loft(r, "glowa", rings, M)
    loft(r, "wlosy", [q for q, y in zip(hair, levels) if y > .7], BRASS)
    for k in SIDES:
        wire(r, ringpts(k*.99, 1.62, -.1, .25, "x", 12, -.6, pi+1.4), .06, M, 7)
        wire(r, ringpts(k*.99, 1.62, -.1, .13, "x", 9, -.3, pi+.8), .04, M, 6)
        ball(r, "platek", k*.97, 1.36, -.02, .09, M, 9, 5)
        chunk(r, "malzowina", (k*.94, 1.6, -.1), (.08, .4, .34), (0, 0, 0), M)
    # Zamiast ust: prostokątne gniazdo z kołkami i karteczką.
    box(r, "gniazdo", 0, .93, .98, .62, .2, .14, INK)
    for x in (-.2, 0, .2):
        rod(r, "kolek", (x, .93, 1.02), (x, .93, 1.12), .024, BRASS, 8)
    for y in (.815, 1.045):
        box(r, "rama", 0, y, .985, .68, .03, .17, M)
    for x in (-.325, .325):
        box(r, "rama", x, .93, .985, .03, .26, .17, M)
    goods(r, "stamp", .5, .7, .96, .3, .21, .35)
    # Kołnierzyk urwany w połowie i numer części.
    form(r, "szyja_rant", 0, -.08, [(0, .56, .56, 0), (.07, .56, .56, 0)], STEEL, 20)
    pose(r, before, (-14, 0, 5), (0, .42, .1))
    # Pas transportowy i podkłady.
    for z, y in ((-.55, .2), (.35, .2)):
        box(r, "podklad", 0, y, z, 2.4, .38, .34, PINE, .02)
    for x in (-.86, .86):
        box(r, "podluznica", x, .06, -.1, .24, .12, 2.2, PINE, .01)
    for k in SIDES:
        prism(r, "klin", [(k*.62, .38), (k*1.16, .38), (k*1.16, .86)], "z", -.5, .3, PINE)


@model(3600, (.5, .3, 1))
def run33_hand(r):
    # Marmurowa dłoń wskazująca przyszłość (chwilowo podłogę wyżej); paleta 1,9 × 1,3 m, wysokość 2,3.
    for x in (-.8, 0, .8):
        box(r, "legar", x, .06, 0, .12, .12, 1.2, PINE)
    for i in range(6):
        box(r, "deska", 0, .14, -.5+i*.2, 1.8, .035, .16, PINE)
    before = set(r.children)
    form(r, "mankiet", 0, 0, [(0, .42, .36, 0), (.08, .44, .38, 0), (.3, .42, .36, 0), (.34, .3, .24, 0)], MARBLE, 18)
    rod(r, "spinka", (.4, .18, .05), (.47, .18, .05), .07, BRASS, 12)
    form(r, "nadgarstek", 0, 0, [(.3, .27, .2, 0), (.55, .27, .19, 0), (.85, .38, .2, 0), (1.15, .42, .2, 0), (1.3, .38, .17, 0)], MARBLE, 16)

    def finger(pts, w):
        for i, (p, q) in enumerate(zip(pts, pts[1:])):
            rod(r, "czlon", p, q, w*(1-.08*i), MARBLE, 10)
            ball(r, "staw", *q, w*(1.02-.08*i), MARBLE, 10, 6)
    finger([(-.28, 1.2, 0), (-.3, 1.6, .02), (-.31, 1.88, .02), (-.31, 2.1, .0)], .105)
    for i, x in enumerate((-.06, .15, .34)):
        finger([(x, 1.22, 0), (x, 1.44-.04*i, .16), (x, 1.24-.03*i, .32), (x, 1.05, .24)], .1-.008*i)
    finger([(-.36, .8, .05), (-.44, 1.02, .22), (-.22, 1.14, .36), (.02, 1.14, .38)], .105)
    pose(r, before, (0, -18, 0), (0, .16, 0))
    for k in SIDES:
        beam(r, "pas", (k*.85, .16, 0), (k*.3, .78, .02), .06, .012, OCHRE)
    goods(r, "crate", 0, .3, .62, .5, .25)
    box(r, "tabliczka", 0, .3, .605, .54, .29, .02, PINE)


# ───────────── skrzynie i magazyn ─────────────

def crate(w, h, d, key, lid=True):
    def build(r):
        box(r, "srodek", 0, h/2+.05, 0, w-.06, h-.1, d-.06, PINE)
        for z in SIDES:
            n = max(2, round(h/.22))
            for i in range(n):
                box(r, "deska", 0, .1+(i+.5)*(h-.1)/n, z*(d/2-.02), w, (h-.1)/n-.015, .03, PINE)
            for x in (-w/2+.06, w/2-.06):
                box(r, "listwa", x, h/2+.05, z*(d/2+.005), .11, h-.1, .03, WALNUT)
            goods(r, key, 0, h*.55, z*(d/2+.004), min(w*.62, h*1.3), min(w*.31, h*.65), 0 if z > 0 else pi)
        for x in SIDES:
            for q in (-d/2+.06, d/2-.06):
                box(r, "listwa", x*(w/2+.003), h/2+.05, q, .03, h-.1, .11, WALNUT)
            beam(r, "skos", (x*(w/2+.003), .16, -d/2+.12), (x*(w/2+.003), h-.06, d/2-.12), .03, .1, WALNUT, up=(1, 0, 0))
        for x in (-w/2+.15, w/2-.15):
            box(r, "legar", x, .05, 0, .14, .1, d, WALNUT)
        if lid:
            box(r, "wieko", 0, h+.02, 0, w+.03, .045, d+.03, PINE)
            for x in (-w/2+.12, w/2-.12):
                box(r, "listwa", x, h+.05, 0, .1, .03, d+.03, WALNUT)
        for x in SIDES:
            for z in SIDES:
                box(r, "okucie", x*w/2, h-.08, z*d/2, .07, .12, .07, STEEL)
    return build


for _n, _a in (("a", (1.4, 1.1, 1.0, "crate")), ("b", (1.0, 1.5, .9, "crate")), ("c", (2.2, 1.25, .8, "crate")), ("r", (1.3, 1.15, 1.1, "crate_r"))):
    named("run33_crate_"+_n, 900, (.45, .3, 1), crate(*_a))


@model(2600, (.3, .1, 1))
def run33_zero(r):
    # Eksponat 0: otwarta skrzynia z pianką wyciętą na sylwetkę człowieka. Tył z = −0,45, wysokość 2,6.
    w, h, d = 1.5, 2.6, .9
    box(r, "plecy", 0, h/2, -d/2+.03, w, h, .06, PINE)
    for x in SIDES:
        box(r, "bok", x*(w/2-.03), h/2, 0, .06, h, d, PINE)
        box(r, "okucie", x*(w/2), .14, 0, .03, .1, d+.02, STEEL)
        box(r, "okucie", x*(w/2), h-.14, 0, .03, .1, d+.02, STEEL)
    for y in (.05, h-.05):
        box(r, "dno", 0, y, 0, w, .1, d, PINE)
    box(r, "pianka", 0, h/2, -.08, w-.12, h-.2, .6, GRAPH)
    for i in range(11):
        box(r, "rowek", 0, .2+i*.22, .2235, w-.14, .012, .006, INK)
    fig = [(-.24, .32), (-.04, .32), (-.03, .95), (.03, .95), (.04, .32), (.24, .32), (.24, 1.0), (.3, 1.35), (.38, 1.02), (.48, 1.05), (.36, 1.78), (.12, 1.9), (.1, 1.98), (.15, 2.1), (.13, 2.26), (0, 2.33), (-.13, 2.26), (-.15, 2.1), (-.1, 1.98), (-.12, 1.9), (-.36, 1.78), (-.48, 1.05), (-.38, 1.02), (-.3, 1.35), (-.24, 1.0)]
    flatshape(r, "sylwetka", fig, .222, .23, INK)
    wire(r, [(x, y, .232) for x, y in [*fig, fig[0]]], .014, VIOLET, 5)
    for y in (.85, 1.55):
        for x in SIDES:
            box(r, "pas", x*.56, y, .24, .22, .09, .03, OCHRE)
            box(r, "klamra", x*.46, y, .262, .06, .11, .02, STEEL)
    goods(r, "crate_r", 0, 2.42, .456, .6, .3)
    box(r, "tablica", 0, 2.42, .44, .64, .32, .025, PINE)
    goods(r, "r_tag", .5, .3, .24, .28, .2)
    # Wieko oparte obok.
    before = set(r.children)
    box(r, "wieko", 0, h/2, 0, w, h, .06, PINE)
    for y in (.3, h-.3):
        box(r, "listwa", 0, y, .045, w, .12, .03, WALNUT)
    beam(r, "skos", (-w/2+.1, .4, .045), (w/2-.1, h-.4, .045), .12, .03, WALNUT, up=(0, 0, 1))
    pose(r, before, (-9, 0, 0), (1.62, 0, -.02))


def rack(seed):
    def build(r):
        # Regał zbiorów 3 × 0,95 × 3,2 m, dostępny z obu stron.
        rng = random.Random(seed)
        for x in (-1.46, 0, 1.46):
            for z in (-.43, .43):
                box(r, "slup", x, 1.6, z, .07, 3.2, .06, OCHRE)
            for y in (.5, 2.6):
                beam(r, "stezenie", (x, y, -.43), (x, y+.5, .43), .025, .04, OCHRE)
        for y in (.12, 1.12, 2.12):
            for z in (-.43, .43):
                box(r, "belka", 0, y, z, 2.9, .1, .05, GRAPH)
            box(r, "polka", 0, y+.06, 0, 2.94, .025, .88, STEEL)
            x = -1.34
            while x < 1.2:
                kind = rng.randrange(7)
                w = rng.uniform(.35, .6)
                if x+w > 1.4:
                    break
                c, b = x+w/2, y+.075
                top = .84
                if kind == 0:
                    h = rng.uniform(.35, .7)
                    box(r, "skrzynka", c, b+h/2, 0, w, h, .74, PINE)
                    for q in SIDES:
                        box(r, "listwa", c, b+h*.5, q*.375, w, .06, .02, WALNUT)
                elif kind == 1:  # popiersie pod płótnem
                    form(r, "plotno", c, 0, [(b, .22, .26, 0), (b+.12, .2, .22, 0), (b+.38, .17, .2, 0), (b+.45, .1, .11, 0), (b+.62, .11, .12, 0), (b+.72, .04, .04, 0)], CREAM, 11)
                    halo(r, c, b+.4, 0, .15, OCHRE, .014, 12)
                elif kind == 2:  # waza
                    form(r, "waza", c, 0, [(b, .1, .1, 0), (b+.08, .13, .13, 0), (b+.32, .19, .19, 0), (b+.46, .1, .1, 0), (b+.56, .13, .13, 0)], rng.choice((COPPER, ROYAL, PLUM, SAGE)), 14)
                elif kind == 3:  # obrazy na sztorc
                    for i in range(5):
                        h = rng.uniform(.5, top-.05)
                        box(r, "obraz", x+.05+i*w/5.5, b+h/2, rng.uniform(-.05, .05), .045, h, .7, (WALNUT, BRASS, NIGHT)[i % 3])
                elif kind == 4:  # rulony
                    for i in range(4):
                        px, py = c-.1+.19*(i % 2), b+.09+.16*(i//2)
                        rod(r, "rulon", (px, py, -.42), (px, py, .42), .085, (CREAM, SAND, PLUM, SAGE)[i], 10)
                elif kind == 5:  # pudła archiwalne
                    for i in range(2):
                        for j in range(2):
                            box(r, "pudlo", x+.13+i*.25, b+.14+j*.29, 0, .23, .27, .6, (SAGE, SAND, GRAPH)[(i+j+seed) % 3], .01)
                            for q in SIDES:
                                box(r, "etykieta", x+.13+i*.25, b+.17+j*.29, q*.303, .12, .08, .006, CREAM)
                else:  # zegar albo radio
                    box(r, "radio", c, b+.18, 0, w*.9, .36, .34, WALNUT, .05)
                    for q in SIDES:
                        rod(r, "skala", (c, b+.2, q*.17), (c, b+.2, q*.185), .1, CREAM, 16)
                        rod(r, "galka", (c+.12, b+.08, q*.17), (c+.12, b+.08, q*.2), .022, BRASS, 8)
                x += w+rng.uniform(.05, .12)
        for q in SIDES:
            goods(r, "r_tag" if seed % 2 else "nr17", 0, 2.94, q*.47, .3, .21, 0 if q > 0 else pi)
            box(r, "tabl", 0, 2.94, q*.45, .34, .25, .03, NIGHT)
    return build


named("run33_rack_a", 5200, (.4, .2, 1), rack(3))
named("run33_rack_b", 5200, (.4, .2, 1), rack(8))


@model(5200, (.35, .3, 1))
def run33_retouch(r):
    # Stanowisko retuszu historii: biurko 2,4 m z ekranem, lampą, nożyczkami i ścinkami ludzi. Ekran ku +Z.
    box(r, "blat", 0, .76, 0, 2.4, .05, .9, WALNUT, .015)
    for x in (-1.1, 1.1):
        box(r, "noga", x, .37, 0, .06, .74, .82, GRAPH, .01)
    box(r, "szuflady", .85, .5, 0, .46, .46, .78, NIGHT, .02)
    for i in range(3):
        box(r, "uchwyt", .85, .36+i*.14, .4, .2, .02, .02, BRASS)
    monitor(r, "retouch", -.25, 1.28, -.3, 1.2, .8)
    box(r, "stopa", -.25, .8, -.3, .4, .03, .24, GRAPH)
    box(r, "noga", -.25, .85, -.32, .08, .14, .06, GRAPH)
    box(r, "podswietlacz", -.3, .795, .15, .7, .03, .44, WHITE)
    for i in range(5):
        before = set(r.children)
        flatshape(r, "scinek", [(-.03, 0), (.03, 0), (.035, .1), (.015, .11), (.02, .14), (0, .16), (-.02, .14), (-.015, .11), (-.035, .1)], 0, .003, INK)
        pose(r, before, (-90, 25*i, 0), (-.55+i*.12, .815, .22))
    for s in SIDES:
        beam(r, "nozyczki", (.25-s*.05, .79, .1), (.25+s*.03, .79, .3), .018, .008, STEEL)
        wire(r, ringpts(.25-s*.06, .79, .07, .03, "y", 10), .007, OCHRE, 4)
    wire(r, smooth([(1.0, .79, -.3), (1.05, 1.2, -.3), (.8, 1.5, -.1), (.55, 1.42, .1)], 4), .016, BRASS, 6)
    form(r, "klosz", .52, .12, [(1.28, .13, .13, 0), (1.42, .05, .05, 0)], SAGE, 14)
    drum(r, "zarowka", .52, .12, 1.275, 1.29, .1, WHITE, 12)
    drum(r, "kubek", .72, .25, .785, .88, .04, PLUM, 12)
    box(r, "kosz", -1.45, .2, .1, .34, .4, .34, GRAPH, .02)
    rng = random.Random(3)
    for i in range(9):
        chunk(r, "papier", (-1.45+rng.uniform(-.12, .12), .42+.04*(i % 3), .1+rng.uniform(-.12, .12)), (.1, .07, .08), (30*i, 47*i, 0), CREAM)


@model(3600, (.4, .4, 1))
def run33_worktable(r):
    # Stół konserwatorski 2 × 1,1 m: waza w obejmie, lupa, słoiki, skrzydło małego żurawia.
    box(r, "blat", 0, .86, 0, 2.0, .06, 1.1, PINE, .015)
    for x in (-.9, .9):
        for z in (-.45, .45):
            box(r, "noga", x, .41, z, .08, .82, .08, GRAPH)
    box(r, "polka", 0, .24, 0, 1.86, .04, .96, PINE)
    for i in range(4):
        box(r, "pudlo", -.66+i*.44, .4, 0, .36, .28, .6, (SAGE, SAND, NIGHT, SAGE)[i], .02)
    form(r, "waza", -.55, 0, [(.9, .12, .12, 0), (1.0, .17, .17, 0), (1.28, .22, .22, 0), (1.42, .12, .12, 0), (1.54, .15, .15, 0)], ROYAL, 16)
    halo(r, -.55, 1.2, 0, .225, BRASS, .014, 16)
    for i in range(4):
        chunk(r, "skorupa", (-.2+.12*i, .9, .3-.05*(i % 2)), (.1, .02, .08), (0, 40*i, 8), ROYAL)
    wire(r, smooth([(.0, .89, -.42), (.05, 1.4, -.4), (-.1, 1.62, -.1), (-.3, 1.5, .1)], 4), .014, STEEL, 6)
    rod(r, "lupa", (-.32, 1.49, .12), (-.33, 1.47, .125), .13, BRASS, 20)
    rod(r, "lampa", (-.335, 1.465, .126), (-.34, 1.455, .128), .11, WHITE, 20)
    for i in range(6):
        x = .3+.13*(i % 3)
        z = -.36+.14*(i//3)
        drum(r, "sloik", x, z, .89, 1.02, .05, (OCHRE, PLUM, SAGE, ROYAL, CREAM, COPPER)[i], 10)
        drum(r, "zakretka", x, z, 1.02, 1.045, .052, INK, 10)
    lattice(r, (.1, .98, .3), (.85, 1.05, .25), .16, .1, 4, OCHRE, .02)
    for i in range(5):
        beam(r, "lotka", (.2+.14*i, .93, .32), (.24+.14*i, .92, .52), .06, .012, (OCHRE, RUST)[i % 2])


# ───────────── rampa dostaw ─────────────

@model(9000, (.55, .25, 1))
def run33_truck(r):
    # Ciężarówka Transport Pamięci: 7,4 m, tył (drzwi) ku +Z, kabina ku −Z.
    W = 1.22
    box(r, "rama", 0, .72, .1, .9, .2, 7.0, GRAPH)
    box(r, "skrzynia", 0, 2.12, 1.1, 2*W, 2.5, 5.2, NIGHT, .04)
    for y in (.9, 3.36):
        box(r, "listwa", 0, y, 1.1, 2*W+.05, .08, 5.24, BRASS, .01)
    for k in SIDES:
        goods(r, "truck", k*(W+.006), 2.2, 1.1, 4.6, 1.15, k*pi/2)
        for z in (-1.46, 3.66):
            box(r, "naroznik", k*(W-.02), 2.12, z, .1, 2.5, .1, PORC)
        for i in range(6):
            box(r, "obrys", k*(W+.02), .86, -1.2+i*.92, .02, .05, .12, AMBER)
    for k in SIDES:
        box(r, "drzwi", k*.6, 2.1, 3.72, 1.14, 2.36, .06, NIGHT, .01)
        rod(r, "rygiel", (k*.12, .98, 3.78), (k*.12, 3.24, 3.78), .02, STEEL, 6)
        box(r, "uchwyt", k*.2, 1.7, 3.79, .2, .04, .04, STEEL)
        box(r, "lampa", k*1.0, .76, 3.72, .28, .12, .06, AMBER)
    goods(r, "crate", 0, 2.55, 3.757, 1.6, .8)
    box(r, "odboj", 0, .52, 3.66, 2.3, .16, .16, OCHRE, .02)
    # Kabina.
    prof = [(-3.62, .62), (-1.66, .62), (-1.66, 2.75), (-2.5, 2.82), (-3.2, 2.1), (-3.62, 1.62)]
    prism(r, "kabina", prof, "x", -W+.03, W-.03, PORC)
    quad_pts = [(-W+.2, 2.68, -2.72), (W-.2, 2.68, -2.72), (W-.2, 2.06, -3.29), (-W+.2, 2.06, -3.29)]
    loft(r, "szyba", [quad_pts, [(x, y+.03, z-.03) for x, y, z in quad_pts]], INK)
    for k in SIDES:
        prism(r, "okno", [(-3.0, 1.75), (-1.95, 1.75), (-1.95, 2.55), (-2.5, 2.58), (-2.98, 2.1)], "x", k*(W-.03)-.012, k*(W-.03)+.012, INK)
        box(r, "klamka", k*(W-.02), 1.5, -2.0, .04, .04, .18, BRASS)
        rod(r, "reflektor", (k*.85, 1.0, -3.6), (k*.85, 1.0, -3.68), .15, WHITE, 16)
        rod(r, "lusterko", (k*(W), 2.35, -3.0), (k*(W+.22), 2.4, -3.05), .018, INK, 6)
        box(r, "lusterko", k*(W+.24), 2.2, -3.05, .05, .42, .2, INK, .02)
        box(r, "stopien", k*(W-.08), .5, -2.4, .2, .08, .7, GRAPH, .01)
    box(r, "krata", 0, 1.12, -3.63, 1.2, .5, .04, GRAPH)
    for i in range(5):
        box(r, "zeberko", 0, .94+i*.09, -3.655, 1.1, .03, .02, STEEL)
    box(r, "zderzak", 0, .56, -3.6, 2.36, .24, .2, GRAPH, .04)
    for z in (-2.6, 1.9, 2.95):
        for k in SIDES:
            rod(r, "opona", (k*.8, .48, z), (k*1.16, .48, z), .48, INK, 20)
            rod(r, "felga", (k*1.16, .48, z), (k*1.18, .48, z), .26, STEEL, 16)
        box(r, "blotnik", 0, 1.0, z, 2.36, .04, 1.1, INK)


@model(1200, (.5, .2, 1))
def run33_lift(r):
    # Wózek suwnicy z zawieszoną skrzynią; y = 0 pod szyną, spód skrzyni y = −3,1.
    box(r, "wozek", 0, -.12, 0, .8, .24, .7, OCHRE, .03)
    for x in (-.3, .3):
        for z in SIDES:
            rod(r, "kolo", (x, 0, z*.3), (x, 0, z*.4), .1, INK, 12)
    box(r, "tablica", 0, -.12, .356, .3, .16, .01, INK)
    for x in (-.14, .14):
        rod(r, "lina", (x, -.24, 0), (x, -1.4, 0), .014, STEEL, 5)
    box(r, "zblocze", 0, -1.48, 0, .4, .2, .16, OCHRE, .03)
    for x in SIDES:
        for z in SIDES:
            rod(r, "zawiesie", (0, -1.58, 0), (x*.6, -2.0, z*.45), .012, STEEL, 5)
    box(r, "skrzynia", 0, -2.55, 0, 1.4, 1.06, 1.1, PINE, .015)
    for x in (-.62, .62):
        for z in SIDES:
            box(r, "listwa", x, -2.55, z*.555, .11, 1.06, .03, WALNUT)
    for z in SIDES:
        goods(r, "crate_r", 0, -2.5, z*.574, .9, .45, 0 if z > 0 else pi)
    box(r, "wieko", 0, -2.0, 0, 1.44, .05, 1.14, WALNUT)


@model(4200, (.35, .3, 1))
def run33_guard(r):
    # Pulpit ochrony: ściana podglądu z kamer, krzesło stoi osobno. Ekran ku +Z, plecy z = −0,35.
    box(r, "blat", 0, .8, .1, 2.2, .05, .8, WALNUT, .015)
    box(r, "czolo", 0, .4, -.24, 2.1, .78, .06, NIGHT, .01)
    for x in (-1.02, 1.02):
        box(r, "bok", x, .4, .1, .06, .78, .72, NIGHT, .01)
    monitor(r, "cams", 0, 1.42, -.3, 1.6, .8)
    for x in (-.5, .5):
        box(r, "wspornik", x, .9, -.28, .08, .16, .06, GRAPH)
    box(r, "tyl", 0, 1.42, -.315, 1.2, .5, .03, NIGHT)
    screen(r, "radar", 1.0, 1.2, -.2, .3, .3, -.35)
    box(r, "obudowa", 1.0, 1.0, -.25, .1, .36, .06, GRAPH)
    box(r, "klawiatura", 0, .84, .2, .5, .025, .18, INK, .005)
    drum(r, "termos", -.8, .2, .825, 1.1, .05, SAGE, 12)
    box(r, "kanapka", -.55, .84, .25, .16, .05, .12, SAND, .01)
    for i in range(5):
        rod(r, "klucz", (-.95, .7-.0*i, -.1+i*.1), (-.95, .56, -.1+i*.1), .008, BRASS, 5)


# ───────────── sklep ─────────────

@model(7200, (.45, .3, 1))
def run33_shopshelf(r):
    # Regał z pamiątkami 2,4 × 0,9 × 1,75 m, dostęp z obu stron.
    rng = random.Random(31)
    for x in (-1.17, 1.17):
        box(r, "bok", x, .88, 0, .06, 1.74, .9, WALNUT, .01)
    box(r, "srodek", 0, .88, 0, 2.3, 1.7, .04, NIGHT)
    for y in (.1, .62, 1.14, 1.72):
        box(r, "polka", 0, y, 0, 2.3, .035, .86, WALNUT)
        for z in SIDES:
            box(r, "cennik", 0, y-.005, z*.435, 2.26, .05, .012, BRASS)
    for z in SIDES:
        yaw = 0 if z > 0 else pi
        for row, y in enumerate((.12, .64, 1.16)):
            x = -1.0
            while x < 1.05:
                kind = (row+int(x*7)+(z > 0)) % 3
                if kind == 0:  # kule śnieżne
                    drum(r, "podstawka", x, z*.25, y, y+.06, .08, WALNUT, 12)
                    ball(r, "kula", x, y+.14, z*.25, .085, (ROYAL, SAGE, PLUM)[rng.randrange(3)], 12, 7)
                    ball(r, "blysk", x-.03, y+.19, z*(.25+.06), .014, WHITE, 5, 3)
                    x += .22
                elif kind == 1:  # pudełka
                    key = rng.choice(("box_a", "box_b"))
                    box(r, "pudelko", x+.06, y+.12, z*.22, .3, .22, .16, (OCHRE, PLUM)[key == "box_b"])
                    goods(r, key, x+.06, y+.12, z*.302, .28, .21, yaw)
                    x += .37
                else:  # kubki
                    for i in range(2):
                        drum(r, "kubek", x+i*.11-.02, z*.26, y, y+.1, .042, (CREAM, OCHRE, SAGE, ROYAL)[rng.randrange(4)], 12)
                    x += .24
    for x in (-.6, .6):
        box(r, "tabl", x, 1.92, 0, .8, .36, .03, NIGHT, .01)
        for z in SIDES:
            goods(r, ("card_a", "card_b", "card_c", "card_d")[(x > 0)*2+(z > 0)], x, 1.92, z*.018, .46, .34, 0 if z > 0 else pi)


@model(3200, (.4, .25, 1))
def run33_postcards(r):
    # Obrotowy stojak z pocztówkami, promień 0,42 m, wysokość 1,9.
    drum(r, "stopa", 0, 0, 0, .05, .34, INK, 20)
    rod(r, "os", (0, .05, 0), (0, 1.9, 0), .025, BRASS, 8)
    for i in range(4):
        a = tau*i/4
        c, s = cos(a), sin(a)
        box(r, "sciana", .2*s, 1.05, .2*c, .4 if i % 2 == 0 else .02, 1.5, .02 if i % 2 == 0 else .4, NIGHT)
        for j in range(5):
            goods(r, ("card_a", "card_b", "card_c", "card_d")[(i+j) % 4], .225*s, .45+j*.3, .225*c, .34, .255, a, .12)
            p = (.24*s, .32+j*.3, .24*c)
            beam(r, "drut", (p[0]-.18*c, p[1], p[2]+.18*s), (p[0]+.18*c, p[1], p[2]-.18*s), .012, .02, BRASS)
    ball(r, "galka", 0, 1.93, 0, .05, BRASS, 12, 7)


@model(6200, (.4, .2, 1))
def run33_snowglobe(r):
    # Wielka kula śnieżna z żurawiem w środku; cokół 1,3 m, całość 2,5 m.
    drum(r, "cokol", 0, 0, 0, .1, .82, INK, 30)
    drum(r, "cokol", 0, 0, .1, .62, .76, PLUM, 30)
    drum(r, "cokol", 0, 0, .62, .76, .68, WALNUT, 30)
    for y in (.12, .6, .76):
        halo(r, 0, y, 0, .77 if y < .7 else .68, BRASS, .025, 30)
    goods(r, "box_a", 0, .36, .772, .5, .36)
    form(r, "ziemia", 0, 0, [(.76, .62, .62, 0), (.9, .7, .7, 0), (1.0, .3, .3, 0), (1.02, .05, .05, 0)], CREAM, 24)
    before = set(r.children)
    # Pełne bryły: kratownica tej wielkości zlewa się w kadrze w czarny kłąb konturów.
    beam(r, "wieza", (0, .95, 0), (0, 1.65, 0), .13, .13, OCHRE)
    beam(r, "ramie", (-.36, 1.64, 0), (.55, 2.05, 0), .09, .09, OCHRE)
    box(r, "przeciwwaga", -.32, 1.6, 0, .16, .14, .14, GRAPH, .01)
    box(r, "kabina", .06, 1.62, 0, .16, .15, .16, CREAM, .01)
    rod(r, "lina", (.5, 2.0, 0), (.5, 1.4, 0), .006, STEEL, 4)
    box(r, "skrzynka", .5, 1.34, 0, .16, .12, .12, ROYAL)
    pose(r, before, (0, -25, 0), (0, 0, 0))
    for i in range(5):
        a = tau*i/5+.4
        x, z = .45*cos(a), .45*sin(a)
        h = .2+.08*(i % 3)
        box(r, "domek", x, .92+h/2, z, .14, h, .14, (SAGE, PLUM, NIGHT)[i % 3])
        box(r, "okno", x, .95+h*.6, z+.072, .05, .05, .004, AMBER)
    rng = random.Random(6)
    for i in range(70):
        e, a, q = rng.uniform(-.5, .95), rng.random()*tau, .74*rng.random()**.4
        c = sqrt(1-e*e)
        chunk(r, "platek", (q*c*cos(a), 1.58+q*e, q*c*sin(a)), (.03, .03, .03), (45, 45, 0), "mat_nat_snow")
    ring = lambda rad, y, m=30: [(rad*sin(tau*i/m), y, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731
    funnel(r, "szklo", [ring(.9*cos(radians(t)), 1.58+.9*sin(radians(t))) for t in range(-60, 91, 15)], GLASS)


@model(3600, (.35, .3, 1))
def run33_till(r):
    # Kasa sklepu: lada 2,4 m z mosiężną maszyną i miską na resztki wspomnień.
    box(r, "cokol", 0, .05, 0, 2.3, .1, .62, INK)
    box(r, "korpus", 0, .5, 0, 2.4, .84, .7, PLUM, .02)
    box(r, "blat", 0, .95, 0, 2.5, .07, .8, WALNUT, .015)
    for i in range(12):
        box(r, "lamela", -1.1+i*.2, .5, .355, .09, .76, .02, OCHRE if i % 2 else CREAM, .005)
    box(r, "maszyna", .6, 1.16, 0, .5, .34, .42, BRASS, .05)
    prism(r, "klawisze", [(.2, .99), (.38, .99), (.2, 1.2)], "x", .4, .8, WALNUT)
    for i in range(4):
        for j in range(3):
            drum(r, "klawisz", .46+i*.09, .24+j*.05, 1.14-.06*j, 1.17-.06*j, .02, CREAM, 8)
    monitor(r, "till", .6, 1.46, -.05, .46, .23, BRASS)
    form(r, "miska", -.3, .1, [(.985, .08, .08, 0), (1.02, .16, .16, 0), (1.09, .2, .2, 0)], SAGE, 16)
    for i in range(12):
        a = i*2.4
        ball(r, "cukierek", -.3+.11*cos(a)*(i/12), 1.09+.02*(i % 2), .1+.11*sin(a)*(i/12), .032, (OCHRE, PLUM, CREAM, ROYAL)[i % 4], 7, 4)
    for i in range(4):
        box(r, "torba", -.85+.02*i, 1.0+i*.012, 0, .4, .01, .3, (CREAM, OCHRE)[i % 2])
    goods(r, "guide", -.75, 1.25, .1, .28, .2)
    box(r, "stojak", -.75, 1.2, .09, .32, .3, .015, NIGHT)


@model(7600, (.4, .4, 1))
def run33_plush(r):
    # Kosz pluszowych żurawi, 1,3 m.
    rng = random.Random(14)
    box(r, "kosz", 0, .35, 0, 1.3, .66, 1.3, NIGHT, .03)
    for y in (.06, .68):
        box(r, "rant", 0, y, 0, 1.36, .06, 1.36, BRASS, .01)
    for z in SIDES:
        goods(r, "card_d", 0, .38, z*.656, .66, .5, 0 if z > 0 else pi)
    for i in range(16):
        before = set(r.children)
        s = 1
        form(r, "tulow", 0, 0, [(0, .06, .08, 0), (.07, .12, .16, 0), (.17, .1, .13, 0), (.24, .03, .04, 0)], (OCHRE, OCHRE, SAND, SAGE)[i % 4], 10)
        rod(r, "szyja", (0, .18, .08), (0, .38, .16), .035, (OCHRE, OCHRE, SAND, SAGE)[i % 4], 7)
        ball(r, "glowa", 0, .41, .18, .06, (OCHRE, OCHRE, SAND, SAGE)[i % 4], 9, 6)
        form(r, "dziob", 0, .25, [(.385, .012, .05, 0), (.41, .018, .07, 0)], GRAPH, 6)
        for k in SIDES:
            ball(r, "oko", k*.05, .43, .2, .014, INK, 6, 4)
            box(r, "skrzydlo", k*.12, .13, -.02, .03, .12, .2, CREAM, .01)
        x, z = -.42+.28*(i % 4), -.42+.28*(i//4)
        pose(r, before, (rng.uniform(-40, 30), rng.uniform(0, 360), rng.uniform(-30, 30)), (x, .66+.1*(1-max(abs(x), abs(z)))*s, z))


@model(3200, (.35, .15, 1))
def run33_shirts(r):
    # Ścianka z koszulkami BYŁEM W MUZEUM I PAMIĘTAM; tył z = 0, 2,6 × 2,4 m.
    box(r, "tyl", 0, 1.25, .03, 2.6, 2.3, .05, WALNUT, .01)
    for y in (.09, 2.42):
        box(r, "listwa", 0, y, .05, 2.66, .06, .1, BRASS)
    for i in range(6):
        x, y = -.84+.84*(i % 3), .75+1.05*(i//3)
        m = (PLUM, ROYAL, PLUM, ROYAL, PLUM, ROYAL)[i]
        prism(r, "koszulka", [(x-.22, y-.38), (x+.22, y-.38), (x+.22, y+.16), (x+.34, y+.08), (x+.4, y+.22), (x+.2, y+.38), (x+.08, y+.4), (x, y+.35), (x-.08, y+.4), (x-.2, y+.38), (x-.4, y+.22), (x-.34, y+.08), (x-.22, y+.16)], "z", .07, .11, m)
        goods(r, "shirt", x, y+.02, .114, .38, .27)
        wire(r, [(x-.18, y+.36, .1), (x, y+.48, .09), (x+.18, y+.36, .1)], .008, STEEL, 4)


if __name__ == "__main__":
    main("run33")
