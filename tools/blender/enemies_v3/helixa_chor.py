"""Helixa i Chor v3: sterylna biel o miekkich, medycznych krzywiznach oraz szaty i maski Choru.

Czesci powstaja z czterech cegielek:
    pad      gladka plyta o zaokraglonych rogach lezaca na ciele (promienie z osi tulowia, ramienia albo nogi)
    Orb      bryla kopulasta (helm, maska) z latami `patch` lezacymi dokladnie na jej powierzchni (wizjer, rama)
    cloth    tkanina ze skora wzieta z najblizszych wierzcholkow ciala (gora plaszcza, rekawy, weze)
    k.coat   poly plaszcza z zestawu
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

import enemies_v2
from enemy_kit import (BELLY, CHEST, DARK, GLOW, GREEN, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TAU, TORSO, limb)

SKIN = "mat_lind_skin"
UP, FRONT = Vector((0, 0, 1)), Vector((0, -1, 0))
CHESTS = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")


# ------------------------------------------------------------------------------------------ cegielki

def lerp(a, b, t):
    return a + (b - a) * t


def table(rows, z):
    """Interpolacja wiersza [(z, a, b, ...)] w punkcie z (gladka: Hermite z nachyleniami sasiadow)."""
    if z <= rows[0][0]:
        return rows[0][1:]
    if z >= rows[-1][0]:
        return rows[-1][1:]
    i = next(i for i in range(len(rows) - 1) if rows[i + 1][0] >= z)
    p, q = rows[i], rows[i + 1]
    o, r = rows[max(i - 1, 0)], rows[min(i + 2, len(rows) - 1)]
    h = q[0] - p[0]
    t = (z - p[0]) / h
    out = []
    for c in range(1, len(p)):
        m0 = (q[c] - o[c]) / (q[0] - o[0]) * h
        m1 = (r[c] - p[c]) / (r[0] - p[0]) * h
        out.append((2 * t ** 3 - 3 * t * t + 1) * p[c] + (t ** 3 - 2 * t * t + t) * m0
                   + (3 * t * t - 2 * t ** 3) * q[c] + (t ** 3 - t * t) * m1)
    return out


def rounded(u, v, r):
    """Kwadrat 0..1 -> kwadrat o zaokraglonych rogach w -1..1 (r = 1: kolo)."""
    x, y = 2 * u - 1, 2 * v - 1
    return x * math.sqrt(1 - r * y * y / 2), y * math.sqrt(1 - r * x * x / 2)


class Axis:
    """Os, z ktorej promienie szukaja powierzchni ciala: tulow (z), ramie (x), noga (z)."""

    def __init__(self, k, bones, center, ref, side):
        self.k, self.bones, self.center, self.ref, self.side = k, bones, center, ref, side

    def dir(self, a):
        return self.ref * math.cos(a) + self.side * math.sin(a)

    def radius(self, t, a):
        c, d = self.center(t), self.dir(a)
        hit, _, _, _ = self.k._tree(self.bones).ray_cast(c + d * .4, -d, .4)
        if hit:
            return (hit - c).length
        hit, _ = self.k.surface(c + d * .16, self.bones)
        return max(.03, (hit - c).dot(d))


def torso(k, bones=TORSO):
    return Axis(k, bones, lambda z: Vector((0, table([(.9, .02), (1.1, 0), (1.3, .012), (1.42, .02), (1.52, .035)], z)[0], z)),
                FRONT, Vector((1, 0, 0)))


def arm(k, side, sign, bones=None):
    b = limb(side)
    return Axis(k, bones or (b["upper_arm"], b["forearm"], b["hand"]), lambda x: Vector((sign * x, .068, 1.439)), UP, FRONT)


def leg(k, side, sign, bones=None):
    b = limb(side)
    return Axis(k, bones or (b["thigh"], b["shin"]),
                lambda z: Vector((sign * .091, table([(.1, .045), (.3, .03), (.5, .005), (.9, .0)], z)[0], z)),
                FRONT, Vector((sign, 0, 0)))


def pad(k, name, bone, axis, t, a, lift=.012, thick=.010, bulge=.0, rnd=.75, nu=7, nv=7, mat=SHELL, trim=None,
        shape=None, smooth=46, soft=3):
    """Plyta na ciele: t = (od, do) wzdluz osi, a = (od, do) stopnie wokol osi (0 = `ref`, dodatnie = `side`)."""
    a0, a1 = map(math.radians, a)
    n, m = 10, 14
    grid = [[axis.radius(lerp(t[0], t[1], j / n), lerp(a0, a1, i / m)) for i in range(m + 1)] for j in range(n + 1)]
    for _ in range(soft):
        grid = [[(2 * grid[j][i] + grid[max(j - 1, 0)][i] + grid[min(j + 1, n)][i] + grid[j][max(i - 1, 0)]
                  + grid[j][min(i + 1, m)]) / 6 for i in range(m + 1)] for j in range(n + 1)]

    def point(u, v):
        x, y = rounded(u, v, rnd)
        fu, fv = (x + 1) / 2 * m, (y + 1) / 2 * n
        i, j = min(int(fu), m - 1), min(int(fv), n - 1)
        r = lerp(lerp(grid[j][i], grid[j][i + 1], fu - i), lerp(grid[j + 1][i], grid[j + 1][i + 1], fu - i), fv - j)
        r += lift + thick + bulge * (1 - x * x) * (1 - y * y) + (shape(x, y) if shape else 0)
        return axis.center(lerp(t[0], t[1], (y + 1) / 2)) + axis.dir(lerp(a0, a1, (x + 1) / 2)) * r
    def on(at, deg, extra=0.0):
        """Punkt na wierzchu ostatniej plyty (wspolrzedne jak `t`, `a`): linie i nity leza dokladnie na niej."""
        u = (math.radians(deg) - a0) / (a1 - a0)
        v = (at - t[0]) / (t[1] - t[0])
        fu, fv = min(max(u, 0), 1) * m, min(max(v, 0), 1) * n
        i, j = min(int(fu), m - 1), min(int(fv), n - 1)
        r = lerp(lerp(grid[j][i], grid[j][i + 1], fu - i), lerp(grid[j + 1][i], grid[j + 1][i + 1], fu - i), fv - j)
        x, y = 2 * u - 1, 2 * v - 1
        r += lift + thick + bulge * (1 - x * x) * (1 - y * y) + (shape(x, y) if shape else 0) + extra
        return axis.center(at) + axis.dir(math.radians(deg)) * r
    pad.on = on
    bm = k.patch(point, nu, nv, thick, 1 if trim else None)
    return k.add(name, bone, bm, (mat, trim) if trim else mat, smooth)


def sheet(k, name, bone, axis, path, lift=.016, thick=.007, nu=3, nv=8, mat=DARK, trim=None, smooth=46, bow=.0):
    """Klapa, szarfa, listwa na ciele: path = [(t wzdluz osi, kat od, kat do)] od gory do dolu."""
    rows = [(i / (len(path) - 1), *p) for i, p in enumerate(path)]

    def point(u, v):
        at, a, b = table(rows, v)
        w = math.radians(lerp(a, b, u))
        return axis.center(at) + axis.dir(w) * (axis.radius(at, w) + lift + thick + bow * (1 - (2 * u - 1) ** 2))
    return k.add(name, bone, k.patch(point, nu, nv, thick, 1 if trim else None), (mat, trim) if trim else mat, smooth)


def egg(rx, front, back, up, down, p=2.2, chin=.3, sweep=0.0):
    """Ksztalt czaszki / helmu: polosie w szesciu kierunkach, zwezenie podbrodka, odchylenie czubka do tylu."""
    def fn(d):
        ry, rz = front if d.y < 0 else back, up if d.z > 0 else down
        q = (abs(d.x / rx) ** p + abs(d.y / ry) ** p + abs(d.z / rz) ** p) ** (-1 / p)
        v = d * q
        low, high = max(0, -v.z / down), max(0, v.z / up)
        v.x *= 1 - chin * low ** 1.6
        v.y += sweep * high ** 1.5
        return v
    return fn


class Orb:
    """Bryla z kierunkow: `fn(kierunek)` -> punkt; az = stopnie od przodu ku +X, el = stopnie w gore."""

    def __init__(self, k, center, fn):
        self.k, self.c, self.fn = k, Vector(center), fn

    def raw(self, az, el):
        a, e = math.radians(az), math.radians(max(-89.9, min(89.9, el)))
        return self.c + self.fn(Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))))

    def at(self, az, el, lift=0.0):
        p = self.raw(az, el)
        n = (self.raw(az + 1, el) - self.raw(az - 1, el)).cross(self.raw(az, el + 1) - self.raw(az, el - 1)).normalized()
        return p + n * lift

    def mesh(self, seg=22, rings=12, low=-90, high=90):
        bm = bmesh.new()
        rows = []
        for r in range(rings + 1):
            el = lerp(low, high, r / rings)
            if abs(el) > 89:
                rows.append([bm.verts.new(self.raw(0, el))])
            else:
                rows.append([bm.verts.new(self.raw(360 * (i + .5) / seg, el)) for i in range(seg)])
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                bm.faces.new(list(dict.fromkeys(f)))
        for row, flip in ((rows[0], True), (rows[-1], False)):
            if len(row) > 1:
                bm.faces.new(row[::-1] if flip else row)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def sheet(self, az, el, lift=.004, thick=.008, rnd=.8, nu=10, nv=4, trim=False, bend=0.0, shape=None):
        """Lata na powierzchni (bmesh); `bend` opuszcza konce [stopnie]."""
        def point(u, v):
            x, y = rounded(u, v, rnd)
            extra = shape(x, y) if shape else 0
            return self.at(lerp(*az, (x + 1) / 2), lerp(*el, (y + 1) / 2) - bend * x * x, lift + extra)
        return self.k.patch(point, nu, nv, thick, 1 if trim else None)

    def patch(self, name, bone, az, el, lift=.004, thick=.008, rnd=.8, nu=10, nv=4, mat=DARK, trim=None, bend=0.0,
              shape=None, smooth=46):
        return self.k.add(name, bone, self.sheet(az, el, lift, thick, rnd, nu, nv, bool(trim), bend, shape),
                          (mat, trim) if trim else mat, smooth)

    def line(self, name, bone, path, radius=.004, mat=GLOW, lift=.002, sides=5, steps=3):
        """Cienka rurka po powierzchni: path = [(az, el)]."""
        return self.k.hose(name, bone, [self.at(a, e, lift) for a, e in path], radius, mat, sides, steps)


class Turn(Orb):
    """Bryla obrotowa (dzwon, zbiornik): `el` to wysokosc w centymetrach, `profile` = [(z cm, promien m)]."""

    def __init__(self, k, center, profile):
        self.k, self.c, self.profile = k, Vector(center), profile

    def raw(self, az, el):
        r = table(self.profile, el)[0]
        a = math.radians(az)
        return self.c + Vector((r * math.sin(a), -r * math.cos(a), el / 100))


def cap(k, radii, span=80, rnd=.9, thick=.012, nu=8, nv=8, trim=True, ribs=0, depth=.004):
    """Czasza (naramiennik-muszla) o owalnym obrysie, wypukla ku +Z; `ribs` = promieniste zebra muszli."""
    s = math.sin(math.radians(span))

    def point(u, v):
        x, y = rounded(u, v, rnd)
        r = min(1, math.hypot(x, y))
        flute = depth * r * math.cos(ribs * math.atan2(y, x)) if ribs else 0
        return ((radii[0] + flute) * x * s, (radii[1] + flute) * y * s, radii[2] * math.sqrt(max(0, 1 - (r * s) ** 2)))
    return k.patch(point, nu, nv, thick, 1 if trim else None)


def torus(rx, ry, tube, seg=18, sides=6, arc=(0, 360), taper=0.0, flat=1.0):
    """Obrecz wokol Z: luk w stopniach (0 = przod, dodatnie ku +X), `taper` zwezenie koncow, `flat` wysokosc przekroju."""
    closed = arc[1] - arc[0] >= 360
    bm = bmesh.new()
    rings = []
    for i in range(seg if closed else seg + 1):
        t = i / seg
        a = math.radians(lerp(*arc, t))
        w = tube * (1 - taper * abs(2 * t - 1) ** 2.5)
        n = Vector((math.sin(a), -math.cos(a), 0))
        c = Vector((rx * n.x, ry * n.y, 0))
        rings.append([bm.verts.new(c + n * w * math.cos(TAU * j / sides) + UP * w * flat * math.sin(TAU * j / sides))
                      for j in range(sides)])
    for a, b in list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else []):
        for j in range(sides):
            q = (j + 1) % sides
            bm.faces.new((a[j], a[q], b[q], b[j]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def pill(k, r, half, sides=12, ends=3, flat=1.0):
    """Kapsulka wzdluz Z: polkule o promieniu r, cala dlugosc 2 * (half + r * flat)."""
    prof = [(-half - r * flat * math.cos(math.radians(90 * i / ends)), max(.0005, r * math.sin(math.radians(90 * i / ends))))
            for i in range(ends + 1)]
    return k.lathe(prof + [(-z, q) for z, q in reversed(prof)], sides)


def toward(bm, direction):
    """Obraca bryle zbudowana wzdluz +Z w podanym kierunku."""
    bm.transform(Vector(direction).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return bm


def forward(bm):
    """+Z bryly -> -Y (lufa, trzonek); +Y bryly -> +Z."""
    bm.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    return bm


def put(k, name, bone, bm, mat, loc=(0, 0, 0), to=None, smooth=42, rot=(0, 0, 0)):
    return k.add(name, bone, toward(bm, to) if to else bm, mat, smooth, loc, rot)


# ------------------------------------------------------------------------------------------ tkaniny

def body_weights(k, p, allowed, near=6):
    """Wagi skory z najblizszych wierzcholkow ciala, ograniczone do kosci `allowed`."""
    cache = k.__dict__.setdefault("_weight_trees", {})
    key = tuple(sorted(allowed))
    if key not in cache:
        idx = [i for i, o in enumerate(k.owner) if o in allowed]
        tree = KDTree(len(idx))
        for i in idx:
            tree.insert(k.points[i], i)
        tree.balance()
        cache[key] = tree
    total = {}
    for _, i, dist in cache[key].find_n(Vector(p), near):
        for g in k.source.data.vertices[i].groups:
            bone = k.groups[g.group]
            if bone in allowed:
                total[bone] = total.get(bone, 0) + g.weight / (dist + .01)
    s = sum(total.values()) or 1
    return {b: w / s for b, w in total.items()}


def skinned(k, name, bm, mats, weight, smooth=60):
    """Obiekt ze skora: `weight(punkt)` -> {kosc: waga}."""
    obj = k._object(name, bm, mats, smooth)
    for v in obj.data.vertices:
        for bone, w in weight(v.co).items():
            if w > .002:
                (obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)).add([v.index], w, "REPLACE")
    obj.parent = k.rig
    obj.modifiers.new("skin", "ARMATURE").object = k.rig
    return obj


def cloth(k, name, rows, mats, weight, outward, ink=None, closed=False, lining=.006, smooth=60):
    """Siatka wierszy punktow: strona zewnetrzna + podszewka; `outward(p)` wskazuje kierunek na zewnatrz."""
    bm = bmesh.new()
    n = len(rows[0])
    span = n if closed else n - 1
    face = [[bm.verts.new(p) for p in row] for row in rows]
    faces = []
    for r in range(len(rows) - 1):
        for c in range(span):
            d = (c + 1) % n
            f = bm.faces.new((face[r][c], face[r][d], face[r + 1][d], face[r + 1][c]))
            f.material_index = int(bool(ink and ink(r, c)))
            faces.append(f)
    bm.normal_update()
    if sum(f.normal.dot(outward(f.calc_center_median())) * f.calc_area() for f in faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=faces)
        bm.normal_update()
    if lining:
        inner = [[bm.verts.new(v.co - v.normal * lining) for v in row] for row in face]
        twin = {a: b for ra, rb in zip(face, inner) for a, b in zip(ra, rb)}
        for f in faces:
            g = bm.faces.new([twin[v] for v in reversed(f.verts)])
            g.material_index = f.material_index
    return skinned(k, name, bm, mats, weight, smooth)


def bodice(k, name, z, a=(0, 360), lift=.016, mat=SHELL, trim=None, cols=24, rows=8, folds=0, depth=.006, flare=None,
           edges=(True, True), hem=True, soft=3, bones=TORSO, lining=0, neck=(.098, .094), top=False):
    """Gora plaszcza / szaty: tkanina na tulowiu od z[0] do z[1]; `a` = zakres katow (rozciecie z przodu)."""
    ax = torso(k, bones)
    closed = a[1] - a[0] >= 360
    n = cols if closed else cols + 1
    levels = [lerp(z[0], z[1], r / rows) for r in range(rows + 1)]
    ang = [math.radians(lerp(*a, c / cols)) for c in range(n)]
    grid = [[ax.radius(h, w) for w in ang] for h in levels]
    for _ in range(soft):
        grid = [[(2 * grid[j][i] + grid[max(j - 1, 0)][i] + grid[min(j + 1, rows)][i]
                  + grid[j][(i - 1) % n if closed else max(i - 1, 0)]
                  + grid[j][(i + 1) % n if closed else min(i + 1, n - 1)]) / 6 for i in range(n)] for j in range(rows + 1)]
    out = []
    for j, h in enumerate(levels):
        t = j / rows
        out.append([ax.center(h) + ax.dir(w) * (grid[j][i] + lift + (flare(t, w) if flare else 0)
                    + depth * math.cos(folds * w)) for i, w in enumerate(ang)])

    def ink(r, c):
        return bool(trim) and ((hem and r == 0) or (top and r == rows - 1) or (not closed and ((c == 0 and edges[0]) or (c == cols - 1 and edges[1]))))
    if neck:  # barki schodza sie do kolnierza, wiec z gory nie widac ciala
        for t, h in ((.55, z[1] + .020), (1, z[1] + .032)):
            out.append([out[rows][i].lerp(Vector((0, .032, h)) + Vector((neck[0] * math.sin(w), -neck[1] * math.cos(w), 0)), t)
                        for i, w in enumerate(ang)])
            for q in out[-1]:
                q.z = h - .012 * (1 - t)
    allowed = set(bones)

    def on(h, deg, extra=0.0):
        w = math.radians(deg)
        return ax.center(h) + ax.dir(w) * (extra + lift + table([(q, row[min(range(n), key=lambda i: abs(math.remainder(
            ang[i] - w, TAU)))]) for q, row in zip(levels, grid)], h)[0])
    bodice.on = on
    return cloth(k, name, out, (mat, trim) if trim else mat, lambda p: body_weights(k, p, allowed),
                 lambda p: Vector((p.x, p.y - .015, .05)), ink, closed, lining)


def sleeve(k, name, side, sign, x=(.17, .70), r=(.082, .085), sag=.0, reach=.0, folds=5, depth=.005, mat=SHELL,
           trim=None, rows=8, cols=14, power=1.5, squash=.92, smooth=60, seam=None, lining=.005):
    """Rekaw od barku do nadgarstka. `sag` obwisanie (ku tylowi reki), `reach` wydluzenie obwislej strony [m]."""
    b = limb(side)
    down = Vector((0, .80, -.60))
    allowed = {b["upper_arm"], b["forearm"], b["shoulder"], CHEST}
    levels = [i / rows for i in range(rows + 1)]
    if trim:
        levels = sorted({*levels, 1 - .022 / (x[1] - x[0])})
    out = []
    for t in levels:
        row = []
        for c in range(cols):
            a = TAU * c / cols
            d = UP * math.cos(a) + FRONT * math.sin(a)
            low = max(0, d.dot(down))
            rad = lerp(r[0], r[1], t ** power) + depth * (.4 + .6 * t) * math.cos(folds * a + 3 * t) + .006 * math.sin(t * 19)
            row.append(Vector((sign * (lerp(x[0], x[1], t) + reach * low * t ** 2), .068, 1.439))
                       + d * rad * squash + down * sag * low * t ** 2)
        out.append(row)
    # Zaokraglona glowka rekawa: po opuszczeniu ramienia nie widac dziury miedzy rekawem a barkiem.
    mid = Vector((sign * x[0], .068, 1.439))
    out.insert(0, [mid + (q - mid) * .55 - Vector((sign * .030, 0, 0)) for q in out[0]])

    def weight(p):
        q = abs(p.x)
        if q < .30:
            return body_weights(k, p, allowed)
        bend = max(0, min(1, (q - .415) / .10))
        return {b["upper_arm"]: 1 - bend, b["forearm"]: bend}
    last = len(levels) - 1

    def ink(row, c):
        return bool(trim) and (row == last or (seam is not None and c == seam))
    return cloth(k, name, out, (mat, trim) if trim else mat, weight, lambda p: Vector((0, p.y - .068, p.z - 1.439)), ink, True,
                 lining, smooth)


def skin_hose(k, name, points, radius, mat=DARK, bones=None, sides=6, steps=4):
    """Waz, ktory gnie sie z cialem (np. z plecow do dloni)."""
    allowed = set(bones)
    return skinned(k, name, k.tube(points, radius, sides, steps), mat, lambda p: body_weights(k, p, allowed, 10))


def boots(k, side, sign, mat=DARK, toe=SHELL, top=.115, sole=DARK):
    b = limb(side)
    foot = (b["foot"], b["toe"])
    k.shell(f"boot_{side}", (*foot, b["shin"]), b["foot"], mat, [((0, 0, top), (0, 0, 1))], .010, .010, facet=8, smooth=50)
    k.shell(f"sole_{side}", foot, b["foot"], sole, [((0, 0, .026), (0, 0, 1))], .019, .010, facet=16)
    if toe:
        k.shell(f"toe_cap_{side}", foot, b["foot"], toe, [((0, -.070, 0), (0, 1, .5)), ((0, 0, .030), (0, 0, -1))],
                .016, .008, facet=7, smooth=55)


HAND_CUT = 620  # trojkaty zdejmowane z dloni (z ok. 1300)


def strip(k, hidden):
    """Usuwa sciany ciala calkiem przykryte strojem: nic nie przebija przez tkanine, a budzet idzie w stroj.

    `hidden(punkt, kosc)` w ukladzie riga; sciana znika, gdy przykryte sa wszystkie jej wierzcholki.
    """
    body = bpy.data.objects["armored_body"]
    names = [g.name for g in body.vertex_groups]
    owner = [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else "" for v in body.data.vertices]
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    cover = [hidden(v.co, owner[v.index]) for v in bm.verts]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(cover[v.index] for v in f.verts)], context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    fingers = body.vertex_groups.new(name="_palce")
    count = 0
    for v in body.data.vertices:
        if v.groups and names[max(v.groups, key=lambda g: g.weight if g.group < len(names) else 0).group].startswith(
                ("DEF-f_", "DEF-thumb", "DEF-hand")):
            fingers.add([v.index], 1, "REPLACE")
            count += 1
    mod = body.modifiers.new("palce", "DECIMATE")
    mod.vertex_group, mod.vertex_group_factor, mod.use_collapse_triangulate = "_palce", 10, True
    mod.ratio = 1 - HAND_CUT / max(1, len(body.data.polygons))
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    body.vertex_groups.remove(body.vertex_groups["_palce"])
    left = {}
    for f in body.data.polygons:
        left[owner_of(body, names, f)] = left.get(owner_of(body, names, f), 0) + 1
    print("[neoryder] cialo zostaje:", sorted(left.items(), key=lambda t: -t[1])[:12])


def owner_of(body, names, f):
    v = body.data.vertices[f.vertices[0]]
    return names[max(v.groups, key=lambda g: g.weight).group].replace("DEF-", "") if v.groups else ""


def head_and_feet(p, bone):
    return (bone == HEAD and p.z > 1.60) or (bone[:8] in ("DEF-foot", "DEF-toe.") and p.z < .085)


# ------------------------------------------------------------------------------------------ bron w dloni

def held(k, name, bm, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), smooth=42):
    """Czesc broni w ukladzie wezla dloni / karabinu / palki."""
    obj = k._object(name, bm, mat, smooth)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Translation(Vector(loc)) @ k.api._enemy_rot(*rot)
    return obj


def drop(*names):
    for name in names:
        obj = bpy.data.objects.get(name)
        if obj:
            bpy.data.objects.remove(obj, do_unlink=True)


def recenter(root):
    """Poczatek ukladu pulsujacych czesci w ich srodku: gra skaluje je w zapowiedzi ciosu (`EnemyView`)."""
    for name in ("visor", "baton_tip", "chest_core", "temple_implant"):
        obj = next((o for o in root.children_recursive if o.name == name and o.type == "MESH"), None)
        if not obj:
            continue
        lo = Vector([min(v.co[i] for v in obj.data.vertices) for i in range(3)])
        hi = Vector([max(v.co[i] for v in obj.data.vertices) for i in range(3)])
        c = (lo + hi) / 2
        obj.data.transform(Matrix.Translation(-c))
        obj.matrix_basis = obj.matrix_basis @ Matrix.Translation(c)
    bpy.context.view_layer.update()


def white_rifle(k, rig, root):
    """Karabin Helixy: bialy strak o oplywowym przekroju, ampulka plynu zamiast magazynka."""
    drop("rifle_body", "rifle_light_-1", "rifle_light_1")
    rifle = bpy.data.objects["rifle"]
    body = k.hull([(-.300, .012, .026, .012), (-.285, .024, .050, .008), (-.200, .030, .058, .010), (-.080, .033, .054, .026),
                   (.060, .036, .056, .034), (.220, .036, .054, .038), (.350, .030, .042, .046), (.405, .020, .026, .050)],
                  14, 2.5)
    held(k, "rifle_body", forward(body), SHELL, rifle, smooth=60)
    held(k, "rifle_barrel", forward(k.lathe([(.39, .021), (.47, .021), (.475, .015), (.615, .015), (.62, .024), (.695, .024),
                                             (.71, .017)], 10)), DARK, rifle, (0, 0, .05))
    held(k, "rifle_grip", k.block((.034, .050, .120), .010, (1, 1.15)), DARK, rifle, (0, .028, -.066), (-14, 0, 0))
    held(k, "rifle_rail", forward(k.hull([(-.06, .010, .008, .100), (-.04, .013, .018, .100), (.20, .013, .018, .100),
                                          (.23, .010, .008, .096)], 8, 3)), DARK, rifle, smooth=60)
    held(k, "rifle_mag", pill(k, .023, .034, 10), GLOW, rifle, (0, -.150, -.045), (-12, 0, 0), 60)
    for i, z in enumerate((-.004, -.090)):
        held(k, f"rifle_clamp_{i}", k.lathe([(-.010, .029), (.010, .029)], 10), DARK, rifle,
             (0, -.150 + (z + .045) * .21, z), (-12, 0, 0))
    for s in (-1, 1):
        held(k, f"rifle_light_{s}", k.tube([(s * .0345, .16, .030), (s * .0365, -.05, .046), (s * .0375, -.20, .050),
                                            (s * .032, -.34, .056)], .0042, 5, 3), GLOW, rifle)
    recenter(root)


# ------------------------------------------------------------------------------------------ HELIXA: Ochroniarz

def chest_point(axis, z, a, lift):
    w = math.radians(a)
    return axis.center(z) + axis.dir(w) * (axis.radius(z, w) + lift)


def helix_guard(k):
    # Znak: helm-kropla sciagniety do tylu i wielkie naramienniki-muszle na jednej gladkiej plycie piersiowej.
    strip(k, lambda p, b: head_and_feet(p, b) or (b in (CHEST, RIBS) and 1.19 < p.z < 1.44 and abs(p.x) < .12))
    helm = Orb(k, (0, -.004, 1.692), egg(.130, .152, .172, .168, .152, 2.2, .36, .085))
    k.add("sealed_mask", HEAD, helm.mesh(22, 12, -80), SHELL, 60)
    helm.patch("visor_frame", HEAD, (-78, 78), (-4, 19), .003, .010, .95, 14, 4, DARK, bend=7)
    helm.patch("visor", HEAD, (-62, 62), (3.5, 12), .008, .006, .95, 12, 2, GLOW, bend=6)
    helm.patch("mask_seam", HEAD, (-14, 14), (-60, -13), .002, .008, .9, 4, 6, DARK)
    k.add("mask_slots", HEAD, k.api.bm_merge(*[helm.sheet((-8 + i, 8 - i), (el - 2.4, el + 2.4), .007, .004, .9, 3, 2)
                                               for i, el in enumerate((-24, -34, -44))]), SHELL, 46)
    for s in (-1, 1):
        helm.line(f"mask_line_{s}", HEAD, [(s * 26, -55), (s * 52, -34), (s * 88, -16), (s * 128, -6), (s * 160, 6)], .0036,
                  DARK, sides=4, steps=2)
        n = helm.at(s * 100, 2, .1) - helm.at(s * 100, 2)
        put(k, f"mask_port_{s}", HEAD, k.lathe([(-.008, .030), (.004, .030), (.009, .020)], 12), DARK, helm.at(s * 100, 2, -.002), n)
        put(k, f"mask_port_eye_{s}", HEAD, k.lathe([(.004, .015), (.013, .011)], 10), SHELL, helm.at(s * 100, 2, -.002), n)
    helm.line("crown_line", HEAD, [(180, 88), (180, 60), (180, 32), (180, 4)], .0055, GLOW, steps=4)
    put(k, "gorget", NECK, torus(.100, .100, .026, 18, 6, flat=1.35), DARK, (0, .026, 1.520), rot=(10, 0, 0), smooth=70)

    t = torso(k, CHESTS + (BELLY,))
    pad(k, "chest_plate", CHEST, t, (1.150, 1.485), (-84, 84), .018, .014, .044, .62, 10, 8, trim=RED,
        shape=lambda x, y: .014 * max(0, y) * (1 - x * x))
    # Znak Helixy: dwie splecione nitki na mostku (swiecaca i ciemna) z ciemnymi szczeblami.
    on = pad.on
    wave = [(1.195 + .235 * i / 12, 11 * math.sin(TAU * i / 12 * 1.25)) for i in range(13)]
    k.hose("chest_core", CHEST, [on(z, a, .009) for z, a in wave], .0065, GLOW, 5, 2)
    k.hose("helix_strand", CHEST, [on(z, -a, .007) for z, a in wave], .0055, DARK, 4, 2)
    k.add("helix_rungs", CHEST, k.api.bm_merge(*[k.tube([on(z, a, .006), on(z, 0, .007), on(z, -a, .006)], .0035, 4, 1)
                                                 for z, a in wave if abs(a) > 6]), DARK, 60)
    belly = torso(k, (BELLY, RIBS, HIPS))
    pad(k, "belly_plate", BELLY, belly, (1.062, 1.146), (-68, 68), .010, .010, .010, .7, 8, 3, trim=RED)
    k.ring("belt", HIPS, (0, .0, 1.028), .046, .012, .012, bones=(HIPS, BELLY), count=16)
    hips = torso(k, (HIPS, BELLY))
    pad(k, "belt_buckle", HIPS, hips, (1.004, 1.052), (-20, 20), .022, .010, .004, .9, 4, 3)
    pad(k, "back_plate", CHEST, t, (1.165, 1.500), (104, 256), .012, .014, .030, .66, 8, 7, trim=RED)
    # Plecy: kapsula zasilania z czerwona szczelina, kregoslup z owalnych ogniw, plyta krzyzowa.
    pod = Orb(k, (0, .225, 1.355), egg(.082, .05, .062, .135, .135, 2.3, 0))
    k.add("pack", CHEST, pod.mesh(14, 8), SHELL, 60)
    pod.patch("pack_frame", CHEST, (164, 196), (-56, 56), .002, .006, .95, 4, 6, DARK)
    pod.patch("pack_light", CHEST, (174, 186), (-44, 44), .006, .004, .95, 2, 5, GLOW)
    for i, z in enumerate((1.185, 1.135, 1.085)):
        pad(k, f"spine_{i}", BELLY, belly, (z - .020, z + .020), (156 + 4 * i, 204 - 4 * i), .012, .010, .006, .9, 4, 3)
    pad(k, "tail_plate", HIPS, hips, (.905, 1.000), (150, 210), .010, .010, .010, .8, 5, 4, trim=RED)

    for side, s in SIDES:
        b = limb(side)
        # Naramiennik-muszla: zebrowana czasza i lama pod nia.
        put(k, f"pauldron_{side}", b["upper_arm"], cap(k, (.140, .146, .108), 86, .85, .012, 9, 9, True, 11, .0045), (SHELL, RED),
            (s * .222, .066, 1.442), rot=(0, s * 22, 0), smooth=40)
        a = arm(k, side, s)
        pad(k, f"arm_plate_{side}", b["upper_arm"], a, (.300, .432), (-104, 104), .014, .010, .006, .55, 7, 3, trim=RED)
        pad(k, f"bracer_{side}", b["forearm"], a, (.500, .706), (-128, 128), .010, .011, .012, .6, 8, 5, trim=RED)
        k.ring(f"elbow_{side}", b["forearm"], (s * .468, .068, 1.439), .044, .010, .008, (1, 0, 0), count=12,
               bones=(b["forearm"], b["upper_arm"]))
        pad(k, f"hand_guard_{side}", b["hand"], arm(k, side, s, (b["hand"],)), (.744, .812), (-62, 62), .005, .008, .003, .8, 4, 3)
        g = leg(k, side, s)
        pad(k, f"hip_plate_{side}", b["thigh"], hips, (.900, 1.012), (s * 48, s * 128) if s > 0 else (-128, -48), .022, .011, .012,
            .75, 6, 5, trim=RED)
        pad(k, f"thigh_plate_{side}", b["thigh"], g, (.610, .862), (-60, 108), .012, .012, .012, .62, 7, 5, trim=RED)
        k.ring(f"thigh_strap_{side}", b["thigh"], (s * .091, 0, .690), .026, .008, .006, bones=(b["thigh"],), count=12)
        pad(k, f"greave_{side}", b["shin"], g, (.150, .468), (-104, 104), .010, .012, .012, .6, 7, 6, trim=RED,
            shape=lambda x, y: .010 * max(0, y) * (1 - x * x))
        pad(k, f"calf_{side}", b["shin"], g, (.215, .440), (122, 238), .008, .010, .010, .8, 5, 5)
        knee = Orb(k, (s * .091, -.026, .530), egg(.056, .058, .03, .062, .062, 2.3, .2))
        knee.patch(f"knee_{side}", b["shin"], (-80, 80), (-68, 72), .0, .012, .9, 6, 5, SHELL, RED)
        boots(k, side, s)
    # Asymetria: wysoki kolnierz-oslona szyi i pasek identyfikacji po lewej, zawor plynu na prawym karwaszu.
    put(k, "neck_guard", CHEST, torus(.182, .168, .016, 8, 6, (52, 156), .35, 2.9), SHELL, (0, .020, 1.548), rot=(6, 8, 0), smooth=60)
    turn = k.api._enemy_rot(0, 22, 0).to_3x3()
    k.hose("id_stripe", limb("L")["upper_arm"], [Vector((.222, .066, 1.442)) + turn @ Vector(
        (.149 * math.sin(math.radians(w)), -.02, .117 * math.cos(math.radians(w)))) for w in (-34, -8, 18, 44, 66)], .0085, GLOW, 6, 2)
    pad(k, "fluid_gauge", limb("R")["forearm"], arm(k, "R", -1), (.540, .665), (22, 42), .034, .004, 0, .9, 2, 4, GLOW)


# ------------------------------------------------------------------------------------------ HELIXA: Sanitariusz

def coat_cover(front=26, low=1.07):
    """Cialo pod plaszczem: ramiona w rekawach i tulow poza rozcieciem z przodu (`front` stopni w kazda strone)."""
    def hidden(p, bone):
        if head_and_feet(p, bone):
            return True
        a = abs(math.degrees(math.atan2(p.x, -(p.y - .01))))
        if bone.startswith(("DEF-upper_arm", "DEF-forearm")):
            return (.10 if a > front else .16) < abs(p.x) < .655
        a = abs(math.degrees(math.atan2(p.x, -(p.y - .01))))
        if bone.startswith("DEF-shoulder"):
            return a > front if abs(p.x) > .075 or not front else False
        if bone in TORSO and bone != NECK:
            return low < p.z < (1.56 if abs(p.x) > .085 else 1.47) and a > front
        if bone.startswith("DEF-thigh"):
            return .60 < p.z < 1.0 and a > max(front, 36)
        return False
    return hidden


def helix_medic(k):
    # Znak: stojak kroplowki z dwoma workami nad glowa. Bryly: plaszcz-dzwon, zbiornik wiazki na plecach, maska z filtrami.
    strip(k, coat_cover(24))
    head = Orb(k, (0, -.004, 1.690), egg(.112, .130, .132, .150, .142, 2.15, .30))
    k.add("sealed_mask", HEAD, head.mesh(20, 11, -82), SHELL, 60)
    head.patch("goggle_frame", HEAD, (-66, 66), (-6, 26), .003, .012, .75, 12, 4, DARK)
    head.patch("visor", HEAD, (-52, 52), (3, 18), .012, .006, .8, 10, 3, GLOW)
    head.patch("respirator", HEAD, (-46, 46), (-58, -12), .012, .016, .8, 8, 5, DARK, shape=lambda x, y: .012 * (1 - x * x) * (1 - y * y))
    put(k, "valve", HEAD, k.lathe([(-.006, .024), (.010, .024), (.016, .016)], 12), SHELL, head.at(0, -34, .024),
        head.at(0, -34, .1) - head.at(0, -34))
    for side, s in SIDES:
        n = Vector((s * .80, -.58, -.16)).normalized()
        c = Vector((s * .082, -.094, 1.618))
        put(k, f"filter_{side}", HEAD, k.lathe([(-.020, .026), (0, .036), (.034, .038), (.042, .032)], 14), DARK, c, n)
        put(k, f"filter_cap_{side}", HEAD, k.lathe([(.034, .041), (.044, .041), (.050, .030)], 14), SHELL, c, n)
        put(k, f"filter_dot_{side}", HEAD, k.lathe([(.046, .014), (.053, .012)], 8), GLOW, c, n)
    head.line("strap_head", HEAD, [(-70, 10), (-110, 16), (-150, 20), (180, 21), (150, 20), (110, 16), (70, 10)], .008, DARK, .002, 5, 2)
    n = head.at(26, 40, .1) - head.at(26, 40)
    put(k, "mirror", HEAD, k.lathe([(-.012, .014), (.008, .016), (.010, .046), (.018, .048), (.020, .040)], 16), SHELL, head.at(26, 40, .004), n)
    put(k, "mirror_eye", HEAD, k.lathe([(.018, .022), (.026, .016)], 12), GLOW, head.at(26, 40, .004), n)

    # Plaszcz laboratoryjny: gora ze skory, stojacy kolnierz, cztery poly z faldami.
    bodice(k, "coat_top", (1.015, 1.505), (16, 344), .018, SHELL, RED, 26, 9, hem=False, folds=9, depth=.0025)
    collar(k, "coat_collar", (24, 336), (.100, .098), 1.478, lambda w: .085 + .02 * math.cos(w), .034, SHELL, RED)
    k.ring("belt", HIPS, (0, 0, 1.036), .040, .010, .024, bones=(HIPS, BELLY), count=20)
    pad(k, "belt_buckle", HIPS, torso(k, (HIPS, BELLY)), (1.016, 1.056), (-16, 16), .032, .008, .003, .9, 4, 3)
    for side, s in SIDES:
        k.coat(f"coat_front{side}", side, 7, 92, 1.045, .58, (.174, .148), (.115, .110), 2.4, .021, lambda u: -.05 * (1 - u),
               SHELL, RED, (True, False), 12, 7, seed=3 + s)
        k.coat(f"coat_back{side}", side, 90, 177, 1.045, .62, (.174, .148), (.115, .150), 2.4, .023, lambda u: .02 * u,
               SHELL, RED, (False, True), 12, 7, seed=7 + s)
        sleeve(k, f"sleeve_{side}", side, s, (.150, .695), (.092, .074), .012, .0, 4, .004, SHELL, RED, 8, 12)
        b = limb(side)
        k.ring(f"glove_{side}", b["forearm"], (s * .705, .067, 1.439), .040, .008, .006, (1, 0, 0), count=12, bones=(b["forearm"],))
        g = leg(k, side, s)
        pad(k, f"shin_guard_{side}", b["shin"], g, (.150, .440), (-92, 92), .009, .010, .010, .6, 6, 5, trim=RED)
        boots(k, side, s)
    # W rozcieciu plaszcza: rurka plynu.
    k.strap("chest_light", CHEST, [(0, -.2, 1.225), (0, -.2, 1.31), (0, -.2, 1.395)], .010, .005, .020, GLOW, CHESTS)

    # Plecy: zbiornik wiazki w koszu i stojak kroplowki.
    y = .266
    put(k, "tank_base", CHEST, k.lathe([(1.045, .050), (1.055, .078), (1.120, .082), (1.132, .066)], 16), SHELL, (0, y, 0))
    put(k, "tank_top", CHEST, k.lathe([(1.448, .066), (1.460, .082), (1.520, .078), (1.550, .046), (1.565, .020)], 16), SHELL, (0, y, 0))
    put(k, "tank_core", CHEST, k.lathe([(1.12, .042), (1.46, .042)], 12), GLOW, (0, y, 0))
    put(k, "case_glass", CHEST, k.lathe([(1.128, .062), (1.240, .062)], 16), SHELL, (0, y, 0), smooth=60)
    put(k, "tank_ring", CHEST, torus(.066, .066, .010, 16, 5), DARK, (0, y, 1.248))
    k.add("tank_rods", CHEST, k.api.bm_merge(*[k.tube([(.071 * math.sin(w), y + .071 * math.cos(w), 1.11),
                                                       (.071 * math.sin(w), y + .071 * math.cos(w), 1.47)], .009, 6, 1)
                                               for w in (.785, 2.356, 3.927, 5.498)]), DARK, 60)
    pad(k, "tank_mount", CHEST, torso(k, CHESTS), (1.180, 1.440), (152, 208), .024, .022, .006, .6, 4, 4, DARK)
    k.hose("iv_pole", CHEST, [(-.040, y, 1.50), (-.046, y + .008, 1.76), (-.046, y + .010, 2.00), (-.026, y + .008, 2.075),
                              (.040, y - .01, 2.095), (.120, y - .035, 2.080), (.150, y - .045, 2.030)], .0125, SHELL, 7, 3)
    k.hose("iv_hook", CHEST, [(-.046, y + .010, 2.00), (-.075, y + .018, 2.078), (-.128, y + .03, 2.082), (-.152, y + .035, 2.030)],
           .0115, SHELL, 7, 3)
    put(k, "iv_joint", CHEST, k.lathe([(1.74, .012), (1.75, .022), (1.80, .022), (1.81, .012)], 10), DARK, (-.046, y + .009, 0))
    for name, x, by, z, mat in (("iv_bag_L", .150, y - .045, 1.905, GLOW), ("iv_bag_R", -.152, y + .035, 1.915, GREEN)):
        put(k, name, CHEST, k.hull([(-.090, .012, .010, 0), (-.076, .040, .022, 0), (-.030, .050, .030, 0), (.040, .048, .024, 0),
                                    (.062, .044, .012, 0)], 12, 2.6), mat, (x, by, z), smooth=60)
        put(k, name + "_clip", CHEST, k.hull([(.050, .054, .018, 0), (.062, .056, .020, 0), (.092, .036, .014, 0), (.128, .016, .013, 0)],
                                             12, 2.6), SHELL, (x, by, z), smooth=60)
        put(k, name + "_tap", CHEST, k.lathe([(-.112, .008), (-.100, .016), (-.084, .018), (-.070, .012)], 8), SHELL, (x, by, z))
    # Dren: z worka na lewe ramie, spirala wokol rekawa az do nadgarstka.
    lb = limb("L")
    k.hose("drain_top", CHEST, [(.150, y - .045, 1.795), (.162, .20, 1.70), (.158, .13, 1.590), (.180, .068, 1.538)], .0075, GLOW, 6, 4)
    for name, bone, x0, x1, turns in (("drain_upper", lb["upper_arm"], .185, .440, 1.5), ("drain_fore", lb["forearm"], .490, .700, 1.75)):
        pts = []
        for i in range(int(turns * 9) + 1):
            t = i / int(turns * 9)
            w = TAU * turns * t
            x = lerp(x0, x1, t)
            r = lerp(.092, .074, ((x - .15) / .545) ** 1.5) * .92 + .005
            pts.append((x, .068 - r * math.sin(w), 1.439 + r * math.cos(w)))
        k.hose(name, bone, pts, .0075, GLOW, 5, 1)


def collar(k, name, a, radius, z0, height, flare, mat=SHELL, trim=RED, cols=18, rows=2, cy=.030, lean=0.0, wave=None,
           rim=.010, lining=.007):
    """Stojacy kolnierz: `height(kat)` wysokosc, `flare` rozchylenie, `lean` odchylenie do tylu; sztywny na klatce."""
    levels = sorted({*(i / rows for i in range(rows + 1)), 1 - rim / .1})
    out = []
    for t in levels:
        row = []
        for c in range(cols + 1):
            w = math.radians(lerp(*a, c / cols))
            h = height(w)
            r = flare * t ** 1.2 + (wave(c, t) if wave else 0)
            row.append(Vector(((radius[0] + r) * math.sin(w), cy - (radius[1] + r) * math.cos(w) + lean * t, z0 + h * t)))
        out.append(row)
    last = len(levels) - 2
    return cloth(k, name, out, (mat, trim) if trim else mat, lambda p: {CHEST: 1.0}, lambda p: Vector((p.x, p.y - cy, 0)),
                 (lambda r, c: r == last or c in (0, cols - 1)) if trim else None, False, lining, 50)


def medic_injector(k, rig, root):
    """Pistolet-strzykawka: bialy korpus, szklana komora z plynem, igla. Przod to -Z dloni, gora to -Y."""
    drop("syringe", "syringe_plunger")
    hand = bpy.data.objects["hand_R"]
    held(k, "syringe", k.lathe([(-.205, .010), (-.195, .024), (-.170, .030), (-.160, .024), (-.158, .010), (-.045, .010),
                                (-.043, .026), (-.030, .034), (.050, .034), (.070, .022), (.105, .020), (.112, .030),
                                (.124, .030), (.128, .012)], 12), SHELL, hand, (0, -.030, 0))
    held(k, "syringe_plunger", k.lathe([(-.160, .021), (-.043, .021)], 10), GLOW, hand, (0, -.030, 0))
    held(k, "syringe_needle", k.lathe([(-.350, .0015), (-.255, .0045), (-.250, .010), (-.200, .013)], 8), DARK, hand, (0, -.030, 0))
    held(k, "syringe_grip", k.block((.034, .110, .050), .010), DARK, hand, (0, .030, .010), (10, 0, 0))
    recenter(root)


# ------------------------------------------------------------------------------------------ HELIXA: dr Agata Lind

# Przekroje glowy: (z, pol szerokosci, przod, tyl).
FACE = [(1.500, .052, .036, .078), (1.535, .054, .044, .078), (1.553, .046, .104, .078), (1.566, .058, .122, .080),
        (1.600, .079, .124, .090), (1.640, .091, .124, .108), (1.690, .098, .127, .124), (1.730, .100, .130, .130),
        (1.775, .098, .128, .128), (1.812, .083, .108, .110), (1.836, .052, .070, .074), (1.846, .018, .024, .026)]
# Rysy: (x, z, szerokosc x, szerokosc z, wysuniecie).
FEATURES = [(.036, 1.704, .019, .012, -.014), (.038, 1.728, .026, .008, .006), (.0, 1.694, .009, .022, .015),
            (.0, 1.664, .012, .011, .027), (.012, 1.658, .006, .007, .008), (.0, 1.627, .021, .005, .007),
            (.0, 1.6195, .018, .0025, -.004), (.0, 1.612, .017, .005, .006), (.0, 1.575, .022, .013, .010),
            (.062, 1.680, .022, .017, .008), (.056, 1.630, .022, .024, -.006)]


class Bust(Orb):
    """Glowa z przekrojow i rysow twarzy: `raw(az, z)` z wysokoscia w metrach."""

    def __init__(self, k, rows=FACE, features=FEATURES, power=2.15):
        self.k, self.rows, self.features, self.power = k, rows, features, power

    def raw(self, az, z):
        rx, front, back = table(self.rows, z)
        a = math.radians(az)
        sx, cx = math.sin(a), math.cos(a)
        x = rx * math.copysign(abs(sx) ** (2 / self.power), sx)
        y = -(front if cx > 0 else back) * math.copysign(abs(cx) ** (2 / self.power), cx)
        if cx > 0:
            for fx, fz, wx, wz, push in self.features:
                y -= push * cx * math.exp(-((abs(x) - fx) / wx) ** 2 - ((z - fz) / wz) ** 2)
        return Vector((x, y - .006, z))

    def at(self, az, z, lift=0.0):
        p = self.raw(az, z)
        n = (self.raw(az + 1, z) - self.raw(az - 1, z)).cross(self.raw(az, z + .002) - self.raw(az, z - .002)).normalized()
        return p + n * lift

    def grid(self, azs, zs, lift=None, top=False):
        bm = bmesh.new()
        rows = [[bm.verts.new(self.at(a, z(a) if callable(z) else z, lift(a, i) if lift else 0)) for a in azs]
                for i, z in enumerate(zs)]
        for a, b in zip(rows, rows[1:]):
            for i in range(len(azs) - 1):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        if top:
            bm.faces.new(rows[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.dot(f.calc_center_median() - Vector((0, 0, 1.68))) for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        return bm


def lind_head(k):
    bust = Bust(k)
    azs = [math.copysign(118 * abs(t / 10) ** 1.5, t) for t in range(-10, 11)]
    zs = [1.505, 1.540, 1.554, 1.566, 1.582, 1.600, 1.612, 1.6195, 1.627, 1.640, 1.655, 1.664, 1.676, 1.692, 1.704, 1.716, 1.729,
          1.755, 1.803]
    k.add("face", HEAD, bust.grid(azs, zs), SKIN, 75)
    # Usta, brwi, oczy.
    def strip_(z, half, width, lift, sag=0.0):
        rows = []
        for v in (-1, 0, 1):
            rows.append([bust.at(math.degrees(half) * u, z + v * width * (1 - .8 * u * u) - sag * u * u, lift + .0015 * (v == 0))
                         for u in (-1, -.6, -.25, 0, .25, .6, 1)])
        return rows

    def ribbon(name, rows, mat):
        bm = bmesh.new()
        g = [[bm.verts.new(p) for p in r] for r in rows]
        for a, b in zip(g, g[1:]):
            for i in range(len(a) - 1):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bm.normal_update()
        if sum(f.normal.y for f in bm.faces) > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        k.add(name, HEAD, bm, mat, 60)
    ribbon("lips", strip_(1.6195, .165, .0085, .0012, -.002), RED)
    for s in (-1, 1):
        ribbon(f"brow_{s}", [[bust.at(s * a, z + v * .0034, .002) for a, z in ((8, 1.722), (15, 1.729), (23, 1.7315), (31, 1.724))]
                             for v in (-1, 1)], DARK)
        eye = bust.at(s * 16.5, 1.7035, -.0045)
        put(k, "eye" if s < 0 else "eye_L", HEAD, Orb(k, (0, 0, 0), egg(.0165, .008, .008, .0078, .0072, 2, 0)).mesh(10, 6), SHELL, eye,
            smooth=70)
        put(k, f"iris_{s}", HEAD, Orb(k, (0, 0, 0), egg(.0062, .004, .004, .0068, .0066, 2, 0)).mesh(8, 5), DARK,
            eye + Vector((s * -.001, -.0058, 0)), smooth=70)
        ear = Orb(k, (0, 0, 0), egg(.012, .020, .017, .030, .030, 2.2, .35))
        put(k, f"ear_{s}", HEAD, ear.mesh(10, 7), SKIN, (s * .100, .004, 1.688), rot=(-8, 0, s * -18), smooth=70)
    put(k, "nose", HEAD, Orb(k, (0, 0, 0), egg(.0125, .012, .012, .011, .008, 2, 0)).mesh(8, 6), SKIN, (0, -.156, 1.6635), smooth=80)

    # Wlosy zaczesane do tylu w kok spiety dwiema iglami.
    def hairline(a):
        return table([(0, 1.796), (28, 1.800), (52, 1.782), (68, 1.742), (84, 1.722), (100, 1.690), (118, 1.600), (150, 1.580),
                      (180, 1.578)], abs(a))[0]
    cols = [360 * i / 28 - 180 for i in range(29)]
    levels = [0, .12, .36, .62, .88]
    k.add("hair", HEAD, bust.grid(cols, [lambda a, t=t: lerp(hairline(a), 1.8455, t ** .9) for t in levels],
                                  lambda a, i: (.003 if i == 0 else .013) + (.0032 if round(a * 28 / 360) % 2 else -.0012) * (i > 0), True),
          DARK, 70)
    knot = Orb(k, (0, .148, 1.752), egg(.058, .040, .044, .052, .052, 2.1, 0))
    bm = knot.mesh(16, 8)
    for v in bm.verts:  # splot koka
        d = v.co - knot.c
        v.co = knot.c + d * (1 + .07 * math.cos(3 * math.atan2(d.x, d.z) + 60 * d.length))
    k.add("bun", HEAD, bm, DARK, 70)
    put(k, "bun_band", HEAD, torus(.046, .046, .008, 14, 5), RED, (0, .118, 1.752), rot=(90, 0, 0), smooth=70)
    for s in (-1, 1):
        a, b = Vector((s * -.070, .150, 1.712)), Vector((s * .098, .158, 1.842))
        put(k, f"hair_needle_{s}", HEAD, k.lathe([(0, .0015), (.05, .0045), (.165, .0045), (.17, .009), (.205, .009), (.212, .004)], 7),
            SHELL, a, b - a)
        put(k, f"hair_needle_dose_{s}", HEAD, k.lathe([(.175, .0098), (.198, .0098)], 7), GLOW, a, b - a)

    # Okulary: dwie okragle oprawki, lewa soczewka to czerwony monokl implantu.
    rims = []
    for s in (-1, 1):
        c = bust.at(s * 17, 1.704, .0) + Vector((s * .001, -.014, 0))
        ring_ = torus(.0265, .0265, .0036, 14, 4)
        ring_.transform(Matrix.Translation(c) @ k.api._enemy_rot(86, 0, s * 12))
        rims += [ring_, k.tube([c + Vector((s * .026, .003, .004)), (s * .086, -.092, 1.712), (s * .103, -.030, 1.710), (s * .106, .006, 1.704)],
                               .0032, 4, 1)]
        if s > 0:
            lens = k.lathe([(-.002, .0245), (.0015, .0245), (.004, .014)], 14)
            lens.transform(Matrix.Translation(c) @ k.api._enemy_rot(90, 0, s * 12))
            k.add("monocle", HEAD, lens, GLOW, 60)
    rims.append(k.tube([bust.at(-7, 1.708, .012), bust.at(0, 1.712, .009), bust.at(7, 1.708, .012)], .0032, 5, 2))
    k.add("glasses", HEAD, k.api.bm_merge(*rims), DARK, 70)

    # Implant skroniowy (lewa skron): plytka, swiecaca soczewka i przewod za ucho.
    base = Vector((.103, -.057, 1.728))
    n = Vector((.93, -.34, .08))
    put(k, "implant_plate", HEAD, k.hull([(-.008, .022, .030, 0), (.004, .022, .030, 0), (.009, .016, .024, 0)], 12, 2.4), SHELL, base, n)
    put(k, "temple_implant", HEAD, k.lathe([(.006, .014), (.014, .012), (.017, .006)], 12), GLOW, base, n)
    k.hose("implant_lead", HEAD, [(.108, -.040, 1.744), (.112, .000, 1.742), (.110, .045, 1.712), (.092, .080, 1.640), (.070, .085, 1.560)],
           .0055, GLOW, 5, 3)


def lind(k):
    # Znak: wielki kamerton Akordu wyrastajacy z plecow po obu stronach glowy. Bryly: wysoki kolnierz, dopasowana gora, dlugi plaszcz.
    strip(k, lambda p, b: coat_cover(0, 1.02)(p, b) or b == HEAD or (b[:8] == "DEF-shin" and .10 < p.z < .40) or (b[:9] == "DEF-thigh" and p.x * (1 if b.endswith("L") else -1) > .11 and p.z > .56))
    lind_head(k)
    bodice(k, "coat_top", (1.02, 1.500), (0, 360), .018, SHELL, None, 26, 9, folds=7, depth=.002)
    collar(k, "coat_collar", (30, 330), (.104, .100), 1.470, lambda w: .150 - .055 * math.cos(w) ** 3, .050, SHELL, RED, 20, 3, .030, .012)
    collar(k, "blouse_collar", (8, 352), (.078, .076), 1.480, lambda w: .062, .008, DARK, RED, 16, 1, .020)
    ch, on = torso(k, CHESTS + (BELLY,)), bodice.on
    # Dwurzedowe zapiecie przesuniete na prawo: czerwona wypustka, ciemne guziki, ostre klapy.
    skin_hose(k, "closure", [on(z, a, .004) for z, a in ((1.330, -14), (1.270, -16), (1.200, -17), (1.130, -17), (1.060, -16))],
              .0065, RED, TORSO, 5, 2)
    buttons = []
    for z in (1.120, 1.195, 1.270):
        for a in (-6, 20):
            m = toward(k.lathe([(-.010, .0125), (.005, .0125), (.009, .008)], 8), ch.dir(math.radians(a)))
            m.transform(Matrix.Translation(on(z, a, .002)))
            buttons.append(m)
    skinned(k, "buttons", k.api.bm_merge(*buttons), DARK, lambda p: body_weights(k, p, set(TORSO)), 40)
    pad(k, "blouse", CHEST, torso(k, CHESTS), (1.285, 1.475), (-17, 17), .020, .006, .004, .1, 5, 5, DARK, shape=None)
    for side, s in SIDES:
        sheet(k, f"lapel_{side}", CHEST, torso(k, CHESTS), [(1.484, s * 15, s * 33), (1.425, s * 11, s * 38), (1.408, s * 10, s * 29),
                                                           (1.350, s * 5, s * 21), (1.275, s * -2, s * 9)], .028, .009, 3, 6, SHELL, RED)
    k.ring("belt", HIPS, (0, 0, 1.040), .044, .010, .022, bones=(HIPS, BELLY), count=20)
    pad(k, "belt_buckle", HIPS, torso(k, (HIPS, BELLY)), (1.018, 1.062), (-15, 15), .030, .008, .004, .9, 4, 3, GLOW)
    for side, s in SIDES:
        k.coat(f"coat_front{side}", side, 5, 98, 1.055, .80, (.172, .154), (.085, .125), 1.8, .018, lambda u: -.10 * (1 - u) ** 2,
               SHELL, RED, (True, False), 11, 8, seed=2 + s)
        k.coat(f"coat_back{side}", side, 86, 177, 1.055, .86, (.179, .157), (.085, .170), 1.8, .022, lambda u: .03 * u,
               SHELL, RED, (False, True), 11, 8, seed=6 + s)
        b = limb(side)
        sleeve(k, f"sleeve_{side}", side, s, (.150, .690), (.090, .064), .004, .0, 3, .0025, SHELL, None, 8, 12)
        # Mankiet wywijany i rekawiczka.
        a = arm(k, side, s)
        k.ring(f"cuff_{side}", b["forearm"], (s * .650, .068, 1.439), .080, .012, .018, (1, 0, 0), RED, bones=(b["forearm"],), count=14)
        k.ring(f"glove_{side}", b["forearm"], (s * .712, .067, 1.439), .040, .008, .004, (1, 0, 0), count=12, bones=(b["forearm"],))
        g = leg(k, side, s)
        pad(k, f"boot_shaft_{side}", b["shin"], g, (.130, .420), (-172, 172), .008, .009, .006, .15, 9, 4, DARK, RED)
        boots(k, side, s, top=.13)
    # Akord na lewym przedramieniu: trzy obrecze i maly kamerton nad grzbietem dloni.
    lb = limb("L")
    pad(k, "akord_plate", lb["forearm"], arm(k, "L", 1), (.485, .635), (-70, 70), .024, .012, .010, .6, 6, 5, DARK, RED)
    for i, x in enumerate((.515, .560, .605)):
        put(k, f"akord_ring_{i}", lb["forearm"], torus(.096 - .004 * i, .096 - .004 * i, .008, 16, 5), GLOW if i == 1 else SHELL,
            (x, .068, 1.439), (1, 0, 0), 70)
    k.hose("akord_fork", lb["forearm"], [(.900, .030, 1.500), (.800, .030, 1.512), (.700, .032, 1.520), (.655, .048, 1.524), (.640, .068, 1.526),
                                         (.655, .088, 1.524), (.700, .104, 1.520), (.800, .106, 1.512), (.900, .106, 1.500)], .0085, SHELL, 6, 2)
    k.hose("akord_stem", lb["forearm"], [(.645, .068, 1.526), (.600, .068, 1.532), (.555, .068, 1.534)], .012, DARK, 7, 2)
    k.hose("akord_string", lb["forearm"], [(.665, .068, 1.523), (.780, .068, 1.514), (.880, .068, 1.503)], .0035, GLOW, 5, 2)

    # Kamerton na plecach: ukosny jak miecz, widelki nad prawym barkiem, trzon ginie za lewym biodrem.
    tilt = Matrix.Translation(Vector((-.098, .215, 1.500))) @ k.api._enemy_rot(6, -24, 0)

    def fork(points):
        return [tilt @ Vector(p) for p in points]
    k.hose("fork", CHEST, fork([(-.066, 0, .570), (-.066, 0, .430), (-.064, 0, .300), (-.046, 0, .222), (0, 0, .192), (.046, 0, .222),
                                (.064, 0, .300), (.066, 0, .430), (.066, 0, .570)]),
           [.018, .019, .021, .024, .026, .024, .021, .019, .018], SHELL, 7, 2)
    k.hose("fork_light", CHEST, fork([(-.044, -.008, .530), (-.044, -.010, .400), (-.040, -.012, .300), (-.022, -.014, .245), (0, -.014, .232),
                                      (.022, -.014, .245), (.040, -.012, .300), (.044, -.010, .400), (.044, -.008, .530)]), .0055, GLOW, 5, 2)
    for s in (-1, 1):
        a, b = fork([(s * .066, 0, .545), (s * .066, 0, .615)])
        put(k, f"fork_tip_{s}", CHEST, k.lathe([(0, .023), (.052, .023), (.066, .013)], 10), DARK, a, b - a)
    a, b = fork([(0, 0, -.330), (0, 0, .200)])
    put(k, "fork_stem", CHEST, k.lathe([(0, .010), (.012, .022), (.090, .024), (.100, .018), (.350, .018), (.360, .030), (.500, .030),
                                        (.525, .024)], 10), DARK, a, b - a)
    for i, at in enumerate((.120, .330)):
        a, b = fork([(0, 0, at - .330), (0, 0, at)])
        put(k, f"fork_ring_{i}", CHEST, torus(.028, .028, .008, 12, 5), RED, a, b - a, 70)
    pad(k, "fork_mount", CHEST, torso(k, CHESTS), (1.260, 1.420), (150, 210), .022, .024, .010, .7, 5, 5, DARK, RED)
    # Etui z probkami na pasie z tylu.
    put(k, "case_back", HIPS, k.hull([(-.052, .080, .030, 0), (-.044, .088, .036, 0), (.044, .088, .036, 0), (.052, .080, .030, 0)], 14, 3.2),
        SHELL, (0, .182, 1.030), rot=(0, 0, 0), smooth=50)
    for i in range(3):
        put(k, f"vial_{i}", HIPS, pill(k, .0145, .026, 8, 2), GLOW, ((i - 1) * .046, .214, 1.030), smooth=70)


def lind_finish(k, rig, root):
    recenter(root)


# ------------------------------------------------------------------------------------------ HELIXA: Truciciel

def mantle(k, name, top, front, over, back=None, mat=SHELL, trim=RED, cols=28, rows=5, folds=6, depth=.006, lining=.006, tip=0.0):
    """Pelerynka na barkach. W pozie T boki leza na ramionach, wiec po opuszczeniu rak material opada razem z nimi.

    top (z, rx, ry) przy szyi; front / back (z rabka, wysuniecie y); over (x, z) rabek nad ramieniem; tip = szpic z przodu.
    """
    back = back or front
    levels = sorted({*(i / rows for i in range(rows + 1)), .94})
    cy = .032
    out = []
    for t in levels:
        row = []
        for c in range(cols):
            w = TAU * c / cols
            sx, cx = math.sin(w), math.cos(w)
            z1, reach = front if cx > 0 else back
            side = abs(sx) ** 2.6
            hem = lerp(z1 - (tip * max(0, cx) ** 8), over[1], side)
            f = depth * t * math.cos(folds * w + .6)
            x = lerp(top[1], over[0], t ** .85) * sx
            y = cy - (lerp(top[2], reach, t ** .55) + f) * cx
            row.append(Vector((x, y, lerp(top[0], hem, t ** (1.35 - .5 * side)) + .010 * math.sin(math.pi * t) * side + f * side)))
        out.append(row)

    def weight(p):
        q = max(0, min(1, (abs(p.x) - .13) / .11)) ** 1.2 * .95
        return {CHEST: 1 - q, limb("L" if p.x > 0 else "R")["upper_arm"]: q}
    return cloth(k, name, out, (mat, trim) if trim else mat, weight, lambda p: Vector((p.x, p.y - .03, .15)),
                 (lambda r, c: r == len(levels) - 2) if trim else None, True, lining, 55)


def trouser(k, side, sign, z=(.985, .135), puff=(.016, .024), mat=SHELL, trim=None, cols=12, rows=9, folds=4, depth=.004):
    """Luzna nogawka: przekroj nogi + zapas materialu, marszczy sie nad kolanem i butem."""
    b = limb(side)
    ax = leg(k, side, sign, (b["thigh"], b["shin"], HIPS))
    allowed = {b["thigh"], b["shin"], HIPS}
    ang = [TAU * c / cols for c in range(cols)]
    levels = [lerp(z[0], z[1], r / rows) for r in range(rows + 1)]
    grid = [[min(.125, ax.radius(h, w)) for w in ang] for h in levels]
    for _ in range(4):
        grid = [[(2 * grid[j][i] + grid[max(j - 1, 0)][i] + grid[min(j + 1, rows)][i] + grid[j][i - 1] + grid[j][(i + 1) % cols]) / 6
                 for i in range(cols)] for j in range(rows + 1)]
    out = []
    for j, h in enumerate(levels):
        t = j / rows
        gather = .008 * math.sin(t * 24) * t
        out.append([ax.center(h) + ax.dir(w) * (grid[j][i] + lerp(*puff, t) + gather + depth * math.cos(folds * w + 5 * t))
                    for i, w in enumerate(ang)])
    return cloth(k, f"trouser_{side}", out, (mat, trim) if trim else mat, lambda p: body_weights(k, p, allowed),
                 lambda p: Vector((p.x - sign * .091, p.y - .02, 0)), (lambda r, c: r == rows - 1) if trim else None, True, 0)


def canister(k, tag, base, axis, r=.088, length=.60):
    """Kanister trucizny: bialy zbiornik z trzema okienkami w ciemnych ramkach, zawor i obejmy."""
    m = Matrix.Translation(Vector(base)) @ Vector(axis).to_track_quat("Z", "Y").to_matrix().to_4x4()

    def lay(name, bm, mat, smooth=60):
        bm.transform(m)
        k.add(f"{name}_{tag}", CHEST, bm, mat, smooth)
    lay("tank", k.lathe([(0, r * .55), (.012, r * .84), (.040, r), (length - .060, r), (length - .022, r * .78), (length, r * .42)], 16), SHELL)
    turn = Turn(k, (0, 0, 0), [(0, r), (100, r)])
    frames, panes = [], []
    for az in (0, 128, 232):  # przod nad barkiem, dwa okna z tylu
        lo, hi = (length * 56, length * 86) if az == 0 else (length * 20, length * 80)
        frames.append(turn.sheet((az - 24, az + 24), (lo, hi), .001, .006, .75, 4, 5))
        panes.append(turn.sheet((az - 14, az + 14), (lo + 2.2, hi - 2.2), .005, .005, .8, 3, 5))
    lay("tank_frame", k.api.bm_merge(*frames), DARK, 46)
    lay("tank_window", k.api.bm_merge(*panes), GREEN, 46)
    lay("tank_valve", k.lathe([(length - .010, r * .46), (length + .016, r * .46), (length + .020, .016), (length + .044, .016),
                               (length + .048, .032), (length + .062, .032), (length + .066, .012)], 10), DARK, 40)
    for i, z in enumerate((.055, length - .075)):
        ring_ = torus(r + .003, r + .003, .009, 16, 4)
        ring_.transform(Matrix.Translation(Vector((0, 0, z))))
        lay(f"tank_band{i}", ring_, DARK, 70)


def poisoner(k):
    # Znak: dwa kanistry rozstawione w V nad barkami. Bryly: worek kombinezonu, czerwony gumowy fartuch, ryj maski z workiem filtra.
    def hidden(p, b):
        return (coat_cover(0, 1.00)(p, b) or b == HEAD or (b.startswith(("DEF-thigh", "DEF-shin")) and .16 < p.z < 1.0)
                or (b == HIPS and p.z > .86))
    strip(k, hidden)
    hood = Orb(k, (0, .004, 1.688), egg(.132, .138, .150, .170, .150, 2.3, .06, .02))
    k.add("hood", HEAD, hood.mesh(20, 11, -84), SHELL, 60)
    hood.line("hood_seam", HEAD, [(0, 34), (0, 60), (180, 84), (180, 50), (180, 20), (180, -20)], .006, GREEN, .001, 5, 3)
    hood.patch("face_plate", HEAD, (-60, 60), (-46, 30), .004, .012, .92, 12, 8, DARK, SHELL, shape=lambda x, y: .010 * (1 - x * x) * (1 - y * y))
    lenses, rims = [], []
    for s in (-1, 1):
        c, n = hood.at(s * 25, 9, .008), hood.at(s * 17, 9, .1) - hood.at(s * 17, 9)
        for bag, prof in ((rims, [(-.004, .047), (.020, .045), (.024, .038), (.016, .034)]), (lenses, [(.010, .036), (.020, .034), (.026, .018)])):
            bm = toward(k.lathe(prof, 14), n)
            bm.transform(Matrix.Translation(c))
            bag.append(bm)
        put(k, f"goggle_rim_{s}", HEAD, torus(.0425, .0425, .0042, 14, 4), GREEN, c + n.normalized() * .022, n, 70)
    k.add("goggles", HEAD, k.api.bm_merge(*rims), DARK, 46)
    k.add("visor", HEAD, k.api.bm_merge(*lenses), GLOW, 50)
    # Ryj maski i karbowany waz do worka filtra na lewej piersi.
    snout, down = Vector((0, -.128, 1.622)), Vector((0, -.86, -.50))
    put(k, "mask_filter", HEAD, k.lathe([(0, .050), (.024, .050), (.030, .044), (.052, .044), (.058, .050), (.074, .046)], 14), DARK, snout, down)
    put(k, "filter_cap", HEAD, k.lathe([(.066, .036), (.082, .034), (.086, .024)], 12), SHELL, snout, down)
    path = [(0, -.200, 1.580), (.004, -.232, 1.545), (.018, -.246, 1.490), (.046, -.240, 1.430), (.076, -.225, 1.380), (.094, -.208, 1.340)]
    core = k.tube(path, .019, 4, 4)
    rings_ = [sum((v.co for v in list(core.verts)[i * 4:i * 4 + 4]), Vector()) / 4 for i in range(len(core.verts) // 4)]
    core.free()
    skinned(k, "filter_hose", k.tube(rings_, [.022 if i % 2 else .0165 for i in range(len(rings_))], 7, 1), DARK,
            lambda p: {HEAD: max(0, min(1, (p.z - 1.42) / .16)), CHEST: 1 - max(0, min(1, (p.z - 1.42) / .16))}, 30)
    ch = torso(k, CHESTS)
    pad(k, "filter_bag", CHEST, ch, (1.215, 1.345), (10, 58), .056, .030, .022, .55, 6, 6, DARK, GREEN)
    pad(k, "filter_bag_flap", CHEST, ch, (1.292, 1.352), (8, 60), .082, .010, .012, .5, 6, 3, SHELL)
    k.strap("bag_strap", CHEST, [(.095, -.10, 1.50), (.105, -.16, 1.42), (.095, -.2, 1.34)], .026, .007, .044, RED, CHESTS)

    # Kombinezon: luzna gora, pelerynka kaptura, nogawki, rekawy.
    bodice(k, "suit_top", (.985, 1.500), (0, 360), .020, SHELL, None, 24, 8, folds=8, depth=.004)
    mantle(k, "hood_skirt", (1.560, .108, .112), (1.410, .190), (.300, 1.552), None, SHELL, GREEN, 26, 4, 7, .006)
    bodice(k, "apron_bib", (1.045, 1.392), (-50, 50), .042, RED, GREEN, 9, 7, hem=False, neck=None, top=True, lining=.006)
    k.ring("belt", HIPS, (0, 0, 1.040), .050, .011, .042, bones=(HIPS, BELLY), count=20)
    pad(k, "belt_buckle", HIPS, torso(k, (HIPS, BELLY)), (1.016, 1.064), (-15, 15), .050, .009, .003, .7, 4, 3)
    for side, s in SIDES:
        k.coat(f"apron_{side}", side, 0, 66, 1.050, .66, (.186, .172), (.060, .050), .9, .012, lambda u: -.12 * u ** 3, RED, GREEN,
               (False, True), 9, 7, stiff=.35, seed=4)
        b = limb(side)
        trouser(k, side, s, (.985, .130))
        sleeve(k, f"sleeve_{side}", side, s, (.150, .640), (.096, .080), .012, .0, 4, .005, SHELL, None, 9, 12, 1.0)
        # Gumowe rekawice z zielona obrecza.
        a = arm(k, side, s)
        pad(k, f"glove_{side}", b["forearm"], a, (.590, .738), (-176, 176), .010, .012, .0, .05, 9, 3, DARK)
        put(k, f"glove_ring_{side}", b["forearm"], torus(.080, .080, .010, 14, 5), GREEN, (s * .612, .068, 1.436), (1, 0, 0), 70)
        put(k, f"boot_cuff_{side}", b["shin"], torus(.076, .090, .015, 14, 5, flat=1.6), DARK, (s * .091, .040, .150), smooth=70)
        boots(k, side, s, DARK, SHELL, .175)

    # Wiazanie fartucha na lewym biodrze z tylu: wezel i dwa dlugie konce (asymetria).
    knot = Vector((.176, .128, 1.034))
    for i, (dx, dy, h, w) in enumerate(((.050, .030, .330, .046), (.012, .062, .240, .042))):
        streamer(k, f"apron_tie_{i}", [((knot.x + dx * t, knot.y + .008 + dy * t, knot.z - h * t), (1, -.25, .1)) for t in (0, .25, .5, .75, 1)],
                 w, RED, GREEN, lambda p: {HIPS: 1 - max(0, min(1, (.98 - p.z) / .25)) * .6, limb("L")["thigh"]: max(0, min(1, (.98 - p.z) / .25)) * .6}, .004)
    put(k, "apron_knot", HIPS, pill(k, .020, .014, 8, 2), RED, knot, (.5, -.8, .1), 70)
    # Torba na narzedzia po prawej stronie pasa.
    put(k, "tool_pouch", HIPS, k.hull([(-.052, .050, .022, 0), (-.044, .056, .028, 0), (.036, .058, .030, 0), (.046, .050, .024, 0)], 12, 3.2), DARK,
        (-.090, .196, .975), rot=(0, 0, 22), smooth=50)
    put(k, "tool_pouch_flap", HIPS, k.hull([(-.004, .056, .030, 0), (.004, .062, .034, 0), (.026, .062, .034, 0), (.034, .054, .026, 0)], 12, 3.2), SHELL,
        (-.090, .196, .990), rot=(0, 0, 22), smooth=50)
    # Plecy: stelaz i dwa kanistry w V.
    pad(k, "tank_rack", CHEST, ch, (1.150, 1.440), (138, 222), .026, .030, .010, .6, 6, 6, DARK)
    for side, s in SIDES:
        canister(k, side, (s * .082, .268, 1.105), (s * .20, .03, 1))
    k.hose("tank_bridge", CHEST, [(-.075, .30, 1.115), (-.050, .335, 1.060), (.050, .335, 1.060), (.075, .30, 1.115)], .014, DARK, 6, 3)
    # Waz do dyszy: z prawego kanistra przez bark wzdluz ramienia do dloni.
    rb = limb("R")
    skin_hose(k, "hose_0", [(-.150, .262, 1.560), (-.185, .215, 1.600), (-.215, .150, 1.592), (-.250, .100, 1.560), (-.310, .080, 1.545),
                            (-.400, .075, 1.538), (-.520, .072, 1.528), (-.640, .070, 1.522), (-.740, .066, 1.502), (-.800, .050, 1.470)],
              .0155, DARK, (CHEST, rb["shoulder"], rb["upper_arm"], rb["forearm"], rb["hand"]), 6, 3)


def poison_nozzle(k, rig, root):
    """Pistolet rozpylacza: chwyt, komora z zielonym plynem, dysza-lejek. Przod to -Z dloni, gora to -Y."""
    drop("syringe", "syringe_plunger")
    hand = bpy.data.objects["hand_R"]
    held(k, "nozzle", k.lathe([(-.335, .040), (-.325, .044), (-.268, .020), (-.250, .016), (-.205, .016), (-.200, .028), (-.170, .032),
                               (-.165, .022), (-.060, .022), (-.055, .032), (.060, .032), (.075, .018), (.110, .018)], 12), DARK, hand, (0, -.030, 0))
    held(k, "nozzle_tip", k.lathe([(-.336, .034), (-.328, .034), (-.322, .014)], 12), GREEN, hand, (0, -.030, 0))
    held(k, "nozzle_tank", pill(k, .025, .030, 10), GREEN, hand, (0, -.082, -.018), smooth=70)
    held(k, "nozzle_cradle", k.block((.030, .050, .044), .008), SHELL, hand, (0, -.060, -.018))
    held(k, "nozzle_grip", k.block((.034, .110, .050), .010), DARK, hand, (0, .030, .012), (10, 0, 0))
    held(k, "nozzle_guard", k.tube([(0, .002, -.080), (0, .050, -.078), (0, .072, -.030)], .006, 5, 3), SHELL, hand)
    recenter(root)


# ------------------------------------------------------------------------------------------ HELIXA: Pochlaniacz

def absorber(k):
    # Znak: beczka swiatla w klatce z zeber na piersi. Glowa zapadnieta w kolnierzu nurka, reszta skromna.
    strip(k, lambda p, b: b == HEAD or head_and_feet(p, b) or (b in (CHEST, RIBS) and 1.19 < p.z < 1.46 and abs(p.x) < .13))
    dome_ = Orb(k, (0, -.004, 1.672), egg(.114, .132, .126, .140, .130, 2.5, .20))
    k.add("helmet", HEAD, dome_.mesh(20, 10, -84), SHELL, 60)
    dome_.patch("visor_frame", HEAD, (-80, 80), (0, 26), .003, .012, .7, 12, 4, DARK)
    dome_.patch("visor", HEAD, (-60, 60), (10, 17), .012, .005, .9, 10, 2, GLOW)
    k.add("helmet_vents", HEAD, k.api.bm_merge(*[dome_.sheet((a - 4, a + 4), (-40, -10), .003, .006, .9, 2, 4) for a in (-32, -16, 0, 16, 32)]), DARK, 46)
    dome_.line("helmet_ridge", HEAD, [(0, 32), (0, 60), (180, 86), (180, 55), (180, 20)], .012, SHELL, .0, 6, 3)
    put(k, "collar", CHEST, torus(.158, .150, .034, 20, 7, flat=1.15), SHELL, (0, .022, 1.520), rot=(8, 0, 0), smooth=70)
    put(k, "collar_seal", CHEST, torus(.158, .150, .0365, 20, 4, flat=.22), DARK, (0, .022, 1.520), rot=(8, 0, 0), smooth=40)

    t = torso(k, CHESTS + (BELLY,))
    pad(k, "chest_plate", CHEST, t, (1.120, 1.470), (-88, 88), .012, .013, .006, .5, 10, 7, SHELL, DARK)
    # Zbiornik: rdzen swiatla miedzy czerwonym szklem a denkami, piec par zeber zachodzi od bokow ku przodowi.
    y = -.232
    put(k, "tank_core", CHEST, k.lathe([(1.125, .050), (1.140, .070), (1.415, .070), (1.430, .050)], 14), GLOW, (0, y, 0), smooth=60)
    glass = Turn(k, (0, y, 0), [(110, .078), (145, .078)])
    k.add("tank_glass", CHEST, k.api.bm_merge(*[glass.sheet((a, b), (113.5, 142), .002, .008, .3, 5, 5) for a, b in ((62, 176), (184, 298))]), RED, 60)
    put(k, "tank_cap_top", CHEST, k.lathe([(1.408, .080), (1.416, .104), (1.446, .104), (1.470, .080), (1.482, .040)], 16), SHELL, (0, y, 0))
    put(k, "tank_cap_bottom", CHEST, k.lathe([(1.052, .036), (1.066, .076), (1.092, .100), (1.126, .100), (1.134, .080)], 16), SHELL, (0, y, 0))
    for i, z in enumerate((1.402, 1.130)):
        put(k, f"tank_seal_{i}", CHEST, torus(.090, .090, .010, 16, 5), DARK, (0, y, z), smooth=70)
    ribs = []
    for i in range(5):
        z = 1.378 - .052 * i
        w = 1 - .05 * abs(i - 1.5)
        for s in (-1, 1):
            ribs.append(k.tube([(s * .150 * w, -.060, z + .040), (s * .176 * w, -.150, z + .030), (s * .150 * w, -.262, z + .012),
                                (s * .088 * w, -.330, z - .004), (s * .026, -.346, z - .012)], [.017, .018, .016, .013, .007], 5, 2))
    k.add("tank_ribs", CHEST, k.api.bm_merge(*ribs), SHELL, 70)
    for s in (-1, 1):
        k.hose(f"rib_root_{s}", CHEST, [(s * .148, -.075, 1.440), (s * .165, -.085, 1.330), (s * .160, -.085, 1.220), (s * .138, -.080, 1.130)], .020,
               DARK, 6, 3)
    # Rury: gorne przez barki, dolne pod pachami, do bialego plecaka z dyszami wyrzutu.
    def ribbed(name, pts, r):
        k.hose(name, CHEST, pts, r, DARK, 7, 3)
        for i in (1, -2):  # obejmy
            put(k, f"{name}_clamp{i}", CHEST, k.lathe([(-.014, r * 1.28), (.014, r * 1.28)], 8), SHELL, pts[i], Vector(pts[i + 1]) - Vector(pts[i - 1]))
    ribbed("hose_0", [(.055, y + .010, 1.470), (.085, y + .030, 1.530), (.150, -.120, 1.590), (.190, .020, 1.602), (.165, .150, 1.560), (.100, .230, 1.450)], .024)
    ribbed("hose_1", [(-.055, y + .010, 1.470), (-.085, y + .030, 1.530), (-.150, -.120, 1.590), (-.190, .020, 1.602), (-.165, .150, 1.560), (-.100, .230, 1.450)], .024)
    ribbed("hose_2", [(.060, y + .020, 1.075), (.125, -.175, 1.086), (.180, -.050, 1.104), (.172, .090, 1.120), (.095, .190, 1.190)], .018)
    ribbed("hose_3", [(-.060, y + .020, 1.075), (-.125, -.175, 1.086), (-.180, -.050, 1.104), (-.172, .090, 1.120), (-.095, .190, 1.190)], .018)
    put(k, "pack", CHEST, k.hull([(1.125, .090, .046, 0), (1.145, .122, .066, 0), (1.300, .136, .078, 0), (1.440, .124, .068, 0), (1.468, .086, .040, 0)],
                                 18, 2.8), SHELL, (0, .205, 0), smooth=60)
    put(k, "pack_spine", CHEST, k.hull([(1.150, .022, .020, 0), (1.170, .032, .030, 0), (1.420, .032, .030, 0), (1.440, .020, .016, 0)], 10, 2.6), DARK,
        (0, .272, 0), smooth=60)
    for i in range(3):
        put(k, f"pack_light_{i}", CHEST, pill(k, .010, .012, 8, 2), GLOW, (0, .300, 1.215 + .080 * i), smooth=70)
    vents, hot = [], []
    for s in (-1, 1):
        for z in (1.225, 1.375):
            m = Matrix.Translation(Vector((s * .082, .262, z))) @ Vector((s * .35, .90, .16)).to_track_quat("Z", "Y").to_matrix().to_4x4()
            for bag, prof in ((vents, [(-.020, .030), (.030, .036), (.040, .034), (.026, .026)]), (hot, [(.014, .026), (.026, .024)])):
                bm = k.lathe(prof, 9)
                bm.transform(m)
                bag.append(bm)
    k.add("pack_vents", CHEST, k.api.bm_merge(*vents), DARK, 46)
    k.add("pack_heat", CHEST, k.api.bm_merge(*hot), GLOW, 46)

    belly = torso(k, (BELLY, RIBS, HIPS))
    k.ring("belt", HIPS, (0, 0, 1.026), .056, .013, .012, bones=(HIPS, BELLY), count=18)
    pad(k, "belt_buckle", HIPS, torso(k, (HIPS, BELLY)), (1.000, 1.052), (-20, 20), .024, .010, .004, .9, 4, 3)
    pad(k, "tail_plate", HIPS, torso(k, (HIPS,)), (.900, 1.000), (146, 214), .010, .010, .010, .8, 5, 4, trim=RED)
    for side, s in SIDES:
        b = limb(side)
        a, g = arm(k, side, s), leg(k, side, s)
        put(k, f"shoulder_pad_{side}", b["upper_arm"], cap(k, (.106, .112, .074), 86, .9, .012, 7, 7, True), (SHELL, RED), (s * .236, .066, 1.446),
            rot=(0, s * 30, 0), smooth=44)
        pad(k, f"bracer_{side}", b["forearm"], a, (.500, .706), (-124, 124), .010, .011, .010, .6, 7, 5, trim=RED)
        k.ring(f"arm_band_{side}", b["upper_arm"], (s * .400, .068, 1.439), .036, .010, .008, (1, 0, 0), RED, count=12, bones=(b["upper_arm"],))
        pad(k, f"hip_plate_{side}", b["thigh"], torso(k, (HIPS, b["thigh"])), (.850, 1.005), (s * 34, s * 122) if s > 0 else (-122, -34), .022, .012, .010,
            .7, 6, 5, trim=RED)
        k.ring(f"thigh_strap_{side}", b["thigh"], (s * .091, 0, .700), .032, .009, .006, bones=(b["thigh"],), count=12, mat=RED)
        knee = Orb(k, (s * .091, -.026, .530), egg(.058, .060, .03, .066, .066, 2.3, .2))
        knee.patch(f"knee_{side}", b["shin"], (-80, 80), (-68, 72), .0, .012, .9, 6, 5, SHELL, RED)
        pad(k, f"greave_{side}", b["shin"], g, (.150, .452), (-90, 90), .010, .012, .010, .6, 6, 5, trim=RED)
        boots(k, side, s)
    # Asymetria: wskaznik poziomu ladunku na prawym karwaszu.
    pad(k, "gauge_frame", limb("R")["forearm"], arm(k, "R", -1), (.525, .680), (-26, 26), .030, .006, .002, .8, 4, 5, DARK)
    on = pad.on
    k.add("gauge", limb("R")["forearm"], k.api.bm_merge(*[k.tube([on(x, -15, .001), on(x, 0, .002), on(x, 15, .001)], .0055, 5, 2)
                                                          for x in (.555, .585, .615, .645)]), GLOW, 60)


def rod():
    """Wspolna czesc broni w dloni: czysci stara palke i zwraca wezel."""
    drop("baton_shaft", "baton_coil", "baton_tip")
    return bpy.data.objects["baton"]


def absorber_rod(k, rig, root):
    """Palka rozladowcza: ciemny trzon, bialy kosz z trzech zeber wokol swiecacego rdzenia."""
    baton = rod()
    held(k, "baton_shaft", forward(k.lathe([(-.150, .014), (-.142, .024), (-.110, .026), (-.100, .019), (.070, .019), (.078, .036), (.094, .036),
                                            (.104, .022), (.330, .020), (.345, .034), (.375, .036), (.385, .024)], 9)), DARK, baton)
    held(k, "baton_coil", forward(k.lathe([(.150, .025), (.160, .029), (.215, .029), (.225, .025)], 9)), SHELL, baton)
    held(k, "baton_tip", forward(pill(k, .032, .075, 10, 2)), GLOW, baton, (0, -.500, 0), smooth=70)
    cage = []
    for i in range(3):
        w = TAU * i / 3 + .5
        d = Vector((math.cos(w), 0, math.sin(w)))
        cage.append(k.tube([d * .024 + Vector((0, -.372, 0)), d * .050 + Vector((0, -.430, 0)), d * .052 + Vector((0, -.560, 0)), d * .026 + Vector((0, -.640, 0)),
                            Vector((0, -.662, 0))], [.010, .010, .009, .008, .005], 5, 2))
    held(k, "baton_cage", k.api.bm_merge(*cage), SHELL, baton, smooth=70)
    bpy.data.objects["baton_hit"].location.y = -.64
    recenter(root)


# ------------------------------------------------------------------------------------------ CHOR: Mnich

BELL = [(154.0, .186), (154.8, .200), (157.0, .190), (161, .172), (167, .157), (174, .147), (182, .137), (189, .118), (194, .088), (197.2, .050), (198.4, .012)]


def small_bell(k, r=.024, h=.050):
    """Dzwonek procesyjny (os Z, otwor w dol)."""
    return k.lathe([(-h, r * .84), (-h * .98, r), (-h * .80, r * .86), (-h * .35, r * .66), (-h * .08, r * .46), (0, r * .16)], 10)


def monk(k):
    # Znak: ogromny dzwon zamiast glowy. Bryly: dzwon, szerokie rekawy, ciemna szata do ziemi w ciezkich faldach.
    def hidden(p, b):
        return (coat_cover(0, .90)(p, b) or b == HEAD or b in (HIPS, NECK) or (b.startswith(("DEF-thigh", "DEF-shin")) and p.z > .30))
    strip(k, hidden)
    bell = Turn(k, (0, -.004, 0), BELL)
    k.add("bell", HEAD, k.lathe([(z / 100, r) for z, r in BELL], 28), SHELL, 60, (0, -.004, 0))
    put(k, "bell_rim", HEAD, torus(.199, .199, .013, 28, 6, flat=1.1), DARK, (0, -.004, 1.546), smooth=70)
    put(k, "bell_mouth", HEAD, k.lathe([(1.536, .186), (1.542, .186)], 20), DARK, (0, -.004, 0))
    ribs = []
    for i in range(12):
        az = 30 * i + 15
        if abs(math.remainder(az, 360)) < 20:
            continue
        ribs.append(k.tube([bell.raw(az, z) for z in (158, 166, 175, 184, 191.5)], [.0085, .0075, .007, .0065, .005], 5, 1))
    k.add("bell_ribs", HEAD, k.api.bm_merge(*ribs), SHELL, 70)
    for i, (z, r, w) in enumerate(((160.0, .1770, .0065), (187.0, .1275, .0065))):
        put(k, f"bell_band_{i}", HEAD, torus(r, r, w, 28, 5), RED, (0, -.004, z / 100), smooth=70)
    # Otwor swiatla: ostrolukowe okno z trzema szczelinami w ciemnej wnece.
    k.add("bell_window", HEAD, k.api.bm_merge(bell.sheet((-27, 27), (161.5, 184), .003, .010, .85, 8, 8)), DARK, 46)
    k.add("visor", HEAD, k.api.bm_merge(*[bell.sheet((a - 3.6, a + 3.6), (lo, hi), .009, .005, .9, 2, 5)
                                          for a, lo, hi in ((-14.5, 165.5, 177.5), (0, 164, 181.5), (14.5, 165.5, 177.5))]), GLOW, 46)
    put(k, "bell_crown", HEAD, k.lathe([(1.965, .052), (1.985, .056), (1.995, .040)], 14), DARK, (0, -.004, 0))
    for i, turn in enumerate((0, 90)):
        put(k, f"bell_loop_{i}", HEAD, torus(.030, .034, .010, 10, 5, (90, 270)), DARK, (0, -.004, 1.990), rot=(90, 0, turn), smooth=70)
    put(k, "neck_veil", NECK, k.lathe([(1.470, .150), (1.500, .110), (1.560, .098)], 16), DARK, (0, .020, 0), smooth=70)

    # Szata: gora, dwie pelerynki, cztery poly do ziemi, rekawy-dzwony.
    bodice(k, "robe_top", (.98, 1.490), (0, 360), .022, DARK, None, 24, 8, folds=8, depth=.006)
    mantle(k, "mantle", (1.545, .100, .100), (1.265, .228), (.360, 1.560), (1.215, .222), DARK, SHELL, 32, 5, 8, .010, tip=.040)
    mantle(k, "mantle_top", (1.560, .098, .098), (1.415, .212), (.262, 1.574), (1.380, .214), RED, SHELL, 28, 3, 6, .006, tip=.045)
    for side, s in SIDES:
        tag = "" if side == "L" else "_R"
        k.coat("robe_front" + tag, side, 0, 92, 1.055, .955, (.180, .162), (.130, .125), 3.0, .030, None, DARK, SHELL,
               (False, False), 13, 8, seed=2)
        k.coat("robe_back" + tag, side, 86, 180, 1.055, .960, (.187, .169), (.130, .170), 3.0, .032, None, DARK, SHELL,
               (False, False), 13, 8, seed=5)
        # Stula: czerwony pas z biala lamowka od karku do kolan.
        k.coat(f"stole_{side}", side, 0, 18, 1.075, .72, (.200, .186), (.112, .106), .4, .010, lambda u: .035 * (1 - abs(2 * u - 1)), RED, SHELL,
               (True, True), 4, 7, seed=2)
        sheet(k, f"stole_top_{side}", BELLY, torso(k, CHESTS + (BELLY,)), [(1.300, s * .3, s * 20), (1.200, s * .3, s * 20), (1.120, s * .3, s * 20),
              (1.045, s * .3, s * 20)], .044, .007, 3, 4, RED, SHELL)
        sleeve(k, f"sleeve_{side}", side, s, (.150, .735), (.098, .118), .110, .060, 5, .008, DARK, SHELL, 9, 16, 2.0, seam=None, lining=.007)
        sleeve(k, f"undersleeve_{side}", side, s, (.560, .725), (.066, .058), .0, .0, 3, .002, RED, None, 3, 10)
        boots(k, side, s, DARK, None)
    # Pas ze sznura z wezlem i peczkiem dzwonkow na lewym biodrze.
    rope = [Vector((.204 * math.sin(TAU * i / 26), -.186 * math.cos(TAU * i / 26), 1.050 + .006 * math.sin(TAU * i * 7 / 26))) for i in range(27)]
    k.hose("rope", HIPS, rope, .013, SHELL, 6, 1)
    a0 = math.radians(38)
    knot = Vector((.208 * math.sin(a0), -.190 * math.cos(a0), 1.045))
    put(k, "rope_knot", HIPS, pill(k, .022, .012, 9, 2), SHELL, knot, (1, .3, .2), 70)
    ropes, bells, tongues = [], [], []
    for dx, h in ((-.020, .150), (.012, .235), (.040, .115)):
        end = knot + Vector((dx + .035, -.040 + .3 * dx, -h))
        ropes.append(k.tube([knot, knot.lerp(end, .5) + Vector((0, -.012, 0)), end], .0065, 5, 2))
        bells.append(small_bell(k, .026, .054))
        bells[-1].transform(Matrix.Translation(end))
        tongues.append(pill(k, .009, .004, 7, 2))
        tongues[-1].transform(Matrix.Translation(end - Vector((0, 0, .058))))
    k.add("bell_ropes", HIPS, k.api.bm_merge(*ropes), SHELL, 70)
    k.add("belt_bells", HIPS, k.api.bm_merge(*bells), SHELL, 50)
    k.add("belt_tongues", HIPS, k.api.bm_merge(*tongues), GLOW, 60)


def monk_staff(k, rig, root):
    """Kij procesyjny: ciemny drzewiec, bialy pastoral-kolo z trzema dzwonkami i swiecacym sercem."""
    baton = rod()
    held(k, "baton_shaft", forward(k.lathe([(-.320, .008), (-.310, .018), (-.250, .018), (-.240, .013), (.440, .014), (.450, .023), (.480, .023),
                                            (.490, .012)], 9)), DARK, baton)
    held(k, "baton_wrap", forward(k.lathe([(-.055, .018), (-.045, .021), (.045, .021), (.055, .018)], 9)), RED, baton)
    held(k, "baton_ring", torus(.105, .105, .012, 22, 6), SHELL, baton, (0, -.592, 0), (0, 90, 0), 70)
    held(k, "baton_tip", Orb(k, (0, 0, 0), egg(.030, .046, .058, .044, .044, 1.7, 0)).mesh(10, 6), GLOW, baton, (0, -.592, 0), smooth=70)
    held(k, "baton_coil", k.api.bm_merge(k.tube([(0, -.490, 0), (0, -.548, 0)], .009, 5, 1), k.tube([(0, -.640, 0), (0, -.690, 0)], .009, 5, 1),
                                         k.tube([(0, -.592, .040), (0, -.592, .100)], .007, 5, 1), k.tube([(0, -.592, -.040), (0, -.592, -.100)], .007, 5, 1)),
         SHELL, baton, smooth=70)
    held(k, "baton_finial", forward(k.lathe([(.692, .014), (.712, .020), (.760, .003)], 8)), SHELL, baton)
    bells = []
    for sz in (-1, 1):  # po dwa dzwonki z kazdej strony kola
        for y in (-.625, -.545):
            bm = small_bell(k, .026, .055)
            bm.transform(Matrix.Translation(Vector((0, y, sz * .112))) @ k.api._enemy_rot(0 if sz < 0 else 180, 0, 0))
            bells.append(bm)
    held(k, "baton_bells", k.api.bm_merge(*bells), RED, baton, smooth=50)
    bpy.data.objects["baton_hit"].location.y = -.66
    recenter(root)


# ------------------------------------------------------------------------------------------ CHOR: Migniecie

def streamer(k, name, points, width, mat, trim=None, bones=None, bow=.012, lining=.004):
    """Pas materialu jak smuga ruchu: wstega po krzywej, zwezona ku koncowi. points = [(punkt, kierunek szerokosci)]."""
    rows = []
    n = len(points) - 1
    for i, (p, side) in enumerate(points):
        t = i / n
        w = width * (1 - .85 * t ** 1.8)
        p, side = Vector(p), Vector(side).normalized()
        rows.append([p - side * w / 2, p + Vector((0, bow * (1 - t), bow * .3)), p + side * w / 2])
    return cloth(k, name, rows, (mat, trim) if trim else mat, bones, lambda p: Vector((0, 1, .2)), (lambda r, c: c == 1) if trim else None, False,
                 lining, 40)


def blinker(k):
    # Znak: postac rozcieta swiatlem na dwie polowy (biala i ciemna), przesuniete wzgledem siebie; smugi tkaniny z jednego boku.
    def hidden(p, b):
        return (coat_cover(0, .90)(p, b) or b == HEAD or b in (HIPS, NECK) or (b.startswith(("DEF-thigh", "DEF-shin")) and p.z > .34))
    strip(k, hidden)
    mask = Orb(k, (0, -.006, 1.690), egg(.108, .142, .122, .168, .158, 2.05, .46, .02))
    halves = {}
    for s in (1, -1):
        bm = mask.mesh(24, 14, -86)
        for v in bm.verts:  # poszarpana krawedz pekniecia
            v.co.x -= .010 * math.sin(v.co.z * 74 + (0 if v.co.y < 0 else 1.6))
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-5, plane_co=(s * .013, 0, 0), plane_no=(-s, 0, 0), clear_outer=True)
        bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary])
        for v in bm.verts:
            v.co.x += .010 * math.sin(v.co.z * 74 + (0 if v.co.y < 0 else 1.6))
        shift = Vector((.005, 0, -.014)) if s > 0 else Vector((-.007, .010, .020))
        bm.transform(Matrix.Translation(shift))
        halves[s] = shift
        k.add("mask_L" if s > 0 else "mask_R", HEAD, bm, SHELL if s > 0 else RED, 50)
    # Rdzen swiatla w szczelinie i po jednym oku na polowe.
    core = Orb(k, (0, -.004, 1.690), egg(.013, .1405, .112, .160, .150, 2.05, .1, .02))
    k.add("mask_slit", HEAD, core.mesh(14, 10), GLOW, 60)
    eyes, frames = [], []
    for s in (1, -1):
        for bag, args in ((frames, ((s * 14, s * 52), (-3, 15), .001, .008, .95, 6, 4)), (eyes, ((s * 18, s * 48), (2.5, 9.5), .007, .005, .95, 6, 2))):
            if s < 0:
                args = ((args[0][1], args[0][0]), *args[1:])
            bm = mask.sheet(*args)
            bm.transform(Matrix.Translation(halves[s]))
            bag.append(bm)
    k.add("eye_frames", HEAD, k.api.bm_merge(*frames), DARK, 46)
    k.add("visor", HEAD, k.api.bm_merge(*eyes), GLOW, 46)
    # Kaptur odsuniety za maska: dwie warstwy jak powidok.
    for i, (grow, back, mat, trim) in enumerate(((1.12, .030, DARK, RED), (1.26, .062, RED, SHELL))):
        shade = Orb(k, (0, .004 + back * .6, 1.692), egg(.112 * grow, .10, .124 * grow + back * .4, .164 * grow, .15, 2.1, .1, .05))
        shade.patch("hood" if i == 0 else "hood_echo", HEAD, (84 + 14 * i, 276 - 14 * i), (-46 + 12 * i, 84 - 4 * i), .0, .008, .35, 14, 8, mat, trim)

    # Szata: lewa polowa biala, prawa ciemna, miedzy nimi swiatlo od szyi do ziemi.
    bodice(k, "robe_top_L", (.99, 1.490), (5, 178), .018, SHELL, None, 13, 8, folds=6, depth=.003, lining=.005)
    bodice(k, "robe_top_R", (.99, 1.490), (182, 355), .018, DARK, None, 13, 8, folds=6, depth=.003, lining=.005)
    ax = torso(k)
    seam = [(1.500, .012), (1.440, .012), (1.360, .012), (1.270, .012), (1.170, .012), (1.060, .016)]
    k.hose("chest_cut", CHEST, [ax.center(z) + ax.dir(0) * (ax.radius(z, 0) + e) for z, e in seam], .011, GLOW, 5, 2)
    k.hose("back_cut", CHEST, [ax.center(z) + ax.dir(math.pi) * (ax.radius(z, math.pi) + e) for z, e in seam], .010, GLOW, 5, 2)
    collar(k, "collar", (8, 178), (.082, .080), 1.488, lambda w: .058 - .018 * math.cos(w), .020, SHELL, RED, 10, 2, .024)
    collar(k, "collar_dark", (182, 352), (.082, .080), 1.500, lambda w: .070 - .018 * math.cos(w), .026, RED, DARK, 10, 2, .024)
    for side, s in SIDES:
        light = side == "L"
        mat, trim = (SHELL, RED) if light else (DARK, RED)
        k.coat("robe_front" if light else "robe_front_R", side, 3, 92, 1.050, .880 if light else .935, (.166, .150), (.075, .090), 2.0, .017, None, mat, trim,
               (True, False), 10, 8, seed=3)
        k.coat("robe_back" if light else "robe_back_R", side, 86, 177, 1.050, .900 if light else .950, (.173, .157), (.075, .130), 2.0, .019, None, mat, trim,
               (False, True), 10, 8, seed=6)
        # Szczelina swiatla za polami (przod i tyl), przypieta do obu nog jak szata.
        k.coat("robe_cut_0" if light else "robe_cut_1", side, 0, 8, 1.045, .80, (.128, .112), (.045, .062), .2, .0, None, GLOW, None, cols=2, rows=8)
        k.coat(f"robe_cut_back_{side}", side, 172, 180, 1.045, .80, (.128, .112), (.045, .100), .2, .0, None, GLOW, None, cols=2, rows=8)
        sleeve(k, f"sleeve_{side}", side, s, (.150, .800), (.090, .082), .030, .030, 4, .005, mat, trim, 9, 14, 1.6, lining=.005)
        b = limb(side)
        a = arm(k, side, s)
        k.hose(f"sleeve_cut_{side}", b["forearm"], [a.center(x) + UP * r for x, r in ((.520, .078), (.600, .080), (.690, .082), (.770, .083))], .0075, GLOW, 5, 2)
        boots(k, side, s, DARK, mat if light else RED)
    k.ring("belt", HIPS, (0, 0, 1.042), .054, .012, .034, bones=(HIPS, BELLY), count=20, mat=RED)
    # Smugi: rownolegle wstegi zdmuchniete w prawo i w tyl, jakby cialo zdazylo juz przeskoczyc w lewo.
    chest_w, hip_w = (lambda p: {CHEST: 1.0}), (lambda p: {HIPS: 1.0})
    for i, (z, w, length, mat, trim) in enumerate(((1.465, .105, .78, RED, SHELL), (1.345, .085, .56, SHELL, RED), (1.225, .100, .70, RED, SHELL),
                                                   (1.105, .080, .50, SHELL, RED), (.985, .095, .64, RED, SHELL), (.860, .075, .46, SHELL, RED))):
        pts = []
        for j in range(8):
            t = j / 7
            pts.append(((-.105 - .02 * (i > 3) - length * .74 * t ** 1.25, .150 + .015 * (i > 3) + length * .62 * math.sin(t * 1.35),
                         z + .030 * math.sin(t * 5.6) - .05 * t), (.10, 0, 1)))
        streamer(k, f"trail_{i}", pts, w, mat, trim, chest_w if z > 1.15 else hip_w)
    b = limb("R")
    pad(k, "trail_root", CHEST, ax, (1.180, 1.500), (184, 226), .026, .008, .006, .6, 4, 7, DARK, RED)


def blinker_blade(k, rig, root):
    """Klinga swiatla rozcieta na trzy odlamki, biala oprawa tylko u nasady."""
    baton = rod()
    held(k, "baton_shaft", forward(k.lathe([(-.085, .012), (-.078, .021), (.060, .019), (.068, .030), (.082, .030), (.092, .016)], 10)), DARK, baton)
    held(k, "baton_guard", k.tube([(0, -.075, -.062), (0, -.098, -.030), (0, -.104, 0), (0, -.098, .030), (0, -.075, .062)], [.004, .010, .012, .010, .004], 6, 2),
         SHELL, baton, smooth=70)
    shards = []
    for y0, y1, w0, w1, off in ((.115, .330, .030, .034, 0), (.345, .530, .033, .027, .010), (.545, .740, .025, .002, .002)):
        cut = .022
        prof = [(-y0, -w0 + off), (-y0 - cut, w0 * .8 + off), (-y1 - cut * .6, w1 * .8 + off + .008), (-y1, -w1 + off + .010)]
        shards.append(k.fin(prof, .016, .2))
    held(k, "baton_tip", k.api.bm_merge(*shards), GLOW, baton)
    bpy.data.objects["baton_hit"].location.y = -.70
    recenter(root)


# ------------------------------------------------------------------------------------------ CHOR: Iluzjonista

def theatre_mask(k, mood, nu=12, nv=12):
    """Twarz-maska w ukladzie lokalnym (przod -Y): zwraca (czasza, oczy, ciemne oprawy). mood: 0 spokoj, 1 smiech, -1 placz."""
    def depth(x, z):
        q = -.052 * math.sqrt(max(0, 1 - min(1, (x / .092) ** 2 * .85 + (z / .135) ** 2 * .55)))
        bumps = [(0, .010, .010, .030, .012), (0, -.018, .013, .013, .020), (.036, .052, .024, .009, .010), (.036, .028, .021, .014, -.012),
                 (.050, -.012, .020, .018, .008), (0, -.052, .024, .006, .006), (0, -.068, .020, .006, .006), (0, -.106, .022, .016, .008)]
        for bx, bz, wx, wz, push in bumps:
            q -= push * math.exp(-((abs(x) - bx) / wx) ** 2 - ((z - bz) / wz) ** 2)
        return q

    def spot(x, z, lift=0.0):
        width = 1 - .42 * max(0, -z / .135) ** 1.7
        return Vector((x * width, depth(x, z) - lift, z))

    def face(u, v):
        x, y = rounded(u, v, .96)
        return spot(.092 * x, .135 * y)

    def slot(cx, cz, rx, rz, slant, bend, lift, thick):
        def point(u, v):
            x, y = rounded(u, v, .95)
            px = cx + rx * x
            return spot(px, cz + rz * y + slant * x * math.copysign(1, cx or 1) - bend * x * x, lift)
        return k.patch(point, 6, 2, thick)
    shell_ = k.patch(face, nu, nv, .010)
    tilt = {0: 0, 1: -.004, -1: .009}[mood]
    glow = [slot(s * .036, .028, .021, .0062, -tilt, .004 * mood, .004, .005) for s in (-1, 1)]
    dark = [slot(s * .036, .028, .027, .0115, -tilt, .004 * mood, .0005, .006) for s in (-1, 1)]
    glow.append(slot(0, -.060, .028 if mood else .018, .0035, 0, -.016 * mood, .006, .004))
    dark.append(slot(0, -.060, .035 if mood else .024, .0085, 0, -.016 * mood, .002, .005))
    return shell_, k.api.bm_merge(*glow), k.api.bm_merge(*dark)


def illusionist(k):
    # Znak: potrojna maska na tle wachlarza kolnierza. Bryly: wachlarz, dopasowany frak, dwa dlugie ogony.
    strip(k, lambda p, b: (coat_cover(0, 1.08)(p, b) and not b.startswith("DEF-thigh")) or b == HEAD)
    skull = Orb(k, (0, .012, 1.690), egg(.112, .100, .126, .152, .142, 2.1, .30, .02))
    k.add("hood", HEAD, skull.mesh(16, 8, -84), DARK, 60)
    glows = []
    for name, yaw, mood, out in (("face_front", 0, 0, .092), ("face_side_L", 82, 1, .072), ("face_side_R", -82, -1, .072)):
        w = math.radians(yaw)
        m = (Matrix.Translation(Vector((out * math.sin(w), .006 - out * math.cos(w), 1.690 + (.0 if yaw else .004))))
             @ Matrix.Rotation(w, 4, "Z") @ Matrix.Rotation(math.radians(-4 if yaw else 0), 4, "X"))
        shell_, glow, dark = theatre_mask(k, mood, 9 if yaw else 12, 10 if yaw else 11)
        for bm in (shell_, glow, dark):
            bm.transform(m)
        k.add(name, HEAD, shell_, SHELL, 60)
        k.add(name + "_frames", HEAD, dark, DARK, 46)
        if yaw:
            k.add(name + "_eyes", HEAD, glow, GLOW, 46)
        else:
            k.add("visor", HEAD, glow, GLOW, 46)
    # Szwy miedzy twarzami i diadem z trzema lzami.
    for s in (-1, 1):
        k.hose(f"mask_seam_{s}", HEAD, [skull.at(s * 41, 62, .006), skull.at(s * 41, 30, .012), skull.at(s * 41, 0, .012), skull.at(s * 41, -30, .008), skull.at(s * 41, -55, .006)],
               .008, RED, 6, 2)
    put(k, "diadem", HEAD, torus(.108, .116, .009, 20, 5), RED, (0, .010, 1.792), rot=(-4, 0, 0), smooth=70)
    for i, a in enumerate((0, 82, -82)):
        w = math.radians(a)
        put(k, f"diadem_tear_{i}", HEAD, k.lathe([(-.026, .002), (-.012, .011), (.004, .012), (.034, .002)], 8), GLOW,
            (.119 * math.sin(w), .010 - .127 * math.cos(w), 1.806), smooth=60)

    # Kolnierz-wachlarz: plisowany, biale i czerwone plisy na zmiane, piora z lamowka.
    folds = 13
    rows_fan, tips = [], []
    for t in (0, .35, .70, .90, 1):
        row = []
        for c in range(2 * folds + 1):
            a = math.radians(-104 + 208 * c / (2 * folds))
            peak = 1 if c % 2 else .90
            r = lerp(.100, .345 * peak, t)
            zig = (.013 if c % 2 else -.013) * (.3 + .9 * t)
            row.append(Vector((r * math.sin(a), .085 + .075 * t + zig - .115 * t * (1 - math.cos(a)) , 1.500 + r * math.cos(a) * 1.10 - .030 * (1 - t))))
        rows_fan.append(row)
    fan = cloth(k, "collar_fan", rows_fan, (SHELL, RED), lambda p: {CHEST: 1.0}, lambda p: Vector((0, -1, 0)), lambda r, c: r >= 3 or (c // 2) % 2 == 1, False, .006, 25)
    assert fan
    for c in range(1, 2 * folds + 1, 2):
        tips.append(k.lathe([(-.012, .002), (0, .011), (.016, .002)], 6))
        tips[-1].transform(Matrix.Translation(rows_fan[-1][c]))
    k.add("fan_gems", CHEST, k.api.bm_merge(*tips), GLOW, 60)

    # Frak: dopasowana gora, klapy, krotki przod w szpic i dwa ogony; pod spodem ciemna kamizelka i zabot.
    bodice(k, "coat_top", (1.045, 1.490), (20, 340), .016, SHELL, RED, 20, 7, folds=5, depth=.0015)
    on = bodice.on
    collar(k, "neck_band", (0, 360), (.074, .072), 1.485, lambda w: .062, .006, DARK, None, 16, 1, .022)
    ch = torso(k, CHESTS + (BELLY,))
    pad(k, "waistcoat", CHEST, ch, (1.050, 1.440), (-28, 28), .008, .008, .004, .3, 6, 7, RED)
    for side, s in SIDES:
        sheet(k, f"lapel_{side}", CHEST, ch, [(1.480, s * 16, s * 44), (1.410, s * 11, s * 48), (1.390, s * 10, s * 38), (1.300, s * 10, s * 28), (1.200, s * 14, s * 22)],
              .024, .009, 3, 7, RED, DARK)
    k.coat("waistcoat_L", "L", 0, 30, 1.050, .115, (.158, .140), (.010, .010), .3, .0, lambda u: .055 * (1 - abs(2 * u - 1)), RED, DARK, (False, True), 4, 3, seed=1, stiff=.7)
    k.coat("waistcoat_R", "R", 0, 30, 1.050, .115, (.158, .140), (.010, .010), .3, .0, lambda u: .055 * (1 - abs(2 * u - 1)), RED, DARK, (False, True), 4, 3, seed=1, stiff=.7)
    # Plecy fraka: szew, dragon i dwa guziki nad rozcieciem ogonow.
    for i, deg in enumerate((150, 210)):
        skin_hose(k, f"back_seam_{i}", [on(z, 180 + (deg - 180) * w, .002) for z, w in ((1.450, 1.25), (1.340, .9), (1.220, .55), (1.090, .35))], .0065, RED, TORSO, 5, 2)
    pad(k, "back_tab", HIPS, torso(k, (HIPS, BELLY, RIBS)), (1.066, 1.108), (146, 214), .030, .007, .003, .6, 6, 2, RED, DARK)
    ruff = []
    for i, z in enumerate((1.440, 1.400, 1.362)):
        ruff.append(k.hull([(-.024, .034 - .006 * i, .012, 0), (-.006, .042 - .006 * i, .022, 0), (.018, .022, .014, 0)], 10, 2))
        ruff[-1].transform(Matrix.Translation(chest_point(ch, z, 0, .026 - .002 * i)) @ k.api._enemy_rot(-12, 0, 0))
    k.add("jabot", CHEST, k.api.bm_merge(*ruff), SHELL, 60)
    put(k, "chest_seam", CHEST, k.lathe([(-.004, .012), (.004, .012), (.010, .005)], 8), GLOW, chest_point(ch, 1.442, 0, .050), FRONT)
    buttons = []
    for z in (1.270, 1.205, 1.140):
        bm = toward(k.lathe([(-.006, .010), (.004, .010), (.008, .006)], 8), FRONT)
        bm.transform(Matrix.Translation(chest_point(ch, z, 0, .017)))
        buttons.append(bm)
    for a in (156, 204):
        bm = toward(k.lathe([(-.006, .012), (.004, .012), (.009, .007)], 8), ch.dir(math.radians(a)))
        bm.transform(Matrix.Translation(chest_point(ch, 1.087, a, .042)))
        buttons.append(bm)
    k.add("buttons", CHEST, k.api.bm_merge(*buttons), GLOW, 50)
    k.ring("belt", HIPS, (0, 0, 1.036), .044, .010, .020, bones=(HIPS, BELLY), count=20, mat=DARK)
    for side, s in SIDES:
        k.coat("coat_back" if side == "L" else "coat_back_R", side, 112, 178, 1.062, .82, (.170, .146), (.080, .190), 1.4, .016,
               lambda u: -.30 * (1 - u) ** 1.3, SHELL, RED, (True, True), 9, 9, seed=4 + s)
        k.coat(f"coat_front_{side}", side, 34, 114, 1.062, .150, (.170, .148), (.030, .030), 1.0, .006, lambda u: .11 * (1 - u) ** 2 + .04 * u, SHELL, RED,
               (True, False), 7, 4, seed=1, stiff=.4)
        sleeve(k, f"sleeve_{side}", side, s, (.150, .660), (.092, .058), .0, .0, 3, .002, SHELL, None, 7, 11, .8)
        b = limb(side)
        a, g = arm(k, side, s), leg(k, side, s)
        # Szeroki mankiet i biala rekawiczka.
        put(k, f"cuff_{side}", b["forearm"], k.lathe([(-.060, .058), (-.050, .064), (.030, .080), (.036, .076), (.028, .060)], 14), RED, (s * .660, .068, 1.439), (s, 0, 0))
        put(k, f"cuff_lace_{side}", b["forearm"], k.lathe([(-.030, .050), (.050, .066), (.054, .062), (.046, .046)], 14), SHELL, (s * .660, .068, 1.439), (s, 0, 0))
        pad(k, f"bracer_{side}", b["hand"], arm(k, side, s, (b["hand"],)), (.742, .815), (-84, 84), .004, .007, .003, .7, 5, 4, SHELL)
        put(k, f"shoulder_pad_{side}", b["upper_arm"], cap(k, (.084, .092, .040), 80, .9, .009, 7, 6, True, 7, .003), (RED, SHELL), (s * .196, .066, 1.484),
            rot=(0, s * 18, 0), smooth=44)
        # Spodnie z lampasem, kamasze.
        k.hose(f"stripe_{side}", b["thigh"], [g.center(z) + g.dir(math.pi / 2) * (g.radius(z, math.pi / 2) + .004) for z in (.93, .80, .68, .56)], .008, RED, 5, 2)
        pad(k, f"shin_plate_{side}", b["shin"], g, (.140, .400), (-150, 150), .008, .009, .004, .25, 8, 4, SHELL, RED)
        boots(k, side, s, DARK, SHELL, .13)
    # Asymetria: lancuszek z lustrzanym medalionem na lewym biodrze.
    k.hose("chain", HIPS, [(.060, -.172, 1.030), (.100, -.186, .985), (.150, -.150, .975), (.182, -.080, 1.020)], .005, GLOW, 5, 3)


def illusion_pistol(k, rig, root):
    """Bialy pistolet pojedynkowy: dluga lufa w oprawie, kurek-luk, czerwony rdzen."""
    drop("rifle_body", "rifle_light_-1", "rifle_light_1")
    rifle = bpy.data.objects["rifle"]
    held(k, "rifle_body", forward(k.hull([(-.075, .010, .014, .046), (-.060, .019, .028, .042), (-.010, .022, .034, .038), (.060, .021, .030, .044), (.120, .017, .021, .050),
                                          (.185, .015, .017, .050), (.195, .020, .022, .050), (.225, .020, .022, .050), (.232, .014, .016, .050)], 12, 2.3)), SHELL, rifle, smooth=50)
    held(k, "rifle_bore", forward(k.lathe([(.228, .012), (.258, .012), (.262, .008)], 10)), DARK, rifle, (0, 0, .050))
    held(k, "rifle_grip", k.tube([(0, .030, .030), (0, .044, -.010), (0, .052, -.060), (0, .040, -.098)], [.020, .021, .020, .023], 8, 3), DARK, rifle, smooth=70)
    held(k, "rifle_cap", pill(k, .022, .003, 9, 2), SHELL, rifle, (0, .037, -.106), smooth=70)
    held(k, "rifle_hammer", k.tube([(0, .050, .060), (0, .078, .086), (0, .070, .112)], [.010, .008, .004], 6, 3), RED, rifle, smooth=70)
    held(k, "rifle_guard", k.tube([(0, -.050, .012), (0, -.048, -.026), (0, -.010, -.040), (0, .026, -.024)], .005, 5, 3), SHELL, rifle, smooth=70)
    for s in (-1, 1):
        held(k, f"rifle_light_{s}", k.tube([(s * .0215, .030, .044), (s * .0215, -.050, .048), (s * .0165, -.170, .056)], .0042, 5, 2), GLOW, rifle, smooth=70)
    bpy.data.objects["muzzle"].location = (0, -.26, .05)
    recenter(root)


DRESS = {"helix_guard": helix_guard, "helix_medic": helix_medic, "lind": lind, "poisoner": poisoner, "absorber": absorber, "monk": monk,
         "blinker": blinker, "illusionist": illusionist}
FINISH = {"helix_guard": white_rifle, "helix_medic": medic_injector, "lind": lind_finish, "poisoner": poison_nozzle,
          "absorber": absorber_rod, "monk": monk_staff, "blinker": blinker_blade, "illusionist": illusion_pistol}
