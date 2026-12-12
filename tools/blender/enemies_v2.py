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
import kane

# archetyp -> rola bazowa (klipy, skala, uzbrojenie, kalibracja chwytu w `_finish_enemy`)
ROLE = {
    "kane": "executor",
    "hunter": "trooper",
    "rozstrojony": "trooper",
    "orbis_director": "sniper",
    "orbis_lead": "sniper",
    "security_chief": "executor",
    # B-Z10: warianty danych na istniejacych archetypach, kazdy z wlasna sylwetka
    "blade_dancer": "trooper",
    "carapace": "shielder",
    "heavy_gunner": "gunner",
    "shotgunner": "gunner",
    "pistolero": "gunner",
    "poisoner": "helix_medic",
    # B-Z11: mechaniki wrogow (wybuch, doskok, szarza), kazdy z wlasna sylwetka
    "bomber": "trooper",
    "leaper": "trooper",
    "ram": "trooper",
    # B-Z14: wrogowie z ladunkami (granat, mozdzierz, rakieta, mina)
    "grenadier": "gunner",
    "mortarman": "gunner",
    "rocketeer": "gunner",
    "minelayer": "gunner",
    # B-Z15: wsparcie (tarcza, aura, przyzwanie, wiezyczka), humanoidy z klipami Sanitariusza
    "warden": "helix_medic",
    "signaler": "helix_medic",
    "caller": "helix_medic",
    "engineer": "helix_medic",
    # B-Z17: ukrycie (kamuflaz, teleport za plecy, kopie-hologramy)
    "shade": "trooper",
    "blinker": "trooper",
    "illusionist": "gunner",
    # B-Z19: przyciaganie, unik, wlaz, fala, stozek ognia, siec
    "chainer": "trooper",
    "monk": "trooper",
    "tunnelRat": "trooper",
    "crusher": "trooper",
    "flamer": "gunner",
    "netter": "gunner",
    # B-Z20: rzut, bariera, oznaczenie, strefa bez mocy, pochlanianie, rozpad
    "colossus": "executor",
    "bastion": "gunner",
    "spotter": "gunner",
    "jammer": "trooper",
    "absorber": "trooper",
    "broodMother": "trooper",
}
MODELS = tuple(f"enemy_{name}" for name in (*ROLE, "hacker", "crawler"))
SHELL = "mat_helix_shell"  # biel (motyw `helixShell`), tu jako biel korporacyjna / ochrony
AMBER = "mat_neon_amber"
GREEN = "mat_neon_green"
HEAD, CHEST, BELLY, HIPS = "DEF-head", "DEF-spine.003", "DEF-spine.001", "DEF-hips"


def builders(api):
    out = {f"enemy_{name}": partial(api.build_enemy_cc0, name) for name in ROLE}
    out["enemy_hacker"] = partial(build_hacker, api)
    out["enemy_crawler"] = partial(build_crawler, api)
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
        "kane": kane.dress,
        "hunter": _hunter,
        "rozstrojony": _rozstrojony,
        "orbis_director": _orbis_director,
        "orbis_lead": _orbis_lead,
        "security_chief": _security_chief,
        "blade_dancer": _blade_dancer,
        "carapace": _carapace,
        "heavy_gunner": _heavy_gunner,
        "shotgunner": _shotgunner,
        "pistolero": _pistolero,
        "poisoner": _poisoner,
        "bomber": _bomber,
        "leaper": _leaper,
        "ram": _ram,
        "grenadier": _grenadier,
        "mortarman": _mortarman,
        "rocketeer": _rocketeer,
        "minelayer": _minelayer,
        "warden": _warden,
        "signaler": _signaler,
        "caller": _caller,
        "engineer": _engineer,
        "shade": _shade,
        "blinker": _blinker,
        "illusionist": _illusionist,
        "chainer": _chainer,
        "monk": _monk,
        "tunnelRat": _tunnel_rat,
        "crusher": _crusher,
        "flamer": _flamer,
        "netter": _netter,
        "colossus": _colossus,
        "bastion": _bastion,
        "spotter": _spotter,
        "jammer": _jammer,
        "absorber": _absorber,
        "broodMother": _brood_mother,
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


# --------------------------------------------------------------------------- B-Z10: warianty danych

def _along(api, p0, p1, r0, r1, sides=5):
    """Stozek sciety od punktu p0 (promien r0) do p1 (promien r1); wspolrzedne w ukladzie czesci."""
    a, b = Vector(p0), Vector(p1)
    axis = b - a
    bm = api.bm_prism(axis.length, r1, r0, sides=sides, top_at_origin=False, offset=(0, 0, axis.length / 2))
    rot = Vector((0, 0, 1)).rotation_difference(axis.normalized()).to_matrix()
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    for v in bm.verts:
        v.co += a
    return bm


def _hose(api, piece, bone, at, frames, points, mat, radius=.016, name="hose"):
    """Waz z odcinkow; `points` [(bone_ref, (x, y, z))] liczone w ukladzie kosci `bone_ref`, czesci na `bone`."""
    origin = at(bone)
    pts = [Vector(at(ref, p)) - Vector(origin) for ref, p in points]
    for i in range(len(pts) - 1):
        piece(f"{name}_{i}", bone, _along(api, pts[i], pts[i + 1], radius, radius, 5), mat)


def _blade_dancer(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Waska glowa z dlugim, odgietym do tylu grzebieniem w bursztynie (kitka).
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.105, .135, .15)), RED, (0, .005, .10))
    plate("visor", HEAD, (.15, .03, .018), (0, -.128, .115), True, .004)
    plate("jaw_guard", HEAD, (.1, .04, .05), (0, -.09, .04), mat=DARK, bevel=.008)
    crest = [(.04, .15), (.14, .2), (.36, .1), (.5, -.1), (.14, .03)]
    piece("crest", HEAD, api._enemy_fin(crest, .03), AMBER, (0, .04, 0))
    for sign, label in ((-1, "R"), (1, "L")):
        horn = [(0, 0), (sign * .17, .2), (sign * .24, .3), (sign * .09, .14), (sign * .04, .02)]
        if sign < 0:
            horn = horn[::-1]
        piece("crest_horn_" + label, HEAD, _panel(.03, horn), AMBER, (0, -.02, .2))
    _common_core(api, plate, piece, .22)
    plate("chest_plate", CHEST, (.25, .07, .25), (0, -.1, -.03), bevel=.012, taper=(1.15, 1.0))
    plate("chest_light", CHEST, (.1, .012, .018), (0, -.142, .04), True, 0)
    plate("back_plate", CHEST, (.22, .05, .24), (0, .11, -.03), bevel=.01)
    # Szeroki pas obi w bursztynie i rozszerzajaca sie ku dolowi spodnica hakama: sylwetka stozka.
    plate("obi", HIPS, (.33, .21, .08), (0, 0, .045), mat=AMBER, bevel=0)
    plate("skirt_front", HIPS, (.8, .03, .66), (0, -.15, -.37), mat=DARK, bevel=0, taper=(.4, 1.0))
    plate("skirt_back", HIPS, (.8, .03, .66), (0, .15, -.37), mat=DARK, bevel=0, taper=(.4, 1.0))
    for sign, label in ((-1, "R"), (1, "L")):
        plate("skirt_side_" + label, HIPS, (.03, .3, .66), (sign * .22, 0, -.37), mat=DARK, bevel=0, taper=(1.0, .55))
    plate("skirt_hem_front", HIPS, (.81, .036, .035), (0, -.152, -.7), mat=AMBER, bevel=0)
    plate("skirt_hem_back", HIPS, (.81, .036, .035), (0, .152, -.7), mat=AMBER, bevel=0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}"
        shin = f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.09, .1, .06)), RED, (sign * .06, 0, .06))
        plate("shoulder_ring_" + side, upper, (.016, .17, .02), (sign * .1, 0, .075), mat=AMBER, bevel=0)
        plate("bracer_" + side, fore, (.14, .09, .09), (sign * .13, 0, 0), bevel=.008)
        # Dwa dlugie, plaskie ostrza wzdluz przedramion, wychodza daleko za dlon.
        plate("blade_" + side, fore, (.66, .014, .14), (sign * .5, 0, 0), mat=AMBER, bevel=0, taper=(1.0, 1.0))
        plate("blade_edge_" + side, fore, (.64, .02, .02), (sign * .5, 0, .07), True, 0)
        plate("blade_guard_" + side, fore, (.03, .12, .14), (sign * .2, 0, 0), bevel=0)
        plate("shin_plate_" + side, shin, (.08, .05, .2), (0, -.055, -.16), bevel=0)


def _carapace(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.15, .155, .13)), RED, (0, .01, .09))
    plate("visor", HEAD, (.2, .03, .022), (0, -.15, .1), True, .005)
    plate("face_shield", HEAD, (.22, .05, .1), (0, -.135, .06), mat=DARK, bevel=0, taper=(1.1, 1.0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .13, .15, sides=8), DARK, (0, .01, .06))
    plate("abdomen_plate", BELLY, (.3, .09, .16), (0, -.125, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .18, .18, sides=8), DARK, (0, -.03, .12))
    plate("chest_plate", CHEST, (.42, .1, .32), (0, -.103, -.035), bevel=.012, taper=(1.06, 1.0))
    for sign in (-1, 1):
        plate("chest_light_" + str(sign), CHEST, (.026, .012, .17), (sign * .12, -.158, -.02), True, 0)
    # Skorupa jak u zolwia: polkopula na plecach, zebra, barki-kopuly i zwisajaca spodnica.
    dome = _cut(api.bm_ico(1, subdiv=2, scale=(.33, .27, .46)), lambda c: c.y < .0)
    piece("shell_dome", CHEST, dome, SHELL, (0, .1, .1))
    for i, dz in enumerate((.3, .12, -.06, -.24)):
        k = dz / .46
        r = math.sqrt(max(0, 1 - k * k))
        for j, w in enumerate((-.8, -.4, 0, .4, .8)):
            surface = math.sqrt(max(0, 1 - w * w))
            plate(f"shell_rib_{i}_{j}", CHEST, (.16 * r, .04, .03),
                  (w * .33 * r, .1 + .27 * r * surface + .005, .1 + dz), mat=DARK, bevel=0)
    plate("shell_spine", CHEST, (.03, .03, .8), (0, .38, .1), mat=DARK, bevel=0)
    plate("shell_skirt", HIPS, (.46, .05, .3), (0, .2, -.1), mat=SHELL, bevel=0, taper=(.8, 1.0))
    # Slaby punkt: swiecacy plecak pod skorupa.
    plate("weak_frame", CHEST, (.26, .1, .34), (0, .24, -.42), mat=DARK, bevel=0)
    plate("weak_core", CHEST, (.19, .04, .27), (0, .295, -.42), True, 0)
    plate("hunch", CHEST, (.4, .16, .14), (0, .06, .2), mat=SHELL, bevel=.01, taper=(.8, .8))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("pauldron_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.18, .17, .11)), SHELL, (sign * .08, 0, .06))
        plate("shoulder_skirt_" + side, upper, (.2, .27, .13), (sign * .17, 0, -.02), bevel=0)
        plate("forearm_plate_" + side, fore, (.24, .15, .14), (sign * .13, -.025, 0), bevel=.012)
        plate("thigh_plate_" + side, thigh, (.2, .11, .3), (0, -.09, -.17), bevel=.012)
        plate("shin_plate_" + side, shin, (.17, .1, .31), (0, -.065, -.17), bevel=.012)
        plate("knee_light_" + side, shin, (.06, .012, .022), (0, -.127, -.01), True, 0)
    # Szeroka, wygieta tarcza (3 plyty): stoi jak skorupa z przodu, luk 180 stopni.
    rig = api.bpy.data.objects["Rig"]
    rig.animation_data_create()
    idle = api.bpy.data.actions["Idle_Loop"]
    rig.animation_data.action = idle
    rig.animation_data.action_slot = idle.slots[0]
    api.bpy.context.scene.frame_set(0)
    api.bpy.context.view_layer.update()
    shield = plate("shield", CHEST, (.74, .12, 1.22), position=(.16, -.62, .97), bevel=.03, mat=SHELL)
    shield.matrix_basis = shield.matrix_basis @ api.Matrix.Rotation(math.radians(8), 4, "Z")
    api._enemy_local("shield_face", api.bm_box(.56, .02, 1.04), DARK, shield, (0, -.06, 0))
    api._enemy_local("shield_slit", api.bm_box(.5, .02, .05), GLOW, shield, (0, -.072, .38))
    for sign in (-1, 1):
        angle = math.radians(35)
        cx, cy = sign * (.37 + .13 * math.cos(angle)), .13 * math.sin(angle)
        api._enemy_local("shield_wing_" + str(sign), api.bm_box(.26, .1, 1.1), SHELL, shield,
                         (cx, cy, 0), (0, 0, sign * 35))
        # Pas swiatla na zewnetrznej krawedzi skrzydla (front = -Y po obrocie).
        api._enemy_local("shield_wing_light_" + str(sign), api.bm_box(.03, .02, .8), GLOW, shield,
                         (cx - sign * .0 + sign * .02, cy - .06, 0), (0, 0, sign * 35))
        api._enemy_local("shield_chevron_" + str(sign), api.bm_box(.22, .02, .055), GLOW, shield,
                         (sign * .1, -.072, -.05), (0, sign * 32, 0))


def _heavy_gunner(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Ciezki, kanciasty helm z nausznikami i kratka oddechowa.
    piece("helmet", HEAD, api.bm_box(.32, .33, .26, bevel=.03, taper_top=(.95, .9)), RED, (0, .01, .125))
    plate("visor", HEAD, (.24, .03, .035), (0, -.155, .12), True, .006)
    plate("jaw_guard", HEAD, (.2, .08, .1), (0, -.1, .03), mat=DARK, bevel=.01, taper=(1.15, 1.0))
    for sign in (-1, 1):
        plate("ear_" + str(sign), HEAD, (.07, .16, .15), (sign * .185, .0, .12), mat=DARK, bevel=.01)
    piece("collar", "DEF-neck", api.bm_prism(.09, .13, .15, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.46, .13, .34), (0, -.108, -.035), bevel=.02, taper=(1.06, 1.0))
    for sign in (-1, 1):
        plate("chest_light_" + str(sign), CHEST, (.026, .012, .17), (sign * .13, -.178, -.02), True, 0)
    plate("back_plate", CHEST, (.42, .09, .32), (0, .12, -.035), bevel=.02)
    plate("abdomen_plate", BELLY, (.3, .09, .16), (0, -.125, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.08, .19, .19, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.09, .02, .05), (0, -.21, .09), True, 0)
    # Prostopadloscienny plecak-magazyn szerszy niz barki z bursztynowymi pasami; taśma amunicji do broni.
    piece("ammo_box", CHEST, api.bm_box(.84, .3, .6, bevel=.01), DARK, (0, .34, -.12))
    piece("ammo_lid", CHEST, api.bm_box(.88, .34, .08), RED, (0, .34, .2))
    for i, x in enumerate((-.27, 0, .27)):
        piece(f"ammo_strap_{i}", CHEST, api.bm_box(.07, .32, .62), AMBER, (x, .345, -.12))
    for i in range(10):
        t = i / 9
        x = -(.3 + .1 * t + .08 * math.sin(math.pi * t))
        y = .3 - .5 * t
        z = -.3 - .1 * t
        piece(f"belt_link_{i}", CHEST, api.bm_box(.06, .06, .06), AMBER, (x, y, z), (0, 0, -25 * t))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        plate("shoulder_pad_" + side, upper, (.48, .42, .2), (sign * .15, 0, .09), bevel=.012, taper=(.85, .9))
        plate("shoulder_skirt_" + side, upper, (.26, .36, .14), (sign * .3, 0, -.02), bevel=.01)
        plate("forearm_plate_" + side, fore, (.26, .17, .16), (sign * .13, -.025, 0), bevel=.012)
        plate("thigh_plate_" + side, thigh, (.24, .13, .32), (0, -.095, -.17), bevel=.012)
        plate("knee_pad_" + side, shin, (.2, .15, .15), (0, -.1, -.01), bevel=.012)
        plate("shin_plate_" + side, shin, (.2, .13, .34), (0, -.075, -.18), bevel=.012)


def _shotgunner(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Kaptur: wysoki, opadajacy na plecy, z ciemna twarza i zielonym swiatlem portowym.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.16, .17, .19)), RED, (0, .03, .1))
    piece("hood_tail", HEAD, api._enemy_spike(.2, .11), RED, (0, .14, .07), (-95, 0, 0))
    plate("face_dark", HEAD, (.15, .04, .15), (0, -.125, .09), mat=DARK, bevel=0)
    plate("visor", HEAD, (.13, .03, .024), (0, -.148, .11), True, .004)
    plate("port_light", HEAD, (.025, .03, .03), (.09, -.12, .2), mat=GREEN, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.1, .1, .14, sides=8), DARK, (0, .01, .06))
    plate("collar_up", CHEST, (.4, .12, .16), (0, .03, .18), mat=DARK, bevel=0, taper=(1.2, 1.0))
    plate("chest_plate", CHEST, (.3, .09, .28), (0, -.1, -.03), bevel=.012)
    plate("back_plate", CHEST, (.3, .07, .3), (0, .12, -.035), bevel=.012)
    plate("abdomen_plate", BELLY, (.26, .07, .15), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.07, .02, .045), (0, -.2, .085), True, 0)
    # Dlugi plaszcz portowy do kostek z zielona lamowka.
    plate("coat_back", HIPS, (.5, .045, 1.06), (0, .17, -.55), mat=DARK, bevel=0, taper=(.6, 1.0))
    plate("coat_front_L", HIPS, (.17, .03, .98), (.1, -.155, -.53), mat=DARK, bevel=0, taper=(.8, 1.0))
    plate("coat_front_R", HIPS, (.17, .03, .98), (-.1, -.155, -.53), mat=DARK, bevel=0, taper=(.8, 1.0))
    for side, sign in (("L", 1), ("R", -1)):
        plate("coat_side_" + side, HIPS, (.035, .34, .95), (sign * .21, 0, -.52), mat=DARK, bevel=0, taper=(1.0, .7))
        plate("coat_edge_" + side, HIPS, (.022, .035, .9), (sign * .18, -.158, -.55), mat=GREEN,
              bevel=0)
    plate("coat_hem", HIPS, (.55, .05, .04), (0, .17, -1.05), mat=GREEN, bevel=0)
    # Pas z nabojami na skos przez piers.
    piece("bandolier", CHEST, api.bm_box(.07, .02, .62), DARK, (0, -.165, -.04), (0, -38, 0))
    for i in range(6):
        t = (i - 2.5) * .085
        piece(f"shell_{i}", CHEST, api.bm_prism(.075, .02, .02, sides=6, top_at_origin=False),
              AMBER, (-math.sin(math.radians(38)) * t, -.185, -.04 + math.cos(math.radians(38)) * t))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .14, .08)), DARK, (sign * .06, 0, .06))
        plate("bracer_" + side, fore, (.18, .1, .1), (sign * .14, 0, 0), bevel=.01)
        plate("shin_plate_" + side, shin, (.11, .07, .2), (0, -.06, -.17), bevel=.008)


