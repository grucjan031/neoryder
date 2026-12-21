"""Technika i pamięć kryjówki Kamienna. Metry glTF, Y w górę, przód +Z.
Blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/hideout_tech.py -- [--only met_radio_rack]
"""
import argparse
import json
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_kamienna import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, form, drum, studio, color,
    STEEL, DARK, ALLOY, INK, WHITE, GREEN, AMBER, RUBBER, TILE, CREAM, BRASS,
    STONE, FABRIC, WOOD, NAVY, PAPER, RUST, GLASS, arc, bolts, chunk, bolt_outline,
    lettering, tube, surface, loft, palette as station_palette,
)
from kurogane_lab import BLUE, VIOLET
from construction_power import hollow

PREVIEWS = REPO / "artifacts/models/hideout_tech"
MODELS = {}
SIDES = (-1, 1)


def model(size, budget, view=(.42,.3,1)):
    def register(build):
        MODELS["met_"+build.__name__] = build, size, budget, view
        return build
    return register


def palette():
    station_palette()
    for name, tint in ((BLUE, "4973ff"), (VIOLET, "9251ff")):
        ba.PALETTE[name] = ((*color(tint),1), 1.15)


def disc(r,x,y,z,radius,depth,mat,sides=10):
    rod(r,"disc",(x,y,z),(x,y,z+depth),radius,mat,sides)


def wire(r,points,radius=.014,mat=INK,sides=5):
    tube(r,"line",points,radius,mat,sides)


def strip(r,x,y,z,dx,dy,w,mat,d=.012):
    beam(r,"strip",(x,y,z),(x+dx,y+dy,z),w,d,mat,up=(0,0,1))


def spark(r,x,y,z,h,mat=BRASS):
    prism(r,"spark",bolt_outline(x,y,h),"z",z-.005,z+.006,mat)


def pull(r,x,y,z,w,dy=.055,mat=STEEL):
    wire(r,[(x+u*w,y,z+v*dy) for u,v in
            ((-.5,-.15),(-.5,.7),(-.42,1),(.42,1),(.5,.7),(.5,-.15))],.014,mat,6)


def knob(r,x,y,z,a=0,radius=.048):
    disc(r,x,y,z-.006,radius*1.25,.019,STEEL,12)
    disc(r,x,y,z+.008,radius,.045,RUBBER,10)
    strip(r,x,y,z+.054,sin(a)*radius,cos(a)*radius,.009,PAPER)


def gauge(r,x,y,z,a=.45,w=.25):
    panel(r,"ammeter",x,y,z,w,w*.69,.052,w*.11,INK)
    panel(r,"dial",x,y,z+.029,w*.87,w*.55,.014,w*.05,PAPER)
    for i in range(-3,4):
        t=i*.30
        strip(r,x+w*.4*sin(t),y+w*(.4*cos(t)-.18),z+.036,
              -.06*w*sin(t),-.06*w*cos(t),.009,DARK)
    strip(r,x,y-.19*w,z+.043,.35*w*sin(a),.35*w*cos(a),.012,RUST)


def mark(r,x,y,z,w,h,mat):
    surface(r,"inlay",[(x+u*w,y+v*h,z) for u,v in
            ((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))],[(0,1,2,3)],mat)


def fan(r,x,y,z,radius,blades=5):
    disc(r,x,y,z-.015,radius,.027,INK,16)
    for i in range(blades):
        a=tau*i/blades
        prism(r,"impeller",[(x+radius*(u*cos(a)-v*sin(a)),y+radius*(u*sin(a)+v*cos(a)))
              for u,v in ((.216,-.064),(.63,-.284),(.87,-.15),(.85,.17),(.51,.188),(.221,.067))],
              "z",z+.009,z+.029,ALLOY)
    disc(r,x,y,z+.006,radius*.26,.044,STEEL)


@model((5.1,2.3,.9),9000,(.33,.24,1))
def server_rack_row(r):
    for y,m in ((0,DARK),(2.21,ALLOY)):
        slab(r,"plenum",0,y,0,5.1,.09 if not y else .067,.9,.055,m)
    for i in range(5):
        x=(i-2)*1.01
        box(r,"chassis",x,1.15,-.015,.995,2.16,.52,INK,.025)
        for s in SIDES:
            box(r,"upright",x+s*.463,1.15,0,.076,2.15,.82,ALLOY)
            box(r,"rail",x+s*.429,1.15,.36,.025,2.12,.052,STEEL)
        panel(r,"header",x,2.115,.296,.86,.17,.19,.026,NAVY)
        lettering(r,"0"+str(i+1),x-.29,2.077,.397,.12,PAPER)
        for j in range(5):
            mark(r,x+.025+j*.075,2.115,.397,.048,.083,INK)
        if i in (0,3):
            panel(r,"door",x,1.06,.312,.855,1.93,.14,.045,TILE if i==0 else NAVY)
            panel(r,"vent",x,1.13,.386,.67,1.37,.023,.052,INK)
            for k in range(20):
                box(r,"louver",x,.49+k*.067,.403,.62,.034,.027,ALLOY)
            for k in range(4):
                box(r,"diode",x-.26+k*.059,1.91,.384,.031,.029,.019,GREEN if k==1 else BLUE)
            pull(r,x+.18,.295,.375,.235)
            spark(r,x-.22,.155,.382,.206)
        else:
            for j in range(10):
                y=.215+j*.181
                if j==3+i:
                    fan(r,x-.155,y,.28,.087)
                    fan(r,x+.115,y,.28,.087)
                    box(r,"blower",x,y,.26,.81,.178,.059,DARK)
                    continue
                panel(r,"blade",x,y,.28,.81,.163,.1,.016,(ALLOY,NAVY,DARK)[(i+j)%3])
                for k in range(3):
                    mark(r,x-.25+k*.147,y,.336,.12,.087,INK)
                    mark(r,x-.285+k*.147,y+.014,.342,.022,.026,
                        (BLUE,GREEN,STEEL)[(i+k*j)%3])
                box(r,"socket",x+.252,y,.337,.184,.078,.024,RUBBER)
            for k,m in enumerate((INK,BRASS,NAVY,STEEL)):
                y=.215+k*.181
                t=1.844-(k%2)*.181
                u=x+.325+k*.026
                wire(r,[(x+.19,y,.337),(x+.19,y-.037,.394),(u,y-.018,.41),
                        (u,t-.11,.405),(x+.21+k*.027,t,.387),(x+.21+k*.027,t,.33)],.012,m)
        for j in range(4):
            y=.38+j*.494
            panel(r,"rear_psu",x,y,-.287,.84,.454,.084,.027,DARK if j%2 else NAVY)
            for k in range(6):
                mark(r,x-.26,y-.145+.057*k,-.335,-.228,.023,ALLOY)
            box(r,"patch",x+.137,y,-.351,.426,.122,.056,INK)
            for k in range(4):
                mark(r,x+.004+.084*k,y,-.386,-.047,.061,STEEL if k else GREEN)
            wire(r,[(x+.079,y,-.38),(x+.094,y-.105,-.423),(x+.3,y-.153,-.419),
                    (x+.383,y-.06,-.41),(x+.383,y+.203,-.346),(x+.32,y+.21,-.307)],.017,
                 BRASS if j==i else RUBBER)
        for s in SIDES:
            box(r,"cable_clip",x+s*.364,1.077,-.37,.11,.056,.133,BRASS)
        slab(r,"lid",x,2.27,0,.96,.024,.8,.065,NAVY)
        for k in range(7):
            box(r,"exhaust",x-.3+.1*k,2.294,0,.048,.012,.51,INK)
        box(r,"bus",x,2.099,-.30,.822,.18,.091,TILE)
    for s in SIDES:
        box(r,"side_cover",2.5*s,1.15,0,.053,2.18,.784,NAVY,.013)
        for j in range(6):
            box(r,"gills",2.53*s,.38+j*.087,0,.02,.036,.55,ALLOY)


