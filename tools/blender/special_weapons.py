"""Pędnik i Paralaksa. Osie i wymiary w mm jak w weapons_v2.Shell."""

import math
from weapons_v2 import Shell


def moving(s, root, name, group, pivot=(0, 0, 0)):
    api = s.api
    node = api.empty(name, parent=root, location=tuple(v * .001 for v in pivot), size=.006)
    for part, meshes in s.parts.items():
        if meshes:
            material = "mat_player_cyan" if part in ("cell", "vents") else "mat_interactive"
            api.mesh_object(part + "_" + group, api.bm_merge(*meshes), material, parent=node)


def kinetic_scatter(api):
    s = Shell(api)
    pump = Shell(api)
    s.handle()
    # Most nad ruchomą kołyską, dwa tłoki i sześciokątny wylot.
    s.profile("frame", [(-92, 24), (-67, 1), (102, 1), (145, 39),
                        (310, 39), (358, 60), (335, 92), (-72, 92), (-92, 74)], 26, 4)
    s.panel("trim", -40, 332, 90, 97, 13, 1.4)
    s.panel("grip", -96, -87, 30, 75, 23, 2, corner=6)
    s.spin("frame", [(298, 26), (320, 31), (368, 31), (380, 24)], 59, n=12)
    s.spin("trim", [(374, 25), (378, 27), (390, 27), (393, 23)], 59, n=12)
    s.spin("vents", [(393, 17), (394, 17)], 59, n=12)
    s.spin("grip", [(394, 13), (395, 13)], 59, n=12)
    s.spin("trim", [(79, 12), (325, 12)], 23, n=12)
    s.panel("frame", 286, 340, 5, 48, 21, 3, corner=7)
    pump.panel("grip", 162, 282, 1, 41, 28, 4, corner=12)
    for i in range(6):
        y = 172 + 18 * i
        pump.panel("grip", y, y + 9, -2, 32, 30, 1.6, corner=5)
    for side in (-1, 1):
        x = side * 32
        s.spin("grip", [(-83, 13), (-73, 21), (83, 21), (111, 12)], 55, x, 12)
        for y in (-72, -55, 39, 67):
            s.spin("trim", [(y, 21), (y+3, 23), (y+10, 23), (y+12, 21)], 55, x, 12)
        s.spin("vents", [(-86, 10), (-82, 13)], 55, x, 12)
        s.spin("trim", [(-88, 6), (-84, 7)], 55, x, 12)
        s.panel("trim", -48, 39, 45, 65, 4, .9, side * 51)
        s.panel("cell", -37, 32, 52, 58, 1, .4, side * 54.45)
        s.wire("trim", [(x, 81, 55), (x, 116, 55), (x, 162, 69), (x, 323, 69)], 6)
        s.wire("vents", [(x + side * 5, 81, 55), (x + side * 5, 116, 55), (x + side * 5, 162, 69), (x + side * 5, 323, 69)], 2, 8)
        s.profile("trim", [(-60, 74), (89, 74), (129, 55), (149, 55),
                           (115, 86), (-53, 86)], 4, 1, side * 25)
        for i in range(6):
            y = 166 + 23 * i
            s.profile("trim", [(y, 46), (y+9, 46), (y+22, 86), (y+13, 86)], 3, 1, side * 26)
            s.panel("vents", y, y + 12, 91, 93, 3, .5, side * 18)
        for y in (-44, 80):
            s.screw(y, 80, side * 29)
        pump.panel("trim", 167, 274, 27, 38, 2, .7, side * 29)
        pump.panel("vents", 180, 246, 31, 34, 1, .4, side * 31)
    s.sights(-30, 320, 97, flush=True)
    root = s.finish("kinetic_scatter", 393, 59, (0, 60, 97), (0, 314, 5))
    moving(pump, root, "carriage", "pump")
    for i in range(5):
        bar = Shell(api)
        z = 36 + i * 8
        bar.panel("cell", -98, -95, z, z + 4, 8 + i * 1.6, .6)
        moving(bar, root, "gauge_" + str(i), "meter_" + str(i))
    return root


