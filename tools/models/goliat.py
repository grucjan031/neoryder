"""Model bossa GOLIAT (boss3): public/assets/models/enemy_goliat.glb.

python tools/models/goliat.py [voxel_m] [plik.glb]   # rzadsza siatka dla klonów: 0.09 tools/models/goliatLow.glb

Ciało to gładka suma brył (mięśni) zapisana jako funkcja odległości i zamieniona na siatkę (surface
nets). Każda bryła należy do kości, więc te same odległości dają wagi skóry. Implanty i kajdany to
zwykłe bryły przypięte sztywno do jednej kości. Przód +Z, lewa strona postaci +X, stopy na y = 0.
Kości w pozie wyjściowej mają zerowy obrót: widok (`mutantView.ts`) obraca je wokół osi świata.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np

OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "public/assets/models/enemy_goliat.glb"
VOXEL = float(sys.argv[1]) if len(sys.argv) > 1 else 0.036

BONES = {
    "hips": (None, (0, 1.6, 0)),
    "spine": ("hips", (0, 1.85, 0.0)),
    "chest": ("spine", (0, 2.2, 0.02)),
    "head": ("chest", (0, 2.98, 0.34)),
    "jaw": ("head", (0, 3.1, 0.46)),
}
for s, n in ((1, "L"), (-1, "R")):
    BONES[f"arm{n}"] = ("chest", (s * 0.98, 2.82, 0.06))
    BONES[f"fore{n}"] = (f"arm{n}", (s * 1.4, 2.0, 0.02))
    BONES[f"hand{n}"] = (f"fore{n}", (s * 1.6, 1.14, 0.2))
    BONES[f"leg{n}"] = ("hips", (s * 0.4, 1.5, 0))
    BONES[f"shin{n}"] = (f"leg{n}", (s * 0.54, 0.84, 0.1))
    BONES[f"foot{n}"] = (f"shin{n}", (s * 0.58, 0.17, -0.04))
NAMES = list(BONES)

BLEND = 0.3  # ostrość styków mięśni: mniej = głębsze bruzdy
PRIMS = []  # (kość, funkcja odległości, promień wygładzenia)


def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Z @ Y @ X


def ell(bone, c, r, k=0.09, **angles):
    c, r, m = np.array(c, float), np.array(r, float), rot(**angles)

    def f(p):
        q = (p - c) @ m
        a = np.linalg.norm(q / r, axis=-1)
        b = np.linalg.norm(q / (r * r), axis=-1)
        return a * (a - 1) / np.maximum(b, 1e-6)

    PRIMS.append((bone, f, k))


def cone(bone, a, b, ra, rb, k=0.09):
    a, b = np.array(a, float), np.array(b, float)

    def f(p):
        d = b - a
        t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
        return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)

    PRIMS.append((bone, f, k))


def mirror(fn):
    for s, n in ((1, "L"), (-1, "R")):
        fn(s, n)


# --- tułów
ell("hips", (0, 1.58, -0.02), (0.56, 0.32, 0.4))
ell("spine", (0, 1.93, 0.04), (0.47, 0.42, 0.36))
ell("chest", (0, 2.46, 0.0), (0.82, 0.62, 0.54))
ell("chest", (0, 2.84, -0.2), (0.78, 0.42, 0.46), 0.12)
for i, y in enumerate((1.76, 1.95, 2.13)):
    for s in (1, -1):
        ell("spine" if i < 2 else "chest", (s * 0.13, y, 0.36 + i * 0.03), (0.125, 0.095, 0.09), 0.025)


def torso(s, n):
    ell("chest", (s * 0.37, 2.58, 0.42), (0.4, 0.27, 0.2), 0.045, rz=s * 0.16, ry=s * 0.28)
    ell("chest", (s * 0.64, 2.24, -0.08), (0.27, 0.52, 0.34), 0.07, rz=s * -0.2)
    ell("spine", (s * 0.37, 1.9, 0.18), (0.14, 0.3, 0.2), 0.05, rz=s * 0.12)
    for j in range(3):
        ell("chest", (s * (0.62 - j * 0.04), 2.28 - j * 0.14, 0.33 - j * 0.02), (0.15, 0.055, 0.1), 0.03, rz=s * 0.5)
    cone("chest", (s * 0.14, 3.1, 0.16), (s * 0.86, 2.98, 0.0), 0.2, 0.26, 0.1)
    # ramię
    ell(f"arm{n}", (s * 1.06, 2.84, 0.05), (0.41, 0.41, 0.43), 0.05, rz=s * -0.35)
    cone(f"arm{n}", (s * 1.08, 2.7, 0.05), (s * 1.4, 2.04, 0.02), 0.28, 0.21, 0.07)
    ell(f"arm{n}", (s * 1.24, 2.38, 0.2), (0.2, 0.32, 0.18), 0.035, rz=s * 0.42)
    ell(f"arm{n}", (s * 1.3, 2.38, -0.16), (0.21, 0.36, 0.19), 0.04, rz=s * 0.42)
    # przedramię i pięść, celowo za duże
    cone(f"fore{n}", (s * 1.4, 2.02, 0.02), (s * 1.6, 1.16, 0.2), 0.23, 0.21, 0.07)
    ell(f"fore{n}", (s * 1.51, 1.76, 0.02), (0.27, 0.36, 0.27), 0.05, rz=s * 0.22, rx=-0.15)
    ell(f"fore{n}", (s * 1.37, 1.72, 0.17), (0.17, 0.33, 0.17), 0.035, rz=s * 0.22, rx=-0.2)
    ell(f"hand{n}", (s * 1.61, 0.96, 0.24), (0.2, 0.23, 0.25), 0.06)
    for j, z in enumerate((0.42, 0.3, 0.18, 0.07)):
        cone(f"hand{n}", (s * 1.68, 0.86, z), (s * 1.64, 0.68, z + 0.01), 0.085, 0.08, 0.018)
        cone(f"hand{n}", (s * 1.62, 0.67, z + 0.01), (s * 1.48, 0.74, z), 0.08, 0.07, 0.018)
    cone(f"hand{n}", (s * 1.5, 1.0, 0.42), (s * 1.46, 0.8, 0.46), 0.085, 0.07, 0.025)


mirror(torso)


# --- nogi
def leg(s, n):
    ell("hips", (s * 0.3, 1.5, -0.22), (0.3, 0.28, 0.26), 0.06)
    cone(f"leg{n}", (s * 0.38, 1.46, 0), (s * 0.54, 0.86, 0.1), 0.37, 0.22, 0.08)
    ell(f"leg{n}", (s * 0.4, 1.22, 0.2), (0.2, 0.36, 0.19), 0.04, rz=s * 0.2)
    ell(f"leg{n}", (s * 0.6, 1.2, 0.1), (0.17, 0.36, 0.22), 0.04, rz=s * 0.15)
    ell(f"leg{n}", (s * 0.5, 1.16, -0.18), (0.22, 0.36, 0.17), 0.05, rz=s * 0.15)
    ell(f"shin{n}", (s * 0.54, 0.86, 0.2), (0.13, 0.13, 0.1), 0.04)
    cone(f"shin{n}", (s * 0.54, 0.84, 0.08), (s * 0.58, 0.2, -0.04), 0.2, 0.14, 0.07)
    ell(f"shin{n}", (s * 0.6, 0.6, -0.1), (0.18, 0.28, 0.19), 0.05)
    ell(f"foot{n}", (s * 0.59, 0.13, 0.08), (0.2, 0.14, 0.34), 0.06)
    for j, x in enumerate((-0.14, -0.04, 0.06, 0.15)):
        r = 0.085 if j == 0 else 0.068
        cone(f"foot{n}", (s * (0.6 + x), 0.1, 0.32), (s * (0.61 + x * 1.15), 0.07, 0.5 - abs(x) * 0.2), r, r, 0.02)


mirror(leg)

# --- głowa: mała, wysunięta do przodu, ciężka żuchwa
cone("head", (0, 2.88, 0.14), (0, 3.08, 0.42), 0.33, 0.24, 0.1)
ell("head", (0, 3.3, 0.48), (0.2, 0.23, 0.24), 0.05)
ell("head", (0, 3.35, 0.67), (0.19, 0.055, 0.07), 0.03)
ell("head", (0, 3.25, 0.71), (0.05, 0.075, 0.05), 0.03)
for s in (1, -1):
    ell("head", (s * 0.13, 3.21, 0.62), (0.07, 0.055, 0.07), 0.03)
    ell("head", (s * 0.205, 3.27, 0.46), (0.03, 0.07, 0.05), 0.02)
    ell("jaw", (s * 0.14, 3.07, 0.52), (0.08, 0.11, 0.13), 0.04)
ell("jaw", (0, 3.04, 0.62), (0.17, 0.085, 0.14), 0.035)

CARVE = [  # (środek, promienie, wygładzenie): oczodoły, usta, pępek
    ((0.085, 3.29, 0.735), (0.052, 0.03, 0.055), 0.015),
    ((-0.085, 3.29, 0.735), (0.052, 0.03, 0.055), 0.015),
    ((0, 3.13, 0.755), (0.13, 0.02, 0.075), 0.012),
]


def evaluate(p, parts=False):
    total = None
    each = []
    for bone, f, k in PRIMS:
        k = k * BLEND
        d = f(p)
        if parts:
            each.append(d)
        if total is None:
            total = d
            continue
        h = np.maximum(k * 4 - np.abs(total - d), 0) / (k * 4)
        total = np.minimum(total, d) - h * h * k
    for c, r, k in CARVE:
        r = np.array(r)
        q = (p - np.array(c)) / r
        a = np.linalg.norm(q, axis=-1)
        d = -(a - 1) * r.min()
        h = np.maximum(k * 4 - np.abs(total - d), 0) / (k * 4)
        total = np.maximum(total, d) + h * h * k
    # drobne guzy i nierówności skóry
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    total = total + 0.006 * np.sin(x * 23 + np.sin(y * 17)) * np.sin(y * 21 + z * 9) * np.sin(z * 19)
    return (total, np.stack(each, -1)) if parts else total


def grid(fn, lo, hi, step):
    axes = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    out = np.empty([len(a) for a in axes], np.float32)
    for i in range(0, len(axes[0]), 8):
        g = np.stack(np.meshgrid(axes[0][i : i + 8], axes[1], axes[2], indexing="ij"), -1)
        out[i : i + 8] = fn(g)
    return axes, out


def surface_nets(fn, lo, hi, step):
    axes, v = grid(fn, lo, hi, step)
    inside = v < 0
    n = np.array(v.shape)
    corners = np.array([[i, j, k] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    cell = np.zeros(n - 1, int)
    for c in corners:
        cell += inside[c[0] : n[0] - 1 + c[0], c[1] : n[1] - 1 + c[1], c[2] : n[2] - 1 + c[2]]
    idx = np.argwhere((cell > 0) & (cell < 8))
    index = -np.ones(n - 1, int)
    index[tuple(idx.T)] = np.arange(len(idx))
    acc, cnt = np.zeros((len(idx), 3)), np.zeros(len(idx))
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(corners[a] - corners[b]).sum() != 1:
                continue
            va, vb = v[tuple((idx + corners[a]).T)], v[tuple((idx + corners[b]).T)]
            m = (va < 0) != (vb < 0)
            t = np.where(m, va / np.where(m, va - vb, 1), 0)
            acc += np.where(m[:, None], corners[a] + t[:, None] * (corners[b] - corners[a]), 0)
            cnt += m
    pos = np.array([a[0] for a in axes]) + (idx + acc / cnt[:, None]) * step
    tris = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[ax], s1[ax] = slice(0, -1), slice(1, None)
        e = np.argwhere(inside[tuple(s0)] != inside[tuple(s1)])
        e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < n[u] - 1) & (e[:, w] < n[w] - 1)]
        du, dw = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        q = [index[tuple((e - a * du - b * dw).T)] for a, b in ((1, 1), (0, 1), (0, 0), (1, 0))]
        flip = ~inside[tuple(e.T)]
        a, b, c, d = q
        quad = np.where(flip[:, None], np.stack([a, d, c, b], 1), np.stack([a, b, c, d], 1))
        tris += [quad[:, [0, 1, 2]], quad[:, [0, 2, 3]]]
    return pos, np.concatenate(tris)


def gradient(fn, p, h=0.012):
    g = np.stack([fn(p + np.eye(3)[i] * h) - fn(p - np.eye(3)[i] * h) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def skin_weights(p):
    _, each = evaluate(p, True)
    w = np.zeros((len(p), len(NAMES)))
    near = each.min(-1, keepdims=True)
    for i, (bone, _, _) in enumerate(PRIMS):
        b = NAMES.index(bone)
        w[:, b] = np.maximum(w[:, b], np.exp(-(each[:, i] - near[:, 0]) / 0.055))
    top = np.argsort(-w, 1)[:, :4]
    tw = np.take_along_axis(w, top, 1)
    return top, tw / tw.sum(1, keepdims=True)


MESHES = {}  # materiał → listy (pozycje, normalne, uv, kolor, kości, wagi)


def emit(material, pos, nrm, uv, col, bones, weights):
    MESHES.setdefault(material, []).append((pos, nrm, uv, col, bones, weights))


def soup(material, pos, tri, nrm, col, bones, weights, scale):
    """Trójkąty z UV rzutowanym wzdłuż dominującej osi normalnej."""
    face = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    ax = np.abs(face).argmax(1).repeat(3)
    v = tri.reshape(-1)
    p = pos[v]
    uv = np.where((ax == 0)[:, None], p[:, [2, 1]], np.where((ax == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]]))
    emit(material, p, nrm[v], uv * scale, col[v], bones[v], weights[v])


def body():
    lo, hi = (-2.05, -0.06, -0.85), (2.05, 3.65, 1.05)
    pos, tri = surface_nets(evaluate, lo, hi, VOXEL)
    nrm = gradient(evaluate, pos)
    pos = pos - nrm * evaluate(pos)[:, None]
    pos[:, 1] = np.maximum(pos[:, 1], 0)
    ao = np.clip(evaluate(pos + nrm * 0.16) / 0.16, 0, 1) * 0.5 + np.clip(evaluate(pos + nrm * 0.05) / 0.05, 0, 1) * 0.5
    shade = 0.2 + 0.8 * ao**1.5
    col = np.repeat(shade[:, None], 3, 1)
    bones, weights = skin_weights(pos)
    x, y, z = pos.T
    jag = 0.07 * np.sin(np.arctan2(z, np.abs(x) - 0.5) * 5) + 0.04 * np.sin(x * 31 + z * 17)
    cloth = (np.abs(x) < 0.98) & (y > 0.78 + jag) & (y < 1.72 + 0.05 * np.sin(x * 9))
    arm = np.abs(x) > 1.02
    burnt = (arm & (y < 1.86 + 0.16 * np.sin(x * 13 + z * 21) + 0.1 * np.sin(z * 11 + y * 5))) | (
        (z < -0.34 + 0.05 * np.sin(y * 13)) & (y > 2.15) & (np.abs(x) < 0.34 + 0.09 * np.sin(y * 15))
    )
    zone = np.where(cloth, 1, np.where(burnt, 2, 0))
    tz = np.sort(zone[tri], 1)[:, 1]
    for i, (mat, scale) in enumerate((("skin", 0.62), ("cloth", 1.1), ("burnt", 0.9))):
        part = tri[tz == i]
        p = pos + nrm * (0.03 if mat == "cloth" else 0)
        soup(mat, p, part, nrm, col, bones, weights, scale)


def rigid(material, bone, tri_pos, scale=1.0):
    """Sztywna bryła: trójkąty (n, 3, 3) z płaskimi normalnymi."""
    t = np.array(tri_pos, float)
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    count = len(t) * 3
    b = np.zeros((count, 4), int)
    b[:, 0] = NAMES.index(bone)
    w = np.zeros((count, 4))
    w[:, 0] = 1
    soup(material, t.reshape(-1, 3), np.arange(count).reshape(-1, 3), n.repeat(3, 0), np.ones((count, 3)), b, w, scale)


def lathe(profile, seg=18):
    """Bryła obrotowa wokół Y z profilu (promień, y) od dołu do góry, licem na zewnątrz."""
    a = np.linspace(0, 2 * np.pi, seg + 1)
    ring = [np.stack([np.sin(a) * r, np.full_like(a, y), np.cos(a) * r], 1) for r, y in profile]
    out = []
    for lo, hi in zip(ring, ring[1:]):
        for i in range(seg):
            out += [(lo[i], lo[i + 1], hi[i + 1]), (lo[i], hi[i + 1], hi[i])]
    return np.array(out)


def boxes(w, h, d):
    c = np.array([[x, y, z] for x in (-w / 2, w / 2) for y in (-h / 2, h / 2) for z in (-d / 2, d / 2)])
    q = [(4, 6, 7, 5), (0, 1, 3, 2), (2, 3, 7, 6), (0, 4, 5, 1), (1, 5, 7, 3), (0, 2, 6, 4)]
    return np.array([[c[f[i]] for i in t] for f in q for t in ((0, 1, 2), (0, 2, 3))])


def place(t, at, **angles):
    return t @ rot(**angles).T + np.array(at, float)


def align(a, b):
    """Obrót osi Y na kierunek a→b i środek odcinka."""
    d = np.array(b, float) - np.array(a, float)
    y = d / np.linalg.norm(d)
    x = np.cross(y, [0, 0, 1.0])
    x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0, 0])
    return np.stack([x, y, np.cross(x, y)], 1)


def tube(material, bone, points, r, seg=8):
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        l = np.linalg.norm(b - a)
        rigid(material, bone, lathe([(0, -r * 0.4), (r, 0), (r, l), (0, l + r * 0.4)], seg) @ align(a, b).T + a)


def cuff(material, bone, a, b, r, h, seg=20):
    m = align(a, b)
    mid = (np.array(a, float) + np.array(b, float)) / 2
    prof = [(r - 0.05, -h / 2), (r, -h / 2), (r + 0.025, -h / 2 + 0.03), (r + 0.025, h / 2 - 0.03), (r, h / 2), (r - 0.05, h / 2)]
    rigid(material, bone, lathe(prof, seg) @ m.T + mid)
    return m, mid


def implants():
    for s, n in ((1, "L"), (-1, "R")):
        e, w = BONES[f"fore{n}"][1], BONES[f"hand{n}"][1]
        a = np.array(e) + (np.array(w) - e) * 0.84
        b = np.array(e) + (np.array(w) - e) * 1.02
        m, mid = cuff("metal", f"fore{n}", a, b, 0.29, 0.24)
        for ang in range(4):
            off = m @ np.array([np.sin(ang * np.pi / 2 + 0.4) * 0.32, 0, np.cos(ang * np.pi / 2 + 0.4) * 0.32])
            rigid("metal", f"fore{n}", place(boxes(0.1, 0.14, 0.1), mid + off))
            rigid("hot", f"fore{n}", place(boxes(0.04, 0.06, 0.04), mid + off * 1.17))
        # zerwany łańcuch przy lewej ręce, krótszy przy prawej
        for i in range(5 if s > 0 else 2):
            c = mid + np.array([s * 0.36, -0.02 - i * 0.12, -0.02])
            rigid("metal", f"fore{n}", place(lathe([(0.03, -0.015), (0.062, -0.015), (0.062, 0.015), (0.03, 0.015), (0.03, -0.015)], 10), c, rx=np.pi / 2, ry=(i % 2) * np.pi / 2))
        k, f = BONES[f"shin{n}"][1], BONES[f"foot{n}"][1]
        a, b = (np.array(k) + (np.array(f) - k) * t for t in (0.72, 0.94))
        cuff("metal", f"shin{n}", a, b, 0.23, 0.16)
        # kolce-elektrody na barku
        for j in range(3):
            c = np.array([s * (0.92 + j * 0.15), 3.19 - j * 0.075, -0.05 - j * 0.03])
            rigid("metal", f"arm{n}", place(lathe([(0.075, -0.05), (0.075, 0.05), (0.045, 0.07), (0.035, 0.24), (0, 0.27)], 10), c, rz=s * (-0.25 - j * 0.25), rx=-0.3))
            rigid("hot", f"arm{n}", place(lathe([(0.05, 0.1), (0.052, 0.13), (0.048, 0.16)], 10), c, rz=s * (-0.25 - j * 0.25), rx=-0.3))
    # obroża
    rigid("metal", "chest", place(lathe([(0.36, -0.08), (0.43, -0.08), (0.46, 0), (0.43, 0.08), (0.36, 0.08), (0.36, -0.08)], 22), (0, 3.0, 0.3), rx=0.75))
    rigid("hot", "chest", place(boxes(0.18, 0.06, 0.05), (0, 2.69, 0.64), rx=0.75))
    # kręgosłup z gniazdami i dwa zbiorniki z surowicą
    for i in range(6):
        y = 2.02 + i * 0.2
        z = -0.42 - 0.23 * np.sin(min(1, i / 4.5) * np.pi * 0.6)
        rigid("metal", "spine" if i == 0 else "chest", place(boxes(0.22, 0.13, 0.16), (0, y, z), rx=-0.25 + i * 0.12))
        rigid("hot", "spine" if i == 0 else "chest", place(boxes(0.08, 0.06, 0.03), (0, y, z - 0.085), rx=-0.25 + i * 0.12))
    for s in (1, -1):
        base = (s * 0.36, 2.66, -0.74)
        rigid("metal", "chest", place(lathe([(0, -0.36), (0.13, -0.36), (0.15, -0.3), (0.15, -0.22), (0.12, -0.2)], 14), base, rx=0.12, rz=s * -0.14))
        rigid("serum", "chest", place(lathe([(0.12, -0.2), (0.12, 0.2)], 14), base, rx=0.12, rz=s * -0.14))
        rigid("metal", "chest", place(lathe([(0.12, 0.2), (0.15, 0.22), (0.15, 0.3), (0.06, 0.36), (0, 0.36)], 14), base, rx=0.12, rz=s * -0.14))
        rigid("metal", "chest", place(boxes(0.16, 0.5, 0.16), (s * 0.35, 2.66, -0.6), rx=0.12, rz=s * -0.14))
        tube("rubber", "chest", [(s * 0.4, 3.0, -0.7), (s * 0.44, 3.18, -0.55), (s * 0.4, 3.24, -0.3), (s * 0.28, 3.14, -0.02)], 0.045)
        tube("rubber", "chest", [(s * 0.3, 2.3, -0.76), (s * 0.5, 2.12, -0.62), (s * 0.66, 2.1, -0.3), (s * 0.7, 2.16, 0.0)], 0.04)
    # płyta na prawym barku przykręcona do kości, numer obiektu jako pasy
    shell = []
    for i in range(6):
        for j in range(5):
            def q(u, v):
                th, ph = -1.15 + 2.3 * u / 6, 0.1 + 1.05 * v / 5
                return np.array([-1.08 - 0.5 * np.sin(ph) * np.cos(th), 2.84 + 0.5 * np.cos(ph), 0.05 + 0.5 * np.sin(ph) * np.sin(th)])
            a, b, c, d = q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)
            shell += [(a, b, c), (a, c, d), (a, c, b), (a, d, c)]
    rigid("plate", "armR", shell)
    # oczy i zęby
    for s in (1, -1):
        rigid("eye", "head", place(lathe([(0, -0.024), (0.024, -0.012), (0.024, 0.012), (0, 0.024)], 10), (s * 0.083, 3.288, 0.7)))
    for i in range(7):
        x = (i - 3) * 0.032
        z = 0.742 - abs(x) * 0.45
        big = 0.065 if abs(i - 3) == 2 else 0.035
        rigid("tooth", "jaw", place(lathe([(0.017, 0), (0.014, big * 0.6), (0, big)], 6), (x, 3.095, z)))
        rigid("tooth", "head", place(lathe([(0, -0.035), (0.013, -0.015), (0.016, 0.0)], 6), (x, 3.158, z)))


def write():
    names = NAMES
    nodes = [{"name": n, "translation": [float(a - b) for a, b in zip(BONES[n][1], BONES[BONES[n][0]][1] if BONES[n][0] else (0, 0, 0))]} for n in names]
    for n in names:
        kids = [i for i, m in enumerate(names) if BONES[m][0] == n]
        if kids:
            nodes[names.index(n)]["children"] = kids
    blob, views, accs = bytearray(), [], []

    def acc(a, kind, ctype, target=34962, norm=False):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, **({"target": target} if target else {})})
        blob.extend(a.tobytes())
        e = {"bufferView": len(views) - 1, "componentType": ctype, "count": len(a), "type": kind}
        if norm:
            e["normalized"] = True
        if kind == "VEC3" and ctype == 5126:
            e["min"], e["max"] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(e)
        return len(accs) - 1

    inv = np.tile(np.eye(4, dtype=np.float32), (len(names), 1, 1))
    for i, n in enumerate(names):
        inv[i, 3, :3] = -np.array(BONES[n][1])
    ibm = acc(inv.reshape(-1, 16), "MAT4", 5126, None)
    prims, mats = [], []
    for mat, chunks in MESHES.items():
        p, n, uv, c, b, w = (np.concatenate([x[i] for x in chunks]) for i in range(6))
        wq = np.round(w * 255).astype(int)
        wq[:, 0] += 255 - wq.sum(1)
        rows = np.concatenate([np.round(p, 4), np.round(n, 2), np.round(uv, 4), np.round(c, 2), b, wq], 1).astype(np.float32)
        uniq, index = np.unique(rows, axis=0, return_inverse=True)
        index = index.reshape(-1)
        at = {
            "POSITION": acc(uniq[:, 0:3].copy(), "VEC3", 5126),
            "NORMAL": acc(uniq[:, 3:6].copy(), "VEC3", 5126),
            "TEXCOORD_0": acc(uniq[:, 6:8].copy(), "VEC2", 5126),
            "COLOR_0": acc(np.concatenate([np.round(uniq[:, 8:11] * 255), np.full((len(uniq), 1), 255)], 1).astype(np.uint8), "VEC4", 5121, norm=True),
            "JOINTS_0": acc(uniq[:, 11:15].astype(np.uint8), "VEC4", 5121),
            "WEIGHTS_0": acc(uniq[:, 15:19].astype(np.uint8), "VEC4", 5121, norm=True),
        }
        prims.append({"attributes": at, "indices": acc(index.astype(np.uint32), "SCALAR", 5125, 34963), "material": len(mats)})
        mats.append({"name": mat})
        print(f"{mat}: {len(index) // 3} tri, {len(uniq)} v")
    nodes.append({"name": "goliat", "mesh": 0, "skin": 0})
    doc = {
        "asset": {"version": "2.0", "generator": "tools/models/goliat.py"},
        "scene": 0,
        "scenes": [{"nodes": [0, len(nodes) - 1]}],
        "nodes": nodes,
        "meshes": [{"primitives": prims}],
        "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": ibm, "skeleton": 0}],
        "materials": mats,
        "accessors": accs,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    blob.extend(b"\0" * (-len(blob) % 4))
    OUT.write_bytes(
        struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(blob))
        + struct.pack("<II", len(js), 0x4E4F534A) + js
        + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    )
    print(OUT.name, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    body()
    implants()
    write()
