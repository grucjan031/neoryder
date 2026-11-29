"""Węzeł Kamienna. Geometria w metrach glTF, Y w górę, przód +Z.

Blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/metro_kamienna.py -- --write-bounds
"""

import argparse
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kurogane_fusion import tube, write_bounds
from kurogane_residence import fit_dimensions
from port_rail import loft
from kurogane_lab import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, form, drum, studio, color,
    STEEL, DARK, ALLOY, INK, GOLD, WHITE, GREEN, AMBER, RUBBER,
)
from mall_atrium import lettering
from construction_power import surface

TILE, CREAM, BRASS = "mat_paint", "mat_plaster", "mat_hivis"
STONE, FABRIC, WOOD = "mat_concrete", "mat_fabric", "mat_wood"
GLASS, NAVY, PAPER = "mat_glass", "mat_lacquer", "mat_snow"
RUST = "mat_rust"
MODELS = {}


def model(size, view=(.48, .34, 1), budget=5000):
    def register(build):
        MODELS["met_" + build.__name__] = (build, size, view, budget)
        return build
    return register


def palette():
    # Szkliwo, emalia, oksydowana stal i stare mosiężne okucia.
    for name, hex_color, rough, metal, glow in (
        (TILE, "325849", .32, .12, 0), (CREAM, "bfb69b", .43, .06, 0),
        (BRASS, "b69253", .38, .52, 0), (STONE, "59606a", .92, 0, 0),
        (STEEL, "9ca8b0", .35, .68, 0), (ALLOY, "526071", .46, .52, 0),
        (INK, "242b32", .70, .08, 0), (DARK, "383e49", .54, .35, 0),
        (RUBBER, "282d36", .86, 0, 0), (FABRIC, "72745d", .94, 0, 0),
        (WOOD, "82705b", .80, 0, 0), (GLASS, "324159", .16, .22, 0),
        (NAVY, "303e53", .40, .24, 0), (PAPER, "d8d1b7", .76, 0, 0),
        (WHITE, "fff1d6", .30, 0, 1.2), (AMBER, "ffae1a", .32, 0, 1.1),
        (GREEN, "6dff4a", .32, 0, .85), (RUST, "5f4a3c", .90, .25, 0),
    ):
        rgba = (*color(hex_color), 1)
        ba.PALETTE[name] = (rgba, glow)
        shader = ba.material(name).node_tree.nodes.get("Principled BSDF")
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Roughness"].default_value = rough
        if name == GLASS:
            shader.inputs["Alpha"].default_value = .48
            ba.material(name).surface_render_method = "BLENDED"


def arc(r, name, axis, center, depth, radius, rise, spring, start, end, thick, mat, steps=5, offset=0):
    angles = [math.radians(start + (end-start)*i/steps) for i in range(steps+1)]
    def outline(rx, ry):
        return [(offset+rx*math.cos(a), spring+ry*math.sin(a)) for a in angles]
    profile = outline(radius, rise) + outline(radius-thick, rise-thick)[::-1]
    prism(r, name, profile, axis, center-depth/2, center+depth/2, mat)


def bolts(r, x, y, z, dx, dy, radius=.025):
    for sx in (-1, 1):
        for sy in (-1, 1):
            pos = (x+sx*dx, y+sy*dy)
            rod(r, "stud", (*pos, z), (*pos, z+.018), radius, STEEL, 6)


def badge(r, text, x, y, z, w, h):
    panel(r, "brass_border", x,y,z, w,h,.028,.08*h,BRASS)
    panel(r, "enamel_sign", x,y,z+.019,w-.035,h-.035,.018,.08*h,NAVY)
    lettering(r, text, x,y-.23*h,z+.030, min(.78*h,1.55*w/len(text)),CREAM)


@model((.8,12,26), (1,.24,.42), 4000)
def vault_rib(r):
    for s in (-1,1):
        box(r,"spring_pier",0,3,s*12.60,.67,6,.77,STONE,.055)
        for y in (.22,1.1,5.72):
            box(r,"impost",0,y,s*12.55,.80,.30,.90,CREAM,.045)
    arc(r,"vault_web","x",0,.51,12.99,6,6,0,180,.68,STONE,40)
    for i in range(32):
        arc(r,"voussoir","x",0,.74,13,6,6,i*5.625+.14,(i+1)*5.625-.14,
            .64, CREAM if i%4 != 1 else STONE, 2)
    arc(r,"keystone","x",0,.8,13,6,6,87.5,92.5,.85,BRASS,3)


@model((8,6.12,26), (.85,-.42,.38))
def vault_coffer_bay(r):
    # Lokalna nasada segmentu na y=0; w hali moduł siedzi na +5,88 m.
    arc(r,"barrel_shell","x",0,8,13,6,0,0,180,.13,STONE,32)
    for col in range(4):
        x = -3+col*2
        for row in range(12):
            a = row*15
            arc(r,"coffer_field","x",x,1.90,12.88,5.88,0,a+.45,a+14.55,.08,
                TILE if row in (0,11) else CREAM,3)
            arc(r,"recessed_panel","x",x,1.60,12.81,5.81,0,a+1.75,a+13.25,.055,STONE,3)
            if row in (3,8) and col in (0,2):
                arc(r,"lamp_bezel","x",x,1.33,12.75,5.75,0,a+5,a+10,.10,ALLOY)
                arc(r,"opal_lens","x",x,1.15,12.66,5.66,0,a+6,a+9,.05,WHITE)


@model((1.2,6,1.2))
def column_tiled(r):
    box(r,"grout_core",0,2.77,0,.86,5.44,.86,STONE,.045)
    for row in range(12):
        y = .49+row*.392
        for side in (-1,1):
            for i in (-1,1):
                mat = CREAM if row in (1,10,11) else TILE
                box(r,"glazed_tile",i*.215,y,side*.437,.419,.378,.043,mat,.009)
                box(r,"glazed_return",side*.437,y,i*.215,.043,.378,.419,mat,.009)
    for y,w,h,mat in ((0,1.08,.17,ALLOY),(.17,.98,.12,CREAM),(4.99,.96,.14,BRASS),
                        (5.13,1.02,.18,TILE),(5.75,1.2,.25,CREAM)):
        slab(r,"moulding",0,y,0,w,h,w,.06,mat)
    for s in (-1,1):
        prism(r,"flared_capital",[(0,5.22),(s*.46,5.22),(s*.59,5.77),(0,5.77)],
              "x",-.49,.49,CREAM)


@model((4,.30,1))
def platform_edge(r):
    prism(r,"cantilever", [(-.5,0),(.17,0),(.34,.10),(.49,.12),(.49,.25),(-.5,.25)],
          "x",-2,2,STONE)
    for i in range(8):
        x=-1.75+i*.5
        box(r,"coping_stone",x,.266,-.24,.495,.045,.52,CREAM,.009)
        box(r,"warning_paver",x,.27,.255,.495,.045,.48,GOLD,.009)
        for j in range(4):
            box(r,"tactile_rib",x,.295,.075+j*.113,.415,.01,.033,CREAM,.004)
    box(r,"edge_trim",0,.172,.495,4,.034,.01,ALLOY)


@model((4,.30,2.50), (.54,.76,1))
def track_segment(r):
    for i in range(6):
        x=-2+(i+.5)*4/6
        slab(r,"sleeper",x,0,0,.24,.125,2.28,.05,STONE)
        for z in (-.7175,.7175):
            box(r,"baseplate",x,.141,z,.20,.032,.25,DARK)
            for side in (-1,1):
                box(r,"spring_clip",x,.164,z+side*.089,.085,.045,.042,BRASS,.008)
    for z in (-.7175,.7175):
        for y,w,h in ((.172,.15,.04),(.224,.053,.072),(.279,.083,.042)):
            box(r,"running_rail",0,y,z,4,h,w,STEEL if y>.27 else ALLOY)
    for x in (-1.5,0,1.5):
        drum(r,"insulator",x,1.1,.04,.19,.10,CREAM,8)
    box(r,"conductor",0,.199,1.1,4,.06,.09,ALLOY)
    box(r,"shield",0,.258,1.12,4,.045,.26,GOLD,.008)
    # Szyny i podkłady mają wspólną oś z wagonem po wycentrowaniu AABB.
    box(r,"sleeper_end",0,.052,-1.19,4,.09,.12,STONE,.012)


