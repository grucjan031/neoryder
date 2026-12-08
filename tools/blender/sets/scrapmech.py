"""Złomiarz — stary mech bojowy Kurogane Arms (boss2, `src/render/scrapMechView.ts`).

    "D:/Blender/blender.exe" -b --factory-startup --python-exit-code 1 --python tools/blender/sets/scrapmech.py
        -- [--no-preview] [--views KATALOG]

Wynik: `public/assets/models/enemy_scrap_mech.glb`, podglądy `tools/blender/previews/enemy_scrap_mech*.png`.

Model to hierarchia węzłów (pustych) o nazwach części animowanych przez widok; każdy węzeł ma początek
w przegubie, a przesunięcia względem rodzica są takie same jak grup w `ScrapMechView.build()`.
Dzieci węzła części to siatki `<część>__<materiał>` w układzie przegubu (lokalny transform = tożsamość),
więc widok wpina je wprost do swoich grup. Strona L = +X (lewa strona postaci patrzącej w +Z), R = -X.
Karabin (przedramię) leży wzdłuż -Y węzła `arm_*_gun`; pusty węzeł `arm_*_muzzle` to wylot lufy.

Materiały (po nazwie mapuje je widok): `armor` (płyty z teksturą mech_armor — siatki mają UV z rzutu
pudełkowego), `frame` (rama, siłowniki, węże), `accent` (ochra Kurogane), `glow` (bursztynowe światła,
pulsują z okiem), `hot` (żar luków, kominów i wylotów; addytywny, przezroczystość steruje widok).
Bez czerwieni, cyanu i magenty. Geometria własna, bez zewnętrznych zasobów.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build_assets as ba  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from scrapyard import (  # noqa: E402
    Geo, V, crumple, cyl, dent, loft, rx, ry, rz, tr, tube, rbeam,
)
from scrapyard import box as sbox  # noqa: E402

NAME = "enemy_scrap_mech"
ARMOR, FRAME, ACCENT, GLOW, HOT = "armor", "frame", "accent", "glow", "hot"
COLORS = {ARMOR: ("6b6e74", None), FRAME: ("3a3e46", None), ACCENT: ("b8862a", None),
          GLOW: ("ffb347", 4.0), HOT: ("ff9a2e", 2.0)}
BUDGET = 25000
UV_PER_M = 0.55

# Przeguby: (nazwa, rodzic, przesunięcie względem rodzica w metrach glTF) — jak grupy ScrapMechView.
HIP_Y = 2.05
JOINTS = [("hips", None, (0, HIP_Y, 0)), ("torso", "hips", (0, .25, 0)),
          ("hatch_belly", "torso", (0, .48, .78)), ("hatch_back", "torso", (0, 1.55, -1.25)),
          ("head", "torso", (0, 1.62, .25)), ("head_lamp", "head", (.38, .32, .25))]
for _side, _s in (("L", 1), ("R", -1)):
    JOINTS += [(f"leg_{_side}_thigh", "hips", (_s * .78, 0, 0)),
               (f"leg_{_side}_shin", f"leg_{_side}_thigh", (0, -.98, .05)),
               (f"leg_{_side}_foot", f"leg_{_side}_shin", (0, -.95, 0)),
               (f"arm_{_side}_upper", "torso", (_s * 1.22, 1.35, 0)),
               (f"arm_{_side}_gun", f"arm_{_side}_upper", (_s * .18, -.82, 0))]
MUZZLE_Y = -2.27


# --------------------------------------------------------------------------- bryły

def rrect(w, d, r, seg=3):
    """Prostokąt w x z z zaokrąglonymi narożnikami (CCW patrząc z góry)."""
    hw, hd = w / 2, d / 2
    r = max(1e-3, min(r, hw * .98, hd * .98))
    pts = []
    for cx, cz, a0 in ((hw - r, hd - r, 0), (-hw + r, hd - r, 90), (-hw + r, -hd + r, 180),
                       (hw - r, -hd + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


def shell(rings, mat, seg=3, bulge=0.0, back=0.0, smooth=False, x0=0.0):
    """Zaokrąglona płyta/skorupa: loft przekrojów (y, w, d, r[, dz[, dx]]); `bulge`/`back` wypukłość przodu/tyłu."""
    out = []
    for ring in rings:
        y, w, d, r = ring[:4]
        dz = ring[4] if len(ring) > 4 else 0.0
        dx = ring[5] if len(ring) > 5 else 0.0
        pts = []
        for x, z in rrect(w, d, r, seg):
            u = x / (w / 2)
            if z > 1e-6:
                z += bulge * (1 - u * u)
            elif z < -1e-6:
                z -= back * (1 - u * u)
            pts.append((x + dx + x0, y, z + dz))
        out.append(pts)
    return loft(out, mat, True, smooth)


def xshell(rings, mat, seg=3, bulge=0.0, smooth=False):
    """Skorupa wzdłuż osi X: przekroje (x, h, d, r[, dy[, dz]]) w płaszczyźnie y z; `bulge` wypukłość góry."""
    out = []
    for ring in rings:
        x, h, d, r = ring[:4]
        dy = ring[4] if len(ring) > 4 else 0.0
        dz = ring[5] if len(ring) > 5 else 0.0
        pts = []
        for y, z in rrect(h, d, r, seg):
            u = z / (d / 2)
            if y > 1e-6:
                y += bulge * (1 - u * u)
            pts.append((x, y + dy, z + dz))
        out.append(pts)
    return loft(out, mat, True, smooth)


def bolt(p, n, r=.026, h=.028, mat=FRAME):
    p, n = V(p), V(n).normalized()
    return cyl(p - n * .01, p + n * h, r, mat, 6)


def bolt_row(a, b, n, count, r=.026, mat=FRAME):
    a, b = V(a), V(b)
    g = Geo()
    for k in range(count):
        g.add(bolt(a.lerp(b, (k + .5) / count), n, r, mat=mat))
    return g


def bolt_ring(center, axis, radius, count, r=.024, mat=FRAME):
    c, ax = V(center), V(axis).normalized()
    u = ax.orthogonal().normalized()
    w = ax.cross(u).normalized()
    g = Geo()
    for k in range(count):
        a = k * math.tau / count
        g.add(bolt(c + (u * math.cos(a) + w * math.sin(a)) * radius, ax, r, mat=mat))
    return g


def piston(a, b, r, split=.55, sides=10):
    """Siłownik hydrauliczny: cylinder, dławnica w ochrze, tłoczysko, ucha z sworzniami na końcach."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    m = a.lerp(b, split)
    g = cyl(a + d * r * .6, m, r, FRAME, sides)
    g.add(cyl(m - d * .05, m + d * .025, r * 1.2, ACCENT, sides))
    g.add(cyl(a + d * (r * .6 + .02), a + d * (r * .6 + .06), r * 1.12, FRAME, sides))
    g.add(cyl(m, b - d * r * .6, r * .46, ARMOR, sides - 2, smooth=True))
    side = d.cross(V((0, 1, 0)))
    if side.length < .1:
        side = V((1, 0, 0))
    side.normalize()
    for p in (a, b):
        g.add(cyl(p - side * r * 1.15, p + side * r * 1.15, r * .75, FRAME, 8))
    return g


