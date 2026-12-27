"""Podgląd ruchów na modelu gry, bez uruchamiania gry.

blender -b --factory-startup --python tools/blender/preview_motions.py -- \
    --model trooper --clips Melee_SlashR --cams three,side --frames 12 --out <katalog>
"""
import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import anim_kit  # noqa: E402
import boss_motions  # noqa: E402
import enemy_motions  # noqa: E402

MOTIONS = {**enemy_motions.MOTIONS, **boss_motions.MOTIONS}

CAMS = {"front": (0, -4.2, 1.35), "side": (-4.2, -0.15, 1.15), "left": (4.2, -0.15, 1.15),
        "back": (0.6, 4.2, 1.6), "three": (-2.7, -3.3, 1.5), "player": (0.35, -2.6, 1.62),
        # Zbliżenia dłoni: kamera jedzie za nadgarstkiem.
        "handR": (-0.75, -0.75, 0.25), "handL": (0.75, -0.75, 0.25)}


def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    return m


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--model", default="trooper")
    a.add_argument("--clips", default="all")
    a.add_argument("--cams", default="three,side")
    a.add_argument("--frames", type=int, default=12)
    a.add_argument("--start", type=float, default=0)
    a.add_argument("--end", type=float, default=1)
    a.add_argument("--size", default="300x360")
    a.add_argument("--cache", default="")
    a.add_argument("--blade", type=float, default=0)
    a.add_argument("--out", required=True)
    o = a.parse_args(sys.argv[sys.argv.index("--") + 1:])
    clips = list(MOTIONS) if o.clips == "all" else o.clips.split(",")
    os.makedirs(o.out, exist_ok=True)

    # Import UAL i modelu trwa dłużej niż same klatki, więc gotowa scena jest zapamiętana.
    cache = os.path.join(o.cache, f"podglad_{o.model}.blend") if o.cache else ""
    if cache and os.path.exists(cache):
        bpy.ops.wm.open_mainfile(filepath=cache)
    else:
        build(o)
        if cache:
            os.makedirs(o.cache, exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=cache)
    scene = bpy.context.scene
    source, rig = scene.objects["UAL"], scene.objects["MODEL"]
    grip = json.loads(scene["grip"])
    for side in "RL":
        grip[side] = {n: Quaternion(q) for n, q in grip[side].items()}
    own = [n for n in clips if n in MOTIONS]
    actions = {n: anim_kit.bake(source, grip, n, MOTIONS[n](), enemy_motions.FPS) for n in own}
    for n, act in actions.items():
        print("POMIAR", n, json.dumps(anim_kit.measure(source, act, enemy_motions.FPS), ensure_ascii=False))
    # Pozostałe nazwy to klipy z samego modelu: do porównania ze stanem w grze.
    actions.update({n: bpy.data.actions[n] for n in clips if n not in actions})
    camera = scene.camera
    w, h = map(int, o.size.split("x"))
    scene.render.resolution_x, scene.render.resolution_y = w, h
    render(o, scene, rig, camera, actions)
    print("GOTOWE")


def build(o):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    bpy.ops.import_scene.gltf(filepath=ROOT + "/tools/blender/sources/ual/AnimationLibrary_Godot_Standard.glb")
    source = next(x for x in scene.objects if x.type == "ARMATURE")
    source.animation_data.action = bpy.data.actions["Sword_Idle"]
    source.animation_data.action_slot = source.animation_data.action.slots[0]
    scene.frame_set(0)
    grip = {k: {n: list(q) for n, q in v.items()} for k, v in anim_kit.read_grip(source).items()}
    source.animation_data.action = bpy.data.actions["Pistol_Aim_Neutral"]
    source.animation_data.action_slot = source.animation_data.action.slots[0]
    scene.frame_set(0)
    grip["rifle"] = anim_kit.read_rifle(source)
    scene["grip"] = json.dumps(grip)
    bones = source.pose.bones
    yoke = (bones["DEF-upper_arm.R"].matrix.translation + bones["DEF-upper_arm.L"].matrix.translation) / 2
    print("WZORZEC chwyt wzgledem barkow", [round(c, 3) for c in bones["DEF-hand.R"].matrix.translation - yoke],
          "lewa wzgledem prawej", [round(c, 3) for c in bones["DEF-hand.L"].matrix.translation - bones["DEF-hand.R"].matrix.translation])
    for x in list(scene.objects):
        if x != source:
            bpy.data.objects.remove(x, do_unlink=True)
    source.animation_data_clear()
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    source.name, source.hide_render = "UAL", True
    known = set(scene.objects)

    bpy.ops.import_scene.gltf(filepath=f"{ROOT}/public/assets/models/enemy_{o.model}.glb")
    rig = next(x for x in scene.objects if x.type == "ARMATURE" and x not in known)
    rig.name = "MODEL"
    for action in bpy.data.actions:
        action.use_fake_user = True
    rig.animation_data_clear()
    for x in scene.objects:
        if x.type == "MESH" and x.name.startswith(("shadow", "baton_hit")):
            x.hide_render = True
    mount = next((x for x in scene.objects if x.name == "hand_R"), None)
    if mount and not any(x.name.startswith(("muzzle", "rifle")) for x in scene.objects):
        print("UCHWYT obrot riga (w, x, y, z)", [round(c, 6) for c in anim_kit.fix_mount(rig, mount)])
    # Podłoga w kratkę 0,5 m: bez niej nie widać, czy stopa stoi.
    dark, light = material("dark", (0.16, 0.17, 0.2)), material("light", (0.26, 0.28, 0.32))
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=16, y_subdivisions=16, size=8)
    floor = bpy.context.object
    floor.data.materials.append(dark)
    floor.data.materials.append(light)
    for p in floor.data.polygons:
        p.material_index = (int((p.center.x + 8) / 0.5) + int((p.center.y + 8) / 0.5)) % 2

    camera = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.lens = 50
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light, shading.color_type = "STUDIO", "MATERIAL"
    shading.show_shadows = shading.show_cavity = True
    scene.display.render_aa = "8"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.42, 0.46, 0.52)
    scene.render.image_settings.file_format = "JPEG"


