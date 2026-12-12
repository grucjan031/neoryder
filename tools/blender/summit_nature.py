"""Procedural alpine granite, mountain pine and wind-laid snow. Blender axes are Z-up."""
from functools import partial
from math import cos, exp, pi, sin, tau
from pathlib import Path
from random import Random
from tempfile import NamedTemporaryFile

import bmesh
import bpy
import numpy as np
from mathutils import Vector, noise


GRANITE, CAP, LICHEN, NEEDLES, BARK, SNOW = (
    "nat_granite", "nat_granite_snow", "nat_lichen", "nat_pine", "nat_pine_wood", "nat_snow"
)
# Linear reflectances for the texture-free GLB.
COLORS = {GRANITE: (.19, .185, .174), CAP: (.67, .70, .72), LICHEN: (.26, .275, .145),
          NEEDLES: (.072, .126, .049), BARK: (.18, .116, .072), SNOW: (.68, .71, .74)}
UP = Vector((0, 0, 1))


def vec(x, y, z):
    return Vector((x, y, z))


def grain(p):
    return noise.noise(p, noise_basis='PERLIN_ORIGINAL')


class Surface:
    """One draw primitive per material, with metric box-projected UVs."""
    def __init__(self):
        self.vertices, self.faces, self.labels, self.shades = [], [], [], []
        self.lookup = {}
        self.sprig_uv = {}
        self.wood_uv = {}

    def face(self, points, label, shade=1.0):
        indices = []
        for p in points:
            key = tuple(round(v, 7) for v in p)
            if key not in self.lookup:
                self.lookup[key] = len(self.vertices)
                self.vertices.append(Vector(p))
            indices.append(self.lookup[key])
        # A contour snapped to a corner can visit that corner twice.
        indices = list(dict.fromkeys(indices))
        if len(indices) >= 3:
            self.faces.append(indices)
            self.labels.append(label)
            self.shades.append(shade)

    def finish(self, name, size, bottom):
        lo = [min(v[i] for v in self.vertices) for i in range(3)]
        hi = [max(v[i] for v in self.vertices) for i in range(3)]
        center = ((hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2, lo[2])
        for v in self.vertices:
            for i in range(3):
                v[i] = (v[i] - center[i]) * size[i] / (hi[i] - lo[i])
            v.z += bottom

        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        labels = list(dict.fromkeys(self.labels))
        for label in labels:
            mat = bpy.data.materials.new(label)
            mat.use_nodes = True
            mat.diffuse_color = (*COLORS[label], 1)
            shader = mat.node_tree.nodes.get('Principled BSDF')
            shader.inputs['Roughness'].default_value = .89
            tint = mat.node_tree.nodes.new('ShaderNodeVertexColor')
            tint.layer_name = 'Surface'
            mat.node_tree.links.new(tint.outputs['Color'], shader.inputs['Base Color'])
            mesh.materials.append(mat)

        uv = mesh.uv_layers.new(name='Metres')
        sprigs = mesh.uv_layers.new(name='Sprigs') if self.sprig_uv else None
        mesh.uv_layers.active_index = 0
        colors = mesh.color_attributes.new(name='Surface', type='BYTE_COLOR', domain='CORNER')
        for face, label, shade in zip(mesh.polygons, self.labels, self.shades):
            face.material_index = labels.index(label)
            face.use_smooth = True
            normal = face.normal
            axis = max(range(3), key=lambda i: abs(normal[i]))
            u, v = ((1, 2), (2, 0), (0, 1))[axis]
            sign = 1 if normal[axis] >= 0 else -1
            for loop in face.loop_indices:
                p = mesh.vertices[mesh.loops[loop].vertex_index].co
                uv.data[loop].uv = (sign * p[u] / 1.5, p[v] / 1.5)
                if label == BARK and face.index in self.wood_uv:
                    uv.data[loop].uv = self.wood_uv[face.index][loop - face.loop_start]
                if sprigs and label == NEEDLES:
                    sprigs.data[loop].uv = self.sprig_uv[face.index][loop - face.loop_start]
                variation = shade * (1 + .21 * grain(p * 4.7) + .09 * grain(p * 19))
                colors.data[loop].color = (*[min(1, c * variation) for c in COLORS[label]], 1)
        if GRANITE in labels:
            # Blender computes tangent frames for tris and quads.
            bm = bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
            bm.to_mesh(mesh)
            bm.free()
        dress_materials(obj)
        return obj


def clip(field, positive):
    """Split a triangle at the snow line or lichen boundary, sharing the cut vertices."""
    out = []
    for a, b in zip(field[-1:] + field[:-1], field):
        inside_a, inside_b = (a[-1] > 0) == positive, (b[-1] > 0) == positive
        if inside_a != inside_b:
            t = a[-1] / (a[-1] - b[-1])
            if .0005 < t < .9995:
                out.append(tuple(x + (y - x) * t for x, y in zip(a, b)))
            else:
                out.append(a if t <= .0005 else b)
        if inside_b:
            out.append(b)
    return out


def granite_block(surface, rng, center, size, detail, angle=0, snow_line=.58, coatings=True):
    # Ray intersections with two joint sets and several oblique cleavage planes.
    planes = []
    for i in range(4):
        a = i * pi / 2 + rng.uniform(-.17, .17)
        planes.append((vec(cos(a), sin(a), rng.uniform(-.25, .25)), rng.uniform(.78, .97)))
    planes.extend([(vec(.13, -.15, 1), .78), (vec(-.1, .1, -1), .81)])
    for i in range(11):
        n = vec(rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)).normalized()
        planes.append((n, rng.uniform(.93, 1.19)))

    seed = vec(rng.random() * 60, rng.random() * 60, rng.random() * 60)
    slope = rng.uniform(-.48, .48)
    joint = rng.uniform(-.25, .25)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    points, weather = [], []
    for vertex in bm.verts:
        d = vertex.co.normalized()
        q = d / max(n.dot(d) / radius for n, radius in planes)
        fault = q.x + slope * q.z + .16 * q.y + .09 * grain(seed + q * 2.8) - joint
        bedding = q.z + q.x * .21 + q.y * .12 + .075 * grain(seed - q * 3.2)
        relief = (.11 * grain(q * 1.8 + seed) + .041 * grain(q * 5.3 - seed)
                  + .016 * grain(q * 15 + seed) - .16 * exp(-(fault / .070) ** 2)
                  - .045 * exp(-((bedding + .16) / .073) ** 2))
        # Bring nearby samples onto the joint, leaving a narrow gully with two displaced lips.
        joint_normal = vec(1, .16, slope)
        tangent = joint_normal - d * joint_normal.dot(d)
        if tangent.length_squared > .30 and abs(fault) < .082:
            q -= tangent * (.70 * fault / tangent.length_squared)
        q.z += (.041 if fault > 0 else -.041) * (1 - abs(d.z) * .5)
        q += d * relief
        x, y, z = (q[j] * size[j] * .5 for j in range(3))
        points.append(vec(x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), z)
                      + Vector(center))
        weather.append((q, .89 + .09 * grain(seed + q * 3) - .29 * exp(-(fault / .10) ** 2)))
    indices = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()

    normals = [vec(0, 0, 0) for _ in points]
    for a, b, c in indices:
        n = (points[b] - points[a]).cross(points[c] - points[a])
        for i in (a, b, c):
            normals[i] += n
    samples = []
    for p, n, (q, shade) in zip(points, normals, weather):
        n.normalize()
        lee = q.z * .63 + n.z * .48 + .15 * q.y - .16 * q.x + .40 * grain(seed + q * 3.1)
        cover = lee - snow_line
        crust = grain(seed - q * 3.8) + .26 * grain(q * 12 + seed) + .09 * n.z - .39
        position = p + n * (min(.05, max(0, cover) * .11) if coatings else 0)
        samples.append((position, crust, cover))
    for ids in indices:
        tri = [samples[i] for i in ids]
        shade = sum(weather[i][1] for i in ids) / 3
        if not coatings:
            surface.face([s[0] for s in tri], GRANITE, shade)
            continue
        cap = clip(tri, True)
        if cap:
            surface.face([s[0] for s in cap], CAP, .98)
        bare = [(p, crust) for p, crust, _ in clip(tri, False)]
        if bare:
            for label, positive in ((LICHEN, True), (GRANITE, False)):
                part = clip(bare, positive)
                if part:
                    surface.face([s[0] for s in part], label, shade)


