"""Płaty odpadniętej tapety run27 (proceduralne, z alfą): okopcony tynk, postrzępiony brzeg i zwisający papier.

python tools/textures/run27Peel.py
Zapisuje decals/run27_peel_{a,b,c}.webp oraz wpisy w manifest.json i catalog.json.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "public/assets/textures"
S = 512


def noise(rng, cells):
    small = Image.fromarray((rng.random((cells, cells)) * 255).astype("uint8"))
    return np.asarray(small.resize((S, S), Image.BICUBIC)).astype(float) / 255 - 0.5


def smooth(mask, radius):
    return np.asarray(Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(radius))) / 255


def peel(seed, stretch):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:S, 0:S] / (S - 1) * 2 - 1
    # Pionowy ubytek: papier rwie się wzdłuż bryt, u dołu zostaje wąski język.
    edge = 0.5 * noise(rng, 5) + 0.34 * noise(rng, 14) + 0.07 * noise(rng, 40)
    width = 0.62 * stretch * np.clip(1.15 - np.abs(y + 0.12) ** 2.6, 0, 1)
    d = np.minimum(width - np.abs(x + 0.18 * noise(rng, 3)), 0.86 - np.abs(y)) + edge * 0.42
    hole = d > 0.05
    rim = (d > -0.035) & ~hole  # jasna krawędź rozdartego papieru
    plaster = Image.open(OUT / "surfaces/ech_plaster_soot.webp").convert("RGB").crop((0, 0, 760, 760)).resize((S, S))
    rgb = np.asarray(plaster).astype(float) * 1.25
    # Poziome listwy deskowania pod tynkiem w najgłębszej części.
    lath = (d > 0.3 + 0.25 * noise(rng, 18)) & (hole)
    boards = np.asarray(Image.open(OUT / "surfaces/ech_boards.webp").convert("RGB").resize((S, S))).astype(float)
    gap = (np.floor((y + 1) * 13) % 2 == 0)[..., None]
    rgb = np.where(lath[..., None], np.where(gap, boards * 0.95, boards * 0.3), rgb)
    shade = smooth(~hole | rim, 9)[..., None]  # cień od krawędzi tapety
    rgb = rgb * (1 - 0.6 * shade)
    paper = np.array([118, 108, 126]) + 40 * noise(rng, 90)[..., None]
    rgb = np.where(rim[..., None], paper, rgb)
    ink = (np.abs(d - 0.05) < 0.012) | (np.abs(d + 0.035) < 0.008)
    rgb = np.where(ink[..., None], 16, rgb)
    alpha = hole | rim | ink
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype("uint8")
    out[~alpha] = 0
    return Image.fromarray(out, "RGBA")


def register(path, entry):
    items = json.loads(path.read_text(encoding="utf8"))
    items = [i for i in items if i["id"] != entry["id"]] + [entry]
    path.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="")


if __name__ == "__main__":
    for name, seed, stretch in [("a", 3, 1.0), ("b", 11, 1.25), ("c", 27, 0.8)]:
        image = peel(seed, stretch)
        id_ = f"run27_peel_{name}"
        file = OUT / f"decals/{id_}.webp"
        image.save(file, "WEBP", lossless=True, method=6, exact=True)
        a = np.asarray(image)
        mean = a[a[..., 3] > 0][:, :3].mean(axis=0).astype(int)
        base = {"id": id_, "category": "decals"}
        text = "Ubytek tapety: okopcony tynk, listwy i rozdarty papier"
        register(OUT / "manifest.json", {**base, "path": f"decals/{id_}.webp", "width": S, "height": S,
                 "dominantColor": "#%02x%02x%02x" % tuple(mean), "description": text, "bytes": file.stat().st_size})
        register(HERE / "catalog.json", {**base, "width": S, "height": S, "description": text, "subject": text,
                 "prompt": "Proceduralne: tools/textures/run27Peel.py", "set": "mapyC"})
