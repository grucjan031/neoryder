"""Detale widoczne w FPP. Układ i jednostki jak w weapons_v2.Shell."""


def ribs(s, y, z, half_width, count=6):
    for i in range(count):
        level = z + 9 * i
        s.panel("grip", y, y + 32, level, level + 4, half_width, 0.8)


def cuff(s, group, y, z, r, length, x=0, n=16):
    s.spin(group, [(y, r - 3), (y + 2, r), (y + length - 2, r),
                   (y + length, r - 3)], z, x, n)


def fins(s, start, step, count, x, base, height, group="trim"):
    for i in range(count):
        y = start + step * i
        s.profile(group, [(y, base), (y + 4, base), (y + 11, base + height),
                          (y + 7, base + height)], 1.6, 0.55, x)


def smg(s):
    # Lekki, otwarty tył i krótki, wysoki klin nad ogniwem.
    s.rail(-21, 143, 81)
    s.panel("frame", -72, -49, 26, 73, 21, 2, corner=7)
    s.panel("grip", -201, -184, -8, 65, 24, 2, corner=5)
    s.panel("frame", 42, 105, 5, 28, 21, 3, corner=6)
    s.panel("frame", 51, 98, -99, -85, 18, 2)
    s.panel("frame", 50, 99, -37, 10, 17, 1)
    ribs(s, -61, -91, 19)
    for side in (-1, 1):
        s.profile("trim", [(-58, 60), (21, 60), (39, 68), (118, 68),
                           (108, 76), (-48, 76)], 2, 0.8, side * 24)
        s.panel("frame", -4, 146, 29, 59, 2, 1, side * 24, 7)
        s.panel("vents", 4, 70, 50, 53, 1, 0.3, side * 26)
        fins(s, 81, 10, 5, side * 26, 35, 18)
        s.screw(10, 39, side * 26)
        s.screw(-44, 66, side * 26)
        s.wire("frame", [(side * 17, -185, 13), (side * 17, -111, 53),
                         (side * 17, -63, 53)], 4)
    for y in (166, 195, 224):
        cuff(s, "trim", y, 55, 16, 8)
    cuff(s, "frame", 246, 55, 18, 18)
    s.spin("vents", [(-73, 3), (-71, 3)], 53)
    s.wire("trim", [(0, -21, 7), (0, -8, -15), (0, 27, -15), (0, 43, 21)], 3)


def scatter(s):
    # Dwa osobne kołnierze, osłony prowadnic i szeroka poduszka kolby.
    s.profile("grip", [(-136, 28), (-97, 30), (-61, 58), (8, 60),
                        (15, 88), (-126, 91), (-136, 81)], 28, 4)
    s.panel("grip", -132, -20, 84, 95, 24, 2, corner=5)
    ribs(s, -43, -100, 21)
    s.wire("trim", [(0, 14, -24), (0, 51, -24), (0, 78, 4)], 4)
    for side in (-1, 1):
        x = side * 30
        for y in (315, 333, 351, 369):
            cuff(s, "trim" if y == 351 else "frame", y, 70, 30, 10, x, 12)
        s.profile("frame", [(5, 12), (177, 12), (199, 31), (191, 44),
                            (25, 44), (5, 32)], 4, 1.5, side * 52)
        s.panel("trim", 37, 150, 25, 30, 1, 0.45, side * 56)
        s.panel("frame", 209, 302, 52, 94, 3, 1, side * 62, 8)
        fins(s, 228, 15, 4, side * 65, 60, 25)
        s.screw(22, 26, side * 56)
        s.screw(175, 26, side * 56)
        s.screw(218, 73, side * 65)
        s.panel("frame", 42, 196, 94, 109, 6, 2, side * 40)
        s.panel("vents", 51, 188, 108, 110, 2, 0.45, side * 40)
        s.spin("vents", [(25, 2), (27, 2)], 123, side * 13, 12)
    s.panel("grip", -16, 25, 44, 95, 35, 4, corner=9)
    s.panel("trim", -18, -14, 60, 78, 19, 1)
    s.panel("vents", -19, -17, 66, 70, 12, 0.5)


