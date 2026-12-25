"""run31 „Wieszcz”, część druga: wejście, sterownia, Dział Ocen, taśmy, serwis, chłodzenie, zasilanie, podwórze.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run31_zaplecze.py -- [--only run31_desk] [--no-preview]
"""
import random
import sys
from math import degrees
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run31_wieszcz import *  # noqa: F403
from run31_wieszcz import LABEL, LABELS, LS, MODELS, atlas_uv, flat_label, horn, label, leds, loom, model, monitor, named, plane, quad, screen  # noqa: E402

MODELS.clear()  # część pierwsza ma własny skrypt


# ───────────── wejście ─────────────

@model(6000, (.4, .3, 1))
def run31_desk(r):
    # Lada ochrony 3,2 m: front +Z z logo, blat, monitory, dzwonek, kubek.
    pts = [(-1.6, -.4), (1.6, -.4), (1.6, .2), (1.3, .5), (-1.3, .5), (-1.6, .2)]
    prism(r, "korpus", pts, "y", .12, 1.0, GRAPH)
    prism(r, "cokol", [(x*.97, z*.92) for x, z in pts], "y", 0, .12, INK)
    prism(r, "blat", [(x*1.03, z*1.08) for x, z in pts], "y", 1.0, 1.06, WALNUT)
    for i in range(11):
        box(r, "lamela", -1.2+i*.24, .56, .515, .1, .8, .04, (SAGE, IVORY)[i % 2], .008)
    box(r, "logo_tlo", 0, .62, .54, 1.16, .6, .03, GRAPH, .01)
    label(r, "logo", 0, .62, .558, 1.08, .54)
    box(r, "swiatlo", 0, .97, .52, 2.5, .025, .04, AMBER)
    for x, c in ((-.7, "mon_b"), (0, "eyes"), (.7, "mon_d")):
        # Monitory patrzą na strażnika (−Z).
        box(r, "obudowa", x, 1.36, -.05, .56, .36, .05, GRAPH, .012)
        screen(r, c, x, 1.36, -.08, .5, .29, pi)
        # Plecy od strony gościa: szczeliny i znak zamiast gładkiej płyty.
        box(r, "klapka", x, 1.34, -.018, .34, .2, .018, INK, .006)
        for y in (1.47, 1.495, 1.52):
            box(r, "szczelina", x, y, -.022, .4, .01, .008, SAGE)
        label(r, "logo", x, 1.34, -.007, .3, .15)
        rod(r, "noga", (x, 1.06, -.03), (x, 1.22, -.03), .025, STEEL, 7)
    form(r, "dzwonek", 1.2, .2, [(1.06, .08, .08, 0), (1.09, .08, .08, 0), (1.14, .04, .04, 0), (1.17, .012, .012, 0)], OCHRE, 12)
    form(r, "kubek", -1.25, .1, [(1.06, .045, .045, 0), (1.17, .05, .05, 0)], ROYAL, 10)
    label(r, "wash", 1.2, 1.2, .42, .42, .21)
    box(r, "stojak", 1.2, 1.19, .405, .45, .25, .02, WALNUT)


@model(3500, (.5, .15, 1))
def run31_scanner(r):
    # Bramka skanera: prześwit 1,5 × 2,35 m wzdłuż Z, ekran powitania nad głową (lico +Z).
    for k in SIDES:
        prism(r, "skrzydlo", [(-.42, 0), (.42, 0), (.42, 1.5), (.2, 2.4), (-.2, 2.4), (-.42, 1.5)], "x", *sorted((k*.76, k*.94)), IVORY)
        box(r, "cokol", k*.85, .1, 0, .22, .2, .9, GRAPH)
        for z in (-.24, 0, .24):
            box(r, "czujnik", k*.752, 1.05, z, .012, 1.5, .05, GREEN if z == 0 else VIOLET)
        box(r, "pas", k*.85, 1.52, 0, .2, .06, .86, OCHRE)
    box(r, "belka", 0, 2.6, 0, 1.96, .42, .4, GRAPH, .03)
    screen(r, "gate", 0, 2.6, .203, 1.76, .275)
    screen(r, "gate", 0, 2.6, -.203, 1.76, .275, pi)
    for k in SIDES:
        rod(r, "oko", (k*.92, 2.72, .2), (k*.92, 2.72, .24), .035, AMBER, 10)


@model(7000, (.45, .15, 1))
def run31_kiosk(r):
    # „Zapytaj Wieszcza”: budka rozmów z tubą, ekranem i dwoma przyciskami oceny.
    form(r, "podest", 0, 0, [(0, .62, .5, 0), (.1, .62, .5, 0), (.12, .56, .44, 0)], GRAPH, 24)
    prism(r, "korpus", [(-.24, .1), (.3, .1), (.3, .95), (.12, 1.1), (-.24, 1.1)], "x", -.42, .42, PLUM)
    prism(r, "wieza", [(-.24, 1.1), (.02, 1.1), (-.04, 2.28), (-.24, 2.28)], "x", -.46, .46, IVORY)
    screen(r, "kiosk", 0, 1.66, .005, .72, 1.0, 0, .05)
    for k in SIDES:
        box(r, "rama", k*.43, 1.68, -.06, .05, 1.16, .2, OCHRE)
    box(r, "daszek", 0, 2.32, -.02, 1.04, .08, .56, GRAPH, .02)
    box(r, "swiatlo", 0, 2.27, .1, .8, .02, .06, AMBER)
    # Tuba głosu na boku.
    horn(r, -.5, 1.8, .3, .86, .42, .24, OCHRE)
    chunk(r, "pulpit", (0, 1.02, .22), (.8, .03, .25), (40, 0, 0), GRAPH)
    for x, c in ((-.2, "good"), (.2, "bad")):
        label(r, c, x, 1.05, .235, .2, .2, 0, .72)
    wire(r, [(.44, .9, .1), (.56, .7, .16), (.52, .5, .2), (.46, .62, .22)], .014, INK, 5)
    rod(r, "sluchawka", (.46, .95, .12), (.46, 1.16, .12), .03, OCHRE, 8)
    for y in (.95, 1.16):
        ball(r, "muszla", .47, y, .15, .05, OCHRE, 8, 5)


