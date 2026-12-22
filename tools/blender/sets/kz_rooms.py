"""Wnętrza Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_rooms.py -- [--only kz_turbine]
"""
import random
import sys
from math import cos, sin, pi, tau, sqrt
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge,
    pull, loft, spark, fan, arc, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE,
    VIOLET, RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_rooms"
model = H.model


def loop(r,x,y,z,rx,ry,rad,m,n=16,sides=5):
    wire(r,[(x+rx*cos(tau*i/n),y+ry*sin(tau*i/n),z) for i in range(n+1)],rad,m,sides)


def paint(r,x,y,z,points,m):
    prism(r,"paint",[(x+a,y+b) for a,b in points],"z",z-.005,z+.005,m)


def patch(r,x,y,s,w,h,m):
    panel(r,"patch",x,y,s*1.14,w,h,.042,.044,m)
    for k in SIDES:
        for j in SIDES:
            box(r,"rivet",x+k*(w/2-.063),y+j*(h/2-.063),s*1.165,.034,.034,.019,STEEL)


def cargo(r,m,trim,seed):
    rng = random.Random(seed)
    # Płaskie powierzchnie nośne. Trapezowy profil przetłoczeń ma własne ścianki boczne.
    box(r,"floor",0,.075,0,6.014,.15,2.4,trim)
    box(r,"roof",0,2.527,0,6.01,.112,2.396,m)
    box(r,"liner",-.042,1.304,0,5.742,2.352,2.146,m)
    for s in SIDES:
        for i in range(21):
            x = (i-10)*.27
            prism(r,"flute",[(x+a,s*b) for a,b in
                  ((-.124,1.067),(-.074,1.125),(.074,1.125),(.124,1.067))],
                  "y",.143,2.477,m,{2:trim} if i in (0,1,18,20) else {})
        for y in (.11,2.49):
            box(r,"rail",0,y,1.164*s,5.79,.179,.104,trim)
            box(r,"lip",0,y+.045,s*1.197,5.7,.023,.042,m)
            for i in range(4):
                box(r,"stud",-2.63+i*1.40,y-.035,1.213*s,.038,.038,.014,STEEL)
        for k in SIDES:
            x = k*2.923
            box(r,"post",x,1.29,1.106*s,.191,2.34,.2,trim)
            box(r,"crease",x+.051*k,1.28,1.205*s,.036,2.31,.021,m)
            for y in (.096,2.495):
                slab(r,"casting",x,y-.096,1.106*s,.214,.192,.228,.027,ALLOY)
                box(r,"eye",x,y,1.211*s,.097,.068,.018,INK)
                box(r,"socket",k*3.026,y,s*1.106,.013,.067,.091,INK)
        for i in range(7):
            x = rng.choice((-10,-9,-8,-7,7,8,9,10))*.27+rng.uniform(-.031,.031)
            y = rng.choice((2.407,.37,.295))
            h = rng.uniform(.094,.448) if y>1 else .126
            paint(r,x,y,1.128*s,[(-.031,.04),(.028,.062),(.017,-h*.43),
                  (.003,-h),(-.006,-h*.28),(-.038,-.07)],RUST)
        for x in (-2.45,2.05):
            for i in range(5):
                strip(r,x+.124*i,.072,1.216*s,.068,.074,.061,CREAM,.008)
    # Krótsza ściana i wrota z czterema ryglami.
    for j in range(7):
        box(r,"end_rib",-2.948,1.291,(j-3)*.286,.084,2.29,.155,m)
    box(r,"seal",2.844,1.3,0,.108,2.36,2.08,INK)
    for s in SIDES:
        box(r,"leaf",2.89,1.305,.505*s,.078,2.25,.975,m)
        for y in (.382,.787,1.38,1.822,2.21):
            box(r,"stamp",2.927,y,.501*s,.037,.164,.858,trim)
        for y in (.314,1.28,2.268):
            box(r,"hinge",2.949,y,.966*s,.057,.091,.26,STEEL)
            drum(r,"pin",2.973,s*.986,y-.089,y+.089,.038,ALLOY,6)
        for z in (.176*s,.783*s):
            drum(r,"lock",2.961,z,.133,2.504,.024,STEEL,8)
            for y in (.18,1.15,2.436):
                box(r,"saddle",2.959,y,z,.095,.105,.094,ALLOY)
            box(r,"latch",2.991,.967,z,.061,.103,.119,BRASS)
            rod(r,"lever",(3.006,.967,z),(3.006,.892,z+.256*s if abs(z)<.5 else z-.244*s),.022,STEEL)
    # Przewody biegną od rozdzielnicy do przepustu w górnej belce.
    patch(r,-2.416,1.254,1,.624,.767,trim)
    panel(r,"fuse_box",-2.416,1.267,1.171,.482,.552,.056,.032,ALLOY)
    panel(r,"lid",-2.416,1.267,1.199,.415,.48,.014,.026,INK)
    spark(r,-2.432,1.129,1.209,.29,BRASS)
    for i in range(3):
        x = -2.556+i*.107
        wire(r,[(x,1.53,1.172),(x,1.71+i*.045,1.17),(-2.51+i*.086,1.875,1.17),
                (-2.18+i*.052,2.09-i*.041,1.166),(-2.06+i*.052,2.21,1.165),
                (-2.06+i*.052,2.417,1.165)],.019,INK if i!=1 else RUST,6)
    box(r,"clip",-2.469,1.696,1.148,.418,.054,.12,STEEL)
    box(r,"clip",-2.01,2.29,1.157,.25,.06,.098,ALLOY)
    for x,s in ((-2.315,1),(2.337,-1)):
        patch(r,x,.582,s,.809,.41,ALLOY)
        for j in range(4):
            box(r,"louver",x,.48+.066*j,s*1.171,.557,.039,.037,INK)
    patch(r,-2.218,1.785,-1,.904,.754,ALLOY)
    for j in range(4):
        strip(r,-2.52+j*.132,1.56,-1.164,.211,.428,.067,BRASS)
    for x,y in ((1.24,2.15),(-1.28,.725)):
        patch(r,x,y,-1,.451,.306,RUST if y<1 else trim)


def arrow(r,x,y,z,k,m):
    paint(r,x,y,z,[(a*k,b*k) for a,b in ((-.53,-.08),(.08,-.08),(.08,-.29),
          (.58,0),(.08,.29),(.08,.08),(-.53,.08))],m)


@model((.62,.21,1),5000)
def container_navy(r):
    cargo(r,NAVY,DARK,37)
    patch(r,2.297,1.801,1,1.004,.833,ALLOY)
    for x in (2.01,2.326):
        paint(r,x,1.844,1.164,[(0,-.196),(.126,-.196),(.312,0),(.126,.196),
              (0,.196),(.175,0)],PAPER)
    for i in range(3):
        strip(r,1.862+i*.27,.355,1.126,.028,.247-.074*i,.022,RUST)
    for i in range(5):
        box(r,"code",1.94+i*.103,1.523,1.164,.045,.066,.011,INK)
    patch(r,2.531,.761,1,.507,.349,RUST)
    for j in range(3):
        strip(r,2.36+j*.09,.728,1.163,.118,.089,.022,CREAM)
    patch(r,.114,1.53,-1,1.092,1.361,NAVY)
    spark(r,.11,.982,-1.166,1.097,CREAM)


@model((-.64,.2,1),5000)
def container_ochre(r):
    cargo(r,BRASS,RUST,64)
    patch(r,2.243,1.42,1,1.125,1.504,WOOD)
    for s in SIDES:
        for i in range(9):
            strip(r,2.243+s*.554,.731+.156*i,1.164,.018,.116,.039,STEEL)
        for i in range(7):
            strip(r,1.736+i*.15,1.415+s*.747,1.164,.098,.013,.042,ALLOY)
    arrow(r,2.226,1.65,1.166,.89,PAPER)
    for i in range(6):
        strip(r,1.816+i*.145,.859,1.165,.134,.318,.08,INK)
    for s in SIDES:
        for y in (.34,1.28,2.27):
            box(r,"bracket",-2.97,y,.322*s,.1,.065,.09,ALLOY)
        drum(r,"stile",-3.003,.322*s,.21,2.398,.026,STEEL,6)
    for j in range(8):
        rod(r,"rung",(-3.006,.298+j*.291,-.324),(-3.006,.298+j*.291,.324),.023,DARK,5)
    box(r,"rack",.229,1.923,-1.135,2.728,.117,.052,RUST)
    for j in range(6):
        x = -.922+.452*j
        wire(r,[(x,1.946,-1.149),(x,1.816,-1.162),(x,1.79,-1.198),
                (x,1.85,-1.204)],.014,STEEL)
    loop(r,.434,1.393,-1.179,.339,.427,.036,RUBBER,18,5)
    box(r,"valve",.434,.998,-1.168,.034,.138,.027,STEEL)

