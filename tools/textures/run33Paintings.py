"""Obrazy muzeum (run33) z lokalnego ComfyUI (SDXL): po kilka wariantów do wyboru.

python tools/textures/run33Paintings.py [--ids flood dance] [--n 3] [--seed 330]
Warianty trafiają do artifacts/maps/run33/comfy/<id>_<seed>.png, wybór i obróbkę opisuje tools/textures/run33.py (`PAINTINGS`).
"""
import argparse
import io
import json
import time
import urllib.parse
from pathlib import Path

import boss2
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "artifacts/maps/run33/comfy"
BUSY = ROOT.parent / ".pomiar-gpu"
MINE = ROOT.parent / ".comfy-gpu"
NEG = (
    "text, letters, numbers, watermark, signature, logo, picture frame, border, photo, photorealistic, blurry, lowres, "
    "deformed hands, extra fingers, deformed face, bright red, cyan, turquoise, magenta, pink, collage, multiple panels"
)
OIL = "museum oil painting, visible brush strokes, strong ink outlines, graphic novel feeling, limited palette of deep navy, amber, cream and violet, dramatic light"
WOOD = "old folk woodcut print, bold black carved lines, flat colours: cream paper, amber, deep violet, simple shapes"
PLATE = "nineteenth century natural history plate, fine ink engraving with watercolour, cream paper background, centered specimen"
SUBJECTS = {
    "flood": (1344, 768, "flooded narrow city street at night between tall tenement houses, small wooden boats with lanterns, amber windows reflected in black water, neon glow above the roofs, " + OIL),
    "dance": (1344, 768, "cheerful crowd dancing on tenement rooftops above a flooded city, lanterns, confetti, heroic optimistic mural, " + OIL),
    "chair": (896, 1152, "portrait of a stern elderly corporate chairman in a dark navy suit, seated, hand on a small model of a harbour crane, dark background, golden light, " + OIL),
    "cranes": (1344, 768, "prehistoric swamp at dawn, herd of gigantic harbour cranes standing in water like long legged birds, lattice necks, reeds, mist, paleoart, " + OIL),
    "wander": (896, 1152, "hooded wanderer raising glowing violet hands, round stones floating around, tiny village with fences behind, crescent moon, " + WOOD),
    "cradle": (896, 1152, "grandmother telling a story to three children by a stove, giant shadow of a hooded figure on the wall, " + WOOD),
    "bell": (896, 1152, "mountain, hooded figure standing on top, sky full of concentric rings of sound, frightened geese flying away, " + WOOD),
    "teastorm": (1024, 1024, "small sailing ship in a violent storm inside a giant glass of tea, lightning, wave crashing over the rim, " + OIL),
    "cook": (896, 1152, "cheerful round retro kitchen robot with an apron and a ladle standing by a steaming pot, retro futuristic advertisement illustration, flat colours, amber, cream, navy, olive green"),
    "moon": (1344, 768, "full moon covered with glowing amber city lights and roads, low over dark skyscrapers, starless violet sky, " + OIL),
    "dandelion": (896, 1152, "single common dandelion with root, leaves, yellow flower and a white seed head, " + PLATE),
    "nettle": (896, 1152, "stinging nettle and grass tuft with roots, small beetle, " + PLATE),
    "cave": (1344, 768, "prehistoric cave painting on rough sandstone, family of simple stick figures kneeling in front of a glowing television set, hand prints, ochre, black and cream pigments"),
    "band": (1024, 1024, "old photograph of five factory workers standing arm in arm in front of a harbour crane, 1930s, sepia, one person in the middle"),
    "sock": (896, 1152, "washing machine as an altar with candles, single socks hanging on a line above it, dark chapel, " + OIL),
    "laundry": (1344, 768, "long lines of white laundry drying between old tenement houses in a sunny courtyard, women and children below, warm nostalgic mood, " + OIL),
    "tram": (1344, 768, "old yellow tram driving through a flooded street at dusk, splashing water, passengers with umbrellas inside, amber windows, " + OIL),
    "radio": (896, 1152, "family sitting around a huge wooden radio set in a dark living room, warm amber glow from the dial, " + OIL),
    "rain": (896, 1152, "street merchant selling rain clouds in glass jars from a wooden stall, evening city behind, " + OIL),
    "smoke": (1344, 768, "city skyline of factory chimneys with smoke shaped like giant flowers, two small people admiring it from a hill, " + OIL),
    "geese": (896, 1152, "man with a big kite made of clouds standing on a village roof, geese flying around him, fields below, " + WOOD),
    "well": (896, 1152, "village well at night with musical sound rings rising out of it, fox and hare listening, " + WOOD),
    "thistle": (896, 1152, "milk thistle with root, spiny leaves and a purple violet flower head, bumblebee, " + PLATE),
    "plantain": (896, 1152, "broadleaf plantain weed with roots and seed spikes, small snail, " + PLATE),
    "strike": (1344, 768, "crowd of dock workers standing with folded arms in front of silent harbour cranes at dawn, no weapons, solemn, " + OIL),
}


def wait_for_gpu() -> None:
    while BUSY.exists() and time.time() - BUSY.stat().st_mtime < 600:
        time.sleep(3)


def generate(prompt: str, seed: int, w: int, h: int) -> Image.Image:
    flow = boss2.workflow("", seed, 1024)
    flow["1"]["inputs"]["ckpt_name"] = "sd_xl_base_1.0.safetensors"
    flow["2"]["inputs"]["text"] = prompt
    flow["3"]["inputs"]["text"] = NEG
    flow["4"]["inputs"].update(width=w, height=h)
    flow["5"]["inputs"].update(steps=34, cfg=6.5)
    flow["7"]["inputs"]["filename_prefix"] = "neoryder_run33"
    pid = json.loads(boss2.request("/prompt", {"prompt": flow}))["prompt_id"]
    for _ in range(400):
        time.sleep(1)
        entry = json.loads(boss2.request(f"/history/{pid}")).get(pid)
        if entry and entry.get("outputs"):
            image = entry["outputs"]["7"]["images"][0]
            query = urllib.parse.urlencode({k: image[k] for k in ("filename", "subfolder", "type")})
            return Image.open(io.BytesIO(boss2.request(f"/view?{query}"))).convert("RGB")
    raise TimeoutError(pid)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", nargs="*")
    ap.add_argument("--n", type=int, default=3)
    ap.add_argument("--seed", type=int, default=330)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        for key, (w, h, prompt) in SUBJECTS.items():
            if a.ids and key not in a.ids:
                continue
            for k in range(a.n):
                target = OUT / f"{key}_{a.seed + k}.png"
                if target.exists():
                    continue
                wait_for_gpu()
                MINE.touch()
                generate(prompt, a.seed + k, w, h).save(target)
                print(target.name, flush=True)
    finally:
        MINE.unlink(missing_ok=True)
