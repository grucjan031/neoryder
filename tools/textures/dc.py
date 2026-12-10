"""Eksportuje tekstury klubu PULS (zestaw dc) z tools/textures/raw/<id>.png.

python tools/textures/dc.py            # pełny zestaw 24 tekstur
python tools/textures/dc.py --partial  # tylko istniejące źródła PNG
"""

from collections import deque
from io import BytesIO
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

import process
import run6
from run3 import read, write
from run5 import align_edge_bands, forbidden_pixels, manifest_entry


RAW = process.HERE / "raw"
PROMPTS = process.HERE / "dc-prompts.json"
PREVIEWS = process.PREVIEWS
SURFACE_QUALITY = 85
POSTER_QUALITY = 85
EMISSIVE_MARGIN_RATIO = 0.08


def flood_green_key(image):
    """Kluczuje tło #00ff00 od brzegów obrazu, chroniąc zielone detale wewnątrz obiektów."""
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    dominance = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
    bg_seed = (rgb[:, :, 1] > 110) & (dominance > 45)

    visited = np.zeros((h, w), dtype=bool)
    queue = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg_seed[y, x] and not visited[y, x]:
                visited[y, x] = True
                queue.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg_seed[y, x] and not visited[y, x]:
                visited[y, x] = True
                queue.append((y, x))

    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_seed[ny, nx]:
                visited[ny, nx] = True
                queue.append((ny, nx))

    alpha = np.where(visited, 0.0, 1.0).astype(np.float32)
    # Wygładź brzeg o 1 px sąsiadujący z tłem, aby usunąć zieloną obwódkę.
    edge = np.zeros_like(visited)
    edge[1:, :] |= visited[:-1, :]
    edge[:-1, :] |= visited[1:, :]
    edge[:, 1:] |= visited[:, :-1]
    edge[:, :-1] |= visited[:, 1:]
    fringe = edge & (~visited) & (dominance > 18)
    fringe_alpha = np.clip((75.0 - dominance) / 60.0, 0.0, 1.0)
    alpha[fringe] = fringe_alpha[fringe]

    out = rgb.copy()
    safe = np.maximum(alpha, 0.01)
    out[:, :, 1] = np.where(fringe, (out[:, :, 1] - 255.0 * (1.0 - alpha)) / safe, out[:, :, 1])
    out[alpha == 0] = 0
    return Image.fromarray(
        np.dstack((np.clip(out, 0, 255), alpha * 255.0)).astype(np.uint8), "RGBA"
    )


def clamp_reserved_hsv(image):
    """Przesuwa wyłącznie piksele z pasm zarezerwowanych (czerwień/cyan/magenta) do najbliższych dozwolonych."""
    return run6.correct_decal_palette(image.convert("RGBA"))