def _pistolero(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Kapelusz z szerokim rondem i biala opaska; twarz zakryta bandana.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.1, .12, .13)), RED, (0, .01, .09))
    piece("hat_brim", HEAD, api.bm_prism(.02, .3, .3, sides=14, top_at_origin=False), RED, (0, .0, .19))
    piece("hat_crown", HEAD, api.bm_prism(.16, .09, .12, sides=10, top_at_origin=False, offset=(0, 0, .08)), RED,
          (0, .0, .2))
    piece("hat_band", HEAD, api.bm_prism(.035, .125, .125, sides=10, top_at_origin=False), SHELL, (0, .0, .205))
    plate("visor", HEAD, (.13, .03, .016), (0, -.118, .115), True, .004)
    plate("bandana", HEAD, (.12, .04, .07), (0, -.1, .035), mat=SHELL, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.09, .07, .085, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.22, .07, .24), (0, -.1, -.03), bevel=.008, taper=(1.1, 1.0))
    plate("back_plate", CHEST, (.2, .05, .24), (0, .11, -.03), bevel=.008)
    plate("abdomen_plate", BELLY, (.2, .06, .13), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .15, .15, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.08, .02, .05), (0, -.2, .085), mat=SHELL, bevel=0)
    # Poncho na barkach.
    plate("poncho", CHEST, (.62, .4, .06), (0, 0, .13), mat=DARK, bevel=0, taper=(.8, .85))
    plate("poncho_trim", CHEST, (.64, .42, .02), (0, 0, .09), mat=SHELL, bevel=0)
    # Dlugi, rozpiety plaszcz: plecy, boki i dwa osobne przody z przerwa na srodku.
    plate("coat_back", HIPS, (.42, .035, 1.0), (0, .16, -.53), mat=DARK, bevel=0, taper=(.7, 1.0))
    for side, sign in (("L", 1), ("R", -1)):
        plate("coat_front_" + side, HIPS, (.13, .03, .95), (sign * .15, -.15, -.5), mat=DARK, bevel=0, taper=(.8, 1.0))
        plate("coat_trim_" + side, HIPS, (.022, .035, .9), (sign * .08, -.152, -.5), mat=SHELL, bevel=0)
        plate("coat_side_" + side, HIPS, (.03, .3, .9), (sign * .18, 0, -.5), mat=DARK, bevel=0, taper=(1.0, .8))
        plate("holster_" + side, HIPS, (.06, .06, .2), (sign * .21, -.04, -.12), mat=DARK, bevel=0)
    # Dlugi szal z tylu.
    piece("scarf", CHEST, _panel(.02, [(-.05, 0), (.05, 0), (.04, -.6), (-.04, -.6)]), SHELL, (0, .17, .12))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        plate("bracer_" + side, fore, (.14, .08, .08), (sign * .14, 0, 0), bevel=.008)
        plate("shin_plate_" + side, shin, (.09, .05, .22), (0, -.055, -.17), bevel=.008)
        plate("boot_cuff_" + side, shin, (.12, .12, .05), (0, 0, -.3), mat=SHELL, bevel=0)


def _poisoner(api, plate, piece, at):
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Maska gazowa: bialy kaptur, wielki filtr z przodu, dwa zielone gogle.
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.135, .15, .155)), SHELL, (0, .015, .105))
    piece("mask_filter", HEAD, api.bm_prism(.12, .075, .085, sides=10, axis="Y", top_at_origin=False), DARK,
          (0, -.185, .03))
    piece("filter_cap", HEAD, api.bm_prism(.035, .055, .075, sides=10, axis="Y", top_at_origin=False), GREEN,
          (0, -.265, .03))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("goggle_" + label, HEAD, api.bm_prism(.04, .05, .05, sides=8, axis="Y", top_at_origin=False), GREEN,
              (sign * .062, -.14, .14))
    plate("visor", HEAD, (.15, .03, .018), (0, -.14, .085), True, .004)
    piece("collar", "DEF-neck", api.bm_prism(.09, .09, .11, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.3, .09, .27), (0, -.1, -.03), mat=SHELL, bevel=.02)
    plate("abdomen_plate", BELLY, (.24, .07, .14), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.07, .02, .045), (0, -.2, .085), True, 0)
    # Fartuch ochronny do kolan z zielona lamowka.
    plate("apron", HIPS, (.3, .03, .62), (0, -.15, -.33), mat=SHELL, bevel=0, taper=(.8, 1.0))
    plate("apron_hem", HIPS, (.31, .035, .03), (0, -.152, -.62), mat=GREEN, bevel=0)
    # Dwa wysokie kanistry z trucizna na plecach, trzeci maly, zielone zakrywki i opaski.
    for sign, label, height in ((-1, "R", .62), (1, "L", .62)):
        piece("tank_" + label, CHEST, api.bm_prism(height, .095, .095, sides=10, top_at_origin=False,
                                                  offset=(0, 0, height / 2)), SHELL, (sign * .11, .27, -.3))
        piece("tank_cap_" + label, CHEST, api.bm_ico(.1, subdiv=1, scale=(1, 1, .7)), GREEN,
              (sign * .11, .27, -.3 + height))
        piece("tank_band_" + label, CHEST, api.bm_prism(.05, .1, .1, sides=10, top_at_origin=False), GREEN,
              (sign * .11, .27, -.3 + height * .55))
    piece("tank_mid", CHEST, api.bm_prism(.4, .07, .07, sides=8, top_at_origin=False, offset=(0, 0, .2)), DARK,
          (0, .32, -.3))
    plate("tank_rack", CHEST, (.34, .06, .3), (0, .2, -.1), mat=DARK, bevel=0)
    # Waz z filtra przez ramie do kanistrow.
    _hose(api, piece, CHEST, at, None, [
        ("DEF-head", (.0, -.2, -.06)), ("DEF-head", (.12, -.16, -.1)), ("DEF-head", (.19, -.05, -.12)),
        ("DEF-head", (.19, .1, -.07)), ("DEF-head", (.12, .2, -.1))], DARK, .02, "hose")
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.11, .13, .07)), SHELL, (sign * .06, 0, .06))
        plate("glove_" + side, fore, (.2, .13, .13), (sign * .14, 0, 0), mat=GREEN, bevel=.01)
        plate("shin_plate_" + side, shin, (.12, .07, .26), (0, -.06, -.17), mat=SHELL, bevel=.01)
        plate("boot_" + side, shin, (.14, .12, .1), (0, -.01, -.33), mat=DARK, bevel=0)



# --------------------------------------------------------------------------- B-Z11: mechaniki wrogow

