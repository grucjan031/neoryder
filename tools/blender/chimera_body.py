"""Wspólne ciało Chimery: rzeźba SDF -> siatka gry + mapy skóry.

Uruchomienie: blender -b --python tools/blender/chimera_body.py [-- --sculpt]
Wynik: `chimera_body.blend` (siatka z UV i wagami kości) oraz
`public/assets/textures/chimera/{skin,skin_normal}.webp`. Z tego samego ciała korzystają
kokony (`sets/kurogane_lab.py`) i wróg (`chimera.py`).
Układ rzeźby: metry, Y w górę, +Z przód, lewa strona postaci = +X. Postać jest bezpłciowa.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parents[2]
BLEND = Path(__file__).with_name('chimera_body.blend')
MAPS = ROOT / 'public/assets/textures/chimera'
VOXEL = .003
LO, HI = np.array([-.86, -.02, -.30]), np.array([.86, 2.19, .26])
TRIANGLES = 8400
SIZE = 2048

# Kość: rodzic i staw początkowy. Osie lokalne wszystkich kości są równoległe do świata.
JOINTS = {
    'pelvis': (None, (0, 1.06, -.01)),
    'belly': ('pelvis', (0, 1.13, -.02)),
    'torso': ('belly', (0, 1.33, -.04)),
    'neck': ('torso', (0, 1.725, -.045)),
    'head': ('neck', (0, 1.86, -.01)),
    'jaw': ('head', (0, 1.915, .005)),
}
for _side, _k in (('L', 1), ('R', -1)):
    JOINTS |= {
        'clav' + _side: ('torso', (_k * .03, 1.695, .0)),
        'upper' + _side: ('clav' + _side, (_k * .205, 1.675, -.025)),
        'fore' + _side: ('upper' + _side, (_k * .405, 1.39, -.035)),
        'hand' + _side: ('fore' + _side, (_k * .585, 1.125, .0)),
        'fingers' + _side: ('hand' + _side, (_k * .645, 1.036, .012)),
        'tips' + _side: ('fingers' + _side, (_k * .686, .972, .016)),
        'thigh' + _side: ('pelvis', (_k * .095, 1.05, -.005)),
        'shin' + _side: ('thigh' + _side, (_k * .115, .585, .008)),
        'foot' + _side: ('shin' + _side, (_k * .12, .095, -.03)),
        'toes' + _side: ('foot' + _side, (_k * .135, .03, .105)),
    }


def to_blender(p):
    return Vector((p[0], -p[2], p[1]))


class Sculpt:
    """Pole odległości na gęstej siatce; każdy kształt liczony tylko w swoim pudełku."""

    def __init__(self):
        self.shape = np.ceil((HI - LO) / VOXEL).astype(int)
        self.field = np.full(self.shape, .2, np.float32)
        self.owners = {}

    def _box(self, lo, hi):
        a = np.clip(np.floor((np.asarray(lo) - LO) / VOXEL).astype(int), 0, self.shape)
        b = np.clip(np.ceil((np.asarray(hi) - LO) / VOXEL).astype(int) + 1, 0, self.shape)
        part = tuple(slice(i, j) for i, j in zip(a, b))
        axes = [LO[i] + np.arange(a[i], b[i]) * VOXEL for i in range(3)]
        grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1).astype(np.float32)
        return part, grid

    def _apply(self, part, d, k, carve):
        f = self.field[part]
        if carve:
            d = -d
            h = np.maximum(k - np.abs(f - d), 0) / k
            self.field[part] = np.maximum(f, d) + h * h * k * .25
        else:
            h = np.maximum(k - np.abs(f - d), 0) / k
            self.field[part] = np.minimum(f, d) - h * h * k * .25

    def oval(self, bone, c, r, k=.03, turn=None, carve=False, mirror=False):
        for s in (1, -1) if mirror else (1,):
            c1, r1 = np.array(c, float) * (s, 1, 1), np.array(r, float)
            m = np.eye(3) if turn is None else rotation(turn[0], turn[1] * s, turn[2] * s)
            reach = r1.max() + k + VOXEL * 3
            part, p = self._box(c1 - reach, c1 + reach)
            d = oval_distance(p, c1, r1, m)
            self._apply(part, d.astype(np.float32), k, carve)
            if not carve:
                self.owners.setdefault(side_bone(bone, s), []).append(('oval', c1, r1, m))

    def path(self, bone, points, radii, k=.02, flat=None, carve=False, mirror=False, steps=6):
        points, radii = smooth_path(points, radii, steps)
        for s in (1, -1) if mirror else (1,):
            pts = points * (s, 1, 1)
            n = None if flat is None else (np.array(flat[0]) * (s, 1, 1), flat[1])
            reach = radii.max() + k + VOXEL * 3
            part, p = self._box(pts.min(0) - reach, pts.max(0) + reach)
            d = path_distance(p, pts, radii, n)
            self._apply(part, d.astype(np.float32), k, carve)
            if not carve:
                self.owners.setdefault(side_bone(bone, s), []).append(('path', pts, radii, n))

    def sample(self, p):
        q = (np.asarray(p, float) - LO) / VOXEL
        i = np.clip(np.floor(q).astype(int), 0, self.shape - 2)
        f = np.clip(q - i, 0, 1)
        out = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
                    out = out + w * self.field[i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz]
        return out

    def gradient(self, p, e=.004):
        g = np.stack([self.sample(p + np.eye(3)[i] * e) - self.sample(p - np.eye(3)[i] * e) for i in range(3)], -1)
        return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-6)

    def project(self, points, depth=0.0):
        """Rzut punktów na skórę; dodatnia głębokość chowa je pod powierzchnią."""
        p = np.array(points, float)
        for _ in range(14):
            p -= self.gradient(p) * (self.sample(p) + depth)[..., None] * .8
        return p


def side_bone(bone, s):
    return bone[:-1] + ('L' if s > 0 else 'R') if bone.endswith('*') else bone


def rotation(x, y, z):
    x, y, z = (math.radians(a) for a in (x, y, z))
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return rz @ ry @ rx


def oval_distance(p, c, r, m):
    q = (p - c) @ m
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))


def smooth_path(points, radii, steps):
    points, radii = np.array(points, float), np.array(radii, float)
    out, rad = [], []
    n = len(points)
    for i in range(n - 1):
        a, b, c, d = points[max(0, i - 1)], points[i], points[i + 1], points[min(n - 1, i + 2)]
        ra, rb, rc, rd = radii[max(0, i - 1)], radii[i], radii[i + 1], radii[min(n - 1, i + 2)]
        for j in range(steps):
            t = j / steps
            f = lambda a, b, c, d: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            out.append(f(a, b, c, d))
            rad.append(max(f(ra, rb, rc, rd), .0008))
    return np.array([*out, points[-1]]), np.array([*rad, radii[-1]])


def path_distance(p, pts, radii, flat=None):
    best = None
    for a, b, ra, rb in zip(pts[:-1], pts[1:], radii[:-1], radii[1:]):
        ab = b - a
        t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        v = p - a - t[..., None] * ab
        if flat is not None:
            normal, squash = flat
            v = v + (v @ normal)[..., None] * normal * (1 / squash - 1)
        d = np.linalg.norm(v, axis=-1) - (ra + (rb - ra) * t)
        if flat is not None:
            d = d * (.5 + .5 * flat[1])
        best = d if best is None else np.minimum(best, d)
    return best


def lerp(a, b, t):
    return tuple(np.array(a) + (np.array(b) - np.array(a)) * t)


def offset(p, dx=0, dy=0, dz=0):
    return (p[0] + dx, p[1] + dy, p[2] + dz)


FINGER_Z = (.046, .016, -.015, -.045)
FINGER_LEN = (.150, .172, .162, .130)
ARM = np.array([.56, -.828, .02])
ARM /= np.linalg.norm(ARM)
PALM = np.array([-.828, -.56, 0])  # normalna dłoni, do wewnątrz
RIBS = []
VEINS = []


def sculpt():
    s = Sculpt()
    both = dict(mirror=True)
    # Tułów: beczka żeber, zapadnięty brzuch, wąska miednica.
    s.oval('torso', (0, 1.535, -.025), (.142, .205, .104), .03, (6, 0, 0))
    s.oval('torso', (0, 1.655, -.045), (.150, .070, .068), .05)
    s.oval('belly', (0, 1.255, -.022), (.098, .195, .069), .06)
    s.path('belly', [(.108, 1.38, -.020), (.090, 1.26, -.018), (.104, 1.135, -.012)], [.030, .026, .034], .05, **both)
    s.oval('pelvis', (0, 1.075, -.02), (.122, .092, .080), .05)
    s.oval('pelvis', (0, 1.0, -.005), (.055, .050, .058), .05)
    s.path('torso', [(.125, 1.62, -.07), (.118, 1.48, -.075), (.075, 1.30, -.06)], [.034, .040, .022], .04, **both)
    s.path('torso', [(.030, 1.60, .064), (.085, 1.615, .062), (.150, 1.655, .020)], [.030, .034, .024], .03, **both)
    s.oval('torso', (.092, 1.60, -.118), (.047, .088, .017), .022, (4, 18, 12), **both)
    s.path('torso', [(.018, 1.79, -.065), (.085, 1.735, -.06), (.175, 1.705, -.04)], [.030, .032, .026], .04, **both)
    s.path('belly', [(.030, 1.64, -.118), (.030, 1.40, -.110), (.032, 1.14, -.088)], [.018, .021, .020], .035, **both)
    s.path('belly', [(.026, 1.41, .064), (.028, 1.27, .042), (.024, 1.10, .056)], [.010, .013, .010], .03, **both)
    s.oval('belly', (0, 1.335, .085), (.066, .060, .030), .035, carve=True)
    s.path('pelvis', [(.052, 1.105, .050), (.098, 1.145, .030), (.108, 1.155, -.025), (.060, 1.145, -.075)], [.009, .014, .014, .010], .035, **both)
    s.oval('pelvis', (.062, 1.02, -.072), (.062, .078, .050), .035, **both)
    s.path('clav*', [(.012, 1.700, .046), (.085, 1.716, .050), (.185, 1.712, .0)], [.010, .010, .014], .013, **both)
    s.oval('torso', (.055, 1.738, .035), (.030, .009, .012), .022, carve=True, **both)
    # Szyja: ścięgna i tchawica.
    s.path('neck', [(0, 1.70, -.045), (0, 1.80, -.035), (0, 1.90, -.015)], [.058, .050, .054], .035)
    s.path('neck', [(.012, 1.712, .036), (.031, 1.80, .000), (.056, 1.905, -.034)], [.009, .011, .011], .018, **both)
    s.path('neck', [(0, 1.735, .010), (0, 1.80, .010), (0, 1.845, .020)], [.012, .013, .012], .020)
    # Nogi.
    s.path('thigh*', [(.098, 1.04, -.005), (.108, .86, .0), (.115, .60, .002)], [.070, .056, .036], .045, **both)
    s.path('thigh*', [(.128, 1.00, .012), (.144, .84, .012), (.134, .645, .022)], [.026, .033, .010], .026, **both)
    s.path('thigh*', [(.085, .84, .030), (.084, .72, .032), (.092, .630, .030)], [.018, .029, .014], .022, **both)
    s.path('thigh*', [(.095, 1.08, .045), (.110, .86, .052), (.114, .65, .036)], [.018, .030, .012], .020, **both)
    s.path('thigh*', [(.085, 1.0, -.055), (.105, .80, -.052), (.140, .60, -.034)], [.028, .032, .010], .022, **both)
    s.path('thigh*', [(.070, 1.0, -.045), (.085, .80, -.045), (.092, .60, -.036)], [.026, .026, .010], .022, **both)
    s.oval('shin*', (.114, .588, .044), (.024, .031, .015), .014, **both)
    s.path('shin*', [(.114, .60, .002), (.116, .42, -.012), (.12, .11, -.028)], [.038, .033, .026], .03, **both)
    s.path('shin*', [(.092, .555, -.030), (.092, .42, -.046), (.112, .27, -.050)], [.018, .035, .009], .020, **both)
    s.path('shin*', [(.138, .555, -.030), (.143, .43, -.042), (.126, .30, -.050)], [.016, .030, .009], .020, **both)
    s.path('shin*', [(.112, .545, .030), (.110, .35, .016), (.116, .13, -.004)], [.010, .010, .009], .012, **both)
    s.path('shin*', [(.12, .32, -.052), (.12, .17, -.055), (.12, .055, -.070)], [.010, .0095, .014], .024, **both)
    s.oval('foot*', (.090, .105, -.028), (.011, .015, .014), .012, **both)
    s.oval('foot*', (.148, .095, -.034), (.011, .015, .014), .012, **both)
    s.oval('foot*', (.12, .040, -.056), (.032, .040, .040), .035, **both)
    s.path('foot*', [(.12, .095, -.032), (.126, .062, .030), (.135, .030, .100)], [.034, .031, .025], .030, ((0, 1, 0), .92), **both)
    s.oval('foot*', (.136, .024, .098), (.046, .020, .036), .018, **both)
    for i in range(5):
        x = .104 + i * .0165
        end = .178 - abs(i - .8) * .009
        s.path('toes*', [(x, .024, .110), (x + (i - 2) * .002, .027, (end + .11) / 2), (x + (i - 2) * .004, .013, end)], [.0095, .0092, .0072], .006, **both)
        s.path('toes*', [(x + (i - 2) * .004, .015, end), (x + (i - 2) * .0045, .008, end + .016)], [.0050, .0012], .003, **both)
        s.path('foot*', [(.122 + (i - 2) * .006, .100, -.005), (x, .046, .095)], [.004, .0045], .008, **both)
    # Ręce.
    sh, el, wr = ([JOINTS[b][1] for b in ('upperL', 'foreL', 'handL')])
    s.oval('upper*', offset(sh, -.004, .008), (.046, .046, .044), .035, **both)
    s.path('upper*', [offset(sh, -.012, .036), offset(sh, .040, -.012, -.002), lerp(sh, el, .52)], [.026, .034, .012], .024, **both)
    s.path('upper*', [offset(sh, -.02, .02, .026), offset(sh, .030, -.030, .024), lerp(sh, el, .50)], [.018, .024, .008], .018, **both)
    s.path('upper*', [sh, lerp(sh, el, .5), el], [.036, .029, .028], .03, **both)
    s.path('upper*', [offset(lerp(sh, el, .18), 0, 0, .020), offset(lerp(sh, el, .56), 0, 0, .024), offset(lerp(sh, el, .96), 0, 0, .010)], [.014, .026, .007], .014, **both)
    s.path('upper*', [offset(lerp(sh, el, .15), .004, 0, -.024), offset(lerp(sh, el, .50), .008, .002, -.027), offset(lerp(sh, el, .96), .006, .004, -.018)], [.015, .027, .009], .014, **both)
    s.oval('fore*', offset(el, .008, .004, -.026), (.014, .016, .012), .012, **both)
    s.path('fore*', [el, lerp(el, wr, .45), wr], [.030, .026, .017], .025, **both)
    s.path('fore*', [offset(lerp(sh, el, .86), .012, .004, .012), offset(lerp(el, wr, .28), .018, .012, .014), offset(lerp(el, wr, .82), .004, .002, .012)], [.009, .022, .006], .013, **both)
    s.path('fore*', [offset(el, -.018, -.008, .004), offset(lerp(el, wr, .30), -.016, -.010, -.002), offset(lerp(el, wr, .88), -.005, -.004, .004)], [.012, .021, .006], .013, **both)
    s.path('fore*', [offset(el, .006, 0, -.024), offset(lerp(el, wr, .5), .006, .002, -.022), offset(wr, .003, .002, -.014)], [.009, .008, .008], .010, **both)
    wrist, knuckle = np.array(wr), np.array(JOINTS['fingersL'][1])
    s.oval('hand*', offset(wr, .008, .006, -.012), (.009, .009, .009), .010, **both)
    s.path('hand*', [wrist + (0, 0, .004), wrist + ARM * .045 + (0, 0, .004), knuckle + (0, 0, .002)], [.020, .030, .036], .016, (PALM, .42), **both)
    s.path('hand*', [wrist + ARM * .012 + (0, 0, .016), wrist + ARM * .050 + (0, 0, .040), wrist + ARM * .072 + PALM * .006 + (0, 0, .062)], [.014, .017, .012], .014, **both)
    thumb = wrist + ARM * .072 + PALM * .006 + np.array([0, 0, .062])
    out = ARM * .82 + np.array([0, 0, .50]) + PALM * .25
    out /= np.linalg.norm(out)
    s.path('hand*', [thumb, thumb + out * .040, thumb + out * .076 + PALM * .006], [.0115, .0100, .0080], .007, **both)
    s.path('hand*', [thumb + out * .074 + PALM * .006, thumb + out * .096 + PALM * .012, thumb + out * .114 + PALM * .024], [.0066, .0046, .0010], .003, **both)
    for i in range(4):
        base = knuckle + ARM * (-.004 if i in (1, 2) else -.012) + np.array([0, 0, FINGER_Z[i] * .80])
        way = ARM + np.array([0, 0, FINGER_Z[i] * 2.6])
        way /= np.linalg.norm(way)
        n = FINGER_LEN[i]
        a, b, c = base + way * n * .44, base + way * n * .74 + PALM * .007, base + way * n + PALM * .020
        s.path('hand*', [wrist + ARM * .02 - PALM * .009 + (0, 0, FINGER_Z[i] * .3), base - PALM * .010], [.0035, .0050], .008, **both)
        s.oval('fingers*', base - PALM * .003, (.0125, .0125, .0125), .008, **both)
        s.path('fingers*', [base, a], [.0108, .0092], .006, **both)
        s.oval('fingers*', a - PALM * .0015, (.0108, .0108, .0108), .005, **both)
        s.path('tips*', [a, b, c], [.0092, .0088, .0070], .005, **both)
        s.path('tips*', [c, c + way * .030 + PALM * .008, c + way * .056 + PALM * .034], [.0066, .0050, .0009], .003, **both)
    # Głowa: wydłużona czaszka, głębokie oczodoły, zapadnięte policzki, usta bez warg.
    s.oval('head', (0, 2.018, -.040), (.079, .098, .112), .03, (-14, 0, 0))
    s.oval('head', (0, 2.045, -.112), (.062, .072, .082), .05)
    s.oval('head', (0, 1.950, .024), (.060, .072, .063), .035)
    s.path('head', [(.066, 1.982, .034), (.040, 1.990, .064), (0, 1.980, .078), (-.040, 1.990, .064), (-.066, 1.982, .034)], [.008, .010, .008, .010, .008], .030)
    s.oval('head', (.034, 1.955, .092), (.0245, .0185, .030), .014, carve=True, **both)
    s.oval('head', (.080, 1.985, .030), (.016, .036, .034), .03, carve=True, **both)
    s.path('head', [(.024, 1.926, .070), (.050, 1.934, .052), (.066, 1.947, .010), (.070, 1.955, -.02)], [.008, .0120, .0095, .006], .022, **both)
    s.oval('head', (.034, 1.955, .058), (.0185, .0160, .0160), .004, **both)
    s.path('head', [(0, 1.985, .080), (0, 1.955, .090), (0, 1.932, .099)], [.0060, .0062, .0085], .010)
    s.oval('head', (.0085, 1.926, .093), (.0065, .0060, .0075), .007, **both)
    s.oval('head', (.0050, 1.920, .103), (.0026, .0050, .0060), .003, (0, 0, -18), carve=True, **both)
    s.oval('head', (0, 1.905, .058), (.038, .020, .034), .018)
    s.oval('head', (.060, 1.900, .044), (.013, .022, .026), .026, carve=True, **both)
    s.path('head', [(.071, 1.988, -.028), (.078, 1.966, -.036), (.072, 1.938, -.022)], [.006, .0075, .006], .010, **both)
    s.path('jaw', [(.062, 1.930, -.012), (.055, 1.880, .002), (.033, 1.855, .048), (0, 1.848, .070)], [.010, .0110, .0115, .0125], .024, **both)
    s.oval('jaw', (0, 1.868, .036), (.042, .018, .044), .02)
    s.path('jaw', [(0, 1.866, .078), (0, 1.850, .086)], [.010, .011], .010)
    s.path('head', [(.052, 1.893, .030), (.034, 1.887, .078), (0, 1.885, .098), (-.034, 1.887, .078), (-.052, 1.893, .030)], [.0025, .0058, .0072, .0058, .0025], .004, carve=True)
    s.oval('head', (0, 1.886, .052), (.030, .0085, .030), .004, carve=True)
    # Reliefy na gotowej skórze: żebra, mostek, kręgi, ścięgna.
    for i in range(8):
        top = 1.665 - i * .042
        front = .20 + max(0, i - 4) * .20
        angles = np.linspace(front, 2.55, 9)
        width = .15
        raw = [(width * math.sin(a), top - .055 * math.cos(a) * (1 - .35 * (i > 5)), -.025 + .125 * math.cos(a)) for a in angles]
        line = s.project(raw, .0045)
        RIBS.append(line)
        s.path('torso', line, np.interp(np.arange(9), [0, 2, 7, 8], [.0065, .0085, .0080, .0050]), .010, steps=3, **both)
    s.path('torso', s.project([(0, y, .1) for y in (1.695, 1.62, 1.54, 1.46)], .006), [.012, .011, .009, .006], .012)
    for i in range(17):
        y = 1.115 + i * .0425
        c = s.project([(0, y, -.20)], .003)[0]
        s.oval('torso' if y > 1.35 else 'belly' if y > 1.13 else 'pelvis', c, (.0095, .0135, .011), .010)
    print('[sculpt] pole gotowe', flush=True)
    return s


def bone_weights(owners, points):
    """Waga z odległości do kształtów danej kości: mięśnie idą za swoją kością."""
    names = list(JOINTS)
    table = np.full((len(points), len(names)), 9.0)
    for bone, shapes in owners.items():
        j = names.index(bone)
        for kind, a, b, c in shapes:
            d = oval_distance(points, a, b, c) if kind == 'oval' else path_distance(points, a, b, c)
            table[:, j] = np.minimum(table[:, j], d)
    w = np.exp(-(table - table.min(1, keepdims=True)) / .008)
    w[w < .01] = 0
    return names, w / w.sum(1, keepdims=True)


def smooth_values(mesh, values, rounds, amount=.6):
    edges = np.empty(len(mesh.edges) * 2, int)
    mesh.edges.foreach_get('vertices', edges)
    a, b = edges.reshape(-1, 2).T
    count = np.bincount(np.r_[a, b], minlength=len(values)).clip(1)[:, None]
    for _ in range(rounds):
        total = np.zeros_like(values)
        np.add.at(total, a, values[b])
        np.add.at(total, b, values[a])
        values = values * (1 - amount) + total / count * amount
    return values


def mesh_from(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_blender(v) for v in verts], [], faces)
    mesh.validate()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def coordinates(mesh):
    co = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)


def segment_distance(p, line):
    best = np.full(len(p), 9.0)
    for a, b in zip(line[:-1], line[1:]):
        ab = b - a
        t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - a - t[:, None] * ab, axis=1))
    return best


def vein_lines(s):
    """Rozgałęzione żyły rzucone na skórę: ramiona, uda, szyja, skronie, pierś."""
    rng = np.random.default_rng(51)
    lines = []

    def grow(points, radius, twigs):
        raw = smooth_path(points, [radius] * len(points), 7)[0]
        wander = np.cumsum(rng.normal(0, .0030, raw.shape), 0)
        wander -= np.linspace(0, 1, len(raw))[:, None] * wander[-1]
        line = s.project(raw + wander, 0)
        lines.append((line, radius))
        for _ in range(twigs):
            i = rng.integers(2, len(line) - 3)
            way = line[i + 2] - line[i]
            side = np.cross(way, s.gradient(line[i:i + 1])[0]) * rng.choice([-1, 1])
            step = way / np.linalg.norm(way) * .018 + side / max(np.linalg.norm(side), 1e-6) * .013
            twig = [line[i] + step * j + rng.normal(0, .004, 3) * (j > 0) for j in range(5)]
            lines.append((s.project(twig, 0), radius * .6))

    for k in (1, -1):
        m = lambda pts: [(x * k, y, z) for x, y, z in pts]
        grow(m([(.15, 1.70, .06), (.24, 1.60, .06), (.33, 1.50, .06), (.42, 1.38, .05), (.49, 1.28, .05), (.57, 1.15, .05), (.62, 1.07, .03)]), .0034, 6)
        grow(m([(.36, 1.42, .06), (.44, 1.32, .0), (.52, 1.23, -.04), (.61, 1.11, -.02)]), .0028, 4)
        grow(m([(.10, 1.06, .09), (.13, .92, .11), (.09, .78, .11), (.07, .64, .08), (.07, .50, .04), (.08, .32, .04), (.09, .14, .02), (.13, .07, .06)]), .0034, 8)
        grow(m([(.17, .98, .02), (.19, .80, .02), (.17, .62, .02), (.17, .44, -.02), (.16, .24, -.03)]), .0026, 5)
        grow(m([(.045, 1.88, .02), (.052, 1.80, .02), (.05, 1.73, .05), (.09, 1.66, .10), (.12, 1.58, .09), (.10, 1.46, .11)]), .0030, 6)
        grow(m([(.075, 1.955, .04), (.085, 2.00, .02), (.07, 2.06, .02), (.05, 2.11, -.03)]), .0024, 4)
        grow(m([(.07, 2.03, .05), (.045, 2.06, .06), (.03, 2.10, .03)]), .0020, 2)
        grow(m([(.05, 1.24, .08), (.075, 1.16, .07), (.09, 1.10, .08)]), .0024, 2)
    return lines


def paint(high, s):
    """Relief drobny i barwa liczone na gęstej siatce, potem wypalane na siatkę gry."""
    mesh = high.data
    p = coordinates(mesh)
    normal = np.empty(len(p) * 3)
    mesh.vertices.foreach_get('normal', normal)
    normal = normal.reshape(-1, 3)
    normal = np.stack([normal[:, 0], normal[:, 2], -normal[:, 1]], 1)
    n1 = np.array([noise.fractal(Vector(v * 9), 1, 2, 4) for v in p])
    n2 = np.array([noise.noise(Vector(v * 55)) for v in p])
    n3 = np.array([noise.noise(Vector(v * 170)) for v in p])
    hollow = np.clip((s.sample(p + normal * .012) - .012) / -.007, 0, 1)
    hollow = smooth_values(mesh, hollow[:, None], 3)[:, 0]
    wide = np.clip((s.sample(p + normal * .035) - .035) / -.022, 0, 1)
    ridge = np.clip((-s.sample(p - normal * .010) - .010) / -.0045, 0, 1)

    base = np.array([.560, .545, .530])
    color = np.repeat(base[None], len(p), 0)

    def tint(mask, rgb, strength=1.0):
        nonlocal color
        m = np.clip(mask * strength, 0, 1)[:, None]
        color = color * (1 - m) + np.array(rgb) * m

    tint(np.clip(n1 * .9 + .25, 0, 1), (.500, .478, .500), .75)
    tint(np.clip(-n1 * 1.2, 0, 1), (.640, .600, .545), .6)
    tint(np.clip(n2 * n1 * 6, 0, 1), (.400, .290, .315), .55)
    tint(ridge, (.700, .670, .620), .55)
    # Sinawe stawy, oczodoły, usta i czubki palców.
    ax = np.abs(p[:, 0])
    q = np.stack([ax, p[:, 1], p[:, 2]], 1)
    near = lambda c, r: np.exp(-(np.linalg.norm(q - np.array(c), axis=1) / r) ** 2)
    for c, r, power in (((.034, 1.957, .08), .030, .95), ((0, 1.886, .09), .044, .75), ((.115, .585, .04), .055, .50),
                        ((.41, 1.392, -.06), .045, .55), ((.205, 1.70, .0), .050, .25), ((.12, .06, -.08), .05, .45),
                        ((.082, 1.96, -.03), .028, .45), ((.64, 1.04, .01), .045, .45)):
        tint(near(c, r), (.310, .205, .235), power)
    along = (q - np.array(JOINTS['handL'][1])) @ ARM
    arm = q[:, 0] > .50
    tint(np.where(arm, np.clip((along - .11) / .13, 0, 1), 0), (.200, .150, .165), .92)
    # Żyły: ciemnosine nitki, lekko wypukłe.
    vein, lift = np.zeros(len(p)), np.zeros(len(p))
    for line, radius in vein_lines(s):
        box = (p > line.min(0) - .02).all(1) & (p < line.max(0) + .02).all(1)
        if not box.any():
            continue
        d = segment_distance(p[box], line)
        vein[box] = np.maximum(vein[box], np.exp(-(d / (radius * 1.25)) ** 2))
        lift[box] = np.maximum(lift[box], np.exp(-(d / radius) ** 2) * radius * .55)
    tint(vein, (.175, .195, .310), .85)
    tint(hollow, (.255, .180, .195), .75)
    tint(wide, (.330, .270, .300), .45)
    relief = lift + n3 * .00022 + n2 * .00045 + np.where(hollow > .5, -.0004, 0)

    # Szwy po zabiegach: Y na piersi, łuk na czaszce, bok uda.
    scars = [[(.10, 1.66, .1), (.03, 1.57, .12), (0, 1.52, .12), (0, 1.36, .1), (.004, 1.20, .09)], [(-.10, 1.66, .1), (-.03, 1.57, .12), (0, 1.52, .12)],
             [(.068, 2.02, .03), (.058, 2.075, .0), (.02, 2.11, -.01), (-.035, 2.10, -.02), (-.066, 2.06, -.06)], [(-.17, .90, .03), (-.18, .78, .03), (-.17, .68, .04)]]
    for raw in scars:
        line = s.project(smooth_path(raw, [.01] * len(raw), 8)[0], 0)
        d = segment_distance(p, line)
        tint(np.exp(-(d / .0050) ** 2), (.265, .150, .165), .85)
        relief -= np.exp(-(d / .0026) ** 2) * .0011
        length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        for at in np.arange(.008, length[-1], .017):
            c = np.array([np.interp(at, length, line[:, i]) for i in range(3)])
            way = np.array([np.interp(at + .004, length, line[:, i]) for i in range(3)]) - c
            way /= max(np.linalg.norm(way), 1e-6)
            v = p - c
            t = v @ way
            cross = np.linalg.norm(v - t[:, None] * way, axis=1)
            stitch = np.exp(-(t / .0018) ** 2) * (cross < .0095)
            tint(stitch, (.085, .075, .085), .95)
            relief += stitch * .0010

    # Okrycie medyczne na miednicy i mankiety: ciemna guma zamiast skóry.
    leg = np.clip((ax - .035) / .07, 0, 1)
    waist = 1.118 + .040 * np.clip(ax / .11, 0, 1) ** 1.5
    lower = .905 + .105 * leg ** .8
    suit = np.clip((waist - p[:, 1]) / .003, 0, 1) * np.clip((p[:, 1] - lower) / .003, 0, 1) * (ax < .22)
    hem = np.maximum(np.exp(-((p[:, 1] - waist + .008) / .005) ** 2), np.exp(-((p[:, 1] - lower - .008) / .005) ** 2)) * suit
    cuffs = np.zeros(len(p))
    for bone, way, at, half in (('handL', ARM, -.045, .017), ('footL', np.array([0., -1, 0]), -.060, .017)):
        t = (q - np.array(JOINTS[bone][1])) @ way
        cuffs = np.maximum(cuffs, np.clip((half - np.abs(t - at)) / .002, 0, 1) * ((q[:, 0] > .48) if bone == 'handL' else (q[:, 1] < .3)))
    rubber = np.maximum(suit, cuffs)
    color = color * (1 - rubber[:, None]) + np.array([.036, .038, .046]) * rubber[:, None]
    tint(hem, (.105, .110, .125), .9)
    seam = suit * np.exp(-(np.abs(ax - .062 - (p[:, 1] - 1.0) * .22) / .0018) ** 2)
    tint(seam, (.16, .165, .18), .8)
    relief = relief * (1 - rubber) + rubber * .0032 + hem * .0014 + seam * .0010
    # Numer partii: kod kreskowy na boku brzucha.
    bx, by = p[:, 0] + .062, p[:, 1] - 1.262
    plate = (np.abs(bx) < .034) & (np.abs(by) < .014) & (p[:, 2] > .0)
    code = np.array([1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1])
    bars = plate & (code[np.clip(((bx + .034) / .068 * 26).astype(int), 0, 25)] == 1)
    tint(bars * 1.0, (.060, .058, .070), .88)
    # Szpony i pazury stóp z ciemnego rogu.
    claw = np.zeros(len(p))
    wrist, knuckle = np.array(JOINTS['handL'][1]), np.array(JOINTS['fingersL'][1])
    for i in range(4):
        base = knuckle + ARM * (-.004 if i in (1, 2) else -.012) + np.array([0, 0, FINGER_Z[i] * .80])
        way = ARM + np.array([0, 0, FINGER_Z[i] * 2.6])
        way /= np.linalg.norm(way)
        t = (q - base) @ way
        aside = np.linalg.norm(q - base - t[:, None] * way, axis=1)
        claw = np.maximum(claw, np.clip((t - FINGER_LEN[i] - .008) / .004, 0, 1) * (aside < .05))
    claw = np.maximum(claw, np.clip((p[:, 2] - .172 + np.abs(ax - .117) * .55) / .004, 0, 1) * (p[:, 1] < .035))
    color = color * (1 - claw[:, None]) + np.array([.050, .042, .044]) * claw[:, None]

    mesh.vertices.foreach_set('co', np.stack([*(p + normal * relief[:, None])[:, [0, 2, 1]].T * np.array([[1], [-1], [1]])], 1).ravel())
    layer = mesh.color_attributes.new('Skin', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.c_[color, np.ones(len(p))].ravel().astype(np.float32))
    mesh.update()


def bake(high, low):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    scene.cycles.device = 'CPU'
    source = bpy.data.materials.new('paint')
    source.use_nodes = True
    nodes = source.node_tree.nodes
    attribute = nodes.new('ShaderNodeVertexColor')
    attribute.layer_name = 'Skin'
    emission = nodes.new('ShaderNodeEmission')
    source.node_tree.links.new(attribute.outputs['Color'], emission.inputs['Color'])
    source.node_tree.links.new(emission.outputs[0], nodes['Material Output'].inputs['Surface'])
    high.data.materials.append(source)
    target = low.data.materials[0]
    target.use_nodes = True
    MAPS.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    out = {}
    for name, kind, space in (('skin', 'EMIT', 'sRGB'), ('skin_normal', 'NORMAL', 'Non-Color')):
        image = bpy.data.images.new(name, SIZE, SIZE, float_buffer=False)
        image.colorspace_settings.name = space
        node = target.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        target.node_tree.nodes.active = node
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.008, max_ray_distance=.022, margin=12, normal_space='TANGENT')
        out[name] = image
        print('[bake]', name, flush=True)
    # Kość zębów: jeden jednolity róg atlasu.
    pixels = np.empty(SIZE * SIZE * 4, np.float32)
    for name, value in (('skin', (.80, .745, .620, 1)), ('skin_normal', (.5, .5, 1, 1))):
        out[name].pixels.foreach_get(pixels)
        view = pixels.reshape(SIZE, SIZE, 4)
        view[:28, :28] = value
        view[..., 3] = 1
        out[name].pixels.foreach_set(pixels)
        out[name].filepath_raw = str(MAPS / (name + '.webp'))
        out[name].file_format = 'WEBP'
        scene.render.image_settings.file_format = 'WEBP'
        scene.render.image_settings.quality = 88
        out[name].save(quality=88)
    links = target.node_tree.links
    shader = target.node_tree.nodes['Principled BSDF']
    images = [n for n in target.node_tree.nodes if n.type == 'TEX_IMAGE']
    links.new(images[0].outputs['Color'], shader.inputs['Base Color'])
    bump = target.node_tree.nodes.new('ShaderNodeNormalMap')
    links.new(images[1].outputs['Color'], bump.inputs['Color'])
    links.new(bump.outputs[0], shader.inputs['Normal'])


def reduce(high, s):
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = 'chimera_body'
    bpy.context.collection.objects.link(low)
    bpy.context.view_layer.objects.active = low
    relax = low.modifiers.new('relax', 'SMOOTH')
    relax.factor, relax.iterations = .5, 3
    bpy.ops.object.modifier_apply(modifier=relax.name)
    p = coordinates(low.data)
    dense = (p[:, 1] > 1.85) | (np.abs(p[:, 0]) > .60)
    group = low.vertex_groups.new(name='dense')
    group.add(np.nonzero(~dense)[0].tolist(), 1, 'REPLACE')
    group.add(np.nonzero(dense)[0].tolist(), .62, 'REPLACE')
    # Relief żeber i ścięgien oddaje mapa normalnych; obrys gry chce spokojnej bryły.
    calm = smooth_values(low.data, p.copy(), 14, .5)
    keep = np.clip((p[:, 1] - 1.78) / .05, 0, 1)
    keep = np.maximum(keep, np.clip((np.abs(p[:, 0]) - .50) / .06, 0, 1))
    keep = np.maximum(keep, np.clip((.16 - p[:, 1]) / .05, 0, 1))[:, None]
    q = p * keep + calm * (1 - keep)
    low.data.vertices.foreach_set('co', np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1).ravel())
    low.data.update()
    step = low.modifiers.new('first', 'DECIMATE')
    step.ratio = 60000 / (len(low.data.polygons) * 2)
    bpy.ops.object.modifier_apply(modifier=step.name)
    step = low.modifiers.new('budget', 'DECIMATE')
    step.ratio = TRIANGLES / sum(len(f.vertices) - 2 for f in low.data.polygons)
    step.vertex_group, step.vertex_group_factor = 'dense', 1
    step.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=step.name)
    low.vertex_groups.clear()
    for name in [a.name for a in low.data.color_attributes]:
        low.data.color_attributes.remove(low.data.color_attributes[name])
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.003, area_weight=.6)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Pierwsze 28 px atlasu zajmują zęby.
    uv = low.data.uv_layers.active.data
    values = np.empty(len(uv) * 2)
    uv.foreach_get('uv', values)
    uv.foreach_set('uv', values * (1 - 32 / SIZE) + 32 / SIZE)
    names, weights = bone_weights(s.owners, coordinates(low.data))
    weights = smooth_values(low.data, weights, 5)
    order = np.argsort(-weights, 1)[:, :4]
    groups = [low.vertex_groups.new(name=n) for n in names]
    for i, row in enumerate(order):
        total = weights[i, row].sum()
        for j in row:
            if weights[i, j] / total > .015:
                groups[j].add([i], weights[i, j] / total, 'REPLACE')
    low.data.materials.clear()
    low.data.materials.append(bpy.data.materials.new('mat_chimera_skin'))
    print('[low]', len(low.data.polygons), 'tri', flush=True)
    return low


def preview(obj, path, views, size=900):
    scene = bpy.context.scene
    for other in bpy.data.objects:
        other.hide_render = other not in (obj if isinstance(obj, list) else [obj])
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = size * 2 // 3, size
    world = scene.world or bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.10, .12, .16, 1)
    for loc, power, tint in (((2, -2.4, 3.2), 150, (1, .93, .85)), ((-2.4, 1.5, 2.2), 130, (.6, .75, 1))):
        light = bpy.data.lights.new('key', 'AREA')
        light.energy, light.size, light.color = power, 1.2, tint
        lamp = bpy.data.objects.new('key', light)
        scene.collection.objects.link(lamp)
        lamp.location = loc
        lamp.rotation_euler = (Vector((0, 0, 1.2)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = 'ORTHO'
    scene.render.image_settings.file_format = 'PNG'
    for i, (target, way, span) in enumerate(views):
        way = to_blender(way).normalized()
        camera.location = to_blender(target) + way * 5
        camera.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
        camera.data.ortho_scale = span
        scene.render.filepath = f'{path}{i}.png'
        bpy.ops.render.render(write_still=True)


VIEWS = [((0, 1.92, 0), (0, 0, 1), .46), ((0, 1.07, 0), (.75, .1, .65), 2.3), ((0, 1.07, 0), (.3, .1, -1), 2.3),
         ((0, 1.92, 0), (.45, .02, 1), .46), ((.62, 1.05, 0), (.5, .4, 1), .46), ((0, 1.45, 0), (.3, .1, 1), .75)]

if __name__ == '__main__':
    import openvdb
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = sculpt()
    grid = openvdb.FloatGrid(.2)
    grid.copyFromArray(s.field)
    points, quads = grid.convertToQuads(0)
    high = mesh_from('sculpt', points * VOXEL + LO, quads.tolist())
    bpy.context.view_layer.objects.active = high
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('[high]', len(high.data.vertices), flush=True)
    folder = Path(argv[argv.index('--preview') + 1]) if '--preview' in argv else None
    if '--sculpt' in argv:
        preview(high, str(folder / 'sculpt'), VIEWS)
        raise SystemExit
    low = reduce(high, s)
    paint(high, s)
    bake(high, low)
    if folder:
        preview(low, str(folder / 'low'), VIEWS)
    bpy.data.objects.remove(high)
    for o in list(bpy.data.objects):
        if o is not low:
            bpy.data.objects.remove(o)
    low.hide_render = False
    for node in list(low.data.materials[0].node_tree.nodes):
        if node.type == 'TEX_IMAGE':
            node.image.filepath = '//../../public/assets/textures/chimera/' + node.image.name + '.webp'
            node.image.source = 'FILE'
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
