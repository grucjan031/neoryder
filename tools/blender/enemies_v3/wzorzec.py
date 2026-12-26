"""Wzorzec stylu v3: Szturmowiec (pancerz plytowy) i Lowca (lekki stroj z plaszczem)."""

import math

from mathutils import Vector

from enemy_kit import (AMBER, BELLY, CHEST, DARK, GLOW, HEAD, HIPS, NECK, RED, RIBS, SIDES, TORSO, limb)


def dome(k, radii, theta, phi, thick=.012, nu=8, nv=5, edge=None):
    """Wycinek elipsoidy: theta (stopnie) od gory ku +X, phi przod-tyl."""
    rx, ry, rz = radii
    t0, t1 = map(math.radians, theta)
    p0, p1 = map(math.radians, phi)

    def point(u, v):
        t, p = t0 + (t1 - t0) * v, p0 + (p1 - p0) * u
        return rx * math.sin(t) * math.cos(p), ry * math.sin(p), rz * math.cos(t) * math.cos(p)
    return k.patch(point, nu, nv, thick, edge)


def pauldron(k, side, sign, scale=1.0, layers=3, mat=RED, trim=DARK):
    """Warstwowy naramiennik: zachodzace na siebie lamy, kazda nizsza szersza i bardziej pochylona."""
    arm = limb(side)["upper_arm"]
    for i in range(layers):
        r = (.108 + .012 * i) * scale
        bm = dome(k, (r * 1.12, r * 1.18, r), (-52 + 34 * i, 8 + 34 * i), (-62, 62), edge=1)
        if sign < 0:
            k.mirror(bm)
        k.add(f"shoulder_pad_{side}" if i == 0 else f"shoulder_lame_{i}_{side}", arm, bm, (mat, trim), 40,
              (sign * (.205 + .012 * i), .066, 1.445))


