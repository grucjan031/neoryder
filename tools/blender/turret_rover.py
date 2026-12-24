"""Wiezyczki jezdne: podwozie na czterech kolach pod glowica strzelajaca i laserowa.

Wezly dla widokow (`src/enemies/roverChassis.ts`, `turretView.ts`, `machineViews.ts`):
- `undercarriage`: osie i wahacze, pochylane razem z podlozem;
- `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`: pivot w osi kola, obrot wokol X;
- `hull`: kadlub na zawieszeniu, pivot na wysokosci HULL_PIVOT;
- `turret_head`: glowica z pivotem w osi pionowej, jak w `enemy_turret`.
Wymiary zgodne z `body`, `muzzle`, `beam` i `drive` w src/data/enemies/{turret,laserTurret}.json.
"""

import math
from functools import partial

SHELL = "mat_helix_shell"
HULL_PIVOT = 0.3


def builders(api):
    return {
        "enemy_turret_rover": partial(build_turret_rover, api),
        "enemy_laser_rover": partial(build_laser_rover, api),
    }


def _wheel(api, root, name, x, y, radius, width, hub):
    """Opona z klockami bieznika i trojramienna piasta, zeby obrot byl widoczny."""
    wheel = api.node(name, root, (x, y, radius), size=0.08)
    outer = math.copysign(1, x)
    tyre = [
        api.bm_prism(width * 0.72, radius * 0.93, radius * 0.93, sides=14, axis="X", top_at_origin=False),
        api.bm_prism(width, radius * 0.8, radius * 0.8, sides=14, axis="X", top_at_origin=False),
    ]
    lugs = 9
    for i in range(lugs):
        a = math.tau * i / lugs
        lug = api.bm_box(width * 0.86, radius * 0.26, radius * 0.16,
                         center=(0, 0, radius * 0.92), taper_top=(0.86, 0.7))
        _rotate_x(lug, a)
        tyre.append(lug)
    api.part("tyre", api.bm_merge(*tyre), api.DARK, wheel)
    hub_parts = [api.bm_prism(0.03, radius * 0.24, radius * 0.3, sides=8, axis="X", top_at_origin=False,
                              offset=(outer * width * 0.56, 0, 0))]
    for i in range(3):
        spoke = api.bm_box(0.022, radius * 0.24, radius * 0.6,
                           center=(outer * width * 0.52, 0, radius * 0.38), taper_top=(1, 1.5))
        _rotate_x(spoke, math.tau * i / 3)
        hub_parts.append(spoke)
    api.part("hub", api.bm_merge(*hub_parts), hub, wheel)


def _rotate_x(bm, angle):
    cos, sin = math.cos(angle), math.sin(angle)
    for v in bm.verts:
        y, z = v.co.y, v.co.z
        v.co.y, v.co.z = y * cos - z * sin, y * sin + z * cos


def _undercarriage(api, root, track, base, radius, width, hub):
    """Cztery wahacze z amortyzatorami i dwie osie; kola stoja na podlozu, kadlub nad nimi."""
    under = api.node("undercarriage", root, (0, 0, 0), size=0.1)
    parts = []
    for sy in (-1, 1):
        parts.append(api.bm_prism(track - width, 0.026, 0.026, sides=6, axis="X", top_at_origin=False,
                                  offset=(0, sy * base / 2, radius)))
        parts.append(api.bm_box(0.13, 0.13, 0.1, center=(0, sy * base / 2, radius), taper_top=(0.7, 0.7)))
        for sx in (-1, 1):
            x = sx * (track / 2 - width * 0.78)
            arm = api.bm_box(0.045, base * 0.42, 0.055, center=(x, sy * base * 0.3, radius + 0.035),
                             taper_top=(0.8, 0.8))
            parts.append(arm)
            parts.append(api.bm_prism(0.15, 0.03, 0.022, sides=8, top_at_origin=False,
                                      offset=(x, sy * base * 0.36, radius + 0.1)))
    parts.append(api.bm_box(0.07, base * 0.7, 0.05, center=(0, 0, radius)))
    api.part("axles", api.bm_merge(*parts), api.DARK, under)
    for name, sx, sy in (("wheel_FL", 1, 1), ("wheel_FR", -1, 1), ("wheel_RL", 1, -1), ("wheel_RR", -1, -1)):
        _wheel(api, root, name, sx * track / 2, sy * api.FWD * base / 2, radius, width, hub)
    return under


