"""Kamienna Dolna: sklepienie z tubingów, schody, brama i okna Kuźni, pancerz składu, namioty, maszyna drukarska,
makieta miasta, rama wielkiej mapy, nadajnik, maszt z głośnikami i nosze. Metry glTF, Y w górę, przód +Z.
D:/Blender/blender.exe -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/sets/dolna.py -- [--only dol_press] [--no-preview]
"""
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from map_kit import *  # noqa: F401,F403
from map_kit import (
    AMBER, BLUE, CONCRETE, DARK, FABRIC, GLASS, GREEN, HIVIS, METAL, PLASTIC, RUBBER, RUST, SIDES, TRIM, VIOLET, WHITE, WOOD,
    beam, box, cos, disc, drum, lettering, main, model, form, panel, pi, prism, radians, ringpts, rod, sin, slab, tau, wire,
)
from metro_kamienna import stairs

LINING, PAPER, TARP, OLIVE = "mat_mtr_tunnel_lining", "mat_vlt_paper", "mat_cave_tarp", "mat_brk_olive"
NAVY, OCHRE = "mat_dol_night_paint", "mat_run9_tile_ochre"
PATCH, PLATE, SAND, BRASS = "mat_kz_patch_plate", "mat_junk_rust_plate", "mat_brk_sand", "mat_vlt_brass"

SPAN, RISE = 13.0, 7.9


def arch(r, name, z0, z1, a0, a1, out, inn, mat, steps):
    """Wycinek łuku sklepienia między kątami (stopnie); `out` i `inn` to odsunięcia od lica w głąb i do środka."""
    pts = lambda off: [((SPAN+off)*cos(radians(a0+(a1-a0)*i/steps)), (RISE+off)*sin(radians(a0+(a1-a0)*i/steps))) for i in range(steps+1)]
    prism(r, name, pts(out)+pts(-inn)[::-1], "z", z0, z1, mat)


@model(9000, (.3, -.35, 1))
def dol_vault(r):
    """Sześć metrów sklepienia: pierścienie tubingów, żebro nośne z oprawami, rury i korytka wzdłuż hali."""
    # Pasy przy wezgłowiach zostają betonowe, środek to granatowe „niebo” z bursztynową obwódką.
    for a0, a1, mat, n in ((0, 38, LINING, 8), (38, 142, NAVY, 22), (142, 180, LINING, 8)):
        arch(r, "shell", -3, 3, a0, a1, .3, -.12, mat, n)
    for a in (38, 142):
        arch(r, "band", -3, 3, a-.55, a+.55, 0, -.09, OCHRE, 1)
    # Świetlna listwa nad murem prowadzi wzrok od schodów do mapy.
    for a in (6.5, 173.5):
        x, y = (SPAN-.3)*cos(radians(a)), (RISE-.3)*sin(radians(a))
        box(r, "ledge", x, y-.12, 0, .3, .07, 6, METAL)
        box(r, "neon", x, y-.03, 0, .07, .07, 5.6, VIOLET)
    for i in range(4):
        z = -3+i*1.5
        arch(r, "ring", z+.0, z+.14, 0, 180, .1, .06, CONCRETE, 30)
    for k in range(1, 18):
        a = k*10
        for i in range(4):
            z = -3+i*1.5
            arch(r, "keel", z+.14, z+1.5, a-.5, a+.5, .05, .03, CONCRETE, 1)
    # Żebro nośne ze skręcanych segmentów.
    arch(r, "rib", -.24, .24, 0, 180, -.0, .3, METAL, 36)
    arch(r, "flange", -.36, .36, 0, 180, -.28, .36, TRIM, 36)
    for a in (30, 60, 90, 120, 150):
        x, y = (SPAN-.4)*cos(radians(a)), (RISE-.4)*sin(radians(a))
        box(r, "splice", x, y, 0, .5, .5, .8, RUST, .03)
    # Oprawa na żebrze: strzałka świetlna w dół hali.
    for a in (52, 128):
        x, y = (SPAN-.62)*cos(radians(a)), (RISE-.62)*sin(radians(a))
        box(r, "cage", x, y, 0, .42, .2, 1.5, DARK, .03)
        box(r, "tube", x, y-.12, 0, .26, .05, 1.36, WHITE)
    for a, rad, m in ((22, .16, RUST), (25.5, .1, TRIM), (155, .2, METAL), (159.5, .1, RUST)):
        x, y = (SPAN-.34-rad)*cos(radians(a)), (RISE-.34-rad)*sin(radians(a))
        rod(r, "pipe", (x, y, -3), (x, y, 3), rad, m, 10)
        for z in (-1.5, 1.5):
            rod(r, "collar", (x, y, z-.07), (x, y, z+.07), rad*1.25, DARK, 10)
    for s in SIDES:
        x, y = s*4.2, RISE*(1-(4.2/SPAN)**2)**.5-.62
        box(r, "tray", x, y, 0, .6, .05, 6, METAL)
        for d in SIDES:
            box(r, "lip", x+d*.3, y+.06, 0, .03, .16, 6, METAL)
        for i, m in enumerate((RUBBER, PLASTIC, RUBBER, HIVIS)):
            rod(r, "cable", (x-.2+i*.13, y+.08, -3), (x-.2+i*.13, y+.08, 3), .05, m, 5)