BOULDERS = [(1.72, 1.43, 1.29), (2.43, 1.64, 1.55), (1.29, 1.12, 1.46), (2.05, 2.14, 1.82)]
TORS = [(3.38, 2.58, 3.16), (2.67, 2.21, 3.87), (3.85, 2.49, 2.76)]
LEDGES = [(4.64, 2.08, .96), (3.67, 1.68, 1.15)]
PINES = [(2.95, 2.38, .92), (2.11, 1.75, 1.27), (3.39, 2.18, .72), (2.61, 2.76, 1.13)]
DRIFTS = [(3.78, 2.06, .25), (2.83, 2.51, .32)]

# (center, relative size, resolution, azimuth). Individual buttresses support the seams.
OUTCROPS = [
    [((-.34, .05, .75), (2.8, 2.0, 1.8), 4, .11), ((-.48, .13, 1.85), (2.46, 1.85, 1.12), 3, .18),
     ((-.65, .21, 2.64), (2.10, 1.66, .96), 4, .14), ((1.03, .04, 1.02), (.99, 1.57, 2.48), 3, -.21),
     ((.62, -.69, .43), (1.31, .87, 1.08), 3, .4)],
    [((-.17, .10, 1.28), (1.92, 1.83, 3.1), 4, -.18), ((-.24, .12, 3.08), (1.72, 1.65, 1.27), 4, -.24),
     ((.85, .21, 1.08), (.96, 1.40, 2.55), 3, .06), ((-.73, -.67, .65), (1.11, .96, 1.55), 3, .4),
     ((.37, -.68, .36), (1.13, 1.25, .90), 3, -.29)],
    [((-.55, .08, .66), (2.50, 2.03, 1.55), 4, -.04), ((-.62, .08, 1.66), (2.25, 1.95, .97), 3, -.09),
     ((-.94, .12, 2.28), (1.46, 1.61, .71), 3, -.11), ((.94, .25, .94), (1.56, 1.76, 2.29), 4, .20),
     ((.47, -.75, .43), (1.87, .87, 1.03), 3, -.23)],
]


