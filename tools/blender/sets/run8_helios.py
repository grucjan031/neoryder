"""run8 „Serce Heliosa”: słoneczny żyrandol, suwnica z segmentem komory i pięć modułów ścian elektrowni (3 × 3,2 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run8_helios.py -- [--only run8_segment] [--no-preview]
"""
import random
from math import degrees
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, INK, STEEL = "mat_vlt_brass", "mat_mtr_black", "mat_mtr_steel"
CREAM, NAVY, SAND, OLIVE, PLUM = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet"


@model(14000, (.4, .3, 1))
def run8_segment(r):
    # Segment komory próżniowej w kształcie litery D na wózku; 4,6 m wysokości, płytki osłony i odsłonięte cewki.
    n = 20
    prof = [(1.5*cos(tau*i/n)*(1 if cos(tau*i/n) > 0 else .62), 2.55+1.75*sin(tau*i/n)) for i in range(n)]
    inner = [(x*.72, 2.55+(y-2.55)*.76) for x, y in prof]
    for i in range(n):
        j = (i+1) % n
        a, b, c, d = prof[i], prof[j], inner[j], inner[i]
        loft(r, "skorupa", [[(p[0], p[1], z) for p in (a, b, c, d)] for z in (-.75, .75)], STEEL if i % 2 else NAVY)
        m = ((a[0]+b[0])/2, (a[1]+b[1])/2)
        for z in (-.5, 0, .5):
            q = ((c[0]+d[0])/2*.97, 2.55+((c[1]+d[1])/2-2.55)*.97)
            chunk(r, "plytka", (*q, z), (.1, .42, .44), (0, 0, degrees(atan2(b[1]-a[1], b[0]-a[0]))-90), (INK, SAND, INK, BRASS)[(i+int(z*2)) % 4])
        rod(r, "sruba", (m[0]*1.02, 2.55+(m[1]-2.55)*1.02, .77), (m[0]*1.02, 2.55+(m[1]-2.55)*1.02, .83), .06, BRASS, 8)
    for z in (-.62, .62):
        wire(r, [(x*1.1, 2.55+(y-2.55)*1.09, z) for x, y in prof]+[(prof[0][0]*1.1, 2.55+(prof[0][1]-2.55)*1.09, z)], .09, BRASS, 7)
    wire(r, [(x*1.13, 2.55+(y-2.55)*1.12, 0) for x, y in prof]+[(prof[0][0]*1.13, 2.55+(prof[0][1]-2.55)*1.12, 0)], .04, AMBER, 6)
    box(r, "wozek", 0, .42, 0, 2.9, .3, 1.9, HIVIS, .03)
    for x in (-1.1, 1.1):
        for z in (-.75, .75):
            rod(r, "kolo", (x, .24, z-.1), (x, .24, z+.1), .24, INK, 14)
        chunk(r, "podpora", (x*.8, .85, 0), (.18, .9, 1.4), (0, 0, x*18), HIVIS)


@model(9000, (.3, -.4, 1))
def run8_sun(r):
    # Wiszące słońce ⌀ 6 m: pierścienie, promienie i jasne szkło; y = 0 to zaczep, dół −2,6 m.
    c = -1.6
    form(r, "jadro", 0, 0, [(c-1.0*cos(pi*i/10), max(.04, sin(pi*i/10)), max(.04, sin(pi*i/10)), 0) for i in range(11)], AMBER, 20)
    for q, m, w in ((1.45, BRASS, .06), (2.2, STEEL, .05), (2.95, BRASS, .07)):
        wire(r, ringpts(0, c, 0, q, "y", 44), w, m, 7)
    for i in range(24):
        a = tau*i/24
        q = 2.85 if i % 2 else 2.1
        beam(r, "promien", (1.2*cos(a), c, 1.2*sin(a)), (q*cos(a), c, q*sin(a)), .1 if i % 2 else .16, .05, BRASS if i % 2 else SAND)
        if i % 2:
            box(r, "lampka", 2.95*cos(a), c-.1, 2.95*sin(a), .16, .1, .16, WHITE, .02)
    for i in range(3):
        a = tau*i/3
        rod(r, "lina", (2.2*cos(a), c, 2.2*sin(a)), (.25*cos(a), 0, .25*sin(a)), .025, INK, 6)
    drum(r, "zaczep", 0, 0, -.06, .1, .4, INK, 16)


