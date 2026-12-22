"""Lecznica Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_clinic.py -- [--only kz_clinic_bed]
"""
import sys
from math import cos, sin, tau, pi, sqrt
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, mark, fan,
    SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_clinic"
model = H.model
hall_export = H.export


def export(name,preview):
    record = hall_export(name,preview)
    # Oś Y Blendera biegnie przeciwnie do Z w glTF.
    lo,hi = record["bounds"][2]
    record["bounds"][2] = (-hi,-lo)
    if preview and name=="kz_clinic_bed":
        # Przymiarka po eksporcie, oba pliki GLB pozostają niezależne.
        bed = H.bpy.data.objects[name]
        patient = H.ba._port_root("patient_preview")
        clinic_patient(patient)
        H.ba._port_merge(patient,{})
        patient.parent = bed
        patient.location = H.ba._city_point((0,.55,0))
        scene = H.bpy.context.scene
        scene.render.filepath = str(H.PREVIEWS/"kz_clinic_bed_occupied.png")
        H.bpy.ops.render.render(write_still=True)
    return record


def lathe(r,x,y,z,profile,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(i*tau/n),y+h,z+a*sin(i*tau/n)) for i in range(n)]
         for h,a in profile],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def axle(r,x,u,y,z,a,m,n=10):
    rod(r,"axle",(x,y,z),(u,y,z),a,m,n)


def pad(r,x,y,z,w,h,d,m,slope=0):
    rings = []
    for t,b in ((0,.028),(.19,.006),(.64,0),(.86,.011),(1,.036)):
        a,c = w/2-b,d/2-b
        f = min(.046,a*.56,c*.56)
        rings.append([(x+u,y+t*h+slope*v,z+v) for u,v in
            ((-a+f,-c),(a-f,-c),(a,-c+f),(a,c-f),(a-f,c),(-a+f,c),(-a,c-f),(-a,-c+f))])
    loft(r,"upholstery",rings,m,face_mat=lambda k,i: DARK if k==0 else None)


def belt(r,z,y,w,b=.073,slope=0,sag=0):
    row = [(-w,.12),(-w,.028),(-w+.024,0),(w-.024,0),(w,.028),(w,.12)]
    if sag:
        row[3:3] = [(-w*.54,sag*.61),(0,sag),(w*.54,sag*.61)]
    loft(r,"webbing",[[(x+(t*x/w if abs(x)==w else 0),y-h+slope*d+(0 if abs(x)==w else t),z+d)
         for t,d in ((-.007,-b/2),(.007,-b/2),(.007,b/2),(-.007,b/2))]
         for x,h in row],RUST)
    y -= sag*.61
    slab(r,"buckle",w*.52,y+.002,z,.104,.021,b+.018,.01,BRASS)
    box(r,"tongue",w*.52,y+.024,z,.068,.011,b*.7,DARK)
    box(r,"catch",w*.54,y+.03,z,.014,.013,b*.76,STEEL)


def gear(r,x,y,z,a,n):
    path = [(y+a*b*cos(tau*(i+t)/n),z+a*b*sin(tau*(i+t)/n))
            for i in range(n) for t,b in ((0,.82),(.17,1),(.56,1),(.73,.82))]
    # Profil w płaszczyźnie ZY.
    prism(r,"ratchet",[(v,u) for u,v in path],"x",x-.018,x+.018,BRASS)
    axle(r,x-.029,x+.028,y,z,a*.57,DARK,10)
    axle(r,x-.035,x+.042,y,z,a*.29,STEEL,6)


@model((1,.68,.67),5000)
def clinic_table(r):
    slab(r,"plinth",0,0,0,.68,.069,1.04,.135,RUBBER)
    slab(r,"casting",0,.063,0,.653,.062,1.01,.124,TILE)
    lathe(r,0,.12,0,[(0,.272),(.042,.269),(.099,.192),(.307,.179),(.327,.2),
          (.366,.2),(.374,.135),(.518,.135),(.557,.217),(.588,.219)],DARK,16,
          {0:ALLOY,1:TILE,4:BRASS,6:STEEL,8:RUST})
    for i in range(5):
        drum(r,"bellows",0,0,.235+i*.038,.255+i*.038,.199,RUBBER,12)
    for s in SIDES:
        for t in SIDES:
            drum(r,"bolt",s*.206,t*.379,.118,.145,.028,BRASS,6)
        rod(r,"ram",(s*.116,.342,.038),(s*.232,.672,.311),.047,TILE,8)
        rod(r,"piston",(s*.224,.65,.29),(s*.247,.723,.356),.031,STEEL,8)
        wire(r,[(s*.172,.249,0),(s*.269,.214,-.085),(s*.284,.273,-.216),
                (s*.243,.553,-.352),(s*.192,.739,-.42)],.017,INK,6)
    axle(r,.17,.42,.134,.312,.034,ALLOY)
    beam(r,"lever",(.389,.139,.312),(.389,.078,.571),.048,.033,BRASS)
    chunk(r,"pedal",(.389,.09,.57),(.173,.046,.179),(14,0,0),RUBBER)
    for j in range(4):
        chunk(r,"tread",(.389,.128-.01*j,.524+.04*j),(.153,.012,.014),(14,0,0),STEEL)
    # Wskaźnik ciśnienia z układu hamulcowego.
    disc(r,0,.333,.161,.104,.094,TILE,14)
    disc(r,0,.333,.251,.093,.028,BRASS,16)
    disc(r,0,.333,.275,.078,.015,CREAM,16)
    for j in range(-3,4):
        a = j*.532
        strip(r,.065*sin(a),.333+.065*cos(a),.291,-.014*sin(a),-.014*cos(a),.008,NAVY)
    strip(r,0,.332,.297,.039,.037,.009,RUST)
    disc(r,0,.333,.289,.014,.017,INK,7)
    for s in SIDES:
        box(r,"guide",s*.114,.178,.249,.06,.112,.052,ALLOY)
        wire(r,[(s*.114,.226,.249),(s*.133,.289,.251),(s*.125,.342,.235),
                (s*.094,.348,.218)],.012,BRASS,6)
    slab(r,"cradle",0,.676,0,.582,.08,.712,.06,ALLOY)
    for z,d,h,k in ((-.681,.738,.804,-.19),(0,.596,.737,0),(.681,.738,.687,-.14)):
        for s in SIDES:
            u = s*.231
            beam(r,"runner",(u,h-.021+k*(-d/2),z-d/2),(u,h-.021+k*d/2,z+d/2),.069,.072,TILE)
        pad(r,0,h,z,.638,.146,d,FABRIC,k)
        for s in SIDES:
            pad(r,s*.278,h+.075,z,.097,.083,d-.096,RUBBER,k)
        for i in range(4):
            v = (i-1.5)*.11
            chunk(r,"welt",(0,h+.145+k*v,z+v),(.464,.011,.014),(0,0,0),WOOD)
    pad(r,0,.969,-.873,.438,.108,.263,NAVY,-.19)
    for s in SIDES:
        wire(r,[(s*.195,.882,-.948),(s*.195,.922,-1.03),(s*.195,.978,-1.03),
                (s*.163,1.017,-.956)],.018,BRASS,6)
        for z,y in ((-.306,.733),(.306,.729)):
            axle(r,0,s*.341,y,z,.055,ALLOY)
            gear(r,s*.329,y,z,.085,10)
    for s in SIDES:
        # Osłony otworów montażowych odzyskanego siedzenia.
        for z,y in ((-.682,.863),(.017,.798),(.57,.765)):
            box(r,"trim",s*.319,y,z,.014,.046,.16,ALLOY)
            for t in SIDES:
                axle(r,s*.321,s*.334,y,z+t*.06,.012,BRASS,6)
    belt(r,-.49,.928,.322,slope=-.19)
    belt(r,.785,.828,.322,slope=-.14)
    for z in (-.215,.153):
        axle(r,.235,.455,.706,z,.031,STEEL)
        drum(r,"socket",.452,z,.678,.866,.043,BRASS,8)
    slab(r,"arm",.452,.851,-.033,.183,.034,.641,.028,ALLOY)
    pad(r,.452,.88,-.033,.196,.073,.624,NAVY)
    for j in range(3):
        box(r,"inset",.548,.912,.056+j*.046,.009,.023,.023,GREEN if j==0 else STEEL)
    wire(r,[(-.22,.713,.212),(-.438,.71,.212),(-.45,.762,.212),(-.45,.996,.212)],.025,STEEL,8)
    slab(r,"tray",-.448,.987,.178,.204,.023,.481,.024,STEEL)
    for s in SIDES:
        box(r,"rail",-.448+s*.095,1.019,.178,.013,.046,.436,ALLOY)
        box(r,"rim",-.448,1.018,.178+s*.23,.165,.041,.016,ALLOY)
    for j in range(3):
        x = -.498+j*.047
        disc(r,x,1.021,.096,.014,.198-.019*j,(BRASS,TILE,RUBBER)[j],7)
        rod(r,"probe",(x,1.021,.109),(x+.012,1.017,-.017),.008,ALLOY,6,.003)
        disc(r,x,1.022,.259-j*.019,.017,.021,CREAM,7)