def beam(s):
    # Rozcięty pancerz odsłania cienkie paski cewek.
    for y in (40, 105, 170, 235):
        # Pod linią przyrządów pierwsza para osłon ma niższe sklepienie.
        for start in (y - 5, y + 14):
            cuff(s, "frame", start, 70, 55, 13)
            for vertex in s.parts["frame"][-1].verts:
                vertex.co.z = min(vertex.co.z, 0.118 if y == 40 else 0.124)
    for side in (-1, 1):
        s.profile("frame", [(12, 35), (231, 35), (295, 59), (310, 74),
                            (301, 86), (39, 86), (12, 71)], 5, 2, side * 50)
        s.panel("trim", 55, 291, 66, 77, 2, 0.8, side * 55)
        s.panel("vents", 72, 254, 69, 73, 1, 0.45, side * 57)
        fins(s, 53, 19, 7, side * 55, 42, 16)
        s.screw(39, 56, side * 55)
        s.screw(273, 72, side * 57)
        s.panel("frame", -94, 16, 37, 86, 4, 1.5, side * 28, 8)
        fins(s, -78, 13, 5, side * 32, 49, 26)
        s.panel("frame", -87, -4, 86, 99, 5, 1.5, side * 21)
        s.spin("vents", [(-63, 2), (-61, 2)], 112, side * 10, 10)
    cuff(s, "frame", 308, 70, 62, 17)
    s.wire("trim", [(0, 22, -18), (0, 73, -18), (0, 93, 30)], 4)
    ribs(s, -29, -85, 21)


def emp(s):
    s.profile("frame", [(-142, 3), (-115, 3), (-42, 55), (-16, 55),
                        (-15, 87), (-131, 95), (-142, 82)], 28, 4)
    s.panel("grip", -131, -46, 83, 98, 25, 3, corner=6)
    ribs(s, 16, -106, 21)
    for y in (136, 206, 276):
        cuff(s, "frame", y - 6, 70, 57, 14)
        cuff(s, "frame", y + 13, 70, 57, 14)
    cuff(s, "trim", 368, 70, 58, 13)
    cuff(s, "frame", 418, 70, 72, 17)
    for side in (-1, 1):
        s.profile("frame", [(81, 34), (242, 34), (358, 60), (392, 78),
                            (392, 91), (104, 91)], 6, 2.5, side * 50)
        s.panel("trim", 102, 366, 66, 78, 2, 0.8, side * 56)
        fins(s, 131, 18, 6, side * 56, 44, 16)
        s.panel("frame", 6, 72, 40, 98, 4, 1.6, side * 75, 12)
        s.panel("trim", 17, 61, 50, 87, 2, 1, side * 79, 10)
        s.panel("vents", 29, 49, 60, 77, 1, 0.5, side * 81)
        s.screw(119, 72, side * 58)
        s.screw(346, 72, side * 58)
        s.panel("frame", -3, 85, 130, 156, 7, 2, side * 19, 6)
    s.wire("trim", [(0, 63, -32), (0, 94, -32), (0, 107, 24)], 4)


def arc(s):
    # Izolowane szyny zasilające, trzy oddzielne gniazda cewek i rozwidlony nos.
    ribs(s, -61, -93, 19)
    s.rail(-26, 66, 88)
    s.panel("frame", -107, -84, 29, 82, 29, 3, corner=9)
    s.panel("trim", -111, -105, 38, 72, 22, 1.5, corner=5)
    for z in (44, 54, 64):
        s.panel("vents", -112, -110, z, z + 4, 13, 0.6)
    for y in (166, 204, 242, 280):
        cuff(s, "frame", y, 58, 24, 11)
    for side in (-1, 1):
        x = side * 35
        s.profile("frame", [(-91, 29), (122, 29), (167, 47), (167, 70),
                            (144, 82), (-75, 82), (-91, 67)], 4, 1.5, x)
        s.panel("trim", -65, 75, 38, 62, 2, 1, side * 40, 6)
        s.panel("vents", -47, 42, 47, 52, 1, 0.4, side * 42)
        fins(s, 82, 12, 5, side * 39, 43, 26)
        s.screw(-75, 57, side * 39)
        s.screw(62, 50, side * 42)
        s.wire("trim", [(side * 21, -47, 74), (side * 25, -19, 92),
                        (side * 25, 117, 92), (side * 25, 168, 72)], 5)
        s.wire("trim", [(side * 11, 276, 58), (side * 18, 308, 58),
                         (side * 25, 345, 58)], 8)
        s.wire("vents", [(side * 13, 303, 65), (side * 23, 345, 65),
                         (side * 29, 374, 60)], 2)
    s.wire("trim", [(0, -21, 4), (0, -8, -23), (0, 40, -23), (0, 48, -12)], 3)