def finned(a, b, r, fins, fin_r, mat=FRAME, sides=12):
    a, b = V(a), V(b)
    d = (b - a).normalized()
    g = cyl(a, b, r, mat, sides)
    for k in range(fins):
        p = a.lerp(b, (k + .5) / fins)
        g.add(cyl(p - d * .018, p + d * .018, fin_r, mat, sides))
    return g


def weathered(g, seed, amp=.014, dents=()):
    g.deform(crumple(2.3, amp, seed))
    for c, rad, depth in dents:
        g.deform(dent(c, rad, depth))
    return g


# --------------------------------------------------------------------------- części (układ przegubu)

def part_hips():
    g = shell([(-.3, 1.1, .78, .2), (-.06, 1.3, .9, .26), (.16, 1.2, .84, .24)], FRAME)
    g.add(cyl((0, .08, 0), (0, .2, 0), .44, FRAME, 16))
    g.add(cyl((0, .16, 0), (0, .24, 0), .5, ACCENT, 18))
    g.add(cyl((-1.13, 0, 0), (1.13, 0, 0), .12, FRAME, 10))
    # Ochraniacz krocza i płyta tylna (lekko wysunięte dołem).
    cod = shell([(-.58, .46, .18, .07), (-.32, .66, .24, .1), (0, .74, .26, .11), (.14, .62, .2, .08)],
                ARMOR, bulge=.05)
    g.add(weathered(cod, 3).xf(tr(0, -.02, .5) @ rx(-10)))
    g.add(shell([(-.42, .16, .06, .02, .02), (-.05, .16, .06, .02, .02)], ACCENT).xf(tr(0, 0, .66) @ rx(-10)))
    rear = shell([(-.5, .7, .18, .07), (.1, .86, .22, .09)], ARMOR, back=.04)
    g.add(weathered(rear, 4).xf(tr(0, 0, -.5) @ rx(10)))
    for s in (-1, 1):
        skirt = xshell([(-.04, .62, .78, .1, -.12), (.04, .62, .78, .1, -.12)], ARMOR)
        g.add(weathered(skirt, 5 + s).xf(tr(s * 1.15, 0, 0) @ rz(s * 9)))
        g.add(xshell([(-.045, .08, .8, .03, .17), (.045, .08, .8, .03, .17)], ACCENT).xf(
            tr(s * 1.15, 0, 0) @ rz(s * 9)))
        g.add(bolt_row((s * 1.2, .08, -.3), (s * 1.2, .08, .3), (s, 0, 0), 3))
        g.add(cyl((s * .95, 0, 0), (s * 1.12, 0, 0), .19, FRAME, 12))
    g.add(bolt_ring((0, .24, 0), (0, 1, 0), .46, 10))
    return g


