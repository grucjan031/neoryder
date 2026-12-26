"""Wrogowie v3 z ladunkami i sprzetem.

Granatnik, Rakietnik, Minerka, Inzynier (Bulwar: bursztyn), Mozdzierzowiec, Znacznik (Orbis: biel i zielen),
Sygnalista (Kurogane: czerwien). Kazdy ma jeden duzy znak na plecach albo glowie i wlasny przedmiot w dloni.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, GREEN, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TORSO,
                       limb)

from .wzorzec import dome

TRUNK = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
YOKE = (NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R")
FRONT = ((0, -.015, 0), (0, 1, .05))
FWD = Vector((0, -1, 0))


# ---------------------------------------------------------------------- narzedzia

def ramp(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def move(bm, loc=(0, 0, 0), rot=(0, 0, 0)):
    rx, ry, rz = map(math.radians, rot)
    bm.transform(Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y")
                 @ Matrix.Rotation(rx, 4, "X"))
    return bm


def frame(p, z, out=(0, -1, 0)):
    """Uklad: os Z bryly wzdluz `z`, jej -Y zwrocone ku `out`."""
    z = Vector(z).normalized()
    y = Vector(out) - z * Vector(out).dot(z)
    y = -y.normalized() if y.length > 1e-4 else z.orthogonal().normalized()
    m = Matrix((y.cross(z), y, z)).transposed().to_4x4()
    m.translation = Vector(p)
    return m


def aim(bm, p, z, out=(0, 0, 1)):
    bm.transform(frame(p, z, out))
    return bm


def sheet(point, nu, nv, thick=.008, edge="", w=.06):
    """Dwustronna powloka z rantem (kaptur, proporzec, tarcza); `edge` z liter l r t b = brzegi w materiale 1."""
    def steps(n, lo, hi):
        s = {i / n for i in range(n + 1)}
        return sorted(s | ({w} if lo else set()) | ({1 - w} if hi else set()))
    us, vs = steps(nu, "l" in edge, "r" in edge), steps(nv, "t" in edge, "b" in edge)
    bm = bmesh.new()
    front = [[bm.verts.new(Vector(point(u, v))) for u in us] for v in vs]
    rows, cols = len(vs) - 1, len(us) - 1
    marks = {}
    for r in range(rows):
        for c in range(cols):
            f = bm.faces.new((front[r][c], front[r][c + 1], front[r + 1][c + 1], front[r + 1][c]))
            f.material_index = marks[r, c] = int(("t" in edge and r == 0) or ("b" in edge and r == rows - 1)
                                                 or ("l" in edge and c == 0) or ("r" in edge and c == cols - 1))
    bm.normal_update()
    back = [[bm.verts.new(v.co - v.normal * thick) for v in row] for row in front]
    for r in range(rows):
        for c in range(cols):
            f = bm.faces.new((back[r][c], back[r + 1][c], back[r + 1][c + 1], back[r][c + 1]))
            f.material_index = marks[r, c]
    border = ([(0, c, 0, c + 1, marks[0, c]) for c in range(cols)]
              + [(rows, c, rows, c + 1, marks[rows - 1, c]) for c in range(cols)]
              + [(r, 0, r + 1, 0, marks[r, 0]) for r in range(rows)]
              + [(r, cols, r + 1, cols, marks[r, cols - 1]) for r in range(rows)])
    for r0, c0, r1, c1, mark in border:
        bm.faces.new((front[r0][c0], front[r1][c1], back[r1][c1], back[r0][c0])).material_index = mark
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loop_band(k, name, bone, x, path, width, thick, mat):
    """Pas w plaszczyznie YZ obiegajacy skrzynie na plecach: `path` [(y, z)] od gory-przodu ku tylowi i w dol."""
    pts = [Vector((x, y, z)) for y, z in path]
    frames = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        frames.append((p, Vector((0, -t.z, t.y)), Vector((1, 0, 0))))
    return k.fix(k._band(frames, width, thick, False, mat, name), bone)


def along(k, guides, t, bones=TORSO):
    """Punkt pasa: (powierzchnia, normalna, styczna) w ulamku `t` dlugosci lamanej `guides`."""
    g = [Vector(p) for p in guides]
    lengths = [(b - a).length for a, b in zip(g, g[1:])]
    left = t * sum(lengths)
    for a, b, d in zip(g, g[1:], lengths):
        if left <= d or b is g[-1]:
            p = a.lerp(b, min(1, left / d))
            hit, n = k.surface(p, bones)
            return hit, n, (b - a).normalized()
        left -= d


def cloth(k, name, x0, x1, top, bottom, front, cols=8, rows=8, mat=DARK, trim=RED, edges="lrb", flare=.0, folds=2.0,
          depth=.012, hem=None, sway=.10):
    """Fartuch / szarfa zwisajaca z pasa na osi ciala; `front` -1 przod, 1 tyl. Skora na biodra, uda i golenie."""
    grid, weights = [], []
    levels = sorted({*(i / rows for i in range(rows + 1)), 1 - .03 / (top - bottom)})
    us = sorted({*(i / cols for i in range(cols + 1)), .07, .93})
    mid, half = (x0 + x1) / 2, (x1 - x0) / 2
    for t in levels:
        row, wrow = [], []
        for u in us:
            x = mid + (2 * u - 1) * (half + flare * t)
            fold = depth * (.2 + .8 * t) * math.cos(math.tau * u * folds + .6)
            y = front * (.152 + sway * t ** 1.2 - .35 * x * x / max(half, .1) + fold)
            z = top - (top - bottom + (hem(u) if hem else 0)) * t
            leg = min(.86, max(0, (.97 - z) / .24))
            shin = leg * .5 * ramp(.56 - z, 0, .28)
            left = ramp(x, -.07, .07)
            row.append((x, y, z))
            wrow.append({HIPS: 1 - leg, "DEF-thigh.L": (leg - shin) * left, "DEF-thigh.R": (leg - shin) * (1 - left),
                         "DEF-shin.L": shin * left, "DEF-shin.R": shin * (1 - left)})
        grid.append(row)
        weights.append(wrow)
    last, side = len(levels) - 2, len(us) - 2

    def ink(r, c):
        return ("b" in edges and r == last) or ("l" in edges and c == 0) or ("r" in edges and c == side)
    return k._skin_grid(name, grid, weights, (mat, trim) if trim else mat, ink if trim else None, True)


def mantle(k, name, front=.28, back=.32, side=.34, top=1.530, neck=(.088, .080), cy=.022, reach=(.215, .165), cols=24,
           rows=4, folds=8, depth=.010, clear=.030, jag=0.0, mat=DARK, trim=RED, start=0.0, hold=0.0):
    """Peleryna dookola szyi: przod i tyl na klatce, boki na ramionach. `jag` = zeby rabka [m]; `start` pomija czesc
    pod wyzsza warstwa; `hold` = o ile slabiej tyl idzie za ramieniem (bez tego zapada sie przy celowaniu)."""
    grid, weights = [], []
    levels = sorted({*(start + (1 - start) * i / rows for i in range(rows + 1)), .90 if trim else 1.0})
    for t in levels:
        row, wrow = [], []
        for c in range(cols + 1):
            a = math.pi * (2 * c / cols - 1)
            sa, ca = math.sin(a), math.cos(a)
            w = ramp(abs(sa), .50, .96)
            wide = reach[0] * (1 - w) + side * w
            deep = reach[1] + (.030 if ca < 0 else 0)
            out = t ** .62
            fold = depth * t * math.cos(a * folds)
            drop = (front if ca > 0 else back) * (1 - w) + .035 * w
            tooth = (jag * (1 if c % 2 else -.25)) * t ** 3
            p = Vector((sa * (neck[0] + (wide - neck[0]) * out + fold + tooth * w),
                        cy + .02 * (1 - ca) * t - ca * (neck[1] + (deep - neck[1]) * out + fold),
                        top - drop * t ** 1.25 - tooth * (1 - w)))
            hit, n = k.surface(p)
            gap = (p - hit).dot(n)
            if gap < clear:
                p = hit + n * clear
            row.append(p)
            arm = .88 * ramp(abs(p.x), .15, .29) * (1 - hold * ramp(p.y, .06, .15))
            wrow.append({CHEST: 1 - arm, f"DEF-upper_arm.{'L' if p.x > 0 else 'R'}": arm})
        grid.append(row)
        weights.append(wrow)
    last = len(levels) - 2
    return k._skin_grid(name, grid, weights, (mat, trim) if trim else mat, (lambda r, c: r == last) if trim else None,
                        True)


def grenade(k, r=.040, sides=8):
    """Granat karbowany, os Z, srodek w zerze -> (korpus, zapalnik z lyzka)."""
    s = r / .040
    body = k.lathe([(z * s, q * s) for z, q in ((-.054, .014), (-.044, .032), (-.021, .041), (-.016, .034),
                    (-.011, .042), (.012, .041), (.017, .033), (.022, .038), (.043, .020))], sides)
    lever = move(k.block((.016 * s, .008 * s, .078 * s), 0), (0, -.034 * s, .026 * s), (-14, 0, 0))
    fuse = k.api.bm_merge(k.lathe([(z * s, q * s) for z, q in ((.038, .017), (.058, .017), (.060, .023), (.072, .019))], 6),
                          lever)
    return body, fuse


def mine(k, r=.15, sides=14):
    """Mina talerzowa, os Z, wierzch na +Z -> (korpus, obrecz, dioda)."""
    s = r / .15
    body = k.lathe([(-.022 * s, .070 * s), (-.022 * s, .128 * s), (-.010 * s, r), (.008 * s, r), (.020 * s, .130 * s),
                    (.020 * s, .072 * s), (.036 * s, .058 * s), (.038 * s, .030 * s)], sides)
    rim = k.lathe([(.016 * s, .116 * s), (.027 * s, .112 * s), (.027 * s, .094 * s), (.016 * s, .088 * s)], sides)
    eye = k.lathe([(.034 * s, .024 * s), (.044 * s, .022 * s), (.050 * s, .010 * s)], 8)
    return body, rim, eye


def boots(k, side, toe=RED, high=.112, facet=12, spike=False, shaft=.052):
    b = limb(side)
    k.ring(f"ankle_{side}", b["shin"], ((.092 if side == "L" else -.092), .035, .132), shaft, .016, .013,
           bones=(b["shin"], b["foot"]), count=10)
    feet = (b["foot"], b["toe"])
    k.shell(f"boot_{side}", feet + ((b["shin"],) if high > .12 else ()), b["foot"], DARK, [((0, 0, high), (0, 0, 1))],
            .010, .010, facet=facet)
    k.shell(f"sole_{side}", feet, b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], .020, .012, facet=16)
    k.shell(f"toe_cap_{side}", feet, b["foot"], toe, [((0, -.065, 0), (0, 1, .4)), ((0, 0, .030), (0, 0, -1))],
            .016, .010, (lambda p, n: Vector((0, -.026 * max(0, -n.y), 0))) if spike else None, facet=13)


def greave(k, side, mat=RED, z0=.150, z1=.462, keel=.012, trim=DARK, lift=.012, groove=.245, wide=.030):
    b = limb(side)
    k.shell(f"shin_plate_{side}", (b["shin"],), b["shin"], mat,
            [((0, wide, 0), (0, 1, 0)), ((0, 0, z0), (0, 0, -1)), ((0, 0, z1), (0, -.25, 1))], lift, .013,
            lambda p, n: Vector((0, -keel * max(0, -n.y) ** 2, 0)), trim, .012,
            [((0, 0, groove), (0, 0, 1))] if groove else (), 12)


def calf(k, side, mat=RED, z0=.165, z1=.420, lift=.010):
    b = limb(side)
    k.shell(f"calf_{side}", (b["shin"],), b["shin"], mat, [((0, .044, 0), (0, -1, 0)), ((0, 0, z0), (0, 0, -1)),
            ((0, 0, z1), (0, .35, 1))], lift, .010, facet=13)


def cuisse(k, side, s, mat=RED, z0=.640, z1=.875, trim=DARK, grooves=(.745,), lift=.012, inner=.040):
    b = limb(side)
    k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], mat,
            [((0, .035, 0), (0, 1, 0)), ((0, 0, z0), (0, 0, -1)), ((0, 0, z1), (0, -.5, 1)),
             ((s * inner, 0, 0), (-s, 0, 0))], lift, .014, None, trim, .012,
            [((0, 0, z), (0, .25, 1)) for z in grooves], 12)


def knee(k, side, s, kind="round", mat=RED, size=1.0):
    """Nakolannik: round (dysk), point (kil), plate (zaokraglony prostokat)."""
    b = limb(side)
    if kind == "round":
        bm = aim(k.lathe([(-.020, .058 * size), (.008, .062 * size), (.022, .050 * size), (.030, .022 * size)], 9),
                 (s * .092, -.075, .540), (0, -1, .10))
    else:
        front, power = (.026, 2) if kind == "point" else (.004, 3.4)
        bm = move(k.hull([(-.066, .026, .018, .012, power), (-.036, .052, .040, 0, power), (.020, .056, .046, 0, power),
                          (.070, .024, .018, .012, power)], 10, front=front), (s * .092, -.050, .540))
        for v in bm.verts:
            v.co.x = s * .092 + (v.co.x - s * .092) * size
    k.add(f"knee_pad_{side}", b["shin"], bm, mat, 35)


def bracer(k, side, s, mat=RED, x0=.500, x1=.705, trim=DARK, lift=.012, thick=.013, shape=None, groove=True):
    b = limb(side)
    k.shell(f"bracer_{side}", (b["forearm"],), b["forearm"], mat,
            [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)), ((0, 0, 1.420), (0, 0, -1))], lift, thick, shape,
            trim, .012, [((s * (x0 + x1) / 2, 0, 0), (1, 0, 0))] if groove else (), 12)


def rerebrace(k, side, s, mat=RED, trim=DARK, x0=.222, x1=.455, lift=.010):
    """Oslona ramienia od tylu i gory (poza T): przy celowaniu ta strona patrzy na zewnatrz."""
    b = limb(side)
    k.shell(f"arm_plate_{side}", (b["upper_arm"],), b["upper_arm"], mat, [((s * x0, 0, 0), (-s, 0, 0)),
            ((s * x1, 0, 0), (s, 0, 0)), ((0, .052, 1.425), (0, -1, -.55))], lift, .012, None, trim, .012, facet=13)


def glove(k, side, mat=RED):
    b = limb(side)
    k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], mat, [((0, 0, 1.438), (0, 0, -1))], .005, .010, facet=14)


def pad(k, name, side, s, radii=(.120, .124, .104), theta=(-52, 40), mat=RED, trim=DARK, loc=(.206, .066, 1.446),
        nu=6, nv=4, phi=62):
    bm = dome(k, radii, theta, (-phi, phi), .013, nu, nv, 1 if trim else None)
    if s < 0:
        k.mirror(bm)
    k.add(name, limb(side)["upper_arm"], bm, (mat, trim) if trim else mat, 40, (s * loc[0], loc[1], loc[2]))


def chest(k, mat=RED, trim=DARK, low=1.225, wide=.150, lift=.016, thick=.016, keel=.028, grooves=(), facet=12,
          high=1.468, bones=TRUNK, name="chest_plate", skin=False, wrap=.015):
    """Kirys; ponizej z = 1,2 tylko `skin=True` (miekki), bo brzuch wychodzi przed sztywna plyte w pozie Idle.
    `wrap` = jak daleko ku plecom siega bok plyty."""
    k.shell(name, bones, CHEST, mat, [((0, wrap, 0), (0, 1, .05)), ((0, 0, low), (0, .25, -1)), ((0, 0, high), (0, .3, 1)),
            ((wide, 0, 1.40), (1, 0, .22)), ((-wide, 0, 1.40), (-1, 0, .22))], lift, thick,
            lambda p, n: Vector((0, -keel * max(0, 1 - abs(p.x) / .15) * max(0, -n.y), 0)), trim, .013, grooves, facet,
            skin=skin)


def belt(k, width=.050, buckle=GLOW, pouches=(), tilt=(0, 0, 0)):
    k.ring("belt", HIPS, (0, 0, 1.030), width, .014, .014, bones=(HIPS, BELLY), count=16, tilt=tilt)
    k.on_body("buckle_frame", HIPS, k.block((.090, .016, .066), .010), DARK, (0, 0, 1.030), 0, .020, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.058, .022, .040), .007), buckle, (0, 0, 1.030), 0, .022, (HIPS, BELLY))
    for i, (angle, size) in enumerate(pouches):
        k.on_body(f"pouch_{i}", HIPS, k.block(size, .010, (.90, .88)), DARK, (0, 0, 1.0), angle, .024, (HIPS, BELLY))


def collar(k, width=.060, thick=.024, mat=DARK, tilt=14):
    k.ring("collar", NECK, (0, .02, 1.507), width, thick, .010, bones=YOKE, tilt=(tilt, 0, 0), mat=mat, count=16)


def held(k, parts, parent, remove=(), muzzle=None):
    """Przedmiot w dloni: `parts` [(nazwa, bm, material, gladkosc, polozenie)] w ukladzie wezla `parent`."""
    objects = bpy.data.objects
    for name in remove:
        if name in objects:
            objects.remove(objects[name], do_unlink=True)
    for name, bm, mat, smooth, loc in parts:
        obj = k._object(name, bm, mat, smooth)
        obj.parent = objects[parent]
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.matrix_basis = Matrix.Translation(Vector(loc))
    if muzzle:
        objects["muzzle"].location = muzzle


def rifle(k, parts, muzzle):
    held(k, parts, "rifle", ("rifle_body", "rifle_light_-1", "rifle_light_1"), muzzle)


def barrel(k, profile, sides=12, x=0.0, z=0.0):
    """Bryla obrotowa wzdluz lufy: [(odleglosc do przodu, r)] w ukladzie broni strzelca (lufa na -Y)."""
    return aim(k.lathe(profile, sides), (x, 0, z), (0, -1, 0))


def tool(k, profile, sides=10, y=0.0):
    """To samo w ukladzie dloni wsparcia (przod na -Z, gora na -Y)."""
    return aim(k.lathe(profile, sides), (0, y, 0), (0, 0, -1), (0, -1, 0))


# ---------------------------------------------------------------------- Granatnik (Bulwar)

def grenadier(k):
    merge = k.api.bm_merge
    # Kask z szerokim okapem na kominiarce, okragle gogle i maska z puszka filtra z jednej strony.
    k.add("hood_cloth", HEAD, k.hull([(1.560, .072, .086, .014), (1.605, .094, .112, .006), (1.680, .104, .126, .002),
                                      (1.750, .106, .128, .002)], 12, 2.2), DARK, 45)
    hat = k.hull([(-.012, .170, .190, 0), (-.003, .178, .198, 0), (.030, .130, .150, .002), (.072, .122, .142, .004),
                  (.112, .094, .112, .008), (.134, .048, .060, .012)], 18)
    for v in hat.verts:
        v.co.z -= .030 * max(0, abs(v.co.x) - .10) / .08
    k.add("helmet", HEAD, hat, RED, 35, (0, 0, 1.722), (-5, 0, 0))
    k.visor("helmet_band", HEAD, 1.764, .127, .147, .003, .020, 356, .006, DARK, count=14)
    k.visor("helmet_mark", HEAD, 1.790, .122, .142, .004, .040, 20, .007, AMBER, count=2)
    eyes = [((x, -.112, 1.684), (x * 6, -1, 0)) for x in (-.044, .044)]
    k.add("goggles", HEAD, merge(*(aim(k.lathe([(-.03, .037), (.008, .039), (.014, .031)], 10), p, d) for p, d in eyes)),
          DARK, 40)
    k.add("visor", HEAD, merge(*(aim(k.lathe([(.010, .028), (.019, .026), (.025, .012)], 10), p, d) for p, d in eyes)),
          GLOW, 40)
    k.add("jaw_guard", HEAD, aim(k.lathe([(-.02, .062), (.022, .058), (.044, .042), (.050, .020)], 10),
                                 (0, -.105, 1.622), (0, -1, -.22)), RED, 40)
    k.add("filter", HEAD, aim(k.lathe([(0, .024), (.014, .024), (.016, .036), (.030, .036), (.034, .032), (.040, .036),
                                       (.066, .036), (.070, .026)], 10), (-.030, -.135, 1.610), (-.80, -.55, -.22)), DARK, 40)
    collar(k, .070, .032)

    # Pikowana kamizelka i bandolier: granaty leza w poprzek pasa jak naboje.
    chest(k, low=1.120, lift=.014, thick=.020, keel=.010, wide=.158, facet=10, bones=(*TRUNK, BELLY), skin=True, wrap=.085,
          grooves=[((0, 0, z), (0, 0, 1)) for z in (1.205, 1.295, 1.385)] + [((0, 0, 0), (1, 0, 0))])
    path = [(.118, -.03, 1.505), (.055, -.20, 1.390), (-.055, -.20, 1.235), (-.150, -.09, 1.105)]
    k.strap("bandolier", CHEST, path, .070, .012, .030, DARK, TORSO)
    fuses = []
    for i in range(5):
        p, n, t = along(k, path, .13 + .20 * i)
        body, fuse = grenade(k, .039)
        m = frame(p + n * .074, n.cross(t) * (1 if n.cross(t).z > 0 else -1), n)
        body.transform(m)
        fuse.transform(m)
        fuses.append(fuse)
        k.add(f"chest_grenade_R{i}", CHEST, body, RED, 50)
    k.add("chest_fuses", CHEST, merge(*fuses), AMBER)
    k.strap("harness", CHEST, [(-.105, .02, 1.510), (-.112, -.12, 1.450), (-.120, -.20, 1.340), (-.135, -.12, 1.240)],
            .044, .010, .032, DARK, TORSO)
    k.add("harness_clip", CHEST, aim(k.block((.056, .050, .016), .005), *(lambda q, n: (q + n * .046, n))(
        *k.surface((-.116, -.2, 1.375), TORSO))), AMBER)
    belt(k, .060, AMBER)
    fuses = []
    for i, angle in enumerate((-32, -62, -96, 32, 62, 96)):
        a = math.radians(angle)
        out = Vector((math.sin(a), -math.cos(a), 0))
        hit, _ = k.ray((0, 0, .990), out, (HIPS, BELLY))
        body, fuse = grenade(k, .042)
        m = frame(hit + out * .072 + Vector((0, 0, -.012)), (0, 0, 1), out)
        body.transform(m)
        fuse.transform(m)
        fuses.append(fuse)
        k.add(f"belt_grenade_{i}", HIPS, body, RED, 50)
    k.add("belt_fuses", HIPS, merge(*fuses), AMBER)
    for side, s in SIDES:
        k.coat(f"skirt_front_{side}", side, 6, 84, 1.035, .235, (.168, .154), (.052, .050), 1.0, .004, cols=5, rows=3,
               mat=RED, trim=DARK, stiff=.5)
        k.coat(f"skirt_back_{side}", side, 96, 176, 1.035, .250, (.168, .154), (.052, .055), 1.0, .004, cols=5, rows=3,
               mat=RED, trim=DARK, stiff=.5)

    # Plecak-skrzynia: zaokraglony korpus, wypukla klapa, dwa pasy i zrolowany koc szerszy od barkow.
    y = .246
    k.add("pack", CHEST, k.hull([(1.050, .150, .075, 0, 5), (1.070, .186, .100, 0, 5), (1.250, .196, .106, 0, 5),
                                 (1.415, .190, .102, 0, 5)], 20), DARK, 40, (0, y, 0))
    k.add("pack_lid", CHEST, k.hull([(1.396, .196, .108, 0, 5), (1.404, .206, .117, 0, 5), (1.446, .206, .117, 0, 5),
                                     (1.476, .180, .094, 0, 4), (1.486, .120, .050, 0, 3)], 20), RED, 40, (0, y, 0))
    for i, x in enumerate((-.105, .105)):
        loop_band(k, f"pack_strap_{i}", CHEST, x, [(.165, 1.478), (.250, 1.484), (.335, 1.474), (.366, 1.444),
                  (.366, 1.402), (.356, 1.370), (.354, 1.200), (.350, 1.080), (.318, 1.046), (.200, 1.044)], .034, .008,
                  AMBER)
        k.add(f"pack_buckle_{i}", CHEST, k.block((.054, .018, .044), .006), DARK, loc=(x, .366, 1.330))
    for i, x in enumerate((-.232, .232)):
        k.add(f"canister_{i}", CHEST, k.lathe([(-.115, .030), (-.108, .046), (-.070, .046), (-.066, .041), (.066, .041),
                                               (.070, .046), (.108, .046), (.116, .024)], 10), RED, 40, (x, y, 1.215))
    roll = k.lathe([(-.330, .010), (-.338, .026), (-.324, .033), (-.338, .050), (-.332, .068), (-.310, .075), (-.150, .071),
                    (-.135, .062), (-.105, .062), (-.090, .071), (.0, .077), (.090, .071), (.105, .062), (.135, .062),
                    (.150, .071), (.310, .075), (.332, .068), (.338, .050), (.324, .033), (.338, .026), (.330, .010)], 9)
    move(roll, rot=(0, 90, 0))
    for v in roll.verts:
        v.co.z -= .055 * (abs(v.co.x) / .33) ** 2.4
        v.co.y -= .030 * (abs(v.co.x) / .33) ** 2
    k.add("blanket", CHEST, roll, DARK, 50, (0, y - .006, 1.552))
    for i, x in enumerate((-.120, .120)):
        k.add(f"blanket_strap_{i}", CHEST, move(k.lathe([(-.013, .060), (-.013, .073), (.013, .073), (.013, .060)], 10),
                                                (x, y - .008, 1.548), (0, 90, 0)), AMBER, 40)

    for side, s in SIDES:
        b = limb(side)
        pad(k, f"shoulder_pad_{side}", side, s, (.128, .132, .112), (-50, 34))
        pad(k, f"shoulder_lame_{side}", side, s, (.138, .140, .118), (0, 62), DARK, None, (.216, .066, 1.440), 6, 3)
        rerebrace(k, side, s, trim=None)
        bracer(k, side, s, lift=.016)
        k.ring(f"cuff_{side}", b["forearm"], (s * .716, .066, 1.441), .040, .016, .010, (1, 0, 0), bones=(b["forearm"],),
               count=10)
        cuisse(k, side, s, z1=.800, grooves=(.695, .750), lift=.018)
        knee(k, side, s, "round", size=1.10)
        greave(k, side, lift=.018, keel=.006, groove=.300)
        calf(k, side, RED, .165, .330, .014)
        boots(k, side)


def grenadier_hand(k, rig, root):
    body, fuse = grenade(k, .062, 10)
    move(body, (0, -.078, .016))
    move(fuse, (0, -.078, .016))
    ring = [(.026 * math.cos(a), 0, .026 * math.sin(a)) for a in (i * math.tau / 8 for i in range(9))]
    pin = move(k.tube(ring, .0045, 5, 2), (.050, -.078, .098))
    rifle(k, [("rifle_body", body, RED, 50, (0, 0, 0)), ("rifle_hot", k.api.bm_merge(fuse, pin), AMBER, 40, (0, 0, 0)),
              ("rifle_band", k.lathe([(-.008, .058), (-.008, .069), (.008, .069), (.008, .058)], 10), DARK, 40,
               (0, -.078, .016))], (0, -.12, .05))


# ---------------------------------------------------------------------- Rakietnik (Bulwar)

def rocket(k, sides=10):
    """Rakieta wzdluz +Z od dna: (korpus, obrecze, glowica)."""
    body = k.lathe([(0, .030), (.03, .050), (.60, .050), (.605, .044), (.64, .044)], sides)
    band = k.lathe([(.510, .040), (.510, .0535), (.550, .0535), (.550, .040)], sides)
    nose = k.lathe([(.635, .050), (.655, .058), (.700, .056), (.760, .042), (.815, .020), (.835, .005)], sides)
    return body, band, nose


def rocketeer(k):
    merge = k.api.bm_merge
    # Helm obslugi wyrzutni: plaskawa czasza, szeroka szyba w grubej ramie, wielkie nauszniki.
    k.add("helmet", HEAD, k.hull([(1.578, .086, .100, .010, 2.4), (1.605, .112, .130, .004, 2.8), (1.690, .121, .142, .002, 3),
                                  (1.768, .119, .140, .004, 3), (1.814, .100, .120, .010, 2.8), (1.832, .066, .084, .014, 2.4)],
                                 18), RED, 40)
    k.visor("visor_frame", HEAD, 1.702, .121, .142, .002, .082, 152, .018, DARK, 3)
    k.visor("visor", HEAD, 1.704, .121, .142, .002, .040, 126, .025, GLOW, 3)
    k.visor("jaw_guard", HEAD, 1.622, .114, .133, .004, .050, 110, .016, RED, 2.8, droop=-.012)
    k.add("helmet_ridge", HEAD, k.fin([(-.125, 1.782), (-.100, 1.826), (-.020, 1.856), (.080, 1.842), (.138, 1.780),
                                       (.060, 1.800), (-.040, 1.806)], .040, .7), AMBER)
    for s in (-1, 1):
        k.add(f"ear_{s}", HEAD, aim(k.lathe([(-.02, .050), (.020, .054), (.034, .046), (.036, .024), (.030, .020)], 10),
                                    (s * .118, .012, 1.688), (s, 0, .06)), DARK, 40)
    collar(k)

    # Kirys z poziomym podzialem, bursztynowy pas nad brzuchem, ukosna szelka kolczanu.
    chest(k, grooves=[((0, 0, 1.345), (0, .1, 1))], keel=.034, wrap=.065)
    k.strap("chest_band", CHEST, [(-.135, -.10, 1.262), (-.07, -.2, 1.255), (0, -.2, 1.250), (.07, -.2, 1.255),
                                  (.135, -.10, 1.262)], .020, .008, .040, AMBER, TRUNK)
    k.strap("quiver_strap", CHEST, [(.112, .03, 1.515), (.105, -.12, 1.455), (.02, -.2, 1.330), (-.10, -.2, 1.190),
                                    (-.150, -.06, 1.110)], .042, .010, .046, DARK, TORSO)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, RED, [((0, .03, 0), (0, 1, 0)), ((0, 0, 1.080), (0, 0, -1)),
            ((0, 0, 1.190), (0, 0, 1)), ((.105, 0, 0), (1, 0, 0)), ((-.105, 0, 0), (-1, 0, 0))], .012, .013, None, None,
            grooves=[((0, 0, 1.135), (0, 0, 1))], facet=11)
    belt(k, .050, GLOW, ((-122, (.066, .044, .080)), (68, (.060, .042, .086)), (100, (.060, .042, .086))))

    # Kolczan i wachlarz trzech rakiet: czubki wystaja nad helm.
    k.add("pack", CHEST, k.hull([(1.030, .092, .058, 0, 4), (1.050, .110, .070, 0, 4), (1.345, .182, .078, 0, 4),
                                 (1.365, .192, .086, 0, 4), (1.392, .192, .086, 0, 4), (1.394, .176, .070, 0, 4),
                                 (1.350, .166, .062, 0, 4)], 18), DARK, 40, (0, .236, 0))
    for i, (z, rx) in enumerate(((1.110, .128), (1.275, .166))):
        k.add(f"quiver_band_{i}", CHEST, k.hull([(z - .018, rx - .003, .076, 0, 4), (z - .014, rx + .008, .086, 0, 4),
              (z + .014, rx + .014, .087, 0, 4), (z + .018, rx + .004, .077, 0, 4)], 18), RED, 40, (0, .236, 0))
    for label, angle, up in (("L", 17, 0), ("R", -17, 0), ("C", 0, .10)):
        a = math.radians(angle)
        d = Vector((math.sin(a), .05, math.cos(a)))
        m = frame(Vector((0, .232, 1.020)) + d * (.04 + up) + Vector((math.sin(a) * .06, 0, 0)), d)
        for part, bm, mat in zip(("rocket", "rocket_band", "rocket_nose"), rocket(k), (DARK, AMBER, RED)):
            bm.transform(m)
            k.add(f"{part}_{label}", CHEST, bm, mat, 40)

    # Prawe ramie: wielki naramiennik pod wyrzutnie z kolnierzem przeciw gazom; lewe lekkie, z opaska.
    pad(k, "pauldron_R", "R", -1, (.168, .160, .128), (-46, 50), RED, DARK, (.214, .066, 1.440), 7, 5, 66)
    k.add("pauldron_mark", limb("R")["upper_arm"], sheet(lambda u, v: (
        -.214 - .171 * math.sin(math.radians(2 + 20 * v)), .066 + .163 * (.62 * u - .31),
        1.440 + .131 * math.cos(math.radians(2 + 20 * v)) * math.sqrt(1 - (.62 * u - .31) ** 2) + .003), 4, 1, .008), AMBER)
    for i in (0, 1):
        pad(k, f"pauldron_lame_{i}", "R", -1, (.158 - .012 * i, .150 - .012 * i, .124 - .010 * i), (40, 66), RED, DARK,
            (.250 + .052 * i, .066, 1.440), 6, 2)

    def guard(u, v):
        a = math.radians(-70 + 150 * u)
        r = .150 + .030 * v
        return -.030 - r * math.cos(a) * .92, .050 + r * math.sin(a) * 1.05, 1.500 + (.125 - .05 * (2 * u - 1) ** 2) * v
    k.add("neck_guard", CHEST, sheet(guard, 7, 2, .012, "t", .16), (RED, AMBER), 40)
    pad(k, "shoulder_pad_L", "L", 1, (.116, .118, .098), (-48, 44))
    arm = limb("L")["upper_arm"]
    k.ring("armband", arm, (.352, .066, 1.441), .036, .008, .006, (1, 0, 0), AMBER, (arm,), 12)

    for side, s in SIDES:
        k.coat(f"skirt_{side}", side, 92, 178, 1.035, .43, (.166, .152), (.07, .10), 1.2, .012, lambda u: .05 * u,
               cols=6, rows=5, stiff=.25)
        if side == "R":
            rerebrace(k, side, s, trim=None)
        bracer(k, side, s, shape=lambda p, n: .010 * max(0, n.z))
        glove(k, side)

        def tasset(u, v, s=s):
            a = math.radians(-20 + 86 * u) * s
            out = .118 + .026 * v
            return s * .072 + out * math.sin(a), -.008 - (.130 + .026 * v) * math.cos(a), 1.012 - .200 * v
        k.add(f"tasset_{side}", limb(side)["thigh"], k.patch(tasset, 5, 4, .014, 1), (RED, DARK), 30)
        cuisse(k, side, s, z1=.800, grooves=())
        knee(k, side, s, "plate")
        greave(k, side, keel=.016)
        calf(k, side)
        boots(k, side)


def rocketeer_hand(k, rig, root):
    merge, z = k.api.bm_merge, .13
    tube = barrel(k, [(-.40, .040), (-.545, .098), (-.555, .112), (-.545, .118), (-.40, .080), (-.36, .074), (-.02, .074),
                      (0, .084), (.05, .084), (.07, .074), (.56, .074), (.58, .092), (.76, .092), (.785, .104), (.845, .104),
                      (.86, .090), (.86, .072), (.74, .064)], 12, z=z)
    grip = merge(move(k.block((.040, .060, .130), .010, (1.0, 1.1)), (0, .010, .012), (12, 0, 0)),
                 move(k.block((.038, .046, .120), .010), (0, -.290, .012), (-8, 0, 0)),
                 k.block((.020, .090, .014), .004))
    sight = merge(move(k.block((.050, .150, .060), .010), (.092, -.200, z + .058)),
                  barrel(k, [(.265, .024), (.300, .030), (.345, .030), (.348, .022)], 8, .096, z + .066),
                  move(k.block((.018, .040, .060), .004), (0, -.640, z + .100)))
    shield = barrel(k, [(.105, .078), (.118, .150), (.128, .172), (.140, .170), (.134, .146), (.150, .078)], 12, z=z)
    rifle(k, [("rifle_body", tube, RED, 40, (0, 0, 0)), ("rifle_grip", merge(grip, sight), DARK, 40, (0, 0, 0)),
              ("rifle_shield", shield, RED, 40, (0, 0, 0)),
              ("rifle_band", merge(*(barrel(k, [(a, .070), (a, .0795), (a + .034, .0795), (a + .034, .070)], 12, z=z)
                                     for a in (.42, .49))), AMBER, 40, (0, 0, 0)),
              ("rifle_hot", merge(barrel(k, [(.74, .056), (.80, .050), (.86, .026), (.885, .006)], 10, z=z),
                                  barrel(k, [(.340, .020), (.352, .018)], 8, .096, z + .066)), GLOW, 40, (0, 0, 0))],
          (0, -.86, .13))


# ---------------------------------------------------------------------- Mozdzierzowiec (Orbis)

def bomb(k):
    """Granat mozdzierzowy, glowica w dol osi Z -> (korpus, brzechwy, obrecz)."""
    body = k.lathe([(-.105, .006), (-.088, .022), (-.050, .037), (-.012, .038), (.030, .024), (.052, .013), (.066, .013)], 8)
    fins = [move(k.block((.056, .006, .046), 0), (0, 0, .078), (0, 0, a)) for a in (0, 90)]
    fins.append(k.lathe([(.082, .026), (.082, .030), (.098, .030), (.098, .026)], 8))
    band = k.lathe([(-.040, .030), (-.040, .0405), (-.024, .0405), (-.024, .030)], 8)
    parts = body, k.api.bm_merge(*fins), band
    for bm in parts:
        bm.transform(Matrix.Scale(1.18, 4))
    return parts


def mortarman(k):
    merge = k.api.bm_merge
    # Gladki helm z biala brwia, jedno oko to soczewka dalmierza, z drugiej strony antena.
    k.add("helmet", HEAD, k.hull([(1.578, .080, .096, .012), (1.606, .104, .124, .006), (1.682, .113, .138, .002),
                                  (1.756, .110, .136, .006), (1.814, .086, .110, .014), (1.846, .044, .060, .022)], 18, 2.2,
                                 front=.012), RED, 42)
    k.visor("brow", HEAD, 1.746, .111, .137, .005, .044, 150, .014, SHELL, 2.2, .012, droop=.020)
    k.visor("visor_frame", HEAD, 1.694, .113, .138, .002, .050, 136, .010, DARK, 2.2, .012)
    k.visor("visor", HEAD, 1.694, .113, .138, .002, .018, 112, .015, GLOW, 2.2, .012)
    k.visor("jaw_guard", HEAD, 1.622, .106, .127, .005, .056, 112, .015, DARK, 2.2, .012, droop=-.014)
    k.add("lens", HEAD, aim(k.lathe([(-.03, .036), (.024, .036), (.028, .043), (.066, .043), (.070, .034)], 10),
                            (.050, -.128, 1.700), (.12, -1, 0)), DARK, 40)
    k.add("lens_glow", HEAD, aim(k.lathe([(.060, .032), (.076, .030), (.083, .012)], 10), (.050, -.128, 1.700),
                                 (.12, -1, 0)), GREEN, 40)
    k.add("ear_pod", HEAD, aim(k.lathe([(-.02, .040), (.016, .040), (.028, .028)], 8), (-.110, .020, 1.700), (-1, 0, .1)),
          SHELL, 40)
    tip = Vector((-.170, .130, 2.120))
    k.hose("helmet_antenna", HEAD, [(-.126, .025, 1.705), (-.140, .055, 1.860), tip], [.011, .008, .004], DARK, 6)
    k.add("helmet_antenna_tip", HEAD, k.lathe([(-.022, .004), (-.012, .013), (.012, .013), (.024, .003)], 8), GREEN, loc=tip)
    collar(k)

    chest(k, keel=.024, low=1.215, trim=SHELL, grooves=[((0, 0, 1.330), (0, 0, 1))])
    k.strap("chest_stripe", CHEST, [(.075, -.2, 1.255), (.082, -.2, 1.335), (.092, -.18, 1.425)], .016, .007, .034, GREEN,
            TRUNK)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, RED, [((0, .03, 0), (0, 1, 0)), ((0, 0, 1.085), (0, 0, -1)),
            ((0, 0, 1.180), (0, 0, 1)), ((.100, 0, 0), (1, 0, 0)), ((-.100, 0, 0), (-1, 0, 0))], .012, .012, None, None,
            facet=11)
    for s in (-1, 1):
        k.strap(f"harness_{s}", CHEST, [(s * .100, .11, 1.460), (s * .105, .0, 1.525), (s * .108, -.12, 1.455),
                                        (s * .125, -.12, 1.340), (s * .150, -.03, 1.250)], .040, .012, .034, DARK, TRUNK)
    belt(k, .048, GLOW, ((-66, (.090, .046, .100)), (-104, (.060, .042, .080)), (112, (.060, .042, .080))))

    k.shell("back_plate", TRUNK, CHEST, RED, [((0, .020, 0), (0, -1, 0)), ((0, 0, 1.240), (0, 0, -1)), ((0, 0, 1.485), (0, 0, 1)),
            ((.145, 0, 1.4), (1, 0, .2)), ((-.145, 0, 1.4), (-1, 0, .2))], .012, .013, None, SHELL, .013, facet=13)
    # Plyta oporowa plasko na ledzwiach, lufa za lewym barkiem, zlozony dwojnog w litere A.
    k.add("base_plate", CHEST, aim(k.lathe([(-.012, .120), (-.006, .172), (.008, .178), (.020, .166), (.026, .070),
                                            (.046, .056), (.050, .030)], 8), (0, .172, 1.150), (0, 1, -.10)), RED, 30)
    k.add("base_ring", CHEST, aim(k.lathe([(.012, .098), (.034, .104), (.034, .128), (.012, .136)], 8), (0, .172, 1.150),
                                  (0, 1, -.10)), DARK, 30)
    for side, s in SIDES:  # krotki fartuch z lam: biodra nie sa golym kombinezonem
        k.coat(f"fauld_{side}", side, 12, 176, 1.020, .125, (.166, .152), (.030, .030), 1, 0, lambda u: .035 * math.sin(math.pi * u),
               RED, DARK, cols=7, rows=2, stiff=.9)
    foot, d = Vector((.020, .256, 1.075)), Vector((.098, .035, 1)).normalized()
    k.add("tube_breech", CHEST, aim(k.lathe([(-.070, .018), (-.060, .044), (-.010, .066), (.060, .070), (.075, .060)], 12),
                                    foot, d), DARK, 40)
    k.add("tube", CHEST, aim(k.lathe([(.050, .050), (.060, .058), (.500, .056), (.505, .068), (.560, .068), (.565, .056),
          (1.120, .055), (1.135, .068), (1.225, .074), (1.250, .068), (1.250, .048), (1.150, .046)], 12), foot, d), SHELL, 40)
    for i, at in enumerate((.220, .860)):
        k.add(f"tube_ring_{i}", CHEST, aim(k.lathe([(at, .050), (at, .064), (at + .026, .064), (at + .026, .050)], 12), foot,
                                           d), GREEN, 40)
    top = foot + d * .530
    legs, shoes = [], []
    for s in (-1, 1):
        a, b = top + Vector((s * .066, .020, 0)), Vector((s * .205, .262, 1.020))
        legs += [k.tube([a, a.lerp(b, .55)], .017, 7, 1), k.tube([a.lerp(b, .5), b], .011, 6, 1)]
        shoes.append(aim(k.lathe([(-.020, .030), (-.006, .034), (.010, .016)], 8), b, a - b))
    legs.append(k.tube([top.lerp(Vector((-.205, .262, 1.02)), .52), top.lerp(Vector((.205, .262, 1.02)), .52)], .009, 6, 1))
    k.add("bipod", CHEST, merge(*legs), DARK, 60)
    k.add("bipod_feet", CHEST, merge(*shoes), RED, 40)
    k.add("tube_clamp", CHEST, aim(k.block((.170, .110, .046), .012), top, d, (0, 1, 0)), DARK)
    k.add("cradle", CHEST, k.hull([(1.300, .085, .030, 0, 4), (1.320, .105, .044, 0, 4), (1.430, .100, .044, 0, 4),
                                   (1.450, .070, .028, 0, 4)], 14), DARK, 40, (.030, .175, 0))

    for side, s in SIDES:
        b = limb(side)
        pad(k, f"shoulder_pad_{side}", side, s, (.118, .124, .098), (-44, 40), SHELL, DARK)
        rerebrace(k, side, s)
        bracer(k, side, s)
        glove(k, side)
        cuisse(k, side, s, grooves=(.760,))
        # Pociski na udach: po dwa w obejmie, glowica w dol.
        bodies, fins, bands = [], [], []
        for y in (-.030, .052):
            hit, n = k.surface((s * .26, y, .765), (b["thigh"],))
            for group, bm in zip((bodies, fins, bands), bomb(k)):
                group.append(move(bm, (s * (abs(hit.x) + .074), y * 1.15, .775)))
        k.add(f"bombs_{side}", b["thigh"], merge(*bodies), RED, 45)
        k.add(f"bomb_fins_{side}", b["thigh"], merge(*fins), SHELL)
        k.add(f"bomb_bands_{side}", b["thigh"], merge(*bands), GREEN)
        k.ring(f"bomb_strap_{side}", b["thigh"], (s * .092, .010, .800), .034, .012, .010, bones=(b["thigh"],), count=12)
        knee(k, side, s, "plate", SHELL)
        greave(k, side, keel=.010)
        calf(k, side)
        boots(k, side)


def mortarman_hand(k, rig, root):
    merge = k.api.bm_merge
    # Dalmierz: korpus lornetki, dwa obiektywy roznej wielkosci, daszek ekranu i raczka w piesci.
    body = merge(move(k.hull([(-.045, .062, .058, 0, 4), (-.036, .072, .068, 0, 4), (.036, .072, .068, 0, 4),
                              (.045, .060, .056, 0, 4)], 14), (0, -.105, .066)),
                 barrel(k, [(.150, .032), (.176, .032), (.180, .038), (.212, .038), (.214, .031)], 10, -.032, .066),
                 barrel(k, [(.150, .024), (.190, .024), (.194, .028), (.206, .028), (.208, .022)], 10, .038, .066),
                 move(k.block((.036, .050, .120), .010), (0, -.030, -.020), (10, 0, 0)))
    lens = merge(barrel(k, [(.206, .030), (.217, .028), (.222, .012)], 10, -.032, .066),
                 barrel(k, [(.202, .021), (.211, .019), (.215, .008)], 10, .038, .066))
    hood = merge(move(k.hull([(.022, .072, .068, 0, 4), (.030, .080, .076, 0, 4), (.046, .078, .074, 0, 4),
                              (.058, .058, .054, 0, 4)], 14), (0, -.105, .066)),
                 move(k.block((.030, .040, .034), .008), (.030, -.120, .130)))
    rifle(k, [("rifle_body", body, DARK, 40, (0, 0, 0)), ("rifle_screen", lens, GREEN, 40, (0, 0, 0)),
              ("rifle_hood", hood, SHELL, 40, (0, 0, 0))], (0, -.20, .05))


# ---------------------------------------------------------------------- Minerka (Bulwar)

def raincoat_hood(k, name, mat, trim, rx=.128, rz=.150, low=.200, cz=1.692, y0=-.112, y1=.172, peak=.030, bone=HEAD,
                  spread=136):
    """Kaptur: luk od szczeki przez czubek do szczeki, domkniety z tylu."""
    def point(u, v):
        a = math.radians((2 * u - 1) * spread)
        s = math.sqrt(max(.02, 1 - max(0, (v - .30) / .70) ** 2.2))
        ca = math.cos(a)
        y = y0 + (y1 - y0) * v - peak * max(0, ca) * (1 - v) + .020 * max(0, -ca) * (1 - v)
        return rx * s * math.sin(a), y, cz + (rz if ca > 0 else low * .80) * (s if ca > 0 else .35 + .65 * s) * ca
    k.add(name, bone, sheet(point, 12, 5, .011, "t", .10), (mat, trim), 55)


def minelayer(k):
    merge = k.api.bm_merge
    # Kaptur przeciwdeszczowy, a w nim wypukla szyba saperska z waska szczelina swiatla.
    k.add("mask", HEAD, k.hull([(1.560, .066, .084, .010), (1.605, .088, .112, .002), (1.690, .098, .126, 0),
                                (1.770, .092, .118, .004)], 12, 2.4), DARK, 45)
    k.visor("blast_visor", HEAD, 1.664, .098, .126, 0, .134, 128, .022, DARK, 2.4, count=10)
    k.visor("visor_rim", HEAD, 1.612, .098, .126, 0, .018, 118, .030, RED, 2.4, count=10)
    k.visor("visor", HEAD, 1.690, .098, .126, 0, .036, 104, .030, GLOW, 2.4, count=10)
    raincoat_hood(k, "cap", RED, AMBER)
    collar(k, .062, .020)

    # Peleryna z lamowka i dlugi plaszcz: spod niej widac tylko kirys.
    chest(k, mat=DARK, trim=None, low=1.20, facet=14, keel=.0, lift=.008, thick=.010)
    mantle(k, "poncho", .255, .240, .335, cols=22, rows=4, folds=6, depth=.012, mat=RED, trim=AMBER)
    k.add("poncho_clasp", CHEST, aim(k.lathe([(-.01, .026), (.010, .026), (.018, .014)], 8), (0, -.128, 1.462),
                                     (0, -1, .35)), DARK, 40)
    belt(k, .050, AMBER)
    for side, s in SIDES:
        k.coat(f"coat_front_{side}", side, 12, 92, 1.035, .60, (.170, .156), (.115, .085), 1.7, .020, lambda u: -.10 * u,
               RED, DARK, cols=8, rows=6, seed=2 + s)
        k.coat(f"coat_back_{side}", side, 92, 179, 1.035, .66, (.170, .156), (.125, .125), 1.8, .022, None, RED, DARK,
               cols=8, rows=6, seed=5 + s)

    # Stojak: cztery miny rozstawione w wachlarz jak talerze na suszarce.
    pivot, y = Vector((0, .300, 1.250)), .300
    discs, rims, eyes = [], [], []
    for i, angle in enumerate((-50, -17, 17, 50)):
        a = math.radians(angle)
        up, side = Vector((math.sin(a), 0, math.cos(a))), 1 if angle > 0 else -1
        m = frame(pivot + up * .325, Vector((math.cos(a), 0, -math.sin(a))) * side)
        body, rim, eye = mine(k, .152)
        for group, bm in zip((discs, rims, eyes), (body, rim, eye)):
            bm.transform(m)
            group.append(bm)
        k.add(f"back_mine_{i}", CHEST, body, RED, 40)
    k.add("back_mine_rims", CHEST, merge(*rims), AMBER, 40)
    k.add("back_mine_eyes", CHEST, merge(*eyes), GLOW, 40)
    k.add("rack", CHEST, k.hull([(1.130, .110, .066, 0, 5), (1.150, .134, .084, 0, 5), (1.300, .150, .090, 0, 5),
                                 (1.325, .128, .070, 0, 5)], 16), DARK, 40, (0, .245, 0))
    # Piasta za karkiem i po jednym uchwycie na mine: krazki stoja w szczekach, nie w powietrzu.
    clamps = [aim(k.lathe([(-.110, .040), (-.100, .078), (.070, .084), (.095, .060), (.100, .030)], 10), pivot, (0, 1, 0))]
    for angle in (-50, -17, 17, 50):
        a = math.radians(angle)
        up = Vector((math.sin(a), 0, math.cos(a)))
        for part in (k.tube([(0, 0, .050), (0, 0, .200)], .020, 6, 1),
                     move(k.hull([(-.024, .018, .046, 0, 4), (.012, .034, .066, 0, 4), (.026, .030, .060, 0, 4)], 8), (0, 0, .205))):
            part.transform(frame(pivot, up))
            clamps.append(part)
    k.add("rack_hub", CHEST, merge(*clamps), DARK, 40)

    # Mina na kazdym biodrze i ladownice z malymi krazkami.
    for side, s in SIDES:
        b = limb(side)
        hit, _ = k.ray((0, .02, 1.000), (s, .10, 0), (HIPS, BELLY))
        body, rim, eye = mine(k, .094, 12)
        m = frame(hit + Vector((s * .056, .010, -.006)), (s, .10, .10))
        for bm in (body, rim, eye):
            bm.transform(m)
        k.add(f"hip_mine_{side}", HIPS, body, RED, 40)
        k.add(f"hip_mine_rim_{side}", HIPS, rim, AMBER, 40)
        k.add(f"hip_mine_eye_{side}", HIPS, eye, GLOW, 40)
        crate = k.hull([(-.050, .036, .024, 0, 4), (-.042, .046, .032, 0, 4), (.030, .048, .034, 0, 4),
                        (.044, .040, .026, 0, 4)], 12)
        k.on_body(f"belt_crate_{side}", HIPS, crate, DARK, (0, 0, 1.010), s * 44, .030, (HIPS, BELLY), 40)
        lids = merge(*(move(k.lathe([(-.009, .030), (-.004, .036), (.004, .036), (.009, .030)], 10), (0, dy, .040),
                            (90, 0, 0)) for dy in (-.014, .012)))
        for v in lids.verts:  # srodek w zerze: `on_body` dosuwa po -Y
            v.co.z += 0
        k.on_body(f"belt_crate_lid_{side}", HIPS, lids, RED, (0, 0, 1.010), s * 44, .038, (HIPS, BELLY), 40)
        rerebrace(k, side, s)
        bracer(k, side, s, lift=.010)
        glove(k, side, DARK)
        knee(k, side, s, "point")
        greave(k, side, keel=.014, wide=.012, lift=.010)
        boots(k, side, spike=True)


def minelayer_hand(k, rig, root):
    body, rim, eye = mine(k, .108)
    grip = k.api.bm_merge(move(k.block((.044, .090, .026), .008), (0, -.010, -.020)),
                          *(move(k.block((.014, .050, .012), .003), (.100 * math.sin(a), -.105 - .100 * math.cos(a), -.022),
                                 (0, 0, math.degrees(a))) for a in (0, 2.09, 4.19)))
    rifle(k, [("rifle_body", body, RED, 40, (0, -.105, 0)), ("rifle_ring", rim, AMBER, 40, (0, -.105, 0)),
              ("rifle_hot", eye, GLOW, 40, (0, -.105, 0)), ("rifle_grip", grip, DARK, None, (0, 0, 0))], (0, -.14, .05))


# ---------------------------------------------------------------------- Znacznik (Orbis)

def spotter(k):
    merge = k.api.bm_merge
    # Glowica optyczna: biala obudowa, ciemna tarcza i trzy rozne obiektywy zamiast twarzy.
    k.add("helmet", HEAD, k.hull([(1.580, .066, .080, .020), (1.608, .096, .104, .016), (1.690, .116, .126, .014),
                                  (1.765, .110, .124, .016), (1.818, .080, .096, .024), (1.842, .040, .052, .030)], 18, 2.3),
          SHELL, 42)
    k.add("optic_plate", HEAD, aim(k.lathe([(-.05, .104), (.0, .112), (.016, .104), (.020, .070)], 14), (0, -.104, 1.694),
                                   (0, -1, 0)), DARK, 40)
    lenses = (("optic_main", -.034, 1.716, .050, .105), ("binocular_L", .056, 1.738, .030, .066),
              ("optic_low", .038, 1.650, .036, .082))
    rings, glows = [], []
    for name, x, z, r, length in lenses:
        p, d = (x, -.112, z), (x * .8, -1, 0)
        k.add(name, HEAD, aim(k.lathe([(-.02, r * .86), (length * .45, r * .86), (length * .50, r * 1.02), (length, r * 1.06),
                                       (length + .006, r * .84)], 12), p, d), RED if name == "optic_main" else DARK, 40)
        rings.append(aim(k.lathe([(length * .24, r * .80), (length * .24, r * .98), (length * .40, r * .98),
                                  (length * .40, r * .80)], 12), p, d))
        glows.append(aim(k.lathe([(length - .002, r * .80), (length + .010, r * .74), (length + .018, r * .34)], 12), p, d))
    k.add("optic_rings", HEAD, merge(*rings), GREEN, 40)
    k.add("visor", HEAD, merge(*glows), GLOW, 40)
    k.add("finder", HEAD, k.hull([(-.024, .022, .070, 0, 4), (-.016, .028, .078, 0, 4), (.016, .028, .078, 0, 4),
                                  (.024, .020, .068, 0, 4)], 10), DARK, 40, (-.118, .010, 1.745))
    k.hose("head_cable", HEAD, [(-.060, .125, 1.700), (-.080, .185, 1.640), (-.060, .175, 1.560)], .012)
    collar(k, .066, .022)

    # Peleryna maskujaca: dwa pietra zabkowanych pasow i dlugi, postrzepiony ogon.
    k.cape("cape_back", 1.480, 1.02, .205, .150, .150, .140, 5, .024, RED, DARK, cols=16, rows=8, wrap=.30, tatter=.085,
           hem=lambda s: .10 * (1 - abs(s)), seed=11)
    k.cape("cape_tier", 1.330, .43, .200, .085, .194, .072, 5, .020, DARK, None, cols=16, rows=4, wrap=.30, tatter=.095,
           hem=lambda s: .08 * (1 - abs(s)), seed=11)
    mantle(k, "cape_layer", .310, .390, .370, top=1.505, cols=24, rows=3, folds=6, depth=.004, clear=.026, hold=.75, jag=.050, mat=RED,
           trim=DARK, start=.45)
    mantle(k, "cape_shoulders", .170, .230, .275, top=1.540, reach=(.225, .180), cols=24, rows=3, folds=6, depth=.006,
           clear=.070, hold=.75, jag=.040, mat=SHELL, trim=GREEN)
    # Ramie strzeleckie wychodzi spod peleryny przy celowaniu: kryje je osobny naramiennik.
    pad(k, "shoulder_pad_R", "R", -1, (.126, .124, .102), (-44, 52), RED, GREEN, (.216, .062, 1.446))
    pad(k, "shoulder_lame_R", "R", -1, (.118, .114, .100), (42, 68), RED, DARK, (.262, .064, 1.440), 6, 2)
    for side, s in SIDES:
        k.coat(f"rags_{side}", side, 16, 92, 1.025, .27, (.168, .156), (.050, .045), 2.2, .012, lambda u: .06 * u, RED, DARK,
               cols=7, rows=4, tatter=.055, seed=3)
    chest(k, low=1.215, trim=SHELL, keel=.018)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, RED, [((0, .03, 0), (0, 1, 0)), ((0, 0, 1.085), (0, 0, -1)),
            ((0, 0, 1.180), (0, 0, 1)), ((.095, 0, 0), (1, 0, 0)), ((-.095, 0, 0), (-1, 0, 0))], .010, .011, None, None,
            facet=11)
    belt(k, .046, GLOW, ((-58, (.070, .046, .110)), (60, (.056, .040, .076)), (88, (.056, .040, .076))), (0, 4, 0))

    for side, s in SIDES:
        b = limb(side)
        rerebrace(k, side, s)
        bracer(k, side, s, lift=.010)
        glove(k, side, DARK)
        k.shell(f"thigh_wrap_{side}", (b["thigh"],), b["thigh"], RED, [((0, 0, .700), (0, 0, -1)), ((0, 0, .860), (0, 0, 1)),
                ((s * .030, 0, 0), (-s, 0, 0))], .010, .010, None, DARK, .012, [((0, 0, .780), (s * .3, 0, 1))], 13)
        knee(k, side, s, "plate", SHELL, .96)
        greave(k, side, keel=.016, wide=.010, lift=.010)
        boots(k, side, high=.150)


def spotter_hand(k, rig, root):
    merge = k.api.bm_merge
    # Desygnator: smukla lufa w chlodnicy, obudowa z ekranem, luneta i skladana kolba.
    body = merge(move(k.hull([(-.050, .024, .150, 0, 4), (-.038, .034, .165, 0, 4), (.036, .034, .165, 0, 4),
                              (.050, .022, .140, 0, 4)], 14), (0, -.050, .050)),
                 move(k.block((.036, .050, .130), .010), (0, .020, -.050), (14, 0, 0)),
                 barrel(k, [(.19, .034), (.24, .034), (.25, .026), (.29, .026), (.30, .032), (.33, .032), (.34, .026), (.38, .026),
                            (.39, .032), (.42, .032), (.43, .020), (.76, .017), (.78, .036), (.86, .044), (.895, .044)], 9,
                        z=.05),
                 k.tube([(0, .110, .070), (0, .230, .066), (0, .300, .040), (0, .300, -.040)], .012, 6, 3))
    scope = barrel(k, [(-.10, .020), (-.09, .026), (-.04, .026), (-.03, .019), (.09, .019), (.10, .028), (.15, .028),
                       (.155, .020)], 9, z=.142)
    mount = merge(*(move(k.block((.018, .026, .050), .004), (0, y, .112)) for y in (.010, -.070)))
    rifle(k, [("designator", body, DARK, 40, (0, 0, 0)), ("designator_scope", merge(scope, mount), RED, 40, (0, 0, 0)),
              ("designator_lens", barrel(k, [(.885, .038), (.905, .036), (.915, .016)], 10, z=.05), GLOW, 40, (0, 0, 0)),
              ("designator_ring", merge(barrel(k, [(.795, .034), (.795, .046), (.825, .049), (.825, .036)], 10, z=.05),
                                        barrel(k, [(.150, .019), (.159, .017)], 8, z=.142)), GREEN, 40, (0, 0, 0))],
          (0, -.90, .05))


# ---------------------------------------------------------------------- Inzynier (Bulwar)

def engineer(k):
    merge = k.api.bm_merge
    # Kask, pod nim szczelina wizjera, a nad czolem uchylona przylbica spawalnicza na zawiasach.
    k.add("helmet", HEAD, k.hull([(1.576, .078, .094, .012), (1.606, .102, .122, .006), (1.690, .113, .136, .002),
                                  (1.762, .110, .134, .004), (1.814, .086, .108, .010), (1.838, .046, .060, .014)], 16, 2.3),
          RED, 42)
    k.visor("visor_frame", HEAD, 1.690, .113, .136, .002, .062, 146, .010, DARK, 2.3)
    k.visor("visor", HEAD, 1.692, .113, .136, .002, .026, 118, .016, GLOW, 2.3)
    k.visor("jaw_guard", HEAD, 1.618, .105, .125, .005, .060, 124, .015, DARK, 2.3, droop=-.012)
    k.add("jaw_filter", HEAD, aim(k.lathe([(0, .030), (.022, .030), (.028, .022)], 8), (0, -.128, 1.612), (0, -1, -.25)),
          AMBER, 40)

    pivot = Vector((0, .010, 1.735))
    tilt = Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(-62), 4, "X")

    def mask(u, v):
        a = math.radians(-74 + 148 * u)
        near = 1 - .22 * v ** 2
        return (.152 * math.sin(a) * near, -.158 * math.cos(a) * (1 - .10 * v) - .012, .070 - .232 * v)

    def on_mask(u0, u1, v0, v1, lift):
        def point(u, v):
            p = Vector(mask(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v))
            return p + Vector((p.x, p.y, 0)).normalized() * lift
        return point
    for name, bm, mats in (("welding_visor", sheet(mask, 8, 4, .013, "lrtb", .09), (RED, DARK)),
                           ("visor_window_frame", sheet(on_mask(.26, .74, .28, .66, .012), 4, 1, .014), DARK),
                           ("visor_window", sheet(on_mask(.31, .69, .36, .58, .017), 4, 1, .010), AMBER)):
        bm.transform(tilt)
        k.add(name, HEAD, bm, mats, 40)
    k.add("visor_hinge", HEAD, merge(*(aim(k.lathe([(-.02, .034), (.022, .034), (.030, .020)], 8), (s * .126, .010, 1.735),
                                           (s, 0, 0)) for s in (-1, 1))), AMBER, 40)
    collar(k)

    # Skorzany fartuch: karczek na piersi, dol do kolan; kieszen z narzedziami.
    k.shell("chest_plate", (*TRUNK, BELLY), CHEST, RED, [FRONT, ((0, 0, 1.040), (0, .2, -1)), ((0, 0, 1.435), (0, .3, 1)),
            ((.128, 0, 1.34), (1, 0, .30)), ((-.128, 0, 1.34), (-1, 0, .30))], .014, .012, None, DARK, .014,
            [((0, 0, 1.215), (0, 0, 1))], 12, skin=True)
    k.on_body("bib_pocket", CHEST, k.block((.110, .026, .078), .010, (1.0, .8)), DARK, (0, 0, 1.310), 10, .026, TRUNK)
    k.add("bib_tools", CHEST, merge(*(move(k.lathe([(-.03, .008), (.040, .008), (.044, .012), (.062, .012), (.066, .005)], 6),
                                           (x, -.182, 1.350), (0, r, 0)) for x, r in ((.000, -6), (.026, 3), (.052, 10)))), AMBER)
    for s in (-1, 1):
        k.strap(f"harness_{s}", CHEST, [(s * .095, .11, 1.460), (s * .098, .0, 1.525), (s * .095, -.12, 1.450)], .040, .010,
                .022, DARK, TRUNK)
    cloth(k, "apron", -.150, .150, 1.030, .520, -1, 6, 7, RED, DARK, flare=.035, folds=1.6, depth=.010, sway=.075)
    belt(k, .056, AMBER)
    for i, (angle, size) in enumerate(((-44, (.074, .050, .096)), (48, (.082, .052, .084)), (112, (.066, .046, .090)))):
        k.on_body(f"tool_pouch_{i}", HIPS, k.block(size, .012, (.94, .84)), DARK, (0, 0, .990), angle, .026, (HIPS, BELLY))
        k.on_body(f"pouch_flap_{i}", HIPS, k.block((size[0] * 1.06, size[1] * 1.0, .026), .008), AMBER, (0, 0, 1.026), angle,
                  .030, (HIPS, BELLY))
    # Mlot w petli na prawym biodrze.
    k.add("hip_hammer", HIPS, merge(k.tube([(-.205, .020, 1.010), (-.212, .030, .790)], .012, 6, 1),
                                    move(k.hull([(-.056, .016, .018, 0, 4), (-.044, .026, .026, 0, 4), (.030, .026, .026, 0, 4),
                                                 (.060, .012, .024, 0, 4)], 8), (-.205, .020, 1.018), (90, 0, 0))), DARK, 40)

    # Skrzynia narzedziowa: korpus, wypukle wieko, trzy szuflady, klucz w petli i butla z gazem.
    y = .240
    k.add("toolbox", CHEST, k.hull([(1.060, .176, .076, 0, 6), (1.076, .196, .092, 0, 6), (1.400, .196, .092, 0, 6),
                                    (1.412, .188, .084, 0, 6)], 20), DARK, 40, (0, y, 0))
    k.add("toolbox_lid", CHEST, k.hull([(1.404, .194, .090, 0, 6), (1.412, .206, .102, 0, 6), (1.440, .206, .102, 0, 6),
                                        (1.474, .176, .072, 0, 5)], 20), RED, 40, (0, y, 0))
    for i, z in enumerate((1.128, 1.226, 1.330)):
        k.add(f"drawer_{i}", CHEST, k.block((.310, .022, .080), .008), RED, loc=(0, y + .094, z))
        k.add(f"drawer_handle_{i}", CHEST, k.block((.110, .020, .016), .005), AMBER, loc=(0, y + .112, z + .012))
    k.hose("toolbox_handle", CHEST, [(-.085, y, 1.462), (-.075, y, 1.512), (.030, y, 1.512), (.040, y, 1.462)], .011, AMBER, 6, 3)
    k.add("gas_bottle", CHEST, k.lathe([(-.150, .024), (-.140, .042), (.090, .042), (.120, .024), (.130, .014), (.150, .014),
                                        (.152, .022), (.166, .022)], 10), AMBER, 40, (.238, y, 1.230))
    k.add("wrench_shaft", CHEST, move(k.block((.030, .016, .480), .006), (-.232, y, 1.330), (0, -4, 0)), DARK)
    jaw = [(-.030, -.050), (.030, -.050), (.052, -.010), (.050, .040), (.026, .066), (.020, .014), (-.020, .014),
           (-.026, .066), (-.050, .040), (-.052, -.010)]
    k.add("wrench_head", CHEST, move(k.fin(jaw, .032, .7), (-.252, y, 1.610), (0, -4, 90)), AMBER)
    k.add("wrench_loop", CHEST, k.block((.060, .050, .040), .010), RED, loc=(-.222, y, 1.260))

    # Skladane ramie robota nad lewym barkiem: baza, dwa segmenty, silownik i trojpalczasty chwytak.
    j0, j1, j2 = Vector((.130, .255, 1.500)), Vector((.265, .300, 1.835)), Vector((.330, .000, 1.960))
    j3 = Vector((.300, -.165, 1.815))
    k.add("arm_base", CHEST, k.lathe([(1.462, .056), (1.480, .056), (1.496, .040), (1.520, .030)], 10), DARK, 40,
          (j0.x, j0.y, 0))
    side = Vector((1, 0, -.15)).normalized()
    k.add("arm_joints", CHEST, merge(*(aim(k.lathe([(-.040, .024), (-.034, r), (.034, r), (.040, .024)], 10), p, side)
                                       for p, r in ((j0 + Vector((0, 0, .02)), .040), (j1, .046), (j2, .038), (j3, .028)))),
          DARK, 40)

    def beam(a, b, r0, r1):
        return aim(k.hull([(0, r0, r0 * .8, 0, 4), (.02, r0 * 1.1, r0 * .9, 0, 4), ((b - a).length - .02, r1 * 1.1, r1 * .9, 0, 4),
                           ((b - a).length, r1, r1 * .8, 0, 4)], 8), a, b - a, (1, 0, 0))
    k.add("arm_beams", CHEST, merge(beam(j0, j1, .030, .026), beam(j1, j2, .026, .020), beam(j2, j3, .018, .014)), RED, 40)
    off = Vector((0, .044, .0))
    k.add("arm_piston", CHEST, merge(k.tube([j0 + off, (j0 + off).lerp(j1 + off * .6, .55)], .014, 6, 1),
                                     k.tube([(j0 + off).lerp(j1 + off * .6, .5), j1 + off * .6], .008, 6, 1)), AMBER, 60)
    grip = (j3 - j2).normalized()
    fingers = []
    for i in range(3):
        a = i * math.tau / 3 + .5
        u = grip.orthogonal().normalized()
        r = u * math.cos(a) + grip.cross(u) * math.sin(a)
        fingers.append(k.tube([j3 + grip * .010 + r * .016, j3 + grip * .055 + r * .044, j3 + grip * .110 + r * .014],
                              [.012, .010, .004], 5, 3))
    k.add("arm_claw", CHEST, merge(*fingers), RED, 60)
    k.add("arm_lamp", CHEST, aim(k.lathe([(0, .014), (.016, .014), (.022, .006)], 8), j3 + grip * .026, grip), GLOW, 40)

    for side_name, s in SIDES:
        b = limb(side_name)
        pad(k, f"shoulder_pad_{side_name}", side_name, s, (.112, .116, .092), (-44, 46), RED, AMBER)
        rerebrace(k, side_name, s, x0=.250)
        bracer(k, side_name, s, x0=.520, lift=.020, shape=lambda p, n, s=s: .030 * ramp(.600 - abs(p.x), 0, .080))
        glove(k, side_name)
        cuisse(k, side_name, s, z0=.660, z1=.850, grooves=())
        knee(k, side_name, s, "plate", size=1.08)
        greave(k, side_name, z1=.450, groove=0)
        calf(k, side_name)
        k.ring(f"thigh_strap_{side_name}", b["thigh"], (s * .092, .010, .800), .036, .012, .010, bones=(b["thigh"],), count=12)
        boots(k, side_name)


def engineer_hand(k, rig, root):
    merge = k.api.bm_merge
    # Palnik: pistoletowy chwyt w piesci, zawor, gieta lanca i dysza z plomieniem.
    grip = merge(move(k.hull([(-.070, .016, .022, 0, 4), (-.060, .021, .028, 0, 4), (.050, .021, .028, 0, 4),
                              (.060, .016, .022, 0, 4)], 10), (0, .018, -.004), (90, 0, 0)),
                 tool(k, [(-.060, .018), (-.052, .030), (.070, .030), (.078, .020)], 10, -.052),
                 k.tube([(0, -.052, -.070), (0, -.052, -.180), (0, -.034, -.245), (0, 0, -.300)], .013, 7, 3))
    nozzle = aim(k.lathe([(0, .014), (.010, .024), (.045, .020), (.050, .013)], 8), (0, -.006, -.290), (0, .10, -1))
    valve = merge(aim(k.lathe([(0, .008), (.018, .008), (.020, .020), (.032, .020)], 8), (0, -.078, -.020), (0, -1, 0)),
                  tool(k, [(.030, .022), (.030, .034), (.046, .034), (.046, .022)], 10, -.052))
    flame = tool(k, [(-.022, .010), (-.006, .019), (.022, .014), (.062, .002)], 7)
    held(k, [("torch_grip", grip, DARK, 45, (0, 0, 0)), ("torch_barrel", nozzle, RED, 40, (0, 0, 0)),
             ("torch_valve", valve, AMBER, 40, (0, 0, 0)), ("torch_tip", flame, AMBER, 40, (0, 0, -.36))], "hand_R",
         ("syringe", "syringe_plunger"))


# ---------------------------------------------------------------------- Sygnalista (Kurogane)

def signaler(k):
    merge = k.api.bm_merge
    # Paradny helm: kil, warstwowy nakarczek i pioropusz z dlugich pior opadajacych na plecy.
    k.add("helmet", HEAD, k.hull([(1.590, .090, .108, .008), (1.625, .108, .130, .004), (1.695, .114, .138, .002),
                                  (1.765, .108, .132, .004), (1.815, .080, .102, .010), (1.846, .036, .048, .014)], 16, 2.1,
                                 front=.022), RED, 42)
    k.visor("visor", HEAD, 1.694, .114, .138, .002, .022, 120, .013, GLOW, 2.1, .022, droop=-.010)
    k.visor("brow", HEAD, 1.726, .113, .137, .003, .028, 164, .020, DARK, 2.1, .022, droop=-.016)
    k.visor("jaw_guard", HEAD, 1.632, .108, .130, .004, .066, 112, .016, DARK, 2.1, .022, droop=-.018)
    for i, (z, r, wide) in enumerate(((1.640, .120, .052), (1.594, .136, .050))):
        k.visor(f"nape_{i}", HEAD, z, r, r * 1.10, .010, wide, 196, .012, RED if i == 0 else DARK, 2.1, offset=180, count=10)
    k.add("plume_socket", HEAD, k.lathe([(1.828, .030), (1.856, .026), (1.872, .032), (1.886, .024)], 8), DARK, 40, (0, .012, 0))
    plume = []
    for i in range(5):
        q = i - 2
        plume.append(k.tube([(q * .007, .012, 1.872), (q * .022, .026 - .006 * abs(q), 2.000 - .012 * abs(q)),
                             (q * .042, .140, 2.085 - .022 * abs(q)), (q * .055, .270, 1.995 - .030 * abs(q)),
                             (q * .058, .330 - .012 * abs(q), 1.760 + .035 * abs(q))],
                            [.012, .027, .036, .030, .004], 6, 2))
    k.add("plume", HEAD, merge(*plume), RED, 70)
    collar(k, .076, .018, RED, 12)

    # Kirys z petlicami; przez piers swietlista szarfa, ktorej konce wisza przy prawym biodrze.
    chest(k, keel=.034, low=1.215)
    for i, z in enumerate((1.290, 1.345, 1.400)):
        w = .070 + .018 * i
        k.strap(f"braid_{i}", CHEST, [(-w, -.18, z), (0, -.2, z - .010), (w, -.18, z)], .016, .008, .040, DARK, TRUNK)
    k.strap("sash", CHEST, [(.112, .05, 1.505), (.112, -.10, 1.470), (.030, -.2, 1.330), (-.075, -.2, 1.190),
                            (-.150, -.08, 1.085), (-.160, .03, 1.050)], .062, .010, .050, GLOW, TORSO)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, .03, 0), (0, 1, 0)), ((0, 0, 1.070), (0, 0, -1)),
            ((0, 0, 1.190), (0, 0, 1))], .012, .012, None, None, facet=12)
    belt(k, .052, GLOW)
    k.add("sash_knot", HIPS, k.hull([(-.028, .020, .016, 0, 3), (0, .036, .028, 0, 3), (.028, .020, .016, 0, 3)], 8), GLOW, 40,
          (-.172, -.050, 1.034))
    k.coat("sash_tail_0", "R", 60, 82, 1.020, .40, (.190, .180), (.050, .050), .8, .012, lambda u: .06 * u, GLOW, None, cols=3,
           rows=5, seed=3)
    k.coat("sash_tail_1", "R", 82, 102, 1.020, .30, (.190, .180), (.060, .060), .8, .012, lambda u: -.05 * u, GLOW, None,
           cols=3, rows=5, seed=6)
    k.shell("back_plate", TRUNK, CHEST, RED, [((0, .015, 0), (0, -1, 0)), ((0, 0, 1.225), (0, 0, -1)), ((0, 0, 1.49), (0, 0, 1)),
            ((.150, 0, 1.4), (1, 0, .2)), ((-.150, 0, 1.4), (-1, 0, .2))], .014, .014, None, None, facet=13)

    # Surdut: dwa dlugie tylne ogony, z przodu krotko.
    for side, s in SIDES:
        k.coat(f"coat_front_{side}", side, 10, 78, 1.035, .24, (.168, .154), (.050, .045), 1.0, .006, lambda u: .10 * u, RED,
               DARK, cols=5, rows=3, stiff=.4)
        k.coat(f"coat_tail_{side}", side, 88, 178, 1.035, .62, (.168, .154), (.085, .130), 1.7, .022, lambda u: .16 * u - .04,
               RED, DARK, cols=8, rows=7, seed=4 + s)

    # Sztandar: drzewce z poprzeczka, sfaldowany plat z wcieciem, godlo w kregu.
    base, top = Vector((.120, .215, 1.250)), 2.570
    pole = merge(k.tube([base, (.128, .225, 1.90), (.136, .235, top)], [.019, .018, .017], 8, 1),
                 k.tube([(.100, .232, 2.500), (.350, .232, 2.512), (.655, .232, 2.500)], [.011, .012, .009], 6, 2),
                 *(aim(k.lathe([(-.010, .014), (-.008, .022), (.008, .022), (.010, .014)], 8), (.135, .234, z), (0, 0, 1))
                   for z in (2.470, 2.530, 1.700)))
    k.add("flag_pole", CHEST, pole, DARK, 60)
    k.add("flag_finial", CHEST, k.fin([(-.014, -.030), (.014, -.030), (.016, .010), (.040, .050), (.024, .095),
          (0, .180), (-.024, .095), (-.040, .050), (-.016, .010)], .036, .5), GLOW, loc=(.136, .235, top), rot=(0, 0, 90))
    k.add("flag_mount", CHEST, merge(k.block((.070, .060, .050), .010), move(k.block((.070, .060, .050), .010), (0, 0, .150)),
                                     move(k.lathe([(-.050, .026), (-.040, .032), (.030, .032), (.036, .024)], 8), (0, .010, 0))),
          DARK, 40, (.120, .200, 1.285))
    wide, tall = .490, .900

    def flag(u, v):  # faldy ida ukosem od poprzeczki, brzeg gorny zwisa miedzy trzema kolkami
        wave = (.040 + .018 * v) * math.sin(math.tau * (1.55 * u + .30 * v) + .6) * (.45 + .55 * v)
        wave += .010 * math.sin(math.tau * (3.4 * u - .2 * v))
        sag = .026 * abs(math.sin(3 * math.pi * u)) * (1 - v) ** 2
        return (.160 + wide * u - .055 * v * u + .012 * math.sin(4.5 * v), .234 + wave + .030 * v,
                2.490 - sag - v * (tall + .150 * abs(2 * u - 1) - .080 * u))
    k.add("flag_cloth", CHEST, sheet(flag, 18, 7, .008, "lrb", .07), (RED, DARK), 80)

    us, vs = sorted({*(i / 18 for i in range(19)), .07, .93}), sorted({*(i / 7 for i in range(8)), .93})

    def on_flag(u, z, lift):
        """Punkt na siatce platu (nie na wzorze faldy): godlo zgina sie w tych samych miejscach co tkanina."""
        v = .40 + z / tall
        i = max(j for j in range(len(us) - 1) if us[j] <= u + 1e-6)
        r = max(j for j in range(len(vs) - 1) if vs[j] <= v + 1e-6)
        a, b = (u - us[i]) / (us[i + 1] - us[i]), (v - vs[r]) / (vs[r + 1] - vs[r])
        top_edge = Vector(flag(us[i], vs[r])).lerp(Vector(flag(us[i + 1], vs[r])), a)
        low_edge = Vector(flag(us[i], vs[r + 1])).lerp(Vector(flag(us[i + 1], vs[r + 1])), a)
        return top_edge.lerp(low_edge, b) + Vector((0, lift, 0))
    disc, marks = [], []
    for near, far in ((-.006, -.012), (.017, .023)):  # godlo po obu stronach platu: ciemna tarcza i dwa szewrony
        disc.append(sheet(lambda u, v: on_flag((4 + 10 * u) / 18, .150 * (2 * v - 1) * math.sqrt(max(0, 1 - (2 * u - 1) ** 2)),
                                               near), 10, 4, .004))
        for z in (-.072, .010):
            marks.append(sheet(lambda u, v: on_flag((6 + 6 * u) / 18, z + .046 * v - .052 * (1 - abs(2 * u - 1)) + .030, far),
                               6, 1, .004))
    k.add("flag_disc", CHEST, merge(*disc), DARK, 60)
    k.add("flag_emblem", CHEST, merge(*marks), GLOW)
    k.add("flag_tassel", CHEST, merge(k.tube([(.652, .232, 2.500), (.660, .232, 2.420)], .005, 5, 1),
                                      k.lathe([(2.300, .024), (2.390, .014), (2.410, .020), (2.425, .010)], 7)), DARK, 50)
    for v in bpy.data.objects["flag_tassel"].data.vertices:
        if v.co.x < .3:
            v.co.x, v.co.y = v.co.x + .660, v.co.y + .232

    # Beben na ledzwiach: beczka z naciagami i sznurowaniem.
    drum = Vector((0, .262, 1.120))
    k.add("drum", CHEST, move(k.lathe([(-.150, .086), (-.140, .096), (-.070, .110), (.070, .110), (.140, .096), (.150, .086)], 12),
                              drum, (0, 90, 0)), RED, 40)
    k.add("drum_rims", CHEST, merge(*(move(k.lathe([(x - .016, .094), (x - .014, .108), (x + .014, .108), (x + .016, .094)], 12),
                                           drum, (0, 90, 0)) for x in (-.142, .142))), DARK, 40)
    k.add("drum_skins", CHEST, merge(*(move(k.lathe([(x - .004, .070), (x + .004, .070)], 12), drum, (0, 90, 0))
                                       for x in (-.158, .158))), GLOW, 40)
    laces = []
    for i in range(6):
        a, b = i * math.tau / 6, (i + .5) * math.tau / 6
        for p, q in ((a, b), (b + math.tau / 12 * 0, a + math.tau / 6)):
            laces.append(k.tube([drum + Vector((-.13, .106 * math.cos(p), .106 * math.sin(p))) if (p == a) else
                                 drum + Vector((.13, .106 * math.cos(p), .106 * math.sin(p))),
                                 drum + Vector((0, .118 * math.cos((p + q) / 2), .118 * math.sin((p + q) / 2))),
                                 drum + Vector((.13, .106 * math.cos(q), .106 * math.sin(q))) if (p == a) else
                                 drum + Vector((-.13, .106 * math.cos(q), .106 * math.sin(q)))], .006, 4, 1))
    k.add("drum_laces", CHEST, merge(*laces), DARK)

    for side, s in SIDES:
        b = limb(side)
        pad(k, f"shoulder_pad_{side}", side, s, (.112, .112, .086), (-46, 40), RED, GLOW, (.206, .066, 1.452))

        def fringe(u, v, s=s):  # fredzle szlify: w pozie T leza wzdluz ramienia, po opuszczeniu reki zwisaja
            a = math.radians(-82 + 164 * u)
            r = .090 + .010 * v
            x = .262 + (.105 + (.014 if round(u * 14) % 2 else -.010)) * v
            return s * x, .066 + r * math.sin(a), 1.446 + r * .92 * math.cos(a)
        k.add(f"shoulder_fringe_{side}", b["upper_arm"], sheet(fringe, 14, 1, .010), DARK, 20)
        bracer(k, side, s, x0=.540, lift=.016, shape=lambda p, n: .022 * ramp(.610 - abs(p.x), 0, .060), groove=False)
        glove(k, side)
        cuisse(k, side, s, DARK, .640, .800, None, (), .008)
        # Wysokie buty kawaleryjskie z wywinieta cholewa.
        greave(k, side, z0=.120, z1=.480, keel=.010, wide=.060, groove=0)
        cuff = k.hull([(-.040, .064, .072, 0, 2.2), (.030, .080, .090, 0, 2.2), (.052, .084, .094, 0, 2.2), (.050, .068, .078, 0, 2.2)],
                      12)
        for v in cuff.verts:
            v.co.z += .030 * max(0, -v.co.y) / .09
        k.add(f"boot_cuff_{side}", b["shin"], cuff, RED, 40, (s * .092, .012, .470))
        k.add(f"boot_star_{side}", b["shin"], k.block((.034, .012, .034), .005), GLOW, loc=(s * .092, -.084, .490), rot=(0, 45, 0))
        boots(k, side, spike=True)


def signaler_hand(k, rig, root):
    merge = k.api.bm_merge
    # Megafon: rozchylony lejek z rantem, korpus, raczka w piesci i pasek.
    y = -.066
    horn = tool(k, [(-.030, .034), (.050, .038), (.110, .052), (.190, .086), (.250, .124), (.262, .132), (.272, .128),
                    (.262, .112), (.190, .070), (.120, .040)], 12, y)
    back = merge(tool(k, [(-.110, .028), (-.100, .044), (-.040, .044), (-.030, .034)], 10, y),
                 move(k.block((.030, .120, .040), .010), (0, .012, -.006)),
                 tool(k, [(.052, .030), (.052, .046), (.074, .050), (.074, .034)], 12, y))
    glow = merge(tool(k, [(.118, .036), (.150, .030), (.170, .010)], 10, y),
                 tool(k, [(-.118, .018), (-.106, .022)], 8, y))
    held(k, [("megaphone", horn, RED, 45, (0, 0, 0)), ("megaphone_grip", back, DARK, 40, (0, 0, 0)),
             ("megaphone_mouth", glow, GLOW, 40, (0, 0, 0))], "hand_R", ("syringe", "syringe_plunger"))


DRESS = {"grenadier": grenadier, "rocketeer": rocketeer, "mortarman": mortarman, "minelayer": minelayer,
         "spotter": spotter, "engineer": engineer, "signaler": signaler}
FINISH = {"grenadier": grenadier_hand, "rocketeer": rocketeer_hand, "mortarman": mortarman_hand,
          "minelayer": minelayer_hand, "spotter": spotter_hand, "engineer": engineer_hand, "signaler": signaler_hand}
