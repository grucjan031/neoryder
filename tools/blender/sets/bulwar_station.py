"""Stacja Bulwar Północny. blender -b -P tools/blender/sets/bulwar_station.py [-- --only ID]"""

import argparse
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from bulwar_market import REPO, box, fit, frame, skin, turned, ba, rod, beam, tube, panel
from warehouse_kurogane import previews, stencil
from port_rail import quad, prism
from warehouse_kurogane import surface
from mall_atrium import materials, finish_glazing

STEEL, DARK, GOLD = "mat_metal", "mat_trim", "mat_hivis"
WOOD, STONE, PAPER = "mat_wood", "mat_machine", "mat_plaster"
NAVY, OLIVE, OCHRE = "mat_container_navy", "mat_container_olive", "mat_container_ochre"
GLASS, WHITE, SCREEN = "mat_glass_clear", "mat_light_panel", "mat_screen_status"
AMBER, GREEN, BLUE, VIOLET = ["mat_neon_" + s for s in ("amber", "green", "blue", "violet")]
RUBBER, FABRIC = "mat_rubber", "mat_fabric"
TAU = math.tau


def face(r, name, x, y, z, w, h, mat):
    return quad(r, name, (x, y, z), w, h, "+z", mat)


def disk(r, name, x, y, z, radius, height, mat, sides=12):
    return rod(r, name, (x, y, z), (x, y + height, z), radius, mat, sides)


def badge(r, x, y, z, w, h):
    panel(r, "bezel", x, y, z, w, h, 0.035, 0.09 * h, GOLD)
    face(r, "display", x, y, z + 0.019, w * 0.87, h * 0.76, SCREEN)


def stn_ticket_gate(r):
    for s in (-1, 1):
        x = 0.53 * s
        profile = [
            (-0.15, -0.68),
            (-0.09, -0.8),
            (0.09, -0.8),
            (0.15, -0.68),
            (0.15, 0.66),
            (0.1, 0.77),
            (0, 0.8),
            (-0.1, 0.77),
            (-0.15, 0.66),
        ]
        for y, h, scale, mat in [
            (0, 0.09, 0.92, DARK),
            (0.09, 0.87, 1, STEEL),
            (0.96, 0.08, 1, GOLD),
            (1.04, 0.06, 0.98, DARK),
        ]:
            prism(r, "bullnose", [(x + 0.80 * a * scale, b * scale) for a, b in profile], "y", y, y + h, mat)
        badge(r, x, 0.88, 0.76, 0.19, 0.12)
        disk(r, "validator", x, 1.10, 0.39, 0.085, 0.008, AMBER)
        for j in range(3):
            box(r, "vent", x, 0.30 + j * 0.07, 0.764, 0.13, 0.016, 0.02, DARK)
        ba._port_box(r, "folded_glass", (0.024, 0.54, 0.47), (s * 0.379, 0.68, -0.14), yaw=s * 4, mat=GLASS)
        for y in (0.47, 0.87):
            box(r, "hinge", s * 0.399, y, -0.32, 0.062, 0.067, 0.069, GOLD)
        for dx in (-1, 1):
            beam(r, "arrow", (x, 0.69, 0.795), (x + dx * 0.07, 0.61, 0.788), 0.015, 0.027, GREEN)


def stn_ticket_machine(r):
    panel(r, "cabinet", 0, 0.94, -0.05, 0.86, 1.88, 0.58, 0.075, STONE)
    box(r, "plinth", 0, 0.08, 0, 0.9, 0.16, 0.7, DARK)
    panel(r, "console", 0, 1.16, 0.26, 0.73, 1.12, 0.08, 0.06, NAVY)
    badge(r, 0, 1.44, 0.314, 0.60, 0.36)
    for i in range(3):
        for j in range(3):
            box(r, "key", -0.22 + i * 0.079, 1.13 - j * 0.062, 0.32, 0.061, 0.042, 0.025, PAPER)
    box(r, "card_slot", 0.19, 1.10, 0.33, 0.17, 0.033, 0.055, GOLD)
    frame(r, 0, 0.57, 0.271, 0.59, 0.18, 0.026, STEEL)
    box(r, "ticket_tray", 0, 0.48, 0.32, 0.58, 0.035, 0.13, GOLD)
    for i in range(2):
        face(r, "sticker", 0.23 - i * 0.14, 0.29, 0.244, 0.09, 0.05, PAPER)
    box(r, "visor", 0, 1.85, 0.12, 0.90, 0.10, 0.48, DARK, 0.012)
    box(r, "visor_light", 0, 1.812, 0.33, 0.74, 0.022, 0.035, WHITE)


def stn_ticket_window(r):
    for x in (-1.14, 1.14):
        box(r, "oak_jamb", x, 1.30, 0, 0.12, 2.6, 0.26, WOOD)
        box(r, "inlay", x, 1.30, 0.14, 0.027, 2.50, 0.025, GOLD)
    box(r, "apron", 0, 0.52, 0, 2.2, 1.04, 0.18, WOOD)
    for i in range(10):
        box(r, "fluting", (i - 4.5) * 0.21, 0.49, 0.103, 0.025, 0.85, 0.035, GOLD)
    box(r, "counter", 0, 1.04, 0, 2.4, 0.09, 0.50, STONE, 0.015)
    # Szyba z rzeczywistym otworem mownym w kształcie ośmiokąta.
    angles = sorted(
        {TAU * (k + 0.5) / 8 for k in range(8)}
        | {math.atan2(v, u) % TAU for u in (-1.09, 1.09) for v in (-0.46, 0.98)}
    )
    for a, b in zip(angles, angles[1:] + angles[:1]):

        def point(angle, outer):
            u, v = math.cos(angle), math.sin(angle)
            t = min(1.09 / abs(u), (0.98 if v > 0 else 0.46) / abs(v)) if outer else 0.12
            return (t * u, 1.54 + t * v, 0.031)

        surface(
            r,
            "pane",
            [point(a, False), point(a, True), point(b, True), point(b, False)],
            [(0, 1, 2, 3)],
            GLASS,
        )
        rod(r, "speech_ring", point(a, False), point(b, False), 0.012, GOLD, 4)
    for j in range(8):
        box(r, "shutter", 0, 1.89 + 0.085 * j, 0.10, 2.17, 0.075, 0.06, STEEL)
    box(r, "pelmet", 0, 2.54, 0, 2.4, 0.12, 0.30, WOOD)
    frame(r, 0.73, 1.48, 0.07, 0.48, 0.22, 0.022, GOLD)


