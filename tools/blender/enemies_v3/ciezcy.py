"""Ciezcy v3: Egzekutor, Tarczownik, Taran, Miazdzyciel, Pancernik, Kolos, Bastion, Szef ochrony.

Kazdy ma inny znak: rogi, tarcza-wieza, hump byka z odbojnica, jarzmo z obciaznikami, skorupa zolwia,
klatka egzoszkieletu, maszt z pierscieniami, oficerska czapka z peleryna na jednym ramieniu.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, GREEN, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TORSO, limb)

TRUNK = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
SHOULDERS = (NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R")
ARM_Y, ARM_Z = .066, 1.441


# ---------------------------------------------------------------------- bryly wspolne

def along(bm, a, b):
    """Bryla zbudowana wzdluz +Z od zera -> os od punktu a w strone b."""
    a, b = Vector(a), Vector(b)
    bm.transform(Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return bm


def span(a, b):
    return (Vector(b) - Vector(a)).length


def wall(k, sections, a0=-180, a1=180, count=16, thick=.014, power=2.0, front=0.0, ink=None):
    """Sciana z gruboscia po przekrojach jak w `hull`: kolnierz, zarekawie, fartuch plytowy, obudowa barkow.

    sections [(z, rx, ry, cy)]; a0..a1 stopnie od przodu ku +X; `ink(wiersz, kolumna)` -> material lamowki.
    """
    closed = a1 - a0 > 359
    cols = count if closed else count + 1

    def loop(inner):
        rows = []
        for z, rx, ry, cy in sections:
            row = []
            for i in range(cols):
                a = math.radians(a0 + (a1 - a0) * i / count)
                sx, cx = math.sin(a), math.cos(a)
                qx, qy = rx - inner, ry - inner
                x = qx * math.copysign(abs(sx) ** (2 / power), sx)
                y = -qy * math.copysign(abs(cx) ** (2 / power), cx)
                if front and y < 0:
                    y -= front * (1 - min(1, abs(x) / max(qx, 1e-4))) ** 1.5
                row.append((x, cy + y, z))
            rows.append(row)
        return rows
    bm = bmesh.new()
    out, inn = [[[bm.verts.new(p) for p in row] for row in loop(t)] for t in (0, thick)]
    last = len(sections) - 1
    for r in range(last):
        for c in range(count):
            d = (c + 1) % cols
            f = bm.faces.new((out[r][c], out[r][d], out[r + 1][d], out[r + 1][c]))
            f.material_index = int(bool(ink and ink(r, c)))
            bm.faces.new((inn[r][c], inn[r + 1][c], inn[r + 1][d], inn[r][d]))
    for r in (0, last):
        for c in range(count):
            d = (c + 1) % cols
            q = (out[r][c], inn[r][c], inn[r][d], out[r][d])
            f = bm.faces.new(q if r == 0 else q[::-1])
            f.material_index = int(bool(ink and ink(min(r, last - 1), c)))
    if not closed:
        for c in (0, count):
            for r in range(last):
                q = (out[r][c], out[r + 1][c], inn[r + 1][c], inn[r][c])
                bm.faces.new(q if c == 0 else q[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ellipsoid(radii, t, p):
    """Punkt elipsoidy: t od gory ku +X, p przod-tyl (stopnie)."""
    t, p = math.radians(t), math.radians(p)
    return Vector((radii[0] * math.sin(t) * math.cos(p), radii[1] * math.sin(p), radii[2] * math.cos(t) * math.cos(p)))


def dome(k, radii, theta, phi, thick=.014, nu=6, nv=3, edge=None):
    def point(u, v):
        return ellipsoid(radii, theta[0] + (theta[1] - theta[0]) * v, phi[0] + (phi[1] - phi[0]) * u)
    return k.patch(point, nu, nv, thick, edge)


def pauldron(k, side, s, radii=(.15, .16, .14), layers=3, start=-50, span_=58, step=33, grow=.014, phi=62,
             centre=(.205, ARM_Y, 1.445), names=("shoulder_pad", "shoulder_lame_1", "shoulder_lame_2", "shoulder_lame_3"),
             mats=(RED, DARK), light=GLOW, light_layer=None, nu=6, nv=3, light_name="shoulder_light"):
    """Naramiennik z lam zachodzacych jak na raku; swiecaca linia lezy na krawedzi wybranej lamy."""
    arm = limb(side)["upper_arm"]
    at = (s * centre[0], centre[1], centre[2])
    for i in range(layers):
        q = tuple(r + grow * i for r in radii)
        bm = dome(k, q, (start + step * i, start + span_ + step * i), (-phi, phi), .016, nu, nv, 1)
        if s < 0:
            k.mirror(bm)
        k.add(f"{names[i]}_{side}", arm, bm, mats, 40, at)
    if light:
        i = layers - 1 if light_layer is None else light_layer
        q = tuple(r + grow * i + .003 for r in radii)
        pts = [ellipsoid(q, start + span_ + step * i - 9, a) for a in (-44, -22, 0, 22, 44)]
        k.hose(f"{light_name}_{side}", arm, [(at[0] + s * p.x, at[1] + p.y, at[2] + p.z) for p in pts], .006,
               light, 5, 2)


def spike(k, name, bone, points, base, mat=RED, sides=6, steps=3):
    """Gladki, zakrzywiony kolec / rog: promien maleje do ostrego czubka."""
    n = len(points) - 1
    return k.hose(name, bone, points, [base * (1 - i / n) ** .75 + .0015 for i in range(n + 1)], mat, sides, steps)


def disc(k, name, bone, centre, radius, width, axis="X", mat=DARK, sides=12, cap=None, face=None):
    """Tarcza przegubu: krazek z faza i ewentualnym swiecacym / kolorowym srodkiem."""
    rot = {"X": (0, 90, 0), "-X": (0, -90, 0), "Y": (-90, 0, 0), "-Y": (90, 0, 0), "Z": (0, 0, 0)}[axis]
    h = width / 2
    k.add(name, bone, k.lathe([(-h, radius), (h * .4, radius), (h, radius * .8)], sides), mat, 35, centre, rot)
    if cap:
        k.add(f"{name}_cap", bone, k.lathe([(h * .6, radius * .52), (h + .006, radius * .52), (h + .010, radius * .40)],
                                           sides), cap, 35, centre, rot)
    if face:
        k.add(f"{name}_eye", bone, k.lathe([(h * .8, radius * .26), (h + .014, radius * .22)], 8), face, None, centre, rot)


def piston(k, name, bone, a, b, r=.026, share=.55, mats=(DARK, SHELL), sides=8, ends=RED):
    """Silownik: cylinder z kolnierzem, tloczysko i ucha na koncach; koncowki siedza w innych czesciach."""
    size = span(a, b)
    m = size * share
    k.add(name, bone, along(k.lathe([(0, r * .8), (.012, r), (m - .022, r), (m - .020, r * 1.22), (m, r * 1.22),
                                     (m + .004, r * .7)], sides), a, b), mats[0], 40)
    k.add(f"{name}_rod", bone, along(k.lathe([(m - .01, r * .55), (size, r * .55)], sides), a, b), mats[1], 40)
    if ends:
        for i, p in enumerate((a, b)):
            k.add(f"{name}_eye_{i}", bone, k.lathe([(-r, r * .9), (-r * .6, r * 1.15), (r * .6, r * 1.15), (r, r * .9)], 8),
                  ends, 40, p, (0, 90, 0))


def rivets(k, points, size=.009, normal=(0, -1, 0)):
    """Nity jako jedna siatka: stozki sciete bez spodu, `points` [(punkt[, normalna])]."""
    bm = bmesh.new()
    for p in points:
        p, n = p if isinstance(p[0], (tuple, Vector)) else (p, normal)
        m = Matrix.Translation(Vector(p)) @ Vector(n).to_track_quat("Z", "Y").to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=size, radius2=size * .62, depth=size, matrix=m)
    return bm


def slab(outline, thick=.03, y=0.0, bevel=.008, xs=(), zs=()):
    """Plyta z wielokata (x, z), lico na -Y z faza; ciecia `xs`, `zs` pozwalaja ja potem wygiac."""
    bm = bmesh.new()
    cx = sum(p[0] for p in outline) / len(outline)
    cz = sum(p[1] for p in outline) / len(outline)
    size = max(max(abs(p[0] - cx), abs(p[1] - cz)) for p in outline)
    n = len(outline)
    area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n)) / 2

    def inset(i, d):
        """Punkt cofniety o d do srodka wzdluz dwusiecznej (dziala tez dla waskich i wkleslych plyt)."""
        p, q, r = (Vector(outline[j % n]) for j in (i - 1, i, i + 1))
        e, f = (q - p).normalized(), (r - q).normalized()
        turn = 1 if area > 0 else -1
        m = Vector((-e.y - f.y, e.x + f.x)) * turn
        if m.length < 1e-6:
            return q
        m.normalize()
        return q + m * min(d / max(.35, m.dot(Vector((-e.y, e.x)) * turn)), size * .4)
    rings = [[bm.verts.new((px, yy, pz)) for px, pz in outline] for yy in (y, y - thick + bevel)]
    rings.append([bm.verts.new((q.x, y - thick, q.y)) for q in (inset(i, bevel) for i in range(n))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    for axis, values in (((1, 0, 0), xs), ((0, 0, 1), zs)):
        for value in values:
            bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-5,
                                   plane_co=Vector(axis) * value, plane_no=axis)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bend(bm, depth, half, tall=0.0, height=.6):
    """Wygina plyte: srodek wysuniety o `depth` do przodu, brzegi x = +-half zostaja; `tall` to samo w pionie."""
    for v in bm.verts:
        v.co.y -= depth * (1 - min(1, abs(v.co.x) / half) ** 2)
        if tall:
            v.co.y -= tall * (1 - min(1, abs(v.co.z) / height) ** 2)
    return bm


# ---------------------------------------------------------------------- pancerz konczyn i tulowia

def folds(k, mats=(RED, DARK, RED), zs=(1.205, 1.150, 1.095), width=.134, depth=.140, arc=78):
    """Folgi brzucha: gladkie lamy zachodzace w dol, kazda nizsza odrobine szersza."""
    for i, z in enumerate(zs):
        bone = RIBS if z > 1.17 else BELLY if z > 1.08 else HIPS
        # Dol lamy odstaje od gory nastepnej o ok. 1 cm: przy sklonie w biegu plyty sie nie przecinaja.
        k.add("abdomen_plate" if i == 1 else f"fold_{i}", bone,
              wall(k, [(z - .033, width + .017, depth + .017, -.004), (z - .024, width + .018, depth + .018, -.004), (z + .021, width, depth, -.004)],
                   -arc, arc, 9, .008, 2.3, .012), mats[i], 36)


def hull_surface(sections, power=2.0, front=0.0):
    """Powierzchnia bryly `k.hull`: f(kat od przodu ku +X, z) -> (punkt, normalna); do ozdob lezacych dokladnie na plycie."""
    def point(a, z):
        for lo, hi in zip(sections, sections[1:]):
            if lo[0] <= z <= hi[0]:
                break
        t = max(0, min(1, (z - lo[0]) / (hi[0] - lo[0])))
        rx, ry, cy = (lo[i] + (hi[i] - lo[i]) * t for i in (1, 2, 3))
        q = (lo[4] if len(lo) > 4 else power)
        r = math.radians(a)
        sx, cx = math.sin(r), math.cos(r)
        x = rx * math.copysign(abs(sx) ** (2 / q), sx)
        y = -ry * math.copysign(abs(cx) ** (2 / q), cx)
        if front and y < 0:
            y -= front * (1 - min(1, abs(x) / rx)) ** 1.5
        return Vector((x, cy + y, z))

    def surface(a, z):
        n = (point(a + 3, z) - point(a - 3, z)).cross(point(a, z + .008) - point(a, z - .008)).normalized()
        return point(a, z), n
    return surface


def ribbon(k, name, bone, surface, path, width=.012, thick=.006, mat=GLOW, lift=.0, step=9):
    """Pasek przyklejony do bryly: `path` [(kat, z)] na powierzchni z `hull_surface`."""
    pts = [path[0]]
    for a, b in zip(path, path[1:]):
        n = max(1, round(max(abs(b[0] - a[0]) / step, abs(b[1] - a[1]) / .05)))
        pts += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    hits = [surface(*q) for q in pts]
    frames = []
    for i, (p, n) in enumerate(hits):
        tangent = (hits[min(i + 1, len(hits) - 1)][0] - hits[max(i - 1, 0)][0]).normalized()
        frames.append((p + n * lift, n, tangent.cross(n).normalized()))
    obj = k._band(frames, width, thick, False, mat, name)
    # Krotki pasek bywa wywrocony (`_band` ocenia strone po najblizszej scianie, a to moze byc zakonczenie).
    if sum(f.normal.dot(hits[len(hits) // 2][1]) * f.area for f in obj.data.polygons) < 0:
        obj.data.flip_normals()
    return k.fix(obj, bone)


def arm(k, side, s, x0=.495, x1=.705, lift=.014, thick=.016, flare=.012, mat=RED, trim=DARK, name="bracer", cop=.050,
        cop_mat=RED, cuff=DARK, hand=RED, ridge=.010):
    b = limb(side)
    bone = (b["forearm"],)

    def shape(p, n):
        t = max(0, min(1, (abs(p.x) - x0) / (x1 - x0)))
        return flare * (1 - t) + ridge * max(0, n.z) ** 2
    k.shell(f"{name}_{side}", bone, b["forearm"], mat, [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)),
            ((0, 0, 1.408), (0, 0, -1))], lift, thick, shape, trim, .012, [((s * (x0 + x1) / 2, 0, 0), (1, 0, 0))], 13)
    if cuff:
        k.ring(f"cuff_{side}", b["forearm"], (s * (x1 + .010), ARM_Y, ARM_Z), .024, .012, .006, (1, 0, 0), cuff, bone, 12)
    if cop:
        k.add(f"elbow_{side}", b["forearm"], k.lathe([(-.030, cop * .9), (0, cop), (.022, cop * .8), (.040, cop * .34),
              (.044, .006)], 10), cop_mat, 38, (s * .468, ARM_Y + .052, ARM_Z), (-90, 0, 0))
    if hand:
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], hand, [((0, 0, 1.438), (0, 0, -1))], .006, .012, facet=12)


def sleeve(k, side, s, sections, name="gauntlet", bone="forearm", mat=RED, trim=None, power=2.6, count=12, front=0.0,
           offset=(0, 0)):
    """Masywny karwasz / rekaw: przekroje [(|x|, promien y, promien z)] wzdluz ramienia w pozie T."""
    bm = k.hull([(x, rz, ry, 0) for x, ry, rz in sections], count, power, front=front)
    m = Matrix(((0, 0, s, 0), (0, 1, 0, ARM_Y + offset[0]), (s, 0, 0, ARM_Z + offset[1]), (0, 0, 0, 1)))
    bm.transform(m)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)  # `m` zamienia osie X i Z, czyli odbija bryle
    if trim:
        lo, hi = sections[0][0], sections[-1][0]
        for f in bm.faces:
            x = abs(f.calc_center_median().x)
            f.material_index = int(x < lo + (sections[1][0] - lo) * .99 or x > hi - (hi - sections[-2][0]) * .99)
    return k.add(f"{name}_{side}", limb(side)[bone], bm, (mat, trim) if trim else mat, 36)


def leg(k, side, s, bulk=.0, thigh=(.630, .885), shin=(.150, .468), thigh_mat=RED, shin_mat=RED, calf_mat=DARK,
        knee_mat=RED, knee=1.0, knee_light=GLOW, trim=DARK, boot_mat=DARK, toe_mat=RED, thigh_name="cuisse",
        shin_name="shin_plate", flare=.0, facet=13, knee_spike=0.0):
    """Nogawica: plyta uda, nakolannik, nagolennik, lydka, but z noskiem. `bulk` pogrubia plyty (ciezar)."""
    b = limb(side)
    cx = s * .092
    k.shell(f"{thigh_name}_{side}", (b["thigh"],), b["thigh"], thigh_mat,
            [((0, .035, 0), (0, 1, 0)), ((0, 0, thigh[0]), (0, 0, -1)), ((0, 0, thigh[1]), (0, -.5, 1)),
             ((s * .040, 0, 0), (-s, 0, 0))], .012 + bulk * .5, .014 + bulk * .5, None, trim, .012,
            [((0, 0, sum(thigh) / 2), (0, .25, 1))], facet)
    q = knee
    k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.066 * q, .030 * q, .020 * q, .010, 3), (-.040 * q, .058 * q, .046 * q, 0, 3),
          (.012 * q, .064 * q, .054 * q, 0, 3), (.052 * q, .050 * q, .042 * q, .004, 3), (.074 * q, .026 * q, .018 * q, .012, 3)],
          12, front=.016 * q), knee_mat, 35, (cx, -.050 - bulk, .535))
    if knee_light:
        k.add(f"knee_light_{side}", b["shin"], k.block((.046 * q, .012, .012), .003), knee_light, None,
              (cx, -.050 - bulk - .068 * q, .548))
    if knee_spike:
        y = -.050 - bulk - .050 * q
        spike(k, f"knee_spike_{side}", b["shin"], [(cx, y, .555), (cx, y - knee_spike * .55, .572), (cx, y - knee_spike, .620)],
              .024, knee_mat)
    size = shin[1] - shin[0]

    def greave(p, n):
        t = max(0, min(1, (p.z - shin[0]) / size))
        return Vector((0, -(.012 + bulk * .4) * max(0, -n.y) ** 2, 0)) + n * (flare * (1 - t) ** 2 + bulk * .35 * t)
    k.shell(f"{shin_name}_{side}", (b["shin"],), b["shin"], shin_mat,
            [((0, .035, 0), (0, 1, 0)), ((0, 0, shin[0]), (0, 0, -1)), ((0, 0, shin[1]), (0, 0, 1))], .012 + bulk * .4,
            .014 + bulk * .4, greave, trim, .012, [((0, 0, shin[0] + size * .30), (0, 0, 1))], facet)
    if calf_mat:
        k.shell(f"calf_{side}", (b["shin"],), b["shin"], calf_mat, [((0, .045, 0), (0, -1, 0)), ((0, 0, .175), (0, 0, -1)),
                ((0, 0, .430), (0, 0, 1))], .010 + bulk * .3, .011, facet=13)
    k.shell(f"boot_{side}", (b["foot"], b["toe"]), b["foot"], boot_mat, [((0, 0, .118), (0, 0, 1))], .010 + bulk * .2, .012,
            facet=12)
    k.shell(f"toe_cap_{side}", (b["foot"], b["toe"]), b["foot"], toe_mat, [((0, -.065, 0), (0, 1, .35)),
            ((0, 0, .030), (0, 0, -1))], .020 + bulk * .3, .012, facet=14)
    k.shell(f"sole_{side}", (b["foot"], b["toe"]), b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], .022 + bulk * .3, .012,
            facet=18)
    k.ring(f"ankle_{side}", b["shin"], (cx, .035, .128), .036, .013 + bulk * .3, .010, bones=(b["shin"], b["foot"]), count=12)


def tasset(k, side, s, a0=-34, a1=58, top=1.010, length=.175, radius=(.112, .128), flare=.030, thick=.014, mats=(RED, DARK),
           name="tasset", bone="thigh", tip=.030, centre=(.080, -.005), nu=5, nv=3):
    """Plyta biodrowa na obwodzie uda: wygieta, z ostrym dolem."""
    def point(u, v):
        a = math.radians(a0 + (a1 - a0) * u) * s
        z = top - length * v - tip * v * (1 - abs(2 * u - 1))
        return (s * centre[0] + (radius[0] + flare * v) * math.sin(a), centre[1] - (radius[1] + flare * v) * math.cos(a), z)
    where = HIPS if bone == "hips" else limb(side)[bone]
    return k.add(f"{name}_{side}", where, k.patch(point, nu, nv, thick, 1), mats, 32)


def apron(k, name, a0, a1, top=1.02, length=.55, waist=(.150, .150), flare=(.10, .13), hem=None, cols=6, rows=5, stiff=.5,
          folds=1.0, depth=.010, mats=(DARK, RED), edges=(True, True), centre_y=0.0, seed=1.0, waves=0.0, trim=.030):
    """Jednolita pola przez srodek ciala (kat a0..a1 od przodu, znak = strona): zadnego szwu miedzy nogami."""
    levels = sorted({*(i / rows for i in range(rows + 1)), 1 - trim / max(length, .1)})
    grid, weights = [], []
    for t in levels:
        row, wrow = [], []
        for c in range(cols + 1):
            u = c / cols
            a = math.radians(a0 + (a1 - a0) * u)
            fold = depth * t * math.cos(math.tau * folds * u + seed)
            rx, ry = waist[0] + flare[0] * t ** 1.15 + fold, waist[1] + flare[1] * t ** 1.15 + fold
            z = top - (length + (hem(u) if hem else 0)) * t
            row.append((rx * math.sin(a), centre_y - ry * math.cos(a), z))
            pull = min(.85, max(0, (.98 - z) / .24)) * (1 - .45 * stiff)
            left = .5 + .5 * max(-1, min(1, math.sin(a) / .55))
            wrow.append({HIPS: 1 - pull, "DEF-thigh.L": pull * left, "DEF-thigh.R": pull * (1 - left)})
        grid.append(row)
        weights.append(wrow)
    last = len(levels) - 2
    return k._skin_grid(name, grid, weights, mats, lambda r, c: r == last or (c == 0 and edges[0])
                        or (c == cols - 1 and edges[1]), True)


def helm(k, sections, visor, count=18, power=2.2, front=.018, mat=RED, smooth=42, name="helmet"):
    """Helm z przekrojow i wizjer dopasowany do nich; zwraca (rx, ry, cy) na wysokosci z."""
    k.add(name, HEAD, k.hull(sections, count, power, front=front), mat, smooth)

    def at(z):
        for a, b in zip(sections, sections[1:]):
            if a[0] <= z <= b[0]:
                t = (z - a[0]) / (b[0] - a[0])
                return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
        return sections[-1][1:4]

    def band(part, z, width, arc, thick, colour, droop=0.0, offset=0.0, grow=0.0, count_=10):
        rx, ry, cy = at(z)
        return k.visor(part, HEAD, z, rx + grow, ry + grow, cy, width, arc, thick, colour, power, front, droop, count_, offset)
    if visor:
        band("visor", *visor)
    return band


# ---------------------------------------------------------------------- bron w rece (uklad dloni: ostrze / lufa na -Y)

def held(k, name, bm, mat, parent, smooth=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    obj = k._object(name, bm, mat, smooth)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Translation(Vector(loc)) @ k.api._enemy_rot(*rot)
    return obj


def drop(*names):
    for name in names:
        if name in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)


def turned(k, profile, sides=10, x=0.0, z=0.0):
    """Bryla obrotowa wzdluz -Y dloni: profil [(odleglosc od dloni, promien)]."""
    bm = k.lathe(profile, sides)
    bm.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    return bm


def moved(bm, loc=(0, 0, 0), rot=None, k=None):
    m = Matrix.Translation(Vector(loc))
    bm.transform(m @ k.api._enemy_rot(*rot) if rot else m)
    return bm


# ---------------------------------------------------------------------- Egzekutor

def executor(k):
    """Kat: rogi, kaptur-przylbica z T, warstwowe barki z kolcami, skorzany fartuch, kregoslup swiatla."""
    band = helm(k, [(1.552, .062, .088, .004), (1.600, .100, .122, .002), (1.680, .117, .141, .000), (1.755, .113, .139, .004),
                    (1.815, .091, .116, .012), (1.854, .046, .066, .020)], (1.698, .017, 104, .017, GLOW, -.020), front=.034)
    band("visor_frame", 1.696, .060, 132, .010, DARK, -.022)
    band("brow", 1.742, .030, 150, .024, RED, -.030)
    band("mask", 1.625, .100, 70, .012, DARK, -.006)
    band("visor_slit", 1.640, .070, 7, .018, GLOW, count_=2)
    for s in (-1, 1):
        band(f"cheek_{s}", 1.617, .088, 54, .024, RED, 0, s * 57, count_=5)
    k.add("ridge", HEAD, k.fin([(-.172, 1.735), (-.150, 1.800), (-.090, 1.862), (.0, 1.892), (.085, 1.868), (.140, 1.790),
                                (.130, 1.760), (.0, 1.830), (-.110, 1.790)], .030, .5), DARK)
    for s in (-1, 1):
        # Rog byka: na bok, w gore i do srodka; gladki stozek z ciemna obrecza u nasady i pasem swiatla.
        pts = [(s * .085, .012, 1.772), (s * .185, .020, 1.796), (s * .268, .022, 1.880), (s * .290, .008, 1.995),
               (s * .248, -.022, 2.112)]
        k.hose(f"horn_{s}_2", HEAD, pts, [.047, .044, .034, .021, .002], RED, 8, 3)
        k.add(f"horn_ring_{s}", HEAD, k.lathe([(-.018, .050), (-.012, .058), (.012, .056), (.018, .048)], 10), DARK, 38,
              (s * .122, .015, 1.780), (0, s * 78, 0))
        k.add(f"horn_light_{s}", HEAD, along(k.lathe([(-.006, .0415), (.006, .0405)], 10), (s * .228, .0215, 1.830),
                                             (s * .270, .0215, 1.884)), GLOW)

    k.ring("collar", NECK, (0, .02, 1.508), .070, .024, .010, bones=SHOULDERS, tilt=(12, 0, 0), count=14)
    # Obojczyk: rozwarta sciana kolnierza, wyzsza po lewej (strona, ktora kat zaslania sie w zamachu).
    k.add("gorget", CHEST, wall(k, [(1.475, .150, .140, .020), (1.530, .165, .150, .020), (1.585, .178, .165, .022)], 48, 312,
                                14, .016, 2.2, ink=lambda r, c: r == 1), (RED, DARK), 38)
    chest = [(1.180, .156, .162, -.004), (1.235, .170, .170, -.004), (1.335, .192, .182, .004), (1.430, .198, .174, .020), (1.492, .172, .148, .034), (1.522, .120, .106, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.5, front=.036), RED, 32)
    on = hull_surface(chest, 2.5, .036)
    folds(k, (DARK, RED, DARK), (1.190, 1.140, 1.090))
    # Rdzen w ramie: osmiokat z ciemnym kolnierzem; zebra swiatla rozchodza sie na boki.
    core, _ = on(0, 1.362)
    k.add("core_frame", CHEST, k.lathe([(-.030, .074), (.008, .074), (.020, .060), (.012, .050)], 8), DARK, None, core, (88, 0, 0))
    k.add("chest_core", CHEST, k.lathe([(-.014, .048), (.012, .048), (.022, .030), (.026, .008)], 10), GLOW, 40, core, (88, 0, 0))
    for s in (-1, 1):
        ribbon(k, f"chest_rim_{s}", CHEST, on, [(s * 6, 1.462), (s * 40, 1.486), (s * 74, 1.474)], .020, .012, DARK)
        for i in range(3):
            z = 1.330 - .036 * i
            ribbon(k, f"chest_light_{s}" if i == 0 else f"rib_{i}_{s}", CHEST, on, [(s * (34 - 3 * i), z), (s * (66 - 4 * i), z + .022)], .012, .007, GLOW if i == 0 else DARK)
    k.ring("belt", HIPS, (0, 0, 1.030), .066, .016, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("buckle_frame", HIPS, k.block((.120, .018, .092), .014), DARK, (0, 0, 1.030), 0, .024, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.lathe([(-.012, .030), (.012, .030), (.016, .020)], 6), GLOW, (0, 0, 1.030), 0, .044,
              (HIPS, BELLY), roll=0)
    # Fartuch kata: ciezka skora z czerwonym szwem, dluzszy klin z przodu, druga pola z tylu.
    apron(k, "tabard", -34, 34, 1.015, .56, (.150, .150), (.10, .13), lambda u: .12 * (1 - abs(2 * u - 1)), stiff=.5)
    apron(k, "tabard_back", 140, 220, 1.020, .62, (.150, .148), (.11, .12), lambda u: .08 * (1 - abs(2 * u - 1)), stiff=.3,
          folds=2, depth=.014)
    for side, s in SIDES:
        tasset(k, side, s, 38, 128, 1.022, .165, (.100, .125), .034, name="hip_plate", tip=.045)
        tasset(k, side, s, 44, 122, .905, .150, (.118, .143), .030, name="hip_lame", tip=.050)

    # Kregoslup swiatla: kregi schodza od karku do pasa, miedzy nimi swiecace krazki.
    spine = [(1.492, .186), (1.436, .200), (1.378, .196), (1.320, .186), (1.262, .168), (1.204, .142), (1.146, .118), (1.090, .114)]
    for i, (z, y) in enumerate(spine):
        bone = CHEST if z > 1.30 else RIBS if z > 1.17 else BELLY
        w = .100 - .005 * i
        k.add(f"vertebra_{i}", bone, k.fin([(-.045, .026), (.018, .020), (.046, -.016), (.040, -.030), (-.045, -.022)], w, .55),
              DARK, None, (0, y + .006, z))
        if i < len(spine) - 1:
            y1 = (y + spine[i + 1][1]) / 2
            k.add(f"spine_light_{i}", bone, k.block((.052 - .003 * i, .030, .014), .004), GLOW, None, (0, y1 + .006, z - .029))

    for side, s in SIDES:
        b = limb(side)
        pauldron(k, side, s, (.158, .170, .150), 3, -74, 66, 34, .016, 64)
        # Kolce: trzy po lewej, dwa po prawej, wygiete do gory.
        for i, (t, p, h) in enumerate(((-38, 0, .20), (-6, 24, .15), (-6, -26, .13))[:3 if s > 0 else 2]):
            base = ellipsoid((.158, .170, .148), t, p)
            n = Vector((base.x / .158 ** 2, base.y / .17 ** 2, base.z / .148 ** 2)).normalized()
            o = Vector((s * .205, ARM_Y, 1.445))
            f = Vector((s, 1, 1))
            pts = [o + base * f - n * f * .012, o + (base + n * h * .5) * f, o + (base + n * h + Vector((-.02, 0, h * .32))) * f]
            spike(k, f"pauldron_spike_{side}" if i == 0 else f"pauldron_spike_{i}_{side}", b["upper_arm"], pts, .036 - .005 * i)
        arm(k, side, s, .488, .710, .018, .018, .020, ridge=.020, cop=.056)
        spike(k, f"elbow_spike_{side}", b["forearm"], [(s * .470, .150, ARM_Z), (s * .462, .195, ARM_Z), (s * .435, .235, ARM_Z)],
              .022)
        leg(k, side, s, .014, knee=1.12, knee_spike=.085)


def executor_blade(k, rig, root):
    """Rekojesc kata: karbowany trzon, jelec-rogi i kolnierz emitera (ostrze dokleja gra)."""
    objects = bpy.data.objects
    hilt = objects["blade_hilt"]
    drop("baton_shaft", "baton_tip")
    grip = [(-.115, .020), (-.108, .036), (-.080, .036), (-.074, .024)]
    for i in range(2):
        grip += [(-.070 + .080 * i, .028), (-.006 + .080 * i, .028), (.0 + .080 * i, .022), (.006 + .080 * i, .022)]
    grip += [(.098, .034), (.140, .050), (.176, .052), (.190, .044)]
    held(k, "baton_shaft", turned(k, grip, 8), DARK, hilt, 35)
    for s in (-1, 1):
        held(k, f"guard_{s}", k.tube([(s * .030, -.140, 0), (s * .090, -.150, 0), (s * .135, -.195, 0), (s * .140, -.265, 0)],
                                     [.026, .024, .015, .002], 6, 3), RED, hilt, 45)
    held(k, "baton_tip", k.lathe([(-.010, .058), (.010, .058), (.014, .050)], 10), GLOW, hilt, None, (0, -.184, 0), (90, 0, 0))


# ---------------------------------------------------------------------- Tarczownik

def shielder(k):
    """Krepy piechur Kurogane: helm z nakarczkiem z lam, garb zasilacza, pietrowy lewy bark, wysoki karwasz, tarcza-wieza."""
    band = helm(k, [(1.550, .080, .100, .008), (1.600, .118, .134, .006), (1.680, .132, .148, .006), (1.755, .128, .144, .010),
                    (1.815, .100, .116, .016), (1.852, .052, .066, .022)], (1.702, .022, 112, .019, GLOW, -.008), power=2.6)
    band("visor_frame", 1.700, .066, 146, .012, DARK, -.008)
    band("brow", 1.748, .034, 176, .030, RED, -.010)
    band("face_shield", 1.624, .088, 128, .020, DARK, -.004)
    for i, x in enumerate((-.045, 0, .045)):
        k.add(f"breath_{i}", HEAD, k.block((.016, .014, .044), .004), RED, None, (x, -.176 + abs(x) * .30, 1.618))
    k.add("ridge", HEAD, k.fin([(-.150, 1.785), (-.080, 1.850), (.02, 1.880), (.110, 1.850), (.160, 1.770), (.13, 1.75),
                                (.0, 1.83), (-.12, 1.76)], .046, .6), DARK)
    # Nakarczek z trzech lam: szyja znika, glowa siedzi w barkach.
    for i in range(3):
        z = 1.672 - .046 * i
        k.add(f"nape_{i}", HEAD, wall(k, [(z - .056, .158 + .017 * i, .172 + .017 * i, .010), (z, .136 + .014 * i, .150 + .014 * i, .008)],
                                      76, 284, 10, .012, 2.4, ), DARK if i == 1 else RED, 38)
    k.ring("collar", NECK, (0, .02, 1.508), .070, .030, .012, bones=SHOULDERS, tilt=(12, 0, 0), count=14)

    chest = [(1.180, .156, .162, -.004), (1.235, .170, .170, -.004), (1.335, .200, .172, .004), (1.430, .204, .164, .020), (1.492, .176, .142, .034), (1.522, .124, .104, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.8, front=.010), RED, 32)
    on = hull_surface(chest, 2.8, .010)
    folds(k, (RED, DARK, RED), (1.190, 1.140, 1.090))
    ribbon(k, "chest_seam", CHEST, on, [(-64, 1.300), (0, 1.288), (64, 1.300)], .014, .006, DARK)
    for s in (-1, 1):
        ribbon(k, f"chest_light_{s}", CHEST, on, [(s * 30, 1.330), (s * 30, 1.420)], .014, .007, GLOW)
        k.strap(f"harness_{s}", CHEST, [(s * .110, -.12, 1.445), (s * .112, .0, 1.525), (s * .105, .11, 1.46)], .046, .012, .032,
                DARK, TRUNK)
    # Garb: zasilacz tarczy z zebrami i przewodem do lewego ramienia.
    k.add("hunch", CHEST, k.hull([(1.200, .100, .050, .160, 4), (1.225, .125, .078, .175, 4), (1.400, .150, .092, .185, 3.4),
                                  (1.500, .145, .082, .165, 3), (1.560, .095, .048, .130, 2.6)], 16), RED, 38)
    for i in range(4):
        k.add(f"hunch_rib_{i}", CHEST, k.block((.190 - .012 * abs(i - 1), .020, .018), .005), DARK, None, (0, .272 - .006 * abs(i - 2), 1.262 + .052 * i))
    k.add("hunch_light", CHEST, k.block((.090, .016, .020), .004), GLOW, None, (0, .262, 1.470))
    k.hose("cable", CHEST, [(.105, .235, 1.30), (.190, .240, 1.36), (.225, .180, 1.50), (.215, .10, 1.585)], .016, DARK, 7, 3)
    k.hose("cable_b", CHEST, [(.105, .225, 1.255), (.205, .225, 1.31), (.250, .170, 1.46), (.235, .09, 1.575)], .012, RED, 6, 3)
    k.ring("belt", HIPS, (0, 0, 1.030), .070, .018, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("buckle_frame", HIPS, k.block((.110, .018, .080), .012), RED, (0, 0, 1.030), 0, .026, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.052, .018, .030), .005), GLOW, (0, 0, 1.030), 0, .036, (HIPS, BELLY))
    for i, angle in enumerate((-124, -98, 104, 130)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.060, .044, .082), .010, (.92, .9)), DARK, (0, 0, 1.0), angle, .026, (HIPS, BELLY))

    names = ("shoulder_pad", "shoulder_skirt", "shoulder_lame")
    for side, s in SIDES:
        big = side == "L"
        pauldron(k, side, s, (.150, .160, .135) if big else (.128, .142, .118), 3 if big else 2, -74, 64, 34, .016, 62,
                 names=names if big else ("pad_small", "skirt_small"), light_name="shoulder_light" if big else "pad_light")
        if big:  # wysoka oslona szyi od strony tarczy
            k.add("neck_guard", CHEST, wall(k, [(1.500, .205, .150, .040), (1.640, .222, .165, .040)], 48, 132, 7, .016, 2.2,
                                            ink=lambda r, c: c in (0, 6)), (RED, DARK), 38)
        arm(k, side, s, .478 if big else .500, .722 if big else .700, .016 if big else .012, .018, .016 if big else .008,
            name="forearm_plate" if big else "bracer", cop=.054)
        k.strap(f"forearm_light_{side}", limb(side)["forearm"], [(s * .53, ARM_Y - .02, 1.52), (s * .67, ARM_Y - .02, 1.52)], .012, .006, .044,
                GLOW, (limb(side)["forearm"],))
        leg(k, side, s, .016, thigh_name="thigh_plate", knee=1.10)
        tasset(k, side, s, -30, 56, 1.012, .165, (.116, .134), .030)
        tasset(k, side, s, 62, 128, 1.012, .150, (.110, .130), .026, mats=(DARK, RED), name="hip_plate", nu=4)

    tower_shield(k)


def shield_node(k, bm, mat, position, turn, smooth=40):
    """Wezel `shield`: siatka na kosci klatki, ustawiona pionowo w pozie Idle_Loop (jak w modelu v1/v2)."""
    rig = k.rig
    rig.animation_data_create()
    idle = bpy.data.actions["Idle_Loop"]
    rig.animation_data.action = idle
    rig.animation_data.action_slot = idle.slots[0]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    shield = k._object("shield", bm, mat, smooth)
    world = rig.matrix_world @ Matrix.Translation(Vector(position)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
    return k.api._enemy_bone_child(shield, rig, CHEST, world)


def tower_shield(k):
    """Tarcza-wieza: wypukle lico z warstw (rama, ciemny spod, plyty), wizjer pancerny, nity, rozdarcie w farbie."""
    half, bow, xs = .40, .105, (-.30, -.20, -.10, 0, .10, .20, .30)

    def flat(points, thick, y, bevel=.008, cuts=xs):
        lo, hi = min(p[0] for p in points), max(p[0] for p in points)
        return bend(slab(points, thick, y, bevel, [x for x in cuts if lo + .02 < x < hi - .02]), bow, half)

    def child(name, bm, mat, smooth=40):
        return held(k, name, bm, mat, shield, smooth)

    def mirror_x(points):
        return [(-x, z) for x, z in points][::-1]
    shield = shield_node(k, flat([(-.40, -.49), (-.32, -.60), (.32, -.60), (.40, -.49), (.40, .44), (.35, .55), (.20, .61),
                                  (-.20, .61), (-.35, .55), (-.40, .44)], .048, .024, .014), RED, (.30, -.60, .97), 12)
    child("shield_face", flat([(-.362, -.475), (-.300, -.562), (.300, -.562), (.362, -.475), (.362, .425), (.322, .518),
                               (.185, .572), (-.185, .572), (-.322, .518), (-.362, .425)], .010, -.020, .004), DARK)
    # Gorna plyta z wycieciem na wizjer i dolna w trzech pasach; w szczelinie szewron swiatla.
    child("shield_plate_top", flat([(-.335, .085), (0, .215), (.335, .085), (.335, .405), (.300, .490), (.172, .545),
                                    (-.172, .545), (-.300, .490), (-.335, .405)], .022, -.028, .009), RED)
    child("shield_plate_mid", flat([(-.128, -.535), (.128, -.535), (.128, .045), (0, .095), (-.128, .045)], .026, -.028, .010), RED)
    for s in (-1, 1):
        side = [(.150, -.535), (.288, -.535), (.335, -.462), (.335, -.040), (.150, .035)]
        child(f"shield_plate_{s}", flat(side if s > 0 else mirror_x(side), .018, -.028, .008), DARK)
        bar = [(0, .125), (.335, -.006), (.335, .040), (0, .171)]
        child(f"shield_chevron_{s}", flat(bar if s > 0 else mirror_x(bar), .012, -.026, .003), GLOW)
        rail = [(.345, -.40), (.356, -.40), (.356, .36), (.345, .36)]
        child(f"shield_rail_{s}", flat(rail if s > 0 else mirror_x(rail), .012, -.026, .002), GLOW)
    # Wizjer pancerny: obudowa z daszkiem i waska szczelina.
    child("shield_port", flat([(-.225, .300), (.225, .300), (.250, .335), (.250, .425), (.225, .460), (-.225, .460),
                               (-.250, .425), (-.250, .335)], .044, -.040, .014), DARK)
    child("shield_hood", flat([(-.262, .425), (.262, .425), (.240, .478), (-.240, .478)], .070, -.040, .012), RED)
    child("shield_slit", flat([(-.190, .358), (.190, .358), (.190, .396), (-.190, .396)], .012, -.078, .003), GLOW)
    # Nity i rozdarcie farby (odslonieta ciemna stal), dolny odboj.
    dots = [(s * x, -.058, z) for s in (-1, 1) for x, z in ((.310, .43), (.310, .13), (.310, -.10), (.310, -.44), (.100, .01),
                                                          (.100, -.49))]
    child("shield_rivets", bend(rivets(k, dots, .012), bow, half), DARK, None)
    for i in range(3):  # slady pazurow: trzy skosne bruzdy przez gorna plyte i jedna krotsza nizej
        x, z, q = -.285 + .058 * i, .285 - .010 * i, .100 - .012 * i
        child(f"shield_scar_{i}", flat([(x, z), (x + .016, z + .004), (x + q, z - q * 1.05), (x + q - .004, z - q * 1.12)], .006, -.049, .001, (x + q * .5,)), DARK)
    child("shield_lining", flat([(-.355, -.465), (-.295, -.550), (.295, -.550), (.355, -.465), (.355, .415), (.315, .510), (.180, .560), (-.180, .560), (-.315, .510), (-.355, .415)],
                                .014, .034, .003), DARK)
    child("shield_foot", flat([(-.300, -.612), (.300, -.612), (.330, -.575), (.300, -.545), (-.300, -.545), (-.330, -.575)], .070, .012, .014), DARK)
    # Plecy: dwa zebra i uchwyt w zaglebieniu luku (nie wystaja poza brzegi plyty).
    for z in (.33, -.33):
        child(f"shield_brace_{z}", moved(k.block((.560, .030, .052), .008), (0, .006, z)), RED, None)
    child("shield_grip", k.tube([(-.10, -.055, -.10), (-.10, .005, -.06), (-.10, .005, .10), (-.10, -.055, .14)], .016, 6, 2), DARK)


def baton(k, rig, root):
    """Palka ogluszajaca: karbowany uchwyt, oslona, trzon z dwiema cewkami i swiecaca glowica w klatce."""
    node = bpy.data.objects["baton"]
    drop("baton_shaft", "baton_coil", "baton_tip")
    held(k, "baton_shaft", turned(k, [(-.075, .022), (-.068, .034), (-.050, .034), (-.044, .025), (.058, .025), (.064, .054), (.080, .054),
                                      (.092, .030), (.300, .026), (.306, .042), (.326, .042), (.332, .026), (.372, .026), (.378, .042),
                                      (.398, .042), (.404, .028), (.470, .028), (.478, .048), (.496, .048)], 8), DARK, node, 35)
    held(k, "baton_coil", k.api.bm_merge(turned(k, [(.333, .036), (.371, .036)], 8), turned(k, [(.405, .036), (.468, .034)], 8)), GLOW, node)
    for i in range(3):
        a = math.tau * i / 3
        x, z = .046 * math.cos(a), .046 * math.sin(a)
        held(k, f"baton_claw_{i}", k.tube([(x * .9, -.480, z * .9), (x * 1.1, -.560, z * 1.1), (x * .55, -.660, z * .55)], [.012, .012, .006], 5, 2),
             RED, node)
    held(k, "baton_tip", k.lathe([(-.075, .022), (-.055, .038), (.050, .038), (.080, .012)], 8), GLOW, node, 40, (0, -.565, 0), (90, 0, 0))


# ---------------------------------------------------------------------- Taran

def ram(k):
    """Byk Bulwaru: czolo-lemiesz, helm zlany z garbem karku, odbojnica przed piersia, tloki na plecach, chude nogi."""
    band = helm(k, [(1.545, .100, .118, .010), (1.600, .124, .138, .006), (1.680, .128, .148, .004), (1.760, .120, .142, .006),
                    (1.820, .092, .112, .014), (1.856, .046, .062, .022)], (1.672, .022, 104, .018, GLOW, -.016), power=2.3, front=.045)
    band("visor_frame", 1.668, .062, 136, .011, DARK, -.018)
    band("jaw_guard", 1.602, .074, 112, .026, RED, -.012)
    k.add("wedge", HEAD, k.hull([(1.706, .118, .140, 0), (1.728, .146, .168, 0), (1.800, .130, .150, 0), (1.858, .092, .104, .006),
                                 (1.876, .050, .060, .012)], 20, 2.2, front=.200), RED, 38)
    k.add("wedge_edge", HEAD, k.fin([(-.335, 1.700), (-.384, 1.726), (-.366, 1.804), (-.318, 1.872), (-.240, 1.900), (-.060, 1.896), (-.060, 1.868),
                                     (-.230, 1.862), (-.300, 1.800), (-.320, 1.730)], .026, .5), AMBER)
    for s in (-1, 1):
        k.add(f"wedge_cheek_{s}", HEAD, k.hull([(1.560, .020, .040, 0), (1.600, .032, .062, 0), (1.690, .030, .058, .004), (1.722, .018, .040, .01)],
                                               10, 2.6), DARK, 36, (s * .132, -.030, 0))
    k.ring("collar", NECK, (0, .02, 1.505), .070, .030, .012, bones=SHOULDERS, tilt=(14, 0, 0), count=14)
    # Garb byka: kark zlany z plecami, szczyt za glowa; ciemne szwy dziela go na trzy lamy.
    hump = [(1.420, .215, .110, .110, 2.4), (1.480, .262, .160, .095, 2.4), (1.545, .262, .172, .100, 2.3), (1.610, .222, .152, .120, 2.2), (1.690, .170, .116, .150, 2.1),
            (1.765, .118, .084, .170, 2.0), (1.805, .060, .046, .178, 2.0)]
    k.add("yoke", CHEST, k.hull(hump, 20), RED, 34)
    on_hump = hull_surface(hump)
    for i, z in enumerate((1.590, 1.688)):
        ribbon(k, f"yoke_seam_{i}", CHEST, on_hump, [(62, z - .030), (120, z), (180, z + .012), (240, z), (298, z - .030)], .020, .012, DARK, 0, 20)
    ribbon(k, "yoke_stripe", CHEST, on_hump, [(180, 1.500), (180, 1.570)], .030, .010, AMBER)
    # Beczkowaty kadlub, na nim listwy odbojowe.
    chest = [(1.180, .156, .162, -.004), (1.240, .178, .170, -.004), (1.345, .212, .190, .008), (1.440, .215, .180, .025), (1.500, .180, .150, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.5, front=.030), RED, 34)
    on = hull_surface(chest, 2.5, .030)
    folds(k, (DARK, RED, DARK), (1.185, 1.135, 1.085), .137, .143)
    for i in range(3):
        ribbon(k, f"vent_{i}", CHEST, on, [(-24, 1.236 + .032 * i), (24, 1.236 + .032 * i)], .013, .008, GLOW if i == 1 else DARK)
    # Odbojnica: wygieta belka zderzaka przed barkami, ukosne pasy ostrzegawcze, wsporniki w kadlubie.
    beam = [(1.366, .350, .328, .020), (1.384, .384, .362, .020), (1.478, .384, .362, .020), (1.496, .350, .328, .020)]
    k.add("bumper", CHEST, wall(k, beam, -76, 76, 19, .046, 2.3, ink=lambda r, c: r != 1), (RED, DARK), 36)
    on_beam = hull_surface(beam, 2.3)
    k.add("bumper_boss", CHEST, k.hull([(-.046, .060, .020, 0, 3.4), (-.034, .074, .034, 0, 3.4), (.034, .074, .034, 0, 3.4), (.046, .060, .020, 0, 3.4)], 12), DARK, 36, (0, -.340, 1.431))
    for s in (-1, 1):
        for i, a in enumerate((21, 36, 51)):
            ribbon(k, f"hazard_{i}_{s}", CHEST, on_beam, [(s * (a - 3), 1.394), (s * (a + 5), 1.468)], .034, .009, AMBER, .004)
        k.add(f"bumper_cap_{s}", CHEST, k.hull([(1.360, .030, .032, 0, 3), (1.376, .042, .044, 0, 3), (1.486, .042, .044, 0, 3), (1.502, .030, .032, 0, 3)], 10), DARK, 36,
              on_beam(s * 77, 1.431)[0] * 1 - Vector((s * .020, 0, 1.431)))
        k.hose(f"bumper_strut_{s}", CHEST, [(s * .150, -.280, 1.420), (s * .140, -.215, 1.385), (s * .120, -.130, 1.330)], .024, DARK, 7, 2)
        k.hose(f"bumper_strut_low_{s}", CHEST, [(s * .345, -.105, 1.440), (s * .300, -.030, 1.480), (s * .230, .045, 1.505)], .028, DARK, 7, 2)
    # Plecy: skosne tloki dociskajace garb i komora cisnienia.
    k.add("press", CHEST, k.hull([(1.135, .080, .045, .150, 4), (1.155, .100, .062, .160, 4), (1.330, .106, .070, .185, 4), (1.360, .080, .050, .180, 4)], 14), DARK, 38)
    k.add("press_window", CHEST, k.block((.070, .020, .090), .008), GLOW, None, (0, .246, 1.240))
    for side, s in SIDES:
        piston(k, f"piston_{side}", CHEST, (s * .098, .185, 1.120), (s * .235, .232, 1.500), .034, .56, (DARK, SHELL), 9)
        k.hose(f"pipe_{side}", CHEST, [(s * .060, .225, 1.335), (s * .100, .285, 1.425), (s * .085, .290, 1.540)], .020, DARK, 7, 3)
    k.ring("belt", HIPS, (0, 0, 1.030), .056, .014, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.080, .020, .052), .010), AMBER, (0, 0, 1.030), 0, .022, (HIPS, BELLY))

    for side, s in SIDES:
        b = limb(side)
        pauldron(k, side, s, (.196, .204, .190), 2, -86, 88, 44, .016, 68, names=("pauldron", "pauldron_lame"), light=None, centre=(.238, ARM_Y, 1.452), nu=7, nv=4)
        k.add(f"pauldron_boss_{side}", b["upper_arm"], k.lathe([(-.010, .060), (.012, .060), (.026, .044), (.034, .018)], 10), DARK, 38,
              (s * .322, ARM_Y, 1.622), (0, s * 26, 0))
        sleeve(k, side, s, [(.470, .058, .062), (.492, .080, .086), (.560, .092, .096), (.660, .086, .090), (.700, .072, .074), (.716, .054, .056)], trim=DARK)
        k.ring(f"gauntlet_ring_{side}", b["forearm"], (s * .610, ARM_Y, ARM_Z), .034, .016, .046, (1, 0, 0), RED, (b["forearm"],), 14)
        k.add(f"fist_{side}", b["hand"], k.hull([(.728, .040, .048, 0), (.748, .056, .062, 0), (.800, .054, .060, 0), (.822, .036, .044, 0)], 10, 3), DARK, 36,
              (0, ARM_Y, ARM_Z + .016), (0, s * 90, 0))
        leg(k, side, s, .0, thigh=(.655, .860), thigh_mat=DARK, trim=None, shin=(.160, .440), knee=.86, knee_light=None)


def ram_club(k, rig, root):
    """Kafar: krotki trzon i walec taranu z bursztynowa obrecza; czolo swieci w zapowiedzi."""
    node = bpy.data.objects["baton"]
    drop("baton_shaft", "baton_coil", "baton_tip")
    held(k, "baton_shaft", turned(k, [(-.120, .024), (-.112, .040), (-.090, .040), (-.084, .027), (.140, .027), (.150, .046), (.168, .046), (.176, .086), (.200, .102),
                                      (.330, .102), (.350, .086)], 10), DARK, node, 35)
    held(k, "baton_ring", turned(k, [(.232, .108), (.238, .112), (.286, .112), (.292, .108)], 10), AMBER, node, 35)
    held(k, "baton_head", turned(k, [(.345, .080), (.352, .094), (.380, .094), (.396, .076), (.390, .052)], 10), RED, node, 35)
    held(k, "baton_tip", k.lathe([(-.016, .052), (.012, .052), (.022, .030)], 10), GLOW, node, 40, (0, -.386, 0), (90, 0, 0))
    bpy.data.objects["baton_hit"].location.y = -.45


# ---------------------------------------------------------------------- Miazdzyciel

def crusher(k):
    """Silacz Kurogane: helm jak leb nita, jarzmo z obciaznikami za karkiem, szeroki pas, piesci-kowadla."""
    band = helm(k, [(1.545, .078, .098, .006), (1.590, .108, .124, .004), (1.680, .118, .138, .002), (1.760, .116, .136, .004), (1.800, .100, .118, .006)],
                (1.672, .024, 100, .018, GLOW, .004), power=2.4, mat=DARK, name="face")
    k.add("helmet", HEAD, k.hull([(1.706, .150, .172, .002), (1.716, .172, .194, .002), (1.740, .172, .194, .002), (1.754, .150, .172, .002), (1.800, .134, .154, .004),
                                  (1.846, .096, .112, .006), (1.872, .040, .048, .008)], 20, 2.0), RED, 40)
    k.add("helmet_rivets", HEAD, rivets(k, [((.156 * math.sin(math.radians(a)), .002 - .178 * math.cos(math.radians(a)), 1.752), (0, 0, 1)) for a in range(18, 378, 36)],
                                        .011), DARK)
    k.add("helmet_slot", HEAD, k.fin([(-.098, 1.840), (-.050, 1.880), (.06, 1.880), (.112, 1.836), (.06, 1.85), (-.05, 1.85)], .034, .7), DARK)
    band("jaw_guard", 1.606, .076, 118, .024, RED, -.004)
    for i in (-1, 0, 1):
        k.add(f"jaw_slot_{i}", HEAD, k.block((.014, .012, .044), .004), DARK, None, (i * .032, -.160 + abs(i) * .010, 1.606))
    k.ring("collar", NECK, (0, .02, 1.505), .074, .034, .014, bones=SHOULDERS, tilt=(12, 0, 0), count=14)

    # Beczkowata piers z dwiema plytami i krata; pod nia goly, ciemny brzuch w pasie silacza.
    chest = [(1.180, .156, .162, -.004), (1.240, .182, .170, -.004), (1.340, .220, .200, .004), (1.430, .222, .190, .022), (1.495, .188, .156, .036), (1.525, .130, .110, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.6, front=.012), RED, 34)
    on = hull_surface(chest, 2.6, .012)
    ribbon(k, "chest_seam", CHEST, on, [(0, 1.190), (0, 1.505)], .024, .010, DARK)
    for s in (-1, 1):
        ribbon(k, f"pec_{s}", CHEST, on, [(s * 5, 1.318), (s * 40, 1.306), (s * 72, 1.340)], .014, .007, DARK)
        for i in range(3):
            ribbon(k, f"vent_{s}_{i}", CHEST, on, [(s * 20, 1.216 + .028 * i), (s * 46, 1.222 + .028 * i)], .012, .007, GLOW if i == 1 else DARK)
    folds(k, (DARK, DARK, DARK), (1.185, 1.135, 1.085), .137, .143)

    # Jarzmo: belka za karkiem, na koncach ciezary z obreczami; pasy trzymaja je na barkach.
    k.add("yoke", CHEST, k.tube([(-.400, .055, 1.622), (-.240, .125, 1.612), (0, .158, 1.590), (.240, .125, 1.612), (.400, .055, 1.622)], [.050, .062, .072, .062, .050], 9, 4),
          RED, 45)
    for s in (-1, 1):
        def drum(profile, sides=12):
            return along(k.lathe(profile, sides), (s * .345, .083, 1.619), (s * .60, -.029, 1.633))
        k.add(f"weight_{s}", CHEST, drum([(.0, .070), (.010, .104), (.062, .104), (.070, .092), (.078, .104), (.130, .104), (.142, .070)]), DARK, 38)
        k.add(f"weight_ring_{s}", CHEST, drum([(.066, .099), (.074, .099)]), GLOW)
        k.add(f"weight_cap_{s}", CHEST, drum([(.138, .074), (.156, .074), (.166, .050)]), RED, 38)
        k.add(f"yoke_clamp_{s}", CHEST, along(k.lathe([(-.026, .072), (-.020, .080), (.020, .080), (.026, .072)], 10), (s * .215, .134, 1.612), (s * .30, .106, 1.617)), DARK, 38)
        k.strap(f"harness_{s}", CHEST, [(s * .110, -.13, 1.44), (s * .118, .0, 1.525), (s * .110, .11, 1.48)], .058, .016, .062, DARK, TRUNK)
        k.add(f"yoke_foot_{s}", CHEST, k.hull([(1.470, .046, .040, .175, 3), (1.560, .034, .030, .150, 3)], 10), DARK, 36, (s * .105, 0, 0))
    # Plecy: kregoslup z masywnych blokow.
    k.add("spine_plate", CHEST, k.hull([(1.200, .066, .038, .170, 4), (1.225, .082, .054, .175, 4), (1.450, .088, .058, .190, 4), (1.480, .062, .038, .185, 4)], 14), DARK, 38)
    for i in range(3):
        k.add(f"spine_block_{i}", CHEST, k.block((.110, .034, .046), .010, (.86, .8)), RED, None, (0, .244, 1.262 + .074 * i))
        if i < 2:
            k.add(f"spine_light_{i}", CHEST, k.block((.050, .014, .010), .003), GLOW, None, (0, .250, 1.299 + .074 * i))

    # Pas silacza: szeroka sciana skory, okragla klamra-tarcza, z tylu usztywnienie.
    k.add("belt", HIPS, wall(k, [(.958, .182, .172, .006), (.972, .186, .176, .006), (1.085, .172, .160, -.002), (1.100, .168, .156, -.002)], -180, 180, 20, .030, 2.3,
                             ink=lambda r, c: r != 1), (DARK, RED), 38)
    k.add("buckle_frame", HIPS, k.lathe([(-.020, .078), (.004, .078), (.014, .066), (.008, .052)], 14), RED, 38, (0, -.178, 1.030), (90, 0, 0))
    k.add("belt_buckle", HIPS, k.lathe([(-.010, .050), (.006, .050), (.014, .034), (.016, .010)], 12), GLOW, 40, (0, -.182, 1.030), (90, 0, 0))
    for i, a in enumerate((-62, -38, 38, 62)):
        r = math.radians(a)
        k.add(f"belt_stud_{i}", HIPS, k.lathe([(-.010, .020), (.006, .020), (.012, .010)], 8), RED, 38, (.180 * math.sin(r), .002 - .172 * math.cos(r), 1.030), (90, 0, a))
    # Krotka spodnica z ciezkich skorzanych jezykow.
    apron(k, "skirt", -42, 42, .975, .300, (.172, .166), (.040, .060), lambda u: .060 * (1 - abs(2 * u - 1)), cols=6, rows=3, stiff=.2)
    apron(k, "skirt_back", 128, 232, .975, .260, (.172, .166), (.040, .060), None, cols=6, rows=3, stiff=.2, folds=2)

    for side, s in SIDES:
        b = limb(side)
        pauldron(k, side, s, (.150, .165, .138), 2, -72, 82, 42, .018, 68, names=("pauldron", "pauldron_lame"), centre=(.215, ARM_Y, 1.435))
        # Piesc-kowadlo: karwasz rozszerza sie ku dloni, na knykciach plyta.
        sleeve(k, side, s, [(.482, .056, .060), (.500, .070, .076), (.600, .088, .092), (.690, .108, .110), (.716, .108, .110), (.730, .084, .086)], trim=DARK, count=12)
        k.strap(f"gauntlet_light_{side}", b["forearm"], [(s * .54, ARM_Y - .08, ARM_Z), (s * .66, ARM_Y - .10, ARM_Z)], .014, .008, .050, GLOW, (b["forearm"],))
        k.add(f"knuckle_{side}", b["hand"], k.hull([(-.052, .040, .026, 0, 3), (-.040, .058, .040, 0, 3), (.040, .058, .040, 0, 3), (.052, .040, .026, 0, 3)], 10), RED, 36,
              (s * .800, ARM_Y, ARM_Z + .026), (0, 90, 90))
        leg(k, side, s, .024, thigh_mat=DARK, trim=RED, knee=1.22, flare=.016, knee_light=None)
        k.ring(f"shin_band_{side}", b["shin"], (s * .092, .05, .330), .040, .014, .034, mat=DARK, bones=(b["shin"],), count=14)


def crusher_hammer(k, rig, root):
    """Mlot dwureczny: bijak z tlokiem z tylu, rdzen w lbie i oklamrowany trzon (uderza strona -Z dloni)."""
    node = bpy.data.objects["baton"]
    drop("baton_shaft", "baton_coil", "baton_tip")
    held(k, "baton_shaft", turned(k, [(-.360, .026), (-.350, .046), (-.318, .046), (-.308, .030), (-.090, .030), (-.084, .040), (-.066, .040), (-.060, .030), (.110, .030),
                                      (.116, .042), (.140, .042), (.146, .032), (.560, .032), (.566, .048), (.600, .048), (.612, .036), (.760, .040), (.768, .062),
                                      (.800, .062)], 8), DARK, node, 35)
    y = -.930

    def head(profile, sides=8, turn=22.5):
        bm = k.lathe(profile, sides)
        bm.transform(Matrix.Translation((0, y, 0)) @ Matrix.Rotation(math.pi, 4, "X") @ Matrix.Rotation(math.radians(turn), 4, "Z"))
        return bm
    held(k, "hammer_head", head([(-.150, .110), (-.135, .134), (-.060, .134), (-.050, .118), (.050, .118), (.060, .134), (.120, .134), (.140, .152), (.215, .152), (.238, .128),
                                 (.226, .092)]), RED, node, 30)
    held(k, "hammer_socket", k.api.bm_merge(moved(k.block((.150, .250, .080), .014), (0, y, 0)), moved(k.block((.250, .150, .080), .014), (0, y, 0))), DARK, node)
    held(k, "baton_coil", k.api.bm_merge(head([(-.032, .123), (-.018, .123)]), head([(.018, .123), (.032, .123)])), GLOW, node)
    # Tlok z tylu bijaka: tuleja, tloczysko i stopa.
    held(k, "hammer_piston", head([(-.250, .052), (-.244, .070), (-.215, .070), (-.208, .040), (-.150, .040)], 8), DARK, node, 35)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        x, w = .092 * math.cos(a), .092 * math.sin(a)
        held(k, f"hammer_rod_{i}", k.tube([(x, y + w, .130), (x * .9, y + w * .9, .190), (x * .55, y + w * .55, .235)], [.017, .015, .012], 6, 1), RED, node, 40)
    held(k, "baton_tip", k.lathe([(-.014, .088), (.006, .088), (.012, .060)], 8), GLOW, node, 40, (0, y, -.230), (180, 0, 0))
    bpy.data.objects["baton_hit"].location.y = -1.15


# ---------------------------------------------------------------------- Pancernik

def carapace(k):
    """Zolw Helixy: bialy pancerz grzbietowy z tarczek, rozzarzony plecak pod nim, tarcza z trzech zaokraglonych plyt."""
    band = helm(k, [(1.552, .078, .098, .004), (1.600, .112, .130, .002), (1.680, .124, .146, .000), (1.755, .120, .142, .006), (1.815, .092, .112, .016),
                    (1.850, .048, .062, .024)], (1.690, .018, 108, .018, GLOW, .012), power=2.1, front=.026)
    band("visor_frame", 1.688, .062, 138, .011, DARK, .012)
    band("beak", 1.622, .066, 60, .022, SHELL, -.012)
    band("brow", 1.742, .036, 164, .022, SHELL, .014)
    k.ring("collar", NECK, (0, .02, 1.505), .070, .024, .010, bones=SHOULDERS, tilt=(12, 0, 0), count=14)
    # Fald szyi: trzy obrecze, w ktore glowa moze sie schowac.
    for i in range(3):
        k.add(f"neck_fold_{i}", CHEST if i < 2 else HEAD, wall(k, [(1.478 + .034 * i, .176 - .018 * i, .156 - .012 * i, .022), (1.520 + .034 * i, .160 - .018 * i, .142 - .012 * i, .022)],
                                                               -180, 180, 16, .016, 2.2), DARK if i % 2 else RED, 38)

    chest = [(1.180, .156, .162, -.004), (1.235, .170, .170, -.004), (1.335, .196, .172, .004), (1.430, .200, .164, .020), (1.492, .174, .142, .034), (1.522, .124, .104, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.4, front=.008), RED, 32)
    on = hull_surface(chest, 2.4, .008)
    folds(k, (SHELL, DARK, SHELL), (1.190, 1.140, 1.090))
    for i, z in enumerate((1.262, 1.352, 1.440)):
        ribbon(k, f"chest_scute_{i}", CHEST, on, [(-60, z + .010), (0, z - .008), (60, z + .010)], .012, .006, DARK)
    for s in (-1, 1):
        ribbon(k, f"chest_light_{s}", CHEST, on, [(s * 28, 1.285), (s * 28, 1.332)], .014, .007, GLOW)
    k.ring("belt", HIPS, (0, 0, 1.030), .062, .016, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.070, .018, .044), .010), SHELL, (0, 0, 1.030), 0, .026, (HIPS, BELLY))

    # Skorupa: ciemna czasza, na niej wypukle tarczki z przerwami i kolnierz tarczek brzeznych.
    radii, o = (.315, .285, .350), Vector((0, .060, 1.420))

    def on(lon, lat, grow=0.0):
        a, e = math.radians(lon), math.radians(lat)
        return o + Vector(((radii[0] + grow) * math.sin(a) * math.cos(e), (radii[1] + grow) * math.cos(a) * math.cos(e), (radii[2] + grow) * math.sin(e)))
    k.add("shell_dome", CHEST, k.patch(lambda u, v: on(-84 + 168 * u, -42 + 118 * v), 9, 6, .020), DARK, 50)

    def scute(name, lon, lat, mat=SHELL, grow=.010, ridge=.024, n=3, thick=.020):
        def point(u, v):
            top = 1 - max(abs(2 * u - 1), abs(2 * v - 1)) ** 2
            return on(lon[0] + (lon[1] - lon[0]) * u, lat[0] + (lat[1] - lat[0]) * v, grow + ridge * top)
        k.add(name, CHEST, k.patch(point, n, n, thick), mat, 24)
    for i, (a, b_) in enumerate(((-18, 14), (17, 45), (48, 74))):
        w = 21 + 3 * i
        scute(f"scute_mid_{i}", (-w, w), (a, b_), ridge=.032)
    for s in (-1, 1):
        for i, (a, b_) in enumerate(((-34, -3), (0, 30), (33, 62))):
            lo, hi = (24 + 3 * i, 58 + 4 * i)
            scute(f"scute_{s}_{i}", (s * lo, s * hi), (a, b_))
        for i, (a, b_) in enumerate(((-38, -13), (-10, 14), (17, 40))):
            scute(f"scute_rim_{s}_{i}", (s * (61 + 4 * i), s * (88 + 2 * i)), (a, b_), RED, .016, .014, 2)
    # Slaby punkt: plecak zasilania w ramie, trzy rozzarzone ogniwa (0,6-1,25 m nad ziemia).
    k.add("weak_frame", CHEST, k.hull([(.930, .108, .050, .205, 4), (.955, .134, .078, .215, 4), (1.270, .142, .092, .235, 4), (1.310, .120, .070, .235, 4)], 16), DARK, 38)
    k.add("weak_core", CHEST, k.api.bm_merge(*[moved(k.lathe([(-.120, .018), (-.108, .036), (.108, .036), (.120, .018)], 8), (x, .292 - abs(x) * .10, 1.105)) for x in (-.084, 0, .084)]),
          GLOW, 45)
    for i, z in enumerate((1.045, 1.165)):
        k.visor(f"weak_bar_{i}", CHEST, z, .150, .118, .232, .020, 130, .014, RED, 4, 0, 0, 8, 180)
    for s in (-1, 1):
        k.hose(f"weak_hose_{s}", CHEST, [(s * .120, .235, .985), (s * .175, .170, .975), (s * .170, .060, 1.060), (s * .150, -.050, 1.130)], .015, DARK, 6, 3)

    names = ("pauldron", "shoulder_skirt", "shoulder_lame")
    for side, s in SIDES:
        pauldron(k, side, s, (.135, .150, .124), 2, -72, 74, 40, .016, 66, names=names, mats=(SHELL, DARK), light=None)
        arm(k, side, s, .485, .715, .016, .018, .014, name="forearm_plate", cop=.052, cop_mat=SHELL)
        leg(k, side, s, .016, thigh_name="thigh_plate", knee_mat=SHELL, knee=1.10)
        tasset(k, side, s, -30, 60, 1.010, .150, (.114, .132), .034, mats=(SHELL, DARK), tip=.024)
        tasset(k, side, s, 66, 136, 1.010, .140, (.112, .130), .030, mats=(RED, DARK), name="hip_plate", nu=4, tip=.024)

    turtle_shield(k)


def turtle_shield(k):
    """Trzy zaokraglone plyty jak pancerz zolwia: srodkowa z trzech segmentow, skrzydla odchylone do tylu."""
    def bow(x, z, w=.32, h=.62, d=.110, e=.050):
        return -d * (1 - min(1, abs(x) / w) ** 2) - e * (1 - min(1, abs(z) / h) ** 2)

    def plate(x0, x1, z0, z1, y, grow=0.0, n=(6, 3), corner=0.0, thick=.030, taper=None):
        def point(u, v):
            z = z0 + (z1 - z0) * v
            side = 1 - (taper(z) if taper else 0)
            x = (x0 + (x1 - x0) * u) * side
            swell = grow * (1 - max(abs(2 * u - 1), abs(2 * v - 1)) ** 2)
            return Vector((x, y + bow(x, z) - swell, z))
        return k.patch(point, n[0], n[1], thick)

    def round_(z):
        return .30 * max(0, (abs(z) - .34) / .28) ** 2
    shield = shield_node(k, plate(-.315, .315, -.60, .60, .0, 0, (8, 6), thick=.030, taper=round_), DARK, (.16, -.60, .97), 8, 45)

    def child(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), smooth=30):
        return held(k, name, bm, mat, shield, smooth, loc, rot)
    for i, (z0, z1) in enumerate(((-.575, -.215), (-.195, .175), (.195, .575))):
        child(f"shield_face_{i}", plate(-.295, .295, z0, z1, -.012, .030, (6, 3), thick=.024, taper=round_), SHELL)
    def inlay(points, thick, y, bevel, mat, name):
        bm = slab(points, thick, 0, bevel, (-.12, -.04, .04, .12))
        for v in bm.verts:
            v.co.y += bow(v.co.x, .37) + y
        child(name, bm, mat, smooth=36)
    inlay([(-.200, .305), (.200, .305), (.226, .335), (.226, .405), (.200, .435), (-.200, .435), (-.226, .405), (-.226, .335)], .040, -.022, .012, DARK, "shield_port")
    inlay([(-.236, .398), (.236, .398), (.212, .452), (-.212, .452)], .060, -.022, .012, RED, "shield_hood")
    inlay([(-.172, .345), (.172, .345), (.172, .378), (-.172, .378)], .012, -.058, .003, GLOW, "shield_slit")
    for s in (-1, 1):
        def wing(u, v, s=s):
            z = -.52 + 1.04 * v
            w = .270 * (1 - .34 * abs(2 * v - 1) ** 2.5)
            x = w * u
            return Vector((s * x, .016 + .30 * x ** 1.35 / .27 ** .35 * .80 - .060 * math.sin(math.pi * u) * (1 - .4 * abs(2 * v - 1)), z))
        child(f"shield_wing_{s}", k.patch(wing, 5, 6, .030), SHELL, (s * .318, -.030, 0))

        def groove(u, v, s=s):
            p = wing(.52 + .07 * u, .14 + .72 * v)
            return p + Vector((s * .004, -.010, 0))
        child(f"shield_wing_light_{s}", k.patch(groove, 1, 5, .010), GLOW, (s * .318, -.030, 0))
        child(f"shield_hinge_{s}", k.api.bm_merge(*[moved(k.lathe([(-.075, .022), (-.068, .030), (.068, .030), (.075, .022)], 6), (0, 0, z)) for z in (-.32, 0, .32)]), RED,
              (s * .316, -.030, 0), smooth=40)
    child("shield_grip", k.tube([(-.10, -.100, -.10), (-.10, -.050, -.06), (-.10, -.050, .10), (-.10, -.100, .14)], .016, 6, 2), DARK)


# ---------------------------------------------------------------------- Kolos

def colossus(k):
    """Egzoszkielet Orbis: glowa w klatce z pretow, czerwony kadlub, silowniki i ramy wzdluz konczyn, dlonie-chwytaki."""
    band = helm(k, [(1.552, .070, .090, .004), (1.600, .098, .116, .002), (1.690, .106, .128, .000), (1.770, .098, .120, .006), (1.820, .074, .092, .012),
                    (1.846, .038, .050, .016)], (1.694, .040, 112, .016, GLOW, 0), count=14, power=2.3, mat=SHELL)
    band("visor_frame", 1.692, .074, 132, .009, DARK)
    band("jaw_guard", 1.618, .066, 110, .014, DARK)
    # Kadlub: czerwona beczka, nad barkami podkowa obudowy, w ktorej siedzi glowa.
    chest = [(1.150, .166, .170, -.008, 2.8), (1.215, .196, .184, -.012, 2.8), (1.330, .232, .218, -.010, 2.8), (1.440, .234, .206, .010, 2.6), (1.510, .205, .170, .026, 2.4)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, front=.034), RED, 34)
    on = hull_surface(chest, 2.8, .034)
    shroud = [(1.462, .300, .222, .034), (1.500, .352, .252, .036), (1.600, .356, .256, .044), (1.700, .300, .222, .064), (1.735, .262, .196, .072)]
    k.add("yoke", CHEST, wall(k, shroud, 46, 314, 16, .060, 2.7), RED, 34)
    on_shroud = hull_surface(shroud, 2.7)
    k.add("yoke_rim", CHEST, wall(k, [(1.722, .262, .196, .072), (1.752, .248, .184, .076)], 50, 310, 16, .040, 2.6), SHELL, 38)
    k.add("yoke_floor", CHEST, k.hull([(1.455, .270, .190, .040, 2.6), (1.535, .285, .200, .044, 2.6)], 16), DARK, 38)
    for s in (-1, 1):
        lamp, out = on_shroud(s * 62, 1.585)
        k.add(f"yoke_lamp_{s}", CHEST, along(k.lathe([(-.012, .036), (.008, .036), (.016, .024)], 9), lamp, lamp + out), GREEN, 40)
        k.add(f"yoke_jamb_{s}", CHEST, k.hull([(1.455, .032, .040, 0, 4), (1.690, .026, .034, .018, 4), (1.722, .018, .022, .022, 4)], 8), DARK, 36, (s * .236, -.134, 0), (0, 0, s * 24))
    # Klatka: luk pod broda i luk nad czolem, dwa slupki; wizjer swieci w oknie miedzy nimi.
    for i, (z, r) in enumerate(((1.588, .250), (1.768, .216))):
        k.hose(f"cage_{i}", CHEST, [(s_ * .238 * m, -.120 - (r - .120) * q, z - .030 * i * (q < .1)) for s_, m, q in ((-1, 1, 0), (-1, .62, .82), (1, 0, 1.0), (1, .62, .82), (1, 1, 0))],
               .017, DARK, 6, 2)
    for s in (-1, 1):
        k.hose(f"cage_bar_{s}", CHEST, [(s * .148, -.227, 1.588), (s * .150, -.222, 1.680), (s * .146, -.199, 1.768)], .012, DARK, 6, 1)
    # Rdzen i pas konstrukcyjny.
    k.add("core_frame", CHEST, k.lathe([(-.030, .074), (.006, .074), (.018, .058), (.010, .048)], 8), DARK, None, (0, -.238, 1.345), (88, 0, 0))
    k.add("chest_core", CHEST, k.lathe([(-.012, .046), (.012, .046), (.022, .028), (.025, .008)], 10), GLOW, 40, (0, -.240, 1.345), (88, 0, 0))
    for s in (-1, 1):
        ribbon(k, f"chest_stripe_{s}", CHEST, on, [(s * 26, 1.408), (s * 66, 1.424)], .030, .007, SHELL)
        ribbon(k, f"chest_vent_{s}", CHEST, on, [(s * 26, 1.258), (s * 62, 1.264)], .040, .006, DARK)
        ribbon(k, f"chest_vent_line_{s}", CHEST, on, [(s * 30, 1.259), (s * 58, 1.264)], .010, .011, GREEN)
    folds(k, (DARK, RED, DARK), (1.160, 1.110, 1.062), .137, .143)
    k.add("belt", HIPS, wall(k, [(.925, .176, .166, .004), (.950, .192, .182, .004), (1.040, .192, .180, .000), (1.062, .176, .164, .000)], -180, 180, 18, .034, 2.6,
                             ink=lambda r, c: r != 1), (RED, DARK), 36)
    k.add("belt_buckle", HIPS, k.hull([(-.052, .040, .020, 0, 3), (-.036, .056, .030, 0, 3), (.030, .056, .030, 0, 3), (.044, .040, .020, 0, 3)], 10), SHELL, 36, (0, -.186, .995))

    # Plecy: silnik, wydechy i dwa silowniki od bioder do obudowy barkow.
    k.add("engine", CHEST, k.hull([(1.150, .110, .060, .180, 4), (1.180, .138, .088, .195, 4), (1.450, .150, .100, .215, 4), (1.485, .120, .078, .205, 4)], 16), DARK, 38)
    for i in range(3):
        k.add(f"engine_fin_{i}", CHEST, k.block((.190, .024, .024), .006), RED, None, (0, .308 - .010 * abs(i - 1), 1.240 + .070 * i))
    k.add("engine_light", CHEST, k.block((.060, .018, .020), .005), GREEN, None, (0, .312, 1.432))
    for side, s in SIDES:
        piston(k, f"piston_{side}", CHEST, (s * .150, .170, 1.110), (s * .262, .222, 1.560), .040, .54, (RED, SHELL), 9, DARK)
        k.hose(f"exhaust_{side}", CHEST, [(s * .085, .285, 1.440), (s * .125, .345, 1.560), (s * .150, .345, 1.720), (s * .185, .330, 1.850)], [.034, .038, .036, .040], DARK, 8, 2)
        k.add(f"exhaust_ring_{side}", CHEST, along(k.lathe([(-.018, .046), (.012, .048), (.016, .040)], 8), (s * .182, .331, 1.838), (s * .200, .325, 1.900)), SHELL, 38)

    for side, s in SIDES:
        b = limb(side)
        pauldron(k, side, s, (.190, .200, .160), 2, -46, 74, 46, .024, 66, names=("pauldron", "pauldron_lame"), centre=(.225, ARM_Y, 1.440), light=GREEN)
        # Ramie: rama z preta i silownik obok, przegub lokcia.
        sleeve(k, side, s, [(.330, .062, .062), (.345, .076, .076), (.430, .076, .076), (.446, .062, .062)], "arm_sleeve", "upper_arm", DARK, count=10)
        piston(k, f"arm_piston_{side}", b["upper_arm"], (s * .290, ARM_Y + .100, ARM_Z + .030), (s * .455, ARM_Y + .098, ARM_Z + .020), .026, .5, (DARK, SHELL), 6, None)
        for y in (-1, 1):
            disc(k, f"elbow_joint_{side}_{y}", b["forearm"], (s * .470, ARM_Y + y * .082, ARM_Z), .054, .034, "Y" if y > 0 else "-Y", RED, 9, SHELL if y > 0 else None)
        # Karwasz-silnik i chwytak: trzy szpony i kciuk na wielkim nadgarstku.
        sleeve(k, side, s, [(.505, .070, .074), (.525, .096, .100), (.600, .118, .122), (.700, .126, .130), (.735, .126, .130), (.750, .100, .104)], trim=DARK, count=12, power=2.8)
        k.ring(f"gauntlet_ring_{side}", b["forearm"], (s * .628, ARM_Y, ARM_Z), .020, .016, .074, (1, 0, 0), SHELL, (b["forearm"],), 14)
        piston(k, f"fore_piston_{side}", b["forearm"], (s * .500, ARM_Y + .115, ARM_Z), (s * .720, ARM_Y + .140, ARM_Z), .022, .5, (DARK, GREEN), 6, None)
        k.add(f"palm_{side}", b["hand"], k.hull([(.752, .070, .092, 0), (.768, .092, .112, 0), (.845, .088, .108, 0), (.868, .060, .084, 0)], 12, 3), DARK, 36,
              (0, ARM_Y, ARM_Z), (0, s * 90, 0))
        for i, y in enumerate((-.074, 0, .074)):
            pts = [(s * .845, ARM_Y + y, ARM_Z + .058), (s * .925, ARM_Y + y * 1.08, ARM_Z + .064), (s * .985, ARM_Y + y * 1.08, ARM_Z + .010), (s * .978, ARM_Y + y, ARM_Z - .062)]
            k.hose(f"finger_{side}_{i}", b["hand"], pts, [.034, .034, .030, .014], RED, 6, 2)
        k.hose(f"thumb_{side}", b["hand"], [(s * .790, ARM_Y - .080, ARM_Z - .040), (s * .850, ARM_Y - .110, ARM_Z - .090), (s * .925, ARM_Y - .070, ARM_Z - .110)],
               [.034, .032, .014], RED, 6, 2)
        k.add(f"palm_light_{side}", b["hand"], k.lathe([(-.008, .030), (.010, .030), (.014, .020)], 9), GREEN, 40, (s * .806, ARM_Y, ARM_Z + .102))

        # Nogi: czerwone obudowy, na zewnatrz rama z przegubami i silownik; stopa-plyta.
        k.add(f"thigh_plate_{side}", b["thigh"], k.hull([(.610, .072, .078, -.012, 3), (.632, .088, .100, -.014, 3), (.780, .100, .118, -.012, 3), (.868, .094, .108, -.006, 3), (.895, .074, .084, 0, 3)],
                                                        14, front=.012), RED, 34, (s * .096, 0, 0))
        k.add(f"thigh_stripe_{side}", b["thigh"], k.block((.030, .014, .150), .005), SHELL, None, (s * .100, -.142, .760))
        disc(k, f"hip_joint_{side}", HIPS, (s * .222, .010, .930), .066, .052, "X" if s > 0 else "-X", DARK, 12, SHELL, GREEN)
        disc(k, f"knee_joint_{side}", b["shin"], (s * .200, .000, .532), .060, .046, "X" if s > 0 else "-X", DARK, 12, SHELL)
        piston(k, f"thigh_piston_{side}", b["thigh"], (s * .216, .012, .900), (s * .200, .002, .560), .026, .5, (DARK, SHELL), 6, None)
        k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.080, .044, .030, .010, 3), (-.050, .078, .062, 0, 3), (.020, .084, .070, 0, 3), (.070, .064, .054, .004, 3), (.092, .036, .026, .012, 3)], 12,
                                                    front=.020), DARK, 35, (s * .092, -.062, .535))
        k.add(f"shin_plate_{side}", b["shin"], k.hull([(.112, .094, .108, .030, 3), (.140, .108, .124, .028, 3), (.300, .102, .118, .024, 3), (.430, .090, .104, .014, 3), (.462, .070, .082, .010, 3)],
                                                      14, front=.022), RED, 34, (s * .096, 0, 0))
        k.add(f"shin_stripe_{side}", b["shin"], k.block((.028, .014, .130), .005), SHELL, None, (s * .096, -.130, .285))
        piston(k, f"shin_piston_{side}", b["shin"], (s * .210, .020, .150), (s * .202, .004, .500), .024, .5, (DARK, SHELL), 6, None)
        k.add(f"foot_{side}", b["foot"], k.hull([(.000, .102, .180, -.055, 3.4), (.030, .106, .186, -.055, 3.4), (.078, .092, .150, -.040, 3), (.112, .070, .092, .010, 2.6)], 14), DARK, 34,
              (s * .096, 0, 0))
        k.shell(f"toe_cap_{side}", (b["foot"], b["toe"]), b["foot"], RED, [((0, -.105, 0), (0, 1, .35)), ((0, 0, .030), (0, 0, -1))], .038, .014, facet=16)


def colossus_ram(k, rig, root):
    """Zamiast palki: hydrauliczny bijak trzymany w chwytaku (cylinder, tloczysko, swiecaca stopa)."""
    node = bpy.data.objects["blade_hilt"]  # rola bazowa Egzekutora: tak nazywa sie wezel broni
    drop("baton_shaft", "baton_coil", "baton_tip")
    held(k, "baton_shaft", turned(k, [(-.190, .040), (-.180, .062), (-.150, .062), (-.142, .036), (.110, .036), (.118, .070), (.140, .078), (.330, .078), (.344, .090), (.372, .090), (.382, .050)], 9),
         DARK, node, 35)
    held(k, "baton_sleeve", turned(k, [(.166, .080), (.174, .090), (.300, .090), (.308, .080)], 9), RED, node, 35)
    held(k, "baton_coil", turned(k, [(.380, .036), (.470, .036)], 8), SHELL, node, 40)
    held(k, "baton_foot", turned(k, [(.462, .050), (.470, .092), (.520, .104), (.548, .092), (.542, .066)], 9), RED, node, 32)
    held(k, "baton_tip", k.lathe([(-.016, .066), (.006, .066), (.016, .040)], 9), GLOW, node, 40, (0, -.542, 0), (90, 0, 0))


# ---------------------------------------------------------------------- Bastion

def bastion(k):
    """Nosiciel bariery Orbis: skladany maszt z pierscieniami, plyta-zderzak na piersi, stabilizatory przy lydkach."""
    band = helm(k, [(1.552, .072, .092, .004), (1.600, .106, .124, .002), (1.680, .118, .140, .000), (1.755, .114, .136, .006), (1.812, .088, .108, .014), (1.848, .044, .058, .020)],
                (1.690, .020, 108, .018, GLOW, 0), power=2.8, front=.010)
    band("visor_frame", 1.688, .064, 136, .011, DARK)
    band("jaw_guard", 1.612, .078, 120, .020, SHELL, -.004)
    band("brow", 1.744, .034, 150, .022, SHELL)
    for s in (-1, 1):
        disc(k, f"ear_{s}", HEAD, (s * .124, .010, 1.680), .040, .034, "X" if s > 0 else "-X", DARK, 10, GREEN)
    k.ring("collar", NECK, (0, .02, 1.505), .070, .026, .010, bones=SHOULDERS, tilt=(12, 0, 0), count=14)

    # Napiersnik-tarcza: jedna wygieta plyta od obojczykow do pasa, bialy grot i zielona linia.
    def breast(u, v):
        x = (-1 + 2 * u)
        z = 1.505 - .345 * v
        w = (.205 + .020 * math.sin(math.pi * v)) * (1 - .30 * v ** 2)
        return Vector((w * x, -.055 - .165 * (1 - abs(x) ** 2.2) - .020 * math.sin(math.pi * v) + .070 * max(0, .25 - v), z - .050 * v * (1 - abs(x))))
    k.add("front_plate", CHEST, k.patch(breast, 8, 5, .034, 1), (RED, DARK), 30)

    def over(u0, u1, v0, v1, lift=.012):
        def point(u, v):
            return breast(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v) + Vector((0, -lift, 0))
        return point
    k.add("front_crest", CHEST, k.patch(over(.30, .70, .10, .62, .016), 4, 3, .018), SHELL, 30)
    k.add("chest_core", CHEST, k.lathe([(-.012, .032), (.010, .032), (.018, .018)], 9), GLOW, 40, (0, -.256, 1.385), (86, 0, 0))
    k.add("core_frame", CHEST, k.lathe([(-.018, .050), (.004, .050), (.012, .038)], 9), DARK, 35, (0, -.252, 1.385), (86, 0, 0))
    for s in (-1, 1):
        a, b_ = (.10, .27) if s < 0 else (.73, .90)
        k.add(f"front_line_{s}", CHEST, k.patch(over(a, b_, .34, .39, .006), 3, 1, .010), GREEN)
        k.add(f"front_line_low_{s}", CHEST, k.patch(over(a + .02 * s, b_ + .02 * -s, .60, .635, .006), 3, 1, .010), GREEN)
        k.strap(f"harness_{s}", CHEST, [(s * .118, -.10, 1.475), (s * .120, .0, 1.530), (s * .110, .11, 1.47)], .050, .014, .026, DARK, TRUNK)
        k.hose(f"plate_arm_{s}", CHEST, [(s * .188, -.060, 1.330), (s * .205, .030, 1.330), (s * .160, .140, 1.320)], .020, DARK, 7, 2)
    folds(k, (DARK, RED, DARK), (1.190, 1.140, 1.090))
    k.ring("belt", HIPS, (0, 0, 1.030), .062, .016, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("belt_buckle", HIPS, k.block((.074, .020, .048), .010), SHELL, (0, 0, 1.030), 0, .026, (HIPS, BELLY))

    # Plecak-generator i maszt: trzy zwezajace sie segmenty, zawiasy ramion, pierscienie wokol emitera.
    k.add("backpack", CHEST, k.hull([(1.110, .120, .062, .185, 4), (1.140, .150, .090, .200, 4), (1.420, .166, .108, .220, 4), (1.500, .150, .090, .210, 4), (1.530, .110, .060, .200, 4)], 16), RED, 38)
    k.add("backpack_frame", CHEST, wall(k, [(1.245, .172, .110, .212), (1.300, .176, .113, .215)], -180, 180, 16, .020, 4), DARK, 38)
    k.add("backpack_window", CHEST, k.lathe([(-.012, .044), (.010, .044), (.018, .030)], 10), GREEN, 40, (0, .326, 1.392), (-90, 0, 0))
    k.add("backpack_window_frame", CHEST, k.lathe([(-.020, .062), (.004, .062), (.012, .048)], 10), DARK, 38, (0, .322, 1.392), (-90, 0, 0))
    for i in range(3):
        k.add(f"backpack_fin_{i}", CHEST, k.block((.180, .020, .014), .004), DARK, None, (0, .300, 1.160 + .030 * i))
    m = Vector((0, .235, 0))
    k.add("emitter_mast", CHEST, k.lathe([(1.500, .058), (1.560, .058), (1.568, .044), (1.720, .042), (1.724, .054), (1.748, .054), (1.752, .032), (1.905, .030), (1.910, .046), (1.930, .046),
                                          (1.935, .020), (1.990, .020)], 10), SHELL, 38, m)
    k.add("emitter_base", CHEST, k.hull([(1.500, .100, .070, .235, 3), (1.530, .088, .062, .235, 3), (1.585, .070, .056, .235, 3)], 12), DARK, 36)
    k.add("emitter_head", CHEST, k.lathe([(-.084, .012), (-.056, .054), (0, .076), (.056, .054), (.084, .012)], 10), GLOW, 60, m + Vector((0, 0, 2.050)))

    def torus(radius, tube_, centre, tilt=(0, 0, 0), a0=0, a1=360, sides=6, n=18):
        pts = [Vector((radius * math.sin(math.radians(a0 + (a1 - a0) * i / n)), 0, radius * math.cos(math.radians(a0 + (a1 - a0) * i / n)))) for i in range(n + 1)]
        bm = k.tube(pts, tube_, sides, 1)
        bm.transform(Matrix.Translation(Vector(centre)) @ k.api._enemy_rot(*tilt))
        return bm
    head = m + Vector((0, 0, 2.050))
    k.add("emitter_ring_0", CHEST, torus(.150, .014, head, (0, 0, 0), 24, 336), GREEN, 50)
    k.add("emitter_ring_1", CHEST, torus(.215, .020, head, (0, 0, 0), 38, 322), SHELL, 50)
    for side, s in SIDES:
        # Ramiona skladane: od zawiasu na maszcie do pierscienia.
        k.hose(f"emitter_arm_{side}", CHEST, [(s * .030, .235, 1.740), (s * .150, .235, 1.810), (s * .212, .235, 1.930), (s * .214, .235, 2.020)], [.020, .022, .018, .014], RED, 7, 3)
        k.hose(f"mast_brace_{side}", CHEST, [(s * .130, .225, 1.490), (s * .092, .235, 1.610), (s * .036, .235, 1.700)], .015, DARK, 6, 2)
        k.hose(f"power_hose_{side}", CHEST, [(s * .150, .230, 1.440), (s * .215, .190, 1.500), (s * .165, .080, 1.560), (s * .110, -.030, 1.535)], .015, DARK, 6, 3)

    for side, s in SIDES:
        b = limb(side)
        cx = s * .092
        big = side == "L"
        pauldron(k, side, s, (.146, .158, .135) if big else (.126, .140, .118), 3 if big else 2, -72, 64, 34, .015, 62, light=GREEN,
                 names=("shoulder_pad", "shoulder_lame_1", "shoulder_lame_2") if big else ("pad_small", "pad_lame"), light_name="shoulder_light" if big else "pad_light")
        if big:
            k.add("pauldron_mark", b["upper_arm"], dome(k, (.151, .163, .140), (-46, -16), (-26, 26), .010, 4, 2), SHELL, 30, (s * .205, ARM_Y, 1.445))
        arm(k, side, s, .500, .705, .012, .016, .010, cop=.048, cop_mat=SHELL)
        leg(k, side, s, .012, knee_mat=SHELL, knee=1.06, knee_light=None)
        tasset(k, side, s, -32, 58, 1.008, .160, (.112, .130), .030, mats=(RED, DARK), tip=.018)
        # Stabilizator: obejma na lydce, noga silownika i stopa tuz nad ziemia za pieta.
        k.ring(f"outrigger_band_{side}", b["shin"], (cx, .06, .350), .056, .016, .036, mat=DARK, bones=(b["shin"],), count=14)
        k.add(f"outrigger_{side}", b["shin"], k.hull([(.300, .030, .034, 0, 3.4), (.320, .040, .044, 0, 3.4), (.410, .040, .044, 0, 3.4), (.430, .028, .032, 0, 3.4)], 10), RED, 36,
              (s * .172, .110, 0))
        piston(k, f"outrigger_leg_{side}", b["shin"], (s * .176, .116, .330), (s * .232, .172, .090), .024, .46, (DARK, SHELL), 8, None)
        k.add(f"outrigger_foot_{side}", b["shin"], k.lathe([(-.026, .046), (-.010, .050), (.010, .034), (.022, .020)], 9), RED, 38, (s * .236, .176, .080))
        k.add(f"outrigger_lamp_{side}", b["shin"], k.block((.012, .040, .050), .004), GREEN, None, (s * .214, .110, .365))


def carbine(k, rig, root):
    """Karabin Orbis: zwarta bryla z obla oslona, bialy grzbiet, zielona dioda; wylot tam, gdzie w modelu bazowym."""
    objects = bpy.data.objects
    rifle = objects["rifle"]
    drop("rifle_body", "rifle_light_-1", "rifle_light_1")

    def side_view(points, width, bevel=.010):
        """Profil (odleglosc od dloni w przod, wysokosc) wyciagniety na szerokosc."""
        bm = slab([(d, z) for d, z in points], width, width / 2, bevel)
        bm.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
        return bm
    held(k, "rifle_body", k.api.bm_merge(
        side_view([(-.130, -.010), (.060, -.022), (.200, -.012), (.330, .010), (.330, .078), (.180, .098), (-.060, .098), (-.130, .070)], .064),
        side_view([(-.330, -.066), (-.290, -.070), (-.250, -.012), (-.120, .004), (-.120, .062), (-.330, .066)], .046),
    ), RED, rifle)
    held(k, "rifle_grip", k.api.bm_merge(
        side_view([(-.055, -.020), (-.010, -.020), (-.020, -.118), (-.075, -.112)], .040, .008),
        side_view([(.075, -.010), (.150, -.008), (.180, -.140), (.108, -.150)], .036, .008),
        turned(k, [(.300, .026), (.440, .026), (.446, .018), (.600, .018), (.606, .030), (.690, .030), (.710, .020)], 8, 0, .05),
        side_view([(-.040, .095), (.110, .095), (.090, .128), (-.020, .128)], .030, .006)), DARK, rifle)
    held(k, "rifle_shroud", side_view([(.180, .016), (.420, .026), (.440, .046), (.420, .086), (.190, .106), (.160, .066)], .076, .014), SHELL, rifle)
    for s in (-1, 1):
        held(k, f"rifle_light_{s}", k.block((.010, .150, .012), .003), GREEN, rifle, None, (s * .036, -.290, .056))
    objects["muzzle"].location = (0, -.71, .05)


# ---------------------------------------------------------------------- Szef ochrony

def security_chief(k):
    """Oficer w pancerzu paradnym: pancerna czapka z daszkiem, kolnierz, peleryna na lewym barku, sznury, szewrony w plytach."""
    band = helm(k, [(1.550, .072, .092, .004), (1.600, .108, .126, .002), (1.680, .120, .142, .000), (1.735, .120, .142, .002), (1.770, .110, .130, .004)],
                (1.692, .020, 108, .018, GLOW, -.010), power=2.4, front=.018)
    band("visor_frame", 1.690, .060, 134, .011, DARK, -.010)
    band("jaw_guard", 1.614, .080, 118, .020, DARK, -.010)
    for i in range(5):
        a = math.radians((i - 2) * 17)
        k.add(f"grille_{i}", HEAD, k.block((.012, .014, .064), .004), RED, None, (.128 * math.sin(a), -.170 * math.cos(a) + .003, 1.612 - .004 * abs(i - 2)))
    # Czapka: otok z bursztynowym paskiem, rozlozysty talerz wyzszy z przodu, daszek, odznaka.
    k.add("cap_band", HEAD, k.hull([(1.728, .124, .146, .002, 2.2), (1.736, .130, .152, .002, 2.2), (1.782, .134, .156, .002, 2.2)], 18), DARK, 38)
    k.add("cap_line", HEAD, wall(k, [(1.768, .138, .160, .002), (1.780, .139, .161, .002)], -180, 180, 18, .008, 2.2), AMBER, 40)
    cap = k.hull([(1.780, .136, .158, .002, 2.2), (1.822, .196, .210, .010, 2.1), (1.846, .200, .214, .012, 2.1), (1.868, .170, .184, .014, 2.1), (1.880, .080, .090, .014, 2.0)], 20)
    for v in cap.verts:  # przod czapki podniesiony
        t = max(0, (v.co.z - 1.780) / .10)
        v.co.z += t * max(0, -v.co.y) * .34
    k.add("helmet_cap", HEAD, cap, RED, 40)

    def brim(u, v):
        a = math.radians(-66 + 132 * u)
        reach = .066 * v * math.cos(a * .92) ** .8
        return Vector(((.130 + reach * .75) * math.sin(a), .002 - (.156 + reach) * math.cos(a), 1.760 - .024 * v ** 1.4 - .010 * abs(2 * u - 1) ** 2))
    k.add("cap_brim", HEAD, k.patch(brim, 8, 3, .012, 1), (DARK, AMBER), 40)
    k.add("cap_badge", HEAD, k.fin([(0, .044), (.030, .018), (.024, -.022), (0, -.038), (-.024, -.022), (-.030, .018)], .016, .5), AMBER, None, (0, -.198, 1.838), (-22, 0, 90))

    # Kolnierz stojacy, wysoki z tylu, z bursztynowym rantem.
    k.ring("collar", NECK, (0, .02, 1.505), .066, .022, .010, bones=SHOULDERS, tilt=(12, 0, 0), count=14)
    k.add("gorget", CHEST, wall(k, [(1.470, .152, .138, .020), (1.540, .160, .148, .022), (1.628, .182, .172, .028), (1.644, .185, .175, .028)], 34, 326, 16, .015, 2.2,
                                ink=lambda r, c: r == 2), (RED, AMBER), 38)

    chest = [(1.180, .156, .162, -.004), (1.235, .170, .170, -.004), (1.335, .190, .176, .004), (1.430, .196, .168, .020), (1.492, .170, .144, .034), (1.522, .120, .104, .040)]
    k.add("chest_plate", CHEST, k.hull(chest, 20, 2.5, front=.022), RED, 32)
    on = hull_surface(chest, 2.5, .022)
    folds(k, (RED, DARK, RED), (1.190, 1.140, 1.090))
    core, _ = on(0, 1.275)
    k.add("core_frame", CHEST, k.lathe([(-.028, .056), (.006, .056), (.016, .044), (.008, .036)], 8), DARK, None, core, (92, 0, 0))
    k.add("chest_core", CHEST, k.lathe([(-.012, .034), (.010, .034), (.018, .020), (.020, .006)], 9), GLOW, 40, core, (92, 0, 0))
    # Szewrony wtopione w piers: trzy paski w V na powierzchni kirysu.
    for i, mat in enumerate((SHELL, AMBER, SHELL)):
        z = 1.345 + .034 * i
        for s in (-1, 1):
            ribbon(k, f"chest_chevron_{i}_{s}", CHEST, on, [(0, z), (s * 34, z + .034), (s * 62, z + .062)], .016, .005, mat)
    # Sznury: od prawego naramiennika do srodka piersi, trzy petle o roznym zwisie.
    for i, sag in enumerate((.050, .085, .125)):
        k.hose(f"cord_{i}", CHEST, [(-.165 - .006 * i, -.030, 1.520), (-.150, -.150 - .006 * i, 1.470 - sag * .6), (-.095, -.212 - .006 * i, 1.425 - sag), (-.030, -.214, 1.440 - .012 * i)],
               .0065, AMBER, 5, 4)
    k.add("cord_knot", CHEST, k.lathe([(-.016, .012), (-.010, .020), (.010, .020), (.016, .012)], 8), AMBER, 40, (-.028, -.214, 1.432), (90, 0, 0))
    for i, x in enumerate((-.128, -.140)):
        k.hose(f"aiguillette_{i}", CHEST, [(x, -.165, 1.400), (x - .006, -.188, 1.335), (x - .002, -.186, 1.275 - .020 * i)], [.007, .009, .011], SHELL, 6, 2)
    # Pas z szarfa.
    k.ring("belt", HIPS, (0, 0, 1.034), .060, .016, .014, bones=(HIPS, BELLY), count=16)
    k.on_body("buckle_frame", HIPS, k.block((.104, .018, .076), .014), DARK, (0, 0, 1.034), 0, .024, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.066, .018, .044), .010), AMBER, (0, 0, 1.034), 0, .034, (HIPS, BELLY))
    apron(k, "sash", 26, 50, 1.010, .33, (.160, .158), (.060, .075), lambda u: .04 * u, cols=3, rows=4, stiff=.1, folds=1, depth=.012, mats=(SHELL, AMBER), edges=(False, False))
    apron(k, "coat_back", 122, 238, 1.015, .66, (.152, .150), (.12, .13), None, cols=8, rows=5, stiff=.2, folds=2.5, depth=.020)
    half_cape(k)

    for side, s in SIDES:
        b = limb(side)
        right = side == "R"
        pauldron(k, side, s, (.150, .162, .142) if right else (.128, .140, .118), 3 if right else 2, -72, 64, 34, .015, 62, light=None,
                 names=("shoulder_pad", "shoulder_lame_1", "shoulder_lame_2") if right else ("pad_under", "pad_under_lame"))
        if right:  # szewrony stopnia wtopione w lame naramiennika
            for i, mat in enumerate((AMBER, SHELL, AMBER)):
                r = tuple(q + .004 for q in (.150, .162, .142))
                bm = dome(k, r, (-56 + 15 * i, -49 + 15 * i), (-46, 46), .008, 6, 1)
                k.add(f"pad_stripe_{i}", b["upper_arm"], k.mirror(bm), mat, 40, (s * .205, ARM_Y, 1.445))
        arm(k, side, s, .490, .712, .018, .018, .024, ridge=.014, cop=.052)
        k.ring(f"bracer_band_{side}", b["forearm"], (s * .688, ARM_Y, ARM_Z), .014, .008, .044, (1, 0, 0), AMBER, (b["forearm"],), 14)
        leg(k, side, s, .016, knee=1.12, knee_light=AMBER)
        tasset(k, side, s, -32, 30, 1.012, .200, (.116, .136), .036, tip=.040)
        tasset(k, side, s, 36, 122, 1.012, .215, (.112, .134), .040, name="hip_plate", tip=.040)


def half_cape(k):
    """Peleryna na lewym ramieniu: od szyi przez bark w dol, z faldami; brzeg i dol z bursztynowa lamowka."""
    us = [0, .028, *(i / 10 for i in range(1, 10)), .972, 1]
    cols, rows = len(us) - 1, 8
    a0, a1 = 64, 192
    levels = sorted({*(i / rows for i in range(rows + 1)), .965})
    grid, weights = [], []
    for t in levels:
        row, wrow = [], []
        for u in us:
            a = math.radians(a0 + (a1 - a0) * u)
            side = max(0, math.sin(a))  # nad barkiem material wychodzi szerzej
            back = max(0, -math.cos(a))
            fall = max(0, (t - .16) / .84)
            out = min(1, t / .16)
            rx = .125 + (.245 * out + .055 * fall)
            ry = .120 + (.150 * out + .090 * fall)
            fold = .024 * fall ** .7 * math.cos(math.tau * 2.8 * u + .6) * min(1, 6 * u, 6 * (1 - u))
            x, y = (rx + fold) * math.sin(a), .040 - (ry + fold) * math.cos(a)
            z = 1.560 + .040 * side * out - .020 * out * back - (.98 + .10 * back) * fall
            row.append((x, y, z))
            spine = max(0, min(1, (z - 1.10) / .22))
            leg_ = max(0, min(.5, (.88 - z) / .5)) * back
            wrow.append({CHEST: spine, HIPS: (1 - spine) * (1 - leg_), "DEF-thigh.L": (1 - spine) * leg_})
        grid.append(row)
        weights.append(wrow)
    last = len(levels) - 2
    k._skin_grid("cape_half", grid, weights, (DARK, AMBER), lambda r, c: r == last or c in (0, cols - 1), True)
    k.add("cape_clasp", CHEST, k.lathe([(-.012, .032), (.006, .032), (.014, .020)], 10), AMBER, 40, (.104, -.050, 1.560), (62, 0, 40))
    k.hose("cape_chain", CHEST, [(.104, -.056, 1.556), (.060, -.150, 1.500), (-.020, -.180, 1.480), (-.100, -.140, 1.500), (-.140, -.050, 1.535)], .006, AMBER, 5, 3)


DRESS = {"executor": executor, "shielder": shielder, "ram": ram, "crusher": crusher, "carapace": carapace, "colossus": colossus, "bastion": bastion,
         "security_chief": security_chief}
FINISH = {"executor": executor_blade, "shielder": baton, "carapace": baton, "ram": ram_club, "crusher": crusher_hammer, "colossus": colossus_ram,
          "bastion": carbine, "security_chief": executor_blade}