@model(1500, (.3, -.35, 1))
def dol_bulbs(r):
    """Sznur dwunastu żarówek pod sklepieniem (jedna na osobę): cztery zwisy między hakami, środek łuku = x 0."""
    rng = random.Random(12)
    hooks = [-9.2, -4.7, 0, 4.7, 9.2]
    at = lambda x: RISE*(1-(x/SPAN)**2)**.5-.3
    for a, b in zip(hooks, hooks[1:]):
        ya, yb = at(a), at(b)
        line = lambda t: (a+(b-a)*t, ya+(yb-ya)*t-1.7*t*(1-t), 0)
        wire(r, [line(i/8) for i in range(9)], .016, RUBBER, 4)
        for i in range(3):
            x, y, _ = line((i+.5)/3+rng.uniform(-.04, .04))
            drum(r, "cap", x, 0, y-.1, y, .045, DARK, 6)
            lamp = WHITE if rng.random() < .3 else AMBER
            drum(r, "bulb", x, 0, y-.2, y-.1, .1, lamp, 8, .055)
            drum(r, "bulb", x, 0, y-.29, y-.2, .045, lamp, 8, .1)
    for x in hooks:
        drum(r, "hook", x, 0, at(x)-.04, at(x)+.2, .03, TRIM, 5)


@model(1200, (.5, .4, 1))
def dol_tent_roll(r):
    """Zwinięty namiot: rulon płótna w pasach, maszty i worek śledzi. Czeka na lokatorów."""
    rod(r, "roll", (-1.05, .24, 0), (1.05, .24, 0), .24, OLIVE, 14)
    rod(r, "core", (-1.09, .24, 0), (1.09, .24, 0), .13, TARP, 10)
    for x in (-.62, .62):
        rod(r, "strap", (x-.035, .24, 0), (x+.035, .24, 0), .255, WOOD, 14)
    for i, z in enumerate((.34, .42, .5)):
        rod(r, "pole", (-1.15+i*.05, .04, z), (1.2-i*.04, .04, z), .035, WOOD, 6)
    soft(r, (.75, .15, -.42), (.42, .3, .3), SAND)


@model(7000, (.5, .4, -1))
def dol_stairs(r):
    """Wielkie schody 5,4 m na oś hali: lokalnie dół przy z = -4,2, góra przy z = +4,2."""
    run, rise, width, count = 8.4, 4.8, 5.4, 28
    for i in range(count):
        z, y = -run/2+(i+.5)*run/count, (i+1)*rise/count
        box(r, "tread", 0, y-.035, z, width-.4, .07, run/count, TRIM)
        box(r, "riser", 0, y-.12, z-run/count*.46, width-.4, rise/count, .02, DARK)
        box(r, "nose", 0, y-.012, z-run/count*.45, width-.5, .028, .035, HIVIS)
    slope = rise/run
    for x, w in ((-width/2+.1, .2), (width/2-.1, .2)):
        prism(r, "parapet", [(-run/2, 0), (-run/2, 1.0), (run/2, rise+1.0), (run/2, rise-.5)], "x", x-w/2, x+w/2, METAL)
        beam(r, "cap", (x, 1.04, -run/2), (x, rise+1.04, run/2), .3, .06, TRIM)
        inner = x-(w/2+.012 if x > 0 else -(w/2+.012))
        beam(r, "led", (inner, .32, -run/2+.1), (inner, rise+.32, run/2-.1), .02, .06, AMBER)
    # Środkowa poręcz dzieli ruch: w dół po prawej, w górę po prawej.
    for i in range(8):
        z = -run/2+.2+i*(run-1.2)/7
        y = (z+run/2)*slope
        rod(r, "post", (0, y+.05, z), (0, y+1.0, z), .03, TRIM, 8)
    for h, q, m in ((1.0, .045, BRASS), (.55, .025, TRIM)):
        rod(r, "rail", (0, h, -run/2), (0, rise*.9+h, run/2-.84), q, m, 10)


@model(6000, (.3, .15, 1))
def dol_gate(r):
    """Brama Kuźni 4,2 x 4,1 m: rama, prowadnica i dwa odsunięte skrzydła. Środek otworu x = 0, lico z = 0."""
    for s in SIDES:
        box(r, "jamb", s*2.28, 2.1, .1, .36, 4.2, .9, METAL, .03)
        for i in range(7):
            beam(r, "hazard", (s*2.28-.16, .15+i*.56, .557), (s*2.28+.16, .43+i*.56, .557), .16, .012, HIVIS)
        box(r, "led", s*2.088, 2.0, .3, .02, 3.6, .06, AMBER)
    # Oba skrzydła odsunięte na zachód, jedno za drugim: okna po wschodniej stronie zostają wolne.
    for k, x0 in enumerate((-3.5, -3.95)):
        z = .74+k*.26
        box(r, "leaf", x0, 2.05, z, 2.05, 3.9, .16, PATCH, .03)
        for y in (.5, 2.05, 3.6):
            box(r, "bar", x0, y, z+.11, 2.0, .2, .07, METAL, .015)
        for x in (-.8, 0, .8):
            box(r, "stile", x0+x, 2.05, z+.1, .12, 3.8, .05, METAL)
        for x in (-.5, .5):
            for y in (1.2, 2.9):
                rod(r, "rivet", (x0+x, y, z+.08), (x0+x, y, z+.11), .06, TRIM, 6)
        rod(r, "wheel", (x0, 4.12, z-.05), (x0, 4.12, z+.05), .15, TRIM, 12)
    box(r, "lintel", 0, 4.32, .1, 4.9, .36, .9, METAL, .03)
    box(r, "track", -1.4, 4.3, .86, 7.6, .14, .3, TRIM)
    for x in (-1.2, 1.2):
        box(r, "beacon", x, 4.56, .35, .3, .12, .2, DARK, .02)
        drum(r, "glow", x, .35, 4.62, 4.78, .09, AMBER, 10)