@model((.55,.18,1),5000)
def container_graphite(r):
    cargo(r,DARK,INK,16)
    patch(r,2.284,1.916,1,.97,.904,ALLOY)
    disc(r,2.284,1.916,1.148,.375,.019,STEEL,20)
    fan(r,2.284,1.916,1.168,.337,6)
    for i in (-2,-1,1,2):
        box(r,"guard",2.284+.119*i,1.916,1.209,.027,.701,.018,ALLOY)
        for k in SIDES:
            box(r,"tab",2.284+.119*i,1.916+k*.35,1.184,.032,.036,.059,ALLOY)
    patch(r,2.246,.822,1,1.097,.947,ALLOY)
    for i in range(3):
        x = 1.779+.309*i
        paint(r,x,1.192-.077*(i%2),1.165,[(0,0),(.288,0),(.288,-.648),
              (.219,-.508),(.197,-.579),(.145,-.452),(.044,-.588),(0,-.496)],PAPER)
        for j in range(2):
            box(r,"legend",x+.104,1.058-j*.048-.077*(i%2),1.173,.124,.021,.01,NAVY)
    for a,b,c,d in ((1.821,.826,.208,.056),(2.029,.882,.233,-.093),
                    (2.262,.789,.232,.146),(2.494,.935,.142,0),(2.262,.789,.022,.148)):
        strip(r,a,b,1.174,c,d,.041,TILE)
    for x,y in ((1.86,.836),(2.262,.789),(2.517,.935)):
        disc(r,x,y,1.176,.041,.012,BRASS,8)
    rod(r,"gutter",(-2.828,2.329,-1.167),(2.833,2.29,-1.167),.052,STEEL,8)
    wire(r,[(2.732,2.29,-1.163),(2.732,2.13,-1.163),(2.805,1.993,-1.166),
            (2.805,.398,-1.166),(2.75,.191,-1.172)],.039,ALLOY,8)
    for x in (-2.391,-1.2,.41,1.96,2.731):
        box(r,"clamp",x,2.31-x*.007,-1.146,.053,.13,.147,RUST)
    for z in (-.185,.764):
        wire(r,[(3,.963,z),(3.016,.873,z+.055),(3.011,.776,z),(3,.944,z-.03)],.009,INK)
        rod(r,"seal",(2.986,.787,z),(3.024,.787,z),.061,BRASS,8)
    patch(r,.4,1.339,-1,1.699,1.593,ALLOY)
    for i in range(5):
        box(r,"inset",-.154+i*.277,1.339,-1.167,.151,1.311,.018,DARK)


@model((.4,.15,1),5000)
def container_olive(r):
    cargo(r,TILE,FABRIC,23)
    # Nierówny zwój, przeszyty na skos i ściągnięty pasami.
    xs = [-1.6+i*.26 for i in range(17)]
    loft(r,"net",[[ (x,2.322+(.069+.015*cos(i*3)) * cos(j*tau/8),
           1.151+.062*sin(j*tau/8)) for j in range(8)] for i,x in enumerate(xs)],FABRIC,
           face_mat=lambda i,j: TILE if (i+j)%4==0 else None)
    for i,x in enumerate(xs[:-1]):
        if i%4==0:
            box(r,"webbing",x+.061,2.326,1.154,.074,.185,.132,INK)
        else:
            strip(r,x,2.27,1.206,.21,.103,.015,TILE,.024)
            strip(r,x+.09,2.375,1.199,.178,-.104,.017,WOOD,.025)
    box(r,"webbing",2.518,2.326,1.154,.074,.185,.132,INK)
    patch(r,2.225,1.596,1,1.046,1.12,TILE)
    # Kot z zawiniętym ogonem.
    paint(r,2.214,1.561,1.164,[(-.27,-.354),(-.203,-.189),(-.187,.024),
          (-.298,.162),(-.298,.397),(-.144,.282),(.035,.282),(.207,.395),(.21,.17),
          (.099,.039),(.134,-.102),(.224,-.238),(.211,-.354)],INK)
    for s in SIDES:
        strip(r,2.167+s*.051,1.732,1.174,.08*s,.026,.033,PAPER)
        strip(r,2.176+s*.07,1.613,1.172,.191*s,-.049,.016,CREAM)
    wire(r,[(2.367,1.233,1.165),(2.527,1.303,1.165),(2.573,1.464,1.165),
            (2.52,1.521,1.165),(2.46,1.499,1.165)],.036,INK)
    patch(r,2.331,.61,1,.848,.567,INK)
    for j,row in enumerate(("1110111","0010101","0100111","0100001","0100111")):
        for i,b in enumerate(row):
            if b=="1":
                disc(r,2.064+i*.089,.786-j*.087,1.158,.032,.016,CREAM,5)
    patch(r,.447,1.06,-1,1.337,.689,RUST)
    panel(r,"toolbox",.448,1.07,-1.175,1.208,.569,.068,.04,TILE)
    box(r,"lid",.448,1.288,-1.199,1.222,.15,.035,ALLOY)
    for x in (.067,.821):
        box(r,"hasp",x,1.184,-1.206,.09,.19,.028,BRASS)
    box(r,"handle",.447,.977,-1.206,.34,.067,.027,INK)

def jar(r,x,y,z,m,lid):
    form(r,"jar",x,z,[(y+h,a,a,0) for h,a in ((0,.058),(.016,.067),(.139,.067),
         (.155,.054),(.179,.053))],m,10)
    drum(r,"lid",x,z,y+.167,y+.193,.061,lid,10)
    strip(r,x-.031,y+.055,z+.059,.002,.071,.01,PAPER)


@model((.54,.41,1),1300)
def crate_seat(r):
    box(r,"base",0,.028,0,.574,.056,.572,WOOD)
    jar(r,.098,.056,.149,TILE,BRASS)
    drum(r,"label",.098,.149,.112,.171,.069,CREAM,10)
    for s in SIDES:
        for i in range(3):
            y = .076+.114*i
            box(r,"slat",0,y,.27*s,.577,.063,.034,WOOD if i!=1 else RUST)
            box(r,"slat",.27*s,y,0,.034,.064,.502,WOOD)
        for k in SIDES:
            box(r,"post",.227*k,.194,.227*s,.055,.331,.056,RUST)
            prism(r,"angle",[(k*u,s*v) for u,v in ((.198,.28),(.28,.28),(.28,.198),
                  (.3,.198),(.3,.3),(.198,.3))],"y",.013,.355,ALLOY)
            for y in (.072,.302):
                box(r,"nail",.239*k,y,.298*s,.023,.024,.012,STEEL)
                box(r,"nail",.298*k,y,.239*s,.012,.024,.023,STEEL)
    box(r,"seat",0,.35,0,.574,.034,.577,WOOD)
    for s,m in ((-1,FABRIC),(1,NAVY)):
        rings = []
        for y,w,d in ((.366,.247,.221),(.392,.281,.26),(.439,.278,.261),(.48,.239,.21)):
            rings.append([(.06+s*u*(w-.06*s),y,v*d) for u,v in
                         ((0,-1),(.8,-1),(1,-.77),(1,.81),(.81,1),(0,1))])
        loft(r,"pad",rings,m)
    for i in range(10):
        chunk(r,"stitch",(.06,.48,-.186+.042*i),(.038,.007,.009),(0,16,0),CREAM)
    for s in SIDES:
        x = .182*s
        wire(r,[(x,.296,-.244),(x,.259,-.253),(x,.254,-.282),(x,.275,-.292),(x,.358,-.286),(x,.446,-.25),
                (x,.479,-.211),(x,.479,.203),(x,.444,.256),(x,.365,.288),
                (x,.272,.292),(x,.254,.282),(x,.259,.251),(x,.298,.246)],.008,CREAM,5)
    wire(r,[(.182,.341,.29),(.126,.368,.289),(.119,.332,.29),
            (.178,.347,.289),(.14,.269,.291)],.006,BRASS,5)


