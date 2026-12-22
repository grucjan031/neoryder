"""Śluza i poligon Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_entry.py -- [--only kz_entry_pedestal]
"""
import sys
from math import cos, sin, tau, pi, radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_entry"
model = H.model
hall_export = H.export


def export(name, preview):
    record = hall_export(name, preview)
    lo, hi = record["bounds"][2]
    record["bounds"][2] = (-hi,-lo)
    if preview and name in ("kz_entry_gantry","kz_entry_desk"):
        scene = H.bpy.context.scene
        camera = scene.camera
        H.bpy.data.objects[name].rotation_quaternion.identity()
        H.bpy.context.view_layer.update()
        scene.render.resolution_x = 960
        scene.render.resolution_y = 540
        views = (("left",(4,3.55,3.35),(0,2.88,3),3.7),
                 ("right",(4,3.45,-2.62),(0,2.88,-3),3.7)) if name=="kz_entry_gantry" else (
                 ("guard",(-.41,2.65,-2.1),(0,.91,0),2.77),)
        for suffix,eye,target,width in views:
            camera.location = H.ba._city_point(eye)
            delta = H.ba._city_point(target)-camera.location
            camera.rotation_euler = delta.to_track_quat("-Z","Y").to_euler()
            camera.data.ortho_scale = width
            scene.render.filepath = str(H.PREVIEWS/(name+"_"+suffix+".png"))
            H.bpy.ops.render.render(write_still=True)
    return record