def part_thigh(s, seed):
    g = cyl((-.2, 0, 0), (.2, 0, 0), .3, ACCENT, 16)
    for x in (-.2, .2):
        g.add(cyl((x, 0, 0), (x * 1.3, 0, 0), .21, FRAME, 12))
    g.add(bolt_ring((s * .26, 0, 0), (s, 0, 0), .14, 6))
    arm = shell([(-.14, .5, .6, .16, .02), (-.42, .58, .68, .2, .05), (-.72, .54, .62, .18, .04),
                 (-.9, .42, .46, .13, .02)], ARMOR, bulge=.05)
    g.add(weathered(arm, seed, dents=[((s * .1, -.5, .42), .16, .04)]))
    g.add(shell([(-.22, .05, .44, .02, .04, s * .3), (-.76, .05, .38, .02, .03, s * .285)], ACCENT))
    g.add(piston((0, -.12, -.38), (0, -.86, -.3), .065))
    g.add(tube([(-s * .16, -.12, .32), (-s * .27, -.45, .4), (-s * .2, -.82, .3)], .03, FRAME, 6))
    g.add(bolt_row((-.15, -.3, .41), (.15, -.3, .41), (0, 0, 1), 3))
    for x in (-.31, .31):
        g.add(sbox((.06, .34, .36), (x, -.92, .05), FRAME, bevel=.015))
    return g


def part_shin(s, seed):
    g = cyl((-.29, 0, 0), (.29, 0, 0), .2, FRAME, 14)
    for x in (-1, 1):
        g.add(cyl((x * .33, 0, 0), (x * .38, 0, 0), .11, ACCENT, 8))
    cap = shell([(-.12, .42, .16, .06, .3), (.05, .48, .2, .07, .32), (.22, .38, .14, .05, .27)], ACCENT,
                bulge=.04)
    g.add(weathered(cap, seed + 7, .008))
    g.add(sbox((.26, .045, .03), (0, .08, .458), GLOW))
    arm = shell([(-.15, .5, .6, .16, -.02), (-.45, .56, .66, .18, -.03), (-.75, .46, .54, .15, 0),
                 (-.86, .38, .44, .12, 0)], ARMOR, bulge=.06, back=.08)
    g.add(weathered(arm, seed + 1, dents=[((-s * .12, -.35, .38), .14, .035)]))
    g.add(shell([(-.22, .16, .05, .02, .355), (-.72, .13, .05, .02, .31)], ACCENT))
    for x in (-1, 1):
        g.add(piston((x * .3, -.12, -.14), (x * .27, -.8, -.06), .05))
    for k in range(4):
        g.add(sbox((.36, .045, .05), (0, -.26 - k * .13, -.42 + k * .02), FRAME))
    for x in (-.24, .24):
        g.add(sbox((.07, .26, .3), (x, -.86, 0), FRAME, bevel=.015))
    g.add(bolt_row((-.2, -.12, .37), (.2, -.12, .37), (0, 0, 1), 4))
    return g


def part_foot(seed):
    g = cyl((-.2, 0, 0), (.2, 0, 0), .16, FRAME, 12)
    g.add(shell([(-.135, .84, 1.08, .24, .04), (-.08, .86, 1.1, .25, .04)], FRAME))
    body = shell([(-.08, .8, 1.02, .24, .04), (.04, .78, 1.0, .24, .03), (.12, .58, .74, .2, -.02),
                  (.18, .4, .48, .14, -.04)], ARMOR, bulge=.07)
    g.add(weathered(body, seed, .012))
    for x in (-.27, 0, .27):
        toe = shell([(-.135, .22, .42, .07), (-.04, .23, .44, .08), (.05, .17, .32, .06, -.04)], ARMOR,
                    bulge=.04)
        g.add(weathered(toe, seed + int(x * 10), .008).at(x, 0, .78))
        g.add(cyl((x - .1, -.05, .58), (x + .1, -.05, .58), .06, FRAME, 8))
        g.add(sbox((.2, .05, .26), (x, -.115, .8), FRAME))
    g.add(shell([(-.135, .5, .3, .08, -.6), (-.04, .46, .26, .07, -.6), (.04, .3, .16, .05, -.56)], FRAME))
    g.add(shell([(.12, .5, .3, .1, .26), (.22, .4, .22, .08, .22)], ACCENT, bulge=.03))
    g.add(bolt_row((-.3, .05, .55), (.3, .05, .55), (0, .5, 1), 4))
    return g


