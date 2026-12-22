"""Stanowisko do patrzenia w sklepienie: leżak z siedzeń wagonu, koc, luneta z rury i rysowana mapa nieba.
Metry glTF, Y w górę; oparcie po stronie -Z, stopy ku +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_stars.py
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
H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_stars"
model = H.model


@model((1.8, 1.55, 1.9), 9000)
def star_spot(r):
    rng = random.Random(20)
    # Leżak: rama z rur poręczy, pasy tapicerki z siedzeń, podnóżek z palety.
    for s in SIDES:
        x = -.28+s*.34
        wire(r, [(x, .03, .72), (x, .3, .6), (x, .34, .1), (x, .4, -.2), (x, .98, -.72)], .024, BRASS, 8)
        wire(r, [(x, .03, -.62), (x, .36, -.36), (x, .37, -.02)], .021, STEEL, 8)
        rod(r, "foot", (x, .0, .73), (x, .04, .72), .032, RUBBER, 8); rod(r, "foot", (x, .0, -.63), (x, .04, -.62), .032, RUBBER, 8)
        slab(r, "arm", x, .56, -.12, .075, .032, .52, .012, WOOD); beam(r, "post", (x, .36, .06), (x, .56, .08), .022, .022, STEEL); beam(r, "post", (x, .42, -.24), (x, .57, -.32), .022, .022, STEEL)
    path = [(.31, .6), (.335, .35), (.335, .1), (.37, -.08), (.42, -.22), (.56, -.36), (.72, -.49), (.86, -.61), (.97, -.71)]
    for i, ((y0, z0), (y1, z1)) in enumerate(zip(path, path[1:])):
        beam(r, "strap", (-.28, y0+.035, z0), (-.28, y1+.035, z1), .6, .055, (FABRIC, NAVY)[i % 2])
        for s in SIDES: rod(r, "rivet", (-.28+s*.27, (y0+y1)/2+.06, (z0+z1)/2), (-.28+s*.27, (y0+y1)/2+.07, (z0+z1)/2), .012, BRASS, 6)
    slab(r, "pillow", -.28, .93, -.6, .4, .1, .2, .035, TILE)
    # Koc zsunięty z podłokietnika, w kratę.
    for k in range(7):
        z = -.02+k*.07; y = .585
        beam(r, "blanket", (-.68, y-.36-.02*sin(k*1.7), z), (-.6, y, z), .012, .072, (CREAM, RUST)[k % 2]); beam(r, "blanket", (-.62, y+.006, z), (-.36, .45, z), .012, .072, (CREAM, RUST)[k % 2])
    for k in range(9): rod(r, "fringe", (-.68, .2, -.05+k*.06), (-.685+rng.uniform(-.01, .01), .15, -.05+k*.06), .004, CREAM, 4)
    # Luneta z rury kanalizacyjnej na statywie po kiju od szczotki.
    top = (.44, 1.05, -.1)
    for k in range(3):
        a = k*tau/3+.5; foot = (top[0]+cos(a)*.34, .02, top[2]+sin(a)*.34)
        beam(r, "leg", foot, top, .026, .026, WOOD); rod(r, "tip", (foot[0], 0, foot[2]), (foot[0], .05, foot[2]), .018, RUBBER, 7)
        mid = [(foot[i]+top[i])/2 for i in range(3)]
        beam(r, "stay", mid, (top[0], .5, top[2]), .01, .01, STEEL)
    drum(r, "head", top[0], top[2], 1.03, 1.1, .045, STEEL, 12); rod(r, "knob", (.48, 1.09, -.1), (.54, 1.09, -.1), .018, BRASS, 8)
    d = (0, .56, .83)  # w górę i w stronę stóp
    def at(t, up=0): return (top[0], 1.14+d[1]*t+up*d[2], top[2]+d[2]*t-up*d[1])
    for a, b, q, m in ((-.38, .1, .038, DARK), (.1, .44, .052, TILE), (.42, .48, .06, BRASS), (-.44, -.38, .03, BRASS), (-.48, -.44, .036, RUBBER), (-.02, .02, .047, RUST), (.24, .27, .056, ALLOY)):
        rod(r, "tube", at(a), at(b), q, m, 16)
    rod(r, "glass", at(.481), at(.484), .05, BLUE, 16)
    rod(r, "finder", at(-.2, .075), at(.08, .075), .014, BRASS, 8)
    for t in (-.16, .04): beam(r, "bracket", at(t, .03), at(t, .075), .012, .012, STEEL)
    wire(r, [at(.44, -.05), (.52, 1.18, .24), (.54, .98, .16), (.5, .9, .02)], .004, FABRIC, 4)
    # Tablica z mapą nieba: arkusz na drzwiczkach rozdzielni, gwiazdozbiory kredką.
    yaw = -.34; cx, cz = .5, .66
    def on(u, v, out=0):
        y = .78+v*.94-out*.34; dz = -v*.34-out*.94
        return (cx+u*cos(yaw)+dz*sin(yaw)*-1, y, cz+dz*cos(yaw)+u*sin(yaw))
    for u in (-.27, .27): beam(r, "easel", (on(u, -.3)[0], .02, on(u, -.3)[2]-.02), on(u, .3, -.03), .028, .028, WOOD)
    beam(r, "easel", (cx+.02, .02, cz+.2), on(0, .2, -.03), .026, .026, WOOD)
    beam(r, "door", on(0, -.32, 0), on(0, .32, 0), .74, .02, DARK)
    beam(r, "sheet", on(0, -.28, .013), on(0, .28, .013), .66, .006, NAVY)
    shapes = (((-.22, .1), .11, AMBER, [(-.5, .9), (.05, .1), (-.35, -.05), (.5, -.9), (.0, -.12), (.4, .1)], [(0, 1), (1, 5), (5, 3), (3, 4), (4, 2), (2, 0)]),
              ((.0, -.08), .1, BLUE, [(-.8, -.5), (-.8, .4), (0, .95), (.8, .4), (.8, -.5), (.4, -.9), (-.4, -.9), (1.1, -.2)], [(0, 1), (1, 3), (3, 4), (4, 0), (2, 1), (2, 3), (0, 6), (4, 5), (4, 7), (3, 7)]),
              ((.21, .1), .1, CREAM, [(-.6, -.8), (-.6, .2), (0, .95), (.6, .2), (.6, -.8), (0, -.35)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (1, 3), (5, 0), (5, 4)]))
    for (u0, v0), q, m, pts, edges in shapes:
        for a, b in edges: beam(r, "chalk", on(u0+pts[a][0]*q, v0+pts[a][1]*q, .018), on(u0+pts[b][0]*q, v0+pts[b][1]*q, .018), .0035, .0025, m)
        for u, v in pts: rod(r, "star", on(u0+u*q, v0+v*q, .017), on(u0+u*q, v0+v*q, .024), .009, m, 8)
    for _ in range(34):
        u, v = rng.uniform(-.31, .31), rng.uniform(-.26, .26); rod(r, "dot", on(u, v, .017), on(u, v, .02), rng.uniform(.0018, .004), PAPER, 5)
    for s in SIDES: rod(r, "magnet", on(s*.3, .255, .017), on(s*.3, .255, .03), .015, RUST, 9)
    # Pudełko żarówek, termos, kubek i lampka pod taboretem.
    slab(r, "crate", .44, 0, -.66, .36, .24, .26, .012, WOOD)
    for i in range(6):
        x, z = .34+(i % 3)*.1, -.72+(i//3)*.11; drum(r, "base", x, z, .24, .265, .016, ALLOY, 8)
        form(r, "bulb", x, z, [(.265, .016, .016, 0), (.295, .031, .031, 0), (.32, .025, .025, 0), (.332, .008, .008, 0)], CREAM if i != 4 else LIGHT, 10)
    drum(r, "thermos", -.76, .52, 0, .25, .047, TILE, 14); drum(r, "cap", -.76, .52, .25, .31, .04, ALLOY, 14)
    drum(r, "cup", -.66, .66, 0, .08, .037, CREAM, 12); drum(r, "tea", -.66, .66, .074, .0805, .031, RUST, 12)


if __name__ == "__main__": H.main()
