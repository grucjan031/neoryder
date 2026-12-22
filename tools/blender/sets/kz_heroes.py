"""Wyposażenie Kamiennej. Metry glTF, Y w górę, przód +Z, spód na Y=0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_heroes.py -- [--only kz_pump_unit]
"""
import random
import sys
from math import cos, sin, pi, tau, radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, spark,
    pull, arc, loft, mark, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, GREEN,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_heroes"
model = H.model


def loop(r,x,y,z,rx,ry,radius,mat,n=16,sides=5):
    wire(r,[(x+rx*cos(tau*i/n),y+ry*sin(tau*i/n),z) for i in range(n+1)],radius,mat,sides)


def shaft(r,x0,x1,y,z,radius,mat,n=12):
    rod(r,"shaft",(x0,y,z),(x1,y,z),radius,mat,n)


@model((.32,.14,1),6000)
def gate_shutter(r):
    # Profil lameli załamany miejscowo wokół uderzenia od ulicy.
    for i in range(22):
        y = .2+i*.2
        section = [(-.124,0),(-.048,0),(-.019,.025),(-.019,.062),(-.04,.077),
                   (-.04,.136),(-.019,.15),(-.019,.173),(-.052,.196),(-.124,.196)]
        dent = {5:.025,6:.075,7:.122,8:.097,9:.038}.get(i,0)
        profile = [(-2.01,0),(-1.65,0),(-1.17,.54),(-.98,1),(-.76,.63),(-.29,0),(2.01,0)]
        loft(r,"slat",[[(x,y+v,z+dent*k) for z,v in section]
                       for x,k in (profile if dent else profile[::6])],
             ALLOY if i not in (2,14,15) else NAVY,face_mat=lambda j,k: STEEL if k==7 else None)
    for s in SIDES:
        x = s*2.08
        box(r,"guide",x,2.32,-.06,.34,4.64,.35,NAVY,.025)
        box(r,"wear_strip",x-s*.126,2.31,.119,.052,4.62,.027,STEEL)
        for i in range(8):
            disc(r,x,.24+.58*i,.109,.037,.034,STEEL,6)
        box(r,"foot",x,.115,-.04,.337,.23,.42,RUST,.024)
    box(r,"squeegee",0,.055,-.059,3.83,.11,.203,RUBBER)
    box(r,"shoe",0,.149,-.07,3.85,.108,.223,DARK)
    for i in range(15):
        if not 9<=i<=13:
            strip(r,-1.85+i*.25,.113,.046,.054,.066,.052,BRASS)
    for i in range(4):
        strip(r,-.644+i*.02,1.574,.045,.126,.23-i*.037,.018,RUST,.081)
    # Otwarta od spodu kaseta, silnik z przekładnią i cięgno łańcuchowe.
    box(r,"hood",0,5.012,0,4.5,.136,.52,NAVY,.027)
    box(r,"back",0,4.77,-.229,4.42,.39,.062,DARK)
    shaft(r,-2.16,2.16,4.768,.001,.155,STEEL,20)
    for x in (-2.09,-1.69,-.55,.55,1.38,2.1):
        shaft(r,x-.056,x+.056,4.768,.001,.184,DARK,16)
    shaft(r,1.46,2,4.768,.001,.212,TILE,16)
    for i in range(7):
        x = 1.52+i*.065
        shaft(r,x,x+.023,4.768,.001,.228,ALLOY)
    disc(r,-1.75,4.763,.071,.194,.112,BRASS,16)
    disc(r,-1.75,4.763,.179,.092,.048,INK,12)
    wire(r,[(-1.87,4.77,.2),(-1.87,2.83,.2),(-1.85,2.77,.2),(-1.78,2.73,.2),
            (-1.71,2.74,.2),(-1.65,2.82,.2),(-1.63,4.77,.2),(-1.68,4.87,.17),
            (-1.79,4.89,.17),(-1.87,4.77,.2)],.012,INK)
    for i in range(18):
        for x in (-1.87,-1.649+i*.001):
            drum(r,"link",x,.2,2.83+.104*i,2.891+.104*i,.016,ALLOY,6)
            if i%2==0:
                loop(r,x,2.864+.104*i,.201,.026,.057,.011,STEEL,6,4)
    # Łata oparta na dwóch zagiętych krawędziach.
    for x in (-1.31,-.64):
        box(r,"shim",x,1.7,.053,.058,.54,.147,RUST)
    panel(r,"patch",-.975,1.7,.135,.78,.62,.034,.094,TILE)
    for i in range(4):
        for s in SIDES:
            disc(r,-1.25+i*.18,1.7+s*.243,.146,.022,.026,STEEL,6)
    for i in range(3):
        strip(r,-1.16+i*.081,1.62,.154,.193,.112+i*.037,.016,ALLOY)
    # Furta z uszczelką, osłoniętym wizjerem i dwiema zasuwami.
    panel(r,"frame",.91,1.339,.012,1.32,2.282,.116,.078,INK)
    panel(r,"door",.91,1.34,.075,1.227,2.182,.046,.069,TILE)
    panel(r,"port",.91,1.89,.113,.84,.48,.054,.072,BRASS)
    panel(r,"recess",.91,1.89,.142,.74,.38,.034,.05,INK)
    for i in range(5):
        box(r,"bar",.65+i*.13,1.89,.162,.024,.397,.036,STEEL)
    bolts(r,.91,1.89,.135,.35,.19,.018)
    box(r,"kick",.91,.457,.107,1.117,.361,.026,ALLOY)
    for i in range(6):
        box(r,"vent",.91,.331+.052*i,.122,.8,.025,.02,DARK)
    for y in (.78,1.4):
        for x in (.27,.52):
            box(r,"seat",x,y,.121,.113,.175,.119,DARK)
        shaft(r,.168,.703,y,.166,.032,STEEL,8)
        drum(r,"latch",.665,.17,y-.13,y,.03,BRASS,8)
    for y in (.45,1.3,2.15):
        drum(r,"hinge",1.523,.098,y-.12,y+.12,.055,STEEL,10)
    panel(r,"signal",.91,2.68,.041,.53,.237,.135,.05,DARK)
    panel(r,"lamp",.91,2.68,.116,.387,.128,.045,.035,AMBER)


