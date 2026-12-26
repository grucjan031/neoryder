"""run33 Muzeum Dobrej Pamięci, część druga: eksponaty sal (Dolne, szklanka, codzienność, roboty, niebo, ogród, bajki).
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run33_sale.py -- [--only run33_glass] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run33_muzeum import *  # noqa: F403
from run33_muzeum import MODELS, ba  # noqa: E402

MODELS.clear()


def pose(r, before, turn=(0, 0, 0), shift=(0, 0, 0)):
    """Obrót (stopnie X, Y, Z glTF) i przesunięcie części dodanych po `before`."""
    from mathutils import Euler, Vector as V
    m = Euler([radians(a) for a in turn]).to_matrix()
    bpy.context.view_layer.update()
    for o in [c for c in r.children if c not in before]:
        inv = r.matrix_world.inverted() @ o.matrix_world
        for v in o.data.vertices:
            p = inv @ v.co
            q = m @ V((p.x, p.z, -p.y))+V(shift)
            v.co = (q.x, -q.z, q.y)
        o.matrix_parent_inverse.identity()
        o.matrix_basis.identity()


def flatshape(r, name, pts, z0, z1, mat):
    prism(r, name, pts, "z", z0, z1, mat)


# ───────────── Dzielnice Dolne ─────────────

@model(14000, (.45, .7, 1))
def run33_city(r):
    # Makieta 1:200 w niecce 7,2 × 4,2 m; lustro wody dodaje mapa na y = 0,66.
    rng = random.Random(41)
    W, D = 7.2, 4.2
    box(r, "cien", 0, .05, 0, W-.2, .1, D-.2, INK)
    box(r, "spod", 0, .3, 0, W-.04, .46, D-.04, NIGHT)
    for z in SIDES:
        box(r, "burta", 0, .42, z*(D/2-.06), W, .66, .12, PORC, .015)
        box(r, "rant", 0, .77, z*(D/2-.06), W+.04, .05, .17, BRASS, .01)
    for x in SIDES:
        box(r, "burta", x*(W/2-.06), .42, 0, .12, .66, D-.2, PORC, .015)
        box(r, "rant", x*(W/2-.06), .77, 0, .17, .05, D+.04, BRASS, .01)
    # Wzgórze Kurogane na suchym wschodzie, reszta tonie ku zachodowi.
    prism(r, "wzgorze", [(1.5, .5), (3.44, .5), (3.44, 1.08), (2.7, 1.08), (2.3, .9), (1.8, .66)], "z", -1.94, 1.94, SAND)
    mats = (CREAM, SAND, SAGE, PLUM, NIGHT, OCHRE, PORC)

    def house(x, z, w, d, y0, y1, mat, lit=True):
        box(r, "dom", x, (y0+y1)/2, z, w, y1-y0, d, mat)
        box(r, "dach", x, y1+.012, z, w+.03, .024, d+.03, INK)
        rows = int((y1-max(y0, .7))/.13)
        for i in range(rows):
            y = y1-.09-i*.13
            for sz in SIDES:
                for q in range(max(1, int(w/.11))):
                    if rng.random() < (.6 if lit else .2):
                        n = max(1, int(w/.11))
                        box(r, "okno", x-w/2+(q+.5)*w/n, y, z+sz*(d/2+.003), .045, .06, .008, AMBER if lit else INK)
    for i in range(11):
        for j in range(7):
            x, z = -3.15+i*.44, -1.62+j*.54
            if rng.random() < .14 or (i in (4,)) or j == 3:
                continue
            sink = .5
            h = .74+max(0, (i-1))*.055+rng.random()*.42
            if rng.random() < .15:
                h += .5
            house(x+rng.uniform(-.03, .03), z+rng.uniform(-.03, .03), .28+rng.random()*.08, .3+rng.random()*.1, sink, h, mats[rng.randrange(7)], i > 3)
    for x, z, w, d, h in ((2.15, -1.3, .5, .5, 1.7), (2.2, 1.35, .46, .5, 1.55), (3.1, 1.45, .42, .5, 1.75), (3.1, -1.5, .4, .4, 1.62)):
        house(x, z, w, d, .8, h, PORC)
    # Wieża fundatora: stopniowana, z mosiężną koroną.
    for w, y0, y1 in ((.86, 1.08, 1.5), (.64, 1.5, 2.0), (.42, 2.0, 2.45)):
        house(2.85, 0, w, w, y0, y1, NIGHT)
        box(r, "gzyms", 2.85, y1+.02, 0, w+.05, .03, w+.05, BRASS)
    rod(r, "iglica", (2.85, 2.45, 0), (2.85, 2.85, 0), .02, BRASS, 6)
    ball(r, "latarnia", 2.85, 2.87, 0, .05, AMBER, 10, 6)
    # Wiadukt przecinający zalane kwartały, urwany w wodzie.
    for i in range(9):
        x = 1.9-i*.44
        y = 1.0-.045*i
        box(r, "filar", x, (y+.4)/2, .0, .05, y-.4, .12, CONCRETE)
        beam(r, "jezdnia", (x+.22, y+.02, 0), (x-.22, y-.025, 0), .24, .035, CONCRETE)
        for k in SIDES:
            beam(r, "bariera", (x+.22, y+.06, k*.115), (x-.22, y+.015, k*.115), .012, .03, OCHRE)
    beam(r, "zwalony", (-2.0, .62, .02), (-2.5, .5, .1), .24, .035, CONCRETE)
    # Bramka na schodach w górę: jedyna droga na suche.
    for i in range(6):
        box(r, "schodek", 1.48+i*.05, .6+i*.05, .95, .05, .1, .3, PORC)
    for k in SIDES:
        box(r, "bramka", 1.8, .98, .95+k*.17, .05, .28, .04, INK)
    box(r, "szlaban", 1.8, .98, .95, .03, .03, .32, AMBER)
# Listowie bez konturu: tusz zalewałby drobne liście na czarno.
LEAF, LIME = "mat_bio_leaf", "mat_bio_leaf_lime"


@model(700, (.5, .4, 1))
def run33_ferry(r):
    # Mały prom makiety, 0,5 m; y = 0 lustro wody.
    prism(r, "kadlub", [(-.24, -.03), (.2, -.03), (.27, .05), (-.26, .05)], "z", -.08, .08, ROYAL)
    box(r, "poklad", 0, .055, 0, .5, .012, .17, PINE)
    box(r, "nadbudowa", -.05, .1, 0, .26, .08, .11, CREAM)
    for i in range(4):
        for k in SIDES:
            box(r, "okno", -.14+i*.06, .105, k*.057, .035, .035, .004, AMBER)
    box(r, "mostek", .03, .16, 0, .09, .05, .09, PORC)
    rod(r, "komin", (-.1, .14, 0), (-.1, .22, 0), .018, OCHRE, 8)


@model(9000, (.7, .15, 1))
def run33_tram(r):
    # Czoło zatopionego tramwaju wychodzi ze ściany na 4,6 m (tył z = 0, przód +Z); pochylony, z linią wody i glonami.
    rng = random.Random(4)
    start = set(r.children)
    L = 4.7
    side = [(-1.2, .55), (1.2, .55), (1.27, 1.5), (1.2, 2.75), (.98, 3.02), (-.98, 3.02), (-1.2, 2.75), (-1.27, 1.5)]
    prism(r, "pudlo_dol", [(-1.2, .55), (1.2, .55), (1.27, 1.5), (-1.27, 1.5)], "z", -.7, L, OCHRE)
    prism(r, "pudlo_gora", [(-1.27, 1.5), (1.27, 1.5), (1.2, 2.75), (.98, 3.02), (-.98, 3.02), (-1.2, 2.75)], "z", -.7, L, CREAM)
    prism(r, "nos", [(x*.9, .55+(y-.55)*.98) for x, y in side], "z", L, L+.22, OCHRE)
    box(r, "dach", 0, 3.08, 1.9, 1.7, .1, 5.0, GRAPH, .03)
    box(r, "pas", 0, 1.5, 2, 2.6, .07, 5.42, BRASS)
    box(r, "zderzak", 0, .5, L+.2, 2.1, .2, .24, GRAPH, .04)
    # Szyba czołowa, tablica linii, reflektory.
    box(r, "szyba", 0, 2.02, L+.225, 1.72, .95, .02, INK)
    for x in (-.86, 0, .86):
        box(r, "slupek", x, 2.02, L+.24, .06, 1.0, .04, CREAM)
    box(r, "skrzynka", 0, 2.76, L+.17, 1.5, .4, .2, INK, .03)
    goods(r, "line4", 0, 2.76, L+.275, 1.4, .35)
    for x in (-.72, .72):
        rod(r, "reflektor", (x, 1.05, L+.2), (x, 1.05, L+.3), .17, STEEL, 16)
        rod(r, "klosz", (x, 1.05, L+.3), (x, 1.05, L+.315), .13, AMBER if x < 0 else INK, 16)
        beam(r, "wycieraczka", (x*.55, 1.6, L+.25), (x*.9, 2.25, L+.25), .025, .02, INK)
    for k in SIDES:
        for i in range(3):
            z = .55+i*1.35
            box(r, "okno", k*1.235, 2.08, z, .05, .86, 1.05, INK, .01)
            box(r, "odblask", k*1.262, 2.2, z-.2, .008, .5, .08, SAGE)
        box(r, "drzwi", k*1.27, 1.65, 4.2, .05, 1.95, .62, GRAPH, .01)
        box(r, "szyba_drzwi", k*1.3, 2.05, 4.2, .02, 1.0, .46, INK)
    for z in (1.0, 3.7):
        for k in SIDES:
            rod(r, "kolo", (k*.6, .36, z), (k*.78, .36, z), .36, INK, 18)
            rod(r, "piasta", (k*.78, .36, z), (k*.82, .36, z), .12, RUST, 12)
        box(r, "wozek", 0, .4, z, 1.1, .22, 1.3, GRAPH, .02)
    # Linia wody z mułem, muszle i glony spływające z dachu.
    for k in SIDES:
        box(r, "mul", k*1.262, 1.02, 2, .03, .08, 5.35, MOSS)
    for i in range(46):
        k = rng.choice(SIDES)
        ball(r, "muszla", k*1.26, .62+rng.random()*.75, rng.uniform(0, 4.6), .03+.035*rng.random(), rng.choice((CREAM, SAND, PORC)), 6, 4)
    for i in range(20):
        k = rng.choice(SIDES)
        z = rng.uniform(.1, 4.6)
        top = 3.0
        ln = rng.uniform(.5, 1.5)
        w = rng.uniform(.05, .12)
        beam(r, "glon", (k*1.02, top+.03, z), (k*1.24, top-.3, z), w, .03, MOSS)
        beam(r, "glon", (k*1.24, top-.3, z), (k*1.3, top-.3-ln, z+.05), w, .025, MOSS)
    for x in (-1.05, -.96, -.88, .9, .97, 1.06):
        beam(r, "glon", (x, 3.0, L+.24), (x+.03, 2.6-rng.random()*.8, L+.3), .06, .025, MOSS)
    wire(r, smooth([(-.5, 3.13, 1), (0, 3.7, 1.6), (.4, 3.75, 2.4)], 4), .03, STEEL, 6)
    pose(r, start, (3.5, 0, -3), (0, .27, 0))
    # Kołyska muzealna trzyma wagon w poziomie posadzki.
    for z in (1.7, 3.0):
        box(r, "kolyska", 0, .16, z, 2.9, .32, .3, NIGHT, .03)
        for k in SIDES:
            prism(r, "klin", [(k*1.0, .3), (k*1.45, .3), (k*1.45, .95), (k*1.28, .95)], "z", z-.12, z+.12, NIGHT)


@model(5200, (.3, .12, 1))
def run33_doors(r):
    # Troje drzwi z zalanych kamienic na wspólnej podstawie, 3,9 m; linia wody rośnie z lewej na prawą.
    box(r, "podstawa", 0, .06, 0, 4.0, .12, .7, NIGHT, .02)
    box(r, "listwa", 0, .125, 0, 4.02, .02, .72, BRASS)
    for i, (x, m, lvl) in enumerate(((-1.3, ROYAL, .8), (0, SAGE, 1.35), (1.3, OCHRE, 1.9))):
        for k in SIDES:
            box(r, "oscieznica", x+k*.55, 1.24, 0, .12, 2.24, .2, CREAM, .01)
        box(r, "nadproze", x, 2.42, 0, 1.24, .14, .22, CREAM, .01)
        box(r, "skrzydlo", x, 1.22, 0, .98, 2.2, .07, m, .008)
        for z in SIDES:
            for y, h in ((.68, .82), (1.75, .9)):
                for q in SIDES:
                    box(r, "kwatera", x+q*.23, y, z*.04, .34, h, .02, m, .01)
                    box(r, "wglebienie", x+q*.23, y, z*.046, .24, h-.12, .016, m, .01)
            # Zaciek: dolna część ciemniejsza od mułu.
            box(r, "muł", x, .12+lvl/2, z*.054, .97, lvl, .006, MOSS if i else CONCRETE)
            box(r, "kreska", x, .12+lvl, z*.058, 1.0, .035, .01, INK)
            rod(r, "klamka", (x+.38, 1.16, z*.04), (x+.38, 1.16, z*.11), .02, BRASS, 8)
            rod(r, "klamka", (x+.38, 1.16, z*.11), (x+.26, 1.16, z*.11), .015, BRASS, 6)
        goods(r, "nr17" if i == 1 else "tag", x, 1.95 if i != 1 else 1.98, .062, .3 if i == 1 else .12, .21 if i == 1 else .18)
        for j in range(7):
            box(r, "miarka", x-.55, .5+j*.24+.03*(j % 2), .104, .09, .014, .006, (INK, PLUM)[j % 2])
    for x in (-.65, .65):
        chunk(r, "zastrzal", (x, .55, -.2), (.06, 1.0, .06), (18, 0, 0), BRASS)


# ───────────── burza w szklance ─────────────

@model(17000, (.45, .2, 1))
def run33_glass(r):
    # Szklanka herbaty 40:1: spodek, mosiężny koszyk, szkło do y = 5,5, ciemny napar, statek i chmury.
    rng = random.Random(51)
    form(r, "spodek", 0, 0, [(0, 1.7, 1.7, 0), (.06, 2.2, 2.2, 0), (.2, 2.95, 2.95, 0), (.27, 3.0, 3.0, 0), (.24, 2.9, 2.9, 0), (.16, 2.1, 2.1, 0)], PORC, 40)
    halo(r, 0, .265, 0, 2.97, BRASS, .04, 48)
    halo(r, 0, .19, 0, 2.5, ROYAL, .025, 48)
    # Koszyk: obręcze i ażur z błyskawic.
    for y, rad, t in ((.34, 2.06, .09), (.62, 2.12, .05), (2.35, 2.2, .06), (2.62, 2.22, .09)):
        halo(r, 0, y, 0, rad, BRASS, t, 48)
    drum(r, "dno", 0, 0, .18, .36, 2.05, BRASS, 40)
    n = 18
    for i in range(n):
        a = tau*i/n
        q = lambda b, y: (2.15*sin(b), y, 2.15*cos(b))  # noqa: E731
        w = tau/n
        for p in ([q(a, .62), q(a+w*.45, 1.5), q(a+w*.12, 1.5), q(a+w*.62, 2.36)], [q(a+w, .62), q(a+w*.85, 1.0), q(a+w*.9, 1.7), q(a+w, 2.36)]):
            wire(r, p, .032, BRASS, 5)
        if i % 2 == 0:
            wire(r, [(2.17*sin(a+w*.75+.045*cos(t)), 2.0+.12*sin(t), 2.17*cos(a+w*.75+.045*cos(t))) for t in (j*tau/8 for j in range(9))], .02, BRASS, 5)
    # Ucho od wschodu.
    wire(r, smooth([(2.15, 2.45, 0), (2.9, 2.62, 0), (3.45, 2.1, 0), (3.3, 1.3, 0), (2.7, .75, 0), (2.12, .6, 0)], 5), .11, BRASS, 10)
    ball(r, "galka", 2.92, 2.72, 0, .13, BRASS, 12, 7)
    # Szkło i napar.
    ring = lambda rad, y, m=40: [(rad*sin(tau*i/m), y, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731
    funnel(r, "szklo", [ring(1.98, .36), ring(2.05, 2.6), ring(2.16, 5.5)], GLASS)
    halo(r, 0, 5.5, 0, 2.16, PORC, .035, 48)
    funnel(r, "napar", [ring(1.93, .37), ring(1.99, 2.6), ring(2.02, 3.1)], NIGHT)
    # Fale: siatka biegunowa z grzebieniami.
    rows = []
    wave = lambda a, rad: 3.12+.2*sin(a*3+rad*4.2)+.1*sin(a*7-rad*3)  # noqa: E731
    for j in range(9):
        rad = 2.02*(1-j/8)
        rows.append([(rad*sin(tau*i/40), (3.1 if j == 0 else wave(tau*i/40, rad)), rad*cos(tau*i/40)) for i in range(40)])
    centre = 3.2
    rows[-1] = [(.001*sin(tau*i/40), centre, .001*cos(tau*i/40)) for i in range(40)]
    funnel(r, "fale", rows, ROYAL)
    for i in range(26):
        a, rad = rng.random()*tau, .5+rng.random()*1.4
        y = wave(a, rad)
        pts = [(rad*sin(a+t*.1), y+.05+.02*sin(t*2), rad*cos(a+t*.1)) for t in range(-2, 3)]
        wire(r, pts, .024, CREAM, 4)
    # Statek na grzbiecie fali.
    before = set(r.children)
    prism(r, "kadlub", [(-.5, .16), (.42, .16), (.66, .34), (.4, .3), (-.42, .3), (-.56, .42)], "z", -.13, .13, WALNUT)
    for x, h in ((-.25, .9), (.14, 1.05)):
        rod(r, "maszt", (x, .28, 0), (x, .28+h, 0), .018, WALNUT, 6)
        for y, w in ((.52, .4), (.86, .3)):
            chunk(r, "zagiel", (x+.03, .28+y, 0), (.03, .27, w), (0, 0, -8), CREAM)
    box(r, "latarnia", -.5, .5, 0, .05, .07, .05, AMBER)
    pose(r, before, (0, 35, 14), (-.1, 3.12, .1))
    # Chmury zawieszone w szklance i błyskawice.
    for i in range(17):
        a = tau*i/17*2.4
        rad = .15+.75*(i/17)
        s = .34+.2*rng.random()
        form(r, "chmura", rad*sin(a), rad*cos(a), [(4.95-s*.55+.16*(i % 3), .02, .02, 0), (4.95-s*.4+.16*(i % 3), s*.8, s*.8, 0), (4.95+.16*(i % 3), s*1.08, s*1.08, 0), (4.95+s*.5+.16*(i % 3), s*.72, s*.72, 0), (4.95+s*.75+.16*(i % 3), .03, .03, 0)], (GRAPH, NIGHT, PLUM, GRAPH)[i % 4], 9)
    for x, z, yaw, h in ((.5, .35, 20, 1.15), (-.55, -.3, 110, 1.0), (-.25, .75, 200, .8)):
        before = set(r.children)
        flatshape(r, "blysk", [(.02, h), (-.16, h*.46), (-.01, h*.46), (-.1, 0), (.16, h*.6), (.02, h*.6), (.14, h)], -.02, .02, AMBER if h > 1.1 else WHITE)
        pose(r, before, (0, yaw, 0), (x, 4.62-h, z))


@model(900, (.5, .2, 1))
def run33_spoon(r):
    # Łyżeczka do mieszania burzy; obraca się wokół osi szklanki (x = z = 0), y od posadzki.
    wire(r, smooth([(1.0, 2.7, 0), (1.35, 4.3, 0), (1.72, 5.7, 0), (1.98, 6.7, 0)], 4), .075, STEEL, 8)
    ball(r, "koncowka", 2.03, 6.86, 0, .19, BRASS, 12, 8)
    form(r, "czerpak", .82, 0, [(1.7, .05, .03, 0), (1.95, .2, .06, 0), (2.3, .24, .07, 0), (2.65, .13, .05, 0), (2.8, .06, .05, 0)], STEEL, 12)


def sugar(bitten):
    def build(r):
        rng = random.Random(7+bitten)
        s = 1.42
        if bitten:
            h = s*.62
            box(r, "kostka", 0, h/2, 0, s, h, s, CREAM, .09)
            box(r, "resztka", -.22, h+.24, -.2, s*.62, .5, s*.6, CREAM, .1)
            box(r, "okruch", .48, h+.1, .3, .38, .24, .4, CREAM, .07)
        else:
            box(r, "kostka", 0, s/2, 0, s, s, s, CREAM, .1)
        for _ in range(70):
            axis = rng.randrange(3)
            c = [rng.uniform(-.6, .6), rng.uniform(.1, (h if bitten else s)-.1), rng.uniform(-.6, .6)]
            if axis == 1:
                c[1] = (h if bitten else s)-.01
                if bitten and c[0] < .2 and c[2] < .15:
                    continue
            else:
                c[axis] = rng.choice(SIDES)*(s/2-.01)
            q = .05+rng.random()*.07
            chunk(r, "krysztal", c, (q, q, q), (rng.uniform(0, 60), rng.uniform(0, 60), 0), (PORC, CREAM)[rng.random() < .4])
        for i in range(9):
            a = rng.random()*tau
            q = .05+rng.random()*.08
            chunk(r, "okruszek", (cos(a)*(.85+rng.random()*.2), q/2, sin(a)*(.85+rng.random()*.2)), (q, q, q), (0, rng.uniform(0, 80), 0), CREAM)
    return build


named("run33_sugar", 2400, (.5, .35, 1), sugar(False))
named("run33_sugar_bitten", 2400, (.5, .35, 1), sugar(True))


@model(2200, (.4, .5, 1))
def run33_teabag(r):
    # Torebka herbaty jak materac: 2,3 × 1,6 × 0,75 m, nitka i kartka HERBATA BURZOWA.
    slab(r, "torebka", 0, 0, 0, 2.2, .3, 1.6, .1, SAND)
    form(r, "susz", 0, 0, [(.3, 1.0, .7, 0), (.5, .9, .6, 0), (.66, .55, .34, 0), (.72, .1, .08, 0)], SAND, 16)
    for k in SIDES:
        box(r, "zgrzew", k*1.12, .16, 0, .14, .08, 1.6, CREAM)
        for i in range(12):
            box(r, "prazek", k*1.12, .205, -.73+i*.133, .13, .012, .04, SAND)
    drum(r, "zszywka", .95, 0, .32, .36, .06, STEEL, 8)
    wire(r, smooth([(.95, .36, 0), (.6, .8, .3), (.9, .5, .9), (1.3, .05, 1.1), (1.5, .05, 1.35)], 5), .022, CREAM, 5)
    before = set(r.children)
    box(r, "kartka", 0, 0, 0, .6, .9, .03, CREAM)
    goods(r, "tag", 0, 0, .018, .58, .87)
    pose(r, before, (-78, 25, 0), (1.72, .13, 1.55))


@model(2600, (.4, .15, 1))
def run33_lemon(r):
    # Plaster cytryny na stojaku, średnica 2,1 m.
    c = 1.28
    rod(r, "skorka", (0, c, -.14), (0, c, .14), 1.05, OCHRE, 36)
    rod(r, "albedo", (0, c, -.15), (0, c, .15), .97, CREAM, 36)
    for i in range(9):
        a0, a1 = tau*i/9+.05, tau*(i+1)/9-.05
        pts = [(.1*cos((a0+a1)/2), c+.1*sin((a0+a1)/2))]+[(.88*cos(a0+(a1-a0)*t/5), c+.88*sin(a0+(a1-a0)*t/5)) for t in range(6)]
        prism(r, "czastka", pts, "z", -.165, .165, BRASS)
    for i in range(3):
        a = tau*i/3+.6
        for z in SIDES:
            form(r, "pestka", .4*cos(a), z*.165, [(c+.4*sin(a)-.07, .01, .01, 0), (c+.4*sin(a), .035, .02, 0), (c+.4*sin(a)+.07, .01, .01, 0)], SAND, 6)
    box(r, "stopa", 0, .05, 0, 1.3, .1, .7, NIGHT, .02)
    for k in SIDES:
        beam(r, "widelki", (k*.45, .08, 0), (k*.62, .55, 0), .1, .4, BRASS)


# ───────────── życie codzienne ─────────────

def dais(r, rad, steps=2, mat=PORC, h=.17):
    for i in range(steps):
        drum(r, "podest", 0, 0, i*h, (i+1)*h, rad-i*.32, mat, 32)
        halo(r, 0, (i+1)*h-.011, 0, rad-i*.32, BRASS, .018, 32)
    return steps*h


@model(8500, (.35, .2, 1))
def run33_throne(r):
    # Tron domowy: sedes na podium pod baldachimem, spłuczka z koroną, papier jak zwój dekretów.
    y = dais(r, 1.75, 3)
    # Chodnik schodzi po stopniach: płat na stopniu i płat na czole.
    for i, (z0, z1) in enumerate(((-.55, 1.03), (1.03, 1.35), (1.35, 1.67))):
        top = y-i*.17
        box(r, "dywan", 0, top+.012, (z0+z1)/2, .84, .024, z1-z0, PLUM)
        box(r, "dywan", 0, top-.075, z1+.045, .84, .19, .09, PLUM)
    form(r, "noga", 0, .05, [(y, .26, .34, 0), (y+.05, .24, .32, 0), (y+.2, .17, .26, 0), (y+.32, .24, .33, 0), (y+.42, .27, .38, 0)], CREAM, 20)
    form(r, "deska", 0, .08, [(y+.42, .28, .39, 0), (y+.46, .29, .4, 0), (y+.475, .27, .38, 0)], WALNUT, 20)
    form(r, "otwor", 0, .12, [(y+.476, .17, .24, 0), (y+.48, .17, .24, 0)], INK, 18)
    before = set(r.children)
    form(r, "klapa", 0, 0, [(0, .28, .4, 0), (.03, .28, .4, 0)], WALNUT, 20)
    pose(r, before, (-80, 0, 0), (0, y+.83, -.27))
    box(r, "spluczka", 0, y+.92, -.42, .62, .42, .22, CREAM, .04)
    box(r, "wieko", 0, y+1.15, -.42, .66, .05, .25, CREAM, .015)
    rod(r, "przycisk", (0, y+1.17, -.42), (0, y+1.2, -.42), .05, BRASS, 12)
    # Oparcie tronu z promieniami.
    box(r, "oparcie", 0, y+1.35, -.66, 1.3, 2.5, .1, WALNUT, .02)
    box(r, "obicie", 0, y+1.75, -.597, 1.02, 1.5, .046, PLUM, .01)
    for i in range(5):
        for j in range(3):
            ball(r, "guzik", -.4+i*.2+(.1 if j % 2 else 0)*(i < 4), y+1.3+j*.42, -.572, .022, BRASS, 7, 4)
    for i in range(9):
        a = radians(20+17.5*i)
        beam(r, "promien", (.25*cos(a), y+2.62+.25*sin(a), -.66), (.95*cos(a), y+2.62+.95*sin(a)*.72, -.66), .07, .04, BRASS)
    drum(r, "slonce", 0, -.66, y+2.5, y+2.5, .01, BRASS, 6)
    rod(r, "slonce", (0, y+2.62, -.7), (0, y+2.62, -.58), .3, BRASS, 20)
    for k in SIDES:
        rod(r, "slup", (k*.72, y, -.66), (k*.72, y+2.62, -.66), .05, BRASS, 10)
        ball(r, "galka", k*.72, y+2.7, -.66, .09, BRASS, 12, 7)
        box(r, "podlokietnik", k*.52, y+.78, -.2, .12, .07, .8, WALNUT, .015)
        rod(r, "podpora", (k*.52, y, .14), (k*.52, y+.76, .14), .035, BRASS, 8)
        ball(r, "lwia_lapa", k*.52, y+.83, .2, .07, BRASS, 10, 6)
    rod(r, "papier", (.6, y+1.05, .05), (.6, y+1.05, .2), .08, CREAM, 14)
    beam(r, "wstega", (.68, y+1.05, .125), (.69, y+.45, .125), .02, .12, CREAM, up=(0, 0, 1))
    chunk(r, "wstega", (.85, y+.012, .4), (.13, .01, .7), (0, 35, 0), CREAM)
    # Korona nad spłuczką.
    halo(r, 0, y+1.25, -.42, .14, BRASS, .022, 18)
    for i in range(6):
        a = tau*i/6
        rod(r, "zab", (.14*cos(a), y+1.25, -.42+.14*sin(a)), (.16*cos(a), y+1.4, -.42+.16*sin(a)), .014, BRASS, 5)
        ball(r, "perla", .16*cos(a), y+1.41, -.42+.16*sin(a), .022, AMBER, 7, 4)


@model(5200, (.6, .25, 1))
def run33_cart(r):
    # Rydwan kupiecki: wózek sklepowy na postumencie, laur i jedno koło skręcone w lewo.
    plinth(r, 1.0, .5, 1.7)
    y = .5
    for z, x in ((-.42, .2), (.5, .24)):
        for k in SIDES:
            rod(r, "goleń", (k*x, y+.12, z), (k*x, y+.3, z), .014, STEEL, 6)
            rod(r, "kolo", (k*x-.02, y+.07, z), (k*x+.02, y+.07, z), .07, INK, 12)
    for k in SIDES:
        rod(r, "rama", (k*.22, y+.28, -.46), (k*.25, y+.3, .54), .014, STEEL, 6)
        rod(r, "rama", (k*.25, y+.3, .5), (k*.27, y+1.02, .56), .014, STEEL, 6)
    lo = [(-.2, y+.52, -.42), (.2, y+.52, -.42), (.24, y+.5, .42), (-.24, y+.5, .42)]
    hi = [(-.27, y+.95, -.5), (.27, y+.95, -.5), (.31, y+1.0, .52), (-.31, y+1.0, .52)]
    mix = lambda a, b, t: tuple(a[m]+(b[m]-a[m])*t for m in range(3))  # noqa: E731
    for i in range(4):
        j = (i+1) % 4
        for t in (0, .33, .66, 1):
            rod(r, "drut", mix(lo[i], hi[i], t), mix(lo[j], hi[j], t), .009 if t < 1 else .014, STEEL, 4)
        n = 6 if i % 2 == 0 else 12
        for q in range(n+1):
            rod(r, "drut", mix(lo[i], lo[j], q/n), mix(hi[i], hi[j], q/n), .005, STEEL, 3)
    for q in range(1, 9):
        rod(r, "dno", mix(lo[0], lo[3], q/9), mix(lo[1], lo[2], q/9), .005, STEEL, 3)
    rod(r, "raczka", (-.29, y+1.05, .6), (.29, y+1.05, .6), .024, PLUM, 8)
    box(r, "moneta", 0, y+1.06, .6, .08, .06, .06, BRASS)
    for k in SIDES:
        pts = ringpts(0, y+.72, -.56, .3, "z", 12, -pi/2+.25*k, -pi/2+k*2.75)
        wire(r, pts, .012, MOSS, 5)
        for i in range(2, 12):
            x, yy, z = pts[i]
            chunk(r, "lisc", (x*1.1, yy, z-.01), (.06, .12, .015), (0, 0, degrees_of(x, yy-y-.72)), MOSS)


def degrees_of(x, y):
    from math import degrees
    return degrees(atan2(y, x))


@model(9000, (.3, .12, 1))
def run33_altar(r):
    # Ołtarz skarpet: pralka pod łukiem, świece, girlandy skarpet nie do pary. Tył z = 0.
    rng = random.Random(12)
    box(r, "podest", 0, .1, .75, 3.0, .2, 1.5, PORC, .02)
    box(r, "podest_listwa", 0, .19, .75, 3.02, .025, 1.52, BRASS)
    arc(r, "luk", "z", .2, .3, 1.4, 1.4, 1.8, 0, 180, .22, WALNUT, 16)
    for k in SIDES:
        box(r, "slup", k*1.29, 1.0, .2, .22, 1.6, .3, WALNUT, .02)
        box(r, "baza", k*1.29, .3, .22, .32, .2, .38, BRASS, .02)
    box(r, "tlo", 0, 1.3, .08, 2.4, 2.2, .06, PLUM)
    # Pralka.
    y = .2
    box(r, "pralka", 0, y+.62, .62, .95, 1.1, .8, CREAM, .04)
    box(r, "cokol", 0, y+.04, .62, .9, .08, .76, INK)
    box(r, "panel", 0, y+1.06, 1.03, .9, .16, .02, PORC, .005)
    rod(r, "pokretlo", (.28, y+1.06, 1.03), (.28, y+1.06, 1.08), .05, BRASS, 14)
    for i in range(4):
        box(r, "dioda", -.3+i*.09, y+1.06, 1.045, .04, .03, .01, GREEN if i < 3 else AMBER)
    rod(r, "ramka", (0, y+.55, 1.0), (0, y+.55, 1.07), .34, STEEL, 28)
    rod(r, "szklo", (0, y+.55, 1.07), (0, y+.55, 1.085), .27, INK, 28)
    for i in range(5):
        a = tau*i/5
        chunk(r, "wir", (.13*cos(a), y+.55+.13*sin(a), 1.09), (.16, .06, .01), (0, 0, 57.3*a+70), (ROYAL, OCHRE, PLUM, SAGE, CREAM)[i])

    def sock(x, yy, z, mat):
        before = set(r.children)
        prism(r, "skarpeta", [(-.045, 0), (.045, 0), (.05, -.18), (.15, -.24), (.15, -.31), (-.02, -.31), (-.055, -.22)], "z", -.02, .02, mat)
        box(r, "sciagacz", 0, -.02, 0, .1, .045, .05, CREAM)
        pose(r, before, (0, 0, rng.uniform(-6, 6)), (x, yy, z))
    mats = (ROYAL, OCHRE, PLUM, SAGE, COPPER, NIGHT, MOSS, GRAPH)
    for row, (y0, sag, z, n) in enumerate(((2.75, .35, .42, 12), (2.2, .45, .5, 13))):
        pts = [(-1.2+2.4*t/20, y0-sag*sin(pi*t/20), z) for t in range(21)]
        wire(r, pts, .008, CREAM, 4)
        for i in range(n):
            t = (i+.5)/n
            sock(-1.2+2.4*t, y0-sag*sin(pi*t), z, mats[(i*5+row*3) % 8])
    for i in range(9):
        x = -.4+(i % 5)*.2
        z = .45+(i//5)*.25
        h = .1+rng.random()*.22
        drum(r, "swieca", x, z, y+1.17, y+1.17+h, .03, CREAM, 8)
        form(r, "plomien", x, z, [(y+1.18+h, .004, .004, 0), (y+1.215+h, .016, .016, 0), (y+1.27+h, .002, .002, 0)], AMBER, 6)
    for i in range(6):
        k = SIDES[i % 2]
        x = k*(.8+.2*(i % 3))
        drum(r, "swieca", x, 1.1+.1*(i % 3), y, y+.2+.12*(i % 3), .045, CREAM, 8)
        form(r, "plomien", x, 1.1+.1*(i % 3), [(y+.21+.12*(i % 3), .004, .004, 0), (y+.25+.12*(i % 3), .018, .018, 0), (y+.31+.12*(i % 3), .002, .002, 0)], AMBER, 6)
    for i in range(14):
        chunk(r, "stos", (rng.uniform(-1.1, -.55), y+.04+.03*(i % 4), .5+rng.random()*.6), (.26, .05, .1), (0, rng.uniform(0, 180), rng.uniform(-10, 10)), mats[i % 8])


def figure(r, x, z, yaw, mat=MARBLE, arm=0, s=1.0, sit=True):
    """Gipsowy manekin bez twarzy; siedzi na wysokości 0,45 m."""
    before = set(r.children)
    y = .5
    form(r, "tulow", 0, -.05, [(y-.05, .16, .13, 0), (y+.08, .17, .13, 0), (y+.32, .15, .11, 0), (y+.52, .19, .11, 0), (y+.6, .08, .07, 0), (y+.68, .05, .05, 0)], mat, 12)
    form(r, "glowa", 0, -.03, [(y+.66, .05, .05, 0), (y+.72, .09, .1, 0), (y+.84, .105, .115, 0), (y+.94, .07, .08, 0), (y+.965, .01, .01, 0)], mat, 12)
    for k in SIDES:
        rod(r, "udo", (k*.1, y+.02, 0), (k*.12, y+.02, .42), .075, mat, 8)
        ball(r, "kolano", k*.12, y+.02, .42, .078, mat, 8, 5)
        rod(r, "lydka", (k*.12, y+.02, .42), (k*.12, .06, .46), .058, mat, 8)
        box(r, "stopa", k*.12, .045, .52, .09, .08, .24, mat, .02)
        up = arm and k > 0
        el = (k*.27, y+.26 if not up else y+.42, .1 if not up else .16)
        hand = (k*.2, y+.1, .3) if not up else (k*.24, y+.66, .42)
        rod(r, "ramie", (k*.19, y+.5, -.05), el, .045, mat, 7)
        rod(r, "przedramie", el, hand, .038, mat, 7)
        ball(r, "dlon", *hand, .05, mat, 8, 5)
        if up:
            chunk(r, "pilot", (hand[0], hand[1]+.06, hand[2]+.05), (.05, .17, .025), (50, 0, 0), INK)
    pose(r, before, (0, yaw, 0), (x, 0, z))


@model(9000, (.7, .35, 1))
def run33_ritual(r):
    # Rytuał wieczorny: trzy manekiny na kanapie wpatrzone w telewizor z ogniem. Podest 4,4 × 3,4 m, przód +Z.
    box(r, "podest", 0, .06, 0, 3.4, .12, 4.4, NIGHT, .02)
    box(r, "listwa", 0, .125, 0, 3.42, .02, 4.42, BRASS)
    before = set(r.children)
    slab(r, "dywan", 0, 0, .3, 2.7, .02, 2.8, .2, OCHRE)
    slab(r, "dywan2", 0, .018, .3, 2.3, .01, 2.4, .2, ROYAL)
    # Kanapa.
    box(r, "siedzisko", 0, .25, -1.35, 2.5, .34, .85, PLUM, .06)
    box(r, "oparcie", 0, .68, -1.72, 2.5, .7, .24, PLUM, .08)
    for k in SIDES:
        box(r, "bok", k*1.26, .42, -1.35, .24, .62, .92, PLUM, .07)
        for z in (-1.7, -1.0):
            rod(r, "nozka", (k*1.1, 0, z), (k*1.1, .1, z), .03, WALNUT, 6)
    for x in (-.62, .0, .62):
        figure(r, x, -1.25, 0 if x else 3, arm=x > 0)
    slab(r, "lawa", 0, .34, -.1, 1.2, .05, .5, .05, WALNUT)
    for k in SIDES:
        box(r, "noga", k*.5, .18, -.1, .06, .34, .4, WALNUT)
    form(r, "miska", .2, -.1, [(.39, .07, .07, 0), (.44, .14, .14, 0), (.5, .17, .17, 0)], CREAM, 14)
    for i in range(12):
        ball(r, "popcorn", .2+.1*cos(i*2.1)*(i/12), .51+.015*(i % 3), -.1+.1*sin(i*2.1)*(i/12), .03, SAND, 6, 4)
    # Telewizor: skrzynka z ogniem.
    box(r, "szafka", 0, .24, 1.75, 1.5, .46, .5, WALNUT, .02)
    box(r, "telewizor", 0, .98, 1.8, 1.25, .94, .5, INK, .06)
    box(r, "ekran", 0, 1.0, 1.545, 1.0, .7, .02, NIGHT)
    for i in range(7):
        x = -.36+i*.12
        h = .2+.26*sin(pi*(i+.5)/7)+(.07 if i % 2 else 0)
        flatshape(r, "ogien", [(x-.075, .7), (x+.075, .7), (x+.03, .7+h*.6), (x-.01+.03*(i % 2), .7+h), (x-.05, .7+h*.5)], 1.515, 1.535, (AMBER, WHITE)[i in (2, 4)])
    for k in SIDES:
        rod(r, "antena", (0, 1.45, 1.8), (k*.35, 2.0, 1.85), .01, STEEL, 5)
    pose(r, before, (0, 0, 0), (0, .13, 0))


# ───────────── roboty ─────────────

@model(12000, (.25, .1, 1))
def run33_basia(r):
    # BASIA-1: robot kuchenny 5,6 m na cokole; przód +Z. Prawa ręka z chochlą to osobny model.
    y = dais(r, 2.1, 2, PORC, .2)
    drum(r, "tarcza", 0, 0, y, y+.03, 1.5, NIGHT, 36)
    B = CREAM
    form(r, "spodnica", 0, 0, [(y+.12, 1.3, 1.2, 0), (y+.2, 1.38, 1.28, 0), (y+.6, 1.3, 1.2, 0), (y+1.4, 1.08, 1.0, 0), (y+2.0, .86, .78, 0), (y+2.12, .78, .7, 0)], SAGE, 28)
    for i in range(5):
        rod(r, "kolo", (-.9+i*.45-.09, y+.13, .5*(i % 2)-.2), (-.9+i*.45+.09, y+.13, .5*(i % 2)-.2), .14, INK, 12)
    halo(r, 0, y+.62, 0, 1.3, BRASS, .035, 32)
    halo(r, 0, y+2.1, 0, .82, BRASS, .06, 32)
    form(r, "tors", 0, 0, [(y+2.14, .74, .66, 0), (y+2.4, .95, .8, 0), (y+3.0, 1.05, .85, 0), (y+3.5, .92, .74, 0), (y+3.72, .5, .45, 0), (y+3.8, .3, .3, 0)], B, 26)
    # Drzwiczki piekarnika na brzuchu i fartuch.
    box(r, "piekarnik", 0, y+2.85, .84, .9, .66, .12, GRAPH, .04)
    box(r, "szyba", 0, y+2.83, .905, .68, .4, .02, INK)
    box(r, "zar", 0, y+2.72, .918, .6, .05, .01, AMBER)
    rod(r, "uchwyt", (-.34, y+3.1, .96), (.34, y+3.1, .96), .025, BRASS, 8)
    for i in range(4):
        rod(r, "kurek", (-.33+i*.22, y+3.3, .8), (-.33+i*.22, y+3.3, .88), .05, BRASS, 12)
    prism(r, "fartuch", [(-.62, y+2.1), (.62, y+2.1), (.78, y+1.0), (.6, y+.75), (-.6, y+.75), (-.78, y+1.0)], "z", 1.08, 1.12, PORC)
    prism(r, "kieszen", [(-.3, y+1.75), (.3, y+1.75), (.27, y+1.3), (-.27, y+1.3)], "z", 1.12, 1.16, OCHRE)
    rod(r, "lyzka", (.12, y+1.4, 1.14), (.2, y+2.0, 1.15), .025, WALNUT, 6)
    ball(r, "lyzka", .21, y+2.05, 1.15, .07, WALNUT, 8, 5)
    # Szyja, głowa jak garnek z pokrywką, ekran twarzy.
    for i in range(4):
        halo(r, 0, y+3.82+i*.07, 0, .24, STEEL, .04, 18)
    form(r, "glowa", 0, 0, [(y+4.08, .5, .48, 0), (y+4.16, .66, .6, 0), (y+4.7, .7, .64, 0), (y+4.86, .62, .56, 0)], B, 26)
    box(r, "twarz", 0, y+4.46, .58, 1.0, .52, .12, INK, .05)
    screen(r, "basia", 0, y+4.46, .645, .92, .46)
    halo(r, 0, y+4.86, 0, .64, BRASS, .035, 26)
    form(r, "pokrywka", 0, 0, [(y+4.88, .64, .58, 0), (y+4.98, .56, .5, 0), (y+5.08, .3, .28, 0), (y+5.12, .08, .08, 0)], COPPER, 24)
    ball(r, "galka", 0, y+5.2, 0, .09, BRASS, 12, 7)
    for k in SIDES:
        rod(r, "ucho", (k*.66, y+4.5, 0), (k*.82, y+4.5, 0), .16, BRASS, 14)
        rod(r, "antena", (k*.8, y+4.6, 0), (k*.98, y+5.1, 0), .018, STEEL, 5)
        ball(r, "dioda", k*.98, y+5.13, 0, .045, GREEN, 8, 5)
    # Lewa ręka: pokrywka jak tarcza.
    rod(r, "bark", (-.86, y+3.3, 0), (-1.2, y+3.3, 0), .24, BRASS, 16)
    hose = smooth([(-1.15, y+3.3, 0), (-1.7, y+2.9, .1), (-1.85, y+2.2, .4), (-1.55, y+1.95, .95)], 5)
    wire(r, hose, .14, STEEL, 10)
    for i in range(2, len(hose)-1, 2):
        ball(r, "segment", *hose[i], .165, GRAPH, 10, 6)
    before = set(r.children)
    form(r, "tarcza", 0, 0, [(0, .74, .74, 0), (.05, .74, .74, 0), (.14, .5, .5, 0), (.2, .12, .12, 0)], COPPER, 28)
    halo(r, 0, .02, 0, .74, BRASS, .04, 28)
    ball(r, "uchwyt", 0, .27, 0, .09, INK, 10, 6)
    pose(r, before, (80, -14, 0), (-1.5, y+2.0, 1.05))
    rod(r, "bark", (.86, y+3.3, 0), (1.2, y+3.3, 0), .24, BRASS, 16)


@model(2600, (.6, .1, 1))
def run33_ladle(r):
    # Prawa ręka BASI-1 z chochlą; oś barku w (0,0,0), ręka opada i wysuwa się ku +Z.
    ball(r, "bark", .06, 0, 0, .23, GRAPH, 14, 8)
    hose = smooth([(.1, 0, 0), (.5, -.35, .2), (.65, -.85, .7), (.5, -.75, 1.35)], 5)
    wire(r, hose, .14, STEEL, 10)
    for i in range(2, len(hose)-1, 2):
        ball(r, "segment", *hose[i], .165, GRAPH, 10, 6)
    ball(r, "dlon", .5, -.75, 1.4, .2, BRASS, 12, 7)
    rod(r, "trzonek", (.5, -.15, 1.35), (.5, -1.75, 1.62), .045, STEEL, 8)
    form(r, "chochla", .5, 1.86, [(-1.98, .06, .06, 0), (-1.94, .2, .2, 0), (-1.8, .29, .29, 0), (-1.68, .31, .31, 0), (-1.7, .27, .27, 0), (-1.82, .2, .2, 0)], STEEL, 18)
    form(r, "zupa", .5, 1.86, [(-1.75, .285, .285, 0), (-1.735, .28, .28, 0)], OCHRE, 18)


def vacuum(alpha):
    def build(r):
        s = 1.35 if alpha else 1
        form(r, "korpus", 0, 0, [(.02, .3*s, .3*s, 0), (.05, .36*s, .36*s, 0), (.15*s, .36*s, .36*s, 0), (.18*s, .3*s, .3*s, 0)], PLUM if alpha else GRAPH, 20)
        halo(r, 0, .13*s, 0, .362*s, BRASS if alpha else STEEL, .012, 20)
        drum(r, "wiezyczka", 0, -.06*s, .18*s, .23*s, .1*s, INK, 14)
        for k in SIDES:
            box(r, "oko", k*.09*s, .115*s, .352*s, .05*s, .035*s, .02, AMBER if alpha else GREEN)
            wire(r, [(k*.24*s, .05, .26*s), (k*.34*s, .03, .34*s), (k*.42*s, .02, .36*s)], .008, INK, 4)
        if alpha:
            halo(r, 0, .3, -.08, .1, BRASS, .016, 14)
            for i in range(5):
                a = tau*i/5
                rod(r, "zab", (.1*cos(a), .3, -.08+.1*sin(a)), (.12*cos(a), .4, -.08+.12*sin(a)), .011, BRASS, 5)
    return build


named("run33_vacuum", 900, (.4, .5, 1), vacuum(False))
named("run33_vacuum_alpha", 1100, (.4, .5, 1), vacuum(True))


@model(4200, (.4, .15, 1))
def run33_ticketbot(r):
    # Kontroler biletów: kasownik zamiast torsu, czapka z daszkiem, latarka i szczypce. 2 m, przód +Z.
    for k in SIDES:
        box(r, "stopa", k*.17, .05, .05, .2, .1, .36, INK, .02)
        rod(r, "noga", (k*.16, .1, 0), (k*.14, .75, 0), .055, STEEL, 8)
        ball(r, "kolano", k*.15, .42, 0, .075, GRAPH, 9, 5)
    box(r, "tors", 0, 1.08, 0, .56, .72, .36, OCHRE, .05)
    box(r, "kasownik", 0, 1.16, .2, .36, .34, .08, GRAPH, .02)
    box(r, "szczelina", 0, 1.1, .245, .24, .02, .01, INK)
    box(r, "bilet", 0, 1.04, .26, .13, .16, .004, CREAM)
    box(r, "lampka", 0, 1.26, .245, .16, .03, .01, GREEN)
    beam(r, "pasek", (-.27, 1.42, .19), (.25, .78, .2), .06, .012, WALNUT)
    box(r, "torba", .3, .72, .1, .12, .26, .3, WALNUT, .03)
    rod(r, "szyja", (0, 1.44, 0), (0, 1.54, 0), .06, STEEL, 8)
    form(r, "glowa", 0, 0, [(1.52, .15, .15, 0), (1.58, .19, .18, 0), (1.78, .19, .18, 0), (1.82, .17, .16, 0)], CREAM, 16)
    for k in SIDES:
        rod(r, "oko", (k*.075, 1.68, .165), (k*.075, 1.68, .195), .045, AMBER, 12)
        box(r, "brew", k*.08, 1.745, .19, .09, .014, .02, INK)
    box(r, "usta", 0, 1.595, .175, .13, .014, .02, INK)
    drum(r, "czapka", 0, 0, 1.8, 1.92, .215, NIGHT, 18)
    drum(r, "czapka_gora", 0, -.01, 1.92, 1.97, .25, NIGHT, 18)
    halo(r, 0, 1.83, 0, .218, BRASS, .014, 18)
    slab(r, "daszek", 0, 1.79, .22, .3, .02, .16, .05, INK)
    # Ręce: szczypce i wyciągnięta dłoń po bilet.
    rod(r, "ramie", (.3, 1.36, 0), (.46, 1.08, .1), .045, STEEL, 7)
    rod(r, "przedramie", (.46, 1.08, .1), (.4, 1.12, .48), .04, STEEL, 7)
    slab(r, "dlon", .4, 1.11, .58, .14, .03, .18, .03, GRAPH)
    rod(r, "ramie", (-.3, 1.36, 0), (-.46, 1.02, .02), .045, STEEL, 7)
    rod(r, "przedramie", (-.46, 1.02, .02), (-.42, 1.2, .34), .04, STEEL, 7)
    for s in SIDES:
        beam(r, "szczypce", (-.42, 1.2, .34), (-.42+s*.05, 1.32, .5), .025, .05, BRASS)
    for i in range(3):
        box(r, "guzik", 0, .85+i*.07, .184, .03, .03, .01, BRASS)


def number_plinth(r, w=1.0):
    plinth(r, w, .32, w)
    goods(r, "keep", 0, .135, w/2+.004, w*.48, w*.16)


@model(3600, (.45, .2, 1))
def run33_ironer(r):
    # Robot do prasowania: deska jako tułów, żelazko w dłoni.
    number_plinth(r)
    y = .32
    for k in SIDES:
        rod(r, "krzyzak", (k*.3, y, .2), (-k*.24, y+.85, -.05), .025, STEEL, 7)
    prism(r, "deska", [(-.2, y+.8), (.2, y+.8), (.22, y+1.55), (.12, y+1.95), (0, y+2.05), (-.12, y+1.95), (-.22, y+1.55)], "z", -.06, .06, ROYAL)
    prism(r, "pokrowiec", [(-.17, y+.84), (.17, y+.84), (.19, y+1.54), (.1, y+1.9), (0, y+1.99), (-.1, y+1.9), (-.19, y+1.54)], "z", .06, .075, CREAM)
    for k in SIDES:
        rod(r, "oko", (k*.075, y+1.7, .07), (k*.075, y+1.7, .1), .04, AMBER, 10)
        rod(r, "ramie", (k*.2, y+1.4, 0), (k*.42, y+1.15, .15), .035, STEEL, 7)
    wire(r, ringpts(0, y+1.56, .085, .06, "z", 8, pi, 2*pi), .009, INK, 4)
    rod(r, "przedramie", (.42, y+1.15, .15), (.4, y+1.05, .42), .03, STEEL, 7)
    prism(r, "zelazko", [(.28, y+.86), (.52, y+.86), (.48, y+1.0), (.32, y+1.0)], "z", .3, .62, OCHRE)
    box(r, "stopa", .4, y+.85, .46, .25, .025, .36, STEEL, .01)
    wire(r, smooth([(-.42, y+1.15, .15), (-.5, y+.8, .2), (-.3, y+.4, .4), (0, y+.05, .38)], 4), .015, INK, 5)
    box(r, "wtyczka", .02, y+.03, .38, .07, .05, .05, INK)


@model(3600, (.45, .2, 1))
def run33_doorman(r):
    # Robot odźwierny: szafa na wizytówki, cylinder i parasol.
    number_plinth(r)
    y = .32
    drum(r, "podstawa", 0, 0, y, y+.12, .3, INK, 18)
    form(r, "plaszcz", 0, 0, [(y+.12, .3, .26, 0), (y+.7, .24, .2, 0), (y+1.15, .3, .22, 0), (y+1.35, .2, .16, 0), (y+1.4, .08, .08, 0)], PLUM, 18)
    for i in range(4):
        for k in SIDES:
            ball(r, "guzik", k*.08, y+.55+i*.2, .215, .02, BRASS, 7, 4)
    box(r, "kolnierz", 0, y+1.33, .12, .3, .06, .12, BRASS, .02)
    form(r, "glowa", 0, 0, [(y+1.4, .12, .12, 0), (y+1.46, .17, .17, 0), (y+1.64, .16, .16, 0), (y+1.7, .1, .1, 0)], PORC, 16)
    rod(r, "monokl", (.06, y+1.58, .15), (.06, y+1.58, .18), .055, BRASS, 14)
    rod(r, "oko", (.06, y+1.58, .18), (.06, y+1.58, .186), .035, AMBER, 12)
    box(r, "wasy", 0, y+1.49, .165, .2, .03, .03, INK, .01)
    drum(r, "rondo", 0, 0, y+1.68, y+1.7, .26, INK, 20)
    drum(r, "cylinder", 0, 0, y+1.7, y+2.02, .16, INK, 20)
    halo(r, 0, y+1.74, 0, .163, BRASS, .014, 18)
    rod(r, "ramie", (.27, y+1.2, 0), (.42, y+.95, .16), .04, PLUM, 8)
    ball(r, "dlon", .42, y+.93, .18, .05, CREAM, 9, 5)
    rod(r, "parasol", (.42, y, .2), (.42, y+1.0, .2), .016, WALNUT, 6)
    form(r, "poszycie", .42, .2, [(y+.1, .02, .02, 0), (y+.55, .06, .06, 0), (y+.75, .03, .03, 0)], NIGHT, 8)
    rod(r, "ramie", (-.27, y+1.2, 0), (-.45, y+1.05, .22), .04, PLUM, 8)
    slab(r, "taca", -.46, y+1.06, .3, .3, .02, .22, .03, STEEL)
    box(r, "wizytowka", -.46, y+1.085, .3, .12, .005, .08, CREAM)


@model(3600, (.45, .2, 1))
def run33_nanny(r):
    # Robot niania: kołyska w tułowiu, grzechotka, uśmiech z miarki.
    number_plinth(r)
    y = .32
    for k in SIDES:
        rod(r, "kolo", (k*.28-.03, y+.16, 0), (k*.28+.03, y+.16, 0), .16, INK, 16)
        rod(r, "piasta", (k*.31, y+.16, 0), (k*.33, y+.16, 0), .05, BRASS, 10)
    form(r, "tulow", 0, 0, [(y+.12, .16, .2, 0), (y+.3, .27, .28, 0), (y+.75, .3, .3, 0), (y+.95, .3, .28, 0)], CREAM, 18)
    form(r, "kolyska", 0, .08, [(y+.8, .2, .2, 0), (y+.96, .34, .3, 0), (y+1.06, .37, .33, 0), (y+1.02, .31, .27, 0), (y+.92, .22, .2, 0)], SAGE, 18)
    pillow(r, 0, y+.95, .08, .4, .3, CREAM)
    rod(r, "szyja", (0, y+.9, -.18), (0, y+1.45, -.2), .05, STEEL, 8)
    form(r, "glowa", 0, -.18, [(y+1.42, .14, .13, 0), (y+1.5, .22, .19, 0), (y+1.68, .22, .19, 0), (y+1.77, .12, .11, 0)], CREAM, 18)
    for k in SIDES:
        rod(r, "oko", (k*.085, y+1.63, 0), (k*.085, y+1.63, .02), .045, AMBER, 12)
        rod(r, "ramie", (k*.28, y+.85, -.05), (k*.5, y+1.1, .1), .032, STEEL, 7)
    wire(r, ringpts(0, y+1.56, .015, .08, "z", 10, pi+.3, 2*pi-.3), .01, INK, 4)
    form(r, "kokarda", 0, -.18, [(y+1.77, .03, .03, 0), (y+1.82, .16, .05, 0), (y+1.88, .03, .03, 0)], PLUM, 8)
    rod(r, "grzechotka", (.5, y+1.1, .1), (.55, y+1.4, .14), .014, WALNUT, 6)
    ball(r, "grzechotka", .56, y+1.46, .15, .075, OCHRE, 12, 7)
    rod(r, "butelka", (-.5, y+1.1, .1), (-.5, y+1.3, .12), .045, CREAM, 10)
    rod(r, "smoczek", (-.5, y+1.3, .12), (-.5, y+1.36, .125), .02, OCHRE, 8)


# ───────────── niebo ─────────────

@model(9000, (.3, -.5, 1))
def run33_skydome(r):
    # Wnętrze kopuły planetarium: płyta 13 × 13 m, promień 6, wysokość 3,9; gwiazdy i gwiazdozbiory codzienne.
    rng = random.Random(60)
    half, R0, n = 6.5, 6.0, 48

    def edge(i):
        a = tau*i/n
        k = half/max(abs(sin(a)), abs(cos(a)))
        return (k*sin(a), k*cos(a)), (R0*sin(a), R0*cos(a))
    for i in range(n):
        (p, q), (u, v) = edge(i), edge(i+1)
        loft(r, "pacha", [[(x, y, z) for x, z in (p, u, v, q)] for y in (0, .3)], NIGHT)
    ring = lambda rad, y, m=48: [(rad*sin(tau*i/m), y, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731

    def at(a, e, d=.03):  # azymut, wysokość kątowa → punkt na wewnętrznej powłoce
        return ((R0-d)*cos(e)*sin(a), .3+(3.6-d)*sin(e), (R0-d)*cos(e)*cos(a))
    funnel(r, "niebo", [ring(R0*cos(radians(10*j)), .3+3.6*sin(radians(10*j))) for j in range(9)]+[ring(.02, 3.9)], NIGHT)
    halo(r, 0, .02, 0, R0, BRASS, .045, 48)
    halo(r, 0, .32, 0, R0-.12, VIOLET, .03, 48)
    for _ in range(230):
        a, e = rng.random()*tau, radians(8+75*rng.random())
        s = rng.choice((.018, .018, .026, .04))
        p = at(a, e, .05)
        chunk(r, "gwiazda", p, (s*2, s*2, s*2), (45, 0, 45), (WHITE, WHITE, AMBER, BLUE)[rng.randrange(4)])
    shapes = {  # czajnik, skarpeta, tramwaj, wózek
        .5: ([(-.3, .1), (-.25, .4), (.2, .4), (.28, .1), (-.3, .1)], [(.25, .3), (.45, .42)], [(-.1, .4), (-.02, .52), (.08, .4)]),
        2.1: ([(-.15, .6), (.1, .6), (.1, .28), (.4, .12), (.32, 0), (-.05, .02), (-.15, .25), (-.15, .6)],),
        3.7: ([(-.5, .1), (-.5, .4), (.45, .4), (.52, .1), (-.5, .1)], [(-.2, .4), (0, .56), (.1, .4)], [(-.2, .1), (-.2, .4)], [(.15, .1), (.15, .4)]),
        5.3: ([(-.5, .45), (-.35, .45), (-.2, .1), (.3, .1), (.4, .38), (-.3, .38)], [(-.15, .0), (-.1, -.05)], [(.2, 0), (.25, -.05)]),
    }
    for a0, lines in shapes.items():
        for line in lines:
            pts = [at(a0+u*1.05, radians(22)+v*1.0, .06) for u, v in line]
            for p, q in zip(pts, pts[1:]):
                rod(r, "linia", p, q, .009, BLUE, 4)
            for p in pts:
                chunk(r, "gwiazda", p, (.11, .11, .11), (45, 0, 45), AMBER)


@model(3000, (.4, .2, 1))
def run33_sun(r):
    # Słońce na pręcie; y = 0 w środku kuli, pręt do y = 3,4.
    ball(r, "slonce", 0, 0, 0, .62, AMBER, 24, 14)
    halo(r, 0, 0, 0, .8, BRASS, .035, 30)
    wire(r, ringpts(0, 0, 0, .8, "z", 30), .03, BRASS, 6)
    for i in range(12):
        a = tau*i/12
        rod(r, "promien", (.84*cos(a), 0, .84*sin(a)), ((1.02 if i % 2 else 1.14)*cos(a), 0, (1.02 if i % 2 else 1.14)*sin(a)), .022, BRASS, 6)
    rod(r, "pret", (0, .6, 0), (0, 3.4, 0), .05, BRASS, 10)
    drum(r, "przekladnia", 0, 0, 1.0, 1.7, .16, INK, 16)
    for i in range(4):
        halo(r, 0, 1.08+i*.18, 0, .19, BRASS, .035, 20)


def planet(arm, rad, y, mat, extra):
    def build(r):
        # Ramię z planetą; obrót wokół osi Y przechodzącej przez (0, *, 0).
        rod(r, "ramie", (.15, y, 0), (arm, y, 0), .028, BRASS, 8)
        rod(r, "przeciwwaga", (-.15, y, 0), (-.8, y, 0), .028, BRASS, 8)
        ball(r, "ciezarek", -.85, y, 0, .11, BRASS, 12, 7)
        rod(r, "zwis", (arm, y, 0), (arm, 0, 0), .014, BRASS, 6)
        if extra == "lost":
            wire(r, ringpts(arm, -.08, 0, .09, "z", 10, -pi*.8, pi*.5), .014, STEEL, 5)
            box(r, "kartka", arm, -.42, 0, .5, .36, .015, CREAM)
            goods(r, "stamp", arm, -.42, .01, .48, .34)
            goods(r, "stamp", arm, -.42, -.01, .48, .34, pi)
            return
        ball(r, "planeta", arm, 0, 0, rad, mat, 20, 12)
        if extra == "ring":
            halo(r, arm, 0, 0, rad*1.55, SAND, .05, 30)
            halo(r, arm, 0, 0, rad*1.85, CREAM, .035, 30)
        elif extra == "bands":
            for k, m in ((-.35, SAND), (.1, COPPER), (.45, SAND)):
                q = sqrt(1-k*k)
                halo(r, arm, k*rad, 0, rad*q+.004, m, .035, 24)
        elif extra == "moon":
            rod(r, "drut", (arm, 0, 0), (arm+rad*1.9, .12, 0), .01, STEEL, 5)
            ball(r, "ksiezyc", arm+rad*1.9, .12, 0, rad*.3, CREAM, 12, 7)
            for a in range(5):
                ball(r, "lad", arm+rad*.93*cos(a*1.3), rad*.3*sin(a*2), rad*.93*sin(a*1.3), rad*.32, MOSS, 9, 5)
    return build


for _n, _a in (("a", (1.65, .17, 1.08, COPPER, "")), ("b", (2.5, .26, 1.26, ROYAL, "moon")), ("c", (3.5, .5, 1.44, OCHRE, "bands")), ("d", (4.6, .36, 1.62, PLUM, "ring")), ("e", (5.35, .1, 1.7, CREAM, "lost"))):
    named("run33_planet_"+_n, 2600, (.3, .4, 1), planet(*_a))


@model(4200, (.4, .25, 1))
def run33_projector(r):
    # Projektor gwiazd: dwie kule z soczewkami na widelcu, 1,9 m; cokół promienia 0,85 m.
    drum(r, "cokol", 0, 0, 0, .1, .82, INK, 28)
    drum(r, "cokol", 0, 0, .1, .5, .78, NIGHT, 28)
    halo(r, 0, .5, 0, .78, BRASS, .03, 28)
    screen(r, "planet", 0, .3, .79, .5, .25)
    for k in SIDES:
        beam(r, "widelec", (k*.62, .48, 0), (k*.62, 1.4, 0), .1, .2, GRAPH)
        rod(r, "os", (k*.68, 1.35, 0), (k*.3, 1.35, 0), .06, BRASS, 10)
    before = set(r.children)
    rod(r, "tuleja", (0, -.42, 0), (0, .42, 0), .2, GRAPH, 16)
    for i in range(3):
        halo(r, 0, -.2+i*.2, 0, .21, BRASS, .025, 18)
    for k in SIDES:
        ball(r, "kula", 0, k*.62, 0, .36, INK, 22, 13)
        for i in range(26):
            a, e = i*2.4, -1.3+2.6*((i*7) % 26)/26
            p = (cos(e)*cos(a), sin(e), cos(e)*sin(a))
            c = (p[0]*.35, k*.62+p[1]*.35, p[2]*.35)
            d = (p[0]*.385, k*.62+p[1]*.385, p[2]*.385)
            rod(r, "soczewka", c, d, .036, WHITE if i % 3 else VIOLET, 8)
    pose(r, before, (32, 0, 0), (0, 1.35, 0))


@model(3200, (.5, .3, 1))
def run33_seats(r):
    # Dwa rozkładane fotele planetarium, przód +Z, oparcia odchylone.
    for x in (-.42, .42):
        box(r, "noga", x, .12, -.05, .1, .24, .5, INK)
        chunk(r, "siedzisko", (x, .36, .05), (.62, .16, .66), (-12, 0, 0), PLUM)
        chunk(r, "oparcie", (x, .68, -.5), (.6, .16, .86), (48, 0, 0), PLUM)
        chunk(r, "zaglowek", (x, .99, -.78), (.42, .14, .2), (48, 0, 0), NIGHT)
        for i in range(3):
            chunk(r, "szew", (x, .6+.13*i+.06, -.38-.125*i+.06), (.54, .012, .02), (48, 0, 0), INK)
    for x in (-.84, 0, .84):
        box(r, "podlokietnik", x, .56, -.1, .1, .06, .62, WALNUT, .015)
        box(r, "bok", x, .32, -.1, .05, .44, .5, NIGHT, .01)


# ───────────── ogród ─────────────

@model(7500, (.4, .25, 1))
def run33_dandelion(r):
    # Ostatni mlecz: pagórek pod szklanym kloszem, cztery kamery. Podium r = 1,9.
    y = dais(r, 1.9, 2, PORC, .2)
    rng = random.Random(2)
    form(r, "ziemia", 0, 0, [(y, 1.0, 1.0, 0), (y+.12, .92, .92, 0), (y+.3, .5, .5, 0), (y+.36, .1, .1, 0)], WALNUT, 20)
    for i in range(90):
        a, d = rng.random()*tau, sqrt(rng.random())*.92
        h0 = y+.34-.32*d*d
        q = .1+.12*rng.random()
        beam(r, "trawa", (d*cos(a), h0-.03, d*sin(a)), (d*cos(a)+rng.uniform(-.06, .06), h0+q, d*sin(a)+rng.uniform(-.06, .06)), .016, .006, LEAF)
    # Liście rozety, łodyga, dmuchawiec i jeden żółty kwiat.
    for i in range(9):
        a = tau*i/9
        p = [(0, y+.36, 0), (.2*cos(a), y+.46, .2*sin(a)), (.42*cos(a), y+.36, .42*sin(a))]
        for u, v, w in ((p[0], p[1], .09), (p[1], p[2], .07)):
            beam(r, "lisc", u, v, w, .012, LIME)
    wire(r, smooth([(0, y+.36, 0), (.03, y+.75, .02), (-.02, y+1.12, 0)], 4), .018, LIME, 7)
    c = (-.02, y+1.34, 0)
    ball(r, "dno", *c, .045, WALNUT, 10, 6)
    for i in range(70):
        e = 1-2*(i+.5)/70
        a = i*2.39996
        q = sqrt(1-e*e)
        d = (q*cos(a), e, q*sin(a))
        rod(r, "puch", c, tuple(c[m]+d[m]*.24 for m in range(3)), .003, CREAM, 3)
        chunk(r, "parasolik", tuple(c[m]+d[m]*.25 for m in range(3)), (.035, .035, .035), (45, a*57, 45), WHITE if i % 4 == 0 else CREAM)
    wire(r, smooth([(.02, y+.36, .02), (.18, y+.6, .12), (.26, y+.78, .16)], 4), .013, LIME, 6)
    for i in range(14):
        a = tau*i/14
        beam(r, "platek", (.26, y+.79, .16), (.26+.1*cos(a), y+.83, .16+.1*sin(a)), .035, .01, AMBER if i % 2 else OCHRE)
    # Klosz.
    ring = lambda rad, yy, m=32: [(rad*sin(tau*i/m), yy, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731
    funnel(r, "klosz", [ring(1.08, y), ring(1.08, y+1.45)]+[ring(1.08*cos(radians(15*j)), y+1.45+.75*sin(radians(15*j))) for j in range(1, 6)]+[ring(.02, y+2.2)], GLASS)
    halo(r, 0, y+.03, 0, 1.09, BRASS, .045, 32)
    ball(r, "galka", 0, y+2.27, 0, .08, BRASS, 12, 7)
    for i in range(4):
        a = tau*(i+.5)/4
        x, z = 1.62*cos(a), 1.62*sin(a)
        rod(r, "slupek", (x, .2, z), (x, 1.5, z), .022, INK, 7)
        d = (-cos(a)*.16, -.03, -sin(a)*.16)
        beam(r, "kamera", (x-d[0], 1.53-d[1], z-d[2]), (x+d[0], 1.53+d[1], z+d[2]), .1, .1, PORC)
        beam(r, "obiektyw", (x+d[0], 1.53+d[1], z+d[2]), (x+d[0]*1.3, 1.53+d[1]*1.3, z+d[2]*1.3), .07, .07, INK)
        ball(r, "dioda", x, 1.6, z, .018, GREEN, 6, 4)


@model(9800, (.3, -.1, 1))
def run33_puff(r):
    # Lampa-dmuchawiec: promień 1,5 m, świecące końcówki; y = 0 w środku, pręt do y = 2,4.
    ball(r, "rdzen", 0, 0, 0, .2, BRASS, 16, 10)
    n = 112
    for i in range(n):
        e = 1-2*(i+.5)/n
        a = i*2.39996
        q = sqrt(1-e*e)
        ln = 1.42+.06*(i % 3)
        d = (q*cos(a), e, q*sin(a))
        tip = tuple(v*ln for v in d)
        rod(r, "szypulka", tuple(v*.18 for v in d), tip, .006, LIME, 3)
        u = (-sin(a), 0, cos(a))
        w = (d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2], d[0]*u[1]-d[1]*u[0])
        for t in range(3):
            b = tau*t/3+i
            e2 = tuple(tip[m]+(u[m]*cos(b)+w[m]*sin(b))*.13+d[m]*.05 for m in range(3))
            beam(r, "puch", tip, e2, .012, .012, LIME)
        ball(r, "swiatelko", *tip, .022, WHITE, 5, 3)
    rod(r, "pret", (0, .15, 0), (0, 2.4, 0), .025, BRASS, 8)


@model(4200, (.4, .45, 1))
def run33_lawn(r):
    # Trawnik, 1 metr: postument z trawą i stokrotkami, tabliczka NIE DEPTAĆ (nadruk NIE DOTYKAĆ).
    rng = random.Random(5)
    plinth(r, 1.3, .62, 1.3)
    box(r, "ziemia", 0, .64, 0, 1.18, .08, 1.18, WALNUT, .02)
    for i in range(300):
        x, z = rng.uniform(-.55, .55), rng.uniform(-.55, .55)
        h = .08+.09*rng.random()
        beam(r, "zdzblo", (x, .67, z), (x+rng.uniform(-.03, .03), .68+h, z+rng.uniform(-.03, .03)), .018, .006, (LEAF, LIME)[i % 5 == 0])
    for i in range(7):
        x, z = rng.uniform(-.45, .45), rng.uniform(-.45, .45)
        rod(r, "lodyga", (x, .67, z), (x, .85, z), .004, LIME, 4)
        drum(r, "stokrotka", x, z, .85, .858, .032, CREAM, 8)
        drum(r, "srodek", x, z, .858, .868, .013, AMBER, 6)
    goods(r, "keep", 0, .36, .655, .9, .32)


def bed(kind):
    def build(r):
        # Koryto 2,4 × 0,85 m z chwastami pod etykietami.
        rng = random.Random(70+kind)
        box(r, "koryto", 0, .32, 0, 2.4, .56, .85, COPPER if kind % 2 else NIGHT, .03)
        for y in (.06, .58):
            box(r, "rant", 0, y, 0, 2.46, .05, .91, BRASS, .01)
        box(r, "ziemia", 0, .575, 0, 2.28, .05, .74, WALNUT)

        def leaf(p, a, ln, w, rise, mat):
            m = (p[0]+ln*.5*cos(a), p[1]+rise, p[2]+ln*.5*sin(a))
            q = (p[0]+ln*cos(a), p[1]+rise*.3, p[2]+ln*sin(a))
            beam(r, "lisc", p, m, w, .008, mat)
            beam(r, "lisc", m, q, w*.7, .008, mat)
        for i in range(9 if kind < 2 else 11):
            x = -1.0+i*(.25 if kind < 2 else .2)
            z = rng.uniform(-.22, .22)
            if kind == 0:  # pokrzywy
                h = .7+.5*rng.random()
                rod(r, "lodyga", (x, .58, z), (x+.04, .58+h, z), .012, LIME, 5)
                for j in range(6):
                    for q in (0, pi):
                        leaf((x+.04*j/6, .7+h*j/6.5, z), q+j*pi/2, .2-.015*j, .09, .05, LEAF)
            elif kind == 1:  # osty
                h = .8+.5*rng.random()
                rod(r, "lodyga", (x, .58, z), (x, .58+h, z), .016, LIME, 6)
                for j in range(5):
                    leaf((x, .66+h*j/6, z), j*2.4, .3-.03*j, .06, .06, LIME)
                form(r, "koszyczek", x, z, [(.56+h, .03, .03, 0), (.62+h, .06, .06, 0), (.68+h, .045, .045, 0)], LEAF, 9)
                for j in range(8):
                    a = tau*j/8
                    beam(r, "kwiat", (x+.02*cos(a), .67+h, z+.02*sin(a)), (x+.06*cos(a), .77+h, z+.06*sin(a)), .02, .012, VIOLET if j % 4 == 0 else PLUM)
            else:  # babka i rumianek
                for j in range(6):
                    leaf((x, .59, z), tau*j/6+i, .26, .1, .08, (LEAF, LIME)[i % 2])
                for j in range(3):
                    h = .3+.35*rng.random()
                    xx, zz = x+rng.uniform(-.06, .06), z+rng.uniform(-.06, .06)
                    rod(r, "lodyga", (x, .59, z), (xx, .6+h, zz), .006, LIME, 4)
                    if i % 2:
                        form(r, "klos", xx, zz, [(.6+h, .008, .008, 0), (.66+h, .016, .016, 0), (.76+h, .006, .006, 0)], WALNUT, 6)
                    else:
                        drum(r, "rumianek", xx, zz, .6+h, .608+h, .05, CREAM, 10)
                        ball(r, "srodek", xx, .615+h, zz, .02, AMBER, 7, 4)
        if kind == 0:
            for k in SIDES:
                rod(r, "zraszacz", (k*1.1, .58, .3), (k*1.1, 1.1, .3), .012, STEEL, 5)
    return build


for _i, _n in enumerate(("nettle", "thistle", "plantain")):
    named("run33_bed_"+_n, 4600, (.4, .35, 1), bed(_i))


@model(5200, (.4, -.4, 1))
def run33_glasshouse(r):
    # Szklany dach ogrodu 14,6 × 15,6 m, kalenica wzdłuż Z; y = 0 to wieniec, kalenica y = 2,3.
    W, L, H = 7.3, 7.8, 2.3
    for x in SIDES:
        box(r, "wieniec", x*(W-.105), .1, 0, .21, .22, 2*L, NIGHT)
    for z in SIDES:
        box(r, "wieniec", 0, .1, z*(L-.1), 2*W, .22, .2, NIGHT)
    for i in range(7):
        z = -L+.1+i*(2*L-.2)/6
        for x in SIDES:
            beam(r, "krokiew", (x*W, .2, z), (0, H, z), .12, .16, NIGHT)
            beam(r, "zastrzal", (x*W*.55, .2+H*.42, z), (0, .75, z), .05, .05, BRASS)
        rod(r, "sciag", (-W+.1, .35, z), (W-.1, .35, z), .025, BRASS, 6)
        rod(r, "wieszak", (0, .35, z), (0, H, z), .022, BRASS, 6)
    box(r, "kalenica", 0, H+.02, 0, .24, .14, 2*L, NIGHT)
    for x in SIDES:
        for t in (.33, .66):
            box(r, "platew", x*W*(1-t), .2+(H-.2)*t, 0, .07, .07, 2*L-.2, NIGHT)
        quad(r, [(x*W, .27, -L), (x*W, .27, L), (0, H+.07, L), (0, H+.07, -L)], [(0, 0)]*4, GLASS, "szyby")
        for j in range(1, 12):
            z = -L+j*2*L/12
            if j % 2:
                beam(r, "szpros", (x*W, .24, z), (0, H+.03, z), .035, .05, NIGHT)
    for z in SIDES:
        loft(r, "szczyt", [[(-W, .2, z*(L-.05)), (W, .2, z*(L-.05)), (0, H, z*(L-.05))], [(-W, .2, z*(L-.07)), (W, .2, z*(L-.07)), (0, H, z*(L-.07))]], GLASS)


# ───────────── gabinet bajek ─────────────

@model(11000, (.3, .3, 1))
def run33_book(r):
    # Książka-rozkładanka 5 × 3,1 m: wzgórza, chaty, księżyc i Rezonant, za którym idą kamienie. Przód +Z.
    rng = random.Random(27)
    box(r, "podstawa", 0, .12, 0, 5.2, .24, 3.2, NIGHT, .03)
    box(r, "listwa", 0, .245, 0, 5.22, .025, 3.22, BRASS)
    slab(r, "okladka", 0, .26, 0, 5.0, .06, 3.0, .05, PLUM)
    for k in SIDES:
        prof = [(0, .34), (k*.35, .5), (k*1.2, .56), (k*2.35, .42), (k*2.38, .33)]
        prism(r, "kartki", [*prof, (0, .32)], "z", -1.42, 1.42, CREAM)
        for i in range(3):
            box(r, "brzeg", k*2.4, .35+i*.02, 0, .03, .006, 2.8, SAND)
    for k, key in ((-1, "page_l"), (1, "page_r")):
        a = (k*.42, .513, 1.36)
        b = (k*2.2, .447, 1.36)
        lo, hi = (a, b) if k > 0 else (b, a)
        far = lambda p: (p[0], p[1]+.004, p[2]-1.1)  # noqa: E731
        quad(r, [(lo[0], lo[1]+.004, lo[2]), (hi[0], hi[1]+.004, hi[2]), far(hi), far(lo)], atlas_uv(GOODS[key], LS), PRINT, "strona")

    def cut(z, pts, mat, thick=.035):
        prism(r, "wycinanka", pts, "z", z, z+thick, mat)
    # Plany od tyłu: noc, księżyc, góry, las, chaty.
    cut(-1.3, [(-2.3, .45), (2.3, .45), (2.3, 2.3), (1.7, 2.9), (.7, 3.35), (-.7, 3.35), (-1.7, 2.9), (-2.3, 2.3)], ROYAL)
    rod(r, "ksiezyc", (.85, 2.45, -1.24), (.85, 2.45, -1.19), .56, CREAM, 32)
    for i in range(3):
        wire(r, ringpts(.85, 2.45, -1.2, .72+i*.2, "z", 30), .014, BRASS, 4)
    for i in range(16):
        x, y = rng.uniform(-2.1, 2.1), rng.uniform(1.9, 3.0)
        if abs(x-.85) < 1.2:
            continue
        cut(-1.25, [(x, y+.07), (x+.02, y+.02), (x+.07, y), (x+.02, y-.02), (x, y-.07), (x-.02, y-.02), (x-.07, y), (x-.02, y+.02)], AMBER, .02)
    cut(-1.0, [(-2.3, .45), (2.3, .45), (2.3, 1.2), (1.6, 1.75), (1.05, 1.3), (.4, 1.6), (-.4, 1.1), (-1.1, 1.95), (-1.8, 1.3), (-2.3, 1.6)], PLUM)
    for i in range(11):
        x = -2.15+i*.43
        if abs(x) < .3:
            continue
        h = .75+.35*rng.random()
        cut(-.66+.05*(i % 2), [(x-.2, .5), (x+.2, .5), (x+.1, .5+h*.4), (x+.15, .5+h*.4), (x+.05, .5+h*.72), (x+.09, .5+h*.72), (x, .5+h), (x-.09, .5+h*.72), (x-.05, .5+h*.72), (x-.15, .5+h*.4), (x-.1, .5+h*.4)], (MOSS, SAGE)[i % 2])
    for x, s in ((-1.75, 1), (-1.1, .8), (1.75, .95)):
        cut(-.25, [(x-.3*s, .5), (x+.3*s, .5), (x+.3*s, .5+.4*s), (x+.38*s, .5+.4*s), (x, .5+.75*s), (x-.38*s, .5+.4*s), (x-.3*s, .5+.4*s)], SAND)
        box(r, "okno", x, .5+.24*s, -.205, .14*s, .16*s, .02, AMBER)
    # Rezonant: peleryna, kaptur bez twarzy, uniesiona dłoń.
    cut(.05, [(-.42, .52), (.46, .52), (.34, 1.35), (.2, 1.78), (.16, 2.02), (.0, 2.2), (-.16, 2.02), (-.2, 1.78), (-.33, 1.35)], INK, .05)
    cut(.1, [(-.3, .52), (.02, .52), (.0, 1.7), (-.14, 1.76), (-.24, 1.3)], PLUM, .02)
    cut(.1, [(-.1, 1.82), (.1, 1.82), (.09, 2.0), (0, 2.1), (-.09, 2.0)], NIGHT, .02)
    for x in (-.035, .035):
        rod(r, "oko", (x, 1.96, .12), (x, 1.96, .128), .014, WHITE, 8)
    cut(.02, [(.18, 1.7), (.3, 1.62), (.78, 1.98), (.86, 2.12), (.76, 2.1), (.7, 2.04)], INK, .04)
    # Kamienie idące za nuceniem, na cienkich drutach.
    for i in range(9):
        a = -.2+i*.36
        x, y = .8+(.55+.03*i)*cos(a)+.12*i*.4, 1.7+(.5+.02*i)*sin(a)
        z = .05+.09*(i % 3)
        s = .1+.06*((i*5) % 4)/3
        chunk(r, "kamien", (x, y, z), (s*1.5, s*1.1, s*1.2), (20*i, 35*i, 15*i), (GRAPH, STEEL, SAGE)[i % 3])
        rod(r, "drut", (x, .5, z), (x, y, z), .005, BRASS, 3)
    # Panowie w granatowych płaszczach z klatką.
    for i, x in enumerate((-1.95, -1.6, -1.25)):
        cut(.35+.04*i, [(x-.16, .5), (x+.16, .5), (x+.13, .95), (x+.08, 1.12), (x+.08, 1.25), (x-.08, 1.25), (x-.08, 1.12), (x-.13, .95)], (NIGHT, GRAPH)[i % 2])
        cut(.35+.04*i, [(x-.13, 1.22), (x+.13, 1.22), (x+.13, 1.25), (x+.08, 1.25), (x+.07, 1.36), (x-.07, 1.36), (x-.08, 1.25), (x-.13, 1.25)], INK, .045)
    for i in range(6):
        rod(r, "klatka", (-.98+i*.07, .5, .45), (-.98+i*.07, .9, .45), .007, BRASS, 4)
    for y in (.5, .9):
        rod(r, "klatka", (-.99, y, .45), (-.62, y, .45), .012, BRASS, 5)


@model(3600, (.3, .15, 1))
def run33_shadow(r):
    # Obracany klosz teatru cieni: wycięte postacie na świecącym walcu; y = 0 spód klosza.
    ring = lambda rad, y, m=30: [(rad*sin(tau*i/m), y, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731
    funnel(r, "swiatlo", [ring(.6, .06), ring(.6, 1.14)], WHITE)
    for y in (0, 1.2):
        drum(r, "wieko", 0, 0, y-.03, y+.05, .7, INK, 30)
        halo(r, 0, y+.01, 0, .7, BRASS, .025, 30)

    def shape(a0, pts, mat=INK):
        n = [[(.64*sin(a0+x), y, .64*cos(a0+x)) for x, y in pts], [(.625*sin(a0+x), y, .625*cos(a0+x)) for x, y in pts]]
        loft(r, "cien", n, mat)
    for i in range(12):
        a = tau*i/12
        shape(a, [(-.02, .06), (.02, .06), (.02, 1.14), (-.02, 1.14)])
    fig = [(-.1, .08), (.12, .08), (.09, .4), (.04, .62), (.03, .74), (0, .8), (-.03, .74), (-.05, .62), (-.08, .4)]
    house = [(-.14, .08), (.14, .08), (.14, .34), (0, .52), (-.14, .34)]
    tree = [(-.03, .08), (.03, .08), (.03, .3), (.16, .3), (.06, .62), (.1, .62), (0, .95), (-.1, .62), (-.06, .62), (-.16, .3), (-.03, .3)]
    bird = [(-.18, .72), (-.04, .8), (0, .74), (.04, .8), (.18, .72), (.03, .69), (0, .64), (-.03, .69)]
    for i in range(12):
        a = tau*(i+.5)/12
        shape(a, (fig, house, tree, bird)[i % 4])
        if i % 4 == 1:
            shape(a, [(x*.6, y*.4+.62) for x, y in bird])


@model(1500, (.3, .2, 1))
def run33_shadow_base(r):
    # Stojak teatru cieni: cokół i oś, klosz stoi na y = 1.
    plinth(r, 1.2, .8, 1.2)
    drum(r, "os", 0, 0, .8, .97, .12, BRASS, 16)
    drum(r, "lozysko", 0, 0, .8, .86, .3, INK, 20)


@model(5200, (.5, .15, 1))
def run33_planetnik(r):
    # Płanetnik: drewniany chłop holuje chmurę na linach. Podest 3 × 1,3 m, chmura do y = 3,4.
    plinth(r, 3.0, .3, 1.3)
    before = set(r.children)
    y = .3
    for k, z in ((1, .22), (-1, -.2)):
        rod(r, "noga", (0, y+.78, k*.1), (z, y+.08, k*.13), .075, WALNUT, 8)
        box(r, "but", z+.05, y+.06, k*.13, .28, .12, .13, INK, .03)
    form(r, "sukmana", 0, 0, [(y+.55, .24, .22, 0), (y+.8, .2, .18, 0), (y+1.15, .22, .17, 0), (y+1.35, .12, .1, 0)], CREAM, 12)
    halo(r, 0, y+.82, 0, .205, PLUM, .04, 14)
    form(r, "glowa", .02, 0, [(y+1.34, .06, .06, 0), (y+1.42, .11, .11, 0), (y+1.56, .11, .11, 0), (y+1.62, .05, .05, 0)], PINE, 12)
    chunk(r, "nos", (.14, y+1.5, 0), (.07, .05, .04), (0, 0, 15), PINE)
    form(r, "broda", .08, 0, [(y+1.26, .02, .03, 0), (y+1.38, .07, .08, 0), (y+1.46, .05, .08, 0)], SAND, 8)
    form(r, "kapelusz", .02, 0, [(y+1.58, .32, .32, 0), (y+1.61, .32, .32, 0), (y+1.63, .13, .13, 0), (y+1.8, .1, .1, 0)], WALNUT, 16)
    pose(r, before, (0, 0, -16), (.35, .07, 0))
    before = set(r.children)
    for z in (-.12, .12):
        rod(r, "reka", (.55, 1.55, z), (.18, 1.72, z*.7), .045, CREAM, 7)
        rod(r, "reka", (.18, 1.72, z*.7), (.02, 1.95, z*.4), .04, PINE, 7)
    for i, (x, yy, z, s) in enumerate(((-1.2, 2.75, 0, .5), (-.75, 2.9, .12, .42), (-1.65, 2.85, -.08, .38), (-1.0, 3.08, -.1, .36), (-1.4, 3.1, .1, .32), (-.42, 2.78, 0, .28), (-1.95, 2.7, .05, .24))):
        form(r, "chmura", x, z, [(yy-s*.6, s*.3, s*.25, 0), (yy-s*.4, s*.85, s*.7, 0), (yy, s*1.05, s*.85, 0), (yy+s*.45, s*.75, s*.6, 0), (yy+s*.68, s*.2, s*.2, 0)], (PORC, CREAM)[i % 2], 12)
    for x, z in ((-.9, .25), (-1.5, -.25), (-.55, 0)):
        rod(r, "lina", (.02, 1.95, z*.2), (x, 2.55, z), .013, SAND, 5)
    for i in range(12):
        x, z = -1.9+i*.13, .3*sin(i*2.1)
        rod(r, "deszcz", (x, 2.3-.1*(i % 3), z), (x, 2.05-.15*(i % 4), z), .008, BLUE if i % 4 == 0 else STEEL, 4)
    rod(r, "stelaz", (-1.2, .3, 0), (-1.2, 2.5, 0), .022, BRASS, 7)


if __name__ == "__main__":
    main("run33")
