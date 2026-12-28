"""Rendery Codexa (PNG 1672×941) → docs/fabula/splash/*.webp 1920×1080. Potem uruchom optimize.py.

  python tools/splash/import.py <katalog z PNG>
"""

import sys
from pathlib import Path

from PIL import Image, ImageFilter

DST = Path(__file__).resolve().parents[2] / "docs" / "fabula" / "splash"


def convert(source: Path) -> None:
    image = Image.open(source).convert("RGB")
    height = round(image.width * 9 / 16)
    top = (image.height - height) // 2
    image = image.crop((0, top, image.width, top + height)).resize((1920, 1080), Image.LANCZOS)
    image = image.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=3))
    image.save(DST / f"{source.stem}.webp", "WEBP", quality=88, method=6)


if __name__ == "__main__":
    files = sorted(Path(sys.argv[1]).glob("splash-*.png"))
    for file in files:
        convert(file)
    print(f"{len(files)} obrazów zapisanych w {DST}")