def trooper(k):
    # Helm legionisty: gladka czasza z kilem, brew nad wizjerem, policzki, wachlarz grzebienia.
    k.add("helmet", HEAD, k.hull([(1.575, .088, .100, .012), (1.605, .108, .126, .006), (1.675, .117, .139, .002),
                                  (1.745, .115, .137, .004), (1.805, .096, .116, .010), (1.848, .055, .072, .016)],
                                 18, 2.3, front=.018), RED, 42)
    k.visor("visor", HEAD, 1.694, .117, .139, .002, .024, 128, .012, GLOW, 2.3, .018, droop=-.006)
    k.visor("brow", HEAD, 1.722, .118, .140, .002, .026, 168, .017, DARK, 2.3, .018, droop=-.012)
    k.visor("jaw_guard", HEAD, 1.622, .110, .129, .006, .064, 104, .018, DARK, 2.3, .022, droop=-.016)
    for s in (-1, 1):
        k.visor(f"cheek_{s}", HEAD, 1.655, .117, .139, .002, .058, 44, .020, RED, 2.3, offset=s * 66)
    for i, x in enumerate((-.032, 0, .032)):
        k.add(f"jaw_slot_{i}", HEAD, k.block((.012, .012, .036), .003), GLOW if i == 1 else RED,
              loc=(x, -.166 + abs(x) * .22, 1.618))
    # Poprzeczny grzebien centuriona: szerszy od helmu, wiec rola czyta sie z 30 m.
    def arc(r0, r1, a0, a1, n=9):
        pts = [(r1 * math.sin(math.radians(a0 + (a1 - a0) * i / n)), r1 * math.cos(math.radians(a0 + (a1 - a0) * i / n)))
               for i in range(n + 1)]
        return pts + [(r0 * math.sin(math.radians(a1 + (a0 - a1) * i / n)), r0 * math.cos(math.radians(a1 + (a0 - a1) * i / n)))
                      for i in range(n + 1)]
    k.add("crest_rail", HEAD, k.fin(arc(.100, .140, -72, 72), .060, .8), DARK, loc=(0, .012, 1.715), rot=(0, 0, 90))
    comb = []
    for i in range(7):  # siedem pior jako jedna siatka
        a = -66 + 22 * i
        comb.append(k.fin(arc(.135, .235 - .012 * abs(i - 3), a - 9.5, a + 9.5, 2), .034))
    k.add("crest", HEAD, k.api.bm_merge(*comb), RED, loc=(0, .012, 1.715), rot=(0, 0, 90))
    k.add("crest_light", HEAD, k.fin(arc(.150, .166, -74, 74), .044, .9), GLOW, loc=(0, .012, 1.715), rot=(0, 0, 90))
    k.ring("collar", NECK, (0, .02, 1.505), .060, .026, .010, bones=(NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R"),
           tilt=(14, 0, 0))

    # Kirys: dwie plyty piersiowe z kilem, pod nimi folgi brzucha.
    chest = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")

    def keel(p, n):
        return Vector((0, -.030 * max(0, 1 - abs(p.x) / .15) * max(0, -n.y), 0))
    front = ((0, -.015, 0), (0, 1, .05))
    k.shell("chest_plate", chest, CHEST, RED, [front, ((0, 0, 1.225), (0, .25, -1)), ((0, 0, 1.468), (0, .3, 1)),
            ((.150, 0, 1.40), (1, 0, .22)), ((-.150, 0, 1.40), (-1, 0, .22))], .016, .016, keel, DARK, .013,
            [((0, 0, 0), (1, 0, 0))], 12)
    k.shell("back_plate", chest, CHEST, RED, [((0, .015, 0), (0, -1, 0)), ((0, 0, 1.20), (0, 0, -1)),
            ((0, 0, 1.49), (0, 0, 1)), ((.150, 0, 1.4), (1, 0, .2)), ((-.150, 0, 1.4), (-1, 0, .2))],
            .014, .014, None, DARK, .012, [((0, 0, 1.33), (0, 0, 1))], 11)
    for i, z in enumerate((1.205, 1.150, 1.095)):
        k.shell(f"abdomen_plate" if i == 1 else f"fold_{i}", (RIBS, BELLY, HIPS), BELLY, DARK if i % 2 else RED,
                [((0, .03, 0), (0, 1, 0)), ((0, 0, z - .034), (0, 0, -1)), ((0, 0, z + .026), (0, 0, 1)),
                 ((.118 - .008 * i, 0, 0), (1, 0, 0)), ((-.118 + .008 * i, 0, 0), (-1, 0, 0))],
                .010 + .003 * i, .012, None, None, facet=10)
    for s in (-1, 1):
        k.strap(f"chest_light_{s}", CHEST, [(s * .030, -.20, 1.262), (s * .055, -.20, 1.330), (s * .112, -.18, 1.392)],
                .010, .006, .044, GLOW, chest)
        k.strap(f"harness_{s}", CHEST, [(s * .098, -.12, 1.455), (s * .105, .0, 1.525), (s * .100, .11, 1.46)],
                .040, .010, .026, DARK, chest)
    k.add("chest_core", CHEST, k.lathe([(-.012, .030), (.006, .030), (.012, .022), (.014, .010)], 12), GLOW,
          loc=(0, -.188, 1.345), rot=(82, 0, 0))
    k.add("core_frame", CHEST, k.lathe([(-.014, .044), (.004, .044), (.010, .034)], 12), DARK,
          loc=(0, -.182, 1.345), rot=(82, 0, 0))
    k.ring("belt", HIPS, (0, 0, 1.030), .058, .014, .014, bones=(HIPS, BELLY))
    k.on_body("belt_buckle", HIPS, k.block((.074, .022, .056), .008), GLOW, (0, 0, 1.030), 0, .024, (HIPS, BELLY))
    k.on_body("buckle_frame", HIPS, k.block((.100, .016, .076), .010), DARK, (0, 0, 1.030), 0, .020, (HIPS, BELLY))
    for i, angle in enumerate((-128, -100, 100, 128)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.058, .040, .078), .009, (.92, .9)), DARK, (0, 0, 1.0), angle, .026,
                  (HIPS, BELLY))
    # Akumulator: korpus, zebra chlodzenia i dwa ogniwa.
    k.add("battery", CHEST, k.hull([(1.21, .080, .036, 0, 5), (1.23, .094, .046, 0, 5), (1.43, .090, .046, 0, 5),
                                    (1.455, .072, .034, 0, 5)], 16), DARK, 40, loc=(0, .195, 0))
    for i in range(4):
        k.add(f"battery_rib_{i}", CHEST, k.block((.150, .018, .016), .004), RED, loc=(0, .242, 1.262 + .042 * i))
    for s in (-1, 1):
        k.add(f"cell_{s}", CHEST, k.lathe([(-.095, .010), (-.088, .024), (.088, .024), (.095, .010)], 12), RED, 40,
              loc=(s * .118, .185, 1.335))
        k.add(f"cell_light_{s}", CHEST, k.lathe([(-.018, .0265), (.018, .0265)], 12), GLOW, loc=(s * .118, .185, 1.352))
        k.hose(f"hose_{s}", CHEST, [(s * .118, .185, 1.43), (s * .125, .15, 1.51), (s * .070, .085, 1.525)], .011)

    for side, s in SIDES:
        b = limb(side)
        pauldron(k, side, s)
        k.add(f"shoulder_light_{side}", b["upper_arm"], k.block((.012, .110, .014), .003), GLOW,
              loc=(s * .345, .066, 1.462), rot=(0, s * 30, 0))
        arm = (b["forearm"],)
        x0, x1 = .500, .700
        k.shell(f"bracer_{side}", arm, b["forearm"], RED,
                [((s * x0, 0, 0), (-s, 0, 0)), ((s * x1, 0, 0), (s, 0, 0)), ((0, 0, 1.415), (0, 0, -1))],
                .012, .014, lambda p, n: .010 * max(0, n.z), DARK, .012, [((s * .60, 0, 0), (1, 0, 0))], 12)
        k.ring(f"cuff_{side}", b["forearm"], (s * .712, .066, 1.441), .024, .010, .006, (1, 0, 0), bones=arm, count=14)
        k.ring(f"elbow_{side}", b["forearm"], (s * .478, .068, 1.441), .040, .012, .006, (1, 0, 0), count=14,
               bones=(b["forearm"], b["upper_arm"]))
        k.shell(f"hand_guard_{side}", (b["hand"],), b["hand"], RED, [((0, 0, 1.438), (0, 0, -1))], .005, .010, facet=10)

        thigh, shin = (b["thigh"],), (b["shin"],)
        k.shell(f"cuisse_{side}", thigh, b["thigh"], RED,
                [((0, .035, 0), (0, 1, 0)), ((0, 0, .640), (0, 0, -1)), ((0, 0, .880), (0, -.5, 1)),
                 ((s * .040, 0, 0), (-s, 0, 0))], .012, .014, None, DARK, .012, [((0, 0, .745), (0, .25, 1))], 12)
        cx = s * .092

        def tasset(u, v, s=s):
            a = math.radians(-34 + 92 * u) * s
            flare = .030 * v
            z = 1.010 - .175 * v - .030 * v * (1 - abs(2 * u - 1))
            return s * .080 + (.112 + flare) * math.sin(a) * 1.0, -.005 - (.128 + flare) * math.cos(a), z
        k.add(f"tasset_{side}", b["thigh"], k.patch(tasset, 6, 5, .014, 1), (RED, DARK), 30)
        k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.062, .030, .020, .010, 3), (-.040, .056, .044, 0, 3),
              (.010, .062, .052, 0, 3), (.050, .050, .040, .004, 3), (.070, .026, .018, .012, 3)], 12, front=.014), RED, 35,
              loc=(cx, -.052, .535))
        k.add(f"knee_light_{side}", b["shin"], k.block((.050, .010, .012), .003), GLOW, loc=(cx, -.118, .548))
        k.shell(f"shin_plate_{side}", shin, b["shin"], RED,
                [((0, .030, 0), (0, 1, 0)), ((0, 0, .165), (0, 0, -1)), ((0, 0, .470), (0, 0, 1))], .012, .014,
                lambda p, n: Vector((0, -.012 * max(0, -n.y) ** 2, 0)), DARK, .012, [((0, 0, .245), (0, 0, 1))], 12)
        k.shell(f"calf_{side}", shin, b["shin"], DARK,
                [((0, .040, 0), (0, -1, 0)), ((0, 0, .175), (0, 0, -1)), ((0, 0, .430), (0, 0, 1))], .009, .010, facet=10)
        k.shell(f"boot_{side}", (b["foot"], b["toe"]), b["foot"], DARK, [((0, 0, .112), (0, 0, 1))], .010, .010, facet=8)
        k.shell(f"toe_cap_{side}", (b["foot"], b["toe"]), b["foot"], RED,
                [((0, -.060, 0), (0, 1, .35)), ((0, 0, .030), (0, 0, -1))], .018, .010, facet=12)
        k.shell(f"sole_{side}", (b["foot"], b["toe"]), b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], .020, .012, facet=16)
        k.ring(f"ankle_{side}", b["shin"], (cx, .035, .128), .034, .012, .010, bones=(b["shin"], b["foot"]), count=14)


