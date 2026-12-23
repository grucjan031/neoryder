"""Koszary przed wymarszem: autorskie modele low-poly, metry glTF, przód +Z.
Blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/run18_koszary.py -- [--only brk_war_table]
Kontury dodaje renderer gry; ciemne szwy i wnęki pozostają częścią modeli.
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector
import kz_hall as H
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, surface,
    STEEL, DARK, ALLOY, INK, AMBER, RUBBER, CREAM, BRASS, TILE, NAVY,
    loft, bolt_outline,
)
from construction_power import hollow

OLIVE, SAND, ARMOR, YELLOW = ["mat_brk_"+n for n in ("olive", "sand", "dark", "yellow")]
WHITE, GREEN, VIOLET, BLUE = ["mat_"+n for n in ("light_white", "neon_green", "neon_violet", "neon_blue")]
WOOD, CLOTH = "mat_wood", "mat_fabric"
H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/run18_koszary"
SIZES = {}
WALLS = {"brk_kit_wall", "brk_pipe_wall", "brk_trophy_wall"}


def _palette(base=H.palette):
    base()
    for name, rgb, glow in (
        (OLIVE, (.16,.20,.10), 0), (SAND, (.50,.42,.26), 0),
        (ARMOR, (.065,.08,.105), 0), (YELLOW, (.78,.50,.045), 0),
        (WHITE, (.95,.85,.66), 1.0), (GREEN, (.12,.48,.055), .45),
    ):
        H.ba.PALETTE[name] = ((*rgb,1),glow)
        mat=H.ba.material(name)
        shader=mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value=(*rgb,1)
        shader.inputs["Emission Color"].default_value=(*rgb,1)
        shader.inputs["Emission Strength"].default_value=glow
        mat.diffuse_color=(*rgb,1)


H.palette = _palette


def model(name, budget=5000, view=(.5,.3,1), size=None):
    def register(build):
        H.MODELS[name] = build, budget, view
        SIZES[name] = size
        return build
    return register


def oval(r, name, c, radii, mat, sides=10):
    x,y,z = c
    rx,ry,rz = radii
    rings = []
    for a in (-1.48,-.9,-.35,.35,.9,1.48):
        rings.append([(x+rx*cos(a)*cos(tau*i/sides),y+ry*sin(a),
                       z+rz*cos(a)*sin(tau*i/sides)) for i in range(sides)])
    return loft(r,name,rings,mat)


def hoop(r,c,rad,mat=STEEL,thick=.018,axis="z",n=16):
    x,y,z = c
    points = [(x+rad*cos(tau*i/n),y+rad*sin(tau*i/n),z) if axis=="z"
              else (x+rad*cos(tau*i/n),y,z+rad*sin(tau*i/n)) for i in range(n+1)]
    wire(r,points,thick,mat,6)


def wheel(r,x,y,z,rad=.17):
    rod(r,"stem",(x,y,z-.09),(x,y,z+.01),.035,BRASS,8)
    hoop(r,(x,y,z),rad,YELLOW,.025)
    for a in (0,pi*2/3,pi*4/3):
        rod(r,"spoke",(x,y,z),(x+rad*cos(a),y+rad*sin(a),z),.014,STEEL,5)


def helmet(r,x,y,z,scale=1,mat=OLIVE):
    oval(r,"helmet",(x,y,z),(.23*scale,.19*scale,.19*scale),mat)
    panel(r,"visor",x,y-.025*scale,z+.157*scale,.35*scale,.105*scale,
          .045*scale,.04*scale,INK)
    for s in (-1,1):
        disc(r,x+s*.205*scale,y,z+.04*scale,.044*scale,.05*scale,STEEL,8)


def mug(r,x,y,z,scale=1):
    hollow(r,"cup",(x,y,z),(x,y+.14*scale,z),.075*scale,.013*scale,CREAM,10)
    hoop(r,(x+.087*scale,y+.08*scale,z),.047*scale,CREAM,.013*scale,n=10)


def screen(r,x,y,z,w,h):
    panel(r,"bezel",x,y,z,w,h,.055,.025,INK)
    panel(r,"screen",x,y,z+.032,w*.83,h*.77,.012,.014,GREEN)
    for i in range(3):
        box(r,"signal",x-w*.25+i*w*.21,y-h*.13+i*h*.1,z+.041,w*.12,.012,.006,ARMOR)


@model("brk_arming_gantry",9000,(.58,.22,1),size=(9.6,7.6,5.2))
def arming_gantry(r):
    for s in (-1,1):
        x = s*4.4
        slab(r,"tower_shoe",x,0,0,.8,.24,5.2,.09,ARMOR)
        for z in (-2.26,2.26):
            for dx in (-.26,.26):
                box(r,"column",x+dx,3.8,z,.12,7.6,.15,OLIVE)
            for j in range(6):
                y=.35+j*1.14
                beam(r,"lattice",(x-.25,y,z),(x+.25,y+1.08,z),.055,.055,STEEL)
                beam(r,"lattice",(x+.25,y,z),(x-.25,y+1.08,z),.055,.055,STEEL)
        for y in (.4,2.5,4.7,6.65,7.45):
            box(r,"tower_band",x,y,0,.72,.16,4.75,OLIVE)
        for dx in (-.19,.19):
            rod(r,"ladder",(x+dx,.25,2.47),(x+dx,7.4,2.47),.027,STEEL,6)
        for j in range(24):
            rod(r,"rung",(x-.19,.35+j*.29,2.47),(x+.19,.35+j*.29,2.47),.022,STEEL,6)
        for y in (1.2,3.5,5.6):
            box(r,"amber_rail",x-s*.37,y,-.4,.035,.65,.1,AMBER)
            panel(r,"work_lamp",x,y,2.37,.32,.24,.14,.035,ARMOR)
            panel(r,"lens",x,y,2.45,.25,.16,.025,.02,WHITE)
        for j in range(6):
            prism(r,"hazard",[(x-.31+j*.10,.25),(x-.26+j*.10,.25),
                              (x-.35+j*.10,.48),(x-.40+j*.10,.48)],"z",2.48,2.50,YELLOW)
        # Ramiona pozostają poza światłem |x| < 3,6.
        for y,z in ((2.8,-1.2),(4.25,1.1)):
            rod(r,"pivot",(x,y-.2,z),(x,y+.2,z),.20,BRASS,10)
            beam(r,"upper_arm",(x,y,z),(s*3.94,y+.24,z+.3),.20,.22,OLIVE)
            beam(r,"forearm",(s*3.94,y+.24,z+.3),(s*3.75,y,z+.57),.12,.15,ALLOY)
            for q in (-1,1):
                wire(r,[(s*3.75,y,z+.57),(s*3.67,y+q*.17,z+.62),
                        (s*3.67,y+q*.17,z+.82)],.035,STEEL,6)
        for j in range(3):
            wire(r,[(x,7.15,-1+j*.5),(x-s*.44,6.7,-.9+j*.5),
                    (x-s*.56,5.2,-.8+j*.5),(x-s*.40,3.1,-.7+j*.5)],.035+j*.006,RUBBER,6)
    for z in (-2.25,2.25):
        for y in (6.6,7.42):
            box(r,"bridge_chord",0,y,z,9.3,.22,.24,ARMOR)
        for j in range(12):
            beam(r,"bridge_web",(-4.4+j*.73,6.73,z),(-3.67+j*.73,7.31,z),.09,.09,OLIVE)
        box(r,"bridge_light",0,6.47,z,6.8,.045,.1,AMBER)
    for x in (-3,0,3):
        box(r,"crosshead",x,7.2,0,.2,.26,4.65,OLIVE)
    # Zwieszona taśma przed mostem: poza z = 2,2, bez naruszania światła mecha.
    points = [(-3.7+7.4*i/24,5.8+1.15*(2*i/24-1)**2,2.46) for i in range(25)]
    wire(r,points,.08,INK,6)
    for i,(x,y,z) in enumerate(points):
        rod(r,"belt_round",(x,y-.08,z),(x,y+.22,z),.065,BRASS,8,.025)
        box(r,"belt_link",x,y,z,.16,.07,.17,OLIVE)


@model("brk_war_table",9000,(.6,.85,1),size=(4.4,1.25,2.6))
def war_table(r):
    slab(r,"rim",0,.72,0,4.4,.14,2.6,.12,ARMOR)
    slab(r,"map_bed",0,.86,0,4.12,.035,2.26,.05,SAND)
    for x in (-1.85,1.85):
        for z in (-.98,.98):
            beam(r,"splayed_leg",(x,.02,z),(x*.95,.74,z*.93),.17,.16,OLIVE)
            box(r,"foot_pad",x,.015,z,.20,.03,.20,ARMOR)
    for x in (-1.42,1.42):
        panel(r,"drawer",x,.61,1.05,1.06,.20,.30,.03,OLIVE)
        rod(r,"drawer_pull",(x-.17,.62,1.22),(x+.17,.62,1.22),.018,STEEL,6)
    # 60 brył w dziesięciu kwartałach; przerwa środkowa jest kanałem.
    for i in range(10):
        x=-1.73+i*.38
        for j in range(6):
            z=(-.87+j*.28) if j<3 else (.22+(j-3)*.28)
            h=.06+((i*7+j*11)%6)*.051
            w=.23 if (i+j)%3 else .29
            mat=(ALLOY,CREAM,OLIVE)[(i+j)%3]
            if h>.24:
                box(r,"tower_podium",x,.895+h*.32,z,w,h*.64,.19,mat)
                box(r,"tower",x,.895+h*.82,z,w*.67,h*.36,.14,mat)
                for k in range(3):
                    box(r,"tower_band",x,.97+k*h*.23,z+.097,w*.96,.012,.008,INK)
            else:
                box(r,"city_block",x,.895+h/2,z,w,h,.19,mat)
                for k in range(3):
                    box(r,"mini_window",x-w*.32+k*w*.32,.895+h*.59,z+.097,.024,h*.28,.006,INK)
            if (i+j)%5==0 and h<.24:
                prism(r,"pitched_roof",[(z-.105,.895+h),(z,.93+h),(z+.105,.895+h)],
                      "x",x-w*.53,x+w*.53,WOOD)
            elif (i+j)%4==0:
                box(r,"roof_plant",x,.895+h+.012,z,w*.5,.024,.10,DARK)
            if (i+j)%7==0:
                rod(r,"roof_aerial",(x,.895+h,z),(x,.93+h,z),.004,STEEL,4)
    box(r,"canal",0,.897,-.07,3.92,.008,.18,NAVY)
    for x in (-1.3,0,1.3):
        box(r,"bridge",x,.92,-.07,.20,.035,.28,STEEL)
    route=[(-1.85,.915,-.99),(-1.05,.915,-.99),(-.75,.915,-.65),(.3,.915,-.65),(.7,.915,.9),(1.85,.915,.9)]
    wire(r,route,.014,AMBER,6)
    for x,z in ((-1.6,-.99),(-.75,-.65),(.3,-.65),(.7,.9),(1.7,.9)):
        drum(r,"metro_stop",x,z,.914,.932,.05,AMBER,10)
        drum(r,"stop_core",x,z,.932,.94,.022,INK,8)
    for i,(x,z) in enumerate(((-1.5,.7),(.6,-.8),(1.5,.4),(-.4,.5))):
        rod(r,"pin",(x,.9,z),(x,1.17,z),.012,STEEL,5)
        prism(r,"flag",[(x,1.17),(x+.15,1.12),(x,1.06)],"z",z-.006,z+.006,VIOLET if i%2 else GREEN)
    for z in (-1.2,1.2):
        box(r,"edge_lighting",0,.865,z,4.12,.018,.024,AMBER)
    mug(r,-1.92,.87,1.0,.8)
    box(r,"ruler",.45,.879,1.16,.85,.018,.08,STEEL)
    for i in range(12):
        box(r,"tick",.08+i*.06,.891,1.17,.009,.006,.035,INK)
    slab(r,"tablet",1.55,.873,1.04,.47,.035,.29,.035,INK)
    slab(r,"tablet_glow",1.55,.91,1.04,.39,.008,.21,.025,GREEN)
    # Boczna ramka nad mapą wyznacza najwyższy punkt.
    for x in (-2.12,2.12):
        box(r,"frame_post",x,1.04,-1.18,.06,.42,.06,STEEL)
    box(r,"frame_header",0,1.22,-1.18,4.3,.06,.06,ARMOR)
    box(r,"frame_lens",0,1.184,-1.17,4.0,.012,.04,WHITE)


def facade_base(r,depth):
    # Rzeczywiste otwory: segmenty desek zamiast ciemnych okien na pełnej ścianie.
    z=-.08
    for x in (-2.02,2.02):
        box(r,"upright",x,1.75,z,.16,3.5,.12,WOOD)
    for y,h in ((.22,.44),(2.98,1.04)):
        box(r,"plywood",0,y,z,4.04,h,.08,SAND)
    for x in (-1.92,-.68,.68,1.92):
        box(r,"pier",x,1.4,z,.22,1.92,.08,WOOD)
    for x in (-1.30,1.30):
        box(r,"spandrel",x,.76,z,1.05,.64,.08,SAND)
    for x in (-1.6,1.6):
        beam(r,"rear_brace",(x,.08,-depth/2+.06),(x,2.5,-.14),.09,.09,WOOD)
        box(r,"foot",x,.035,-depth/4,.55,.07,depth/2,WOOD)
    for x in (-1.8,-1.4,1.5):
        oval(r,"sandbag",(x,.13,-depth/2+.13),(.23,.13,.12),CLOTH,8)
    for i in range(15):
        x=-1.8+((i*13)%31)*.12
        y=2.62+(i%4)*.13
        radius=.020+(i%3)*.008
        outline=[(x+radius*(1 if k%2 else 1.5)*cos(tau*k/9),
                  y+radius*(1 if k%2 else 1.5)*sin(tau*k/9)) for k in range(9)]
        prism(r,"impact",outline,"z",-.033,-.024,INK)
        surface(r,"splinter",[(x+radius,y,-.022),(x+radius+.025,y+.025,-.022),
                              (x+radius+.010,y+.004,-.018)],[(0,1,2)],CREAM)


@model("brk_facade_a",view=(.5,.22,1),size=(4.2,3.5,.7))
def facade_a(r):
    facade_base(r,.7)
    panel(r,"door_leaf",0,1.22,-.06,1.04,2.2,.07,.02,WOOD)
    for x in (-.58,.58):
        box(r,"jamb",x,1.22,.005,.08,2.24,.14,CREAM)
    box(r,"lintel",0,2.38,.005,1.24,.12,.14,CREAM)
    for i in range(7):
        box(r,"door_seam",-.45+i*.15,1.2,-.018,.008,2.1,.005,INK)
    disc(r,.35,1.16,.02,.035,.07,BRASS,8)
    for x in (-1.3,1.3):
        for s in (-1,1):
            box(r,"window_jamb",x+s*.53,1.79,-.015,.065,1.38,.12,CREAM)
            panel(r,"shutter",x+s*.28,1.8,-.012,.47,1.20,.08,.015,OLIVE)
            for j in range(8):
                box(r,"shutter_slat",x+s*.28,1.29+j*.145,.034,.42,.045,.022,SAND)
        for y in (1.12,2.47):
            box(r,"sill",x,y,.0,1.18,.07,.2,WOOD)
    for i in range(14):
        x=-1.95+i*.30
        prism(r,"striped_awning",[(-.14,2.58),(.35,2.43),(.35,2.49),(-.14,2.64)],
              "x",x-.145,x+.145,SAND if i%2 else OLIVE)
    # Geometryczny numer 7, bez fontów i napisów.
    prism(r,"number",[(-.14,3.28),(.16,3.28),(-.02,2.99),(-.09,2.99),(.05,3.21),(-.14,3.21)],"z",-.03,-.01,INK)


@model("brk_facade_b",view=(.5,.23,1),size=(4.2,3.5,.9))
def facade_b(r):
    facade_base(r,.9)
    box(r,"shop_counter",0,.96,.20,3.3,.11,.5,WOOD)
    for x in (-1.55,1.55):
        box(r,"counter_stay",x,.52,.05,.09,.9,.09,OLIVE)
    # Okrągłe okno z ciemnym wnętrzem i drewnianym krzyżem.
    disc(r,.0,2.85,-.03,.39,.026,INK,20)
    hoop(r,(0,2.85,.015),.40,CREAM,.035,n=20)
    for a in (0,pi/2):
        rod(r,"mullion",(-.36*cos(a),2.85-.36*sin(a),.02),(.36*cos(a),2.85+.36*sin(a),.02),.018,WOOD,5)
    for i in range(14):
        x=-1.95+i*.30
        prism(r,"awning",[(-.12,2.35),(.45,2.14),(.45,2.20),(-.12,2.41)],"x",x-.145,x+.145,OLIVE if i%2 else CREAM)
        oval(r,"scallop",(x,2.14,.42),(.14,.075,.025),SAND,8)
    box(r,"balcony",-1.25,2.76,.14,1.22,.08,.49,WOOD)
    for x in (-1.83,-1.54,-1.25,-.96,-.67):
        rod(r,"baluster",(x,2.78,.37),(x,3.26,.37),.018,STEEL,6)
    rod(r,"balcony_rail",(-1.88,3.28,.37),(-.62,3.28,.37),.025,STEEL,6)
    wire(r,[(1.55,2.9,-.01),(1.55,3.1,.22),(1.55,2.98,.33)],.018,INK,6)
    drum(r,"lamp_shade",1.55,.33,2.78,2.96,.12,ARMOR,12,.045)
    drum(r,"lamp_lens",1.55,.33,2.75,2.79,.10,AMBER,10)


@model("brk_kit_wall",view=(.35,.2,1),size=(3.2,2.3,.42))
def kit_wall(r):
    panel(r,"pegboard",0,1.15,.04,3.2,2.3,.08,.06,WOOD)
    for i in range(15):
        for j in range(7):
            disc(r,-1.4+i*.2,.2+j*.31,.081,.013,.007,INK,6)
    for i,x in enumerate((-1.03,-.25,.53)):
        y=1.38+(i%2)*.1
        wire(r,[(x,1.95,.10),(x,2.0,.15),(x,1.86,.19)],.018,BRASS,6)
        panel(r,"rucksack",x,y,.23,.58,.72,.30,.12,OLIVE if i!=1 else SAND)
        panel(r,"flap",x,y+.28,.30,.60,.23,.15,.07,CLOTH)
        panel(r,"pocket",x,y-.14,.39,.37,.27,.055,.05,OLIVE)
        for s in (-1,1):
            box(r,"webbing",x+s*.18,y,.396,.043,.6,.018,ARMOR)
            box(r,"buckle",x+s*.18,y-.02,.41,.075,.08,.018,BRASS)
        wire(r,[(x-.21,y+.3,.09),(x-.26,y-.47,.16),(x+.21,y-.47,.16),(x+.21,y+.3,.09)],.02,RUBBER,5)
    for x,y in ((-.95,.64),(.07,.59)):
        helmet(r,x,y,.21,.8)
    # Peleryna ma fałdy, asymetryczny dół i odchylone brzegi.
    pts=[]
    for j in range(5):
        for i in range(7):
            t=i/6
            pts.append((1.10+(t-.5)*(.28+j*.12),1.98-j*.34-(.06*sin(i*2) if j==4 else 0),
                        .13+.055*(i%2)+j*.014))
    surface(r,"cape",pts,[(j*7+i,j*7+i+1,(j+1)*7+i+1,(j+1)*7+i) for j in range(4) for i in range(6)],CLOTH)
    box(r,"boot_shelf",0,.13,.23,3.04,.07,.38,ARMOR)
    for x in (-1.25,-.96):
        panel(r,"boot_toe",x,.25,.26,.23,.19,.30,.06,RUBBER)
        panel(r,"boot_shaft",x,.39,.17,.19,.35,.18,.04,ARMOR)
    for x in (-.5,-.15):
        oval(r,"mess_tin",(x,.32,.23),(.14,.16,.10),STEEL,8)
        box(r,"tin_strap",x,.32,.335,.04,.28,.018,OLIVE)
    rod(r,"flashlight",(.42,.2,.23),(.42,.5,.23),.065,ARMOR,10)
    drum(r,"torch_lens",.42,.23,.5,.53,.069,WHITE,10)
    wire(r,[(.72,1.0,.10),(.62,.44,.12),(.85,.31,.16),(.9,.95,.1)],.024,BRASS,5)


@model("brk_pipe_wall",view=(.4,.2,1),size=(4.,1.5,.32))
def pipe_wall(r):
    for x in (-1.93,1.93):
        box(r,"mounting_rail",x,.75,.035,.14,1.5,.07,ARMOR)
    for i,rad in enumerate((.075,.055,.04,.065)):
        y=.20+i*.34
        pts=[(-1.99,y,.15),(-1.7,y,.15),(-1.55,y+.09,.15),(-1.35,y+.09,.15),
             (1.3,y+.09,.15),(1.5,y,.15),(1.99,y,.15)]
        wire(r,pts,rad,(STEEL,BRASS,OLIVE,ALLOY)[i],10)
        for x in (-1.78,-.75,.7,1.78):
            box(r,"saddle",x,y+.04,.08,.11,rad*2+.08,.16,ARMOR)
            wire(r,[(x,y-rad-.02,.09),(x,y-rad-.02,.23),(x,y+rad+.02,.23),(x,y+rad+.02,.09)],.012,STEEL,5)
    for x,y in ((-.8,.29),(.75,1.31)):
        wheel(r,x,y,.292,.14)
    disc(r,.55,.73,.19,.18,.065,ARMOR,14)
    disc(r,.55,.73,.26,.146,.014,CREAM,14)
    for i in range(7):
        a=.15+pi*i/6
        rod(r,"gauge_tick",(.55+.105*cos(a),.73+.105*sin(a),.279),(.55+.128*cos(a),.73+.128*sin(a),.279),.006,INK,4)
    rod(r,"needle",(.55,.73,.287),(.47,.81,.287),.008,INK,5)
    panel(r,"junction_box",1.42,.68,.17,.52,.37,.25,.04,OLIVE)
    disc(r,1.55,.73,.30,.032,.02,AMBER,8)
    box(r,"box_seam",1.42,.68,.299,.39,.012,.006,INK)


@model("brk_ceiling_rig",view=(.5,-.65,1),size=(4.,.55,1.8))
def ceiling_rig(r):
    for x in (-1.65,1.65):
        for z in (-.75,.75):
            rod(r,"hanger",(x,0,z),(x,-.4,z),.018,STEEL,6)
        box(r,"support",x,-.44,0,.07,.08,1.8,OLIVE)
    for z in (-.84,-.23):
        box(r,"tray_side",0,-.27,z,4.,.23,.045,ARMOR)
    for i in range(17):
        box(r,"tray_rung",-1.92+i*.24,-.39,-.535,.04,.03,.64,STEEL)
    for i in range(5):
        z=-.76+i*.105
        wire(r,[(-2,-.32,z),(-1.4,-.32,z),(-.6,-.30,z+.025),(.5,-.33,z),(2,-.32,z)],.022,(INK,BRASS,OLIVE)[i%3],6)
    rod(r,"utility_pipe",(-2,-.33,.02),(2,-.33,.02),.10,ALLOY,12)
    for x in (-1.65,0,1.65):
        rod(r,"pipe_collar",(x-.035,-.33,.02),(x+.035,-.33,.02),.125,STEEL,12)
    box(r,"duct",0,-.32,.56,4.,.36,.62,OLIVE)
    for x in (-1.94,0,1.94):
        box(r,"duct_seam",x,-.32,.56,.05,.39,.66,STEEL)
    for x in (-1.1,1.1):
        box(r,"vent_recess",x,-.507,.56,.72,.016,.43,INK)
        for j in range(7):
            box(r,"vent_fin",x-.3+j*.1,-.53,.56,.035,.04,.40,ALLOY)


@model("brk_field_kitchen",view=(.5,.42,1),size=(3.,2.5,1.7))
def field_kitchen(r):
    slab(r,"trailer",0,.36,0,2.76,.18,1.7,.12,OLIVE)
    for x in (-1.25,1.25):
        for z in (-.55,.55):
            rod(r,"jack",(x,0,z),(x,.42,z),.045,ARMOR,6)
    for x in (-1.34,1.34):
        rod(r,"tyre",(x-.15,.32,0),(x+.15,.32,0),.32,RUBBER,14)
        rod(r,"hub",(x-.16,.32,0),(x+.16,.32,0),.14,STEEL,10)
    drum(r,"firebox",-.4,0,.54,.88,.57,ARMOR,14)
    disc(r,-.4,.72,.51,.22,.03,INK,12)
    for i in range(5):
        box(r,"burner_slit",-.57+i*.085,.73,.55,.045,.11,.018,AMBER)
    drum(r,"cauldron",-.4,0,.86,1.20,.53,STEEL,16,.65)
    hollow(r,"pot_rim",(-.4,1.2,0),(-.4,1.30,0),.66,.045,ARMOR,20)
    drum(r,"soup",-.4,0,1.235,1.24,.61,GREEN,20)
    for i in range(7):
        a=i*2.4
        oval(r,"vegetable",(-.4+.42*cos(a),1.24,.4*sin(a)),(.04,.018,.035),CREAM,6)
    for x in (-1.1,.3):
        hoop(r,(x,1.16,0),.10,STEEL,.024)
    rod(r,"ladle_handle",(-.7,1.26,.2),(-.99,1.77,.33),.018,WOOD,6)
    oval(r,"ladle",(-.71,1.27,.20),(.09,.025,.07),STEEL,8)
    rod(r,"chimney",(.54,.65,-.48),(.54,2.35,-.48),.12,ARMOR,10)
    drum(r,"chimney_cap",.54,-.48,2.35,2.5,.22,STEEL,10,.05)
    for x in (.88,1.4):
        box(r,"shelf_leg",x,.94,.25,.06,.8,.06,STEEL)
    box(r,"serving_shelf",1.10,1.35,.15,.72,.07,1.4,WOOD)
    for j in range(3):
        for x,z in ((.96,-.30),(1.2,.30)):
            hollow(r,"bowl",(x,1.39+j*.048,z),(x,1.45+j*.048,z),.14,.018,CREAM,10)
    wire(r,[(.9,1.65,-.4),(1.05,2.10,-.42),(1.35,2.12,-.42),(1.43,1.65,-.4)],.012,CLOTH,5)
    for i in range(8):
        a=tau*i/8
        x,y=1.17+.24*cos(a),1.89+.23*sin(a)
        oval(r,"garlic" if i%2 else "pepper",(x,y,-.39),(.065,.09 if i%2 else .13,.06),CREAM if i%2 else BRASS,8)
        rod(r,"stem",(x,y+.07,-.39),(x,y+.14,-.4),.009,OLIVE,5)


def music_stand(r,x,y,z):
    rod(r,"stand",(x,.1,z),(x,y,z),.018,ARMOR,6)
    for a in (0,2*pi/3,4*pi/3):
        rod(r,"tripod",(x,.32,z),(x+.24*cos(a),.02,z+.24*sin(a)),.015,ARMOR,6)
        box(r,"tripod_foot",x+.24*cos(a),.015,z+.24*sin(a),.06,.03,.06,RUBBER)
    panel(r,"music_rest",x,y,z,.48,.35,.035,.015,ARMOR)
    box(r,"score",x,y,z+.023,.41,.29,.008,CREAM)
    for i in range(5):
        box(r,"stave",x,y-.06+i*.028,z+.03,.35,.003,.003,INK)
    for i in range(4):
        u=x-.13+i*.08
        disc(r,u,y-.045+(i%2)*.045,z+.033,.012,.005,INK,6)
        rod(r,"note_stem",(u+.009,y-.045+(i%2)*.045,z+.036),(u+.009,y+.045+(i%2)*.045,z+.036),.003,INK,4)


@model("brk_band",view=(.5,.36,1),size=(3.4,1.9,1.5))
def band(r):
    # Wielki bęben leży osią do +Z, napięte obręcze i widoczne śruby.
    rod(r,"bass_shell",(-.55,.66,-.20),(-.55,.66,.36),.59,OLIVE,20)
    for z in (-.23,.34):
        disc(r,-.55,.66,z,.61,.05,CREAM,20)
        hoop(r,(-.55,.66,z+.04),.60,ARMOR,.028,n=20)
    for i in range(10):
        a=tau*i/10
        rod(r,"tension",(-.55+.58*cos(a),.66+.58*sin(a),-.2),(-.55+.58*cos(a),.66+.58*sin(a),.37),.017,STEEL,6)
    prism(r,"drum_crest",bolt_outline(-.55,.65,.55),"z",.396,.41,ARMOR)
    for x in (-.99,-.11):
        rod(r,"bass_spur",(x,.4,.06),(x,.025,.6),.028,STEEL,6)
        box(r,"spur_foot",x,.0125,.6,.07,.025,.09,RUBBER)
    for x,z in ((-1.40,-.39),(.27,.20)):
        rod(r,"snare_stand",(x,.05,z),(x,.8,z),.023,STEEL,6)
        for a in (0,2*pi/3,4*pi/3):
            rod(r,"snare_tripod",(x,.3,z),(x+.26*cos(a),.02,z+.26*sin(a)),.016,STEEL,6)
        drum(r,"snare",x,z,.75,.99,.27,BRASS,14)
        drum(r,"skin",x,z,.99,1.015,.30,CREAM,14)
        for i in range(6):
            a=tau*i/6
            rod(r,"snare_lug",(x+.265*cos(a),.77,z+.265*sin(a)),(x+.265*cos(a),.99,z+.265*sin(a)),.012,STEEL,5)
        rod(r,"stick",(x-.22,1.025,z-.05),(x+.2,1.04,z+.1),.012,WOOD,5)
    # Tuba: szeroki łuk basowy, zwężona szyjka i pusty roztrąb.
    wire(r,[(.91,1.22,-.1),(.72,.93,-.1),(.67,.53,-.1),(.80,.31,-.1),
            (1.15,.26,-.1),(1.37,.43,-.1),(1.35,1.15,-.1)],.09,BRASS,10)
    profile=[(1.12,.09),(1.43,.14),(1.66,.24),(1.86,.35),(1.9,.35)]
    profile += [(y,q-.025) for y,q in reversed(profile)]
    loft(r,"hollow_bell",[[(1.35+q*cos(tau*i/16),y,-.1+q*sin(tau*i/16))
                           for i in range(16)] for y,q in profile],BRASS,close=False)
    drum(r,"bell_throat",1.35,-.1,1.12,1.13,.065,INK,12)
    for i in range(3):
        x=.87+i*.11
        wire(r,[(x,1.12,-.05),(x,.69,.01),(x+.07,.60,.02),(x+.10,1.16,.03)],.022,BRASS,6)
        drum(r,"valve",x,-.05,1.14,1.23,.034,STEEL,8)
    wire(r,[(.85,1.10,-.1),(.64,1.25,-.1),(.64,1.34,.0)],.024,BRASS,6)
    box(r,"tuba_cradle",1.02,.16,-.1,.6,.10,.46,ARMOR)
    for x in (.8,1.25):
        rod(r,"cradle_leg",(x,.025,-.2),(x,.3,-.1),.025,ARMOR,6)
    music_stand(r,-.9,1.56,-.51)
    music_stand(r,.23,1.42,-.51)
    box(r,"case",.99,.18,.53,.84,.36,.44,WOOD,.025)
    panel(r,"accordion_bellows",.99,.60,.53,.45,.46,.32,.02,ARMOR)
    for i in range(10):
        box(r,"bellows_fold",.78+i*.047,.6,.53,.019,.45,.35,SAND)
    for x in (.68,1.3):
        panel(r,"accordion_end",x,.60,.53,.17,.51,.38,.04,OLIVE)
    for i in range(8):
        box(r,"ivory_key",.67,.40+i*.054,.728,.12,.045,.023,CREAM)
        if i%3:
            box(r,"black_key",.70,.422+i*.054,.736,.055,.019,.024,INK)


@model("brk_trophy_wall",view=(.32,.2,1),size=(3.4,2.4,.5))
def trophy_wall(r):
    panel(r,"cabinet_back",0,1.2,.04,3.4,2.4,.08,.08,ARMOR)
    for x in (-1.65,1.65):
        box(r,"side",x,1.2,.25,.10,2.4,.5,WOOD)
    for y in (.055,1.15,2.35):
        box(r,"shelf",0,y,.25,3.3,.10,.5,WOOD)
    for i,x in enumerate((-1.05,-.35,.40)):
        y=1.88
        if i==0:
            prism(r,"angular_mask",[(x-.23,y+.23),(x+.23,y+.23),(x+.20,y-.12),(x,y-.28),(x-.22,y-.10)],"z",.09,.26,CREAM)
        else:
            oval(r,"street_mask",(x,y,.20),(.23,.27,.13),OLIVE if i==1 else NAVY,8)
        for s in (-1,1):
            panel(r,"eye",x+s*.10,y+.05,.326,.12,.055,.015,.014,INK)
        if i==1:
            for s in (-1,1):
                disc(r,x+s*.14,y-.12,.28,.085,.09,ARMOR,8)
        if i==2:
            prism(r,"beak",[(x-.09,y),(x+.09,y),(x,y-.29)],"z",.28,.40,SAND)
        box(r,"caption",x,1.38,.12,.34,.10,.015,CREAM)
    # Połamany dron: jedna oderwana łopata spoczywa obok.
    panel(r,"drone_core",-.45,.65,.23,.40,.22,.20,.08,ALLOY)
    for i,(dx,dy) in enumerate(((-.42,.18),(.4,.14),(-.34,-.24))):
        rod(r,"drone_arm",(-.45,.65,.25),(-.45+dx,.65+dy,.25),.025,ARMOR,6)
        hoop(r,(-.45+dx,.65+dy,.27),.15,ALLOY,.015,n=10)
        if i!=1:
            rod(r,"rotor",(-.57+dx,.65+dy,.27),(-.33+dx,.65+dy,.27),.018,INK,5)
    rod(r,"broken_rotor",(.15,.16,.2),(.48,.16,.24),.025,INK,5)
    for i in range(3):
        x=-1.37+i*.22
        drum(r,"spray_can",x,.25,.12,.47,.075,(VIOLET,GREEN,SAND)[i],10)
        drum(r,"nozzle",x,.25,.47,.51,.025,STEEL,6)
        box(r,"spray_band",x,.31,.325,.10,.10,.015,CREAM)
    # Gitara o przewężonej sylwetce, nie prostopadłościenny symbol.
    guitar=[(.77,.18),(.60,.28),(.58,.49),(.75,.65),(.68,.81),(.78,.97),
            (1.04,.97),(1.14,.81),(1.07,.65),(1.25,.49),(1.23,.28),(1.06,.18)]
    prism(r,"guitar",guitar,"z",.1,.30,BRASS)
    disc(r,.91,.65,.301,.105,.012,INK,12)
    box(r,"fretboard",.91,1.26,.21,.09,.77,.07,WOOD)
    panel(r,"headstock",.91,1.73,.20,.15,.23,.08,.03,WOOD)
    for i in range(4):
        rod(r,"guitar_string",(.88+i*.02,.39,.32),(.88+i*.02,1.78,.26),.0025,STEEL,4)
    box(r,"guitar_bridge",.91,.40,.32,.21,.045,.02,WOOD)
    for y in (1.66,1.75,1.82):
        rod(r,"tuning_peg",(.79,y,.2),(1.03,y,.2),.014,STEEL,6)
    for x,y,w in ((-1.2,.66,.38),(-.28,.97,.45),(1.22,1.16,.33)):
        box(r,"caption",x,y,.11,w,.09,.015,CREAM)
    panel(r,"blank_plate",-.2,.28,.10,.62,.20,.025,.025,CREAM)
    for x in (-.44,.04):
        disc(r,x,.28,.12,.018,.015,INK,6)
    spark=[(1.18,1.48,.21),(1.36,1.77,.21),(1.19,1.76,.21),
           (1.48,2.20,.21),(1.39,1.88,.21),(1.57,1.9,.21)]
    wire(r,spark,.022,GREEN,6)


@model("brk_watch_booth",view=(.7,.32,1),size=(2.6,2.8,2.2))
def watch_booth(r):
    slab(r,"skid",0,0,0,2.6,.13,2.2,.16,ARMOR)
    # Skośny cokół i segmenty opancerzenia otaczają otwarte szczeliny okienne.
    for x in (-1.15,1.15):
        if x<0:
            prism(r,"lower_side",[(-.96,.13),(.9,.13),(.78,1.16),(-.82,1.16)],"x",x-.07,x+.07,OLIVE)
        else:
            prism(r,"door_rear_jamb",[(-.96,.13),(-.57,.13),(-.57,1.8),(-.82,1.8)],"x",1.08,1.22,OLIVE)
            prism(r,"door_front_jamb",[(.48,.13),(.9,.13),(.78,1.8),(.48,1.8)],"x",1.08,1.22,OLIVE)
        box(r,"side_header",x,1.98,0,.14,.26,1.85,ARMOR)
    prism(r,"front_armor",[(-1.2,.13),(1.2,.13),(1.08,1.20),(-1.08,1.20)],"z",.78,.97,OLIVE)
    for x in (-1.07,1.07):
        box(r,"corner",x,1.60,.87,.15,1.15,.15,ARMOR)
    box(r,"front_brow",0,1.98,.91,2.32,.25,.24,ARMOR)
    box(r,"window_sill",0,1.25,.93,2.28,.12,.28,STEEL)
    prism(r,"armor_insert",[(-.90,.32),(.90,.32),(.79,1.06),(-.79,1.06)],"z",.971,.995,ARMOR)
    for x in (-.77,.77):
        for y in (.39,.97):
            disc(r,x,y,.998,.032,.018,STEEL,6)
    for i in range(7):
        x=-.85+i*.27
        prism(r,"warning_stripe",[(x,.18),(x+.14,.18),(x+.21,.29),(x+.07,.29)],"z",.973,.989,YELLOW)
    for i in range(5):
        box(r,"rear_side_vent",1.225,.42+i*.12,-.75,.018,.035,.23,INK)
    box(r,"rear",0,1.1,-.93,2.25,1.95,.13,OLIVE)
    slab(r,"roof",0,2.08,0,2.6,.17,2.2,.18,ARMOR)
    box(r,"amber_strip",0,1.85,1.04,1.94,.035,.028,AMBER)
    # Prawy bok: uchylona furtka, obok pozostaje widoczna szczelina.
    # Otwarta do wnętrza o 35 stopni: wyraźny prześwit, bez wyjścia poza obwiednię.
    a,b=Vector((1.12,.98,-.55)),Vector((.56,.98,.25))
    beam(r,"open_door",a,b,.075,1.64,OLIVE)
    beam(r,"door_inset",(1.16,.98,-.52),(.61,.98,.24),.025,1.39,ARMOR)
    rod(r,"door_handle",(.67,.89,.16),(.67,1.10,.16),.018,BRASS,6)
    for y in (.3,1.45):
        drum(r,"hinge",1.16,-.55,y,y+.12,.035,STEEL,8)
    # Pulpit oglądany przez szerokie okno.
    box(r,"console",0,1.0,-.21,1.73,.12,.57,ARMOR)
    for x in (-.43,.43):
        rod(r,"monitor_stem",(x,1.03,-.26),(x,1.25,-.26),.025,STEEL,6)
        screen(r,x,1.41,-.24,.64,.36)
    for i in range(8):
        box(r,"console_key",-.55+i*.15,1.068,-.04,.08,.02,.05,SAND)
    rod(r,"chair_lift",(0,.15,-.6),(0,.55,-.6),.05,STEEL,8)
    panel(r,"seat",0,.57,-.61,.53,.12,.43,.08,RUBBER)
    box(r,"chair_back",0,.80,-.82,.5,.45,.08,RUBBER,.03)
    for a in (0,2*pi/3,4*pi/3):
        rod(r,"chair_foot",(0,.14,-.6),(.29*cos(a),.14,-.6+.29*sin(a)),.022,STEEL,6)
    drum(r,"thermos",.72,-.16,1.07,1.36,.07,BRASS,10)
    drum(r,"thermos_cap",.72,-.16,1.36,1.4,.075,INK,10)
    # Dachowy reflektor jest wyłącznie geometrią emisyjną.
    rod(r,"spot_stalk",(-.53,2.25,.1),(-.53,2.42,.1),.05,STEEL,8)
    rod(r,"spot_housing",(-.53,2.48,-.05),(-.53,2.48,.37),.21,ARMOR,12,.25)
    disc(r,-.53,2.48,.38,.215,.025,WHITE,12)
    rod(r,"antenna",(.80,2.25,-.64),(.80,2.8,-.64),.015,STEEL,6)
    for y in (2.43,2.58):
        rod(r,"antenna_cross",(.63,y,-.64),(.97,y,-.64),.008,STEEL,5)


@model("brk_bunk_fort",view=(1,.35,.8),size=(1.1,2.6,2.2))
def bunk_fort(r):
    # Rama i wysokości materacy zgodne z brk_bunk; wezgłowie przy -Z.
    for x in (-.46,.46):
        for z in (-1.,1.):
            box(r,"bedpost",x,.975,z,.08,1.95,.08,ARMOR)
            slab(r,"post_foot",(-.5 if x<0 else .5),0,(-1.05 if z<0 else 1.05),.10,.045,.10,.01,RUBBER)
        for y in (.35,1.29):
            box(r,"bedrail",x,y,0,.06,.10,1.92,ARMOR)
    for z in (-1.,1.):
        for y in (.62,1.55,1.85):
            box(r,"end_rail",0,y,z,.84,.06,.06,ARMOR)
    for y in (.36,1.30):
        slab(r,"mattress",0,y,0,.86,.16,1.90,.06,SAND)
        slab(r,"blanket",0,y+.16,.25,.94,.05,1.35,.035,CLOTH)
        oval(r,"pillow",(0,y+.22,-.74),(.32,.08,.17),CREAM)
    for z in (.5,.82):
        box(r,"ladder_stile",.52,.85,z,.04,1.7,.04,STEEL)
    for i in range(5):
        box(r,"ladder_rung",.52,.3+i*.3,.66,.04,.04,.32,STEEL)
    # Tkanina na prawym boku dolnego łóżka z wejściem przy stopach.
    points=[]
    for j in range(5):
        for i in range(11):
            points.append((.50+.020*(i%2),1.27-j*.26,-.99+i*.152))
    surface(r,"curtain",points,[(j*11+i,(j+1)*11+i,(j+1)*11+i+1,j*11+i+1) for j in range(4) for i in range(10)],CLOTH)
    for j in (0,2,4):
        rod(r,"curtain_stripe",(.525,1.21-j*.25,-.98),(.525,1.21-j*.25,.50),.008,SAND,4)
    # Mały namiot ponad górnym materacem odpowiada za wysokość 2,6 m.
    for z in (-1.05,1.05):
        wire(r,[(-.5,1.94,z),(0,2.58,z),(.5,1.94,z)],.020,WOOD,6)
    rod(r,"ridge",(0,2.58,-1.08),(0,2.58,1.08),.02,WOOD,6)
    surface(r,"tent_roof",[(-.49,1.97,-1),(0,2.57,-1),(0,2.57,.82),(-.49,1.97,.82)],[(0,1,2,3)],CLOTH)
    cable=[(.51,1.8,-1),(.51,1.65,-.65),(.51,1.68,-.25),(.51,1.52,.2),(.51,1.7,.65),(.51,1.81,1)]
    wire(r,cable,.008,INK,5)
    for x,y,z in cable:
        oval(r,"fairy_lamp",(x,y-.035,z),(.025,.037,.025),AMBER,6)
    for i in range(4):
        z=-.82+i*.30
        box(r,"drawing",.535,.90-(i%2)*.2,z,.008,.18,.23,(CREAM,SAND,VIOLET,GREEN)[i])
        surface(r,"drawing_mountain",[(.541,.86-(i%2)*.2,z-.08),(.541,.95-(i%2)*.2,z),(.541,.86-(i%2)*.2,z+.08)],[(0,1,2)],OLIVE)
    for i in range(4):
        box(r,"book",-.21+i*.09,1.60,.7,.07,.28-(i%2)*.04,.21,(NAVY,CREAM,OLIVE,BRASS)[i])
    helmet(r,0,1.72,-.57,.70)
    rod(r,"flower_stem",(.05,1.83,-.57),(.09,2.04,-.57),.008,OLIVE,5)
    for i in range(5):
        a=tau*i/5
        oval(r,"petal",(.09+.04*cos(a),2.04+.04*sin(a),-.57),(.027,.027,.012),CREAM,6)
    disc(r,.09,2.04,-.55,.018,.012,AMBER,6)
    panel(r,"radio",-.20,.68,-.77,.37,.23,.19,.025,OLIVE)
    disc(r,-.28,.68,-.666,.075,.012,INK,10)
    for i in range(3):
        box(r,"radio_bar",-.28,.64+i*.035,-.65,.12,.009,.01,STEEL)
    screen(r,-.10,.71,-.664,.10,.06)
    rod(r,"radio_aerial",(-.07,.79,-.8),(-.02,1.10,-.8),.006,STEEL,5)
    # Pluszak z trójkątnymi uszami i zawiniętym ogonem przy wejściu.
    oval(r,"cat_body",(.12,.65,.70),(.13,.17,.12),SAND,8)
    oval(r,"cat_head",(.12,.85,.70),(.13,.12,.11),SAND,8)
    for s in (-1,1):
        prism(r,"cat_ear",[(.12+s*.12,.89),(.12+s*.11,1.05),(.12+s*.025,.93)],"z",.67,.73,SAND)
        disc(r,.12+s*.049,.86,.80,.012,.008,INK,6)
        oval(r,"cat_paw",(.12+s*.10,.53,.77),(.065,.05,.06),CREAM,6)
    wire(r,[(.2,.57,.64),(.33,.56,.58),(.37,.69,.60),(.32,.74,.62)],.034,SAND,6)


@model("brk_shell_loader",view=(.6,.4,1),size=(3.8,1.7,1.2))
def shell_loader(r):
    for z in (-.54,.54):
        box(r,"conveyor_rail",0,.94,z,3.8,.16,.12,OLIVE)
    for i in range(19):
        x=-1.78+i*.198
        rod(r,"roller",(x,.98,-.49),(x,.98,.49),.054,STEEL,8)
    for x in (-1.5,1.5):
        for z in (-.42,.42):
            beam(r,"cart_leg",(x,.18,z),(x,.88,z),.08,.08,ARMOR)
            rod(r,"caster",(x-.045,.13,z),(x+.045,.13,z),.13,RUBBER,10)
        box(r,"underframe",x,.28,0,.12,.12,1.1,ARMOR)
    box(r,"cart_bed",0,.35,0,3.35,.10,.94,ARMOR)
    for i in range(6):
        x=-1.46+i*.57
        rod(r,"shell_case",(x,1.23,-.39),(x,1.23,.16),.175,BRASS,12)
        rod(r,"shell_shoulder",(x,1.23,.16),(x,1.23,.32),.175,BRASS,12,.125)
        rod(r,"shell_tip",(x,1.23,.32),(x,1.23,.52),.125,ARMOR,12,.012)
        rod(r,"shell_rim",(x,1.23,-.42),(x,1.23,-.37),.188,BRASS,12)
        rod(r,"amber_band",(x,1.23,-.13),(x,1.23,-.08),.179,AMBER,12)
        rod(r,"primer",(x,1.23,-.43),(x,1.23,-.42),.065,INK,10)
    rod(r,"lever",(-1.75,.7,.26),(-1.75,1.62,.45),.026,STEEL,6)
    rod(r,"lever_grip",(-1.86,1.62,.45),(-1.64,1.62,.45),.045,RUBBER,8)
    box(r,"control_stalk",1.73,1.13,-.42,.08,.53,.08,ARMOR)
    screen(r,1.62,1.55,-.39,.42,.30)
    for x in (1.49,1.64,1.77):
        disc(r,x,1.34,-.35,.025,.025,AMBER if x==1.64 else RUBBER,8)
    for x in (-1.82,1.82):
        box(r,"end_stop",x,1.14,0,.06,.24,.9,YELLOW)


def export(name, preview):
    """Wspólny eksporter H z walidacją obwiedni, kotwic i światła suwnicy."""
    build,budget,direction = H.MODELS[name]
    H.ba.reset_scene()
    root = H.ba._port_root(name)
    H.palette()
    build(root)
    H.ba._port_merge(root,{})
    H.bpy.context.view_layer.update()
    meshes = list(root.children)
    def gltf_point(obj,v):
        p=obj.matrix_world @ v.co
        return Vector((p.x,p.z,-p.y))
    points = [gltf_point(obj,v) for obj in meshes for v in obj.data.vertices]
    triangles = sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    bounds = [(min(p[i] for p in points),max(p[i] for p in points)) for i in range(3)]
    w,h,d = SIZES[name]
    expected = [(-w/2,w/2),(-h,0) if name=="brk_ceiling_rig" else (0,h),
                (0,d) if name in WALLS else (-d/2,d/2)]
    if triangles>budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    for actual,target in zip(bounds,expected):
        if any(abs(a-b)>.05+1e-5 for a,b in zip(actual,target)):
            raise ValueError(f"{name}: obwiednia {bounds}, oczekiwana {expected}")
        if abs((actual[1]-actual[0])-(target[1]-target[0]))>.05+1e-5:
            raise ValueError(f"{name}: wymiar poza tolerancją 5 cm")
    if abs(bounds[1][1] if name=="brk_ceiling_rig" else bounds[1][0])>1e-4:
        raise ValueError(f"{name}: nieprawidłowa kotwica pionowa")
    if abs(sum(bounds[0]))>.01 or (name not in WALLS and abs(sum(bounds[2]))>.01):
        raise ValueError(f"{name}: model niewycentrowany")
    if name in WALLS and abs(bounds[2][0])>1e-4:
        raise ValueError(f"{name}: plecy poza z = 0")
    if name=="brk_arming_gantry":
        for obj in meshes:
            for p in obj.data.polygons:
                verts=[gltf_point(obj,obj.data.vertices[i]) for i in p.vertices]
                # Rozłączne AABB każdej ściany gwarantuje wolne wnętrze.
                if all(min(v[i] for v in verts)<hi-1e-5 and max(v[i] for v in verts)>lo+1e-5
                       for i,lo,hi in ((0,-3.6,3.6),(1,0,6.3),(2,-2.2,2.2))):
                    raise ValueError("suwnica: geometria wewnątrz światła mecha")
    used=sorted({m.name for obj in meshes for m in obj.data.materials})
    if any(obj.type!="MESH" for obj in meshes):
        raise ValueError("eksport zawiera obiekt inny niż siatka")
    H.ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    rounded=[tuple(round(v,3) for v in b) for b in bounds]
    print(f"[run18_koszary] {name} {triangles}/{budget} {rounded}",flush=True)
    previews=[]
    if preview:
        def view(vector):
            return (-H.ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode="QUATERNION"
        views=[("",direction)]
        if name in {"brk_facade_a","brk_facade_b"}:
            views.append(("_rear",(-.55,.3,-1)))
        if name=="brk_bunk_fort":
            views.append(("_inside",(-.85,.4,1)))
        if name=="brk_watch_booth":
            views.append(("_side",(1,.35,.15)))
        for suffix,vector in views:
            for obj in list(H.bpy.data.objects):
                if obj.type in {"CAMERA","LIGHT"}:
                    H.bpy.data.objects.remove(obj,do_unlink=True)
            root.rotation_quaternion=view((.35,.27,1)) @ view(vector).inverted()
            filename=name+suffix+".png"
            H.studio(root,H.PREVIEWS/filename)
            previews.append(filename)
    return dict(model=name,bounds=rounded,triangles=triangles,budget=budget,materials=used,previews=previews)


H.export = export

if __name__=="__main__":
    H.main()
