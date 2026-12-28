"""Buduje `enemy_chimera.glb`: ciało z `chimera_body.blend` + osprzęt zbiega + szkielet i klipy.

blender -b --python tools/blender/chimera.py [-- --preview KATALOG]
Pozy są liczone w układzie rzeźby (Y w górę, +Z przód): nogi z odwrotnej kinematyki,
ramiona i głowa względem podłoża, dlatego pochylony tułów nie zabiera ich ze sobą.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chimera_body import ARM, BLEND, JOINTS, PALM, ROOT, preview, smooth_path, to_blender

FPS = 30
# Udział wymachu w klipie Claw*: swingActiveS / (swingActiveS + recoveryS) z chimera.json.
IMPACT = .22 / .90
WALK_STRIDE, RUN_STRIDE = 1.35, 3.70
BONES = dict(JOINTS)
BONES |= {
    'hoseA': ('torso', (.0, 1.505, -.165)), 'hoseB': ('hoseA', (.02, 1.30, -.235)),
    'strapA': ('neck', (.045, 1.775, .045)), 'strapB': ('strapA', (.070, 1.655, .135)),
}
REST = {name: np.array(p, float) for name, (_, p) in BONES.items()}


# --- ciało i osprzęt -------------------------------------------------------------

def material(name, color, emission=0.0, metallic=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    if emission:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = emission
    return mat


class Part:
    def __init__(self, name, mat):
        self.name, self.mat = name, mat
        self.verts, self.faces, self.weights = [], [], []

    def add(self, verts, faces, weight):
        base = len(self.verts)
        self.verts += [tuple(v) for v in verts]
        self.faces += [tuple(base + i for i in f) for f in faces]
        self.weights += [weight(v) if callable(weight) else weight for v in verts]

    def tube(self, points, radii, weight, sides=7, steps=4, close=True):
        pts, rad = smooth_path(points, radii, steps)
        verts, faces = [], []
        side = None
        for i, (p, r) in enumerate(zip(pts, rad)):
            way = pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]
            way /= np.linalg.norm(way)
            if side is None:
                side = np.cross(way, (0, 0, 1) if abs(way[2]) < .9 else (1, 0, 0))
            side = side - way * (side @ way)
            side /= np.linalg.norm(side)
            up = np.cross(way, side)
            verts += [p + r * (side * math.cos(j * math.tau / sides) + up * math.sin(j * math.tau / sides)) for j in range(sides)]
        for i in range(len(pts) - 1):
            for j in range(sides):
                a, b = i * sides + j, i * sides + (j + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        if close:
            faces += [tuple(range(sides))[::-1], tuple(range((len(pts) - 1) * sides, len(pts) * sides))]
        self.add(verts, faces, weight)

    def ring(self, center, normal, radius, thick, weight, count=18, sides=6, squash=(1, 1)):
        n = np.array(normal, float) / np.linalg.norm(normal)
        u = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (0, 1, 0))
        u /= np.linalg.norm(u)
        v = np.cross(n, u)
        verts, faces = [], []
        for i in range(count):
            a = i * math.tau / count
            out = u * math.cos(a) * squash[0] + v * math.sin(a) * squash[1]
            for j in range(sides):
                b = j * math.tau / sides
                verts.append(np.array(center) + out * (radius + thick[0] * math.cos(b)) + n * thick[1] * math.sin(b))
                k = (i + 1) % count
                faces.append((i * sides + j, i * sides + (j + 1) % sides, k * sides + (j + 1) % sides, k * sides + j))
        self.add(verts, faces, weight)

    def ball(self, center, radii, weight, turn=0.0, segments=10, rings=6):
        verts, faces = [], []
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        for i in range(rings + 1):
            a = math.pi * i / rings
            for j in range(segments):
                b = j * math.tau / segments
                x, y, z = radii[0] * math.sin(a) * math.cos(b), radii[1] * math.cos(a), radii[2] * math.sin(a) * math.sin(b)
                verts.append(np.array(center) + (x * c - y * s, x * s + y * c, z))
        for i in range(rings):
            for j in range(segments):
                k = (j + 1) % segments
                quad = (i * segments + j, i * segments + k, (i + 1) * segments + k, (i + 1) * segments + j)
                faces.append(quad if 0 < i < rings - 1 else quad[:3] if i == rings - 1 else (quad[0], quad[2], quad[3]))
        self.add(verts, faces, weight)

    def build(self, rig):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([to_blender(v) for v in self.verts], [], self.faces)
        mesh.validate()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        mesh.materials.append(self.mat)
        for i, weight in enumerate(self.weights):
            for bone, w in weight.items():
                (obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)).add([i], w, 'REPLACE')
        bind(obj, rig)
        return obj


def bind(obj, rig):
    obj.parent = rig
    obj.modifiers.new('Joints', 'ARMATURE').object = rig


def load_body(mat_name):
    with bpy.data.libraries.load(str(BLEND)) as (source, target):
        target.objects = ['chimera_body']
    body = target.objects[0]
    bpy.context.collection.objects.link(body)
    body.data.materials[0].name = mat_name
    return body


def split_fingers(body):
    """Palce osobno, z `noOutline`: tusz grubszy od palca robiłby z dłoni czarną plamę."""
    mesh = body.data
    names = {g.index: g.name for g in body.vertex_groups}
    thin = {v.index for v in mesh.vertices if sum(g.weight for g in v.groups if names[g.group][:-1] in ('fingers', 'tips')) > .35}
    mesh.normals_split_custom_set_from_vertices([v.normal[:] for v in mesh.vertices])
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    for face in mesh.polygons:
        face.select = all(i in thin for i in face.vertices)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    fingers = next(o for o in bpy.context.selected_objects if o is not body)
    fingers.name = 'chimera_fingers'
    fingers['noOutline'] = True
    return fingers


def teeth(part):
    """Dwa łuki stożków w ustach; dolny idzie za żuchwą."""
    for upper in (True, False):
        for i in range(11):
            a = math.radians(-72 + 144 * i / 10)
            c = np.array([.0305 * math.sin(a), 1.8925 if upper else 1.8785, .052 + .034 * math.cos(a)])
            n = np.array([math.sin(a), 0, math.cos(a)])
            long = (.0125 if abs(i - 5) in (2, 3) else .0085) * (1 if upper else .85)
            side = np.array([math.cos(a), 0, -math.sin(a)]) * .0038
            sign = -1 if upper else 1
            tip = c + np.array([0, sign * long, 0]) + n * .0012
            root = c - np.array([0, sign * .004, 0])
            verts = [root - side + n * .001, root + n * .0040, root + side + n * .001, root - n * .0034, tip]
            part.add(verts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], {'head' if upper else 'jaw': 1})


def dress(rig):
    glow = material('mat_enemy_glow', (1, .06, .05), 4)
    steel = material('mat_metal', (.30, .32, .35), 0, .8)
    rubber = material('mat_rubber', (.035, .036, .042))
    red, metal, soft = Part('chimera_glow', glow), Part('chimera_metal', steel), Part('chimera_rubber', rubber)
    for k in (1, -1):
        # Szparki oczu: powieki pękły, zostało samo światło.
        red.ball((k * .0345, 1.9555, .0715), (.0135, .0050, .0052), {'head': 1}, k * 14, 10, 6)
    # Obroża z urwanym przewodem maski.
    metal.ring((0, 1.772, -.022), (0, 1, .10), .066, (.0065, .014), {'neck': 1}, 22, 6, (1, 1.02))
    metal.ball((0, 1.772, .050), (.018, .013, .010), {'neck': 1}, 0, 8, 5)
    red.ball((0, 1.772, .0595), (.0055, .0055, .0035), {'neck': 1}, 0, 8, 4)
    def split(a, b, level):
        def weight(v):
            t = min(1, max(0, (level + .05 - v[1]) / .10))
            return {a: 1 - t, b: t}
        return weight
    soft.tube([(.040, 1.772, .036), (.062, 1.735, .085), (.074, 1.655, .130), (.082, 1.560, .150), (.076, 1.500, .158)], [.0095] * 5, split('strapA', 'strapB', 1.655), 7, 3)
    metal.ring((.077, 1.508, .157), (.1, 1, -.15), .0100, (.0040, .009), {'strapB': 1}, 10, 4)
    # Porty wzdłuż kręgosłupa: dwa urwane krótko, z trzeciego zwisa przewód.
    for y, z in ((1.655, -.140), (1.505, -.152), (1.300, -.118)):
        bone = {'torso': 1} if y > 1.4 else {'belly': 1}
        metal.ring((0, y, z), (0, .05, -1), .0185, (.0070, .012), bone, 14, 5)
        red.ball((0, y, z - .004), (.0110, .0110, .0050), bone, 0, 8, 4)
    soft.tube([(0, 1.655, -.142), (.012, 1.660, -.190), (.034, 1.640, -.222)], [.0105, .0105, .0090], {'torso': 1}, 7, 3)
    soft.tube([(0, 1.300, -.120), (-.014, 1.300, -.165), (-.030, 1.270, -.190)], [.0105, .0105, .0090], {'belly': 1}, 7, 3)
    soft.tube([(0, 1.505, -.155), (.008, 1.480, -.215), (.020, 1.300, -.235), (.012, 1.100, -.215), (-.018, .930, -.225)], [.0125, .0125, .0120, .0115, .0105], split('hoseA', 'hoseB', 1.30), 7, 4)
    metal.ring((-.016, .940, -.224), (-.15, 1, 0), .0125, (.0040, .011), {'hoseB': 1}, 10, 4)
    parts = [part.build(rig) for part in (red, metal, soft)]
    bone = Part('chimera_teeth', bpy.data.materials['mat_chimera_feral'])
    teeth(bone)
    obj = bone.build(rig)
    uv = obj.data.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', [.005] * (2 * len(obj.data.loops)))
    obj.data.polygons.foreach_set('use_smooth', [False] * len(obj.data.polygons))
    return [*parts, obj]


def skeleton():
    data = bpy.data.armatures.new('Chimera')
    rig = bpy.data.objects.new('Chimera', data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, start) in BONES.items():
        bone = data.edit_bones.new(name)
        # Równoległe osie lokalne: obrót kości = obrót w układzie świata.
        bone.head = to_blender(start)
        bone.tail = bone.head + Vector((0, .08, 0))
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


# --- poza ------------------------------------------------------------------------

def turn(axis, degrees):
    a = np.array(axis, float) / np.linalg.norm(axis)
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    x = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + s * x + (1 - c) * x @ x


def euler(pitch=0.0, yaw=0.0, roll=0.0):
    return turn((0, 1, 0), yaw) @ turn((1, 0, 0), pitch) @ turn((0, 0, 1), roll)


# Domyślna postawa: przygarbiona, ciężar nisko, dłonie wiszą przed ciałem.
STANCE = {
    'pelvis': (0, -.085, -.02), 'hips': (6, 0, 0), 'spine': (33, 0, 0), 'neck': (24, 0, 0), 'head': (3, 0, 0), 'jaw': (5,),
    'clavL': (4, 6), 'clavR': (4, 6),
    'armL': (16, 14, 22), 'armR': (16, 14, 22), 'elbowL': (38,), 'elbowR': (38,), 'wristL': (8,), 'wristR': (8,),
    'curlL': (16, 26), 'curlR': (16, 26),
    'footL': (.165, .10, 0, 0, 12), 'footR': (-.175, -.13, 0, 9, -16),
}


def vector(pose):
    return np.concatenate([np.array(pose.get(k, STANCE[k]), float) for k in STANCE])


def unpack(values):
    out, i = {}, 0
    for k, v in STANCE.items():
        out[k] = values[i:i + len(v)]
        i += len(v)
    return out


def solve(values):
    """Wektor pozy -> obroty lokalne kości i przesunięcie miednicy (układ rzeźby)."""
    p = unpack(values)
    world, place, local = {}, {}, {}

    def put(name, rotation):
        parent = BONES[name][0]
        world[name] = rotation
        if parent:
            local[name] = world[parent].T @ rotation
            place[name] = place[parent] + world[parent] @ (REST[name] - REST[parent])
        else:
            local[name] = rotation
            place[name] = REST[name] + p['pelvis']

    put('pelvis', euler(*p['hips']))
    lean, yaw, roll = p['spine']
    hp, hy, hr = p['hips']
    for name, t in (('belly', .45), ('torso', 1.0)):
        put(name, euler(hp + (lean - hp) * t, hy + (yaw - hy) * t, hr + (roll - hr) * t))
    put('neck', euler(*p['neck']))
    put('head', euler(*p['head']))
    put('jaw', world['head'] @ turn((1, 0, 0), p['jaw'][0]))
    for side, k in (('L', 1), ('R', -1)):
        up, forward = p['clav' + side]
        put('clav' + side, world['torso'] @ turn((0, 0, 1), k * up) @ turn((0, 1, 0), -k * forward))
        swing, out, twist = p['arm' + side]
        d, palm = ARM * (k, 1, 1), PALM * (k, 1, 1)
        rest_out = math.degrees(math.atan2(ARM[0], -ARM[1]))
        base = turn((0, 1, 0), yaw) @ turn((1, 0, 0), -swing) @ turn((0, 0, 1), k * (out - rest_out)) @ turn(d, k * twist)
        put('upper' + side, base)
        fold = np.cross(d, (0, 0, 1))
        put('fore' + side, base @ turn(fold, p['elbow' + side][0]))
        grip = np.cross(d, palm)
        put('hand' + side, world['fore' + side] @ turn(grip, p['wrist' + side][0]))
        a, b = p['curl' + side]
        put('fingers' + side, world['hand' + side] @ turn(grip, a))
        put('tips' + side, world['fingers' + side] @ turn(grip, b))
        # Noga: stopa stoi na poduszce, kolano rozwiązane z trójkąta.
        x, z, lift, pitch, out = p['foot' + side]
        hip, knee, ankle, ball = (REST[n + side] for n in ('thigh', 'shin', 'foot', 'toes'))
        foot = turn((0, 1, 0), out) @ turn((1, 0, 0), pitch)
        goal = np.array([x, ball[1] + lift, z + ball[2]]) + foot @ (ankle - ball)
        start = place['pelvis'] + world['pelvis'] @ (hip - REST['pelvis'])
        l1, l2 = np.linalg.norm(knee - hip), np.linalg.norm(ankle - knee)
        way = goal - start
        span = min(np.linalg.norm(way), (l1 + l2) * .997)
        way /= np.linalg.norm(way)
        toward = turn((0, 1, 0), out * .7) @ np.array([k * .10, 0, 1])
        toward -= way * (toward @ way)
        toward /= np.linalg.norm(toward)
        c = (l1 * l1 + span * span - l2 * l2) / (2 * l1 * span)
        joint = start + way * l1 * c + toward * l1 * math.sqrt(max(0, 1 - c * c))
        end = start + way * span
        def frame(direction, pole):
            u = direction / np.linalg.norm(direction)
            f = pole - u * (pole @ u)
            f /= np.linalg.norm(f)
            return np.stack([u, f, np.cross(u, f)], 1)
        front = np.array([0, 0, 1.0])
        put('thigh' + side, frame(joint - start, toward) @ frame(knee - hip, front).T)
        put('shin' + side, frame(end - joint, toward) @ frame(ankle - knee, front).T)
        put('foot' + side, foot)
        put('toes' + side, turn((0, 1, 0), out) @ turn((1, 0, 0), min(0, pitch) if lift < .02 else pitch * .5))
    return local, world, place


# --- klipy -----------------------------------------------------------------------

def spline(keys, loop=False):
    """Klucze [(t, poza)] -> funkcja; styczne wygaszane na ekstremach, więc bez przestrzeleń."""
    times = np.array([t for t, _ in keys], float)
    rows = np.array([vector(pose) for _, pose in keys])
    step = np.diff(times)
    slope = np.diff(rows, axis=0) / step[:, None]
    tangent = np.zeros_like(rows)
    for i in range(len(rows)):
        if 0 < i < len(rows) - 1:
            a, b = slope[i - 1], slope[i]
        elif loop:
            a, b = slope[-1], slope[0]
        else:
            continue
        same = a * b > 0
        tangent[i] = np.where(same, 2 * a * b / np.where(same, a + b, 1), 0)

    def at(t):
        i = int(np.clip(np.searchsorted(times, t, 'right') - 1, 0, len(step) - 1))
        h = step[i]
        u = np.clip((t - times[i]) / h, 0, 1)
        return ((1 + 2 * u) * (1 - u) ** 2 * rows[i] + u * (1 - u) ** 2 * h * tangent[i]
                + u * u * (3 - 2 * u) * rows[i + 1] + u * u * (u - 1) * h * tangent[i + 1])
    return at


def with_(pose=None, **changes):
    return {**STANCE, **(pose or {}), **changes}


def pulse(t, at, width):
    u = (t - at) / width
    return math.exp(-u * u) if abs(u) < 4 else 0


def add(values, **changes):
    p = unpack(np.array(values, float))
    for k, v in changes.items():
        p[k] = p[k] + np.array(v, float)
    return np.concatenate(list(p.values()))


def idle(t):
    """4 s: ciężki oddech, przenoszenie ciężaru, nagłe tiki głowy i palców."""
    w = t / 4 * math.tau
    breath = math.sin(w * 2)
    sway = math.sin(w)
    jerk = pulse(t, 1.15, .10) - .6 * pulse(t, 1.38, .09)
    look = pulse(t, 2.75, .42)
    snap = pulse(t, 3.32, .08)
    return add(vector({}), pelvis=(.022 * sway, .008 * breath, 0), hips=(0, 2 * sway, 2 * sway),
               spine=(3 * breath + 4 * jerk, 3 * sway + 6 * look, -2 * sway + 3 * jerk), neck=(-2 * breath, 10 * look, 0),
               head=(2 * breath - 8 * snap, 4 * sway + 26 * look - 9 * jerk, 5 * sway + 17 * jerk - 12 * snap),
               jaw=(4 + 4 * breath + 14 * snap,), clavL=(3 * breath + 5 * jerk, 0), clavR=(3 * breath, 0),
               armL=(3 * breath + 5 * sway, 2 * breath, 0), armR=(3 * breath - 5 * sway, 2 * breath + 6 * jerk, 0),
               elbowL=(4 * breath,), elbowR=(4 * breath + 14 * jerk,), wristR=(16 * jerk,),
               curlL=(10 * math.sin(w * 3), 12 * math.sin(w * 3 - .6)),
               curlR=(9 * math.sin(w * 3 + 2) + 24 * snap, 12 * math.sin(w * 3 + 1.4) + 20 * snap))


def step_foot(phase, stride, contact, height, strike, push):
    """Poduszka stopy w układzie postaci: w podporze cofa się dokładnie z prędkością biegu."""
    phase %= 1
    half = stride * contact / 2
    if phase < contact:
        u = phase / contact
        pitch = strike * (1 - min(1, u / .22)) ** 2 + push * max(0, (u - .52) / .48) ** 1.7
        return half - stride * phase, 0, pitch
    u = (phase - contact) / (1 - contact)
    m = -stride * (1 - contact)
    z = (2 * u ** 3 - 3 * u * u + 1) * -half + (u ** 3 - 2 * u * u + u) * m + (3 * u * u - 2 * u ** 3) * half + (u ** 3 - u * u) * m
    lift = height * math.sin(math.pi * u ** .85) ** 1.3
    s = u * u * (3 - 2 * u)
    return z, lift, push * (1 - s) ** 1.2 + strike * s + 18 * math.sin(math.pi * u)


def walk(t):
    """Skradanie: niskie biodra, wysuwana głowa, długi krok z dostawianiem ciężaru."""
    w = t * math.tau
    c, s = math.cos(w), math.sin(w)
    feet = {}
    for side, k, shift in (('L', 1, 0), ('R', -1, .5)):
        z, lift, pitch = step_foot(t + shift, WALK_STRIDE, .62, .115, -13, 40)
        feet['foot' + side] = (k * (.115 + .03 * lift / .115), z - .02, lift, pitch, k * 9)
    return vector(with_(
        pelvis=(.034 * math.sin(w - .35), -.125 - .020 * math.cos(2 * w - .5), .0), hips=(11, -7 * c, 4 * s),
        spine=(41 + 3 * math.cos(2 * w), 9 * c, -4 * s), neck=(34, 4 * c, 0),
        head=(7 - 3 * math.cos(2 * w), 7 * math.sin(w - .7), 5 * s), jaw=(9 + 3 * math.sin(2 * w),),
        clavL=(6 + 3 * c, 12), clavR=(6 - 3 * c, 12),
        armL=(27 - 17 * c, 15, 26), armR=(27 + 17 * c, 15, 26), elbowL=(50 - 11 * math.sin(w + .5),), elbowR=(50 + 11 * math.sin(w + .5),),
        wristL=(-6 + 9 * s,), wristR=(-6 - 9 * s,), curlL=(24 + 8 * s, 34), curlR=(24 - 8 * s, 34), **feet))


def run(t):
    """Zryw: tułów prawie poziomo, wyrzucane kolana i ramiona sięgające przed siebie."""
    w = t * math.tau
    c, s = math.cos(w), math.sin(w)
    feet = {}
    for side, k, shift in (('L', 1, 0), ('R', -1, .5)):
        z, lift, pitch = step_foot(t + shift, RUN_STRIDE, .235, .30, 4, 58)
        u = max(0, ((t + shift) % 1 - .235) / .765)
        # Pięta pod pośladek w pierwszej połowie lotu, wysokie kolano w drugiej.
        lift += .11 * math.sin(math.pi * min(1, u * 1.5)) ** 2 if u else 0
        z = z * (1 - .22 * math.sin(math.pi * u)) if u else z
        feet['foot' + side] = (k * .085, z - .10, lift, pitch, k * 5)
    bounce = math.cos(2 * (w - .235 * math.pi))
    return vector(with_(
        pelvis=(.014 * s, -.120 - .038 * bounce, -.04), hips=(24, -13 * c, 5 * s),
        spine=(56 + 4 * math.cos(2 * w - 1.2), 17 * c, -6 * s), neck=(38, 6 * c, 0),
        head=(-3 - 4 * math.cos(2 * w - .8), 4 * s, 6 * s), jaw=(25 + 5 * math.sin(2 * w),),
        clavL=(10 - 8 * c, 16 - 12 * c), clavR=(10 + 8 * c, 16 + 12 * c),
        armL=(34 - 62 * c, 22 + 6 * s, 14), armR=(34 + 62 * c, 22 - 6 * s, 14),
        elbowL=(66 + 20 * math.sin(w + .9),), elbowR=(66 - 20 * math.sin(w + .9),), wristL=(-18 - 16 * c,), wristR=(-18 + 16 * c,),
        curlL=(12 + 16 * c, 30 + 10 * c), curlR=(12 - 16 * c, 30 - 10 * c), **feet))


def lost(t):
    """2,4 s dezorientacji: chwyta się za skroń, zatacza i szuka celu."""
    w = t / 2.4 * math.tau
    s, c = math.sin(w), math.cos(w)
    shake = math.sin(w * 7) * (pulse(t, .55, .28) + pulse(t, 1.85, .22))
    lift_r, lift_l = pulse(t, .95, .13), pulse(t, 2.12, .13)
    drift = lambda at: .5 + .5 * math.tanh((t - at) / .10)
    go = drift(.95) - drift(2.12)
    base = with_(
        pelvis=(.050 * s, -.105 + .012 * math.cos(2 * w), -.03 + .03 * c), hips=(6, 8 * s, 5 * s),
        spine=(26 + 9 * c, 17 * s, -11 * s), neck=(22 + 8 * c, 18 * s, 0), head=(13 + 13 * c, 40 * math.sin(w - .5), -15 * s), jaw=(16 + 8 * math.sin(2 * w),),
        clavL=(20, 16), clavR=(4, 0), armL=(98 + 6 * s, 46, 38), elbowL=(128 + 5 * c,), wristL=(24,), curlL=(26, 34),
        armR=(30 + 24 * s, 38 + 9 * c, 4), elbowR=(46 + 16 * c,), wristR=(-20 * s,), curlR=(8 + 14 * math.sin(3 * w), 14 + 16 * math.sin(3 * w - .7)),
        footL=(.19, .05 + .06 * (1 - go), .06 * lift_l, 14 * lift_l, 16), footR=(-.17 - .05 * go, -.10 + .13 * go, .06 * lift_r, 16 * lift_r + 4, -18))
    return add(vector(base), head=(5 * shake, 9 * shake, 6 * shake), curlL=(10 * shake, 10 * shake))


HOME = unpack(idle(0))


def mirrored(pose):
    """Odbicie lustrzane pozy: strona L <-> R, odchylenia i skręty z przeciwnym znakiem."""
    out = {}
    for k, v in pose.items():
        v = tuple(v)
        if k[-1] in 'LR':
            name = k[:-1] + ('R' if k[-1] == 'L' else 'L')
            out[name] = (-v[0], v[1], v[2], v[3], -v[4]) if k.startswith('foot') else v
        elif k == 'pelvis':
            out[k] = (-v[0], v[1], v[2])
        elif k == 'jaw':
            out[k] = v
        else:
            out[k] = (v[0], -v[1], -v[2])
    return out


def attacks():
    # Cios prawą łapą zza głowy na skos; lewa noga wykracza, lewa ręka wyważa.
    cocked = with_(pelvis=(-.03, -.17, -.09), hips=(4, -20, -2), spine=(18, -46, 7), neck=(20, -14, 0), head=(4, 4, 10), jaw=(20,),
                   clavR=(28, -16), armR=(104, 76, -8), elbowR=(104,), wristR=(-34,), curlR=(-8, 18),
                   clavL=(8, 22), armL=(56, 20, 30), elbowL=(62,), wristL=(-10,), curlL=(4, 18),
                   footL=(.17, .22, 0, 0, 6), footR=(-.21, -.27, 0, 22, -34))
    coil = with_(cocked, pelvis=(-.03, -.20, -.12), spine=(12, -54, 9), armR=(112, 84, -8), elbowR=(114,), wristR=(-42,), jaw=(26,), head=(2, 6, 12))
    strike = with_(pelvis=(.03, -.20, .13), hips=(16, 18, 3), spine=(47, 44, -9), neck=(34, 14, 0), head=(6, 2, -8), jaw=(34,),
                   clavR=(10, 34), armR=(74, 4, 18), elbowR=(14,), wristR=(20,), curlR=(6, 20),
                   clavL=(6, -10), armL=(-24, 34, 10), elbowL=(58,), wristL=(0,), curlL=(24, 40),
                   footL=(.17, .33, 0, 0, 6), footR=(-.19, -.25, 0, 44, -26))
    through = with_(strike, pelvis=(.05, -.23, .15), spine=(55, 58, -13), armR=(44, -26, 34), elbowR=(34,), wristR=(36,), curlR=(30, 44), jaw=(20,), head=(12, 8, -12))
    heave = with_(through, pelvis=(.03, -.17, .06), hips=(12, 10, 2), spine=(48, 24, -6), armR=(30, -6, 30), elbowR=(44,), jaw=(14,), head=(12, 0, -4),
                  footL=(.17, .24, 0, 0, 8), footR=(-.18, -.20, .035, 20, -20))
    single = ([(0, HOME), (.30, with_(cocked, pelvis=(-.02, -.12, -.05), spine=(25, -24, 3), armR=(62, 50, 8), elbowR=(80,), footL=(.17, .16, .05, 8, 9), footR=(-.19, -.18, 0, 12, -24))),
               (.68, cocked), (1, coil)],
              [(0, coil), (IMPACT * .45, with_(strike, spine=(28, 2, 2), hips=(12, 4, 0), pelvis=(0, -.19, .04), armR=(112, 52, 4), elbowR=(72,), wristR=(-30,), clavR=(24, 10), armL=(18, 28, 20))),
               (IMPACT * .92, strike), (IMPACT + .10, through), (.62, heave), (1, HOME)])
    # Oburącz: odchylenie z rykiem i zwalenie całego ciężaru z góry.
    high = dict(clavL=(30, -6), clavR=(30, -6), armL=(150, 34, 4), armR=(150, 34, 4), elbowL=(76,), elbowR=(76,), wristL=(-36,), wristR=(-36,), curlL=(-10, 14), curlR=(-10, 14))
    rear = with_(high, pelvis=(0, -.10, -.10), hips=(-6, 0, 0), spine=(-6, 0, 0), neck=(-4, 0, 0), head=(-12, 0, 0), jaw=(38,), footL=(.19, .14, 0, 0, 10), footR=(-.21, -.20, 0, 14, -22))
    rear2 = with_(rear, pelvis=(0, -.14, -.13), spine=(-13, 0, 0), head=(-6, 0, 0), jaw=(42,), armL=(160, 38, 4), armR=(160, 38, 4), elbowL=(92,), elbowR=(92,))
    slam = with_(pelvis=(0, -.25, .12), hips=(26, 0, 0), spine=(62, 0, 0), neck=(40, 0, 0), head=(6, 0, 0), jaw=(30,),
                 clavL=(4, 30), clavR=(4, 30), armL=(62, 10, 12), armR=(62, 10, 12), elbowL=(12,), elbowR=(12,), wristL=(18,), wristR=(18,), curlL=(8, 22), curlR=(8, 22),
                 footL=(.19, .24, 0, 0, 10), footR=(-.20, -.22, 0, 40, -18))
    deep = with_(slam, pelvis=(0, -.32, .13), spine=(74, 0, 0), armL=(30, 14, 18), armR=(30, 14, 18), elbowL=(30,), elbowR=(30,), curlL=(34, 46), curlR=(34, 46), jaw=(16,), head=(16, 0, 0))
    double = ([(0, HOME), (.35, with_(high, pelvis=(0, -.17, -.02), spine=(38, 0, 0), head=(10, 0, 0), jaw=(12,), armL=(58, 26, 12), armR=(58, 26, 12), elbowL=(84,), elbowR=(84,), clavL=(14, 6), clavR=(14, 6))),
               (.76, rear), (1, rear2)],
              [(0, rear2), (IMPACT * .5, with_(slam, pelvis=(0, -.14, .04), hips=(10, 0, 0), spine=(24, 0, 0), armL=(128, 22, 8), armR=(128, 22, 8), elbowL=(50,), elbowR=(50,), wristL=(-20,), wristR=(-20,), jaw=(40,))),
               (IMPACT * .94, slam), (IMPACT + .11, deep), (.66, with_(deep, pelvis=(0, -.22, .05), spine=(55, 0, 4), head=(14, 0, 10), armL=(24, 14, 20), armR=(30, 16, 20))), (1, HOME)])
    out = {}
    for name, (ready, claw) in (('R', single), ('L', tuple([(t, mirrored(p)) for t, p in keys] for keys in single)), ('B', double)):
        if name == 'L':  # postawa wyjściowa nie jest symetryczna
            ready[0], claw[-1] = (0, HOME), (1, HOME)
        out['Ready' + name], out['Claw' + name] = (1, spline(ready)), (1, spline(claw))
    return out


def reactions():
    head = spline([(0, HOME), (.07, with_(pelvis=(.02, -.10, -.07), spine=(10, 16, 6), neck=(-14, 18, 0), head=(-34, 30, 20), jaw=(26,), armL=(20, 40, 0), armR=(6, 44, 0), elbowL=(60,), elbowR=(52,), curlL=(-6, 6), curlR=(-6, 6))),
                   (.17, with_(pelvis=(.03, -.13, -.09), spine=(16, 20, 8), neck=(0, 14, 0), head=(-12, 34, 24), jaw=(18,), armL=(44, 30, 14), armR=(12, 36, 8), footR=(-.19, -.22, 0, 14, -22))),
                   (.32, with_(spine=(38, -4, -4), neck=(34, -8, 0), head=(18, -16, -12), jaw=(10,), pelvis=(0, -.12, -.03), footR=(-.19, -.20, 0, 12, -20))), (.5, HOME)])
    chest = spline([(0, HOME), (.09, with_(pelvis=(0, -.14, -.13), hips=(16, -6, 0), spine=(58, -12, 6), neck=(58, 0, 0), head=(26, 6, -8), jaw=(30,), clavL=(6, 30), clavR=(6, 30), armL=(70, 22, 20), armR=(66, 26, 20), elbowL=(40,), elbowR=(44,), curlL=(-4, 10), curlR=(-4, 10), footL=(.18, .05, .03, -8, 12))),
                    (.24, with_(pelvis=(.02, -.17, -.12), hips=(12, 4, 2), spine=(50, 8, 4), neck=(44, 0, 0), head=(18, 4, 8), jaw=(20,), armL=(48, 4, 40), elbowL=(92,), curlL=(34, 40), armR=(24, 34, 10), footL=(.18, .02, 0, 0, 12), footR=(-.20, -.22, 0, 18, -24))),
                    (.42, with_(pelvis=(0, -.12, -.05), spine=(38, 2, 0), head=(8, 0, -6), jaw=(12,), armL=(30, 8, 34), elbowL=(70,), footL=(.17, .07, .02, 4, 12))), (.6, HOME)])
    # Śmierć: cios łamie postawę, kolana puszczają, ciało osiada na bok w kłębek.
    death = spline([(0, HOME), (.10, with_(pelvis=(0, -.10, -.09), spine=(8, -14, 6), neck=(-12, -10, 0), head=(-36, -14, 14), jaw=(42,), clavL=(22, -10), clavR=(22, -10), armL=(40, 72, 0), armR=(24, 78, 0), elbowL=(46,), elbowR=(40,), wristL=(-30,), wristR=(-30,), curlL=(-14, -4), curlR=(-14, -4))),
                    (.30, with_(pelvis=(.02, -.34, -.06), hips=(10, 8, 6), spine=(34, 10, 14), neck=(40, 10, 0), head=(20, 16, 26), jaw=(30,), armL=(40, 46, 20), armR=(20, 44, 10), elbowL=(70,), elbowR=(34,), footL=(.16, .02, 0, 24, 14), footR=(-.18, -.22, 0, 50, -18))),
                    (.56, with_(pelvis=(.05, -.66, -.02), hips=(26, 14, 16), spine=(66, 22, 26), neck=(78, 20, 10), head=(66, 24, 34), jaw=(18,), armL=(44, 22, 40), armR=(34, 24, 30), elbowL=(84,), elbowR=(50,), curlL=(40, 50), curlR=(30, 40), footL=(.17, -.06, .02, 62, 14), footR=(-.19, -.36, .02, 80, -14))),
                    (.80, with_(pelvis=(.09, -.80, .0), hips=(40, 20, 30), spine=(88, 28, 40), neck=(102, 26, 24), head=(98, 28, 40), jaw=(22,), armL=(58, 18, 50), armR=(60, 30, 30), elbowL=(92,), elbowR=(46,), curlL=(46, 56), curlR=(38, 48), footL=(.18, -.10, .04, 78, 14), footR=(-.19, -.42, .04, 88, -14))),
                    (1, with_(pelvis=(.09, -.80, .0), hips=(40, 20, 30), spine=(90, 28, 42), neck=(106, 26, 26), head=(104, 28, 42), jaw=(26,), armL=(60, 18, 50), armR=(62, 30, 30), elbowL=(90,), elbowR=(42,), curlL=(36, 40), curlR=(28, 34), footL=(.18, -.10, .04, 78, 14), footR=(-.19, -.42, .04, 88, -14)))])
    return {'Hit_Head': (.5, head), 'Hit_Chest': (.6, chest), 'Death': (1, death)}


CLIPS = {'Idle_Loop': (4, idle), 'Walk_Loop': (1, walk), 'Jog_Fwd_Loop': (1, run), 'Lost': (2.4, lost), **attacks(), **reactions()}
LOOPS = {'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Lost'}
SWAP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)


def key(rig, name, length, at):
    """Zapisuje klip co klatkę (ciosy) lub co dwie; przewody gonią tułów z opóźnieniem."""
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    frames = round(length * FPS)
    step = 2 if name in ('Idle_Loop', 'Lost') else 1
    last = {}

    def torso(t):
        t = t % length if name in LOOPS else max(0, t)
        return solve(at(t))[1]

    for f in range(0, frames + 1, step):
        t = f / FPS
        if name in LOOPS and f == frames:
            t = 0
        local, world, _ = solve(at(t))
        for bone, parent, lag, follow in (('hoseA', 'torso', .10, .90), ('hoseB', 'hoseA', .20, .72), ('strapA', 'neck', .08, .45), ('strapB', 'strapA', .17, .20)):
            source = torso(t - lag)['torso' if bone.startswith('hose') else 'neck']
            q = Matrix(source.tolist()).to_quaternion()
            loose = np.array(Matrix.Identity(3).to_quaternion().slerp(q, follow).to_matrix())
            world[bone] = loose
            local[bone] = world[parent].T @ loose
        for bone, rotation in local.items():
            pose = rig.pose.bones[bone]
            pose.rotation_mode = 'QUATERNION'
            q = Matrix((SWAP @ rotation @ SWAP.T).tolist()).to_quaternion()
            if bone in last and last[bone].dot(q) < 0:
                q.negate()
            last[bone] = q
            pose.rotation_quaternion = q
            pose.keyframe_insert('rotation_quaternion', frame=f)
        shift = unpack(at(t))['pelvis']
        rig.pose.bones['pelvis'].location = SWAP @ shift
        rig.pose.bones['pelvis'].keyframe_insert('location', frame=f)
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    track.mute = True
    rig.animation_data.action = None


def build(preview_folder=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig = skeleton()
    body = load_body('mat_chimera_feral')
    bind(body, rig)
    parts = [body, split_fingers(body), *dress(rig)]
    print('[chimera]', sum(len(f.vertices) - 2 for o in parts for f in o.data.polygons), 'tri', flush=True)
    if preview_folder:
        show(rig, parts, Path(preview_folder))
        return
    rig.animation_data_create()
    for name, (length, at) in CLIPS.items():
        key(rig, name, length, at)
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    # Mapy skóry ładuje gra (wspólne z kokonami), dlatego GLB ich nie niesie.
    for node in list(body.data.materials[0].node_tree.nodes):
        if node.type in ('TEX_IMAGE', 'NORMAL_MAP'):
            body.data.materials[0].node_tree.nodes.remove(node)
    bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/assets/models/enemy_chimera.glb'), export_animation_mode='ACTIONS',
                              export_yup=True, export_texcoords=True, export_frame_range=False, export_extras=True, export_optimize_animation_size=True)


SHOTS = [('Idle_Loop', 0), ('Idle_Loop', 2.75), ('Walk_Loop', .05), ('Walk_Loop', .30), ('Jog_Fwd_Loop', .04), ('Jog_Fwd_Loop', .22), ('Jog_Fwd_Loop', .38),
         ('Lost', .6), ('Lost', 1.8), ('ReadyR', 1), ('ClawR', IMPACT * .45), ('ClawR', IMPACT), ('ClawR', IMPACT + .1),
         ('ReadyB', 1), ('ClawB', IMPACT), ('Hit_Head', .08), ('Hit_Chest', .1), ('Death', .3), ('Death', .56), ('Death', 1)]


def show(rig, parts, folder):
    """Klisza póz bez eksportu: skośny widok każdej ważnej chwili."""
    for i, (name, t) in enumerate(SHOTS):
        local, _, _ = solve(CLIPS[name][1](t))
        for bone, rotation in local.items():
            rig.pose.bones[bone].rotation_mode = 'QUATERNION'
            rig.pose.bones[bone].rotation_quaternion = Matrix((SWAP @ rotation @ SWAP.T).tolist()).to_quaternion()
        rig.pose.bones['pelvis'].location = SWAP @ unpack(CLIPS[name][1](t))['pelvis']
        bpy.context.view_layer.update()
        if i == 0:
            preview(parts, str(folder / 'face'), [((0, 1.72, .30), (.4, 0, 1), .62)], 600)
        shoot(folder / f'pose{i:02d}.png')


def shoot(path):
    scene = bpy.context.scene
    way = to_blender((.85, .12, .7)).normalized()
    scene.camera.location = to_blender((0, .98, .1)) + way * 5
    scene.camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
    scene.camera.data.ortho_scale = 2.35
    scene.render.resolution_x, scene.render.resolution_y = 330, 380
    scene.cycles.samples = 6
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    build(argv[argv.index('--preview') + 1] if '--preview' in argv else None)
