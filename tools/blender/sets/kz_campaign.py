"""Ślady wypraw w Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_campaign.py -- [--only kz_rowboat]
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, arc,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, RUBBER, RUST, CREAM,
    BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_campaign"
model = H.model


def turned(r,x,z,levels,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y,z+a*sin(tau*i/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def shaft(r,x0,x1,y,z,a,m,n=8):
    rod(r,"axle",(x0,y,z),(x1,y,z),a,m,n)


def condenser(r,x,y,z,a,h,m):
    profile = [(0,.94),(.07,1),(.12,1),(.14,.93),(.77,.93),(.79,.98),
               (.84,.98),(.85,.93),(.92,.93),(.94,1),(1,1)]
    turned(r,x,z,[(y+h*t,a*b) for t,b in profile],m,12,
           {0:DARK,1:STEEL,2:INK,4:STEEL,5:BRASS,6:INK,8:INK,9:STEEL},ALLOY)
    for i in range(3):
        box(r,"index",x+(i-1)*a*.18,y+.674*h,z+a*.91,a*.096,h*(.12-.025*i),.012,CREAM)


@model((.53,.47,1),5000)
def capacitor_bank(r):
    # Wózek opiera się z przodu na dwóch stopkach, pod tylną belką ma wspólną oś.
    slab(r,"cart",0,.139,-.006,1.137,.077,.506,.039,ALLOY)
    shaft(r,-.646,.646,.121,-.153,.036,STEEL)
    for s in SIDES:
        x = s*.608
        for a,w,m in ((.121,.07,RUBBER),(.082,.079,ALLOY),(.046,.089,BRASS)):
            shaft(r,x-w/2,x+w/2,.121,-.153,a,m,16)
        box(r,"bearing",s*.495,.126,-.153,.065,.09,.105,DARK)
        prism(r,"guard",[(-.297,.143),(-.252,.231),(-.151,.269),(-.066,.242),
              (-.066,.224),(-.15,.252),(-.244,.216),(-.279,.143)],"x",x-.046,x+.046,ALLOY)
        box(r,"mount",s*.546,.232,-.151,.05,.059,.063,DARK)
        box(r,"foot",s*.481,.08,.173,.066,.148,.07,DARK)
        slab(r,"shoe",s*.481,0,.173,.12,.034,.105,.017,RUBBER)
        x = s*.54
        box(r,"pillar",x,.552,-.19,.049,.703,.054,STEEL)
        box(r,"channel",x,.503,-.219,.023,.55,.013,DARK)
        prism(r,"gusset",[(-.21,.201),(.138,.201),(-.176,.528)],"x",
              x-.016,x+.016,DARK)
        wire(r,[(x,.85,-.191),(x,.947,-.231),(.504*s,.977,-.234),(.25*s,.977,-.234)],
             .022,STEEL,8)
        box(r,"sill",0,.24,.199*s,1.103,.063,.052,NAVY)
        for j in range(5):
            disc(r,-.504+.252*j,.24,.22*s,.014,s*.016,STEEL,6)
    shaft(r,-.33,.33,.977,-.234,.032,RUBBER,10)
    for y in (.402,.735):
        box(r,"brace",0,y,-.197,1.083,.074,.033,ALLOY)
    for i in range(4):
        x = (i-1.5)*.255
        condenser(r,x,.212,.013,.124,.502,TILE if i!=2 else NAVY)
        for s in SIDES:
            z = .013+s*.065
            turned(r,x,z,[(.71,.042),(.74,.043),(.758,.027),(.769,.05),(.784,.05),
                   (.792,.029),(.809,.049),(.82,.049),(.832,.025),(.853,.025)],
                   CREAM,8,{0:INK,2:STEEL,5:STEEL,8:BRASS})
            drum(r,"nut",x,z,.87,.915,.026,STEEL,6)
        for j in range(i%3+1):
            strip(r,x-.035+.025*j,.322,.127,.013,.049-.012*j,.01,RUST)
    for s in SIDES:
        box(r,"bus",0,.865,.013+s*.065,.928,.035,.067,BRASS)
        box(r,"lug",s*.441,.796,.013+s*.065,.034,.134,.05,BRASS)
        beam(r,"tie",(s*.441,.744,.013+s*.065),(s*.54,.744,-.19),.04,.04,DARK)
        box(r,"packing",s*.518,.446,.003,.052,.115,.254,WOOD)
        box(r,"belt_side",s*.552,.446,-.034,.024,.083,.392,FABRIC)
    for z in (.135,-.231):
        box(r,"webbing",0,.446,z,1.119,.084,.018,FABRIC)
        for k in SIDES:
            box(r,"stitch",0,.446+k*.031,z+(.009 if z>0 else -.009),1.094,.006,.009,CREAM)
    box(r,"buckle",.336,.446,.171,.143,.105,.038,INK)
    box(r,"ratchet",.336,.447,.193,.111,.063,.024,BRASS)
    shaft(r,.259,.412,.448,.209,.017,STEEL)
    for j in range(5):
        box(r,"hole",.137-.044*j,.446,.145,.015,.022,.012,DARK)
    box(r,"keeper",.336,.446,.144,.129,.072,.032,STEEL)
    panel(r,"meter",-.304,.48,.179,.325,.206,.087,.028,ALLOY)
    panel(r,"glass",-.304,.48,.223,.278,.154,.02,.016,INK)
    for j in range(8):
        box(r,"charge",-.414+j*.031,.479,.235,.018,.048+j*.009,.011,VIOLET if j<5 else DARK)
    wire(r,[(.441,.753,.08),(.469,.733,.18),(.483,.616,.241),(.455,.334,.27),
         (.363,.244,.279),(.227,.219,.272),(.156,.172,.272)],.024,RUBBER,8)
    rod(r,"wrap",(.465,.673,.208),(.483,.613,.242),.031,BRASS,8)
    for i in range(3):
        rod(r,"strand",(.163,.183-i*.006,.26+.012*i),(.067+.019*i,.153-i*.031,.253+.021*i),
            .006,BRASS,5)


@model((.48,.57,1),1200)
def capacitor_cell(r):
    slab(r,"block",0,0,0,.34,.044,.16,.012,WOOD)
    for i in range(3):
        strip(r,-.139+.017*i,.012,.08,.01,.021,.006,RUST,.009)
    slab(r,"cradle",-.066,.041,0,.155,.019,.145,.023,DARK)
    condenser(r,-.066,.057,0,.068,.15,TILE)
    for x in (-.097,-.035):
        turned(r,x,0,[(.204,.022),(.218,.022),(.222,.014),(.227,.024),
               (.236,.024),(.239,.012),(.26,.012)],CREAM,8,{0:INK,5:BRASS},BRASS)
        drum(r,"nut",x,0,.236,.249,.018,STEEL,6)
    disc(r,-.066,.115,.056,.018,.016,INK,10)
    disc(r,-.066,.115,.068,.01,.01,VIOLET,8)
    wire(r,[(-.035,.25,.006),(-.003,.251,.014),(.041,.233,.021),(.087,.191,.018),
         (.14,.158,.005),(.155,.119,-.02),(.139,.086,-.043),(.097,.066,-.044),
         (.048,.061,-.017),(.032,.059,.013),(.063,.056,.018)],.008,RUBBER,7)
    shaft(r,.031,.072,.057,.018,.013,NAVY)
    shaft(r,.054,.064,.057,.018,.016,BRASS)
    prism(r,"clip",[(.056,.044),(.153,.044),(.131,.058),(.093,.066),(.057,.062)],
          "z",.006,.032,BRASS)
    prism(r,"jaw",[(.046,.075),(.089,.057),(.148,.058),(.114,.071),(.084,.082),(.05,.093)],
          "z",.009,.029,STEEL)
    disc(r,.088,.062,.002,.013,.035,INK,8)
    disc(r,.088,.062,.033,.007,.01,STEEL,6)
    for i in range(3):
        box(r,"tooth",.121+i*.009,.057,.019,.005,.009,.031,DARK)
    for i in range(2):
        prism(r,"grain",[(.012,.013+i*.015),(.11,.009+i*.015),(.078,.015+i*.015)],
              "z",.076,.084,RUST)


def trunk(r,x,y,z,w,h,d,m,opened=False):
    a,b = w/2,d/2
    top = y+h
    if opened:
        slab(r,"floor",x,y,z,w,.034,d,.021,DARK)
        for s in SIDES:
            box(r,"wall",x,y+h/2,z+s*(b-.013),w-.025,h-.012,.026,m)
            box(r,"end",x+s*(a-.014),y+h/2,z,.028,h-.018,d-.03,m)
    else:
        slab(r,"chest",x,y,z,w,h-.047,d,.031,m)
        slab(r,"seal",x,top-.051,z,w+.013,.018,d+.013,.033,INK)
        slab(r,"lid",x,top-.037,z,w+.019,.037,d+.019,.027,m)
    for s in SIDES:
        u = x+s*(a-.034)
        for k in SIDES:
            v = z+k*(b-.034)
            box(r,"angle",u,y+.5*h,v,.084,h-.022,.084,ALLOY)
            for t in (y+.03,top-.033):
                slab(r,"shoe",u,t-.025,v,.101,.05,.101,.014,STEEL)
                if k>0:
                    disc(r,u,t,v+.046,.011,.012,INK,5)
        for k in SIDES:
            v = z+k*b
            p = x+s*w*.301
            box(r,"catch",p,top-.076,v,.071,.121,.037,INK)
            if k>0:
                box(r,"hasp",p,top-.079,v+.023,.048,.077,.022,BRASS)
                shaft(r,p-.037,p+.037,top-.063,v+.037,.012,STEEL,6)
                if opened:
                    strip(r,p,top-.106,v+.034,s*.028,-.055,.031,STEEL)
            else:
                shaft(r,p-.046,p+.046,top-.019,v-.019,.019,STEEL,6)
        side = x+s*a
        box(r,"grip_plate",side,y+h*.47,z,.023,h*.53,d*.45,DARK)
        wire(r,[(side,y+h*.57,z-d*.153),(side+s*.027,y+h*.5,z-d*.153),
             (side+s*.027,y+h*.34,z-d*.122),(side+s*.027,y+h*.34,z+d*.122),
             (side+s*.027,y+h*.5,z+d*.153),(side,y+h*.57,z+d*.153)],.011,STEEL,6)
        for k in SIDES:
            box(r,"rib",x+s*w*.199,y+h*.429,z+k*b,.031,h*.722,.026,ALLOY)
    if not opened:
        panel(r,"tag",x,y+h*.49,z+b,.286,.113,.023,.014,DARK)
        box(r,"paper",x-.028,y+h*.49,z+b+.012,.188,.079,.011,CREAM)
        for i in range(6):
            box(r,"bar",x-.103+i*.023,y+h*.49,z+b+.018,.007+.004*(i%3),.045,.009,INK)


@model((.58,.72,1),4500)
def loot_crates(r):
    trunk(r,0,0,0,.842,.275,.837,NAVY)
    trunk(r,-.063,.275,-.073,.701,.214,.603,FABRIC)
    trunk(r,.047,.489,.097,.642,.164,.338,TILE,True)
    # Szeroki pas wokół dolnej skrzyni z luźną końcówką za klamrą.
    for z in (-.43,.43):
        box(r,"belt",.302,.137,z,.076,.267,.015,WOOD)
    box(r,"belt",.302,.277,0,.076,.013,.868,WOOD)
    box(r,"buckle",.302,.18,.441,.104,.091,.022,STEEL)
    box(r,"slot",.302,.18,.453,.077,.047,.011,INK)
    chunk(r,"loose",(.333,.117,.459),(.063,.151,.012),(0,0,24),FABRIC)
    for j in range(4):
        strip(r,-.104+j*.022,.026,.42,.015,.033-.005*j,.007,STEEL,.009)
    # Oś zawiasu i wszystkie okucia wieka w tym samym układzie lokalnym.
    def lid(x,u,v):
        return (.047+x,.65+.883*u+.469*v,-.079-.469*u+.883*v)
    def plate(x,u,v,w,h,d,m):
        loft(r,"lid",[[lid(x+i*w/2,u+j*h/2,t) for i,j in
             ((-1,-1),(1,-1),(1,1),(-1,1))] for t in (v-d/2,v+d/2)],m)
    plate(0,.168,0,.644,.336,.039,TILE)
    for j in range(5):
        plate(.091*(j-2),.168,-.024,.027,.257,.018,ALLOY)
    plate(0,.168,.02,.56,.272,.017,INK)
    plate(0,.169,.029,.497,.221,.012,ALLOY)
    for s in SIDES:
        for i in (0,1):
            plate(s*.287,.033+i*.268,.003,.077,.078,.054,STEEL)
        plate(s*.194,.305,.029,.061,.063,.029,BRASS)
        wire(r,[(.047+s*.294,.616,.151),lid(s*.294,.168,.022)],.008,WOOD)
        for i in range(3):
            plate(s*(.055+.065*i),.171,.036,.027,.161,.014,DARK)
    for i,(x,z) in enumerate(((-.169,.024),(-.168,.166),(-.041,.083))):
        y = .692+i*.013
        turned(r,x,z,[(.519,.057),(.537,.062),(.545,.057),(y-.043,.057),
               (y-.04,.058),(y-.013,.058),(y-.01,.063),(y,.063),(y,.052),(y-.007,.05)],
               STEEL,9,{2:(CREAM,BRASS,NAVY)[i],4:ALLOY,6:STEEL},ALLOY)
        box(r,"key",x,y-.005,z,.017,.013,.044,DARK)
    for i in range(2):
        x,z = .075+i*.133,.167
        turned(r,x,z,[(.519,.059),(.659,.062),(.689,.061),(.704,.055),
               (.704,.023),(.675,.022)],PAPER,12,{1:FABRIC,4:WOOD},DARK)
        wire(r,[(x+(.024+j*.0015)*cos(.6*j),.704,z+(.024+j*.0015)*sin(.6*j))
             for j in range(21)],.0035,CREAM,4)
    for i,x in enumerate((.092,.232)):
        y = .715-i*.024
        slab(r,"parcel",x,.521,.02,.131,y-.521,.134,.019,CREAM if i else WOOD)
        prism(r,"fold",[(x-.062,-.046),(x+.062,-.046),(x,.028)],"y",y-.005,y+.007,PAPER)
        box(r,"twine",x,y+.006,.021,.014,.013,.136,RUST)
        box(r,"tie",x,y+.003,.033,.131,.014,.012,FABRIC)
        box(r,"twine",x,.607,.086,.013,2*(y-.607),.009,RUST)
    wire(r,[(-.147,.582,.291),(-.121,.548,.324),(-.069,.526,.343),
         (-.047,.493,.344),(-.055,.471,.346)],.005,BRASS)
    disc(r,-.055,.464,.338,.028,.018,ALLOY,8)
    strip(r,-.052,.45,.357,.014,.03,.008,INK,.008)
    wire(r,[(-.141,.592,.286),(-.092,.59,.312),(-.073,.564,.322)],.005,BRASS)


def skyline(r,x,z,w,d,levels,ruin=False):
    def corner(i,y):
        return (x+w*(-.5 if i%4 in (0,3) else .5),y,z+d*(-.5 if i%4<2 else .5))
    for i in range(4):
        rod(r,"column",corner(i,levels[0]),corner(i,levels[-1]+(.017*i if ruin else 0)),
            .006,BLUE,4)
        for j,y in enumerate(levels):
            if ruin and j==len(levels)-1 and i in (1,2):
                continue
            rod(r,"floor",corner(i,y),corner(i+1,y),.004,BLUE,4)
            if j and i in (1,2):
                rod(r,"brace",corner(i+j%2,levels[j-1]),corner(i+1-j%2,y),.003,BLUE,4)


@model((.49,.53,1),6000)
def holo_table(r):
    # Skrócona noga na cegle. Z tyłu podwieszony zasilacz z rozciętą osłoną.
    slab(r,"brick",-.482,0,.252,.221,.086,.139,.013,RUST)
    for i in range(3):
        strip(r,-.556+i*.042,.03,.321,.018,.026,.008,WOOD)
    for s in SIDES:
        for k in SIDES:
            y = .086 if (s,k)==(-1,1) else 0
            x,z = s*.482,k*.252
            drum(r,"boot",x,z,y,y+.036,.055,RUBBER,10,.041)
            rod(r,"pipe",(x,y+.023,z),(.405*s,.454,.218*k),.029,STEEL,10)
            drum(r,"socket",.414*s,.222*k,.378,.451,.05,ALLOY,10)
            box(r,"joint",.414*s,.398,.224*k,.113,.031,.083,BRASS)
        shaft(r,-.46,.46,.177 if s>0 else .133,.239*s,.017,DARK)
        disc(r,.448*s,.194,-.242,.021,.484,ALLOY)
    panel(r,"ups",-.149,.271,-.219,.499,.235,.207,.034,NAVY)
    for x in (-.332,.042):
        box(r,"hanger",x,.402,-.22,.047,.061,.154,DARK)
    for i in range(8):
        box(r,"vent",-.337+i*.034,.261,-.114,.016,.133,.017,INK)
    disc(r,.028,.254,-.123,.042,.044,STEEL)
    wire(r,[(.028,.255,-.085),(.108,.131,.04),(.249,.037,.053),(.472,.018,.104),
         (.637,.018,.041),(.656,.043,-.092),(.604,.25,-.124),(.591,.462,-.121)],.018,INK,7)
    wire(r,[(-.336,.282,-.29),(-.458,.165,-.336),(-.536,.117,-.31),
         (-.626,.166,-.194),(-.633,.3,-.153),(-.578,.451,-.136)],.012,BRASS,6)
    slab(r,"bench",0,.419,-.046,1.4,.069,.732,.103,ALLOY)
    slab(r,"rubber",0,.483,-.046,1.357,.021,.696,.094,INK)
    for s in SIDES:
        box(r,"stripe",s*.392,.458,.321,.356,.019,.012,BRASS)
        for j in range(3):
            disc(r,s*(.42+.061*j),.457,.325,.013,.015,DARK,6)
    x,z = -.062,-.065
    turned(r,x,z,[(.498,.398),(.531,.398),(.554,.367),(.57,.367),(.57,.33),
           (.547,.311),(.547,.28),(.552,.27),(.552,.222),(.538,.21)],
           NAVY,32,{1:ALLOY,2:DARK,3:STEEL,4:INK,5:BLUE,7:ALLOY,8:BLUE},INK)
    for i in range(24):
        t = i*pi/12
        chunk(r,"tick",(x+.348*cos(t),.57,z+.348*sin(t)),(.032,.009,.012),
              (0,-15*i,0),BLUE if i%4==0 else DARK)
    drum(r,"lens",x,z,.534,.555,.217,NAVY,24)
    drum(r,"source",x,z,.55,.571,.087,BLUE,20)
    for i in range(-3,4):
        u = .047*i
        v = (.207**2-u*u)**.5
        box(r,"grid",x+u,.556,z,.005,.008,2*v,ALLOY)
        box(r,"grid",x,.56,z+u,2*v,.014,.005,ALLOY)
    # Rozebrane skrzydło, rdzeń z cofniętym piętrem technicznym i maszt.
    skyline(r,x-.028,z-.013,.155,.14,[.556,.613,.68,.747,.814,.881,.948])
    box(r,"cornice",x-.028,.947,z-.013,.159,.009,.145,BLUE)
    skyline(r,x-.028,z-.013,.103,.086,[.948,.992])
    skyline(r,x+.111,z+.019,.106,.157,[.546,.611,.679,.747],True)
    skyline(r,x-.161,z+.032,.096,.103,[.54,.611,.677],True)
    box(r,"roof",x-.028,.992,z-.013,.107,.008,.09,BLUE)
    drum(r,"mast",x-.045,z-.01,.988,1.037,.007,BLUE,6)
    drum(r,"beacon",x-.045,z-.01,1.032,1.05,.017,AMBER,8)
    for s in SIDES:
        box(r,"rail",.372+s*.181,.46,.351,.031,.079,.185,DARK)
    slab(r,"keyboard",.372,.495,.357,.499,.032,.186,.018,NAVY)
    for j in range(4):
        for i in range(12):
            if j==3 and 3<=i<=7:
                continue
            box(r,"key",.166+i*.037,.532,.299+j*.038,.03,.017,.029,
                STEEL if i<9 else (BRASS if j==2 else ALLOY))
    box(r,"space",.351,.533,.413,.176,.02,.029,CREAM)
    wire(r,[(.611,.51,.374),(.651,.515,.354),(.667,.521,.265),(.633,.532,.175),
         (.579,.53,.152)],.009,RUBBER,6)
    for j in range(4):
        chunk(r,"wear",(-.514+.031*j,.505,.237),(.014,.008,.066-.01*j),(0,-36,0),ALLOY)
    for s in SIDES:
        x = .534 if s>0 else -.566
        slab(r,"switches",x,.501,-.054,.185,.041,.448,.032,ALLOY)
        for i in range(3):
            v = -.212+i*.091
            box(r,"slot",x,.544,v,.132,.013,.024,INK)
            box(r,"slider",x+.037*cos(i*4+s),.559,v,.023,.029,.046,CREAM)
        drum(r,"dial",x,.082,.537,.581,.063,DARK,12)
        drum(r,"grip",x,.082,.577,.593,.05,STEEL,12)
        chunk(r,"pointer",(x+.018*s,.594,.095),(.043,.008,.01),(0,-31*s,0),INK)


def ribbon(r,x,y,z,path,w,m):
    loft(r,"silk",[[(x+u+s*w,y+v,z+b+t*.005) for s,t in
         ((-1,-1),(1,-1),(1,1),(-1,1))] for u,v,b in path],m,
         face_mat=lambda k,i: CREAM if i==1 else None)


@model((.38,.21,1),3500)
def lamplighter_lamp(r):
    # Koło leży obrzeżem na ziemi. Wspornik osadzony mimośrodowo na jednym z ramion.
    turned(r,0,0,[(0,.216),(.019,.22),(.031,.195),(.083,.189),(.089,.176),
           (.089,.146),(.036,.14),(.032,.122)],RUST,20,{1:STEEL,2:ALLOY,4:STEEL},DARK)
    for i in range(8):
        t = i*pi/4
        beam(r,"spoke",(.041*cos(t),.056,.041*sin(t)),(.155*cos(t),.056,.155*sin(t)),
             .033,.042,ALLOY)
    drum(r,"hub",0,0,.026,.097,.062,ALLOY,12)
    drum(r,"bolt",0,0,.091,.115,.037,BRASS,6)
    x = -.119
    turned(r,x,0,[(.061,.066),(.097,.066),(.118,.055),(.16,.047),(.176,.054),(.196,.054),
           (.21,.039),(.315,.036),(.333,.045),(.354,.045),(.364,.026),(.83,.023),
           (.86,.034),(.906,.032),(.924,.022),(1.428,.02),(1.452,.032),(1.472,.03),
           (1.49,.018),(1.536,.019),(1.568,.032),(1.58,.009)],TILE,10,
           {0:DARK,1:ALLOY,4:BRASS,8:BRASS,11:BRASS,13:BRASS,16:BRASS,19:BRASS,20:BRASS})
    for i in range(6):
        t = i*pi/3
        drum(r,"flute",x+.035*cos(t),.035*sin(t),.205,.333,.007,ALLOY,5)
    wire(r,[(x,1.467,0),(-.068,1.522,0),(.026,1.546,0),(.084,1.533,0),
         (.116,1.499,0),(.107,1.465,0),(.078,1.453,0),(.059,1.473,0),
         (.07,1.491,0)],.015,TILE,7)
    wire(r,[(x,1.32,0),(-.093,1.409,0),(-.046,1.463,0),(.011,1.478,0),
         (.032,1.502,0),(.019,1.541,0)],.009,BRASS,6)
    c = .079
    drum(r,"suspension",c,0,1.368,1.462,.014,BRASS,8)
    # Czterospadowy daszek i mosiężny rant.
    for y,a,b,h,m in ((1.302,.137,.137,.025,DARK),(1.323,.13,.044,.069,TILE),
                      (1.384,.049,.043,.025,BRASS),(.971,.038,.102,.049,TILE),
                      (1.013,.111,.111,.026,DARK)):
        loft(r,"shade",[[(c+s*u,v,k*u) for s,k in ((-1,-1),(1,-1),(1,1),(-1,1))]
             for u,v in ((a,y),(b,y+h))],m)
    for s in SIDES:
        for k in SIDES:
            rod(r,"mullion",(c+s*.094,1.031,k*.094),(c+s*.114,1.312,k*.114),.012,BRASS,6)
            rod(r,"rib",(c+s*.126,1.32,k*.126),(c+s*.041,1.392,k*.041),.007,ALLOY,5)
    # Szkło zaznaczone fasetami i refleksami na obrzeżach, środek przepuszcza światło.
    for i in range(4):
        t = i*pi/2
        def pane(u,y,d=0):
            a = .094+(y-1.031)*.071+d
            return (c+u*cos(t)+a*sin(t),y,a*cos(t)-u*sin(t))
        for path,m in [([(-.089,1.033),(-.108,1.308),(-.062,1.308),(-.079,1.158)],ALLOY),
                       ([(.094,1.306),(.11,1.306),(.09,1.034),(.053,1.034)],STEEL),
                       ([(-.076,1.272),(-.038,1.307),(-.019,1.307),(-.078,1.248)],PAPER)]:
            loft(r,"facet",[[pane(u,y,d) for u,y in path] for d in (-.005,.004)],m)
        if i==0:
            wire(r,[pane(u,y) for u,y in ((-.101,1.176),(-.055,1.144),(-.061,1.115),
                 (-.021,1.102),(-.028,1.075),(.006,1.033))],.004,INK,4)
            wire(r,[pane(-.021,1.102),pane(.027,1.091),pane(.083,1.052)],.004,DARK,4)
            for u,y in ((-.072,1.155),(.049,1.075)):
                chunk(r,"tape",(c+u,y,.104+.071*(y-1.12)),(.068,.023,.012),(4,0,48),FABRIC)
        for s in SIDES:
            wire(r,[pane(s*.101,1.249),pane(s*.087,1.279),pane(s*.047,1.304)],.006,TILE,5)
        wire(r,[pane(.093,1.216),pane(.063,1.262),pane(.059,1.278)],.004,CREAM,4)
    for i in range(5):
        box(r,"vent",c-.088+i*.044,1.314,.137,.025,.014,.009,BRASS)
    turned(r,c,0,[(.931,.011),(.963,.034),(.987,.026)],BRASS,8)
    drum(r,"socket",c,0,1.247,1.31,.048,ALLOY,10)
    drum(r,"collar",c,0,1.234,1.263,.038,BRASS,10)
    wire(r,[(c-.022,1.248,0),(c-.041,1.129,0),(c-.021,1.098,0),(c,1.195,0),
         (c+.023,1.098,0),(c+.043,1.129,0),(c+.022,1.248,0)],.012,AMBER,7)
    wire(r,[(x,.863,.018),(x,.863,.063),(x,.8,.083),(x,.782,.068),
         (x,.795,.041),(x,.836,.034),(x,.862,.049)],.008,STEEL,6)
    panel(r,"lock",x,.793,.078,.073,.065,.036,.009,BRASS)
    disc(r,x,.796,.092,.01,.012,DARK,8)
    box(r,"keyhole",x,.785,.099,.009,.021,.01,INK)
    drum(r,"knot",x,0,.701,.758,.036,FABRIC,9)
    for s in SIDES:
        ribbon(r,x,.737,.027,[(0,0,0),(.049*s,.035,.01),(.068*s,.028,.032),
               (.057*s,-.013,.039),(.003*s,-.009,.021)],.014,FABRIC)
    ribbon(r,x,.727,.025,[(0,0,0),(.034,-.072,.03),(.065,-.142,.022),(.056,-.216,.061),
           (.088,-.297,.036)],.019,FABRIC)
    ribbon(r,x,.73,.02,[(0,0,0),(-.03,-.063,.033),(-.047,-.125,.022),
           (-.038,-.189,.048)],.016,FABRIC)
    wire(r,[(x,.286,.031),(-.076,.267,.082),(-.054,.13,.099),(.028,.095,.123),
         (.132,.098,.104),(.197,.058,.099),(.206,.013,.043),(.215,.012,-.064)],.011,INK,6)


def cog(r,x,y,z,a,n,m):
    path = [(x+a*b*cos(tau*(i+u)/n),z+a*b*sin(tau*(i+u)/n))
            for i in range(n) for u,b in ((0,.78),(.17,1),(.52,1),(.69,.78))]
    prism(r,"gear",path,"y",y,y+.014,m)
    drum(r,"pin",x,z,y+.011,y+.025,a*.231,STEEL,8)
    if a>.05:
        for i in range(5):
            t = tau*i/5
            drum(r,"recess",x+.5*a*cos(t),z+.5*a*sin(t),y+.01,y+.018,a*.157,DARK,6)


@model((.42,.88,1),4600)
def mira_table(r):
    turned(r,0,0,[(0,.274),(.032,.284),(.05,.268),(.078,.132),(.092,.116),(.12,.078),
           (.167,.073),(.18,.059),(.536,.049),(.55,.078),(.604,.088),(.636,.211)],
           TILE,16,{0:INK,1:BRASS,4:ALLOY,6:BRASS,8:BRASS,10:ALLOY})
    for i in range(6):
        t = i*pi/3
        drum(r,"fastener",.214*cos(t),.214*sin(t),.05,.073,.017,STEEL,6)
    turned(r,0,0,[(.63,.449),(.649,.494),(.669,.5),(.697,.5),(.703,.482)],
           WOOD,32,{1:DARK,2:BRASS,3:STEEL},CREAM)
    # Zegar rozebrany na filcowej wkładce tacy.
    slab(r,"tray",-.138,.7,.082,.428,.03,.387,.036,STEEL)
    slab(r,"felt",-.138,.726,.082,.401,.012,.356,.023,NAVY)
    for s in SIDES:
        box(r,"rim",-.138,.738,.082+s*.184,.355,.026,.015,ALLOY)
        box(r,"rim",-.138+s*.204,.738,.082,.013,.026,.318,ALLOY)
    for x,z,a,n,m in ((-.212,.051,.09,14,BRASS),(-.071,-.009,.052,10,STEEL),
                      (-.037,.103,.057,11,BRASS),(-.272,.186,.035,8,CREAM)):
        cog(r,x,.735,z,a,n,m)
    wire(r,[(-.141+(.009+.0013*i)*cos(.44*i),.743,.196+(.009+.0013*i)*sin(.44*i))
         for i in range(36)],.005,STEEL,4)
    for i in range(3):
        box(r,"spring",-.038,.742,.191+i*.022,.091-i*.012,.012,.009,BRASS)
    # Składana lupa na zacisku z dwoma przegubami.
    slab(r,"base",-.294,.7,-.209,.151,.039,.127,.018,TILE)
    for a,b in (((-.294,.735,-.21),(-.281,.916,-.191)),
                ((-.281,.916,-.191),(-.203,.872,-.027))):
        rod(r,"arm",a,b,.015,ALLOY,8)
        shaft(r,b[0]-.028,b[0]+.028,b[1],b[2],.03,BRASS)
    arc(r,"loupe","y",.863,.026,.094,.094,.062,0,359,.014,DARK,22,-.201)
    arc(r,"glint","y",.869,.01,.084,.084,.062,118,207,.012,PAPER,8,-.201)
    arc(r,"glint","y",.869,.01,.084,.084,.062,313,343,.007,STEEL,4,-.201)
    # Kubek z rozchylonymi pilnikami i okuciami przy rękojeściach.
    turned(r,.113,-.277,[(.701,.069),(.72,.074),(.821,.082),(.835,.083),
           (.835,.071),(.788,.067)],TILE,14,{0:ALLOY,2:BRASS,3:CREAM},INK)
    wire(r,[(.183,.812,-.277),(.238,.815,-.277),(.251,.789,-.277),(.232,.74,-.277),
         (.18,.739,-.277)],.011,BRASS,6)
    for i in range(5):
        t = i*tau/5
        def file_point(d):
            return (.113+cos(t)*(.029+d*.062),.771+(.185-.014*(i%3))*d,-.277+sin(t)*(.029+d*.062))
        beam(r,"rasp",file_point(0),file_point(.62),.017,.012,STEEL)
        rod(r,"ferrule",file_point(.56),file_point(.69),.014,BRASS,7)
        rod(r,"handle",file_point(.66),file_point(1),.012,RUST if i%2 else WOOD,8,.021)
    # Złożone paliczki obejmują wnętrze metalowej dłoni.
    prism(r,"napkin",[(.097,-.134),(.367,-.123),(.401,.114),(.352,.29),
          (.158,.323),(.092,.267)],"y",.7,.713,FABRIC)
    for j in range(6):
        box(r,"stitch",.115,.715,-.087+j*.051,.019,.008,.01,PAPER)
    disc(r,.242,.769,-.099,.062,.107,ALLOY,12)
    disc(r,.242,.769,-.08,.068,.025,BRASS,12)
    slab(r,"palm",.241,.71,.077,.177,.076,.172,.028,DARK)
    slab(r,"shell",.241,.78,.071,.156,.032,.136,.024,CREAM)
    for j in range(4):
        x = .176+.043*j
        z = .241-.012*abs(j-1)
        beam(r,"tendon",(x,.807,.036),(x,.81,.132),.012,.013,BRASS)
        shaft(r,x-.02,x+.02,.773,.153,.029,ALLOY)
        beam(r,"finger",(x,.771,.156),(x,.75,z),.033,.043,PAPER)
        shaft(r,x-.018,x+.018,.749,z,.023,BRASS)
        beam(r,"tip",(x,.75,z),(x,.724,z-.039),.031,.024,STEEL)
    beam(r,"thumb",(.312,.759,.044),(.363,.738,.127),.041,.046,CREAM)
    disc(r,.355,.739,.116,.026,.032,BRASS,8)
    beam(r,"tip",(.357,.74,.134),(.334,.729,.19),.032,.032,STEEL)
    for j in range(3):
        chunk(r,"scratch",(-.164+.024*j,.705,.379),(.009,.009,.071-.014*j),(0,51,0),RUST)
    # Dwa kubki po „Pij powoli”: pełny i do połowy wypity.
    for x,z,m,level,a in ((.345,-.262,NAVY,.783,.6),(.03,.408,CREAM,.75,2.4)):
        drum(r,"cup",x,z,.7,.796,.035,m,14,.041)
        drum(r,"tea",x,z,level,level+.0145,.0415 if level>.77 else .042,RUST,14)
        wire(r,[(x+(.036+.03*sin(t))*cos(a),.717+.06*t/pi,z+(.036+.03*sin(t))*sin(a))
             for t in (0,.6,1.2,1.9,2.5,pi)],.006,m,5)

def caster(r,x,z):
    for w,a,m in ((.046,.078,RUBBER),(.058,.052,ALLOY),(.099,.017,BRASS)):
        shaft(r,x-w/2,x+w/2,.078,z,a,m,12 if w<.06 else 6)
    for k in SIDES:
        u = x+.037*k
        prism(r,"fork",[(z-.022,.069),(z+.023,.068),(z+.061,.179),(z-.012,.182)],
              "x",u-.009,u+.009,STEEL)
    box(r,"yoke",x,.178,z+.036,.096,.025,.075,ALLOY)
    drum(r,"swivel",x,z+.036,.181,.227,.039,DARK,8)
    box(r,"pivot",x,.166,z-.019,.067,.028,.052,DARK)
    chunk(r,"brake",(x,.169,z-.068),(.051,.018,.1),(12,0,0),BRASS)
    box(r,"pedal",x,.178,z-.107,.077,.023,.042,RUBBER)
    drum(r,"leg",x,z+.036,.219,.463,.026,STEEL,8)
    drum(r,"collar",x,z+.036,.264,.321,.036,TILE,8)


def boot(r,x,z):
    form(r,"sole",x,z,[(0,.077,.148,0),(.03,.081,.153,0)],RUBBER,10)
    form(r,"boot",x,z,[(.025,.078,.151,0),(.087,.077,.14,0),(.116,.069,.089,-.038),
         (.193,.071,.074,-.061),(.199,.054,.06,-.061),(.155,.052,.059,-.061)],RUST,10)
    drum(r,"inside",x,z-.061,.153,.163,.053,INK,10)
    for i in range(3):
        v = z+(.096,.049,.043)[i]
        wire(r,[(x-.044,.091+.018*i,v-.015),(x,.1+.018*i,v+.004),
             (x+.044,.091+.018*i,v-.015)],.006,CREAM,5)
    box(r,"loop",x,.182,z-.128,.024,.081,.017,WOOD)


def drip(r):
    x,z = -.418,-.564
    drum(r,"stand",x,z,.292,1.389,.019,ALLOY,10)
    for y in (.338,.464,1.169):
        drum(r,"clamp",x,z,y,y+.056,.029,BRASS,8)
        if y<1:
            shaft(r,x,-.315,y+.024,z,.02,STEEL)
    box(r,"mount",-.33,.415,z,.046,.16,.054,TILE)
    drum(r,"extension",x,z,1.351,1.574,.012,STEEL,8)
    wire(r,[(x,1.481,z),(x,1.56,z),(-.39,1.586,z),(-.247,1.586,z),
         (-.217,1.558,z),(-.226,1.521,z),(-.259,1.517,z),(-.265,1.541,z)],.013,STEEL,7)
    x = -.243
    wire(r,[(x-.051,1.411,z),(x-.052,1.475,z),(x,1.536,z),
         (x+.052,1.475,z),(x+.051,1.411,z)],.008,WOOD,5)
    turned(r,x,z,[(1.161,.021),(1.2,.024),(1.239,.062),(1.368,.062),
           (1.378,.069),(1.439,.069),(1.448,.057)],CREAM,12,
           {0:TILE,1:STEEL,2:PAPER,3:WOOD,4:FABRIC})
    for i in range(4):
        box(r,"line",x,1.253+i*.028,z+.061,.036 if i%2 else .06,.01,.01,ALLOY)
    drum(r,"chamber",x,z,1.097,1.166,.016,BRASS,8)
    wire(r,[(x,1.107,z),(-.229,1.01,-.505),(-.259,.913,-.354),(-.321,.787,-.205),
         (-.399,.734,-.099),(-.422,.599,-.036),(-.423,.411,-.028),
         (-.411,.355,-.081),(-.391,.395,-.166),(-.394,.586,-.189),
         (-.37,.646,-.182),(-.319,.659,-.152),(-.28,.627,-.131),(-.185,.626,-.084)],.007,CREAM,6)
    box(r,"valve",-.421,.541,-.031,.034,.061,.031,TILE)
    shaft(r,-.209,-.153,.63,-.083,.014,STEEL,7)
    slab(r,"pad",-.221,.617,-.108,.118,.009,.092,.014,CREAM)


@model((1.08,.56,.81),6500)
def treatment_bed(r):
    for s in SIDES:
        x = .334*s
        for z in (-.834,.769):
            caster(r,x,z)
        disc(r,x,.293,-.823,.018,1.65,ALLOY,8)
        box(r,"frame",x,.452,0,.056,.076,1.86,TILE)
        if s==1:
            for z in (-.791,.812):
                shaft(r,-.341,.341,.452,z,.021,ALLOY)
        rod(r,"lift",(x,.472,-.563),(x,.714,-.724),.019,STEEL,8)
        shaft(r,x-.036,x+.036,.466,-.271,.042,ALLOY)
        shaft(r,x-.042,x+.042,.466,-.271,.023,BRASS)
    slab(r,"deck",0,.46,.319,.738,.05,1.205,.054,ALLOY)
    slab(r,"mattress",0,.502,.318,.73,.106,1.195,.044,CREAM)
    slab(r,"sheet",0,.601,.317,.735,.019,1.193,.047,PAPER)
    # Jeden układ współrzędnych dla podniesionego segmentu i poszewki.
    def back(x,u,h):
        return (x,.62+.474*u+.881*h,-.27-.881*u+.474*h)
    for h,t,w,m in ((-.161,.053,.735,ALLOY),(-.114,.114,.724,CREAM),(-.015,.019,.728,PAPER)):
        loft(r,"back",[[back(s*w/2,u,v) for s,v in ((-1,h),(1,h),(1,h+t),(-1,h+t))]
             for u in (0,.686)],m)
    loft(r,"pillow",[[back(x,.473+a*cos(tau*i/12),.061+b*sin(tau*i/12)) for i in range(12)]
         for x,a,b in ((-.306,.175,.025),(-.25,.182,.081),(-.117,.19,.099),
         (.082,.169,.087),(.201,.182,.101),(.278,.158,.029))],PAPER,
         face_mat=lambda k,i: CREAM if k==0 or i in (0,5) else None)
    shaft(r,-.36,.36,.549,-.308,.061,ALLOY,12)
    # Składana poręcz po stronie przeciwnej do kroplówki.
    wire(r,[(.421,.459,-.129),(.421,.743,-.129),(.421,.79,-.172),(.421,.79,-.666),
         (.421,.743,-.713),(.421,.459,-.713)],.021,STEEL,8)
    disc(r,.421,.79,-.617,.03,.325,TILE,10)
    disc(r,.421,.635,-.712,.016,.584,ALLOY,8)
    for z in (-.129,-.713):
        shaft(r,.341,.435,.456,z,.036,DARK)
        shaft(r,.428,.451,.456,z,.021,BRASS)
    for s in SIDES:
        x = .382*s
        disc(r,x,.514,-.985,.045,.147,RUBBER,10)
        disc(r,x,.491,.853,.045,.143,RUBBER,10)
        wire(r,[(x,.455,-.862),(x,1.005,-.938),(x*.87,1.071,-.948),
             (0,1.071,-.948)],.024,STEEL,8)
        shaft(r,.319*s,.397*s,.462,-.864,.037,TILE)
        wire(r,[(x,.455,.87),(x,.829,.906),(x*.87,.881,.912),(0,.881,.912)],.023,STEEL,8)
        shaft(r,.322*s,.393*s,.464,.869,.034,DARK)
    panel(r,"end",0,.749,.903,.751,.173,.041,.039,TILE)
    panel(r,"board",.065,.719,.942,.337,.266,.033,.024,WOOD)
    box(r,"chart",.065,.712,.962,.274,.222,.012,PAPER)
    box(r,"clip",.065,.825,.968,.129,.046,.025,ALLOY)
    for i in range(5):
        box(r,"entry",.035,.782-i*.032,.969,.151+.036*cos(i*3),.009,.008,DARK)
        box(r,"tick",.166,.782-i*.032,.969,.021,.014,.009,TILE)
    for x in (-.063,.193):
        wire(r,[(x,.843,.947),(x,.903,.947),(x,.912,.907),(x,.883,.884),
             (x,.836,.909)],.009,BRASS,5)
    # Pofałdowany koc zachodzi poza materac. Pasma są częścią tego samego poszycia.
    rows = [(.012,.036),(.074,.05),(.121,.024),(.146,.019),(.196,.027),
            (.304,.057),(.39,.025),(.583,.043),(.705,.03),(.747,.025),(.815,.044),(.86,.023)]
    rings = []
    for i,(z,h) in enumerate(rows):
        l = .467+.047*cos(i*1.6)
        b = .422+.038*sin(i*.9)
        path = [(-.397,l),(-.391,.602),(-.35,.648),(-.237,.65+h*.5),
                (-.121,.626+h),(.045,.65+h*.44),(.161,.628+h),(.319,.651),
                (.381,.625),(.408,b),(.388,b-.005),(.36,.6),(.312,.617),(-.346,.616),
                (-.369,.59),(-.376,l)]
        rings.append([(x,y,z+.016*sin(x*14+i*.55)) for x,y in path])
    loft(r,"blanket",rings,NAVY,face_mat=lambda k,i: {0:TILE,2:CREAM,3:FABRIC,
         8:CREAM,9:TILE}.get(k))
    for j in range(6):
        chunk(r,"stitch",(.399,.536,.233+j*.022),(.013,.031,.009),(22,0,-6),CREAM)
    drip(r)
    for x,z in ((.266,.189),(.081,.262)):
        boot(r,x,z)
    slab(r,"rack",.047,.083,-.398,.717,.034,.465,.031,DARK)
    for x in (-.303,.303):
        for z in (-.595,-.2):
            rod(r,"hanger",(x,.099,z),(x,.472,z),.012,STEEL,6)
    turned(r,.22,-.392,[(.113,.091),(.141,.133),(.245,.17),(.259,.176),
           (.27,.17),(.262,.153),(.174,.121),(.138,.081)],PAPER,20,
           {2:TILE,3:TILE,4:TILE,5:STEEL},ALLOY)
    form(r,"cloth",-.144,-.403,[(.112,.104,.125,0),(.176,.119,.149,0),
         (.25,.092,.127,-.02),(.267,.047,.096,0)],FABRIC,10)


@model((.39,.82,1),6000)
def rowboat(r):
    # X, półszerokość przy relingu i wznios. Stępka schodzi do Y=0, woda Y=.20.
    frames = [(-1.755,.332,.077),(-1.46,.468,.038),(-1.04,.559,.01),
              (-.63,.623,0),(-.22,.65,0),(.21,.647,.005),(.535,.616,.014),
              (.935,.53,.042),(1.262,.395,.084),(1.56,.196,.146),(1.769,.032,.217)]
    lines = [(.064,.49),(.137,.683),(.227,.816),(.331,.912),(.449,.976),(.579,1)]
    def hull(f,k,s,dy=0,dz=0):
        x,w,rise = f
        y,a = lines[k]
        return (x,y+rise+dy,s*(w*a+dz))
    loft(r,"keel",[[(x,y+rise,z) for z,y in ((-.027,0),(.027,0),(.047,.079),(-.047,.079))]
         for x,w,rise in frames],RUST)
    loft(r,"bottom",[[hull(f,0,s,dy,.01) for s,dy in ((-1,-.009),(1,-.009),(1,.039),(-1,.039))]
         for f in frames],WOOD,face_mat=lambda k,i: DARK if i==0 else None)
    for s in SIDES:
        for j in range(5):
            rings = [[hull(f,j,s,-.009),hull(f,j,s,-.009,.034),
                      hull(f,j+1,s,.009,.012),hull(f,j+1,s,.009,-.017)] for f in frames]
            loft(r,"strake",rings,(RUST,WOOD,TILE,WOOD,WOOD)[j],
                 face_mat=lambda k,i: INK if i==0 else RUST if i==2 else None)
        loft(r,"gunwale",[[hull(f,5,s,y,z) for y,z in
             ((-.017,-.036),(-.017,.035),(.021,.035),(.034,.021),(.034,-.036))]
             for f in frames],RUST,face_mat=lambda k,i: BRASS if i==1 else WOOD if i==3 else None)
    # Pawęż dopasowana do stopni poszycia, wysoka dziobnica.
    profile = [(s*.332*a,.077+y) for s,levels in ((-1,lines),(1,lines[::-1])) for y,a in levels]
    prism(r,"transom",profile,"x",-1.785,-1.732,WOOD)
    box(r,"cap",-1.759,.669,0,.076,.044,.703,RUST)
    prism(r,"stem",[(1.721,.235),(1.795,.21),(1.8,.889),(1.749,.844),(1.715,.765)],
          "z",-.045,.045,RUST)
    # Wręgi wewnętrzne, od dna do listwy burtowej.
    for f in frames[1:-2]:
        x,w,h = f
        for s in SIDES:
            path = [(s*(a*w-.009),y+h) for y,a in lines]
            path += [(s*(a*w-.048),y+h+.012) for y,a in lines[::-1]]
            prism(r,"rib",path,"x",x-.024,x+.024,RUST)
            drum(r,"nail",x,s*w,.606+h,.622+h,.014,STEEL,6)
        box(r,"floor_timber",x,.113+h,0,.048,.041,w*.975,WOOD)
    for j in range(-2,3):
        z = j*.104
        loft(r,"boards",[[(x,h+y,z+d) for y,d in
             ((.13,-.048),(.13,.048),(.153,.048),(.153,-.048))]
             for x,w,h in frames[2:8]],WOOD,face_mat=lambda k,i: RUST if i==1 else None)
    for x in (-.63,.535):
        for s in SIDES:
            box(r,"cleat",x,.388,.495*s,.278,.055,.101,RUST)
            prism(r,"knee",[(s*.49,.28),(s*.535,.407),(s*.405,.405)],
                  "x",x-.026,x+.026,ALLOY)
        slab(r,"thwart",x,.411,0,.258,.053,1.116,.028,WOOD)
        for k in SIDES:
            for s in SIDES:
                drum(r,"stud",x+.081*k,s*.493,.46,.471,.014,BRASS,6)
        prism(r,"split",[(x+.074,.004),(x+.081,.259),(x+.067,.403)],"y",.459,.468,RUST)
    # Dulki z otwartymi gniazdami.
    for s in SIDES:
        z = s*.644
        box(r,"socket",.21,.61,z,.153,.045,.086,ALLOY)
        drum(r,"pin",.21,z,.618,.68,.019,BRASS,8)
        wire(r,[(.152,.759,z),(.14,.703,z),(.17,.676,z),(.21,.663,z),
             (.253,.676,z),(.28,.704,z),(.272,.761,z)],.016,STEEL,7)
    # Oba wiosła oparte drzewcami na ławkach.
    for z,dx in ((-.329,0),(-.122,-.099)):
        y = .491
        shaft(r,-.979+dx,1.111+dx,y,z,.029,WOOD,10)
        for u,w,m in ((-.904,.053,BRASS),(-.207,.182,RUST),(.976,.059,BRASS),(1.107,.203,DARK)):
            shaft(r,u+dx-w/2,u+dx+w/2,y,z,.035,m)
        loft(r,"blade",[[(x+dx,y+b*sin(tau*i/8),z+a*cos(tau*i/8)) for i in range(8)]
             for x,a,b in ((-1.42,.061,.012),(-1.393,.082,.018),(-1.322,.086,.02),
             (-1.28,.085,.02),(-1.06,.062,.025),(-.956,.026,.027))],WOOD,
             face_mat=lambda k,i: TILE if k in (0,1) else CREAM if k==2 else None)
    # Blacha zaklepana po krzywiźnie dwóch sąsiednich klepek.
    loft(r,"patch",[[hull(f,j,1,dy,dz) for j,dz,dy in
         ((2,.018,-.015),(2,.052,-.015),(3,.054,0),(4,.049,.015),(4,.016,.015),(3,.009,0))]
         for f in frames[4:6]],ALLOY,face_mat=lambda k,i: STEEL if i==2 else None)
    for i in range(4):
        for y,z in ((.247,.596),(.429,.681)):
            disc(r,-.167+.105*i,y,z-.025,.014,.032,BRASS,6)
    # Złożony koc i termos na oddzielnych ławkach.
    for j in range(3):
        slab(r,"fold",-.626+.007*j,.461+.044*j,.212,.244,.047,.386-.011*j,.022,
             FABRIC if j!=1 else NAVY)
    for z in (.118,.311):
        box(r,"band",-.62,.596,z,.223,.015,.029,CREAM)
    for j in range(6):
        box(r,"fringe",-.721+.043*j,.567,.404,.013,.017,.05,FABRIC)
    turned(r,.545,.287,[(.46,.062),(.49,.07),(.682,.068),(.706,.055),
           (.765,.06),(.777,.051)],TILE,12,{0:STEEL,2:BRASS,3:ALLOY},STEEL)
    wire(r,[(.584,.65,.323),(.624,.651,.356),(.623,.54,.356),(.584,.541,.323)],.009,INK,6)
    # Bak dziobowy między burtami, zwój cumy i lampa naftowa z pałąkiem.
    loft(r,"foredeck",[[(x,y+h,s*(w-.018)) for s,y in ((-1,.54),(1,.54),(1,.584),(-1,.584))]
         for x,w,h in frames[8:]],WOOD)
    x = 1.416
    loft(r,"plinth",[[(u,y,s*.117) for s,y in ((-1,h),(1,h),(1,.727),(-1,.727))]
         for u,h in ((1.302,.666),(1.53,.715))],RUST)
    turned(r,x,0,[(.721,.098),(.743,.109),(.769,.083),(.788,.074),
           (.929,.067),(.934,.106),(.955,.101),(.997,.053),(1.021,.053)],
           DARK,12,{1:TILE,2:BRASS,3:AMBER,5:BRASS,6:TILE})
    for s in SIDES:
        drum(r,"guard",x+s*.083,0,.742,.945,.011,STEEL,6)
    wire(r,[(x+.124*cos(i*pi/10),.941+.159*sin(i*pi/10),0)
         for i in range(11)],.011,ALLOY,6)
    for s in SIDES:
        shaft(r,x+s*.074,x+s*.13,.942,0,.016,BRASS,6)
    for j in range(3):
        u = -.914+.046*j
        strip(r,u,.478,.592+j*.007,.017,.066-.014*j,.013,RUST,.022)
    for i in range(4):
        u = -.487+.058*i
        box(r,"stitch",u,.613,.637+.004*i,.026,.012,.056,ALLOY)
    drum(r,"bollard",-.214,.648,.607,.681,.029,ALLOY,8)
    shaft(r,-.315,-.117,.681,.648,.019,STEEL)
    wire(r,[(-.255,.662,.646),(-.226,.659,.602),(-.18,.651,.628),(-.206,.64,.682),
         (-.26,.634,.644),(-.286,.594,.54),(-.324,.399,.431),(-.32,.224,.261),
         (-.351,.17,.159)]+[(-.275+(.159-.0025*i)*cos(2.07+i*.47),.168,
         .025+(.159-.0025*i)*sin(2.07+i*.47)) for i in range(48)],.014,CREAM,5)


if __name__=="__main__":
    H.main()
