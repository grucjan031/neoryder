"""Kuźnia w kryjówce. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kuznia.py -- [--only kz_forge_bench] [--no-preview]
"""
import argparse
import json
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector
from hideout_tech import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, drum, studio, palette,
    STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, NAVY, BRASS, STONE,
    RUBBER, arc, loft, disc, wire, strip, SIDES, pull, bolts,
)

PREVIEWS = REPO / "artifacts/models/kuznia"
MODELS = {}


def model(size, view, budget=14000):
    def register(build):
        MODELS["kz_"+build.__name__] = build, size, budget, view
        return build
    return register


def drawers(r, x, bottom, z, width, height, depth, count):
    box(r,"cabinet",x,bottom+height/2,z-depth/2,width,height,depth,DARK,.022)
    pitch = (height-.08)/count
    for i in range(count):
        y = bottom+.04+pitch*(i+.5)
        panel(r,"drawer",x,y,z+.012,width-.074,pitch-.016,.04,.016,ALLOY)
        box(r,"recess",x,y+.12*pitch,z+.034,width*.46,.044,.014,INK)
        pull(r,x,y+.12*pitch,z+.04,width*.34,.032)


def worktable(r, x, w, d, h):
    slab(r,"apron",x,h-.18,0,w-.075,.115,d-.074,.058,DARK)
    slab(r,"counter",x,h-.078,0,w,.078,d,.065,ALLOY)
    slab(r,"tray",x,.075,0,w-.18,.065,d-.18,.05,DARK)
    for s in SIDES:
        for t in SIDES:
            u,v = x+s*(w/2-.155),t*(d/2-.155)
            box(r,"leg",u,h/2-.045,v,.132,h-.175,.132,ALLOY,.012)
            box(r,"shoe",u,.063,v,.186,.126,.186,INK,.014)
            strip(r,u,h-.46,v,-s*.28,.31,.06,DARK,.086)
        for i in range(7):
            disc(r,x+w*(i-3)*.153,h-.119,s*(d/2-.044),.023,s*.018,STEEL,6)


def axle(r, x, y, z, rad, mat=STEEL):
    disc(r,x,y,z-rad,rad,2*rad,INK,16)
    for s in SIDES:
        for offset, radius, length, m in ((.95,.85,.23,ALLOY),(1.15,.59,.12,INK),
                                          (1.24,.44,.12,mat),(1.34,.22,.07,DARK)):
            disc(r,x,y,z+s*offset*rad,radius*rad,s*length*rad,m,12)


def arm_link(r, a, b, z, w, cover):
    # Okładziny i przewód omijają oś obrotu po obu stronach korpusu.
    x,y = a
    dx,dy = b[0]-x,b[1]-y
    length = (dx*dx+dy*dy)**.5
    def point(t, u, v=0):
        return (x+dx*t-dy*u*w/length, y+dy*t+dx*u*w/length, z+w*v)
    def plate(name, xy, near, far, material):
        prism(r,name,[point(t,u)[:2] for t,u in xy],"z",z+w*near,z+w*far,material)
    plate("link",[(0,-.35),(.78,-.42),(1,-.28),(1,.28),(.2,.44),(0,.3)],-.42,.42,DARK)
    for s in SIDES:
        plate("shell",[(.17,-.41),(.68,-.46),(.84,-.29),(.81,.34),
                       (.27,.45),(.16,.27)],.41*s,.54*s,cover)
        for t in (.26,.72):
            rod(r,"rivet",point(t,-.21,.53*s),point(t,-.21,.58*s),w*.047,INK,6)
        rod(r,"piston",point(.1,.49,s*.225),point(.91,.49,s*.225),w*.069,STEEL,8)
        rod(r,"barrel",point(.11,.49,s*.225),point(.55,.49,s*.225),w*.113,INK,8)
    wire(r,[point(t,u) for t,u in ((0,.45),(.045,.65),(.16,.72),(.72,.67),(.91,.57),(1,.38))],
         .053*w,RUBBER,7)


def welder(r, joints, end, size):
    x,y = joints[0]
    z = .08
    slab(r,"anchor",x,1,z,.61*size,.081,.63*size,.06,ALLOY)
    for low,high,rad,m in ((1.08,1.15,.27,DARK),(1.15,1.184,.244,BRASS),
                           (1.184,1.245,.254,INK),(1.245,y,.17,ALLOY)):
        drum(r,"turret",x,z,low,high,rad*size,m,12)
    for j,(a,b) in enumerate(zip(joints,joints[1:])):
        arm_link(r,a,b,z,(.325 if j==0 else .256)*size,STEEL if j==0 else ALLOY)
    for (u,v),rad in zip(joints,(.211,.19,.132)):
        axle(r,u,v,z,rad*size,BRASS)
    start = Vector((*joints[-1],z))
    tip = Vector((*end,z))
    for a,b,rad,m in ((0,.38,.077,DARK),(.33,.51,.092,BRASS),(.5,.71,.054,INK),
                       (.7,.79,.048,STEEL),(.78,1,.019,BRASS)):
        rod(r,"torch",start.lerp(tip,a),start.lerp(tip,b),rad*size,m,10)
    wire(r,[(joints[1][0],joints[1][1],z-.14*size),
            (x-.17*size,y+.38*size,z-.29*size),(x-.22*size,y,z-.32*size),
            (x-.13*size,1.19,z-.36*size),(x,1,z-.35*size)],.028*size,INK,7)