def prepare(source, item):
    category = item["category"]
    size = (item["width"], item["height"])

    if category == "surfaces":
        image = ImageOps.fit(source.convert("RGB"), size, Image.Resampling.LANCZOS)
        if item.get("grayscale"):
            image = ImageOps.grayscale(image).convert("RGB")
            image = process.seamless(image, band=32)
            image = ImageOps.grayscale(image).convert("RGB")
        else:
            image = clamp_reserved_hsv(image).convert("RGB")
            image = process.seamless(image, band=48)
            image = align_edge_bands(image, band=16)
            image = clamp_reserved_hsv(image).convert("RGB")
        return image

    if category in ("signs", "holo", "screens"):
        cleaned = process.black_key(source.convert("RGB"), threshold=22)
        bounds = cleaned.getbbox()
        if bounds is None:
            raise ValueError(f"{item['id']}: pusty obraz po black_key")
        cropped = cleaned.crop(bounds)
        mx = max(24, round(size[0] * EMISSIVE_MARGIN_RATIO))
        my = max(24, round(size[1] * EMISSIVE_MARGIN_RATIO))
        inner = ImageOps.contain(
            cropped, (size[0] - 2 * mx, size[1] - 2 * my), Image.Resampling.LANCZOS
        )
        canvas = Image.new("RGB", size, "#000000")
        canvas.paste(inner, ((size[0] - inner.width) // 2, (size[1] - inner.height) // 2))
        canvas = process.black_key(canvas, threshold=18)
        canvas = clamp_reserved_hsv(canvas).convert("RGB")
        return canvas

    if category == "posters":
        image = ImageOps.fit(source.convert("RGB"), size, Image.Resampling.LANCZOS)
        return clamp_reserved_hsv(image).convert("RGB")

    if category == "decals":
        keyed = flood_green_key(source) if item.get("floodKey") else process.green_key(source)
        alpha = keyed.getchannel("A")
        bounds = alpha.point(lambda v: 255 if v >= 16 else 0).getbbox()
        if bounds is None:
            raise ValueError(f"{item['id']}: pusty decal po kluczowaniu zieleni")
        cropped = keyed.crop(bounds)
        margin = 28
        inner = ImageOps.contain(
            cropped, (size[0] - 2 * margin, size[1] - 2 * margin), Image.Resampling.LANCZOS
        )
        canvas = Image.new("RGBA", size, (0, 0, 0, 0))
        canvas.paste(inner, ((size[0] - inner.width) // 2, (size[1] - inner.height) // 2), inner)
        return clamp_reserved_hsv(canvas)

    raise ValueError(f"Nieznana kategoria: {category}")


def encode(image, item):
    category = item["category"]
    out = BytesIO()
    if category == "surfaces":
        if item.get("grayscale"):
            image.save(out, "WEBP", lossless=True, method=6)
        else:
            image.save(out, "WEBP", quality=SURFACE_QUALITY, method=6)
    elif category in ("signs", "holo", "screens"):
        image.save(out, "WEBP", quality=90, method=6)
    elif category == "posters":
        image.save(out, "WEBP", quality=POSTER_QUALITY, method=6)
    else:
        image.save(out, "WEBP", quality=90, method=6, exact=True)
    return out.getvalue()


def verify(decoded, item, size_bytes):
    tex_id = item["id"]
    cat = item["category"]
    expected_size = (item["width"], item["height"])
    expected_mode = "RGBA" if cat == "decals" else "RGB"
    if decoded.format != "WEBP" or decoded.size != expected_size or decoded.mode != expected_mode:
        raise ValueError(
            f"{tex_id}: nieprawidłowy format/rozmiar/tryb "
            f"({decoded.format}, {decoded.size}, {decoded.mode})"
        )

    bad_62 = forbidden_pixels(decoded)
    if bad_62:
        raise ValueError(f"{tex_id}: {bad_62} zabronionych pikseli HSV (§6.2)")

    a = np.asarray(decoded, dtype=np.float32)
    report = {
        "id": tex_id,
        "category": cat,
        "size": list(expected_size),
        "mode": decoded.mode,
        "bytes": size_bytes,
        "forbiddenPixels62": bad_62,
    }

    if cat == "surfaces":
        dx = float(np.abs(a[:, 0] - a[:, -1]).mean())
        dy = float(np.abs(a[0] - a[-1]).mean())
        report["edgeDifference255"] = [round(dx, 4), round(dy, 4)]
        if max(dx, dy) > process.EDGE_LIMIT:
            raise ValueError(f"{tex_id}: widoczny szew {dx:.2f}, {dy:.2f}")
        if item.get("grayscale"):
            chroma = float(np.abs(a.max(axis=2) - a.min(axis=2)).max())
            if chroma > 3:
                raise ValueError(f"{tex_id}: maska nie jest w skali szarości ({chroma})")
    elif cat in ("signs", "holo", "screens"):
        corner_mean = float(process.corners(a).mean())
        report["cornerBrightness255"] = round(corner_mean, 4)
        if corner_mean >= 3:
            raise ValueError(f"{tex_id}: narożniki nie są czarne ({corner_mean:.2f})")
    elif cat == "decals":
        corner_alpha = float(process.corners(a)[:, 3].max())
        max_alpha = float(a[:, :, 3].max())
        report["cornerAlphaMax255"] = corner_alpha
        if corner_alpha > process.CORNER_ALPHA_MAX or max_alpha < 200:
            raise ValueError(
                f"{tex_id}: nieprawidłowa przezroczystość (corner={corner_alpha}, max={max_alpha})"
            )
    elif cat == "posters":
        key_green = (a[:, :, 1] > 120) & (a[:, :, 1] - np.maximum(a[:, :, 0], a[:, :, 2]) > 85)
        if key_green.any():
            raise ValueError(f"{tex_id}: pozostałość klucza zieleni ({int(key_green.sum())})")

    return report


def update_index(path, rows):
    existing = read(path)
    updates = {row["id"]: row for row in rows}
    result = [updates.pop(row["id"], row) for row in existing]
    result.extend(updates.values())
    if result != existing:
        write(path, result)


def build(partial=False, prompts=PROMPTS):
    spec = read(prompts)
    items = spec["textures"]
    if partial:
        items = [item for item in items if (RAW / f"{item['id']}.png").is_file()]
    else:
        missing = [item["id"] for item in items if not (RAW / f"{item['id']}.png").is_file()]
        if missing:
            raise FileNotFoundError("Brak źródeł PNG: " + ", ".join(missing))

    if not items:
        raise RuntimeError("Brak źródeł PNG do przetworzenia.")

    PREVIEWS.mkdir(parents=True, exist_ok=True)
    cols = 4
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 320, rows * 320), "#151b29")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=16)

    catalog_rows, manifest_rows, reports = [], [], []
    total_bytes = 0

    for idx, item in enumerate(items):
        with Image.open(RAW / f"{item['id']}.png") as source:
            prepared = prepare(source, item)
        data = encode(prepared, item)
        # Jeżeli stratna kompresja WebP przesunęła pojedynczy piksel w pasmo zarezerwowane,
        # zapisz bezstratnie dla zachowania czystej palety.
        with Image.open(BytesIO(data)) as probe:
            probe.load()
            if forbidden_pixels(probe) > 0:
                buf = BytesIO()
                prepared.save(buf, "WEBP", lossless=True, method=6)
                data = buf.getvalue()

        with Image.open(BytesIO(data)) as decoded:
            decoded.load()
            report = verify(decoded, item, len(data))
            reports.append(report)

            path = process.destination(item)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            total_bytes += len(data)

            catalog_entry = {
                "id": item["id"],
                "category": item["category"],
                "width": item["width"],
                "height": item["height"],
                "description": item["description"],
                "subject": item["subject"],
                "prompt": item["prompt"],
                "set": spec["set"],
            }
            catalog_rows.append(catalog_entry)
            manifest_rows.append(manifest_entry(item, path, decoded))

            # Podgląd kafelkowania 2x2 dla powierzchni
            if item["category"] == "surfaces":
                tile = decoded.convert("RGB")
                grid = Image.new("RGB", (2048, 2048))
                for tx in (0, 1024):
                    for ty in (0, 1024):
                        grid.paste(tile, (tx, ty))
                grid.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
                grid.save(PREVIEWS / f"{item['id']}-2x2.png")

            x, y = (idx % cols) * 320, (idx // cols) * 320
            if item["category"] == "decals":
                for cy in range(y + 8, y + 276, 16):
                    for cx in range(x + 8, x + 312, 16):
                        color = "#4c5260" if ((cx - x) // 16 + (cy - y) // 16) % 2 else "#303642"
                        draw.rectangle((cx, cy, cx + 15, cy + 15), fill=color)
            thumb = ImageOps.contain(decoded.convert("RGBA"), (296, 260), Image.Resampling.LANCZOS)
            sheet.paste(
                thumb, (x + (320 - thumb.width) // 2, y + 8 + (260 - thumb.height) // 2), thumb
            )
            draw.text((x + 12, y + 284), f"{item['id']} ({len(data)//1024} KB)", fill="white", font=font)
            print(f"{path.relative_to(process.ROOT)}: {len(data)} B OK")

    update_index(process.HERE / "catalog.json", catalog_rows)
    update_index(process.OUT / "manifest.json", manifest_rows)

    sheet_path = PREVIEWS / f"{spec['set']}-contact-sheet.png"
    sheet.save(sheet_path)
    report_path = PREVIEWS / f"{spec['set']}-validation.json"
    write(report_path, {"count": len(reports), "totalBytes": total_bytes, "files": reports})
    print(f"{spec['set']} ({'partial' if partial else 'full'}): {len(reports)} WebP, {total_bytes} B, 0 błędów")
    print(f"Contact sheet: {sheet_path}")


if __name__ == "__main__":
    build("--partial" in sys.argv)