def stn_departure_board(r):
    frame(r, 0, 1.08, 0, 6, 2.16, 0.09, STEEL)
    box(r, "housing", 0, 1.08, -0.13, 5.94, 2.11, 0.26, DARK, 0.025)
    for j in range(8):
        for i in range(17):
            x = (i - 8) * 0.337
            y = 0.22 + j * 0.195
            box(r, "split_flap", x, y, 0.055, 0.318, 0.171, 0.035, NAVY)
            face(r, "hinge", x, y, 0.074, 0.318, 0.012, DARK)
            if i % 5 != 4:
                face(r, "legend", x - 0.017, y + 0.017, 0.075, 0.11 + 0.028 * ((i + j) % 4), 0.023, GOLD)
    box(r, "crown", 0, 1.91, 0.06, 5.76, 0.25, 0.10, STONE)
    stencil(r, "2048", 2.08, 1.82, 0.113, 0.18, AMBER)
    for x in (-2.25, 2.25):
        tube(
            r,
            "hanger",
            [(x - 0.17, 2.12, 0), (x - 0.17, 2.38, 0), (x + 0.17, 2.38, 0), (x + 0.17, 2.12, 0)],
            0.025,
            GOLD,
            6,
        )


def stn_hall_clock(r):
    panel(r, "clock_case", 0, 0.78, 0, 1.50, 1.55, 1.48, 0.14, DARK)
    for side in range(4):
        a = side * TAU / 4

        def p(u, v, d):
            return (u * math.cos(a) + d * math.sin(a), 0.78 + v, d * math.cos(a) - u * math.sin(a))

        rod(r, "brass_bezel", p(0, 0, 0.71), p(0, 0, 0.80), 0.745, GOLD, 20)
        surface(
            r,
            "opal_dial",
            [p(0.676 * math.cos(k * TAU / 32), 0.676 * math.sin(k * TAU / 32), 0.814) for k in range(32)],
            [tuple(range(32))],
            WHITE,
        )
        for j in range(12):
            t = j * TAU / 12
            surface(
                r,
                "index",
                [
                    p(
                        radius * math.sin(t) + offset * math.cos(t),
                        radius * math.cos(t) - offset * math.sin(t),
                        0.825,
                    )
                    for radius, offset in ((0.55, -0.015), (0.55, 0.015), (0.63, 0.015), (0.63, -0.015))
                ],
                [(0, 1, 2, 3)],
                DARK,
            )
        for u, v in ((-0.37, 0.24), (0.22, 0.47)):
            beam(r, "hand", p(0, 0, 0.835), p(u, v, 0.835), 0.031, 0.042, AMBER)
    turned(r, "crown", 0, 0, [(1.47, 0.64), (1.54, 0.67), (1.60, 0.16)], GOLD, 12)
    turned(r, "suspension", 0, 0, [(1.59, 0.065), (2.49, 0.05), (2.56, 0.17), (2.60, 0.17)], STEEL, 12)


def bench(r, w):
    for x in (-w * 0.37, w * 0.37):
        tube(
            r,
            "cast_leg",
            [
                (x, 0.025, 0.31),
                (x, 0.10, 0.30),
                (x, 0.30, 0.20),
                (x, 0.41, 0.03),
                (x, 0.32, -0.15),
                (x, 0.04, -0.28),
            ],
            0.042,
            DARK,
            6,
        )
        tube(
            r,
            "scroll",
            [(x, 0.38, 0.25), (x, 0.55, 0.28), (x, 0.62, 0.15), (x, 0.64, -0.18), (x, 0.86, -0.28)],
            0.029,
            GOLD,
            6,
        )
    for j in range(4):
        box(r, "seat_slat", 0, 0.423, -0.19 + j * 0.135, w, 0.065, 0.115, WOOD)
    for j in range(3):
        box(r, "back_slat", 0, 0.62 + j * 0.135, -0.25 - j * 0.031, w, 0.109, 0.06, WOOD)
    tube(
        r, "armrest", [(0, 0.445, 0.21), (0, 0.62, 0.22), (0, 0.65, -0.16), (0, 0.61, -0.24)], 0.024, GOLD, 6
    )


def stn_bench(r):
    bench(r, 2.4)


def stn_platform_bench(r):
    bench(r, 2.68)
    for x in (-1.41, 0, 1.41):
        box(r, "post", x, 1.12, -0.42, 0.075, 2.24, 0.08, STEEL)
    for x in (-0.70, 0.70):
        face(r, "windscreen", x, 1.23, -0.421, 1.32, 1.86, GLASS)
        box(r, "safety_band", x, 0.98, -0.40, 1.32, 0.045, 0.018, GOLD)
    box(r, "awning", 0, 2.24, -0.02, 3, 0.12, 0.9, STONE, 0.024)
    frame(r, 0.69, 1.59, -0.38, 0.78, 0.60, 0.035, GOLD, PAPER)
    for j in range(4):
        face(r, "timetable_row", 0.66, 1.44 + j * 0.09, -0.351, 0.58, 0.019, DARK)


def cans(r, x, y, z, cols, rows, step=0.12):
    for j in range(rows):
        for i in range(cols):
            px, py = x + i * step, y + j * step * 1.9
            disk(r, "can", px, py, z, 0.39 * step, 1.32 * step, (OLIVE, OCHRE, NAVY)[(i + j) % 3], 8)
            surface(
                r,
                "can_lid",
                [
                    (
                        px + 0.38 * step * math.cos(k * TAU / 8),
                        py + 1.32 * step + 0.001,
                        z + 0.38 * step * math.sin(k * TAU / 8),
                    )
                    for k in range(8)
                ],
                [tuple(reversed(range(8)))],
                STEEL,
            )
        box(
            r,
            "rack",
            x + (cols - 1) * step / 2,
            y + j * step * 1.9 - 0.017,
            z,
            cols * step,
            0.03,
            0.14,
            STONE,
        )


def stn_kiosk(r):
    box(r, "stall_base", 0, 0.54, 0, 2.45, 1.08, 1.64, OLIVE, 0.035)
    box(r, "counter", 0, 1.1, 0.12, 2.60, 0.09, 1.65, WOOD)
    for x in (-1.17, 1.17):
        for z in (-0.74, 0.72):
            box(r, "upright", x, 1.71, z, 0.073, 1.21, 0.073, GOLD)
    box(r, "roof", 0, 2.35, 0, 2.6, 0.12, 1.8, DARK, 0.02)
    frame(r, 0, 2.55, 0.53, 1.9, 0.30, 0.035, GOLD)
    for j in range(4):
        box(r, "shutter", 0, 2.27 - j * 0.062, 0.73, 2.36, 0.054, 0.05, STONE)
    frame(r, 0.71, 1.65, -0.45, 0.74, 0.92, 0.05, STEEL)
    cans(r, 0.49, 1.26, -0.36, 3, 2)
    box(r, "cooler_light", 0.71, 2.05, -0.36, 0.63, 0.035, 0.08, BLUE)
    for j in range(3):
        for i in range(4):
            ba._port_box(
                r,
                "periodical",
                (0.20, 0.25, 0.032),
                (-1 + i * 0.22, 1.25 + j * 0.18, 0.52 - j * 0.10),
                pitch=-13,
                mat=(PAPER, OCHRE, NAVY)[(i + j) % 3],
            )
        box(r, "rack_lip", -0.67, 1.16 + j * 0.18, 0.56 - j * 0.10, 0.94, 0.045, 0.08, GOLD)
    for i in range(9):
        box(r, "counter_reed", (i - 4) * 0.27, 0.55, 0.83, 0.035, 0.86, 0.032, WOOD)