def cabinet(r,opened):
    for y,m in ((0,DARK),(2.305,TILE)):
        slab(r,"skirt",0,y,-.025,1.5,.095,.75,.034,m)
    box(r,"back",0,1.2,-.337,1.46,2.27,.112,ALLOY,.022)
    for s in SIDES:
        box(r,"jamb",s*.698,1.2,-.111,.092,2.24,.551,TILE,.014)
        for y in (.32,1.34,2.07):
            drum(r,"hinge",s*.651,.166,y-.105,y+.105,.038,STEEL,8)
            drum(r,"collar",s*.651,.166,y-.016,y+.021,.047,BRASS,8)
    panel(r,"head",0,1.964,-.016,1.34,.69,.531,.036,NAVY)
    box(r,"fascia",0,2.184,.252,1.27,.17,.038,TILE,.01)
    lettering(r,"15 kV",-.35,2.127,.277,.158,CREAM)
    for i in range(3):
        x=-.44+i*.283
        gauge(r,x,1.933,.257,i*.42-.51,.258)
        disc(r,x,1.741,.245,.039,.037,STEEL)
        disc(r,x,1.741,.277,.027,.02,AMBER if i!=1 else INK)
        disc(r,.23+i*.126,2.186,.269,.032,.03,AMBER if i==1 else RUBBER)
    for i,x in enumerate((.325,.518)):
        box(r,"throw_slot",x,1.88,.249,.09,.35,.042,INK,.014)
        y=1.976-i*.18
        rod(r,"lever",(x,1.88,.262),(x,y,.368),.019,STEEL,8)
        rod(r,"grip",(x-.063,y,.368),(x+.063,y,.368),.032,BRASS,12)
    box(r,"sill",0,1.592,-.046,1.36,.071,.568,ALLOY,.009)
    for s in SIDES:
        # Trzy składane segmenty na skrzydło, w granicach pola rozdzielni.
        x,z=s*.648,.144
        for j in range(3):
            dx=-s*(.071 if opened else .212)
            dz=(.2 if j%2==0 else -.2) if opened else 0
            beam(r,"fold", (x,.82,z),(x+dx,.82,z+dz),.048,1.443-(.012*j if opened else 0),TILE)
            if opened or j<2:
                for y in (.28,1.37):
                    drum(r,"pin",x+dx,z+dz,y-.08,y+.08,.028,BRASS,8)
            if opened:
                for y in (.46,1.08):
                    beam(r,"stiffener",(x+dx*.055,y,z+dz*.055),(x+dx*.945,y,z+dz*.945),.061,.045-.01*(j%2),ALLOY)
            else:
                for k in range(6):
                    box(r,"vent",x+dx/2,.27+.047*k,.171,.143,.022,.023,INK)
            x,z=x+dx,z+dz
        if opened:
            box(r,"edge",x,.82,z,.046,1.42,.08,ALLOY,.008)
        else:
            x=s*.333
            panel(r,"inspection",x,1.248,.174,.47,.256,.052,.04,ALLOY)
            panel(r,"window",x,1.248,.204,.39,.189,.034,.026,INK)
            for k in (-1,0,1):
                box(r,"contact",x+.091*k,1.248,.217,.042,.14,.021,BRASS)
            panel(r,"glass",x,1.248,.228,.395,.185,.021,.022,GLASS)
            bolts(r,x,1.248,.198,.204,.085,.012)
            wire(r,[(s*.106,.756,.154),(s*.106,.756,.239),(s*.106,1.001,.239),
                    (s*.106,1.001,.154)],.02,STEEL,8)
            panel(r,"hazard",x,.873,.181,.199,.294,.033,.015,BRASS)
            spark(r,x,.754,.198,.23,INK)
            for j in range(3):
                strip(r,x-.076+.052*j,.112,.169,.014*(1+s),.064+.03*j+.024*s,.031,RUST)
    if opened:
        for y in (.56,1.18,1.45):
            box(r,"track",0,y,-.242,1.34,.067,.135,STEEL)
        for i,x in enumerate((-.265,0,.265)):
            box(r,"busbar",x,1.24,-.064,.094,.654,.044,BRASS,.009)
            for y in (.56,1.18,1.45):
                disc(r,x,y,-.201,.067,.12,CREAM)
                for k in range(3):
                    disc(r,x,y,-.171+.033*k,.092,.017,PAPER,10)
                disc(r,x,y,-.051,.032,.026,STEEL,6)
            drum(r,"fuse",x,.046,.563,1.01,.066,PAPER,12)
            for y in (.58,.965):
                box(r,"jaw",x,y,-.036,.138,.065,.201,ALLOY)
                drum(r,"clamp",x,.046,y-.043,y+.043,.078,BRASS,10)
                disc(r,x,y,.113,.025,.031,STEEL,6)
            drum(r,"rating",x,.046,.756,.814,.07,TILE)
            for k in SIDES:
                wire(r,[(x+k*.031,.554,.044),(x+k*.049,.39,.056),(x+k*.071,.286,.026),
                        (x+k*.066,.211,-.096),(x*.59+k*.049,.083,-.113)],.025,INK if k<0 else NAVY,7)
            box(r,"lug",x,.472,.014,.15,.06,.133,BRASS)
            strip(r,x,.996,.128,.045*(1-i),.18,.036,STEEL,.03)
            disc(r,x,1.166,-.077,.047,.218,DARK)
        for s in SIDES:
            box(r,"handle",s*.43,.89,.371,.038,.262,.058,BRASS,.01)


@model((1.5,2.4,.8),4500)
def switchgear(r):
    cabinet(r,False)


@model((1.5,2.4,.8),6000,(.26,.24,1))
def switchgear_open(r):
    cabinet(r,True)


def recess(r,x,y,z,w,h):
    # Obrys pozostaje otwarty do +Z. Ekran gry trafia tuż przed gładką płytę.
    box(r,"screen_back",x,y,z-.025,w+.06,h+.06,.05,INK)
    for s in SIDES:
        box(r,"rim",x+s*(w/2+.039),y,z+.005,.066,h+.14,.105,ALLOY,.012)
        box(r,"trim",x,y+s*(h/2+.037),z+.012,w+.04,.063,.102,STEEL,.01)


def mixer(r,x,z,w,count):
    # y = 1.18 - .3 * (z_local), normalna pochylona ku graczowi.
    prism(r,"console",[(z,.993),(z+.54,.993),(z+.54,1.018),(z,1.18)],
          "x",x-w/2,x+w/2,NAVY)
    for s in SIDES:
        beam(r,"cheek",(x+s*w/2,1.159,z),(x+s*w/2,1.009,z+.54),.046,.082,WOOD)
    for j in range(count):
        u=x+w*((j+.5)/count-.5)
        for k in range(2):
            v=.07+k*.08
            chunk(r,"key",(u,1.19-.3*v,z+v),(.072,.041,.045),(16.7,0,0),
                  (BRASS,STEEL,PAPER,INK,ALLOY)[(k+j*3)%5])
        beam(r,"track",(u,1.115,z+.23),(u,1.034,z+.5),.03,.019,INK)
        v=.287+.162*(.5+.5*sin(j*4+x))
        chunk(r,"fader",(u,1.208-.3*v,z+v),(.078,.049,.044),(16.7,0,0),CREAM if j%4 else BRASS)
        if j%3==0:
            rod(r,"toggle",(u,1.155,z+.07),(u,1.255,z+.044),.012,STEEL,6)


def reel_deck(r,x):
    box(r,"recorder",x,1.307,.003,.63,.625,.301,WOOD,.025)
    panel(r,"deck",x,1.308,.155,.593,.59,.041,.028,ALLOY)
    for s in SIDES:
        u=x+s*.14
        for z,rad,m in ((.17,.134,INK),(.205,.129,STEEL),(.235,.029,BRASS)):
            disc(r,u,1.456,z,rad,.041,m,20)
        for k in range(3):
            a=tau*k/3+.8*s
            disc(r,u+.078*cos(a),1.456+.078*sin(a),.242,.035,.01,INK,8)
        disc(r,x+.138*s,1.254,.166,.024,.064,INK)
        strip(r,u+s*.107,1.454,.194,-s*.105,-.211,.009,RUBBER)
    box(r,"head",x,1.248,.19,.203,.087,.089,DARK,.011)
    gauge(r,x-.13,1.106,.18,-.46,.171)
    for j in range(4):
        box(r,"transport",x+.025+.063*j,1.109,.199,.051,.097,.077,BRASS if not j else PAPER,.007)


@model((7.6,2.9,1.2),10000,(.27,.39,1))
def dispatch_desk(r):
    slab(r,"counter",0,.912,.015,7.6,.088,1.146,.085,WOOD)
    box(r,"noser",0,.94,.583,7.41,.03,.034,BRASS)
    box(r,"equipment_wall",0,1.43,-.514,7.52,2.84,.172,NAVY,.039)
    box(r,"cornice",0,2.835,-.415,7.58,.13,.338,ALLOY,.025)
    recess(r,0,2.1,-.38,3.2,1.2)
    for s in SIDES:
        recess(r,2.7*s,2.1,-.38,1.4,.9)
        box(r,"meter_bank",s*1.8,1.94,-.282,.233,1.71,.314,TILE,.024)
        for k in range(4):
            gauge(r,s*1.8,1.702+k*.267,-.117,sin(k),.183)
        for k in range(6):
            box(r,"slot",s*1.8,1.229+k*.058,-.12,.154,.021,.022,INK)
        box(r,"speaker",s*3.605,1.919,-.285,.216,1.85,.32,DARK,.018)
        for k in range(17):
            box(r,"grille",s*3.605,1.512+k*.067,-.123,.17,.029,.026,STEEL)
        box(r,"rail",s*2.7,2.702,-.33,1.53,.129,.232,TILE,.012)
        for j in range(3):
            box(r,"lamp",s*2.7+(j-1)*.426,2.703,-.21,.344,.048,.018,WHITE)
        for x in (s*1.33,s*3.245):
            slab(r,"foot",x,0,-.038,.78,.094,.92,.058,DARK)
            box(r,"pedestal",x,.503,-.047,.798,.848,.919,ALLOY,.028)
            for k in range(3):
                y=.253+.25*k
                panel(r,"drawer",x,y,.424,.762,.233,.056,.024,TILE if k!=1 else NAVY)
                pull(r,x,y,.446,.223)
                box(r,"card",x-.246,y,.452,.129,.061,.014,CREAM)
        rod(r,"footrest",(s*.21,.19,-.483),(s*.21,.19,.074),.04,ALLOY)
        mixer(r,s*.91,-.158,1.26,10)
        mixer(r,s*2.368,-.093,.771,7)
    rod(r,"footrail",(-1.25,.192,.07),(1.25,.192,.07),.038,STEEL,10)
    reel_deck(r,-3.108)
    # Ramię mikrofonu i przewód w szczelinie między bankami suwaków.
    drum(r,"stand",-.201,.02,.997,1.052,.085,INK)
    pivots=[(-.201,1.035,.02),(-.22,1.406,.01),(.091,1.347,.405)]
    for a,b in zip(pivots,pivots[1:]):
        for s in SIDES:
            rod(r,"boom",(a[0]+s*.017,*a[1:]),(b[0]+s*.017,*b[1:]),.01,STEEL)
        disc(r,*a,.041,.046,BRASS)
    wire(r,[(-.201,1,.031),(-.256,1.368,.042),(-.151,1.408,.13),(.092,1.342,.414)],.009)
    drum(r,"mic",.091,.405,1.202,1.375,.046,DARK)
    drum(r,"mesh",.091,.405,1.199,1.289,.053,STEEL)
    drum(r,"live",.091,.405,1.291,1.31,.048,AMBER)
    arc(r,"headband","z",.19,.058,.176,.185,1.179,0,180,.023,RUBBER,13,1.8)
    for s in SIDES:
        x=1.8+s*.153
        rod(r,"earcup",(x-.04,1.094,.19),(x+.04,1.094,.19),.1,INK,14)
        rod(r,"pad",(x,1.094,.19),(x-s*.064,1.094,.19),.088,WOOD,12)
    wire(r,[(1.94,1.09,.21),(1.949,1.022,.411),(1.644,1.017,.495),
            (1.383,1.025,.433),(1.376,1.051,.317)],.012)
    panel(r,"call_sign",0,1.302,-.339,1.51,.224,.19,.035,TILE)
    lettering(r,"RADIO ISKRA",0,1.249,-.238,.155,PAPER)
    for s in SIDES:
        spark(r,s*.618,1.231,-.244,.143)
        for j in range(4):
            disc(r,s*(.933+j*.168),1.302,-.434,.034,.064,AMBER if j==2 else STEEL)
        for j in range(3):
            wire(r,[(s*1.443,.891,-.265),(s*1.829,.643-j*.079,-.26),
                    (s*2.51,.563-j*.067,-.296),(s*3.05,.82,-.212)],.019,INK if j else BRASS)