def part_torso(seed):
    g = cyl((0, -.15, 0), (0, .14, 0), .45, FRAME, 18)
    g.add(cyl((0, -.06, 0), (0, .02, 0), .5, ACCENT, 18))
    g.add(shell([(.05, 1.25, .95, .26), (.45, 1.45, 1.05, .3, -.05)], FRAME))
    hull = shell([(.4, 1.6, 1.15, .3, -.06), (.7, 1.98, 1.42, .36, -.05), (1.0, 2.1, 1.54, .4, -.05),
                  (1.3, 2.1, 1.54, .4, -.04), (1.47, 1.86, 1.3, .34, -.07)], ARMOR, seg=4, bulge=.04)
    g.add(weathered(hull, seed, .018, dents=[((-.85, 1.1, .5), .3, .05), ((.95, .8, -.4), .25, .04)]))
    # Luk robotów na brzuchu: wnęka z żarem za klapą.
    g.add(sbox((.98, .54, .24), (0, .72, .62), FRAME, bevel=.03))
    g.add(sbox((.8, .4, .012), (0, .72, .746), HOT))
    for s in (-1, 1):
        g.add(sbox((.06, .5, .06), (s * .46, .72, .74), ACCENT))
    # Płyty piersiowe z bursztynowymi szczelinami chłodzenia i grzbietem w ochrze.
    for s in (-1, 1):
        pec = shell([(1.0, .82, .18, .06, .78), (1.25, .86, .2, .07, .8), (1.46, .76, .16, .06, .7)], ARMOR,
                    bulge=.02, x0=s * .47)
        g.add(weathered(pec, seed + 3 + s, .01))
        for x in (.26, .68):
            g.add(sbox((.06, .26, .03), (s * x, 1.22, .905), GLOW))
        g.add(bolt_row((s * .14, 1.42, .82), (s * .8, 1.42, .82), (0, .3, 1), 4))
    g.add(sbox((.14, .52, .14), (0, 1.22, .86), ACCENT, bevel=.025))
    # Garby barków osłaniające kabinę i gniazda ramion.
    for s in (-1, 1):
        hump = shell([(1.2, .5, .9, .18, -.06), (1.55, .48, .84, .18, -.08), (1.74, .34, .62, .14, -.12)],
                     ARMOR, bulge=.03, back=.03, x0=s * .8)
        g.add(weathered(hump, seed + 9 + s, .012))
        g.add(shell([(1.5, .5, .86, .18, -.08), (1.56, .5, .86, .18, -.08)], ACCENT, x0=s * .81))
        g.add(cyl((s * .9, 1.35, 0), (s * 1.24, 1.35, 0), .27, FRAME, 14))
        g.add(cyl((s * 1.02, 1.35, 0), (s * 1.12, 1.35, 0), .31, ACCENT, 14))
        g.add(tube([(s * .45, .12, -.5), (s * .66, .5, -.78), (s * .62, .95, -.86), (s * .56, 1.42, -.72)],
                   .042, FRAME, 6))
        g.add(tube([(s * .62, .2, .5), (s * .92, .55, .55), (s * 1.0, 1.0, .35)], .035, FRAME, 6))
    g.add(cyl((0, 1.36, .25), (0, 1.5, .25), .42, FRAME, 16))
    # Boczne płyty kadłuba z pasem ochry, kratką wentylacji i nitami.
    for s in (-1, 1):
        flank = xshell([(-.035, .52, .86, .1, .86, -.06), (.035, .52, .86, .1, .86, -.06)], ARMOR, bulge=.02)
        g.add(weathered(flank, seed + 30 + s, .01).at(s * 1.075, 0, 0))
        g.add(xshell([(-.02, .07, .88, .03, .55, -.06), (.02, .07, .88, .03, .55, -.06)], ACCENT).at(s * 1.11, 0, 0))
        for k in range(3):
            g.add(sbox((.03, .035, .3), (s * 1.115, .8 + k * .08, -.2), FRAME))
        g.add(sbox((.03, .05, .12), (s * 1.115, .98, .2), GLOW))
        g.add(bolt_row((s * 1.11, 1.08, -.4), (s * 1.11, 1.08, .3), (s, 0, 0), 4))
    # Plecy: reaktor z żebrami chłodnicy, ul dronów (klapa = hatch_back), kominy.
    g.add(sbox((1.3, .8, .36), (0, .95, -.8), FRAME, bevel=.05))
    for k in range(5):
        g.add(sbox((1.12, .045, .07), (0, .66 + k * .14, -.99), FRAME))
    pod = shell([(1.4, .98, .62, .12, -.9), (1.6, 1.02, .64, .14, -.9), (2.36, 1.0, .62, .14, -.9),
                 (2.5, .86, .5, .1, -.88)], FRAME)
    g.add(pod)
    g.add(sbox((.8, .8, .012), (0, 2.0, -1.217), HOT))
    for s in (-1, 1):
        side = xshell([(-.035, .9, .58, .06, 1.98, -.9), (.035, .9, .58, .06, 1.98, -.9)], ARMOR)
        g.add(weathered(side, seed + 20 + s, .01).at(s * .53, 0, 0))
        g.add(bolt_row((s * .57, 1.7, -.65), (s * .57, 1.7, -1.15), (s, 0, 0), 3))
        g.add(bolt_row((s * .57, 2.3, -.65), (s * .57, 2.3, -1.15), (s, 0, 0), 3))
        a, b = V((s * .74, 1.2, -.86)), V((s * .79, 2.6, -.94))
        g.add(cyl(a, b, .12, FRAME, 12, r2=.11))
        g.add(cyl(b - V((0, .1, 0)), b + V((0, .03, 0)), .15, FRAME, 12))
        g.add(cyl(b - V((0, .02, 0)), b + V((0, .035, 0)), .1, HOT, 10))
        for y in (1.75, 2.2):
            g.add(cyl(a.lerp(b, (y - 1.2) / 1.4) - V((0, .03, 0)), a.lerp(b, (y - 1.2) / 1.4) + V((0, .03, 0)),
                      .145, ACCENT, 12))
            g.add(sbox((.18, .06, .1), (s * .63, y, -.9), FRAME))
    g.add(sbox((.7, .06, .5), (0, 2.53, -.9), ACCENT, bevel=.02))
    g.add(cyl((.36, 2.5, -.68), (.36, 2.6, -.68), .07, FRAME, 8))
    g.add(cyl((.36, 2.6, -.68), (.36, 2.68, -.68), .055, GLOW, 8, r2=.04))
    for y in (1.75, 2.15):
        g.add(rbeam([(-.44, y, -1.222), (-.3, y + .12, -1.222)], .05, .01, ACCENT, side=(0, 0, 1)))
    for x in (-.25, 0, .25):
        g.add(sbox((.12, .04, .42), (x, 2.57, -.9), FRAME))
    # Maszt łączności z talerzem na lewym garbie (−X) i lampy obrysowe.
    g.add(cyl((-.85, 1.7, -.32), (-.92, 2.35, -.38), .03, FRAME, 6))
    dish = shell([(0, .1, .1, .05), (.06, .5, .5, .25), (.1, .56, .56, .28)], ARMOR, seg=3)
    g.add(dish.xf(tr(-.92, 2.33, -.38) @ rx(-35) @ rz(20)))
    for s in (-1, 1):
        g.add(sbox((.1, .06, .06), (s * 1.0, 1.62, .32), GLOW))
    return g


