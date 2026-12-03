"""Skład 7. Metry glTF, Y w górę, przód +Z.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/warehouse_abandoned.py
node tools/levels/mapModelBounds.mjs
"""

import argparse
import math
import random
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Matrix, Vector
from bulwar_market import box, skin
from mall_atrium import color, form
from metro_kamienna import chunk
from port_rail import loft, prism, quad
from warehouse_kurogane import REPO, ba, beam, bpy, forklift, rod, stencil, surface, tube

RUST, IRON, PAINT = "mat_rust", "mat_metal", "mat_container_olive"
OCHRE, WOOD, PLY = "mat_container_ochre", "mat_wood", "mat_formwork_plywood"
CHAR, ASH, STONE = "mat_rubber", "mat_concrete_raw_cast", "mat_concrete"
CLOTH, TARP, SACK = "mat_fabric", "mat_market_tarp", "mat_plastic"
WAX, GLASS, WICK = "mat_plaster", "mat_glass", "mat_neon_amber"


def palette():
    for mat, tint, rough, metallic in (
        (RUST, "845932", 0.94, 0.17),
        (IRON, "697078", 0.74, 0.51),
        (PAINT, "65705c", 0.86, 0.23),
        (OCHRE, "a6874b", 0.80, 0.19),
        (WOOD, "857057", 0.95, 0),
        (PLY, "ac9470", 0.94, 0),
        (CHAR, "302d2b", 0.99, 0),
        (ASH, "93918a", 0.98, 0),
        (STONE, "64696b", 0.96, 0),
        (CLOTH, "898675", 0.97, 0),
        (TARP, "4d5e51", 0.90, 0),
        (SACK, "424750", 0.76, 0.04),
        (WAX, "d8ccaa", 0.78, 0),
        (GLASS, "9aa8ad", 0.65, 0.12),
        (WICK, "ffd090", 0.77, 0),
    ):
        ba.PALETTE[mat] = ((*color(tint), 1), 0.32 if mat == WICK else None)
        shader = ba.material(mat).node_tree.nodes["Principled BSDF"]
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metallic
        if mat == GLASS:
            shader.inputs["Alpha"].default_value = 0.46
            ba.material(mat).surface_render_method = "BLENDED"


def place_parts(parts, matrix):
    bpy.context.view_layer.update()
    for obj in parts:
        obj.matrix_world = matrix @ obj.matrix_world
    bpy.context.view_layer.update()


def z_turn(degrees):
    return Matrix.Rotation(math.radians(degrees), 4, ba._city_point((0, 0, 1)))


def offset(x, y, z):
    return Matrix.Translation(ba._city_point((x, y, z)))


def rack(r, height, span, depth, angle, stripped=False):
    # Słupki w trzech przekrojach. Jeden zewnętrzny profil załamuje się po uderzeniu.
    h, half = height, depth / 2
    levels = (0, h * 0.31, h * 0.67, h)

    def post(x, y, z):
        bend = max(0, 1 - abs(y / h - 0.31) / 0.31) if z > 0 and x < 0 else 0
        return (x + 0.19 * bend, y, z - 0.24 * bend)

    for z in (-span / 2, 0, span / 2):
        for x in (-half, half):
            pts = [post(x, y, z) for y in levels]
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                beam(r, "upright", a, b, 0.10, 0.095, RUST if i == 0 else PAINT)
            box(r, "sole_plate", x, 0.025, z, 0.18, 0.05, 0.19, RUST)
        for i, (low, high) in enumerate(zip(levels, levels[1:])):
            side = (-1) ** i * half
            beam(
                r,
                "end_lacing",
                post(side, low + 0.07, z),
                post(-side, high - 0.05, z),
                0.055,
                0.045,
                IRON,
            )
    for tier, y in enumerate((h * 0.16, h * 0.51, h * 0.92)):
        for x in (-half, half):
            if stripped and tier == 1 and x > 0:
                continue
            for bay, start in enumerate((-span / 2, 0)):
                a, b = post(x, y, start), post(x, y, start + span / 2)
                beam(r, "box_traverse", a, b, 0.085, 0.15, OCHRE if bay != tier else RUST)
                for end in (a, b):
                    box(r, "hook_plate", *end, 0.108, 0.22, 0.09, RUST)
            # Wyspy odsłoniętego podkładu na bocznej ściance lakierowanego trawersu.
            if tier != 0:
                for k, z in enumerate((-span * 0.39, -span * 0.29, -span * 0.12)):
                    patch = [
                        (z, y + 0.044),
                        (z + 0.12, y + 0.034),
                        (z + 0.21, y + 0.055),
                        (z + 0.07, y + 0.064),
                        (z - 0.04, y + 0.06),
                    ]
                    plane = x + math.copysign(0.044, x)
                    prism(r, "chipped_enamel", patch, "x", plane, plane + 0.001, RUST)
        if stripped:
            continue
        for z in (-span * 0.38, -span * 0.19, 0, span * 0.24, span * 0.40):
            beam(r, "deck_support", (-half, y - 0.018, z), (half, y - 0.018, z), 0.087, 0.054, IRON)
        if tier != 1:
            z = (-1) ** tier * (span * 0.22 if tier == 0 else -span * 0.21)
            for x in (-half * 0.58, half * 0.58):
                box(r, "pallet_runner", x, y + 0.10, z, 0.085, 0.13, 1.08, WOOD)
            for j in (0, 1, 3, 4):
                end = half * (0.61 if j == 1 else 0.94)
                beam(
                    r,
                    "pallet_board",
                    (-half * 0.92, y + 0.18, z + (j - 2) * 0.22),
                    (end, y + 0.18, z + (j - 2) * 0.22 + 0.025 * j),
                    0.16,
                    0.046,
                    PLY if j == 1 else WOOD,
                )
    if angle:
        place_parts(list(r.children), z_turn(-angle))


