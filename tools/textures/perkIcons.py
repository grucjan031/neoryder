"""Opisy obrazków perków i spelli; `python tools/textures/perkIcons.py` wypisuje JSON {id: prompt}.

Generuje je Codex (tylko obrazy), po jednym; eksport do public/assets/ui robi perkIconsExport.py.
"""
import json
import sys

STYLE = (
    "Square 1024x1024 game ability artwork, painted Neon Noir comic style with bold clean ink outlines and dramatic rim light, "
    "one single strong readable silhouette centered, filling about 80% of the canvas, must stay readable at 64 pixels, "
    "very dark navy background (#0a0f1e) with a soft vignette, no border, no frame, no text, no letters, no numbers, no watermark. "
    "Dominant accent colour: {}. Subject: {}."
)
RES = "vivid magenta (#ff2bd6) glow with violet shadows"
GUN = "amber (#ffae1a) glow with warm white sparks"
MEL = "cyan (#00e5ff) plasma glow with cool white edges"

ICONS = {
    # Rezonant
    "perks/resCapacitor": (RES, "a glass capsule-shaped heart overfilled with swirling energy, coils around it"),
    "perks/resFlow": (RES, "energy streaming out of a shattered mask back into an open palm"),
    "perks/resThirdPower": (RES, "a hand with three glowing orbs hovering over three fingertips, the third orb igniting"),
    "perks/resBloodCast": (RES, "a clenched fist with glowing veins, drops of light falling and turning into lightning"),
    "perks/resOverflow": (RES, "two identical overlapping spell-casting hands, the second one a translucent echo"),
    "perks/resConduct": (RES, "a human silhouette wrapped in conductive arcs, a bolt entering the chest"),
    "perks/resSplit": (RES, "one beam hitting a prism and splitting into two beams striking two targets"),
    "perks/resBrittle": (RES, "an armoured helmet covered in glowing cracks like breaking porcelain"),
    "perks/resSoulBurst": (RES, "a ghostly figure bursting outward from an empty falling armour"),
    "perks/resCataclysm": (RES, "five concentric rings collapsing into a giant falling comet of energy"),
    "perks/resMindShield": (RES, "a calm profile of a head surrounded by a hexagonal translucent halo shield"),
    "perks/resPhaseReturn": (RES, "a bullet bouncing off an energy membrane and dissolving into particles flowing to a hand"),
    "perks/resLifeEcho": (RES, "a heartbeat line that turns into a sound wave around a glowing heart"),
    "perks/resWarp": (RES, "a melting bent clock face with rain drops frozen in the air"),
    "perks/resAvatar": (RES, "a levitating hooded figure with arms open, radiant energy wings and halo"),
    # Strzelec
    "perks/gunColdBlood": (GUN, "a pistol barrel covered with frost and venting cold steam, a single eye reflected in it"),
    "perks/gunWeakSpot": (GUN, "a helmet seen through a precise reticle with one glowing weak point on the forehead"),
    "perks/gunPierce": (GUN, "one bullet passing through two armour plates in a row, leaving glowing holes"),
    "perks/gunDeadeye": (GUN, "a focused eye whose iris is a charging gun sight"),
    "perks/gunDeathMark": (GUN, "a skull sigil burning above a distant silhouette in a sniper scope"),
    "perks/gunRapidLock": (GUN, "a rifle bolt in motion blur with a stream of ejected casings"),
    "perks/gunDualPrimary": (GUN, "two crossed futuristic rifles"),
    "perks/gunRunCool": (GUN, "a sprinting figure leaving a trail of steam from a glowing weapon"),
    "perks/gunHotBarrel": (GUN, "a white-hot glowing gun barrel with heat haze and a rising ember stream"),
    "perks/gunOverdrive": (GUN, "a weapon core breaking its safety valve, uncontrolled bright energy pouring out"),
    "perks/gunShrapnel": (GUN, "an exploding grenade with large sharp fragments flying toward the viewer"),
    "perks/gunThermal": (GUN, "a single bullet wrapped in flame like a small comet"),
    "perks/gunArcRelay": (GUN, "a burning target with an electric arc jumping from it to a second target"),
    "perks/gunChainReaction": (GUN, "a row of three explosions triggering one another"),
    "perks/gunSparkArsenal": (GUN, "a loaded heavy shell with a spark emblem, resting among small spent casings"),
    # Walka wręcz
    "perks/melPerfectParry": (MEL, "two blades meeting in a perfect cross with a star-shaped flash"),
    "perks/melRiposte": (MEL, "a blade thrusting forward past a deflected baton"),
    "perks/melReturnFire": (MEL, "a plasma blade batting a bullet back along its trail toward a distant gun"),
    "perks/melRhythm": (MEL, "five blade slash trails fanned out, each brighter than the last"),
    "perks/melBladeWave": (MEL, "a crescent-shaped energy wave flying off the edge of a swung blade"),
    "perks/melLightStep": (MEL, "a boot stepping on a glowing ring in mid-air"),
    "perks/melBloodPulse": (MEL, "a blade with energy flowing from its tip into a beating heart in the hilt"),
    "perks/melThroatLeap": (MEL, "a predatory figure leaping forward with a blade, claws of light behind it"),
    "perks/melExecutioner": (MEL, "a kneeling armoured silhouette under a raised glowing blade"),
    "perks/melFrenzy": (MEL, "a roaring masked face with blazing eyes and slash marks around it"),
    "perks/melHardGuard": (MEL, "a blade held horizontally as an unbreakable barrier stopping sparks"),
    "perks/melTitanArm": (MEL, "a massive mechanical arm swinging a blade that shatters a shield"),
    "perks/melBoomerang": (MEL, "a spinning plasma blade flying in a loop trail back to an open hand"),
    "perks/melQuake": (MEL, "a blade slammed into the ground, cracks of light racing outward"),
    "perks/melUndying": (MEL, "a battered figure rising from one knee inside a shattering ring of light"),
    # Spelle
    "powers/push": (RES, "an open palm releasing a cone-shaped shock wave of rippling air"),
    "powers/chain": (RES, "a branching lightning bolt jumping between three points"),
    "powers/shockwave": (RES, "a circular blast ring exploding outward around a standing figure"),
    "powers/focus": (RES, "an hourglass with suspended grains and slowed bullets around it"),
    "powers/grab": (RES, "a ghostly giant hand gripping a floating crate"),
    "powers/barrier": (RES, "a glowing dome of hexagons with a figure inside and bullets stopped on its surface"),
    "powers/fireball": (RES, "a roaring fireball with a molten core and long flame tail, amber fire inside magenta edge"),
    "powers/timeRewind": (RES, "a running figure with a chain of fading afterimages going backwards along a curved clock hand trail"),
    "powers/heal": (RES, "two hands cupping a warm glowing light shaped like a heart, wounds closing"),
    "powers/quantumAllies": (RES, "three translucent hooded warriors charging out of cracked mirrors"),
    "powers/stun": (RES, "a head silhouette hit by concentric sound rings with stars of light"),
    "powers/spectralArmor": (RES, "a translucent ghostly suit of armour surrounding a torso"),
    "powers/spectralDaggers": (RES, "a fan of five ghostly daggers in flight"),
    "powers/spectralWolf": (RES, "a snarling spectral wolf leaping out of a rift in space"),
    "powers/gravityWell": (RES, "a small black sphere with a bright accretion ring pulling in debris"),
    "powers/phaseStep": (RES, "a figure dissolving into shards on the left and reforming on the right"),
    "powers/soulBind": (RES, "three silhouettes joined heart to heart by glowing chains"),
}

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    json.dump({k: STYLE.format(a, s) for k, (a, s) in ICONS.items()}, sys.stdout, ensure_ascii=False, indent=1)