def stn_milk_bar_counter(r):
    box(r, "service_base", 0, 0.49, 0, 3.49, 0.98, 1.01, WOOD, 0.026)
    box(r, "laminate_top", 0, 1.01, 0, 3.60, 0.08, 1.10, PAPER, 0.018)
    for i in range(12):
        box(r, "reed", (i - 5.5) * 0.284, 0.49, 0.51, 0.036, 0.85, 0.034, GOLD)
    for x in (-1.72, 1.72):
        box(r, "hatch_jamb", x, 1.62, -0.47, 0.10, 1.34, 0.10, STEEL)
    box(r, "pass_shelf", 0, 1.65, -0.39, 3.4, 0.055, 0.26, WOOD)
    frame(r, 0, 2.06, -0.46, 2.13, 0.47, 0.04, GOLD)
    for j in range(3):
        face(r, "menu_line", -0.12, 1.94 + j * 0.11, -0.434, 1.47, 0.018, PAPER)
    box(r, "task_light", 0, 1.815, -0.40, 1.3, 0.036, 0.09, WHITE)
    for x in (-1.52, -0.61):
        box(r, "display_stanchion", x, 1.30, 0.41, 0.037, 0.50, 0.04, GOLD)
    box(r, "display_roof", -1.065, 1.54, 0.23, 0.98, 0.045, 0.43, STEEL)
    face(r, "display_glass", -1.06, 1.31, 0.421, 0.86, 0.42, GLASS)
    for x in (-1.30, -0.86):
        for i in range(4):
            turned(r, "plates", x, 0.22, [(1.05 + i * 0.034, 0.134), (1.08 + i * 0.034, 0.173)], PAPER, 12)
    for x in (-0.22, 0.40):
        panel(r, "steam_pan", x, 1.105, 0, 0.54, 0.10, 0.51, 0.037, STEEL)
        box(r, "domed_cover", x, 1.18, 0, 0.48, 0.09, 0.43, STONE, 0.025)
        tube(
            r,
            "handle",
            [(x - 0.08, 1.22, 0), (x - 0.08, 1.27, 0), (x + 0.08, 1.27, 0), (x + 0.08, 1.22, 0)],
            0.014,
            GOLD,
        )
    panel(r, "till", 1.22, 1.17, 0.08, 0.57, 0.24, 0.54, 0.04, NAVY)
    badge(r, 1.22, 1.41, 0.10, 0.43, 0.21)


def stn_bar_table(r):
    disk(r, "pedestal_foot", 0, 0, 0, 0.29, 0.06, DARK)
    disk(r, "pedestal", 0, 0.05, 0, 0.075, 0.82, GOLD)
    turned(r, "tabletop", 0, 0, [(0.85, 0.48), (0.88, 0.51), (0.93, 0.51)], WOOD, 16)
    for x, z in ((-0.65, 0), (0.65, 0), (0, 0.65), (0, -0.65)):
        turned(
            r,
            "stool_base",
            x,
            z,
            [(0, 0.153), (0.045, 0.153), (0.11, 0.042), (0.48, 0.042), (0.52, 0.14)],
            STEEL,
            6,
        )
        disk(r, "stool_pad", x, 0.52, z, 0.17, 0.07, OLIVE, 8)
    for x in (-0.22, 0.21):
        disk(r, "plate", x, 0.929, 0.08, 0.16, 0.023, PAPER, 8)
        for i in range(3):
            px = x + (i - 1) * 0.072
            turned(
                r,
                "dumpling",
                px,
                0.08 + (0.04 if i % 2 else 0),
                [(0.951, 0.051), (0.985, 0.048), (1.007, 0.013)],
                OCHRE,
                5,
            )
        turned(r, "cup", x, -0.19, [(0.93, 0.045), (1.05, 0.057), (1.05, 0.043), (0.97, 0.035)], PAPER, 8)
    panel(r, "napkin_holder", 0, 0.99, -0.06, 0.12, 0.12, 0.056, 0.016, STEEL)


def stn_vending(r):
    box(r, "cabinet_back", 0, 0.97, -0.24, 0.99, 1.94, 0.31, NAVY, 0.028)
    for x in (-0.47, 0.47):
        box(r, "side", x, 0.98, 0, 0.06, 1.9, 0.78, STONE)
    for y in (0.44, 1.89):
        box(r, "fascia", 0, y, 0, 1, 0.12, 0.8, DARK)
    panel(r, "delivery", 0, 0.25, 0, 1, 0.5, 0.78, 0.035, STONE)
    frame(r, -0.09, 0.28, 0.38, 0.55, 0.18, 0.027, STEEL)
    box(r, "key_column", 0.36, 1.14, 0.29, 0.19, 1.34, 0.20, DARK)
    badge(r, 0.36, 1.54, 0.40, 0.16, 0.16)
    for j in range(5):
        face(r, "selection", 0.36, 1.31 - j * 0.094, 0.394, 0.098, 0.046, GOLD)
    cans(r, -0.35, 0.62, 0.14, 4, 4, 0.143)
    face(r, "glazing", -0.10, 1.19, 0.381, 0.67, 1.30, GLASS)
    box(r, "light", -0.445, 1.18, 0.39, 0.025, 1.26, 0.018, BLUE)


def case(r, x, y, z, w, h, d, mat):
    panel(r, "case_shell", x, y + h / 2, z, w, h, d, 0.12 * min(w, h), mat)
    for s in (-1, 1):
        box(r, "leather_strap", x + s * w * 0.32, y + h / 2, z, 0.042, h + 0.006, d + 0.008, DARK)
    tube(
        r,
        "grip",
        [
            (x - 0.07, y + h, z),
            (x - 0.07, y + h + 0.045, z),
            (x + 0.07, y + h + 0.045, z),
            (x + 0.07, y + h, z),
        ],
        0.015,
        GOLD,
        4,
    )


