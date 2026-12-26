"""Wrogowie v3: stroje z `enemy_kit` (plyty odlane z ciala, plaszcze ze skora, `_SURF`).

Kazdy modul w tym katalogu wystawia:
    DRESS  = {"archetyp": f(k)}            stroj; `k` to enemy_kit.Kit
    FINISH = {"archetyp": f(k, rig, root)} opcjonalnie: bron i dodatki po ustawieniu dloni
             (bez wpisu dziala dotychczasowe `enemies_v2.finish`)
    BUILD  = {"enemy_drone": f(api) -> root}  opcjonalnie: maszyny bez szkieletu (pelny model, bez manekina)
Archetyp bez wpisu zostaje przy modelu v1/v2, wiec wrogow mozna przenosic po kolei.
"""

import importlib
import pkgutil

import enemies_v2
import enemy_kit

DRESS, FINISH, BUILD = {}, {}, {}
for _info in pkgutil.iter_modules(__path__):
    _module = importlib.import_module(f"{__name__}.{_info.name}")
    DRESS.update(getattr(_module, "DRESS", {}))
    FINISH.update(getattr(_module, "FINISH", {}))
    BUILD.update(getattr(_module, "BUILD", {}))

_kits = {}


def has(archetype):
    return archetype in DRESS


def dress(api, archetype, rig, source, plate, piece, at):
    kit = enemy_kit.Kit(api, rig, source, plate, piece, at)
    _kits[archetype] = kit
    DRESS[archetype](kit)


def finish(api, archetype, rig, root):
    if archetype in FINISH:
        FINISH[archetype](_kits[archetype], rig, root)
    elif archetype in enemies_v2.ROLE:
        enemies_v2.finish(api, archetype)
    enemy_kit.recenter(root)
    enemy_kit.split_materials(root)
    enemy_kit.bake_surface(root, rig)
    enemy_kit.report(root)
    print(f"[neoryder] v3 {archetype}")


def builders(api):
    """Maszyny v3 do slownika `build_assets.main` (nadpisuja wczesniejsze modele o tej samej nazwie)."""
    def make(fn):
        def run():
            root = fn(api)
            enemy_kit.split_materials(root)
            enemy_kit.bake_surface(root, None)
            enemy_kit.report(root)
            return root
        return run
    return {name: make(fn) for name, fn in BUILD.items()}