def hunter(k):
    # Waska glowa drapieznika: dlugi dziob helmu, szczelina wizjera, trzy anteny tropiace.
    k.add("helmet", HEAD, k.hull([(1.585, .070, .092, .010), (1.625, .092, .122, -.004), (1.690, .101, .140, -.006),
                                  (1.760, .097, .136, .004), (1.815, .074, .108, .020), (1.846, .036, .062, .034)],
                                 16, 1.9, front=.052), RED, 42)
    k.visor("visor", HEAD, 1.702, .101, .141, -.006, .016, 118, .011, GLOW, 1.9, .052, droop=-.022)
    k.visor("brow", HEAD, 1.726, .101, .141, -.005, .020, 150, .019, DARK, 1.9, .052, droop=-.026)
    k.visor("jaw_guard", HEAD, 1.632, .094, .125, -.004, .058, 116, .013, DARK, 1.9, .046, droop=-.020)
    for i, (x, h, tilt) in enumerate(((-.060, .20, -10), (.052, .40, 6), (.078, .27, 16))):
        base = Vector((x, .070, 1.775))
        end = base + Vector((math.sin(math.radians(tilt)) * h, h * .45, h * .88))
        k.hose("antenna" if i == 1 else f"antenna_{i}", HEAD, [base, base.lerp(end, .5) + Vector((0, .02, -.01)), end],
               [.012, .008, .004], DARK, 6)
        k.add("antenna_tip" if i == 1 else f"antenna_tip_{i}", HEAD, k.lathe([(-.022, .004), (-.012, .012),
              (.012, .012), (.024, .003)], 8), GLOW, loc=end)
    k.ring("collar", NECK, (0, .02, 1.512), .078, .020, .008, bones=(NECK, CHEST, "DEF-shoulder.L", "DEF-shoulder.R"),
           tilt=(16, 0, 0))

    chest = (CHEST, RIBS, "DEF-shoulder.L", "DEF-shoulder.R")
    k.shell("chest_plate", chest, CHEST, RED, [((0, -.030, 0), (0, 1, 0)), ((0, 0, 1.235), (.0, 0, -1)),
            ((0, 0, 1.455), (0, .4, 1)), ((.116, 0, 1.36), (1, 0, .5)), ((-.116, 0, 1.36), (-1, 0, .5))], .012, .013,
            lambda p, n: Vector((0, -.020 * max(0, 1 - abs(p.x) / .11), 0)), DARK, .011, [], 11)
    k.strap("chest_light", CHEST, [(0, -.2, 1.245), (0, -.2, 1.34), (0, -.2, 1.44)], .010, .006, .044, GLOW, chest)
    k.shell("back_plate", chest, CHEST, DARK, [((0, .02, 0), (0, -1, 0)), ((0, 0, 1.19), (0, 0, -1)),
            ((0, 0, 1.49), (0, 0, 1)), ((.14, 0, 0), (1, 0, 0)), ((-.14, 0, 0), (-1, 0, 0))], .010, .010)
    k.strap("bandolier", CHEST, [(.135, -.06, 1.50), (.04, -.20, 1.36), (-.075, -.20, 1.23), (-.155, -.06, 1.12)],
            .040, .012, .022, DARK, TORSO)
    for i, t in enumerate((.0, .5, 1.0)):
        p, n = k.surface((.020 - .070 * t, -.2, 1.335 - .085 * t), TORSO)
        k.add(f"dart_{i}", CHEST, k.lathe([(-.045, .006), (-.040, .013), (.012, .013), (.045, .003)], 8), RED,
              loc=p + n * .048, rot=(0, 38, 0))
    k.shell("abdomen_plate", (RIBS, BELLY, HIPS), BELLY, DARK, [((0, .06, 0), (0, 1, 0)), ((0, 0, 1.06), (0, 0, -1)),
            ((0, 0, 1.21), (0, 0, 1))], .009, .009, None, None, .01, [((0, 0, 1.11), (0, 0, 1)), ((0, 0, 1.16), (0, 0, 1))])
    k.ring("belt", HIPS, (0, 0, 1.032), .046, .013, .016, bones=(HIPS, BELLY), tilt=(0, 5, 0))
    k.on_body("belt_buckle", HIPS, k.block((.052, .020, .050), .008), GLOW, (0, 0, 1.032), 0, .024, (HIPS, BELLY))
    for i, angle in enumerate((-70, 62, 88)):
        k.on_body(f"pouch_{i}", HIPS, k.block((.052, .036, .074), .009, (.9, .9)), DARK, (0, 0, .995), angle, .024,
                  (HIPS, BELLY))

    # Plaszcz: rozciete poly z przodu, dwa dlugie ogony z tylu, wysoki kolnierz i peleryna na barkach.
    for side, s in SIDES:
        k.coat(f"coat_front_{side}", side, 26, 92, 1.045, .60, (.168, .152), (.115, .095), 1.6, .020, lambda u: -.16 * u,
               cols=8, rows=8, seed=2 + s)
        k.coat(f"cape_tail_{0 if s < 0 else 2}", side, 98, 178, 1.045, .80, (.168, .152), (.13, .20), 1.8, .026,
               lambda u: -.20 * (1 - u) + .02 * u, cols=9, rows=9, tatter=.018, seed=5 + s)
    k.cape("cape_mantle", 1.505, .34, .200, .065, .105, .045, 4, .012, cols=16, rows=5, wrap=.55, seed=4)

    for side, s in SIDES:
        b = limb(side)
        # Waskie, ostre naramienniki z kolcem.
        bm = dome(k, (.120, .104, .082), (-40, 62), (-60, 60), edge=1)
        if s < 0:
            k.mirror(bm)
        k.add(f"shoulder_pad_{side}", b["upper_arm"], bm, (RED, DARK), 35, (s * .208, .066, 1.448))
        k.hose(f"shoulder_spike_{side}", b["upper_arm"], [(s * .235, .066, 1.515), (s * .300, .075, 1.600),
               (s * .330, .105, 1.735)], [.030, .017, .002], RED, 5, 4)
        arm = (b["forearm"],)
        k.shell(f"bracer_{side}", arm, b["forearm"], RED, [((s * .500, 0, 0), (-s, 0, 0)), ((s * .712, 0, 0), (s, 0, 0)),
                ((0, 0, 1.425), (0, 0, -1))], .010, .012, None, DARK, .010, facet=12)
        for i in (0, 1, 2):
            k.strap(f"wrap_{i}_{side}", b["upper_arm"], [(s * (.300 + .045 * i), .066 + .1 * math.cos(a), 1.441 + .1 * math.sin(a))
                    for a in (0, 1.57, 3.14, 4.71, 6.2)], .030, .006, .003, DARK, (b["upper_arm"],))
        # Pazur na przedramieniu: gieta klinga z ciemna prowadnica.
        k.add(f"claw_rail_{side}", b["forearm"], k.block((.170, .030, .024), .006), DARK, loc=(s * .620, .066, 1.516))
        k.hose(f"claw_{side}", b["forearm"], [(s * .60, .066, 1.532), (s * .80, .066, 1.538), (s * .97, .066, 1.500),
               (s * 1.06, .066, 1.440)], [.017, .020, .013, .002], RED, 4, 4)
        k.hose(f"claw_light_{side}", b["forearm"], [(s * .66, .066, 1.553), (s * .80, .066, 1.559), (s * .95, .066, 1.520)],
               .0045, GLOW, 4, 3)
        k.shell(f"thigh_wrap_{side}", (b["thigh"],), b["thigh"], DARK, [((0, 0, .70), (0, 0, -1)), ((0, 0, .84), (0, 0, 1))],
                .009, .008, None, None, .01, [((0, 0, .75), (s * .3, 0, 1)), ((0, 0, .795), (-s * .3, 0, 1))])
        cx = s * .092
        k.add(f"knee_pad_{side}", b["shin"], k.hull([(-.070, .018, .014, .012, 2), (-.030, .048, .040, 0, 2),
              (.020, .050, .044, 0, 2), (.075, .014, .012, .014, 2)], 10, front=.022), RED, 35, loc=(cx, -.046, .545))
        k.shell(f"shin_plate_{side}", (b["shin"],), b["shin"], RED, [((0, .012, 0), (0, 1, 0)), ((0, 0, .150), (0, 0, -1)),
                ((0, 0, .455), (0, -.5, 1))], .010, .012, lambda p, n: Vector((0, -.016 * max(0, -n.y) ** 3, 0)), DARK,
                .010, facet=12)
        k.shell(f"boot_{side}", (b["foot"], b["toe"], b["shin"]), b["foot"], DARK, [((0, 0, .150), (0, 0, 1))],
                .009, .009, facet=8)
        k.shell(f"sole_{side}", (b["foot"], b["toe"]), b["foot"], DARK, [((0, 0, .028), (0, 0, 1))], .020, .012, facet=16)
        k.shell(f"toe_cap_{side}", (b["foot"], b["toe"]), b["foot"], RED, [((0, -.085, 0), (0, 1, .5)),
                ((0, 0, .030), (0, 0, -1))], .016, .009, lambda p, n: Vector((0, -.03 * max(0, -n.y), 0)), facet=14)


DRESS = {"trooper": trooper, "hunter": hunter}
