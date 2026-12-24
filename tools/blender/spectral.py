"""Buduje modele spelli: spectral_wolf.glb i spectral_resonants.glb.

Uruchomienie: D:/Blender/blender.exe -b -t 4 --factory-startup -P tools/blender/spectral.py -- [wolf|resonants]
Kolor wierzchołków (R) to udział żaru: 1 = oczy i runy, 0 = ciało widma.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
assets = root / "public/assets/models"
parts = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mesh_object(name, bm):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def paint(obj, glow):
    layer = obj.data.color_attributes.get('Color') or obj.data.color_attributes.new(
        'Color', 'BYTE_COLOR', 'CORNER')
    for item in layer.data:
        item.color = (glow, glow, glow, 1)


def loft(name, rings, segments=16):
    """rings: (środek, pół szerokości, pół wysokości, kierunek osi)."""
    bm = bmesh.new()
    loops = []
    for centre, w, h, axis in rings:
        axis = Vector(axis).normalized()
        side = Vector((1, 0, 0))
        up = side.cross(axis).normalized()
        if up.z < 0:
            up.negate()
        loops.append([
            bm.verts.new(Vector(centre) + side * math.cos(a) * w + up * math.sin(a) * h)
            for a in (math.tau * i / segments for i in range(segments))])
    for a, b in zip(loops, loops[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[0])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm)


def tube(name, points):
    rings = []
    for i, (p, r) in enumerate(points):
        a = Vector(points[max(0, i - 1)][0])
        b = Vector(points[min(len(points) - 1, i + 1)][0])
        rings.append((p, r, r, b - a))
    return loft(name, rings, 12)


def spike(bm, base, tip, radius):
    base, tip = Vector(base), Vector(tip)
    axis = (tip - base).normalized()
    side = axis.orthogonal().normalized()
    other = axis.cross(side)
    ring = [bm.verts.new(base + (side * math.cos(a) + other * math.sin(a) * .55) * radius)
            for a in (0, math.tau / 4, math.tau / 2, math.tau * 3 / 4)]
    top = bm.verts.new(tip)
    for i in range(4):
        bm.faces.new((ring[i], ring[(i + 1) % 4], top))
    bm.faces.new(ring)


def finish(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def export(path, objects, animations):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', use_selection=True,
        export_animations=animations, export_skins=True, export_yup=True,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_texcoords=False, export_normals=True,
        **({'export_animation_mode': 'ACTIONS'} if animations else {}))
    print('zapisano', path, path.stat().st_size)


def wolf():
    reset()
    body = loft('body', [
        ((0, .66, .83), .06, .07, (0, -1, 0)),
        ((0, .58, .84), .125, .145, (0, -1, 0)),
        ((0, .46, .845), .165, .195, (0, -1, 0)),
        ((0, .26, .84), .145, .17, (0, -1, 0)),
        ((0, .04, .825), .165, .205, (0, -1, 0)),
        ((0, -.20, .81), .20, .275, (0, -1, 0)),
        ((0, -.38, .86), .205, .285, (0, -1, .15)),
        ((0, -.52, .96), .18, .235, (0, -1, .6)),
        ((0, -.65, 1.07), .155, .185, (0, -1, .8)),
        ((0, -.77, 1.155), .14, .15, (0, -1, .45)),
        ((0, -.88, 1.185), .135, .125, (0, -1, -.05)),
        ((0, -.98, 1.165), .108, .098, (0, -1, -.25)),
        ((0, -1.07, 1.125), .068, .064, (0, -1, -.25)),
        ((0, -1.16, 1.105), .058, .054, (0, -1, -.1)),
        ((0, -1.235, 1.10), .050, .045, (0, -1, 0)),
        ((0, -1.27, 1.105), .030, .026, (0, -1, 0)),
    ])
    solids = [body, tube('tail', [
        ((0, .60, .88), .055), ((0, .76, .83), .085), ((0, .93, .71), .10),
        ((0, 1.09, .57), .075), ((0, 1.21, .46), .012)])]
    legs = {}
    for side, k in (('L', 1), ('R', -1)):
        x = .125 * k
        legs['F' + side] = [(x, -.36, .80), (x * 1.08, -.27, .52), (x * 1.02, -.36, .25), (x, -.385, .075), (x, -.50, .035)]
        legs['H' + side] = [(x, .44, .80), (x * 1.1, .30, .53), (x * 1.05, .55, .32), (x, .49, .07), (x, .37, .035)]
        f = legs['F' + side]
        h = legs['H' + side]
        solids.append(tube('front' + side, [
            ((x * .8, -.38, .92), .10), (f[0], .115), ((x * 1.06, -.31, .64), .085), (f[1], .064),
            ((x * 1.05, -.32, .38), .047), (f[2], .043), (f[3], .041), ((x, -.44, .05), .052), (f[4], .030)]))
        solids.append(tube('hind' + side, [
            ((x * .7, .47, .90), .11), (h[0], .15), ((x * 1.1, .355, .64), .115), (h[1], .075),
            ((x * 1.08, .45, .41), .052), (h[2], .043), (h[3], .039), ((x, .43, .05), .050), (h[4], .030)]))
        solids.append(tube('cheek' + side, [
            ((.06 * k, -.80, 1.12), .07), ((.095 * k, -.86, 1.13), .062), ((.07 * k, -.95, 1.11), .035)]))
    flesh = join(solids, 'wolf')
    activate(flesh)
    remesh = flesh.modifiers.new('remesh', 'REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = .017
    bpy.ops.object.modifier_apply(modifier='remesh')
    smooth = flesh.modifiers.new('smooth', 'SMOOTH')
    smooth.factor = .5
    smooth.iterations = 5
    bpy.ops.object.modifier_apply(modifier='smooth')
    dec = flesh.modifiers.new('dec', 'DECIMATE')
    dec.ratio = min(1, 4200 / max(1, len(flesh.data.polygons) * 2))
    bpy.ops.object.modifier_apply(modifier='dec')
    bpy.ops.object.shade_smooth()
    paint(flesh, 0)

    # Futro: ostre kępy wzdłuż karku, grzbietu, ogona i łokci rysują poszarpaną sylwetkę.
    bm = bmesh.new()
    ridge = [(-.80, 1.27), (-.70, 1.235), (-.60, 1.205), (-.50, 1.16), (-.39, 1.12), (-.28, 1.075),
             (-.16, 1.04), (-.03, 1.02), (.10, 1.0), (.22, .995), (.34, 1.02), (.46, 1.03)]
    for i, (y, z) in enumerate(ridge):
        size = .20 - abs(i - 3.2) * .012
        for k in (-1, 0, 1):
            spike(bm, (k * .055, y, z - .02 - abs(k) * .022),
                  (k * .095, y + size * .9, z + size * (.42 - .12 * abs(k))), .042)
    for row, (y, z, w, n) in enumerate(((-.74, 1.13, .155, 7), (-.60, 1.03, .185, 8), (-.46, .93, .21, 8))):
        for i in range(n):
            a = math.pi * (-.08 + 1.16 * i / (n - 1))
            c, s = math.cos(a), -math.sin(a)
            base = Vector((c * w, y, z + s * w * 1.12))
            spike(bm, base * 1, base + Vector((c * .07, .17, s * .10 - .02)), .05)
    # Drobna sierść na bokach, przylega do ciała.
    for row, (y, z, w, h) in enumerate(((-.30, .84, .20, .27), (-.14, .83, .187, .255), (.02, .83, .168, .21),
                                        (.18, .84, .152, .18), (.34, .845, .155, .185), (.48, .85, .155, .19))):
        for i in range(9):
            a = math.pi * (.02 + .96 * (i + .5 * (row % 2)) / 9.0)
            for k in (-1, 1):
                if k == 1 and i % 2:
                    continue
                c, s = math.cos(a) * k, math.sin(a) * .9 - .25
                base = Vector((c * w * .96, y, z + s * h))
                spike(bm, base, base + Vector((c * .035, .13, s * .03 - .015)), .034)
    for y, z, r in ((.74, .83, .085), (.86, .765, .10), (.98, .67, .095), (1.10, .565, .07)):
        for i in range(6):
            a = math.tau * i / 6 + y * 5
            base = Vector((math.cos(a) * r * .8, y, z + math.sin(a) * r * .8))
            spike(bm, base, base + Vector((math.cos(a) * .05, .15, math.sin(a) * .05 - .11)), .036)
    for side in ('L', 'R'):
        k = 1 if side == 'L' else -1
        for y, z in ((-.23, .60), (-.24, .53)):
            spike(bm, (.14 * k, y, z), (.15 * k, y + .12, z - .04), .03)
        for y, z in ((.53, .56), (.57, .48), (.55, .66)):
            spike(bm, (.13 * k, y - .03, z), (.15 * k, y + .10, z - .07), .034)
        spike(bm, (.10 * k, -.84, 1.10), (.17 * k, -.70, 1.03), .04)
        spike(bm, (.10 * k, -.84, 1.16), (.19 * k, -.68, 1.12), .04)
        # Uszy
        spike(bm, (.080 * k, -.86, 1.26), (.118 * k, -.815, 1.425), .068)
    fur = mesh_object('fur', bm)
    paint(fur, .22)

    # Żuchwa z kłami, górne kły, oczy.
    jaw = loft('jaw', [
        ((0, -.93, 1.06), .055, .022, (0, -1, -.1)), ((0, -1.04, 1.045), .048, .020, (0, -1, -.1)),
        ((0, -1.15, 1.038), .038, .017, (0, -1, 0)), ((0, -1.23, 1.045), .022, .012, (0, -1, .2))], 8)
    paint(jaw, .05)
    bm = bmesh.new()
    for k in (-1, 1):
        spike(bm, (.024 * k, -1.205, 1.05), (.026 * k, -1.215, 1.10), .009)
        for y in (-1.15, -1.10, -1.05):
            spike(bm, (.032 * k, y, 1.048), (.033 * k, y, 1.08), .007)
    lower = mesh_object('teethLower', bm)
    paint(lower, .8)
    bm = bmesh.new()
    for k in (-1, 1):
        spike(bm, (.034 * k, -1.235, 1.075), (.034 * k, -1.24, 1.012), .010)
        for y in (-1.18, -1.13, -1.08):
            spike(bm, (.044 * k, y, 1.075), (.044 * k, y, 1.04), .008)
    upper = mesh_object('teethUpper', bm)
    paint(upper, .8)
    bm = bmesh.new()
    for k in (-1, 1):
        a, b = Vector((.066 * k, -1.035, 1.178)), Vector((.105 * k, -.955, 1.205))
        mid, out = (a + b) / 2, Vector((.35 * k, -.6, .55)).normalized()
        up = (b - a).cross(out).normalized()
        q = [bm.verts.new(p) for p in (a, mid + up * .016 + out * .014, b, mid - up * .016 + out * .014)]
        bm.faces.new(q)
        back = bm.verts.new(mid - out * .03)
        for i in range(4):
            bm.faces.new((q[i], q[(i + 1) % 4], back))
    eyes = mesh_object('eyes', bm)
    paint(eyes, 1)

    bones = {
        'root': (None, (0, 0, 0), (0, 0, .1)),
        'hips': ('root', (0, .46, .86), (0, .16, .85)),
        'spine': ('hips', (0, .16, .85), (0, -.14, .85)),
        'chest': ('spine', (0, -.14, .85), (0, -.46, .92)),
        'neck': ('chest', (0, -.46, .95), (0, -.76, 1.15)),
        'head': ('neck', (0, -.76, 1.15), (0, -1.28, 1.11)),
        'jaw': ('head', (0, -.92, 1.08), (0, -1.22, 1.04)),
        'tail1': ('hips', (0, .62, .87), (0, .82, .79)),
        'tail2': ('tail1', (0, .82, .79), (0, 1.0, .65)),
        'tail3': ('tail2', (0, 1.0, .65), (0, 1.21, .46)),
    }
    for key, p in legs.items():
        parent = 'chest' if key[0] == 'F' else 'hips'
        for i, name in enumerate(('upper', 'lower', 'foot', 'paw')):
            bones[name + key] = (parent if i == 0 else ('upper', 'lower', 'foot')[i - 1] + key, p[i], p[i + 1])

    arm = bpy.data.armatures.new('WolfRig')
    rig = bpy.data.objects.new('WolfRig', arm)
    bpy.context.collection.objects.link(rig)
    activate(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, start, _end) in bones.items():
        b = arm.edit_bones.new(name)
        # Równoległe osie lokalne: obrót wokół X to zawsze zgięcie w płaszczyźnie biegu.
        b.head = start
        b.tail = Vector(start) + Vector((0, .08, 0))
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')

    fixed = {'jaw': 'jaw', 'teethLower': 'jaw', 'teethUpper': 'head', 'eyes': 'head'}
    pieces = [flesh, fur, jaw, lower, upper, eyes]
    for obj in pieces:
        for name in bones:
            obj.vertex_groups.new(name=name)
        for v in obj.data.vertices:
            p = v.co
            if obj.name in fixed:
                obj.vertex_groups[fixed[obj.name]].add([v.index], 1, 'REPLACE')
                continue
            rated = []
            for name, (_parent, a, b) in bones.items():
                if name in ('root', 'jaw'):
                    continue
                if name[-1] in 'LR' and name[-2] in 'FH' and (p.x > 0) != (name[-1] == 'L') and abs(p.x) > .01:
                    continue
                a, b = Vector(a), Vector(b)
                t = max(0, min(1, (p - a).dot(b - a) / (b - a).length_squared))
                d = (p - (a + (b - a) * t)).length
                # Tułów jest gruby, więc jego kości sięgają dalej niż kości nóg.
                reach = {'hips': .15, 'spine': .15, 'chest': .20, 'neck': .14, 'head': .11}.get(name, .06)
                rated.append((max(.004, d - reach * .55), name))
            rated.sort()
            top = [(1 / d ** 3, n) for d, n in rated[:3]]
            total = sum(w for w, _ in top)
            for w, n in top:
                if w / total > .03:
                    obj.vertex_groups[n].add([v.index], w / total, 'REPLACE')
    whole = join(pieces, 'SpectralWolf')
    finish_material(whole)
    whole.parent = rig
    whole.modifiers.new('rig', 'ARMATURE').object = rig
    export(assets / 'spectral_wolf.glb', [rig, whole], False)
    print('trojkaty', sum(len(p.vertices) - 2 for p in whole.data.polygons))


def finish_material(obj):
    obj.data.materials.clear()
    mat = bpy.data.materials.get('mat_spectral') or bpy.data.materials.new('mat_spectral')
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.material_index = 0


CLIPS = {'Idle_Loop', 'Sprint_Loop', 'Kane_Dash', 'Kane_Combo', 'Kane_Cast', 'Kane_Vanish'}


def resonants():
    reset()
    keep = []
    rig = None
    for source, budget in (('enemy_kane', 6000), ('enemy_twin', 6000)):
        before = set(bpy.data.objects)
        actions = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=str(assets / f'{source}.glb'))
        fresh = [o for o in bpy.data.objects if o not in before]
        armature = next(o for o in fresh if o.type == 'ARMATURE')
        armature.data.pose_position = 'REST'
        bpy.context.view_layer.update()
        meshes = [o for o in fresh if o.type == 'MESH' and o.name.split('.')[0] != 'Icosphere']
        for m in meshes:
            # Świecące pasy oryginału to runy widma; akcenty dostają ślad żaru.
            glow = [1.0 if 'glow' in s.name else .3 if s.name.split('.')[0] == 'mat_enemy' else 0.0
                    for s in m.data.materials]
            layer = m.data.color_attributes.new('Glow', 'BYTE_COLOR', 'CORNER')
            for p in m.data.polygons:
                g = glow[p.material_index] if glow else 0
                for i in p.loop_indices:
                    layer.data[i].color = (g, g, g, 1)
            for other in list(m.data.color_attributes):
                if other.name != 'Glow':
                    m.data.color_attributes.remove(other)
            m.data.color_attributes['Glow'].name = 'Color'
            m.data.color_attributes.active_color = m.data.color_attributes['Color']
            # Części przypięte do kości dostają wagę tej kości, żeby całość była jedną skórą.
            if m.parent_type == 'BONE':
                world = m.matrix_world.copy()
                group = m.vertex_groups.new(name=m.parent_bone)
                group.add(range(len(m.data.vertices)), 1, 'REPLACE')
                m.parent = None
                m.matrix_world = world
        for m in meshes:
            world = m.matrix_world.copy()
            m.parent = None
            m.data.transform(world)
            m.matrix_world = Matrix.Identity(4)
        body = join(meshes, 'resonant_' + source.split('_')[1])
        activate(body)
        total = sum(len(p.vertices) - 2 for p in body.data.polygons)
        if total > budget:
            dec = body.modifiers.new('dec', 'DECIMATE')
            dec.ratio = budget / total
            bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
            bpy.ops.object.modifier_apply(modifier='dec')
        finish_material(body)
        if rig is None:
            rig = armature
            for action in bpy.data.actions:
                action.use_fake_user = True
        else:
            for action in list(bpy.data.actions):
                if action not in actions:
                    bpy.data.actions.remove(action)
            bpy.data.objects.remove(armature, do_unlink=True)
        # Po złączeniu zostaje modyfikator pierwszej części, a ta mogła go nie mieć.
        for mod in [m for m in body.modifiers if m.type == 'ARMATURE']:
            body.modifiers.remove(mod)
        body.modifiers.new('rig', 'ARMATURE').object = rig
        body.parent = rig
        keep.append(body)
    for action in list(bpy.data.actions):
        if action.name.split('.')[0] not in CLIPS:
            bpy.data.actions.remove(action)
    for o in list(bpy.data.objects):
        if o is not rig and o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    rig.data.pose_position = 'POSE'
    print('klipy', [a.name for a in bpy.data.actions])
    export(assets / 'spectral_resonants.glb', [rig, *keep], True)


if not parts or 'wolf' in parts:
    wolf()
if not parts or 'resonants' in parts:
    resonants()