def soft_bag(r, x, y, z, w, h, d):
    ba._city_hull(
        r,
        "canvas_bag",
        [
            [
                (x + w * rw * math.cos(k * TAU / 8), y + h * level, z + d * rd * math.sin(k * TAU / 8))
                for k in range(8)
            ]
            for level, rw, rd in (
                (0, 0.43, 0.42),
                (0.14, 0.50, 0.50),
                (0.68, 0.48, 0.47),
                (0.94, 0.39, 0.34),
                (1, 0.24, 0.24),
            )
        ],
        FABRIC,
    )
    panel(r, "zip_pocket", x, y + h * 0.38, z + d * 0.45, w * 0.65, h * 0.36, d * 0.16, 0.033, NAVY)
    box(r, "zipper", x, y + h * 0.52, z + d * 0.54, w * 0.52, 0.012, 0.014, GOLD)
    for sign in (-1, 1):
        tube(
            r,
            "webbing",
            [
                (x + sign * w * 0.21, y + h * 0.85, z - d * 0.30),
                (x + sign * w * 0.23, y + h * 0.60, z - d * 0.59),
                (x + sign * w * 0.19, y + h * 0.22, z - d * 0.46),
            ],
            0.016,
            DARK,
            5,
        )
    tube(
        r,
        "carry_loop",
        [
            (x - 0.045, y + h, z),
            (x - 0.04, y + h + 0.04, z),
            (x + 0.04, y + h + 0.04, z),
            (x + 0.045, y + h, z),
        ],
        0.011,
        DARK,
    )


def stn_locker_wall(r):
    box(r, "carcass", 0, 1.20, -0.14, 3, 2.40, 0.27, DARK)
    for i in range(5):
        for j in range(4):
            x, y = (i - 2) * 0.589, 0.316 + j * 0.587
            opened = (i, j) in ((1, 0), (3, 2), (0, 3))
            yaw = -47 if opened else 0
            if opened:
                box(r, "cubby_floor", x, y - 0.284, -0.02, 0.57, 0.027, 0.39, STONE)
            hinge = (x - 0.28, y, 0.031)
            for name, size, local, mat in [
                ("locker", (0.56, 0.55, 0.035), (0.28, 0, 0), (STONE, OLIVE)[(i + j) % 2]),
                ("number", (0.13, 0.063, 0.01), (0.15, 0.15, 0.023), PAPER),
                ("lock", (0.045, 0.08, 0.014), (0.49, -0.02, 0.025), GOLD),
            ]:
                ba._port_box(r, name, size, hinge, yaw=yaw, local=local, mat=mat)
    case(r, -0.589, 0.062, -0.01, 0.42, 0.33, 0.18, OCHRE)
    badge(r, 0, 1.18, 0.066, 0.23, 0.32)


def stn_luggage_cart(r):
    box(r, "deck", 0, 0.26, 0, 1.44, 0.085, 0.73, STONE, 0.022)
    for x in (-0.59, 0.59):
        for z in (-0.30, 0.30):
            skew = 0.037 if x * z > 0 and x > 0 else 0
            rod(r, "caster", (x - skew, 0.115, z - 0.057), (x + skew, 0.115, z + 0.057), 0.113, RUBBER, 10)
            box(r, "fork", x, 0.19, z, 0.085, 0.12, 0.062, STEEL)
    for z in (-0.34, 0.34):
        tube(
            r,
            "push_rail",
            [(-0.65, 0.29, z), (-0.65, 1.32, z), (-0.58, 1.47, z), (-0.44, 1.49, z)],
            0.032,
            GOLD,
            6,
        )
    rod(r, "push_grip", (-0.44, 1.49, -0.34), (-0.44, 1.49, 0.34), 0.040, DARK)
    case(r, 0.03, 0.31, 0, 1.06, 0.30, 0.62, NAVY)
    case(r, -0.16, 0.626, 0.01, 0.79, 0.30, 0.48, OCHRE)
    case(r, -0.19, 0.94, 0, 0.61, 0.25, 0.40, OLIVE)
    soft_bag(r, 0.49, 0.63, -0.01, 0.27, 0.40, 0.36)


def stn_suitcase_pile(r):
    case(r, -0.19, 0, 0.03, 0.94, 0.30, 0.57, NAVY)
    case(r, -0.31, 0.31, -0.04, 0.71, 0.29, 0.49, OCHRE)
    case(r, 0.45, 0, -0.13, 0.32, 0.76, 0.49, OLIVE)
    soft_bag(r, 0.35, 0, 0.34, 0.47, 0.38, 0.28)
    box(r, "open_case", -0.26, 0.67, 0, 0.70, 0.12, 0.48, WOOD, 0.026)
    ba._port_box(r, "open_lid", (0.70, 0.30, 0.053), (-0.26, 0.84, -0.21), pitch=-18, mat=WOOD)
    for j in range(4):
        box(
            r,
            "folded_clothes",
            -0.26,
            0.74 + j * 0.025,
            0.01,
            0.51 - j * 0.04,
            0.047,
            0.31,
            (PAPER, FABRIC)[j % 2],
            0.012,
        )


def stn_lost_found_shelf(r):
    for x in (-1.16, 1.16):
        for z in (-0.26, 0.26):
            box(r, "rack_post", x, 1.1, z, 0.06, 2.2, 0.06, STEEL)
    for y in (0.12, 0.91, 1.59, 2.15):
        box(r, "shelf", 0, y, 0, 2.4, 0.064, 0.60, WOOD)
    turned(r, "umbrella_bin", -0.77, 0, [(0.152, 0.17), (0.52, 0.19), (0.53, 0.16), (0.18, 0.14)], OLIVE, 6)
    for i in range(3):
        x = -0.88 + i * 0.11
        rod(r, "folded_umbrella", (x, 0.27, 0), (x + i * 0.025, 0.70, 0.03), 0.042, NAVY, 6, 0.058)
        tube(
            r,
            "crook",
            [
                (x + i * 0.025, 0.69, 0.03),
                (x + i * 0.025, 0.81, 0.03),
                (x + i * 0.025 + 0.045, 0.83, 0.03),
                (x + i * 0.025 + 0.065, 0.79, 0.03),
            ],
            0.014,
            GOLD,
        )
    for x in (-0.72, -0.29):
        turned(
            r,
            "felt_hat",
            x,
            -0.01,
            [(0.945, 0.19), (0.962, 0.22), (0.984, 0.134), (1.09, 0.115), (1.10, 0.07)],
            OCHRE,
            8,
        )
    box(r, "prosthesis_box", 0.55, 0.996, 0.04, 0.64, 0.11, 0.32, NAVY)
    panel(r, "palm", 0.50, 1.15, 0.04, 0.20, 0.23, 0.09, 0.032, PAPER)
    for i in range(5):
        x = 0.421 + i * 0.04
        rod(
            r,
            "finger",
            (x, 1.22, 0.05),
            (x + (i - 2) * 0.016, 1.33 + 0.025 * math.sin(i), 0.07),
            0.016,
            STEEL,
            5,
        )
    turned(r, "kettle", 0.63, -0.03, [(1.624, 0.14), (1.72, 0.17), (1.86, 0.13), (1.91, 0.06)], STEEL, 10)
    rod(r, "spout", (0.71, 1.76, 0), (0.86, 1.86, 0.02), 0.06, STEEL, 8, 0.034)
    tube(
        r, "bail", [(0.49, 1.80, -0.03), (0.50, 2, -0.03), (0.72, 2, -0.03), (0.77, 1.80, -0.03)], 0.018, GOLD
    )
    for x, y, radius in [
        (-0.6, 1.63, 0.115),
        (-0.6, 1.81, 0.10),
        (-0.685, 1.94, 0.043),
        (-0.515, 1.94, 0.043),
    ]:
        turned(
            r,
            "stuffed_bear",
            x,
            0.03,
            [(y, 0.55 * radius), (y + radius * 0.65, radius), (y + radius * 1.5, 0.60 * radius)],
            FABRIC,
            8,
        )
    for x in (-0.75, 0.5):
        rod(r, "tag_string", (x, 0.92, 0.29), (x + 0.02, 0.82, 0.29), 0.006, DARK, 4)
        face(r, "tag", x + 0.02, 0.78, 0.295, 0.097, 0.083, PAPER)