@model((.2,-.18,1),6000)
def gantry_crane(r):
    for s in SIDES:
        z = s*1.22
        for y in (.48,1.23):
            box(r,"chord",0,y,z,13.43,.144,.247,BRASS)
            box(r,"rail",0,y+.078,z,13.47,.038,.121,STEEL)
        for i in range(18):
            x = -6.48+i*.72
            a,b = (.52,1.2) if i%2==0 else (1.2,.52)
            strip(r,x,a,z,.72,b-a,.113,ALLOY,.153)
        for i in range(10):
            x = -6.48+i*1.44
            box(r,"gusset",x,.519,z+s*.108,.246,.21,.076,RUST)
            disc(r,x,.519,z+s*.143,.04,s*.034,STEEL,6)
        x = s*6.59
        box(r,"end",x,.871,0,.32,.94,2.91,NAVY,.038)
        for k in SIDES:
            box(r,"pad",s*6.869,.796,k*1.215,.262,.376,.43,RUBBER,.036)
            disc(r,x,.84,k*1.435,.22,k*.165,ALLOY,14)
            disc(r,x,.84,k*1.55,.125,k*.046,DARK,10)
        for j in range(4):
            strip(r,x-.12,.53+j*.185,1.462,.24,.133,.071,BRASS,.032)
    # Wózek jezdny na torach dolnych, bęben między policzkami.
    for x in (.66,2.26):
        box(r,"truck",x,.755,0,.231,.223,2.22,DARK,.022)
        for s in SIDES:
            disc(r,x,.735,s*.962,.145,s*.205,STEEL,14)
        box(r,"cheek",x,.955,0,.17,.606,1.213,BRASS,.039)
    shaft(r,.65,2.26,1,0,.315,ALLOY,20)
    for i in range(15):
        x = .795+i*.087
        shaft(r,x,x+.061,1,0,.344,INK,16)
    for x in (.79,2.12):
        shaft(r,x-.043,x+.043,1,0,.4,RUST,20)
    for s in SIDES:
        wire(r,[(1.45,1,s*.33),(1.45,.78,s*.245),(1.45,.46,s*.105)],.024,STEEL,6)
    panel(r,"block",1.45,.411,0,.309,.253,.255,.065,BRASS)
    disc(r,1.45,.41,.122,.072,.036,INK,10)
    wire(r,[(1.45,.31,0),(1.45,.236,0),(1.363,.165,0),(1.348,.098,0),
            (1.4,.046,0),(1.493,.04,0),(1.561,.095,0),(1.573,.178,0)],.042,STEEL,8)
    strip(r,1.45,.25,0,.125,-.097,.027,BRASS,.054)
    # Wózki przewodu biegną po zewnętrznej stronie przedniej kratownicy.
    box(r,"track",-2.656,1.206,1.391,7.86,.09,.13,DARK)
    stops = [-6.25,-5.43,-4.43,-3.22,-1.908,-.556,1.06]
    for i,x in enumerate(stops):
        box(r,"shoe",x,1.199,1.47,.184,.174,.144,STEEL)
        disc(r,x,1.208,1.539,.054,.036,INK,10)
        if i:
            a = stops[i-1]
            wire(r,[(a+(x-a)*j/10,1.15-(.59+i*.068)*j*(10-j)/25,1.503)
                    for j in range(11)],.033,RUBBER,6)
    box(r,"feed",1.06,1.354,.933,.226,.092,1.091,TILE)
    box(r,"joint",1.06,1.29,1.462,.15,.11,.08,DARK)
    box(r,"conduit",1.06,1.235,.47,.18,.194,.17,ALLOY)
    box(r,"drive",1.06,1.095,.473,.522,.22,.209,TILE)
    panel(r,"load",3.9,.837,1.39,1.72,.805,.104,.088,NAVY)
    bolts(r,3.9,.837,1.439,.742,.299,.034)
    loop(r,3.5,1.009,1.447,.093,.092,.024,CREAM,12)
    prism(r,"weight",[(3.214,.605),(3.78,.605),(3.682,.959),(3.331,.959)],"z",1.438,1.467,CREAM)
    for i in range(3):
        box(r,"scale",3.98+.185*i,.83,1.452,.092,.224+.09*i,.033,BRASS)


def pressure(r,x,y,z,a,radius):
    disc(r,x,y,z,radius,.069,INK,16)
    disc(r,x,y,z+.064,radius*.87,.015,PAPER,16)
    for i in range(-2,3):
        t = i*.57
        strip(r,x+.73*radius*sin(t),y+.73*radius*cos(t),z+.081,
              -.17*radius*sin(t),-.17*radius*cos(t),.012,BRASS if i==2 else DARK,.008)
    strip(r,x,y,z+.085,radius*.65*sin(a),radius*.65*cos(a),.013,INK,.015)
    disc(r,x,y,z+.079,radius*.125,.024,BRASS,8)


def valve(r,x,y,z,reach,size,mat):
    disc(r,x,y,z,.076,reach-.062,BRASS,10)
    disc(r,x,y,z+reach-.073,.038,.102,STEEL,8)
    for i in range(3):
        t = tau*i/3+.27
        strip(r,x,y,z+reach,size*cos(t),size*sin(t),.026,mat,.028)
    loop(r,x,y,z+reach,size,size,.022,mat,16,6)


def motor(r,x0,x1,y,z,size,mat):
    shaft(r,x0,x1,y,z,size,mat,16)
    for i in range(14):
        a = tau*i/14
        chunk(r,"rib",((x0+x1)/2,y+size*cos(a),z+size*sin(a)),
              (x1-x0-.042,size*.235,.027),(360*i/14,0,0),STEEL)
    for x in (x0,x1):
        shaft(r,x-.045,x+.045,y,z,size*1.12,mat,16)


@model((.46,.28,1),7000)
def pump_unit(r):
    slab(r,"bed",0,0,0,2.8,.153,1.8,.118,NAVY)
    for x in (-.87,.85):
        slab(r,"foot",x,.15,-.115,.831,.106,.984,.067,STEEL)
        box(r,"mount",x,.38,-.114,.562,.263,.487,ALLOY,.026)
    # Odlew z rozszerzającym się kanałem tłocznym i osiowym wlotem.
    volute = [(-.71+(.474+i*.006)*cos(i*pi/12),
               .89+(.474+i*.006)*sin(i*pi/12)) for i in range(-9,9)]
    prism(r,"volute",[(-1.277,1.432),(-1.251,.89),(-1.117,.594)]+volute+[(-.982,1.432)],
          "z",-.482,.176,TILE)
    wire(r,[(-.71+(.235+i*.008)*cos(i*pi/10),.89+(.235+i*.008)*sin(i*pi/10),.358)
            for i in range(-9,8)],.027,BRASS,6)
    disc(r,-.71,.89,.152,.455,.154,ALLOY,22)
    disc(r,-.71,.89,.294,.369,.068,TILE,18)
    disc(r,-.71,.89,.357,.182,.234,STEEL,16)
    disc(r,-.71,.89,.527,.247,.067,RUST,16)
    for i in range(8):
        t = tau*i/8
        for rad,z in ((.41,.295),(.206,.586)):
            disc(r,-.71+rad*cos(t),.89+rad*sin(t),z,.024,.036,STEEL,6)
    wire(r,[(-.71,.89,.574),(-.71,.89,.68),(-.63,.88,.745),(-.416,.813,.749),
            (-.179,.48,.716),(.08,.365,.662),(.718,.364,.637),(1.199,.443,.59),
            (1.247,.574,.49),(1.219,.734,.316),(1.209,.82,.22)],.119,RUBBER,10)
    disc(r,1.209,.82,.066,.153,.177,ALLOY,14)
    disc(r,1.209,.82,.226,.159,.039,BRASS,14)
    for i in range(6):
        shaft(r,1.312,1.334,.89+.23*sin(i*tau/6),-.128+.23*cos(i*tau/6),.022,STEEL,6)
    shaft(r,1.309,1.339,.89,-.128,.168,DARK,14)
    for x in (.202,.63):
        shaft(r,x,x+.061,.364,.653,.139,STEEL)
    motor(r,.434,1.158,.89,-.128,.391,NAVY)
    shaft(r,1.196,1.315,.89,-.128,.328,ALLOY,16)
    box(r,"starter",.836,1.36,-.128,.406,.217,.34,TILE,.024)
    spark(r,.84,1.283,.044,.155,BRASS)
    # Dwie połówki sprzęgła pod wygiętą osłoną z drutu.
    shaft(r,-.35,.432,.89,-.128,.101,STEEL)
    for x in (-.121,.089):
        shaft(r,x,x+.158,.89,-.128,.177,RUST)
    for i in range(9):
        x = -.18+i*.068
        wire(r,[(x,.608,.138),(x,.93,.138),(x,1.105,.073),(x,1.166,-.13),
                (x,1.105,-.321),(x,.93,-.394),(x,.608,-.394)],.012,BRASS,5)
    for y,z in ((.63,.14),(.734,.14),(.832,.14),(.948,.132),(1.052,.09),(1.147,-.079),(.625,-.394)):
        shaft(r,-.253,.42,y,z,.012,ALLOY,5)
    wire(r,[(-1.099,1.235,-.119),(-1.099,1.938,-.119),(-1.048,2.105,-.119),
            (-.9,2.202,-.119),(-.709,2.22,-.119),(.53,2.22,-.119)],.157,TILE,14)
    for y in (1.524,1.606):
        drum(r,"flange",-1.099,-.119,y,y+.073,.224,ALLOY,14)
    for i in range(8):
        t = tau*i/8
        drum(r,"stud",-1.099+.196*cos(t),-.119+.196*sin(t),1.497,1.71,.021,STEEL,6)
    valve(r,-1.099,1.941,-.012,.322,.232,BRASS)
    shaft(r,.444,.548,2.22,-.119,.226,ALLOY,16)
    shaft(r,.54,.56,2.22,-.119,.14,INK)
    for x,y,a,size in ((-.396,2.438,-.62,.162),(.119,2.323,.93,.125)):
        wire(r,[(x,2.22,-.013),(x,2.22,.13),(x,y,.148)],.036,BRASS,8)
        pressure(r,x,y,.136,a,size)
    # Wieszak przy rozruszniku i kuweta pod króćcem.
    wire(r,[(.98,1.396,-.013),(.98,1.52,.111),(.98,1.52,.279),(.98,1.584,.312)],.021,STEEL)
    for i in range(2):
        loop(r,.98,1.416+i*.012,.181+i*.065,.139-i*.012,.139-i*.012,.017,INK,14)
    slab(r,"tray",-.802,.153,.63,.982,.045,.508,.053,RUST)
    slab(r,"oil",-.802,.195,.63,.927,.013,.46,.046,INK)
    for s in SIDES:
        box(r,"lip",-.802,.226,.63+s*.233,.891,.074,.026,STEEL)
        box(r,"end",-.802+s*.465,.227,.63,.032,.076,.412,ALLOY)


