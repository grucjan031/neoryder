"""Wagon Teo w Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_home.py -- [--only kz_home_wagon]
"""
import sys
from math import cos, sin, tau, pi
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
H.PREVIEWS = REPO/"artifacts/models/kz_home"
model = H.model
hall_export = H.export


def export(name, preview):
    record = hall_export(name, preview)
    lo, hi = record["bounds"][2]
    record["bounds"][2] = (-hi,-lo)
    if preview and name == "kz_home_wagon":
        scene = H.bpy.context.scene
        camera = scene.camera
        H.bpy.data.objects[name].rotation_quaternion.identity()
        H.bpy.context.view_layer.update()
        camera.data.type = "PERSP"
        camera.data.clip_start = .025
        scene.render.resolution_x = 1080
        scene.render.resolution_y = 640
        for suffix,eye,target,lens in (
            ("inside",(-5.83,2.41,.26),(1.2,2.16,-.16),16),
            ("entry",(2.75,2.23,-3.45),(1.16,1.97,-.24),25),
            ("rear",(-2.87,2.38,-.46),(-6.34,2.04,.1),26),
        ):
            camera.location = H.ba._city_point(eye)
            delta = H.ba._city_point(target)-camera.location
            camera.rotation_euler = delta.to_track_quat("-Z","Y").to_euler()
            camera.data.lens = lens
            scene.render.filepath = str(H.PREVIEWS/(name+"_"+suffix+".png"))
            H.bpy.ops.render.render(write_still=True)
    return record


