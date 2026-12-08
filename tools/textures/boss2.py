"""Tekstury boss2 (złomowisko + mech Kurogane Arms) z lokalnego ComfyUI (SDXL).

  python tools/textures/boss2.py gen [--ids a b] [--seed N]   # generuje PNG do raw/boss2/
  python tools/textures/boss2.py build                        # WebP do public/assets/textures/surfaces/

ComfyUI: http://127.0.0.1:8188 (checkpoint RealVisXL_V4.0). Generacja jest sekwencyjna.
Obróbka: kafelkowanie (mieszanie z obrazem przesuniętym o pół), desaturacja pasm zakazanych
(czerwień, cyan, magenta) do brązu i szarości, skala do docelowego rozmiaru.
"""
import argparse
import json
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'tools/textures/raw/boss2'
OUT = ROOT / 'public/assets/textures/surfaces'
COMFY = 'http://127.0.0.1:8188'
CKPT = 'RealVisXL_V4.0.safetensors'

STYLE = (
    'seamless tileable game texture, flat orthographic top-down view, evenly lit, '
    'no perspective, no shadows, high detail, 4k material scan'
)
NEGATIVE = (
    'perspective, horizon, sky, objects, people, text, letters, watermark, logo, border, '
    'frame, vignette, red, cyan, magenta, pink, neon, glow, blurry'
)

TEXTURES = {
    'junk_ground': {
        'size': 1024,
        'prompt': 'dark wet muddy ground of a scrapyard, compacted dirt and fine gravel, '
        'irregular black motor oil stains, scattered tiny rusty metal flakes, '
        'uniform random distribution, dark brown and charcoal gray',
    },
    'junk_crushed_bale': {
        'size': 1024,
        'prompt': 'side of a compressed scrap metal bale, crushed car body panels squashed '
        'together, folded sheet metal, dented doors, chipped graphite gray, olive and '
        'dull ochre paint, heavy rust patches, grime',
    },
    'junk_rust_plate': {
        'size': 1024,
        'prompt': 'old corroded steel sheet plate, brown rust, flaking dark paint, rivets '
        'along the edges, scratches and grime, desaturated brown and charcoal',
    },
    'junk_tire_wall': {
        'size': 1024,
        'prompt': 'wall of stacked old black rubber tires seen from the side, worn tread, '
        'dust and mud, very dark charcoal',
    },
    'mech_armor': {
        'size': 1024,
        'prompt': 'battle damaged military robot armor plate, mostly dark graphite gray painted '
        'steel panels with panel seams and hex bolts, one thin faded amber stripe, scorch '
        'marks, chipped paint revealing bare steel, rust streaks, oil grime, industrial',
    },
}


def workflow(prompt: str, seed: int, size: int) -> dict:
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': CKPT}},
        '2': {
            'class_type': 'CLIPTextEncode',
            'inputs': {'text': f'{prompt}, {STYLE}', 'clip': ['1', 1]},
        },
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'text': NEGATIVE, 'clip': ['1', 1]}},
        '4': {
            'class_type': 'EmptyLatentImage',
            'inputs': {'width': size, 'height': size, 'batch_size': 1},
        },
        '5': {
            'class_type': 'KSampler',
            'inputs': {
                'model': ['1', 0],
                'positive': ['2', 0],
                'negative': ['3', 0],
                'latent_image': ['4', 0],
                'seed': seed,
                'steps': 30,
                'cfg': 6.0,
                'sampler_name': 'dpmpp_2m',
                'scheduler': 'karras',
                'denoise': 1.0,
            },
        },
        '6': {'class_type': 'VAEDecode', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2]}},
        '7': {
            'class_type': 'SaveImage',
            'inputs': {'images': ['6', 0], 'filename_prefix': 'neoryder_boss2'},
        },
    }


def request(path: str, data: dict | None = None):
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(
        COMFY + path, data=body, headers={'Content-Type': 'application/json'}
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read()


def generate(tid: str, seed: int) -> Path:
    spec = TEXTURES[tid]
    queued = json.loads(request('/prompt', {'prompt': workflow(spec['prompt'], seed, spec['size'])}))
    pid = queued['prompt_id']
    for _ in range(600):
        time.sleep(1)
        history = json.loads(request(f'/history/{pid}'))
        if pid in history and history[pid].get('outputs'):
            image = history[pid]['outputs']['7']['images'][0]
            query = f"/view?filename={image['filename']}&subfolder={image['subfolder']}&type={image['type']}"
            RAW.mkdir(parents=True, exist_ok=True)
            target = RAW / f'{tid}.png'
            target.write_bytes(request(query))
            return target
    raise TimeoutError(tid)


def tileable(img: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    rolled = np.roll(np.roll(img, h // 2, axis=0), w // 2, axis=1)
    y = np.abs(np.linspace(-1, 1, h))[:, None]
    x = np.abs(np.linspace(-1, 1, w))[None, :]
    edge = np.clip((np.maximum(x, y) - 0.55) / 0.4, 0, 1)[..., None]
    return img * (1 - edge) + rolled * edge


def tame_palette(img: np.ndarray) -> np.ndarray:
    """Zbija nasycenie barw z zakazanych pasm (czerwień, cyan, magenta)."""
    rgb = img / 255.0
    mx, mn = rgb.max(-1), rgb.min(-1)
    delta = mx - mn + 1e-6
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.where(
        mx == r, ((g - b) / delta) % 6, np.where(mx == g, (b - r) / delta + 2, (r - g) / delta + 4)
    ) * 60
    sat = delta / (mx + 1e-6)
    banned = ((hue < 18) | (hue > 290) | ((hue > 165) & (hue < 200))) & (sat > 0.25)
    gray = rgb.mean(-1, keepdims=True)
    keep = np.where(banned[..., None], 0.25, 0.85)
    out = gray + (rgb - gray) * keep
    return np.clip(out * 255, 0, 255)


def build(ids):
    OUT.mkdir(parents=True, exist_ok=True)
    for tid in ids:
        src = RAW / f'{tid}.png'
        if not src.exists():
            print('brak', src)
            continue
        img = np.asarray(Image.open(src).convert('RGB'), dtype=np.float64)
        img = tame_palette(tileable(img))
        size = TEXTURES[tid]['size']
        out = Image.fromarray(img.astype(np.uint8)).resize((size, size), Image.LANCZOS)
        out.save(OUT / f'{tid}.webp', quality=78, method=6)
        print('ok', tid)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('cmd', choices=['gen', 'build'])
    parser.add_argument('--ids', nargs='*', default=list(TEXTURES))
    parser.add_argument('--seed', type=int, default=7302)
    args = parser.parse_args()
    if args.cmd == 'gen':
        for i, tid in enumerate(args.ids):
            print('gen', tid, generate(tid, args.seed + i), flush=True)
    else:
        build(args.ids)
