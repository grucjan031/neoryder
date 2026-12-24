"""Eksport obrazków perków i spelli do public/assets/ui/{perks,powers}/<id>.webp (320 px).

  python tools/textures/perkIconsExport.py   # wymaga artifacts/icons (oryginały poza repo)

Pierwszeństwo ma oryginał Codexa artifacts/icons/<id>.png; bez niego idzie wariant ComfyUI
wskazany w PICKS. Wariant jest kadrowany do rysunku, rozjaśniany i sprowadzany do barwy zakładki.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from perkIcons import GUN, ICONS, RES

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "artifacts/icons"
OUT = ROOT / "public/assets/ui"
SIZE = 320
PICKS = {
    "gunRapidLock": 302, "gunShrapnel": 301, "gunThermal": 301, "gunArcRelay": 301, "gunChainReaction": 301,
    "gunSparkArsenal": 302, "melPerfectParry": 301, "melRiposte": 400, "melReturnFire": 402, "melRhythm": 401,
    "melBladeWave": 303, "melLightStep": 303, "melBloodPulse": 301, "melThroatLeap": 301, "melExecutioner": 303,
    "melFrenzy": 302, "melHardGuard": 301, "melTitanArm": 303, "melBoomerang": 303, "melQuake": 301, "melUndying": 303,
    "push": 301, "chain": 303, "shockwave": 300, "focus": 303, "grab": 402, "barrier": 403, "fireball": 402,
    "timeRewind": 300, "heal": 301, "quantumAllies": 401, "stun": 301, "spectralArmor": 301, "spectralDaggers": 402,
    "gravityWell": 403, "phaseStep": 403, "soulBind": 402,
}
HUE = {RES: 0.865, GUN: 0.105}
CYAN = 0.535
NAVY = np.array([10, 15, 30.0])


def tidy(img: Image.Image, hue: float, crop: bool) -> Image.Image:
    hsv = np.asarray(img.convert("HSV")).astype(float) / 255
    v = hsv[..., 2]
    if crop:
        ys, xs = np.where(v > 0.45)
        x0, x1 = np.percentile(xs, [0.5, 99.5])
        y0, y1 = np.percentile(ys, [0.5, 99.5])
        side = min(max(x1 - x0, y1 - y0) * 1.14, img.width)
        cx = np.clip((x0 + x1) / 2, side / 2, img.width - side / 2)
        cy = np.clip((y0 + y1) / 2, side / 2, img.height - side / 2)
        img = img.crop([int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2)])
        hsv = np.asarray(img.convert("HSV")).astype(float) / 255
        v = hsv[..., 2]
    delta = (hsv[..., 0] - hue + 0.5) % 1 - 0.5
    h = (hue + np.clip(delta, -0.02, 0.02)) % 1
    lit = np.clip(v * 1.12, 0, 1) ** 0.82
    rgb = Image.fromarray((np.stack([h, hsv[..., 1], lit], -1) * 255).astype("uint8"), "HSV").convert("RGB")
    k = np.clip((v - 0.06) / 0.2, 0, 1)[..., None]
    return Image.fromarray((np.asarray(rgb) * k + NAVY * (1 - k)).astype("uint8"))


if __name__ == "__main__":
    for key, (accent, _) in ICONS.items():
        name = key.split("/")[1]
        original = SRC / f"{name}.png"
        if original.exists():
            img = Image.open(original).convert("RGB")
        else:
            img = tidy(Image.open(SRC / f"comfy/{name}_{PICKS[name]}.png").convert("RGB"), HUE.get(accent, CYAN), name not in {"melRhythm", "gravityWell", "push"})
        target = OUT / f"{key}.webp"
        target.parent.mkdir(parents=True, exist_ok=True)
        img.resize((SIZE, SIZE), Image.LANCZOS).save(target, quality=86, method=6)