@model((2,2.2,.9),6500)
def radio_rack(r):
    for y in (0,.542,1.19,1.74):
        slab(r,"shelf",0,y,-.005,2,.079,.89,.047,ALLOY)
        box(r,"lip",0,y+.04,.44,1.85,.034,.02,BRASS)
    for s in SIDES:
        for z in (-.367,.367):
            box(r,"angle",s*.941,.93,z,.084,1.847,.094,NAVY,.011)
            for y in (.212,1.423):
                disc(r,s*.941,y,z+.04,.019,.023,STEEL,6)
        beam(r,"brace",(s*.952,.102,-.338),(s*.952,.551,.349),.048,.052,STEEL)
    box(r,"receiver",0,1.51,-.008,1.75,.496,.711,TILE,.024)
    panel(r,"scope",-.443,1.505,.369,.62,.41,.074,.075,ALLOY)
    panel(r,"phosphor",-.443,1.505,.407,.551,.346,.032,.066,INK)
    for k in range(7):
        mark(r,-.443+.066*(k-3),1.505,.428,.006,.27,TILE)
    wire(r,[(-.677+.015*i,1.51+.105*sin(i*.665)*cos(i*.26),.429) for i in range(32)],.009,GREEN,4)
    for j in range(5):
        x=.037+j*.173
        knob(r,x,1.405,.347,j-2,.058)
        if j%2==0:
            gauge(r,x,1.608,.35,sin(j),.24)
    box(r,"valve_base",0,.703,-.042,1.742,.184,.731,NAVY,.018)
    box(r,"transformer",0,.991,-.253,1.7,.405,.232,DARK,.026)
    for j in range(6):
        x=(j-2.5)*.274
        drum(r,"socket",x,.143,.786,.864,.105,INK,10)
        drum(r,"socket_band",x,.143,.812,.84,.112,BRASS,10)
        form(r,"valve",x,.143,[(.851,.087,.087,0),(1.068,.099,.099,0),
            (1.123,.065,.065,0),(1.143,.019,.019,0)],GLASS,10)
        drum(r,"filament",x,.143,.854,1.095,.033,AMBER if j!=4 else STEEL,8)
        for y in (.898,.977,1.052):
            drum(r,"grid",x,.143,y,y+.018,.062,STEEL,8)
        disc(r,x,.707,.319,.035,.048,BRASS)
    box(r,"amplifier",0,.312,-.11,1.749,.483,.555,DARK,.02)
    for j in range(12):
        box(r,"sink",-.781+j*.06,.308,.197,.028,.366,.12,ALLOY)
    for j in range(2):
        wire(r,[(.53+.15*j,.258,.167),(.61+j*.16,.179,.28),(.592,.112,.385),
              (.163,.136+j*.038,.398),(.074,.329,.313),(.139+.051*j,.364,.152)],.015,BRASS if j else NAVY)
    wire(r,[(.384+.3*cos(i*tau/15),.307+.185*sin(i*tau/15),.194+i*.0036)
            for i in range(46)],.025,INK,6)
    for x in (.189,.594):
        box(r,"strap",x,.45,.255,.051,.158,.205,WOOD,.01)
    drum(r,"aerial_mount",.542,-.21,1.81,1.893,.129,DARK)
    drum(r,"antenna",.542,-.21,1.88,2.2,.025,STEEL)
    for j in range(3):
        x=.542-.108*(j+1)
        rod(r,"dipole",(x,2.166-j*.09,-.21),(1.084-x,2.166-j*.09,-.21),.014,BRASS)
    box(r,"tuner",-.413,1.922,-.087,.838,.218,.534,NAVY,.025)
    lettering(r,"ISKRA",-.413,1.875,.186,.139,CREAM)
    for x in (-.713,-.113):
        knob(r,x,1.93,.18,x)
    wire(r,[(.538,1.851,-.207),(.264,1.868,.006),(.123,1.843,.037),(-.042,1.951,.079)],.019)


@model((2,2.5,.8),7000,(.37,.32,1))
def talent_terminal(r):
    slab(r,"foot",0,0,0,1.948,.117,.791,.122,ALLOY)
    box(r,"screen_unit",0,1.676,-.354,1.988,1.627,.076,NAVY,.02)
    recess(r,0,1.8,-.30,1.6,1)
    slab(r,"visor",0,2.384,-.244,2,.116,.312,.046,DARK)
    for s in SIDES:
        x=s*.935
        prism(r,"standard",[(-.39,.082),(.323,.082),(.21,.341),(.065,.789),(.303,.986),
             (-.123,1.203),(-.181,2.415),(-.39,2.415)],"x",x-.06,x+.06,ALLOY)
        box(r,"guide",x,1.782,-.152,.059,1.132,.084,NAVY,.013)
        for j in range(5):
            box(r,"indicator",x,1.423+.078*j,-.107,.023,.042,.019,VIOLET if j<3 else STEEL)
        box(r,"housing",s*.609,.523,-.063,.441,.829,.544,NAVY,.045)
        panel(r,"cover",s*.609,.54,.211,.35,.714,.056,.048,TILE)
        for j in range(6):
            box(r,"louver",s*.609,.275+j*.064,.241,.26,.033,.026,INK)
        bolts(r,s*.609,.536,.235,.127,.292,.015)
        spark(r,s*.609,.653,.238,.148,CREAM)
        for j in range(3):
            wire(r,[(s*.185,.81-j*.075,.029),(s*.352,.63-j*.066,.211),
                    (s*.373,.316-j*.053,.29),(s*(.634+j*.042),.211-j*.027,.268),(s*.792,.412-j*.068,.167)],
                 .019,BRASS if j==1 else RUBBER,7)
    slab(r,"console",0,.907,-.008,2,.093,.784,.149,DARK)
    for s in SIDES:
        for i in range(3):
            u=s*(.501+.084*i)
            disc(r,u,.953,.378,.022,.022,STEEL if i==0 else VIOLET,8)
        for j in range(4):
            y=1.88+j*.111
            disc(r,s*.935,y,-.132,.033,.036,STEEL)
            disc(r,s*.935,y,-.101,.022,.018,INK,6)
        for j in range(2):
            x=s*(.943+.032*j)
            wire(r,[(x,2.4,-.17),(x,2.305,-.074),(x,2.157,-.063),
                    (x,1.87,-.047),(x,1.673,-.071),(x,1.55,-.149)],.012,INK if j else BRASS)
        for y in (.238,.824):
            for j in range(5):
                a=.14+j*.318
                x=s*.293*cos(a)
                z=.058+.293*sin(a)
                drum(r,"stud",x,z,y-.018,y+.057,.021,STEEL,6)
    mixer(r,0,-.213,1.53,12)
    for j in range(11):
        u=(j-5)*.105
        strip(r,u-.019,2.435,-.087,.038,.038,.019,VIOLET if j%3 else STEEL)
    # Otwarty rezonator pod pulpitem, z widocznym kryształem w gnieździe.
    for y in (.114,.789):
        drum(r,"chuck",0,.058,y,y+.121,.303,INK,12)
        for j in range(3):
            drum(r,"winding",0,.058,y+.014+j*.031,y+.033+j*.031,.319,BRASS,16)
    form(r,"crystal",0,.058,[(.226,.064,.06,0),(.386,.185,.179,0),
          (.628,.164,.149,0),(.806,.031,.034,0)],VIOLET,6)
    for j in range(3):
        y=.341+j*.164
        pts=[(.278*cos(i*tau/20),y+.061*cos(i*tau/20+j),.058+.278*sin(i*tau/20))
             for i in range(21)]
        wire(r,pts,.018,STEEL if j==1 else BRASS,6)
    for s in SIDES:
        drum(r,"post",s*.267,.058,.205,.835,.03,ALLOY)
        drum(r,"conduit",s*.267,.058,.323,.687,.032,VIOLET)
    panel(r,"plate",0,.953,.389,.731,.08,.012,.017,TILE)
    lettering(r,"REZONANS",0,.927,.4,.082,PAPER)