def stn_scanner_arch(r):
    box(r, "rubber_mat", 0, 0.018, 0, 1.40, 0.036, 1, RUBBER)
    for s in (-1, 1):
        x = s * 0.584
        panel(r, "scanner_tower", x, 1.22, 0, 0.231, 2.40, 0.64, 0.085, STONE)
        box(r, "optical_strip", s * 0.458, 1.22, 0, 0.016, 1.78, 0.077, GREEN)
        for j in range(4):
            face(r, "coil_seam", x, 0.52 + j * 0.36, 0.323, 0.15, 0.027, DARK)
        tube(
            r,
            "loom",
            [(x, 0.04, -0.37), (x, 0.23, -0.36), (x, 0.35, -0.33), (x, 2.19, -0.33)],
            0.026,
            RUBBER,
            5,
        )
    panel(r, "head", 0, 2.32, 0, 1.4, 0.36, 0.70, 0.09, DARK)
    badge(r, 0.581, 1.52, 0.328, 0.207, 0.31)


def stn_queue_post_set(r):
    for x in (-0.95, 0.95):
        turned(
            r,
            "cast_base",
            x,
            0,
            [(0, 0.245), (0.037, 0.25), (0.082, 0.205), (0.118, 0.065), (0.13, 0.057)],
            STONE,
            16,
        )
        turned(
            r,
            "post",
            x,
            0,
            [(0.125, 0.05), (0.84, 0.042), (0.86, 0.085), (0.967, 0.085), (0.99, 0.067)],
            GOLD,
            12,
        )
        disk(r, "cassette", x, 0.887, 0, 0.087, 0.062, DARK)
    skin(
        r,
        "belt",
        8,
        1,
        lambda u, v: ((u - 0.5) * 1.90, 0.884 - 0.052 * math.sin(math.pi * u) + v * 0.065, 0),
        OLIVE,
        (0, 0, 0.015),
    )


def chair(r, x, y, z, w, h, mat):
    # Wygięte kubełkowe siedzisko z podniesionymi brzegami.
    skin(
        r,
        "seat_pan",
        4,
        4,
        lambda u, v: (
            x + (u - 0.5) * w,
            y + 0.075 * (2 * u - 1) ** 4 + 0.04 * (v - 0.5) ** 2,
            z + (v - 0.5) * 0.48,
        ),
        mat,
        (0, -0.056, 0),
    )
    skin(
        r,
        "seat_back",
        4,
        2,
        lambda u, v: (
            x + (u - 0.5) * w * (1 - 0.12 * v),
            y + v * h,
            z - 0.202 - 0.105 * v + 0.072 * (2 * u - 1) ** 2,
        ),
        mat,
        (0, 0, -0.045),
    )


def stn_screening_booth(r):
    for s in (-1, 1):
        for z in (-0.95, 0.95):
            box(r, "post", s * 0.95, 1.2, z, 0.085, 2.4, 0.085, STEEL)
        box(r, "dado", s * 0.956, 0.41, 0, 0.064, 0.82, 1.91, OLIVE)
        quad(r, "privacy_glass", (s * 0.953, 1.59, 0), 1.84, 1.50, "+x", GLASS)
        box(r, "top_rail", s * 0.95, 2.37, 0, 0.085, 0.06, 2, STEEL)
    box(r, "back", 0, 1.19, -0.97, 1.91, 2.38, 0.06, STONE)
    chair(r, -0.24, 0.57, -0.17, 0.67, 0.67, NAVY)
    disk(r, "chair_foot", -0.24, 0, -0.17, 0.27, 0.07, DARK)
    disk(r, "support", -0.24, 0.06, -0.17, 0.09, 0.48, STEEL)
    tube(
        r,
        "scan_arm",
        [(0.86, 1.05, -0.37), (0.52, 1.39, -0.38), (0.52, 1.69, -0.38), (0.02, 1.80, -0.20)],
        0.049,
        GOLD,
        6,
    )
    panel(r, "scanner_head", 0.01, 1.74, -0.20, 0.30, 0.17, 0.19, 0.05, DARK)
    face(r, "sensor", 0.01, 1.74, -0.102, 0.17, 0.037, GREEN)
    badge(r, -0.40, 1.72, -0.921, 0.64, 0.40)
    rod(r, "curtain_track", (-0.94, 2.34, 0.93), (0.94, 2.34, 0.93), 0.025, GOLD)
    skin(
        r,
        "folded_curtain",
        12,
        1,
        lambda u, v: (0.40 + 0.50 * u, 0.22 + 2.09 * v, 0.90 + 0.065 * math.cos(u * TAU * 4)),
        FABRIC,
        (0, 0, -0.012),
    )