def _bomber(api, plate, piece, at):
    """Kamikadze (Bulwar): gruby saper z beczkami ladunkow na plecach, pasami ladunkow i migajacymi diodami."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Garnkowaty hełm z szeroką szybą i diodą ostrzegawczą na szczycie.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.155, .165, .14)), RED, (0, .01, .09))
    plate("visor", HEAD, (.22, .03, .045), (0, -.16, .1), True, .006)
    plate("jaw_guard", HEAD, (.17, .06, .08), (0, -.105, .035), mat=DARK, bevel=.01, taper=(1.2, 1.0))
    piece("beacon_base", HEAD, api.bm_prism(.05, .04, .05, sides=6, top_at_origin=False), DARK, (0, .0, .245))
    piece("beacon", HEAD, api.bm_ico(.045, subdiv=1), GLOW, (0, .0, .3))
    piece("collar", "DEF-neck", api.bm_prism(.09, .12, .14, sides=8), DARK, (0, .01, .06))
    # Gruby tulow: szeroki kamizelkowy pancerz (~x1,3) i wydatny brzuch, zeby z frontu nie przypominal Szturmowca.
    plate("chest_plate", CHEST, (.64, .2, .36), (0, -.12, -.035), bevel=.025, taper=(1.05, 1.0))
    plate("abdomen_plate", BELLY, (.46, .13, .19), (0, -.15, .04), mat=DARK, bevel=.012)
    plate("vest_flank_L", CHEST, (.1, .26, .34), (.34, -.04, -.035), mat=DARK, bevel=.015)
    plate("vest_flank_R", CHEST, (.1, .26, .34), (-.34, -.04, -.035), mat=DARK, bevel=.015)
    # Bandolier na piersi: trzy poziome, grube ladunki z duzymi diodami (migaja w zapowiedzi).
    for i, x in enumerate((-.17, 0, .17)):
        piece(f"chest_charge_{i}", CHEST, api.bm_prism(.15, .06, .06, sides=8, top_at_origin=False), RED,
              (x, -.27, .06), (0, 0, 0))
        piece(f"chest_diode_{i}", CHEST, api.bm_box(.07, .04, .07), GLOW, (x, -.31, .06))
    # Dwie boczne beczki wystajace ponad barki i na boki, widoczne z frontu.
    for sign, label in ((-1, "R"), (1, "L")):
        height = .9
        piece("side_barrel_" + label, CHEST, api.bm_prism(height, .12, .12, sides=10, top_at_origin=False,
                                                        offset=(0, 0, height / 2)), RED, (sign * .43, -.02, -.3))
        piece("side_barrel_cap_" + label, CHEST, api.bm_ico(.12, subdiv=1, scale=(1, 1, .5)), DARK,
              (sign * .43, -.02, -.3 + height))
        for k, f in enumerate((.2, .55, .9)):
            piece(f"side_barrel_ring_{label}{k}", CHEST, api.bm_prism(.035, .128, .128, sides=10, top_at_origin=False),
                  GLOW if k == 1 else DARK, (sign * .43, -.02, -.3 + height * f))
    # Dwa skrzyzowane pasy z walcami ladunkow; kazdy walec ma swiecacy koniec (dioda).
    for sign, label in ((-1, "R"), (1, "L")):
        piece("strap_" + label, CHEST, api.bm_box(.07, .025, .6), DARK, (0, -.19, -.03), (0, sign * 33, 0))
        for i, t in enumerate((-.2, 0, .2)):
            x, z = sign * t * .62 * math.sin(math.radians(33)) * 1.7, -.03 + t * .6 * math.cos(math.radians(33)) * .9
            piece(f"charge_{label}{i}", CHEST, api.bm_prism(.15, .034, .034, sides=6, top_at_origin=False), RED,
                  (x, -.215, z), (0, 90, 0))
            piece(f"charge_diode_{label}{i}", CHEST, api.bm_box(.03, .03, .03), GLOW, (x, -.255, z))
    # Beczki ladunkow na plecach: dwie grube, wystaja ponad barki; pas i swiecace obreczki.
    for sign, label in ((-1, "R"), (1, "L")):
        height = .8
        piece("barrel_" + label, CHEST, api.bm_prism(height, .135, .135, sides=10, top_at_origin=False,
                                                    offset=(0, 0, height / 2)), RED, (sign * .15, .24, -.34))
        piece("barrel_cap_" + label, CHEST, api.bm_ico(.135, subdiv=1, scale=(1, 1, .5)), DARK,
              (sign * .15, .24, -.34 + height))
        for k, f in enumerate((.18, .5, .82)):
            piece(f"barrel_ring_{label}{k}", CHEST, api.bm_prism(.035, .142, .142, sides=10, top_at_origin=False),
                  GLOW if k == 1 else DARK, (sign * .15, .24, -.34 + height * f))
    plate("barrel_rack", CHEST, (.46, .07, .5), (0, .16, -.2), mat=DARK, bevel=0)
    plate("back_plate", CHEST, (.4, .06, .3), (0, .11, -.03), bevel=.015)
    # Pas z ladunkami wokol bioder: krotkie walce stojace pionowo, co jeden z diodą.
    piece("belt", HIPS, api.bm_prism(.08, .2, .2, sides=10), DARK, (0, -.03, .12))
    for i in range(8):
        a = math.radians(i * 45 + 22.5)
        x, y = math.sin(a) * .235, -math.cos(a) * .235
        piece(f"belt_charge_{i}", HIPS, api.bm_prism(.14, .035, .035, sides=6, top_at_origin=False), RED,
              (x, y, .03))
        if i % 2 == 0:
            piece(f"belt_diode_{i}", HIPS, api.bm_box(.028, .028, .028), GLOW, (x, y, .115))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.14, .14, .1)), RED, (sign * .07, 0, .07))
        plate("bracer_" + side, fore, (.2, .13, .13), (sign * .13, 0, 0), bevel=.012)
        plate("bracer_stripe_" + side, fore, (.03, .14, .14), (sign * .21, 0, 0), True, 0)
        plate("thigh_plate_" + side, thigh, (.2, .13, .3), (0, -.095, -.17), bevel=.012)
        plate("knee_pad_" + side, shin, (.17, .13, .13), (0, -.09, -.01), bevel=.012)
        plate("shin_plate_" + side, shin, (.17, .1, .3), (0, -.07, -.17), bevel=.012)


def _leaper(api, plate, piece, at):
    """Skoczek (Kurogane): smukly, dlugie nogi ze sprezynami i tlokami w lydkach, ogon-przeciwwaga, bursztynowe akcenty."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Waska glowa z dziobem pochylona do przodu i bursztynowym grzebieniem.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.1, .15, .13)), RED, (0, -.005, .1))
    plate("visor", HEAD, (.13, .03, .018), (0, -.145, .115), True, .004)
    piece("beak", HEAD, api._enemy_spike(.2, .07), RED, (0, -.1, .07), (102, 0, 0))
    piece("crest", HEAD, api._enemy_fin([(.06, .12), (.15, .2), (.34, .16), (.5, -.04), (.2, .02)], .03), AMBER,
          (0, .03, 0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .07, .09, sides=8), DARK, (0, .01, .06))
    plate("abdomen_plate", BELLY, (.2, .06, .14), (0, -.11, .04), mat=DARK, bevel=.01)
    plate("chest_plate", CHEST, (.2, .08, .26), (0, -.1, -.03), bevel=.015, taper=(1.15, 1.0))
    plate("chest_light", CHEST, (.02, .012, .18), (0, -.145, -.02), True, 0)
    plate("back_plate", CHEST, (.19, .05, .25), (0, .11, -.03), bevel=.012)
    piece("belt", HIPS, api.bm_prism(.06, .14, .14, sides=8), DARK, (0, -.03, .12))
    # Ogon-przeciwwaga: plaska plyta od krzyza w tyl i w gore, z bursztynowa krawedzia.
    tail = [(0, 0), (.16, .02), (.5, .16), (.78, .34), (.5, .12), (.18, -.04)]
    piece("tail", HIPS, api._enemy_fin(tail, .05), DARK, (0, .12, .05), (0, 0, 0))
    plate("tail_edge", HIPS, (.016, .6, .02), (0, .46, .17), mat=AMBER, bevel=0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        foot, toe = f"DEF-foot.{side}", f"DEF-toe.{side}"
        plate("shoulder_pad_" + side, upper, (.08, .13, .035), (sign * .06, 0, .06), bevel=.008, taper=(.8, .9))
        plate("bracer_" + side, fore, (.13, .07, .07), (sign * .13, 0, 0), bevel=.01)
        plate("bracer_stripe_" + side, fore, (.02, .075, .075), (sign * .2, 0, 0), mat=AMBER, bevel=0)
        # Waskie uda, wielkie tloki: pret z przodu lydki, cylinder pod kolanem, sprezyna z tylu.
        plate("thigh_plate_" + side, thigh, (.11, .08, .26), (0, -.07, -.17), bevel=.01)
        piece("piston_rod_" + side, shin, api.bm_prism(.46, .016, .016, sides=6, top_at_origin=False,
                                                       offset=(0, 0, 0)), DARK, (0, -.085, -.2))
        piece("piston_cyl_" + side, shin, api.bm_prism(.26, .035, .04, sides=8, top_at_origin=False), RED,
              (0, -.085, -.08))
        for k in range(7):
            piece(f"spring_{side}{k}", shin, api.bm_prism(.03, .1, .1, sides=8, top_at_origin=False),
                  AMBER if k % 2 else DARK, (0, .09, -.04 - k * .052))
        plate("knee_pad_" + side, shin, (.1, .07, .09), (0, -.08, .01), bevel=.012)
        # Dlugie stopy-sprezyny: plaskie palce wysuniete do przodu i piety w tyl.
        plate("foot_blade_" + side, toe, (.1, .38, .035), (0, -.08, .01), bevel=.008, taper=(.8, .6))
        plate("heel_spur_" + side, foot, (.07, .14, .04), (0, .12, -.06), mat=AMBER, bevel=0)


def _ram(api, plate, piece, at):
    """Taran (Bulwar): pochylony byk — klinowy helm, ogromny pancerz barkowy, wąskie nogi, bursztynowe pasy ostrzegawcze."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Helm-klin: nisko osadzony, z masywnym zebem taranu wysunietym przed twarz.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.14, .15, .11)), RED, (0, .0, .07))
    piece("wedge", HEAD, api._enemy_spike(.4, .15), RED, (0, -.08, .08), (92, 0, 45))
    piece("wedge_edge", HEAD, api._enemy_spike(.42, .03, sides=4), AMBER, (0, -.09, .11), (92, 0, 45))
    plate("visor", HEAD, (.17, .03, .02), (0, -.145, .1), True, .005)
    piece("collar", "DEF-neck", api.bm_prism(.08, .15, .17, sides=8), DARK, (0, .01, .05))
    # Ogromny jarzmo-pancerz barkowy: plyta ponad barkami, kopuly barkow i garb karku.
    plate("yoke", CHEST, (.86, .34, .17), (0, -.02, .14), bevel=.03, taper=(.9, .9))
    plate("yoke_stripe", CHEST, (.84, .02, .05), (0, -.2, .14), mat=AMBER, bevel=0)
    plate("hunch", CHEST, (.44, .22, .16), (0, .1, .22), bevel=.02, taper=(.8, .8))
    plate("chest_plate", CHEST, (.4, .14, .3), (0, -.1, -.06), bevel=.02, taper=(1.15, 1.0))
    # Zderzak na piersi: dwie poprzeczki z bursztynowym znakiem ostrzegawczym.
    plate("bumper", CHEST, (.44, .05, .06), (0, -.19, -.1), mat=DARK, bevel=0)
    for i, x in enumerate((-.14, 0, .14)):
        plate(f"hazard_{i}", CHEST, (.05, .012, .05), (x, -.222, -.1), mat=AMBER, bevel=0)
    plate("chest_light", CHEST, (.03, .012, .15), (0, -.175, .0), True, 0)
    plate("back_plate", CHEST, (.34, .08, .3), (0, .12, -.06), bevel=.015)
    plate("abdomen_plate", BELLY, (.22, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .15, .15, sides=8), DARK, (0, -.03, .12))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("pauldron_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.2, .2, .15)), RED, (sign * .08, 0, .08))
        plate("pauldron_ring_" + side, upper, (.022, .34, .26), (sign * .17, 0, .08), mat=AMBER, bevel=0)
        plate("gauntlet_" + side, fore, (.28, .19, .19), (sign * .15, 0, 0), bevel=.015)
        # Waskie nogi: tylko goly kolan i waska golen.
        plate("knee_pad_" + side, shin, (.1, .08, .1), (0, -.065, -.01), bevel=.01)
        plate("shin_plate_" + side, shin, (.08, .05, .26), (0, -.055, -.17), bevel=.01)


# --------------------------------------------------------------------------- B-Z14: wrogowie z ladunkami

def _limbs(api, plate):
    """Wspolne plyty rak i nog (barki, przedramiona, uda, golenie) dla wrogow z ladunkami."""
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        plate("bracer_" + side, fore, (.19, .12, .12), (sign * .13, 0, 0), bevel=.01)
        plate("thigh_plate_" + side, thigh, (.2, .13, .3), (0, -.095, -.17), bevel=.012)
        plate("knee_pad_" + side, shin, (.17, .13, .13), (0, -.09, -.01), bevel=.012)
        plate("shin_plate_" + side, shin, (.15, .1, .28), (0, -.07, -.17), bevel=.012)


def _grenadier(api, plate, piece, at):
    """Granatnik (Bulwar): krepy, dwa skrzyzowane pasy granatow na piersi, pas granatow wokol bioder, ciezki plecak."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK

    def grenade(name, bone, offset, mat=RED, r=.05):
        piece(name, bone, api.bm_ico(r, subdiv=1), mat, offset)
        piece(name + "_pin", bone, api.bm_box(.03, .03, .03), AMBER, (offset[0], offset[1], offset[2] + r))

    # Garnkowaty helm z goglami i ciezka szczeka.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.16, .17, .15)), RED, (0, .01, .09))
    plate("visor", HEAD, (.23, .03, .05), (0, -.16, .1), True, .006)
    plate("goggle_strap", HEAD, (.3, .2, .03), (0, -.02, .1), mat=AMBER, bevel=0)
    plate("jaw_guard", HEAD, (.19, .07, .09), (0, -.105, .035), mat=DARK, bevel=.01, taper=(1.2, 1.0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .12, .14, sides=8), DARK, (0, .01, .06))
    # Szeroki tulow kamizelki.
    plate("chest_plate", CHEST, (.58, .17, .36), (0, -.115, -.035), bevel=.022, taper=(1.05, 1.0))
    plate("abdomen_plate", BELLY, (.4, .11, .18), (0, -.14, .04), mat=DARK, bevel=.012)
    # Dwa skrzyzowane pasy: po pieciu granatow, z lewej na prawa i odwrotnie.
    for sign, label in ((-1, "R"), (1, "L")):
        piece("strap_" + label, CHEST, api.bm_box(.07, .025, .66), DARK, (0, -.205, -.03), (0, sign * 36, 0))
        for i in range(5):
            t = (i - 2) * .13
            x = sign * t * math.sin(math.radians(36)) * 1.9
            z = -.03 + t * math.cos(math.radians(36)) * 1.0
            grenade(f"chest_grenade_{label}{i}", CHEST, (x, -.255, z), RED if i % 2 else AMBER)
    # Pas z granatami wokol bioder.
    piece("belt", HIPS, api.bm_prism(.08, .2, .2, sides=10), DARK, (0, -.03, .12))
    for i in range(8):
        a = math.radians(i * 45 + 22.5)
        grenade(f"belt_grenade_{i}", HIPS, (math.sin(a) * .24, -math.cos(a) * .24, .02), RED, .045)
    # Ciezki plecak: szeroka skrzynia z pokrywa, trzy granaty na wierzchu i uchwyty.
    piece("pack", CHEST, api.bm_box(.6, .34, .5, bevel=.015), DARK, (0, .27, -.1))
    piece("pack_lid", CHEST, api.bm_box(.64, .38, .08, bevel=.01), RED, (0, .27, .17))
    for i, x in enumerate((-.19, 0, .19)):
        piece(f"pack_strap_{i}", CHEST, api.bm_box(.06, .4, .52), AMBER, (x, .27, -.1))
        grenade(f"pack_grenade_{i}", CHEST, (x, .27, .27), RED, .065)
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.14, .14, .1)), RED, (sign * .07, 0, .07))
    _limbs(api, plate)


def _mortarman(api, plate, piece, at):
    """Mozdzierzowiec (Orbis: biel i zielen): pochylony, rura mozdzierza nad glowa na plecach, antena, dwojnog."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Waski helm z soczewka dalmierza po jednej stronie i wysoka antena z zielona diodą.
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.13, .15, .13)), SHELL, (0, .01, .09))
    plate("visor", HEAD, (.15, .03, .03), (0, -.15, .11), True, .005)
    piece("lens", HEAD, api.bm_prism(.1, .035, .045, sides=8, axis="Y", top_at_origin=False),
          DARK, (.09, -.14, .12))
    piece("lens_glow", HEAD, api.bm_ico(.03, subdiv=1), GREEN, (.09, -.245, .12))
    piece("helmet_antenna", HEAD, api._enemy_spike(.62, .02), SHELL, (-.08, .06, .18), (-8, 0, 0))
    piece("helmet_antenna_tip", HEAD, api.bm_ico(.035, subdiv=1), GREEN, (-.08, .09, .8))
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .12, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.34, .1, .3), (0, -.105, -.03), mat=SHELL, bevel=.015)
    plate("chest_stripe", CHEST, (.04, .02, .3), (.09, -.165, -.03), mat=GREEN, bevel=0)
    plate("back_plate", CHEST, (.34, .09, .32), (0, .12, -.035), mat=SHELL, bevel=.015)
    plate("abdomen_plate", BELLY, (.24, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    # Rura mozdzierza: dluga, odchylona do tylu, wystaje ponad glowe; podstawa na plecach, zielone obreczki.
    tilt = (-14, 0, 0)
    piece("tube_cradle", CHEST, api.bm_box(.3, .2, .2, bevel=.012), DARK, (0, .24, -.08))
    height = 1.15
    piece("tube", CHEST, api.bm_prism(height, .1, .115, sides=12, top_at_origin=False,
                                      offset=(0, 0, height / 2)), SHELL, (0, .26, -.12), tilt)
    for k, f in enumerate((.12, .5, .9)):
        piece(f"tube_ring_{k}", CHEST, api.bm_prism(.04, .125, .125, sides=12, top_at_origin=False),
              GREEN if k != 1 else DARK, (0, .26 + math.sin(math.radians(14)) * height * f * 1.0 * 1.0,
                                           -.12 + math.cos(math.radians(14)) * height * f), tilt)
    piece("tube_muzzle", CHEST, api.bm_prism(.07, .15, .115, sides=12, top_at_origin=False),
          DARK, (0, .26 + math.sin(math.radians(14)) * height, -.12 + math.cos(math.radians(14)) * height), tilt)
    # Dwojnog zlozony wzdluz rury.
    for sign in (-1, 1):
        piece(f"bipod_{sign}", CHEST, api._enemy_spike(.7, .03), DARK, (sign * .1, .27, .05), (-6, sign * 12, 0))
    # Antena plecakowa.
    piece("pack_antenna", CHEST, api._enemy_spike(.8, .02), DARK, (.16, .2, .1), (-4, 6, 0))
    piece("pack_antenna_tip", CHEST, api.bm_ico(.03, subdiv=1), GLOW, (.17, .205, .9))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        plate("shoulder_pad_" + side, upper, (.2, .2, .1), (sign * .1, 0, .09), mat=SHELL, bevel=.012)
    _limbs(api, plate)


def _rocketeer(api, plate, piece, at):
    """Rakietnik (Bulwar): helm z szerokim wizjerem, duzy naramiennik pod wyrzutnia, dwie rakiety sterczace z plecaka."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_box(.3, .31, .26, bevel=.03, taper_top=(.92, .9)), RED, (0, .01, .12))
    plate("visor", HEAD, (.26, .03, .06), (0, -.15, .115), True, .006)
    plate("visor_frame", HEAD, (.29, .035, .09), (0, -.148, .115), mat=AMBER, bevel=0)
    plate("jaw_guard", HEAD, (.2, .08, .1), (0, -.1, .03), mat=DARK, bevel=.01, taper=(1.15, 1.0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .12, .15, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.44, .13, .34), (0, -.108, -.035), bevel=.02, taper=(1.06, 1.0))
    plate("chest_band", CHEST, (.46, .14, .05), (0, -.108, -.12), mat=AMBER, bevel=0)
    plate("abdomen_plate", BELLY, (.3, .09, .16), (0, -.125, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.08, .18, .18, sides=8), DARK, (0, -.03, .12))
    # Plecak-magazyn z dwiema rakietami sterczacymi ponad barki (stozki nosow z bursztynowa obrecza).
    piece("pack", CHEST, api.bm_box(.52, .3, .46, bevel=.012), DARK, (0, .27, -.1))
    for sign, label in ((-1, "R"), (1, "L")):
        body_h = .6
        piece("rocket_" + label, CHEST, api.bm_prism(body_h, .075, .075, sides=10, top_at_origin=False,
                                                     offset=(0, 0, body_h / 2)), DARK, (sign * .14, .27, .1))
        piece("rocket_band_" + label, CHEST, api.bm_prism(.04, .082, .082, sides=10, top_at_origin=False),
              AMBER, (sign * .14, .27, .1 + body_h * .55))
        piece("rocket_nose_" + label, CHEST, api._enemy_spike(.3, .075, sides=10), RED,
              (sign * .14, .27, .1 + body_h))
        piece("rocket_tip_" + label, CHEST, api.bm_ico(.03, subdiv=1), GLOW, (sign * .14, .27, .1 + body_h + .3))
    # Ogromny naramiennik pod wyrzutnia (prawe ramie) i lzejszy lewy.
    piece("pauldron_R", "DEF-upper_arm.R", api.bm_ico(1, subdiv=2, scale=(.2, .2, .15)), RED, (-.08, 0, .09))
    plate("pauldron_ring_R", "DEF-upper_arm.R", (.022, .34, .26), (-.17, 0, .09), mat=AMBER, bevel=0)
    piece("pauldron_L", "DEF-upper_arm.L", api.bm_ico(1, subdiv=2, scale=(.13, .14, .1)), RED, (.07, 0, .07))
    _limbs(api, plate)


