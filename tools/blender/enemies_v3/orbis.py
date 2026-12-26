"""Wrogowie v3: Orbis (korporacja sieci i maszyn) oraz Matka roju (Okazy).

Orbis: czerwone panele na ciemnym kombinezonie, biel na jednym czytelnym elemencie roli, zielen tylko w emiterach.
    warden          aureola emitera na plecach, wysoki kolnierz, stula, rekawice projektora
    caller          stacja dokujaca z dwoma dronami na wysiegnikach, helm AR, konsola na przedramieniu
    jammer          maszt z cewkami i dwiema czaszami, wielkie sluchawki, wiazki kabli
    orbis_director  plaszcz z klapami, polmaska z monoklem, fryz zaczesany w fale, karabin z biala kolba
    orbis_lead      pancerz szturmowy, celownik na helmie, szewrony, radiostacja z dwiema antenami
Matka roju: napuchniety brzuch z zebrami i blonami, kokony wrosniete w grzbiet, glowa z wieloma oczami.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, GREEN, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TORSO,
                       Kit, limb)
from enemies_v3.wzorzec import dome

SHOULDERS = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
COLLAR = (NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R")
# Ciecie napiersnika na wysokosci piersi (punkt przy z = 0 z pochylona normalna obcinalby gorna polowe plyty).
FRONT = ((0, -.004, 1.35), (0, 1, .05))


# --------------------------------------------------------------------------- bryly pomocnicze

def bar(w, h, b=.006):
    """Przekroj pretu: prostokat w x h ze scietymi naroznikami."""
    x, y = w / 2, h / 2
    if not b:
        return [(-x, -y), (x, -y), (x, y), (-x, y)]
    return [(-x + b, -y), (x - b, -y), (x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b)]


def sweep(frames, section, closed=False):
    """Przekroj ciagniety po ramkach [(punkt, os u, os v, skala)]."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p + u * (a * s) + v * (b * s)) for a, b in section] for p, u, v, s in frames]
    n = len(section)
    for i in range(len(rings) - (0 if closed else 1)):
        a, b = rings[i], rings[(i + 1) % len(rings)]
        for j in range(n):
            q = (j + 1) % n
            bm.faces.new((a[j], a[q], b[q], b[j]))
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hoop(r0, r1, depth, a0=0.0, a1=360.0, n=24, bevel=.006, rx=1.0):
    """Pierscien albo jego wycinek w plaszczyznie XZ (os Y); kat 0 = gora, rosnie ku +X."""
    closed = a1 - a0 >= 359.9
    frames = []
    for i in range(n if closed else n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        d = Vector((math.sin(a) * rx, 0, math.cos(a)))
        frames.append((d * (r0 + r1) / 2, d, Vector((0, 1, 0)), 1))
    return sweep(frames, bar(r1 - r0, depth, bevel), closed)


def rail(points, w, h, b=.006, up=(0, 0, 1), scales=None):
    """Lamany wysiegnik o przekroju `bar`; `up` wskazuje grzbiet preta."""
    pts = [Vector(p) for p in points]
    frames = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = t.cross(Vector(up)).normalized()
        frames.append((p, side, side.cross(t).normalized(), scales[i] if scales else 1))
    return sweep(frames, bar(w, h, b))


def sheet(point, nu, nv, thick=.012, edge=False, away=(0, 0, 0), rim=.07):
    """Plat z gruboscia i wlasna strona wewnetrzna (dla mocno zawinietych: kolnierz, plyty helmu).

    `away`: punkt, od ktorego lico ma byc odwrocone; `edge` barwi brzeg materialem 1.
    """
    def coords(n):
        base = [i / n for i in range(n + 1)]
        return sorted({*base, rim, 1 - rim}) if edge else base
    us, vs = coords(nu), coords(nv)
    pts = [[Vector(point(u, v)) for u in us] for v in vs]
    rows, cols = len(vs), len(us)
    normals = []
    away = Vector(away)
    for r in range(rows):
        line = []
        for c in range(cols):
            du = pts[r][min(c + 1, cols - 1)] - pts[r][max(c - 1, 0)]
            dv = pts[min(r + 1, rows - 1)][c] - pts[max(r - 1, 0)][c]
            line.append(du.cross(dv).normalized())
        normals.append(line)
    if sum(n.dot(p - away) for ln, lp in zip(normals, pts) for n, p in zip(ln, lp)) < 0:
        normals = [[-n for n in line] for line in normals]
    bm = bmesh.new()
    front = [[bm.verts.new(p) for p in line] for line in pts]
    back = [[bm.verts.new(p - n * thick) for p, n in zip(lp, ln)] for lp, ln in zip(pts, normals)]
    for r in range(rows - 1):
        for c in range(cols - 1):
            ink = edge and (r in (0, rows - 2) or c in (0, cols - 2))
            for g in (front, back):
                bm.faces.new((g[r][c], g[r][c + 1], g[r + 1][c + 1], g[r + 1][c])).material_index = int(ink)
    border = ([(0, c) for c in range(cols)] + [(r, cols - 1) for r in range(1, rows)]
              + [(rows - 1, c) for c in range(cols - 2, -1, -1)] + [(r, 0) for r in range(rows - 2, 0, -1)])
    for (r0, c0), (r1, c1) in zip(border, border[1:] + border[:1]):
        bm.faces.new((front[r0][c0], front[r1][c1], back[r1][c1], back[r0][c0])).material_index = int(bool(edge))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(profile, thick, bevel=.006, x=0.0):
    """Plyta o obrysie (y, z) i grubosci w X, z fazowanym obwodem (kadlub broni, kolba, magazynek)."""
    pts = [Vector(p) for p in profile]
    n = len(pts)
    if sum(pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y for i in range(n)) < 0:
        pts.reverse()
    inner = []
    for i, p in enumerate(pts):
        e0, e1 = (p - pts[i - 1]).normalized(), (pts[(i + 1) % n] - p).normalized()
        n0, n1 = Vector((-e0.y, e0.x)), Vector((-e1.y, e1.x))
        mid = (n0 + n1).normalized()
        inner.append(p + mid * bevel / max(.5, mid.dot(n0)))
    bm = bmesh.new()
    h = thick / 2
    rings = [[bm.verts.new((x + px, q.x, q.y)) for q in ring]
             for px, ring in ((-h, inner), (-h + bevel, pts), (h - bevel, pts), (h, inner))]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    caps = [bm.faces.new(rings[0][::-1]), bm.faces.new(rings[-1])]
    bmesh.ops.triangulate(bm, faces=caps, ngon_method="EAR_CLIP")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def turn(bm, rot=(0, 0, 0), loc=(0, 0, 0)):
    """Obrot (stopnie) i przesuniecie bryly w miejscu; zwraca ja do dalszego scalania."""
    x, y, z = (math.radians(a) for a in rot)
    bm.transform(Matrix.Translation(Vector(loc)) @ Matrix.Rotation(z, 4, "Z") @ Matrix.Rotation(y, 4, "Y")
                 @ Matrix.Rotation(x, 4, "X"))
    return bm


def tube_y(length, radius, sides=10, y=0.0, z=0.0, tip=None, x=0.0, lip=.0):
    """Walec wzdluz -Y (lufa, luneta): od `y` do `y - length`."""
    r1 = radius if tip is None else tip
    prof = [(0, radius), (length, r1)] if not lip else [(0, radius - lip), (lip, radius), (length - lip, r1),
                                                        (length, r1 - lip)]
    return turn(Kit.lathe(prof, sides), (90, 0, 0), (x, y, z))


class Hull:
    """Helm z przekrojow; `plate` odlewa na nim wizjery, maski i brwi, ktore dokladnie leza na bryle."""

    def __init__(self, sections, count=18, power=2.2, front=0.0):
        self.sections, self.count, self.power, self.front = sections, count, power, front

    def bm(self):
        return Kit.hull(self.sections, self.count, self.power, front=self.front)

    def raw(self, deg, z):
        s = self.sections
        z = min(max(z, s[0][0]), s[-1][0])
        i = next(i for i in range(len(s) - 1) if z <= s[i + 1][0] + 1e-9)
        t = (z - s[i][0]) / (s[i + 1][0] - s[i][0])
        rx, ry, cy = (s[i][j] + (s[i + 1][j] - s[i][j]) * t for j in (1, 2, 3))
        a, p = math.radians(deg), 2 / self.power
        sx, cx = math.sin(a), math.cos(a)
        x = rx * math.copysign(abs(sx) ** p, sx)
        y = -ry * math.copysign(abs(cx) ** p, cx)
        if self.front and y < 0:
            y -= self.front * (1 - min(1, abs(x) / rx)) ** 1.5
        return Vector((x, cy + y, z))

    def at(self, deg, z, lift=0.0):
        p = self.raw(deg, z)
        lo, hi = self.sections[0][0], self.sections[-1][0]
        up = self.raw(deg, min(hi, z + .012)) - self.raw(deg, max(lo, z - .012))
        n = (self.raw(deg + 3, z) - self.raw(deg - 3, z)).cross(up).normalized()
        if n.dot(Vector((p.x, p.y, 0))) < 0:
            n = -n
        return p + n * lift

    def plate(self, a0, a1, z0, z1, lift=.012, sink=.006, nu=10, nv=2, edge=False):
        lo = z0 if callable(z0) else lambda u: z0
        hi = z1 if callable(z1) else lambda u: z1
        return sheet(lambda u, v: self.at(a0 + (a1 - a0) * u, lo(u) + (hi(u) - lo(u)) * v, lift), nu, nv,
                     lift + sink, edge, (0, 0, (lo(.5) + hi(.5)) / 2), .09)


def recenter(obj):
    """Srodek obiektu w srodku bryly: gra pulsuje skala `visor`, wiec czesc nie moze miec srodka w stopach."""
    c = sum((v.co for v in obj.data.vertices), Vector()) / len(obj.data.vertices)
    obj.data.transform(Matrix.Translation(-c))
    obj.matrix_basis = obj.matrix_basis @ Matrix.Translation(c)
    return obj


def lens(r, h=.012, sides=12):
    """Soczewka emitera: wypukla czasza w gore (+Z)."""
    return Kit.lathe([(-.006, r), (0, r), (h * .6, r * .78), (h, r * .36)], sides)


def held(k, name, bm, mats, parent, loc=(0, 0, 0), smooth=35):
    """Czesc broni w ukladzie wezla `parent` (srodek obiektu w `loc`)."""
    obj = k._object(name, bm, mats, smooth)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Translation(Vector(loc))
    return obj


def drop(*names):
    for name in names:
        if name in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)


# --------------------------------------------------------------------------- wspolny kombinezon Orbis

def feet(k, toe=RED, ankle=DARK):
    for side, s in SIDES:
        b = limb(side)
        both = (b["foot"], b["toe"])
        k.shell(f"boot_{side}", both, b["foot"], DARK, [((0, 0, .112), (0, 0, 1))], .010, .010, facet=10)
        k.shell(f"sole_{side}", both, b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], .020, .012, facet=18)
        k.shell(f"toe_cap_{side}", both, b["foot"], toe, [((0, -.075, 0), (0, 1, .4)), ((0, 0, .030), (0, 0, -1))],
                .017, .010, facet=14)
        k.ring(f"ankle_{side}", b["shin"], (s * .092, .035, .130), .036, .012, .010, mat=ankle,
               bones=(b["shin"], b["foot"]), count=10)


def greave(k, side, mat=RED, trim=DARK, z0=.160, z1=.470, keel=.012, wrap=.020, grooves=(), lift=.011, thick=.013):
    k.shell(f"shin_plate_{side}", (limb(side)["shin"],), limb(side)["shin"], mat,
            [((0, wrap, 0), (0, 1, 0)), ((0, 0, z0), (0, .2, -1)), ((0, 0, z1), (0, -.2, 1))], lift, thick,
            lambda p, n: Vector((0, -keel * max(0, -n.y) ** 2, 0)), trim, .011, grooves, 12)


def knee(k, side, s, mat=RED, size=1.0, front=.014):
    k.add(f"knee_pad_{side}", limb(side)["shin"],
          k.hull([(-.066 * size, .026 * size, .018, .010, 2.6), (-.036 * size, .053 * size, .043, 0, 2.6),
                  (.014 * size, .059 * size, .050, 0, 2.6), (.060 * size, .038 * size, .030, .008, 2.6)], 12, front=front),
          mat, 35, loc=(s * .092, -.048, .540))


def bracer(k, side, s, mat=RED, trim=DARK, x0=.500, x1=.705, lift=.011, thick=.013, swell=.0, grooves=()):
    b = limb(side)
    k.shell(f"bracer_{side}", (b["forearm"],), b["forearm"], mat,
            [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)), ((0, 0, 1.408), (0, 0, -1))], lift, thick,
            (lambda p, n: swell * max(0, n.z)) if swell else None, trim, .011,
            [((s * x, 0, 0), (1, 0, 0)) for x in grooves], 12)


def around(k, name, bone, r0, r1, depth, x, mat, n=16, bevel=.005, yz=(.066, 1.441)):
    """Pierscien wokol wyprostowanej reki (os X)."""
    k.add(name, bone, turn(hoop(r0, r1, depth, n=n, bevel=bevel), (0, 0, 90)), mat, 40, loc=(x, *yz))


# --------------------------------------------------------------------------- Oslaniacz