@model((.39,.18,1),5000)
def vending(r):
    slab(r,"plinth",0,0,-.041,.924,.117,.679,.035,INK)
    slab(r,"cabinet",0,.095,-.103,1,1.855,.594,.041,TILE)
    panel(r,"well",-.104,1.245,.19,.686,1.175,.038,.053,INK)
    for x,w in ((-.457,.086),(.362,.276)):
        box(r,"stile",x,1.207,.235,w,1.273,.193,CREAM,.013)
    box(r,"header",0,1.882,.218,.988,.129,.229,CREAM,.019)
    box(r,"tube",-.095,1.81,.271,.634,.035,.065,VIOLET)
    for y in (1.239,1.521):
        box(r,"shelf",-.095,y,.263,.645,.032,.17,ALLOY)
        box(r,"edge",-.095,y,.344,.631,.015,.013,VIOLET)
        for i in range(4):
            box(r,"ticket",-.331+i*.148,y+.014,.353,.068,.024,.012,PAPER)
    for i in range(3):
        x = -.334+.142*i
        drum(r,"tin",x,.274,1.537,1.718,.061,STEEL,12)
        drum(r,"wrap",x,.274,1.562,1.697,.064,(BRASS,TILE,RUST)[i],12)
        disc(r,x,1.632,.332,.036,.014,CREAM,8)
        strip(r,x-.022,1.619,.348,.044,.024,.015,INK)
    box(r,"cell",.098,1.633,.273,.142,.192,.125,NAVY,.013)
    box(r,"cap",.098,1.714,.273,.147,.036,.132,BRASS)
    for x in (.064,.132):
        drum(r,"pole",x,.27,1.73,1.752,.018,STEEL,8)
    spark(r,.093,1.562,.339,.117,PAPER)
    for x in (-.332,-.174):
        jar(r,x,1.255,.27,NAVY,BRASS)
        for j in range(5):
            u,v = x+(j%2-.5)*.043,1.28+.022*j
            chunk(r,"screw",(u,v,.334),(.04,.009,.012),(0,0,26*(-1)**j),STEEL)
            box(r,"head",u-.019,v-.008*(-1)**j,.334,.009,.02,.014,ALLOY)
    for i,m in enumerate((FABRIC,CREAM)):
        x = -.069+i*.139
        paint(r,x,1.255,.326,[(0,.2),(.082,.2),(.082,.093),(.114,.047),(.134,.047),
              (.134,0),(.061,0),(0,.045)],m)
        box(r,"cuff",x+.041,1.449,.301,.095,.044,.092,TILE)
        box(r,"fold",x+.036,1.347,.293,.074,.184,.073,m)
    # Płyta z odzysku, zawiasy na zewnątrz.
    panel(r,"plywood",-.094,.937,.307,.653,.573,.065,.016,WOOD)
    for j in range(7):
        x = -.385+.087*j
        box(r,"grain",x,1.184,.341,.036,.008,.01,RUST)
    panel(r,"frame",-.088,.864,.341,.531,.245,.031,.024,INK)
    panel(r,"hatch",-.088,.866,.361,.475,.187,.024,.016,BRASS)
    pull(r,-.089,.813,.369,.197,.016)
    for s in SIDES:
        x = -.085+s*.161
        box(r,"hinge",x,.969,.363,.072,.076,.034,ALLOY)
        rod(r,"pin",(x-.048,.971,.377),(x+.048,.971,.377),.014,STEEL)
        strip(r,-.085+s*.064,1.129,.344,.015*s,.056,.022,INK)
        strip(r,-.085+s*.064,1.049,.344,.06*s,.052,.022,INK)
    strip(r,-.153,1.049,.345,.136,0,.021,INK)
    bolts(r,-.094,.937,.337,.285,.246,.013)
    panel(r,"keypad",.36,1.357,.33,.213,.821,.037,.026,DARK)
    panel(r,"readout",.36,1.662,.351,.17,.109,.019,.011,INK)
    for j in range(6):
        box(r,"level",.303+.022*j,1.654,.361,.013,.022+j*.007,.013,VIOLET)
    for j in range(5):
        for i in range(3):
            disc(r,.297+i*.063,1.189+.081*j,.344,.023,.027,CREAM if j+i else AMBER,8)
    box(r,"coin",.361,1.045,.355,.139,.043,.031,STEEL)
    box(r,"slot",.361,1.045,.372,.088,.015,.012,INK)
    panel(r,"drawer",.361,.788,.335,.212,.224,.029,.019,INK)
    box(r,"tray",.361,.709,.353,.19,.018,.092,ALLOY)
    for s in SIDES:
        box(r,"cheek",.361+.089*s,.748,.354,.016,.084,.085,STEEL)
    box(r,"front",.361,.74,.392,.179,.062,.015,BRASS)
    for i in range(3):
        drum(r,"token",.317,.366,.718+.021*i,.739+.021*i,.019,BRASS,10)
    disc(r,.402,.756,.363,.038,.021,BRASS,10)
    disc(r,.402,.756,.38,.019,.008,RUST,8)
    for x in (-.365,-.275,-.21,.087):
        strip(r,x,.707,.342,.051,.023,.009,RUST)
    for i in range(3):
        box(r,"chip",-.391+.024*i,1.103-.025*i,.341,.03,.017,.011,CREAM)
    box(r,"apron",0,.364,.237,.99,.583,.199,NAVY,.017)
    panel(r,"pickup",-.074,.451,.338,.717,.27,.039,.037,INK)
    panel(r,"flap",-.074,.476,.355,.658,.171,.026,.023,ALLOY)
    for i in range(14):
        box(r,"grille",-.382+i*.057,.193,.337,.031,.127,.013,INK)
    box(r,"access",.497,.493,-.101,.015,.546,.458,ALLOY)
    for z in (-.289,.085):
        for y in (.264,.719):
            rod(r,"stud",(.499,y,z),(.511,y,z),.014,STEEL,6)
    for s in SIDES:
        for j in range(9):
            box(r,"vent",s*(.504 if s==1 else .498),.324+.044*j,-.102,.015,.018,.332,INK)
        box(r,"band",s*.498,1.468,-.112,.014,.089,.499,BRASS)
        for j in range(4):
            chunk(r,"scuff",(s*.499,1.198+.024*j,-.071),(.01,.012,.19-.032*j),(27,0,0),RUST)

def wheel(r,x,y,z,rad,m):
    loop(r,x,y,z,rad,rad,rad*.162,m,12)
    for i in range(3):
        a = i*tau/3+.21
        rod(r,"spoke",(x,y,z),(x+rad*cos(a),y+rad*sin(a),z),rad*.114,m,5)
    disc(r,x,y,z-.025,rad*.29,.05,STEEL,6)


def tumbler(r,x,y,z,m):
    form(r,"glass",x,z,[(y+h,a,a,0) for h,a in
         ((0,.051),(.143,.063),(.143,.055),(.018,.042))],m,10)
    drum(r,"base",x,z,y,y+.018,.054,STEEL,10)