def cabinet_base(r,x,w,d,h):
    slab(r,"skirt",x,0,0,w,.078,d,.031,DARK)
    box(r,"case",x,h/2+.033,-.027,w-.019,h-.069,d-.07,TILE)
    for i in range(3):
        y = .084+(h-.093)*(i+.5)/3
        z = d/2-.048
        panel(r,"drawer",x,y,z,w-.058,(h-.127)/3,.06,.021,WOOD if i!=2 else NAVY)
        box(r,"label",x,y+.043,z+.033,w*.28,.046,.017,BRASS)
        box(r,"slip",x,y+.043,z+.045,w*.21,.028,.011,PAPER)
        wire(r,[(x+u*w,y-.036,z+v) for u,v in
             ((-.19,.021),(-.19,.079),(.19,.079),(.19,.021))],.012,STEEL,5)


def joint(r,x,y,z,a,m):
    disc(r,x,y,z-a*.79,a,1.66*a,RUBBER,10)
    disc(r,x,y,z+a*.78,.73*a,.23*a,m,10)
    disc(r,x,y,z+a*.97,.32*a,.21*a,STEEL,6)


def prosthesis(r,x,j):
    z = -.116
    y = 2.19
    scale = (.99,.69,1.03,.96,1.21,1.26)[j]
    m = (BRASS,CREAM,BRASS,RUST,CREAM,ALLOY)[j]
    shell = (TILE,NAVY,NAVY,ALLOY,TILE,RUST)[j]
    def p(u,v,d=0):
        return x+scale*u,y-scale*v,z+scale*d
    wire(r,[(x,2.346,-.344),(x,2.346,-.107),(x,2.366,-.06)],.019,STEEL,6)
    wire(r,[(x-.065,y,z),(x-.043,2.307,z),(x,2.345,z),(x+.043,2.307,z),(x+.065,y,z)],.013,BRASS)
    bend = (.046,-.057,.06,-.034,.019,-.02)[j]
    end = (-.022,.052,-.059,.063,-.041,.033)[j]
    rod(r,"cuff",p(0,0),p(0,.098),.117*scale,shell,10,.095*scale)
    rod(r,"rim",p(0,-.013),p(0,.029),.121*scale,m,10)
    rod(r,"humerus",p(0,.074),p(bend,.358),.082*scale,DARK,8,.048*scale)
    for s in SIDES:
        rod(r,"tendon",p(.077*s,.064),p(bend+s*.056,.36),.018*scale,m,6)
    joint(r,*p(bend,.355),scale*.089,m)
    if j in (3,5):
        for s in SIDES:
            rod(r,"pipe",p(bend+s*.061,.385),p(end+s*.043,.697),.029*scale,STEEL,7)
            rod(r,"collar",p(bend+s*.06,.407),p(bend+s*.046,.484),.037*scale,RUST,7)
        wire(r,[p(bend,.391),p(.012,.491,.054),p(-.036,.62,.042),p(end,.702)],.016,INK)
    else:
        rod(r,"forearm",p(bend,.421),p(end,.686),scale*.101,shell,9,.049*scale)
        rod(r,"trim",p(bend,.423),p(bend+(end-bend)*.17,.469),scale*.105,m,9,.094*scale)
        for s in SIDES:
            beam(r,"inlay",p(bend+s*.038,.456,.077),p(end+s*.021,.663,.048),
                 scale*.022,scale*.021,m,(0,0,1))
    rod(r,"bearing",p(end,.658),p(end,.713),.072*scale,m,10)
    if j==0:
        joint(r,*p(end,.741),.074,STEEL)
        for s in SIDES:
            prism(r,"jaw",[(x+end+s*u,y-v) for u,v in ((.013,.718),(.078,.708),(.177,.819),
                  (.151,.949),(.076,1.015),(.09,.864))],"z",z-.042,z+.038,BRASS)
            beam(r,"grip",p(end+s*.104,.867,.04),p(end+s*.083,1.008,.04),.026,.028,DARK)
    elif j<4:
        panel(r,"palm",*p(end,.777),.166*scale,.155*scale,.093*scale,.034*scale,shell)
        disc(r,*p(end,.772,.042),.047*scale,.016,m,8)
        for i in range(4):
            u = end+(i-1.5)*.041
            tip = (.954,.995,.98,.939)[i]
            rod(r,"digit",p(u,.831),p(u,.914),.019*scale,m,6)
            rod(r,"tip",p(u,.907),p(u+.012*(i-2),tip,-.024),.017*scale,STEEL,5,.013*scale)
        wire(r,[p(end-.055,.75),p(end-.135,.807,.014),p(end-.126,.887,.031)],.022*scale,m,6)
    else:
        joint(r,*p(end,.727),.061,BRASS)
        a,b,c = p(end,.808,.059)
        form(r,"foot",a,c,[(b-.04,.104,.192,0),(b+.018,.099,.176,0),
             (b+.067,.07,.092,-.069)],shell,10)
        form(r,"sole",a,c,[(b-.071,.107,.194,0),(b-.034,.108,.195,0)],RUBBER,10)
        for i in range(4):
            box(r,"toe",a+(i-1.5)*.04,b-.006,c+.158,.034,.057,.063,m)


