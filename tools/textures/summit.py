"""Buduje i sprawdza tekstury szczytu z plików sum_*.png."""

from io import BytesIO
from pathlib import Path
import tempfile
from uuid import uuid4

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageOps


HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
OUT = HERE.parents[1] / "public" / "assets" / "textures" / "summit"
TILES = ("granite", "grass", "scree", "snow", "pine", "stonewall", "concrete", "planks")
SIZES = {
    "sky": (2048, 1024),
    **dict.fromkeys(TILES, (1024, 1024)),
    "granite_normal": (1024, 1024),
    "cloud": (1024, 512),
    "cloud_sea": (2048, 2048),
}
RESAMPLE = Image.Resampling.LANCZOS


def source_path(name):
    return RAW / f"sum_{name}.png"


def fitted_seam(first, last):
    """Wyznacza przejście o najmniejszej różnicy barwy między kamieniami."""
    cost = np.abs(first - last).mean(axis=2)
    span, length = cost.shape
    positions = np.arange(span)
    cost[:10] = np.inf
    cost[-10:] = np.inf
    previous = np.empty((length, span), dtype=np.int16)
    total = cost[:, 0]
    for column in range(1, length):
        steps = np.stack((np.roll(total, 1), total, np.roll(total, -1)))
        choices = steps.argmin(axis=0)
        previous[column] = positions + choices - 1
        total = steps[choices, positions] + cost[:, column]
    seam = np.empty(length, dtype=np.int16)
    seam[-1] = total.argmin()
    for column in range(length - 1, 0, -1):
        seam[column - 1] = previous[column, seam[column]]
    distance = positions[:, None] - seam
    transition = np.clip(distance / 8 + 0.5, 0, 1)
    return ((1 - np.cos(np.pi * transition)) / 2)[:, :, None]


def wrap(image, size, bands, fit_stones=False):
    """Nakłada marginesy sąsiednich kopii z łagodną zmianą wag w obu osiach."""
    width, height = size
    x_band, y_band = bands
    padded = ImageOps.fit(image, (width + 2 * x_band, height + 2 * y_band), RESAMPLE)
    pixels = np.asarray(padded, dtype=np.float32)
    for axis, length, band in ((1, width, x_band), (0, height, y_band)):
        if not band:
            continue
        rows = np.swapaxes(pixels, 0, axis)
        first, last = rows[:2 * band], rows[length:]
        if fit_stones:
            weight = fitted_seam(first, last)
        else:
            weight = (1 - np.cos(np.pi * (np.arange(2 * band) + 0.5) / (2 * band))) / 2
            weight = weight[:, None, None]
        overlap = first * weight + last * (1 - weight)
        wrapped = np.concatenate((overlap[band:], rows[2 * band:length], overlap[:band]))
        pixels = np.swapaxes(wrapped, 0, axis)
    return Image.fromarray(np.round(pixels).astype(np.uint8))


def palette(image, name):
    if name in ("concrete", "planks", "stonewall"):
        return ImageOps.grayscale(image).convert("RGB")

    hsv = np.array(image.convert("HSV"))
    hue = hsv[:, :, 0].astype(np.float32) * (360 / 255)
    for mask, target in (
        ((hue < 28) | (hue >= 335), 42),
        ((hue >= 153) & (hue <= 211), 226),
        ((hue >= 273) & (hue < 335), 237),
    ):
        hsv[:, :, 0][mask] = round(target * 255 / 360)
    return Image.fromarray(hsv, mode="HSV").convert("RGB")


def save_webp(image, name):
    encoded = BytesIO()
    image.save(encoded, "WEBP", quality=85, method=6, exact=True)
    path = OUT / f"{name}.webp"
    with Image.open(encoded) as decoded:
        if check_palette(decoded):
            # Podpróbkowanie chromy może ponownie wprowadzić barwy zarezerwowane.
            corrected = palette(decoded, name)
            corrected.save(path, "WEBP", lossless=True, method=6)
            print(f"{name}: korekta palety po kompresji Q85 i bezstratny zapis")
        else:
            path.write_bytes(encoded.getvalue())


def normal_map(granite):
    height = np.asarray(granite.convert("L"), dtype=np.float32) / 255
    left = np.roll(height, 1, axis=1)
    right = np.roll(height, -1, axis=1)
    above = np.roll(height, 1, axis=0)
    below = np.roll(height, -1, axis=0)
    dx = right - left
    dy = below - above
    dx = (2 * dx + np.roll(dx, 1, axis=0) + np.roll(dx, -1, axis=0)) / 8
    dy = (2 * dy + np.roll(dy, 1, axis=1) + np.roll(dy, -1, axis=1)) / 8
    # Dodatni Y mapy stycznej wskazuje w górę obrazu (konwencja OpenGL).
    vectors = np.stack((-dx, dy, np.full_like(dx, 0.6)), axis=2)
    vectors /= np.linalg.norm(vectors, axis=2, keepdims=True)
    return Image.fromarray(np.round((vectors + 1) * 127.5).astype(np.uint8))


