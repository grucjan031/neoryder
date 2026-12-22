"""Tor pamięci w sali zaginionych: szyny wpuszczone w posadzkę, gwóźdź z tabliczką na każde nazwisko
i jeden pusty otwór. Po M13 trzynaście gwoździ jest wyjętych, w dziurach stoją niezapominajki w łuskach.
Metry glTF, Y w górę, szyny wzdłuż Z, ołtarz po stronie +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_memo.py
"""
import random
import sys
from math import cos, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from hideout_tech import (
    REPO, box, slab, rod, beam, drum, disc, wire, loft, form,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_memo"
model = H.model

ROWS = 11
STEP = .27
GAUGE = .62
EMPTY = (ROWS-1, 3)
# Odzyskani po M13: rozrzuceni, jak rozrzucone były nazwiska na liście.
BACK = {(0, 1), (0, 2), (1, 3), (2, 0), (3, 2), (4, 1), (5, 0), (5, 3), (6, 2), (7, 1), (8, 0), (8, 2), (9, 3)}


def track(r, back):
    rng = random.Random(43)
    length = ROWS*STEP+.12
    slab(r, "bed", 0, 0, 0, 1.72, .012, length+.1, .004, INK)
    for s in SIDES:
        box(r, "frame", s*.875, .008, 0, .03, .022, length+.13, BRASS)
        box(r, "frame", 0, .008, s*(length/2+.065), 1.78, .022, .03, BRASS)
        # Szyna: stopka, szyjka i wytarta główka; koniec przy ołtarzu jest gładko ścięty.
        box(r, "foot", s*GAUGE, .02, 0, .12, .012, length, RUST)
        box(r, "head", s*GAUGE, .036, 0, .058, .024, length, STEEL)
        box(r, "shine", s*GAUGE, .049, 0, .034, .003, length, ALLOY)
    # Tłuczeń między podkładami.
    for i in range(ROWS+1):
        z = (i-ROWS/2)*STEP
        for _ in range(17):
            x = rng.uniform(-.82, .82)
            if abs(abs(x)-GAUGE) < .08: continue
            q = rng.uniform(.012, .026)
            form(r, "stone", x, z+rng.uniform(-.035, .035),
                 [(.008, q, q*.8, 0), (.008+q*.6, q*.8, q*.7, 0), (.008+q, q*.35, q*.3, 0)],
                 rng.choice((DARK, STEEL, NAVY)), 5)
    for i in range(ROWS):
        z = (i-(ROWS-1)/2)*STEP
        slab(r, "sleeper", 0, .008, z, 1.62, .02, .15, .006, WOOD)
        for k in range(3): box(r, "grain", rng.uniform(-.2, .2), .0288, z+rng.uniform(-.05, .05), rng.uniform(.3, .7), .0012, .004, RUST)
        for j in range(4):
            side = -1 if j < 2 else 1; x = side*GAUGE+(-1 if j % 2 == 0 else 1)*.1
            if (i, j) == EMPTY:
                # Czterdziesty czwarty otwór: zaklejony gumą do żucia.
                drum(r, "hole", x, z, .028, .0292, .017, INK, 10)
                form(r, "gum", x, z, [(.029, .017, .014, 0), (.035, .013, .011, .002), (.038, .005, .004, .003)], VIOLET, 9)
                continue
            out = -1 if j % 2 == 0 else 1
            tx = x+out*.052
            if back and (i, j) in BACK:
                # Łuska wbita w otwór po gwoździu i trzy niezapominajki.
                drum(r, "case", x, z, .028, .085, .013, BRASS, 10); drum(r, "rim", x, z, .078, .085, .0145, BRASS, 10)
                for k in range(3):
                    a = k*tau/3+rng.uniform(-.4, .4); lean = rng.uniform(.018, .034); h = rng.uniform(.13, .17)
                    top = (x+cos(a)*lean, h, z+sin(a)*lean)
                    wire(r, [(x, .08, z), (x+cos(a)*lean*.4, .08+(h-.08)*.6, z+sin(a)*lean*.4), top], .0022, GREEN, 4)
                    for p in range(5):
                        b = p*tau/5+a
                        rod(r, "petal", (top[0]+cos(b)*.0085, h, top[2]+sin(b)*.0085), (top[0]+cos(b)*.0085, h+.003, top[2]+sin(b)*.0085), .0062, BLUE, 6)
                    rod(r, "eye", (top[0], h+.002, top[2]), (top[0], h+.006, top[2]), .004, AMBER, 6)
                # Tabliczka odwrócona czystą stroną.
                box(r, "plate", tx, .0296, z+.02, .062, .003, .03, PAPER)
                continue
            # Gwóźdź torowy: czworokątny trzon i wyklepana główka nachylona nad stopkę.
            a = rng.uniform(-.25, .25)
            box(r, "shank", x, .034, z, .017, .014, .017, RUST)
            loft(r, "head", [[(x+cos(a+t*tau/8)*q, y, z+sin(a+t*tau/8)*q) for t in range(8)] for y, q in ((.04, .02), (.048, .021), (.054, .012))], BRASS)
            box(r, "plate", tx, .0296, z+rng.uniform(-.008, .008), .064, .003, .034, BRASS)
            for k in range(2): box(r, "letter", tx, .0314, z-.006+k*.012, rng.uniform(.03, .05), .0008, .0035, INK)


@model((1.8, .06, 3.2), 15000)
def memo_track(r): track(r, False)


@model((1.8, .2, 3.2), 15000)
def memo_track_back(r): track(r, True)


if __name__ == "__main__": H.main()