def _hull(api, root, armour):
    """Wanna, pancerz, blotniki, zderzak ze swiatlami i pakiet zasilania; wspolrzedne wzgledem ziemi."""
    f = api.FWD
    hull = api.node("hull", root, (0, 0, HULL_PIVOT), size=0.12)
    z0 = -HULL_PIVOT

    def add(name, bm, mat):
        for v in bm.verts:
            v.co.z += z0
        api.part(name, bm, mat, hull)

    add("tub", api.bm_merge(
        api.bm_box(0.4, 0.78, 0.13, center=(0, 0, 0.285), taper_top=(1.1, 1.0)),
        api.bm_box(0.46, 0.07, 0.09, center=(0, f * 0.435, 0.27), taper_top=(0.92, 0.8)),
        api.bm_box(0.05, 0.05, 0.07, center=(0, f * 0.475, 0.25)),
        # zaczep i oslona z tylu
        api.bm_box(0.34, 0.05, 0.12, center=(0, -f * 0.41, 0.28)),
    ), api.DARK)
    add("deck", api.bm_merge(
        api.bm_box(0.48, 0.5, 0.12, center=(0, -f * 0.03, 0.4), taper_top=(0.78, 0.82), bevel=0.012),
        # skosna plyta czolowa
        _wedge(api, 0.44, f * 0.22, f * 0.43, 0.34, 0.455),
    ), armour)
    fenders = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            y = sy * 0.3
            fenders.append(api.bm_box(0.17, 0.2, 0.024, center=(sx * 0.325, y, 0.375)))
            for end in (-1, 1):
                flap = api.bm_box(0.17, 0.1, 0.024, center=(0, 0, 0))
                _tilt(flap, end * 0.62)
                for v in flap.verts:
                    v.co.x += sx * 0.325
                    v.co.y += y + end * 0.135
                    v.co.z += 0.347
                fenders.append(flap)
    add("fenders", api.bm_merge(*fenders), armour)
    # listwy progowe miedzy kolami
    add("sills", api.bm_merge(*[
        api.bm_box(0.05, 0.24, 0.1, center=(sx * 0.27, 0, 0.29), taper_top=(1.0, 0.8)) for sx in (-1, 1)
    ]), api.DARK)
    lights = [api.bm_box(0.11, 0.016, 0.026, center=(sx * 0.13, f * 0.474, 0.29)) for sx in (-1, 1)]
    lights += [api.bm_box(0.012, 0.18, 0.018, center=(sx * 0.299, 0, 0.3)) for sx in (-1, 1)]
    lights.append(api.bm_box(0.2, 0.014, 0.018, center=(0, -f * 0.44, 0.31)))
    add("running_lights", api.bm_merge(*lights), api.GLOW)
    pack = [api.bm_box(0.32, 0.13, 0.17, center=(0, -f * 0.315, 0.485), taper_top=(0.9, 0.8), bevel=0.01)]
    pack += [api.bm_box(0.27, 0.02, 0.13, center=(0, -f * (0.39 + i * 0.03), 0.47)) for i in range(2)]
    pack.append(api.bm_prism(0.34, 0.005, 0.009, sides=5, top_at_origin=False, offset=(0.12, -f * 0.33, 0.72)))
    pack.append(api.bm_box(0.022, 0.022, 0.03, center=(0.12, -f * 0.33, 0.89)))
    add("power_pack", api.bm_merge(*pack), api.DARK)
    add("ring", api.bm_prism(0.06, 0.2, 0.23, sides=12, top_at_origin=False, offset=(0, 0, 0.475)), api.DARK)
    return hull, add


def _tilt(bm, angle):
    cos, sin = math.cos(angle), math.sin(angle)
    for v in bm.verts:
        y, z = v.co.y, v.co.z
        v.co.y, v.co.z = y * cos + z * sin, -y * sin + z * cos


def _wedge(api, width, y_top, y_nose, z_low, z_high):
    """Klin pancerza czolowego: wysoki przy wiezy, niski przy zderzaku."""
    depth = abs(y_nose - y_top)
    bm = api.bm_box(width, depth, z_high - z_low, center=(0, (y_top + y_nose) / 2, (z_low + z_high) / 2))
    nose = math.copysign(1, y_nose - y_top)
    middle = (y_top + y_nose) / 2
    for v in bm.verts:
        if (v.co.y - middle) * nose > 0 and v.co.z > (z_low + z_high) / 2:
            v.co.z = z_low + 0.03
            v.co.x *= 0.9
    return bm