def warden(k):
    head = Hull([(1.572, .074, .090, .010), (1.605, .100, .118, .004), (1.675, .111, .134, .000),
                 (1.745, .108, .132, .004), (1.808, .086, .108, .012), (1.850, .046, .062, .020)], 18, 2.2, .010)
    k.add("helmet", HEAD, head.bm(), RED, 42)
    k.add("visor_frame", HEAD, head.plate(-80, 80, lambda u: 1.668 + .010 * (2 * u - 1) ** 2, 1.730, .010), DARK, 40)
    recenter(k.add("visor", HEAD, head.plate(-64, 64, lambda u: 1.686 + .008 * (2 * u - 1) ** 2, 1.713, .016, .004, 10, 1),
                   GREEN, 40))
    k.add("mask", HEAD, head.plate(-60, 60, lambda u: 1.582 + .030 * (2 * u - 1) ** 2,
                                   lambda u: 1.664 - .010 * (1 - abs(2 * u - 1)), .015, .006, 8, 3), SHELL, 35)
    for i, a in enumerate((-22, 0, 22)):
        k.add(f"mask_slot_{i}", HEAD, head.plate(a - 4, a + 4, 1.604, 1.640, .018, .004, 1, 1), DARK)
    brow = head.at(0, 1.775)
    k.add("brow_ring", HEAD, k.lathe([(-.010, .026), (.006, .026), (.010, .018)], 10), DARK, 40, brow, (68, 0, 0))
    k.add("brow_light", HEAD, lens(.016, .010, 8), GREEN, 40, brow + Vector((0, -.008, .004)), (68, 0, 0))
    k.ring("collar", NECK, (0, .02, 1.512), .070, .020, .008, bones=COLLAR, tilt=(14, 0, 0), count=14)

    # Wysoki, rozchylony kolnierz: biala krawedz obrysowuje glowe na tle aureoli.
    def fan(u, v):
        a = math.radians(-128 + 256 * u)
        r = .128 + .062 * v ** 1.3
        return r * 1.08 * math.sin(a), .012 + r * math.cos(a), 1.478 + v * (.158 + .062 * math.cos(a))
    k.add("collar_high", CHEST, sheet(fan, 12, 3, .012, True, (0, .012, 1.6), .06), (RED, SHELL), 35)

    k.shell("chest_plate", SHOULDERS, CHEST, RED, [FRONT, ((0, 0, 1.215), (0, .2, -1)),
            ((0, 0, 1.470), (0, .3, 1)), ((.150, 0, 1.40), (1, 0, .28)), ((-.150, 0, 1.40), (-1, 0, .28))],
            .010, .013, lambda p, n: Vector((0, -.016 * max(0, 1 - abs(p.x) / .15) * max(0, -n.y), 0)), DARK, .012,
            [((0, 0, 1.268), (0, 0, 1))], 15)
    k.shell("back_plate", SHOULDERS, CHEST, RED, [((0, .02, 0), (0, -1, 0)), ((0, 0, 1.18), (0, 0, -1)),
            ((0, 0, 1.485), (0, 0, 1)), ((.146, 0, 1.4), (1, 0, .2)), ((-.146, 0, 1.4), (-1, 0, .2))],
            .010, .012, facet=24)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, .06, 0), (0, 1, 0)), ((0, 0, 1.06), (0, 0, -1)),
            ((0, 0, 1.20), (0, 0, 1))], .010, .011, None, None, .01,
            (), 18)
    # Emiter na piersi i biala stula: dwa pasy od kolnierza przez pas az do ud.
    core = (0, -.166, 1.352)
    k.add("chest_base", CHEST, k.lathe([(-.03, .066), (.008, .066), (.016, .054)], 14), DARK, 40, core, (84, 0, 0))
    k.add("chest_ring", CHEST, turn(hoop(.036, .053, .020, n=14, bevel=0)), SHELL, 40, (0, -.184, 1.354), (-6, 0, 0))
    k.add("chest_emitter", CHEST, lens(.035, .016, 12), GREEN, 40, (0, -.180, 1.353), (84, 0, 0))
    for side, s in SIDES:
        k.strap(f"stole_top_{side}", CHEST, [(s * .098, -.05, 1.51), (s * .102, -.18, 1.42), (s * .096, -.20, 1.30),
                (s * .088, -.20, 1.205)], .048, .012, .031, SHELL, TORSO, .050)
        k.strap(f"stole_mid_{side}", BELLY, [(s * .088, -.20, 1.225), (s * .080, -.20, 1.13), (s * .074, -.20, 1.045)],
                .048, .012, .026, SHELL, (RIBS, BELLY, HIPS), .050)
        k.coat(f"stole_{side}", side, 13, 34, 1.045, .50, (.176, .163), (.055, .075), .5, .004, lambda u: -.05 * u,
               SHELL, GREEN, (False, False), 2, 6, seed=1)
    k.ring("belt", HIPS, (0, 0, 1.034), .052, .014, .020, bones=(HIPS, BELLY), count=16)
    k.add("belt_disc", HIPS, k.lathe([(-.02, .046), (.010, .046), (.016, .036)], 12), RED, 40, (0, -.146, 1.036),
          (90, 0, 0))
    k.add("belt_light", HIPS, lens(.022, .010, 10), GREEN, 40, (0, -.160, 1.036), (90, 0, 0))
    for side, s in SIDES:
        k.coat(f"robe_{side}", side, 46, 177, 1.040, .56, (.180, .165), (.100, .108), 3.0, .015,
               lambda u: .10 * u, cols=10, rows=6, seed=3)

    # Plecak pod aureola: korpus, dwa ogniwa i ramiona trzymajace pierscien.
    k.add("emitter_mount", CHEST, k.hull([(1.13, .066, .034, 0, 4), (1.155, .084, .050, 0, 4), (1.42, .084, .054, 0, 4),
                                          (1.46, .060, .040, 0, 4)], 14), DARK, 40, loc=(0, .190, 0))
    for i in range(3):
        k.add(f"mount_vent_{i}", CHEST, k.block((.110, .016, .018), .004), RED, loc=(0, .246, 1.185 + .042 * i))
    # Aureola: trzy wspolsrodkowe pierscienie; zewnetrzny z segmentow o roznej szerokosci (korona u gory),
    # zielona szyna, biale glowice na laczeniach, szerokie wsporniki i pelna czasza z rdzeniem.
    hub, lean = (0, .275, 1.665), (-7, 0, 0)

    def halo(name, bm, mat, smooth=40):
        return k.add(name, CHEST, bm, mat, smooth, hub, lean)
    halo("emitter_ring", k.api.bm_merge(*[hoop(r0, r1, .054, a0, a1, n, .013) for r0, r1, a0, a1, n in (
        (.366, .505, -43, 43, 6), (.376, .480, -101, -49, 3), (.376, .480, 49, 101, 3),
        (.386, .462, -142, -107, 2), (.386, .462, 107, 142, 2))]), RED)
    halo("emitter_rim", hoop(.412, .432, .070, -140, 140, 26, 0), GREEN)
    halo("emitter_track", hoop(.300, .318, .030, n=18, bevel=0), DARK)
    halo("emitter_disc", hoop(.196, .254, .046, n=18, bevel=.011), SHELL)
    struts, heads, lamps = [], [], []
    for a in (-104, 0, 104):
        struts.append(turn(sweep([(Vector((0, 0, r)), Vector((1, 0, 0)), Vector((0, 1, 0)), q)
                                  for r, q in ((.240, 1.35), (.300, .85), (.385, 1.25))], bar(.070, .034, .009)), (0, a, 0)))
    for a, q in ((-46, 1.0), (46, 1.0), (-104, .85), (104, .85)):
        heads.append(turn(sweep([(Vector((0, 0, w)), Vector((1, 0, 0)), Vector((0, 1, 0)), z * q)
                                 for w, z in ((.362, .72), (.384, 1), (.474, 1), (.496, .72))], bar(.074, .092, .014)), (0, a, 0)))
        for y in (-1, 1):
            lamps.append(turn(turn(k.lathe([(0, .018 * q), (.010, .010)], 7), (-90 * y, 0, 0), (0, y * .045 * q, .430)), (0, a, 0)))
    # Korona: trzy pletwy emitera na szczycie aureoli.
    k_fins = [turn(sweep([(Vector((0, 0, w)), Vector((1, 0, 0)), Vector((0, 1, 0)), z) for w, z in
                          ((.468, 1.0), (.505, 1.05), (top - .055, .72), (top, .18))], bar(.074, .048, .012)), (0, a, 0))
              for a, top in ((-19, .600), (0, .665), (19, .600))]
    halo("emitter_crown", k.api.bm_merge(*k_fins), SHELL)
    halo("emitter_struts", k.api.bm_merge(*struts), DARK)
    halo("emitter_node_0", k.api.bm_merge(*heads), SHELL)
    halo("emitter_node_1", k.api.bm_merge(*lamps), GREEN)
    halo("emitter_dish", turn(k.lathe([(-.026, .150), (-.014, .200), (.004, .200), (.016, .165), (.022, .160), (.030, .118)],
                                      15), (-90, 0, 0)), DARK)
    halo("emitter_hub", turn(k.lathe([(.020, .112), (.040, .104), (.050, .074), (.050, .060)], 14), (-90, 0, 0)), RED)
    halo("emitter_core", turn(k.lathe([(.040, .052), (.054, .050), (.070, .028), (.074, .008)], 12), (-90, 0, 0)), GREEN)
    for side, s in SIDES:
        k.hose(f"halo_arm_{side}", CHEST, [(s * .060, .200, 1.40), (s * .150, .245, 1.355), (s * .250, .262, 1.340),
               (s * .285, .258, 1.372)], [.026, .023, .020, .018], DARK, 7, 3)
        k.add(f"halo_clamp_{side}", CHEST, k.block((.070, .078, .050), .010), SHELL, None, (s * .272, .252, 1.350),
              (0, s * -40, 0))

    for side, s in SIDES:
        b = limb(side)
        for i in range(2):
            r = .104 + .012 * i
            bm = dome(k, (r * 1.10, r * 1.12, r * .96), (-46 + 36 * i, 14 + 34 * i), (-60, 60), .012, 6, 4, 1)
            if s < 0:
                k.mirror(bm)
            k.add(f"shoulder_pad_{side}" if not i else f"shoulder_lame_{side}", b["upper_arm"], bm,
                  (RED, SHELL if i else DARK), 40, (s * (.205 + .012 * i), .066, 1.445))
        # Rekawica projektora: kielich na przedramieniu, pierscien emitera i soczewka na grzbiecie dloni.
        bracer(k, side, s, RED, DARK, .495, .690, .012, .014, .006, (.545,))
        around(k, f"gauntlet_ring_{side}", b["forearm"], .078, .112, .036, s * .672, SHELL, 12, 0)
        around(k, f"gauntlet_light_{side}", b["forearm"], .108, .117, .014, s * .672, GREEN, 12, 0)
        for i, a in enumerate((-50, 0, 50)):
            k.add(f"gauntlet_fin_{i}_{side}", b["forearm"],
                  turn(sweep([(Vector((x, 0, z)), Vector((0, 1, 0)), Vector((0, 0, 1)), q)
                              for x, z, q in ((-.110, .078, .8), (-.030, .104, 1.1), (.020, .098, .7))], bar(.030, .028, .005)),
                       (a * -s, 0, 0)) if s > 0 else
                  k.mirror(turn(sweep([(Vector((x, 0, z)), Vector((0, 1, 0)), Vector((0, 0, 1)), q)
                                       for x, z, q in ((-.110, .078, .8), (-.030, .104, 1.1), (.020, .098, .7))],
                                      bar(.030, .028, .005)), (a, 0, 0))), DARK, None, (s * .660, .066, 1.441))
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], RED, [((0, 0, 1.440), (0, 0, -1))], .005, .010, facet=11)
        k.add(f"palm_ring_{side}", b["hand"], k.lathe([(-.012, .034), (.010, .034), (.015, .026)], 10), DARK, 40,
              (s * .815, .050, 1.478))
        k.add(f"palm_light_{side}", b["hand"], lens(.023, .012, 10), GREEN, 40, (s * .815, .050, 1.492))
        greave(k, side, RED, DARK, .165, .455, .012, .020, [((0, 0, .235), (0, 0, 1))])
        knee(k, side, s, RED, .92)
    feet(k)


def warden_finish(k, rig, root):
    drop("syringe", "syringe_plunger")
    hand = bpy.data.objects["hand_R"]
    # Berlo projektora: powtarza ksztalt aureoli w malej skali.
    held(k, "wand", k.lathe([(-.330, .013), (-.300, .018), (-.090, .015), (-.080, .024), (.060, .024), (.075, .016),
                             (.095, .010)], 8), DARK, hand)
    held(k, "wand_ring", turn(hoop(.050, .074, .024, -152, 152, 12, 0), (180, 0, 0)), SHELL, hand, (0, 0, -.392))
    held(k, "wand_tip", k.lathe([(-.034, .004), (-.018, .024), (.018, .024), (.034, .004)], 8), GREEN, hand,
         (0, 0, -.392))


# --------------------------------------------------------------------------- Wzywacz

