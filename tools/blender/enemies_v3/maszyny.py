"""Maszyny v3 bez szkieletu: Dron, Haker, Wiezyczka, Pelzacz.

Uklad jak u postaci: przod -Y, gora +Z, lewa strona +X, metry. Wezly ruszane przez gre maja pivot w punkcie obrotu
(`Shop.put(pivot=...)`), reszta ma ksztalt wypieczony w siatce, bo gra i tak scala rodzenstwo po materiale.
"""

import math

import bmesh
from mathutils import Matrix, Vector

from enemy_kit import DARK, GLOW, GREEN, RED, TAU, Kit

SIGNS = (("L", 1), ("R", -1))


# ---------------------------------------------------------------------- warsztat

class Shop:
    """Skladanie maszyny: bmesh -> obiekt pod wezlem, w ukladzie rodzica."""

    _object = Kit._object

    def __init__(self, api, name, size=.3):
        self.api = api
        api.PALETTE.setdefault(GREEN, ((.43, 1.0, .29, 1), 3.0))
        self.root = api.empty(name, size=size)

    def put(self, name, parent, bm, mats, smooth=None, loc=(0, 0, 0), rot=(0, 0, 0), pivot=(0, 0, 0)):
        self.place(bm, loc, rot)
        obj = self._object(name, bm, mats, smooth)
        obj.parent = parent
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.location = pivot
        return obj

    def place(self, bm, loc=(0, 0, 0), rot=(0, 0, 0)):
        bm.transform(Matrix.Translation(Vector(loc)) @ self.api._enemy_rot(*rot))
        return bm

    def merge(self, *parts):
        return self.api.bm_merge(*parts)

    def spin(self, count, make, start=0.0):
        """`count` kopii bryly rozstawionych wokol osi Z."""
        return self.merge(*(self.place(make(i), rot=(0, 0, start + 360 * i / count)) for i in range(count)))


def loft(sections, count=14, power=2.0, keel=0.0, caps=(True, True)):
    """Kadlub z przekrojow wzdluz osi przod-tyl: [(przod, rx, rz, cz[, power])]; `keel` zaostrza spod."""
    bm = Kit.hull(sections, count, power, caps, keel)
    bm.transform(Matrix.Rotation(math.pi / 2, 4, "X"))
    return bm


def annulus(profile, sides=16, dark=(), arc=(0, 360), taper=0.0):
    """Pierscien albo jego wycinek: zamkniety profil [(r, z)] wokol osi Z.

    `dark` numery bokow profilu w drugim materiale; `taper` zweza konce wycinka (0..1).
    """
    full = arc[1] - arc[0] >= 360
    n = sides if full else sides + 1
    mr = sum(p[0] for p in profile) / len(profile)
    mz = sum(p[1] for p in profile) / len(profile)
    bm = bmesh.new()
    rings = []
    for i in range(n):
        a = math.radians(arc[0] + (arc[1] - arc[0]) * i / sides)
        k = 1 - taper * abs(2 * i / sides - 1) ** 2
        rings.append([bm.verts.new(((mr + (r - mr) * k) * math.cos(a), (mr + (r - mr) * k) * math.sin(a),
                                    mz + (z - mz) * k)) for r, z in profile])
    for i in range(sides):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(len(profile)):
            k = (j + 1) % len(profile)
            bm.faces.new((a[j], b[j], b[k], a[k])).material_index = int(j in dark)
    if not full:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(p0, p1, r0, r1=None, sides=6):
    """Prosty pret miedzy punktami."""
    return Kit.tube([p0, p1], [r0, r0 if r1 is None else r1], sides, 1)


def polar(angle, r, z):
    a = math.radians(angle)
    return Vector((math.cos(a) * r, math.sin(a) * r, z))


def scale_plate(fwd, length, w, h, spread=95, ridge=.018, lift=.022, flare=.10, chevron=.035, nu=6, nv=2, thick=.014,
                edge=1):
    """Luska pancerza nad grzbietem: polobrecz wokol osi przod-tyl, tylny brzeg uniesiony i wyciagniety w szpic."""
    def point(u, v):
        a = math.radians(spread * (2 * u - 1))
        side = abs(2 * u - 1)
        grow = 1 + flare * v
        x = w * grow * math.sin(a)
        z = h * grow * math.cos(a) + ridge * max(0, 1 - side * 3) + lift * v
        return x, -fwd + length * v + chevron * v * (1 - side), z
    return Kit.patch(point, nu, nv, thick, edge)


# ---------------------------------------------------------------------- Dron

