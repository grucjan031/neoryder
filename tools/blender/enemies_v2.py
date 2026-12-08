"""Modele wrogow v2: osobne sylwetki dla wrogow, ktorzy dzielili model z inna rola.

Humanoidy (Lowca, Rozstrojony, Dyrektor i Dowodca Orbis, Szef ochrony) to ten sam manekin CC0, szkielet
i klipy co Szturmowiec / Snajper / Egzekutor (`build_enemy_cc0`), ale z wlasnym zestawem plyt.
Haker to osobny kadlub bez szkieletu (spodek z talerzem nadajnika), jak `enemy_drone`.

Kolory: emisja wrogow zostaje czerwona; akcenty frakcji to bursztyn, biel i zielen (bez cyanu i magenty).
Modul dostaje `api` (modul build_assets), tak jak weapons_v2.
"""

import math
from functools import partial

import bmesh
from mathutils import Vector

# archetyp -> rola bazowa (klipy, skala, uzbrojenie, kalibracja chwytu w `_finish_enemy`)
ROLE = {
    "hunter": "trooper",
    "rozstrojony": "trooper",
    "orbis_director": "sniper",
    "orbis_lead": "sniper",
    "security_chief": "executor",
}
MODELS = tuple(f"enemy_{name}" for name in (*ROLE, "hacker"))
SHELL = "mat_helix_shell"  # biel (motyw `helixShell`), tu jako biel korporacyjna / ochrony
AMBER = "mat_neon_amber"
GREEN = "mat_neon_green"
HEAD, CHEST, BELLY, HIPS = "DEF-head", "DEF-spine.003", "DEF-spine.001", "DEF-hips"


def builders(api):
    out = {f"enemy_{name}": partial(api.build_enemy_cc0, name) for name in ROLE}
    out["enemy_hacker"] = partial(build_hacker, api)
    return out


def _palette(api):
    api.PALETTE.setdefault(AMBER, ((1.0, 0.68, 0.1, 1), 3.0))
    api.PALETTE.setdefault(GREEN, ((0.43, 1.0, 0.29, 1), 3.0))