def docked_drone(k, label, s, pad):
    """Czterowirnikowiec w gniezdzie, nosem w gore: bialy kadlub, czerwone oslony wirnikow, wielkie oko."""
    rot = (-34, s * 14, s * 10)
    m = k.api._enemy_rot(*rot).to_3x3()
    center = Vector(pad) + m @ Vector((0, 0, .088))

    def put(name, bm, mat, smooth=40):
        k.add(name, CHEST, bm, mat, smooth, center, rot)
    put(f"dock_drone_{label}", k.hull([(-.052, .036, .056, 0, 2.6), (-.026, .072, .104, -.004, 2.6),
                                       (.022, .068, .100, 0, 2.6), (.054, .034, .060, .014, 2.6)], 12, front=.022), SHELL)
    ducts, arms = [], []
    for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        c = Vector((x * .140, y * .108, .016))
        ducts.append(turn(hoop(.060, .076, .034, n=10, bevel=0), (90, 0, 0), c))
        arms.append(rail([(x * .040, y * .040, .006), c], .030, .020, 0))
        for a in (20, 110):
            arms.append(turn(k.block((.116, .017, .005), 0), (0, 0, a + x * 14), c))
        arms.append(turn(k.lathe([(-.012, .017), (.016, .014)], 6), loc=c))
    put(f"dock_drone_duct_{label}", k.api.bm_merge(*ducts), RED)
    put(f"dock_drone_rotor_{label}", k.api.bm_merge(*arms), DARK)
    put(f"dock_drone_socket_{label}", turn(k.lathe([(-.02, .040), (.008, .040), (.012, .034)], 10), (90, 0, 0),
                                           (0, -.112, -.004)), DARK)
    put(f"dock_drone_eye_{label}", turn(lens(.031, .018, 10), (90, 0, 0), (0, -.124, -.004)), GLOW)
    # Gniazdo: talerz z trzema zaczepami pod kadlubem.
    claws = [k.lathe([(-.020, .050), (-.004, .066), (.012, .066), (.016, .050)], 12)]
    for a in (90, 210, 330):
        c, d = math.cos(math.radians(a)), math.sin(math.radians(a))
        claws.append(rail([(c * .050, d * .050, .004), (c * .088, d * .088, .020), (c * .078, d * .078, .070)], .022,
                          .016, 0, up=(c, d, .3)))
    k.add(f"dock_cradle_{label}", CHEST, k.api.bm_merge(*claws), DARK, 40, pad, rot)


def caller(k):
    head = Hull([(1.578, .078, .092, .010), (1.612, .104, .122, .005), (1.690, .119, .140, .002),
                 (1.755, .116, .138, .006), (1.812, .092, .112, .012), (1.848, .050, .066, .018)], 18, 2.5)
    k.add("helmet", HEAD, head.bm(), RED, 42)
    k.add("jaw_guard", HEAD, head.plate(-76, 76, lambda u: 1.586 + .020 * (2 * u - 1) ** 2, 1.650, .010), DARK, 40)
    # Gogle AR: biala rama, zielona szyba, zewnetrzny modul kamery po prawej.
    k.add("visor_frame", HEAD, head.plate(-86, 86, lambda u: 1.646 + .020 * (2 * u - 1) ** 4,
                                          lambda u: 1.752 - .018 * (2 * u - 1) ** 4, .022, .006, 12, 2), SHELL, 40)
    recenter(k.add("visor", HEAD, head.plate(-60, 60, lambda u: 1.672 + .014 * (2 * u - 1) ** 4, 1.728, .029, .008, 10, 1),
                   GREEN, 40))
    k.add("visor_bridge", HEAD, head.plate(-5, 5, 1.652, 1.690, .033, .008, 2, 1), SHELL)
    for side, s in SIDES:
        k.add(f"ear_cup_{side}", HEAD, turn(k.lathe([(-.020, .050), (.012, .056), (.028, .050), (.034, .034)], 12),
                                            (0, s * 90, 0)), DARK, 40, (s * .118, .018, 1.672))
        k.add(f"ear_light_{side}", HEAD, turn(lens(.022, .008, 8), (0, s * 90, 0)), GREEN, 40, (s * .153, .018, 1.672))
    frames = []
    for i in range(11):
        a = math.radians(-78 + 15.6 * i)
        d = Vector((math.sin(a), 0, math.cos(a)))
        frames.append((Vector((.130 * d.x, .018, 1.676 + .180 * d.z)), d, Vector((0, 1, 0)), 1))
    k.add("headband", HEAD, sweep(frames, bar(.018, .044, .005)), DARK, 40)
    k.hose("headset_mic", HEAD, [(.132, -.012, 1.642), (.128, -.090, 1.606), (.082, -.150, 1.598), (.040, -.166, 1.606)],
           [.009, .007, .006, .006], DARK, 6, 3)
    k.add("headset_tip", HEAD, k.lathe([(-.018, .008), (-.010, .014), (.010, .014), (.018, .008)], 8), GREEN, 40,
          (.030, -.168, 1.608), (0, 80, 0))
    k.ring("collar", NECK, (0, .02, 1.512), .062, .024, .008, bones=COLLAR, tilt=(14, 0, 0), count=14)

    # Kamizelka operatora: szeroka plyta z modulem lacznosci, ciemna uprzaz stacji, ladownice na brzuchu.
    k.shell("chest_plate", SHOULDERS, CHEST, RED, [FRONT, ((0, 0, 1.222), (0, .2, -1)),
            ((0, 0, 1.458), (0, .3, 1)), ((.152, 0, 1.39), (1, 0, .25)), ((-.152, 0, 1.39), (-1, 0, .25))],
            .012, .014, lambda p, n: Vector((0, -.012 * max(0, 1 - abs(p.x) / .10) * max(0, -n.y), 0)), DARK, .012,
            [((.062, 0, 0), (1, 0, .12)), ((-.062, 0, 0), (-1, 0, .12))], 12)
    for side, s in SIDES:
        k.strap(f"harness_{side}", CHEST, [(s * .118, -.17, 1.300), (s * .118, -.15, 1.43), (s * .108, .00, 1.530),
                (s * .100, .12, 1.48)], .038, .012, .029, DARK, TORSO, .050)
    k.strap("chest_line", CHEST, [(-.034, -.2, 1.392), (.034, -.2, 1.392)], .016, .008, .040, GREEN, SHOULDERS)
    k.strap("chest_line_low", CHEST, [(-.020, -.2, 1.362), (.020, -.2, 1.362)], .012, .008, .040, GREEN, SHOULDERS)
    k.shell("vest", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, 0, 1.055), (0, 0, -1)), ((0, 0, 1.225), (0, 0, 1))],
            .010, .012, None, None, .01, (), 13)
    for i, a in enumerate((-34, 0, 34)):
        k.on_body(f"vest_pouch_{i}", BELLY, k.block((.056, .034, .080), .009, (.94, .86)), RED if i != 1 else DARK,
                  (0, 0, 1.128), a, .020, (RIBS, BELLY, HIPS))
    k.ring("belt", HIPS, (0, 0, 1.030), .050, .014, .016, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.062, .018, .046), .008), GREEN, (0, 0, 1.030), 0, .026, (HIPS, BELLY))
    for i, a in enumerate((-96, -128, 96, 130)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.060, .044, .088), .010, (.94, .86)), DARK, (0, 0, .985), a, .022,
                  (HIPS, BELLY))

    # Stacja dokujaca: korpus z pokrywa, biale szyny, diody ladowania i wysiegniki do gniazd.
    k.add("dock", CHEST, k.hull([(1.085, .100, .046, 0, 5), (1.110, .128, .064, 0, 5), (1.440, .136, .070, 0, 5),
                                 (1.478, .112, .056, 0, 5)], 16), DARK, 40, loc=(0, .212, 0))
    k.add("dock_lid", CHEST, k.hull([(1.462, .124, .066, 0, 5), (1.480, .138, .076, 0, 5), (1.512, .128, .068, 0, 5),
                                     (1.530, .090, .044, 0, 5)], 16), RED, 40, loc=(0, .212, 0))
    k.add("dock_panel", CHEST, k.block((.150, .022, .170), .012), RED, None, (0, .280, 1.335))
    k.add("dock_lamp", CHEST, k.api.bm_merge(*[turn(k.block((.092 - .022 * i, .012, .020), .003), loc=(0, .293, 1.385 - .040 * i))
                                               for i in range(3)]), GREEN)
    for i in range(3):
        k.add(f"dock_vent_{i}", CHEST, k.block((.150, .014, .014), .003), RED, None, (0, .276, 1.130 + .032 * i))
    for side, s in SIDES:
        k.add(f"dock_rail_{side}", CHEST, k.lathe([(1.110, .012), (1.120, .021), (1.440, .021), (1.450, .012)], 8), SHELL,
              40, (s * .148, .222, 0))
        pad = (s * .405, .200, 1.590)
        k.add(f"dock_beam_{side}", CHEST, rail([(s * .080, .220, 1.485), (s * .170, .236, 1.540), (s * .290, .236, 1.560),
              (s * .392, .216, 1.578)], .046, .040, .009, scales=(1.2, 1.1, .95, .8)), RED, 40)
        k.hose(f"dock_cable_{side}", CHEST, [(s * .100, .260, 1.470), (s * .190, .290, 1.500), (s * .300, .275, 1.515),
               (s * .375, .235, 1.565)], .009, DARK, 5, 3)
        docked_drone(k, side, s, pad)
    # Antena przywolania: wezszy pret z zielonymi pierscieniami, czubek zapowiada zrzut dronow.
    base, end = Vector((-.070, .235, 1.500)), Vector((-.100, .300, 2.200))
    k.add("antenna_base", CHEST, k.lathe([(-.02, .026), (.030, .024), (.060, .014)], 8), DARK, 40, base)
    k.hose("antenna", CHEST, [base, base.lerp(end, .5) + Vector((0, -.010, 0)), end], [.011, .008, .004], DARK, 6, 3)
    k.add("antenna_tip", CHEST, k.lathe([(-.040, .006), (-.024, .019), (.020, .019), (.046, .003)], 8), GLOW, 40, end)
    k.add("antenna_ring", CHEST, k.api.bm_merge(*[turn(k.lathe([(-.008, .022 - .004 * i), (.008, .022 - .004 * i)], 8),
                                                       loc=base.lerp(end, .50 + .14 * i)) for i in range(3)]), GREEN, 40)

    for side, s in SIDES:
        b = limb(side)
        bm = dome(k, (.112, .112, .092), (-44, 58), (-58, 58), .012, 7, 5, 1)
        if s < 0:
            k.mirror(bm)
        k.add(f"shoulder_pad_{side}", b["upper_arm"], bm, (RED, DARK), 38, (s * .206, .066, 1.447))
        bracer(k, side, s, RED, DARK, .505, .705)
        k.ring(f"elbow_{side}", b["forearm"], (s * .478, .068, 1.441), .044, .013, .006, (1, 0, 0), count=12,
               bones=(b["forearm"], b["upper_arm"]))
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], RED, [((0, 0, 1.440), (0, 0, -1))], .005, .009, facet=11)
        k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], RED, [((0, .030, 0), (0, 1, 0)), ((0, 0, .665), (0, 0, -1)),
                ((0, 0, .850), (0, -.4, 1)), ((s * .046, 0, 0), (-s, 0, 0))], .011, .013, None, DARK, .011, (), 12)
        greave(k, side, RED, DARK, .165, .465, .010, .024, [((0, 0, .400), (0, 0, 1))])
        knee(k, side, s, SHELL, 1.0)
    # Konsola na lewym przedramieniu: pochylony pulpit z ekranem, klawisze i przewod do lokcia.
    fore = limb("L")["forearm"]
    tilt = (-14, 0, 0)
    k.add("console", fore, k.block((.176, .118, .034), .010, (.94, .90)), DARK, None, (.606, .060, 1.530), tilt)
    k.add("console_frame", fore, k.api.bm_merge(
        turn(k.block((.160, .012, .014), .003), loc=(0, -.046, .018)), turn(k.block((.160, .012, .014), .003), loc=(0, .046, .018)),
        turn(k.block((.012, .104, .014), .003), loc=(-.076, 0, .018))), SHELL, None, (.606, .060, 1.530), tilt)
    k.add("console_screen", fore, k.block((.104, .076, .010), .003), GREEN, None, (.594, .060, 1.549), tilt)
    k.add("console_keys", fore, k.api.bm_merge(*[turn(k.block((.018, .018, .012), .003), loc=(.064, -.026 + .026 * i, .020))
                                                 for i in range(3)]), RED, None, (.606, .060, 1.530), tilt)
    k.hose("console_cable", fore, [(.530, .098, 1.525), (.490, .125, 1.515), (.475, .122, 1.470)], .009, DARK, 5, 3)
    feet(k)


def caller_finish(k, rig, root):
    drop("syringe", "syringe_plunger")
    hand = bpy.data.objects["hand_R"]
    # Nadajnik przywolania: chwyt, kolnierz i swiecacy rdzen w trzech szponach (czytelny z kazdej strony).
    held(k, "beacon", k.api.bm_merge(
        k.lathe([(-.085, .018), (-.070, .023), (.060, .021), (.072, .014)], 8),
        k.lathe([(-.126, .030), (-.118, .044), (-.092, .044), (-.080, .022)], 10)), DARK, hand)
    held(k, "beacon_core", k.lathe([(-.226, .006), (-.206, .024), (-.150, .029), (-.120, .022)], 8), GREEN, hand)
    claws = []
    for i in range(3):
        c, d = math.cos(math.tau * i / 3 + .5), math.sin(math.tau * i / 3 + .5)
        claws.append(Kit.tube([(c * q, d * q, z) for q, z in ((.036, -.108), (.050, -.160), (.044, -.212), (.020, -.250))],
                              [.011, .011, .009, .003], 5, 1))
    held(k, "beacon_claws", k.api.bm_merge(*claws), SHELL, hand, smooth=50)


# --------------------------------------------------------------------------- Zagluszacz