def running_gear(r):
    slab(r,"solebar",0,.82,0,13.2,.37,2.46,.16,NAVY)
    for x in (-4.42,4.42):
        slab(r,"bogie_frame",x,.35,0,2.2,.28,1.88,.13,ALLOY)
        for dx in (-.72,.72):
            for s in (-1,1):
                z=s*.7175
                rod(r,"wheel",(x+dx,.34,z-.078),(x+dx,.34,z+.078),.34,DARK,20)
                rod(r,"axlebox",(x+dx,.34,s*.79),(x+dx,.34,s*.95),.14,STEEL,10)
                for k in range(3):
                    drum(r,"spring",x+dx,s*1.01,.50+k*.06,.54+k*.06,.115,ALLOY,10)
    for x in (-2.0,.4,2.0):
        box(r,"battery_chest",x,.67,0,1.20,.39,1.8,DARK,.04)
        for dx in (-.44,.44):
            box(r,"retaining_strap",x+dx,.67,0,.045,.40,1.82,STEEL)


def train(r, opened):
    running_gear(r)
    slab(r,"saloon_floor",0,1.14,0,13.5,.16,2.8,.055,ALLOY)
    roof=[(-1.40,3.38),(-1.35,3.49),(-1.14,3.58),(-.84,3.60),
          (.84,3.60),(1.14,3.58),(1.35,3.49),(1.4,3.38),
          (1.31,3.36),(1.20,3.43),(-1.20,3.43),(-1.31,3.36)]
    prism(r,"cambered_roof",roof,"x",-6.75,6.75,NAVY)
    for x in (-5.8,-3.8,-1.8,.2,2.2,4.2,6.2):
        for z in (-.70,.70):
            box(r,"roof_seam",x,3.594,z,.035,.011,.26,ALLOY)
    for x in (-6.69,6.69):
        box(r,"bulkhead",x,2.34,0,.12,2.08,2.70,TILE,.04)
        box(r,"gangway",x*1.003,2.35,0,.12,1.88,1.02,RUBBER,.055)
    for s in (-1,1):
        z=s*1.35
        box(r,"cantrail",0,3.265,z,13.48,.27,.095,CREAM,.025)
        for side in (-1,1):
            cx=side*3.95
            panel(r,"lower_shell",cx,1.65,z,5.54,.70,.095,.045,TILE)
            box(r,"waist_moulding",cx,1.997,z,5.54,.062,.10,BRASS,.012)
            for k in range(3):
                box(r,"pressed_flute",cx,1.40+k*.105,z+s*.05,5.32,.024,.012,ALLOY)
            for j in range(3):
                x=side*(2.10+j*1.845)
                for dx in (-.835,.835):
                    box(r,"window_gasket",x+dx,2.56,z,.11,1.14,.074,RUBBER,.018)
                for dy in (-.52,.52):
                    box(r,"window_gasket",x,2.56+dy,z,1.65,.10,.074,RUBBER,.016)
                    box(r,"window_lip",x,2.56+dy,z+s*.041,1.60,.037,.018,STEEL)
                box(r,"window",x,2.56,z,1.60,.97,.014,GLASS)
                if not opened:
                    box(r,"smoked_backing",x,2.56,z-s*.025,1.59,.97,.015,NAVY)
                box(r,"window_pillar",x+side*.882,2.56,z,.101,1.15,.10,CREAM,.015)
        if opened and s == -1:
            for side in (-1,1):
                box(r,"door_jamb",side*1.2,2.28,z,.075,1.96,.10,GOLD,.012)
        else:
            for side in (-1,1):
                x=side*.592
                panel(r,"sliding_leaf",x,2.216,z,1.17,1.835,.10,.035,ALLOY)
                panel(r,"door_glass",x,2.66,z+s*.053,.88,.70,.012,.065,GLASS)
                box(r,"door_seal",side*.029,2.22,z+s*.045,.038,1.80,.04,RUBBER)
        panel(r,"route_plate",0,3.255,z+s*.052,1.54,.22,.02,.04,NAVY)
    lettering(r,"KAMIENNA",0,3.19,1.416,.215,CREAM)
    # Malowany znak Iskry z obu stron pudła, włącznie z burtą przy peronie.
    for s in (-1,1):
        prism(r,"spark_flash",[(3.28,1.96),(2.91,1.72),(3.17,1.72),(2.99,1.44),
                               (3.60,1.80),(3.32,1.80),(3.55,1.96)],"z",
              s*1.409-.002,s*1.409+.002,CREAM)
        # Rdza przy dolnej krawędzi pudła i zacieki spod okien.
        for x,w,h in ((-6.1,.55,.16),(-4.3,.30,.10),(-2.0,.70,.13),(2.2,.40,.18),(3.6,.62,.12),(5.8,.35,.15)):
            box(r,"rust_bloom",x*s,1.31+h/2,s*1.40,w,h,.004,RUST)
        for x in (-5.2,-2.6,2.9,4.9):
            box(r,"grime_streak",x*s+.3,1.66,s*1.40,.05,.62,.004,RUST)
    if opened:
        for side in (-1,1):
            for x in (-5.35,-3.1,3.1,5.35):
                z=side*.99
                box(r,"seat_plinth",x,1.49,z,1.54,.36,.43,NAVY,.04)
                box(r,"seat_cushion",x,1.73,z,1.65,.14,.54,FABRIC,.052)
                box(r,"seat_back",x,1.99,side*1.228,1.65,.49,.10,FABRIC,.045)
            for x in (-5.95,-1.64,1.64,5.95):
                rod(r,"grab_pole",(x,1.30,side*.68),(x,3.44,side*.68),.028,BRASS,10)
            rod(r,"grab_rail",(-6.1,3.13,side*.68),(6.1,3.13,side*.68),.029,STEEL,10)
            for x in (-4,-2,2,4):
                box(r,"saloon_light",x,3.413,side*.45,1.35,.05,.14,WHITE,.018)


@model((13.5,3.6,2.8),(-.40,.17,-1),15000)
def train_car_open(r):
    train(r,True)


@model((13.5,3.6,2.8),(.45,.24,1),15000)
def train_car(r):
    train(r,False)


CAB_BACK=-.80
# Poziomy pudła czoła: (y, półszerokość, czoło z, faza narożnika, materiał pasa nad poziomem).
CAB_LEVELS=((.98,1.40,.76,.30,TILE),(1.36,1.40,.80,.31,TILE),(1.97,1.40,.80,.32,BRASS),
            (2.03,1.40,.80,.32,TILE),(2.18,1.40,.80,.32,INK),(3.18,1.40,.44,.28,CREAM),
            (3.40,1.40,.31,.25,NAVY),(3.49,1.35,.20,.21,NAVY),(3.58,1.14,.07,.15,NAVY),
            (3.60,.84,.02,.10,None))


def cab_front(y):
    """Z płaskiej części czoła na wysokości y (pionowy dół, pochylona szyba)."""
    for (y0,_,z0,_,_),(y1,_,z1,_,_) in zip(CAB_LEVELS,CAB_LEVELS[1:]):
        if y0 <= y <= y1:
            return z0+(z1-z0)*(y-y0)/(y1-y0)
    return CAB_LEVELS[0][2]