def rack_tall_toppled(r):
    rack(r, 8, 4.8, 1.44, 90)


def rack_tall_leaning(r):
    """Po wycentrowaniu przejście biegnie wzdłuż Z, przy X 0,45…2,25 m i Y 0…2,40 m."""
    rack(r, 8, 4.8, 1.44, 35)


def rack_low_toppled(r):
    rack(r, 2.5, 3.4, 1.04, 90)


def rack_low_damaged(r):
    rack(r, 2.5, 3.4, 1.04, 0, stripped=True)


def ceiling_lamp_broken(r):
    prism(
        r,
        "folded_reflector",
        [
            (-0.29, 0.10),
            (-0.17, 0.23),
            (0.18, 0.23),
            (0.29, 0.10),
            (0.28, 0.085),
            (0.165, 0.205),
            (-0.16, 0.205),
            (-0.28, 0.085),
        ],
        "x",
        -0.86,
        0.86,
        IRON,
    )
    box(r, "ballast", 0, 0.266, 0, 1.35, 0.078, 0.19, PAINT, 0.014)
    for x in (-0.58, 0.58):
        box(r, "hanger", x, 0.325, 0, 0.086, 0.05, 0.22, RUST)
    for z, left, right in ((-0.11, -0.26, 0.62), (0.11, -0.54, 0.34)):
        for a, b in ((-0.79, left), (right, 0.79)):
            rod(r, "dead_tube", (a, 0.125, z), (b, 0.125, z), 0.033, ASH, 10)
        for x in (-0.80, 0.80):
            box(r, "socket", x, 0.142, z, 0.08, 0.096, 0.092, CHAR)
    for x, drop in ((-0.80, 0), (-0.49, 0.018), (0.60, -0.04), (0.79, 0)):
        tube(
            r,
            "guard",
            [
                (x, 0.12, -0.275),
                (x, 0.016, -0.20),
                (x + drop, 0.01 + drop, 0.19),
                (x + drop, 0.12, 0.275),
            ],
            0.011,
            RUST,
            5,
        )
    for z in (-0.195, 0.195):
        tube(
            r,
            "snapped_guard",
            [(-0.81, 0.012, z), (-0.42, 0.012, z), (-0.21, -0.064, z + 0.018)],
            0.011,
            IRON,
            5,
        )
    for x, s in ((-0.80, 1), (0.80, -1)):
        outline = [
            (x, -0.21),
            (x + s * 0.22, -0.21),
            (x + s * 0.13, -0.09),
            (x + s * 0.28, 0.01),
            (x + s * 0.12, 0.07),
            (x + s * 0.17, 0.21),
            (x, 0.21),
        ]
        prism(r, "lens_remnant", outline, "y", 0.019, 0.031, ASH)


def ceiling_lamp_dangling(r):
    ceiling_lamp_broken(r)
    place_parts(list(r.children), offset(0, -3, 0) @ z_turn(-55) @ offset(0.58, -0.35, 0))
    tube(
        r,
        "single_feed",
        [
            (0, -0.045, 0),
            (0.028, -0.45, 0.013),
            (0.07, -1.34, 0.04),
            (0.052, -2.14, 0.026),
            (0, -3, 0),
        ],
        0.016,
        CHAR,
        7,
    )
    rod(r, "ceiling_ferrule", (0, -0.065, 0), (0, 0, 0), 0.059, IRON, 10)