@model(2200, (.4, .2, 1))
def run31_voice(r):
    # Rama ekranu głosu 2,56 × 0,8 m: środek w (0, 0), tył z 0, ekran nakłada element voiceScreen w z 0,075.
    box(r, "plecy", 0, 0, .03, 2.72, .96, .06, GRAPH, .02)
    for y in (-.45, .45):
        box(r, "listwa", 0, y, .06, 2.74, .05, .08, OCHRE)
    for k in SIDES:
        box(r, "listwa", k*1.35, 0, .06, .05, .94, .08, OCHRE)
        box(r, "glosnik", k*1.52, 0, .05, .24, .7, .1, IVORY, .02)
        for i in range(6):
            box(r, "szczelina", k*1.52, -.25+i*.1, .102, .16, .03, .006, INK)
    for k in SIDES:
        rod(r, "oko", (k*.3, .56, .03), (k*.3, .56, .1), .05, AMBER, 12)
        rod(r, "obwodka", (k*.3, .56, .02), (k*.3, .56, .085), .075, GRAPH, 12)
        box(r, "szyjka", k*.3, .49, .05, .06, .08, .05, GRAPH)


@model(3000, (.5, .3, 1))
def run31_seats(r):
    # Poczekalnia: trzy krzesła na wspólnej belce i stolik z ulotkami.
    box(r, "belka", 0, .3, 0, 2.4, .07, .08, STEEL)
    for x in (-1.0, 1.0):
        box(r, "noga", x, .15, 0, .07, .3, .5, GRAPH)
    for i, m in enumerate((SAGE, OCHRE, PLUM)):
        x = -.86+i*.62
        chunk(r, "siedzisko", (x, .42, .04), (.54, .06, .48), (-4, 0, 0), m)
        chunk(r, "oparcie", (x, .74, -.22), (.52, .56, .05), (-12, 0, 0), m)
    box(r, "stolik", .98, .4, 0, .5, .04, .46, WALNUT, .01)
    for i in range(4):
        chunk(r, "ulotka", (.9+.05*i, .425+.004*i, .03*i-.04), (.2, .004, .14), (0, i*23, 0), (CREAM, SAGE)[i % 2])


# ───────────── sterownia ─────────────

@model(7000, (.5, .3, 1))
def run31_opsdesk(r):
    # Pulpit operatora 2,4 m: operator siedzi po stronie −Z i patrzy ku +Z; ekrany licem do −Z.
    prism(r, "pulpit", [(-.42, .72), (.34, .82), (.34, .74), (-.42, .66)], "x", -1.2, 1.2, WALNUT)
    prism(r, "front", [(.2, .06), (.36, .06), (.36, 1.02), (.26, 1.02)], "x", -1.2, 1.2, GRAPH)
    for x in (-1.14, 0, 1.14):
        box(r, "noga", x, .36, 0, .06, .72, .6, STEEL)
    box(r, "swiatlo", 0, .98, .365, 2.3, .03, .015, BLUE)
    for i in range(8):
        box(r, "lamela", -1.05+i*.3, .5, .37, .2, .7, .02, (SAGE, GRAPH)[i % 2])
    for x, c, yaw in ((-.78, "mon_a", .22), (0, "mon_c", 0), (.78, "mon_d", -.22)):
        chunk(r, "obudowa", (x, 1.16, .2), (.7, .42, .05), (0, degrees(yaw), 0), IVORY)
        screen(r, c, x-.03*sin(yaw), 1.16, .2-.028, .64, .37, pi+yaw)
        rod(r, "szyjka", (x, .8, .24), (x, 1.0, .22), .03, STEEL, 7)
    rng = random.Random(5)
    for x in (-.7, .1):
        chunk(r, "klawiatura", (x, .772, -.14), (.5, .02, .18), (-7.5, 0, 0), INK)
        for j in range(3):
            for i in range(9):
                chunk(r, "klawisz", (x-.21+i*.052, .782+j*.0065, -.19+j*.05), (.04, .014, .036), (-7.5, 0, 0), (IVORY, IVORY, OCHRE, SAGE)[rng.randrange(4)])
    form(r, "kubek", .62, -.12, [(.77, .045, .045, 0), (.88, .05, .05, 0)], OCHRE, 10)
    chunk(r, "notes", (.92, .785, -.1), (.2, .02, .28), (-7.5, 12, 0), CREAM)
    label(r, "note_a", 1.08, 1.28, .165, .15, .15, pi-.22)


@model(5000, (.4, .1, 1))
def run31_wallscreen(r):
    # Ściana ekranów 6,2 × 2,9 m, tył z 0, spód y 0.
    box(r, "plecy", 0, 1.45, .05, 6.3, 2.9, .1, GRAPH, .02)
    for c, x, y, w, h in (("ops_a", -1.54, 2.06, 3.0, 1.5), ("ops_b", 1.54, 2.06, 3.0, 1.5), ("ops_c", -1.95, .64, 2.2, 1.1), ("ops_d", 1.95, .64, 2.2, 1.1), ("eyes", 0, .82, 1.5, .66)):
        box(r, "ramka", x, y, .11, w+.06, h+.06, .04, IVORY, .01)
        screen(r, c, x, y, .134, w, h)
    box(r, "polka", 0, .3, .16, 1.5, .05, .2, OCHRE)
    screen(r, "list", 0, .16, .134, 1.5, .19)
    for k in SIDES:
        box(r, "slup", k*3.2, 1.45, .1, .12, 2.96, .2, OCHRE, .015)


# ───────────── Dział Ocen ─────────────

