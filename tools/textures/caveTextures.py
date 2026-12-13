"""Tekstury areny boss6 (jaskinia, kryjówka Twina).

python tools/textures/caveTextures.py

Kopiuje kafle powierzchni od Codexa z public/assets/textures/cave/ do
public/assets/textures/surfaces/cav_*.webp (materiały `cave_*` w arenaMaterials.json)
i dopisuje je do manifestu. Shader miasta mnoży barwę przez (0,5 + 0,9·kafel), więc kafle o
małym kontraście znikają: skrypt rozciąga kontrast wokół zadanej średniej (CONTRAST). Mapy normalnych i `drip.webp` zostają w cave/ (shader
miasta liczy relief z jasności kafla).
"""

import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TEX = os.path.join(ROOT, "public", "assets", "textures")

SURFACES = {
    "rock": "Wilgotna skała jaskini: ciemny wapień z warstwami i pęknięciami.",
    "flowstone": "Naciek: jasny, gładki osad wapienny z zaciekami.",
    "floor": "Dno jaskini: żwir, błoto i płaskie kamienie.",
    "grate": "Krata pomostu: stalowa siatka na ciemnym tle.",
    "tarp": "Plandeka: oliwkowe płótno z fałdami.",
    "cables": "Wiązka kabli w gumowej izolacji.",
}

# Docelowa średnia jasność i mnożnik odchylenia (kafle Codexa mają odchylenie ok. 0,06).
CONTRAST = {
    "rock": (0.42, 2.8),
    "flowstone": (0.6, 2.6),
    "floor": (0.42, 2.5),
    "tarp": (0.38, 1.8),
}


def stretch(img, mean, gain):
    a = np.asarray(img, dtype=np.float32) / 255
    lum = (a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)).mean()
    out = np.clip(mean + (a - lum) * gain, 0, 1)
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8))


def dominant(img):
    small = img.convert("RGB").resize((1, 1), Image.Resampling.LANCZOS)
    return "#%02x%02x%02x" % small.getpixel((0, 0))


def main():
    entries = []
    for name, desc in SURFACES.items():
        dst = os.path.join(TEX, "surfaces", f"cav_{name}.webp")
        img = Image.open(os.path.join(TEX, "cave", f"{name}.webp")).convert("RGB")
        if name in CONTRAST:
            img = stretch(img, *CONTRAST[name])
        img.save(dst, "WEBP", quality=88, method=6)
        entries.append(("cav_" + name, dst, img, desc))
    path = os.path.join(TEX, "manifest.json")
    with open(path, encoding="utf-8") as f:
        manifest = json.load(f)
    drop = {e[0] for e in entries}
    manifest = [m for m in manifest if m.get("id") not in drop]
    for tid, dst, img, desc in entries:
        manifest.append(
            {
                "id": tid,
                "category": "surfaces",
                "path": f"surfaces/{tid}.webp",
                "width": img.width,
                "height": img.height,
                "dominantColor": dominant(img),
                "description": desc,
                "bytes": os.path.getsize(dst),
            }
        )
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("zapisano", len(entries), "tekstur")


if __name__ == "__main__":
    main()