def portrait(r,x,y,z,w,a=0,frame=None):
    h=w*1.31
    def point(u,v):
        return x+w*(u*cos(a)-v*sin(a)),y+w*(v*cos(a)+u*sin(a))
    def print_shape(points,d,m):
        surface(r,"print",[(*point(u,v),z+d) for u,v in points],[tuple(range(len(points)))],m)
    if frame:
        panel(r,"frame",x,y,z-.025,w+.049,h+.049,.055,.013,frame)
    chunk(r,"paper",(x,y,z),(w,h,.014),(0,0,a*180/pi),PAPER)
    print_shape([(-.43,-.444),(.43,-.444),(.43,.58),(-.43,.58)],.013,STONE if x>0 else ALLOY)
    print_shape([(.172*cos(i*tau/10),.201+.178*sin(i*tau/10)) for i in range(10)],.019,INK)
    print_shape([(.366*cos(i*pi/7),-.438+.348*sin(i*pi/7)) for i in range(8)],.019,INK)
    if not frame:
        disc(r,*point(0,.558),z-.082,.014,.114,BRASS,6)
    else:
        beam(r,"stand",(x,y,z-.031),(x,y-h/2-.022,z-.119),.035,.015,frame)


def votive(r,x,y,z,h,i):
    a=.033+.008*(i%3)
    drum(r,"saucer",x,z,y-.004,y+.015,a*1.38,BRASS if i%2 else STEEL,8)
    drum(r,"wax",x,z,y+.009,y+h,a,(PAPER,CREAM,WOOD)[i%3],8)
    drum(r,"wick",x,z,y+h-.006,y+h+.02,.005,INK,4)
    rod(r,"flame",(x,y+h+.009,z),(x+.009,y+h+.062,z),.017,AMBER if i%2 else WHITE,6,.002)


def bouquet(r,x,y,z,n=5):
    drum(r,"can",x,z,y-.004,y+.189,.078,ALLOY,10)
    for h in (.022,.162):
        drum(r,"rim",x,z,y+h,y+h+.014,.085,STEEL,10)
    for j in range(n):
        a=j*2.39
        u=x+.121*cos(a)
        v=z+.089*sin(a)
        t=y+min(.44,.375+.111*sin(7*j+x))
        rod(r,"stem",(x,y+.105,z),(u,t,v),.006,FABRIC,4)
        rod(r,"leaf",((x+u)*.5,(y+.105+t)*.5,(v+z)*.5),(u+.065*sin(a),t-.048,v),
            .024,TILE,4,.002)
        form(r,"flower",u,v,[(t-.025,.008,.009,0),(t+.014,.051,.041,0),
            (t+.042,.023,.024,0)],PAPER if j%3 else BRASS,6)


@model((6.4,2.3,.35),9000,(.224,.174,1))
def memorial_wall(r):
    panel(r,"felt",0,1.15,-.149,6.26,2.18,.052,.04,NAVY)
    for s in SIDES:
        box(r,"stile",s*3.114,1.15,-.096,.172,2.3,.141,WOOD,.018)
        box(r,"rail",0,1.15+s*1.062,-.104,6.123,.158,.138,WOOD,.013)
        for t in SIDES:
            strip(r,s*3.108,1.15+t*.817,-.027,-s*.286,t*.256,.071,BRASS,.036)
            for x in (2.868,3.075):
                disc(r,s*x,1.15+t*(.846 if x>3 else 1.036),-.013,.025,.02,DARK,6)
    for j in range(31):
        box(r,"wire_mesh",(j-15)*.2,1.15,-.12,.011,2.032,.016,ALLOY)
    for j in range(10):
        box(r,"cross_mesh",0,.243+.2*j,-.111,6.086,.011,.014,ALLOY)
    for row in range(3):
        y=2.024-row*.514
        wire(r,[(-3.064+j*.383,y-.106*abs(sin(j*pi/8)),-.076) for j in range(17)],.009,CREAM,4)
        for col in range(15):
            if 6<=col<=8 and row<2:
                continue
            i=row*15+col
            x=(col-7)*.395+.036*sin(i*7)
            h=y-.106*abs(sin((col+1)*pi/8))-.155+.029*sin(i*13)
            a=.21*cos(i*8)
            if i%7==3:
                chunk(r,"letter",(x,h,-.052),(.262,.336,.014),(0,0,a*57),CREAM)
                for k in range(4):
                    strip(r,x-.081,h+.058-.043*k,-.043,.135+.04*sin(k),.153*a,.012,WOOD)
                disc(r,x,h+.129,-.133,.018,.109,TILE,6)
            else:
                portrait(r,x,h,-.052,.242+.036*cos(i*4),a)
            if i%5==1:
                disc(r,x,h-.115,-.06,.021,.047,BRASS,6)
                for s in SIDES:
                    strip(r,x,h-.115,-.024+.003*s,s*.06,-.154,.025,BRASS if s==1 else TILE)
    # Wieniec z dwóch splecionych gałązek i suszonych liści.
    for j in range(20):
        a=j*tau/20
        x,y=.39*cos(a),1.622+.39*sin(a)
        rod(r,"twig",(x,y,-.066),(.39*cos(a+tau/20),1.622+.39*sin(a+tau/20),-.066),.034,WOOD,5)
        for s in SIDES:
            rod(r,"leaf",(x,y,-.064),(x+.107*s*cos(a)-.143*sin(a),
                y+.107*s*sin(a)+.143*cos(a),.018),.059,TILE if j%3 else FABRIC,5,.004)
        if j%4==0:
            disc(r,x,y,-.056,.051,.084,CREAM,7)
    for s in SIDES:
        strip(r,0,1.247,-.033+.003*s,s*.199,-.217,.063,BRASS,.048)
    disc(r,0,1.62,-.13,.263,.093,TILE,20)
    spark(r,0,1.393,-.037,.405,CREAM)
    for j,x in enumerate((-2.27,-.913,.805,2.326)):
        y=.162+.058*(j%3)
        slab(r,"shelf",x,y,.012,1.205,.049,.326,.025,WOOD)
        for s in SIDES:
            beam(r,"bracket",(x+s*.43,y-.111,-.126),(x+s*.43,y+.006,.11),.038,.033,ALLOY)
        for k in range(5):
            votive(r,x-.45+.182*k,y+.049,.049+.042*sin(j+k),.097+.041*((k+j)%4),k+j)
        if j in (0,3):
            bouquet(r,x+.425,y+.049,.035,3)


def helmet(r,x,y,z):
    form(r,"helmet",x,z,[(y,.19,.172,0),(y+.05,.214,.193,.015),(y+.174,.189,.169,0),
         (y+.248,.128,.116,-.02),(y+.268,.063,.055,-.02)],FABRIC,12)
    form(r,"brim",x,z,[(y+.023,.226,.223,.041),(y+.049,.227,.221,.04),
         (y+.066,.208,.193,.019)],DARK,12)
    drum(r,"band",x,z,y+.082,y+.123,.204,TILE,12)
    spark(r,x,y+.094,z+.202,.084,PAPER)
    for s in SIDES:
        disc(r,x+s*.134,y+.109,z+.127,.016,.044,BRASS,6)


def toy_train(r,x,y,z):
    box(r,"car",x,y+.122,z,.409,.166,.162,TILE,.024)
    box(r,"roof",x,y+.21,z,.429,.027,.169,CREAM,.01)
    for j in range(4):
        box(r,"window",x-.142+j*.095,y+.151,z+.081,.068,.065,.016,NAVY)
    for s in SIDES:
        disc(r,x+s*.13,y+.047,z+.057,.047,.046,INK,12)
        disc(r,x+s*.13,y+.047,z+.098,.022,.014,BRASS,8)
        disc(r,x+s*.13,y+.047,z-.096,.047,.035,INK,12)


@model((6.8,.95,.7),8000,(.2,.36,1))
def memorial_altar(r):
    for j in range(3):
        y=.156*j
        slab(r,"step",0,y,-.105*j,6.758-.19*j,.139,.665-.21*j,.046,NAVY)
        slab(r,"plank",0,y+.133,-.105*j,6.8-.19*j,.023,.7-.21*j,.034,WOOD)
        for x in (-2.91,-1.47,0,1.47,2.91):
            panel(r,"strap",x,y+.071,.335-.21*j,.114,.11,.019,.018,ALLOY)
            disc(r,x,y+.07,.339-.21*j,.022,.011,BRASS,6)
    for i,x in enumerate((-2.936,-2.14,-1.141,-.648,.682,1.088,1.94,2.371,2.893)):
        w=.23+.042*(i%3)
        portrait(r,x,.49+w*.655,-.151,w,0,(BRASS,WOOD,DARK)[i%3])
    for x in (-2.566,-1.601,1.51):
        bouquet(r,x,.468,-.202,5)
    helmet(r,0,.468,-.139)
    for s in SIDES:
        x=s*.112
        form(r,"boot",x,.038,[(.311,.092,.146,.006),(.38,.095,.15,.008),
              (.422,.085,.119,-.02),(.485,.078,.073,-.064),(.59,.085,.081,-.064)],RUST,10)
        form(r,"sole",x,.038,[(.31,.1,.152,.009),(.341,.1,.152,.009)],RUBBER,10)
        drum(r,"cuff",x,-.026,.561,.598,.088,INK,10)
        for j in range(4):
            strip(r,x-.04,.446+j*.029,.106-.019*j,.08,.016,.013,WOOD,.043)
    toy_train(r,-1.709,.156,.229)
    form(r,"mess_kit",1.513,.025,[(.311,.136,.082,0),(.48,.157,.089,0)],ALLOY,12)
    form(r,"lid",1.513,.025,[(.469,.167,.099,0),(.502,.161,.097,0)],STEEL,12)
    arc(r,"bail","z",.031,.02,.168,.141,.428,0,180,.013,INK,10,1.513)
    for i in range(24):
        x=-3.165+.275*i+.062*sin(i*4)
        if -2.02<x<-1.43:
            continue
        votive(r,x,.156,.24+.038*cos(i*3),.061+.04*((3*i)%5),i)
    for i,x in enumerate((-3.033,-2.661,-2.402,-1.29,-1.067,-.888,-.48,.354,.531,.836,
                          1.245,1.907,2.241,2.55,2.711,3.009)):
        votive(r,x,.312,.014+.036*sin(i*3),.084+.035*((5*i)%6),i+1)


