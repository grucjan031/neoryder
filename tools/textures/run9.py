"""Buduje tekstury stacji run9 z lokalnych PNG wygenerowanych przez imagegen."""

from io import BytesIO

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

import process
from komiks import build as comic
from run3 import read, write
from run5 import align_edge_bands, manifest_entry
from run6 import COLOR_RULE, SURFACE_QUALITY, encode, verify


RAW = process.HERE / "raw"
ARTIFACTS = process.ROOT / "artifacts/maps/run9"
# Pełne okresy fug w zaakceptowanych źródłach 1254 × 1254.
COMIC_TILE_CROPS = {
    "komiks_stn_platform_tiles": (205, 150, 1042, 1092),
    "komiks_stn_wall_tiles": (0, 139, 1254, 1164),
}
# Pakiet i nowe wpisy w manifestach muszą się zmieścić w 20 MB z process.py.
BUDGET = 805_000


def prepare(source, item):
    category = item["category"]
    if category == "decals":
        alpha = source.convert("RGBA").getchannel("A")
        minimum, maximum = alpha.getextrema()
        if minimum != 0 or maximum < 200:
            raise ValueError(f"{item['id']}: źródło PNG wymaga przezroczystego tła")
        bounds = alpha.point(lambda value: 255 if value >= 16 else 0).getbbox()
        source = source.crop(bounds)
    elif item["id"] in ("stn_terrazzo", "stn_platform_tiles"):
        # Źródła mają po cztery pola bez fugi na brzegu. Zostają trzy pełne
        # okresy, a brzeg przechodzi przez środek pola po obu stronach.
        inset = source.width // 8
        source = source.crop((inset, inset, source.width - inset, source.height - inset))
    elif item["id"] in COMIC_TILE_CROPS:
        bounds = tuple(
            round(coordinate * dimension / 1254)
            for coordinate, dimension in zip(
                COMIC_TILE_CROPS[item["id"]], source.size * 2
            )
        )
        source = source.crop(bounds).resize(
            (item["width"], item["height"]), Image.Resampling.LANCZOS
        )
    elif category == "signs":
        source = process.black_key(source)
        bounds = source.getbbox()
        if bounds is None:
            raise ValueError(f"{item['id']}: pusty szyld")
        source = source.crop(bounds)

    image = process.gallery_texture(source, item)
    if category == "surfaces":
        if item["id"].startswith("komiks_"):
            image = ImageOps.grayscale(image).convert("RGB")
        else:
            # Ogranicza przesunięcie odcieni na styku mosiądzu i chłodnego kamienia w WebP.
            image = ImageEnhance.Color(image).enhance(0.3)
        # Wygładza najdrobniejsze ziarno przed kodowaniem, zachowując krawędzie fug.
        image = align_edge_bands(image.filter(ImageFilter.GaussianBlur(0.65)))
    return image


def build():
    standard = [item for item in process.CATALOG if item.get("set") == "stn"]
    variants = [item for item in comic.CATALOG if item.get("set") == "stn"]
    categories = [item["category"] for item in standard]
    if (
        (categories.count("surfaces"), categories.count("signs"), categories.count("decals"))
        != (3, 10, 20) or len(standard) != 33
        or {item["id"] for item in variants}
        != {f"komiks_{item['id']}" for item in standard if item["category"] == "surfaces"}
        or len(variants) != 3
    ):
        raise ValueError("Pakiet stn wymaga 3 powierzchni, 3 wariantów, 10 szyldów i 20 decali")

    groups = {category: [item for item in standard if item["category"] == category]
              for category in ("surfaces", "signs", "decals")}
    entries = groups["surfaces"] + variants + groups["signs"] + groups["decals"]
    missing = [item["id"] for item in entries if not (RAW / f"{item['id']}.png").is_file()]
    if missing:
        raise FileNotFoundError("Brak źródeł PNG: " + ", ".join(missing))

    columns, cell_width, cell_height = 4, 350, 335
    rows = (len(entries) + columns - 1) // columns
    sheet = Image.new("RGB", (columns * cell_width, rows * cell_height), "#151b29")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=16)
    encoded = []
    report = []
    for index, item in enumerate(entries):
        category = item["category"]
        with Image.open(RAW / f"{item['id']}.png") as source:
            prepared = prepare(source, item)
        data = encode(prepared, category)
        encoded.append(data)
        with Image.open(BytesIO(data)) as decoded:
            report.append(verify(decoded, item, len(data)))
            thumb = ImageOps.contain(decoded.convert("RGBA"), (cell_width - 16, cell_height - 35))
        x, y = (index % columns) * cell_width, (index // columns) * cell_height
        sheet.paste(thumb, (x + (cell_width - thumb.width) // 2,
                            y + (cell_height - 35 - thumb.height) // 2), thumb)
        draw.text((x + 12, y + cell_height - 27), item["id"], fill="white", font=font)

    total = sum(len(data) for data in encoded)
    if total > BUDGET:
        largest = sorted(report, key=lambda item: item["bytes"], reverse=True)[:5]
        raise ValueError(f"Pakiet stn przekracza budżet: {total} > {BUDGET} B. "
                         f"Największe tekstury: {[(item['id'], item['bytes']) for item in largest]}")

    updated = {process.OUT / "manifest.json": [], comic.OUT / "manifest.json": []}
    for item, data in zip(entries, encoded):
        comic_variant = item["id"].startswith("komiks_")
        pipeline = comic if comic_variant else process
        path = pipeline.destination(item)
        path.write_bytes(data)
        with Image.open(BytesIO(data)) as decoded:
            result = comic.entry(item, decoded) if comic_variant else manifest_entry(item, path, decoded)
        updated[pipeline.OUT / "manifest.json"].append(result)
    for path, batch in updated.items():
        ids = {item["id"] for item in batch}
        previous = [item for item in read(path) if item["id"] not in ids]
        write(path, previous + batch)

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    sheet.save(ARTIFACTS / "textures_sheet.png")
    write(ARTIFACTS / "textures_palette.json", {
        "totalBytes": total,
        "budgetBytes": BUDGET,
        "surfaceQuality": SURFACE_QUALITY,
        "paletteRule": COLOR_RULE,
        "files": report,
    })
    print(f"run9: {len(entries)} tekstur, {total} / {BUDGET} B, 0 zabronionych pikseli HSV")


if __name__ == "__main__":
    build()