def drone(api):
    """Drapieznik: garbaty kadlub z dziobem nad okiem, uniesione wirniki w pierscieniach, szpony i dzialko.

    Wirniki stoja w kodzie na osi Y, wiec przechyl pierscienia niesie wezel `pivot_*`, a `rotor_*` jest w nim prosty.
    """
    s = Shop(api, "enemy_drone")
    root = s.root
    s.put("hull", root, loft([(-.30, .022, .018, .034), (-.23, .052, .042, .034), (-.09, .098, .066, .028),
                              (.05, .108, .074, .020), (.15, .082, .058, .012), (.20, .050, .038, .006)], 12, 2.4, .014),
          DARK, 35)

    # Pancerz grzbietu: dziob nachodzacy na oko i dwie luski za nim.
    def beak(u, v):
        a = math.radians(82 * (2 * u - 1))
        side = abs(2 * u - 1)
        w, h = .124 - .074 * v ** 1.6, .098 - .044 * v
        front = .055 + (.235 - .110 * side ** 1.3) * v
        return w * math.sin(a), -front, .022 + h * math.cos(a) + .012 * max(0, 1 - side * 3) - .018 * v * v
    s.put("beak", root, Kit.patch(beak, 6, 3, .012, 1), (RED, DARK), 32)
    for i, (fwd, length, w, h) in enumerate(((.062, .135, .122, .098), (-.075, .150, .098, .080))):
        s.put(f"back_plate_{i}", root, scale_plate(fwd, length, w, h, 84, .014, .012, .02, .030, thick=.011), (RED, DARK), 32,
              loc=(0, 0, .022))

    # Gimbal: kula czujnika w widelkach, soczewka w ciemnym pierscieniu i ukosne powieki.
    s.put("gimbal", root, Kit.lathe([(-.060, .036), (-.034, .066), (0, .076), (.030, .068)], 12), DARK, 40,
          loc=(0, -.200, .004), rot=(90, 0, 0))
    s.put("eye_ring", root, annulus([(.056, .020), (.058, .044), (.070, .050), (.084, .034), (.080, .012)], 12), DARK, 40,
          loc=(0, -.204, .004), rot=(90, 0, 0))
    s.put("eye", root, Kit.lathe([(-.010, .056), (.006, .054), (.018, .040), (.024, .016)], 12), GLOW, 60,
          rot=(90, 0, 0), pivot=(0, -.232, .004))
    s.put("eye_lids", root, s.merge(*(s.place(Kit.block((.074, .016, .024), .005), (sx * .030, -.254, .040), (0, sx * 24, 0))
                                      for sx in (-1, 1)),
                                    s.place(Kit.block((.070, .014, .016), 0), (0, -.250, -.046)),
                                    # Pionowa zrenica; przy celowaniu powiekszone oko ja zakrywa.
                                    s.place(Kit.fin([(-.260, .030), (-.264, 0), (-.260, -.034), (-.240, 0)], .012, .2))), DARK)
    for tag, sx in SIGNS:
        s.put(f"fork_{tag}", root, s.place(Kit.fin([(.085, .030), (-.060, .026), (-.105, -.004), (-.070, -.034),
                                                    (.060, -.030)], .022), (sx * .094, -.150, .002), (0, 0, sx * 8)), RED)
        s.put(f"hull_light_{tag}", root, Kit.block((.010, .110, .014), 0), GLOW, loc=(sx * .101, .040, -.004),
              rot=(0, 0, -sx * 6))

    # Dzialko pod brzuchem: wylot w punkcie `muzzle`, magazynek bebnowy z lewej.
    s.put("cannon", root, Kit.lathe([(-.02, .018), (-.01, .027), (.12, .027), (.13, .019), (.20, .017), (.205, .012),
                                     (.29, .012), (.295, .020), (.33, .019), (.336, .010)], 8), DARK, 40,
          loc=(0, 0, -.110), rot=(90, 0, 0))
    s.put("cannon_mount", root, s.merge(s.place(Kit.block((.060, .130, .052), .012, (.8, .8)), (0, -.050, -.078), (180, 0, 0)),
                                        s.place(annulus([(.021, -.030), (.031, -.026), (.031, .026), (.021, .030)], 8),
                                                (0, -.165, -.110), (90, 0, 0))), RED)
    s.put("drum", root, Kit.lathe([(-.026, .026), (-.018, .040), (.018, .040), (.026, .026)], 9), DARK, 40,
          loc=(.052, -.020, -.104), rot=(0, 90, 0))

    # Szpony: zlozone nogi chwytne pod kadlubem.
    for tag, sx in SIGNS:
        s.put(f"talon_{tag}", root, Kit.tube([(sx * .070, .060, -.030), (sx * .125, .050, -.125), (sx * .120, -.055, -.182),
                                              (sx * .085, -.135, -.158)], [.020, .017, .013, .002], 5, 2), RED, 50)
        s.put(f"talon_joint_{tag}", root, Kit.lathe([(-.016, .014), (-.010, .022), (.010, .022), (.016, .014)], 7), DARK,
              40, loc=(sx * .125, .050, -.125), rot=(0, 90, 0))
        # Ogon w V z lekkim odchyleniem.
        s.put(f"tail_fin_{tag}", root, s.place(Kit.fin([(.150, .010), (.215, .150), (.335, .215), (.312, .110), (.285, .010)],
                                                       .018), (sx * .030, 0, .040), (0, sx * 34, 0)), RED)
    s.put("tail_light", root, Kit.lathe([(-.006, .020), (.010, .024), (.016, .012)], 8), GLOW, 60, loc=(0, .292, .034),
          rot=(-90, 0, 0))
    s.put("whip", root, Kit.tube([(-.040, .150, .070), (-.046, .200, .170), (-.050, .290, .260)], [.007, .005, .002], 4, 2),
          DARK, 60)

    for sx in (-1, 1):
        for sy in (-1, 1):
            tag = f"{'L' if sx > 0 else 'R'}{'F' if sy < 0 else 'B'}"
            front = sy < 0
            ring_r = .160 if front else .140
            center = Vector((sx * .285, sy * .270, .078 if front else .100))
            pivot = api.node(f"pivot_{tag}", root, center)
            tilt = (9, -sx * (20 if front else 26), 0)
            pivot.rotation_euler = api._enemy_rot(*tilt).to_euler()
            turn = Matrix.Translation(center) @ api._enemy_rot(*tilt)

            def fit(bm, turn=turn):
                bm.transform(turn)
                return bm
            s.put(f"guard_{tag}", root, fit(annulus([(ring_r - .004, -.030), (ring_r + .008, -.026), (ring_r + .015, 0),
                                                     (ring_r + .006, .028), (ring_r - .008, .026)], 14, (4,))),
                  (RED, DARK), 40)
            # Pazur na zewnetrznym luku pierscienia: kierunek lotu wyciagniety w szpic.
            out = math.degrees(math.atan2(sy * .55, sx))
            s.put(f"guard_claw_{tag}", root, fit(annulus([(ring_r + .010, -.034), (ring_r + .042, -.004), (ring_r + .010, .034)],
                                                         5, (), (out - 62, out + 62), .85)), RED, 30)
            s.put(f"motor_{tag}", root, fit(s.merge(
                Kit.lathe([(-.050, .012), (-.038, .025), (-.006, .027), (.002, .016)], 7),
                *(rod(polar(a, .020, -.022), polar(a, ring_r, -.012), .008, .006, 4) for a in (out + 60, out + 180, out + 300)))),
                DARK, 40)
            s.put(f"motor_light_{tag}", root, fit(Kit.lathe([(-.066, .008), (-.058, .017), (-.048, .017)], 5)), GLOW, 60)
            inner = turn @ polar(out + 180, ring_r + .006, 0)
            base = Vector((sx * .078, sy * .085 + .005, .030))
            s.put(f"arm_{tag}", root, Kit.tube([base, base.lerp(inner, .5) + Vector((0, 0, .022)), inner],
                                               [.034, .026, .017], 6, 2), RED, 45)
            blades = [blade(ring_r - .012, 120 * i) for i in range(3)]
            s.put(f"rotor_{tag}", pivot, s.merge(*blades, Kit.lathe([(-.004, .020), (.012, .020), (.026, .006)], 7)), DARK, 30)
    api.node("muzzle", root, (0, -.34, -.11))
    return root