@model(7000)
def run8_wall_tiles(r):
    # Zdemontowane płytki osłony cieplnej: ceramika z przypaleniami i jedna wyjęta.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    rng = random.Random(4)
    for i in range(8):
        for v in range(8):
            x, y = -1.29+i*.369, .24+v*.39
            if (i, v) in ((5, 3), (5, 4)):
                box(r, "gniazdo", x, y, .05, .3, .32, .01, BRASS)
                continue
            m = (CREAM, SAND, CREAM, NAVY, CREAM, BRASS)[rng.randrange(6)]
            box(r, "plytka", x, y, .08+.02*rng.random(), .335, .355, .09, m, .02)
            rod(r, "kolek", (x, y, .1), (x, y, .15), .025, INK, 6)
    chunk(r, "wyjeta", (.75, .17, .33), (.335, .355, .09), (-68, 12, 0), CREAM)
    for x in (-1.46, 1.46):
        box(r, "rama", x, 1.6, .1, .06, 3.2, .18, STEEL)


@model(8000)
def run8_wall_coolant(r):
    # Kolektor chłodziwa: trzy barwne rury, zawory, manometry.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, NAVY)
    for x in (-1.3, 0, 1.3):
        box(r, "wspornik", x, 1.6, .1, .1, 3.2, .14, STEEL)
    for i, (y, q, m) in enumerate(((2.7, .17, OLIVE), (2.1, .22, SAND), (1.45, .15, PLUM))):
        rod(r, "rura", (-1.49, y, .32), (1.49, y, .32), q, m, 14)
        for x in (-.95, .1, 1.05):
            rod(r, "kolnierz", (x-.05, y, .32), (x+.05, y, .32), q*1.3, STEEL, 14)
        x = (-.45, .6, -.3)[i]
        rod(r, "trzpien", (x, y, .32), (x, y, .32+q+.16), .035, STEEL, 7)
        wire(r, ringpts(x, y, .32+q+.17, .2, "z", 18), .03, HIVIS, 6)
        for k in range(3):
            a = tau*k/6
            rod(r, "szprycha", (x-.19*cos(a), y-.19*sin(a), .32+q+.17), (x+.19*cos(a), y+.19*sin(a), .32+q+.17), .014, HIVIS, 5)
    for i in range(5):
        x = -1.15+i*.575
        rod(r, "manometr", (x, .92, .06), (x, .92, .2), .17, INK, 16)
        rod(r, "tarcza", (x, .92, .2), (x, .92, .212), .145, CREAM, 16)
        a = 2.6-i*.5
        beam(r, "wskazowka", (x, .92, .222), (x+.11*cos(a), .92+.11*sin(a), .222), .02, .008, HIVIS)
    box(r, "rynna", 0, .3, .2, 2.9, .5, .36, STEEL, .02)
    for i in range(9):
        box(r, "zebro", -1.2+i*.3, .3, .385, .1, .4, .02, INK)


@model(9000)
def run8_wall_console(r):
    # Ściana pomiarów: zegary, rejestratory, pas sygnalizacji.
    box(r, "tyl", 0, 1.6, .06, 2.96, 3.2, .12, SAND)
    rng = random.Random(6)
    for i in range(4):
        x = -1.1+i*.735
        box(r, "ekran", x, 2.45, .14, .64, .62, .05, INK, .02)
        wire(r, [(x-.27+.054*k, 2.45+(.18 if i == 1 and k % 3 == 0 else .1)*sin(k*(.8+.3*i)), .17) for k in range(11)], .012, (GREEN, AMBER, BLUE, GREEN)[i], 5)
        for v in range(3):
            for u in range(5):
                box(r, "przycisk", x-.24+u*.12, 1.5+v*.12, .14, .08, .07, .04, (AMBER, GREEN, WHITE, INK, INK, BLUE)[rng.randrange(6)], .008)
        rod(r, "zegar", (x, 1.95, .12), (x, 1.95, .16), .14, CREAM, 16)
        wire(r, ringpts(x, 1.95, .165, .14, "z", 16), .014, BRASS, 5)
        beam(r, "wskazowka", (x, 1.95, .17), (x+.1*cos(1+i), 1.95+.1*sin(1+i), .17), .016, .006, INK)
    prism(r, "pulpit", [(.12, 1.2), (.55, 1.0), (.55, .88), (.12, .88)], "x", -1.44, 1.44, NAVY)
    for i in range(12):
        rod(r, "suwak", (-1.25+i*.227, 1.09, .36), (-1.25+i*.227, 1.17, .39), .03, BRASS if i % 3 else HIVIS, 7)
    for i in range(4):
        box(r, "drzwi", -1.1+i*.735, .46, .13, .68, .72, .03, OLIVE, .01)
        for v in range(4):
            box(r, "szczelina", -1.1+i*.735, .3+v*.1, .15, .4, .03, .01, INK)
    for i in range(10):
        box(r, "sygnal", -1.3+i*.289, 2.97, .14, .24, .14, .05, (AMBER, WHITE, GREEN, INK)[i % 4], .01)