def pillow(r,x,y,z,w,d,m):
    form(r,"pillow",x,z,[(y,w*.32,d*.34,0),(y+.04,w*.455,d*.47,0),
         (y+.103,w*.51,d*.5,-.012),(y+.172,w*.43,d*.44,.012),(y+.205,w*.24,d*.21,0)],m,12)
    wire(r,[(x+.493*w*cos(i*pi/12),y+.102,z+.497*d*sin(i*pi/12)-.01)
            for i in range(25)],.009,WOOD,4)


def blanket(r,name,rows,mat,thickness=.016):
    # Zamknięty brzeg tkaniny, również widoczny od spodu.
    loft(r,name,[row+[(x,y-thickness,z) for x,y,z in reversed(row)] for row in rows],mat)


@model((2.6,1.7,1.8),6500,(.39,.31,1))
def kids_fort(r):
    slab(r,"mat",0,0,0,2.38,.043,1.8,.079,FABRIC)
    box(r,"back",0,.5,-.793,2.44,.976,.206,WOOD,.024)
    for s in SIDES:
        for j in range(2):
            for k in range(2):
                x=s*(.916+.034*sin(j+k+s))
                y=.262+.493*j
                z=-.396+.756*k+.035*cos(j*2+s)-.017*j
                w=.68 if j==0 else .60
                box(r,"carton",x,y,z,w,.493,.741,WOOD if k or not j else CREAM,.013)
                box(r,"tape",x,y,z,.082,.507,.752,CREAM if k or not j else WOOD)
                box(r,"seam",x+s*(w/2),y+.112,z,.012,.056,.182,RUST,.005)
                if k:
                    box(r,"label",x+.237*s,y+.116,z+.373,.106,.093,.018,PAPER)
                    for t in range(4):
                        mark(r,x+(.195+.026*t)*s,y+.116,z+.387,.011,.078,RUST)
            x=s*.775
            beam(r,"rafter",(x,.949,j*1.231-.711),(0,1.627,j*1.231-.711),.061+.008*s,.071,WOOD)
        z=.36+.035*cos(s)+.384
        x=s*.892
        box(r,"drawing",x,.263,z,.381,.327,.021,PAPER)
        for t in SIDES:
            strip(r,x+t*.115,.372,z+.011,t*.072,.09,.037,BRASS)
        if s==1:
            spark(r,x,.152,z+.009,.205,TILE)
            disc(r,x+.112,.333,z+.004,.04,.019,BRASS)
        else:
            for t in SIDES:
                strip(r,x+t*.1,.181,z+.012,0,.107,.017,NAVY)
                strip(r,x+t*.135,.282,z+.013+.003*t,-t*.135,.079,.019,BRASS)
            strip(r,x-.104,.18,z+.014,.21,0,.015,TILE)
    rod(r,"ridge",(0,1.637,-.858),(0,1.637,.711),.039,STEEL,8)
    for s in SIDES:
        rows=[]
        for i in range(17):
            t=i/16
            wave=cos(17*t+s)
            rows.append([(s*x,y+.019*wave*f,-.857+1.528*t+.024*f*sin(9*t))
                for x,y,f in ((0,1.7,0),(.103,1.655,.36),(.365,1.413,1),
                (.706,1.123,.54),(1.029,1.057,.81),(1.256,1.064,.8),
                (1.284+.016*cos(i*pi/4),.79+.092*cos(t*6+s),1))])
        blanket(r,"quilt",rows,TILE if s==1 else NAVY,.029)
        for k in (3,12):
            band=[[(x,y+.01,z) for x,y,z in row[1:-1]] for row in rows[k:k+2]]
            blanket(r,"stripe",band,CREAM)
    # Szyld z dawnego korytarza zawieszony na kalenicy.
    panel(r,"sign",0,1.183,.711,1.552,.251,.065,.044,BRASS)
    panel(r,"enamel",0,1.183,.748,1.496,.208,.027,.039,NAVY)
    lettering(r,"BAZA",-.148,1.108,.767,.223,PAPER)
    prism(r,"arrow",[(.3,1.15),(.474,1.15),(.474,1.098),(.609,1.182),
          (.474,1.268),(.474,1.213),(.3,1.213)],"z",.749,.774,CREAM)
    for x in (-.46,.46):
        wire(r,[(x,1.251,.773),(x*.55,1.472,.687),(0,1.654,.633)],.015,WOOD)
        disc(r,x,1.24,.754,.026,.037,STEEL)
    pillow(r,-.211,.04,-.345,.694,.521,CREAM)
    pillow(r,.277,.04,-.148,.512,.513,NAVY)
    pillow(r,.112,.184,-.342,.705,.481,WOOD)
    toy_train(r,.165,.039,.735)
    drum(r,"lamp_base",-.404,.547,.038,.102,.107,ALLOY)
    drum(r,"lantern",-.404,.547,.096,.285,.077,AMBER)
    drum(r,"cap",-.404,.547,.278,.339,.115,NAVY,10,.058)
    arc(r,"loop","z",.547,.02,.086,.117,.317,0,180,.013,BRASS,10,-.404)
    for s in SIDES:
        drum(r,"guard",-.404+s*.08,.547,.094,.291,.01,STEEL,6)
    # Ząbkowana korona z jednego paska papieru.
    for i in range(14):
        a,b=i*pi/7,(i+1)*pi/7
        u,v=.39+.115*cos(a),.418+.115*sin(a)
        p,q=.39+.115*cos(b),.418+.115*sin(b)
        surface(r,"crown",[(u,.041,v),(p,.041,q),(p,.127+.079*(i%2),q),
                (u,.206-.079*(i%2),v)],[(0,1,2,3)],BRASS)
    drum(r,"band",.39,.418,.04,.082,.122,CREAM,14)


def tyre(r,y,radius,h):
    levels=[(y,radius*.84),(y+.023,radius),(y+h-.023,radius),
            (y+h,radius*.84),(y+h,radius*.53),(y,radius*.53)]
    n=16
    verts=[(a*cos(i*tau/n),b,a*sin(i*tau/n)) for b,a in levels for i in range(n)]
    faces=[]
    for j in range(len(levels)):
        for i in range(n):
            k=(j+1)%len(levels)
            faces.append((j*n+i,j*n+(i+1)%n,k*n+(i+1)%n,k*n+i))
    surface(r,"tyre",verts,faces,RUBBER)
    for i in range(n):
        a=(i+.5)*tau/n
        chunk(r,"tread",(.975*radius*cos(a),y+h/2,.975*radius*sin(a)),
              (.038,h*.523,.073),(19,-a*180/pi,0),DARK)


@model((.8,1.9,.7),3500)
def training_dummy(r):
    slab(r,"foot",0,0,0,.8,.053,.7,.088,ALLOY)
    for x in (-.332,.332):
        for z in (-.273,.273):
            drum(r,"bolt",x,z,.046,.086,.029,BRASS,6)
    tyre(r,.05,.33,.182)
    drum(r,"socket",0,0,.043,.288,.188,DARK,10)
    drum(r,"post",0,0,.218,1.84,.097,WOOD,10)
    for s in SIDES:
        beam(r,"strut",(s*.252,.065,0),(0,.492,0),.074+.008*s,.069,STEEL)
        rod(r,"arm",(s*.058,1.37,0),(s*.342,1.252,.145),.069,WOOD,8,.057)
        rod(r,"guard",(s*.286,1.278,.113),(s*.337,1.254,.147),.071,RUST,8)
        rod(r,"peg",(s*.114,1.061,.074),(s*.248,.947,.29),.045,WOOD,8)
    form(r,"core",0,0,[(.817,.127,.124,0),(1.247,.189,.151,0),
         (1.422,.244,.145,0),(1.494,.154,.142,0)],RUST,10)
    for y in (.88,1.091):
        tyre(r,y,.252,.204)
    form(r,"head",0,0,[(1.541,.107,.121,.014),(1.668,.159,.155,.029),
         (1.849,.148,.142,.014),(1.9,.107,.111,0)],WOOD,10)
    for y,a,n in ((.524,.105,4),(1.46,.143,3),(1.696,.158,3)):
        wire(r,[(a*cos(i*pi/6),y+.003*i,a*sin(i*pi/6)+(.025 if y>1.6 else 0))
             for i in range(12*n+1)],.02,FABRIC if y<1.6 else INK,5)
    disc(r,0,1.362,.112,.154,.061,WOOD,14)
    disc(r,0,1.362,.166,.101,.016,INK,12)
    disc(r,0,1.362,.178,.066,.015,BRASS,10)
    disc(r,0,1.362,.191,.037,.014,INK,8)
    for j in range(2):
        for k in range(6):
            a,b=(k-3)*pi/16,(k-2)*pi/16
            y=.933+j*.21+.015*k
            beam(r,"cut",(.254*sin(a),y,.254*cos(a)),(.254*sin(b),y+.015,.254*cos(b)),
                 .018,.018,WOOD,up=(0,1,0))
        prism(r,"scar",[(-.085,1.788+j*.032),(.084,1.84+j*.032),
              (-.011,1.822+j*.032)],"z",.122,.156,RUST)


