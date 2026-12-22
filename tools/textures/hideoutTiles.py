"""Posadzki sal kryjówki, każda inna i bez szwu (własne, proceduralne), 1024x1024.

python tools/textures/hideoutTiles.py
kz_clinic_mosaic: sześciokąty z kwiatami, spękane i łatane; kz_bar_parquet: jodełka z ław wagonów;
kz_memorial_fans: wachlarze z kamiennej kostki; kz_pump_plate: malowana blacha ryflowana na wkrętach;
kz_forge_blocks: drewniana kostka zajezdni.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TEXTURES = Path(__file__).resolve().parents[2] / "public/assets/textures"
S, AA, COLS, ROWS = 1024, 3, 16, 18
rng = np.random.default_rng(112)
CREAM, MINT, GREEN, NAVY = (196, 188, 160), (112, 158, 134), (38, 78, 66), (44, 50, 84)
ODD = [(200, 142, 52), (92, 78, 150), (62, 88, 158), (148, 108, 78)]


def noise(cell):
    """Szum powtarzalny na brzegach kafla."""
    n = S // cell
    g = np.pad(rng.random((n, n)), 2, mode="wrap")
    img = Image.fromarray((g * 255).astype("uint8")).resize(((n + 4) * cell,) * 2, Image.BICUBIC)
    return np.asarray(img)[2 * cell:2 * cell + S, 2 * cell:2 * cell + S] / 255


def role(c, r):
    """Środek kwiatu, płatek albo tło, w przesuniętym układzie rzędów."""
    for cc, cr in ((0, 0), (4, 3)):
        dr = (r - cr + 3) % 6 - 3
        x = c + 0.5 * (r % 2) - cc - 0.5 * (cr % 2)
        dx = (x + 4) % 8 - 4
        d = abs(dx) + abs(dr) * 0.5 if abs(dr) <= 1 else 9
        if d < 0.3:
            return "core"
        if d <= 1.05 and (abs(dr) == 0 or abs(abs(dx) - 0.5) < 0.1):
            return "petal"
    return "field"


def clinic():
    """16 kolumn i 18 rzędów sześciokątów, kwiat co 8 kolumn i 6 rzędów."""
    big = S * AA
    w, h = big / COLS, big / ROWS
    color = Image.new("RGB", (big, big), (52, 52, 58))
    d = ImageDraw.Draw(color)
    for r in range(ROWS):
        for c in range(COLS):
            kind, roll = role(c, r), rng.random()
            base = {"core": GREEN, "petal": MINT, "field": CREAM}[kind]
            if kind == "field" and roll < 0.045:
                base = ODD[int(rng.integers(len(ODD)))]
            missing = kind == "field" and 0.045 <= roll < 0.075
            tone = 0.9 + 0.16 * rng.random()
            fill = tuple(int(min(255, v * tone)) for v in base)
            cx, cy = (c + 0.5 + 0.5 * (r % 2)) * w, (r + 0.5) * h
            jog = rng.uniform(-1, 1, 2) * AA * 0.9
            split = rng.random() < 0.13
            crack = rng.uniform(0, np.pi)
            for ox in (-big, 0, big):
                for oy in (-big, 0, big):
                    if not (-w < cx + ox < big + w and -h < cy + oy < big + h):
                        continue
                    x, y = cx + ox + jog[0], cy + oy + jog[1]

                    def hexa(k):
                        return [(x + np.sin(a) * w * 0.5774 * k, y - np.cos(a) * h * 0.6667 * k) for a in np.arange(6) * np.pi / 3]

                    if missing:
                        d.polygon(hexa(0.93), fill=(70, 70, 76))
                        for _ in range(3):
                            a, q = rng.uniform(0, 6.28), rng.uniform(0.1, 0.5) * w * 0.5
                            d.ellipse([x + np.cos(a) * q - 7, y + np.sin(a) * q - 6, x + np.cos(a) * q + 7, y + np.sin(a) * q + 6], fill=(88, 88, 92))
                        continue
                    d.polygon(hexa(0.95), fill=(24, 25, 34))
                    d.polygon(hexa(0.88), fill=fill)
                    light = tuple(min(255, int(v * 1.13)) for v in fill)
                    p = hexa(0.8)
                    d.line([p[4], p[5], p[0]], fill=light, width=AA * 2)
                    if split:
                        q = w * 0.5
                        a = (x - np.cos(crack) * q, y - np.sin(crack) * q)
                        b = (x + np.cos(crack) * q, y + np.sin(crack) * q)
                        m = (x + np.sin(crack) * 9, y - np.cos(crack) * 9)
                        d.line([a, m, b], fill=(24, 25, 34), width=AA * 2)
    img = np.asarray(color.resize((S, S), Image.LANCZOS)).astype(float)
    return img * (1 - 0.36 * stains())[..., None]


def stains():
    return np.clip((0.55 * noise(128) + 0.3 * noise(32) + 0.15 * noise(8) - 0.5) / 0.25, 0, 1)


def bar():
    """Jodełka 16x16 modułów: klepka 1x4 z czterech gatunków drewna, z gwoździami i kapslami wbitymi w szpary."""
    cell, n = S // 16, 4
    y, x = np.mgrid[0:S, 0:S]
    ci, cj = x // cell, y // cell
    k = (ci - cj) % (2 * n)
    flat = k < n
    a0 = np.where(flat, ci - k, ci) % 16
    b0 = np.where(flat, cj, cj + k - 2 * n + 1) % 16
    along = np.where(flat, k * cell + x % cell, (2 * n - 1 - k) * cell + y % cell)
    across = np.where(flat, y % cell, x % cell)
    ident = a0 + 16 * b0 + 256 * flat
    woods = np.array([(150, 98, 58), (122, 76, 50), (172, 122, 74), (98, 62, 48), (92, 98, 110)], float)
    pick = np.where(rng.random(512) < 0.06, 4, rng.integers(0, 4, 512))
    tone, shift = 0.86 + 0.28 * rng.random(512), rng.integers(0, 4096, 512)
    img = woods[pick[ident]] * tone[ident][..., None]
    # Słoje: szum rozciągnięty wzdłuż klepki, osobno przesunięty dla każdej.
    grain = rng.random((512, 64))
    row = (across * 0.45 + shift[ident] + 2.2 * np.sin(along / 37 + shift[ident])).astype(int)
    img *= (0.84 + 0.28 * grain[row % 512, (along // 40 + shift[ident]) % 64])[..., None]
    edge = np.minimum(np.minimum(across, cell - 1 - across), np.minimum(along, n * cell - 1 - along))
    img[edge < 7] *= 1.12
    nail = np.minimum(along, n * cell - 1 - along)
    img[(nail - 15) ** 2 + (np.minimum(across, cell - 1 - across) - 16) ** 2 < 12] = (44, 40, 44)
    img[edge < 2.4] = (26, 22, 28)
    img *= (1 - 0.42 * stains())[..., None]
    out = Image.fromarray(np.clip(img, 0, 255).astype("uint8"))
    d = ImageDraw.Draw(out)
    for _ in range(26):
        cx, cy = rng.integers(20, S - 20, 2)
        tint = [(206, 150, 54), (150, 152, 160), (70, 112, 88), (104, 86, 168)][int(rng.integers(4))]
        d.regular_polygon((int(cx), int(cy), 13), 12, fill=(24, 22, 28))
        d.regular_polygon((int(cx), int(cy), 10), 12, fill=tint)
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], outline=tuple(int(v * 0.7) for v in tint), width=2)
    return np.asarray(out).astype(float)


def memorial():
    """Rybia łuska z kostki; pojedyncze kostki z mosiądzu."""
    w, h, ring = 256, 64, 21
    y, x = np.mgrid[0:S, 0:S].astype(float)
    best = np.full((S, S), 1e9)
    dist, ang, ident = np.zeros((S, S)), np.zeros((S, S)), np.zeros((S, S), int)
    for j in range(-3, S // h + 2):
        for i in range(-1, S // w + 2):
            cx, cy = (i + 0.5 * (j % 2)) * w, j * h
            q = np.hypot(x - cx, y - cy)
            hit = (q < w / 2) & (y >= cy) & (cy < best)
            best[hit], dist[hit] = cy, q[hit]
            ang[hit] = np.arctan2(y - cy, x - cx)[hit]
            ident[hit] = (i % 4) + 4 * (j % 16)
    band = (dist // ring).astype(int)
    count = np.maximum(3, np.round(np.pi * (band + 0.5) * ring / 27)).astype(int)
    pos = ang / np.pi * count
    stone = (ident * 97 + band * 31 + pos.astype(int)) % 4096
    tone, rare = 0.72 + 0.5 * rng.random(4096), rng.random(4096)
    img = np.where((ident % 3 == 0)[..., None], (104, 102, 122), (78, 84, 112)).astype(float)
    img[rare[stone] < 0.12] = (128, 120, 118)
    img *= tone[stone][..., None]
    img[rare[stone] > 0.985] = (196, 146, 62)
    gap = np.minimum(np.minimum(dist % ring, ring - dist % ring), np.minimum(pos % 1, 1 - pos % 1) * np.pi * dist / count)
    img[(gap > 3.2) & (gap < 5.6)] *= 1.12
    img[gap < 3.2] = (22, 22, 32)
    img[w / 2 - dist < 4] = (24, 24, 34)
    return img * (1 - 0.3 * stains())[..., None]


def pumps():
    """Płyty blachy 2x4 z łezkami, zielona farba starta do metalu tam, gdzie się chodzi; część płyt z innej hali."""
    w, h = S // 2, S // 4
    y, x = np.mgrid[0:S, 0:S]
    shift = (y // h % 2) * (w // 2)
    px, py = (x + shift) % w, y % h
    plate = ((x + shift) % S // w) + 2 * (y // h)
    paints = np.array([(66, 104, 88), (62, 98, 84), (70, 108, 92), (58, 72, 112), (66, 104, 88), (72, 108, 92), (156, 112, 48), (64, 100, 86)], float)
    img = paints[plate].copy()
    steel = np.array((116, 118, 128), float)
    worn = np.clip((0.5 * noise(256) + 0.3 * noise(64) + 0.2 * noise(16) - 0.5) / 0.08, 0, 1)
    # Łezki ryflowania w dwóch kierunkach na przemian.
    c = 32
    u, v = x % c - c / 2 + 0.5, y % c - c / 2 + 0.5
    turn = (x // c + y // c) % 2 == 0
    a, b = np.where(turn, u + v, u - v) / 1.414, np.where(turn, u - v, u + v) / 1.414
    tear = np.hypot(a / 13.5, b / 4.4)
    rub = np.clip(worn + (tear < 0.8) * 0.75 * noise(32), 0, 1)
    img = img * (1 - rub[..., None]) + steel * rub[..., None]
    img[tear < 1] *= 1.16
    img[(tear >= 1) & (tear < 1.35)] *= 0.55
    edge = np.minimum(np.minimum(px, w - 1 - px), np.minimum(py, h - 1 - py))
    img[edge < 20] = img[edge < 20] * 0.4 + paints[plate][edge < 20] * 0.56
    img[edge < 4] = (20, 22, 30)
    sx, sy = np.minimum(px, w - 1 - px) - 14, np.minimum(py, h - 1 - py) - 14
    screw = np.hypot(sx, sy)
    img[screw < 8] = (24, 26, 34)
    img[screw < 6] = (134, 136, 146)
    img[(screw < 6) & (np.abs(sx - sy) < 2)] = (40, 42, 50)
    rust = np.clip((noise(64) * noise(16) - 0.42) / 0.12, 0, 1) * np.clip(1.6 - edge / 26, 0.1, 1)
    img = img * (1 - 0.7 * rust[..., None]) + np.array((122, 74, 44)) * 0.7 * rust[..., None]
    return img * (1 - 0.35 * stains())[..., None]


def forge():
    """Kostka drewniana na sztorc, jak w dawnych zajezdniach: słoje w poprzek, olej, pojedyncze klocki ze stali."""
    w, h = 64, 128 / 3
    y, x = np.mgrid[0:S, 0:S].astype(float)
    row = (y / h).astype(int) % 24
    sx = (x + (row % 2) * w / 2) % S
    col = (sx // w).astype(int)
    px, py = sx % w, y % h
    ident = row * 16 + col
    woods = np.array([(142, 96, 62), (118, 80, 56), (162, 116, 76), (102, 70, 54), (128, 92, 70)], float)
    pick, tone = rng.integers(0, 5, 384), 0.78 + 0.42 * rng.random(384)
    img = woods[pick[ident]] * tone[ident][..., None]
    cx, cy = rng.uniform(-50, 110, 384), rng.uniform(-60, 100, 384)
    ringed = np.hypot(px - cx[ident], (py - cy[ident]) * 1.15)
    img *= (0.88 + 0.2 * (0.5 + 0.5 * np.sin(ringed / (1.5 + (ident % 5) * 0.22))))[..., None]
    split = np.abs((px - w / 2) * np.cos(ident * 1.7) + (py - h / 2) * np.sin(ident * 1.7)) < 1
    img[split & (np.hypot(px - w / 2, py - h / 2) < 15) & (ident % 4 == 0)] *= 0.45
    metal = rng.random(384) < 0.03
    img[metal[ident]] = np.array((112, 116, 130)) * (0.86 + 0.22 * noise(8))[metal[ident]][..., None]
    edge = np.minimum(np.minimum(px, w - px), np.minimum(py, h - py))
    img[(edge > 2.6) & (edge < 5)] *= 1.14
    img[edge < 2.6] = (24, 22, 28)
    oil = np.clip((0.6 * noise(256) + 0.4 * noise(64) - 0.56) / 0.1, 0, 1)
    return img * (1 - 0.45 * oil[..., None]) * (1 - 0.25 * stains())[..., None]


def save(name, img, description, contrast=1.0):
    # Materiał gry rozjaśnia cienie tekstury (0,5 + 0,9 t), więc ciemne posadzki dostają zapas kontrastu.
    img = (img - img.mean()) * contrast + img.mean()
    img = img * (0.95 + 0.09 * noise(4))[..., None]
    out = Image.fromarray(np.clip(img, 0, 255).astype("uint8")).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    path = TEXTURES / f"surfaces/{name}.webp"
    out.save(path, "WEBP", quality=90, method=6)
    manifest = TEXTURES / "manifest.json"
    raw = manifest.read_bytes().decode("utf-8")
    data = json.loads(raw)
    items = data if isinstance(data, list) else next(v for v in data.values() if isinstance(v, list))
    items[:] = [t for t in items if t["id"] != name]
    mean = np.asarray(out).reshape(-1, 3).mean(axis=0).astype(int)
    items.append({
        "id": name, "category": "surfaces", "path": f"surfaces/{name}.webp",
        "width": S, "height": S, "dominantColor": "#{:02x}{:02x}{:02x}".format(*mean),
        "description": description,
        "bytes": path.stat().st_size,
    })
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    manifest.write_bytes((text.replace("\n", "\r\n") if "\r\n" in raw else text).encode("utf-8"))


if __name__ == "__main__":
    save("kz_clinic_mosaic", clinic(), "Posadzka lecznicy: sześciokątna mozaika z kwiatami, spękana i łatana")
    save("kz_bar_parquet", bar(), "Podłoga baru: jodełka z ław wagonów, kapsle i gwoździe")
    save("kz_forge_blocks", forge(), "Podłoga Kuźni: drewniana kostka na sztorc, olej i klocki ze stali", 1.35)
    save("kz_pump_plate", pumps(), "Podłoga pomp: blacha ryflowana pod startą farbą, wkręty i rdza", 1.7)
    save("kz_memorial_fans", memorial(), "Posadzka sali zaginionych: wachlarze z kostki, pojedyncze kostki z mosiądzu", 2.1)