def build_turret_rover(api):
    root = api.empty("enemy_turret_rover", size=0.4)
    _undercarriage(api, root, 0.66, 0.6, 0.17, 0.13, api.RED)
    _, add = _hull(api, root, api.RED)
    hr, my = api.TURRET_HR, api.TURRET_MUZZLE_Y
    top = my - hr * 0.62
    low = 0.5
    add("mast", api.bm_merge(
        api.bm_prism(top - low, 0.125, 0.17, sides=8, top_at_origin=False, offset=(0, 0, (top + low) / 2), rot_deg=22.5),
        # pancerne policzki masztu wypelniaja sylwetke trafianego korpusu
        api.bm_box(0.09, 0.3, 0.27, center=(0.2, 0, 0.63), taper_top=(0.8, 0.72), bevel=0.012),
    ), api.RED)
    add("mast_light", api.bm_prism(0.03, 0.15, 0.152, sides=8, top_at_origin=False, offset=(0, 0, 0.8), rot_deg=22.5),
        api.GLOW)
    feed = [
        # beben amunicyjny po lewej i tasma do glowicy
        api.bm_prism(0.15, 0.13, 0.13, sides=12, axis="X", top_at_origin=False, offset=(-0.23, 0, 0.62)),
        api.bm_box(0.06, 0.09, 0.26, center=(-0.2, 0, 0.82), taper_top=(0.8, 0.8)),
        api.bm_prism(hr * 0.3, 0.2, 0.25, sides=8, top_at_origin=False, offset=(0, 0, top - hr * 0.02), rot_deg=22.5),
    ]
    for sx in (-1, 1):
        feed.append(api._turret_piston(90 + sx * 28, 0.24, 0.5, 0.15, 0.88, 0.02))
        feed.append(api._turret_piston(90 + sx * 28, 0.25, 0.5, 0.2, 0.68, 0.032))
    add("feed", api.bm_merge(*feed), api.DARK)
    add("drum_cap", api.bm_prism(0.02, 0.085, 0.095, sides=12, axis="X", top_at_origin=False, offset=(-0.312, 0, 0.62)),
        api.RED)
    api.turret_head(root)
    return root


def build_laser_rover(api):
    root = api.empty("enemy_laser_rover", size=0.4)
    f = api.FWD
    _undercarriage(api, root, 0.68, 0.62, 0.18, 0.14, SHELL)
    _, add = _hull(api, root, SHELL)
    height = 1.15
    ribs = [api.bm_prism(0.34, 0.12, 0.17, sides=10, top_at_origin=False, offset=(0, 0, 0.67))]
    ribs += [api.bm_prism(0.022, 0.19 - i * 0.012, 0.19 - i * 0.012, sides=10, top_at_origin=False,
                          offset=(0, 0, 0.56 + i * 0.065)) for i in range(4)]
    for sx in (-1, 1):
        # kondensatory wiazki po bokach
        ribs.append(api.bm_prism(0.3, 0.07, 0.075, sides=10, top_at_origin=False, offset=(sx * 0.24, 0, 0.64)))
        ribs.append(api.bm_box(0.12, 0.05, 0.04, center=(sx * 0.16, 0, 0.72)))
        # przewody do glowicy
        ribs.append(api._turret_piston(90 + sx * 90 + 40, 0.22, 0.78, 0.12, 0.95, 0.018))
    add("cooling", api.bm_merge(*ribs), api.DARK)
    add("caps", api.bm_merge(*[
        api.bm_prism(0.05, 0.05, 0.08, sides=10, top_at_origin=False, offset=(sx * 0.24, 0, 0.815)) for sx in (-1, 1)
    ]), SHELL)
    add("charge", api.bm_merge(*[
        api.bm_prism(0.025, 0.078, 0.078, sides=10, top_at_origin=False, offset=(sx * 0.24, 0, 0.6 + k * 0.1))
        for sx in (-1, 1) for k in range(2)
    ]), api.GLOW)
    head = api.node("turret_head", root, (0, 0, 0), size=0.2)
    api.part("dome", api.bm_merge(
        api.bm_ico(0.37, center=(0, -f * 0.03, height), subdiv=2, scale=(1, 1, 0.86)),
        *[api.bm_box(0.1, 0.36, 0.24, center=(sx * 0.37, -f * 0.03, height), taper_top=(0.7, 0.76), bevel=0.014)
          for sx in (-1, 1)],
    ), SHELL, head)
    housing = [
        api.bm_prism(0.16, 0.31, 0.27, sides=16, axis="Y", top_at_origin=False, offset=(0, f * 0.27, height)),
        api.bm_prism(0.05, 0.385, 0.385, sides=18, top_at_origin=False, offset=(0, -f * 0.03, height - 0.12)),
        api.bm_prism(0.12, 0.2, 0.14, sides=10, top_at_origin=False, offset=(0, 0, height - 0.32)),
        api.bm_box(0.12, 0.2, 0.06, center=(0, -f * 0.05, height + 0.32), taper_top=(0.7, 0.7)),
    ]
    housing += [api.bm_box(0.34 - i * 0.05, 0.025, 0.3 - i * 0.05, center=(0, -f * (0.36 + i * 0.05), height))
                for i in range(3)]
    api.part("housing", api.bm_merge(*housing), api.DARK, head)
    api.part("status", api.bm_merge(*[
        api.bm_box(0.014, 0.2, 0.026, center=(sx * 0.425, -f * 0.03, height + 0.03)) for sx in (-1, 1)
    ]), api.GLOW, head)
    api.node("muzzle", head, (0, f * 0.36, height))
    return root