def stn_sleep_pods(r):
    box(r, "rear_wall", 0, 1.30, -1.06, 2.38, 2.60, 0.08, NAVY)
    for y in (0.07, 1.30, 2.53):
        box(r, "deck", 0, y, 0, 2.4, 0.14, 2.2, STONE, 0.018)
    for x in (-1.16, 0, 1.16):
        box(r, "bulkhead", x, 1.30, 0, 0.08, 2.58, 2.18, STONE)
    for j in range(2):
        for i in range(2):
            x = (i - 0.5) * 1.15
            y = 0.70 + j * 1.22
            corners = [
                (-0.52, -0.37),
                (-0.40, -0.50),
                (0.40, -0.50),
                (0.52, -0.37),
                (0.52, 0.37),
                (0.40, 0.50),
                (-0.40, 0.50),
                (-0.52, 0.37),
            ]
            tube(r, "pod_rim", [(x + a, y + b, 1.04) for a, b in corners], 0.051, GOLD, 8, closed=True)
            for k in range(2 if (i, j) == (0, 0) else 9):
                box(r, "blind_slat", x, y + 0.43 - k * 0.104, 0.96, 0.92, 0.099, 0.06, (DARK, NAVY)[k % 2])
            box(r, "mattress", x, y - 0.431, 0, 0.91, 0.13, 1.90, PAPER, 0.035)
            box(r, "bolster", x, y - 0.31, -0.68, 0.70, 0.13, 0.35, FABRIC, 0.035)
            box(r, "reading_light", x - 0.40, y + 0.21, 0.76, 0.058, 0.12, 0.36, VIOLET)
            frame(r, x + 0.35, y + 0.52, 1.06, 0.17, 0.091, 0.009, GOLD)
            stencil(r, str(j * 2 + i + 1), x + 0.33, y + 0.49, 1.086, 0.054, PAPER)
    for side in (-1, 1):
        for z in (-0.78, 0.18, 0.78):
            box(r, "pod_seam", side * 1.196, 1.30, z, 0.025, 2.44, 0.035, DARK)
        for j in range(6):
            box(r, "intake", side * 1.201, 1.87 + j * 0.047, -0.32, 0.022, 0.018, 0.58, STEEL)
    for x in (-0.12, 0.12):
        rod(r, "ladder_rail", (x, 0.02, 1.12), (x, 2.39, 1.12), 0.026, STEEL)
    for j in range(7):
        rod(r, "rung", (-0.12, 0.24 + j * 0.30, 1.12), (0.12, 0.24 + j * 0.30, 1.12), 0.021, STEEL)
    badge(r, 0.55, 1.29, 1.10, 0.23, 0.11)


def seat_bank(r, train):
    count, w = (3, 2.0) if train else (4, 2.6)
    box(r, "crossbeam", 0, 0.33, 0, w - 0.12, 0.095, 0.13, STEEL)
    for x in (-w * 0.34, w * 0.34):
        box(r, "foot", x, 0.035, 0, 0.23, 0.07, 0.59, DARK)
        box(r, "leg", x, 0.19, 0, 0.09, 0.30, 0.10, STEEL)
    for i in range(count):
        x = w * ((i + 0.5) / count - 0.5)
        chair(r, x, 0.46, 0, w / count - 0.047, 0.59 if train else 0.45, NAVY if train else OLIVE)
        if train:
            panel(r, "headrest", x, 1.10, -0.31, 0.43, 0.20, 0.12, 0.052, FABRIC)
            tube(
                r,
                "grab_handle",
                [
                    (x - 0.11, 1.17, -0.31),
                    (x - 0.11, 1.25, -0.31),
                    (x + 0.11, 1.25, -0.31),
                    (x + 0.11, 1.17, -0.31),
                ],
                0.018,
                GOLD,
                5,
            )
    if train:
        for j in range(7):
            box(r, "heater_fin", 0, 0.11 + j * 0.03, -0.18, w - 0.16, 0.014, 0.14, STONE)
    else:
        case(r, 0.57, 0.015, 0.04, 0.49, 0.18, 0.32, OCHRE)
        box(r, "newspaper", -0.36, 0.493, 0.02, 0.37, 0.016, 0.30, PAPER)
        for j in range(4):
            box(r, "print", -0.36, 0.504, -0.06 + j * 0.048, 0.26, 0.004, 0.014, DARK)


def stn_waiting_seats(r):
    seat_bank(r, False)


def stn_seat_row(r):
    seat_bank(r, True)


def stn_platform_pylon(r):
    box(r, "shoe", 0, 0.07, 0, 0.85, 0.14, 0.50, DARK, 0.018)
    panel(r, "standard", 0, 1.65, -0.03, 0.63, 3.22, 0.33, 0.09, STONE)
    frame(r, 0, 2.95, 0.16, 0.90, 0.90, 0.05, GOLD, NAVY)
    badge(r, 0, 2.02, 0.155, 0.55, 0.53)
    for j in range(6):
        face(r, "speaker", 0, 1.51 - j * 0.055, 0.137, 0.36 - 0.035 * abs(j - 2), 0.024, DARK)
    rod(r, "alarm", (0, 1.02, 0.14), (0, 1.02, 0.184), 0.063, AMBER, 12)
    box(r, "brass_reed", -0.24, 0.65, 0.14, 0.024, 1, 0.015, GOLD)


def stn_handrail_set(r):
    for z in (-0.92, 0.92):
        disk(r, "flange", 0, 0, z, 0.107, 0.045, STEEL)
        disk(r, "upright", 0, 0.044, z, 0.033, 2.23, GOLD)
        disk(r, "ceiling_flange", 0, 2.25, z, 0.09, 0.05, STEEL)
    rod(r, "rail", (0, 2.10, -0.92), (0, 2.10, 0.92), 0.036, GOLD)
    for j in range(4):
        z = (j - 1.5) * 0.43
        tube(
            r,
            "strap",
            [(0, 2.14, z), (0.04, 2.07, z), (0.04, 1.95, z), (0, 1.93, z), (-0.04, 2.07, z)],
            0.017,
            DARK,
            5,
            closed=True,
        )
        tube(
            r,
            "loop",
            [(0, 1.95, z), (0.205, 1.73, z), (0.18, 1.69, z), (-0.18, 1.69, z), (-0.205, 1.73, z)],
            0.032,
            GOLD,
            6,
            closed=True,
        )


def pendant(r, mat):
    turned(
        r,
        "opal_globe",
        0,
        0,
        [
            (0.015, 0.09),
            (0.06, 0.23),
            (0.18, 0.37),
            (0.34, 0.45),
            (0.48, 0.441),
            (0.61, 0.37),
            (0.72, 0.25),
            (0.76, 0.15),
        ],
        mat,
        20,
    )
    turned(
        r, "gallery", 0, 0, [(0.68, 0.30), (0.71, 0.30), (0.755, 0.22), (0.79, 0.18), (0.81, 0.085)], GOLD, 16
    )
    turned(r, "stem", 0, 0, [(0.80, 0.036), (1.31, 0.031), (1.35, 0.14), (1.40, 0.16)], GOLD, 12)
    for i in range(6):
        a = i * TAU / 6
        tube(
            r,
            "claw",
            [
                (rad * math.cos(a), y, rad * math.sin(a))
                for rad, y in ((0.19, 0.77), (0.33, 0.67), (0.40, 0.58))
            ],
            0.012,
            STEEL,
            5,
        )


