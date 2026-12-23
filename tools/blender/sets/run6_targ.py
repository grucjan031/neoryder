"""run6 „Wielki Czajnik”: miedziany czajnik pośrodku placu, tuńczyk na wciągarce i pięć modułów ścian (3 × 3,1 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run6_targ.py -- [--only run6_kettle] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

COPPER, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
GOLD, NAVY, OLIVE, CREAM, SAND = "mat_bio_petal_gold", "mat_mtr_navy", "mat_brk_olive", "mat_bio_white", "mat_brk_sand"


def lantern(r, x, y, z, q=.2, mat=AMBER):
    form(r, "lampion", x, z, [(y-q*1.1, q*.45, q*.45, 0), (y-q*.7, q*.9, q*.9, 0), (y, q, q, 0), (y+q*.7, q*.9, q*.9, 0), (y+q*1.1, q*.45, q*.45, 0)], mat, 10)
    for h in (-1.15, 1.1):
        drum(r, "denko", x, z, y+q*h, y+q*(h+.1), q*.5, INK, 8)


@model(14000, (.4, .25, 1))
def run6_kettle(r):
    # Czajnik ⌀ 3 m na palenisku ⌀ 3,8 m; wysokość 5,4 m. Dziobek ku +X.
    n = 24
    drum(r, "cokol", 0, 0, 0, .28, 1.9, INK, n)
    drum(r, "palenisko", 0, 0, .28, 1.0, 1.6, SAND, n)
    for i in range(12):
        a = tau*i/12
        box(r, "zar", 1.6*cos(a), .62, 1.6*sin(a), .34, .36, .34, AMBER if i % 2 == 0 else INK, .02)
    drum(r, "ruszt", 0, 0, 1.0, 1.14, 1.75, STEEL, n)
    form(r, "kociol", 0, 0, [(1.14, 1.15, 1.15, 0), (1.45, 1.42, 1.42, 0), (2.1, 1.55, 1.55, 0), (2.8, 1.42, 1.42, 0), (3.35, 1.02, 1.02, 0), (3.5, .78, .78, 0)], COPPER, n)
    for y, q in ((1.46, 1.44), (2.12, 1.575), (2.8, 1.44)):
        wire(r, ringpts(0, y, 0, q, "y", 32), .045, WALNUT, 6)
    drum(r, "kolnierz", 0, 0, 3.48, 3.6, .84, WALNUT, n)
    form(r, "pokrywa", 0, 0, [(3.6, .78, .78, 0), (3.85, .6, .6, 0), (3.98, .2, .2, 0), (4.05, .1, .1, 0)], COPPER, n)
    form(r, "galka", 0, 0, [(4.05, .08, .08, 0), (4.17, .17, .17, 0), (4.3, .08, .08, 0)], AMBER, 12)
    loft(r, "dziobek", [[(x+q*.45*cos(tau*i/12), y+q*sin(tau*i/12)*.85, q*cos(tau*i/12)) for i in range(12)] for x, y, q in ((1.3, 1.9, .42), (1.8, 2.25, .32), (2.1, 2.8, .22), (2.42, 3.2, .17))], COPPER)
    pts = [(0, 3.15+2.0*sin(pi*i/14), 1.32*cos(pi*i/14)) for i in range(15)]
    wire(r, pts, .085, WALNUT, 8)
    for i in range(16):
        a = tau*i/16
        if i % 2:
            continue
        x, z = 1.555*cos(a), 1.555*sin(a)
        rod(r, "medalion", (x*.985, 2.45, z*.985), (x*1.03, 2.45, z*1.03), .17, GOLD, 10)
    # Cztery słupy z girlandą lampionów i stopnie z chochlami.
    for i in range(4):
        a = tau*(i+.5)/4
        x, z = 1.78*cos(a), 1.78*sin(a)
        rod(r, "slup", (x, 0, z), (x, 3.9, z), .06, WALNUT, 8)
        beam(r, "wysiegnik", (x, 3.85, z), (x*1.2, 3.95, z*1.2), .06, .08, WALNUT)
        lantern(r, x*1.17, 3.6, z*1.17, .24)
        lantern(r, x*1.17, 3.05, z*1.17, .17, GREEN if i % 2 else AMBER)
    for i in range(4):
        a = tau*i/4+.4
        rod(r, "chochla", (1.72*cos(a), 1.2, 1.72*sin(a)), (1.72*cos(a), 2.2, 1.72*sin(a)), .02, STEEL, 5)


@model(5000)
def run6_tuna(r):
    # Trzymetrowy tuńczyk na uprzęży; środek w (0, 0,5), głowa ku +X.
    prof = [(-1.25, .05, .07), (-.8, .16, .2), (-.2, .3, .36), (.5, .34, .4), (1.05, .25, .28), (1.45, .06, .07)]
    n = 14
    loft(r, "cialo", [[(x, .5+h*sin(tau*i/n), w*cos(tau*i/n)) for i in range(n)] for x, w, h in prof], NAVY)
    loft(r, "brzuch", [[(x, .47+h*.93*sin(-pi*i/(n-1)), w*1.03*cos(-pi*i/(n-1))) for i in range(n)] for x, w, h in prof[1:-1]], CREAM)
    for s in SIDES:
        blanket(r, "ogon", [[(-1.2-.38*t, .5+s*(.04+.52*t*q/3), 0) for q in range(4)] for t in (0, .5, 1)], NAVY, .02)
        blanket(r, "pletwa", [[(.55-.45*t, .45-.1*t-.05*q, s*(.33+.2*t)) for q in range(3)] for t in (0, 1)], GOLD, .015)
        rod(r, "oko", (1.12, .57, s*.2), (1.13, .57, s*.235), .05, AMBER, 8)
    blanket(r, "grzbiet", [[(.35-.2*q, .85+t*(.28-.07*q), 0) for q in range(4)] for t in (0, 1)], GOLD, .02)
    for i in range(6):
        rod(r, "lotka", (-.35-.13*i, .8-.05*i, 0), (-.42-.13*i, .9-.05*i, 0), .02, GOLD, 4)
    for x in (-.55, .75):
        wire(r, [(x, .5+.44*sin(tau*i/16), .4*cos(tau*i/16)) for i in range(17)], .03, STEEL, 6)


@model(6000)
def run6_wall_shutter(r):
    # Budka z na wpół opuszczoną roletą: światło w środku, lada, miski, markiza w pasy.
    box(r, "tyl", 0, 1.55, .02, 2.96, 3.1, .04, NAVY)
    for x in (-1.44, 1.44):
        box(r, "slup", x, 1.55, .16, .1, 3.1, .3, WALNUT)
    box(r, "lada", 0, .5, .19, 2.8, 1.0, .34, WALNUT, .015)
    box(r, "blat", 0, 1.03, .2, 2.88, .07, .38, SAND)
    box(r, "poswiata", 0, 1.55, .05, 2.7, .9, .02, AMBER)
    for i in range(7):
        box(r, "roleta", 0, 2.06+i*.105, .24, 2.78, .09, .05, STEEL if i % 2 else OLIVE)
    box(r, "kaseta", 0, 2.88, .2, 2.88, .24, .34, INK, .02)
    rng = random.Random(3)
    for i in range(9):
        x = -1.2+i*.3
        form(r, "miska", x, .2, [(1.07, .05, .05, 0), (1.17, .11, .11, 0), (1.19, .11, .11, 0)], (CREAM, NAVY, GOLD)[i % 3], 10)
        if i % 3 == 0:
            for q in (-.03, .03):
                rod(r, "paleczka", (x+q, 1.17, .2), (x+q*3, 1.42, .16), .008, WALNUT, 4)
        h = rng.uniform(.16, .3)
        drum(r, "sloik", x+.14, .12, 1.065, 1.065+h, .045, (OLIVE, GOLD, GREEN)[rng.randrange(3)], 8)
    for i in range(8):
        a, b = -1.44+i*.36, -1.08+i*.36
        blanket(r, "markiza", [[(a, 2.76, .36), (b, 2.76, .36)], [(a, 2.5, .39), (b, 2.5, .39)], [(a+.05, 2.4, .39), (b-.05, 2.4, .39)]], GOLD if i % 2 else OLIVE, .012)
    for i in range(5):
        box(r, "deska", -1.12+i*.56, .5, .366, .5, .8, .012, SAND if i % 2 else OLIVE)


@model(7000)
def run6_wall_lantern(r):
    # Drewniana krata z papierem i trzy rzędy lampionów.
    box(r, "papier", 0, 1.6, .02, 2.9, 2.9, .03, SAND)
    for x in (-1.45, -.485, .485, 1.45):
        box(r, "slup", x, 1.55, .08, .1, 3.1, .14, WALNUT)
    for y in (.08, 1.0, 2.05, 3.04):
        box(r, "rygiel", 0, y, .08, 2.98, .1, .14, WALNUT)
    for i in range(17):
        x = -1.36+i*.17
        box(r, "szczebel", x, .54, .05, .03, .86, .03, WALNUT)
    for i in range(3):
        x = -.965+i*.965
        for y in (1.35, 1.7):
            box(r, "krata", x, y, .05, .84, .03, .03, WALNUT)
        for dx in (-.21, .21):
            box(r, "krata", x+dx, 1.52, .05, .03, .96, .03, WALNUT)
        rod(r, "wieszak", (x, 2.98, .22), (x, 2.0, .22), .01, INK, 4)
        lantern(r, x, 2.6, .24, .17, (AMBER, GREEN, AMBER)[i])
        lantern(r, x, 2.12, .24, .14, (CREAM, AMBER, CREAM)[i])
        beam(r, "ramie", (x, 2.98, .02), (x, 2.98, .28), .05, .05, WALNUT)
        for q in range(3):
            blanket(r, "zyczenie", [[(x-.24+q*.2, 1.0, .165), (x-.1+q*.2, 1.0, .165)], [(x-.24+q*.2, .55-.1*(q % 2), .18), (x-.1+q*.2, .55-.1*(q % 2), .18)]], (CREAM, GOLD, OLIVE)[(q+i) % 3], .008)


@model(9000)
def run6_wall_parts(r):
    # Tablica protez: ramiona i dłonie na hakach, szuflady, oscyloskop.
    box(r, "tablica", 0, 1.95, .02, 2.96, 2.3, .04, OLIVE)
    for x in (-1.45, 1.45):
        box(r, "rama", x, 1.55, .06, .08, 3.1, .12, INK)
    box(r, "rama", 0, 3.06, .06, 2.98, .08, .12, INK)
    box(r, "lampa", 0, 2.98, .14, 2.6, .04, .08, VIOLET)
    for i in range(6):
        x = -1.2+i*.48
        m = (CREAM, STEEL, GOLD)[i % 3]
        rod(r, "hak", (x, 2.82, .02), (x, 2.82, .16), .015, STEEL, 5)
        rod(r, "bark", (x, 2.76, .15), (x+.02, 2.36, .15), .075, m, 9)
        rod(r, "staw", (x+.02, 2.34, .08), (x+.02, 2.34, .22), .07, INK, 9)
        rod(r, "przedramie", (x+.02, 2.32, .15), (x-.02, 1.95, .17), .058, m, 9)
        box(r, "dlon", x-.02, 1.87, .17, .11, .13, .05, INK, .01)
        for q in range(4):
            rod(r, "palec", (x-.065+q*.03, 1.82, .17), (x-.07+q*.034, 1.68+.02*(q in (0, 3)), .19), .012, m, 5)
        box(r, "dioda", x, 2.6, .225, .03, .1, .01, BLUE if i % 2 else VIOLET)
    box(r, "blat", 0, 1.06, .2, 2.88, .07, .38, WALNUT)
    for i in range(6):
        for q in range(3):
            box(r, "szuflada", -1.2+i*.48, .2+q*.29, .18, .45, .26, .34, (NAVY, OLIVE, SAND)[(i*2+q) % 3], .008)
            box(r, "uchwyt", -1.2+i*.48, .24+q*.29, .357, .16, .03, .02, STEEL)
    box(r, "oscyloskop", .8, 1.3, .2, .56, .4, .3, SAND, .015)
    box(r, "ekran", .72, 1.32, .356, .32, .26, .012, GREEN)
    for q in range(3):
        rod(r, "kabel", (-1.0+q*.3, 1.1, .2), (-.85+q*.3, 1.5, .1), .02, (GOLD, NAVY, INK)[q], 6)


@model(7000)
def run6_wall_fish(r):
    # Ściana rybiarza: akwarium, skrzynie z lodem i rybami, waga.
    box(r, "kafle", 0, 1.55, .02, 2.96, 3.1, .04, CREAM)
    for y in (.95, 2.2, 2.75):
        box(r, "fuga", 0, y, .043, 2.96, .06, .012, NAVY)
    box(r, "stelaz", 0, .06, .19, 2.9, .12, .36, INK)
    for i in range(3):
        x = -.97+i*.97
        box(r, "skrzynia", x, .46, .19, .9, .66, .34, NAVY if i % 2 else STEEL, .015)
        box(r, "lod", x, .82, .19, .84, .1, .3, CREAM, .02)
        for q in range(3):
            y, a = .9+.02*q, -.28+q*.28
            form(r, "ryba", x+a, .19, [(y, .02, .1, 0), (y+.03, .055, .14, 0), (y+.06, .02, .1, 0)], (GOLD, NAVY, OLIVE)[(q+i) % 3], 8)
    box(r, "akwarium", 0, 1.62, .2, 2.7, .86, .34, GLASS)
    box(r, "woda", 0, 1.56, .19, 2.62, .7, .28, BLUE)
    for y in (1.17, 2.06):
        box(r, "obejma", 0, y, .2, 2.78, .07, .38, INK)
    for i in range(6):
        x, y = -1.1+i*.44, 1.4+.12*(i*3 % 4)
        loft(r, "rybka", [[(x+d, y+q*sin(tau*k/7), .35+q*.3*cos(tau*k/7)) for k in range(7)] for d, q in ((-.14, .05), (-.08, .015), (0, .07), (.1, .05), (.15, .01))], GOLD if i % 2 else CREAM)
    rod(r, "drazek", (-1.3, 2.95, .2), (1.3, 2.95, .2), .025, STEEL, 6)
    for i in range(8):
        x = -1.15+i*.33
        rod(r, "hak", (x, 2.95, .2), (x, 2.8, .2), .01, STEEL, 4)
        loft(r, "suszona", [[(x+q*cos(tau*k/6), y, .2+q*.3*sin(tau*k/6)) for k in range(6)] for y, q in ((2.82, .015), (2.72, .05), (2.5, .06), (2.34, .015), (2.24, .05))], (SAND, GOLD, NAVY)[i % 3])


@model(7000)
def run6_wall_tea(r):
    # Regał herbaciany z okrągłym oknem: puszki, czajniczki, zwój z pędzlem.
    box(r, "tyl", 0, 1.55, .02, 2.96, 3.1, .04, SAND)
    for x in (-1.45, -.62, .62, 1.45):
        box(r, "slup", x, 1.55, .16, .07, 3.1, .3, WALNUT)
    for y in (.05, 3.05):
        box(r, "belka", 0, y, .16, 2.98, .1, .32, WALNUT)
    rng = random.Random(11)
    for s in SIDES:
        for q in range(6):
            y = .12+q*.49
            box(r, "polka", s*1.035, y, .16, .78, .04, .29, WALNUT)
            for i in range(4):
                x, h = s*1.035-.28+i*.185, rng.uniform(.18, .32)
                if (i+q) % 4 == 3:
                    form(r, "czajniczek", x, .17, [(y+.02, .05, .05, 0), (y+.09, .085, .085, 0), (y+.16, .05, .05, 0), (y+.2, .015, .015, 0)], (CREAM, NAVY)[q % 2], 9)
                else:
                    drum(r, "puszka", x, .17, y+.02, y+.02+h, .07, (OLIVE, GOLD, NAVY, CREAM)[rng.randrange(4)], 9)
    disc(r, 0, 1.9, .06, .56, .04, AMBER, 28)
    wire(r, ringpts(0, 1.9, .1, .57, "z", 28), .045, WALNUT, 7)
    for a in (-.28, 0, .28):
        box(r, "szpros", a, 1.9, .1, .03, 2*sqrt(.56**2-a*a), .03, WALNUT)
    box(r, "komoda", 0, .5, .18, 1.16, .9, .32, WALNUT, .015)
    for i in range(3):
        for q in range(3):
            box(r, "szuflada", -.36+i*.36, .24+q*.27, .345, .32, .23, .02, OLIVE if (i+q) % 2 else SAND)
            box(r, "galka", -.36+i*.36, .24+q*.27, .362, .035, .035, .02, COPPER)
    form(r, "samowar", 0, .2, [(.95, .1, .1, 0), (1.05, .15, .15, 0), (1.2, .13, .13, 0), (1.27, .05, .05, 0)], COPPER, 12)


if __name__ == "__main__":
    main("run6")