def cloud_sprite(source, size):
    alpha = source.convert("RGBA").getchannel("A")
    if alpha.getextrema() == (255, 255):
        raise ValueError("Chmura źródłowa nie ma przezroczystości")
    # Przenosi modelunek z jasności źródła do gęstości białej mgły.
    alpha = ImageChops.multiply(alpha, source.convert("L"))
    alpha = ImageOps.contain(alpha, (size[0] - 16, size[1] - 16), RESAMPLE)
    pixels = np.asarray(alpha, dtype=np.float32)
    for axis, length in enumerate(pixels.shape):
        distance = np.minimum(np.arange(length), np.arange(length)[::-1])
        feather = (1 - np.cos(np.pi * np.clip(distance / 28, 0, 1))) / 2
        pixels = pixels * (feather[:, None] if axis == 0 else feather)
    alpha = Image.fromarray(np.round(pixels).astype(np.uint8))
    result = Image.new("RGBA", size, (255, 255, 255, 0))
    padded = Image.new("L", size)
    padded.paste(alpha, ((size[0] - alpha.width) // 2, (size[1] - alpha.height) // 2))
    result.putalpha(padded)
    return result


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size in SIZES.items():
        if name == "granite_normal":
            with Image.open(OUT / "granite.webp") as granite:
                image = normal_map(granite)
            image.save(source_path(name))
        else:
            with Image.open(source_path(name)) as source:
                if name == "cloud":
                    image = cloud_sprite(source, size)
                else:
                    bands = (80, 0) if name == "sky" else (36, 36)
                    if name == "cloud_sea":
                        bands = (160, 160)
                    fit_stones = name in ("scree", "stonewall")
                    if fit_stones:
                        bands = (96, 96)
                    image = palette(wrap(source.convert("RGB"), size, bands, fit_stones), name)
        save_webp(image, name)


def check_palette(image):
    hsv = np.asarray(image.convert("RGB").convert("HSV"))
    hue = hsv[:, :, 0].astype(np.float32) * (360 / 255)
    chromatic = (hsv[:, :, 1] >= 36) & (hsv[:, :, 2] >= 16)
    reserved = (
        (hue < 23) | (hue >= 342)
        | ((hue >= 163) & (hue <= 204))
        | ((hue >= 280) & (hue < 342))
    )
    return np.count_nonzero(chromatic & reserved)


def verify_and_preview():
    preview_prefix = Path(tempfile.gettempdir()) / f"neoryder-summit-{uuid4().hex[:8]}"
    print(f"Preview prefix: {preview_prefix}", flush=True)
    errors = []
    sheet = Image.new("RGB", (1200, 4 * 275), "#1b2029")
    labels = ImageDraw.Draw(sheet)
    for index, (name, size) in enumerate(SIZES.items()):
        with Image.open(source_path(name)) as source:
            source.verify()
            print(f"sum_{name}.png {source.width}x{source.height} {source.mode}")
            if source.format != "PNG":
                errors.append(f"{name}: invalid source format")
        with Image.open(OUT / f"{name}.webp") as source:
            image = source.copy()
            required_mode = "RGBA" if name == "cloud" else "RGB"
            if source.format != "WEBP" or image.size != size or image.mode != required_mode:
                errors.append(f"{name}: invalid output format, dimensions or mode")

        forbidden = check_palette(image)
        if forbidden:
            errors.append(f"{name}: {forbidden} reserved-color pixels")

        width, height = size
        if name == "cloud":
            alpha = np.asarray(image.getchannel("A"))
            border = np.concatenate((alpha[0], alpha[-1], alpha[:, 0], alpha[:, -1]))
            rgb = np.asarray(image.convert("RGB"))
            if border.any() or alpha.max() < 128 or rgb[alpha > 0].min() < 248:
                errors.append(f"{name}: expected white fog with alpha fading to zero")
            preview = Image.new("RGB", size, "#202735")
            preview.paste(image, mask=image.getchannel("A"))
            preview.save(f"{preview_prefix}-cloud-alpha.png")
        else:
            pixels = np.asarray(image, dtype=np.int16)
            axes = (1,) if name == "sky" else (1, 0)
            for axis in axes:
                rows = np.swapaxes(pixels, 0, axis)
                seam = np.abs(rows[0] - rows[-1]).mean()
                nearby = np.abs(np.diff(rows, axis=0)).mean()
                print(f"  {name} axis {axis} seam={seam:.2f} mean neighbor={nearby:.2f}")
                if seam > max(2.0, nearby * 1.5):
                    errors.append(f"{name}: edge mismatch on axis {axis}")
            repeats_y = len(axes)
            preview = Image.new("RGB", (2 * width, repeats_y * height))
            for x in (0, width):
                for y in range(repeats_y):
                    preview.paste(image, (x, y * height))
            preview.save(f"{preview_prefix}-{name}-2x{repeats_y}.png")
        print(f"{name}.webp {width}x{height} {image.mode} reserved={forbidden}", flush=True)
        preview.thumbnail((393, 250), RESAMPLE)
        x, y = 400 * (index % 3), 275 * (index // 3)
        sheet.paste(preview, (x + (400 - preview.width) // 2, y))
        labels.text((x + 8, y + 253), name, fill="white")
    sheet.save(f"{preview_prefix}-contact.png")
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    build()
    verify_and_preview()
