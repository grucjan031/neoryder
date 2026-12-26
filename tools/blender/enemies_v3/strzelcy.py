"""Strzelcy v3: Strzelec, Snajper, Ciezki karabin, Strzelba, Pistolero, Miotacz i Lapacz.

Kazdy ma inny znak glowy i inny obrys: daszek z antena, szpiczasty kaptur, beben na plecach, kolnierz sztormiaka,
kapelusz, butle i zwoj sieci. Bron powstaje w ukladzie wezla `rifle`: chwyt w zerze, lufa w -Y, gora +Z; profile
podajemy jako (f, z), gdzie f to odleglosc do przodu.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, HEAD, HIPS, NECK, RED, RIBS, SHELL, SIDES, TAU, TORSO, limb)

UPPER = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
SLEEVES = (*TORSO, "DEF-upper_arm.L", "DEF-upper_arm.R")
AIM, IDLE, HAND_R = "Pistol_Aim_Neutral", "Pistol_Idle_Loop", "DEF-hand.R"


def smooth_step(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------------- bron: wspolne czesci

def bar(k, profile, sides=8, x=0.0, z=0.0, spin=0.0):
    """Bryla obrotowa wzdluz lufy: [(f, promien)] od tylu do przodu."""
    bm = k.lathe(profile, sides)
    bm.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.pi / 2, 4, "X")
                 @ Matrix.Rotation(math.radians(spin), 4, "Z"))
    return bm


def cut(profile, width, bevel=.005, x=0.0):
    """Bryla z sylwetki bocznej [(f, z)] o szerokosci `width`, z faza na obu policzkach."""
    bm = bmesh.new()
    a, b = ([bm.verts.new((x + s * width / 2, -f, z)) for f, z in profile] for s in (-1, 1))
    n = len(profile)
    caps = [bm.faces.new(a), bm.faces.new(b[::-1])]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], b[i], b[j], a[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        edges = list({e for f in caps for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, profile=.5, affect="EDGES", clamp_overlap=True)
    return bm


def pipe(k, points, radius, sides=6, steps=3):
    """Rurka przez punkty (x, f, z)."""
    return k.tube([(x, -f, z) for x, f, z in points], radius, sides, steps)


def grip(lean=.035, length=.125, width=.034):
    """Chwyt pistoletowy pochylony do tylu, z ostroga na dole."""
    return cut([(.026, .012), (-.024, .012), (-.030 - lean, -length + .012), (-.024 - lean, -length),
                (.018 - lean, -length - .004), (.022 - lean, -length + .014), (.014 - lean * .4, -length * .45)], width, .007)


def guard(k, f0=.02, f1=.085, drop=.05, z=.0):
    """Kablak spustu."""
    return pipe(k, [(0, f0, z), (0, f0 + .012, z - drop), (0, f1 - .012, z - drop), (0, f1, z)], .005, 4, 2)


def magazine(f=.13, z=.0, length=.17, depth=.062, width=.034, curve=.045):
    """Lukowy magazynek z przetloczeniem przy dnie."""
    front, back = [], []
    for i in range(4):
        t = i / 3
        front.append((f + depth / 2 + curve * t * t, z - length * t))
        back.append((f - depth / 2 + curve * t * t, z - length * t - .012 * t))
    return cut(front + back[::-1], width, .006)


def rail(f0, f1, z, width=.026, teeth=5):
    """Szyna z zebami jako jedna sylwetka."""
    pts, step = [(f0, z)], (f1 - f0) / teeth
    for i in range(teeth):
        a = f0 + step * i
        pts += [(a + step * .10, z + .014), (a + step * .68, z + .014), (a + step * .78, z + .006), (a + step, z + .006)]
    pts[-1] = (f1, z)
    return cut(pts, width, .002)


def part(k, name, bm, mat, parent, loc=(0, 0, 0), smooth=44):
    """Element broni w ukladzie wezla `parent`."""
    obj = k._object(name, bm, mat, smooth)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Translation(Vector(loc))
    return obj


def rearm(k, parts, muzzle_f, keep=()):
    """Podmienia bryle karabinu z `_finish_enemy`; wezly `rifle`, `muzzle` i `eye` zostaja."""
    objects = bpy.data.objects
    for name in ("rifle_body", "rifle_light_-1", "rifle_light_1"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    for name, bm, mat, *smooth in parts:
        part(k, name, bm, mat, objects["rifle"], smooth=smooth[0] if smooth else 44)
    objects["muzzle"].location = (0, -muzzle_f, .05)


def side_lights(k, f0, f1, z, x, size=.010):
    """Dwa paski energii po bokach komory."""
    return [(f"rifle_light_{s}", k.api.bm_box(.006, f1 - f0, size, center=(s * x, -(f0 + f1) / 2, z)), GLOW)
            for s in (-1, 1)]


# ---------------------------------------------------------------------- elementy miedzy plecami a bronia

def strike(rig, clip):
    """Ustawia rig w pierwszej klatce klipu."""
    action = bpy.data.actions[clip]
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()


def arm_line(k, rig, start, gun, step=.05, drop=1.0, out=0.0):
    """Trasa z plecow pod prawym ramieniem do broni: [(punkt, styczna, {kosc: waga})] w pozie T.

    Przewod jest przypiety do kolejnych kosci jak rekaw, wiec nie rozrywa sie w biegu. Lezy z tylu i pod ramieniem:
    po opuszczeniu rak zostaje za nimi, a w celowaniu zwisa po zewnetrznej. `gun` to dwa punkty (x, f, z) broni.
    """
    strike(rig, AIM)
    back = (rig.pose.bones[HAND_R].matrix @ rig.data.bones[HAND_R].matrix_local.inverted()).inverted()
    mouth = [back @ gun_point(rig, *p) for p in gun]
    strike(rig, IDLE)
    up, fore = "DEF-upper_arm.R", "DEF-forearm.R"
    d = .035 * drop
    knots = [(start, {CHEST: 1}), (start + Vector((-.050, -.050, -.050)), {CHEST: .9, up: .1}),
             (Vector((-.350, .200 + out, 1.235 - d)), {CHEST: .4, up: .6}), (Vector((-.430, .160 + out, 1.335 - d)), {up: .92, fore: .08}),
             (Vector((-.520, .150 + out, 1.365 - d)), {up: .3, fore: .7}), (Vector((-.630, .135 + out, 1.375 - d)), {fore: 1}),
             (Vector((-.725, .115 + out * .6, 1.385 - d)), {fore: .55, HAND_R: .45}), (mouth[0], {HAND_R: 1}), (mouth[1], {HAND_R: 1})]
    pts = [p for p, _ in knots]
    out = []
    for p, t in curve(pts, 0, step):
        near = min(range(len(pts) - 1), key=lambda a: _off_segment(p, pts[a], pts[a + 1]))
        a, b = pts[near], pts[near + 1]
        mix = smooth_step((p - a).dot(b - a) / max((b - a).length_squared, 1e-9))
        w = {}
        for bones, share in ((knots[near][1], 1 - mix), (knots[near + 1][1], mix)):
            for bone, value in bones.items():
                w[bone] = w.get(bone, 0) + value * share
        out.append((p, t, w))
    return out


def _off_segment(p, a, b):
    t = max(0, min(1, (p - a).dot(b - a) / max((b - a).length_squared, 1e-9)))
    return (p - a.lerp(b, t)).length


def skinned(k, rig, name, bm, weights, mat, smooth=50):
    """Siatka w pozie T z wagami `[{kosc: waga}]` na wierzcholek."""
    obj = k._object(name, bm, mat, smooth)
    for i, w in enumerate(weights):
        for bone, value in w.items():
            if value > .001:
                (obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)).add([i], value, "REPLACE")
    obj.parent = rig
    obj.modifiers.new("skin", "ARMATURE").object = rig
    return obj


def cord(line, radii, sides=7):
    """Gietka rura albo tasma po trasie `arm_line`: radii = (szerokosc, grubosc); zwraca (bmesh, wagi)."""
    bm, rings, weights, cross = bmesh.new(), [], [], None
    for p, t, w in line:
        cross = (Vector((0, 0, 1)) if cross is None else cross)
        cross = (cross - t * cross.dot(t)).normalized()
        other = t.cross(cross)
        rings.append([bm.verts.new(p + radii[0] * math.cos(TAU * (i + .5) / sides) * other
                                   + radii[1] * math.sin(TAU * (i + .5) / sides) * cross) for i in range(sides)])
        weights += [w] * sides
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm, weights


def beads(k, line, make, skip=1):
    """Powtarzalne elementy na trasie (naboje, obejmy): `make()` -> bmesh z osia Z wzdluz trasy, X w poprzek."""
    parts, weights = [], []
    for p, t, w in line[skip:len(line) - skip]:
        side = Vector((0, 0, 1)).cross(t).normalized()
        basis = Matrix((side, t.cross(side), t)).transposed().to_4x4()
        bm = make()
        bm.transform(Matrix.Translation(p) @ basis)
        weights += [w] * len(bm.verts)
        parts.append(bm)
    return k.api.bm_merge(*parts), weights


def settle(k, obj, cols, lift=.032, most=.055, clips=((AIM, 0), (IDLE, 0), ("Jog_Fwd_Loop", 0), ("Jog_Fwd_Loop", 8))):
    """Wypycha peleryne z barku w pozach gry: LBS ciala i tkaniny, a poprawka wraca do pozy T odwrotnoscia wag.

    Poprawka jest ograniczona do `most`, a rabek (ostatni rzad `cols` wierzcholkow) powtarza ruch rzedu nad nim:
    lamowka nie zmienia szerokosci i nie robi kolcow.
    """
    rig, me = k.rig, obj.data
    half = len(me.vertices) // 2
    shift = [Vector() for _ in range(half)]
    origin = [v.co.copy() for v in me.vertices]
    names = {g.index: g.name for g in obj.vertex_groups}
    cloth = [{names[g.group]: g.weight for g in v.groups} for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons if all(i < half for i in p.vertices)]
    if not hasattr(k, "_strzelcy_near"):
        k._strzelcy_near = [i for i, p in enumerate(k.points) if p.z > 1.15 and abs(p.x) < .44 and k.owner[i] in SLEEVES]
    near = k._strzelcy_near
    skin = [{k.groups[g.group]: g.weight for g in k.source.data.vertices[i].groups} for i in near]
    rig.animation_data_create()

    def blend(weights, turn):
        total = sum(weights.values()) or 1
        m = Matrix(((0,) * 4,) * 4)
        for bone, w in weights.items():
            m += turn[bone] * (w / total)
        return m
    for clip, frame in clips:
        action = bpy.data.actions[clip]
        rig.animation_data.action, rig.animation_data.action_slot = action, action.slots[0]
        bpy.context.scene.frame_set(frame)
        bpy.context.view_layer.update()
        turn = {b.name: rig.pose.bones[b.name].matrix @ b.matrix_local.inverted() for b in rig.data.bones}
        body = []
        for i, w in zip(near, skin):
            m = blend(w, turn)
            body.append((m @ k.points[i], (m.to_3x3() @ k.normals[i]).normalized()))
        moves = [blend(w, turn) for w in cloth]
        for _ in range(4):
            posed = [m @ v.co for m, v in zip(moves[:half], me.vertices)]
            tree = BVHTree.FromPolygons(posed, faces)
            push = {}
            for p, n in body:
                hit, _, face, dist = tree.ray_cast(p + n * lift, -n, lift + .045)
                if hit is None:
                    continue
                for i in faces[face]:
                    if i not in push or dist > push[i].length:
                        push[i] = n * dist
            if not push:
                break
            for i, d in push.items():
                if i < half - cols:
                    shift[i] += moves[i].to_3x3().inverted() @ d
                    if shift[i].length > most:
                        shift[i] = shift[i].normalized() * most
            for i in range(half - cols, half):
                shift[i] = shift[i - cols]
            for i, d in enumerate(shift):
                me.vertices[i].co = origin[i] + d
                me.vertices[i + half].co = origin[i + half] + d
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    me.update()
    return obj


def gun_point(rig, x, f, z):
    """Punkt broni w ukladzie riga (rig musi stac w pozie AIM)."""
    return rig.matrix_world.inverted() @ bpy.data.objects["rifle"].matrix_world @ Vector((x, -f, z))


def curve(points, n=0, step=.04):
    """Rowno liczone punkty krzywej Catmulla-Roma i jej styczne."""
    pts = [Vector(p) for p in points]

    def at(t):
        i = min(int(t), len(pts) - 2)
        t -= i
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
    fine = [at(j / 200 * (len(pts) - 1)) for j in range(201)]
    run = [0.0]
    for a, b in zip(fine, fine[1:]):
        run.append(run[-1] + (b - a).length)
    n = n or max(2, round(run[-1] / step))
    out, i = [], 0
    for j in range(n + 1):
        while i < 200 and run[i] < run[-1] * j / n - 1e-9:
            i += 1
        out.append(fine[i])
    return [(p, (out[min(j + 1, n)] - out[max(j - 1, 0)]).normalized()) for j, p in enumerate(out)]


# ---------------------------------------------------------------------- tkaniny

def sheet(k, name, bone, point, nu, nv, thick=.010, mats=RED, ink=None, closed=False, smooth=60):
    """Sztywna powloka z gruboscia: `point(u, v)`; `ink(r, c)` wybiera drugi material."""
    bm = bmesh.new()
    cols = nu if closed else nu + 1
    outer = [[bm.verts.new(Vector(point(c / nu, r / nv))) for c in range(cols)] for r in range(nv + 1)]

    def quads(grid):
        for r in range(nv):
            for c in range(nu):
                d = (c + 1) % cols
                f = bm.faces.new((grid[r][c], grid[r][d], grid[r + 1][d], grid[r + 1][c]))
                f.material_index = int(bool(ink and ink(r, c)))
    quads(outer)
    bm.normal_update()
    normals = [[v.normal.copy() for v in row] for row in outer]
    middle = sum((v.co for row in outer for v in row), Vector()) / (cols * (nv + 1))
    side = 1 if sum(n.dot(v.co - middle) for rn, rv in zip(normals, outer) for n, v in zip(rn, rv)) > 0 else -1
    inner = [[bm.verts.new(v.co - n * thick * side) for v, n in zip(rv, rn)] for rv, rn in zip(outer, normals)]
    quads(inner)
    edge = [(outer[r], inner[r], c, (c + 1) % cols) for r in (0, nv) for c in range(nu)]
    for a, b, c, d in edge:
        bm.faces.new((a[c], a[d], b[d], b[c])).material_index = int(bool(ink and ink(0 if a is outer[0] else nv - 1, c)))
    if not closed:
        for c in (0, nu):
            for r in range(nv):
                f = bm.faces.new((outer[r][c], outer[r + 1][c], inner[r + 1][c], inner[r][c]))
                f.material_index = int(bool(ink and ink(r, 0 if c == 0 else nu - 1)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return k.fix(k._object(name, bm, mats, smooth), bone)


def body_weights(k, p, bones, count=8):
    """Wagi skory z najblizszych wierzcholkow ciala: tkanina jedzie razem z barkiem i tulowiem."""
    if not hasattr(k, "_strzelcy_trees"):
        k._strzelcy_trees = {}
    if bones not in k._strzelcy_trees:
        keep = [i for i, o in enumerate(k.owner) if o in bones]
        tree = KDTree(len(keep))
        for i in keep:
            tree.insert(k.points[i], i)
        tree.balance()
        k._strzelcy_trees[bones] = tree
    total = {}
    for _, i, dist in k._strzelcy_trees[bones].find_n(p, count):
        for g in k.source.data.vertices[i].groups:
            if k.groups[g.group] in bones:
                total[k.groups[g.group]] = total.get(k.groups[g.group], 0) + g.weight / (dist + .02) ** 2
    best = sorted(total.items(), key=lambda t: -t[1])[:4]
    whole = sum(w for _, w in best)
    return {b: w / whole for b, w in best}


def mantle(k, name, front=.36, back=.36, side=.05, neck=(.082, .088, .018, 1.535), reach=(.335, .205, .030), mat=RED,
           trim=DARK, tip=0.0, folds=9, depth=.010, nu=28, nv=5, lift=.016, lining=True, tatter=0.0, seed=1, gap=0.0, trim_back=False):
    """Peleryna na barki: krag od szyi, dlugi z przodu i z tylu, krotki nad ramionami (rece wychodza bokiem).

    neck = (rx, ry, y, z) obwodu szyi, reach = (rx, ry, y) rabka; `tip` wydluza srodek przodu i tylu w szpic;
    `gap` (stopnie) rozcina przod. Punkty sa odsuwane od ciala o co najmniej `lift`.
    """
    levels = sorted({*(i / nv for i in range(nv + 1)), *((1 - .10,) if trim else ())})
    rows, weights = [], []
    for v in levels:
        row, wrow = [], []
        for c in range(nu + 1):
            a = math.radians(gap / 2 + (360 - gap) * c / nu)
            ca, sa = math.cos(a), math.sin(a)
            arm = smooth_step((abs(sa) - .62) / .30)  # nad ramieniem tkanina konczy sie na barku
            long = (front if ca > 0 else back) + tip * max(0, 1 - abs(sa) / .55)
            drop = long * (1 - arm) + side * arm
            fold = depth * math.cos(a * folds + seed) * v + tatter * math.sin(c * 2.7 + seed) * v
            r = v ** .72
            rx = neck[0] + (reach[0] - neck[0]) * r + fold
            ry = neck[1] + (reach[1] - neck[1]) * r + fold
            cy = neck[2] + (reach[2] - neck[2]) * r
            p = Vector((rx * sa, cy - ry * ca, neck[3] - drop * v ** 1.25 - .012 * r))
            hit, n = k.surface(p, SLEEVES)
            room = lift + .004 * v + .012 * smooth_step((abs(sa) - .30) / .30)
            if (p - hit).dot(n) < room:
                p = hit + n * room
            row.append(p)
            wrow.append(body_weights(k, p, SLEEVES))
        rows.append(row)
        weights.append(wrow)
    last = len(levels) - 2

    def ink(r, c):
        return r == last and not (trim_back and math.cos(math.radians(gap / 2 + (360 - gap) * (c + .5) / nu)) > -.25)
    return settle(k, k._skin_grid(name, rows, weights, (mat, trim) if trim else mat, ink if trim else None, lining), nu + 1)


def back_of(*objects):
    """f(x, z, lift) -> punkt na plecach lezacy NA podanych czesciach (siatki czesci sa w ukladzie riga)."""
    trees = [BVHTree.FromPolygons([v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])
             for o in objects]

    def at(x, z, lift=0.0):
        hits = [t.ray_cast(Vector((x, 1.2, z)), Vector((0, -1, 0)))[0] for t in trees]
        return Vector((x, max((h.y for h in hits if h), default=.14) + lift, z))
    return at


def coat_edge(k, name, side, angle, mat, width=4.0, out=.005, **shape):
    """Waska lamowka wzdluz pionowej krawedzi poly z `Kit.coat` (te same promienie, faldy i wagi).

    Oba brzegi lamowki dostaja srednia swoich wag: w biegu nie rozjezdzaja sie w klin.
    """
    waist = tuple(w + out for w in shape.pop("waist"))
    obj = k.coat(name, side, angle - width / 2, angle + width / 2, folds=0, mat=mat, trim=None, cols=1, waist=waist, **shape)
    verts = obj.data.vertices
    for i in range(0, len(verts) - 1, 2):
        mean = {}
        for v in (verts[i], verts[i + 1]):
            for g in v.groups:
                mean[g.group] = mean.get(g.group, 0) + g.weight / 2
        for group, w in mean.items():
            obj.vertex_groups[group].add([i, i + 1], w, "REPLACE")
    return obj


def lattice(k, name, cape, bone_mat, rows, cols, width=.006, lift=.007):
    """Siec: skosne nitki na siatce istniejacej peleryny `cape` (te same wagi co tkanina)."""
    me = cape.data
    total = (rows + 1) * (cols + 1)
    bm = bmesh.new()
    source, made = [], []
    for r in range(rows):
        for c in range(cols):
            for a, b in (((r, c), (r + 1, c + 1)), ((r, c + 1), (r + 1, c))):
                ia, ib = (q[0] * (cols + 1) + q[1] for q in (a, b))
                va, vb = me.vertices[ia], me.vertices[ib]
                along = (vb.co - va.co).normalized()
                n = ((va.normal + vb.normal) / 2).normalized()
                w = along.cross(n).normalized() * width / 2
                quad = []
                for v, i in ((va, ia), (vb, ib)):
                    for s in (-1, 1):
                        quad.append(bm.verts.new(v.co + v.normal * lift + w * s))
                        source.append(i)
                f = bm.faces.new((quad[0], quad[1], quad[3], quad[2]))
                f.normal_update()
                if f.normal.dot(n) < 0:
                    f.normal_flip()
    assert max(source) < total
    obj = k._object(name, bm, bone_mat, 60)
    names = {g.index: g.name for g in cape.vertex_groups}
    for i, src in enumerate(source):
        for g in me.vertices[src].groups:
            group = obj.vertex_groups.get(names[g.group]) or obj.vertex_groups.new(name=names[g.group])
            group.add([i], g.weight, "REPLACE")
    obj.parent = k.rig
    obj.modifiers.new("skin", "ARMATURE").object = k.rig
    return obj


def hull_edge(angle, rx, ry, cy=0.0, power=2.0):
    """Punkt (x, y) obrysu `Kit.hull` i kierunek na zewnatrz; kat w stopniach od przodu."""
    a = math.radians(angle)
    sx, cx = math.sin(a), math.cos(a)
    x = rx * math.copysign(abs(sx) ** (2 / power), sx)
    y = -ry * math.copysign(abs(cx) ** (2 / power), cx)
    return Vector((x, cy + y, 0)), Vector((x / rx ** 2, y / ry ** 2, 0)).normalized()


# ---------------------------------------------------------------------- stroj: wspolne czesci

def boots(k, top=.150, upper=DARK, cap=RED, lift=.010, cap_lift=.018, sole=DARK, facet=15):
    for side, s in SIDES:
        b = limb(side)
        k.shell(f"boot_{side}", (b["foot"], b["toe"], b["shin"]), b["foot"], upper, [((0, 0, top), (0, 0, 1))],
                lift, .010, facet=facet)
        k.shell(f"sole_{side}", (b["foot"], b["toe"]), b["foot"], sole, [((0, 0, .026), (0, 0, 1))], .020, .012, facet=18)
        if cap:
            k.shell(f"toe_cap_{side}", (b["foot"], b["toe"]), b["foot"], cap,
                    [((0, -.062, 0), (0, 1, .35)), ((0, 0, .030), (0, 0, -1))], cap_lift, .010, facet=14)


def knee(k, side, s, size=1.0, mat=RED, y=-.050, z=.538, front=.016, light=True):
    cx = s * .092
    q = size
    k.add(f"knee_pad_{side}", limb(side)["shin"], k.hull([(-.064 * q, .028 * q, .018, .010, 3), (-.040 * q, .054 * q, .042, 0, 3),
          (.014 * q, .060 * q, .050, 0, 3), (.054 * q, .046 * q, .036, .004, 3), (.072 * q, .024 * q, .016, .012, 3)],
          10, front=front), mat, 46, loc=(cx, y, z))
    if light:
        k.add(f"knee_light_{side}", limb(side)["shin"], k.block((.046 * q, .010, .010), .003), GLOW,
              loc=(cx, y - .052 - front, z + .014))


def shin(k, side, s, z0=.160, z1=.468, mat=RED, trim=DARK, lift=.015, ridge=.012, wrap=.022, facet=13):
    k.shell(f"shin_plate_{side}", (limb(side)["shin"],), limb(side)["shin"], mat,
            [((0, wrap, 0), (0, 1, 0)), ((0, 0, z0), (0, 0, -1)), ((0, 0, z1), (0, 0, 1))], lift, .013,
            lambda p, n: Vector((0, -ridge * max(0, -n.y) ** 2, 0)), trim, .011, facet=facet)


def bracer(k, side, s, x0=.505, x1=.705, mat=RED, trim=DARK, lift=.012, grooves=(), under=1.418):
    k.shell(f"bracer_{side}", (limb(side)["forearm"],), limb(side)["forearm"], mat,
            [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)), ((0, 0, under), (0, 0, -1))], lift, .013,
            lambda p, n: .008 * max(0, n.z), trim, .011, grooves, 13)


def hand_plate(k, side, mat=RED):
    k.shell(f"hand_guard_{side}", (limb(side)["hand"],), limb(side)["hand"], mat, [((0, 0, 1.438), (0, 0, -1))], .005,
            .009, facet=14)


def belt(k, width=.054, buckle=GLOW, z=1.030, tilt=(0, 0, 0)):
    k.ring("belt", HIPS, (0, 0, z), width, .013, .014, bones=(HIPS, BELLY), tilt=tilt, count=18)
    k.on_body("buckle_frame", HIPS, k.block((.092, .016, .070), .010), DARK, (0, 0, z), 0, .020, (HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.064, .020, .044), .008), buckle, (0, 0, z), 0, .024, (HIPS, BELLY))


def pouch(k, name, angle, z=.995, size=(.056, .040, .080), mat=DARK, flap=RED, bones=(HIPS, BELLY), bone=HIPS, lift=.022):
    """Ladownica z klapa i zatrzaskiem: korpus zwezany ku gorze, klapa wystaje przed korpus."""
    w, d, h = size
    k.on_body(name, bone, k.block((w, d, h), .009, (.94, .86)), mat, (0, 0, z), angle, lift, bones)
    lid = k.block((w * 1.06, d * 1.02, h * .34), .008, (.90, .80))
    lid.transform(Matrix.Translation((0, -.004, h * .40)))
    k.on_body(name + "_flap", bone, lid, flap, (0, 0, z), angle, lift, bones)


def cloth_leg(k, side, z0=.40, z1=.86, mat=RED, lift=.010, trim=DARK):
    """Plyta uda odlana z ciala."""
    s = 1 if side == "L" else -1
    k.shell(f"cuisse_{side}", (limb(side)["thigh"],), limb(side)["thigh"], mat,
            [((0, .030, 0), (0, 1, 0)), ((s * .095, 0, z0), (s * .45, 0, -1)), ((s * .095, 0, z0), (-s * .45, 0, -1)),
             ((0, 0, z1), (0, -.5, 1)), ((s * .042, 0, 0), (-s, 0, 0))],
            lift, .013, lambda p, n: Vector((0, -.012 * max(0, 1 - abs(abs(p.x) - .100) / .05) * max(0, -n.y), 0)), trim, .011,
            facet=13)


def nape(k, mat, rx=.116, ry=.122):
    """Tkanina kaptura na karku: domyka przerwe miedzy kapturem a peleryna."""
    def fall(u, v):
        p, _ = hull_edge(96 + 168 * u, rx - .022 * v, ry - .004 * v, .034)
        return p.x * (1 + .03 * math.cos(u * 20)), p.y, 1.492 + .190 * v
    sheet(k, "hood_nape", HEAD, fall, 8, 2, .006, mat)


def leg_back(k, side, s, strap=.700, calf=True, mat=RED, z0=.200):
    """Tyl nogi: pasek trzymajacy plyte uda i plyta lydki."""
    b = limb(side)
    k.strap(f"thigh_strap_{side}", b["thigh"], [(s * (.095 + .11 * math.cos(a)), .015 + .11 * math.sin(a), strap)
            for a in (.15, .8, 1.57, 2.3, 2.95)], .022, .008, .006, RED, (b["thigh"],), .06)
    if calf:
        k.shell(f"calf_{side}", (b["shin"],), b["shin"], mat, [((0, .046, 0), (0, -1, 0)), ((0, 0, z0), (0, 0, -1)),
                ((0, 0, .440), (0, 0, 1))], .009, .010, facet=15)


# ---------------------------------------------------------------------- 1. Strzelec: piechur Kurogane

def gunner(k):
    # Kanciasty helm piechoty: plaska gora, gleboki daszek, dwie lamy karku; pod daszkiem gogle.
    hr = (.124, .148, .012)
    k.add("helmet", HEAD, k.hull([(1.662, hr[0], hr[1], hr[2]), (1.704, .130, .154, .012), (1.764, .128, .150, .013),
                                  (1.822, .106, .128, .010), (1.834, .092, .112, .010)], 12, 4.6), RED, 14)
    k.add("helmet_ridge", HEAD, k.fin([(-.150, 1.768), (-.126, 1.832), (-.096, 1.850), (.112, 1.850), (.146, 1.830),
                                       (.174, 1.752), (.150, 1.750), (.110, 1.816), (-.090, 1.816), (-.128, 1.764)], .040, .6), RED)
    k.add("badge", HEAD, k.block((.040, .016, .030), .006), GLOW, loc=(0, -.158, 1.796), rot=(-16, 0, 0))

    def brim(u, v):
        a = -78 + 156 * u
        p, n = hull_edge(a, .127, .151, .012, 4.0)
        out = .056 * max(0, math.cos(math.radians(a * .98))) ** .6
        q = p + n * (-.006 + out * v)
        return q.x, q.y, 1.750 - .020 * v - .026 * (a / 78) ** 2
    sheet(k, "cap_brim", HEAD, brim, 10, 1, .014, RED, smooth=20)
    k.visor("brim_band", HEAD, 1.756, .128, .152, .012, .020, 356, .008, DARK, 4.0, count=16)
    for i, (z, grow) in enumerate(((1.652, .006), (1.606, .022))):
        k.visor(f"neck_guard_{i}", HEAD, z, .126 + grow, .150 + grow, .012, .054, 214 - 14 * i, .012, RED, 3.0, offset=180,
                count=12)
    k.visor("goggle_frame", HEAD, 1.694, .112, .134, .004, .060, 124, .014, DARK, 2.6, .010, droop=-.004, count=10)
    k.visor("visor", HEAD, 1.694, .112, .134, .004, .036, 98, .020, GLOW, 2.6, .010, droop=-.004, count=10)
    for s in (-1, 1):  # szyny boczne: prosta, twarda krawedz nad uchem
        k.add(f"helmet_rail_{s}", HEAD, k.block((.014, .120, .026), .005), DARK, loc=(s * .131, .016, 1.780), rot=(0, s * -6, 0))
    k.add("goggle_bridge", HEAD, k.block((.024, .030, .052), .006), DARK, loc=(0, -.152, 1.692))
    k.visor("jaw_guard", HEAD, 1.624, .104, .124, .004, .074, 136, .016, DARK, 2.4, .014, droop=-.016, count=10)
    k.add("filter", HEAD, k.lathe([(0, .034), (.022, .034), (.030, .028), (.034, .012)], 10), RED, 30,
          loc=(-.062, -.118, 1.612), rot=(72, 0, -32))
    for s in (-1, 1):
        k.add(f"ear_{s}", HEAD, k.lathe([(0, .044), (.026, .044), (.036, .030)], 10), DARK, 30, loc=(s * .108, .012, 1.680),
              rot=(0, s * 90, 0))
    k.hose("mic", HEAD, [(.132, -.020, 1.662), (.126, -.090, 1.626), (.070, -.146, 1.606)], .006, DARK, 5, 3)
    k.ring("collar", NECK, (0, .02, 1.505), .056, .022, .010, bones=(NECK, *UPPER), tilt=(14, 0, 0), count=16)

    # Kamizelka: ciemny material dookola, na nim plyta czolowa ze scietymi rogami i trzy ladownice.
    k.shell("vest", UPPER + (BELLY,), CHEST, DARK, [((0, .050, 0), (0, 1, 0)), ((0, 0, 1.130), (0, 0, -1)),
            ((0, 0, 1.470), (0, 0, 1)), ((.168, 0, 1.40), (1, 0, .3)), ((-.168, 0, 1.40), (-1, 0, .3))], .008, .010, facet=22)
    k.shell("chest_plate", UPPER, CHEST, RED, [((0, -.020, 0), (0, 1, .05)), ((0, 0, 1.245), (0, .2, -1)),
            ((0, 0, 1.462), (0, .3, 1)), ((.132, 0, 1.36), (1, 0, 0)), ((-.132, 0, 1.36), (-1, 0, 0)),
            ((.104, 0, 1.440), (1, 0, 1)), ((-.104, 0, 1.440), (-1, 0, 1))], .024, .018,
            lambda p, n: Vector((0, -.012 * max(0, 1 - abs(p.x) / .13), 0)), DARK, .012, [((0, 0, 1.375), (0, 0, 1))], 13)
    k.shell("back_plate", UPPER, CHEST, RED, [((0, .020, 0), (0, -1, 0)), ((0, 0, 1.18), (0, 0, -1)),
            ((0, 0, 1.485), (0, 0, 1)), ((.140, 0, 1.4), (1, 0, .2)), ((-.140, 0, 1.4), (-1, 0, .2))], .016, .012, None,
            None, facet=20)
    for i, angle in enumerate((-37, 0, 37)):
        pouch(k, f"mag_pouch_{i}", angle, 1.165, (.072, .044, .116), DARK, RED, (RIBS, BELLY, CHEST), RIBS, .020)
    for s in (-1, 1):
        k.strap(f"harness_{s}", CHEST, [(s * .098, -.12, 1.452), (s * .106, .0, 1.525), (s * .100, .11, 1.46)], .046, .012,
                .024, RED, UPPER)
    k.strap("chest_light_0", CHEST, [(.040, -.2, 1.412), (.100, -.2, 1.412)], .012, .006, .050, GLOW, UPPER)
    belt(k)
    pouch(k, "pouch_0", -62)
    pouch(k, "pouch_1", 66)
    # Zrolowany koc pod plecakiem i chlebak: tyl nie konczy sie na golych biodrach.
    k.add("bedroll", HIPS, k.lathe([(-.130, .020), (-.124, .046), (.124, .046), (.130, .020)], 10), RED, 44,
          loc=(0, .196, 1.092), rot=(0, 90, 0))
    for s in (-1, 1):
        k.add(f"bedroll_strap_{s}", HIPS, k.lathe([(-.010, .050), (.010, .050)], 10), DARK, 44, loc=(s * .072, .196, 1.092),
              rot=(0, 90, 0))
    k.on_body("haversack", HIPS, k.block((.130, .056, .110), .014, (.94, .84)), DARK, (0, 0, .965), 166, .018, (HIPS, BELLY))
    k.on_body("haversack_flap", HIPS, k.block((.138, .062, .050), .012, (.92, .80)), RED, (0, 0, 1.000), 166, .018, (HIPS, BELLY))
    k.on_body("canteen", HIPS, k.hull([(-.058, .030, .018, 0, 3), (-.044, .046, .028, 0, 3), (.030, .046, .028, 0, 3),
              (.050, .024, .018, 0, 2), (.074, .016, .014, 0, 2)], 10), RED, (0, 0, .985), -138, .020, (HIPS, BELLY), 35)

    # Radio: skrzynia o miekkich krawedziach, klapa, cewka i dluga antena ze swiecacym koncem.
    k.add("radio", CHEST, k.hull([(1.170, .100, .040, 0, 5), (1.186, .120, .060, 0, 5), (1.400, .120, .060, 0, 5),
                                  (1.412, .112, .054, 0, 5)], 16), DARK, 32, loc=(0, .218, 0))
    k.add("radio_lid", CHEST, k.hull([(1.404, .124, .064, 0, 5), (1.440, .124, .064, 0, 5), (1.462, .098, .044, 0, 5)], 16),
          RED, 32, loc=(0, .218, 0))
    k.add("radio_panel", CHEST, k.block((.150, .016, .120), .008), RED, loc=(-.020, .280, 1.280))
    for i in range(3):
        k.add(f"radio_vent_{i}", CHEST, k.block((.110, .010, .012), .003), DARK, loc=(-.020, .291, 1.250 + .030 * i))
    k.add("radio_led", CHEST, k.block((.018, .012, .090), .003), GLOW, loc=(.084, .279, 1.300))
    base = Vector((.086, .226, 1.455))
    k.add("antenna_coil", CHEST, k.lathe([(0, .020), (.040, .020), (.046, .012), (.060, .016), (.074, .012), (.088, .016),
                                          (.104, .008)], 8), DARK, 40, loc=base)
    mid, high, tip = base + Vector((.004, .024, .30)), base + Vector((.006, .052, .47)), base + Vector((.008, .098, .66))
    k.hose("antenna", CHEST, [base + Vector((0, .004, .09)), mid, high], [.009, .007, .006], DARK, 6, 3)
    k.hose("antenna_light", CHEST, [high, high.lerp(tip, .5), tip], [.012, .011, .008], GLOW, 6, 3)
    k.add("antenna_tip", CHEST, k.lathe([(-.016, .006), (-.008, .015), (.010, .015), (.018, .006)], 8), RED, 40, loc=tip)
    k.hose("radio_cord", CHEST, [(.118, .215, 1.330), (.176, .170, 1.360), (.150, .110, 1.500), (.110, .080, 1.560)], .008,
           DARK, 5, 4)

    for side, s in SIDES:
        b = limb(side)
        # Prostokatne lamy barku (sode): kazda nizsza lezy pod poprzednia, nie kula jak u Szturmowca.
        for i in range(3):
            def lame(u, v, i=i, s=s):
                a = math.radians(-74 + 148 * u)
                r = .086 + .007 * i + .012 * v
                return s * (.178 + .066 * i + .088 * v), .066 + r * 1.12 * math.sin(a), 1.446 + r * math.cos(a) - .010 * i
            k.add(f"shoulder_pad_{side}" if i == 0 else f"shoulder_lame_{i}_{side}", b["upper_arm"],
                  k.patch(lame, 6, 2, .012, 1), (RED, DARK), 28)
        bracer(k, side, s, grooves=[((s * .61, 0, 0), (1, 0, 0))])
        k.ring(f"elbow_{side}", b["forearm"], (s * .478, .068, 1.441), .044, .014, .006, (1, 0, 0), count=12,
               bones=(b["forearm"], b["upper_arm"]))
        hand_plate(k, side)
        cloth_leg(k, side, .630, .870)
        leg_back(k, side, s, .680)
        knee(k, side, s)
        shin(k, side, s, .215)
        for i in range(2):
            k.ring(f"puttee_{i}_{side}", b["shin"], (s * .092, .030, .150 + .040 * i), .030, .010, .008,
                   bones=(b["shin"], b["foot"]), count=12, tilt=(0, 8 - 16 * i, 0))
    k.add("shoulder_light_L", limb("L")["upper_arm"], k.block((.120, .012, .012), .003), GLOW, loc=(.300, -.044, 1.476),
          rot=(-40, 0, 0))
    boots(k)


def assault_rifle(k):
    body = k.api.bm_merge(
        cut([(-.115, .078), (-.115, .030), (-.050, .000), (.090, -.006), (.105, -.022), (.165, -.022), (.180, .004),
             (.255, .010), (.262, .086), (.120, .092), (.020, .100), (-.080, .094)], .058, .010),
        cut([(.255, .016), (.300, .006), (.470, .014), (.500, .030), (.500, .072), (.470, .086), (.255, .088)], .062, .014),
        cut([(-.100, .076), (-.200, .070), (-.330, .078), (-.345, .070), (-.345, -.050), (-.325, -.056), (-.230, .010),
             (-.110, .034)], .036, .008),
        cut([(.018, .112), (.000, .150), (.012, .160), (.082, .160), (.094, .150), (.076, .112)], .044, .006),
    )
    dark = k.api.bm_merge(
        bar(k, [(.48, .015), (.620, .015), (.624, .024), (.644, .024), (.648, .018), (.660, .018), (.664, .024),
                (.700, .024), (.706, .017)], 8, z=.050),
        magazine(.135, -.016), grip(), guard(k), rail(-.060, .240, .096, teeth=6),
        cut([(-.338, .086), (-.366, .078), (-.366, -.062), (-.338, -.064)], .046, .008),
        *(cut([(.300 + .046 * i, .036), (.322 + .046 * i, .036), (.330 + .046 * i, .062), (.308 + .046 * i, .062)], .068, .003)
          for i in range(4)),
        cut([(.440, .084), (.446, .118), (.456, .122), (.470, .084)], .016, .003),
        k.api.bm_box(.010, .046, .022, center=(-.032, -.060, .066)),
    )
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK), *side_lights(k, .115, .235, .060, .031),
            ("rifle_sight", cut([(.084, .122), (.090, .122), (.096, .150), (.090, .150)], .032, 0), GLOW)]


def gunner_gun(k, rig, root):
    rearm(k, assault_rifle(k), .71)


# ---------------------------------------------------------------------- 2. Snajper: zjawa Orbisu

def fringe(k, name, bone, anchors, length=.12, width=.022, mat=DARK, seed=1, sweep=.016):
    """Strzepy maskujace: miekkie paski tkaniny wiszace z punktow [(p, na_zewnatrz)] albo [(p, na_zewnatrz, wagi)]."""
    bm, weights = bmesh.new(), []
    for i, (p, out, *skin) in enumerate(anchors):
        p, out = Vector(p), Vector(out).normalized()
        across = out.cross(Vector((0, 0, 1))).normalized()
        wob = math.sin(i * 2.4 + seed)
        size = length * (.75 + .45 * abs(math.sin(i * 1.7 + seed)))
        rings = []
        for t, w, push in ((0, 1.0, .0), (.55, .85, sweep), (1, .22, sweep * .9)):
            c = p + out * push + Vector((0, 0, -size * t)) + across * wob * .016 * t
            hw = width * w / 2
            rings.append([bm.verts.new(c + across * hw), bm.verts.new(c + out * .006), bm.verts.new(c - across * hw)])
        weights += [skin[0] if skin else {bone: 1}] * 9
        for a, b in zip(rings, rings[1:]):
            for j in range(3):
                q = (j + 1) % 3
                bm.faces.new((a[j], a[q], b[q], b[j]))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if anchors and len(anchors[0]) > 2:
        return skinned(k, k.rig, name, bm, weights, mat, 50)
    return k.fix(k._object(name, bm, mat, 50), bone)


def tatters(k, name, cape, cols, columns, mat, width=.040, lift=.012):
    """Paski lezace na pelerynie: ida po jej kolejnych rzedach (pozycja, normalna i wagi), wiec nigdy w nia nie wchodza."""
    me, names = cape.data, {g.index: g.name for g in cape.vertex_groups}
    bm, weights = bmesh.new(), []
    for i, c in enumerate(columns):
        first = 1 + i % 2
        rings = []
        for step, w in enumerate((.70, 1.0, .85, .10)):
            row = min(first + step, 5)
            v = me.vertices[row * cols + c]
            across = (me.vertices[row * cols + c + 1].co - me.vertices[row * cols + c - 1].co).normalized()
            p = v.co + v.normal * (lift + .004 * step) + across * .012 * math.sin(2.1 * i + step)
            rings.append([bm.verts.new(p + across * width * w / 2), bm.verts.new(p + v.normal * .006),
                          bm.verts.new(p - across * width * w / 2)])
            weights += [{names[g.group]: g.weight for g in v.groups}] * 3
        for a, b in zip(rings, rings[1:]):
            for j in range(3):
                q = (j + 1) % 3
                bm.faces.new((a[j], a[q], b[q], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return skinned(k, k.rig, name, bm, weights, mat, 50)


def sniper(k):
    # Kaptur z tkaniny: ostrolukowy otwor, szpic zgiety do tylu i marszczenia zbiegajace do karku.
    def hood(u, v):
        phi = math.radians(-138 + 276 * u)
        sp, cp = math.sin(phi), math.cos(phi)
        back = max(0, (v - .30) / .70)
        close = math.sqrt(max(0, 1 - .998 * back ** 2.1))
        rx = .150 * close * (.93 + .07 * min(1, v * 6))
        rz = .140 * close
        top = max(0, cp)
        peak = .150 * math.exp(-((v - .56) / .27) ** 2) * top ** 5 + .030 * top ** 6 * (1 - v)
        crease = .013 * math.cos(phi * 7 + 2.6 * v) * smooth_step(v * 2.5) * close
        y = -.158 + .325 * v + .050 * top ** 4 * math.sin(math.pi * min(1, v * 1.1)) - .020 * (1 - v) * top + .018 * abs(sp) * (1 - v)
        return (rx + crease) * sp, y, 1.714 - .050 * back * (1 - top) + (rz + crease) * cp + peak
    sheet(k, "hood_shell", HEAD, hood, 20, 9, .008, (RED, DARK), lambda r, c: r == 0, smooth=38)
    nape(k, RED)
    k.add("mask", HEAD, k.hull([(1.572, .058, .074, -.018), (1.610, .092, .112, -.010), (1.680, .110, .131, -.004),
                                (1.745, .106, .126, 0), (1.790, .080, .098, .006)], 14, 2.0, front=.016), DARK, 45)
    k.visor("visor", HEAD, 1.700, .110, .131, -.003, .016, 62, .012, GLOW, 2.0, .016, count=6, offset=30)
    k.visor("brow", HEAD, 1.724, .109, .130, -.002, .018, 120, .016, RED, 2.0, .016, droop=-.008, count=8)
    k.visor("mask_seam", HEAD, 1.640, .101, .121, -.007, .012, 96, .010, RED, 2.0, .016, droop=.010, count=8)
    # Monokular nad prawym okiem: tubus, pierscien ostrosci i swiecaca soczewka.
    k.add("monocle_tube", HEAD, k.lathe([(-.050, .024), (-.012, .024), (-.008, .034), (.010, .034), (.014, .029), (.040, .029),
          (.044, .036), (.058, .036), (.060, .028)], 10), DARK, 35, loc=(-.052, -.158, 1.702), rot=(90, 0, -6))
    k.add("monocle", HEAD, k.lathe([(0, .027), (.006, .024), (.010, .012)], 10), GLOW, 40, loc=(-.046, -.216, 1.702),
          rot=(90, 0, -6))
    k.add("collar", NECK, k.hull([(1.458, .128, .118, .030), (1.492, .146, .134, .022), (1.530, .128, .122, .012),
                                  (1.566, .112, .116, .004), (1.574, .094, .100, .004)], 16, 2.0, (False, False)), RED, 60)

    k.shell("chest_plate", UPPER, CHEST, RED, [((0, -.030, 0), (0, 1, 0)), ((0, 0, 1.250), (.35, 0, -1)),
            ((0, 0, 1.460), (0, .4, 1)), ((.120, 0, 1.36), (1, 0, .5)), ((-.085, 0, 1.36), (-1, 0, .3))], .011, .013,
            lambda p, n: Vector((0, -.014 * max(0, 1 - abs(p.x) / .11), 0)), DARK, .011, facet=13)
    k.strap("chest_light_1", CHEST, [(.060, -.2, 1.285), (.082, -.2, 1.400)], .010, .006, .036, GLOW, UPPER)
    k.strap("sling", CHEST, [(-.120, -.04, 1.505), (-.03, -.2, 1.36), (.075, -.2, 1.22), (.150, -.05, 1.12)], .036, .010,
            .020, DARK, TORSO)
    k.shell("abdomen_plate", (RIBS, BELLY), BELLY, DARK, [((0, .05, 0), (0, 1, 0)), ((0, 0, 1.07), (0, 0, -1)),
            ((0, 0, 1.215), (0, 0, 1))], .009, .009, None, None, .01, [((0, 0, 1.14), (.2, 0, 1))], 14)
    belt(k, .040)
    pouch(k, "pouch_0", 58, .992, (.050, .034, .072))
    pouch(k, "pouch_1", 84, .992, (.050, .034, .072))

    # Plaszcz do lydek: waskie poly z przodu ze swiecaca krawedzia, z tylu dwa ogony i worek na zapasowa lufe.
    for side, s in SIDES:
        front = dict(top=1.045, length=.70, waist=(.160, .148), flare=(.105, .105), depth=.022, rows=7, seed=3 + s)
        k.coat(f"coat_front_{side}", side, 34, 96, folds=1.6, hem=lambda u: .06 * u, cols=7, tatter=.012,
               trim_edges=(False, False), **front)
        coat_edge(k, f"coat_edge_{side}", side, 34, GLOW, **front)
        k.coat(f"coat_back_{side}", side, 98, 180, length=.79, folds=2.1, depth=.030, hem=lambda u: -.05 * u, cols=9, rows=7,
               seed=6 + s, tatter=.022, top=1.045, waist=(.160, .148), flare=(.115, .160), trim_edges=(False, False))
    cape = mantle(k, "cape_mantle", front=.13, back=.27, side=.07, reach=(.318, .190, .030), neck=(.100, .104, .020, 1.530),
                  mat=RED, trim=DARK, folds=11, depth=.012, nu=26, nv=4, tatter=.010, tip=.05, seed=3)
    # Strzepy maskujace na wagach peleryny: pasy na plecach i rzad wychodzacy spod rabka (nie nad ramionami).
    names = {g.index: g.name for g in cape.vertex_groups}

    def hem(row, lift):
        out = []
        for c in range(26):
            a = math.radians(360 * (c + .5) / 26)
            if abs(math.sin(a)) > .68:
                continue
            v = cape.data.vertices[row * 27 + c]
            skin = {names[g.group]: g.weight for g in v.groups}
            away = Vector((v.co.x, v.co.y - .02, 0)).normalized()
            out.append((v.co + away * lift + Vector((0, 0, .026)), away, skin))
        return out
    tatters(k, "shreds_high", cape, 27, (9, 10, 11, 12, 13, 14, 15, 16), DARK)
    fringe(k, "shreds_low", CHEST, hem(5, -.010), .165, .040, RED, 4, .008)
    tube_rot = (0, 24, 0)
    k.add("barrel_case", CHEST, k.lathe([(-.300, .022), (-.292, .034), (-.210, .034), (-.206, .040), (-.190, .040),
          (-.186, .034), (.200, .034), (.204, .041), (.250, .041), (.262, .026)], 10), DARK, 44, loc=(-.010, .262, 1.270),
          rot=tube_rot)
    k.add("case_band", CHEST, k.api.bm_merge(*(k.lathe([(z, .0385), (z + .036, .0385)], 10) for z in (-.120, .080))), RED, 44,
          loc=(-.010, .262, 1.270), rot=tube_rot)

    for side, s in SIDES:
        b = limb(side)
        k.shell(f"shoulder_pad_{side}", (b["upper_arm"],), b["upper_arm"], DARK, [((s * .330, 0, 0), (s, 0, 0)),
                ((0, 0, 1.430), (0, 0, -1))], .008, .009, facet=14)
        bracer(k, side, s, .515, .700, lift=.010)
        for i in range(2):
            k.ring(f"wrap_{i}_{side}", b["forearm"], (s * (.440 + .034 * i), .068, 1.441), .026, .007, .006, (1, 0, 0),
                   bones=(b["forearm"], b["upper_arm"]), count=12, tilt=(0, 0, 10 - 20 * i))
        hand_plate(k, side, DARK)
        knee(k, side, s, .85, front=.022, light=False)
        shin(k, side, s, .150, .462, ridge=.018, wrap=.010)
    boots(k, .160, cap_lift=.014)


def long_rifle(k):
    body = k.api.bm_merge(
        cut([(-.150, .070), (-.150, .034), (-.060, .000), (.060, -.008), (.072, -.018), (.130, -.018), (.142, .002),
             (.255, .012), (.262, .082), (.060, .086), (-.110, .082)], .052, .010),
        # Kolba szkieletowa: gorna belka z poduszka policzka i dolny zastrzal.
        cut([(-.140, .078), (-.230, .080), (-.240, .096), (-.340, .096), (-.352, .080), (-.352, .040), (-.300, .036),
             (-.140, .040)], .034, .008),
        cut([(-.150, .030), (-.300, -.046), (-.352, -.056), (-.352, -.030), (-.300, -.014), (-.160, .050)], .028, .006),
        cut([(.250, .020), (.420, .028), (.440, .040), (.440, .068), (.420, .078), (.250, .080)], .050, .012),
        bar(k, [(.560, .015), (.566, .026), (.690, .026), (.700, .018)], 10, z=.050),
    )
    dark = k.api.bm_merge(
        bar(k, [(.420, .013), (.575, .013)], 8, z=.050), bar(k, [(.696, .012), (.708, .012)], 8, z=.050),
        *(bar(k, [(.592 + .030 * i, .0275), (.604 + .030 * i, .0275)], 10, z=.050) for i in range(3)),
        magazine(.100, -.012, .105, .060, .034, .012), grip(.030, .118), guard(k),
        cut([(-.346, .098), (-.374, .090), (-.374, -.062), (-.346, -.060)], .042, .008),
        # Luneta: okular, tubus z pokretlami i szeroki obiektyw z oslona.
        bar(k, [(-.150, .024), (-.146, .031), (-.096, .031), (-.082, .021), (.020, .021), (.024, .025), (.060, .025),
                (.064, .021), (.140, .021), (.172, .036), (.236, .036), (.240, .030)], 12, z=.112),
        cut([(-.050, .080), (-.046, .100), (-.022, .100), (-.018, .080)], .030, .004),
        cut([(.110, .080), (.114, .100), (.138, .100), (.142, .080)], .030, .004),
        k.block((.030, .034, .030), .006),
        # Zlozony dwojnog pod lozem.
        pipe(k, [(.024, .410, .020), (.030, .300, -.004), (.030, .200, -.010)], .008, 5, 1),
        pipe(k, [(-.024, .410, .020), (-.030, .300, -.004), (-.030, .200, -.010)], .008, 5, 1),
    )
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK), *side_lights(k, -.060, .180, .050, .027, .008)]


def sniper_gun(k, rig, root):
    rearm(k, long_rifle(k), .71)


# ---------------------------------------------------------------------- 3. Ciezki karabin: chodzaca lafeta

def heavy_gunner(k):
    # Helm jak wieza: niska kopula wpuszczona w kolnierz, przed twarza opuszczona zaslona z jedna szczelina.
    k.add("helmet", HEAD, k.hull([(1.585, .126, .140, .016), (1.640, .142, .160, .012), (1.730, .142, .160, .012),
                                  (1.800, .118, .134, .018), (1.838, .066, .080, .026)], 16, 3.0), RED, 30)
    k.visor("brow", HEAD, 1.762, .142, .160, .012, .030, 176, .022, RED, 3.0, count=12)

    def plate(u, v):
        p, n = hull_edge(-66 + 132 * u, .142, .160, .012, 3.0)
        q = p + n * (.024 - .012 * abs(2 * u - 1) + .014 * math.sin(math.pi * v)) + Vector((0, -.026 * v, 0))
        return q.x * (1 - .16 * v), q.y, 1.752 - .185 * v
    sheet(k, "face_shield", HEAD, plate, 10, 5, .014, DARK, smooth=30)
    k.visor("visor", HEAD, 1.702, .146, .170, .000, .018, 92, .028, GLOW, 3.0, count=8)
    for i in range(3):
        k.visor(f"face_slot_{i}", HEAD, 1.646 - .024 * i, .134 - .008 * i, .176, -.012, .009, 52, .026, RED, 3.0, count=5)
    for s in (-1, 1):
        k.add(f"ear_{s}", HEAD, k.lathe([(0, .050), (.018, .050), (.030, .036), (.036, .016)], 10), DARK, 30,
              loc=(s * .138, .000, 1.722), rot=(0, s * 90, 0))
    # Gorget: szeroka misa, w ktorej tonie szyja.
    k.add("collar", CHEST, k.hull([(1.430, .176, .158, .030), (1.500, .204, .184, .026), (1.572, .190, .176, .018),
                                   (1.580, .164, .152, .018), (1.520, .150, .140, .022)], 18, 2.4, (False, False)), RED, 32)
    k.visor("collar_rim", CHEST, 1.566, .190, .176, .018, .020, 356, .008, DARK, 2.4, count=18)

    def bulk(p, n):
        return Vector((0, -.040 * max(0, 1 - abs(p.x) / .20) * max(0, -n.y), 0))
    k.shell("chest_plate", UPPER, CHEST, RED, [((0, .000, 0), (0, 1, .05)), ((0, 0, 1.225), (0, .25, -1)),
            ((0, 0, 1.480), (0, .3, 1)), ((.165, 0, 1.40), (1, 0, .15)), ((-.165, 0, 1.40), (-1, 0, .15))], .038, .024,
            bulk, DARK, .015, [((0, 0, 1.330), (0, 0, 1))], 13)
    k.shell("back_plate", UPPER, CHEST, RED, [((0, .000, 0), (0, -1, 0)), ((0, 0, 1.19), (0, 0, -1)),
            ((0, 0, 1.49), (0, 0, 1)), ((.165, 0, 1.4), (1, 0, .15)), ((-.165, 0, 1.4), (-1, 0, .15))], .026, .018, None,
            None, facet=24)
    for i, z in enumerate((1.198, 1.134, 1.070)):
        k.shell(f"fold_{i}", (RIBS, BELLY, HIPS), BELLY, RED if i % 2 else DARK,
                [((0, .06, 0), (0, 1, 0)), ((0, 0, z - .038), (0, 0, -1)), ((0, 0, z + .030), (0, 0, 1))],
                .022 + .005 * i, .015, None, None, facet=20)
    for s in (-1, 1):
        k.strap(f"chest_light_{s}", CHEST, [(s * .070, -.2, 1.350), (s * .074, -.2, 1.440)], .016, .008, .086, GLOW, UPPER)
    k.bolts("chest_bolts", CHEST, [(s * x, -.2, z) for s in (-1, 1) for x, z in ((.130, 1.270), (.135, 1.430))], .012, DARK,
            UPPER, .064)
    belt(k, .068)
    # Tasety: ciezkie plyty bioder.
    for side, s in SIDES:
        def tasset(u, v, s=s):
            a = math.radians(-28 + 122 * u) * s
            flare = .046 * v
            return (s * .078 + (.128 + flare) * math.sin(a), -.004 - (.146 + flare) * math.cos(a),
                    1.020 - .220 * v + .030 * v * abs(2 * u - 1))
        k.add(f"tasset_{side}", limb(side)["thigh"], k.patch(tasset, 6, 3, .018, 1), (RED, DARK), 30)

    # Beben amunicyjny na plecach: lezacy walec szerszy niz barki, na stelazu.
    k.add("drum_mount", CHEST, k.hull([(1.180, .110, .060, 0, 5), (1.200, .130, .072, 0, 5), (1.450, .130, .072, 0, 5),
                                       (1.470, .108, .058, 0, 5)], 14), DARK, 32, loc=(0, .205, 0))
    drum = [(-.300, .060), (-.296, .150), (-.280, .178), (-.200, .178), (-.194, .190), (-.150, .190), (-.144, .178),
            (.144, .178), (.150, .190), (.194, .190), (.200, .178), (.280, .178), (.296, .150), (.300, .060)]
    k.add("ammo_drum", CHEST, k.lathe(drum, 16), RED, 32, loc=(0, .390, 1.330), rot=(0, 90, 0))
    k.add("drum_hub", CHEST, k.lathe([(-.322, .040), (-.314, .070), (-.290, .100), (.290, .100), (.314, .070), (.322, .040)],
                                     10), DARK, 32, loc=(0, .390, 1.330), rot=(0, 90, 0))
    k.add("ammo_window", CHEST, k.lathe([(-.120, .184), (.120, .184)], 16), DARK, 32, loc=(0, .390, 1.330), rot=(0, 90, 0))
    for i in range(5):  # luski widoczne w oknie bebna
        a = math.radians(-50 + 28 * i)
        k.add(f"drum_round_{i}", CHEST, k.lathe([(-.090, .013), (.040, .013), (.062, .010), (.092, .004)], 6), AMBER, 40,
              loc=(0, .390 + .184 * math.cos(a), 1.330 + .184 * math.sin(a)), rot=(0, 90, 0))

    for side, s in SIDES:
        b = limb(side)
        # Naramiennik-kopula z podniesiona krawedzia przy szyi.
        for i in range(3):
            def lame(u, v, i=i, s=s):
                a = math.radians(-80 + 160 * u)
                r = .118 + .014 * i + .010 * v
                t = math.radians(-34 + 38 * i + 46 * v)
                return (s * (.196 + .012 * i + (.150 + .012 * i) * math.sin(t)), .066 + r * 1.24 * math.sin(a),
                        1.452 + (r * 1.05) * math.cos(a) * math.cos(t * .9))
            k.add(f"shoulder_pad_{side}" if i == 0 else f"shoulder_lame_{i}_{side}", b["upper_arm"],
                  k.patch(lame, 6, 2, .016, 1), (RED, DARK), 40)
        bracer(k, side, s, .490, .712, lift=.026, under=1.400, grooves=[((s * .60, 0, 0), (1, 0, 0))])
        k.ring(f"elbow_{side}", b["forearm"], (s * .470, .068, 1.441), .054, .020, .008, (1, 0, 0), count=12,
               bones=(b["forearm"], b["upper_arm"]))
        hand_plate(k, side)
        cloth_leg(k, side, .640, .860, lift=.026)
        leg_back(k, side, s, .690)
        knee(k, side, s, 1.30, y=-.060, front=.018)
        shin(k, side, s, .140, .468, lift=.028, wrap=.050, ridge=.016)
    k.add("shoulder_light_L", limb("L")["upper_arm"], k.block((.014, .150, .016), .004), GLOW, loc=(.408, .066, 1.500),
          rot=(0, 40, 0))
    boots(k, .150, lift=.018, cap_lift=.030, facet=19)


def minigun(k):
    axis = -.020
    barrels = []
    for i in range(6):
        a = TAU * i / 6
        barrels.append(bar(k, [(.250, .018), (.936, .018), (.936, .011), (.915, .010)], 7,
                           math.cos(a) * .056, axis + math.sin(a) * .056))
    body = k.api.bm_merge(
        bar(k, [(.050, .060), (.056, .096), (.120, .100), (.126, .090), (.150, .090), (.156, .100), (.220, .100),
                (.246, .084), (.262, .084)], 12, z=axis),
        *(bar(k, [(f, .078), (f + .006, .092), (f + .040, .092), (f + .046, .078)], 12, z=axis) for f in (.350, .600, .850)),
        # Komora zasilania po prawej: tasma wchodzi tu z dolu.
        cut([(.060, .020), (.080, .052), (.200, .052), (.215, .020), (.215, -.090), (.060, -.090)], .060, .010, -.110),
        cut([(.070, .070), (.090, .100), (.190, .100), (.225, .070)], .070, .010),
    )
    dark = k.api.bm_merge(
        *barrels, bar(k, [(.250, .024), (.900, .024)], 6, z=axis),
        # Tylne uchwyty: plyta i dwa pionowe pastorały, dlonie leza w zerze.
        cut([(.030, .040), (.052, .056), (.052, -.110), (.030, -.096)], .150, .008),
        pipe(k, [(0, .040, .036), (0, -.004, .046), (0, -.012, -.020), (0, -.004, -.090), (0, .040, -.084)], .016, 7, 2),
        # Palak nosny nad komora.
        pipe(k, [(0, .080, .090), (0, .100, .160), (0, .250, .160), (0, .330, .060)], .012, 6, 3),
        bar(k, [(.110, .030), (.116, .038), (.250, .038), (.262, .026)], 8, .086, axis - .068),
    )
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK),
            ("rifle_hot", bar(k, [(.862, .0935), (.884, .0935)], 12, z=axis), GLOW),
            *side_lights(k, .070, .210, -.020, .101, .014)]


def heavy_gun(k, rig, root):
    rearm(k, minigun(k), .94)
    # Tasma: spod bebna lukiem za ramieniem do komory; ciagly lancuch i naboje w poprzek.
    line = arm_line(k, rig, Vector((-.215, .365, 1.160)), ((-.150, .080, -.230), (-.112, .135, -.080)), .048, 1.9, .055)
    skinned(k, rig, "ammo_links", *cord(line, (.034, .012), 4), DARK, 30)

    def shell():
        bm = k.lathe([(-.050, .017), (.018, .017), (.054, .005)], 5)
        bm.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
        return bm
    skinned(k, rig, "ammo_belt", *beads(k, line, shell), AMBER, 40)


# ---------------------------------------------------------------------- 4. Strzelba: doker Bulwaru w sztormiaku

def shotgunner(k):
    # Glowa: okragly helm nurka z maska przeciwgazowa, zanurzony w stojacym kolnierzu.
    k.add("helmet", HEAD, k.hull([(1.655, .118, .140, .010), (1.700, .125, .148, .008), (1.760, .118, .140, .010),
                                  (1.812, .090, .108, .014), (1.838, .050, .062, .018)], 16, 2.0), RED, 45)
    k.visor("helmet_rim", HEAD, 1.668, .121, .143, .009, .030, 356, .012, DARK, 2.0, count=20)
    k.add("helmet_ridge", HEAD, k.fin([(-.128, 1.750), (-.100, 1.812), (-.030, 1.852), (.050, 1.850), (.118, 1.800),
                                       (.140, 1.742), (.100, 1.760), (.040, 1.815), (-.030, 1.818), (-.090, 1.780)], .026), RED)
    k.add("face_dark", HEAD, k.hull([(1.560, .050, .066, -.030), (1.600, .092, .118, -.012), (1.672, .110, .134, -.002),
                                     (1.700, .106, .130, 0)], 14, 2.0, front=.020), DARK, 45)
    lenses = []
    for s in (-1, 1):
        q = Vector((s * .054, -.137, 1.660))
        turn = Matrix.Translation(q) @ k.api._enemy_rot(86, 0, s * 26)
        lens = k.lathe([(0, .028), (.008, .028), (.014, .016)], 10)
        lens.transform(turn)
        lenses.append(lens)
        k.add(f"lens_ring_{s}", HEAD, k.lathe([(-.020, .040), (.004, .040), (.010, .031)], 10), RED, 30, loc=q,
              rot=(86, 0, s * 26))
    k.add("visor", HEAD, k.api.bm_merge(*lenses), GLOW, 40)
    k.add("filter", HEAD, k.lathe([(-.030, .030), (0, .040), (.034, .040), (.042, .030), (.044, .012)], 12), RED, 30,
          loc=(0, -.160, 1.594), rot=(68, 0, 0))
    k.add("filter_core", HEAD, k.lathe([(0, .024), (.006, .020)], 10), AMBER, loc=(0, -.1995, 1.578), rot=(68, 0, 0))

    # Kolnierz: wysoki, rozchylony ku gorze i rozciety z przodu; zakrywa policzki i kark.
    def stand(u, v):
        a = 34 + 292 * u
        side = abs(math.sin(math.radians(a)))
        p, n = hull_edge(a, .112 + .066 * v, .116 + .070 * v, .022 + .010 * v, 2.2)
        front = max(0, math.cos(math.radians(a)))
        return p.x, p.y, 1.478 + (.180 - .070 * front + .010 * side) * v - .016 * front
    sheet(k, "collar", CHEST, stand, 18, 3, .014, (RED, DARK), lambda r, c: r == 2, smooth=45)

    # Plaszcz: jednolita gora z rekawami, poly do kostek, krotka peleryna sztormowa na barkach.
    body = k.shell("coat_body", (CHEST, RIBS, BELLY, HIPS, "DEF-shoulder.L", "DEF-shoulder.R"), CHEST, RED,
                   [((0, 0, 1.000), (0, 0, -1)), ((0, 0, 1.500), (0, 0, 1))], .018, .010, None, None, facet=22, skin=True)
    storm = mantle(k, "storm_cape", front=.150, back=.300, side=.075, neck=(.100, .104, .022, 1.528), reach=(.330, .205, .032),
           mat=RED, trim=DARK, folds=7, depth=.007, nu=26, nv=4, lift=.036, gap=26)
    for side, s in SIDES:
        front = dict(top=1.050, length=.82, waist=(.182, .168), flare=(.125, .105), depth=.022, rows=7, seed=2 + s)
        k.coat(f"coat_front_{side}", side, 6, 92, folds=1.5, mat=RED, trim=DARK, trim_edges=(False, False), cols=8, **front)
        coat_edge(k, f"coat_edge_{side}", side, 7, AMBER, 2.4, **front)
        k.coat(f"coat_back_{side}", side, 88, 178, 1.050, .84, (.184, .170), (.130, .140), 1.9, .030, None, RED, DARK,
               (False, False), 9, 7, seed=5 + s)
    for i in range(3):  # zapinki sztormiaka: belka i petla
        z = 1.405 - .085 * i
        k.on_body(f"toggle_{i}", CHEST if i < 2 else RIBS, k.block((.074, .016, .020), .006), AMBER, (.030, 0, z), 0, .034,
                  TORSO, roll=-8)
    belt(k, .056, AMBER)
    k.strap("bandolier", CHEST, [(.150, .02, 1.520), (.105, -.15, 1.430), (.0, -.2, 1.300), (-.105, -.2, 1.170),
                                 (-.170, -.05, 1.080)], .056, .012, .046, DARK, TORSO)
    cases, brass = [], []
    for i in range(7):
        t = i / 6
        p, n = k.surface((.098 - .190 * t, -.2, 1.408 - .222 * t), TORSO)
        turn = Matrix.Translation(p + n * .070) @ k.api._enemy_rot(0, 52, 0)
        for box, profile in ((cases, [(-.016, .015), (.040, .015), (.044, .011)]), (brass, [(-.034, .0165), (-.016, .0165)])):
            bm = k.lathe(profile, 8)
            bm.transform(turn)
            box.append(bm)
    k.add("shells", CHEST, k.api.bm_merge(*cases), RED, 35)
    k.add("shell_brass", CHEST, k.api.bm_merge(*brass), AMBER, 35)
    pouch(k, "pouch_0", 48, .990, (.080, .046, .084), lift=.030)
    # Hak portowy na plecach: gruby pret wystajacy nad prawy bark, z drewnianym uchwytem w poprzek.
    on = back_of(storm, body)
    path = [on(.105, 1.130, .040), on(.060, 1.250, .040), on(.010, 1.370, .040), on(-.035, 1.470, .044)]
    top = path[-1]
    path += [top + Vector((-.030, .004, .110)), top + Vector((-.075, .000, .205)), top + Vector((-.150, -.004, .225)),
             top + Vector((-.205, -.008, .165)), top + Vector((-.195, -.008, .090))]
    k.hose("dock_hook", CHEST, path, [.021, .021, .021, .022, .024, .026, .024, .017, .003], DARK, 7, 3)
    k.add("hook_grip", CHEST, k.lathe([(-.078, .018), (-.066, .026), (.066, .026), (.078, .018)], 9), AMBER, 44, loc=path[0],
          rot=(0, 70, 0))
    k.add("hook_loop", CHEST, k.block((.070, .034, .034), .008), DARK, loc=path[2], rot=(0, -20, 0))

    for side, s in SIDES:
        b = limb(side)
        k.shell(f"sleeve_{side}", (b["upper_arm"], b["forearm"]), b["upper_arm"], RED, [((s * .190, 0, 0), (-s, 0, 0)),
                ((s * .640, 0, 0), (s, 0, 0))], .012, .009, lambda p, n: .010 * smooth_step((abs(p.x) - .40) / .22), None,
                facet=17, skin=True)
        # Wywiniety mankiet: szerszy od rekawa.
        k.add(f"cuff_{side}", b["forearm"], k.lathe([(-.050, .060), (-.044, .068), (.040, .078), (.046, .066)], 12), DARK, 40,
              loc=(s * .660, .066, 1.441), rot=(0, s * 90, 0))
        k.add(f"shoulder_pad_{side}", b["upper_arm"], k.block((.080, .016, .046), .006), DARK, loc=(s * .400, .066, 1.512),
              rot=(-90, 0, 0))
        hand_plate(k, side, DARK)
        shin(k, side, s, .145, .440, lift=.016, wrap=.040)
    boots(k, .160, lift=.016, cap_lift=.026)


def shotgun(k):
    body = k.api.bm_merge(
        cut([(-.090, .088), (-.110, .060), (-.080, .010), (-.040, -.010), (.120, -.014), (.180, .004), (.190, .084),
             (.150, .096), (-.040, .100)], .066, .012),
        # Krotka scieta kolba.
        cut([(-.085, .074), (-.180, .050), (-.226, .034), (-.236, -.060), (-.206, -.074), (-.150, -.030), (-.070, .012)], .048,
            .012),
        # Czolenko pompki z zebrami.
        bar(k, [(.260, .030), (.266, .044), (.286, .044), (.290, .038), (.304, .038), (.308, .044), (.328, .044),
                (.332, .038), (.346, .038), (.350, .044), (.370, .044), (.374, .038), (.388, .038), (.392, .044), (.416, .044),
                (.422, .030)], 10, z=.012),
        # Wylot: szeroki, wyszczerbiony dzwon.
        bar(k, [(.515, .034), (.530, .046), (.560, .046), (.592, .058), (.598, .052), (.592, .040), (.560, .032)], 12, z=.062),
    )
    dark = k.api.bm_merge(
        bar(k, [(.180, .031), (.530, .031)], 10, z=.062), bar(k, [(.180, .024), (.490, .024), (.500, .016)], 8, z=.012),
        cut([(.450, -.014), (.450, .094), (.474, .094), (.474, -.014)], .046, .006),
        grip(.030, .118, .038), guard(k),
        cut([(-.232, .040), (-.252, .034), (-.262, -.066), (-.240, -.072)], .054, .008),
        cut([(.500, .092), (.508, .112), (.520, .112), (.524, .092)], .012, .003),
        bar(k, [(.556, .034), (.566, .034)], 10, z=.062),
        k.api.bm_box(.010, .120, .050, center=(.036, -.060, .040)),
    )
    spare = k.api.bm_merge(*(k.api.bm_prism(.052, .012, .012, sides=8, axis="Z", top_at_origin=False,
                                            offset=(.052, -.020 - .027 * i, .042)) for i in range(4)))
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK), ("rifle_shells", spare, AMBER),
            ("rifle_light_-1", k.api.bm_box(.006, .150, .010, center=(-.034, -.060, .056)), GLOW)]


def shotgun_gun(k, rig, root):
    rearm(k, shotgun(k), .60)


# ---------------------------------------------------------------------- 5. Pistolero: kaznodzieja Choru

def pistolero(k):
    # Kapelusz: rondo podgiete po bokach i opuszczone z przodu, wgniecione denko, biala wstega.
    def brim(u, v):
        a = TAU * u
        sa, ca = math.sin(a), math.cos(a)
        r = .92 + .08 * v
        rx, ry = (.100 + .172 * v) * r, (.120 + .200 * v) * r
        z = 1.778 + v * v * (.096 * abs(sa) ** 2.4 - .030 * abs(ca) ** 2) - .006 * v
        return rx * sa, .008 - ry * ca, z
    sheet(k, "hat_brim", HEAD, brim, 24, 4, .010, (RED, SHELL), lambda r, c: r == 3 and False, closed=True, smooth=55)
    k.add("helmet", HEAD, k.hull([(1.764, .112, .132, .008), (1.790, .111, .131, .008), (1.862, .098, .120, .012),
                                  (1.922, .086, .110, .016), (1.944, .070, .094, .018), (1.930, .046, .066, .018),
                                  (1.908, .020, .040, .018)], 16, 2.2, front=-.016), RED, 42)
    k.visor("hat_band", HEAD, 1.796, .110, .130, .008, .034, 356, .008, SHELL, 2.2, -.016, count=20)
    k.add("hat_pin", HEAD, k.lathe([(0, .020), (.006, .020), (.010, .010)], 6), GLOW, loc=(.098, -.070, 1.800),
          rot=(90, 0, 56))
    k.add("face_dark", HEAD, k.hull([(1.590, .082, .100, -.008), (1.640, .102, .124, -.004), (1.710, .110, .132, 0),
                                     (1.770, .106, .128, .004)], 14, 2.0, front=.010), DARK, 45)
    k.visor("visor", HEAD, 1.704, .109, .131, 0, .015, 96, .012, GLOW, 2.0, .010, droop=.006, count=8)

    # Chusta na twarzy: trojkat z faldami, spod niej wychodzi szal.
    def scarf(u, v):
        a = -84 + 168 * u
        p, n = hull_edge(a, .108 - .008 * v, .130 + .006 * v, -.002)
        side = abs(a) / 84
        q = p + n * (.006 + .026 * v * (1 - side) + (.012 * v if round(u * 12) % 2 else 0))
        return q.x, q.y, 1.664 - .010 * side - (.178 - .118 * side ** .7) * v
    sheet(k, "bandana", HEAD, scarf, 12, 4, .007, (SHELL, RED), lambda r, c: r == 3, smooth=20)
    k.add("collar", NECK, k.hull([(1.470, .116, .110, .030), (1.500, .132, .124, .022), (1.536, .118, .114, .012),
                                  (1.562, .096, .100, .008), (1.556, .080, .084, .008)], 16, 2.0, (False, False)), DARK, 60)

    # Ponczo ze szpicem z przodu i z tylu; pod spodem kamizelka i wysoki pas.
    poncho = mantle(k, "poncho", front=.255, back=.380, side=.085, neck=(.098, .102, .020, 1.528), reach=(.345, .215, .030), mat=RED,
           trim=SHELL, tip=.110, folds=8, depth=.013, nu=30, nv=5, lift=.030, seed=2)
    k.shell("vest", (RIBS, BELLY), BELLY, DARK, [((0, 0, 1.070), (0, 0, -1)), ((0, 0, 1.260), (0, 0, 1))], .010, .010,
            facet=15)
    for i in range(3):
        k.on_body(f"button_{i}", BELLY, k.block((.018, .010, .018), .004), SHELL, (0, 0, 1.092 + .045 * i), 0, .018, TORSO)
    belt(k, .060, SHELL)
    k.ring("gun_belt", HIPS, (0, .005, .985), .044, .012, .020, bones=(HIPS,), tilt=(0, 10, 0), count=18)
    cases = []
    for i in range(7):
        a = math.radians(118 + 20 * i)
        hit, _ = k.ray((0, 0, .990), (math.sin(a), -math.cos(a), 0), (HIPS,))
        bm = k.lathe([(-.022, .009), (.014, .009), (.026, .003)], 6)
        bm.transform(Matrix.Translation(hit + Vector((math.sin(a), -math.cos(a), 0)) * .040))
        cases.append(bm)
    k.add("cartridges", HIPS, k.api.bm_merge(*cases), SHELL, 40)

    # Ogony dlugiego plaszcza tylko z tylu i po bokach: nogi zostaja odsloniete.
    for side, s in SIDES:
        k.coat(f"coat_tail_{side}", side, 104, 178, 1.030, .74, (.164, .150), (.110, .170), 1.7, .028, lambda u: .06 * u,
               DARK, SHELL, (True, False), 8, 7, seed=4 + s, tatter=.010)
        b = limb(side)
        # Kabura na udzie: gieta skora, odwiniety kolnierz i rzemien.
        lean = Matrix.Translation((s * .206, -.012, .850)) @ k.api._enemy_rot(6, s * 7, 0)
        holster = cut([(.036, .100), (-.052, .100), (-.056, .060), (-.034, -.030), (-.026, -.120), (.014, -.126),
                       (.022, -.040), (.034, .010)], .050, .012)
        holster.transform(lean)
        k.add(f"holster_{side}", b["thigh"], holster, RED, 35)
        flap = cut([(.042, .108), (-.058, .108), (-.062, .070), (-.010, .052), (.042, .070)], .062, .010)
        flap.transform(lean)
        k.add(f"holster_flap_{side}", b["thigh"], flap, DARK, 35)
        k.ring(f"thigh_strap_{side}", b["thigh"], (s * .095, .015, .790), .028, .010, .026, bones=(b["thigh"],), count=14)
        # Ochraniacze skorzane na nogach i cholewy z ostroga.
        k.shell(f"chaps_{side}", (b["thigh"],), b["thigh"], RED, [((0, .040, 0), (0, 1, 0)),
                ((s * .10, 0, .585), (s * .75, 0, -1)), ((0, 0, .880), (0, -.6, 1)), ((s * .046, 0, 0), (-s, 0, 0))], .012, .010,
                lambda p, n: .014 * smooth_step((.74 - p.z) / .15), DARK, .010, facet=8)
        seam = []
        for i in range(8):  # fredzle wzdluz zewnetrznego szwu
            hit, n = k.surface((s * .30, .020, .840 - .034 * i), (b["thigh"],))
            seam.append((hit + n * (.022 + .003 * i), Vector((s, .35, 0))))
        fringe(k, f"chaps_fringe_{side}", b["thigh"], seam, .075, .030, DARK, 3 + s, .022)
        knee(k, side, s, .85, DARK, y=-.050, light=False)
        shin(k, side, s, .150, .420, DARK, SHELL, .012, .010, .070)
        cx = s * .092
        heel, _ = k.ray((cx, .030, .070), (0, 1, 0), (b["foot"],))
        wheel = heel + Vector((0, .040, 0))
        k.add(f"spur_{side}", b["foot"], k.lathe([(-.005, .010), (-.005, .028), (.005, .028), (.005, .010)], 8), SHELL, None,
              loc=wheel, rot=(0, 90, 0))
        k.hose(f"spur_arm_{side}", b["foot"], [heel, wheel], .011, SHELL, 5, 1)
        bracer(k, side, s, .560, .705, DARK, SHELL, .012)
        k.shell(f"sleeve_{side}", (b["upper_arm"], b["forearm"]), b["upper_arm"], DARK, [((s * .200, 0, 0), (-s, 0, 0)),
                ((s * .560, 0, 0), (s, 0, 0))], .008, .008, None, None, facet=20, skin=True)
        hand_plate(k, side, RED)
    boots(k, .160, cap=DARK, cap_lift=.012)

    # Dlugi szal na plecach, przesuniety na lewo; lezy na ponczu i odstaje dopiero ponizej jego rabka.
    on = back_of(poncho)

    def tail(u, v):
        x = .058 + .060 * (u - .5) * (1 + .5 * v) + .022 * math.sin(5 * v)
        z = 1.520 - .560 * v
        p = on(x, max(z, 1.190), .020)
        return x, p.y + .010 * math.cos(9 * v + 4 * u), z - .030 * u * v
    rows = [[Vector(tail(c / 3, r / 8)) for c in range(4)] for r in range(9)]
    k._skin_grid("scarf_tail", rows, [[body_weights(k, p, (CHEST, RIBS, BELLY, NECK)) for p in row] for row in rows], SHELL,
                 None, True)
    k.add("scarf_knot", CHEST, k.hull([(-.030, .024, .018, 0), (0, .034, .028, 0), (.028, .020, .016, 0)], 8), SHELL, 60,
          loc=on(.052, 1.500, .012))


def revolver(k):
    body = k.api.bm_merge(
        # Rama z mostkiem nad bebnem i kurkiem.
        cut([(-.034, .070), (-.046, .092), (-.034, .098), (-.014, .082), (.105, .082), (.112, .074), (.112, .010), (.030, .004),
             (-.020, .010), (-.040, .036)], .030, .006),
        bar(k, [(.100, .018), (.236, .018), (.240, .023), (.262, .023), (.264, .014)], 8, z=.056),
        cut([(.110, .072), (.250, .072), (.246, .086), (.236, .086), (.230, .080), (.110, .082)], .012, .002),
        cut([(.110, .014), (.215, .024), (.222, .034), (.110, .040)], .018, .004),
    )
    drum = k.lathe([(.024, .024), (.030, .032), (.084, .032), (.090, .026)], 12)
    for v in drum.verts:  # wyzlobienia bebna
        a = math.atan2(v.co.y, v.co.x)
        if .029 < v.co.z < .085 and round(a / (TAU / 12)) % 2:
            v.co.x, v.co.y = v.co.x * .84, v.co.y * .84
    drum.transform(Matrix.Translation((0, 0, .046)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    dark = k.api.bm_merge(
        cut([(.020, .014), (-.026, .022), (-.044, -.010), (-.054, -.070), (-.066, -.098), (-.050, -.112), (-.014, -.104),
             (-.012, -.060), (.004, -.014)], .034, .009),
        guard(k, .010, .070, .040, .010), bar(k, [(.258, .010), (.266, .010)], 6, z=.056))
    return body, drum, dark


def pistolero_gun(k, rig, root):
    body, drum, dark = revolver(k)
    rearm(k, [("rifle_body", body, RED), ("rifle_drum", drum, SHELL), ("rifle_frame", dark, DARK)], .26)
    # Drugi rewolwer w lewej dloni (pozycja z klipu celowania), odchylony na zewnatrz.
    strike(rig, AIM)
    at_hand = rig.matrix_world @ rig.pose.bones["DEF-hand.L"].matrix @ Vector((0, .075, 0))
    hand = k.api.empty("hand_L")
    k.api._enemy_bone_child(hand, rig, "DEF-hand.L", Matrix.Translation(at_hand) @ Matrix.Scale(root.scale.x, 4))
    body, drum, dark = revolver(k)
    for name, bm, mat in (("pistol_L", body, RED), ("pistol_drum_L", drum, SHELL), ("pistol_frame_L", dark, DARK)):
        part(k, name, bm, mat, hand)
    strike(rig, IDLE)


# ---------------------------------------------------------------------- 6. Miotacz: palacz Kurogane

def flamer(k):
    # Skorzany kaptur i maska spawalnicza: jedna gieta plyta z okienkiem, zawiasy i dwa filtry.
    k.add("hood", HEAD, k.hull([(1.545, .112, .118, .022), (1.600, .124, .140, .016), (1.690, .126, .148, .014),
                                (1.770, .114, .134, .018), (1.822, .080, .098, .026), (1.840, .040, .054, .034)], 16, 2.0), DARK, 60)

    def mask(u, v):
        a = -82 + 164 * u
        edge = abs(a) / 82
        p, n = hull_edge(a, .126, .150, .010, 2.4)
        chin = smooth_step((v - .55) / .45)
        q = p + n * (.012 + .012 * math.sin(math.pi * min(1, v * 1.2)))
        return q.x * (1 - .30 * chin), q.y - .020 * chin * (1 - edge) - .010 * (1 - edge), \
            1.806 - (.250 - .085 * edge ** 2) * v - .022 * edge * (1 - v)
    sheet(k, "face_plate", HEAD, mask, 12, 6, .012, RED, smooth=34)
    k.visor("visor_frame", HEAD, 1.712, .143, .186, .010, .066, 76, .018, DARK, 2.5, count=8)
    k.visor("visor", HEAD, 1.712, .143, .186, .010, .036, 58, .024, GLOW, 2.5, count=8)
    k.add("mask_valve", HEAD, k.lathe([(-.020, .034), (.008, .034), (.014, .026), (.010, .020)], 10), DARK, 46,
          loc=(0, -.182, 1.622), rot=(74, 0, 0))
    k.add("valve_core", HEAD, k.lathe([(0, .019), (.012, .017)], 8), RED, 46, loc=(0, -.186, 1.621), rot=(74, 0, 0))
    for s in (-1, 1):
        k.add(f"mask_pivot_{s}", HEAD, k.lathe([(0, .036), (.016, .036), (.022, .024), (.034, .020), (.036, .010)], 8), AMBER, 30,
              loc=(s * .126, .000, 1.724), rot=(0, s * 90, 0))
        k.add(f"filter_{s}", HEAD, k.lathe([(-.034, .026), (-.006, .030), (0, .042), (.036, .042), (.042, .034), (.044, .014)], 12),
              DARK, 32, loc=(s * .088, -.134, 1.588), rot=(72, 0, s * 44))
        k.add(f"filter_ring_{s}", HEAD, k.lathe([(.008, .0445), (.020, .0445)], 12), AMBER, 32,
              loc=(s * .088, -.134, 1.588), rot=(72, 0, s * 44))
    k.add("collar", CHEST, k.hull([(1.445, .150, .134, .034), (1.500, .166, .148, .028), (1.552, .146, .138, .020),
                                   (1.560, .124, .118, .020)], 16, 2.0, (False, False)), DARK, 50)

    # Fartuch: sztywny przod od piersi po golenie, bursztynowa lamowka i poprzeczna kieszen.
    k.shell("chest_plate", UPPER, CHEST, RED, [((0, -.030, 0), (0, 1, 0)), ((0, 0, 1.215), (0, 0, -1)),
            ((0, 0, 1.440), (0, .2, 1)), ((.108, 0, 1.40), (1, 0, .35)), ((-.108, 0, 1.40), (-1, 0, .35))], .020, .013, None,
            AMBER, .012, facet=14)
    k.shell("apron_bib", (RIBS, BELLY, HIPS, CHEST), BELLY, DARK, [((0, -.010, 0), (0, 1, 0)), ((0, 0, 1.000), (0, 0, -1)),
            ((0, 0, 1.250), (0, 0, 1))], .016, .011, None, None, facet=14, skin=True)
    for side, s in SIDES:
        k.coat(f"apron_{side}", side, 0, 74, 1.045, .66, (.176, .166), (.060, .066), 1.0, .012, lambda u: -.05 * u, DARK, AMBER,
               (False, True), 6, 6, stiff=.35, seed=3)
        k.strap(f"harness_{s}", CHEST, [(s * .100, -.14, 1.430), (s * .112, .0, 1.525), (s * .104, .12, 1.440)], .046, .012,
                .026, DARK, UPPER)
    belt(k, .060)
    pouch(k, "pouch_0", 78, .990, (.066, .044, .088))
    pouch(k, "pouch_1", 160, .985, (.092, .050, .088), RED, DARK)
    k.on_body("igniter", HIPS, k.lathe([(-.060, .016), (-.052, .022), (.040, .022), (.046, .012), (.062, .012)], 8), RED,
              (0, 0, .985), -76, .020, (HIPS, BELLY), 35)

    # Dwie butle na stelazu, laczone kolektorem z zaworem; manometr swieci z tylu.
    for label, s in (("L", 1), ("R", -1)):
        tank = [(-.300, .040), (-.296, .080), (-.270, .108), (-.236, .118), (-.100, .118), (-.096, .124), (-.066, .124),
                (-.062, .118), (.128, .118), (.132, .124), (.162, .124), (.166, .118), (.196, .116), (.240, .092), (.262, .050),
                (.268, .034), (.300, .034)]
        k.add(f"tank_{label}", CHEST, k.lathe(tank, 14), RED, 32, loc=(s * .132, .300, 1.310))
        for i, z in enumerate((-.081, .147)):
            k.add(f"tank_band_{label}{i}", CHEST, k.lathe([(z - .012, .1265), (z + .012, .1265)], 14), DARK, 32,
                  loc=(s * .132, .300, 1.310))
        k.add(f"tank_valve_{label}", CHEST, k.lathe([(.296, .022), (.318, .022), (.320, .040), (.334, .040), (.336, .012)], 8), AMBER,
              30, loc=(s * .132, .300, 1.310))
    k.hose("manifold", CHEST, [(.132, .300, 1.600), (.110, .300, 1.668), (0, .300, 1.690), (-.110, .300, 1.668), (-.132, .300, 1.600)],
           .015, DARK, 7, 3)
    k.add("tank_rack", CHEST, k.hull([(1.120, .120, .034, 0, 5), (1.140, .150, .046, 0, 5), (1.430, .150, .046, 0, 5),
                                      (1.450, .120, .034, 0, 5)], 12), DARK, 32, loc=(0, .190, 0))
    k.add("gauge", CHEST, k.lathe([(-.020, .036), (.010, .046), (.018, .046), (.020, .036)], 12), DARK, 32, loc=(0, .412, 1.400),
          rot=(-90, 0, 0))
    k.add("gauge_dial", CHEST, k.lathe([(0, .036), (.003, .034)], 12), GLOW, loc=(0, .432, 1.400), rot=(-90, 0, 0))
    k.hose("gauge_pipe", CHEST, [(0, .300, 1.690), (0, .372, 1.560), (0, .398, 1.440)], .010, DARK, 6, 3)

    for side, s in SIDES:
        b = limb(side)
        # Skorzane rekawice po lokiec z rozszerzonym mankietem.
        k.add(f"glove_{side}", b["forearm"], k.lathe([(-.115, .084), (-.108, .092), (-.040, .072), (.050, .060), (.110, .054),
              (.114, .046)], 12), RED, 40, loc=(s * .610, .066, 1.441), rot=(0, s * 90, 0))
        k.add(f"glove_band_{side}", b["forearm"], k.lathe([(-.020, .072), (-.016, .076), (.004, .074), (.008, .066)], 12), DARK, 40,
              loc=(s * .610, .066, 1.441), rot=(0, s * 90, 0))
        hand_plate(k, side, RED)
        for i in range(2):
            def lame(u, v, i=i, s=s):
                a = math.radians(-70 + 140 * u)
                r = .092 + .008 * i + .010 * v
                return s * (.182 + .072 * i + .100 * v), .066 + r * 1.14 * math.sin(a), 1.448 + r * math.cos(a) - .012 * i
            k.add(f"shoulder_pad_{side}" if i == 0 else f"shoulder_lame_{side}", b["upper_arm"], k.patch(lame, 6, 2, .012, 1),
                  (RED if s > 0 or i else DARK, DARK), 40)
        knee(k, side, s, 1.05)
        shin(k, side, s, .150, .468, lift=.016, wrap=.040)
        leg_back(k, side, s, .735)
    boots(k, .160, lift=.014, cap_lift=.024)


def flame_lance(k):
    body = k.api.bm_merge(
        cut([(-.150, .070), (-.160, .030), (-.080, -.004), (.090, -.014), (.200, .006), (.215, .040), (.200, .090), (.060, .102),
             (-.080, .096)], .074, .014),
        # Oslona cieplna lancy z pierscieniami.
        bar(k, [(.200, .036), (.206, .052), (.236, .052), (.242, .044), (.300, .044), (.306, .052), (.326, .052), (.332, .044),
                (.390, .044), (.396, .052), (.416, .052), (.422, .044), (.480, .044), (.486, .052), (.512, .052), (.520, .034)], 12,
            z=.050),
        bar(k, [(.690, .034), (.700, .050), (.740, .058), (.784, .066), (.792, .058), (.784, .050), (.750, .040)], 12, z=.050),
        bar(k, [(-.120, .030), (-.110, .044), (.060, .044), (.072, .028)], 10, z=-.050, x=0),
    )
    dark = k.api.bm_merge(
        bar(k, [(.500, .026), (.700, .026)], 10, z=.050), bar(k, [(.745, .042), (.754, .042)], 12, z=.050),
        pipe(k, [(0, .180, -.004), (0, .260, -.022), (0, .600, -.022), (0, .720, -.026)], .010, 6, 2),
        cut([(.560, -.034), (.560, .086), (.584, .086), (.584, -.034)], .030, .006),
        grip(.030, .120, .038), guard(k),
        pipe(k, [(0, .250, .000), (0, .262, -.070), (0, .280, -.110)], .018, 7, 2),
        bar(k, [(.706, .018), (.750, .018), (.756, .012)], 7, z=-.026),
        pipe(k, [(.0, -.060, .098), (.0, -.030, .140), (.0, .110, .140), (.0, .140, .098)], .009, 6, 2),
    )
    flame = bar(k, [(.752, .007), (.766, .019), (.786, .017), (.812, .008), (.836, .002)], 7, z=-.020)
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK), ("rifle_hot", flame, AMBER),
            *side_lights(k, .000, .150, .052, .038)]


def flamer_gun(k, rig, root):
    rearm(k, flame_lance(k), .80)
    # Waz pancerny: z prawej butli za ramieniem do zbiorniczka pod lanca, spiety obejmami.
    line = arm_line(k, rig, Vector((-.150, .300, 1.020)), ((-.020, -.170, -.120), (0, -.110, -.055)), .050, .4)
    skinned(k, rig, "hose_0", *cord(line, (.019, .019), 7), DARK)
    skinned(k, rig, "hose_cuffs", *beads(k, line[1::4], lambda: k.lathe([(-.010, .019), (-.008, .027), (.008, .027), (.010, .019)],
                                                                      7), 0), AMBER)


# ---------------------------------------------------------------------- 7. Lapacz: rybak Bulwaru

def netter(k):
    # Szeroki, miekki kaptur rybacki z wywinietym rantem i drutem w daszku; pod nim maska z dwoma szczelinami.
    def hood(u, v):
        phi = math.radians(-142 + 284 * u)
        sp, cp = math.sin(phi), math.cos(phi)
        back = max(0, (v - .35) / .65)
        flare = .030 * max(0, 1 - v * 4)
        close = math.sqrt(max(0, 1 - .998 * back ** 2.1))
        rx = .156 * close + flare
        rz = .146 * close + flare * .7
        droop = -.040 * back * (1 - .5 * max(0, cp))
        crease = .012 * math.cos(phi * 6 + 1.5 * v) * smooth_step(v * 2.5) * close
        y = -.176 + .345 * v - .030 * (1 - v) * max(0, cp) ** 2 + .030 * abs(sp) * (1 - v)
        return (rx + crease) * sp, y, 1.708 - .020 * back + (rz + crease) * cp + droop
    sheet(k, "hood", HEAD, hood, 18, 7, .010, (RED, DARK), lambda r, c: r == 0, smooth=38)
    nape(k, RED)
    k.add("mask", HEAD, k.hull([(1.566, .056, .078, -.024), (1.610, .094, .118, -.012), (1.690, .112, .134, -.004),
                                (1.760, .104, .124, 0), (1.790, .080, .098, .004)], 14, 2.2, front=.012), DARK, 40)
    k.visor("visor", HEAD, 1.700, .112, .134, -.004, .020, 104, .012, GLOW, 2.2, .012, droop=.012, count=8)
    k.add("visor_bridge", HEAD, k.block((.030, .024, .040), .006), DARK, loc=(0, -.146, 1.698))
    k.visor("jaw_guard", HEAD, 1.628, .100, .124, -.010, .052, 90, .014, RED, 2.2, .012, droop=-.010, count=8)
    k.add("collar", NECK, k.hull([(1.455, .134, .124, .032), (1.492, .152, .140, .024), (1.536, .134, .126, .014),
                                  (1.560, .110, .112, .008), (1.554, .092, .096, .008)], 16, 2.0, (False, False)), DARK, 60)

    # Krotki plaszcz: rozpiety, do polowy uda; plecy przykrywa rozwieszona siec.
    k.shell("coat_body", (CHEST, RIBS, BELLY, HIPS, "DEF-shoulder.L", "DEF-shoulder.R"), CHEST, DARK,
            [((0, .075, 0), (0, 1, 0)), ((0, 0, 1.000), (0, 0, -1)), ((0, 0, 1.500), (0, 0, 1))], .012, .009, None, None, facet=32,
            skin=True)
    k.shell("chest_plate", UPPER, CHEST, RED, [((0, -.030, 0), (0, 1, 0)), ((0, 0, 1.225), (0, .2, -1)),
            ((0, 0, 1.450), (0, .3, 1)), ((.120, 0, 1.36), (1, 0, .2)), ((-.120, 0, 1.36), (-1, 0, .2))], .024, .014, None, DARK,
            .012, [((0, 0, 1.340), (0, 0, 1))], 14)
    for side, s in SIDES:
        k.coat(f"coat_front_{side}", side, 24, 100, 1.045, .40, (.174, .160), (.075, .070), 1.6, .016, lambda u: .05 * u, DARK, AMBER,
               (False, False), 7, 4, seed=2 + s)
    wide = 10
    cape = k.cape("cape_back", 1.490, .84, .185, .150, .155, .130, 4.4, .034, DARK, RED, cols=wide, rows=6, wrap=.42, seed=5,
                  lining=True)
    levels = len(cape.data.vertices) // 2 // (wide + 1) - 1
    lattice(k, "net_drape", cape, AMBER, levels - 1, wide, .0042)
    names = {g.index: g.name for g in cape.vertex_groups}
    floats, share = [], []
    for i in range(0, wide + 1, 2):  # plywaki na rabku: te same wagi co tkanina
        v = cape.data.vertices[levels * (wide + 1) + i]
        bm = k.lathe([(-.028, .010), (-.018, .023), (.018, .023), (.028, .010)], 6)
        bm.transform(Matrix.Translation(v.co + Vector((0, .006, -.010))) @ Matrix.Rotation(math.pi / 2, 4, "Y"))
        share += [{names[g.group]: g.weight for g in v.groups}] * len(bm.verts)
        floats.append(bm)
    skinned(k, k.rig, "net_floats", k.api.bm_merge(*floats), share, RED, 60)
    belt(k, .056, AMBER)

    # Zwoj sieci na lewym biodrze: grube petle liny przewiazane bursztynowym pasem, obok obciazniki.
    loops = []
    for i in range(3):
        pts = [((.012 * (i - 1) + .010 * math.sin(3 * a + i)), (.092 + .006 * i) * math.sin(a), (.122 + .008 * i) * math.cos(a) - .010 * i)
               for a in (TAU * j / 11 for j in range(12))]
        loops.append(k.tube([(x + .030 * i, y, z) for x, y, z in pts], .017, 5, 1))
    roll = k.api.bm_merge(*loops)
    hang = Matrix.Translation((.228, -.030, .900)) @ k.api._enemy_rot(0, -9, -12)
    roll.transform(hang)
    k.add("net_roll", HIPS, roll, RED, 80)
    tie = k.block((.110, .046, .056), .010)
    tie.transform(hang @ Matrix.Translation((.026, 0, .118)))
    k.add("net_tie", HIPS, tie, AMBER, 35)
    k.strap("net_strap", HIPS, [(.150, -.08, 1.045), (.190, -.03, 1.020), (.180, .04, 1.045)], .040, .012, .026, DARK, (HIPS, BELLY))
    for i, angle in enumerate((-46, -66, -86)):
        k.on_body(f"net_weight_{i}", HIPS, k.lathe([(-.034, .008), (-.024, .021), (.010, .021), (.026, .010), (.036, .006)], 8), RED,
                  (0, 0, .975), angle, .020, (HIPS, BELLY), 40)
    mantle(k, "shoulder_cape", front=.120, back=.170, side=.085, neck=(.104, .108, .022, 1.526), reach=(.330, .205, .032), mat=RED,
           trim=AMBER, folds=6, depth=.008, nu=26, nv=4, lift=.030, gap=40, trim_back=True)

    for side, s in SIDES:
        b = limb(side)
        k.shell(f"sleeve_{side}", (b["upper_arm"], b["forearm"]), b["upper_arm"], DARK, [((s * .200, 0, 0), (-s, 0, 0)),
                ((s * .560, 0, 0), (s, 0, 0))], .010, .009, None, None, facet=20, skin=True)
        # Gumowe rekawice z grubym rantem.
        k.add(f"bracer_{side}", b["forearm"], k.lathe([(-.090, .070), (-.084, .078), (-.066, .078), (-.060, .068), (.020, .060),
              (.100, .054), (.104, .046)], 12), RED, 40, loc=(s * .620, .066, 1.441), rot=(0, s * 90, 0))
        hand_plate(k, side, RED)
        # Wodery: cholewy do polowy uda z wywinietym mankietem.
        cx = s * .094
        k.shell(f"wader_{side}", (b["thigh"], b["shin"]), b["shin"], RED, [((0, 0, .150), (0, 0, -1)), ((0, 0, .720), (0, 0, 1))],
                .015, .010, None, None, facet=20, skin=True)
        k.ring(f"wader_cuff_{side}", b["thigh"], (cx, .010, .700), .052, .018, .010, bones=(b["thigh"],), count=14, mat=RED)
        k.ring(f"wader_band_{side}", b["thigh"], (cx, .010, .668), .014, .012, .012, bones=(b["thigh"],), count=14, mat=AMBER)
        knee(k, side, s, .95, DARK, y=-.056, light=False)
    boots(k, .170, upper=RED, cap=DARK, lift=.014, cap_lift=.022)


def net_launcher(k):
    axis = .060
    body = k.api.bm_merge(
        cut([(-.170, .096), (-.186, .040), (-.110, -.006), (.110, -.016), (.170, .010), (.180, .110), (.100, .124), (-.110, .120)],
            .084, .016),
        # Komora sprezonego gazu i lejek wylotu.
        bar(k, [(.160, .060), (.170, .084), (.300, .084), (.310, .074), (.330, .074), (.340, .084), (.440, .084), (.500, .098),
                (.570, .124), (.640, .146), (.690, .152), (.700, .140), (.690, .128), (.620, .110)], 14, z=axis),
        cut([(-.170, .080), (-.250, .060), (-.330, .060), (-.340, -.050), (-.310, -.060), (-.240, -.006), (-.160, .030)], .044, .010),
    )
    dark = k.api.bm_merge(
        bar(k, [(.610, .112), (.622, .112)], 14, z=axis), bar(k, [(.306, .079), (.334, .079)], 14, z=axis),
        grip(.030, .120, .040), guard(k),
        cut([(-.332, .068), (-.352, .062), (-.360, -.060), (-.332, -.064)], .054, .008),
        pipe(k, [(0, .240, -.020), (0, .252, -.084), (0, .268, -.126)], .020, 7, 2),
        bar(k, [(-.080, .020), (-.070, .032), (.110, .032), (.124, .018)], 8, .060, .030),
        pipe(k, [(.060, .120, .030), (.082, .170, .034), (.088, .220, .056)], .010, 5, 2),
        cut([(.100, .120), (.110, .158), (.126, .162), (.134, .120)], .018, .004),
    )
    # Siec w wylocie: promienie i dwa kregi, w rogach cztery obciazniki.
    net = []
    for i in range(8):
        a = TAU * i / 8
        net.append(pipe(k, [(0, .650, axis), (.124 * math.cos(a), .676, axis + .124 * math.sin(a))], .006, 4, 1))
    for r, f in ((.052, .661), (.092, .670)):
        net.append(k.tube([(r * math.cos(TAU * j / 12), -f, axis + r * math.sin(TAU * j / 12)) for j in range(13)], .006, 4, 1))
    weights = k.api.bm_merge(*(bar(k, [(.640, .012), (.650, .024), (.690, .024), (.712, .010)], 8, .104 * math.cos(a),
                                   axis + .104 * math.sin(a)) for a in (TAU * (i + .5) / 4 for i in range(4))))
    return [("rifle_body", body, RED), ("rifle_frame", dark, DARK), ("rifle_net", k.api.bm_merge(*net), AMBER),
            ("rifle_weights", weights, RED),
            ("rifle_hot", k.tube([(.147 * math.cos(TAU * j / 16), -.696, axis + .147 * math.sin(TAU * j / 16)) for j in range(17)],
                                .0065, 4, 1), AMBER), *side_lights(k, -.080, .120, .070, .043)]


def netter_gun(k, rig, root):
    rearm(k, net_launcher(k), .72)


DRESS = {"gunner": gunner, "sniper": sniper, "heavy_gunner": heavy_gunner, "shotgunner": shotgunner, "pistolero": pistolero,
         "flamer": flamer, "netter": netter}
FINISH = {"gunner": gunner_gun, "sniper": sniper_gun, "heavy_gunner": heavy_gun, "shotgunner": shotgun_gun,
          "pistolero": pistolero_gun, "flamer": flamer_gun, "netter": netter_gun}
