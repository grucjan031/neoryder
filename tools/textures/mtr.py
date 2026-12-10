"""Tekstury stacji metra Rondo Zenit (run16, zestaw mtr).

python tools/textures/mtrProcedural.py   # napisy, mapy i panele ścienne -> raw/
python tools/textures/mtr.py [--partial] # obróbka jak w zestawie dc
"""

import sys

import numpy as np
from PIL import Image

import dc

base_prepare = dc.prepare


def prepare(source, item):
    """Plakaty: turkus przechodzi w błękit zamiast w zieleń, a jaskrawa zieleń przygasa."""
    if item["category"] == "posters":
        hsv = np.asarray(source.convert("RGB").convert("HSV")).copy()
        hue = hsv[:, :, 0].astype(np.float32) * 360 / 255
        teal = (hue > 140) & (hue < 214)
        hue[teal] = 218 + (hue[teal] - 140) * 6 / 74
        hsv[:, :, 0] = np.clip(hue * 255 / 360, 0, 255).astype(np.uint8)
        green = (hue > 75) & (hue <= 140)
        hsv[:, :, 1][green] = np.minimum(hsv[:, :, 1][green], 76)
        source = Image.fromarray(hsv, "HSV").convert("RGB")
    return base_prepare(source, item)


dc.prepare = prepare

if __name__ == "__main__":
    dc.build("--partial" in sys.argv, dc.process.HERE / "mtr-prompts.json")
