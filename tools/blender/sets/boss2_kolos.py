"""boss2 „Cmentarz Kolosa”: głowa i dłoń pierwszego mecha, chwytak magnetyczny z autem, brama z żeber, neon i sterówka dźwigu.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/boss2_kolos.py -- [--only boss2_head] [--no-preview]
"""
import random
import sys
from math import degrees
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, INK, STEEL, RUST = "mat_vlt_brass", "mat_mtr_black", "mat_mtr_steel", "mat_rust"
CREAM, NAVY, SAND, OLIVE, PLUM = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet"


@model(12000, (.35, .15, 1))
def boss2_head(r):
    # Głowa kolosa wbita w złom: 9 m szerokości, 8 m wysokości, jedno oko jeszcze świeci; twarz ku +Z.
    n = 14
    rows = [(0, 3.4, 3.0), (1.2, 3.8, 3.3), (3.0, 4.1, 3.5), (4.8, 3.9, 3.4), (6.3, 3.1, 2.8), (7.3, 1.7, 1.6), (7.7, .3, .3)]
    loft(r, "czaszka", [[(a*cos(tau*i/n), y, b*sin(tau*i/n)-.3) for i in range(n)] for y, a, b in rows], OLIVE)
    # Płyta twarzy, szczęka i kratownica ust.
    prism(r, "twarz", [(-2.7, 1.6), (-3.0, 4.6), (-1.9, 5.9), (1.9, 5.9), (3.0, 4.6), (2.7, 1.6), (1.5, .6), (-1.5, .6)], "z", 2.7, 3.45, STEEL)
    prism(r, "czolo", [(-3.1, 4.7), (-2.0, 6.3), (2.0, 6.3), (3.1, 4.7), (1.0, 5.1), (0, 4.5), (-1.0, 5.1)], "z", 3.2, 3.95, RUST)
    for s in SIDES:
        rod(r, "oczodol", (s*1.45, 4.05, 3.3), (s*1.45, 4.05, 3.62), .82, INK, 18)
        rod(r, "soczewka", (s*1.45, 4.05, 3.6), (s*1.45, 4.05, 3.68), .56, AMBER if s < 0 else NAVY, 18)
        wire(r, ringpts(s*1.45, 4.05, 3.66, .72, "z", 20), .09, BRASS, 6)
        rod(r, "ucho", (s*3.7, 3.6, -.3), (s*4.5, 3.6, -.3), 1.15, NAVY, 16)
        rod(r, "ucho", (s*4.4, 3.6, -.3), (s*4.65, 3.6, -.3), .6, BRASS, 14)
        wire(r, [(s*2.4, 6.4, -.5), (s*3.1, 8.0, -.9), (s*3.0, 9.4, -1.6)], .16, STEEL, 7)
        box(r, "szczeka", s*2.35, 1.3, 2.9, .7, 1.8, 1.3, RUST, .08)
    for i in range(7):
        box(r, "zab", -1.5+i*.5, 1.65, 3.55, .28, 1.3, .3, INK, .03)
    prism(r, "nos", [(-.4, 2.6), (0, 3.9), (.4, 2.6)], "z", 3.4, 3.95, STEEL)
    wire(r, [(1.45, 4.0, 3.7), (1.7, 3.0, 3.75), (1.5, 1.8, 3.8), (1.9, .4, 3.7)], .05, BRASS, 5)
    wire(r, [(1.35, 3.9, 3.7), (1.2, 2.9, 3.85), (1.35, 1.0, 3.8)], .04, PLUM, 5)
    for a, b in (((-2.2, 5.6, 3.5), (-1.3, 4.9, 4.0)), ((.6, 6.1, 3.97), (1.6, 5.2, 3.97))):
        beam(r, "rysa", a, b, .1, .05, INK)
    rng = random.Random(2)
    for i in range(12):
        a = tau*i/12
        chunk(r, "zlom", (4.2*cos(a), .25, 3.6*sin(a)-.2), (rng.uniform(.6, 1.4), rng.uniform(.3, .7), rng.uniform(.5, 1.2)), (rng.uniform(-25, 25), rng.uniform(0, 180), rng.uniform(-25, 25)), (RUST, NAVY, STEEL, SAND)[i % 4])