@model(2500, (.3, .15, 1))
def dol_window(r):
    """Okno hali 3,4 x 2,3 m w ścianie 0,8 m: kratownica szprosów, dwie szyby otwarte na przestrzał."""
    w, h, d = 3.4, 2.3, .8
    for s in SIDES:
        box(r, "side", s*(w/2-.05), h/2, 0, .1, h, d, METAL, .01)
        box(r, "sill", 0, h/2+s*(h/2-.05), 0, w, .1, d, METAL, .01)
    for i in range(1, 4):
        box(r, "mullion", -w/2+i*w/4, h/2, 0, .06, h, .12, TRIM)
    box(r, "bar", 0, h*.62, 0, w, .06, .12, TRIM)
    for i in range(4):
        x = -w/2+(i+.5)*w/4
        box(r, "pane", x, h*.8, 0, w/4-.08, h*.32, .012, GLASS)
        if i in (0, 3):
            box(r, "pane", x, h*.33, 0, w/4-.08, h*.54, .012, GLASS)
    box(r, "ledge", 0, .06, d/2+.08, w+.2, .08, .3, TRIM, .02)


@model(9000, (.45, .25, 1))
def dol_armor(r):
    """Pancerz na wagon metra (13,5 x 3,6 x 2,8): blachy ze strzelnicami, worki na dachu, gniazdo i drabinka."""
    rng = random.Random(4)
    for s in SIDES:
        z = s*1.5
        for i in range(8):
            x = -5.9+i*1.69
            if abs(x) < 1.3:
                continue
            m = (PATCH, PLATE, OLIVE, PATCH)[rng.randrange(4)]
            y0, y1 = 1.05+rng.uniform(-.05, .08), 3.2+rng.uniform(-.1, .1)
            tilt = s*.12
            for lo, hi in ((y0, 2.42), (2.62, y1)):
                beam(r, "plate", (x, lo, z+tilt*(1-(lo-1)/2.3)), (x, hi, z+tilt*(1-(hi-1)/2.3)), 1.6, .06, m, up=(0, 0, 1))
            for dx in (-.7, .7):
                beam(r, "strut", (x+dx, y0, z+tilt+s*.05), (x+dx, y1, z+s*.05), .09, .05, METAL, up=(0, 0, 1))
                for y in (y0+.2, 2.2, 2.85):
                    rod(r, "bolt", (x+dx, y, z+s*.08), (x+dx, y, z+s*.2), .04, TRIM, 6)
        box(r, "skirt", 0, .72, s*1.52, 13.2, .5, .07, METAL)
        for i in range(12):
            beam(r, "stripe", (-6.1+i*1.1, .52, s*1.565), (-5.8+i*1.1, .92, s*1.565), .16, .01, HIVIS, up=(0, 0, 1))
        # Znak ruchu na burcie: iskra w kole.
        x = s*3.4
        pts = ringpts(x, 2.0, s*1.70, .52, "z", 20)
        wire(r, pts, .035, AMBER, 5)
        prism(r, "spark", [(x+.1, 2.42), (x-.2, 1.94), (x, 1.94), (x-.1, 1.58), (x+.2, 2.06), (x, 2.06)], "z", s*1.70-.02, s*1.70+.02, AMBER)
    # Gniazdo na dachu z worków i tarcza działka.
    for k in range(2):
        for i in range(12):
            a = tau*i/12+k*.26
            soft(r, (-3.6+1.05*cos(a), 3.72+k*.2, .95*sin(a)), (.52, .22, .3), SAND)
    drum(r, "ring", -3.6, 0, 3.6, 3.95, .42, METAL, 14)
    box(r, "shield", -3.6, 4.35, .38, 1.1, .7, .06, PATCH, .02)
    for x in (-.12, .12):
        rod(r, "barrel", (-3.6+x, 4.35, .1), (-3.6+x, 4.42, 1.75), .05, DARK, 8)
        rod(r, "muzzle", (-3.6+x, 4.41, 1.6), (-3.6+x, 4.43, 1.86), .075, METAL, 8)
    box(r, "breech", -3.6, 4.33, -.1, .46, .36, .7, DARK, .04)
    # Bagaż na dachu: skrzynie pod siatką, beczki, zwinięty namiot.
    for x, w, h, m in ((1.4, 1.1, .5, OLIVE), (2.7, .9, .7, WOOD), (3.8, 1.0, .45, PLASTIC)):
        box(r, "crate", x, 3.62+h/2, rng.uniform(-.2, .2), w, h, 1.1, m, .03)
        for dx in (-.3, .3):
            box(r, "strap", x+dx*w, 3.63+h/2, 0, .05, h+.03, 1.4, RUBBER)
    for x in (5.1, 5.75):
        drum(r, "barrel", x, .1, 3.6, 4.4, .29, RUST, 14)
    rod(r, "roll", (.2, 3.82, -.9), (4.4, 3.82, -.9), .2, TARP, 10)
    for x in (.8, 2.3, 3.8):
        rod(r, "tie", (x-.05, 3.82, -.9), (x+.05, 3.82, -.9), .22, RUBBER, 10)
    rod(r, "mast", (6.3, 3.6, -.6), (6.3, 5.3, -.6), .03, TRIM, 6)
    for y, w in ((4.8, .7), (5.05, .5), (5.25, .32)):
        rod(r, "dipole", (6.3, y, -.6-w/2), (6.3, y, -.6+w/2), .014, TRIM, 5)