@model((4.2,2.6,1.6),(-.58,.36,1))
def forge_bench(r):
    worktable(r,.23,3.74,1.6,1)
    drawers(r,1.11,.14,.67,1.28,.68,1.22,4)
    for x in (-.94,-.155):
        slab(r,"case",x,.14,.204,.676,.351,.774,.046,NAVY)
        slab(r,"lid",x,.49,.204,.69,.085,.786,.032,ALLOY)
        for s in SIDES:
            box(r,"clasp",x+s*.225,.461,.59,.069,.154,.039,STEEL,.008)
        pull(r,x,.376,.59,.253)
    # Otwarty zasobnik z odcinkami prętów.
    slab(r,"bin_foot",-1.875,0,.285,.45,.095,.64,.04,INK)
    for s in SIDES:
        box(r,"bin",-1.875+s*.189,.369,.285,.035,.61,.565,DARK)
        box(r,"bin",-1.875,.369,.285+s*.299,.412,.61,.033,ALLOY)
        box(r,"rim",-1.875+s*.193,.662,.285,.062,.087,.577,STEEL)
        box(r,"rim",-1.875,.662,.285+s*.312,.448,.087,.047,STEEL)
    for i in range(8):
        x,z = -1.996+.08*(i%4),.15+.232*(i//4)
        rod(r,"stock",(x,.09,z),(x+.069,1.06+(i*3%7)*.057,z+.074),
            .036,(STEEL,DARK,ALLOY)[i%3],6 if i%2 else 4)
    welder(r,[(-1.28,1.49),(-.97,2.41),(-.064,1.943)],(.15,1.353),1)
    welder(r,[(1.721,1.375),(1.29,1.995),(.743,1.685)],(.446,1.356),.734)
    # Imadło, śruba dociskowa i obrabiana belka.
    slab(r,"platen",.2,1,.08,1.61,.062,.701,.079,DARK)
    box(r,"vise",.21,1.114,.08,1.32,.104,.329,STEEL,.016)
    for x in (-.296,.716):
        panel(r,"jaw",x,1.186,.08,.19,.245,.451,.023,ALLOY)
        bolts(r,x,1.19,.304,.051,.056,.016)
    rod(r,"screw",(.78,1.131,.08),(1.132,1.131,.08),.046,DARK,10)
    rod(r,"handle",(1.091,1.131,-.139),(1.091,1.131,.327),.022,STEEL,8)
    panel(r,"stock",.21,1.251,.08,.822,.17,.262,.015,DARK)
    for x in (-.103,.064,.378,.535):
        strip(r,x,1.184,.215,.062,.135,.041,ALLOY,.025)
    drum(r,"weld",.15,.08,1.335,1.371,.053,AMBER,10,.019)
    for i in range(6):
        x = -.69+i*.358
        box(r,"slot",x,1,.624,.244,.005,.034,INK)
        for z in (-.62,.49):
            drum(r,"dog",x,z,.993,1.004,.032,DARK,8)


def annulus(r, name, center, inner, outer, low, high, mat, tilt=(0,0), start=0, end=tau, steps=48):
    x,y,z = center
    def row(a):
        points = []
        for radius,h in ((inner,low),(outer,low),(outer,high),(inner,high)):
            u,v = radius*cos(a),radius*sin(a)
            points.append((x+u,y+h+tilt[0]*u+tilt[1]*v,z+v))
        return points
    loft(r,name,[row(start+(end-start)*i/steps) for i in range(steps+1)],mat,
         close=end-start<tau)


def tree(r):
    # Pień, konary i rozwidlenia w kilku płaszczyznach. Współrzędne względne dna projekcji.
    def point(u,v,w=0):
        return (-.33+u,1.39+.835*v,.655+w)
    def node(p,rad):
        x,y,z = p
        drum(r,"node",x,z,y-rad,y,rad*.34,VIOLET,7,rad)
        drum(r,"node",x,z,y,y+rad,rad,VIOLET,7,rad*.34)
    def branch(points,rad):
        for i,(a,b) in enumerate(zip(points,points[1:])):
            rod(r,"branch",a,b,rad,VIOLET,6,rad*.76)
            rad *= .77
            node(b,max(.017,rad*1.6) if i<len(points)-2 else .026)
    for i,rad in enumerate((.282,.531,.714)):
        annulus(r,"projection",point(0,-.045*i),rad-.012,rad,0,.009,VIOLET,steps=36)
    branch([point(0,0),point(-.018,.39),point(.035,.68),point(-.073,.964),
            point(.007,1.244),point(-.071,1.456),point(.011,1.69)],.039)
    for s in SIDES:
        for i,(h,reach,rise,depth) in enumerate(((.39,1.263,.421,.095),(.68,1.083,.547,-.24),
                                                  (.964,.806,.487,.061),(1.244,.491,.369,-.132))):
            a = point((-.018,.035,-.073,.007)[i],h)
            def twig(u,v,d):
                return point(s*u*reach,h+rise*(v+(.09 if s<0 and i%2 else 0)),depth+d*s)
            b,c = twig(.333,.48,0),twig(.68,.705,.102)
            branch([a,b,c,twig(.84,.966,0),twig(1,1,-.027)],.018-.002*i)
            branch([b,twig(.419,.963,-.116),twig(.606,1.25,-.186)],.01)
            branch([c,twig(.859,.602,.187),twig(.965,.716,.295)],.008)
            if i<3:
                branch([b,twig(.54,.42,.26),twig(.744,.57,.456)],.009)
                branch([c,twig(.694,1.102,.196),twig(.81,1.34,.243)],.007)
    for s in SIDES:
        branch([point(.035,.68),point(.09*s,1.012,.389*s),
                point(.32*s,1.26,.567*s),point(.392*s,1.352,.72*s)],.011)


def recliner(r):
    slab(r,"plinth",0,.224,-.22,1.04,.105,1.35,.143,INK)
    for s in SIDES:
        x = .319*s
        for i,z in enumerate((-.762,.288)):
            u = x-s*i*.111
            beam(r,"scissor",(u,.322,z),(u,.77,-.47-z),.098,.107,ALLOY,up=(1,0,0))
        rod(r,"bearing",(x*.57,.552,-.235),(x*1.29,.552,-.235),.103,DARK,12)
        rod(r,"cap",(x*1.28,.552,-.235),(x*1.37,.552,-.235),.069,STEEL,10)
    # Oparcie, zagłówek i podnóżek. Boczki podążają za skosem poduszek.
    for z,y,dz,dy,width,n in ((.33,.79,-.87,-.035,.924,2),(-.477,.778,-.607,.866,.895,3),
                              (-1.08,1.637,-.155,.259,.712,1),(.29,.773,.646,-.196,.789,2)):
        length = (dz*dz+dy*dy)**.5
        def at(t,offset,x=0):
            return (x,y+dy*t+abs(dz)*offset/length,z+dz*t+(-1 if dz>0 else 1)*dy*offset/length)
        beam(r,"cradle",at(0,0),at(1,0),.102,width,DARK,up=(1,0,0))
        for i in range(n):
            for side in (-1,0,1):
                u = side*width*.407
                v = .109 if side else .093
                beam(r,"pad",at((i+.022)/n,v,u),at((i+.974)/n,v,u),
                     .134 if side else .109,width*(.164 if side else .63),
                     NAVY if side==0 else ALLOY,up=(1,0,0))
    for s in SIDES:
        x = .478*s
        rod(r,"hinge",(x*.83,.783,-.491),(x*1.12,.783,-.491),.136,INK,12)
        rod(r,"axle",(x*1.11,.783,-.491),(x*1.16,.783,-.491),.084,ALLOY,10)
        beam(r,"strut",(x,.79,-.49),(x,1.064,-.302),.069,.068,STEEL,up=(1,0,0))
        box(r,"armrest",x,1.076,-.215,.137,.098,.635,DARK,.027)


@model((4,4.4,4),(.77,.125,1))
def talent_ring(r):
    slab(r,"base",0,0,0,4,.125,4,.53,STONE)
    slab(r,"shadow",0,.125,0,3.937,.055,3.937,.51,INK)
    slab(r,"stage",0,.18,0,3.99,.052,3.99,.533,ALLOY)
    for s in SIDES:
        box(r,"edge",s*.922,.153,1.969,.803,.024,.009,VIOLET)
        box(r,"edge",s*1.969,.153,.804,.009,.024,.787,VIOLET)
        slab(r,"tread",s*1.464,.232,.645,.484,.009,1.276,.094,DARK)
        for j in range(9):
            box(r,"grip",s*1.464,.242,.11+j*.125,.349,.008,.038,INK)
    recliner(r)
    drawers(r,-1.417,.232,-.392,.808,.773,1.115,4)
    slab(r,"lid",-1.417,1.005,-.956,.846,.068,1.173,.048,ALLOY)
    x,z = 1.55,-.784
    slab(r,"ballast",x,.232,z,.825,.757,1.253,.135,DARK)
    for s in SIDES:
        box(r,"brace",x+.283*s,.63,z,.11,.786,1.266,ALLOY,.026)
    for bottom,top,rad,m in ((.986,1.156,.309,ALLOY),(1.156,1.43,.17,STEEL),
                             (1.43,1.506,.265,INK),(1.506,1.99,.32,ALLOY),
                             (1.99,2.067,.263,DARK),(2.067,2.913,.156,STEEL)):
        drum(r,"lift",x,z,bottom,top,rad,m,8)
    for s in SIDES:
        drum(r,"guide",x+s*.203,z,2.02,2.841,.039,DARK,8)
    axle(r,x,2.9,z,.237)
    arm_link(r,(x,2.9),(.59,4.2),z,.322,ALLOY)
    axle(r,.59,4.2,z,.2)
    beam(r,"yoke",(.59,4.2,z),(.493,3.44,-.544),.218,.203,ALLOY,up=(1,0,0))
    wire(r,[(1.554,1.64,-1.015),(1.794,2.195,-1.12),(1.793,2.941,-1.061),
            (1.543,3.39,-1.008),(.741,4.283,-.966),(.594,4.27,-.784)],.037,INK,7)
    center = (-.307,3.765,.433)
    tilt = (-.139,.249)
    for inner,outer,low,high,m in ((1.082,1.324,-.116,.114,DARK),
                                    (1.034,1.09,-.132,-.064,VIOLET),
                                    (1.048,1.086,-.063,.078,ALLOY),
                                    (1.183,1.294,.112,.155,INK)):
        annulus(r,"lens",center,inner,outer,low,high,m,tilt)
    for j in range(16):
        a = tau*j/16
        annulus(r,"shield",center,1.104,1.366,-.122,.132,ALLOY if j%4 else NAVY,tilt,
                a+.009,a+tau/16-.009,4)
    tree(r)


def carriage(r, x, cab):
    z = .374
    panel(r,"coach",x,1.215,z,.623,.251,.305,.028,NAVY)
    box(r,"roof",x,1.341,z,.636,.055,.322,ALLOY,.026)
    box(r,"chassis",x,1.069,z,.586,.067,.228,INK)
    for s in SIDES:
        side = z+s*.154
        box(r,"stripe",x,1.154,side,.618,.013,.008,BLUE)
        box(r,"cornice",x,1.318,side,.615,.011,.014,BLUE)
        for i in range(6):
            u = x+(i-2.5)*.097
            if i in (1,4):
                box(r,"door",u,1.214,side,.083,.194,.013,DARK)
            panel(r,"window",u,1.252,side+s*.004,.069,.069,.017,.009,BLUE if i%3!=1 else INK)
        for u in (-.208,.208):
            disc(r,x+u,1.04,z+s*.082,.042,s*.039,DARK,10)
    if cab:
        panel(r,"nose",x-.311,1.21,z,.028,.226,.273,.012,ALLOY)
        for s in SIDES:
            box(r,"windscreen",x-.328,1.245,z+s*.058,.012,.104,.099,DARK,.004)
            box(r,"reflection",x-.335,1.284,z+s*.058,.005,.012,.096,BLUE)
            rod(r,"headlamp",(x-.323,1.154,z+s*.093),(x-.341,1.154,z+s*.093),.017,BLUE,8)
    else:
        box(r,"bellows",x-.327,1.207,z,.054,.21,.274,INK)


def gallery(r):
    slab(r,"mezzanine",-.918,1.361,-.295,.968,.054,.494,.021,ALLOY)
    box(r,"balcony",-.913,1.401,-.046,.947,.019,.021,BLUE)
    for s in SIDES:
        for t in SIDES:
            x,z = -.918+s*.394,-.295+t*.183
            box(r,"post",x,1.216,z,.057,.302,.058,NAVY)
            strip(r,x,1.244,z,-s*.122,.131,.026,ALLOY,.031)
    for z in (-.516,-.066):
        start = -1.37 if z<-.1 else -1.109
        count = 6 if z<-.1 else 4
        for i in range(count+1):
            box(r,"railing",start+(-.47-start)*i/count,1.481,z,.014,.134,.014,DARK)
        for y in (1.479,1.543):
            box(r,"bar",(start-.47)/2,y,z,-.47-start,.012,.013,BLUE if y>1.5 else NAVY)
    for y in (1.479,1.543):
        box(r,"bar",-.47,y,-.293,.013,.014,.446,BLUE if y>1.5 else NAVY)
    # Dwa policzki schodów biegną do krawędzi podestu.
    for s in SIDES:
        x = -1.237+s*.126
        beam(r,"stringer",(x,1.059,.521),(x,1.401,-.058),.034,.029,NAVY,up=(1,0,0))
        for i in range(4):
            box(r,"baluster",x,1.129+.114*i,.521-i*.193,.014,.153,.015,ALLOY)
        beam(r,"rail",(x,1.20,.521),(x,1.544,-.062),.014,.016,BLUE,up=(1,0,0))
    for j in range(9):
        box(r,"tread",-1.237,1.071+j*.039,.49-j*.064,.253,.023,.064,ALLOY)


@model((3.2,1.9,2.2),(-.755,.535,1))
def station_model(r):
    worktable(r,0,3.2,2.2,.854)
    for x in (-.896,0,.896):
        slab(r,"trunk",x,.14,.319,.791,.312,1.042,.059,NAVY)
        slab(r,"cap",x,.45,.319,.814,.082,1.074,.039,DARK)
        for s in SIDES:
            box(r,"strap",x+s*.248,.342,.846,.059,.342,.035,ALLOY)
        pull(r,x,.35,.84,.231)
    slab(r,"field",0,.854,0,3.041,.071,2.019,.098,INK)
    for s in SIDES:
        box(r,"rim",0,.901,s*1.01,2.842,.014,.008,BLUE)
        box(r,"rim",1.519*s,.902,0,.009,.014,1.809,BLUE)
    for z,depth,edge in ((-.412,1.039,.109),(.78,.365,.593)):
        slab(r,"platform",0,.925,z,2.912,.132,depth,.032,NAVY)
        box(r,"coping",0,1.054,z,2.928,.024,depth+.005,ALLOY)
        box(r,"line",0,1.067,edge-.026 if z<0 else edge+.028,2.877,.005,.021,BLUE)
        box(r,"platform_edge",0,1.042,edge,2.902,.013,.015,BLUE)
        for j in range(-4,5):
            box(r,"joint",j*.318,1.067,z,.008,.003,depth-.115,DARK)
    slab(r,"landing",-1.197,.922,.348,.514,.142,.546,.034,ALLOY)
    for j in range(24):
        box(r,"sleeper",-.842+.096*j,.941,.374,.045,.032,.372,DARK)
    for s in SIDES:
        box(r,"track",.278,.976,.374+s*.104,2.298,.045,.026,ALLOY)
        box(r,"rail",.278,.998,.374+s*.104,2.301,.008,.015,BLUE)
    for i in range(3):
        carriage(r,-.267+.65*i,i==0)
    # Arkady Kamiennej z podwójnym obrysem intradosu i gzymsem nad filarem.
    for j in range(5):
        x = (j-2)*.673
        box(r,"pier",x,1.298,-.732,.124,.47,.165,NAVY,.013)
        for y in (1.112,1.483):
            box(r,"capital",x,y,-.732,.176,.088,.192,ALLOY,.01)
        for s in SIDES:
            box(r,"fluting",x+s*.048,1.294,-.65,.012,.317,.011,BLUE)
        if j==4:
            continue
        mid = x+.3365
        arc(r,"arch","z",-.732,.158,.3365,.408,1.492,0,180,.092,NAVY,16,mid)
        for rad,h in ((.315,.386),(.259,.331)):
            arc(r,"edge","z",-.651,.012,rad,h,1.492,1,179,.012,BLUE,16,mid)
        for i in range(7):
            arc(r,"stone","z",-.652,.024,.336,.407,1.492,
                12+i*22.3,33+i*22.3,.019,ALLOY,3,mid)
    gallery(r)


def armor_plate(r, name, profiles, mat):
    # Przekroje płyt z wyciągniętą przednią granią.
    loft(r,name,[[(x+u*w,y,z+v*d) for u,v in
                 ((-.66,-1),(.66,-1),(1,-.53),(.94,.49),(.55,.88),(0,1.08),
                  (-.55,.88),(-.94,.49),(-1,-.53))] for y,x,z,w,d in profiles],mat)


def suit(r):
    armor_plate(r,"liner",[(1.225,0,0,.165,.119),(1.376,0,0,.222,.155),
                (1.589,0,0,.179,.137),(1.99,0,0,.267,.162),(2.252,0,0,.279,.136)],INK)
    armor_plate(r,"breastplate",[(1.775,0,.016,.196,.165),(2.039,0,.022,.284,.205),
                (2.221,0,.004,.296,.158),(2.276,0,-.013,.217,.124)],ALLOY)
    for i in range(3):
        y = 1.505+i*.094
        armor_plate(r,"lame",[(y,0,.041,.161+i*.015,.124+i*.008),
                    (y+.083,0,.038,.181+i*.014,.131+i*.009)],DARK)
    armor_plate(r,"belt",[(1.377,0,.005,.241,.167),(1.478,0,.005,.216,.158)],DARK)
    panel(r,"clasp",0,1.421,.187,.178,.099,.056,.026,ALLOY)
    panel(r,"buckle",0,1.421,.216,.096,.051,.021,.013,INK)
    panel(r,"plackart",0,1.778,.19,.243,.188,.052,.054,ALLOY)
    for i in range(3):
        box(r,"vent",0,1.738+i*.035,.217,.093+.023*i,.016,.009,INK)
    drum(r,"neck",0,0,2.273,2.305,.131,INK,12)
    annulus(r,"gorget",(0,2.303,0),.108,.158,-.013,.062,STEEL,steps=12)
    for s in SIDES:
        def shell(name, profiles, m=STEEL):
            armor_plate(r,name,[(y,x*s,z,w,d) for y,x,z,w,d in profiles],m)
        def guard(name, outline, start, end, m=STEEL):
            prism(r,name,[(s*x,y) for x,y in outline],"z",start,end,m)
        guard("chest",[(.012,2.134),(.183,2.216),(.219,2.207),(.277,2.018),
                       (.219,1.941),(.092,1.91),(.012,1.974)],.094,.235)
        guard("rib",[(.097,1.887),(.213,1.924),(.207,1.785),(.143,1.731)],.064,.193,ALLOY)
        strip(r,s*.135,2.179,.241,s*.066,.023,.014,DARK,.015)
        for x,y in ((.043,2.11),(.191,1.969)):
            disc(r,x*s,y,.233,.011,.008,INK,6)
        rod(r,"shoulder",(s*.191,2.126,0),(s*.381,2.126,0),.104,INK,10)
        shell("pauldron",[(1.994,.384,0,.141,.182),(2.177,.367,0,.129,.167),
                           (2.276,.32,0,.084,.103)])
        shell("flange",[(1.949,.393,0,.138,.164),(1.993,.384,0,.144,.186)],DARK)
        shell("sleeve",[(1.659,.443,.022,.082,.084),(1.983,.384,0,.111,.111)],INK)
        shell("rerebrace",[(1.763,.433,.017,.089,.092),(1.923,.401,.006,.118,.121)],ALLOY)
        disc(r,s*.447,1.658,-.072,.09,.209,INK,12)
        disc(r,s*.447,1.658,.129,.056,.026,ALLOY,10)
        shell("gauntlet",[(1.284,.477,.168,.068,.075),(1.521,.47,.091,.108,.12),
                          (1.608,.454,.054,.096,.108)])
        shell("cuff",[(1.241,.48,.187,.079,.084),(1.302,.477,.17,.082,.086)],INK)
        shell("hip",[(1.213,.179,.009,.098,.143),(1.359,.167,0,.112,.163),
                     (1.42,.155,0,.078,.149)],ALLOY)
        shell("thigh",[(.848,.192,.035,.092,.102),(1.202,.136,.011,.131,.139),
                       (1.309,.119,.012,.114,.125)],INK)
        shell("cuirass",[(.924,.188,.052,.099,.119),(1.165,.156,.041,.116,.153),
                         (1.271,.131,.031,.102,.136)])
        disc(r,s*.196,.85,-.094,.109,.281,DARK,12)
        panel(r,"knee",s*.196,.841,.167,.177,.208,.107,.041,ALLOY)
        panel(r,"kneecap",s*.196,.85,.222,.137,.139,.029,.035,STEEL)
        shell("greave",[(.427,.218,0,.079,.086),(.646,.206,.014,.109,.133),
                        (.776,.201,.026,.1,.127)],ALLOY)
        guard("shin",[(.143,.73),(.259,.73),(.256,.49),(.214,.432),(.161,.482)],.057,.171)
        shell("ankle",[(.339,.218,0,.093,.117),(.467,.217,0,.092,.11)],INK)
        shell("sole",[(.268,.222,.091,.113,.211),(.319,.222,.091,.116,.217)],DARK)
        shell("boot",[(.314,.222,.095,.113,.21),(.39,.221,.067,.102,.174),
                      (.417,.218,.019,.092,.114)],ALLOY)
        guard("toecap",[(.142,.322),(.302,.322),(.278,.367),(.165,.367)],.215,.324)
        strip(r,0,2.511,-.043+.003*s,.284*s,-.274,.036,STEEL,.041)
    wire(r,[(0,2.897,.006),(0,2.662,.006),(-.082,2.603,.006),(-.092,2.537,.006),
            (-.042,2.483,.006),(.04,2.483,.006),(.089,2.549,.006)],.024,STEEL,8)
    rod(r,"hanger",(0,2.508,-.067),(0,2.508,.046),.034,DARK,10)
    for y in (2.681,2.807):
        drum(r,"lock",0,0,y,y+.059,.057,ALLOY,8)


@model((3,3.2,1.2),(.523,.18,1))
def armor_frame(r):
    slab(r,"foot",0,0,0,3,.123,1.2,.079,STONE)
    slab(r,"sill",0,.123,0,2.974,.062,1.173,.071,ALLOY)
    box(r,"back",0,1.544,-.522,2.931,2.729,.147,DARK,.027)
    panel(r,"recess",0,1.55,-.447,1.64,2.628,.077,.139,INK)
    panel(r,"lining",0,1.552,-.408,1.261,2.592,.056,.108,NAVY)
    slab(r,"lintel",0,2.888,-.012,3,.177,1.176,.061,ALLOY)
    slab(r,"housing",0,3.065,.134,1.344,.135,.784,.074,DARK)
    box(r,"hood",0,2.897,.305,1.257,.118,.462,INK,.027)
    box(r,"lamp",0,2.836,.303,1.115,.034,.379,WHITE,.012)
    box(r,"diffuser",0,2.917,.539,1.121,.046,.023,WHITE)
    drum(r,"socket",0,0,2.833,2.9,.095,DARK,10)
    for s in SIDES:
        for x in (.647,.883):
            box(r,"post",x*s,1.536,.392,.062,2.728,.123,ALLOY,.009)
            box(r,"track",x*s,1.541,-.332,.061,2.724,.113,ALLOY)
            for y in (.22,1.522,2.84):
                box(r,"tie",s*x,y,.022,.076,.064,.781,DARK)
        for i in range(8):
            x = .647 if i%2==0 else .883
            strip(r,s*x,.197+i*.334,.397+.005*(i%2),s*(1.53-2*x),.334,.043,STEEL,.047)
            disc(r,s*x,.197+i*.334,.447,.026,.024,DARK,6)
        x = 1.195*s
        box(r,"side",s*1.451,1.542,-.022,.076,2.736,.867,DARK,.014)
        drawers(r,x,.185,.411,.531,.885,.814,5)
        for y in (1.07,1.649,2.228,2.797):
            box(r,"rack",x,y+.024,-.009,.524,.048,.831,ALLOY,.009)
            box(r,"lip",x,y+.04,.41,.476,.051,.031,STEEL)
        for i in range(3):
            y = 1.222+i*.579
            for t in SIDES:
                u = x+t*.115
                box(r,"mount",u,y+.098,-.417,.085,.38,.096,ALLOY,.013)
                for dy in (0,.213):
                    wire(r,[(u,y+dy,-.383),(u,y+dy,-.101),(u,y+dy+.033,-.059),
                          (u,y+dy+.098,-.059)],.024,STEEL,6)
                    drum(r,"stop",u,-.059,y+dy+.067,y+dy+.119,.03,RUBBER,8)
        bolts(r,x,2.978,.575,.184,.044,.017)
    suit(r)


def ram(r, a, b, radius):
    a,b = Vector(a),Vector(b)
    for start,end,scale,mat in ((0,.12,1.21,DARK),(.12,.59,1,ALLOY),
                                (.59,.66,1.12,INK),(.66,.698,.99,BRASS),
                                (.698,.93,.641,STEEL),(.93,1,.947,DARK)):
        rod(r,"cylinder",a.lerp(b,start),a.lerp(b,end),radius*scale,mat,12)
    for t in (.18,.523):
        rod(r,"collar",a.lerp(b,t),a.lerp(b,t+.031),radius*1.065,DARK,12)


@model((11,6.6,2),(.512,.218,1),12000)
def blast_gate(r):
    # Skrzydła schowane w kieszeniach po bokach. Brak progu i skosów w świetle 8 × 5 m.
    box(r,"lintel",0,5.697,0,9.27,1.35,1.228,INK,.042)
    box(r,"guide",0,5.118,0,8.314,.236,1.37,DARK,.03)
    box(r,"crown",0,6.399,0,9.154,.374,1.719,ALLOY,.059)
    for s in SIDES:
        box(r,"pocket",s*5.046,2.638,0,.81,5.276,1.577,DARK,.052)
        box(r,"leaf",s*4.452,2.505,0,.904,4.99,.961,DARK,.026)
        box(r,"seal",s*4.055,2.498,0,.104,4.987,1.064,INK,.014)
        for t in SIDES:
            box(r,"rail",s*4.123,2.49,t*.525,.071,4.929,.119,STEEL,.013)
            panel(r,"slide",s*4.419,2.493,t*.507,.794,4.928,.126,.094,ALLOY)
            panel(r,"inset",s*4.433,2.492,t*.574,.642,4.687,.036,.083,DARK)
            for i in range(4):
                h = .393+1.092*i
                for low,high,near,far,margin,mat in ((0,.352,.586,.613,0,BRASS),
                                                      (.286,.328,.61,.622,.016,AMBER)):
                    prism(r,"warning",[(s*(4.113+.643*u),h+.553*(1-u)+v) for u,v in
                          ((margin,low),(1-margin,low),(1-margin,high),(margin,high))],
                          "z",t*near,t*far,mat)
            for i in range(5):
                y = .315+i*1.09
                disc(r,s*4.708,y,t*.589,.034,t*.027,STEEL,6)
            # Pancerz narożny z dwóch równoległych warstw.
            prism(r,"gusset",[(s*x,y) for x,y in ((4.372,5.058),(5.425,5.058),
                  (5.425,5.648),(4.506,6.567),(3.988,6.567),(3.988,5.534))],
                  "z",0,t*.785,DARK)
            prism(r,"elbow",[(s*x,y) for x,y in ((4.755,4.894),(5.5,4.894),
                  (5.5,5.603),(4.503,6.6),(3.702,6.6),(3.702,5.855),
                  (4.273,5.855),(4.755,5.373))],"z",t*.742,t*.974,ALLOY)
            for x,y in ((4.397,6.377),(4.893,5.886),(5.264,5.393),(4.927,5.096)):
                disc(r,x*s,y,.967*t,.079,t*.02,INK,12)
                disc(r,x*s,y,.978*t,.049,t*.021,STEEL,6)
            box(r,"guide",s*5.438,2.893,t*.791,.109,3.988,.141,ALLOY,.016)
            for y,h in ((.712,1.388),(4.619,.535)):
                panel(r,"shield",5.111*s,y,t*.811,.778,h,.313,.063,ALLOY)
                panel(r,"heel",5.111*s,y,t*.966,.616,h-.143,.051,.056,DARK)
                for u in SIDES:
                    for v in SIDES:
                        disc(r,s*5.111+u*.231,y+v*(h*.5-.146),t*.987,.039,t*.013,STEEL,6)
            for y in (.481,.624,.767,.91):
                box(r,"vent",s*5.11,y,.989*t,.415,.066,.02,INK)
            ram(r,(5.073*s,1.397,.853*t),(5.073*s,4.362,.853*t),.119)
            wire(r,[(s*x,y,t*.824) for x,y in ((4.847,1.301),(4.861,2.041),
                 (4.814,2.299),(4.827,3.663),(4.881,4.106),(4.874,4.451))],.041,INK,7)
            for y in (1.673,3.886):
                box(r,"clip",4.859*s,y,t*.807,.163,.152,.172,ALLOY,.017)
            for j in range(2):
                panel(r,"header",s*(1.022+2.031*j),5.337,t*.696,2.015,.412,.197,.062,DARK)
                box(r,"groove",s*(1.022+2.031*j),5.336,t*.794,1.868,.094,.035,INK)
            panel(r,"casing",s*1.623,5.951,t*.789,1.434,1.193,.39,.093,ALLOY)
            panel(r,"service",s*1.623,5.975,t*.982,1.162,.964,.033,.039,DARK)
            for u in SIDES:
                for v in SIDES:
                    disc(r,s*1.623+u*.624,5.953+v*.421,t*.977,.059,t*.023,STEEL,6)
            ram(r,(3.741*s,6.01,t*.764),(2.299*s,6.01,t*.764),.148)
            box(r,"strut",s*3.022,5.653,t*.695,1.392,.127,.141,STEEL,.013)
    for t in SIDES:
        panel(r,"bridge",0,5.974,t*.72,1.918,.59,.264,.07,DARK)
        panel(r,"groove",0,5.967,t*.857,1.683,.287,.038,.03,INK)
        box(r,"bar",0,5.933,t*.871,1.759,.119,.052,ALLOY,.017)


def export(name, preview):
    build,size,budget,direction = MODELS[name]
    ba.reset_scene()
    root = ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    meshes = list(root.children)
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
    triangles = sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    bounds = [(min(p[i] for p in points),max(p[i] for p in points)) for i in (0,2,1)]
    print(f"[kuznia] {name} {triangles}/{budget} {bounds}",flush=True)
    for i,((lo,hi),length) in enumerate(zip(bounds,size)):
        target = 0 if i==1 else -length/2
        if max(abs(lo-target),abs(hi-target-length))>.0001:
            raise ValueError(f"{name}: AABB {bounds} vs {size}")
    if triangles>budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    if name=="kz_blast_gate":
        # Każda ściana musi leżeć w całości nad otworem albo po jednej z jego stron.
        for obj in meshes:
            vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
            obj.data.calc_loop_triangles()
            for face in obj.data.loop_triangles:
                pts = [vertices[i] for i in face.vertices]
                if (min(p.z for p in pts)<5-1e-5 and min(p.x for p in pts)<4-1e-5
                        and max(p.x for p in pts)>-4+1e-5):
                    raise ValueError(f"{name}: naruszony prześwit 8 × 5 m: {pts}")
    ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    used = sorted({mat.name for obj in meshes for mat in obj.data.materials})
    if preview:
        def view(vector):
            return (-ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
        studio(root,PREVIEWS/(name+".png"))
        # Drugie ujęcie z wysokości oczu, osiem metrów od osi obiektu.
        scene = bpy.context.scene
        camera = scene.camera
        root.rotation_quaternion = view((.35,.27,1)) @ view((0,0,1)).inverted()
        camera.location = root.rotation_quaternion @ ba._city_point((0,1.65,8))
        target = root.rotation_quaternion @ ba._city_point((0,size[1]/2,0))
        camera.rotation_euler = (target-camera.location).to_track_quat("-Z","Y").to_euler()
        camera.data.type = "PERSP"
        camera.data.lens = camera.data.sensor_width*(8-size[2]/2)/(max(size[:2])*1.15)
        scene.render.filepath = str(PREVIEWS/(name+"_front.png"))
        bpy.ops.render.render(write_still=True)
    entry = dict(model=name,size=size,triangles=triangles,budget=budget,materials=used)
    if name=="kz_blast_gate":
        entry["clearance"] = [8,5]
    return entry


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",nargs="+")
    parser.add_argument("--no-preview",action="store_true")
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only = [n for item in opts.only or [] for n in item.split(",") if n]
    unknown = sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    path = PREVIEWS/"report.json"
    previous = json.loads(path.read_text(encoding="utf-8")) if only and path.exists() else []
    report = {item["model"]:item for item in previous}
    for name in only or MODELS:
        report[name] = export(name,not opts.no_preview)
        path.write_text(json.dumps(list(report.values()),indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
