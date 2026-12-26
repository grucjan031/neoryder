"""Zapisuje własne ruchy wrogów do public/assets/models/enemy_motions.glb i ich fazy do danych.

blender -b --factory-startup --python tools/blender/export_motions.py [-- <katalog>]

Z podanym katalogiem oba pliki trafiają tam, a pliki gry zostają bez zmian.
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import anim_kit  # noqa: E402
import boss_motions  # noqa: E402
import enemy_motions  # noqa: E402

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else ""
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=ROOT + "/tools/blender/sources/ual/AnimationLibrary_Godot_Standard.glb")
rig = next(o for o in scene.objects if o.type == "ARMATURE")
grips = {}
for clip in ("Sword_Idle", "Pistol_Aim_Neutral"):
    rig.animation_data.action = bpy.data.actions[clip]
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
    scene.frame_set(0)
    grips[clip] = anim_kit.read_grip(rig) if clip == "Sword_Idle" else anim_kit.read_rifle(rig)
grip = {**grips["Sword_Idle"], "rifle": grips["Pistol_Aim_Neutral"]}
for o in list(scene.objects):
    if o != rig:
        bpy.data.objects.remove(o, do_unlink=True)
rig.animation_data_clear()
for action in list(bpy.data.actions):
    bpy.data.actions.remove(action)

# Eksport liczy klatki w tempie sceny, więc szybkie uderzenia zachowują 60 próbek na sekundę.
scene.render.fps = enemy_motions.FPS
data, bad = {}, []
phases = {**enemy_motions.PHASES, **boss_motions.PHASES}
for name, build in {**enemy_motions.MOTIONS, **boss_motions.MOTIONS}.items():
    motion = build()
    action = anim_kit.bake(rig, grip, name, motion, enemy_motions.FPS)
    check = anim_kit.measure(rig, action, enemy_motions.FPS)
    # W klęku na podbiciu kostka leży niżej niż przy stopie postawionej na podeszwie.
    ankle = 0.05 if name in ("Support_Kneel", "Support_Build_Loop") else 0.09
    if check["kostka_min_m"] < ankle or check["kolano_min_m"] < 0.05 or check["obrot_max_st_na_klatke"][0] > 75:
        bad.append((name, check))
    data[name] = {"durationS": round(motion.length, 4), "loop": motion.loop}
    if name in phases:
        windup, impact = phases[name]
        data[name].update(windup=round(windup, 4), impact=round(impact, 4))
for name, check in bad:
    print("WADA", name, json.dumps(check))
rig.animation_data.action = None
for bone in rig.pose.bones:
    bone.matrix_basis.identity()
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
target = (OUT or ROOT + "/public/assets/models") + "/enemy_motions.glb"
bpy.ops.export_scene.gltf(
    filepath=target, export_format="GLB", use_selection=True, export_yup=True, export_animations=True,
    export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=False, export_cameras=False, export_lights=False,
)
with open((OUT or ROOT + "/src/data") + "/enemyMotions.json", "w", encoding="utf-8", newline="\n") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write("\n")
print("ZAPISANE", len(data), "ruchow", os.path.getsize(target), "B, wady:", len(bad))