@model(4000, (.6, .25, 1))
def dol_ram(r):
    """Taran na czoło składu: pług z blach i reflektory w klatkach. Tył z = 0 dotyka czoła wagonu."""
    prism(r, "wedge", [(-1.45, 0), (0, 1.15), (1.45, 0)], "y", .12, 1.0, PATCH)
    for i in range(6):
        t = (i+.5)/6
        for s in SIDES:
            beam(r, "tooth", (s*1.45*(1-t), .14, 1.15*t+.04), (s*1.45*(1-t)*.92, 1.35, 1.15*t*.72+.04), .12, .06, HIVIS if i % 2 else METAL, up=(0, 0, 1))
    beam(r, "rail", (-1.5, 1.0, .06), (0, 1.0, 1.2), .1, .16, METAL)
    beam(r, "rail", (1.5, 1.0, .06), (0, 1.0, 1.2), .1, .16, METAL)
    for s in SIDES:
        box(r, "plate", s*.82, 1.95, .12, 1.1, .7, .1, PATCH, .03)
        rod(r, "lamp", (s*.85, 1.45, .1), (s*.85, 1.45, .42), .2, DARK, 14)
        rod(r, "lens", (s*.85, 1.45, .42), (s*.85, 1.45, .44), .17, WHITE, 14)
        for a in (0, pi/2):
            wire(r, [(s*.85+.22*cos(a)*u, 1.45+.22*sin(a)*u, .42+.09*(1-u*u)) for u in (-1, -.5, 0, .5, 1)], .012, TRIM, 5)


def tent(r, cloth, seed, lamp, patch):
    """Namiot dwuspadowy 3,0 x 2,4 x 3,8 m, wejście od +Z z odrzuconą połą."""
    rng = random.Random(seed)
    w, h, d, eave = 1.5, 2.35, 1.9, 1.15
    n, k = 9, 7
    for s in SIDES:
        rows = []
        for i in range(n+1):
            z = -d+2*d*i/n
            row = []
            for j in range(k+1):
                t = j/k
                sag = .1*sin(pi*t)*(1-.6*abs(cos(pi*(i/n*2)))) + rng.uniform(-.008, .008)
                row.append((s*(w*t), h-(h-eave)*t-sag, z))
            row.append((s*(w+.12), .02, z+rng.uniform(-.03, .03)))
            rows.append(row)
        sheet(r, rows, s, cloth)
    # Szwy, łaty i okienko na połaciach: płótno przeszło niejedną przeprowadzkę.
    def on(s, t, z, lift=.014):
        i = (z+d)/(2*d)*n
        return (s*(w*t+lift*.6), h-(h-eave)*t-.1*sin(pi*t)*(1-.6*abs(cos(pi*(i/n*2))))+lift, z)

    def sewn(name, s, t0, t1, z0, z1, mat, lift):
        for j in range(3):
            a, b = t0+(t1-t0)*j/3, t0+(t1-t0)*(j+1)/3
            q = [on(s, a, z0, lift), on(s, b, z0, lift), on(s, b, z1, lift), on(s, a, z1, lift)]
            quad(r, q[::-1] if s > 0 else q, mat, .02)
    for s in SIDES:
        for z in (-1.16, 0, 1.16):
            sewn("seam", s, .02, .98, z-.022, z+.022, WOOD, .012)
        sewn("hem", s, .93, .99, -d+.02, d-.02, WOOD, .014)
        for t, z, u, v, mat in patch[s > 0]:
            sewn("patch", s, t, t+u, z, z+v, mat, .02)
    # Tył: znak Iskry malowany z ręki i sznurowana klapa.
    bolt = [(.12, 1.72), (-.3, 1.08), (-.04, 1.08), (-.16, .56), (.3, 1.26), (.05, 1.26)]
    prism(r, "mark", [(-x, y) for x, y in bolt][::-1], "z", -d-.03, -d-.005, "mat_run9_tile_ochre")
    for i in range(5):
        y = .25+i*.16
        for q in SIDES:
            beam(r, "lace", (.78, y, -d-.02), (1.0, y+q*.05, -d-.02), .02, .02, WOOD)
    # Szczyt tylny i boki wejścia.
    prism(r, "gable", [(-w-.1, 0), (-w, eave), (0, h), (w, eave), (w+.1, 0)], "z", -d-.01, -d+.02, cloth)
    prism(r, "flap", [(-w-.1, 0), (-w, eave), (-.45, h-.62), (-.75, 0)], "z", d-.02, d+.02, cloth)
    prism(r, "flap", [(w+.1, 0), (w, eave), (.45, h-.62), (1.15, .3), (1.2, 0)], "z", d-.02, d+.02, cloth)
    rod(r, "rolled", (1.12, .25, d+.05), (.45, h-.62, d+.05), .09, cloth, 8)
    for z in (-d, d):
        rod(r, "pole", (0, 0, z*.98), (0, h+.12, z*.98), .035, WOOD, 6)
    rod(r, "ridge", (0, h, -d), (0, h, d), .03, WOOD, 6)
    for s in SIDES:
        for z in (-d, 0, d):
            rod(r, "rope", (s*w, eave, z), (s*(w+.62), .02, z*1.06), .01, TRIM, 4)
    # Wnętrze: siennik, koc, plecak, lampka.
    slab(r, "mat", -.75, .02, -.3, .72, .12, 2.1, .06, FABRIC)
    soft(r, (-.75, .2, -1.15), (.5, .14, .32), PAPER)
    slab(r, "mat", .75, .02, -.5, .72, .12, 2.1, .06, OLIVE)
    soft(r, (.8, .3, .75), (.42, .55, .34), PLASTIC)
    rod(r, "cord", (0, h-.1, .2), (0, h-.42, .2), .008, RUBBER, 4)
    drum(r, "lamp", 0, .2, h-.6, h-.42, .07, lamp, 10)


