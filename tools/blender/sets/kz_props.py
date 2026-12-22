"""Rzeczy mieszkańców Kamiennej: meble, pranie, kuchnia, narzędzia, zieleń. Metry glTF, Y w górę, przód +Z.
AABB: środek x = z = 0, spód y = 0; modele ścienne mają tył w z = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_props.py -- [--only kz_washer] [--no-preview]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk, bolt_outline
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, knob, spark, pull, fan,
    pillow, blanket, bowl, lettering, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN, STONE,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, GLASS, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_props"
model = H.model


def ringy(cx, cy, cz, rad, axis="y", n=16, squash=1):
    out = []
    for i in range(n+1):
        a = tau*i/n
        u,v = rad*cos(a),rad*squash*sin(a)
        out.append({"y":(cx+u,cy,cz+v),"z":(cx+u,cy+v,cz),"x":(cx,cy+u,cz+v)}[axis])
    return out


def leaf(r, a, b, w, mat=TILE):
    # Liść: pięć przekrojów załamanych na nerwie, czubek opada.
    (x,y,z),(u,v,t) = a,b
    dx,dz = u-x,t-z
    l = (dx*dx+dz*dz)**.5 or 1
    px,pz = -dz/l*w*.62,dx/l*w*.62
    rows = []
    for q,k,lift in ((0,.12,0),(.25,.8,.022),(.55,1,.026),(.82,.6,.01),(1,.06,-.012)):
        cx,cy,cz = x+dx*q,y+(v-y)*q+lift,z+dz*q
        rows.append([(cx-px*k,cy+.18*w*k,cz-pz*k),(cx,cy,cz),(cx+px*k,cy+.18*w*k,cz+pz*k)])
    blanket(r,"leaf",rows,mat,.005)


@model((.2,.9,.6),4200)
def rug(r):
    # Dywan 4,2 × 3 m ze wzorem z pasów i rombów, z frędzlami i zagiętym rogiem.
    slab(r,"base",0,0,0,4,.014,3,.03,NAVY)
    for w,d,m,y in ((3.8,2.8,RUST,.016),(3.5,2.5,FABRIC,.018),(3.38,2.38,NAVY,.02)):
        slab(r,"band",0,.004,0,w,y-.004,d,.02,m)
    for i in range(5):
        x = -1.28+i*.64
        for s,m,y in ((.5,CREAM,.0225),(.38,RUST,.0245),(.24,FABRIC,.0265),(.1,CREAM,.0285)):
            prism(r,"rhomb",[(x-s*.62,0),(x,-s*1.6),(x+s*.62,0),(x,s*1.6)],"y",.01,y,m)
    for i in range(12):
        for s in SIDES:
            prism(r,"tooth",[(-1.62+i*.295,s*1.13),(-1.48+i*.295,s*.98),(-1.34+i*.295,s*1.13)][::s],"y",.01,.0225,CREAM)
    for i in range(40):
        z = -1.46+i*.075
        for s in SIDES:
            beam(r,"fringe",(s*2,.008,z),(s*(2.09+.012*(i%3)),.005,z+.02*((i*7)%3-1)),.024,.006,CREAM)


@model((.3,.9,.8),1600)
def snacks(r):
    # Otwarte pudełko, dwa kawałki pizzy, puszki i kubek z długopisami.
    slab(r,"carton",0,0,.05,.44,.03,.44,.01,CREAM)
    box(r,"lid",0,.17,-.2,.44,.36,.014,CREAM)
    spark(r,0,.06,-.188,.2,RUST)
    drum(r,"disc",0,.05,.03,.036,.19,PAPER,20)
    for i in (0,1,3):
        a = i*tau/6
        prism(r,"slice",[(.01*cos(a+.5),.05+.01*sin(a+.5)),(.17*cos(a),.05+.17*sin(a)),(.18*cos(a+.5),.05+.18*sin(a+.5)),(.17*cos(a+1),.05+.17*sin(a+1))],"y",.036,.052,BRASS)
        for k in range(3):
            q = a+.25+k*.25
            drum(r,"top",(.07+.04*k)*cos(q),.05+(.07+.04*k)*sin(q),.05,.057,.018,RUST,8)
    for x,z,m,tip in ((.34,-.1,NAVY,0),(.38,.12,TILE,0),(-.36,.18,BRASS,1)):
        if tip:
            rod(r,"can",(x-.06,.034,z),(x+.06,.034,z+.03),.034,m,12)
        else:
            drum(r,"can",x,z,.004,.116,.034,m,12)
            drum(r,"rim",x,z,0,.004,.028,STEEL,12)
            drum(r,"rim",x,z,.116,.124,.029,STEEL,12)
            box(r,"tab",x+.006,.127,z,.024,.004,.012,STEEL)
    drum(r,"mug",-.36,-.12,0,.1,.04,CREAM,14)
    wire(r,ringy(-.41,.05,-.12,.028,"z",10),.007,CREAM,5)


@model((.4,.5,1),2600)
def boots(r):
    # Wycieraczka i trzy pary butów, każda inaczej postawiona.
    slab(r,"mat",0,0,0,.92,.016,.44,.02,RUBBER)
    for i in range(14):
        box(r,"rib",-.41+i*.063,.019,0,.02,.008,.4,INK)
    for x,z,a,m,h in ((-.32,-.04,.1,RUST,.2),(-.18,-.02,-.05,RUST,.2),(.04,0,.02,NAVY,.12),(.16,.05,.3,NAVY,.12),(.31,-.03,0,FABRIC,.26),(.42,-.05,-.12,FABRIC,.26)):
        c,s = cos(a),sin(a)
        def p(u,v): return (x+u*c+v*s,z-u*s+v*c)
        fx,fz = p(0,.07); bx,bz = p(0,-.07)
        form(r,"sole",*p(0,.01),[(.018,.052,.135,0),(.045,.052,.135,0)],INK,12)
        form(r,"toe",fx,fz,[(.045,.048,.075,0),(.085,.044,.07,0),(.105,.028,.045,0)],m,12)
        form(r,"shaft",bx,bz,[(.045,.045,.055,0),(h*.7,.04,.05,0),(h,.046,.056,0)],m,12)
        form(r,"hole",bx,bz,[(h,.036,.046,0),(h+.003,.034,.044,0)],INK,12)
        for k in range(3):
            u = p(-.03,.0+.025*k); w = p(.03,.0+.025*k)
            rod(r,"lace",(u[0],.095+.03*(2-k)*(h/.2),u[1]),(w[0],.095+.03*(2-k)*(h/.2),w[1]),.005,CREAM,4)


@model((.5,.45,1),3200)
def toy_chest(r):
    # Skrzynia po częściach zamiennych, pełna zabawek, z krzywo domalowaną koroną.
    for i in range(3):
        for s in SIDES:
            box(r,"plank",0,.09+i*.135,s*.23,.86,.126,.03,WOOD,.008)
            box(r,"plank",s*.42,.09+i*.135,0,.03,.126,.44,WOOD,.008)
    box(r,"floor",0,.04,0,.82,.04,.44,DARK)
    for x in SIDES:
        for z in SIDES:
            box(r,"corner",x*.42,.23,z*.23,.06,.45,.06,ALLOY,.008)
    box(r,"lid",0,.6,-.33,.9,.42,.03,WOOD,.01)
    for x in SIDES:
        box(r,"hinge",x*.28,.44,-.25,.09,.07,.02,STEEL)
    prism(r,"crown",[(-.12,.14),(-.12,.3),(-.05,.22),(0,.33),(.06,.22),(.13,.3),(.12,.14)],"z",.246,.254,BRASS)
    # Pociąg, piłka, miś z łatą i klocki.
    box(r,"train",-.2,.47,.05,.26,.1,.12,TILE,.02)
    box(r,"cab",-.28,.56,.05,.09,.09,.11,NAVY,.01)
    drum(r,"stack",-.12,.05,.52,.6,.02,BRASS,8)
    for x in (-.28,-.12):
        for z in SIDES:
            disc(r,x,.43,.05+z*.065,.035,z*.015,INK,12)
    form(r,"ball",.02,-.08,[(.36,.03,.03,0),(.4,.08,.08,0),(.46,.1,.1,0),(.52,.08,.08,0),(.56,.03,.03,0)],VIOLET,14)
    form(r,"bear",.25,.02,[(.34,.07,.06,0),(.42,.1,.09,0),(.5,.08,.07,0)],RUST,12)
    form(r,"head",.25,.03,[(.49,.04,.04,0),(.54,.075,.07,0),(.6,.07,.065,0),(.64,.03,.03,0)],RUST,12)
    for s in SIDES:
        disc(r,.25+s*.06,.64,.01,.028,.02,RUST,10)
        disc(r,.25+s*.026,.58,.095,.009,.01,INK,6)
    chunk(r,"block",(.02,.47,.14),(.08,.08,.08),(12,30,5),CREAM)
    chunk(r,"block",(-.02,.43,-.16),(.08,.08,.08),(0,50,0),NAVY)


@model((.5,.5,1),2200)
def side_table(r):
    # Szpula po kablu jako stolik: radio, świeca, okulary, książka grzbietem w górę.
    drum(r,"flange",0,0,.0,.045,.36,WOOD,20)
    drum(r,"core",0,0,.045,.5,.13,WOOD,14)
    drum(r,"flange",0,0,.5,.55,.42,WOOD,22)
    for i in range(6):
        a = tau*i/6
        rod(r,"stave",(.17*cos(a),.045,.17*sin(a)),(.17*cos(a),.5,.17*sin(a)),.022,RUST,6)
        rod(r,"nut",(.3*cos(a),.55,.3*sin(a)),(.3*cos(a),.56,.3*sin(a)),.018,STEEL,6)
    wire(r,[(.2*cos(t*.7),.08+t*.02,.2*sin(t*.7)) for t in range(18)],.014,INK,5)
    panel(r,"radio",-.12,.65,-.1,.32,.2,.12,.03,TILE)
    disc(r,-.2,.65,-.038,.062,.01,INK,14)
    for i in range(4):
        box(r,"grille",-.2,.612+i*.025,-.026,.1,.008,.006,ALLOY)
    panel(r,"dial",-.06,.68,-.038,.12,.05,.01,.01,AMBER)
    knob(r,-.03,.61,-.038,.4,.02)
    rod(r,"antenna",(.02,.74,-.12),(.2,1.0,-.18),.005,STEEL,5)
    drum(r,"saucer",.2,.1,.55,.562,.06,CREAM,14)
    drum(r,"candle",.2,.1,.562,.65,.025,PAPER,10)
    drum(r,"flame",.2,.1,.655,.69,.01,AMBER,8,.002)
    for s in SIDES:
        beam(r,"book",(.0,.56,.2),(s*.075,.6,.2),.16,.008,NAVY,up=(0,1,0))
    drum(r,"mug",-.24,.16,.55,.64,.036,RUST,12)
    wire(r,ringy(-.285,.595,.16,.024,"z",10),.006,RUST,5)


@model((.3,.2,1),5200)
def coat_rack(r):
    # Listwa na ścianie z płaszczem przeciwdeszczowym, kamizelką, czapką, torbą i parasolem. Tył z = 0.
    box(r,"board",0,1.75,.015,1.5,.16,.03,WOOD,.01)
    box(r,"shelf",0,1.92,.12,1.5,.03,.24,WOOD,.008)
    for x in (-.6,.6):
        beam(r,"stay",(x,1.8,.03),(x,1.905,.2),.03,.02,ALLOY)
    hooks = (-.6,-.2,.2,.6)
    for x in hooks:
        wire(r,[(x,1.78,.03),(x,1.74,.1),(x,1.78,.14)],.01,BRASS,6)
    # Płaszcz: fałdy jako przesunięte przekroje.
    def coat(cx, top, w, h, d, m, folds=7):
        rows = []
        for j in range(6):
            t = j/5
            hw = w*(.34+.2*t**.6)
            row = []
            for i in range(folds*2+1):
                u = -1+i/folds
                row.append((cx+hw*u,top-h*t,.05+d*(.55+.45*(1-u*u))*(.6+.5*t)+(.018 if i%2 else -.012)*t))
            rows.append(row)
        blanket(r,"coat",rows,m,.02)
        # Ramiona, rękawy i postawiony kołnierz.
        for s in SIDES:
            q = w*.34*s
            wire(r,[(cx+q*.5,top+.0,.09),(cx+q*1.0,top-.05,.1),(cx+q*1.45,top-.2,.12),(cx+q*1.62,top-h*.42,.15),(cx+q*1.6,top-h*.62,.17)],w*.11,m,9)
            beam(r,"collar",(cx+q*.1,top-.1,.19),(cx+q*.55,top+.04,.12),.07,.02,m)
        rod(r,"hanger",(cx,top-.02,.09),(cx,top+.05,.09),.012,INK,6)
    coat(-.6,1.74,.5,1.12,.16,NAVY)
    coat(.2,1.74,.42,.7,.14,BRASS)
    for y in (1.32,1.18):
        box(r,"stripe",.2,y,.225,.34,.045,.014,PAPER)
    for i in range(4):
        disc(r,-.6,1.5-i*.2,.235,.012,.01,STEEL,8)
    wire(r,[(-.2,1.76,.12),(-.28,1.4,.13),(-.3,1.18,.13)],.012,RUST,5)
    wire(r,[(-.2,1.76,.12),(-.12,1.4,.13),(-.1,1.18,.13)],.012,RUST,5)
    slab(r,"satchel",-.2,.9,.12,.32,.3,.14,.03,RUST)
    box(r,"flap",-.2,1.12,.197,.32,.17,.014,WOOD,.004)
    box(r,"buckle",-.2,1.05,.21,.04,.05,.01,BRASS)
    form(r,"cap",.6,.12,[(1.66,.1,.1,0),(1.72,.105,.105,0),(1.79,.08,.08,0),(1.82,.03,.03,0)],TILE,14)
    slab(r,"peak",.6,1.655,.23,.16,.014,.1,.04,TILE)
    rod(r,"umbrella",(.42,.06,.2),(.5,1.0,.06),.03,INK,8)
    wire(r,[(.5,1.0,.06),(.51,1.09,.05),(.46,1.11,.06),(.44,1.05,.07)],.012,WOOD,6)
    for x,m in ((-.45,CREAM),(-.1,NAVY),(.3,RUST)):
        slab(r,"box",x,1.935,.12,.26,.12+.05*(x>0),.2,.01,m)


@model((.5,.35,1),2600)
def awning(r):
    # Daszek z pasiastej plandeki 2,5 × 1,2 m, z falbaną i łatą; tył z = 0, spód falbany y = 0.
    n = 10
    for i in range(n):
        x0,x1 = -1.25+i*.25,-1+i*.25
        m = (TILE,CREAM)[i%2] if i!=6 else NAVY
        pts = [(.02,.58),(.4,.5+.012*(i%3)),(.8,.36+.014*((i+1)%3)),(1.18,.19)]
        for (z0,y0),(z1,y1) in zip(pts,pts[1:]):
            blanket(r,"strip",[[(x0,y0,z0),(x1,y0,z0)],[(x0,y1,z1),(x1,y1,z1)]],m,.014)
        prism(r,"frill",[(x0,.2),(x1,.2),(x1-.02,.05),(x0+.125,0),(x0+.02,.05)][::-1],"z",1.17,1.184,m)
    rod(r,"front",(-1.27,.2,1.17),(1.27,.2,1.17),.02,STEEL,8)
    rod(r,"wall",(-1.27,.58,.03),(1.27,.58,.03),.026,ALLOY,8)
    for x in (-1.2,0,1.2):
        rod(r,"arm",(x,.05,.02),(x,.21,1.15),.015,STEEL,6)
        rod(r,"rafter",(x,.56,.03),(x,.2,1.17),.012,STEEL,6)
        box(r,"plate",x,.05,.012,.1,.14,.024,ALLOY,.006)
    for i in range(6):
        disc(r,-1+i*.4,.12,1.19,.012,.008,BRASS,8)


@model((.5,.3,1),2800)
def washer(r):
    # Pralka z odzysku: bulaj z praniem, programator z tramwaju, tabliczka i przewody z tyłu.
    box(r,"body",0,.49,0,.68,.9,.64,CREAM,.03)
    box(r,"plinth",0,.03,0,.62,.06,.58,INK)
    panel(r,"fascia",0,.86,.325,.64,.13,.03,.02,ALLOY)
    knob(r,.22,.86,.342,.8,.034)
    panel(r,"drawer",-.2,.86,.342,.2,.08,.02,.012,CREAM)
    for i,m in enumerate((GREEN,AMBER,INK)):
        disc(r,.0+i*.045,.86,.342,.012,.01,m,8)
    disc(r,0,.46,.318,.235,.03,ALLOY,28)
    disc(r,0,.46,.348,.2,.02,STEEL,28)
    disc(r,0,.46,.352,.165,.02,GLASS,24)
    for i in range(9):
        a = i*2.4
        chunk(r,"wash",(.09*cos(a),.42+.07*sin(a),.366),(.09,.05,.02),(0,0,i*40),(NAVY,CREAM,RUST,TILE)[i%4])
    wire(r,ringy(0,.46,.374,.18,"z",24),.012,ALLOY,6)
    box(r,"latch",.22,.46,.36,.05,.1,.03,DARK,.008)
    for s in SIDES:
        box(r,"hinge",-.225,.46+s*.07,.352,.05,.035,.03,DARK)
    box(r,"hatch",.2,.13,.324,.17,.1,.012,ALLOY)
    slab(r,"folded",-.12,.945,.02,.32,.06,.26,.02,NAVY)
    slab(r,"folded",-.11,1.005,.02,.3,.05,.25,.02,CREAM)
    drum(r,"powder",.2,.06,.945,1.12,.07,TILE,14)
    drum(r,"lid",.2,.06,1.12,1.14,.074,CREAM,14)
    wire(r,[(-.2,.7,-.32),(-.22,.95,-.36),(-.2,1.12,-.35)],.022,RUBBER,7)
    wire(r,[(.2,.2,-.32),(.24,.3,-.38),(.22,.8,-.35)],.028,ALLOY,7)


@model((.5,.6,1),2600)
def basket(r):
    # Wiklinowy kosz z praniem, które się nie mieści.
    for k in range(7):
        y = .02+k*.065
        rad = .24+.012*k
        wire(r,[(x*1.15,y+(.014 if i%2 else -.004),z*.85) for i,(x,_,z) in enumerate(ringy(0,0,0,rad,n=22))],.022,(WOOD,BRASS)[k%2],5)
    for i in range(16):
        a = tau*i/16
        rod(r,"stake",(.26*cos(a),.0,.19*sin(a)),(.36*cos(a),.46,.265*sin(a)),.012,WOOD,5)
    drum(r,"floor",0,0,0,.02,.22,WOOD,16)
    for s in SIDES:
        wire(r,[(s*.35,.42,-.07),(s*.41,.5,-.05),(s*.41,.5,.05),(s*.35,.42,.07)],.016,WOOD,6)
    form(r,"heap",0,0,[(.36,.27,.19,0),(.48,.29,.2,0),(.57,.18,.13,.02),(.61,.05,.05,.02)],CREAM,14)
    for i,(m,x,z,a) in enumerate(((NAVY,-.12,.08,30),(RUST,.14,-.04,-20),(TILE,.02,.14,70),(FABRIC,.1,.1,10))):
        chunk(r,"cloth",(x,.53+.02*i,z),(.24,.05,.15),(8*i-10,a,14-9*i),m)
    blanket(r,"sleeve",[[(-.12,.5,.16),(-.02,.5,.18)],[(-.13,.42,.27),(-.03,.42,.29)],[(-.14,.24,.31),(-.05,.25,.33)],[(-.15,.12,.31),(-.07,.13,.33)]],NAVY,.018)


@model((.4,.25,1),3600)
def clothes_line(r):
    # Stojak z suszącym się praniem 2 m: koszule, skarpety nie do pary, ręcznik z błyskawicą.
    for x in SIDES:
        for z in SIDES:
            rod(r,"leg",(x*1.0,1.62,0),(x*1.02,.02,z*.32),.018,STEEL,7)
            rod(r,"foot",(x*1.02,.0,z*.32),(x*1.02,.03,z*.32),.028,INK,8)
        rod(r,"spread",(x*1.013,.6,-.2),(x*1.013,.6,.2),.012,STEEL,6)
    for z,y in ((0,1.62),(-.16,1.2),(.16,1.2)):
        rod(r,"line",(-1.02,y,z),(1.02,y,z),.009 if z else .016,STEEL if z else ALLOY,6)
    def cloth(x0,x1,y,z,h,m,sway=.03):
        rows = []
        for j in range(5):
            t = j/4
            rows.append([(x0+(x1-x0)*i/6,y-h*t,z+.02+sway*t*sin(i*1.3+x0*5)+.01*t*(i%2)) for i in range(7)])
        blanket(r,"cloth",rows,m,.012)
        for x in (x0+.05,x1-.05):
            box(r,"peg",x,y+.01,z+.02,.02,.07,.03,WOOD)
    cloth(-.92,-.42,1.63,0,.66,CREAM)
    for s in SIDES:
        blanket(r,"arm",[[(-.67+s*.24,1.6,.02),(-.67+s*.25,1.42,.03)],[(-.67+s*.36,1.4,.05),(-.67+s*.29,1.32,.05)],[(-.67+s*.4,1.2,.05),(-.67+s*.3,1.18,.05)]],CREAM,.014)
    cloth(-.3,.2,1.63,0,.8,NAVY)
    prism(r,"spark",bolt_outline(-.06,1.0,.32),"z",.07,.078,BRASS)
    cloth(.32,.88,1.63,0,.5,RUST)
    for i,m in enumerate((TILE,CREAM,VIOLET,NAVY,FABRIC)):
        x = -.7+i*.3
        cloth(x,x+.1,1.21,.16,.2+.03*(i%3),m,.015)
        box(r,"foot",x+.075,1.02-.03*(i%3),.2,.13,.055,.03,m,.01)


@model((.5,.4,1),2600)
def plant(r):
    # Monstera w wiadrze po farbie, podparta rurką.
    drum(r,"bucket",0,0,.0,.3,.15,ALLOY,18,.18)
    drum(r,"rim",0,0,.29,.32,.19,STEEL,18)
    drum(r,"soil",0,0,.27,.305,.165,INK,16)
    wire(r,[(-.18,.3,0),(-.19,.4,.1),(0,.44,.15),(.19,.4,.1),(.18,.3,0)],.007,STEEL,5)
    panel(r,"label",0,.15,.17,.16,.12,.02,.01,CREAM)
    strip(r,-.05,.14,.182,.1,.02,.014,RUST)
    rod(r,"stake",(.02,.3,-.03),(.05,1.1,-.05),.012,BRASS,6)
    for i in range(13):
        a = i*2.39996
        h = .5+.045*i
        l = .33-.012*i
        b = (.02*cos(a),.3,.02*sin(a))
        m = (l*.55*cos(a),h,l*.55*sin(a))
        e = (l*1.25*cos(a),h-.05+.02*(i%3),l*1.25*sin(a))
        wire(r,[b,(m[0]*.4,h*.75,m[2]*.4),m],.009,TILE,4)
        leaf(r,m,e,.13)


@model((.5,.6,1),1400)
def pallet(r):
    for i in range(7):
        box(r,"deck",-.54+i*.18,.125,0,.13,.022,1,WOOD,.004)
    for z in (-.42,0,.42):
        box(r,"runner",0,.103,z,1.2,.022,.11,WOOD)
        for x in (-.52,0,.52):
            box(r,"block",x,.055,z,.15,.08,.11,RUST)
        box(r,"base",0,.011,z,1.2,.022,.11,WOOD)
        for i in range(7):
            disc_y = -.54+i*.18
            rod(r,"nail",(disc_y,.135,z),(disc_y,.139,z),.012,STEEL,5)
    slab(r,"sack",-.2,.137,.1,.62,.14,.42,.08,FABRIC)
    slab(r,"sack",-.14,.27,.04,.58,.13,.4,.08,CREAM)
    box(r,"stamp",-.14,.402,.04,.2,.004,.12,RUST)


@model((.4,-.3,1),4200)
def cable_tray(r):
    # Podwieszone korytko 4 m z pękiem przewodów; wieszaki kończą się w y = 0,8.
    for z in SIDES:
        box(r,"side",0,.09,z*.3,4,.1,.016,ALLOY)
        box(r,"lip",0,.142,z*.29,4,.01,.04,STEEL)
    for i in range(17):
        box(r,"rung",-1.92+i*.24,.05,0,.05,.016,.6,ALLOY)
    for i,(z,rad,m) in enumerate(((-.21,.036,INK),(-.13,.024,NAVY),(-.075,.022,RUBBER),(0,.042,INK),(.075,.02,RUST),(.13,.028,INK),(.21,.034,RUBBER))):
        wire(r,[(-2+k*.5,.058+rad+.008*((k+i)%2),z+.018*sin(k*1.4+i*2)) for k in range(9)],rad,m,6)
    wire(r,[(-.4,.12,.2),(-.3,.02,.34),(-.2,-.0,.33),(.2,.03,.35),(.4,.12,.22)],.016,INK,5)
    for x in (-1.5,0,1.5):
        for z in SIDES:
            rod(r,"hanger",(x,.03,z*.34),(x,.8,z*.34),.01,STEEL,6)
        box(r,"channel",x,.025,0,.05,.03,.74,DARK)
        for s in SIDES:
            rod(r,"nut",(x,.008,s*.34),(x,.05,s*.34),.02,STEEL,6)
    for x in (-.9,.8):
        box(r,"tie",x,.11,-.1,.02,.075,.3,BRASS)
    panel(r,"tag",.95,.09,.311,.2,.08,.008,.01,BRASS)


@model((.4,.1,1),1600)
def floor_lamp(r):
    # Lampa z sygnalizatora: ciężka stopa, przegub, klosz z frędzlami.
    drum(r,"foot",0,0,0,.04,.17,INK,20)
    drum(r,"foot",0,0,.04,.075,.1,BRASS,16,.04)
    rod(r,"pole",(0,.07,0),(0,1.42,0),.016,BRASS,8)
    for y in (.5,.95):
        drum(r,"knurl",0,0,y,y+.05,.026,STEEL,10)
    drum(r,"shade",0,0,1.3,1.62,.25,CREAM,20,.14)
    for y,rad in ((1.3,.255),(1.62,.145)):
        wire(r,ringy(0,y,0,rad,n=20),.01,BRASS,5)
    for i in range(20):
        a = tau*i/20
        rod(r,"fringe",(.25*cos(a),1.3,.25*sin(a)),(.25*cos(a),1.24,.25*sin(a)),.006,RUST,4)
    drum(r,"bulb",0,0,1.31,1.4,.05,AMBER,10)
    wire(r,[(.06,1.3,.05),(.06,1.14,.05)],.004,STEEL,4)
    drum(r,"bead",.06,.05,1.11,1.14,.012,RUST,6)
    wire(r,[(.1,.05,-.1),(.22,.01,-.2),(.3,.01,-.1),(.26,.01,.1)],.009,INK,5)


@model((.5,.4,1),3600)
def tool_cart(r):
    box(r,"body",0,.52,0,.72,.62,.46,RUST,.02)
    for i in range(5):
        y = .28+i*.12
        panel(r,"drawer",0,y,.236,.66,.105,.03,.012,RUST if i%2 else ALLOY)
        pull(r,0,y+.012,.252,.4,.03)
    slab(r,"top",0,.83,0,.78,.03,.52,.03,DARK)
    for s in SIDES:
        box(r,"rim",0,.885,s*.25,.78,.08,.014,ALLOY)
        box(r,"rim",s*.383,.885,0,.014,.08,.5,ALLOY)
        for z in SIDES:
            rod(r,"wheel",(s*.29-.022,.07,z*.17),(s*.29+.022,.07,z*.17),.07,RUBBER,14)
            box(r,"fork",s*.29,.16,z*.17,.07,.1,.08,STEEL)
    wire(r,[(.38,.75,-.18),(.47,.82,-.18),(.47,.82,.18),(.38,.75,.18)],.016,STEEL,7)
    # Klucze, młotek, wiertarka, szmata.
    for i in range(5):
        z = -.18+i*.05
        rod(r,"wrench",(-.32,.865,z),(-.1-.02*i,.865,z+.01),.009,STEEL,6)
        disc_x = -.1-.02*i
        slab(r,"jaw",disc_x,.855,z+.01,.045,.018,.036,.01,STEEL)
    rod(r,"handle",(.02,.87,.16),(.28,.87,.1),.014,WOOD,8)
    box(r,"head",.29,.885,.098,.05,.05,.13,DARK,.01)
    rod(r,"drill",(.06,.94,-.1),(.24,.94,-.1),.038,NAVY,12)
    rod(r,"chuck",(.24,.94,-.1),(.3,.94,-.1),.024,INK,10)
    rod(r,"bit",(.3,.94,-.1),(.38,.94,-.1),.006,STEEL,5)
    box(r,"grip",.08,.885,-.1,.05,.09,.04,INK,.008)
    blanket(r,"rag",[[(-.3,.93,.262),(-.1,.93,.262)],[(-.31,.85,.285),(-.1,.85,.28)],[(-.3,.68,.28),(-.12,.7,.29)]],CREAM,.012)
    spark(r,.24,.24,.256,.09,PAPER)


@model((.4,.6,1),6500)
def billiard(r):
    # Stół bilardowy z podłogi wagonu: łatane sukno, mosiężne narożniki, kij i kreda. Blat y = 0,85.
    slab(r,"cloth",0,.8,0,2.36,.045,1.2,.02,TILE)
    slab(r,"bed",0,.68,0,2.5,.12,1.34,.04,WOOD)
    for z in SIDES:
        for x in SIDES:
            box(r,"rail",x*.62,.86,z*.67,1.1,.09,.15,WOOD,.02)
            box(r,"cushion",x*.62,.867,z*.585,1.06,.05,.04,TILE,.012)
    for x in SIDES:
        box(r,"rail",x*1.26,.86,0,.15,.09,1.1,WOOD,.02)
        box(r,"cushion",x*1.175,.867,0,.04,.05,1.06,TILE,.012)
    for x in (-1.25,0,1.25):
        for z in SIDES:
            drum(r,"pocket",x,z*.66,.8,.91,.085,BRASS,16)
            drum(r,"hole",x,z*.66,.905,.913,.062,INK,16)
            form(r,"net",x,z*.66,[(.58,.03,.03,0),(.66,.07,.07,0),(.8,.075,.075,0)],INK,10)
    for x in SIDES:
        for z in SIDES:
            form(r,"leg",x*1.05,z*.47,[(0,.07,.07,0),(.05,.07,.07,0),(.1,.045,.045,0),(.36,.07,.07,0),(.5,.09,.09,0),(.68,.1,.1,0)],WOOD,12)
            drum(r,"brass",x*1.05,z*.47,0,.04,.076,BRASS,12)
    for x in (-.94,-.63,-.31,.31,.63,.94):
        for z in SIDES:
            drum(r,"dot",x,z*.69,.905,.909,.012,PAPER,8)
    box(r,"patch",-.4,.8465,.3,.17,.003,.1,NAVY)
    for i in range(6):
        box(r,"stitch",-.475+i*.03,.8485,.345,.016,.003,.005,PAPER)
    # Bile i drugi kij rysuje gra (`src/scenes/hubToysView.ts`): stół działa.
    rod(r,"cue",(-1.28,.93,.52),(.1,.93,.68),.012,WOOD,7)
    box(r,"chalk",.9,.92,.67,.03,.03,.03,BLUE)
    rod(r,"score",(-1.15,.6,.68),(1.15,.6,.68),.008,STEEL,5)
    for i in range(9):
        rod(r,"bead",(-.6+i*.05,.6,.68),(-.565+i*.05,.6,.68),.026,RUST if i<4 else CREAM,8)


@model((.4,.4,1),6200)
def kitchenette(r):
    # Aneks na antresoli: palnik z butlą, zlew z kanistra, deska z rzepą, garnki na haczykach.
    box(r,"frame",-.35,.42,0,1.5,.74,.6,ALLOY,.02)
    for x in (-.85,-.35,.15):
        panel(r,"door",x,.42,.305,.46,.66,.03,.02,(TILE,CREAM,TILE)[int((x+.85)/.5+.1)])
        pull(r,x,.66,.322,.16)
    box(r,"plinth",-.35,.03,-.02,1.44,.06,.54,INK)
    slab(r,"top",0,.79,0,2.3,.045,.66,.02,WOOD)
    for z in SIDES:
        box(r,"leg",1.08,.4,z*.27,.06,.79,.06,ALLOY)
    drum(r,"gas",.72,.02,.0,.5,.17,RUST,18)
    drum(r,"neck",.72,.02,.5,.6,.17,RUST,18,.05)
    drum(r,"valve",.72,.02,.6,.68,.03,BRASS,8)
    wire(r,[(.72,.66,.02),(.6,.72,-.2),(.4,.86,-.24),(.2,.87,-.1)],.014,INK,6)
    slab(r,"hob",.1,.835,.02,.62,.05,.44,.02,INK)
    for x in (-.05,.25):
        drum(r,"burner",x,.02,.885,.9,.09,STEEL,14)
        for a in range(4):
            rod(r,"grid",(x,.905,.02),(x+.12*cos(a*pi/2),.905,.02+.12*sin(a*pi/2)),.008,DARK,5)
        disc(r,x,.86,.24,.02,.02,BRASS,8)
    drum(r,"pot",-.05,.02,.91,1.07,.12,ALLOY,18)
    drum(r,"lid",-.05,.02,1.07,1.09,.125,STEEL,18,.08)
    drum(r,"knob",-.05,.02,1.09,1.115,.02,INK,8)
    drum(r,"pan",.25,.02,.91,.945,.11,INK,18)
    rod(r,"handle",(.35,.93,.05),(.6,.95,.16),.014,INK,7)
    slab(r,"board",.82,.835,.05,.42,.025,.3,.03,CREAM)
    for x,z,q in ((.72,.0,.05),(.84,.08,.055),(.95,-.02,.045)):
        form(r,"turnip",x,z,[(.86,.012,.012,0),(.88,q,q,0),(.92,q*1.05,q*1.05,0),(.95,q*.4,q*.4,0)],VIOLET if x>.8 else PAPER,10)
        for k in range(3):
            leaf(r,(x,.95,z),(x+.07*cos(k*2),1.02,z+.07*sin(k*2)),.03)
    beam(r,"knife",(.66,.866,.18),(.86,.866,.2),.03,.004,STEEL)
    rod(r,"grip",(.86,.868,.2),(.96,.868,.21),.012,WOOD,6)
    panel(r,"splash",0,1.2,-.31,2.3,.74,.02,.02,TILE)
    rod(r,"bar",(-1.05,1.42,-.27),(1.05,1.42,-.27),.012,BRASS,7)
    for i,x in enumerate((-.9,-.72,-.5,.35,.55,.8)):
        wire(r,[(x,1.43,-.27),(x,1.36,-.25)],.006,STEEL,4)
        if i%2:
            rod(r,"spoon",(x,1.37,-.25),(x,1.12,-.25),.008,WOOD,5)
            slab(r,"scoop",x,1.05,-.25,.06,.09,.014,.02,WOOD)
        else:
            disc(r,x,1.22,-.26,.1,.03,(INK,ALLOY,BRASS)[i//2%3],16)
            rod(r,"grip",(x,1.3,-.25),(x,1.38,-.25),.01,INK,6)
    slab(r,"basin",-.78,.8,.02,.46,.04,.4,.04,INK)
    slab(r,"rim",-.78,.834,.02,.5,.01,.44,.04,STEEL)
    slab(r,"well",-.78,.838,.02,.42,.01,.36,.04,INK)
    wire(r,[(-.78,.84,-.2),(-.78,1.08,-.2),(-.78,1.12,-.12),(-.78,1.06,-.04)],.014,STEEL,7)


@model((.3,.5,1),1600)
def bottles(r):
    # Trzy butelki, szklanki i popielniczka na tacy.
    drum(r,"tray",0,0,0,.012,.24,BRASS,24)
    wire(r,ringy(0,.018,0,.238,n=24),.008,BRASS,5)
    for x,z,h,m in ((-.1,-.06,.32,TILE),(.03,-.12,.36,RUST),(.12,-.02,.28,GLASS)):
        form(r,"bottle",x,z,[(.012,.036,.036,0),(h*.6,.037,.037,0),(h*.74,.014,.014,0),(h,.013,.013,0)],m,12)
        drum(r,"cork",x,z,h,h+.025,.013,WOOD,8)
        drum(r,"label",x,z,h*.2,h*.45,.0385,PAPER,12)
    for x,z in ((-.06,.12),(.08,.13),(-.16,.05)):
        drum(r,"glass",x,z,.012,.09,.026,GLASS,10,.032)
        drum(r,"drink",x,z,.016,.045,.024,AMBER,10)
    drum(r,"ash",.0,.03,.012,.03,.04,ALLOY,12,.05)


@model((.5,.45,1),3800)
def cot(r):
    # Polowe łóżko z drewna i rur: siennik, koc w kratę, poduszka, plecak pod spodem. Siedzisko y = 0,48.
    for z in SIDES:
        rod(r,"side",(-1.02,.36,z*.4),(1.02,.36,z*.4),.022,STEEL,8)
    for x in (-.95,0,.95):
        for s in SIDES:
            rod(r,"cross",(x,.36,s*.4),(x,.02,-s*.36),.016,ALLOY,7)
            rod(r,"pad",(x,.0,s*.36),(x,.03,s*.36),.026,INK,8)
    for i in range(11):
        box(r,"slat",-.95+i*.19,.375,0,.05,.014,.8,WOOD)
    slab(r,"mattress",0,.385,0,2.02,.09,.78,.06,CREAM)
    pillow(r,-.78,.465,0,.36,.62,PAPER)
    rows = []
    for j in range(9):
        x = -.42+j*.18
        rows.append([(x,.24+.02*(j%2),.42),(x,.44,.415),(x,.492+.008*(j%2),.3),(x,.488,.1),(x,.496-.006*(j%2),-.1),(x,.49,-.3),(x,.44,-.415),(x,.3,-.42)])
    blanket(r,"blanket",rows,NAVY,.02)
    for x in (-.3,.1,.5,.9):
        box(r,"stripe",x,.506,0,.05,.006,.66,BRASS)
    slab(r,"pack",.5,.0,.1,.5,.26,.34,.08,TILE)
    box(r,"strap",.5,.262,.1,.06,.012,.34,RUST)
    slab(r,"tin",-.5,.0,.2,.3,.14,.22,.02,RUST)
    drum(r,"mug",-.1,.28,0,.1,.04,STEEL,12)


@model((.4,.3,1),2600)
def bench(r):
    # Ławka peronowa: żeliwne boki ze ślimakiem, listwy, naderwana tabliczka. Siedzisko y = 0,45.
    for i in range(5):
        box(r,"seat",0,.435,-.12+i*.09,2.2,.03,.075,WOOD,.008)
    for i in range(4):
        beam(r,"back",(-1.1,.56+i*.1,-.2-i*.022),(1.1,.56+i*.1,-.2-i*.022),.078,.028,WOOD,up=(0,1,-.2))
    for x in (-.95,0,.95):
        wire(r,[(x,.02,.28),(x,.4,.24),(x,.41,-.14),(x,.02,-.24)],.026,DARK,7)
        wire(r,[(x,.41,-.14),(x,.62,-.2),(x,.92,-.28)],.024,DARK,7)
        for z in (.28,-.24):
            box(r,"foot",x,.012,z,.09,.024,.12,DARK,.006)
        if x:
            wire(r,[(x,.4,.26),(x,.62,.28),(x,.66,.2),(x,.63,-.18)],.022,DARK,7)
            wire(r,[(x,.2+.07*sin(t*.8)*(1-t/14),.03+.09*cos(t*.8)*(1-t/14)) for t in range(12)],.012,DARK,5)
        for i in range(5):
            rod(r,"bolt",(x,.45,-.12+i*.09),(x,.456,-.12+i*.09),.013,STEEL,6)
    panel(r,"plate",.45,.72,-.19,.3,.09,.012,.015,BRASS)
    slab(r,"paper",-.55,.452,.05,.3,.012,.22,.01,PAPER)
    box(r,"ink",-.55,.466,.05,.22,.002,.03,INK)


def lantern(r, m):
    # Papierowy lampion z żebrami i chwostem; haczyk w y = 0,95.
    form(r,"paper",0,0,[(.2,.1,.1,0),(.27,.2,.2,0),(.4,.25,.25,0),(.53,.25,.25,0),(.66,.2,.2,0),(.73,.1,.1,0)],m,16)
    for y,rad in ((.27,.203),(.335,.228),(.4,.253),(.465,.256),(.53,.253),(.595,.228),(.66,.203)):
        wire(r,ringy(0,y,0,rad,n=16),.006,RUST,4)
    for y in (.18,.72):
        drum(r,"cap",0,0,y,y+.03,.105,INK,14)
    wire(r,[(-.1,.74,0),(0,.86,0),(.1,.74,0)],.007,INK,5)
    wire(r,[(0,.86,0),(0,.95,0)],.006,INK,5)
    drum(r,"bead",0,0,.13,.17,.018,BRASS,8)
    for i in range(6):
        a = tau*i/6
        rod(r,"tassel",(.006*cos(a),.13,.006*sin(a)),(.02*cos(a),.0,.02*sin(a)),.005,RUST,4)


for tone,mat in (("amber",AMBER),("violet",VIOLET),("green",GREEN),("off",TILE)):
    def make(r, mat=mat): lantern(r,mat)
    make.__name__ = "lantern_"+tone
    model((.4,.1,1),1400)(make)


@model((.2,-.05,1),7000)
def garland(r):
    # Sznur między filarami (6,9 m): pięć lampionów różnej wielkości, żarówki, proporczyki z biletów. Zaczepy y = 1,48.
    pts = H.sag(-3.42,3.42,1.48,1.48,0,0,.62,22)
    wire(r,pts,.012,INK,5)
    def at(x):
        t = (x+3.42)/6.84
        return 1.48-.62*4*t*(1-t)
    for s in SIDES:
        box(r,"anchor",s*3.44,1.48,0,.03,.2,.16,ALLOY,.006)
        wire(r,[(s*3.42,1.48+.05*cos(k*tau/8),.05*sin(k*tau/8)) for k in range(9)],.01,STEEL,4)
    for i,(x,k,m) in enumerate(((-2.5,.8,AMBER),(-1.25,1.05,VIOLET),(0,.9,AMBER),(1.2,1.1,GREEN),(2.45,.85,AMBER))):
        y = at(x)
        rod(r,"drop",(x,y,0),(x,y-.16,0),.006,INK,4)
        c = y-.16-.3*k
        form(r,"paper",x,0,[(c-.27*k,.09*k,.09*k,0),(c-.18*k,.19*k,.19*k,0),(c,.24*k,.24*k,0),(c+.18*k,.19*k,.19*k,0),(c+.27*k,.09*k,.09*k,0)],m,14)
        for q in (-.18,-.09,0,.09,.18):
            rr = (.24-abs(q)*.27)*k+.004
            wire(r,ringy(x,c+q*k,0,rr,n=14),.005,RUST,3)
        for q in (-.28,.27):
            drum(r,"cap",x,0,c+q*k,c+q*k+.025,.095*k,INK,12)
        for j in range(4):
            a = tau*j/4
            rod(r,"tassel",(x,c-.28*k,0),(x+.02*cos(a),c-.28*k-.14,.02*sin(a)),.005,RUST,4)
    for i in range(11):
        x = -3.05+i*.61
        if min(abs(x-q) for q in (-2.5,-1.25,0,1.2,2.45))<.2: continue
        y = at(x)
        drum(r,"socket",x,0,y-.07,y-.005,.018,INK,7)
        drum(r,"bulb",x,0,y-.13,y-.07,.026,WHITE,8,.014)
    for i in range(16):
        x = -3.2+i*.42
        y = at(x)
        prism(r,"pennant",[(x-.07,y),(x+.07,y),(x+.01*(i%3-1),y-.16)][::-1],"z",.012,.016,(PAPER,RUST,NAVY,CREAM)[i%4])


@model((.35,.2,1),7600)
def parts_shelf(r):
    # Regał 2,4 × 2,2 m z częściami: szpule, dyski, wiatraki, pudła z opisami, zwisające kable.
    rng = random.Random(11)
    for x in (-1.18,0,1.18):
        for z in SIDES:
            box(r,"post",x,1.1,z*.26,.045,2.2,.045,ALLOY)
            for k in range(8):
                disc(r,x,.2+k*.26,z*.26+z*.023,.008,z*.004,INK,5)
    levels = (.12,.62,1.12,1.62,2.1)
    for y in levels:
        box(r,"shelf",0,y,0,2.4,.03,.56,DARK,.006)
        box(r,"lip",0,y+.022,.28,2.4,.05,.012,ALLOY)
    for li,y in enumerate(levels[:-1]):
        x = -1.1
        while x<1.0:
            kind = rng.randrange(6)
            w = rng.uniform(.18,.34)
            if x+w>1.1: break
            c = x+w/2; b = y+.02
            if kind==0:
                h = rng.uniform(.2,.34); m = rng.choice((CREAM,RUST,NAVY,TILE))
                slab(r,"bin",c,b,.02,w,h,.4,.02,m); panel(r,"label",c,b+h*.55,.225,w*.6,.07,.008,.01,PAPER); box(r,"slot",c,b+h*.82,.222,w*.4,.03,.01,INK)
            elif kind==1:
                rod(r,"spool",(c-w*.4,b+.13,.05),(c+w*.4,b+.13,.05),.09,rng.choice((INK,RUST,BLUE)),14)
                for s in SIDES: rod(r,"flange",(c+s*w*.4,b+.13,.05),(c+s*(w*.4+.015),b+.13,.05),.13,WOOD,16)
            elif kind==2:
                for k in range(4):
                    box(r,"unit",c,b+.035+k*.07,.04,w*.95,.06,.36,(DARK,ALLOY)[k%2],.006)
                    for q in range(3): box(r,"led",c-w*.3+q*.04,b+.035+k*.07,.222,.018,.014,.006,(GREEN,AMBER,INK)[(k+q)%3])
            elif kind==3:
                panel(r,"case",c,b+.14,.08,w*.95,.26,.14,.02,ALLOY); fan(r,c,b+.14,.16,min(w*.4,.11))
            elif kind==4:
                for k in range(3):
                    drum(r,"jar",c-w*.3+k*w*.3,.1,b,b+.15,w*.13,GLASS,10); drum(r,"lid",c-w*.3+k*w*.3,.1,b+.15,b+.17,w*.135,BRASS,10); drum(r,"bits",c-w*.3+k*w*.3,.1,b+.005,b+.08,w*.11,(STEEL,RUST,BRASS)[k],8)
            else:
                wire(r,[(c+(w*.38)*cos(t*.8),b+.03+.006*t,.05+.15*sin(t*.8)) for t in range(26)],.013,rng.choice((INK,NAVY,RUST)),5)
            x += w+rng.uniform(.015,.05)
    for x,y in ((-.6,1.6),(.7,1.1)):
        wire(r,[(x,y,.27),(x+.05,y-.25,.31),(x+.2,y-.32,.31),(x+.3,y-.12,.3),(x+.32,y,.27)],.012,INK,5)
    slab(r,"crate",-.6,2.12,0,.7,.26,.42,.03,RUST)
    slab(r,"crate",.35,2.12,.02,.5,.2,.4,.03,NAVY)


@model((.5,.2,1),4200)
def dish(r):
    # Antena Leny z miski i anteny Yagi na maszcie; spód podstawy y = 0.
    slab(r,"base",0,0,0,.7,.05,.7,.04,DARK)
    for x in SIDES:
        for z in SIDES:
            beam(r,"stay",(x*.28,.05,z*.28),(0,.7,0),.03,.03,ALLOY)
    rod(r,"mast",(0,.04,0),(0,2.7,0),.035,STEEL,9)
    disc(r,0,1.35,.13,.17,.03,ALLOY,16)
    disc(r,0,1.35,.04,.09,.1,DARK,12)
    for k in range(6):
        a0,a1 = k*.09,(k+1)*.09
        rr0,rr1 = .62*sin(a0*3),.62*sin(a1*3)
        for i in range(16):
            t0,t1 = tau*i/16,tau*(i+1)/16
            pts = [(rr0*cos(t0),1.35+rr0*sin(t0),.12+a0*.55),(rr0*cos(t1),1.35+rr0*sin(t1),.12+a0*.55),(rr1*cos(t0),1.35+rr1*sin(t0),.12+a1*.55),(rr1*cos(t1),1.35+rr1*sin(t1),.12+a1*.55)]
            if k:
                blanket(r,"dish",[[pts[0],pts[1]],[pts[2],pts[3]]],CREAM if (i+k)%7 else RUST,.012)
    wire(r,[(x,y+1.35,.42) for x,y,_ in ringy(0,0,0,.62,"z",20)],.014,STEEL,5)
    for i in range(3):
        a = tau*i/3+.5
        rod(r,"feed",(.6*cos(a),1.35+.6*sin(a),.42),(0,1.35,.78),.01,STEEL,5)
    drum(r,"lnb",0,.78,1.31,1.39,.045,INK,10)
    rod(r,"boom",(-.6,2.3,0),(.8,2.3,0),.016,ALLOY,7)
    for i in range(8):
        rod(r,"element",(-.55+i*.18,2.3,-.36+.02*i),(-.55+i*.18,2.3,.36-.02*i),.008,STEEL,5)
    rod(r,"whip",(0,2.7,0),(.04,3.3,0),.008,STEEL,5)
    panel(r,"radio",.0,.62,.06,.24,.3,.12,.02,TILE)
    disc(r,.06,.7,.12,.016,.01,GREEN,8)
    wire(r,[(0,1.3,.05),(.1,1,.06),(.05,.78,.06)],.013,INK,5)


@model((.5,.2,1),3600)
def ac_unit(r):
    # Klimatyzator na wspornikach, z oszronioną rurą i wiadrem na skropliny. Tył z = 0.
    box(r,"case",0,.36,.25,.92,.6,.36,CREAM,.025)
    disc(r,-.14,.36,.425,.245,.012,INK,24)
    fan(r,-.14,.36,.445,.2,5)
    for rad in (.07,.12,.17,.22,.25):
        wire(r,ringy(-.14,.36,.485,rad,"z",18),.006,STEEL,4)
    for i in range(4):
        a = pi*i/4
        rod(r,"spoke",(-.14+.25*cos(a),.36+.25*sin(a),.485),(-.14-.25*cos(a),.36-.25*sin(a),.485),.006,STEEL,4)
    for i in range(9):
        box(r,"louver",.29,.14+i*.055,.432,.2,.02,.02,ALLOY)
    for s in SIDES:
        box(r,"arm",s*.34,.04,.23,.04,.04,.46,RUST)
        beam(r,"brace",(s*.34,-.0,.4),(s*.34,.0,.02),.03,.02,RUST)
        for z in (.12,.38):
            drum(r,"foot",s*.34,z,.05,.075,.03,RUBBER,8)
    wire(r,[(.46,.22,.2),(.56,.2,.2),(.58,.1,.12),(.58,.0,.06)],.022,INK,7)
    wire(r,[(.46,.3,.2),(.62,.28,.18),(.63,.1,.1),(.63,.0,.05)],.03,PAPER,8)
    panel(r,"plate",.29,.62,.433,.2,.05,.01,.01,NAVY)
    for i in range(3):
        strip(r,-.3+i*.08,.08,.434,.015,.07+.03*i,.02,RUST)


@model((.35,.1,1),5200)
def home_door(r):
    # Drzwi mieszkania 1,1 × 2,2 m wstawione w kontener: rama, wizjer, zasuwy, numer, skrzynka, lampka. Tył z = 0.
    for s in SIDES:
        box(r,"jamb",s*.56,1.12,.07,.1,2.24,.14,ALLOY,.012)
    box(r,"lintel",0,2.27,.07,1.24,.1,.16,ALLOY,.012)
    box(r,"sill",0,.03,.1,1.24,.06,.26,DARK,.01)
    panel(r,"leaf",0,1.13,.07,1.0,2.14,.08,.03,RUST)
    panel(r,"inset",0,1.64,.115,.74,.72,.02,.03,TILE)
    panel(r,"inset",0,.6,.115,.74,.86,.02,.03,TILE)
    for x in SIDES:
        for y in SIDES:
            disc(r,x*.33,1.64+y*.31,.126,.014,.01,STEEL,6)
            disc(r,x*.33,.6+y*.38,.126,.014,.01,STEEL,6)
    panel(r,"hatch",0,1.72,.128,.38,.13,.02,.02,INK)
    for i in range(3):
        box(r,"grille",0,1.685+i*.035,.142,.36,.01,.008,STEEL)
    box(r,"slot",0,1.2,.118,.34,.06,.03,BRASS,.008)
    box(r,"slot",0,1.2,.136,.28,.02,.006,INK)
    for y in (.95,1.38):
        rod(r,"bolt",(.3,y,.135),(.52,y,.135),.018,STEEL,8)
        for x in (.34,.46):
            box(r,"staple",x,y,.128,.024,.06,.03,DARK)
    rod(r,"knob",(.38,1.08,.11),(.38,1.08,.19),.02,BRASS,8)
    disc(r,.38,1.08,.17,.038,.03,BRASS,12)
    for y in (.4,1.15,1.95):
        rod(r,"hinge",(-.5,y-.07,.125),(-.5,y+.07,.125),.02,STEEL,8)
    lettering(r,"12",-.12,1.86,.128,.13,CREAM)
    panel(r,"mailbox",.78,1.3,.07,.26,.34,.14,.02,NAVY)
    box(r,"flap",.78,1.4,.145,.18,.03,.012,STEEL)
    slab(r,"letter",.78,1.4,.12,.12,.08,.012,.004,PAPER)
    box(r,"bracket",0,2.42,.06,.1,.12,.12,DARK)
    drum(r,"lamp",0,.17,2.33,2.46,.06,AMBER,12,.03)
    drum(r,"cap",0,.17,2.46,2.49,.07,INK,12)
    wire(r,[(.05,2.42,.05),(.4,2.44,.03),(.66,2.3,.03),(.66,1.6,.03)],.011,INK,5)


@model((.4,.4,1),9500)
def planter(r):
    # Grządka z wanny technicznej 2,6 m pod lampą: rzepa, sałata, pomidory na tyczkach, tabliczki.
    rng = random.Random(5)
    for z in SIDES:
        box(r,"side",0,.36,z*.42,2.6,.44,.04,ALLOY,.01)
        for i in range(9):
            box(r,"rib",-1.2+i*.3,.36,z*.446,.04,.42,.02,DARK)
    for x in SIDES:
        box(r,"end",x*1.28,.36,0,.04,.44,.84,ALLOY,.01)
        for z in SIDES:
            box(r,"leg",x*1.15,.08,z*.34,.08,.16,.08,RUST)
        rod(r,"tap",(x*1.3,.2,.1),(x*1.36,.2,.1),.02,BRASS,8)
    box(r,"soil",0,.5,0,2.52,.1,.8,INK)
    for i in range(26):
        chunk(r,"clod",(rng.uniform(-1.2,1.2),.555,rng.uniform(-.36,.36)),(.07,.03,.06),(0,rng.uniform(0,90),0),RUBBER)
    for i in range(6):
        x = -1.1+i*.2
        for z in (-.2,.18):
            form(r,"root",x,z,[(.54,.05,.05,0),(.57,.055,.055,0),(.6,.02,.02,0)],VIOLET,9)
            for k in range(4):
                a = k*1.6+i
                leaf(r,(x,.6,z),(x+.13*cos(a),.72+.02*k,z+.13*sin(a)),.05)
    for i in range(3):
        x,z = .3+(i%2)*.18,-.24+i*.24
        for k in range(8):
            a = k*2.4
            leaf(r,(x,.56,z),(x+(.08+.01*k)*cos(a),.6+.012*k,z+(.08+.01*k)*sin(a)),.06)
    for i in range(3):
        x = .72+i*.2
        z = .1*(-1)**i
        rod(r,"cane",(x,.5,z),(x+.02,1.5,z),.01,WOOD,5)
        wire(r,[(x+.03*sin(t*1.3),.55+t*.12,z+.03*cos(t*1.3)) for t in range(8)],.009,TILE,5)
        for k in range(6):
            a = k*2.2+i
            y = .7+k*.12
            leaf(r,(x,y,z),(x+.16*cos(a),y-.03,z+.16*sin(a)),.06)
            if k%2:
                form(r,"tomato",x-.07*cos(a),z-.07*sin(a),[(y-.07,.012,.012,0),(y-.045,.034,.034,0),(y-.02,.03,.03,0),(y-.005,.01,.01,0)],BRASS,8)
    for x,w in ((-1.18,.12),(.18,.12),(.62,.12)):
        rod(r,"stake",(x,.5,.36),(x,.74,.36),.006,WOOD,4)
        panel(r,"tag",x,.74,.366,.14,.08,.008,.01,PAPER)
        box(r,"text",x,.74,.373,.09,.014,.002,INK)
    wire(r,[(-1.24,.62,-.34),(-.6,.6,-.3),(0,.62,-.34),(.6,.6,-.3),(1.24,.62,-.34)],.014,INK,6)
    drum(r,"can",1.0,-.24,.55,.72,.07,BRASS,12)
    wire(r,[(1.07,.6,-.24),(1.15,.7,-.22),(1.19,.74,-.2)],.012,BRASS,6)


@model((.5,.35,1),2600)
def barrels(r):
    # Dwie beczki i kanister z lejkiem; na jednej karta z naklejoną rzepą.
    for x,z,m in ((-.3,-.05,NAVY),(.3,-.1,RUST)):
        for y0,y1,rad in ((0,.03,.29),(.03,.29,.275),(.29,.32,.288),(.32,.58,.275),(.58,.61,.288),(.61,.85,.275),(.85,.88,.29)):
            drum(r,"barrel",x,z,y0,y1,rad,m,20)
        drum(r,"lid",x,z,.88,.884,.27,ALLOY,20)
        rod(r,"bung",(x+.14,.88,z),(x+.14,.9,z),.03,BRASS,8)
        rod(r,"bung",(x-.12,.88,z+.08),(x-.12,.895,z+.08),.018,BRASS,8)
    slab(r,"can",.05,0,.36,.34,.42,.18,.03,TILE)
    for s in SIDES:
        beam(r,"emboss",(.05-.12,.21-s*.14,.452),(.05+.12,.21+s*.14,.452),.02,.008,TILE)
    wire(r,[(-.06,.42,.36),(-.06,.49,.36),(.12,.49,.36),(.12,.42,.36)],.014,TILE,6)
    drum(r,"funnel",-.3,-.05,.9,1.02,.03,STEEL,14,.11)
    wire(r,[(.3,.9,-.1),(.45,.95,.05),(.5,.6,.24),(.45,.1,.35),(.25,.02,.42)],.018,INK,6)
    panel(r,"card",-.3,.5,.232,.24,.18,.012,.01,PAPER)
    disc(r,-.3,.49,.238,.04,.004,VIOLET,12)


@model((.3,.15,1),6000)
def bike(r):
    # Rower kuriera Olka: rama, łańcuch, bagażnik ze skrzynką, dzwonek, lampka na dynamo.
    R = .33
    for x in (-.52,.52):
        wire(r,ringy(x,R,0,R-.02,"z",26),.022,RUBBER,7)
        wire(r,ringy(x,R,0,R-.05,"z",26),.01,STEEL,5)
        rod(r,"hub",(x,R,-.05),(x,R,.05),.022,STEEL,9)
        for i in range(14):
            a = tau*i/14
            rod(r,"spoke",(x,R,.02*(-1)**i),(x+(R-.05)*cos(a),R+(R-.05)*sin(a),0),.003,STEEL,3)
        wire(r,[(x+(R+.03)*cos(a),R+(R+.03)*sin(a),0) for a in [pi*(.05+.09*k) for k in range(9)]],.02,TILE,5)
    st,hd,bb = (-.17,.86,0),(.37,.84,0),(-.06,.3,0)
    for a,b,rad in ((st,bb,.019),(bb,(.39,.7,0),.022),((-.14,.76,0),hd,.019),((-.52,R,.045),bb,.012),((-.52,R,-.045),bb,.012),((-.52,R,.04),(-.15,.78,0),.011),((-.52,R,-.04),(-.15,.78,0),.011),(hd,(.4,.66,0),.026),((.4,.66,.04),(.52,R,.05),.013),((.4,.66,-.04),(.52,R,-.05),.013),(hd,(.35,.98,0),.014),(st,(-.19,.94,0),.013)):
        rod(r,"tube",a,b,rad,RUST,8)
    wire(r,[(.24,1.0,-.27),(.3,1.02,-.2),(.36,1.0,0),(.3,1.02,.2),(.24,1.0,.27)],.013,STEEL,7)
    for s in SIDES:
        rod(r,"grip",(.24,1.0,s*.27),(.15,.985,s*.29),.019,INK,8)
        wire(r,[(.28,1.01,s*.2),(.42,.9,s*.08),(.44,.6,s*.03)],.005,INK,4)
    form(r,"saddle",-.21,0,[(.94,.07,.05,0),(.965,.14,.085,-.0),(.99,.13,.075,0)],RUBBER,12)
    rod(r,"ring",(-.06,.3,.05),(-.06,.3,.06),.095,STEEL,18)
    rod(r,"cog",(-.52,R,.05),(-.52,R,.058),.04,STEEL,12)
    for y in SIDES:
        rod(r,"chain",(-.06,.3+y*.093,.055),(-.52,R+y*.038,.055),.006,INK,4)
    for s in SIDES:
        rod(r,"crank",(-.06,.3,s*.07),(-.06+s*.12,.3-s*.1,s*.09),.01,STEEL,6)
        box(r,"pedal",-.06+s*.12,.3-s*.1,s*.14,.08,.022,.09,INK,.005)
    for z in SIDES:
        rod(r,"rack",(-.82,.72,z*.07),(-.2,.72,z*.07),.008,STEEL,5)
        rod(r,"rack",(-.78,.72,z*.07),(-.53,R+.02,z*.06),.007,STEEL,5)
    for i in range(3):
        box(r,"crate",-.58,.77+i*.07,.15,.36,.055,.014,WOOD); box(r,"crate",-.58,.77+i*.07,-.15,.36,.055,.014,WOOD)
        for s in SIDES: box(r,"crate",-.58+s*.175,.77+i*.07,0,.014,.055,.3,WOOD)
    box(r,"crate",-.58,.735,0,.36,.014,.3,WOOD)
    for i,m in enumerate((PAPER,CREAM,NAVY)):
        chunk(r,"parcel",(-.66+.09*i,.86,.02*i-.02),(.07,.2,.22),(0,6*i-6,4*i-6),m)
    disc(r,.43,.8,-.02,.04,.05,ALLOY,10)
    rod(r,"lamp",(.41,.8,0),(.48,.8,0),.045,ALLOY,12)
    rod(r,"lens",(.48,.8,0),(.487,.8,0),.038,WHITE,12)
    drum(r,"bell",.31,.12,1.02,1.05,.024,BRASS,10,.008)
    rod(r,"stand",(-.12,.3,-.04),(-.2,.0,-.24),.01,STEEL,6)


@model((.4,.3,1),4600)
def seat_row(r):
    # Trzy fotele z wagonu na wspólnej belce, każdy z innym obiciem. Siedzisko y = 0,45.
    box(r,"beam",0,.24,-.02,1.9,.08,.1,DARK,.01)
    for x in (-.78,.78):
        box(r,"leg",x,.12,-.02,.07,.24,.08,ALLOY)
        box(r,"foot",x,.015,0,.1,.03,.5,ALLOY,.008)
    for i,m in enumerate((TILE,NAVY,RUST)):
        x = (i-1)*.63
        slab(r,"shell",x,.3,.0,.58,.06,.5,.06,ALLOY)
        slab(r,"cushion",x,.35,.01,.52,.1,.46,.08,m)
        rows = [[(x-.26,.42+j*.12,-.2-.03*j),(x-.12,.42+j*.12,-.225-.03*j),(x+.12,.42+j*.12,-.225-.03*j),(x+.26,.42+j*.12,-.2-.03*j)] for j in range(5)]
        blanket(r,"back",rows,m,.02)
        beam(r,"spine",(x,.3,-.22),(x,.92,-.36),.46,.05,ALLOY,up=(0,0,1))
        slab(r,"head",x,.86,-.32,.34,.12,.08,.03,m)
        for k in range(4):
            box(r,"seam",x-.18+k*.12,.452,.02,.008,.006,.4,INK)
        rod(r,"arm",(x-.31,.6,-.24),(x-.31,.6,.14),.02,WOOD,8)
        rod(r,"stay",(x-.31,.3,-.02),(x-.31,.6,.05),.014,STEEL,6)
    rod(r,"arm",(.94,.6,-.24),(.94,.6,.14),.02,WOOD,8)
    rod(r,"stay",(.94,.3,-.02),(.94,.6,.05),.014,STEEL,6)
    box(r,"tape",-.5,.455,.1,.2,.006,.05,STEEL)
    slab(r,"bag",.63,.45,.0,.3,.26,.22,.06,FABRIC)
    wire(r,[(.53,.68,.0),(.56,.82,0),(.7,.82,0),(.73,.68,0)],.012,RUST,5)


@model((.35,.2,1),6200)
def lockers(r):
    # Szafki kurierów 2,6 m: pogięte drzwi, nazwiska na taśmie, jedna otwarta z kurtką i lusterkiem.
    box(r,"back",0,1.12,-.2,2.6,2.06,.05,DARK)
    slab(r,"base",0,0,0,2.6,.09,.46,.02,INK)
    slab(r,"cap",0,2.13,0,2.64,.05,.5,.02,ALLOY)
    for i in range(7):
        box(r,"wall",-1.29+i*.43,1.11,0,.022,2.04,.42,ALLOY)
    for i in range(6):
        x = -1.075+i*.43
        m = (NAVY,TILE,NAVY,RUST,TILE,NAVY)[i]
        if i==2:
            beam(r,"door",(x-.2,1.11,.21),(x-.33,1.11,.58),2.0,.02,m,up=(0,1,0)) if False else box(r,"door",x-.2,1.11,.4,.024,2.0,.39,m,.004)
            box(r,"shelf",x,1.72,0,.4,.02,.4,ALLOY)
            slab(r,"helmet",x,1.73,.04,.24,.16,.24,.08,CREAM)
            blanket(r,"jacket",[[(x-.1,1.6,.05),(x,1.6,.12),(x+.1,1.6,.05)],[(x-.16,1.3,.04),(x,1.3,.16),(x+.16,1.3,.04)],[(x-.17,.9,.06),(x,.92,.17),(x+.17,.9,.06)]],BRASS,.03)
            rod(r,"rail",(x-.2,1.64,.05),(x+.2,1.64,.05),.01,STEEL,6)
            slab(r,"box",x,.09,.04,.3,.2,.28,.02,RUST)
            panel(r,"mirror",x-.183,1.5,.4,.008,.2,.14,.0,STEEL) if False else box(r,"mirror",x-.184,1.5,.4,.008,.2,.14,STEEL)
            continue
        panel(r,"door",x,1.11,.21,.4,2.0,.03,.012,m)
        for k in range(5):
            box(r,"louver",x,1.86-k*.04,.228,.24,.016,.012,INK)
            box(r,"louver",x,.36-k*.04,.228,.24,.016,.012,INK)
        box(r,"latch",x+.14,1.12,.236,.035,.14,.03,STEEL,.006)
        if i in (0,4):
            rod(r,"lock",(x+.14,1.0,.25),(x+.14,1.0,.27),.03,BRASS,10)
            wire(r,[(x+.12,1.01,.26),(x+.12,1.05,.26),(x+.16,1.05,.26),(x+.16,1.01,.26)],.006,STEEL,5)
        box(r,"tape",x-.02,1.58,.228,.24,.05,.004,PAPER)
        for k in range(3):
            box(r,"ink",x-.09+k*.07,1.58,.231,.045,.012,.002,INK)
        if i==3:
            spark(r,x-.02,.7,.228,.4,BRASS)
        if i==5:
            panel(r,"photo",x,1.32,.228,.16,.2,.006,.01,PAPER); panel(r,"print",x,1.335,.232,.13,.13,.004,.008,DARK)
    slab(r,"case",-.85,2.18,0,.7,.2,.4,.03,RUST)
    for s in SIDES: box(r,"clasp",-.85+s*.2,2.3,.205,.06,.08,.02,BRASS)
    slab(r,"carton",.4,2.18,.0,.5,.28,.4,.01,CREAM)


@model((.4,.35,1),4200)
def armchair(r):
    # Uszak z wygniecionym siedziskiem, kocem na oparciu i łatą. Siedzisko y ≈ 0,45.
    for x in SIDES:
        for z in SIDES:
            form(r,"leg",x*.36,z*.34,[(0,.022,.022,0),(.12,.038,.038,0)],WOOD,8)
    slab(r,"frame",0,.12,0,.94,.16,.86,.06,RUST)
    form(r,"seat",0,.05,[(.26,.35,.38,0),(.34,.38,.41,0),(.43,.37,.4,0),(.455,.27,.3,0),(.44,.1,.1,0)],RUST,18)
    for s in SIDES:
        slab(r,"arm",s*.43,.2,.03,.16,.34,.8,.06,RUST)
        rod(r,"roll",(s*.44,.56,-.36),(s*.44,.56,.43),.095,RUST,14)
        disc(r,s*.44,.56,.43,.08,.012,WOOD,14)
        disc(r,s*.44,.56,.44,.02,.012,BRASS,8)
        slab(r,"wing",s*.42,.6,-.27,.1,.42,.26,.05,RUST)
    rows = []
    for j in range(8):
        t = j/7
        rows.append([(-.38+.76*i/8,.4+.68*t,-.3-.1*t+.035*(1-abs(i-4)/4)) for i in range(9)])
    blanket(r,"back",rows,RUST,.03)
    slab(r,"spine",0,.2,-.4,.84,.88,.1,.05,RUST)
    for i in range(3):
        for j in range(3):
            if (i+j)%2==0: disc(r,-.2+i*.2,.62+j*.15,-.31-.02*j,.016,.02,BRASS,8)
    blanket(r,"throw",[[(-.3,1.1,-.45),(.1,1.1,-.45)],[(-.31,1.13,-.38),(.09,1.13,-.38)],[(-.32,1.0,-.29),(.08,1.0,-.29)],[(-.33,.74,-.26),(.06,.75,-.26)]],TILE,.022)
    for i in range(5):
        box(r,"stripe",-.28+i*.08,.88,-.268,.02,.24,.01,CREAM)
    box(r,"patch",.2,.462,.18,.17,.008,.14,NAVY)


@model((.1,-.02,1),1600)
def cable_span(r):
    # Dwa przewody 8 m z zaciskami i jedną żarówką; punkty mocowania w y = 0,9.
    for s in SIDES:
        box(r,"clamp",s*3.96,.9,0,.08,.14,.14,ALLOY,.01)
    for z,rad,drop,m in ((-.05,.022,.66,INK),(.05,.014,.88,RUBBER)):
        wire(r,H.sag(-3.94,3.94,.9,.9,z,z,drop,18),rad,m,6)
    for x in (-1.6,.8,2.4):
        t = (x+3.94)/7.88
        box(r,"tie",x,.9-.77*4*t*(1-t),0,.025,.22,.16,DARK)


if __name__=="__main__":
    H.main()