@model((2.8,3.6,1.98),(.55,.22,1))
def train_cab(r):
    # Czoło do styku z met_train_car: przekrój 2,8 × 3,6 i ta sama paleta, tył na z=-0,80.
    rings=[]
    for y,w,zf,c,_ in CAB_LEVELS:
        rings.append([(-w,y,CAB_BACK),(w,y,CAB_BACK),(w,y,zf-c),(w-c*.42,y,zf-c*.22),(w-c,y,zf),
                      (-w+c,y,zf),(-w+c*.42,y,zf-c*.22),(-w,y,zf-c)])
    def skin(ring,edge):
        mat=CAB_LEVELS[ring][4]
        if mat == INK and edge in (0,1,7):
            return TILE  # boki pudła; czarna maska tylko na czole
        return mat
    loft(r,"cab_shell",rings,TILE,top_mat=NAVY,bottom_mat=DARK,face_mat=skin)
    for x in (-1.0,-.4,.4,1.0):
        box(r,"roof_seam",x*.6,3.594,-.4,.035,.011,.7,ALLOY)
    # Szyby czołowe na pochyleniu i drzwi ewakuacyjne pośrodku.
    def on_front(x,y,lift=0):
        return (x,y,cab_front(y)+lift)
    for s in (-1,1):
        x0,x1=s*.47,s*1.02
        corners=[on_front(x0,2.30,.006),on_front(x1,2.30,.006),on_front(x1*.98,3.08,.006),on_front(x0,3.08,.006)]
        surface(r,"windscreen",corners,[(0,1,2,3)],GLASS)
        for a,b in ((0,1),(1,2),(2,3),(3,0)):
            beam(r,"screen_gasket",corners[a],corners[b],.04,.025,RUBBER,up=(0,.35,1))
        beam(r,"wiper_arm",on_front(s*.62,2.36,.03),on_front(s*.88,2.86,.03),.022,.018,DARK,up=(0,.35,1))
        beam(r,"wiper_blade",on_front(s*.78,2.33,.045),on_front(s*.95,2.84,.045),.012,.03,RUBBER,up=(0,.35,1))
        rod(r,"wiper_spindle",on_front(s*.62,2.36,0),on_front(s*.62,2.36,.05),.025,DARK,8)
        # Reflektory: podwójne, ciepła biel, w czarnej oprawie.
        panel(r,"headlamp_cluster",s*.78,1.60,.815,.58,.26,.05,.06,INK)
        for dx in (-.13,.13):
            rod(r,"lamp_ring",(s*.78+dx,1.60,.83),(s*.78+dx,1.60,.852),.085,STEEL,16)
            rod(r,"headlamp",(s*.78+dx,1.60,.852),(s*.78+dx,1.60,.862),.066,WHITE,16)
        rod(r,"marker_lamp",(s*1.0,3.30,cab_front(3.30)+.0),(s*1.0,3.30,cab_front(3.30)+.04),.045,AMBER,12)
        # Okno kabiny na boku, jak okna salonu.
        x=s*1.40
        box(r,"cab_side_window",s*1.392,2.62,-.38,.014,.80,.66,GLASS)
        for dz in (-.36,.36):
            box(r,"side_gasket",s*1.385,2.62,-.38+dz,.03,.86,.06,RUBBER)
        for dy in (-.42,.42):
            box(r,"side_gasket",s*1.385,2.62+dy,-.38,.03,.06,.78,RUBBER)
    # Drzwi ewakuacyjne: zawias u dołu, szyba, uchwyt.
    for x in (-.41,.41):
        beam(r,"door_seam",on_front(x,1.12,.004),on_front(x,2.18,.004),.022,.01,RUBBER)
        beam(r,"door_seam",on_front(x,2.18,.004),on_front(x,3.10,.004),.022,.01,RUBBER,up=(0,.35,1))
    beam(r,"door_seam",on_front(-.41,1.12,.004),on_front(.41,1.12,.004),.022,.01,RUBBER)
    corners=[on_front(-.32,2.32,.006),on_front(.32,2.32,.006),on_front(.32,2.86,.006),on_front(-.32,2.86,.006)]
    surface(r,"door_glass",corners,[(0,1,2,3)],GLASS)
    for a,b in ((0,1),(1,2),(2,3),(3,0)):
        beam(r,"door_gasket",corners[a],corners[b],.035,.022,RUBBER,up=(0,.35,1))
    panel(r,"destination_box",0,3.0,cab_front(3.0)+.04,.74,.15,.08,.02,INK)
    lettering(r,"KAMIENNA",0,2.955,cab_front(3.0)+.082,.10,AMBER)
    for x in (-.25,.25):
        rod(r,"door_hinge",(x-.08,1.13,.81),(x+.08,1.13,.81),.025,DARK,8)
    box(r,"door_handle",0,1.80,.825,.30,.035,.03,STEEL)
    box(r,"ramp_tread",0,1.45,.808,.70,.30,.01,DARK)
    for i in range(4):
        box(r,"ramp_rib",0,1.34+i*.07,.815,.66,.018,.012,ALLOY)
    # Podwozie: ostojnica, zgarniacz, przeciwwspinacz i sprzęg.
    slab(r,"underframe",0,.80,-.10,2.46,.18,1.40,.10,NAVY)
    prism(r,"obstacle_deflector",[(.30,0),(.64,0),(.68,.05),(.78,.58),(.60,.58),(.30,.10)],"x",-.95,.95,DARK)
    for i in range(3):
        box(r,"anticlimber_rib",0,.84+i*.06,.86,2.30,.03,.06,ALLOY)
    box(r,"anticlimber",0,.90,.80,2.40,.20,.08,ALLOY,.02)
    for s in (-1,1):
        box(r,"deflector_stripe",s*.62,.30,.735,.18,.30,.008,GOLD)
    rod(r,"coupler_shank",(0,.62,.40),(0,.62,1.02),.075,DARK,12)
    box(r,"coupler_head",0,.62,1.08,.34,.30,.12,ALLOY,.03)
    box(r,"coupler_face",0,.62,1.142,.26,.22,.012,STEEL)
    for s in (-1,1):
        tube(r,"air_hose",[(s*.22,.78,.70),(s*.28,.55,.85),(s*.20,.46,.98)],.022,RUBBER,6)
    # Zabrudzenia, rdza przy dole i graffiti Iskry.
    for i in range(15):
        x=-1.04+i*.149
        h=.05+.07*abs(math.sin(i*2.3))
        box(r,"rust_edge",x,1.0+h/2,cab_front(1.0+h/2)+.003,.15,h,.004,RUST)
    for x in (-.98,-.55,.52,.96):
        beam(r,"rain_streak",on_front(x,2.29,.004),on_front(x+.02,1.86,.004),.025,.004,RUST)
    for s in (-1,1):
        for i in range(8):
            z=-.74+i*.17
            h=.04+.08*abs(math.sin(i*1.7+s))
            box(r,"rust_edge",s*1.401,1.0+h/2,z,.004,h,.17,RUST)
    lettering(r,"ISKRA",-.70,1.12,.808,.19,GOLD)
    prism(r,"spark_tag",bolt_outline(.56,1.08,.34),"z",.802,.808,GOLD)
    prism(r,"spark_tag_side",[(z,y) for z,y in bolt_outline(-.30,1.18,.70)],"x",1.400,1.406,GOLD)


def stairs(r, run, rise, width, count):
    depth=run/count
    step=rise/count
    for i in range(count):
        z=-run/2+(i+.5)*depth
        y=(i+1)*step
        box(r,"tread",0,y-.032,z,width-.14,.064,depth,ALLOY,.012)
        box(r,"step_nose",0,y-.015,z-depth*.44,width-.18,.031,.025,BRASS)
        box(r,"riser",0,y-step/2-.02,z-depth*.47,width-.14,step,.024,DARK)
    for s in (-1,1):
        x=s*(width/2-.045)
        profile=[(-run/2,0),(-run/2,step), (run/2,rise+step*.1),(run/2,rise-.30)]
        prism(r,"stringer",profile,"x",x-.045,x+.045,ALLOY)
        for i in range(6):
            z=-run/2+.05+i*(run-.10)/5
            y=(z+run/2)*rise/run
            rod(r,"newel",(x,y+.09,z),(x,y+1.03,z),.026,STEEL,8)
        rod(r,"guard_midrail",(x,.59,-run/2),(x,rise+.59,run/2),.02,ALLOY)
        rod(r,"handrail",(x,1.01,-run/2),(x,rise+1.01,run/2),.036,BRASS,10)


ESC_TAN=math.tan(math.radians(26))
ESC_RUN=12*math.cos(math.radians(26))
ESC_RISE=12*math.sin(math.radians(26))
ESC_LAND=.9
ESC_LEN=ESC_RUN+2*ESC_LAND


