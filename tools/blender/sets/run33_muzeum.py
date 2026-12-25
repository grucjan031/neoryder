"""run33 Muzeum Dobrej Pamięci, część pierwsza: rotunda ze spiralną rampą, kopuła, żuraw i sprzęty galerii.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/run33_muzeum.py -- [--only run33_ramp] [--no-preview]
Nadruki i ekrany: pola z tools/textures/run33.py. Azymuty rampy liczone od północy (−Z) zgodnie z zegarem.
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F403
from map_kit import MODELS, ba  # noqa: E402
import run31_wieszcz  # noqa: E402,F401

MODELS.clear()  # modele run31 mają własne skrypty
from run31_wieszcz import atlas_uv, ball, funnel, halo, named, plane, quad, smooth  # noqa: E402,F401
from run33 import CELLS, GOODS, LABELS, S as LS, SH, SW  # noqa: E402

PORC, NIGHT, SAND, MOSS, MARBLE, WIRE = ("mat_run33_"+n for n in ("porcelain", "night", "sand", "moss", "marmur", "linka"))
PARQUET, WALLWHITE, STARS = "mat_run33_parquet", "mat_run33_wall_white", "mat_run33_stars"
WIRES = (.3, .56, .82)  # linki balustrad bez tuszu: z daleka kontur sklejał je w czarny pas
BRASS, COPPER, CREAM, PLUM = "mat_vlt_brass", "mat_run30_copper", "mat_run30_cream", "mat_run31_plum"
GRAPH, OCHRE, ROYAL, SAGE = "mat_run31_graphite", "mat_run31_ochre", "mat_run31_royal", "mat_run31_sage"
STEEL, INK, WALNUT, PINE = "mat_mtr_steel", "mat_vlt_dark", "mat_run33_walnut", "mat_run6_plank"
SCREEN, TAB, PRINT = "mat_screen_run33", "mat_label_run33", "mat_label_run33_goods"
for _m, _c in ((SCREEN, (.3, .4, 1, 1)), (TAB, (.95, .9, .78, 1)), (PRINT, (.8, .7, .5, 1))):
    ba.PALETTE[_m] = (_c, .35)


# ───────────── pomocnicze ─────────────

def tab(r, key, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(LABELS[key], LS), TAB, "tabliczka")


def goods(r, key, x, y, z, w, h, yaw=0, tilt=0):
    return quad(r, plane(x, y, z, w, h, yaw, tilt), atlas_uv(GOODS[key], LS), PRINT, "nadruk")


def screen(r, key, x, y, z, w, h, yaw=0, tilt=0):
    cx, cy, cw, ch = CELLS[key]
    uv = [((cx+cw*u)/SW, 1-(cy+ch*v)/SH) for u, v in ((0, 1), (1, 1), (1, 0), (0, 0))]
    return quad(r, plane(x, y, z, w, h, yaw, tilt), uv, SCREEN)


def monitor(r, key, x, y, z, w, h, rim=GRAPH, d=.05):
    box(r, "obudowa", x, y, z+d/2, w+.08, h+.08, d, rim, .012)
    screen(r, key, x, y, z+d+.004, w, h)


def polar(deg, rad, y=0):
    a = radians(deg)
    return rad*sin(a), y, -rad*cos(a)


def sweep(r, name, section, a0, a1, height, mat, step=5):
    """Przekrój [(promień, dy)] przeciągnięty po łuku; `height(azymut)` podnosi go nad podłogę."""
    n = max(1, round(abs(a1-a0)/step))
    loft(r, name, [[polar(a, rad, height(a)+dy) for rad, dy in section] for a in (a0+(a1-a0)*i/n for i in range(n+1))], mat)


def lattice(r, p0, p1, w0, w1, bays, mat, thick=.07, up=(0, 1, 0)):
    """Kratownica skrzynkowa od p0 do p1 o bokach w0 → w1."""
    from mathutils import Vector as V
    a, b = V(p0), V(p1)
    axis = (b-a).normalized()
    side = axis.cross(V(up)).normalized()
    top = side.cross(axis).normalized()

    def at(i, k):
        t = i/bays
        w = (w0+(w1-w0)*t)/2
        su, sv = ((-1, -1), (1, -1), (1, 1), (-1, 1))[k % 4]
        return tuple(a+(b-a)*t+side*su*w+top*sv*w)
    for k in range(4):
        beam(r, "pas", at(0, k), at(bays, k), thick, thick, mat)
        for i in range(bays):
            p, q = (at(i, k), at(i+1, k+1)) if i % 2 else (at(i, k+1), at(i+1, k))
            beam(r, "krzyzulec", p, q, thick*.62, thick*.62, mat)
    for i in (0, bays):
        for k in range(4):
            beam(r, "ramka", at(i, k), at(i, k+1), thick, thick, mat)


def plinth(r, w, h, d, x=0, z=0, mat=PORC):
    """Postument galerii: cień przy podłodze, listwa z mosiądzu, blat."""
    box(r, "cien", x, .05, z, w-.12, .1, d-.12, INK)
    box(r, "cokol", x, .08+(h-.08)/2, z, w, h-.08, d, mat, .02)
    box(r, "listwa", x, h-.09, z, w+.02, .025, d+.02, BRASS)


def glassbox(r, x, y, z, w, h, d):
    """Szklana gablota z cienką ramą; spód na y."""
    for k in SIDES:
        box(r, "szyba", x+k*(w/2-.008), y+h/2, z, .016, h, d, GLASS)
        box(r, "szyba", x, y+h/2, z+k*(d/2-.008), w-.032, h, .016, GLASS)
    box(r, "szyba", x, y+h-.008, z, w, .016, d, GLASS)
    for i in SIDES:
        for j in SIDES:
            box(r, "naroznik", x+i*(w/2), y+h/2, z+j*(d/2), .022, h, .022, BRASS)
        box(r, "rama", x+i*w/2, y+h, z, .026, .026, d+.02, BRASS)
        box(r, "rama", x, y+h, z+i*d/2, w+.02, .026, .026, BRASS)


# ───────────── rotunda ─────────────
RAMP = {"start": 160, "top": 10, "end": 104.6, "r0": 8.5, "r1": 11.5, "rise": 4.5}


def ramp_y(a):
    return max(0, min(4.5, 4.5*(RAMP["start"]-a)/(RAMP["start"]-RAMP["top"])))


@model(34000, (.5, .5, 1))
def run33_ramp(r):
    r0, r1 = RAMP["r0"], RAMP["r1"]
    start, top, end = RAMP["start"], RAMP["top"], RAMP["end"]
    deck = lambda a: 4.5  # noqa: E731
    # Bieg i podest: płyta, jasna nawierzchnia, mosiężne krawędzie, światło pod spodem.
    for a0, a1, y in ((start, top, ramp_y), (top, end-360, deck)):
        sweep(r, "plyta", [(r0, -.02), (r1, -.02), (r1, -.34), (r1-.3, -.42), (r0+.3, -.42), (r0, -.34)], a0, a1, y, PORC)
        sweep(r, "nawierzchnia", [(r0+.16, 0), (r1-.16, 0), (r1-.16, -.03), (r0+.16, -.03)], a0, a1, y, "mat_run33_parquet")
        for rad in (r0+.08, r1-.08):
            sweep(r, "krawedz", [(rad-.08, .012), (rad+.08, .012), (rad+.08, -.02), (rad-.08, -.02)], a0, a1, y, BRASS)
        for rad in (r0-.012, r1+.012):
            sweep(r, "pas", [(rad-.012, -.14), (rad+.012, -.14), (rad+.012, -.2), (rad-.012, -.2)], a0, a1, y, BRASS)
    # Oś czasu na nawierzchni: mosiężna listwa w poprzek co 15 stopni, na biegu i podeście.
    for i in range(1, 28):
        a = start-15*i
        if a < end-360+2:
            break
        y = ramp_y(a) if a > top else 4.5
        beam(r, "podzialka", polar(a, r0+.16, y+.003), polar(a, r1-.16, y+.003), .035, .012, BRASS, up=(0, 1, 0))
    for rad in (r0+.42, r1-.42):
        for a0, a1, y in ((start, top, ramp_y), (top, end-360, deck)):
            sweep(r, "zylka", [(rad-.02, .007), (rad+.02, .007), (rad+.02, -.01), (rad-.02, -.01)], a0, a1, y, BRASS)
    sweep(r, "lampa", [(r0+.5, -.43), (r0+.62, -.43), (r0+.62, -.46), (r0+.5, -.46)], 62, end-360+4, lambda a: ramp_y(a) if a > top else 4.5, WHITE)
    sweep(r, "lampa", [(r1-.62, -.43), (r1-.5, -.43), (r1-.5, -.46), (r1-.62, -.46)], 62, end-360+4, lambda a: ramp_y(a) if a > top else 4.5, WHITE)
    # Cokół pod niską częścią biegu.
    a = 70.0
    for rad, k in ((r0+.14, -1), (r1-.14, 1)):
        rings = []
        for i in range(19):
            b = start-1-(start-1-a)*i/18
            h = max(.02, ramp_y(b)-.3)
            rings.append([polar(b, rad, 0), polar(b, rad+k*.03, 0), polar(b, rad+k*.03, h), polar(b, rad, h)])
        loft(r, "sciana", rings, NIGHT)
        sweep(r, "cokolik", [(rad, 0), (rad+k*.06, 0), (rad+k*.06, .16), (rad, .16)], 146, a, lambda _: 0, BRASS)
    prism_pts = [polar(a, r0+.14, 0), polar(a, r1-.14, 0), polar(a, r1-.14, ramp_y(a)-.3), polar(a, r0+.14, ramp_y(a)-.3)]
    loft(r, "czolo", [prism_pts, [(x+.05*cos(radians(a))*-1, y, z-.05*sin(radians(a))) for x, y, z in prism_pts]], NIGHT)
    # Gabloty w cokole: skamieniałości z kieszeni.
    for n, b in enumerate((114, 100, 86, 74)):
        h = min(1.1, ramp_y(b)-.75)
        for rad, k in ((r1-.08, 1), (r0+.08, -1)):
            x, _, z = polar(b, rad)
            yaw = -radians(b)+pi if k > 0 else -radians(b)
            c, s = cos(yaw), sin(yaw)
            w = 1.5

            def at(u, v, d):
                return x+u*c+d*s, v, z-u*s+d*c
            y0 = .42
            quad(r, [at(-w/2, y0, .03), at(w/2, y0, .03), at(w/2, y0+h, .03), at(-w/2, y0+h, .03)], [(0, 0)]*4, CREAM, "tlo")
            for u in (-w/2, w/2):
                beam(r, "rama", at(u, y0-.03, .06), at(u, y0+h+.03, .06), .05, .1, BRASS)
            for v in (y0, y0+h):
                beam(r, "rama", at(-w/2, v, .06), at(w/2, v, .06), .05, .1, BRASS)
            beam(r, "swiatlo", at(-w/2+.05, y0+h-.05, .078), at(w/2-.05, y0+h-.05, .078), .03, .04, WHITE)
            my = y0+h*.45
            kind = (n+(k > 0)) % 4
            if kind == 0:  # klucz
                wire(r, [at(-.35+.12*cos(t*pi/6), my+.12*sin(t*pi/6), .06) for t in range(13)], .022, COPPER, 5)
                beam(r, "trzon", at(-.23, my, .06), at(.4, my, .06), .035, .035, COPPER)
                for u in (.24, .36):
                    beam(r, "zab", at(u, my, .06), at(u, my-.12, .06), .035, .035, COPPER)
            elif kind == 1:  # spinacz
                wire(r, [at(u, my+v, .06) for u, v in ((-.4, .1), (.3, .1), (.38, .03), (.3, -.05), (-.28, -.05), (-.34, 0), (-.28, .05), (.2, .05))], .02, STEEL, 5)
            elif kind == 2:  # wtyczka
                beam(r, "korpus", at(-.1, my, .07), at(.14, my, .07), .16, .06, INK)
                for v in (-.045, .045):
                    beam(r, "bolec", at(.14, my+v, .07), at(.32, my+v, .07), .025, .025, BRASS)
                wire(r, [at(-.1, my, .07), at(-.25, my-.02, .07), at(-.4, my+.1, .07), at(-.55, my, .07)], .02, INK, 5)
            else:  # monety
                for i in range(5):
                    p = at(-.42+i*.21, my+.05*(i % 2), .045)
                    q = at(-.42+i*.21, my+.05*(i % 2), .075)
                    rod(r, "moneta", p, q, .075, (BRASS, COPPER)[i % 2], 12)
    # Balustrady: słupki co 10 stopni, trzy linki i poręcz; przerwy przy mostkach.
    gaps = [(-6.6, 6.6), (-96.6, -83.4), (-186.6, -173.4), (end-360-1, 114.6-360)]

    def flush(rad, run):
        if len(run) < 2:
            return
        wire(r, [polar(b, rad, h+1.06) for b, h in run], .036, BRASS, 6)
        for up in WIRES:
            wire(r, [polar(b, rad, h+up) for b, h in run], .009, WIRE, 3)
        for b, h in (run[0], run[-1]):
            rod(r, "slupek", polar(b, rad, h), polar(b, rad, h+1.05), .03, BRASS, 6)

    def fence(rad, a0, a1, y, open_=()):
        n = round(abs(a1-a0)/2.5)
        run = []
        for i in range(n+1):
            b = a0+(a1-a0)*i/n
            if any(u < b < v for u, v in open_):
                flush(rad, run)
                run = []
                continue
            h = y(b)
            run.append((b, h))
            if i % 4 == 0:
                rod(r, "slupek", polar(b, rad, h), polar(b, rad, h+1.05), .024, BRASS, 6)
        flush(rad, run)
    for rad in (r0+.08, r1-.08):
        fence(rad, start, top, ramp_y)
        fence(rad, top, end-360, deck, gaps if rad > 10 else ())
    for up in WIRES:
        rod(r, "linka", polar(end, r0+.08, 4.5+up), polar(end, r1-.08, 4.5+up), .009, WIRE, 4)
    rod(r, "slupek", polar(end, (r0+r1)/2, 4.5), polar(end, (r0+r1)/2, 5.55), .024, BRASS, 6)
    rod(r, "porecz", polar(end, r0+.08, 5.56), polar(end, r1-.08, 5.56), .036, BRASS, 6)
    # Słupy: smukłe, z mosiężną obejmą; niosą podest.
    for b in (28, 52, 118, 142, 196, 225, 254, 286, 315, 344):
        for rad, k in ((r0-.24, 1), (r1+.24, -1)):
            x, _, z = polar(b, rad)
            ytop = 4.2 if b > 60 else ramp_y(b)-.24
            drum(r, "slup", x, z, 0, ytop, .13, PORC, 14)
            drum(r, "stopa", x, z, 0, .1, .24, BRASS, 14)
            drum(r, "obejma", x, z, 1.1, 1.16, .145, BRASS, 14)
            beam(r, "wspornik", (x, ytop-.06, z), polar(b, rad+k*.5, ytop-.02), .16, .12, PORC)


@model(9000, (.3, -.5, 1))
def run33_dome(r):
    # Kopuła nad rotundą: płyta z kwadratu 21 m do koła, żebra, tafle, pierścień szczytowy. y = 0 to spód stropu.
    half, inner, n = 10.6, 10.2, 48
    outline = []
    for i in range(n):
        a = tau*i/n
        k = half/max(abs(sin(a)), abs(cos(a)))
        outline.append((a, k))
    for i in range(n):
        (a, k), (b, q) = outline[i], outline[(i+1) % n]
        pts = [(k*sin(a), k*cos(a)), (q*sin(b), q*cos(b)), (inner*sin(b), inner*cos(b)), (inner*sin(a), inner*cos(a))]
        loft(r, "pacha", [[(x, y, z) for x, z in pts] for y in (.004, .4)], PORC)
    ring = lambda rad, y, m=48: [(rad*sin(tau*i/m), y, rad*cos(tau*i/m)) for i in range(m)]  # noqa: E731
    funnel(r, "bebenek", [ring(10.19, 0), ring(10.19, .9), ring(10.36, .9), ring(10.36, .4)], NIGHT)
    for y, mat in ((.04, BRASS), (.86, BRASS), (.5, WHITE)):
        halo(r, 0, y, 0, 10.17, mat, .035, 48)

    def prof(t):  # t 0…1 od bębna do pierścienia
        a = t*radians(66)
        return 10.24*cos(a)+0*t, .9+4.0*sin(a)/sin(radians(66))
    rows = 5
    for i in range(24):
        a = tau*i/24
        pts = [(prof(t/8)[0]*sin(a), prof(t/8)[1], prof(t/8)[0]*cos(a)) for t in range(9)]
        for p, q in zip(pts, pts[1:]):
            beam(r, "zebro", p, q, .09, .2, NIGHT, up=(sin(a), .4, cos(a)))
    for j in range(1, rows):
        rad, y = prof(j/rows)
        halo(r, 0, y, 0, rad, NIGHT, .045, 48)
    funnel(r, "szklo", [ring(prof(j/rows)[0]+.05, prof(j/rows)[1]+.06, 48) for j in range(rows+1)], GLASS)
    rad, y = prof(1)
    halo(r, 0, y, 0, rad, BRASS, .14, 40)
    halo(r, 0, y-.16, 0, rad-.14, WHITE, .03, 40)
    funnel(r, "oko", [ring(rad, y+.05, 32), ring(rad*.5, y+.6, 32), ring(.05, y+.75, 32)], GLASS)
    for i in range(8):
        a = tau*i/8
        beam(r, "szprycha", (rad*sin(a), y, rad*cos(a)), (.1*sin(a), y-.05, .1*cos(a)), .07, .1, NIGHT)
    drum(r, "piasta", 0, 0, y-.25, y+.1, .3, BRASS, 16)


# ───────────── żuraw portowy ─────────────

@model(16000, (.6, .15, 1))
def run33_crane(r):
    # Szkielet żurawia złożony jak wymarły ptak. Dziób ku +Z; y = 0 w środku korpusu, wieszaki do y = 5,2.
    Y, R_ = OCHRE, RUST
    # Kręgosłup i klatka: rama maszynowni z żebrami z blachy.
    lattice(r, (0, .5, -2.1), (0, .5, 1.7), .7, .7, 5, Y, .09)
    for i in range(7):
        z = -1.6+i*.5
        s = 1.05-.5*abs(i-2.6)/3.6
        for k in SIDES:
            wire(r, smooth([(k*.32, .62, z), (k*s*1.05, .35, z+.05), (k*s*1.1, -.45, z+.12), (k*s*.6, -1.0, z+.2), (k*.12, -1.12, z+.24)], 3), .055, (R_, Y)[i % 2], 6)
    beam(r, "mostek", (0, -1.12, -1.3), (0, -1.14, 1.75), .24, .12, STEEL)
    # Serce: silnik wyciągarki i bęben liny.
    rod(r, "beben", (-.42, -.1, -.3), (.42, -.1, -.3), .34, INK, 14)
    for x in (-.3, -.1, .1, .3):
        rod(r, "lina", (x-.05, -.1, -.3), (x+.05, -.1, -.3), .375, COPPER, 14)
    box(r, "silnik", 0, -.25, .55, .6, .55, .7, SAGE, .05)
    for i in range(5):
        box(r, "zeberko", 0, -.25, .3+i*.12, .66, .6, .03, GRAPH)
    # Szyja: dwa człony wysięgnika i kabina operatora jako głowa.
    lattice(r, (0, .55, 1.7), (0, 2.5, 3.3), .66, .5, 5, Y, .08)
    lattice(r, (0, 2.5, 3.3), (0, 3.35, 4.5), .5, .44, 3, Y, .07)
    for y, z in ((.55, 1.7), (2.5, 3.3)):
        rod(r, "przegub", (-.44, y, z), (.44, y, z), .16, STEEL, 12)
    prism(r, "kabina", [(4.35, 2.95), (5.25, 2.95), (5.45, 3.3), (5.2, 3.85), (4.35, 3.9)], "x", -.42, .42, Y)
    for k in SIDES:
        rod(r, "oko_rama", (k*.42, 3.48, 4.86), (k*.47, 3.48, 4.86), .24, INK, 16)
        rod(r, "oko", (k*.47, 3.48, 4.86), (k*.485, 3.48, 4.86), .17, AMBER, 16)
        rod(r, "zrenica", (k*.485, 3.44, 4.9), (k*.495, 3.44, 4.9), .07, INK, 10)
    box(r, "daszek", 0, 3.95, 4.7, 1.0, .07, 1.05, GRAPH, .02)
    # Dziób: końcówka wysięgnika z krążkami.
    for y, t in ((3.36, .12), (3.12, 0)):
        for k in SIDES:
            beam(r, "dziob", (k*.26, y, 5.3), (k*.05, 3.02-t*.2, 7.3), .09, .09, Y)
    for i in range(5):
        z = 5.5+i*.36
        w = .25-.045*i
        beam(r, "stezenie", (-w, 3.3-.055*i, z), (w, 3.12-.02*i, z+.2), .045, .045, R_)
    rod(r, "krazek", (-.09, 3.0, 7.28), (.09, 3.0, 7.28), .2, INK, 14)
    # Czub: anteny i lampa ostrzegawcza.
    for i, (x, h) in enumerate(((-.2, .6), (0, .85), (.2, .55))):
        rod(r, "antena", (x, 3.95, 4.4-i*.05), (x*1.6, 3.95+h, 4.05-i*.05), .018, STEEL, 5)
    drum(r, "lampa", 0, 5.0, 3.98, 4.16, .1, AMBER, 12)
    # Skrzydła: wysięgniki rozłożone na boki, lotki z drabin i żaluzji.
    for k in SIDES:
        sh = (k*.4, .75, .7)
        el = (k*2.6, 2.0, .2)
        tip = (k*5.3, 1.35, -1.6)
        lattice(r, sh, el, .5, .4, 4, Y, .07)
        lattice(r, el, tip, .4, .16, 5, Y, .06)
        rod(r, "bark", (k*.4, .75, .35), (k*.4, .75, 1.05), .2, STEEL, 12)
        rod(r, "lokiec", (k*2.6, 2.0, -.1), (k*2.6, 2.0, .5), .16, STEEL, 12)
        for i in range(11):
            t = i/10
            if t < .45:
                q = t/.45
                px, py, pz = (sh[j]+(el[j]-sh[j])*q for j in range(3))
            else:
                q = (t-.45)/.55
                px, py, pz = (el[j]+(tip[j]-el[j])*q for j in range(3))
            long = 1.5+1.2*sin(pi*min(1, t*1.05))
            drop = -.5-.35*t
            e = (px+k*(.35+.9*t), py+drop, pz-long)
            mat = (Y, R_, STEEL, Y, SAGE)[i % 5]
            beam(r, "lotka", (px, py-.08, pz), e, .34, .035, mat, up=(k*.3, 1, .2))
            for j in range(1, 5):
                f = j/5
                c = tuple((px, py-.05, pz)[m]+(e[m]-(px, py-.05, pz)[m])*f for m in range(3))
                box(r, "zebro_lotki", *c, .3, .05, .035, GRAPH)
    # Ogon: przeciwwaga i wachlarz szyn.
    box(r, "przeciwwaga", 0, .35, -2.5, 1.0, .8, .6, GRAPH, .06)
    box(r, "pas", 0, .35, -2.81, .9, .14, .02, OCHRE)
    for i in range(7):
        a = radians(-39+13*i)
        beam(r, "sterowka", (.3*sin(a), .3, -2.75), (2.0*sin(a), .05+.35*cos(a), -2.75-2.0*cos(a)), .2, .05, (Y, R_)[i % 2], up=(0, 1, 0))
    # Nogi: podkulone bramki z wózkami jezdnymi zamiast palców.
    for k in SIDES:
        hip, knee, foot = (k*.45, -.9, -.6), (k*.62, -1.9, .35), (k*.7, -3.0, -.75)
        lattice(r, hip, knee, .3, .24, 2, Y, .055, up=(0, 0, 1))
        lattice(r, knee, foot, .24, .18, 3, Y, .05, up=(0, 0, 1))
        rod(r, "kolano", (k*.42, -1.9, .35), (k*.82, -1.9, .35), .13, STEEL, 12)
        box(r, "wozek", k*.7, -3.1, -.72, .3, .2, 1.0, GRAPH, .03)
        for z in (-1.08, -.72, -.36):
            rod(r, "kolo", (k*.54, -3.22, z), (k*.86, -3.22, z), .15, INK, 12)
    # Liny do pierścienia kopuły.
    for x, y, z in ((-.35, .85, -1.8), (.35, .85, -1.8), (-.35, .85, 1.5), (.35, .85, 1.5)):
        rod(r, "lina", (x, y, z), (x*1.2, 6.4, z*.5), .02, STEEL, 5)
    for k in SIDES:
        rod(r, "lina", (k*2.6, 2.2, .2), (k*1.1, 6.4, .1), .014, STEEL, 5)
    rod(r, "lina", (0, 3.99, 4.7), (0, 6.4, 1.4), .014, STEEL, 5)


@model(9000, (.4, .6, 1))
def run33_nest(r):
    # Gniazdo z dźwigarów, szyn i zbrojenia; pierścień promienia 2,2–3,4 m, w środku miejsce na jaja.
    rng = random.Random(33)
    mats = (OCHRE, RUST, GRAPH, STEEL, SAGE, RUST)
    drum(r, "podstawa", 0, 0, 0, .1, 3.5, NIGHT, 40)
    halo(r, 0, .09, 0, 3.48, BRASS, .035, 40)
    for layer in range(5):
        for i in range(15):
            a = tau*(i+layer*.5)/15+rng.uniform(-.06, .06)
            rad = 2.75+.16*layer+rng.uniform(-.12, .12)
            y = .2+layer*.2+rng.uniform(-.03, .05)
            half = rng.uniform(.7, 1.15)
            tilt = rng.uniform(-.13, .13)
            tx, tz = cos(a), -sin(a)
            cx, cz = rad*sin(a), rad*cos(a)
            mat = mats[(i*7+layer*3) % 6]
            p = (cx-tx*half, y-tilt*half, cz-tz*half)
            q = (cx+tx*half, y+tilt*half, cz+tz*half)
            kind = (i+layer) % 3
            if kind == 0:  # dwuteownik
                beam(r, "stopka", tuple(v+(0, .08, 0)[m] for m, v in enumerate(p)), tuple(v+(0, .08, 0)[m] for m, v in enumerate(q)), .17, .03, mat)
                beam(r, "stopka", tuple(v-(0, .08, 0)[m] for m, v in enumerate(p)), tuple(v-(0, .08, 0)[m] for m, v in enumerate(q)), .17, .03, mat)
                beam(r, "srodnik", p, q, .03, .16, mat)
            elif kind == 1:
                rod(r, "rura", p, q, .07, mat, 8)
            else:
                beam(r, "katownik", p, q, .14, .1, mat)
    for i in range(16):
        a = tau*i/16+rng.uniform(-.1, .1)
        b = a+rng.uniform(.5, .9)
        wire(r, smooth([(2.4*sin(a), .3, 2.4*cos(a)), (3.2*sin((a+b)/2), 1.05+rng.random()*.35, 3.2*cos((a+b)/2)), (2.9*sin(b), .5, 2.9*cos(b))], 4), .022, (COPPER, INK, RUST)[i % 3], 5)


@model(1600, (.4, .25, 1))
def run33_buoy(r):
    # Boja jako jajo: korpus z pasem, pierścień, lampka i dzwon. y = 0 podstawa, wysokość 1,7.
    form(r, "korpus", 0, 0, [(.02, .3, .3, 0), (.18, .56, .56, 0), (.45, .72, .72, 0), (.75, .74, .74, 0), (1.05, .6, .6, 0), (1.32, .36, .36, 0), (1.45, .2, .2, 0)], CREAM, 20)
    form(r, "pas", 0, 0, [(.5, .735, .735, 0), (.55, .755, .755, 0), (.72, .76, .76, 0), (.78, .745, .745, 0)], ROYAL, 20)
    for a in (0, tau/3, 2*tau/3):
        rod(r, "pret", (.24*cos(a), 1.36, .24*sin(a)), (.05*cos(a), 1.72, .05*sin(a)), .018, STEEL, 5)
    drum(r, "lampka", 0, 0, 1.44, 1.56, .07, GREEN, 10)
    halo(r, 0, 1.6, 0, .12, STEEL, .014, 14)
    wire(r, ringpts(0, .32, .74, .09, "z", 10), .02, STEEL, 5)


@model(2600, (.5, .3, 1))
def run33_feeder(r):
    # Kontener-paśnik dla żurawia: 2,4 × 1,25 × 1,3 m, na haku z poprzeczką.
    w, h, d = 2.4, 1.25, 1.3
    box(r, "wnetrze", 0, h/2, 0, w-.12, h-.12, d-.12, OCHRE)
    for x in SIDES:
        for z in SIDES:
            box(r, "slupek", x*(w/2-.06), h/2, z*(d/2-.06), .12, h, .12, GRAPH, .01)
    for y in (.06, h-.06):
        for z in SIDES:
            box(r, "belka", 0, y, z*(d/2-.05), w, .12, .1, GRAPH, .01)
        for x in SIDES:
            box(r, "belka", x*(w/2-.05), y, 0, .1, .12, d, GRAPH, .01)
    for z in SIDES:
        for i in range(9):
            box(r, "fala", -1.0+i*.25, h/2, z*(d/2-.04), .12, h-.24, .05, OCHRE, .008)
        goods(r, "crate", 0, h/2, z*(d/2+.012), 1.3, .65, 0 if z > 0 else pi)
    for x in SIDES:
        for z in SIDES:
            rod(r, "zawiesie", (x*1.1, h, z*.55), (0, h+.75, 0), .016, STEEL, 5)
    drum(r, "hak", 0, 0, h+.7, h+.85, .1, BRASS, 10)


# ───────────── sprzęt galerii ─────────────

def railing(w):
    def build(r):
        for y in WIRES:
            rod(r, "linka", (-w/2, y, 0), (w/2, y, 0), .009, WIRE, 4)
        for x in (-w/2+.03, w/2-.03):
            rod(r, "slupek", (x, 0, 0), (x, 1.05, 0), .026, BRASS, 6)
        rod(r, "porecz", (-w/2, 1.06, 0), (w/2, 1.06, 0), .036, BRASS, 7)
        box(r, "stopka", 0, .03, 0, w, .06, .07, NIGHT)
    return build


for _n, _w in (("", 2), ("_15", 1.5), ("_10", 1)):
    named("run33_rail"+_n, 1200, (.4, .3, 1), railing(_w))


@model(900, (.4, -.4, 1))
def run33_spots(r):
    # Szynoprzewód 2,4 m z czterema reflektorami; y = 0 to sufit.
    box(r, "szyna", 0, -.03, 0, 2.4, .05, .06, INK)
    for i, (x, t, q) in enumerate(((-.9, .5, .3), (-.3, -.4, .5), (.35, .5, -.35), (.95, -.5, -.3))):
        rod(r, "przegub", (x, -.05, 0), (x, -.16, 0), .018, STEEL, 5)
        e = (x+q*.18, -.34, t*.18)
        rod(r, "oprawa", (x-q*.1, -.13, -t*.1), e, .065, NIGHT, 10)
        g = tuple(e[m]+(e[m]-(x-q*.1, -.13, -t*.1)[m])*.03 for m in range(3))
        rod(r, "soczewka", e, g, .052, WHITE, 10)


@model(1500, (.4, .4, 1))
def run33_bench(r):
    # Ława galerii 2 m: tapicerowane siedzisko na mosiężnych płozach.
    slab(r, "siedzisko", 0, .4, 0, 2.0, .13, .62, .05, PLUM)
    for x in (-.5, 0, .5):
        box(r, "szew", x, .534, 0, .014, .006, .56, INK)
    box(r, "rama", 0, .37, 0, 1.9, .05, .52, WALNUT)
    for x in (-.75, .75):
        for z in SIDES:
            box(r, "noga", x, .18, z*.22, .04, .36, .04, BRASS)
        box(r, "ploza", x, .015, 0, .05, .03, .58, BRASS)


@model(1500, (.4, .3, 1))
def run33_rope(r):
    # Słupki z liną 2 m; lina opada łagodnie.
    for x in (-1, 1):
        drum(r, "stopa", x, 0, 0, .03, .16, BRASS, 16)
        rod(r, "slupek", (x, .03, 0), (x, .92, 0), .022, BRASS, 8)
        ball(r, "galka", x, .95, 0, .045, BRASS, 10, 6)
    wire(r, [(-1+2*i/14, .86-.22*sin(pi*i/14), 0) for i in range(15)], .026, PLUM, 7)


@model(2200, (.4, .3, 1))
def run33_riser(r):
    # Pancerna gablota wysuwana z posadzki, 1,5 × 1,45 × 0,7 m; w środku replika z rezerwy.
    w, h, d = 1.5, 1.45, .7
    box(r, "trzon", 0, h/2-.05, 0, w-.1, h-.1, d-.1, GRAPH)
    for z in SIDES:
        yaw = 0 if z > 0 else pi
        box(r, "plyta", 0, .5, z*(d/2-.03), w, .86, .06, NIGHT, .02)
        goods(r, "keep", 0, .52, z*(d/2+.004), 1.16, .41, yaw)
        for y in (.13, .9):
            box(r, "listwa", 0, y, z*(d/2), w, .03, .03, BRASS)
        box(r, "swiatlo", 0, .985, z*(d/2-.02), w-.16, .03, .03, WHITE)
        box(r, "okno", 0, 1.18, z*(d/2-.04), w-.2, .3, .02, GLASS)
        rod(r, "waza", (-.42, 1.05, z*.2), (-.42, 1.26, z*.2), .09, COPPER, 10)
        rod(r, "waza", (0, 1.05, z*.2), (0, 1.3, z*.2), .06, CREAM, 10)
        rod(r, "waza", (.42, 1.05, z*.2), (.42, 1.2, z*.2), .11, PLUM, 10)
    box(r, "wieko", 0, h-.05, 0, w, .1, d, PORC, .02)
    box(r, "wieko_listwa", 0, h-.115, 0, w+.01, .025, d+.01, BRASS)
    for x in SIDES:
        box(r, "bok", x*(w/2-.03), h/2, 0, .06, h-.1, d-.02, NIGHT, .01)


@model(700, (.4, .5, 1))
def run33_hatch(r):
    # Klapa w posadzce nad gablotą: rama i dwa skrzydła z paskami.
    box(r, "rama", 0, .008, 0, 1.72, .016, .92, BRASS)
    for k in SIDES:
        box(r, "skrzydlo", k*.4, .012, 0, .78, .018, .82, NIGHT)
        for i in range(4):
            beam(r, "pas", (k*.4-.3+i*.18, .023, -.34), (k*.4-.18+i*.18, .023, .34), .06, .004, OCHRE)


def stand(key):
    def build(r):
        # Pulpit z opisem: 0,86 × 0,57 m, pochylony do czytania.
        box(r, "stopa", 0, .015, 0, .5, .03, .34, BRASS, .008)
        box(r, "noga", 0, .5, -.02, .07, .96, .05, NIGHT)
        chunk(r, "pulpit", (0, 1.06, .04), (.94, .035, .64), (35, 0, 0), NIGHT)
        n = (0, cos(radians(35)), sin(radians(35)))
        tab(r, key, 0, 1.06+n[1]*.022, .04+n[2]*.022, .88, .58, 0, radians(55))
    return build


for _k in LABELS:
    named("run33_tab_"+_k, 200, (.2, .5, 1), stand(_k))


def banner(key):
    def build(r):
        # Baner 1,2 × 3,3 m, druk z obu stron; y = 0 to dolny drążek.
        for y in (0, 3.3):
            rod(r, "drazek", (-.68, y, 0), (.68, y, 0), .028, BRASS, 8)
        box(r, "plotno", 0, 1.65, 0, 1.2, 3.28, .012, NIGHT)
        for z, yaw in ((.009, 0), (-.009, pi)):
            goods(r, key, 0, 1.65, z, 1.2, 3.28, yaw)
        for k in SIDES:
            rod(r, "linka", (k*.6, 3.3, 0), (k*.6, 4.3, 0), .008, STEEL, 4)
    return build


for _k in ("crane", "sky", "tale", "basia", "knot"):
    named("run33_banner_"+_k, 300, (.3, .1, 1), banner("ban_"+_k))


@model(2200, (.3, .1, 1))
def run33_voice(r):
    # Ekran przewodnika audio: rama 2,72 × 0,96 m, słuchawki u góry, głośniki; tył z = 0, płótno w z = 0,08.
    box(r, "tyl", 0, 0, .035, 2.78, 1.0, .07, NIGHT, .02)
    for y in (-.47, .47):
        box(r, "rama", 0, y, .06, 2.84, .07, .09, BRASS, .012)
    for x in (-1.385, 1.385):
        box(r, "rama", x, 0, .06, .07, .9, .09, BRASS, .012)
    wire(r, ringpts(0, .56, .07, .3, "z", 16, 0, pi), .035, INK, 8)
    for k in SIDES:
        rod(r, "nausznik", (k*.3-.06*k, .56, .07), (k*.3+.05*k, .56, .07), .12, PLUM, 14)
        box(r, "glosnik", k*1.56, 0, .07, .24, .72, .12, NIGHT, .02)
        for i in range(8):
            box(r, "szczelina", k*1.56, -.28+i*.08, .133, .17, .022, .01, BRASS)


@model(3600, (.4, .25, 1))
def run33_pylon(r):
    # Słup przewodnika w rotundzie: ekran od przodu i z tyłu; środek ekranów y = 1,75.
    box(r, "stopa", 0, .06, 0, 1.3, .12, .5, NIGHT, .02)
    box(r, "stopa_listwa", 0, .125, 0, 1.32, .02, .52, BRASS)
    for x in (-.5, .5):
        box(r, "noga", x, .72, 0, .08, 1.2, .14, BRASS)
    box(r, "skrzynia", 0, 1.75, 0, 2.7, .98, .14, NIGHT, .02)
    for z in SIDES:
        for y in (1.28, 2.22):
            box(r, "rama", 0, y, z*.08, 2.74, .06, .05, BRASS, .01)
        for x in (-1.34, 1.34):
            box(r, "rama", x, 1.75, z*.08, .06, .92, .05, BRASS, .01)
    wire(r, ringpts(0, 2.3, 0, .32, "z", 16, 0, pi), .04, INK, 8)
    for k in SIDES:
        rod(r, "nausznik", (k*.24, 2.3, 0), (k*.38, 2.3, 0), .13, PLUM, 14)


KINDS = ("remote", "circle", "umbrella", "phones", "ducks", "keys")


def case(kind):
    def build(r):
        plinth(r, .95, .92, .95)
        glassbox(r, 0, .92, 0, .86, .78, .86)
        slab(r, "sukno", 0, .92, 0, .74, .02, .74, .04, PLUM)
        box(r, "swiatlo", 0, 1.665, 0, .5, .02, .06, WHITE)
        if kind == "remote":
            slab(r, "poduszka", 0, .94, 0, .5, .12, .34, .06, OCHRE)
            chunk(r, "pilot", (0, 1.2, 0), (.13, .5, .05), (-20, 0, 24), INK)
            from mathutils import Euler, Vector
            m = Euler((radians(-20), 0, radians(24))).to_matrix()
            for i in range(5):
                for j in range(3):
                    c = Vector((0, 1.2, 0))+m @ Vector((-.036+j*.036, -.16+i*.055, .03))
                    chunk(r, "guzik", tuple(c), (.024, .03, .014), (-20, 0, 24), CREAM)
            c = Vector((0, 1.2, 0))+m @ Vector((0, .2, .03))
            chunk(r, "zasilanie", tuple(c), (.05, .03, .016), (-20, 0, 24), AMBER)
            for k in SIDES:
                rod(r, "uchwyt", (k*.1, .95, -.05), (k*.07, 1.16, -.05), .01, BRASS, 5)
        elif kind == "circle":
            # Pierścień z siedmioma kreskami na garnku: znak, którego kurator nie rozpoznał.
            drum(r, "garnek", 0, 0, .94, 1.14, .2, COPPER, 20)
            drum(r, "rant", 0, 0, 1.13, 1.16, .215, COPPER, 20)
            for k in SIDES:
                wire(r, ringpts(k*.22, 1.08, 0, .05, "z", 8, -pi/2, pi/2) if k > 0 else ringpts(k*.22, 1.08, 0, .05, "z", 8, pi/2, 3*pi/2), .012, INK, 5)
            c = (0, 1.42, 0)
            wire(r, ringpts(*c, .19, "z", 28), .026, BRASS, 8)
            for i in range(7):
                a = tau*i/7+pi/2
                rod(r, "kreska", (c[0]+.13*cos(a), c[1]+.13*sin(a), 0), (c[0]+.25*cos(a), c[1]+.25*sin(a), 0), .013, BRASS, 6)
            rod(r, "stojak", (0, 1.14, 0), (0, 1.24, 0), .012, INK, 5)
        elif kind == "umbrella":
            for i in range(8):
                a, b = tau*i/8, tau*(i+1)/8
                p = [(0, 1.56, 0), (.34*cos(a), 1.36, .34*sin(a)), (.34*cos(b), 1.36, .34*sin(b))]
                loft(r, "poszycie", [[p[0], (p[0][0]+.001, p[0][1], p[0][2]), (0, 1.55, .001)], [p[1], p[2], (p[2][0]*.98, 1.345, p[2][2]*.98)]], (ROYAL, CREAM)[i % 2])
            rod(r, "laska", (0, 1.02, 0), (0, 1.6, 0), .012, STEEL, 6)
            wire(r, [(0, 1.04, 0), (0, .98, 0), (.03, .96, 0), (.07, .98, 0), (.075, 1.02, 0)], .013, WALNUT, 6)
        elif kind == "phones":
            for i in range(5):
                a = -.5+i*.25
                chunk(r, "telefon", (-.26+i*.13, 1.1+.03*(i % 2), -.05+.04*i), (.1, .22+.02*(i % 3), .024), (-14, a*60, 0), INK)
                chunk(r, "ekran", (-.26+i*.13+.013*sin(a), 1.1+.03*(i % 2)+.003, -.05+.04*i+.014), (.086, .17, .004), (-14, a*60, 0), (ROYAL, PLUM, SAGE, OCHRE, ROYAL)[i])
            for i in range(3):
                wire(r, [(-.25+i*.2, .95, .22), (-.2+i*.2, .96, .28), (-.1+i*.2, .95, .24), (-.12+i*.2, .96, .16)], .009, CREAM, 5)
        elif kind == "ducks":
            for i, (x, z, s) in enumerate(((0, .02, 1.3), (-.22, .16, .7), (.22, .18, .7), (-.02, .27, .55))):
                form(r, "kaczka", x, z, [(.94, .09*s, .11*s, 0), (.98, .12*s, .15*s, 0), (.94+.09*s, .11*s, .14*s, 0), (.94+.14*s, .05*s, .06*s, 0)], OCHRE, 12)
                ball(r, "glowka", x, .94+.2*s, z+.06*s, .075*s, OCHRE, 12, 7)
                box(r, "dziob", x, .94+.19*s, z+.145*s, .05*s, .018*s, .05*s, COPPER)
                for k in SIDES:
                    ball(r, "oko", x+k*.035*s, .94+.225*s, z+.118*s, .012*s, INK, 6, 4)
        else:
            for i in range(9):
                x, z = -.27+(i % 3)*.27, -.2+(i//3)*.2
                wire(r, ringpts(x, .955, z, .045, "y", 10), .011, (BRASS, COPPER, STEEL)[i % 3], 5)
                rod(r, "trzon", (x+.045, .955, z), (x+.17, .955, z), .01, (BRASS, COPPER, STEEL)[i % 3], 5)
                box(r, "zab", x+.155, .955, z+.025, .025, .01, .04, (BRASS, COPPER, STEEL)[i % 3])
    return build


for _k in KINDS:
    named("run33_case_"+_k, 3200, (.4, .35, 1), case(_k))


# ───────────── kasa i szatnia ─────────────

@model(5200, (.35, .25, 1))
def run33_desk(r):
    # Lada kasowa 3,6 m, front +Z: pionowe lamele, blat z orzecha, dwa ekrany, dzwonek, stos biletów.
    pts = [(-1.8, -.42), (1.8, -.42), (1.8, .1), (1.35, .46), (-1.35, .46), (-1.8, .1)]
    prism(r, "cokol", [(x*.96, z*.9) for x, z in pts], "y", 0, .1, INK)
    prism(r, "korpus", pts, "y", .1, 1.0, NIGHT)
    prism(r, "blat", [(x*1.03, z*1.08) for x, z in pts], "y", 1.0, 1.07, WALNUT)
    prism(r, "listwa", [(x*1.01, z*1.02) for x, z in pts], "y", .95, .98, BRASS)
    for i in range(19):
        box(r, "lamela", -1.26+i*.14, .54, .475, .07, .76, .04, PORC, .01)
    box(r, "tlo", 0, .56, .5, 1.5, .44, .03, NIGHT, .01)
    goods(r, "kasa", 0, .56, .518, 1.42, .355)
    for x, c in ((-.85, "till"), (.85, "queue")):
        w = .56 if c == "till" else .32
        box(r, "ekran", x, 1.36, -.02, w+.06, .36, .04, GRAPH, .01)
        screen(r, c, x, 1.36, -.043, w, .28 if c == "till" else .3, pi)
        goods(r, "guide", x, 1.36, .004, .28, .2)
        rod(r, "noga", (x, 1.07, 0), (x, 1.2, 0), .024, BRASS, 7)
    form(r, "dzwonek", 0, .22, [(1.07, .08, .08, 0), (1.1, .078, .078, 0), (1.15, .04, .04, 0), (1.18, .012, .012, 0)], BRASS, 12)
    for i in range(6):
        box(r, "bilety", .36+.004*(i % 2), 1.08+i*.012, .16, .16, .01, .09, (CREAM, OCHRE)[i % 2])
    for i in range(3):
        wire(r, ringpts(-.35+i*.02, 1.12+i*.05, .16, .08, "z", 10, 0, pi), .014, INK, 5)


@model(3600, (.35, .2, 1))
def run33_kiosk(r):
    # Automat biletowy z ekranem; plecy z = -0,3.
    box(r, "cokol", 0, .05, 0, .72, .1, .52, INK)
    box(r, "korpus", 0, .98, -.02, .8, 1.8, .54, NIGHT, .05)
    box(r, "czolo", 0, 1.22, .26, .72, 1.12, .04, GRAPH, .02)
    screen(r, "ticket", 0, 1.28, .284, .62, .93)
    box(r, "korona", 0, 1.94, 0, .86, .1, .58, BRASS, .02)
    box(r, "swiatlo", 0, 1.875, .26, .62, .02, .03, WHITE)
    box(r, "szuflada", 0, .5, .27, .44, .12, .05, INK, .01)
    box(r, "bilet", .05, .49, .31, .14, .004, .1, CREAM)
    for i in range(6):
        box(r, "szczelina", 0, .22+i*.03, .252, .5, .012, .01, INK)


@model(6500, (.35, .2, 1))
def run33_coats(r):
    # Szatnia: regał 3 m z numerami, płaszcze zapomnianych zwiedzających. Tył z = 0.
    rng = random.Random(8)
    for x in (-1.5, -.5, .5, 1.5):
        box(r, "slup", x, 1.1, .3, .06, 2.2, .5, WALNUT, .01)
    for y in (.08, 1.95, 2.2):
        box(r, "polka", 0, y, .3, 3.06, .05, .52, WALNUT, .01)
    box(r, "tyl", 0, 1.1, .03, 3.0, 2.2, .03, NIGHT)
    rod(r, "drazek", (-1.5, 1.75, .32), (1.5, 1.75, .32), .02, BRASS, 8)
    x = -1.36
    i = 0
    while x < 1.4:
        if min(abs(x-q) for q in (-.5, .5)) > .12 and rng.random() < .78:
            m = (PLUM, OCHRE, SAGE, GRAPH, ROYAL, CREAM)[i % 6]
            h = rng.uniform(.85, 1.25)
            wire(r, [(x, 1.77, .32), (x, 1.68, .32)], .008, STEEL, 4)
            form(r, "plaszcz", x, .32, [(1.68-h, .075, .2, 0), (1.68-h*.5, .06, .19, 0), (1.6, .055, .2, 0), (1.67, .03, .07, 0)], m, 8)
            for k in SIDES:
                rod(r, "rekaw", (x, 1.58, .32+k*.19), (x+.01, 1.58-h*.55, .32+k*.24), .05, m, 7)
        x += rng.uniform(.15, .22)
        i += 1
    for j in range(5):
        slab(r, "kapelusz", -1.2+j*.55, 1.975, .3, .34, .02, .3, .1, (GRAPH, SAND, PLUM)[j % 3])
        drum(r, "glowka", -1.2+j*.55, .3, 1.99, 2.12, .1, (GRAPH, SAND, PLUM)[j % 3], 12)
    for j in range(3):
        goods(r, "nr17", -1.0+j, 2.32, .32, .3, .21)
        box(r, "tabl", -1.0+j, 2.32, .3, .33, .24, .02, BRASS)
        box(r, "but", -1.1+j*.95, .16, .32, .12, .1, .3, INK, .03)
        box(r, "but", -.94+j*.95, .16, .32, .12, .1, .3, INK, .03)


@model(3400, (.4, .3, 1))
def run33_headsets(r):
    # Wózek ze słuchawkami przewodnika audio, dwustronny.
    for x in (-.55, .55):
        for z in (-.24, .24):
            rod(r, "kolo", (x-.02, .06, z), (x+.02, .06, z), .06, INK, 10)
        box(r, "bok", x, .82, 0, .05, 1.4, .56, WALNUT, .01)
    for y in (.16, 1.52):
        box(r, "polka", 0, y, 0, 1.12, .04, .56, WALNUT, .01)
    box(r, "tablica", 0, .84, 0, 1.06, 1.3, .03, NIGHT)
    for z, s in ((.05, 1), (-.05, -1)):
        for i in range(3):
            for j in range(4):
                if (i*3+j*5+(s > 0)) % 7 == 0:
                    continue
                x, y = -.4+j*.267, .5+i*.4
                wire(r, ringpts(x, y, z, .075, "z", 8, 0, pi), .012, INK, 5)
                for k in SIDES:
                    rod(r, "nausznik", (x+k*.06, y, z), (x+k*.095, y, z), .036, (PLUM, OCHRE, SAGE)[i], 8)
        goods(r, "guide", 0, 1.62, z*.3, .34, .24, 0 if s > 0 else pi)
    box(r, "glowica", 0, 1.62, 0, .42, .3, .02, BRASS)


@model(1700, (.4, .3, 1))
def run33_gate(r):
    # Kołowrót: słupek z ramionami i czytnikiem biletów.
    box(r, "stopa", 0, .02, 0, .34, .04, .9, BRASS, .01)
    box(r, "korpus", 0, .5, 0, .24, .92, .82, NIGHT, .05)
    box(r, "blat", 0, .98, 0, .28, .05, .88, PORC, .02)
    box(r, "czytnik", 0, 1.02, .26, .16, .03, .2, INK)
    box(r, "oczko", 0, 1.037, .26, .1, .006, .03, GREEN)
    drum(r, "os", .16, -.05, .7, .82, .07, STEEL, 12)
    for a in (0, 120, 240):
        b = radians(a)
        rod(r, "ramie", (.16, .76, -.05), (.16+.5*max(.05, cos(b)), .76-.42*abs(sin(b)), -.05+.12*sin(b)), .02, STEEL, 7)


def trail(r, pts, mat, w=.14, y=.008, dash=0):
    """Pasek w posadzce przez punkty (x, z); odcinki wzdłuż osi, `dash` dzieli je na kreski."""
    for i, ((x0, z0), (x1, z1)) in enumerate(zip(pts, pts[1:])):
        dx, dz = x1-x0, z1-z0
        n = abs(dx)+abs(dz)
        u, v = dx/n, dz/n
        a, b = (w/2 if i else 0), n+w/2
        parts = [(a, b)]
        if dash:
            k = max(1, round((b-a)/(dash*1.6)))
            step = (b-a)/k
            parts = [(a+j*step, a+j*step+step*.62) for j in range(k)]
        for p, q in parts:
            m = (p+q)/2
            box(r, "pasek", x0+u*m, y/2, z0+v*m, abs(u)*(q-p)+abs(v)*w, y, abs(v)*(q-p)+abs(u)*w, mat)


@model(1200, (0, .01, 1))
def run33_trails(r):
    # Ścieżki zwiedzania od bramek do sal; kropka na końcu, strzałki po drodze. Fiolet prowadzi na rampę.
    for mat, pts in (
        (SAGE, [(-.84, 19), (-.84, 12.5), (-12.7, 12.5), (-12.7, 6), (-14.6, 6)]),
        (ROYAL, [(-.56, 19), (-.56, 12.24), (-12.4, 12.24), (-12.4, -10), (-14.6, -10)]),
        (OCHRE, [(.84, 19), (.84, 12.5), (12.7, 12.5), (12.7, 7), (14.6, 7)]),
        (PORC, [(.56, 19), (.56, 12.24), (12.4, 12.24), (12.4, -8), (14.6, -8)]),
        (PLUM, [(0, 19), (0, 10.1), (2.4, 10.1)]),
    ):
        trail(r, pts, mat)
        x, z = pts[-1]
        drum(r, "kropka", x, z, 0, .009, .3, mat, 20)
        drum(r, "srodek", x, z, 0, .011, .14, NIGHT, 16)


@model(200, (.3, .3, 1))
def run33_tape(r):
    # Taśma na podłodze w miejscu brakującego eksponatu, 2,8 × 2,2 m, z krzyżykiem na środku.
    for z in SIDES:
        trail(r, [(-1.4, z*1.1), (1.4, z*1.1)], OCHRE, .07, .006, .4)
    for x in SIDES:
        trail(r, [(x*1.4, -1.1), (x*1.4, 1.1)], OCHRE, .07, .006, .4)
    for k in SIDES:
        beam(r, "krzyzyk", (-.22, .003, -.22*k), (.22, .003, .22*k), .06, .006, OCHRE, up=(0, 1, 0))


@model(1300, (.3, .2, 1))
def run33_column(r):
    # Kolumna sali, 4,1 m: mosiężna stopa, kanelury, szczelina światła pod stropem.
    drum(r, "stopa", 0, 0, 0, .14, .33, INK, 20)
    drum(r, "stopa2", 0, 0, .14, .2, .3, BRASS, 20)
    drum(r, "trzon", 0, 0, .2, 3.86, .24, PORC, 20)
    for y in (1.05, 1.16):
        drum(r, "obrecz", 0, 0, y, y+.03, .255, BRASS, 20)
    drum(r, "swiatlo", 0, 0, 3.86, 3.92, .2, WHITE, 20)
    drum(r, "glowica", 0, 0, 3.92, 4.1, .36, NIGHT, 20)


if __name__ == "__main__":
    main("run33")
