# Bryły ciała dla modeli, których pudełko jest wyraźnie szersze od siatki (stoły, fotele, wraki, kolumny).
# Użycie: python tools/arenas/run/bakeBodyShapes.py model… → dopisuje modele do _bodyShapes.json
# Wynik czyta _fitBodies.mjs. Współrzędne lokalne modelu: [x0, y0, z0, x1, y1, z1].
import json, struct, sys
from pathlib import Path
import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).with_name('_bodyShapes.json')
CELL = 0.1
SLABS = [0.05, 0.6, 1.2, 1.95, 2.6, 3.4]  # granice warstw: kostki, uda, głowa; wyżej nadproża i głowice
# Parasol ławki zaczyna się niżej niż granica warstwy, a pod nim jest sam słup.
MODEL_SLABS = {'run5_bench': [0.05, 0.6, 1.8]}
# Leżący regał: między skrajnymi półkami bryła pełna (w otwarte od góry kieszenie gracz by wpadał i nie wyszedł),
# a wystające końce to trzy kratownice wzdłuż regału.
MANUAL = {
    # Stelaż przy podłodze i zakrzywiona tkanina powyżej kółek.
    'run5_curtain': [[-1.6, 0, -0.4, 1.6, 0.3, -0.16],
                     [-1.6, 0.3, -0.31, -1.02, 2.11, 0.065],
                     [-1.02, 0.3, -0.01, -0.62, 2.11, 0.32],
                     [-0.62, 0.3, 0.12, 0.64, 2.11, 0.47],
                     [0.64, 0.3, -0.07, 1.08, 2.11, 0.27],
                     [1.08, 0.3, -0.38, 1.6, 2.11, -0.04]],
    # Rozdziel ladę, słupki i daszek. Wspólna warstwa 1,2–1,95 m skleja szyld z ladą.
    'mall_kiosk': [[-1.73, 0, -1.21, 1.73, 0.94, 1.21],
                   [-1.56, 0.94, -1.04, 1.56, 1.35, 1.04],
                   [-1.56, 1.35, -0.06, 1.56, 2.2, 0.06],
                   [-1.56, 1.8, -1.08, 1.56, 2.2, 1.13],
                   [-1.8, 2.2, -1.3, 1.8, 2.4, 1.3]],
    # Ładunek i ramy. Szczeliny między półkami są za niskie na kapsułę.
    'wh_pallet_rack': [[-1.965, 0, -0.4, 1.965, 6, 0.4]] + [
        [round(x - 0.045, 3), 0, -0.572, round(x + 0.045, 3), 6, 0.572] for x in (-1.92, 0, 1.92)
    ] + [[-2, y, -0.585, 2, round(y + 0.15, 3), 0.595] for y in (0.12, 1.47, 2.82, 4.17, 5.52)],
    'ab_rack_tall_toppled': [[-2.85, 0, -2.495, 3.6, 1.62, 2.495]] + [
        [x0, 0, z0, x1, 1.62, z1]
        for x0, x1 in ((-4.0, -2.85), (3.6, 4.0))
        for z0, z1 in ((-2.495, -2.35), (-0.1, 0.1), (2.27, 2.495))
    ],
}
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix'], float).reshape(4, 4).T
    x, y, z, w = node.get('rotation', [0, 0, 0, 1])
    m = np.eye(4)
    m[:3, :3] = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]) * np.array(node.get('scale', [1, 1, 1]))
    m[:3, 3] = node.get('translation', [0, 0, 0])
    return m