def _minelayer(api, plate, piece, at):
    """Minerka (Bulwar): lekka, w plaszczu; skrzynki z minami na pasie i udach, stos plaskich min na plecach."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK

    def mine(name, bone, offset, rot=(0, 0, 0), r=.13):
        piece(name, bone, api.bm_prism(.05, r, r, sides=12, top_at_origin=False), RED, offset, rot)
        piece(name + "_ring", bone, api.bm_prism(.012, r * .92, r * .92, sides=12, top_at_origin=False), AMBER,
              (offset[0], offset[1], offset[2] + .04), rot)

    # Czapka z daszkiem, gogle, szalik.
    piece("cap", HEAD, api.bm_ico(1, subdiv=2, scale=(.145, .155, .1)), DARK, (0, .01, .15))
    plate("cap_brim", HEAD, (.2, .12, .02), (0, -.14, .1), mat=RED, bevel=0)
    plate("visor", HEAD, (.17, .03, .035), (0, -.152, .07), True, .005)
    piece("collar", "DEF-neck", api.bm_prism(.1, .1, .14, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.3, .09, .28), (0, -.1, -.03), bevel=.012)
    plate("abdomen_plate", BELLY, (.26, .07, .15), (0, -.12, .04), mat=DARK, bevel=0)
    # Plaszcz do kolan z bursztynowa lamowka.
    plate("coat_back", HIPS, (.46, .04, .62), (0, .17, -.32), mat=DARK, bevel=0, taper=(.7, 1.0))
    plate("coat_front_L", HIPS, (.15, .03, .56), (.1, -.155, -.3), mat=DARK, bevel=0, taper=(.8, 1.0))
    plate("coat_front_R", HIPS, (.15, .03, .56), (-.1, -.155, -.3), mat=DARK, bevel=0, taper=(.8, 1.0))
    plate("coat_hem", HIPS, (.5, .045, .035), (0, .17, -.62), mat=AMBER, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    # Skrzynki min: dwie na pasie z przodu, po jednej na udzie; z boku widac stos krazkow.
    for sign, label in ((-1, "R"), (1, "L")):
        piece("belt_crate_" + label, HIPS, api.bm_box(.16, .1, .12, bevel=.008), DARK, (sign * .2, -.14, .04))
        piece("belt_crate_lid_" + label, HIPS, api.bm_box(.17, .11, .02), AMBER, (sign * .2, -.14, .11))
        mine("thigh_mine_" + label, f"DEF-thigh.{label}", (sign * .13, -.07, -.1), (0, 90, 0), .09)
    # Stos plaskich min na plecach, ustawiony pionowo jak talerze w stojaku.
    piece("rack", CHEST, api.bm_box(.34, .26, .08, bevel=.01), DARK, (0, .2, -.2))
    for i in range(5):
        mine(f"back_mine_{i}", CHEST, (0, .22, -.15 + i * .05), (-90, 0, 0), .17) if False else \
            mine(f"back_mine_{i}", CHEST, (-.14 + i * .07, .22, -.05), (0, 90, 0), .2)
    piece("back_diode", CHEST, api.bm_ico(.03, subdiv=1), GLOW, (0, .3, .22))
    for side, sign in (("L", 1), ("R", -1)):
        upper, shin = f"DEF-upper_arm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .14, .08)), DARK, (sign * .06, 0, .06))
        plate("bracer_" + side, f"DEF-forearm.{side}", (.18, .1, .1), (sign * .14, 0, 0), bevel=.01)
        plate("shin_plate_" + side, shin, (.11, .07, .2), (0, -.06, -.17), bevel=.008)


# --------------------------------------------------------------------------- B-Z15: wsparcie

def _support_limbs(api, plate, mat, glove, shin_mat=None):
    """Wspolne plyty rak i nog wspierajacych: naramienniki z pancerza, przedramiona, golenie."""
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        plate("bracer_" + side, fore, (.17, .11, .11), (sign * .13, 0, 0), mat=glove, bevel=.01)
        plate("thigh_plate_" + side, thigh, (.17, .11, .26), (0, -.09, -.17), mat=mat, bevel=.01)
        plate("shin_plate_" + side, shin, (.13, .08, .26), (0, -.065, -.17), mat=shin_mat or mat, bevel=.01)


def _warden(api, plate, piece, at):
    """Oslaniacz (Orbis: biel i zielen): smukly, wielki pionowy dysk-emiter na plecach tworzy aureole nad barkami."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.125, .145, .155)), SHELL, (0, .01, .105))
    plate("visor", HEAD, (.15, .03, .028), (0, -.145, .115), mat=GREEN, bevel=.005)
    plate("helmet_crest", HEAD, (.025, .2, .06), (0, 0, .255), mat=GREEN, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.09, .08, .1, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.32, .1, .3), (0, -.105, -.03), mat=SHELL, bevel=.018)
    plate("chest_stripe", CHEST, (.045, .02, .3), (0, -.165, -.03), mat=GREEN, bevel=0)
    plate("chest_emitter", CHEST, (.1, .03, .1), (0, -.175, .05), mat=GREEN, bevel=.005)
    plate("abdomen_plate", BELLY, (.24, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    # Dysk-emiter: pionowy bialy talerz z zielona obrecza i jasnym rdzeniem; wystaje ponad barki.
    piece("emitter_mount", CHEST, api.bm_box(.12, .22, .34, bevel=.01), DARK, (0, .17, .04))
    piece("emitter_rim", CHEST, api.bm_prism(.03, .46, .46, sides=20, axis="Y", top_at_origin=False), GREEN,
          (0, .32, .34))
    piece("emitter_disc", CHEST, api.bm_prism(.06, .42, .42, sides=20, axis="Y", top_at_origin=False), SHELL,
          (0, .29, .34))
    piece("emitter_dish", CHEST, api.bm_prism(.05, .26, .26, sides=16, axis="Y", top_at_origin=False), DARK,
          (0, .325, .34))
    piece("emitter_core", CHEST, api.bm_ico(.12, subdiv=1), GREEN, (0, .35, .34))
    for k, angle in enumerate((0, 90, 180, 270)):
        a = math.radians(angle)
        piece(f"emitter_node_{k}", CHEST, api.bm_ico(.038, subdiv=1), GREEN,
              (math.sin(a) * .46, .29, .34 + math.cos(a) * .46))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        plate("shoulder_pad_" + side, upper, (.17, .17, .09), (sign * .09, 0, .08), mat=SHELL, bevel=.012)
        plate("shoulder_line_" + side, upper, (.172, .172, .02), (sign * .09, 0, .135), mat=GREEN, bevel=0)
    _support_limbs(api, plate, SHELL, GREEN)


def _signaler(api, plate, piece, at):
    """Sygnalista (Kurogane: bursztyn): wysoki drag ze sztandarem na plecach, megafon w rece, szewrony na piersi."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.14, .15, .14)), DARK, (0, .01, .1))
    plate("visor", HEAD, (.2, .03, .04), (0, -.15, .105), mat=AMBER, bevel=.006)
    plate("helmet_crest", HEAD, (.035, .22, .07), (0, 0, .255), mat=AMBER, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .12, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.42, .12, .32), (0, -.11, -.03), mat=DARK, bevel=.015)
    for k in range(3):
        plate(f"chest_chevron_{k}", CHEST, (.26, .025, .045), (0, -.178, .05 - k * .085), mat=AMBER, bevel=0)
    plate("abdomen_plate", BELLY, (.28, .08, .16), (0, -.125, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    plate("sash", HIPS, (.08, .03, .5), (.1, -.17, -.12), mat=AMBER, bevel=0)
    # Sztandar: dluga zerdz na plecach z szerokim, bursztynowym proporcem po lewej stronie, widocznym z frontu.
    height = 1.7
    piece("flag_pole", CHEST, api.bm_prism(height, .016, .02, sides=6, top_at_origin=False, offset=(0, 0, height / 2)),
          DARK, (.14, .2, -.42))
    piece("flag_finial", CHEST, api.bm_ico(.045, subdiv=1), AMBER, (.14, .2, -.42 + height + .03))
    piece("flag_cloth", CHEST, _panel(.025, [(0, 0), (.62, .035), (.55, .2), (.62, .36), (0, .4)]), AMBER,
          (.15, .2, -.42 + height - .45), (0, 0, 0))
    piece("flag_emblem", CHEST, _panel(.03, [(0, 0), (.16, 0), (.16, .16), (0, .16)]), DARK,
          (.22, .2, -.42 + height - .35))
    piece("flag_mount", CHEST, api.bm_box(.12, .1, .24, bevel=.01), DARK, (.14, .16, -.28))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .14, .08)), DARK, (sign * .07, 0, .07))
        plate("epaulette_" + side, upper, (.2, .2, .03), (sign * .08, 0, .14), mat=AMBER, bevel=0)
    _support_limbs(api, plate, DARK, AMBER)


def _caller(api, plate, piece, at):
    """Wzywacz (Orbis): stacja dokujaca na plecach z dwoma wyraznymi dronami po bokach i wysoka antena."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.13, .145, .145)), SHELL, (0, .01, .1))
    plate("visor", HEAD, (.17, .03, .03), (0, -.145, .105), mat=GREEN, bevel=.005)
    piece("headset_arm", HEAD, api.bm_box(.03, .03, .26, bevel=.005), DARK, (.15, -.02, .0))
    piece("headset_mic", HEAD, api.bm_prism(.09, .012, .012, sides=6, axis="Y", top_at_origin=False), DARK,
          (.13, -.1, -.065))
    piece("headset_tip", HEAD, api.bm_ico(.025, subdiv=1), GREEN, (.13, -.155, -.065))
    piece("collar", "DEF-neck", api.bm_prism(.09, .08, .1, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.34, .1, .3), (0, -.105, -.03), mat=SHELL, bevel=.018)
    plate("chest_stripe", CHEST, (.2, .02, .04), (0, -.165, .03), mat=GREEN, bevel=0)
    plate("chest_stripe_low", CHEST, (.2, .02, .04), (0, -.165, -.06), mat=GREEN, bevel=0)
    plate("abdomen_plate", BELLY, (.24, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    # Stacja dokujaca: skrzynia na plecach, szeroka belka na wysokosci barkow i dwa drony widoczne z boku.
    piece("dock", CHEST, api.bm_box(.34, .2, .4, bevel=.012), DARK, (0, .2, -.06))
    piece("dock_beam", CHEST, api.bm_box(1.1, .07, .07, bevel=.008), SHELL, (0, .22, .22))
    piece("dock_lamp", CHEST, api.bm_box(.2, .03, .05), GREEN, (0, .3, .02))
    for sign, label in ((-1, "R"), (1, "L")):
        x = sign * .52
        piece("dock_cradle_" + label, CHEST, api.bm_box(.3, .26, .05, bevel=.006), DARK, (x, .22, .205))
        piece("dock_drone_" + label, CHEST, api.bm_ico(.15, subdiv=1, scale=(1, 1, .6)), SHELL, (x, .22, .3))
        piece("dock_drone_eye_" + label, CHEST, api.bm_ico(.055, subdiv=1), GLOW, (x, .09, .3))
        piece("dock_clamp_" + label, CHEST, api.bm_box(.22, .05, .05, bevel=.005), DARK, (x, .22, .42))
    # Antena z jarzacym czubkiem (zapowiedz przyzwania); widok dodaje swiatlo w jej czubku.
    piece("antenna", CHEST, api.bm_prism(.78, .012, .02, sides=6, top_at_origin=False, offset=(0, 0, .39)), DARK,
          (.12, .27, .1))
    piece("antenna_tip", CHEST, api.bm_ico(.04, subdiv=1), GLOW, (.12, .27, .9))
    piece("antenna_ring", CHEST, api.bm_prism(.02, .06, .06, sides=8, top_at_origin=False), GREEN, (.12, .27, .62))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        plate("shoulder_pad_" + side, upper, (.16, .16, .08), (sign * .09, 0, .08), mat=SHELL, bevel=.012)
    _support_limbs(api, plate, SHELL, GREEN)


def _engineer(api, plate, piece, at):
    """Inzynier (Bulwar): spawalniczy helm z podniesiona szyba, skrzynia narzedzi z wystajacymi kluczami, pas z kieszeniami."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.16, .17, .15)), RED, (0, .01, .1))
    plate("welding_visor", HEAD, (.27, .1, .02), (0, -.145, .22), mat=DARK, bevel=.006, taper=(1.0, 1.0))
    plate("visor_slit", HEAD, (.24, .04, .06), (0, -.168, .115), mat=AMBER, bevel=.004)
    plate("visor_hinge", HEAD, (.28, .1, .03), (0, -.1, .27), mat=AMBER, bevel=0)
    plate("jaw_guard", HEAD, (.17, .06, .08), (0, -.105, .035), mat=DARK, bevel=.01, taper=(1.2, 1.0))
    piece("collar", "DEF-neck", api.bm_prism(.09, .11, .13, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.46, .13, .34), (0, -.11, -.035), bevel=.02, taper=(1.05, 1.0))
    for k in range(4):
        plate(f"chest_hazard_{k}", CHEST, (.07, .03, .05), (-.15 + k * .1, -.18, -.16), mat=AMBER, bevel=0)
    plate("abdomen_plate", BELLY, (.32, .09, .16), (0, -.13, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.08, .18, .18, sides=8), DARK, (0, -.03, .12))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("belt_pouch_" + label, HIPS, api.bm_box(.12, .1, .13, bevel=.008), AMBER, (sign * .2, -.12, .02))
    # Skrzynia narzedzi na plecach: duza, ciemna, z bursztynowym uchwytem; z gory sterczy klucz, mlotek i butla.
    piece("toolbox", CHEST, api.bm_box(.72, .3, .66, bevel=.015), DARK, (0, .28, .06))
    piece("toolbox_lid", CHEST, api.bm_box(.74, .32, .06, bevel=.01), RED, (0, .28, .4))
    piece("toolbox_handle", CHEST, api.bm_box(.36, .05, .05), AMBER, (0, .28, .48))
    piece("toolbox_clasp", CHEST, api.bm_box(.09, .03, .1), AMBER, (0, .12, .1))
    piece("wrench_shaft", CHEST, api.bm_prism(.6, .018, .02, sides=6, top_at_origin=False, offset=(0, 0, .3)), DARK,
          (-.24, .28, .4), (0, -8, 0))
    piece("wrench_head", CHEST, api.bm_box(.14, .05, .09, bevel=.008), AMBER, (-.285, .28, 1.0), (0, -8, 0))
    piece("hammer_shaft", CHEST, api.bm_prism(.5, .016, .018, sides=6, top_at_origin=False, offset=(0, 0, .25)), DARK,
          (.26, .28, .4), (0, 10, 0))
    piece("hammer_head", CHEST, api.bm_box(.16, .07, .07, bevel=.008), RED, (.31, .28, .9), (0, 10, 0))
    piece("gas_bottle", CHEST, api.bm_prism(.55, .06, .065, sides=10, top_at_origin=False, offset=(0, 0, .275)),
          AMBER, (.0, .48, .0))
    piece("gas_valve", CHEST, api.bm_ico(.05, subdiv=1), DARK, (0, .48, .58))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.14, .15, .1)), RED, (sign * .07, 0, .07))
        plate("shoulder_band_" + side, upper, (.16, .16, .03), (sign * .08, 0, .13), mat=AMBER, bevel=0)
    _support_limbs(api, plate, RED, DARK)


# --------------------------------------------------------------------------- B-Z17: ukrycie

def _shade(api, plate, piece, at):
    """Cien (Chor): wysoki, chudy, w spiczastym kapturze, z dlugimi rekami i strzepami plaszcza; czerwone szwy swiatla."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Wysoki kaptur z pustka zamiast twarzy i waska czerwona szczelina oczu.
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.135, .17, .2)), DARK, (0, .02, .12))
    piece("hood_peak", HEAD, api._enemy_spike(.34, .1), DARK, (0, .07, .3), (-14, 0, 0))
    plate("hood_void", HEAD, (.11, .03, .16), (0, -.152, .115), mat=DARK, bevel=.004)
    plate("eye_slit", HEAD, (.1, .03, .014), (0, -.166, .13), True, 0)
    for sign, label in ((-1, "R"), (1, "L")):
        plate("hood_seam_" + label, HEAD, (.012, .03, .22), (sign * .105, -.1, .13), True, 0)
    piece("collar", "DEF-neck", api.bm_prism(.09, .07, .09, sides=8), DARK, (0, .01, .06))
    # Waski tulow i pas swiatla w poprzek barkow i wzdluz piersi.
    plate("chest_plate", CHEST, (.24, .07, .32), (0, -.1, -.03), mat=DARK, bevel=.012)
    plate("seam_chest", CHEST, (.014, .03, .34), (0, -.142, -.03), True, 0)
    plate("seam_shoulders", CHEST, (.44, .03, .014), (0, -.1, .12), True, 0)
    plate("abdomen_plate", BELLY, (.18, .06, .12), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.06, .13, .13, sides=8), DARK, (0, -.03, .12))
    # Plecy i strzepy plaszcza o roznej dlugosci.
    piece("mantle", CHEST, api.bm_ico(1, subdiv=1, scale=(.27, .2, .1)), DARK, (0, .04, .14))
    for k, (x, length) in enumerate(((-.2, .8), (-.1, .98), (0, .72), (.1, 1.0), (.2, .84))):
        plate(f"rag_{k}", HIPS, (.085, .025, length), (x, .15, -.1 - length / 2), mat=DARK, bevel=0, taper=(.55, 1.0))
    plate("seam_cloak", HIPS, (.014, .03, .7), (0, .172, -.45), True, 0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.1, .11, .06)), DARK, (sign * .06, 0, .06))
        # Dlugie rece: wydluzone przedramie i trzy szpony.
        plate("arm_ext_" + side, fore, (.34, .05, .05), (sign * .32, 0, 0), mat=DARK, bevel=.004)
        plate("arm_seam_" + side, fore, (.3, .016, .016), (sign * .3, -.03, 0), True, 0)
        for k, dz in enumerate((-.02, 0, .02)):
            plate(f"claw_{side}_{k}", fore, (.16, .012, .014), (sign * .56, 0, dz * 1.6), True if k == 1 else False,
                  0, mat=None if k == 1 else DARK)
        plate("thigh_plate_" + side, thigh, (.12, .08, .26), (0, -.08, -.17), mat=DARK, bevel=.008)
        plate("shin_plate_" + side, shin, (.1, .06, .26), (0, -.06, -.17), mat=DARK, bevel=.008)


