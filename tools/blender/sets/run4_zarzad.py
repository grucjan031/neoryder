"""run4 „Czarna Góra”: wahadło Kurogane w atrium, model góry na podstawie i pięć modułów ścian biurowych (3 × 3,2 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run4_zarzad.py -- [--only run4_pendulum] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
CREAM, NAVY, SAND, OLIVE, PLUM, LEATHER = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet", "mat_vlt_leather"
LEAF, DEEP, LIME = "mat_bio_leaf", "mat_bio_leaf_dark", "mat_bio_leaf_lime"


@model(9000, (.3, .2, 1))
def run4_pendulum(r):
    # Kula ⌀ 1,9 m na linie; y = 0 to spód iglicy, zaczep na 12,6 m.
    form(r, "iglica", 0, 0, [(0, .01, .01, 0), (.34, .11, .11, 0), (.42, .16, .16, 0)], BRASS, 14)
    form(r, "kula", 0, 0, [(.95*(1-cos(pi*i/14))+.36, max(.05, .95*sin(pi*i/14)), max(.05, .95*sin(pi*i/14)), 0) for i in range(15)], INK, 28)
    for a in range(6):
        t = pi*a/6
        wire(r, [(.965*sin(pi*i/20)*cos(t), 1.31-.965*cos(pi*i/20), .965*sin(pi*i/20)*sin(t)) for i in range(1, 20)], .022, BRASS, 5)
        wire(r, [(-.965*sin(pi*i/20)*cos(t), 1.31-.965*cos(pi*i/20), -.965*sin(pi*i/20)*sin(t)) for i in range(1, 20)], .022, BRASS, 5)
    for y, q in ((1.31, .985), (1.85, .8), (.77, .8)):
        wire(r, ringpts(0, y, 0, q, "y", 36), .035 if q > .9 else .022, BRASS, 6)
    for i in range(16):
        a = tau*i/16
        box(r, "swiatlo", .975*cos(a), 1.31, .975*sin(a), .09, .16, .09, AMBER, .01)
    form(r, "szyjka", 0, 0, [(2.2, .3, .3, 0), (2.4, .14, .14, 0), (2.7, .07, .07, 0)], BRASS, 14)
    rod(r, "lina", (0, 2.7, 0), (0, 12.5, 0), .028, STEEL, 8)
    drum(r, "zaczep", 0, 0, 12.4, 12.62, .5, BRASS, 18)


@model(9000, (.3, .5, 1))
def run4_dial(r):
    # Tarcza wahadła ⌀ 5 m w posadzce z niskim obrzeżem 0,42 m i kołkami; w środku czarna góra 0,5 m.
    drum(r, "misa", 0, 0, 0, .05, 2.45, INK, 40)
    for a, b, q in ((.05, .42, 2.5),):
        for i in range(24):
            t, u = tau*i/24, tau*(i+1)/24
            beam(r, "obrzeze", (q*cos(t), .21, q*sin(t)), (q*cos(u), .21, q*sin(u)), .22, .42, WALNUT)
            beam(r, "listwa", (q*cos(t), .43, q*sin(t)), (q*cos(u), .43, q*sin(u)), .26, .04, BRASS)
    for i in range(48):
        a = tau*i/48
        rod(r, "kolek", (2.05*cos(a), .05, 2.05*sin(a)), (2.05*cos(a), .2, 2.05*sin(a)), .025, BRASS if i % 4 else AMBER, 6)
    for i in range(12):
        a = tau*i/12
        beam(r, "promien", (.75*cos(a), .058, .75*sin(a)), ((1.9 if i % 3 == 0 else 1.5)*cos(a), .058, (1.9 if i % 3 == 0 else 1.5)*sin(a)), .06, .02, BRASS)
    for q in (.7, 1.45, 2.3):
        wire(r, ringpts(0, .06, 0, q, "y", 40), .022, BRASS if q != 2.3 else AMBER, 5)
    rng = random.Random(8)
    for k, (rad, h) in enumerate(((.62, .22), (.42, .36), (.22, .5))):
        pts = [(rad*(.8+.35*rng.random())*cos(tau*i/9+k), rad*(.8+.35*rng.random())*sin(tau*i/9+k)) for i in range(9)]
        loft(r, "gora", [[(x, .05, z) for x, z in pts], [(x*.25+.02*k, h, z*.25) for x, z in pts]], INK if k < 2 else STEEL)


@model(8000)
def run4_wall_trophy(r):
    # Gablota pierwszych wyrobów: trzy złote karabiny i pistolety za szkłem.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, WALNUT)
    box(r, "wneka", 0, 1.85, .06, 2.6, 1.9, .04, INK)
    for y in (.88, 2.84):
        box(r, "rama", 0, y, .15, 2.8, .08, .26, BRASS)
    for x in (-1.36, 1.36):
        box(r, "rama", x, 1.86, .15, .08, 2.04, .26, BRASS)
    box(r, "swiatlo", 0, 2.77, .17, 2.6, .05, .12, WHITE)
    for i, (y, s) in enumerate(((2.45, 1), (1.98, -1), (1.5, 1))):
        def b(x, dy, w, h, m, d=.07):
            box(r, "karabin", s*x, y+dy, .14, w, h, d, m, .008)
        b(-.75, -.05, .5, .17, WALNUT)
        b(-.2, 0, .7, .16, BRASS)
        b(.45, .02, .6, .09, STEEL)
        b(.95, .03, .5, .05, BRASS, .05)
        b(-.1, .13, .42, .07, INK)
        b(-.32, -.17, .1, .24, INK)
        b(.05, -.2, .13, .3, BRASS)
        box(r, "tabliczka", 0, y-.36 if i == 2 else y-.24, .09, .5, .06, .02, CREAM)
    box(r, "szyba", 0, 1.86, .27, 2.62, 1.88, .015, GLASS)
    for i in range(4):
        x = -1.03+i*.69
        box(r, "szafka", x, .45, .16, .66, .8, .28, WALNUT, .01)
        box(r, "uchwyt", x, .74, .31, .3, .03, .02, BRASS)
    for i in range(9):
        box(r, "zlobek", -1.2+i*.3, 3.03, .06, .06, .26, .05, BRASS)


@model(6000)
def run4_wall_relief(r):
    # Mosiężna góra w promieniach słońca, podświetlona od dołu.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    disc(r, .1, 2.2, .045, .55, .04, AMBER, 32)
    for i in range(15):
        a = pi*(i+.2)/14.4
        beam(r, "promien", (.1+.68*cos(a), 2.2+.68*sin(a), .055), (.1+(1.0+.3*(i % 2))*cos(a), 2.2+(.78+.12*(i % 2))*sin(a), .055), .05, .025, BRASS)
    for k, (pts, m) in enumerate((
        (((-1.45, .7), (-.95, 1.55), (-.55, 1.2), (.1, 2.35), (.55, 1.7), (.85, 1.95), (1.45, 1.0), (1.45, .7)), STEEL),
        (((-1.45, .7), (-1.1, 1.05), (-.5, .95), (0, 1.6), (.5, 1.1), (1.0, 1.4), (1.45, .9), (1.45, .7)), BRASS))):
        prism(r, "gora", [(x, y) for x, y in pts], "z", .05+.05*k, .1+.06*k, m)
    prism(r, "snieg", [(-.17, 1.9), (.1, 2.36), (.38, 1.94), (.2, 2.02), (.1, 1.9), (0, 2.03)], "z", .1, .125, CREAM)
    for i in range(4):
        pts = [(-1.4+.14*q, .95-.13*i+.035*sin(q*.9+i), .18) for q in range(21)]
        wire(r, pts, .02, (BLUE, BRASS, NAVY, BRASS)[i], 5)
    box(r, "polka", 0, .28, .18, 2.9, .56, .32, WALNUT, .015)
    box(r, "listwa", 0, .57, .2, 2.94, .03, .36, BRASS)
    box(r, "swiatlo", 0, .6, .12, 2.7, .03, .06, AMBER)
    box(r, "gzyms", 0, 3.14, .1, 2.98, .1, .18, BRASS)


@model(14000)
def run4_wall_green(r):
    # Żywa ściana z logo KA w mosiężnym okręgu.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    rng = random.Random(14)
    for i in range(12):
        for v in range(12):
            x, y = -1.32+i*.24+.05*(v % 2), .34+v*.24
            if hypot(x, y-1.75) < .66:
                continue
            q, a = rng.uniform(.13, .21), rng.uniform(0, pi)
            m = (LEAF, DEEP, DEEP, LIME)[rng.randrange(4)]
            for k in range(3):
                t = a+k*pi*.66
                blanket(r, "lisc", [[(x, y, .05), (x+.02, y, .05)], [(x+q*.6*cos(t)-.04, y+q*.6*sin(t), .17), (x+q*.6*cos(t)+.05, y+q*.6*sin(t)+.03, .17)], [(x+q*cos(t), y+q*sin(t)-.03, .13), (x+q*cos(t)+.01, y+q*sin(t)-.03, .13)]], m, .008)
    disc(r, 0, 1.75, .04, .62, .08, NAVY, 32)
    wire(r, ringpts(0, 1.75, .13, .62, "z", 36), .035, BRASS, 6)
    for a, b in (((-.36, 1.4), (-.36, 2.1)), ((-.36, 1.72), (.02, 2.1)), ((-.24, 1.84), (.0, 1.4)), ((.02, 1.4), (.22, 2.1)), ((.22, 2.1), (.42, 1.4)), ((.1, 1.62), (.35, 1.62))):
        beam(r, "logo", (*a, .14), (*b, .14), .075, .04, BRASS)
    box(r, "donica", 0, .16, .2, 2.9, .3, .34, WALNUT, .02)
    for x in (-1.46, 1.46):
        box(r, "rama", x, 1.6, .1, .06, 3.2, .18, BRASS)
    box(r, "rama", 0, 3.16, .1, 2.98, .07, .18, BRASS)
    box(r, "swiatlo", 0, 3.1, .16, 2.7, .04, .08, WHITE)


@model(9000)
def run4_wall_library(r):
    # Archiwum kontraktów: segregatory w trzech barwach, wysuwana drabinka, lampy.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    for x in (-1.45, -.485, .485, 1.45):
        box(r, "bok", x, 1.6, .19, .06, 3.2, .34, WALNUT)
    rng = random.Random(21)
    for v in range(6):
        y = .1+v*.52
        box(r, "polka", 0, y, .19, 2.9, .045, .33, WALNUT)
        for i in range(3):
            x = -1.4+i*.968
            end = x+.88
            m = (NAVY, LEATHER, OLIVE, PLUM, SAND)[(v*2+i) % 5]
            x += .03
            if (v+i) % 5 == 3:
                box(r, "skrzynka", x+.42, y+.18, .2, .6, .3, .26, BRASS, .015)
                box(r, "etykieta", x+.42, y+.2, .335, .24, .1, .01, CREAM)
                continue
            while x < end-.08:
                w, h = rng.uniform(.055, .095), rng.uniform(.33, .43)
                box(r, "segregator", x+w/2, y+.03+h/2, .2, w-.006, h, .26, m if rng.random() < .85 else CREAM)
                box(r, "pasek", x+w/2, y+.03+h*.72, .333, w*.6, .06, .006, BRASS if m != BRASS else INK)
                x += w
    box(r, "gzyms", 0, 3.2, .2, 2.98, .06, .38, BRASS)
    for i in range(3):
        box(r, "lampa", -.968+i*.968, 3.1, .33, .5, .05, .05, AMBER)
    for x in (.62, 1.06):
        rod(r, "drabina", (x, .05, .62), (x, 2.75, .42), .022, BRASS, 6)
    for i in range(8):
        t = (i+.5)/8
        rod(r, "szczebel", (.62, .05+2.7*t, .62-.2*t), (1.06, .05+2.7*t, .62-.2*t), .016, BRASS, 5)
    rod(r, "szyna", (-1.4, 2.72, .4), (1.4, 2.72, .4), .016, BRASS, 6)


@model(8000)
def run4_wall_bar(r):
    # Barek zarządu: podświetlone półki, ekspres, kryształowe karafki.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, WALNUT)
    box(r, "lustro", 0, 1.95, .05, 2.5, 1.7, .03, NAVY)
    rng = random.Random(5)
    for v in range(3):
        y = 1.32+v*.5
        box(r, "polka", 0, y, .15, 2.5, .03, .2, GLASS)
        box(r, "led", 0, y-.025, .06, 2.5, .025, .03, AMBER)
        for i in range(13):
            x = -1.15+i*.19
            m = (BRASS, "mat_pst_glass_brown", "mat_pst_glass_green", PLUM, CREAM)[rng.randrange(5)]
            h = rng.uniform(.2, .3)
            form(r, "butelka", x, .15, [(y+.016, .045, .045, 0), (y+h*.6, .045, .045, 0), (y+h*.75, .016, .016, 0), (y+h, .016, .016, 0)], m, 8)
    box(r, "szafka", 0, .47, .2, 2.88, .9, .36, INK, .015)
    box(r, "blat", 0, .95, .21, 2.94, .06, .42, BRASS)
    for i in range(4):
        box(r, "front", -1.07+i*.713, .48, .386, .68, .78, .015, WALNUT)
        box(r, "uchwyt", -1.07+i*.713, .8, .4, .24, .025, .02, BRASS)
    box(r, "ekspres", -.95, 1.17, .22, .42, .38, .3, STEEL, .03)
    box(r, "panel", -.95, 1.27, .375, .3, .1, .01, GREEN)
    for x in (.35, .62, .89, 1.12):
        form(r, "karafka", x, .24, [(.98, .06, .06, 0), (1.08, .075, .075, 0), (1.16, .03, .03, 0), (1.24, .03, .03, 0)], GLASS if x < .8 else BRASS, 8)
    for x in (-1.42, 1.42):
        box(r, "pilaster", x, 1.6, .12, .1, 3.2, .2, BRASS)
    box(r, "gzyms", 0, 3.08, .16, 2.96, .22, .3, INK, .02)
    box(r, "swiatlo", 0, 3.08, .315, 2.6, .05, .01, WHITE)


if __name__ == "__main__":
    main("run4")