def triangles(model):
    base = ROOT / 'public/assets/models'
    path = base / 'city' / f'{model}.glb'
    raw = (path if path.exists() else base / f'{model}.glb').read_bytes()
    size = struct.unpack('<I', raw[12:16])[0]
    doc, blob = json.loads(raw[20:20 + size]), raw[28 + size:]

    def read(index):
        a = doc['accessors'][index]
        view, dtype, n = doc['bufferViews'][a['bufferView']], np.dtype(TYPES[a['componentType']]), WIDTH[a['type']]
        at, stride = view.get('byteOffset', 0) + a.get('byteOffset', 0), view.get('byteStride')
        if stride and stride != dtype.itemsize * n:
            return np.stack([np.frombuffer(blob, dtype, n, at + stride * k) for k in range(a['count'])])
        return np.frombuffer(blob, dtype, a['count'] * n, at).reshape(a['count'], n)

    out = []

    def walk(index, parent):
        node = doc['nodes'][index]
        m = parent @ matrix(node)
        if 'mesh' in node:
            for p in doc['meshes'][node['mesh']]['primitives']:
                if p.get('mode', 4) != 4:
                    continue
                v = read(p['attributes']['POSITION']).astype(float) @ m[:3, :3].T + m[:3, 3]
                i = read(p['indices']).ravel() if 'indices' in p else np.arange(len(v))
                out.append(v[i[:len(i) // 3 * 3].astype(int)].reshape(-1, 3, 3))
        for child in node.get('children', []):
            walk(child, m)

    for root in doc['scenes'][doc.get('scene', 0)]['nodes']:
        walk(root, np.eye(4))
    return np.concatenate(out)


def sample(tri, step=0.05):
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    longest = np.max([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - a, axis=1), np.linalg.norm(c - b, axis=1)], axis=0)
    count = np.clip(np.ceil(longest / step).astype(int), 1, 300)
    out = []
    for k in np.unique(count):
        s = count == k
        u, v = np.meshgrid(np.arange(k + 1) / k, np.arange(k + 1) / k)
        keep = u + v <= 1 + 1e-9
        u, v = u[keep], v[keep]
        p = a[s][:, None] + u[None, :, None] * (b[s] - a[s])[:, None] + v[None, :, None] * (c[s] - a[s])[:, None]
        out.append(p.reshape(-1, 3))
    return np.concatenate(out)


def best(gain):
    """Prostokąt o największej sumie `gain` (Kadane po wierszach)."""
    score, found = 0, None
    n = len(gain)
    for i in range(n):
        row = np.zeros(gain.shape[1])
        for j in range(i, n):
            row += gain[j]
            total = start = 0
            for k, v in enumerate(row):
                if total <= 0:
                    total, start = 0, k
                total += v
                if total > score:
                    score, found = total, (i, j, start, k)
    return score, found


def rectangles(points, limit):
    """Zachłanne pokrycie rzutu prostokątami; puste pole kosztuje, więc bryła nie wystaje poza siatkę.
    Tylko osiowe: nawigacja wrogów bierze z brył obróconych wokół Y ich obwiednię."""
    lo = np.floor(points[:, [0, 2]].min(0) / CELL) - 1
    idx = (np.floor(points[:, [0, 2]] / CELL) - lo).astype(int)
    grid = np.zeros(idx.max(0) + 2, bool)
    grid[idx[:, 0], idx[:, 1]] = True
    # Szpary do 0,6 m (nogi stołu, szczeble) i puste wnętrza są pełne: kapsuła i tak się tam nie mieści.
    pad = ndimage.binary_closing(np.pad(grid, 4), np.ones((3, 3)), iterations=3)
    grid = ndimage.binary_fill_holes(pad)[4:-4, 4:-4] | grid
    left = np.where(grid, 1.0, -1.5)
    out = []
    for _ in range(limit):
        score, found = best(left)
        if found is None or score < max(4, 0.03 * grid.sum()):
            break
        a, b, c, d = found
        out.append([(a + lo[0]) * CELL, (c + lo[1]) * CELL, (b + 1 + lo[0]) * CELL, (d + 1 + lo[1]) * CELL])
        left[a:b + 1, c:d + 1][grid[a:b + 1, c:d + 1]] = 0
    return out


def within(points, box):
    return (points[:, 0] >= box[0]) & (points[:, 0] <= box[2]) & (points[:, 2] >= box[1]) & (points[:, 2] <= box[3])


def bake(model):
    slabs = MODEL_SLABS.get(model, SLABS)
    points = sample(triangles(model))
    bottom = points[:, 1].min()
    points = points - [0, bottom, 0]
    top = points[:, 1].max()
    edges = [e for e in slabs if e < top - 0.05] + [top + 1e-6]
    layers = []
    for y0, y1 in zip(edges, edges[1:]):
        inside = points[(points[:, 1] >= y0) & (points[:, 1] <= y1)]
        if len(inside):
            layers.append((y0, y1, inside))
    # Warstwy o prawie tym samym rzucie są jedną bryłą.
    merged = []
    for y0, y1, inside in layers:
        extent = np.concatenate([inside.min(0)[[0, 2]], inside.max(0)[[0, 2]]])
        if merged and np.abs(merged[-1][3] - extent).max() < 0.2 and y0 < 1.9:
            last = merged[-1]
            merged[-1] = (last[0], y1, np.concatenate([last[2], inside]), last[3])
        else:
            merged.append((y0, y1, inside, extent))
    boxes = []
    for y0, y1, inside, _ in merged:
        for box in rectangles(inside, 5):
            part = inside[within(inside, box)]
            if not len(part):
                continue
            # Bryła kończy się na siatce, nie na brzegu komórki.
            x0, x1 = max(box[0], part[:, 0].min()), min(box[2], part[:, 0].max())
            z0, z1 = max(box[1], part[:, 2].min()), min(box[3], part[:, 2].max())
            low = 0 if y0 <= slabs[0] else y0 if y0 < 1.7 else part[:, 1].min()
            if x1 - x0 < 0.08 or z1 - z0 < 0.08:
                x0, x1, z0, z1 = x0 - 0.04, x1 + 0.04, z0 - 0.04, z1 + 0.04
            boxes.append([round(float(v), 3) for v in (x0, low, z0, x1, part[:, 1].max(), z1)])
    if model == 'res_grand_piano_holo':
        # Wklęsłość prawego boku skrzydła, według przekrojów siatki co 20 cm.
        boxes = [b for b in boxes if b[1] != 0.6]
        boxes.extend([[-1.1, 0.6, -1.2, 0.46, 1.2, 0.895],
                      [0.46, 0.6, -1, 0.72, 1.2, 0.895],
                      [0.72, 0.6, -0.8, 0.91, 1.2, 0.895],
                      [0.91, 0.6, -0.55, 1.1, 1.2, 0.895]])
    return boxes


if __name__ == '__main__':
    data = json.loads(OUT.read_text('utf8')) if OUT.exists() else {}
    for name in sys.argv[1:]:
        data[name] = MANUAL.get(name) or bake(name)
        print(name, len(data[name]), flush=True)
    lines = ',\n'.join(f'  {json.dumps(k)}: {json.dumps(data[k])}' for k in sorted(data))
    OUT.write_text('{\n' + lines + '\n}\n', 'utf8', newline='\n')
