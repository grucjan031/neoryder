"""run23 „Złoty Sum”: lampion-ryba nad bazarem i cztery moduły ścian straganiarzy (3 × 3,1 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run23_bazar.py -- [--only run23_catfish] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
GOLD, VIOLET_C, NAVY, OLIVE, CREAM = "mat_bio_petal_gold", "mat_bio_petal", "mat_mtr_navy", "mat_brk_olive", "mat_bio_white"
SCRAP, SAND = "mat_run23_scrap", "mat_brk_sand"


@model(16000, (.35, .15, 1))
def run23_catfish(r):
    # Złoty Sum 6 × 1,8 × 1,9 m: lampion z żeber i papieru, łuski-monety, wąsy, płetwy. Spód y = 0, głowa ku +X.
    prof = [(-2.35, .1, .16, .95), (-1.9, .18, .32, .92), (-1.2, .36, .55, .88), (-.3, .55, .74, .86), (.6, .68, .8, .86), (1.4, .72, .74, .84), (2.0, .62, .56, .8), (2.5, .36, .3, .76), (2.62, .06, .06, .76)]
    n = 16
    rings = [[(x, cy+h*sin(tau*i/n), w*cos(tau*i/n)) for i in range(n)] for x, w, h, cy in prof]
    loft(r, "cialo", rings, GOLD)
    for x, w, h, cy in prof[1:-1]:
        wire(r, [(x, cy+(h+.02)*sin(tau*i/20), (w+.02)*cos(tau*i/20)) for i in range(21)], .025, INK, 5)
    # Łuski-monety na bokach i pas światła wzdłuż ciała.
    for s in SIDES:
        for i in range(9):
            for j in range(3):
                x = -1.35+i*.32+(j % 2)*.16
                k = next(a for a in range(len(prof)-1) if prof[a][0] <= x <= prof[a+1][0])
                t = (x-prof[k][0])/(prof[k+1][0]-prof[k][0])
                w, h, cy = (prof[k][q]+(prof[k+1][q]-prof[k][q])*t for q in (1, 2, 3))
                a = -.1+j*.42
                y, z = cy+h*sin(a), s*w*cos(a)
                rod(r, "moneta", (x, y, z*.98), (x, y+.02*sin(a), z+s*.05), .13, AMBER if (i+j) % 3 == 0 else BRASS, 9)
        wire(r, [(p[0], p[3]-p[2]*.45, s*(p[1]*.9+.015)) for p in prof[1:-1]], .03, AMBER, 6)
        form(r, "oko", 2.12, s*.5, [(.98, .03, .03, 0), (1.05, .15, .12, 0), (1.18, .15, .12, 0), (1.26, .03, .03, 0)], CREAM, 10)
        rod(r, "zrenica", (2.17, 1.11, s*.58), (2.19, 1.11, s*.64), .07, INK, 8)
        # Wąsy i płetwy piersiowe.
        wire(r, [(2.5, .7, s*.2), (2.85, .55, s*.5), (2.9, .28, s*.75), (2.65, .06, s*.85)], .03, VIOLET_C, 6)
        wire(r, [(2.5, .82, s*.18), (2.95, .95, s*.4), (3.05, .75, s*.62)], .025, VIOLET_C, 6)
        blanket(r, "pletwa", [[(1.3-.12*q, .55-.3*t-.05*q, s*(.6+.55*t)) for q in range(5)] for t in (0, .5, 1)], VIOLET_C, .02)
    # Płetwa grzbietowa i ogon z rozpiętego płótna.
    blanket(r, "grzbiet", [[(-1.2+i*.32, 1.4+.18*sin(pi*i/8)+t*(.35+.12*(i % 2)), 0) for i in range(9)] for t in (0, 1)], VIOLET_C, .025)
    blanket(r, "ogon", [[(-2.2-.75*t, .95+(i-3)*(.09+.24*t), .05*sin(i*2+t)) for i in range(7)] for t in (0, .5, 1)], VIOLET_C, .025)
    for i in range(7):
        rod(r, "promien", (-2.2, .95+(i-3)*.09, 0), (-2.95, .95+(i-3)*.33, .03*sin(i)), .018, INK, 5)
    for x in (-1.4, 1.2):
        rod(r, "ucho", (x, 1.4, 0), (x, 1.92, 0), .025, STEEL, 6)


def crate(r, x, y, z, w, h, d, mat, lamp=None):
    box(r, "skrzynka", x, y+h/2, z, w, h, d, mat, .01)
    for k in (.22, .78):
        box(r, "listwa", x, y+h*k, z+d/2+.006, w*.96, .035, .012, INK)
    if lamp:
        box(r, "etykieta", x, y+h/2, z+d/2+.014, w*.3, h*.24, .012, lamp)


@model(7000)
def run23_wall_jars(r):
    # Regał zielarza: słoje z poświatą, wagi, szufladki.
    for x in (-1.46, 0, 1.46):
        box(r, "bok", x, 1.55, .17, .07, 3.1, .32, WALNUT)
    box(r, "plecy", 0, 1.55, .015, 2.95, 3.1, .03, NAVY)
    box(r, "gzyms", 0, 3.04, .19, 3, .12, .36, WALNUT)
    box(r, "lampa", 0, 2.95, .3, 2.7, .035, .05, AMBER)
    for i in range(2):
        for j in range(5):
            for q in range(2):
                x = -1.18+i*1.46+j*.225
                box(r, "szuflada", x, .3+q*.34, .33, .205, .3, .03, SAND if (i+j+q) % 3 else OLIVE, .008)
                box(r, "galka", x, .3+q*.34, .352, .04, .04, .02, BRASS)
    for y in (.86, 1.52, 2.18):
        box(r, "polka", 0, y, .17, 2.9, .05, .32, WALNUT)
    rng = random.Random(5)
    for y in (.885, 1.545, 2.205):
        for i in range(11):
            x = -1.3+i*.26
            if abs(x) < .1:
                continue
            h, q = rng.uniform(.26, .46), rng.uniform(.075, .1)
            glow = (None, GREEN, None, AMBER, None, VIOLET, None)[rng.randrange(7)]
            form(r, "sloj", x, .17, [(y, q, q, 0), (y+h*.75, q, q, 0), (y+h*.86, q*.7, q*.7, 0), (y+h*.9, q*.7, q*.7, 0)], glow or (GLASS, CREAM, OLIVE, GOLD)[i % 4], 8)
            drum(r, "korek", x, .17, y+h*.9, y+h, q*.75, WALNUT, 8)


@model(6000)
def run23_wall_cloth(r):
    # Ściana kobierców: drążek, trzy tkaniny z frędzlami, rulony w skrzyni.
    rod(r, "drazek", (-1.45, 2.98, .16), (1.45, 2.98, .16), .035, BRASS, 8)
    for x in (-1.4, 1.4):
        beam(r, "wspornik", (x, 2.98, 0), (x, 2.98, .18), .05, .05, INK)
    for i, (x, w, low, mats) in enumerate(((-.95, .9, .75, (NAVY, GOLD, NAVY)), (.02, .88, .95, (VIOLET_C, CREAM, VIOLET_C)), (.98, .88, .6, (OLIVE, SAND, OLIVE)))):
        hs = [2.95, 2.95-(2.95-low)*.3, 2.95-(2.95-low)*.7, low]
        for q in range(3):
            rows = [[(x-w/2+w*c/8, hs[q]+(hs[q+1]-hs[q])*t, .13+.028*sin(c*1.6+i)+.01*q) for c in range(9)] for t in (0, 1)]
            blanket(r, "kobierzec", rows, mats[q], .02)
        for q in (1, 2):
            for c in range(4):
                rod(r, "wzor", (x-w*.36+c*w*.24, hs[q]+.0, .165), (x-w*.36+c*w*.24, hs[q], .185), .055, BRASS if q == 1 else INK, 4)
        for c in range(9):
            rod(r, "fredzel", (x-w/2+.03+c*(w-.06)/8, low, .14), (x-w/2+.03+c*(w-.06)/8, low-.12, .14), .008, GOLD, 4)
    box(r, "skrzynia", 0, .22, .2, 2.6, .44, .38, WALNUT, .015)
    for i in range(9):
        x = -1.12+i*.28
        rod(r, "rulon", (x, .3, .2), (x+.05*sin(i*2), .52+.1*(i % 3), .2), .09, (GOLD, NAVY, VIOLET_C, OLIVE, SAND)[i % 5], 8)


@model(8000)
def run23_wall_radio(r):
    # Ściana radiowca: stare odbiorniki, ekrany z szumem, kable i anteny.
    box(r, "plyta", 0, 1.6, .02, 2.96, 3.0, .04, SCRAP)
    for x in (-1.45, 1.45):
        box(r, "slup", x, 1.55, .06, .08, 3.1, .12, INK)
    rng = random.Random(9)
    y = .1
    for row, h in enumerate((.62, .5, .56, .44, .5)):
        x = -1.36
        while x < 1.1:
            w = rng.uniform(.42, .78)
            w = min(w, 1.38-x)
            m = (NAVY, SAND, OLIVE, STEEL, WALNUT)[rng.randrange(5)]
            box(r, "aparat", x+w/2, y+h/2, .16, w-.03, h-.04, .26, m, .015)
            k = rng.randrange(3)
            if k == 0:
                box(r, "ekran", x+w*.4, y+h*.52, .296, w*.56, h*.56, .012, (GREEN, AMBER, BLUE, VIOLET)[rng.randrange(4)])
                for q in range(3):
                    box(r, "galka", x+w*.84, y+h*(.28+.22*q), .3, .045, .045, .03, INK)
            elif k == 1:
                for c in range(2):
                    disc(r, x+w*(.28+.44*c), y+h*.5, .295, min(w*.2, h*.36), .02, INK, 12)
                    disc(r, x+w*(.28+.44*c), y+h*.5, .31, min(w*.07, h*.13), .02, BRASS, 8)
            else:
                for q in range(5):
                    box(r, "zebro", x+w*.5, y+h*(.2+.15*q), .295, w*.7, .025, .012, INK)
                box(r, "dioda", x+w*.82, y+h*.84, .3, .04, .03, .015, AMBER)
            x += w
        y += h
        box(r, "deska", 0, y-.01, .16, 2.86, .04, .28, WALNUT)
    for i in range(5):
        x = -1.1+i*.52
        wire(r, [(x, 2.72, .3), (x+.18, 2.2-.2*(i % 2), .34), (x-.12, 1.5, .33), (x+.1, .9, .31)], .016, (INK, GOLD, INK, NAVY, INK)[i], 5)
    for s in SIDES:
        rod(r, "antena", (s*.2, 2.72, .16), (s*.55, 3.08, .16), .012, STEEL, 5)


@model(6000)
def run23_wall_shrine(r):
    # Kapliczka bazaru: daszek, mały złoty sum, świece i wstążki z życzeniami.
    box(r, "tlo", 0, 1.5, .02, 2.4, 2.9, .04, NAVY)
    for s in SIDES:
        box(r, "slup", s*1.2, 1.4, .14, .12, 2.8, .24, WALNUT)
        beam(r, "dach", (0, 3.06, .17), (s*1.48, 2.76, .17), .32, .07, WALNUT)
        beam(r, "kalenica", (0, 3.09, .33), (s*1.48, 2.79, .33), .03, .05, BRASS)
    box(r, "oltarz", 0, .42, .19, 2.2, .84, .34, WALNUT, .015)
    box(r, "blat", 0, .87, .19, 2.36, .06, .38, BRASS)
    disc(r, 0, 1.95, .05, .62, .03, BRASS, 28)
    wire(r, ringpts(0, 1.95, .08, .62, "z", 28), .03, AMBER, 6)
    pts = [(-.42+.84*i/10, 1.95+.12*sin(i*.62), .14) for i in range(11)]
    loft(r, "sum", [[(x, y+q*sin(tau*k/8), z+q*.5*cos(tau*k/8)) for k in range(8)] for (x, y, z), q in zip(pts, (.02, .06, .1, .13, .15, .16, .15, .14, .12, .09, .03))], GOLD)
    blanket(r, "ogon", [[(-.42-.2*t, 1.95+(i-2)*(.03+.07*t), .14) for i in range(5)] for t in (0, 1)], VIOLET_C, .012)
    for i in range(9):
        x = -.92+i*.23
        h = .1+.06*((i*5) % 4)
        drum(r, "swieca", x, .24, .9, .9+h, .035, CREAM, 7)
        form(r, "plomien", x, .24, [(.9+h, .008, .008, 0), (.94+h, .022, .022, 0), (1.0+h, .003, .003, 0)], AMBER, 6)
    for i in range(12):
        x = -1.05+i*.19
        if abs(x) > .7:
            blanket(r, "wstazka", [[(x+u*.05, 2.7, .1), (x+u*.05+.02*sin(i), 2.3, .12), (x+u*.05-.02*sin(i), 1.75+.12*(i % 3), .1)] for u in (-1, 1)], (VIOLET_C, GOLD, CREAM, OLIVE)[i % 4], .008)
    rod(r, "gong", (0, 1.28, .12), (0, 1.28, .15), .01, INK, 5)


if __name__ == "__main__":
    main("run23")
