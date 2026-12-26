"""Wrogowie v3, napastnicy wrecz: Rozstrojony, Skoczek, Ostrzarz, Cien, Szczur tunelowy, Lancuchowiec, Kamikadze.

Sylwetki: pekniety helm i dredy z kabli / kask aero, ogon i resory / kok i spodnica / kaptur i strzepy /
maska z lampa i wor / barki-odbojnice i lancuch / pekaty saper z beczkami.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TORSO, limb)

TAU = math.tau
CUIRASS = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
COLLAR = (NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R")


# --------------------------------------------------------------------------- narzedzia modulu

def aimed(bm, p, n):
    """Os +Z bryly wzdluz `n`, poczatek ukladu w `p`."""
    bm.transform(Matrix.Translation(Vector(p)) @ Vector(n).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return bm


def lean(k, objs, pivot, rot):
    """Obrot gotowych czesci (np. calego helmu) wokol punktu riga."""
    p = Vector(pivot)
    m = Matrix.Translation(p) @ k.api._enemy_rot(*rot) @ Matrix.Translation(-p)
    for o in objs:
        o.data.transform(m)


def curve(points, steps=4):
    """Gladka lamana Catmulla-Roma przez punkty."""
    pts = [Vector(p) for p in points]
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for j in range(steps):
            t = j / steps
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                             + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [pts[-1]]


def ribbon(points, width, thick, side, steps=4, taper=None):
    """Zamknieta tasma (resor, petla, wstega) po krzywej; `side` to kierunek szerokosci, `taper(u)` jej mnoznik."""
    path = curve(points, steps)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        w = Vector(side)
        w = (w - t * w.dot(t)).normalized()
        n = w.cross(t)
        h = width / 2 * (taper(i / (len(path) - 1)) if taper else 1)
        rings.append([bm.verts.new(p + w * (h * a) + n * (thick / 2 * b)) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def chain(points, normal, pitch=.056, width=.040, wire=.0085, seg=8, sides=4):
    """Prawdziwe ogniwa wzdluz lamanej: owale na przemian skrecone o 45 stopni wokol osi lancucha.

    `normal(p)` podaje kierunek "od podloza" (cialo, przedramie), zeby lancuch lezal, a nie stal na sztorc.
    """
    pts = [Vector(p) for p in points]
    total = sum((b - a).length for a, b in zip(pts, pts[1:]))
    count = max(2, round(total / pitch))
    step = total / count
    centers, seen, i = [], 0.0, 0
    for c in range(count):
        want = (c + .5) * step
        while i < len(pts) - 2 and seen + (pts[i + 1] - pts[i]).length < want:
            seen += (pts[i + 1] - pts[i]).length
            i += 1
        d = pts[i + 1] - pts[i]
        centers.append((pts[i] + d * ((want - seen) / max(d.length, 1e-6)), d.normalized()))
    bm = bmesh.new()
    for c, (p, t) in enumerate(centers):
        n = Vector(normal(p))
        n = (n - t * n.dot(t)).normalized()
        q = t.cross(n)
        side = 1 if c % 2 else -1
        axis = (n + q * side).normalized()  # os ogniwa
        across = axis.cross(t)
        half = step / 2 + wire * .9
        rings = []
        for j in range(seg):
            a = TAU * (j + .5) / seg
            ca, sa = math.cos(a), math.sin(a)
            x = half * math.copysign(abs(ca) ** .75, ca)
            y = width / 2 * math.copysign(abs(sa) ** .75, sa)
            radial = (t * ca + across * sa).normalized()
            m = p + t * x + across * y
            rings.append([bm.verts.new(m + wire * (math.cos(TAU * (s + .5) / sides) * radial
                                                   + math.sin(TAU * (s + .5) / sides) * axis)) for s in range(sides)])
        for j in range(seg):
            u, v = rings[j], rings[(j + 1) % seg]
            for s in range(sides):
                e = (s + 1) % sides
                bm.faces.new((u[s], u[e], v[e], v[s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def broken(bm, outline, depth_y, rim=.014):
    """Wybija w czaszy dziure o zebatym obrysie [(x, z)] w czesci y < depth_y; rant dostaje material 1."""
    box = [min(p[0] for p in outline) - .01, max(p[0] for p in outline) + .01,
           min(p[1] for p in outline) - .01, max(p[1] for p in outline) + .01]

    def near(f):
        c = f.calc_center_median()
        return c.y < depth_y and box[0] < c.x < box[1] and box[2] < c.z < box[3]

    def split(co, no, faces):
        geom = {*faces, *(e for f in faces for e in f.edges), *(v for f in faces for v in f.verts)}
        bmesh.ops.bisect_plane(bm, geom=list(geom), dist=1e-6, plane_co=co, plane_no=no)
    split((0, depth_y, 0), (0, 1, 0), list(bm.faces))
    for a, b in zip(outline, outline[1:] + outline[:1]):
        split((a[0], 0, a[1]), (b[1] - a[1], 0, a[0] - b[0]), [f for f in bm.faces if near(f)])

    def inside(x, z):
        odd = False
        for a, b in zip(outline, outline[1:] + outline[:1]):
            if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]:
                odd = not odd
        return odd
    gone = [f for f in bm.faces if f.calc_center_median().y < depth_y
            and inside(f.calc_center_median().x, f.calc_center_median().z)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.5), verts=bm.verts, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.normal_update()
    normals = {tuple(v.co): v.normal.copy() for v in bm.verts}
    old = set(bm.faces)
    made = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary])["geom"]
    for v in (g for g in made if isinstance(g, bmesh.types.BMVert)):
        v.co -= normals.get(tuple(v.co), Vector((0, -1, 0))) * rim
    for f in bm.faces:
        if f not in old:
            f.material_index = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def chip(bm, co, no):
    """Odlupuje rog zamknietej bryly plaszczyzna i zamyka przelom."""
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-5, plane_co=co, plane_no=no,
                           clear_outer=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def band(k, name, bone, center, width=.030, thick=.010, lift=.006, axis=(0, 0, 1), mat=DARK, bones=None, count=16,
         tilt=(0, 0, 0)):
    """Jak `k.ring`, ale trapezowy przekroj: polowa trojkatow (owijki, mankiety, pasy)."""
    up = (k.api._enemy_rot(*tilt).to_3x3() @ Vector(axis)).normalized()
    u = up.orthogonal().normalized()
    v = up.cross(u)
    bm = bmesh.new()
    rings = []
    for i in range(count):
        d = math.cos(TAU * i / count) * u + math.sin(TAU * i / count) * v
        p = k.ray(center, d, bones)[0] + d * lift
        rings.append((d, [bm.verts.new(p + up * (width / 2 * a) + d * (thick * b))
                          for a, b in ((-1, -.4), (-.78, 1), (.78, 1), (1, -.4))]))
    for (d, a), (_, b) in zip(rings, rings[1:] + rings[:1]):
        for i in range(3):
            f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            f.normal_update()
            if f.normal.dot(d) < -.01:
                f.normal_flip()
    return k.fix(k._object(name, bm, mat, 40), bone)


def seam(k, name, bone, points, radius=.005, mat=GLOW, bones=TORSO, lift=.02, sides=4):
    """Cienka linia po ciele z ostrymi zalamaniami (pekniecie, sciegi, przewod w plycie)."""
    hits = [k.surface(p, bones) for p in points]
    lifts = lift if isinstance(lift, (list, tuple)) else [lift] * len(hits)
    return k.hose(name, bone, [h + n * q for (h, n), q in zip(hits, lifts)], radius, mat, sides, 1)


def oval(rx, ry, cy, z, angle, lift=0.0):
    """Punkt i normalna na owalu helmu (kat od przodu ku +X)."""
    a = math.radians(angle)
    n = Vector((math.sin(a) / rx, -math.cos(a) / ry, 0)).normalized()
    return Vector((rx * math.sin(a), cy - ry * math.cos(a), z)) + n * lift, n


def dome(k, radii, theta, phi, thick=.013, nu=6, nv=3, edge=1):
    """Lama naramiennika: wycinek elipsoidy, theta od gory ku +X, phi przod-tyl (stopnie)."""
    rx, ry, rz = radii
    t0, t1, p0, p1 = (math.radians(v) for v in (*theta, *phi))

    def point(u, v):
        t, p = t0 + (t1 - t0) * v, p0 + (p1 - p0) * u
        return rx * math.sin(t) * math.cos(p), ry * math.sin(p), rz * math.cos(t) * math.cos(p)
    return k.patch(point, nu, nv, thick, edge)


def lames(k, side, s, radius, spans, width=62, loc=(.205, .066, 1.445), grow=.012, rot=(0, 0, 0), thick=.014,
          mat=(RED, DARK), stretch=(1.12, 1.18, 1.0), name="shoulder_pad"):
    """Naramiennik z zachodzacych lam: `spans` to zakresy kata od gory ramienia ku lokciowi."""
    for i, span in enumerate(spans):
        r = radius + grow * i
        bm = dome(k, [r * q for q in stretch], span, (-width, width), thick)
        bm.transform(k.api._enemy_rot(*rot))
        if s < 0:
            k.mirror(bm)
        k.add(f"{name}_{side}" if i == 0 else f"{name}_{i}_{side}", limb(side)["upper_arm"], bm, mat, 40,
              (s * (loc[0] + .010 * i), loc[1], loc[2]))


def tube_wrap(center, radii, turns, pitch, per_turn=8, start=0.0):
    """Punkty helisy wokol osi X (przewod albo lancuch nawiniety na przedramie)."""
    c = Vector(center)
    n = round(turns * per_turn)
    return [c + Vector((pitch * i / per_turn, radii[0] * math.cos(start + TAU * i / per_turn),
                        radii[1] * math.sin(start + TAU * i / per_turn))) for i in range(n + 1)]


def boots(k, side, top=.135, cap=RED, reach=-.060, point=.0, mat=DARK, lift=.010):
    b = limb(side)
    foot = (b["foot"], b["toe"])
    k.shell(f"boot_{side}", (*foot, b["shin"]), b["foot"], mat, [((0, 0, top), (0, 0, 1))], lift, .010, facet=17)
    k.shell(f"sole_{side}", foot, b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], lift + .010, .012, facet=16)
    k.shell(f"toe_cap_{side}", foot, b["foot"], cap, [((0, reach, 0), (0, 1, .4)), ((0, 0, .030), (0, 0, -1))],
            lift + .007, .010, (lambda p, n: Vector((0, -point * max(0, -n.y), 0))) if point else None, facet=13)


def greave(k, side, lo, hi, keel=.014, lift=.012, mat=RED, trim=DARK, wrap=.030, slope=0.0, grooves=(), name="shin_plate"):
    b = limb(side)
    k.shell(f"{name}_{side}", (b["shin"],), b["shin"], mat,
            [((0, wrap, 0), (0, 1, 0)), ((0, 0, lo), (0, 0, -1)), ((0, 0, hi), (0, -slope, 1))], lift, .013,
            lambda p, n: Vector((0, -keel * max(0, -n.y) ** 2, 0)), trim, .012,
            [((0, 0, z), (0, 0, 1)) for z in grooves], 12)


def cuisse(k, side, s, lo=.640, hi=.880, lift=.012, mat=RED, trim=DARK, back=.035, inner=.040, grooves=(), slope=.5):
    b = limb(side)
    k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], mat,
            [((0, back, 0), (0, 1, 0)), ((0, 0, lo), (0, 0, -1)), ((0, 0, hi), (0, -slope, 1)),
             ((s * inner, 0, 0), (-s, 0, 0))], lift, .014, None, trim, .012, [((0, 0, z), (0, .25, 1)) for z in grooves], 12)


def knee(k, side, s, w=.056, h=.066, d=.048, power=3, front=.014, mat=RED):
    k.add(f"knee_pad_{side}", limb(side)["shin"], k.hull([
        (-h * .95, w * .52, d * .42, .010, power), (-h * .6, w * .92, d * .85, 0, power), (h * .15, w, d, 0, power),
        (h * .75, w * .80, d * .76, .004, power), (h * 1.05, w * .42, d * .36, .012, power)], 12, front=front), mat, 35,
          loc=(s * .092, -.050, .535))


def bracer(k, side, s, x0=.500, x1=.705, lift=.012, mat=RED, trim=DARK, floor=1.415, bulge=.010, grooves=(.60,)):
    b = limb(side)
    k.shell(f"bracer_{side}", (b["forearm"],), b["forearm"], mat,
            [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)), ((0, 0, floor), (0, 0, -1))], lift, .014,
            lambda p, n: bulge * max(0, n.z), trim, .012, [((s * x, 0, 0), (1, 0, 0)) for x in grooves], 12)


def arm_ring(k, name, side, s, x, width=.026, thick=.010, lift=.006, mat=DARK, bone="forearm"):
    b = limb(side)
    return band(k, f"{name}_{side}", b[bone], (s * x, .066, 1.441), width, thick, lift, (1, 0, 0), mat,
                (b["upper_arm"], b["forearm"]), 12)


def knuckles(k, side, mat=RED, lift=.005):
    b = limb(side)
    k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], mat, [((0, 0, 1.438), (0, 0, -1))], lift, .010, facet=10)


def fore(bm):
    """Bryla budowana wzdluz +Z -> os broni (-Y wezla `baton`)."""
    bm.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    return bm


def rearm(k, root, parts, hit):
    """Podmienia palke: `parts` [(nazwa, bmesh, material, prog wygladzania)] w ukladzie wezla `baton`."""
    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        if name in objects:
            bpy.data.objects.remove(objects[name], do_unlink=True)
    for name, bm, mat, smooth in parts:
        k._object(name, bm, mat, smooth).parent = baton
    objects["baton_hit"].location.y = hit
    pivots(root)


def pivots(root):
    """Zapowiedz ciosu skaluje `baton_tip` wokol poczatku wezla: przenosi go do srodka czesci (wizjer robi `recenter`)."""
    for o in root.children_recursive:
        if o.type == "MESH" and o.name == "baton_tip":
            c = sum((Vector(p) for p in o.bound_box), Vector()) / 8
            o.data.transform(Matrix.Translation(-c))
            o.matrix_basis = o.matrix_basis @ Matrix.Translation(c)


# --------------------------------------------------------------------------- Rozstrojony (Chor)

def rozstrojony(k):
    """Znak: pol twarzy to biala maska w dziurze po helmie, z glowy leje sie peczek zerwanych kabli."""
    merge = k.api.bm_merge
    mask = [(1.572, .046, .066, -.036), (1.605, .074, .100, -.018), (1.655, .094, .122, -.006),
            (1.705, .102, .131, -.002), (1.770, .096, .124, .002), (1.822, .066, .088, .008)]
    k.add("half_mask", HEAD, k.hull(mask, 18, 2.0, front=.006), SHELL, 50)
    helm = k.hull([(1.582, .092, .106, .012), (1.612, .112, .131, .006), (1.680, .124, .148, .002),
                   (1.745, .122, .146, .004), (1.802, .103, .124, .010), (1.848, .060, .078, .016)], 18, 2.3, front=.012)
    k.add("helmet", HEAD, broken(helm, [
        (.022, 1.55), (.050, 1.604), (.018, 1.640), (.054, 1.676), (.022, 1.716), (.048, 1.756), (.004, 1.790),
        (-.024, 1.766), (-.050, 1.812), (-.084, 1.776), (-.112, 1.800), (-.17, 1.772), (-.17, 1.55)], .058),
        (RED, DARK), 40)
    # Maska: jedno okragle oko, pekniecie jak lza, zaszyte usta.
    p, n = oval(.102, .131, -.002, 1.708, -33)
    k.add("mask_socket", HEAD, aimed(k.lathe([(-.010, .025), (.004, .025), (.002, .018)], 10), p, n), DARK)
    k.add("mask_eye", HEAD, aimed(k.lathe([(-.006, .018), (.006, .017), (.011, .008)], 10), p, n), GLOW)
    marks = [k.tube([oval(.103, .132, -.002, z, a, .001)[0] for a, z in line], .0034, 4, 1) for line in (
        ((-32, 1.684), (-25, 1.660), (-35, 1.638), (-28, 1.610)),)]
    for a in (-58, -10):
        q, m = oval(.088, .115, -.011, 1.632, a, .001)
        marks.append(aimed(k.block((.007, .030, .010), .002), q, m))
    k.add("mask_marks", HEAD, merge(*marks), DARK)
    k.visor("visor_frame", HEAD, 1.698, .124, .148, .002, .056, 70, .009, DARK, 2.3, .012, offset=60, count=7)
    k.visor("visor", HEAD, 1.698, .124, .148, .002, .026, 62, .014, GLOW, 2.3, .012, offset=57, count=7)
    k.visor("jaw_guard", HEAD, 1.622, .114, .134, .006, .056, 58, .018, DARK, 2.3, .012, offset=57, count=6)

    # Dredy: kable wychodza z ciemnej obejmy na ciemieniu i opadaja na kark; kilka stercza zlamane.
    k.add("cable_root", HEAD, k.hull([(1.796, .100, .118, .022), (1.826, .092, .110, .026), (1.858, .060, .074, .030)],
                                     12), DARK, 40)
    dark, pale, cuffs, tips = [], [], [], []
    for i, (a, drop, out) in enumerate(((60, .22, .035), (86, .27, .055), (112, .33, .050), (136, .30, .060),
                                        (159, .40, .045), (181, .34, .075), (204, .42, .040), (228, .31, .065),
                                        (254, .33, .050))):
        r = math.radians(a)
        d = Vector((math.sin(r), -math.cos(r), 0))
        base = Vector((.072 * d.x, .026 + .088 * d.y, 1.826))
        pts = [base, base + d * .062 + Vector((0, 0, .030)), base + d * .112 - Vector((0, 0, .075)),
               base + d * (.112 + out) - Vector((0, 0, drop))]
        w = .0185 - .002 * (i % 3)
        (pale if i in (2, 7) else dark).append(k.tube(pts, [w, w, w, w * .9], 6, 2))
        end = (pts[3] - pts[2]).normalized()
        if i % 2:
            cuffs.append(aimed(k.lathe([(-.014, w * 1.35), (.014, w * 1.35)], 6), pts[2], end))
        cuffs.append(aimed(k.lathe([(-.020, w * 1.25), (.006, w * 1.35)], 6), pts[3], end))
        tips.append(aimed(k.lathe([(0, w * .85), (.020, w * .6), (.034, .003)], 5), pts[3] + end * .004, end))
    for i, pts in enumerate(([(.030, .03, 1.85), (.060, .05, 1.96), (.135, .05, 2.010), (.200, .04, 1.955)],
                             [(-.030, .04, 1.85), (-.050, .08, 1.985), (-.105, .12, 2.055), (-.165, .13, 2.035)],
                             [(0, .06, 1.85), (.010, .14, 1.945), (.030, .23, 1.955), (.040, .29, 1.880)])):
        pts = [Vector(p) for p in pts]
        dark.append(k.tube(pts, [.017, .016, .014, .012], 6, 2))
        end = (pts[3] - pts[2]).normalized()
        cuffs.append(aimed(k.lathe([(-.022, .019), (.006, .020)], 7), pts[3], end))
        tips.append(aimed(k.lathe([(0, .014), (.022, .010), (.040, .003)], 6), pts[3] + end * .004, end))
    k.add("head_cables", HEAD, merge(*dark), DARK, 60)
    k.add("head_cables_pale", HEAD, merge(*pale), SHELL, 60)
    k.add("head_cuffs", HEAD, merge(*cuffs), RED, 40)
    k.add("head_cable_tips", HEAD, merge(*tips), GLOW)
    band(k, "collar", NECK, (0, .02, 1.505), .058, .022, .010, bones=COLLAR, tilt=(14, 7, 0))

    # Przekrzywiony kirys: lewa plyta siedzi, prawa pekla; pod nia zebra kombinezonu i swiatlo.
    k.shell("ribcage", CUIRASS, CHEST, DARK, [((0, .02, 0), (0, 1, 0)), ((0, 0, 1.205), (0, 0, -1)),
            ((0, 0, 1.465), (0, .3, 1)), ((.02, 0, 0), (1, 0, 0)), ((-.150, 0, 1.40), (-1, 0, .2))], .004, .010,
            grooves=[((0, 0, z), (0, 0, 1)) for z in (1.270, 1.335, 1.400)], facet=12)
    k.shell("chest_plate", CUIRASS, CHEST, RED, [((0, -.015, 0), (0, 1, .05)), ((0, 0, 1.222), (-.30, .25, -1)),
            ((0, 0, 1.462), (.12, .3, 1)), ((.152, 0, 1.40), (1, 0, .22)), ((-.044, 0, 1.36), (-1, 0, .55))],
            .022, .016, lambda p, n: Vector((0, -.026 * max(0, 1 - abs(p.x - .03) / .13) * max(0, -n.y), 0)), DARK, .013,
            [((.03, 0, 1.34), (1, 0, .2))], 12)
    k.shell("chest_shard", CUIRASS, CHEST, RED, [((0, -.015, 0), (0, 1, 0)), ((0, 0, 1.250), (.35, 0, -1)),
            ((0, 0, 1.352), (-.45, .2, 1)), ((-.078, 0, 1.30), (1, 0, .35)), ((-.158, 0, 0), (-1, 0, 0))],
            .030, .014, None, DARK, .011, facet=12)
    seam(k, "chest_crack", CHEST, [(-.036, -.2, 1.448), (-.062, -.2, 1.418), (-.040, -.2, 1.386), (-.074, -.2, 1.346),
                                   (-.050, -.2, 1.310), (-.072, -.2, 1.262), (-.050, -.2, 1.226)], .0065, GLOW, CUIRASS, .024)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, .06, 0), (0, 1, 0)), ((0, 0, 1.055), (0, 0, -1)),
            ((0, 0, 1.205), (0, 0, 1))], .009, .010, facet=13, grooves=[((0, 0, 1.100), (.15, 0, 1))])
    k.shell("fold_0", (RIBS, BELLY, HIPS), BELLY, RED, [((0, .00, 0), (0, 1, 0)), ((0, 0, 1.095), (.22, 0, -1)),
            ((0, 0, 1.150), (-.22, 0, 1)), ((.110, 0, 0), (1, 0, 0)), ((-.070, 0, 1.12), (-1, 0, .4))], .018, .012, facet=11)
    band(k, "belt", HIPS, (0, 0, 1.030), .050, .014, .014, bones=(HIPS, BELLY), tilt=(0, 7, 0))
    k.on_body("belt_buckle", HIPS, k.block((.066, .022, .050), .008), SHELL, (0, 0, 1.030), 6, .020, (HIPS, BELLY), roll=14)
    for i, angle in enumerate((72, 104)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.056, .040, .076), .009, (.92, .9)), DARK, (0, 0, .998), angle, .024,
                  (HIPS, BELLY))

    # Plecy: biala bateria przechylona, z odlupanym rogiem i wyrwanymi przewodami.
    k.shell("back_plate", CUIRASS, CHEST, RED, [((0, .02, 0), (0, -1, 0)), ((0, 0, 1.20), (.15, 0, -1)),
            ((0, 0, 1.485), (0, 0, 1)), ((.150, 0, 1.4), (1, 0, .2)), ((-.135, 0, 1.4), (-1, 0, -.3))], .012, .013,
            None, DARK, .012, facet=12)
    pack = chip(k.hull([(-.150, .080, .038, 0, 4.5), (-.130, .096, .050, 0, 4.5), (.122, .094, .050, 0, 4.5),
                        (.146, .074, .036, 0, 4.5)], 16), (.052, 0, .112), (1, .25, .75))
    k.add("battery", CHEST, pack, SHELL, 40, loc=(-.010, .212, 1.325), rot=(0, 12, 0))
    k.add("battery_core", CHEST, k.block((.150, .070, .250), .012), DARK, loc=(.000, .206, 1.333), rot=(0, 12, 0))
    k.add("battery_light", CHEST, k.block((.110, .016, .014), .004), GLOW, loc=(-.018, .260, 1.262), rot=(0, 12, 0))
    k.add("battery_rib", CHEST, k.block((.150, .016, .014), .004), RED, loc=(-.008, .262, 1.318), rot=(0, 12, 0))
    loose = ([(.060, .22, 1.41), (.120, .27, 1.43), (.140, .30, 1.31), (.115, .30, 1.17)],
             [(-.070, .22, 1.19), (-.085, .25, 1.12), (-.050, .27, 1.04), (.010, .26, 1.02)])
    k.add("neck_cables", CHEST, merge(*(k.tube(p, .012, 6, 2) for p in loose)), DARK, 60)
    k.add("neck_cable_tips", CHEST, merge(*(aimed(k.lathe([(-.010, .015), (.010, .015), (.026, .004)], 6), p[3],
          Vector(p[3]) - Vector(p[2])) for p in loose)), GLOW)

    # Lewa reka w pelnym pancerzu.
    lames(k, "L", 1, .122, ((-58, 6), (0, 42), (36, 74)), 66, rot=(0, -8, 0))
    k.add("shoulder_light_L", "DEF-upper_arm.L", k.block((.012, .110, .014), .003), GLOW, loc=(.352, .066, 1.480), rot=(0, 24, 0))
    bracer(k, "L", 1)
    # Prawy bark zerwany: gniazdo stawu, resztka plyty, a na dwoch kablach wisi oderwany naramiennik.
    ua = "DEF-upper_arm.R"
    arm_ring(k, "shoulder_socket", "R", -1, .232, .034, .020, .010, DARK, "upper_arm")
    arm_ring(k, "socket_light", "R", -1, .256, .010, .016, .008, GLOW, "upper_arm")
    stub = chip(chip(dome(k, (.118, .126, .104), (-60, -6), (-60, 60)), (.0, .035, .09), (.5, 1, .3)),
                (-.004, -.05, .10), (1, -.7, .3))
    k.add("shoulder_stub", ua, k.mirror(stub), (RED, DARK), 40, (-.200, .066, 1.448))
    slab = chip(dome(k, (.125, .132, .080), (-42, 46), (-58, 58)), (.055, .060, .04), (.8, 1, 0))
    k.add("hanging_plate_R", ua, k.mirror(slab), (RED, DARK), 40, (-.420, .070, 1.500), (0, 22, -14))
    wires = [[(-.215, y, 1.500), (-.262, y - .01, 1.575 + .012 * i), (-.310, y, 1.595), (-.352, y + .01, 1.548)]
             for i, y in enumerate((.036, .100))]
    k.add("arm_cables", ua, merge(*(k.tube(w, .012, 6, 2) for w in wires)), DARK, 60)
    k.add("arm_cable_cuffs", ua, merge(*(aimed(k.lathe([(-.012, .018), (.012, .018)], 7), w[0], (-.3, 0, 1)) for w in wires)),
          SHELL)
    snapped = [(-.225, .125, 1.470), (-.280, .155, 1.520), (-.345, .160, 1.535), (-.400, .150, 1.590)]
    k.hose("arm_cable_0", ua, snapped, .011, DARK, 6, 2)
    k.add("arm_cable_tip_0", ua, aimed(k.lathe([(-.010, .014), (.010, .014), (.028, .004)], 6), snapped[3], (-.7, -.1, .7)), GLOW)
    coil = tube_wrap((-.690, .066, 1.434), (.056, .064), 3, .046, 8, .6)
    k.hose("bracer_coil", "DEF-forearm.R", coil, .011, RED, 5, 1)
    k.shell("sleeve_R", ("DEF-forearm.R",), "DEF-forearm.R", DARK, [((-.480, 0, 0), (1, 0, 0)), ((-.715, 0, 0), (-1, 0, 0))],
            .004, .006, facet=12)
    for side, s in SIDES:
        arm_ring(k, "cuff", side, s, .712)
        arm_ring(k, "elbow", side, s, .478, .040, .012)
        knuckles(k, side, RED if s > 0 else DARK)
        boots(k, side, cap=RED)
        band(k, f"ankle_{side}", limb(side)["shin"], (s * .092, .035, .135), .034, .012, .010,
               bones=(limb(side)["shin"], limb(side)["foot"]), count=10)
    cuisse(k, "L", 1, grooves=(.745,))
    knee(k, "L", 1)
    greave(k, "L", .165, .470, grooves=(.245,))
    # Prawa noga: opaski, rozdarta nogawka i pol nagolennika.
    for i, z in enumerate((.715, .810)):
        band(k, f"thigh_strap_{i}", "DEF-thigh.R", (-.092, .0, z), .026, .008, .006, bones=("DEF-thigh.R",), count=14,
               tilt=(0, (12, -9)[i], 0), mat=(DARK, SHELL)[i])
    band(k, "knee_wrap_R", "DEF-shin.R", (-.092, -.01, .530), .070, .012, .010, bones=("DEF-shin.R", "DEF-thigh.R"), count=14)
    k.shell("shin_shard", ("DEF-shin.R",), "DEF-shin.R", RED, [((0, .020, 0), (0, 1, 0)), ((0, 0, .165), (0, 0, -1)),
            ((-.092, 0, .345), (.75, -.3, 1))], .012, .013, lambda p, n: Vector((0, -.012 * max(0, -n.y) ** 2, 0)), DARK, .012,
            facet=12)
    k.shell("calf_L", ("DEF-shin.L",), "DEF-shin.L", DARK, [((0, .040, 0), (0, -1, 0)), ((0, 0, .175), (0, 0, -1)),
            ((0, 0, .430), (0, 0, 1))], .009, .010, facet=11)


def rozstrojony_finish(k, rig, root):
    """Palka po przejsciach: peknieta glowica rozwarta na trzy zeby wokol rdzenia, z rekojesci zwisa przewod."""
    merge = k.api.bm_merge
    shaft = fore(k.lathe([(-.095, .020), (-.085, .029), (.050, .027), (.056, .046), (.074, .046), (.082, .024), (.330, .023),
                          (.340, .040), (.390, .043), (.400, .030)], 10))
    cable = k.tube([(0, .085, 0), (.020, .150, .01), (.060, .165, .03), (.085, .120, .05)], .009, 5, 3)
    jaws = []
    for i, (a, bend) in enumerate(((20, .034), (140, .050), (265, .038))):
        r = math.radians(a)
        d = Vector((math.cos(r), 0, math.sin(r)))
        jaws.append(ribbon([d * .034 + Vector((0, -.385, 0)), d * (.040 + bend * .5) + Vector((0, -.470, 0)),
                            d * (.030 + bend) + Vector((0, -.560, 0)), d * (.016 + bend * .8) + Vector((0, -.635, 0))],
                           .046, .014, d.cross(Vector((0, 1, 0))), 3, lambda u: 1 - .72 * u ** 2))
    rings = [fore(k.lathe([(z - .012, .036), (z + .012, .036)], 10)) for z in (.180, .260)]
    core = fore(k.lathe([(.395, .022), (.450, .030), (.560, .026), (.610, .006)], 8))
    rearm(k, root, [("baton_shaft", merge(shaft, cable), DARK, 40), ("baton_coil", merge(*jaws), RED, None),
                    ("baton_rings", merge(*rings), SHELL, 40), ("baton_tip", core, GLOW, None)], -.64)


# --------------------------------------------------------------------------- Skoczek (Kurogane)

def leaper(k):
    """Znak: kask aero wyciagniety w tyl, ogon-przeciwwaga i bursztynowe resory za lydkami."""
    merge = k.api.bm_merge
    head = [k.add("helmet", HEAD, k.hull([(1.578, .062, .086, .004), (1.622, .090, .122, -.004), (1.685, .104, .144, .000),
                                          (1.745, .104, .160, .014), (1.802, .086, .158, .040), (1.848, .050, .118, .066)],
                                         18, 2.0, front=.034), RED, 42),
            k.visor("visor_frame", HEAD, 1.703, .104, .147, .002, .056, 150, .008, DARK, 2.0, .034, droop=-.026, count=10),
            k.visor("visor", HEAD, 1.702, .104, .147, .002, .021, 130, .015, GLOW, 2.0, .034, droop=-.026, count=10),
            k.visor("jaw_guard", HEAD, 1.625, .092, .125, -.004, .050, 96, .013, DARK, 2.0, .034, droop=.012, count=7),
            k.add("crest", HEAD, k.fin([(-.085, 1.836), (-.02, 1.872), (.10, 1.896), (.24, 1.888), (.405, 1.822), (.330, 1.792),
                                        (.200, 1.770), (.06, 1.800)], .030, .3), RED),
            k.add("crest_rail", HEAD, k.fin([(-.10, 1.822), (0, 1.862), (.10, 1.872), (.22, 1.858), (.235, 1.790), (.05, 1.79)],
                                            .052, .5), DARK)]
    for s in (-1, 1):
        head.append(k.visor(f"helmet_vent_{s}", HEAD, 1.772, .098, .160, .024, .013, 46, .008, DARK, 2.0, 0, offset=s * 112, count=5))
        head.append(k.visor(f"helmet_vent_b{s}", HEAD, 1.742, .104, .160, .014, .013, 40, .008, DARK, 2.0, 0, offset=s * 114, count=5))
    lean(k, head, (0, 0, 1.68), (7, 0, 0))
    band(k, "collar", NECK, (0, .02, 1.515), .050, .014, .008, bones=COLLAR, tilt=(16, 0, 0))

    # Lekki kirys w klin: szeroki u gory, znika nad brzuchem.
    k.shell("chest_plate", CUIRASS, CHEST, RED, [((0, -.010, 1.34), (0, 1, .1)), ((0, 0, 1.252), (0, 0, -1)),
            ((0, 0, 1.452), (0, .4, 1)), ((.112, 0, 1.34), (1, 0, -.62)), ((-.112, 0, 1.34), (-1, 0, -.62))], .012, .014,
            lambda p, n: Vector((0, -.024 * max(0, 1 - abs(p.x) / .12) * max(0, -n.y), 0)), DARK, .012,
            [((0, 0, 1.362), (0, 0, 1))], 13)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS, CHEST), BELLY, DARK, [((0, .06, 0), (0, 1, 0)), ((0, 0, 1.06), (0, 0, -1)),
            ((0, 0, 1.225), (0, 0, 1))], .007, .009, None, None, .01,
            [((0, 0, 1.140), (.35, 0, 1)), ((0, 0, 1.140), (-.35, 0, 1))], 13)
    for s in (-1, 1):
        seam(k, f"chest_light_{s}", CHEST, [(s * .094, -.2, 1.412), (s * .064, -.2, 1.345), (s * .040, -.2, 1.300)], .0070, GLOW,
             CUIRASS, (.033, .041, .047))
        k.strap(f"harness_{s}", CHEST, [(s * .098, -.15, 1.425), (s * .104, -.07, 1.490), (s * .108, .0, 1.525), (s * .085, .11, 1.47),
                                       (s * .040, .20, 1.36)], .030, .010, .016, DARK, CUIRASS)
        k.shell(f"hip_guard_{s}", (HIPS,), HIPS, RED, [((s * .082, 0, 0), (-s, 0, 0)), ((0, 0, .955), (0, -.5, -1)),
                ((0, 0, 1.018), (0, 0, 1)), ((0, .075, 0), (0, 1, 0))], .014, .012, None, DARK, .010, facet=12)
    for s in (-1, 1):  # dwie lopatki, miedzy nimi kregoslup
        k.shell(f"back_plate_{s}", CUIRASS, CHEST, RED, [((0, .03, 0), (0, -1, 0)), ((s * .046, 0, 1.40), (-s, 0, -.12)),
                ((0, 0, 1.480), (0, 0, 1)), ((s * .112, 0, 1.36), (s, 0, -.75))], .013, .012, None, DARK, .010, facet=13)
    band(k, "belt", HIPS, (0, 0, 1.036), .036, .012, .012, bones=(HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.044, .018, .040), .008, (.7, 1)), GLOW, (0, 0, 1.036), 0, .020, (HIPS, BELLY))

    # Kregoslup egzoszkieletu przechodzi w ogon: gruba nasada, zebra, przeciwwaga na koncu.
    for i, (z, bone, w) in enumerate(((1.450, CHEST, .030), (1.385, CHEST, .034), (1.320, CHEST, .036), (1.250, RIBS, .036),
                                      (1.180, BELLY, .038), (1.110, BELLY, .040))):
        y = k.ray((0, .02, z), (0, 1, 0), TORSO)[0].y
        k.add(f"spine_{i}", bone, k.hull([(-.028, w * .50, .014, 0, 3), (-.012, w, .026, 0, 3), (.012, w * .9, .026, 0, 3), (.030, w * .35, .012, 0, 3)],
                                         10), RED if i % 2 else DARK, 35, loc=(0, y + .018, z))
    path = [Vector(p) for p in ((0, .090, 1.040), (0, .225, 1.012), (0, .390, .950), (0, .560, .950), (0, .700, 1.030),
                                (0, .770, 1.140))]
    k.hose("tail", HIPS, path, [.042, .034, .027, .021, .016, .012], DARK, 8, 3)
    line = curve(path, 4)
    ribs = []
    for i in range(2, 18, 2):
        t = (line[i + 1] - line[i - 1]).normalized()
        r = .046 - .0017 * i
        ribs.append(aimed(k.lathe([(-.014, r * .82), (-.004, r * 1.18), (.008, r * 1.12), (.016, r * .8)], 8), line[i], t))
    k.add("tail_ribs", HIPS, merge(*ribs), RED, 30)
    k.add("tail_blade", HIPS, k.fin([(.700, 1.020), (.735, 1.120), (.745, 1.235), (.800, 1.330), (.835, 1.210), (.825, 1.110),
                                     (.780, 1.050)], .030, .25), RED)
    k.add("tail_light", HIPS, k.fin([(.770, 1.120), (.782, 1.215), (.802, 1.270), (.806, 1.180), (.796, 1.120)], .036, .8), GLOW)

    for side, s in SIDES:
        b = limb(side)
        cx = s * .092
        lames(k, side, s, .092, ((-54, 8), (2, 40)), 60, stretch=(1.30, 1.12, .94), grow=.006)
        arm_ring(k, "bicep", side, s, .365, .034, .008, .004, DARK, "upper_arm")
        bracer(k, side, s, .505, .700, .009, bulge=.006, floor=1.425)
        k.add(f"bracer_fin_{side}", b["forearm"], k.fin([(0, 0), (.02, .020), (.115, .034), (.165, .020), (.12, .0)], .016, .3), RED,
              loc=(s * .505, .066, 1.500), rot=(0, 0, -90 * s))
        arm_ring(k, "cuff", side, s, .712, .020)
        knuckles(k, side)
        # Udo sprintera: wypukla oslona z ostrym kantem.
        k.shell(f"cuisse_{side}", (b["thigh"],), b["thigh"], RED, [((0, .020, .77), (0, 1, .25)), ((0, 0, .650), (0, .4, -1)),
                ((0, 0, .895), (s * -.5, -.5, 1)), ((s * .055, 0, 0), (-s, 0, 0))], .010, .013,
                lambda p, n: Vector((0, -.018 * max(0, -n.y) * math.sin(math.pi * min(1, max(0, (p.z - .64) / .25))), 0)), DARK,
                .011, [((0, 0, .72), (0, .5, 1))], 12)
        k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.078, .016, .012, .014, 2), (-.030, .044, .040, 0, 2), (.020, .048, .046, 0, 2),
              (.088, .014, .012, .010, 2)], 10, front=.024), RED, 35, loc=(cx, -.046, .548))
        greave(k, side, .140, .455, .020, .009, wrap=.010, slope=.5)
        # Resor: dwa piora spiete pod kolanem i przy piecie; w luku tlok ze sprezyna srubowa.
        x = (1, 0, 0)
        k.add(f"spring_{side}1", b["shin"], ribbon([(cx, .085, .492), (cx, .178, .446), (cx, .240, .355), (cx, .248, .255),
              (cx, .198, .155), (cx, .112, .096)], .068, .016, x, 4, lambda u: .72 + .28 * math.sin(math.pi * u)), AMBER, 40)
        k.add(f"spring_leaf_{side}", b["shin"], ribbon([(cx, .100, .462), (cx, .168, .414), (cx, .214, .345), (cx, .220, .262),
              (cx, .180, .182)], .052, .012, x, 3, lambda u: .8 + .2 * math.sin(math.pi * u)), DARK, 40)
        k.add(f"spring_clamp_{side}", b["shin"], k.block((.078, .060, .044), .010), RED, loc=(cx, .092, .486), rot=(-28, 0, 0))
        k.add(f"spring_band_{side}", b["shin"], merge(
            aimed(k.block((.070, .034, .030), .007), (cx, .236, .305), (0, .06, -1)),
            aimed(k.block((.066, .046, .044), .010), (cx, .120, .102), (0, -.6, -.8))), RED)
        top, low = Vector((cx, .112, .468)), Vector((cx, .134, .128))
        axis = (low - top).normalized()
        k.add(f"piston_rod_{side}", b["shin"], aimed(k.lathe([(0, .010), ((low - top).length, .010)], 7), top, axis), DARK, 40)
        k.add(f"piston_cyl_{side}", b["shin"], aimed(k.lathe([(.010, .014), (.018, .022), (.110, .022), (.118, .014)], 9), top, axis),
              RED, 40)
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        helix = [top + axis * (.122 + .190 * i / 28) + .025 * (math.cos(TAU * i / 7) * u + math.sin(TAU * i / 7) * v)
                 for i in range(29)]
        k.hose(f"spring_{side}0", b["shin"], helix, .0062, AMBER, 4, 1)
        k.shell(f"calf_{side}", (b["shin"],), b["shin"], DARK, [((0, .030, 0), (0, -1, 0)), ((0, 0, .130), (0, 0, -1)),
                ((0, 0, .440), (0, 0, 1))], .006, .008, facet=11)
        boots(k, side, .120, RED, -.075, .040, lift=.007)


def leaper_finish(k, rig, root):
    """Krotki oszczep: grot-lisc, bursztynu brak (tylko sprezyny), przeciwwaga za dlonia."""
    merge = k.api.bm_merge
    shaft = fore(k.lathe([(-.270, .006), (-.250, .018), (-.215, .018), (-.205, .012), (-.075, .013), (-.070, .021), (.070, .021),
                          (.075, .013), (.390, .013), (.400, .026), (.425, .026), (.435, .014)], 9))
    fins = [k.fin([(.265, 0), (.250, .012), (.175, .050), (.150, .046), (.160, .012), (.150, 0)], .010, .3) for _ in range(3)]
    for i, f in enumerate(fins):
        f.transform(Matrix.Rotation(TAU * i / 3, 4, "Y"))
    head = k.fin([(-.425, .012), (-.480, .042), (-.560, .030), (-.680, 0), (-.560, -.030), (-.480, -.042), (-.425, -.012)], .022, .2)
    lug = k.fin([(-.385, .010), (-.410, .058), (-.440, .070), (-.425, .012), (-.425, -.012), (-.440, -.070), (-.410, -.058),
                 (-.385, -.010)], .016, .4)
    edge = k.fin([(-.445, .006), (-.560, .012), (-.665, 0), (-.560, -.012), (-.445, -.006)], .028, .7)
    rearm(k, root, [("baton_shaft", shaft, DARK, 40), ("baton_coil", merge(head, lug, *fins), RED, None),
                    ("baton_tip", edge, GLOW, None)], -.64)


# --------------------------------------------------------------------------- Ostrzarz (Kurogane)

def blade_dancer(k):
    """Znak: wysoki kok ze szpilami i kita, szeroka rozcieta spodnica, jeden duzy naramiennik."""
    merge = k.api.bm_merge
    k.add("helmet", HEAD, k.hull([(1.570, .050, .078, -.006), (1.606, .076, .108, -.006), (1.665, .095, .130, -.002),
                                  (1.735, .099, .132, .004), (1.800, .083, .112, .012), (1.844, .046, .064, .020)], 18, 2.0,
                                 front=.014), RED, 45)
    k.visor("face_plate", HEAD, 1.676, .097, .131, -.001, .112, 104, .007, DARK, 2.0, .014, droop=.006, count=10)
    k.visor("visor", HEAD, 1.708, .098, .132, .002, .016, 94, .015, GLOW, 2.0, .014, droop=.009, count=10)
    for s in (-1, 1):
        k.visor(f"cheek_{s}", HEAD, 1.640, .090, .122, -.003, .046, 40, .018, RED, 2.0, 0, offset=s * 50, droop=.012, count=6)
    k.visor("tiara", HEAD, 1.770, .092, .124, .008, .024, 170, .014, DARK, 2.0, .010, droop=.012, count=10)
    k.add("tiara_gem", HEAD, k.hull([(-.024, .002, .002, 0), (0, .014, .010, 0), (.030, .002, .002, 0)], 6), GLOW, loc=(0, -.144, 1.778))
    # Kok: podstawa, wiazanie, bulwa, a z niej kita lecaca lukiem na plecy.
    up = Vector((0, .42, 1)).normalized()
    foot = Vector((0, .040, 1.828))
    k.add("topknot_tie", HEAD, merge(aimed(k.lathe([(-.010, .046), (.012, .050), (.022, .034)], 12), foot, up),
                                     aimed(k.lathe([(.108, .030), (.112, .038), (.128, .038), (.132, .028)], 12), foot, up)), DARK, 40)
    k.add("crest", HEAD, aimed(k.lathe([(.018, .034), (.040, .054), (.070, .060), (.098, .048), (.114, .026)], 12), foot, up), RED, 45)
    tip = foot + up * .128
    locks = []
    for i, (dx, back, low, w) in enumerate(((0, .335, 1.500, .060), (.030, .270, 1.600, .044), (-.034, .285, 1.560, .044))):
        locks.append(ribbon([tip - up * .010, tip + up * .075 + Vector((dx * .4, .015, 0)),
                             tip + Vector((dx, .120, .070 - .02 * i)), tip + Vector((dx * 1.7, back * .72, -.080)),
                             Vector((dx * 2.2, back, low + .10)), Vector((dx * 1.4, back + .02, low))],
                            w, .024, (1, 0, 0), 3, lambda u: .55 + 1.1 * math.sin(math.pi * min(1, u * .9 + .08)) ** .8 - .45 * u))
    k.add("crest_plume", HEAD, merge(*locks), RED, 50)
    pins, gems = [], []
    for s in (-1, 1):
        a, c = foot + up * .060 + Vector((-s * .150, -.012, -.040)), foot + up * .060 + Vector((s * .215, -.022, .075))
        pins.append(k.tube([a, c], [.004, .0075], 6, 1))
        gems.append(aimed(k.lathe([(-.006, .006), (.010, .017), (.022, .017), (.050, .003)], 6), c, c - a))
    k.add("crest_pins", HEAD, merge(*pins), DARK)
    k.add("crest_pin_tips", HEAD, merge(*gems), GLOW)
    band(k, "collar", NECK, (0, .02, 1.512), .062, .012, .008, bones=COLLAR, tilt=(16, 0, 0))

    # Gorset: krotka plyta piersi, skrzyzowane poly kaftana, prazkowany gorset w talii.
    k.shell("chest_plate", CUIRASS, CHEST, RED, [((0, .01, 1.34), (0, 1, .1)), ((0, 0, 1.232), (0, .15, -1)), ((0, 0, 1.448), (0, .4, 1)),
            ((.138, 0, 1.38), (1, 0, .5)), ((-.138, 0, 1.38), (-1, 0, .5))], .010, .012,
            lambda p, n: Vector((0, -.012 * max(0, 1 - abs(abs(p.x) - .06) / .06) * max(0, -n.y), 0)), DARK, .010, facet=11)
    for i, s in ((1, 1), (0, -1)):  # poly kaftana krzyzuja sie na mostku i chowaja pod obi
        k.strap(f"lapel_{i}", CHEST, [(s * .098, -.02, 1.52), (s * .080, -.16, 1.43), (s * .010, -.2, 1.33), (s * -.058, -.2, 1.22),
                                     (s * -.092, -.16, 1.09)], .044, .010, .034 - .008 * i, DARK, TORSO, .045)
    seam(k, "chest_light", CHEST, [(-.082, -.16, 1.43), (-.046, -.2, 1.38), (-.010, -.2, 1.33), (.024, -.2, 1.275), (.058, -.2, 1.22), (.080, -.18, 1.14)],
         .0045, GLOW, TORSO, .046)
    k.shell("back_plate", CUIRASS, CHEST, RED, [((0, .03, 0), (0, -1, 0)), ((0, 0, 1.225), (0, 0, -1)), ((0, 0, 1.480), (0, 0, 1)),
            ((.125, 0, 1.38), (1, 0, .2)), ((-.125, 0, 1.38), (-1, 0, .2))], .010, .011, None, DARK, .010,
            [((0, 0, 0), (1, 0, 0))], 12)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS, CHEST), BELLY, DARK, [((0, 0, 1.085), (0, 0, -1)), ((0, 0, 1.235), (0, 0, 1))],
            .007, .008, None, None, .01, [((x, 0, 0), (1, 0, 0)) for x in (-.050, .050)], 13)
    # Obi: szeroki pas, sznur i wielka kokarda na plecach.
    band(k, "obi", HIPS, (0, 0, 1.062), .092, .020, .012, bones=(HIPS, BELLY, RIBS), mat=RED, count=22)
    band(k, "obi_cord", HIPS, (0, 0, 1.064), .018, .010, .032, bones=(HIPS, BELLY, RIBS), mat=GLOW, count=20)
    loops = []
    for s in (-1, 1):
        loops.append(ribbon([(0, .150, 1.078), (s * .090, .185, 1.150), (s * .185, .190, 1.160), (s * .215, .180, 1.085),
                             (s * .150, .175, 1.040), (0, .150, 1.060)], .078, .016, (0, 1, -.15), 3,
                            lambda u: .45 + .75 * math.sin(math.pi * u)))
        loops.append(ribbon([(s * .015, .165, 1.060), (s * .060, .210, .960), (s * .105, .255, .830), (s * .120, .300, .690)],
                            .085, .014, (1, 0, 0), 3, lambda u: .55 + .6 * u))
    k.add("obi_bow", HIPS, merge(*loops), DARK, 50)
    k.add("obi_knot", HIPS, k.block((.074, .064, .080), .018), RED, loc=(0, .168, 1.068))

    # Spodnica: cztery szerokie kliny z faldami, rozciecia na udach, swietlisty rabek.
    for side, s in SIDES:
        k.coat(f"skirt_front_{side}", side, 14, 68, 1.040, .70, (.158, .146), (.235, .235), 2.0, .034, lambda u: .02 - .10 * u,
               RED, DARK, cols=9, rows=6, seed=3 + s)
        k.coat(f"skirt_back_{side}", side, 80, 178, 1.040, .76, (.158, .146), (.250, .290), 3.5, .036,
               lambda u: -.09 * (1 - u), RED, DARK, cols=14, rows=6, seed=7 + s)
        k.coat(f"skirt_petal_{side}", side, 24, 142, 1.046, .33, (.182, .172), (.115, .115), 2.0, .012, lambda u: -.12 * abs(2 * u - 1), DARK, GLOW,
               (False, False), 8, 3, seed=4 + s)
    k.coat("skirt_apron", "L", -15, 15, 1.040, .60, (.150, .170), (.12, .17), 1.0, .008, lambda u: -.06 * abs(2 * u - 1), DARK, GLOW,
           cols=4, rows=6, seed=2)

    # Naramiennik lewy: cztery plaskie lamy jak sode; prawy bark tylko w opasce.
    for i in range(4):
        x0 = .175 + .062 * i

        def lame(u, v, i=i, x0=x0):
            a = math.radians(-66 + 132 * u)
            r = .098 + .010 * i + .012 * v
            return x0 + .078 * v, r * 1.12 * math.sin(a), r * math.cos(a) * (1 - .05 * v)
        k.add(f"shoulder_pad_L" if i == 0 else f"shoulder_lame_{i}_L", "DEF-upper_arm.L", k.patch(lame, 6, 2, .012, 1), (RED, DARK), 40,
              (0, .066, 1.446))
    k.add("shoulder_boss_L", "DEF-upper_arm.L", aimed(k.lathe([(-.012, .036), (.006, .036), (.012, .026)], 10), (.232, .066, 1.556), (.1, 0, 1)),
          GLOW)
    lames(k, "R", -1, .082, ((-46, 34),), 56, stretch=(1.2, 1.1, .95), name="shoulder_cap")
    for i, x in enumerate((.330, .372, .414)):
        arm_ring(k, f"sleeve_wrap_{i}", "R", -1, x, .030, .007, .003, DARK if i % 2 else RED, "upper_arm")
    for side, s in SIDES:
        b = limb(side)
        arm_ring(k, "elbow", side, s, .478, .034, .010)
        bracer(k, side, s, .510, .705, .008, bulge=.004, floor=1.415)
        arm_ring(k, "cuff", side, s, .715, .024)
        knuckles(k, side)
        k.shell(f"thigh_wrap_{side}", (b["thigh"],), b["thigh"], DARK, [((0, 0, .66), (0, 0, -1)), ((0, 0, .80), (0, 0, 1))], .007, .008,
                None, None, .01, [((0, 0, .71), (s * .3, 0, 1)), ((0, 0, .755), (-s * .3, 0, 1))])
        k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.060, .016, .012, .010, 2), (-.020, .042, .038, 0, 2), (.022, .042, .040, 0, 2),
              (.070, .012, .010, .010, 2)], 10, front=.016), RED, 35, loc=(s * .092, -.044, .545))
        greave(k, side, .140, .460, .018, .009, wrap=.015, slope=.4, grooves=(.300,))
        boots(k, side, .120, RED, -.080, .026, lift=.007)
    # Druga klinga w lewej dloni: ukladana w pozie T, wzdluz zacisnietej piesci.
    grip, guard, blade, edge = _short_blade(k)
    m = Matrix.Translation((.850, .040, 1.398)) @ k.api._enemy_rot(-34, 0, 40)
    for name, bm, mat, smooth in (("blade_guard_L", k.api.bm_merge(grip, guard), DARK, 40), ("blade_L", blade, RED, None),
                                  ("blade_edge_L", edge, GLOW, None)):
        bm.transform(m)
        k.add(name, "DEF-hand.L", bm, mat, smooth)


def _short_blade(k, curve_z=.020):
    """Krotka klinga: glownia z lekkim lukiem i osobna swiecaca krawedz tnaca (os -Y, ostrze ku -Z)."""
    grip = fore(k.lathe([(-.100, .010), (-.092, .021), (-.078, .021), (-.070, .016), (.058, .018), (.064, .018)], 9))
    guard = fore(k.lathe([(.062, .040), (.074, .044), (.084, .024)], 10))
    guard.transform(Matrix.Diagonal((.62, 1, 1.15, 1)))
    blade = k.fin([(-.080, .020), (-.220, .026), (-.360, .030), (-.500, .010 - curve_z), (-.430, -.018), (-.300, -.026),
                   (-.180, -.026), (-.080, -.022)], .016, .25)
    edge = k.fin([(-.095, -.016), (-.200, -.021), (-.320, -.021), (-.430, -.013), (-.500, .006 - curve_z), (-.440, -.026),
                  (-.310, -.036), (-.190, -.036), (-.095, -.030)], .010, .5)
    return grip, guard, blade, edge


def blade_dancer_finish(k, rig, root):
    """Prawa klinga w wezle `baton` (lewa powstaje w stroju, na dloni)."""
    merge = k.api.bm_merge
    grip, guard, blade, edge = _short_blade(k)
    rearm(k, root, [("baton_shaft", merge(grip, guard), DARK, 40), ("baton_coil", blade, RED, None), ("baton_tip", edge, GLOW, None)], -.46)


# --------------------------------------------------------------------------- Cien (Chor)

def shade(k):
    """Znak: wysoki kaptur ze zwisajacym szpicem, w srodku pustka z pionowa szczelina; ponizej same strzepy."""
    merge = k.api.bm_merge
    half = [(0, 1.940), (.036, 1.896), (.074, 1.838), (.101, 1.768), (.108, 1.690), (.098, 1.615), (.070, 1.552), (0, 1.522)]
    outline = half + [(-x, z) for x, z in reversed(half[1:-1])]
    rows = []
    for sx, sz, y, dz, slant in ((.70, .78, -.092, 0, .5), (.90, .93, -.180, 0, 1), (1.0, 1.0, -.174, 0, 1), (1.17, 1.03, -.086, .004, .7),
                                 (1.27, 1.02, .012, .004, .4), (1.18, .92, .104, .006, .2), (.82, .66, .166, .010, 0), (.32, .26, .190, .010, 0)):
        rows.append([(x * sx, y - .30 * slant * max(-.08, z - 1.72) + .16 * abs(x) * slant, 1.72 + (z - 1.72) * sz + dz) for x, z in outline])
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in r] for r in rows]
    n = len(outline)
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    k.add("hood", HEAD, bm, DARK, 55)
    k.hose("hood_binding", HEAD, [Vector(p) + Vector((0, -.004, 0)) for p in rows[1]] + [Vector(rows[1][0]) + Vector((0, -.004, 0))],
           .0052, RED, 4, 1)
    k.hose("hood_peak", HEAD, [(0, -.030, 1.900), (0, .075, 1.985), (0, .200, 1.985), (0, .305, 1.900), (0, .345, 1.800)],
           [.074, .060, .036, .018, .004], DARK, 9, 3)
    k.add("hood_void", HEAD, k.hull([(1.56, .052, .082, -.020), (1.62, .084, .116, -.012), (1.72, .092, .128, -.004), (1.80, .080, .110, .0),
                                     (1.845, .046, .062, .006)], 14), DARK, 60)
    k.add("eye_slit", HEAD, k.hull([(-.074, .0015, .004, 0), (-.030, .0060, .007, 0), (.025, .0085, .008, 0), (.074, .0015, .004, 0)], 6), GLOW,
          loc=(0, -.137, 1.706), rot=(-3, 0, 0))
    band(k, "collar", NECK, (0, .02, 1.510), .070, .018, .012, bones=COLLAR, tilt=(18, 0, 0))

    # Tulow owiniety pasami tkaniny, zadnych plyt.
    for i, (z, t, w) in enumerate(((1.395, 24, .062), (1.340, -20, .058), (1.275, 16, .058), (1.215, -13, .056), (1.155, 11, .054),
                                   (1.095, -9, .054))):
        band(k, f"wrap_{i}", (CHEST, CHEST, CHEST, RIBS, BELLY, BELLY)[i], (0, .015, z), w, .010, .005 + .003 * (i % 2), bones=TORSO,
               tilt=(0, t, 0), count=18)
    seam(k, "seam_chest", CHEST, [(.060, -.2, 1.440), (.035, -.2, 1.375), (.050, -.2, 1.330), (.016, -.2, 1.262)], .0045, GLOW, CUIRASS, .022)
    band(k, "belt", HIPS, (0, 0, 1.036), .030, .012, .014, bones=(HIPS, BELLY), tilt=(0, -6, 0), mat=RED)
    k.add("belt_knot", HIPS, k.block((.040, .040, .046), .012), RED, loc=(-.062, -.142, 1.042))

    # Poszarpana narzutka na barkach i szal opadajacy na piers.
    k.cape("mantle", 1.505, .36, .178, .055, .110, .050, 4.5, .016, DARK, None, 18, 5, .66, True, lambda u: .10 * (1 - abs(u)) + .03 * math.sin(9 * u),
           .075, 11)
    k.cape("mantle_top", 1.525, .19, .150, .060, .085, .040, 3.5, .012, DARK, None, 14, 3, .80, True, lambda u: .04 * math.cos(7 * u), .050, 5)
    scarf = [ribbon([(x, -.105, 1.490), (x * 1.3, -.165, 1.400), (x * 1.5, -.178, 1.280), (x * 1.2, -.165, low)], w, .012, (1, .1 * x, 0), 3,
                    lambda u: .7 + .6 * u - .9 * max(0, u - .75) * 3) for x, low, w in ((.044, 1.120, .070), (-.034, 1.190, .058))]
    k.add("scarf", CHEST, merge(*scarf), DARK, 50)

    # Strzepy od pasa: waskie, roznej dlugosci, spiczaste.
    rags = (("L", 6, 30, .64), ("L", 36, 62, .90), ("L", 70, 98, .72), ("L", 106, 138, .97), ("L", 146, 176, .84),
            ("R", 10, 38, .86), ("R", 46, 70, .60), ("R", 78, 108, .94), ("R", 118, 146, .74), ("R", 152, 179, .99))
    for i, (side, a0, a1, length) in enumerate(rags):
        k.coat(f"rag_{i}", side, a0, a1, 1.045, length - .10, (.150 + .006 * (i % 2), .138 + .006 * (i % 2)), (.070, .085), 1.0, .012,
               lambda u: .10 * (1 - abs(2 * u - 1)) , DARK, RED if i in (1, 7) else None, (False, False), 4, 6, tatter=.045, seed=20 + i)
    k.strap("seam_cloak", CHEST, [(0, .3, 1.46), (0, .3, 1.36), (0, .3, 1.24)], .010, .006, .060, GLOW, TORSO)

    for side, s in SIDES:
        b = limb(side)
        # Postrzepiony rekaw rozszerza sie ku dloni; spod niego dlugie szpony.
        cuff = []
        for i in range(12):
            a = TAU * i / 12
            jag = (.0, .050, .018, .075, .010, .040, .060, .005, .085, .022, .048, .012)[i]
            cuff.append((a, jag))
        bm = bmesh.new()
        rings = []
        for x, r, j in ((.470, .056, 0), (.560, .064, 0), (.660, .076, 0), (.735, .090, 1)):
            rings.append([bm.verts.new((x + jag * j, .066 + r * .92 * math.cos(a), 1.438 + r * math.sin(a))) for a, jag in cuff])
        inner = [bm.verts.new(v.co + Vector((-.012, 0, 0)) - (v.co - Vector((v.co.x, .066, 1.438))) * .10) for v in rings[-1]]
        deep = [bm.verts.new((.600, .066 + .058 * math.cos(a), 1.438 + .060 * math.sin(a))) for a, _ in cuff]
        for p, q in zip([*rings, inner], [*rings[1:], inner, deep]):
            for i in range(12):
                j = (i + 1) % 12
                bm.faces.new((p[i], p[j], q[j], q[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if s < 0:
            k.mirror(bm)
        k.add(f"arm_ext_{side}", b["forearm"], bm, DARK, 50)
        for i, x in enumerate((.300, .355, .410)):
            band(k, f"arm_wrap_{i}_{side}", b["upper_arm"], (s * x, .066, 1.441), .036, .007, .003, (1, 0, 0), DARK, (b["upper_arm"],), 12,
                   (0, 0, 14 if i % 2 else -14))
        k.add(f"arm_seam_{side}", b["forearm"], k.tube([(s * .50, .066, 1.500), (s * .60, .066, 1.508), (s * .70, .066, 1.522)], .0042, 4, 1), GLOW)
        claws = [k.tube([(s * .775, y, 1.462), (s * .850, y * 1.05, 1.490), (s * .950, y * 1.12, 1.478), (s * (1.050 - .02 * i), y * 1.10, 1.420)],
                        [.010, .014, .011, .001], 5, 2) for i, y in enumerate((.018, .066, .114))]
        k.add(f"claw_{side}_0", b["hand"], merge(*claws), RED, 40)
        for i, z in enumerate((.690, .760, .830)):
            band(k, f"thigh_wrap_{i}_{side}", b["thigh"], (s * .092, 0, z), .046, .008, .004, bones=(b["thigh"],), count=12, tilt=(0, 10 - 20 * (i % 2), 0))
        k.shell(f"shin_plate_{side}", (b["shin"],), b["shin"], DARK, [((0, 0, .130), (0, 0, -1)), ((0, 0, .450), (0, -.4, 1))], .007, .009, None,
                None, .01, [((0, 0, z), (s * .25, .1 * i, 1)) for i, z in enumerate((.205, .280, .355))])
        boots(k, side, .120, DARK, -.080, .034, lift=.007)


def shade_finish(k, rig, root):
    """Zakrzywiona drzazga: ciemna klinga-sierp z cienka swiecaca krawedzia."""
    grip = fore(k.lathe([(-.120, .004), (-.100, .015), (.060, .017), (.070, .028), (.082, .014)], 8))
    blade = k.fin([(-.070, .016), (-.180, .030), (-.300, .026), (-.410, -.010), (-.500, -.085), (-.430, -.048), (-.330, -.018),
                   (-.200, -.010), (-.070, -.014)], .014, .25)
    edge = k.fin([(-.110, -.006), (-.200, -.004), (-.325, -.012), (-.425, -.042), (-.505, -.092), (-.430, -.062), (-.330, -.030),
                  (-.205, -.021), (-.110, -.020)], .010, .6)
    rearm(k, root, [("baton_shaft", k.api.bm_merge(grip, blade), DARK, 35), ("baton_tip", edge, GLOW, None)], -.46)


# --------------------------------------------------------------------------- Szczur tunelowy (Bulwar)

def tunnel_rat(k):
    """Znak: wielka lampa nad ryjkiem maski z dwoma filtrami, "uszy" ochronnikow, garb z wora i ogon z kabla."""
    merge = k.api.bm_merge
    k.add("hood", HEAD, k.hull([(1.545, .104, .124, .010), (1.600, .130, .148, .004), (1.690, .142, .160, .004), (1.765, .138, .156, .010),
                                (1.830, .112, .128, .018), (1.872, .062, .076, .026)], 16, 2.1), DARK, 45)
    # Maska: twarz, ryjek, dwa puszkowate filtry pod katem.
    face = k.hull([(1.560, .058, .070, -.075), (1.600, .090, .092, -.075), (1.680, .108, .098, -.072), (1.750, .110, .096, -.064),
                   (1.785, .090, .084, -.056)], 14, 2.3)
    snout = aimed(k.lathe([(-.030, .072), (.012, .066), (.034, .052), (.040, .036)], 12), (0, -.172, 1.625), (0, -1, -.28))
    k.add("mask", HEAD, merge(face, snout), RED, 38)
    k.add("mask_valve", HEAD, aimed(k.lathe([(.036, .034), (.052, .034), (.058, .022)], 10), (0, -.172, 1.625), (0, -1, -.28)), DARK, 30)
    cans, caps, bands = [], [], []
    for s in (-1, 1):
        p, d = Vector((s * .066, -.158, 1.612)), Vector((s * .80, -.52, -.34)).normalized()
        cans.append(aimed(k.lathe([(-.020, .034), (.020, .036), (.026, .056), (.052, .058), (.056, .053), (.064, .053), (.068, .058),
                                   (.096, .058), (.102, .050)], 12), p, d))
        caps.append(aimed(k.lathe([(.098, .046), (.110, .044), (.112, .030)], 12), p, d))
    k.add("mask_filter", HEAD, merge(*cans), DARK, 30)
    k.add("filter_cap", HEAD, merge(*caps), AMBER, 30)
    for s, label in ((-1, "R"), (1, "L")):
        p, n = oval(.110, .097, -.066, 1.722, s * 32)
        k.add(f"lens_frame_{label}", HEAD, aimed(k.lathe([(-.016, .049), (.012, .049), (.018, .042), (.010, .038)], 12), p, n), DARK, 30)
        k.add(f"lens_{label}", HEAD, aimed(k.lathe([(-.010, .039), (.011, .037), (.018, .022)], 12), p, n), GLOW, 40)
        # Ochronniki sluchu uniesione na palaku: szczurze uszy.
        ear = Vector((s * .118, .006, 1.884))
        d = Vector((s * .42, -.88, .10))
        k.add(f"ear_{label}", HEAD, aimed(k.lathe([(-.026, .040), (-.016, .064), (.012, .066), (.020, .058)], 12), ear, d), RED, 35)
        bands.append(aimed(k.lathe([(.014, .044), (.026, .040), (.028, .024)], 10), ear, d))
    bands.append(k.tube([(-.128, .012, 1.850), (-.080, .016, 1.905), (0, .018, 1.922), (.080, .016, 1.905), (.128, .012, 1.850)], .010, 6, 2))
    k.add("ear_band", HEAD, merge(*bands), DARK, 40)
    # Lampa czolowa na tasmie.
    k.visor("lamp_strap", HEAD, 1.800, .127, .143, .014, .034, 300, .008, AMBER, 2.1, count=14)
    lamp, aim = Vector((0, -.150, 1.822)), Vector((0, -1, -.10))
    k.add("lamp_housing", HEAD, aimed(k.lathe([(-.030, .040), (-.018, .056), (.030, .066), (.052, .070), (.058, .060)], 14), lamp, aim), RED, 35)
    k.add("lamp_lens", HEAD, aimed(k.lathe([(.044, .059), (.056, .055), (.066, .034)], 14), lamp, aim), GLOW, 45)
    k.add("lamp_hood", HEAD, k.patch(lambda u, v: (.078 * math.sin(math.radians(-80 + 160 * u)), -.198 - .050 * v,
                                                   1.820 + .078 * math.cos(math.radians(-80 + 160 * u))), 7, 1, .010), DARK, 40)
    band(k, "collar", NECK, (0, .02, 1.500), .090, .030, .014, bones=COLLAR, tilt=(16, 0, 0), mat=RED)

    # Kurtka: miekka, pofaldowana, polatana.
    def crumple(p, n):
        return (.012 * noise.noise(p * 9) + .006 * math.sin(p.z * 70 + 3 * p.x)) * (.35 if p.z > 1.29 else 1)
    k.shell("jacket", TORSO, CHEST, RED, [((0, 0, 1.050), (0, 0, -1)), ((0, 0, 1.480), (0, .2, 1)), ((.165, 0, 0), (1, 0, 0)), ((-.165, 0, 0), (-1, 0, 0))],
            .022, .012, crumple, None, .012, (), 21, skin=True)
    x, z, w, h = -.074, 1.150, .044, .040  # bursztynowa lata z przekrzywionym brzegiem
    k.shell("patch_0", TORSO, BELLY, AMBER, [((0, -.02, 0), (0, 1, 0)), ((x + w, 0, z), (1, 0, .2)), ((x - w, 0, z), (-1, 0, -.2)),
            ((x, 0, z + h), (-.2, 0, 1)), ((x, 0, z - h), (.2, 0, -1))], .042, .008, None, None, facet=14)
    seam(k, "zipper", CHEST, [(0, -.2, 1.44), (0, -.2, 1.35), (0, -.2, 1.27)], .009, DARK, TORSO, .038)
    for side, s in SIDES:
        k.coat(f"jacket_hem_{side}_0", side, 6, 86, 1.070, .24, (.172, .158), (.055, .050), 2.0, .014, None, RED, DARK, (True, False), 7, 3, seed=3 + s)
        k.coat(f"jacket_hem_{side}_1", side, 90, 178, 1.070, .26, (.172, .158), (.055, .060), 2.5, .014, None, RED, DARK, (False, False), 7, 3, seed=6 + s)
    band(k, "belt", HIPS, (0, 0, 1.050), .050, .014, .034, bones=(HIPS, BELLY), tilt=(0, 5, 0))
    k.on_body("belt_buckle", HIPS, k.block((.060, .020, .056), .008), AMBER, (0, 0, 1.050), 0, .042, (HIPS, BELLY))
    for i, angle in enumerate((-58, 52, 84)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.066, .050, .090), .012, (.9, .9)), DARK, (0, 0, 1.005), angle, .040, (HIPS, BELLY))

    # Wor-garb: nierowna bryla za glowa, zawiazana u gory, pod nia zrolowany koc, z boku wygieta rura.
    sack = k.hull([(1.170, .110, .070, .195, 2.6), (1.200, .172, .118, .210, 2.6), (1.320, .205, .150, .240, 2.4), (1.450, .200, .150, .245, 2.3),
                   (1.560, .160, .125, .230, 2.2), (1.640, .100, .085, .205, 2.0), (1.668, .062, .056, .200, 2.0)], 14)
    for v in sack.verts:
        v.co += Vector((v.co.x, v.co.y - .22, 0)).normalized() * .026 * noise.noise(v.co * 8)
    k.add("sack", CHEST, sack, DARK, 42)
    k.add("sack_tie", CHEST, aimed(k.lathe([(-.016, .070), (-.006, .078), (.010, .078), (.018, .068)], 10), (0, .200, 1.668), (0, -.05, 1)), AMBER, 40)
    k.add("sack_top", CHEST, aimed(k.lathe([(0, .056), (.040, .092), (.070, .076), (.052, .030)], 9), (0, .200, 1.676), (.10, .15, 1)), DARK, 30)
    def sewn(a0, a1, z0, z1):
        return k.patch(lambda u, v: (.214 * math.sin(math.radians(a0 + (a1 - a0) * u)), .242 + .166 * math.cos(math.radians(a0 + (a1 - a0) * u)),
                                     z0 + (z1 - z0) * v + .012 * u), 3, 2, .016)
    k.add("sack_patch", CHEST, sewn(-34, 12, 1.300, 1.425), RED)
    k.add("sack_stitch", CHEST, merge(*(aimed(k.block((.030, .008, .012), 0), Vector((.214 * math.sin(math.radians(a)), .242 + .168 * math.cos(math.radians(a)), z)),
                                              (math.sin(math.radians(a)), math.cos(math.radians(a)), 0))
                                        for a, z in ((-36, 1.340), (-36, 1.390), (15, 1.350), (15, 1.400)))), AMBER)
    k.add("bedroll", CHEST, aimed(k.lathe([(-.200, .030), (-.196, .056), (.196, .056), (.200, .030)], 12), (0, .235, 1.130), (1, 0, .04)), RED, 40)
    k.add("bedroll_straps", CHEST, merge(*(aimed(k.lathe([(-.016, .061), (.016, .061)], 12), (x, .235, 1.130 + .04 * x), (1, 0, .04)) for x in (-.110, .110))),
          DARK, 40)
    pipe = [(-.120, .300, 1.200), (-.225, .300, 1.290), (-.245, .275, 1.480), (-.215, .235, 1.680), (-.225, .190, 1.800)]
    k.hose("pipe", CHEST, pipe, .027, RED, 9, 3)
    k.add("pipe_mouth", CHEST, merge(aimed(k.lathe([(-.020, .032), (-.012, .038), (.018, .044), (.022, .030)], 10), pipe[-1], (-.10, -.40, 1)),
                                     *(aimed(k.lathe([(-.010, .034), (.010, .034)], 10), p, d) for p, d in ((pipe[2], (.05, -.1, 1)), (pipe[3], (.0, -.2, 1))))),
          DARK, 35)
    for s in (-1, 1):
        k.strap(f"sack_strap_{s}", CHEST, [(s * .105, .10, 1.500), (s * .110, .0, 1.530), (s * .110, -.10, 1.455), (s * .126, -.12, 1.375), (s * .165, -.03, 1.315)],
                .034, .010, .036, DARK, CUIRASS)

    # Ogon z grubego przewodu, coraz cienszy, z wyrwana wtyczka.
    tail = [Vector(p) for p in ((0, .120, 1.010), (.015, .235, .860), (.050, .360, .690), (.095, .510, .600), (.110, .680, .620), (.080, .820, .720), (.060, .880, .840))]
    for i, (a, z, r0, r1) in enumerate(((0, 3, .036, .028), (2, 5, .027, .020), (4, 7, .019, .014))):
        part = tail[a:z]
        k.hose(f"tail_{i}", HIPS, part, [r0 + (r1 - r0) * j / (len(part) - 1) for j in range(len(part))], DARK, 7, 3)
    k.add("tail_bands", HIPS, merge(*(aimed(k.lathe([(-.018, r), (.018, r)], 8), tail[i], tail[i + 1] - tail[i - 1]) for i, r in ((1, .040), (2, .034), (4, .026)))),
          AMBER, 40)
    k.add("tail_plug", HIPS, merge(aimed(k.lathe([(-.020, .018), (-.006, .030), (.040, .030), (.050, .022)], 9), tail[6], (-.1, .35, 1)),
                                   *(aimed(k.lathe([(.046, .006), (.088, .005)], 5), tail[6] + Vector((dx, 0, 0)), (-.1, .35, 1)) for dx in (-.013, .013))), RED, 35)

    for side, s in SIDES:
        b = limb(side)
        k.shell(f"sleeve_{side}", (b["upper_arm"],), b["upper_arm"], RED, [((s * .200, 0, 0), (-s, 0, 0)), ((s * .455, 0, 0), (s, 0, 0))], .018, .012,
                lambda p, n: .008 * math.sin(p.x * 70), facet=17)
        lames(k, side, s, .100, ((-50, 22),), 58, mat=(DARK, AMBER if s < 0 else DARK), stretch=(1.15, 1.15, .95))
        arm_ring(k, "elbow_tape", side, s, .474, .052, .010, .018, AMBER if s > 0 else DARK)
        k.shell(f"glove_{side}", (b["forearm"],), b["forearm"], DARK, [((s * .520, 0, 0), (-s, 0, 0)), ((s * .735, 0, 0), (s, 0, 0))], .014, .012,
                lambda p, n: .016 * max(0, 1 - abs(abs(p.x) - .545) / .05), facet=12)
        knuckles(k, side, DARK, .010)
        k.shell(f"thigh_plate_{side}", (b["thigh"],), b["thigh"], DARK, [((0, 0, .600), (0, 0, -1)), ((0, 0, .860), (0, 0, 1))], .014, .010,
                lambda p, n: .007 * math.sin(p.z * 90 + p.x * 20), facet=14)
        knee(k, side, s, .064, .070, .054, 3.5, .006)
        band(k, f"knee_strap_{side}", b["shin"], (s * .092, 0, .500), .024, .008, .010, bones=(b["shin"], b["thigh"]), count=12)
        boots(k, side, .130, DARK, -.060, .0, RED, .014)
        k.shell(f"boot_shaft_{side}", (b["shin"], b["foot"]), b["shin"], RED, [((0, 0, .105), (0, 0, -1)), ((0, 0, .335), (0, 0, 1))], .020, .012, facet=15)
        band(k, f"boot_cuff_{side}", b["shin"], (s * .092, .030, .330), .050, .014, .022, bones=(b["shin"],), count=12, mat=DARK)


def tunnel_rat_finish(k, rig, root):
    """Szpikulec z preta zbrojeniowego: owijka, karby i rozklepany grot z haczykiem."""
    merge = k.api.bm_merge
    shaft = fore(k.lathe([(-.120, .020), (-.112, .030), (-.090, .030), (-.084, .022), (.070, .024), (.076, .038), (.092, .038), (.100, .017),
                          (.140, .015), (.146, .020), (.156, .020), (.162, .015), (.200, .015), (.206, .020), (.216, .020), (.222, .014), (.300, .013)], 8))
    head = k.fin([(-.280, .012), (-.310, .030), (-.380, .020), (-.470, 0), (-.390, -.014), (-.340, -.020), (-.300, -.052), (-.285, -.044), (-.292, -.012)], .018, .3)
    edge = k.fin([(-.325, .010), (-.380, .010), (-.455, 0), (-.390, -.006), (-.325, -.008)], .024, .7)
    wrap = [fore(k.lathe([(z - .010, .029), (z + .010, .029)], 8)) for z in (-.050, -.015, .020)]
    rearm(k, root, [("baton_shaft", shaft, DARK, 35), ("baton_coil", merge(head, *wrap), RED, None), ("baton_tip", edge, GLOW, None)], -.45)


# --------------------------------------------------------------------------- Lancuchowiec (Bulwar)

def chainer(k):
    """Znak: barki jak portowe odbojnice, wielkie ogniwa przez piers i na lewym przedramieniu, hak na lancuchu."""
    merge = k.api.bm_merge
    # Niski kask dokera z rondem, twarz w ciemnej kominiarce, glowa wcisnieta w kark.
    k.add("balaclava", HEAD, k.hull([(1.560, .070, .092, -.002), (1.610, .092, .122, -.004), (1.690, .101, .134, -.002), (1.760, .102, .130, .002)], 14, 2.1),
          DARK, 45)
    k.add("helmet", HEAD, k.hull([(1.728, .126, .150, .006), (1.752, .128, .152, .006), (1.800, .114, .136, .010), (1.842, .076, .094, .014),
                                  (1.856, .034, .044, .016)], 18, 2.1), RED, 40)
    brim = k.hull([(1.716, .142, .168, .002), (1.724, .152, .180, -.002), (1.734, .150, .178, -.002), (1.742, .128, .152, .006)], 18, 2.1, front=.030)
    k.add("helmet_brim", HEAD, brim, DARK, 35)
    k.add("helmet_ridge", HEAD, k.fin([(-.130, 1.772), (-.080, 1.836), (0, 1.874), (.090, 1.850), (.158, 1.770), (.10, 1.77), (-.08, 1.77)], .044, .6), AMBER)
    k.visor("visor", HEAD, 1.682, .102, .135, -.002, .026, 108, .013, GLOW, 2.1, droop=.004, count=9)
    k.visor("brow", HEAD, 1.682, .102, .135, -.002, .054, 136, .007, DARK, 2.1, droop=.004, count=9)
    k.visor("jaw_guard", HEAD, 1.614, .093, .123, -.004, .066, 120, .020, RED, 2.1, droop=-.010, count=10)
    for i, x in enumerate((-.036, -.012, .012, .036)):
        k.add(f"jaw_slot_{i}", HEAD, k.block((.010, .012, .036), 0), DARK, loc=(x, -.147 + abs(x) * .18, 1.614))
    for s, label in ((-1, "R"), (1, "L")):
        p, n = oval(.102, .135, -.002, 1.665, s * 96)
        k.add(f"ear_cup_{label}", HEAD, aimed(k.lathe([(-.010, .044), (.020, .044), (.030, .032)], 10), p, n), DARK, 35)
    band(k, "collar", NECK, (0, .02, 1.512), .080, .030, .016, bones=COLLAR, tilt=(14, 0, 0), mat=DARK)
    for s, label in ((-1, "R"), (1, "L")):
        k.shell(f"neck_muscle_{label}", (CHEST, f"DEF-shoulder.{label}", NECK), CHEST, DARK, [((0, 0, 1.462), (0, 0, -1)), ((s * .035, 0, 0), (-s, 0, 0)),
                ((s * .185, 0, 0), (s, 0, 0))], .020, .012, lambda p, n: .030 * math.sin(math.pi * min(1, max(0, (abs(p.x) - .03) / .15))), facet=16)

    # Kamizelka sztauerska: gruba, pikowana, z bursztynowymi pasami odblaskowymi.
    k.shell("chest_plate", (*CUIRASS, BELLY), CHEST, RED, [((0, 0, 1.172), (0, 0, -1)), ((0, 0, 1.478), (0, .15, 1)), ((.160, 0, 1.4), (1, 0, .15)),
            ((-.160, 0, 1.4), (-1, 0, .15))], .028, .020, None, DARK, .013,
            [((0, 0, z), (0, 0, 1)) for z in (1.262, 1.365)], 17)
    for s, label in ((-1, "R"), (1, "L")):
        k.strap(f"vest_stripe_{label}", CHEST, [(s * .098, -.2, 1.225), (s * .100, -.2, 1.32), (s * .102, -.15, 1.43), (s * .104, -.04, 1.52), (s * .104, .08, 1.52),
                                               (s * .100, .20, 1.42), (s * .094, .2, 1.30), (s * .090, .2, 1.225)], .034, .008, .052, AMBER, CUIRASS, .055)
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, 0, 1.055), (0, 0, -1)), ((0, 0, 1.190), (0, 0, 1))], .012, .012, facet=26)
    band(k, "belt", HIPS, (0, 0, 1.028), .076, .020, .016, bones=(HIPS, BELLY))
    k.on_body("belt_plate", HIPS, k.block((.130, .024, .092), .012), RED, (0, 0, 1.028), 0, .030, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.070, .016, .040), .006), AMBER, (0, 0, 1.028), 0, .054, (HIPS, BELLY))
    for i, angle in enumerate((-70, 66, 100)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.074, .052, .098), .012, (.92, .9)), DARK, (0, 0, .985), angle, .030, (HIPS, BELLY))

    # Lancuch przez piers i plecy: lezy na kamizelce, spiety kolem na lewym barku.
    guides = [(.128, .03, 1.545), (.112, -.10, 1.480), (.060, -.2, 1.390), (-.010, -.2, 1.310), (-.080, -.2, 1.235), (-.145, -.08, 1.170), (-.160, .02, 1.165)]
    back = [(-.150, .10, 1.190), (-.090, .2, 1.260), (-.010, .22, 1.350), (.065, .22, 1.440), (.115, .13, 1.520), (.128, .03, 1.545)]

    def lay(points, lift):
        out = []
        for p in curve(points, 5):
            h, nrm = k.surface(p, TORSO)
            out.append(h + nrm * lift)
        for _ in range(2):
            out = [out[0]] + [(out[i - 1] + 2 * out[i] + out[i + 1]) / 4 for i in range(1, len(out) - 1)] + [out[-1]]
        return out

    def outward(p):
        return k.surface(p, TORSO)[1]
    k.add("sling_link_0", CHEST, merge(chain(lay(guides, .078), outward, .074, .054, .0110, 6, 4), chain(lay(back, .078), outward, .074, .054, .0110, 6, 4)), DARK, 60)
    k.add("sling_ring", CHEST, aimed(k.lathe([(-.012, .030), (-.012, .050), (.012, .050), (.012, .030), (-.012, .030)], 12), (.122, -.015, 1.595), (.45, -.25, 1)), AMBER, 40)
    # Zapasowy hak przypiety do pasa z tylu.
    k.add("spare_hook", HIPS, merge(k.tube([(-.075, .150, 1.010), (-.075, .185, .930), (-.060, .190, .840), (.000, .190, .790), (.055, .190, .830), (.062, .190, .890)],
                                           [.017, .018, .020, .019, .014, .003], 7, 2),
                                    aimed(k.lathe([(-.014, .020), (-.014, .036), (.014, .036), (.014, .020), (-.014, .020)], 10), (-.075, .150, 1.020), (1, 0, 0))), RED, 45)

    for side, s in SIDES:
        b = limb(side)
        # Odbojnica: gruba guma w trzech pierscieniach, z ciemnymi rowkami i sruba.
        lames(k, side, s, .166, ((-68, -6), (-8, 32), (29, 62)), 70, (.192, .066, 1.436), .008, thick=.026, stretch=(1.08, 1.12, .96))
        k.add(f"pauldron_{side}", b["upper_arm"], aimed(k.lathe([(-.020, .040), (.012, .040), (.020, .028), (.026, .012)], 8), (s * .240, .066, 1.601), (s * .22, 0, 1)),
              AMBER, 30)
        arm_ring(k, "elbow", side, s, .478, .046, .014, .008)
        knuckles(k, side, RED, .010)
        k.shell(f"thigh_plate_{side}", (b["thigh"],), b["thigh"], DARK, [((0, 0, .610), (0, 0, -1)), ((0, 0, .870), (0, 0, 1))], .014, .012,
                lambda p, n: .006 * math.sin(p.z * 70 + p.x * 25), facet=17)
        k.add(f"cargo_{side}", b["thigh"], k.block((.036, .110, .120), .012, (.9, .95)), RED, loc=(s * .192, -.012, .760), rot=(0, s * -5, 0))
        knee(k, side, s, .068, .074, .056, 3.8, .004)
        greave(k, side, .175, .450, .010, .018, grooves=(.250, .330))
        boots(k, side, .130, RED, -.050, .0, lift=.014)
        band(k, f"ankle_{side}", b["shin"], (s * .092, .035, .150), .070, .014, .018, bones=(b["shin"], b["foot"]), count=12)
    # Prawe przedramie w rekawicy, lewe owiniete lancuchem.
    bracer(k, "R", -1, .500, .720, .018, bulge=.008, floor=1.380, grooves=(.570, .645))
    arm_ring(k, "cuff", "R", -1, .725, .034, .016, .012)
    k.shell("sleeve_L", ("DEF-forearm.L",), "DEF-forearm.L", DARK, [((.500, 0, 0), (-1, 0, 0)), ((.735, 0, 0), (1, 0, 0))], .012, .010, facet=18)

    def off_arm(p):
        return Vector((0, p.y - .066, p.z - 1.436))
    k.add("chain_coil_0", "DEF-forearm.L", chain(tube_wrap((.545, .066, 1.436), (.082, .088), 2.5, .072, 12, -.8), off_arm, .072, .052, .0110, 6, 4), RED, 60)


def chainer_finish(k, rig, root):
    """Bron: petla w piesci, piec wielkich ogniw i kuty hak z zadziorem."""
    merge = k.api.bm_merge
    grip = fore(k.lathe([(-.085, .016), (-.075, .030), (-.055, .030), (-.048, .022), (.045, .022), (.052, .034), (.070, .034), (.080, .016)], 9))
    links = chain([(0, -.070, 0), (0, -.500, 0)], lambda p: (0, 0, 1), .092, .062, .0130, 8, 4)
    eye = fore(k.lathe([(-.016, .024), (-.016, .046), (.016, .046), (.016, .024), (-.016, .024)], 10))
    eye.transform(Matrix.Translation((0, -.530, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    hook = k.tube([(0, -.560, .000), (0, -.640, .010), (0, -.740, -.020), (0, -.840, -.100), (0, -.850, -.210), (0, -.770, -.285), (0, -.670, -.270), (0, -.625, -.190)],
                  [.030, .024, .026, .029, .029, .025, .019, .008], 8, 2)
    collar = fore(k.lathe([(.552, .034), (.566, .040), (.590, .040), (.604, .030)], 10))
    barb = k.fin([(-.668, -.262), (-.610, -.175), (-.590, -.110), (-.660, -.180), (-.720, -.250)], .034, .3)
    rearm(k, root, [("baton_shaft", merge(grip, links), DARK, 50), ("baton_coil", merge(eye, hook, collar), RED, 50), ("baton_tip", barb, GLOW, None)], -.8)


# --------------------------------------------------------------------------- Kamikadze (Bulwar)

def _keg(k, height, radius, sides=12):
    """Beczka z wybrzuszeniem, dnem i szyjka; zwraca (korpus, obrecze, dioda) jako profile wzdluz +Z od 0."""
    h, r = height, radius
    body = [(0, r * .76), (h * .035, r * .87), (h * .28, r * .98), (h * .72, r * .98), (h * .965, r * .87), (h, r * .76)]
    hoops = [[(h * f - w, r * q + .010), (h * f + w, r * q + .010)]
             for f, q, w in ((.12, .92, .016), (.88, .92, .016))]
    light = [(h * .5 - .011, r + .007), (h * .5 + .011, r + .007)]
    return body, hoops, light


def bomber(k):
    """Znak: pekaty saper w kolnierzu-studni, za barkami dwie beczki z uchwytami, pas z malych beczulek."""
    merge = k.api.bm_merge
    # Helm EOD: okragla bania, wielka szyba w ciemnej ramie, kogut na szczycie.
    k.add("helmet", HEAD, k.hull([(1.575, .108, .122, .010), (1.620, .134, .150, .004), (1.700, .146, .162, .002), (1.780, .138, .154, .006), (1.840, .104, .116, .012),
                                  (1.872, .054, .062, .016)], 18, 2.2), RED, 42)
    k.visor("visor_frame", HEAD, 1.704, .146, .162, .002, .108, 124, .014, DARK, 2.2, droop=.006)
    k.visor("visor", HEAD, 1.712, .146, .162, .002, .052, 100, .022, GLOW, 2.2, droop=.004)
    k.visor("jaw_guard", HEAD, 1.612, .132, .148, .004, .060, 110, .024, RED, 2.2, droop=-.008, count=10)
    for s in (-1, 1):
        p, n = oval(.146, .162, .002, 1.690, s * 90)
        k.add(f"helmet_hub_{s}", HEAD, aimed(k.lathe([(-.010, .040), (.016, .040), (.024, .028)], 10), p, n), DARK, 35)
    k.add("helmet_rail", HEAD, k.fin([(-.105, 1.820), (-.050, 1.880), (.040, 1.894), (.120, 1.850), (.150, 1.780), (.05, 1.80)], .060, .7), DARK)
    k.add("beacon_base", HEAD, k.lathe([(1.880, .044), (1.900, .044), (1.906, .034)], 10), DARK, 35, loc=(0, .010, 0))
    k.add("beacon", HEAD, k.lathe([(1.902, .030), (1.930, .031), (1.950, .022), (1.958, .008)], 10), GLOW, 45, loc=(0, .010, 0))
    k.add("beacon_cage", HEAD, merge(*(k.tube([(math.cos(a) * .040, .010 + math.sin(a) * .040, 1.900), (math.cos(a) * .040, .010 + math.sin(a) * .040, 1.945),
                                               (0, .010, 1.974)], .0055, 4, 2) for a in (.78, 2.36, 3.93, 5.50))), DARK)

    # Kolnierz-studnia: wysoki, rozchylony, z wycieciem z przodu.
    def collar(u, v):
        a = math.radians(28 + 304 * u)
        rise = math.sin(math.pi * u) ** .5
        r = 1 + .16 * v
        return .185 * r * math.sin(a), .030 - .170 * r * math.cos(a), 1.440 + .165 * v * rise + .010
    k.add("collar", CHEST, k.patch(collar, 14, 2, .024, 1), (RED, DARK), 40)

    # Brzuch: jedna duza pikowana bryla, z ciemna ladownica i trzema ladunkami na wierzchu.
    belly = k.hull([(1.030, .150, .128, -.006, 2.4), (1.060, .196, .176, -.012, 2.4), (1.140, .226, .212, -.018, 2.4), (1.230, .230, .214, -.014, 2.4),
                    (1.330, .214, .190, .000, 2.4), (1.420, .180, .150, .014, 2.4), (1.468, .130, .100, .022, 2.4)], 20)
    k.add("chest_plate", RIBS, belly, RED, 40)
    k.visor("belly_seam", RIBS, 1.335, .212, .188, .000, .014, 359, .006, DARK, 2.4, count=18)
    k.visor("abdomen_plate", RIBS, 1.092, .211, .194, -.015, .052, 359, .012, DARK, 2.4, count=18)
    # Uprzaz detonatora: skrzynka na piersi, trzy laski z diodami, przewody do beczek.
    k.add("detonator", RIBS, k.block((.150, .050, .092), .014, (.94, .9)), DARK, loc=(0, -.196, 1.362), rot=(-14, 0, 0))
    k.add("detonator_face", RIBS, k.block((.104, .014, .050), .006), AMBER, loc=(0, -.224, 1.368), rot=(-14, 0, 0))
    k.add("chest_diode", RIBS, merge(*(aimed(k.lathe([(0, .010), (.010, .010), (.015, .005)], 8), (x, -.231, 1.370), (0, -1, .24)) for x in (-.032, 0, .032))), GLOW)
    sticks, fuses, wires = [], [], []
    def front(x):
        return -.014 - .214 * (1 - (abs(x) / .229) ** 2.4) ** (1 / 2.4)
    for x in (-.150, -.094, .094, .150):
        y = front(x) - .020
        sticks.append(aimed(k.lathe([(-.090, .020), (-.084, .028), (.084, .028), (.090, .020)], 9), (x, y, 1.225), (0, .02, 1)))
        fuses.append(aimed(k.lathe([(.088, .014), (.110, .010)], 6), (x, y, 1.225), (0, .02, 1)))
        wires.append(k.tube([(x, y, 1.325), (x * .85, y - .03, 1.375), (x * .5, -.222, 1.378)], .0065, 5, 2))
    k.add("charge_fuses", RIBS, merge(*fuses), GLOW)
    k.add("charge_wires", RIBS, merge(*wires), DARK, 60)
    wires = []
    k.add("chest_charges", RIBS, merge(*sticks), DARK, 55)
    k.add("charge_band", RIBS, merge(*(ribbon([(s * x, front(x) - out, 1.225) for x, out in ((.050, -.008), (.080, .050), (.122, .047), (.164, .050), (.196, -.010))],
                                               .024, .009, (0, 0, 1), 2) for s in (-1, 1))), AMBER, 40)

    # Beczki na plecach: dwie duze pod katem i trzecia mniejsza miedzy nimi.
    k.add("barrel_rack", CHEST, k.hull([(1.080, .150, .030, .175, 4), (1.110, .170, .040, .180, 4), (1.480, .165, .040, .190, 4), (1.500, .140, .030, .190, 4)], 12), DARK, 40)
    darks, handles = [], []
    for s, label in ((-1, "R"), (1, "L")):
        foot, axis = Vector((s * .142, .305, 1.010)), Vector((s * .19, .06, 1)).normalized()
        body, hoops, light = _keg(k, .640, .128)
        k.add(f"barrel_{label}", CHEST, aimed(k.lathe(body, 12), foot, axis), RED, 50)
        darks += [aimed(k.lathe(h, 12), foot, axis) for h in hoops]
        k.add(f"barrel_ring_{label}1", CHEST, aimed(k.lathe(light, 12), foot, axis), GLOW, 40)
        top = foot + axis * .640
        darks.append(aimed(k.lathe([(-.004, .074), (.014, .070), (.020, .040), (.048, .036), (.052, .024)], 10), top, axis))
        side = axis.cross(Vector((0, 1, 0))).normalized()
        handles.append(k.tube([top + side * .072, top + side * .070 + axis * .062, top - side * .070 + axis * .062, top - side * .072], .010, 6, 3))
        wires.append(k.tube([top + axis * .045, top + axis * .100 + Vector((-s * .03, -.05, 0)), Vector((s * .150, .120, 1.640)), Vector((s * .172, -.040, 1.545)),
                             Vector((s * .110, -.180, 1.440)), Vector((s * .050, -.196, 1.375))], .011, 6, 2))
    body, hoops, light = _keg(k, .330, .086)
    foot, axis = Vector((0, .372, 1.090)), Vector((0, .05, 1)).normalized()
    k.add("barrel_mid", CHEST, aimed(k.lathe(body, 12), foot, axis), RED, 50)
    darks += [aimed(k.lathe(h, 10), foot, axis) for h in hoops]
    k.add("barrel_ring_M1", CHEST, aimed(k.lathe(light, 12), foot, axis), AMBER, 40)
    k.add("barrel_hoops", CHEST, merge(*darks), DARK, 50)
    k.add("barrel_handles", CHEST, merge(*handles), AMBER, 50)
    k.add("detonator_wires", CHEST, merge(*wires), DARK, 60)

    # Pas: szesc beczulek na biodrach, z tylu wolne miejsce na nogi beczek.
    band(k, "belt", HIPS, (0, 0, 1.012), .060, .020, .024, bones=(HIPS, BELLY))
    kegs, rims, lights = [], [], []
    for i, angle in enumerate((-112, -72, -34, 34, 72, 112)):
        a = math.radians(angle)
        d = Vector((math.sin(a), -math.cos(a), 0))
        p = Vector((d.x * .222, d.y * .206, .925))
        tilt = d * .10 + Vector((0, 0, 1))
        kegs.append(aimed(k.lathe([(-.010, .034), (.014, .047), (.106, .047), (.130, .034)], 8), p, tilt))
        rims.append(aimed(k.lathe([(.046, .053), (.074, .053)], 8), p, tilt))
        lights.append(aimed(k.lathe([(.128, .017), (.146, .012)], 6), p, tilt))
    k.add("belt_charge_0", HIPS, merge(*kegs), RED, 60)
    k.add("belt_hoops", HIPS, merge(*rims), AMBER, 60)
    k.add("belt_diode_0", HIPS, merge(*lights), GLOW)

    for side, s in SIDES:
        b = limb(side)
        lames(k, side, s, .122, ((-60, 14), (8, 54)), 64, (.205, .066, 1.440), .012, thick=.020, stretch=(1.12, 1.16, 1.0))
        k.shell(f"sleeve_{side}", (b["upper_arm"],), b["upper_arm"], DARK, [((s * .235, 0, 0), (-s, 0, 0)), ((s * .450, 0, 0), (s, 0, 0))], .016, .012,
                lambda p, n: .006 * math.sin(p.x * 75), facet=18)
        arm_ring(k, "elbow", side, s, .478, .050, .014, .010)
        bracer(k, side, s, .505, .720, .020, bulge=.008, floor=1.375, grooves=(.575, .650))
        arm_ring(k, "cuff", side, s, .728, .030, .014, .012)
        knuckles(k, side, DARK, .012)
        # Watowane nogawki: szerokie pierscienie zamiast plyt.
        k.shell(f"thigh_plate_{side}", (b["thigh"],), b["thigh"], RED, [((0, 0, .605), (0, 0, -1)), ((0, 0, .865), (0, -.2, 1))], .024, .014,
                lambda p, n: .012 * abs(math.sin((p.z - .605) * math.pi / .086)), DARK, .012, [((0, 0, .691), (0, 0, 1)), ((0, 0, .777), (0, 0, 1))], 16)
        knee(k, side, s, .072, .076, .062, 3.6, .004, DARK)
        k.shell(f"shin_plate_{side}", (b["shin"],), b["shin"], RED, [((0, 0, .175), (0, 0, -1)), ((0, 0, .450), (0, 0, 1))], .022, .014,
                lambda p, n: .010 * abs(math.sin((p.z - .175) * math.pi / .092)), DARK, .012, [((0, 0, .267), (0, 0, 1)), ((0, 0, .359), (0, 0, 1))], 16)
        boots(k, side, .130, RED, -.050, .0, lift=.014)
        band(k, f"ankle_{side}", b["shin"], (s * .092, .035, .150), .070, .014, .018, bones=(b["shin"], b["foot"]), count=12)


def bomber_finish(k, rig, root):
    """Czuwak: gruby uchwyt z oslona palcow i wielkim swiecacym przyciskiem; przewod wraca wzdluz reki."""
    merge = k.api.bm_merge
    grip = fore(k.lathe([(-.085, .022), (-.075, .034), (-.060, .030), (.050, .030), (.062, .044), (.100, .048), (.112, .040)], 10))
    guard = ribbon([(0, .070, -.026), (0, .040, -.068), (0, -.040, -.074), (0, -.090, -.040)], .024, .010, (1, 0, 0), 3)
    cable = k.tube([(0, .080, 0), (0, .130, .010), (.015, .170, .050), (.030, .165, .110)], .010, 6, 3)
    stripe = [fore(k.lathe([(z - .008, .050), (z + .008, .050)], 10)) for z in (.074, .096)]
    button = fore(k.lathe([(.108, .032), (.128, .032), (.140, .024), (.144, .010)], 10))
    rearm(k, root, [("baton_shaft", merge(grip, guard, cable), DARK, 40), ("baton_coil", merge(*stripe), AMBER, 40), ("baton_tip", button, GLOW, 45)], -.3)


DRESS = {"rozstrojony": rozstrojony, "leaper": leaper, "blade_dancer": blade_dancer, "shade": shade, "tunnelRat": tunnel_rat, "chainer": chainer, "bomber": bomber}
FINISH = {"rozstrojony": rozstrojony_finish, "leaper": leaper_finish, "blade_dancer": blade_dancer_finish, "shade": shade_finish,
          "tunnelRat": tunnel_rat_finish, "chainer": chainer_finish, "bomber": bomber_finish}
