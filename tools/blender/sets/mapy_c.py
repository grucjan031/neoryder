"""Modele do przebudowy map run2, run17–run22, run26, run27, boss6 (elementy główne i interaktywne).
Metry glTF, Y w górę, przód +Z, spód y = 0, środek x = z = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/mapy_c.py -- [--only mall_nova_star] [--no-preview]
"""
import sys
from math import cos, sin, tau, sqrt, pi
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector
import kz_hall as H
from kurogane_fusion import tube
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, surface, SIDES,
    STEEL, DARK, ALLOY, INK, AMBER, RUBBER, CREAM, BRASS, TILE, NAVY,
)

WHITE, VIOLET, BLUE, GREEN = "mat_light_white", "mat_neon_violet", "mat_neon_blue", "mat_neon_green"
WOOD, IVORY, CLOTH = "mat_wood", "mat_plaster", "mat_fabric"
H.MODELS.clear()


def _palette(base=H.palette):
    base()
    # Barwy tylko do podglądu; w grze materiały miejskie podmieniają się po nazwie.
    for name, rgb in (("mat_brk_olive",(.16,.2,.1)),("mat_brk_sand",(.5,.42,.26)),("mat_cave_rock",(.17,.18,.24))):
        H.ba.PALETTE[name] = ((*rgb,1),0)


H.palette = _palette
H.PREVIEWS = REPO/"artifacts/models/mapy_c"


def model(name, budget, view=(.5,.3,1)):
    def register(build):
        H.MODELS[name] = build, budget, view
        return build
    return register


def shard(r, origin, direction, near, waist, tip, radius, mat, sides=4, twist=0.):
    """Wydłużony kryształ: dwa stożki o wspólnej podstawie na osi `direction`."""
    o, d = Vector(origin), Vector(direction).normalized()
    side = d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized()
    up = d.cross(side)
    ring = [o+d*waist+(side*cos(twist+tau*i/sides)+up*sin(twist+tau*i/sides))*radius for i in range(sides)]
    pts = [tuple(p) for p in ring]+[tuple(o+d*near),tuple(o+d*tip)]
    faces = []
    for i in range(sides):
        j = (i+1)%sides
        faces += [(i,j,sides+1),(j,i,sides)]
    surface(r,"shard",pts,faces,mat)


def directions(n):
    # Równomierne kierunki na sferze (spirala złotego kąta).
    out = []
    for i in range(n):
        y = 1-2*(i+.5)/n
        a = i*2.399963
        q = sqrt(1-y*y)
        out.append((q*cos(a),y,q*sin(a)))
    return out


def hoop(r, centre, radius, tilt, spin, mat, thick, n=40, sides=5):
    c = Vector(centre)
    pts = []
    for i in range(n+1):
        a = tau*i/n
        x,y,z = radius*cos(a),0,radius*sin(a)
        y,z = -z*sin(tilt),z*cos(tilt)
        x,z = x*cos(spin)+z*sin(spin),-x*sin(spin)+z*cos(spin)
        pts.append(tuple(c+Vector((x,y,z))))
    wire(r,pts,thick,mat,sides)


