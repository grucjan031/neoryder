"""Składa klatki z preview_motions.py w arkusze: jeden wiersz na ujęcie. Użycie: contact_sheet.py <katalog> [kolumn]"""
import glob
import os
import sys
from collections import defaultdict

from PIL import Image, ImageDraw

folder, columns = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 6
groups = defaultdict(lambda: defaultdict(list))
for path in sorted(glob.glob(os.path.join(folder, "*__*__*.jpg"))):
    clip, cam, frame = os.path.basename(path)[:-4].split("__")
    groups[clip][cam].append((int(frame.split("_")[1]), path))
for clip, cams in groups.items():
    rows = [(cam, shots[i:i + columns]) for cam, shots in cams.items() for i in range(0, len(shots), columns)]
    w, h = Image.open(rows[0][1][0][1]).size
    sheet = Image.new("RGB", (w * columns, h * len(rows)))
    draw = ImageDraw.Draw(sheet)
    for y, (cam, shots) in enumerate(rows):
        for x, (frame, path) in enumerate(shots):
            sheet.paste(Image.open(path), (x * w, y * h))
            draw.text((x * w + 6, y * h + 4), f"{cam} kl {frame}", fill=(255, 235, 120))
    out = os.path.join(folder, f"arkusz_{clip}.jpg")
    sheet.save(out, quality=88)
    print(out, sheet.size)
