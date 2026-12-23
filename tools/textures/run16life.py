"""Mozaiki, emblemat posadzki i szyld biura rzeczy znalezionych stacji Rondo Zenit (run16).

python tools/textures/run16life.py [katalog z obrazami mozaik]
"""
import sys
from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw

from mtrProcedural import INK, NAVY, WHITE, YELLOW, font, sign

ROOT = Path(__file__).resolve().parents[2] / "public/assets/textures"
AMBER, BLUE, VIOLET = (226, 160, 58), (84, 118, 196), (124, 100, 190)


def rose():
    """Słońce w zenicie: tarcza z promieniami i pierścieniem linii 2."""
    n, c = 2048, 1024
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    disc = lambda r, fill: d.ellipse((c - r, c - r, c + r, c + r), fill=fill)
    disc(1010, NAVY)
    disc(960, (226, 222, 206))
    disc(900, NAVY)
    for i in range(24):
        a, w = i * pi / 12, 0.075
        tone = (AMBER, VIOLET, BLUE)[0 if i % 2 == 0 else 1 + (i // 2) % 2]
        far = 870 if i % 2 == 0 else 740
        d.polygon([(c + cos(a - w) * 400, c + sin(a - w) * 400),
                   (c + cos(a) * far, c + sin(a) * far),
                   (c + cos(a + w) * 400, c + sin(a + w) * 400)], fill=tone)
    disc(400, (226, 222, 206))
    disc(355, YELLOW)
    d.text((c, c + 10), "2", font=font(520), fill=NAVY, anchor="mm")
    im.resize((1024, 1024), Image.LANCZOS).save(
        ROOT / "decals/mtr_floor_rose.webp", quality=90, method=6)


def guide(name, tone):
    """Pas prowadzący na peron: kolor linii z jasnymi grotami."""
    im = Image.new("RGBA", (256, 1024), (*tone, 255))
    d = ImageDraw.Draw(im)
    for y in range(64, 1024, 256):
        d.line([(48, y + 90), (128, y + 10), (208, y + 90)], fill=WHITE, width=34, joint="curve")
    d.rectangle((0, 0, 14, 1024), fill=INK)
    d.rectangle((242, 0, 256, 1024), fill=INK)
    im.resize((128, 512), Image.LANCZOS).save(ROOT / f"decals/mtr_guide_{name}.webp", quality=88, method=6)


def mosaics(folder):
    for name in ("sun", "port"):
        source = Path(folder) / f"mtr_mosaic_{name}.png"
        if not source.exists():
            continue
        im = Image.open(source).convert("RGB")
        h = min(im.height, im.width // 2)
        top = (im.height - h) // 2
        im.crop((0, top, im.width, top + h)).resize((1280, 640), Image.LANCZOS).save(
            ROOT / f"posters/mtr_mosaic_{name}.webp", quality=88, method=6)


if __name__ == "__main__":
    rose()
    guide("amber", AMBER)
    guide("blue", BLUE)
    sign(2048, 512, "Rzeczy znalezione", "odbiór tylko z dowodem i dobrym alibi", icon="?").resize(
        (1024, 256), Image.LANCZOS).save(ROOT / "posters/mtr_sign_lost.webp", quality=90, method=6)
    if len(sys.argv) > 1:
        mosaics(sys.argv[1])