def turn(r,x,z,levels,m,n=10,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y,z+a*sin(tau*i/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def loop(r,x,y,z,a,b,t,m,n=12,axis="z",sides=4):
    def point(u,v):
        if axis=="x":
            return x,y+v,z+u
        if axis=="y":
            return x+u,y,z+v
        return x+u,y+v,z
    wire(r,[point(a*cos(tau*i/n),b*sin(tau*i/n)) for i in range(n+1)],t,m,sides)


def dent(r,x,y,z,w,h,d,m):
    # Załamania blachy schodzą do niesymetrycznej niecki.
    edge = [(-1,-.8),(-.74,-1),(.9,-1),(1,-.76),(1,.83),(.78,1),(-1,1),(-1,.11)]
    loft(r,"dent",[[(x+w*(u*k+dx),y+h*(v*k+dy),z+dz) for u,v in edge]
         for k,dx,dy,dz in ((1,0,0,0),(1,0,0,d),(.43,.16,-.18,d*.58),
                             (.14,.33,-.29,d*.32))],m,top_mat=DARK,
         face_mat=lambda k,i: STEEL if k==1 and i==5 else RUST if k==2 and i==2 else None)


@model((-.58,.66,1),3500)
def entry_pedestal(r):
    def shell(y,w,d,a):
        return [(s*(w-a)+a*cos((j+i/4)*pi/2),y,-.026+t*(d-a)+a*sin((j+i/4)*pi/2))
                for j,(s,t) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for i in range(5)]
    loft(r,"cabinet",[shell(*p) for p in (
         (0,.472,.13,.067),(.046,.472,.13,.067),(.069,.454,.113,.07),
         (.687,.454,.113,.07),(.729,.489,.129,.087),(.951,.489,.129,.087),
         (.964,.5,.134,.09),(1.004,.5,.134,.09),(1.023,.48,.116,.078))],
         NAVY,top_mat=ALLOY,face_mat=lambda k,i: (RUBBER,ALLOY,NAVY,STEEL,ALLOY,INK,
         BRASS,STEEL)[k])
    for s in SIDES:
        z = -.026+s*.114
        panel(r,"service",-.141,.389,z,.436,.543,.016,.028,INK)
        panel(r,"door",-.141,.389,z+s*.009,.415,.524,.014,.026,ALLOY)
        for i in range(7):
            box(r,"gill",-.153,.193+.032*i,z+s*.018,.283,.015,.013,DARK)
        for x in (-.312,.03):
            for y in (.16,.608):
                disc(r,x,y,z+s*.013,.012,s*.012,STEEL,6)
        disc(r,-.142,.554,z+s*.013,.034,s*.009,BRASS,12)
        box(r,"keyhole",-.142,.554,z+s*.022,.009,.037,.009,INK)
        for i in range(3):
            strip(r,-.355+.071*i,.764,-.026+s*.129,.058,.119,.034,CREAM,.013)
        for x in (-.373,.371):
            box(r,"edge",x,.383,z,.024,.604,.019,STEEL)
    dent(r,.222,.364,.084,.126,.247,.038,ALLOY)
    for i in range(4):
        strip(r,.151+i*.038,.642,.089,.036,-.018,.007,STEEL)
    # Oś obrotu i wymienna kryza łożyska.
    disc(r,0,.86,.097,.118,.023,DARK,24)
    disc(r,0,.86,.116,.09,.04,STEEL,24)
    disc(r,0,.86,.148,.073,.012,INK,20)
    for i in range(8):
        a = i*tau/8
        disc(r,.104*cos(a),.86+.104*sin(a),.116,.01,.014,BRASS,6)
    for s in SIDES:
        prism(r,"end", [(-.079,.229),(.028,.229),(.028,.592),(-.079,.592)],
              "x",s*.447,s*.462,ALLOY)
        for i in range(5):
            box(r,"rib",s*.462,.294+.058*i,-.026,.013,.018,.083,INK)
        for y in (.254,.567):
            rod(r,"stud",(s*.459,y,-.026),(s*.473,y,-.026),.011,BRASS,6)
    slab(r,"reader",-.32,1.02,-.029,.214,.019,.19,.027,DARK)
    slab(r,"lip",-.366,1.036,-.029,.064,.017,.163,.012,STEEL)
    box(r,"ticket",-.367,1.054,-.029,.019,.009,.133,INK)
    for i,m in enumerate((GREEN,BRASS)):
        z = -.071+.084*i
        turn(r,-.268,z,[(1.035,.037),(1.048,.035),(1.049,.028),(1.059-.006*i,.022)],
             INK,12,{1:STEEL,2:m},m)
    slab(r,"coin",-.084,1.019,-.026,.155,.014,.131,.021,STEEL)
    box(r,"slot",-.085,1.033,-.027,.014,.009,.092,INK)
    chunk(r,"tape",(-.09,1.04,-.026),(.067,.009,.142),(0,9,0),PAPER)
    chunk(r,"gauze",(-.09,1.045,-.026),(.049,.007,.051),(0,9,0),CREAM)
    for j in range(3):
        for s in SIDES:
            drum(r,"hole",-.11+.016*j+s*.007,-.026+s*.047,1.042,1.048,.0035,WOOD,5)
    for x,z,w in ((.049,.039,.096),(.123,.014,.169),(.097,-.058,.064),(.378,-.082,.054)):
        prism(r,"rub",[(x-w/2,z),(x-w*.18,z-.011),(x+w/2,z+.004),(x+w*.1,z+.009)],
              "y",1.02,1.027,STEEL)
    # Dawna popielniczka służy za pojemnik na zapasowe guziki.
    slab(r,"flange",.313,1.02,-.021,.239,.01,.151,.023,RUST)
    for s in SIDES:
        drum(r,"screw",.313+s*.104,-.021,1.027,1.036,.01,STEEL,6)
    turn(r,.313,-.021,[(1.027,.061),(1.055,.084),(1.06,.08),(1.06,.071),
         (1.037,.054)],ALLOY,16,{1:BRASS,2:STEEL,3:DARK},INK)
    for x,z,m in ((.285,-.011,CREAM),(.327,-.047,TILE),(.333,.005,BRASS)):
        drum(r,"button",x,z,1.036,1.044,.021,m,10)
        for s in SIDES:
            drum(r,"hole",x+.006*s,z,1.041,1.048,.0035,INK,5)


# Jedno ramię w dół. Skrajny punkt leży na fazowanym denku gumowej nasadki.
TILT = radians(35)
HUB_Y = .52*cos(TILT)+.019*sin(TILT)


@model((.54,.31,1),700)
def entry_rotor(r):
    disc(r,0,HUB_Y,-.034,.079,.068,BRASS,18)
    disc(r,0,HUB_Y,.03,.063,.023,STEEL,12)
    disc(r,0,HUB_Y,.049,.043,.018,BRASS,6)
    disc(r,0,HUB_Y,.063,.019,.01,INK,8)
    for j in range(3):
        a = j*tau/3
        def point(d,b,t):
            u = d*cos(TILT)+b*sin(TILT)*cos(t)
            v = b*sin(t)
            return (u*sin(a)+v*cos(a),HUB_Y-u*cos(a)+v*sin(a),d*sin(TILT)-b*cos(TILT)*cos(t))
        profile = ((.042,.031),(.093,.036),(.111,.025),(.409,.023),(.415,.029),
                   (.432,.029),(.436,.026),(.513,.026),(.52,.019))
        loft(r,"arm",[[point(d,b,tau*i/9) for i in range(9)] for d,b in profile],RUBBER,
             face_mat=lambda k,i: (BRASS,STEEL,ALLOY,STEEL,BRASS,DARK,RUBBER,RUBBER)[k])
        disc(r,-.05*sin(a),HUB_Y+.05*cos(a),.048,.008,.015,DARK,6)
    print(f"kz_entry_rotor pivot (0, {HUB_Y:.9f}, 0)",flush=True)


def axle(r,x,u,y,z,a,m,n=10):
    rod(r,"axle",(x,y,z),(u,y,z),a,m,n)


def truss(r,s):
    z = 4.65*s
    slab(r,"foot",0,0,z,.6,.091,.3,.034,DARK)
    for k in SIDES:
        for j in SIDES:
            box(r,"chord",k*.171,1.653,z+j*.093,.053,3.151,.053,ALLOY)
            drum(r,"anchor",k*.248,z+j*.078,.084,.122,.023,BRASS,6)
        for i in range(7):
            y = .173+.341*i
            d = (-1)**i
            beam(r,"web",(k*.17,y,z+.093*d),(k*.17,y+.341,z-.093*d),.034,.029,STEEL)
            beam(r,"web",(.165*d,y,z+k*.092),(-.165*d,y+.341,z+k*.092),.03,.029,DARK)
        for y in (.212,1.19,2.528,3.15):
            box(r,"gusset",k*.199,y,z,.022,.166,.251,NAVY)
            for j in SIDES:
                axle(r,k*.205,k*.229,y,z+j*.09,.022,BRASS,6)
    for y in (.134,1.13,2.481,3.199):
        box(r,"cap",0,y,z,.438,.057,.27,STEEL)
    # Osłona przewodów i ukośne pasy ostrzegawcze u stopy słupa.
    box(r,"boot",0,.514,z,.41,.69,.261,TILE)
    for k in SIDES:
        for j in range(4):
            h = .327+.125*j
            prism(r,"stripe",[(z-.124,h),(z+.124,h+.078),(z+.124,h+.134),(z-.124,h+.056)],
                  "x",.201*k,.217*k,BRASS)
        box(r,"angle",k*.181,.516,z-s*.131,.037,.617,.022,ALLOY)
    for k in SIDES:
        x = .117*k
        for y in (2.59,3.212):
            box(r,"chord",x,y,s*3.017,.061,.077,3.158,ALLOY)
        for i in range(9):
            y = .298*(-1)**i
            beam(r,"diagonal",(x,2.9-y,s*(1.46+i*.35)),(x,2.9+y,s*(1.81+i*.35)),
                 .043,.043,STEEL)
        for u in (1.49,3.202,4.421):
            box(r,"stile",x,2.9,u*s,.073,.626,.058,DARK)
    for i in range(3):
        x = -.08+i*.065
        wire(r,H.sag(x,x,3.2,3.2,s*1.41,s*4.651,.21+.114*i,14),.021,
             (RUBBER,BRASS,INK)[i],6)
    for u in (2.071,3.202,4.238):
        box(r,"tie",0,2.588,s*u,.23,.069,.061,STEEL)
        turn(r,0,s*u,[(2.504,.04),(2.519,.059),(2.55,.059),(2.567,.07)],AMBER,10,{2:DARK})


def station_clock(r):
    y,z = 2.899,1.935
    box(r,"bracket",.114,y,z,.068,.636,.109,ALLOY)
    axle(r,.125,.211,y,z,.305,NAVY,28)
    axle(r,.202,.237,y,z,.283,BRASS,28)
    axle(r,.233,.245,y,z,.255,PAPER,28)
    for i in range(12):
        a = i*pi/6
        beam(r,"tick",(.247,y+.237*cos(a),z+.237*sin(a)),(.247,y+.194*cos(a),z+.194*sin(a)),
             .015 if i%3 else .028,.011,INK,up=(1,0,0))
    for i,(dy,dz) in enumerate(((.087,.116),(.132,-.143))):
        x = .256+i*.012
        beam(r,"hand",(x,y,z),(x,y+dy,z+dz),.023,.014,NAVY,up=(1,0,0))
    axle(r,.242,.28,y,z,.03,RUST)


def sneakers(r):
    box(r,"peg",.212,3.209,2.687,.166,.036,.048,BRASS)
    for i,z in enumerate((2.563,2.795)):
        y = 2.873-.084*i
        wire(r,[(.239,3.215,2.687),(.229,3.063,z),(.211,y,z)],.009,CREAM)
        outline = [(0,.034),(.056,.013),(.072,-.205),(.041,-.242),(-.042,-.251),
                   (-.063,-.192),(-.043,-.104),(-.082,-.081),(-.088,.006)]
        prism(r,"shoe",[(z+u,y+v) for u,v in outline],"x",.156,.264,NAVY if i else WOOD)
        prism(r,"sole",[(z+u,y+v) for u,v in ((.046,.029),(.076,.03),(.098,-.2),
              (.056,-.243),(.027,-.241),(.061,-.192))],"x",.15,.269,CREAM)
        for j in range(3):
            box(r,"lace",.264,y-.047-.042*j,z-.012,.011,.014,.078,PAPER)
        axle(r,.26,.273,y-.004,z,.016,BRASS,7)


@model((1,.14,.29),9000)
def entry_gantry(r):
    for s in SIDES:
        truss(r,s)
    box(r,"counter",0,2.9,0,.365,.709,3.014,NAVY)
    box(r,"visor",0,3.269,0,.6,.062,3.103,ALLOY)
    box(r,"sill",0,2.536,0,.429,.048,3.021,BRASS)
    for s in SIDES:
        # Cała płaszczyzna x = ±0,20 pozostaje dostępna dla licznika w grze.
        box(r,"display",s*.19,2.9,0,.02,.62,2.6,INK)
        for j in SIDES:
            box(r,"trim",s*.194,2.9+j*.328,0,.044,.032,2.616,STEEL)
            z = j*1.404
            box(r,"housing",s*.185,2.898,z,.054,.693,.179,DARK)
            for i in range(5):
                y = 2.65+i*.124
                axle(r,s*.208,s*.232,y,z,.052,BRASS,10)
                rod(r,"bulb",(s*.226,y,z),(s*.261,y,z),.041,AMBER if i!=2 or j!=s else RUBBER,10,.029)
    station_clock(r)
    sneakers(r)
    # Tuba z zagłębionym stożkiem i grzybkiem pośrodku.
    box(r,"bracket",.149,2.933,3.758,.065,.593,.069,STEEL)
    loft(r,"horn",[[(x,2.897+a*sin(i*pi/9),3.756+a*cos(i*pi/9)) for i in range(18)]
         for x,a in ((.145,.077),(.207,.119),(.259,.235),(.277,.245),(.278,.22),(.191,.073))],
         ALLOY,top_mat=INK,face_mat=lambda k,i: (NAVY,ALLOY,BRASS,STEEL,DARK)[k])
    rod(r,"cone",(.186,2.897,3.756),(.256,2.897,3.756),.056,STEEL,10,.038)
    for j in range(3):
        x = .167+j*.038
        loop(r,x,2.866,-1.993,.223,.275,.021,RUBBER,18,"x",6)
    box(r,"cleat",.192,3.15,-1.993,.166,.055,.076,BRASS)
    wire(r,[(.243,2.593,-1.993),(.24,2.552,-2.253),(.163,2.593,-2.494),(.119,2.592,-2.53)],.019,INK)
    for j in SIDES:
        box(r,"eye",.184,3.196,-3.024+j*.67,.147,.044,.054,BRASS)
    line = H.sag(.239,.239,3.205,3.205,-3.694,-2.354,.163,16)
    wire(r,line,.009,CREAM)
    for i in range(7):
        x,y,z = line[2*i+2]
        slope = (line[2*i+3][1]-line[2*i+1][1])*.414
        prism(r,"pennant",[(z-.07,y-slope),(z+.07,y+slope),(z+.031*cos(i),y-.251-.063*sin(4*i))],
              "x",.232,.244,(FABRIC,BRASS,TILE,WOOD,CREAM)[i%5])
    y,z = 2.834,-4.107
    box(r,"mount",.14,3.078,z,.092,.271,.063,DARK)
    axle(r,.111,.193,2.964,z,.063,BRASS)
    box(r,"camera",.18,y,z,.189,.199,.313,CREAM)
    box(r,"hood",.188,2.941,z,.226,.025,.366,ALLOY)
    axle(r,.269,.283,y,z,.082,INK,14)
    axle(r,.279,.289,y,z,.055,NAVY,12)
    chunk(r,"tape",(.29,y,z),(.012,.065,.176),(19,0,0),PAPER)
    chunk(r,"tape",(.2955,y,z),(.009,.17,.047),(16,0,0),FABRIC)
    axle(r,.272,.289,2.891,z+.118,.016,GREEN,7)
    wire(r,[(.15,2.745,-4.22),(.163,2.624,-4.28),(.174,2.607,-4.386),(.13,2.79,-4.423)],.015,INK)


def bucket(r,x,y,z,a,h):
    turn(r,x,z,[(y,.76*a),(y+.024,.802*a),(y+h-.035,.94*a),(y+h-.029,a),
         (y+h,a),(y+h,.881*a),(y+.037,.71*a)],ALLOY,12,{0:RUST,3:STEEL,5:DARK},INK)
    wire(r,[(x+.94*a*cos(i*pi/8),y+h-.064-.93*a*sin(i*pi/8),z+a*sin(i*pi/8))
            for i in range(9)],.008,BRASS)
    for s in SIDES:
        axle(r,x+s*.848*a,x+s*a,y+h-.064,z,.019,BRASS,6)


def coat(r,x,z,h,m,trim,j):
    small = j==4
    cape = j in (1,3)
    w = .109 if small else .137
    wire(r,[(x,1.827,z),(x,1.94,-.103),(x,1.991,-.113),(x,2.008,-.068),
            (x,1.975,-.032),(x,1.94,-.042)],.009,BRASS,5)
    # Pofałdowany dół, asymetryczne połacie i dwa rodzaje rękawów.
    def ring(y,a,d,f):
        return [(x+u*w*a,y+f*sin(i*1.65+j),z+v*d) for i,(u,v) in enumerate((
                (-1,-.38),(-.67,-.85),(.3,-1),(.89,-.62),(1,.26),(.72,.93),
                (.42,.746),(.17,.95),(-.18,1.08),(-.47,.76),(-.78,.98),(-.94,.37)))]
    loft(r,"raincoat",[ring(h,1,.143,.044),ring(h+.055,1,.142,.044),
         ring(1.386,.89 if cape else .67,.102,.016),ring(1.612,.72,.117,0),
         ring(1.747,.87,.124,0),ring(1.837,.42,.094,0)],m,
         face_mat=lambda k,i: trim if k==0 or i==7 else DARK if i==5 and k<3 else None)
    if cape:
        loft(r,"mantle",[ring(1.336,1.044,.16,.029),ring(1.386,1.04,.159,.029),
             ring(1.751,.956,.139,0),ring(1.854,.47,.108,0)],m,
             face_mat=lambda k,i: trim if k==0 or i==7 else None)
    else:
        for s in SIDES:
            y = (1.284 if small else 1.032)+.063*s*cos(j)
            loft(r,"sleeve",[[(x+s*w*u+a*cos(i*pi/4),v,z+dz+a*sin(i*pi/4))
                for i in range(8)] for v,u,dz,a in ((y,.71,.123,.039),(y+.058,.74,.121,.043),
                (1.414,.77,.088,.048),(1.69,.67,.033,.055),(1.775,.54,.008,.04))],
                m,top_mat=m,face_mat=lambda k,i: trim if k==0 else None)
        for i in range(3):
            disc(r,x,1.466+.092*i,z+.097+.008*i,.013,.028,BRASS,7)
    if j in (0,1,4):
        loft(r,"hood",[[(x+a*cos(i*pi/6),y+b*sin(i*pi/6),z+v) for i in range(12)]
             for y,v,a,b in ((1.799,-.09,.052,.059),(1.811,.051,.109,.123),
                             (1.789,.181,.098,.103),(1.785,.186,.077,.081),
                             (1.797,.15,.057,.061))],m,top_mat=INK,
             face_mat=lambda k,i: trim if k==2 else DARK if k==3 else None)
    else:
        form(r,"collar",x,z,[(1.774,.076,.113,.018),(1.863,.099,.106,.019)],trim,9)
    if not small:
        for i in range(3):
            y = h+.094+i*.071
            strip(r,x-.019,y,z+.145-.004*i,.029,.009,.012,BRASS,.028)
        if cape:
            for s in SIDES:
                strip(r,x+.032*s,1.479,z+.134,.034*s,-.056,.022,trim,.043)
        else:
            for s in SIDES:
                strip(r,x+.038*s,1.004,z+.09,.035*s,-.106,.02,trim,.046)
    for s in SIDES:
        rod(r,"drip",(x+s*.021,1.736,z+.098),(x+s*.048,1.551,z+.146),.006,CREAM,5)
        rod(r,"toggle",(x+s*.048,1.564,z+.143),(x+s*.05,1.532,z+.146),.011,BRASS,6)


def boots(r,x,z,h,m):
    for k in SIDES:
        u,v = x+k*.082,z+.029*k
        slab(r,"sole",u,.037,v,.149,.032,.313,.045,RUBBER)
        form(r,"boot",u,v,[(.061,.071,.151,0),(.125,.074,.148,.004),
             (.159,.068,.107,-.034),(h,.066,.081,-.068)],m,8)
        turn(r,u,v-.068,[(h-.02,.071),(h+.015,.076),(h+.015,.057),(h-.022,.049)],
             DARK,8,{1:BRASS},INK)
        for j in range(3):
            strip(r,u-.045,.169+j*.025,v+.061-.01*j,.088,.013,.013,CREAM,.047)


@model((.344,.28,1),6500)
def entry_coats(r):
    slab(r,"tray",0,0,0,1.681,.037,.624,.047,DARK)
    for s in SIDES:
        box(r,"lip",0,.052,s*.299,1.598,.042,.024,STEEL)
        x = .784*s
        box(r,"foot",x,.056,0,.097,.05,.569,ALLOY)
        drum(r,"waterpipe",x,-.072,.075,1.971,.034,STEEL)
        for y in (.075,.186,1.711,1.917):
            drum(r,"joint",x,-.072,y,y+.075,.048,BRASS if y==.186 else ALLOY,8)
        rod(r,"strut",(x,.077,.221),(x,.371,-.072),.02,ALLOY,7)
    axle(r,-.817,.818,1.965,-.072,.032,STEEL,12)
    for x in (-.692,-.213,.147,.469):
        axle(r,x-.022,x+.022,1.965,-.072,.042,RUST,8)
    for j,(h,m,t) in enumerate(((.442,NAVY,ALLOY),(.769,FABRIC,TILE),(.546,WOOD,RUST),
                               (.403,TILE,BRASS),(1.15,BRASS,NAVY))):
        coat(r,(j-2)*.291,-.042+.034*sin(j*4),h,m,t,j)
    # Czapka i przewieszony przez nią szalik na prawym kolanku.
    form(r,"cap",.755,-.066,[(1.958,.100,.115,0),(2.017,.088,.096,0),
         (2.05,.037,.045,0)],NAVY,10)
    slab(r,"peak",.751,1.951,.037,.163,.019,.153,.045,TILE)
    loft(r,"scarf",[[(.776+u,y,z+v) for u,v in ((-.056,-.014),(.056,-.014),(.056,.014),(-.056,.014))]
         for y,z in ((1.117,-.148),(1.891,-.146),(1.935,-.073),(1.886,.012),
                     (.934,.046),(.899,.045),(.851,.052))],FABRIC,
         face_mat=lambda k,i: CREAM if k in (3,5) else BRASS if k==4 else None)
    for i in range(6):
        x = .728+.018*i
        drum(r,"fringe",x,.052,.795+.016*cos(i),.857,.007,CREAM,5)
    x = -.777
    disc(r,x,1.568,-.064,.019,.166,BRASS,7)
    loop(r,x,1.496,.077,.039,.061,.008,RUBBER,10)
    turn(r,x,.077,[(1.108,.066),(1.14,.067),(1.189,.041),(1.397,.041),(1.441,.034)],
         DARK,10,{0:BRASS,2:NAVY,3:ALLOY})
    drum(r,"lens",x,.077,1.098,1.115,.05,"mat_neon_white",10)
    disc(r,x,1.298,.105,.019,.026,BRASS,7)
    for i in range(3):
        boots(r,-.569+i*.35,.063+.025*sin(i*4),(.338,.264,.307)[i],(WOOD,NAVY,TILE)[i])
    form(r,"puddle",-.053,.063,[(.036,.55,.207,0),(.044,.54,.197,0)],ALLOY,14)
    for i in range(3):
        slab(r,"glint",.293+.029*i,.041,.19-.025*i,.072,.008,.012,.005,STEEL)
    bucket(r,.559,.037,.041,.172,.34)
    for i in range(2):
        x,h = .49+.136*i,.906-.092*i
        drum(r,"ferrule",x,.041,.073,.293,.012,STEEL,6)
        loft(r,"umbrella",[[(x+a*(1-.28*(j%2))*cos(j*pi/6),y,.041+a*(1-.28*(j%2))*sin(j*pi/6))
             for j in range(12)] for y,a in ((.253,.021),(.533,.052),(h-.12,.063),(h-.087,.026))],
             NAVY if i else TILE,face_mat=lambda k,j: FABRIC if j%4==0 else None)
        drum(r,"band",x,.041,.557,.593,.058,BRASS,9)
        wire(r,[(x,y,z) for y,z in ((h-.096,.041),(h,.041),(h+.041,.074),
             (h+.041,.134),(h,.168),(h-.061,.168))],.018,WOOD,6)


def ledger(r):
    slab(r,"binding",-.043,1.02,-.102,.743,.028,.462,.02,RUST)
    for s in SIDES:
        x = -.043
        prism(r,"pages",[(x+s*u,y) for u,y in ((0,1.045),(.354,1.045),(.354,1.086),
              (.302,1.104),(.049,1.104),(0,1.075))],"z",-.319,.113,CREAM,{3:PAPER})
        for i in range(2):
            box(r,"leaf",x+.188*s,1.057+.015*i,-.32,.293,.005,.009,WOOD)
        box(r,"rule",x+.139*s,1.105,-.099,.006,.007,.366,WOOD)
        for i in range(8):
            z = -.274+.048*i
            for j in range(2):
                w = .032+.017*((i+j*3+s)%4)
                box(r,"entry",x+s*(.164+w/2+.011*j),1.106,z+.013*j,w,.008,.006,INK)
            if (i+s)%4:
                chunk(r,"tally",(x+.092*s,1.107,z),(.009,.008,.032),(0,-15,0),RUST)
    box(r,"ribbon",-.043,1.077,-.099,.021,.01,.423,TILE)
    rod(r,"pencil",(.096,1.116,-.275),(.2,1.116,.019),.012,BRASS,6)
    rod(r,"lead",(.201,1.116,.019),(.209,1.116,.048),.011,WOOD,6,.002)
    rod(r,"band",(.095,1.116,-.276),(.105,1.116,-.249),.014,STEEL,6)
    wire(r,[(.099,1.116,-.269),(.17,1.126,-.326),(.283,1.114,-.328),
         (.342,1.098,-.34),(.377,1.028,-.332),(.447,1.024,-.209),(.465,1.046,-.104)],.005,INK,4)


def desk_lamp(r):
    x,z = .462,-.094
    turn(r,x,z,[(1.02,.101),(1.041,.099),(1.066,.061),(1.089,.024),(1.316,.015)],
         BRASS,12,{1:TILE})
    wire(r,[(x,1.307,z),(x,1.377,z),(.429,1.411,z),(.373,1.411,z),(.333,1.375,z)],.014,BRASS,7)
    prism(r,"shade",[(z+u,1.355+v) for u,v in ((-.115,-.049),(-.084,.022),(-.051,.045),
          (.056,.045),(.091,.018),(.117,-.049))],"x",.206,.432,TILE,{5:BRASS})
    axle(r,.222,.414,1.307,z,.029,AMBER,12)
    for u in (.199,.421):
        axle(r,u,u+.019,1.338,z,.021,BRASS,8)
    drum(r,"chain",.401,-.016,1.191,1.31,.005,STEEL,5)
    drum(r,"pull",.401,-.016,1.169,1.201,.014,WOOD,7)


def keybox(r):
    panel(r,"board",.622,1.23,.331,.552,.42,.055,.029,WOOD)
    for s in SIDES:
        box(r,"stile",.622+.249*s,1.231,.328,.034,.383,.082,RUST)
        box(r,"rail",.622,1.23+.176*s,.33,.495,.036,.083,BRASS)
    for j in range(5):
        x = .435+.093*j
        box(r,"tag",x,1.338,.295,.073,.043,.018,PAPER)
        for i in range(j%3+1):
            box(r,"code",x-.02+.018*i,1.338,.286,.009,.024,.009,NAVY)
        disc(r,x,1.286,.308,.011,-.081,BRASS,6)
        if j==2:
            continue
        loop(r,x,1.26,.253,.03,.039,.006,STEEL,9)
        h = 1.105+.022*(j%3)
        disc(r,x,1.211,.261,.027,-.023,BRASS,8)
        box(r,"key",x,(h+1.21)/2,.248,.014,1.21-h,.015,STEEL)
        box(r,"bit",x+.014,h,.248,.042,.024,.019,BRASS)
    for i in range(4):
        box(r,"back",.442+.119*i,1.226,.359,.081,.276,.014,TILE)
        disc(r,.44+.119*i,1.34,.361,.012,.014,BRASS,6)


def desk_radio(r):
    panel(r,"radio",-.682,1.137,.286,.406,.234,.186,.033,NAVY)
    for s in SIDES:
        disc(r,-.751,1.131,.286+s*.089,.092,s*.019,INK,14)
        for j in range(-3,4):
            box(r,"grille",-.751,1.131+j*.021,.286+s*.11,.164-.009*j*j,.009,.012,ALLOY)
        box(r,"dial",-.562,1.174,.286+s*.094,.118,.053,.019,AMBER)
        for i in range(5):
            box(r,"tick",-.606+.021*i,1.182,.286+s*.105,.006,.027,.009,DARK)
        for x in (-.589,-.528):
            disc(r,x,1.091,.286+s*.088,.026,.037*s,STEEL,8)
    wire(r,[(-.799,1.25,.285),(-.785,1.323,.285),(-.614,1.323,.285),
            (-.597,1.25,.285)],.016,WOOD,6)
    rod(r,"antenna",(-.526,1.251,.31),(-.432,1.447,.31),.009,STEEL,6,.005)


@model((.46,.65,1),7000)
def entry_desk(r):
    slab(r,"counter",0,.942,.043,1.9,.078,.814,.049,WOOD)
    slab(r,"rim",0,.951,.043,1.911,.022,.826,.051,BRASS)
    box(r,"front",0,.502,.338,1.762,.896,.065,NAVY)
    box(r,"kick",0,.063,.323,1.788,.126,.107,RUBBER)
    for s in SIDES:
        x = .839*s
        box(r,"side",x,.49,.038,.086,.924,.613,TILE)
        box(r,"foot",x,.042,.031,.123,.084,.646,ALLOY)
        box(r,"edge",x,.503,.371,.086,.849,.063,ALLOY)
        for y in (.162,.488,.836):
            disc(r,x,y,.396,.019,.018,BRASS,6)
        for j in range(5):
            box(r,"flute",x+.044*s,.499,-.18+j*.109,.014,.729,.023,ALLOY)
    dent(r,-.208,.514,.364,.552,.338,.05,ALLOY)
    panel(r,"vent",.569,.522,.381,.373,.662,.042,.037,TILE)
    for j in range(9):
        box(r,"slot",.57,.304+.053*j,.402,.277,.023,.018,INK)
    for j,(x,y,m) in enumerate(((-.582,.742,PAPER),(-.468,.705,BRASS),(.198,.316,CREAM))):
        chunk(r,"sticker",(x,y,.41),(.114,.129,.034),(0,0,17-19*j),m)
        disc(r,x,y,.425,.039,.009,NAVY,7+j)
        disc(r,x,y,.431,.019,.009,m,6)
    for s in SIDES:
        for i in range(3):
            strip(r,-.331+i*.053,.2 if s<0 else .807,.407,.106,.017*s,.009,STEEL,.023)
    for x in (-.717,.298):
        for y in (.238,.761):
            disc(r,x,y,.388,.013,.036,DARK,6)
    for j in range(2):
        box(r,"bumper",0,.105+j*.036,.383,1.551,.017,.041,ALLOY)
    # Grzejnik żebrowy i taboret po stronie obsługi.
    for x in (-.693,-.34):
        box(r,"shoe",x,.042,.189,.062,.084,.231,DARK)
    for y in (.112,.449):
        axle(r,-.773,-.244,y,.189,.046,ALLOY,8)
    for i in range(8):
        panel(r,"fin",-.72+.058*i,.286,.189,.042,.474,.168,.017,CREAM)
    axle(r,-.269,-.211,.45,.189,.034,BRASS,8)
    wire(r,[(-.224,.442,.189),(-.196,.29,.221),(-.122,.245,.242),(-.078,.271,.314)],.012,INK)
    for j in range(4):
        a = pi/4+j*pi/2
        rod(r,"leg",(.192*cos(a),.011,-.25+.192*sin(a)),(.121*cos(a),.532,-.25+.121*sin(a)),.021,ALLOY,7)
        drum(r,"foot",.192*cos(a),-.25+.192*sin(a),0,.031,.026,RUBBER,8)
    loop(r,0,.191,-.25,.168,.168,.014,BRASS,16,"y")
    turn(r,0,-.25,[(.501,.166),(.539,.194),(.575,.196),(.596,.172)],WOOD,16,{1:BRASS,2:TILE},TILE)
    ledger(r)
    keybox(r)
    desk_radio(r)
    desk_lamp(r)
    turn(r,-.793,-.141,[(1.02,.073),(1.051,.078),(1.287,.074),(1.326,.054),
         (1.333,.063),(1.401,.062)],STEEL,12,{1:TILE,3:INK,4:ALLOY})
    wire(r,[(-.734,1.275,-.143),(-.681,1.261,-.143),(-.681,1.128,-.143),
            (-.73,1.111,-.143)],.011,INK,6)
    slab(r,"inkpad",-.543,1.02,-.106,.186,.033,.24,.016,NAVY)
    for j in range(2):
        x,z = -.553+.029*j,-.163+.111*j
        box(r,"stamp",x,1.071,z,.116,.036,.071,BRASS)
        turn(r,x,z,[(1.085,.024),(1.134,.014),(1.156,.036),(1.189,.028)],WOOD,9)
    turn(r,.737,-.107,[(1.02,.072),(1.043,.089),(1.119,.141),(1.126,.132),
         (1.074,.089)],PAPER,14,{2:BRASS},WOOD)
    for i in range(7):
        a = tau*i/7
        x,z = .737+.084*cos(a),-.107+.084*sin(a)
        axle(r,x-.029,x+.029,1.101,z,.024,(TILE,BRASS,CREAM,NAVY)[i%4],6)
        for s in SIDES:
            rod(r,"twist",(x+.024*s,1.101,z),(x+.046*s,1.108,z),.008,PAPER,5,.021)
    axle(r,.697,.768,1.097,-.108,.027,BRASS,6)
    turn(r,-.063,.31,[(1.02,.102),(1.046,.107),(1.051,.062),(1.063,.087),
         (1.106,.074),(1.14,.033),(1.148,.009),(1.173,.009),(1.177,.027)],
         BRASS,14,{0:INK,2:DARK,6:STEEL},STEEL)


def footprint(r,x,z,angle,m):
    def patch(points):
        prism(r,"print",[(x+u*cos(angle)-v*sin(angle),z+u*sin(angle)+v*cos(angle))
              for u,v in points],"y",.023,.031,m)
    patch([(-.053,-.067),(-.048,-.122),(-.019,-.143),(.036,-.135),(.048,-.079)])
    patch([(-.058,-.014),(-.043,-.055),(-.012,-.056),(-.025,-.008)])
    for i in range(4):
        v = .004+.031*i
        w = .066-.014*(i==3)
        patch([(-w,v),(-.012,v+.008),(-.008,v+.031),(-w,v+.021)])
        patch([(.001,v+.009),(w,v-.007),(w,v+.015),(.005,v+.029)])


@model((.19,1.56,1),3500)
def range_mat(r):
    for i in range(4):
        for j in range(2):
            x,z = (i-1.5)*1.1,(j-.5)*1.6
            m = (NAVY,TILE,NAVY,FABRIC,TILE,NAVY,FABRIC,NAVY)[i*2+j]
            if (i,j)==(3,1):
                prism(r,"corner",[(1.104,.004),(2.2,.004),(2.2,1.338),
                      (1.934,1.6),(1.104,1.6)],"y",0,.026,m)
                loft(r,"curl",[[(u,y,v) for u,v in ((2.2-k,1.331-k),(1.927-k,1.6-k),
                     (1.945-k,1.6-k),(2.2-k,1.349-k))] for y,k in
                     ((.008,0),(.04,.003),(.067,.029),(.059,.068),(.033,.081))],
                     ALLOY,face_mat=lambda k,i: NAVY if i==0 else None)
            else:
                slab(r,"pad",x,0,z,1.092, .026,1.592,.019,m)
    for x in (-1.1,0,1.1):
        for s in SIDES:
            box(r,"tape",x,.026,s*.809,.048,.01,1.553,RUBBER)
    box(r,"splice",0,.026,0,4.369,.01,.062,RUBBER)
    for i in range(16):
        a = i*tau/16
        profile = [(b*cos(a+k*tau/128),b*sin(a+k*tau/128))
                   for b,steps in ((1.279,range(9)),(1.218,range(8,-1,-1))) for k in steps]
        prism(r,"circle",profile,"y",.022,.036,BRASS)
    for s in SIDES:
        box(r,"start",s*.66,.03,0,.052,.013,.602,CREAM)
        for i in range(5):
            box(r,"edge",s*(1.412+.14*i),.026,-1.521,.096,.011,.036,BRASS)
        for j in range(4):
            chunk(r,"stitch",(s*1.1,.028,.79+.151*j),(.202,.012,.05),(0,5*j-7,0),ALLOY)
    for x,z,a,m in ((-.48,-.324,-1.39,DARK),(-.851,.18,-1.74,ALLOY),
                    (.438,.126,1.18,RUBBER),(.805,-.371,1.88,DARK),
                    (-1.502,-.55,-.52,NAVY),(1.721,.698,2.4,ALLOY)):
        footprint(r,x,z,a,m)
    for x,z,a in ((-1.755,.518,13),(.377,-.714,-8),(1.52,-.216,25)):
        chunk(r,"patch",(x,.026,z),(.306,.011,.201),(0,a,0),WOOD)
        for j in range(4):
            u,v = -.094+.055*j,.067
            chunk(r,"stitch",(x+u*cos(radians(a))+v*sin(radians(a)),.033,
                  z+v*cos(radians(a))-u*sin(radians(a))),(.017,.009,.031),(0,a+16,0),CREAM)
    for x,z in ((-1.643,.933),(.207,.594),(-.39,.443),(.414,-1.402),(-1.88,-1.054)):
        for i in range(6):
            w = .073+.056*sin(i*3.89)
            u,v = x+.046*cos(i*4),z+.033*i
            prism(r,"scuff",[(u-w,v),(u,v+.021),(u+w,v+.051),(u,v+.036)],"y",.022,.03,ALLOY)
    # Zgnieciona butelka i ręcznik przy linii bocznej.
    loft(r,"bottle",[[(x,.046+a*.46*sin(i*pi/6),-1.178+a*cos(i*pi/6)) for i in range(12)]
         for x,a in ((1.548,.036),(1.569,.044),(1.602,.042),(1.616,.035),(1.635,.043),
                     (1.724,.043),(1.766,.022),(1.797,.015),(1.801,.021),(1.821,.021))],
         STEEL,top_mat=TILE,face_mat=lambda k,i: (ALLOY,STEEL,ALLOY,ALLOY,CREAM,STEEL,STEEL,TILE,TILE)[k])
    for i in range(2):
        x,z = 1.65+.034*i,-.931+.017*i
        slab(r,"towel",x,.026+i*.016,z,.559-.073*i,.016,.308-.018*i,.033,PAPER if i else FABRIC)
    for j in range(5):
        x = 1.543+j*.013
        box(r,"stripe",x,.058,-.915,.007,.009,.288,TILE)
    for i in range(12):
        box(r,"fringe",1.954,.03,-1.066+.023*i,.064+.023*cos(i),.011,.013,CREAM)


def trolley(r,x,spacing,bottom):
    for s in SIDES:
        box(r,"truck",x,2.104,s*.162,.451,.212,.04,TILE)
        for k in SIDES:
            u = x+.136*k
            disc(r,u,2.164,s*.045,.075,s*.091,ALLOY,10)
            disc(r,u,2.164,s*.127,.027,s*.074,BRASS,6)
    box(r,"yoke",x,2.013,0,.394,.04,.325,DARK)
    box(r,"spreader",x,1.959,0,2*spacing+.087,.09,.092,STEEL)
    box(r,"clamp",x,2.075,-.204,.079,.095,.074,BRASS)
    for k in SIDES:
        u = x+spacing*k
        for i in range(6):
            pitch = (1.922-bottom)/6
            loop(r,u,1.922-(i+.5)*pitch,0,.029,.5*pitch+.006,.009,
                 ALLOY if i%2 else BRASS,6,"x" if i%2 else "z",3)


def silhouette(r,x):
    edge = [(.233,.081),(.225,.633),(.323,.829),(.323,1.301),(.257,1.409),
            (.103,1.442),(.103,1.499),(.143,1.544),(.143,1.718),(.098,1.78)]
    prism(r,"target",[(x+k*w,y) for k in SIDES for w,y in (edge if k<0 else edge[::-1])],
          "z",-.04,.04,STEEL,{2:ALLOY,5:RUST})
    for s in SIDES:
        u = x+.225*s
        box(r,"lug",u,1.423,0,.076,.109,.106,ALLOY)
        disc(r,u,1.398,.049,.018,.02,BRASS,6)
    for i,(y,a) in enumerate(((1.04,.232),(1.04,.192),(1.04,.122),(1.04,.079),(1.633,.072))):
        disc(r,x,y,.036+i*.006,a,.012,(NAVY,ALLOY,BRASS,INK,BRASS)[i],16)
    for j,(u,v) in enumerate(((-.055,1.064),(.031,1.005),(.128,.941),(-.245,1.281),
                    (.049,1.598),(.064,.484),(-.151,.62),(-.031,1.229),(.136,1.177))):
        z = .08 if j<3 or j==4 else .06
        loft(r,"impact",[[(x+u+a*cos(i*pi/4),v+a*sin(i*pi/4),d) for i in range(8)]
             for d,a in ((.035,.037),(z,.029),(z-.009,.016))],ALLOY,top_mat=INK,
             face_mat=lambda k,i: STEEL if i in (0,1,7) else DARK)
    for i in range(4):
        strip(r,x-.216+.118*i,.156,.041,.093,.122,.042,TILE)


def manhole(r):
    y = .991
    for s in SIDES:
        box(r,"lug",.241*s,1.473,0,.09,.136,.078,BRASS)
    for i,(a,m) in enumerate(((.558,RUST),(.522,STEEL),(.49,DARK),(.356,BRASS),(.331,ALLOY),
                               (.211,DARK),(.178,STEEL),(.098,BRASS),(.052,INK))):
        disc(r,0,y,-.066 if i==0 else .058+.011*i,a,.14 if i==0 else .017,m,24 if i<5 else 14)
    for j in range(18):
        t = tau*j/18
        x,v = .432*sin(t),y+.432*cos(t)
        if j%3:
            strip(r,x-.047*sin(t+.38),v-.047*cos(t+.38),.096,.094*sin(t+.38),
                  .094*cos(t+.38),.039,ALLOY,.026)
        else:
            disc(r,x,v,.094,.037,.026,INK,8)
            disc(r,x,v,.116,.021,.014,STEEL,6)
    for j in range(12):
        t = j*pi/6
        strip(r,.235*sin(t),y+.235*cos(t),.123,.067*sin(t),.067*cos(t),.023,NAVY,.013)


def monitor(r,x):
    panel(r,"back",x,1.014,-.203,.667,.553,.267,.083,DARK)
    for i in range(8):
        box(r,"vent",x-.223+.063*i,1.111,-.336,.026,.186,.018,INK)
    panel(r,"case",x,1.03,.026,1.032,.839,.288,.062,WOOD)
    panel(r,"bezel",x-.062,1.047,.169,.84,.708,.07,.081,INK)
    panel(r,"glass",x-.062,1.047,.204,.781,.646,.038,.086,NAVY)
    for i in range(5):
        box(r,"scan",x-.062,1.314-.026*i,.224,.534+.042*i,.009,.009,ALLOY)
    for j in range(3):
        disc(r,x-.093,1.006,.22+.008*j,.181-.054*j,.014,(TILE,CREAM,DARK)[j],14)
    for i in range(7):
        a = i*tau/7+.13
        length = .129+.064*sin(i*4)
        u,v = x+.196, .903
        strip(r,u,v,.228,length*cos(a),length*sin(a),.008,STEEL,.011)
    for i in range(2):
        disc(r,x+.429,1.306-.139*i,.166,.057,.055,DARK,10)
        strip(r,x+.427,1.306-.139*i,.222,.018,.035,.01,CREAM,.009)
    for j in range(7):
        box(r,"slot",x+.427,.771+.036*j,.171,.098,.017,.017,INK)
    disc(r,x+.428,.702,.164,.018,.024,GREEN,8)
    for s in SIDES:
        box(r,"band",x+.341*s,1.44,.021,.071,.074,.308,ALLOY)
        box(r,"shoe",x+.334*s,.609,.013,.128,.043,.249,RUBBER)
    wire(r,[(x+.301,.804,-.201),(x+.474,.543,-.208),(x+.389,.379,-.167),
            (x+.207,.322,-.108),(x+.037,.419,-.091)],.013,INK)
    box(r,"plug",x+.028,.433,-.092,.064,.071,.049,DARK)


def flood(r,x):
    box(r,"arm",x,2.261,.154,.064,.067,.335,ALLOY)
    box(r,"arm",x,2.133,.218,.058,.274,.048,BRASS)
    y,z = 1.941,.226
    rod(r,"can",(x,y+.094,z-.138),(x,y-.046,z+.03),.077,DARK,10,.131)
    rod(r,"lens",(x,y-.04,z+.023),(x,y-.059,z+.048),.109,"mat_neon_white",10)
    for s in SIDES:
        beam(r,"door",(x+.103*s,1.913,.241),(x+.176*s,1.753,.278),.127,.016,ALLOY,up=(1,0,0))
    chunk(r,"visor",(x,2.006,.288),(.238,.017,.123),(-19,0,0),DARK)


@model((.243,.146,1),7000)
def range_rail(r):
    for x in (-2.41,-.754,.937,2.396):
        slab(r,"plate",x,2.549,0,.277,.051,.451,.029,ALLOY)
        for s in SIDES:
            drum(r,"hanger",x,s*.095,2.293,2.566,.026,STEEL,8)
            drum(r,"nut",x,s*.095,2.335,2.386,.044,BRASS,6)
    for y in (2.064,2.317):
        box(r,"flange",0,y,0,5.2,.051,.276,ALLOY)
    box(r,"web",0,2.187,0,5.198,.219,.056,NAVY)
    for x in (-2.554,2.554):
        box(r,"stop",x,2.19,0,.07,.332,.307,BRASS)
    for x,dx,h in ((-1.42,.225,1.475),(0,.241,1.537),(1.37,.341,1.475)):
        trolley(r,x,dx,h)
    silhouette(r,-1.42)
    manhole(r)
    monitor(r,1.37)
    for x in (-.734,.707):
        flood(r,x)
    # Napęd bębna i powrót cięgna po tylnej stronie dwuteownika.
    box(r,"saddle",-2.238,2.006,0,.464,.106,.431,ALLOY)
    axle(r,-2.551,-2.169,1.799,.023,.163,TILE,12)
    for i in range(6):
        x = -2.506+.046*i
        axle(r,x,x+.019,1.799,.023,.18,ALLOY,10)
    panel(r,"gearbox",-2.061,1.823,.012,.259,.346,.421,.038,DARK)
    disc(r,-2.061,1.829,.211,.106,.041,BRASS,12)
    disc(r,-2.061,1.829,.246,.063,.029,STEEL,6)
    for x in (-2.053,2.325):
        disc(r,x,1.86,-.25,.214,.058,RUBBER,14)
        disc(r,x,1.86,-.266,.091,.022,STEEL,8)
    box(r,"bearing",2.325,1.957,-.109,.115,.267,.2,ALLOY)
    wire(r,[(-2.056,1.65,-.221),(-2.211,1.722,-.221),(-2.261,1.87,-.221),
          (-2.209,2.007,-.221),(-2.053,2.074,-.221),(2.325,2.074,-.221),
          (2.477,2.007,-.221),(2.536,1.86,-.221),(2.536,.501,-.221)],.014,BRASS,6)
    box(r,"brake",2.509,1.554,-.224,.139,.225,.188,TILE)
    box(r,"stay",2.505,1.851,-.105,.056,.548,.123,ALLOY)
    turn(r,2.507,-.218,[(0,.079),(.049,.093),(.361,.093),(.424,.073),(.518,.052)],
         ALLOY,10,{0:RUBBER,2:BRASS,3:DARK})
    for y in (.142,.243):
        drum(r,"band",2.507,-.218,y,y+.043,.098,BRASS,10)


def train_wheel(r,s):
    y,z = 1.242,-.314
    profile = ((.682,.084),(.719,.126),(.742,.144),(.771,.233),(.731,.258),
               (.728,.307),(.768,.307),(.781,.279),(.889,.279),(.889,.233),
               (.822,.216),(.793,.137),(.863,.113),(.882,.065))
    loft(r,"wheel",[[(x*s,y+a*cos(i*pi/10),z+a*sin(i*pi/10)) for i in range(20)]
         for x,a in profile],ALLOY,face_mat=lambda k,i: (
             STEEL,DARK,NAVY,DARK,RUST,STEEL,STEEL,ALLOY,STEEL,DARK,NAVY,DARK,BRASS)[k])
    for i in range(8):
        t = i*pi/4
        axle(r,s*.795,s*.845,y+.181*sin(t),z+.181*cos(t),.024,BRASS,6)
    axle(r,s*.892,s*.963,y,z,.105,DARK,12)
    axle(r,s*.957,s*1.022,y,z,.071,BRASS,8)
    axle(r,s*1.098,s*1.148,y,z,.057,ALLOY,12)


def piston(r,x,z):
    y = .103
    axle(r,x-.187,x+.187,y,z,.032,DARK,9)
    axle(r,x-.073,x+.073,y,z,.036,STEEL,9)
    for s in SIDES:
        axle(r,x+s*.098,x+s*.214,y,z,.098,ALLOY,12)
        for u in (.127,.164):
            axle(r,x+s*u,x+s*(u+.015),y,z,.103,DARK,12)
        axle(r,x+s*.206,x+s*.221,y,z,.073,STEEL,10)
        disc(r,x+.197*s,y,z+.079,.022,.024,INK,7)


def padlock(r,x,z):
    wire(r,[(x+u,y,z) for u,y in ((-.102,.174),(-.102,.324),(-.077,.38),
            (-.033,.407),(.043,.407),(.093,.364),(.102,.306),(.102,.161))],.027,STEEL,8)
    slab(r,"lock",x,0,z,.313,.232,.203,.039,BRASS)
    for y in (.026,.167):
        slab(r,"reinforcement",x,y,z,.325,.025,.214,.042,RUST)
    disc(r,x,.109,z+.097,.041,.016,DARK,10)
    disc(r,x,.109,z+.111,.026,.012,ALLOY,8)
    strip(r,x,.091,z+.12,.013,.037,.012,INK,.015)
    for s in SIDES:
        disc(r,x+s*.106,.127,z+.095,.014,.017,STEEL,6)


@model((.69,.494,1),6000)
def range_weights(r):
    for s in SIDES:
        x = .54*s
        box(r,"foot",x,.049,-.286,.103,.098,.874,ALLOY)
        for z in (-.68,.112):
            box(r,"boot",x,.057,z,.13,.114,.119,RUBBER)
        box(r,"post",x,.679,-.407,.085,1.211,.079,TILE)
        for i in range(8):
            disc(r,x,.332+.102*i,-.37,.017,.012,DARK,7)
        for z in (-.639,.075):
            beam(r,"brace",(x,.084,z),(x,.422,-.405),.05,.053,STEEL)
        prism(r,"rest",[(-.447,1.087),(-.447,1.356),(-.368,1.356),(-.368,1.194),
              (-.263,1.194),(-.263,1.261),(-.223,1.261),(-.223,1.132),(-.341,1.087)],
              "x",x-.061,x+.061,BRASS)
        disc(r,x,1.154,-.235,.023,.027,ALLOY,6)
        train_wheel(r,s)
    axle(r,-1.126,1.126,1.242,-.314,.049,STEEL,16)
    for s in SIDES:
        axle(r,s*.244,s*.449,1.242,-.314,.053,RUBBER,10)
        for i in range(3):
            u = s*(.278+.061*i)
            axle(r,u,u+s*.019,1.242,-.314,.058,WOOD,9)
    box(r,"crossbar",0,.167,-.43,1.065,.103,.097,NAVY)
    for z in (-.434,.526):
        slab(r,"stand",0,0,z,.514,.064,.136,.022,ALLOY)
        for s in SIDES:
            box(r,"leg",.168*s,.191,z,.057,.304,.083,TILE)
            drum(r,"nut",s*.224,z,.057,.078,.018,BRASS,6)
    slab(r,"frame",0,.319,.035,.444,.062,1.362,.037,DARK)
    for j in range(3):
        z = -.408+j*.45
        slab(r,"trim",0,.361,z,.465,.067,.441,.047,BRASS)
        slab(r,"seat",0,.382,z,.456,.068,.436,.05,TILE if j!=1 else NAVY)
        for s in SIDES:
            box(r,"welt",s*.184,.45,z,.012,.009,.359,FABRIC)
        for i in range(4):
            box(r,"seam",0,.448,z-.104+i*.071,.327,.011,.007,DARK)
    # Ręcznik przerzucony przez brzeg siedzenia.
    loft(r,"towel",[[(x+u,y+v,z) for u,v in ((-.012,-.01),(.012,.01))
         for z in ((.346,.626) if u<0 else (.626,.346))] for x,y in
         ((-.154,.466),(.179,.467),(.24,.45),(.258,.398),(.266,.195),(.268,.167),(.264,.122))],
         PAPER,face_mat=lambda k,i: TILE if k==4 else None)
    for i in range(8):
        drum(r,"thread",.264,.367+i*.034,.089+.011*sin(i),.13,.006,CREAM,5)
    box(r,"toe",0,.036,.661,.257,.072,.154,ALLOY)
    box(r,"extension",0,.04,.583,.186,.07,.143,DARK)
    for i in range(4):
        box(r,"tread",0,.071,.624+i*.029,.212,.013,.012,RUBBER)
    for j in range(2):
        piston(r,-.771+j*.054,.308+.265*j)
    padlock(r,.521,.493)
    bucket(r,.929,0,-.289,.198,.39)
    turn(r,.927,-.286,[(.039,.109),(.279,.158),(.294,.142)],DARK,10,cap=FABRIC)
    turn(r,.896,.456,[(0,.131),(.018,.138),(.193,.137),(.201,.145),
         (.222,.143),(.222,.119),(.161,.116)],ALLOY,12,{1:NAVY,3:STEEL},PAPER)
    for j in range(4):
        chunk(r,"chalk",(.856+.031*j,.183,.433+.036*cos(j)),(.028,.052,.059),
              (17*j,22,6),PAPER)
    for j in range(5):
        drum(r,"dust",.784+.044*j,.631+.037*cos(j*2),0,.006,.012+.007*sin(j),PAPER,6)
    # Zaciśnięty, skręcony wylot worka z piaskiem.
    x,z = -.858,-.224
    loft(r,"sandbag",[[(x+dx+a*cos(i*pi/7),y+.015*sin(i*3)*(y>0),z+b*sin(i*pi/7))
          for i in range(14)] for y,a,b,dx in ((0,.17,.196,0),(.075,.222,.224,0),
          (.361,.216,.204,.014),(.529,.159,.136,.037),(.602,.048,.053,.08),
          (.661,.042,.044,.081),(.728,.103,.074,.116))],FABRIC,top_mat=RUST,
          face_mat=lambda k,i: WOOD if i%5==1 or k==5 else BRASS if i==4 else None)
    for j in range(2):
        loop(r,x+.08,.615+.022*j,z,.056,.059,.011,CREAM,10,"y")
    wire(r,[(x+.078,.626,z+.051),(x+.144,.561,z+.131),
            (x+.153,.481,z+.164),(x+.166,.422,z+.188)],.009,CREAM,5)
    chunk(r,"patch",(x-.017,.272,z+.209),(.126,.106,.026),(0,0,-13),WOOD)


def symbol(r,x,y,j):
    def badge(pts,m=PAPER,d=.106):
        prism(r,"badge",[(x+.001*u,y+.001*v) for u,v in pts],"z",.09,d,m)
    if j==0:
        wire(r,[(x+u,y+v,.103) for u,v in ((-.041,-.021),(-.084,-.046),
             (-.123,-.026),(-.119,.022),(-.093,.031))],.007,CREAM,5)
        badge([(-67,-29),(-59,19),(-19,41),(35,32),(94,-21),(47,-35),(-12,-38)])
        disc(r,x+.032,y+.034,.099,.026,.014,PAPER,9)
        disc(r,x+.049,y+.006,.103,.009,.013,INK,7)
        disc(r,x+.095,y-.02,.101,.01,.015,INK,6)
    elif j==1:
        loop(r,x+.057,y,.101,.036,.034,.01,PAPER,9)
        badge([(-71,41),(48,41),(38,-36),(23,-49),(-47,-49),(-63,-35)])
        strip(r,x-.075,y-.059,.105,.147,0,.012,CREAM)
        for u in (-.036,.009):
            strip(r,x+u,y+.052,.097,.012,.024,.009,PAPER)
    elif j==2:
        badge([(-67,66),(-19,33),(21,33),(67,66),(64,-17),(24,-53),
               (-21,-53),(-64,-14)])
        for k in SIDES:
            strip(r,x+.021*k,y,.108,.023*k,.012,.014,NAVY,.013)
            for i in SIDES:
                strip(r,x+.049*k,y-.019,.103,.054*k,.012*i,.007,CREAM,.013)
        badge([(-11,-13),(11,-13),(0,-26)],INK,.116)
    elif j==3:
        badge([(8,72),(54,72),(17,18),(59,18),(-43,-74),(-13,-12),(-53,-12)])
    else:
        strip(r,x-.058,y-.061,.099,.089,.1,.029,CREAM,.019)
        badge([(-39,46),(-16,71),(39,41),(76,-1),(68,-37),(18,4),(-4,12)],STEEL,.113)


def trophy(r):
    x = .845
    disc(r,x,1.311,.049,.016,.093,STEEL,7)
    for k in SIDES:
        strip(r,x,1.316,.099,k*.077,-.138,.046,TILE)
        strip(r,x+k*.077,1.178,.099,-k*.063,-.152,.046,CREAM)
    loop(r,x,1.029,.11,.029,.041,.009,STEEL,9)
    # Otwór podkładki pozostaje prześwitem.
    for s in SIDES:
        prism(r,"washer",[(x+s*a*cos(i*pi/10),.899+a*sin(i*pi/10))
              for a,steps in ((.111,range(-5,6)),(.043,range(5,-6,-1))) for i in steps],
              "z",.103,.13,BRASS)
    for i in range(8):
        t = i*pi/4
        disc(r,x+.081*cos(t),.899+.081*sin(t),.127,.011,.01,STEEL,6)
    disc(r,x,.703,.046,.017,.096,BRASS,8)
    loop(r,x,.666,.103,.032,.045,.009,WOOD,9)
    panel(r,"cuff",x,.583,.094,.188,.107,.079,.017,NAVY)
    box(r,"strap",x,.587,.132,.179,.037,.018,BRASS)
    panel(r,"palm",x,.437,.093,.222,.218,.088,.034,WOOD)
    panel(r,"pad",x,.444,.133,.151,.117,.023,.022,RUST)
    for i in range(4):
        u = x+(i-1.5)*.05
        h = (.212,.164,.177,.201)[i]
        rod(r,"finger",(u,.354,.093),(u+.009*(i-1),h,.107),.031,WOOD,7,.021)
        disc(r,u,.363,.118,.023,.024,NAVY,7)
    rod(r,"thumb",(x-.086,.47,.09),(x-.167,.347,.114),.046,WOOD,8,.029)


@model((.243,.209,1),4000)
def range_scores(r):
    panel(r,"door",0,.75,.029,2.2,1.5,.058,.081,TILE)
    panel(r,"window",-.153,.742,.056,1.763,1.352,.027,.063,ALLOY)
    panel(r,"blackboard",-.163,.743,.069,1.718,1.31,.023,.051,INK)
    for x in (-1.047,.669,1.041):
        box(r,"stile",x,.746,.062,.047,1.351,.036,STEEL)
        for y in (.11,.733,1.382):
            disc(r,x,y,.077,.016,.015,BRASS,6)
    for j in range(5):
        y = 1.243-.249*j
        x = -.811+.021*sin(j*4)
        for s in SIDES:
            box(r,"runner",-.802,y+s*.104,.086,.396,.023,.028,BRASS)
        panel(r,"slider",x,y,.089,.336,.191,.02,.018,WOOD)
        for k in SIDES:
            disc(r,x+.146*k,y,.096,.011,.015,RUST,6)
        symbol(r,x,y,j)
        for i in range((5,3,6,2,4)[j]):
            u = -.527+i*.099
            loft(r,"case",[[(u+a*cos(k*pi/4),y+a*sin(k*pi/4),z) for k in range(8)]
                 for a,z in ((.029,.076),(.031,.115),(.036,.129))],BRASS)
            disc(r,u,y,.126,.014,.01,RUST,5)
        for i in range((9,4,11,3,7)[j]):
            u = .063+.046*i+.038*(i//5)
            strip(r,u,y-.063+.01*sin(i),.083,.014*cos(i+j),.123+.018*sin(j+i),.014,PAPER,.012)
            if i%5==4:
                strip(r,u-.21,y-.057,.091,.231,.103,.014,CREAM,.01)
        if j<4:
            box(r,"rule",.014,y-.126,.081,1.143,.007,.008,ALLOY)
    trophy(r)
    for s in SIDES:
        box(r,"arm",s*.478,1.482,.066,.056,.141,.096,DARK)
        box(r,"socket",s*.478,1.548,.092,.084,.093,.106,STEEL)
    box(r,"shade",0,1.583,.079,1.158,.034,.146,NAVY)
    axle(r,-.449,.45,1.537,.099,.032,AMBER,12)


if __name__=="__main__":
    H.export = export
    H.main()
