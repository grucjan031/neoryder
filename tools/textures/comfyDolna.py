"""Murale Kamiennej Dolnej z lokalnego ComfyUI (SDXL). Obróbka i napisy: `dolna.py --only murals`.

python tools/textures/comfyDolna.py [id…]   # pomija istniejące raw/<id>.png, chyba że podano id
"""
import sys

import boss2
from mtrProcedural import RAW

BASE = 'hand painted street mural, screen print style, bold black ink outlines, flat shapes, limited palette of deep navy blue, violet, amber orange and cream, '
PROMPTS = {
    'dol_mural_bread': (1344, 704, 'many working hands passing bowls of steaming soup and loaves of bread to each other across a long table, big round amber sun with rays behind, wide symmetrical composition'),
    'dol_mural_lamps': (1536, 640, 'crowd of people seen from behind in a dark subway tunnel, each person holding up one small glowing lantern, hundreds of warm lights rising like stars into a deep navy night sky, wide composition'),
    'dol_mural_train': (1536, 640, 'old armored subway train bursting out of a tunnel towards the viewer, headlights as amber rays, workers with hammers and wrenches riding on its sides, wide symmetrical composition'),
    'dol_mural_city': (1536, 640, 'skyline of a rainy futuristic city at dawn, amber sun rising between skyscrapers, roots of a huge tree growing under the streets into subway tunnels full of small lit windows, wide composition'),
    'dol_mural_medic': (1024, 1024, 'two hands gently bandaging another hand, medical plant leaves around, amber halo circle behind, centered symmetrical composition'),
}
NEG = 'text, letters, words, numbers, watermark, signature, frame, border, blurry, photo, 3d render, red, pink, magenta, cyan, teal, nude, extra fingers, low quality'
boss2.STYLE, boss2.NEGATIVE, boss2.RAW = BASE, NEG, RAW

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    seeds = [int(a[7:]) for a in sys.argv[1:] if a.startswith('--seed=')] or [1201]
    original = boss2.workflow
    for i, (tid, (w, h, prompt)) in enumerate(PROMPTS.items()):
        if (args and tid not in args) or (not args and (RAW / f'{tid}.png').exists()):
            continue

        def flow(text, seed, size, w=w, h=h):
            out = original(text, seed, size)
            out['4']['inputs'].update(width=w, height=h)
            return out

        boss2.workflow = flow
        for seed in seeds:
            name = tid if len(seeds) == 1 else f'{tid}_{seed}'
            boss2.TEXTURES[name] = {'size': max(w, h), 'prompt': prompt}
            print(boss2.generate(name, seed + i), flush=True)
