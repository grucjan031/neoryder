"""Serwerownia Bajta. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_net.py -- [--only kz_net_arcade]
"""
import sys
from math import cos, sin, tau, pi
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, fan, mark, surface,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST,
    CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC, GLASS,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_net"
model = H.model
hall_export = H.export


def export(name, preview):
    record = hall_export(name, preview)
    lo, hi = record["bounds"][2]
    record["bounds"][2] = (-hi,-lo)
    return record


def turn(r,x,z,levels,m,n=10,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(i*tau/n),y,z+a*sin(i*tau/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def hoop(r,x,y,z,a,t,m,n=12,flat=False):
    wire(r,[(x+a*cos(tau*i/n),y if flat else y+a*sin(tau*i/n),
             z+a*sin(tau*i/n) if flat else z) for i in range(n+1)],t,m,5)


def mug(r,x,y,z,s=1):
    turn(r,x,z,[(y+h,a) for h,a in ((0,.034),(.011,.04),(.069,.042),
         (.079,.042),(.102,.043),(.102,.035),(.089,.035))],PAPER,12,{2:TILE,4:STEEL},RUST)
    wire(r,[(x+s*u,y+v,z) for u,v in
            ((.038,.082),(.065,.083),(.076,.071),(.071,.04),(.04,.023))],.008,PAPER,6)


def mascot(r,s):
    # Warstwy emalii, od obrysu kasku po wąsy.
    def paint(d,pts,m):
        prism(r,"decal",pts,"x",s*.387,s*(.394+.65*d),m)

    def dot(d,z,y,a,m):
        rod(r,"spot",(s*.388,y,z),(s*(.394+.65*d),y,z),a,m,12)

    dot(0,-.074,.551,.235,INK)
    dot(.005,-.074,.551,.217,BRASS)
    paint(.01,[(-.24,.434),(-.21,.587),(-.111,.661),(.018,.58),(.168,.453),
               (.048,.388),(-.08,.369)],INK)
    paint(.015,[(-.217,.439),(-.172,.575),(-.085,.622),(.142,.456),
                (.036,.417),(-.099,.39)],PAPER)
    dot(.02,-.158,.587,.082,INK)
    dot(.025,-.158,.587,.062,RUST)
    paint(.03,[(-.215,.63),(-.174,.724),(-.061,.769),(.051,.734),(.108,.636),
               (.165,.599),(.16,.565),(-.074,.58),(-.118,.641)],INK)
    paint(.035,[(-.193,.654),(-.159,.713),(-.054,.749),(.039,.718),(.093,.631),
                (.142,.598),(-.055,.61),(-.1,.659)],TILE)
    paint(.04,[(-.091,.635),(.102,.614),(.137,.597),(-.064,.607)],CREAM)
    dot(.022,.002,.513,.031,INK)
    dot(.028,.011,.524,.011,PAPER)
    dot(.02,.143,.455,.027,INK)
    for h in (.38,.428,.475):
        paint(.026,[(.06,.448),(.189,h),(.188,h+.01)],INK)


@model((.64,.27,1),6000)
def net_arcade(r):
    slab(r,"skirt",0,0,-.047,.807,.084,.75,.05,INK)
    box(r,"rack",0,.501,-.056,.71,.85,.645,ALLOY)
    box(r,"tube",0,1.395,-.158,.72,1.025,.484,NAVY)
    for s in SIDES:
        prism(r,"cheek",[(-.406,.066),(.271,.066),(.259,.692),(.414,.865),(.414,.972),
              (.239,1.057),(.175,1.556),(.354,1.707),(.354,1.903),(.282,1.95),
              (-.353,1.95),(-.406,1.872)],"x",.352*s,.391*s,TILE,{2:WOOD,5:BRASS,6:WOOD})
        mascot(r,s)
        for z,y in ((-.341,.132),(.205,.14),(.32,.902),(-.33,1.838),(.212,1.806)):
            rod(r,"rivet",(.386*s,y,z),(.402*s,y,z),.018,STEEL,6)
        for y in (1.187,1.237,1.287,1.337,1.387):
            box(r,"vent",s*.392,y,-.145,.009,.023,.276,INK)
        box(r,"rail",s*.333,.487,.273,.035,.802,.039,STEEL)
        box(r,"jamb",s*.319,1.352,.135,.066,.551,.13,DARK)
        box(r,"trim",s*.294,1.36,.196,.015,.466,.016,BRASS)
        for y in (1.123,1.595):
            disc(r,.33*s,y,.197,.012,.012,STEEL,6)
    # Płaszczyzna pod obraz gry. Czoło bryły leży na z = 0.100.
    box(r,"display",0,1.36,.09,.56,.42,.02,INK)
    for s in SIDES:
        box(r,"bezel",0,1.36+s*.244,.14,.574,.057,.12,DARK)
        box(r,"pinstripe",0,1.36+s*.224,.196,.571,.013,.017,BRASS)
    box(r,"shelf",0,1.044,.146,.707,.13,.21,WOOD)
    for j in range(13):
        box(r,"speaker",(j-6)*.026,1.047,.252,.012,.065,.01,INK)
    panel(r,"destination",0,1.784,.205,.713,.318,.262,.024,RUST)
    box(r,"sign",0,1.8,.34,.66,.2,.02,PAPER)
    for s in SIDES:
        box(r,"lamp",0,1.8+s*.114,.343,.676,.016,.026,AMBER)
        for i in range(4):
            disc(r,s*(.219+i*.033),1.041,.247,.009,.017,BRASS,7)
    for j in range(3):
        box(r,"board",0,.945,.18+j*.108,.762,.07,.104,WOOD)
    slab(r,"console",0,.878,.244,.84,.042,.412,.035,BRASS)
    box(r,"lip",0,.944,.436,.77,.072,.026,NAVY)
    slab(r,"inset",0,.976,.345,.503,.009,.15,.016,INK)
    turn(r,-.151,.34,[(.982,.06),(.998,.051),(1.014,.028),(1.023,.014),(1.083,.014),
         (1.088,.032),(1.118,.038),(1.137,.029)],RUBBER,12,{0:STEEL,3:STEEL,4:BRASS},CREAM)
    for j,m in enumerate((GREEN,AMBER,BLUE)):
        x,z = .034+j*.078,.366-.026*j
        drum(r,"rim",x,z,.979,.998,.035,STEEL,12)
        drum(r,"key",x,z,.994,1.012,.027,m,12,.023)
    mug(r,-.309,.98,.343)
    for j in range(5):
        box(r,"plank",-.25+j*.125,.48,.276,.121,.769,.029,WOOD if j else RUST)
    panel(r,"access",-.153,.471,.302,.309,.683,.04,.027,NAVY)
    fan(r,-.151,.318,.331,.122,6)
    for j in range(5):
        box(r,"grille",-.151,.572+j*.036,.323,.22,.016,.015,INK)
    panel(r,"acceptor",.151,.59,.312,.206,.376,.052,.025,ALLOY)
    disc(r,.149,.677,.332,.069,.021,BRASS,8)
    disc(r,.149,.677,.349,.041,.018,INK,6)
    box(r,"return",.151,.484,.342,.127,.064,.03,INK)
    box(r,"tray",.151,.446,.368,.143,.017,.077,STEEL)
    for i,m in enumerate((PAPER,BRASS,TILE)):
        x,y = .077+.079*i,.281-.044*i
        chunk(r,"sticker",(x,y,.292),(.074,.081,.013),(0,0,15-17*i),m)
        disc(r,x,y,.295,.018,.012,INK,5)
    for i in range(4):
        x,z = -.27+.153*i,-.41-.009*i
        disc(r,x,1.683,-.392,.03,-.034,STEEL,8)
        wire(r,[(x,1.681,z),(x+.012,1.14,z),(x+.046,.437,z),
                (x+.061,.262,z+.01),(x+.083,.22,-.363)],.012,RUBBER,6)


def valve(r,x,y,z):
    disc(r,x,y,z,.041,.107,ALLOY,8)
    disc(r,x,y,z+.101,.032,.048,BRASS,6)
    hoop(r,x,y,z+.126,.093,.014,RUST,12)
    for j in range(3):
        a = j*tau/3+.26
        strip(r,x,y,z+.125,.093*cos(a),.093*sin(a),.018,BRASS,.021)


def dial(r,x,y,z,a):
    drum(r,"neck",x,z,y-.171,y-.079,.025,BRASS,8)
    disc(r,x,y,z-.044,.111,.084,DARK,16)
    disc(r,x,y,z+.036,.096,.014,PAPER,16)
    for j in range(-3,4):
        t = j*.55
        strip(r,x+.085*sin(t),y+.085*cos(t),z+.052,-.019*sin(t),-.019*cos(t),.009,INK,.008)
    strip(r,x,y,z+.058,.075*sin(a),.075*cos(a),.011,RUST)
    disc(r,x,y,z+.05,.016,.018,BRASS,8)


def blower(r,x,y,z,a,n,m):
    panel(r,"shroud",x,y,z-.038,2.14*a,2.14*a,.094,.048,m)
    fan(r,x,y,z,a,n)
    hoop(r,x,y,z+.023,a,.014,STEEL,16)
    disc(r,x,y,z+.044,.18*a,.022,BRASS,8)
    for s in SIDES:
        for t in SIDES:
            disc(r,x+s*.878*a,y+t*.878*a,z+.004,.014,.017,BRASS,6)


@model((.27,.19,1),7000)
def net_radiator(r):
    for x in (-1.63,-.69,.578,1.31,1.788):
        box(r,"bracket",x,1.357,.046,.09,2.153,.092,DARK)
        for y in (.491,1.453,2.354):
            box(r,"shoe",x,y,.108,.122,.083,.162,ALLOY)
    for i,y in enumerate((.486,1.45,2.366)):
        rod(r,"main",(-1.9,y,.168),(1.896,y,.168),.054,BRASS if i==1 else ALLOY,12)
        for x in (-1.758,-.552,.715,1.77):
            rod(r,"union",(x-.054,y,.168),(x+.054,y,.168),.078,STEEL,8)
    for x in (-1.775,.79,1.795):
        drum(r,"riser",x,.168,.407,2.493,.051,ALLOY,10)
        for y in (.569,1.343,1.553,2.253):
            drum(r,"nut",x,.168,y,y+.056,.065,BRASS,8)
    for j in range(22):
        x = -1.619+.101*j+(.094 if j>=11 else 0)
        prism(r,"fin",[(.079,.483),(.131,.394),(.258,.406),(.297,.472),
              (.295,1.478),(.231,1.537),(.118,1.537),(.079,1.478)],
              "x",x-.036,x+.036,CREAM if j<11 else TILE,{1:RUST,5:STEEL})
        box(r,"rib",x,.95,.297,.032,.845,.017,STEEL if j in (3,15) else ALLOY)
        if j%3==0:
            disc(r,x,.486,.286,.018,.024,RUST,6)
    for i,(x,y,a,m) in enumerate(((-1.309,1.943,.299,NAVY),(-.579,1.896,.244,RUST),
                                   (.155,1.939,.321,TILE))):
        box(r,"duct",x,y,.083,a*1.94,a*1.92,.166,INK)
        blower(r,x,y,.223,a,3+i*2,m)
        if i!=1:
            for j in range(3):
                t = pi*j/3+.24
                strip(r,x-a*cos(t),y-a*sin(t),.304,2*a*cos(t),2*a*sin(t),.016,STEEL,.015)
            hoop(r,x,y,.311,.175,.009,ALLOY,16)
            for s in SIDES:
                disc(r,x+s*a*cos(.24),y+s*a*sin(.24),.232,.013,.087,STEEL,6)
    for x,y in ((-1.773,1.451),(.789,.484),(1.792,1.451)):
        valve(r,x,y,.206)
    dial(r,.79,1.649,.194,.87)
    dial(r,1.795,1.986,.183,-.51)
    drum(r,"tap",1.795,.168,1.79,1.849,.064,BRASS,8)
    # Przeszklony wziernik ze skalą i kapslem pod żaglem.
    x,z = 1.295,.212
    for y in (.496,2.277):
        drum(r,"coupling",x,.168,y,y+.095,.082,STEEL,10)
    for y in (.602,2.22):
        drum(r,"flange",x,z,y-.075,y+.075,.207,BRASS,16)
        drum(r,"band",x,z,y-.024,y+.024,.21,DARK,16)
    drum(r,"water",x,z,.666,1.649,.161,BLUE,16)
    # Bez szyby: przezroczystość w grze jest kryjąca, a statek ma być widoczny.
    for s in SIDES:
        drum(r,"stay",x+s*.186,z,.661,2.164,.019,STEEL,8)
    box(r,"level",1.188,1.154,.363,.016,.966,.022,BLUE)
    for j in range(12):
        box(r,"scale",1.38,.75+.112*j,.379,.071 if j%3==0 else .04,.014,.017,CREAM)
    turn(r,x,.239,[(1.637,.077),(1.677,.107),(1.69,.108),(1.69,.091),(1.665,.076)],BRASS,14)
    drum(r,"mast",x,.239,1.659,1.934,.008,WOOD,6)
    prism(r,"sail",[(1.296,1.921),(1.296,1.726),(1.393,1.744)],"z",.235,.244,PAPER)
    prism(r,"jib",[(1.287,1.881),(1.287,1.726),(1.218,1.732)],"z",.237,.246,FABRIC)
    # Wiadro i szmatka przewieszona przez koło zaworu.
    turn(r,.804,.213,[(0,.124),(.023,.132),(.293,.172),(.304,.181),(.328,.181),
         (.329,.162),(.051,.119)],ALLOY,14,{0:RUST,3:STEEL},INK)
    wire(r,[(.804+.172*cos(i*pi/8),.266-.143*sin(i*pi/8),.213+.166*sin(i*pi/8))
            for i in range(9)],.008,STEEL)
    drum(r,"drip",.793,.217,.353,.451,.009,GLASS,6,.004)
    loft(r,"rag",[[(-1.775+u,y,z+v) for u,v in ((-.058,-.009),(.055,-.009),(.055,.009),(-.058,.009))]
         for y,z in ((1.342,.282),(1.55,.305),(1.573,.331),(1.534,.372),(1.166,.379))]
         ,FABRIC)
    for i in range(2):
        x = -1.28+i*.243
        y = 1.09-.065*i
        prism(r,"sock",[(x-.068,1.551),(x+.063,1.551),(x+.044,y+.126),(x+.13,y+.061),
              (x+.13,y+.015),(x+.072,y-.008),(x-.069,y+.058)],"z",.299,.336,PAPER if i else FABRIC)
        box(r,"fold",x,1.544,.264,.13,.025,.134,PAPER if i else FABRIC)
        for h in (1.439,1.492):
            box(r,"stripe",x,h,.336,.128,.021,.012,NAVY if i else BRASS)
        box(r,"peg",x+.025,1.536,.332,.024,.104,.035,WOOD)


@model((.26,.17,1),7000)
def net_patch(r):
    panel(r,"exchange",0,1.287,.062,2.4,2.026,.124,.046,NAVY)
    for x in (-1.145,-.803,.728,1.143):
        box(r,"rail",x,1.288,.123,.04,1.971,.054,STEEL)
    # Każda para rzędów ma osobną warstwę przewodów.
    for j in range(6):
        y = 2.118-.265*j
        panel(r,"bank",-.036,y,.135,1.439,.219,.044,.026,ALLOY if j%2 else DARK)
        for k in range(4):
            x = -.562+k*.351
            box(r,"tape",x,y+.071,.158,.268,.044,.009,PAPER if k!=j else BRASS)
            for i in range(3):
                mark(r,x-.091+i*.064,y+.071,.166,.028+.013*((j+k+i)%3),.011,INK)
            box(r,"led",x+.104,y-.077,.159,.033,.015,.013,(INK,GREEN,AMBER)[(k+j)%3])
        box(r,"bus",-.036,y-.016,.161,1.411,.079,.014,BRASS if j%2 else STEEL)
        for i in range(16):
            x = -.696+.088*i
            surface(r,"jack",[(x+.031*cos(t*tau/6),y-.016+.031*sin(t*tau/6),.172)
                    for t in range(6)],[tuple(range(6))],INK)
    for j in range(3):
        for i in range(8):
            x,u = -.696+i*.088,.624-i*.088
            y = 2.102-.53*j
            z = .308-.042*j+.003*i
            m = (RUBBER,NAVY,TILE,BRASS,FABRIC)[(i+j)%5]
            v = y-.265
            for a,b in ((x,y),(u,v)):
                disc(r,a,b,.165,.019,.054,ALLOY,5)
            path = [(x,y,.21),(x,y-.025,z)]
            path += H.sag(x+.025,u-.025,y-.134,v-.142,z,z,.499-.051*i,7)
            path += [(u,v-.023,z),(u,v,.208)]
            wire(r,path,.012,m,4)
            if (i,j)==(3,0):
                a,b,c = path[5]
                for s in SIDES:
                    chunk(r,"peg",(a+.013*s,b+.02,c),(.021,.116,.031),(0,0,-8*s),WOOD)
                disc(r,a,b+.017,c+.011,.015,.018,STEEL,7)
    # Aparat dyżurny i jego spiralny przewód.
    panel(r,"phone",-.979,1.507,.152,.27,.745,.061,.041,TILE)
    box(r,"hook",-.98,1.684,.218,.173,.038,.113,BRASS)
    wire(r,[(-.98,1.784,.204),(-.98,1.715,.291),(-.98,1.647,.306),
            (-.98,1.31,.306),(-.98,1.242,.272),(-.98,1.206,.202)],.038,RUBBER,7)
    for y in (1.782,1.206):
        disc(r,-.98,y,.178,.088,.034,INK,10)
        rod(r,"ear",(-.98,y,.21),(-.98,y,.276),.084,ALLOY,10,.045)
    cord = [(-.98,1.187,.247)]
    cord += [(-.98+.025*cos(i*tau/5),1.136-.009*i,.237+.025*sin(i*tau/5))
             for i in range(49)]
    wire(r,cord+[(-.955,.617,.219),(-1.019,.594,.181),(-1.063,.667,.113)],.008,INK,4)
    for x in (.822,1.088):
        box(r,"stile",x,1.105,.294,.044,2.21,.048,ALLOY)
        for y in (.033,2.18):
            box(r,"boot",x,y,.294,.058,.066,.059,RUBBER)
        box(r,"hook",x,2.152,.206,.042,.044,.184,BRASS)
    for j in range(9):
        y = .173+.226*j
        rod(r,"rung",(.837,y,.294),(1.074,y,.294),.019,STEEL,6)
    for z in (.121,.299):
        disc(r,-.872,.406,z,.201,.026,WOOD,16)
    disc(r,-.872,.406,.14,.167,.172,INK,16)
    for j in range(5):
        disc(r,-.872,.406,.157+j*.028,.176,.022,RUBBER,12)
    disc(r,-.872,.406,.32,.067,.028,BRASS,8)
    disc(r,-.872,.406,.342,.038,.009,INK,8)
    for i in range(5):
        disc(r,-.872+.14*cos(i*tau/5),.406+.14*sin(i*tau/5),.32,.022,.012,RUST,6)


def rack(r,h,back,front):
    z,d = (front+back)/2,front-back
    slab(r,"base",0,0,z,.896,.104,d,.038,INK)
    slab(r,"roof",0,h-.097,z,.9,.097,d,.032,ALLOY)
    box(r,"back",0,h/2,back+.034,.821,h-.163,.068,INK)
    for s in SIDES:
        box(r,"case",s*.413,h/2,z,.06,h-.17,d-.016,NAVY)
        box(r,"angle",s*.399,h/2,front-.022,.061,h-.189,.044,STEEL)
        for j in range(8):
            box(r,"slot",s*.445,.254+j*.049,z,.012,.022,d*.63,INK)
        for j in range(10):
            disc(r,s*.395,.146+j*.186,front-.004,.013,.012,DARK,6)


def unit(r,y,z,j):
    panel(r,"unit",0,y,z-.063,.729,.15,.126,.015,(ALLOY,DARK,NAVY)[j%3])
    for i in range(4):
        x = -.266+i*.135
        box(r,"bay",x,y,z,.114,.092,.017,INK)
        box(r,"latch",x-.028,y,z+.012,.026,.067,.017,STEEL)
        box(r,"led",x+.025,y+.019,z+.009,.032,.016,.011,(GREEN,AMBER,DARK)[(i+j)%3])
    for i in range(4):
        box(r,"port",.224+i*.033,y,z,.016,.073,.018,INK)


def circuit(r,y,z,j):
    slab(r,"drawer",0,y,-.02+z/2,.73,.041,z+.04,.018,ALLOY)
    box(r,"board",0,y+.045,z-.201,.641,.014,.353,TILE)
    for s in SIDES:
        box(r,"slide",s*.354,y+.053,(z-.278)/2,.035,.092,z+.278,STEEL)
        box(r,"guide",s*.37,y+.038,-.163,.044,.072,.264,DARK)
    for i in range(6):
        box(r,"fin",-.257+i*.026,y+.086,z-.159,.014,.077,.179,STEEL)
    box(r,"chip",.031,y+.061,z-.167,.124,.027,.122,INK)
    box(r,"core",.031,y+.077,z-.167,.082,.014,.084,ALLOY)
    for i in range(3):
        box(r,"memory",.173+i*.043,y+.084,z-.177,.012,.074,.207,BRASS if i==j else NAVY)
        drum(r,"cell",-.077+i*.056,z-.302,y+.049,y+.113,.021,DARK,7)
    wire(r,[(.299,y+.048,z-.304),(.31,y+.14,z-.289),(.265,y+.177,z-.303),
            (.094,y+.123,z-.321),(.076,y+.05,z-.323)],.013,BRASS,5)
    box(r,"fascia",0,y+.056,z-.004,.719,.105,.032,DARK)
    for i in range(3):
        box(r,"led",-.298+i*.046,y+.065,z+.012,.024,.021,.012,GREEN if i==j else INK)
    for i in range(5):
        box(r,"louver",.118+i*.039,y+.059,z+.011,.019,.053,.012,ALLOY)


@model((-.69,.44,1),5500)
def net_openrack(r):
    rack(r,2.05,-.45,.038)
    # Drzwi otwarte na prawym zawiasie, szyba w ramie.
    for y in (.202,1.816):
        drum(r,"hinge",.411,.057,y-.062,y+.062,.032,BRASS,8)
    for z in (.079,.771):
        box(r,"stile",.414,1.021,z,.046,1.824,.055,ALLOY)
    for y in (.159,1.885):
        box(r,"rail",.414,y,.426,.04,.096,.645,ALLOY)
    box(r,"window",.416,1.02,.424,.013,1.642,.647,GLASS)
    for j in range(6):
        box(r,"slat",.402,.247+.048*j,.425,.025,.026,.639,DARK)
    for s in SIDES:
        slab(r,"battery",.176*s,.101,-.129,.319,.242,.356,.024,RUBBER)
        box(r,"belt",.176*s,.291,-.129,.328,.04,.364,ALLOY)
        for x in (.094,.257):
            drum(r,"pole",x*s,-.012,.338,.379,.024,BRASS,6)
        wire(r,[(s*.254,.371,-.012),(s*.261,.412,.092),(s*.179,.395,.141),
                (s*.104,.319,.135),(s*.094,.371,-.012)],.014,TILE,5)
    for j,(y,z) in enumerate(((.468,.383),(1.258,.437),(1.564,.268))):
        circuit(r,y,z,j)
    unit(r,1.867,.035,1)
    for s in SIDES:
        box(r,"guide",s*.367,1.852,-.124,.043,.09,.274,ALLOY)
    # Pulpit serwisowy.
    slab(r,"tray",0,.811,.202,.759,.044,1.033,.036,STEEL)
    for s in SIDES:
        box(r,"runner",s*.365,.795,.236,.043,.049,.794,ALLOY)
    slab(r,"laptop",-.079,.854,.494,.341,.021,.236,.014,NAVY)
    for i in range(4):
        box(r,"keys",-.081,.875,.414+i*.027,.309,.007,.018,ALLOY)
    box(r,"pad",-.08,.875,.553,.105,.007,.053,STEEL)
    panel(r,"lid",-.079,.986,.38,.343,.238,.024,.012,INK)
    box(r,"screen",-.079,.989,.393,.313,.191,.009,TILE)
    for i in range(7):
        box(r,"trace",-.205+.009*(i%3),.92+i*.023,.399,
            .044+.019*(i%3),.008,.008,GREEN)
        box(r,"bar",.031,.92+i*.023,.398,.057-.007*i,.009,.009,GREEN)
    # Wytłoczka na śruby.
    slab(r,"carton",.234,.853,.436,.191,.032,.144,.016,FABRIC)
    for j in range(2):
        for i in range(3):
            x,z = .171+i*.062,.402+j*.068
            turn(r,x,z,[(.877,.023),(.911,.032),(.911,.021),(.885,.016)],CREAM,6,cap=RUST)
            if i!=j:
                drum(r,"screw",x,z,.88,.918,.007,STEEL,5)
                drum(r,"head",x,z,.915,.926,.014,ALLOY,6)
    box(r,"stand",.166,.874,.653,.075,.046,.069,RUST)
    rod(r,"iron",(.329,.879,.653),(.173,.899,.653),.025,RUBBER,8)
    rod(r,"shaft",(.174,.9,.653),(.059,.917,.653),.013,STEEL,8)
    rod(r,"tip",(.064,.917,.653),(.029,.922,.653),.01,AMBER,7,.003)
    wire(r,[(.032,.922,.653),(.015,.965,.654),(.041,1.016,.656),
            (.026,1.054,.653),(.054,1.103,.642)],.006,GLASS,5)
    wire(r,[(.322,.878,.653),(.351,.879,.716),(.36,.834,.753),(.36,.778,.752),
            (.314,.696,.742),(.247,.675,.586),(.26,.731,.022),(.361,.767,-.052)],.009,INK,5)
    # Klips, łamane ramię i klosz.
    box(r,"clip",-.389,1.143,.056,.091,.092,.068,BRASS)
    wire(r,[(-.39,1.147,.071),(-.415,1.468,.248),(-.373,1.531,.381),
            (-.273,1.438,.565)],.016,INK,7)
    disc(r,-.376,1.527,.355,.033,.049,STEEL,8)
    drum(r,"shade",-.273,.565,1.362,1.45,.089,TILE,12,.034)
    drum(r,"lamp",-.273,.565,1.349,1.367,.068,"mat_neon_white",12)


def tin(r,x,y,z,m):
    turn(r,x,z,[(y,.037),(y+.013,.043),(y+.104,.043),(y+.116,.037),(y+.123,.038)],
         STEEL,9,{1:m,3:ALLOY})
    box(r,"tab",x+.009,y+.124,z,.021,.008,.012,INK)


@model((.44,.224,1),4500)
def net_fridge(r):
    rack(r,2,-.42,.321)
    H.ba.material(GLASS).node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = .22
    box(r,"tower",0,1.46,-.109,.742,.901,.531,INK)
    for j in range(5):
        unit(r,1.131+j*.17,.297,j)
    for y in (.112,.398,.704,.989):
        slab(r,"shelf",0,y,-.007,.773,.032,.648,.018,CREAM)
        box(r,"ice",0,y+.014,.32,.747,.034,.035,PAPER)
    for i in range(6):
        tin(r,-.27+.102*i,.736,.161,(BRASS,TILE,CREAM,RUST)[i%4])
    for i in range(3):
        x = -.294+.132*i
        turn(r,x,.176,[(.43,.048),(.454,.061),(.564,.061),(.583,.049),(.607,.049)],
             (TILE,WOOD,FABRIC)[i],10,{2:CREAM,3:BRASS})
        box(r,"label",x,.507,.233,.061,.041,.013,PAPER)
    for i in range(3):
        x = .079+.084*i
        form(r,"apple",x,.183,[(.43,.021,.024,0),(.474,.042,.04,0),
             (.498,.035,.033,0),(.504,.014,.014,0)],FABRIC if i else BRASS)
        rod(r,"stem",(x,.502,.18),(x+.013,.531,.179),.005,WOOD,5)
    turn(r,-.09,.098,[(.144,.129),(.159,.153),(.283,.154),(.295,.164),(.312,.163),
         (.336,.059)],TILE,14,{0:INK,2:STEEL,3:ALLOY,4:STEEL})
    drum(r,"knob",-.09,.098,.332,.369,.033,INK,8)
    for s in SIDES:
        box(r,"grip",-.09+s*.184,.265,.097,.083,.025,.053,INK)
        box(r,"seal",s*.353,.553,.338,.042,.892,.05,STEEL)
    tin(r,.249,.144,.153,BRASS)
    # Bez szyby (kryjąca w grze): widać słoiki.
    for j in range(17):
        x = -.32+j*.039
        prism(r,"frost",[(x-.019,.999),(x+.017,.999),(x+.006,.976-.019*(j*7%4))],
              "z",.347,.36,PAPER)
    # Papier z odczytem czujnika i magnesy.
    box(r,"chart",-.172,.97,.367,.243,.16,.012,PAPER)
    for i in range(8):
        x = -.27+i*.024
        strip(r,x,.945+.033*sin(i*1.3),.375,.024,.033*(sin((i+1)*1.3)-sin(i*1.3)),.008,NAVY)
    for x,y,m in ((-.253,1.028,BRASS),(-.101,1.021,TILE),(.152,.804,BRASS),(.231,.754,TILE)):
        disc(r,x,y,.342,.029,.045,m,7)
    box(r,"latch",.351,.645,.362,.084,.041,.045,ALLOY)
    disc(r,.347,.645,.372,.016,.034,DARK,8)
    wire(r,[(.309,.557,.397),(.309,.649,.396),(.329,.673,.395),(.361,.673,.392),
            (.385,.649,.392),(.385,.611,.394)],.011,STEEL,6)
    chunk(r,"lock",(.288,.534,.395),(.099,.082,.044),(0,0,-21),BRASS)
    disc(r,.288,.533,.409,.013,.013,INK,7)


def sack(r,s,m):
    x = s*.855
    rows = []
    for y,a,b,d in ((.012,.308,.32,0),(.09,.409,.403,0),(.216,.42,.442,-.022),
                    (.35,.382,.395,-.016),(.403,.311,.323,0),(.42,.278,.27,.005),
                    (.371,.156,.132,.029)):
        row = []
        for j in range(16):
            u = j*tau/16
            f = 1+.047*sin(5*u+s)+.032*sin(3*u)
            row.append((x+a*f*cos(u),y,d+b*f*sin(u)))
        rows.append(row)
    loft(r,"sack",rows,m,face_mat=lambda k,i: NAVY if i in (0,7) else (RUST if k==0 else None))
    for k in (2,5):
        wire(r,rows[k]+rows[k][:1],.007,CREAM if k==2 else WOOD,4)
    for i in range(3):
        wire(r,[rows[1][i],rows[2][i],rows[3][i],rows[4][i]],.006,INK,4)
    wire(r,[(x-.13,.299,-.365),(x-.118,.255,-.477),
            (x+.082,.245,-.487),(x+.124,.319,-.353)],.019,RUBBER,5)


def throw(r):
    for j in range(9):
        x = -.996+.039*j
        path = [(-.296,.413),(-.21,.438),(.036,.4),(.187,.436),(.318,.407),
                (.392,.332),(.452,.207),(.454,.061+.017*cos(j))]
        rings = [[(x+u,y+.012*sin(2*j)+v,z+v) for u,v in
                 ((-.021,-.011),(.021,-.011),(.021,.011),(-.021,.011))] for z,y in path]
        loft(r,"throw",rings,TILE if j not in (1,6,7) else CREAM,
             face_mat=lambda k,i: BRASS if k==5 else None)
        wire(r,[(x,path[-1][1]+.012*sin(2*j),.454),(x+.01,.015,.466)],.009,WOOD,4)


def game(r):
    slab(r,"pcb",0,.5,-.016,.356,.019,.286,.018,TILE)
    for i in range(6):
        for j in range(5):
            if (i+j)%2==0:
                box(r,"square",-.136+.054*i,.52,-.122+.053*j,.049,.008,.047,CREAM)
    for j,(i,k) in enumerate(((0,2),(2,0),(4,2),(3,3),(5,1),(1,3))):
        x,z = -.136+.054*i,-.122+.053*k
        for s in SIDES:
            drum(r,"pin",x+.008*s,z,.515,.539,.0035,STEEL,4)
        drum(r,"pawn",x,z,.535,.566,.017,BRASS if j<3 else ALLOY,7)
        drum(r,"cap",x,z,.563,.571,.015,INK,7)
    for j in range(2):
        chunk(r,"die",(-.074+.046*j,.536+.005*j,-.01),(.034,.036,.034),(0,21*j,0),NAVY)
        for k in range(j+1):
            box(r,"pip",-.074+.046*j+.014*k-.006,.554+.005*j,-.01,.006,.007,.006,PAPER)
    slab(r,"console",-.016,.499,.254,.224,.029,.115,.019,INK)
    box(r,"screen",-.016,.529,.254,.111,.008,.083,GREEN)
    for w,d in ((.039,.014),(.015,.044)):
        box(r,"pad",-.103,.53,.254,w,.011,d,ALLOY)
    for j in range(2):
        drum(r,"button",.062+.017*j,.27-.026*j,.523,.54,.01,BRASS,7)


@model((.36,.71,1),7000)
def net_nook(r):
    slab(r,"rug",0,0,0,2.6,.013,1.7,.084,NAVY)
    for s in SIDES:
        box(r,"tape",0,.014,s*.762,2.451,.008,.043,STEEL)
        box(r,"tape",s*1.202,.014,0,.043,.009,1.49,STEEL)
        for j in range(12):
            chunk(r,"chevron",(-1.102+.194*j,.015,s*.683),(.108,.009,.027),(0,29*s,0),
                  BRASS if j in (1,2,8) else ALLOY)
        sack(r,s,FABRIC if s>0 else WOOD)
    throw(r)
    turn(r,0,0,[(.011,.393),(.035,.41),(.079,.41),(.08,.207),(.435,.207),
         (.436,.41),(.479,.41),(.5,.396)],WOOD,24,{1:RUST,3:INK,5:BRASS})
    for j in range(10):
        y = .095+j*.035
        drum(r,"coil",0,0,y,y+.03,.227 if j<7 else .216,RUBBER if j%4 else ALLOY,16)
    for j in range(8):
        t = tau*(j+.5)/8
        drum(r,"fastener",.368*cos(t),.368*sin(t),.497,.506,.013,ALLOY,6)
    game(r)
    mug(r,-.262,.5,.097,-1)
    mug(r,.235,.5,-.177)
    turn(r,.254,.126,[(.5,.052),(.518,.072),(.589,.11),(.605,.11),(.605,.101),
         (.583,.094)],PAPER,14,{2:TILE},WOOD)
    for i in range(4):
        wire(r,[(.19+j*.018,.588+.005*sin(3*j+i),.073+i*.031+.012*cos(j*2+i))
                for j in range(8)],.005,CREAM,4)
    for s in SIDES:
        rod(r,"stick",(.27,.58,.134),(.312+.055*s,.774,.051),.006,BRASS,6,.009)
    for j in range(4):
        for i in range(4-j):
            tin(r,.883+.089*i+.0445*j,.013+j*.123,-.56,TILE if (i+j)%3 else BRASS)
    # Lampa na podłodze, pęcherze w szklanym stożku.
    x,z = -.489,-.605
    turn(r,x,z,[(.013,.126),(.044,.144),(.088,.144),(.238,.077),(.303,.121),
         (.348,.123)],DARK,16,{1:BRASS,3:STEEL})
    turn(r,x,z,[(.343,.12),(.42,.139),(.954,.068)],VIOLET,16)
    for u,y,a in ((0,.364,.088),(.032,.466,.057),(-.039,.583,.042),
                  (.027,.706,.054),(-.022,.79,.023),(0,.922,.049)):
        form(r,"wax",x+u,z,[(y+a*b,a*f,a*f,0) for b,f in
             ((-.98,.42),(-.56,.86),(.08,1),(.72,.74),(1.05,.32))],VIOLET,9)
    turn(r,x,z,[(.944,.074),(.968,.077),(1.039,.062),(1.05,.051)],ALLOY,14,{0:BRASS})
    wire(r,[(x,.044,z),(-.372,.036,-.606),(-.271,.026,-.528),
            (-.197,.024,-.363),(-.125,.03,-.338)],.011,INK,5)


def suspension(r,x,z,y):
    drum(r,"hanger",x,z,y,1.278,.018,STEEL,6)
    drum(r,"foot",x,z,1.25,1.3,.069,ALLOY,8)
    drum(r,"nut",x,z,y-.016,y+.036,.038,BRASS,6)


def runway(r,dx,dz,end):
    def p(t,y,w):
        return (dx*t-dz*w,y,dz*t+dx*w)

    for s in SIDES:
        beam(r,"channel",p(1.055,.928,.17*s),p(end,.928,.17*s),.039,.137,ALLOY)
        beam(r,"lip",p(1.062,.996,.165*s),p(end,.996,.165*s),.055,.023,BRASS)
        x,y,z = p(end-.107,.867,.169*s)
        suspension(r,x,z,y)
    for i in range(6):
        t = 1.118+(end-1.159)*i/5
        beam(r,"rung",p(t,.88,-.169),p(t,.88,.169),.038,.052,STEEL)
    for i in range(5):
        w = (i-2)*.058
        m = (INK,BRASS,TILE,RUBBER,NAVY)[i]
        wire(r,[p(1.021,.975,w),p(1.215,.94,w),p(end-.011,.94,w)],.026,m,6)
        if end>2:
            wire(r,[p(1.11+(end-1.166)*j/10,.875-(.29+i*.089)*sin(pi*j/10)**.68,w)
                    for j in range(11)],.021,m,5)


def sneaker(r):
    # Sznurówki na belce nad prawym wentylatorem.
    for s in SIDES:
        wire(r,[(1.36,.903,.34),(1.36,.69,.371),(1.303,.412,.398),
                (1.286+.044*s,.117,.412)],.007,CREAM,4)
    profile = [(1.13,.052),(1.142,.092),(1.248,.118),(1.329,.195),
               (1.441,.183),(1.448,.051)]
    prism(r,"shoe",profile,"z",.355,.485,NAVY)
    panel(r,"sole",1.286,.033,.42,.338,.064,.148,.021,PAPER)
    box(r,"stripe",1.286,.036,.494,.32,.014,.009,RUBBER)
    panel(r,"toe",1.176,.074,.42,.107,.068,.144,.023,CREAM)
    for j in range(4):
        strip(r,1.236+.025*j,.114+.018*j,.485,.031,-.028,.012,PAPER)
    disc(r,1.391,.131,.483,.029,.012,BRASS,9)


@model((.36,-.63,1),8000)
def net_nest(r):
    # Najmniejsza apotema wewnętrznej krawędzi to .951*cos(pi/32).
    for i in range(32):
        a,b = i*tau/32,(i+1)*tau/32
        def at(t,d):
            return (d*cos(t),d*sin(t))
        prism(r,"race",[at(a,.951),at(a,1.149),at(b,1.149),at(b,.951)],
              "y",.827,.916,ALLOY if i%4 else STEEL,{1:DARK})
        if i%4==2:
            x,z = at(a,1.063)
            suspension(r,x,z,.821)
        if i%2==0:
            x,z = at(b,1.044)
            drum(r,"bolt",x,z,.801,.835,.026,BRASS,6)
    for j,m in enumerate((INK,BRASS,RUBBER)):
        hoop(r,0,.945,0,.985+j*.062,.031,m,32,True)
    runway(r,0,1,1.4)
    for s in SIDES:
        runway(r,s*.848,-.53,2.24)
        beam(r,"arm",(s*1.014,.883,.214),(s*1.789,.883,.214),.284,.078,DARK)
        suspension(r,s*1.695,.214,.866)
        for k in SIDES:
            x = s*1.518+.174*k
            drum(r,"link",x,.218,.603,.879,.018,BRASS,6)
        blower(r,1.518*s,.451,.269,.229,5 if s>0 else 4,TILE if s>0 else ALLOY)
        for j in range(3):
            strip(r,s*1.518-.201,.348+.104*j,.338,.402,0,.014,STEEL)
            for k in SIDES:
                disc(r,s*1.518+k*.202,.348+.104*j,.281,.011,.061,ALLOY,5)
        x = 1.755*s
        panel(r,"junction",x,.727,-1.148,.447,.318,.484,.044,NAVY)
        panel(r,"lid",x,.727,-.902,.388,.251,.025,.031,STEEL)
        box(r,"diag",x,.747,-.884,.298,.092,.019,INK)
        for j in range(5):
            box(r,"led",x-.111+j*.054,.75,-.873,.026,.041,.013,(GREEN,AMBER,INK)[j%3])
        for j in range(3):
            wire(r,H.sag(s*(1.755+.054*j),s*(1.49+.054*j),.71,.65,-.925,.211,
                         .328+.079*j,7),.021,(RUST,INK,BRASS)[j],4)
    sneaker(r)
    # Dwie połówki girlandy na zewnętrznym łuku.
    for s in SIDES:
        pts = []
        for j in range(17):
            t = j*pi/32
            d = 1.106+.178*sin(2*t)
            x,y,z = s*d*cos(t),.839-.544*sin(2*t)**.76,d*sin(t)
            pts.append((x,y,z))
            if j%2:
                drum(r,"socket",x,z,y-.056,y+.009,.024,RUBBER,6)
                drum(r,"bulb",x,z,y-.115,y-.051,.031,AMBER,8,.021)
        wire(r,pts,.014,INK,5)


def plate(r,x,z,m):
    loft(r,"plate",[[(x+a*s,y,z+a*t) for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))]
         for a,y in ((.247,.005),(.247,.029),(.239,.037))],m,
         face_mat=lambda k,i: STEEL if k else DARK)