def cluster(s):
    import math
    ribs(s, -61, -93, 19)
    s.profile("frame", [(-182, 0), (-153, 0), (-68, 20), (-66, 59),
                        (-104, 76), (-182, 76)], 23, 3)
    s.panel("grip", -180, -103, 70, 81, 24, 2)
    for y in (-37, 83):
        cuff(s, "frame", y, 62, 64, 13, n=24)
    for i in range(6):
        a = i * math.tau / 6
        x, z = 40 * math.cos(a), 62 + 40 * math.sin(a)
        s.spin("frame", [(-51, 8), (-47, 10)], z, x, 6)
        s.spin("trim", [(-52, 4), (-50, 4)], z, x, 6)
    cuff(s, "trim", 148, 60, 43, 13)
    cuff(s, "frame", 272, 60, 45, 22)
    s.rail(158, 244, 101)
    for side in (-1, 1):
        s.panel("frame", -32, 90, 43, 83, 4, 1.6, side * 60, 8)
        fins(s, -22, 16, 6, side * 64, 51, 24)
        s.panel("frame", 136, 282, 44, 76, 4, 1.8, side * 39, 8)
        s.panel("trim", 151, 246, 57, 64, 1, 0.5, side * 43)
        s.screw(162, 60, side * 44)
        s.screw(232, 60, side * 44)
        s.wire("trim", [(side * 24, 63, 107), (side * 24, 118, 110),
                        (side * 24, 166, 81)], 6)
    s.wire("trim", [(0, -21, 7), (0, -6, -23), (0, 36, -23), (0, 43, 17)], 3)


def crossbow(s):
    ribs(s, -61, -93, 19)
    s.panel("grip", -228, -209, -42, 48, 18, 2)
    s.profile("frame", [(-216, 18), (-138, 18), (-71, 31), (-71, 48),
                        (-158, 57), (-216, 48)], 19, 3)
    s.panel("grip", -202, -111, 47, 60, 17, 2.5)
    s.panel("frame", -74, 15, 5, 47, 29, 3, corner=9)
    s.panel("trim", -68, -21, 40, 76, 18, 2, corner=7)
    for side in (-1, 1):
        x = side * 25
        s.panel("frame", 5, 304, 21, 52, 4, 1.5, x, 8)
        s.panel("trim", -13, 277, 46, 58, 3, 1.25, side * 22)
        s.panel("vents", -4, 265, 55, 59, 2, 0.4, side * 21)
        fins(s, 16, 14, 8, side * 29, 26, 17)
        s.screw(151, 35, side * 29)
        s.screw(280, 35, side * 29)
        # Zbieżne cięciwy i jarzma końcówek ramion.
        s.wire("trim", [(side * 160, 205, 28), (side * 47, 38, 65),
                        (side * 10, -20, 67)], 2.6)
        s.wire("frame", [(side * 12, 316, 29), (side * 90, 278, 14),
                         (side * 160, 252, 29)], 14, 8)
        s.wire("vents", [(side * 22, 313, 46), (side * 90, 274, 30),
                         (side * 157, 248, 44)], 2)
        for y in (198, 261):
            cuff(s, "frame", y, 28, 22, 12, side * 160)
        s.spin("vents", [(197, 8), (201, 8)], 28, side * 160)
    s.wire("trim", [(0, -21, 7), (0, -6, -23), (0, 36, -23), (0, 43, 17)], 3)


DETAILS = {
    "smg": smg,
    "scatter": scatter,
    "beam": beam,
    "emp_launcher": emp,
    "cluster_launcher": cluster,
    "arc_caster": arc,
    "mag_crossbow": crossbow,
}
