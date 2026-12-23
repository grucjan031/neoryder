"""Zestaw mapyC (przebudowa map run2, run17–run22, run26, run27, XII 2026), obrazy z imagegen Codexa.

python tools/textures/mapyC.py [--partial] [--run18]   (--run18: druga przebudowa koszar, run18-prompts.json)
Źródła: raw/<id>.png. Eksport i kontrola palety jak w zestawie pst.
"""
from io import BytesIO
import sys

import numpy as np
from PIL import Image, ImageFilter

import dc
import pst


def encode(image, item):
    """Stratny WebP; piksele, które po kompresji wchodzą w zastrzeżone barwy, są odbarwiane przed kolejną próbą."""
    image = image.convert("RGB")
    for _ in range(14):
        out = BytesIO()
        image.save(out, "WEBP", quality=88, method=6)
        with Image.open(BytesIO(out.getvalue())) as decoded:
            _, masks = dc.run6.reserved_colors(decoded.convert("RGB"))
        bad = np.logical_or.reduce(list(masks.values()))
        if not bad.any():
            return out.getvalue()
        mask = Image.fromarray((bad * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9))
        image = Image.composite(Image.blend(image, image.convert("L").convert("RGB"), 0.7), image, mask)
        image = dc.clamp_reserved_hsv(image).convert("RGB")
    return pst.encode(image, item)


def soften_edges(image, band=10):
    """Drobna faktura (drewno, tynk) po kompresji różni się na brzegach: oba brzegi schodzą do wspólnej średniej."""
    a = np.asarray(image.convert("RGB")).astype("float32")
    for axis in (0, 1):
        a = np.moveaxis(a, axis, 0)
        mean = (a[:4].mean(axis=0) + a[-4:].mean(axis=0)) / 2
        for i in range(band):
            t = 1 - i / band
            a[i] = a[i] * (1 - t) + mean * t
            a[-1 - i] = a[-1 - i] * (1 - t) + mean * t
        a = np.moveaxis(a, 0, axis)
    return Image.fromarray(a.clip(0, 255).astype("uint8"))


def prepare(source, item):
    # Neonowa zieleń ekranów nie może udawać klucza zieleni (kontrola w dc.verify).
    image = np.asarray(source.convert("RGB")).astype("int16")
    r, g, b = image[..., 0], image[..., 1], image[..., 2]
    image[..., 1] = np.minimum(g, np.maximum(np.maximum(r, b) + 60, 110))
    if item["category"] == "surfaces":
        # Ciemne brązy drewna wpadają w pasmo czerwieni; bez tego odbarwianie w encode psuje styk kafli.
        image[..., 1] = np.maximum(image[..., 1], (r * 0.64).astype("int16"))
    image = pst.prepare(Image.fromarray(image.astype("uint8")), item)
    return soften_edges(image) if item["category"] == "surfaces" else image


if __name__ == "__main__":
    dc.prepare = prepare
    dc.encode = encode
    dc.verify = pst.verify
    dc.build("--partial" in sys.argv, dc.process.HERE / ("run18-prompts.json" if "--run18" in sys.argv else "mapyC-prompts.json"))