def grate(r,x,z,hot):
    for s in SIDES:
        box(r,"frame",x+s*.21,.02,z,.073,.03,.493,ALLOY)
        box(r,"frame",x,.02,z+s*.209,.35,.03,.074,ALLOY)
    if hot:
        for i in range(4):
            rod(r,"cable",(x-.193,.014,z-.126+i*.083),(x+.193,.014,z-.126+i*.083),
                .01,AMBER if i!=1 else BRASS,6)
    for i in range(10):
        box(r,"slat",x-.162+i*.036,.03,z,.017,.013,.353,STEEL if hot else DARK)
    for j in range(3 if hot else 6):
        box(r,"brace",x,.026,z+(j-1)*.117 if hot else z+(j-2.5)*.056,
            .352,.009,.019,ALLOY)


@model((.26,1.52,1),5000)
def net_floor(r):
    box(r,"underlay",0,.004,0,4,.008,3,INK)
    for i in range(8):
        for j in range(6):
            x,z = (i-3.5)*.5,(j-2.5)*.5
            if (i,j) in ((1,1),(1,2),(5,3),(6,3),(6,4)):
                grate(r,x,z,(i,j)==(5,3))
                continue
            if (i,j)==(2,4):
                for k in range(4):
                    box(r,"patch",x-.184+.123*k,.021,z,.119,.032,.491,WOOD if k!=1 else RUST)
                    for s in SIDES:
                        drum(r,"nail",x-.184+.123*k,z+.182*s,.032,.042,.011,STEEL,5)
                for k in range(7):
                    u = x-.221+.063*k
                    beam(r,"grain",(u,.037,z-.149),(u+.009,.037,z+.033*k),.007,.007,RUST)
                continue
            m = (ALLOY,DARK,ALLOY,STEEL,DARK)[(i*7+j*j+i*j)%5]
            plate(r,x,z,m)
            for s in SIDES:
                box(r,"slot",x,.036,z+s*.127,.117,.009,.041,INK)
                box(r,"lift",x,.041,z+s*.127,.081,.008,.015,STEEL)
    # Skośne pasy oraz wytarcia po przesuwaniu szaf.
    for s in SIDES:
        for k in range(2):
            w = 3.84 if k else 2.84
            def pos(u,v):
                return (u,.038,s*(1.448+v)) if k else (s*(1.949+v),.038,u)
            beam(r,"edge",pos(-w/2,0),pos(w/2,0),.067,.008,INK)
            for j in range(38 if k else 28):
                u = -.5*w+.057+.1*j
                corners = [pos(u+a,b) for a,b in ((-.041,-.031),(-.007,.031),(.041,.031),(.007,-.031))]
                face = (0,1,2,3) if (s>0)==bool(k) else (3,2,1,0)
                surface(r,"warning",[(x,.045,z) for x,y,z in corners],[face],BRASS)
    for i,j in ((2,2),(3,2),(4,2),(4,1),(5,1),(2,3)):
        for t in range(4):
            x,z = (i-3.5)*.5,(j-2.5)*.5+.033*t
            beam(r,"drag",(x-.2,.037,z+.041),(x+.19-.026*t,.037,z-.09),
                 .008+.004*(t%2),.007,ALLOY if t%2 else RUST)


