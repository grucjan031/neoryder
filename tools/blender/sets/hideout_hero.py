"""Duże obiekty kryjówki Kamienna. Metry glTF, Y w górę, przód +Z.
Blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/hideout_hero.py -- [--only met_hero_sign] [--no-preview]
"""
import argparse
import json
import sys
from contextlib import contextmanager
from math import cos, cosh, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Matrix
from hideout_tech import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, form, drum, studio, color,
    STEEL, DARK, ALLOY, INK, WHITE, GREEN, AMBER, BLUE, VIOLET, TILE, CREAM, BRASS,
    FABRIC, WOOD, NAVY, PAPER, RUST, arc, lettering, loft, hollow, disc, wire, strip,
    spark, gauge, mark, SIDES, palette as tech_palette,
)

PREVIEWS = REPO / "artifacts/models/hideout_hero"
MODELS = {}


def model(size, budget, view=(.42,.3,1)):
    def register(build):
        MODELS["met_"+build.__name__] = build, size, budget, view
        return build
    return register


def tint(mat, hex_color):
    shader = ba.material(mat).node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color(hex_color),1)


def palette():
    tech_palette()
    tint(WOOD,"a36e43")
    tint(FABRIC,"9672ce")


@contextmanager
def rotated(r, angle):
    before=set(r.children)
    yield
    rotation=Matrix.Rotation(angle,4,"Z")
    for obj in set(r.children)-before:
        obj.matrix_basis=rotation @ obj.matrix_basis


def station_letters(r, word, x):
    # Krój modułowy. Osobne bryły pozwalają zachować otwór w A bez krzywych fontu.
    shapes={
        "K":[[(0,0),(0,1),(.29,1),(.29,.57),(.69,1),(1,1),(.56,.52),(1,0),
              (.65,0),(.29,.44),(.29,0)]],
        "A":[[(0,0),(.32,1),(.68,1),(1,0),(.71,0),(.50,.76),(.29,0)],
             [(.25,.22),(.25,.40),(.75,.40),(.75,.22)]],
        "M":[[(0,0),(0,1),(.27,1),(.5,.53),(.73,1),(1,1),(1,0),(.74,0),
              (.74,.56),(.55,.18),(.45,.18),(.26,.56),(.26,0)]],
        "I":[[(0,0),(0,.17),(.27,.17),(.27,.83),(0,.83),(0,1),(1,1),
              (1,.83),(.73,.83),(.73,.17),(1,.17),(1,0)]],
        "E":[[(0,0),(0,1),(1,1),(1,.8),(.30,.8),(.30,.61),(.89,.61),
              (.89,.41),(.30,.41),(.30,.2),(1,.2),(1,0)]],
        "N":[[(0,0),(0,1),(.27,1),(.73,.42),(.73,1),(1,1),(1,0),(.73,0),
              (.27,.58),(.27,0)]],
    }
    widths=[1,1.04,1.18,.58] if word=="KAMI" else [.87,.97,.97,.99]
    for letter,w in zip(word,widths):
        for j,outline in enumerate(shapes[letter]):
            prism(r,"initial_"+letter,[(x+u*w*.94,1.35+v*1.37) for u,v in outline],
                  "z",.231,.435-.004*j,AMBER)
        x+=w*.94+.17


@model((14,5,1),9000,(.15,-.09,1))
def hero_sign(r):
    for x in (-5.58,-2.14,2.14,5.58):
        drum(r,"hanger",x,0,3.18,5,.075,STEEL,8)
        for y in (3.32,4.52,4.89):
            drum(r,"ferrule",x,0,y,y+.11,.141,BRASS,8)
    for y in (3.76,4.24):
        box(r,"chord",0,y,0,11.45,.105,.23,ALLOY,.02)
    for i in range(20):
        strip(r,-5.58+i*.558,3.76+.48*(i%2),0,.558,.48*(-1)**i,.075,STEEL,.13)
    for side in SIDES:
        with rotated(r,side*pi/2-pi/2):
            for i in range(3):
                x=7-.22*i
                y=3.47-.43*i
                prism(r,"feather",[(5.35,y),(x,y),(x-.24,y-.32),(5.35,y-.32)],
                      "z",-.23,.23,BRASS)
                strip(r,5.76,y-.13,0,x-5.96,0,.062,WHITE,.49)
            panel(r,"wing",3.42,1.93,0,5.74,2.79,.396,.35,BRASS)
            panel(r,"enamel",3.42,1.93,0,5.52,2.58,.48,.28,TILE)
            panel(r,"track",3.77,2.02,0,4.94,1.78,.522,.14,NAVY)
    disc(r,0,1.9,-.284,1.90,.568,BRASS,48)
    for a in (0,pi):
        with rotated(r,a):
            station_letters(r,"KAMI",-6.02)
            station_letters(r,"ENNA",1.94)
            for s in SIDES:
                panel(r,"marquee",s*3.92,.94,.252,4.49,.31,.106,.12,BRASS)
                for j in range(13):
                    x=s*(1.97+.322*j)
                    disc(r,x,.94,.303,.082,.046,WHITE,8)
                    disc(r,x,3.09,.238,.047,.044,STEEL,6)
                for k in range(3):
                    strip(r,s*6.14,1.32+k*.16,.273,s*.095,.095,.044,BRASS)
            disc(r,0,1.9,.28,1.806,.038,TILE,48)
            disc(r,0,1.9,.315,1.592,.059,BRASS,48)
            disc(r,0,1.9,.37,1.485,.025,INK,48)
            disc(r,0,1.9,.39,1.415,.019,WHITE,48)
            for i in range(60):
                t=tau*i/60
                major=i%5==0
                length=.274 if major else .105
                strip(r,1.355*sin(t),1.9+1.355*cos(t),.421,-length*sin(t),
                      -length*cos(t),.102 if major else .039,INK,.028)
                if major:
                    disc(r,1.704*sin(t),1.9+1.704*cos(t),.314,.055,.039,BRASS,8)
            strip(r,.119,1.83,.444,-.82,.48,.139,INK,.027)
            strip(r,-.12,1.82,.469,1.03,.72,.098,INK,.026)
            disc(r,0,1.9,.43,.16,.07,BRASS,16)
            disc(r,0,.254,.32,.227,.057,NAVY,16)
            spark(r,-.01,.097,.38,.31,AMBER)