def _blinker(api, plate, piece, at):
    """Mignienie (Chor): waska szata z rozcietym swiatlem (czerwone pionowe szczeliny), rece schowane w rekawach."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.115, .135, .17)), SHELL, (0, .02, .115))
    plate("mask", HEAD, (.1, .03, .2), (0, -.135, .115), mat=DARK, bevel=.004)
    plate("mask_slit", HEAD, (.016, .03, .17), (0, -.15, .115), True, 0)
    piece("collar", "DEF-neck", api.bm_prism(.1, .075, .095, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.26, .08, .32), (0, -.1, -.03), mat=SHELL, bevel=.012)
    plate("abdomen_plate", BELLY, (.2, .06, .12), (0, -.12, .04), mat=SHELL, bevel=0)
    piece("belt", HIPS, api.bm_prism(.06, .14, .14, sides=8), DARK, (0, -.03, .12))
    # Dluga waska szata do kostek; w niej cztery pionowe szczeliny swiatla na ciemnym tle.
    plate("robe_back", HIPS, (.3, .03, 1.02), (0, .15, -.55), mat=SHELL, bevel=0, taper=(.75, 1.0))
    plate("robe_front", HIPS, (.3, .035, 1.0), (0, -.15, -.54), mat=SHELL, bevel=0, taper=(.75, 1.0))
    for k, (x, height) in enumerate(((-.075, .6), (-.025, .86), (.025, .72), (.075, .5))):
        plate(f"robe_cut_dark_{k}", HIPS, (.034, .04, height + .02), (x, -.152, -.17 - height / 2), mat=DARK, bevel=0)
        plate(f"robe_cut_{k}", HIPS, (.014, .045, height), (x, -.158, -.17 - height / 2), True, 0)
    plate("chest_cut", CHEST, (.014, .04, .26), (0, -.146, -.03), True, 0)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.1, .12, .06)), SHELL, (sign * .06, 0, .06))
        # Szerokie rekawy zakrywaja przedramiona i dlonie.
        plate("sleeve_" + side, fore, (.4, .17, .17), (sign * .22, 0, 0), mat=SHELL, bevel=.012)
        plate("sleeve_cuff_" + side, fore, (.07, .19, .19), (sign * .42, 0, 0), mat=DARK, bevel=.006)
        plate("sleeve_cut_" + side, fore, (.016, .175, .12), (sign * .3, 0, 0), True, 0)
        plate("shin_plate_" + side, shin, (.1, .06, .24), (0, -.06, -.17), mat=DARK, bevel=.008)


def _illusionist(api, plate, piece, at):
    """Iluzjonista (Chor): maska z trzema twarzami, dlugi bialy plaszcz z czerwonymi szwami."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.125, .14, .15)), SHELL, (0, .02, .1))
    # Trzy twarze: duza na wprost i dwie ukosne po bokach, kazda z czerwonymi oczami i kreska ust.
    plate("face_front", HEAD, (.13, .03, .19), (0, -.135, .1), mat=SHELL, bevel=.006)
    plate("face_front_eyes", HEAD, (.1, .03, .014), (0, -.152, .14), True, 0)
    plate("face_front_mouth", HEAD, (.05, .03, .01), (0, -.152, .05), True, 0)
    for sign, label in ((-1, "R"), (1, "L")):
        piece("face_side_" + label, HEAD, api.bm_box(.015, .13, .17, bevel=.004), SHELL, (sign * .115, -.08, .1),
              (0, 0, sign * 32))
        piece("face_side_eyes_" + label, HEAD, api.bm_box(.016, .1, .012), GLOW, (sign * .125, -.085, .14),
              (0, 0, sign * 32))
    piece("collar", "DEF-neck", api.bm_prism(.1, .08, .11, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.28, .08, .28), (0, -.1, -.03), mat=SHELL, bevel=.012)
    plate("chest_seam", CHEST, (.014, .03, .3), (0, -.145, -.03), True, 0)
    plate("abdomen_plate", BELLY, (.2, .06, .12), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.06, .15, .15, sides=8), DARK, (0, -.03, .12))
    # Dlugi plaszcz: plecy, dwa przody z przerwa na srodku i boki; czerwone szwy wzdluz brzegow.
    plate("coat_back", HIPS, (.4, .035, 1.0), (0, .16, -.53), mat=SHELL, bevel=0, taper=(.8, 1.0))
    plate("coat_seam_back", HIPS, (.014, .04, .95), (0, .182, -.53), True, 0)
    for side, sign in (("L", 1), ("R", -1)):
        plate("coat_front_" + side, HIPS, (.14, .03, .95), (sign * .15, -.15, -.5), mat=SHELL, bevel=0, taper=(.85, 1.0))
        plate("coat_seam_" + side, HIPS, (.012, .035, .92), (sign * .08, -.152, -.5), True, 0)
        plate("coat_side_" + side, HIPS, (.03, .3, .9), (sign * .18, 0, -.5), mat=SHELL, bevel=0, taper=(1.0, .8))
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.1, .12, .06)), SHELL, (sign * .06, 0, .06))
        plate("sleeve_seam_" + side, fore, (.2, .012, .012), (sign * .13, -.07, 0), True, 0)
        plate("bracer_" + side, fore, (.17, .1, .1), (sign * .13, 0, 0), mat=DARK, bevel=.008)
        plate("shin_plate_" + side, shin, (.1, .06, .24), (0, -.06, -.17), mat=DARK, bevel=.008)


# --------------------------------------------------------------------------- B-Z19: przyciaganie, unik, wlaz, fala, stozek ognia, siec

def _chainer(api, plate, piece, at):
    """Lancuchowiec (Bulwar): kamizelka portowa z bursztynowymi pasami, gruby kark, zwiniety lancuch na biodrze."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.15, .165, .12)), DARK, (0, .01, .08))
    plate("helmet_brim", HEAD, (.26, .08, .03), (0, -.15, .12), mat=RED, bevel=0)
    plate("visor", HEAD, (.17, .03, .02), (0, -.158, .075), True, .004)
    # Masywny kark: gruby kolnierz i dwa garby miesni.
    piece("collar", "DEF-neck", api.bm_prism(.1, .15, .17, sides=8), DARK, (0, .01, .06))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("neck_muscle_" + label, CHEST, api.bm_ico(1, subdiv=1, scale=(.11, .1, .1)), DARK, (sign * .15, 0, .17))
    plate("chest_plate", CHEST, (.46, .13, .34), (0, -.105, -.035), mat=DARK, bevel=.02, taper=(1.1, 1.0))
    for sign, label in ((-1, "R"), (1, "L")):
        plate("vest_stripe_" + label, CHEST, (.06, .02, .34), (sign * .13, -.178, -.035), mat=AMBER, bevel=0)
    plate("vest_belt_stripe", BELLY, (.34, .02, .05), (0, -.17, .04), mat=AMBER, bevel=0)
    plate("abdomen_plate", BELLY, (.3, .09, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.08, .17, .17, sides=8), DARK, (0, -.03, .12))
    # Zwiniety lancuch: stos plaskich obreczy na lewym biodrze i przez piers.
    for i in range(5):
        piece(f"chain_coil_{i}", HIPS, api.bm_prism(.03, .13, .13, sides=10, axis="Y", top_at_origin=False),
              RED if i % 2 else DARK, (.2, -.06 + i * .035, .0))
    piece("chain_sling", CHEST, api.bm_box(.05, .03, .66), DARK, (0, -.2, -.03), (0, 34, 0))
    for i in range(7):
        t = (i - 3) * .09
        piece(f"sling_link_{i}", CHEST, api.bm_box(.05, .05, .05), RED if i % 2 else DARK,
              (t * 1.35, -.222, -.03 + t * 1.0), (0, 34, 0))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("pauldron_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.15 if side == "L" else .12, .15, .1)), DARK,
              (sign * .07, 0, .07))
        plate("bracer_" + side, fore, (.2, .13, .13), (sign * .14, 0, 0), mat=RED, bevel=.01)
        plate("thigh_plate_" + side, thigh, (.18, .1, .26), (0, -.085, -.17), mat=DARK, bevel=.01)
        plate("shin_plate_" + side, shin, (.13, .08, .26), (0, -.065, -.17), mat=RED, bevel=.01)


def _monk(api, plate, piece, at):
    """Mnich Choru: dlugie biale szaty z czerwonymi szwami, ogromna maska-dzwon na glowie, szerokie rekawy."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    # Dzwon: stozek scielty szerszy u dolu, z ciemnym obrzezem, czerwona szczelina i serce dzwonu.
    piece("bell", HEAD, api.bm_prism(.4, .045, .21, sides=12, top_at_origin=False), SHELL, (0, -.01, .17))
    piece("bell_rim", HEAD, api.bm_prism(.05, .225, .225, sides=12, top_at_origin=False), DARK, (0, -.01, -.02))
    piece("bell_top", HEAD, api.bm_ico(.06, subdiv=1), DARK, (0, -.01, .4))
    plate("bell_slit", HEAD, (.02, .03, .17), (0, -.165, .09), True, 0)
    plate("bell_eye", HEAD, (.14, .03, .018), (0, -.145, .19), True, 0)
    piece("collar", "DEF-neck", api.bm_prism(.1, .11, .13, sides=8), DARK, (0, .01, .02))
    plate("chest_plate", CHEST, (.34, .08, .32), (0, -.1, -.03), mat=SHELL, bevel=.012)
    plate("chest_seam", CHEST, (.014, .03, .34), (0, -.146, -.03), True, 0)
    plate("sash", BELLY, (.32, .09, .07), (0, -.12, .04), mat=DARK, bevel=0)
    piece("belt", HIPS, api.bm_prism(.06, .15, .15, sides=8), DARK, (0, -.03, .12))
    # Szata do kostek, szeroka i rozszerzona ku dolowi, z czerwonym szwem srodkowym.
    plate("robe_back", HIPS, (.5, .035, 1.04), (0, .16, -.55), mat=SHELL, bevel=0, taper=(.65, 1.0))
    plate("robe_front", HIPS, (.5, .04, 1.02), (0, -.16, -.54), mat=SHELL, bevel=0, taper=(.65, 1.0))
    plate("robe_seam", HIPS, (.014, .045, .95), (0, -.185, -.54), True, 0)
    plate("robe_hem", HIPS, (.52, .06, .035), (0, -.162, -1.04), mat=DARK, bevel=0)
    plate("robe_side_L", HIPS, (.035, .34, .98), (.24, 0, -.52), mat=SHELL, bevel=0, taper=(1.0, .7))
    plate("robe_side_R", HIPS, (.035, .34, .98), (-.24, 0, -.52), mat=SHELL, bevel=0, taper=(1.0, .7))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.11, .13, .07)), SHELL, (sign * .06, 0, .06))
        plate("sleeve_" + side, fore, (.42, .2, .2), (sign * .2, 0, 0), mat=SHELL, bevel=.012, taper=(1.0, 1.0))
        plate("sleeve_flare_" + side, fore, (.12, .3, .26), (sign * .44, 0, 0), mat=SHELL, bevel=.01)
        plate("sleeve_seam_" + side, fore, (.3, .012, .012), (sign * .2, -.105, 0), True, 0)
        plate("shin_plate_" + side, shin, (.1, .06, .22), (0, -.06, -.17), mat=DARK, bevel=.008)


