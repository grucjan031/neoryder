"""Tekstury areny boss5 (dziki szczyt górski).

python tools/textures/summitTextures.py

1. Kopiuje kafle powierzchni z public/assets/textures/summit/ (od Codexa) do
   public/assets/textures/surfaces/sum_*.webp (materiały modeli natury).
2. Niebo summit/sky.webp (4096×2048, equirectangular) to gotowa panorama z
   tools/textures/raw/sum_sky_gemini.png — skrypt go nie zmienia.
3. Usuwa z manifestu wpisy starych tekstur boss5 i dopisuje bieżące.
"""

import json
import os

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TEX = os.path.join(ROOT, "public", "assets", "textures")

SURFACES = {
    "granite": "Granit: szary, ziarnisty, z porostami.",
    "grass": "Wysokogórska murawa: suche źdźbła i kamyki.",
    "scree": "Piarg: ostre odłamki granitu.",
    "snow": "Stary, zbity śnieg z szadzią.",
    "pine": "Igły kosodrzewiny.",
}
# Tekstury z wcześniejszej wersji areny (budowle, szyldy, naklejki) — usuwane z dysku i manifestu.
OBSOLETE = [
    "sum_stonewall", "sum_concrete", "sum_planks",
    "sum_decal_snow_a", "sum_decal_snow_b", "sum_decal_scree", "sum_decal_grass_dark",
]


def dominant(img):
    small = img.convert("RGB").resize((1, 1), Image.Resampling.LANCZOS)
    return "#%02x%02x%02x" % small.getpixel((0, 0))


def main():
    entries = []
    for name, desc in SURFACES.items():
        dst = os.path.join(TEX, "surfaces", f"sum_{name}.webp")
        img = Image.open(os.path.join(TEX, "summit", f"{name}.webp")).convert("RGB")
        img.save(dst, "WEBP", quality=88, method=6)
        entries.append(("sum_" + name, "surfaces", dst, img, desc))
    for tid in OBSOLETE:
        for cat in ("surfaces", "signs", "decals"):
            p = os.path.join(TEX, cat, f"{tid}.webp")
            if os.path.exists(p):
                os.remove(p)
    path = os.path.join(TEX, "manifest.json")
    with open(path, encoding="utf-8") as f:
        manifest = json.load(f)
    drop = {e[0] for e in entries} | set(OBSOLETE)
    manifest = [m for m in manifest if m.get("id") not in drop]
    for tid, cat, dst, img, desc in entries:
        manifest.append(
            {
                "id": tid,
                "category": cat,
                "path": f"{cat}/{tid}.webp",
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