@model((.31,.24,1),5500)
def pipe_manifold(r):
    for x in (-1.68,-.46,.52):
        box(r,"channel",x,1.906,-.234,.137,2.985,.082,DARK)
        for y in (.502,3.319):
            disc(r,x,y,-.198,.032,.033,STEEL,6)
    for i,(y,size,x,mat) in enumerate(((.853,.143,1.805,TILE),(1.721,.102,1.275,ALLOY),
                                       (2.637,.067,.841,BRASS))):
        z = -.044
        wire(r,[(-1.994,y,z),(x-.33,y,z),(x-.164,y+.036,z),(x-.044,y+.158,z),
                (x,y+.32,z),(x,3.593,z)],size,mat,12)
        for u in (-1.68,-.46,.52):
            box(r,"saddle",u,y,-.154,.116,size*1.41,.106,STEEL)
            shaft(r,u-.045,u+.045,y,z,size+.021,DARK,12)
        for u in (-1.298+i*.089,x-.524):
            shaft(r,u-.046,u+.046,y,z,size+.058,ALLOY)
            shaft(r,u-.01,u+.01,y,z,size+.063,INK)
            for s in SIDES:
                disc(r,u,y+s*(size+.017),z+.068,.019,.052,STEEL,6)
        drum(r,"union",x,z,3.363,3.481,size+.052,ALLOY)
        box(r,"brace",x,3.419,-.195,.089,.092,.16,DARK)
        drum(r,"bore",x,z,3.586,3.6,size*.76,INK)
        shaft(r,-1.991,-1.936,y,z,size+.033,RUST)
        shaft(r,-2,-1.99,y,z,size*.77,INK)
        for v in (1.311,2.411,3.158):
            if v>y+.24:
                shaft_depth = .232-size
                box(r,"foot",x,v,-.275+shaft_depth/2,.116,.064,shaft_depth,ALLOY)
                drum(r,"clip",x,z,v-.034,v+.034,size+.022,DARK)
        u = (-.852,.027,-.802)[i]
        shaft(r,u-.143,u+.143,y,z,size+.037,RUST)
        valve(r,u,y,z+.065,.225,.21-i*.027,(BRASS,TILE,STEEL)[i])
        if i!=2:
            g = (.814,-1.421)[i]
            drum(r,"tap",g,z,y+.069,y+.379,.038,BRASS,8)
            pressure(r,g,y+.392,z-.035,.86-1.6*i,.153)
    # Odwinięty płaszcz z taśmą i rozdartym brzegiem.
    shaft(r,-.391,.323,.853,-.044,.193,CREAM,16)
    for x in (-.306,-.122,.089):
        shaft(r,x,x+.052,.853,-.044,.201,FABRIC,16)
    prism(r,"tear",[(.165,.951),(.314,.938),(.318,.796),(.282,.734),(.235,.786),(.207,.715)],"z",.126,.157,CREAM)
    wire(r,[(.202,.944,.112),(.265,.862,.161),(.244,.68,.151),(.317,.602,.1),
            (.421,.572,.098)],.029,FABRIC,5)
    prism(r,"stain",[(-.21,.785),(-.229,.488),(-.206,.443),(-.187,.645),
                     (-.164,.513),(-.143,.754)],"z",-.274,-.253,RUST)
    box(r,"wall_plate",-.206,.535,-.267,.29,.492,.016,ALLOY)
    drum(r,"drip",-.181,.001,.577,.684,.021,DARK,8)
    form(r,"pail",-.174,.006,[(0,.172,.172,0),(.04,.184,.184,0),(.408,.222,.222,0),
         (.434,.239,.239,0),(.46,.238,.238,0)],STEEL,18)
    drum(r,"water",-.174,.006,.452,.466,.213,NAVY,18)
    wire(r,[(-.399,.39,.01),(-.384,.279,.147),(-.302,.222,.218),
            (-.076,.204,.234),(.034,.256,.152),(.048,.39,.01)],.013,INK)


@model((.43,.34,1),5000)
def power_box(r):
    for s in SIDES:
        prism(r,"runner",[(-1.26,.152),(-1.06,0),(1.08,0),(1.26,.152),
                          (1.215,.211),(-1.213,.211)],"z",s*.724-.082,s*.724+.082,ALLOY)
        for x in (-1.021,1.021):
            wire(r,[(x,.176,s*.724),(x,1.101,s*.724),(x-s*.015,1.211,s*.642),
                    (x,1.215,s*.319)],.046,STEEL,8)
            shaft(r,x-.118,x+.118,1.052,s*.724,.047,INK,8)
        shaft(r,-1.02,1.02,1.061,s*.724,.033,BRASS,8)
    for x in (-1.021,1.021):
        rod(r,"handle",(x,1.215,-.332),(x,1.215,.332),.058,RUBBER,10)
    slab(r,"deck",0,.191,0,2.326,.083,2.03,.131,DARK)
    box(r,"cradle",-.246,.346,-.127,1.38,.157,.678,ALLOY,.02)
    motor(r,-.864,-.207,.677,-.101,.283,TILE)
    shaft(r,-.199,.576,.679,-.101,.261,NAVY,16)
    for x in (-.104,.038,.493):
        shaft(r,x,x+.058,.679,-.101,.29,STEEL,14)
    drum(r,"filter",-.797,.269,.481,.879,.123,CREAM,12)
    for y in (.49,.832):
        drum(r,"seal",-.797,.269,y,y+.052,.138,INK,12)
    slab(r,"tank",-.246,.986,-.115,1.154,.24,.709,.072,TILE)
    for x in (-.613,.096):
        box(r,"saddle",x,.966,-.115,.115,.076,.443,STEEL)
        box(r,"belt",x,1.113,-.115,.058,.247,.729,ALLOY)
    drum(r,"neck",-.418,-.192,1.224,1.264,.098,STEEL,12)
    drum(r,"cap",-.418,-.192,1.26,1.3,.114,BRASS,14)
    gauge(r,-.24,1.119,.25,-.65,.219)
    box(r,"support",.542,.624,.482,.48,.711,.157,ALLOY,.026)
    panel(r,"board",.425,.761,.598,.89,.529,.172,.054,NAVY)
    bolts(r,.425,.761,.677,.378,.202,.019)
    for i in range(2):
        x = .166+.238*i
        disc(r,x,.721,.679,.099,.042,STEEL,12)
        disc(r,x,.721,.718,.079,.023,INK,12)
        for s in SIDES:
            disc(r,x+s*.032,.721,.738,.015,.013,BRASS,6)
        box(r,"led",x,.914,.695,.132,.029,.03,GREEN if i else AMBER)
    box(r,"slot",.676,.751,.694,.091,.337,.033,INK)
    rod(r,"lever",(.676,.765,.699),(.676,.846,.858),.022,STEEL,6)
    shaft(r,.579,.777,.846,.858,.036,BRASS,8)
    # Tłumik za zbiornikiem, z klapką na osi.
    wire(r,[(-.655,.684,-.32),(-.651,.684,-.57),(-.521,.71,-.622),
            (.638,.733,-.621),(.731,.825,-.621),(.731,1.233,-.621)],.055,ALLOY,8)
    shaft(r,-.412,.327,.726,-.622,.133,INK,12)
    shaft(r,.623,.835,1.214,-.68,.019,BRASS,8)
    chunk(r,"flap",(.731,1.241,-.603),(.195,.023,.174),( -18,0,0),DARK)
    # Kanister i linka przedłużacza na wystających końcach podstawy.
    slab(r,"can",.802,.27,-.153,.304,.677,.635,.066,BRASS)
    wire(r,[(.801,.937,-.376),(.801,1.055,-.323),(.801,1.055,-.093),(.801,.938,-.04)],.032,INK,6)
    drum(r,"plug",.804,.076,.94,1.011,.062,STEEL,8)
    for s in SIDES:
        beam(r,"stamp",(.959,.407,s*.201-.153),(.959,.815,-s*.201-.153),.033,.036,RUST)
    wire(r,[(-.536,1.06,.717),(-.536,1.059,.937),(-.536,1.124,.962)],.025,STEEL)
    for i in range(3):
        loop(r,-.536,.736,.784+i*.061,.324-i*.009,.321,.031,RUBBER,16,6)
    wire(r,[(-.229,.74,.913),(-.187,.596,.928),(-.202,.452,.951),(-.128,.394,.95)],.026,INK)
    shaft(r,-.193,-.119,.396,.95,.049,RUBBER,8)
    shaft(r,-.142,-.028,.393,.95,.065,BRASS,8)
    for s in SIDES:
        shaft(r,-.031,.02,.393+s*.022,.95,.01,STEEL,6)
    for i in range(7):
        drum(r,"pleat",-.797,.269,.556+i*.039,.566+i*.039,.128,ALLOY,10)
    for i in range(9):
        shaft(r,.172+i*.032,.186+i*.032,.679,-.101,.269,ALLOY)
    wire(r,[(.402,.697,.14),(.402,.511,.24),(.502,.507,.439)],.032,INK,6)


