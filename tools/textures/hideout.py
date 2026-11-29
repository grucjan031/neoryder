"""Eksportuje tekstury kryjówki „Węzeł Kamienna” z raw/<id>.png.

python tools/textures/hideout.py
python tools/textures/hideout.py --partial   # tylko istniejące źródła
python tools/textures/hideout.py --part2     # plakaty, oznakowanie i decale
"""

import sys
from io import BytesIO

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

import process
import run6
from run3 import read, write
from run5 import forbidden_pixels, manifest_entry


ARTIFACTS = process.ROOT / "artifacts/maps/hideout"
POSTER_QUALITY = 85
PART2_POSTER_COLORS = 16


def export(item, lossless_poster=False):
    category = {"screens": "signs"}.get(item["category"], item["category"])
    settings = dict(item, category=category)
    with Image.open(run6.RAW / (item["id"] + ".png")) as source:
        if item["category"] == "posters":
            # Plakat jest nieprzezroczysty i pełnoekranowy: bez klucza, tylko kadr i korekta palety.
            fitted = ImageOps.fit(source.convert("RGB"), (item["width"], item["height"]), Image.Resampling.LANCZOS)
            image = run6.correct_decal_palette(fitted.convert("RGBA")).convert("RGB")
            output = BytesIO()
            if lossless_poster:
                # Kwantyzacja utrzymuje budżet, a zapis bezstratny chroni skorygowane odcienie.
                image = image.quantize(PART2_POSTER_COLORS, dither=Image.Dither.NONE).convert("RGBA")
                image = run6.correct_decal_palette(image).convert("RGB")
                image.save(output, "WEBP", lossless=True, method=6)
            else:
                image.save(output, "WEBP", quality=POSTER_QUALITY, method=6)
            data = output.getvalue()
        else:
            if item["category"] == "surfaces":
                run6.MATERIALS[item["id"]] = {"tint": item["tint"]}
            image = run6.prepare(source, settings, False)
            data = run6.encode(run6.correct_decal_palette(image), category)
    with Image.open(BytesIO(data)) as decoded:
        decoded.load()
        if item["category"] == "posters":
            pixels = np.asarray(decoded, dtype=np.float32)
            green = (pixels[:, :, 1] > 120) & (pixels[:, :, 1] - np.maximum(pixels[:, :, 0], pixels[:, :, 2]) > 85)
            report = {"id": item["id"], "size": list(decoded.size), "bytes": len(data), "keyGreenPixels": int(green.sum())}
            if decoded.size != (item["width"], item["height"]) or green.any():
                raise ValueError(f"{item['id']}: rozmiar lub pozostałość klucza zieleni")
            if lossless_poster:
                _, masks = run6.reserved_colors(decoded)
                if any(mask.any() for mask in masks.values()):
                    raise ValueError(f"{item['id']}: zabronione piksele HSV")
        else:
            report = run6.verify(decoded, settings, len(data))
        if forbidden_pixels(decoded):
            raise ValueError(f"{item['id']}: barwa zarezerwowana według §6.2")
        preview = ImageOps.contain(decoded.convert("RGBA"), (360, 310))
    return data, report, preview


def update_index(path, rows):
    existing = read(path)
    updates = {row["id"]: row for row in rows}
    result = [updates.pop(row["id"], row) for row in existing]
    result.extend(updates.values())
    if result != existing:
        write(path, result)


def build(partial=False, part2=False):
    prompts = "hideout2-prompts.json" if part2 else "hideout-prompts.json"
    items = read(process.HERE / prompts)["textures"]
    if partial:
        items = [item for item in items if (run6.RAW / (item["id"] + ".png")).exists()]
    sheet = Image.new("RGB", (5 * 384, ((len(items) + 4) // 5) * 350), "#151b29")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=16)
    outputs = []
    for index, item in enumerate(items):
        data, report, preview = export(item, lossless_poster=part2)
        outputs.append((item, data, report))
        x, y = index % 5 * 384, index // 5 * 350
        sheet.paste(preview, (x + (384 - preview.width) // 2, y + (310 - preview.height) // 2), preview)
        draw.text((x + 8, y + 320), item["id"], fill="white", font=font)

    total = sum(len(data) for _, data, _ in outputs)
    if total > run6.BUDGET:
        raise ValueError(f"Pakiet hideout: {total} > {run6.BUDGET} B")

    catalog, manifest = [], []
    for item, data, _ in outputs:
        path = process.destination(item)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        lossless = part2 or item["category"] in ("signs", "screens", "decals")
        catalog.append(dict(item, set="hideout", lossless=lossless))
        with Image.open(BytesIO(data)) as decoded:
            manifest.append(manifest_entry(item, path, decoded))
    update_index(process.HERE / "catalog.json", catalog)
    update_index(process.OUT / "manifest.json", manifest)

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    sheet_name = "textures_part2_sheet.png" if part2 else "textures_sheet.png"
    sheet.save(ARTIFACTS / sheet_name)
    if not part2:
        write(ARTIFACTS / "textures_palette.json", {
            "totalBytes": total, "budgetBytes": run6.BUDGET,
            "paletteRule": run6.COLOR_RULE, "files": [row[2] for row in outputs],
        })
    label = "hideout, część 2" if part2 else "hideout"
    print(f"{label}: {len(outputs)} WebP, {total} / {run6.BUDGET} B, 0 zabronionych pikseli")


if __name__ == "__main__":
    build("--partial" in sys.argv, "--part2" in sys.argv)
