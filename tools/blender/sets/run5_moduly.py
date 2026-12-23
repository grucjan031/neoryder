"""run5 „Ogród Helixy”: moduły ścian przychodni (3 × 3,2 m, tył w z = 0), okrągła ława z lampą i automat z kawą dla zwiedzających.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run5_moduly.py -- [--only run5_mod_aquarium] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
CREAM, NAVY, SAND, OLIVE, PLUM, MINT = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet", "mat_brk_mint"
LEAF, DEEP, LIME = "mat_bio_leaf", "mat_bio_leaf_dark", "mat_bio_leaf_lime"


def frame(r, back, m=BRASS):
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, back)
    for x in (-1.46, 1.46):
        box(r, "rama", x, 1.6, .13, .07, 3.2, .24, m)
    box(r, "rama", 0, 3.16, .13, 2.98, .08, .24, m)


def fish(r, x, y, z, q, m, s=1):
    loft(r, "ryba", [[(x+s*u*q, y+h*q*cos(tau*i/7), z+h*.4*q*sin(tau*i/7)) for i in range(7)] for u, h in ((-.5, .03), (-.2, .24), (.15, .3), (.45, .14), (.55, .03))], m)
    prism(r, "ogon", [(x-s*.45*q, y), (x-s*.85*q, y+.28*q), (x-s*.7*q, y), (x-s*.85*q, y-.28*q)], "z", z-.01, z+.01, m)
    prism(r, "pletwa", [(x-s*.15*q, y+.22*q), (x+s*.15*q, y+.26*q), (x-s*.2*q, y+.5*q)], "z", z-.008, z+.008, m)


@model(12000)
def run5_mod_aquarium(r):
    # Akwarium terapeutyczne: złote ryby, rośliny, dno z kamieni.
    frame(r, WALNUT)
    box(r, "tlo", 0, 1.85, .05, 2.8, 2.0, .02, BLUE)
    box(r, "cokol", 0, .42, .2, 2.86, .82, .36, CREAM, .02)
    box(r, "listwa", 0, .84, .21, 2.9, .04, .4, BRASS)
    box(r, "swiatlo", 0, 2.86, .2, 2.7, .05, .2, WHITE)
    box(r, "pokrywa", 0, 2.98, .2, 2.86, .2, .36, CREAM, .02)
    rng = random.Random(7)
    for i in range(14):
        x = -1.3+i*.2
        form(r, "kamien", x, .2+.05*(i % 2), [(.86, .14, .1, 0), (.95+rng.random()*.08, .1, .07, 0), (1.05, .03, .03, 0)], (SAND, STEEL, PLUM, SAND)[i % 4], 6)
    for i in range(9):
        x, h = -1.25+i*.31+rng.uniform(-.06, .06), rng.uniform(.5, 1.4)
        pts = [(x+.07*sin(k*1.2+i), .9+h*k/5, .14) for k in range(6)]
        for a, b in zip(pts, pts[1:]):
            blanket(r, "wodorost", [[(a[0]-.05, a[1], .13), (a[0]+.05, a[1], .15)], [(b[0]-.035, b[1], .15), (b[0]+.035, b[1], .13)]], (LEAF, DEEP, LIME)[i % 3], .006)
    for i in range(9):
        fish(r, rng.uniform(-1.1, 1.1), 1.25+i*.17, rng.uniform(.16, .3), rng.uniform(.18, .34), ("mat_bio_petal_gold", CREAM, PLUM, "mat_bio_petal_gold")[i % 4], 1 if i % 3 else -1)
    for i in range(10):
        form(r, "babel", .95+.05*sin(i), .22, [(1.0+i*.17, .01, .01, 0), (1.03+i*.17, .03, .03, 0), (1.06+i*.17, .01, .01, 0)], WHITE, 6)
    box(r, "szyba", 0, 1.86, .385, 2.8, 2.0, .015, GLASS)


@model(9000)
def run5_mod_herbarium(r):
    # Zielnik Helixy: ususzone okazy w ramkach i słoje nasion.
    frame(r, NAVY)
    rng = random.Random(3)
    for i in range(3):
        for v in range(2):
            x, y = -.94+i*.94, 1.62+v*1.02
            box(r, "ramka", x, y, .07, .8, .92, .05, BRASS)
            box(r, "karta", x, y, .1, .7, .82, .012, CREAM)
            wire(r, [(x, y-.34, .115), (x+.03, y, .12), (x-.02, y+.28, .115)], .012, OLIVE, 5)
            m = (LEAF, PLUM, "mat_bio_petal_gold", DEEP, LIME, "mat_bio_leaf_blue")[i+3*v]
            for k in range(6):
                s = 1 if k % 2 else -1
                yy = y-.2+k*.09
                q = .22-.022*k
                blanket(r, "lisc", [[(x, yy, .115), (x, yy+.02, .115)], [(x+s*q*.6, yy+.03, .15), (x+s*q*.6, yy+.11, .15)], [(x+s*q, yy+.1, .125), (x+s*q, yy+.11, .125)]], m, .006)
            box(r, "podpis", x, y-.37, .108, .3, .04, .006, INK)
    box(r, "blat", 0, .98, .2, 2.88, .05, .38, WALNUT)
    box(r, "szafka", 0, .48, .18, 2.8, .94, .32, CREAM, .015)
    for i in range(12):
        x, y = -1.16+(i % 6)*.464, .26+(i//6)*.44
        box(r, "szuflada", x, y, .345, .42, .38, .015, SAND if (i+i//6) % 2 else MINT, .01)
        rod(r, "galka", (x, y, .35), (x, y, .385), .025, BRASS, 7)
    for i in range(7):
        x = -1.2+i*.4
        form(r, "sloj", x, .22, [(1.0, .09, .09, 0), (1.18, .09, .09, 0)], (SAND, OLIVE, PLUM, "mat_bio_petal_gold")[i % 4], 9)
        drum(r, "wieczko", x, .22, 1.18, 1.23, .07, BRASS, 9)


@model(9000)
def run5_mod_capsules(r):
    # Biblioteka kapsuł: rzędy podświetlonych fiolek z pasem windy podającej.
    frame(r, CREAM)
    for v in range(7):
        y = .95+v*.31
        box(r, "polka", 0, y, .14, 2.8, .025, .18, BRASS)
        for i in range(18):
            x = -1.3+i*.153
            if abs(x-.42) < .16:
                continue
            m = ((GREEN, LEAF), (AMBER, "mat_bio_petal_gold"), (VIOLET, PLUM), (BLUE, NAVY))[(v+i//5) % 4][(i+v) % 2]
            rod(r, "fiolka", (x, y+.02, .15), (x, y+.2, .15), .045, m, 8)
            rod(r, "korek", (x, y+.2, .15), (x, y+.235, .15), .03, STEEL, 7)
    box(r, "szyna", .42, 1.95, .2, .12, 2.3, .06, STEEL)
    box(r, "winda", .42, 1.75, .26, .34, .3, .16, NAVY, .02)
    box(r, "dioda", .42, 1.8, .345, .2, .05, .01, GREEN)
    prism(r, "pulpit", [(.04, .86), (.42, .78), (.42, .66), (.04, .1)], "x", -1.4, 1.4, MINT)
    for i in range(4):
        box(r, "ekran", -1.0+i*.66, .75, .42, .4, .1, .012, (BLUE, GREEN, AMBER, BLUE)[i])


@model(9000)
def run5_mod_spine(r):
    # Rzeźbiony pień kręgosłupa oplatany pnączem, ławka i podświetlenie.
    frame(r, MINT)
    disc(r, 0, 1.95, .05, .92, .02, CREAM, 36)
    wire(r, ringpts(0, 1.95, .08, .95, "z", 40), .03, BRASS, 6)
    for i in range(13):
        y = .85+i*.17
        x = .13*sin(i*.5)
        q = .2-.007*i
        form(r, "krag", x, .16, [(y-.055, q*.8, .07, 0), (y, q, .1, 0), (y+.055, q*.8, .07, 0)], CREAM if i % 2 else SAND, 10)
        for s in SIDES:
            beam(r, "wyrostek", (x+s*q*.8, y, .15), (x+s*(q+.17-.008*i), y+.05, .13), .05, .04, SAND)
            if 3 < i < 11:
                wire(r, [(x+s*q, y, .16), (x+s*(.5-.02*abs(i-7)), y-.05, .2), (x+s*(.62-.035*abs(i-7)), y-.22, .16)], .022, BRASS, 5)
    for p in (0, pi):
        wire(r, [(.13*sin(k*.25)+.26*sin(k*.45+p), .8+k*.085, .2+.08*cos(k*.45+p)) for k in range(26)], .022, DEEP, 5)
        for k in range(2, 26, 3):
            x, y = .13*sin(k*.25)+.26*sin(k*.45+p), .8+k*.085
            s = 1 if sin(k*.45+p) > 0 else -1
            blanket(r, "lisc", [[(x, y, .24), (x, y+.02, .24)], [(x+s*.1, y+.02, .28), (x+s*.1, y+.09, .28)], [(x+s*.2, y+.03, .24), (x+s*.2, y+.04, .24)]], LEAF if k % 2 else LIME, .007)
    box(r, "lawka", 0, .42, .22, 2.8, .08, .4, WALNUT, .015)
    box(r, "cokol", 0, .2, .18, 2.7, .38, .28, CREAM, .015)
    box(r, "swiatlo", 0, .36, .33, 2.6, .03, .02, GREEN)


@model(9000, (.3, .35, 1))
def run5_bench(r):
    # Falująca ława ⌀ 3 m wokół świecącego grzyba-lampy, 2,5 m wysokości.
    n = 28
    for i in range(n):
        if i % 14 in (0, 1):
            continue
        t, u = tau*i/n, tau*(i+1)/n
        q = 1.2+.12*sin(3*t); w = 1.2+.12*sin(3*u)
        beam(r, "siedzisko", (q*cos(t), .4, q*sin(t)), (w*cos(u), .4, w*sin(u)), .5, .1, MINT if (i//2) % 2 else CREAM)
        beam(r, "cokol", (q*cos(t), .18, q*sin(t)), (w*cos(u), .18, w*sin(u)), .34, .34, WALNUT)
    form(r, "trzon", 0, 0, [(0, .42, .42, 0), (.3, .2, .2, 0), (1.5, .1, .1, 0), (2.0, .16, .16, 0)], CREAM, 14)
    form(r, "kapelusz", 0, 0, [(1.98, .16, .16, 0), (1.9, .85, .85, 0), (2.02, .98, .98, 0), (2.3, .72, .72, 0), (2.48, .3, .3, 0), (2.52, .05, .05, 0)], "mat_bio_petal_gold", 20)
    wire(r, ringpts(0, 1.95, 0, .9, "y", 24), .045, AMBER, 6)
    for i in range(12):
        a = tau*i/12
        beam(r, "blaszka", (.18*cos(a), 1.96, .18*sin(a)), (.82*cos(a), 1.89, .82*sin(a)), .03, .06, AMBER)
    for i in range(9):
        a = tau*i/9+.2
        form(r, "kepka", .5*cos(a), .5*sin(a), [(0, .16, .16, 0), (.14, .2, .2, 0), (.28, .06, .06, 0)], LEAF if i % 2 else DEEP, 7)


if __name__ == "__main__":
    main("run5")