def stn_pendant_lamp(r):
    pendant(r, WHITE)


def stn_pendant_lamp_amber(r):
    pendant(r, AMBER)


def stn_wet_floor_set(r):
    for x, z, tipped in [(-0.55, -0.23, False), (-0.24, 0.24, False), (0.04, -0.38, True)]:
        if tipped:
            rod(r, "bucket_base", (x, 0.16, z), (x + 0.27, 0.17, z), 0.117, STEEL, 10, 0.164)
            rod(r, "dark_interior", (x + 0.271, 0.17, z), (x + 0.274, 0.17, z), 0.15, DARK, 10)
        else:
            turned(
                r,
                "pail",
                x,
                z,
                [(0, 0.118), (0.02, 0.125), (0.27, 0.157), (0.285, 0.166), (0.285, 0.148), (0.022, 0.110)],
                STEEL,
                12,
            )
            tube(
                r,
                "wire_handle",
                [
                    (x - 0.15, 0.24, z),
                    (x - 0.13, 0.39, z),
                    (x, 0.45, z),
                    (x + 0.13, 0.39, z),
                    (x + 0.15, 0.24, z),
                ],
                0.009,
                DARK,
            )
    for s in (-1, 1):
        ba._port_box(
            r, "folding_sign", (0.37, 0.60, 0.035), (0.47, 0.31, s * 0.095), pitch=-s * 18, mat=OCHRE
        )
    ba._port_box(r, "warning", (0.265, 0.255, 0.008), (0.47, 0.32, 0.116), pitch=-18, mat=DARK)

    # Piktogram na pochyłej stronie stojaka: głowa, tułów, nogi i kreska posadzki.
    def front(x, y):
        return (0.47 + x, y, 0.123 - (y - 0.31) * math.tan(math.radians(18)))

    for a, b in [
        ((-0.06, 0.32), (0.03, 0.37)),
        ((-0.06, 0.32), (-0.04, 0.27)),
        ((-0.04, 0.27), (-0.09, 0.25)),
        ((-0.06, 0.32), (-0.10, 0.35)),
        ((0.02, 0.35), (0.08, 0.33)),
        ((-0.11, 0.23), (0.09, 0.23)),
    ]:
        rod(r, "slip_symbol", front(*a), front(*b), 0.010, GOLD, 5)
    px, py, pz = front(0.043, 0.398)
    rod(r, "head", (px, py, pz), (px, py, pz + 0.01), 0.023, GOLD, 8)
    rod(r, "mop_handle", (0.23, 0.04, 0.42), (0.65, 0.70, -0.02), 0.016, WOOD)
    for j in range(7):
        tube(
            r,
            "mop_yarn",
            [(0.23, 0.06, 0.42), (0.15 + j * 0.029, 0.024, 0.46), (0.12 + j * 0.036, 0.018, 0.55)],
            0.015,
            PAPER,
        )
    skin(
        r,
        "rag",
        6,
        1,
        lambda u, v: (-0.68 + 0.39 * u, 0.019 + 0.017 * math.cos(3 * TAU * u), 0.18 + 0.24 * v + 0.06 * u),
        FABRIC,
        (0, -0.012, 0),
    )


def stn_info_totem(r):
    box(r, "foot", 0, 0.06, 0, 0.80, 0.12, 0.40, DARK, 0.018)
    panel(r, "enamel_slab", 0, 1.23, -0.015, 0.79, 2.34, 0.26, 0.087, NAVY)
    frame(r, 0, 1.52, 0.125, 0.76, 1.26, 0.030, GOLD)
    for x in (-0.37, 0.37):
        box(r, "edge_light", x, 1.20, 0.13, 0.021, 2.11, 0.024, WHITE)
    rod(r, "help_button", (0, 0.71, 0.12), (0, 0.71, 0.16), 0.061, AMBER, 12)
    for j in range(4):
        face(r, "speaker", 0, 0.50 - j * 0.038, 0.117, 0.18, 0.014, STONE)


def elevator_cab(r):
    for left, right, mat in (
        (-1.3, -0.836, "mat_mall_terrazzo_inlay"),
        (-0.836, -0.824, GOLD),
        (-0.824, 0.824, "mat_mall_terrazzo_inlay"),
        (0.824, 0.836, GOLD),
        (0.836, 1.3, "mat_mall_terrazzo_inlay"),
    ):
        box(
            r,
            "terrazzo" if mat != GOLD else "floor_joint",
            (left + right) / 2,
            -0.04,
            0,
            right - left,
            0.08,
            2.60,
            mat,
        )
    box(r, "canopy", 0, 2.736, 0, 2.60, 0.168, 2.60, DARK)
    quad(r, "ceiling_diffuser", (0, 2.65, 0), 1.73, 1.72, "-y", WHITE)
    for s in (-1, 1):
        x = s * 1.245
        box(r, "side_dado", x, 0.55, 0, 0.10, 1.10, 2.60, WOOD)
        quad(r, "side_glass", (x, 1.87, 0), 2.5, 1.54, "-x" if s > 0 else "+x", GLASS)
        box(r, "brass_cap", x, 1.10, 0, 0.11, 0.035, 2.60, GOLD)
        for z in (-1.24, 0, 1.24):
            box(r, "mullion", x, 1.87, z, 0.075, 1.57, 0.075, GOLD)
        for j in range(9):
            box(r, "side_reed", s * 1.19, 0.54, (j - 4) * 0.28, 0.012, 0.98, 0.021, DARK)
        tube(
            r,
            "side_rail",
            [
                (s * 1.2, 0.91, -1.03),
                (s * 1.135, 0.91, -0.99),
                (s * 1.135, 0.91, 0.98),
                (s * 1.2, 0.91, 1.03),
            ],
            0.028,
            GOLD,
            8,
        )
    box(r, "back_dado", 0, 0.55, 1.25, 2.4, 1.10, 0.10, WOOD)
    face(r, "back_glass", 0, 1.87, 1.255, 2.45, 1.54, GLASS)
    box(r, "back_cap", 0, 1.10, 1.24, 2.43, 0.042, 0.11, GOLD)
    for x in (-0.61, 0, 0.61):
        box(r, "back_mullion", x, 1.88, 1.25, 0.037, 1.55, 0.055, GOLD)
    tube(
        r,
        "back_rail",
        [(-1.06, 0.91, 1.20), (-1.03, 0.91, 1.12), (1.03, 0.91, 1.12), (1.06, 0.91, 1.20)],
        0.028,
        GOLD,
        8,
    )
    box(r, "control_mount", 1.15, 1.35, -0.96, 0.17, 0.59, 0.31, STONE)
    box(r, "control_plate", 1.06, 1.35, -0.96, 0.018, 0.56, 0.27, DARK)
    for y, mat in ((1.55, GREEN), (1.16, AMBER)):
        rod(r, "button", (1.05, y, -0.96), (1.041, y, -0.96), 0.060, mat, 12)
    quad(r, "floor_display", (1.049, 1.36, -0.96), 0.20, 0.10, "-x", SCREEN)


