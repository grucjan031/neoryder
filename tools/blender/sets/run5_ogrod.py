"""run5 „Ogród Helixy”: drzewa podwójnej helisy w sadzawkach, donice, wiszący ogród i kran dozownika.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run5_ogrod.py -- [--only run5_helix_tree] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from flora_kit import *  # noqa: F403

IVORY, BRASS, WATER, FOAM = "mat_run5_wall", "mat_vlt_brass", "mat_bio_water", "mat_bio_foam"


def canopy(r, x, y, z, q, seed, mats=(LEAF, LEAF_D, LEAF_L)):
    """Kępa korony: spłaszczona kula mchu i liście na obrzeżu."""
    rng = random.Random(seed)
    form(r, "kepa", x, z, [(y-q*.34, q*.3, q*.3, 0), (y-q*.18, q*.8, q*.76, 0), (y+q*.06, q, q*.95, 0), (y+q*.3, q*.7, q*.72, 0), (y+q*.44, q*.15, q*.15, 0)], MOSS, 11)
    n = int(12*q)+4
    for i in range(n):
        a = tau*i/n+rng.random()*.3
        c, s = cos(a), sin(a)
        d = q*rng.uniform(.8, .95)
        leaf(r, (x+d*c, y+rng.uniform(-.1, .1)*q, z+d*s), (x+(d+.55)*c, y-rng.uniform(.05, .35), z+(d+.55)*s), .34, mats[i % len(mats)])


@model(30000, (.5, .12, 1))
def run5_helix_tree(r):
    # Drzewo podwójnej helisy 9,2 m: dwa splecione pnie, świecące szczeble i korona tarasowa.
    for k, mat in ((0, TRUNK), (pi, SHELL)):
        pts = []
        for i in range(17):
            t = i/16
            a = k+t*3.6*pi
            q = .95-.35*t+.12*sin(t*pi)
            pts.append((q*cos(a), t*7.6, q*sin(a)))
        root(r, pts, .24, .12, mat, 8)
    for i in range(1, 21):
        t = i/21.5
        a = t*3.6*pi
        q = .95-.35*t+.12*sin(t*pi)
        y = t*7.6
        m = (GREEN, AMBER, VIOLET)[i % 3]
        rod(r, "szczebel", (q*cos(a), y, q*sin(a)), (.08*cos(a), y, .08*sin(a)), .045, m, 7)
        rod(r, "szczebel", (-q*cos(a), y, -q*sin(a)), (-.08*cos(a), y, -.08*sin(a)), .045, SHELL, 7)
    for i in range(8):
        a = tau*i/8
        c, s = cos(a), sin(a)
        root(r, [(.8*c, .55, .8*s), (1.25*c-.1*s, .22, 1.25*s+.1*c), (1.9*c-.35*s, .04, 1.9*s+.35*c)], .17, .05, TRUNK, 6)
    # Konary i kępy korony na różnych wysokościach.
    for i, (a, y, d, q) in enumerate(((.3, 6.4, 2.2, 1.05), (1.7, 7.2, 2.0, 1.15), (2.9, 6.0, 2.3, .95), (4.1, 7.0, 2.3, 1.1), (5.3, 6.3, 1.9, .9), (0, 8.5, .1, 1.5))):
        c, s = cos(a), sin(a)
        if d > 1:
            root(r, [(.45*c, y-1.5, .45*s), (d*.5*c, y-.8, d*.5*s), (d*c, y-.2, d*s)], .13, .06, TRUNK, 6)
        canopy(r, d*c, y, d*s, q, i)
        for k in range(3):
            b = a+k*2.1
            x, z = d*c+q*.7*cos(b), d*s+q*.7*sin(b)
            rod(r, "nic", (x, y-.2, z), (x, y-.9-.2*k, z), .008, BRASS, 4)
            form(r, "lampion", x, z, [(y-1.12-.2*k, .03, .03, 0), (y-1.0-.2*k, .1, .1, 0), (y-.88-.2*k, .03, .03, 0)], (AMBER, GREEN)[k % 2], 8)


@model(5200, (.4, .5, 1))
def run5_pond(r):
    # Sadzawka 5,8 m z jasnego kamienia; w środku miejsce na drzewo.
    form(r, "brzeg", 0, 0, [(0, 2.9, 2.9, 0), (.36, 2.9, 2.9, 0), (.42, 2.84, 2.84, 0), (.42, 2.5, 2.5, 0), (.24, 2.46, 2.46, 0)], SHELL, 40)
    wire(r, ringpts(0, .1, 0, 2.91, n=48), .03, BRASS, 6)
    wire(r, ringpts(0, .3, 0, 2.46, n=48), .025, BLUE, 6)
    drum(r, "woda", 0, 0, .1, .27, 2.48, WATER, 40)
    form(r, "wyspa", 0, 0, [(.2, 1.7, 1.7, 0), (.36, 1.5, 1.45, 0), (.5, 1.0, 1.05, 0), (.56, .2, .2, 0)], MOSS, 18)
    rng = random.Random(4)
    for i in range(11):
        a = tau*i/11+rng.random()*.3
        q = rng.uniform(1.85, 2.2)
        x, z, s = q*cos(a), q*sin(a), rng.uniform(.14, .26)
        drum(r, "lisc", x, z, .27, .285, s, (LEAF, LEAF_L, LEAF_D)[i % 3], 9)
        if i % 3 == 0:
            for k in range(6):
                b = tau*k/6
                leaf(r, (x, .29, z), (x+.15*cos(b), .42, z+.15*sin(b)), .09, (SHELL, PETAL, GOLD)[i//3 % 3], .1, 0)


def planter(seed, flower):
    def build(r):
        rng = random.Random(seed)
        form(r, "misa", 0, 0, [(0, .78, .78, 0), (.06, .9, .9, 0), (.52, 1.16, 1.16, 0), (.62, 1.2, 1.2, 0), (.67, 1.16, 1.16, 0), (.67, 1.02, 1.02, 0), (.55, 1.0, 1.0, 0)], SHELL, 28)
        wire(r, ringpts(0, .1, 0, .93, n=36), .022, BRASS, 6)
        form(r, "ziemia", 0, 0, [(.5, 1.0, 1.0, 0), (.68, .8, .8, 0), (.76, .2, .2, 0)], MOSS, 16)
        for i in range(17):
            a = tau*i/17
            tall = rng.uniform(.7, 1.45)
            q = rng.uniform(.15, .55)
            x, z = q*cos(a), q*sin(a)
            leaf(r, (x, .66, z), (x+.75*cos(a), .66+tall, z+.75*sin(a)), rng.uniform(.26, .4), (LEAF, LEAF_D, LEAF_L, LEAF_D)[i % 4], .22, .16)
        for i in range(6):
            a = tau*i/6+.4
            x, z, y = .5*cos(a), .5*sin(a), 1.05+.35*rng.random()
            rod(r, "lodyga", (.3*cos(a), .7, .3*sin(a)), (x, y, z), .018, LEAF_D, 5)
            for k in range(5):
                b = tau*k/5
                leaf(r, (x, y, z), (x+.16*cos(b), y+.1, z+.16*sin(b)), .13, flower, .1, 0)
            form(r, "oko", x, z, [(y, .02, .02, 0), (y+.04, .05, .05, 0), (y+.09, .01, .01, 0)], AMBER, 6)
    return build


for _n, _s, _f in (("a", 1, PETAL), ("b", 2, GOLD)):
    _b = planter(_s, _f)
    _b.__name__ = "run5_planter_"+_n
    model(6000, (.4, .3, 1))(_b)


@model(16000, (.5, .1, 1))
def run5_sky_garden(r):
    # Wiszący ogród 3,2 × 2,6 m: mosiężna obręcz, misa i kaskady pnączy. Spada jako osłona; spód y = 0.
    form(r, "misa", 0, 0, [(0, .35, .35, 0), (.1, .7, .7, 0), (.5, 1.3, 1.3, 0), (.8, 1.55, 1.55, 0), (.9, 1.55, 1.55, 0), (.9, 1.38, 1.38, 0)], SHELL, 28)
    wire(r, ringpts(0, .84, 0, 1.58, n=40), .05, BRASS, 6)
    wire(r, ringpts(0, .5, 0, 1.33, n=40), .03, GREEN, 6)
    form(r, "ziemia", 0, 0, [(.8, 1.38, 1.38, 0), (1.05, 1.0, 1.0, 0), (1.2, .3, .3, 0)], MOSS, 18)
    rng = random.Random(8)
    for i in range(20):
        a = tau*i/20
        q = rng.uniform(.3, .9)
        leaf(r, (q*cos(a), 1.0, q*sin(a)), ((q+.7)*cos(a), rng.uniform(1.3, 2.0), (q+.7)*sin(a)), .36, LEAVES[i % 6], .2, .12)
    for i in range(10):
        a = tau*i/10+.2
        c, s = cos(a), sin(a)
        low = rng.uniform(.02, .4)
        line = root(r, [(1.3*c, .92, 1.3*s), (1.62*c, .86, 1.62*s), (1.58*c, .5, 1.58*s), (1.5*c, low, 1.5*s)], .03, .012, BARK, 5)
        for k in (4, 6, 8, 10):
            x, y, z = line[k]
            leaf(r, (x, y, z), (x+.2*cos(a+k), y-.12, z+.2*sin(a+k)), .15, LEAVES[(k+i) % 6])
    for i in range(3):
        a = tau*i/3
        rod(r, "ciegno", (1.5*cos(a), .88, 1.5*sin(a)), (.06*cos(a), 2.55, .06*sin(a)), .025, BRASS, 6)
    drum(r, "zawiesie", 0, 0, 2.5, 2.62, .14, BRASS, 12)


if __name__ == "__main__":
    main("run5")