def bench_tools(r):
    # Imadło ze śrubą i przetyczką.
    lathe(r,-1.099,.837,.172,[(0,.158),(.042,.151),(.082,.087),(.124,.087)],ALLOY,10,{1:BRASS})
    box(r,"slide",-1.098,.962,.172,.36,.078,.152,NAVY)
    for s in SIDES:
        x = -1.099+s*.086
        panel(r,"jaw",x,1.017,.172,.099,.174,.196,.023,TILE)
        box(r,"bite",x-s*.047,1.079,.172,.026,.057,.209,STEEL)
    axle(r,-1.32,-.82,.953,.172,.025,STEEL)
    axle(r,-.852,-.796,.953,.172,.047,BRASS)
    drum(r,"tommy",-.815,.172,.849,1.131,.013,ALLOY,6)
    for y in (.844,1.119):
        drum(r,"stop",-.815,.172,y,y+.031,.022,BRASS,7)
    # Pudełko oczodołów z wyjmowanymi obiektywami.
    slab(r,"bin",-.49,.837,.125,.451,.038,.303,.019,WOOD)
    for s in SIDES:
        box(r,"wall",-.49+s*.218,.909,.125,.017,.127,.292,TILE)
        box(r,"lip",-.49,.891,.125+s*.145,.427,.094,.016,BRASS)
    for i in range(3):
        x = -.622+i*.13
        lathe(r,x,.872,.115,[(0,.048),(.058,.063),(.103,.058),(.136,.032)],CREAM,9,{1:ALLOY})
        for d,a,m in ((.123,.041,BRASS),(.147,.033,INK),(.159,.019,GREEN if i==1 else STEEL)):
            disc(r,x,.962,d,a,.028,m,8)
    slab(r,"mat",.214,.838,.127,.713,.015,.443,.028,NAVY)
    pad(r,.185,.852,.109,.185,.071,.193,ALLOY)
    drum(r,"hub",.185,.104,.915,.942,.049,BRASS,8)
    for i in range(4):
        x = .115+i*.049
        disc(r,x,.874,.206,.021,.065,STEEL,6)
        rod(r,"tip",(x+.006,.872,.284),(x+.013*i,.872,.33),.018,BRASS,6)
    for i in range(6):
        x,z = .37+.058*(i%3),.074+.089*(i//3)
        drum(r,"screw",x,z,.852,.871,.021,STEEL,6)
        box(r,"slot",x,.873,z,.025,.007,.006,INK)
    wire(r,[(.107,.883,.097),(.057,.869,.11),(.008,.864,.21),(-.041,.864,.223)],.011,BRASS)
    # Szkło w pierścieniu na pantografie.
    drum(r,"clamp",.73,.239,.838,1.03,.047,DARK,8)
    for a,b in (((.73,.976),(.913,1.41)),((.913,1.41),(.491,1.149))):
        for s in SIDES:
            strip(r,a[0],a[1],.239+s*.033,b[0]-a[0],b[1]-a[1],.032,STEEL,.019)
        joint(r,*a,.239,.053,BRASS)
    wire(r,[(.329+.164*cos(i*pi/10),1.119+.149*sin(i*pi/10),.239+.046*sin(i*pi/10))
            for i in range(21)],.024,BRASS,6)
    wire(r,[(.329+.145*cos(i*pi/10),1.119+.132*sin(i*pi/10),.239+.041*sin(i*pi/10))
            for i in range(11,20)],.014,AMBER,5)
    box(r,"iron_rest",1.149,.869,.132,.344,.064,.31,ALLOY)
    for x in (1.055,1.235):
        box(r,"fork",x,.918,.14,.026,.061,.072,BRASS)
    axle(r,1.044,1.288,.981,.14,.042,RUBBER)
    axle(r,.929,1.065,.981,.14,.022,STEEL)
    rod(r,"tip",(.934,.981,.14),(.87,.968,.14),.02,BRASS,6,.004)
    wire(r,[(1.28,.981,.14),(1.344,.964,.138),(1.364,.871,-.01),
            (1.266,.858,-.148),(1.22,.963,-.34)],.012,INK)


@model((.26,.27,1),8000)
def clinic_limbs(r):
    for s in SIDES:
        cabinet_base(r,s*1.022,.626,.652,.77)
        box(r,"stile",s*1.352,1.603,-.334,.096,1.68,.132,ALLOY)
    box(r,"rail",0,.543,-.287,1.518,.149,.076,WOOD)
    slab(r,"bench",0,.76,0,2.8,.08,.8,.046,WOOD)
    box(r,"edge",0,.793,.396,2.709,.033,.014,BRASS)
    box(r,"pegboard",0,1.598,-.366,2.657,1.552,.068,FABRIC)
    box(r,"crown",0,2.404,-.341,2.707,.092,.116,TILE)
    for i in range(25):
        for j in range(13):
            mark(r,(i-12)*.104,.963+j*.112,-.328,.022,.023,INK)
    for j,x in enumerate((-1.085,-.676,-.287,.171,.654,1.107)):
        prosthesis(r,x,j)
    bench_tools(r)


def wheel(r,x,z,a,top,brake=True):
    s = 1 if x>=0 else -1
    axle(r,x-.034,x+.034,a,z,a,RUBBER,12)
    axle(r,x-.039,x+.039,a,z,a*.71,ALLOY,10)
    axle(r,x-.067,x+.067,a,z,a*.29,BRASS,6)
    for t in SIDES:
        box(r,"fork",x+t*.049,a*1.54,z,.017,a*1.28,a*.72,STEEL)
    drum(r,"kingpin",x,z,2.1*a,top,.038,DARK,8)
    box(r,"yoke",x,2.17*a,z,.116,.032,.066,ALLOY)
    if brake:
        beam(r,"brake",(x+s*.051,a*1.51,z),(x+s*.051,a*1.94,z+a*1.29),.032,.023,BRASS)
        box(r,"lock",x+s*.057,a*1.96,z+a*1.24,.069,.021,.047,TILE)


def bowl(r,x,y,z,a):
    lathe(r,x,y,z,[(a*h,a*b) for h,b in ((0,.58),(.14,.74),(.48,.941),(.53,1),
          (.6,1),(.6,.919),(.484,.89),(.18,.667),(.084,.522))],CREAM,12,{3:TILE,4:NAVY})


def clipboard(r,x,y,z):
    panel(r,"board",x,y,z,.265,.321,.023,.019,WOOD)
    box(r,"chart",x,y,z+.016,.229,.284,.012,PAPER)
    panel(r,"clip",x,y+.129,z+.029,.127,.053,.024,.009,ALLOY)
    disc(r,x,y+.139,z+.039,.012,.011,BRASS,6)
    for j in range(6):
        w = (.108,.171,.124,.152,.093,.132)[j]
        box(r,"dash",x-.085+w/2,y+.065-.031*j,z+.024,w,.009,.007,NAVY if j else TILE)


@model((.97,.56,.81),4500)
def clinic_bed(r):
    for s in SIDES:
        x = s*.464
        disc(r,x,.376,-.995,.03,1.99,ALLOY)
        for t in SIDES:
            wheel(r,x,t*.867,.075,.366)
            disc(r,x,.377,t*.787,.046,t*.171,TILE,8)
        for z in (-.726,-.452,.473,.79):
            axle(r,x,s*.367,.378,z,.021,BRASS,6)
        for i in range(2):
            wire(r,[(x,.381,-.852+i*.284),(x,.602,-.852+i*.284),
                    (x,.641,-.802+i*.284),(x,.641,-.603+i*.284),
                    (x,.381,-.603+i*.284)],.018,STEEL)
    for s in SIDES:
        z = s*.989
        h = .756-.075*s
        wire(r,[(-.466,.336,z),(-.466,h-.079,z),(-.398,h,z),(.398,h,z),
                (.466,h-.079,z),(.466,.336,z)],.032,TILE,8)
        axle(r,-.462,.462,.383,z,.031,STEEL)
        for i in range(-2,3):
            drum(r,"spindle",i*.17,z,.388,h,.015,ALLOY,6)
        axle(r,-.303,.303,h,z,.039,WOOD)
    for z in (-.708,-.236,.236,.708):
        slab(r,"seat",0,.353,z,.892,.053,.463,.031,NAVY)
    slab(r,"mattress",0,.401,-.025,.84,.149,1.85,.052,CREAM)
    slab(r,"tape",0,.436,-.025,.849,.023,1.86,.054,FABRIC)
    pad(r,-.018,.548,-.754,.595,.092,.35,PAPER)
    # Wałek leży za stopami, przy dolnej poręczy.
    axle(r,-.386,.377,.607,.911,.061,FABRIC,12)
    for s in SIDES:
        x = s*.247
        axle(r,x-.021,x+.021,.607,.911,.066,RUST)
        wire(r,[(s*(.387 if s<0 else .378),.607+(.049-i*.002)*cos(i*.69),
                .911+(.049-i*.002)*sin(i*.69)) for i in range(17)],.006,CREAM,4)
    clipboard(r,.112,.516,1.016)
    for x in (.035,.186):
        wire(r,[(x,.633,1.028),(x,.718,1.024),(x,.733,.976),(x,.668,.951)],.009,BRASS)
    # Stojak i przewód z zaciskiem przypiętym do poręczy.
    x,z = -.48,-.927
    drum(r,"pole",x,z,.34,1.927,.019,STEEL,8)
    for y in (.402,.786,1.276,1.898):
        drum(r,"lock",x,z,y-.044,y+.044,.034,BRASS,8)
    wire(r,[(x-.051,1.913,z),(-.268,1.913,z),(-.238,1.947,z)],.015,ALLOY)
    wire(r,[(-.351,1.769,z),(-.298,1.919,z),(-.243,1.769,z)],.01,RUST)
    lathe(r,-.298,1.48,z,[(0,.023),(.056,.026),(.094,.071),(.261,.071),
          (.276,.077),(.301,.068)],CREAM,10,{0:BRASS,2:TILE,3:ALLOY})
    for j in range(4):
        box(r,"dose",-.299,1.607+j*.031,z+.066,.038-.015*(j%2),.009,.013,PAPER)
    wire(r,[(-.298,1.489,z),(-.305,1.334,-.89),(-.432,1.107,-.763),(-.499,.812,-.598),
            (-.522,.564,-.464),(-.519,.518,-.348),(-.466,.632,-.322)],.009,CREAM)
    box(r,"pinch",-.467,.631,-.324,.063,.078,.052,BRASS)
    bowl(r,-.197,0,.445,.187)
    for s in SIDES:
        x,z = .207+s*.077,.545+s*.04
        form(r,"sole",x,z,[(0,.076,.157,.052),(.031,.076,.157,.052)],RUBBER,10)
        form(r,"shoe",x,z,[(.023,.073,.15,.052),(.076,.073,.145,.05),
             (.129,.068,.084,-.009),(.194,.068,.075,-.02)],RUST,10)
        drum(r,"opening",x,z-.023,.19,.201,.054,INK,9)
        for j in range(3):
            axle(r,x-.045,x+.045,.091+j*.017,z+.137-j*.034,.007,CREAM,5)


def sleeping_face(r):
    # Lokalna oś v wskazuje kierunek spojrzenia, u biegnie od ucha do ucha.
    def p(u,v,z):
        return (.026+.54*u+.842*v,.213-.842*u+.54*v,z)
    rows = [(-.921,.048,.067),(-.894,.091,.102),(-.842,.108,.122),
            (-.779,.109,.115),(-.741,.097,.107),(-.704,.084,.111),
            (-.672,.069,.094),(-.646,.046,.083),(-.633,.023,.052)]
    loft(r,"face",[[p(a*cos(i*pi/8),b*sin(i*pi/8),z) for i in range(16)]
         for z,a,b in rows],WOOD,face_mat=lambda k,i: INK if i>=9 and k<6 or k<2 else None)
    for i,(z,a,b) in enumerate(((-.904,.092,.109),(-.876,.111,.126),(-.846,.117,.132),(-.816,.116,.128))):
        loft(r,"gauze",[[p(a*cos(t),b*sin(t),z+d+.012*sin(t+i*.56))
             for t in (tau*j/14 for j in range(14))] for d in (-.019,.019)],CREAM if i%2 else PAPER)
    for s in SIDES:
        wire(r,[p(s*u,v,z) for u,v,z in ((.013,.111,-.766),(.037,.106,-.76),
             (.061,.092,-.765),(.078,.073,-.773))],.005,INK,5)
        wire(r,[p(s*u,v,z) for u,v,z in ((.019,.115,-.784),(.047,.108,-.789),
             (.075,.083,-.785))],.006,RUST,4)
        rod(r,"ear",p(s*.101,.002,-.774),p(s*.097,.019,-.719),.023,WOOD,8,.014)
    rod(r,"nose",p(0,.098,-.77),p(0,.139,-.722),.012,WOOD,6,.019)
    wire(r,[p(-.036,.094,-.691),p(0,.108,-.69),p(.035,.095,-.692)],.004,RUST)
    rod(r,"neck",(.003,.166,-.693),(-.048,.151,-.535),.078,WOOD,9,.103)


@model((.91,1.31,.41),2500)
def clinic_patient(r):
    sleeping_face(r)
    rows = [(-.615,.179,.221,-.04),(-.566,.268,.268,-.048),(-.493,.35,.29,-.048),
            (-.386,.381,.308,-.036),(-.279,.394,.32,-.021),(-.199,.391,.303,-.02),
            (-.074,.379,.219,-.03),(.023,.386,.261,-.021),(.113,.391,.263,-.015),
            (.185,.387,.229,-.019),(.354,.357,.236,.009),(.428,.362,.28,.037),
            (.492,.35,.266,.033),(.549,.342,.203,.016),(.683,.324,.144,-.015),
            (.761,.312,.192,-.032),(.797,.29,.183,-.029),(.824,.244,.092,-.04)]
    rings = []
    for j,(z,w,h,c) in enumerate(rows):
        line = []
        for i,k in enumerate((.015,.181,.338,.49,.707,.838,.963,1,.977,.946,.854,.69,.478,.314,.11,.015)):
            u = i/7.5-1
            v = k*h+.013*sin(j*2.7+i*2.1)*sin(i*pi/15)
            if j>=9:
                v += (.035 if j<14 else .059)*cos(u*7-2.85)*sin(i*pi/15)
            line.append((c+u*w,max(0,v),z+.009*sin(3*i+j)))
        rings.append(line+[(c,0,z)])
    def quilt(j,i):
        if j in (0,1,13) or i in (0,14):
            return TILE
        if (j in (7,8) and 3<=i<=5) or (j in (10,11) and 9<=i<=11):
            return WOOD
        if j in (2,12) or (j==14 and i<8):
            return CREAM
        return FABRIC
    loft(r,"quilt",rings,FABRIC,face_mat=quilt)
    for j,i in ((7,3),(9,3),(10,9),(12,9)):
        for t in range(3):
            x,y,z = rings[j][i+t]
            wire(r,[(x,y-.003,z-.015),(x,y+.008,z),(x,y-.004,z+.015)],.004,CREAM,4)
    rod(r,"sleeve",(.199,.218,-.491),(.324,.154,-.194),.112,NAVY,10,.08)
    rod(r,"cuff",(.315,.17,-.223),(.335,.16,-.179),.09,CREAM,10)
    a,b = (.325,.164,-.167),(.093,.346,-.213)
    rod(r,"forearm",a,b,.081,ALLOY,10,.047)
    drum(r,"elbow",.325,-.167,.106,.236,.072,DARK,10)
    drum(r,"pin",.325,-.167,.228,.247,.043,BRASS,8)
    for s in SIDES:
        rod(r,"rail",(.326,.218,-.167+s*.051),(.096,.381,-.214+s*.028),.013,STEEL,6)
    rod(r,"wrist",(.122,.325,-.209),(.072,.355,-.217),.055,BRASS,9)
    pad(r,.017,.317,-.216,.143,.081,.139,ALLOY)
    drum(r,"socket",.028,-.221,.394,.408,.026,INK,8)
    drum(r,"status",.028,-.221,.404,.418,.014,GREEN,8)
    for j in range(4):
        z = -.268+.033*j
        axle(r,-.089,-.033,.354,z,.016,STEEL,6)
        rod(r,"digit",(-.083,.354,z),(-.117-.022*sin(j),.316,z+.006*j),.015,ALLOY,6,.012)
    wire(r,[(.048,.36,-.265),(.012,.35,-.321),(-.04,.33,-.33)],.018,STEEL,6)


@model((-.29,-.61,1),4000)
def clinic_lamp(r):
    x,z = -.75,-.55
    lathe(r,x,1.121,z,[(0,.089),(.072,.11),(.112,.073),(.303,.073),
          (.356,.137),(.409,.199),(.479,.199)],ALLOY,16,{0:BRASS,2:STEEL,4:TILE,5:DARK})
    for j in range(6):
        a = j*pi/3
        drum(r,"nut",x+.158*cos(a),z+.158*sin(a),1.481,1.543,.019,BRASS,6)
    for s in SIDES:
        beam(r,"arm",(x,1.184+s*.048,z),(.729,1.023+s*.048,z),.083,.054,TILE)
        beam(r,"link",(.729,1.023+s*.048,z),(.35,.598+s*.048,.15),.066,.049,STEEL)
    wire(r,[(x,1.237,z)]+[(-.715+i*.028,1.18-i*.003+.11*cos(i*pi/4),
         z+.11*sin(i*pi/4)) for i in range(49)]+[(.713,1.028,z)],.013,INK,5)
    lathe(r,.729,.897,z,[(0,.069),(.039,.108),(.228,.108),(.257,.077)],TILE,12,{0:BRASS,2:ALLOY})
    wire(r,[(.738,.917,z),(.726,.787,-.408),(.612,.597,-.305),
            (.419,.484,-.152),(.357,.438,.113)],.018,RUST,6)
    lathe(r,.35,.177,.15,[(0,.585),(.045,.6),(.094,.596),(.132,.532),
          (.209,.307),(.239,.139),(.279,.129),(.335,.075),(.48,.075),(.505,.107)],
          TILE,24,{0:BRASS,1:ALLOY,4:STEEL,5:DARK,7:STEEL,8:BRASS})
    for i in range(7):
        a = tau*i/6
        u,v = (.35,.15) if i==6 else (.35+.359*cos(a),.15+.359*sin(a))
        lathe(r,u,.082,v,[(0,.071),(.024,.124),(.039,.143),(.016,.145),
              (.016,.161),(.062,.171),(.119,.15)],ALLOY,14,
              {0:STEEL,1:CREAM,2:DARK,3:BRASS,5:INK})
        drum(r,"lens",u,v,.068,.102,.107,AMBER if i in (0,4) else "mat_neon_white",14,.123)
        drum(r,"bulb",u,v,.052,.079,.05,AMBER if i in (0,4) else "mat_neon_white",10,.065)
    for s in SIDES:
        wire(r,[(.35+s*.484,.234,.343),(.35+s*.513,.096,.343),
                (.35+s*.474,.029,.343),(.35+s*.389,.029,.435),
                (.35+s*.351,.029,.566),(.35+s*.351,.194,.566)],.022,STEEL,7)
        rod(r,"grip",(.35+s*.466,.029,.35),(.35+s*.362,.029,.549),.029,RUBBER,8)
    for j in range(8):
        a = j*pi/4
        drum(r,"rivet",.35+.551*cos(a),.15+.551*sin(a),.151,.196,.016,BRASS,6)


@model((.35,.16,1),2500)
def clinic_curtain(r):
    for s in SIDES:
        x = s*1.088
        slab(r,"foot",x,0,0,.124,.063,.24,.027,DARK)
        slab(r,"ballast",x,.056,0,.111,.067,.219,.027,TILE)
        drum(r,"socket",x,0,.111,.247,.043,BRASS,8)
        drum(r,"upright",x,0,.231,2.273,.024,STEEL,6)
        for h in (.731,2.231):
            drum(r,"collar",x,0,h,h+.069,.039,TILE,6)
        for t in SIDES:
            rod(r,"stay",(x,.313,0),(x,.117,t*.089),.011,ALLOY,4)
    axle(r,-1.15,1.15,2.257,0,.024,BRASS)
    rows = []
    for j,y in enumerate((.266,.331,.422,.622,.79,.854,1.113,1.792,2.046,2.111)):
        row = []
        for i in range(37):
            t = i/36
            k = max(0,(t-.68)/.32)**2
            u = -1.02+2.04*t+.012*sin(i*1.7+j*.85)
            v = y+.014*sin(i*1.34+.42*j)
            u -= (.269,.232,.194,.09,0,0,.055,.03,0,0)[j]*k
            v += k*(.454,.419,.377,.241,.15,.12,.065,.01,0,0)[j]
            d = (.067+.016*cos(j*.61+i*.72))*cos(i*pi/2+.34*sin(j*.7+i*.051))
            row.append((u,v,d))
        rows.append(row+[(u,v,d-.014) for u,v,d in row[::-1]])
    def textile(j,i):
        k = min(i,72-i)
        if j in (0,8) or k in (0,35):
            return NAVY
        if k in (10,24) or j==1:
            return WOOD
        if j in (4,5) and 5<=k<9:
            return CREAM
        return FABRIC if k<10 else CREAM if k<24 else TILE
    loft(r,"screen",rows,FABRIC,face_mat=textile)
    for i in range(0,37,4):
        x,y,z = rows[-1][i]
        wire(r,[(x,2.202,.054),(x,2.275,.035),(x,2.291,-.015),
                (x,2.243,-.034),(x,2.201,.054)],.01,STEEL,3)
        box(r,"clip",x,2.145,.052,.047,.143,.078,BRASS)
    for j in (4,6):
        for i in range(5,10):
            x,y,z = rows[j][i]
            box(r,"stitch",x,y,z-.007,.008,.057,.032,RUST)
    wire(r,[(1.087,.768,0),(1.019,.872,.092),(.946,.838,.081),
            (.781,.727,.07),(.741,.714,.036),(.773,.715,-.034),
            (.99,.867,-.086),(1.087,.768,0)],.016,BRASS)
    wire(r,[(1.087,.769,0),(1.037,.696,.065),(1.054,.565,.064)],.013,RUST)
    drum(r,"tassel",1.054,.064,.466,.574,.041,WOOD,7,.018)


def roll(r,x,y,z,a,d):
    disc(r,x,y,z,a,d,PAPER,10)
    disc(r,x,y,z+d-.005,a*.69,.011,CREAM,9)
    disc(r,x,y,z+d+.003,a*.31,.009,RUST,7)


def carton(r,x,y,z,w,h,d,m):
    box(r,"carton",x,y+h/2,z,w,h,d,m)
    box(r,"tape",x,y+h,z,w*.17,.01,d+.01,CREAM)
    box(r,"seal",x,y+h*.81,z+d/2,w*.17,h*.39,.011,CREAM)
    box(r,"label",x-w*.249,y+h*.373,z+d/2,w*.351,h*.284,.01,PAPER)


def vial(r,x,y,z,h,a,m,lid):
    lathe(r,x,y,z,[(h*u,a*v) for u,v in ((0,.91),(.06,1),(.235,1),(.569,1),
          (.698,1),(.784,.52),(.865,.52),(.872,.653),(1,.653))],m,8,{2:PAPER,7:lid},lid)
    box(r,"stripe",x,y+h*.394,z+a,a*.94,.016,.009,lid)


@model((-.56,.237,1),6000)
def clinic_cabinet(r):
    for y in (0,1.707):
        slab(r,"rim",0,y,-.066,1.5,.094,.348,.034,TILE)
        box(r,"bead",0,y+.035,.109,1.431,.017,.015,BRASS)
    box(r,"back",0,.901,-.218,1.431,1.649,.043,FABRIC)
    for x in (-.699,0,.699):
        box(r,"jamb",x,.899,-.062,.07,1.642,.298,TILE)
    for i in range(4):
        box(r,"shelf",0,.408+i*.32,-.071,1.381,.033,.279,WOOD)
    for s in SIDES:
        z = .109 if s<0 else .19
        box(r,"hinge",s*.661,.901,.102,.056,1.621,.051,NAVY)
        box(r,"edge",s*.048,.901,z,.05,1.61,.045,TILE)
        for h in (.127,.751,1.671):
            beam(r,"sash",(s*.659,h,.103),(s*.047,h,z),.045,.061,TILE)
        for h in (.244,1.556):
            drum(r,"pin",s*.691,.121,h-.083,h+.083,.023,BRASS,8)
        wire(r,[(s*.048,.892,z),(s*.048,.892,z+.046),
                (s*.048,1.106,z+.046),(s*.048,1.106,z)],.013,BRASS)
    for i in range(4):
        carton(r,-.563+.139*i,.094,-.067,.129,.19+.022*(i%3),.207,(WOOD,NAVY,CREAM,TILE)[i])
    for i in range(3):
        carton(r,.184+.158*i,.094,-.061,.144,.241-.018*i,.172,(TILE,WOOD,ALLOY)[i])
    for i in range(4):
        for j in range(2 if i!=3 else 1):
            roll(r,-.547+i*.134,.49+j*.13,-.126,.065,.177)
    for i in range(3):
        lathe(r,.177+.182*i,.424,-.052,[(0,.076),(.026,.085),(.195,.085),
              (.212,.09),(.229,.09)],CREAM,9,{0:STEEL,1:(TILE,NAVY,RUST)[i],3:BRASS},BRASS)
    for j in range(2):
        for i in range(4):
            vial(r,-.548+i*.138,.744+j*.32,-.041,.194+.029*((2*i+j)%3),.061,
                 (TILE,RUST,NAVY)[(i+j)%3],(BRASS,DARK,ALLOY)[(i+2*j)%3])
    for i in range(3):
        vial(r,.155+i*.193,1.384,-.061,.278-.02*i,.079,(RUST,CREAM,TILE)[i],NAVY)
    for j in range(2):
        carton(r,.237,1.064+.106*j,-.047,.261,.102,.162,WOOD if j else NAVY)
    for x in (.47,.588):
        roll(r,x,1.116,-.143,.052,.168)
    box(r,"rack",.349,.811,-.057,.469,.136,.112,NAVY)
    for i in range(5):
        x = .163+.092*i
        drum(r,"barrel",x,-.054,.871,.962,.021,CREAM,7)
        drum(r,"plunger",x,-.054,.956,1.002,.01,ALLOY,6)
        box(r,"stop",x,.961,-.054,.064,.012,.029,STEEL)
        box(r,"push",x,1.002,-.054,.044,.014,.029,BRASS)
    # Osobna skrytka w lewym skrzydle.
    for i in range(3):
        vial(r,-.533+i*.183,1.384,-.074,.211,.075,NAVY,BRASS)
    for i in range(6):
        box(r,"grille",-.571+i*.087,1.538,.065,.013,.323,.016,ALLOY)
    box(r,"hasp",-.283,1.508,.102,.158,.039,.059,STEEL)
    wire(r,[(-.314,1.47,.128),(-.314,1.541,.128),(-.287,1.553,.128),
            (-.251,1.536,.128),(-.251,1.47,.128)],.011,ALLOY,6)
    panel(r,"lock",-.282,1.456,.127,.106,.091,.052,.014,BRASS)
    disc(r,-.282,1.462,.151,.013,.01,INK,6)
    carton(r,.433,1.8,-.048,.397,.256,.256,WOOD)
    carton(r,.049,1.8,-.073,.302,.187,.241,RUST)
    slab(r,"base",-.401,1.798,-.043,.324,.033,.228,.029,DARK)
    panel(r,"motor",-.401,1.977,-.05,.34,.346,.182,.056,NAVY)
    fan(r,-.401,1.977,.052,.15,6)
    for i in range(-2,3):
        w = .143
        axle(r,-.401-w,-.401+w,1.977+.054*i,.104,.006,STEEL,5)
    for s in SIDES:
        box(r,"guard",-.401+s*.139,1.977,.065,.025,.253,.099,ALLOY)


def bone(r,a,b,w,m=CREAM):
    x,y = a
    u,v = b
    d = sqrt((u-x)**2+(v-y)**2)
    prism(r,"bone",[(x+(u-x)*t+(v-y)*k*w/d,y+(v-y)*t-(u-x)*k*w/d)
          for t,k in ((0,-.8),(0,.8),(.11,1),(.3,.56),(.71,.54),(.91,1),
                      (1,.84),(1,-.84),(.91,-1),(.72,-.56),(.31,-.56),(.09,-1))],
          "z",.077,.091,m)


@model((.16,.11,1),3000)
def clinic_xray(r):
    panel(r,"sheet",0,.475,.031,2,.95,.062,.047,ALLOY)
    panel(r,"diffuser",0,.475,.062,1.918,.876,.021,.027,PAPER)
    for i in range(3):
        x = (i-1)*.612
        box(r,"film",x,.473,.075,.566,.758,.013,DARK)
        for s in SIDES:
            box(r,"clip",x+s*.186,.852,.092,.073,.073,.036,STEEL)
            disc(r,x+s*.186,.853,.108,.013,.012,BRASS,6)
        for j in range(3):
            box(r,"index",x-.249+.029*j,.129,.084,.013,.021+.013*j,.011,ALLOY)
    for s in SIDES:
        for t in SIDES:
            disc(r,s*.947,.475+t*.421,.062,.013,.022,BRASS,6)
    for x in (-.645,-.578):
        bone(r,(x,.135),(x+.013,.302),.031)
    for j in range(4):
        x = -.69+.068*j
        u = (j-1.6)*.026
        bone(r,(-.616+.036*(j-1),.333),(x,.496),.023)
        h = (.246,.302,.271,.199)[j]
        for t,b in ((0,.427),(.486,.748),(.803,1)):
            bone(r,(x+t*u,.514+t*h),(x+b*u,.514+b*h),.021)
    bone(r,(-.674,.34),(-.785,.416),.028)
    bone(r,(-.791,.428),(-.844,.534),.023)
    bone(r,(-.845,.549),(-.861,.608),.019)
    panel(r,"implant",-.61,.318,.096,.139,.064,.019,.016,BRASS)
    for j in range(3):
        disc(r,-.651+j*.041,.318,.101,.012,.012,INK,6)
    strip(r,-.599,.337,.094,.038,.16,.021,BRASS)
    bone(r,(-.042,.813),(.019,.509),.084)
    bone(r,(.014,.413),(-.056,.139),.072)
    bone(r,(.119,.387),(.05,.157),.026)
    for s in SIDES:
        disc(r,.011+s*.065,.526,.078,.062,.019,CREAM,10)
    panel(r,"plate",.02,.428,.088,.222,.056,.021,.018,CREAM)
    strip(r,-.081,.421,.102,-.043,-.19,.042,ALLOY)
    for j in range(3):
        strip(r,-.108-j*.012,.394-.051*j,.107,.166-.016*j,-.022,.013,BRASS)
        disc(r,-.087-j*.012,.391-.051*j,.108,.014,.012,STEEL,6)
    for j in range(12):
        box(r,"vertebra",.609+.008*sin(j*.53),.165+.055*j,.085,.075,.047,.015,ALLOY)
    for s in SIDES:
        bone(r,(.622+s*.028,.699),(.61+s*.218,.759),.023)
        for j in range(7):
            h = .645-.06*j
            w = .186+.037*sin(j*.65)
            wire(r,[(.612+s*w*u,h+v,.087) for u,v in
                 ((.09,.012),(.479,.04),(.791,.042),(1,.008),(.939,-.034),
                  (.676,-.068),(.24+.09*max(0,j-3),-.097))],.012,CREAM,4)
    panel(r,"sternum",.612,.509,.097,.063,.331,.019,.024,PAPER)


def jar(r,x,z,j):
    drum(r,"base",x,z,.825,.858,.113,STEEL,10)
    drum(r,"water",x,z,.853,.866,.106,GREEN,10)
    for s in SIDES:
        wire(r,[(x+s*u,y,z) for u,y in ((.091,.848),(.112,.882),(.112,1.116),
                (.085,1.162),(.085,1.191))],.009,CREAM,4)
        wire(r,[(x+s*.031,.862,z+s*.023)]+[(x+s*(.041+.029*sin(i*.94+j*2+s)),
             .877+.035*i+s*.004*i,z+s*.031+.018*cos(j+i)) for i in range(7)],
             .015 if s>0 else .019,INK if s>0 else RUST,4)
    lathe(r,x,1.148,z,[(0,.089),(.029,.092),(.042,.101),(.063,.101),
          (.063,.078),(.035,.078)],TILE,9,{1:BRASS,3:STEEL},INK)
    for k in (-1,0,1):
        for s in SIDES:
            box(r,"mesh",x+(k*.043 if s>0 else 0),1.196+.005*s,z+(k*.043 if s<0 else 0),
                .012 if s>0 else .147,.009,.147 if s>0 else .012,STEEL)
    drum(r,"button",x,z,1.193,1.25,.025,BRASS,7,.035)


@model((.106,.364,1),2500)
def clinic_leeches(r):
    for x,z in ((-.301,-.188),(.301,-.188),(0,.212)):
        wheel(r,x,z,.066,.247,False)
        drum(r,"post",x,z,.22,.821,.021,ALLOY,7)
    for y in (.22,.781):
        slab(r,"shelf",0,y,0,.8,.046,.6,.078,TILE)
        box(r,"rim",0,y+.031,.294,.649,.019,.012,BRASS)
    bowl(r,-.131,.264,-.034,.197)
    for j in range(3):
        slab(r,"towel",.205+.012*sin(j*4),.266+j*.067,.014,.241,.067,.353,.028,
             FABRIC if j==1 else CREAM)
    for j in range(3):
        jar(r,(j-1)*.252,-.069+.021*(j%2),j)
    for s in SIDES:
        beam(r,"tweezer",(-.167,.839,.169),(.134,.839,.169+s*.031),.014,.017,STEEL)
    box(r,"grip",-.137,.839,.169,.069,.023,.032,BRASS)
    wire(r,[(-.33,.802,-.224),(-.33,1.071,-.247),(-.269,1.102,-.247),
            (.27,1.102,-.247),(.33,1.071,-.247),(.33,.802,-.224)],.018,ALLOY,5)
    axle(r,-.161,.161,1.102,-.247,.026,WOOD,7)


def basin(r,x):
    rows = []
    for y,w,d in ((.626,.176,.126),(.693,.265,.196),(.832,.295,.229),
                  (.845,.311,.242),(.886,.311,.242),(.886,.265,.201),
                  (.731,.226,.159),(.659,.161,.102)):
        rows.append([(x+u,y,.065+v) for u,v in ((-w+.052,-d),(w-.052,-d),(w,-d+.052),
             (w,d-.052),(w-.052,d),(-w+.052,d),(-w,d-.052),(-w,-d+.052))])
    loft(r,"basin",rows,CREAM,face_mat=lambda k,i: TILE if k==3 else None)
    drum(r,"drain",x,.065,.654,.672,.049,STEEL,9)
    drum(r,"hole",x,.065,.669,.678,.034,DARK,8)
    wire(r,[(x,.63,.065),(x,.341,.065),(x,.283,.003),(x,.283,-.171),
            (x,.429,-.227),(x,.437,-.299)],.034,ALLOY,8)
    disc(r,x,.437,-.32,.081,.043,TILE,12)
    disc(r,x,.437,-.282,.058,.021,BRASS,10)
    for y in (.513,.604):
        drum(r,"union",x,.065,y,y+.041,.052,BRASS,8)
    lathe(r,x,.874,-.219,[(0,.063),(.047,.048),(.157,.038),(.18,.048),(.22,.044)],
          STEEL,10,{0:TILE,2:BRASS})
    wire(r,[(x,1.009,-.226),(x,1.058,-.134),(x,1.059,.026),(x,1.019,.063),
            (x,.987,.063)],.021,STEEL,7)
    drum(r,"nozzle",x,.063,.979,1.021,.028,BRASS,8)
    wire(r,[(x,1.081,-.218),(x+.062,1.133,-.197),(x+.156,1.154,-.041)],.014,ALLOY,6)
    rod(r,"lever",(x+.127,1.148,-.088),(x+.211,1.171,.051),.024,TILE,8)


def sterilizer(r):
    x,z = .701,.041
    slab(r,"burner",x,.877,z,.49,.088,.437,.037,NAVY)
    disc(r,x,.924,.25,.034,.039,BRASS,9)
    strip(r,x,.922,.289,.008,.02,.008,DARK)
    lathe(r,x,.96,z,[(0,.168),(.032,.174),(.044,.144),(.07,.195),(.285,.199),
          (.3,.214),(.331,.213),(.362,.148),(.383,.062)],STEEL,16,
          {0:INK,1:BRASS,3:ALLOY,4:RUBBER,5:TILE})
    for i in range(6):
        a = i*pi/3
        drum(r,"dog",x+.212*cos(a),z+.212*sin(a),1.217,1.312,.022,BRASS,6)
    drum(r,"socket",x,z,1.33,1.411,.033,DARK,8)
    disc(r,x,1.444,z-.029,.086,.078,BRASS,14)
    disc(r,x,1.444,z+.046,.069,.014,PAPER,14)
    for i in range(-2,3):
        a = i*.58
        strip(r,x+.057*sin(a),1.444+.057*cos(a),z+.061,-.012*sin(a),-.012*cos(a),.007,DARK)
    strip(r,x,1.431,z+.069,.039,.037,.009,INK)
    for s in SIDES:
        wire(r,[(x+s*.177,1.173,z-.064),(x+s*.262,1.173,z-.064),
                (x+s*.262,1.173,z+.065),(x+s*.178,1.173,z+.065)],.015,DARK,6)


@model((.42,.396,1),5000)
def clinic_sink(r):
    for x in (-.958,.34,.951):
        for z in (-.236,.226):
            drum(r,"leg",x,z,0,.834,.03,ALLOY,8)
            drum(r,"boot",x,z,0,.093,.042,RUBBER,8)
        box(r,"joist",x,.811,0,.046,.051,.568,TILE)
    box(r,"beam",0,.798,.296,2,.044,.036,STEEL)
    box(r,"deck",0,.842,-.242,2,.078,.147,CREAM)
    slab(r,"stove",.672,.829,.064,.656,.052,.512,.027,ALLOY)
    box(r,"back",0,1.267,-.303,1.983,.865,.034,TILE)
    for x in (-.646,-.003):
        basin(r,x)
    # Rozdzielacz pod zlewem i dwa stare zawory z wagonu.
    axle(r,-.939,.323,.552,-.246,.023,ALLOY)
    for x in (-.805,.156):
        drum(r,"supply",x,-.246,.535,.825,.021,BRASS,8)
        disc(r,x,.55,-.26,.04,.109,BRASS,8)
        disc(r,x,.55,-.164,.052,.025,TILE,8)
        disc(r,x,.55,-.143,.017,.015,STEEL,6)
    for x in (-.958,.34):
        box(r,"clamp",x,.552,-.24,.103,.08,.08,NAVY)
    sterilizer(r)
    panel(r,"mirror",-.134,1.459,-.269,.897,.463,.038,.045,WOOD)
    panel(r,"silver",-.134,1.459,-.244,.827,.4,.022,.031,STEEL)
    for i in range(2):
        strip(r,-.422+.061*i,1.317,-.231,.149,.271,.026+.027*i,ALLOY)
    wire(r,[(.17,1.693,-.245),(.203,1.674,-.245),(.184,1.653,-.24),
            (.223,1.612,-.23)],.007,INK,4)
    for s in SIDES:
        box(r,"bracket",-.793,1.48+s*.125,-.223,.191,.062,.157,ALLOY)
        wire(r,[(-.793+s*.063,1.264,-.115),(-.793+s*.063,1.188,-.115),
                (-.831+s*.061,1.183,-.234),(-.831+s*.061,.878,-.234)],.015,BRASS,6)
    lathe(r,-.793,1.246,-.127,[(0,.091),(.034,.144),(.082,.156),(.386,.156),
          (.417,.161),(.474,.118),(.504,.057)],CREAM,14,{0:DARK,1:TILE,4:TILE,5:STEEL})
    disc(r,-.793,1.459,.015,.045,.033,NAVY,10)
    disc(r,-.793,1.459,.043,.018,.012,AMBER,8)
    wire(r,[(-.339,1.203,-.28),(-.339,1.178,-.084),(-.339,1.053,-.013),
            (-.324,.979,.012)],.009,RUST)
    slab(r,"soap",-.325,.945,.009,.109,.066,.082,.021,PAPER)
    # Ociekanie na szynę z wieszaka bagażowego.
    box(r,"rack",.647,1.647,-.242,.532,.048,.101,NAVY)
    for j in range(5):
        x = .441+j*.104
        h = 1.324+j*.036
        disc(r,x,1.648,-.209,.017,.087,BRASS,6)
        wire(r,[(x+.031*cos(i*pi/4),1.626+.042*sin(i*pi/4),-.145) for i in range(9)],.009,STEEL,4)
        rod(r,"handle",(x,1.591,-.145),(x,h,-.145),.012,STEEL,6)
        rod(r,"tool",(x,h+.044,-.145),(x+.016,h-.081,-.145),.026,ALLOY,5,.008 if j%2 else .032)


def bust(r,x,z):
    lathe(r,x,.787,z,[(0,.124),(.031,.137),(.054,.119),(.076,.092),(.172,.069)],
          CREAM,12,{1:BRASS,3:PAPER})
    form(r,"head",x,z,[(.918,.054,.072,.041),(.96,.083,.101,.024),
          (1.049,.112,.127,.005),(1.149,.119,.133,-.008),(1.213,.103,.119,-.011),
          (1.252,.066,.071,-.009)],CREAM,14)
    for s in SIDES:
        axle(r,x+.089*s,x+.125*s,1.036,z,.032,CREAM,8)
        wire(r,[(x+s*.018,1.061,z+.128),(x+s*.044,1.056,z+.123),
                (x+s*.071,1.065,z+.099)],.005,RUST,4)
        wire(r,[(x+s*.068,1.206,z+.086),(x+s*.073,1.153,z+.096),
                (x+s*.066,1.108,z+.097),(x+s*.108,1.081,z+.046),
                (x+s*.116,1.084,z-.026),(x+s*.098,1.118,z-.075)],.004,WOOD,4)
    rod(r,"nose",(x,1.076,z+.117),(x,1.007,z+.155),.011,CREAM,7,.021)
    wire(r,[(x-.029,.981,z+.121),(x,.979,z+.13),(x+.028,.981,z+.121)],.004,WOOD)
    wire(r,[(x+.116*cos(i*pi/10),1.122,z-.004+.134*sin(i*pi/10)) for i in range(21)],.004,WOOD,4)
    wire(r,[(x,1.086,z+.129),(x,1.122,z+.131),(x,1.192,z+.117)],.004,WOOD,4)
    lathe(r,x,1.18,z,[(0,.124),(.053,.133),(.068,.135),(.114,.162),
          (.144,.154),(.164,.106)],NAVY,14,{0:INK,1:BRASS})
    slab(r,"peak",x,1.182,z+.113,.239,.018,.137,.049,DARK)
    disc(r,x,1.275,z+.14,.034,.027,BRASS,9)
    disc(r,x,1.275,z+.161,.015,.014,TILE,6)
    for s in SIDES:
        beam(r,"wing",(x+s*.021,1.271,z+.155),(x+s*.082,1.284,z+.122),.013,.018,BRASS)


def telephone(r):
    slab(r,"base",-.572,.786,.161,.363,.137,.293,.034,TILE)
    slab(r,"cover",-.572,.916,.161,.375,.024,.299,.034,NAVY)
    for s in SIDES:
        x = -.572+s*.119
        drum(r,"cradle",x,.082,.935,.989,.036,STEEL,8)
        drum(r,"receiver",x,.082,.976,1.039,.061,RUBBER,10,.049)
        drum(r,"ring",x,.082,.98,1.001,.064,BRASS,9)
        box(r,"catch",x,.895,.31,.05,.058,.022,BRASS)
    axle(r,-.706,-.44,1.037,.082,.031,DARK,8)
    drum(r,"dial",-.572,.218,.936,.956,.081,BRASS,12)
    drum(r,"coin",-.572,.218,.953,.964,.033,PAPER,10)
    for j in range(9):
        drum(r,"hole",-.572+.058*cos(j*.64),.218+.058*sin(j*.64),.954,.962,.012,INK,6)
    wire(r,[(-.695,1.026,.082)]+[(-.766+.016*sin(i*pi/3),1.018-.006*i,
         .102+.016*cos(i*pi/3)) for i in range(23)]+[(-.742,.866,.106)],.007,INK,4)


@model((.438,.653,1),5000)
def clinic_desk(r):
    cabinet_base(r,-.57,.412,.631,.732)
    for z in (-.271,.271):
        box(r,"leg",.709,.367,z,.076,.731,.073,TILE)
        slab(r,"shoe",.709,0,z,.092,.057,.091,.012,BRASS)
    box(r,"rail",.182,.582,-.268,1.045,.27,.049,WOOD)
    box(r,"stretcher",.709,.174,0,.052,.059,.558,STEEL)
    slab(r,"desk",0,.722,0,1.6,.066,.76,.045,WOOD)
    box(r,"edge",0,.754,.379,1.493,.022,.013,BRASS)
    for s in SIDES:
        for i in range(3):
            x = s*(.719-.036*i)
            chunk(r,"nick",(x,.788,.32-i*.006),(.012,.008,.047-i*.006),(0,-31,0),RUST)
        box(r,"corner",s*.704,.743,.377,.122,.043,.018,ALLOY)
        for t in SIDES:
            disc(r,s*.704+t*.041,.745,.383,.009,.009,BRASS,6)
    bust(r,.585,-.186)
    telephone(r)
    # Kartoteka ze schodkowo wystającymi zakładkami.
    box(r,"file",-.511,.814,-.19,.483,.056,.301,TILE)
    for s in SIDES:
        box(r,"end",-.511+s*.231,.891,-.19,.024,.204,.299,NAVY)
        box(r,"wall",-.511,.878,-.19+s*.144,.463,.183,.017,TILE)
    for i in range(5):
        h = .232-.013*i
        z = -.302+.056*i
        box(r,"folder",-.511,.841+h/2,z,.419,h,.039,CREAM if i%2 else WOOD)
        box(r,"tab",-.669+i*.077,.848+h,z,.069,.04,.021,(PAPER,TILE,NAVY)[i%3])
    slab(r,"label",-.51,.914,-.034,.164,.035,.01,.003,BRASS)
    lathe(r,-.157,.787,-.258,[(0,.08),(.024,.092),(.046,.089),(.067,.029)],BRASS,10,{1:TILE})
    wire(r,[(-.157,.847,-.258),(-.123,1.191,-.26),(-.048,1.286,-.206),
            (.076,1.291,-.136),(.133,1.265,-.068),(.133,1.22,-.068)],.015,BRASS,7)
    disc(r,-.124,1.191,-.285,.028,.052,DARK)
    lathe(r,.133,1.105,-.068,[(0,.064),(.028,.107),(.038,.121),(.061,.116),
          (.124,.046),(.151,.035)],TILE,14,{0:AMBER,1:AMBER,2:BRASS,4:DARK})
    drum(r,"bulb",.133,-.068,1.093,1.142,.042,AMBER,10)
    lathe(r,.324,.787,-.243,[(0,.063),(.034,.064),(.242,.064),(.274,.04),
          (.284,.057),(.34,.057)],TILE,10,{0:STEEL,2:STEEL,4:NAVY},ALLOY)
    lathe(r,.317,.787,-.049,[(0,.046),(.116,.059),(.126,.058),(.126,.048),
          (.099,.048)],CREAM,12,{1:NAVY,2:NAVY},RUST)
    wire(r,[(.364,.885,-.049),(.4,.886,-.049),(.406,.829,-.049),(.361,.826,-.049)],.009,CREAM)
    for i in range(4):
        roll(r,.468+.108*(i%3)+.054*(i//3),.839+.084*(i//3),.087,.052,.168)
    slab(r,"blotter",-.007,.786,.156,.737,.014,.405,.022,NAVY)
    box(r,"card",-.066,.803,.158,.401,.009,.313,PAPER)
    for j in range(7):
        z = .054+.035*j
        box(r,"dash",-.149,.81,z,.169-.011*(j%3),.007,.009,ALLOY)
        box(r,"tick",.042,.81,z,.094,.007,.012,TILE if j else WOOD)
    lathe(r,-.286,.799,.022,[(0,.044),(.023,.044),(.031,.022),(.067,.016),
          (.085,.031),(.118,.019)],WOOD,8,{0:INK,1:BRASS})
    # Przewód i obie oliwki stetoskopu leżą na podkładce.
    for s in SIDES:
        wire(r,[(.22,.81,.192),(.22+.054*s,.811,.16),(.22+.074*s,.812,.082),
                (.22+.064*s,.812,.043),(.22+s*.031,.812,.038)],.008,STEEL,6)
        axle(r,.22+.051*s,.22+.019*s,.812,.038,.013,RUBBER,6)
    wire(r,[(.22,.81,.185),(.264,.811,.253),(.239,.812,.309),(.133,.816,.323),
            (.056,.822,.291),(-.009,.823,.239),(-.085,.823,.259)],.009,INK,6)
    drum(r,"bell",-.102,.261,.81,.835,.038,STEEL,10)
    drum(r,"pad",-.102,.261,.832,.844,.027,INK,10)


@model((1,.53,.843),3500)
def clinic_gurney(r):
    for s in SIDES:
        z = s*.751
        axle(r,-.402,.402,.138,z,.043,ALLOY)
        axle(r,-.353,.353,.797,z,.03,STEEL)
        for t in SIDES:
            x = t*.331
            axle(r,x-.043,x+.043,.138,z,.138,RUBBER,12)
            axle(r,x-t*.051,x-t*.031,.138,z,.138,RUST,12)
            axle(r,x+t*.039,x+t*.056,.138,z,.109,STEEL,12)
            axle(r,x+t*.052,x+t*.071,.138,z,.067,DARK,10)
            axle(r,x+t*.066,x+t*.089,.138,z,.031,BRASS,6)
            box(r,"bearing",t*.25,.176,z,.067,.136,.128,TILE)
            beam(r,"scissor",(t*(.271+.031*s),.219,z),(t*(.271+.031*s),.812,-z),
                 .046,.065,ALLOY if s<0 else TILE)
        wire(r,[(-.337,.831,s*.841),(-.337,1.001,s*.97),(-.281,1.02,s*1.017),
                (.281,1.02,s*1.017),(.337,1.001,s*.97),(.337,.831,s*.841)],.029,STEEL,7)
        axle(r,-.212,.212,1.02,s*1.017,.036,RUBBER)
        disc(r,s*.333,.821,-.945,.034,1.89,ALLOY)
        axle(r,s*.223,s*.356,.514,0,.048,BRASS,8)
        axle(r,s*.349,s*.369,.514,0,.023,DARK,6)
        for j in range(7):
            box(r,"tie",s*.315,.844,-.768+.256*j,.104,.019,.063,WOOD)
    # Płótno rozpięte między dwiema rurami, zapadnięte na środku.
    rows = []
    for j in range(13):
        row = []
        for i in range(9):
            u = (i-4)/4
            row.append((u*.324,.86+u*u*.021+.006*sin(j*2.7+i*1.09),.148*(j-6)))
        rows.append(row+[(x,y-.041,z) for x,y,z in reversed(row)])
    loft(r,"cot",rows,FABRIC,face_mat=lambda j,i: CREAM if i in (0,7) or j in (0,11) else None)
    for z in (-.446,.453):
        belt(r,z,.887,.369,.084,sag=.022)
    for s in SIDES:
        for t in SIDES:
            z = s*.886
            disc(r,.333*t,.821,z,.039,.056*s,BRASS,8)
            box(r,"latch",.333*t,.814,s*.452,.08,.048,.095,ALLOY)
            axle(r,t*.363,t*.388,.814,.452*s,.019,BRASS,6)
    slab(r,"rack",0,.276,0,.468,.033,1.339,.033,STEEL)
    for s in SIDES:
        box(r,"lip",s*.226,.323,0,.018,.062,1.246,TILE)
        beam(r,"support",(-.263,.243,s*.686),(.263,.243,s*.686),.088,.057,DARK)
        box(r,"saddle",0,.273,s*.648,.41,.052,.059,BRASS)
    # Torba z zewnętrznymi kieszeniami.
    slab(r,"bag",-.01,.307,.378,.419,.253,.441,.047,NAVY)
    pad(r,-.01,.538,.378,.43,.074,.446,FABRIC)
    panel(r,"pocket",-.01,.434,.613,.261,.146,.069,.023,TILE)
    box(r,"flap",-.01,.483,.646,.249,.043,.018,WOOD)
    disc(r,-.01,.474,.651,.014,.017,BRASS,6)
    for s in SIDES:
        box(r,"strap",s*.156-.01,.448,.597,.034,.265,.022,RUST)
        box(r,"catch",s*.156-.01,.467,.611,.047,.039,.017,BRASS)
        wire(r,[(s*.063,.592,.272),(s*.063,.677,.299),(s*.063,.688,.429),
                (s*.063,.587,.47)],.017,WOOD)
    disc(r,0,.421,-.621,.114,.492,CREAM,12)
    rod(r,"shoulder",(0,.421,-.136),(0,.421,-.077),.114,TILE,12,.052)
    disc(r,0,.421,-.082,.041,.108,BRASS,9)
    axle(r,-.071,.074,.421,.008,.016,ALLOY,7)
    for z in (-.562,-.219):
        disc(r,0,.421,z,.123,.039,DARK,10)
        box(r,"chock",0,.332,z+.019,.309,.056,.054,WOOD)
    for z in (.549,.694):
        box(r,"clip",.333,.765,z,.044,.129,.03,BRASS)
    disc(r,.334,.697,.483,.043,.244,NAVY,9)
    rod(r,"torch",(.334,.697,.719),(.334,.697,.787),.044,STEEL,10,.065)
    disc(r,.334,.697,.78,.053,.019,WHITE,10)


@model((.74,.178,1),1200)
def clinic_sign(r):
    panel(r,"mount",0,.687,.027,.293,.306,.054,.034,TILE)
    for s in SIDES:
        for t in SIDES:
            disc(r,.104*s,.687+t*.103,.05,.019,.019,BRASS,6)
        beam(r,"stay",(s*.088,.581,.049),(s*.031,.78,.356),.031,.031,ALLOY)
    box(r,"arm",0,.793,.309,.093,.069,.568,DARK)
    box(r,"transom",0,.774,.481,.84,.062,.081,WOOD)
    wire(r,[(.077,.612,.048),(.122,.534,.104),(.203,.491,.198),
            (.231,.504,.296),(.231,.572,.398)],.014,INK,6)
    disc(r,.231,.571,.34,.033,.059,BRASS,8)
    for s in SIDES:
        box(r,"ferrule",s*.376,.774,.481,.041,.073,.092,ALLOY)
        disc(r,s*.376,.774,.521,.015,.019,BRASS,6)
        for h in (.298,.588):
            axle(r,s*.339,s*.356,h,.481,.022,BRASS,6)
    for s in SIDES:
        box(r,"tie",s*.195,.72,.481,.037,.155,.037,BRASS)
    panel(r,"case",0,.437,.481,.691,.545,.178,.073,TILE)
    cross = [(-.079,.208),(.079,.208),(.079,.079),(.208,.079),(.208,-.079),(.079,-.079),
             (.079,-.208),(-.079,-.208),(-.079,-.079),(-.208,-.079),(-.208,.079),(-.079,.079)]
    for s in SIDES:
        panel(r,"bezel",0,.437,.481+s*.089,.649,.51,.022,.063,BRASS)
        panel(r,"field",0,.437,.481+s*.102,.613,.483,.021,.054,NAVY)
        prism(r,"cross",[(u,.437+v) for u,v in cross],"z",.481+s*.106,.481+s*.139,GREEN)
        for t in SIDES:
            disc(r,t*.261,.437,.481+s*.11,.013,.014*s,STEEL,6)
    for i in range(3):
        wire(r,[(.231+(.026*cos(a) if i%2==0 else 0),.147-.035*i+.028*sin(a),
             .481+(.026*cos(a) if i%2 else 0)) for a in (j*pi/4 for j in range(9))],.007,STEEL,4)
    lathe(r,.231,.011,.481,[(0,.063),(.012,.062),(.027,.047),(.067,.029),(.073,.017)],
          BRASS,10,{1:RUST})
    drum(r,"clapper",.231,.481,0,.022,.016,ALLOY,7)


@model((.32,.095,1),1200)
def clinic_growth(r):
    panel(r,"pine",0,.85,.021,.6,1.7,.042,.034,WOOD)
    box(r,"rule",-.201,.853,.045,.112,1.627,.018,CREAM)
    for i in range(33):
        w = .094 if i%2 else .046
        box(r,"tick",-.15-w/2,.05+i*.05,.056,w,.008,.009,RUST)
    for x in (-.267,.257):
        for h in (.071,1.628):
            disc(r,x,h,.038,.017,.024,STEEL,5)
    for j,marks in enumerate(((.592,.717,.816,.909,1.011,1.081,1.176),
                              (.688,.789,.883,.967,1.083,1.188,1.261,1.336,1.608))):
        for i,y in enumerate(marks):
            x = -.116+j*.202
            w = .123+.029*sin(i*3.86+j)
            strip(r,x,y,.045,w,.014*sin(i*1.9),.012,TILE if j else PAPER,.014)
            if i in (1,4,6):
                disc(r,x+.036,y,.046,.026,.015,BRASS if j else NAVY,6)
                for s in SIDES:
                    disc(r,x+.036+s*.009,y,.06,.005,.01,INK,3)
    # Suwak z kotem wyrzeźbionym w sklejce, ogon wskazuje wzrost.
    box(r,"slide",.038,.85,.048,.021,1.618,.021,ALLOY)
    box(r,"stop",.038,1.423,.059,.071,.085,.022,BRASS)
    prism(r,"cat",[(x,y+1.412) for x,y in ((-.055,.104),(.006,.061),(.084,.064),(.134,.101),
          (.125,.009),(.14,-.034),(.108,-.079),(.041,-.097),(-.032,-.072),
          (-.062,-.023),(-.046,.028))],"z",.061,.088,RUST)
    for x in (-.003,.082):
        disc(r,x,1.408,.083,.019,.014,CREAM,7)
        box(r,"pupil",x,1.409,.097,.007,.023,.009,INK)
    prism(r,"nose",[(.025,1.378),(.056,1.378),(.041,1.361)],"z",.085,.102,BRASS)
    wire(r,[(-.019,1.346,.074),(-.083,1.332,.074),(-.117,1.365,.074),
            (-.106,1.407,.074),(-.164,1.407,.074)],.013,RUST,5)
    for s in SIDES:
        for j in range(2):
            strip(r,.041+.059*s,1.373-j*.012,.089,.073*s,.014-.028*j,.006,CREAM,.009)

if __name__=="__main__":
    H.export = export
    H.main()
