"""Zastępcze obrazki perków i spelli z lokalnego ComfyUI (SDXL), gdy limit Codexa jest wyczerpany.

  python tools/textures/perkIconsComfy.py [--ids a b] [--n 3] [--seed 100]

Dla każdego id bez artifacts/icons/<id>.png zapisuje warianty w artifacts/icons/comfy/<id>_<k>.png.
Wybrany wariant kopiuje się ręcznie do artifacts/icons/<id>.png. Kartę dzieli z pomiarami
wydajności: czeka na zniknięcie .pomiar-gpu, a na czas obrazu trzyma .comfy-gpu.
"""
import argparse
import io
import json
import time
import urllib.parse
from pathlib import Path

import boss2
import numpy as np
from PIL import Image
from perkIcons import GUN, ICONS, RES

ROOT = Path(__file__).resolve().parents[2]
ICON_DIR = ROOT / "artifacts/icons"
OUT = ICON_DIR / "comfy"
BUSY = ROOT.parent / ".pomiar-gpu"
MINE = ROOT.parent / ".comfy-gpu"
DENOISE = 0.96
CKPT = "sd_xl_base_1.0.safetensors"
STYLE = (
    "{subject}. graphic novel illustration, richly painted solid shapes, thick black outlines, cel shaded, large subject filling the image, {colour} neon rim light glow, "
    "isolated on pure black background, centered, high contrast, sharp"
)
NEG = (
    "text, letters, numbers, watermark, signature, circle frame, ring border, badge, emblem, logo, card, photo, photorealistic, "
    "blurry, grey background, white background, scenery, ground, platform, collage, cropped, deformed hands, extra fingers, dragon, nude, naked, bare skin, landscape, planet, moon"
)
# Krótkie, dosłowne opisy: SDXL gubi złożone sceny, które rozumie Codex.
SUBJECTS = {
    "gunRapidLock": "side view of a futuristic assault rifle firing, long muzzle flash, brass shell casings flying out",
    "gunShrapnel": "exploding frag grenade, sharp metal shards flying outward in all directions, bright fiery core",
    "gunThermal": "single pointed rifle bullet flying sideways, wrapped in flames, long comet fire tail",
    "gunArcRelay": "burning human silhouette on the left, bright lightning arc jumping to a second human silhouette on the right",
    "gunChainReaction": "three fiery explosions in a row from small to large",
    "gunSparkArsenal": "one huge ammunition shell standing upright with a glowing lightning bolt mark, small bullets around it",
    "melPerfectParry": "two glowing energy swords crossed in an X, bright star shaped spark flash at the crossing point",
    "melRiposte": "extreme close up of a gauntlet fist gripping a sword hilt, short glowing blade stabbing diagonally, burst of sparks at the tip",
    "melReturnFire": "large brass bullet bouncing off a glowing blade, huge spark burst at the impact, close up",
    "melRhythm": "four huge glowing claw slash marks torn diagonally across the image, thick, parallel",
    "melBladeWave": "crescent moon shaped energy wave flying through the air, sharp glowing edge, speed lines",
    "melLightStep": "single armored boot stepping in mid air, glowing light burst under the sole",
    "melBloodPulse": "glowing energy sword with a glowing anatomical heart in the guard, pulsing veins along the blade",
    "melThroatLeap": "hooded ninja assassin leaping forward in mid air with a raised glowing sword, dynamic pose",
    "melExecutioner": "huge glowing executioner sword falling down vertically, helmeted soldier kneeling below",
    "melFrenzy": "screaming oni demon mask with blazing glowing eyes, furious",
    "melHardGuard": "armored warrior holding a glowing sword horizontally in front of the face, blocking, sparks",
    "melTitanArm": "massive mechanical cyborg arm with clenched fist, pistons and armor plates, glowing joints",
    "melBoomerang": "spinning glowing energy sword with a circular motion trail",
    "melQuake": "glowing sword stabbed vertically down into cracked stone, glowing cracks spreading outward",
    "melUndying": "battered cyborg warrior rising from one knee, glowing cracks in the armor, defiant",
    "push": "open palm of a hand facing the viewer, energy shock wave bursting from the palm",
    "chain": "branching forked lightning bolt, bright white core, electric arcs",
    "shockwave": "hooded man standing with arms spread, circular energy explosion bursting outward around him",
    "focus": "antique hourglass with glowing sand frozen in mid air",
    "grab": "huge ghostly clawed hand made of energy, fingers closing around a floating rock, close up",
    "barrier": "large glowing energy bubble shield, transparent sphere made of hexagon tiles, bullets stopped on its surface",
    "fireball": "blazing fireball, swirling flames around a bright molten core, flame tail trailing to the upper right, close up",
    "timeRewind": "broken glowing clock face with hands spinning backwards, afterimages, shattered gears",
    "heal": "two open hands holding a bright glowing heart, soft light rays",
    "quantumAllies": "three translucent ghost soldiers in futuristic cyberpunk armor and helmets running toward the viewer, glowing outlines",
    "stun": "human head in profile, shattered mind, bright shock rays exploding from the skull",
    "spectralArmor": "empty ghostly knight armor breastplate with shoulder pads, translucent, floating, spectral flames",
    "spectralDaggers": "three glowing ghostly throwing knives flying diagonally, smoke trails behind them, close up",
    "gravityWell": "swirling spiral vortex with a black sphere in the center, bright spiral arms, broken stones sucked in, close up",
    "phaseStep": "cyberpunk soldier in armor running sideways, back half of the body breaking into glowing shards and particles",
    "soulBind": "two glowing crystal hearts connected by one thick glowing chain, close up",
}
# Barwa docelowa (odcień 0–1) i słowo do opisu; ujednolica obrazki z tymi z Codexa.
PALETTE = {RES: (0.865, "magenta and violet"), GUN: (0.11, "amber orange")}
CYAN = (0.525, "cyan")