@model((1.6,ESC_RISE+1.045,ESC_LEN), (.62,.85,-1), 6000)
def escalator(r):
    # Bieg 12 m pod 26° plus podesty 0,9 m z płytami grzebieniowymi na obu końcach.
    L,f=ESC_LEN,.05
    z0=-L/2+ESC_LAND
    z1=z0+ESC_RUN
    top=ESC_RISE+f
    count=26
    run,rise=ESC_RUN/count,ESC_RISE/count
    def along(lift):
        """Linia nosków stopni przesunięta o lift: punkty (z, y) od dołu do góry."""
        return [(-L/2,f+lift),(z0,f+lift),(z1,top+lift),(L/2,top+lift)]
    for zc,y in ((-L/2+ESC_LAND/2,0),(L/2-ESC_LAND/2,ESC_RISE)):
        box(r,"landing_plate",0,y+f/2,zc,1.0,f,ESC_LAND,ALLOY)
        for i in range(7):
            box(r,"landing_grip",-.36+i*.12,y+f+.002,zc,.03,.004,ESC_LAND-.08,STEEL)
    for zc,y,side in ((z0,f,-1),(z1,top,1)):
        box(r,"comb_plate",0,y+.012,zc+side*.07,1.0,.024,.14,STEEL,.006)
        for i in range(12):
            box(r,"comb_tooth",-.44+i*.08,y+.008,zc-side*.03,.035,.016,.07,GOLD)
    for i in range(count):
        za=z0+i*run
        y=f+(i+1)*rise
        box(r,"step_tread",0,y-.03,za+run/2,.98,.06,run,STEEL)
        box(r,"step_riser",0,y-rise/2-.015,za+.012,.98,rise,.024,INK)
        box(r,"step_edge",0,y+.001,za+.03,.98,.004,.05,GOLD)
        for s in (-1,1):
            box(r,"step_edge",s*.465,y+.001,za+run/2,.05,.004,run-.06,GOLD)
        for x in (-.30,-.10,.10,.30):
            box(r,"tread_cleat",x,y+.002,za+run/2+.02,.012,.004,run-.12,ALLOY)
    soffit=top-1.15
    zs=z0+(1.15-f)/ESC_TAN
    for s in (-1,1):
        skirt=along(.10)+[(L/2,top-.40),(z1,top-.40),(z0,0),(-L/2,0)]
        prism(r,"skirt_panel",skirt,"x",s*.49,s*.52,STEEL)
        prism(r,"decking",along(.10)+along(.17)[::-1],"x",s*.52,s*.80,ALLOY)
        # Cokół: obudowa kratownicy aż do podłogi i spodu biegu.
        plinth=[(-L/2,0),(zs,0),(z1,soffit),(L/2,soffit),(L/2,top+.12),(z1,top+.12),(z0,f+.12),(-L/2,f+.12)]
        prism(r,"plinth_cladding",plinth,"x",s*.74,s*.80,NAVY)
        prism(r,"plinth_trim",[(z,y) for z,y in along(.0)]+[(z,y-.05) for z,y in along(.0)][::-1],
              "x",s*.80,s*.806,BRASS)
        x=s*.64
        base=along(.17)
        crest=along(.90)
        pane=[(z+(.45 if z==-L/2 else -.45 if z==L/2 else 0),y) for z,y in base]
        pane+= [(z+(.45 if z==-L/2 else -.45 if z==L/2 else 0),y) for z,y in crest][::-1]
        prism(r,"balustrade_glass",pane,"x",x-.01,x+.01,GLASS)
        for (za,ya),(zb,yb) in zip(base,base[1:]):
            beam(r,"glass_clamp",(x,ya+.03,za),(x,yb+.03,zb),.05,.07,ALLOY)
        lights=along(.84)
        for (za,ya),(zb,yb) in zip(lights,lights[1:]):
            za,zb=max(za,-L/2+.45),min(zb,L/2-.45)
            beam(r,"handrail_light",(x-s*.025,ya,za),(x-s*.025,yb,zb),.012,.035,WHITE)
        rail=[]
        zn,yc,R=-L/2+.45,f+.55,.40
        for k in range(9):
            a=math.radians(270-k*22.5)
            rail.append((x,yc+R*math.sin(a),zn+R*math.cos(a)))
        rail+= [(x,f+.95,z0-.12),(x,f+.95+.12*ESC_TAN*.5,z0+.05),
                (x,top+.95-.12*ESC_TAN*.5,z1-.05),(x,top+.95,z1+.12)]
        zn,yc=L/2-.45,top+.55
        for k in range(9):
            a=math.radians(90-k*22.5)
            rail.append((x,yc+R*math.sin(a),zn+R*math.cos(a)))
        tube(r,"handrail_belt",rail,.045,RUBBER,8)
    prism(r,"truss_soffit",[(zs,0),(z1,soffit),(L/2,soffit),(L/2,soffit+.05),(z1,soffit+.05),(zs,.05)],
          "x",-.80,.80,NAVY)
    box(r,"truss_end",0,soffit+(top-soffit)/2,L/2-.02,1.48,top-soffit,.04,NAVY)


@model((1.8,6.53,9), (1,.36,-.63))
def stairs_steel(r):
    stairs(r,9,5.5,1.8,32)


def rails(r, length, z, bottom=0, truss=False):
    for x in (-length*.48,0,length*.48):
        slab(r,"foot_plate",x,bottom,z,.15,.045,.18,.02,ALLOY)
        box(r,"stanchion",x,bottom+.54,z,.066,1.04,.07,STEEL,.01)
        box(r,"brass_collar",x,bottom+.86,z,.079,.09,.081,BRASS,.01)
    for y,rad,mat in ((.12,.032,ALLOY),(.48,.024,STEEL),(1.06,.045,BRASS)):
        rod(r,"rail",(-length/2,bottom+y,z),(length/2,bottom+y,z),rad,mat,10)
    for i in range(8):
        x=-length/2+i*length/8
        if truss:
            beam(r,"lattice",(x,bottom+(.15 if i%2 else .99),z),
                 (x+length/8,bottom+(.99 if i%2 else .15),z),.052,.065,ALLOY)
        else:
            rod(r,"baluster",(x+.25,bottom+.14,z),(x+.25,bottom+1.04,z),.015,ALLOY)


@model((4,1.1,.18))
def gallery_railing(r):
    rails(r,4,0)


@model((4,1.45,2.4),(.85,.55,1))
def footbridge(r):
    for z in (-1.10,1.10):
        box(r,"plate_girder",0,.155,z,4,.31,.10,NAVY)
        box(r,"bottom_flange",0,.028,z,4,.055,.18,STEEL)
        rails(r,4,z,.345,True)
    for i in range(12):
        x=-2+(i+.5)/3
        box(r,"deck_plate",x,.30,0,.328,.09,2.4,ALLOY,.01)
        for z in (-.75,0,.75):
            box(r,"grip_strip",x,.346,z,.06,.006,.58,STEEL)
    for x in (-1.73,0,1.73):
        box(r,"crossmember",x,.14,0,.12,.23,2.30,STEEL)


def signal(r,x,y,z,scale=1):
    def p(dx,dy,dz):
        return (x+dx*scale,y+dy*scale,z+dz*scale)
    panel(r,"signal_back",*p(0,.51,0),.44*scale,1.02*scale,.14*scale,.10*scale,NAVY)
    for i,mat in enumerate((WHITE,GREEN,AMBER)):
        h=.22+i*.30
        rod(r,"lens_ring",p(0,h,.055),p(0,h,.125),.116*scale,ALLOY,16)
        rod(r,"signal_lens",p(0,h,.123),p(0,h,.16),.090*scale,mat,16)
        arc(r,"rain_hood","z",z+.19*scale,.23*scale,.135*scale,.15*scale,
            y+h*scale,0,180,.015*scale,DARK,12,offset=x)


@model((.55,2.37,.61))
def signal_lamp(r):
    slab(r,"base",0,0,0,.55,.12,.47,.06,ALLOY)
    rod(r,"mast",(0,.12,0),(0,1.80,0),.072,STEEL,12)
    for h in (.27,1.15):
        drum(r,"joint",0,0,h,h+.08,.093,BRASS,12)
    signal(r,0,1.35,.07)


@model((8,6,1.775),(.36,.21,1))
def tunnel_portal(r):
    for s in (-1,1):
        box(r,"abutment",s*3.64,1.65,0,.72,3.3,1.42,STONE,.055)
        for y in (.20,2.90,3.23):
            box(r,"impost_course",s*3.62,y,0,.76,.17,1.5,CREAM,.024)
    arc(r,"lining","z",0,1.4,4,2.7,3.3,0,180,.68,STONE,36)
    for i in range(21):
        arc(r,"arch_block","z",.69,.14,4,2.7,3.3,i*180/21+.22,(i+1)*180/21-.22,
            .67,CREAM if i%4 else ALLOY,2)
    signal(r,3.59,1.5,.75,.90)
    for s in (-1,1):
        for i in range(5):
            panel(r,"jamb_tile",s*3.65,.65+i*.40,.724,.56,.38,.04,.025,TILE)


@model((5.4,4.4,.615),(.40,.22,1))
def wall_tile_arch(r):
    for s in (-1,1):
        box(r,"jamb",s*2.14,1.18,0,1.12,2.36,.55,STONE,.025)
        for j in range(7):
            for i in range(3):
                x=s*(1.59+(i+.5)*.36)
                box(r,"glazed_brick",x,.19+j*.327,.273,.349,.316,.037,
                    CREAM if j in (1,5) else TILE,.009)
    arc(r,"arch_back","z",0,.54,2.70,2.04,2.36,0,180,1.11,STONE,28)
    for i in range(21):
        for radius,rise,thick,mat in ((2.70,2.04,.72,TILE),(1.97,1.31,.38,CREAM)):
            arc(r,"glazed_wedge","z",.275,.048,radius,rise,2.36,i*180/21+.19,
                (i+1)*180/21-.19,thick,mat,2)
    badge(r,"KAMIENNA",0,3.92,.31,2.30,.43)


