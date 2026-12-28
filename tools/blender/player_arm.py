"""Ramię gracza w widoku FPP: rzeźba SDF na dotychczasowej dłoni -> siatka gry + mapy.

Uruchomienie: blender -b --python tools/blender/player_arm.py [-- --preview KATALOG]
Wynik: `player_arm.blend` (siatka prawej ręki z UV i wagami), mapy
`public/assets/textures/arm/{arm,arm_normal}.webp` oraz oba `player_arm_{R,L}.glb`.
Bazą jest `hand_base` z `build_assets.py`: te same kości, gniazda i grubość palców,
więc chwyty broni z `handPoses.json` pasują bez zmian.
Układ: metry glTF, palce w -Z, łokieć w +Z, grzbiet dłoni w -Y, kciuk prawej ręki w +X.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector, kdtree

sys.path.insert(0, str(Path(__file__).parent))
import build_assets as kit  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
BLEND = Path(__file__).with_name('player_arm.blend')
MAPS = ROOT / 'public/assets/textures/arm'
MODELS = ROOT / 'public/assets/models'
VOXEL = .001
LO, HI = np.array([-.082, -.080, -.205]), np.array([.112, .078, .600])
SHAPE = np.ceil((HI - LO) / VOXEL).astype(int)
SIZE = 2048
TRIANGLES = 9900
ELBOW = .27
FAR = .05


def srgb(hex_color):
    return np.array([int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)])


# ------------------------------------------------------------------ kształty (współrzędne x, y, z)

def smoothstep(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def polygon(x, y, points):
    """Odległość ze znakiem od wielokąta 2D."""
    best = np.full(x.shape, 9.0)
    inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - ex * t, y - ay - ey * t))
        crosses = (ay > y) != (by > y)
        if ey:
            inside ^= crosses & (x < ax + (y - ay) * ex / ey)
    return np.where(inside, -best, best)


def rect(x, y, x0, x1, y0, y1, r=.0):
    qx, qy = np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


SLEEVE = ((.060, .0385, .0305), (.100, .0405, .0325), (.170, .0445, .0360), (.250, .0480, .0400),
          (.290, .0500, .0430), (.400, .0545, .0490), (.600, .0620, .0570))


def around(x, y, z):
    """Kąt wokół ramienia: 0 = grzbiet, dodatni ku kciukowi; oraz łuk w metrach."""
    angle = np.arctan2(x - .006 * np.maximum(z, 0) / .34, -y)
    return angle, angle * .040


def finger_frames():
    frames = {name: (Matrix.Translation((x, 0, z)) @ Matrix.Rotation(spread, 4, 'Y'), lengths, radius)
              for name, x, z, lengths, radius, spread in kit._HAND_FINGERS}
    frames['thumb'] = (Matrix.Translation((.033, .008, -.036)) @ Matrix.Rotation(-.10, 4, 'X')
                       @ Matrix.Rotation(-.62, 4, 'Y') @ Matrix.Rotation(.80, 4, 'Z'),
                       kit._HAND_THUMB[0], kit._HAND_THUMB[1])
    return frames


FRAMES = finger_frames()


def local(frame, x, y, z):
    m = np.array(frame.inverted())
    return tuple(m[i, 0] * x + m[i, 1] * y + m[i, 2] * z + m[i, 3] for i in range(3))


def finger_plate(name, d0, d1, half):
    def mask(x, y, z):
        lx, ly, lz = local(FRAMES[name][0], x, y, z)
        return np.maximum(rect(lx, -lz, -half, half, d0, d1, .0022), np.maximum(ly - .001, -.020 - ly))
    return mask


def dorsal(points):
    return lambda x, y, z: np.maximum(polygon(x, z, points), y + .004)


def sleeve_patch(points):
    """Wielokąt na rozwinięciu rękawa: (łuk od grzbietu ku kciukowi, z)."""
    return lambda x, y, z: polygon(around(x, y, z)[1], z, points)


def ring(z0, z1):
    return lambda x, y, z: np.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2


def panels():
    """(nazwa, maska, grubość, faza, barwa) — ta sama lista rzeźbi i maluje."""
    out = []
    for name, (_, lengths, radius) in FRAMES.items():
        a, b, c = lengths
        w = radius * .74
        out.append(('armor', finger_plate(name, .0060, a - .0058, w), .0019, .0010))
        if name != 'thumb':
            out.append(('armor', finger_plate(name, a + .0052, a + b - .0040, w * .86), .0013, .0008))
        out.append(('dark', finger_plate(name, a + b + .0050, a + b + c - .0030, w * .80), .0010, .0007))
    out += [
        ('plate', dorsal([(-.0245, -.0300), (.0225, -.0300), (.0290, -.0440), (.0270, -.0665), (.0120, -.0705),
                          (-.0200, -.0690), (-.0290, -.0610), (-.0300, -.0440)]), .0034, .0014),
        ('plate', dorsal([(-.0200, -.0120), (.0190, -.0120), (.0215, -.0255), (-.0230, -.0255)]), .0024, .0011),
        ('strap', ring(.0470, .0660), .0040, .0016),
        ('rubber', ring(.0520, .0610), .0056, .0009),
        ('strap', ring(.1080, .1190), .0034, .0010),
        ('strap', ring(.2010, .2120), .0034, .0010),
        # Karwasz: płyta grzbietowa i boczna szyna od strony kciuka (ta widoczna w spoczynku).
        ('armor', sleeve_patch([(-.040, .1000), (.0100, .0890), (.0160, .0950), (.0160, .2120), (.0080, .2240),
                                (-.034, .2240), (-.046, .2080), (-.046, .1120)]), .0062, .0020),
        ('plate', sleeve_patch([(.0200, .0980), (.0560, .1040), (.0660, .1160), (.0660, .1880), (.0580, .2060),
                                (.0200, .2140)]), .0052, .0018),
        ('dark', sleeve_patch([(.0290, .1240), (.0500, .1260), (.0500, .1760), (.0290, .1780)]), .0064, .0009),
        ('plate', sleeve_patch([(-.030, .1210), (-.004, .1210), (-.004, .1400), (-.030, .1400)]), .0076, .0010),
        ('dark', sleeve_patch([(-.062, .2520), (-.020, .2400), (.012, .2560), (.018, .2900), (-.004, .3220),
                               (-.046, .3260), (-.070, .2980)]), .0052, .0024),
    ]
    return out


PANELS = panels()
# Rowki w płytach: (oś, od, do) na rozwinięciu rękawa albo w rzucie grzbietu dłoni.
SLEEVE_CUTS = [((-.046, .1520), (.0160, .1660)), ((-.018, .1660), (-.018, .2240)), ((.0200, .1140), (.0660, .1180)),
               ((.0200, .1900), (.0660, .1860))]
HAND_CUTS = [((-.0300, -.0560), (-.0125, -.0520)), ((.0290, -.0500), (.0125, -.0470)), ((-.0060, -.0610), (-.0090, -.0700)),
             ((.0070, -.0610), (.0110, -.0705))]


def line2(x, y, a, b):
    ex, ey = b[0] - a[0], b[1] - a[1]
    t = np.clip(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey), 0, 1)
    return np.hypot(x - a[0] - ex * t, y - a[1] - ey * t)


def cuts(x, y, z):
    s = around(x, y, z)[1]
    arm = np.minimum.reduce([line2(s, z, a, b) for a, b in SLEEVE_CUTS])
    hand = np.minimum.reduce([line2(x, z, a, b) for a, b in HAND_CUTS])
    core = np.abs(np.hypot(x, (z + .047) * .78) - .0142)
    hand = np.where(y < -.004, np.minimum(hand, core), 1)
    return np.where(z > .07, arm, hand)


BOLTS = [(-.040, .1180), (.0095, .1040), (.0095, .2060), (-.038, .2100), (.0250, .1050), (.0600, .1240), (.0600, .1800),
         (.0250, .2060)]


def bolts(x, y, z):
    s = around(x, y, z)[1]
    return np.minimum.reduce([np.hypot(s - a, z - b) for a, b in BOLTS])


def folds(x, y, z):
    """Fałdy tkaniny: zebranie przy mankiecie i przy łokciu."""
    angle, s = around(x, y, z)
    cuff = smoothstep(.066, .074, z) * (1 - smoothstep(.090, .112, z))
    elbow = smoothstep(.215, .262, z) * (1 - smoothstep(.300, .380, z))
    a = np.sin(2 * np.pi * (z + .006 * np.sin(angle * 2 + 1)) / .0125)
    b = np.sin(2 * np.pi * (z + .012 * np.sin(angle + .8) + .004 * np.sin(angle * 3)) / .0260)
    return cuff * .0011 * a + elbow * .0030 * b * (.6 + .4 * np.cos(angle - 2.4))


class Field:
    """Pole odległości na gęstej siatce 1 mm."""

    def __init__(self, base):
        self.base = base
        self.field = base.copy()

    def grid(self, z0, z1):
        a, b = (int(np.clip(round((v - LO[2]) / VOXEL), 0, SHAPE[2])) for v in (z0, z1))
        axes = [LO[i] + np.arange(SHAPE[i]) * VOXEL for i in range(2)] + [LO[2] + np.arange(a, b) * VOXEL]
        return slice(a, b), np.meshgrid(*axes, indexing='ij', copy=False)

    @staticmethod
    def sample(field, p):
        q = (p - LO) / VOXEL
        i = np.clip(np.floor(q).astype(np.int32), 0, SHAPE - 2)
        f = np.clip(q - i, 0, 1).astype(np.float32)
        out = np.zeros(len(p), np.float32)
        for corner in range(8):
            d = [(corner >> k) & 1 for k in range(3)]
            w = np.prod([f[:, k] if d[k] else 1 - f[:, k] for k in range(3)], 0)
            out += w * field[i[:, 0] + d[0], i[:, 1] + d[1], i[:, 2] + d[2]]
        return out


def smooth_max(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * .25


def smooth_min(a, b, k):
    return -smooth_max(-a, -b, k)


def glove_field(glove):
    import openvdb
    mesh = glove.data
    points = np.array([(v.co.x, v.co.z, -v.co.y) for v in mesh.vertices])
    mesh.calc_loop_triangles()
    tris = np.array([t.vertices[:] for t in mesh.loop_triangles], np.uint32)
    transform = openvdb.createLinearTransform(voxelSize=VOXEL)
    grid = openvdb.FloatGrid.createLevelSetFromPolygons(((points - LO)).astype(np.float32), triangles=tris,
                                                        transform=transform, halfWidth=14)
    out = np.zeros(SHAPE, np.float32)
    grid.copyToArray(out)
    return out


def sculpt(glove):
    f = Field(glove_field(glove))
    # Rękaw kurtki od mankietu po ramię.
    part, (x, y, z) = f.grid(.050, HI[2])
    table = np.array(SLEEVE)
    w, d = np.interp(z, table[:, 0], table[:, 1]), np.interp(z, table[:, 0], table[:, 2])
    k = np.hypot((x - .006 * z / .34) / w, y / d)
    tube = (k - 1) * np.minimum(w, d) - folds(x, y, z)
    tube = smooth_max(tube, np.abs(z - .330) - .264, .004)
    f.base[:, :, part] = np.minimum(f.base[:, :, part], tube)
    # Elastyczny nadgarstek: harmonijka, żeby zgięcie nie rwało mankietu.
    part, (x, y, z) = f.grid(-.004, .050)
    soft = smoothstep(.002, .010, z) * (1 - smoothstep(.040, .047, z))
    f.base[:, :, part] += (soft * (.0012 - .0010 * np.cos(2 * np.pi * z / .0068))).astype(np.float32)
    f.field = f.base.copy()
    for _, mask, thick, bevel in PANELS:
        part, (x, y, z) = f.grid(-.200, .345)
        m = mask(x, y, z)
        near = m < .004
        b = f.base[:, :, part]
        shell = smooth_max(b - thick, m, bevel * 2)
        now = f.field[:, :, part]
        now[near] = smooth_min(now, shell, .0006)[near]
    part, (x, y, z) = f.grid(-.075, .235)
    now, b = f.field[:, :, part], f.base[:, :, part]
    groove = np.maximum(cuts(x, y, z) - .0007, .0012 - b)
    now[:] = smooth_max(now, -groove, .0005)
    now[:] = np.maximum(now, -np.maximum(np.abs(bolts(x, y, z) - .0027) - .0005, .0030 - b))
    return f


# ------------------------------------------------------------------ siatki

def coordinates(mesh, what='co'):
    out = np.empty(len(mesh.vertices) * 3)
    (mesh.vertices if what == 'co' else mesh.vertex_normals).foreach_get('co' if what == 'co' else 'vector', out)
    out = out.reshape(-1, 3)
    return np.stack([out[:, 0], out[:, 2], -out[:, 1]], 1)


def store(mesh, p):
    mesh.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).ravel())
    mesh.update()


def active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def high_mesh(field):
    import openvdb
    grid = openvdb.FloatGrid(FAR)
    grid.copyFromArray(np.clip(field, -FAR, FAR))
    points, quads = grid.convertToQuads(0)
    p = points * VOXEL + LO
    mesh = bpy.data.meshes.new('arm_high')
    mesh.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], quads.tolist())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new('arm_high', mesh)
    bpy.context.scene.collection.objects.link(obj)
    active(obj)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    relax = obj.modifiers.new('relax', 'SMOOTH')
    relax.factor, relax.iterations = .5, 2
    bpy.ops.object.modifier_apply(modifier=relax.name)
    print('[high]', len(mesh.vertices), flush=True)
    return obj


def reduce(high, glove):
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = 'tactical_glove'
    bpy.context.scene.collection.objects.link(low)
    active(low)
    step = low.modifiers.new('first', 'DECIMATE')
    step.ratio = 70000 / (len(low.data.polygons) * 2)
    bpy.ops.object.modifier_apply(modifier=step.name)
    p = coordinates(low.data)
    weight = np.where(p[:, 2] < -.02, .45, np.where(p[:, 2] < .235, .70, 1.0))
    group = low.vertex_groups.new(name='dense')
    for value in (.45, .70, 1.0):
        group.add(np.nonzero(weight == value)[0].tolist(), value, 'REPLACE')
    step = low.modifiers.new('budget', 'DECIMATE')
    step.ratio = TRIANGLES / sum(len(f.vertices) - 2 for f in low.data.polygons)
    step.vertex_group, step.vertex_group_factor = 'dense', 1
    step.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=step.name)
    low.vertex_groups.clear()
    active(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.002, area_weight=.5)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Ramię za łokciem widać rzadko: mniej atlasu dla niego, więcej dla dłoni i karwasza.
    uv = np.empty(len(low.data.loops) * 2)
    layer = low.data.uv_layers.active.data
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    z = coordinates(low.data)[:, 2]
    loops = np.empty(len(low.data.loops), int)
    low.data.loops.foreach_get('vertex_index', loops)
    share = np.where(z[loops] > .30, .5, np.where(z[loops] < .0, 1.35, 1.0))
    parent = list(range(len(low.data.loops)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    seen = {}
    for face in low.data.polygons:
        first = face.loop_start
        for i in face.loop_indices:
            parent[find(i)] = find(first)
            key = (loops[i], round(uv[i, 0], 6), round(uv[i, 1], 6))
            if key in seen:
                parent[find(i)] = find(seen[key])
            seen[key] = i
    islands = {}
    for i in range(len(parent)):
        islands.setdefault(find(i), []).append(i)
    for index in islands.values():
        c = uv[index].mean(0)
        uv[index] = c + (uv[index] - c) * np.median(share[index])
    layer.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=.0025, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    weigh(low, glove)
    print('[low]', len(low.data.polygons), 'tri', len(islands), 'wysp', flush=True)
    return low


def weigh(low, glove):
    """Dłoń: wagi najbliższej skóry starej rękawicy (tej samej strony palca); dalej przedramię i ramię."""
    names = [g.name for g in glove.vertex_groups]
    source, normals = coordinates(glove.data), coordinates(glove.data, 'normal')
    table = np.zeros((len(source), len(names)))
    for v in glove.data.vertices:
        for g in v.groups:
            table[v.index, g.group] = g.weight
    tree = kdtree.KDTree(len(source))
    for i, p in enumerate(source):
        tree.insert(p, i)
    tree.balance()
    points, facing = coordinates(low.data), coordinates(low.data, 'normal')
    groups = [low.vertex_groups.new(name=n) for n in names] + [low.vertex_groups.new(name='upperarm')]
    fore = names.index('forearm')
    for i, (p, n) in enumerate(zip(points, facing)):
        row = np.zeros(len(names) + 1)
        if p[2] < .046:
            for _, j, distance in tree.find_n(p, 14):
                if normals[j] @ n > .1:
                    row[:-1] += table[j] / (distance + .0008) ** 2
        if not row.any():
            row[fore] = 1
        bend = float(smoothstep(ELBOW - .045, ELBOW + .045, p[2]))
        row /= row.sum()
        row = np.append(row[:-1] * (1 - bend), bend)
        top = np.argsort(-row)[:4]
        total = row[top].sum()
        for j in top:
            if row[j] / total > .012:
                groups[j].add([i], row[j] / total, 'REPLACE')


# ------------------------------------------------------------------ mapy

COLORS = {name: srgb(value) for name, value in {
    'glove': '3a4150', 'leather': '414651', 'rubber': '23262d', 'dark': '272d38', 'armor': '8d98aa', 'plate': '566274',
    'strap': '30333b', 'sleeve': '2b3345', 'panel': '3a4459', 'ink': '0c0f16', 'bare': 'cfd8e6', 'grime': '1a1d24',
}.items()}


def value_noise(p, scale, seed):
    rng = np.random.default_rng(seed)
    lattice = rng.random((64, 64, 64), np.float32)
    q = p / scale + 100.0
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = np.zeros(len(p), np.float32)
    for corner in range(8):
        d = [(corner >> k) & 1 for k in range(3)]
        w = np.prod([f[:, k] if d[k] else 1 - f[:, k] for k in range(3)], 0)
        out += w * lattice[(i[:, 0] + d[0]) & 63, (i[:, 1] + d[1]) & 63, (i[:, 2] + d[2]) & 63]
    return out * 2 - 1


def fabric(x, y, z):
    s = around(x, y, z)[1]
    return np.sin(2 * np.pi * (s + z) / .0026) * np.sin(2 * np.pi * (s - z * .35) / .0040)


def seams(x, y, z):
    """Szwy: boki rękawa, linie wzdłuż palców i zszycie wnętrza dłoni."""
    s = around(x, y, z)[1]
    arm = np.minimum(np.abs(s - .088), np.abs(s + .072))
    arm = np.where(z > .07, arm, 1)
    out = arm
    for name, (frame, lengths, radius) in FRAMES.items():
        lx, ly, lz = local(frame, x, y, z)
        on = (lz < .004) & (lz > -sum(lengths) - .02) & (np.abs(lx) < radius * 1.6) & (np.abs(ly) < radius * 1.6)
        out = np.where(on, np.minimum(out, np.abs(ly - .0012)), out)
    palm = np.abs(np.hypot(x - .034, (z + .036) * .8) - .030)
    return np.where((y > .006) & (z < -.004) & (z > -.080), np.minimum(out, palm), out)


def occlusion(p, n, f):
    """Cień zagłębień z pola odległości: ile miejsca jest nad powierzchnią."""
    out = np.ones(len(p))
    for h, weight in ((.0015, .22), (.0035, .24), (.0075, .20), (.0120, .16)):
        out -= weight * np.clip(1 - Field.sample(f.field, p + n * h) / h, 0, 1)
    return out


def paint(p, n, ao, f):
    x, y, z = p.T
    lift = Field.sample(f.base, p)
    n1, n2, n3 = (value_noise(p, s, i) for i, s in enumerate((.022, .0060, .0016)))
    color = np.where((z > .060)[:, None], COLORS['sleeve'], COLORS['glove'])

    def lay(mask, rgb, amount=1.0):
        nonlocal color
        m = np.clip(mask * amount, 0, 1)[:, None]
        color = color * (1 - m) + (COLORS[rgb] if isinstance(rgb, str) else rgb) * m

    s = around(x, y, z)[1]
    # Tkanina rękawa: splot i jaśniejszy klin boczny; skórzane wnętrze dłoni i opuszki.
    cloth = z > .060
    lay(cloth & (s > .070) & (s < .088), 'panel')
    lay(cloth & (np.abs(z - .372) < .016), 'panel')
    lay(cloth & (np.abs(z - .372) < .003), 'bare', .55)
    skin = (z < .002) & (n[:, 1] > .15)
    lay(skin * 1.0, 'leather')
    for name, (frame, lengths, radius) in FRAMES.items():
        lx, ly, lz = local(frame, x, y, z)
        tip = (-lz > sum(lengths[:2]) + .003) & (np.hypot(lx, ly) < radius * 1.7) & (-lz < sum(lengths) + .01)
        lay(tip * 1.0, 'rubber', .9)
    lay(((z > .002) & (z < .0465)) * 1.0, 'rubber')
    color *= (1 + .16 * np.where(cloth, fabric(x, y, z), 0) + .10 * n1 + .07 * n2)[:, None]
    ink = np.exp(-(seams(x, y, z) / .00055) ** 2) * .75
    stitch = np.exp(-((seams(x, y, z) - .0018) / .0005) ** 2) * (np.sin(2 * np.pi * (z * .8 + s * .6) / .0042) > -.1)
    hard = np.zeros(len(p))
    for name, mask, thick, _ in PANELS:
        m = mask(x, y, z)
        on = (m < .0004) & (lift > thick * .30)
        lay(on * 1.0, name)
        if name in ('armor', 'plate', 'dark'):
            hard = np.where(on, 1.0, hard)
        else:
            hard = np.where(on, 0.0, hard)
        ink = np.where(on, 0, ink)
        stitch = np.where(on, 0, stitch)
        ink = np.maximum(ink, np.exp(-((m - .0004) / .00075) ** 2) * (lift < thick * .8) * .85)
    lay(stitch, 'bare', .38)
    # Zużycie: goły metal na krawędziach płyt, rysy, brud w zagłębieniach.
    edge = np.clip((.0021 + Field.sample(f.field, p - n * .0024)) / .0011, 0, 1)
    wear = edge * hard * np.clip(.55 + n2 * 1.1 + n1 * .5, 0, 1)
    lay(wear, 'bare', .85)
    scratch = hard * (np.abs(np.sin((s * 1.7 + z + n1 * .004) / .0031)) < .035) * (n2 > .22) * (n1 > -.1)
    lay(scratch, 'bare', .5)
    lay(np.clip(n1 * 1.4 - .35, 0, 1) * hard, 'grime', .35)
    groove = np.clip((.0012 - cuts(x, y, z)) / .0005, 0, 1) * hard
    ink = np.maximum(ink, groove * .92)
    ink = np.maximum(ink, hard * np.exp(-((bolts(x, y, z) - .0027) / .0006) ** 2) * .85)
    lay(hard * (bolts(x, y, z) < .0020), 'bare', .45)
    # Oznaczenia: kod partii na karwaszu, skośne pasy na bocznej szynie, kreski na mankiecie.
    code = np.array([1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1])
    bx, bz = s + .029, z - .176
    inside = (bx > 0) & (bx < .024) & (bz > 0) & (bz < .009)
    lay(inside & (code[np.clip((bx / .024 * 20).astype(int), 0, 19)] == 1), 'ink', .85)
    lay((np.abs(z - .1905) < .0008) & (bx > 0) & (bx < .018), 'ink', .7)
    slash = (s > .024) & (s < .062) & (z > .194) & (z < .2005) & (((s + z) / .0042) % 1 < .5)
    lay(slash * hard, 'bare', .75)
    lay((np.abs(s + .016) < .0105) & (np.abs(z - .1305) < .0062) & (((s) / .0052) % 1 < .55) & (hard > 0), 'dark', .9)
    lay(ink, 'ink')
    shade = np.clip(ao, 0, 1) ** 1.25
    color = color * (.38 + .62 * shade)[:, None] + COLORS['ink'] * (.10 * (1 - shade))[:, None]
    return np.clip(color, 0, 1)


def relief(p, f):
    """Drobna wypukłość liczona na gęstej siatce, trafia do mapy normalnych."""
    x, y, z = p.T
    lift = Field.sample(f.base, p)
    bare = lift < .0007
    out = np.where(bare & (z > .066), .00022 * fabric(x, y, z), 0)
    d = seams(x, y, z)
    out -= np.where(bare, .0007 * np.exp(-(d / .0009) ** 2), 0)
    palm = bare & (y > .008) & (z < -.012) & (z > -.080)
    out += np.where(palm, -.00030 * (np.sin(2 * np.pi * (x + z) / .0046) * np.sin(2 * np.pi * (x - z) / .0046) > .1), 0)
    out += np.where(bare & (z < .0), .00016 * value_noise(p, .0018, 7), 0)
    return out


def emission(material, build):
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    out, light = tree.nodes.new('ShaderNodeOutputMaterial'), tree.nodes.new('ShaderNodeEmission')
    tree.links.new(light.outputs[0], out.inputs['Surface'])
    tree.links.new(build(tree), light.inputs['Color'])


def bake(high, low, f):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    source = bpy.data.materials.new('source')
    high.data.materials.clear()
    high.data.materials.append(source)
    low.data.materials.clear()
    target = bpy.data.materials.new('mat_interactive')
    target.use_nodes = True
    low.data.materials.append(target)
    active(low)
    high.select_set(True)

    def shot(name, kind, samples=1, **extra):
        image = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True, is_data=True)
        node = target.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        target.node_tree.nodes.active = node
        scene.cycles.samples = samples
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.004, max_ray_distance=.010,
                            margin=10, margin_type='EXTEND', **extra)
        out = np.empty(SIZE * SIZE * 4, np.float32)
        image.pixels.foreach_get(out)
        print('[bake]', name, flush=True)
        return out.reshape(-1, 4)

    def geometry(output, scale, shift):
        def build(tree):
            geo, math_node = tree.nodes.new('ShaderNodeNewGeometry'), tree.nodes.new('ShaderNodeVectorMath')
            math_node.operation = 'MULTIPLY_ADD'
            math_node.inputs[1].default_value = (scale,) * 3
            math_node.inputs[2].default_value = (shift,) * 3
            tree.links.new(geo.outputs[output], math_node.inputs[0])
            return math_node.outputs[0]
        return build

    normal = shot('normal', 'NORMAL', normal_space='TANGENT')
    emission(source, geometry('Position', 1, 1))
    where = shot('where', 'EMIT')
    emission(source, geometry('Normal', .5, .5))
    way = shot('way', 'EMIT')
    known = where[:, :3].max(1) > .05
    axes = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)  # noqa: E731
    p, n = axes(where[known, :3] - 1), axes(way[known, :3] * 2 - 1)
    color = np.zeros((SIZE * SIZE, 4), np.float32)
    color[:] = (*COLORS['sleeve'], 1)
    color[known, :3] = paint(p.astype(np.float64), n, occlusion(p.astype(np.float64), n, f), f)
    normal[~known] = (.5, .5, 1, 1)
    normal[:, 3] = 1
    MAPS.mkdir(parents=True, exist_ok=True)
    scene.view_settings.view_transform = 'Standard'
    for name, data in (('arm', color), ('arm_normal', normal)):
        image = bpy.data.images.new(name, SIZE, SIZE, float_buffer=False)
        image.colorspace_settings.name = 'sRGB' if name == 'arm' else 'Non-Color'
        image.pixels.foreach_set(data.ravel())
        image.filepath_raw = str(MAPS / (name + '.webp'))
        image.file_format = 'WEBP'
        image.save(quality=88)
    target.node_tree.nodes.clear()


# ------------------------------------------------------------------ złożenie i podgląd

def assemble(side):
    """Szkielet i gniazda z `hand_base`, nowa siatka, kość ramienia i świecące detale."""
    root = kit.hand_base(side)
    rig = next(o for o in root.children_recursive if o.type == 'ARMATURE')
    keep = {'resonance_core', 'resonance_mount'}
    for o in list(root.children_recursive):
        if o.type == 'MESH' and o.name.split('.')[0] not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    active(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    # Kość patrzy w głąb rękawa; oś X równoległa do pozostałych.
    upper = bones.new('upperarm')
    upper.head, upper.tail = Vector((0, -ELBOW, 0)), Vector((0, -ELBOW - .30, 0))
    upper.parent = bones['forearm']
    bpy.ops.object.mode_set(mode='OBJECT')
    with bpy.data.libraries.load(str(BLEND)) as (_, into):
        into.objects = ['tactical_glove']
    skin = into.objects[0]
    bpy.context.scene.collection.objects.link(skin)
    skin.name = 'tactical_glove'
    if side == 'L':
        skin.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
        skin.data.flip_normals()
    skin.data.materials.clear()
    skin.data.materials.append(kit.material('mat_interactive'))
    skin.parent = rig
    skin.modifiers.new('Armature', 'ARMATURE').object = rig
    basis = kit.HAND_BASIS @ (Matrix.Diagonal((-1, 1, 1, 1)) if side == 'L' else Matrix.Identity(4))
    glove_ring = lambda z: (*(v + .0008 for v in kit._glove_size(z)[:2]), kit._glove_size(z)[2])  # noqa: E731
    kit._fpp_hand_part('wrist_light', kit._fpp_band(glove_ring, .0440, .0474, .0012, .0026, sides=20),
                       'mat_player_cyan', rig, 'forearm', basis, side)

    def on_sleeve(arc, z, off):
        angle = arc / .040
        table = np.array(SLEEVE)
        w, d = np.interp(z, table[:, 0], table[:, 1]), np.interp(z, table[:, 0], table[:, 2])
        r = 1 / math.hypot(math.sin(angle) / w, math.cos(angle) / d) + off
        return Vector((r * math.sin(angle) + .006 * z / .34, -r * math.cos(angle), z))

    def bar(a0, a1, z0, z1):
        point = lambda u, z, off: on_sleeve(u, z, off)  # noqa: E731
        return kit._fpp_surface_plate(point, z0, z1, a0, a1, .0060, .0012, segments=2)

    lights = [bar(.0330, .0460, .1290, .1330), bar(.0330, .0355, .1370, .1720), bar(.0385, .0410, .1370, .1610),
              bar(.0440, .0460, .1370, .1500)]
    kit._fpp_hand_part('bracer_light', kit.bm_merge(*lights), 'mat_player_cyan', rig, 'forearm', basis, side)
    trace = [kit._palm_point(u, z, -1, .0036) for u, z in ((.46, -.0350), (.60, -.0430), (.62, -.0520), (.60, -.0640))]
    kit._fpp_hand_part('dorsal_trace', trace_mesh(trace), 'mat_player_cyan', rig, 'palm', basis, side)
    bpy.context.view_layer.update()
    return root


def trace_mesh(points):
    import bmesh
    obj = kit._hand_tube('trace', points, [.0008] * len(points), 'mat_player_cyan', None, sides=5)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bpy.data.objects.remove(obj)
    return bm


def preview(folder):
    """Dłoń w chwycie ostrza i otwarta, z mapami."""
    scene = bpy.context.scene
    for name, pose, way, target, span in (
            ('grip', 'gripBlade', (1, -.35, .25), (0, 0, .03), .34), ('back', 'open', (.15, -1, .1), (0, 0, .03), .46),
            ('palm', 'relaxed', (.1, 1, .1), (0, 0, .03), .46), ('side', 'gripBlade', (.8, -.7, .1), (0, 0, .16), .50)):
        kit.reset_scene()
        root = assemble('R')
        kit.hand_pose(root, pose)
        material = bpy.data.materials['mat_interactive']
        material.use_nodes = True
        tree = material.node_tree
        shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for file, slot in (('arm', 'Base Color'), ('arm_normal', 'Normal')):
            node = tree.nodes.new('ShaderNodeTexImage')
            node.image = bpy.data.images.load(str(MAPS / (file + '.webp')))
            out = node.outputs['Color']
            if slot == 'Normal':
                node.image.colorspace_settings.name = 'Non-Color'
                bump = tree.nodes.new('ShaderNodeNormalMap')
                tree.links.new(out, bump.inputs['Color'])
                out = bump.outputs[0]
            tree.links.new(out, shader.inputs[slot])
        shader.inputs['Roughness'].default_value = .6
        scene = bpy.context.scene
        scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = 'CYCLES', 12, True
        scene.render.resolution_x = scene.render.resolution_y = 800
        scene.view_settings.view_transform = 'Standard'
        world = bpy.data.worlds.new('w')
        scene.world, world.use_nodes = world, True
        world.node_tree.nodes['Background'].inputs[0].default_value = (.22, .25, .32, 1)
        to = lambda v: Vector((v[0], -v[2], v[1]))  # noqa: E731
        for offset, power in (((.5, -.7, -.3), 9), ((-.6, .3, .5), 5)):
            light = bpy.data.lights.new('key', 'AREA')
            light.energy, light.size = power, .5
            lamp = bpy.data.objects.new('key', light)
            scene.collection.objects.link(lamp)
            lamp.location = to(offset)
            lamp.rotation_euler = (to(target) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
        camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        scene.collection.objects.link(camera)
        scene.camera = camera
        camera.data.type, camera.data.ortho_scale = 'ORTHO', span
        away = to(way).normalized()
        camera.location = to(target) + away * 2
        camera.rotation_euler = (-away).to_track_quat('-Z', 'X').to_euler()
        scene.render.filepath = str(Path(folder) / f'arm_{name}.png')
        bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--assemble' not in argv:
        kit.reset_scene()
        root = kit.hand_base('R')
        glove = next(o for o in root.children_recursive if o.name.startswith('tactical_glove'))
        f = sculpt(glove)
        high = high_mesh(f.field)
        low = reduce(high, glove)
        p, n = coordinates(high.data), coordinates(high.data, 'normal')
        store(high.data, p + n * relief(p, f)[:, None])
        bake(high, low, f)
        low.parent = None
        for o in list(bpy.data.objects):
            if o is not low:
                bpy.data.objects.remove(o)
        low.name = 'tactical_glove'
        bpy.ops.outliner.orphans_purge(do_recursive=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    for side in 'RL':
        kit.reset_scene()
        root = assemble(side)
        kit.export_glb(root, str(MODELS / f'player_arm_{side}.glb'))
        print('[arm]', side, sum(len(p.vertices) - 2 for o in root.children_recursive if o.type == 'MESH' for p in o.data.polygons), 'tri')
    if '--preview' in argv:
        preview(argv[argv.index('--preview') + 1])


if __name__ == '__main__':
    main()