def _tunnel_rat(api, plate, piece, at):
    """Szczur tunelowy (Bulwar): zgarbiony, ogromna maska gazowa z filtrem, czerwona latarka czolowa, worek i ogon."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.15, .165, .14)), DARK, (0, .02, .1))
    # Maska gazowa wysunieta przed twarz, wielki okragly filtr, dwa swiecace soczewki.
    piece("mask", HEAD, api.bm_ico(1, subdiv=2, scale=(.13, .13, .13)), RED, (0, -.12, .06))
    piece("mask_filter", HEAD, api.bm_prism(.16, .1, .1, sides=10, axis="Y", top_at_origin=False), DARK, (0, -.27, .03))
    piece("filter_cap", HEAD, api.bm_prism(.03, .07, .1, sides=10, axis="Y", top_at_origin=False), AMBER,
          (0, -.365, .03))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("lens_" + label, HEAD, api.bm_prism(.035, .045, .045, sides=8, axis="Y", top_at_origin=False), GLOW,
              (sign * .06, -.225, .12))
        # Uszy-klapy kaptura nadaja sylwetce szczurzy zarys.
        piece("ear_" + label, HEAD, api.bm_ico(1, subdiv=1, scale=(.03, .09, .1)), DARK, (sign * .13, .0, .22))
    # Latarka czolowa: obudowa i duza czerwona soczewka z lampa nad czolem.
    piece("lamp_housing", HEAD, api.bm_prism(.1, .06, .045, sides=8, axis="Y", top_at_origin=False), DARK,
          (0, -.17, .26))
    piece("lamp_lens", HEAD, api.bm_prism(.025, .07, .07, sides=10, axis="Y", top_at_origin=False), GLOW,
          (0, -.235, .26))
    piece("lamp_strap", HEAD, api.bm_prism(.03, .165, .165, sides=12, top_at_origin=False), AMBER, (0, .015, .22))
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .12, sides=8), DARK, (0, -.02, .06))
    plate("chest_plate", CHEST, (.26, .08, .24), (0, -.1, -.02), mat=DARK, bevel=.01)
    plate("abdomen_plate", BELLY, (.22, .06, .12), (0, -.12, .04), mat=RED, bevel=0)
    piece("belt", HIPS, api.bm_prism(.06, .14, .14, sides=8), DARK, (0, -.03, .12))
    # Garb i worek na plecach.
    piece("hump", CHEST, api.bm_ico(1, subdiv=1, scale=(.2, .17, .15)), DARK, (0, .12, .14))
    piece("sack", CHEST, api.bm_ico(1, subdiv=2, scale=(.27, .21, .29)), RED, (0, .26, -.08))
    piece("sack_tie", CHEST, api.bm_prism(.04, .1, .1, sides=8, top_at_origin=False), AMBER, (0, .26, .17))
    piece("sack_strap", CHEST, api.bm_box(.04, .34, .06), AMBER, (.12, .12, .1))
    # Ogon: trzy odcinki opadajace i unoszace sie ku koncowi.
    pts = [(0, .16, -.02), (0, .3, -.2), (0, .5, -.28), (0, .72, -.2)]
    for i in range(3):
        piece(f"tail_{i}", HIPS, _along(api, pts[i], pts[i + 1], .035 - i * .008, .027 - i * .008, 5), DARK)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .13, .08)), DARK, (sign * .06, 0, .06))
        plate("glove_" + side, fore, (.18, .12, .12), (sign * .13, 0, 0), mat=RED, bevel=.01)
        plate("thigh_plate_" + side, thigh, (.15, .1, .24), (0, -.08, -.16), mat=DARK, bevel=.008)
        plate("knee_pad_" + side, shin, (.14, .1, .1), (0, -.07, -.01), mat=RED, bevel=.01)


def _crusher(api, plate, piece, at):
    """Miazdzyciel (Kurogane): masywny, ogromne barki, pancerz piersi i plyty na nogach, ciezkie piesci."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_box(.3, .3, .24, bevel=.04, taper_top=(.9, .9)), RED, (0, .01, .1))
    plate("visor", HEAD, (.2, .03, .028), (0, -.155, .1), True, .004)
    plate("helmet_crest", HEAD, (.06, .3, .06), (0, 0, .24), mat=DARK, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.1, .17, .2, sides=8), DARK, (0, .01, .05))
    plate("yoke", CHEST, (.88, .36, .15), (0, -.01, .15), bevel=.03, taper=(.88, .9))
    plate("chest_plate", CHEST, (.56, .2, .38), (0, -.115, -.04), bevel=.025, taper=(1.12, 1.0))
    plate("chest_vent", CHEST, (.3, .02, .05), (0, -.22, -.1), mat=DARK, bevel=0)
    plate("chest_light", CHEST, (.03, .012, .18), (0, -.226, .02), True, 0)
    plate("back_plate", CHEST, (.46, .12, .38), (0, .13, -.04), mat=DARK, bevel=.02)
    plate("abdomen_plate", BELLY, (.4, .12, .18), (0, -.13, .04), mat=DARK, bevel=.012)
    piece("belt", HIPS, api.bm_prism(.09, .22, .22, sides=8), DARK, (0, -.03, .12))
    plate("belt_buckle", HIPS, (.12, .02, .07), (0, -.24, .08), mat=AMBER, bevel=0)
    plate("skirt", HIPS, (.46, .05, .2), (0, -.2, -.06), mat=DARK, bevel=.01)
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("pauldron_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.24, .24, .17)), RED, (sign * .09, 0, .09))
        plate("pauldron_band_" + side, upper, (.025, .38, .3), (sign * .2, 0, .09), mat=AMBER, bevel=0)
        plate("gauntlet_" + side, fore, (.3, .22, .22), (sign * .15, 0, 0), bevel=.02)
        plate("thigh_plate_" + side, thigh, (.26, .17, .32), (0, -.11, -.17), mat=DARK, bevel=.015)
        plate("knee_pad_" + side, shin, (.22, .15, .16), (0, -.1, -.01), bevel=.015)
        plate("shin_plate_" + side, shin, (.2, .12, .3), (0, -.08, -.17), mat=DARK, bevel=.012)


def _flamer(api, plate, piece, at):
    """Miotacz (Kurogane): maska z szerokim wizjerem, dwie grube butle na plecach z weze, ognioodporny fartuch."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.145, .16, .15)), DARK, (0, .015, .1))
    piece("respirator", HEAD, api.bm_prism(.1, .09, .11, sides=10, axis="Y", top_at_origin=False), RED, (0, -.17, .02))
    plate("visor", HEAD, (.2, .03, .06), (0, -.15, .105), True, .008)
    plate("visor_frame", HEAD, (.24, .025, .09), (0, -.14, .105), mat=AMBER, bevel=0)
    piece("collar", "DEF-neck", api.bm_prism(.09, .11, .14, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.34, .1, .3), (0, -.105, -.03), mat=DARK, bevel=.015)
    plate("abdomen_plate", BELLY, (.28, .08, .15), (0, -.12, .04), mat=RED, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    # Ognioodporny fartuch z ciemnej skory do kolan, bursztynowa lamowka.
    plate("apron", HIPS, (.34, .035, .7), (0, -.155, -.36), mat=DARK, bevel=0, taper=(.85, 1.0))
    plate("apron_hem", HIPS, (.35, .04, .035), (0, -.157, -.7), mat=AMBER, bevel=0)
    # Dwie gerste butle (r .13), kopuly w bursztynie i opaski, ustawione obok siebie, plus waz do dyszy.
    for sign, label in ((-1, "R"), (1, "L")):
        piece("tank_" + label, CHEST, api.bm_prism(.62, .13, .13, sides=12, top_at_origin=False,
                                                  offset=(0, 0, .31)), RED, (sign * .15, .28, -.32))
        piece("tank_dome_" + label, CHEST, api.bm_ico(.135, subdiv=1, scale=(1, 1, .7)), AMBER, (sign * .15, .28, .3))
        for k, z in enumerate((-.1, .12)):
            piece(f"tank_band_{label}{k}", CHEST, api.bm_prism(.05, .14, .14, sides=12, top_at_origin=False), DARK,
                  (sign * .15, .28, z))
    plate("tank_rack", CHEST, (.4, .06, .26), (0, .18, -.06), mat=DARK, bevel=0)
    _hose(api, piece, CHEST, at, None, [
        ("DEF-head", (.12, .25, -.28)), ("DEF-head", (.24, .15, -.2)), ("DEF-head", (.26, -.02, -.22)),
        ("DEF-head", (.22, -.14, -.3))], DARK, .022, "hose")
    piece("pilot_flame", CHEST, api.bm_ico(.045, subdiv=1, scale=(1, 1, 1.5)), AMBER, (.15, .28, .38))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .14, .08)), RED, (sign * .06, 0, .06))
        plate("glove_" + side, fore, (.2, .13, .13), (sign * .14, 0, 0), mat=DARK, bevel=.01)
        plate("shin_plate_" + side, shin, (.14, .08, .26), (0, -.065, -.17), mat=RED, bevel=.01)
        plate("boot_" + side, shin, (.15, .13, .1), (0, -.01, -.33), mat=DARK, bevel=0)


def _netter(api, plate, piece, at):
    """Lapacz (Bulwar): peleryna na ramionach, siec zwinieta u pasa, kaptur; wyrzutnia sieci w rekach."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.145, .165, .16)), DARK, (0, .02, .1))
    piece("hood_peak", HEAD, api._enemy_spike(.2, .1), DARK, (0, .1, .24), (-30, 0, 0))
    plate("hood_face", HEAD, (.14, .03, .12), (0, -.148, .1), mat=RED, bevel=.004)
    plate("visor", HEAD, (.12, .03, .018), (0, -.165, .11), True, .004)
    piece("collar", "DEF-neck", api.bm_prism(.1, .1, .14, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.32, .09, .28), (0, -.1, -.03), mat=RED, bevel=.012)
    plate("abdomen_plate", BELLY, (.26, .07, .14), (0, -.12, .04), mat=DARK, bevel=0)
    # Peleryna: plaszcz sciete na ramionach i za plecami, bursztynowa lamowka.
    plate("cape_shoulders", CHEST, (.62, .3, .06), (0, .02, .14), mat=DARK, bevel=.01, taper=(.85, .9))
    plate("cape_back", HIPS, (.5, .035, .86), (0, .17, -.4), mat=DARK, bevel=0, taper=(.7, 1.0))
    plate("cape_hem", HIPS, (.5, .04, .03), (0, .172, -.82), mat=AMBER, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    # Zwinieta siec u pasa: zwoj z kratka (obrecze) i bursztynowe wiazanie.
    piece("net_roll", HIPS, api.bm_prism(.3, .09, .09, sides=10, axis="X", top_at_origin=False), AMBER, (.17, -.12, .0))
    for k in range(3):
        piece(f"net_hoop_{k}", HIPS, api.bm_prism(.025, .1, .1, sides=10, axis="X", top_at_origin=False), DARK,
              (.1 + k * .07, -.12, .0))
    piece("net_weight", HIPS, api.bm_ico(.05, subdiv=1), RED, (.34, -.12, -.05))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, shin = f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-shin.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.12, .14, .08)), DARK, (sign * .06, 0, .06))
        plate("bracer_" + side, fore, (.19, .12, .12), (sign * .13, 0, 0), mat=RED, bevel=.01)
        plate("shin_plate_" + side, shin, (.12, .07, .26), (0, -.06, -.17), mat=DARK, bevel=.01)


# --------------------------------------------------------------------------- B-Z20: rzut, bariera, oznaczenie, strefa, pochlanianie, rozpad

def _colossus(api, plate, piece, at):
    """Kolos (Orbis): egzoszkielet. Mala glowa na ogromnym, szerokim korpusie, tloki i rury na plecach."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.1, .11, .1)), SHELL, (0, .0, .06))
    plate("visor", HEAD, (.1, .03, .022), (0, -.095, .075), mat=GREEN, bevel=.003)
    piece("collar", "DEF-neck", api.bm_prism(.14, .2, .26, sides=8), DARK, (0, .0, .0))
    plate("yoke", CHEST, (1.0, .42, .2), (0, 0, .12), mat=SHELL, bevel=.04, taper=(.85, .9))
    plate("chest_plate", CHEST, (.68, .26, .46), (0, -.14, -.06), mat=SHELL, bevel=.03, taper=(1.15, 1.0))
    plate("chest_stripe", CHEST, (.06, .03, .46), (0, -.285, -.06), mat=GREEN, bevel=0)
    plate("chest_core", CHEST, (.14, .03, .14), (0, -.29, .0), True, .01)
    plate("back_plate", CHEST, (.6, .16, .5), (0, .17, -.06), mat=DARK, bevel=.03)
    plate("abdomen_plate", BELLY, (.5, .16, .22), (0, -.14, .04), mat=DARK, bevel=.015)
    piece("belt", HIPS, api.bm_prism(.12, .27, .27, sides=8), SHELL, (0, -.03, .12))
    # Tloki hydrauliczne i rury na plecach.
    for sign, label in ((-1, "R"), (1, "L")):
        piece("piston_" + label, CHEST, api.bm_prism(.7, .035, .045, sides=8, top_at_origin=False, offset=(0, 0, .35)),
              GREEN, (sign * .2, .3, -.3))
        piece("piston_sleeve_" + label, CHEST, api.bm_prism(.4, .06, .06, sides=8, top_at_origin=False,
                                                           offset=(0, 0, .2)), DARK, (sign * .2, .3, -.3))
        piece("exhaust_" + label, CHEST, api.bm_prism(.5, .055, .07, sides=8, top_at_origin=False, offset=(0, 0, .25)),
              SHELL, (sign * .32, .28, .1), (0, sign * -10, 0))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("pauldron_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.3, .28, .2)), SHELL, (sign * .12, 0, .1))
        plate("pauldron_band_" + side, upper, (.03, .45, .36), (sign * .27, 0, .1), mat=GREEN, bevel=0)
        piece("arm_hydraulic_" + side, upper, api.bm_prism(.3, .05, .05, sides=8, top_at_origin=False,
                                                         offset=(0, 0, -.15)), GREEN, (sign * .14, -.06, -.05))
        plate("gauntlet_" + side, fore, (.36, .28, .3), (sign * .17, 0, 0), mat=SHELL, bevel=.025)
        plate("gauntlet_core_" + side, fore, (.03, .1, .1), (sign * .36, 0, 0), True, 0)
        plate("thigh_plate_" + side, thigh, (.3, .22, .38), (0, -.14, -.17), mat=SHELL, bevel=.02)
        plate("knee_pad_" + side, shin, (.26, .2, .2), (0, -.12, -.01), mat=DARK, bevel=.02)
        plate("shin_plate_" + side, shin, (.24, .16, .34), (0, -.1, -.17), mat=SHELL, bevel=.015)
        plate("foot_" + side, shin, (.22, .3, .1), (0, -.1, -.38), mat=DARK, bevel=.01)


def _bastion(api, plate, piece, at):
    """Bastion (Orbis): ciezka plyta z przodu, na plecach plecak z wysokim masztem-emiterem w ksztalcie lyry."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.14, .15, .14)), SHELL, (0, .01, .1))
    plate("visor", HEAD, (.17, .03, .03), (0, -.15, .105), mat=GREEN, bevel=.005)
    piece("collar", "DEF-neck", api.bm_prism(.09, .11, .13, sides=8), DARK, (0, .01, .06))
    plate("front_plate", CHEST, (.58, .12, .6), (0, -.13, -.1), mat=SHELL, bevel=.025, taper=(1.1, 1.0))
    plate("front_plate_lower", BELLY, (.5, .1, .3), (0, -.14, .0), mat=DARK, bevel=.02)
    plate("plate_stripe", CHEST, (.05, .02, .6), (0, -.2, -.1), mat=GREEN, bevel=0)
    plate("plate_stripe_h", CHEST, (.58, .02, .04), (0, -.2, .12), mat=GREEN, bevel=0)
    piece("belt", HIPS, api.bm_prism(.08, .18, .18, sides=8), DARK, (0, -.03, .12))
    # Plecak i maszt-emiter: wysoki maszt wyrasta z gornej czesci plecow.
    piece("backpack", CHEST, api.bm_box(.46, .24, .44, bevel=.02), DARK, (0, .22, -.04))
    piece("backpack_lid", CHEST, api.bm_box(.4, .2, .06, bevel=.01), SHELL, (0, .22, .2))
    piece("emitter_mast", CHEST, api.bm_prism(.7, .035, .045, sides=8, top_at_origin=False, offset=(0, 0, .35)),
          SHELL, (0, .22, .2))
    for k, z in enumerate((.4, .6, .8)):
        piece(f"emitter_ring_{k}", CHEST, api.bm_prism(.03, .06, .06, sides=8, top_at_origin=False), GREEN,
              (0, .22, z))
    piece("emitter_base", CHEST, api.bm_box(.12, .12, .1, bevel=.01), DARK, (0, .22, .9))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("emitter_arm_" + label, CHEST, api.bm_box(.045, .045, .3, center=(0, 0, .15), bevel=.004), SHELL,
              (sign * .07, .22, .92), (0, sign * -24, 0))
        piece("emitter_tip_" + label, CHEST, api.bm_ico(.04, subdiv=1), GREEN, (sign * .21, .22, 1.2))
    piece("emitter_head", CHEST, api.bm_ico(.09, subdiv=1), GLOW, (0, .22, 1.0))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.17, .17, .12)), SHELL, (sign * .09, 0, .08))
        plate("thigh_plate_" + side, f"DEF-thigh.{side}", (.2, .13, .3), (0, -.1, -.17), mat=SHELL, bevel=.012)
        plate("shin_plate_" + side, f"DEF-shin.{side}", (.16, .1, .3), (0, -.075, -.17), mat=DARK, bevel=.01)


def _spotter(api, plate, piece, at):
    """Znacznik (Orbis): podwojny wizor-lornetka z czerwonymi soczewkami, dluga peleryna, desygnator w rekach."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("hood", HEAD, api.bm_ico(1, subdiv=2, scale=(.145, .16, .15)), SHELL, (0, .02, .1))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("binocular_" + label, HEAD, api.bm_prism(.2, .05, .06, sides=10, axis="Y", top_at_origin=False),
              DARK, (sign * .06, -.2, .105))
        piece("binocular_lens_" + label, HEAD, api.bm_prism(.03, .062, .062, sides=10, axis="Y",
                                                          top_at_origin=False), GLOW, (sign * .06, -.31, .105))
        piece("binocular_ring_" + label, HEAD, api.bm_prism(.03, .075, .075, sides=10, axis="Y",
                                                          top_at_origin=False), GREEN, (sign * .06, -.2, .105))
    plate("visor_bridge", HEAD, (.07, .05, .04), (0, -.19, .105), mat=DARK, bevel=.004)
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .13, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.3, .09, .26), (0, -.1, -.03), mat=SHELL, bevel=.012)
    plate("chest_stripe", CHEST, (.04, .02, .26), (0, -.15, -.03), mat=GREEN, bevel=0)
    plate("abdomen_plate", BELLY, (.24, .07, .14), (0, -.12, .04), mat=DARK, bevel=0)
    plate("cape_shoulders", CHEST, (.66, .3, .06), (0, .03, .14), mat=SHELL, bevel=.01, taper=(.85, .9))
    plate("cape_back", HIPS, (.58, .035, .8), (0, .18, -.33), mat=SHELL, bevel=0, taper=(.75, 1.0))
    plate("cape_hem", HIPS, (.58, .04, .035), (0, .182, -.73), mat=GREEN, bevel=0)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.11, .13, .08)), DARK, (sign * .06, 0, .06))
        plate("bracer_" + side, f"DEF-forearm.{side}", (.17, .11, .11), (sign * .13, 0, 0), mat=SHELL, bevel=.01)
        plate("shin_plate_" + side, f"DEF-shin.{side}", (.12, .07, .26), (0, -.06, -.17), mat=SHELL, bevel=.01)


def _designator(api):
    """Laserowy desygnator: smukla lufa z czerwona soczewka i celownikiem (lufa na -Y)."""
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    body = merge(
        box(.07, .3, .1, center=(0, -.02, .03), bevel=.008),
        box(.045, .06, .12, center=(0, .05, -.07)),
        prism(.6, .018, .024, sides=8, axis="Y", top_at_origin=False, offset=(0, -.55, .05)),
        prism(.1, .04, .04, sides=10, axis="Y", top_at_origin=False, offset=(0, -.3, .05)),
        box(.03, .2, .04, center=(0, -.1, .1)),
    )
    return [("designator", body, api.DARK),
            ("designator_lens", prism(.05, .045, .045, sides=12, axis="Y", top_at_origin=False, offset=(0, -.9, .05)),
             api.GLOW),
            ("designator_ring", prism(.03, .05, .05, sides=12, axis="Y", top_at_origin=False, offset=(0, -.86, .05)),
             GREEN)]


def _jammer(api, plate, piece, at):
    """Zagluszacz (Orbis): antenowy helm, na plecach wielki maszt z dwoma talerzami i antenami."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.14, .15, .14)), SHELL, (0, .01, .1))
    plate("visor", HEAD, (.17, .03, .03), (0, -.15, .105), mat=GREEN, bevel=.005)
    for sign, label in ((-1, "R"), (1, "L")):
        piece("helmet_antenna_" + label, HEAD, api.bm_prism(.36, .008, .014, sides=6, top_at_origin=False,
                                                          offset=(0, 0, .18)), DARK, (sign * .1, .04, .22),
              (0, sign * 18, 0))
        piece("helmet_antenna_tip_" + label, HEAD, api.bm_ico(.025, subdiv=1), GREEN, (sign * .17, .04, .6))
    piece("collar", "DEF-neck", api.bm_prism(.09, .1, .13, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.34, .1, .3), (0, -.105, -.03), mat=SHELL, bevel=.015)
    plate("chest_stripe", CHEST, (.2, .02, .04), (0, -.165, .03), mat=GREEN, bevel=0)
    plate("chest_stripe_low", CHEST, (.2, .02, .04), (0, -.165, -.06), mat=GREEN, bevel=0)
    plate("abdomen_plate", BELLY, (.26, .08, .15), (0, -.12, .04), mat=DARK, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .16, .16, sides=8), DARK, (0, -.03, .12))
    # Maszt: rama na plecach, wysoki pret, dwa talerze i trzy anteny.
    piece("jam_frame", CHEST, api.bm_box(.36, .16, .42, bevel=.012), DARK, (0, .2, -.04))
    piece("jam_mast", CHEST, api.bm_prism(1.0, .03, .04, sides=8, top_at_origin=False, offset=(0, 0, .5)), SHELL,
          (0, .22, .15))
    for k, (z, r, x) in enumerate(((.65, .28, 0.0), (1.0, .2, 0.0))):
        piece(f"jam_dish_{k}", CHEST, api.bm_prism(.04, r, r * .35, sides=14, axis="Y", top_at_origin=False),
              SHELL, (x, .22 + .08 * k, z))
        piece(f"jam_dish_rim_{k}", CHEST, api.bm_prism(.025, r * 1.04, r * 1.04, sides=14, axis="Y",
                                                       top_at_origin=False), GREEN, (x, .205 + .08 * k, z))
        piece(f"jam_node_{k}", CHEST, api.bm_ico(.045, subdiv=1), GLOW, (x, .31 + .08 * k, z))
    for k, (x, tilt) in enumerate(((-.2, 14), (.2, -14), (0, 0))):
        piece(f"jam_antenna_{k}", CHEST, api.bm_prism(.7 + .1 * k, .008, .014, sides=6, top_at_origin=False,
                                                    offset=(0, 0, .35 + .05 * k)), DARK, (x, .24, .22), (0, tilt, 0))
    piece("jam_top", CHEST, api.bm_ico(.05, subdiv=1), GREEN, (0, .22, 1.17))
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.11, .13, .08)), SHELL, (sign * .07, 0, .07))
    _support_limbs(api, plate, SHELL, GREEN)