def lantern(r,x,top,z,w,h,style,light):
    profile=(
        ((0,.5),(.11,.82),(.32,1),(.68,1),(.89,.82),(1,.5)),
        ((0,.48),(.49,1),(.57,1),(1,.48)),
        ((0,.45),(.16,.84),(.5,1),(.84,.84),(1,.45)),
    )[style]
    y=top-h
    sides=(12,8,12)[style]
    form(r,"paper",x,z,[(y+h*t,w*f,w*f,0) for t,f in profile],light,sides)
    for t,f in profile[1:-1]:
        drum(r,"hoop",x,z,y+h*t-.014,y+h*t+.014,w*f+.008,NAVY,sides)
    for t in (y,top):
        drum(r,"cap",x,z,t-.033,t+.033,w*.67,NAVY,8)
    drum(r,"knot",x,z,y-.087,y-.028,.042,BRASS,6)
    drum(r,"tassel",x,z,y-.19,y-.081,.057,WOOD,6,.025)


@model((12,1.8,.6),5000,(.09,.08,1))
def lantern_garland(r):
    def height(x):
        return 1.064+25.8*(cosh(x/25.8)-1)
    wire(r,[(i*.247,height(i*.247),0) for i in range(-24,25)],.025,WOOD,6)
    for s in SIDES:
        box(r,"clasp",s*5.94,1.747,0,.12,.106,.12,BRASS,.018)
    colors=(AMBER,WHITE,VIOLET,GREEN,AMBER,WHITE,GREEN,VIOLET,AMBER)
    for i,m in enumerate(colors):
        x=(i-4)*1.31
        top=height(x)-(.117 if i%2 else .074)
        h=(.78,.45,.69,.46,.8,.66,.47,.71,.79)[i]
        drum(r,"tie",x,0,top,height(x)+.01,.021,BRASS,6)
        lantern(r,x,top,0,.292 if i==4 else (.282 if i in (1,3,6) else .231),h,(0,2,1,2,0,1,2,1,0)[i],m)
    for i in range(10):
        x=(i-4.5)*1.31
        if i in (1,3,6,8):
            prism(r,"pennant",[(u,height(u)) for u in (x-.218,x+.218)]+[(x+.04,height(x)-.412)],
                  "z",-.014,.014,FABRIC if i in (1,6) else CREAM)
            continue
        drum(r,"socket",x,0,height(x)-.083,height(x),.047,NAVY,6)
        drum(r,"bulb",x,0,height(x)-.185,height(x)-.076,.066,WHITE,8,.057)