def part_belly_hatch():
    g = shell([(0, .84, .08, .03, .04), (.45, .84, .08, .03, .04)], ARMOR, bulge=.015)
    g = weathered(g, 41, .006)
    g.add(cyl((-.4, 0, .04), (.4, 0, .04), .05, FRAME, 8))
    for x in (-.24, 0, .24):
        g.add(rbeam([(x - .08, .12, .1), (x, .26, .1), (x + .08, .12, .1)], .045, .02, ACCENT, side=(0, 0, 1)))
    g.add(sbox((.3, .05, .05), (0, .38, .12), FRAME))
    g.add(bolt_row((-.36, .42, .09), (.36, .42, .09), (0, 0, 1), 5))
    return g


def part_back_hatch():
    g = shell([(0, .94, .08, .03, -.04), (.9, .94, .08, .03, -.04)], ARMOR, back=.02)
    g = weathered(g, 43, .008, dents=[((.2, .6, -.1), .15, .03)])
    g.add(cyl((-.45, 0, -.04), (.45, 0, -.04), .055, FRAME, 8))
    for k in range(4):
        g.add(sbox((.7, .04, .04), (0, .22 + k * .15, -.11), FRAME))
    for s in (-1, 1):
        g.add(sbox((.08, .8, .03), (s * .4, .45, -.1), ACCENT))
    g.add(bolt_row((-.4, .86, -.09), (.4, .86, -.09), (0, 0, -1), 5))
    return g


def rrect_front(w, d, r, x):
    hw, hd = w / 2, d / 2
    ax = abs(x)
    if ax <= hw - r:
        return hd
    return hd - r + math.sqrt(max(0.0, r * r - (ax - (hw - r)) ** 2))