def table(r,w,d,h,mat):
    slab(r,"worktop",0,h-.078,0,w,.078,d,.033,mat)
    for s in SIDES:
        x=s*(w/2-.121)
        for t in SIDES:
            z=t*(d/2-.105)
            box(r,"leg",x,h/2-.025,z,.082,h-.074,.082,ALLOY,.012)
            slab(r,"shoe",x,0,z,.125,.079,.125,.021,RUBBER)
            box(r,"cuff",x,h-.163,z,.099,.098,.101,STEEL)
        box(r,"stretcher",x,.19,0,.066,.068,d-.177,TILE)
        beam(r,"brace",(x,.371,-d/2+.102),(x,h-.083,d/2-.109),.041,.048,DARK)
    box(r,"apron",0,h-.112,d/2-.113,w-.224,.091,.054,TILE)
    box(r,"tie",0,.191,-d/2+.1,w-.2,.071,.071,ALLOY)


@model((2.4,1.9,.9),6500,(.42,.416,1))
def weapon_bench(r):
    table(r,2.4,.9,.865,WOOD)
    panel(r,"board",0,1.359,-.379,2.291,1.055,.122,.042,TILE)
    for s in SIDES:
        box(r,"standard",s*1.098,1.314,-.381,.074,1.149,.124,ALLOY,.013)
    box(r,"cap",0,1.851,-.339,2.331,.098,.214,NAVY,.015)
    box(r,"task_light",0,1.804,-.253,1.974,.025,.048,WHITE)
    for j in range(7):
        for k in range(19):
            mark(r,-.99+.11*k,1.042+.108*j,-.312,.014,.017,INK)
    for j in range(5):
        x=-.967+j*.144
        y=1.316+j*.042
        box(r,"spanner",x,(y+1.665)/2,-.26,.041,1.671-y,.031,STEEL,.006)
        arc(r,"jaw","z",-.259,.042,.062,.059,y,-43,223,.026,STEEL,8,x)
        hollow(r,"eye",(x,1.68,-.281),(x,1.68,-.234),.048,.019,STEEL,10)
        disc(r,x,1.683,-.326,.024,.113,BRASS,7)
        box(r,"grip",x,y+.105,-.259,.053,.08,.041,RUST if j==1 else NAVY)
    for x in (-.098,.124,.345):
        rod(r,"shaft",(x,1.108,-.238),(x,1.645,-.238),.016,STEEL)
        drum(r,"handle",x,-.238,1.124,1.334,.041,BRASS if x>0 else INK,8)
        disc(r,x,1.464,-.328,.038,.122,ALLOY)
        if x<0:
            rod(r,"mallet",(x-.107,1.642,-.238),(x+.09,1.642,-.238),.054,DARK,8)
    for i in range(2):
        x,y=.704+i*.094,1.36+i*.043
        z=-.304+i*.053
        panel(r,"target",x,y,z,.486,.592,.048,.036,CREAM)
        for j in range(5):
            disc(r,x,y,z+.018+j*.006,.201-j*.039,.013,(INK,PAPER,INK,BRASS,INK)[j],20)
        disc(r,x,y+.256,z-.039,.024,.097,STEEL,6)
    for x in (-.929,-.698,-.467):
        box(r,"bin",x,.951,-.161,.221,.173,.241,ALLOY,.018)
        box(r,"parts",x,1.033,-.156,.194,.017,.19,INK)
        box(r,"tag",x,.956,-.038,.106,.049,.015,CREAM)
    # Imadło stołowe z prowadnicą i przetyczką.
    drum(r,"swivel",.791,.168,.86,.919,.164,INK)
    box(r,"slide",.791,.963,.168,.51,.092,.146,ALLOY,.018)
    for x in (.608,.931):
        box(r,"vise",x,1.006,.168,.132,.224,.189,NAVY,.019)
        box(r,"jaw",x,1.109,.168,.143,.059,.245,STEEL,.008)
    rod(r,"screw",(.547,.968,.168),(1.115,.968,.168),.041,STEEL,10)
    rod(r,"bar",(1.091,.907,.328),(1.091,1.031,.008),.013,BRASS)
    for y,z in ((.907,.328),(1.031,.008)):
        rod(r,"end",(1.091,y-.015,z+.025),(1.091,y+.014,z-.024),.024,DARK)
    slab(r,"pad",-.316,.862,.149,1.287,.017,.52,.034,FABRIC)
    box(r,"receiver",-.361,.934,.087,.44,.113,.119,DARK,.017)
    for j in range(6):
        box(r,"rail",-.523+.057*j,.989,.087,.03,.021,.098,STEEL)
    prism(r,"stock",[(-.921,.022),(-.661,.022),(-.625,.119),(-.832,.168),(-.929,.232)],
          "y",.878,.942,WOOD)
    rod(r,"barrel",(-.705,.903,.297),(.217,.903,.297),.029,ALLOY,10)
    for x in (-.639,-.532,.112,.181):
        rod(r,"collar",(x,.903,.297),(x+.031,.903,.297),.036,RUBBER,10)
    for j in range(3):
        chunk(r,"magazine",(.004+.107*j,.906,.019),(.082,.054,.245),(0,-12,0),INK)
    slab(r,"shelf",-.61,.166,-.029,.909,.063,.583,.028,WOOD)
    box(r,"bracket",-.21,.189,-.163,.044,.063,.387,ALLOY)
    beam(r,"stay",(-.21,.19,.201),(-.21,.191,-.351),.048,.052,ALLOY)
    rod(r,"hanger",(-.21,.185,.196),(-.21,.781,.196),.016,STEEL)
    for x in (-1.071,1.071):
        for y in (.16,.709):
            disc(r,x,y,.373,.02,.031,STEEL,6)
    for x in (-.964,-.736,-.52):
        for k in range(2):
            drum(r,"spare",x+.063*k,-.183,1.025,1.067+.034*k,.026,BRASS,6)
    for j in range(7):
        x=-.941+.081*j
        disc(r,x,1.186,-.328,.022,.087,BRASS,6)
        hollow(r,"ring",(x,1.166,-.292),(x,1.166,-.262),.04,.012,DARK,9)
    box(r,"case",-.601,.367,-.031,.766,.291,.479,NAVY,.033)
    for x in (-.871,-.331):
        box(r,"strap",x,.366,-.033,.052,.297,.492,ALLOY)
        box(r,"clasp",x,.412,.224,.074,.084,.032,BRASS,.006)
    pull(r,-.603,.373,.202,.23)
    spark(r,-.449,.324,.208,.112,CREAM)


def bowl(r,x,z,levels,m=CREAM):
    form(r,"porcelain",x,z,levels,m,20)
    y,w,d,offset=levels[-1]
    form(r,"drain",x,z,[(y-.005,w*.38,d*.33,offset),(y+.01,w*.35,d*.32,offset)],DARK,12)


@model((2.6,2.1,1.4),5000,(.134,.277,1))
def toilet_stalls(r):
    box(r,"wall",0,1.045,-.653,2.584,2.09,.094,STONE,.018)
    box(r,"lintel",0,2.057,.565,2.6,.086,.099,ALLOY,.012)
    for x in (-1.255,0,1.255):
        panel(r,"divider",x,1.084,-.056,.079,1.87,1.245,.027,NAVY)
        box(r,"post",x,1.059,.556,.088,1.984,.102,STEEL,.013)
        for z in (-.446,.471):
            drum(r,"foot",x,z,0,.224,.042,DARK,8)
    panel(r,"door",.626,1.04,.541,1.163,1.772,.086,.033,TILE)
    panel(r,"kick",.626,.281,.589,1.115,.193,.026,.021,ALLOY)
    bolts(r,.626,.282,.589,.524,.061,.014)
    for j in range(6):
        box(r,"vent",.625,1.431+j*.061,.589,.767,.023,.024,NAVY)
    disc(r,.193,1.024,.569,.086,.04,STEEL,14)
    disc(r,.193,1.024,.602,.054,.021,BRASS,10)
    rod(r,"handle",(.193,1.024,.603),(.193,1.024,.674),.019,DARK,8)
    rod(r,"handle",(.171,1.024,.672),(.371,1.024,.672),.028,STEEL,12)
    panel(r,"plate",.626,1.203,.587,.33,.198,.032,.029,CREAM)
    lettering(r,"02",.626,1.159,.61,.143,NAVY)
    # Skrzydło po lewej odchylone do środka, z wolnym przejściem obok miski.
    for y,h,d,m in ((1.04,1.772,.086,TILE),(.281,.193,.113,ALLOY)):
        inset=.022 if m==ALLOY else 0
        beam(r,"ajar",(-1.201,y,.545-inset),(-.98,y,-.596+inset),d,h,m)
    for s in SIDES:
        for y in (.387,1.024,1.747):
            x=s*1.204
            box(r,"strap",x,y,.608,.153,.078,.026,ALLOY)
            drum(r,"hinge",x,.603,y-.068,y+.068,.032,BRASS,8)
    for x in (-.617,.617):
        panel(r,"cistern",x,1.695,-.488,.621,.364,.266,.055,CREAM)
        slab(r,"cap",x,1.857,-.481,.657,.053,.286,.034,STEEL)
        wire(r,[(x,1.537,-.475),(x,.497,-.475),(x,.426,-.434),(x,.39,-.34)],.038,ALLOY,10)
        for y in (.581,1.261,1.489):
            drum(r,"joint",x,-.475,y,y+.059,.056,BRASS,10)
            disc(r,x,y+.027,-.616,.029,.138,STEEL)
        bowl(r,x,-.145,[(0,.176,.247,-.033),(.049,.186,.235,-.03),
             (.131,.124,.134,-.101),(.207,.177,.211,-.074),(.31,.215,.311,0),
             (.395,.215,.321,0),(.406,.171,.28,0),(.324,.151,.239,0),(.264,.059,.074,-.053)])
        loft(r,"seat",[[ (x+w*cos(i*pi/10),y,-.115+d*sin(i*pi/10)) for i in range(20)]
             for y,w,d,_ in [(.396,.214,.279,0),(.438,.221,.281,0),(.452,.168,.218,0),
             (.431,.15,.209,0),(.387,.164,.25,0)]],DARK,close=False)
        box(r,"hinge_block",x,.414,-.377,.342,.074,.117,STEEL,.015)
        rod(r,"flush_arm",(x+.182,1.76,-.406),(x+.329,1.776,-.251),.017,BRASS,6)
        for k in range(14):
            y=1.782-.049*k
            rod(r,"chain",(x+.329,y-.035,-.251),(x+.329,y+.022,-.251),
                .012 if k%2 else .007,STEEL,5)
        drum(r,"pull",x+.329,-.251,1.006,1.125,.029,WOOD,8,.014)
        rod(r,"holder",(x+.614,1.047,.17),(x+.444,1.047,.17),.018,ALLOY)
        disc(r,x+.489,1.047,.086,.081,.166,PAPER,12)
        box(r,"tail",x+.412,.969,.167,.016,.185,.146,CREAM)
    disc(r,-.994,1.016,-.506,.061,.033,ALLOY)
    wire(r,[(-1.019,1.012,-.501),(-.893,1.01,-.488),(-.889,1.01,-.337)],.023,STEEL)
    for k in range(5):
        beam(r,"slot",(-1.147,1.371+.082*k,.468),(-1.061,1.371+.082*k,.034),.108,.031,NAVY)
    for i in range(5):
        strip(r,.828+.05*i,.391,.586,.03,.02+.11*abs(cos(i)),.024,RUST)