@model((4.6,2.4,2.2),8000,(.72,.4,1))
def power_turbine(r):
    tint(RUST,"995326")
    slab(r,"skid",0,0,0,4.6,.18,2.125,.19,ALLOY)
    slab(r,"bed",0,.18,0,4.44,.15,2.04,.16,TILE)
    for a in (0,pi):
        with rotated(r,a):
            box(r,"warning",0,.169,1.068,3.98,.166,.061,INK)
            for i in range(17):
                x=-1.98+.229*i
                prism(r,"stripe",[(x,.087),(x+.114,.087),(x+.215,.25),(x+.101,.25)],
                      "z",1.09,1.1,BRASS)
    def shaft(x1,x2,radius,m,sides=24):
        rod(r,"rotor",(x1,1.27,0),(x2,1.27,0),radius,m,sides)
    shaft(-2.16,-1.92,.59,CREAM)
    shaft(-2.19,-2.14,.42,ALLOY)
    shaft(-2.03,.82,.699,AMBER)
    shaft(-1.86,-1.17,.77,TILE)
    for i in range(6):
        x=-1.84+.111*i
        shaft(x,x+.05,.826,CREAM)
    for x in (-1.985,-1.116,-.21,.69):
        shaft(x-.087,x+.087,.86,TILE)
        shaft(x-.04,x+.04,.892,BRASS if x<-.5 else CREAM)
        for s in SIDES:
            box(r,"foot",x,.487,s*.63,.29,.315,.489,ALLOY,.037)
            beam(r,"yoke",(x,.54,s*.73),(x,1.17,s*.824),.195,.191,TILE)
            box(r,"lug",x,1.21,s*.842,.258,.16,.193,CREAM,.021)
            drum(r,"stud",x,s*.862,1.27,1.336,.068,STEEL,6)
    for x in (-1.005,-.098):
        for j in range(7):
            u=x+.101*j
            shaft(u,u+.064,.722,RUST)
        for s in SIDES:
            box(r,"window_lip",x+.335,1.27+.389*s,0,.807,.099,1.43,BRASS,.025)
            box(r,"cowl",x+.335,1.27+.538*s,0,.783,.293,1.332,TILE,.085)
            box(r,"shell",x+.335,1.27+.711*s,0,.784,.185,.935,CREAM,.055)
    shaft(.74,.97,.635,CREAM)
    shaft(.93,2.221,.219,STEEL)
    for x in (1,1.26):
        shaft(x,x+.105,.361,BRASS)
    shaft(1.115,1.248,.296,DARK)
    hollow(r,"flywheel",(1.538,1.27,0),(2.024,1.27,0),.81,.165,ALLOY,28)
    hollow(r,"rim",(2.02,1.27,0),(2.066,1.27,0),.78,.086,BRASS,28)
    for i in range(8):
        t=i*tau/8
        beam(r,"spoke",(1.885,1.27,0),(1.885,1.27+.71*sin(t),.71*cos(t)),
             .116,.24,STEEL,up=(1,0,0))
    shaft(1.54,2.106,.302,TILE)
    shaft(2.205,2.253,.138,BRASS,8)
    arc(r,"guard","x",1.818,.695,.947,.947,1.27,-15,195,.086,TILE,20)
    for x in (1.51,2.12):
        arc(r,"bead","x",x,.079,.965,.965,1.27,-15,195,.119,CREAM,20)
    for s in SIDES:
        box(r,"guard_stay",1.815,.688,.885*s,.478,.797,.123,CREAM,.029)
        for j in range(3):
            box(r,"vent",1.815,.56+j*.134,.949*s,.32,.053,.019,ALLOY)
    wire(r,[(-1.62,1.87,0),(-1.62,2.174,0),(-1.48,2.302,0),
            (.667,2.302,0),(.845,2.142,0),(.845,1.625,0)],.078,RUST,12)
    for x in (-1.33,-.77,.483):
        rod(r,"union",(x,2.302,0),(x+.085,2.302,0),.098,STEEL,10)
    for i,x in enumerate((-1.666,-1.302)):
        drum(r,"stem",x,.558,1.621,2.03,.047,BRASS,8)
        disc(r,x,2.04,.474,.177,.153,ALLOY,16)
        disc(r,x,2.04,.622,.151,.02,WHITE,16)
        for k in range(-2,3):
            strip(r,x+.13*sin(.68*k),2.04+.13*cos(.68*k),.644,
                  -.037*sin(.68*k),-.037*cos(.68*k),.021,DARK)
        strip(r,x,2.006,.655,.091*(-1)**i,.112,.021,INK if i else RUST,.019)
    for z,m in ((.873,RUST),(-.873,STEEL)):
        wire(r,[(-2.06,1.25,0),(-2.211,1.25,0),(-2.211,1.25,.78*z),
                (-2.093,1.25,z),(-1.778,1.25,z),(-1.644,1.116,z),
                (-1.644,.78,z),(-1.504,.646,z),(.235,.646,z),(.348,.535,z),
                (.348,.27,z)],.069,m,8)
    panel(r,"service",-.652,.63,.94,.653,.41,.138,.07,NAVY)
    spark(r,-.784,.47,1.011,.32,AMBER)
    for i in range(3):
        mark(r,-.518,.547+i*.085,1.012,.21,.038,GREEN if i==1 else STEEL)


def microphone(r,x,y,z):
    drum(r,"mic",x,z,y,y+.272,.073,STEEL,12)
    drum(r,"grille",x,z,y+.054,y+.252,.077,ALLOY,12)
    for i in range(4):
        drum(r,"fin",x,z,y+.067+i*.051,y+.083+i*.051,.082,CREAM,12)
    box(r,"spine",x,y+.131,z+.076,.033,.247,.021,BRASS)
    wire(r,[(x+dx,y+dy,z) for dx,dy in
            ((-.096,.142),(-.096,-.022),(-.068,-.054),(.068,-.054),
             (.096,-.022),(.096,.142))],.016,BRASS,6)


def record_deck(r,x,z):
    slab(r,"deck",x,.912,z,.79,.092,.669,.052,ALLOY)
    for y,radius,m in ((1.004,.289,STEEL),(1.028,.268,INK),(1.052,.085,BRASS),
                       (1.076,.016,STEEL)):
        drum(r,"platter",x-.042,z,y,y+.024,radius,m,24 if radius>.1 else 10)
    drum(r,"pivot",x+.294,z-.222,1.001,1.107,.046,BRASS,8)
    wire(r,[(x+.294,1.102,z-.222),(x+.27,1.102,z+.046),
            (x+.162,1.074,z+.127)],.015,STEEL,6)
    box(r,"stylus",x+.166,1.075,z+.123,.052,.04,.067,CREAM)
    box(r,"start",x-.324,1.015,z+.254,.074,.026,.067,GREEN)