def _absorber(api, plate, piece, at):
    """Pochlaniacz (Helixa, biel): duzy swiecacy czerwony zbiornik w bialej ramie na piersi, przewody na plecy."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("helmet", HEAD, api.bm_ico(1, subdiv=2, scale=(.125, .14, .14)), SHELL, (0, .01, .1))
    plate("visor", HEAD, (.14, .03, .028), (0, -.14, .105), mat=DARK, bevel=.005)
    piece("collar", "DEF-neck", api.bm_prism(.09, .09, .12, sides=8), DARK, (0, .01, .06))
    plate("chest_plate", CHEST, (.46, .09, .34), (0, -.085, -.03), mat=SHELL, bevel=.02)
    # Zbiornik: pionowy cylinder, czapy i trzy obejmy ramy; przed piersia, wyraznie widoczny z przodu.
    piece("tank_core", CHEST, api.bm_prism(.4, .1, .1, sides=14, top_at_origin=False, offset=(0, 0, .2)), GLOW,
          (0, -.2, -.22))
    piece("tank_glass", CHEST, api.bm_prism(.42, .125, .125, sides=14, top_at_origin=False, offset=(0, 0, .21)), RED,
          (0, -.2, -.23))
    piece("tank_cap_top", CHEST, api.bm_prism(.05, .14, .14, sides=14, top_at_origin=False), SHELL, (0, -.2, .19))
    piece("tank_cap_bottom", CHEST, api.bm_prism(.05, .14, .14, sides=14, top_at_origin=False), SHELL, (0, -.2, -.28))
    for k, z in enumerate((-.12, .0, .1)):
        piece(f"tank_frame_{k}" if k else "tank_frame", CHEST, api.bm_prism(.03, .135, .135, sides=14,
                                                                          top_at_origin=False), SHELL,
              (0, -.2, z - .03))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("tank_strut_" + label, CHEST, api.bm_box(.025, .03, .5, center=(0, 0, .25), bevel=.004), SHELL,
              (sign * .135, -.2, -.28))
    plate("abdomen_plate", BELLY, (.26, .07, .15), (0, -.12, .04), mat=SHELL, bevel=.01)
    piece("belt", HIPS, api.bm_prism(.07, .17, .17, sides=8), DARK, (0, -.03, .12))
    plate("coat_front", HIPS, (.4, .03, .6), (0, -.17, -.34), mat=SHELL, bevel=0, taper=(1.15, 1.0))
    plate("coat_back", HIPS, (.44, .03, .64), (0, .17, -.36), mat=SHELL, bevel=0, taper=(1.15, 1.0))
    piece("pack", CHEST, api.bm_box(.3, .16, .36, bevel=.012), DARK, (0, .19, -.04))
    _hose(api, piece, CHEST, at, None, [
        (CHEST, (.12, -.2, .15)), (CHEST, (.26, -.1, .22)), (CHEST, (.28, .1, .2)), (CHEST, (.12, .2, .1))],
        DARK, .022, "hose")
    for side, sign in (("L", 1), ("R", -1)):
        upper = f"DEF-upper_arm.{side}"
        piece("shoulder_pad_" + side, upper, api.bm_ico(1, subdiv=1, scale=(.13, .14, .09)), SHELL, (sign * .08, 0, .07))
    _support_limbs(api, plate, SHELL, DARK)


def _brood_mother(api, plate, piece, at):
    """Matka roju (Okazy): pekata, wielki brzuch, grzbiet pelen swiecacych kokonow, mala glowa, zgrubienia."""
    RED, GLOW, DARK = api.RED, api.GLOW, api.DARK
    piece("head_lump", HEAD, api.bm_ico(1, subdiv=2, scale=(.12, .13, .12)), DARK, (0, .0, .08))
    for sign, label in ((-1, "R"), (1, "L")):
        piece("eye_" + label, HEAD, api.bm_ico(.025, subdiv=1), AMBER, (sign * .055, -.12, .09))
    piece("collar", "DEF-neck", api.bm_prism(.1, .14, .2, sides=8), DARK, (0, .01, .02))
    piece("hump", CHEST, api.bm_ico(1, subdiv=2, scale=(.34, .26, .26)), DARK, (0, .16, .05))
    piece("chest_mass", CHEST, api.bm_ico(1, subdiv=2, scale=(.3, .18, .26)), RED, (0, -.08, -.04))
    piece("belly", HIPS, api.bm_ico(1, subdiv=2, scale=(.42, .38, .36)), RED, (0, -.1, .06))
    piece("belly_ridge", HIPS, api.bm_ico(1, subdiv=1, scale=(.14, .06, .12)), AMBER, (0, -.46, .12))
    for k, (x, y, z, r) in enumerate(((-.2, .3, .12, .1), (.2, .3, .18, .11), (0, .34, .3, .13),
                                      (-.22, .26, -.05, .09), (.22, .26, -.02, .09), (0, .3, -.12, .1))):
        piece(f"cocoon_{k}", CHEST, api.bm_ico(1, subdiv=2, scale=(r, r * .9, r * 1.35)), AMBER if k % 2 else GREEN,
              (x, y, z))
        piece(f"cocoon_stalk_{k}", CHEST, api.bm_ico(1, subdiv=1, scale=(r * .5, r * .5, r * .5)), DARK,
              (x * .8, y - .1, z - .02))
    for side, sign in (("L", 1), ("R", -1)):
        upper, fore, thigh, shin = (f"DEF-upper_arm.{side}", f"DEF-forearm.{side}", f"DEF-thigh.{side}",
                                    f"DEF-shin.{side}")
        piece("shoulder_lump_" + side, upper, api.bm_ico(1, subdiv=2, scale=(.2, .2, .17)), DARK, (sign * .1, 0, .08))
        piece("arm_swell_" + side, fore, api.bm_ico(1, subdiv=1, scale=(.12, .12, .17)), RED, (sign * .09, 0, 0))
        piece("thigh_swell_" + side, thigh, api.bm_ico(1, subdiv=1, scale=(.17, .17, .22)), DARK, (0, -.04, -.15))
        piece("shin_swell_" + side, shin, api.bm_ico(1, subdiv=1, scale=(.12, .12, .18)), RED, (0, -.03, -.15))


def _chain_hook(api):
    """Lancuchowiec zamiast palki: lancuch z ogniw i duzy hak (ostrze haka na -Y)."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    box = api.bm_box
    parts = [box(.05, .1, .05, center=(0, 0, 0))]
    for i in range(6):
        y = -.1 - i * .07
        parts.append(box(.07, .09, .03, center=(0, y, 0)) if i % 2 else box(.03, .09, .07, center=(0, y, 0)))
    chain = api.mesh_object("baton_shaft", api.bm_merge(*parts), api.DARK)
    chain.parent = baton
    hook = api.mesh_object("baton_coil", api.bm_merge(
        box(.07, .08, .07, center=(0, -.56, 0)),
        box(.06, .06, .3, center=(0, -.64, -.1)),
        box(.06, .26, .06, center=(0, -.74, -.27)),
        box(.06, .06, .2, center=(0, -.86, -.19)),
    ), api.RED)
    hook.parent = baton
    tip = api.mesh_object("baton_tip", api.bm_box(.05, .05, .09, center=(0, -.86, -.06)), api.GLOW)
    tip.parent = baton
    objects["baton_hit"].location.y = -.8


def _monk_bell_staff(api):
    """Mnich zamiast palki: krotki kij z malym dzwonkiem."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_box(.03, .34, .03, center=(0, -.12, 0)), api.DARK)
    shaft.parent = baton
    bell = api.mesh_object("baton_tip", api.bm_prism(.09, .02, .06, sides=8, axis="Y", top_at_origin=False,
                                                     offset=(0, -.33, 0)), SHELL)
    bell.parent = baton
    objects["baton_hit"].location.y = -.4


def _rat_spike(api):
    """Szczur zamiast palki: krotki szpikulec z zardzewialym grotem."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.045, .14, .045, center=(0, 0, 0)),
        api.bm_prism(.3, .008, .026, sides=5, axis="Y", top_at_origin=False, offset=(0, -.22, 0)),
    ), api.DARK)
    shaft.parent = baton
    edge = api.mesh_object("baton_tip", api.bm_prism(.06, .006, .014, sides=5, axis="Y", top_at_origin=False,
                                                     offset=(0, -.41, 0)), api.GLOW)
    edge.parent = baton
    objects["baton_hit"].location.y = -.45


def _crusher_hammer(api):
    """Miazdzyciel zamiast palki: dwureczny mlot z dlugim trzonkiem i ciezkim lbem z czerwonymi szwami."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.075, 1.25, .075, center=(0, -.3, 0)),
        api.bm_box(.1, .12, .1, center=(0, .3, 0), bevel=.01),
        api.bm_box(.1, .08, .1, center=(0, -.05, 0), bevel=.008),
        api.bm_box(.46, .46, .36, center=(0, -.92, 0), bevel=.02),
    ), api.DARK)
    shaft.parent = baton
    seams = api.mesh_object("baton_coil", api.bm_merge(
        api.bm_box(.47, .03, .37, center=(0, -.7, 0)),
        api.bm_box(.47, .03, .37, center=(0, -1.14, 0)),
    ), api.GLOW)
    seams.parent = baton
    face = api.mesh_object("baton_tip", api.bm_box(.5, .07, .32, center=(0, -1.17, 0)), api.RED)
    face.parent = baton
    objects["baton_hit"].location.y = -1.15


def _flame_nozzle(api):
    """Miotacz zamiast karabinu: dluga dysza z chwytem, kolnierz, bursztynowy plomyk pilotowy (lufa na -Y)."""
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    body = merge(
        box(.09, .3, .12, center=(0, -.02, .03), bevel=.008),
        box(.05, .06, .13, center=(0, .06, -.08)),
        prism(.5, .04, .055, sides=8, axis="Y", top_at_origin=False, offset=(0, -.45, .05)),
        prism(.06, .085, .085, sides=10, axis="Y", top_at_origin=False, offset=(0, -.3, .05)),
        prism(.08, .07, .09, sides=10, axis="Y", top_at_origin=False, offset=(0, -.74, .05)),
    )
    return [("rifle_body", body, api.RED),
            ("rifle_hot", api.bm_ico(.05, center=(0, -.8, .09), subdiv=1, scale=(.8, 1.6, 1.0)), AMBER)]


def _net_launcher(api):
    """Lapacz zamiast karabinu: szeroka lufa z kolnierzem na wylocie i zwinieta siatka (lufa na -Y)."""
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    body = merge(
        box(.1, .34, .13, center=(0, .0, .02), bevel=.008),
        box(.05, .06, .12, center=(0, .07, -.08)),
        prism(.52, .085, .09, sides=12, axis="Y", top_at_origin=False, offset=(0, -.4, .06)),
        prism(.05, .14, .14, sides=12, axis="Y", top_at_origin=False, offset=(0, -.68, .06)),
        prism(.04, .12, .12, sides=12, axis="Y", top_at_origin=False, offset=(0, -.32, .06)),
    )
    return [("rifle_body", body, api.RED),
            ("rifle_net", prism(.14, .1, .1, sides=10, axis="Y", top_at_origin=False, offset=(0, -.66, .06)), AMBER),
            ("rifle_net_hoop", prism(.03, .15, .15, sides=12, axis="Y", top_at_origin=False, offset=(0, -.62, .06)),
             api.DARK)]


def _swap_hand_item(api, remove, parts):
    """Zamienia strzykawke Sanitariusza w rece na element wspierajacego (prosta w osi -Z dloni)."""
    import bpy

    objects = bpy.data.objects
    hand = objects["hand_R"]
    for name in remove:
        if name in objects:
            bpy.data.objects.remove(objects[name], do_unlink=True)
    for name, bm, mat, loc in parts:
        api._enemy_local(name, bm, mat, hand, loc)


def _support_hand(api, archetype):
    prism = api.bm_prism
    if archetype == "warden":
        _swap_hand_item(api, ("syringe", "syringe_plunger"), [
            ("wand", prism(.36, .014, .016, sides=6, top_at_origin=False, offset=(0, 0, -.16)), api.DARK, (0, 0, 0)),
            ("wand_tip", api.bm_ico(.05, subdiv=1), GREEN, (0, 0, -.36)),
        ])
    elif archetype == "signaler":
        _swap_hand_item(api, ("syringe", "syringe_plunger"), [
            ("megaphone_grip", api.bm_box(.04, .05, .1), api.DARK, (0, 0, -.02)),
            ("megaphone", prism(.26, .035, .125, sides=10, top_at_origin=False, offset=(0, 0, -.2)), AMBER, (0, 0, 0)),
            ("megaphone_mouth", prism(.02, .11, .11, sides=10, top_at_origin=False, offset=(0, 0, -.335)), api.DARK,
             (0, 0, 0)),
        ])
    elif archetype == "caller":
        _swap_hand_item(api, ("syringe", "syringe_plunger"), [
            ("pad", api.bm_box(.16, .02, .12, bevel=.004), api.DARK, (0, 0, -.1)),
            ("pad_screen", api.bm_box(.13, .01, .09), GREEN, (0, -.012, -.1)),
        ])
    elif archetype == "engineer":
        _swap_hand_item(api, ("syringe", "syringe_plunger"), [
            ("torch_grip", api.bm_box(.045, .06, .12), api.DARK, (0, 0, -.03)),
            ("torch_barrel", prism(.28, .016, .022, sides=6, top_at_origin=False, offset=(0, 0, -.2)), api.DARK,
             (0, 0, 0)),
            ("torch_tip", api.bm_ico(.045, subdiv=1), AMBER, (0, 0, -.36)),
        ])


def _held_grenade(api):
    """Granat w rece zamiast karabinu: kula z bursztynowa obrecza, zawleczka i lyzka (lufa na -Y)."""
    return [("rifle_body", api.bm_merge(
        api.bm_ico(.075, center=(0, -.1, .02), subdiv=2),
        api.bm_prism(.035, .05, .05, sides=8, axis="Y", top_at_origin=False, offset=(0, -.1, .02)),
        api.bm_box(.03, .1, .035, center=(0, .0, .075)),
    ), api.RED), ("rifle_hot", api.bm_prism(.03, .078, .078, sides=10, axis="Y", top_at_origin=False,
                                            offset=(0, -.12, .02)), AMBER)]


def _rangefinder(api):
    """Dalmierz zamiast karabinu: plaski tablet z zielonym ekranem."""
    return [("rifle_body", api.bm_merge(
        api.bm_box(.12, .05, .16, center=(0, -.1, .02), bevel=.006),
        api.bm_box(.03, .08, .05, center=(0, -.02, -.04)),
    ), api.DARK), ("rifle_screen", api.bm_box(.1, .012, .13, center=(0, -.132, .02)), GREEN)]


def _launcher(api):
    """Wyrzutnia rakiet na ramieniu: gruba tuba z kielichem z tylu, celownikiem i swiecacym wylotem (lufa na -Y)."""
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    z = .13
    return [("rifle_body", merge(
        prism(1.15, .1, .1, sides=12, axis="Y", top_at_origin=False, offset=(0, -.8, z)),
        prism(.2, .15, .1, sides=12, axis="Y", top_at_origin=False, offset=(0, .35, z)),
        prism(.09, .13, .11, sides=12, axis="Y", top_at_origin=False, offset=(0, -.82, z)),
        box(.05, .3, .07, center=(0, -.22, z + .14)),
        box(.04, .06, .09, center=(0, -.34, z + .2)),
        box(.05, .14, .16, center=(0, -.05, z - .12), bevel=.006),
    ), api.RED), ("rifle_band", prism(.05, .112, .112, sides=12, axis="Y", top_at_origin=False,
                                       offset=(0, -.45, z)), AMBER),
            ("rifle_hot", prism(.04, .105, .105, sides=12, axis="Y", top_at_origin=False,
                                offset=(0, -.86, z)), api.GLOW)]


def _held_mine(api):
    """Mina w rece zamiast karabinu: plaski krazek z czerwona dioda."""
    return [("rifle_body", api.bm_prism(.05, .1, .1, sides=12, axis="Z", top_at_origin=False,
                                        offset=(0, -.1, .0)), api.RED),
            ("rifle_hot", api.bm_ico(.025, center=(0, -.1, .06), subdiv=1), api.GLOW),
            ("rifle_ring", api.bm_prism(.012, .092, .092, sides=12, axis="Z", top_at_origin=False,
                                        offset=(0, -.1, .045)), AMBER)]


def _detonator(api):
    """Kamikadze zamiast palki: krotki detonator z czerwonym przyciskiem."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.045, .2, .045, center=(0, -.04, 0)),
        api.bm_box(.1, .06, .07, center=(0, -.16, 0)),
    ), api.DARK)
    shaft.parent = baton
    button = api.mesh_object("baton_tip", api.bm_box(.07, .05, .07, center=(0, -.215, 0)), api.GLOW)
    button.parent = baton
    objects["baton_hit"].location.y = -.3