@model((1.8,1.9,.55),4000,(.32,.526,1))
def washbasins(r):
    panel(r,"back",0,1.431,-.244,1.8,.938,.062,.047,TILE)
    panel(r,"frame",0,1.465,-.202,1.685,.762,.058,.052,ALLOY)
    panel(r,"silver",0,1.465,-.166,1.615,.692,.031,.048,STEEL)
    for x in (-.685,-.597,.217):
        strip(r,x,1.136,-.151,.322,.655,.038 if x<-.62 else .015,CREAM)
    disc(r,.488,1.517,-.157,.022,.021,INK,7)
    for k in range(7):
        a=k*tau/7
        u,v=.488+.017*cos(a),1.517+.017*sin(a)
        crack=[(u,v,-.149)]
        for j in range(3):
            dx=.098*cos(a+.29*sin(j*4+k))
            dy=.089*sin(a+.29*sin(j*4+k))
            crack.append((u+dx,v+dy,-.149))
            if j==1:
                wire(r,[(u,v,-.149),(u+.48*dx+.44*dy,v+.48*dy-.44*dx,-.149)],.005,DARK,5)
            u+=dx
            v+=dy
        wire(r,crack,.006,INK,5)
    slab(r,"ledge",0,1.047,-.147,1.776,.042,.192,.026,CREAM)
    for x in (-.438,.438):
        box(r,"block",x,.814,-.189,.726,.163,.172,CREAM,.021)
        bowl(r,x,.004,[(.639,.137,.123,-.028),(.672,.237,.18,0),(.771,.359,.256,0),
            (.839,.384,.271,0),(.881,.382,.269,0),(.888,.337,.215,0),
            (.852,.312,.182,.008),(.747,.215,.123,.009),(.723,.091,.062,-.017)],PAPER)
        wire(r,[(x,.864,-.172),(x,.961,-.172),(x,1.01,-.116),
              (x,1.01,.021),(x,.956,.047)],.024,STEEL,10)
        drum(r,"collar",x,-.172,.884,.93,.043,ALLOY,10)
        for s in SIDES:
            u=x+s*.159
            drum(r,"tap",u,-.175,.881,.954,.034,BRASS,8)
            rod(r,"handle",(u-.05,.948,-.175),(u+.05,.948,-.175),.014,STEEL)
            rod(r,"handle",(u,.948,-.224),(u,.948,-.123),.014,STEEL)
            wire(r,[(u,.776,-.181),(u,.534,-.158),(u,.443,-.196),(u,0,-.196)],.019,ALLOY,8)
            drum(r,"nut",u,-.196,.213,.269,.035,BRASS,6)
            beam(r,"bracket",(x+s*.231,.468,-.246),(x+s*.231,.776,.143),.039,.042,NAVY)
            box(r,"mount",x+s*.231,.625,-.244,.056,.365,.05,NAVY)
        wire(r,[(x,.655,-.02),(x,.365,-.02),(x,.313,-.07),(x,.304,-.153),
             (x,.349,-.214),(x,.42,-.22),(x,.435,-.238)],.039,DARK,10)
        for y in (.469,.58):
            drum(r,"trap_nut",x,-.02,y,y+.048,.052,STEEL,8)
    box(r,"soap",-.192,1.117,-.129,.138,.059,.086,FABRIC,.019)


@model((1.9,.62,.8),2500,(.53,.61,1))
def field_cot(r):
    for s in SIDES:
        rod(r,"rail",(-.95,.404,s*.371),(.95,.404,s*.371),.029,STEEL,12)
        rod(r,"end",(s*.893,.412,-.359),(s*.893,.412,.359),.027,ALLOY,8)
    for x in (-.69,0,.69):
        for s in SIDES:
            u=x+s*.024
            beam(r,"scissor",(u,.036,s*.349),(u,.414,-s*.369),.043,.038,ALLOY)
            box(r,"shoe",u,.026,s*.343,.064,.052,.086,RUBBER,.009)
        rod(r,"pin",(x-.063,.224,0),(x+.063,.224,0),.033,BRASS,8)
    box(r,"canvas",0,.444,0,1.832,.072,.756,FABRIC,.034)
    # Koc zwisa po stronie gracza.
    rows=[]
    for i in range(19):
        u=-.681+.041*i
        f=sin(u*32)
        row=[(u,y+.003*f,z) for z,y in ((-.35,.491),(-.184,.495),(.066,.489),
             (.301,.491),(.39,.482),(.399,.438),(.399,.382),(.383+.006*f,.264+.029*f))]
        rows.append(row+[(x,y-.017,z-(.016 if z>.38 else 0)) for x,y,z in reversed(row)])
    loft(r,"blanket",rows,NAVY,face_mat=lambda k,i: CREAM if k in (13,15) else NAVY)
    for z in (-.246,.246):
        disc(r,.693,.55,z-.034,.07,.068,WOOD,16)
    disc(r,.693,.55,-.331,.069,.671,TILE,16)
    wire(r,[(.693+.0025*i*cos(.61*i),.55+.0025*i*sin(.61*i),.341) for i in range(24)],.006,FABRIC,4)
    for z in (-.248,.248):
        box(r,"buckle",.691,.617,z,.054,.006,.034,BRASS)