def held_shield(o, scene, rig):
    """Tarcza prowadzona za przedramieniem tak jak w grze (src/enemies/heldShield.ts)."""
    shield = scene.objects.get("shield")
    path = f"{ROOT}/src/data/enemies/{o.model}.json"
    if shield is None or not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        hold = json.load(f)["animation"]["shieldHold"]
    bone = rig.pose.bones[hold["bone"][:-1] + "." + hold["bone"][-1]]
    rig.animation_data_create()
    rig.animation_data.action = bpy.data.actions["Idle_Loop"]
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
    scene.frame_set(0)
    at = hold["position"]
    offset = Vector((at["x"], -at["z"], at["y"])) - bone.matrix.translation
    reference = bone.matrix.to_quaternion().inverted()
    shield.parent = None
    shield.rotation_mode = "QUATERNION"

    def update():
        part = Quaternion().slerp(bone.matrix.to_quaternion() @ reference, hold["rotationFollow"])
        shield.location = rig.matrix_world @ (part @ offset + bone.matrix.translation)
        shield.rotation_quaternion = part
    return update


def plasma_blade(scene, length):
    """Zastępcze ostrze: gra dokłada je sama, więc bez niego nie widać, czy klinga nie przecina ciała."""
    hand = scene.objects.get("hand_R")
    if hand is None:
        return
    bpy.ops.mesh.primitive_cylinder_add(radius=0.028, depth=length, vertices=12, rotation=(math.pi / 2, 0, 0))
    blade = bpy.context.object
    blade.data.materials.append(material("blade", (1.0, 0.95, 0.35)))
    blade.parent = hand
    blade.location = (0, -length / 2, 0)


def render(o, scene, rig, camera, actions):
    shield = held_shield(o, scene, rig)
    if o.blade:
        plasma_blade(scene, o.blade)
    # Lewy pistolet jest w pliku ustawiony pod chwyt oburącz; gra i podgląd obracają go w lustrzane odbicie prawego.
    left, right = scene.objects.get("hand_L"), scene.objects.get("hand_R")
    if left and right and any(n.startswith("Pistols_") for n in actions):
        left.rotation_mode = right.rotation_mode = "QUATERNION"
        left.rotation_quaternion = anim_kit.mirrored(right.rotation_quaternion)
    for name, action in actions.items():
        rig.animation_data_create()
        rig.animation_data.action = action
        rig.animation_data.action_slot = action.slots[0]
        length = action.frame_range[1]
        for cam in o.cams.split(","):
            pos = Vector(CAMS[cam])
            camera.location = pos
            target = Vector((0, -0.15, 0.95 if cam != "player" else 1.05))
            for i in range(o.frames):
                u = o.start + (o.end - o.start) * i / max(1, o.frames - 1)
                f = round(length * u)
                scene.frame_set(f)
                if shield:
                    shield()
                if cam.startswith("hand"):
                    target = rig.matrix_world @ rig.pose.bones[f"DEF-hand.{cam[-1]}"].matrix.translation
                    pos = target + Vector(CAMS[cam])
                camera.location = pos
                camera.rotation_euler = (target - pos).to_track_quat("-Z", "Y").to_euler()
                scene.render.filepath = os.path.join(o.out, f"{name}__{cam}__{i:03d}_{f:03d}.jpg")
                bpy.ops.render.render(write_still=True)


main()
