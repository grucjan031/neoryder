"""Kontury liter szyldów kryjówki z kroju gry (Chakra Petch 700, OFL) → src/data/hub/signFont.json.

Uruchomienie: python tools/signs/font.py (wymaga fontTools). Krzywe zamienia na łamane, żeby gra nie parsowała plików czcionek.
"""
import json
import os

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
FILES = os.path.join(ROOT, "node_modules/@fontsource/chakra-petch/files")
CHARS = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻabcdefghijklmnopqrstuvwxyząćęłńóśźż"
    "0123456789.,:;!?'’\"„”()/+-–—·&%#"
)
STEPS = 4
# Strzałek krój nie ma: łamane w tych samych proporcjach (wysokość wersalików 700).
ARROW = [(0, 290), (330, 290), (330, 130), (640, 350), (330, 570), (330, 410), (0, 410)]


def area(points):
    return sum(
        a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])
    ) / 2


def inside(point, polygon):
    x, y = point
    hit = False
    for (x0, y0), (x1, y1) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def flatten(recording):
    contours, current = [], []
    for op, args in recording:
        if op == "moveTo":
            current = [args[0]]
        elif op == "lineTo":
            current.append(args[0])
        elif op == "qCurveTo":
            points = list(args)
            offs, end = points[:-1], points[-1]
            for i, control in enumerate(offs):
                last = i == len(offs) - 1
                to = end if last else tuple((a + b) / 2 for a, b in zip(control, offs[i + 1]))
                start = current[-1]
                for s in range(1, STEPS + 1):
                    t = s / STEPS
                    current.append(tuple(
                        (1 - t) ** 2 * p + 2 * t * (1 - t) * c + t * t * q
                        for p, c, q in zip(start, control, to)
                    ))
        elif op == "curveTo":
            p0, (c1, c2, p3) = current[-1], args
            for s in range(1, STEPS + 1):
                t = s / STEPS
                current.append(tuple(
                    (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d
                    for a, b, c, d in zip(p0, c1, c2, p3)
                ))
        elif op in ("closePath", "endPath"):
            points = []
            for p in current:
                q = (round(p[0]), round(p[1]))
                if not points or q != points[-1]:
                    points.append(q)
            if len(points) > 1 and points[0] == points[-1]:
                points.pop()
            if len(points) > 2:
                contours.append(points)
    return contours


def shapes(contours):
    """Każdy kształt to [obrys, otwór, ...]; współrzędne spłaszczone do [x, y, x, y...]."""
    if not contours:
        return []
    main = max(contours, key=lambda c: abs(area(c)))
    sign = 1 if area(main) > 0 else -1
    outers = [c for c in contours if area(c) * sign > 0]
    holes = [c for c in contours if area(c) * sign < 0]
    out = []
    for outer in outers:
        ring = outer if area(outer) > 0 else outer[::-1]
        own = [h if area(h) < 0 else h[::-1] for h in holes if inside(h[0], outer)]
        out.append([[v for p in c for v in p] for c in [ring, *own]])
    return out


def main():
    fonts = [
        TTFont(os.path.join(FILES, f"chakra-petch-{part}-700-normal.woff"))
        for part in ("latin", "latin-ext")
    ]
    glyphs = {" ": {"w": round(fonts[0]["hmtx"][fonts[0].getBestCmap()[32]][0]), "s": []}}
    for char in CHARS:
        for font in fonts:
            name = font.getBestCmap().get(ord(char))
            if not name:
                continue
            pen = DecomposingRecordingPen(font.getGlyphSet())
            font.getGlyphSet()[name].draw(pen)
            glyphs[char] = {"w": font["hmtx"][name][0], "s": shapes(flatten(pen.value))}
            break
        else:
            raise SystemExit(f"Brak znaku {char}")
    cap = fonts[0]["OS/2"].sCapHeight
    k = cap / 700
    turns = {"→": lambda x, y: (x, y), "←": lambda x, y: (640 - x, y), "↑": lambda x, y: (y - 30, x + 30), "↓": lambda x, y: (y - 30, 670 - x)}
    for char, turn in turns.items():
        points = [turn(*p) for p in ARROW]
        points = points if area(points) > 0 else points[::-1]
        points = [(round(x * k + 40), round(y * k)) for x, y in points]
        glyphs[char] = {"w": round((640 if char in "→←" else 640) * k + 80), "s": [[[v for p in points for v in p]]]}
    out = os.path.join(ROOT, "src/data/hub/signFont.json")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"em": fonts[0]["head"].unitsPerEm, "cap": cap, "glyphs": glyphs}, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(len(glyphs), "znaków,", os.path.getsize(out), "B")


main()
