"""Wagon linii 0 i pamiątki Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_tram.py -- [--only kz_tram_zero]
"""
import random
import sys
from math import cos, sin, tau, pi
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_tram"
model = H.model


def turned(r,x,z,levels,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y,z+a*sin(tau*i/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def shaft(r,x0,x1,y,z,a,m,n=10):
    rod(r,"axle",(x0,y,z),(x1,y,z),a,m,n)


def hoop(r,x,y,z,w,h,t,m,axis="z",n=12,sides=5):
    points = []
    for i in range(n+1):
        a = i*tau/n
        u,v = w*cos(a),h*sin(a)
        points.append({"x":(x,y+v,z+u),"y":(x+u,y,z+v),"z":(x+u,y+v,z)}[axis])
    wire(r,points,t,m,sides)


def bogies(r):
    for s in SIDES:
        box(r,"frame",0,.535,s*.518,8.78,.169,.128,DARK)
        for x in (-3.82,-1.62,1.62,3.82):
            box(r,"outrigger",x,.552,s*.792,.114,.098,.637,ALLOY)
    for x in (-2.82,2.82):
        drum(r,"pivot",x,0,.351,.59,.312,ALLOY)
        box(r,"bolster",x,.362,0,.39,.166,1.91,RUST)
        for d in SIDES:
            u = x+d*.515
            disc(r,u,.276,-.989,.073,1.978,STEEL)
            for s in SIDES:
                z = s*.681
                loft(r,"wheel",[[(u+a*cos(i*pi/6),.276+a*sin(i*pi/6),z+s*p) for i in range(12)]
                     for p,a in ((0,.276),(.047,.276),(.054,.253),(.161,.253),(.176,.206))],
                     RUST,top_mat=DARK,face_mat=lambda k,i: STEEL if k>0 else None)
                box(r,"journal",u,.288,s*.944,.226,.221,.197,ALLOY)
                disc(r,u,.276,s*1.03,.095,s*.051,DARK,6)
                disc(r,u,.276,s*1.074,.042,s*.024,BRASS,6)
        for s in SIDES:
            z = s*.96
            box(r,"side_frame",x,.411,z,1.48,.124,.144,ALLOY)
            box(r,"tie",x,.206,z,.932,.058,.094,RUST)
            for d in SIDES:
                u = x+d*.292
                wire(r,[(u+.075*cos(i*pi/2.5),.22+i*.012,z+.075*sin(i*pi/2.5))
                        for i in range(13)],.018,STEEL,3)
                box(r,"shoe",x+d*.813,.325,z*.83,.067,.227,.157,DARK)
                beam(r,"brake",(x+d*.69,.45,z),(x+d*.81,.399,z*.83),.06,.049,STEEL)
    slab(r,"resistors",-.37,.262,-.026,1.73,.362,1.41,.094,ALLOY)
    for i in range(9):
        box(r,"fin",-1.065+i*.174,.292,-.028,.051,.157,1.361,DARK)
    for s in SIDES:
        panel(r,"service",-.37,.45,s*.705,1.462,.239,.105,.043,INK)
        for i in range(7):
            box(r,"terminal",-.947+i*.193,.463,s*.765,.049,.153,.045,RUST if i==3 else STEEL)
        for j in range(3):
            wire(r,H.sag(-.04+j*.16,1.37+j*.13,.43,.582,s*.754,s*.513,.35-j*.055,6),
                 .028,RUBBER if j!=1 else RUST,4)
        box(r,"harness",1.454,.575,s*.52,.615,.108,.13,ALLOY)
        for i in range(3):
            box(r,"vent",s*4.08,.544,(i-1)*.43,.451,.143,.304,DARK)
        disc(r,s*4.04,.494,-.481,.053,.964,RUST)


# Obrzeża powtarzają łuk czół. Promień rośnie także po wewnętrznej stronie.
def corner(s,t,d):
    return [(s*(4.17+(.315+d)*cos(i*pi/6)),t*(.86+(.324+d)*sin(i*pi/6))) for i in range(4)]


def rim(d):
    return (corner(1,1,d)+corner(-1,1,d)[::-1]+corner(-1,-1,d)+corner(1,-1,d)[::-1])


def carriage(r):
    prism(r,"sole",rim(.006),"y",.584,.712,DARK)
    prism(r,"subfloor",rim(-.02),"y",.703,.733,INK)
    for j in range(-6,7):
        z = j*.168
        span = 4.475 if abs(j)<5 else 4.441 if abs(j)==5 else 4.389
        left = 4.506 if abs(j)<=3 else 4.448 if abs(j)==4 else span
        cut = ((j*31)%9-4)*.69
        for a,b in ((-left,cut-.004),(cut+.004,span)):
            box(r,"plank",(a+b)*.5,.738,z,b-a,.024,.161,WOOD if j!=-4 else RUST)
    for s in SIDES:
        for t in SIDES:
            for a,b,d,m in ((.603,.738,.035,ALLOY),(.724,1.365,0,TILE),(1.36,1.399,.025,BRASS),
                            (1.39,1.59,0,CREAM),(1.58,2.46,-.013,WOOD),(2.455,2.96,0,CREAM)):
                prism(r,"corner",corner(s,t,d)+corner(s,t,-.112)[::-1],"y",a,b,m)
        for y,h,d,z,m in ((.665,.136,.17,1.133,ALLOY),(1.071,.696,.115,1.126,TILE),
                          (.815,.042,.148,1.127,BRASS),(1.376,.057,.136,1.14,BRASS),
                          (1.49,.177,.125,1.12,CREAM),(1.562,.076,.187,1.146,WOOD),
                          (2.487,.074,.161,1.136,BRASS),(2.736,.451,.12,1.124,CREAM),
                          (2.875,.053,.178,1.144,TILE)):
            box(r,"belt",0,y,z*s,8.352,h,d,m)
        for j in range(6):
            x = (j-2.5)*1.62
            box(r,"mullion",x,2.036,1.133*s,.213,.906,.136,WOOD)
            box(r,"cover",x,2.02,1.202*s,.131,.865,.045,TILE)
            box(r,"stile",x,1.09,1.19*s,.072,.525,.028,TILE)
            for y in (1.292,2.391):
                disc(r,x,y,(1.196 if y<1.6 else 1.218)*s,.019,s*.018,BRASS,5)
        for j in range(5):
            x = (j-2)*1.62
            # Ramiak z ciętymi narożami i wrębem widocznym od środka.
            for t in SIDES:
                box(r,"jamb",x+t*.692,2.026,s*1.121,.056,.878,.123,BRASS)
                prism(r,"fillet",[(x+t*u,y) for u,y in ((.521,2.479),(.686,2.479),
                      (.686,2.303),(.629,2.406))],"z",s*1.063,s*1.181,WOOD)
            box(r,"recess",x,1.091,s*1.185,1.407,.401,.016,INK)
            panel(r,"enamel",x,1.091,s*1.195,1.373,.367,.014,.047,TILE)
            box(r,"lining",x,1.109,s*1.067,1.502,.59,.02,WOOD)
            box(r,"inset",x,1.109,s*1.058,1.381,.469,.015,RUST)
            panel(r,"clerestory",x,2.681,s*1.184,1.348,.201,.019,.058,TILE)
            for k in range(3):
                box(r,"slit",x,2.624+k*.054,s*1.195,1.19-.08*abs(k-1),.027,.017,INK)
        box(r,"skirting",0,.801,s*1.071,8.361,.115,.039,DARK)
        box(r,"cornice",0,2.907,s*1.101,8.4,.109,.096,WOOD)
    for x,s in ((-2.96,1),(3.18,-1),(.34,-1)):
        panel(r,"patch",x,1.038,s*1.204,.547,.359,.027,.048,ALLOY)
        for t in SIDES:
            for k in SIDES:
                disc(r,x+t*.207,1.038+k*.126,s*1.214,.019,s*.017,STEEL,4)
    rng = random.Random(802)
    for s in SIDES:
        for x in (-3.99,-1.961,.716,2.504,3.881):
            for j in range(rng.randrange(2,5)):
                u = x+j*.048
                prism(r,"rust",[(u-.02,.837),(u+.031,.837),(u+.016,.69+rng.random()*.094)],
                      "z",s*1.179,s*1.209,RUST)
    # Pofałdowana zasłona, ściągnięta z boku sznurkiem.
    shaft(r,-3.96,-2.523,2.412,1.134,.019,BRASS)
    folds = []
    for h,start,w in ((1.674,-3.876,.427),(1.913,-3.862,.243),(2.103,-3.879,.46),(2.424,-3.887,.933)):
        row = [(start+w*i/18,h+(.026*cos(i*2) if h<1.8 else 0),1.122+sin(i*2.35)*.043)
               for i in range(19)]
        folds.append(row+[(x,y,z+.014) for x,y,z in reversed(row)])
    loft(r,"drape",folds,FABRIC)
    box(r,"tie",-3.746,1.919,1.131,.294,.063,.133,BRASS)
    for s in SIDES:
        box(r,"batten",1.62+s*.708,2.025,-1.187,.083,.841,.035,RUST)
    for i,(y,a) in enumerate(((1.762,4),(2.03,-4),(2.294,3))):
        chunk(r,"board",(1.62,y,-1.216),(1.54,.137,.039),(0,0,a),WOOD if i!=1 else RUST)
        for t in SIDES:
            disc(r,1.62+t*.702,y+t*.702*sin(a*pi/180),-1.182,.017,-.067,STEEL,5)


def ends(r):
    for s in SIDES:
        box(r,"buffer",4.449*s,.572,0,.291,.156,1.748,ALLOY)
        box(r,"bumper",4.566*s,.575,0,.068,.103,1.614,RUBBER)
        for t in SIDES:
            box(r,"brace",4.241*s,.515,t*.568,.367,.119,.138,DARK)
            box(r,"corner_post",4.43*s,1.844,.846*t,.109,2.24,.106,WOOD)
        if s>0:
            for y,h,m,w in ((1.046,.65,TILE,.12),(1.375,.054,BRASS,.163),
                            (1.489,.184,CREAM,.115),(1.565,.07,WOOD,.154),
                            (2.711,.522,CREAM,.133)):
                box(r,"nose",4.421,y,0,w,h,1.73,m)
            for t in SIDES:
                box(r,"stanchion",4.417,2.033,t*.447,.115,.892,.088,WOOD)
                box(r,"trim",4.477,2.027,t*.447,.033,.867,.041,BRASS)
                box(r,"wings",4.487,1.109,t*.5,.032,.054,.662,BRASS)
            box(r,"visor",4.503,2.467,0,.163,.054,1.658,TILE)
        else:
            box(r,"lintel",-4.424,2.913,0,.142,.126,1.745,TILE)
            box(r,"runner",-4.509,2.889,0,.062,.059,1.643,BRASS)
            box(r,"sill",-4.545,.699,0,.11,.102,1.109,BRASS)
            for t in SIDES:
                z = t*.706
                box(r,"pocket",-4.42,1.788,z,.12,2.124,.298,TILE)
                box(r,"leaf",-4.49,1.773,z,.061,2.118,.29,WOOD)
                box(r,"reveal",-4.443,1.781,t*.577,.194,2.131,.054,BRASS)
                box(r,"field",-4.52,2.132,z,.023,1.238,.185,CREAM)
                for k in range(5):
                    box(r,"louver",-4.537,2.378+.069*k,z,.028,.034,.151,DARK)
                wire(r,[(-4.524,1.571,z),(-4.57,1.618,z),(-4.57,1.963,z),(-4.524,2.01,z)],.017,BRASS)
        y,z = (1.093,0) if s>0 else (1.196,-.717)
        a = .183 if s>0 else .144
        for u,v,w,m in ((4.468,4.545,1,DARK),(4.54,4.578,.88,BRASS),(4.575,4.598,.675,AMBER)):
            shaft(r,s*u,s*v,y,z,a*w,m,16)
        y,z = (2.713,0) if s>0 else (1.196,.717)
        a = .221 if s>0 else .154
        shaft(r,s*4.477,s*4.554,y,z,a,BRASS,20)
        shaft(r,s*4.549,s*4.568,y,z,a*.879,NAVY,20)
        hoop(r,s*4.573,y,z,a*.356,a*.619,a*.106,PAPER,"x",12,5)


def roof(r):
    loft(r,"canopy",[[(x,h,z) for x,z in rim(d)] for h,d in
         ((3.014,-.226),(2.942,.011),(2.992,.066),(3.054,.031),(3.106,-.066),(3.128,-.203))],
         DARK,face_mat=lambda k,i: (WOOD,BRASS,INK,ALLOY,DARK)[k])
    # Wklęsła podsufitka z podłużnych listew pod poprzecznymi wręgami.
    def height(z):
        return 2.987-.087*z*z
    for j in range(-5,6):
        a,b = j*.194-.094,j*.194+.094
        prism(r,"ceiling",[(a,height(a)),(b,height(b)),(b,3.027),(a,3.027)],
              "x",-4.402,4.402,WOOD if abs(j)!=4 else CREAM)
    for j in range(-3,4):
        x = j*1.35
        loft(r,"arch",[[(x+dx,height(z)+dy,z) for dx,dy in
             ((-.049,-.045),(.049,-.045),(.049,.024),(-.049,.024))]
             for z in [i*.359 for i in range(-3,4)]],RUST,
             face_mat=lambda k,i: BRASS if i==0 else None)
    for x in (-2.7,0,2.7):
        turned(r,x,0,[(2.794,.073),(2.827,.141),(2.9,.18),(2.916,.203),(2.95,.203),(2.98,.16)],
               AMBER,10,{2:BRASS,3:DARK,4:BRASS})
    for s in SIDES:
        for t in SIDES:
            x,z = s*3.2,t*.85
            slab(r,"socket",x,3.112,z,.434,.062,.289,.045,ALLOY)
            hoop(r,x,3.227,z,.118,.098,.031,STEEL,"z",10,5)
            for d in SIDES:
                drum(r,"nut",x+d*.173,z,3.169,3.204,.029,BRASS,5)
        for x in (s*2.519,s*3.81):
            slab(r,"vent",x,3.116,0,.584,.131,.721,.072,INK)
            slab(r,"hood",x,3.229,0,.65,.051,.77,.081,ALLOY)
            for j in range(5):
                box(r,"rib",x+(j-2)*.097,3.184,0,.04,.109,.74,STEEL)
    slab(r,"collector",-.783,3.119,0,.57,.082,1.146,.041,RUST)
    for s in SIDES:
        z = s*.464
        drum(r,"ceramic",-.79,z,3.196,3.288,.081,CREAM,8)
        beam(r,"broken_arm",(-.79,3.284,z),(1.29+s*.19,3.192,z*.533),.09,.076,ALLOY)
        rod(r,"stub",(1.29+s*.17,3.201,z*.533),(1.465+s*.22,3.228,z*.618),.025,RUST,6,.007)
        box(r,"stop",1.022,3.155,s*.279,.14,.069,.112,RUBBER)
    disc(r,-.79,3.28,-.603,.057,1.206,BRASS)
    beam(r,"cross",(-.283,3.261,-.392),(.719,3.223,.299),.059,.052,DARK)


def saloon(r):
    for i in range(5):
        box(r,"seat",.5,1.173,.692+i*.085,4.2,.054,.08,WOOD if i!=2 else RUST)
    for i in range(4):
        box(r,"back",.5,1.271+i*.086,.997+i*.016,4.194,.076,.056,WOOD)
    for x in (-1.516,-.158,1.213,2.518):
        box(r,"bearer",x,1.117,.856,.087,.078,.405,ALLOY)
        box(r,"leg",x,.938,.726,.061,.391,.067,DARK)
        slab(r,"foot",x,.742,.726,.147,.037,.143,.024,BRASS)
        beam(r,"knee",(x,.862,.734),(x,1.11,1.034),.049,.056,ALLOY)
        beam(r,"backrest",(x,1.131,.983),(x,1.57,1.036),.048,.079,DARK)
    for x in (-1.55,2.55):
        wire(r,[(x,1.188,.692),(x,1.381,.694),(x,1.416,.741),(x,1.421,.998)],.024,BRASS,7)
    shaft(r,-2.729,2.729,2.706,.72,.027,BRASS,10)
    for j in range(-2,3):
        x = j*1.35
        drum(r,"drop",x,.72,2.694,2.932,.023,BRASS,8)
        shaft(r,x-.045,x+.045,2.706,.72,.046,DARK)
    for j,x in enumerate((-2.31,-1.71,-.86,.477,1.073,1.877)):
        y = 2.39+.031*sin(j*4)
        wire(r,[(x,2.663,.703),(x,2.734,.695),(x,2.742,.739),(x,2.59,.738),
                (x+.091,y+.039,.72),(x+.072,y,.72),(x-.073,y,.72),
                (x-.087,y+.039,.72),(x,2.595,.701),(x,2.67,.702)],.016,RUST,4)
        box(r,"buckle",x,2.594,.72,.056,.043,.074,BRASS)
        shaft(r,x-.071,x+.071,y,.72,.023,WOOD,5)
    # Oś stołka (3.66, 0), kukła siedzi twarzą w +X.
    turned(r,3.66,0,[(.742,.197),(.776,.186),(.817,.078),(1.109,.046),(1.169,.174),
           (1.193,.218),(1.234,.217),(1.25,.192)],DARK,12,{1:ALLOY,3:BRASS,5:RUST,6:WOOD},WOOD)
    slab(r,"console",4.224,.744,0,.236,.689,1.489,.041,TILE)
    slab(r,"desk",4.192,1.42,0,.341,.074,1.578,.049,WOOD)
    for z in (-.43,.43):
        box(r,"access",4.104,1.105,z,.024,.455,.484,NAVY)
        for j in range(4):
            box(r,"grille",4.086,1.16+j*.036,z,.022,.018,.357,ALLOY)
    turned(r,4.162,.45,[(1.488,.133),(1.522,.134),(1.542,.112),(1.648,.103),(1.665,.114),
           (1.688,.114),(1.705,.034)],ALLOY,12,{1:BRASS,4:BRASS},DARK)
    beam(r,"crank",(4.162,1.704,.45),(4.024,1.704,.312),.043,.033,BRASS)
    drum(r,"handle",4.024,.312,1.689,1.832,.031,WOOD,8)
    drum(r,"brake",4.153,-.449,1.486,1.695,.046,ALLOY,10)
    hoop(r,4.153,1.68,-.449,.179,.179,.019,BRASS,"y",18)
    for j in range(3):
        a = j*tau/3
        rod(r,"spoke",(4.153,1.68,-.449),(4.153+.178*cos(a),1.68,-.449+.178*sin(a)),.013,DARK,6)
    turned(r,4.17,0,[(1.487,.073),(1.525,.056),(1.534,.098),(1.582,.086),
           (1.621,.046),(1.63,.016),(1.655,.016)],BRASS,12,{1:INK,5:STEEL})


@model((.67,.28,1),15000)
def tram_zero(r):
    bogies(r)
    carriage(r)
    ends(r)
    roof(r)
    saloon(r)



@model((.48,.21,1),3000)
def tram_rig(r):
    # Dwuteownik z nakładkami na końcach środnika.
    box(r,"web",0,2,0,3.763,.239,.074,ALLOY)
    for s in SIDES:
        box(r,"flange",0,2+s*.124,0,3.8,.044,.342,DARK)
        for t in SIDES:
            box(r,"rib",s*1.659,2,t*.092,.039,.216,.121,RUST)
            box(r,"stripe",s*1.19,2,t*.038,.706,.082,.016,BRASS)
        disc(r,s*1.77,2,-.228,.058,.456,BRASS,8)
        for t in SIDES:
            def at(k):
                return (s*(3.2-1.43*k),.086+1.914*k,t*(.85-.667*k))
            slab(r,"jaw",3.2*s,0,.85*t,.4,.105,.2,.043,DARK)
            disc(r,3.2*s,.068,.756*t,.056,.194*t,BRASS,8)
            rod(r,"rope",at(0),at(1),.027,STEEL,6)
            for k,l,a,m in ((0,.084,.061,ALLOY),(.11,.134,.048,RUST),(.34,.369,.062,BRASS),
                            (.489,.518,.062,BRASS),(.906,.996,.054,ALLOY)):
                rod(r,"ferrule",at(k),at(l),a,m,6)
            for d in SIDES:
                x,y,z = at(.359)
                u,v,w = at(.499)
                beam(r,"tensioner",(x+d*.04,y+d*s*.03,z),(u+d*.04,v+d*s*.03,w),.022,.028,DARK)
        rod(r,"sling",(s*1.77,2.067,0),(s*.058,2.974,0),.044,STEEL,8)
        rod(r,"splice",(s*1.734,2.086,0),(s*1.54,2.189,0),.067,RUST,7)
        box(r,"lug",s*1.771,2.154,0,.139,.161,.172,ALLOY)
    wire(r,H.sag(-3.215,-1.774,.064,1.98,.835,.174,.339,10),.026,FABRIC,5)
    for j in range(3):
        chunk(r,"warning",(-.245+j*.204,2,.044),(.109,.201,.015),(0,0,-24),BRASS)
    # Hak ze sprężynowym językiem i policzkami bloczka.
    wire(r,[(0,3.279,0),(0,3.151,0),(.116,3.057,0),(.104,2.949,0),
            (.031,2.914,0),(-.079,2.924,0),(-.138,2.989,0),(-.137,3.101,0)],.046,BRASS,7)
    strip(r,-.131,3.088,0,.131,.071,.021,STEEL,.031)
    drum(r,"swivel",0,0,3.139,3.273,.094,DARK,8)
    disc(r,0,3.382,-.084,.178,.168,STEEL,12)
    for t in SIDES:
        panel(r,"cheek",0,3.361,t*.091,.275,.384,.054,.084,NAVY)
        disc(r,0,3.382,t*.109,.073,t*.045,BRASS,8)
        disc(r,0,3.382,t*.15,.034,t*.022,DARK,6)
    for i in range(9):
        hoop(r,0,3.62+i*.208,0,.086,.146,.034,ALLOY if i%2 else STEEL,"z" if i%2 else "x",10,4)
    turned(r,0,0,[(5.32,.132),(5.382,.207),(5.427,.391),(5.482,.391),(5.5,.324)],
           DARK,12,{1:RUST,2:ALLOY})
    for i in range(6):
        a = i*pi/3
        drum(r,"anchor",.313*cos(a),.313*sin(a),5.37,5.443,.042,STEEL,6)


@model((.73,.63,1),1500)
def tram_gangway(r):
    # Poziom chodzenia wyznaczają szczyty ryfli i wycieraczka.
    box(r,"deck",0,-.039,0,1.091,.056,1.196,ALLOY)
    for s in SIDES:
        box(r,"stringer",0,-.088,s*.383,1.094,.064,.105,DARK)
        box(r,"threshold",s*.49,-.013,0,.112,.026,1.094,BRASS)
        box(r,"rim",0,-.042,s*.6,1.1,.078,.1,RUST)
        z = s*.6
        wire(r,[(-.463,-.042,z),(-.463,.987,z),(-.429,1.044,z),(-.361,1.067,z),
             (.361,1.067,z),(.429,1.044,z),(.463,.987,z),(.463,-.042,z)],.031,STEEL,6)
        for t in SIDES:
            x = t*.463
            drum(r,"socket",x,z,-.022,.119,.05,DARK,6)
            drum(r,"band",x,z,.115,.148,.046,BRASS,6)
            drum(r,"knot",x,z,.59,.66,.045,FABRIC,6)
        wire(r,H.sag(-.461,.463,.621,.633,z,z,.115 if s>0 else .084,8),.021,FABRIC,5)
        for x in (-.312,0,.312):
            shaft(r,x-.045,x+.045,1.067,z,.041,DARK,6)
            drum(r,"bulb",x,z,1.091,1.12,.033,AMBER,6,.021)
    slab(r,"mat",.194,-.017,0,.405,.011,.677,.046,RUBBER)
    for t in SIDES:
        for i in range(6):
            chunk(r,"tread",(.05+i*.057,-.005,t*.141),(.026,.01,.238),(0,13*t,0),DARK)
    for i in range(7):
        for j in range(6):
            if i>=3 and 0<j<5:
                continue
            chunk(r,"chevron",(-.378+.126*i,-.008,(j-2.5)*.167),(.106,.016,.024),
                  (0,42*(-1)**(i+j),0),STEEL)



def notebooks(r):
    slab(r,"shelf",0,.514,.074,.663,.049,.454,.034,WOOD)
    box(r,"edge",0,.537,.292,.596,.039,.037,BRASS)
    for s in SIDES:
        beam(r,"stay",(s*.053,.339,-.115),(s*.261,.525,.245),.036,.039,ALLOY)
    for i,m in enumerate((TILE,RUST,NAVY)):
        rings = []
        for j in range(13):
            x = -.229+.038*j
            y = .57+i*.065+.009*sin(j*1.41)+.004*cos(j*2.15+i)
            z = .141+x*(.123,-.108,.036)[i]
            rings.append([(x+(i-1)*.019,y+h,z+d) for d,h in
                         ((-.126,0),(.126,0),(.126,.012),(.119,.012),(.119,.052),
                          (.127,.052),(.127,.064),(-.126,.064))])
        loft(r,"ledger",rings,m,face_mat=lambda k,j: CREAM if j==3 else None)


def open_book(r):
    slab(r,"binding",0,-.004,.036,.568,.021,.424,.016,RUST)
    for s in SIDES:
        box(r,"spine",s*.014,.027,.039,.024,.036,.412,WOOD)
        # Każda strona osobno, brzegi kart zbiegają się w rynience grzbietu.
        profile = [(0,.051),(.024,.069),(.068,.086),(.117,.09),(.172,.084),(.225,.071),(.269,.067)]
        rows = []
        for x,y in profile:
            rows.append([(x*s,a,b) for a,b in
                         ((.013,-.156),(.013,.233),(.028,.233),(.031,.229),(.035,.234),
                          (y-.012,.234),(y-.009,.229),(y-.006,.239),(y,.239),(y,-.16))])
        loft(r,"pages",rows,PAPER,top_mat=CREAM,
             face_mat=lambda k,i: CREAM if i in (2,3,5,6) else None)
        for j in range(10):
            z = -.119+j*.031
            # Rzędy urwanych kresek, bez glifów.
            for k in (1,2,3,4):
                if (j*5+k+2*s)%7==0 or (s<0 and j<4):
                    continue
                x,y = profile[k]
                u,v = profile[k+1]
                beam(r,"ink",((x+.005)*s,y+.001,z),((u-.004)*s,v+.001,z),
                     .006 if j else .012,.006,ALLOY if j else TILE)
        for j in range(2):
            x = (.078+j*.099)*s
            box(r,"ribbon",x,.039,.257+j*.007,.03,.008,.072,FABRIC)
            box(r,"tip",x,.039,.28+j*.007,.031,.011,.007,BRASS)
    for s in SIDES:
        chunk(r,"corner",(s*.254,.017,.23),(.054,.012,.029),(0,0,0),BRASS)
    # Złożone okulary na grzbiecie lewej strony.
    for x in (-.188,-.094):
        wire(r,[(x+.041*cos(i*pi/7),.091+min(0,x+.15+.041*cos(i*pi/7))*.22,
                 -.062+.039*sin(i*pi/7)) for i in range(15)],.0045,BRASS)
    wire(r,[(-.148,.091,-.062),(-.14,.11,-.062),(-.133,.091,-.062)],.004,BRASS)
    for s in SIDES:
        x = -.141+.087*s
        wire(r,[(x,.074 if s<0 else .091,-.062),(x,.105,-.039),(-.141-.043*s,.106+.007*s,-.048),
                (-.141-.065*s,.106+.007*s,-.066)],.004,DARK)
    rod(r,"pencil",(.362,.011,.188),(.315,.011,-.051),.012,BRASS,6)
    rod(r,"wood",(.315,.011,-.051),(.311,.011,-.071),.012,WOOD,6,.004)
    rod(r,"lead",(.311,.011,-.071),(.31,.011,-.079),.004,INK,5,.001)
    rod(r,"ferrule",(.357,.011,.162),(.363,.011,.19),.014,STEEL,8)
    wire(r,[(.361,.013,.188),(.393,.012,.212),(.419,.012,.258),
            (.404,.012,.278),(.369,.011,.284),(.332,.018,.273)],.005,RUST)
    drum(r,"post",.332,.273,-.004,.035,.012,BRASS,8)


@model((.36,.74,1),4500)
def chronicle_desk(r):
    from mathutils import Matrix
    from math import atan

    turned(r,0,-.096,[(0,.224),(.038,.224),(.066,.201),(.078,.158),(.106,.145),
        (.171,.094),(.224,.083),(.248,.104),(.277,.088),(.744,.061),
        (.789,.085),(.811,.075),(.923,.188),(.954,.194)],DARK,16,
        {1:ALLOY,3:BRASS,6:ALLOY,8:NAVY,9:BRASS,12:ALLOY})
    for j in range(10):
        a = tau*j/10
        rod(r,"flute",(.085*cos(a),.272,-.096+.085*sin(a)),
            (.061*cos(a),.751,-.096+.061*sin(a)),.009,ALLOY,5)
    notebooks(r)
    # Blat i jego wyposażenie mają wspólny lokalny układ nachylony 1:4.
    before = set(r.children)
    slab(r,"counter",0,-.065,0,.9,.06,.66,.041,WOOD)
    slab(r,"pad",0,-.012,.026,.841,.012,.532,.026,TILE)
    box(r,"stop",0,.014,.311,.715,.055,.033,BRASS)
    for s in SIDES:
        box(r,"edging",s*.44,-.022,0,.023,.037,.571,BRASS)
        prism(r,"level",[(z,h) for z,h in ((-.282,-.006),(-.105,-.006),(-.105,.056),(-.282,.01175))],
              "x",s*.288,s*.433,ALLOY)
    open_book(r)
    H.bpy.context.view_layer.update()
    slope = Matrix.Translation((0,-.02,1)) @ Matrix.Rotation(atan(.25),4,"X")
    for obj in set(r.children)-before:
        obj.matrix_local = slope @ obj.matrix_local
    turned(r,-.36,-.16,[(1.074,.046),(1.095,.055),(1.16,.055),(1.177,.027),
        (1.194,.027),(1.195,.033),(1.209,.033),(1.209,.022),(1.192,.022)],NAVY,10,
        {2:ALLOY,5:BRASS,6:BRASS},INK)
    turned(r,.356,-.157,[(1.074,.049),(1.089,.055),(1.211,.064),(1.224,.066),
        (1.224,.055),(1.184,.053)],CREAM,12,{2:TILE,3:TILE},RUST)
    wire(r,[(.351,1.197,-.101),(.351,1.187,-.062),(.351,1.146,-.059),
            (.351,1.128,-.104)],.011,CREAM,6)
    drum(r,"socket",-.216,-.243,1.042,1.119,.047,BRASS,10)
    wire(r,[(-.216,1.109,-.243),(-.247,1.242,-.241),(-.231,1.369,-.205),
            (-.182,1.423,-.149),(-.067,1.432,-.097),(.035,1.409,-.095),
            (.035,1.374,-.095)],.016,BRASS,8)
    for x,y,z in ((-.247,1.242,-.241),(-.182,1.423,-.149)):
        disc(r,x,y,z-.029,.031,.058,DARK,10)
        disc(r,x,y,z+.024,.017,.018,STEEL,6)
    turned(r,.035,-.095,[(1.264,.05),(1.284,.097),(1.297,.113),(1.316,.11),
        (1.374,.042),(1.393,.037)],TILE,16,{0:AMBER,1:AMBER,2:BRASS,4:DARK})



def cap(r,x,y,z,scale,tilt):
    def p(u,v,w):
        return (x+scale*(u*cos(tilt)-v*sin(tilt)),y+scale*(v*cos(tilt)+u*sin(tilt)),z+scale*w)
    levels = [(0,.154,.139),(.054,.163,.144),(.067,.164,.149),(.104,.198,.167),
              (.131,.186,.158),(.15,.128,.116)]
    loft(r,"cap",[[p(a*cos(i*pi/7),h,b*sin(i*pi/7)) for i in range(14)]
         for h,a,b in levels],NAVY,face_mat=lambda k,i: (INK,BRASS,NAVY,NAVY,NAVY)[k])
    loft(r,"peak",[[p(u,v,w) for u,w in ((-.154,.062),(-.116,.163),(-.067,.191),
         (.072,.191),(.118,.163),(.154,.062),(0,.047))] for v in (.009,.027)],DARK)
    rod(r,"badge",p(0,.1,.152),p(0,.1,.18),.033*scale,BRASS,8)
    rod(r,"pin",p(0,.1,.174),p(0,.1,.187),.016*scale,TILE,6)
    for s in SIDES:
        beam(r,"wing",p(s*.026,.096,.167),p(s*.096,.108,.142),.015*scale,.016*scale,BRASS)


def drawers(r):
    slab(r,"plinth",0,0,-.038,2.733,.077,.32,.034,DARK)
    box(r,"carcass",0,.329,-.112,2.74,.512,.173,INK)
    slab(r,"counter",0,.562,0,2.8,.058,.4,.028,WOOD)
    box(r,"edging",0,.579,.196,2.731,.018,.012,BRASS)
    for j in range(8):
        box(r,"jamb",(j-3.5)*.389,.321,.011,.037,.5,.096,TILE)
    for i in range(7):
        x = (i-3)*.389
        for j in range(2):
            y = .2+j*.237
            opened = i==1 and j==1
            z = .127 if opened else .008
            if opened:
                box(r,"bottom",x,y-.094,.047,.328,.016,.159,RUST)
                for s in SIDES:
                    box(r,"side",x+s*.155,y-.018,.046,.019,.157,.163,WOOD)
                for k in range(3):
                    box(r,"ticket",x-.072+k*.054,y-.024,.068,.051,.131,.035,CREAM)
            box(r,"drawer",x,y,z,.339,.219,.079,WOOD if i!=4 or j else RUST)
            box(r,"recess",x,y,z+.041,.294,.168,.013,TILE)
            box(r,"plate",x,y+.038,z+.05,.116,.044,.014,BRASS)
            box(r,"card",x,y+.038,z+.059,.087,.028,.011,CREAM if (i+j)%3 else INK)
            wire(r,[(x+u,y+v,z+w) for u,v,w in ((-.072,-.021,.044),(-.072,-.028,.07),
                 (-.056,-.052,.07),(.056,-.052,.07),(.072,-.028,.07),(.072,-.021,.044))],
                 .009,BRASS,4)


def signals(r):
    cap(r,-1.167,.619,-.01,1,0)
    # Lizak stoi w żeliwnym gnieździe.
    x = -.833
    drum(r,"stand",x,0,.618,.646,.085,DARK,10,.065)
    drum(r,"socket",x,0,.642,.694,.041,ALLOY,8,.029)
    drum(r,"shaft",x,0,.682,.889,.018,WOOD,8)
    disc(r,x,.872,.013,.108,.022,CREAM,16)
    disc(r,x,.872,.032,.081,.017,TILE,16)
    disc(r,x,.872,.046,.048,.009,PAPER,12)
    # Szczelina kasownika, grzebień dziurkacza i zagięta dźwignia.
    x = -.522
    slab(r,"foot",x,.616,0,.271,.039,.259,.021,DARK)
    panel(r,"punch",x,.745,-.047,.209,.231,.161,.033,TILE)
    panel(r,"head",x,.825,.064,.221,.112,.129,.027,TILE)
    box(r,"slot",x,.743,.044,.178,.06,.025,INK)
    box(r,"tray",x,.701,.08,.19,.035,.137,ALLOY)
    for j in range(5):
        box(r,"tooth",x-.061+j*.031,.762,.093,.017,.031,.024,STEEL)
    box(r,"ticket",x+.016,.72,.115,.081,.009,.148,PAPER)
    shaft(r,x-.137,x+.14,.833,-.041,.029,BRASS)
    for s in SIDES:
        beam(r,"arm",(x+.125*s,.829,-.041),(x+.125*s,.935,.094),.024,.028,ALLOY)
    shaft(r,x-.144,x+.144,.935,.094,.023,RUST)
    for j in range(3):
        box(r,"notch",x-.042+j*.042,.833,.13,.024,.044,.016,BRASS)
    x = -.222
    turned(r,x,0,[(.618,.121),(.644,.125),(.664,.096),(.69,.043),(.705,.121),(.725,.121),
           (.79,.102),(.822,.068),(.833,.023),(.874,.014),(.876,.038),(.892,.033)],
           BRASS,12,{0:RUST,1:DARK,2:STEEL,3:INK,8:STEEL})
    wire(r,[(x-.068,.651,.044),(x-.124,.683,.041),(x-.139,.736,.034)],.009,ALLOY)
    disc(r,x-.137,.736,.015,.022,.032,DARK,8)
    x = .071
    turned(r,x,-.021,[(.619,.091),(.647,.109),(.701,.103),(.718,.069),(.734,.092),
           (.753,.087),(.851,.07),(.864,.096),(.885,.091),(.908,.056),(.933,.052)],
           DARK,10,{1:TILE,3:BRASS,5:AMBER,7:BRASS,9:ALLOY})
    for s in SIDES:
        rod(r,"cage",(x+s*.084,.749,.018),(x+s*.072,.872,.015),.009,STEEL,5)
    wire(r,[(x+.101*cos(i*pi/8),.869+.103*sin(i*pi/8),-.021) for i in range(9)],.009,ALLOY,6)


def keepsakes(r):
    x = .37
    box(r,"tin",x,.634,-.029,.285,.032,.219,NAVY)
    for s in SIDES:
        box(r,"wall",x+s*.135,.662,-.029,.016,.071,.213,ALLOY)
        box(r,"rim",x,.66,-.029+s*.105,.256,.069,.014,BRASS)
    for j in range(3):
        for i in range(4):
            u,z = x-.09+i*.059+.007*sin(j*6+i),-.087+.057*j
            drum(r,"button",u,z,.647,.668+.009*((i+j)%3),.026,(BRASS,CREAM,WOOD)[(i+j)%3],7)
            drum(r,"hole",u,z,.663+.009*((i+j)%3),.672+.009*((i+j)%3),.008,INK,4)
    chunk(r,"lid",(x,.764,-.156),(.282,.193,.018),(-11,0,0),NAVY)
    chunk(r,"label",(x,.763,-.144),(.186,.107,.013),(-11,0,0),CREAM)
    # Klucz od zwrotnicy leży przed puszką.
    hoop(r,.24,.635,.143,.049,.036,.016,RUST,"y",10)
    shaft(r,.277,.588,.636,.143,.017,STEEL,8)
    for i in range(2):
        box(r,"bit",.54+i*.038,.636,.165,.025,.031,.049-i*.014,DARK)
    x = .775
    rings = []
    for k,(h,a) in enumerate(((.619,.111),(.658,.144),(.728,.146),(.791,.124),(.822,.079))):
        ring = []
        for j in range(16):
            b = a-.054 if k==2 and j in (2,3) else a
            ring.append((x+b*cos(j*pi/8),h,-.024+b*sin(j*pi/8)))
        rings.append(ring)
    loft(r,"kettle",rings,ALLOY,face_mat=lambda k,i: RUST if k==0 or k==1 and i==2 else None)
    turned(r,x,-.024,[(.815,.077),(.827,.095),(.845,.074),(.853,.017),(.881,.028)],
           STEEL,12,{0:BRASS,3:WOOD},WOOD)
    wire(r,[(x+.136*cos(i*pi/10),.764+.197*sin(i*pi/10),-.024) for i in range(11)],.014,DARK,6)
    wire(r,[(x+.136*cos(i*pi/10),.764+.197*sin(i*pi/10),-.024) for i in range(3,8)],.021,WOOD,8)
    rod(r,"spout",(.886,.705,.013),(.981,.808,.059),.044,STEEL,8,.024)
    rod(r,"mouth",(.976,.801,.056),(.988,.816,.063),.022,INK,8)
    x = 1.188
    slab(r,"foot",x,.617,-.026,.336,.032,.247,.025,DARK)
    panel(r,"frame",x,.79,0,.327,.313,.056,.019,BRASS)
    panel(r,"mount",x,.789,.03,.296,.285,.018,.013,RUST)
    box(r,"photo",x,.789,.041,.262,.241,.011,CREAM)
    beam(r,"prop",(x,.849,-.024),(x,.645,-.132),.054,.02,WOOD)
    for j,(u,h,a) in enumerate(((-.079,.789,.031),(.009,.834,.036),(.079,.757,.026))):
        z = .049+j*.009
        disc(r,x+u,h,z-.009,a,.016,INK,10)
        prism(r,"silhouette",[(x+u+b*a,y) for b,y in
              ((-1.37,.674),(-1.27,h-a*1.39),(-.39,h-a*.82),(.32,h-a*.81),
               (1.22,h-a*1.32),(1.36,.674))],"z",.042,z+.005,NAVY)


@model((.31,.51,1),5000)
def relic_cabinet(r):
    drawers(r)
    signals(r)
    keepsakes(r)



def burlap(r):
    # Wypchana poszewka, załamane narożniki i szew spięty grubą nicią.
    rings = []
    for y,a,d,x,z in ((.872,.098,.086,0,-.038),(.913,.164,.124,.006,-.03),
                      (1.004,.182,.147,-.008,-.028),(1.122,.179,.156,-.02,-.039),
                      (1.17,.119,.1,-.025,-.039)):
        rings.append([(x+a*u,y,z+d*v) for u,v in
                     ((-1,-.58),(-.74,-.94),(.58,-1),(.98,-.61),(1,.53),(.79,.9),
                      (.14,1),(-.58,.95),(-.88,.78),(-.99,.41))])
    loft(r,"pillow",rings,CREAM)
    for s in SIDES:
        rod(r,"ear",(s*.128-.02,1.094,-.046),(s*.201-.022,1.158,-.085),.069,CREAM,6,.012)
        x,y = s*.078-.014,1.046+s*.009
        disc(r,x,y,.095,.037,.036,DARK,12)
        disc(r,x,y,.126,.028,.012,NAVY if s>0 else WOOD,10)
        for t in SIDES:
            strip(r,x-.012,y+t*.012,.141,.024,-.024*t,.006,PAPER,.009)
        for j in range(4):
            chunk(r,"seam",(s*.164-.004-j*.004,.977+j*.038,.036),
                  (.019,.008,.047),(s*18,0,0),RUST)
    wire(r,[(-.113,.989,.093),(-.084,.965,.105),(-.03,.944,.108),
            (.026,.948,.112),(.071,.973,.106),(.091,.999,.101)],.008,RUST,6)
    for j in range(3):
        strip(r,-.054+.024*j,.941,.11,.004,.014,.006,WOOD,.011)
    cap(r,-.023,1.136,-.024,.979,.174)


def coat(r):
    form(r,"coat",0,0,[(.5,.207,.158,-.048),(.551,.242,.195,-.057),
         (.587,.237,.193,-.054),(.611,.217,.167,-.06),(.661,.234,.192,-.061),
         (.809,.23,.184,-.077),(.861,.236,.155,-.093),(.906,.118,.123,-.071)],NAVY,12)
    loft(r,"tail",[[(u*w,y+dy,z+d) for u,d,dy in ((-1,0,0),(-.36,-.029,-.021),
        (.22,.007,0),(.68,-.023,-.01),(1,.009,0),(1,.041,0),(.68,.012,-.01),
        (.22,.04,0),(-.36,.002,-.021),(-1,.03,0))]
        for w,y,z in ((.166,.429,-.371),(.19,.513,-.327),(.178,.584,-.221))],NAVY)
    beam(r,"placket",(-.018,.543,.133),(-.018,.82,.106),.052,.019,DARK,(0,0,1))
    for j in range(4):
        disc(r,-.018,.584+j*.062,.121-j*.006,.015,.029-j*.001,BRASS,8)
    for s in SIDES:
        loft(r,"lapel",[[(s*x,y,z+d) for x,y,z in
             ((.017,.773,.108),(.177,.843,.003),(.128,.91,.016),(.05,.852,.096))]
             for d in (-.023,.024)],ALLOY)
    chunk(r,"pocket",(.118,.728,.097),(.111,.107,.026),(-6,25,-5),DARK)
    chunk(r,"flap",(.116,.761,.111),(.117,.032,.018),(-6,25,-5),FABRIC)
    disc(r,.116,.756,.116,.011,.013,BRASS,6)
    chunk(r,"patch",(-.125,.649,.105),(.109,.077,.022),(0,-28,11),FABRIC)
    for j in range(4):
        chunk(r,"stitch",(-.164+j*.022,.667+j*.005,.102+j*.011),
              (.007,.021,.01),(0,-28,11),CREAM)


def limbs(r,s):
    x = s*.121
    z = .233+s*.019
    rod(r,"thigh",(x,.584,.001),(x+s*.013,.592,z),.096,FABRIC,9,.087)
    form(r,"trouser",x+s*.011,z,[(.129,.059,.067,-.031),(.178,.082,.084,-.032),
         (.214,.072,.077,-.026),(.25,.084,.085,-.021),(.454,.075,.069,.005),
         (.527,.091,.092,.008),(.601,.087,.089,0),(.644,.06,.065,-.009)],FABRIC,9)
    form(r,"boot",x+s*.011,z,[(.011,.086,.127,.04),(.027,.087,.127,.04),(.092,.084,.122,.039),
         (.127,.073,.082,-.016),(.167,.074,.073,-.031)],RUST,10)
    form(r,"sole",x+s*.011,z,[(0,.09,.13,.04),(.034,.091,.132,.042)],RUBBER,10)
    for j in range(3):
        shaft(r,x+s*.011-.042,x+s*.011+.042,.104+j*.011,z+.122-j*.03,.007,CREAM,5)
    y = .692+s*.031
    rod(r,"sleeve",(s*.187,.799,-.091),(s*.269,y,-.008),.108,NAVY,9,.091)
    rod(r,"elbow",(s*.269,y,-.017),(s*.224,y+.014,.163),.097,NAVY,9,.082)
    rod(r,"cuff",(s*.235,y+.013,.119),(s*.221,y+.014,.172),.089,ALLOY,9)
    rod(r,"braid",(s*.23,y+.013,.147),(s*.226,y+.014,.163),.093,BRASS,9)
    chunk(r,"board",(s*.215,.876,-.088),(.132,.026,.097),(0,0,-s*18),DARK)
    drum(r,"stud",s*.194,-.087,.883,.909,.016,BRASS,6)
    # Druciane palce przechodzą w pętle przy mankiecie.
    for j in range(4):
        u = s*(.166+j*.026)
        w = .291+.014*sin(j*2.7)
        wire(r,[(u,y+.031,.155),(u,y+.026,.226),(u+s*.014,y+.003,w),
             (u+s*.016,y-.032,w-.008),(u+s*.018,y-.038,.234),
             (u+s*.016,y-.015,.159)],.0065,STEEL,4)
    wire(r,[(s*.185,y+.046,.151),(s*.143,y+.049,.208),(s*.14,y+.021,.246),
         (s*.168,y+.012,.226)],.008,STEEL,5)


@model((.48,.29,1),3000)
def conductor_dummy(r):
    for s in SIDES:
        limbs(r,s)
    coat(r)
    burlap(r)


def wagon_views():
    scene = H.bpy.context.scene
    camera = scene.camera
    root = H.bpy.data.objects["kz_tram_zero"]
    root.rotation_quaternion.identity()
    H.bpy.context.view_layer.update()
    camera.data.type = "PERSP"
    camera.data.clip_start = .025
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 640
    def render(name,eye,target,lens):
        camera.location = H.ba._city_point(eye)
        camera.rotation_euler = (H.ba._city_point(target)-camera.location).to_track_quat("-Z","Y").to_euler()
        camera.data.lens = lens
        scene.render.filepath = str(H.PREVIEWS/("kz_tram_zero_"+name+".png"))
        H.bpy.ops.render.render(write_still=True)

    for name,eye,target,lens in (
        ("under",(-8,-2.36,-6),(-.94,1.46,0),23),
        ("inside",(-3.946,2.137,-.296),(.89,1.795,.266),19),
        ("cab",(2.139,2.162,-.49),(4.213,1.538,.042),26),
    ):
        render(name,eye,target,lens)

    # Przymiarka po eksporcie, bez dokładania wyposażenia do siatki wagonu.
    if "--only" not in sys.argv:
        for builder,x,z in ((conductor_dummy,3.66,0),(chronicle_desk,-.58,-.707),
                            (relic_cabinet,1.416,-.827)):
            prop = H.ba._port_root(builder.__name__)
            builder(prop)
            H.ba._port_merge(prop,{})
            prop.location = H.ba._city_point((x,.75,z))
            if builder==conductor_dummy:
                prop.rotation_euler.z = pi/2
        render("passenger",(4.01,1.951,.979),(3.68,1.418,0),15)
        render("collection",(-2.358,2.185,.777),(.142,1.367,-.777),21)


def bridge_export(name,preview):
    # kz_hall wymaga spodu blisko zera. Tutaj zerem jest górna płaszczyzna pomostu.
    build,budget,direction = H.MODELS[name]
    H.ba.reset_scene()
    root = H.ba._port_root(name)
    H.palette()
    build(root)
    H.ba._port_merge(root,{})
    H.bpy.context.view_layer.update()
    points = [obj.matrix_world @ v.co for obj in root.children for v in obj.data.vertices]
    bounds = [(round(min(p[i] for p in points),3),round(max(p[i] for p in points),3)) for i in (0,2,1)]
    triangles = sum(len(p.vertices)-2 for obj in root.children for p in obj.data.polygons)
    print(f"[kz_tram] {name} {triangles}/{budget} {bounds}",flush=True)
    if triangles>budget or abs(bounds[1][0]+.12)>.03:
        raise ValueError(f"{name}: {triangles}/{budget} {bounds}")
    H.ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    used = sorted({mat.name for obj in root.children for mat in obj.data.materials})
    if preview:
        def view(vector):
            return (-H.ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
        H.studio(root,H.PREVIEWS/(name+".png"))
    return dict(model=name,bounds=bounds,triangles=triangles,budget=budget,materials=used)


hall_export = H.export


def export(name,preview):
    record = bridge_export(name,preview) if name=="kz_tram_gangway" else hall_export(name,preview)
    # Współrzędna Y Blendera ma zwrot przeciwny do Z glTF.
    lo,hi = record["bounds"][2]
    record["bounds"][2] = (-hi,-lo)
    if preview and name=="kz_tram_zero":
        wagon_views()
    return record


if __name__=="__main__":
    H.export = export
    H.main()