def soft(r, at, size, mat):
    """Poduszka, worek: środek i wymiary."""
    (x, y, z), (w, h, d) = at, size
    form(r, "pillow", x, z, [(y+h*v, w*a, d*a, 0) for v, a in ((-.5, .3), (-.3, .45), (0, .5), (.3, .44), (.5, .25))], mat, 10)


def sheet(r, rows, side, mat, th=.025):
    """Połać z siatki punktów jako jedna zamknięta bryła: wierzch i spód przesunięty do środka namiotu."""
    from metro_kamienna import surface
    m, q = len(rows[0]), len(rows)
    top = [p for row in rows for p in row]
    low = [(x-side*th*.6, y-th, z) for x, y, z in top]
    at = lambda i, j: i*m+j
    faces = []
    N = len(top)
    for i in range(q-1):
        for j in range(m-1):
            f = (at(i, j), at(i, j+1), at(i+1, j+1), at(i+1, j))
            faces += [f, tuple(N+v for v in f[::-1])]
    for j in range(m-1):
        faces += [(at(0, j+1), at(0, j), N+at(0, j), N+at(0, j+1)), (at(q-1, j), at(q-1, j+1), N+at(q-1, j+1), N+at(q-1, j))]
    for i in range(q-1):
        faces += [(at(i, 0), at(i+1, 0), N+at(i+1, 0), N+at(i, 0)), (at(i+1, m-1), at(i, m-1), N+at(i, m-1), N+at(i+1, m-1))]
    surface(r, "cloth", top+low, faces if side < 0 else [f[::-1] for f in faces], mat)


def quad(r, pts, mat, th):
    """Płat tkaniny z grubością: ta sama powierzchnia z dwóch stron."""
    from metro_kamienna import surface
    import numpy as np
    p = [np.array(q, float) for q in pts]
    n = np.cross(p[1]-p[0], p[3]-p[0])
    n = n/(np.linalg.norm(n)+1e-9)*th
    surface(r, "cloth", [tuple(q) for q in p]+[tuple(q-n) for q in p], [(0, 1, 2, 3), (7, 6, 5, 4)], mat)


@model(4000, (.5, .3, 1))
def dol_tent_a(r):
    tent(r, OLIVE, 3, AMBER, (((.22, -.9, .34, .62, SAND), (.62, .5, .2, .4, FABRIC)), ((.3, .28, .3, .6, FABRIC), (.55, -1.6, .26, .34, SAND))))


@model(4000, (.5, .3, 1))
def dol_tent_b(r):
    tent(r, TARP, 8, WHITE, (((.4, .3, .36, .7, OLIVE), (.12, -1.55, .22, .36, SAND)), ((.18, -.95, .4, .5, OLIVE), (.6, .75, .24, .44, FABRIC))))