def blade(reach, angle, root_r=.016, chord=(.034, .024), pitch=(26, 11), thick=.005):
    """Skrecona lopata wirnika od piasty do `reach`."""
    bm = bmesh.new()
    rings = []
    for r, c, p in ((root_r, chord[0], pitch[0]), (reach, chord[1], pitch[1])):
        t = math.radians(p)
        rings.append([bm.verts.new((r, y * math.cos(t) - z * math.sin(t), y * math.sin(t) + z * math.cos(t) + .006))
                      for y, z in ((-c / 2, 0), (0, thick), (c / 2, 0), (0, -thick * .4))])
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.transform(Matrix.Rotation(math.radians(angle), 4, "Z"))
    return bm


# ---------------------------------------------------------------------- Haker

def hacker(api):
    """Meduza z talerzem: spodek z platow, czasza nadajnika na jarzmie, zebra chlodzenia i wiszace kable z wtykami."""
    s = Shop(api, "enemy_hacker")
    root = s.root

    def shell_z(r):  # profil gornej czaszy spodka
        return .100 - .118 * (r / .45) ** 2.2
    s.put("hull", root, Kit.lathe([(-.135, .110), (-.095, .220), (-.045, .385), (-.018, .432), (.0, .425), (.060, .250),
                                   (.086, .110)], 15), DARK, 30)
    for i in range(6):  # platy pancerza; przedni ustepuje obudowie oka
        mid = -90 + 60 * i
        span = 25.5

        def petal(u, v, mid=mid, span=span, i=i):
            r = .135 + (.315 if i else .215) * v
            a = math.radians(mid + span * (2 * u - 1) * (1 - .10 * (1 - v)))
            return r * math.cos(a), r * math.sin(a), shell_z(r) + .016
        s.put(f"petal_{i}", root, Kit.patch(petal, 4, 2, .018, 1 if i % 2 == 0 else None),
              (RED, DARK) if i % 2 == 0 else RED, 30)
    s.put("cap", root, Kit.lathe([(.085, .128), (.112, .120), (.130, .085), (.134, .040)], 10), RED, 40)

    # Zebra chlodzenia pod spodem i rozzarzony rdzen miedzy nimi.
    s.put("ribs", root, s.spin(10, lambda i: Kit.fin([(-.150, -.112), (-.235, -.142), (-.402, -.062), (-.200, -.064)],
                                                     .018)), RED)
    s.put("core_glow", root, Kit.lathe([(-.172, .050), (-.160, .088), (-.128, .096)], 12), GLOW, 60)
    s.put("core_frame", root, s.merge(annulus([(.094, -.158), (.116, -.150), (.116, -.120), (.094, -.120)], 12),
                                      s.spin(3, lambda i: s.place(Kit.block((.200, .016, .018), 0), (0, 0, -.172)), 30)),
          DARK, 40)

    # Obrotowy pierscien z zebami: ponizej oka, zeby go nie zaslanial.
    ring_z = -.030
    s.put("rotor_ring", root, s.merge(
        annulus([(.452, ring_z - .016), (.480, ring_z - .016), (.490, ring_z), (.470, ring_z + .018)], 20),
        s.spin(8, lambda i: s.place(Kit.block((.040, .030, .026), 0, (.6, .6)), (0, -.498, ring_z), (90, 0, 0)), 22.5)),
        DARK, 35)
    s.put("rotor_ring_glow", root, s.merge(*(annulus([(.462, ring_z - .022), (.496, ring_z - .008), (.496, ring_z + .008),
                                                      (.462, ring_z + .022)], 2, (), (a - 13, a + 13)) for a in (0, 90, 180, 270))),
          GLOW)

    # Oko: garbata obudowa z daszkiem na przednim placie.
    s.put("eye_housing", root, loft([(.235, .070, .036, .068, 3), (.300, .098, .056, .050, 3), (.420, .088, .052, .040, 3),
                                     (.436, .074, .042, .040, 3)], 12), DARK, 35)
    s.put("eye_hood", root, Kit.patch(lambda u, v: ((.112 - .012 * v) * math.sin(math.radians(80 * (2 * u - 1))),
                                                    -.270 - .205 * v + .060 * abs(2 * u - 1) * v,
                                                    .046 + .066 * math.cos(math.radians(80 * (2 * u - 1))) - .010 * v),
                                      6, 2, .012, 1), (RED, DARK), 32)
    s.put("eye", root, Kit.lathe([(-.010, .046), (.006, .044), (.016, .030), (.020, .012)], 12), GLOW, 60,
          rot=(90, 0, 0), pivot=(0, -.438, .040))
    s.put("eye_reticle", root, annulus([(.024, .012), (.026, .024), (.033, .022), (.032, .008)], 8), DARK, None,
          loc=(0, -.438, .040), rot=(90, 0, 0))
    for tag, sx in SIGNS:
        s.put(f"hull_light_{tag}", root, Kit.lathe([(-.006, .015), (.006, .015), (.010, .008)], 6), GLOW, 60,
              loc=(sx * .062, -.436, .014), rot=(90, 0, 0))

    # Talerz: czasza patrzy w przod i lekko w gore, z rogiem nadajnika na trzech pretach.
    aim = Matrix.Translation((0, .035, .385)) @ api._enemy_rot(68, 0, 0)

    def face(bm):
        bm.transform(aim)
        return bm
    s.put("dish", root, face(annulus([(.030, -.030), (.130, -.016), (.215, .022), (.268, .080), (.282, .082), (.276, .062),
                                      (.222, -.002), (.030, -.056)], 16, (5, 6))), (RED, DARK), 40)
    s.put("dish_ribs", root, face(s.spin(6, lambda i: Kit.tube([(.040, 0, -.022), (.175, 0, .008), (.262, 0, .078)],
                                                              .0065, 4, 1))), DARK, 50)
    s.put("dish_feed", root, face(s.merge(Kit.lathe([(-.050, .040), (-.010, .036), (.040, .014), (.118, .012), (.122, .026),
                                                     (.146, .030)], 7),
                                          *(rod(polar(a, .262, .074), polar(a, .024, .134), .006, .005, 4)
                                            for a in (90, 210, 330)))), DARK, 40)
    s.put("dish_tip", root, face(Kit.lathe([(.140, .030), (.156, .030), (.170, .012)], 9)), GLOW, 60)
    s.put("dish_rim", root, face(annulus([(.168, .004), (.180, .015), (.190, .010)], 16)), GLOW, 60)
    # Jarzmo, silownik i dwa maszty o roznej wysokosci: jedna siatka `antenna`.
    masts, tips = [], []
    for x, y, h, lean in ((-.170, .190, .60, -.05), (.205, .150, .40, .06)):
        z0 = shell_z(math.hypot(x, y))
        top = Vector((x + lean, y + .05, z0 + h))
        masts += [Kit.lathe([(z0 - .01, .034), (z0 + .035, .028), (z0 + .050, .014)], 7), rod((x, y, z0 + .03), top, .011, .005, 5)]
        masts[-2].transform(Matrix.Translation((x, y, 0)))
        tips.append(s.place(Kit.lathe([(-.026, .006), (-.012, .019), (.012, .019), (.030, .004)], 5), top))
    masts += [s.place(Kit.fin([(-.045, .0), (-.030, .235), (.010, .285), (.050, .260), (.085, .0)], .024), (sx * .070, .070, .110))
              for sx in (-1, 1)]
    masts += [rod((0, .150, .115), (0, .080, .300), .018, .012, 6),
              s.place(Kit.lathe([(-.090, .020), (-.080, .030), (.080, .030), (.090, .020)], 6), (0, .075, .355), (0, 90, 0))]
    s.put("antenna", root, s.merge(*masts), DARK, 35)
    s.put("antenna_tips", root, s.merge(*tips), GLOW, 60)

    # Kable: wiazka o roznych dlugosciach, kazdy zakonczony wtykiem; jeden wraca petla do kadluba.
    cables, plugs, pins = [], [], []
    for i, (angle, r, drop, sway) in enumerate(((-62, .250, .40, .05), (-118, .235, .27, -.04), (-20, .300, .25, .03), (35, .250, .47, .06),
                                                (100, .270, .34, -.05), (165, .280, .43, .04))):
        a = polar(angle, r, -.085)
        side = Vector((-math.sin(math.radians(angle)), math.cos(math.radians(angle)), 0))
        pull = Vector((a.x, a.y, 0)) * -.22
        b = a + side * sway + pull * .3 + Vector((0, .02, -drop * .45))
        c = a - side * sway * .6 + pull + Vector((0, .05, -drop))
        cables.append(Kit.tube([a, b, c], [.015, .012, .010], 4, 2))
        plugs.append(s.place(Kit.lathe([(-.050, .015), (-.040, .021), (.004, .012)], 5), c))
        pins.append(s.place(Kit.lathe([(-.072, .006), (-.050, .013)], 5), c))
    cables.append(Kit.tube([(.190, -.160, -.090), (.130, -.150, -.235), (-.060, -.120, -.260), (-.160, -.150, -.100)], .013, 4, 2))
    s.put("cables", root, s.merge(*cables), DARK, 60)
    s.put("cable_plugs", root, s.merge(*plugs), RED, 40)
    s.put("cable_pins", root, s.merge(*pins), GLOW, 60)
    s.put("tail_light", root, Kit.block((.110, .016, .020), 0), GLOW, loc=(0, .424, .010))
    api.node("muzzle", root, (0, -.48, .0))
    return root