def part_head(seed):
    g = cyl((0, -.36, 0), (0, -.12, 0), .3, FRAME, 14)
    dome_rings = [(-.26, .92, .84, .32, -.02), (-.05, 1.0, .9, .36, 0), (.2, .94, .84, .36, -.02),
                  (.34, .74, .66, .3, -.05), (.43, .44, .4, .19, -.08), (.47, .16, .14, .07, -.09)]
    dome = shell(dome_rings, ARMOR, seg=4, smooth=True)
    g.add(weathered(dome, seed, .01, dents=[((-.38, .25, .2), .14, .03)]))
    # Wizjer: wnęka w ramie i bursztynowy pas idący po łuku kopuły.
    xs = [-.34 + .68 * k / 8 for k in range(9)]
    front = [rrect_front(1.0, .9, .36, x) for x in xs]
    g.add(rbeam([(x, .0, f - .01) for x, f in zip(xs, front)], .2, .08, FRAME, side=(0, 1, 0)))
    g.add(rbeam([(x, .0, f + .025) for x, f in zip(xs[1:-1], front[1:-1])], .095, .04, GLOW, side=(0, 1, 0)))
    brow = shell([(.1, .82, .2, .08, .4), (.17, .74, .16, .06, .4)], FRAME, bulge=.04)
    g.add(brow)
    g.add(shell([(-.3, .56, .18, .06, .35), (-.14, .66, .2, .07, .4)], FRAME, bulge=.03))
    for x in (-.16, 0, .16):
        g.add(sbox((.06, .1, .04), (x, -.22, .52), FRAME))
    for s in (-1, 1):
        cheek = xshell([(-.03, .34, .5, .08, -.02, .12), (.03, .34, .5, .08, -.02, .12)], ACCENT)
        g.add(cheek.at(s * .5, 0, 0))
        g.add(bolt_row((s * .535, .05, -.05), (s * .535, .05, .3), (s, 0, 0), 2))
    g.add(cyl((0, .44, -.08), (0, .5, -.08), .17, FRAME, 12))
    g.add(bolt_ring((0, .5, -.08), (0, 1, 0), .12, 6))
    # Gniazdo reflektora (+X) i wygięta antena (−X).
    g.add(cyl((.38, .12, .22), (.38, .24, .24), .13, FRAME, 10))
    g.add(tube([(-.3, .3, -.25), (-.36, .7, -.3), (-.52, 1.0, -.38)], .02, FRAME, 4))
    g.add(sbox((.14, .1, .12), (-.3, .32, -.24), FRAME, bevel=.015))
    g.add(sbox((.04, .04, .04), (-.52, 1.0, -.38), GLOW))
    return g


def part_lamp():
    g = cyl((0, 0, -.16), (0, 0, .13), .12, FRAME, 12)
    g.add(cyl((0, 0, .1), (0, 0, .16), .14, ACCENT, 12))
    g.add(cyl((0, 0, .15), (0, 0, .165), .105, GLOW, 12))
    for k in range(3):
        z = -.13 + k * .055
        g.add(cyl((0, 0, z), (0, 0, z + .02), .145, FRAME, 12))
    for s in (-1, 1):
        g.add(sbox((.03, .16, .08), (s * .135, -.08, 0), FRAME))
    return g


def part_upper_arm(s, seed):
    g = cyl((-s * .1, 0, 0), (s * .34, 0, 0), .26, FRAME, 14)
    g.add(cyl((s * .05, 0, 0), (s * .14, 0, 0), .3, ACCENT, 14))
    pad = shell([(-.18, .7, .96, .26, 0), (.1, .82, 1.06, .32, 0), (.34, .76, 1.0, .3, -.02),
                 (.48, .56, .78, .24, -.04), (.55, .3, .46, .13, -.05)], ARMOR, seg=3, bulge=.04, back=.04,
                x0=s * .24, smooth=False)
    g.add(weathered(pad, seed, .014, dents=[((s * .55, .25, .3), .18, .045)]))
    g.add(shell([(.2, .86, 1.1, .33, 0), (.27, .86, 1.1, .33, 0)], ACCENT, x0=s * .24))
    g.add(sbox((.04, .07, .66), (s * .655, .05, 0), GLOW))
    g.add(bolt_row((s * .64, -.08, -.35), (s * .64, -.08, .35), (s, 0, 0), 4))
    strut = shell([(-.12, .42, .44, .12), (-.4, .38, .42, .12), (-.66, .34, .38, .1)], ARMOR, x0=s * .18)
    g.add(weathered(strut, seed + 2, .01))
    g.add(piston((s * .18, -.1, .26), (s * .18, -.7, .2), .05))
    g.add(tube([(s * .38, -.1, -.1), (s * .42, -.45, -.18), (s * .32, -.78, -.15)], .03, FRAME, 6))
    for x in (-.2, .2):
        g.add(sbox((.05, .24, .3), (s * .18 + x, -.76, 0), FRAME, bevel=.012))
    return g