@model((3.4,2.6,2.6),8000,(.17,.22,1))
def radio_booth(r):
    tint(FABRIC,"ad94dc")
    slab(r,"floor",0,0,0,3.4,.109,2.6,.115,ALLOY)
    for i in range(15):
        box(r,"floorboard",(i-7)*.207,.116,0,.2,.031,2.415,WOOD)
    slab(r,"canopy",0,2.103,0,3.4,.122,2.6,.116,TILE)
    slab(r,"drip",0,2.211,0,3.37,.058,2.575,.136,CREAM)
    box(r,"back",0,1.092,-1.177,3.12,2.028,.107,NAVY)
    for i in range(12):
        for j in range(4):
            x=(i-5.5)*.24
            y=1.147+j*.242
            for k in (-1,0,1):
                u=x+.078*k
                if (i+j)%2:
                    prism(r,"foam",[(u-.038,-1.13),(u,-1.003),(u+.038,-1.13)],
                          "y",y-.118,y+.118,FABRIC)
                else:
                    v=y+.078*k
                    prism(r,"foam",[(-1.13,v-.038),(-1.003,v),(-1.13,v+.038)],
                          "x",x-.118,x+.118,FABRIC)
    for s in SIDES:
        for z in (-1.145,1.145):
            box(r,"post",s*1.526,1.115,z,.169,2.102,.171,CREAM,.021)
            for y in (.202,1.032,2.012):
                box(r,"socket",s*1.526,y,z,.197,.173,.197,BRASS,.021)
        for j in range(6):
            y=.214+j*.138
            box(r,"siding",s*1.533,y,0,.114,.132,2.213,WOOD,.011)
            box(r,"backboard",0,y,-1.235,2.93,.132,.107,WOOD)
        box(r,"sill",s*1.533,1.019,0,.24,.093,2.304,TILE,.019)
        box(r,"sash",s*1.533,1.55,-.305,.084,1.051,.078,BRASS)
        box(r,"transom",s*1.533,1.882,0,.076,.064,2.186,BRASS)
        box(r,"brace",s*1.594,.559,-.305,.055,.867,.082,BRASS)
        box(r,"edge_light",s*1.526,1.54,1.236,.05,.768,.024,AMBER)
        for z in (-.876,.675):
            box(r,"tube",s*.735,2.069,z,1.177,.08,.096,WHITE,.017)
        box(r,"leg",s*1.093,.486,-.27,.214,.786,.668,TILE,.037)
        record_deck(r,s*.788,-.152)
        box(r,"monitor",s*.973,1.178,-.72,.413,.556,.321,NAVY,.032)
        for y,rad in ((1.089,.143),(1.333,.06)):
            disc(r,s*.973,y,-.566,rad,.041,STEEL,16)
            disc(r,s*.973,y,-.533,rad*.79,.036,INK,16)
            disc(r,s*.973,y,-.503,rad*.37,.026,BRASS)
    slab(r,"desk",0,.799,-.257,2.63,.113,1.245,.075,CREAM)
    box(r,"fascia",0,.779,.343,2.373,.149,.079,TILE,.022)
    box(r,"mixer",0,.969,-.113,.733,.115,.773,NAVY,.024)
    for j in range(8):
        x=(j-3.5)*.082
        box(r,"slot",x,1.029,.026,.019,.008,.364,STEEL)
        box(r,"slider",x,1.052,.024+.142*sin(3.71*j),.063,.045,.069,CREAM)
        for k,m in enumerate((AMBER,STEEL)):
            drum(r,"knob",x,-.232-.096*k,1.021,1.082,.031,m,8)
    for x in (-.175,.175):
        gauge(r,x,1.149,-.511,x*4,.318)
    box(r,"meters",0,1.057,-.597,.774,.304,.14,ALLOY,.026)
    for y in (1.39,1.449):
        wire(r,[(-1.32,.91,.08),(-1.32,y,.08),(-.846,y+.44,.081),
                (-.249,y+.183,.081)],.023,NAVY,6)
    for x,y in ((-1.32,1.418),(-.846,1.86),(-.249,1.599)):
        disc(r,x,y,.026,.057,.118,BRASS)
    microphone(r,-.249,1.312,.081)
    wire(r,[(-.25,1.285,.08),(-.366,1.37,.08),(-.406,1.63,.08),
            (-.85,1.79,.08),(-1.285,1.37,.08),(-1.304,.893,.08)],.013,INK)
    drum(r,"hook",1.147,.226,.91,1.512,.021,BRASS,6)
    rod(r,"peg",(1.147,1.494,.226),(1.24,1.494,.359),.027,BRASS,8)
    arc(r,"headphones","z",.31,.071,.165,.183,1.34,-10,190,.035,NAVY,12,1.147)
    for s in SIDES:
        rod(r,"pad",(1.147+s*.121,1.292,.31),(1.24+s*.201,1.292,.31),.107,INK,12)
        rod(r,"cup",(1.147+s*.181,1.292,.31),(1.24+s*.225,1.292,.31),.088,CREAM,12)
    wire(r,[(.985,1.226,.31),(.997,.767,.437),(.907,.601,.441),
            (.746,.636,.437),(.583,.893,.298)],.014,INK)
    panel(r,"on_air",0,2.402,1.101,1.867,.396,.316,.078,NAVY)
    panel(r,"diffuser",0,2.406,1.259,1.76,.304,.056,.043,AMBER)
    # „NA ŻYWO” z osobną kropką i okrągłym O zamiast wielokąta fontu.
    lettering(r,"NA ZYW",-.129,2.302,1.291,.297,INK)
    hollow(r,"round_o",(.604,2.405,1.287),(.604,2.405,1.292),.106,.025,INK,20)
    disc(r,-.107,2.538,1.288,.018,.009,INK,8)
    for i in range(5):
        h=.073+.122*abs(sin(i*1.41))
        for s in SIDES:
            box(r,"level",s*(.981+i*.088),2.156,1.291,.043,h,.018,AMBER)
    drum(r,"aerial",1.172,.25,2.24,2.6,.027,STEEL,8)
    drum(r,"base",1.172,.25,2.254,2.359,.098,NAVY,8)
    for j in range(3):
        rod(r,"dipole",(.822+j*.061,2.406+.081*j,.25),
            (1.522-j*.061,2.406+.081*j,.25),.016,STEEL,6)


def octagon(r,name,y,height,apothem,m):
    v=apothem*(2**.5-1)
    slab(r,name,0,y,0,2*apothem,height,2*apothem,apothem-v,m)