@model((.24,.33,1),8000)
def bar_counter(r):
    # Odcięte pary skrzydeł. Listwa na stopy jest w całości w obrysie blatu.
    box(r,"toe",0,.064,-.048,3.951,.128,.669,INK)
    box(r,"back",0,.545,.199,3.962,.913,.113,DARK)
    for x in (-1.958,-.712,.557,1.958):
        box(r,"divider",x,.543,-.071,.078,.953,.632,TILE)
        box(r,"edging",x,.548,-.391,.053,.917,.029,BRASS)
    for i in range(6):
        x = (i-2.5)*.654
        s = (-1)**i
        panel(r,"door",x,.548,.261,.642,.877,.052,.025,CREAM if i!=4 else WOOD)
        panel(r,"seal",x-.035*s,.677,.289,.495,.438,.037,.061,RUBBER)
        panel(r,"window",x-.035*s,.677,.307,.447,.388,.013,.047,NAVY)
        for k in range(1+i%2):
            strip(r,x-.035*s-.177+.076*k+.012*i,.559,.314,.11,.217+.032*sin(i),.022 if k else .044,ALLOY)
        box(r,"belt",x,.386,.288,.641,.095,.017,TILE)
        box(r,"kick",x,.192,.287,.636,.109,.024,ALLOY)
        u = x+.248*s
        box(r,"plate",u,.557,.297,.069,.203,.029,ALLOY)
        wire(r,[(u,.482,.301),(u,.482,.355),(u,.614,.355),(u,.614,.301)],.013,BRASS,8)
        for k in SIDES:
            disc(r,x+k*.264,.192,.297,.016,.012,STEEL,6)
        for j in range((3,0,1,0,4,0)[i]):
            strip(r,x-.177+j*.053,.356,.298,.082,.056-j*.01,.011,RUST)
        if i==3:
            spark(r,x,.524,.317,.243,CREAM)
        if i==1:
            panel(r,"repair",x-.046,.308,.304,.319,.136,.024,.016,ALLOY)
            bolts(r,x-.046,.308,.309,.127,.039,.013)
        box(r,"bracket",x,.96,.349,.099,.145,.105,DARK)
        wire(r,[(x,.959,.389),(x,.858,.394),(x,.808,.428),
                (x,.82,.473),(x,.866,.478)],.015,BRASS,6)
    for x in (-1.897,-.748,.637,1.897):
        disc(r,x,.207,.292,.061,.041,BRASS,10)
        disc(r,x,.207,.329,.024,.122,STEEL,8)
        rod(r,"union",(x-.04,.207,.452),(x+.04,.207,.452),.048,BRASS,12)
    rod(r,"rail",(-1.997,.207,.452),(1.997,.207,.452),.033,BRASS,16)
    box(r,"soffit",0,1.015,0,3.995,.073,.921,INK)
    box(r,"light",0,1.003,.462,3.964,.033,.026,AMBER)
    for i in range(5):
        z = -.401+i*.2
        box(r,"bench",0,1.08,z,4,.08,.197,WOOD if i!=1 else RUST)
        for x in (-1.905,-.711,.558,1.904):
            drum(r,"plug",x,z,1.114,1.124,.016,BRASS,8)
    for i,(x,z) in enumerate(((-1.46,.162),(-1.417,.12),(-.303,.29),(.901,.146),
                              (1.437,-.024),(1.525,.065),(.214,-.262))):
        arc(r,"scorch","y",1.12,.008,.077,.077,z,23*i,23*i+303,.009,RUST,15,x)
    for j in range(6):
        chunk(r,"scratch",(-.935+.041*j,1.12,.204),(.009,.008,.147+.091*sin(j)),(0,32,0),RUST)
    # Półki po stronie obsługi, zlew wpuszczony poniżej blatu.
    for x,w in ((-1.338,1.19),(1.258,1.354)):
        for y in (.16,.54):
            box(r,"shelf",x,y,-.101,w,.055,.541,WOOD)
            box(r,"trim",x,y,-.374,w,.051,.022,ALLOY)
    for i in range(6):
        tumbler(r,-1.815+i*.153,.5675,-.232+.03*sin(i),STEEL if i%3 else TILE)
    for i in range(3):
        tumbler(r,-1.765+i*.189,.1875,-.181,CREAM)
    for i in range(4):
        jar(r,.793+i*.246,.1875,-.219,(NAVY,TILE,WOOD,ALLOY)[i],BRASS)
    for y,m in ((.527,ALLOY),(.564,STEEL)):
        slab(r,"sink",-.073,y,-.153,1.187,.044,.587,.063,m)
    slab(r,"basin",-.073,.602,-.152,1.069,.013,.501,.093,INK)
    slab(r,"bottom",-.073,.611,-.152,.855,.011,.384,.072,ALLOY)
    drum(r,"drain",.138,-.185,.619,.628,.057,INK,10)
    wire(r,[(.139,.53,-.193),(.139,.344,-.193),(.034,.252,-.193),
            (-.079,.262,-.193),(-.079,.351,-.193),(-.079,.351,.156)],.042,STEEL,8)
    for i,x in enumerate((-.404,-.089,.228)):
        disc(r,x,.825,.154,.101,-.06,STEEL,12)
        disc(r,x,.825,.115,.049,-.27,BRASS,10)
        drum(r,"spout",x,-.087,.699,.837,.028,STEEL,8)
        wheel(r,x,.825,-.169,.087,(BRASS,TILE,WOOD)[i])
    # Ociekacz i stosy talerzy.
    for j in range(10):
        box(r,"rib",.701+j*.058,.577,-.127,.027,.022,.429,STEEL)
    for x,n in ((1.447,5),(1.766,3)):
        for j in range(n):
            y = .5675+.034*j
            drum(r,"dish",x,-.136,y,y+.034,.092,CREAM,12,.144)


def vessel(r,x,y,z,k,m,scale=1):
    # Profile gąsiora, piersiówki, karafki, syfonu, słoja, kanistra i termosu.
    shapes = (
        ((0,67),(28,96),(121,117),(203,102),(267,37),(347,29)),
        ((0,91),(26,108),(209,108),(247,79),(255,34),(294,34)),
        ((0,86),(46,111),(156,99),(227,45),(294,23),(334,37)),
        ((0,72),(44,84),(207,84),(255,65),(281,33),(312,33)),
        ((0,96),(21,109),(196,109),(225,91)),
        ((0,121),(232,121),(269,73)),
        ((0,65),(22,74),(257,74),(285,66),(343,66)),
    )
    u = scale*.001
    shape = shapes[k]
    ratio = (.91,.48,.94,1,.96,.68,1)[k]
    n = 8 if k not in (1,5) else 6
    form(r,"bottle",x,z,[(y+h*u,a*u,a*u*ratio,0) for h,a in shape],m,n)
    h,a = shape[-1]
    dx = -.048 if k==5 else 0
    drum(r,"cap",x+dx,z,y+(h-4)*u,y+(h+28)*u,(36 if k==5 else a+6)*u,
         BRASS if k%2 else STEEL,8)
    if k in (0,3,4):
        disc(r,x,y+115*u,z+shape[2][1]*u*.96,.029,.017,(INK,TILE,RUST)[k%3],7)
    if k==0:
        wire(r,[(x+.023,y+308*u,z),(x+.082,y+298*u,z),(x+.106,y+243*u,z),
                (x+.082,y+218*u,z)],.013,BRASS)
    elif k==2:
        drum(r,"stopper",x,z,y+359*u,y+408*u,.034,PAPER,6,.053)
    elif k==3:
        wire(r,[(x,y+333*u,z),(x,y+389*u,z),(x-.082,y+389*u,z),
                (x-.101,y+361*u,z)],.016,STEEL)
        rod(r,"lever",(x,y+381*u,z),(x+.083,y+357*u,z),.012,INK)
    elif k==5:
        wire(r,[(x+.014,y+262*u,z),(x+.014,y+319*u,z),(x+.091,y+319*u,z),
                (x+.091,y+237*u,z)],.017,m)
    if k in (1,5):
        box(r,"badge",x,y+132*u,z+(.041 if k==1 else .068)*scale,.096,.079,.016,CREAM)
    elif k==6:
        drum(r,"band",x,z,y+235*u,y+269*u,77*u,BRASS,8)
    else:
        drum(r,"wrap",x,z,y+82*u,y+148*u,(shape[2][1]+3)*u,CREAM if k!=2 else BRASS,n)