@model((2.2,1.55,.8),5500,(.354,.404,1))
def medic_desk(r):
    table(r,2.2,.8,.76,CREAM)
    box(r,"cabinet",-.689,.428,0,.567,.526,.523,NAVY,.025)
    for k in range(3):
        y=.26+.165*k
        panel(r,"drawer",-.689,y,.273,.539,.15,.051,.021,TILE)
        pull(r,-.691,y,.294,.23)
        mark(r,-.881,y,.305,.068,.046,PAPER)
    # Pudło z zapasem opatrunków i wąska półka na bandaże.
    slab(r,"shelf",.369,.166,-.068,1.219,.053,.541,.026,WOOD)
    for x in (-.175,.881):
        box(r,"bracket",x,.166,-.079,.042,.062,.481,ALLOY)
        rod(r,"hanger",(x,.191,.16),(x,.692,.16),.017,STEEL)
    box(r,"supplies",.56,.36,-.083,.528,.288,.402,FABRIC,.026)
    slab(r,"lid",.56,.479,-.083,.548,.046,.428,.035,WOOD)
    for x in (.392,.728):
        box(r,"binding",x,.376,-.078,.044,.322,.429,CREAM)
    box(r,"label",.56,.362,.119,.195,.121,.026,PAPER)
    box(r,"cross",.56,.362,.132,.029,.087,.014,TILE)
    box(r,"cross",.56,.362,.137,.089,.027,.014,TILE)
    for i in range(3):
        x=-.063+i*.132
        drum(r,"bottle",x,-.05,.216,.426,.062,ALLOY,10)
        drum(r,"cap",x,-.05,.422,.469,.041,DARK,8)
        drum(r,"label",x,-.05,.269,.363,.066,PAPER,10)
    # Mikroskop z obiektywami na rewolwerze.
    slab(r,"base",-.578,.757,.067,.314,.044,.357,.051,ALLOY)
    prism(r,"arm",[(-.091,.787),(-.143,.981),(-.097,1.157),(.054,1.202),
          (.086,1.128),(-.033,1.088),(-.05,.994),(.017,.797)],"x",-.624,-.526,STEEL)
    box(r,"stage",-.575,.943,.062,.211,.024,.277,INK,.009)
    drum(r,"light",-.575,.105,.792,.847,.057,NAVY)
    drum(r,"lens",-.575,.105,.843,.859,.04,WHITE)
    drum(r,"body",-.575,.079,1.076,1.226,.054,CREAM)
    drum(r,"nose",-.575,.079,1.048,1.102,.074,DARK)
    for i in range(3):
        a=tau*i/3
        rod(r,"lens",(-.575+.039*cos(a),1.061,.079+.039*sin(a)),
            (-.575+.061*cos(a),.988,.079+.061*sin(a)),.021,BRASS,8)
    rod(r,"eyepiece",(-.575,1.198,.078),(-.522,1.327,.17),.034,DARK,10)
    rod(r,"eye_cup",(-.532,1.304,.154),(-.514,1.343,.185),.043,RUBBER,10)
    rod(r,"focus",(-.679,1.014,-.079),(-.471,1.014,-.079),.044,INK,10)
    # Lampa na podwójnym przegubie przy lewym zacisku.
    drum(r,"clamp",-.959,-.24,.748,.841,.088,DARK)
    joints=[(-.96,.827,-.239),(-.987,1.356,-.25),(-.548,1.496,-.16)]
    for a,b in zip(joints,joints[1:]):
        for j in SIDES:
            rod(r,"link",(a[0],a[1],a[2]+.019*j),(b[0],b[1],b[2]+.019*j),.014,STEEL)
    for x,y,z in joints:
        disc(r,x,y,z-.042,.04,.09,BRASS)
    drum(r,"hood",-.548,-.161,1.348,1.47,.157,TILE,12,.063)
    drum(r,"diffuser",-.548,-.161,1.333,1.358,.127,WHITE)
    wire(r,[(-.958,.801,-.24),(-1.039,1.229,-.241),(-.896,1.389,-.277),
            (-.553,1.447,-.197)],.011)
    # Apteczka z oznaczeniem i zamkami.
    box(r,"kit",.259,.931,-.172,.623,.345,.248,TILE,.034)
    for s in SIDES:
        box(r,"clasp",.259+s*.214,.93,-.052,.051,.191,.047,BRASS,.009)
    box(r,"cross",.259,.937,-.046,.058,.202,.019,PAPER)
    box(r,"cross",.259,.937,-.04,.201,.06,.021,PAPER)
    wire(r,[(.154,1.093,-.159),(.154,1.163,-.159),(.356,1.163,-.159),
            (.356,1.091,-.159)],.019,RUBBER,6)
    for j in range(3):
        x=.261+.132*j
        disc(r,x,.821,.103,.063,.165,CREAM,12)
        disc(r,x,.821,.261,.043,.018,PAPER,10)
        disc(r,x,.821,.276,.021,.01,WOOD,8)
    slab(r,"rack",-.106,.758,.158,.369,.031,.24,.018,ALLOY)
    for j in range(5):
        x=-.239+j*.067
        form(r,"vial",x,.166,[(.784,.027,.027,0),(.91,.028,.028,0),
            (.929,.016,.016,0),(.973,.009,.009,0)],BRASS if j%2 else NAVY,8)
        drum(r,"label",x,.166,.81,.857,.03,PAPER,8)
    box(r,"keeper",-.106,.84,.209,.352,.019,.024,STEEL)
    for s in SIDES:
        box(r,"post",-.106+s*.166,.812,.2,.016,.076,.033,ALLOY)
    drum(r,"pole",.951,-.143,.746,1.55,.019,STEEL,10)
    rod(r,"hook",(.653,1.503,-.143),(1.032,1.503,-.143),.014,ALLOY)
    arc(r,"loop","z",-.143,.02,.046,.069,1.451,0,180,.011,WOOD,7,.738)
    panel(r,"drip_bag",.738,1.295,-.143,.176,.331,.076,.041,CREAM)
    panel(r,"fluid",.738,1.251,-.103,.151,.183,.017,.024,STEEL)
    for j in range(5):
        mark(r,.696,1.196+j*.027,-.089,.036 if j%2 else .022,.011,DARK)
    drum(r,"drip",.739,-.143,1.055,1.142,.022,TILE)
    wire(r,[(.739,1.057,-.143),(.704,.873,-.043),(.758,.799,.148),
            (.871,.781,.268),(.983,.783,.172),(.937,.781,.037),(.824,.775,.063),
            (.815,.775,.186),(.897,.776,.173)],.009,ALLOY,6)
    box(r,"clamp",.951,.801,-.143,.087,.104,.116,ALLOY,.013)


@model((1.6,1,.35),3000,(.41,.255,1))
def vent_unit(r):
    panel(r,"back",0,.5,-.137,1.6,.956,.076,.044,ALLOY)
    panel(r,"duct",-.268,.5,-.067,1.057,1,.159,.059,NAVY)
    fan(r,-.269,.5,.014,.448,7)
    for radius in (.433,.36,.287,.214):
        hollow(r,"guard",(-.269,.5,.06),(-.269,.5,.088),radius,.015,STEEL,24)
    for j in range(6):
        x=-.658+.145*j
        box(r,"vent",x,.966,.016,.083,.017,.024,INK)
        box(r,"vent",x,.035,.016,.083,.017,.024,INK)
    for s in SIDES:
        strip(r,-.269+s*.403,.094,.093,-s*.806,.811,.024,ALLOY,.026+s*.01)
        for t in SIDES:
            x=-.269+s*.446
            y=.5+t*.422
            disc(r,x,y,.005,.051,.117,ALLOY,8)
            disc(r,x,y,.114,.03,.021,BRASS,6)
            strip(r,x,y,.097,-s*.057,-t*.04,.043,STEEL,.03)
    disc(r,-.269,.5,.042,.118,.074,DARK,16)
    disc(r,-.269,.5,.106,.086,.029,STEEL,14)
    disc(r,-.269,.5,.128,.037,.021,BRASS,6)
    panel(r,"control",.516,.574,-.014,.468,.604,.238,.041,TILE)
    panel(r,"lid",.516,.581,.108,.396,.523,.05,.024,NAVY)
    bolts(r,.516,.581,.128,.158,.22,.015)
    for k in range(5):
        box(r,"slit",.516,.417+.032*k,.133,.261,.016,.02,INK)
    spark(r,.471,.594,.133,.156,CREAM)
    disc(r,.617,.683,.125,.043,.035,STEEL,12)
    disc(r,.617,.683,.152,.031,.023,AMBER)
    for j in range(3):
        x=.412+.113*j
        drum(r,"gland",x,0,.212,.281,.038,BRASS,6)
        wire(r,[(x,.241,0),(x,.181,.026),(x-.065,.117+.027*j,.051),
               (.267,.096+.032*j,.048),(.15,.077+.034*j,-.046)],.016,INK if j else WOOD,6)


@model((1.6,.9,.25),2500,(.464,.27,1))
def wall_radiator(r):
    for y in (.16,.764):
        rod(r,"manifold",(-.779,y,-.035),(.684,y,-.035),.062,DARK,10)
        for x in (-.591,.466):
            box(r,"mount",x,y,-.083,.116,.127,.084,ALLOY,.01)
    for i in range(11):
        x=-.684+i*.124
        prism(r,"rib",[(-.099,.128),(-.064,.061),(.013,.061),(.059,.121),
              (.056,.791),(.014,.852),(-.064,.852),(-.104,.794)],"x",x-.047,x+.047,CREAM)
        box(r,"flute",x,.464,.059,.042,.695,.018,WOOD,.007)
        if i in (0,2,9,10):
            strip(r,x-.022,.106,.067,.018,.092+.054*sin(i),.016,RUST)
            strip(r,x+.012,.711,.069,.009,.057+.024*sin(i),.013,RUST)
    for x in (-.675,.553):
        box(r,"foot",x,.066,-.018,.072,.132,.155,DARK,.011)
    for s in SIDES:
        rod(r,"union",(s*.614,.156,-.035),(s*.681,.156,-.035),.076,BRASS,8)
    rod(r,"plug",(-.8,.762,-.035),(-.747,.762,-.035),.077,ALLOY,6)
    rod(r,"valve",(.614,.764,-.035),(.8,.764,-.035),.043,BRASS,8)
    drum(r,"spindle",.711,-.035,.737,.887,.021,STEEL,8)
    drum(r,"wheel",.711,-.035,.848,.9,.082,TILE,10)
    for i in range(5):
        a=tau*i/5
        drum(r,"grip",.711+.068*cos(a),-.035+.068*sin(a),.851,.894,.02,NAVY,6)
    rows=[]
    for j in range(23):
        x=-.395+j*.023
        f=cos(1.06*j)
        row=[(x,y+.01*f,z+.012*f) for z,y in ((-.108,.54),(-.107,.821),
            (-.052,.875),(.035,.87),(.087,.826),(.102,.687),(.107,.368+.038*sin(.42*j)),
            (.113,.317+.038*sin(.42*j)))]
        rows.append(row+[(u,y-.012,z-(.011 if z>.05 else 0)) for u,y,z in reversed(row)])
    loft(r,"towel",rows,FABRIC,face_mat=lambda k,i: TILE if i in (5,9) else FABRIC)


def export(name,preview):
    build,size,budget,direction=MODELS[name]
    ba.reset_scene()
    root=ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    meshes=list(root.children)
    points=[o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    triangles=sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    bounds=[(min(p[i] for p in points),max(p[i] for p in points)) for i in (0,2,1)]
    print(f"[tech] {name} {triangles}/{budget} {[(round(a,5),round(b,5)) for a,b in bounds]}",flush=True)
    for i,((lo,hi),length) in enumerate(zip(bounds,size)):
        target=0 if i==1 else -length/2
        if max(abs(lo-target),abs(hi-target-length))>.0001:
            raise ValueError(f"{name}: AABB {bounds} vs {size}")
    if triangles>budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    used=sorted({mat.name for obj in meshes for mat in obj.data.materials})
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
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only=[n for item in opts.only or [] for n in item.split(",") if n]
    unknown=sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    path=PREVIEWS/"report.json"
    previous=json.loads(path.read_text(encoding="utf-8")) if only and path.exists() else []
    report={item["model"]:item for item in previous}
    for name in only or MODELS:
        report[name]=export(name,not opts.no_preview)
    path.write_text(json.dumps(list(report.values()),indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()

