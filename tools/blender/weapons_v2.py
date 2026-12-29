"""Modele FPP Neon Noir. Profile w milimetrach, eksport w metrach."""

import math
from functools import partial


from mathutils import Vector

# Wymiary w kolejnosci: dlugosc, tyl, przod loza, polszerokosc, wysokosc szyny, podpora.
RIFLES = {
    "rifle": (860, -240, 425, 25, 100, 265),
    "rifle_ak94": (940, -275, 405, 24, 96, 235),
    "rifle_ar19": (760, -225, 325, 22, 94, 195),
    "rifle_scarx": (980, -290, 480, 28, 110, 285),
    "rifle_auga9": (790, -300, 240, 30, 95, 160),
    "rifle_famasf3": (760, -320, 280, 27, 98, 165),
    "rifle_svd30": (1180, -330, 455, 20, 92, 250),
    "rifle_m260": (1020, -270, 470, 34, 114, 275),
    "rifle_qbz195": (750, -300, 265, 26, 96, 163),
    "rifle_acrx": (880, -255, 446, 26, 103, 275),
}
PISTOLS = {
    "pistol": 200,
    "blaster": 240,
    "revolver": 290,
    "stunner": 220,
    "emp_pistol": 320,
}
MODELS = (*RIFLES, *PISTOLS)
SUPPORT = {k: (0, v[-1] / 1000, 0.012) for k, v in RIFLES.items()}
SUPPORT.update(stunner=(0, -0.02, -0.105), emp_pistol=(0, -0.02, -0.105))
BULLPUPS = {"rifle_auga9", "rifle_famasf3", "rifle_qbz195"}
# Promien plaszcza emitera przed lozem (srednica 22-30 mm), zebra chlodzenia siegaja o 2 mm wyzej.
BARREL_R = {
    "rifle": 13,
    "rifle_ak94": 12.5,
    "rifle_ar19": 11.5,
    "rifle_scarx": 14,
    "rifle_auga9": 12.5,
    "rifle_famasf3": 12.5,
    "rifle_svd30": 11,
    "rifle_m260": 15,
    "rifle_qbz195": 12.5,
    "rifle_acrx": 13.5,
}


