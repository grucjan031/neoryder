"""Napisy kredą i freski Akademii Kurogane (run11) oraz mural oceanarium (run13).

python tools/textures/run11life.py [katalog z obrazami]
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parents[2] / "public/assets/textures/decals"
W, H = 1160, 820
CHALK, AMBER, SAGE = (238, 236, 222), (240, 196, 110), (168, 206, 176)


def font(size):
    for name in ("segoeprb.ttf", "segoepr.ttf", "comicbd.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise OSError("Brak czcionki.")


def write(d, x, y, text, size, fill=CHALK, width=W - 60):
    while d.textlength(text, font=font(size)) > width:
        size -= 2
    d.text((x, y), text, font=font(size), fill=fill)


def gratitude(d):
    write(d, 60, 30, "Dziękuję firmie za:", 84, AMBER)
    for i, t in enumerate(("1. ławkę", "2. światło (do 20:00)", "3. powietrze", "4. to pytanie")):
        write(d, 110, 170 + i * 120, t, 74)
    for i in range(14):
        x = 760 + (i % 7) * 46 + (i // 7) * 6
        y = 560 + (i // 7) * 110
        d.line([(x, y), (x - 6, y + 80)] if i % 7 < 6 else [(x - 300, y + 60), (x - 20, y + 10)], fill=SAGE, width=9)


def memory(d):
    write(d, 60, 30, "Wspomnienie = dane", 88, AMBER)
    write(d, 60, 160, "dane = własność firmy", 80)
    for i, t in enumerate(("mama", "dom", "pies")):
        x = 90 + i * 350
        d.rounded_rectangle((x, 340, x + 280, 500), 24, outline=CHALK, width=9)
        write(d, x + 40, 370, t, 74, width=220)
        d.line((x - 15, 520, x + 295, 325), fill=AMBER, width=11)
    write(d, 60, 610, "zadanie: skreśl zbędne", 78, SAGE)


def map_sketch(d):
    write(d, 60, 30, "Gdzie mieszkasz?", 90, AMBER)
    write(d, 60, 160, "(wpisz tylko numer sektora)", 58)
    d.line([(80, 700), (330, 420), (610, 560), (900, 330), (1090, 460)], fill=SAGE, width=13, joint="curve")
    for x, y in ((330, 420), (610, 560), (900, 330)):
        d.ellipse((x - 34, y - 34, x + 34, y + 34), outline=CHALK, width=9)
    d.polygon([(650, 700), (720, 620), (790, 700)], outline=CHALK, width=9)
    d.rectangle((665, 700, 775, 780), outline=CHALK, width=9)
    write(d, 810, 690, "← tu był dom", 52, AMBER, 330)


def choir(d):
    write(d, 60, 30, "wdech – FIRMA – wydech", 82, AMBER)
    for row in range(2):
        top = 240 + row * 270
        for i in range(5):
            d.line((60, top + i * 34, 1100, top + i * 34), fill=CHALK, width=5)
        for i in range(8):
            x, y = 130 + i * 122, top + 102  # jeden dźwięk przez całą pieśń
            if row == 1 and i == 5:
                y -= 102
            d.ellipse((x, y, x + 46, y + 34), fill=AMBER if row == 1 and i == 5 else CHALK)
            d.line((x + 44, y + 16, x + 44, y - 92), fill=CHALK, width=8)
    write(d, 60, 720, "kto zaśpiewał inaczej?", 60, SAGE)


def punishment(d):
    for i in range(8):
        write(d, 50, 14 + i * 98, "Nie będę pytać dlaczego." if i < 7 else "Nie będę pytać dl", 72, CHALK if i < 7 else AMBER)


def chalk(row, draw):
    im = Image.new("RGBA", (W, H), (*CHALK, 0))
    draw(ImageDraw.Draw(im))
    rng = random.Random(1100 + row)
    dust = Image.new("L", (W // 3, H // 3))
    dust.putdata([rng.choice((150, 215, 255, 255)) for _ in range(dust.width * dust.height)])
    dust = dust.resize((W, H)).filter(ImageFilter.GaussianBlur(0.7))
    alpha = Image.composite(dust, Image.new("L", (W, H), 0), im.getchannel("A"))
    im.putalpha(alpha)
    im.save(OUT / f"ak_kreda_{row}.webp", quality=88, method=6)


def paintings(folder):
    for name in ("ak_mural_founders", "ak_mural_exam", "oc_mural_depth"):
        source = Path(folder) / f"{name}.png"
        if not source.exists():
            continue
        im = Image.open(source).convert("RGB")
        h = min(im.height, im.width // 2)
        top = (im.height - h) // 2
        im.crop((0, top, im.width, top + h)).resize((1280, 640), Image.LANCZOS).save(
            OUT / f"{name}.webp", quality=88, method=6)


def parquet():
    """Klepka w jodełkę z ciemnymi fugami; kafel 8 × 8 pól, klepka 4 × 1."""
    n, u = 1024, 128
    rng = random.Random(64)
    im = Image.new("RGB", (n, n), (44, 30, 22))
    tones = ((206, 160, 112), (190, 142, 96), (176, 128, 84), (214, 172, 124), (160, 114, 76))

    def plank(x, y, w, h):
        tone = rng.choice(tones)
        # Obrys zawija się przez krawędź kafla, stąd dziewięć kopii.
        grain = [(rng.uniform(0.15, 0.85), rng.uniform(0, 0.4), rng.uniform(0.6, 1)) for _ in range(5)]
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                x0, y0 = x * u + ox, y * u + oy
                if x0 + w * u < 0 or y0 + h * u < 0 or x0 > n or y0 > n:
                    continue
                d.rectangle((x0 + 4, y0 + 4, x0 + w * u - 5, y0 + h * u - 5), fill=tone)
                line = tuple(int(c * 0.84) for c in tone)
                for at, a, b in grain:
                    if w > h:
                        d.line((x0 + a * w * u + 8, y0 + at * u, x0 + b * w * u - 8, y0 + at * u), fill=line, width=4)
                    else:
                        d.line((x0 + at * u, y0 + a * h * u + 8, x0 + at * u, y0 + b * h * u - 8), fill=line, width=4)

    d = ImageDraw.Draw(im)
    for y in range(8):
        plank(y, y, 4, 1)
        plank((y + 4) % 8, y - 3, 1, 4)
    im.save(OUT.parent / "surfaces/ak_parquet.webp", quality=88, method=6)


if __name__ == "__main__":
    parquet()
    for i, fn in enumerate((gratitude, memory, map_sketch, choir, punishment)):
        chalk(i, fn)
    if len(sys.argv) > 1:
        paintings(sys.argv[1])