@model(12000, (.5, .3, 1))
def dol_press(r):
    """Maszyna rotacyjna 4,2 x 2,4 x 1,9 m: rola, walce, wstęga papieru przez wieżę, stos gotowych ulotek."""
    for z in (-.72, .72):
        box(r, "frame", -.2, 1.05, z, 2.7, 1.9, .1, METAL, .04)
        box(r, "foot", -.2, .08, z, 3.0, .16, .26, DARK, .02)
        for x, y, q in ((-1.0, 1.45, .3), (-.35, 1.45, .3), (.35, 1.45, .3), (-.68, .85, .24), (.02, .85, .24), (.78, .92, .2)):
            rod(r, "bearing", (x, y, z+(.05 if z > 0 else -.05)), (x, y, z+(.13 if z > 0 else -.13)), q*.55, TRIM, 14)
            rod(r, "hub", (x, y, z+(.13 if z > 0 else -.13)), (x, y, z+(.17 if z > 0 else -.17)), q*.2, BRASS, 8)
    for x, y, q, m in ((-1.0, 1.45, .3, TRIM), (-.35, 1.45, .3, AMBER), (.35, 1.45, .3, TRIM), (-.68, .85, .24, RUBBER), (.02, .85, .24, RUBBER), (.78, .92, .2, TRIM)):
        rod(r, "roller", (x, y, -.66), (x, y, .66), q, RUBBER if m == AMBER else m, 18)
    rod(r, "ink", (-.35, 1.88, -.6), (-.35, 1.88, .6), .1, VIOLET, 10)
    box(r, "trough", -.35, 2.02, 0, .5, .14, 1.3, DARK, .02)
    # Rola papieru z tyłu i wstęga.
    rod(r, "reel", (-2.05, .62, -.58), (-2.05, .62, .58), .56, PAPER, 26)
    rod(r, "core", (-2.05, .62, -.72), (-2.05, .62, .72), .07, METAL, 10)
    for z in (-.7, .7):
        prism(r, "cradle", [(-2.35, 0), (-1.75, 0), (-1.98, .68), (-2.12, .68)], "z", z-.04, z+.04, METAL)
    path = [(-2.05, 1.18), (-1.5, 1.75), (-1.0, 1.76), (-.68, 1.12), (-.35, 1.14), (.02, 1.1), (.35, 1.76), (.78, 1.13), (1.15, 1.9), (1.75, 1.95), (2.0, 1.2), (1.75, .75)]
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        web(r, x0, y0, x1, y1)
    for z in (-.66, .66):
        rod(r, "mast", (1.15, .1, z), (1.15, 2.1, z), .04, TRIM, 8)
        rod(r, "mast", (1.75, .1, z), (1.75, 2.1, z), .04, TRIM, 8)
    for x, y in ((1.15, 1.86), (1.75, 1.91), (2.0, 1.2)):
        rod(r, "guide", (x, y, -.62), (x, y, .62), .05, TRIM, 10)
    box(r, "table", 1.78, .5, 0, .8, .06, 1.3, WOOD, .01)
    for z in SIDES:
        box(r, "leg", 1.78, .25, z*.55, .7, .5, .05, METAL)
    rng = random.Random(9)
    for i in range(9):
        box(r, "stack", 1.72+rng.uniform(-.02, .02), .55+i*.025, rng.uniform(-.02, .02), .5, .024, .72, PAPER)
    # Pulpit, zegar obrotów, koło zamachowe.
    box(r, "console", -.2, 1.25, .84, .7, .5, .12, OLIVE, .02)
    for i, m in enumerate((GREEN, AMBER, AMBER)):
        rod(r, "lamp", (-.42+i*.16, 1.4, .9), (-.42+i*.16, 1.4, .93), .035, m, 8)
    rod(r, "dial", (.02, 1.2, .9), (.02, 1.2, .92), .1, PAPER, 14)
    wire(r, ringpts(-1.35, .95, -.95, .52, "z", 24), .05, RUST, 6)
    for a in (0, pi/3, 2*pi/3):
        rod(r, "spoke", (-1.35+.5*cos(a), .95+.5*sin(a), -.95), (-1.35-.5*cos(a), .95-.5*sin(a), -.95), .025, RUST, 5)
    rod(r, "axle", (-1.35, .95, -.97), (-1.35, .95, -.7), .06, METAL, 8)


def web(r, x0, y0, x1, y1):
    quad(r, ((x0, y0, -.54), (x1, y1, -.54), (x1, y1, .54), (x0, y0, .54)), PAPER, .01)