@model(9000, (.4, .3, 1))
def boss2_hand(r):
    # Dłoń kolosa wystająca z gruzu, 6,5 m; w palcach wrak.
    form(r, "przedramie", 0, 0, [(0, 1.1, 1.0, 0), (1.6, .95, .85, 0), (2.0, 1.2, .8, 0)], RUST, 12)
    wire(r, ringpts(0, 1.7, 0, 1.12, "y", 20), .14, BRASS, 6)
    prism(r, "dlon", [(-1.3, 2.0), (-1.55, 3.6), (1.55, 3.6), (1.3, 2.0)], "z", -.45, .45, OLIVE)
    def finger(pts, q):
        for k, (a, b) in enumerate(zip(pts, pts[1:])):
            rod(r, "palec", a, b, q*(1-.12*k), STEEL if k % 2 else OLIVE, 9)
            rod(r, "staw", (a[0]-q*1.15, a[1], a[2]), (a[0]+q*1.15, a[1], a[2]), q*1.05, INK, 10)
    for i in range(4):
        x = -1.2+i*.8
        finger([(x, 3.6, 0), (x*1.1, 4.8, .35+.1*i), (x*1.1, 5.6, 1.2), (x*1.02, 5.5, 2.1)], .3)
    finger([(1.5, 2.7, .1), (2.3, 3.4, .8), (2.0, 4.1, 1.7)], .34)
    chunk(r, "wrak", (.1, 4.35, 1.75), (2.6, .7, 1.4), (12, 8, -9), NAVY)
    chunk(r, "kabina", (.1, 4.85, 1.7), (1.4, .5, 1.2), (12, 8, -9), INK)
    for s in SIDES:
        rod(r, "kolo", (s*.85, 4.0-s*.12, 2.35), (s*.85, 4.0-s*.12, 2.6), .32, INK, 12)
    for i in range(4):
        wire(r, [(-.6+.4*i, 2.1, .5), (-.7+.45*i, 1.2, .95), (-.6+.4*i, .2, .95)], .06, (BRASS, PLUM, NAVY, BRASS)[i], 5)


@model(5000)
def boss2_magnet(r):
    # Elektromagnes ⌀ 2,6 m; y = 0 to zaczep liny, spód −1,55.
    rod(r, "lina", (0, 0, 0), (0, 14, 0), .05, INK, 6)
    drum(r, "talerz", 0, 0, -1.55, -1.0, 1.3, HIVIS, 24)
    drum(r, "rdzen", 0, 0, -1.6, -1.5, 1.05, INK, 24)
    drum(r, "gora", 0, 0, -1.0, -.75, .7, STEEL, 18)
    wire(r, ringpts(0, -1.28, 0, 1.33, "y", 28), .05, AMBER, 6)
    for i in range(4):
        a = tau*i/4+.4
        rod(r, "lancuch", (1.0*cos(a), -1.0, 1.0*sin(a)), (0, 0, 0), .045, STEEL, 6)
    form(r, "hak", 0, 0, [(-.15, .15, .15, 0), (.1, .22, .22, 0), (.35, .08, .08, 0)], BRASS, 10)


@model(4000, (.6, .4, 1))
def boss2_wreck(r):
    # Prasowany wrak pod magnesem: środek bryły w (0;0;0), 3,6 × 1,5 × 1,9 m.
    chunk(r, "nadwozie", (0, -.2, 0), (3.6, .75, 1.8), (0, 0, 3), OLIVE)
    loft(r, "kabina", [[(-1.0, .15, z), (.9, .15, z), (.55, .72, z*.85), (-.65, .68, z*.85)] for z in (-.82, .82)], INK)
    for x in (-1.15, 1.15):
        for s in SIDES:
            rod(r, "kolo", (x, -.45, s*.72), (x, -.45, s*.95), .34, INK, 12)
            rod(r, "felga", (x, -.45, s*.95), (x, -.45, s*.965), .18, STEEL, 10)
    for s in SIDES:
        box(r, "lampa", 1.8, -.1, s*.6, .06, .16, .3, AMBER)
        beam(r, "pas", (-1.7, -.02, s*.915), (1.7, .08, s*.915), .1, .02, BRASS)
    chunk(r, "maska", (1.25, .22, .1), (1.0, .05, 1.5), (0, 6, 16), SAND)


