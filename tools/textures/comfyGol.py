"""Brakujące obrazy zestawu gol z lokalnego ComfyUI (SDXL), gdy limit Codexa jest wyczerpany.

python tools/textures/comfyGol.py [id…]   # pomija istniejące raw/<id>.png, chyba że podano id
"""
import sys

import boss2
from mtrProcedural import RAW

BASE = 'illustration, stylized video game art, bold clean shapes, '
PROMPTS = {
    'gol_hide_burnt': (1024, 1024, 'seamless texture of cooled volcanic lava crust, black brown cracked plates, thin glowing orange molten cracks between plates, top-down, evenly lit, tileable'),
    'gol_xray': (1024, 1024, 'medical x-ray radiograph of a hulking giant muscular ogre skeleton, front view, full body, huge arm bones, small skull, pale blue white bones on black background, centered, symmetrical'),
    'gol_vitals': (1216, 608, 'futuristic medical monitor user interface, green heartbeat ecg line graphs, amber bar meters, small heart scan, dark navy background, flat screen graphic, minimal, crisp'),
    'gol_specimen': (640, 1280, 'alien humanoid creature embryo curled floating in glowing green liquid inside laboratory tank, dark silhouette, tubes attached to spine, bubbles, backlit green, full body centered'),
    'gol_anatomy': (704, 1216, 'vintage anatomical chart of a giant muscular ogre figure, front view full body, ochre and olive ink drawing on aged cream paper, engraving, thin callout lines'),
    'gol_tissue': (1024, 1024, 'seamless texture of organic alien growth, olive green and ochre tendons, membranes and bulbs covering surface, evenly lit, flat, tileable'),
}
NEG = 'text, letters, words, watermark, signature, frame, border, blurry, red, pink, magenta, cyan, people, hands, low quality'
boss2.STYLE, boss2.NEGATIVE, boss2.RAW = BASE, NEG, RAW

if __name__ == '__main__':
    wanted = sys.argv[1:]
    original = boss2.workflow
    for i, (tid, (w, h, prompt)) in enumerate(PROMPTS.items()):
        if (wanted and tid not in wanted) or (not wanted and (RAW / f'{tid}.png').exists()):
            continue

        def flow(text, seed, size, w=w, h=h):
            out = original(text, seed, size)
            out['4']['inputs'].update(width=w, height=h)
            return out

        boss2.workflow = flow
        boss2.TEXTURES[tid] = {'size': max(w, h), 'prompt': prompt}
        print(boss2.generate(tid, 911 + i + 40 * len(wanted)), flush=True)