def part_gun(s, seed):
    """Przedramię-karabin wzdłuż -Y; +Z = grzbiet (przy celowaniu w górze), bęben po stronie zewnętrznej."""
    g = cyl((-.18, 0, 0), (.18, 0, 0), .19, FRAME, 14)
    for x in (-1, 1):
        g.add(cyl((x * .18, 0, 0), (x * .23, 0, 0), .12, ACCENT, 10))
    rec = shell([(-.1, .44, .5, .12, .02), (-.35, .5, .56, .14, .03), (-.8, .48, .54, .14, .03),
                 (-1.05, .38, .42, .11, .02)], ARMOR, bulge=.04)
    g.add(weathered(rec, seed, .012, dents=[((-s * .25, -.6, .1), .14, .035)]))
    g.add(shell([(-.3, .3, .06, .02, .34), (-.95, .26, .06, .02, .3)], ACCENT))
    g.add(sbox((.04, .6, .05), (s * .2, -.6, .33), GLOW))
    # Podajnik pod spodem i bęben amunicji z pasem.
    g.add(sbox((.28, .4, .22), (0, -.5, -.36), FRAME, bevel=.03))
    drum = cyl((s * .22, -.55, -.08), (s * .5, -.55, -.08), .3, FRAME, 16)
    drum.add(cyl((s * .49, -.55, -.08), (s * .53, -.55, -.08), .15, ACCENT, 10))
    drum.add(cyl((s * .3, -.55, -.08), (s * .36, -.55, -.08), .315, ACCENT, 16))
    drum.add(bolt_ring((s * .5, -.55, -.08), (s, 0, 0), .23, 6))
    g.add(drum)
    g.add(tube([(s * .3, -.3, -.2), (s * .2, -.22, -.3), (s * .08, -.3, -.34)], .06, FRAME, 6))
    # Chłodnica, lufa, kompensator i żar wylotu.
    g.add(finned((0, -1.0, 0), (0, -1.62, 0), .155, 6, .2))
    g.add(cyl((0, -1.6, 0), (0, -2.04, 0), .085, FRAME, 10))
    g.add(cyl((0, -1.0, -.2), (0, -1.7, -.2), .045, FRAME, 8))
    g.add(cyl((0, -1.7, -.2), (0, -1.74, -.2), .06, ACCENT, 8))
    g.add(sbox((.1, .5, .1), (0, -1.3, -.15), FRAME))
    brake = shell([(-2.04, .28, .28, .06), (-2.24, .28, .28, .06)], ACCENT)
    g.add(brake)
    for y in (-2.09, -2.17):
        for x in (-1, 1):
            g.add(sbox((.03, .04, .2), (x * .14, y, 0), FRAME))
    g.add(cyl((0, -2.245, 0), (0, -2.255, 0), .09, HOT, 10))
    g.add(sbox((.34, .06, .36), (0, -1.0, 0), FRAME, bevel=.015))
    return g


def builders():
    parts = {"hips": part_hips(), "torso": part_torso(11), "hatch_belly": part_belly_hatch(),
             "hatch_back": part_back_hatch(), "head": part_head(31), "head_lamp": part_lamp()}
    for side, s in (("L", 1), ("R", -1)):
        k = 0 if s > 0 else 50
        parts[f"leg_{side}_thigh"] = part_thigh(s, 61 + k)
        parts[f"leg_{side}_shin"] = part_shin(s, 63 + k)
        parts[f"leg_{side}_foot"] = part_foot(65 + k)
        parts[f"arm_{side}_upper"] = part_upper_arm(s, 67 + k)
        parts[f"arm_{side}_gun"] = part_gun(s, 69 + k)
    return parts


# --------------------------------------------------------------------------- wyjście

def palette():
    for key, (hex_color, emission) in COLORS.items():
        rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        linear = tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb)
        ba.PALETTE[key] = ((*linear, 1), emission)


def node(name, parent, offset):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = .1
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.location = ba._city_point(offset)
    return obj


def box_uv(me):
    """Rzut pudełkowy w metrach (UV_PER_M kafli na metr) — tekstura mech_armor bez szwów skali."""
    layer = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if ax == 2:
                u, v = co.x, co.y
            elif ax == 1:
                u, v = co.x, co.z
            else:
                u, v = co.y, co.z
            layer.data[li].uv = (u * UV_PER_M, v * UV_PER_M)


def emit_part(name, geo, parent):
    groups = {}
    for i in range(len(geo.f)):
        groups.setdefault(geo.m[i], []).append(i)
    for mat in sorted(groups):
        remap, verts, faces, smooth = {}, [], [], []
        for i in groups[mat]:
            idx = []
            for k in geo.f[i]:
                if k not in remap:
                    remap[k] = len(verts)
                    verts.append(ba._city_point(geo.v[k]))
                idx.append(remap[k])
            faces.append(idx)
            smooth.append(geo.s[i])
        me = bpy.data.meshes.new(f"{name}__{mat}")
        me.from_pydata(verts, [], faces)
        me.validate(clean_customdata=False)
        for poly, flag in zip(me.polygons, smooth):
            poly.use_smooth = flag
        box_uv(me)
        obj = bpy.data.objects.new(f"{name}__{mat}", me)
        bpy.context.scene.collection.objects.link(obj)
        obj.data.materials.append(ba.material(mat))
        obj.parent = parent
        obj.matrix_parent_inverse = Matrix.Identity(4)