class Shell:
    def __init__(self, api):
        self.api = api
        self.parts = {n: [] for n in ("frame", "grip", "trim", "vents", "cell")}

    def profile(self, group, points, width, bevel=1.5, x=0):
        self.parts[group].append(
            self.api.slab(
                [(y * 0.001, z * 0.001) for y, z in points],
                (x - width) * 0.001,
                (x + width) * 0.001,
                ch=bevel * 0.001,
            )
        )

    def panel(self, group, y0, y1, lo, hi, width, bevel=1, x=0, corner=2):
        c = min(corner, (hi - lo) / 3, (y1 - y0) / 3)
        self.profile(
            group,
            [
                (y0, lo + c),
                (y0 + c, lo),
                (y1 - c, lo),
                (y1, lo + c),
                (y1, hi - c),
                (y1 - c, hi),
                (y0 + c, hi),
                (y0, hi - c),
            ],
            width,
            bevel,
            x,
        )

    def spin(self, group, rings, z=55, x=0, n=20):
        self.parts[group].append(
            self.api.lathe(
                [(y * 0.001, r * 0.001) for y, r in rings],
                sides=n,
                x=x * 0.001,
                z=z * 0.001,
            )
        )

    def wire(self, group, points, r, n=10):
        # Kolejne przekroje tworza ciagly przewod.
        import bmesh

        bm = bmesh.new()
        points = [Vector(p) * 0.001 for p in points]
        loops = []
        for i, p in enumerate(points):
            tangent = (
                points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]
            ).normalized()
            u = tangent.cross(Vector((1, 0, 0)))
            if u.length < 0.01:
                u = tangent.cross(Vector((0, 0, 1)))
            u.normalize()
            v = tangent.cross(u)
            loops.append(
                [
                    bm.verts.new(
                        p
                        + r
                        * 0.001
                        * (
                            u * math.cos(j * math.tau / n)
                            + v * math.sin(j * math.tau / n)
                        )
                    )
                    for j in range(n)
                ]
            )
        for a, b in zip(loops, loops[1:]):
            for j in range(n):
                bm.faces.new((a[j - 1], a[j], b[j], b[j - 1]))
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.parts[group].append(bm)

    def screw(self, y, z, x):
        # Wglebiony leb sruby z obwodowa faza.
        import bmesh

        bm = bmesh.new()
        sign = 1 if x > 0 else -1
        loops = []
        for depth, r in [(0, 3.8), (1, 4.2), (1.6, 3.7), (1.6, 1.9), (0.45, 1.6)]:
            loops.append(
                [
                    bm.verts.new(
                        (
                            (x + sign * depth) * 0.001,
                            (y + r * math.cos(i * math.tau / 12)) * 0.001,
                            (z + r * math.sin(i * math.tau / 12)) * 0.001,
                        )
                    )
                    for i in range(12)
                ]
            )
        for a, b in zip(loops, loops[1:]):
            for i in range(12):
                bm.faces.new((a[i - 1], a[i], b[i], b[i - 1]))
        bm.faces.new(loops[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.parts["trim"].append(bm)

    def rail(self, start, end, z, pitch=13):
        self.panel("trim", start, end, z - 2, z + 2, 10, 0.7)
        count = max(2, int((end - start) / pitch))
        for i in range(count):
            y = start + i * (end - start) / count
            self.profile(
                "trim",
                [(y, z + 1), (y + 8, z + 1), (y + 7, z + 5), (y + 1, z + 5)],
                12,
                0.7,
            )

    def radiator(self, start, end, r, count):
        for i in range(count):
            y = start + (end - start) * i / count
            self.spin(
                "trim", [(y, r - 2), (y + 1, r), (y + 4, r), (y + 5, r - 2)], n=16
            )

    def slots(self, start, end, w, count):
        # Mostki lacza listwy wokol otwartych okien prowadnicy.
        for side in (-1, 1):
            x = side * (w - 3)
            for lo, hi in [(25, 42), (61, 79)]:
                self.panel("frame", start, end, lo, hi, 3, 1, x, 5)
            pitch = (end - start) / count
            for i in range(count + 1):
                y = start + pitch * i
                self.profile(
                    "frame",
                    [
                        (y - 4, 38),
                        (y + 5, 38),
                        (y + 10, 46),
                        (y + 10, 56),
                        (y + 15, 66),
                        (y + 2, 66),
                        (y - 3, 58),
                        (y - 3, 48),
                    ],
                    3,
                    1,
                    x,
                )

    def sights(self, rear, front, base, flush=False):
        # flush: podstawy przyrzadow licuja z powierzchnia szyny (nie blokuja stop optyki).
        foot = base - 5 if flush else base
        for y in (rear, front):
            self.panel("trim", y - 6, y + 6, foot, foot + 5, 12, 0.8)
        for side in (-1, 1):
            self.panel(
                "trim", rear - 4, rear + 4, base + 3, base + 17, 3.5, 0.7, side * 8
            )
            self.spin(
                "vents", [(rear - 4.3, 1.6), (rear - 4, 1.6)], base + 14, side * 8, 12
            )
        self.panel("trim", front - 3, front + 3, base + 3, base + 13.5, 2, 0.5)
        self.spin("vents", [(front - 3.3, 1.4), (front - 3, 1.4)], base + 12, 0, 12)

    def handle(self, pistol=False):
        y = -20 if pistol else -43
        h = 102 if pistol else 110
        self.profile(
            "grip",
            [
                (y - 23, -h),
                (y - 26, -h + 6),
                (y - 9, -23),
                (y - 14, 6),
                (y + 20, 12),
                (y + 21, -16),
                (y + 12, -33),
                (y + 13, -45),
                (y + 6, -59),
                (y + 6, -74),
                (y - 1, -h),
            ],
            17,
            3,
        )
        for side in (-1, 1):
            for i in range(8):
                z = -85 + i * 8
                a = y - 16 + (z + 85) * 0.18
                self.profile(
                    "grip",
                    [(a, z), (a + 22, z + 3), (a + 22, z + 5), (a, z + 2)],
                    1.2,
                    0.35,
                    side * 17,
                )
        self.wire(
            "trim",
            [
                (0, y + 22, -8),
                (0, y + 32, -26),
                (0, y + 58, -25),
                (0, y + 67, -17),
                (0, y + 68, 9),
            ],
            3,
        )
        self.wire("trim", [(0, y + 44, 8), (0, y + 40, -5), (0, y + 35, -13)], 2.4)

    def battery(self, y, w, height, curve=0):
        for i in range(5):
            a = i / 5
            b = (i + 1) / 5
            ya = y + curve * a * a
            yb = y + curve * b * b
            za = 8 - height * a
            zb = 8 - height * b
            self.profile(
                "frame",
                [(ya - w, za), (ya + w, za), (yb + w, zb), (yb - w, zb)],
                19,
                1.5,
            )
            self.panel("trim", yb - w - 1, yb + w + 1, zb - 1, zb + 2, 20, 0.5)
            for s in (-1, 1):
                self.panel(
                    "cell", yb - w + 5, yb - w + 10, zb + 4, za - 2, 1, 0.3, s * 19
                )

    def finish(self, name, end, z, opt, under, side=None):
        merge = lambda k: self.api.bm_merge(*self.parts[k])
        root = self.api.weapon_root(
            name,
            merge("frame"),
            merge("vents"),
            merge("cell"),
            (0, end * 0.001, z * 0.001),
            trim=merge("trim"),
            grip=merge("grip"),
        )
        sockets = {"socket_optic": opt, "socket_under": under}
        if side:
            sockets["socket_side"] = side
        for key, p in sockets.items():
            self.api.empty(
                key, parent=root, location=tuple(t * 0.001 for t in p), size=0.009
            )
        return root


def tube_stock(s, back):
    """Kolba rurowa AR-19: teleskopowa tuleja i waska stopka zamiast bloku z policzkiem."""
    s.spin(
        "grip",
        [(back + 12, 20), (back + 16, 22), (back + 86, 22), (back + 90, 19.5), (-82, 19.5)],
        z=60,
        n=16,
    )
    s.spin("trim", [(back + 88, 20.5), (back + 91, 20.5)], z=60, n=16)
    s.profile(
        "grip",
        [(back, 24), (back + 6, 18), (back + 16, 22), (back + 16, 94), (back + 6, 98), (back, 90)],
        19,
        3,
    )
    s.profile(
        "grip",
        [(back + 14, 22), (back + 70, 40), (back + 70, 46), (back + 14, 36)],
        6,
        1.5,
    )


def ar_handguard(s, nose, fore):
    """Okragle loze AR-19 z zebrowaniem; dolna szyna zostaje pod gniazdem dodatkow."""
    rings = [(nose - 2, 21)]
    y = nose + 6
    while y < fore - 12:
        rings += [(y, 21), (y + 2, 23.5), (y + 12, 23.5), (y + 14, 21)]
        y += 20
    rings += [(fore - 6, 21), (fore + 4, 22)]
    s.spin("frame", rings, z=55, n=20)
    s.panel("frame", nose, fore, 22, 36, 6, 1.5)
    # Podstawa przedniego przyrzadu na lufie.
    s.profile(
        "trim",
        [(fore + 2, 40), (fore + 26, 40), (fore + 26, 94), (fore + 18, 112), (fore + 8, 112), (fore + 2, 94)],
        4,
        1,
    )


def rifle(s, k):
    length, back, fore, w, top, _ = RIFLES[k]
    end = length + back
    bull = k in BULLPUPS
    rear = back + 9 if bull else -82
    nose = 95 if bull else 158
    lo = -9 if k in ("rifle_scarx", "rifle_m260") else 6
    s.profile(
        "frame",
        [
            (rear, 28),
            (rear + 14, lo),
            (nose - 22, lo),
            (nose, 16),
            (nose + 9, top - 12),
            (nose, top),
            (rear + 17, top),
            (rear, top - 13),
        ],
        w,
        5,
    )
    # Pancerze i podpory formowane osobno dla rodzin konstrukcyjnych.
    if k in ("rifle_scarx", "rifle_acrx"):
        s.profile(
            "frame",
            [
                (rear, 43),
                (nose - 18, 40),
                (nose + 9, 53),
                (fore - 15, 53),
                (fore + 6, 64),
                (fore, top - 5),
                (rear + 9, top - 5),
            ],
            w + 2.5,
            3.8,
        )
        s.panel("trim", rear + 23, 102, top - 33, top - 21, 2.4, 1, w + 2, 5)
        s.panel("trim", rear + 36, rear + 54, top - 35, top - 19, 4, 1.3, w + 5, 4)
        s.panel("grip", back + 18, -115, 49, 81, 23.5, 3, 7)
        s.panel("trim", -111, -86, 32, 82, 22, 3, 6)
        for side in (-1, 1):
            s.screw(-100, 46, side * 22)
            if k == "rifle_acrx":
                for i in range(10):
                    y = nose + 15 + i * (fore - nose - 25) / 10
                    s.profile(
                        "trim",
                        [(y, 38), (y + 5, 34), (y + 14, 77), (y + 9, 81)],
                        2.2,
                        1,
                        side * (w + 3),
                    )
    if k == "rifle_ak94":
        s.spin(
            "frame", [(rear + 3, 15), (rear + 15, 22), (93, 22), (144, 14)], z=79, n=16
        )
        s.panel("trim", rear + 24, 119, 97, 103, 7, 1.5)
        s.panel("grip", nose + 8, fore - 16, 16, 40, w + 2, 3, 10)
    if k == "rifle_auga9":
        s.profile(
            "grip",
            [
                (back + 12, 1),
                (-180, -10),
                (-95, 3),
                (-50, -18),
                (-27, -10),
                (-8, 22),
                (55, 32),
                (93, 48),
                (94, 77),
                (65, 86),
                (-90, 76),
                (-185, 72),
                (back + 23, 84),
            ],
            w + 2,
            6,
        )
    if k == "rifle_qbz195":
        s.profile(
            "frame",
            [
                (-82, 84),
                (-14, 91),
                (26, 136),
                (55, 139),
                (54, 129),
                (23, 92),
                (107, 91),
                (116, 84),
            ],
            17,
            2,
        )
    if k == "rifle_svd30":
        s.panel("trim", rear + 8, 80, 30, 44, 3, 1, -w - 1, 4)
        s.profile(
            "grip",
            [
                (back + 13, -24),
                (back + 35, -18),
                (-90, 30),
                (-82, 59),
                (-101, 57),
                (-114, 39),
                (back + 25, -4),
            ],
            17,
            3,
        )
    s.handle()
    if bull:
        s.panel("grip", back, back + 18, -8, top - 3, w + 1, 3)
        s.profile(
            "grip",
            [
                (back + 12, 0),
                (back + 55, -4),
                (-65, 16),
                (-12, 22),
                (10, 56),
                (-43, 63),
                (back + 12, 59),
            ],
            w + 1,
            4,
        )
        s.wire("grip", [(0, -47, -94), (0, 15, -74), (0, 65, -40), (0, 74, 18)], 7)
    elif k == "rifle_ar19":
        tube_stock(s, back)
    else:
        s.spin("trim", [(back + 15, 15), (-85, 15)], z=64)
        skeleton = k in ("rifle_ak94", "rifle_svd30")
        cut = back + length * (0.10 if k == "rifle_ar19" else 0.15)
        s.profile(
            "grip",
            [
                (back + 4, 42),
                (cut - 17, 43),
                (cut, 53),
                (cut, 80),
                (back + 12, 84),
                (back + 4, 79),
            ],
            23,
            4,
        )
        s.panel("grip", back, back + 19, -30, 82, 24, 3, 6)
        s.profile(
            "grip",
            [
                (back + 13, -28),
                (back + 32, -22),
                (cut, 36),
                (cut, 53),
                (cut - 22, 48),
                (back + 17, -6 if skeleton else 32),
            ],
            17,
            3,
        )
        if k in ("rifle_scarx", "rifle_acrx", "rifle_svd30"):
            s.panel("grip", back + 19, cut - 6, 75, 92, 21, 3, 7)
    bore = BARREL_R[k]
    s.spin(
        "trim",
        [(nose - 3, 18), (fore - 12, 16), (fore + 12, bore), (end - 30, bore)],
        n=24,
    )
    # Plaszcz emitera z zebrami chlodzenia i swiecacym pierscieniem u nasady.
    fins = max(3, int((end - 72 - (fore + 30)) / 15))
    s.radiator(fore + 30, end - 72, bore + 2, fins)
    s.spin("trim", [(fore + 12, bore + 2.5), (fore + 24, bore + 2.5)], n=20)
    s.spin("vents", [(fore + 25, bore + 2.2), (fore + 27, bore + 2.2)], n=20)
    if k == "rifle_ar19":
        ar_handguard(s, nose, fore)
    else:
        s.slots(nose + 4, fore, w, 4 if bull else 8 if k == "rifle" else 6)
    s.panel("frame", nose, fore + 8, 78, top, w - 3, 2)
    s.panel("grip", nose, fore, 18, 26, w - 3, 2)
    cell_y = -154 if bull else 93
    s.battery(
        cell_y,
        {"rifle_m260": 42, "rifle_ar19": 22}.get(k, 29),
        {"rifle_svd30": 77, "rifle_ar19": 92, "rifle": 112}.get(k, 105),
        {"rifle_ak94": 65, "rifle_ar19": 30, "rifle": 0}.get(k, -22 if bull else 7),
    )
    if k == "rifle":
        # Rozszerzone gniazdo magazynka (wzor HK) i prowadnice regulowanej kolby.
        s.panel("frame", cell_y - 38, cell_y + 38, -7, 14, 33, 3)
        s.panel("trim", cell_y - 38, cell_y + 38, -8, -5, 33.5, 1)
        for side in (-1, 1):
            for i in range(5):
                s.panel("trim", back + 40 + i * 24, back + 43 + i * 24, 50, 78, 1, 0.5, side * 24.5)
    if k == "rifle_m260":
        s.panel("frame", 35, 150, -111, -8, 39, 5, -12, 12)
        s.panel("cell", 63, 123, -68, -53, 2, 1, -51)
    bridge = k in ("rifle_famasf3", "rifle_qbz195", "rifle_auga9", "rifle_m260")
    rail_top = top
    start = rear + 14
    stop = fore
    if bridge:
        start, stop = {
            "rifle_famasf3": (-175, 240),
            "rifle_qbz195": (-70, 118),
            "rifle_auga9": (-53, 106),
            "rifle_m260": (117, 258),
        }[k]
        rail_top += 35 if k == "rifle_famasf3" else 44
        for y, lean in [(start, 18), (stop - 19, -19)]:
            s.profile(
                "frame",
                [
                    (y, rail_top),
                    (y + 16, rail_top),
                    (y + lean + 22, top - 1),
                    (y + lean - 6, top - 1),
                ],
                14,
                2,
            )
        s.panel("trim", start, stop, rail_top - 9, rail_top, 13, 1.5)
    s.rail(start, stop, rail_top)
    if k in ("rifle_ak94", "rifle_svd30"):
        s.spin("trim", [(fore - 2, 10), (fore + 80, 8)], z=75)
        s.spin("vents", [(fore + 9, 2), (fore + 70, 2)], z=83)
    if k in ("rifle_m260", "rifle_acrx"):
        s.radiator(nose + 12, fore + 30, 23, 16)
    if k in ("rifle_m260", "rifle_famasf3"):
        for side in (-1, 1):
            s.wire(
                "trim",
                [
                    (side * w, fore - 12, 24),
                    (side * (w + 4), fore - 45, 12),
                    (side * (w + 4), nose + 12, 5),
                ],
                4,
            )
    if k == "rifle_auga9":
        s.profile(
            "grip", [(125, 26), (153, 26), (176, -58), (169, -68), (148, -65)], 14, 3
        )
    if k == "rifle":
        s.panel("trim", -80, -67, 79, 92, 36, 2)
    for side in (-1, 1):
        for y, z in [
            (rear + 19, 28),
            (rear + 21, top - 15),
            (nose - 13, 25),
            (nose - 16, top - 16),
            (40, 32),
        ]:
            s.screw(y, z, side * w)
        s.panel("trim", 4, 57, 51, 72, 2, 1, side * w)
        for i in range(5):
            s.panel("vents", 10 + i * 8, 13 + i * 8, 55, 66, 1, 0.3, side * (w + 2))
        s.profile(
            "trim", [(-29, 34), (-25, 40), (-4, 31), (-6, 26)], 2, 1, side * (w + 1)
        )
        s.wire(
            "trim",
            [
                (side * (w - 4), nose - 8, 43),
                (side * (w + 1), nose + 8, 34),
                (side * (w + 2), nose + 27, 33),
                (side * (w - 3), nose + 44, 40),
            ],
            2.4,
        )
    # Stopka z panelami antyposlizgowymi, wpuszczona w tylny profil kolby.
    for i in range(0 if k == "rifle_ar19" else 6):
        z = (4 if bull else -17) + i * 12
        s.panel("grip", back, back + 3, z, z + 6, w - 5, 0.7)
    s.wire(
        "trim",
        [
            (w - 2, back + 23, 29),
            (w + 5, back + 25, 29),
            (w + 8, back + 34, 29),
            (w + 8, back + 42, 29),
            (w - 2, back + 46, 29),
        ],
        2.1,
    )
    s.panel("trim", cell_y + 18, cell_y + 30, 9, 16, 2, 0.8, w)
    if bull:
        # Boczne gniazdo ogniwa licuje z polimerowym plaszczem komory.
        s.panel("frame", back + 18, nose - 9, -4, 55, w + 3, 2)
    s.radiator(end - 66, end - 32, 15, 4)
    if k == "rifle_ak94":
        lip = s.api.lathe(
            [
                ((end - 32) * 0.001, 0.016),
                ((end - 28) * 0.001, 0.021),
                ((end - 7) * 0.001, 0.021),
                ((end - 7) * 0.001, 0.014),
                ((end - 12) * 0.001, 0.013),
            ],
            sides=24,
            z=0.055,
        )
        for v in lip.verts:
            if v.co.y > (end - 15) * 0.001:
                v.co.y += (v.co.z - 0.055) / 3
        s.parts["trim"].append(lip)
    # Przedni pierscien nosny nalezy do ramy. Kod dodatkow mierzy jej przednia plaszczyzne.
    s.spin(
        "frame",
        [
            (end - 12, 14),
            (end - 4, 19),
            (end, 18 if k == "rifle_scarx" else 14),
            (end, 10),
            (end - 4, 10),
        ],
        n=24,
    )
    s.spin(
        "trim",
        [
            (end - 32, 14),
            (end - 27, 19),
            (end - 6, 19),
            (end - 2, 16),
            (end - 2, 13),
            (end - 1.4, 11),
        ],
        n=24,
    )
    s.spin("vents", [(end - 1.3, 10), (end - 1.1, 10)], n=24)
    sy, fy = start + 10, stop - 10
    s.sights(sy, fy, rail_top + 5, flush=k == "rifle_m260")
    return s.finish(
        k,
        end,
        55,
        (0, (sy + fy) / 2, rail_top + 5),
        (0, fore - (3 if k == "rifle_auga9" else 15), 18),
        (23, fore - 30, 55) if k == "rifle_ar19" else (w, fore - 30, 68),
    )


def sidearm(s, k):
    back = -51
    end = PISTOLS[k] + back
    nose = end - 23 if k in ("pistol", "blaster") else end - 45
    w = 19 if k == "pistol" else 23
    top = 77
    s.handle(True)
    s.panel("frame", back + 4, nose, 6, 40, w - 3, 3, 8)
    if k == "revolver":
        s.spin("trim", [(-33, 32), (-29, 36), (32, 36), (37, 31)], z=45, n=36)
        for i in range(6):
            a = math.tau * i / 6
            x, z = 22 * math.cos(a), 45 + 22 * math.sin(a)
            s.spin("cell", [(-34, 6), (-33, 6)], z, x)
            s.spin("trim", [(-32, 8), (33, 8)], z, x)
        s.panel("trim", back + 2, 0, 66, 84, 8, 2)
        s.panel("frame", 37, nose, 28, top, w, 3, 8)
    else:
        s.profile(
            "frame",
            [
                (back, 39),
                (back + 4, 28),
                (nose - 7, 29),
                (nose, 42),
                (nose, top - 10),
                (nose - 13, top),
                (back + 10, top),
                (back, top - 9),
            ],
            w,
            3,
        )
    # Szyna pod korpusem, z poprzecznymi wybraniami na dolnej powierzchni.
    for i in range(4):
        y = nose - 43 + i * 9
        s.panel("trim", y, y + 5, 0, 8, 11, 0.8)
    if k == "revolver":
        s.profile(
            "trim",
            [
                (back - 0, 68),
                (back + 2, 82),
                (back + 8, 89),
                (back + 19, 83),
                (back + 14, 74),
                (back + 20, 69),
            ],
            7,
            1.5,
        )
        s.profile(
            "frame", [(39, 12), (69, 10), (nose, 26), (nose, 45), (44, 46)], w + 1, 3
        )
    if k == "emp_pistol":
        s.panel("trim", 48, 64, 76, 86, 3, 0.7, 13)
        s.panel("trim", nose - 18, nose - 6, 76, 86, 3, 0.7, 13)
        for j in range(3):
            y = end - 9 + j * 2
            r = 25 + j * 6
            s.spin(
                "trim", [(y, r), (y + 1, r + 1.2), (y + 2, r), (y + 1, r - 1.6)], n=32
            )
    if k == "stunner":
        s.wire("grip", [(0, -26, -68), (0, 17, -53), (0, 43, -32), (0, 47, 10)], 5)
        for y in range(31, nose - 12, 13):
            s.panel("trim", y, y + 3, 41, 66, 2, 0.8, w + 2)
    if k in ("pistol", "blaster"):
        for side in (-1, 1):
            s.profile(
                "trim",
                [
                    (26, 29),
                    (nose - 9, 29),
                    (nose, 40),
                    (nose - 3, 46),
                    (49, 44),
                    (40, 38),
                    (25, 38),
                ],
                1.5,
                0.7,
                side * w,
            )
        s.panel("trim", 5, 26, 60, 78, 10, 1.5, 0, 3)
    if k == "stunner":
        for x in (-11, 11):
            s.spin(
                "trim",
                [(nose - 4, 9), (end - 19, 9), (end - 16, 5), (end, 2)],
                50,
                x,
                24,
            )
        s.radiator(nose - 4, end - 18, 15, 4)
        s.panel("cell", 25, nose - 12, 44, 63, 2, 1, w)
    elif k == "emp_pistol":
        s.spin(
            "trim",
            [
                (nose - 6, 13),
                (nose + 8, 18),
                (end - 9, 48),
                (end, 48),
                (end, 44),
                (end - 10, 32),
                (nose + 14, 13),
            ],
            n=36,
        )
        # Talerz owalny: nizszy od przyrzadow, wiec optyka nie potrzebuje wysokiej przejsciowki.
        for v in s.parts["trim"][-1].verts:
            v.co.z = 0.055 + (v.co.z - 0.055) * 0.74
        for x in (-1, 1):
            s.wire(
                "trim",
                [
                    (x * 17, -9, -41),
                    (x * 28, 22, -24),
                    (x * 31, 65, 16),
                    (x * 30, nose, 20),
                    (x * 29, end - 14, 30),
                ],
                5,
                14,
            )
        s.spin("trim", [(47, 4), (nose + 6, 2)], z=85, x=13)
    else:
        s.spin(
            "trim",
            [
                (nose - 5, 11),
                (nose + 1, 15),
                (end - 3, 15),
                (end, 12.5),
                (end, 9),
                (end - 0.9, 8),
            ],
            n=28,
        )
        s.spin("vents", [(end - 0.8, 8), (end - 0.5, 8)], n=24)
    if k == "blaster":
        s.profile(
            "grip", [(67, 10), (83, 11), (103, -26), (101, -33), (86, -30)], 11, 2
        )
    # Tył widoczny nad dłonią pozostaje rozpoznawalny również bez skórki.
    if k == "revolver":
        for side in (-1, 1):
            s.panel("frame", 38, nose - 6, 62, 74, 2, 0.8, side * w)
            for i in range(3):
                y = 55 + i * 18
                s.panel("trim", y, y + 10, 64, 72, 1, 0.5, side * (w + 2))
        s.panel("frame", -38, -30, 30, 58, 10, 1.5)
        s.spin("vents", [(-40, 4), (-37, 4)], 47, n=12)
    elif k == "pistol":
        s.panel("trim", -53, -46, 37, 67, 14, 1.5, corner=5)
        s.panel("frame", -55, -52, 42, 62, 10, 0.7)
        s.panel("vents", -56, -54, 52, 55, 6, 0.5)
        for side in (-1, 1):
            s.panel("trim", 40, nose - 3, 62, 70, 1.5, 0.7, side * w)
    elif k == "blaster":
        s.spin("frame", [(-62, 11), (-58, 17), (-47, 17)], 51)
        s.spin("trim", [(-64, 10), (-62, 12), (-60, 12)], 51)
        s.spin("vents", [(-65, 6), (-63, 6)], 51)
        for side in (-1, 1):
            for y in (51, 70, 89):
                s.profile("trim", [(y, 36), (y + 6, 36), (y + 16, 67), (y + 10, 67)], 2, 0.65, side * w)
    else:
        for side in (-1, 1):
            s.panel("frame", -58, -45, 33, 72, 7, 1.5, side * 13)
            for i in range(3 if k == "stunner" else 2):
                z = 42 + 9 * i
                s.panel("vents", -59, -57, z, z + 4, 4, 0.5, side * 13)
            s.panel("trim", 11, nose - 10, 37, 43, 2, 0.7, side * w)
    bottom = -127 if k == "blaster" else -103
    s.panel("grip", -47, -16, bottom, -92, 18, 2)
    s.panel("cell", -42, -19, bottom - 1, bottom + 3, 18.3, 0.8)
    for side in (-1, 1):
        for i in range(6):
            y = back + 9 + i * 5 if k != "revolver" else 46 + i * 5
            s.profile(
                "trim",
                [(y, 43), (y + 2, 43), (y + 9, 68), (y + 6, 68)],
                1,
                0.3,
                side * w,
            )
        for y, z in [(-32, 20), (25, 19), (nose - 8, 42)]:
            s.screw(y, z, side * (w - 2))
        s.panel("vents", 46, nose - 9, 51, 54, 1, 0.4, side * w)
    sy, fy = back + 12, nose - 9
    sight_base = top
    if k == "emp_pistol":
        sight_base += 6
        for y in (sy, fy):
            s.panel("trim", y - 5, y + 5, top - 1, sight_base + 1, 9, 1)
    s.sights(sy, fy, sight_base)
    return s.finish(
        k, end, 50 if k == "stunner" else 55, (0, (sy + fy) / 2, top), (0, nose - 14, 0)
    )


def build(api, k):
    s = Shell(api)
    return rifle(s, k) if k in RIFLES else sidearm(s, k)


def builders(api):
    return {k: partial(build, api, k) for k in MODELS}


def render_profiles(api, root):
    """Dwa ujecia techniczne. Wywolywane po zwyklym podgladzie Blendera."""
    import bpy
    from pathlib import Path

    scene = bpy.context.scene
    camera = scene.camera
    coords = [
        o.matrix_world @ Vector(c)
        for o in root.children
        if o.type == "MESH"
        for c in o.bound_box
    ]
    lo = Vector([min(p[i] for p in coords) for i in range(3)])
    hi = Vector([max(p[i] for p in coords) for i in range(3)])
    center = (lo + hi) / 2
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = max(hi.y - lo.y, (hi.z - lo.z) * 1.65) * 1.20
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 640
    scene.view_settings.exposure = 1.1
    scene.display.shading.background_type = "WORLD"
    scene.display.shading.show_object_outline = False
    scene.display.shading.show_shadows = True
    target = Path(api.PREVIEW_DIR) / "weapons_v2"
    target.mkdir(exist_ok=True)
    for label, vec in [("side", (1, 0, 0)), ("34", (0.95, 0.83, 0.49))]:
        camera.location = center + Vector(vec) * 2
        camera.rotation_euler = (
            (center - camera.location).to_track_quat("-Z", "Y").to_euler()
        )
        scene.render.filepath = str(target / (root.name + "_" + label + ".png"))
        bpy.ops.render.render(write_still=True)
