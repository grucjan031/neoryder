"""Farba na posadzce kryjówki: linie i napisy prowadzące do pomieszczeń (własne, proceduralne).

python tools/textures/hideoutPaint.py
Jeden atlas 1024x2048 z ośmioma pasami po 256 px, czytany przez `textureBand`: pas 0 to cztery
odcinki linii po 64 px, pasy 1–7 to napisy. Biel; kolor nadaje `tint` w układzie.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
TEXTURES = ROOT / "public/assets/textures"
FONT = ROOT / "public/assets/fonts/Rajdhani-SemiBold.ttf"
W, BAND = 1024, 256
LABELS = ["BAR", "POLIGON", "RADIO", "POMPY", "KUŹNIA", "NIE BIEGAĆ", "STASIU."]
rng = np.random.default_rng(2212)


def noise(w, h, cell):
    small = rng.random((h // cell + 2, w // cell + 2)) * 255
    img = Image.fromarray(small.astype("uint8")).resize((w + 2 * cell, h + 2 * cell), Image.BICUBIC)
    return np.asarray(img)[cell:cell + h, cell:cell + w] / 255


def wear(w, h):
    """Zdarta farba: duże łysiny, drobne ziarno i rysy wzdłuż kierunku chodzenia."""
    n = 0.5 * noise(w, h, 64) + 0.3 * noise(w, h, 16) + 0.2 * noise(w, h, 4)
    # Linie (pierwszy pas) schodzą butami szybciej niż napisy obok nich.
    bald = np.where(np.arange(h)[:, None] < BAND, 0.36, 0.3)
    keep = np.clip((n - bald) / 0.1, 0, 1)
    scratches = Image.new("L", (w, h), 255)
    d = ImageDraw.Draw(scratches)
    for _ in range(w * h // 9000):
        x, y = rng.integers(0, w), rng.integers(0, h)
        dx, dy = rng.integers(-70, 70), rng.integers(-14, 14)
        d.line([(x, y), (x + dx, y + dy)], fill=int(rng.integers(0, 120)), width=int(rng.integers(1, 4)))
    return keep * np.asarray(scratches) / 255 * (0.8 + 0.2 * noise(w, h, 8))


def label(text):
    """Szablon: wersaliki z mostkami i strzałka „prosto” po lewej."""
    img = Image.new("L", (W, BAND), 0)
    d = ImageDraw.Draw(img)
    arrow = text not in ("NIE BIEGAĆ", "STASIU.")
    size = 230
    left = 210 if arrow else 30
    while True:
        font = ImageFont.truetype(str(FONT), size)
        x0, y0, x1, y1 = d.textbbox((0, 0), text, font=font, stroke_width=5)
        if x1 - x0 <= W - left - 30 and y1 - y0 <= BAND - 34:
            break
        size -= 4
    x = left if arrow else (W - (x1 - x0)) // 2
    d.text((x - x0, (BAND - (y1 - y0)) // 2 - y0), text, font=font, fill=255, stroke_width=5, stroke_fill=255)
    if arrow:
        d.polygon([(105, 26), (180, 116), (128, 116), (128, 230), (82, 230), (82, 116), (30, 116)], fill=255)
        for cx in range(left + 58, W, 118):  # mostki szablonu
            d.rectangle([cx, 0, cx + 7, BAND], fill=0)
        d.rectangle([0, 150, 200, 158], fill=0)
    else:  # malowane pędzlem: nierówny brzeg
        jitter = (noise(W, BAND, 32) * 10).astype(int)
        a = np.asarray(img)
        yy = np.clip(np.arange(BAND)[:, None] + jitter - 5, 0, BAND - 1)
        img = Image.fromarray(a[yy, np.arange(W)[None, :]])
    return img


def main():
    alpha = np.zeros((BAND * 8, W))
    for i in range(4):
        strip = np.zeros((64, W))
        edge = 7 + (noise(W, 64, 32)[0] * 4).astype(int)
        for x in range(W):
            strip[edge[x]:64 - edge[-x - 1], x] = 1
        alpha[i * 64:(i + 1) * 64] = strip
    for i, text in enumerate(LABELS, 1):
        alpha[i * BAND:(i + 1) * BAND] = np.asarray(label(text)) / 255
    alpha *= wear(W, BAND * 8)
    a = Image.fromarray((alpha * 235).astype("uint8")).filter(ImageFilter.GaussianBlur(0.7))
    shade = (205 + 50 * noise(W, BAND * 8, 32)).astype("uint8")
    out = Image.merge("RGBA", [Image.fromarray(shade)] * 3 + [a])
    path = TEXTURES / "decals/kz_floor_paint.webp"
    out.save(path, "WEBP", quality=88, method=6, exact=True)
    manifest = TEXTURES / "manifest.json"
    raw = manifest.read_bytes().decode("utf-8")
    data = json.loads(raw)
    items = data if isinstance(data, list) else next(v for v in data.values() if isinstance(v, list))
    items[:] = [t for t in items if t["id"] != "kz_floor_paint"]
    items.append({
        "id": "kz_floor_paint", "category": "decals", "path": "decals/kz_floor_paint.webp",
        "width": W, "height": BAND * 8, "dominantColor": "#e6e6e6",
        "description": "Farba na posadzce: linie i napisy prowadzące do pomieszczeń (atlas pasów)",
        "bytes": path.stat().st_size,
    })
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    manifest.write_bytes((text.replace("\n", "\r\n") if "\r\n" in raw else text).encode("utf-8"))


if __name__ == "__main__":
    main()