@model((8,2,.345),(.22,.16,1))
def departure_board(r):
    panel(r,"cast_frame",0,1,0,8,2,.28,.13,ALLOY)
    panel(r,"rolled_lip",0,1,.134,7.84,1.84,.06,.09,BRASS)
    panel(r,"recess",0,1,.162,7.70,1.72,.027,.065,NAVY)
    badge(r,"KAMIENNA",-2.75,1.61,.175,1.75,.28)
    for row in range(3):
        y=.45+row*.36
        lettering(r,"PERON "+str(1+row%2),-2.95,y-.069,.18,.205,CREAM)
        for col in range(16):
            x=-1.94+col*.36
            panel(r,"split_flap",x,y,.179,.34,.265,.012,.022,DARK)
            box(r,"flap_spindle",x,y,.188,.30,.015,.008,ALLOY)
        rod(r,"route_indicator",(3.44,y,.18),(3.44,y,.191),.052,AMBER if row==2 else BRASS,12)
    for x in (-3.88,3.88):
        bolts(r,x,1,.145,.044,.78)


@model((1.474,1.13,.356),(.39,.22,1))
def station_clock(r):
    box(r,"wall_shoe",-.669,.66,0,.10,.67,.24,ALLOY,.025)
    for y in (.59,.79):
        rod(r,"bracket",(-.66,y,0),(-.20,y,0),.038,BRASS,10)
    cx,cy=.19,.57
    rod(r,"drum",(cx,cy,-.14),(cx,cy,.14),.565,NAVY,48)
    for s in (-1,1):
        rod(r,"bezel",(cx,cy,s*.135),(cx,cy,s*.151),.548,BRASS,48)
        rod(r,"dial",(cx,cy,s*.149),(cx,cy,s*.154),.501,CREAM,48)
        for i in range(60):
            a=i*math.tau/60
            def polar(radius,z):
                return (cx+s*radius*math.sin(a),cy+radius*math.cos(a),s*z)
            beam(r,"index",polar(.39 if i%5==0 else .445,.156),polar(.467,.156),
                 .012,.016 if i%5==0 else .009,NAVY)
        for dx,dy in ((-.22,.15),(.279,.239)):
            beam(r,"hand",(cx,cy,s*.164),(cx+s*dx,cy+dy,s*.164),.028,.035,NAVY)
        rod(r,"pivot",(cx,cy,s*.162),(cx,cy,s*.174),.041,BRASS,12)


@model((.936,1.111,1.424),(.85,.40,1))
def ticket_gate(r):
    slab(r,"plinth",-.22,0,0,.45,.11,1.25,.07,DARK)
    profile=[(-.71,.18),(-.59,.09),(.52,.09),(.70,.24),(.70,.78),
             (.57,1.04),(-.54,1.10),(-.71,.94)]
    prism(r,"turnstile_body",profile,"x",-.44,-.03,ALLOY)
    for x in (-.445,-.024):
        prism(r,"enamel_cheek",[(u*.93,.53+(v-.53)*.83) for u,v in profile],"x",x-.012,x+.012,TILE)
    rod(r,"pawl",(-.04,.71,.04),(.07,.71,.04),.135,DARK,16)
    for i in range(3):
        a=.32+i*math.tau/3
        rod(r,"tripod_arm",(.044,.71,.04),(.46,.71+.40*math.cos(a),.04+.40*math.sin(a)),
            .028,STEEL,10)
    slab(r,"validator",-.235,1.025,.31,.29,.052,.33,.038,NAVY)
    box(r,"reader_status",-.235,1.078,.32,.17,.012,.023,GREEN)
    for i in range(3):
        box(r,"entry_chevron",-.235,.48+i*.08,.707,.18-i*.045,.025,.014,CREAM)


@model((2.8,2.62,2.1))
def ticket_booth(r):
    slab(r,"kiosk_floor",0,0,0,2.8,.09,2.1,.065,ALLOY)
    slab(r,"roof_valance",0,2.48,0,2.8,.14,2.1,.075,TILE)
    for x in (-1.30,1.30):
        for z in (-.94,.94):
            box(r,"mullion",x,1.28,z,.10,2.46,.11,ALLOY,.017)
        box(r,"side_kick",x,.52,0,.10,.91,1.88,TILE,.022)
        box(r,"side_glass",x,1.72,0,.016,1.43,1.83,GLASS)
        box(r,"glazing_bead",x,1.01,0,.11,.055,1.88,BRASS)
    box(r,"front_apron",0,.49,.94,2.58,.82,.10,TILE,.026)
    for x in (-.98,-.50,0,.50,.98):
        panel(r,"pressed_fluting",x,.51,1.001,.34,.60,.019,.045,NAVY)
    slab(r,"service_counter",0,.90,.79,2.74,.095,.48,.058,CREAM)
    for x in (-.87,.87):
        box(r,"fixed_glass",x,1.74,.94,.80,1.48,.018,GLASS)
        box(r,"glazing_bar",x*.54,1.74,.94,.045,1.49,.06,BRASS)
    box(r,"cashier_glass",0,1.88,.94,.89,1.18,.018,GLASS)
    box(r,"rear_spandrel",-.92,1.26,-.94,.79,2.34,.09,NAVY)
    badge(r,"KAMIENNA",0,2.39,.97,1.48,.18)


@model((3.1,2.6,1.5))
def kiosk_shutter(r):
    box(r,"kiosk_shell",0,1.23,-.07,2.96,2.46,1.34,TILE,.065)
    panel(r,"shutter_recess",0,1.30,.613,2.63,1.88,.05,.05,INK)
    for i in range(17):
        y=.47+i*.102
        prism(r,"roller_lath",[(.638,y),(.662,y+.013),(.678,y+.071),(.646,y+.096)],
              "x",-1.27,1.27,ALLOY if i%5 else STEEL)
    for s in (-1,1):
        box(r,"roller_track",s*1.30,1.33,.651,.086,1.92,.11,BRASS,.013)
    slab(r,"counter_sill",0,.30,.51,2.9,.09,.47,.055,CREAM)
    panel(r,"roller_cassette",0,2.37,.57,3.1,.46,.34,.072,NAVY)
    badge(r,"ISKRA",0,2.38,.745,1.25,.28)
    panel(r,"lock_plate",0,.49,.68,.15,.11,.028,.02,BRASS)


@model((2.35,.877,.68))
def bench_station(r):
    for x in (-.88,.88):
        profile=[(-.34,0),(-.22,0),(-.11,.28),(.18,.28),(.24,0),(.34,0),
                 (.29,.40),(.03,.41),(-.18,.81),(-.26,.80),(-.18,.37),(-.28,.34)]
        prism(r,"cast_standard",profile,"x",x-.043,x+.043,TILE)
        rod(r,"leg_medallion",(x-.05,.32,-.04),(x+.05,.32,-.04),.068,BRASS,16)
        tube(r,"armrest",[(x,.39,.27),(x,.57,.25),(x,.60,.18),(x,.60,-.13),(x,.56,-.20)],
             .024,BRASS,10)
    for j in range(4):
        z=-.12+j*.113
        box(r,"seat_slat",0,.427,z,2.35,.075,.103,WOOD,.016)
        for x in (-.88,.88):
            drum(r,"seat_rivet",x,z,.465,.472,.017,BRASS,8)
    for j in range(3):
        box(r,"back_slat",0,.55+j*.135,-.175-j*.041,2.35,.114,.063,WOOD,.018)
    rod(r,"leg_tie",(-.87,.25,-.04),(.87,.25,-.04),.034,ALLOY)