def askdesk(cell, seed):
    def build(r):
        # Stanowisko oceniania: człowiek siedzi po stronie +Z; przegrody, ekran, dwa wielkie przyciski.
        for k in SIDES:
            box(r, "przegroda", k*.72, .79, .02, .05, 1.58, 1.0, PLUM, .01)
            box(r, "filc", k*.75, 1.06, .02, .014, .84, .84, ROYAL, .006)
            for q in range(5):
                box(r, "zebro", k*.752, .16+q*.1, .02, .016, .035, .9, GRAPH)
            box(r, "listwa", k*.72, 1.6, .02, .07, .06, 1.04, WALNUT)
        box(r, "tyl", 0, .92, -.46, 1.44, 1.82, .05, PLUM, .01)
        # Plecy przegrody: filcowe pola, żebra i przypięte kartki.
        for k in SIDES:
            box(r, "filc", k*.35, 1.2, -.49, .62, 1.0, .014, ROYAL, .006)
        for q in range(5):
            box(r, "zebro", 0, .16+q*.1, -.492, 1.34, .035, .016, GRAPH)
        label(r, ("note_a", "note_b", "note_c")[seed % 3], .3, 1.34, -.501, .22, .22, pi)
        label(r, ("note_d", "note_a", "note_b")[seed % 3], -.42, 1.12, -.501, .18, .18, pi-.0)
        box(r, "listwa", 0, 1.85, -.46, 1.5, .06, .08, WALNUT)
        box(r, "blat", 0, .74, .02, 1.4, .05, .94, WALNUT, .008)
        monitor(r, cell, 0, 1.36, -.42, .84, .63, IVORY, .07)
        box(r, "szyjka", 0, .88, -.36, .12, .24, .06, STEEL)
        for x, c, m in ((-.26, "good", SAGE), (.26, "bad", OCHRE)):
            form(r, "podstawa", x, .16, [(.765, .17, .17, 0), (.8, .17, .17, 0)], GRAPH, 18)
            form(r, "przycisk", x, .16, [(.8, .13, .13, 0), (.86, .13, .13, 0), (.88, .11, .11, 0)], m, 18)
            flat_label(r, c, x, .884, .16, .15, .15)
        rng = random.Random(seed)
        # Ślady ludzi: kartki, kubek, kaktus, zdjęcie kota.
        for i in range(4):
            chunk(r, "kartka", (-.52+.02*i, .77+.004*i, -.12+.03*i), (.2, .004, .28), (0, rng.randrange(-25, 25), 0), CREAM)
        form(r, "kubek", .54, -.05, [(.765, .042, .042, 0), (.87, .048, .048, 0)], CABLES[seed % 5], 10)
        if seed % 2:
            form(r, "doniczka", .52, -.3, [(.765, .05, .05, 0), (.86, .07, .07, 0)], OCHRE, 9)
            form(r, "kaktus", .52, -.3, [(.85, .045, .045, 0), (.95, .065, .065, 0), (1.05, .05, .05, 0), (1.09, .01, .01, 0)], SAGE, 9)
        else:
            box(r, "ramka", -.54, .86, -.36, .16, .2, .02, OCHRE)
            box(r, "zdjecie", -.54, .86, -.348, .12, .16, .006, IVORY)
        label(r, ("note_b", "note_c", "note_d")[seed % 3], -.56, 1.36, -.432, .18, .18)
        box(r, "lampka", 0, 1.78, -.4, 1.1, .03, .05, WHITE)
    return build


for _i, _c in enumerate(("ask_a", "ask_b", "ask_c")):
    named("run31_"+_c.replace("_", "desk_"), 3500, (.45, .4, 1), askdesk(_c, _i+1))


@model(2500, (.4, .1, 1))
def run31_norm(r):
    # Tablica normy 3,2 × 0,5 m wisząca pod stropem: zawieszenie y 0, dół −1,1; dwustronna.
    box(r, "skrzynia", 0, -.8, 0, 3.4, .62, .2, GRAPH, .03)
    screen(r, "norm", 0, -.8, .103, 3.2, .5)
    screen(r, "norm", 0, -.8, -.103, 3.2, .5, pi)
    for k in SIDES:
        rod(r, "pret", (k*1.3, -.5, 0), (k*1.3, 0, 0), .02, STEEL, 6)
        ball(r, "kogut", k*1.55, -.45, 0, .07, AMBER, 10, 6)


# ───────────── taśmoteka ─────────────

@model(3000, (.45, .15, 1))
def run31_tapes(r):
    # Regał taśm 1,2 × 2,4 × 0,6, dwustronny: grzbiety z podpisami, wysunięte kasety, drabinka.
    box(r, "cokol", 0, .06, 0, 1.2, .12, .6, INK)
    box(r, "wieniec", 0, 2.36, 0, 1.24, .08, .64, WALNUT)
    box(r, "rdzen", 0, 1.22, 0, 1.12, 2.2, .3, INK)
    for x in (-.58, .58):
        box(r, "bok", x, 1.22, 0, .04, 2.24, .6, WALNUT)
    rng = random.Random(12)
    for j in range(7):
        y = .14+j*.316
        box(r, "polka", 0, y, 0, 1.12, .025, .56, STEEL)
        for s, yaw in ((.235, 0), (-.235, pi)):
            for q in range(2):
                if rng.random() < .1:
                    continue
                c = ("tapes", "tapes_b")[(j+q) % 2]
                x0 = LABELS[c]
                part = (x0[0]+rng.randrange(2)*512, x0[1], 512, 128)
                x = (-.275+q*.55)*(1 if s > 0 else -1)
                box(r, "kasety", x, y+.14, s*.78, .53, .245, .1, CREAM)

                quad(r, plane(x, y+.14, s*1.0+(.001 if s > 0 else -.001), .53, .245, yaw), atlas_uv(part, LS), LABEL, "grzbiety")
        if rng.random() < .6:
            box(r, "wysunieta", -.4+.8*rng.random(), y+.13, .27, .035, .23, .14, (OCHRE, PLUM, CREAM)[j % 3])
    box(r, "tabliczka", 0, 2.36, .33, .5, .07, .02, OCHRE)