@model(14000, (.4, .6, 1))
def dol_relief(r):
    """Makieta miasta 5,2 x 3,4 m na stole z peronowych belek: dzielnice, wieże Kurogane, nitki metra ze światła."""
    rng = random.Random(21)
    W, D, top = 5.2, 3.4, .92
    for x in (-2.2, 0, 2.2):
        for z in SIDES:
            box(r, "leg", x, .42, z*1.35, .14, .84, .14, METAL, .01)
        box(r, "beam", x, .78, 0, .12, .12, 3.0, METAL)
    slab(r, "table", 0, .82, 0, W, .08, D, .06, WOOD)
    slab(r, "ground", 0, .9, 0, W-.2, .03, D-.2, .04, DARK)
    for s in SIDES:
        box(r, "rim", 0, .95, s*(D/2-.05), W, .1, .07, BRASS)
        box(r, "rim", s*(W/2-.05), .95, 0, .07, .1, D, BRASS)
    river = lambda x: .55*sin(x*1.1+.4)-.1
    pts = [(x, river(x)) for x in [-2.45+i*.35 for i in range(15)]]
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        beam(r, "river", (x0, top+.012, z0), (x1, top+.012, z1), .24, .01, BLUE)
    for i in range(13):
        for j in range(8):
            x, z = -2.3+i*.38+rng.uniform(-.05, .05), -1.42+j*.4+rng.uniform(-.05, .05)
            if abs(z-river(x)) < .28 or rng.random() < .12:
                continue
            core = max(0, 1-((x-.9)**2+(z+.75)**2)**.5/1.5)
            h = .05+rng.uniform(.02, .12)+core*rng.uniform(.15, .5)
            q = rng.uniform(.14, .26)
            box(r, "block", x, top+h/2, z, q, h, rng.uniform(.14, .26), CONCRETE if rng.random() < .65 else TRIM)
            if core > .35:
                box(r, "crown", x, top+h+.01, z, q*.6, .02, .1, WHITE)
    # Wieża Kurogane: czarny klin nad resztą.
    prism(r, "tower", [(.78, top), (1.1, top), (1.02, top+1.0), (.9, top+1.16)], "z", -.98, -.7, DARK)
    box(r, "eye", .97, top+.92, -.69, .06, .1, .02, VIOLET)
    # Chorągiewki komórek i nici kurierów.
    pins = [(-2.0, .9), (-1.3, -1.0), (-.6, 1.1), (.1, .75), (.5, -.2), (1.7, .95), (2.1, -.5), (-1.8, -.4), (1.4, 1.35)]
    for i, (x, z) in enumerate(pins):
        rod(r, "pin", (x, top, z), (x, top+.42, z), .008, TRIM, 5)
        prism(r, "flag", [(x, top+.42), (x+.16, top+.37), (x, top+.31)], "z", z-.004, z+.004, (AMBER, GREEN, AMBER, WHITE)[i % 4])
    for a, b in ((0, 7), (7, 1), (0, 2), (2, 3), (3, 4), (3, 8), (8, 5), (4, 6)):
        rod(r, "thread", (pins[a][0], top+.3, pins[a][1]), (pins[b][0], top+.3, pins[b][1]), .006, AMBER, 4)
    # Lampy kreślarskie na rogach.
    for s in SIDES:
        wire(r, [(s*2.5, .95, -1.6), (s*2.6, 1.7, -1.7), (s*2.1, 2.05, -1.2)], .02, METAL, 6)
        rod(r, "shade", (s*2.1, 2.08, -1.2), (s*2.0, 1.93, -1.08), .11, OLIVE, 12)
        rod(r, "bulb", (s*2.02, 1.96, -1.1), (s*1.995, 1.92, -1.07), .075, WHITE, 10)


@model(9000, (.25, .1, 1))
def dol_mapwall(r):
    """Rama mapy: światło ekranu 16 x 7 m, spód ekranu y = 1,2, tył z = 0, płaszczyzna mapy z = 0,42."""
    W, H, y0 = 16, 7, 1.2
    for x in range(-8, 9, 4):
        box(r, "post", x, (y0+H+.6)/2, .16, .3, y0+H+.6, .3, METAL, .02)
    for i in range(4):
        for y in (y0+.2, y0+H*.5):
            beam(r, "brace", (-8+i*4, y, .16), (-4+i*4, y+H*.45, .16), .08, .08, RUST, up=(0, 0, 1))
    box(r, "backing", 0, y0+H/2, .36, W, H, .08, DARK)
    for s in SIDES:
        box(r, "bezel", s*(W/2+.12), y0+H/2, .4, .26, H+.5, .3, METAL, .03)
        box(r, "bezel", 0, y0+H/2+s*(H/2+.12), .4, W+.5, .26, .3, METAL, .03)
        box(r, "led", s*(W/2+.27), y0+H/2, .52, .05, H-.4, .05, AMBER)
        for y in (2.2, 4.6, 7):
            box(r, "speaker", s*(W/2+.75), y, .3, .8, 1.5, .5, DARK, .04)
            for q in (-.38, .3):
                rod(r, "cone", (s*(W/2+.75), y+q, .55), (s*(W/2+.75), y+q, .57), .26 if q < 0 else .16, TRIM, 16)
    for i in range(9):
        wire(r, [(-7.2+i*1.8, y0-.05, .3), (-7.0+i*1.7, .5, .35+.1*(i % 2)), (-6.4+i*1.6, .04, .5)], .03, RUBBER, 5)
    box(r, "hood", 0, y0+H+.42, .62, W+.8, .1, .8, METAL)
    for i in range(6):
        box(r, "spot", -6.5+i*2.6, y0+H+.34, .9, .5, .1, .14, WHITE)


