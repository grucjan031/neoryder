"""Tekstury pustostanu (run20, zestaw pst), wygenerowane wbudowanym imagegen.

python tools/textures/pst.py [--partial]

Źródła: raw/<id>.png. Powierzchnie są kafelkowane jak w bio/brk;
graffiti zachowują alfę w folderze posters (textureFolder: "posters").
"""

from io import BytesIO
import sys

from PIL import Image, ImageOps

import dc


_prepare = dc.prepare
_encode = dc.encode
_verify = dc.verify


def prepare(source, item):
    if item.get("transparent"):
        if "A" not in source.getbands():
            raise ValueError(f"{item['id']}: źródło graffiti wymaga kanału alfa")
        image = ImageOps.fit(
            source.convert("RGBA"), (item["width"], item["height"]), Image.Resampling.LANCZOS
        )
        # Mgła sprayu ma też alfę poniżej 16: koryguj RGB całego obrazu,
        # zachowując oryginalną miękką przezroczystość.
        alpha = image.getchannel("A")
        corrected = dc.clamp_reserved_hsv(image.convert("RGB"))
        corrected.putalpha(alpha)
        return corrected
    return _prepare(source, item)


def encode(image, item):
    if not item.get("transparent"):
        data = _encode(image, item)
        with Image.open(BytesIO(data)) as decoded:
            _, masks = dc.run6.reserved_colors(decoded)
            if not any(mask.any() for mask in masks.values()):
                return data
    # Stratny WebP może przywrócić odcienie z szerokich pasm czerwieni,
    # turkusu i różu, mimo zaliczenia węższej kontroli §6.2.
    out = BytesIO()
    image.save(out, "WEBP", lossless=True, method=6, exact=True)
    return out.getvalue()


def verify(decoded, item, size_bytes):
    _, masks = dc.run6.reserved_colors(decoded)
    forbidden = {name: int(mask.sum()) for name, mask in masks.items()}
    if any(forbidden.values()):
        raise ValueError(f"{item['id']}: zabronione kolory {forbidden}")
    if item.get("transparent"):
        # Walidacja jak dla dekala, ale ścieżka i katalog pozostają posters.
        report = _verify(decoded, {**item, "category": "decals"}, size_bytes)
        report["category"] = item["category"]
        return report
    return _verify(decoded, item, size_bytes)


if __name__ == "__main__":
    dc.prepare = prepare
    dc.encode = encode
    dc.verify = verify
    dc.build("--partial" in sys.argv, dc.process.HERE / "pst-prompts.json")