@model((2.08,1.94,.92))
def bunk_bed(r):
    for x in (-.97,.97):
        for z in (-.40,.40):
            rod(r,"bedpost",(x,.024,z),(x,1.91,z),.034,TILE,12)
            drum(r,"foot",x,z,0,.052,.056,RUBBER,8)
            drum(r,"finial",x,z,1.90,1.94,.042,BRASS,10)
        for h in (.48,1.51,1.84):
            rod(r,"end_rail",(x,h,-.40),(x,h,.40),.025,TILE,8)
    for y in (.34,1.37):
        box(r,"spring_frame",0,y,0,2.03,.105,.88,ALLOY,.03)
        box(r,"ticking",0,y+.12,0,1.92,.17,.83,CREAM,.055)
        box(r,"quilt",.23,y+.179,0,1.34,.105,.86,FABRIC,.045)
        for i in range(4):
            box(r,"quilt_welt",-.27+i*.32,y+.231,0,.015,.008,.75,TILE)
        box(r,"pillow",-.72,y+.25,0,.40,.12,.64,PAPER,.052)
    rod(r,"guard",(-.96,1.78,.40),(.44,1.78,.40),.022,TILE,8)
    for x in (.51,.88):
        rod(r,"ladder_stile",(x,.06,.45),(x,1.64,.45),.023,STEEL,8)
    for i in range(5):
        rod(r,"rung",(.51,.23+i*.27,.45),(.88,.23+i*.27,.45),.019,STEEL,8)


def cloth(r,name,cols,rows,point,mat):
    verts=[point(i/cols,j/rows) for j in range(rows+1) for i in range(cols+1)]
    faces=[]
    for j in range(rows):
        for i in range(cols):
            k=j*(cols+1)+i
            faces.append((k,k+1,k+cols+2,k+cols+1))
    fabric=surface(r,name,verts,faces,mat)
    for p in fabric.data.polygons:
        p.use_smooth=True


@model((2,2.003,.216))
def curtain_rail(r):
    rod(r,"curtain_rod",(-1,1.96,0),(1,1.96,0),.028,BRASS,12)
    for x in (-.96,.96):
        rod(r,"finial",(x-.035,1.96,0),(x+.035,1.96,0),.052,BRASS,12)
    for side,lo,hi in ((-1,-.93,-.32),(1,.05,.91)):
        def pleat(u,v):
            x=lo+(hi-lo)*u + side*.07*(1-v)*math.sin(math.pi*u)
            wave=math.cos(u*math.tau*5)
            return (x,.05+.035*wave+v*(1.85-.035*wave),.077*wave+.030*math.sin(v*4+u*7))
        cloth(r,"pleated_drape",40,7,pleat,FABRIC)
        cloth(r,"woven_hem",40,1,lambda u,v:(lambda p:(p[0],p[1],p[2]+.002))(
            pleat(u,.085+.023*v)),TILE)
        for i in range(6):
            x=lo+(hi-lo)*i/5
            tube(r,"hanger_loop",[(x,1.89,.054),(x,1.97,.044),(x,2.01,0),
                 (x,1.98,-.043),(x,1.91,-.043)],.009,STEEL,6)


@model((2.027,.78,.584))
def sandbag_wall(r):
    for row in range(4):
        count=3 if row%2==0 else 4
        for i in range(count):
            w=2/count
            x=-1+(i+.5)*w
            y=row*.185
            z=.036*math.sin(row*5+i*2)
            levels=[(y,w*.42,.16,0),(y+.044,w*.50,.239,.01),
                    (y+.12,w*.52,.251,0),(y+.194,w*.44,.215,-.012),(y+.225,w*.32,.15,-.005)]
            form(r,"canvas_sack",x,z,levels,FABRIC if (row+i)%4 else WOOD,12)
            tube(r,"stitched_seam",[(x-w*.45,y+.135,z+.10),(x-w*.31,y+.126,z+.22),
                 (x,y+.119,z+.255),(x+w*.30,y+.135,z+.222),(x+w*.44,y+.14,z+.13)],.007,CREAM,5)


@model((4.02,.49,.229))
def cable_bundle_wall(r):
    for i in range(7):
        y=.12+i*.047
        pts=[(-2+j*.25,y-.055*abs(math.sin(j*math.pi/8))+.012*math.sin(i+j*.72),
              .055+.012*math.cos(i*2+j*.36)) for j in range(17)]
        tube(r,"sheathed_cable",pts,.017+i%3*.004, (INK,NAVY,RUBBER)[i%3],8)
    for x in (-1.93,0,1.93):
        panel(r,"saddle",x,.25,-.047,.16,.49,.08,.026,ALLOY)
        box(r,"keeper",x,.25,.101,.068,.44,.044,STEEL,.012)
        bolts(r,x,.25,.124,.013,.17,.012)


@model((4,.681,.95),(.55,-.4,1))
def pipe_run_ceiling(r):
    for z,radius,mat in ((-.28,.145,TILE),(.06,.096,STEEL),(.32,.055,BRASS)):
        rod(r,"service_main",(-2,.20,z),(2,.20,z),radius,mat,16)
        for x in (-1.35,.96):
            rod(r,"flange",(x-.035,.20,z),(x+.035,.20,z),radius+.028,ALLOY,12)
            for i in range(6):
                a=i*math.tau/6
                y=.2+(radius+.012)*math.sin(a)
                zz=z+(radius+.012)*math.cos(a)
                rod(r,"flange_nut",(x+.034,y,zz),(x+.05,y,zz),.012,BRASS,6)
    for x in (-1.70,1.72):
        for z in (-.41,.41):
            rod(r,"hanger",(x,.06,z),(x,.64,z),.018,STEEL,8)
            slab(r,"ceiling_foot",x,.62,z,.16,.06,.13,.018,ALLOY)
        box(r,"trapeze",x,.037,0,.10,.075,.91,ALLOY,.012)


@model((3.6,.26,2.4),(.44,.88,1))
def grate_ceiling(r):
    for s in (-1,1):
        box(r,"perimeter_angle",s*1.74,.13,0,.12,.26,2.4,ALLOY,.016)
        box(r,"end_angle",0,.13,s*1.14,3.44,.26,.12,ALLOY,.016)
    for i in range(16):
        box(r,"bearing_bar",-1.59+i*.212,.125,0,.037,.16,2.21,STEEL,.006)
    for i in range(7):
        box(r,"cross_bar",0,.187,-.96+i*.32,3.44,.045,.032,DARK)
    for s in (-1,1):
        for x in (-1.57,0,1.57):
            drum(r,"anchor",x,s*1.14,.251,.264,.029,BRASS,6)