@model(8000)
def run8_wall_coils(r):
    # Gablota cewek: miedziane uzwojenia na szpulach i kriostat.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    for x in (-1.45, 0, 1.45):
        box(r, "slup", x, 1.6, .2, .08, 3.2, .36, STEEL)
    for y in (.08, 1.12, 2.16, 3.14):
        box(r, "polka", 0, y, .2, 2.96, .07, .38, STEEL)
    for v in range(3):
        for s in SIDES:
            x, y = s*.72, .64+v*1.04
            if (v, s) == (1, 1):
                for k in range(3):
                    form(r, "kriostat", x-.4+k*.4, .22, [(1.16, .14, .14, 0), (1.75, .14, .14, 0), (1.85, .07, .07, 0), (1.98, .07, .07, 0)], (CREAM, PLUM, CREAM)[k], 12)
                    box(r, "poziom", x-.4+k*.4, 1.5, .365, .05, .34, .01, GREEN)
                continue
            for q, m, w in ((.4, BRASS, .055), (.31, BRASS, .055), (.22, SAND, .045)):
                for z in (.14, .3):
                    wire(r, ringpts(x, y, z, q, "z", 16), w, m, 5)
            rod(r, "rdzen", (x, y, .06), (x, y, .39), .13, NAVY, 14)
            rod(r, "swiatlo", (x, y, .39), (x, y, .4), .07, AMBER, 12)


@model(8000)
def run8_wall_suits(r):
    # Kombinezony ochronne na wieszakach, hełmy i licznik.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, OLIVE)
    rod(r, "drazek", (-1.4, 2.28, .25), (1.4, 2.28, .25), .03, STEEL, 8)
    for i in range(4):
        x, m = -1.05+i*.7, (CREAM, SAND, CREAM, HIVIS)[i]
        rod(r, "hak", (x, 2.28, .25), (x, 2.1, .25), .014, STEEL, 5)
        form(r, "korpus", x, .25, [(1.12, .2, .12, 0), (1.5, .19, .12, 0), (1.92, .25, .13, 0), (2.06, .09, .08, 0)], m, 11)
        for s in SIDES:
            wire(r, [(x+s*.22, 1.9, .25), (x+s*.28, 1.6, .28), (x+s*.26, 1.25, .3)], .065, m, 7)
            wire(r, [(x+s*.1, 1.16, .25), (x+s*.11, .75, .27), (x+s*.1, .42, .26)], .085, m, 7)
            box(r, "but", x+s*.1, .36, .3, .15, .12, .26, INK, .02)
        box(r, "pas", x, 1.52, .375, .3, .06, .02, AMBER if i != 3 else INK)
        box(r, "numer", x, 1.76, .385, .16, .1, .01, NAVY)
        form(r, "helm", x, .24, [(2.62, .13, .13, 0), (2.72, .18, .18, 0), (2.88, .16, .16, 0), (2.97, .06, .06, 0)], m, 12)
        box(r, "wizjer", x, 2.79, .41, .22, .11, .03, NAVY, .02)
    box(r, "polka", 0, 2.58, .22, 2.9, .05, .38, STEEL)
    box(r, "lawka", 0, .16, .24, 2.9, .06, .42, BRASS)
    box(r, "swiatlo", 0, 3.12, .16, 2.7, .05, .1, WHITE)


if __name__ == "__main__":
    main("run8")