@model(9000, (.5, .25, 1))
def dol_transmitter(r):
    """Nadajnik radia Iskra 2,6 x 3,4 x 1,1 m: szafy lampowe za szkłem, cewka i drabinka anteny."""
    for i, x in enumerate((-.86, 0, .86)):
        box(r, "cabinet", x, 1.05, 0, .82, 2.1, .9, (OLIVE, METAL, OLIVE)[i], .03)
        box(r, "bay", x, 1.35, .44, .64, .9, .06, DARK, .02)
        for j in range(3):
            q = x-.2+j*.2
            drum(r, "tube", q, .5, 1.02, 1.45, .065, GLASS, 10)
            drum(r, "filament", q, .5, 1.06, 1.36, .028, AMBER if i != 1 else VIOLET, 8)
            drum(r, "socket", q, .5, .96, 1.03, .075, BRASS, 10)
        for j in range(4):
            rod(r, "dial", (x-.24+j*.16, .62, .45), (x-.24+j*.16, .62, .49), .055, TRIM, 10)
        for j in range(5):
            box(r, "vent", x, .18+j*.06, .46, .6, .025, .02, DARK)
        rod(r, "meter", (x-.15, 1.93, .45), (x-.15, 1.93, .48), .1, PAPER, 14)
        rod(r, "meter", (x+.15, 1.93, .45), (x+.15, 1.93, .48), .1, PAPER, 14)
    # Cewka z miedzi na wierzchu.
    turns = 11
    wire(r, [(-.75+.3*cos(a*tau/14), 2.2+a*.055/1.0*.12, .3*sin(a*tau/14)) for a in range(14*turns//2)], .022, BRASS, 5)
    drum(r, "former", -.75, 0, 2.1, 2.8, .2, PAPER, 14)
    for s in SIDES:
        rod(r, "leg", (.55+s*.26, 2.1, 0), (.55+s*.1, 3.4, 0), .025, TRIM, 6)
    for i in range(5):
        w = .24-.03*i
        rod(r, "rung", (.55-w, 2.2+i*.25, 0), (.55+w, 2.2+i*.25, 0), .016, TRIM, 5)
        beam(r, "zig", (.55-w, 2.2+i*.25, 0), (.55+w-.03, 2.45+i*.25, 0), .02, .02, TRIM, up=(0, 0, 1))
    drum(r, "tip", .55, 0, 3.32, 3.42, .06, GREEN, 8)


@model(4000, (.5, .2, 1))
def dol_mast(r):
    """Maszt hali 5,4 m: cztery głośniki tubowe, lampa sodowa i tabliczka."""
    slab(r, "base", 0, 0, 0, .8, .22, .8, .08, CONCRETE)
    box(r, "pole", 0, 2.7, 0, .16, 5.1, .16, METAL, .01)
    for i in range(8):
        box(r, "band", 0, .5+i*.12, 0, .17, .06, .17, HIVIS if i % 2 else DARK)
    for i in range(4):
        a = i*pi/2
        c, s = cos(a), sin(a)
        rod(r, "arm", (0, 4.2, 0), (c*.35, 4.2, s*.35), .03, METAL, 6)
        for d0, d1, q in ((.3, .42, .07), (.42, .58, .13), (.58, .74, .22), (.74, .8, .27)):
            rod(r, "horn", (c*d0, 4.2-d0*.1, s*d0), (c*d1, 4.2-d1*.1, s*d1), q, TRIM, 14)
        rod(r, "throat", (c*.8, 4.12, s*.8), (c*.805, 4.12, s*.805), .23, DARK, 14)
    for s in SIDES:
        rod(r, "bracket", (0, 5.1, 0), (s*.6, 5.35, 0), .03, METAL, 6)
        box(r, "head", s*.75, 5.33, 0, .6, .12, .3, DARK, .03)
        box(r, "lamp", s*.75, 5.26, 0, .5, .03, .22, WHITE)


@model(2500, (.5, .5, 1))
def dol_stretcher(r):
    """Nosze 2,3 m wzdłuż osi Z, uchwyty na wysokości y = 0 (niosący dokładają wysokość)."""
    for s in SIDES:
        rod(r, "shaft", (s*.27, 0, -1.15), (s*.27, 0, 1.15), .024, WOOD, 8)
        for z in (-1.05, 1.05):
            rod(r, "grip", (s*.27, 0, z-.1), (s*.27, 0, z+.1), .032, RUBBER, 8)
    for i in range(6):
        z = -.85+i*.34
        slab(r, "canvas", 0, -.055-.02*(1 if 0 < i < 5 else 0), z, .56, .03, .345, .01, OLIVE)
    for z in (-.8, .8):
        rod(r, "spreader", (-.27, -.03, z), (.27, -.03, z), .015, TRIM, 6)
    soft(r, (0, .02, .72), (.4, .1, .26), PAPER)


@model(5000, (.5, .3, 1))
def dol_podium(r):
    """Podest mówcy z płyt torowych: schodek, pulpit, mikrofony i dwie flary. 2,8 x 1,6 x 1,6 m."""
    slab(r, "deck", 0, 0, 0, 2.8, .5, 1.5, .05, METAL)
    slab(r, "step", 0, 0, -.95, 1.2, .25, .4, .04, METAL)
    box(r, "edge", 0, .47, .76, 2.8, .07, .03, AMBER)
    prism(r, "desk", [(.1, .5), (.55, .5), (.62, 1.45), (.2, 1.62)], "x", -.42, .42, OLIVE)
    prism(r, "spark", [(.1, 1.36), (-.16, 1.0), (.0, 1.0), (-.08, .72), (.18, 1.08), (.02, 1.08)], "z", .60, .625, AMBER)
    for x in (-.14, .14):
        wire(r, [(x, 1.52, .4), (x*1.2, 1.78, .38), (x*.6, 1.9, .24)], .012, TRIM, 5)
        rod(r, "mic", (x*.6, 1.88, .26), (x*.5, 1.92, .18), .03, DARK, 8)
    for s in SIDES:
        rod(r, "post", (s*1.25, .5, -.55), (s*1.25, 1.5, -.55), .03, TRIM, 6)
    rod(r, "rail", (-1.25, 1.5, -.55), (-.6, 1.5, -.55), .03, TRIM, 6)
    rod(r, "rail", (1.25, 1.5, -.55), (.6, 1.5, -.55), .03, TRIM, 6)


if __name__ == "__main__":
    main("dolna")
