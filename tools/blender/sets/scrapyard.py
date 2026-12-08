"""Złomowisko Kurogane Arms (boss2). Metry glTF, Y w górę, przód +Z, początek w środku podstawy.

    "D:/Blender/blender.exe" -b --factory-startup --python-exit-code 1 --python tools/blender/sets/scrapyard.py
        -- [--only junk_bale_a,junk_car_stack] [--no-preview] [--views KATALOG]
    node tools/levels/mapModelBounds.mjs

Geometria powstaje w układzie glTF jako lekka siatka (`Geo`), deformowana funkcjami (zgniecenie prasą,
wgniecenia, szum blachy), a dopiero na końcu trafia do Blendera: jeden obiekt na materiał `mat_*`.
Barwy podglądu są tylko przybliżeniem; gra dobiera wygląd po nazwie materiału. Bez czerwieni, cyanu
i magenty. Modele i materiały własne, bez zewnętrznych zasobów.
"""
from __future__ import annotations

import argparse
import json
import math
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build_assets as ba  # noqa: E402
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

REPO = Path(ba.ROOT)

RUST, METAL, TRIM = "mat_rust", "mat_metal", "mat_trim"
MACHINE, CABLE, RUBBER = "mat_machine", "mat_cable", "mat_rubber"
GLASS, HAZARD, HIVIS = "mat_glass", "mat_hazard", "mat_hivis"
AMBER, LIGHT = "mat_neon_amber", "mat_light_white"
OLIVE, NAVY, OCHRE = "mat_paint", "mat_lacquer", "mat_container_ochre"
C_OLIVE, C_NAVY, GRAPHITE = "mat_container_olive", "mat_container_navy", "mat_container_graphite"
CRANE, PLATE, GRATING = "mat_crane_paint", "mat_junk_rust_plate", "mat_steel_grating"

# sRGB podglądu (Workbench); emisja tylko dla świateł.
COLORS = {
    RUST: ("6e4b34", None), METAL: ("737c88", None), TRIM: ("343b48", None),
    MACHINE: ("5c6578", None), CABLE: ("15181f", None), RUBBER: ("1e2024", None),
    GLASS: ("1d2638", None), HAZARD: ("d8951c", None), HIVIS: ("b98226", None),
    AMBER: ("ffae1a", 3.0), LIGHT: ("fff1d6", 3.0),
    OLIVE: ("4b5a3e", None), NAVY: ("2c3766", None), OCHRE: ("a2792c", None),
    C_OLIVE: ("566040", None), C_NAVY: ("2a3b60", None), GRAPHITE: ("3a3f48", None),
    CRANE: ("b9862a", None), PLATE: ("6f4f39", None), GRATING: ("4a505a", None),
}
PAINTS = (OLIVE, NAVY, OCHRE)


def palette():
    for key, (hex_color, emission) in COLORS.items():
        rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        linear = tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb)
        ba.PALETTE[key] = ((*linear, 1), emission)


# --------------------------------------------------------------------------- lekka siatka w układzie glTF

V = Vector


class Geo:
    """Wierzchołki (glTF), ściany (indeksy, CCW na zewnątrz), materiał i gładkość na ścianę."""

    def __init__(self):
        self.v, self.f, self.m, self.s = [], [], [], []

    def add(self, other):
        off = len(self.v)
        self.v += [p.copy() for p in other.v]
        self.f += [tuple(i + off for i in face) for face in other.f]
        self.m += other.m
        self.s += other.s
        return self

    def copy(self):
        return Geo().add(self)

    def xf(self, matrix):
        self.v = [matrix @ p for p in self.v]
        if matrix.to_3x3().determinant() < 0:
            self.f = [tuple(reversed(face)) for face in self.f]
        return self

    def at(self, x=0.0, y=0.0, z=0.0):
        return self.xf(Matrix.Translation((x, y, z)))

    def deform(self, fn):
        self.v = [V(fn(p.copy())) for p in self.v]
        return self

    def center(self, i):
        face = self.f[i]
        return sum((self.v[k] for k in face), V()) / len(face)

    def normal(self, i):
        face = self.f[i]
        n = V()
        for a, b in zip(face, face[1:] + face[:1]):
            p, q = self.v[a], self.v[b]
            n += V(((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)))
        return n.normalized() if n.length > 1e-9 else V((0, 1, 0))

    def paint(self, fn):
        """fn(środek, normalna, materiał) -> materiał; ocenia pozycję w chwili wywołania."""
        self.m = [fn(self.center(i), self.normal(i), mat) for i, mat in enumerate(self.m)]
        return self

    def tris(self):
        return sum(len(face) - 2 for face in self.f)

    def bounds(self):
        lo = V(tuple(min(p[i] for p in self.v) for i in range(3)))
        hi = V(tuple(max(p[i] for p in self.v) for i in range(3)))
        return lo, hi