@model((3,3.6,3),8000,(.39,.275,1))
def server_core(r):
    for y,h,d,m in ((0,.084,1.5,ALLOY),(.084,.193,1.421,NAVY),(.277,.077,1.49,STEEL),
                    (.345,.11,1.014,TILE),(.45,2.96,.831,NAVY),(3.36,.145,.97,ALLOY),
                    (3.505,.069,.771,CREAM)):
        octagon(r,"core",y,h,d,m)
    for k in range(8):
        with rotated(r,k*pi/4):
            light=BLUE if k%2 else VIOLET
            for i in range(10):
                strip(r,-.581+.119*i,.082,1.437,.08,.2,.04,STEEL,.057)
            box(r,"channel",0,1.95,.858,.628,2.94,.106,ALLOY)
            for s in SIDES:
                box(r,"bus",s*.292,1.95,.931,.066,2.875,.079,light)
                box(r,"rail",s*.362,1.95,.889,.069,2.827,.07,STEEL)
                wire(r,[(s*.129,.928,.921),(s*.129,.85,1.281),
                        (s*.212,.672,1.389),(s*.328,.47,1.395),
                        (s*.462,.434,1.316),(s*.52,.323,1.26)],
                     .065,BRASS if s==1 else ALLOY,7)
                box(r,"terminal",s*.134,.927,.968,.228,.176,.161,CREAM)
            for i in range(6):
                y=1.192+.361*i
                box(r,"storage",0,y,.955,.452,.31,.136,CREAM if i%3 else STEEL)
                box(r,"slot",0,y+.021,1.026,.358,.103,.015,NAVY)
                for j in range(2):
                    mark(r,-.121+.073*j,y+.021,1.036,.05,.059,light if j else WHITE)
            box(r,"crown",0,3.298,.975,.551,.262,.248,CREAM,.041)
            box(r,"status",0,3.322,1.101,.309,.056,.021,light)
    for y in (.63,2.098,3.083):
        hollow(r,"band",(0,y-.106,0),(0,y+.106,0),1.249,.306,ALLOY,24)
        hollow(r,"light",(0,y-.042,0),(0,y+.042,0),1.277,.06,
               VIOLET if y>2.5 else BLUE,24)
        for k in range(8):
            with rotated(r,(k+.5)*pi/4):
                box(r,"clamp",0,y,1.197,.228,.287,.227,CREAM)
                box(r,"bolt",0,y,1.315,.096,.127,.039,BRASS)
    drum(r,"cover",0,0,3.574,3.587,.658,NAVY,16)
    for j in range(7):
        box(r,"grille",0,3.589,(j-3)*.131,1.024,.022,.055,STEEL)
    box(r,"neck",0,1.233,1.104,.616,.617,.292,ALLOY,.044)
    panel(r,"terminal",0,1.483,1.273,1.062,.65,.255,.094,CREAM)
    panel(r,"bezel",-.1,1.5,1.4,.694,.494,.048,.048,NAVY)
    for i in range(12):
        h=.063+.223*(.5+.5*cos(i*.83))
        mark(r,-.371+.05*i,1.341+h/2,1.428,.031,h,BLUE if i%4 else VIOLET)
    mark(r,-.099,1.675,1.428,.569,.024,WHITE)
    for i in range(3):
        disc(r,.356,1.354+i*.145,1.392,.046,.054,GREEN if i==2 else ALLOY,8)
    slab(r,"keyboard",0,1.083,1.276,1.084,.109,.448,.073,STEEL)
    for i in range(9):
        box(r,"key",-.372+i*.093,1.203,1.438,.067,.032,.066,NAVY if i!=7 else AMBER)


