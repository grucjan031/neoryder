"""Makieta stacji Kamienna w wagonie Tea i mały skład, który po niej krąży (`hubRideView.ts`).
Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_diorama.py
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_school import text
from hideout_tech import (
    REPO, box, slab, rod, beam, drum, disc, wire, loft, form,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

LIGHT = "mat_neon_white"
TOP = .8
# Tor: prostokąt z łukami; te same liczby ma `LOOP` w `hubRideView.ts`.
LOOP = (.78, .31)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_diorama"
model = H.model


def loop(radius_offset=0, n=14):
    """Punkty toru: dwa odcinki proste wzdłuż X i dwa półokręgi."""
    half, r = LOOP; r += radius_offset
    pts = [(half+r*sin(t), r*cos(t)) for t in [pi*i/n for i in range(n+1)]]
    pts += [(-half-r*sin(t), -r*cos(t)) for t in [pi*i/n for i in range(n+1)]]
    return pts+[pts[0]]


def person(r, x, z, y, coat, hat=None):
    form(r, "coat", x, z, [(y, .008, .007, 0), (y+.022, .009, .007, 0), (y+.034, .005, .005, 0)], coat, 8)
    drum(r, "head", x, z, y+.034, y+.047, .0065, PAPER, 8)
    if hat: drum(r, "hat", x, z, y+.045, y+.052, .0078, hat, 8)


@model((2.5, 1.3, .84), 9000)
def home_diorama(r):
    rng = random.Random(17)
    # Kozły i skrzynia z blatem z drzwi wagonu.
    for s in SIDES:
        for k in SIDES: beam(r, "leg", (s*1.12, .02, k*.34), (s*1.0, .72, k*.27), .05, .05, WOOD)
        beam(r, "tie", (s*1.09, .22, -.32), (s*1.09, .22, .32), .035, .05, WOOD)
    slab(r, "tray", 0, .7, 0, 2.5, .1, .84, .02, NAVY); box(r, "board", 0, TOP-.006, 0, 2.44, .016, .78, TILE)
    for s in SIDES: box(r, "rail", 0, .765, s*.418, 2.44, .03, .006, BRASS)
    text(r, "LINIA ZERO · SKALA: NA OKO", -.62, .728, .422, .042, PAPER)
    # Transformator z pokrętłem i skrzynka z zapasowymi ludzikami pod blatem.
    slab(r, "power", .86, .56, .2, .26, .14, .2, .02, DARK); disc(r, .8, .63, .302, .035, .014, BRASS, 14); rod(r, "pilot", (.92, .65, .3), (.92, .65, .312), .012, GREEN, 8)
    wire(r, [(.8, .6, .1), (.6, .55, .05), (.3, .66, .1), (.25, .72, .12)], .01, RUBBER, 5)
    for s in SIDES: beam(r, "hanger", (.86+s*.1, .69, .2), (.86+s*.1, .72, .2), .03, .15, STEEL)
    # Tor na podkładach.
    for off in (-.018, .018): wire(r, [(x, TOP+.018, z) for x, z in loop(off)], .0045, ALLOY, 5)
    pts = loop(0, 14)
    for (x, z), (u, v) in zip(pts, pts[1:]):
        d = max(1, round(((u-x)**2+(v-z)**2)**.5/.05))
        for k in range(d):
            a, b = x+(u-x)*(k+.5)/d, z+(v-z)*(k+.5)/d; n = ((u-x)**2+(v-z)**2)**.5; nx, nz = -(v-z)/n, (u-x)/n
            beam(r, "tie", (a-nx*.03, TOP+.008, b-nz*.03), (a+nx*.03, TOP+.008, b+nz*.03), .014, .01, WOOD)
    # Stacja w środku pętli: kanał, dwa perony, filary z łukami.
    box(r, "canal", .1, TOP+.006, 0, 1.36, .012, .14, INK)
    for i in range(7): box(r, "glint", -.5+i*.2+rng.uniform(-.03, .03), TOP+.013, rng.uniform(-.04, .04), rng.uniform(.04, .09), .002, .004, (AMBER, BLUE, VIOLET)[i % 3])
    for s in SIDES:
        box(r, "platform", .1, TOP+.02, s*.13, 1.36, .036, .115, CREAM); box(r, "edge", .1, TOP+.0395, s*.08, 1.36, .003, .01, BRASS)
        for i in range(6):
            x = -.48+i*.232
            box(r, "pier", x, TOP+.13, s*.1, .026, .19, .026, STEEL); box(r, "cap", x, TOP+.226, s*.1, .038, .012, .038, RUST)
            if i % 2 == (s > 0): rod(r, "lamp", (x+.02, TOP+.13, s*.1), (x+.032, TOP+.13, s*.1), .008, AMBER, 8)
    for i in range(6):
        x = -.48+i*.232
        arc = [(TOP+.232+.1*sin(pi*k/10), -.1*cos(pi*k/10)) for k in range(11)]
        for (y0, z0), (y1, z1) in zip(arc, arc[1:]): beam(r, "arch", (x, y0, z0), (x, y1, z1), .02, .016, STEEL)
    # Kładka, wagon „zero” na nitkach i skład mieszkalny przy peronie 2.
    box(r, "deck", .3, TOP+.15, 0, .035, .006, .26, ALLOY)
    for s in SIDES: wire(r, [(.3+s*.016, TOP+.17, z) for z in (-.13, .13)], .0025, BRASS, 4)
    slab(r, "tram", .45, TOP+.148, -.035, .13, .04, .036, .008, TILE); box(r, "windows", .45, TOP+.172, -.035, .132, .012, .038, AMBER)
    for s in SIDES: rod(r, "thread", (.45+s*.05, TOP+.19, -.035), (.476 if s > 0 else .426, TOP+.33, -.03), .0016, PAPER, 4)
    for i in range(3): slab(r, "wagon", -.2+i*.225, TOP+.012, .042, .21, .056, .036, .008, NAVY); box(r, "windows", -.2+i*.225, TOP+.048, .042, .18, .012, .038, (AMBER, TILE, AMBER)[i])
    # Kuźnia: skrzynka po cygarach z bramą w paski; w niej światło.
    for z in SIDES: box(r, "wall", -.74, TOP+.075, z*.12, .22, .15, .012, RUST)
    box(r, "back", -.85, TOP+.075, 0, .012, .15, .25, RUST); box(r, "roof", -.79, TOP+.155, 0, .13, .012, .25, WOOD)
    for i, m in enumerate((AMBER, VIOLET, BLUE)): box(r, "bench", -.79, TOP+.02, -.07+i*.07, .05, .024, .03, DARK); box(r, "work", -.79, TOP+.036, -.07+i*.07, .03, .008, .018, m)
    # Mieszkańcy: guziki i wosk. Dwoje małych na krawędzi, jeden na dachu wagonu.
    for i in range(16):
        s = SIDES[i % 2]; person(r, -.5+rng.random()*1.2, s*(.12+rng.random()*.05), TOP+.038, (NAVY, FABRIC, WOOD, TILE, RUST, CREAM)[i % 6], (None, INK, BRASS)[i % 3])
    person(r, -.17, .042, TOP+.068, TILE, NAVY); person(r, .62, .092, TOP+.038, BRASS)
    # Kot nieproporcjonalnie duży: rzeźbiony najdłużej.
    form(r, "cat", .7, -.14, [(TOP+.038, .02, .014, 0), (TOP+.06, .016, .012, 0), (TOP+.078, .011, .01, 0)], INK, 10)
    for s in SIDES: beam(r, "ear", (.7+s*.006, TOP+.076, -.14), (.7+s*.009, TOP+.09, -.14), .006, .005, INK); rod(r, "eye", (.7+s*.004, TOP+.071, -.1305), (.7+s*.004, TOP+.071, -.128), .0025, GREEN, 6)
    # Wzgórze z gazety nad torem na wschodzie: portal, drzewka, latarnia na szczycie.
    # Zbocza schodzą do blatu za torem, a w dwóch miejscach zostawiają portal.
    box(r, "slope", 1.2, TOP+.05, 0, .05, .1, .76, TILE); box(r, "slope", .955, TOP+.05, 0, .05, .1, .46, PAPER)
    for s in SIDES:
        box(r, "slope", 1.08, TOP+.05, s*.375, .26, .1, .03, (TILE, FABRIC)[s > 0])
        for k in SIDES: box(r, "portal", .925, TOP+.047, s*.31+k*.045, .02, .09, .016, STEEL)
        box(r, "lintel", .925, TOP+.098, s*.31, .022, .016, .12, RUST); rod(r, "signal", (.912, TOP+.098, s*.31), (.905, TOP+.098, s*.31), .005, (GREEN, AMBER)[s > 0], 8)
    for i in range(9):
        z = -.36+i*.09
        for k in range(4):
            x = .97+k*.075; h = .165*sin(pi*(i+.5)/9)*(1-.16*k)+.05
            loft(r, "hill", [[(x-.04, y, z-.046), (x+.04, y-.012, z-.046), (x+.04, y-.014, z+.046), (x-.04, y, z+.046)] for y in (TOP+.085, TOP+.09+h)], (TILE, PAPER, TILE, FABRIC)[(i*3+k) % 4])
    for i in range(6): x, z = .98+rng.random()*.18, rng.uniform(-.28, .28); drum(r, "trunk", x, z, TOP+.2, TOP+.275, .005, WOOD, 6); form(r, "tree", x, z, [(TOP+.255, .024, .024, 0), (TOP+.3, .012, .012, 0), (TOP+.325, .002, .002, 0)], TILE, 7)
    drum(r, "mast", 1.02, 0, TOP+.24, TOP+.42, .005, STEEL, 6); drum(r, "beacon", 1.02, 0, TOP+.42, TOP+.445, .014, AMBER, 8)
    # Na wieszaku lupa, obok pędzelki w słoiku i niedomalowany ludzik.
    drum(r, "jar", -1.1, .3, TOP+.002, TOP+.08, .032, ALLOY, 12, .036)
    for i in range(3): rod(r, "brush", (-1.1+.012*i, TOP+.02, .3), (-1.12+.03*i, TOP+.19+.01*i, .29), .004, (WOOD, BRASS, WOOD)[i], 6)
    person(r, -1.0, .33, TOP+.002, PAPER); slab(r, "paint", -1.13, TOP+.002, .19, .05, .03, .05, .006, FABRIC)
    # Lampa z dwóch reflektorów na wysięgniku.
    rod(r, "stand", (-1.16, TOP, -.33), (-1.16, 1.26, -.33), .012, BRASS, 8); wire(r, [(-1.16, 1.25, -.33), (-1.05, 1.3, -.25), (-.9, 1.28, -.16)], .01, BRASS, 6)
    form(r, "shade", -.88, -.14, [(1.2, .07, .07, 0), (1.27, .03, .03, 0), (1.29, .012, .012, 0)], TILE, 12); drum(r, "bulb", -.88, -.14, 1.196, 1.215, .045, AMBER, 12)


@model((.2, .055, .04), 900)
def home_minitrain(r):
    # Lokomotywa i dwa wagoniki, przód +X.
    for i, m in enumerate((RUST, NAVY, TILE)):
        x = .068-i*.068
        slab(r, "body", x, .008, 0, .06, .034, .032, .006, m); box(r, "roof", x, .0445, 0, .056, .005, .028, INK); box(r, "windows", x, .03, 0, .046, .009, .034, AMBER)
        for k in SIDES:
            for s in SIDES: disc(r, x+k*.018, .007, s*.014, .007, s*.004, STEEL, 8)
        if i: rod(r, "hook", (x+.028, .014, 0), (x+.04, .014, 0), .003, BRASS, 5)
    rod(r, "lamp", (.097, .02, 0), (.1, .02, 0), .006, LIGHT, 8); drum(r, "flue", .082, 0, .046, .055, .004, BRASS, 6)


if __name__ == "__main__":
    H.main()