def rock(surface, rng, family, i):
    if family == 'boulder':
        heights = (.88, 1.07, .81, .94)
        granite_block(surface, rng, (0, 0, .56), (1.8, 1.5, 1.4), 4, i * .29, heights[i])
        # Each erratic has a different bedding angle and companion fracture.
        incline = (-.27, .39, -.13, .22)[i]
        for p in surface.vertices:
            p.z += incline * p.x
            p.x += (.13 if i == 2 else -.06) * p.z
        shoulder, size = [
            ((.62, -.22, .21), (.83, .67, .64)), ((-.69, -.27, .27), (.64, 1.09, .81)),
            ((-.18, .50, .29), (.81, .73, .94)), ((.53, -.43, .22), (1.17, .65, .56))][i]
        granite_block(surface, rng, shoulder, size, 3, i * .29 + .18, .98)
    elif family == 'tor':
        for center, size, detail, angle in OUTCROPS[i]:
            granite_block(surface, rng, center, size, detail, angle, .77)
    else:
        for j in range(4 + i):
            x = j - 1.5
            z = .28 + .11 * sin(j * 1.3 + i)
            granite_block(surface, rng, (x, rng.uniform(-.16, .16), z),
                          (1.7, rng.uniform(1.3, 1.8), .83 + z), 3, .1 * j - .26, .84)
        granite_block(surface, rng, (-.44 + i, .16, .75), (2.15, 1.36, .51), 4, -.11, .72)


def tube(surface, path, radii, sides, rng, rooted=False):
    phase = rng.random() * tau
    rings = []
    distance = 0
    for i, (p, r) in enumerate(zip(path, radii)):
        forward = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        side = forward.cross(UP).normalized()
        vertical = forward.cross(side)
        ring = [p + (side * cos(phase + tau * j / sides) + vertical * sin(phase + tau * j / sides)) * r
                for j in range(sides)]
        if rooted and i == 0:
            for v in ring:
                v.z = -.095
        if rings:
            prev = rings[-1]
            next_distance = distance + (path[i] - path[i-1]).length
            circumference = tau * (r + radii[i-1]) / 2
            for j in range(sides):
                u0, u1 = (j-1)/sides * circumference/1.5, j/sides * circumference/1.5
                surface.wood_uv[len(surface.faces)] = [(u0, distance/1.5), (u1, distance/1.5),
                                                       (u1, next_distance/1.5), (u0, next_distance/1.5)]
                surface.face([prev[j-1], prev[j], ring[j], ring[j-1]], BARK, .85 + .15 * sin(j))
            distance = next_distance
        rings.append(ring)
    surface.face(rings[0][::-1], BARK)
    surface.face(rings[-1], BARK)