@model((.36,.21,1),5000)
def trophy_case(r):
    # Przód pozostaje otwarty. Wszystkie okucia są poza polem ekspozycji.
    slab(r,"plinth",0,0,-.016,2.38,.309,.807,.052,NAVY)
    slab(r,"crown",0,2.289,0,2.4,.111,.85,.059,TILE)
    box(r,"back",0,1.292,-.39,2.262,2.044,.067,DARK)
    for i in range(7):
        x = -.918+i*.306
        panel(r,"lining",x,1.29,-.351,.296,2.006,.024,.021,NAVY if i!=1 else ALLOY)
        for y in (.491,2.16):
            disc(r,x,y,-.343,.016,.02,STEEL,6)
    for s in SIDES:
        for z in (-.351,.345):
            box(r,"post",s*1.12,1.286,z,.126,2.072,.125,ALLOY,.012)
            box(r,"angle",s*1.163,1.29,z,.051,2.061,.144,STEEL)
        for y in (.489,2.161):
            box(r,"band",s*1.118,y,.343,.148,.161,.154,TILE if s==1 else RUST)
            bolts(r,s*1.118,y,.407,.042,.047,.014)
        for i in range(3):
            y = .425+i*.637
            beam(r,"side_stay",(s*1.13,y,-.316),(s*1.13,y+.582,.31),.047,.042,BRASS)
            for k in range(4):
                box(r,"weld",s*1.055,y-.03+.021*k,.36,.038,.015,.073,STEEL)
        prism(r,"gusset",[(s*1.159,2.341),(s*.852,2.341),(s*1.159,2.079)],
              "z",.39,.422,BRASS)
        disc(r,s*1.101,2.265,.415,.021,.01,INK,6)
    for i in range(3):
        y = .381+i*.637
        slab(r,"shelf",0,y,.003,2.172,.067,.709,.024,ALLOY)
        box(r,"edge",0,y+.024,.365,2.151,.097,.076,TILE if i!=1 else RUST)
        box(r,"trim",0,y+.064,.405,2.121,.013,.015,BRASS)
        for x in (-.704,0,.704):
            panel(r,"tag",x,y+.018,.406,.324,.064,.017,.012,BRASS)
            box(r,"label",x,y+.018,.416,.242,.039,.008,CREAM)
            for s in SIDES:
                disc(r,x+s*.139,y+.018,.413,.009,.012,DARK,6)
        for x in (-.471,.471):
            box(r,"hood",x,y-.014,.266,.91,.042,.122,INK)
            box(r,"diffuser",x,y-.038,.274,.842,.022,.087,WHITE)
    box(r,"header",0,2.275,.301,2.122,.048,.161,ALLOY)
    box(r,"lamp",0,2.252,.323,1.923,.028,.123,WHITE)
    panel(r,"drawer",0,.149,.384,2.006,.233,.042,.036,ALLOY)
    panel(r,"inset",0,.153,.407,1.85,.165,.022,.023,DARK)
    disc(r,0,.148,.408,.069,.012,BRASS,16)
    box(r,"keyway",0,.144,.421,.016,.061,.008,INK)
    for x in (-.99,.99):
        for y in (.386,1.024,1.661):
            prism(r,"bracket",[(.169,y),(.315,y),(.315,y-.061),(.259,y-.061)],"x",
                  x-.026,x+.026,ALLOY)
    for s in SIDES:
        box(r,"foot",s*1.065,.195,.047,.125,.383,.576,ALLOY)
        box(r,"return",s*1.017,.333,-.272,.063,.133,.125,STEEL)
        box(r,"grille",s*1.103,.151,.391,.143,.195,.024,DARK)
        for i in range(4):
            box(r,"slit",s*1.103,.099+i*.035,.407,.106,.014,.015,INK)
    for s in SIDES:
        box(r,"pull",s*.571,.166,.416,.421,.047,.018,STEEL)
        for k in range(4):
            strip(r,s*(.791+k*.019),.12,.42,.014,.026+.007*k,.006,RUST,.009)