@model("mall_nova_star",9000,(.4,.1,1))
def nova(r):
    # Kinetyczna rzeźba „Nova” Ø 5,2 m: rdzeń, 34 kryształy i trzy orbity.
    c = (0,2.5,0)
    for i,d in enumerate(directions(34)):
        long = 1.0 if i%3==0 else .74 if i%3==1 else .58
        tip = 2.6*long
        shard(r,c,d,.42,.95*long+.2,tip,.15+.1*long,(VIOLET,ALLOY,AMBER)[i%3],4,i)
        if i%3==1:
            # Stalowe kryształy mają świecącą szczelinę wzdłuż krawędzi.
            shard(r,c,(d[0]+.05,d[1]+.05,d[2]),.6,1.05,tip*.82,.12,WHITE,3,i)
    for d in directions(14):
        shard(r,c,d,.0,.5,.86,.3,AMBER,5)
    for radius,tilt,spin,mat,thick in ((2.3,.5,.3,BRASS,.045),(2.05,-.9,1.4,STEEL,.04),(1.72,1.35,2.4,VIOLET,.026)):
        hoop(r,c,radius,tilt,spin,mat,thick)
    # Zawiesie: korona i trzy odciągi do orbity.
    drum(r,"crown",0,0,5.02,5.2,.22,DARK,10)
    drum(r,"eye",0,0,4.7,5.02,.09,STEEL,8)
    for i in range(3):
        a = tau*i/3+.4
        rod(r,"stay",(.12*cos(a),5.05,.12*sin(a)),(1.5*cos(a),3.9,1.5*sin(a)),.018,STEEL,5)
    rod(r,"spine",(0,2.6,0),(0,4.8,0),.05,DARK,8)


# --- run18: koszary ---
OLIVE, SAND = "mat_brk_olive", "mat_brk_sand"


@model("brk_engine",7000,(.6,.25,1))
def engine(r):
    # Zespół napędowy transportera na zawiesiu: 3,2 x 2,0 x 1,7 m (kolizja), zaczep na y = 3.
    for z in (-.55,.55):
        beam(r,"skid",(-1.5,.09,z),(1.5,.09,z),.16,.18,DARK)
    for x in (-1.1,0,1.1):
        beam(r,"cross",(x,.14,-.6),(x,.14,.6),.14,.12,STEEL)
    prism(r,"block",[(-.62,.2),(.62,.2),(.74,.55),(.5,1.02),(-.5,1.02),(-.74,.55)],"x",-1.15,.75,OLIVE)
    for s in (-1,1):
        # Dwa rzędy głowic w układzie V z kolektorami.
        for i in range(4):
            x = -.92+i*.46
            box(r,"head",x,1.02,s*.42,.36,.34,.4,ALLOY,.04)
            disc(r,x,1.12,s*.63 if s>0 else s*.67,.09,.04,DARK,8)
            wire(r,[(x,.86,s*.62),(x,.68,s*.8),(x+.1,.55,s*.8)],.045,STEEL,6)
        rod(r,"manifold",(-1.1,.52,s*.8),(.95,.52,s*.8),.085,BRASS,8)
    box(r,"cover",-.23,1.2,0,1.7,.16,.42,DARK,.03)
    strip(r,-.95,1.3,.0,1.4,0,.1,AMBER,.02)
    # Turbosprężarka i chłodnica na końcach.
    rod(r,"turbo",(.78,1.05,0),(1.18,1.05,0),.33,STEEL,14)
    rod(r,"inlet",(1.18,1.05,0),(1.42,1.05,0),.2,DARK,12,.27)
    rod(r,"glow",(1.36,1.05,0),(1.43,1.05,0),.15,AMBER,12)
    box(r,"radiator",-1.36,.78,0,.24,1.1,1.2,DARK,.03)
    for i in range(7):
        box(r,"fin",-1.5,.34+i*.145,0,.05,.05,1.1,ALLOY)
    rod(r,"shaft",(.75,.5,0),(1.52,.5,0),.13,ALLOY,10)
    drum(r,"flange",0,0,1.28,1.34,.02,DARK,6)
    # Trawersa i cztery łańcuchy.
    beam(r,"spreader",(-1.15,2.05,0),(1.15,2.05,0),.16,.2,BRASS)
    for x in (-1.1,1.1):
        for z in (-.55,.55):
            rod(r,"chain",(x,.2,z),(x*.98,2.0,z*.1),.03,STEEL,5)
        rod(r,"sling",(x*.95,2.12,0),(0,2.95,0),.035,STEEL,5)
    box(r,"hook",0,2.95,0,.22,.22,.16,DARK,.03)


