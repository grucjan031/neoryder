"""Sypialnia na antresoli: ściana nad pryczami, teatrzyk dzieci i latawce pod sklepieniem.
Modele ścienne: tył w z=0, przód +Z. Latawce: y=0 to linka, wiszą w dół. Metry glTF, Y w górę.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_mezz.py -- [--only kz_puppets]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_school import text, chalk
from metro_kamienna import chunk, WHITE
from hideout_tech import (
    REPO, box, slab, prism, rod, beam, drum, disc, wire, strip, blanket, loft, form,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

KITE_LINE = 2.4

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_mezz"
model = H.model


def sagged(x0, x1, y, drop, z, n=14):
    return [(x0+(x1-x0)*i/n, y-drop*(1-(2*i/n-1)**2), z) for i in range(n+1)]


def suitcase(r, x, y, z, w, h, d, mat, name, tag=PAPER):
    slab(r, "case", x, y, z, w, h, d, .035, mat)
    for s in SIDES:
        box(r, "strap", x+s*w*.28, y+h/2, z, .035, h+.008, d+.008, WOOD)
        box(r, "lock", x+s*w*.28, y+h*.62, z+d/2+.008, .05, .04, .012, BRASS)
    wire(r, [(x-.07, y+h*.6, z+d/2+.01), (x-.05, y+h*.52, z+d/2+.045), (x+.05, y+h*.52, z+d/2+.045), (x+.07, y+h*.6, z+d/2+.01)], .011, RUBBER, 6)
    box(r, "tag", x, y+h*.25, z+d/2+.006, w*.44, .085, .006, tag)
    text(r, name, x-w*.2, y+h*.25-.024, z+d/2+.011, .065, INK)


def quilt(r, x, y, z, cols, rows, cell, mats, seed):
    """Kołdra ze skrawków: każdy kwadrat to osobna łatka na pofalowanym spodzie."""
    rng = random.Random(seed)
    f = lambda u, v: z+.022*sin(u*5+seed)+.012*sin(v*4+u*3)
    w, h = cols*cell, rows*cell
    drop = lambda u: .035*(1-cos((u/w)*tau*3))/2
    for i in range(cols):
        for j in range(rows):
            m = mats[(i*2+j*3+rng.randrange(2)) % len(mats)]
            u, v = i*cell, j*cell
            pts = [(u, v), (u+cell, v), (u+cell, v+cell), (u, v+cell)]
            front = [(x+a, y-b-drop(a), f(a, b)) for a, b in pts]
            loft(r, "patch", [front, [(p, q, s-.018) for p, q, s in front]], m)
            if rng.random() < .3:
                cx, cy = x+u+cell/2, y-v-cell/2-drop(u+cell/2)
                disc(r, cx, cy, f(u+cell/2, v+cell/2)+.006, cell*.2, .006, mats[(i+j) % len(mats)], 10)
    rod(r, "rail", (x-.1, y+.03, z), (x+w+.1, y+.03, z), .018, STEEL, 8)
    for i in range(cols+1):
        wire(r, [(x+i*cell+.03*cos(k*tau/8), y+.03+.03*sin(k*tau/8), z) for k in range(9)], .006, BRASS, 4)


@model((.2, .16, 1), 16000)
def bunk_wall(r):
    # Półka na walizki: każda podpisana, jedna wciąż czeka na właścicielkę.
    y = 1.98
    box(r, "shelf", 0, y, .19, 3.04, .045, .38, WOOD, .008)
    beam(r, "lip", (-1.52, y+.05, .37), (1.52, y+.05, .37), .025, .06, RUST)
    for x in (-1.4, 0, 1.4):
        beam(r, "bracket", (x, y-.32, .02), (x, y-.03, .32), .035, .035, STEEL); box(r, "plate", x, y-.18, .012, .07, .36, .02, STEEL)
    for x, w, h, d, m, n in ((-1.18, .62, .38, .28, RUST, "HELA"), (-.5, .56, .33, .26, TILE, "KUBA"), (.8, .5, .36, .27, WOOD, "JAREK"), (1.28, .4, .3, .27, FABRIC, "TEA")):
        suitcase(r, x, y+.025, .19, w, h, d, m, n)
    suitcase(r, -.5, y+.36, .18, .44, .24, .24, CREAM, "OLA", AMBER)
    # Nieodebrana walizka: szmatka, świeczka z baterii i data.
    suitcase(r, .16, y+.025, .19, .56, .34, .26, ALLOY, "LENA"); drum(r, "candle", .16, .2, y+.37, y+.46, .03, CREAM, 10); drum(r, "flame", .16, .2, y+.46, y+.49, .012, AMBER, 8)
    # Kołdra ze skrawków na ścianie, bo beton ciągnie zimnem.
    quilt(r, -1.46, 1.72, .07, 4, 4, .3, (FABRIC, NAVY, TILE, RUST, CREAM, WOOD), 4)
    # Druga strona: rozkład łóżek na drzwiach od szafki, zdjęcia na sznurku, budziki.
    chunk(r, "roster", (.18, 1.32, .035), (.86, .74, .03), (0, 0, 1.5), TILE); text(r, "KTO GDZIE ŚPI", -.18, 1.58, .055, .075, PAPER)
    for i, (a, b) in enumerate((("1 GÓRA", "KUBA"), ("1 DÓŁ", "HELA"), ("2 GÓRA", "JAREK"), ("2 DÓŁ", "TADEK"), ("3 GÓRA", "GOŚĆ"), ("3 DÓŁ", "KTO PIERWSZY"))):
        yy = 1.48-i*.085; text(r, a, -.17, yy, .054, .05, AMBER); text(r, b, .14, yy, .054, .05, PAPER); strip(r, -.18, yy-.018, .053, .7, .004, .004, ALLOY, .003)
    pts = sagged(.64, 1.5, 1.72, .1, .05); wire(r, pts, .005, BRASS, 4)
    rng = random.Random(12)
    for i in range(4):
        p = pts[2+i*3]; w, h = rng.uniform(.13, .17), rng.uniform(.17, .22); a = rng.uniform(-7, 7)
        chunk(r, "photo", (p[0], p[1]-h/2-.01, .055), (w, h, .006), (0, 0, a), PAPER); chunk(r, "image", (p[0], p[1]-h/2+.004, .06), (w*.82, h*.68, .005), (0, 0, a), (NAVY, WOOD, TILE, DARK)[i])
        for k in range(1+i % 3): disc(r, p[0]+(k-.5*(i % 3))*.04, p[1]-h*.42, .066, .014, .004, CREAM, 8); box(r, "body", p[0]+(k-.5*(i % 3))*.04, p[1]-h*.42-.045, .066, .032, .055, .004, (RUST, CREAM, AMBER, FABRIC)[(i+k) % 4])
        box(r, "peg", p[0], p[1], .062, .014, .05, .016, WOOD)
    box(r, "ledge", 1.07, 1.12, .09, .86, .03, .16, WOOD, .006)
    for i, x in enumerate((.79, 1.05, 1.32)):
        m = (RUST, TILE, ALLOY)[i]; rod(r, "clock", (x, 1.235, .06), (x, 1.235, .13), .075, m, 16); disc(r, x, 1.235, .134, .062, .006, CREAM, 16)
        a = (.6, 2.4, 4.1)[i]; strip(r, x, 1.235, .139, .04*cos(a), .04*sin(a), .008, INK, .003); strip(r, x, 1.235, .141, .025*cos(a+2), .025*sin(a+2), .01, INK, .003)
        for s in SIDES: disc(r, x+s*.045, 1.32, .095, .026, .03, BRASS, 10); beam(r, "foot", (x+s*.04, 1.175, .095), (x+s*.06, 1.135, .095), .012, .012, m)
    chunk(r, "note", (1.07, .98, .02), (.72, .13, .006), (0, 0, -2), PAPER); text(r, "PIĄTY BUDZIK ZJADŁ WĘGIELEK", .74, .975, .026, .036, INK)
    # Sznur żarówek nad półką.
    pts = sagged(-1.5, 1.5, 2.74, .1, .16, 16); wire(r, pts, .007, INK, 5)
    for i, p in enumerate(pts[1:-1:2]): drum(r, "cap", p[0], p[2], p[1]-.035, p[1], .012, DARK, 6); drum(r, "bulb", p[0], p[2], p[1]-.075, p[1]-.035, .02, (AMBER, WHITE)[i % 2], 8)
    box(r, "skirting", 0, .06, .02, 3.04, .12, .04, WOOD, .004)
    # Ciepłe skarpety schną na kaloryferowej rurze.
    rod(r, "pipe", (-1.5, .42, .1), (1.5, .42, .1), .035, RUST, 10)
    for i, x in enumerate((-1.2, -1.02, -.4, .24, .4, 1.1)): blanket(r, "sock", [[(x+s*.045, .47, .1+.045), (x+s*.047, .3, .15), (x+s*.045, .2, .15)] for s in (-1, 0, 1)], (CREAM, CREAM, NAVY, RUST, RUST, FABRIC)[i], .02)


@model((.4, .22, 1), 9000)
def puppets(r):
    # Teatrzyk ze skrzyni po amunicji: scena, kurtyna z firanki, korba z boku. Lalki rusza `hubPuppetsView.ts`.
    for s in SIDES:
        box(r, "side", s*.72, .82, .2, .05, 1.64, .4, WOOD, .006); beam(r, "trim", (s*.72, .02, .41), (s*.72, 1.64, .41), .07, .02, RUST)
    box(r, "front", 0, .36, .38, 1.4, .68, .03, NAVY, .006); box(r, "stage", 0, .72, .25, 1.4, .035, .32, WOOD, .006); box(r, "back", 0, 1.16, .025, 1.4, .92, .03, INK)
    for i, h in enumerate((.18, .34, .24, .42, .28, .36, .2)): box(r, "city", -.57+i*.19, .74+h/2, .05, .17, h, .012, (NAVY, TILE)[i % 2]); [box(r, "window", -.57+i*.19+(k % 2-.5)*.07, .79+(k//2)*.09, .058, .025, .03, .004, AMBER) for k in range(2+i % 3)]
    # Szczyt z tytułem i datą, która już kilka razy się zmieniała.
    loft(r, "gable", [[(-.8, 1.62, z), (.8, 1.62, z), (.8, 1.76, z), (.4, 1.94, z), (0, 2.0, z), (-.4, 1.94, z), (-.8, 1.76, z)] for z in (.36, .41)], RUST)
    text(r, "TEATRZYK", -.4, 1.73, .416, .17, AMBER); text(r, "SZTUKI KRÓTKIE I NA TEMAT", -.5, 1.645, .416, .06, PAPER)
    text(r, "WSTĘP: GUZIK", -.44, .43, .4, .11, PAPER); text(r, "DOROŚLI: DWA", -.44, .29, .4, .08, AMBER)
    # Szczelina na guziki, korba i głośnik taśmy.
    box(r, "coin", .5, .4, .4, .16, .2, .02, BRASS, .004); box(r, "slot", .5, .43, .412, .08, .014, .004, INK)
    for i in range(3): box(r, "grille", .5, .22+i*.03, .4, .2, .012, .008, INK)
    rod(r, "axle", (.745, .55, .2), (.8, .55, .2), .025, STEEL, 10); beam(r, "crank", (.79, .55, .2), (.79, .72, .26), .02, .035, ALLOY); drum(r, "grip", .79, .26, .7, .8, .02, RUBBER, 10)
    for i in range(5): disc(r, -.4+i*.2, .15, .4, .035, .012, (AMBER, CREAM, TILE, RUST, BLUE)[i], 12); [disc(r, -.4+i*.2+s*.011, .15, .413, .006, .003, INK, 6) for s in SIDES]
    for s in SIDES:
        rows = []
        for i in range(10):
            u = i/9; x = s*(.69-.27*u)
            rows.append([(x, 1.58, .33+.03*cos(i*pi)), (s*(.69-.2*u), 1.2, .33+.026*cos(i*pi)), (s*(.69-.1*u), 1.02, .34), (s*(.69-.2*u), .76, .33+.03*cos(i*pi))])
        blanket(r, "curtain", rows, FABRIC, .012); wire(r, [(s*.7, 1.02, .37), (s*.63, 1.0, .385), (s*.57, 1.03, .37)], .012, BRASS, 6)
    rod(r, "rail", (-.7, 1.59, .33), (.7, 1.59, .33), .012, BRASS, 8)
    pts = sagged(-.72, .72, 1.6, -.0, .43, 10)
    for i in range(1, 10): drum(r, "bulb", -.72+i*.144, .425, 1.6, 1.635, .015, (AMBER, WHITE)[i % 2], 8)


def doll(r, coat, hair, h=.4, face=PAPER):
    """Kukiełka na patyku: 0 = deski sceny, przód +Z."""
    form(r, "coat", 0, 0, [(.0, .1, .065, 0), (.18, .07, .052, 0), (h*.7, .042, .038, 0)], coat, 10)
    drum(r, "head", 0, 0, h*.7, h, .066, face, 12); drum(r, "hair", 0, -.008, h*.93, h+.025, .071, hair, 12)
    for s in SIDES: rod(r, "eye", (s*.025, h*.86, .058), (s*.025, h*.86, .07), .011, INK, 8)
    wire(r, [(-.02, h*.77, .067), (0, h*.76, .069), (.02, h*.77, .067)], .004, INK, 4)
    for i in range(3): rod(r, "button", (0, h*(.18+.17*i), .062-.008*i), (0, h*(.18+.17*i), .07-.008*i), .009, BRASS, 8)
    rod(r, "stick", (0, -.06, 0), (0, .02, 0), .009, WOOD, 6)


def arms(r, coat, y, left, right):
    for s, (dx, dy, dz) in ((-1, left), (1, right)): beam(r, "arm", (s*.05, y, .01), (s*dx, y+dy, dz), .032, .032, coat); drum(r, "hand", s*dx, dz, y+dy-.018, y+dy+.018, .02, CREAM, 8)


@model((.3, .15, 1), 1500)
def puppet_szron(r):
    # Szron: siwizna z waty i naparstek zamiast kubka.
    doll(r, NAVY, ALLOY); arms(r, NAVY, .25, (.13, -.09, .04), (.12, .03, .07)); drum(r, "thimble", .12, .09, .27, .315, .024, ALLOY, 12, .019)
    box(r, "scarf", 0, .285, .012, .11, .035, .09, TILE, .008); box(r, "beard", 0, .3, .058, .07, .03, .02, ALLOY, .006)


@model((.3, .15, 1), 1500)
def puppet_kurier(r):
    # Kurier z tektury: torba na pasku i łyżeczka w roli ostrza. Bez twarzy pod kapturem.
    doll(r, WOOD, TILE); arms(r, WOOD, .25, (.13, -.08, .04), (.13, .05, .06))
    box(r, "hood", 0, .36, -.045, .15, .16, .05, TILE, .02); beam(r, "strap", (-.06, .27, .05), (.07, .1, .075), .018, .006, RUST); box(r, "bag", .1, .09, .06, .09, .075, .04, RUST, .008)
    beam(r, "handle", (.13, .3, .06), (.2, .46, .07), .012, .006, ALLOY); disc(r, .215, .49, .068, .026, .006, ALLOY, 12)


@model((.3, .15, 1), 1500)
def puppet_maszt(r):
    # Maszt z rolek po papierze: obrażona mina, antena z drutu i dioda.
    for i in range(4): drum(r, "roll", 0, 0, i*.125, .122+i*.125, .07-.011*i, (PAPER, ALLOY)[i % 2], 14); wire(r, [((.072-.011*i)*cos(a*tau/12), .03+i*.125, (.072-.011*i)*sin(a*tau/12)) for a in range(13)], .004, WOOD, 4)
    for s in SIDES: rod(r, "eye", (s*.026, .32, .05), (s*.026, .32, .064), .014, INK, 8); beam(r, "brow", (s*.045, .355, .062), (s*.012, .338, .064), .01, .006, INK)
    wire(r, [(-.024, .275, .064), (0, .285, .066), (.024, .275, .064)], .005, INK, 4)
    rod(r, "aerial", (0, .49, 0), (0, .62, 0), .006, STEEL, 6); rod(r, "led", (0, .62, 0), (0, .65, 0), .02, VIOLET, 10)
    for k in range(2):
        for s in SIDES: wire(r, [(s*(.05+.035*k)*cos(a), .62+(.05+.035*k)*sin(a), 0) for a in (-.7, -.35, 0, .35, .7)], .005, STEEL, 4)
    rod(r, "stick", (0, -.06, 0), (0, .01, 0), .009, WOOD, 6)


@model((.3, .15, 1), 1500)
def puppet_wolan(r):
    # Doktor: fartuch, okulary z drutu, słuchawki ze sznurowadła.
    doll(r, PAPER, INK); arms(r, PAPER, .25, (.12, -.09, .05), (.12, -.03, .08)); drum(r, "bun", 0, -.06, .4, .455, .034, INK, 10)
    for s in SIDES: wire(r, [(s*.025+.021*cos(a*tau/10), .344+.021*sin(a*tau/10), .073) for a in range(11)], .003, BRASS, 4)
    wire(r, [(-.05, .29, .04), (-.045, .2, .075), (0, .165, .08), (.045, .2, .075), (.05, .29, .04)], .006, INK, 5); rod(r, "bell", (0, .15, .07), (0, .15, .085), .018, ALLOY, 10)
    beam(r, "stick", (.12, .2, .08), (.12, .3, .08), .008, .006, WOOD)


@model((.3, .15, 1), 1500)
def puppet_tomasz(r):
    # Lalka z pogrzebaczem. Leży twarzą do desek, więc najwięcej widać z boku.
    doll(r, RUST, ALLOY); arms(r, RUST, .25, (.13, -.1, .04), (.13, -.06, .06)); drum(r, "cap", 0, 0, .405, .445, .075, WOOD, 12); box(r, "peak", 0, .41, .075, .1, .012, .05, WOOD, .004)
    wire(r, [(.13, .34, .06), (.13, .04, .06), (.155, .015, .06), (.17, .05, .06)], .008, INK, 5); chunk(r, "note", (-.03, .16, .072), (.075, .05, .004), (0, 0, 8), PAPER)


@model((.3, .15, 1), 1500)
def puppet_tymon(r):
    # Tymczasowy Tymon: za duża kurtka, łata na ramieniu, włosy z frędzli.
    doll(r, FABRIC, WOOD); arms(r, FABRIC, .25, (.15, -.1, .05), (.15, -.1, .05)); box(r, "collar", 0, .285, .0, .15, .05, .11, FABRIC, .012); box(r, "patch", -.1, .2, .05, .04, .04, .02, AMBER, .004)
    rng = random.Random(5)
    for i in range(9): a = i*tau/9; beam(r, "tuft", (.05*cos(a), .42, .05*sin(a)), (.085*cos(a), .4+rng.uniform(-.02, .04), .08*sin(a)), .014, .01, WOOD)


@model((.3, -.1, 1), 9000)
def kites(r):
    # Latawce z gazet, parasola i folii: linka wisi pod sklepieniem, bo na powierzchni nie wolno.
    pts = sagged(-3.2, 3.2, 0, .5, 0, 20); wire(r, pts, .009, INK, 5)
    for x in (-3.2, 3.2): rod(r, "eye", (x, -.02, 0), (x, .1, 0), .03, STEEL, 8)
    rng = random.Random(31)
    specs = ((2, .5, .78, (AMBER, RUST), 14), (6, .62, .9, (GREEN, CREAM), -10), (10, .8, .5, (VIOLET, NAVY), 4), (14, .56, .86, (PAPER, BLUE), 16), (18, .46, .7, (AMBER, FABRIC), -14))
    for n, (i, w, h, mats, turn) in enumerate(specs):
        x, y, _ = pts[i]; cy = y-.42-h*.4-.1*(n % 2); a = turn*pi/180
        # Każdy latawiec skręcony inaczej, żeby z pomostu widać było płótna, a nie krawędzie.
        face = (.9, -.7, .75, -.95, .6)[n]
        def put(u, v, z=0):
            q = u*cos(a)-v*sin(a)
            return (x+q*cos(face)+z*sin(face), cy+u*sin(a)+v*cos(a), z*cos(face)-q*sin(face))
        wire(r, [(x, y, 0), put(0, h*.2, .05)], .005, INK, 4)
        if n == 2:
            # Nietoperz ze starej czaszy parasola.
            tips = [(-w, .1), (-w*.55, -.22), (-w*.25, -.1), (0, -.3), (w*.25, -.1), (w*.55, -.22), (w, .1), (w*.4, .24), (0, .16), (-w*.4, .24)]
            for k in range(len(tips)):
                q, p = tips[k], tips[(k+1) % len(tips)]
                loft(r, "wing", [[put(0, 0, .03+z), put(*q, z), put(*p, z)] for z in (0, .008)], mats[k % 2]); beam(r, "rib", put(0, 0, .045), put(*q, .012), .012, .012, STEEL)
            for s in SIDES: rod(r, "eye", put(s*.06, .08, .02), put(s*.06, .08, .05), .025, AMBER, 10)
            tail = (0, -.3)
        else:
            top, bottom, left, right, mid = (0, h*.38), (0, -h*.62), (-w/2, h*.08), (w/2, h*.08), (0, h*.08)
            for k, (q, p) in enumerate(((top, right), (right, bottom), (bottom, left), (left, top))): loft(r, "sail", [[put(*mid, .045+z), put(*q, z), put(*p, z)] for z in (0, .008)], mats[k % 2])
            beam(r, "spar", put(*top, .012), put(*bottom, .012), .014, .014, WOOD); beam(r, "cross", put(*left, .012), put(*right, .012), .014, .014, WOOD)
            if n in (0, 3):
                for s in SIDES: rod(r, "eye", put(s*w*.14, h*.14, .02), put(s*w*.14, h*.14, .055), .028, INK, 10)
                m = [put(w*.16*cos(t), -h*.02-h*.08*sin(t), .05) for t in (0, .6, 1.2, 1.9, 2.5, 3.14)]; wire(r, m, .009, INK, 4)
            tail = bottom
        t0 = put(*tail); line = [(t0[0]+.07*sin(k*1.1+n), t0[1]-.085*k, t0[2]+.02*cos(k)) for k in range(8)]; wire(r, line, .005, INK, 4)
        for k in range(2, 8, 2):
            for s in SIDES: loft(r, "bow", [[(line[k][0], line[k][1], z), (line[k][0]+s*.075, line[k][1]+.035, z), (line[k][0]+s*.075, line[k][1]-.035, z)] for z in (line[k][2], line[k][2]+.008)], mats[(k//2) % 2])
    # Eksport chce spodu w y=0, więc linka wisi na wysokości KITE_LINE.
    for part in r.children: part.location.z += KITE_LINE


if __name__ == "__main__":
    H.main()