@model(9000, (.3, .2, 1))
def boss2_ribs(r):
    # Klatka żeber kolosa: trzy pary łuków nad dokiem, 15 m szerokości, 9 m wysokości, 6 m głębokości.
    for k, z in enumerate((-2.6, 0, 2.6)):
        for s in SIDES:
            pts = [(s*7.4*cos(pi*i/18)*(1 if i < 8 else .98), 9*sin(pi*i/18)**.85, z+.25*sin(i*.7+k)) for i in range(9 if (k, s) == (2, 1) else 10)]
            wire(r, pts, .34-.03*k, (STEEL, OLIVE, STEEL)[k], 8)
            for i in (2, 5, 7):
                p = pts[i]
                wire(r, ringpts(p[0], p[1], p[2], .42, "x", 10), .08, BRASS, 5)
            box(r, "stopa", s*7.4, .3, z, 1.2, .6, 1.2, RUST, .06)
    for i in range(7):
        z = -3.3+i*1.1
        chunk(r, "krag", (0, 9.05, z), (1.1, .75, .7), (6*(i % 3-1), 0, 5*(i % 2)), INK if i % 2 else RUST)
        box(r, "lampka", 0, 8.62, z, .3, .1, .2, AMBER)
    for s in SIDES:
        wire(r, [(s*.6, 8.7, 1.5), (s*2.4, 6.9, 1.9), (s*3.6, 7.3, 2.4), (s*5.6, 5.6, 2.7)], .07, PLUM if s > 0 else BRASS, 5)


@model(7000)
def boss2_wall_parts(r):
    # Regał części: zegary, reflektory, kołpaki, tablice.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, RUST)
    for x in (-1.45, 1.45):
        box(r, "bok", x, 1.6, .22, .08, 3.2, .4, STEEL)
    for y in (.1, .9, 1.7, 2.5, 3.16):
        box(r, "polka", 0, y, .22, 2.9, .05, .4, STEEL)
    rng = random.Random(12)
    for v in range(4):
        x = -1.3
        while x < 1.15:
            w, m, y = rng.uniform(.28, .46), (OLIVE, NAVY, SAND, BRASS, PLUM)[rng.randrange(5)], .13+v*.8
            t = rng.randrange(4)
            if t == 0:
                rod(r, "reflektor", (x+w/2, y+.24, .15), (x+w/2, y+.24, .38), .22, INK, 14)
                rod(r, "szklo", (x+w/2, y+.24, .38), (x+w/2, y+.24, .4), .18, AMBER if v in (1, 2) else CREAM, 14)
            elif t == 1:
                box(r, "skrzynka", x+w/2, y+.2, .24, w*.92, .38, .32, m, .02)
                box(r, "etykieta", x+w/2, y+.22, .405, w*.5, .12, .01, CREAM)
            elif t == 2:
                rod(r, "kolpak", (x+w/2, y+.24, .3), (x+w/2, y+.24, .36), .22, STEEL, 14)
                rod(r, "piasta", (x+w/2, y+.24, .36), (x+w/2, y+.24, .4), .07, BRASS, 10)
            else:
                form(r, "kanister", x+w/2, .24, [(y, w*.4, .14, 0), (y+.4, w*.4, .14, 0), (y+.5, .06, .06, 0)], m, 8)
            x += w+.06
    box(r, "swiatlo", 0, 3.08, .4, 2.6, .04, .05, WHITE)


if __name__ == "__main__":
    main("boss2")