def from_bm(bm, mat, smooth=False, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    g = Geo()
    bm.verts.index_update()
    g.v = [v.co.copy() for v in bm.verts]
    g.f = [tuple(v.index for v in face.verts) for face in bm.faces]
    g.m = [mat] * len(g.f)
    g.s = [smooth] * len(g.f)
    bm.free()
    return g


def join(*parts):
    g = Geo()
    for part in parts:
        g.add(part)
    return g


def rx(deg):
    return Matrix.Rotation(math.radians(deg), 4, "X")


def ry(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Y")


def rz(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Z")


def tr(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def sc(x, y=None, z=None):
    y = x if y is None else y
    z = x if z is None else z
    return Matrix.Diagonal((x, y, z, 1))


def frame(a, b):
    """Macierz przenosząca oś +Y na odcinek a->b (początek w a)."""
    a, b = V(a), V(b)
    d = b - a
    q = d.normalized().to_track_quat("Y", "Z" if abs(d.normalized().z) < .95 else "X")
    return Matrix.Translation(a) @ q.to_matrix().to_4x4(), d.length


# --------------------------------------------------------------------------- bryły

def box(size, center=(0, 0, 0), mat=METAL, bevel=0.0, cuts=0, taper=(1.0, 1.0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        x, y, z = v.co
        if y > 0:
            x, z = x * taper[0], z * taper[1]
        v.co = V((x * size[0], y * size[1], z * size[2]))
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True)
    elif bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES", profile=.5)
    return from_bm(bm, mat).at(*center)


def crect(w, d, c):
    """Prostokąt w x z ze ściętymi narożnikami (8 punktów, CCW patrząc z góry)."""
    hw, hd = w / 2, d / 2
    c = min(c, hw * .95, hd * .95)
    return [(hw, -hd + c), (hw, hd - c), (hw - c, hd), (-hw + c, hd), (-hw, hd - c), (-hw, -hd + c),
            (-hw + c, -hd), (hw - c, -hd)]


def loft(rings, mat, caps=True, smooth=False, closed=True):
    bm = bmesh.new()
    rows = [[bm.verts.new(V(p)) for p in ring] for ring in rings]
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps and closed:
        bm.faces.new(tuple(reversed(rows[0])))
        bm.faces.new(tuple(rows[-1]))
    return from_bm(bm, mat, smooth)


def armor(w, h, d, chamfer, mat, taper=(1.0, 1.0), y0=0.0, rings=2, shift=(0.0, 0.0)):
    """Kanciasty segment pancerza: 8-kątny przekrój, górny przekrój skalowany `taper` i przesunięty `shift`."""
    out = []
    for k in range(rings):
        t = k / (rings - 1)
        sx = 1 + (taper[0] - 1) * t
        sz = 1 + (taper[1] - 1) * t
        out.append([(x * sx + shift[0] * t, y0 + h * t, z * sz + shift[1] * t) for x, z in crect(w, d, chamfer)])
    return loft(out, mat)


def cyl(a, b, r, mat=METAL, sides=8, r2=None, caps=True, smooth=False):
    m, length = frame(a, b)
    r2 = r if r2 is None else r2
    rings = [[(rr * math.cos(i * math.tau / sides), y, rr * math.sin(i * math.tau / sides)) for i in range(sides)]
             for y, rr in ((0, r), (length, r2))]
    return loft(rings, mat, caps, smooth).xf(m)


def tube(points, r, mat=CABLE, sides=5, closed=False):
    pts = [V(p) for p in points]
    rings = []
    count = len(pts)
    prev = None
    for i, p in enumerate(pts):
        if closed:
            t = (pts[(i + 1) % count] - pts[i - 1]).normalized()
        else:
            t = (pts[min(i + 1, count - 1)] - pts[max(0, i - 1)]).normalized()
        up = V((0, 1, 0)) if abs(t.y) < .9 else V((1, 0, 0))
        if prev is not None:
            up = prev
        u = t.cross(up).normalized()
        w = u.cross(t).normalized()
        prev = w
        rings.append([p + (u * math.cos(j * math.tau / sides) + w * math.sin(j * math.tau / sides)) * r
                      for j in range(sides)])
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring] for ring in rings]
    pairs = list(zip(rows, rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
    for a, b in pairs:
        for j in range(sides):
            k = (j + 1) % sides
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if not closed:
        bm.faces.new(tuple(reversed(rows[0])))
        bm.faces.new(tuple(rows[-1]))
    return from_bm(bm, mat)


def torus(radius, profile, mat, segments=12, smooth=True):
    """Pierścień wokół osi Y; `profile` = lista (promień, y) przekroju (zamknięta)."""
    bm = bmesh.new()
    rows = []
    for i in range(segments):
        a = i * math.tau / segments
        ca, sa = math.cos(a), math.sin(a)
        rows.append([bm.verts.new(V(((radius + pr) * ca, py, (radius + pr) * sa))) for pr, py in profile])
    n = len(profile)
    for i in range(segments):
        a, b = rows[i], rows[(i + 1) % segments]
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    return from_bm(bm, mat, smooth)


def tire(r_out=.32, width=.2, mat=RUBBER, segments=12, sides=6, rim=None):
    """Opona na płasko (oś Y), środek w (0,0,0); `rim` = materiał felgi (dysk z piastą)."""
    tread = r_out - .1
    hw = width / 2
    if sides <= 4:
        prof = [(0, -hw * .8), (.1, -hw), (.1, hw), (0, hw * .8)]
    else:
        prof = [(-.005, -hw * .72), (.06, -hw), (.1, -hw * .7), (.1, hw * .7), (.06, hw), (-.005, hw * .72)]
    g = torus(tread, prof, mat, segments)
    if rim:
        g.add(cyl((0, -hw * .55, 0), (0, hw * .55, 0), tread + .005, rim, segments, caps=True))
        g.add(cyl((0, hw * .55, 0), (0, hw * .62, 0), .06, TRIM, 6))
    return g


def slab(w, t, d, nx=1, nz=1, mat=METAL):
    """Płyta w x z z podziałem siatki (do deformacji), grubość t wzdłuż Y."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=nx, y_segments=nz, size=.5)
    for v in bm.verts:
        v.co = V((v.co.x * w, t / 2, v.co.y * d))
    geom = list(bm.faces)
    ret = bmesh.ops.extrude_face_region(bm, geom=geom, use_keep_orig=True)
    moved = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    for v in moved:
        v.co.y -= t
    return from_bm(bm, mat)


def ibeam(length, h=.3, w=.18, web=.03, flange=.03, mat=RUST):
    """Dwuteownik wzdłuż osi +Y od 0 do length; środnik w płaszczyźnie YZ."""
    hw, hh, tw = w / 2, h / 2, web / 2
    prof = [(-hw, -hh), (hw, -hh), (hw, -hh + flange), (tw, -hh + flange), (tw, hh - flange), (hw, hh - flange),
            (hw, hh), (-hw, hh), (-hw, hh - flange), (-tw, hh - flange), (-tw, -hh + flange), (-hw, -hh + flange)]
    rings = [[(x, y, z) for x, z in prof] for y in (0, length)]
    return loft(rings, mat)


def chain(points, link=.16, thick=.022, mat=METAL):
    """Łańcuch z prostokątnych ogniw na łamanej; ogniwa naprzemiennie obrócone o 90°."""
    g = Geo()
    pts = [V(p) for p in points]
    k = 0
    for a, b in zip(pts, pts[1:]):
        d = b - a
        n = max(1, round(d.length / (link * .78)))
        for i in range(n):
            p = a + d * ((i + .5) / n)
            m, _ = frame(p - d.normalized() * link / 2, p + d.normalized() * link / 2)
            hw, hl = link * .32, link / 2
            loop = [(-hw, -hl, 0), (hw, -hl, 0), (hw, hl, 0), (-hw, hl, 0)]
            ring = tube([V(q) for q in loop], thick, mat, 3, closed=True)
            g.add(ring.xf(m @ ry(90 * (k % 2))))
            k += 1
    return g


# --------------------------------------------------------------------------- deformacje

def seeded(seed):
    return V((seed * 17.31 % 97, seed * 5.77 % 89, seed * 11.13 % 83))


def crumple(freq, amp, seed, mask=None):
    off = seeded(seed)

    def fn(p):
        k = 1.0 if mask is None else mask(p)
        return p + noise.noise_vector(p * freq + off) * amp * k
    return fn


def dent(center, radius, depth, direction=None):
    c = V(center)

    def fn(p):
        d = (p - c).length
        if d >= radius:
            return p
        k = (1 - (d / radius) ** 2) ** 2
        push = V(direction) if direction else (c - p).normalized() * -1
        return p + push.normalized() * depth * k if direction else p - (p - c).normalized() * depth * k
    return fn


def scalar(p, freq, seed):
    return noise.noise(p * freq + seeded(seed))


# --------------------------------------------------------------------------- auto (przed zgnieceniem)

# Profil sedana: x, próg y0, linia okien yb, górny obrys yt, pół szerokości w, pół szerokości dachu wr.
SEDAN = [(-1.95, .30, .74, .78, .80, .74), (-1.82, .26, .86, .90, .86, .80), (-1.45, .26, .93, .97, .88, .82),
         (-1.05, .26, .96, 1.00, .89, .80), (-.62, .26, .97, 1.37, .89, .64), (.32, .26, .97, 1.39, .89, .64),
         (.82, .26, .96, 1.00, .89, .80), (1.40, .26, .90, .94, .88, .82), (1.80, .28, .80, .84, .84, .78),
         (1.95, .32, .66, .70, .78, .72)]
HATCH = [(-1.82, .30, .80, .84, .82, .76), (-1.74, .26, .92, 1.10, .86, .70), (-1.55, .26, .95, 1.36, .88, .64),
         (-.62, .26, .96, 1.40, .89, .64), (.30, .26, .96, 1.40, .89, .64), (.80, .26, .95, 1.00, .89, .80),
         (1.40, .26, .90, .94, .88, .82), (1.78, .28, .80, .84, .84, .78), (1.92, .32, .66, .70, .78, .72)]
WAGON = [(-1.95, .30, .80, .84, .82, .76), (-1.88, .26, .93, 1.38, .88, .66), (-1.0, .26, .96, 1.42, .89, .66),
         (-.62, .26, .96, 1.42, .89, .66), (.32, .26, .96, 1.40, .89, .64), (.82, .26, .95, 1.00, .89, .80),
         (1.40, .26, .90, .94, .88, .82), (1.80, .28, .80, .84, .84, .78), (1.95, .32, .66, .70, .78, .72)]
PROFILES = {"sedan": SEDAN, "hatch": HATCH, "wagon": WAGON}


def car_shell(profile, paint, split=2):
    """Karoseria jako loft przekrojów; okna to osobny materiał szkła/ciemnej pustki."""
    st = PROFILES[profile]
    rings_x = []
    for a, b in zip(st, st[1:]):
        for k in range(split):
            t = k / split
            rings_x.append(tuple(a[i] + (b[i] - a[i]) * t for i in range(6)))
    rings_x.append(st[-1])
    roof_lo = min(s[0] for s in st if s[3] > 1.2)
    roof_hi = max(s[0] for s in st if s[3] > 1.2)
    glass_lo = max(s[0] for s in st if s[3] < 1.2 and s[0] < roof_lo)
    glass_hi = min(s[0] for s in st if s[3] < 1.2 and s[0] > roof_hi)
    rings = []
    for x, y0, yb, yt, w, wr in rings_x:
        crown = .03 if yt > 1.2 else .05
        h = yb - y0 - .12
        side = [(-w * .9, y0), (-w, y0 + .12), (-w * 1.01, y0 + .12 + h * .33), (-w, y0 + .12 + h * .66),
                (-w * .97, yb), (-(w * .97 + wr) / 2, (yb + yt) / 2), (-wr, yt), (-wr * .5, yt + crown)]
        pts = side + [(-z, y) for z, y in reversed(side)]
        rings.append([(x, y, z) for z, y in pts])
    g = loft(rings, paint)
    n = 16
    mats = []
    for i in range(len(rings) - 1):
        xa, xb = rings_x[i][0], rings_x[i + 1][0]
        xm = (xa + xb) / 2
        for j in range(n):
            mat = paint
            in_roof = roof_lo - .02 <= xm <= roof_hi + .02
            in_glass = glass_lo < xm < glass_hi
            if j in (4, 5, 9, 10) and in_roof and not (-.34 < xm < -.1):
                mat = GLASS
            if j in (4, 5, 9, 10) and in_glass and not in_roof:
                mat = GLASS  # trójkąt szyby przy słupku A/C
            if j in (6, 7, 8) and in_glass and not in_roof:
                mat = GLASS
            if j in (0, 14, 15):
                mat = RUST
            mats.append(mat)
    mats += [TRIM, TRIM]  # zaślepki końców
    # loft daje ściany w kolejności pierścień-po-pierścieniu, potem zaślepki
    if len(mats) == len(g.m):
        g.m = mats
    return g, rings_x


def car(profile="sedan", paint=OLIVE, seed=1, tire_lod=1, door_mat=None):
    g, st = car_shell(profile, paint)
    xs = [s[0] for s in st]
    x0, x1 = min(xs), max(xs)
    yb = lambda x: min(st, key=lambda s: abs(s[0] - x))[2]  # noqa: E731
    w = .89
    # zderzaki, grill, lampy, tablica
    for x, s in ((x1 + .04, 1), (x0 - .04, -1)):
        bumper = tube([(x, .42, z) for z in (-.83, -.42, 0, .42, .83)], .11, RUBBER if seed % 2 else TRIM, 4)
        hang = (seed + (s > 0)) % 2
        bumper.deform(lambda p, s=s, hang=hang: p + V((s * .08 * (p.z / .83) ** 2 * hang,
                                                       -.16 * max(0, p.z / .83) ** 3 * hang, 0)))
        g.add(bumper)
        g.add(box((.05, .1, .44), (x + s * .06, .44, 0), METAL))
    g.add(box((.04, .18, .9), (x1 - .01, .58, 0), MACHINE))
    for z in (-.58, .58):
        g.add(box((.06, .12, .3), (x1 - .02, .62, z), GLASS))
        g.add(box((.05, .1, .22), (x0 + .02, .7, z), HIVIS if z > 0 else TRIM))
    # klamki, linie drzwi, lusterko
    for sz in (-1, 1):
        for xd in (.12, -.78):
            g.add(box((.16, .035, .03), (xd, .84, sz * (w + .005)), TRIM))
        for xl in (.84, -.22, -1.0):
            if xl < x0 + .2:
                continue
            g.add(tube([(xl, .36, sz * (w + .006)), (xl + .01, .62, sz * (w + .008)), (xl - .02, .95, sz * (w * .97 + .004))],
                       .01, CABLE, 3))
        g.add(tube([(-.9, .46, sz * (w + .006)), (.84, .46, sz * (w + .006))], .012, TRIM, 3))
    g.add(box((.18, .1, .06), (.76, .98, w + .07), paint))
    g.add(cyl((x0 - .02, .22, -.5), (x0 - .3, .2, -.52), .04, RUST, 6))
    g.add(box((.02, .12, .4), (x0 - .1, .5, 0), METAL))
    # koła
    for xw in (-1.22, 1.22):
        for sz in (-1, 1):
            t = tire(.33, .21, RUBBER, 10 if tire_lod else 8, 4, rim=(METAL, RUST, TRIM)[(seed + int(xw > 0)) % 3])
            g.add(t.xf(tr(xw, .33, sz * (w - .03)) @ rx(90 - sz * 24)))
    if door_mat:
        def swap(c, n, m):
            return door_mat if m in PAINTS and -.25 < c.x < .86 and c.z > .5 and .3 < c.y < 1.0 else m
        g.paint(swap)
    return g


def crush(height, seed, skew=0.0, bulge=.1, flat=.035):
    """Zgniecenie prasą: ściśnięcie w pionie, wybrzuszone boki z poziomymi fałdami, płaska góra."""
    off = seeded(seed)

    def fn(p):
        x, y, z = p
        y = max(y, 0.0)
        knee = .92
        if y < knee:
            ny = y / knee * height * .78
        else:
            ny = height * .78 + min((y - knee) / .52, 1.0) * height * .22
        mid = math.sin(math.pi * min(max(ny / height, 0), 1))
        side = min(abs(z) / .6, 1)
        # poziome fałdy (ściskanie w pionie) i pionowe przełamania co kilkadziesiąt cm
        crease = (math.sin(y * 15.5 + seed) * .07 + math.sin(x * 5.1 + seed * 1.7) * .05 * mid
                  + noise.noise(V((x * 1.3, y * 4, 0)) + off) * .05)
        nz = z * (1 + bulge * mid) + math.copysign(1, z) * crease * side
        if y > knee - .05:
            # słupki dachu rozjeżdżają się na boki: dach nachodzi na boki jak grzyb
            t = min((y - knee + .05) / .4, 1.0)
            spread = 1 + .45 * t * (1 - min(abs(z) / .95, 1)) + .08 * t
            nz *= spread
            nz += noise.noise(V((x * 2.2, 5, z)) + off) * .09 * t
        nx = x + math.sin(y * 11 + seed) * .03 + math.sin(z * 4 + seed) * .02
        if abs(z) > .62 and y < .75:
            nz += math.copysign(.09, z) * (1 - y / .75)  # koła i progi wypchnięte na boki
        q = V((nx, ny, nz)) + noise.noise_vector(V((x, y, z)) * 1.8 + off) * .07
        q += noise.noise_vector(V((x, y, z)) * 5.3 + off) * .015
        q.y += skew * x / 1.9 + noise.noise(V((x, 0, z)) * .8 + off) * .04
        top = height - .015
        if q.y > top - .07:
            q.y = top - .02 * (1 + noise.noise(V((x * 2.5, 0, z * 2.5)) + off)) - flat * abs(math.sin(x * 4.4 + z * 2 + seed))
        q.y = max(q.y, 0.0)
        return q
    return fn


def rust_patches(seed, amount=.28, base=None):
    off = seeded(seed + 31)

    def fn(c, n, m):
        if m not in PAINTS and m not in (C_OLIVE, C_NAVY, GRAPHITE):
            return m
        r = noise.noise(c * 1.1 + off) * .8 + noise.noise(c * 3.3 + off) * .35
        r += .35 * max(0, 1 - c.y / .25) + (.15 if n.y > .75 else 0)
        return RUST if r > amount else m
    return fn


def crushed_car(profile, paint, seed, height=.7, skew=0.0, tire_lod=1, door_mat=None, rust=.3, flat=.035):
    g = car(profile, paint, seed, tire_lod, door_mat)
    g.xf(sc(.9, 1, .9))
    g.deform(crush(height, seed, skew, flat=flat))
    rnd = random.Random(seed)
    for k in range(3):
        c = V((rnd.uniform(-1.4, 1.4), height + .1, rnd.uniform(-.5, .5)))
        g.deform(dent(c, rnd.uniform(.45, .7), rnd.uniform(.06, .1) if flat > .01 else .03, (0, -1, 0)))
    ang = rnd.uniform(.3, 1.2)
    g.deform(lambda p: p - V((0, .035 * max(0, p.y / height - .6) * abs(math.sin((p.x * math.cos(ang)
                                                                                 + p.z * math.sin(ang)) * 3.1)), 0)))
    off = seeded(seed + 77)
    g.paint(lambda c, n, m: CABLE if m == GLASS and noise.noise(c * 3 + off) > -.1 else m)
    g.paint(rust_patches(seed, rust))
    return g


# --------------------------------------------------------------------------- bela

def bale(seed, size=(2.0, 1.3, 1.6)):
    """Bela: warstwy sprasowanych karoserii (uskoki, różne lakiery), blachy, drzwi, felga, rury, drut."""
    rnd = random.Random(seed)
    sx, sy, sz = size
    g = Geo()
    layers = 4
    lh = (sy - .02) / layers
    for k in range(layers):
        paint = rnd.choice([OLIVE, NAVY, OCHRE, C_OLIVE, GRAPHITE, METAL])
        dx, dz = rnd.uniform(-.05, .05), rnd.uniform(-.05, .05)
        layer = box((sx - .06 + rnd.uniform(-.06, .03), lh + .03, sz - .06 + rnd.uniform(-.06, .03)),
                    (dx, lh * (k + .5), dz), paint, cuts=2)
        off = seeded(seed * 3 + k)

        def mix(c, n, m, off=off, paint=paint):
            r = noise.noise(c * 1.6 + off) + .4 * noise.noise(c * 4.1 + off)
            return RUST if r > .15 else (PLATE if r < -.45 else paint)
        layer.paint(mix)
        # wargi warstwy: środek każdej ściany bocznej wypchnięty, krawędzie ściśnięte
        layer.deform(lambda p, k=k: V((p.x * (1 + .035 * math.cos(p.y * 9 + k)), p.y,
                                       p.z * (1 + .035 * math.cos(p.y * 9 + k + 1)))))
        layer.deform(crumple(2.4, .06, seed + k * 5))
        g.add(layer)
    g.deform(crumple(.9, .05, seed + 99))
    # Zgniecione blachy przylegające do ścian
    faces = [(V((1, 0, 0)), sx / 2), (V((-1, 0, 0)), sx / 2), (V((0, 0, 1)), sz / 2), (V((0, 0, -1)), sz / 2),
             (V((0, 1, 0)), sy)]
    for k in range(9):
        nrm, dist = faces[k % len(faces)]
        mat = rnd.choice([OLIVE, NAVY, OCHRE, C_OLIVE, C_NAVY, RUST, METAL, GRAPHITE, RUST])
        w, d = rnd.uniform(.4, .8), rnd.uniform(.25, .5)
        p = slab(w, .03, d, 3, 2, mat)
        p.deform(crumple(3.2, .05, seed * 7 + k))
        p.xf(ry(rnd.uniform(0, 180)))
        if nrm.y > .5:
            pos = V((rnd.uniform(-sx / 2 + .4, sx / 2 - .4), sy + .005, rnd.uniform(-sz / 2 + .35, sz / 2 - .35)))
            p.xf(tr(*pos))
        else:
            if abs(nrm.z) > .5:
                rot = rx(90 if nrm.z > 0 else -90)
            else:
                rot = rz(-90 if nrm.x > 0 else 90)
            u = rnd.uniform(-.5, .5)
            pos = nrm * (dist + .01)
            pos.y = rnd.uniform(.3, sy - .3)
            if abs(nrm.x) > .5:
                pos.z = u * (sz - .7)
            else:
                pos.x = u * (sx - .8)
            p.xf(tr(*pos) @ rot)
        g.add(p)
    # Drzwi auta wciśnięte w bok (rama szyby, klamka)
    door = slab(1.05, .05, .75, 4, 3, rnd.choice(PAINTS))
    door.add(tube([(-.5, 0, .36), (-.42, 0, .62), (.3, 0, .64), (.5, 0, .38)], .025, door.m[0], 4))
    door.add(box((.15, .04, .04), (.3, .03, .1), TRIM))
    door.deform(crumple(2.5, .05, seed + 11))
    door.paint(rust_patches(seed + 5, .35))
    side = rnd.choice((1, -1))
    door.xf(tr(rnd.uniform(-.35, .35), sy * .52, side * (sz / 2 + .005)) @ rx(90 * side) @ ry(rnd.uniform(-12, 12)))
    g.add(door)
    # Felga wciśnięta w czoło
    sxs = rnd.choice((1, -1))
    rim = tire(.3, .14, METAL, 10, 4)
    rim.add(cyl((0, -.02, 0), (0, .04, 0), .22, RUST, 10))
    rim.deform(lambda p: V((p.x, p.y, p.z * .7)))
    rim.xf(tr(sxs * (sx / 2 + .02), rnd.uniform(.4, .8), rnd.uniform(-.35, .35)) @ rz(90) @ ry(rnd.uniform(0, 90)))
    g.add(rim)
    # Rury i pręty wystające z bryły
    for k in range(4):
        a = V((rnd.uniform(-sx / 2 + .2, sx / 2 - .2), rnd.uniform(.25, sy - .2), rnd.choice((-1, 1)) * (sz / 2 - .2)))
        out = V((rnd.uniform(-.3, .3), rnd.uniform(-.1, .3), math.copysign(rnd.uniform(.32, .45), a.z)))
        b = a + out
        if k < 2:
            g.add(cyl(a, b, rnd.uniform(.035, .06), rnd.choice((METAL, RUST)), 6))
        else:
            mid = (a + b) / 2 + V((0, .12, 0))
            g.add(tube([a, mid, b + V((0, -.1, 0))], .014, RUST, 4))
    # Drut wiązałkowy
    for x in (-sx * .3, sx * .3):
        loop = [(x, -.0, -sz / 2 - .01), (x, sy + .015, -sz / 2 - .01), (x, sy + .015, sz / 2 + .01),
                (x, -.0, sz / 2 + .01)]
        pts = []
        for a, b in zip(loop, loop[1:] + loop[:1]):
            for t in (0, .5):
                pts.append(V(a).lerp(V(b), t))
        g.add(tube(pts, .012, METAL, 3, closed=True))
    g.deform(lambda p: V((p.x, max(p.y, 0.0), p.z)))
    return g


# --------------------------------------------------------------------------- opony

def tire_pile():
    rnd = random.Random(42)
    g = Geo()

    def lay(x, z, y, tilt=0.0, spin=0.0, rim=False, lod=(11, 6)):
        t = tire(.34, .22, RUBBER, lod[0], lod[1], rim=METAL if rim else None)
        t.deform(crumple(3, .012, int(x * 10 + z * 7)))
        g.add(t.xf(tr(x, y, z) @ ry(spin) @ rx(tilt)))

    # trzy słupki leżących opon
    for (x, z, n) in ((-.55, -.5, 5), (.45, -.35, 3), (-.25, .52, 2)):
        for k in range(n):
            lay(x + rnd.uniform(-.05, .05), z + rnd.uniform(-.05, .05), .11 + k * .215, rnd.uniform(-4, 4),
                rnd.uniform(0, 360), rim=(k == 0 and n == 3))
    # opony oparte o stos
    lay(.98, .45, .36, 72, 100)
    lay(.62, .82, .35, 78, 30, rim=True)
    lay(-1.0, .3, .35, 68, -80)
    lay(.95, -.75, .34, 80, 140)
    # na szczycie, przekrzywione
    lay(-.42, -.4, 1.2, 16, 20)
    lay(.25, .15, .62, 30, 210)
    lay(.1, .62, .58, 24, 120)
    # pojedyncza opona leżąca obok
    lay(1.05, -.05, .11, 2, 0)
    return g


# --------------------------------------------------------------------------- hałdy

class Mound:
    """Kopiec ze zbitego złomu o analitycznej wysokości (do osadzania elementów na zboczu)."""

    def __init__(self, ra, rb, h, seed):
        self.ra, self.rb, self.h, self.seed = ra, rb, h, seed
        self.off = seeded(seed)

    def height(self, x, z):
        t = math.sqrt((x / self.ra) ** 2 + (z / self.rb) ** 2)
        base = self.h * max(0.0, 1 - t ** 1.5) ** .85
        return base + .22 * noise.noise(V((x, 0, z)) * .55 + self.off) * min(1.0, base)

    def normal(self, x, z):
        e = .15
        dx = (self.height(x + e, z) - self.height(x - e, z)) / (2 * e)
        dz = (self.height(x, z + e) - self.height(x, z - e)) / (2 * e)
        return V((-dx, 1, -dz)).normalized()

    def geo(self, nr, na):
        bm = bmesh.new()
        rows = []
        top = bm.verts.new(V((0, self.height(0, 0), 0)))
        for i in range(1, nr + 1):
            t = (i / nr) ** .85
            row = []
            for j in range(na):
                a = j * math.tau / na + (.5 * math.tau / na if i % 2 else 0)
                wob = 1 + .12 * noise.noise(V((math.cos(a), math.sin(a), 0)) * 1.3 + self.off)
                x, z = self.ra * t * wob * math.cos(a), self.rb * t * wob * math.sin(a)
                row.append(bm.verts.new(V((x, self.height(x, z) if i < nr else 0.0, z))))
            rows.append(row)
        for j in range(na):
            bm.faces.new((top, rows[0][(j + 1) % na], rows[0][j]))
        for r0, r1 in zip(rows, rows[1:]):
            for j in range(na):
                k = (j + 1) % na
                bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
        bm.faces.new(tuple(rows[-1]))
        g = from_bm(bm, RUST)
        off = self.off

        def patch(c, n, m):
            r = noise.noise(c * .9 + off) + .5 * noise.noise(c * 2.7 + off)
            if r > .35:
                return PLATE
            if r < -.45:
                return GRAPHITE
            return RUST
        g.paint(patch)
        g.deform(crumple(.8, .26 * min(1, self.h / 2), self.seed, mask=lambda p: 1 if p.y > .05 else 0))
        g.deform(crumple(2.6, .09, self.seed + 1, mask=lambda p: 1 if p.y > .05 else 0))
        return g


def car_door(paint, seed):
    """Drzwi auta leżące w płaszczyźnie XZ (normalna +Y), środek w (0,0,0)."""
    d = slab(1.0, .06, .9, 3, 3, paint)
    d.add(tube([(-.48, 0, -.42), (-.38, 0, -.78), (.32, 0, -.8), (.48, 0, -.44)], .03, paint, 4))
    d.add(box((.14, .05, .04), (.28, .04, -.18), TRIM))
    d.deform(crumple(2.2, .05, seed))
    d.paint(rust_patches(seed, .2))
    return d


def corrugated(w, d, mat, seed, pitch=.22, depth=.06, t=.012):
    """Blacha falista (bryła zamknięta) w płaszczyźnie XZ, normalna +Y, środek w (0,0,0)."""
    n = max(2, round(w / pitch))
    top = [(-w / 2 + w * i / (n * 2), depth * (i % 2)) for i in range(n * 2 + 1)]
    prof = top + [(x, y - t) for x, y in reversed(top)]
    rings = [[(x, y, z) for x, y in prof] for z in (-d / 2, d / 2)]
    g = loft(rings, mat)
    g.deform(crumple(1.6, .08, seed))
    return g


LONG, FLAT, ROUND = "long", "flat", "round"


def junk_item(kind, rnd, seed, scale=1.0):
    """Element złomu w układzie kanonicznym. LONG: wzdłuż Y, środek w 0; FLAT/ROUND: płasko, normalna +Y."""
    if kind == "pipe":
        L = rnd.uniform(1.4, 3.0) * scale
        r = rnd.uniform(.06, .16) * min(1, scale * 1.3)
        g = cyl((0, -L / 2, 0), (0, L / 2, 0), r, rnd.choice((RUST, METAL, GRAPHITE, RUST)), 8)
        if r > .1:
            g.add(cyl((0, L / 2 - .02, 0), (0, L / 2 + .03, 0), r + .03, RUST, 8))
        return LONG, g
    if kind == "beam":
        L = rnd.uniform(2.0, 3.6) * scale
        g = ibeam(L, rnd.uniform(.22, .34), rnd.uniform(.14, .2), mat=rnd.choice((RUST, RUST, CRANE, PLATE)))
        g.deform(lambda p: p + V((math.sin(p.y * 1.3) * .1 * (p.y / L), 0, 0)))
        return LONG, g.at(0, -L / 2, 0)
    if kind == "sheet":
        return FLAT, corrugated(rnd.uniform(1.2, 2.2) * scale, rnd.uniform(.9, 1.5) * scale,
                                rnd.choice((C_OLIVE, C_NAVY, GRAPHITE, RUST, OCHRE)), seed)
    if kind == "plate":
        g = slab(rnd.uniform(1.0, 2.0) * scale, .05, rnd.uniform(.8, 1.4) * scale, 3, 2,
                 rnd.choice((PLATE, RUST, GRAPHITE, C_NAVY)))
        return FLAT, g.deform(crumple(1.8, .07, seed))
    if kind == "door":
        return FLAT, car_door(rnd.choice(PAINTS), seed)
    if kind == "tire":
        return ROUND, tire(.34, .22, RUBBER, 10, 6, rim=rnd.choice((METAL, RUST)) if rnd.random() < .4 else None)
    if kind == "rim":
        g = tire(.27, .16, METAL, 10, 4)
        g.add(cyl((0, -.02, 0), (0, .03, 0), .2, RUST, 10))
        return ROUND, g
    if kind == "barrel":
        g = cyl((0, -.45, 0), (0, .45, 0), .3, rnd.choice((NAVY, OLIVE, GRAPHITE, RUST)), 10)
        for y in (-.15, .15):
            g.add(cyl((0, y - .02, 0), (0, y + .02, 0), .315, RUST, 10))
        return LONG, g.deform(crumple(2, .05, seed))
    if kind == "rebar":
        g = Geo()
        for k in range(4):
            pts = [(k * .06 - .1, -1.2, 0), (k * .05 - .1, -.2, .05 * k), (k * .08, .7, .2 + .1 * k),
                   (k * .1 + .1, 1.2, .5 + .05 * k)]
            g.add(tube(pts, .018, RUST, 4))
        return LONG, g.xf(sc(1, scale, 1))
    raise ValueError(kind)


def basis(y_axis, hint):
    yv = V(y_axis).normalized()
    xv = V(hint).cross(yv)
    if xv.length < 1e-3:
        xv = V((1, 0, 0)).cross(yv)
    xv.normalize()
    zv = xv.cross(yv).normalized()
    m = Matrix((xv, yv, zv)).transposed().to_4x4()
    return m


def place(g, mound, kind, item, x, z, rnd, pitch=None):
    """Kładzie element na zboczu kopca: płaskie wzdłuż powierzchni, długie z lekkim uniesieniem."""
    y = mound.height(x, z)
    n = mound.normal(x, z)
    down = V((x, 0, z)).normalized() if abs(x) + abs(z) > 1e-3 else V((1, 0, 0))
    tangent = (down - n * down.dot(n)).normalized()
    spin = Matrix.Rotation(rnd.uniform(-1.2, 1.2), 3, n)
    tangent = spin @ tangent
    p = V((x, y, z))
    if kind == LONG:
        a = math.radians(rnd.uniform(-8, 30) if pitch is None else pitch)
        d = (tangent * math.cos(a) + n * math.sin(a)).normalized()
        m = Matrix.Translation(p + n * rnd.uniform(-.05, .12)) @ basis(d, n)
    elif kind == FLAT:
        tilt = Matrix.Rotation(rnd.uniform(-.45, .45), 3, tangent.cross(n))
        nn = tilt @ n
        m = Matrix.Translation(p + n * .02) @ basis(nn, tangent) @ ry(rnd.uniform(0, 360))
    else:
        if rnd.random() < .5:
            m = Matrix.Translation(p + n * .1) @ basis(n, tangent) @ ry(rnd.uniform(0, 360))
        else:
            m = Matrix.Translation(p + n * .28) @ basis(tangent.cross(n), n)
    g.add(item.xf(m))


def scrap_heap(large=True):
    seed = 7 if large else 19
    rnd = random.Random(seed)
    if large:
        mound = Mound(3.9, 3.2, 3.4, seed)
        base = mound.geo(10, 26)
        kinds = (["pipe"] * 7 + ["beam"] * 5 + ["sheet"] * 6 + ["plate"] * 9 + ["door"] * 4 + ["tire"] * 5
                 + ["rim"] * 2 + ["barrel"] * 2 + ["rebar"] * 2)
        scale = 1.0
    else:
        mound = Mound(1.5, 1.25, 1.0, seed)
        base = mound.geo(6, 18)
        kinds = (["pipe"] * 3 + ["beam"] + ["sheet"] * 2 + ["plate"] * 4 + ["door"] + ["tire"] * 2 + ["rim"]
                 + ["rebar"] + ["barrel"])
        scale = .55
    g = Geo().add(base)
    rnd.shuffle(kinds)
    golden = math.pi * (3 - math.sqrt(5))
    for k, kind in enumerate(kinds):
        t = math.sqrt((k + .5) / len(kinds)) * .88
        a = k * golden + rnd.uniform(-.3, .3)
        x, z = mound.ra * t * math.cos(a), mound.rb * t * math.sin(a)
        cls, item = junk_item(kind, rnd, seed * 13 + k, scale)
        place(g, mound, cls, item, x, z, rnd)
    if large:
        # Zgnieciony pakiet auta wbity w zbocze, wystające dźwigary na szczycie (poszarpana sylwetka)
        c = crushed_car("sedan", OCHRE, 23, .7, .1, 0, rust=.15)
        y = mound.height(1.6, 1.3)
        g.add(c.xf(tr(1.6, y - .45, 1.3) @ ry(-35) @ rz(-18) @ rx(16)))
        for (x, z, pitch, L, mat) in ((-.3, -.2, 58, 3.2, RUST), (.4, .3, 40, 2.8, CRANE), (-1.6, .6, 30, 2.6, PLATE)):
            beam = ibeam(L, .32, .19, mat=mat).at(0, -L * .25, 0)
            place(g, mound, LONG, beam, x, z, rnd, pitch)
        pipe = cyl((0, -1.6, 0), (0, 1.6, 0), .2, METAL, 8)
        place(g, mound, LONG, pipe, .9, -1.1, rnd, 35)
    else:
        place(g, mound, LONG, ibeam(1.8, .24, .15, mat=RUST).at(0, -.4, 0), .1, -.1, rnd, 32)
    g.deform(lambda p: V((p.x, max(p.y, 0.0), p.z)))
    return g


# --------------------------------------------------------------------------- model wyjściowy

def build_crushed(variant):
    spec = {"a": ("sedan", OLIVE, 3, .04, None), "b": ("hatch", OCHRE, 8, -.05, OLIVE),
            "c": ("wagon", NAVY, 14, .07, None)}[variant]
    return crushed_car(spec[0], spec[1], spec[2], .7, spec[3], 1, spec[4])


def build_car_stack():
    g = Geo()
    specs = [("wagon", NAVY, 31, 0.0, .08, 2, None), ("sedan", OLIVE, 32, .1, -.06, -2.5, None),
             ("hatch", OCHRE, 33, -.08, .05, 1.5, NAVY), ("sedan", NAVY, 34, .06, -.04, -1, OCHRE)]
    y = 0.0
    for k, (prof, paint, seed, dx, dz, yaw, door) in enumerate(specs):
        # Płaska góra (flat ≈ 0) i warstwy wciśnięte o 6 cm: pakiety przylegają bez prześwitu.
        c = crushed_car(prof, paint, seed, .6, 0.0, 0, door, flat=.005)
        if k % 2:
            c.xf(ry(180))
        c.xf(tr(dx, y, dz) @ ry(yaw) @ sc(1, 1, .84))
        g.add(c)
        y += .54
    return g


# --------------------------------------------------------------------------- maszyny

def rbeam(points, w, h, mat, side=(1, 0, 0), taper=None):
    """Belka o przekroju prostokątnym po łamanej; `side` = stały kierunek szerokości (np. oś X dla wysięgnika)."""
    pts = [V(p) for p in points]
    sv = V(side).normalized()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]).normalized()
        u = (sv - t * sv.dot(t)).normalized()
        v = t.cross(u).normalized()
        k = 1.0 if taper is None else taper[i]
        hw, hh = w * k / 2, h * k / 2
        rings.append([p + u * a + v * b for a, b in ((hw, hh), (-hw, hh), (-hw, -hh), (hw, -hh))])
    return loft(rings, mat)


def hydraulic(a, b, r, split=.55, body=MACHINE):
    """Siłownik: cylinder od a, tłoczysko do b, pierścienie na końcach."""
    a, b = V(a), V(b)
    m = a.lerp(b, split)
    g = cyl(a, m, r, body, 8)
    g.add(cyl(m - (m - a).normalized() * .04, m + (b - a).normalized() * .03, r * 1.15, TRIM, 8))
    g.add(cyl(m, b, r * .5, METAL, 6))
    for p in (a, b):
        d = (b - a).normalized()
        side = d.cross(V((0, 1, 0)))
        if side.length < .1:
            side = V((1, 0, 0))
        side.normalize()
        g.add(cyl(p - side * r * 1.3, p + side * r * 1.3, r * .55, TRIM, 6))
    return g


def stripes(a, b, width, height, normal, mat_a=HAZARD, n=None):
    """Pas ostrzegawczy (gra rysuje na mat_hazard ukośne pasy): cienka płyta na powierzchni."""
    a, b = V(a), V(b)
    nn = V(normal).normalized()
    m, length = frame(a, b)
    g = box((height, length, .02), (0, length / 2, 0), mat_a)
    # ustawienie płyty normalną na zewnątrz
    g.xf(m)
    d = (b - a).normalized()
    cur = (m.to_3x3() @ V((0, 0, 1))).normalized()
    ang = math.atan2(d.dot(cur.cross(nn)), cur.dot(nn))
    pivot = Matrix.Translation(a) @ Matrix.Rotation(ang, 4, d) @ Matrix.Translation(-a)
    return g.xf(pivot)


def lamp(pos, mat=AMBER, r=.11, h=.18):
    p = V(pos)
    g = cyl(p, p + V((0, .05, 0)), r * 1.2, TRIM, 8)
    g.add(cyl(p + V((0, .05, 0)), p + V((0, .05 + h, 0)), r, mat, 8, r2=r * .8))
    return g


def car_crusher():
    g = Geo()
    # Płoza z dwuteowników i poprzeczek
    for z in (-1.25, 1.25):
        g.add(ibeam(7.0, .36, .26, mat=RUST).xf(tr(-3.5, .18, z) @ rz(-90) @ rx(0)))
    for x in (-3.3, -1.6, 0, 1.6, 3.3):
        g.add(box((.22, .3, 2.7), (x, .15, 0), TRIM))
    # Komora: dno, ściany z żebrami, tylna ściana
    x0, x1 = -3.2, 1.25
    g.add(box((x1 - x0, .16, 2.7), ((x0 + x1) / 2, .44, 0), PLATE))
    for s in (-1, 1):
        wall = box((x1 - x0, 1.0, .14), ((x0 + x1) / 2, 1.02, s * 1.3), PLATE, cuts=2)
        wall.deform(crumple(1.3, .03, 5 + s))
        g.add(wall)
        g.add(box((x1 - x0 + .1, .14, .26), ((x0 + x1) / 2, 1.58, s * 1.33), CRANE, bevel=.02))
        for k in range(7):
            x = x0 + .3 + k * (x1 - x0 - .6) / 6
            g.add(box((.12, .98, .2), (x, 1.01, s * 1.44), CRANE, taper=(1, .5)))
        g.add(stripes((x0 + .1, 1.42, s * 1.462), (x1 - .1, 1.42, s * 1.462), (0, 0, 0), .12, (0, 0, s)))
    g.add(box((.16, 1.0, 2.74), (x0 - .08, 1.02, 0), PLATE))
    g.add(box((.3, 1.35, 2.3), (x1 + .05, 1.2, 0), MACHINE, bevel=.04))  # czoło stempla bocznego
    # Brama: słupy, belki górne i poprzeczki, zastrzały
    cols = [(-3.05, -1.62), (-3.05, 1.62), (1.15, -1.62), (1.15, 1.62)]
    for x, z in cols:
        g.add(box((.36, 4.4, .36), (x, 2.55, z), CRANE, bevel=.03))
        g.add(box((.5, .1, .5), (x, .4, z), TRIM))
        g.add(stripes((x - .19, .55, z), (x - .19, 1.25, z), 0, .3, (-1, 0, 0)))
    for z in (-1.62, 1.62):
        g.add(box((4.6, .42, .42), (-.95, 4.95, z), CRANE, bevel=.03))
        g.add(cyl((-3.05, 2.0, z), (-1.9, 4.74, z), .07, CRANE, 6))
        g.add(cyl((1.15, 2.0, z), (0.0, 4.74, z), .07, CRANE, 6))
    for x in (-3.05, -1.95, .05, 1.15):
        g.add(box((.4, .4, 3.6), (x, 4.95, 0), CRANE, bevel=.03))
    # Głowica prasy z żebrami, prowadnice, pasy
    hy = 2.75
    g.add(box((4.15, .5, 2.45), (-.95, hy + .25, 0), MACHINE, bevel=.04))
    g.add(box((4.2, .08, 2.5), (-.95, hy - .02, 0), PLATE))
    for k in range(6):
        g.add(box((.12, .32, 2.3), (-2.85 + k * .76, hy + .66, 0), CRANE, taper=(1, .9)))
    for z in (-1.235, 1.235):
        g.add(stripes((-3.0, hy + .25, z), (1.1, hy + .25, z), 0, .3, (0, 0, math.copysign(1, z))))
    for x, z in cols:
        g.add(box((.18, .6, .18), (x + (.25 if x < 0 else -.25), hy + .25, z * .82), TRIM))
    # Siłowniki główne
    for x in (-1.95, .05):
        g.add(hydraulic((x, 5.5, 0), (x, hy + .5, 0), .26, .45))
        g.add(cyl((x, 5.15, 0), (x, 5.2, 0), .4, TRIM, 10))
    # Zespół napędowy i kabina operatora
    g.add(box((2.0, .12, 3.0), (2.45, .36, 0), GRATING))
    tank = box((1.1, 1.1, 1.2), (2.1, .98, -.85), GRAPHITE, bevel=.05)
    g.add(tank)
    g.add(cyl((1.6, .95, .05), (2.75, .95, .05), .3, MACHINE, 10))
    g.add(box((.5, .5, .5), (3.05, .95, .05), TRIM, bevel=.04))
    for k in range(5):
        g.add(box((.03, .7, .9), (1.75 + k * .17, 1.05, -1.47), TRIM))
    cab_x, cab_z = 2.85, .95
    g.add(box((1.25, 2.1, 1.2), (cab_x, 1.5, cab_z), OLIVE, bevel=.05))
    g.add(box((1.45, .1, 1.4), (cab_x, 2.6, cab_z), TRIM, bevel=.02))
    g.add(box((1.05, .95, .03), (cab_x, 1.9, cab_z + .6), GLASS))
    g.add(box((.03, .95, .9), (cab_x - .63, 1.9, cab_z), GLASS))
    g.add(box((.03, .95, .6), (cab_x + .63, 1.9, cab_z + .15), GLASS))
    g.add(box((.3, .8, .04), (cab_x + .35, 1.55, cab_z + .62), TRIM))
    g.add(box((.9, .25, .4), (cab_x - .1, 1.3, cab_z + .25), MACHINE))  # pulpit
    for k in range(3):
        g.add(cyl((cab_x - .35 + k * .2, 1.43, cab_z + .3), (cab_x - .35 + k * .2, 1.62, cab_z + .38), .015, HIVIS, 4))
    g.add(lamp((cab_x - .3, 2.65, cab_z - .3)))
    g.add(lamp((1.15, 5.16, 1.62)))
    g.add(lamp((-3.05, 5.16, -1.62)))
    g.add(box((.35, .2, .15), (-.95, 4.65, 1.82), LIGHT))
    g.add(box((.45, .28, .1), (-.95, 4.65, 1.75), TRIM))
    for k in range(4):
        g.add(box((.6, .08, .3), (1.85, .55 + k * .3, 1.55 + k * .0), GRATING))
    # Węże hydrauliczne: z zespołu na słup i do siłowników
    for k, z in enumerate((-.12, .12)):
        g.add(tube([(2.1, 1.55, -.85 + z), (1.6, 1.8, -1.3 + z), (1.35, 2.6, -1.45), (1.35, 4.4, -1.4 + z),
                    (1.0, 5.3, -.6 + z), (.25, 5.45, -.15 + z)], .04, CABLE, 5))
        g.add(tube([(.25, 5.45, .15 - z), (-.6, 5.6, .2 + z), (-1.75, 5.45, .15 - z)], .035, CABLE, 5))
    g.add(tube([(1.35, 4.7, 1.62), (.5, 4.5, 1.78), (-.3, 4.62, 1.8), (-.95, 4.6, 1.8)], .025, CABLE, 4))
    # Wpół zgniecione auto w komorze
    c = crushed_car("sedan", NAVY, 41, 1.05, .05, 1, OCHRE, rust=.2, flat=.06)
    g.add(c.xf(tr(-1.0, .52, 0) @ ry(2) @ sc(.98, 1, .92)))
    return g


def track(x, length=4.4, height=.95, width=.62):
    """Gąsienica: pętla z ostrogami, koła napinające, rolki, rama."""
    r = height / 2
    pts = []
    n_arc = 7
    zf, zb = length / 2 - r, -length / 2 + r
    for i in range(n_arc + 1):
        a = -math.pi / 2 + math.pi * i / n_arc
        pts.append(V((x, r + r * math.sin(a), zf + r * math.cos(a))))
    for k in range(1, 12):
        pts.append(V((x, height, zf - (zf - zb) * k / 12)))
    for i in range(n_arc + 1):
        a = math.pi / 2 + math.pi * i / n_arc
        pts.append(V((x, r + r * math.sin(a), zb + r * math.cos(a))))
    for k in range(1, 12):
        pts.append(V((x, 0, zb + (zf - zb) * k / 12)))
    # ostrogi: co drugi punkt odsunięty na zewnątrz pętli
    c = V((x, r, 0))
    grouser = []
    for i, p in enumerate(pts):
        d = p - c
        d.x = 0
        out = d.normalized() if d.length > 1e-3 else V((0, -1, 0))
        if abs(p.y - r) < r * .99 and abs(p.z) < zf:
            out = V((0, 1 if p.y > r else -1, 0))
        grouser.append(p + out * (.05 if i % 2 else 0))
    g = rbeam(grouser + [grouser[0]], width, .09, TRIM, side=(1, 0, 0))
    for z in (zf, zb):
        g.add(cyl((x - width * .42, r, z), (x + width * .42, r, z), r * .82, MACHINE, 10))
        g.add(cyl((x - width * .48, r, z), (x + width * .48, r, z), r * .3, TRIM, 8))
    for k in range(4):
        z = zb + (zf - zb) * (k + .5) / 4
        g.add(cyl((x - width * .35, .22, z), (x + width * .35, .22, z), .16, METAL, 8))
    g.add(box((width * .7, r * .9, length - height * 1.1), (x, r, 0), GRAPHITE, bevel=.04))
    g.add(stripes((x + math.copysign(width * .36, x), r + .1, zf - .2), (x + math.copysign(width * .36, x), r + .1, zf - .9), 0, .25,
                  (math.copysign(1, x), 0, 0)))
    return g


def magnet_crane():
    g = Geo()
    for x in (-1.3, 1.3):
        g.add(track(x))
    g.add(box((2.0, .5, 2.4), (0, .75, 0), GRAPHITE, bevel=.05))
    g.add(cyl((0, 1.0, 0), (0, 1.3, 0), 1.15, TRIM, 16))
    # Nadwozie: pokład, dom silnika, przeciwwaga
    g.add(box((3.0, .32, 4.0), (0, 1.46, -.6), CRANE, bevel=.04))
    g.add(armor(1.55, 1.45, 3.0, .18, CRANE, (.95, .96)).at(.62, 1.62, -1.0))
    for k in range(6):
        g.add(box((.03, .55, .08), (1.41, 2.45, -2.0 + k * .32), TRIM))
    g.add(cyl((1.1, 3.05, -1.9), (1.1, 3.9, -1.9), .1, TRIM, 8))
    g.add(cyl((1.1, 3.85, -1.9), (1.1, 3.95, -1.85), .13, RUST, 8))
    cw = [[(x * 1.0, y, z) for x, z in crect(2.9, .95, .35)] for y in (1.3, 2.75)]
    g.add(loft(cw, GRAPHITE).at(0, 0, -2.95))
    g.add(stripes((-1.3, 2.25, -3.44), (1.3, 2.25, -3.44), 0, .35, (0, 0, -1)))
    g.add(lamp((-1.1, 2.76, -2.7)))
    # Podest i wysoka kabina na podnośniku
    g.add(armor(1.0, 1.5, 1.1, .12, CRANE).at(-.95, 1.62, .45))
    for k, (a, b) in enumerate((((-1.0, 3.0, .1), (-1.0, 4.3, .55)), ((-1.0, 3.0, .8), (-1.0, 4.3, 1.25)))):
        g.add(rbeam([a, b], .16, .2, CRANE))
    g.add(hydraulic((-.75, 2.9, .3), (-.75, 4.25, 1.1), .09, .5))
    cab = armor(1.25, 1.75, 1.6, .16, CRANE, (.96, .95)).at(-1.0, 4.3, .9)
    g.add(cab)
    g.add(box((1.08, 1.1, .03), (-1.0, 5.2, 1.71), GLASS))
    g.add(box((.03, 1.05, 1.15), (-1.63, 5.2, .95), GLASS))
    g.add(box((.03, 1.05, 1.15), (-.37, 5.2, .95), GLASS))
    g.add(box((1.45, .1, 1.85), (-1.0, 6.1, .92), TRIM, bevel=.02))
    g.add(box((1.3, .2, .06), (-1.0, 5.95, 1.85), TRIM))
    for x in (-1.45, -.55):
        g.add(box((.22, .14, .12), (x, 6.22, 1.78), LIGHT))
    g.add(lamp((-1.4, 6.15, .3)))
    for k in range(5):
        g.add(box((.55, .06, .3), (-1.85, 1.9 + k * .55, .4 + k * .12), GRATING))
    g.add(tube([(-2.1, 1.7, .3), (-2.1, 4.4, .95)], .025, HIVIS, 4))
    # Wysięgnik (łamany) i ramię, siłowniki, węże
    piv = V((.3, 2.25, 1.0))
    apex = V((.3, 8.55, 4.7))
    tip = V((.3, 7.35, 9.75))
    g.add(cyl(piv - V((.5, 0, 0)), piv + V((.5, 0, 0)), .28, TRIM, 10))
    g.add(rbeam([piv, piv.lerp(apex, .45) + V((0, .1, -.25)), apex], .62, .78, CRANE, taper=(1.0, 1.05, .85)))
    back = apex + V((0, .55, -.6))
    g.add(rbeam([back, apex, apex.lerp(tip, .5) + V((0, .1, 0)), tip], .5, .55, CRANE, taper=(.9, 1, .85, .65)))
    g.add(cyl(apex - V((.42, 0, 0)), apex + V((.42, 0, 0)), .2, TRIM, 10))
    for x in (-.5, 1.1):
        g.add(hydraulic((x, 1.9, 2.05), (x * .55 + .14, 5.35, 3.15), .14, .55))
    mid = piv.lerp(apex, .55) + V((0, .5, -.35))
    g.add(hydraulic(mid, back + V((0, .05, 0)), .13, .55))
    for dx in (-.12, .12):
        g.add(tube([piv + V((dx, .5, -.1)), piv.lerp(apex, .5) + V((dx, .6, -.35)), apex + V((dx, .55, -.15)),
                    apex.lerp(tip, .5) + V((dx, .45, 0)), tip + V((dx, .3, -.1))], .035, CABLE, 5))
    g.add(box((.3, .16, .3), (.3, 8.98, 4.6), LIGHT))
    g.add(stripes((.62, 7.5, 7.6), (.57, 7.4, 9.55), 0, .3, (1, 0, 0)))
    # Elektromagnes na łańcuchach z zawieszonym pakietem auta
    hook = tip + V((0, -.35, .0))
    g.add(cyl(tip + V((-.28, -.05, 0)), tip + V((.28, -.05, 0)), .12, TRIM, 8))
    swivel = V((tip.x, 4.15, tip.z))
    g.add(chain([hook, swivel + V((0, .2, 0))], .2, .028, METAL))
    g.add(cyl(swivel - V((0, .05, 0)), swivel + V((0, .25, 0)), .14, TRIM, 8))
    my = 2.85
    for a in (90, 210, 330):
        rim = V((tip.x + .62 * math.cos(math.radians(a)), my + .48, tip.z + .62 * math.sin(math.radians(a))))
        g.add(chain([swivel - V((0, .05, 0)), rim], .18, .024, METAL))
        g.add(box((.12, .18, .08), (rim.x, rim.y - .06, rim.z), TRIM))
    g.add(cyl((tip.x, my, tip.z), (tip.x, my + .45, tip.z), .95, MACHINE, 16))
    g.add(cyl((tip.x, my - .05, tip.z), (tip.x, my, tip.z), .9, METAL, 16))
    g.add(cyl((tip.x, my + .45, tip.z), (tip.x, my + .62, tip.z), .3, TRIM, 10))
    for k in range(8):
        a = k * math.tau / 8
        c = V((tip.x + .6 * math.cos(a), my + .52, tip.z + .6 * math.sin(a)))
        g.add(box((.08, .14, .62), c, TRIM).xf(Matrix.Translation(c) @ ry(-math.degrees(a) + 90) @ Matrix.Translation(-c)))
    g.add(tube([(tip.x + .2, my + .62, tip.z), (tip.x + .45, 3.6, tip.z + .2), (tip.x + .25, 4.1, tip.z - .1),
                (tip.x + .2, 6.0, tip.z - .3), tip + V((.2, -.2, -.3))], .03, CABLE, 4))
    car = crushed_car("hatch", OLIVE, 52, .7, .05, 1, None, rust=.2)
    g.add(car.xf(tr(tip.x - .1, my - .78, tip.z) @ rz(9) @ ry(14)))
    return g


# --------------------------------------------------------------------------- wraki mechów Kurogane Arms

ARMOR, FRAME = MACHINE, TRIM


def weather(seed, amount=.35, rust=RUST, targets=(ARMOR, HIVIS)):
    off = seeded(seed + 51)

    def fn(c, n, m):
        if m not in targets:
            return m
        r = noise.noise(c * 1.25 + off) + .4 * noise.noise(c * 3.7 + off)
        if r > amount + .25:
            return PLATE
        return rust if r > amount else m
    return fn


def plate(w, h, d, ch, mat=ARMOR, taper=(1.0, 1.0), seed=0, dents=.0, rings=2):
    g = armor(w, h, d, ch, mat, taper, -h / 2, rings)
    if dents:
        g.deform(crumple(2.4, dents, seed))
    return g


def m_thigh(L, side, seed):
    g = cyl((-.34, 0, 0), (.34, 0, 0), .3, FRAME, 10)
    g.add(plate(.66, L * .78, .78, .16, ARMOR, (1.12, 1.08), seed, .025, 3).at(0, -L * .5, .02))
    g.add(plate(.06, L * .5, .5, .05, HIVIS).at(side * .35, -L * .45, .05))
    g.add(hydraulic((0, -.25, -.5), (0, -L + .25, -.45), .075, .55))
    g.add(cyl((-.12, -L * .2, .42), (-.12, -L * .75, .46), .03, CABLE, 4))
    return g


def m_shin(L, side, seed):
    g = cyl((-.38, 0, 0), (.38, 0, 0), .31, FRAME, 10)
    g.add(plate(.72, .55, .32, .12, ARMOR, (.9, .8)).at(0, -.05, .36))  # nakolannik
    g.add(plate(.8, L * .82, .9, .2, ARMOR, (.82, .78), seed + 1, .025, 3).at(0, -L * .52, -.02))
    g.add(plate(.5, L * .6, .12, .05, HIVIS, (.85, 1)).at(0, -L * .5, .45))
    g.add(hydraulic((side * .38, -.2, -.35), (side * .4, -L + .2, -.3), .07, .5))
    for k in range(3):
        g.add(box((.5, .06, .05), (0, -L * .3 - k * .14, -.48), FRAME))
    return g


def m_foot():
    g = cyl((-.3, 0, 0), (.3, 0, 0), .22, FRAME, 8)
    g.add(plate(.95, .34, 1.45, .14, ARMOR, (.85, .8)).at(0, -.2, .18))
    for x in (-.3, .3):
        g.add(plate(.34, .22, .55, .08, FRAME, (.8, .7)).at(x, -.26, .95))
    g.add(plate(.6, .25, .35, .08, FRAME).at(0, -.24, -.65))
    return g


def m_upper_arm(L, side, seed):
    g = cyl((-.3, 0, 0), (.3, 0, 0), .32, FRAME, 10)
    g.add(plate(.55, L * .8, .6, .12, ARMOR, (1.05, 1.05), seed + 2, .02).at(0, -L * .5, 0))
    g.add(cyl((-.25, -L, 0), (.25, -L, 0), .24, FRAME, 8))
    g.add(cyl((side * .3, -.2, .1), (side * .32, -L + .2, .15), .028, CABLE, 4))
    return g


def m_cannon(L):
    """Przedramię z obrotowym działkiem wzdłuż -Y."""
    g = plate(.7, L * .7, .78, .16, ARMOR, (.9, .9), 3, .02).at(0, -L * .4, 0)
    g.add(plate(.06, L * .45, .5, .04, HIVIS).at(.37, -L * .4, 0))
    g.add(cyl((0, -L * .72, 0), (0, -L * .85, 0), .34, FRAME, 10))
    for k in range(6):
        a = k * math.tau / 6
        o = V((.17 * math.cos(a), 0, .17 * math.sin(a)))
        g.add(cyl(o + V((0, -L * .82, 0)), o + V((0, -L * 1.6, 0)), .06, METAL if k % 2 else FRAME, 6))
    for y in (-L * 1.15, -L * 1.55):
        g.add(cyl((0, y, 0), (0, y - .08, 0), .27, FRAME, 10))
    g.add(box((.42, .35, .5), (-.5, -L * .35, 0), FRAME, bevel=.03))  # magazynek
    g.add(tube([(-.5, -L * .5, 0), (-.42, -L * .72, .1), (-.2, -L * .78, .15)], .07, FRAME, 6))
    return g


def m_claw(L):
    g = plate(.62, L * .75, .66, .14, ARMOR, (.85, .85), 4, .02).at(0, -L * .42, 0)
    g.add(cyl((-.25, -L * .82, 0), (.25, -L * .82, 0), .2, FRAME, 8))
    for k, (x, z) in enumerate(((-.18, .18), (.18, .18), (0, -.2))):
        d = V((0, -1, .5 if z > 0 else -.5)).normalized()
        a = V((x, -L * .85, z * .6))
        b = a + d * .5
        c = b + V((0, -.38, -z * .8))
        g.add(rbeam([a, b, c], .12, .14, FRAME, side=(1, 0, 0), taper=(1, .9, .5)))
    return g


def m_pelvis(seed):
    g = plate(1.35, .55, .95, .18, ARMOR, (1.1, 1.05), seed + 5).at(0, 0, 0)
    g.add(plate(.7, .5, .2, .08, ARMOR, (.8, 1)).at(0, -.2, .52))
    for s in (-1, 1):
        g.add(plate(.25, .6, .8, .08, ARMOR, (1, 1.1)).at(s * .82, -.25, 0))
    return g


def m_torso(seed, stripped=False):
    g = Geo()
    g.add(plate(1.2, .55, .9, .2, FRAME, (1.2, 1.15)).at(0, .25, 0))  # talia
    g.add(cyl((0, .0, 0), (0, .2, 0), .5, FRAME, 10))
    # rama wewnętrzna (widoczna, gdy brak płyt)
    g.add(box((1.7, 1.25, 1.1), (0, 1.15, 0), FRAME))
    for y in (.75, 1.05, 1.35):
        g.add(box((1.85, .08, .1), (0, y, .58), RUST))
    g.add(cyl((.0, .7, .45), (.0, 1.7, .45), .1, METAL, 6))
    for k in range(4):
        x = -.6 + k * .4
        g.add(tube([(x, .6, .55), (x + .1, .9, .7), (x - .05, 1.2, .62), (x, 1.6, .5)], .035, CABLE, 4))
    # pancerz: boki, plecy, góra; przód (płyta piersiowa) w dwóch częściach
    g.add(plate(2.15, 1.25, 1.5, .32, ARMOR, (.88, .82), seed + 6, .03, 3).at(0, 1.2, -.12))
    if stripped:
        g.add(plate(.9, 1.0, .22, .1, ARMOR, (.9, 1), seed + 8, .02).at(.55, 1.15, .7))
    else:
        for s in (-1, 1):
            g.add(plate(.95, 1.0, .25, .1, ARMOR, (.85, 1), seed + 7 + s, .025).at(s * .48, 1.15, .7))
        g.add(plate(.12, .9, .2, .04, HIVIS).at(0, 1.15, .78))
    for s in (-1, 1):
        g.add(plate(.1, .95, 1.2, .05, HIVIS, (1, .85)).at(s * 1.07, 1.2, -.1))
    # plecak reaktora i wydechy
    g.add(plate(1.4, 1.0, .65, .14, FRAME, (.9, .9)).at(0, 1.25, -.95))
    for x in (-.4, .4):
        g.add(cyl((x, 1.5, -1.15), (x, 2.35, -1.25), .13, RUST, 8))
        g.add(cyl((x, 2.3, -1.25), (x, 2.4, -1.26), .16, FRAME, 8))
    for k in range(4):
        g.add(box((1.1, .05, .06), (0, .95 + k * .14, -1.29), FRAME))
    g.add(plate(.25, .4, .35, .06, HAZARD).at(.75, 1.55, -.95))
    g.add(cyl((-.75, 1.8, -.8), (-.95, 2.9, -.9), .025, METAL, 4))  # antena
    return g


def m_head(seed, dead=True):
    g = cyl((0, 0, 0), (0, .2, 0), .3, FRAME, 8)
    g.add(plate(.95, .52, .9, .18, ARMOR, (.82, .72), seed + 9).at(0, .45, .05))
    g.add(plate(.7, .16, .25, .06, ARMOR, (1, .6)).at(0, .73, .45))
    g.add(box((.72, .11, .04), (0, .47, .52), GLASS))  # martwy wizjer
    g.add(box((.8, .04, .06), (0, .56, .53), FRAME))
    g.add(plate(.08, .3, .7, .03, HIVIS).at(.49, .45, .05))
    g.add(box((.2, .12, .12), (-.35, .62, .4), FRAME))
    return g


def m_shoulder(side, seed):
    g = cyl((0, 0, 0), (side * .35, 0, 0), .38, FRAME, 10)
    pad = plate(.85, .75, 1.05, .2, ARMOR, (.8, .85), seed + 11, .02)
    g.add(pad.at(side * .35, .2, 0))
    g.add(plate(.86, .14, 1.0, .05, HIVIS, (.8, .85)).at(side * .35, .5, 0))
    return g


def mech(scale, pose, seed=1, stripped=False, missing=None):
    """Złożenie mecha z pozą (kąty w stopniach). Zwraca (Geo, macierze stawów do dalszego użycia)."""
    L1, L2, UA, FA = 1.5, 1.45, 1.05, 1.25
    g = Geo()
    P = tr(*pose.get("pelvis_pos", (0, 0, 0))) @ ry(pose.get("yaw", 0)) @ rx(pose.get("pelvis", 0)) @ rz(
        pose.get("roll", 0))
    g.add(m_pelvis(seed).xf(P))
    for side, key in ((1, "l"), (-1, "r")):
        H = P @ tr(side * .78, -.1, 0) @ rx(pose[key + "_hip"]) @ rz(side * pose.get(key + "_hip_out", 0))
        g.add(m_thigh(L1, side, seed + side).xf(H))
        K = H @ tr(0, -L1, 0) @ rx(pose[key + "_knee"])
        g.add(m_shin(L2, side, seed + 2 * side).xf(K))
        A = K @ tr(0, -L2, 0) @ rx(pose[key + "_ankle"])
        g.add(m_foot().xf(A))
    W = P @ tr(0, .3, 0) @ rx(pose.get("waist", 0)) @ rz(pose.get("waist_roll", 0))
    g.add(m_torso(seed, stripped).xf(W))
    Hd = W @ tr(0, 1.85, .25) @ rx(pose.get("head", 0)) @ rz(pose.get("head_roll", 0))
    g.add(m_head(seed).xf(Hd))
    joints = {}
    for side, key in ((1, "l"), (-1, "r")):
        S = W @ tr(side * 1.12, 1.45, -.05)
        if missing == key:
            # urwany bark: kikut, wiszące kable, poszarpana płyta
            g.add(cyl((0, 0, 0), (side * .3, 0, 0), .3, FRAME, 8).xf(S))
            for k in range(3):
                g.add(tube([(side * .2, .1 - k * .1, -.1 + k * .1), (side * .45, -.2 - k * .05, .1),
                            (side * .55, -.7 - k * .2, .15 + k * .05)], .04, CABLE, 4).xf(S))
            g.add(plate(.4, .5, .9, .1, RUST, (.6, .9), seed + 30, .04).xf(S @ tr(side * .2, .35, 0) @ rz(side * 25)))
            joints[key] = S
            continue
        g.add(m_shoulder(side, seed).xf(S))
        U = S @ tr(side * .35, 0, 0) @ rx(pose[key + "_sh"]) @ rz(side * pose.get(key + "_sh_out", 0))
        g.add(m_upper_arm(UA, side, seed).xf(U))
        E = U @ tr(0, -UA, 0) @ rx(pose[key + "_el"])
        g.add((m_cannon(FA) if key == "r" else m_claw(FA)).xf(E))
        joints[key] = S
    g.paint(weather(seed))
    g.xf(sc(scale))
    return g, joints


def detached_arm(kind, seed, side=-1):
    g = m_shoulder(side, seed)
    U = tr(side * .35, 0, 0) @ rx(-20)
    g.add(m_upper_arm(1.05, side, seed).xf(U))
    E = U @ tr(0, -1.05, 0) @ rx(-35)
    g.add((m_cannon(1.25) if kind == "cannon" else m_claw(1.25)).xf(E))
    for k in range(3):
        g.add(tube([(side * .1, 0, -.1 + k * .1), (-side * .3, .1, .1 + k * .1), (-side * .6, -.1, .3 + k * .1)],
                   .04, CABLE, 4))
    g.paint(weather(seed + 3))
    return g


def mech_fallen():
    s = .82
    pose = {"pelvis": 0, "l_hip": -28, "l_knee": 40, "l_ankle": 25, "r_hip": -6, "r_knee": 12, "r_ankle": 15,
            "l_hip_out": 7, "r_hip_out": 3, "waist": -6, "waist_roll": 6, "head": 20, "head_roll": 30,
            "l_sh": -10, "l_sh_out": 12, "l_el": -50, "r_sh": 0, "r_el": 0}
    body, _ = mech(1.0, pose, seed=61, missing="r")
    # na plecach, przetoczony na bok; głowa w -X
    body.xf(rx(-24) @ ry(90) @ rx(-90))
    body.xf(sc(s))
    lo, hi = body.bounds()
    body.at(0, -lo.y - .25, 0)
    g = Geo().add(body)
    arm = detached_arm("cannon", 62)
    arm.xf(sc(s))
    arm.xf(tr(-1.3, .4, 1.55) @ ry(96) @ rz(84))
    g.add(arm)
    # oderwane płyty pancerza i kable na ziemi
    for k, (x, z, a) in enumerate(((1.8, -1.2, 20), (-2.3, 1.1, -35))):
        p = plate(.8, .12, .6, .08, ARMOR, (1, 1), 70 + k, .03).xf(tr(x, .06, z) @ ry(a) @ rz(8))
        g.add(p.paint(weather(70 + k)))
    g.add(tube([(-.2, .6, .9), (-.5, .2, 1.2), (-.9, .06, 1.35), (-1.4, .1, 1.2)], .045, CABLE, 4))
    g.deform(lambda p: V((p.x, max(p.y, 0.0), p.z)))
    return g


def mech_kneel():
    s = 1.17
    pose = {"pelvis": 10, "l_hip": -84, "l_knee": 86, "l_ankle": -12, "r_hip": 14, "r_knee": 80, "r_ankle": 55,
            "l_hip_out": 6, "r_hip_out": 3, "waist": 36, "waist_roll": -6, "head": 18, "head_roll": -10,
            "r_sh": -52, "r_sh_out": 6, "r_el": -2, "l_sh": 0, "l_el": 0, "yaw": 0}
    body, joints = mech(1.0, pose, seed=71, stripped=True, missing="l")
    body.xf(sc(s))
    lo, hi = body.bounds()
    body.at(0, -lo.y, 0)
    g = Geo().add(body)
    # zdjęte płyty i ramię leżące obok (rozbiórka)
    arm = detached_arm("claw", 72, side=1)
    arm.xf(tr(1.9, .45, -1.0) @ ry(160) @ rz(-84) @ sc(s * .95))
    g.add(arm)
    for k, (x, z, a, tilt) in enumerate(((-1.7, 1.7, 30, 6), (-2.2, .1, -10, 75), (1.4, 1.9, 60, 4))):
        p = plate(1.1, .14, .8, .1, ARMOR, (1, 1), 80 + k, .03)
        p.xf(tr(x, .4 if tilt > 45 else .08, z) @ ry(a) @ rx(tilt))
        g.add(p.paint(weather(80 + k)))
    # podpora pod korpusem: kozioł z dwuteowników i łańcuch wciągnika
    g.deform(lambda p: V((p.x, max(p.y, 0.0), p.z)))
    return g


BUILDERS = {
    "junk_crushed_car_a": lambda: build_crushed("a"),
    "junk_crushed_car_b": lambda: build_crushed("b"),
    "junk_crushed_car_c": lambda: build_crushed("c"),
    "junk_car_stack": build_car_stack,
    "junk_scrap_heap_large": lambda: scrap_heap(True),
    "junk_scrap_heap_small": lambda: scrap_heap(False),
    "junk_tire_pile": tire_pile,
    "junk_bale_a": lambda: bale(101),
    "junk_bale_b": lambda: bale(202),
    "junk_bale_c": lambda: bale(303),
    "junk_car_crusher": car_crusher,
    "junk_magnet_crane": magnet_crane,
    "junk_mech_hulk_fallen": mech_fallen,
    "junk_mech_hulk_kneel": mech_kneel,
}

BUDGET = {
    "junk_crushed_car_a": 1800, "junk_crushed_car_b": 1800, "junk_crushed_car_c": 1800,
    "junk_car_stack": 6000, "junk_scrap_heap_large": 6000, "junk_scrap_heap_small": 2500,
    "junk_tire_pile": 2800, "junk_bale_a": 1500, "junk_bale_b": 1500, "junk_bale_c": 1500,
    "junk_car_crusher": 6000, "junk_magnet_crane": 6000, "junk_mech_hulk_fallen": 5000,
    "junk_mech_hulk_kneel": 6000,
}


# --------------------------------------------------------------------------- wyjście

def finish(geo, center=True):
    """Środek AABB w x = z = 0, spód na y = 0."""
    lo, hi = geo.bounds()
    if center:
        geo.at(-(lo.x + hi.x) / 2, -lo.y, -(lo.z + hi.z) / 2)
    else:
        geo.at(0, -lo.y, 0)
    return geo


def emit(name, geo):
    root = ba._port_root(name)
    palette()
    groups = {}
    for i, face in enumerate(geo.f):
        groups.setdefault(geo.m[i], []).append(i)
    for mat in sorted(groups):
        remap = {}
        verts, faces, smooth = [], [], []
        for i in groups[mat]:
            idx = []
            for k in geo.f[i]:
                if k not in remap:
                    remap[k] = len(verts)
                    verts.append(ba._city_point(geo.v[k]))
                idx.append(remap[k])
            faces.append(idx)
            smooth.append(geo.s[i])
        stem = mat.removeprefix("mat_")
        me = bpy.data.meshes.new(stem)
        me.from_pydata(verts, [], faces)
        me.validate(clean_customdata=False)
        for poly, flag in zip(me.polygons, smooth):
            poly.use_smooth = flag
        obj = bpy.data.objects.new(stem, me)
        bpy.context.scene.collection.objects.link(obj)
        obj.data.materials.append(ba.material(mat))
        ba.set_parent(obj, root)
    return root


def render(root, path, direction=(.85, .5, 1.0), size=720, background=(.62, .64, .68)):
    scene = ba._preview_scene((size, size), background)
    scene.display.shading.cavity_type = "BOTH"
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in root.children for v in o.data.vertices]
    lo = V(tuple(min(p[i] for p in pts) for i in range(3)))
    hi = V(tuple(max(p[i] for p in pts) for i in range(3)))
    center = (lo + hi) / 2
    radius = max((hi - lo).length / 2, .1)
    cam = ba._preview_camera(scene, center, ba._city_point(direction), radius * 2.7, 50)
    cam.data.clip_end = 2000
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)


def metrics(name, geo):
    lo, hi = geo.bounds()
    return {"size": [round(hi[i] - lo[i], 3) for i in range(3)], "min": [round(c, 3) for c in lo],
            "max": [round(c, 3) for c in hi], "triangles": geo.tris(), "materials": sorted(set(geo.m))}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--no-preview", action="store_true")
    parser.add_argument("--views", type=Path, help="dodatkowe ujęcia (bok, tył) do przeglądu")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    selected = [n for n in args.only.split(",") if n] or list(BUILDERS)
    unknown = set(selected) - BUILDERS.keys()
    if unknown:
        parser.error("Nieznane modele: " + ", ".join(sorted(unknown)))
    out = Path(ba.OUT_DIR) / "city"
    previews = Path(ba.PREVIEW_DIR) / "city"
    out.mkdir(parents=True, exist_ok=True)
    previews.mkdir(parents=True, exist_ok=True)
    for name in selected:
        ba.reset_scene()
        geo = finish(BUILDERS[name](), center=name != "junk_magnet_crane")
        info = metrics(name, geo)
        if info["triangles"] > BUDGET[name]:
            raise ValueError(f"{name}: {info['triangles']} > {BUDGET[name]} tri")
        root = emit(name, geo)
        ba.export_glb(root, str(out / (name + ".glb")), animations=False)
        print("JUNK_METRICS " + name + " " + json.dumps(info), flush=True)
        if not args.no_preview:
            render(root, previews / (name + ".png"))
        if args.views:
            args.views.mkdir(parents=True, exist_ok=True)
            for view, d in (("side", (0.02, .25, 1.0)), ("back", (-.9, .45, -1.0)), ("top", (.3, 1.0, .5))):
                render(root, args.views / f"{name}-{view}.png", d)


if __name__ == "__main__":
    main()
