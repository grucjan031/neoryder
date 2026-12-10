"""Tekstury zainfekowanej symulacji (boss4, zestaw inf) z lokalnego ComfyUI (SDXL).

python tools/textures/comfyInf.py [id…]   # obrazy do raw/, pomija istniejące, chyba że podano id
python tools/textures/comfyInf.py --build # WebP do public/assets/textures/sim/
"""
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

import boss2
from mtrProcedural import RAW

BASE = 'illustration, stylized video game art, bold clean shapes, '
PROMPTS = {
    'inf_floor_tile': (1024, 1024, 'single dark obsidian hexagonal sci-fi floor plate seen straight from above, fills the frame, engraved circuit traces, black charred surface, branching cracks glowing molten orange, burnt edges, evenly lit, flat'),
    'inf_lava': (1024, 1024, 'seamless texture of molten lava sea from above, bright orange yellow liquid rivers between large dark cooled crust islands, swirling flow, evenly lit, tileable'),
    'inf_shell': (1024, 1024, 'seamless texture of black volcanic obsidian virus armor, faceted dark purple black plates, thin glowing orange molten veins, hexagonal cell pattern, evenly lit, tileable'),
    'inf_void_sky': (1536, 768, 'panorama of a burning digital storm sky, dark violet black clouds lit from below by orange fire glow, ember streaks, distant smoke columns, dark top, glowing orange horizon, epic matte painting, no ground'),
    'inf_monolith_panel': (640, 1280, 'tall dark server monolith front panel, black metal, melted and burnt, molten orange cracks dripping down, dead circuit lines, small amber lights, flat front view, fills the frame'),
}
NEG = 'text, letters, words, watermark, signature, blurry, crimson, pink, magenta, cyan, people, hands, sun, low quality'
SIZE = {'inf_void_sky': (2048, 1024), 'inf_monolith_panel': (512, 1024)}
TILE = {'inf_lava', 'inf_shell'}
OUT = Path(__file__).resolve().parents[2] / 'public/assets/textures/sim'
boss2.STYLE, boss2.NEGATIVE, boss2.RAW = BASE, NEG, RAW


def blend_edges(img, band, axes):
    """Zszywa krawędzie: pas przy brzegu przechodzi w obraz przesunięty o połowę."""
    w, h = img.size
    for horizontal in axes:
        shift = (w // 2, 0) if horizontal else (0, h // 2)
        rolled = Image.new('RGB', img.size)
        for dx in (0, -w):
            for dy in (0, -h):
                rolled.paste(img, (shift[0] + dx, shift[1] + dy))
        mask = Image.new('L', img.size, 255)
        n = int((w if horizontal else h) * band)
        px = mask.load()
        for a in range(n):
            v = int(255 * a / n)
            for b in range(h if horizontal else w):
                for c in (a, (w if horizontal else h) - 1 - a):
                    px[(c, b) if horizontal else (b, c)] = v
        img = Image.composite(img, rolled, mask.filter(ImageFilter.GaussianBlur(3)))
    return img


def calm_red(img):
    """Czerwień jest zarezerwowana dla wrogów: odcienie poniżej pomarańczu przesuwa do bursztynu."""
    h, s, v = img.convert('HSV').split()
    h = h.point(lambda x: 14 + x // 3 if x < 14 else (14 if x > 235 else x))
    return Image.merge('HSV', (h, s, v)).convert('RGB')


def build():
    for tid, (w, h, _) in PROMPTS.items():
        img = Image.open(RAW / f'{tid}.png').convert('RGB').resize(SIZE.get(tid, (1024, 1024)), Image.LANCZOS)
        if tid == 'inf_monolith_panel':
            img = img.crop((110, 40, 400, 930)).resize(SIZE[tid], Image.LANCZOS)
        if tid in TILE:
            img = blend_edges(img, 0.16, (True, False))
        if tid == 'inf_void_sky':
            img = blend_edges(img, 0.12, (True,))
        img = ImageEnhance.Contrast(calm_red(img)).enhance(1.08)
        img.save(OUT / f'{tid}.webp', quality=84, method=6)
        print(tid, (OUT / f'{tid}.webp').stat().st_size)


if __name__ == '__main__':
    wanted = [a for a in sys.argv[1:] if a != '--build']
    original = boss2.workflow
    for i, (tid, (w, h, prompt)) in enumerate(PROMPTS.items()):
        if '--build' in sys.argv or (wanted and tid not in wanted) or (not wanted and (RAW / f'{tid}.png').exists()):
            continue

        def flow(text, seed, size, w=w, h=h):
            out = original(text, seed, size)
            out['4']['inputs'].update(width=w, height=h)
            return out

        boss2.workflow = flow
        boss2.TEXTURES[tid] = {'size': max(w, h), 'prompt': prompt}
        print(boss2.generate(tid, 1411 + i + 40 * len(wanted)), flush=True)
    if '--build' in sys.argv:
        build()
