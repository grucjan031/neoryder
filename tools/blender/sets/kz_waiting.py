"""Poczekalnia lecznicy: Pan Czesław (szkielet pomocniczy), ławka z foteli, wózek z Kuźni i tablica podziękowań.
Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_waiting.py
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
    REPO, box, slab, rod, beam, drum, wire, form, spark,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_waiting"
model = H.model
BONE = PAPER


def bone(r, a, b, q=.013):
    """Kość długa: trzon i dwie zgrubiałe nasady."""
    rod(r, "shaft", a, b, q, BONE, 7)
    for p, o in ((a, b), (b, a)):
        e = [p[i]+(o[i]-p[i])*.09 for i in range(3)]
        rod(r, "end", p, e, q*1.65, BONE, 8)


@model((.95, 2.05, .7), 9000)
def clinic_skeleton(r):
    # Statyw na kółkach po wieszaku na kroplówki.
    for k in range(5):
        a = k*tau/5+.3; f = (cos(a)*.27, .075, sin(a)*.27-.1)
        beam(r, "leg", (0, .11, -.1), f, .034, .026, STEEL); rod(r, "caster", (f[0]-.012, .035, f[2]), (f[0]+.012, .035, f[2]), .035, RUBBER, 10)
    drum(r, "hub", 0, -.1, .07, .16, .05, DARK, 12); rod(r, "pole", (0, .14, -.1), (0, 1.86, -.1), .016, ALLOY, 10)
    wire(r, [(0, 1.84, -.1), (0, 1.9, -.07), (0, 1.89, -.02), (0, 1.82, 0)], .008, BRASS, 6)
    # Kręgosłup z lekką krzywizną, żebra jako pętle.
    def spine(y): return -.035-.025*sin((y-.95)*6.5)
    form(r, "lungs", 0, .005, [(1.13, .03, .03, 0), (1.18, .105, .07, 0), (1.28, .122, .082, .005), (1.38, .1, .07, 0), (1.44, .05, .045, -.005)], NAVY, 14)
    for i in range(17):
        y = .97+i*.034; z = spine(y); q = .036-.0007*i
        drum(r, "vertebra", 0, z, y, y+.024, q, BONE, 9); rod(r, "process", (0, y+.012, z-q*.8), (0, y+.004, z-q-.022), .006, BONE, 5)
    for i in range(6):
        y = 1.44-i*.052; w = (.088, .122, .142, .15, .148, .134)[i]; z = spine(y); front = i < 5
        for s in SIDES:
            n = 9 if front else 6
            pts = [(s*w*sin(pi*k/9), y-.052*sin(pi*k/18), z+.012+(.105+.03*w/.147)*(1-cos(pi*k/9))/2) for k in range(n+1)]
            if front: pts[-1] = (s*.012, y-.045, pts[-1][2])
            wire(r, pts, .0125, BONE, 6)
    slab(r, "sternum", 0, 1.24, .095, .05, .2, .024, .008, BONE)
    for s in SIDES:
        wire(r, [(s*.012, 1.43, .085), (s*.08, 1.455, .06), (s*.175, 1.46, -.01)], .0155, BONE, 6)
        form(r, "scapula", s*.095, -.062, [(1.27, .012, .008, 0), (1.34, .04, .012, 0), (1.42, .055, .012, 0), (1.44, .045, .01, 0)], BONE, 8)
        # Miednica.
        wire(r, [(0, .985, -.05), (s*.075, 1.035, -.055), (s*.135, 1.04, -.01), (s*.125, .985, .035), (s*.07, .945, .03), (s*.035, .9, .04), (0, .915, .052)], .027, BONE, 8)
        # Noga: udo, piszczel, strzałka, stopa.
        hip, knee, ankle = (s*.105, .95, 0), (s*.095, .53, .02), (s*.09, .13, -.02)
        bone(r, hip, knee, .024); drum(r, "patella", s*.095, .046, .5, .555, .034, BONE, 8)
        bone(r, (s*.09, .5, .015), ankle, .02); rod(r, "fibula", (s*.124, .49, 0), (s*.118, .13, -.025), .011, BONE, 5)
        form(r, "heel", s*.09, -.04, [(.075, .024, .036, 0), (.1, .025, .034, 0), (.13, .016, .02, .012)], BONE, 8)
        for t in range(5):
            x = s*(.063+.014*t); rod(r, "toe", (s*(.078+.006*t), .105, -.012), (x, .082, .072), .0095, BONE, 6); rod(r, "toe", (x, .082, .072), (x+s*.002, .077, .105-.005*t), .0085, BONE, 6)
    drum(r, "sacrum", 0, -.055, .92, .98, .028, BONE, 8)
    # Prawa ręka z kości, uniesiona w pozdrowieniu.
    bone(r, (-.185, 1.44, -.01), (-.255, 1.17, .01), .021); bone(r, (-.26, 1.16, .015), (-.33, 1.38, .1), .017); rod(r, "ulna", (-.278, 1.155, .0), (-.35, 1.375, .085), .01, BONE, 5)
    drum(r, "wrist", -.337, .102, 1.38, 1.415, .028, BONE, 8)
    for f in range(4):
        x = -.302-.024*f; rod(r, "palm", (-.33-.004*f, 1.41, .104), (x-.004*(f-1), 1.47, .108), .0095, BONE, 6)
        p = (x-.004*(f-1), 1.47, .108)
        for g in range(3): q = (p[0]-.004*(f-1.3), p[1]+.03-.004*abs(f-1.4), p[2]-.003*g); rod(r, "phalanx", p, q, .0095-.0008*g, BONE, 6); p = q
    rod(r, "thumb", (-.326, 1.405, .108), (-.292, 1.435, .125), .01, BONE, 5); rod(r, "thumb", (-.292, 1.435, .125), (-.272, 1.465, .13), .009, BONE, 5)
    # Lewa to wzór protezy z Kuźni.
    sh, el, wr = (.185, 1.44, -.01), (.225, 1.15, -.01), (.2, .92, .1)
    rod(r, "clamp", (.2, 1.33, -.01), (.206, 1.29, -.01), .034, BRASS, 12); bone(r, sh, (.2, 1.33, -.01), .021)
    rod(r, "arm", (.206, 1.29, -.01), (.222, 1.19, -.01), .027, TILE, 12); rod(r, "elbow", (.185, 1.15, -.01), (.265, 1.15, -.01), .032, DARK, 12); rod(r, "cap", (.264, 1.15, -.01), (.272, 1.15, -.01), .02, BRASS, 10)
    rod(r, "fore", (.221, 1.12, .005), wr, .026, TILE, 12); rod(r, "band", (.213, 1.045, .04), (.21, 1.02, .053), .03, BRASS, 12)
    for u in (-.022, .022): wire(r, [(.222+u, 1.19, .015), (.232+u, 1.13, .035), (.21+u, 1.03, .07)], .005, RUST if u > 0 else INK, 5)
    slab(r, "hand", .197, .845, .118, .06, .075, .028, .01, DARK)
    for f in range(4):
        x = .173+.016*f; rod(r, "finger", (x, .85, .12), (x-.003, .8, .128), .0068, ALLOY, 6); rod(r, "finger", (x-.003, .8, .128), (x-.004, .765, .115), .0058, BRASS, 6)
    rod(r, "finger", (.163, .895, .122), (.148, .855, .14), .0065, ALLOY, 6)
    # Czaszka, żuchwa i czapka dyspozytora.
    form(r, "cranium", 0, 0, [(1.62, .04, .045, -.015), (1.645, .062, .078, -.01), (1.68, .072, .091, -.012), (1.72, .074, .095, -.018), (1.755, .062, .08, -.022), (1.78, .03, .04, -.024)], BONE, 16)
    form(r, "face", 0, .045, [(1.585, .036, .03, 0), (1.61, .043, .037, 0), (1.645, .052, .04, -.004), (1.67, .058, .04, -.006)], BONE, 12)
    form(r, "jaw", 0, .038, [(1.535, .025, .018, .022), (1.552, .038, .032, .012), (1.575, .043, .034, .006)], BONE, 12)
    for s in SIDES:
        rod(r, "socket", (s*.026, 1.66, .06), (s*.026, 1.66, .0885), .0175, INK, 12); wire(r, [(s*.05, 1.632, .06), (s*.067, 1.64, .02), (s*.07, 1.645, -.01)], .011, BONE, 6)
        rod(r, "ramus", (s*.042, 1.56, .035), (s*.056, 1.625, .0), .013, BONE, 6)
    rod(r, "bulb", (-.026, 1.66, .086), (-.026, 1.66, .092), .008, "mat_neon_amber", 8)
    form(r, "nose", 0, .083, [(1.617, .011, .006, 0), (1.638, .004, .006, 0)], INK, 6)
    for k in range(7):
        a = (k-3)*.23; x, z = sin(a)*.038, .045+cos(a)*.037
        for y in (1.588, 1.572): rod(r, "tooth", (x, y, z), (x, y+.011, z), .0052, PAPER, 5)
    form(r, "cap_band", 0, 0, [(1.71, .08, .1, -.014), (1.74, .081, .101, -.014)], NAVY, 18); form(r, "crown", 0, 0, [(1.735, .081, .101, -.014), (1.775, .094, .114, -.008), (1.79, .088, .108, -.014), (1.797, .045, .055, -.02)], TILE, 18)
    form(r, "visor", 0, .088, [(1.705, .066, .044, .012), (1.714, .068, .046, .006)], INK, 14); rod(r, "badge", (0, 1.757, .1), (0, 1.759, .117), .016, BRASS, 10)
    # Szalik i tabliczka na sznurku.
    form(r, "scarf", 0, -.02, [(1.475, .06, .06, .01), (1.5, .072, .07, .01), (1.53, .06, .058, .008)], RUST, 14)
    for k in range(6): beam(r, "tail", (.045+.003*k, 1.49-.045*k, .055+.012*min(k, 3)), (.048+.003*k, 1.445-.045*k, .067+.012*min(k, 2)), .05, .012, (RUST, AMBER)[k % 2] if k % 2 == 0 else CREAM)
    for s in SIDES: wire(r, [(s*.05, 1.5, .06), (s*.1, 1.28, .125), (s*.115, 1.14, .135)], .005, INK, 5)
    box(r, "tag", 0, 1.09, .14, .27, .105, .01, PAPER, .004); text(r, "NASTĘPNY", -.115, 1.068, .1465, .052, INK)


@model((1.75, 1.05, .75), 9000)
def clinic_bench(r):
    rng = random.Random(7)
    # Trzy fotele z trzech różnych wagonów na wspólnej szynie.
    for z in (-.14, .12): rod(r, "rail", (-.82, .34, z), (.82, .34, z), .024, STEEL, 10)
    for x in (-.62, .62):
        for s in SIDES: beam(r, "leg", (x, .34, s*.13-.01), (x+.04*(1 if x > 0 else -1), .02, s*.25), .04, .03, DARK)
        slab(r, "pad", x+.04*(1 if x > 0 else -1), .0, 0, .07, .024, .6, .008, RUBBER)
    for i, (x, m, n) in enumerate(((-.55, TILE, GREEN), (0, FABRIC, VIOLET), (.55, RUST, AMBER))):
        slab(r, "pan", x, .37, 0, .48, .035, .46, .02, ALLOY)
        slab(r, "cushion", x, .402, .01, .45, .055, .45, .06, m); slab(r, "crown", x, .455, .01, .38, .022, .38, .07, m)
        for u in (-.075, .075): wire(r, [(x+u, .479, .19), (x+u, .4795, -.16)], .005, INK, 4)
        rows = [(.49, .02, -.2), (.62, .035, -.235), (.78, .04, -.27), (.93, .03, -.3)]
        for (y0, t0, z0), (y1, t1, z1) in zip(rows, rows[1:]): beam(r, "back", (x, y0, z0), (x, y1, z1), .44, .062, m)
        beam(r, "shell", (x, .4, -.225), (x, .95, -.335), .47, .02, ALLOY)
        rod(r, "roll", (x-.215, .945, -.31), (x+.215, .945, -.31), .032, m, 10)
        for u in (-.11, .11): wire(r, [(x+u, .51, -.165), (x+u, .7, -.217), (x+u, .92, -.268)], .006, INK, 4)
        for u in (-.215, .215): rod(r, "bolt", (x+u*.95, .385, .2), (x+u*.95, .385, .235), .012, BRASS, 6)
        for u in (-.24, .24):
            if (i, u) in ((0, -.24), (1, -.24), (2, -.24), (2, .24)): wire(r, [(x+u, .38, .17), (x+u, .6, .16), (x+u, .62, .08), (x+u, .62, -.2)], .014, BRASS, 7); slab(r, "rest", x+u, .625, -.02, .05, .028, .25, .01, WOOD)
    # Łatka z plastra na środkowym oparciu, numerki 1-3.
    for a in (.5, -.6): beam(r, "plaster", (-.06, .74-.03*a, -.217), (.06, .74+.03*a, -.217), .04, .008, CREAM)
    for i, x in enumerate((-.55, 0, .55)): slab(r, "plate", x, .385, .236, .07, .05, .008, .004, BRASS); text(r, str(i+1), x-.012, .392, .242, .036, INK)
    # Stos gazet, kula i kubek pod ławką.
    for k in range(5): slab(r, "magazine", .5+rng.uniform(-.015, .015), .482+k*.012, .02+rng.uniform(-.015, .015), .2, .011, .27, .003, (PAPER, BLUE, CREAM, TILE, PAPER)[k])
    text(r, "PRASA", .42, .5405, .02, .05, INK)
    wire(r, [(-.79, .02, .2), (-.8, .75, -.12), (-.8, .98, -.2), (-.76, 1.02, -.21), (-.7, 1.0, -.2)], .014, ALLOY, 8); rod(r, "tip", (-.79, 0, .21), (-.79, .05, .185), .02, RUBBER, 8); rod(r, "grip", (-.798, .7, -.1), (-.88, .7, -.1), .016, RUBBER, 8)
    drum(r, "bucket", .2, .02, .0, .24, .1, ALLOY, 14); drum(r, "umbrella", .22, .04, .1, .5, .02, NAVY, 8); wire(r, [(.22, .5, .04), (.22, .56, .04), (.25, .58, .04), (.27, .55, .04)], .007, WOOD, 6)


@model((.85, 1.15, 1.2), 9000)
def clinic_wheelchair(r):
    # Duże koła od roweru, rama z rur, dysza po mechu z tyłu.
    for s in SIDES:
        x = s*.31
        for q, m, w in ((.29, RUBBER, .02), (.262, BRASS, .008)):
            wire(r, [(x, .31+q*sin(k*tau/28), -.1+q*cos(k*tau/28)) for k in range(29)], w, m, 7)
        wire(r, [(x+s*.045, .31+.25*sin(k*tau/24), -.1+.25*cos(k*tau/24)) for k in range(25)], .009, ALLOY, 6)
        for k in range(14): a = k*tau/14; wire(r, [(x+s*.012*(-1)**k, .31, -.1), (x, .31+.258*sin(a), -.1+.258*cos(a))], .0028, ALLOY, 4)
        rod(r, "hub", (x-.03, .31, -.1), (x+.04, .31, -.1), .034, DARK, 12); rod(r, "cap", (x+s*.03, .31, -.1), (x+s*.045, .31, -.1), .022, BRASS, 10)
        for k in range(5): a = k*tau/5+.4; rod(r, "clip", (x, .31+.262*sin(a), -.1+.262*cos(a)), (x+s*.045, .31+.25*sin(a), -.1+.25*cos(a)), .005, ALLOY, 5)
        c = s*.24
        wire(r, [(c, .3, -.1), (c, .46, -.16), (c, .72, -.22), (c, .95, -.28), (c, .98, -.37)], .017, TILE, 8); rod(r, "grip", (c, .98, -.35), (c, .985, -.46), .022, RUBBER, 9)
        wire(r, [(c, .46, -.16), (c, .47, .2), (c, .42, .3), (c, .16, .42)], .016, TILE, 8); wire(r, [(c, .3, -.1), (c, .22, .15), (c, .3, .29)], .014, TILE, 7)
        wire(r, [(c, .7, -.21), (c, .72, .08), (c, .68, .14), (c, .47, .16)], .013, TILE, 7); slab(r, "arm", c, .725, -.06, .06, .035, .27, .012, WOOD)
        rod(r, "fork", (c, .24, .24), (c, .1, .27), .014, STEEL, 7); rod(r, "caster", (c-.016, .07, .28), (c+.016, .07, .28), .07, RUBBER, 14); rod(r, "caster_hub", (c-.02, .07, .28), (c+.02, .07, .28), .026, BRASS, 10)
        slab(r, "rest", s*.13, .13, .46, .17, .022, .16, .008, ALLOY)
        for k in range(4): slab(r, "tread", s*.13, .142, .4+k*.035, .14, .006, .01, .002, RUBBER)
    slab(r, "seat", 0, .46, .02, .44, .05, .42, .05, FABRIC); slab(r, "crown", 0, .508, .02, .36, .022, .34, .06, FABRIC)
    beam(r, "back", (0, .54, -.17), (0, .9, -.255), .42, .05, FABRIC); rod(r, "roll", (-.2, .92, -.262), (.2, .92, -.262), .03, NAVY, 10)
    # Błyskawica na oparciu od strony widocznej z tyłu i z przodu.
    spark(r, 0, .72, -.178, .22, AMBER); spark(r, 0, .72, -.252, .22, AMBER)
    # Napęd: silnik z drona, akumulator, dźwignia biegów z zaworu.
    rod(r, "motor", (-.13, .3, -.1), (.13, .3, -.1), .075, DARK, 14)
    for x in (-.1, -.05, 0, .05, .1): rod(r, "fin", (x-.006, .3, -.1), (x+.006, .3, -.1), .088, ALLOY, 14)
    slab(r, "battery", 0, .36, .02, .3, .09, .15, .012, NAVY); slab(r, "lid", 0, .405, .02, .31, .016, .16, .006, RUST)
    for s in SIDES:
        rod(r, "pole", (s*.1, .41, .05), (s*.1, .43, .05), .012, BRASS, 8); wire(r, [(s*.1, .43, .05), (s*.14, .4, .1), (s*.12, .32, .02)], .007, RUST if s > 0 else INK, 5)
        wire(r, [(s*.09, .27, -.16), (s*.12, .24, -.26), (s*.13, .3, -.34), (s*.13, .4, -.42)], .026, ALLOY, 10); rod(r, "nozzle", (s*.13, .39, -.41), (s*.13, .47, -.48), .036, BRASS, 12); rod(r, "bore", (s*.13, .469, -.479), (s*.13, .472, -.4825), .028, INK, 12)
    rod(r, "lever", (.27, .72, .04), (.29, .9, .1), .009, STEEL, 7); form(r, "knob", .29, .1, [(.89, .01, .01, 0), (.91, .024, .024, 0), (.93, .02, .02, 0), (.938, .008, .008, 0)], AMBER, 10)
    # Klakson i licznik.
    rod(r, "horn", (-.25, .77, .03), (-.25, .78, .16), .012, BRASS, 8); rod(r, "bell", (-.25, .78, .16), (-.25, .785, .22), .035, BRASS, 14); form(r, "bulb", -.25, .0, [(.74, .01, .01, 0), (.77, .03, .03, 0), (.8, .02, .02, 0)], RUBBER, 10)
    box(r, "plate", 0, .42, -.31, .26, .08, .008, PAPER, .004); text(r, "OLEK 1", .1, .4, -.3155, .055, INK, 180)


@model((2.3, 1.55, .18), 9000)
def clinic_thanks(r):
    rng = random.Random(31)
    # Tablica z drzwi szafki, gęsto obwieszona tym, czym ludzie płacą Zofii.
    box(r, "board", 0, .74, .02, 2.2, 1.36, .03, WOOD, .008); box(r, "felt", 0, .74, .038, 2.08, 1.24, .012, NAVY, .004)
    for y in (.06, 1.42): rod(r, "frame", (-1.12, y, .035), (1.12, y, .035), .026, TILE, 8)
    for s in SIDES: rod(r, "frame", (s*1.12, .06, .035), (s*1.12, 1.42, .035), .026, TILE, 8)
    for x in (-1.12, 1.12):
        for y in (.06, 1.42): rod(r, "corner", (x, y, .02), (x, y, .075), .036, BRASS, 10)
    text(r, "ZAPŁACONE", -.44, 1.235, .047, .15, AMBER)
    # Kartki z podziękowaniami.
    notes = [(-.86, 1.02, .3, .22, PAPER, "chodzi!"), (-.5, .98, .26, .3, PAPER, "5 palców"), (.86, 1.05, .3, .24, PAPER, "widzę"), (.52, .98, .26, .2, PAPER, "dzięki Z."), (-.84, .33, .28, .22, PAPER, "nie boli"), (.83, .34, .3, .22, PAPER, "słyszę")]
    for i, (x, y, w, h, m, words) in enumerate(notes):
        box(r, "note", x, y, .049+.001*i, w, h, .005, m, .002)
        text(r, words, x-w*.42, y-.02, .0535+.001*i, w*.21, INK); rod(r, "pin", (x, y+h*.4, .05), (x, y+h*.4, .066), .011, (AMBER, GREEN, VIOLET)[i % 3], 8)
        for k in range(2): wire(r, [(x-w*.38, y-.055-.03*k, .054+.001*i), (x+w*(.1+.2*rng.random()), y-.055-.03*k, .054+.001*i)], .0022, BLUE, 4)
    # Rysunek dziecka: postać w kitlu i pies.
    box(r, "drawing", 0, .93, .049, .42, .34, .005, PAPER, .002)
    rod(r, "sun", (.14, 1.03, .053), (.14, 1.03, .055), .032, AMBER, 12)
    for x, h, m in ((-.08, .15, TILE), (.02, .1, RUST)):
        wire(r, [(x, .85, .055), (x, .85+h, .055)], .005, m, 5); rod(r, "head", (x, .87+h, .053), (x, .87+h, .056), .024, m, 10)
        for s in SIDES: wire(r, [(x, .85, .055), (x+s*.025, .8, .055)], .004, m, 4); wire(r, [(x, .84+h*.7, .055), (x+s*.045, .87+h*.4+(.04 if s > 0 else 0), .055)], .004, m, 4)
    wire(r, [(.08, .81, .055), (.08, .845, .055), (.15, .845, .055), (.15, .81, .055)], .005, INK, 4); rod(r, "dog", (.165, .865, .053), (.165, .865, .056), .016, INK, 8)
    for x in (-.19, .19): rod(r, "tape", (x, 1.085, .053), (x, 1.12, .053), .012, CREAM, 6)
    # Zapłata w naturze: guziki, śruba, zegarek, klucz, sucharki, skarpety, szczęka, gwizdek.
    for k in range(9): x = -.52+k*.085; y = .53+.022*sin(k*2.1); rod(r, "button", (x, y, .044), (x, y, .056), .024+.006*(k % 3), (AMBER, TILE, CREAM, VIOLET, RUST)[k % 5], 10); [rod(r, "hole", (x+u, y, .056), (x+u, y, .0575), .004, INK, 5) for u in (-.007, .007)]
    wire(r, [(-.6, .53, .06)]+[(-.52+k*.085, .53+.022*sin(k*2.1), .0585) for k in range(9)]+[(.26, .56, .06)], .0025, CREAM, 4)
    rod(r, "watch", (-.45, .33, .045), (-.45, .33, .062), .055, BRASS, 16); rod(r, "dial", (-.45, .33, .062), (-.45, .33, .064), .045, PAPER, 16)
    wire(r, [(-.45, .33, .066), (-.45, .365, .066)], .003, INK, 4); wire(r, [(-.45, .33, .066), (-.422, .32, .066)], .003, INK, 4)
    for s in SIDES: beam(r, "strap", (-.45, .33+s*.052, .055), (-.45, .33+s*.15, .053), .042, .01, RUST)
    wire(r, [(-.2, .44, .06), (-.2, .22, .06)], .012, ALLOY, 8); wire(r, [(-.2+.035*sin(k*tau/12), .44+.035+.035*cos(k*tau/12), .06) for k in range(13)], .009, ALLOY, 6)
    for y in (.23, .27): box(r, "bit", -.17, y, .06, .045, .022, .014, ALLOY, .002)
    for x, m, n in ((.02, FABRIC, PAPER), (.13, RUST, PAPER)):
        beam(r, "sock", (x, .45, .066), (x, .3, .066), .062, .028, m); beam(r, "sock", (x-.01, .295, .066), (x+.075, .265, .066), .056, .028, m)
        for y in (.42, .385, .35): box(r, "stripe", x, y, .066, .066, .014, .031, n, .002)
        rod(r, "peg", (x, .435, .066), (x, .485, .066), .009, WOOD, 6)
    wire(r, [(-.05, .47, .062), (.05, .465, .062), (.2, .47, .062)], .004, CREAM, 4)
    form(r, "whistle", .34, .07, [(.3, .02, .012, 0), (.33, .034, .016, 0), (.36, .02, .012, 0)], BRASS, 10); box(r, "mouth", .385, .345, .07, .06, .02, .018, BRASS, .004); wire(r, [(.34, .37, .068), (.32, .43, .056), (.36, .46, .05), (.38, .42, .056), (.35, .37, .068)], .004, RUST, 4)
    rod(r, "nut", (.52, .34, .044), (.52, .34, .07), .05, STEEL, 6); rod(r, "bore", (.52, .34, .07), (.52, .34, .0715), .026, INK, 12)
    text(r, "reszta: jutro", .3, .58, .047, .075, PAPER)
    # Półeczka z kwiatkiem w probówce.
    box(r, "shelf", 0, .12, .085, .7, .022, .1, WOOD, .006)
    for x in (-.25, -.12, .22): drum(r, "vial", x, .09, .13, .2, .017, BLUE, 10); wire(r, [(x, .19, .09), (x+.01, .25, .09), (x-.005, .3, .095)], .003, GREEN, 4); [rod(r, "petal", (x-.005, .3, .095), (x-.005+.022*cos(k*tau/5), .3+.022*sin(k*tau/5), .1), .008, (AMBER, VIOLET, CREAM)[int(abs(x)*10) % 3], 5) for k in range(5)]
    form(r, "bun", .06, .09, [(.131, .04, .032, 0), (.15, .055, .042, 0), (.172, .045, .034, 0), (.183, .018, .014, 0)], WOOD, 12)


if __name__ == "__main__": H.main()