def _ram_club(api):
    """Taran zamiast palki: krotki, ciezki lom z bursztynowym czubkiem."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.07, .3, .07, center=(0, -.1, 0)),
        api.bm_box(.15, .16, .15, center=(0, -.3, 0), bevel=.01),
    ), api.DARK)
    shaft.parent = baton
    tip = api.mesh_object("baton_tip", api.bm_box(.1, .05, .1, center=(0, -.4, 0)), api.GLOW)
    tip.parent = baton
    objects["baton_hit"].location.y = -.45



# --------------------------------------------------------------------------- bron w rece (po `_finish_enemy`)

def _swap_rifle(api, parts, muzzle_y):
    """Podmienia bryle karabinu Strzelca na wlasna; `parts` [(nazwa, bm, mat)] w ukladzie wezla rifle (lufa na -Y)."""
    import bpy

    objects = bpy.data.objects
    rifle = objects["rifle"]
    for name in ("rifle_body", "rifle_light_-1", "rifle_light_1"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    for name, bm, mat in parts:
        api._enemy_local(name, bm, mat, rifle)
    objects["muzzle"].location = (0, muzzle_y, .05)


def _minigun(api):
    """Duzy minigun: wiazka 6 lufor dl. 0,7 m, srednica wiazki 0,16 m, noszony nisko przed tulowiem."""
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    low = -.07
    barrels = []
    for i in range(6):
        a = math.pi * 2 * i / 6
        barrels.append(prism(.7, .022, .022, sides=6, axis="Y", top_at_origin=False,
                             offset=(math.cos(a) * .058, -.55, low + .05 + math.sin(a) * .058)))
    body = merge(
        box(.2, .4, .22, center=(0, -.02, low + .03), bevel=.008),
        box(.2, .2, .2, center=(0, .02, low - .17)),
        box(.04, .05, .12, center=(0, .1, low - .08)),
        box(.04, .26, .05, center=(0, -.06, low + .17)),
        prism(.06, .09, .09, sides=10, axis="Y", top_at_origin=False, offset=(0, -.3, low + .05)),
        prism(.06, .09, .09, sides=10, axis="Y", top_at_origin=False, offset=(0, -.62, low + .05)),
        prism(.06, .09, .09, sides=10, axis="Y", top_at_origin=False, offset=(0, -.88, low + .05)),
        *barrels,
    )
    return [("rifle_body", body, api.RED),
            ("rifle_hot", prism(.05, .095, .095, sides=10, axis="Y", top_at_origin=False,
                                offset=(0, -.93, low + .05)), api.GLOW)]


def _shotgun(api):
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    body = merge(
        box(.075, .3, .11, center=(0, 0, .03), bevel=.008),
        box(.06, .26, .09, center=(0, .26, .0), taper_top=(1.0, .8)),
        prism(.4, .04, .04, sides=8, axis="Y", top_at_origin=False, offset=(0, -.32, .06)),
        prism(.4, .03, .03, sides=6, axis="Y", top_at_origin=False, offset=(0, -.32, .0)),
        box(.085, .17, .1, center=(0, -.2, -.01), bevel=.006),
        prism(.07, .06, .045, sides=8, axis="Y", top_at_origin=False, offset=(0, -.55, .06)),
        box(.04, .05, .12, center=(0, .06, -.08)),
    )
    return [("rifle_body", body, api.RED)]


def _pistol(api):
    box, prism, merge = api.bm_box, api.bm_prism, api.bm_merge
    return merge(
        box(.045, .24, .06, center=(0, -.07, .04), bevel=.004),
        box(.04, .05, .11, center=(0, .03, -.03), taper_top=(1.0, 1.2)),
        prism(.07, .014, .016, sides=6, axis="Y", top_at_origin=False, offset=(0, -.215, .04)),
        box(.02, .04, .02, center=(0, -.2, .08)),
    )


def _short_blade(api):
    """Krotkie ostrze Ostrzarza zamiast paleczki: dwa ostrza na przedramionach to glowna sylwetka."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    shaft = api.mesh_object("baton_shaft", api.bm_merge(
        api.bm_box(.035, .14, .035, center=(0, 0, 0)),
        api.bm_box(.08, .025, .045, center=(0, -.08, 0)),
        api.bm_box(.016, .34, .05, center=(0, -.26, 0)),
    ), api.DARK)
    shaft.parent = baton
    edge = api.mesh_object("baton_tip", api.bm_box(.024, .32, .014, center=(0, -.26, 0)), api.GLOW)
    edge.parent = baton
    objects["baton_hit"].location.y = -.46


def _left_pistol(api, archetype):
    """Drugi pistolet w lewej dloni (pozycja z klipu Pistol_Aim_Neutral)."""
    import bpy

    objects = bpy.data.objects
    rig = objects["Rig"]
    scale = objects["enemy_" + archetype].scale.x
    aim = bpy.data.actions["Pistol_Aim_Neutral"]
    rig.animation_data.action = aim
    rig.animation_data.action_slot = aim.slots[0]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    grip = rig.matrix_world @ rig.pose.bones["DEF-hand.L"].matrix @ Vector((0, .075, 0))
    hand = api.empty("hand_L")
    api._enemy_bone_child(hand, rig, "DEF-hand.L", api.Matrix.Translation(grip) @ api.Matrix.Scale(scale, 4))
    api._enemy_local("pistol_L", _pistol(api), api.RED, hand)
    idle = bpy.data.actions["Pistol_Idle_Loop"]
    rig.animation_data.action = idle
    rig.animation_data.action_slot = idle.slots[0]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()


def _nozzle(api):
    """Truciciel zamiast strzykawki: dysza z uchwytem i zielona koncowka."""
    import bpy

    objects = bpy.data.objects
    hand = objects["hand_R"]
    for name in ("syringe", "syringe_plunger"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    api._enemy_local("nozzle", api.bm_merge(
        api.bm_box(.05, .06, .13, center=(0, 0, -.05)),
        api.bm_prism(.16, .05, .018, sides=8, top_at_origin=False, offset=(0, 0, -.2)),
        api.bm_box(.03, .03, .1, center=(0, .05, .0)),
    ), api.DARK, hand)
    api._enemy_local("nozzle_tip", api.bm_prism(.05, .022, .02, sides=8, top_at_origin=False, offset=(0, 0, -.3)),
                     GREEN, hand)


def finish(api, archetype):
    """Poprawki po `_finish_enemy`: bron i dodatki w rece."""
    if archetype == "hunter":
        _hunter_blade(api)
    elif archetype == "blade_dancer":
        _short_blade(api)
    elif archetype == "heavy_gunner":
        _swap_rifle(api, _minigun(api), -.94)
    elif archetype == "shotgunner":
        _swap_rifle(api, _shotgun(api), -.6)
    elif archetype == "pistolero":
        _swap_rifle(api, [("rifle_body", _pistol(api), api.RED)], -.26)
        _left_pistol(api, archetype)
    elif archetype == "poisoner":
        _nozzle(api)
    elif archetype == "bomber":
        _detonator(api)
    elif archetype == "ram":
        _ram_club(api)
    elif archetype == "grenadier":
        _swap_rifle(api, _held_grenade(api), -.12)
    elif archetype == "mortarman":
        _swap_rifle(api, _rangefinder(api), -.2)
    elif archetype == "rocketeer":
        _swap_rifle(api, _launcher(api), -.86)
        import bpy
        bpy.data.objects["muzzle"].location = (0, -.86, .13)
    elif archetype == "minelayer":
        _swap_rifle(api, _held_mine(api), -.14)
    elif archetype in ("warden", "signaler", "caller", "engineer"):
        _support_hand(api, archetype)
    elif archetype == "shade":
        _short_blade(api)
    elif archetype == "blinker":
        _light_cut(api)
    elif archetype == "illusionist":
        _swap_rifle(api, [("rifle_body", _pistol(api), SHELL)], -.26)
    elif archetype == "chainer":
        _chain_hook(api)
    elif archetype == "monk":
        _monk_bell_staff(api)
    elif archetype == "tunnelRat":
        _rat_spike(api)
    elif archetype == "crusher":
        _crusher_hammer(api)
    elif archetype == "flamer":
        _swap_rifle(api, _flame_nozzle(api), -.8)
    elif archetype == "netter":
        _swap_rifle(api, _net_launcher(api), -.72)
    elif archetype == "spotter":
        _swap_rifle(api, _designator(api), -.9)


def _light_cut(api):
    """Mignienie zamiast palki: waska, swiecaca kreska swiatla w dloni schowanej w rekawie."""
    import bpy

    objects = bpy.data.objects
    baton = objects["baton"]
    for name in ("baton_shaft", "baton_coil", "baton_tip"):
        bpy.data.objects.remove(objects[name], do_unlink=True)
    handle = api.mesh_object("baton_shaft", api.bm_box(.045, .12, .045, center=(0, 0, 0)), api.DARK)
    handle.parent = baton
    line = api.mesh_object("baton_tip", api.bm_box(.014, .62, .03, center=(0, -.36, 0), bevel=.003), api.GLOW)
    line.parent = baton
    objects["baton_hit"].location.y = -.7


def _hunter_blade(api):
    """Lowca zamiast palki dostaje dlugie, waskie ostrze."""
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


# --------------------------------------------------------------------------- Pelzacz

def build_crawler(api):
    """Pelzacz: niski czworonog bez szkieletu (animacja proceduralna widoku, jak u drona).

    Przod = +Z glTF. Wezly ruszane przez widok: arm_upper_L/R i leg_upper_L/R (przednie i tylne nogi,
    os obrotu X w biodrze), arm_lower_* / leg_lower_* (kolana), torso, visor i baton_tip (puls zapowiedzi).
    """
    _palette(api)
    RED, GLOW, DARK, FWD = api.RED, api.GLOW, api.DARK, api.FWD
    box, prism, ico, merge = api.bm_box, api.bm_prism, api.bm_ico, api.bm_merge
    root = api.empty("enemy_crawler", size=.3)
    torso = api.node("torso", root, (0, 0, .33), size=.2)
    # Korpus: splaszczona, wydluzona skorupa, brzuch, zebra i rzad kolcow grzbietowych z zielonymi gruczolami.
    api.part("carapace", ico(1, subdiv=2, scale=(.24, .5, .15)), RED, torso, loc=(0, 0, .02))
    api.part("belly", ico(1, subdiv=1, scale=(.2, .46, .1)), DARK, torso, loc=(0, 0, -.06))
    for i in range(5):
        y = FWD * (.3 - i * .15)
        api.part(f"rib_{i}", box(.5, .035, .03), DARK, torso, loc=(0, y, .0))
    for i, (y, h) in enumerate(((.3, .15), (.12, .2), (-.06, .22), (-.24, .17), (-.4, .12))):
        api.part(f"spine_{i}", api._enemy_spike(h, .07), RED, torso, loc=(0, FWD * y, .12), rot=(-14, 0, 0))
    for i, y in enumerate((.2, -.05, -.3)):
        api.part(f"gland_{i}", ico(.06, subdiv=1), GREEN, torso,
                 loc=(.1 if i % 2 else -.1, FWD * y, .14))
    # Ogon z kolcem.
    api.part("tail", api._enemy_spike(.5, .09), RED, torso, loc=(0, -FWD * .45, .0), rot=(FWD * 100, 0, 0))
    api.part("tail_stinger", ico(.04, subdiv=1), GLOW, torso, loc=(0, -FWD * .95, -.03))
    # Glowa: klin czaszki, szczeki i swiecace oczy (visor), zar w paszczy (baton_tip).
    head = api.node("head", torso, (0, FWD * .5, -.02), size=.1)
    api.part("skull", box(.26, .3, .16, taper_top=(.8, .7), center=(0, FWD * .08, .03)), RED, head)
    for sign, label in ((-1, "R"), (1, "L")):
        api.part("mandible_" + label, api._enemy_spike(.3, .06), DARK, head, loc=(sign * .09, FWD * .22, -.04),
                 rot=(-FWD * 80, 0, sign * -12))
        api.part("eye_" + label, box(.05, .03, .04), GLOW, head, loc=(sign * .08, FWD * .24, .06))
    api.part("visor", box(.22, .03, .03), GLOW, head, loc=(0, FWD * .235, .1))
    api.part("baton_tip", ico(.04, subdiv=1), GLOW, head, loc=(0, FWD * .28, -.02))
    # Nogi: przednie (arm_*) i tylne (leg_*), biodro wyzej niz kolano; kazda z dwoma odcinkami.
    for pair, y in (("arm", .26), ("leg", -.28)):
        for sign, label in ((-1, "R"), (1, "L")):
            hip = api.node(f"{pair}_upper_{label}", torso, (sign * .2, FWD * y, -.02), size=.08)
            knee = (sign * .32, 0, .08)
            foot = (sign * .3, FWD * (.1 if pair == "arm" else -.1), -.33)
            api.part(f"{pair}_thigh_{label}", _along(api, (0, 0, 0), knee, .045, .035, 4), RED, hip)
            joint = api.node(f"{pair}_lower_{label}", hip, knee, size=.06)
            local_foot = tuple(f - k for f, k in zip(foot, knee))
            api.part(f"{pair}_shin_{label}", _along(api, (0, 0, 0), local_foot, .035, .018, 4), DARK, joint)
            api.part(f"{pair}_claw_{label}", api._enemy_spike(.14, .04), RED, joint,
                     loc=local_foot, rot=(160, 0, 0))
    api.node("muzzle", root, (0, FWD * .8, .4))
    return root
