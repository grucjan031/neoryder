"""Życie Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_life.py -- [--only kz_radio_booth]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge,
    pull, loft, spark, knob, fan, arc, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER,
    BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_life"
model = H.model


def lathe(r,name,x,y,z,profile,m,n=12,bands=None,cap=None):
    rings = [[(x+a*cos(tau*i/n),y+h,z+a*sin(tau*i/n)) for i in range(n)] for h,a in profile]
    loft(r,name,rings,m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def loop(r,x,y,z,w,h,t,m,n=16):
    wire(r,[(x+w*cos(tau*i/n),y+h*sin(tau*i/n),z) for i in range(n+1)],t,m,5)


def shape(r,x,y,z,path,m,d=.012):
    prism(r,"cutout",[(x+a,y+b) for a,b in path],"z",z-d/2,z+d/2,m)


def tally(r,x,y,z,m):
    for i in range(4):
        strip(r,x+.032*i,y,z,.007*sin(i*3+1),.093+.01*cos(i*4),.01,m,.009)
    strip(r,x-.014,y+.016,z+.004,.134,.066,.01,m,.008)


def kettle(r,x,y,z,a,h,m,lid):
    lathe(r,"enamel",x,y,z,[(0,a*.75),(.035,a*.95),(h*.4,a),(h-.04,a),
          (h-.032,a+.014),(h,a+.014),(h,a-.016),(h-.058,a-.022)],m,20,
          {0:INK,3:STEEL,4:STEEL,5:CREAM,6:DARK},RUST)
    for s in SIDES:
        wire(r,[(x+s*(a+u),y+h-.079,z+v) for u,v in
             ((-.025,-.07),(.053,-.07),(.08,-.04),(.08,.04),(.053,.07),(-.025,.07))],.014,DARK,6)
    if lid:
        lathe(r,"lid",x,y+h,z,[(-.007,a),(.018,a+.008),(.057,a*.42),(.061,.036),
              (.087,.028),(.101,.052),(.118,.05)],ALLOY,16,{0:STEEL,3:INK,4:INK,5:RUBBER},INK)
    else:
        for i in range(9):
            b = i*2.39
            chunk(r,"stew",(x+a*.61*cos(b),y+h-.057,z+a*.59*sin(b)),
                  (.045,.019,.03),(13,i*27,6),(BRASS,FABRIC,CREAM)[i%3])


@model((.29,.43,1),8500)
def canteen_counter(r):
    # Od kuchni dwie otwarte półki i miejsce na skrzynkę.
    for y in (.075,.462,.814):
        slab(r,"shelf",0,y,-.105,4.946,.042,.746,.028,WOOD)
    for x in (-2.404,-1.34,.73,2.4):
        box(r,"leg",x,.45,-.099,.079,.90,.712,ALLOY)
    for j in range(2):
        for i in range(6):
            x = -1.085+i*.475
            y = .117+j*.387
            form(r,"sack",x,-.214,[(y,.154,.144,0),(y+.076,.216,.19,-.02),
                 (y+.205,.186,.162,-.03),(y+.259,.052,.055,0),(y+.313,.096,.073,.02)],
                 (FABRIC,CREAM,WOOD)[(i+j)%3],7)
            drum(r,"tie",x,-.214,y+.241,y+.267,.077,RUST,8)
    for j in range(3):
        box(r,"crate",-1.875,.155+j*.084,-.422,.88,.066,.037,RUST)
    for s in SIDES:
        box(r,"end",-1.875+s*.411,.26,-.161,.052,.292,.502,WOOD)
    for i in range(4):
        x = -2.153+i*.181
        form(r,"turnip",x,-.292,[(.117,.02,.02,0),(.281,.089,.092,0),(.372,.084,.085,0),
             (.392,.036,.034,0)],CREAM,8)
        rod(r,"leaf",(x,.38,-.29),(x+.052,.444,-.316),.021,TILE,5,.004)
    box(r,"skirt",0,.49,.236,4.946,.777,.098,NAVY)
    for i,x in enumerate((-1.87,-.625,.625,1.87)):
        panel(r,"door",x,.476,.289,1.2,.662,.043,.063,TILE if i!=2 else ALLOY)
        panel(r,"inset",x,.499,.311,1.044,.478,.02,.049,NAVY)
        for k in range(7):
            box(r,"rib",x-.414+.138*k,.482,.328,.052,.362,.024,ALLOY)
        bolts(r,x,.476,.302,.546,.269,.017)
        prism(r,"gusset",[(.292,.515),(.469,.819),(.292,.819)],"x",x-.025,x+.025,STEEL)
    box(r,"kick",0,.121,.315,4.976,.066,.06,BRASS)
    box(r,"tray",0,.818,.38,5,.045,.24,STEEL,.008)
    for z in (.342,.409,.478):
        rod(r,"runner",(-2.482,.844,z),(2.482,.844,z),.014,BRASS,8)
    # Otwory obrysowane kołnierzami. Blacha drzwi kończy się na y=1.
    box(r,"seal",0,.891,-.096,4.981,.079,.781,INK)
    for z,d in ((-.437,.126),(.229,.154)):
        box(r,"frame",0,.963,z,5,.074,d,STEEL,.006)
    for s in SIDES:
        box(r,"leaf",s*1.831,.962,-.111,1.328,.076,.534,WOOD,.005)
        box(r,"hinge",s*2.438,1.005,.014,.1,.019,.225,BRASS)
    for i,x in enumerate((-.772,0,.772)):
        for s in SIDES:
            edge = [(x+s*.386,-.377),(x+s*.386,.157)]
            edge += [(x+s*.247*cos(k*pi/16),-.11+.247*sin(k*pi/16)) for k in range(8,-9,-1)]
            prism(r,"well",edge,"y",.927,.996,ALLOY)
        drum(r,"collar",x,-.11,.923,1.012,.272,INK,20)
        kettle(r,x,1.008,-.11,(.225,.249,.204)[i],(.195,.273,.225)[i],(TILE,STEEL,NAVY)[i],i==1)
    panel(r,"repair",-.772,1.085,.106,.157,.102,.034,.013,BRASS)
    bolts(r,-.772,1.085,.119,.06,.033,.014)
    for x,y in ((-1.865,.62),(-1.708,.573),(-1.797,.522),(.596,.26)):
        strip(r,x,y,.322,.066,.023,.013,RUST)
    for s in SIDES:
        drum(r,"post",s*1.115,-.413,.984,1.41,.016,ALLOY,8)
    rod(r,"rail",(-1.16,1.4,-.413),(1.16,1.4,-.413),.02,BRASS,10)
    for i,x in enumerate((-.96,-.781,.561,.734,.913)):
        y = 1.214+.035*(i%3)
        wire(r,[(x,1.364,-.441),(x,1.417,-.429),(x,1.417,-.39),(x,y+.02,-.358)],.009,STEEL,5)
        lathe(r,"ladle",x,y,-.343,[(0,.02),(.028,.052),(.05,.052),(.05,.041),(.012,.018)],STEEL,8,cap=DARK)
    for i,m in enumerate((CREAM,TILE,NAVY,PAPER,RUST,CREAM,ALLOY,TILE)):
        a = .122+.01*sin(i)
        lathe(r,"bowl",-2.161+.008*cos(i),1+i*.039,-.195,
              [(0,.086),(.069,a),(.086,a),(.086,a-.011),(.013,.055)],m,10,{1:BRASS},DARK)
    slab(r,"board",-1.607,1,-.078,.577,.026,.354,.034,RUST)
    form(r,"loaf",-1.621,-.071,[(1.026,.218,.116,0),(1.11,.247,.134,0),(1.19,.168,.085,0),
         (1.209,.09,.04,0)],BRASS,12)
    loft(r,"cloth",[[(x,y+v,z) for z,y in ((-.24,1.03),(-.154,1.189),(-.064,1.221),(.038,1.18),
         (.093,1.035),(.078,1.034),(.026,1.171),(-.064,1.208),(-.148,1.176),(-.225,1.034))]
         for x,v in ((-1.771,0),(-1.722,.015),(-1.69,.008),(-1.597,.017),(-1.562,.005))],
         PAPER,face_mat=lambda k,i:TILE if k==1 else None)
    # Waga z zawieszonymi szalami.
    slab(r,"scale",1.686,1,-.087,.31,.05,.255,.033,TILE)
    lathe(r,"pillar",1.686,1.05,-.087,[(0,.07),(.055,.032),(.296,.023),(.33,.041)],BRASS)
    strip(r,1.355,1.337,-.087,.662,.047,.03,DARK,.036)
    disc(r,1.686,1.361,-.068,.036,.023,STEEL)
    for s in SIDES:
        x,y = 1.686+s*.314,1.16+s*.022
        lathe(r,"pan",x,y,-.087,[(0,.068),(.044,.144),(.055,.144),(.055,.131),(.012,.064)],BRASS)
        for i in range(3):
            rod(r,"chain",(x,y+.206,-.087),(x+.135*cos(i*tau/3),y+.047,-.087+.135*sin(i*tau/3)),.005,STEEL,4)
    lathe(r,"jar",2.225,1,.005,[(0,.092),(.149,.103),(.177,.083),(.199,.094),(.199,.082),(.155,.076)],
          ALLOY,14,{2:STEEL},INK)
    for i in range(6):
        drum(r,"token",2.225+.042*cos(i*2),.005+.042*sin(i*2),1.152,1.166+i*.006,.031,BRASS,8)
    box(r,"mount",1.872,.611,.325,.611,.18,.043,DARK)
    panel(r,"menu",1.872,.611,.366,.779,.305,.066,.022,WOOD)
    panel(r,"slate",1.872,.611,.401,.724,.252,.016,.018,INK)
    for i in range(3):
        tally(r,1.622+i*.185,.568,.411,CREAM)
    for i in range(2):
        strip(r,2.158+i*.031,.56,.411,.013,.105,.012,CREAM)

@model((-.24,.295,1),9000)
def canteen_range(r):
    box(r,"back",0,1.129,-.365,5,2.25,.07,NAVY)
    for i in range(16):
        for j in range(3):
            box(r,"tile",(i-7.5)*.308,1.102+j*.347,-.318,.298,.336,.034,
                TILE if j==1 else (CREAM if (i+j)%7 else FABRIC))
    box(r,"foot",-.329,.056,0,4.27,.112,.665,INK)
    for i,x in enumerate((-2.08,-1.305,-.53,.245,1.02)):
        lathe(r,"barrel",x,.105,-.014,[(0,.321),(.046,.358),(.116,.358),(.126,.331),
              (.613,.331),(.631,.354),(.696,.354),(.762,.317)],(RUST,NAVY,TILE,DARK,RUST)[i],
              14,{1:ALLOY,5:STEEL})
    for x in (-2.06,.231,1.026):
        for j in range(6):
            panel(r,"fin",x-.292+j*.116,.478,.29,.089,.581,.132,.029,ALLOY)
        for y in (.255,.691):
            rod(r,"pipe",(x-.366,y,.347),(x+.366,y,.347),.032,BRASS,8)
    panel(r,"hatch",-.913,.478,.299,1.434,.623,.086,.093,INK)
    panel(r,"coals",-.913,.463,.344,1.245,.428,.022,.063,AMBER)
    for i in range(11):
        x = -1.477+i*.112
        chunk(r,"charcoal",(x,.308+.031*cos(i*3),.354),(.114,.129,.036),(0,0,i*74),RUST)
        box(r,"grate",x,.482,.378,.037,.474,.039,INK)
    for y in (.249,.67):
        box(r,"strap",-.913,y,.372,1.278,.052,.044,ALLOY)
    for x in (-1.566,-.26):
        disc(r,x,.478,.326,.047,.068,STEEL,8)
    slab(r,"hob",-.963,.835,.02,3.074,.102,.76,.048,STEEL)
    slab(r,"side",1.207,.826,.02,1.268,.113,.752,.037,ALLOY)
    for i,x in enumerate((-1.764,-.421)):
        drum(r,"ring",x,.034,.937,.982,.361,INK,18)
        kettle(r,x,.977,.034,.338,.45 if i else .526,TILE if i else ALLOY,i==0)
        for k in range(5):
            a = (k-2)*.34
            disc(r,x+.333*sin(a),1.25,.027+.33*cos(a),.018,.027,BRASS,6)
    # Okap z zakładanym na przemian rąbkiem i kołnierzem komina.
    loft(r,"hood",[[(-1.0+u*w,y,z) for u,z in ((-1,-.343),(1,-.343),(1,d),(-1,d))]
         for w,y,d in ((1.495,1.816,.364),(1.485,1.909,.353),(.858,2.124,.024))],
         ALLOY,face_mat=lambda k,i: NAVY if k==0 else None)
    for i in range(22):
        x = -2.482+i*.135
        shape(r,x,1.824,.366,[(0,.049),(.135,.049),(.135,-.015),(.098,-.056),(.045,-.056),(0,-.015)],
              STEEL if i%3 else BRASS,.024)
        disc(r,x+.068,1.851,.373,.012,.014,DARK,6)
    for x in (-2.21,-1.65,-.35,.21):
        beam(r,"seam",(x,1.904,.354),(-1+(x+1)*.579,2.12,.025),.023,.024,STEEL)
    box(r,"flue",-1,2.201,-.172,1.185,.198,.336,DARK,.022)
    box(r,"collar",-1,2.165,-.161,1.244,.053,.379,BRASS)
    # Szyna nad blatem i haczyki.
    for x in (.608,2.413):
        rod(r,"anchor",(x,2.102,-.341),(x,2.102,-.123),.035,STEEL,8)
    rod(r,"rack",(.542,2.102,-.135),(2.47,2.102,-.135),.022,BRASS)
    for i,x in enumerate((.758,1.186,1.56,1.835,2.113,2.342)):
        wire(r,[(x,2.072,-.161),(x,2.128,-.156),(x,2.129,-.112),(x,1.978,-.1),
                (x,1.965,-.069),(x,2.009,-.058)],.009,ALLOY)
        if i<2:
            y = 1.469+i*.141
            strip(r,x,y,-.092,0,2.002-y,.048,RUST,.044)
            disc(r,x,y,-.122,.205,.071,STEEL,16)
            disc(r,x,y,-.059,.177,.024,INK if not i else ALLOY,16)
            if i:
                for j in range(19):
                    a = j*2.4
                    d = .031*j**.5
                    disc(r,x+d*cos(a),y+d*sin(a),-.04,.013,.013,INK,5)
        elif i<4:
            wire(r,[(x,1.985,-.084),(x-.027,1.583,-.079),(x,1.31,-.057)],.017,FABRIC)
            for k in range(9):
                u,y = x+(-1)**k*.048,1.883-k*.059
                rod(r,"stem",(x-.017,y+.065,-.081),(u,y,-.068),.012,TILE,5)
                if i==2:
                    form(r,"garlic",u,-.069,[(y-.06,.032,.034,0),(y-.026,.066,.059,0),
                         (y+.014,.049,.043,0),(y+.056,.011,.014,0)],PAPER,6)
                else:
                    form(r,"pepper",u,-.063,[(y-.134,.006,.007,.072),(y-.058,.034,.032,.029),
                         (y,.047,.041,0),(y+.016,.027,.02,0)],BRASS if k%3 else RUST,6)
        else:
            shape(r,x,1.882,-.085,[(-.07,.116),(.059,.116),(.063,-.018),(.104,-.098),
                  (.087,-.142),(.055,-.119),(.04,-.228),(-.029,-.249),(-.08,-.211)],FABRIC,.044)
            box(r,"cuff",x,1.939,-.073,.155,.066,.06,WOOD)
            for k in range(3):
                strip(r,x-.051+.033*k,1.676,-.062,.012,.093,.008,CREAM)
    # Drewutnia oraz toczona noga od krzesła.
    box(r,"crib",2.128,.051,.003,.689,.102,.684,WOOD)
    for j in range(3):
        for i in range(4-j):
            x,y = 1.883+j*.077+i*.155,.179+.134*j
            z = .31+.036*sin(5*i+2*j)
            rod(r,"log",(x,y,-.29),(x,y,z),.081,RUST,8)
            disc(r,x,y,z-.006,.064,.014,WOOD,7)
            disc(r,x-.008,y,z+.004,.031,.011,BRASS,5)
    for i in range(2):
        box(r,"side",2.458,.438,-.198+.422*i,.059,.876,.082,ALLOY)
    box(r,"support",1.872,.263,.289,.052,.346,.083,ALLOY)
    for k,(a,b) in enumerate(zip((0,.09,.16,.44,.53),(.09,.16,.44,.53,.61))):
        rod(r,"spindle",(1.85+a,.371+a*.69,.284),(1.85+b,.371+b*.69,.284),
            (.041,.067,.039,.056,.031)[k],WOOD if k!=1 else BRASS,9)
    panel(r,"thermometer",1.234,1.162,-.285,.122,.35,.052,.034,ALLOY)
    box(r,"glass",1.234,1.171,-.253,.041,.285,.019,PAPER)
    strip(r,1.234,1.069,-.241,0,.196,.016,BRASS)
    for i in range(7):
        box(r,"tick",1.271,1.059+i*.039,-.255,.021,.009,.013,INK)
    shape(r,.812,1.112,-.292,[(-.092,.075),(-.04,.04),(.036,.04),(.077,.086),
          (.086,-.035),(.021,-.085),(-.057,-.064)],INK,.029)
    for s in SIDES:
        disc(r,.81+s*.041,1.103,-.279,.014,.011,CREAM,7)

def mug(r,x,y,z,m):
    lathe(r,"cup",x,y,z,[(0,.054),(.133,.065),(.148,.065),(.148,.054),(.019,.046)],
          m,12,{1:BRASS,3:CREAM},DARK)
    wire(r,[(x+.054,y+.117,z),(x+.103,y+.112,z),(x+.101,y+.061,z),(x+.054,y+.039,z)],.011,m)


def pallet(r,x,y,z,w,h,d):
    for k in (-1,0,1):
        box(r,"stringer",x+k*(w*.5-.07),y+h*.35,z,.107,h*.7,d-.022,RUST)
    for i in range(6):
        box(r,"slat",x,y+h*.835,z+d*(i-2.5)/6,w,.33*h,d*.152,WOOD if i!=4 else FABRIC)


@model((.27,.19,1),9500)
def server_rows(r):
    rng = random.Random(183)
    for i,m in enumerate((ALLOY,TILE,CREAM,NAVY)):
        x = (i-1.5)*1.28
        pallet(r,x,0,0,1.26,.143,.9)
        box(r,"back",x,1.19,-.211,1.174,2.1,.415,INK)
        for s in SIDES:
            box(r,"upright",x+s*.559,1.211,-.074,.095,2.137,.703,m)
            box(r,"channel",x+s*.545,1.209,.271,.029,2.076,.042,STEEL)
            for k in range(6):
                box(r,"slot",x+s*.546,.31+.34*k,.294,.022,.066,.013,INK)
        slab(r,"cap",x,2.185,-.04,1.217,.115,.806,.04,m)
        box(r,"header",x,2.062,.121,1.042,.252,.323,DARK)
        for k in range(7):
            box(r,"vent",x-.414+.063*k,2.072,.284,.029,.147,.019,INK)
        for k in range(i+2):
            box(r,"signal",x+.108+.073*k,2.072,.288,.04,.05,.024,BLUE if k%3 else VIOLET)
        for j in range(9):
            y = .255+j*.196
            z = .194 if i!=1 else (.431 if j==4 else .081)
            if (i,j) in ((0,6),(0,7),(3,0),(3,1),(1,5)):
                continue
            box(r,"unit",x,y,(z-.04)/2,1.008,.175,z+.04,ALLOY if j%3 else NAVY)
            box(r,"bezel",x-.132,y,z,.602,.119,.018,INK)
            for k in range(4):
                box(r,"bay",x-.355+.141*k,y,z+.013,.114,.082,.021,DARK if (j+k)%4 else STEEL)
            for k in range(3):
                box(r,"led",x+.23+.066*k,y+.025,z+.008,.043,.039,.018,
                    rng.choice((VIOLET,BLUE,INK,BLUE if j%4 else INK)))
            box(r,"label",x+.305,y-.036,z+.004,.201,.019,.015,CREAM if j%4==i else DARK)
        if i in (0,3):
            y = 1.53 if i==0 else .359
            box(r,"cooler",x,y,.062,1.002,.383,.248,DARK)
            for k in (-1,0,1):
                fan(r,x+.321*k,y,.191,.145,4)
                for v in SIDES:
                    strip(r,x+.321*k-.118,y+.093*v,.229,.236,-.186*v,.016,STEEL)
        if i==0:
            for k in range(14):
                box(r,"mesh",x-.494+.076*k,1.047,.261,.013,1.82,.017,STEEL)
            for k in range(21):
                box(r,"mesh",x,.166+k*.088,.269,1.042,.016,.018,ALLOY)
            pull(r,x+.408,1.027,.276,.179,.088)
        if i==1:
            for s in SIDES:
                box(r,"slide",x+s*.484,1.037,.21,.035,.033,.44,STEEL)
            for k in range(4):
                pts = []
                for j in range(15):
                    t = j/14
                    a = t*12+k*pi/2
                    pts.append((x-.367+.73*t, .915-.63*t+.043*cos(a),.174+.044*sin(a)))
                wire(r,[(x-.37,.864,.077)]+pts+[(x+.363,.267,.073)],.022,(BRASS,STEEL,RUST,INK)[k],5)
            for j in (3,9,12):
                chunk(r,"tape",(x-.367+.73*j/14,.915-.63*j/14,.174),(.146,.057,.137),(0,0,49),RUBBER)
            for j in range(3):
                box(r,"guide",x-.348+j*.345,1.235,.002,.025,.023,.047,STEEL)
        if i==2:
            for y in (.831,1.719):
                box(r,"hinge",x-.506,y,.261,.075,.109,.084,ALLOY)
            panel(r,"locker",x,1.302,.253,1.015,1.206,.062,.032,TILE)
            for j in range(8):
                u = x-.326+.326*(j%3)+rng.uniform(-.041,.041)
                y = 1.663-.364*(j//3)+rng.uniform(-.041,.041)
                chunk(r,"memo",(u,y,.29),(.232,.28,.014),(0,0,rng.uniform(-14,14)),CREAM if j%3 else PAPER)
                chunk(r,"tape",(u,y+.129,.298),(.103,.04,.014),(0,0,rng.uniform(-19,19)),WOOD)
                for k in range(2+j%3):
                    box(r,"dash",u-.021,y+.052-.039*k,.299,.118-.014*k,.012,.008,ALLOY)
            pull(r,x+.344,.947,.283,.18)
        if i==3:
            box(r,"tray",x,1.035,.328,1.025,.049,.244,WOOD)
            for s in SIDES:
                prism(r,"bracket",[(.184,.788),(.432,1.018),(.184,1.018)],"x",
                      x+.429*s-.017,x+.429*s+.017,STEEL)
            for u,mat in ((-.369,CREAM),(-.116,TILE),(.257,BRASS)):
                mug(r,x+u,1.059,.341,mat)
            for j in range(4):
                strip(r,x-.441+.132*j,2.194,.364,.088,.093,.055,BRASS)


def padlock(r,x,y,z):
    wire(r,[(x+u,y+v,z) for u,v in ((-.042,0),(-.042,.079),(-.024,.103),(.021,.103),(.042,.078),(.042,0))],
         .011,STEEL,7)
    panel(r,"padlock",x,y,z,.136,.107,.068,.017,BRASS)
    disc(r,x,y,z+.028,.013,.012,INK,7)
    strip(r,x,y,z+.036,0,-.026,.012,INK,.009)


def switch_box(r,opened):
    slab(r,"mat",0,0,0,1.5,.034,.8,.036,RUBBER)
    for i in range(22):
        box(r,"tread",-.663+i*.063,.036,.276,.028,.012,.203,DARK)
    slab(r,"plinth",0,.031,-.102,1.469,.131,.577,.029,ALLOY)
    box(r,"back",0,1.165,-.336,1.362,2.066,.118,NAVY)
    for s in SIDES:
        box(r,"jamb",s*.661,1.179,-.117,.086,2.092,.533,TILE)
        box(r,"edge",s*.664,1.172,.142,.037,2.067,.038,STEEL)
        for y in (.318,1.387,1.911):
            disc(r,s*.664,y,.158,.019,.011,INK,6)
    slab(r,"crown",0,2.141,-.09,1.476,.094,.614,.039,ALLOY)
    for i in range(5):
        x = -.531+.248*i
        drum(r,"gland",x,-.151,2.229,2.277,.083,BRASS if i==1 else STEEL,8)
        wire(r,[(x,2.26,-.151),(x,2.321,-.151),(x+.073,2.367,-.186),(x+.094,2.367,-.33)],
             .034,RUBBER,7)
        if i in (0,2,3):
            drum(r,"wrap",x,-.151,2.284,2.319,.043,CREAM,8)
    panel(r,"instruments",0,1.831,-.045,1.274,.627,.424,.044,TILE)
    for i in range(3):
        x = -.397+i*.388
        disc(r,x,1.851,.213,.015,.022,BRASS,7)
        gauge(r,x,1.913,.182,(.237,-.627,.753)[i],.325)
        for k in range(2):
            u = x-.086+k*.169
            disc(r,u,1.659,.16,.056,.046,INK)
            disc(r,u,1.659,.199,.039,.032,(AMBER,GREEN,AMBER,DARK,GREEN,AMBER)[i*2+k])
    box(r,"lintel",0,1.508,-.057,1.293,.062,.467,STEEL)
    for s in SIDES:
        for i in range(6):
            box(r,"breather",s*.706,1.656+i*.061,-.113,.023,.031,.341,INK)
        for y in (.22,1.38,2.067):
            box(r,"band",s*.705,y,-.112,.026,.037,.532,ALLOY)
    for x in (-.556,-.206,.197,.566):
        disc(r,x,2.094,.157,.014,.026,STEEL,6)
    for i in range(5):
        x = -.531+.248*i
        wire(r,[(x+.094,2.367,-.33),(x+.094,2.32,-.361),(x+.094,2.229,-.361)],.034,RUBBER,7)
    # Dwa skrzydła składane po lewej. Zewnętrzny rygiel zostaje przy prawej ościeżnicy.
    for y in (.311,1.279):
        drum(r,"pivot",-.617,.191,y-.084,y+.084,.038,BRASS,8)
        box(r,"strap",-.608,y,.155,.132,.065,.09,ALLOY)
    panel(r,"leaf",-.418,.82,.16,.411,1.292,.056,.025,ALLOY)
    panel(r,"guard",.481,.82,.126,.302,1.288,.081,.017,NAVY)
    for j in range(6):
        box(r,"louver",.481,.406+j*.069,.17,.216,.035,.034,INK)
    for x,y,z in ((.475,1.218,.174),(-.415,1.254,.192)):
        if opened and x<0:
            continue
        panel(r,"warning",x,y,z,.232,.26,.025,.024,BRASS)
        spark(r,x,y-.107,z+.014,.211,INK)
    if not opened:
        panel(r,"leaf",.056,.82,.15,.535,1.289,.078,.023,TILE)
        for s in SIDES:
            box(r,"guard",.05+s*.198,.956,.269,.032,.729,.19,ALLOY)
            strip(r,.05+s*.198,.629,.369,0,.667,.022,BRASS)
            for y in (.726,1.174):
                box(r,"jaw",.05+s*.102,y,.228,.088,.116,.099,CREAM)
                disc(r,.05+s*.102,y,.274,.028,.033,BRASS,8)
            beam(r,"knife",(.05+s*.102,.726,.304),(.05+s*.102,1.244,.353),.049,.026,BRASS,up=(0,0,1))
        rod(r,"handle",(-.108,1.24,.354),(.211,1.24,.354),.041,RUBBER,10)
        panel(r,"hasp",.344,.896,.213,.232,.094,.106,.017,STEEL)
        disc(r,.34,.894,.247,.036,.082,INK,8)
        padlock(r,.342,.806,.302)
        for j in range(3):
            tally(r,-.483,.546+.153*j,.19,CREAM)
        for y in (.379,1.059):
            strip(r,-.596,y,.194,.151,-.061,.014,RUST)
        for s in SIDES:
            for y in (.726,1.174):
                disc(r,.05+s*.102,y,.315,.019,.032,STEEL,6)
            for k in range(3):
                box(r,"brace",.05+s*.198,.718+.213*k,.363,.061,.045,.045,STEEL)
        for k in range(3):
            strip(r,-.116+k*.128,.272,.193,.103,.155,.046,BRASS)
        return
    panel(r,"fold",-.419,.821,.236,.405,1.287,.051,.024,TILE)
    for y in (.279,1.362):
        drum(r,"pin",-.218,.212,y-.071,y+.071,.032,STEEL,7)
    for j in range(4):
        x = -.119+.118*j
        box(r,"bus",x,.813,-.2,.066,1.318,.067,BRASS)
        for y in (.226,1.402):
            box(r,"insulator",x,y,-.243,.087,.085,.115,CREAM)
            disc(r,x,y,-.171,.022,.023,DARK,6)
    for j in range(2):
        y = .552+j*.554
        for s in SIDES:
            box(r,"bank",.054,y+s*.136,-.121,.548,.069,.136,ALLOY)
        for i in range(4):
            x = -.123+.12*i
            for s in SIDES:
                drum(r,"clip",x,-.015,y+s*.136-.031,y+s*.136+.031,.049,BRASS,8)
            if (i,j)==(1,1):
                strip(r,x,y-.151,.023,.005,.23,.024,STEEL,.015)
                shape(r,x,y+.089,.053,[(-.013,-.064),(-.044,-.027),(-.047,.015),
                      (-.026,.061),(0,.074),(.029,.059),(.048,.014),(.043,-.026),(.012,-.064)],STEEL,.028)
                disc(r,x,y+.092,.062,.032,.012,ALLOY)
                box(r,"neck",x,y+.034,.037,.025,.05,.052,STEEL)
                for k in range(3):
                    strip(r,x-.046,y-.102+k*.025,.039,.093,.016,.026,RUBBER,.028)
            else:
                drum(r,"fuse",x,-.015,y-.115,y+.115,.029+.008*((i+j)%3),PAPER if i%2 else TILE,10)
                drum(r,"ring",x,-.015,y-.033,y+.019,.047,STEEL,9)
    for i in range(6):
        x = .311+i*.042
        wire(r,[(x,1.532,-.182),(x,1.12,-.094),(.244+i*.011,.844,.104),(.24+i*.014,.332,.113),
                (.233-i*.061,.254,.052),(.233-i*.061,.159,-.071)],.014,(RUST,INK,CREAM)[i%3])
    for i in range(3):
        x = -.546+.114*i
        y = .946+.129*sin(i*3+1)
        rod(r,"tool",(x,.463,.312),(x,y,.312),.015,STEEL,6)
        rod(r,"grip",(x,.748,.312),(x,y,.312),.037,(WOOD,INK,BRASS)[i],8)
    box(r,"pocket",-.421,.536,.305,.371,.244,.114,FABRIC,.014)
    for i in range(5):
        strip(r,-.564+i*.065,.459,.363,.031,.017,.007,CREAM,.008)
    for x in (-.546,-.318):
        for j in range(3):
            drum(r,"grip_band",x,.312,.79+j*.025,.801+j*.025,.041,RUST,8)
    for j in range(4):
        strip(r,-.537+j*.063,1.19,.264,.05,.106,.028,BRASS)
    box(r,"hem",-.421,.637,.362,.369,.052,.025,WOOD)
    wire(r,[(.552,1.526,.163),(.552,1.485,.293),(.552,1.434,.316),(.552,1.445,.347)],.013,STEEL)
    loop(r,.552,1.391,.304,.044,.059,.009,INK,10)
    lathe(r,"worklight",.552,1.041,.304,[(0,.069),(.039,.08),(.055,.058),(.22,.058),
          (.235,.089),(.272,.051),(.31,.041)],DARK,12,{2:AMBER,4:STEEL})
    for s in SIDES:
        strip(r,.552+.042*s,1.073,.358,0,.208,.011,INK)


@model((.42,.21,1),6000)
def switchgear(r):
    switch_box(r,False)


@model((-.22,.18,1),7500)
def switchgear_open(r):
    switch_box(r,True)

def vinyl(r,x,y,z,a,m):
    drum(r,"record",x,z,y,y+.012,a,INK,24)
    drum(r,"label",x,z,y+.008,y+.017,a*.336,m,16)
    drum(r,"spindle",x,z,y+.013,y+.033,.012,STEEL,8)
    for k in (.54,.91):
        arc(r,"groove","y",y+.013,.007,k*a,k*a,z,18,125,.006,ALLOY,10,x)


def microphone(r,x,y,z):
    lathe(r,"mic",x,y,z,[(0,.028),(.126,.041),(.155,.057),(.217,.058),(.241,.034)],
          INK,12,{1:BRASS,2:ALLOY,3:STEEL})
    for j in range(3):
        drum(r,"mesh",x,z,y+.162+.019*j,y+.17+.019*j,.06,DARK,12)


@model((.26,.215,1),11000)
def radio_booth(r):
    slab(r,"deck",0,0,0,3.4,.109,2.6,.118,ALLOY)
    slab(r,"rubber",0,.106,0,3.095,.0255,2.414,.086,RUBBER)
    slab(r,"canopy",0,2.09,0,3.4,.135,2.6,.118,TILE)
    slab(r,"roof",0,2.219,0,3.37,.05,2.576,.138,CREAM)
    box(r,"wall",0,1.08,-1.176,3.119,2.053,.104,NAVY)
    for s in SIDES:
        box(r,"sill",s*1.54,.522,-.053,.118,.896,2.31,TILE)
        box(r,"trim",s*1.536,.935,-.046,.164,.07,2.33,BRASS)
        for k in SIDES:
            box(r,"pillar",s*1.528,1.09,k*1.125,.144,2.061,.158,ALLOY,.021)
            box(r,"seal",s*1.594,1.13,k*1.112,.031,1.943,.044,INK)
        for j in range(5):
            box(r,"flute",s*1.606,.273+j*.113,-.015,.035,.038,2.13,NAVY)
        for z in (-1.006,.903):
            beam(r,"brace",(s*1.531,1.731,z),(s*1.531,2.107,z*.642),.076,.071,STEEL)
        box(r,"rail",s*1.538,1.36,-.086,.072,.054,2.32,ALLOY)
        for i in range(6):
            strip(r,s*1.531-.049,.211+.061*i,1.205,.092,.055,.025,BRASS)
        for j in range(2):
            box(r,"side_pad",s*1.527,1.232+.534*j,-.723,.063,.515,.706,FABRIC)
        for i in range(4):
            for j in range(6):
                z,y = -1.006+i*.167,1.08+j*.17
                rod(r,"pad",(s*1.508,y,z),(s*1.426,y,z),.086,WOOD if j>2 else CREAM,6,.037)
        for k in range(9):
            disc(r,s*1.532,1.633+k*.043,1.197,.012,.018,STEEL,6)
        for i in range(7):
            box(r,"grip",s*1.326,.133,.395+i*.101,.237,.016,.047,ALLOY)
    # Wytłoczki z włókniny. Ścięte stożki na płytach w dwóch różnych odcieniach.
    for i in range(16):
        for j in range(6):
            x,y = (i-7.5)*.178,1.085+j*.174
            m = WOOD if (i//4+j//3)%2 else FABRIC
            loft(r,"carton",[[(x+a*u,y+a*v,z) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
                 for z,a in ((-1.128,.087),(-1.073,.081),(-1.012,.037))],m,top_mat=CREAM)
    for s in SIDES:
        box(r,"desk_leg",s*1.192,.485,-.252,.132,.737,1.095,TILE)
        box(r,"foot",s*1.192,.166,-.25,.211,.078,1.141,DARK)
    box(r,"backboard",0,.569,-.794,2.419,.566,.094,ALLOY)
    for i in range(4):
        x = -.994+.084*i
        wire(r,[(x,.84,.025),(x+.093,.63,-.058),(x+.231,.436+.026*i,-.268),
             (x+.561,.373+.027*i,-.449),(x+.681,.619,-.761)],.013,INK if i!=1 else BRASS)
    for i in range(5):
        box(r,"vent",.716,.411+.062*i,-.741,.453,.031,.028,INK)
    slab(r,"console",0,.816,-.256,2.634,.096,1.25,.083,WOOD)
    box(r,"lip",0,.873,.365,2.48,.055,.031,BRASS)
    for s in SIDES:
        x = .802*s
        slab(r,"turntable",x,.912,-.151,.754,.092,.726,.037,NAVY)
        drum(r,"platter",x,-.15,1.001,1.042,.292,STEEL,24)
        drum(r,"mat",x,-.15,1.038,1.054,.272,RUBBER if s<0 else ALLOY,24)
        if s<0:
            vinyl(r,x,1.054,-.15,.269,BRASS)
        else:
            for a in (.121,.209):
                arc(r,"ring","y",1.055,.009,a,a,-.15,0,358,.008,INK,20,x)
        drum(r,"pivot",x+.289,-.403,1.002,1.137,.042,ALLOY,10)
        wire(r,[(x+.29,1.12,-.405),(x+.324,1.111,-.248),(x+.301,1.116,-.126),
                (x+.213,1.1,-.068)],.012,STEEL,6)
        chunk(r,"pickup",(x+.214,1.096,-.068),(.06,.029,.041),(0,28,0),CREAM)
        for k in range(3):
            box(r,"key",x-.331+k*.065,1.015,.158,.051,.035,.05,BRASS if k==1 else STEEL)
    slab(r,"mixer",0,.912,-.103,.804,.108,.863,.025,DARK)
    for i in range(9):
        x = (i-4)*.083
        box(r,"slot",x,1.021,.067,.022,.012,.401,INK)
        box(r,"slider",x,1.042,.069+.151*sin(i*8),.065,.044,.035,CREAM if i!=6 else BRASS)
        for j in range(3):
            drum(r,"knob",x,-.204-.084*j,1.018,1.062,.026,(STEEL,TILE,BRASS)[j],7)
    panel(r,"bridge",0,1.098,-.579,.841,.356,.211,.034,ALLOY)
    for s in SIDES:
        disc(r,s*.198,1.054,-.428,.015,.021,BRASS,7)
        gauge(r,s*.198,1.114,-.46,.771*s,.315)
    # Pantograf z dwiema sprężynami, przewód i pończocha na drucianym kole.
    drum(r,"mount",-.477,.283,.912,1.09,.053,INK,10)
    joints = [(-.477,1.074,.283),(-.773,1.693,.334),(-.201,1.45,.483)]
    for a,b in zip(joints,joints[1:]):
        for k in SIDES:
            rod(r,"arm",(a[0],a[1]+.029*k,a[2]),(b[0],b[1]+.029*k,b[2]),.014,STEEL,6)
    for x,y,z in joints:
        disc(r,x,y,z-.039,.049,.078,INK,10)
        disc(r,x,y,z+.035,.021,.015,BRASS,7)
    wire(r,[(-.477,.879,.331),(-.602,1.215,.35),(-.779,1.725,.36),
            (-.63,1.579,.397),(-.201,1.432,.473)],.009,INK)
    microphone(r,-.201,1.239,.484)
    wire(r,[(-.201,1.272,.478),(-.122,1.254,.568),(-.125,1.352,.611)],.009,STEEL)
    disc(r,-.125,1.406,.608,.104,.01,FABRIC,18)
    loop(r,-.125,1.406,.613,.107,.107,.009,INK)
    for i in range(-3,4):
        h = (.0107-(i*.027)**2)**.5
        strip(r,-.125+i*.027,1.406-h,.614,0,2*h,.006,DARK,.008)
    drum(r,"lamp_base",1.155,-.689,.91,.971,.106,INK)
    wire(r,[(1.155,.958,-.689),(1.205,1.343,-.68),(1.127,1.526,-.588),(.922,1.56,-.41)],.019,BRASS,7)
    lathe(r,"shade",.922,1.388,-.41,[(0,.166),(.038,.166),(.149,.061),(.182,.054)],TILE,14,{0:BRASS})
    drum(r,"bulb",.922,-.41,1.349,1.394,.108,AMBER,12,.139)
    mug(r,.524,.912,.282,CREAM)
    for i in range(5):
        rod(r,"pencil",(.524+.013*(i-2),.926,.282),(.524+.03*(i-2),1.217+.04*cos(i*3),.269+.038*sin(i)),
            .009,(BRASS,RUST,WOOD)[i%3],6)
    wire(r,[(1.49*i/8,1.647+.168*(i/8)**2,-.862) for i in range(-8,9)],.012,BRASS)
    for i,x in enumerate((-1.247,-.989,-.628,-.219,.043,.363,.753,1.149)):
        y = 1.647+.168*(x/1.49)**2
        chunk(r,"page",(x,y-.128,-.851),(.203,.262,.011),(0,0,9*cos(i*7)),CREAM if i%2 else PAPER)
        box(r,"peg",x,y,-.854,.04,.074,.042,WOOD)
        for k in range(i%3+2):
            box(r,"dash",x-.008,y-.08-.035*k,-.844,.131-k*.016,.01,.008,ALLOY)
    box(r,"base",0,2.301,1.061,.427,.078,.297,ALLOY)
    disc(r,0,2.439,.901,.161,.316,INK,16)
    disc(r,0,2.439,1.208,.133,.071,STEEL,16)
    disc(r,0,2.439,1.271,.105,.029,WHITE,16)
    for s in SIDES:
        for i in range(6):
            box(r,"vent",s*(.45+i*.122),2.156,1.298,.062,.059,.022,INK)


def valve(r,x,y,z):
    lathe(r,"valve",x,y,z,[(0,.051),(.063,.052),(.085,.04),(.198,.044),
          (.225,.032),(.244,.009)],ALLOY,9,{0:INK,1:BRASS,3:STEEL})
    drum(r,"filament",x,z,y+.124,y+.151,.047,AMBER,9)


@model((-.32,.244,1),7000)
def radio_rack(r):
    for y in (.079,.621,1.269,1.819):
        slab(r,"shelf",0,y-.079,-.005,2,.079,.89,.048,ALLOY)
        box(r,"trim",0,y-.036,.438,1.877,.035,.024,BRASS)
    for s in SIDES:
        for k in SIDES:
            box(r,"angle",s*.923,.92,k*.353,.082,1.788,.082,NAVY)
            for i in range(7):
                box(r,"hole",s*.923,.167+i*.241,k*.394,.03,.067,.014,INK)
        x = s*.441
        box(r,"receiver",x,.307,-.057,.836,.456,.655,WOOD if s<0 else TILE,.027)
        panel(r,"cloth",x-.162,.307,.277,.398,.374,.043,.041,INK)
        for k in range(7):
            box(r,"grille",x-.314+k*.051,.306,.303,.026,.338,.023,BRASS if s<0 else FABRIC)
        panel(r,"tuning",x+.204,.367,.278,.303,.191,.036,.018,CREAM)
        for k in range(8):
            box(r,"tick",x+.089+k*.031,.394,.296,.009,.038+.029*(k%2),.01,DARK)
        for k in SIDES:
            knob(r,x+.197+.085*k,.19,.276,k*.93,.044)
        x = .433*s
        box(r,"tape",x,.892,-.036,.834,.542,.614,ALLOY if s>0 else NAVY,.024)
        for k in SIDES:
            u = x+k*.194
            disc(r,u,.952,.262,.181,.045,INK,14)
            disc(r,u,.952,.302,.168,.026,STEEL if s>0 else CREAM,16)
            for i in range(3):
                a = i*tau/3+u*5
                disc(r,u+.091*cos(a),.952+.091*sin(a),.324,.052,.012,DARK,9)
            disc(r,u,.952,.325,.034,.037,BRASS,8)
        wire(r,[(x-.354,.907,.291),(x-.209,.752,.296),(x+.211,.752,.296),(x+.354,.902,.291)],.009,INK)
        for i in range(6):
            box(r,"transport",x-.189+i*.075,.705,.302,.062,.077,.098,PAPER if i!=1 else RUST)
    box(r,"scope",-.444,1.483,-.024,.82,.428,.649,TILE,.024)
    panel(r,"bezel",-.581,1.481,.302,.447,.36,.065,.074,INK)
    panel(r,"crt",-.581,1.481,.334,.386,.292,.034,.058,NAVY)
    wire(r,[(-.748+i*.014,1.481+.094*sin(i*.82),.352) for i in range(25)],.01,GREEN,5)
    for i in range(4):
        knob(r,-.265+.124*(i%2),1.407+.164*(i//2),.302,i*.63,.036)
    box(r,"patch",.428,1.496,-.042,.829,.454,.649,DARK)
    for j in range(3):
        for i in range(7):
            x,y = .111+i*.106,1.37+.117*j
            disc(r,x,y,.277,.036,.039,BRASS,8)
            disc(r,x,y,.31,.019,.016,INK,6)
    for i,m in enumerate((INK,STEEL,BRASS,RUST)):
        x = .111+i*.106
        wire(r,[(x,1.604,.317),(x,1.387,.363),(x+.079,1.301,.383),
                (x+.261,1.303,.403),(x+.318,1.37,.318)],.014,m)
    box(r,"radio",-.502,1.91,-.007,.685,.182,.519,NAVY)
    gauge(r,-.621,1.914,.254,-.54,.216)
    for k in range(3):
        knob(r,-.415+k*.091,1.908,.255,.56,.029)
    for i in range(5):
        valve(r,-.76+i*.126,1.95,-.036)
    slab(r,"tea_tin",.511,1.819,.146,.543,.133,.301,.024,TILE)
    box(r,"label",.511,1.889,.297,.313,.068,.012,CREAM)
    for i in range(4):
        valve(r,.315+.13*i,1.896,.153)
    wire(r,[(.402,1.809,-.261),(.402,1.946,-.261),(-.039,1.946,-.261),(.401,2.145,-.261),
            (.846,1.946,-.261),(.402,1.946,-.261)],.012,STEEL)
    wire(r,[(.401,2.14,-.262),(.39,2.194,-.26),(.462,2.193,-.26),(.467,2.168,-.26)],.009,STEEL)
    disc(r,.038,1.946,.069,.134,.149,BRASS,16)
    disc(r,.038,1.946,.214,.114,.021,PAPER,16)
    for k in SIDES:
        strip(r,.038,1.946,.237,k*.059,.072 if k>0 else .03,.014,INK)
        disc(r,.038+k*.102,2.072,.125,.054,.078,INK,10)
    wire(r,[(-.431,1.21,.404),(-.431,1.157,.403),(-.431,1.157,.288),(-.431,1.202,.274)],.012,BRASS)
    for s in SIDES:
        strip(r,.038+s*.087,1.822,.15,-s*.025,.058,.022,INK,.034)
    arc(r,"headphones","z",.353,.078,.159,.178,.999,0,180,.028,INK,12,-.431)
    for s in SIDES:
        box(r,"pad",-.431+s*.155,.941,.389,.072,.201,.114,RUBBER,.022)

def portrait(r,x,y,w,h,a,i):
    def point(u,v):
        return x+w*u*cos(a)-h*v*sin(a),y+w*u*sin(a)+h*v*cos(a)

    def cut(path,z,m):
        prism(r,"print",[point(u,v) for u,v in path],"z",z-.005,z+.005,m)

    m = PAPER if i%3 else CREAM
    path = [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]
    if i%5==1:
        path[1:2] = [(.196,-.5),(.5,-.276)]
        loft(r,"curl",[[(*point(u,v),.023+d) for u,v,d in
             ((.186,-.5,0),(.5,-.267,0),(.5,-.267,.01),(.186,-.5,.01))],
             [(*point(u,v),.08+d) for u,v,d in
             ((.461,-.48,0),(.488,-.453,0),(.488,-.453,.01),(.461,-.48,.01))]],m)
    cut(path,.028,m)
    if i==17:
        for v in (-.33,.33):
            cut([(-.16,v),(.18,v-.032),(.18,v+.026),(-.16,v+.048)],.036,WOOD)
        return
    cut([(-.427,-.284),(.406,-.284),(.406,.418),(-.427,.418)],.036,(FABRIC,ALLOY,WOOD)[i%3])
    ink = (NAVY,INK,DARK,RUST,TILE)[i%5]
    q = .074*sin(i*7)
    t = .042*cos(i*3)
    cut([(-.384,-.265),(-.317,-.149),(q-.084,-.064),(q-.071,.014),(q+.08,.014),
         (q+.089,-.064),(.307,-.144),(.38,-.265)],.044,ink)
    cut([(q+.147*cos(k*tau/10),.121+t+.176*sin(k*tau/10)) for k in range(10)],.045,ink)
    if i%3!=1:
        cut([(q-.172,-.055 if i%2 else .082),(q-.153,.238+t),(q-.034,.326+t),
             (q+.126,.261+t),(q+.17,.061),(q+.073,.173),(q-.116,.147)],.053,ink)


@model((.145,.096,1),9500)
def memorial_wall(r):
    rng = random.Random(710)
    box(r,"back",0,1.151,-.114,6.219,2.178,.097,NAVY)
    for i in range(41):
        box(r,"mesh",(i-20)*.15,1.144,-.077,.013,2.129,.034,ALLOY)
    for i in range(15):
        box(r,"mesh",0,.147+i*.144,-.072,6.17,.014,.028,STEEL)
    for s in SIDES:
        box(r,"web",s*3.114,1.15,-.027,.073,2.3,.26,RUST)
        for z in (-.142,.086):
            box(r,"rail",s*3.111,1.15,z,.178,2.298,.055,ALLOY)
        for y in (.072,2.228):
            box(r,"rail",0,y,-.066,6.145,.134,.21,DARK)
            box(r,"lip",0,y,.034,6.201,.066,.059,STEEL)
            box(r,"joint",s*3.042,y,.109,.274,.123,.051,WOOD)
            for k in SIDES:
                disc(r,s*3.044+k*.081,y,.129,.026,.031,STEEL,6)
    for k in range(4):
        x = (-2.228,-.916,.847,2.302)[k]
        y = (.211,.269,.327,.211)[k]
        box(r,"ledge",x,y-.024,.01,1.21,.048,.32,WOOD)
        for s in SIDES:
            box(r,"bracket",x+.453*s,y-.083,.041,.045,.134,.193,ALLOY)
    for j in range(4):
        for k in range(12):
            i = j*12+k
            x = (k-5.5)*.49+rng.uniform(-.041,.041)
            y = .601+j*.438+rng.uniform(-.025,.025)
            if i in (0,5,8,14,19,27,28,34):
                continue
            w = rng.uniform(.25,.369)
            h = rng.uniform(.293,.378)
            a = rng.uniform(-.151,.151)
            portrait(r,x,y,w,h,a,i)
            disc(r,x-.029,y+h*.405,-.073,.018,.137,BRASS if i%4 else STEEL,6)
    # Został tylko jaśniejszy prostokąt i ślady po czterech narożnikach.
    box(r,"trace",.735,1.039,-.022,.37,.391,.094,DARK)
    for s in SIDES:
        for k in SIDES:
            chunk(r,"tape",(.735+.165*s,1.039+.181*k,.027),(.117,.044,.014),(0,0,-38*s*k),FABRIC)
    for x,y in ((-2.69,.756),(-1.682,1.163),(2.249,1.618)):
        disc(r,x,y,-.074,.022,.176,STEEL,6)
        loop(r,x,y-.054,.091,.063,.06,.008,BRASS,10)
        for s in SIDES:
            strip(r,x+.031*s,y-.103,.095,.044*s,-.152,.019,STEEL)
            for j in range(2):
                strip(r,x+.069*s,y-.22-j*.029,.095,.035*s,-.011,.016,STEEL)
    for x,y in ((-.289,.786),(2.941,1.172),(-1.488,2.08),(1.957,1.244)):
        disc(r,x,y,-.077,.025,.173,BRASS,6)
        for s in SIDES:
            shape(r,x,y,.087,[(s*u,v) for u,v in ((0,.009),(.061,-.028),(.121,-.323),
                 (.077,-.267),(.049,-.326),(-.01,-.057))],RUST if x<0 else INK)
    for x,y in ((-1.228,1.439),(1.229,.617)):
        box(r,"id",x,y,.028,.372,.226,.018,CREAM)
        box(r,"frame",x-.091,y,.042,.127,.17,.016,NAVY)
        disc(r,x-.091,y+.017,.046,.039,.014,WOOD,8)
        for i in range(3):
            strip(r,x+.009,y-.057+i*.057,.039,.119,.003,.014,ALLOY,.008)
        disc(r,x+.088,y+.09,-.074,.014,.126,STEEL,6)
    box(r,"lighter",-2.354,.279,.081,.087,.136,.045,STEEL)
    box(r,"seam",-2.354,.308,.085,.092,.01,.052,INK)
    box(r,"drawing",-.736,1.49,.029,.407,.387,.019,PAPER)
    disc(r,-.736,1.648,-.075,.017,.127,BRASS,6)
    disc(r,-.849,1.577,.036,.044,.012,BRASS,9)
    for a,b,c,d in ((-.115,-.109,.222,0),(-.08,-.107,0,.115),(.082,-.108,0,.118),
                    (-.111,0,.103,.086),(-.008,.086,.117,-.086),(-.02,-.102,0,.057)):
        strip(r,-.736+a,1.49+b,.041,c,d,.012,TILE,.008)


def candle(r,x,y,z,h,a,jar):
    if jar:
        lathe(r,"jar",x,y,z,[(0,a+.015),(.105,a+.018),(.126,a+.009),(.149,a+.014)],
              NAVY,8,{1:STEEL,2:BRASS},INK)
    lathe(r,"wax",x,y,z,[(.14 if jar else 0,a),(h-.022,a),(h,a*.89),(h-.011,a*.61)],
          CREAM,8,{1:PAPER},WOOD)
    for j in range(2):
        u = (-.53,.24)[j]*a
        rod(r,"drip",(x+u,y+h-.014,z+a*(.78+j*.127)),
            (x+u,y+h*(.63+.166*j),z+a*(.841+j*.12)),.012,PAPER,5,.008)
    drum(r,"wick",x,z,y+h-.012,y+h+.035,.008,INK,5)
    form(r,"flame",x,z,[(y+h+.012,.011,.01,0),(y+h+.041,.025,.023,0),
         (y+h+.106,.004,.004,.022*sin(x*5))],AMBER,6)


@model((.19,.315,1),9500)
def memorial_altar(r):
    rng = random.Random(619)
    for i in range(3):
        w,d = 6.8-.188*i,.7-.21*i
        for a,b in ([(-w/2,2.19),(2.72,w/2)] if i==2 else [(-w/2,w/2)]):
            slab(r,"riser",(a+b)/2,.156*i,-.105*i,b-a-.05,.14,d-.027,.039,NAVY)
            slab(r,"board",(a+b)/2,.156*i+.135,-.105*i,b-a,.021,d,.029,WOOD)
        for k in range(10):
            if i==2 and k==8:
                continue
            disc(r,(k-4.5)*(w-.32)/9,.156*i+.081,.325-.21*i,.017,.021,BRASS,6)
    rows = ((-2.98,-2.661,-2.448,-2.21,-1.85,-1.388,-1.17,-.954,-.629,-.371,-.12,
             .245,.439,.682,1.153,1.43,1.639,1.894,2.084,2.853),
            (-2.768,-2.426,-1.529,-1.188,-.594,.306,.861,1.723,2.061,3.075),
            (-1.88,-1.638,-.895,.612,1.36))
    for j,row in enumerate(rows):
        for i,x in enumerate(row):
            jar = (i+j*3)%6==1
            h = .376 if x==-.371 else rng.uniform(.216 if jar else .099,.366-.064*j)
            candle(r,x,.468-.156*j,-.215+.228*j+rng.uniform(-.014,.014),h,rng.uniform(.041,.062),jar)
    # Para małych trzewików, zawiązane sznurówki i podeszwy.
    for s in SIDES:
        x = -2.539+s*.102
        form(r,"sole",x,.245,[(.156,.079,.098,0),(.186,.084,.104,0)],RUBBER,10)
        form(r,"shoe",x,.245,[(.181,.081,.101,0),(.23,.079,.097,0),
             (.255,.069,.077,-.013),(.28,.063,.054,-.047),(.334,.068,.062,-.045)],WOOD,10)
        drum(r,"cuff",x,.2,.324,.351,.073,CREAM,10)
        drum(r,"inside",x,.2,.344,.355,.053,INK,10)
        for k in range(3):
            rod(r,"lace",(x-.039,.251+k*.014,.298-k*.022),(x+.039,.251+k*.014,.298-k*.022),.007,PAPER,5)
    lathe(r,"helmet",2.452,.312,.019,[(0,.209),(.029,.231),(.044,.204),(.14,.183),
          (.207,.137),(.246,.066)],FABRIC,16,{0:INK,1:BRASS})
    for s in SIDES:
        wire(r,[(2.452+s*.069,.334,.194),(2.452+s*.057,.474,.167),
                (2.452+s*.029,.559,.054)],.014,WOOD)
    box(r,"harmonica",-.329,.187,.241,.412,.062,.141,STEEL,.013)
    for i in range(10):
        box(r,"reed",-.499+i*.038,.187,.311,.024,.032,.011,INK)
    for s in SIDES:
        x = .104+s*.094
        arc(r,"lens","y",.169,.027,.081,.062,.245,0,359,.009,BRASS,12,x)
        rod(r,"arm",(x+.076*s,.177,.225),(x+.036*s,.163,.154),.008,INK,5)
    rod(r,"bridge",(.084,.176,.24),(.124,.176,.24),.009,BRASS,6)
    drum(r,"token",.988,.238,.156,.176,.073,BRASS,10)
    drum(r,"stamp",.988,.238,.17,.182,.042,RUST,8)
    for x in (-2.039,.028,1.317):
        lathe(r,"vase",x,.312,.019,[(0,.066),(.111,.078),(.165,.042),(.181,.056)],ALLOY,9,{2:BRASS})
        for i in range(3):
            u,y = x+(i-1)*.112,.765-.089*abs(i-1)+.022*sin(x*i)
            rod(r,"stem",(x,.478,.02),(u,y,.025),.006,STEEL,5)
            rod(r,"leaf",((x+u)/2,(y+.478)/2,.023),(u+.05,.638,.03),.02,TILE,5,.003)
            for k in range(5):
                a = k*tau/5
                strip(r,u,y,.027,.079*cos(a),.079*sin(a),.04,CREAM if i==1 else STEEL)
            disc(r,u,y,.03,.027,.022,BRASS,6)
    slab(r,"carton",2.951,.156,.223,.48,.166,.228,.018,RUST)
    box(r,"label",2.951,.241,.335,.245,.097,.012,CREAM)
    for i in range(5):
        for s in SIDES:
            drum(r,"spare",2.951+(i-2)*.084,.222+s*.047,.314,.392+.012*sin(i*4+s),.038,PAPER,8)

def spring(r,x,y,z,a,h,m):
    wire(r,[(x+a*cos(i*pi/5),y+h*i/32,z+a*sin(i*pi/5)) for i in range(33)],a*.201,m,5)


def cap(r,x,y,z,m):
    lathe(r,"crown",x,y,z,[(0,.035),(.009,.036),(.015,.028)],m,12,{1:STEEL})
    for j in range(6):
        a = j*pi/3
        chunk(r,"crimp",(x+.033*cos(a),y+.005,z+.033*sin(a)),(.011,.01,.012),(0,-j*60,0),m)


@model((.389,.363,1),6500)
def booth_sofa(r):
    for s in SIDES:
        for k in SIDES:
            x,z = 1.091*s,.307*k
            drum(r,"shoe",x,z,0,.026,.098,ALLOY,10)
            spring(r,x,.021,z,.078,.131,RUST)
            drum(r,"plate",x,z,.141,.171,.098,STEEL,10)
    slab(r,"skirt",0,.161,0,2.526,.124,.882,.042,WOOD)
    slab(r,"welt",0,.232,0,2.565,.032,.909,.038,BRASS)
    box(r,"frame",0,.641,-.356,2.512,.767,.228,DARK,.056)
    for s,m in ((-1,NAVY),(1,TILE)):
        x = .523*s
        # Poduszka zachowuje płaskie siedzisko na 45 cm.
        loft(r,"seat",[[(x+(.521-sh)*u,y,.114+(.351-sh)*v) for u,v in
             ((-.88,-1),(.88,-1),(1,-.82),(1,.82),(.88,1),(-.88,1),(-1,.82),(-1,-.82))]
             for y,sh in ((.277,.044),(.313,.011),(.35,0),(.368,0),(.419,.012),(.45,.059))],
             m,face_mat=lambda j,i:BRASS if j==2 else None)
        box(r,"back",x,.724,-.254,1.043,.608,.079,m,.036)
        box(r,"headrest",x,.97,-.291,1.041,.16,.286,m,.052)
        for j in range(4):
            for i in range(5-j%2):
                u,y = x+(i-2+j%2*.5)*.198,.531+j*.111
                loft(r,"tuft",[[(u+b*w,y+c*h,z) for b,c in ((0,-1),(1,0),(0,1),(-1,0))]
                     for w,h,z in ((.1,.111,-.221),(.084,.092,-.174),(.037,.045,-.153))],m)
                if j%2==0 and i<4:
                    disc(r,u+.099,y,-.217,.019,.052,BRASS,8)
        x = s*1.173
        box(r,"arm",x,.487,.067,.254,.507,.773,m,.047)
        box(r,"top",x,.747,.057,.246,.132,.789,WOOD,.046)
        panel(r,"end",x,.49,.451,.16,.354,.021,.047,BRASS)
        panel(r,"inset",x,.49,.462,.119,.306,.018,.036,RUST)
        for y in (.39,.592):
            disc(r,x,y,.468,.016,.012,STEEL,7)
        for j in range(6):
            disc(r,s*(.092+.165*j),.195,.438,.013,.018,BRASS,6)
        rod(r,"piping",(s*1.034,.448,-.202),(s*1.034,.924,-.202),.014,BRASS,8)
    # Poszarpany szew po lewej i szwy łaty na prawym siedzisku.
    shape(r,-.736,.362,.462,[(-.136,.045),(-.064,.026),(.008,.066),(.122,.04),(.073,.004),
          (.109,-.036),(-.012,-.056),(-.104,-.027)],INK)
    wire(r,[(-.831+.176*j/26,.36+.044*sin(j*pi/4),.456-.032*cos(j*pi/4)) for j in range(27)],.008,STEEL)
    chunk(r,"patch",(.737,.457,.219),(.337,.018,.222),(0,11,0),FABRIC)
    for i in range(7):
        for s in SIDES:
            chunk(r,"seam",(.737+.043*(i-3)+s*.017,.467,.219+s*.089-.008*(i-3)),
                  (.022,.009,.009),(0,11,0),CREAM)
    chunk(r,"patch",(-1.301,.517,.146),(.013,.169,.241),(8,0,0),FABRIC)
    for i in range(5):
        for s in SIDES:
            box(r,"thread",-1.309,.516+s*.067-.006*i,.066+.042*i,.008,.01,.021,CREAM)
    for i in range(4):
        chunk(r,"wear",(-.386+.064*i,.45,.316-.02*i),(.041+.014*sin(i*5),.009,.019+.009*cos(i*4)),(0,-18+7*i,0),FABRIC)
    lathe(r,"tray",1.173,.813,.202,[(0,.087),(.039,.103),(.05,.101),(.05,.086),(.012,.076)],STEEL,14,cap=INK)
    for x,z,m in ((1.142,.177,TILE),(1.205,.222,BRASS)):
        cap(r,x,.825,z,m)


def scratch(r,x,z,dx,dz,w=.009):
    beam(r,"scratch",(x,.761,z),(x+dx,.761,z+dz),w,.008,CREAM)


@model((.41,.84,1),3800)
def booth_table(r):
    slab(r,"foot",0,0,0,1.102,.062,.589,.112,INK)
    slab(r,"plate",0,.056,0,.939,.042,.511,.083,ALLOY)
    lathe(r,"piston",0,.091,0,[(0,.197),(.042,.196),(.085,.136),(.359,.136),(.374,.172),
          (.433,.171),(.433,.089),(.543,.089),(.564,.165),(.586,.164)],STEEL,18,
          {0:BRASS,1:ALLOY,2:NAVY,3:INK,4:BRASS,5:INK,7:ALLOY,8:INK})
    for s in SIDES:
        for k in SIDES:
            drum(r,"nut",s*.344,k*.162,.093,.132,.039,STEEL,6)
        beam(r,"brace",(s*.091,.569,0),(s*.507,.676,0),.09,.058,ALLOY)
    wire(r,[(.111,.388,.046),(.255,.39,.062),(.308,.161,.076),(.316,.093,.092)],.021,RUBBER)
    slab(r,"apron",0,.656,0,1.526,.049,.743,.095,RUST)
    slab(r,"edge",0,.696,0,1.6,.026,.8,.087,BRASS)
    slab(r,"panel",0,.717,0,.81,.037,.77,.037,INK)
    # Gniazda w bocznych kasetach blatu. Szklanki wystają 26 mm ponad panel.
    box(r,"surface",0,.754,0,.782,.012,.711,TILE)
    for s in SIDES:
        x = s*.562
        z = -.153*s
        slab(r,"inlay",x,.717,.179*s,.338,.043,.35,.017,NAVY)
        outline = [(-.15,-.171),(.15,-.171),(.169,-.15),(.169,.146),(.147,.168),
                   (-.147,.168),(-.169,.145),(-.169,-.153)]
        prism(r,"holder",[(x+u,-.175*s+v) for u,v in outline],"y",.716,.728,ALLOY)
        drum(r,"socket",x,z,.724,.736,.114,RUBBER,16)
        lathe(r,"tumbler",x,.73,z,[(0,.076),(.046,.091),(.056,.091),(.056,.079),(.013,.065)],
              STEEL,16,{1:CREAM,2:PAPER,3:ALLOY},NAVY)
        for k in range(4):
            disc(r,s*(.398+k*.092),.709,.392,.011,.013,INK,7)
        for i in range(4):
            box(r,"breaker",.449*s,.764,.074*s+i*.069*s,.062,.015,.04,BRASS if i==2 else RUBBER)
    for s in SIDES:
        scratch(r,.065*s,-.203,.006,.395)
        scratch(r,-.205,s*.066,.413,-.005)
    for i,j in ((-1,-1),(0,0),(1,0),(-1,1)):
        for s in SIDES:
            scratch(r,i*.132-.038,j*.129-.041*s,.077,.083*s)
    for i,j in ((0,-1),(-1,0),(1,1)):
        arc(r,"circle","y",.761,.009,.046,.048,j*.13,4,347,.009,CREAM,11,.131*i)
    for i,(x,z) in enumerate(((-.298,-.172),(-.269,.124),(-.191,.282),(.284,.223),(.3,-.153),
                              (.083,-.274),(.222,-.248),(-.348,.042),(.302,.046))):
        if i%2:
            cap(r,x,.754,z,RUST if i==3 else BRASS)
        else:
            drum(r,"token",x,z,.755,.765,.043,BRASS,12)
            drum(r,"stamp",x,z,.761,.77,.027,WOOD,8)
    for i in range(3):
        chunk(r,"deck",(.604,.763+i*.007,.164),(.141,.009,.207),(0,11-i*7,0),CREAM if i!=1 else RUST)
    chunk(r,"back",(.604,.782,.164),(.117,.008,.179),(0,-3,0),TILE)
    chunk(r,"mark",(.604,.786,.164),(.047,.006,.047),(0,42,0),BRASS)

@model((.44,.318,1),8500)
def jukebox(r):
    slab(r,"foot",0,0,0,.934,.106,.699,.071,INK)
    slab(r,"rim",0,.094,0,.94,.045,.681,.059,BRASS)
    slab(r,"box",0,.128,-.017,.917,.724,.636,.049,WOOD)
    panel(r,"baffle",0,.473,.284,.814,.663,.048,.077,NAVY)
    # Obudowa z giętej sklejki. Przednia część pod łukiem jest otwarta na wysuwak.
    profile = [(-.455,.829),(.455,.829)]+[(.455*cos(i*pi/20),1.344+.456*sin(i*pi/20)) for i in range(21)]
    prism(r,"cabinet",profile,"z",-.333,-.127,RUST)
    arc(r,"arch","z",.031,.355,.454,.45,1.343,0,180,.121,WOOD,22)
    arc(r,"lining","z",-.114,.037,.348,.344,1.343,0,180,.06,BRASS,20)
    for s in SIDES:
        box(r,"jamb",s*.394,1.077,.036,.122,.543,.347,WOOD)
        box(r,"column",s*.382,.51,.301,.104,.699,.082,RUST,.02)
        for y in (.212,.743):
            box(r,"collar",s*.38,y,.308,.131,.054,.084,BRASS)
        for i in range(5):
            box(r,"gill",s*.457,.316+i*.07,-.091,.02,.031,.311,INK)
        for y in (.311,.706):
            disc(r,s*.376,y,.339,.022,.018,BRASS,8)
        for j in range(4):
            chunk(r,"tape",(s*.457,.968+j*.049,.013),(.014,.029,.237),(7+j*3,0,0),
                  RUBBER if j!=2 else FABRIC)
    for a,t,m in ((.429,.019,AMBER),(.383,.016,VIOLET),(.343,.011,BRASS)):
        wire(r,[(a,.99,.224)]+[(a*cos(i*pi/26),1.344+a*sin(i*pi/26),.224) for i in range(27)]
             +[(-a,.99,.224)],t,m,8)
    for i in range(7):
        a = i*pi/6
        beam(r,"clip",(.318*cos(a),1.344+.318*sin(a),.237),(.458*cos(a),1.344+.458*sin(a),.237),
             .031,.019,STEEL,up=(0,0,1))
    # Stos płyt, jedna wysunięta pod głowicę.
    for i in range(4):
        z = .076 if i<3 else .138
        y = 1.012+i*.083
        slab(r,"tray",0,y,z,.581,.027,.384,.048,ALLOY)
        vinyl(r,-.041,y+.027,z,.182,(TILE,CREAM,BRASS,CREAM)[i])
        for s in SIDES:
            box(r,"runner",s*.31,y+.011,.061,.066,.037,.307,BRASS)
        box(r,"handle",.051,y+.01,z+.194,.17,.018,.012,CREAM)
    drum(r,"pivot",.227,.09,1.272,1.486,.033,STEEL,10)
    wire(r,[(.227,1.452,.094),(.192,1.459,.161),(.115,1.424,.224),(.103,1.337,.236)],.014,BRASS,7)
    chunk(r,"needle",(.096,1.33,.236),(.066,.043,.039),(0,17,0),INK)
    disc(r,0,1.49,-.141,.135,.041,DARK,18)
    for i in range(9):
        x = (i-4)*.024
        box(r,"meter",x,1.49,-.091,.013,.046+.118*abs(sin(i*2)),.022,AMBER if i%3 else VIOLET)
    slab(r,"console",0,.787,.006,.93,.201,.677,.046,TILE)
    panel(r,"keyboard",0,.889,.316,.681,.186,.038,.019,INK)
    for j in range(2):
        for i in range(9-j):
            x,y = (i-4+j*.5)*.069,.849+j*.079
            disc(r,x,y,.329,.031,.017,BRASS,12)
            disc(r,x,y,.341,.023,.013,CREAM if (i+j)%4 else INK,10)
    for s in SIDES:
        disc(r,s*.389,.88,.329,.043,.02,STEEL,12)
        disc(r,s*.389,.88,.344,.031,.013,DARK,10)
    # Membrana z obicia siodełka i nitów na jego obwodzie.
    disc(r,-.062,.484,.3,.25,.02,INK,24)
    arc(r,"bezel","z",.323,.024,.247,.247,.484,0,359,.023,BRASS,26,-.062)
    seat = [(-.061,-.19),(-.082,-.064),(-.169,.049),(-.174,.115),(-.12,.166),
            (-.051,.16),(0,.14),(.061,.164),(.138,.153),(.18,.091),(.15,.021),
            (.076,-.073),(.046,-.186),(0,-.213)]
    loft(r,"leather",[[(-.062+u*a,.484+v*a,z) for u,v in seat]
         for z,a in ((.314,1),(.341,.896),(.353,.642))],RUST,top_mat=WOOD,
         face_mat=lambda j,i:ALLOY if j==0 else None)
    for u,v in seat:
        disc(r,-.062+u*.881,.484+v*.881,.333,.009,.017,BRASS,6)
    for j in range(5):
        strip(r,-.109+.024*j,.505,.354,0,.054+.013*cos(j*3),.011,RUST,.009)
    panel(r,"cashbox",.249,.493,.309,.143,.415,.041,.016,ALLOY)
    box(r,"slot",.249,.615,.329,.092,.028,.019,INK)
    box(r,"latch",.248,.489,.332,.092,.046,.026,STEEL)
    padlock(r,.249,.411,.332)
    # Wgniecenie na prawej ściance pod wybierakiem.
    ring = [(-.203,-.079),(-.082,-.119),(.142,-.101),(.201,-.034),(.172,.08),
            (.048,.114),(-.154,.093),(-.219,.023)]
    loft(r,"dent",[[(x,.748+v*scale,-.026+u*scale) for u,v in ring]
         for x,scale in ((.452,1),(.476,.87),(.478,.536),(.462,.333))],
         ALLOY,top_mat=DARK,face_mat=lambda j,i:STEEL if j==2 else None)
    for i in range(4):
        strip(r,-.388+i*.019,.591+.031*cos(i*4),.343,.012,.049,.008,WOOD,.011)
        chunk(r,"scar",(.481,.784+.012*i,-.102+.053*i),(.008,.009,.059),(17,0,0),RUST)


def amplifier(r,x,z,m):
    box(r,"amp",x,.669,z,.739,.739,.58,INK,.037)
    panel(r,"speaker",x,.644,z+.287,.667,.536,.038,.032,m)
    for s in SIDES:
        disc(r,x+s*.158,.639,z+.299,.146,.028,INK,16)
        disc(r,x+s*.158,.639,z+.317,.116,.022,DARK,14)
        disc(r,x+s*.158,.639,z+.331,.047,.021,ALLOY)
        for j in SIDES:
            panel(r,"corner",x+.314*s,.659+j*.305,z+.298,.094,.12,.044,.017,STEEL)
    for s in SIDES:
        box(r,"grille",x+s*.299,.638,z+.322,.043,.423,.064,STEEL)
    for i in range(7):
        box(r,"cloth",x,.449+i*.059,z+.351,.586,.009,.011,ALLOY)
    if m==WOOD:
        strip(r,x+.076,.48,z+.357,.15,.247,.037,CREAM,.013)
        strip(r,x+.081,.706,z+.364,.163,-.14,.033,FABRIC,.014)
    else:
        for i in range(3):
            strip(r,x-.252+.061*i,.917,z+.306,.046,.057,.024,BRASS)
    panel(r,"control",x,.965,z+.287,.517,.112,.033,.016,WOOD)
    for i in range(5):
        disc(r,x-.19+i*.09,.967,z+.298,.027,.029,CREAM if i==3 else INK,8)
    disc(r,x+.216,.969,z+.301,.012,.013,AMBER,6)
    wire(r,[(x+u,y,z) for u,y in ((-.143,1.034),(-.116,1.091),(.112,1.091),(.145,1.034))],.018,RUBBER)


def guitar(r,x,z):
    body = [(-.119,0),(-.216,.056),(-.231,.149),(-.191,.247),(-.129,.305),
            (-.126,.361),(-.165,.476),(-.119,.576),(-.067,.534),(-.019,.455),
            (.089,.456),(.192,.55),(.168,.389),(.124,.313),(.224,.211),(.239,.114),(.176,.028),(.098,0)]
    loft(r,"body",[[(x+u*a,.303+v*a+.263*(1-a),z+d) for u,v in body]
         for d,a in ((-.063,.95),(-.046,1),(.048,1),(.072,.947))],TILE,
         face_mat=lambda j,i:CREAM if j==2 else None)
    shape(r,x,.303,z+.074,[(-.13,.124),(-.13,.179),(.09,.383),(.126,.427),(.085,.292),
          (.158,.149),(.101,.096),(.013,.161)],CREAM)
    box(r,"neck",x,1.116,z+.028,.098,.867,.096,WOOD)
    box(r,"board",x,1.101,z+.076,.089,.799,.018,INK)
    shape(r,x,1.497,z+.028,[(-.044,-.017),(-.078,.167),(.08,.247),(.061,.021),(.042,-.018)],BRASS,.096)
    for i in range(14):
        box(r,"fret",x,.761+.031*i+.0017*i*i,z+.086,.093,.008,.01,STEEL)
    for y in (.515,.599,.677):
        box(r,"pickup",x,y,z+.082,.142,.037,.024,INK)
    for i in range(6):
        u = (i-2.5)*.014
        v = -.093 if i<3 else .093
        y = 1.553+(i%3)*.06
        wire(r,[(x+u,.511,z+.093),(x+u,1.503,z+.097),(x+v*.655,y,z+.082)],
             .004 if i!=1 else .006,STEEL if i!=1 else BRASS,4)
        rod(r,"peg",(x+v*.51,y,z+.041),(x+v,y,z+.041),.013,STEEL,6,.02)
    for j in range(3):
        disc(r,x+.092+j*.033,.425+j*.036,z+.067,.016,.027,BRASS,8)
    wire(r,[(x-.203,.3,z-.071),(x,.647,z-.084),(x+.19,.3,z-.073)],.022,ALLOY,6)
    box(r,"rest",x,.609,z-.064,.199,.051,.056,RUBBER)


@model((.238,.268,1),9000)
def bar_stage(r):
    for i in range(4):
        pallet(r,(i-1.5)*.984,0,0,.974,.238,2.1)
    slab(r,"deck",0,.233,0,4,.054,2.2,.119,BRASS)
    slab(r,"rug",0,.278,0,3.737,.022,2.14,.083,RUST)
    for k in SIDES:
        box(r,"selvage",k*1.791,.301,0,.046,.01,2.042,FABRIC)
        box(r,"pole",k*1.869,1.417,-.968,.09,2.291,.109,ALLOY)
        for i in range(19):
            chunk(r,"fringe",((i-9)*.181,.299,k*1.052),(.071,.011,.078),(0,9*sin(i),0),CREAM)
    rod(r,"rail",(-1.967,2.562,-.968),(1.967,2.562,-.968),.038,BRASS,10)
    for i,m in enumerate((NAVY,FABRIC,TILE,WOOD,NAVY)):
        rings = []
        for j in range(11):
            x = -.354+(i-2)*.73+j*.071
            z = -.949+.104*(j%2)
            hem = .373+.029*sin(j*4+i)+.021*i
            rings.append([(x+b,y,z+d) for b,y,d in ((0,2.537,0),(.025,1.71,.031),
                (.009,hem+.092,.053),(.007,hem,.058),(.007,hem,.034),
                (.009,hem+.092,.029),(.025,1.71,.007),(0,2.537,-.024))])
        loft(r,"blanket",rings,m,face_mat=lambda j,k:CREAM if k==2 or j==1 else None)
        for j in range(3):
            box(r,"loop",(i-2)*.73+(j-1)*.274,2.512,-.949,.046,.124,.083,WOOD)
    points = []
    for i in range(17):
        x = (i-8)*.233
        y = 2.463-.324*abs(sin(i*pi/8))
        z = -.744+.057*sin(i*.7)
        points.append((x,y,z))
        if i%8==0:
            rod(r,"hook",(x,2.55,-.969),(x,y,z),.014,STEEL,6)
        else:
            drum(r,"socket",x,z,y-.074,y+.009,.032,INK,7)
            lathe(r,"bulb",x,y-.191,z,[(0,.022),(.049,.061),(.084,.052),(.126,.022)],
                  AMBER if (i%3 or i==6) else VIOLET,8)
    wire(r,points,.012,RUBBER)
    amplifier(r,-1.446,-.222,NAVY)
    amplifier(r,1.424,-.309,WOOD)
    guitar(r,-1.269,.434)
    # Krzesło z giętych rurek.
    for s in SIDES:
        x = -.681+s*.206
        wire(r,[(x,.301,.205),(x,.741,.147),(x,.741,-.266),(x,.301,-.333)],.024,STEEL,6)
        rod(r,"back",(x,.696,-.269),(x,1.254,-.349),.023,STEEL,6)
    slab(r,"seat",-.681,.741,-.071,.512,.073,.476,.056,WOOD)
    panel(r,"back",-.681,1.156,-.327,.537,.243,.071,.047,TILE)
    for i in range(4):
        box(r,"slot",-.806+i*.083,1.151,-.289,.046,.151,.014,INK)
    # Wiadro, dwa garnki i talerz ze starej pokrywki.
    rod(r,"bucket",(.509,.598,.034),(.509,.598,.582),.252,NAVY,16,.294)
    disc(r,.509,.598,.565,.302,.048,STEEL,16)
    disc(r,.509,.598,.602,.273,.022,CREAM,16)
    arc(r,"band","z",.625,.011,.151,.151,.598,0,358,.021,RUST,14,.509)
    for s in SIDES:
        x = .494+s*.237
        z = .154+.129*s
        wire(r,[(x+.112*s,.3,z),(x+.112*s,.798,z),(x,.862,z),(x,.907,z)],.021,ALLOY,7)
        drum(r,"shoe",x+.112*s,z,.3,.332,.078,INK,8)
        lathe(r,"pot",x,.879,z,[(0,.132),(.032,.178),(.221,.189),(.25,.201)],ALLOY if s<0 else RUST,
              14,{0:INK,2:STEEL},PAPER)
        for k in SIDES:
            box(r,"handle",x+.19*k,1.054,z,.057,.032,.104,INK)
        rod(r,"stick",(x-.156,1.139,z-.089),(x+.142,1.138,z+.09),.012,WOOD,6)
        rod(r,"foot",(.509+s*.253,.302,.514),(.509+s*.208,.492,.479),.02,STEEL,6)
    drum(r,"pole",.917,-.176,.3,1.52,.019,STEEL,8)
    lathe(r,"cymbal",.917,1.419,-.176,[(0,.269),(.026,.245),(.057,.066),(.088,.037)],BRASS,16)
    drum(r,"foot",.917,-.176,.3,.34,.116,INK)
    # Statyw, przewód i setlista.
    drum(r,"base",-.199,.736,.3,.344,.176,INK,14,.13)
    drum(r,"mic_stand",-.199,.736,.334,1.694,.019,STEEL,8)
    drum(r,"clamp",-.199,.736,1.27,1.388,.033,RUBBER,8)
    rod(r,"boom",(-.424,1.477,.741),(.064,1.852,.752),.021,ALLOY,7)
    disc(r,-.199,1.655,.702,.057,.079,DARK)
    microphone(r,.064,1.821,.752)
    wire(r,[(.064,1.826,.751),(-.123,1.571,.757),(-.172,.832,.769),(-.202,.378,.791),
            (-.449,.313,.908),(-.782,.313,.766),(-.935,.313,.396),(-1.118,.317,.144),
            (-1.213,.597,.086)],.014,INK)
    box(r,"page",.443,.304,.891,.32,.009,.259,PAPER)
    for i in range(5):
        box(r,"line",.418,.31,.802+i*.043,.177+.059*sin(i*3),.009,.013,INK)
    for s in SIDES:
        chunk(r,"tape",(.443+s*.144,.309,.891+s*.11),(.088,.009,.035),(0,39,0),ALLOY)

if __name__=="__main__":
    H.main()