def shoot(surface, rng, base, heading, length):
    """Two crossed profiles per spray. UV0 stays metric for runtime material swaps."""
    axis = heading.normalized()
    side = axis.cross(UP).normalized()
    other = axis.cross(side)
    roll = rng.random() * pi
    radius = length * rng.uniform(.24, .33)
    for phi in (roll, roll + pi / 2):
        radial = side * cos(phi) + other * sin(phi)
        previous = None
        for t, width in ((0, .16), (.32, .91), (.70, 1), (1, .09)):
            center = base + axis * length * t + UP * length * (.16 * t ** 2)
            pair = [center + radial * sign * width * radius for sign in (-1, 1)]
            coords = [(.5 - width / 2, t), (.5 + width / 2, t)]
            if previous:
                surface.sprig_uv[len(surface.faces)] = [prev_uv[0], prev_uv[1], coords[1], coords[0]]
                surface.face([previous[0], previous[1], pair[1], pair[0]], NEEDLES)
            previous, prev_uv = pair, coords


def pine(surface, rng, i):
    count = (6, 5, 7, 6)[i]
    for j in range(count):
        a = tau * (j + rng.uniform(-.36, .36)) / count
        forward = vec(cos(a), sin(a), 0)
        side = vec(-sin(a), cos(a), 0)
        length = rng.uniform(.69, 1.25)
        bend = rng.uniform(-.48, .48)
        height = rng.uniform(.48, .95)
        base = forward * rng.uniform(.04, .30) + side * rng.uniform(-.17, .17)
        path = [base + forward * length * t + side * (bend * sin(t * pi) + .13 * t)
                + UP * height * z for t, z in ((0, -.05), (.20, .16), (.47, .24), (.72, .46), (.90, .77), (1, 1))]
        radii = [.053, .049, .036, .026, .016, .004]
        curve, widths = [], []
        for k in range(len(path) - 1):
            p0, p1 = path[k:k+2]
            curve.append(p0)
            widths.append(radii[k])
            if k < 4:
                tangent0 = p1 - path[max(0, k-1)]
                tangent1 = path[min(k+2, len(path)-1)] - p0
                curve.append((p0 + p1) * .5 + (tangent0 - tangent1) / 16)
                widths.append((radii[k] + radii[k+1]) * .5)
        tube(surface, curve + path[-1:], widths + radii[-1:], 6, rng, rooted=True)
        shoot(surface, rng, path[-2], path[-1] - path[-2], .37)
        for hand in (-1, 1):
            shoot(surface, rng, path[-2].lerp(path[-1], .45),
                  forward + side * hand * .9 + UP * .72, rng.uniform(.25, .35))
        # Laterals fork off along the limb, leaving the contorted basal wood exposed.
        for k in range(6):
            anchor = path[1 + k // 2].lerp(path[2 + k // 2], rng.uniform(.18, .90))
            out = (forward * rng.uniform(.22, .73) + side * (1 if k % 2 else -1)
                   * rng.uniform(.47, 1.09)).normalized()
            span = rng.uniform(.22, .43)
            elbow = anchor + out * span * .57 + UP * span * rng.uniform(-.11, .31)
            end = anchor + out * span + UP * span * rng.uniform(.48, .98)
            tube(surface, [anchor, elbow, end], [.020, .014, .007], 4, rng)
            shoot(surface, rng, elbow, end - elbow, rng.uniform(.28, .41))
            secondary = (end - elbow).normalized() + side * rng.uniform(-1.5, 1.5) + UP * .21
            shoot(surface, rng, elbow.lerp(end, .54), secondary, rng.uniform(.23, .36))
            shoot(surface, rng, elbow.lerp(anchor, .33), out + side * (-.62 if k % 2 else .62) + UP * .46,
                  rng.uniform(.23, .35))
            shoot(surface, rng, elbow.lerp(end, .34), UP * .75 + out * .68 - side * (k % 2 - .5),
                  rng.uniform(.27, .39))


def scree(surface, rng):
    for i in range(98):
        a = rng.random() * tau
        r = rng.random() ** .56 * (1.35 + .16 * cos(3 * a))
        width = .05 + .25 * rng.random() ** 2.2
        first = len(surface.vertices)
        granite_block(surface, rng, (r * cos(a), r * sin(a), 0),
                      (width, width * rng.uniform(.5, .92), width * rng.uniform(.4, .78)),
                      2 if width > .14 else 1, a, coatings=False)
        stones = surface.vertices[first:]
        extent = max(max(v[j] for v in stones) - min(v[j] for v in stones) for j in (0, 1))
        factor = min(.264, max(.055, extent)) / extent
        center = vec(r * cos(a), r * sin(a), 0)
        for v in stones:
            v[:] = center + (v - center) * factor
        bed = min(v.z for v in stones) + width * .065
        for v in stones:
            v.z = max(0, v.z - bed)


def drift(surface, rng, i):
    phase = rng.random() * tau
    top = vec(-.21, .03, .97)
    previous = None
    for j in range(1, 17):
        r = j / 16
        ring = []
        for k in range(64):
            a = tau * k / 64
            edge = 1 + .15 * sin(3 * a + phase) + .08 * sin(5 * a - phase) + .04 * cos(9 * a)
            x, y = r * edge * cos(a), r * edge * sin(a)
            ripple = sin(y * 14 + x * 3.7 + .7 * sin(x * 5)) * .030
            h = max(0, 1 - r ** 1.7) ** 1.52
            p = vec(x - .21 * (1-r), y + .03 * (1-r),
                    h * (.97 - .41 * x + ripple + .07 * grain(vec(x * 3.7, y * 3.7, i))))
            ring.append(p)
        for k in range(64):
            if previous:
                surface.face([previous[k], previous[k-1], ring[k-1], ring[k]], SNOW)
            else:
                surface.face([top, ring[k-1], ring[k]], SNOW)
        previous = ring
    for k in range(64):
        surface.face([vec(0, 0, -.05), previous[k], previous[k-1]], SNOW)


def build(family, i, name, size):
    surface = Surface()
    rng = Random(f'summit/{name}')
    if family == 'pine':
        pine(surface, rng, i)
    elif family == 'drift':
        drift(surface, rng, i)
    elif family == 'scree':
        scree(surface, rng)
    else:
        rock(surface, rng, family, i)
    if family in ('tor', 'ledge', 'pine'):
        bed = min(p.z for p in surface.vertices) + (.17 if family != 'pine' else .035)
        for p in surface.vertices:
            if p.z < bed:
                p.z = bed + .03 * (p.z - bed)
    return surface.finish(name, size, -.20 if family == 'boulder' else 0)


def builders():
    result = {}
    for family, sizes in [('boulder', BOULDERS), ('tor', TORS), ('ledge', LEDGES),
                          ('pine', PINES), ('drift', DRIFTS), ('scree', [(2.98, 2.89, .18)])]:
        for i, size in enumerate(sizes):
            suffix = 'patch' if family == 'scree' else chr(ord('a') + i)
            name = f'nat_{family}_{suffix}'
            result[name] = partial(build, family, i, name, size)
    return result

def pack_tile(image, name, suffix):
    # Reopen the encoded tile so the GLB exporter can copy its bytes directly.
    with NamedTemporaryFile(suffix=suffix, delete=False) as file:
        path = Path(file.name)
    try:
        image.filepath_raw = str(path)
        image.file_format = 'JPEG' if suffix == '.jpg' else 'PNG'
        image.save()
        tile = bpy.data.images.load(str(path))
        tile.pack()
        bpy.data.images.remove(image)
        tile.name = name
        tile.filepath_raw = name + suffix
        return tile
    finally:
        path.unlink(missing_ok=True)


def bark_tile():
    # Longitudinal flakes, broken by fine transverse checks on older grey-brown bark.
    size = 256
    y, x = np.mgrid[0:size, 0:size] / size
    warp = .036 * np.sin(tau * (y * 2 + x * 3)) + .019 * np.sin(tau * (y * 5 - x * 4))
    fissure = (.5 + .5 * np.cos(tau * ((x + warp) * 32 + .42*np.sin(tau*y*3)))) ** 6
    cross = (.5 + .5 * np.cos(tau * (y*13 + .6*np.sin(tau*x*3)))) ** 17
    salt = np.random.default_rng(413).uniform(-.043, .043, x.shape)
    light = .81 - .46 * fissure - .13 * cross + salt
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = light[:, :, None] * np.array((.49, .405, .335))
    image = bpy.data.images.new('pine_bark', width=size, height=size)
    image.pixels.foreach_set(rgba.ravel())
    return pack_tile(image, 'pine_bark', '.jpg')


def needle_atlas(pine_color):
    """Rasterise paired mountain-pine needles with a shared woody rachis into a tiny RGBA atlas."""
    w, h = 256, 512
    pixels = np.zeros((h, w, 4), dtype=np.float32)
    rng = Random(1073)

    def stroke(x0, y0, x1, y1, width, rgb):
        dx, dy = x1 - x0, y1 - y0
        l = max(1, int(min(x0, x1) - width - 1))
        r = min(w-1, int(max(x0, x1) + width + 2))
        b = max(1, int(min(y0, y1) - width - 1))
        t = min(h-1, int(max(y0, y1) + width + 2))
        if l >= r or b >= t:
            return
        y, x = np.ogrid[b:t, l:r]
        along = np.clip(((x-x0)*dx + (y-y0)*dy) / max(dx*dx + dy*dy, .001), 0, 1)
        dist = np.hypot(x - x0 - along*dx, y - y0 - along*dy)
        alpha = np.clip(width * (1 - .88*along) + .6 - dist, 0, 1)
        patch = pixels[b:t, l:r]
        lit = (.60 + .54 * along)[:, :, None] * np.array(rgb)
        patch[:, :, :3] = np.where(alpha[:, :, None] > .1, lit, patch[:, :, :3])
        patch[:, :, 3] = np.maximum(alpha, patch[:, :, 3])

    stroke(128, 0, 129, 457, 4.5, (.19, .103, .041))
    for j in range(245):
        z = rng.uniform(.02, .87)
        side = rng.choice((-1, 1))
        spread = sin(pi * z) ** .68
        reach = rng.uniform(27, 119) * spread * side
        rise = rng.uniform(15, 98) * (.58 + .42 * spread)
        bright = rng.uniform(.47, 1.39)
        color = pine_color * bright * rng.uniform(.86, 1.18)
        x, y = 128 + rng.uniform(-5, 5), z * h
        for offset in (-1, 1):
            stroke(x, y, x + reach + offset * rng.uniform(2, 8),
                   y + rise + offset * rng.uniform(1, 12), rng.uniform(1.05, 2.2), color)
    image = bpy.data.images.new('pinus_mugo_shoot', width=w, height=h, alpha=True)
    image.pixels.foreach_set(pixels.ravel())
    return pack_tile(image, 'pinus_mugo_shoot', '.png')


def dress_materials(obj):
    summit = Path(__file__).resolve().parents[2] / 'public/assets/textures/summit'
    if not (summit / 'granite.webp').is_file():
        summit = Path(__file__).resolve().parents[3] / 'neoryder/public/assets/textures/summit'

    def load_tile(filename):
        existing = bpy.data.images.get(filename)
        if existing:
            return existing
        tile = bpy.data.images.load(str(summit / filename))
        tile.scale(512, 512)
        return pack_tile(tile, filename, '.png' if 'normal' in filename else '.jpg')

    for mat in obj.data.materials:
        tree = mat.node_tree
        shader = tree.nodes.get('Principled BSDF')
        source = {GRANITE: 'granite', LICHEN: 'granite', CAP: 'snow', SNOW: 'snow'}.get(mat.name)
        if source and (summit / f'{source}.webp').is_file():
            tex = tree.nodes.new('ShaderNodeTexImage')
            tex.image = load_tile(f'{source}.webp')
            tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
            if mat.name == LICHEN:
                multiply = tree.nodes.new('ShaderNodeMixRGB')
                multiply.blend_type = 'MULTIPLY'
                multiply.inputs[0].default_value = 1
                multiply.inputs[2].default_value = (.77, .77, .46, 1)
                tree.links.new(tex.outputs['Color'], multiply.inputs[1])
                tree.links.new(multiply.outputs[0], shader.inputs['Base Color'])
            if mat.name == GRANITE:
                normal_tex = tree.nodes.new('ShaderNodeTexImage')
                normal_tex.image = load_tile('granite_normal.webp')
                normal_tex.image.colorspace_settings.name = 'Non-Color'
                normal = tree.nodes.new('ShaderNodeNormalMap')
                normal.inputs['Strength'].default_value = .59
                tree.links.new(normal_tex.outputs['Color'], normal.inputs['Color'])
                tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
        if mat.name == BARK:
            tex = tree.nodes.new('ShaderNodeTexImage')
            tex.image = bark_tile()
            tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
        if mat.name == NEEDLES:
            # One RGBA texture is used for both glTF base color and coverage.
            atlas = tree.nodes.new('ShaderNodeTexImage')
            pine_path = summit / 'pine.webp'
            pine_color = np.array((.23, .32, .15))
            if pine_path.is_file():
                tile = bpy.data.images.load(str(pine_path))
                tile.scale(16, 16)
                # The reference is a shaded canopy. Sample its sun-facing greens.
                swatch = np.array(tile.pixels[:]).reshape(-1, 4)[:, :3]
                pine_color = .48 * pine_color + .52 * np.percentile(swatch, 85, axis=0) ** (1 / 2.2)
            atlas.image = needle_atlas(pine_color)
            coords = tree.nodes.new('ShaderNodeUVMap')
            coords.uv_map = 'Sprigs'
            tree.links.new(coords.outputs[0], atlas.inputs['Vector'])
            tree.links.new(atlas.outputs['Color'], shader.inputs['Base Color'])
            mask = tree.nodes.new('ShaderNodeMath')
            mask.operation = 'GREATER_THAN'
            mask.inputs[1].default_value = .40
            tree.links.new(atlas.outputs['Alpha'], mask.inputs[0])
            tree.links.new(mask.outputs[0], shader.inputs['Alpha'])
            mat.surface_render_method = 'DITHERED'


def preview(root, path, distance=None):
    """Textured contact-light study. A fixed camera distance also allows FPP scale checks."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = 840, 620
    scene.world = bpy.data.worlds.new('Overcast sky')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.31, .37, .49, 1)
    sky.inputs['Strength'].default_value = .48
    bpy.ops.mesh.primitive_plane_add(size=200)
    floor = bpy.data.materials.new('Preview ground')
    floor.use_nodes = True
    floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.046, .053, .065, 1)
    bpy.context.object.data.materials.append(floor)
    bpy.context.view_layer.update()
    w, d, h = root.dimensions
    span = max(w, d, h)
    for position, power, color, radius in [
            ((-2.7, -3.1, 4.7), 470, (1, .91, .80), 2.4),
            ((1.2, 2.0, 3.2), 270, (.68, .80, 1), 1.8)]:
        bpy.ops.object.light_add(type='AREA', location=Vector(position) * span)
        lamp = bpy.context.object
        lamp.rotation_euler = (-lamp.location).to_track_quat('-Z', 'Y').to_euler()
        lamp.data.energy = power * span ** 2
        lamp.data.color = color
        lamp.data.shape = 'DISK'
        lamp.data.size = radius * span
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    scene.camera = cam
    focus = vec(0, 0, (root.bound_box[0][2] + root.bound_box[6][2]) * .5)
    direction = vec(.39, -1, .49 if h < .4 else .33).normalized()
    if distance:
        cam.data.lens = 24
        direction.z = (1.65 - focus.z) / distance
        direction = direction.normalized()
        cam.location = focus + direction * distance
    else:
        cam.data.type = 'ORTHO'
        right = direction.cross(UP).normalized()
        vertical = right.cross(direction).normalized()
        width = [v.co.dot(right) for v in root.data.vertices]
        heights = [v.co.dot(vertical) for v in root.data.vertices]
        focus = right * ((min(width) + max(width)) / 2) + vertical * ((min(heights) + max(heights)) / 2)
        cam.data.ortho_scale = 1.15 * max(max(width) - min(width), (max(heights) - min(heights)) * 840 / 620)
        cam.location = focus + direction * (span * 4 + 2)
    cam.rotation_euler = (focus - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
