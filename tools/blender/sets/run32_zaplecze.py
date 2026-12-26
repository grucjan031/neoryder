"""run32, fabryka chipów, część druga: szatnia, stołówka, pralnia, linia R, wentylatornia, chemia, pompownia, dach hali.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run32_zaplecze.py -- [--only run32_washer] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run32_fabryka import *  # noqa: F403
from run32_fabryka import MODELS, dial, disc_top, feet, flat, hazard, label, monitor, pipe, screen, wheel  # noqa: E402
from run31_wieszcz import ball, chunk, funnel, named, ringpts, smooth  # noqa: E402

MODELS.clear()


# ───────────── wejście i szatnia ─────────────

def suit(r, x, z, y0, m, yaw=0, visor=NAVY):
    """Kombinezon na wieszaku: wieszak na y0 + 1,75, buty przy y0; przód +Z obrócony o `yaw`."""
    ca, sa = cos(yaw), sin(yaw)
    at = lambda u, y, v: (x+u*ca+v*sa, y0+y, z-u*sa+v*ca)  # noqa: E731
    def shell(name, u, v, levels, mat, n=9):
        rings = []
        for y, rx, rz, dv in levels:
            rings.append([at(u+rx*cos(tau*i/n), y, v+dv+rz*sin(tau*i/n)) for i in range(n)])
        loft(r, name, rings, mat)
    shell("tulow", 0, 0, [(.78, .2, .12, 0), (1.05, .21, .13, .01), (1.35, .23, .14, .01), (1.5, .17, .1, 0), (1.54, .08, .07, 0)], m)
    for k in SIDES:
        shell("nogawka", k*.1, 0, [(.06, .075, .08, 0), (.1, .085, .09, 0), (.5, .09, .1, .01), (.82, .11, .12, 0)], m, 7)
        shell("but", k*.1, .04, [(0, .075, .13, 0), (.05, .07, .12, 0), (.12, .06, .07, -.03)], HONEY, 7)
        shell("rekaw", k*.27, 0, [(.72, .045, .05, .03), (1.0, .06, .06, .02), (1.3, .07, .08, 0), (1.47, .05, .06, 0)], m, 7)
        shell("rekawiczka", k*.27, .03, [(.6, .035, .04, 0), (.72, .05, .05, 0)], LILAC, 6)
    shell("kaptur", 0, .01, [(1.52, .1, .1, 0), (1.62, .13, .14, 0), (1.74, .1, .11, 0), (1.79, .03, .03, 0)], m)
    chunk(r, "wizjer", at(0, 1.645, .14), (.17, .07, .03), (0, yaw*180/pi, 0), visor)
    wire(r, [at(0, 1.78, 0), at(0, 1.88, 0)], .012, SILVER, 5)


@model(9000, (.4, .1, 1))
def run32_suits(r):
    # Wieszak ścienny z czterema kombinezonami, 2,4 m, tył z = 0; półka z kapturami.
    box(r, "tablica", 0, 1.5, .03, 2.4, 1.3, .06, MINT, .02)
    box(r, "polka", 0, 2.2, .24, 2.4, .05, .46, SILVER, .01)
    rod(r, "drazek", (-1.15, 2.0, .3), (1.15, 2.0, .3), .025, SILVER, 8)
    for i, (x, m, y) in enumerate(((-.88, CREAM, .09), (-.3, CREAM, .12), (.29, MINT, .09), (.88, CREAM, .11))):
        suit(r, x, .3, y, m, (.12, -.08, .05, -.15)[i], NAVY)
    for i in range(5):
        form(r, "czepek", -.9+i*.42, .24, [(2.225, .11, .11, 0), (2.32, .1, .1, 0), (2.38, .04, .04, 0)], (CREAM, LILAC)[i % 2], 9)
    box(r, "lawka", 0, .03, .3, 2.4, .06, .56, COAL, .01)
    label(r, "names", 0, 1.98, .064, 2.2, .14)


@model(5000, (.4, .12, 1))
def run32_lockers(r):
    # Szafki 1,8 × 2,1 × 0,5; jedna otwarta, z kapciami i kanapką. Tył z = -0,25.
    box(r, "cokol", 0, .05, 0, 1.8, .1, .48, COAL)
    for i in range(6):
        for j in range(2):
            x, y = -.75+i*.3, .6+j*1.0
            if (i, j) == (2, 1):
                box(r, "wnetrze", x, y, -.22, .29, .98, .04, COAL)
                box(r, "bok", x-.14, y, 0, .01, .98, .46, CREAM)
                box(r, "bok", x+.14, y, 0, .01, .98, .46, CREAM)
                chunk(r, "drzwi", (x-.2, y, .36), (.28, .96, .02), (0, 68, 0), HONEY)
                box(r, "polka", x, y+.1, 0, .27, .02, .4, SILVER)
                box(r, "kanapka", x, y+.145, .08, .16, .07, .13, HONEY, .01)
                form(r, "termos", x+.08, -.05, [(y+.11, .04, .04, 0), (y+.33, .04, .04, 0), (y+.36, .025, .025, 0)], VIOLET, 8)
                form(r, "ubranie", x, 0, [(y-.4, .09, .1, 0), (y-.1, .11, .12, 0), (y+.05, .03, .03, 0)], COBALT, 8)
                continue
            m = (MINT, CREAM, HONEY, MINT, LILAC, CREAM)[(i+j*3) % 6]
            box(r, "szafka", x, y, 0, .285, .98, .48, m, .012)
            for q in range(3):
                box(r, "szczelina", x, y+.36-q*.05, .243, .16, .015, .01, COAL)
            box(r, "zamek", x+.09, y, .25, .04, .09, .02, SILVER)
            label(r, "s%d" % (1+(i*3+j*5) % 10), x, y+.13, .246, .12, .12)
    box(r, "wierzch", 0, 2.13, 0, 1.84, .06, .5, SILVER, .01)
    skin(r, "z", -.24, 1.74, .16, 2.04, fill=COBALT, tag="gown", cols=3)
    for x in (-.9, .9):
        skin(r, "x", x, .42, .16, 2.04, rim=HONEY)


@model(4500, (.4, .35, 1))
def run32_shoebench(r):
    # Ławka graniczna 2 m: z jednej strony buty z ulicy, z drugiej czyste; środkiem żółta linia.
    box(r, "siedzisko", 0, .46, 0, 2.0, .07, .42, WALNUT, .02)
    for x in (-.92, 0, .92):
        box(r, "noga", x, .22, 0, .06, .44, .4, COAL, .01)
    box(r, "polka", 0, .17, 0, 1.9, .03, .38, SILVER)
    box(r, "linia", 0, .499, 0, 2.0, .006, .05, HONEY)
    rng = random.Random(7)
    for i in range(7):
        x = -.78+i*.26
        clean = i % 3 != 1
        for k in SIDES:
            m = CREAM if clean else (NAVY, WALNUT, COBALT)[rng.randrange(3)]
            chunk(r, "but", (x+k*.05, .225, .08*(1 if clean else -1)), (.08, .07, .24), (0, rng.random()*14-7, 0), m)
            chunk(r, "cholewka", (x+k*.05, .29, .0), (.075, .1, .1), (0, rng.random()*10-5, 0), m)


@model(1500, (.4, .1, 1))
def run32_airleaf(r):
    # Skrzydło śluzy 2,2 × 2,5 m, przesuwne, dwustronne, spód y 0.
    box(r, "plyta", 0, 1.25, 0, 2.2, 2.5, .1, CREAM, .02)
    for k in SIDES:
        box(r, "ramka", 0, 1.62, k*.055, 1.5, 1.1, .02, HONEY, .02)
        box(r, "szyba", 0, 1.62, k*.066, 1.36, .96, .008, NAVY)
        box(r, "poswiata", 0, 2.06, k*.072, 1.3, .03, .006, AMBER)
        yaw = 0 if k > 0 else pi
        label(r, "door", 0, .72, k*.056, 1.2, .6, yaw)
        hazard(r, -1.08, 1.08, .12, k*.056, .16, yaw)


@model(3500, (.45, .2, 1))
def run32_shower_arch(r):
    # Brama dmuchaw 2,4 × 2,7 × 1,0: dysze po bokach i w stropie, lampa stanu.
    for k in SIDES:
        box(r, "bok", k*1.1, 1.3, 0, .2, 2.6, 1.0, CREAM, .03)
        for i in range(5):
            for z in (-.28, .28):
                rod(r, "dysza", (k*1.0, .5+i*.42, z), (k*.95, .5+i*.42, z), .06, SILVER, 10)
                rod(r, "otwor", (k*.95, .5+i*.42, z), (k*.946, .5+i*.42, z), .03, COAL, 8)
        for kz in SIDES:
            label(r, "gown", k*1.1, 1.6, kz*.503, .18, .09, 0 if kz > 0 else pi)
    box(r, "gora", 0, 2.68, 0, 2.4, .26, 1.0, HONEY, .03)
    for x in (-.6, 0, .6):
        rod(r, "dysza", (x, 2.55, 0), (x, 2.5, 0), .08, SILVER, 10)
    for kz in SIDES:
        box(r, "zar", 0, 2.68, kz*.505, 1.4, .08, .02, GREEN)
    box(r, "prog", 0, .01, 0, 2.0, .02, .96, FILTER)


@model(3000, (.4, .12, 1))
def run32_ghostdoor(r):
    # „Tych drzwi nie ma”: skrzydło 1,1 × 2,3 podparte gaśnicą, przy krawędzi otworu; otwarte na oścież.
    box(r, "skrzydlo", 0, 1.15, 0, 1.1, 2.3, .06, CREAM, .015)
    box(r, "szyba", 0, 1.62, 0, .6, .6, .07, GLASS)
    for k in SIDES:
        yaw = 0 if k > 0 else pi
        label(r, "door", 0, 1.02, k*.034, .84, .42, yaw)
        box(r, "klamka", .42, 1.08, k*.07, .14, .03, .03, SILVER)
        hazard(r, -.53, .53, .14, k*.034, .12, yaw)
    form(r, "gasnica", .34, .16, [(0, .085, .085, 0), (.42, .085, .085, 0), (.5, .04, .04, 0), (.55, .03, .03, 0)], HONEY, 10)
    wire(r, [(.34, .54, .16), (.44, .5, .2), (.45, .28, .24)], .014, COAL, 5)
    box(r, "pas", .34, .24, .16, .18, .1, .18, CREAM, .02)


@model(6500, (.45, .25, 1))
def run32_gatedesk(r):
    # Lada przepustek 2,6 × 1,1 × 0,9: obsługa od -Z, klient od +Z.
    form_pts = [(-1.3, -.4), (1.3, -.4), (1.3, .25), (1.05, .45), (-1.05, .45), (-1.3, .25)]
    prism(r, "lada", form_pts, "y", 0, 1.0, CREAM)
    prism(r, "blat", [(x*1.03, z*1.05) for x, z in form_pts], "y", 1.0, 1.06, WALNUT)
    box(r, "cokol", 0, .07, .46, 2.0, .14, .03, NAVY)
    box(r, "listwa", 0, .8, .462, 2.04, .05, .02, AMBER)
    label(r, "logo", 0, .48, .458, .9, .45)
    skin(r, "z", -.4, 2.5, .08, .94, rim=SILVER, fill=MINT, cols=4)
    for x in (-1.3, 1.3):
        skin(r, "x", x, .6, .08, .94, c=-.08, rim=HONEY, fill=MINT)
    chunk(r, "monitor", (-.6, 1.34, -.05), (.62, .4, .04), (0, 0, 0), COAL)
    screen(r, "m4", -.6, 1.34, -.073, .56, .35, pi)
    label(r, "robot", -.6, 1.34, -.028, .4, .2)
    rod(r, "noga", (-.6, 1.06, -.05), (-.6, 1.16, -.05), .03, COAL, 8)
    flat(r, "keys", -.6, 1.064, -.26, .4, .16, pi)
    form(r, "kubek", .05, -.1, [(1.06, .04, .04, 0), (1.15, .045, .045, 0)], HONEY, 9)
    form(r, "dzwonek", .55, .2, [(1.06, .08, .08, 0), (1.1, .07, .07, 0), (1.13, .02, .02, 0), (1.15, .02, .02, 0)], SILVER, 12)
    flat(r, "note_a", .85, 1.064, .05, .2, .2, .2)
    box(r, "kuweta", .95, 1.1, -.22, .4, .08, .28, MINT, .02)
    for i in range(3):
        chunk(r, "przepustka", (.88+i*.06, 1.145+i*.006, -.22+i*.03), (.14, .005, .09), (0, i*22, 0), (CREAM, HONEY, LILAC)[i])


# ───────────── stołówka ─────────────

@model(6500, (.45, .35, 1))
def run32_messtable(r):
    # Stół 2,2 × 0,85 z dwiema ławami i tacami; jedna taca ma wieżę z cukru.
    box(r, "blat", 0, .74, 0, 2.2, .06, .8, CREAM, .02)
    box(r, "obrzeze", 0, .735, 0, 2.22, .03, .82, HONEY, .01)
    for x in (-.8, .8):
        box(r, "noga", x, .37, 0, .1, .7, .5, COAL, .02)
        box(r, "poprzeczka", x, .3, 0, .06, .06, 1.7, COAL)
    for k in SIDES:
        box(r, "lawa", 0, .44, k*.72, 2.1, .06, .34, MINT, .02)
        for x in (-.8, .8):
            box(r, "podpora", x, .21, k*.72, .06, .42, .26, COAL)
    for i, (x, z, a) in enumerate(((-.7, .18, .06), (.1, -.18, 3.1), (.75, .2, -.1))):
        chunk(r, "taca", (x, .782, z), (.44, .018, .32), (0, a*180/pi, 0), (HONEY, LILAC, COBALT)[i])
        form(r, "miska", x-.08, z, [(.79, .05, .05, 0), (.83, .09, .09, 0), (.85, .095, .095, 0)], CREAM, 12)
        rod(r, "zupa", (x-.08, .84, z), (x-.08, .846, z), .08, (HONEY, GREEN, HONEY)[i], 12)
        form(r, "kubek", x+.14, z+.06, [(.79, .035, .035, 0), (.88, .04, .04, 0)], (MINT, CREAM, HONEY)[i], 8)
        chunk(r, "chleb", (x+.13, .805, z-.08), (.11, .03, .08), (0, 20, 0), WALNUT)
    for i in range(5):
        chunk(r, "cukier", (.42, .79+i*.04, -.2), (.045, .038, .045), (0, i*9, 0), CREAM)


@model(9000, (.4, .3, 1))
def run32_counter(r):
    # Bufet 3,6 × 0,95: kociołki, szyba na kichnięcia, taśma na tace, menu osobno. Klient od +Z.
    box(r, "korpus", 0, .45, 0, 3.6, .9, .9, MINT, .03)
    box(r, "cokol", 0, .06, .01, 3.56, .12, .92, COAL)
    box(r, "blat", 0, .92, 0, 3.7, .06, 1.0, SILVER, .015)
    for i in range(6):
        box(r, "panel", -1.5+i*.6, .5, .455, .5, .56, .02, (CREAM, HONEY)[i % 2], .02)
    for i in range(3):
        rod(r, "szyna", (-1.8, .84, .56+i*.07), (1.8, .84, .56+i*.07), .014, SILVER, 6)
    for x in (-1.5, 0, 1.5):
        beam(r, "wspornik", (x, .8, .45), (x, .82, .72), .04, .03, COAL)
    for i, m in enumerate((HONEY, GREEN, WALNUT, CREAM)):
        x = -1.25+i*.66
        form(r, "kociol", x, -.05, [(.95, .24, .24, 0), (1.14, .27, .27, 0), (1.16, .29, .29, 0), (1.165, .25, .25, 0)], COAL, 16)
        rod(r, "zupa", (x, 1.14, -.05), (x, 1.17, -.05), .24, m, 16)
        beam(r, "chochla", (x+.08, 1.16, 0), (x+.3, 1.5, .1), .02, .02, SILVER)
    rng = random.Random(5)
    for i in range(6):
        ball(r, "pieczywo", 1.25+(i % 3)*.15, 1.0+(i//3)*.08, -.1+rng.random()*.12, .075, HONEY, 8, 5)
    box(r, "kosz", 1.4, .98, -.05, .6, .06, .4, WALNUT, .01)
    for x in (-1.75, 1.75):
        beam(r, "slupek", (x, .95, .28), (x, 1.55, .16), .03, .03, SILVER)
    beam(r, "szyba", (0, 1.12, .27), (0, 1.55, .17), 3.5, .012, GLASS, up=(0, 0, 1))
    rod(r, "porecz", (-1.75, 1.55, .16), (1.75, 1.55, .16), .018, SILVER, 6)
    label(r, "soup", -.9, .5, .47, .5, .25)
    label(r, "tray", .9, .5, .47, .5, .25)
    skin(r, "z", -.45, 3.5, .14, .84, rim=SILVER, fill=CREAM, cols=4)
    for x in (-1.8, 1.8):
        skin(r, "x", x, .8, .14, .84, fill=CREAM)


@model(2500, (.4, .1, 1))
def run32_menu(r):
    # Tablica menu na ścianę 1,1 × 1,7, spód y 0, tył z = 0, z lampką.
    box(r, "rama", 0, .85, .03, 1.16, 1.72, .06, WALNUT, .02)
    screen(r, "menu", 0, .85, .066, 1.06, 1.59)
    rod(r, "lampka", (-.4, 1.8, .2), (.4, 1.8, .2), .03, AMBER, 8)
    for k in SIDES:
        wire(r, [(k*.3, 1.7, .04), (k*.3, 1.8, .1), (k*.3, 1.8, .2)], .012, COAL, 5)


@model(3500, (.4, .2, 1))
def run32_trayrack(r):
    # Wózek na tace 0,7 × 1,7 × 0,6.
    for kx in SIDES:
        for kz in SIDES:
            box(r, "slup", kx*.32, .88, kz*.27, .035, 1.6, .035, SILVER)
            rod(r, "kolko", (kx*.32-.02, .05, kz*.27), (kx*.32+.02, .05, kz*.27), .05, COAL, 8)
    for i in range(9):
        y = .2+i*.17
        for k in SIDES:
            box(r, "prowadnica", k*.3, y-.02, 0, .03, .02, .54, SILVER)
        if i in (2, 6):
            continue
        box(r, "taca", 0, y, 0, .56, .018, .5, (HONEY, LILAC, COBALT, MINT)[i % 4], .008)
        if i % 2:
            form(r, "miska", -.1, 0, [(y+.01, .04, .04, 0), (y+.06, .09, .09, 0)], CREAM, 9)
            form(r, "kubek", .14, .08, [(y+.01, .035, .035, 0), (y+.09, .04, .04, 0)], CREAM, 8)
    box(r, "wierzch", 0, 1.7, 0, .7, .03, .6, SILVER, .01)


# ───────────── pralnia ─────────────

@model(3500, (.45, .2, 1))
def run32_washer(r):
    # Pralka przemysłowa 1,3 × 2,0 × 1,1; bęben (oś y 0,95, z 0,42) kręci się osobno.
    box(r, "korpus", 0, 1.0, -.05, 1.3, 2.0, 1.0, CREAM, .05)
    box(r, "cokol", 0, .06, 0, 1.26, .12, .98, COAL)
    rod(r, "wneka", (0, .95, .44), (0, .95, .452), .46, COAL, 24)
    wire(r, ringpts(0, .95, .47, .49, "z", 28), .05, SILVER, 7)
    box(r, "zawias", -.55, .95, .47, .12, .22, .05, SILVER, .01)
    box(r, "klamka", .56, .95, .5, .08, .2, .06, HONEY, .015)
    box(r, "pulpit", 0, 1.76, .46, 1.2, .36, .06, NAVY, .02)
    screen(r, "wash", .3, 1.76, .494, .4, .3)
    for i in range(3):
        rod(r, "pokretlo", (-.45+i*.2, 1.76, .49), (-.45+i*.2, 1.76, .53), .055, (HONEY, MINT, LILAC)[i], 10)
    pipe(r, [(-.4, 1.95, -.4), (-.4, 2.4, -.4), (-.4, 2.4, -.55)], .05, COBALT, 7)
    for x in (-.65, .65):
        skin(r, "x", x, .84, .18, 1.86, c=-.05, fill=MINT)
    skin(r, "z", -.55, 1.14, .18, 1.86, fill=MINT, cols=2)


@model(1500, (.4, .1, 1))
def run32_washdrum(r):
    # Bęben z kombinezonami, oś Z, początek w środku.
    rod(r, "tyl", (0, 0, -.02), (0, 0, 0), .44, SILVER, 20)
    for i in range(3):
        a = tau*i/3
        chunk(r, "zebro", (.32*cos(a), .32*sin(a), .03), (.22, .06, .05), (0, 0, a*180/pi), COAL)
    for i, m in enumerate((CREAM, MINT, CREAM, LILAC, CREAM)):
        a = tau*i/5+.5
        form(r, "pranie", .2*cos(a), .045, [(.2*sin(a)-.13, .06, .02, 0), (.2*sin(a), .14, .04, .01), (.2*sin(a)+.12, .05, .02, 0)], m, 8)


@model(3000, (.5, .1, 1))
def run32_suitride(r):
    # Kombinezon jadący na kolejce pralni: początek w styku z szyną, spód y -2,0, przód +Z.
    box(r, "wozek", 0, -.05, 0, .12, .08, .22, COAL)
    wire(r, [(0, -.06, 0), (0, -.14, 0)], .014, SILVER, 5)
    beam(r, "wieszak", (-.24, -.36, 0), (0, -.16, 0), .025, .025, SILVER)
    beam(r, "wieszak", (.24, -.36, 0), (0, -.16, 0), .025, .025, SILVER)
    suit(r, 0, 0, -2.0, CREAM, 0, NAVY)
    label(r, "s7", 0, -.86, .16, .16, .16)


@model(3500, (.45, .2, 1))
def run32_steampress(r):
    # Tunel prasujący 1,4 × 2,6 × 2,0 dla kombinezonów (jazda wzdłuż Z, prześwit x ±0,5, y do 2,45).
    for k in SIDES:
        box(r, "bok", k*.66, 1.3, 0, .24, 2.6, 2.0, HONEY, .04)
        for i in range(4):
            box(r, "krata", k*.785, .7+i*.35, 0, .02, .2, 1.5, COAL)
        dial(r, k*.66, 2.2, 1.0, .09)
    for k in SIDES:
        box(r, "gora", k*.36, 2.62, 0, .5, .12, 2.0, CREAM, .02)
    label(r, "steam", .785, 2.2, 0, .8, .4, pi/2)
    label(r, "steam", -.785, 2.2, 0, .8, .4, -pi/2)
    for z in (-1.0, 1.0):
        for k in SIDES:
            box(r, "zar", k*.53, 1.4, z*.97, .02, 1.8, .04, AMBER)


@model(3000, (.45, .3, 1))
def run32_hamper(r):
    # Kosz na pranie na kółkach: 1,1 × 1,0 × 0,75, z górą kombinezonów.
    for k in SIDES:
        box(r, "bok", k*.52, .55, 0, .04, .75, .72, COBALT, .01)
        box(r, "czolo", 0, .55, k*.35, 1.06, .75, .04, COBALT, .01)
        for x in (-.44, .44):
            rod(r, "kolko", (x-.03, .07, k*.28), (x+.03, .07, k*.28), .07, COAL, 9)
        rod(r, "rant", (-.54, .93, k*.36), (.54, .93, k*.36), .025, SILVER, 7)
    box(r, "dno", 0, .18, 0, 1.04, .05, .7, COAL)
    rng = random.Random(12)
    box(r, "sterta", 0, .72, 0, .98, .3, .64, CREAM, .1)
    for i in range(9):
        x, z = -.36+(i % 3)*.36, -.18+(i//3)*.18
        form(r, "tkanina", x, z, [(.8, .2, .14, 0), (.9+rng.random()*.08, .15, .11, .02), (1.0+rng.random()*.06, .04, .04, 0)], (CREAM, MINT, CREAM, LILAC)[i % 4], 8)
    wire(r, smooth([(.4, .95, .3), (.56, .8, .4), (.6, .5, .42), (.56, .34, .44)]), .04, CREAM, 6)


# ───────────── linia R ─────────────

@model(1600, (.5, .4, 1))
def run32_collarride(r):
    # Obroża serii R na stojaku, jedzie po taśmie; spód y 0, przód +Z.
    box(r, "podstawka", 0, .025, 0, .4, .05, .36, COAL, .01)
    form(r, "szyja", 0, 0, [(.05, .13, .12, 0), (.1, .08, .08, 0), (.3, .075, .075, 0), (.42, .1, .09, .02), (.46, .04, .04, .02)], CREAM, 12)
    wire(r, ringpts(0, .23, 0, .115, "y", 20), .032, COAL, 7)
    wire(r, ringpts(0, .262, 0, .118, "y", 20), .009, VIOLET, 5)
    box(r, "uklad", 0, .23, .14, .09, .08, .04, HONEY, .01)
    box(r, "oko", 0, .23, .162, .045, .035, .01, VIOLET)


@model(8000, (.45, .2, 1))
def run32_rchair(r):
    # Fotel dopasowania obroży: pusty, z rozpiętymi pasami, obręcz na ramieniu, monitor „14 / 13”.
    rod(r, "stopa", (0, 0, 0), (0, .08, 0), .5, COAL, 18)
    rod(r, "slupek", (0, .08, 0), (0, .45, 0), .1, SILVER, 10)
    box(r, "siedzisko", 0, .52, .05, .62, .14, .62, LILAC, .05)
    chunk(r, "oparcie", (0, .98, -.33), (.58, .86, .13), (-14, 0, 0), LILAC)
    chunk(r, "zaglowek", (0, 1.52, -.47), (.34, .22, .12), (-14, 0, 0), CREAM)
    for k in SIDES:
        box(r, "podlokietnik", k*.4, .78, .02, .11, .07, .56, COAL, .02)
        rod(r, "wspornik", (k*.4, .5, -.05), (k*.4, .76, -.05), .025, SILVER, 6)
        wire(r, ringpts(k*.4, .84, .18, .075, "z", 10, 0, pi), .018, HONEY, 6)
        wire(r, smooth([(k*.33, .6, .25), (k*.44, .42, .36), (k*.38, .2, .42)]), .02, HONEY, 6)
    box(r, "podnozek", 0, .3, .55, .5, .07, .3, COAL, .02)
    # Ramię z obrożą nad zagłówkiem.
    pipe(r, smooth([(.48, .1, -.5), (.52, 1.4, -.62), (.3, 1.95, -.5), (.05, 1.92, -.38)]), .035, SILVER, 7)
    wire(r, ringpts(0, 1.8, -.36, .13, "y", 18), .03, COAL, 7)
    wire(r, ringpts(0, 1.835, -.36, .133, "y", 18), .009, VIOLET, 5)
    monitor(r, "rser", -.62, 1.3, -.3, .44, .33, .35)
    rod(r, "maszt", (-.63, 0, -.32), (-.63, 1.14, -.32), .025, COAL, 6)
    rod(r, "talerz", (-.63, 0, -.32), (-.63, .04, -.32), .2, COAL, 12)


@model(6500, (.4, .12, 1))
def run32_rcase(r):
    # Gablota 14 obroży (ostatni hak pusty): 2,4 × 2,2 × 0,45, tył z = -0,22; odjeżdża od wnęki.
    box(r, "szafa", 0, 1.1, -.04, 2.4, 2.2, .34, NAVY, .03)
    box(r, "tlo", 0, 1.25, .135, 2.2, 1.6, .012, LILAC)
    for k in SIDES:
        box(r, "bok", k*1.17, 1.1, .16, .06, 2.2, .1, HONEY, .01)
    for y in (.4, 2.12):
        box(r, "bok", 0, y, .16, 2.4, .07, .1, HONEY, .01)
    for i in range(14):
        x, y = -.93+(i % 7)*.31, 1.72-(i//7)*.75
        rod(r, "hak", (x, y+.1, .14), (x, y+.1, .2), .012, SILVER, 6)
        if i < 13:
            wire(r, ringpts(x, y-.02, .18, .1, "z", 14), .024, COAL, 6)
            box(r, "uklad", x, y-.12, .19, .06, .05, .03, (VIOLET if i in (4, 9) else SILVER), .006)
        box(r, "tabliczka", x, y-.23, .145, .16, .05, .01, CREAM)
    label(r, "collar", 0, .2, .135, 1.0, .25)
    box(r, "zar", 0, 2.06, .19, 2.0, .025, .03, VIOLET)


# ───────────── wentylatory ─────────────

@model(3500, (.4, .1, 1))
def run32_fanframe(r):
    # Ściana wentylatora 3,4 × 3,5 × 0,6, tył z = 0; wirnik osobno (oś y 1,75, z 0,3).
    for i in range(4):
        a = pi/4+i*pi/2
        chunk(r, "naroze", (1.42*cos(a)*1.02, 1.75+1.42*sin(a)*1.02, .3), (.9, .5, .56), (0, 0, a*180/pi+90), COBALT)
    for k in SIDES:
        box(r, "rama", k*1.6, 1.75, .3, .2, 3.5, .6, COBALT, .02)
        box(r, "rama", 0, 1.75+k*1.65, .3, 3.4, .2, .6, COBALT, .02)
    wire(r, ringpts(0, 1.75, .56, 1.4, "z", 32), .06, HONEY, 6)
    box(r, "tyl", 0, 1.75, .04, 3.2, 3.3, .06, COAL)
    for q in (.5, .95):
        wire(r, ringpts(0, 1.75, .59, q, "z", 24), .014, SILVER, 4)
    for i in range(4):
        a = i*pi/4
        rod(r, "krata", (-1.4*cos(a), 1.75-1.4*sin(a), .58), (1.4*cos(a), 1.75+1.4*sin(a), .58), .016, SILVER, 5)


@model(1500, (.4, .1, 1))
def run32_fanrotor(r):
    # Wirnik promień 1,28, oś Z, początek w środku.
    rod(r, "piasta", (0, 0, -.14), (0, 0, .14), .24, HONEY, 16)
    rod(r, "kolpak", (0, 0, .14), (0, 0, .2), .24, COAL, 16, .1)
    for i in range(6):
        a = tau*i/6
        c, s = cos(a), sin(a)
        rings = []
        for q, w, t in ((.2, .13, .12), (.7, .24, .1), (1.22, .3, .05)):
            rings.append([(q*c-w*s*u, q*s+w*c*u, t*u+d) for u, d in ((-1, -.015), (1, -.015), (1, .015), (-1, .015))])
        loft(r, "lopata", rings, SILVER)


@model(3500, (.4, .15, 1))
def run32_filterbank(r):
    # Regał filtrów 2,4 × 2,6 × 0,7: kasety, jedna wysunięta i czarna od brudu.
    box(r, "rama", 0, 1.3, -.1, 2.4, 2.6, .5, COAL, .02)
    for i in range(3):
        for j in range(3):
            x, y = -.76+i*.76, .48+j*.82
            out = .22 if (i, j) == (1, 1) else 0
            m = COAL if out else (FILTER, CREAM)[(i+j) % 2]
            box(r, "kaseta", x, y, .1+out, .7, .74, .24, HONEY if out else SILVER, .015)
            for q in range(7):
                box(r, "falda", x-.27+q*.09, y, .225+out, .05, .62, .03, m)
    label(r, "s4", 1.0, 2.45, .16, .2, .2)
    monitor(r, "air", -.4, 2.78, .0, .8, .4)
    skin(r, "z", -.35, 2.3, .1, 2.5, rim=HONEY, fill=COBALT, tag="steam", cols=3)
    for x in (-1.2, 1.2):
        skin(r, "x", x, .42, .1, 2.5, c=-.1, rim=HONEY, fill=COBALT)


@model(3500, (.5, .3, 1))
def run32_duct(r):
    # Kanał wentylacyjny 3 m wzdłuż Z, oś y 0, przekrój 0,9 × 0,7, kołnierze i nawiewnik.
    box(r, "kanal", 0, 0, 0, .9, .7, 3, SILVER, .02)
    for z in (-1.46, 0, 1.46):
        box(r, "kolnierz", 0, 0, z, 1.0, .8, .07, COAL, .01)
    for k in SIDES:
        beam(r, "przetloczenie", (k*.455, -.28, -1.4), (k*.455, .28, -.08), .03, .012, HONEY, up=(1, 0, 0))
        beam(r, "przetloczenie", (k*.455, .28, .08), (k*.455, -.28, 1.4), .03, .012, HONEY, up=(1, 0, 0))
    for z in (-.75, .75):
        box(r, "nawiewnik", 0, -.4, z, .6, .12, .6, CREAM, .02)
        for i in range(4):
            box(r, "lamela", -.2+i*.133, -.465, z, .03, .01, .5, COAL)


# ───────────── chemia i dół ─────────────

@model(4500, (.45, .15, 1))
def run32_silo(r):
    # Zbiornik chemii: średnica 2,0, wysokość 3,5, w wannie; drabinka, poziomowskaz.
    rod(r, "wanna", (0, 0, 0), (0, .4, 0), 1.18, COAL, 20)
    rod(r, "ciecz", (0, .4, 0), (0, .41, 0), 1.1, MINT, 20)
    form(r, "zbiornik", 0, 0, [(.4, .9, .9, 0), (2.9, .9, .9, 0), (3.25, .7, .7, 0), (3.4, .25, .25, 0)], CREAM, 20)
    for y in (.8, 1.7, 2.6):
        rod(r, "obrecz", (0, y, 0), (0, y+.08, 0), .925, HONEY, 20)
    box(r, "wodowskaz", .3, 1.75, .88, .09, 1.6, .06, SILVER)
    box(r, "poziom", .3, 1.5, .915, .05, 1.0, .01, GREEN)
    label(r, "acid", -.32, 2.15, .875, .7, .35, -.35)
    label(r, "chem", -.32, 1.3, .875, .7, .35, -.35)
    pipe(r, [(0, 3.35, 0), (0, 3.5, 0), (0, 3.5, -1.05), (0, .5, -1.05)], .07, MINT, 8)
    for x in (.62, .92):
        rod(r, "drabina", (x, .4, .74-(x-.62)*.5), (x, 3.0, .74-(x-.62)*.5), .02, COAL, 5)
    for i in range(8):
        rod(r, "szczebel", (.62, .6+i*.3, .74), (.92, .6+i*.3, .59), .014, COAL, 5)


@model(5000, (.45, .25, 1))
def run32_scrubber(r):
    # Płuczka spalin: dwie kolumny, wentylator ślimakowy, komin przez strop; 2,6 × 3,6 × 1,4.
    box(r, "rama", 0, .15, 0, 2.6, .3, 1.4, COAL, .02)
    for x, m in ((-.75, MINT), (.25, LILAC)):
        form(r, "kolumna", x, 0, [(.3, .44, .44, 0), (2.6, .44, .44, 0), (2.9, .25, .25, 0), (3.1, .16, .16, 0)], m, 16)
        for y in (.7, 1.6, 2.4):
            rod(r, "obrecz", (x, y, 0), (x, y+.07, 0), .47, SILVER, 16)
        rod(r, "wizjer", (x, 1.2, .42), (x, 1.2, .48), .13, HONEY, 12)
        rod(r, "zar", (x, 1.2, .48), (x, 1.2, .485), .09, GREEN, 12)
    pipe(r, [(-.75, 3.05, 0), (-.75, 3.3, 0), (.25, 3.3, 0), (.25, 3.05, 0)], .13, SILVER, 9)
    rod(r, "slimak", (1.0, .85, -.25), (1.0, .85, .25), .42, COBALT, 18)
    rod(r, "wlot", (1.0, .85, .25), (1.0, .85, .34), .2, COAL, 14)
    pipe(r, [(1.0, 1.2, 0), (1.0, 3.6, 0)], .15, SILVER, 9)
    pipe(r, [(.68, .6, 0), (.85, .6, 0)], .1, SILVER, 8)
    label(r, "chem", .25, .8, .475, .5, .25)


@model(3500, (.45, .35, 1))
def run32_drums(r):
    # Paleta beczek: cztery barwne, jedna przecieka; 1,3 × 1,1 × 1,3.
    box(r, "paleta", 0, .07, 0, 1.36, .14, 1.36, COBALT, .01)
    for i, (x, z, m) in enumerate(((-.32, -.32, HONEY), (.32, -.32, MINT), (-.32, .32, LILAC), (.32, .32, HONEY))):
        form(r, "beczka", x, z, [(.14, .28, .28, 0), (.18, .3, .3, 0), (.42, .3, .3, 0), (.45, .315, .315, 0), (.48, .3, .3, 0), (.76, .3, .3, 0), (.79, .315, .315, 0), (.82, .3, .3, 0), (1.04, .3, .3, 0), (1.06, .29, .29, 0)], m, 14)
        rod(r, "korek", (x+.14, 1.05, z), (x+.14, 1.09, z), .045, COAL, 8)
        if z > 0:
            label(r, ("acid", "chem")[i % 2], x, .62, z+.306, .3, .15)
    form(r, "kaluza", .4, .72, [(.004, .3, .22, 0), (.01, .25, .17, 0)], MINT, 12)


@model(4000, (.5, .2, 1))
def run32_vacpump(r):
    # Pompa próżniowa 1,5 × 1,7 × 0,8: dwa żebrowane korpusy jeden na drugim, tłumik.
    box(r, "rama", 0, .08, 0, 1.5, .16, .8, COAL, .02)
    for y, m in ((.5, COBALT), (1.15, HONEY)):
        box(r, "korpus", -.1, y, 0, 1.0, .5, .62, m, .06)
        for i in range(7):
            box(r, "zebro", -.5+i*.13, y, 0, .04, .56, .68, m)
        rod(r, "silnik", (.4, y, 0), (.72, y, 0), .2, SILVER, 14)
        dial(r, -.45, y+.05, .34, .07)
    rod(r, "tlumik", (-.65, .2, -.2), (-.65, 1.5, -.2), .13, SILVER, 12)
    pipe(r, [(-.1, 1.42, 0), (-.1, 1.7, 0)], .12, SILVER, 10)
    box(r, "dioda", .2, 1.3, .33, .2, .06, .02, GREEN)


@model(4500, (.5, .3, 1))
def run32_manifold(r):
    # Kolektor pod stropem, 4 m wzdłuż X: trzy grube rury z odgałęzieniami w dół, oś y 0.
    for z, rad, m in ((-.4, .2, SILVER), (.1, .15, MINT), (.5, .1, HONEY)):
        rod(r, "rura", (-2, 0, z), (2, 0, z), rad, m, 12)
        for x in (-1.9, 0, 1.9):
            rod(r, "kolnierz", (x-.04, 0, z), (x+.04, 0, z), rad+.05, COAL, 12)
    for x in (-1.2, 1.2):
        box(r, "podpora", x, .28, 0, .08, .1, 1.3, COAL)
        for z in (-.6, .6):
            rod(r, "pret", (x, .3, z), (x, .75, z), .018, COAL, 5)
    wheel(r, .6, -.3, .1, .13, HONEY, "y")
    rod(r, "trzpien", (.6, -.3, .1), (.6, 0, .1), .025, COAL, 6)


@model(6000, (.45, .3, 1))
def run32_sump(r):
    # Niecka neutralizacji 4 × 0,9 × 2,4: świecąca zielona breja, mieszadło osobno, pomost z kratą.
    for k in SIDES:
        box(r, "bok", 0, .45, k*1.1, 4.0, .9, .2, CONCRETE, .02)
        box(r, "czolo", k*1.9, .45, 0, .2, .9, 2.0, CONCRETE, .02)
        box(r, "rant", 0, .92, k*1.1, 4.04, .06, .26, HONEY, .01)
        box(r, "rant", k*1.9, .92, 0, .26, .06, 2.1, HONEY, .01)
    box(r, "ciecz", 0, .6, 0, 3.6, .04, 2.0, MINT)
    rng = random.Random(4)
    for i in range(16):
        x, z = (rng.random()-.5)*3.3, (rng.random()-.5)*1.7
        q = .05+rng.random()*.13
        rod(r, "piana", (x, .62, z), (x, .625+q*.1, z), q, (GREEN, MINT, CREAM)[i % 3], 9)
    for i in range(3):
        box(r, "poswiata", -1.2+i*1.2, .66, -.985, .9, .04, .02, GREEN)
    pipe(r, [(-1.4, 2.6, -1.0), (-1.4, 1.2, -1.0), (-1.4, 1.1, -.6)], .13, SILVER, 9)
    label(r, "acid", .8, .5, 1.205, .9, .45)
    label(r, "chem", -.8, .5, 1.205, .9, .45)
    hazard(r, -1.9, 1.9, .16, 1.206, .14)


@model(900, (.5, .2, 1))
def run32_stirrer(r):
    # Mieszadło: wał i łopaty, oś Y; początek na poziomie cieczy, silnik 1,1 m wyżej.
    rod(r, "wal", (0, -.1, 0), (0, 1.0, 0), .04, SILVER, 8)
    for i in range(3):
        a = tau*i/3
        beam(r, "lopata", (0, .03, 0), (.62*cos(a), .03, .62*sin(a)), .05, .14, HONEY)
    rod(r, "silnik", (0, 1.0, 0), (0, 1.35, 0), .16, COBALT, 12)


# ───────────── podwórze ─────────────

@model(3000, (.4, .15, 1))
def run32_airside(r):
    # Poszycie boku śluzy 3,36 × 2,82 m, tył z = 0: trzy pola, bulaje z zielonym światłem, żaluzje dmuchaw i przewody.
    box(r, "cokol", 0, .1, .04, 3.36, .2, .08, NAVY, .01)
    box(r, "odboj", 0, 1.05, .05, 3.36, .12, .1, HONEY, .03)
    box(r, "gzyms", 0, 2.74, .05, 3.36, .14, .1, HONEY, .02)
    for i in range(4):
        box(r, "slupek", -1.65+i*1.1, 1.42, .04, .06, 2.6, .08, SILVER, .01)
    for i in range(3):
        x = -1.1+i*1.1
        box(r, "dolny", x, .6, .035, .96, .7, .05, MINT, .03)
        for q in range(5):
            box(r, "szczelina", x, .42+q*.09, .065, .7, .035, .02, COAL)
        box(r, "gorny", x, 1.92, .035, .96, 1.44, .05, CREAM, .03)
        if i == 1:
            label(r, "gown", x, 2.32, .064, .84, .42)
            monitor(r, "air", x, 1.72, .06, .74, .37)
        else:
            rod(r, "bulaj", (x, 1.95, .05), (x, 1.95, .11), .34, HONEY, 20)
            rod(r, "szklo", (x, 1.95, .11), (x, 1.95, .115), .27, NAVY, 20)
            box(r, "poswiata", x, 2.14, .12, .3, .025, .01, GREEN)
            beam(r, "odblask", (x-.12, 1.82, .121), (x+.1, 2.04, .121), .03, .004, COBALT, up=(0, 0, 1))
    pipe(r, [(-1.6, 2.6, .13), (.2, 2.6, .13), (.2, 2.9, .13)], .045, COBALT, 7)
    pipe(r, [(-1.6, 2.5, .12), (1.6, 2.5, .12)], .025, SILVER, 6)


@model(5000, (.45, .25, 1))
def run32_smokeshed(r):
    # Wiata palarni 2,6 × 2,4 × 1,5 z ławką i popielnicą; tył z = -0,75.
    for x in (-1.25, 1.25):
        for z in (-.7, .65):
            box(r, "slup", x, 1.15, z, .07, 2.3, .07, COAL)
        box(r, "bok", x, 1.2, 0, .03, 1.7, 1.3, GLASS)
    box(r, "tyl", 0, 1.25, -.72, 2.5, 2.0, .05, COBALT, .01)
    chunk(r, "dach", (0, 2.38, 0), (2.8, .08, 1.75), (6, 0, 0), HONEY)
    box(r, "lampa", 0, 2.26, .2, 1.4, .05, .12, WHITE)
    box(r, "lawka", 0, .45, -.45, 2.2, .06, .4, WALNUT, .01)
    for x in (-.9, .9):
        box(r, "noga", x, .22, -.45, .06, .44, .34, COAL)
    rod(r, "popielnica", (.95, 0, .3), (.95, .75, .3), .13, SILVER, 12)
    for i in range(6):
        a = tau*i/6
        rod(r, "niedopalek", (.95+.06*cos(a), .74, .3+.06*sin(a)), (.95+.09*cos(a), .8, .3+.09*sin(a)), .008, CREAM, 5)
    label(r, "gown", 0, 1.35, -.692, 1.0, .5)
    label(r, "note_c", .85, 1.4, -.69, .32, .32)


@model(5000, (.45, .2, 1))
def run32_wastebin(r):
    # Kontener szlamu 2,6 × 1,5 × 1,5 z rurą spustową.
    prism(r, "burta", [(-1.3, .2), (1.3, .2), (1.3, 1.4), (-1.3, 1.4), (-1.55, .95)], "z", -.7, .7, GRIMY)
    for i in range(5):
        for k in SIDES:
            box(r, "zebro", -1.1+i*.55, .8, k*.73, .08, 1.15, .06, COBALT)
    for k in SIDES:
        box(r, "rant", 0, 1.42, k*.7, 2.66, .08, .1, HONEY)
    box(r, "szlam", 0, 1.4, 0, 2.5, .05, 1.34, COAL)
    rng = random.Random(1)
    for i in range(12):
        chunk(r, "odpad", ((rng.random()-.5)*2.2, 1.45, (rng.random()-.5)*1.1), (.3, .12, .24), (rng.random()*40, rng.random()*180, rng.random()*40), (MINT, NAVY, GRIMY, SILVER)[i % 4])
    for x in (-.9, .9):
        for k in SIDES:
            rod(r, "kolo", (x, .1, k*.5-.05), (x, .1, k*.5+.05), .1, COAL, 10)
    label(r, "bin", 0, .85, .765, 1.0, .5)


# ───────────── wyłącznik, brama, dach ─────────────

@model(2200, (.45, .2, 1))
def run32_estop(r):
    # Słupek STOP: bursztynowy grzybek na y 1,18, ekran ceny postoju; przód +Z.
    prism(r, "slupek", [(-.2, -.16), (.2, -.16), (.16, .16), (-.16, .16)], "y", 0, 1.0, HONEY)
    box(r, "stopa", 0, .03, 0, .56, .06, .5, COAL, .01)
    for i in range(3):
        box(r, "pas", 0, .2+i*.22, 0, .4, .09, .335, COAL)
    chunk(r, "glowa", (0, 1.1, .0), (.44, .22, .36), (28, 0, 0), COAL)
    rod(r, "kolnierz", (0, 1.17, .05), (0, 1.22, .08), .13, CREAM, 16)
    form(r, "grzybek", 0, .085, [(1.21, .07, .07, 0), (1.25, .07, .07, .015), (1.26, .11, .11, .02), (1.31, .1, .1, .03), (1.34, .04, .04, .035)], AMBER, 16)
    box(r, "maszt", 0, 1.5, -.2, .06, 1.0, .06, COAL)
    monitor(r, "stop", 0, 1.83, -.18, .5, .3125)


@model(1800, (.4, .1, 1))
def run32_gate(r):
    # Krata skrótu 2,2 × 2,7 m, unosi się; spód y 0, dwustronna.
    for x in (-1.06, 1.06):
        box(r, "rama", x, 1.35, 0, .08, 2.7, .08, HONEY, .01)
    for y in (.05, 1.35, 2.65):
        box(r, "rama", 0, y, 0, 2.2, .1, .08, HONEY, .01)
    for i in range(11):
        box(r, "pret", -.95+i*.19, 1.35, 0, .025, 2.6, .025, SILVER)
    for k in SIDES:
        yaw = 0 if k > 0 else pi
        label(r, "door", 0, 1.65, k*.045, .9, .45, yaw)
        hazard(r, -1.04, 1.04, .05, k*.051, .09, yaw)


@model(9000, (.3, -.3, 1))
def run32_truss(r):
    # Kratownica dachu hali 36 m wzdłuż X, spód y 0, wysokość 1,3; świetlik i lampy między węzłami.
    for y, w in ((0.1, .2), (1.2, .2)):
        for k in SIDES:
            box(r, "pas", 0, y, k*.22, 36, w, .1, CREAM)
    n = 18
    for i in range(n):
        x0, x1 = -18+i*2, -16+i*2
        a, b = (.15, 1.15) if i % 2 else (1.15, .15)
        beam(r, "krzyzulec", (x0, a, 0), (x1, b, 0), .34, .09, HONEY, up=(0, 0, 1))
        box(r, "slupek", x0 if i else -17.88, .65, 0, .1, 1.0, .4, COAL)
    box(r, "slupek", 17.88, .65, 0, .1, 1.0, .4, COAL)


@model(3000, (.3, -.5, 1))
def run32_ffu(r):
    # Pole filtrów sufitowych 4 × 4 m: rama, osiem kaset i cztery bursztynowe rury, spód y -0,16.
    for i in range(3):
        q = -1.95+i*1.95
        box(r, "rama", q, -.06, 0, .1, .12, 4, COAL)
        box(r, "rama", 0, -.06, q, 4, .12, .1, COAL)
    for i in range(2):
        for j in range(2):
            x, z = -.975+i*1.95, -.975+j*1.95
            box(r, "kaseta", x, -.04, z, 1.8, .05, 1.8, CREAM, .01)
            for q in range(6):
                box(r, "falda", x-.72+q*.288, -.075, z, .16, .02, 1.66, FILTER)
            box(r, "oprawa", x, -.1, z, 1.6, .05, .16, COAL)
            box(r, "zar", x, -.135, z, 1.5, .025, .09, AMBER)


if __name__ == "__main__":
    main("run32")
