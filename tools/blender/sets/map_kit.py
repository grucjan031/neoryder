"""Wspólna podstawa zestawów modeli map runu: paleta z danych gry, rejestr, eksport, podgląd.
Metry glTF, Y w górę, przód +Z, spód y = 0; modele ścienne mają tył w z = 0.
Zestaw: `from map_kit import *`, dekorator `@model(budżet, widok)`, na końcu `main("run24")`.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run24_klatka.py -- [--only run24_cage] [--no-preview]
Eksport dopisuje obwiednię do mapModelBounds.json; potem `npx prettier --write` tego pliku.
"""
import argparse
import json
import sys
from math import cos, sin, pi, tau, radians, hypot, sqrt, atan2  # noqa: F401
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_kamienna import form, chunk, color, tube, loft, lettering, arc  # noqa: F401
from hideout_tech import (  # noqa: F401
    REPO, SIDES, ba, bpy, box, slab, panel, prism, rod, beam, drum, disc, wire, pillow, blanket, studio,
)

AMBER, GREEN, VIOLET, BLUE, WHITE = ["mat_" + n for n in ("neon_amber", "neon_green", "neon_violet", "neon_blue", "light_white")]
METAL, TRIM, RUBBER, WOOD, FABRIC, PLASTIC = ["mat_" + n for n in ("metal", "trim", "rubber", "wood", "fabric", "plastic")]
CONCRETE, RUST, GLASS, DARK, HIVIS = ["mat_" + n for n in ("concrete", "rust", "glass_clear", "brk_dark", "hivis")]
MODELS = {}
_PLAIN = {
    AMBER: ("ffae1a", 1.1), GREEN: ("6dff4a", 1.1), VIOLET: ("8a5cff", 1.1), BLUE: ("3d7bff", 1.1), WHITE: ("fff1d6", 1),
    METAL: ("435169", 0), TRIM: ("8894a8", 0), RUBBER: ("3a3d44", 0), WOOD: ("8a6a4e", 0), FABRIC: ("5a4c86", 0),
    PLASTIC: ("4a5d7a", 0), CONCRETE: ("56627a", 0), RUST: ("a39a90", 0), HIVIS: ("d08a1c", 0),
}


def model(budget=6000, view=(.45, .3, 1)):
    def register(build):
        MODELS[build.__name__] = build, budget, view
        return build
    return register


def palette():
    arena = json.loads((REPO/"src/data/render/arenaMaterials.json").read_text(encoding="utf-8"))
    for name, (tint, glow) in _PLAIN.items():
        ba.PALETTE[name] = ((*color(tint), 1), glow)
    for key, spec in arena.items():
        if spec.get("tint"):
            ba.PALETTE["mat_"+key] = ((*color(spec["tint"].lstrip("#")), spec.get("opacity", 1)), 0)


def ringpts(cx, cy, cz, rad, axis="y", n=24, a0=0, a1=tau, squash=1):
    """Punkty łuku; `axis` to normalna płaszczyzny."""
    out = []
    for i in range(n+1):
        a = a0+(a1-a0)*i/n
        u, v = rad*cos(a), rad*squash*sin(a)
        out.append({"y": (cx+u, cy, cz+v), "z": (cx+u, cy+v, cz), "x": (cx, cy+u, cz+v)}[axis])
    return out


def export(prefix, name, previews, preview):
    build, budget, direction = MODELS[name]
    ba.reset_scene()
    root = ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root, {})
    bpy.context.view_layer.update()
    meshes = list(root.children)
    points = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    triangles = sum(len(p.vertices)-2 for o in meshes for p in o.data.polygons)
    bounds = [(round(min(p[i]*s for p in points), 3), round(max(p[i]*s for p in points), 3)) for i, s in ((0, 1), (2, 1), (1, -1))]
    print(f"[{prefix}] {name} {triangles}/{budget} {bounds}", flush=True)
    if triangles > budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    ba.export_glb(root, str(REPO/"public/assets/models/city"/(name+".glb")), animations=False)
    path = REPO/"src/data/render/mapModelBounds.json"
    known = json.loads(path.read_text(encoding="utf-8"))
    used = sorted({m.name for o in meshes for m in o.data.materials})
    known[name] = {"min": [b[0] for b in bounds], "max": [b[1] for b in bounds], "materials": used}
    path.write_text(json.dumps(known, indent=2)+"\n", encoding="utf-8", newline="\n")
    if preview:
        def view(vector):
            return (-ba._city_point(vector)).to_track_quat("-Z", "Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35, .27, 1)) @ view(direction).inverted()
        studio(root, previews/(name+".png"))


def main(prefix):
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="+")
    parser.add_argument("--no-preview", action="store_true")
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only = [n for item in opts.only or [] for n in item.split(",") if n]
    unknown = sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    previews = REPO/"artifacts/models"/prefix
    previews.mkdir(parents=True, exist_ok=True)
    for name in only or MODELS:
        export(prefix, name, previews, not opts.no_preview)