def burn_barrel(r):
    # Otwarty profil płaszcza z dwiema wytłoczonymi obręczami i pustymi oknami powietrznymi.
    levels = [
        (0, 0.275),
        (0.025, 0.295),
        (0.11, 0.29),
        (0.23, 0.29),
        (0.28, 0.29),
        (0.30, 0.304),
        (0.325, 0.304),
        (0.34, 0.29),
        (0.57, 0.29),
        (0.59, 0.304),
        (0.615, 0.304),
        (0.63, 0.29),
        (0.76, 0.29),
        (0.865, 0.29),
        (0.88, 0.301),
    ]
    n = 20
    verts, faces, finishes = [], [], []
    for y, radius in levels:
        for wall_radius in (radius, radius - 0.006):
            for i in range(n):
                a = math.tau * i / n
                lip = 0.014 * math.sin(3 * a) + 0.008 * math.cos(7 * a) if y >= 0.865 else 0
                verts.append((wall_radius * math.cos(a), y + lip, wall_radius * math.sin(a)))
    for band in range(len(levels) - 1):
        for i in range(n):
            if band == 2 and i % 4 == 1:
                continue
            a, b = 2 * n * band + i, 2 * n * band + (i + 1) % n
            c, d = a + 2 * n, b + 2 * n
            mat = CHAR if band >= 12 else RUST
            if band in (5, 9) or (band in (3, 4, 7, 8, 11) and (i + band // 5) % 10 in (2, 3, 4)):
                mat = PAINT
            # Wewnętrzna powierzchnia widoczna przez otwory i od góry.
            faces.extend(((a, c, d, b), (a + n, b + n, d + n, c + n)))
            finishes.extend((mat, CHAR))
            edges = []
            if band == 0 or (band == 3 and i % 4 == 1):
                edges.append((a, b))
            if band == len(levels) - 2 or (band == 1 and i % 4 == 1):
                edges.append((d, c))
            if band == 2 and i % 4 == 0:
                edges.append((b, d))
            if band == 2 and i % 4 == 2:
                edges.append((c, a))
            for u, v in edges:
                faces.append((u, v, v + n, u + n))
                finishes.append(CHAR)
    drum = surface(r, "stamped_drum", verts, faces, RUST)
    slots = (RUST, CHAR, PAINT)
    for mat in slots[1:]:
        drum.data.materials.append(ba.material(mat))
    for polygon, mat in zip(drum.data.polygons, finishes):
        polygon.material_index = slots.index(mat)
    # Nieregularne resztki starej powłoki na płaskich polach bębna.
    for i in (0, 3, 6, 9, 13, 16, 19):
        a = (i + 0.5) * math.tau / n
        normal = Vector((math.cos(a), 0, math.sin(a)))
        tangent = Vector((-math.sin(a), 0, math.cos(a)))
        at = normal * (0.29 * math.cos(math.pi / n) + 0.001) + Vector(
            (0, 0.395 + 0.044 * math.sin(2 * a), 0)
        )
        outline = [
            (-0.038, 0.017),
            (-0.012, 0.025),
            (0.011, 0.013),
            (0.037, 0.019),
            (0.028, -0.006),
            (0.013, -0.012),
            (0.007, -0.045),
            (-0.006, -0.018),
            (-0.030, -0.025),
        ]
        surface(
            r,
            "enamel_flake",
            [at + tangent * u + Vector((0, v, 0)) for u, v in outline],
            [range(len(outline))],
            PAINT,
        )
    rod(r, "ash_bed", (0, 0.38, 0), (0, 0.41, 0), 0.278, CHAR, 16)
    for i in range(6):
        a = i * 2.39
        beam(
            r,
            "charred_split",
            (-0.11 * math.cos(a), 0.40, -0.11 * math.sin(a)),
            (0.21 * math.cos(a), 0.93 + 0.09 * math.cos(a * 2), 0.21 * math.sin(a)),
            0.067,
            0.095,
            CHAR,
        )


def pallet_fire(r):
    rng = random.Random(773)
    for i in range(13):
        a = math.tau * i / 13
        chunk(
            r,
            "masonry",
            (0.74 * math.cos(a), 0.082, 0.67 * math.sin(a)),
            (0.21, rng.uniform(0.13, 0.185), 0.30),
            (rng.uniform(-8, 8), -math.degrees(a), 5),
            (STONE, RUST, ASH)[i % 3],
        )
    form(r, "ash_pan", 0, 0, [(0.015, 0.64, 0.56, 0), (0.062, 0.50, 0.44, 0.03)], ASH, 13)
    for i in range(9):
        a = rng.uniform(-0.35, 0.35) + i % 2 * 1.35
        cx, cz = rng.uniform(-0.19, 0.19), rng.uniform(-0.21, 0.21)
        v = Vector((0.44 * math.cos(a), 0, 0.44 * math.sin(a)))
        p = Vector((cx, 0.10 + i * 0.023, cz))
        beam(
            r,
            "burnt_pallet_slat",
            p - v,
            p + v + Vector((0, 0.05, 0)),
            0.12,
            0.048,
            CHAR if i % 4 else WOOD,
        )
        beam(r, "split_end", p + v, p + v * 1.18 + Vector((0, 0.008, 0)), 0.048, 0.038, CHAR)


def tied_sack(r, x, y, z, size, mat):
    rings = []
    for level, radius, drift in (
        (0, 0.58, 0),
        (0.14, 0.92, 0),
        (0.45, 1, 0.04),
        (0.70, 0.77, 0.13),
        (0.88, 0.18, 0.22),
        (0.94, 0.105, 0.23),
        (1, 0.27, 0.25),
    ):
        rings.append(
            [
                (
                    x + size * (drift + radius * 0.53 * math.cos(a)),
                    y + size * (level + 0.025 * radius * math.sin(3 * a)),
                    z + size * radius * 0.46 * math.sin(a),
                )
                for a in (i * math.tau / 9 for i in range(9))
            ]
        )
    loft(r, "knotted_sack", rings, mat)


def mattress_camp(r):
    for x, z in ((-0.51, -0.14), (0.48, 0.16)):
        box(r, "mattress", x, 0.096, z, 0.87, 0.19, 1.88, CLOTH, 0.064)
        box(r, "piped_seam", x, 0.081, z, 0.879, 0.019, 1.887, WOOD, 0.008)
        box(r, "pillow", x + 0.025, 0.239, z - 0.66, 0.57, 0.125, 0.36, WAX, 0.055)

    def blanket(u, v):
        x = -0.51 + (u - 0.5) * 0.97 + 0.026 * math.sin(v * 9)
        y = 0.199 + 0.033 * math.sin(u * 19 + 0.7 * math.sin(v * 6)) + 0.04 * math.sin(math.pi * u)
        return (x, y - 0.125 * abs(2 * u - 1) ** 5, -0.47 + v * 1.2 + 0.034 * math.cos(u * 14))

    skin(r, "rumpled_blanket", 12, 5, blanket, TARP, (0, 0.012, 0))
    # Przekroje śpiwora: szeroki kołnierz, węższy koniec, szwy komór puchowych.
    rings = []
    for i, width in enumerate((0.31, 0.34, 0.35, 0.36, 0.33, 0.32, 0.31, 0.29, 0.26, 0.23, 0.17)):
        z = -0.37 + i * 0.135
        rings.append(
            [
                (0.48 + width * math.cos(a), 0.237 + (0.081 + 0.014 * (i % 2)) * math.sin(a), z)
                for a in (j * math.tau / 10 for j in range(10))
            ]
        )
    loft(r, "quilted_bag", rings, TARP)
    tube(
        r,
        "zip_binding",
        [
            (0.48 + w, 0.244, -0.37 + i * 0.135)
            for i, w in enumerate(
                (0.31, 0.34, 0.35, 0.36, 0.33, 0.32, 0.31, 0.29, 0.26, 0.23, 0.17)
            )
        ],
        0.012,
        CHAR,
        4,
    )
    tied_sack(r, 1.07, 0, -0.55, 0.38, SACK)
    rod(r, "tin_cup", (1.05, 0, -0.16), (1.05, 0.12, -0.16), 0.057, IRON, 9)
    ba._city_ring(r, "cup_ear", (1.11, 0.072, -0.16), 0.039, "z", 0.008, IRON, 8)


def tarp_shelter(r):
    def canopy(u, v):
        # Środkowa kalenica, wyraźny zwis między sześcioma punktami podparcia.
        ridge = 1 - abs(u * 2 - 1)
        sag = math.sin(math.pi * v)
        x = (u - 0.5) * (3 - 0.12 * sag)
        z = (v - 0.5) * 2
        y = 1.15 + 0.90 * ridge - 0.23 * sag - 0.105 * math.sin(2 * math.pi * u) ** 2
        y += 0.035 * math.sin(6 * math.pi * u + v) * sag + 0.10 * (u - 0.5)
        return (x, y, z)

    skin(r, "sagging_fly", 12, 6, canopy, TARP, (0, -0.009, 0))
    skin(
        r,
        "sewn_patch",
        3,
        2,
        lambda u, v: tuple(
            Vector(canopy(0.16 + 0.18 * u, 0.48 + 0.25 * v)) + Vector((0, 0.013, 0))
        ),
        CLOTH,
        (0, 0.005, 0),
    )
    for u in (0, 0.5, 1):
        for v in (0, 1):
            x, y, z = canopy(u, v)
            sign = 2 * v - 1
            rod(
                r,
                "salvaged_pole",
                (x * 0.99, 0, z + 0.045 * sign),
                (x, y + 0.045, z),
                0.029,
                WOOD,
                7,
            )
            end = (x * 1.12, 0.025, z + sign * (0.39 if u == 0.5 else 0.22))
            tube(
                r,
                "guy_line",
                [(x, y, z), ((x + end[0]) * 0.5, y * 0.43, (z + end[2]) * 0.5), end],
                0.012,
                PLY,
                5,
            )
            rod(r, "stake", (end[0], 0, end[2]), (end[0] + 0.018, 0.12, end[2]), 0.019, RUST, 6)
    tube(r, "ridge_seam", [canopy(0.5, i / 6) for i in range(7)], 0.013, WOOD, 5)


def shopping_cart(r):
    for x in (-0.22, 0.22):
        tube(r, "base_frame", [(x, 0.13, -0.30), (x, 0.16, 0.42), (x, 0.21, 0.45)], 0.022, RUST, 6)
        tube(
            r,
            "push_frame",
            [(x, 0.16, -0.28), (x, 0.40, -0.33), (x, 0.78, -0.39), (x, 1.02, -0.50)],
            0.022,
            IRON,
            6,
        )
        for z in (-0.28, 0.38):
            rod(r, "caster_stem", (x, 0.082, z), (x, 0.17, z + 0.023), 0.019, IRON, 6)
            rod(r, "caster", (x - 0.025, 0.064, z), (x + 0.025, 0.064, z), 0.064, CHAR, 10)
    rod(r, "grip", (-0.245, 1.02, -0.50), (0.245, 1.02, -0.50), 0.029, PAINT, 9)

    def rim(y):
        t = (y - 0.40) / 0.48
        w, back, nose = 0.19 + 0.069 * t, -0.28 - 0.109 * t, 0.36 + 0.11 * t
        return [(-w, y, back), (-w, y, nose), (w, y, nose), (w, y, back)]

    for i in range(5):
        pts = rim(0.4 + 0.12 * i)
        tube(r, "basket_band", pts, 0.015 if i in (0, 4) else 0.009, IRON, 5, closed=True)
    bottom, top = rim(0.40), rim(0.88)
    for k in range(4):
        nxt = (k + 1) % 4
        n = 8 if k % 2 == 0 else 5
        for i in range(n):
            a = Vector(bottom[k]).lerp(Vector(bottom[nxt]), i / n)
            b = Vector(top[k]).lerp(Vector(top[nxt]), i / n)
            rod(r, "basket_wire", a, b, 0.009, IRON, 4)
    for z in (-0.24, -0.12, 0, 0.12, 0.24, 0.34):
        rod(r, "basket_floor", (-0.19, 0.40, z), (0.19, 0.40, z), 0.014, RUST, 4)
    tied_sack(r, -0.049, 0.41, -0.09, 0.49, SACK)
    tied_sack(r, 0.045, 0.41, 0.23, 0.35, CLOTH)
    chunk(r, "folded_box", (0.075, 0.73, 0.11), (0.26, 0.41, 0.086), (14, -7, 8), PLY)


def cardboard_scatter(r):
    rng = random.Random(31)
    for i, (cx, cz, w, d) in enumerate(
        (
            (-0.69, -0.38, 0.68, 0.44),
            (0.22, 0.40, 0.61, 0.41),
            (0.62, -0.42, 0.51, 0.36),
            (-0.49, 0.38, 0.53, 0.34),
            (0.03, -0.05, 0.52, 0.34),
        )
    ):
        start = set(r.children)
        y = 0.015 + i * 0.008
        for j in range(2):
            box(
                r,
                "flattened_carton",
                (j - 0.5) * w * 0.51,
                y,
                0,
                w * 0.51,
                0.014,
                d,
                PLY if i % 2 else WOOD,
            )
        for sign in (-1, 1):
            for j in range(2):
                length = d * rng.uniform(0.31, 0.52)
                chunk(
                    r,
                    "crushed_flap",
                    ((j - 0.5) * w * 0.5, y + 0.022, sign * (d + length) * 0.48),
                    (w * 0.48, 0.011, length),
                    (sign * 9, (j - 0.5) * 8, 2),
                    PLY,
                )
        box(r, "packing_tape", 0, y + 0.009, 0, 0.047, 0.003, d * 0.9, CLOTH)
        place_parts(
            set(r.children) - start, offset(cx, 0, cz) @ Matrix.Rotation(rng.uniform(-1, 1), 4, "Z")
        )


def crate_broken(r):
    for i in range(6):
        box(r, "floorboard", (i - 2.5) * 0.201, 0.047, 0, 0.195, 0.09, 0.83, WOOD)
    for z in (-0.41, 0.41):
        for i in range(3):
            y = 0.11 + i * 0.18
            tip = 0.55 if z < 0 else 0.19 - i * 0.18
            profile = [
                (-0.6, y),
                (tip - 0.04, y),
                (tip + 0.045, y + 0.036),
                (tip - 0.05, y + 0.065),
                (tip + 0.08, y + 0.134),
                (tip - 0.015, y + 0.168),
                (-0.6, y + 0.168),
            ]
            prism(
                r, "splintered_siding", profile, "z", z - 0.026, z + 0.026, WOOD if i != 1 else PLY
            )
    for x in (-0.58, 0.58):
        for z in (-0.385, 0.385):
            box(r, "corner_batten", x, 0.32, z, 0.071, 0.64, 0.06, RUST)
        for i in range(3 if x < 0 else 2):
            box(r, "end_board", x, 0.18 + i * 0.18, 0, 0.06, 0.17, 0.80, WOOD)
    chunk(r, "pried_lid", (-0.28, 0.62, -0.07), (0.19, 0.053, 0.97), (6, 12, -7), PLY)
    beam(r, "fallen_plank", (0.39, 0.46, 0.39), (0.88, 0.045, 0.63), 0.14, 0.043, WOOD)


def roofing(r, cx, cy, cz, w, d, mat):
    def point(u, v):
        corrugation = (0.0, 0.032, 0.032, 0.0)[round(u * 32) % 4]
        crease = max(0, u + 0.34 * v - 0.65)
        y = cy + corrugation + 0.60 * crease + 0.10 * (v - 0.5) ** 2
        return (cx + (u - 0.5) * w - 0.23 * crease, y, cz + (v - 0.5) * d + 0.09 * crease)

    sheet = skin(r, "buckled_corrugation", 32, 3, point, mat, (0, -0.009, 0))
    sheet.data.materials.append(ba.material(RUST))
    for f in sheet.data.polygons:
        # Tlenki w dolinach i na załamaniu blachy.
        x, y, z = f.center
        if math.sin(14 * x + 2 * y) + 0.55 * math.sin(7 * y - 3 * x) > 0.89:
            f.material_index = 1


def roof_sheet_fallen(r):
    roofing(r, 0, 0.009, 0, 1.24, 2.38, IRON)


def debris_pile(r):
    rng = random.Random(53)
    form(
        r,
        "spoil",
        0,
        0,
        [(0, 1, 0.64, 0), (0.16, 0.83, 0.50, -0.03), (0.35, 0.34, 0.24, 0.06)],
        STONE,
        11,
    )
    for i in range(26):
        a = i * 2.39996
        rad = math.sqrt((i + 0.5) / 26)
        x, z = 1.12 * rad * math.cos(a), 0.72 * rad * math.sin(a)
        y = 0.30 * (1 - rad**1.4)
        size = rng.uniform(0.14, 0.37)
        form(
            r,
            "spalled_concrete",
            x,
            z,
            [
                (y, 0.46 * size, size * 0.53, 0),
                (y + 0.23 * size, size * 0.64, size * 0.53, 0.02),
                (y + 0.49 * size, 0.38 * size, 0.29 * size, -0.024),
            ],
            ASH if i % 4 == 0 else STONE,
            5 + i % 3,
        )
    roofing(r, -0.19, 0.24, -0.06, 0.77, 0.85, IRON)
    for z in (0.19, 0.26):
        tube(
            r,
            "rebar",
            [(-0.83, 0.11, z), (-0.41, 0.30, z), (-0.13, 0.42, z - 0.13), (0.23, 0.36, z - 0.09)],
            0.014,
            RUST,
            6,
        )


def forklift_wreck(r):
    forklift(r)
    replace = {
        "mat_container_navy": CHAR,
        "mat_trim": CHAR,
        "mat_crane_paint": RUST,
        "mat_machine": IRON,
    }
    for obj in list(r.children):
        part = obj.name.split(".")[0]
        if part in {"tyre", "hub", "disc", "beacon", "beacon_plinth", "headlamp", "step_tread"}:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        mat = obj.data.materials[0].name
        if mat in replace:
            obj.data.materials[0] = ba.material(replace[mat])
    for x, h in ((-0.95, 0.40), (0.15, 0.205)):
        axle_y = 0.25 if x < 0 else 0.32
        rod(r, "bare_axle", (x, axle_y, -0.46), (x, axle_y, 0.46), 0.065, IRON, 8)
        for side in (-1, 1):
            z = 0.28 * side
            prism(
                r,
                "crib_block",
                [
                    (x - 0.165, 0),
                    (x + 0.165, 0),
                    (x + 0.165, h - 0.025),
                    (x + 0.14, h),
                    (x - 0.13, h),
                    (x - 0.165, h - 0.034),
                ],
                "z",
                z - 0.1025,
                z + 0.1025,
                STONE,
            )
            for dx in (-0.075, 0.075):
                quad(
                    r,
                    "block_cavity",
                    (x + dx, h * 0.48, z + side * 0.103),
                    0.074,
                    h * 0.40,
                    "+z" if side > 0 else "-z",
                    CHAR,
                )
            rod(r, "brake_drum", (x, axle_y, side * 0.45), (x, axle_y, side * 0.50), 0.119, RUST, 8)
    for z in (-0.445, 0.445):
        prism(
            r,
            "window_splinters",
            [
                (-0.90, 1.88),
                (-0.64, 1.88),
                (-0.70, 1.81),
                (-0.763, 1.845),
                (-0.795, 1.72),
                (-0.835, 1.80),
                (-0.89, 1.68),
            ],
            "z",
            z - 0.005,
            z + 0.005,
            GLASS,
        )
        prism(
            r,
            "paint_island",
            [
                (-1.32, 0.56),
                (-1.14, 0.55),
                (-1.17, 0.60),
                (-1.01, 0.63),
                (-1.12, 0.66),
                (-1.25, 0.65),
            ],
            "z",
            1.116 * z - 0.002,
            1.116 * z + 0.002,
            OCHRE,
        )
    tube(
        r,
        "torn_hose",
        [(0.27, 0.85, 0.39), (0.15, 0.60, 0.53), (0.13, 0.21, 0.56), (0.24, 0.08, 0.61)],
        0.018,
        CHAR,
        6,
    )


def shutter(r, variant):
    for s in (-1, 1):
        x = 2.44 * s
        box(r, "guide_jamb", x, 2.50, 0, 0.12, 5, 0.23, IRON)
        box(r, "guide_lip", x - 0.05 * s, 2.33, 0.115, 0.045, 4.66, 0.038, RUST)
        for y in (0.22, 1.34, 2.64, 3.98):
            rod(r, "anchor_head", (x, y, 0.11), (x, y, 0.13), 0.028, CHAR, 6)
    box(r, "coil_hood", 0, 4.84, 0, 4.87, 0.32, 0.38, PAINT, 0.035)
    for s in (-1, 1):
        box(r, "hood_ear", 2.44 * s, 4.82, 0, 0.12, 0.36, 0.41, RUST)
    bottom = 2.50 if variant == "half" else 0
    count = 14 if variant == "half" else 28
    pitch = (4.72 - bottom) / count
    for i in range(count):
        y = bottom + pitch * i
        breached = variant == "broken" and y < 2.45
        if breached:
            neck = 0.26 * max(0, (y - 1.6) / 0.85) ** 2
            left = -0.98 + 0.12 * math.sin(1.7 * i) + neck
            right = 0.99 + 0.16 * math.cos(1.1 * i) - neck
            stretches = [(-2.39, left), (right, 2.39)]
        else:
            stretches = [(-2.39, 2.39)]
        for lo, hi in stretches:
            rings = []
            segments = 2 if breached or (variant == "broken" and y < 3.25) else 1
            for j in range(segments + 1):
                f = j / segments
                bend = (f if lo < 0 else 1 - f) ** 3 if breached else 0
                if variant == "broken" and not breached:
                    bend = math.sin(math.pi * f) * max(0, 1 - (y - 2.45) / 0.8)
                x = lo + (hi - lo) * f
                z = 0.29 * bend * math.cos(0.23 * i)
                lift = 0.16 * bend * math.sin(i * 0.27)
                if i == 0:
                    lift = abs(lift)
                rings.append(
                    [
                        (x, y + lift + v * pitch, z + d)
                        for v, d in (
                            (0, -0.035),
                            (0.12, 0.021),
                            (0.24, 0.036),
                            (0.94, 0.018),
                            (1, -0.035),
                        )
                    ]
                )
            loft(r, "curtain_lath", rings, RUST if i in (0, 1, 7, 17, 26) else IRON)
    box(r, "bay_number_plate", 1.58, 4.84, 0.197, 0.54, 0.24, 0.018, CHAR)
    stencil(
        r, {"half": "02", "closed": "03", "broken": "07"}[variant], 1.45, 4.75, 0.208, 0.18, PLY
    )


def shutter_door_closed(r):
    shutter(r, "closed")


def shutter_door_half(r):
    shutter(r, "half")


def shutter_door_broken(r):
    shutter(r, "broken")


def cage_fence_torn(r):
    width, height = 3, 2.48
    for x in (-width / 2, width / 2):
        box(r, "foot", x, 0.035, 0, 0.18, 0.07, 0.18, RUST)
        box(r, "fence_post", x, height / 2, 0, 0.072, height, 0.072, IRON)
    beam(r, "lintel", (-1.50, height, 0), (1.5, height, 0), 0.059, 0.063, RUST)
    # Każde półpłótno jest rozcięte pośrodku. Odgięte końce zostają u góry przy drucie nośnym.
    h = height - 0.09
    for side in (-1, 1):

        def warped(u, v):
            flap = max(0, 1 - u / 0.76) * max(0, 1 - (v / h) ** 2)
            return (
                side * (u + 0.48 * flap),
                0.045 + v + 0.14 * flap,
                0.54 * flap * (1 if side > 0 else -0.78),
            )

        for slope in (-1.25, 1.25):
            for k in range(-9, 21):
                bias = 0.235 * k
                ua, ub = sorted((-bias / slope, (h - bias) / slope))
                lo, hi = max(0, ua), min(1.47, ub)
                if hi - lo < 0.015:
                    continue
                knots = [lo] + ([0.76] if lo + 0.001 < 0.76 < hi - 0.001 else []) + [hi]
                tube(
                    r,
                    "cut_diamond_wire",
                    [warped(u, bias + slope * u) for u in knots],
                    0.009,
                    IRON,
                    4,
                )
        for v in (0.23, 0.70, 1.40):
            a = Vector(warped(0, v))
            rod(r, "cut_tail", a, a + Vector((-side * 0.071, 0.055, 0.06 * side)), 0.011, RUST, 5)


def candle_shrine(r):
    # Krzesło zwrócone ku -Z, skrzynka ze zniczami przed siedzeniem.
    for x in (-0.22, 0.22):
        for z in (0.14, 0.55):
            beam(
                r,
                "splayed_leg",
                (x * 1.14, 0.01, z + (0.04 if z > 0.3 else -0.04)),
                (x, 0.48, z),
                0.047,
                0.049,
                WOOD,
            )
        beam(r, "chair_back", (x, 0.45, 0.55), (x, 0.93, 0.62), 0.041, 0.051, WOOD)
    for i in range(4):
        box(r, "seat_slat", 0, 0.48, 0.15 + 0.111 * i, 0.50, 0.037, 0.103, WOOD)
    for y, z in ((0.73, 0.592), (0.84, 0.609)):
        box(r, "back_slat", 0, y, z, 0.49, 0.088, 0.028, WOOD, 0.008)
    for x in (-0.33, 0.33):
        box(r, "box_end", x, 0.145, -0.31, 0.048, 0.29, 0.45, WOOD)
    for i in range(4):
        box(r, "crate_top", -0.263 + 0.175 * i, 0.306, -0.31, 0.164, 0.036, 0.47, PLY)
    for z in (-0.53, -0.09):
        for y in (0.077, 0.217):
            box(r, "crate_side", 0, y, z, 0.68, 0.118, 0.035, WOOD)
    rng = random.Random(44)
    for i in range(16):
        on_crate = i < 10
        x = -0.26 + (i % 5) * 0.13 if on_crate else -0.43 + (i - 10) * 0.17
        z = -0.44 + i // 5 * 0.21 if on_crate else -0.68 - rng.random() * 0.15
        y = 0.324 if on_crate else 0
        radius = rng.uniform(0.025, 0.046)
        ht = rng.uniform(0.075, 0.245)
        if i in (0, 8, 11, 14):
            profile = [
                (y, 0.052),
                (y + 0.016, 0.057),
                (y + 0.085, 0.054),
                (y + 0.085, 0.047),
                (y + 0.014, 0.049),
            ]
            loft(
                r,
                "votive_jar",
                [
                    [
                        (x + rad * math.cos(a), level, z + rad * math.sin(a))
                        for a in (j * math.tau / 8 for j in range(8))
                    ]
                    for level, rad in profile
                ],
                GLASS,
            )
            y += 0.016
            ht = 0.053 + 0.16 * ht
        rod(r, "wax_pillar", (x, y, z), (x, y + ht, z), radius, WAX, 8)
        if i % 2 == 0:
            rod(
                r,
                "wax_run",
                (x + 0.9 * radius, y + 0.53 * ht, z),
                (x + 0.9 * radius, y + ht, z),
                0.007,
                WAX,
                5,
            )
        rod(r, "candle_tip", (x, y + ht, z), (x + 0.004, y + ht + 0.029, z), 0.009, WICK, 5, 0.001)


def catwalk_collapsed(r):
    # Odcinek odpowiada przerwie 6 m w H5. Drugi koniec spoczywa na podwiniętym dźwigarze.
    def deck(x, z):
        return (x, 0.13 + 0.14 * (z + 2.85) + 0.055 * x * (z + 2.85), z)

    for x in (-0.94, 0.94):
        beam(r, "stringer", deck(x, -2.85), deck(x, 2.85), 0.10, 0.17, RUST)
        rail = []
        for i, z in enumerate((-2.75, -0.99, 0.85, 2.66)):
            base = Vector(deck(x, z))
            bend = 0.40 if (x > 0 and i >= 2) or (x < 0 and i == 0) else 0.07
            top = base + Vector((bend * x, 1.04 - bend, 0.17 * math.sin(z)))
            beam(r, "bent_stanchion", base, top, 0.048, 0.048, IRON)
            rail.append(top)
        tube(r, "handrail", rail, 0.032, PAINT, 6)
        beam(r, "folded_bearer", deck(x, 2.69), (x * 0.81, 0.095, 2.15), 0.13, 0.14, IRON)
        beam(r, "crushed_flange", (x * 0.81, 0.095, 2.15), (x * 0.94, 0.08, 2.88), 0.12, 0.14, RUST)
    for i in range(35):
        z = -2.80 + i * 0.165
        end = 0.92 if i < 31 else 0.92 - 0.16 * (i % 3)
        beam(r, "cross_grating", deck(-0.92, z), deck(end, z), 0.045, 0.059, IRON)
    for i in range(9):
        x = (i - 4) * 0.208
        stop = 2.79 - 0.19 * ((i + 1) % 3)
        beam(r, "bearing_bar", deck(x, -2.85), deck(x, stop), 0.029, 0.075, IRON)


BUILDERS = (
    rack_tall_toppled,
    rack_tall_leaning,
    rack_low_toppled,
    rack_low_damaged,
    ceiling_lamp_broken,
    ceiling_lamp_dangling,
    burn_barrel,
    pallet_fire,
    mattress_camp,
    tarp_shelter,
    shopping_cart,
    cardboard_scatter,
    crate_broken,
    debris_pile,
    roof_sheet_fallen,
    forklift_wreck,
    shutter_door_closed,
    shutter_door_half,
    shutter_door_broken,
    cage_fence_torn,
    candle_shrine,
    catwalk_collapsed,
)


def vertices(root):
    bpy.context.view_layer.update()
    return [obj.matrix_world @ v.co for obj in root.children for v in obj.data.vertices]


def render_views(root, folder):
    scene = ba._preview_scene((840, 840), (0.12, 0.14, 0.17))
    scene.render.dither_intensity = 0
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 85
    scene.display.shading.show_object_outline = False
    scene.display.shading.cavity_type = "WORLD"
    scene.display.shading.background_type = "WORLD"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.70
    points = vertices(root)
    front = (0.45, -0.58, 1) if "lamp" in root.name else (0.46, 0.36, 1)
    for view, direction in (("front", front), ("side", (1, 0.23, -0.27)), ("top", (0, 1, 0.0001))):
        cam = ba._preview_camera(scene, (0, 0, 0), ba._city_point(direction), 30)
        rot = cam.rotation_euler.to_quaternion()
        inv = rot.inverted()
        flat = [inv @ p for p in points]
        lo = Vector([min(p[i] for p in flat) for i in range(3)])
        hi = Vector([max(p[i] for p in flat) for i in range(3)])
        cam.location += rot @ ((lo + hi) / 2)
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = max(hi.x - lo.x, hi.y - lo.y) * 1.13
        scene.render.filepath = str(folder / f"{root.name}-{view}.png")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", nargs="+", choices=["ab_" + b.__name__ for b in BUILDERS])
    parser.add_argument("--no-preview", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    for build in BUILDERS:
        name = "ab_" + build.__name__
        if args.only and name not in args.only:
            continue
        ba.reset_scene()
        root = ba._port_root(name)
        palette()
        build(root)
        ba._port_merge(root, {})
        if build != ceiling_lamp_dangling:
            pts = vertices(root)
            center = [(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in (0, 1)]
            place_parts(
                list(root.children),
                Matrix.Translation((-center[0], -center[1], -min(p.z for p in pts))),
            )
        triangles = sum(len(p.vertices) - 2 for obj in root.children for p in obj.data.polygons)
        if triangles > 1500:
            raise ValueError(f"{name}: {triangles} > 1500 tri")
        print(f"[abandoned] {name} {triangles} tri", flush=True)
        ba.export_glb(
            root, str(REPO / "public/assets/models/city" / (name + ".glb")), animations=False
        )
        if not args.no_preview:
            folder = REPO / "artifacts/models/ab"
            folder.mkdir(parents=True, exist_ok=True)
            render_views(root, folder)


if __name__ == "__main__":
    main()