@model((.74,.46,1),1200)
def net_rat(r):
    form(r,"haunch",0,-.038,[(.002,.049,.083,.012),(.021,.071,.109,0),
         (.057,.068,.107,.002),(.092,.055,.085,.023),(.117,.032,.048,.057)],ALLOY,10)
    form(r,"bib",0,.055,[(.01,.028,.029,0),(.034,.045,.048,0),
         (.076,.044,.047,.005),(.098,.028,.024,.021)],CREAM,8)
    form(r,"head",0,.093,[(.063,.028,.034,.027),(.082,.057,.061,.021),
         (.111,.061,.058,.004),(.136,.047,.039,-.009),(.145,.026,.026,-.012)],STEEL,9)
    form(r,"snout",0,.157,[(.067,.018,.019,0),(.08,.034,.033,-.003),
         (.096,.021,.029,0)],CREAM,8)
    disc(r,0,.088,.181,.011,.014,INK,8)
    wire(r,[(0,.033,-.121),(-.016,.016,-.172),(-.046,.01,-.19),(-.076,.01,-.186),
            (-.094,.009,-.15),(-.094,.009,-.066),(-.083,.009,.054),
            (-.053,.009,.127),(-.021,.009,.143),(.026,.009,.14),(.049,.009,.121)],.008,WOOD,5)
    for s in SIDES:
        form(r,"foot",s*.047,.044,[(0,.021,.045,0),(.014,.025,.048,.004),
             (.027,.019,.036,0)],WOOD,6)
        rod(r,"arm",(s*.046,.054,.047),(s*.028,.035,.119),.017,ALLOY,7,.011)
        disc(r,s*.028,.037,.111,.012,.024,CREAM,7)
        disc(r,s*.053,.128,.03,.031,.023,ALLOY,9)
        disc(r,s*.053,.128,.049,.022,.01,WOOD,8)
        disc(r,s*.037,.103,.139,.013,.014,INK,9)
        disc(r,s*.034,.107,.151,.004,.005,PAPER,5)
        for h in (.06,.086):
            rod(r,"whisker",(.02*s,.078,.173),(.094*s,h,.185),.002,DARK,4,.001)
        rod(r,"strap",(.051*s,.124,.066),(.043*s,.134,.119),.01,RUBBER,5)
        disc(r,s*.025,.136,.106,.024,.019,RUBBER,10)
        disc(r,s*.025,.136,.122,.021,.01,BRASS,10)
        disc(r,s*.025,.136,.13,.016,.007,NAVY,9)
        strip(r,s*.025-.008,.136,.138,.008,.009,.004,PAPER,.004)
    box(r,"bridge",0,.136,.116,.016,.012,.016,INK)
    for i in range(6):
        a,b = (i+.5)*tau/6,(i+1.5)*tau/6
        prism(r,"nut",[(d*cos(t),.039+d*sin(t)) for d,t in
              ((.012,a),(.027,a),(.027,b),(.012,b))],"z",.112,.13,BRASS,{3:RUST})


if __name__=="__main__":
    H.export = export
    H.main()