def dish(k, name, center, aim, r, sides=16):
    """Czasza paraboliczna: bialy pierscien, ciemny srodek (z obu stron), czerwony rant, promiennik na wysiegniku od dolnej krawedzi."""
    m = Vector(aim).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    m.translation = Vector(center)
    out = [(-.10, .16), (-.02, .36), (.10, .66), (.28, .97), (.38, 1.03)]
    inner = [(.40, .98), (.30, .88), (.13, .56), (.11, .50), (.03, .18), (.03, .03)]
    bm = Kit.lathe([(z * r, q * r) for z, q in out + inner], sides)
    for f in bm.faces:
        c = f.calc_center_median()
        flat = math.hypot(c.x, c.y) / r
        inside = f.normal.dot(Vector((-c.x, -c.y, r))) > 0
        f.material_index = 2 if flat < .57 else 0 if inside and flat < .94 else 1
    bm.transform(m)
    k.add(name, CHEST, bm, (SHELL, RED, DARK), 40)
    arm = [Kit.tube([(0, -r * .98, r * .34), (0, -r * .66, r * .66), (0, -r * .16, r * .80)], [r * .055, r * .045, r * .040], 5, 2),
           Kit.lathe([(r * .54, r * .07), (r * .60, r * .13), (r * .84, r * .13), (r * .88, r * .09)], 8)]
    arm = k.api.bm_merge(*arm)
    arm.transform(m)
    k.add(name.replace("dish", "feed"), CHEST, arm, DARK, 40)
    node = Kit.lathe([(r * .87, r * .095), (r * .93, r * .085), (r * .98, r * .03)], 8)
    node.transform(m)
    k.add(name.replace("dish", "node"), CHEST, node, GLOW, 40)
    ring = turn(hoop(r * .135, r * .175, r * .07, n=8, bevel=0), (90, 0, 0), (0, 0, r * .72))
    ring.transform(m)
    k.add(name.replace("dish", "feed_ring"), CHEST, ring, GREEN, 40)


def windings(z0, z1, r, turns, sides=10, groove=.72):
    """Cewka: walec z nawinietym drutem (karbowany profil)."""
    prof, step = [(z0, r * .5)], (z1 - z0) / turns
    for i in range(turns):
        prof += [(z0 + step * (i + .10), r * groove), (z0 + step * (i + .30), r), (z0 + step * (i + .70), r)]
    return Kit.lathe(prof + [(z1 - step * .1, r * groove), (z1, r * .5)], sides)


def jammer(k):
    head = Hull([(1.578, .080, .094, .010), (1.612, .105, .122, .005), (1.690, .117, .136, .002),
                 (1.758, .113, .134, .006), (1.812, .090, .108, .014), (1.846, .048, .062, .022)], 18, 2.4)
    k.add("helmet", HEAD, head.bm(), RED, 42)
    k.add("face_guard", HEAD, head.plate(-68, 68, lambda u: 1.588 + .020 * (2 * u - 1) ** 2, 1.738, .010), DARK, 40)
    recenter(k.add("visor", HEAD, head.plate(-50, 50, lambda u: 1.686 + .012 * abs(2 * u - 1), lambda u: 1.714 + .008 * abs(2 * u - 1),
                                             .017, .006, 8, 1), GREEN, 40))
    k.add("brow", HEAD, head.plate(-74, 74, lambda u: 1.736 - .010 * (2 * u - 1) ** 2, lambda u: 1.768 - .012 * (2 * u - 1) ** 2,
                                   .026, .008, 10, 1), RED, 40)
    k.add("chin", HEAD, head.plate(-36, 36, 1.588, lambda u: 1.654 - .022 * abs(2 * u - 1), .021, .008, 6, 1), SHELL, 35)
    for i, a in enumerate((-18, 0, 18)):
        k.add(f"chin_slot_{i}", HEAD, head.plate(a - 4, a + 4, 1.600, 1.634, .024, .004, 1, 1), DARK)
    # Wielkie sluchawki z szerokim palakiem; z kazdej wyrasta cienka antena.
    frames = []
    for i in range(11):
        a = math.radians(-74 + 14.8 * i)
        d = Vector((math.sin(a), 0, math.cos(a)))
        frames.append((Vector((.134 * d.x, .018, 1.690 + .176 * d.z)), d, Vector((0, 1, 0)), 1 if 1 < i < 9 else .8))
    k.add("headband", HEAD, sweep(frames, bar(.024, .064, .008)), DARK, 40)
    for side, s in SIDES:
        k.add(f"ear_cup_{side}", HEAD, turn(k.lathe([(-.012, .064), (.004, .080), (.030, .080), (.042, .066)], 12),
                                            (0, s * 90, 0)), DARK, 40, (s * .114, .018, 1.676))
        k.add(f"ear_cap_{side}", HEAD, turn(k.lathe([(.036, .060), (.050, .056), (.056, .040), (.056, .026)], 12),
                                            (0, s * 90, 0)), RED, 40, (s * .114, .018, 1.676))
        k.add(f"ear_light_{side}", HEAD, turn(lens(.028, .010, 10), (0, s * 90, 0)), GREEN, 40, (s * .170, .018, 1.676))
        root, end = Vector((s * .150, .030, 1.745)), Vector((s * .245, .075, 2.080))
        k.hose(f"helmet_antenna_{side}", HEAD, [root, root.lerp(end, .5) + Vector((s * .012, -.010, 0)), end],
               [.012, .007, .003], DARK, 6, 3)
        k.add(f"helmet_antenna_tip_{side}", HEAD, k.lathe([(-.016, .004), (-.006, .012), (.008, .012), (.020, .003)], 7),
              GREEN, 40, end)
        for i, dx in enumerate((0, .022)):  # wiazka ze sluchawki za kark
            k.hose(f"ear_cable_{i}_{side}", CHEST, [(s * (.150 - dx), .050, 1.625), (s * (.158 - dx), .110 + dx, 1.560),
                   (s * (.120 - dx), .175 + dx, 1.500)], .010, DARK, 5, 2)
    k.ring("collar", NECK, (0, .02, 1.512), .072, .026, .008, bones=COLLAR, tilt=(14, 0, 0), count=14)

    k.shell("chest_plate", SHOULDERS, CHEST, RED, [FRONT, ((0, 0, 1.215), (0, .2, -1)),
            ((0, 0, 1.462), (0, .3, 1)), ((.152, 0, 1.40), (1, 0, .25)), ((-.152, 0, 1.40), (-1, 0, .25))],
            .012, .015, None, DARK, .012, (), 16)
    # Krata glosnika na piersi: poziome lamele, dolna swieci.
    for i in range(4):
        w = .078 - .010 * i
        k.strap(f"grille_{i}", CHEST, [(-w, -.2, 1.405 - .034 * i), (0, -.2, 1.405 - .034 * i), (w, -.2, 1.405 - .034 * i)],
                .018, .010, .031, GREEN if i == 3 else DARK, SHOULDERS, .06)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, .06, 0), (0, 1, 0)), ((0, 0, 1.06), (0, 0, -1)),
            ((0, 0, 1.205), (0, 0, 1))], .010, .011, None, None, .01, (), 18)
    for i, (dx, r) in enumerate(((0, .014), (.026, .011), (.048, .013))):  # peczek przez prawy bark na piers
        k.hose(f"chest_cable_{i}", CHEST, [(-.080 - dx, .190, 1.480), (-.092 - dx, .075, 1.560 - dx * .3),
               (-.090 - dx, -.060, 1.505 - dx * .4), (-.078 - dx * .8, -.150, 1.420 - dx * .6)], r, SHELL if i == 1 else DARK, 6, 3)
    k.ring("belt", HIPS, (0, 0, 1.030), .054, .014, .016, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.066, .020, .050), .008), RED, (0, 0, 1.030), 0, .026, (HIPS, BELLY))
    for i, (a0, a1, sag) in enumerate(((26, 92, .10), (34, 104, .15))):  # petle kabla na biodrze
        pts = []
        for j in range(5):
            a = math.radians(a0 + (a1 - a0) * j / 4)
            pts.append((-.186 * math.sin(a), .004 - .160 * math.cos(a), 1.020 - sag * math.sin(math.pi * j / 4)))
        k.hose(f"hip_cable_{i}", HIPS, pts, .011, RED if i else DARK, 6, 3)
    k.add("cable_reel", HIPS, k.api.bm_merge(turn(windings(-.026, .026, .054, 2, 8, .86), (0, 90, 0)),
                                             turn(k.lathe([(-.034, .066), (-.026, .066)], 12), (0, 90, 0))), DARK, 40,
          (.202, .010, .965))
    k.add("cable_reel_cap", HIPS, turn(k.lathe([(.024, .066), (.034, .064), (.040, .030)], 12), (0, 90, 0)), RED, 40,
          (.202, .010, .965))

    # Generator na plecach: korpus, dwie cewki po bokach i maszt.
    k.add("jam_frame", CHEST, k.hull([(1.080, .086, .044, 0, 5), (1.105, .112, .062, 0, 5), (1.420, .118, .068, 0, 5),
                                      (1.462, .090, .050, 0, 5)], 16), DARK, 40, loc=(0, .212, 0))
    k.add("jam_cover", CHEST, k.block((.150, .024, .200), .014, (.86, 1)), RED, None, (0, .280, 1.300))
    k.add("jam_status", CHEST, k.api.bm_merge(*[turn(k.block((.016, .012, .070 + .026 * i), .003), loc=(-.036 + .036 * i, .293, 1.278 + .013 * i))
                                                for i in range(3)]), GREEN)
    for side, s in SIDES:
        k.add(f"jam_coil_{side}", CHEST, windings(1.115, 1.425, .049, 4, 7), RED, 40, (s * .164, .218, 0))
        k.add(f"jam_coil_cap_{side}", CHEST, k.api.bm_merge(k.lathe([(1.085, .030), (1.095, .050), (1.120, .050)], 10),
              k.lathe([(1.420, .050), (1.445, .050), (1.460, .028)], 10)), DARK, 40, (s * .164, .218, 0))
    axis = (0, .225, 0)
    k.add("jam_mast", CHEST, k.lathe([(1.430, .052), (1.480, .052), (1.500, .034), (1.640, .030), (2.250, .020), (2.300, .020)],
                                     10), SHELL, 40, axis)
    k.add("jam_insulator", CHEST, k.api.bm_merge(*[k.lathe([(z, .028), (z + .010, q), (z + .026, q), (z + .040, .026)], 8)
          for z, q in ((1.540, .064), (1.590, .056), (2.180, .046))]), DARK, 40, axis)
    k.add("jam_top", CHEST, turn(hoop(.056, .096, .034, n=12, bevel=.010), (90, 0, 0)), GREEN, 40, (0, .225, 2.300))
    k.add("jam_cap", CHEST, k.lathe([(2.268, .030), (2.290, .058), (2.312, .058), (2.340, .026), (2.440, .006)], 10), DARK, 40,
          axis)
    k.add("jam_bracket", CHEST, k.api.bm_merge(
        rail([(0, .225, 1.985), (.110, .205, 2.000), (.190, .165, 2.005)], .034, .040, .008),
        rail([(0, .225, 1.800), (-.120, .245, 1.820), (-.215, .235, 1.835)], .030, .034, .007)), DARK, 40)
    dish(k, "jam_dish_0", (.200, .140, 2.010), (.34, -1, .10), .245, 15)
    dish(k, "jam_dish_1", (-.232, .220, 1.838), (-.62, -.90, .22), .150, 11)
    for i, (x, dx, dy, h) in enumerate(((-.095, -.20, .16, .74), (.100, .23, .20, .58), (.055, .06, .30, .92))):
        root = Vector((x, .250, 1.455))
        end = root + Vector((dx, dy, h))
        k.hose(f"jam_antenna_{i}", CHEST, [root, root.lerp(end, .5) + Vector((dx * -.10, dy * -.2, .02)), end],
               [.014, .008, .003], DARK, 6, 3)

    for side, s in SIDES:
        b = limb(side)
        bm = dome(k, (.118, .120, .098), (-48, 56), (-60, 60), .012, 7, 5, 1)
        if s < 0:
            k.mirror(bm)
        k.add(f"shoulder_pad_{side}", b["upper_arm"], bm, (RED, DARK), 38, (s * .208, .066, 1.446))
        bracer(k, side, s, RED, DARK, .500, .705, .011, .013)
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], RED, [((0, 0, 1.440), (0, 0, -1))], .005, .009, facet=11)
        k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], RED, [((0, .030, 0), (0, 1, 0)), ((0, 0, .650), (0, 0, -1)),
                ((0, 0, .860), (0, -.4, 1)), ((s * .044, 0, 0), (-s, 0, 0))], .012, .014, None, DARK, .011, (), 13)
        greave(k, side, RED, DARK, .165, .465, .012, .022)
        knee(k, side, s, RED, 1.05)
    # Cewki tylko na lewym ramieniu: kierunkuja zagluszanie.
    b = limb("L")
    for i in range(3):
        around(k, f"arm_coil_{i}", b["forearm"], .070, .098 - .006 * i, .030, .540 + .058 * i, SHELL if i == 1 else DARK, 10, 0)
    around(k, "arm_coil_light", b["forearm"], .080, .094, .012, .570, GREEN, 10, 0)
    feet(k)


def jammer_finish(k, rig, root):
    drop("baton_shaft", "baton_coil", "baton_tip")
    baton = bpy.data.objects["baton"]

    def along(bm):  # lathe wzdluz -Y palki
        return turn(bm, (90, 0, 0))
    held(k, "baton_shaft", k.api.bm_merge(
        along(k.lathe([(-.105, .016), (-.095, .026), (.060, .024), (.070, .042), (.092, .042), (.104, .024), (.300, .021),
                       (.312, .034), (.470, .034), (.486, .022)], 8)),
        *[rail([(x * .024, -.470, 0), (x * .056, -.505, 0), (x * .054, -.640, 0), (x * .040, -.670, 0)], .018, .026, .004)
          for x in (-1, 1)]), DARK, baton)
    held(k, "baton_coil", k.api.bm_merge(*[along(k.lathe([(y, .034), (y + .005, .043), (y + .021, .043), (y + .026, .034)], 8))
                                           for y in (.325, .372, .419)]), GREEN, baton)
    held(k, "baton_tip", along(k.lathe([(-.080, .010), (-.062, .030), (.030, .030), (.070, .012)], 8)), GLOW, baton,
         (0, -.565, 0))


# --------------------------------------------------------------------------- Dowodca szturmu Orbis