@model("brk_neon_crest",3000,(.1,.05,1))
def crest(r):
    # Neon garnizonu: tarcza, piorun i trzy szewrony; plecy na z = 0.
    shield = [(-1.35,2.5),(1.35,2.5),(1.35,1.1),(0,0),(-1.35,1.1)]
    prism(r,"back",shield,"z",0,.08,DARK)
    inner = [(x*.9,(y-1.35)*.9+1.35) for x,y in shield]
    for a,b in zip(inner,inner[1:]+inner[:1]):
        rod(r,"tube",(*a,.13),(*b,.13),.032,GREEN,6)
    from hideout_tech import bolt_outline
    prism(r,"bolt",bolt_outline(0,1.12,1.12),"z",.1,.16,AMBER)
    for i in range(3):
        y = .92-i*.26
        w = .8-i*.2
        for s in (-1,1):
            rod(r,"chevron",(s*w,y+.2,.13),(0,y-.18,.13),.035,AMBER,6)
    for x,y in ((-1.1,2.3),(1.1,2.3),(-1.1,1.3),(1.1,1.3)):
        disc(r,x,y,.08,.05,.05,STEEL,8)


@model("brk_gas_rack",3500,(.5,.25,1))
def gas_rack(r):
    # Klatka z trzema butlami gazu 1,3 x 1,7 x 0,6 m; pasy ostrzegawcze i zawory.
    box(r,"base",0,.06,0,1.3,.12,.62,DARK,.02)
    for x in (-.62,.62):
        for z in (-.27,.27):
            beam(r,"post",(x,.1,z),(x,1.55,z),.05,.05,STEEL)
        beam(r,"rail",(x,1.5,-.27),(x,1.5,.27),.05,.05,STEEL)
    for y in (.6,1.5):
        beam(r,"bar",(-.62,y,-.27),(.62,y,-.27),.05,.05,STEEL)
    beam(r,"bar",(-.62,.6,.29),(.62,.6,.29),.05,.05,BRASS)
    for x,m in ((-.39,BRASS),(0,CREAM),(.39,BRASS)):
        drum(r,"bottle",x,0,.12,1.22,.17,m,14)
        drum(r,"shoulder",x,0,1.22,1.38,.17,m,14,.06)
        drum(r,"band",x,0,.82,.92,.176,DARK,14)
        drum(r,"valve",x,0,1.38,1.5,.04,ALLOY,8)
        rod(r,"wheel",(x-.02,1.5,.0),(x+.02,1.5,.0),.075,INK,8)
        wire(r,[(x,1.46,.04),(x,1.5,.16),(x+.12,1.58,.2),(x+.2,1.62,-.2)],.016,RUBBER,5)
    rod(r,"line",(-.6,1.62,-.22),(.6,1.62,-.22),.03,BRASS,8)


# --- run20: pustostan ---
@model("pst_piano",5000,(.5,.3,1))
def piano(r):
    # Pianino na pasach: 1,6 x 1,35 x 0,75 m, klawiatura od +Z; zaczep na y = 2,6.
    box(r,"back",0,.72,-.2,1.56,1.2,.3,WOOD,.03)
    box(r,"lid",0,1.35,-.17,1.62,.06,.4,DARK,.02)
    box(r,"panel",0,.34,.0,1.44,.5,.06,DARK,.01)
    box(r,"music",0,1.02,.0,1.4,.5,.05,WOOD,.01)
    for x in (-.45,.45):
        slab(r,"inlay",x,1.0,.03,.5,.02,.02,.004,BRASS)
        wire(r,[(x-.2,1.1,.035),(x,1.2,.035),(x+.2,1.1,.035)],.012,BRASS,5)
    box(r,"bed",0,.66,.18,1.56,.12,.38,WOOD,.02)
    box(r,"white",0,.735,.21,1.36,.03,.24,CREAM)
    n = 24
    for i in range(1,n):
        x = -.68+i*1.36/n
        box(r,"gap",x,.752,.21,.007,.006,.24,INK)
        if i%7 not in (3,0):
            box(r,"black",x,.765,.16,.028,.035,.14,INK)
    for s in (-1,1):
        box(r,"cheek",s*.74,.74,.18,.1,.2,.4,DARK,.02)
        beam(r,"leg",(s*.7,.0,.32),(s*.7,.62,.32),.1,.1,DARK)
        box(r,"foot",s*.7,.06,.06,.12,.12,.62,DARK,.02)
        for z in (-.38,.42):
            rod(r,"strap",(s*.5,.02,z),(s*.42,1.4,z*.8),.022,AMBER,4)
            rod(r,"strap",(s*.42,1.4,z*.8),(0,2.55,0),.022,AMBER,4)
        beam(r,"under",(s*.5,.02,-.38),(s*.5,.02,.42),.05,.02,AMBER)
    for x in (-.1,.1):
        box(r,"pedal",x,.08,.08,.06,.03,.16,BRASS)
    box(r,"hook",0,2.6,0,.12,.14,.1,STEEL,.02)