def elevator_shaft_door(r):
    for s in (-1, 1):
        panel(r, "stone_jamb", s * 1.31, 1.60, 0, 0.38, 3.20, 0.35, 0.045, STONE)
        box(r, "brass_reveal", s * 1.115, 1.35, 0, 0.030, 2.70, 0.33, GOLD)
        face(r, "flute", s * 1.31, 1.58, 0.175, 0.035, 2.93, GOLD)
        leaf = ba.empty("door_left" if s < 0 else "door_right")
        for x in (-0.515, 0.515):
            box(leaf, "stile", x, 1.35, 0, 0.07, 2.70, 0.09, GOLD)
        for y, h in ((0.14, 0.28), (1.04, 0.085), (2.64, 0.12)):
            box(leaf, "rail", 0, y, 0, 1.10, h, 0.09, GOLD)
        face(leaf, "glass", 0, 1.40, 0, 1.01, 2.42, GLASS)
        finish_glazing(leaf)
        ba._port_merge(leaf, {})
        leaf.parent = r
        leaf.location.x = s * 0.55
    box(r, "lintel", 0, 2.95, -0.012, 2.26, 0.50, 0.322, WOOD)
    outline = [
        (0.34 * math.cos(i * math.pi / 16), 2.80 + 0.29 * math.sin(i * math.pi / 16)) for i in range(17)
    ]
    prism(r, "indicator_arch", outline, "z", 0.149, 0.154, DARK)
    for j in range(7):
        a = j * math.pi / 6
        rod(
            r,
            "dial_tick",
            (0.23 * math.cos(a), 2.82 + 0.19 * math.sin(a), 0.157),
            (0.28 * math.cos(a), 2.82 + 0.23 * math.sin(a), 0.157),
            0.009,
            GOLD,
            4,
        )
    rod(r, "pointer", (0, 2.82, 0.162), (-0.17, 2.966, 0.162), 0.012, AMBER, 5, 0.006)


def elevator_call_panel(r):
    box(r, "foot", 0, 0.04, 0, 0.45, 0.08, 0.22, STONE, 0.01)
    prism(
        r,
        "pylon",
        [(-0.10, 0.07), (0.10, 0.07), (0.076, 1.40), (0.032, 1.45), (-0.10, 1.45)],
        "x",
        -0.202,
        0.202,
        GOLD,
    )
    panel(r, "control_face", 0, 1.04, 0.081, 0.30, 0.54, 0.045, 0.03, DARK)
    badge(r, 0, 1.18, 0.106, 0.21, 0.14)
    rod(r, "call_button", (0, 0.925, 0.102), (0, 0.925, 0.119), 0.057, AMBER, 12)
    for x in (-0.14, 0.14):
        box(r, "inlay", x, 0.43, 0.098, 0.019, 0.55, 0.012, WOOD)


BUILDERS = {
    stn_ticket_gate: (1.3, 1.1, 1.6),
    stn_ticket_machine: (0.9, 1.9, 0.7),
    stn_ticket_window: (2.4, 2.6, 0.5),
    stn_departure_board: (6, 2.4, 0.4),
    stn_hall_clock: (1.8, 2.6, 1.8),
    stn_bench: (2.4, 0.95, 0.7),
    stn_platform_bench: (3, 2.3, 0.9),
    stn_kiosk: (2.6, 2.7, 1.8),
    stn_milk_bar_counter: (3.6, 2.3, 1.1),
    stn_bar_table: (1.6, 1.05, 1.6),
    stn_vending: (1, 1.95, 0.8),
    stn_locker_wall: (3, 2.4, 0.6),
    stn_luggage_cart: (1.5, 1.5, 0.8),
    stn_suitcase_pile: (1.4, 1, 1),
    stn_lost_found_shelf: (2.4, 2.2, 0.6),
    stn_scanner_arch: (1.4, 2.5, 1),
    stn_queue_post_set: (2.4, 1, 0.5),
    stn_screening_booth: (2, 2.4, 2),
    stn_sleep_pods: (2.4, 2.6, 2.2),
    stn_waiting_seats: (2.6, 0.95, 0.7),
    stn_platform_pylon: (0.9, 3.4, 0.5),
    stn_seat_row: (2, 1.25, 0.6),
    stn_handrail_set: (0.5, 2.3, 2),
    stn_pendant_lamp: (0.9, 1.4, 0.9),
    stn_pendant_lamp_amber: (0.9, 1.4, 0.9),
    stn_wet_floor_set: (1.6, 0.7, 1.2),
    stn_info_totem: (0.8, 2.4, 0.4),
    elevator_cab: (2.6, 2.9, 2.6),
    elevator_shaft_door: (3, 3.2, 0.35),
    elevator_call_panel: (0.45, 1.45, 0.22),
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only")
    parser.add_argument("--no-preview", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    for build, size in BUILDERS.items():
        name = "bw_" + build.__name__
        if args.only and name not in args.only.split(","):
            continue
        ba.reset_scene()
        root = ba._port_root(name)
        ba.PALETTE[WHITE] = ba.PALETTE["mat_light_white"]
        materials()
        glass = ba.material(GLASS)
        opacity = glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value
        glass.diffuse_color = (*glass.diffuse_color[:3], opacity)
        build(root)
        if build != elevator_shaft_door:
            finish_glazing(root)
        if build not in (elevator_cab, elevator_shaft_door):
            fit(root, size)
        ba._port_merge(root, {})
        ba.export_glb(root, str(REPO / f"public/assets/models/city/{name}.glb"), animations=False)
        if not args.no_preview:
            # Po eksporcie przygotuj kopię układu sceny do trzech rzutów warsztatowych.
            for obj in list(root.children_recursive):
                if obj.type == "MESH" and obj.parent != root:
                    world = obj.matrix_world.copy()
                    obj.parent = root
                    obj.matrix_world = world
            for obj in list(root.children):
                if obj.type == "EMPTY":
                    ba.bpy.data.objects.remove(obj, do_unlink=True)
            if build == elevator_cab:
                root.rotation_euler.z = math.pi
            previews(root, REPO / "tools/blender/previews/bulwar")


if __name__ == "__main__":
    main()