def parallax(api):
    s = Shell(api)
    armor = Shell(api)
    rotor = Shell(api)
    s.handle(True)
    s.profile("frame", [(-52, 17), (-40, 4), (169, 4), (192, 22), (192, 60),
                        (179, 77), (-40, 77), (-52, 64)], 17, 3)
    s.panel("trim", -49, 184, 71, 77, 12, 1)
    s.spin("trim", [(180, 16), (197, 20), (212, 18), (215, 15)], 48, n=16)
    s.spin("vents", [(215, 10), (216, 10)], 48, n=16)
    s.spin("grip", [(216, 7), (217, 7)], 48, n=16)
    s.spin("grip", [(-62, 24), (-59, 27), (-42, 27)], 45, n=24)
    rotor.spin("trim", [(-65, 20), (-63, 23), (-60, 23)], 45, n=24)
    rotor.spin("grip", [(-66, 17), (-64, 18)], 45)
    rotor.spin("cell", [(-67, 8), (-65, 9)], 45)
    rotor.spin("trim", [(-68, 4), (-66, 4)], 45)
    for i in range(6):
        a = i * math.tau / 6
        rotor.spin("vents" if i % 3 == 0 else "trim", [(-67, 2.8), (-65, 3.2)],
                   45 + math.sin(a) * 13, math.cos(a) * 13, 8)
    for side in (-1, 1):
        x = side * 24
        s.profile("trim", [(-45, 28), (38, 28), (55, 16), (130, 16), (157, 35),
                           (180, 35), (151, 9), (34, 9), (-45, 18)], 3, .9, side * 17)
        s.spin("vents", [(-36, 7), (154, 7)], 49, x, 12)
        s.spin("cell", [(-22, 12.6), (-16, 12.6)], 49, x, 12)
        s.spin("trim", [(-44, 9), (-40, 12), (5, 12), (18, 8)], 49, x, 12)
        s.spin("vents", [(-45, 6), (-43, 7)], 49, x, 12)
        armor.profile("frame", [(-43, 60), (4, 60), (28, 68), (112, 68), (154, 40),
                                (192, 40), (166, 74), (-26, 76)], 6, 1.5, side * 21)
        s.wire("vents", [(side * 27, 20, 64), (side * 27, 111, 64),
                          (side * 27, 152, 37)], 1.6, 8)
        for y in (-24, 136):
            s.screw(y, 69 if y < 0 else 61, side * 27)
    s.sights(-39, 177, 77)
    root = s.finish("parallax", 215, 48, (0, 64, 77), (0, 134, 4))
    api._ceramic(root, armor.parts["frame"])
    moving(rotor, root, "phase_wheel", "iris", (0, -62, 45))
    for side, name in ((-1, "left"), (1, "right")):
        gate = Shell(api)
        for y in (35, 57, 79):
            gate.spin("trim", [(y, 9), (y+3, 13), (y+12, 13), (y+14, 9)], 49, side * 24, 10)
            gate.spin("vents", [(y+5, 13.4), (y+8, 13.4)], 49, side * 24, 10)
        moving(gate, root, "gate_" + name, name)
    return root


def loom(api):
    s = Shell(api)
    shell = Shell(api)
    s.handle()
    s.profile("frame", [(-77, 20), (-66, 5), (125, 5), (165, 34),
                        (316, 34), (326, 50), (290, 90), (-55, 90), (-77, 68)], 18, 3)
    s.panel("trim", -41, 303, 88, 98, 11, 1)
    s.panel("grip", 163, 267, 1, 38, 25, 4, corner=9)
    s.panel("frame", 266, 312, 8, 41, 22, 3, corner=9)
    s.panel("grip", -81, -72, 30, 66, 16, 1.5)
    s.spin("trim", [(304, 16), (325, 22), (346, 19), (352, 15)], 54, n=10)
    s.spin("vents", [(352, 11), (353, 11)], 54, n=10)
    s.spin("grip", [(353, 7), (354, 7)], 54, n=10)
    for i in range(6):
        s.panel("grip", 171+i*15, 178+i*15, -1, 32, 26, 1.2, corner=4)
    for side in (-1, 1):
        x = side*41
        # Widełki obejmują dwa niezależne, cofające się bębny.
        shell.profile("frame", [(-74, 62), (-39, 84), (96, 84), (180, 51),
                                (237, 51), (165, 81), (101, 92), (-40, 92)], 7, 1, side*20)
        s.panel("trim", -47, 133, 16, 26, 9, 2, side*23)
        s.spin("grip", [(-44, 13), (107, 13)], 52, x, 12)
        s.spin("trim", [(87, 30), (94, 32), (111, 32), (122, 18)], 52, x, 16)
        s.wire("vents", [(x, 121, 57), (x, 155, 57), (side*30, 199, 61),
                         (side*30, 263, 61), (side*14, 319, 54)], 4, 8)
        s.profile("trim", [(92, 22), (146, 22), (221, 39), (298, 39),
                           (279, 48), (205, 48), (148, 32), (101, 32)], 4, 1, side*29)
        s.panel("frame", 122, 184, 39, 70, 5, 1, side*39)
        s.panel("trim", 118, 188, 42, 68, 3, 1, side*46)
        s.panel("cell", 132, 174, 49, 59, 1, .5, side*48.5)
        for y in (125, 180):
            s.screw(y, 55, side*49)
        s.panel("vents", -42, 98, 92, 94, 2, .4, side*20)
        shell.panel("frame", 208, 291, 67, 83, 6, 2, side*23, 6)
        for y in (217, 240, 263):
            s.panel("trim", y, y+7, 53, 80, 3, .7, side*30)
    s.sights(-30, 292, 98, flush=True)
    root = s.finish("loom", 352, 54, (0, 62, 98), (0, 288, 8))
    api._ceramic(root, shell.parts["frame"])
    for side, key in ((-1, "l"), (1, "r")):
        x = side*41
        rotor = Shell(api)
        rotor.spin("grip", [(-53, 24), (-45, 28), (57, 28), (64, 21)], 52, x, 18)
        for y in (-48, 41):
            rotor.spin("trim", [(y, 27), (y+3, 31), (y+10, 31), (y+12, 27)], 52, x, 18)
        rotor.spin("trim", [(-57, 20), (-54, 25), (-51, 25)], 52, x, 18)
        rotor.spin("grip", [(-59, 16), (-56, 19)], 52, x, 18)
        for i in range(3):
            a = math.tau*i/3
            rotor.spin("vents", [(-60, 2.4), (-58, 2.4)], 52+13*math.cos(a), x+13*math.sin(a), 8)
            rotor.spin("vents", [(-26+20*i, 28.7), (-21+20*i, 28.7)], 52, x, 18)
        moving(rotor, root, "shuttle_"+key, "spool_"+key, (x, 0, 52))
        light = Shell(api)
        light.panel("cell", -83, -80, 35, 60, 3.5, .6, side*7)
        moving(light, root, "ready_"+key, "ready_"+key)
    return root