def chevrons(k, name, side, s, radii, loc, count=3, theta=28, mat=SHELL):
    """Naszywki stopnia: katowniki lezace na kopule naramiennika."""
    rx, ry, rz = (r + .010 for r in radii)
    parts = []
    for i in range(count):
        def point(u, v, i=i):
            t = math.radians(theta - 19 * i + 10 * v - 15 * abs(2 * u - 1))
            p = math.radians(-40 + 80 * u)
            return s * rx * math.sin(t) * math.cos(p), ry * math.sin(p), rz * math.cos(t) * math.cos(p)
        parts.append(sheet(point, 4, 1, .012))
    k.add(name, limb(side)["upper_arm"], k.api.bm_merge(*parts), mat, 30, loc)


def orbis_lead(k):
    head = Hull([(1.576, .082, .098, .006), (1.608, .108, .128, .000), (1.690, .122, .146, -.002),
                 (1.750, .120, .146, .002), (1.802, .102, .124, .008), (1.836, .062, .080, .014)], 16, 2.9, .010)
    k.add("helmet", HEAD, head.bm(), RED, 30)
    k.add("visor_frame", HEAD, head.plate(-82, 82, 1.664, 1.730, .010), DARK, 40)
    recenter(k.add("visor", HEAD, head.plate(-64, 64, lambda u: 1.684 + .010 * abs(2 * u - 1), 1.714, .017, .006, 10, 1), GLOW, 40))
    k.add("brow", HEAD, head.plate(-86, 86, lambda u: 1.730 - .006 * (2 * u - 1) ** 2, lambda u: 1.762 - .010 * (2 * u - 1) ** 2,
                                   .024, .010, 10, 1), DARK, 32)
    k.add("jaw_guard", HEAD, head.plate(-66, 66, lambda u: 1.584 + .014 * abs(2 * u - 1), 1.658, .018, .008, 8, 1), DARK, 32)
    k.add("chin", HEAD, head.plate(-22, 22, 1.584, lambda u: 1.646 - .014 * abs(2 * u - 1), .028, .008, 4, 1), RED, 30)
    for s in (-1, 1):
        k.add(f"jaw_vent_{s}", HEAD, head.plate(s * 42 - 12, s * 42 + 12, 1.606, 1.638, .024, .006, 2, 1), RED, 30)
    # Bialy pas dowodcy przez srodek helmu.
    frames = []
    for i in range(8):
        a = math.radians(-52 + 17 * i)
        d = Vector((0, math.sin(a), math.cos(a)))
        frames.append((Vector((0, .006 + .150 * d.y, 1.694 + .152 * d.z)), Vector((1, 0, 0)), d, .75 if i in (0, 7) else 1))
    k.add("helmet_ridge", HEAD, sweep(frames, bar(.044, .026, .007)), SHELL, 40)
    # Oslona karku i celownik podniesiony na prawej skroni (wizjer zostaje odsloniety).
    k.add("nape", HEAD, head.plate(104, 256, lambda u: 1.584 + .012 * abs(2 * u - 1), 1.654, .026, .010, 8, 1), RED, 32)
    k.add("sight_mount", HEAD, k.api.bm_merge(
        turn(k.lathe([(-.010, .034), (.022, .034), (.030, .024)], 10), (0, -90, 0), (-.112, .004, 1.752)),
        rail([(-.134, -.004, 1.756), (-.128, -.050, 1.800), (-.104, -.082, 1.822)], .024, .040, .006)), DARK, 40)
    k.add("sight_body", HEAD, k.api.bm_merge(tube_y(.190, .030, 10, .010, 1.826, .034, -.092, .006),
                                             turn(k.block((.024, .070, .024), .005), loc=(-.092, -.060, 1.862))), DARK, 40)
    k.add("sight_band", HEAD, tube_y(.022, .036, 10, -.128, 1.826, None, -.092), RED, 40)
    recenter(k.add("monocle", HEAD, tube_y(.014, .029, 10, -.176, 1.826, .018, -.092), GLOW, 40))
    k.add("comm_pod", HEAD, turn(k.lathe([(-.010, .044), (.018, .044), (.028, .032)], 10), (0, 90, 0)), DARK, 40,
          (.116, .014, 1.690))
    k.add("comm_light", HEAD, turn(lens(.018, .008, 8), (0, 90, 0)), GREEN, 40, (.146, .014, 1.690))

    # Kark chroniony obojczykiem; cienka czerwona linia `collar` swieci w walce z bossem.
    def gorget(u, v):
        a = math.radians(-150 + 300 * u)
        q = .134 - .016 * v
        return q * 1.12 * math.sin(a), .016 + q * math.cos(a), 1.488 + v * (.066 + .020 * math.cos(a))
    k.add("gorget", CHEST, sheet(gorget, 12, 1, .016, True, (0, .016, 1.52), .08), (RED, DARK), 35)
    k.ring("collar_seal", NECK, (0, .02, 1.512), .060, .018, .008, bones=COLLAR, tilt=(14, 0, 0), count=14)
    k.strap("collar", CHEST, [(-.052, -.18, 1.452), (0, -.2, 1.440), (.052, -.18, 1.452)], .012, .008, .034, GLOW, SHOULDERS)

    # Zwarty kirys: ostro ciosana plyta, szarfa dowodzenia, segmentowy brzuch.
    k.shell("chest_plate", SHOULDERS, CHEST, RED, [((0, .010, 1.35), (0, 1, .05)), ((0, 0, 1.212), (0, .25, -1)),
            ((0, 0, 1.462), (0, .3, 1)), ((.158, 0, 1.40), (1, 0, .22)), ((-.158, 0, 1.40), (-1, 0, .22))],
            .016, .017, lambda p, n: Vector((0, -.024 * max(0, 1 - abs(p.x) / .16) * max(0, -n.y), 0)), DARK, .014,
            [((0, 0, 1.275), (0, -.15, 1))], 17, 32)
    k.shell("back_plate", SHOULDERS, CHEST, RED, [((0, .02, 0), (0, -1, 0)), ((0, 0, 1.18), (0, 0, -1)),
            ((0, 0, 1.485), (0, 0, 1)), ((.156, 0, 1.4), (1, 0, .2)), ((-.156, 0, 1.4), (-1, 0, .2))],
            .014, .014, facet=16)
    k.strap("chest_sash", CHEST, [(.118, -.02, 1.525), (.092, -.17, 1.430), (.010, -.20, 1.330), (-.080, -.20, 1.235),
            (-.104, -.18, 1.200)], .054, .012, .046, SHELL, TORSO, .050)
    p, n = k.surface((.006, -.2, 1.326), SHOULDERS)
    k.add("sash_badge", CHEST, k.lathe([(-.014, .034), (.008, .034), (.014, .026)], 6), RED, 30, p + n * .058 + Vector((0, -.018, 0)),
          (86, 0, 0))
    k.add("sash_light", CHEST, lens(.017, .008, 6), GREEN, 40, p + n * .066 + Vector((0, -.022, 0)), (86, 0, 0))
    for i, z in enumerate((1.180, 1.112)):
        k.shell("abdomen_plate" if i == 0 else "fold", (RIBS, BELLY, HIPS), BELLY, RED if i else DARK,
                [((0, .03, 0), (0, 1, 0)), ((0, 0, z - .040), (0, 0, -1)), ((0, 0, z + .036), (0, 0, 1)),
                 ((.120, 0, 0), (1, 0, 0)), ((-.120, 0, 0), (-1, 0, 0))], .012 + .003 * i, .013, facet=15)
    k.ring("belt", HIPS, (0, 0, 1.032), .056, .016, .016, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.078, .022, .054), .009), RED, (0, 0, 1.032), 0, .028, (HIPS, BELLY))
    k.on_body("belt_light", HIPS, k.block((.040, .012, .012), .003), GLOW, (0, 0, 1.032), 0, .048, (HIPS, BELLY))
    for i, a in enumerate((-44, -68, 44)):  # magazynki
        k.on_body(f"mag_pouch_{i}", HIPS, k.block((.048, .036, .098), .008, (.96, .9)), DARK, (0, 0, 1.010), a, .026,
                  (HIPS, BELLY))
        k.on_body(f"mag_{i}", HIPS, k.block((.034, .022, .030), .005), RED, (0, 0, 1.070), a, .034, (HIPS, BELLY))
    k.on_body("medkit", HIPS, k.block((.110, .056, .074), .012, (.94, .86)), DARK, (0, 0, 1.0), 160, .022, (HIPS, BELLY))

    # Radiostacja: korpus z pokrywa, wyswietlacz, zwinieta sluchawka i dwie anteny o roznej dlugosci.
    k.add("radio", CHEST, k.hull([(1.110, .098, .048, 0, 5), (1.135, .126, .066, 0, 5), (1.430, .130, .070, 0, 5),
                                  (1.466, .104, .054, 0, 5)], 16), DARK, 36, loc=(0, .214, 0))
    k.add("radio_lid", CHEST, k.hull([(1.446, .120, .064, 0, 5), (1.462, .140, .080, 0, 5), (1.500, .132, .074, 0, 5),
                                      (1.518, .100, .050, 0, 5)], 16), RED, 36, loc=(0, .214, 0))
    k.add("radio_panel", CHEST, k.block((.170, .022, .120), .010), RED, None, (0, .282, 1.350))
    k.add("radio_screen", CHEST, k.block((.070, .010, .048), .003), GREEN, None, (-.034, .295, 1.366))
    k.add("radio_dials", CHEST, k.api.bm_merge(*[turn(k.lathe([(0, .015), (.014, .012)], 8), (-90, 0, 0), (.036, .292, 1.330 + .038 * i))
                                                 for i in range(2)]), SHELL)
    for i in range(2):
        k.add(f"radio_rib_{i}", CHEST, k.block((.180, .016, .018), .004), RED, None, (0, .280, 1.175 + .044 * i))
    for i, (x, dx, h) in enumerate(((-.098, -.160, .88), (.098, .130, .60))):
        base = Vector((x, .235, 1.510))
        end = base + Vector((dx, .17, h))
        k.add(f"antenna_base_{i}", CHEST, windings(-.02, .070, .024, 3, 8, .74), DARK, 40, base, (-8, math.degrees(math.atan2(dx, h)), 0))
        k.hose(f"antenna_{i}", CHEST, [base, base.lerp(end, .5) + Vector((dx * -.08, -.035, .01)), end], [.015, .010, .005], DARK, 6, 3)
        k.add(f"antenna_tip_{i}", CHEST, k.lathe([(-.034, .005), (-.020, .015), (.016, .015), (.036, .003)], 8), GLOW, 40, end)
    k.hose("radio_cable", CHEST, [(.130, .215, 1.40), (.185, .150, 1.49), (.130, .050, 1.560), (.118, .010, 1.600)], .010, DARK, 6, 3)

    # Barki: lewy to biala tarcza z czerwonymi szewronami stopnia, prawy warstwowy, mniejszy, pod kolbe.
    radii, loc = (.158, .150, .128), (.196, .066, 1.444)
    k.add("rank_shield", limb("L")["upper_arm"], dome(k, radii, (-50, 92), (-60, 60), .016, 7, 7, 1), (SHELL, RED), 34, loc)
    chevrons(k, "rank", "L", 1, radii, loc, 3, 66, RED)
    for i in range(2):
        q = .104 + .013 * i
        bm = dome(k, (q * 1.14, q * 1.20, q), (-54 + 34 * i, 10 + 32 * i), (-58, 58), .014, 6, 3, 1)
        k.mirror(bm)
        k.add(f"pauldron_{i}", limb("R")["upper_arm"], bm, (RED, DARK), 30, (-(.200 + .013 * i), .066, 1.447))
    k.add("shoulder_pad_L", limb("L")["upper_arm"], k.block((.012, .150, .016), .003), GLOW, None, (.268, .066, 1.566), (0, 24, 0))
    for side, s in SIDES:
        b = limb(side)
        bracer(k, side, s, RED, DARK, .495, .708, .015, .016, .010, (.600,))
        k.ring(f"elbow_{side}", b["forearm"], (s * .474, .068, 1.441), .050, .016, .006, (1, 0, 0), count=12,
               bones=(b["forearm"], b["upper_arm"]))
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], RED, [((0, 0, 1.440), (0, 0, -1))], .006, .010, facet=13)
        k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], RED, [((0, .040, 0), (0, 1, 0)), ((0, 0, .635), (0, 0, -1)),
                ((0, 0, .885), (0, -.5, 1)), ((s * .038, 0, 0), (-s, 0, 0))], .015, .016, None, DARK, .013,
                [((0, 0, .760), (0, .25, 1))], 15)
        greave(k, side, RED, DARK, .160, .470, .016, .030, [((0, 0, .240), (0, 0, 1))], .014, .016)
        knee(k, side, s, SHELL, 1.16, .018)
    thigh = limb("R")["thigh"]
    k.add("holster", thigh, k.hull([(-.090, .022, .036, 0, 4), (-.070, .030, .052, 0, 4), (.060, .032, .058, 0, 4),
                                    (.080, .024, .046, 0, 4)], 10), DARK, 36, (-.188, .010, .780), (0, 5, 0))
    k.add("holster_grip", thigh, slab([(-.030, .05), (.020, .05), (.034, .13), (-.008, .14)], .026, .005), RED, None,
          (-.188, .010, .780), (0, 5, 0))
    feet(k)


def rifle_base(names=("rifle_body", "rifle_light_-1", "rifle_light_1", "eye")):
    drop(*names)
    return bpy.data.objects["rifle"]


