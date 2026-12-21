"""Arkusze 2x2 ze zrzutów: python tools/screens/sheet.py <katalog> [prefiks]"""
import sys
from pathlib import Path
from PIL import Image

folder, prefix = Path(sys.argv[1]), (sys.argv[2] if len(sys.argv) > 2 else "")
files = sorted(folder.glob(prefix + "*.png"))
for i in range(0, len(files), 4):
    sheet = Image.new("RGB", (1920, 1080))
    for j, name in enumerate(files[i:i + 4]):
        image = Image.open(name).convert("RGB").resize((960, 540))
        sheet.paste(image, (j % 2 * 960, j // 2 * 540))
    out = folder / f"_sheet{i // 4:02d}.jpg"
    sheet.save(out, quality=88)
    print(out, *[f.stem for f in files[i:i + 4]])