@model((.21,.17,1),5500)
def case_board(r):
    rng = random.Random(173)
    panel(r,"frame",0,.851,-.06,3.2,1.702,.1,.049,NAVY)
    panel(r,"cork",0,.853,-.013,3.064,1.563,.021,.021,WOOD)
    for s in SIDES:
        box(r,"trim",s*1.552,.855,-.009,.033,1.571,.036,BRASS)
        box(r,"trim",0,.85+s*.812,-.007,3.048,.025,.028,STEEL)
        for y in (.05,1.648):
            disc(r,s*1.548,y,-.015,.026,.034,STEEL,6)
    paths = [
        [(-1.41,.7),(-1.12,.7),(-.76,1.06),(.304,1.06),(.652,1.408),(1.403,1.408)],
        [(-.658,.15),(-.658,.629),(-.233,1.054),(-.233,1.554)],
        [(-1.403,1.271),(-.723,1.271),(-.127,.675),(.971,.675),(1.373,1.077)],
        [(-.977,.29),(.233,.29),(.53,.587),(.53,1.14)],
    ]
    for j,path in enumerate(paths):
        for (x,y),(u,v) in zip(path,path[1:]):
            strip(r,x,y,.001+j*.002,u-x,v-y,.018,(CREAM,INK,TILE,NAVY)[j],.012+j*.004)
        for x,y in path[1:-1]:
            disc(r,x,y,.003,.038,.016,BRASS,10)
            disc(r,x,y,.015,.021,.009,INK,8)
    # Fotografie, wycinki i rewers z dwoma paskami taśmy.
    pins = []
    cards = [
        (-1.293,1.342,.301,.413,9),(-.825,1.449,.337,.28,-6),(-.373,1.37,.32,.383,14),
        (.101,1.377,.328,.408,-5),(.774,1.36,.402,.33,9),(1.279,1.329,.304,.431,-12),
        (-1.289,.877,.282,.318,-7),(-.847,.872,.271,.356,4),(-.124,.835,.376,.416,-11),
        (.704,.899,.351,.306,5),(1.229,.834,.387,.284,-5),(-1.139,.354,.39,.33,13),
        (-.663,.372,.304,.347,-8),(-.179,.341,.338,.383,4),(.332,.413,.291,.389,-14),
        (.869,.336,.36,.284,8),
    ]
    for i,(x,y,w,h,angle) in enumerate(cards):
        c,s = cos(radians(angle)),sin(radians(angle))
        def xy(u,v):
            return x+u*w*c-v*h*s,y+v*h*c+u*w*s
        def piece(u,v,a,b,z,mat):
            chunk(r,"print",(*xy(u,v),z),(a*w,b*h,.008),(0,0,angle),mat)
        # Kołek dystansowy za kartką odsuwa ją od listew planu.
        disc(r,*xy(0,.39),-.006,.015,.048,STEEL,6)
        piece(0,0,1,1,.031,CREAM if i in (2,9,13) else PAPER)
        if i==10:
            for u in (-.38,.38):
                piece(u,0,.106,.748,.038,FABRIC)
        elif i in (1,3,6,9,12,14):
            piece(-.091,.267,.596,.096,.038,TILE)
            for k in range(5):
                length = rng.uniform(.32,.821)
                piece(-.393+length/2,.095-.109*k,length,.036,.038,ALLOY)
        else:
            piece(0,.045,.856,.77,.038,(NAVY,TILE,ALLOY)[i%3])
            if i in (0,5,8,13):
                disc(r,*xy(0,.139),.041,w*.149,.009,INK,12)
                prism(r,"portrait",[xy(u,v) for u,v in ((-.335,-.321),(-.282,-.141),
                      (-.116,-.036),(.114,-.036),(.298,-.143),(.36,-.321))],"z",.041,.051,INK)
                piece(.02,.149,.231,.048,.053,BRASS if i!=5 else STEEL)
                if i in (0,13):
                    piece(-.024,.254,.406,.078,.052,INK)
                    piece(-.04,.302,.232,.096,.045,DARK)
                if i==8:
                    piece(0,-.213,.195,.036,.054,TILE)
            else:
                for k in range(4):
                    height = rng.uniform(.229,.629)
                    piece(-.303+.201*k,-.316+height/2,.195,height,.045,DARK)
                    piece(-.303+.201*k,-.213,.093,.052,.052,CREAM)
            piece(-.174,-.42,.482,.029,.038,ALLOY)
        px,py = xy(0,.39)
        pins.append((px,py,.071))
        disc(r,px,py,.035,.01,.05,STEEL,6)
        disc(r,px,py,.077,.022,.023,BRASS if i%3 else TILE,10)
    for a,b in ((0,7),(1,8),(2,7),(3,9),(4,8),(5,9),(6,11),(7,8),(8,13),(8,14),
                (9,10),(10,15),(11,12),(12,8),(14,9),(15,14)):
        rod(r,"thread",pins[a],pins[b],.005,AMBER,5)
    box(r,"pad",1.303,.323,.023,.264,.316,.057,NAVY)
    disc(r,1.41,.608,-.006,.019,.063,BRASS,8)
    for j in range(4):
        box(r,"memo",1.293,.4-.045*j,.064,.163-.018*j,.009,.006,ALLOY)
    box(r,"leaf",1.303,.31,.053,.241,.272,.017,CREAM)
    for i in range(5):
        box(r,"binding",1.215+i*.044,.459,.048,.016,.06,.053,BRASS)
    wire(r,[(1.303,.462,.056),(1.41,.608,.042),(1.465,.336,.057),
            (1.439,.133,.066),(1.251,.116,.067),(1.203,.208,.075)],.007,INK)
    rod(r,"pencil",(1.203,.206,.075),(1.381,.406,.075),.016,BRASS,6)
    for x in (-.54,.54):
        box(r,"arm",x,1.735,-.014,.042,.13,.117,STEEL)
    panel(r,"shade",0,1.745,.048,1.443,.101,.124,.031,DARK)
    box(r,"lamp",0,1.696,.091,1.311,.036,.038,WHITE)
    for i in (0,1,3,7,9,13):
        px,py,pz = pins[i]
        disc(r,px,py,.093,.011,.01,INK,8)


