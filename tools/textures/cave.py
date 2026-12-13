"""Buduje tekstury jaskini boss6 i zapisuje podglądy w katalogu tymczasowym."""

from pathlib import Path
import tempfile
from uuid import uuid4

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageOps

from summit import check_palette, normal_map, wrap


HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
OUT = HERE.parents[1] / "public" / "assets" / "textures" / "cave"
SQUARE = (1024, 1024)
SURFACES = ("rock", "flowstone", "floor", "grate", "tarp", "cables")
SIZES = {
    **dict.fromkeys(SURFACES, SQUARE),
    "cables": (1024, 512),
    "rock_normal": SQUARE,
    "floor_normal": SQUARE,
    "drip": (512, 1024),
}
RESAMPLE = Image.Resampling.LANCZOS


def source_path(name):
    return RAW / f"cav_{name}.png"


def surface(source, name):
    image = source.convert("RGB")
    if name == "grate":
        # Zakładki wypadają wewnątrz otworów o zgodnej fazie na obu osiach.
        image = image.crop((51, 25, 1202, 1228)).resize((1046, 1044), RESAMPLE)
        bands = (11, 10)
    elif name == "cables":
        bands = (64, 0)
    elif name == "floor":
        bands = (96, 96)
    else:
        bands = (88, 88)
    tile = wrap(image, SIZES[name], bands, fit_stones=name in ("rock", "floor"))
    if name == "cables":
        return tile.convert("L").convert("RGB")
    return correct_palette(tile)


def correct_palette(image):
    # Zachowuje luminancję materiału, przesuwając przebarwienia poza kolory gry.
    hsv = np.array(image.convert("HSV"))
    hue = hsv[:, :, 0] * (360 / 255)
    for mask, target in (
        ((hue < 29) | (hue >= 334), 42),
        ((hue >= 154) & (hue <= 212), 225),
        ((hue >= 273) & (hue < 334), 248),
    ):
        hsv[:, :, 0][mask] = round(target * 255 / 360)
    return Image.frombytes("HSV", image.size, hsv.tobytes()).convert("RGB")


def drip(source):
    if "A" not in source.getbands() or source.getchannel("A").getextrema()[0] == 255:
        raise ValueError("Źródłowy zaciek wymaga przezroczystości")
    layer = ImageOps.fit(source.convert("RGBA"), SIZES["drip"], RESAMPLE)
    alpha = np.asarray(
        ImageChops.multiply(layer.getchannel("A"), layer.convert("L")), dtype=np.float32
    )
    for axis, length in enumerate(alpha.shape):
        distance = np.minimum(np.arange(length), np.arange(length)[::-1])
        feather = (1 - np.cos(np.pi * np.clip(distance / 48, 0, 1))) / 2
        alpha *= feather[:, None] if axis == 0 else feather
    result = Image.new("RGBA", layer.size, (255, 255, 255, 0))
    result.putalpha(Image.fromarray(np.round(alpha).astype(np.uint8)))
    return result


def save_webp(image, name):
    path = OUT / f"{name}.webp"
    # Podpróbkowanie chromy w trybie stratnym tworzy szwy w mapach wektorowych.
    image.save(path, "WEBP", quality=85, method=6, exact=True, lossless=name.endswith("_normal"))
    if name in SURFACES:
        with Image.open(path) as decoded:
            corrected = correct_palette(decoded) if check_palette(decoded) else None
        if corrected is not None:
            # Zapis bezstratny utrwala korektę barw powstałych po kompresji Q85.
            corrected.save(path, "WEBP", lossless=True, method=6)
            print(f"{name}: palette corrected after Q85")


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in SURFACES:
        with Image.open(source_path(name)) as source:
            tile = surface(source, name)
        save_webp(tile, name)
        if name in ("rock", "floor"):
            normal_name = f"{name}_normal"
            normal = normal_map(tile)
            normal.save(source_path(normal_name))
            save_webp(normal, normal_name)
    with Image.open(source_path("drip")) as source:
        save_webp(drip(source), "drip")


def verify_and_preview():
    previews = Path(tempfile.gettempdir()) / f"neoryder-cave-{uuid4().hex[:8]}"
    print(f"Preview prefix: {previews}")
    errors = []
    sheet = Image.new("RGB", (1320, 1380), "#22242a")
    labels = ImageDraw.Draw(sheet)
    for index, (name, size) in enumerate(SIZES.items()):
        with Image.open(source_path(name)) as raw:
            print(f"cav_{name}.png {raw.width}x{raw.height} {raw.mode}")
            if raw.format != "PNG":
                errors.append(f"{name}: invalid source format")
            raw.verify()

        with Image.open(OUT / f"{name}.webp") as encoded:
            mode = "RGBA" if name == "drip" else "RGB"
            if encoded.format != "WEBP" or encoded.size != size or encoded.mode != mode:
                errors.append(f"{name}: invalid output format, dimensions or mode")
            image = encoded.copy()

        forbidden = check_palette(image)
        if forbidden:
            errors.append(f"{name}: {forbidden} reserved-color pixels")

        width, height = size
        if name == "drip":
            alpha = np.asarray(image.getchannel("A"))
            border = np.concatenate((alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]))
            colors = np.asarray(image.convert("RGB"))[alpha > 0]
            if border.any() or alpha.max() < 128 or colors.min(initial=255) < 248:
                errors.append(f"{name}: expected white streaks with alpha fading to zero")
            preview = Image.new("RGB", size, "#34373d")
            preview.paste(image, mask=image.getchannel("A"))
            preview.save(f"{previews}-drip-alpha.png")
        else:
            pixels = np.asarray(image, dtype=np.int16)
            for axis, label in ((1, "X"), (0, "Y")):
                if name == "cables" and axis == 0:
                    continue
                rows = np.swapaxes(pixels, 0, axis)
                seam = np.abs(rows[0] - rows[-1]).mean()
                nearby = np.abs(np.diff(rows, axis=0)).mean()
                print(f"  {name} {label}: seam={seam:.2f} neighbor={nearby:.2f}")
                if seam > max(2.0, nearby * 1.5):
                    errors.append(f"{name}: edge mismatch on {label}")
            preview = Image.new("RGB", (2 * width, 2 * height))
            for x in (0, width):
                for y in (0, height):
                    preview.paste(image, (x, y))
            preview.save(f"{previews}-{name}-2x2.png")
        print(f"{name}.webp {width}x{height} {image.mode} reserved={forbidden}")
        preview.thumbnail((430, 430), RESAMPLE)
        x, y = 440 * (index % 3), 460 * (index // 3)
        sheet.paste(preview, (x + (440 - preview.width) // 2, y))
        labels.text((x + 5, y + 435), name, fill="white")
    sheet.save(f"{previews}-contact.png")
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    build()
    verify_and_preview()