# ---------------------------------------------------------------------- Wiezyczka

MUZZLE_Z, MUZZLE_FWD = 1.15, .80  # `muzzle` z src/data/enemies/turret.json


def turret(api):
    """Trojnog z silownikami i klinowa glowica: policzki pancerza obejmuja lufy, beben z tasma tylko z lewej."""
    s = Shop(api, "enemy_turret", .4)
    root = s.root
    my = MUZZLE_Z

    # --- podstawa: rdzen, trzy plyty oslony, lozysko glowicy
    s.put("base", root, Kit.lathe([(0, .285), (.030, .300), (.075, .262), (.095, .185), (.130, .165)], 12), DARK, 35)
    s.put("column", root, Kit.lathe([(.12, .125), (.30, .130), (.32, .108), (.78, .104), (.80, .150), (.835, .160)], 12), DARK, 35)
    for i in range(3):
        mid = 30 + 120 * i

        def guard(u, v, mid=mid):
            a = math.radians(mid + (44 - 8 * v) * (2 * u - 1))
            r = .205 - .040 * v + .022 * math.sin(math.pi * v)
            return r * math.cos(a), r * math.sin(a), .175 + .565 * v + .040 * abs(2 * u - 1) * (1 - 2 * v)
        s.put(f"column_plate_{i}", root, Kit.patch(guard, 3, 2, .018, 1), (RED, DARK), 30)
        s.put(f"plate_light_{i}", root, Kit.block((.012, .014, .150), 0), GLOW,
              loc=polar(mid, .208, .520), rot=(0, -3, mid))
    s.put("column_light", root, annulus([(.150, .838), (.174, .856), (.150, .874)], 14), GLOW, 60)
    s.put("collar", root, s.merge(Kit.lathe([(.872, .175), (.890, .235), (.930, .245), (.952, .215)], 14),
                                  s.spin(6, lambda i: s.place(Kit.lathe([(0, .018), (.012, .016)], 4), (.226, 0, .938)))), DARK, 35)

    for i in range(3):
        ang = 90 + 120 * i

        def leg(bm, ang=ang):  # budowane na osi +X, potem obrot na miejsce
            bm.transform(Matrix.Rotation(math.radians(ang), 4, "Z"))
            return bm
        # Wysiegnik skrzynkowy z kolumny, na koncu pionowy silownik z szeroka stopa i ostroga.
        girder = Kit.hull([(-.020, .042, .066, 0, 5), (.030, .050, .076, 0, 5), (.290, .038, .050, 0, 5), (.335, .030, .040, 0, 5)], 8)
        s.put(f"leg_arm_{i}", root, leg(s.place(girder, (.130, 0, .500), (0, 80, 0))), RED, 35)
        s.put(f"leg_jack_{i}", root, leg(s.place(Kit.lathe([(-.250, .040), (-.232, .054), (.085, .054), (.110, .040), (.122, .022)], 8),
                                                 (.490, 0, .520), (0, -5, 0))), RED, 40)
        s.put(f"leg_rod_{i}", root, leg(s.merge(
            rod((.512, 0, .275), (.527, 0, .060), .026, None, 6),
            s.place(annulus([(.050, -.022), (.069, 0), (.050, .022)], 8), (.486, 0, .562), (0, -5, 0)),
            s.place(annulus([(.050, -.018), (.066, 0), (.050, .018)], 8), (.508, 0, .312), (0, -5, 0)),
            s.place(Kit.block((.120, .118, .020), 0), (.300, 0, .530), (0, -10, 0)))), DARK, 40)
        s.put(f"leg_light_{i}", root, leg(s.place(Kit.block((.012, .022, .120), 0), (.550, 0, .440), (0, -5, 0))), GLOW)
        s.put(f"foot_{i}", root, leg(s.merge(
            s.place(Kit.lathe([(0, .116), (.024, .116), (.046, .070), (.080, .046)], 8), (.530, 0, 0), (0, 0, 22.5)),
            s.place(Kit.fin([(-.080, .044), (-.190, .010), (-.190, 0), (-.080, 0)], .090), (.530, 0, 0), (0, 0, 90)))), DARK, 35)
        # Zastrzal: tloczysko od podstawy do wysiegnika i czerwona tuleja.
        s.put(f"piston_{i}", root, leg(s.merge(rod((.150, 0, .180), (.370, 0, .500), .017, None, 6),
                                               s.place(Kit.lathe([(-.050, .030), (.050, .030)], 8), (.150, 0, .180), (90, 0, 0)))), DARK, 40)
        s.put(f"piston_sleeve_{i}", root, leg(rod((.172, 0, .212), (.282, 0, .372), .034, .029, 7)), RED, 40)

    # --- glowica (obrot wokol pionu w kodzie)
    head = api.node("turret_head", root, (0, 0, 0), size=.2)
    s.put("head", head, loft([(-.300, .130, .095, my + .010), (-.270, .185, .140, my + .012), (-.040, .205, .158, my + .012),
                              (.110, .185, .135, my), (.215, .135, .090, my - .014)], 16, 4.5), DARK, 35)

    s.put("neck", head, Kit.lathe([(.940, .190), (.965, .200), (1.000, .165), (1.040, .150)], 14), RED, 35)

    def roof(u, v):
        side = 2 * u - 1
        fwd = -.285 + .530 * v
        w = .205 - .070 * max(0, v - .45) * 1.8
        return (w * side, -fwd + .055 * abs(side) * v, my + .186 - .020 * abs(side) ** 2 - .130 * max(0, v - .42) ** 1.4)
    s.put("roof", head, Kit.patch(roof, 4, 5, .026, 1), (RED, DARK), 30)
    for tag, sx in SIGNS:
        # Policzek: ciemna plyta nosna i mniejsza czerwona na wierzchu, klinem w strone luf.
        s.put(f"cheek_{tag}", head, s.place(Kit.fin([(.265, .085), (.080, .150), (-.200, .120), (-.470, .000), (-.485, -.060),
                                                     (-.250, -.140), (.180, -.135)], .040), (sx * .222, 0, my), (0, 0, sx * 11)), DARK)
        s.put(f"cheek_plate_{tag}", head, s.merge(
            s.place(Kit.fin([(.235, .070), (.075, .128), (-.055, .118), (-.055, -.112), (.165, -.112)], .046), (sx * .243, 0, my),
                    (0, 0, sx * 11)),
            s.place(Kit.fin([(-.085, .114), (-.195, .098), (-.440, -.004), (-.450, -.048), (-.250, -.116), (-.085, -.114)], .046),
                    (sx * .243, 0, my), (0, 0, sx * 11))), RED)
        s.put(f"cheek_light_{tag}", head, s.place(Kit.block((.012, .150, .016), 0), (sx * .286, -.170, my + .022),
                                                  (0, 0, sx * 11)), GLOW)
        # Zebra chlodnicy z tylu, rozdzielone szczelina zaru.
        s.put(f"fins_{tag}", head, s.merge(*(s.place(Kit.fin([(.250, .110), (.385, .085), (.400, -.070), (.250, -.100)], .014),
                                                     (sx * (.046 + .046 * i), 0, my)) for i in range(3))), DARK)
    s.put("exhaust_glow", head, Kit.block((.290, .020, .120), 0), GLOW, loc=(0, .300, my + .004))
    s.put("mantlet", head, loft([(.180, .150, .100, my - .040, 4), (.255, .140, .088, my - .050, 4), (.285, .118, .066, my - .054, 4)], 14),
          RED, 35)

    # Beben amunicji z lewej i tasma do zamka; z prawej dalmierz.
    s.put("ammo_drum", head, s.place(annulus([(.030, -.058), (.112, -.058), (.128, -.044), (.128, .044), (.112, .058), (.030, .058)],
                                             14, (2, 5)), (.355, .150, my - .010), (0, 90, 0)), (RED, DARK), 35)
    s.put("drum_hub", head, s.merge(s.place(Kit.lathe([(-.066, .026), (.066, .026), (.074, .014)], 8), (.355, .150, my - .010), (0, 90, 0)),
                                    s.place(Kit.block((.120, .060, .050), 0), (.275, .150, my - .010))), DARK, 35)
    belt = [Vector(p) for p in ((.355, .060, my + .095), (.345, .010, my + .165), (.300, -.050, my + .205), (.225, -.090, my + .200),
                                (.160, -.105, my + .165))]
    links, rounds = [], []
    path = [belt[0]]
    for a, b in zip(belt, belt[1:]):
        path += [a.lerp(b, .5), b]
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        turn = Matrix.Translation(p) @ Vector((0, 0, 1)).rotation_difference(t).to_matrix().to_4x4()
        for bm, bag in ((Kit.block((.030, .092, .022), 0), links),
                        (s.place(Kit.lathe([(-.056, .012), (.030, .012), (.062, .003)], 4), rot=(90, 0, 0)), rounds)):
            bm.transform(turn)
            bag.append(bm)
    s.put("belt", head, s.merge(*links), DARK)
    s.put("belt_rounds", head, s.merge(*rounds), RED, 40)
    s.put("ranger", head, s.merge(s.place(Kit.hull([(-.090, .036, .040, 0, 4), (-.075, .050, .054, 0, 4), (.070, .050, .054, 0, 4),
                                                    (.090, .040, .044, 0, 4)], 12), (-.325, .040, my + .060), (90, 0, 0)),
                                  s.place(Kit.block((.080, .070, .040), 0), (-.262, .040, my + .040))), RED, 35)
    s.put("ranger_ring", head, annulus([(.022, .086), (.024, .104), (.040, .100), (.042, .086)], 10), DARK, 40,
          loc=(-.325, .040, my + .060), rot=(90, 0, 0))
    s.put("ranger_lens", head, Kit.lathe([(.085, .025), (.096, .022), (.100, .010)], 9), GLOW, 60,
          loc=(-.325, .040, my + .060), rot=(90, 0, 0))
    s.put("antenna", head, s.merge(Kit.tube([(-.130, .200, my + .150), (-.140, .240, my + .330), (-.150, .300, my + .480)],
                                            [.010, .006, .003], 5, 2),
                                   s.place(Kit.lathe([(0, .026), (.030, .022), (.044, .010)], 7), (-.130, .200, my + .140))), DARK, 50)

    # --- lufy: odrzut wzdluz osi, wiec cala para w jednym wezle
    barrels = api.node("barrels", head, (0, 0, 0), size=.1)
    by = my - .054
    for tag, sx in SIGNS:
        at = (sx * .072, 0, by)
        s.put(f"barrel_{tag}", barrels, Kit.lathe(
            [(.240, .034), (.560, .031), (.565, .024), (.700, .023), (.706, .040), (.735, .043), (.748, .032),
             (.758, .043), (.790, .040), (.797, .024)], 8), DARK, 35, at, (90, 0, 0))
        s.put(f"shroud_{tag}", barrels, s.merge(
            annulus([(.036, .290), (.050, .296), (.054, .405), (.036, .410)], 8),
            annulus([(.033, .430), (.046, .436), (.049, .535), (.033, .540)], 8)), RED, 35, at, (90, 0, 0))
        s.put(f"muzzle_glow_{tag}", barrels, Kit.lathe([(.788, .023), (.801, .021)], 8), GLOW, None, at, (90, 0, 0))
    s.put("barrel_clamp", barrels, Kit.block((.215, .034, .062), .012), DARK, loc=(0, -.624, by))

    # --- oko czujnika nad lufami
    eye_at = (0, -.236, my + .062)
    s.put("eye_ring", head, s.merge(annulus([(.060, -.030), (.062, .012), (.074, .018), (.090, .004), (.092, -.040)], 12),
                                    Kit.block((.120, .012, .050), 0),  # pozioma szczelina czujnika
                                    s.place(Kit.block((.012, .060, .050), 0), (0, .030, 0))), DARK, 40, loc=eye_at, rot=(90, 0, 0))
    s.put("eye_hood", head, s.place(annulus([(.094, -.060), (.096, .040), (.112, .030), (.114, -.060)], 8, (), (22, 158), .15),
                                    eye_at, (90, 0, 0)), RED, 35)
    s.put("eye", head, Kit.lathe([(-.012, .060), (.002, .058), (.012, .042), (.017, .016)], 12), GLOW, 60, rot=(90, 0, 0), pivot=eye_at)
    api.node("muzzle", head, (0, -MUZZLE_FWD, my))
    return root