def rounded(r,name,y,h,z,w,d,radius,mat):
    path = []
    for i,(sx,sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for j in range(6):
            a = (i+j/5)*pi/2
            path.append((sx*(w/2-radius)+radius*cos(a),z+sz*(d/2-radius)+radius*sin(a)))
    prism(r,name,path,"y",y,y+h,mat)


@model((.6,.19,1),6500)
def ticket_booth(r):
    # Naroża z giętej blachy, otwarte okna boczne na wysokości pulpitu.
    rounded(r,"socle",0,.123,-.096,2.528,1.837,.281,DARK)
    rounded(r,"counter",.118,.879,.421,2.462,.749,.254,TILE)
    for s in SIDES:
        box(r,"side",s*1.142,.555,-.242,.178,.884,.922,TILE)
        for i in range(6):
            box(r,"side_trim",s*1.236,.55,-.631+.129*i,.027,.811,.037,WOOD)
    box(r,"skirt",0,.562,-.924,1.969,.893,.118,NAVY)
    rounded(r,"ledge",.977,.084,.359,2.561,.992,.302,WOOD)
    for s in SIDES:
        box(r,"ledge",s*1.124,1.013,-.421,.312,.093,.847,WOOD)
    box(r,"ledge",0,1.013,-.878,2.076,.093,.223,WOOD)
    rounded(r,"cornice",2.297,.214,-.036,2.703,1.995,.329,TILE)
    rounded(r,"cap",2.483,.137,0,2.8,2.1,.344,NAVY)
    rounded(r,"trim",2.478,.041,-.021,2.749,2.053,.338,BRASS)
    box(r,"back",0,1.691,-.934,1.947,1.329,.092,NAVY)
    for s in SIDES:
        for z in (-.681,.527):
            drum(r,"post",s*.99,z,1.035,2.322,.114,ALLOY,14)
            for y in (1.057,2.205):
                drum(r,"band",s*.99,z,y,y+.096,.129,BRASS,16)
        box(r,"rear",s*.97,1.681,-.832,.164,1.303,.284,TILE)
        for k in range(4):
            x = s*(.966+.267*cos(.25+k*.36))
            z = .541+.267*sin(.25+k*.36)
            drum(r,"flute",x,z,.149,.98,.024,WOOD,8)
        box(r,"jamb",s*.9,1.692,.727,.205,1.28,.14,TILE)
        box(r,"rail",s*.789,1.488,.768,.054,.863,.112,BRASS)
        arc(r,"bracket","x",s*1.011,.092,.592,.41,1.902,0,180,.059,BRASS,14,-.077)
    for i in range(20):
        x = -.944+i*.099
        box(r,"batten",x,.552,.798,.061,.834,.03,WOOD)
    for y in (.212,.901):
        box(r,"band",0,y,.82,1.99,.051,.035,BRASS)
        for x in (-.903,-.41,.41,.903):
            disc(r,x,y,.834,.017,.017,STEEL,6)
    for i in range(17):
        box(r,"fin",-.994+i*.124,2.389,.972,.051,.172,.143,ALLOY)
    arc(r,"arch","z",.744,.139,.861,.503,1.854,0,180,.109,TILE,18)
    arc(r,"rim","z",.815,.053,.818,.452,1.854,0,180,.039,BRASS,18)
    for i in range(9):
        y = 1.691+i*.075
        w = 1.62 if y<1.871 else 1.62*max(.026,1-((y-1.865)/.471)**2)**.5
        chunk(r,"blind",(0,y,.673),(w,.079,.053),(-23,0,0),ALLOY if i!=0 else STEEL)
    box(r,"bottom",0,1.655,.708,1.634,.045,.089,DARK)
    pull(r,0,1.654,.747,.232,.061,BRASS)
    # Płytka tacka ze stalowymi progami i kasa na pochyłym pulpicie.
    slab(r,"tray",.065,1.047,.798,.722,.047,.504,.059,STEEL)
    slab(r,"well",.065,1.092,.798,.631,.012,.444,.052,INK)
    for s in SIDES:
        box(r,"rim",.065+s*.336,1.116,.797,.025,.065,.388,BRASS)
    for i in range(3):
        disc_x = -.059+i*.067
        drum(r,"coin",disc_x,.84+.037*(i%2),1.102,1.114,.026,BRASS,10)
    slab(r,"till",-.492,1.057,.363,.512,.125,.451,.034,NAVY)
    prism(r,"keyboard",[(.146,1.174),(.584,1.174),(.558,1.224),(.233,1.341),(.146,1.338)],
          "x",-.732,-.252,TILE)
    for j in range(3):
        for i in range(6):
            chunk(r,"key",(-.682+i*.076,1.267+j*.035,.486-j*.094),
                  (.052,.047,.055),(20,0,0),BRASS if i==5 else CREAM)
    panel(r,"register",-.491,1.386,.201,.431,.184,.128,.03,ALLOY)
    box(r,"visor",-.491,1.39,.27,.374,.095,.023,INK)
    for i in range(4):
        box(r,"segment",-.587+i*.065,1.389,.286,.031,.047,.018,CREAM)
    # Wysokie krzesło za kasą, lampka i bloczek biletów.
    for s in SIDES:
        for t in SIDES:
            rod(r,"leg",(.356+s*.227,.121,-.47+t*.238),(.356+s*.171,.927,-.47+t*.156),.031,STEEL,8)
        shaft(r,.126,.583,.449,-.47+s*.202,.022,BRASS,8)
    drum(r,"base",.356,-.47,.874,.956,.266,INK,16)
    drum(r,"seat",.356,-.47,.954,1.055,.279,RUST,16)
    for s in SIDES:
        rod(r,"stay",(.356+s*.16,.922,-.63),(.356+s*.16,1.563,-.715),.022,STEEL,8)
    panel(r,"cushion",.356,1.414,-.688,.534,.369,.111,.065,FABRIC)
    for i in range(4):
        disc(r,.176+i*.121,1.454,-.639,.022,.021,CREAM,8)
    drum(r,"base",.517,.337,1.054,1.099,.123,DARK)
    wire(r,[(.517,1.092,.337),(.625,1.414,.31),(.567,1.567,.359),
            (.369,1.56,.428),(.354,1.489,.445)],.017,BRASS,6)
    drum(r,"shade",.354,.445,1.372,1.498,.159,TILE,16,.059)
    drum(r,"bulb",.354,.445,1.332,1.381,.087,AMBER,14)
    wire(r,[(.904,1.538,.785),(.904,1.536,.94),(.904,1.578,.96)],.013,BRASS)
    for i in range(4):
        chunk(r,"ticket",(.904,1.435,.846+.023*i),(.141,.247,.015),(0,0,6*i-10),PAPER if i%2 else WOOD)
    box(r,"stub",.91,1.362,.922,.127,.019,.012,TILE)
    # Kieszeń z gazetami na prawej ścianie.
    box(r,"pocket",1.292,.379,-.023,.166,.354,.661,NAVY,.022)
    for i in range(4):
        chunk(r,"paper",(1.251+.031*i,.637,-.079+.052*i),(.026,.466-.036*i,.432),
              (i*4-7,0,0),PAPER if i%2 else CREAM)
    for j in range(3):
        box(r,"column",1.359,.749-j*.052,.083,.012,.022,.31-j*.037,ALLOY)
    for i in range(6):
        box(r,"vent",-.619+i*.245,2.556,-.316,.133,.079,.88,ALLOY)
    for s in SIDES:
        for j in range(3):
            strip(r,s*(.314+j*.046),.857,.801,.019,-.046-j*.028,.011,RUST,.032)
    for s in SIDES:
        box(r,"strap",1.367,.419,s*.242,.034,.25,.053,BRASS)


def rifle(r,x,y,kind):
    # Sylwetki boczne. Lokalna oś X biegnie od stopki do wylotu.
    coat = (TILE,CREAM,ALLOY)[kind]
    z = -.071
    def shape(name,outline,mat,d=.084):
        prism(r,name,[(x+u,y+v) for u,v in outline],"z",z-d/2,z+d/2,mat)
    shape("stock",[(-.698,.056),(-.694,-.105),(-.572,-.104),(-.399,-.04),(-.262,-.026),
                   (-.23,.052),(-.455,.066),(-.49,.095),(-.641,.095)],WOOD if kind==2 else DARK)
    box(r,"pad",x-.686,y-.004,z,.041,.219,.101,RUBBER)
    shape("grip",[(-.351,-.025),(-.281,-.043),(-.316,-.201),(-.412,-.181)],INK,.071)
    wire(r,[(x-.329,y-.079,z),(x-.272,y-.139,z),(x-.186,y-.13,z),(x-.156,y-.064,z)],.013,STEEL)
    if kind==1:
        disc(r,x-.026,y-.145,z-.054,.115,.118,INK,16)
        disc(r,x-.026,y-.145,z+.059,.08,.026,ALLOY,12)
        disc(r,x-.026,y-.145,z+.081,.034,.018,BRASS,8)
    else:
        shape("mag",[(-.09,-.03),(.012,-.04),(.036,-.151),(.082,-.21),(-.021,-.245),
                     (-.081,-.151)],DARK,.089)
        for i in range(3):
            strip(r,x-.067+i*.029,y-.095,z+.045,.033,-.092,.009,ALLOY)
    panel(r,"body",x-.073,y+.017,z,.59,.185,.127,.042,coat)
    panel(r,"port",x-.147,y+.037,z+.067,.214,.057,.024,.014,INK)
    disc(r,x-.197,y+.037,z+.073,.023,.032,STEEL,8)
    length = (.728,.571,.866)[kind]
    shaft(r,x+.162,x+length,y+.022,z,.031,STEEL,10)
    shaft(r,x+length-.139,x+length+.035,y+.022,z,.049,RUBBER,10)
    panel(r,"sleeve",x+.287,y+.018,z,.312,.128,.104,.025,WOOD if kind==2 else NAVY)
    for i in range(5):
        strip(r,x+.193+.046*i,y-.019,z+.055,.017,.071,.019,ALLOY,.012)
    if kind==2:
        for u in (-.193,.064):
            box(r,"mount",x+u,y+.142,z,.051,.092,.071,BRASS)
        shaft(r,x-.321,x+.201,y+.187,z,.041,DARK)
        for u in (-.35,.17):
            shaft(r,x+u,x+u+.096,y+.187,z,.063,ALLOY)
    elif kind==1:
        shape("bow",[(-.31,.092),(-.25,.182),(.101,.182),(.143,.082),(.084,.082),
                     (.056,.137),(-.214,.137),(-.255,.091)],INK)
    else:
        panel(r,"optic",x-.096,y+.133,z,.161,.084,.066,.021,ALLOY)
        box(r,"dot",x-.101,y+.141,z+.035,.082,.026,.015,AMBER)
        box(r,"grip",x+.312,y-.093,z,.061,.157,.082,RUBBER)
    if kind==1:
        shape("plate",[(-.68,.041),(-.49,.051),(-.421,.012),(-.571,-.067),(-.655,-.072)],ALLOY,.098)
        for i in range(3):
            strip(r,x-.633+i*.042,y-.033,z+.052,.024,.06,.016,INK,.01)
    elif kind==0:
        strip(r,x-.63,y-.033,z+.046,.181,.045,.045,TILE,.019)
        for u in (-.527,-.594):
            disc(r,x+u,y+.005,z+.048,.012,.022,STEEL,6)
    else:
        shape("comb",[(-.7,.058),(-.481,.071),(-.501,.122),(-.675,.137)],RUST,.092)
        for i in range(3):
            shaft(r,x+.771+i*.044,x+.786+i*.044,y+.022,z,.055,STEEL,8)
    for u in (-.528,.32):
        disc(r,x+u,y,-.294,.029,.207,BRASS,8)


@model((.19,.079,1),7000)
def weapon_rack(r):
    slab(r,"base",0,0,0,2.4,.136,.8,.059,NAVY)
    panel(r,"back",0,1.117,-.342,2.341,2.134,.115,.041,ALLOY)
    for i in range(12):
        box(r,"liner",-.995+.181*i,1.297,-.28,.171,1.673,.025,TILE if i%4==0 else NAVY)
    for s in SIDES:
        box(r,"post",s*1.131,1.103,.004,.119,2.114,.612,DARK,.022)
        box(r,"edge",s*1.129,1.084,.312,.067,2.062,.026,STEEL)
    slab(r,"hood",0,2.098,0,2.4,.102,.8,.081,ALLOY)
    box(r,"lamp",0,2.093,.261,1.85,.042,.072,WHITE)
    for i in range(3):
        rifle(r,-.347,.924+i*.431,i)
    # Prawy panel z kołkami, pochwa pod bronią długą.
    for i in range(2):
        x,y = .826,1.339+i*.455
        for u in (-.139,.11):
            disc(r,x+u,y,-.286,.021,.186,BRASS,8)
        panel(r,"slide",x,y,-.073,.416,.117,.102,.026,STEEL if i else BRASS)
        strip(r,x-.109,y-.024,-.075,-.067,-.218,.104,DARK,.09)
        wire(r,[(x-.111,y-.14,-.075),(x+.017,y-.125,-.075),(x+.052,y-.04,-.075)],.013,INK)
        for j in range(4):
            strip(r,x-.164+.024*j,y-.031,-.018,.016,.063,.01,RUBBER)
        if i:
            box(r,"sight",x-.122,y+.067,-.072,.061,.024,.052,INK)
        else:
            box(r,"under",x+.108,y-.077,-.076,.125,.054,.079,ALLOY)
    for x in (-.779,.106):
        disc(r,x,.582,-.29,.028,.204,STEEL,8)
    panel(r,"sheath",-.404,.582,-.041,1.133,.118,.098,.039,INK)
    shaft(r,.16,.304,.582,-.041,.039,STEEL,8)
    shaft(r,.303,.614,.582,-.041,.046,WOOD,8)
    box(r,"guard",.302,.582,-.041,.044,.201,.121,BRASS)
    for i in range(5):
        shaft(r,.351+.054*i,.372+.054*i,.582,-.041,.05,DARK,8)
    for x in (-.885,-.203,.107):
        box(r,"band",x,.582,-.041,.049,.122,.113,BRASS)
    # Pręt zamyka stojak przed łożami, kłódka w uchu na prawym słupku.
    shaft(r,-1.147,1.145,1.151,.227,.031,STEEL,10)
    for s in SIDES:
        box(r,"eye",s*1.063,1.151,.226,.087,.148,.142,RUST)
    wire(r,[(.894,1.071,.299),(.899,1.15,.297),(.929,1.204,.231),
            (.97,1.182,.167),(.998,1.113,.186),(.998,1.071,.267)],.018,STEEL,8)
    panel(r,"lock",.948,1.019,.282,.187,.144,.123,.023,BRASS)
    disc(r,.947,1.023,.338,.023,.017,INK,8)
    # Taśma, dwie skrzynki i otwarta kasetka z wyciorami.
    for x in (.716,.976):
        disc(r,x,.81,-.291,.021,.166,ALLOY,8)
    box(r,"belt",.844,.791,-.121,.414,.109,.042,FABRIC)
    for i in range(9):
        x = .664+.045*i
        drum(r,"round",x,-.092,.717,.841,.018,BRASS,7)
        drum(r,"tip",x,-.092,.837,.887,.017,STEEL,7,.005)
    for x,m in ((-.748,TILE),(-.086,FABRIC)):
        slab(r,"box",x,.135,.014,.61,.278,.537,.035,m)
        slab(r,"lid",x,.408,.014,.628,.054,.562,.028,ALLOY)
        for s in SIDES:
            box(r,"catch",x+s*.231,.362,.292,.051,.123,.027,BRASS)
        pull(r,x,.316,.28,.223,.059)
    slab(r,"kit",.689,.135,.136,.696,.079,.39,.031,WOOD)
    slab(r,"velvet",.689,.212,.136,.631,.013,.342,.024,INK)
    for i in range(3):
        shaft(r,.423,.96,.234,.051+.073*i,.012,STEEL,6)
        box(r,"clip",.473,.229,.051+.073*i,.03,.025,.048,BRASS)
        shaft(r,.717,.986,.241,.051+.073*i,.023,WOOD if i else PAPER,8)
    for x in (-.61,-.312):
        panel(r,"glove",x,.532,.259,.211,.14,.132,.029,RUST)
        box(r,"cuff",x,.527,.19,.218,.13,.076,FABRIC)
        for i in range(4):
            box(r,"finger",x-.08+.052*i,.471,.331,.046,.128-.012*abs(i-1),.072,WOOD,.012)
        box(r,"thumb",x+.11,.502,.297,.057,.087,.079,RUST,.012)
        for i in range(3):
            box(r,"knuckle",x-.061+i*.059,.559,.329,.046,.039,.032,FABRIC)
    drum(r,"oil",.894,.283,.218,.348,.052,ALLOY,10)
    drum(r,"top",.894,.283,.342,.386,.034,BRASS,10)


@model((.19,.137,1),7500)
def tool_wall(r):
    panel(r,"board",0,1.067,-.18,3.4,2.134,.09,.036,NAVY)
    for s in SIDES:
        box(r,"frame",s*1.656,1.07,-.12,.071,2.08,.165,STEEL)
    for i in range(32):
        for j in range(15):
            mark(r,-1.55+i*.1,.613+j*.099,-.131,.024,.024,INK)
    for y in (.55,1.269,2.021):
        box(r,"rail",0,y,-.113,3.254,.041,.067,ALLOY)
        for x in (-1.488,-.502,.733,1.492):
            disc(r,x,y,-.083,.014,.017,BRASS,6)

    # Szablony Miry obrysowane wokół rzeczywistych profili narzędzi.
    def tool(x,y,points,mat,empty=False,depth=.038):
        def outline(k):
            return [(x+u*k,y+v*k) for u,v in points]
        if not empty:
            prism(r,"paint",outline(1.09),"z",-.138,-.124,INK)
        if empty:
            wire(r,[(u,v,-.13) for u,v in outline(1)+outline(1)[:1]],.009,CREAM,4)
        else:
            prism(r,"tool",outline(1),"z",-.061-depth/2,-.061+depth/2,mat)
        disc(r,x,y,-.14,.017,.065 if empty else .082,BRASS,6)

    jaw = [(-.019,-.082),(-.066,-.047),(-.071,.019),(-.038,.052),
           (-.038,-.015),(0,-.038),(.038,-.015),(.038,.052),(.071,.019),(.066,-.047),(.019,-.082)]
    for i in range(5):
        x = -1.493+.21*i
        k = .807+.107*i
        outline = [(k*u,k*(v+.153)) for u,v in jaw]+[(-k*u,-k*(v+.153)) for u,v in jaw]
        tool(x,1.656,outline,STEEL,i==4)
        if i!=4:
            box(r,"groove",x,1.656,-.041,.014,.126*k,.011,ALLOY)
    # Młotek ślusarski oraz ciesielski z pazurem.
    for i,x in enumerate((-.342,.026)):
        head = [(-.144,.148),(-.144,.244),(-.051,.224),(.057,.224)]
        head += [(.112,.209),(.167,.146),(.068,.162)] if i else [(.141,.196),(.141,.164)]
        tool(x,1.643,[(-.023,-.247),(-.023,.148)]+head+[(.025,.148),(.032,-.247)],WOOD)
        prism(r,"head",[(x+u,1.643+v) for u,v in head+[(.015,.143)]],"z",-.091,-.019,STEEL)
        box(r,"grip",x,1.473,-.061,.071,.172,.07,RUBBER)
        for j in range(3):
            box(r,"wrap",x,1.414+j*.038,-.023,.06,.012,.014,BRASS)
    # Kombinerki, szczypce tnące i wydłużone.
    for i,x in enumerate((.341,.603,.87)):
        tip = (.149,.095,.244)[i]
        tool(x,1.656,[(-.109,-.231),(-.032,-.02),(-.066,.074),(-.032,tip),
                      (0,tip-.043),(.032,tip),(.066,.074),(.032,-.02),(.109,-.231),
                      (.067,-.216),(0,-.045),(-.068,-.216)],STEEL)
        for s in SIDES:
            strip(r,x+s*.029,1.585,-.06,s*.061,-.156,.053,(TILE,BRASS,RUST)[i],.061)
        disc(r,x,1.668,-.049,.032,.024,ALLOY,10)
    # Wiertarka z akumulatorem, uchwytem i wiertłem.
    tool(1.293,1.711,[(-.147,.134),(.133,.134),(.183,.092),(.183,-.016),(.102,-.05),
                      (.042,-.205),(.124,-.219),(.123,-.31),(-.091,-.31),(-.091,-.21),
                      (-.036,-.04),(-.147,-.01)],TILE,depth=.122)
    shaft(r,1.059,1.166,1.774,-.062,.056,INK,10)
    shaft(r,.967,1.066,1.774,-.061,.014,STEEL,6)
    box(r,"battery",1.313,1.451,-.052,.237,.089,.147,RUBBER,.014)
    for i in range(4):
        strip(r,1.329+i*.031,1.725,.004,.024,.091,.012,INK,.014)
    box(r,"trigger",1.261,1.644,-.057,.059,.046,.107,BRASS)

    # Piła z zębami, suwmiarka i lutownica.
    teeth = [(-.319+i*.029,.033*(i%2)-.076-.003*i) for i in range(21)]
    tool(-1.184,.948,[(-.333,.063)]+teeth+[(.286,.096)],STEEL)
    panel(r,"saw_grip",-.874,.948,-.053,.206,.318,.099,.042,WOOD)
    panel(r,"slot",-.854,.943,-.002,.087,.194,.019,.027,INK)
    bolts(r,-.919,.949,-.008,.032,.12,.011)
    tool(-.565,.935,[(-.022,-.258),(-.022,.161),(-.126,.196),(-.126,.234),
                    (.074,.234),(.096,.186),(.021,.161),(.021,-.258)],STEEL)
    box(r,"slider",-.565,.946,-.048,.09,.083,.061,ALLOY)
    box(r,"jaw",-.611,.93,-.052,.168,.04,.055,STEEL)
    for i in range(7):
        box(r,"tick",-.57,.716+i*.025,-.04,.023,.009,.009,DARK)
    tool(-.317,.939,[(-.033,-.164),(-.041,.043),(-.017,.064),(-.017,.167),(.008,.257),
                    (.017,.071),(.041,.032),(.033,-.164)],STEEL)
    box(r,"insulator",-.317,.863,-.061,.092,.218,.073,NAVY,.013)
    wire(r,[(-.317,.782,-.061),(-.32,.687,-.061),(-.232,.627,-.061),(-.171,.716,-.061),
            (-.232,.819,-.071),(-.269,.783,-.077)],.009,INK)
    # Wkrętaki, pilnik, dłuto, pędzel, poziomica, miarka i nóż segmentowy.
    for i,x in enumerate((-.037,.121,.279,.437,.609)):
        w = (.014,.01,.024,.038,.034)[i]
        tool(x,.904,[(-.031,-.206),(-.035,-.028),(-w,.006),(-w,.219),(w,.244),(w,.006),
                     (.035,-.028),(.031,-.206)],STEEL)
        panel(r,"handle",x,.766,-.057,.093,.194,.077,.022,(BRASS,TILE,ALLOY,WOOD,RUST)[i])
        strip(r,x,.703,-.016,0,.112,.017,INK)
        if i==0:
            box(r,"tip",x,1.133,-.061,.051,.035,.047,ALLOY)
        if i==1:
            box(r,"shaft",x,1.031,-.061,.036,.14,.048,BRASS)
        if i==3:
            for j in range(7):
                strip(r,x-.031,.921+.027*j,-.041,.058,.022,.009,DARK,.01)
    tool(.81,.825,[(-.019,-.173),(-.025,.018),(-.07,.062),(-.07,.145),(.07,.145),
                  (.07,.062),(.025,.018),(.019,-.173)],WOOD)
    box(r,"bristle",.81,.944,-.053,.155,.095,.061,CREAM)
    box(r,"ferrule",.81,.884,-.051,.139,.043,.073,STEEL)
    tool(1.121,1.124,[(-.337,-.055),(-.337,.055),(.337,.055),(.337,-.055)],BRASS)
    for i in (-1,0,1):
        panel(r,"window",1.121+i*.23,1.124,-.038,.104,.074,.02,.014,INK)
        box(r,"bubble",1.121+i*.23,1.124,-.025,.065,.026,.014,GREEN if not i else CREAM)
    tool(1.138,.826,[(-.131,-.109),(-.133,.06),(-.062,.133),(.062,.133),(.123,.059),
                     (.131,-.109)],BRASS,depth=.114)
    disc(r,1.138,.842,-.012,.084,.026,INK,14)
    disc(r,1.138,.842,.011,.051,.014,STEEL,12)
    tool(1.469,.822,[(-.042,-.147),(-.041,.129),(.016,.194),(.043,.112),(.041,-.147)],STEEL)
    panel(r,"grip",1.469,.792,-.056,.095,.247,.067,.017,RUBBER)
    box(r,"tab",1.469,.859,-.02,.051,.083,.019,BRASS)

    slab(r,"shelf",0,.021,-.004,3.39,.068,.427,.036,WOOD)
    box(r,"toe",0,.031,.199,3.315,.062,.032,ALLOY)
    for i in range(7):
        x = -1.413+i*.341
        box(r,"bin",x,.278,-.02,.339,.389,.286,DARK)
        for j in range(2):
            y = .186+j*.187
            panel(r,"drawer",x,y,.129,.312,.157,.052,.019,(TILE,ALLOY,NAVY)[(i+j)%3])
            box(r,"tag",x,y+.023,.157,.163,.047,.014,CREAM)
            pull(r,x,y-.031,.152,.106,.039)
    # Imadło na obrotnicy oraz dwuramienna lampka.
    drum(r,"base",1.237,.005,.083,.157,.168,ALLOY,16)
    box(r,"vise",1.218,.241,.021,.473,.187,.219,TILE,.019)
    for s in SIDES:
        box(r,"jaw",1.218+s*.151,.374,.019,.128,.16,.236,ALLOY)
        box(r,"teeth",1.218+s*.099,.436,.017,.048,.077,.253,STEEL)
    shaft(r,1.428,1.563,.247,.021,.054,STEEL)
    drum(r,"bar",1.536,.021,.117,.444,.016,INK,8)
    for y in (.105,.431):
        drum(r,"stop",1.536,.021,y,y+.036,.031,BRASS,8)
    for x in (-.697,.433):
        beam(r,"arm",(x,2.023,-.123),(x,2.168,.016),.036,.035,BRASS)
        beam(r,"arm",(x,2.168,.016),(x,2.101,.158),.036,.035,ALLOY)
        shaft(r,x-.037,x+.037,2.168,.016,.032,STEEL,8)
    panel(r,"shade",-.131,2.087,.164,1.465,.099,.122,.034,TILE)
    box(r,"light",-.131,2.042,.174,1.341,.026,.089,WHITE)


if __name__=="__main__":
    H.main()