def unify(img: Image.Image, hue: float) -> Image.Image:
    hsv = np.asarray(img.convert("HSV")).astype(float) / 255
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    delta = (h - hue + 0.5) % 1 - 0.5
    h = (hue + np.clip(delta, -0.03, 0.03)) % 1
    s = np.where(v > 0.92, s * 0.5, np.clip(s * 1.15 + 0.12, 0, 1))
    rgb = np.asarray(
        Image.fromarray((np.stack([h, s, v], -1) * 255).astype("uint8"), "HSV").convert("RGB")
    ).astype(float)
    k = np.clip(v / 0.22, 0, 1)[..., None]
    return Image.fromarray((rgb * k + np.array([10, 15, 30]) * (1 - k)).astype("uint8"))


def wait_for_gpu() -> None:
    while BUSY.exists() and time.time() - BUSY.stat().st_mtime < 3600:
        time.sleep(3)


def generate(prompt: str, seed: int) -> Image.Image:
    flow = boss2.workflow("", seed, 1024)
    flow["1"]["inputs"]["ckpt_name"] = CKPT
    flow["2"]["inputs"]["text"] = prompt
    flow["3"]["inputs"]["text"] = NEG
    flow["4"] = {"class_type": "EmptyImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1, "color": 0x070B18}}
    flow["8"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["4", 0], "vae": ["1", 2]}}
    flow["5"]["inputs"].update(steps=32, cfg=7.0, latent_image=["8", 0], denoise=DENOISE)
    flow["7"]["inputs"]["filename_prefix"] = "neoryder_perk"
    pid = json.loads(boss2.request("/prompt", {"prompt": flow}))["prompt_id"]
    for _ in range(300):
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
    ap.add_argument("--seed", type=int, default=100)
    ap.add_argument("--subject")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (accent, subject) in ICONS.items():
        name = key.split("/")[1]
        if (a.ids and name not in a.ids) or (not a.ids and (ICON_DIR / f"{name}.png").exists()):
            continue
        hue, colour = PALETTE.get(accent, CYAN)
        for k in range(a.n):
            target = OUT / f"{name}_{a.seed + k}.png"
            if target.exists():
                continue
            wait_for_gpu()
            MINE.touch()
            try:
                img = generate(STYLE.format(subject=a.subject or SUBJECTS.get(name, subject), colour=colour), a.seed + k)
            finally:
                MINE.unlink(missing_ok=True)
            unify(img, hue).save(target)
            print(target.name, flush=True)
            time.sleep(2)