# ---------------------------------------------------------------------- Pelzacz

def crawler(api):
    """Larwa z laboratorium: luski grzbietu na miekkim odwloku, zuchwy, zadarty ogon i wszczepione ampulki.

    Wezly ruszane przez widok (`enemyView.ts`): torso, visor, baton_tip, arm_upper/lower (przednie nogi),
    leg_upper/lower (tylne). Kazda noga to jedna czerwona siatka na biodrze i dwie na kolanie, jak dotad.
    """
    s = Shop(api, "enemy_crawler")
    root = s.root
    torso = api.node("torso", root, (0, 0, .33), size=.2)
    # Miekki odwlok: pierscienie z przewezeniami.
    rings = []
    widths = (.105, .150, .172, .178, .170, .150, .118)
    for i, w in enumerate(widths):
        f = .415 - .135 * i
        rings += [(f + .030, w, w * .74, -.012), (f - .055, w * .85, w * .60, -.010)]
    s.put("belly", torso, loft(rings[::-1], 9, 2.2), DARK, 45)
    # Luski grzbietu: szesc zachodzacych plyt, srodkowe najszersze.
    plates = ((.430, .150, .150, .125), (.305, .165, .192, .152), (.165, .165, .215, .172), (.025, .165, .215, .172),
              (-.115, .160, .192, .152), (-.250, .160, .155, .122))
    for i, (fwd, length, w, h) in enumerate(plates):
        s.put("carapace" if i == 2 else f"plate_{i}", torso, scale_plate(fwd, length, w, h, 98, .020, .024, .10, .040, 5 if i in (0, 5) else 6, 1), (RED, DARK), 32,
              loc=(0, 0, -.020))
    horns = []
    for i, (fwd, z, h) in enumerate(((.200, .145, .085), (.055, .172, .125), (-.085, .172, .140), (-.225, .150, .110), (-.350, .118, .075))):
        horns.append(Kit.tube([(0, -fwd, z - .02), (0, -fwd + .022, z + h * .55), (0, -fwd + .085, z + h)], [.030, .020, .002], 4, 1))
    s.put("spines", torso, s.merge(*horns), RED, 45)
    # Ampulki z zielonym plynem w obejmach (tylko lewy bok) i przewod do glowy; z prawej dwa gruczoly.
    glass, metal = [], []
    for i, fwd in enumerate((.135, .020, -.095)):
        turn = Matrix.Translation((.150, -fwd, .098)) @ api._enemy_rot(0, 52, 0) @ api._enemy_rot(90, 0, 0)
        g, m = Kit.lathe([(-.040, .026), (.034, .026)], 6), s.merge(
            Kit.lathe([(-.060, .020), (-.036, .032)], 6), Kit.lathe([(.032, .032), (.056, .020)], 6))
        for bm, bag in ((g, glass), (m, metal)):
            bm.transform(turn)
            bag.append(bm)
    for fwd, r in ((.085, .036), (-.060, .044)):
        g = Kit.lathe([(-.01, r), (r * .5, r * .86), (r * .9, r * .40)], 7)
        g.transform(Matrix.Translation((-.168, -fwd, .085)) @ api._enemy_rot(0, -56, 0))
        glass.append(g)
    metal.append(Kit.tube([(.170, .150, .095), (.210, .02, .100), (.200, -.200, .080), (.115, -.400, .070), (.070, -.490, .050)], .013, 4, 2))
    s.put("gland_0", torso, s.merge(*glass), GREEN, 60)
    s.put("ampoule_caps", torso, s.merge(*metal), DARK, 40)

    # Ogon: gruby segmentowany trzon zadarty w gore, plytki i kolec z zarem.
    spine = [Vector(p) for p in ((0, .400, -.010), (0, .560, .010), (0, .690, .095), (0, .735, .215), (0, .690, .310))]
    s.put("tail", torso, Kit.tube(spine, [.105, .078, .056, .040, .026], 6, 2), DARK, 45)
    caps = []
    for i, r in ((0, .092), (1, .074), (2, .056), (3, .042)):
        a, b = spine[i], spine[i + 1]
        mid = a.lerp(b, .55)
        d = (b - a).normalized()
        cup = annulus([(r * .92, -.055), (r * 1.16, -.040), (r * 1.34, .050), (r * 1.18, .050)], 4, (), (5, 175))
        # Lokalne +Y wycinka to grzbiet ogona, +Z biegnie do czubka.
        up = Vector((1, 0, 0)).cross(d)
        frame = Matrix((Vector((1, 0, 0)), up, d)).transposed().to_4x4()
        if frame.determinant() < 0:
            frame = Matrix((Vector((-1, 0, 0)), up, d)).transposed().to_4x4()
        cup.transform(Matrix.Translation(mid) @ frame)
        caps.append(cup)
    s.put("tail_plates", torso, s.merge(*caps), RED, 35)
    s.put("tail_hook", torso, Kit.tube([(0, .700, .295), (0, .640, .385), (0, .540, .375)], [.036, .026, .002], 5, 1), RED, 50)
    s.put("tail_stinger", torso, Kit.lathe([(-.022, .018), (0, .038), (.030, .022)], 6), GLOW, 60, loc=(0, .722, .285),
          rot=(38, 0, 0))

    # Glowa: tarcza czolowa, ukosne slepia, gieta zuchwa i zar w gardzieli.
    head = api.node("head", torso, (0, -.5, -.02), size=.1)
    s.put("skull", head, loft([(-.070, .098, .078, .005), (.020, .118, .090, .008), (.120, .102, .072, -.002), (.185, .070, .048, -.014)],
                              10, 2.3), DARK, 40)

    def shield(u, v):
        side = 2 * u - 1
        a = math.radians(86 * side)
        w, h = .136 - .040 * v, .118 - .050 * v
        return w * math.sin(a), .075 - (.265 - .085 * abs(side) ** 1.4) * v, .006 + h * math.cos(a) + .016 * max(0, 1 - abs(side) * 3)
    s.put("head_shield", head, Kit.patch(shield, 6, 3, .013, 1), (RED, DARK), 32)
    for tag, sx in SIGNS:
        s.put(f"horn_{tag}", head, Kit.tube([(sx * .098, .010, .060), (sx * .150, .060, .110), (sx * .165, .150, .135)], [.024, .016, .002],
                                            5, 1), RED, 45)
        s.put(f"mandible_{tag}", head, Kit.tube([(sx * .072, -.105, -.038), (sx * .165, -.215, -.048), (sx * .135, -.360, -.052),
                                                 (sx * .022, -.420, -.050)], [.030, .038, .025, .002], 6, 2), RED, 50)
        s.put(f"palp_{tag}", head, s.merge(
            Kit.tube([(sx * .038, -.150, -.055), (sx * .058, -.235, -.085), (sx * .026, -.285, -.105)], [.018, .013, .002], 4, 1),
            *(s.place(Kit.lathe([(0, .013), (.042, .001)], 4), (sx * x, y, -.050), (0, -sx * 72, 0))
              for x, y in ((.136, -.250), (.112, -.335)))), DARK, 45)
    # Slepia: dwa dlugie ukosne i male pomocnicze na skroniach, jedna siatka `visor` pulsujaca wokol srodka twarzy.
    eyes = []
    for sx in (-1, 1):
        big = Kit.hull([(-.006, .046, .013, 0), (.006, .042, .010, 0), (.011, .022, .004, 0)], 8, 1.5)
        big.transform(Matrix.Translation((sx * .054, .006, .004)) @ api._enemy_rot(62, 0, 0) @ Matrix.Rotation(math.radians(sx * 26), 4, "Z"))
        eyes.append(big)
        for x, y, z in ((.112, .040, .012), (.118, .064, -.012)):
            eyes.append(s.place(Kit.lathe([(-.008, .012), (.006, .007)], 4), (sx * x, y, z), (70, 0, sx * 40)))
    s.put("visor", head, s.merge(*eyes), GLOW, 60, pivot=(0, -.180, .034))
    # Paszcza: szeroka szpara zaru za krata klow.
    s.put("baton_tip", head, Kit.hull([(-.010, .046, .018, 0), (.006, .042, .014, 0)], 8, 2.4), GLOW, None, rot=(90, 0, 0),
          pivot=(0, -.188, -.040))
    s.put("fangs", head, s.merge(*(s.place(Kit.lathe([(-.044, .001), (0, .011)], 4), (x, -.200, -.016 - .006 * abs(k)), (14, 0, 0))
                                   for k, x in ((-2, -.040), (-1, -.014), (1, .014), (2, .040))),
                                 *(s.place(Kit.block((.030, .014, .062), 0), (sx * .070, -.176, -.040), (0, sx * 14, -sx * 30))
                                   for sx in (-1, 1))), DARK)

    # Nogi: biodro na odwloku, wysokie kolano z kolcem, gieta golen i dwupalczasty pazur na podlodze.
    joints = []
    for pair, y, stride in (("arm", .26, -.105), ("leg", -.28, .115)):
        for tag, sx in SIGNS:
            at = Vector((sx * .175, -y, -.020))
            joints.append(s.place(Kit.lathe([(-.026, .032), (-.010, .052), (.034, .030)], 6), at, (0, sx * 78, 0)))
            hip = api.node(f"{pair}_upper_{tag}", torso, at, size=.08)
            knee = Vector((sx * .250, stride * .45, .150))
            foot = Vector((sx * .350, stride, -.310)) - knee
            s.put(f"{pair}_thigh_{tag}", hip, s.merge(
                Kit.tube([(0, 0, 0), knee * .42 + Vector((0, 0, .030)), knee], [.030, .052, .034], 6, 2),
                Kit.tube([knee * .80, knee + Vector((sx * .010, 0, .045)), knee + Vector((-sx * .020, stride * .25, .115))],
                         [.034, .024, .002], 4, 1)), RED, 45)
            joint = api.node(f"{pair}_lower_{tag}", hip, knee, size=.06)
            bow = foot * .5 + Vector((sx * .052, 0, .02))
            s.put(f"{pair}_shin_{tag}", joint, s.merge(
                s.place(Kit.lathe([(-.036, .026), (-.022, .038), (.022, .038), (.036, .026)], 6), rot=(90, 0, 0)),
                Kit.tube([(0, 0, 0), bow, foot + Vector((0, 0, .055))], [.030, .028, .019], 4, 2),
                Kit.tube([foot + Vector((-sx * .004, 0, .070)), foot + Vector((-sx * .030, stride * .10, .040)),
                          foot + Vector((-sx * .055, stride * .15, .002))], [.018, .013, .002], 4, 1)), DARK, 45)
            guard = Kit.tube([foot * .10 + Vector((sx * .020, 0, .0)), bow + Vector((sx * .022, 0, .0)), foot * .86 + Vector((sx * .014, 0, 0))],
                             [.022, .034, .012], 5, 2)
            claw = Kit.tube([foot + Vector((0, 0, .075)), foot + Vector((sx * .022, stride * .12, .045)),
                             foot + Vector((sx * .034, stride * .30, .002))], [.024, .018, .002], 4, 1)
            s.put(f"{pair}_claw_{tag}", joint, s.merge(guard, claw), RED, 45)
    s.put("hip_joints", torso, s.merge(*joints), DARK, 40)
    api.node("muzzle", root, (0, -.8, .4))
    return root


BUILD = {"enemy_drone": drone, "enemy_hacker": hacker, "enemy_turret": turret, "enemy_crawler": crawler}