@model((.24,.13,1),9000)
def bottle_shelf(r):
    box(r,"base",0,.4,-.014,3.97,.8,.358,NAVY)
    box(r,"kick",0,.064,.151,3.932,.111,.066,INK)
    for i in range(9):
        x = (i-4)*.43
        panel(r,"drawer",x,.427,.167,.411,.557,.035,.021,TILE if i!=2 else ALLOY)
        box(r,"label",x,.585,.188,.161,.071,.019,BRASS)
        box(r,"slip",x,.585,.199,.121,.043,.01,CREAM if i not in (3,7) else RUST)
        for j in range(i%4):
            box(r,"stamp",x-.042+j*.033,.585,.205,.016,.026,.008,INK)
        for k in SIDES:
            disc(r,x+.158*k,.203,.181,.014,.017,STEEL,6)
        if i in (0,5,7):
            for j in range(i%3+2):
                strip(r,x-.136+j*.038,.279,.185,.127,.039-.017*j,.012,WOOD)
        if i==4:
            disc(r,x,.326,.179,.038,.02,BRASS,8)
            strip(r,x,.304,.201,0,.033,.014,INK)
        box(r,"handle",x,.407,.189,.246,.059,.042,INK)
    box(r,"wall",0,1.579,-.179,3.99,1.641,.042,INK)
    for i,y in enumerate((.87,1.42,1.97)):
        box(r,"rack",0,y-.035,0,4,.07,.4,WOOD)
        box(r,"lip",0,y-.041,.197,3.992,.052,.02,BRASS)
        box(r,"tube",0,y+.142,-.146,3.873,.056,.035,VIOLET if i==1 else AMBER)
        for x in (-1.959,-.621,.637,1.959):
            wire(r,[(x,y+.293,-.171),(x,y+.285,.023),(x,y+.173,.173),
                    (x,y-.031,.178),(x,y-.031,-.171)],.021,STEEL,6)
        rod(r,"bar",(-1.958 if i else -.621,y+.071,.178),(1.958,y+.071,.178),.014,BRASS,8)
    box(r,"crown",0,2.4,-.137,4,.06,.126,ALLOY)
    for i,items in enumerate((
        ((-.333,4),(-.045,0),(.239,2),(.853,1),(1.13,5),(1.415,6)),
        ((-1.703,2),(-1.422,0),(-1.13,1),(-.897,6),(-.438,5),(.434,3),(.923,4),(1.211,3),(1.715,0)),
        ((-1.757,6),(-1.534,6),(-.956,4),(-.335,0),(.359,1),(.917,2),(1.183,3),(1.739,5)))):
        for j,(x,k) in enumerate(items):
            vessel(r,x,.87+.55*i,.008+.021*sin(j*4),k,(TILE,BRASS,ALLOY,RUST,NAVY)[(i+j)%5],
                   .923+.074*cos(7*j+i))
    # Kasa z wysuniętą szufladą, rolką papieru i pochyłą klawiaturą.
    box(r,"till",-1.492,.976,-.016,.724,.212,.297,ALLOY,.021)
    panel(r,"cash",-1.492,.961,.159,.696,.148,.096,.017,BRASS)
    pull(r,-1.492,.962,.194,.181,.013)
    prism(r,"keys",[(-.153,1.061),(.124,1.061),(.124,1.108),(-.051,1.279),(-.153,1.279)],
          "x",-1.786,-1.189,TILE)
    for j in range(3):
        for i in range(6):
            chunk(r,"key",(-1.717+.089*i,1.145+j*.046,.102-.047*j),
                  (.052,.037,.044),(44,0,0),CREAM if i<5 else INK)
    rod(r,"receipt",(-1.627,1.277,-.099),(-1.37,1.277,-.099),.057,PAPER,12)
    # Zegar bez wskazówek i czapka z otokiem.
    box(r,"mount",-.019,1.707,-.136,.119,.157,.081,ALLOY)
    disc(r,-.019,1.663,-.121,.221,.048,BRASS,20)
    disc(r,-.019,1.663,-.084,.198,.027,CREAM,20)
    for j in range(12):
        a = j*tau/12
        strip(r,-.019+.181*cos(a),1.663+.181*sin(a),-.055,-.04*cos(a),-.04*sin(a),.019,INK)
    disc(r,-.019,1.663,-.065,.024,.032,INK,8)
    disc(r,-.912,1.222,-.167,.029,.21,BRASS,8)
    form(r,"cap",-.919,0,[(1.063,.133,.107,0),(1.137,.148,.118,0),
         (1.223,.191,.15,.016),(1.257,.137,.116,.016)],NAVY,12)
    drum(r,"band",-.919,0,1.081,1.127,.148,INK,12)
    form(r,"visor",-.919,.11,[(1.064,.148,.097,0),(1.082,.139,.092,0)],DARK,10)
    disc(r,-.919,1.171,.125,.03,.03,BRASS,8)
    x = 1.746
    drum(r,"foot",x,.095,.87,.886,.059,STEEL,10)
    drum(r,"stem",x,.095,.88,.987,.013,STEEL,8)
    drum(r,"bowl",x,.095,.979,1.077,.026,STEEL,10,.064)
    drum(r,"fill",x,.095,1.049,1.085,.06,BRASS,10)