def chunk(r, name, center, size, turn, mat):
    """Obrócony prostopadłościan (kąty w stopniach wokół X, Y, Z glTF)."""
    from mathutils import Euler, Vector as V
    m=Euler([math.radians(a) for a in turn]).to_matrix()
    hx,hy,hz=(s/2 for s in size)
    verts=[tuple(V(center)+m@V((sx*hx,sy*hy,sz*hz)))
           for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
    faces=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    return surface(r,name,verts,faces,mat)


def bolt_outline(x, y, h):
    # Błyskawica Iskry: ten sam rysunek co na wagonach, skalowany wysokością h.
    pts=[(.10,1),(-.30,.42),(.02,.42),(-.20,0),(.38,.60),(.06,.60),(.30,1)]
    return [(x+u*h,y+v*h) for u,v in pts]


@model((2.252,.559,1.434),(.52,.60,1))
def rubble_pile(r):
    import random
    rng=random.Random(47)
    form(r,"spoil_heap",0,0,[(0,1.10,.70,0),(.09,.98,.62,0),(.20,.70,.45,.03),
                             (.29,.38,.25,.05),(.33,.12,.08,.05)],STONE,12)
    for i in range(24):
        a=i*2.39996
        radial=math.sqrt((i+.5)/24)
        x=.98*radial*math.cos(a)
        z=.62*radial*math.sin(a)
        ground=.33*(1-radial**1.4)
        if i%3==0:
            # Płyty stropu z odsłoniętym zbrojeniem.
            size=(rng.uniform(.34,.55),rng.uniform(.08,.12),rng.uniform(.26,.40))
            mat=STONE
        elif i%3==1:
            size=(rng.uniform(.14,.24),rng.uniform(.10,.16),rng.uniform(.12,.20))
            mat=(STONE,CREAM)[i%2]
        else:
            # Odpadnięte kafle ścienne: zielone i kremowe.
            size=(.19,.022,.19)
            mat=(TILE,CREAM)[i%2]
        turn=(rng.uniform(-24,24),rng.uniform(0,180),rng.uniform(-20,20))
        chunk(r,"broken_masonry",(x,ground+size[1]*.35,z),size,turn,mat)
    for shift,lift in ((-.16,0),(.12,.04)):
        tube(r,"bent_rebar",[(-.62,.18,shift),(-.24,.33,shift),(.10,.44+lift,shift+.03),
             (.30,.40+lift,shift+.08),(.42,.30,shift+.12)],.012,RUST,6)
    for x,z in ((.80,.42),(-.86,-.30),(.15,.56)):
        chunk(r,"brick",(x,.05,z),(.24,.07,.115),(0,x*90,0),RUST)


@model((1.3,.59,.627),(.30,.30,1))
def shrine_candles(r):
    for x in (-.46,.46):
        box(r,"cinder_block",x,.105,-.08,.38,.21,.20,STONE,.012)
    box(r,"plank_shelf",0,.235,-.06,1.30,.05,.30,WOOD,.008)
    # Zdjęcia zaginionych: same sylwetki, bez twarzy.
    for x,y,w,h,frame in ((-.40,.26,.20,.26,WOOD),(-.13,.26,.24,.32,DARK),(.15,.26,.18,.24,BRASS),
                          (.40,.26,.22,.28,WOOD),(-.27,.0,.16,.21,DARK)):
        z=-.17 if y>.1 else .17
        cy=y+h/2+.01
        panel(r,"photo_frame",x,cy,z,w,h,.022,.004,frame)
        box(r,"photo_mat",x,cy,z+.012,w-.035,h-.035,.004,PAPER)
        box(r,"faded_print",x,cy,z+.0145,w-.065,h-.075,.003,STONE)
        rod(r,"silhouette_head",(x,cy+.025,z+.015),(x,cy+.025,z+.018),.028*h/.26,INK,12)
        prism(r,"silhouette_shoulders",[(x+.06*w/.2*math.cos(a),cy-(h-.075)/2+.06*h/.26*math.sin(a))
              for a in (math.pi*i/8 for i in range(9))],"z",z+.015,z+.018,INK)
        beam(r,"easel_leg",(x,cy,z-.012),(x,y+.005,z-.07 if y>.1 else z-.09),.022,.008,frame)
    candles=((-.58,.26,-.01,.13),(-.30,.26,.04,.08),(-.02,.26,.0,.17),(.27,.26,.05,.10),(.55,.26,-.02,.15),
             (-.52,0,.12,.07),(-.36,0,.22,.11),(-.10,0,.24,.06),(.05,0,.15,.14),(.30,0,.20,.09),(.50,0,.13,.12))
    for i,(x,y,z,h) in enumerate(candles):
        radius=.022+.008*(i%3)
        if i in (2,8):
            rod(r,"votive_glass",(x,y,z),(x,y+h+.04,z),radius+.018,GLASS,12)
        drum(r,"wax_pool",x,z,y,y+.006,radius*1.9,PAPER,10)
        rod(r,"candle",(x,y,z),(x,y+h,z),radius,PAPER,10)
        rod(r,"wick",(x,y+h,z),(x,y+h+.012,z),.003,INK,4)
        rod(r,"flame",(x,y+h+.008,z),(x,y+h+.055,z),.011,WHITE,8,.002)
    rod(r,"flower_jar",(.10,.26,-.10),(.10,.38,-.10),.045,GLASS,12)
    for i,(dx,dz,top) in enumerate(((-.04,.01,.52),(.03,-.02,.56),(.0,.03,.49),(.05,.02,.47))):
        rod(r,"stem",(.10,.28,-.10),(.10+dx,top,-.10+dz),.004,TILE,4)
        form(r,"blossom",.10+dx,-.10+dz,[(top-.012,.012,.012,0),(top+.008,.03,.03,0),
                                         (top+.022,.012,.012,0)],PAPER,8)
    for x,z,turn in ((-.20,.30,14),(.40,.33,-22)):
        chunk(r,"folded_note",(x,.003,z),(.10,.004,.075),(0,turn,0),PAPER)


@model((2.2,1.481,1.26),(.42,.62,1))
def drafting_table(r):
    for x in (-1.04,1.04):
        for z in (-.56,.56):
            box(r,"leg",x,.45,z,.07,.90,.07,ALLOY,.01)
            box(r,"foot",x,.012,z,.12,.024,.12,RUBBER)
        box(r,"side_stretcher",x,.20,0,.05,.05,1.12,ALLOY)
    box(r,"long_stretcher",0,.20,0,2.08,.05,.05,ALLOY)
    box(r,"lower_shelf",0,.25,0,1.98,.03,1.04,WOOD,.006)
    slab(r,"table_frame",0,.84,0,2.2,.07,1.26,.03,STEEL)
    box(r,"table_board",0,.925,0,2.14,.03,1.20,WOOD,.006)
    # Mapa tuneli: arkusz, kreski linii, cele i pinezki.
    box(r,"map_sheet",-.08,.942,.02,1.62,.004,.98,PAPER)
    chunk(r,"loose_sheet",(.80,.945,-.30),(.42,.003,.30),(0,17,0),PAPER)
    for a,b in (((-.80,-.30),(.60,-.30)),((-.60,.36),(.66,.10)),((-.30,-.46),(-.30,.46)),
                ((.30,-.40),(.18,.44)),((-.80,.10),(-.30,.10))):
        beam(r,"tunnel_line",(a[0]-.08,.946,a[1]+.02),(b[0]-.08,.946,b[1]+.02),.022,.003,INK)
    for x,z in ((-.55,-.12),(.05,-.15),(.35,.25),(-.62,.30)):
        box(r,"block_outline",x,.946,z,.20,.003,.14,NAVY)
    for i in range(7):
        x=-.70+i*.19
        box(r,"route_dash",x,.947,-.08+.06*math.sin(i),.10,.003,.018,GOLD)
    tube(r,"target_ring",[(.25+.11*math.cos(i*math.tau/12),.948,-.32+.11*math.sin(i*math.tau/12))
                          for i in range(13)],.006,GOLD,5)
    for i,(x,z) in enumerate(((-.50,-.28),(.25,-.32),(.42,.18),(-.30,.33),(.60,-.06))):
        rod(r,"map_pin",(x,.944,z),(x,.995,z),.004,STEEL,4)
        drum(r,"pin_head",x,z,.99,1.01,.013,AMBER if i%2==0 else GREEN,8)
    box(r,"steel_rule",.10,.95,.46,.90,.008,.05,CREAM)
    for x,z in ((-.92,-.48),(.88,.46)):
        rod(r,"mug",(x,.94,z),(x,1.04,z),.042,NAVY,12)
        tube(r,"mug_handle",[(x+.04,1.02,z),(x+.08,1.00,z),(x+.08,.96,z),(x+.04,.955,z)],.008,NAVY,5)
    box(r,"field_radio",.86,1.04,-.46,.34,.20,.20,DARK,.02)
    panel(r,"radio_face",.86,1.04,-.355,.28,.14,.01,.01,INK)
    rod(r,"tuning_dial",(.92,1.04,-.36),(.92,1.04,-.345),.035,BRASS,12)
    box(r,"radio_status",.78,1.08,-.348,.06,.016,.006,GREEN)
    rod(r,"whip_antenna",(.98,1.14,-.50),(1.02,1.48,-.52),.005,STEEL,4)
    # Lampa z ramieniem nad mapą.
    drum(r,"lamp_base",-1.0,-.50,.94,.975,.075,DARK,12)
    beam(r,"lamp_arm",(-1.0,.975,-.50),(-.88,1.34,-.40),.025,.025,DARK)
    beam(r,"lamp_arm",(-.88,1.34,-.40),(-.58,1.30,-.20),.025,.025,DARK)
    rod(r,"lamp_shade",(-.56,1.32,-.18),(-.52,1.17,-.12),.03,TILE,12,.10)
    rod(r,"lamp_bulb",(-.52,1.175,-.12),(-.515,1.16,-.11),.075,WHITE,12)
    for x in (-.6,-.2,.25,.7):
        rod(r,"rolled_map",(x-.05,.31,-.30),(x+.05,.31,.38),.045,PAPER,10)
    box(r,"ammo_crate",-.55,.36,.18,.55,.20,.36,TILE,.02)


@model((2.4,2.912,.10),(.20,.10,1))
def hanging_banner(r):
    for x in (-1.10,1.10):
        rod(r,"suspension_wire",(x,2.20,0),(x*.92,2.97,0),.006,DARK,4)
        box(r,"ceiling_eye",x*.92,2.985,0,.10,.03,.10,ALLOY,.008)
        rod(r,"turnbuckle",(x*.97,2.52,0),(x*.965,2.64,0),.016,STEEL,6)
    rod(r,"top_batten",(-1.2,2.20,0),(1.2,2.20,0),.028,STEEL,10)
    rod(r,"bottom_weight",(-1.13,.11,0),(1.13,.11,0),.022,STEEL,10)
    def sheet(u,v):
        return (-1.1+2.2*u,.10+2.08*v,.028*math.sin(u*math.tau*2.5+v*.7)*(1-.6*v))
    cloth(r,"banner_cloth",24,6,sheet,INK)
    for v in (.03,.94):
        cloth(r,"banner_hem",24,1,lambda u,w,v=v:(lambda p:(p[0],p[1],p[2]+.003))(sheet(u,v+.035*w)),FABRIC)
    for i in range(8):
        x=-1.0+i*2/7
        tube(r,"batten_loop",[(x,2.12,.03),(x,2.21,.034),(x,2.25,0),(x,2.21,-.034),(x,2.12,-.03)],.008,FABRIC,5)
    prism(r,"spark_bolt",bolt_outline(-.06,.80,1.12),"z",.034,.044,AMBER)
    lettering(r,"ISKRA",0,.36,.044,.30,CREAM)


@model((.62,1.5,.62),(.30,-.25,1))
def lamp_pendant(r):
    drum(r,"ceiling_rose",0,0,1.45,1.5,.10,BRASS,16,.07)
    rod(r,"conduit_stem",(0,.60,0),(0,1.45,0),.014,STEEL,8)
    drum(r,"stem_coupler",0,0,1.02,1.06,.026,BRASS,10)
    drum(r,"gallery",0,0,.56,.62,.06,BRASS,12)
    rings=[[(rad*math.cos(i*math.tau/20),y,rad*math.sin(i*math.tau/20)) for i in range(20)]
           for y,rad in ((.30,.31),(.33,.30),(.42,.22),(.52,.12),(.58,.065))]
    loft(r,"enamel_shade",rings,TILE,top_mat=TILE,bottom_mat=CREAM)
    drum(r,"rim_band",0,0,.29,.32,.312,BRASS,20)
    form(r,"opal_globe",0,0,[(0,.02,.02,0),(.05,.10,.10,0),(.15,.135,.135,0),
                             (.24,.11,.11,0),(.30,.06,.06,0)],WHITE,16)
    for i in range(4):
        a=i*math.tau/4+.4
        beam(r,"guard_wire",(.115*math.cos(a),.27,.115*math.sin(a)),
             (.14*math.cos(a),.10,.14*math.sin(a)),.008,.008,DARK)
    drum(r,"guard_hoop",0,0,.09,.105,.142,DARK,16)


@model((.756,3.2,.904),(.70,.20,1))
def ladder_steel(r):
    for s in (-1,1):
        x=s*.22
        box(r,"stile",x,1.60,0,.065,3.20,.014,ALLOY)
        box(r,"foot_plate",x,.006,0,.12,.012,.10,STEEL)
        for y in (.40,1.70,3.00):
            beam(r,"wall_bracket",(x,y,0),(x,y,-.20),.05,.008,ALLOY)
            box(r,"wall_plate",x,y,-.205,.12,.14,.012,STEEL)
            bolts(r,x,y,-.205+.006,.035,.045,.01)
    for i in range(11):
        y=.26+i*.28
        rod(r,"rung",(-.22,y,0),(.22,y,0),.013,STEEL,6)
        box(r,"rung_grip",0,y+.012,0,.40,.004,.018,GOLD)
    radius,centre=.36,.30
    hoops=(1.15,1.65,2.15,2.65,3.15)
    for k,y in enumerate(hoops):
        arc_pts=[(radius*math.cos(math.pi*i/12),y,centre+radius*math.sin(math.pi*i/12)) for i in range(13)]
        tube(r,"safety_hoop",[(radius,y,-.01)]+arc_pts+[(-radius,y,-.01)],.016,
             GOLD if k==0 else ALLOY,6)
        for s in (-1,1):
            rod(r,"hoop_lug",(s*radius,y,-.01),(s*.22,y,-.01),.012,ALLOY,6)
    for i in range(5):
        a=math.pi*i/4
        x,z=radius*math.cos(a),centre+radius*math.sin(a)
        beam(r,"cage_strap",(x,hoops[0],z),(x,hoops[-1],z),.04,.008,ALLOY,
             up=(math.cos(a),0,math.sin(a)))


@model((2.9,1.54,1.8),(.62,.30,1))
def track_buffer(r):
    for z in (-.62,0,.62):
        slab(r,"sleeper",0,0,z,2.28,.125,.24,.05,STONE)
    box(r,"thrust_block",0,.24,-.70,2.5,.48,.40,STONE,.03)
    for x in (-.7175,.7175):
        for y,w,h in ((.172,.15,.04),(.224,.053,.072),(.279,.083,.042)):
            box(r,"rail_stub",x,y,0,w,h,1.8,STEEL if y>.27 else ALLOY)
        # Rama z giętej szyny: słup i zastrzał do tyłu.
        beam(r,"frame_post",(x,.30,.52),(x,.98,.52),.09,.12,DARK)
        beam(r,"thrust_strut",(x,.95,.48),(x,.32,-.62),.09,.12,DARK)
        box(r,"rail_clamp",x,.33,-.62,.24,.08,.22,ALLOY,.01)
        box(r,"rail_clamp",x,.33,.52,.24,.08,.22,ALLOY,.01)
    box(r,"headstock",0,1.0,.60,2.9,.30,.20,DARK,.02)
    stripes=12
    for i in range(stripes):
        x=-1.45+i*2.9/stripes
        prism(r,"hazard_stripe",[(x,.86),(x+.12,.86),(x+.24,1.14),(x+.12,1.14)],"z",.70,.712,
              GOLD if i%2==0 else INK)
    for x in (-.55,.55):
        rod(r,"damper",(x,1.0,.71),(x,1.0,.82),.08,ALLOY,12)
        rod(r,"damper_rod",(x,1.0,.82),(x,1.0,.86),.05,STEEL,10)
    box(r,"buffer_face",0,1.0,.875,1.40,.36,.05,RUBBER,.02)
    for s in (-1,1):
        x=s*1.12
        rod(r,"lamp_mast",(x,1.15,.60),(x,1.30,.60),.03,STEEL,8)
        panel(r,"lamp_housing",x,1.42,.62,.22,.24,.16,.04,NAVY)
        rod(r,"lamp_bezel",(x,1.40,.70),(x,1.40,.72),.075,ALLOY,14)
        rod(r,"amber_lens",(x,1.40,.72),(x,1.40,.735),.06,AMBER,14)
        arc(r,"rain_hood","z",.76,.10,.10,.10,1.40,0,180,.012,DARK,8,offset=x)
    for x in (-.9,.9):
        rod(r,"anchor_bolt",(x,.48,-.62),(x,.52,-.62),.03,STEEL,6)


PREVIEWS = REPO / "artifacts/models/metro_kamienna"


def export(name, preview):
    build,size,direction,budget = MODELS[name]
    ba.reset_scene()
    root=ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    points=[o.matrix_world @ v.co for o in root.children_recursive if o.type=="MESH" for v in o.data.vertices]
    span=[max(p[i] for p in points)-min(p[i] for p in points) for i in (0,2,1)]
    skew=max(abs(s/t-1) for s,t in zip(span,size))
    if skew>.02:
        # Deklarowany AABB ma odpowiadać geometrii; fit_dimensions nie powinien jej rozciągać.
        print(f"[metro] UWAGA {name}: geometria {tuple(round(v,3) for v in span)} vs {size}",flush=True)
    fit_dimensions(root,size)
    meshes=list(root.children)
    triangles=sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    if triangles >= budget:
        raise ValueError(f"{name}: {triangles} tri >= {budget}")
    path=REPO / "public/assets/models/city" / (name+".glb")
    ba.export_glb(root,str(path),animations=False)
    used=sorted({mat.name for obj in meshes for mat in obj.data.materials})
    print(f"[metro] {name} {triangles} tri",flush=True)
    if preview:
        def view(vector):
            return (-ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode="QUATERNION"
        root.rotation_quaternion=view((.35,.27,1)) @ view(direction).inverted()
        studio(root,PREVIEWS/(name+".png"))
    return {"model":name,"size":size,"triangles":triangles,"materials":used}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",nargs="+")
    parser.add_argument("--no-preview",action="store_true")
    parser.add_argument("--write-bounds",action="store_true")
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only=[n for item in opts.only or [] for n in item.split(",") if n]
    unknown=sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    report=[export(name,not opts.no_preview) for name in (only or MODELS)]
    if opts.write_bounds:
        write_bounds(report)


if __name__ == "__main__":
    main()