def _panel(thickness, points):
    """Plaska plyta: wypukly wielokat (x, z) wyciagniety wzdluz Y."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -thickness / 2, z)) for x, z in points]
    back = [bm.verts.new((x, thickness / 2, z)) for x, z in points]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(len(points)):
        j = (i + 1) % len(points)
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _rod(api, length, radius, sides=6):
    """Pret od poczatku ukladu w gore (+Z)."""
    return api.bm_prism(length, radius, radius, sides=sides, top_at_origin=False, offset=(0, 0, length / 2))


def _cut(bm, test):
    faces = [f for f in bm.faces if test(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=faces, context="FACES")
    return bm


def dress(api, archetype, plate, piece, at):
    """Zaklada plyty wroga `archetype` na manekina (wolane z `build_enemy_cc0`)."""
    _palette(api)
    {
        "hunter": _hunter,
        "rozstrojony": _rozstrojony,
        "orbis_director": _orbis_director,
        "orbis_lead": _orbis_lead,
        "security_chief": _security_chief,
    }[archetype](api, plate, piece, at)


def _common_core(api, plate, piece, chest_w, with_belt=True):
    api_ = api
    piece("collar", "DEF-neck", api_.bm_prism(.09, .07, .085, sides=8), api_.DARK, (0, .01, .06))
    plate("abdomen_plate", BELLY, (.24, .07, .14), (0, -.12, .04), mat=api_.DARK, bevel=.01)
    if with_belt:
        piece("belt", HIPS, api_.bm_prism(.07, .16, .16, sides=8), api_.DARK, (0, -.03, .12))
        plate("belt_buckle", HIPS, (.07, .02, .045), (0, -.2, .085), True, 0)


# --------------------------------------------------------------------------- Lowca

def _hunter(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Waska, wydluzona glowa z dziobem i wąskim wizjerem; antenka-tracker wygieta do tylu.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.1, .155, .14)), RED, (0, .0, .10))
    plate("visor", HEAD, (.14, .03, .02), (0, -.148, .115), True, .005)
    piece("beak", HEAD, api._enemy_spike(.15, .075), RED, (0, -.1, .06), (96, 0, 0))
    plate("jaw_guard", HEAD, (.12, .05, .06), (0, -.09, .035), mat=DARK, bevel=.01, taper=(1.2, 1.0))
    piece("antenna", HEAD, api.bm_box(.024, .024, .44, center=(0, 0, .22)), DARK, (.07, .07, .18), (-24, 0, 10))
    tip = Vector((0, 0, .44))
    tip = api._enemy_rot(-24, 0, 10).to_3x3() @ tip
    piece("antenna_tip", HEAD, api.bm_box(.065, .065, .065), GLOW, (.07 + tip.x, .07 + tip.y, .18 + tip.z))
    _common_core(api, plate, piece, .25)
    # Waski korpus: pionowy pas swiatla zamiast grubego napiersnika.
    plate("chest_plate", CHEST, (.24, .08, .27), (0, -.1, -.03), bevel=.02, taper=(1.12, 1.0))
    plate("chest_light", CHEST, (.02, .012, .2), (0, -.145, -.02), True, 0)
    plate("back_plate", CHEST, (.22, .05, .26), (0, .11, -.03), bevel=.015)
    # Dlugi plaszcz: plecy od barkow i trzy rozciete ogony do lydek.
    mantle = [(-.15, .17), (.15, .17), (.2, -.22), (-.2, -.22)]
    piece("cape_mantle", CHEST, _panel(.03, mantle), DARK, (0, .16, 0))
    for i, (x, length) in enumerate(((-.115, .78), (0, .98), (.115, .78))):
        tail = [(-.1, 0), (.1, 0), (x * .9, -length)]
        piece(f"cape_tail_{i}", HIPS, _panel(.03, tail), DARK, (x * .6, .17, .02))
    for sign, name in ((-1, "R"), (1, "L")):
        plate(f"cape_edge_{name}", CHEST, (.014, .02, .36), (sign * .165, .165, -.04), True, 0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        plate("shoulder_pad_" + side, upper, (.1, .15, .04), (sign * .05, 0, .075), bevel=.008, taper=(.8, .9))
        plate("bracer_" + side, fore, (.16, .08, .08), (sign * .14, 0, 0), bevel=.01)
        piece("shoulder_spike_" + side, upper, api._enemy_spike(.36, .07), RED, (sign * .07, 0, .09), (0, sign * 28, 0))
        # Ostrze-pazur wzdluz przedramienia, wystaje poza dlon.
        piece("claw_" + side, fore, api._enemy_spike(.44, .05, sides=4), RED, (sign * .2, 0, 0), (0, sign * 90, 0))
        plate("claw_light_" + side, fore, (.3, .012, .014), (sign * .33, 0, 0), True, 0)
        plate("shin_plate_" + side, shin, (.09, .055, .26), (0, -.055, -.16), bevel=.01)
        plate("knee_pad_" + side, shin, (.1, .06, .09), (0, -.07, -.01), bevel=.015)


# --------------------------------------------------------------------------- Rozstrojony

def _rozstrojony(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Pekniety helm: prawa polowa przodu odslania biala maske.
    shell = _cut(api.bm_ico(1, subdiv=2, scale=(.125, .13, .155)), lambda c: c.x < -.015 and c.y < -.02)
    piece("helmet", HEAD, shell, RED, (0, .005, .10))
    piece("half_mask", HEAD, api.bm_ico(1, subdiv=1, scale=(.095, .1, .13)), SHELL, (-.02, -.015, .11))
    plate("mask_eye", HEAD, (.05, .02, .03), (-.05, -.11, .125), True, 0)
    plate("visor", HEAD, (.1, .03, .036), (.06, -.123, .108), True, .006)
    plate("jaw_guard", HEAD, (.15, .05, .075), (0, -.096, .04), mat=DARK, bevel=.012, taper=(1.25, 1.0))
    _common_core(api, plate, piece, .34)
    # Zamiast grzebienia: peczek urwanych kabli sterczacych z helmu, wachlarzem na boki.
    for i, (x, length, tilt) in enumerate(((-.07, .42, -32), (-.02, .55, -9), (.04, .48, 14), (.09, .36, 38))):
        piece(f"head_cable_{i}", HEAD, _rod(api, length, .016), DARK, (x, .0, .24), (0, tilt, 0))
        top = api._enemy_rot(0, tilt, 0).to_3x3() @ Vector((0, 0, length))
        piece(f"head_cable_tip_{i}", HEAD, api.bm_box(.065, .065, .065), GLOW, (x + top.x, top.y, .24 + top.z))
    # Przekrzywiony napiersnik i pekniecie swiatla.
    piece("chest_plate", CHEST, api.bm_box(.34, .1, .32, bevel=.02, taper_top=(1.08, 1.0)), RED, (.03, -.103, -.035),
          (0, 11, 0))
    piece("chest_crack", CHEST, api.bm_box(.02, .012, .3), GLOW, (-.04, -.16, -.02), (0, 28, 0))
    plate("back_plate", CHEST, (.3, .085, .3), (0, .12, -.035), bevel=.02)
    piece("battery", CHEST, api.bm_box(.24, .14, .5, bevel=.01), DARK, (.05, .22, .04), (0, -14, 0))
    # Kable z karku i z akumulatora: dlugie, zwisajace, ze swiecacymi koncami.
    for i, (x, length, tilt) in enumerate(((-.07, .55, 8), (-.02, .4, -5), (.04, .68, 10), (.09, .46, -9))):
        piece(f"neck_cable_{i}", HEAD, api.bm_box(.014, .014, length, center=(0, 0, -length / 2)), DARK,
              (x, .11, .02), (tilt, 0, tilt))
        end = api._enemy_rot(tilt, 0, tilt).to_3x3() @ Vector((0, 0, -length))
        piece(f"neck_cable_tip_{i}", HEAD, api.bm_box(.03, .03, .03), GLOW, (x + end.x, .11 + end.y, .02 + end.z))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        if side == "L":
            pad = api.bm_merge(api.bm_ico(1, subdiv=1, scale=(.19, .2, .15)), api.bm_box(.3, .32, .03,
                                                                                            center=(0, 0, -.055)))
            for v in pad.verts:
                v.co.z = max(v.co.z, -.09)
            piece("shoulder_pad_L", upper, pad, RED, (.09, 0, .06), (0, 18, 0))
            plate("shoulder_light_L", upper, (.016, .22, .03), (.22, 0, -.005), True, 0)
            plate("bracer_L", fore, (.22, .13, .13), (.14, 0, 0), bevel=.015)
            plate("tasset_L", thigh, (.17, .05, .22), (.01, -.1, -.1), bevel=.01)
            plate("shin_plate_L", shin, (.12, .06, .24), (0, -.06, -.17), bevel=.012)
            plate("knee_pad_L", shin, (.15, .085, .13), (0, -.08, -.01), bevel=.02)
        else:
            # Prawy bark zerwany: kikut, kable i wyladowania zamiast naramiennika.
            piece("shoulder_stub", upper, api._enemy_spike(.3, .08), RED, (-.07, 0, .04), (0, -42, 0))
            for i, (y, length) in enumerate(((-.04, .42), (.0, .6), (.05, .34))):
                piece(f"arm_cable_{i}", upper, api.bm_box(.014, .014, length, center=(0, 0, -length / 2)), DARK,
                      (-.1, y, .02), (0, 0, 0))
                plate(f"arm_cable_tip_{i}", upper, (.03, .03, .03), (-.1, y, .02 - length), True, 0)
            for i, (dx, dz, rot) in enumerate(((-.0, .13, 20), (-.07, .18, -35), (-.13, .13, 25))):
                piece(f"spark_{i}", upper, api.bm_box(.1, .016, .016), GLOW, (-.1 + dx, 0, .06 + dz), (0, rot, 0))
            piece("hanging_plate_R", upper, api.bm_box(.14, .1, .22, bevel=.012), RED, (-.2, .02, -.2), (0, 0, -24))
            plate("bracer_R", fore, (.08, .07, .07), (-.1, 0, 0), bevel=.008, mat=DARK)
            plate("shin_plate_R", shin, (.1, .05, .12), (0, -.055, -.1), bevel=.01)


# --------------------------------------------------------------------------- Dyrektor Orbis

def _orbis_director(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Gladki helm z pelna przylbica i wysokim, rozwartym kolnierzem za glowa.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.14, .15, .17)), RED, (0, .01, .10))
    plate("visor", HEAD, (.2, .03, .045), (0, -.135, .12), True, .006)
    plate("jaw_guard", HEAD, (.16, .06, .08), (0, -.095, .03), mat=DARK, bevel=.012, taper=(1.2, 1.0))
    piece("collar_high", HEAD, _panel(.045, [(-.1, -.02), (.1, -.02), (.24, .3), (-.24, .3)]), DARK,
          (0, .15, .02))
    piece("collar_trim", HEAD, _panel(.03, [(-.24, .28), (.24, .28), (.24, .32), (-.24, .32)]), SHELL, (0, .152, .02))
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .12, sides=8), DARK, (0, .01, .06))
    plate("abdomen_plate", BELLY, (.26, .07, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.07, .02, .045), (0, -.2, .085), GLOW, 0)
    # Korpus w plaszczu: waska plyta piersi, biale klapy i zielony pas.
    plate("chest_plate", CHEST, (.3, .1, .3), (0, -.103, -.035), bevel=.02, taper=(1.1, 1.0))
    plate("back_plate", CHEST, (.3, .08, .3), (0, .12, -.035), bevel=.02)
    plate("chest_line", CHEST, (.02, .012, .22), (0, -.16, -.02), True, 0)
    for sign, label in ((-1, "R"), (1, "L")):
        piece("lapel_" + label, CHEST, api.bm_box(.035, .02, .42), SHELL, (sign * .085, -.165, -.08), (0, sign * -12, 0))
    # Dlugi plaszcz do kostek: front, plecy rozszerzone ku dolowi, biala lamowka.
    plate("coat_front", HIPS, (.32, .03, .95), (0, -.15, -.5), mat=DARK, bevel=0, taper=(.8, 1.0))
    plate("coat_back", HIPS, (.46, .04, 1.02), (0, .17, -.53), mat=DARK, bevel=0, taper=(.65, 1.0))
    for side, sign in (("L", 1), ("R", -1)):
        plate("coat_side_" + side, HIPS, (.035, .34, .9), (sign * .175, .0, -.5), mat=DARK, bevel=0, taper=(1.0, .8))
    plate("coat_hem", HIPS, (.5, .045, .045), (0, .17, -1.02), mat=SHELL, bevel=0)
    plate("coat_hem_front", HIPS, (.36, .035, .035), (0, -.152, -.98), mat=SHELL, bevel=0)
    plate("coat_stripe_L", HIPS, (.022, .035, .8), (.15, -.153, -.55), mat=GREEN, bevel=0)
    plate("coat_stripe_R", HIPS, (.022, .035, .8), (-.15, -.153, -.55), mat=GREEN, bevel=0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        # Szerokie, plaskie, kwadratowe barki: sylwetka T nad waskim plaszczem.
        plate("shoulder_pad_" + side, upper, (.3, .24, .05), (sign * .1, 0, .085), bevel=.008)
        plate("shoulder_trim_" + side, upper, (.3, .02, .02), (sign * .1, -.12, .085), mat=SHELL, bevel=0)
        plate("bracer_" + side, fore, (.15, .09, .09), (sign * .14, 0, 0), bevel=.01)
        plate("shin_plate_" + side, shin, (.09, .05, .2), (0, -.055, -.16), bevel=.01)
    # Emiter na lewym ramieniu: zielony pierscien na cylindrze.
    upper_l = "DEF-upper_arm.L"
    piece("emitter", upper_l, _rod(api, .2, .055, 8), DARK, (.12, 0, .1))
    piece("emitter_ring", upper_l, api.bm_prism(.03, .1, .1, sides=10, top_at_origin=False), GREEN, (.12, 0, .26))
    piece("emitter_core", upper_l, api.bm_ico(.045, subdiv=1), GLOW, (.12, 0, .31))


# --------------------------------------------------------------------------- Dowodca oddzialu Orbis

def _orbis_lead(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Ciezki helm z plaskim wierzchem, szerokim brwiowym greben i bocznymi kapsulami lacznosci.
    piece("helmet", HEAD, api.bm_box(.27, .29, .21, bevel=.035, taper_top=(.88, .86)), RED, (0, .01, .14))
    plate("visor", HEAD, (.22, .03, .04), (0, -.138, .11), True, .006)
    plate("brow", HEAD, (.3, .09, .04), (0, -.12, .2), bevel=.008)
    plate("jaw_guard", HEAD, (.16, .06, .08), (0, -.095, .03), mat=DARK, bevel=.012, taper=(1.25, 1.0))
    ridge = [(-.14, .245), (-.1, .31), (.1, .31), (.16, .245)]
    piece("helmet_ridge", HEAD, api._enemy_fin(ridge, .035), RED, (0, .0, 0))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("comm_pod_" + label, HEAD, api.bm_prism(.1, .05, .05, sides=8, axis="X", top_at_origin=False), DARK,
              (sign * .145, .02, .13))
        piece("comm_whip_" + label, HEAD, _rod(api, .34 if label == "L" else .22, .008), DARK,
              (sign * .17, .04, .13), (0, sign * 14, 0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .12, sides=8), DARK, (0, .01, .06))
    # Szeroki napiersnik z biala skosna szarfa i bursztynowa odznaka.
    plate("chest_plate", CHEST, (.44, .13, .35), (0, -.108, -.035), bevel=.025, taper=(1.1, 1.0))
    piece("chest_sash", CHEST, api.bm_box(.05, .02, .46), SHELL, (.02, -.182, -.02), (0, -30, 0))
    plate("chest_badge", CHEST, (.07, .012, .07), (-.13, -.18, .05), mat=AMBER, bevel=0)
    plate("back_plate", CHEST, (.4, .09, .32), (0, .12, -.035), bevel=.02)
    plate("abdomen_plate", BELLY, (.28, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.07, .02, .045), (0, -.2, .085), True, 0)
    # Plecak dowodzenia z antenami w kształcie V i swiecacymi czubkami.
    plate("radio", CHEST, (.3, .18, .38), (0, .24, -.04), mat=DARK, bevel=.015)
    plate("radio_lid", CHEST, (.32, .2, .05), (0, .24, .16), bevel=.01)
    for sign, label, length in ((-1, "R", .95), (1, "L", .7)):
        piece("antenna_" + label, CHEST, _rod(api, length, .012), DARK, (sign * .1, .28, .16), (-6, sign * 16, 0))
        tip = api._enemy_rot(-6, sign * 16).to_3x3() @ Vector((0, 0, length))
        piece("antenna_tip_" + label, CHEST, api.bm_box(.05, .05, .05), GLOW,
              (sign * .1 + tip.x, .28 + tip.y, .16 + tip.z))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        plate("shoulder_pad_" + side, upper, (.28, .3, .17), (sign * .09, 0, .065), bevel=.02, taper=(.78, .85))
        plate("shoulder_skirt_" + side, upper, (.2, .27, .13), (sign * .18, 0, -.015), bevel=.015)
        plate("shoulder_stripe_" + side, upper, (.03, .31, .04), (sign * .1, 0, .16), mat=SHELL, bevel=0)
        plate("forearm_plate_" + side, fore, (.24, .15, .14), (sign * .13, -.025, 0), bevel=.02)
        plate("thigh_plate_" + side, thigh, (.2, .11, .3), (0, -.09, -.17), bevel=.02)
        plate("shin_plate_" + side, shin, (.17, .1, .31), (0, -.065, -.17), bevel=.018)
        plate("knee_pad_" + side, shin, (.17, .1, .14), (0, -.085, -.01), bevel=.02)


# --------------------------------------------------------------------------- Szef ochrony

def _security_chief(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Skrzynkowy helm z krata na wizjerze, bez rogow.
    piece("helmet", HEAD, api.bm_box(.3, .31, .27, bevel=.03, taper_top=(.94, .94)), RED, (0, .01, .12))
    plate("visor", HEAD, (.22, .03, .04), (0, -.142, .115), True, .005)
    for i in range(5):
        plate(f"grille_{i}", HEAD, (.016, .034, .1), ((i - 2) * .052, -.16, .115), mat=DARK, bevel=0)
    plate("grille_frame", HEAD, (.27, .03, .02), (0, -.158, .17), mat=AMBER, bevel=0)
    plate("jaw_guard", HEAD, (.22, .08, .09), (0, -.105, .03), mat=DARK, bevel=.012, taper=(1.15, 1.0))
    piece("collar", "DEF-neck", api.bm_prism(.1, .13, .16, sides=8), DARK, (0, .01, .06))
    # Szeroki, plaski napiersnik z odznaka ochrony i rdzeniem.
    plate("chest_plate", CHEST, (.46, .14, .36), (0, -.11, -.035), bevel=.02, taper=(1.06, 1.0))
    plate("chest_core", CHEST, (.1, .03, .12), (0, -.2, .0), True, .015)
    plate("core_frame", CHEST, (.18, .03, .2), (0, -.188, .0), mat=DARK, bevel=.01)
    for sign in (-1, 1):
        piece("chest_chevron_" + str(sign), CHEST, api.bm_box(.12, .012, .035), AMBER, (sign * .15, -.187, .09),
              (0, sign * -26, 0))
        piece("chest_chevron_low_" + str(sign), CHEST, api.bm_box(.12, .012, .035), SHELL, (sign * .15, -.187, .03),
              (0, sign * -26, 0))
    plate("back_plate", CHEST, (.42, .09, .34), (0, .125, -.035), bevel=.02)
    plate("abdomen_plate", BELLY, (.3, .09, .16), (0, -.125, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.08, .19, .19, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.1, .02, .05), (0, -.22, .09), mat=AMBER, bevel=0)
    # Zasilacz egzoszkieletu: dwie pionowe tuby z bursztynowymi nasadkami.
    plate("power_pack", CHEST, (.34, .17, .4), (0, .24, -.06), mat=DARK, bevel=.015)
    for sign, label in ((-1, "R"), (1, "L")):
        piece("exhaust_" + label, CHEST, _rod(api, .5, .045, 8), DARK, (sign * .1, .3, -.05))
        piece("exhaust_cap_" + label, CHEST, api.bm_prism(.04, .055, .055, sides=8, top_at_origin=False), AMBER,
              (sign * .1, .3, .47))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        foot = f"DEF-foot.{side}"
        # Kwadratowe, plaskie naramienniki z pasami ostrzegawczymi (bursztyn/biel).
        plate("shoulder_pad_" + side, upper, (.34, .34, .16), (sign * .1, 0, .08), bevel=.012, taper=(.95, .95))
        plate("shoulder_skirt_" + side, upper, (.26, .3, .12), (sign * .2, 0, -.01), bevel=.012)
        for i, (y, mat) in enumerate(((-.12, AMBER), (-.04, SHELL), (.04, AMBER), (.12, SHELL))):
            plate(f"pad_stripe_{side}{i}", upper, (.2, .035, .012), (sign * .1, y, .168), mat=mat, bevel=0)
        # Egzoszkielet rak: prety i duze plyty przedramion.
        plate("forearm_plate_" + side, fore, (.26, .17, .16), (sign * .13, -.025, 0), bevel=.02)
        plate("forearm_frame_" + side, fore, (.28, .03, .03), (sign * .15, .1, .02), mat=DARK, bevel=0)
        # Egzoszkielet nog: plyty, zewnetrzne preta-tlociska i szerokie stopy.
        plate("thigh_plate_" + side, thigh, (.24, .13, .32), (0, -.095, -.17), bevel=.02)
        plate("hip_guard_" + side, HIPS, (.12, .24, .22), (sign * .2, 0, -.02), bevel=.02)
        piece("piston_" + side, thigh, _rod(api, .5, .03, 8), DARK, (sign * .17, -.02, -.5))
        piece("piston_b_" + side, shin, _rod(api, .45, .028, 8), DARK, (sign * .15, .0, -.45))
        plate("knee_pad_" + side, shin, (.22, .16, .17), (0, -.1, -.01), bevel=.025)
        plate("knee_stripe_" + side, shin, (.12, .012, .025), (0, -.188, -.01), mat=AMBER, bevel=0)
        plate("shin_plate_" + side, shin, (.2, .13, .34), (0, -.075, -.18), bevel=.02)
        plate("foot_plate_" + side, foot, (.2, .36, .08), (0, -.08, -.02), bevel=.02)


def finish(api, archetype):
    """Poprawki po `_finish_enemy`: Lowca zamiast pałki dostaje dlugie, waskie ostrze."""
    if archetype != "hunter":
        return
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    blade = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.04, .16, .04, center=(0, .0, 0)),
        api.bm_box(.1, .03, .05, center=(0, -.09, 0)),
        api.bm_box(.022, .5, .07, center=(0, -.35, 0), taper_top=(1, 1)),
    ), api.DARK)
    blade.parent = baton
    edge = api.mesh_object("baton_tip", api.bm_box(.03, .46, .016, center=(0, -.35, .0), bevel=.004), api.GLOW)
    edge.parent = baton
    objects["baton_hit"].location.y = -.62


# --------------------------------------------------------------------------- Haker

def build_hacker(api):
    """Haker: plaski spodek z talerzem nadajnika pod spodem i trzema antenami; oko z przodu (+Z glTF)."""
    _palette(api)
    RED, GLOW, DARK, FWD = api.RED, api.GLOW, api.DARK, api.FWD
    root = api.empty("enemy_hacker", size=.3)
    part, bm_prism, bm_box, bm_ico = api.part, api.bm_prism, api.bm_box, api.bm_ico
    # Spodek: gorna czasza, ciemna krawedz i dolna polowa kadluba.
    part("hull", api.bm_merge(
        bm_prism(.09, .27, .46, sides=16, top_at_origin=False, offset=(0, 0, .055)),
        bm_prism(.1, .46, .16, sides=16, top_at_origin=False, offset=(0, 0, -.06)),
        bm_ico(.22, subdiv=1, scale=(1, 1, .32), center=(0, 0, .1)),
    ), RED, root)
    part("hull_rim", bm_prism(.05, .47, .47, sides=16, top_at_origin=False), DARK, root, loc=(0, 0, 0))
    # Talerz nadajnika pod spodem: szeroka, plytka czasza, swiecacy brzeg i trzpien.
    part("dish", api.bm_merge(
        bm_prism(.1, .1, .36, sides=16, top_at_origin=False, offset=(0, 0, -.2)),
        bm_prism(.16, .02, .02, sides=8, top_at_origin=False, offset=(0, 0, -.31)),
    ), DARK, root)
    part("dish_rim", bm_prism(.022, .37, .37, sides=16, top_at_origin=False), GLOW, root, loc=(0, 0, -.255))
    part("dish_tip", bm_ico(.035, subdiv=1), GLOW, root, loc=(0, 0, -.39))
    # Trzy pionowe anteny o roznej wysokosci.
    masts, tips = [], []
    for i, (angle, height) in enumerate(((90, .6), (210, .44), (330, .5))):
        x, y = math.cos(math.radians(angle)) * .24, math.sin(math.radians(angle)) * .24
        mast = bm_prism(height, .012, .02, sides=6, top_at_origin=False, offset=(x, y, .13 + height / 2))
        base = bm_prism(.06, .04, .05, sides=6, top_at_origin=False, offset=(x, y, .15))
        masts.append(api.bm_merge(mast, base))
        tips.append(bm_ico(.032, subdiv=1, center=(x, y, .13 + height + .02)))
    part("antenna", api.bm_merge(*masts), DARK, root)
    part("antenna_tips", api.bm_merge(*tips), GLOW, root)
    # Przod: oko w ciemnej obudowie i dwa swiecace paski po bokach.
    part("eye_housing", bm_box(.2, .1, .1, bevel=.012, taper_top=(.9, .9)), DARK, root, loc=(0, FWD * .4, .005))
    part("eye", bm_ico(.058, subdiv=1), GLOW, root, loc=(0, FWD * .46, .005))
    for sx in (-1, 1):
        part("hull_light_" + ("L" if sx > 0 else "R"), bm_box(.02, .22, .02), GLOW, root, loc=(sx * .31, FWD * .16, .0))
    part("tail_light", bm_box(.1, .02, .03), GLOW, root, loc=(0, -FWD * .44, .0))
    # Obracajacy sie pierscien z karbami: segmenty ciemne i swiecace.
    dark = glow = None
    for i in range(16):
        a = 2 * math.pi * i / 16
        seg = bm_box(.17, .035, .035)
        bmesh.ops.rotate(seg, verts=seg.verts, cent=(0, 0, 0), matrix=api.Matrix.Rotation(a + math.pi / 2, 3, "Z"))
        for v in seg.verts:
            v.co += Vector((math.cos(a) * .5, math.sin(a) * .5, 0))
        if i % 4 == 0:
            glow = seg if glow is None else api.bm_merge(glow, seg)
        else:
            dark = seg if dark is None else api.bm_merge(dark, seg)
    part("rotor_ring", dark, DARK, root)
    part("rotor_ring_glow", glow, GLOW, root)
    api.node("muzzle", root, (0, FWD * .48, .0))
    return root