@model((.39,.24,1),11000)
def server_core(r):
    rng = random.Random(351)
    for y,h,a,m in ((0,.164,1.5,DARK),(.153,.089,1.435,ALLOY),(.238,.129,1.229,INK),
                    (.35,2.77,.916,INK),(2.994,.131,1.227,ALLOY),(3.119,.32,1.036,DARK),
                    (3.381,.14,1.426,NAVY),(3.515,.085,1.494,STEEL)):
        slab(r,"octagon",0,y,0,2*a,h,2*a,a*(2-sqrt(2)),m)
    for i in range(8):
        a = i*pi/4
        def at(u,y,v):
            return (u*cos(a)+v*sin(a),y,v*cos(a)-u*sin(a))
        def block(u,y,v,w,h,d,m):
            chunk(r,"rack",at(u,y,v),(w,h,d),(0,i*45,0),m)
        block(.413,1.69,.998,.113,2.648,.236,ALLOY)
        block(.43,1.643,1.108,.049,2.418,.043,STEEL)
        for j in range(3):
            block(.408,.451+j*1.155,1.074,.159,.079,.157,BRASS)
        for j in range(2):
            u = -.199+.327*j
            wire(r,[at(u,3.073,1.124),at(u,3.223,1.244),at(u+.082,3.292,1.316),
                    at(u+.149,3.411,1.328)],.043 if j else .057,RUBBER,6)
            block(u+.144,3.385,1.327,.161,.07,.167,ALLOY)
        if i==0:
            continue
        for j in range(8):
            y = .548+j*.3
            depth = 1.064+(.158 if i+j==5 else 0)
            block(0,y,(.887+depth)/2,.694,.269,depth-.887,(DARK,NAVY,ALLOY)[(i+j//3)%3])
            block(-.074,y+.024,depth,.458,.117,.027,INK)
            block(.258,y,depth+.019,.061,.186,.063,STEEL)
            block(-.044,y-.083,depth+.006,.497,.021,.027,ALLOY)
            for k in range(rng.randrange(1,5)):
                block(-.25+.094*k,y+.028,depth+.016,.046,.039,.017,
                      rng.choice((VIOLET,BLUE,BLUE,ALLOY)))
        for j in range(6):
            block(0,2.838+j*.029,1.033,.677,.016,.281,ALLOY)
        for j in range(4):
            block(0,.274+j*.027,1.233,.851,.014,.15,STEEL)
    # Wiązki w otwartym pionie po wyjęciu kaset.
    for j in range(9):
        x = -.309+j*.073
        wire(r,[(x,2.999,.986),(x,2.761,.964),(x*.872-.07,2.51,.931),
                (x*.452-.168,2.257,1.022),(x*.441-.16,1.918,1.04),
                (x*.854,1.565,.998),(x,.858,.972),(x,.354,.985)],
             .022,(BRASS,INK,STEEL,RUST,NAVY)[j%5],5)
    for y in (1.983,2.219):
        box(r,"strap",-.178,y,1,.344,.061,.155,ALLOY)
    panel(r,"radiator",0,1.447,1.109,.952,.928,.165,.053,STEEL)
    box(r,"matrix",0,1.438,1.191,.872,.792,.042,INK)
    for j in range(17):
        box(r,"fin",-.397+j*.049,1.451,1.212,.019,.743,.033,ALLOY)
    for s in SIDES:
        drum(r,"tank",s*.43,1.194,1.003,1.871,.065,DARK,8)
        box(r,"mount",s*.406,1.872,1.097,.157,.148,.213,ALLOY)
        disc(r,s*.405,1.897,1.193,.034,.036,BRASS,6)
    wire(r,[(-.422,1.844,1.207),(-.443,2.023,1.296),(-.41,2.341,1.282),
            (-.334,2.446,1.275),(-.207,2.404,1.241),(-.183,2.294,1.061)],.041,TILE,8)
    wire(r,[(.433,1.032,1.19),(.497,.897,1.284),(.51,.514,1.267),(.409,.42,1.175),
            (.254,.354,1.061)],.044,TILE,8)
    for x,y in ((-.431,1.938),(.485,.912)):
        drum(r,"clip",x,1.256,y-.03,y+.019,.066,BRASS,8)
    # Wentylator stołowy z osłoną i pochyloną nogą.
    slab(r,"base",.04,.24,1.276,.527,.084,.307,.054,CREAM)
    rod(r,"neck",(.04,.31,1.31),(.051,.984,1.359),.051,CREAM,10)
    disc(r,.051,1.044,1.247,.127,.144,ALLOY,12)
    fan(r,.051,1.044,1.38,.336,4)
    for rad in (.171,.339):
        loop(r,.051,1.044,1.448,rad,rad,.013,CREAM,20)
    disc(r,.051,1.044,1.405,.074,.071,BRASS,10)
    for j in range(12):
        a = tau*j/12
        strip(r,.051,1.044,1.451,.34*cos(a),.34*sin(a),.014,STEEL,.015)
    for x in (-.305,.298):
        for j in range(3):
            box(r,"clip",x,1.14+.27*j,1.223,.049,.037,.045,STEEL)
    for x in (-1.184,1.184):
        for z in (-.671,.671):
            drum(r,"nut",x,z,.239,.296,.057,BRASS,6)
    # Półka nad wylotem, kubek i dwa tosty.
    slab(r,"vent",0,2.531,1.227,.97,.042,.531,.054,DARK)
    for j in range(10):
        box(r,"grille",-.411+j*.091,2.575,1.249,.054,.024,.376,STEEL)
    for j in range(7):
        box(r,"slot",-.331+j*.111,2.551,1.491,.066,.019,.022,INK)
    form(r,"mug",-.265,1.296,[(2.587,.085,.085,0),(2.789,.096,.096,0),
         (2.789,.082,.082,0),(2.618,.074,.074,0)],CREAM,12)
    loop(r,-.359,2.687,1.296,.057,.067,.014,CREAM,10)
    spark(r,-.265,2.633,1.385,.103,TILE)
    for i in range(2):
        x,z = .077+.093*i,1.261+.048*i
        y = 2.587+i*.056
        slab(r,"crust",x,y,z,.314,.047,.246,.046,WOOD)
        slab(r,"toast",x,y+.043,z,.273,.009,.21,.038,CREAM)
        for j in range(3):
            chunk(r,"burn",(x-.063+.064*j,y+.052,z),(.024,.008,.148),(0,14,0),RUST)


@model((.46,.27,1),5000)
def generator(r):
    slab(r,"skid",0,.055,0,1.575,.086,.94,.062,INK)
    for s in SIDES:
        z = s*.451
        wire(r,[(-.735,.095,z),(-.735,1.209,z),(-.693,1.31,z),(-.59,1.353,z),
                (.601,1.353,z),(.709,1.303,z),(.749,1.21,z),(.749,.096,z)],.047,TILE,8)
        for x in (-.735,.749):
            drum(r,"shoe",x,z,0,.19,.05,RUBBER,8)
            drum(r,"band",x,z,1.121,1.166,.051,BRASS,8)
        rod(r,"brace",(s*.636,1.336,-.452),(s*.636,1.336,.452),.041,TILE,8)
    panel(r,"block",-.225,.507,-.107,.883,.746,.548,.078,ALLOY)
    for j in range(7):
        slab(r,"fin",-.284,.575+j*.052,-.066,.827,.029,.584,.035,DARK)
    disc(r,-.328,.491,.137,.322,.146,INK,16)
    disc(r,-.328,.491,.277,.287,.056,TILE,16)
    for j in range(12):
        a = j*tau/12
        strip(r,-.328+.14*cos(a),.491+.14*sin(a),.335,.109*cos(a+.274),
              .109*sin(a+.274),.041,INK)
    disc(r,-.328,.491,.328,.109,.032,BRASS,12)
    spark(r,-.328,.425,.362,.134,INK)
    wire(r,[(-.475,.7,.291),(-.536,.807,.319),(-.52,.902,.329)],.014,CREAM)
    rod(r,"grip",(-.624,.908,.334),(-.429,.906,.334),.029,RUBBER,8)
    # Wgniecenie miejscowo obniża również górną krawędź zbiornika.
    box(r,"bed",-.022,.948,-.127,1.287,.081,.484,INK)
    rings = []
    for x,d in ((-.662,0),(-.46,0),(-.302,.069),(-.188,.024),(-.12,0),(.629,0)):
        rings.append([(x,y,z) for z,y in ((-.354,.973),(.051,.973),(.101,1.024),
                      (.101-d,1.177-d),(.029-d,1.235-d),(-.313,1.235),(-.393,1.168),(-.393,1.022))])
    loft(r,"fuel",rings,BRASS)
    drum(r,"neck",.347,-.135,1.229,1.27,.079,STEEL,10)
    drum(r,"cap",.347,-.135,1.262,1.304,.095,INK,12)
    panel(r,"console",.241,1.056,.228,.814,.461,.269,.032,NAVY)
    gauge(r,.045,1.142,.374,-.5,.268)
    for i in range(3):
        x = -.012+i*.231
        disc(r,x,.944,.354,.091,.045,STEEL,10)
        disc(r,x,.944,.39,.069,.021,INK,10)
        for s in SIDES:
            disc(r,x+s*.026,.94,.405,.012,.014,ALLOY,6)
    for i in range(4):
        box(r,"fuse",.296+.079*i,1.144,.375,.047,.105,.041,ALLOY)
        box(r,"diode",.296+.079*i,1.229,.363,.026,.019,.018,AMBER if i else BLUE)
    # Układ wydechowy i nawój bandaża.
    wire(r,[(-.53,.624,-.214),(-.709,.624,-.214),(-.751,.714,-.214),
            (-.751,1.059,-.214),(-.751,1.136,-.312)],.046,RUST,8)
    disc(r,-.751,1.136,-.303,.046,-.066,ALLOY,10)
    disc(r,-.751,1.136,-.363,.034,-.012,INK,10)
    for j in range(7):
        drum(r,"wrap",-.751,-.214,.734+j*.041,.772+j*.041,.051 if j%2 else .054,
             CREAM if j!=2 else WOOD,8)
    box(r,"hook",.4,.779,.226,.142,.065,.308,STEEL)
    box(r,"lug",.4,.815,.164,.122,.079,.102,ALLOY)
    box(r,"stop",.4,.803,.375,.138,.097,.027,STEEL)
    disc(r,.4,.806,.384,.023,.023,BRASS,6)
    for i in range(3):
        loop(r,.393,.532,.241+.047*i,.202+i*.017,.226,.022,RUBBER if i!=1 else RUST,14)
    wire(r,[(.595,.645,.337),(.674,.511,.373),(.608,.243,.356),(.512,.228,.376)],.019,INK)
    box(r,"plug",.492,.229,.373,.093,.066,.071,BRASS)
    box(r,"clip",.489,.232,.331,.038,.094,.069,STEEL)
    box(r,"strap",.489,.243,.292,.039,.113,.123,ALLOY)
    for s in SIDES:
        rod(r,"pin",(.451,.229,.373+s*.019),(.392,.229,.373+s*.019),.008,STEEL)
        for x in (-.641,.647):
            drum(r,"bolt",x,.362*s,.135,.158,.031,STEEL,6)
    for x in (-.642,-.148):
        drum(r,"tie",x,.231,.628,.919,.017,STEEL,6)
        drum(r,"nut",x,.231,.902,.941,.028,BRASS,6)
    for i in range(3):
        strip(r,-.641+i*.045,1.062,.104,.046,.081,.017,RUST)
    for i in range(6):
        box(r,"vent",-.224,.284+i*.067,-.381,.657,.031,.023,INK)
    for i in range(3):
        wire(r,[(.142,.427+i*.06,-.37),(.207,.468+i*.06,-.44),(.244,.725,-.43+i*.024),
                (.085+i*.048,.818,-.407),(.085+i*.048,.972,-.337)],.017,(RUST,INK,BRASS)[i])
    slab(r,"can",.472,.141,-.163,.438,.459,.418,.04,TILE)
    for s in SIDES:
        beam(r,"rib",(.688,.22,-.167+s*.133),(.688,.513,-.167-s*.133),.026,.028,ALLOY)
    wire(r,[(.317,.58,-.16),(.317,.705,-.16),(.476,.705,-.16),(.476,.58,-.16)],.024,TILE,6)
    drum(r,"tube",.596,-.161,.59,.699,.035,STEEL,8)
    drum(r,"funnel",.596,-.161,.687,.83,.038,BRASS,12,.132)
    drum(r,"hollow",.596,-.161,.826,.835,.111,INK,12)

@model((.26,.12,1),7000)
def tunnel_portal(r):
    # Światło starego łuku: promienie 3,32 i 2,02, nasada na 3,30.
    rng = random.Random(417)
    arc(r,"liner","z",-.218,1.344,3.985,2.685,3.3,0,180,.665,DARK,48)
    for i in range(23):
        a,b = (i+.022)*pi/23,(i+.978)*pi/23
        def point(t,d):
            u = a+(b-a)*t
            return ((4-d)*cos(u),3.3+(2.7-d)*sin(u))
        broken = i in (2,7,9,16,19,21)
        face = [point(0,0),point(.5,0),point(1,0),point(1,.667)]
        if broken:
            face.extend(point(t,d) for t,d in ((.8,.652),(.77,.511),(.42,.398),(.29,.467),(.16,.449)))
        else:
            face.append(point(.5,.667))
        face.append(point(0,.667))
        z = .609+.026*sin(4*i)
        prism(r,"voussoir",face,"z",.413,z,CREAM if i%5!=1 else ALLOY)
        if broken:
            for d in (.527,.607):
                wire(r,[(*point(t,d),v) for t,v in ((-.086,.519),(.276,.559),(.704,.542),(1.05,.498))],
                     .018,RUST,6)
            for t in (.239,.51,.698):
                rod(r,"tie",(*point(t,.392),.539),(*point(t,.649),.539),.012,STEEL,5)
        if i in (3,6,10,14,17,20):
            for j in range(3):
                x,y = point(.264+.176*j,.261)
                d = rng.uniform(.099,.31)
                paint(r,x,y,z+.003,[(-.037,.018),(.04,.038),(.051,-.041),
                      (.016,-.082),(-.009,-d),(-.024,-.085)],RUST if j else WOOD)
        # Nacieki na licu, przed obrysem sklepienia.
        if i in (5,8,12,15,18):
            for j in range(3):
                x,y = point(.31+.201*j,.496)
                rod(r,"calcite",(x,y,z-.012),(x+.015,y-rng.uniform(.09,.165),z+.036),
                    .049,STEEL if j==1 else PAPER,6,.007)
    for s in SIDES:
        x = 3.64*s
        box(r,"pier",x,1.651,-.187,.72,3.302,1.395,ALLOY,.047)
        for i in range(6):
            panel(r,"block",x,.275+.55*i,.518,.698,.538,.154,.027,CREAM if i%3 else STEEL)
        for y in (.16,2.936,3.222):
            box(r,"course",s*3.62,y,-.101,.76,.151,1.522,DARK,.017)
        for j in range(3):
            d = .139+j*.082
            path = [(s*(4-d),.196,.722),(s*(4-d),1.221,.72),
                    (s*(4-d+.012),2.511,.724),(s*(4-d),3.3,.724)]
            path.extend((s*(4-d)*cos(a*pi/32),3.3+(2.7-d)*sin(a*pi/32),.715)
                        for a in range(1,17))
            wire(r,path,.033 if j!=1 else .027,(RUBBER,BRASS,INK)[j],7)
        box(r,"boot",s*3.771,.178,.68,.366,.203,.183,RUBBER)
        for y in (.431,1.311,2.621,3.229):
            box(r,"keeper",3.773*s,y,.681,.369,.086,.179,ALLOY)
            disc(r,3.904*s,y,.759,.026,.031,STEEL,6)
        for i in (2,5,8,11,14):
            a = i*pi/32
            u,v = s*3.775*cos(a),3.3+2.475*sin(a)
            chunk(r,"hanger",(u,v,.668),(.353,.083,.237),(0,0,s*i*5.625),ALLOY)
            disc(r,u,v,.777,.024,.029,STEEL,6)
        for j in range(5):
            u = s*(3.363+.06*j)
            paint(r,u,2.725,.598,[(-.021,.013),(.037,.045),(.025,-.104),
                  (.012,-.184-.161*sin(j)),(-.018,-.092)],WOOD)
    panel(r,"junction",0,5.75,.662,.511,.376,.205,.048,INK)
    panel(r,"lid",0,5.75,.769,.437,.316,.031,.034,BRASS)
    spark(r,0,5.622,.786,.24,INK)
    # Zielona soczewka bez zasilania ma kolor emalii.
    panel(r,"signal",3.446,1.966,.671,.381,.936,.147,.089,NAVY)
    for y,m in ((1.779,TILE),(2.171,WHITE)):
        disc(r,3.446,y,.737,.169,.065,INK,16)
        disc(r,3.446,y,.797,.123,.039,m,16)
        arc(r,"hood","z",.827,.126,.184,.184,y,8,172,.025,ALLOY,10,3.446)
    panel(r,"marker",-3.49,2.034,.621,.384,.569,.081,.021,NAVY)
    box(r,"mile",-3.49,2.076,.664,.322,.059,.013,PAPER)
    for j in range(5):
        box(r,"tick",-3.612+.061*j,1.951,.666,.024,.136 if j==0 else .058,.015,BRASS)
    # Skrawek ogrodzenia przytwierdzony do lewego przyczółka.
    for u in (-3.95,-3.307):
        drum(r,"post",u,.798,.004,1.466,.034,RUST,8)
    for y in (.277,1.386):
        box(r,"bar",-3.626,y,.795,.693,.047,.048,STEEL)
        for u in (-3.93,-3.324):
            box(r,"fixing",u,y,.674,.066,.123,.302,DARK)
    for j in range(17):
        for s in SIDES:
            lo,hi = max(0,(6-j)*.103),min(.608,1.727-j*.103)
            if hi<=lo:
                continue
            def knot(t):
                return (-3.932+t if s==1 else -3.324-t,.277+(j-6)*.103+t,.802+.009*s)
            beam(r,"mesh",knot(lo),knot(hi),.012,.013,ALLOY,up=(0,0,1))
    for j in range(3):
        y = .18*j
        form(r,"sack",3.483+.016*sin(j*4),.742,[(y,.161,.109,0),(y+.047,.206,.14,0),
             (y+.136,.205,.132,.007),(y+.182,.164,.101,0)],FABRIC if j!=1 else WOOD,9)
        wire(r,[(3.347,y+.101,.846),(3.451,y+.106,.882),(3.604,y+.081,.854)],.008,CREAM)

def pressure(r,x,y,z,a):
    disc(r,x,y,z,.144,.084,ALLOY,16)
    disc(r,x,y,z+.077,.12,.021,CREAM,16)
    for j in range(-4,5):
        t = .501*j
        strip(r,x+.105*sin(t),y+.105*cos(t),z+.099,-.022*sin(t),-.022*cos(t),.012,INK)
    strip(r,x,y,z+.107,.084*sin(a),.084*cos(a),.016,RUST)
    disc(r,x,y,z+.1,.017,.024,BRASS,8)


@model((.36,.26,1),10000)
def turbine(r):
    slab(r,"bed",0,0,0,4.6,.18,2.2,.121,DARK)
    for s in SIDES:
        box(r,"frame",0,.248,s*.642,4.51,.144,.26,ALLOY)
        for i in range(7):
            x = -2.046+.682*i
            if s<0 or i!=6:
                drum(r,"foot",x,s*.944,.174,.21,.057,STEEL,6)
            box(r,"tie",x,.279,0,.142,.118,1.56,INK)
    panel(r,"crankcase",-.148,.818,-.061,3.985,1.003,1.118,.137,TILE)
    panel(r,"gearbox",1.635,.793,.048,1.088,.941,1.164,.132,NAVY)
    for j in range(4):
        x = -.798+j*.537
        drum(r,"head",x,-.045,1.305,1.986,.217,ALLOY,12)
        for k in range(6):
            drum(r,"fin",x,-.045,1.363+k*.089,1.404+k*.089,.254,DARK,10)
        drum(r,"lid",x,-.045,1.901,2.018,.244,STEEL,10)
        drum(r,"union",x,-.045,2.013,2.101,.097,BRASS,8)
        wire(r,[(x,2.074,-.046),(x,2.184,-.068),(x,2.22,-.162),
                (x,2.214,-.541)],.056,RUST,8)
        for s in SIDES:
            drum(r,"tie",x+.171*s,.146,1.305,1.959,.02,STEEL,6)
        wire(r,[(x,1.948,.166),(x,1.92,.293),(x+.081,1.842,.357),
                (x+.076,1.441,.351),(x+.136,1.296,.33)],.019,BRASS)
    rod(r,"exhaust",(-1.627,2.2,-.581),(1.802,2.2,-.581),.103,INK,12)
    rod(r,"silencer",(.679,2.2,-.581),(1.919,2.2,-.581),.183,ALLOY,16)
    for x in (.732,1.109,1.764,1.919):
        rod(r,"collar",(x-.036,2.2,-.581),(x+.031,2.2,-.581),.2,STEEL,12)
    rod(r,"tip",(1.91,2.2,-.581),(2.246,2.2,-.581),.108,DARK,10)
    rod(r,"hole",(2.236,2.2,-.581),(2.255,2.2,-.581),.086,INK,10)
    for x in (1.149,1.739):
        drum(r,"support",x,-.543,1.256,2.12,.052,ALLOY,8)
    for y in (.491,.993):
        rod(r,"main",(-2.127,y,-.643),(1.802,y,-.643),.077,STEEL,10)
        for x in (-1.991,-.714,.853,1.698):
            box(r,"strap",x,y,-.643,.119,.195,.211,BRASS)
    # Rewizje i ślady po zaciskach.
    panel(r,"service",-.011,.785,-.631,1.202,.32,.052,.045,NAVY)
    for j in range(10):
        box(r,"slot",-.506+j*.108,.782,-.656,.055,.207,.021,INK)
    for u in (-1.953,-1.301,-.568,.066,.829):
        disc(r,u,.429,.484,.033,.052,STEEL,6)
    for i in range(5):
        strip(r,.643+.056*i,1.101,.502,.087,.104,.037,BRASS)
    # Koło zamachowe i kratownica odsunięta od wieńca.
    x,y = -1.392,1.124
    disc(r,x,y,.482,.233,.324,ALLOY,16)
    arc(r,"flywheel","z",.687,.201,.734,.734,y,0,180,.142,BRASS,18,x)
    arc(r,"flywheel","z",.687,.201,.734,.734,y,180,360,.142,BRASS,18,x)
    for i in range(8):
        a = i*pi/4
        strip(r,x,y,.693,.641*cos(a),.641*sin(a),.103,ALLOY,.14)
    disc(r,x,y,.782,.141,.069,DARK,12)
    loop(r,x,y,.891,.784,.784,.046,TILE,32,7)
    for j in range(-6,7):
        d = j*.114
        h = sqrt(.782**2-d*d)
        strip(r,x+d,y-h,.888,0,2*h,.016,STEEL,.018)
        strip(r,x-h,y+d,.905,2*h,0,.014,ALLOY,.019)
    for s in SIDES:
        box(r,"strut",x+s*.466,.428,.879,.082,.478,.081,STEEL)
        box(r,"shoe",x+s*.466,.216,.837,.162,.083,.241,ALLOY)
        disc(r,x+s*.756,y,.479,.039,.434,ALLOY,8)
    # Pompy, każda na własnej stopie i z osobną tabliczką.
    for j,u in enumerate((-.268,.344)):
        slab(r,"foot",u,.18,.741,.534,.183,.652,.039,ALLOY)
        drum(r,"pump",u,.773,.351,.961,.218,(NAVY,RUST)[j],12)
        for v in (.403,.855,.947):
            drum(r,"collar",u,.773,v,v+.057,.237,STEEL,12)
        panel(r,"tag",u,.637,.982,.294,.207,.043,.023,CREAM)
        for s in SIDES:
            disc(r,u+.118*s,.637,.997,.012,.017,ALLOY,6)
        if not j:
            for i in range(6):
                a = i*pi/3
                disc(r,u+.052*cos(a),.637+.052*sin(a),1.001,.029,.015,TILE,7)
            disc(r,u,.637,1.003,.036,.021,BRASS,9)
        wire(r,[(u,.982,.773),(u,1.096,.773),(u,1.166,.717),(u,1.166,.457)],.044,STEEL,8)
        disc(r,u,1.164,.73,.041,.232,BRASS,8)
        wheel(r,u,1.164,.971,.142,(BRASS,TILE)[j])
        drum(r,"pipe",u,.589,1.146,1.583+.123*j,.033,BRASS,8)
        pressure(r,u,1.586+.123*j,.522,.91-1.583*j)
    # Przekładnia pasowa na przedniej płycie.
    for u,v,rad in ((1.113,.724,.294),(1.819,1.026,.211)):
        for w,a,d,m in ((.607,rad+.033,.114,ALLOY),(.718,rad,.107,DARK),(.821,rad*.8,.041,STEEL),
                        (.853,.077,.071,BRASS)):
            disc(r,u,v,w,a,d,m,14)
        for j in range(5):
            a = tau*j/5
            disc(r,u+.56*rad*cos(a),v+.56*rad*sin(a),.851,.036,.023,INK,8)
    for a in (1.866,-1.057):
        u,v = 1.113+.296*cos(a),.724+.296*sin(a)
        strip(r,u,v,.768,1.819+.213*cos(a)-u,1.026+.213*sin(a)-v,.039,RUBBER,.084)
    for x,y,rad,a in ((1.113,.724,.315,107),(1.819,1.026,.232,-61)):
        arc(r,"belt","z",.768,.085,rad,rad,y,a,a+(192 if x<1.5 else 168),.039,RUBBER,13,x)
    # Łańcuch między uszami obudowy, przemiennie obracane ogniwa.
    for u in (-2.016,-.83):
        drum(r,"eye",u,.376,1.314,2.102,.034,ALLOY,8)
    def link(t):
        return (-2.016+1.186*t,2.068-.169*4*t*(1-t),.383)
    for j in range(18):
        a,b = link(j/18),link((j+1)/18)
        if j%2:
            rod(r,"link",a,b,.017,BRASS,6)
        else:
            wire(r,[(a[0]+(b[0]-a[0])*(.5+.693*cos(k*pi/3)),
                     a[1]+(b[1]-a[1])*(.5+.693*cos(k*pi/3))+.032*sin(k*pi/3),.383)
                    for k in range(7)],.011,STEEL,4)
    # Dźwignia ze szmatą, latarka na drucie i wiadro pod spustem.
    disc(r,1.417,1.134,.619,.099,.089,ALLOY,10)
    rod(r,"lever",(1.417,1.134,.671),(1.251,1.879,.604),.024,STEEL,8)
    rod(r,"grip",(1.282,1.763,.615),(1.223,2.017,.592),.048,RUBBER,8)
    loft(r,"rag",[[(u+.042*j,v+.038*sin(j*4),w+.016*cos(j*3)) for u,v,w in
         ((1.172,1.492,.47),(1.181,1.825,.568),(1.179,1.847,.637),
          (1.12,1.387,.781),(1.12,1.397,.804),(1.196,1.883,.659),
          (1.199,1.846,.556),(1.193,1.49,.443))] for j in range(6)],FABRIC)
    box(r,"clip",1.92,1.309,.149,.246,.137,.253,DARK)
    disc(r,1.92,1.421,-.106,.069,.535,BRASS,10)
    disc(r,1.92,1.421,.36,.103,.155,RUBBER,12)
    disc(r,1.92,1.421,.508,.081,.021,WHITE,12)
    for z in (.067,.194):
        loop(r,1.92,1.399,z,.087,.108,.012,STEEL,10)
    disc(r,2.048,.667,.607,.042,.32,BRASS,8)
    drum(r,"drip",2.048,.911,.552,.699,.028,STEEL,8)
    form(r,"pail",2.048,.91,[(.18,.117,.117,0),(.491,.167,.167,0),
         (.491,.154,.154,0),(.246,.125,.125,0)],ALLOY,12)
    drum(r,"oil",2.048,.91,.251,.259,.126,INK,12)
    wire(r,[(2.048+.163*cos(i*pi/12),.433-.126*sin(i*pi/12),.91+.15*sin(i*pi/12))
            for i in range(13)],.012,BRASS)

if __name__=="__main__":
    H.main()
