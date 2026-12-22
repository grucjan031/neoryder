"""run24 „Złota klatka”: ptaszarnia w holu, boazerie, kraty blokady i jaskółki-kamery Kurogane Arms.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run24_klatka.py -- [--only run24_cage] [--no-preview]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403

BRASS, WALNUT, NERO, LEATHER = "mat_vlt_brass", "mat_res_dark_walnut", "mat_res_nero_marble", "mat_vlt_leather"
SILK, INK, VELVET, LINEN = "mat_lux_wall_fabric", "mat_vlt_dark", "mat_blk_violet", "mat_blk_white"
PAPER = "mat_run24_wallpaper"
H = 3.6


def swallow(r, x, y, z, s, yaw=0, mat=BRASS, eye=AMBER, spread=1):
    """Jaskółka: wrzecionowaty tułów, wygięte skrzydła, widlasty ogon; w głowie obiektyw."""
    c, n = cos(yaw), sin(yaw)

    def p(u, v, w):  # u w bok, v w górę, w w przód
        return (x+s*(u*c+w*n), y+s*v, z+s*(-u*n+w*c))
    levels = ((-.5, .015), (-.34, .055), (-.1, .105), (.14, .12), (.32, .085), (.4, .075), (.5, .012))
    rings = [[p(q*cos(a), .02+q*.9*sin(a), w) for a in (tau*i/8 for i in range(8))] for w, q in levels]
    loft(r, "tulow", rings, mat)
    for k in SIDES:
        rows = []
        for t in range(6):
            f = t/5
            u = k*(.07+.72*f*spread)
            lift = .06+.34*sin(f*pi*.62)
            back = .12-.62*f*f
            w = .19*(1-f)**.7+.012
            rows.append([p(u, lift, back+w*.45), p(u, lift+.025*(1-f), back), p(u, lift-.01, back-w*.8)])
        blanket(r, "skrzydlo", rows, mat, .018*s)
        prism_pts = [p(k*.02, .02, -.42), p(k*.06, .02, -.42), p(k*.24, .05, -.92), p(k*.19, .05, -.9)]
        blanket(r, "ogon", [[prism_pts[0], prism_pts[1]], [prism_pts[3], prism_pts[2]]], mat, .014*s)
    rod(r, "oko", p(0, .05, .4), p(0, .055, .475), .034*s, eye, 8)


@model(30000, (.5, .15, 1))
def run24_cage(r):
    # Ptaszarnia 4,2 m średnicy, 5,9 m wysokości: marmurowy cokół, otwarte drzwiczki, jaskółki uciekają górą.
    form(r, "cokol", 0, 0, [(0, 2.1, 2.1, 0), (.1, 2.14, 2.14, 0), (.16, 2.04, 2.04, 0), (.62, 2.0, 2.0, 0), (.68, 2.1, 2.1, 0), (.8, 2.1, 2.1, 0)], NERO, 48)
    for y, q in ((.13, 2.15), (.66, 2.09)):
        wire(r, ringpts(0, y, 0, q, n=48), .025, BRASS, 6)
    wire(r, ringpts(0, .82, 0, 1.62, n=48), .03, AMBER, 6)
    for i in range(24):
        a = tau*i/24
        box_at = (2.03*sin(a), .4, 2.03*cos(a))
        rod(r, "lezka", (box_at[0], .24, box_at[2]), (box_at[0], .54, box_at[2]), .022, BRASS, 6)
    bars, R0 = 28, 1.92

    def rib(a, y):
        # Walec do 3,9 m, dalej kopuła cebulasta zwężona do szpica.
        if y <= 3.7:
            q = R0+.12*sin((y-.8)/2.9*pi)
        else:
            f = (y-3.7)/1.75
            q = R0*max(.035, cos(f*pi/2)**.85+.16*sin(f*pi)*(1-f))
        return (q*sin(a), y, q*cos(a))
    ys = [.8, 1.5, 2.3, 3.1, 3.7]+[3.7+1.75*i/9 for i in range(1, 10)]
    for i in range(bars):
        a = tau*i/bars
        door = abs(((a+pi) % tau)-pi) < .36
        wire(r, [rib(a, y) for y in ys if not (door and y < 3)], .026 if i % 7 else .045, BRASS, 6)
    for y, w in ((.84, .05), (2.3, .024), (3.0, .035), (3.72, .055), (4.4, .026)):
        q = hypot(*rib(0, y)[::2])
        gap = .4 if y in (2.3,) else 0
        wire(r, ringpts(0, y, 0, q, n=56, a0=pi/2+gap, a1=pi/2+tau-gap), w, BRASS, 6)
    # Drzwiczki wygięte na zewnątrz, wyłamana zapadka.
    hinge = rib(.4, 1)
    for t in range(5):
        u = .22*t
        x, z = hinge[0]+u*.55, hinge[2]+u*.84
        wire(r, [(x, .95, z), (x, 2.75+.18*sin(t/4*pi), z)], .02, BRASS, 6)
    for y in (.95, 1.8, 2.75):
        wire(r, [(hinge[0], y, hinge[2]), (hinge[0]+.88*.55, y, hinge[2]+.88*.84)], .024, BRASS, 6)
    drum(r, "szpic", 0, 0, 5.4, 5.62, .1, BRASS, 16, .16)
    form(r, "kula", 0, 0, [(5.6, .05, .05, 0), (5.66, .13, .13, 0), (5.76, .15, .15, 0), (5.86, .11, .11, 0), (5.92, .02, .02, 0)], BRASS, 16)
    # Drzewo z huśtawkami: pień, konary, świetlny rdzeń.
    wire(r, [(0, .8, 0), (.1, 1.6, .05), (-.06, 2.4, -.05), (.05, 3.3, .04), (0, 4.3, 0)], .1, WALNUT, 8)
    for a, y, l, u in ((.3, 1.9, 1.1, .5), (2.1, 2.3, 1.2, .6), (3.9, 2.0, 1.15, .45), (5.2, 2.9, 1.0, .5), (1.2, 3.3, .9, .5), (3.2, 3.5, .8, .4)):
        pts = [(0, y, 0), (sin(a)*l*.5, y+u*.65, cos(a)*l*.5), (sin(a)*l, y+u, cos(a)*l)]
        wire(r, pts, .045, WALNUT, 6)
        for k in range(4):
            b = a+(k-1.5)*.5
            e = pts[2]
            wire(r, [pts[1], (e[0]+.24*sin(b), e[1]+.1+.05*k, e[2]+.24*cos(b))], .016, WALNUT, 5)
            form(r, "lisc", e[0]+.24*sin(b), e[2]+.24*cos(b), [(e[1]+.05+.05*k, .02, .02, 0), (e[1]+.12+.05*k, .075, .075, 0), (e[1]+.2+.05*k, .015, .015, 0)], AMBER if k % 2 else BRASS, 6)
    birds = ((.9, 1.5, .9, .75, .8), (-1.0, 2.7, .5, .7, 2.6), (.55, 3.6, -.7, .7, 4.0), (-.5, 3.9, .6, .6, .4), (.2, 2.6, 1.25, .8, .1), (-.75, 1.7, -.9, .7, 3.6))
    for x, y, z, s, w in birds:
        swallow(r, x, y, z, s, w)
    panel(r, "tablica", 0, .44, 2.06, .92, .3, .05, .04, BRASS)
    panel(r, "tablica_pole", 0, .44, 2.09, .84, .23, .02, .03, INK)
    lettering(r, "ZŁOTA KLATKA", 0, .42, 2.105, .1, BRASS)


@model(1200, (.4, .2, 1))
def run24_swallow_cam(r):
    # Jaskółka na wysięgniku ścienym: dekor z obiektywem (program OKO DOMOWE).
    disc(r, 0, .3, 0, .11, .04, BRASS, 16)
    wire(r, [(0, .3, .03), (0, .24, .14), (0, .14, .24), (0, .28, .36)], .014, BRASS, 6)
    swallow(r, 0, .34, .42, .55)


def hanging(drop, spread):
    # Jaskółka z rzeźby kinetycznej: linka do stropu, mocowanie w y = drop.
    def build(r):
        swallow(r, 0, .1, 0, .9, 0, spread=spread)
        rod(r, "linka", (0, .16, 0), (0, drop, 0), .006, TRIM, 4)
        drum(r, "zaczep", 0, 0, drop-.03, drop, .05, BRASS, 10)
    return build


for _name, _drop, _spread in (("a", .9, 1), ("b", 1.7, .85)):
    _build = hanging(_drop, _spread)
    _build.__name__ = "run24_swallow_"+_name
    model(700, (.3, -.5, 1))(_build)


def wainscot(r, w, lamps=False):
    box(r, "cokol", 0, .07, .035, w, .14, .07, NERO, .008)
    box(r, "boazeria", 0, .6, .02, w, .94, .04, WALNUT)
    n = 2
    for i in range(n):
        x = -w/2+w*(i+.5)/n
        panel(r, "plycina", x, .6, .045, w/n-.16, .74, .03, .02, WALNUT)
        for y in (.27, .93):
            box(r, "listwa", x, y, .058, w/n-.26, .014, .012, BRASS)
        for k in SIDES:
            box(r, "listwa", x+k*(w/n/2-.13), .6, .058, .014, .66, .012, BRASS)
    box(r, "polka", 0, 1.1, .045, w, .06, .09, WALNUT, .01)
    box(r, "polka_listwa", 0, 1.145, .04, w, .02, .07, BRASS)


def cornice(r, w, h=H):
    prism(r, "gzyms", [(0, h), (0, h-.34), (.03, h-.34), (.045, h-.26), (.1, h-.17), (.15, h-.1), (.15, h)], "x", -w/2, w/2, WALNUT)
    box(r, "gzyms_listwa", 0, h-.36, .025, w, .025, .04, BRASS)


@model(700)
def run24_wall(r):
    # Moduł 3 m: boazeria, tapeta z jaskółkami, gzyms.
    wainscot(r, 3)
    box(r, "tapeta", 0, 2.2, .012, 3, 2.1, .024, PAPER)
    cornice(r, 3)
    for k in SIDES:
        box(r, "pilaster", k*1.45, 2.2, .03, .1, 2.08, .05, WALNUT)
        box(r, "pilaster_listwa", k*1.45, 2.2, .058, .018, 1.96, .01, BRASS)


@model(1400)
def run24_wall_slat(r):
    # Moduł 3 m: pionowe lamele z orzecha i trzy cienkie szczeliny światła.
    box(r, "tlo", 0, 1.7, .012, 3, 3.4, .024, INK)
    box(r, "cokol", 0, .07, .035, 3, .14, .07, NERO, .008)
    for i in range(24):
        x = -1.5+.0625+i*.125
        lit = i in (5, 12, 19)
        box(r, "swiatlo" if lit else "lamela", x, 1.72, .03 if lit else .045, .03 if lit else .078, 3.14 if lit else 3.2, .012 if lit else .05, AMBER if lit else WALNUT)
    cornice(r, 3)


@model(3200)
def run24_wall_niche(r):
    # Moduł 3 m z podświetloną wnęką na wazę; głębia udawana ciemnym tłem i ramą.
    wainscot(r, 3)
    box(r, "tapeta", 0, 2.2, .012, 3, 2.1, .024, PAPER)
    cornice(r, 3)
    box(r, "wneka", 0, 2.12, .03, 1.1, 1.62, .012, INK)
    for k in SIDES:
        box(r, "rama", k*.6, 2.12, .08, .12, 1.86, .16, WALNUT, .01)
        box(r, "swiatlo", k*.525, 2.12, .055, .02, 1.6, .03, AMBER)
    for y in (1.24, 3.0):
        box(r, "rama", 0, y, .09, 1.32, .1, .18, WALNUT, .01)
    box(r, "polka", 0, 1.31, .11, 1.0, .03, .2, NERO)
    form(r, "waza", 0, .12, [(1.325, .07, .06, 0), (1.45, .15, .08, 0), (1.7, .19, .09, 0), (1.92, .1, .07, 0), (2.02, .055, .05, 0), (2.08, .08, .06, 0)], BRASS, 16)
    for a, h in ((-.35, .62), (-.12, .8), (.1, .7), (.34, .55)):
        wire(r, [(0, 2.04, .12), (a*.4, 2.04+h*.5, .13), (a, 2.04+h, .12)], .009, WALNUT, 5)
        for t in (.55, .75, .95):
            form(r, "pak", a*t, .125, [(2.04+h*t-.03, .008, .008, 0), (2.04+h*t, .03, .025, 0), (2.04+h*t+.04, .006, .006, 0)], LINEN, 6)


@model(900)
def run24_wall_tall(r):
    # Górna kondygnacja holu (y 3,7–7,2): tapeta, pilastry i wysoki gzyms.
    h = 3.45
    box(r, "tapeta", 0, h/2, .012, 3, h, .024, PAPER)
    box(r, "cokol", 0, .1, .03, 3, .2, .06, WALNUT, .008)
    for k in SIDES:
        box(r, "pilaster", k*1.42, h/2, .035, .16, h, .06, WALNUT)
        for q in SIDES:
            box(r, "pilaster_listwa", k*1.42+q*.04, h/2, .068, .014, h-.5, .01, BRASS)
    cornice(r, 3, h)


@model(900, (.5, -.35, 1))
def run24_sconce(r):
    # Kinkiet: mosiężny trzon i wachlarz z mlecznego szkła.
    panel(r, "plyta", 0, .22, .02, .12, .44, .04, .02, BRASS)
    for i in range(7):
        a = (i-3)*.24
        beam(r, "pioro", (.03*sin(a), .2, .07), (.3*sin(a), .2+.34*cos(a), .1), .066, .02, WHITE if i % 2 == 0 else BRASS, up=(0, 0, 1))
    form(r, "kielich", 0, .07, [(.08, .02, .02, 0), (.14, .07, .06, 0), (.2, .09, .07, 0), (.24, .05, .05, 0)], BRASS, 12)
    disc(r, 0, .19, .12, .035, .02, AMBER, 10)


@model(3000, (.4, -.5, 1))
def run24_ring_lamp(r):
    # Żyrandol: dwa skośne pierścienie światła na linkach; mocowanie w y = 1,2.
    for q, y, t in ((.72, .28, .06), (.44, .55, -.05)):
        for w, m, d in ((.05, BRASS, .035), (.03, WHITE, -.012)):
            pts = [(q*cos(a), y+t*sin(a)-(0 if m == BRASS else .035), q*sin(a)) for a in (tau*i/32 for i in range(33))]
            wire(r, pts, w*.7, m, 6)
        for i in range(3):
            a = tau*i/3+.4
            wire(r, [(q*cos(a), y+t*sin(a), q*sin(a)), (.03*cos(a), 1.16, .03*sin(a))], .006, BRASS, 4)
    drum(r, "podsufitka", 0, 0, 1.14, 1.2, .14, BRASS, 16)


@model(2600, (.4, .15, 1))
def run24_bars(r):
    # Krata blokady 3 × 3,5 m: opuszczana rama z prętami zebranymi w łuk klatki; pasek statusu.
    for k in SIDES:
        box(r, "prowadnica", k*1.44, 1.75, 0, .09, 3.5, .12, WALNUT)
    box(r, "kaseta", 0, 3.4, 0, 2.97, .22, .2, WALNUT, .015)
    box(r, "status", 0, 3.4, .105, .8, .04, .02, AMBER)
    for y in (.12, 1.2):
        box(r, "poprzeczka", 0, y, 0, 2.8, .06, .05, BRASS)
    for i in range(13):
        x = -1.32+i*.22
        top = 3.3
        wire(r, [(x, .05, 0), (x, 2.2, 0), (x*.86, 2.9, 0), (x*.62, top, 0)], .016, BRASS, 6)
        form(r, "tuleja", x, 0, [(1.62, .016, .016, 0), (1.66, .034, .034, 0), (1.72, .034, .034, 0), (1.76, .016, .016, 0)], BRASS, 8)
    wire(r, [(1.36*cos(pi*i/16), 2.2+.62*sin(pi*i/16), 0) for i in range(17)], .022, BRASS, 6)


@model(1800, (.5, .2, 1))
def run24_curtain(r):
    # Ciężka zasłona 1,3 × 3,4 m, spięta mosiężną klamrą.
    rows = []
    for j in range(9):
        y = 3.4-3.38*j/8
        pinch = 1-.52*pow(2.718, -((y-1.15)/.55)**2)
        rows.append([((-.65+1.3*i/18)*pinch, y, .07*cos(i*pi*.5*1.0)*(.6+.4*pinch)+.1) for i in range(19)])
    blanket(r, "zaslona", rows, VELVET, .02)
    wire(r, ringpts(0, 1.15, .1, .34, "y", 16, squash=.35), .03, BRASS, 6)
    rod(r, "karnisz", (-.75, 3.44, .1), (.75, 3.44, .1), .03, BRASS, 8)


@model(4200, (.55, .3, 1))
def run24_butler(r):
    # Lokaj-robot przewrócony z tacą: ostatnia dostawa przed blokadą.
    def tilt(y, z):  # leży na boku, oparty o tacę
        return y, z
    form(r, "podstawa", -.75, 0, [(0, .12, .3, 0), (.04, .2, .32, 0), (.16, .2, .32, 0), (.22, .1, .26, 0)], INK, 20)
    loft(r, "tulow", [[(-.6+.95*t, .24+q*sin(a)*.9, q*cos(a)) for a in (tau*i/14 for i in range(14))]
                      for t, q in ((0, .13), (.12, .2), (.45, .23), (.8, .26), (.95, .2), (1, .1))], LINEN)
    loft(r, "kamizelka", [[(-.6+.95*t, .245+q*sin(a)*.9, q*cos(a)) for a in (tau*i/14 for i in range(14))]
                          for t, q in ((.3, .235), (.45, .245), (.8, .272), (.86, .262))], INK)
    for i in range(3):
        rod(r, "guzik", (-.2+i*.13, .24, .25), (-.2+i*.13, .24, .285), .02, BRASS, 8)
    loft(r, "glowa", [[(.44+.26*t, .22+q*sin(a), q*cos(a)) for a in (tau*i/14 for i in range(14))]
                      for t, q in ((0, .08), (.15, .13), (.5, .155), (.85, .13), (1, .05))], LINEN)
    box(r, "ekran", .58, .24, .145, .15, .17, .03, INK, .01)
    for k in SIDES:
        box(r, "oko", .59, .24+k*.045, .163, .05, .018, .008, AMBER)
    wire(r, [(.16, .3, .24), (.3, .26, .5), (.05, .07, .68)], .035, TRIM, 8)
    wire(r, [(.16, .4, -.2), (.42, .3, -.42), (.7, .06, -.4)], .035, TRIM, 8)
    drum(r, "taca", .02, .95, .01, .03, .3, BRASS, 24)
    wire(r, ringpts(.02, .035, .95, .3, n=24), .012, BRASS, 6)
    form(r, "klosz", .6, .9, [(.01, .2, .2, 0), (.12, .18, .18, 0), (.2, .1, .1, 0), (.22, .02, .02, 0)], BRASS, 18)
    for x, z in ((.2, 1.25), (-.35, .75)):
        form(r, "filizanka", x, z, [(.002, .03, .03, 0), (.06, .05, .05, 0), (.065, .042, .042, 0)], LINEN, 10)


@model(5200, (.6, .35, 1))
def run24_stair(r):
    # Bieg z marmurowych stopni 7,6 × 3,7 m, szer. 1,8; x rośnie w dół biegu, wierzch w x = -3,8, y = 3,7.
    n, run, rise, w = 21, 7.6, 3.7, 1.8
    for i in range(n):
        y = rise-rise*(i+1)/n+rise/n
        x = -run/2+run*(i+.5)/n
        box(r, "stopien", x, y-.035, 0, run/n+.05, .07, w, NERO, .008)
        box(r, "podstopnica", x+run/n/2-.02, y-rise/n/2-.03, 0, .025, rise/n, w-.06, WALNUT)
        box(r, "swiatlo", x+run/n/2-.004, y-.085, 0, .012, .016, w-.3, AMBER)
    box(r, "zabudowa_czolo", -.2, .86, 0, .04, 1.72, w, WALNUT)
    for i in range(3):
        box(r, "drzwiczki", -.225, .84, -.56+i*.56, .02, 1.5, .5, INK, .01)
        rod(r, "galka", (-.235, .84, -.38+i*.56), (-.265, .84, -.38+i*.56), .022, BRASS, 8)
    for k in SIDES:
        z = k*(w/2+.02)
        # Zabudowa pod niską częścią biegu.
        prism(r, "zabudowa", [(-.2, 0), (-.2, 1.72), (3.3, .04), (3.3, 0)], "z", z-k*.05-.02, z-k*.05+.02, WALNUT)
        prism(r, "policzek", [(-run/2, rise-.02), (run/2, .0), (run/2, 0), (run/2-.55, 0), (-run/2, rise-.36)], "z", z-.035, z+.035, WALNUT)
        for i in range(n):
            x = -run/2+run*(i+.5)/n
            y = rise-rise*i/n-.02
            if i % 2 == 0:
                rod(r, "tralka", (x, y-.02, z), (x, y+.92, z), .016, BRASS, 6)
        wire(r, [(-run/2, rise+.95, z), (run/2-.1, .98, z), (run/2+.0, .93, z)], .038, WALNUT, 8)
        wire(r, [(-run/2, rise+.52, z), (run/2-.1, .55, z)], .012, BRASS, 6)
        form(r, "slupek", run/2-.05, z, [(0, .07, .07, 0), (.95, .055, .055, 0), (1.0, .09, .09, 0), (1.12, .09, .09, 0), (1.18, .02, .02, 0)], BRASS, 12)


@model(700, (.4, .3, 1))
def run24_rail(r):
    # Moduł 1 m balustrady antresoli: tralki jak pręty klatki, orzechowa poręcz.
    box(r, "stopa", 0, .04, 0, 1, .08, .1, WALNUT)
    for i in range(5):
        x = -.4+i*.2
        wire(r, [(x, .08, 0), (x, .7, 0), (x+(.05 if i % 2 else -.05), .86, 0), (x, 1.0, 0)], .012, BRASS, 5)
    box(r, "slup", -.5, .53, 0, .07, 1.06, .07, WALNUT, .01)
    box(r, "porecz", 0, 1.06, 0, 1, .07, .12, WALNUT, .015)


@model(2200, (.5, .5, 1))
def run24_debris(r):
    # Ślady pośpiechu: rozsypane listy, klucze, telefon i pióro jaskółki.
    import random
    rng = random.Random(24)
    for i in range(16):
        x, z, a = rng.uniform(-.8, .8), rng.uniform(-.55, .55), rng.uniform(0, 180)
        chunk(r, "list", (x, .006+.004*i/16, z), (.22, .003, .15), (0, a, 0), LINEN if i % 3 else HIVIS)
    chunk(r, "telefon", (.3, .016, .1), (.08, .014, .16), (0, 24, 0), INK)
    chunk(r, "telefon_ekran", (.3, .025, .1), (.068, .003, .14), (0, 24, 0), BLUE)
    wire(r, ringpts(-.3, .012, .22, .045, n=12), .006, BRASS, 5)
    for a in (0, .5, 1):
        beam(r, "klucz", (-.3+.04*cos(a), .012, .22+.04*sin(a)), (-.3+.13*cos(a), .012, .22+.13*sin(a)), .018, .006, BRASS)


@model(9000, (.4, .2, 1))
def run24_chandelier(r):
    # Wielki żyrandol recepcji 2,8 × 1,5 m: trzy piętra świec w pierścieniach i kryształowe łzy. Spada jako osłona.
    drum(r, "piasta", 0, 0, 0, .34, .2, BRASS, 16, .3)
    form(r, "kula", 0, 0, [(.34, .3, .3, 0), (.5, .2, .2, 0), (.75, .12, .12, 0), (1.1, .16, .16, 0), (1.35, .1, .1, 0), (1.5, .04, .04, 0)], BRASS, 16)
    for q, y, n in ((1.34, .42, 16), (.95, .78, 12), (.55, 1.1, 8)):
        wire(r, ringpts(0, y, 0, q, n=40), .045, BRASS, 6)
        wire(r, ringpts(0, y-.09, 0, q-.05, n=40), .018, AMBER, 5)
        for i in range(n):
            a = tau*i/n
            x, z = q*cos(a), q*sin(a)
            drum(r, "talerz", x, z, y+.04, y+.07, .07, BRASS, 8)
            drum(r, "swieca", x, z, y+.07, y+.25, .03, WHITE, 8)
            form(r, "lza", x, z, [(y-.28, .004, .004, 0), (y-.2, .035, .035, 0), (y-.06, .008, .008, 0)], GLASS if i % 2 else AMBER, 6)
        for i in range(6):
            a = tau*i/6
            wire(r, [(q*cos(a), y, q*sin(a)), (q*.5*cos(a), y-.12, q*.5*sin(a)), (.12*cos(a), y+.02, .12*sin(a))], .026, BRASS, 6)


@model(1500, (.4, .2, 1))
def run24_safe(r):
    # Podświetlona skrytka za portretem: sejf z otwartą półką, zapasem i kopertami. Tył w z = 0.
    box(r, "tlo", 0, .7, .01, 1.3, 1.4, .02, INK)
    for x in SIDES:
        box(r, "bok", x*.63, .7, .05, .05, 1.4, .1, BRASS)
        box(r, "swiatlo", x*.58, .7, .05, .02, 1.28, .03, AMBER)
    for y in (.02, 1.38):
        box(r, "rama", 0, y, .05, 1.3, .05, .1, BRASS)
    for y in (.48, .92):
        box(r, "polka", 0, y, .055, 1.16, .03, .09, WALNUT)
    for i in range(5):
        box(r, "sztabka", -.42+i*.13, .53, .06, .11, .06, .07, BRASS, .01)
    for i in range(3):
        box(r, "teczka", .3+i*.07, 1.08, .055, .05, .28, .08, (VELVET, LINEN, LEATHER)[i])
    for i in range(3):
        form(r, "ampulka", -.4+i*.14, .06, [(.94, .035, .035, 0), (1.1, .035, .035, 0), (1.13, .015, .015, 0), (1.18, .015, .015, 0)], GREEN if i < 2 else BLUE, 8)
    box(r, "apteczka", -.2, .17, .055, .5, .26, .08, LINEN, .015)
    for w, h in ((.05, .16), (.16, .05)):
        box(r, "krzyz", -.2, .17, .098, w, h, .01, GREEN)


if __name__ == "__main__":
    main("run24")