@model("pst_stove",4000,(.5,.35,1))
def stove(r):
    # Kuchenka z butlą gazu: cel do rozstrzelania, 1,3 x 1,15 x 0,65 m.
    box(r,"body",-.3,.45,0,.62,.82,.6,CREAM,.03)
    box(r,"top",-.3,.88,0,.66,.05,.64,DARK,.01)
    box(r,"door",-.3,.42,.31,.5,.44,.03,DARK,.02)
    box(r,"window",-.3,.44,.33,.34,.2,.012,AMBER)
    rod(r,"handle",(-.5,.68,.36),(-.1,.68,.36),.016,ALLOY,6)
    for i in range(4):
        disc(r,-.5+i*.13,.8,.3,.03,.03,INK,8)
    for x in (-.46,-.14):
        for z in (-.15,.15):
            drum(r,"burner",x,z,.9,.93,.09,STEEL,10)
            drum(r,"flame",x,z,.93,.95,.05,BLUE,8)
    # Garnek i patelnia.
    drum(r,"pot",-.46,-.13,.95,1.12,.13,ALLOY,12)
    drum(r,"soup",-.46,-.13,1.12,1.125,.115,GREEN,12)
    drum(r,"bottle",.36,0,.04,.52,.2,BRASS,14)
    drum(r,"shoulder",.36,0,.52,.64,.2,BRASS,14,.07)
    drum(r,"band",.36,0,.24,.32,.206,DARK,14)
    drum(r,"foot",.36,0,0,.05,.17,DARK,12)
    drum(r,"valve",.36,0,.64,.74,.035,ALLOY,8)
    wire(r,[(.36,.72,0),(.22,.84,-.1),(.1,.7,-.28),(-.02,.6,-.3)],.02,RUBBER,6)


@model("pst_neon_moon",3000,(.1,.05,1))
def neon_moon(r):
    # Stary neon hotelu z ulicy, postawiony pod ścianą: księżyc, gwiazdy i chmura na stelażu.
    for x in (-1.0,1.0):
        beam(r,"post",(x,0,.03),(x,2.0,.03),.07,.05,STEEL)
        beam(r,"foot",(x,.03,-.0),(x,.03,.4),.08,.06,DARK)
    for y in (.5,1.8):
        beam(r,"rail",(-1.1,y,.03),(1.1,y,.03),.05,.06,STEEL)
    pts = []
    for i in range(19):
        a = .5+i*(tau-1.0)/18
        pts.append((-.25+.62*cos(a),1.35+.62*sin(a),.12))
    inner = [(.02+.5*cos(.75+i*(tau-1.5)/14),1.35+.5*sin(.75+i*(tau-1.5)/14),.12) for i in range(15)]
    wire(r,pts,.03,AMBER,6)
    wire(r,inner,.024,AMBER,6)
    for x,y,h in ((.72,1.75,.26),(.95,1.2,.18),(.45,1.3,.16)):
        for k in range(2):
            a = k*pi/2+.3
            rod(r,"star",(x-h*cos(a),y-h*sin(a),.12),(x+h*cos(a),y+h*sin(a),.12),.022,VIOLET,6)
    cloud = [(-.95,.62,.12),(-.8,.82,.12),(-.5,.78,.12),(-.3,.95,.12),(.05,.92,.12),(.2,.74,.12),(.5,.78,.12),(.62,.6,.12),(-.95,.6,.12)]
    wire(r,cloud,.028,BLUE,6)
    box(r,"box",.8,.28,.12,.4,.34,.2,DARK,.02)
    wire(r,[(.8,.44,.16),(.6,.55,.14),(.4,.6,.12)],.014,RUBBER,5)