def scope(k, rifle, y0, y1, z, body=DARK, lens_r=.031):
    """Luneta na dwoch obejmach; soczewka `eye` z przodu."""
    held(k, "rifle_scope", k.api.bm_merge(
        turn(k.lathe([(0, .026), (.006, .030), (.050, .030), (.060, .023), (y0 - y1 - .075, .023), (y0 - y1 - .060, .034),
                      (y0 - y1 - .004, .036), (y0 - y1, .032)], 10), (90, 0, 0), (0, y0, z)),
        *[turn(k.block((.022, .026, .046), .004), loc=(0, y, z - .036)) for y in (y0 - .085, y1 + .100)],
        turn(k.lathe([(0, .013), (.018, .011)], 8), loc=(0, (y0 + y1) / 2, z + .020))), body, rifle)
    held(k, "eye", turn(k.lathe([(0, lens_r), (.006, lens_r * .8), (.010, lens_r * .4)], 10), (90, 0, 0)), GLOW, rifle, (0, y1, z))


def orbis_lead_finish(k, rig, root):
    rifle = rifle_base()
    merge = k.api.bm_merge
    held(k, "rifle_body", merge(
        slab([(.110, .000), (.110, .066), (.040, .086), (-.250, .086), (-.290, .070), (-.290, .012), (-.215, -.004),
              (-.060, -.018), (.030, -.014)], .056, .010),
        slab([(-.300, .020), (-.300, .078), (-.500, .072), (-.530, .056), (-.505, .022)], .050, .010)), RED, rifle)
    held(k, "rifle_dark", merge(
        slab([(.030, .000), (.072, -.100), (.030, -.116), (-.018, -.012)], .036, .008),
        slab([(-.090, -.010), (-.152, -.004), (-.182, -.128), (-.118, -.144)], .034, .007),
        slab([(-.300, .004), (-.300, .024), (-.480, .024), (-.470, .004)], .040, .006),
        slab([(-.350, .008), (-.385, .008), (-.400, -.080), (-.366, -.084)], .028, .006),
        slab([(.060, .084), (.060, .098), (-.480, .094), (-.480, .078)], .024, .004),
        tube_y(.120, .014, 8, -.520, .050), tube_y(.080, .023, 8, -.620, .050, .020, 0, .005)), DARK, rifle)
    held(k, "rifle_stock", merge(
        slab([(.100, .056), (.100, .024), (.210, .010), (.330, -.052), (.362, -.044), (.362, .060), (.330, .070), (.200, .066)],
             .042, .008)), SHELL, rifle)
    held(k, "rifle_line", merge(*[turn(k.block((.008, .090, .012), .002), loc=(x * .027, -.400, .050)) for x in (-1, 1)]), GREEN,
         rifle)
    for x in (-1, 1):
        held(k, f"rifle_light_{x}", k.block((.006, .150, .012), .002), GLOW, rifle, (x * .0295, -.140, .046), None)
    scope(k, rifle, .050, -.240, .140)
    bpy.data.objects["muzzle"].location = (0, -.71, .05)


# --------------------------------------------------------------------------- Dyrektor Orbis

def sleeve(k, name, bone, s, stations, mat, y=.066, z=1.441, sides=12):
    """Rekaw: gladka tuleja wzdluz ramienia [(x, promien)] z lekkim splaszczeniem."""
    bm = turn(k.lathe([(x, q) for x, q in stations], sides), (0, 90, 0))
    for v in bm.verts:
        v.co.y *= 1.06
    if s < 0:
        k.mirror(bm)
    k.add(name, bone, bm, mat, 42, (0, y, z))


def orbis_director(k):
    # Twarz: ciemna, prawa polowa pod biala maska z monoklem, lewa ze szczelina oka.
    face = Hull([(1.570, .060, .082, .000), (1.594, .078, .110, -.006), (1.640, .094, .124, -.002), (1.700, .104, .130, .000),
                 (1.760, .106, .130, .004), (1.800, .100, .120, .010)], 18, 2.1, .008)
    k.add("face", HEAD, face.bm(), DARK, 50)
    k.add("half_mask", HEAD, face.plate(-96, 7, lambda u: 1.576 + .058 * (1 - u) ** 2, lambda u: 1.768 - .010 * u, .014, .006, 9, 4),
          SHELL, 40)
    k.add("mask_nose", HEAD, k.hull([(-.040, .017, .016, 0, 2), (-.028, .021, .026, -.004, 2), (.050, .008, .008, .006, 2)], 8),
          SHELL, 40, (0, -.142, 1.664))
    k.add("mask_seam", HEAD, face.plate(-52, -6, 1.612, 1.619, .017, .004, 4, 1), DARK)
    recenter(k.add("visor", HEAD, face.plate(13, 50, lambda u: 1.690 + .008 * u, lambda u: 1.708 + .016 * u, .010, .004, 5, 1), GLOW, 40))
    k.add("brow_line", HEAD, face.plate(8, 58, lambda u: 1.716 + .014 * u, lambda u: 1.734 + .014 * u, .018, .006, 5, 1), DARK, 40)
    eye = face.at(-27, 1.704, .016)
    aim = (90, 0, -24)
    k.add("monocle_ring", HEAD, k.lathe([(-.010, .034), (.014, .037), (.020, .031), (.014, .026)], 14), DARK, 40, eye, aim)
    recenter(k.add("monocle", HEAD, turn(lens(.026, .012, 12), (0, 0, 0), (0, 0, .010)), GLOW, 40, eye, aim))
    k.hose("monocle_wire", HEAD, [eye + Vector((-.030, .012, -.012)), eye + Vector((-.052, .060, -.046)),
                                  Vector((-.118, .012, 1.660))], .005, DARK, 5, 3)
    k.add("ear_piece", HEAD, turn(k.lathe([(-.010, .026), (.012, .024), (.018, .014)], 8), (0, -90, 0)), DARK, 40, (-.108, .016, 1.676))

    # Fryz: gladka fala uniesiona nad czolem i zaczesana do tylu; boki krotkie i ciemne, biale pasmo z lewej.
    # Przekroje wzdluz glowy (przod = +): bryla lezy na boku, wiec `at` jest obracane do ukladu riga.
    wave = Hull([(-.158, .046, .044, 1.718), (-.128, .090, .080, 1.736), (-.050, .117, .106, 1.772), (.030, .122, .122, 1.824),
                 (.092, .114, .114, 1.872), (.142, .094, .086, 1.906), (.176, .060, .052, 1.920), (.190, .024, .022, 1.920)], 18, 2.3)

    def comb(p):
        return Vector((p.x + .030 * max(0, (p.z + .02) / .20) ** 1.4, -p.z, p.y))
    bm = wave.bm()
    for v in bm.verts:
        v.co = comb(v.co)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    k.add("hair", HEAD, bm, RED, 48)
    k.add("hair_side", HEAD, sheet(lambda u, v: face.at(62 + 236 * u, 1.775 - v * (.150 - .070 * abs(2 * u - 1)), .012 + .004 * v),
                                   10, 2, .016, False, (0, 0, 1.70)), DARK, 48)
    for i, (a, w) in enumerate(((84, .8), (108, 1), (134, 1), (160, 1), (184, 1), (207, 1), (231, 2.1), (258, 1), (280, .8))):
        pts = [comb(wave.at(a, z, .001)) for z in (-.126, -.050, .030, .092, .142, .176, .188)]
        k.hose(f"hair_line_{i}", HEAD, pts, [w * q for q in (.003, .006, .008, .008, .007, .005, .002)], SHELL if w > 2 else DARK, 4, 1)

    # Plaszcz: dopasowany tulow, biale ostre klapy, ciemna koszula z zielonym krawatem swiatla.
    k.shell("coat_chest", SHOULDERS, CHEST, RED, [((0, 0, 1.205), (0, 0, -1)), ((0, 0, 1.512), (0, 0, 1))], .012, .012, facet=12,
            smooth=46)
    k.shell("coat_waist", (RIBS, BELLY, HIPS), BELLY, RED, [((0, 0, 1.030), (0, 0, -1)), ((0, 0, 1.225), (0, 0, 1))], .012, .012,
            facet=12, smooth=46)
    front = k.api.bm_merge(sheet(lambda u, v: k.ray(((2 * u - 1) * (.070 * (1 - v) + .012), 0, 1.468 - .290 * v), (0, -1, 0), TORSO)[0]
                                 + Vector((0, -.028, 0)), 4, 5, .014, False, (0, .2, 1.35)))
    k.add("shirt", CHEST, front, DARK, 50)
    k.strap("tie", CHEST, [(0, -.2, 1.452), (0, -.2, 1.36), (0, -.2, 1.225)], .020, .008, .030, GREEN, TORSO, .05)
    edges = ((0, .096), (.16, .150), (.24, .168), (.27, .140), (.55, .108), (1, .030))

    def outer(v):
        i = next(i for i in range(len(edges) - 1) if v <= edges[i + 1][0] + 1e-9)
        (a, p), (b, q) = edges[i], edges[i + 1]
        return p + (q - p) * (v - a) / (b - a)
    for side, s in SIDES:
        rows = (0, .16, .24, .27, .42, .60, .80, 1)

        def lapel(u, v, s=s):
            v = rows[round(v * (len(rows) - 1))]
            inner = .062 * (1 - v) + .004
            x = s * (inner + (outer(v) - inner) * u)
            hit, _ = k.ray((x, 0, 1.506 - .335 * v), (0, -1, 0), TORSO)
            return hit + Vector((0, -.036 - .010 * math.sin(math.pi * u), 0))
        k.add(f"lapel_{side}", CHEST, sheet(lapel, 3, len(rows) - 1, .010, False, (0, .2, 1.35)), SHELL, 45)
    for i, (x, z) in enumerate(((.052, 1.135), (.052, 1.082), (-.052, 1.135), (-.052, 1.082))):
        p, n = k.surface((x, -.2, z), TORSO)
        k.add(f"button_{i}", BELLY, k.lathe([(-.004, .013), (.006, .013), (.010, .008)], 8), SHELL, 40, p + n * .026, (90, 0, 0))
    k.ring("belt", HIPS, (0, 0, 1.036), .036, .012, .026, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.052, .018, .044), .008), GREEN, (0, 0, 1.036), 0, .036, (HIPS, BELLY))

    # Postawiony kolnierz (bialy brzeg) i cienka obroza `collar`, ktora zapala sie w walce.
    def stand(u, v):
        a = math.radians(-138 + 276 * u)
        q = .104 + .040 * v ** 1.4
        return q * 1.12 * math.sin(a), .014 + q * math.cos(a), 1.486 + v * (.105 + .030 * math.cos(a))
    k.add("collar_high", CHEST, sheet(stand, 12, 2, .012, True, (0, .014, 1.55), .10), (RED, SHELL), 40)
    k.ring("collar_shirt", NECK, (0, .02, 1.520), .064, .012, .008, bones=COLLAR, tilt=(14, 0, 0), count=14)
    k.ring("collar", NECK, (0, .015, 1.548), .012, .010, .018, mat=GLOW, bones=COLLAR, tilt=(10, 0, 0), count=12)

    # Poly do lydek: szerokie, ciezkie faldy, biala lamowka.
    for side, s in SIDES:
        k.coat(f"coat_front_{side}", side, 9, 92, 1.045, .70, (.176, .162), (.095, .085), 1.5, .020, lambda u: .06 * u,
               RED, DARK, (True, False), 8, 7, seed=2)
        k.coat(f"coat_back_{side}", side, 90, 177, 1.045, .78, (.176, .162), (.100, .145), 2.0, .026, lambda u: .05 * u,
               RED, DARK, (False, True), 8, 7, seed=4)
        k.coat(f"coat_piping_{side}", side, 19, 22.5, 1.040, .655, (.180, .166), (.095, .085), .2, .001, None, GREEN, None,
               cols=1, rows=6, seed=2)
        b = limb(side)

        # Barki-pagody: ostra, uniesiona krawedz poza ramieniem.
        def pagoda(u, v, s=s):
            a = math.radians(-84 + 110 * u)
            q = .078 + .016 * v
            return s * (.142 + .162 * v), .062 + q * 1.12 * math.sin(a), 1.446 + q * math.cos(a) * (.92 + .10 * v) + .034 * v ** 3
        k.add(f"epaulette_{side}", b["upper_arm"], sheet(pagoda, 7, 3, .014, True, (s * .2, .062, 1.40), .10), (RED, SHELL), 42)
        sleeve(k, f"sleeve_{side}", b["upper_arm"], s, [(.235, .066), (.270, .076), (.380, .070), (.462, .066), (.474, .050)], RED)
        sleeve(k, f"sleeve_low_{side}", b["forearm"], s, [(.458, .050), (.470, .066), (.600, .064), (.668, .070), (.672, .050)], RED)
        sleeve(k, f"cuff_{side}", b["forearm"], s, [(.640, .066), (.646, .080), (.716, .086), (.722, .062)], DARK)
        around(k, f"cuff_line_{side}", b["forearm"], .076, .092, .012, s * .700, SHELL, 12, 0)
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], DARK, [((0, 0, 1.436), (0, 0, -1))], .004, .008, facet=14)
        greave(k, side, DARK, RED, .150, .440, .010, .050)
        k.shell(f"calf_{side}", (b["shin"],), b["shin"], DARK, [((0, .040, 0), (0, -1, 0)), ((0, 0, .150), (0, 0, -1)),
                ((0, 0, .430), (0, 0, 1))], .009, .010, facet=14)
    k.add("shoulder_pad_L", limb("L")["upper_arm"], k.block((.014, .120, .014), .003), GLOW, None, (.300, .062, 1.572), (0, 12, 0))

    # Peleryna z lewego barku: spieta na lopatce, przerzucona przez ramie, siega uda i zostawia prawy bok wolny.
    rows_, weights = [], []
    n = 11
    levels = (0, .10, .28, .48, .68, .86, .955, 1)
    for t in levels:
        row, wrow = [], []
        for c in range(n):
            u = c / (n - 1)
            fold = .020 * min(1, t * 1.6) * math.cos(TAU3 * u + 1.2)
            x = -.070 + (.345 + .060 * t) * u ** .92
            y = .182 + .090 * min(1, t * 1.5) + fold - (.128 - .020 * t) * u ** 2.6
            y += .060 * min(1, t / .1) * math.exp(-(t / .34) ** 2) * math.sin(math.pi * u ** .8)  # luz na bark przy celowaniu
            z = 1.512 + .026 * math.sin(math.pi * min(1, u * .8)) - t * (.560 + .200 * u)
            row.append((x, y, z))
            spine = max(0, min(1, (z - 1.04) / .24))
            wrow.append({CHEST: spine, HIPS: 1 - spine})
        rows_.append(row)
        weights.append(wrow)
    k._skin_grid("half_cape", rows_, weights, (DARK, RED), lambda r, c: r == len(levels) - 2 or c in (0, n - 2), True)
    k.strap("cape_cord", CHEST, [(-.060, .20, 1.490), (-.110, .10, 1.530), (-.112, -.04, 1.515), (-.086, -.16, 1.425)], .018, .010,
            .030, SHELL, TORSO, .05)
    k.add("cape_clasp", CHEST, k.lathe([(-.016, .032), (.010, .032), (.016, .022)], 8), SHELL, 40, (-.056, .214, 1.480), (-80, 0, 0))
    k.add("cape_clasp_light", CHEST, lens(.015, .008, 8), GREEN, 40, (-.056, .230, 1.483), (-80, 0, 0))
    feet(k, RED)


