"""run10 „Ćma”: ćma ze złomu i plandek nad obozowiskiem, wózek suwnicy z ładunkiem, pięć modułów ścian (3 × 3,2 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run10_cma.py -- [--only run10_moth] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

INK, STEEL, CREAM, SAND, OLIVE = "mat_mtr_black", "mat_mtr_steel", "mat_mtr_white", "mat_brk_sand", "mat_brk_olive"
CARD, MATT, BRASS, PLUM, NAVY = "mat_pst_cardboard", "mat_pst_mattress", "mat_vlt_brass", "mat_blk_violet", "mat_mtr_navy"


def drumcan(r, p, q, rad, m):
    rod(r, "beczka", p, q, rad, m, 14)
    for t in (.02, .34, .67, .98):
        c = [p[i]+(q[i]-p[i])*t for i in range(3)]
        d = [p[i]+(q[i]-p[i])*(t+.02) for i in range(3)]
        rod(r, "obrecz", c, d, rad*1.06, INK, 14)


@model(16000, (.3, -.5, 1))
def run10_moth(r):
    # Rozpiętość 11,6 m; y = 0 to punkt zawieszenia, głowa ku +Z, brzuch ok. −3,4 m.
    y0 = -2.6
    drumcan(r, (0, y0, -.5), (0, y0+.1, .5), .5, RUST)
    drumcan(r, (0, y0-.12, -1.5), (0, y0-.02, -.55), .43, OLIVE)
    drumcan(r, (0, y0-.32, -2.4), (0, y0-.15, -1.55), .35, RUST)
    drumcan(r, (0, y0-.55, -3.1), (0, y0-.38, -2.45), .25, OLIVE)
    form(r, "glowa", 0, .92, [(y0-.3, .2, .2, 0), (y0-.1, .4, .36, 0), (y0+.2, .44, .4, 0), (y0+.45, .2, .2, 0)], INK, 12)
    for s in SIDES:
        rod(r, "reflektor", (s*.26, y0+.12, 1.12), (s*.36, y0+.12, 1.4), .2, STEEL, 14)
        rod(r, "oko", (s*.36, y0+.12, 1.4), (s*.365, y0+.12, 1.42), .17, AMBER, 14)
        pts = [(s*.12, y0+.4, 1.0), (s*.4, y0+.95, 1.4), (s*.9, y0+1.25, 1.9), (s*1.4, y0+1.2, 2.3)]
        wire(r, pts, .035, STEEL, 6)
        for i in range(9):
            t = i/8
            k = min(2, int(t*3))
            u = t*3-k
            p = [pts[k][j]+(pts[k+1][j]-pts[k][j])*u for j in range(3)]
            ln = .1+.3*sin(pi*t)
            rod(r, "czulek", p, (p[0]+s*ln*.4, p[1]+ln, p[2]+ln*.3), .012, BRASS, 4)
        for i in range(3):
            z = .55-.5*i
            wire(r, [(s*.4, y0-.3, z), (s*.95, y0-.55, z+.1), (s*1.2, y0-1.3, z+.25)], .035, STEEL, 5)
        # Skrzydło górne i dolne: rama z rur, płaty plandek, świecące „oczka” i żyły.
        def pt(u, v):
            """u: 0 tułów, 1 koniec; v: 0 przód, 1 tył."""
            x = .45+5.35*u
            front = 1.0+1.55*sin(pi*min(1, u*1.05)*.62)
            back = -.45-1.35*sin(pi*u)*1.0-.35*u
            z = front+(back-front)*v
            y = y0+.35+1.75*u**.8-.35*v*sin(pi*u)
            return (s*x, y, z)
        def pl(u, v):
            x = .4+3.5*u
            z = -.75-.25*u+(-2.2-1.2*sin(pi*u*.8))*v
            return (s*x, y0+.2+.75*u-.45*v, z)
        colors = (PLUM, SAND, PLUM, OLIVE, SAND, PLUM)
        for f, nu, nv, cs in ((pt, 6, 3, colors), (pl, 4, 2, (SAND, PLUM, OLIVE, PLUM))):
            for i in range(nu):
                for j in range(nv):
                    a, b, c, d = i/nu+.012, (i+1)/nu-.012, j/nv+.02, (j+1)/nv-.02
                    blanket(r, "plandeka", [[f(a, c), f(b, c)], [f(a, (c+d)/2), f(b, (c+d)/2)], [f(a, d), f(b, d)]], cs[(i+j*2) % len(cs)], .02)
                for q in range(2):
                    p = f((i+.3+.4*q)/nu, (.32, .68)[q])
                    if (i+q) % 2 == 0:
                        box(r, "swiatelko", p[0], p[1]-.07, p[2], .16, .1, .16, AMBER, .02)
            for i in range(nu+1):
                wire(r, [f(i/nu, j/6) for j in range(7)], .04 if i else .06, STEEL, 5)
            for j in range(nv+1):
                wire(r, [f(i/12, j/nv) for i in range(13)], .05 if j == 0 else .028, INK, 5)
        eye = pt(.62, .48)
        for q, m, dy in ((.62, INK, -.05), (.46, AMBER, -.09), (.26, VIOLET, -.13), (.12, INK, -.17)):
            rod(r, "oczko", (eye[0], eye[1]+dy, eye[2]), (eye[0], eye[1]+dy-.03, eye[2]), q, m, 20)
        eye = pl(.62, .5)
        for q, m, dy in ((.4, INK, -.05), (.28, AMBER, -.09), (.13, INK, -.12)):
            rod(r, "oczko", (eye[0], eye[1]+dy, eye[2]), (eye[0], eye[1]+dy-.03, eye[2]), q, m, 18)
        for u, v in ((.35, .1), (.8, .3)):
            p = pt(u, v)
            rod(r, "lancuch", p, (p[0]*.92, 0, p[2]*.6), .018, INK, 4)
    rod(r, "lancuch", (0, y0+.5, .3), (0, 0, .2), .025, INK, 5)
    rod(r, "lancuch", (0, y0+.3, -1.4), (0, 0, -.6), .025, INK, 5)
    # Wisiorki z butelek i puszek pod brzuchem.
    rng = random.Random(6)
    for i in range(14):
        a = tau*i/14
        x, z = 1.5*cos(a), .1+1.7*sin(a)
        y = y0+.3
        d = rng.uniform(.7, 1.5)
        rod(r, "sznurek", (x, y, z), (x, y-d, z), .006, INK, 3)
        drum(r, "butelka", x, z, y-d-.2, y-d, .05, ("mat_pst_glass_green", "mat_pst_glass_brown", AMBER)[i % 3], 7)


@model(5000, (.4, .1, 1))
def run10_load(r):
    # Ładunek suwnicy: spalony silnik i skrzynie na pasach, 3 × 2,2 × 2 m, spód y = 0.
    box(r, "belka", 0, .1, -.6, 2.9, .2, .22, WOOD)
    box(r, "belka", 0, .1, .6, 2.9, .2, .22, WOOD)
    box(r, "skrzynia", -.75, .85, 0, 1.35, 1.3, 1.75, RUST, .03)
    for x in (-1.3, -.75, -.2):
        for z in (-.89, .89):
            box(r, "listwa", x, .85, z, .1, 1.3, .05, INK)
    box(r, "blok", .75, .75, 0, 1.3, 1.1, 1.2, INK, .04)
    for i in range(4):
        rod(r, "cylinder", (.3+i*.3, 1.28, -.3), (.3+i*.3, 1.62, -.5), .12, STEEL, 10)
        rod(r, "cylinder", (.3+i*.3, 1.28, .3), (.3+i*.3, 1.62, .5), .12, STEEL, 10)
    rod(r, "kolo", (1.4, .8, 0), (1.5, .8, 0), .48, HIVIS, 18)
    rod(r, "piasta", (1.5, .8, 0), (1.56, .8, 0), .14, INK, 10)
    wire(r, [(.2, .5, .62), (.7, .3, .72), (1.2, .6, .64)], .05, BRASS, 6)
    for z in (-.6, .6):
        wire(r, [(-1.42, .2, z*1.45), (-1.42, 1.5, z*1.45), (-.5, 2.0, z*.4), (0, 2.18, 0)], .03, HIVIS, 5)
        wire(r, [(1.35, .2, z*1.1), (1.35, 1.55, z*1.1), (.5, 2.0, z*.4), (0, 2.18, 0)], .03, HIVIS, 5)
    wire(r, ringpts(0, 2.22, 0, .1, "z", 10), .035, STEEL, 6)


@model(3000, (.4, -.2, 1))
def run10_trolley(r):
    # Wózek suwnicy: góra y = 0 na belce mostu, hak ok. −1,3 m.
    for s in SIDES:
        box(r, "rama", 0, -.18, s*.55, 2.2, .3, .16, HIVIS, .02)
        for x in (-.8, .8):
            rod(r, "kolo", (x, -.05, s*.62), (x, -.05, s*.74), .17, INK, 12)
    for x in (-1, 1):
        box(r, "poprzeczka", x, -.18, 0, .16, .26, 1.1, HIVIS, .02)
    rod(r, "beben", (-.6, -.3, 0), (.5, -.3, 0), .26, STEEL, 16)
    for i in range(9):
        rod(r, "lina", (-.5+i*.11, -.3, 0), (-.46+i*.11, -.3, 0), .28, INK, 14)
    box(r, "silnik", .85, -.35, .1, .4, .4, .5, RUST, .03)
    for x in (-.12, .12):
        rod(r, "lina", (x, -.5, 0), (x, -1.0, 0), .02, INK, 5)
    box(r, "zblocze", 0, -1.1, 0, .36, .3, .2, HIVIS, .03)
    wire(r, [(0, -1.25, 0), (0, -1.36, 0), (.12, -1.46, 0), (.1, -1.6, 0), (-.04, -1.64, 0), (-.14, -1.54, 0)], .035, STEEL, 7)


@model(6000)
def run10_wall_bunk(r):
    # Prycza z palet za plandeką: materac, lampka, puszki, kreski na ścianie.
    box(r, "sciana", 0, 1.6, .02, 2.9, 3.2, .03, CARD)
    for i in range(9):
        box(r, "deska", -1.32+i*.33, 1.75+.12*(i % 3), .05, .28, 2.5-.18*(i % 4), .035, WOOD if i % 3 else RUST)
    for x in (-1.42, 1.42):
        box(r, "slup", x, 1.6, .2, .09, 3.2, .09, WOOD)
    for v in range(2):
        y = .16+v*.0
    box(r, "paleta", 0, .16, .32, 2.6, .28, .62, WOOD, .01)
    pillow(r, 0, .3, .32, 2.5, .6, MATT)
    pillow(r, -.95, .48, .3, .5, .4, SAND)
    blanket(r, "koc", [[(.1, .53, .64), (.1, .54, .05)], [(.7, .56, .68), (.7, .56, .05)], [(1.22, .5, .7), (1.22, .5, .05)]], OLIVE, .03)
    blanket(r, "plandeka", [[(-1.5, 3.1, .06), (-.5, 3.02, .06), (.5, 3.08, .06), (1.5, 3.1, .06)], [(-1.5, 2.72, .45), (-.5, 2.6, .5), (.5, 2.66, .48), (1.5, 2.74, .45)], [(-1.52, 2.45, .72), (-.5, 2.28, .78), (.5, 2.36, .76), (1.52, 2.48, .72)]], PLUM, .02)
    rod(r, "sznur", (.75, 2.7, .4), (.75, 2.1, .4), .008, INK, 4)
    drum(r, "lampka", .75, .4, 1.86, 2.1, .09, AMBER, 9)
    drum(r, "daszek", .75, .4, 2.1, 2.14, .15, INK, 9)
    box(r, "polka", -.5, 1.35, .14, 1.1, .035, .2, WOOD)
    for i in range(5):
        drum(r, "puszka", -.95+i*.22, .14, 1.37, 1.37+(.13, .2, .13, .16, .24)[i], .045, (STEEL, "mat_pst_glass_green", BRASS, RUST, "mat_pst_glass_brown")[i], 8)
    for i in range(12):
        chunk(r, "kreska", (.05+i*.085, 1.25, .078), (.014, .2, .01), (0, 0, 4 if i % 5 != 4 else 55), CREAM)


@model(6000)
def run10_wall_lockers(r):
    # Szafki zmiany nocnej: pogięte drzwi, kurtka, kask, buty.
    for i in range(6):
        x = -1.22+i*.488
        m = (OLIVE, RUST, OLIVE, NAVY, RUST, OLIVE)[i]
        box(r, "korpus", x, 1.08, .2, .47, 2.1, .38, INK, .01)
        if i in (1, 4):
            chunk(r, "drzwi", (x-.2, 1.05, .52), (.03, 1.98, .42), (0, 8, 3 if i == 4 else -2), m)
            box(r, "polka", x, 1.75, .36, .42, .03, .1, STEEL)
            if i == 1:
                form(r, "kurtka", x, .4, [(.6, .16, .05, 0), (1.2, .18, .07, 0), (1.5, .14, .06, 0), (1.62, .05, .04, 0)], HIVIS, 9)
                box(r, "odblask", x, 1.0, .46, .3, .07, .015, CREAM)
            else:
                for q in (-.08, .08):
                    form(r, "but", x+q, .4, [(.05, .06, .11, 0), (.12, .06, .1, 0), (.3, .05, .05, 0)], INK, 8)
                form(r, "kask", x, .38, [(1.78, .16, .14, 0), (1.86, .13, .12, 0), (1.93, .06, .06, 0)], HIVIS, 10)
        else:
            chunk(r, "drzwi", (x, 1.05, .4), (.44, 1.98, .03), (0, 0, 0), m)
            for q in range(4):
                box(r, "szczelina", x, 1.72+q*.06, .42, .24, .02, .01, INK)
            box(r, "klamka", x+.15, 1.05, .425, .04, .14, .02, STEEL)
            box(r, "numer", x, 1.5, .42, .12, .08, .008, CREAM)
    for i in range(3):
        chunk(r, "karton", (-.95+i*.9, 2.13+.18, .2), (.62, .36, .36), (0, (4, -7, 3)[i], 0), CARD)
    box(r, "lawka", 0, .4, .62, 2.6, .06, .28, WOOD)
    for x in (-1.1, 1.1):
        box(r, "noga", x, .2, .62, .08, .4, .24, STEEL)


@model(7000)
def run10_wall_pipes(r):
    # Węzeł grzewczy: skorodowane rury, manometry, zawory, pęknięcie z zielonym nalotem.
    box(r, "plyta", 0, 1.6, .02, 2.9, 3.0, .04, RUST)
    for i, (x, q, m) in enumerate(((-1.2, .11, STEEL), (-.85, .07, BRASS), (-.35, .15, RUST), (.2, .09, STEEL), (.75, .13, OLIVE), (1.2, .07, BRASS))):
        rod(r, "rura", (x, 0, .2), (x, 3.2, .2), q, m, 12)
        for y in (.35, 1.3+.2*(i % 3), 2.7):
            rod(r, "kolnierz", (x, y, .2), (x, y+.08, .2), q*1.45, INK, 12)
        beam(r, "obejma", (x-q*1.4, 2.05, .2), (x+q*1.4, 2.05, .2), .06, .34, INK)
    for y, a, b, q in ((.75, -1.2, .75, .08), (2.35, -.35, 1.2, .07)):
        rod(r, "lacznik", (a, y, .22), (b, y, .22), q, STEEL, 10)
    for x, y in ((-.35, 1.62), (.75, 1.45), (.2, .75)):
        rod(r, "trzpien", (x, y, .3), (x, y, .46), .03, STEEL, 7)
        wire(r, ringpts(x, y, .46, .17, "z", 16), .026, HIVIS, 6)
        for a in range(3):
            c = pi*a/3
            rod(r, "szprycha", (x-.17*cos(c), y-.17*sin(c), .46), (x+.17*cos(c), y+.17*sin(c), .46), .014, HIVIS, 4)
    for x, y in ((-.85, 1.65), (1.2, 1.7), (-.05, 2.35)):
        rod(r, "manometr", (x, y, .26), (x, y, .36), .13, INK, 16)
        rod(r, "tarcza", (x, y, .36), (x, y, .366), .11, CREAM, 16)
        beam(r, "igla", (x, y, .372), (x+.06, y+.06, .372), .014, .006, INK)
    blanket(r, "otulina", [[(-.52, 2.6, .3), (-.35, 2.6, .38), (-.18, 2.6, .3)], [(-.55, 2.2, .3), (-.35, 2.2, .4), (-.16, 2.25, .3)], [(-.48, 1.9, .3), (-.3, 1.84, .42), (-.2, 1.98, .3)]], SAND, .03)
    box(r, "skrzynka", 1.0, .75, .22, .6, .8, .24, NAVY, .02)
    box(r, "lampka", .85, 1.0, .345, .08, .05, .01, AMBER)


@model(6000)
def run10_wall_pallets(r):
    # Barykada z palet i skrzyń, za nią plakat i lampa robocza.
    rng = random.Random(12)
    for i in range(3):
        x = -.98+i*.98
        for v in range(5):
            for z in (.16, .42):
                box(r, "deska", x, .2+v*.36+.04*(i % 2), z, .9, .16, .03, WOOD if (i+v) % 3 else RUST)
        for q in (-.38, 0, .38):
            box(r, "legar", x+q, .98, .29, .09, 1.9, .22, WOOD)
    for i, (x, y, w, h, m) in enumerate(((-.95, 2.02, .8, .6, CARD), (.0, 2.02, .7, .45, OLIVE), (.9, 2.02, .85, .7, CARD), (-.85, 2.62, .6, .4, CARD), (.95, 2.72, .5, .32, NAVY))):
        chunk(r, "skrzynia", (x, y+h/2, .28), (w, h, .42), (0, rng.uniform(-6, 6), 0), m)
        chunk(r, "tasma", (x, y+h/2, .28), (.07, h+.01, .44), (0, 0, 0), BRASS)
    rod(r, "stojak", (.32, 2.47, .3), (.32, 2.95, .3), .02, STEEL, 6)
    chunk(r, "lampa", (.32, 2.98, .36), (.3, .2, .1), (-15, 0, 0), HIVIS)
    chunk(r, "szyba", (.32, 2.965, .415), (.24, .14, .01), (-15, 0, 0), WHITE)
    wire(r, [(.32, 2.5, .3), (.45, 2.2, .52), (.4, 1.2, .5), (.5, .1, .5)], .014, INK, 5)
    blanket(r, "szmata", [[(-.5, 1.95, .46), (.1, 1.95, .46)], [(-.52, 1.5, .5), (.05, 1.45, .5)], [(-.45, 1.12, .48), (-.05, 1.2, .48)]], PLUM, .015)


@model(7000)
def run10_wall_altar(r):
    # Ołtarzyk Ćmy: rysunki, świece, żarówki na drucie.
    box(r, "tablica", 0, 1.75, .02, 2.8, 2.7, .04, INK)
    for s in SIDES:
        for rows in ([[(s*.06, 2.5, .06), (s*.95, 2.95, .06)], [(s*.06, 2.15, .06), (s*1.25, 2.4, .06)], [(s*.06, 1.85, .06), (s*.75, 1.75, .06)]],
                     [[(s*.06, 1.82, .06), (s*.7, 1.68, .06)], [(s*.06, 1.55, .06), (s*.62, 1.25, .06)], [(s*.05, 1.35, .06), (s*.25, 1.1, .06)]]):
            blanket(r, "skrzydlo", rows, PLUM if rows[0][1][1] > 2 else SAND, .02)
        for q, m, z in ((.2, AMBER, .09), (.12, INK, .1), (.05, CREAM, .11)):
            rod(r, "oczko", (s*.72, 2.4, z-.01), (s*.72, 2.4, z), q, m, 16)
        wire(r, [(s*.04, 2.55, .08), (s*.25, 2.95, .09), (s*.5, 3.05, .09)], .015, BRASS, 5)
    form(r, "tulow", 0, .1, [(1.2, .04, .04, 0), (1.6, .09, .08, 0), (2.2, .11, .09, 0), (2.55, .08, .07, 0), (2.68, .03, .03, 0)], BRASS, 9)
    box(r, "stol", 0, .42, .28, 2.5, .84, .5, WOOD, .02)
    blanket(r, "obrus", [[(-1.1, .86, .06), (1.1, .86, .06)], [(-1.1, .87, .54), (1.1, .87, .54)], [(-1.05, .5, .57), (1.05, .46, .57)]], SAND, .015)
    rng = random.Random(3)
    for i in range(17):
        x, z, h = -1.05+i*.13, .16+.28*rng.random(), rng.uniform(.06, .3)
        drum(r, "swieca", x, z, .87, .87+h, .035, CREAM, 8)
        form(r, "plomien", x, z, [(.87+h, .008, .008, 0), (.9+h, .02, .02, 0), (.97+h, .003, .003, 0)], AMBER, 6)
    for i in range(7):
        chunk(r, "kartka", (-1.2+i*.4, 1.0+.12*(i % 2), .06), (.22, .28, .01), (0, 0, rng.uniform(-14, 14)), CREAM)
        chunk(r, "rysunek", (-1.2+i*.4, 1.0+.12*(i % 2), .068), (.12, .1, .008), (0, 0, 45), INK)
    wire(r, [(-1.4+.28*i, 3.05-.12*sin(pi*i/10)-.03*(i % 2), .12) for i in range(11)], .01, INK, 4)
    for i in range(1, 10):
        form(r, "zarowka", -1.4+.28*i, .12, [(2.78-.12*sin(pi*i/10), .02, .02, 0), (2.86-.12*sin(pi*i/10), .045, .045, 0), (2.94-.12*sin(pi*i/10), .02, .02, 0)], AMBER if i % 3 else WHITE, 7)


if __name__ == "__main__":
    main("run10")