# --- run27: krąg echa ---
@model("ech_bell",5000,(.4,.15,1))
def bell(r):
    # Dzwon Kręgu Echa Ø 2,2 m, spód y = 0, zaczep na y = 3.
    profile = [(0,1.1),(.12,1.08),(.3,.96),(.7,.8),(1.3,.7),(1.75,.62),(2.0,.45),(2.12,.2)]
    for (y0,r0),(y1,r1) in zip(profile,profile[1:]):
        drum(r,"bell",0,0,y0,y1,r0,BRASS,28,r1)
    for y,q,m in ((.2,1.05,DARK),(.62,.85,VIOLET),(1.5,.7,DARK),(1.62,.68,AMBER)):
        hoop(r,(0,y,0),q,0,0,m,.028,28,5)
    for i in range(8):
        a = tau*i/8
        x,z = .8*cos(a),.8*sin(a)
        rod(r,"rune",(x*1.02,.8,z*1.02),(x*.94,1.25,z*.94),.026,VIOLET,5)
    rod(r,"clapper",(0,.1,0),(0,1.9,0),.05,DARK,8)
    drum(r,"ball",0,0,.08,.3,.16,STEEL,12)
    drum(r,"crown",0,0,2.12,2.24,.26,DARK,12)
    for i in range(3):
        a = tau*i/3
        wire(r,[(.2*cos(a),2.2,.2*sin(a)),(.24*cos(a),2.5,.24*sin(a)),(0,2.68,0)],.045,BRASS,6)
    rod(r,"chain",(0,2.66,0),(0,3.0,0),.05,STEEL,6)


# --- boss6: jaskinia ---
ROCK = "mat_cave_rock"


@model("cave_stalactite_drop",3000,(.5,.05,1))
def stalactite(r):
    # Kępa stalaktytów, która spada: czubki w dół (y = 0), podstawa na y = 4,2.
    import random
    rng = random.Random(6)
    def fang(x,z,tip,top,radius,mat=ROCK,sides=7):
        levels = 5
        rings = []
        for k in range(levels+1):
            t = k/levels
            q = radius*(.04+.96*t**1.35)
            rings.append([(x+q*cos(tau*i/sides)*rng.uniform(.86,1.12),tip+(top-tip)*t,
                           z+q*sin(tau*i/sides)*rng.uniform(.86,1.12)) for i in range(sides)])
        verts = [p for ring in rings for p in ring]
        faces = [(k*sides+i,k*sides+(i+1)%sides,(k+1)*sides+(i+1)%sides,(k+1)*sides+i)
                 for k in range(levels) for i in range(sides)]
        faces += [tuple(range(sides)),tuple(levels*sides+i for i in range(sides))]
        surface(r,"fang",verts,faces,mat)
    fang(0,0,0,4.2,.95)
    for i,(d,tip,q) in enumerate(((.8,1.3,.5),(.85,1.9,.45),(.75,.9,.48),(.9,2.3,.4),(.8,1.6,.46))):
        a = tau*i/5+.3
        fang(d*cos(a),d*sin(a),tip,4.2,q)
    for i in range(4):
        a = tau*i/4+.9
        o = (.55*cos(a),2.6+.2*i,.55*sin(a))
        shard(r,o,(cos(a),-.7,sin(a)),0,.25,.8,.11,AMBER if i%2 else VIOLET,5)


if __name__=="__main__":
    H.main()