TAU3 = math.tau * 2.5


def orbis_director_finish(k, rig, root):
    rifle = rifle_base()
    merge = k.api.bm_merge
    # Karabin wykonawczy: biala kolba z wycieciem, smukly czerwony korpus, dluga lufa z zielonymi pierscieniami.
    held(k, "rifle_body", merge(
        slab([(.095, .006), (.105, .060), (.020, .084), (-.210, .084), (-.275, .068), (-.275, .018), (-.180, .000), (-.050, -.018)],
             .050, .011),
        slab([(-.265, .024), (-.265, .070), (-.430, .066), (-.460, .050), (-.430, .030)], .040, .010)), RED, rifle)
    held(k, "rifle_stock", merge(
        slab([(.092, .058), (.092, .022), (.180, .020), (.205, .030), (.310, .030), (.318, .058), (.240, .070), (.160, .068)], .036, .009),
        slab([(.300, .062), (.306, -.066), (.338, -.074), (.358, -.060), (.352, .060), (.336, .072)], .040, .009),
        slab([(.170, .024), (.196, .024), (.310, -.036), (.310, -.062)], .026, .006),
        slab([(-.030, -.008), (.014, -.096), (.054, -.090), (.058, -.070), (.036, .002)], .034, .009)), SHELL, rifle)
    held(k, "rifle_dark", merge(
        slab([(-.085, -.010), (-.142, -.004), (-.158, -.092), (-.104, -.102)], .032, .007),
        slab([(.050, .082), (.050, .094), (-.250, .094), (-.250, .080)], .022, .003),
        tube_y(.240, .015, 8, -.430, .050, .013), tube_y(.055, .022, 8, -.650, .050, .017, 0, .005)), DARK, rifle)
    held(k, "rifle_line", merge(*[tube_y(.014, .021, 8, y, .050) for y in (-.500, -.545, -.590)]), GREEN, rifle)
    for x in (-1, 1):
        held(k, f"rifle_light_{x}", k.block((.006, .170, .010), .002), GLOW, rifle, (x * .0265, -.110, .044), None)
    scope(k, rifle, .040, -.240, .138)
    bpy.data.objects["muzzle"].location = (0, -.71, .05)


# --------------------------------------------------------------------------- Matka roju

class Flesh(Hull):
    """Organiczna bryla: przekroje (z, rx, ry, cy, cx) z guzami szumu i wybrzuszeniami w zadanych miejscach."""

    def __init__(self, sections, count=18, bump=.018, freq=7.0, seed=0, lobes=()):
        super().__init__(sections, count, 2.0)
        self.bump, self.freq, self.seed, self.lobes = bump, freq, Vector((seed * 3.7, seed * 1.9, seed)), lobes

    def raw(self, deg, z):
        s = self.sections
        z = min(max(z, s[0][0]), s[-1][0])
        i = next(i for i in range(len(s) - 1) if z <= s[i + 1][0] + 1e-9)
        t = (z - s[i][0]) / (s[i + 1][0] - s[i][0])
        rx, ry, cy, cx = (s[i][j] + (s[i + 1][j] - s[i][j]) * t for j in (1, 2, 3, 4))
        a = math.radians(deg)
        d = Vector((math.sin(a), -math.cos(a), 0))
        p = Vector((cx + rx * d.x, cy + ry * d.y, z))
        push = self.bump * noise.noise(p * self.freq + self.seed)
        for lobe_deg, lobe_z, wide, high, out in self.lobes:
            gap = (deg - lobe_deg + 180) % 360 - 180
            push += out * math.exp(-(gap / wide) ** 2 - ((z - lobe_z) / high) ** 2)
        return p + d * push

    def bm(self):
        bm = bmesh.new()
        rings = [[bm.verts.new(self.raw(360 * i / self.count, s[0])) for i in range(self.count)] for s in self.sections]
        for a, b in zip(rings, rings[1:]):
            for i in range(self.count):
                j = (i + 1) % self.count
                bm.faces.new((a[i], a[j], b[j], b[i]))
        for ring in (rings[0], rings[-1]):
            bm.faces.new(ring)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def band(self, path, width, thick, lift):
        """Pas lezacy na ciele: `path` to [(kat, z)]."""
        pts = [self.at(a, z, lift) for a, z in path]
        frames = []
        for i, p in enumerate(pts):
            n = (self.at(path[i][0], path[i][1], lift + .05) - p).normalized()
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            frames.append((p, t.cross(n).normalized(), n, 1))
        return sweep(frames, bar(width, thick, .003))


def gnarl(bm, amp, freq=9.0, seed=0.0):
    """Nieregularna skora: przesuniecie wierzcholkow wzdluz normalnych szumem."""
    bm.normal_update()
    moves = [(v, v.normal * amp * noise.noise(v.co * freq + Vector((seed, seed * 2.3, seed * .7)))) for v in bm.verts]
    for v, d in moves:
        v.co += d
    return bm


def pod(k, i, bone, base, aim, r, length, mat, spin=0.0, petals=3):
    """Kokon: swiecace jajo w rozchylonej lusce z platow, przyrosniete korzeniami do ciala."""
    m = Vector(aim).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    m.translation = Vector(base)
    prof = ((0, .42), (.14, .78), (.38, 1.0), (.62, .92), (.84, .60), (1.0, .16))

    def radius(v):
        j = next(j for j in range(len(prof) - 1) if v <= prof[j + 1][0] + 1e-9)
        (a, p), (b, q) = prof[j], prof[j + 1]
        return r * (p + (q - p) * (v - a) / (b - a))
    core = Kit.lathe([(length * v, q * r * .93) for v, q in prof], 9)
    core.transform(m)
    k.add(f"cocoon_{i}", bone, core, mat, 60)
    husk = []
    for j in range(petals):
        mid = math.radians(spin + 360 * j / petals)

        def scale(u, v, mid=mid, j=j):
            v = v * (.86 + .08 * (j % 2))
            half = math.radians(180 / petals) * (.92 - .62 * v ** 1.6)
            a = mid + (2 * u - 1) * half
            q = radius(v) + .006 + .030 * v ** 5
            return q * math.cos(a), q * math.sin(a), length * v - .004
        husk.append(sheet(scale, 2, 4, .010, False, (0, 0, length * .4)))
    husk = k.api.bm_merge(*husk)
    husk.transform(m)
    k.add(f"cocoon_husk_{i}", bone, husk, RED if i % 2 else DARK, 50)
    roots = [Kit.lathe([(-.050, r * .70), (-.004, r * .66), (length * .10, r * .80), (length * .16, r * .74)], 7)]
    for j in range(3):
        a = math.radians(spin + 60 + 120 * j)
        c, d = math.cos(a), math.sin(a)
        roots.append(Kit.tube([(c * r * .5, d * r * .5, length * .10), (c * r * 1.05, d * r * 1.05, -.012),
                               (c * r * 1.75, d * r * 1.75, -.055)], [r * .23, r * .18, r * .05], 4, 2))
    roots = k.api.bm_merge(*roots)
    roots.transform(m)
    k.add(f"cocoon_stalk_{i}", bone, roots, DARK if i % 2 else RED, 60)


