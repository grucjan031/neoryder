"""run7 „Czarna Pantera”: pantera z obsydianu, stara sosna pod dachem, przesuwny regał i pięć modułów ścian (3 × 3,2 m, tył w z = 0).
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run7_willa.py -- [--only run7_panther] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, INK, STEEL = "mat_vlt_brass", "mat_res_dark_walnut", "mat_mtr_black", "mat_mtr_steel"
CREAM, NAVY, SAND, OLIVE, PLUM = "mat_mtr_white", "mat_mtr_navy", "mat_brk_sand", "mat_brk_olive", "mat_blk_violet"
LEAF, DEEP, LIME, BARK, TRUNK, STONE = "mat_bio_leaf", "mat_bio_leaf_dark", "mat_bio_leaf_lime", "mat_bio_bark", "mat_bio_trunk", "mat_bio_stone"


@model(12000, (.55, .2, 1))
def run7_panther(r):
    # Skradająca się pantera na skale; długość 3,6 m, wysokość 2,5 m, głowa ku +Z.
    pts = [(1.25*cos(tau*i/11)*(1+.14*sin(i*2.3)), 1.9*sin(tau*i/11)*(1+.1*cos(i*1.7))) for i in range(11)]
    loft(r, "skala", [[(x*k, y, z*k) for x, z in pts] for y, k in ((0, 1), (.35, .96), (.62, .8), (.72, .6))], STONE)
    box(r, "tabliczka", 0, .28, 1.96, .7, .22, .08, BRASS, .01)
    n = 12
    def ring(x, y, z, w, h, tilt=0):
        return [(x+w*cos(tau*i/n), y+h*sin(tau*i/n), z+tilt*h*sin(tau*i/n)) for i in range(n)]
    loft(r, "tulow", [ring(0, 1.5, -1.25, .12, .16), ring(0, 1.55, -1.05, .27, .3), ring(0, 1.5, -.6, .29, .31), ring(0, 1.4, 0, .27, .29), ring(0, 1.42, .55, .33, .36, .2), ring(0, 1.55, .95, .27, .31, .4), ring(0, 1.68, 1.2, .18, .2, .5)], INK)
    loft(r, "glowa", [ring(0, 1.68, 1.12, .17, .19), ring(0, 1.74, 1.32, .23, .23), ring(0, 1.7, 1.52, .19, .18), ring(0, 1.63, 1.7, .12, .11), ring(0, 1.6, 1.76, .06, .06)], INK)
    for s in SIDES:
        loft(r, "ucho", [[(s*(.13+.07*cos(tau*i/6)), 1.9, 1.26+.05*sin(tau*i/6)) for i in range(6)], [(s*(.17+.02*cos(tau*i/6)), 2.06, 1.24+.015*sin(tau*i/6)) for i in range(6)]], INK)
        rod(r, "oko", (s*.12, 1.76, 1.51), (s*.135, 1.765, 1.56), .04, AMBER, 8)
        # Łapy: przednia wysunięta, tylna ugięta; złote pazury.
        z1, z2 = (.55, 1.25) if s > 0 else (.5, .75)
        for a, q in (((( s*.22, 1.4, .55), (s*.25, 1.05, z1+.2*(s > 0)), (s*.24, .78, z2)), .12), (((s*.2, 1.5, -.95), (s*.27, 1.12, -.72+.1*s), (s*.25, 1.0, -1.15), (s*.25, .76, -1.02+.15*s)), .14)):
            for u, v in zip(a, a[1:]):
                rod(r, "lapa", u, v, q, INK, 9)
                form(r, "staw", v[0], v[2], [(v[1]-q, q*.4, q*.4, 0), (v[1], q*1.02, q*1.02, 0), (v[1]+q, q*.4, q*.4, 0)], INK, 9)
            e = a[-1]
            loft(r, "stopa", [[(e[0]+.13*cos(tau*i/8), .72+dy, e[2]+.06+.19*sin(tau*i/8)) for i in range(8)] for dy in (0, .1)], INK)
            for k in (-.07, 0, .07):
                rod(r, "pazur", (e[0]+k, .76, e[2]+.23), (e[0]+k, .72, e[2]+.31), .018, BRASS, 5)
    wire(r, [(0, 1.55, -1.25), (0, 1.35, -1.6), (.1, 1.0, -1.85), (.35, .85, -1.95), (.6, 1.05, -1.8), (.65, 1.25, -1.7)], .055, INK, 8)
    # Złote pęknięcia kintsugi.
    for line in (((.0, 1.8, -.9), (.12, 1.76, -.5), (.02, 1.7, -.1), (.16, 1.7, .3), (.08, 1.8, .6)), ((.27, 1.6, -.7), (.29, 1.4, -.45), (.24, 1.25, -.2)), ((-.25, 1.6, .3), (-.31, 1.45, .55), (-.27, 1.25, .75)), ((-.05, 1.97, 1.35), (.02, 1.95, 1.2), (.0, 1.9, .95))):
        wire(r, line, .02, BRASS, 5)


@model(16000, (.3, .15, 1))
def run7_pine(r):
    # Sosna bonsai 4,6 m w kamiennej misie ⌀ 2,8 m.
    loft(r, "misa", [[(q*cos(tau*i/20), y, q*sin(tau*i/20)) for i in range(20)] for y, q in ((0, 1.15), (.12, 1.35), (.5, 1.4), (.56, 1.34), (.5, 1.2))], STONE)
    drum(r, "ziemia", 0, 0, .42, .5, 1.24, "mat_run25_moss", 20)
    rng = random.Random(17)
    for i in range(6):
        a = tau*i/6+.4
        form(r, "kamien", .85*cos(a), .85*sin(a), [(.46, .2, .16, 0), (.6, .16, .12, 0), (.68, .05, .05, 0)], STONE, 7)
    trunk = [(0, .4, 0, .3), (.25, .95, .1, .24), (.05, 1.5, .28, .2), (-.35, 2.05, .1, .17), (-.2, 2.7, -.2, .13), (.2, 3.3, -.1, .1), (.12, 3.9, .05, .06)]
    loft(r, "pien", [[(x+q*cos(tau*i/10)*(1+.16*sin(i*3)), y, z+q*sin(tau*i/10)*(1+.16*cos(i*2))) for i in range(10)] for x, y, z, q in trunk], BARK)
    for i in range(7):
        a = tau*i/7
        wire(r, [(.15*cos(a), .75, .15*sin(a)), (.42*cos(a), .54, .42*sin(a)), (.72*cos(a+.2), .47, .72*sin(a+.2))], .06, BARK, 6)
    def pad(x, y, z, q):
        for k in range(3):
            dx, dz = q*.4*cos(k*2.1), q*.4*sin(k*2.1)
            form(r, "chmura", x+dx, z+dz, [(y-.08, q*.45, q*.4, 0), (y+.02, q*.78, q*.7, 0), (y+.16, q*.62, q*.56, 0), (y+.27, q*.2, q*.2, 0)], (DEEP, LEAF, DEEP)[k], 11)
        for k in range(7):
            a = tau*k/7+q
            rod(r, "igly", (x+q*.7*cos(a), y+.04, z+q*.6*sin(a)), (x+q*1.12*cos(a), y+.1, z+q*1.0*sin(a)), .035, LEAF if k % 2 else LIME, 4)
    for (x, y, z), (ox, oy, oz), q in (((.25, .95, .1), (1.3, 1.35, .35), .55), ((.05, 1.5, .28), (.55, 1.95, 1.2), .5), ((-.35, 2.05, .1), (-1.45, 2.3, .2), .62), ((-.3, 2.3, 0), (-.7, 2.75, -1.1), .5), ((-.2, 2.7, -.2), (.95, 3.0, -.7), .55), ((.2, 3.3, -.1), (-.7, 3.6, .4), .45)):
        mid = ((x+ox)/2, (y+oy)/2+.12, (z+oz)/2)
        wire(r, [(x, y, z), mid, (ox, oy, oz)], .065, BARK, 7)
        pad(ox, oy+.05, oz, q)
    pad(.12, 4.05, .05, .6)
    for i in range(5):
        a = tau*i/5+.3
        x, z = 1.02*cos(a), 1.02*sin(a)
        box(r, "lampka", x, .62, z, .13, .22, .13, AMBER, .02)
        box(r, "daszek", x, .75, z, .2, .04, .2, INK)


@model(6000)
def run7_wall_shoji(r):
    # Podświetlone panele washi w zwęglonej kracie z bambusem.
    box(r, "papier", 0, 1.6, .03, 2.9, 3.0, .03, SAND)
    for i in range(3):
        box(r, "swiatlo", -.965+i*.965, 1.75, .05, .84, 2.0, .012, WHITE if i == 1 else CREAM)
    for x in (-1.45, -.485, .485, 1.45):
        box(r, "slup", x, 1.6, .1, .09, 3.2, .16, WALNUT)
    for y in (.05, .72, 2.8, 3.15):
        box(r, "rygiel", 0, y, .1, 2.98, .09, .15, WALNUT)
    for i in range(3):
        c = -.965+i*.965
        for y in (1.1, 1.5, 1.9, 2.3):
            box(r, "szpros", c, y, .075, .86, .022, .03, INK)
        for x in (-.21, .21):
            box(r, "szpros", c+x, 1.75, .075, .022, 2.0, .03, INK)
        box(r, "plycina", c, .38, .07, .84, .58, .03, INK)
    rng = random.Random(3)
    for i in range(4):
        x = -1.2+i*.12+(1.9 if i > 1 else 0)
        wire(r, [(x, .1, .2), (x+.03, 1.2, .21), (x+.1, 2.6, .24)], .028, OLIVE, 6)
        for k in range(6):
            y = .9+k*.3
            s = 1 if k % 2 else -1
            blanket(r, "lisc", [[(x+.02, y, .21), (x+.03, y+.02, .21)], [(x+s*.13, y+.03, .27), (x+s*.13, y+.07, .27)], [(x+s*.27, y-.05, .25), (x+s*.27, y-.04, .25)]], LEAF, .006)


@model(9000)
def run7_wall_armor(r):
    # Zbroja przodka w niszy: hełm z rogami, lamelowy pancerz, katany.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    box(r, "nisza", 0, 1.65, .045, 1.5, 2.7, .03, SAND)
    disc(r, 0, 2.15, .06, .6, .02, AMBER, 28)
    for x in (-1.45, -.78, .78, 1.45):
        box(r, "slup", x, 1.6, .12, .08, 3.2, .2, WALNUT)
    box(r, "podest", 0, .22, .3, 1.45, .44, .5, WALNUT, .02)
    form(r, "kirys", 0, .3, [(1.0, .26, .13, 0), (1.3, .23, .14, 0), (1.62, .3, .16, 0), (1.76, .14, .1, 0)], NAVY, 12)
    for i in range(4):
        wire(r, [(.27*cos(pi*(k/8)), 1.05+i*.16, .3+.17*sin(pi*(k/8))) for k in range(9)], .02, BRASS, 5)
    for i in range(5):
        a = -.5+i*.25
        chunk(r, "fartuch", (a*.6, .82, .34), (.15, .34, .04), (-8, a*-40, a*14), PLUM if i % 2 else NAVY)
    for s in SIDES:
        for k in range(3):
            chunk(r, "naramiennik", (s*(.38+.03*k), 1.58-k*.12, .3), (.2, .11, .24), (0, 0, s*(14+4*k)), PLUM if k % 2 else NAVY)
        rod(r, "rekaw", (s*.36, 1.35, .3), (s*.42, .95, .38), .06, INK, 8)
        wire(r, [(s*.07, 2.15, .42), (s*.2, 2.35, .44), (s*.24, 2.58, .4)], .025, BRASS, 6)
    form(r, "maska", 0, .32, [(1.8, .1, .1, 0), (1.92, .13, .13, 0), (2.02, .13, .13, 0)], STEEL, 10)
    for s in SIDES:
        box(r, "oko", s*.05, 1.95, .445, .05, .02, .02, AMBER)
    form(r, "helm", 0, .3, [(1.98, .24, .22, 0), (2.06, .19, .18, 0), (2.18, .13, .13, 0), (2.25, .04, .04, 0)], NAVY, 14)
    for s in SIDES:
        for k in range(4):
            y = .95+k*.42
            rod(r, "hak", (s*1.35, y, .05), (s*1.35, y, .2), .014, BRASS, 5)
            rod(r, "hak", (s*.9, y, .05), (s*.9, y, .2), .014, BRASS, 5)
            rod(r, "katana", (s*.86, y+.03, .17), (s*1.4, y+.06, .17), .025, (INK, PLUM, NAVY, WALNUT)[k], 7)
            rod(r, "tsuba", (s*1.02, y+.038, .17), (s*1.035, y+.039, .17), .05, BRASS, 9)
    box(r, "belka", 0, 3.14, .14, 2.98, .1, .24, WALNUT)
    box(r, "swiatlo", 0, 3.07, .2, 1.4, .03, .06, WHITE)


@model(9000)
def run7_wall_wine(r):
    # Romby na wino z podświetleniem, beczka i półka degustacyjna.
    box(r, "tyl", 0, 1.6, .02, 2.96, 3.2, .04, INK)
    box(r, "poswiata", 0, 2.05, .045, 2.8, 2.0, .01, AMBER)
    for x in (-1.45, 1.45):
        box(r, "bok", x, 1.6, .18, .07, 3.2, .32, WALNUT)
    for y in (.98, 3.12):
        box(r, "polka", 0, y, .18, 2.96, .08, .34, WALNUT)
    for i in range(-3, 7):
        for s in SIDES:
            x0, x1 = -1.4+.7*i, -1.4+.7*i+2.06
            a, b = max(-1.4, x0), min(1.4, x1)
            if a >= b:
                continue
            f = lambda x: (1.02+(x-x0)) if s > 0 else (3.08-(x-x0))  # noqa: E731
            beam(r, "krata", (a, f(a), .18), (b, f(b), .18), .28, .025, WALNUT, up=(0, 0, 1))
    rng = random.Random(9)
    for i in range(9):
        for v in range(6):
            x, y = -1.23+i*.35-(.0 if v % 2 else .175)+.0, 1.2+v*.35
            if abs(x) > 1.3 or rng.random() < .15:
                continue
            rod(r, "butelka", (x, y, .08), (x, y, .3), .05, ("mat_pst_glass_green", "mat_pst_glass_brown", NAVY)[rng.randrange(3)], 8)
            rod(r, "kapsel", (x, y, .3), (x, y, .36), .024, BRASS, 7)
    box(r, "szafka", 0, .47, .19, 2.86, .92, .34, WALNUT, .015)
    for i in range(3):
        x = -.95+i*.95
        rod(r, "beczka", (x, .48, .34), (x, .48, .44), .36, SAND, 18)
        wire(r, ringpts(x, .48, .44, .35, "z", 20), .025, BRASS, 5)
        rod(r, "kran", (x, .36, .44), (x, .36, .52), .025, BRASS, 6)


@model(6000)
def run7_wall_scroll(r):
    # Tokonoma: zwój z pędzlem, ikebana, kamień w piasku.
    box(r, "tynk", 0, 1.6, .02, 2.96, 3.2, .04, SAND)
    for x, m in ((-1.44, WALNUT), (1.44, WALNUT)):
        box(r, "slup", x, 1.6, .12, .1, 3.2, .2, m)
    wire(r, [(.62, .4, .16), (.58, 1.4, .18), (.66, 2.4, .15), (.6, 3.15, .16)], .06, BARK, 8)
    box(r, "podest", 0, .2, .26, 2.9, .4, .48, WALNUT, .015)
    box(r, "zwoj", -.45, 1.95, .06, .92, 1.8, .015, CREAM)
    box(r, "brokat", -.45, 1.95, .053, 1.1, 2.1, .012, NAVY)
    for y in (.9, 3.0):
        rod(r, "walek", (-1.06, y, .08), (.16, y, .08), .035, INK, 8)
    wire(r, ringpts(-.45, 2.05, .075, .3, "z", 22, .5, 5.9), .035, INK, 5)
    for a, b in (((-.75, 1.4), (-.6, 1.62)), ((-.6, 1.62), (-.3, 1.42)), ((-.3, 1.42), (-.12, 1.55))):
        beam(r, "gora", (*a, .075), (*b, .075), .05, .012, INK)
    box(r, "pieczec", -.12, 1.22, .072, .1, .1, .01, HIVIS)
    form(r, "wazon", .98, .28, [(.4, .1, .1, 0), (.55, .16, .16, 0), (.72, .1, .1, 0), (.82, .12, .12, 0)], NAVY, 12)
    for pts, m in ((((.98, .8, .28), (.8, 1.25, .3), (.9, 1.75, .25)), BARK), (((.98, .8, .28), (1.15, 1.15, .3), (1.25, 1.4, .32)), BARK)):
        wire(r, pts, .018, m, 5)
        for k, p in enumerate(pts[1:]):
            for q in range(4):
                a = tau*q/4+k
                form(r, "kwiat", p[0]+.07*cos(a), p[2]+.03, [(p[1]+.06*sin(a)-.03, .01, .01, 0), (p[1]+.06*sin(a), .045, .03, 0), (p[1]+.06*sin(a)+.03, .01, .01, 0)], PLUM if q % 2 else CREAM, 6)
    form(r, "kamien", -.95, .3, [(.4, .22, .14, 0), (.55, .18, .12, 0), (.7, .06, .05, 0)], STONE, 8)
    box(r, "piasek", -.75, .41, .28, 1.3, .02, .38, CREAM)
    box(r, "belka", 0, 3.14, .12, 2.98, .12, .22, WALNUT)
    box(r, "swiatlo", 0, 3.06, .19, 2.6, .03, .05, AMBER)


@model(8000)
def run7_wall_trophies(r):
    # Trofea: maski, poroże z chromu, księga i dzwon.
    box(r, "boazeria", 0, 1.6, .02, 2.96, 3.2, .04, WALNUT)
    for i in range(16):
        box(r, "lamela", -1.4+i*.187, 1.6, .06, .07, 3.1, .05, INK if i % 2 else WALNUT)
    for i, x in enumerate((-.95, 0, .95)):
        m = (CREAM, BRASS, NAVY)[i]
        pts = [(x+.22*cos(tau*k/10), 2.25+.3*sin(tau*k/10)) for k in range(10)]
        loft(r, "maska", [[(px, py, .1) for px, py in pts], [(x+(px-x)*.9, 2.25+(py-2.25)*.9, .2) for px, py in pts], [(x+(px-x)*.4, 2.25+(py-2.25)*.4, .27) for px, py in pts]], m)
        for s in SIDES:
            chunk(r, "oko", (x+s*.09, 2.3, .235), (.09, .035, .03), (0, 0, s*18), AMBER if i == 2 else INK)
            wire(r, [(x+s*.1, 2.5, .14), (x+s*.25, 2.7, .18), (x+s*.2, 2.9, .24)], .028, BRASS if i != 1 else INK, 6)
        chunk(r, "usta", (x, 2.08, .22), (.16, .04, .04), (0, 0, 0), INK)
        box(r, "tabliczka", x, 1.76, .1, .3, .08, .02, BRASS)
    box(r, "komoda", 0, .5, .22, 2.8, 1.0, .4, INK, .015)
    box(r, "blat", 0, 1.02, .22, 2.9, .05, .44, BRASS)
    for i in range(4):
        box(r, "front", -1.05+i*.7, .5, .427, .64, .8, .012, WALNUT)
        wire(r, ringpts(-1.05+i*.7, .62, .45, .05, "z", 10), .012, BRASS, 5)
    form(r, "dzwon", -1.0, .22, [(1.06, .16, .16, 0), (1.2, .13, .13, 0), (1.36, .1, .1, 0), (1.44, .03, .03, 0)], BRASS, 12)
    chunk(r, "ksiega", (0, 1.09, .24), (.5, .08, .32), (0, 6, 0), PLUM)
    chunk(r, "kartki", (0, 1.095, .25), (.46, .06, .3), (0, 6, 0), CREAM)
    form(r, "waza", 1.0, .22, [(1.05, .07, .07, 0), (1.2, .15, .15, 0), (1.38, .07, .07, 0), (1.44, .1, .1, 0)], NAVY, 12)
    box(r, "swiatlo", 0, 3.1, .14, 2.7, .04, .08, WHITE)


if __name__ == "__main__":
    main("run7")