def produce(r,x,y,z):
    box(r,"tray",x,y+.068,z,.851,.136,.433,WOOD)
    for i in range(10):
        u=x+(i%4-1.5)*.198 if i<8 else x+(i-8.5)*.215
        v=y+(.192 if i<8 else .326)
        w=z+.096*(-1)**(i//4) if i<8 else z
        m=BRASS if i%3 else FABRIC
        form(r,"fruit",u,w,[(v+dy,rad,rad,0) for dy,rad in
             ((-.09,.05),(0,.105),(.081,.073))],m,7)
        rod(r,"leaf",(u,v+.061,w),(u+.048,v+.128,w),.031,TILE,4)


def goods(r,k):
    if k in (0,4):
        produce(r,-.123,.98,1.392)
        for j in range(3):
            drum(r,"tin",.458,1.46,.98+.161*j,1.132+.161*j,.103,STEEL,8)
            drum(r,"label",.458,1.46,1+.161*j,1.112+.161*j,.107,TILE if j==1 else CREAM,8)
    elif k in (1,5):
        panel(r,"radio",-.19,1.202,1.381,.694,.444,.316,.044,CREAM)
        disc(r,-.314,1.192,1.532,.16,.03,NAVY,16)
        for j in range(5):
            box(r,"speaker",-.314,1.079+j*.057,1.57,.304,.019,.02,BRASS)
        mark(r,.016,1.293,1.542,.198,.062,AMBER)
        disc(r,.017,1.145,1.538,.074,.059,TILE,10)
        rod(r,"antenna",(-.463,1.371,1.31),(-.26,1.864,1.31),.015,STEEL,6)
        for j in range(3):
            hollow(r,"cable",(.386,.98+.069*j,1.398),(.386,1.045+.069*j,1.398),
                   .191,.073,(NAVY,BRASS,ALLOY)[j],10)
        box(r,"tie",.386,1.085,1.552,.062,.214,.106,CREAM)
    elif k in (2,6):
        for j,m in enumerate((FABRIC,CREAM,TILE,BRASS)):
            slab(r,"cloth",-.233,.98+.076*j,1.405,.602,.074,.405,.057,m)
        for j in range(3):
            rod(r,"roll",(.189+j*.136,.984,1.31),(.133+j*.189,1.51+.067*j,1.31),
                .079,(CREAM,WOOD,FABRIC)[j],8)
    else:
        for i in range(3):
            x=(i-1)*.38
            y=1.255+.17*(i%2)
            drum(r,"lamp",x,1.428,.98,1.042,.125,BRASS,8)
            drum(r,"stem",x,1.428,1.032,y,.029,STEEL,6)
            drum(r,"shade",x,1.428,y-.015,y+.18,.176,WHITE if i==1 else AMBER,8,.092)
            drum(r,"knob",x,1.428,y+.167,y+.225,.034,NAVY,6)


@model((4.2,3.2,4.2),9000,(.49,.258,1))
def market_island(r):
    for y,h,d,m in ((0,.102,1.374,ALLOY),(.102,.696,1.331,TILE),
                    (.798,.084,1.598,WOOD),(.882,.098,1.69,CREAM),
                    (2.315,.096,1.646,WOOD),(2.943,.116,.46,TILE),
                    (3.059,.061,.502,BRASS)):
        octagon(r,"kiosk",y,h,d,m)
    drum(r,"finial",0,0,3.119,3.2,.292,CREAM,12,.213)
    for k in range(8):
        with rotated(r,k*pi/4):
            for i in range(3):
                half=.7*(2**.5-1)
                x=(i-1)*2*half
                m=TILE if (i+k)%2 else PAPER
                rings=[[(u*d,y,d) for u,y in
                        (((x-half)/2.1,h),((x+half)/2.1,h),
                         ((x+half)/2.1,h+.069),((x-half)/2.1,h+.069))]
                       for d,h in ((.402,2.952),(1.24,2.604),(2.1,2.396))]
                loft(r,"awning",rings,m)
                prism(r,"scallop",[(x+dx,y) for dx,y in
                      ((-.287,2.429),(-.287,2.248),(-.204,2.156),(0,2.113),
                       (.204,2.156),(.287,2.248),(.287,2.429))],"z",2.046,2.087,m)
            box(r,"upright",.461,1.696,1.117,.106,1.477,.11,BRASS)
            for s in SIDES:
                beam(r,"stay",(.458,2.052,1.116),(.457+s*.354,2.386,1.116),.068,.068,WOOD)
            for i in range(5):
                box(r,"board",(i-2)*.215,.457,1.34,.206,.612,.048,WOOD)
            if k%2==0:
                drum(r,"cord",.18,1.844,2.031,2.494,.017,NAVY,6)
                lantern(r,.18,2.041,1.844,.173,.293,2,(AMBER,WHITE,GREEN,AMBER)[k//2])
                for i in range(2 if k==0 else 1):
                    x=-.365+.682*i
                    box(r,"crate",x,.221,1.693,.64,.442,.565,TILE if i else RUST)
                    for j in range(4):
                        box(r,"lid",x,.453,1.48+.139*j,.64,.024,.13,WOOD)
                    for s in SIDES:
                        beam(r,"batten",(x+s*.326,.037,1.44),(x+s*.326,.408,1.944),.061,.049,BRASS,up=(1,0,0))
                    for j in range(3):
                        box(r,"slat",x,.091+j*.134,1.984,.65,.115,.04,WOOD)
                    for s in SIDES:
                        box(r,"strap",x+s*.248,.225,1.996,.058,.45,.048,CREAM)
            box(r,"moulding",0,.66,1.375,1.101,.061,.075,BRASS)
            box(r,"frieze",0,.558,1.374,1.1,.142,.065,TILE)
            for i in range(-1,2):
                strip(r,i*.297-.047,.534,1.414,.047,.049,.025,CREAM)
                strip(r,i*.297,.583,1.414,.047,-.049,.025,CREAM)
            goods(r,k)
            box(r,"price",.143,.808,1.7,.405,.229,.056,NAVY)
            lettering(r,("12","85","20","37")[k%4],.143,.746,1.733,.185,PAPER)


def piano(r):
    panel(r,"case",-.279,.981,-.566,1.803,1.345,.489,.071,RUST)
    panel(r,"soundboard",-.279,.653,-.305,1.616,.557,.068,.035,WOOD)
    panel(r,"fallboard",-.279,1.373,-.288,1.719,.453,.124,.048,WOOD)
    for x in (-.858,-.279,.3):
        panel(r,"inlay",x,1.381,-.219,.504,.32,.034,.033,BRASS)
        panel(r,"veneer",x,1.381,-.197,.456,.271,.027,.028,RUST)
    for y in (1.147,1.624):
        box(r,"moulding",-.279,y,-.374,1.887,.078,.561,BRASS,.021)
    slab(r,"lid",-.279,1.659,-.411,1.929,.055,.662,.043,WOOD)
    slab(r,"keybed",-.279,.919,-.136,1.844,.105,.601,.038,WOOD)
    for s in SIDES:
        x=-.279+s*.857
        box(r,"cheek",x,1.056,-.071,.11,.156,.495,RUST,.024)
        form(r,"leg",x,.055,[(y,radius,radius,0) for y,radius in
             ((.304,.086),(.437,.073),(.49,.042),(.731,.057),(.82,.09),(.931,.082))],WOOD)
        for y in (.387,.81):
            drum(r,"ferrule",x,.055,y,y+.047,.095,BRASS,10)
        box(r,"foot",x,.357,-.093,.182,.102,.573,RUST,.022)
    for i in range(28):
        x=-.279+(i-13.5)*.056
        box(r,"ivory",x,1.053,-.013,.053,.058,.322,PAPER)
        if i%7 not in (2,6):
            box(r,"ebony",x+.028,1.106,-.047,.031,.061,.16,INK)
    for i in (-1,0,1):
        box(r,"pedal",-.279+i*.107,.362,-.157,.068,.058,.272,BRASS,.015)
    spark(r,-.289,1.274,-.179,.227,BRASS)
    drum(r,"base",-.304,.595,.302,.383,.248,BRASS,16,.174)
    drum(r,"post",-.304,.595,.383,.718,.066,RUST,10)
    drum(r,"seat",-.304,.595,.682,.739,.265,WOOD,16)
    drum(r,"velvet",-.304,.595,.739,.827,.257,TILE,16,.225)


def stage_speaker(r,x):
    box(r,"cabinet",x,.851,-.258,.633,1.1,.65,NAVY,.045)
    panel(r,"baffle",x,.851,.079,.554,1.006,.068,.039,ALLOY)
    for y,rad in ((.712,.237),(1.182,.123)):
        disc(r,x,y,.109,rad,.056,INK,20)
        rod(r,"cone",(x,y,.158),(x,y,.196),rad*.826,STEEL,20,rad*.463)
        disc(r,x,y,.187,rad*.437,.044,NAVY,16)
        hollow(r,"rim",(x,y,.158),(x,y,.19),rad,.021,BRASS,20)
    box(r,"port",x,.435,.115,.363,.049,.023,INK)
    for side in SIDES:
        box(r,"handle",x+.316*side,.94,-.249,.029,.212,.232,STEEL,.013)


@model((4,2.6,2.2),8000,(.224,.28,1))
def bar_stage(r):
    tint(FABRIC,"7241a4")
    slab(r,"stage",0,0,0,4,.238,2.078,.171,TILE)
    slab(r,"lip",0,.238,0,4,.049,2.2,.179,BRASS)
    for i in range(18):
        x=(i-8.5)*.202
        box(r,"plank",x,.287,.004,.197,.026,2.14,WOOD)
        disc(r,x,.133,1.034,.073,.036,BRASS,8)
        disc(r,x,.133,1.069,.055,.031,WHITE if i%3 else AMBER,8)
    arc(r,"arch","z",-.98,.221,1.968,.714,1.886,0,180,.121,BRASS,32)
    arc(r,"strip","z",-.864,.028,1.921,.662,1.886,0,180,.034,VIOLET,32)
    rows=[]
    for i in range(61):
        x=(i-30)*.062
        h=1.87+.618*(1-(x/1.886)**2)**.5
        z=-1.034+.058*sin(i*pi/2)
        rows.append([(x,.291,z),(x,h,z),(x,h,z+.05),(x,.291,z+.05)])
    loft(r,"pleats",rows,FABRIC)
    for s in SIDES:
        box(r,"post",s*1.901,1.114,-.98,.134,1.658,.222,BRASS,.024)
        rows=[]
        for i in range(19):
            u=i/18
            z=-.81+.083*sin(3*pi*2*u)
            row=[(s*(1.9-width*u),y,z+dz) for width,y,dz in
                 ((.562,.302,0),(.32,1.238,.066),(.28,1.389,.093),
                  (.736,2.014,.08),(.821,2.067+.341*u,.05))]
            rows.append(row+[(x,y,w-.046) for x,y,w in reversed(row)])
        loft(r,"swag",rows,FABRIC)
        panel(r,"tieback",1.769*s,1.368,-.736,.418,.109,.281,.03,BRASS)
        stage_speaker(r,s*1.56)
    disc(r,0,2.074,-.948,.361,.134,BRASS,32)
    disc(r,0,2.074,-.816,.325,.043,NAVY,32)
    spark(r,-.022,1.794,-.769,.568,AMBER)
    for s in SIDES:
        for i in range(3):
            strip(r,.315*s,2.013+i*.079,-.84,s*(.555+.236*(2-i)),0,.037,AMBER,.071)
    piano(r)
    drum(r,"stand",.906,.552,.3,.361,.193,NAVY,16,.163)
    drum(r,"pole",.906,.552,.352,1.652,.024,STEEL,8)
    for y in (.365,1.193,1.613):
        drum(r,"collar",.906,.552,y,y+.076,.042,BRASS,8)
    microphone(r,.906,1.706,.552)
    wire(r,[(.908,1.65,.55),(1.074,1.446,.56),(1.032,1.215,.543),
            (.923,.994,.493),(.887,.48,.493),(.997,.329,.396),
            (1.346,.329,.347),(1.649,.329,.468),(1.802,.329,.32),(1.719,.329,-.17)],
         .015,INK,6)


@model((3.6,1.5,1.4),4500,(.33,.768,1))
def rowboat(r):
    # Wręgi od pawęży do dziobu. Każda klepka ma sfazowaną górną krawędź.
    frames=[(-1.732,.371,.12),(-1.482,.518,.064),(-.895,.634,.019),
            (-.243,.683,0),(.386,.664,.006),(.97,.538,.062),
            (1.428,.317,.153),(1.77,.046,.265)]
    for s in SIDES:
        for i in range(5):
            rows=[]
            for x,w,rise in frames:
                y=.022+.139*i+rise
                z=w*(.49+i*.102)
                rows.append([(x,h,s*v) for h,v in
                             ((y,z-min(.052,w*.42)),(y,z),(y+.122,z+w*.102),
                              (y+.139,z+w*.081),(y+.139,z+w*.102-min(.069,w*.42)))])
            loft(r,"strake",rows,
                 (RUST,WOOD,WOOD,WOOD,CREAM)[i],
                 face_mat=lambda k,j: RUST if j==2 else None)
        wire(r,[(x,.73+h,s*(w-.016)) for x,w,h in frames],.033,TILE,8)
        box(r,"rowlock",-.243,.74,s*.643,.159,.119,.114,BRASS,.021)
        drum(r,"pin",-.243,s*.635,.764,.86,.036,STEEL,8)
        for x,w,h in frames[1:-1]:
            beam(r,"rib",(x,.115+h,s*(w*.56-.058)),(x,.721+h,s*(w-.071)),.054,.049,RUST,
                 up=(1,0,0))
    loft(r,"sole",[[(x,h+dy,w*f) for dy,f in
         ((0,-.467),(0,.467),(.109,.514),(.109,-.514))] for x,w,h in frames],RUST)
    for i in range(-2,3):
        box(r,"floorboard",-.163,.137,i*.091,2.238,.055,.098,WOOD)
    prism(r,"transom",[(-.196,.158),(.196,.158),(.378,.858),(-.378,.858)],"x",
          -1.764,-1.691,WOOD)
    box(r,"cap",-1.726,.852,0,.148,.063,.758,TILE,.02)
    for x,w,y in ((-1.228,.861,.612),(-.293,1.065,.559),(.837,.838,.639)):
        for s in SIDES:
            box(r,"seat",x+.09*s,y,0,.172,.074,w,WOOD,.012)
            box(r,"knee",x,y-.071,s*(w*.5-.071),.263,.087,.067,BRASS)
            drum(r,"stud",x+.091*s,w*.5-.073,y+.031,y+.047,.024,BRASS,6)
            drum(r,"stud",x+.091*s,-w*.5+.073,y+.031,y+.047,.024,BRASS,6)
    box(r,"rack",-1.274,.671,-.338,.119,.05,.291,TILE)
    # Pasy są częścią siatki koła ratunkowego.
    rings=[]
    for i in range(33):
        a=tau*i/32
        rings.append([(-.96+(.246+.067*cos(tau*j/8))*cos(a),
                       .689+(.246+.067*cos(tau*j/8))*sin(a),
                       .626+.067*sin(tau*j/8)) for j in range(8)])
    loft(r,"lifebuoy",rings,CREAM,close=False,
         face_mat=lambda k,j: AMBER if (k+2)%8<4 else CREAM)
    for x in (-1.133,-.79):
        wire(r,[(x,.664,.475),(x,.978,.503),(x,.922,.614)],.019,BRASS,5)
    for i in range(2):
        z=-.444+i*.212
        box(r,"cradle",-1.274,.736,z,.103,.182,.084,BRASS,.014)
        box(r,"chock",.835,.688,z+.154,.091,.045,.112,TILE)
        rod(r,"oar",(-1.06,.898-i*.044,z+.033),(1.017,.687+i*.026,z+.156),.034,CREAM,8)
        rod(r,"leather",(-.536,.844-i*.028,z+.061),(-.331,.823-i*.026,z+.074),
            .049,RUST,8)
        prism(r,"blade",[(-1.605,.795-i*.057),(-1.509,.779-i*.057),
              (-1.011,.841-i*.057),(-.887,.887-i*.057),(-1.073,.966-i*.057),
              (-1.559,1.072-i*.057),(-1.628,1.039-i*.057)],"z",z-.047,z+.047,TILE)
        for x in (-1.516,-1.426):
            box(r,"paint",x,.921-i*.057,z,.043,.244,.099,BRASS)
        box(r,"grip",1.01,.689+i*.026,z+.155,.174,.083,.086,WOOD,.02)
    slab(r,"chest",.318,.165,.118,.584,.346,.443,.042,TILE)
    slab(r,"lid",.318,.506,.118,.613,.091,.457,.056,BRASS)
    wire(r,[(.157,.587,.118),(.157,.712,.118),(.479,.712,.118),
            (.479,.587,.118)],.024,NAVY,6)
    for x in (.141,.496):
        box(r,"latch",x,.481,.351,.078,.152,.036,STEEL)
    wire(r,[(.857+(.071+i*.0022)*cos(i*tau/15),.701+i*.00042,
             .171+(.071+i*.0022)*sin(i*tau/15)) for i in range(46)]+
         [(1.126,.608,.23),(1.298,.335,.106),(1.24,.26,0)],.022,CREAM,6)
    drum(r,"post",1.712,0,.325,1.122,.088,WOOD,8)
    for y in (.924,1.091):
        drum(r,"band",1.712,0,y,y+.044,.088,BRASS,8)
    rod(r,"bracket",(1.712,1.072,0),(1.458,1.072,0),.046,NAVY,8)
    for y,h,rad,m in ((1.046,.076,.166,TILE),(1.122,.24,.124,AMBER),
                     (1.362,.045,.168,BRASS),(1.407,.093,.092,TILE)):
        drum(r,"lantern",1.451,0,y,y+h,rad,m,12)
    for i in range(4):
        drum(r,"cage",1.451+.129*cos(i*pi/2),.129*sin(i*pi/2),
             1.108,1.38,.016,NAVY,6)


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
    print(f"[hero] {name} {triangles}/{budget} {[(round(a,5),round(b,5)) for a,b in bounds]}",flush=True)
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