def brood_mother(k):
    merge = k.api.bm_merge
    # Brzuch: asymetryczny, zwisajacy, z wybrzuszeniem po lewej.
    belly = Flesh([(.735, .100, .100, -.050, .010), (.765, .200, .190, -.060, .015), (.825, .292, .282, -.080, .020),
                   (.905, .340, .342, -.098, .024), (.995, .356, .362, -.104, .024), (1.085, .338, .340, -.090, .018),
                   (1.165, .300, .290, -.062, .010), (1.245, .250, .232, -.030, .000), (1.320, .195, .170, .000, .000)], 20, .030, 6.5, 1,
                  ((62, .93, 34, .10, .040), (-38, 1.10, 30, .08, .030), (-80, .86, 30, .07, .022)))
    k.add("belly", HIPS, belly.bm(), RED, 70)
    chest = Flesh([(1.165, .150, .130, -.010, 0), (1.235, .222, .180, -.018, 0), (1.325, .250, .196, -.010, 0),
                   (1.415, .240, .180, .000, .004), (1.495, .190, .146, .010, .008), (1.550, .110, .096, .012, .008)], 16, .020, 8, 2,
                  ((34, 1.34, 26, .07, .022), (-30, 1.38, 24, .06, .012)))
    k.add("chest_mass", CHEST, chest.bm(), RED, 70)
    hump = Flesh([(1.070, .100, .060, .150, .000), (1.130, .192, .130, .155, .008), (1.240, .262, .186, .148, .018),
                  (1.350, .300, .214, .138, .028), (1.455, .292, .206, .130, .038), (1.545, .236, .172, .128, .044),
                  (1.612, .156, .124, .126, .044), (1.650, .070, .066, .120, .040)], 16, .034, 6, 3,
                 ((140, 1.42, 40, .10, .030), (-150, 1.26, 36, .09, .026)))
    k.add("hump", CHEST, hump.bm(), DARK, 70)

    # Zebra przebijajace skore: rozne dlugosci, prawa strona krotsza i polamana.
    ribs = []
    for s, i, tip in ((1, 0, 40), (1, 1, 30), (1, 2, 34), (1, 3, 58), (-1, 0, 46), (-1, 1, 62), (-1, 2, 44)):
        pts, n = [], 8
        for j in range(n):
            t = j / (n - 1)
            z = 1.190 - .078 * i + .034 * math.sin(math.pi * t) - .070 * t
            pts.append(belly.at(s * (178 + (tip - 178) * t), z, .011))
        pts[-1] = belly.at(s * (tip - 3), 1.120 - .078 * i, .036)  # koniec odstaje od blony
        ribs.append(Kit.tube(pts, [.020, .023, .022, .021, .020, .017, .013, .004], 5, 1))
    k.add("ribs", HIPS, merge(*ribs), SHELL, 60)
    knobs = [Kit.tube([belly.at(181, z, .010) for z in (1.250, 1.160, 1.060, .960, .870, .800)], [.034, .036, .034, .030, .022, .010], 6, 1)]
    for i in range(5):
        z = 1.205 - .078 * i
        knobs.append(Kit.tube([belly.at(181, z, .020), belly.at(181, z - .030, .072 - .006 * i)], [.024, .004], 5, 1))
    k.add("belly_spine", HIPS, merge(*knobs), DARK, 50)
    # Okno blony: swiecacy plyn, warga dookola i zwiniety zarodek w srodku.
    def ring_path(a0, a1, z0, z1, n, wob, seed):
        out = []
        for j in range(n):
            t = math.tau * j / n
            q = 1 + wob * noise.noise(Vector((math.cos(t) * 1.7, math.sin(t) * 1.7, seed)))
            out.append(((a0 + a1) / 2 + (a1 - a0) / 2 * math.cos(t) * q, (z0 + z1) / 2 + (z1 - z0) / 2 * math.sin(t) * q))
        return out

    def window(name, path, mat, lip):
        bm = bmesh.new()
        ca, cz = sum(p[0] for p in path) / len(path), sum(p[1] for p in path) / len(path)
        c = bm.verts.new(belly.at(ca, cz, .026))
        mid = [bm.verts.new(belly.at(ca + (a - ca) * .62, cz + (z - cz) * .62, .020)) for a, z in path]
        rim = [bm.verts.new(belly.at(a, z, .002)) for a, z in path]
        for j in range(len(path)):
            q = (j + 1) % len(path)
            bm.faces.new((c, mid[j], mid[q]))
            bm.faces.new((mid[j], rim[j], rim[q], mid[q]))
        bm.normal_update()
        if sum(f.normal.dot(f.calc_center_median() - Vector((0, -.1, cz))) for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        k.add(name, HIPS, bm, mat, 80)
        loop = [belly.at(a, z, .010) for a, z in path]
        k.hose(f"{name}_lip", HIPS, loop + loop[:2], [lip * (.8 + .4 * ((j * 7) % 5) / 4) for j in range(len(loop) + 2)], DARK, 5, 1)
    window("belly_ridge", ring_path(-34, 26, .845, 1.045, 12, .35, 1.0), AMBER, .017)
    window("belly_sac", ring_path(66, 104, .930, 1.060, 9, .30, 5.0), GREEN, .013)
    curl = [(8, .900), (-8, .880), (-20, .915), (-21, .965), (-8, .995), (4, .975), (3, .945)]
    k.hose("embryo", HIPS, [belly.at(a, z, .030) for a, z in curl], [.004, .012, .018, .022, .026, .024, .014], DARK, 5, 2)
    # Zyly rozchodzace sie od okna.
    veins = [((-36, .93), (-56, .90), (-78, .94), (-104, .90)), ((-22, 1.045), (-34, 1.11), (-30, 1.17), (-44, 1.23)),
             ((26, .90), (44, .84), (66, .85), (92, .81)), ((10, 1.05), (22, 1.12), (16, 1.18), (28, 1.24)),
             ((-10, .845), (-16, .80), (-40, .78), (-62, .80))]
    k.add("veins", HIPS, merge(*[Kit.tube([belly.at(a, z, .003) for a, z in v], [.013, .011, .008, .003], 4, 1) for v in veins]),
          DARK, 60)

    # Kokony na grzbiecie, barku i biodrze.
    for i, (body, bone, deg, z, up, size, length, mat, spin) in enumerate((
            (hump, CHEST, 128, 1.520, .95, .098, .300, AMBER, 10), (hump, CHEST, -140, 1.500, .80, .082, .240, GREEN, 50),
            (hump, CHEST, 176, 1.420, .35, .104, .250, GREEN, 80), (hump, CHEST, 142, 1.240, -.05, .078, .190, AMBER, 20),
            (hump, CHEST, -146, 1.250, .05, .090, .215, AMBER, 70), (belly, HIPS, -112, 1.010, .30, .074, .180, GREEN, 40))):
        base = body.at(deg, z, -.012)
        out = body.at(deg, z, .1) - base
        pod(k, i, bone, base, Vector((out.x, out.y, out.length * up)), size, length, mat, spin)

    # Glowa: krzywa, wtopiona w garb; osiem oczu roznej wielkosci, rozdarta paszcza z zuwaczkami.
    skull = Flesh([(1.545, .078, .086, -.004, .000), (1.585, .106, .122, -.016, .004), (1.645, .122, .142, -.020, .010),
                   (1.710, .127, .140, -.012, .018), (1.775, .120, .126, .002, .030), (1.832, .092, .096, .014, .044),
                   (1.872, .044, .048, .020, .054)], 16, .022, 11, 4, ((52, 1.76, 30, .05, .026), (-34, 1.66, 24, .04, .012)))
    k.add("head_lump", HEAD, skull.bm(), RED, 70)
    eyes, sockets, pupils = [], [], []
    for deg, z, q in ((-31, 1.716, .030), (-9, 1.752, .017), (13, 1.708, .023), (38, 1.752, .036), (64, 1.704, .017),
                      (20, 1.800, .016), (47, 1.822, .013), (-52, 1.772, .015)):
        p = skull.at(deg, z)
        m = (skull.at(deg, z, .1) - p).to_track_quat("Z", "Y").to_matrix().to_4x4()
        m.translation = p
        for bag, bm in ((eyes, Kit.lathe([(0, q), (q * .42, q * .88), (q * .78, q * .40)], 8 if q > .02 else 6)),
                        (sockets, Kit.lathe([(-.012, q * 1.42), (q * .30, q * 1.10)], 8 if q > .02 else 6)),
                        (pupils, turn(Kit.block((q * .22, q * 1.10, q * .30), 0), loc=(0, 0, q * .78)))):
            bm.transform(m)
            bag.append(bm)
    k.add("eye_sockets", HEAD, merge(*sockets), DARK, 50)
    recenter(k.add("visor", HEAD, merge(*eyes), AMBER, 60))
    k.add("pupils", HEAD, merge(*pupils), DARK)
    k.add("maw", HEAD, skull.plate(-40, 34, lambda u: 1.566 + .030 * abs(2 * u - 1) ** 2, lambda u: 1.656 - .034 * abs(2 * u - 1) ** 1.5,
                                   .008, .006, 8, 1), DARK, 50)
    k.add("maw_light", HEAD, skull.plate(-24, 19, lambda u: 1.590 + .018 * abs(2 * u - 1), lambda u: 1.634 - .018 * abs(2 * u - 1),
                                         .012, .004, 4, 1), GLOW, 50)
    teeth = []
    for deg, z0, z1, q in ((-30, 1.640, 1.600, .010), (-18, 1.654, 1.606, .012), (-4, 1.656, 1.616, .009), (9, 1.654, 1.602, .012),
                           (22, 1.644, 1.604, .010), (-24, 1.572, 1.606, .010), (-9, 1.566, 1.600, .011), (6, 1.566, 1.604, .009),
                           (17, 1.570, 1.602, .010)):
        teeth.append(Kit.tube([skull.at(deg, z0, .008), skull.at(deg, z1, .026)], [q, .001], 4, 1))
    for s in (-1, 1):  # zuwaczki
        teeth.append(Kit.tube([skull.at(s * 56, 1.610, -.010), skull.at(s * 54, 1.594, .050), skull.at(s * 28, 1.572, .076),
                               skull.at(s * 10, 1.580, .056)], [.024, .020, .013, .002], 5, 2))
    k.add("teeth", HEAD, merge(*teeth), SHELL, 50)

    # Resztki uprzezy laboratoryjnej: peknieta obroza, pasy z klamrami, urwane przewody z plynem.
    ring = turn(hoop(.196, .222, .060, 62, 292, 11, 0), (90, 0, 0))
    k.add("lab_collar", CHEST, ring, SHELL, 40, (.004, .020, 1.512), (12, 6, 0))
    k.add("lab_lock", CHEST, k.block((.070, .040, .078), .010), DARK, None, (.030, -.200, 1.462), (12, 6, -8))
    k.add("lab_lamp", CHEST, k.block((.034, .012, .018), .003), GREEN, None, (.030, -.222, 1.470), (12, 6, -8))
    k.add("lab_straps", CHEST, merge(chest.band([(-14, 1.470), (-24, 1.400), (-36, 1.320), (-52, 1.240)], .038, .012, .008),
                                     chest.band([(30, 1.460), (40, 1.390), (47, 1.330)], .038, .012, .008)), DARK, 40)
    k.add("lab_belt", HIPS, belly.band([(a, 1.115 - .0004 * (a - 40)) for a in range(-132, -50, 16)]
                                       + [(a, 1.150 - .0002 * a) for a in range(-52, 60, 16)], .040, .012, .010), DARK, 40)
    k.add("lab_buckle", HIPS, turn(k.block((.072, .024, .062), .008), (0, 0, -10), belly.at(-24, 1.152, .020)), SHELL)
    end = belly.at(44, 1.140, .014)
    k.hose("lab_strap_torn", HIPS, [end, belly.at(52, 1.120, .034), belly.at(55, 1.050, .046), belly.at(50, .990, .040)],
           [.014, .016, .013, .005], DARK, 4, 2)
    k.hose("lab_tube_0", CHEST, [(.055, -.215, 1.455), (.160, -.235, 1.400), (.262, -.120, 1.420), (.270, .060, 1.520)], .010, GREEN, 5, 3)
    k.hose("lab_tube_1", CHEST, [(.000, -.212, 1.440), (-.070, -.250, 1.350), (-.050, -.262, 1.270), (-.082, -.268, 1.215)],
           [.010, .010, .009, .008], DARK, 5, 3)

    # Konczyny: lewa reka spuchnieta z pecherzami, prawa chudsza w laboratoryjnej obejmie.
    def limb_flesh(name, bone, pts, radii, mat, seed, sides=10):
        k.add(name, bone, gnarl(Kit.tube(pts, radii, sides, 2), .022, 10, seed), mat, 70)
    al, ar = limb("L"), limb("R")
    limb_flesh("arm_mass", al["upper_arm"], [(.140, .066, 1.450), (.240, .062, 1.452), (.350, .066, 1.440), (.470, .066, 1.441)],
               [.110, .134, .112, .078], DARK, 1)
    limb_flesh("fore_mass", al["forearm"], [(.450, .066, 1.441), (.530, .062, 1.436), (.630, .064, 1.438), (.735, .060, 1.445)],
               [.078, .116, .102, .058], RED, 2)
    limb_flesh("arm_thin", ar["upper_arm"], [(-.140, .066, 1.450), (-.250, .066, 1.448), (-.360, .066, 1.440), (-.470, .066, 1.441)],
               [.096, .104, .078, .064], DARK, 3)
    limb_flesh("fore_thin", ar["forearm"], [(-.450, .066, 1.441), (-.560, .066, 1.440), (-.650, .066, 1.441), (-.730, .062, 1.444)],
               [.066, .078, .066, .052], RED, 4)
    around(k, "lab_cuff", ar["forearm"], .070, .096, .056, -.640, SHELL, 12, .007)
    blisters = []
    for x, y, z, q in ((.560, -.030, 1.470, .034), (.610, .000, 1.520, .026), (.520, .030, 1.548, .022), (.640, -.020, 1.420, .020)):
        d = Vector((0, y - .064, z - 1.437)).normalized()
        bm = Kit.lathe([(-.010, q * 1.05), (q * .45, q * .86), (q * .80, q * .40)], 8)
        m = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        m.translation = Vector((x, .064, 1.437)) + d * .096
        bm.transform(m)
        blisters.append(bm)
    k.add("blisters", al["forearm"], merge(*blisters), AMBER, 60)
    for side, s in SIDES:
        b = limb(side)
        k.shell(f"hand_skin_{side}", (b["hand"],), b["hand"], DARK, [((0, 0, 1.436), (0, 0, -1))], .006, .010, facet=12)
        for i, (y, reach) in enumerate(((.010, .17), (.045, .20), (.082, .17))):
            if side == "R":
                break
            k.hose(f"claw_{i}", b["hand"], [(s * .840, y, 1.462), (s * .930, y - .004, 1.474), (s * (.800 + reach), y - .010, 1.440)],
                   [.017, .013, .001], SHELL, 5, 2)
        cx = s * .092
        limb_flesh(f"thigh_swell_{side}", b["thigh"], [(cx * 1.05, .010, .930), (cx * 1.12, -.004, .800), (cx * 1.06, -.010, .680),
                   (cx, -.004, .560)], [.104, .118, .100, .078], DARK, 5)
        limb_flesh(f"shin_swell_{side}", b["shin"], [(cx, -.004, .590), (cx * 1.06, .020, .440), (cx * 1.02, .036, .290), (cx, .036, .115)],
                   [.080, .104, .086, .056], RED, 6)
        k.add(f"shin_veins_{side}", b["shin"], merge(
            Kit.tube([(cx + s * .030, -.078, .520), (cx + s * .050, -.066, .420), (cx + s * .010, -.052, .330), (cx + s * .028, -.028, .220)],
                     [.012, .014, .011, .003], 5, 1),
            Kit.tube([(cx + s * .050, -.066, .420), (cx + s * .094, -.020, .360), (cx + s * .088, .030, .280)], [.012, .010, .003], 5, 1)),
              DARK, 60)
        # Plyta kostna na kolanie z ostroga.
        k.add(f"knee_bone_{side}", b["shin"], merge(
            k.hull([(-.070, .020, .016, .014, 2), (-.030, .046, .036, 0, 2), (.020, .052, .040, 0, 2), (.064, .024, .018, .012, 2)], 9, front=.012),
            Kit.tube([(0, -.030, .020), (0, -.082, .044), (0, -.104, .098)], [.024, .015, .001], 5, 1)), SHELL, 40, (cx, -.062, .545))
        both = (b["foot"], b["toe"])
        k.shell(f"boot_{side}", both, b["foot"], DARK, [((0, 0, .112), (0, 0, 1))], .012, .012, facet=10)
        for i, dx in enumerate((-.036, .002, .040)):
            k.hose(f"toe_claw_{i}_{side}", b["toe"], [(cx + dx * .9, -.140, .040), (cx + dx * 1.15, -.205, .046), (cx + dx * 1.3, -.262, .012)],
                   [.019, .014, .001], SHELL, 5, 2)


def brood_mother_finish(k, rig, root):
    drop("baton_shaft", "baton_coil", "baton_tip")
    baton = bpy.data.objects["baton"]
    merge = k.api.bm_merge
    # Kostna maczuga wyrastajaca z dloni: sciegna, kolce i swiecacy gruczol na koncu.
    held(k, "baton_shaft", merge(
        gnarl(Kit.tube([(0, .110, .004), (0, .020, 0), (.006, -.150, .012), (-.004, -.320, -.006), (0, -.460, 0)],
                       [.018, .042, .030, .034, .056], 8, 2), .014, 14, 3),
        Kit.tube([(.030, .040, .010), (.036, -.100, .034), (-.020, -.240, .036), (-.034, -.400, .010)], [.010, .012, .012, .010], 5, 2)),
         DARK, baton, smooth=70)
    spikes = []
    for i in range(6):
        a = math.tau * i / 6 + .4
        c, d = math.cos(a), math.sin(a)
        y, reach = (-.400, .118) if i % 2 else (-.470, .096)
        spikes.append(Kit.tube([(c * .030, y, d * .030), (c * reach * .75, y - .024, d * reach * .75), (c * reach, y - .078, d * reach)],
                               [.022, .015, .001], 5, 1))
    held(k, "baton_coil", merge(*spikes), SHELL, baton, smooth=60)
    held(k, "baton_tip", turn(Kit.lathe([(-.070, .034), (-.030, .050), (.020, .046), (.062, .026), (.086, .004)], 9), (90, 0, 0)), GLOW,
         baton, (0, -.565, 0), 60)


DRESS = {"warden": warden, "caller": caller, "jammer": jammer, "orbis_lead": orbis_lead, "orbis_director": orbis_director,
         "broodMother": brood_mother}
FINISH = {"warden": warden_finish, "caller": caller_finish, "jammer": jammer_finish, "orbis_lead": orbis_lead_finish,
          "orbis_director": orbis_director_finish, "broodMother": brood_mother_finish}