def build():
    palette()
    root = node(NAME, None, (0, 0, 0))
    nodes = {}
    for name, parent, offset in JOINTS:
        nodes[name] = node(name, nodes[parent] if parent else root, offset)
    for side in ("L", "R"):
        node(f"arm_{side}_muzzle", nodes[f"arm_{side}_gun"], (0, MUZZLE_Y, 0))
    parts = builders()
    tris = 0
    for name, geo in parts.items():
        tris += geo.tris()
        emit_part(name, geo, nodes[name])
    return root, nodes, tris, {k: v.tris() for k, v in parts.items()}


POSES = {
    "rest": {},
    "aim": {"arm_L_upper": (-1.4, 0), "arm_R_upper": (-1.4, 0), "arm_L_gun": (0, 0), "arm_R_gun": (0, 0),
            "hatch_back": (-1.6, 0), "hatch_belly": (1.3, 0)},
    "walk": {"leg_L_thigh": (-.42, 0), "leg_R_thigh": (.42, 0), "leg_L_shin": (.13, 0), "leg_R_shin": (.88, 0),
             "leg_L_foot": (.29, 0), "leg_R_foot": (-1.3, 0), "arm_L_upper": (-.13, 0), "arm_R_upper": (-.37, 0),
             "arm_L_gun": (-.35, 0), "arm_R_gun": (-.35, 0), "head_lamp": (.42, .4)},
}
REST = {"arm_L_upper": (-.25, 0), "arm_R_upper": (-.25, 0), "arm_L_gun": (-.35, 0), "arm_R_gun": (-.35, 0),
        "leg_L_shin": (.05, 0), "leg_R_shin": (.05, 0), "leg_L_foot": (-.05, 0), "leg_R_foot": (-.05, 0),
        "head_lamp": (.42, 0)}


def pose(nodes, values):
    for name, obj in nodes.items():
        x, y = values.get(name, REST.get(name, (0, 0)))
        obj.rotation_euler = (x, 0, y)
    bpy.context.view_layer.update()


def render(root, path, direction, size=760):
    scene = ba._preview_scene((size, size), (.62, .64, .68))
    scene.display.shading.cavity_type = "BOTH"
    bpy.context.view_layer.update()
    meshes = [o for o in root.children_recursive if o.type == "MESH"]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    center = (lo + hi) / 2
    radius = max((hi - lo).length / 2, .1)
    cam = ba._preview_camera(scene, center, ba._city_point(direction), radius * 2.5, 50)
    cam.data.clip_end = 2000
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-preview", action="store_true")
    parser.add_argument("--views", type=Path, help="dodatkowe ujęcia (bok, tył, pozy) do przeglądu")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    ba.reset_scene()
    root, nodes, tris, per_part = build()
    if tris > BUDGET:
        raise ValueError(f"{NAME}: {tris} > {BUDGET} tri")
    out = Path(ba.OUT_DIR) / (NAME + ".glb")
    ba.export_glb(root, str(out), animations=False)
    pts = [o.matrix_world @ v.co for o in root.children_recursive if o.type == "MESH" for v in o.data.vertices]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    info = {"triangles": tris, "parts": per_part,
            "size_gltf": [round(hi[0] - lo[0], 3), round(hi[2] - lo[2], 3), round(hi[1] - lo[1], 3)],
            "min_y": round(lo[2], 3)}
    print("MECH_METRICS " + json.dumps(info), flush=True)
    previews = Path(ba.PREVIEW_DIR)
    if not args.no_preview:
        pose(nodes, POSES["rest"])
        render(root, previews / (NAME + ".png"), (.85, .45, 1.0))
    if args.views:
        args.views.mkdir(parents=True, exist_ok=True)
        shots = [("rest", "front", (0, .15, 1.0)), ("rest", "side", (1.0, .15, .02)),
                 ("rest", "back", (-.7, .35, -1.0)), ("rest", "top", (.3, 1.0, .6)),
                 ("aim", "aim", (.9, .3, 1.0)), ("aim", "aim-back", (-.8, .5, -1.0)),
                 ("walk", "walk", (1.0, .2, .5))]
        for pose_name, view, d in shots:
            pose(nodes, POSES[pose_name])
            render(root, args.views / f"{NAME}-{view}.png", d)


if __name__ == "__main__":
    main()