@model(6500, (.45, .15, 1))
def run31_reader(r):
    # Czytnik taśm: dwie wielkie szpule, taśma, pulpit z ekranem.
    box(r, "korpus", 0, 1.05, -.1, 1.5, 2.1, .6, IVORY, .03)
    box(r, "cokol", 0, .06, -.1, 1.52, .12, .64, INK)
    box(r, "czolo", 0, 1.52, .205, 1.4, 1.0, .02, GRAPH, .01)
    for k in SIDES:
        x = k*.36
        rod(r, "talerz", (x, 1.62, .21), (x, 1.62, .235), .32, STEEL, 28)
        rod(r, "tasma", (x, 1.62, .235), (x, 1.62, .27), .24 if k < 0 else .14, WALNUT, 24)
        rod(r, "talerz", (x, 1.62, .27), (x, 1.62, .28), .1, OCHRE, 14)
        for i in range(3):
            a = tau*i/3+k
            beam(r, "szprycha", (x, 1.62, .285), (x+.31*cos(a), 1.62+.31*sin(a), .285), .035, .012, STEEL, up=(0, 0, 1))
    wire(r, [(-.6, 1.5, .25), (-.55, 1.2, .25), (-.2, 1.13, .25), (.2, 1.13, .25), (.45, 1.2, .25), (.49, 1.55, .25)], .012, WALNUT, 4)
    box(r, "glowica", 0, 1.14, .25, .22, .12, .1, OCHRE, .01)
    chunk(r, "pulpit", (0, .92, .36), (1.4, .05, .4), (22, 0, 0), WALNUT)
    screen(r, "tape", -.3, .985, .345, .42, .28, 0, 1.19)
    for i in range(10):
        chunk(r, "klawisz", (.1+.11*(i % 5), .97-.045*(i//5), .31+.11*(i//5)), (.08, .03, .07), (22, 0, 0), CABLES[i % 5])
    for i, x in enumerate((-.5, 0, .5)):
        box(r, "szuflada", x, .42, .205, .46, .62, .03, (SAGE, IVORY, SAGE)[i], .01)
        box(r, "uchwyt", x, .66, .235, .18, .03, .03, STEEL)


@model(5000, (.4, .15, 1))
def run31_rcase(r):
    # Gablota Zbioru R: 14 taśm pod szkłem, piętnaste miejsce czeka; fioletowe światło.
    box(r, "szafka", 0, .45, 0, 1.6, .9, .56, WALNUT, .02)
    box(r, "cokol", 0, .05, 0, 1.62, .1, .58, INK)
    label(r, "zbior", 0, .5, .285, .96, .48)
    for kx in SIDES:
        for kz in SIDES:
            box(r, "slupek", kx*.77, 1.48, kz*.25, .04, 1.16, .04, OCHRE)
    box(r, "dach", 0, 2.09, 0, 1.6, .07, .56, WALNUT, .01)
    box(r, "swiatlo", 0, 2.045, .12, 1.4, .02, .04, VIOLET)
    box(r, "plecy", 0, 1.48, -.24, 1.5, 1.14, .02, PLUM)
    for q, y in enumerate((1.12, 1.66)):
        box(r, "polka", 0, y-.16, -.02, 1.5, .02, .42, STEEL)
        for i in range(8):
            x = -.63+i*.18
            if q == 1 and i == 7:
                continue
            if q == 0 and i == 7:
                box(r, "puste", x, y-.145, .02, .14, .008, .26, AMBER)
                continue
            box(r, "tasma", x, y+.02, .0, .13, .32, .2, (CREAM, IVORY)[i % 2], .006)
            box(r, "pasek", x, y+.06, .102, .1, .07, .004, (PLUM, OCHRE)[(i+q) % 3 == 0])
    for z in (.27, ):
        box(r, "szyba", 0, 1.48, z, 1.5, 1.14, .012, GLASS)


# ───────────── serwis ─────────────

@model(7000, (.45, .3, 1))
def run31_workbench(r):
    # Stół naprawczy 2,4 m pod ścianą: rozebrany serwer, lutownica, mata, lupa, tablica narzędzi.
    box(r, "blat", 0, .9, 0, 2.4, .07, .8, PINE, .01)
    box(r, "mata", -.3, .94, .06, 1.2, .012, .54, SAGE)
    for x in (-1.12, 1.12):
        for z in (-.34, .34):
            box(r, "noga", x, .43, z, .07, .87, .07, STEEL)
    box(r, "polka", 0, .25, 0, 2.2, .04, .7, STEEL)
    for i in range(4):
        box(r, "pojemnik", -.85+i*.55, .4, 0, .42, .26, .5, CABLES[i], .02)
    box(r, "tablica", 0, 1.62, -.37, 2.4, 1.0, .04, GRAPH, .01)
    for i in range(9):
        x = -1.05+i*.16
        h = .18+.05*((i*3) % 4)
        rod(r, "narzedzie", (x, 1.86-h, -.33), (x, 1.86, -.33), .014, STEEL, 6)
        rod(r, "raczka", (x, 1.86-h-.12, -.33), (x, 1.86-h, -.33), .024, CABLES[i % 5], 7)
    box(r, "obudowa", -.35, .99, .05, .5, .09, .62, STEEL, .006)
    box(r, "wnetrze", -.35, 1.036, .05, .44, .006, .56, INK)
    for i in range(6):
        box(r, "kosc", -.52+i*.045, 1.07, -.05, .012, .08, .26, SAGE)
    for i in range(2):
        box(r, "radiator", -.24+i*.13, 1.06, .2, .1, .06, .14, COPPER)
    leds(r, -.35, .99, .361, .36, .024, random.Random(1))
    form(r, "stojak", .62, -.1, [(.935, .07, .07, 0), (.95, .06, .06, 0)], GRAPH, 10)
    wire(r, [(.62, .95, -.1), (.66, 1.05, -.06), (.6, 1.16, 0)], .012, STEEL, 5)
    rod(r, "lutownica", (.6, 1.16, 0), (.5, 1.0, .1), .018, OCHRE, 7)
    # Lampa z lupą.
    wire(r, [(1.05, .94, -.25), (1.0, 1.35, -.2), (.7, 1.55, 0), (.4, 1.4, .1)], .018, IVORY, 6)
    rod(r, "lupa", (.4, 1.36, .1), (.4, 1.4, .1), .13, IVORY, 18)
    rod(r, "szklo", (.4, 1.35, .1), (.4, 1.362, .1), .1, WHITE, 16)
    monitor(r, "mon_b", .72, 1.62, -.345, .56, .34, IVORY)
    label(r, "note_d", .22, 1.62, -.345, .24, .24)
    form(r, "kubek", 1.0, .2, [(.935, .045, .045, 0), (1.04, .05, .05, 0)], PLUM, 10)


@model(5000, (.45, .15, 1))
def run31_shelf(r):
    # Regał części: dyski, wentylatory, zwoje kabli.
    for x in (-.78, .78):
        for z in (-.24, .24):
            box(r, "slupek", x, 1.05, z, .05, 2.1, .05, OCHRE)
    rng = random.Random(21)
    for j, y in enumerate((.12, .62, 1.12, 1.62, 2.08)):
        box(r, "polka", 0, y, 0, 1.6, .035, .54, STEEL)
        if j == 4:
            continue
        x = -.68
        while x < .6:
            k = rng.randrange(4)
            if k == 0:
                w = .3
                box(r, "pudlo", x+w/2, y+.16, 0, w-.03, .28, .42, (PINE, SAGE, CREAM)[rng.randrange(3)], .01)
            elif k == 1:
                w = .26
                for i in range(4):
                    box(r, "dysk", x+w/2, y+.045+i*.05, .02, w-.05, .042, .34, (GRAPH, STEEL)[i % 2], .004)
            elif k == 2:
                w = .34
                for i in range(3):
                    wire(r, ringpts(x+w/2, y+.05+i*.045, 0, .13, "y", 14), .024, CABLES[(i+j) % 5], 5)
            else:
                w = .28
                box(r, "wentylator", x+w/2, y+.14, .1, .24, .24, .08, INK, .01)
                rod(r, "piasta", (x+w/2, y+.14, .14), (x+w/2, y+.14, .155), .04, OCHRE, 8)
                wire(r, ringpts(x+w/2, y+.14, .145, .1, "z", 14), .01, STEEL, 4)
            x += w+.02


@model(5000, (.45, .2, 1))
def run31_shredder(r):
    # Niszczarka wspomnień: lej, walce, pojemnik ze ścinkami taśm.
    box(r, "korpus", 0, .62, 0, 1.1, .9, .8, PLUM, .03)
    box(r, "cokol", 0, .09, 0, 1.0, .18, .7, INK)
    prism(r, "lej", [(-.36, 1.07), (.36, 1.07), (.5, 1.5), (-.5, 1.5)], "x", -.5, .5, IVORY)
    box(r, "gardlo", 0, 1.505, 0, .86, .01, .84, INK)
    for z in (-.14, .14):
        rod(r, "walec", (-.42, 1.44, z), (.42, 1.44, z), .11, STEEL, 10)
        for i in range(8):
            rod(r, "zeby", (-.38+i*.1, 1.44, z), (-.34+i*.1, 1.44, z), .15, OCHRE if i % 2 else STEEL, 6)
    monitor(r, "forget", .26, .8, .4, .4, .27, GRAPH, .03)
    label(r, "forget", -.26, .82, .403, .48, .24)
    box(r, "wylot", 0, .42, .41, .8, .3, .03, INK)
    rng = random.Random(2)
    box(r, "kosz", 0, .16, .62, .9, .3, .42, STEEL, .01)
    for i in range(16):
        x, z = -.38+.76*rng.random(), .46+.32*rng.random()
        wire(r, [(x, .3, z), (x+.05, .36+.08*rng.random(), z+.03), (x+.1*(rng.random()-.5), .31, z+.08)], .009, (WALNUT, INK, CREAM)[i % 3], 4)


# ───────────── socjalny ─────────────

@model(3500, (.45, .15, 1))
def run31_fridge(r):
    # Lodówka, która wie: ekran na drzwiach, magnesy z liter, karteczki.
    box(r, "korpus", 0, 1.0, 0, .84, 1.96, .72, SAGE, .05)
    box(r, "cokol", 0, .03, 0, .76, .06, .64, INK)
    box(r, "szczelina", 0, .68, .362, .82, .02, .01, INK)
    for y, h in ((1.05, .5), (.46, .3)):
        rod(r, "uchwyt", (-.33, y-h/2, .41), (-.33, y+h/2, .41), .018, STEEL, 7)
        for q in (-1, 1):
            rod(r, "kolek", (-.33, y+q*h/2, .36), (-.33, y+q*h/2, .41), .014, STEEL, 6)
    monitor(r, "fridge", .06, 1.5, .36, .54, .36, GRAPH, .02)
    label(r, "note_d", .24, 1.08, .364, .18, .18)
    label(r, "note_b", .06, .98, .366, .16, .16)
    for i, m in enumerate((OCHRE, PLUM, ROYAL, IVORY, OCHRE)):
        box(r, "magnes", -.14+i*.08, .84+.02*(i % 2), .366, .05, .06, .012, m)
    for i in range(3):
        form(r, "sloik", -.25+i*.2, 0, [(1.98, .06, .06, 0), (2.1, .06, .06, 0), (2.12, .065, .065, 0), (2.14, .065, .065, 0)], CABLES[i], 9)


@model(5000, (.45, .2, 1))
def run31_coffee(r):
    # Aneks 2,4 m: ekspres z ankietą, kubki, zlew, szafki.
    box(r, "szafki", 0, .44, 0, 2.4, .8, .6, PLUM, .01)
    box(r, "cokol", 0, .04, -.02, 2.3, .08, .54, INK)
    box(r, "blat", 0, .88, .01, 2.46, .06, .66, WALNUT, .01)
    for i in range(4):
        box(r, "front", -.9+i*.6, .46, .302, .56, .68, .02, (PLUM, IVORY)[i % 2], .01)
        box(r, "uchwyt", -.9+i*.6, .72, .322, .2, .02, .02, OCHRE)
    box(r, "ekspres", -.7, 1.2, -.04, .56, .58, .42, IVORY, .03)
    box(r, "wneka", -.7, 1.06, .172, .4, .22, .01, INK)
    monitor(r, "coffee", -.7, 1.36, .17, .4, .24, GRAPH, .015)
    for x in (-.78, -.62):
        rod(r, "wylewka", (x, 1.15, .2), (x, 1.1, .2), .018, STEEL, 6)
    form(r, "kubek", -.7, .22, [(.91, .045, .045, 0), (1.01, .05, .05, 0)], OCHRE, 10)
    box(r, "zlew", .62, .912, .02, .56, .01, .4, INK)
    box(r, "zlew_rant", .62, .915, -.2, .6, .014, .04, STEEL)
    wire(r, [(.62, .9, -.22), (.62, 1.2, -.22), (.62, 1.26, -.12), (.62, 1.18, -.02)], .018, STEEL, 6)
    for i in range(5):
        form(r, "kubek", .02+i*.1, -.16, [(.91, .04, .04, 0), (1.0, .045, .045, 0)], CABLES[i], 9)
    box(r, "wisz", 0, 1.98, -.13, 2.4, .56, .34, IVORY, .01)
    for i in range(4):
        box(r, "drzwiczki", -.9+i*.6, 1.98, .045, .56, .5, .02, (SAGE, IVORY)[i % 2], .01)
    box(r, "swiatlo", 0, 1.69, 0, 2.2, .02, .05, WHITE)


# ───────────── chłodzenie ─────────────

def tank(opened):
    def build(r):
        # Wanna immersyjna 2,2 × 1,0: płyty w świecącym oleju; wariant z uchyloną klapą i wyjętą płytą.
        box(r, "wanna", 0, .5, 0, 2.2, .84, 1.0, IVORY, .03)
        box(r, "cokol", 0, .06, 0, 2.1, .12, .9, INK)
        for x in (-1.04, 1.04):
            box(r, "zebro", x, .5, 0, .08, .86, 1.04, SAGE)
        box(r, "rant", 0, .94, .47, 2.2, .06, .08, STEEL)
        box(r, "rant", 0, .94, -.47, 2.2, .06, .08, STEEL)
        for k in SIDES:
            box(r, "rant", k*1.07, .94, 0, .08, .06, 1.0, STEEL)
        # Bulaj w boku.
        box(r, "bulaj_rama", -.2, .55, .505, 1.3, .44, .03, OCHRE, .015)
        box(r, "bulaj", -.2, .55, .523, 1.2, .34, .01, GREEN)
        for i in range(9):
            box(r, "cien", -.72+i*.13, .52, .53, .045, .28, .006, SAGE)
        monitor(r, "oil", .8, .66, .5, .36, .27, GRAPH, .03)
        label(r, "oil", .8, .34, .503, .36, .18)
        if opened:
            box(r, "olej", 0, .9, 0, 2.04, .02, .86, GREEN)
            for i in range(13):
                if i == 6:
                    continue
                box(r, "plyta", -.9+i*.15, .94, 0, .045, .12, .74, (GRAPH, PLUM)[i % 3 == 0])
            chunk(r, "klapa", (0, 1.38, -.58), (2.16, .9, .05), (-14, 0, 0), GRAPH)
            chunk(r, "klapa_pas", (0, 1.38, -.55), (2.0, .12, .05), (-14, 0, 0), OCHRE)
            # Płyta ocieka na haku.
            box(r, "wyjeta", 0, 1.42, 0, .05, .62, .74, SAGE, .006)
            for j in range(4):
                box(r, "kosc", .03, 1.22+j*.13, 0, .02, .08, .5, COPPER)
            wire(r, [(0, 1.73, 0), (0, 1.95, 0), (0, 2.02, -.3), (0, 1.86, -.64)], .02, STEEL, 6)
            for z in (-.2, .1, .25):
                ball(r, "kropla", 0, 1.04, z, .02, GREEN, 6, 4)
        else:
            box(r, "klapa", 0, 1.0, 0, 2.16, .07, .98, GRAPH, .015)
            for x in (-.6, .6):
                box(r, "uchwyt", x, 1.055, .3, .3, .04, .05, OCHRE)
            label(r, "crate", 0, 1.037, -.05, .6, .3, 0, pi/2)
        for k in SIDES:
            rod(r, "przylacze", (k*.7, .3, -.5), (k*.7, .3, -.62), .07, SAGE, 10)
            wire(r, [(k*.7, .3, -.6), (k*.7, .12, -.68), (k*.95, .06, -.7)], .05, SAGE, 7)
    return build


named("run31_tank_open", 6000, (.45, .45, 1), tank(True))
named("run31_tank", 4000, (.45, .45, 1), tank(False))


@model(6500, (.5, .2, 1))
def run31_pump(r):
    # Pompa: silnik, spirala, manometr, zawór; 1,7 × 1,3 × 0,9.
    box(r, "rama", 0, .1, 0, 1.7, .14, .84, GRAPH, .01)
    for i in range(9):
        rod(r, "zeberko", (.2+i*.07, .56, 0), (.225+i*.07, .56, 0), .33, SAGE, 18)
    rod(r, "silnik", (.15, .56, 0), (.8, .56, 0), .28, SAGE, 18)
    rod(r, "wal", (-.2, .56, 0), (.18, .56, 0), .06, STEEL, 10)
    box(r, "oslona", .0, .56, 0, .22, .3, .3, OCHRE, .02)
    rod(r, "spirala", (-.52, .56, 0), (-.2, .56, 0), .36, ROYAL, 20)
    rod(r, "kolnierz", (-.62, .56, 0), (-.52, .56, 0), .26, STEEL, 16)
    rod(r, "ssanie", (-.85, .56, 0), (-.62, .56, 0), .15, ROYAL, 12)
    rod(r, "tloczenie", (-.36, .85, .0), (-.36, 1.3, 0), .13, ROYAL, 12)
    rod(r, "kolnierz", (-.36, 1.2, 0), (-.36, 1.26, 0), .19, STEEL, 12)
    for x in (.3, .66):
        box(r, "stopa", x, .22, 0, .14, .14, .56, GRAPH)
    box(r, "stopa", -.36, .22, 0, .3, .12, .5, GRAPH)
    box(r, "puszka", .5, .92, 0, .3, .16, .24, IVORY, .02)
    leds(r, .5, .92, .122, .2, .048, random.Random(6))
    rod(r, "manometr", (-.36, 1.05, .12), (-.36, 1.05, .22), .09, OCHRE, 16)
    rod(r, "tarcza", (-.36, 1.05, .22), (-.36, 1.05, .226), .075, WHITE, 16)
    beam(r, "wskazowka", (-.36, 1.05, .23), (-.32, 1.1, .23), .012, .006, INK, up=(0, 0, 1))
    wire(r, [(.5, .84, -.1), (.5, .6, -.4), (.55, .1, -.42)], .02, INK, 5)


@model(4500, (.5, .3, 1))
def run31_pipes(r):
    # Magistrala chłodu 3 m wzdłuż X: dwie rury na słupach, spód y 0, wierzch 1,05; osłona do pasa.
    for z, y, m in ((-.2, .68, ROYAL), (.2, .68, OCHRE), (0, .3, SAGE)):
        rod(r, "rura", (-1.5, y, z), (1.5, y, z), .17, m, 14)
        for x in (-1.38, 0, 1.38):
            rod(r, "kolnierz", (x-.03, y, z), (x+.03, y, z), .22, STEEL, 14)
    for x in (-.75, .75):
        box(r, "podpora", x, .22, 0, .1, .44, .62, GRAPH)
        box(r, "siodlo", x, .47, 0, .12, .06, .8, GRAPH)
    rod(r, "zawor", (.4, .84, .2), (.4, 1.0, .2), .04, STEEL, 8)
    wire(r, ringpts(.4, 1.02, .2, .13, "y", 16), .018, AMBER if False else IVORY, 5)
    for a in (0, pi/2):
        rod(r, "szprycha", (.4-.13*cos(a), 1.02, .2-.13*sin(a)), (.4+.13*cos(a), 1.02, .2+.13*sin(a)), .012, IVORY, 5)
    label(r, "cold", -.75, .7, -.385, .5, .25, pi)
    label(r, "hot", -.75, .7, .385, .5, .25)


@model(5000, (.5, .2, 1))
def run31_exchanger(r):
    # Wymiennik płytowy 1,4 × 1,9 × 1,0.
    box(r, "podstawa", 0, .08, 0, 1.4, .16, 1.0, GRAPH, .01)
    for x in (-.62, .62):
        box(r, "plyta", x, 1.0, 0, .1, 1.7, .9, SAGE, .02)
    # Płyty czołowe: krzyżulce, rama i tabliczka na bokach.
    for k in SIDES:
        x = k*.672
        for z in (-.36, .36):
            box(r, "rama", x, 1.0, z, .02, 1.5, .06, GRAPH)
        for y in (.34, 1.0, 1.66):
            box(r, "rama", x, y, 0, .02, .06, .72, GRAPH)
        for y0, y1 in ((.36, .98), (1.02, 1.64)):
            beam(r, "krzyz", (x, y0, -.34), (x, y1, .34), .045, .016, GRAPH, up=(1, 0, 0))
    for i in range(22):
        box(r, "lamela", -.52+i*.05, 1.0, 0, .03, 1.5, .8 if i % 2 else .74, (STEEL, IVORY)[i % 2])
    for y in (.3, 1.7):
        for z in (-.4, .4):
            rod(r, "sruba", (-.74, y, z), (.74, y, z), .025, OCHRE, 7)
    for y, z, m in ((1.5, -.22, ROYAL), (1.5, .22, OCHRE), (.5, -.22, OCHRE), (.5, .22, ROYAL)):
        rod(r, "krociec", (.66, y, z), (.86, y, z), .12, m, 12)
        rod(r, "kolnierz", (.82, y, z), (.88, y, z), .17, STEEL, 12)
    box(r, "tabliczka", 0, 1.0, .42, .5, .3, .02, GRAPH)
    label(r, "oil", 0, 1.0, .433, .46, .23)


# ───────────── zasilanie ─────────────

@model(5000, (.45, .15, 1))
def run31_ups(r):
    # UPS: 1,2 × 2,1 × 0,9 z ekranem „11 min”.
    box(r, "korpus", 0, 1.08, 0, 1.2, 2.0, .86, IVORY, .02)
    box(r, "cokol", 0, .05, 0, 1.2, .1, .88, INK)
    for x in (-.3, .3):
        box(r, "drzwi", x, 1.06, .435, .57, 1.86, .02, (GRAPH, IVORY)[x > 0], .01)
        for i in range(7):
            box(r, "zaluzja", x, .3+i*.07, .45, .44, .03, .02, INK)
    monitor(r, "ups", -.3, 1.52, .445, .38, .38, GRAPH, .02)
    label(r, "volt", .3, 1.5, .447, .44, .22)
    leds(r, .3, 1.24, .448, .36, .096, random.Random(3))
    rod(r, "lacznik", (.3, 1.02, .44), (.3, 1.02, .5), .07, OCHRE, 14)
    chunk(r, "pokretlo", (.3, 1.02, .52), (.04, .16, .04), (0, 0, 35), INK)
    box(r, "pas", 0, .86, .452, 1.18, .04, .012, OCHRE)


@model(5000, (.45, .2, 1))
def run31_battery(r):
    # Stojak akumulatorów 1,6 × 1,7 × 0,7.
    for x in (-.78, .78):
        for z in (-.3, .3):
            box(r, "slupek", x, .85, z, .06, 1.7, .06, OCHRE)
    for j in range(3):
        y = .16+j*.56
        box(r, "polka", 0, y, 0, 1.6, .05, .68, STEEL)
        for i in range(6):
            x = -.63+i*.252
            box(r, "ogniwo", x, y+.2, .02, .23, .34, .56, (GRAPH, PLUM)[(i+j) % 2], .015)
            for k, m in ((-.06, OCHRE), (.06, ROYAL)):
                rod(r, "zacisk", (x+k, y+.37, .18), (x+k, y+.41, .18), .025, m, 7)
            if i < 5:
                wire(r, [(x+.06, y+.41, .18), (x+.126, y+.46, .18), (x+.192, y+.41, .18)], .014, COPPER, 5)
            box(r, "wskaznik", x, y+.24, .302, .1, .025, .006, GREEN if (i*j) % 5 else AMBER)


@model(8000, (.5, .2, 1))
def run31_transformer(r):
    # Transformator olejowy 2,0 × 2,3 × 1,3: radiatory, izolatory, konserwator.
    box(r, "kadz", 0, .95, 0, 1.3, 1.5, .86, SAGE, .03)
    box(r, "pokrywa", 0, 1.74, 0, 1.42, .08, .98, GRAPH, .01)
    for k in SIDES:
        box(r, "szyna", 0, .08, k*.36, 1.7, .16, .14, GRAPH)
        for i in range(7):
            box(r, "radiator", k*.86, .95, -.36+i*.12, .34, 1.2, .035, SAGE, .006)
        for y in (.45, 1.45):
            rod(r, "kolektor", (k*.8, y, -.42), (k*.8, y, .42), .05, SAGE, 8)
        for i in range(9):
            box(r, "zebro", -.52+i*.13, .95, k*.47, .03, 1.24, .1, SAGE)
    for i, x in enumerate((-.4, 0, .4)):
        form(r, "izolator", x, .1, [(1.78, .09, .09, 0)]+[(1.82+j*.07, (.1, .065)[j % 2], (.1, .065)[j % 2], 0) for j in range(6)]+[(2.24, .03, .03, 0)], CREAM, 12)
        rod(r, "zacisk", (x, 2.22, .1), (x, 2.32, .1), .025, COPPER, 7)
    rod(r, "konserwator", (-.5, 2.02, -.34), (.5, 2.02, -.34), .15, IVORY, 14)
    for x in (-.35, .35):
        box(r, "wspornik", x, 1.86, -.34, .06, .16, .1, GRAPH)
    box(r, "tabliczka", 0, 1.1, .53, .56, .32, .02, GRAPH)
    label(r, "volt", 0, 1.1, .543, .52, .26)


@model(4000, (.4, .3, 1))
def run31_busbar(r):
    # Szynoprzewód 3 m wzdłuż X, spód y 0; podwieszony na 0,55 m.
    box(r, "korytko", 0, .1, 0, 3.0, .2, .3, OCHRE, .015)
    for x in (-1.0, 0, 1.0):
        box(r, "skrzynka", x, -.04, .0, .3, .26, .36, GRAPH, .02)
        box(r, "lampka", x, -.04, .185, .08, .05, .01, GREEN if x else AMBER)
        box(r, "lampka", x, -.04, -.185, .08, .05, .01, GREEN if x else AMBER)
    for x in (-1.3, 1.3):
        for k in SIDES:
            rod(r, "pret", (x, .1, k*.18), (x, .75, k*.18), .012, STEEL, 5)
        box(r, "trawers", x, .02, 0, .05, .04, .42, STEEL)
    for i in range(8):
        box(r, "zebro", -1.4+i*.4, .1, 0, .03, .22, .33, STEEL)


@model(5500, (.45, .15, 1))
def run31_switchgear(r):
    # Rozdzielnica 2,4 × 2,2 × 0,7: pola odpływowe, schemat ideowy, bezpieczniki.
    box(r, "korpus", 0, 1.12, 0, 2.4, 2.1, .66, GRAPH, .015)
    box(r, "cokol", 0, .05, 0, 2.4, .1, .66, INK)
    for i in range(4):
        x = -.9+i*.6
        box(r, "pole", x, 1.12, .335, .56, 2.0, .02, (SAGE, IVORY)[i % 2], .01)
        for j in range(3):
            y = .4+j*.36
            box(r, "aparat", x, y, .355, .36, .26, .03, INK, .008)
            chunk(r, "dzwignia", (x, y+(.05 if (i+j) % 4 else -.05), .385), (.05, .12, .04), (0, 0, 0), OCHRE)
            box(r, "lampka", x+.13, y+.09, .374, .03, .03, .01, GREEN if (i+j) % 4 else AMBER)
        screen(r, ("vol", "r1", "vol", "r4")[i], x, 1.52, .349, .3, .15)
    # Schemat szyn na wieńcu.
    for i in range(4):
        x = -.9+i*.6
        box(r, "schemat", x, 1.84, .349, .02, .2, .006, OCHRE)
    box(r, "schemat", 0, 1.94, .349, 2.1, .02, .006, OCHRE)
    label(r, "volt", 0, 2.02, .351, .24, .12)
    for i in range(4):
        rod(r, "dlawik", (-.9+i*.6, 2.17, 0), (-.9+i*.6, 2.4, 0), .06, CABLES[i], 9)


# ───────────── podwórze i taras ─────────────

@model(8000, (.5, .2, 1))
def run31_genset(r):
    # Agregat kontenerowy 4,2 × 2,4 × 1,8: żaluzje, tłumik, ekran „paliwa i chęci”.
    box(r, "rama", 0, .12, 0, 4.2, .24, 1.8, GRAPH, .02)
    box(r, "kontener", 0, 1.25, 0, 4.1, 2.0, 1.7, OCHRE, .04)
    for k in SIDES:
        for i in range(2):
            x = -1.1+i*1.5
            box(r, "czerpnia", x, 1.25, k*.86, 1.2, 1.4, .03, INK)
            for j in range(9):
                chunk(r, "zaluzja", (x, .64+j*.15, k*.88), (1.16, .025, .12), (k*30, 0, 0), GRAPH)
        box(r, "drzwi", 1.5, 1.2, k*.862, .7, 1.7, .03, IVORY, .01)
    monitor(r, "gen", 1.5, 1.6, .87, .42, .42, GRAPH, .03)
    box(r, "lampka", 1.5, 1.24, .885, .3, .05, .02, GREEN)
    label(r, "volt", 1.5, .9, .88, .5, .25)
    for i in range(6):
        box(r, "kratka", 2.06, .6+i*.24, 0, .03, .1, 1.3, INK)
    rod(r, "wydech", (-1.5, 2.2, 0), (-1.5, 2.6, 0), .1, STEEL, 12)
    rod(r, "tlumik", (-1.75, 2.62, 0), (-.5, 2.62, 0), .2, STEEL, 14)
    wire(r, [(-.5, 2.62, 0), (-.3, 2.66, 0), (-.22, 2.9, 0)], .09, STEEL, 9)
    for kx in SIDES:
        for kz in SIDES:
            box(r, "naroznik", kx*2.02, 1.25, kz*.82, .12, 2.06, .12, GRAPH)


@model(4000, (.5, .2, 1))
def run31_fuel(r):
    # Zbiornik paliwa 3,0 × 1,6 × 1,3 na siodłach.
    pts = [(-1.45, .1), (-1.36, .45), (-1.2, .6), (1.2, .6), (1.36, .45), (1.45, .1)]
    loft(r, "zbiornik", [[(x, .9+q*cos(a), q*sin(a)) for a in (tau*i/20 for i in range(20))] for x, q in pts], IVORY)
    for x in (-.8, .8):
        box(r, "siodlo", x, .24, 0, .24, .48, 1.1, GRAPH, .01)
        rod(r, "opaska", (x-.05, .9, 0), (x+.05, .9, 0), .62, OCHRE, 20)
    rod(r, "wlaz", (0, 1.45, 0), (0, 1.62, 0), .22, GRAPH, 14)
    rod(r, "odpowietrznik", (.45, 1.45, 0), (.45, 1.85, 0), .04, STEEL, 7)
    for z, yaw in ((.606, 0), (-.606, pi)):
        label(r, "fuel", 0, .92, z, .8, .4, yaw)
    wire(r, [(1.3, .7, .2), (1.5, .4, .3), (1.5, .05, .3)], .05, STEEL, 7)


@model(6000, (.5, .35, 1))
def run31_tower(r):
    # Wieża wentylatorowa 3,0 × 2,7 × 3,0: żaluzje dookoła, dyfuzor; wirnik to osobny run31_fan na y 2,55.
    box(r, "wanna", 0, .22, 0, 3.0, .44, 3.0, GRAPH, .03)
    for kx in SIDES:
        for kz in SIDES:
            box(r, "slup", kx*1.38, 1.2, kz*1.38, .18, 1.6, .18, OCHRE)
    box(r, "rdzen", 0, 1.2, 0, 2.3, 1.5, 2.3, INK)
    for q in range(4):
        a = q*pi/2
        for j in range(7):
            y = .58+j*.21
            c, s = cos(a), sin(a)
            chunk(r, "zaluzja", (1.32*s, y, 1.32*c), (2.6, .03, .2), (30, degrees(a), 0) if q % 2 == 0 else (30, degrees(a), 0), IVORY)
    box(r, "strop", 0, 2.06, 0, 3.0, .14, 3.0, IVORY, .03)
    form(r, "dyfuzor", 0, 0, [(2.12, 1.3, 1.3, 0), (2.3, 1.2, 1.2, 0), (2.7, 1.32, 1.32, 0), (2.7, 1.24, 1.24, 0), (2.3, 1.13, 1.13, 0), (2.14, 1.13, 1.13, 0)], SAGE, 32)
    halo(r, 0, 2.71, 0, 1.28, VIOLET, .03, 32)
    for a in (0, pi/2):
        beam(r, "podpora", (-1.15*cos(a), 2.36, -1.15*sin(a)), (1.15*cos(a), 2.36, 1.15*sin(a)), .06, .06, STEEL)
    rod(r, "silnik", (0, 2.2, 0), (0, 2.46, 0), .16, GRAPH, 12)


@model(1500, (.3, .8, 1))
def run31_fan(r):
    # Wirnik wieży: sześć łopat, promień 1,08.
    rod(r, "piasta", (0, -.05, 0), (0, .1, 0), .18, OCHRE, 14)
    for i in range(6):
        a = tau*i/6
        c, s = cos(a), sin(a)
        loft(r, "lopata", [[((q*c-w*s*u), t*u, (q*s+w*c*u)) for u, t in ((-1, .07), (1, .07), (1, .045), (-1, .095))] for q, w in ((.16, .1), (.6, .19), (1.08, .15))], (IVORY, SAGE)[i % 2])


@model(2600, (.5, .3, 1))
def run31_crate(r):
    # Skrzynia transportowa serwera: osłona 1,3 × 1,1 × 0,9.
    box(r, "skrzynia", 0, .58, 0, 1.24, 1.0, .84, PINE, .01)
    box(r, "paleta", 0, .05, 0, 1.3, .1, .9, WALNUT)
    for kx in SIDES:
        for kz in SIDES:
            box(r, "naroznik", kx*.59, .58, kz*.39, .13, 1.06, .13, SAGE)
    for y in (.16, 1.02):
        for k in SIDES:
            box(r, "listwa", 0, y, k*.43, 1.16, .1, .04, SAGE)
    for z, yaw in ((.425, 0), (-.425, pi)):
        label(r, "crate", 0, .6, z, .7, .35, yaw)


if __name__ == "__main__":
    main("run31")
