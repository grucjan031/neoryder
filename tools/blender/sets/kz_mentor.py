"""Czerpnia Seweryna: stół z siedemnastoma kamertonami, kotara z teatru, wielki widelec na sznurze, struny na ścianie,
skrzynka do herbaty i drobiazgi, które w grze wiszą w powietrzu. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_mentor.py -- [--only kz_mentor_bench]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_clinic import export, lathe
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, form, pull, blanket,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, VIOLET, RUBBER, RUST, CREAM, BRASS, STONE,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_mentor"
H.export = export
model = H.model


def fork(r, x, y, z, h, m, lean=0, turn=0):
    """Kamerton stojący na trzonku: wysokość `h`, rozstaw ramion wynika z długości."""
    a, w, t = h*.3, h*.1, max(.006, h*.03)
    p = lambda u, v: (x+u*cos(turn), y+v, z+u*sin(turn)+v*lean)
    rod(r, "stem", p(0, 0), p(0, a), t*1.15, m, 8)
    rod(r, "ball", p(0, a*.16), p(0, a*.3), t*1.9, m, 8)
    wire(r, [p(-w, h), p(-w, a+w*1.2), p(-w*.86, a+w*.55), p(-w*.5, a+w*.12), p(0, a),
             p(w*.5, a+w*.12), p(w*.86, a+w*.55), p(w, a+w*1.2), p(w, h)], t, m, 6)


def sheet(r, x, y, z, w, d, a, rng, ink=INK):
    """Kartka z pięciolinią leżąca na blacie, obrócona o `a`."""
    c, s = cos(a), sin(a)
    p = lambda u, v, e=0: (x+u*c-v*s, y+e, z+u*s+v*c)
    prism(r, "paper", [(p(u, v)[0], p(u, v)[2]) for u, v in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))], "y", y, y+.002, PAPER)
    for i in range(3):
        v0 = -d*.34+i*d*.3
        for k in range(4):
            beam(r, "stave", p(-w*.42, v0+k*.011, .0028), p(w*.42, v0+k*.011, .0028), .0018, .0008, ink)
        for k in range(5):
            q = p(-w*.36+k*w*.17, v0+rng.uniform(0, .03), .003)
            rod(r, "note", q, (q[0], q[1]+.0012, q[2]), .0055, ink, 6)


@model((.3, .55, 1), 16000)
def mentor_bench(r):
    rng = random.Random(7)
    # Stary stół warsztatowy: blat z trzech desek, rama z kątownika, półka z rolkami drutu.
    for i, m in enumerate((WOOD, WOOD, WOOD)):
        box(r, "plank", 0, .875, -.235+i*.235, 2.06-.02*(i % 2), .05, .23, m, .008)
    for i in range(9):
        box(r, "scar", rng.uniform(-.85, .85), .9006, rng.uniform(-.05, .3), rng.uniform(.06, .22), .001, .006, RUST)
    for x in SIDES:
        for z in SIDES:
            box(r, "leg", x*.95, .425, z*.29, .07, .85, .07, STEEL, .008)
            box(r, "foot", x*.95, .015, z*.29, .13, .03, .13, DARK, .006)
        box(r, "side", x*.95, .79, 0, .05, .1, .52, STEEL)
        beam(r, "brace", (x*.95, .16, -.26), (x*.95, .74, .26), .03, .012, STEEL)
    box(r, "apron", 0, .79, -.29, 1.84, .1, .04, STEEL)
    slab(r, "shelf", 0, .2, 0, 1.86, .03, .54, .01, ALLOY)
    # Zwoje strun fortepianowych, pudełko z czopami, słoik.
    for i, (x, q) in enumerate(((-.7, .16), (-.62, .13), (-.34, .15))):
        for k in range(3):
            wire(r, [(x+q*cos(t*tau/14), .245+k*.02+i*.004, q*sin(t*tau/14)) for t in range(15)], .009, (BRASS, STEEL, ALLOY)[i], 5)
    box(r, "chest", .22, .33, 0, .46, .2, .34, WOOD, .012)
    for x in (.03, .41): box(r, "band", x, .33, 0, .03, .206, .346, RUST)
    disc(r, .22, .34, .17, .02, .012, BRASS, 8)
    lathe(r, .66, .23, .02, ((0, .075), (.02, .085), (.17, .085), (.2, .06), (.22, .062)), TILE, 12, cap=INK)
    for i in range(3): box(r, "book", .8, .245+i*.032, -.04, .2-.02*i, .03, .15, (NAVY, RUST, VIOLET)[i], .004)
    # Dwie szuflady: prawa zamknięta, lewa wysunięta, a w niej pilnik.
    box(r, "drawer", .5, .79, .29, .72, .11, .05, WOOD, .01); pull(r, .5, .79, .318, .2, .035, BRASS)
    box(r, "drawer", -.5, .79, .43, .72, .11, .03, WOOD, .01); pull(r, -.5, .79, .45, .2, .035, BRASS)
    box(r, "tray", -.5, .745, .27, .7, .012, .3, WOOD)
    for x in SIDES: box(r, "wall", -.5+x*.345, .785, .27, .014, .08, .3, WOOD)
    slab(r, "felt", -.5, .752, .27, .62, .004, .24, .01, FABRIC)
    rod(r, "file", (-.68, .766, .3), (-.42, .766, .24), .011, STEEL, 6)
    rod(r, "grip", (-.42, .766, .24), (-.31, .766, .215), .017, WOOD, 8)
    # Podstawa w łuku z suknem i siedemnaście widelców od basu do dyszkantu; czternasty jest pęknięty.
    n = 17
    pos = lambda i: (-.86+i*1.72/(n-1), -.17-.1*cos((i/(n-1)-.5)*pi))
    front = [(x, z+.052) for x, z in map(pos, range(n))]
    back = [(x, z-.052) for x, z in map(pos, range(n))]
    prism(r, "block", front+back[::-1], "y", .9, .955, WOOD)
    prism(r, "cloth", [(x, z-.012) for x, z in front]+[(x, z+.012) for x, z in back][::-1], "y", .955, .961, VIOLET)
    for i in range(n):
        x, z = pos(i)
        h = .44*(.95**i)
        m = (STEEL, ALLOY, BRASS)[(i*2) % 3]
        rod(r, "socket", (x, .955, z), (x, .972, z), .0125, BRASS, 8)
        if i == 13:
            # Został sam trzonek z jednym ramieniem, owinięty nitką.
            rod(r, "stub", (x, .96, z), (x, 1.03, z), .0045, RUST, 6)
            wire(r, [(x, 1.03, z), (x-.012, 1.045, z), (x-.016, 1.09, z)], .0042, RUST, 5)
        else:
            fork(r, x, .96, z, h, m, turn=rng.uniform(-.3, .3))
        box(r, "tag", x, .925, z+.0535, .034, .02, .003, PAPER)
    # Przód blatu: nuty, młotek z kauczukową główką, lupa, ścierka, ogryzek ołówka.
    sheet(r, -.05, .9005, .17, .3, .22, .16, rng)
    sheet(r, -.22, .9035, .19, .3, .22, -.22, rng, NAVY)
    rod(r, "handle", (.28, .915, .24), (.5, .915, .08), .009, WOOD, 6)
    rod(r, "head", (.48, .92, .05), (.53, .92, .115), .024, RUBBER, 10)
    wire(r, [(.72+.055*cos(t*tau/14), .91, .16+.055*sin(t*tau/14)) for t in range(15)], .006, BRASS, 5)
    rod(r, "loupe", (.765, .91, .195), (.85, .91, .265), .009, WOOD, 6)
    disc_y = .905
    drum(r, "lens", .72, .16, disc_y, disc_y+.004, .05, TILE, 14)
    blanket(r, "rag", [[(-.86+i*.075+.012*sin(k*2.1), .91+.012*sin(i*1.9+k*1.3), .02+k*.075) for i in range(5)] for k in range(4)], NAVY, .012)
    rod(r, "pencil", (.1, .906, .27), (.2, .906, .29), .0045, AMBER, 6)


def drape(r, name, x0, x1, waist, top, tie, bottom, mat, folds, seed, hem=0.):
    """Kotara zebrana sznurem: u góry szeroko, w talii wąsko, dołem znowu się rozchodzi."""
    rng = random.Random(seed)
    phase = rng.uniform(0, tau)
    rings = []
    for k in range(13):
        t = k/12
        y = top+(bottom-top)*t
        q = (top-y)/(top-tie)
        if q <= 1: a = .5-.5*cos(pi*q)
        else: a = 1-.38*min(1, (y-tie)/(bottom-tie))**.8
        l, u = x0+(waist-.075-x0)*a, x1+(waist+.075-x1)*a
        depth = .055*(1-.45*a)
        n = folds*4
        row = []
        for i in range(n+1):
            s = i/n
            row.append((l+(u-l)*s, y+(hem*rng.uniform(-1, 1) if k == 12 else 0), .15+depth*sin(s*folds*tau+phase+t*.8)))
        rings.append([*row, *[(x, v, z-.012) for x, v, z in reversed(row)]])
    loft(r, name, rings, mat)


@model((.25, .1, 1), 6000)
def mentor_curtain(r):
    # Kawałek kurtyny z dawnego teatru na rurze wodnej. Lewa poła dłuższa, prawa oberwana.
    rod(r, "rail", (-.92, 2.5, .15), (.92, 2.5, .15), .022, BRASS, 10)
    for x in SIDES:
        rod(r, "knob", (x*.92, 2.5, .15), (x*.98, 2.5, .15), .036, BRASS, 10)
        rod(r, "arm", (x*.8, 2.5, .15), (x*.8, 2.5, .01), .014, STEEL, 6)
        box(r, "plate", x*.8, 2.5, .008, .09, .14, .016, STEEL, .004)
    drape(r, "left", -.86, -.18, -.74, 2.47, 1.12, .03, VIOLET_CLOTH, 6, 3)
    drape(r, "right", .22, .86, .75, 2.47, 1.24, .34, VIOLET_CLOTH, 6, 9, .035)
    for x, y in ((-.74, 1.12), (.75, 1.24)):
        wire(r, [(x+.105*cos(t*tau/12), y+.012*sin(t*tau/6), .15+.075*sin(t*tau/12)) for t in range(13)], .014, BRASS, 6)
        for k in range(2):
            u = x+.03*(k*2-1)
            wire(r, [(x, y, .23), (u, y-.1, .245), (u, y-.22, .24)], .008, BRASS, 5)
            form(r, "tassel", u, .24, [(y-.36, .024, .024, 0), (y-.25, .02, .02, 0), (y-.22, .008, .008, 0)], BRASS, 8)
    for i in range(9):
        for x0, x1 in ((-.86, -.18), (.22, .86)):
            x = x0+(x1-x0)*i/8
            wire(r, [(x+.028*cos(t*tau/8)*.3, 2.5+.03*sin(t*tau/8), .15+.03*cos(t*tau/8)) for t in range(9)], .004, BRASS, 4)
    # Frędzla na lewej pole i łata, którą przyszyto, kiedy kurtyna przestała być kurtyną.
    for i in range(16):
        x = -.825+i*.0223
        wire(r, [(x, .075, .165), (x+.003, .012, .172)], .0045, BRASS, 4)


VIOLET_CLOTH = NAVY


@model((.35, .15, 1), 3500)
def mentor_fork(r):
    # Widelec z dzwonnicy zawieszony ramionami w dół na linie żeglarskiej, wysokość 2,6 m.
    w, t = .13, .032
    top = 1.62
    wire(r, [(-w, .02, 0), (-w, 1.0, 0), (-w*.92, 1.12, 0), (-w*.55, 1.2, 0), (0, 1.23, 0),
             (w*.55, 1.2, 0), (w*.92, 1.12, 0), (w, 1.0, 0), (w, .02, 0)], t, ALLOY, 8)
    for x in SIDES: rod(r, "end", (x*w, 0, 0), (x*w, .05, 0), t*1.08, STEEL, 8)
    rod(r, "stem", (0, 1.2, 0), (0, top, 0), .03, ALLOY, 10)
    rod(r, "collar", (0, 1.27, 0), (0, 1.33, 0), .046, BRASS, 12)
    rod(r, "collar", (0, 1.5, 0), (0, 1.55, 0), .042, BRASS, 12)
    # Lina: pętla przez ucho, węzeł i wolny koniec.
    wire(r, [(.05*cos(k*tau/12), top+.03+.05*sin(k*tau/12), 0) for k in range(13)], .014, STEEL, 6)
    wire(r, [(0, top+.07, .02), (.012, 1.9, 0), (-.008, 2.25, .006), (0, 2.6, 0)], .015, CREAM, 6)
    form(r, "knot", 0, .01, [(top+.07, .02, .02, 0), (top+.1, .04, .036, 0), (top+.15, .034, .03, 0), (top+.18, .018, .018, 0)], CREAM, 8)
    wire(r, [(.02, top+.12, .02), (.07, top+.05, .03), (.075, top-.12, .03)], .011, CREAM, 5)
    for k in range(3): wire(r, [(.075, top-.12, .03), (.07+k*.008, top-.17, .03+k*.004)], .003, CREAM, 3)
    # Wybite A i kreska poziomu, dokąd sięgała woda w powodzi.
    box(r, "mark", -w, .62, .033, .05, .004, .004, INK)
    box(r, "rust", w, .3, 0, .068, .2, .068, RUST, .008)
    box(r, "rust", -w, .16, 0, .068, .12, .068, RUST, .008)


@model((.25, .1, 1), 9000)
def mentor_strings(r):
    # Rama pianina bez pianina: żeliwna harfa na ścianie, struny i to, co na nich wisi.
    rng = random.Random(12)
    prism(r, "frame", [(-1.05, .05), (1.05, .05), (1.05, .17), (-.93, .17), (-.93, 1.42), (.62, .98), (1.05, .62), (1.05, .8), (.66, 1.14), (-1.05, 1.66)], "z", .03, .09, RUST)
    beam(r, "bar", (-.35, .12, .06), (-.35, 1.32, .06), .05, .05, RUST)
    beam(r, "bar", (.36, .12, .06), (.36, 1.1, .06), .05, .05, RUST)
    box(r, "post", 1.0, .42, .06, .1, .8, .06, RUST)
    for x, y in ((-1, .1), (1, .1), (-1, 1.55), (.98, .72)):
        disc(r, x, y, .088, .03, .018, BRASS, 8)
        box(r, "mount", x, y, .015, .09, .09, .03, STEEL)
    n = 22
    for i in range(n):
        x = -.86+i*1.76/(n-1)
        y = 1.43-(x+.93)*.284 if x < .62 else .98-(x-.62)*.84
        if i in (6, 7, 15):
            # Zerwana: zwinięty koniec na dole.
            wire(r, [(x, .15, .1), (x+.01, .3, .11), (x+.05, .4, .13), (x+.09, .36, .14), (x+.07, .3, .14)], .0035, STEEL, 4)
            continue
        wire(r, [(x, .14, .1), (x, y, .1)], .0042 if i < 8 else .003, BRASS if i < 8 else STEEL, 4)
        disc(r, x, y+.02, .088, .011, .03, STEEL, 6)
        disc(r, x, .12, .088, .009, .024, STEEL, 6)
    # Zawieszone pamiątki: bilet, klucz do strojenia, guzik, kapsel, zasuszona gałązka pokrzywy.
    def hang(x, y): wire(r, [(x, y, .112), (x, y-.07, .118)], .002, CREAM, 3)
    hang(-.6, 1.02); box(r, "ticket", -.6, .9, .12, .1, .13, .003, PAPER); strip(r, -.63, .93, .1225, .06, 0, .006, INK, .001); strip(r, -.63, .9, .1225, .045, 0, .005, INK, .001)
    hang(-.1, .92); rod(r, "key", (-.1, .85, .12), (-.1, .7, .12), .008, STEEL, 6); rod(r, "bar", (-.14, .7, .12), (-.06, .7, .12), .011, WOOD, 6)
    hang(.18, .82); disc(r, .18, .73, .116, .022, .005, BRASS, 12)
    hang(.55, .8)
    wire(r, [(.55, .74, .12), (.56, .6, .125), (.55, .47, .12)], .004, DARK, 4)
    for k in range(5):
        for s in SIDES:
            strip(r, .555, .5+k*.045, .122, s*.05, .025, .02, FABRIC, .003)


@model((.3, .4, 1), 6000)
def mentor_tea(r):
    # Skrzynka po częściach z palnikiem spirytusowym. Czajnik wisi nad nim sam, więc trójnóg stoi pusty obok.
    for i in range(3):
        box(r, "slat", 0, .08+i*.13, .245, .64, .11, .02, WOOD, .004)
        box(r, "slat", 0, .08+i*.13, -.245, .64, .11, .02, WOOD, .004)
        for x in SIDES: box(r, "slat", x*.31, .08+i*.13, 0, .02, .11, .47, WOOD, .004)
    for x in SIDES:
        for z in SIDES: box(r, "post", x*.29, .2, z*.225, .04, .4, .03, RUST)
    slab(r, "top", 0, .4, 0, .7, .025, .54, .012, WOOD)
    blanket(r, "cloth", [[(-.26+i*.13, .432+.002*(k % 2), -.2+k*.1) for i in range(5)] for k in range(5)], FABRIC, .006)
    lathe(r, -.06, .434, 0, ((0, .07), (.012, .078), (.05, .07), (.065, .03), (.08, .028)), BRASS, 14)
    rod(r, "wick", (-.06, .51, 0), (-.06, .53, 0), .011, CREAM, 6)
    form(r, "flame", -.06, 0, [(.528, .008, .008, 0), (.545, .016, .016, 0), (.565, .012, .012, .002), (.6, .002, .002, .005)], AMBER, 8)
    # Pusty trójnóg, puszka z pokrzywą, łyżeczka, kostki cukru w papierku.
    for k in range(3):
        a = k*tau/3+.4
        rod(r, "tripod", (.25+.045*cos(a), .434, -.13+.045*sin(a)), (.25+.025*cos(a), .54, -.13+.025*sin(a)), .005, STEEL, 5)
    wire(r, [(.25+.035*cos(t*tau/10), .54, -.13+.035*sin(t*tau/10)) for t in range(11)], .005, STEEL, 4)
    lathe(r, .2, .434, .11, ((0, .045), (.1, .045), (.105, .048), (.125, .048), (.13, .02)), TILE, 12, bands={2: BRASS, 3: BRASS})
    strip(r, .17, .49, .157, .06, 0, .035, PAPER, .002)
    for k in range(3): box(r, "sugar", -.24+k*.022, .444, .14+.01*(k % 2), .016, .016, .016, CREAM)


@model((.25, .3, 1), 2200)
def mentor_kettle(r):
    # Obity emaliowany czajnik, spód w y = 0.
    lathe(r, 0, 0, 0, ((0, .075), (.01, .098), (.05, .112), (.095, .1), (.125, .066), (.132, .05)), TILE, 16, cap=DARK)
    lathe(r, 0, .13, 0, ((0, .054), (.01, .05), (.024, .02), (.03, .008)), NAVY, 14)
    disc(r, 0, .168, -.006, .013, .012, BRASS, 8)
    wire(r, [(.085, .045, 0), (.135, .07, 0), (.158, .115, 0), (.18, .135, 0)], .016, TILE, 8)
    wire(r, [(-.09, .1, 0), (-.105, .17, 0), (-.06, .225, 0), (.03, .23, 0), (.085, .18, 0), (.082, .11, 0)], .008, WOOD, 6)
    box(r, "chip", .03, .07, .104, .03, .02, .006, INK)


@model((.3, .35, 1), 900)
def mentor_cup(r):
    # Teatralna filiżanka z ułamanym uchem i złotym paskiem.
    lathe(r, 0, 0, 0, ((0, .02), (.006, .024), (.02, .034), (.05, .041), (.062, .043)), CREAM, 14, bands={3: BRASS}, cap=RUST)
    wire(r, [(.04, .048, 0), (.058, .046, 0), (.06, .034, 0)], .004, CREAM, 5)


@model((.35, .4, 1), 7000)
def mentor_piano(r):
    # Zamknięte pianino: klapa na kluczyk, którego nie ma, dwa mosiężne lichtarze i ślad po trzecim.
    rng = random.Random(3)
    LACQ = NAVY
    for x in SIDES:
        slab(r, "side", x*.73, .06, -.02, .06, 1.16, .5, .012, LACQ)
        slab(r, "cheek", x*.73, .06, .3, .06, .62, .16, .02, LACQ)
        box(r, "foot", x*.72, .03, .06, .09, .06, .62, DARK, .012)
        form(r, "leg", x*.66, .33, [(.06, .04, .04, 0), (.12, .03, .03, 0), (.3, .042, .042, 0), (.5, .03, .03, 0), (.6, .045, .045, 0)], LACQ, 8)
    slab(r, "back", 0, .08, -.22, 1.42, 1.1, .08, .01, INK)
    slab(r, "lower", 0, .1, .1, 1.4, .5, .04, .012, LACQ)
    box(r, "inset", 0, .35, .125, 1.1, .34, .012, WOOD, .008)
    slab(r, "keybed", 0, .6, .2, 1.4, .07, .36, .012, LACQ)
    prism(r, "fall", [(.38, .67), (.38, .73), (.14, .8), (.1, .8), (.1, .67)], "x", -.69, .69, LACQ)
    disc(r, 0, .705, .385, .017, .01, BRASS, 10)
    box(r, "slot", 0, .7, .392, .004, .012, .004, INK)
    slab(r, "upper", 0, .8, .06, 1.4, .4, .05, .012, LACQ)
    for x in SIDES: box(r, "inset", x*.3, 1.0, .092, .38, .27, .012, WOOD, .008)
    slab(r, "lid", 0, 1.2, -.02, 1.56, .035, .54, .014, LACQ)
    for x in (-.55, .55):
        disc(r, x, 1.02, .1, .028, .012, BRASS, 10)
        wire(r, [(x, 1.02, .1), (x, .99, .17), (x+.04, .99, .2), (x+.04, 1.03, .2)], .007, BRASS, 6)
        lathe(r, x+.04, 1.03, .2, ((0, .012), (.008, .028), (.014, .028), (.016, .014), (.03, .014)), BRASS, 10)
        rod(r, "candle", (x+.04, 1.055, .2), (x+.04, 1.055+(.05 if x < 0 else .09), .2), .011, CREAM, 8)
    # Pedały i wytarty dywanik desek pod nimi.
    for x in (-.07, .07):
        prism(r, "pedal", [(.1, .1), (.24, .085), (.25, .1), (.1, .12)], "x", x-.018, x+.018, BRASS)
    # Na wierzchu: metronom, nuty związane sznurkiem, okulary i kubek z piórami.
    prism(r, "metronome", [(-.075, 1.235), (.075, 1.235), (.03, 1.46), (-.03, 1.46)], "z", -.1, .02, WOOD)
    box(r, "scale", .0, 1.35, .023, .05, .17, .004, PAPER)
    rod(r, "pendulum", (0, 1.25, .03), (.035, 1.44, .03), .0032, STEEL, 5)
    box(r, "weight", .021, 1.365, .032, .026, .022, .01, BRASS)
    for i in range(7):
        a = rng.uniform(-.08, .08)
        c, s = cos(a), sin(a)
        prism(r, "score", [(.42+u*c-v*s, -.03+u*s+v*c) for u, v in ((-.15, -.11), (.15, -.11), (.15, .11), (-.15, .11))], "y", 1.235+i*.012, 1.246+i*.012, (PAPER, CREAM)[i % 2])
    beam(r, "string", (.42, 1.322, -.145), (.42, 1.322, .085), .006, .003, RUST)
    beam(r, "string", (.265, 1.322, -.03), (.575, 1.322, -.03), .003, .006, RUST)
    lathe(r, -.46, 1.235, -.03, ((0, .034), (.09, .038)), TILE, 12, cap=INK)
    for k in range(4): rod(r, "pen", (-.46, 1.25, -.03), (-.46+rng.uniform(-.05, .05), 1.40+.02*k, -.03+rng.uniform(-.04, .04)), .004, (WOOD, AMBER, NAVY, STEEL)[k], 5)


if __name__ == "__main__":
    H.main()