def turn(r,x,z,levels,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y,z+a*sin(tau*i/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def axle(r,x,u,y,z,a,m,n=10):
    rod(r,"axle",(x,y,z),(u,y,z),a,m,n)


def hoop(r,x,y,z,w,h,t,m,axis="z",n=12,sides=4):
    pts = []
    for i in range(n+1):
        a = i*tau/n
        u,v = w*cos(a),h*sin(a)
        pts.append({"x":(x,y+v,z+u),"y":(x+u,y,z+v),"z":(x+u,y+v,z)}[axis])
    wire(r,pts,t,m,sides)


def chassis(r):
    # Podwozie, rozstaw osi i przekrój pudła jak w kz_station.wagon.
    box(r,"underframe",0,.742,0,12.769,.314,1.84,INK)
    for i,m in enumerate((ALLOY,DARK,NAVY)):
        box(r,"battery",(i-1)*1.83,.5,0,1.766,.39,1.71,m,.041)
    for k in SIDES:
        box(r,"bogie",4.56*k,.47,0,2.46,.36,1.729,DARK)
        for x in (4.56*k-.767,4.56*k+.767):
            rod(r,"axle",(x,.34,-1.02),(x,.34,1.02),.113,ALLOY,8)
            for s in SIDES:
                disc(r,x,.34,.794*s,.34,.197*s,STEEL,16)
                disc(r,x,.34,.98*s,.271,.05*s,INK,12)
                disc(r,x,.34,1.019*s,.132,.093*s,BRASS,8)
        box(r,"shank",6.492*k,.708,0,.445,.182,.256,STEEL)
        box(r,"knuckle",6.665*k,.72,.041,.17,.26,.471,ALLOY,.03)
        for s in SIDES:
            panel(r,"link",4.56*k,.465,s*1.069,2.246,.191,.079,.065,ALLOY)
            for j in range(3):
                box(r,"spring",4.56*k,.548+.081*j,s*.975,.59,.056,.235,STEEL)
    box(r,"deck",0,.879,0,12.93,.074,2.484,NAVY)
    for j in range(13):
        z = (j-6)*.176
        cut = -3.2+1.62*(j*3%5)
        for a,b in ((-6.35,cut-.003),(cut+.003,6.35)):
            box(r,"plank",(a+b)/2,.931,z,b-a,.038,.171,WOOD if (j+int(b))%6 else RUST)

    for s in SIDES:
        box(r,"edging",0,.932,1.156*s,12.7,.027,.031,BRASS)


def side_window(r,x,s,i):
    for k in SIDES:
        box(r,"jamb",x+k*.784,2.375,s*1.213,.068,.95,.105,BRASS)
        box(r,"gasket",x+k*.783,2.375,s*1.269,.058,.918,.023,INK)
        box(r,"liner",x+k*.788,2.375,s*1.161,.077,.937,.039,WOOD)
        box(r,"rail",x,2.375+k*.451,s*1.204,1.509,.052,.101,BRASS)
        for y in (1.974,2.776):
            disc(r,x+k*.787,y,s*1.145,.014,-s*.014,BRASS,6)
    box(r,"sill",x,1.913,s*1.147,1.749,.062,.093,WOOD)
    box(r,"trim",x,1.907,s*1.104,1.691,.021,.017,BRASS)
    if (i,s) in ((0,-1),(3,1)):
        axle(r,x-.766,x+.766,2.753,s*1.197,.043,FABRIC)
        box(r,"blind",x,2.578,s*1.171,1.458,.394,.021,FABRIC)
        for j in range(3):
            box(r,"seam",x,2.409+j*.024,s*1.17,1.46,.011,.033,CREAM if j==1 else TILE)
        axle(r,x-.74,x+.74,2.38,s*1.172,.019,BRASS,8)
        wire(r,[(x,2.382,s*1.17),(x,2.222,s*1.162)],.007,WOOD)
        hoop(r,x,2.188,s*1.162,.036,.038,.009,BRASS,n=8)
    if (i,s)==(1,1):
        strip(r,x-.921,2.159,s*1.126,1.842,.443,.201,WOOD,.053)
        strip(r,x-.837,2.207,s*1.099,1.32,.314,.013,RUST,.012)
        for k in SIDES:
            for h in (-.05,.05):
                disc(r,x+k*.841,2.38+k*.202+h,1.109,.017,-.022,ALLOY,6)
    for j in range(3):
        box(r,"rib",x,1.285+j*.21,1.25*s,1.818,.083,.045,TILE)
        disc(r,x-.724+j*.727,3.167,s*1.293,.021,s*.023,STEEL,6)
    for j in range(4):
        disc(r,x-.96,1.253+j*.603,(1.204 if j>1 else 1.23)*s,.024,.044*s,STEEL,5)
    for j in range(5):
        box(r,"batten",x+(j-2)*.404,1.478,s*1.154,.025,.75,.03,RUST)
    panel(r,"plate",x,2.994,s*1.159,.545,.151,.041,.032,NAVY)
    for k in SIDES:
        disc(r,x+.222*k,2.994,s*1.144,.015,-.016*s,BRASS,6)
    for j in range(3):
        box(r,"dash",x-.121+.117*j,2.996,s*1.136,.069 if i!=j else .108,.021,.012,CREAM)


def leaves(r,s):
    for k in SIDES:
        x = 1.15+k*(1.056 if s<0 else .35)
        z = -1.337 if s<0 else 1.214
        d = .061 if s<0 else .139
        m = TILE if k<0 else NAVY
        for a,b in ((.95,1.994),(2.767,3.01)):
            box(r,"leaf",x,(a+b)/2,z,.694,b-a,d,m)
        for j in SIDES:
            box(r,"stile",x+j*.297,2.38,z,.1,.79,d-.008,m)
            box(r,"seal",x+j*.256,2.38,z,.04,.814,d+.017,STEEL)
            box(r,"rim",x,2.38+j*.37,z,.483,.05,d+.018,STEEL)
        box(r,"edge",x-.34*k,1.977,z,.017,2.042,d+.009,RUBBER)
        for j in range(4):
            box(r,"vent",x,1.217+j*.081,z+s*d/2,.488,.034,.023,DARK)
        box(r,"grip",x-.24*k,1.781,z+s*(d/2+.015),.042,.266,.055,BRASS)
        if s>0:
            panel(r,"poster",x,1.459,1.14,.457,.619,.021,.012,FABRIC)
            for j in SIDES:
                box(r,"clip",x,1.459+j*.302,1.127,.534,.029,.03,BRASS)
            for j in range(4):
                strip(r,x-.13,1.347+j*.066,1.128,.221+.052*sin(j),0,.017,CREAM)
    box(r,"track",1.15,3.061,s*1.274,2.991,.112,.214,ALLOY)
    box(r,"runner",1.15,3.054,s*1.382,2.886,.035,.019,INK)
    box(r,"step",1.15,.85,1.249*s,2.144,.082,.297,STEEL)
    box(r,"threshold",1.15,.92,1.271*s,1.4,.06,.27,STEEL)
    for j in range(5):
        box(r,"tread",.61+j*.27,.917,s*1.405,.163,.019,.01,DARK)


def side_wall(r,s):
    centers = (-5.38,-3.244,-1.129,3.184,5.313)
    for a,b in ((-6.437,.438),(1.862,6.437)):
        x,w = (a+b)/2,b-a
        box(r,"skirt",x,1.402,s*1.209,w,.994,.066,NAVY)
        box(r,"wainscot",x,1.419,s*1.175,w,.945,.044,WOOD)
        for y,h,z,d,m in ((.965,.167,1.293,.163,RUBBER),(1.065,.053,1.286,.127,STEEL),
                          (1.906,.088,1.245,.108,BRASS),(1.047,.17,1.142,.052,RUST),
                          (1.826,.056,1.146,.035,BRASS)):
            if s<0 and y<1.1:
                offset = .705*(1 if a>0 else -1)
                box(r,"belt",x+offset/2,y,z*s,w-.717,h,d,m)
            else:
                box(r,"belt",x,y,z*s,w,h,d,m)
        edge = a
        for i,u in enumerate(centers):
            if a<u<b:
                v = u-.773
                box(r,"pier",(edge+v)/2,2.375,1.202*s,v-edge,.974,.065,TILE)
                box(r,"lining",(edge+v)/2,2.375,1.17*s,v-edge,.99,.029,CREAM)
                edge = u+.773
                side_window(r,u,s,i)
        box(r,"pier",(edge+b)/2,2.375,1.202*s,b-edge,.974,.065,TILE)
        box(r,"lining",(edge+b)/2,2.375,1.17*s,b-edge,.99,.029,CREAM)
        box(r,"header",x,3.016,s*1.193,w,.374,.066,TILE)
        box(r,"fascia",x,3.017,s*1.165,w,.378,.037,CREAM)
    for k in SIDES:
        box(r,"doorpost",1.15+k*.734,1.977,s*1.216,.068,2.059,.174,ALLOY)
        box(r,"trim",1.15+k*.778,2.02,s*1.139,.046,2.151,.041,BRASS)
    box(r,"lintel",1.15,3.105,s*1.182,1.42,.21,.091,CREAM)
    for y,h,z,w,m in ((3.17,.102,1.248,.101,ALLOY),(3.263,.043,1.326,.054,CREAM)):
        box(r,"belt",0,y,z*s,12.92,h,w,m)
    for x,y,m in ((-4.77,1.471,ALLOY),(4.238,1.312,TILE)):
        panel(r,"repair",x,y,1.272*s,.536,.331,.049,.042,m)
        for k in SIDES:
            disc(r,x+.202*k,y+.097*k,s*1.29,.024,s*.022,STEEL,6)
    for x in (-5.85,-1.728,2.77,5.145):
        for j in range(3):
            strip(r,x+j*.083,1.881,s*1.3,.131-j*.031,.042,.018,RUST)
    box(r,"socket",-5.99,3.021,1.286*s,.228,.296,.183,DARK)
    for x in (-2.798,-.388):
        box(r,"clip",x,3.183,s*1.308,.094,.11,.088,BRASS)
    wire(r,[(-5.99,3.08,1.353*s),(-5.31,2.904,1.371*s),(-4.51,2.863,1.364*s),
            (-3.82,2.926,1.361*s),(-2.798,3.209,1.306*s),(-1.994,3.04,1.363*s),
            (-1.107,3.007,1.37*s),(-.388,3.191,1.314*s)],.024,RUBBER,6)
    leaves(r,s)


def end_walls(r):
    # Harmonijka przejścia po przeciwnej stronie niż okno maszynisty.
    box(r,"rear",-6.4,2.041,0,.104,2.33,2.39,TILE)
    box(r,"boot",-6.559,2.126,0,.243,2.156,1.79,INK)
    for j in range(4):
        box(r,"fold",-6.488-.07*j,2.11,0,.048,2.329,1.949,RUBBER,.019)
    box(r,"passage",-6.712,2.164,0,.044,2.233,1.695,ALLOY)
    box(r,"seal",-6.738,2.172,0,.024,2.07,1.482,INK)
    box(r,"door",-6.34,2,0,.042,2.102,1.12,NAVY)
    box(r,"glass",-6.314,2.407,0,.017,.687,.742,INK)
    for k in SIDES:
        box(r,"stile",-6.324,2.035,k*.59,.043,2.17,.064,BRASS)
        box(r,"seal",-6.312,2.407,k*.391,.023,.765,.045,STEEL)
        box(r,"rim",-6.311,2.407+.36*k,0,.021,.044,.749,STEEL)
        for y,h,m in ((1.425,.947,WOOD),(2.548,1.298,CREAM)):
            box(r,"panel",-6.343,y,.885*k,.031,h,.544,m)
    box(r,"handle",-6.311,1.849,.37,.022,.042,.216,BRASS)
    for i in range(6):
        box(r,"vent",-6.313,1.217+i*.058,0,.019,.027,.598,ALLOY)
    for y,h,m in ((1.411,1.037,NAVY),(3.069,.274,TILE)):
        box(r,"end",6.403,y,0,.12,h,2.38,m)
        box(r,"liner",6.343,y,0,.023,h-.012,2.325,WOOD if m==NAVY else CREAM)
    for s in SIDES:
        box(r,"pillar",6.402,2.424,s*1.04,.115,1.032,.3,TILE)
        box(r,"pillar",6.344,2.424,s*1.039,.028,1.049,.276,CREAM)
        box(r,"jamb",6.4,2.425,s*.879,.154,1.059,.058,BRASS)
        box(r,"sash",6.4,2.425+s*.503,0,.155,.056,1.72,BRASS)
        box(r,"bumper",6.534,1.045,s*.814,.201,.217,.59,RUBBER,.036)
        axle(r,6.451,6.557,1.484,s*.792,.237,ALLOY,16)
        axle(r,6.55,6.594,1.484,s*.792,.197,INK,16)
        axle(r,6.586,6.607,1.484,s*.792,.147,AMBER,16)
        for j in (-1,0,1):
            box(r,"guard",6.611,1.484+j*.087,s*.792,.048,.019,.359,STEEL)
    box(r,"grille",6.47,1.44,0,.067,.655,.881,TILE)
    for j in range(7):
        box(r,"vent",6.508,1.235+j*.066,0,.028,.028,.714,DARK)


def canopy(r):
    roof = [(-1.32,3.209),(1.32,3.209),(1.32,3.31),(1.156,3.414),(.925,3.6),
            (-.925,3.6),(-1.156,3.414),(-1.32,3.31)]
    prism(r,"roof",roof,"x",-6.73,6.73,NAVY)
    box(r,"ceiling",0,3.218,0,12.959,.036,2.439,CREAM)
    for s in SIDES:
        for j in range(2):
            box(r,"moulding",0,3.198,s*(.337+j*.586),12.71,.024,.042,WOOD)
        axle(r,-6.339,6.336,3.177,s*.72,.018,BRASS,8)
        for j in range(8):
            x = (-5.38,-3.88,-2.36,-.84,.68,2.2,3.8,5.24)[j]
            # Pętle odłożone na płasko pod stropem, poza wolnym prześwitem.
            wire(r,[(x+u,3.164,s*(.72+v)) for u,v in
                 ((-.031,0),(-.078,-.119),(-.073,-.147),(.073,-.147),(.078,-.119),(.031,0))],
                 .012,RUST,4)
            axle(r,x-.069,x+.069,3.164,s*.573,.014,WOOD,5)
            box(r,"strap",x,3.176,s*.72,.092,.049,.048,DARK)
            box(r,"bracket",x+.289,3.185,s*.72,.063,.055,.061,BRASS)
    for j in range(6):
        x = -5.875+j*2.35
        prism(r,"arch",[(-1.168,3.205),(1.168,3.205),(1.168,3.067),(1.1,3.15),
              (.884,3.173),(.427,3.185),(-.427,3.185),(-.884,3.173),(-1.1,3.15),(-1.168,3.067)],
              "x",x-.036,x+.036,WOOD)
    for j in range(5):
        x = (j-2)*2.35
        turn(r,x,0,[(3.154,.17),(3.159,.18),(3.172,.194),(3.175,.226),(3.19,.226),(3.204,.246)],
             BRASS,14,{0:DARK,1:BRASS,4:NAVY},DARK)
        drum(r,"light",x,0,3.15,3.165,.167,AMBER if j%2 else "mat_neon_white",14,.177)
    for x in (-3.092,3.092):
        drum(r,"fan",x,0,3.178,3.207,.229,INK,16)
        for j in range(5):
            a = tau*j/5
            prism(r,"vane",[(x+u*cos(a)-v*sin(a),u*sin(a)+v*cos(a))
                  for u,v in ((.025,-.013),(.148,-.07),(.193,-.041),(.181,.032),(.043,.024))],
                  "y",3.163,3.185,ALLOY)
        drum(r,"motor",x,0,3.151,3.193,.051,BRASS,10)
        hoop(r,x,3.171,0,.207,.207,.013,STEEL,"y",16)


@model((.58,.27,-1),16000)
def home_wagon(r):
    chassis(r)
    end_walls(r)
    for s in SIDES:
        side_wall(r,s)
    canopy(r)
    panel(r,"brake",-.063,2.541,1.149,.236,.405,.037,.036,ALLOY)
    disc(r,-.063,2.64,1.136,.064,-.025,BRASS,10)
    strip(r,-.063,2.64,1.114,.035,-.19,.039,STEEL,.019)
    box(r,"pull",-.028,2.45,1.113,.186,.039,.025,RUST)
    wire(r,[(.05,2.447,1.115),(.094,2.328,1.116),(.124,2.37,1.161)],.005,INK,4)
    disc(r,.093,2.33,1.124,.029,-.021,BRASS,7)




def pad(r,x,y,z,w,h,d,m):
    rings = []
    for t,b in ((0,.019),(.27,0),(.78,.005),(1,.028)):
        a,c = w/2-b,d/2-b
        f = min(.043,a*.45,c*.45)
        rings.append([(x+u,y+t*h,z+v) for u,v in
             ((-a+f,-c),(a-f,-c),(a,-c+f),(a,c-f),(a-f,c),(-a+f,c),(-a,c-f),(-a,-c+f))])
    loft(r,"pad",rings,m,face_mat=lambda k,i: RUST if k==0 else None)


def cup(r,x,y,z,s=1,m=PAPER):
    turn(r,x,z,[(y,.041),(y+.011,.048),(y+.102,.054),(y+.108,.051),
               (y+.108,.045),(y+.077,.042)],m,10,{3:BRASS,4:CREAM},RUST)
    wire(r,[(x+s*u,y+h,z) for u,h in ((.047,.082),(.079,.081),(.092,.066),
         (.089,.04),(.073,.026),(.043,.024))],.009,m,5)


def speedometer(r,z,angle,a):
    # U i V biegną po pochyłym pulpicie. N jest normalną tarczy.
    def p(u,v,n):
        return (.236+.6*v-.8*n,1.103+.8*v+.6*n,z+u)
    for n,b,m in ((0,1,INK),(.023,.92,BRASS),(.033,.813,PAPER)):
        rod(r,"gauge",p(0,0,n-.011),p(0,0,n+.013),b*a,m,20)
    for j in range(-6,7):
        t = j*.346
        def at(b,n):
            return p(b*a*sin(t),b*a*cos(t),n)
        beam(r,"tick",at(.57 if j%3==0 else .645,.047),at(.77,.047),
             .009 if j%3==0 else .005,.008,NAVY,up=(-.8,.6,0))
    rod(r,"pointer",p(0,0,.052),p(.68*a*sin(angle),.68*a*cos(angle),.052),.007,RUST,5,.003)
    rod(r,"pin",p(0,0,.042),p(0,0,.064),.015,INK,8)


@model((-1,.63,.39),5000)
def home_desk(r):
    for s in SIDES:
        z = s*.598
        slab(r,"foot",.015,0,z,.815,.076,.469,.056,INK)
        slab(r,"locker",.016,.063,z,.727,.82,.427,.048,TILE)
        for j in range(3):
            y = .212+.239*j
            box(r,"drawer",-.351,y,z,.035,.212,.313,WOOD)
            wire(r,[(-.365,y+.036,z-.082),(-.406,y+.036,z-.073),
                    (-.406,y+.036,z+.073),(-.365,y+.036,z+.082)],.012,BRASS,6)
            box(r,"index",-.371,y-.036,z,.014,.042,.127,CREAM)
        for j in range(6):
            box(r,"louver",.121,.506+j*.047,s*.815,.308,.024,.016,NAVY)
    box(r,"back",.312,.48,0,.122,.786,.838,ALLOY)
    axle(r,.118,.313,.203,0,.048,STEEL)
    disc(r,.121,.203,-.405,.038,.81,BRASS)
    slab(r,"valance",0,.843,0,.872,.054,1.668,.055,NAVY)
    slab(r,"veneer",0,.891,0,.9,.049,1.7,.054,WOOD)
    box(r,"edge",-.444,.916,0,.011,.021,1.557,BRASS)
    prism(r,"console",[(.101,.93),(.341,1.25),(.419,1.25),(.433,.93)],"z",-.492,.49,TILE)
    for s in SIDES:
        prism(r,"cheek",[(.094,.933),(.326,1.242),(.411,1.242),(.423,.933)],
              "z",*sorted((s*.48,s*.516)),BRASS)
    for z,a,b in ((-.306,-.701,.12),(0,.345,.151),(.306,1.148,.12)):
        speedometer(r,z,a,b)
    for i in range(8):
        z = -.44+.078*i
        drum(r,"socket",.051,z,.934,.959,.032,DARK,10)
        drum(r,"bulb",.051,z,.953,.978,.023,AMBER if i in (0,1,5) else GREEN,10,.018)
        box(r,"label",.005,.944,z,.021,.01,.057,CREAM)
    # Płaskie pole korby, oś na wierzchu mosiężnego pierścienia.
    turn(r,-.12,.3,[(.935,.166),(.953,.166),(.969,.151),(.969,.091),(.98,.084)],
         BRASS,32,{0:INK,2:NAVY},DARK)
    for i in range(21):
        a = (i-10)*.222
        def notch(b):
            return (-.12-b*cos(a),.971,.3+b*sin(a))
        beam(r,"division",notch(.101 if i%5==0 else .121),notch(.143),.01,.009,
             BRASS if i%5 else PAPER)
    for j in range(3):
        z = -.213+j*.098
        drum(r,"switch",-.339,z,.933,.957,.032,BRASS,10)
        rod(r,"toggle",(-.339,.955,z),(-.352+.034*(j==2),1.01,z),.012,INK,7,.017)
    # Giętka szyja, mikrofon z poprzecznymi szczelinami.
    drum(r,"stand",.181,-.59,.938,.981,.054,ALLOY,10)
    wire(r,[(.181,.97,-.59),(.174,1.081,-.59),(.139,1.153,-.59),
            (.076,1.189,-.59),(-.034,1.192,-.59)],.018,BRASS,8)
    for j in range(4):
        axle(r,.008+j*.025,.02+j*.025,1.191,-.59,.023,INK,7)
    axle(r,-.029,-.124,1.192,-.59,.054,INK,12)
    axle(r,-.075,-.089,1.192,-.59,.058,BRASS,12)
    for j in range(-2,3):
        box(r,"grille",-.125,1.192+j*.016,-.59,.01,.006,.082-.011*abs(j),STEEL)
    turn(r,-.276,-.695,[(.94,.087),(.961,.087),(.974,.059),(.988,.091),
         (1.021,.075),(1.04,.037),(1.041,.014),(1.065,.014),(1.07,.03),(1.08,.03)],
         BRASS,14,{0:DARK,1:INK,5:STEEL})
    cup(r,-.256,.94,.691,-1)
    # Kieszonkowy rozkład, zszywki i zakładka.
    slab(r,"cover",-.206,.94,-.401,.333,.016,.25,.016,NAVY)
    slab(r,"pages",-.201,.953,-.406,.306,.014,.219,.009,PAPER)
    for j in range(7):
        box(r,"row",-.299+j*.036,.969,-.409,.007,.008,.158-.021*(j%3),ALLOY)
    box(r,"bookmark",-.346,.961,-.491,.169,.007,.019,TILE)
    # Zdjęcie rodziny na podpórce.
    slab(r,"foot",.319,.937,.672,.151,.018,.267,.015,DARK)
    box(r,"frame",.297,1.053,.672,.032,.221,.28,BRASS)
    box(r,"photo",.279,1.053,.672,.012,.191,.247,CREAM)
    for z,h,m in ((.596,.12,TILE),(.68,.079,RUST),(.742,.133,NAVY)):
        prism(r,"portrait",[(z-.036,.961),(z-.03,.949+h),(z,.966+h),
              (z+.029,.946+h),(z+.038,.961)],"x",.263,.277,m)
        axle(r,.26,.277,.974+h,z,.022,m,10)


@model((.95,.85,.58),600)
def home_lever(r):
    turn(r,0,0,[(0,.089),(.017,.089),(.033,.071),(.064,.061),(.085,.061),(.104,.043)],
         BRASS,12,{0:ALLOY,2:DARK,4:STEEL})
    prism(r,"crank",[(-.062,0),(-.05,.148),(-.036,.19),(.036,.19),(.05,.148),(.062,0)],
          "y",.061,.094,TILE)
    box(r,"inset",0,.094,.107,.026,.008,.083,BRASS)
    drum(r,"nut",0,0,.1,.118,.029,INK,6)
    box(r,"slot",0,.118,0,.036,.007,.008,STEEL)
    turn(r,0,.171,[(.054,.031),(.067,.043),(.102,.043),(.112,.028),(.128,.026),
          (.144,.038),(.198,.049),(.22,.047),(.235,.032),(.24,.018)],
         BRASS,12,{1:NAVY,3:STEEL,5:WOOD,6:WOOD})


@model((.76,.46,1),1200)
def home_stool(r):
    turn(r,0,0,[(0,.23),(.031,.23),(.058,.17),(.069,.084),(.094,.071),(.273,.063),
          (.293,.07),(.316,.07),(.32,.048),(.377,.048),(.389,.181)],
         ALLOY,12,{0:INK,2:TILE,4:NAVY,6:BRASS,8:STEEL})
    for i in range(4):
        drum(r,"bolt",.157*cos(i*pi/2),.157*sin(i*pi/2),.044,.064,.019,BRASS,6)
    pad(r,0,.38,.027,.48,.1,.466,TILE)
    for s in SIDES:
        beam(r,"support",(s*.153,.388,-.098),(s*.153,.349,-.199),.027,.031,STEEL)
        beam(r,"support",(s*.153,.349,-.199),(s*.153,.844,-.217),.031,.031,STEEL)
    panel(r,"back",0,.797,-.197,.451,.329,.082,.051,WOOD)
    panel(r,"leather",0,.792,-.147,.413,.29,.066,.048,TILE)
    for i in range(3):
        for j in (-1,1):
            disc(r,.14*(i-1),.794+.063*j,-.12,.012,.011,BRASS,6)
    for i in range(4):
        strip(r,-.154+.014*i,.672,-.114,.011,.027+.01*sin(i),.006,WOOD,.008)
    for i in range(6):
        x = -.028+i*.034
        z = -.099-.007*(i%2)
        h = .679+.013*sin(i*1.52)
        prism(r,"terry",[(z,h),(z,.94),(-.134,.98),(-.249,.98),(-.251,.788),
              (-.236,.788),(-.235,.957),(-.147,.957),(-.115,.934),(-.115,h)],
              "x",x-.017,x+.017,CREAM if i%3 else PAPER)
        box(r,"hem",x,h+.03,z,.034,.016,.011,FABRIC)
        box(r,"fringe",x,h,z-.005,.018,.039,.012,CREAM)




def kettle(r,x,y,z,m,s=1):
    turn(r,x,z,[(y,.079),(y+.019,.104),(y+.076,.118),(y+.133,.096),(y+.156,.067),
                (y+.159,.076),(y+.172,.069),(y+.183,.022),(y+.2,.018),(y+.213,.029)],
         m,14,{0:ALLOY,4:INK,5:BRASS,7:WOOD,8:BRASS},WOOD)
    wire(r,[(x+s*u,y+h,z) for u,h in ((.08,.099),(.122,.141),(.121,.223),
         (.072,.271),(-.072,.271),(-.118,.22),(-.119,.157),(-.083,.095))],.012,ALLOY,6)
    axle(r,x-.076,x+.076,y+.271,z,.02,WOOD,9)
    loft(r,"spout",[[(x+s*(u+a*sin(i*pi/4)*.69),y+h-a*sin(i*pi/4)*.73,z+.7*a*cos(i*pi/4))
          for i in range(8)] for u,h,a in ((.085,.052,.044),(.156,.091,.029),
          (.196,.149,.023),(.206,.159,.029))],m,top_mat=INK,face_mat=lambda k,i: BRASS if k==2 else None)


def tea_glass(r,x,z,s):
    turn(r,x,z,[(.72,.049),(.73,.05),(.747,.037),(.752,.047),(.815,.046),(.827,.049),
          (.831,.043),(.872,.043),(.873,.037),(.859,.037)],BRASS,10,
          {1:DARK,3:ALLOY,6:CREAM,7:PAPER,8:WOOD},RUST)
    for i in range(8):
        a = i*tau/8
        drum(r,"filigree",x+.045*cos(a),z+.045*sin(a),.748,.824,.006,BRASS,4)
    wire(r,[(x+s*u,y,z) for u,y in ((.039,.814),(.073,.826),(.085,.804),
            (.076,.777),(.04,.762))],.008,BRASS,5)


@model((.38,.73,1),5000)
def home_booth(r):
    for s in SIDES:
        x = .764*s
        slab(r,"plinth",x,0,0,.512,.093,.751,.036,NAVY)
        slab(r,"locker",x,.083,0,.475,.25,.718,.025,WOOD)
        panel(r,"hatch",x,.201,.364,.394,.174,.034,.023,TILE)
        for j in range(4):
            box(r,"vent",x,.151+.031*j,.381,.247,.012,.014,DARK)
        slab(r,"apron",x,.309,0,.558,.048,.84,.042,BRASS)
        pad(r,x-s*.05,.349,.002,.473,.101,.826,TILE)
        prism(r,"back",[(s*u,y) for u,y in ((.904,.322),(.999,.31),(1.05,1.003),
              (.99,1.027),(.943,.965))],"z",-.416,.416,WOOD)
        for j in range(6):
            z = -.3375+j*.135
            prism(r,"tuft",[(s*u,y) for u,y in ((.883,.437),(.933,.408),(.994,.969),
                  (.941,1.003),(.898,.984),(.841,.541),(.852,.473))],"z",z-.066,z+.066,
                  TILE if j!=4 or s<0 else FABRIC)
            axle(r,s*.872,s*.855,.69,z,.019,BRASS,7)
        disc(r,s*.99,1.015,-.42,.035,.84,BRASS,9)
        for j in range(3):
            strip(r,s*.949,.498+j*.112,.414,.021*s,.039,.009,RUST)
        for j in range(5):
            box(r,"piping",s*.481,.404,(j-2)*.14,.015,.022,.113,WOOD)
        for j in range(4):
            disc(r,x-.157+.104*j,.27,.377,.01,.014,BRASS,6)
    turn(r,0,-.067,[(0,.202),(.033,.202),(.069,.085),(.111,.072),(.596,.06),
         (.631,.097),(.669,.197)],TILE,12,{0:ALLOY,2:BRASS,4:BRASS})
    slab(r,"rim",0,.66,0,.776,.045,.831,.05,BRASS)
    slab(r,"table",0,.696,0,.753,.024,.809,.048,WOOD)
    # Pionki w połowie partii. Dwa kapsle na sobie oznaczają damkę.
    slab(r,"board",-.048,.72,.155,.454,.015,.454,.014,INK)
    box(r,"maple",-.048,.738,.155,.424,.012,.424,CREAM)
    for i in range(8):
        for j in range(i%2,8,2):
            x,z = -.2335+.053*i,-.0305+.053*j
            box(r,"walnut",x,.744,z,.053,.008,.053,RUST)
            if (i,j) in ((0,0),(0,6),(1,3),(2,6),(3,3),(4,2),(4,6),(5,5),(6,2),(7,1),(7,7)):
                for k in range(2 if (i,j)==(4,2) else 1):
                    y = .748+.014*k
                    drum(r,"cap",x,z,y,y+.014,.022,BRASS if i<4 else STEEL,9,.019)
                    if not k and (i,j)!=(4,2):
                        drum(r,"seal",x,z,y+.011,y+.018,.013,TILE if i<4 else NAVY,6)
    kettle(r,-.023,.72,-.245,PAPER,-1)
    tea_glass(r,-.281,-.145,-1)
    tea_glass(r,.271,.103,1)
    turn(r,.274,.291,[(.72,.046),(.748,.069),(.783,.072),(.79,.064),
         (.803,.064),(.825,.016),(.846,.019)],PAPER,10,{2:BRASS,5:WOOD})
    rod(r,"spoon",(.226,.788,.295),(.189,.861,.327),.005,STEEL,6)
    turn(r,.253,-.249,[(.72,.057),(.738,.063),(.855,.061),(.887,.026),(.948,.022),
         (.957,.034),(.996,.03)],TILE,10,{0:BRASS,4:BRASS,5:INK})
    turn(r,.253,-.249,[(.908,.118),(.922,.121),(1.039,.063),(1.05,.061)],AMBER,14,
         {0:BRASS,2:BRASS},BRASS)
    for j in range(8):
        drum(r,"crumb",-.32+.042*sin(j*9),.056+j*.037,.72,.729,.008+.003*sin(j),CREAM,5,.004)


def towel(r,x,y,z,w,h):
    for j in range(7):
        u = x+w*(j-3)/7
        b = y-h+.015*cos(j*.95)
        t = z+.012*sin(2*j)
        prism(r,"linen",[(z-.039,y-.123),(z-.03,y+.019),(z+.026,y+.021),(t+.038,b),
              (t+.017,b),(z+.01,y-.004),(z-.013,y-.003),(z-.02,y-.117)],
              "x",u-w/14,u+w/14,PAPER if j in (1,5) else FABRIC)
        for k in range(2):
            box(r,"stripe",u,b+.031+k*.024,t+.032,w/7,.012,.021,NAVY)


@model((-.49,.48,1),5000)
def home_kitchen(r):
    for x in (-.742,-.093,.736):
        for z in (-.208,.182):
            box(r,"leg",x,.43,z,.072,.86,.076,TILE)
            box(r,"foot",x,.035,z,.087,.07,.092,DARK)
    box(r,"shelf",0,.155,-.021,1.571,.046,.517,WOOD)
    box(r,"back",0,.835,-.272,1.588,1.53,.056,TILE)
    for x in (-.76,.76):
        box(r,"end",x,1.258,-.216,.054,.678,.075,WOOD)
        beam(r,"brace",(x,1.176,-.197),(x,1.343,.004),.032,.034,BRASS)
    box(r,"shelf",0,1.352,-.121,1.598,.04,.329,WOOD)
    box(r,"trim",0,1.35,.043,1.58,.018,.014,BRASS)
    for i in range(8):
        x = -.653+i*.186
        h = 1.537+.036*cos(i*4.67)
        turn(r,x,-.116,[(1.372,.064),(1.387,.072),(1.421,.071),(h-.036,.072),
             (h-.029,.065 if i%2 else .072),(h,.05 if i%2 else .072),(h+.019,.054 if i%2 else .073)],
             (NAVY,WOOD,TILE)[i%3],8,{0:ALLOY,2:CREAM if i!=4 else BRASS,5:STEEL if i%2 else BRASS})
        disc(r,x,1.434+(h-1.5)*.51,-.055,.019,.016,TILE if i%2 else RUST,6)
    for i in range(3):
        x = -.391+i*.173
        wire(r,[(x,1.339,-.014),(x,1.257,-.014),(x,1.235,.008),
                (x,1.247,.039),(x,1.267,.039)],.009,BRASS,5)
        # Ucho wisi na haczyku. Wylot kubka skierowany do przodu.
        hoop(r,x,1.209,.011,.036,.038,.009,PAPER,n=9)
        disc(r,x,1.131,-.065,.059,.139,PAPER,10)
        disc(r,x,1.131,.064,.061,.023,TILE if i==1 else BRASS,10)
        disc(r,x,1.131,.082,.051,.011,RUST,10)
    slab(r,"range",.345,.726,-.016,.86,.143,.525,.03,NAVY)
    for i in range(3):
        x = .063+.258*i
        disc(r,x,.802,.238,.049,.03,STEEL,10)
        disc(r,x,.802,.259,.041,.028,INK,10)
        strip(r,x,.802,.286,.018*sin(i*3.8),.025,.009,CREAM,.009)
    slab(r,"counter",.33,.859,-.006,.94,.041,.586,.029,STEEL)
    # Otwór w blacie i stalowa misa zagłębiona pod rantem.
    for s in SIDES:
        profile = [(-.8,-.006),(-.8,-.006+s*.291),(-.14,-.006+s*.291),(-.14,-.006)]
        profile += [(-.47+.217*cos(i*pi/6),-.006+s*.217*sin(i*pi/6)) for i in range(7)]
        prism(r,"rim",profile,"y",.852,.9,WOOD)
    turn(r,-.47,-.006,[(.682,.063),(.749,.157),(.901,.219),(.919,.236),
         (.928,.225),(.914,.201),(.769,.139),(.711,.062)],ALLOY,12,{3:STEEL,4:STEEL,5:STEEL},INK)
    drum(r,"drain",-.47,-.006,.48,.702,.041,ALLOY,8)
    wire(r,[(-.47,.5,0),(-.47,.406,0),(-.47,.338,-.067),(-.47,.338,-.264)],.036,STEEL,7)
    wire(r,[(-.681,.895,-.18),(-.681,1.102,-.18),(-.632,1.159,-.158),
         (-.524,1.159,-.079),(-.497,1.12,-.056),(-.497,1.074,-.056)],.021,BRASS,8)
    axle(r,-.736,-.659,1.003,-.18,.029,ALLOY)
    box(r,"tap",-.732,1.004,-.18,.023,.028,.131,BRASS)
    for x in (.144,.542):
        turn(r,x,.014,[(.9,.164),(.912,.164),(.921,.135),(.938,.125)],INK,12,{1:ALLOY})
        for i in range(4):
            a = i*pi/2
            chunk(r,"grate",(x+.107*cos(a),.943,.014-.107*sin(a)),(.119,.029,.028),(0,i*90,0),DARK)
    kettle(r,.144,.9575,.014,NAVY)
    # Skrzynka na dolnej półce.
    for s in SIDES:
        box(r,"end",.311+s*.281,.298,.012,.025,.24,.393,RUST)
        for j in range(3):
            box(r,"slat",.311,.223+.088*j,.011+s*.196,.595,.071,.02,WOOD)
    for j in range(2):
        for i in range(4-j):
            x = .107+.137*i+.059*j
            for k in SIDES:
                y = .178+.119*j+.008*sin(i+k)*j
                form(r,"potato",x,k*.076,[(y,.041,.054,0),(y+.081,.073,.085,.009),
                     (y+.161,.052,.061,-.013)],BRASS if (i+j)%3 else WOOD,6)
    box(r,"apron",-.467,.814,.203,.634,.093,.041,TILE)
    wire(r,[(-.718,.85,.203),(-.718,.85,.255),(-.219,.85,.255),(-.219,.85,.203)],.016,BRASS,6)
    towel(r,-.512,.85,.25,.287,.417)
    wire(r,[(.676,1.352,.027),(.676,1.292,.125),(.676,1.051,.142)],.012,WOOD)
    for i in range(5):
        x = .676+.041*(-1)**i
        y = 1.013+i*.052
        form(r,"garlic",x,.143,[(y,.018,.014,0),(y+.028,.044,.043,0),
             (y+.052,.035,.036,0),(y+.088,.009,.009,-.017)],PAPER,7)
        rod(r,"twine",(x,y+.078,.13),(.676,y+.09,.132),.009,FABRIC,5)




def tag(r,x,y,z,dx=.05,drop=.086):
    # Sznurek prowadzi od przedmiotu do oczka, również dla rzeczy głębiej w przegródce.
    u,v = x+dx,y-drop
    wire(r,[(x,y,z),(x+.46*dx,y-.016,.209),(u,v,.224)],.004,RUST,3)
    s = 1 if dx>0 else -1
    prism(r,"ticket",[(u+s*a,v+b) for a,b in
          ((-.027,.002),(-.012,.018),(.015,.018),(.031,0),(.043,-.081),(-.015,-.09))],
          "z",.219,.228,PAPER)
    disc(r,u,v,.226,.009,.007,DARK,4)
    strip(r,u-.011,v-.059,.23,.043,.005*s,.007,WOOD,.008)


def instrument_case(r):
    # Taliowany futerał z wypukłą pokrywą i obrzeżem.
    x = -.964
    side = [(.128,.104),(.205,.198),(.221,.372),(.198,.513),(.129,.612),
            (.12,.709),(.18,.819),(.174,.94),(.138,1.029),(.073,1.086),
            (.064,1.461),(.089,1.53),(.088,1.702),(.05,1.776)]
    curve = [(x-w,y) for w,y in side]+[(x+w,y) for w,y in side[::-1]]
    prism(r,"cello",curve,"z",-.131,.115,INK)
    prism(r,"binding",curve,"z",.109,.132,BRASS)
    loft(r,"lid",[[(x+(u-x)*scale,.92+(v-.92)*scale,z) for u,v in curve]
         for z,scale in ((.128,.985),(.154,.943),(.179,.806))],NAVY)
    for k in SIDES:
        wire(r,[(x+k*w,y,.179) for w,y in ((.101,.331),(.083,.471),(.03,.602),
             (.032,.725),(.087,.841),(.085,.916))],.009,ALLOY,4)
    for h,w in ((.307,.218),(.884,.175),(1.59,.086)):
        box(r,"clasp",x+w,h,.111,.022,.069,.089,BRASS)
    wire(r,[(x+.123,.609,.043),(x+.183,.628,.043),(x+.183,.747,.043),
            (x+.132,.762,.043)],.018,WOOD,6)
    tag(r,x+.18,.698,.05,-.089,.111)


def umbrellas(r):
    for i,x in enumerate((.958,1.125)):
        h = 1.051-.107*i
        drum(r,"ferrule",x,-.029,.104,.21,.014,STEEL,6,.024)
        loft(r,"silk",[[(x+a*(.76 if j%2 else 1)*cos(j*pi/6),
              y-(.053 if j%2 and k==2 else 0),-.029+a*(.76 if j%2 else 1)*sin(j*pi/6))
              for j in range(12)] for k,(a,y) in enumerate(((.019,.18),(.072,.29),(.082,h-.165),
              (.041,h-.145),(.024,h-.078)))],FABRIC if i else TILE,
              face_mat=lambda k,j: WOOD if j%3==0 else None)
        drum(r,"wrap",x,-.029,h-.397,h-.351,.078,BRASS,8)
        wire(r,[(x,y,z) for y,z in ((h-.11,-.029),(h+.046,-.029),(h+.091,.006),
             (h+.091,.079),(h+.053,.111),(h+.006,.111))],.018,WOOD,7)
        tag(r,x,h-.374,.044,.034 if i else -.036,.092)
    box(r,"stay",1.046,.438,.107,.373,.034,.033,BRASS)
    # Rakieta tenisowa z przeplotem.
    hoop(r,1.04,1.781,.011,.144,.195,.014,BRASS,n=16,sides=5)
    for j in range(-2,3):
        t = (1-(j*.32)**2)**.5
        strip(r,1.04+.046*j,1.781-.194*t,.008,0,.388*t,.006,PAPER,.006)
        strip(r,1.04-.144*t,1.781+.062*j,.015,.288*t,0,.006,PAPER,.008)
    for k in SIDES:
        rod(r,"fork",(1.04,1.494,.011),(1.04+k*.112,1.663,.011),.013,TILE,6)
    drum(r,"grip",1.04,.011,1.223,1.56,.027,NAVY,7)
    for j in range(3):
        drum(r,"band",1.04,.011,1.254+j*.051,1.266+j*.051,.03,CREAM,7)
    tag(r,1.04,1.52,.029,.065,.09)


def cabinet_top(r):
    # Wypukła klatka z drucianą kopułą i pojedynczą żarówką.
    x = .037
    turn(r,x,0,[(1.518,.177),(1.543,.19),(1.567,.19),(1.584,.172)],TILE,12,{1:BRASS})
    for j in range(10):
        a = tau*j/10
        wire(r,[(x+u*cos(a),y,u*sin(a)) for u,y in
             ((.165,1.575),(.165,1.827),(.126,1.913),(.036,1.967))],.007,BRASS,4)
    hoop(r,x,1.828,0,.166,.166,.009,BRASS,"y",12)
    drum(r,"socket",x,0,1.846,1.973,.042,DARK,8)
    turn(r,x,0,[(1.686,.026),(1.729,.065),(1.79,.069),(1.854,.03)],AMBER,10)
    hoop(r,x,2.004,0,.038,.038,.008,BRASS,n=9)
    tag(r,x+.051,1.826,.157,.058,.103)
    x = .554
    turn(r,x,0,[(1.518,.139),(1.542,.137),(1.573,.054),(1.634,.027)],WOOD,10,{1:BRASS})
    hoop(r,x,1.81,0,.204,.204,.012,BRASS,n=18)
    rod(r,"axis",(x-.086,1.616,0),(x+.086,2.004,0),.012,STEEL,6)
    turn(r,x,0,[(1.81-.172*cos(i*pi/7),.174*sin(i*pi/7)+.002) for i in range(8)],NAVY,12)
    for pts in (((-.126,.062),(-.098,.114),(-.027,.133),(-.015,.082),(-.056,.035),(-.044,-.016),(-.091,.004)),
                ((-.065,-.013),(-.009,-.047),(-.053,-.129),(-.079,-.083)),
                ((.009,.081),(.086,.119),(.138,.061),(.085,.016),(.064,-.075),(.023,-.067),(-.005,.014))):
        loft(r,"land",[[(x+u,1.81+v,(a*a-u*u-v*v)**.5) for u,v in pts]
             for a in (.157,.193)],FABRIC)
    tag(r,x+.175,1.703,0,-.061,.079)
    x = -.451
    slab(r,"base",x,1.518,.001,.293,.045,.243,.047,TILE)
    drum(r,"neck",x,0,1.558,1.815,.037,ALLOY,8)
    disc(r,x,1.797,-.098,.087,.17,NAVY,10)
    for i in range(4):
        a = i*pi/2
        prism(r,"blade",[(x+u*cos(a)-v*sin(a),1.797+u*sin(a)+v*cos(a)) for u,v in
             ((.017,-.011),(.112,-.069),(.159,-.037),(.145,.043),(.074,.05))],"z",.051,.075,TILE)
    for z,b in ((.061,.195),(.124,.166)):
        hoop(r,x,1.797,z,b,b,.009,STEEL,n=16)
    for j in range(8):
        a = tau*j/8
        wire(r,[(x+b*cos(a),1.797+b*sin(a),z) for z,b in
                ((.052,.193),(.124,.165),(.14,.034))],.006,ALLOY,4)
    disc(r,x,1.797,.052,.044,.102,BRASS,9)
    tag(r,x-.139,1.661,.061,.068,.047)


def toy(r,x,doll):
    def oval(u,y,z,a,b,c,m):
        form(r,"stuffing",x+u,z,[(y-b,a*.48,c*.46,0),(y,a,c,0),(y+b,a*.54,c*.55,0)],m,7)
    m = PAPER if doll else WOOD
    for s in SIDES:
        oval(s*.072,1.085,.087,.062,.049,.097,TILE if doll else RUST)
        rod(r,"arm",(x+.074*s,1.244,0),(x+.154*s,1.149,.048),.043,m,7,.034)
    if doll:
        drum(r,"dress",x,0,1.094,1.264,.131,TILE,9,.052)
        drum(r,"hem",x,0,1.112,1.139,.125,CREAM,9,.119)
        oval(0,1.37,-.04,.132,.101,.102,RUST)
        for k in SIDES:
            oval(k*.119,1.326,-.033,.046,.086,.05,BRASS)
    else:
        oval(0,1.197,0,.111,.115,.084,WOOD)
        oval(0,1.186,.06,.076,.079,.047,CREAM)
        for s in SIDES:
            disc(r,x+.102*s,1.42,-.035,.051,.081,RUST,8)
            disc(r,x+.102*s,1.42,.04,.031,.011,BRASS,7)
    oval(0,1.356,.023,.123,.105,.099,m)
    for k in SIDES:
        if doll or k<0:
            disc(r,x+.047*k,1.376,.093,.014,.025,INK,7)
        else:
            for j in SIDES:
                strip(r,x+.032,1.374-.014*j,.112,.028,.028*j,.008,INK,.013)
    if doll:
        disc(r,x,1.317,.097,.012,.021,RUST,7)
        for j in range(3):
            oval((j-1)*.056,1.43,.069,.041,.035,.037,BRASS)
    else:
        oval(0,1.326,.105,.061,.036,.038,CREAM)
        disc(r,x,1.339,.132,.021,.022,INK,7)
    tag(r,x+.103,1.197,.049,.045,.063)


def trumpet(r):
    # Roztrąb, zwinięta rura i trzy tłoki.
    rod(r,"bell",(.167,1.309,0),(.307,1.309,0),.026,BRASS,12,.078)
    rod(r,"flare",(.301,1.309,0),(.368,1.309,0),.076,BRASS,12,.148)
    axle(r,.365,.374,1.309,0,.129,RUST,12)
    wire(r,[(x,y,0) for x,y in ((.186,1.309),(-.164,1.309),(-.212,1.283),(-.228,1.224),
            (-.197,1.172),(.179,1.172),(.209,1.207),(.187,1.245),(-.254,1.245))],.019,BRASS,7)
    axle(r,-.267,-.23,1.245,0,.036,STEEL,8)
    for j in range(3):
        x = -.073+j*.074
        drum(r,"valve",x,.021,1.127,1.351,.026,BRASS,8)
        drum(r,"stem",x,.021,1.343,1.38,.011,STEEL,6)
        drum(r,"key",x,.021,1.376,1.389,.023,PAPER,7)
    for x in (-.162,.154):
        box(r,"cradle",x,1.107,0,.047,.142,.118,NAVY)
    tag(r,.101,1.168,.017,.062,.037)


def small_finds(r):
    # Kask z opuszczoną przyłbicą.
    x = -.464
    form(r,"helmet",x,0,[(.563,.141,.15,0),(.619,.18,.19,0),(.797,.193,.198,0),
         (.897,.133,.137,0),(.934,.062,.065,0)],BRASS,12)
    panel(r,"visor",x,.752,.164,.339,.146,.069,.056,INK)
    for i in range(2):
        strip(r,x-.113+i*.046,.705,.199,.073,.092,.017,ALLOY)
    for s in SIDES:
        axle(r,x+.14*s,x+.201*s,.758,.094,.047,STEEL,8)
    for j in range(3):
        box(r,"vent",x,.632+j*.021,.187,.134,.009,.017,DARK)
    tag(r,x+.158,.727,.099,.009,.089)
    # Szklanka z widoczną szczęką pomiędzy rantem a ciężkim dnem.
    x = -.108
    turn(r,x,.064,[(.563,.076),(.584,.086),(.607,.084)],STEEL,9,{1:ALLOY})
    hoop(r,x,.778,.064,.097,.097,.008,STEEL,"y",10)
    for s in SIDES:
        rod(r,"edge",(x+s*.08,.601,.064),(x+s*.097,.778,.064),.006,STEEL,5)
    for k in SIDES:
        y = .692+k*.053
        drum(r,"gum",x,.064,y-.018,y+.018,.073,WOOD,10)
        for j in range(-2,3):
            a = j*.51
            chunk(r,"tooth",(x+.054*sin(a),.692+k*.022,.064+.064*cos(a)),
                  (.026,.044,.026),(0,29*j,0),PAPER)
    drum(r,"stand",x,.064,.603,.63,.043,ALLOY,8)
    tag(r,x+.082,.777,.094,.036,.092)
    # Klucze na kołku.
    disc(r,.158,.936,-.215,.018,.325,BRASS,7)
    hoop(r,.158,.879,.084,.063,.071,.01,STEEL,n=10)
    for i in range(3):
        x = .117+i*.042
        u = .069+i*.089
        y = .657+.041*cos(i*4)
        disc(r,x,.814,.073,.032,.021,BRASS,8)
        strip(r,x,.815,.086,u-x,y-.815,.021,STEEL,.015)
        box(r,"bit",u+.015,y,.084,.049,.043,.018,BRASS)
    tag(r,.208,.922,.083,.045,.089)
    for i in range(2):
        x = .459+i*.205
        s = 1-2*i
        m = FABRIC if i else TILE
        disc(r,x,.94,-.21,.015,.29,BRASS,6)
        box(r,"cuff",x,.923,.057,.118,.083,.056,CREAM if i else BRASS)
        panel(r,"palm",x,.818,.059,.137,.148,.066,.026,m)
        for j in range(4):
            h = .109+.04*sin(j*1.6)
            rod(r,"finger",(x+(j-1.5)*.032,.761,.06),(x+(j-1.5)*.036,.761-h,.071),.018,m,6,.014)
        rod(r,"thumb",(x-.047*s,.849,.065),(x-.091*s,.763,.068),.029,m,6,.02)
        tag(r,x,.944,.079,.06*s,.081)


def luggage(r):
    for i,x in enumerate((-.435,.069)):
        y = .249+.012*i
        panel(r,"case",x,y,0,.444,2*(y-.104),.334,.041,WOOD if i else TILE)
        for s in SIDES:
            box(r,"strap",x+.134*s,y,0,.041,2*(y-.104)+.009,.35,RUST)
            box(r,"catch",x+.134*s,y,.176,.052,.061,.018,BRASS)
            for k in SIDES:
                box(r,"corner",x+.186*s,y+k*(y-.142),.163,.055,.059,.033,ALLOY)
        h = 2*y-.104
        wire(r,[(x+u,h+v,0) for u,v in ((-.079,-.004),(-.072,.053),(.072,.053),(.079,-.004))],
             .014,INK,5)
        tag(r,x+.051,h+.052,.01,.038,.154)
    slab(r,"sole",.582,.104,0,.308,.051,.385,.069,RUBBER)
    form(r,"boot",.582,0,[(.145,.147,.194,0),(.215,.154,.191,.006),(.268,.125,.159,.006),
         (.32,.111,.111,-.063),(.444,.123,.119,-.065)],RUST,10)
    drum(r,"cuff",.582,-.065,.436,.469,.126,WOOD,10)
    drum(r,"sock",.582,-.065,.46,.474,.098,INK,9)
    for j in range(3):
        strip(r,.514,.329+j*.034,.05+j*.005,.136,.013,.012,CREAM,.021)
    tag(r,.699,.445,-.039,.042,.131)


@model((.17,.155,1),8000)
def home_lost(r):
    box(r,"back",0,1.012,-.219,2.482,1.935,.042,DARK)
    for x in (-1.229,-.708,.84,1.229):
        box(r,"upright",x,1.012,0,.042,2.024,.453,WOOD)
        box(r,"edge",x,1.006,.225,.026,1.976,.021,RUST)
    for x in (-.964,1.035):
        box(r,"cap",x,2.03,0,.43 if x>0 else .553,.04,.47,TILE)
    for x,y,w in ((0,.104,2.493),(.069,.563,1.54),(.069,1.036,1.54),(.069,1.518,1.54),
                  (1.035,1.223,.378)):
        box(r,"shelf",x,y-.023,0,w,.046,.446,WOOD)
        box(r,"rail",x,y-.026,.227,w-.014,.019,.018,BRASS)
    for x,y,h in ((-.21,.307,.412),(.328,.307,.412),(-.239,.78,.435),(.324,.78,.435),
                  (-.29,1.25,.438),(.408,1.25,.438)):
        box(r,"divider",x,y,0,.021,h,.422,RUST)
    instrument_case(r)
    umbrellas(r)
    cabinet_top(r)
    toy(r,-.49,False)
    toy(r,.61,True)
    trumpet(r)
    small_finds(r)
    luggage(r)




def clock(r,x,y,z):
    for s in SIDES:
        rod(r,"foot",(x+s*.087,y,z),(x+s*.052,y+.071,z),.014,BRASS,6)
        rod(r,"pin",(x,y+.172,z),(x+s*.085,y+.254,z),.009,STEEL,5)
        rod(r,"bell",(x+s*.065,y+.221,z),(x+s*.088,y+.256,z),.054,BRASS,10,.019)
    disc(r,x,y+.129,z-.048,.115,.104,TILE,18)
    disc(r,x,y+.129,z+.049,.103,.02,BRASS,16)
    disc(r,x,y+.129,z+.061,.092,.017,PAPER,16)
    for i in range(12):
        a = i*tau/12
        strip(r,x+.086*sin(a),y+.129+.086*cos(a),z+.079,-.019*sin(a),-.019*cos(a),.008,INK,.008)
    for u,v in ((-.049,.043),(.022,.037)):
        strip(r,x,y+.129,z+.084,u,v,.01,DARK,.01)
    disc(r,x,y+.129,z+.079,.012,.017,BRASS,6)


def miniature(r,x,y,z):
    for s in SIDES:
        for j in SIDES:
            disc(r,x+s*.118,y+.034,z+ .051*j,.034,.019*j,INK,9)
            disc(r,x+s*.118,y+.034,z+.065*j,.017,.011*j,STEEL,6)
    slab(r,"skirt",x,y+.044,z,.418,.068,.143,.019,NAVY)
    slab(r,"cab",x,y+.105,z,.404,.119,.135,.022,TILE)
    slab(r,"belt",x,y+.103,z,.416,.016,.149,.019,BRASS)
    slab(r,"roof",x,y+.214,z,.439,.029,.152,.023,ALLOY)
    for i in range(5):
        box(r,"window",x+(i-2)*.072,y+.168,z,.057,.061,.14,CREAM if i!=1 else DARK)
    for s in SIDES:
        box(r,"windscreen",x+s*.202,y+.167,z,.011,.068,.092,DARK)
        for k in SIDES:
            axle(r,x+.197*s,x+.216*s,y+.086,z+.039*k,.013,BRASS,7)


@model((.36,.27,1),5000)
def home_bunk(r):
    for s in SIDES:
        for k in SIDES:
            x,z = s*.96,k*.373-.004
            box(r,"post",x,1.05,z,.08,2.1,.072,TILE)
            for y in (.072,.362,1.262,2.041):
                box(r,"band",x,y,z,.079,.046,.086,BRASS)
        for y in (.29,.54,1.19,1.51,2.044):
            box(r,"rail",s*.96,y,-.013,.064,.058,.694,WOOD)
        box(r,"frame",0,2.045,s*.37-.02,1.877,.065,.044,TILE)
    for y,m in ((.45,CREAM),(1.35,FABRIC)):
        for s in SIDES:
            box(r,"apron",0,y-.146,s*.354-.02,1.916,.103,.055,WOOD)
            for x in (-.87,-.105,.87):
                disc(r,x,y-.146,s*.37-.02,.018,s*.023,BRASS,6)
        box(r,"slats",0,y-.156,-.02,1.854,.081,.677,DARK)
        pad(r,0,y-.121,-.02,1.84,.121,.72,m)
    # Płaskie prześcieradło dolnej koi. Kant i łaty wyłącznie na boku materaca.
    for i in range(5):
        box(r,"patch",-.152+i*.021,.392,.34,.01,.042,.008,FABRIC)
    for i in range(2):
        x = -.313+.195*i
        slab(r,"sole",x,0,.217,.161,.032,.311,.043,RUBBER)
        form(r,"slipper",x,.168,[(.03,.081,.114,0),(.071,.077,.102,.008),
             (.092,.052,.059,.03)],FABRIC if i else TILE,9)
        hoop(r,x,.054,.224,.073,.043,.009,CREAM,n=10)
        slab(r,"insole",x,.026,.29,.129,.015,.136,.024,WOOD)
    # Półeczka oparta na dwóch kątownikach przy tylnej poprzeczce.
    box(r,"stringer",0,.678,-.382,1.934,.071,.047,TILE)
    for x in (-.182,.175):
        beam(r,"brace",(x,.67,-.373),(x,.761,-.156),.032,.034,BRASS)
    box(r,"shelf",0,.771,-.244,.534,.036,.276,WOOD)
    clock(r,.01,.789,-.242)
    disc(r,-.298,.678,-.369,.064,.045,ALLOY)
    wire(r,[(-.298,.678,-.336),(-.333,.784,-.167),(-.325,.955,.072),
            (-.246,1.037,.133),(-.175,1.021,.133)],.017,BRASS,6)
    rod(r,"shade",(-.191,1.032,.133),(-.087,.918,.133),.046,TILE,12,.111)
    rod(r,"lens",(-.101,.932,.133),(-.071,.90,.133),.083,AMBER,12,.069)
    # Zrolowana pościel, złożone koce i dwa pudła ze sznurkiem.
    for j in range(3):
        y = 1.35+j*.107
        pad(r,-.497+j*.013,y,-.034,.726-j*.045,.107,.528,(NAVY,CREAM,TILE)[j])
        for k in range(2):
            box(r,"braid",-.706+k*.063,y+.057,.229,.026,.046,.012,BRASS if j!=1 else FABRIC)
    for i in range(2):
        x = -.645+i*.29
        disc(r,x,1.804,-.275,.137,.513,WOOD if i else FABRIC,14)
        disc(r,x,1.804,.232,.111,.011,CREAM,12)
        disc(r,x,1.804,.24,.073,.011,FABRIC,10)
        disc(r,x,1.804,.248,.037,.01,RUST,8)
        for z in (-.177,.122):
            disc(r,x,1.804,z,.142,.037,TILE,12)
    for i in range(2):
        x,y = .404-.07*i,1.35+.307*i
        w = .851-.134*i
        slab(r,"carton",x,y,-.146,w,.278,.383,.017,WOOD)
        slab(r,"lid",x,y+.259,-.146,w+.021,.048,.399,.018,RUST)
        box(r,"label",x+.069,y+.149,.049,.19,.109,.014,CREAM)
        for j in range(3):
            box(r,"dash",x+.059,y+.128+j*.022,.057,.102-.017*j,.009,.009,ALLOY)
        for s in SIDES:
            box(r,"cord",x+s*.238,y+.152,.054,.014,.304,.015,BRASS)
            box(r,"cord",x+s*.238,y+.307,-.144,.014,.009,.401,BRASS)
    miniature(r,.136,1.35,.218)
    # Drabina przed krawędzią posłań, kurtyna zebrana w połowie wysokości.
    for x in (.524,.877):
        box(r,"ladder",x,.842,.377,.043,1.684,.064,ALLOY)
        beam(r,"hook",(x,1.658,.377),(x,1.735,.361),.04,.042,BRASS)
    for j in range(6):
        axle(r,.521,.88,.173+j*.259,.388,.024,BRASS,8)
    axle(r,-.953,.523,1.219,.389,.017,BRASS,8)
    for j in range(10):
        p = j-4.5
        z = .382+.016*(-1)**j
        x = -.643+p*.054
        hoop(r,x,1.195,.381,.029,.047,.008,BRASS,"x",8)
        rings = []
        for y,c,w in ((.196+.022*cos(j),-.67,.049),(.268,-.669,.048),(.298,-.67,.047),
                      (.639,-.795,.018),(.688,-.795,.018),(1.126,-.643,.054),(1.167,-.643,.054)):
            rings.append([(c+(p+u)*w,y,z+v) for u,v in
                 ((-.51,-.024),(.51,-.024),(.51,.021),(-.51,.021))])
        loft(r,"curtain",rings,FABRIC,face_mat=lambda k,i: CREAM if k==1 else BRASS if k==3 else None)


@model((.62,.29,1),2500)
def home_stove(r):
    slab(r,"sheet",0,0,0,.64,.018,.64,.038,ALLOY)
    for s in SIDES:
        for k in SIDES:
            drum(r,"bolt",s*.267,k*.264,.014,.026,.013,BRASS,6)
            x,z = -.097+s*.157,-.063+k*.163
            box(r,"foot",x,.089,z,.047,.146,.047,DARK)
    slab(r,"ashpan",-.097,.133,-.063,.421,.123,.435,.028,DARK)
    slab(r,"box",-.097,.245,-.063,.407,.447,.42,.028,TILE)
    slab(r,"hob",-.098,.679,-.063,.438,.046,.453,.031,INK)
    panel(r,"door",-.097,.452,.154,.343,.355,.053,.041,DARK)
    panel(r,"rim",-.097,.466,.18,.268,.226,.026,.041,BRASS)
    panel(r,"seal",-.097,.466,.195,.232,.193,.018,.029,INK)
    panel(r,"fire",-.097,.466,.205,.211,.167,.017,.023,AMBER)
    for i in (-1,0,1):
        box(r,"guard",-.097+.059*i,.466,.216,.013,.222,.018,DARK)
    for y in (.349,.554):
        drum(r,"hinge",-.263,.18,y-.033,y+.033,.018,ALLOY,7)
    disc(r,.052,.448,.178,.028,.052,STEEL,8)
    box(r,"lock",.051,.411,.233,.02,.104,.022,INK)
    panel(r,"drawer",-.097,.193,.158,.36,.076,.031,.013,RUST)
    for i in range(6):
        box(r,"vent",-.22+i*.049,.19,.174,.031,.042,.012,INK)
    for y in (.291,.593):
        box(r,"band",-.094,y,-.068,.413,.023,.383,ALLOY)
    # Rura biegnie najpierw za fajerką, potem odsuwa się nad ścianę.
    wire(r,[(-.192,.718,-.179),(-.192,1.079,-.179),(-.165,1.139,-.179),
         (.018,1.29,-.179),(.047,1.363,-.179),(.047,2.227,-.179)],.078,DARK,12)
    for x,y in ((-.192,.717),(-.192,1.014),(.047,1.392),(.047,1.861)):
        drum(r,"sleeve",x,-.179,y,y+.043,.089,ALLOY,12)
    drum(r,"flange",.047,-.179,2.194,2.25,.134,ALLOY,12,.14)
    axle(r,-.19,-.059,.899,-.179,.012,STEEL,6)
    box(r,"damper",-.062,.899,-.179,.022,.028,.093,BRASS)
    for i in range(3):
        drum(r,"ring",-.068,.031,.72+i*.007,.733+i*.007,.133-i*.027,ALLOY if i%2==0 else DARK,14)
    # Ciężkie żelazko na duszę z ostro zakończoną stopą.
    for y,h,m,b in ((.747,.021,STEEL,1),(.763,.088,DARK,.93),(.845,.017,ALLOY,.95)):
        prism(r,"iron",[(-.062+u*b,.032+v*b) for u,v in
              ((-.124,0),(-.066,-.061),(.086,-.073),(.103,-.057),(.103,.057),
               (.086,.073),(-.066,.061))],"y",y,y+h,m)
    wire(r,[(-.122,.856,.032),(-.128,.924,.032),(-.108,.943,.032),
            (.013,.943,.032),(.027,.918,.032),(.027,.855,.032)],.012,BRASS,6)
    axle(r,-.109,.011,.943,.032,.02,WOOD,8)
    # Kosz z perforowanej blachy, szczapy i haczyk na pogrzebacz.
    slab(r,"basket",.218,.018,.076,.19,.025,.365,.024,WOOD)
    for s in SIDES:
        for j in range(3):
            box(r,"hoop",.218+s*.092,.069+.058*j,.076,.015,.032,.361,BRASS if j==2 else RUST)
            box(r,"hoop",.218,.069+.058*j,.076+s*.172,.185,.032,.018,RUST)
        for k in SIDES:
            box(r,"corner",.218+s*.08,.127,.076+k*.164,.022,.176,.022,ALLOY)
    for j in range(4):
        z = -.038+j*.076
        for k in SIDES:
            h = .327+.064*sin(j*4+k)
            x = .218+.039*k
            rod(r,"log",(x,.043,z),(x+.017*k,h,z-.021),.038,WOOD,6,.037)
            rod(r,"cut",(x+.017*k,h-.005,z-.021),(x+.017*k,h+.006,z-.021),.032,CREAM,6)
    disc(r,-.261,.65,.14,.012,.147,BRASS,7)
    hoop(r,-.262,.607,.262,.041,.05,.009,INK,n=10)
    wire(r,[(-.262,.566,.262),(-.213,.103,.262),(-.148,.063,.262),(-.136,.119,.262)],.012,DARK,6)
    rod(r,"grip",(-.263,.568,.262),(-.246,.434,.262),.021,WOOD,8)


if __name__=="__main__":
    H.export = export
    H.main()
