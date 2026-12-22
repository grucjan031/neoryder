"""Wyposażenie ścian Kamiennej, poligon i ściana zaginionych. Metry glTF, Y w górę, przód +Z.
Modele ścienne mają tył w z = 0; pozostałe stoją na y = 0 ze środkiem w x = z = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_wall.py -- [--only kz_duct] [--no-preview]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, knob, spark, pull, fan,
    votive, blanket, lettering, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN, STONE,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, GLASS, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_wall"
model = H.model


def ring(cx, cy, cz, rad, n=18):
    return [(cx+rad*cos(tau*i/n),cy+rad*sin(tau*i/n),cz) for i in range(n+1)]


@model((.4,-.2,1),2600)
def duct(r):
    # Kanał wentylacyjny 4 m wzdłuż ściany: kołnierze, żaluzje, łata, obejmy; oś w z = 0,42.
    box(r,"duct",0,.42,.42,4,.56,.6,ALLOY,.02)
    for x in (-1.96,-.66,.66,1.96):
        box(r,"flange",x,.42,.42,.06,.68,.72,DARK,.008)
        for s in SIDES:
            rod(r,"bolt",(x-.04,.42+s*.29,.74),(x+.04,.42+s*.29,.74),.018,STEEL,6)
    for x in (-1.3,1.3):
        panel(r,"grille",x,.42,.725,.86,.4,.03,.03,DARK)
        for i in range(7):
            beam(r,"slat",(x-.38,.27+i*.05,.75),(x+.38,.27+i*.05,.75),.035,.01,STEEL,up=(0,.6,1))
    panel(r,"hatch",0,.42,.725,.6,.42,.02,.03,RUST)
    bolts(r,0,.42,.735,.25,.16,.014)
    for i in range(3):
        wire(r,[(-.5+i*.02,.13,.4),(-.5+i*.03,.06-.01*i,.44)],.01,INK,4)
    for x in (-1.6,0,1.6):
        box(r,"arm",x,.1,.36,.06,.06,.72,RUST)
        rod(r,"brace",(x,.1,.6),(x,.0,.03),.02,RUST,6)
        box(r,"plate",x,.12,.015,.2,.24,.03,DARK,.006)
    wire(r,[(1.2,.16,.6),(1.23,.04,.62),(1.21,0,.61)],.008,CREAM,4)


@model((.35,.1,1),3200)
def wall_fan(r):
    # Wyciąg 1,8 m: kwadratowa rama, pierścień, sześć łopat, krata, silnik i skrzynka.
    for s in SIDES:
        box(r,"frame",0,.95+s*.86,.12,1.84,.14,.24,RUST,.015)
        box(r,"frame",s*.86,.95,.12,.12,1.6,.24,RUST,.015)
    panel(r,"back",0,.95,.02,1.6,1.6,.03,.02,INK)
    for rad,z,m,t in ((.78,.2,STEEL,.04),(.7,.12,DARK,.05)):
        wire(r,ring(0,.95,z,rad,28),t,m,7)
    for i in range(6):
        a = tau*i/6+.2
        c,s = cos(a),sin(a)
        blanket(r,"blade",[[(.16*c+.05*s,.95+.16*s-.05*c,.1),(.16*c-.05*s,.95+.16*s+.05*c,.15)],[(.68*c+.16*s,.95+.68*s-.16*c,.07),(.68*c-.14*s,.95+.68*s+.14*c,.18)]],ALLOY,.016)
    disc(r,0,.95,.2,.17,.12,DARK,18)
    disc(r,0,.95,.22,.08,.03,BRASS,12)
    for rad in (.28,.45,.62):
        wire(r,ring(0,.95,.26,rad,24),.009,STEEL,4)
    for i in range(8):
        a = tau*i/8
        rod(r,"spoke",(.12*cos(a),.95+.12*sin(a),.26),(.78*cos(a),.95+.78*sin(a),.24),.01,STEEL,5)
    bolts(r,0,.95,.24,.86,.86,.028)
    panel(r,"box",.62,.22,.27,.3,.24,.1,.02,TILE)
    disc(r,.55,.26,.325,.02,.012,GREEN,8)
    disc(r,.62,.26,.325,.02,.012,INK,8)
    wire(r,[(.72,.12,.27),(.78,.0,.24),(.86,.02,.1)],.018,INK,6)


@model((.35,.15,1),4200)
def breaker(r):
    # Rozdzielnia domowa: cztery różne liczniki, bezpieczniki, plątanina kabli, kartki z nazwiskami.
    box(r,"board",0,.8,.03,1.7,1.5,.06,WOOD,.015)
    for i,(x,y,w,h,m) in enumerate(((-.55,1.15,.42,.56,ALLOY),(.0,1.2,.44,.44,TILE),(.52,1.1,.46,.62,NAVY),(-.52,.42,.5,.46,RUST),(.42,.38,.62,.4,ALLOY))):
        panel(r,"case",x,y,.13,w,h,.16,.03,m)
        panel(r,"door",x,y,.215,w-.07,h-.07,.016,.02,DARK if i%2 else m)
        if i<3:
            disc(r,x,y+h*.17,.23,.085,.02,CREAM,16)
            rod(r,"needle",(x,y+h*.17,.246),(x+.05*cos(i+.6),y+h*.17+.05*sin(i+.6),.246),.006,RUST,4)
        for k in range(5 if i>2 else 3):
            bx = x-.16+k*.08
            box(r,"breaker",bx,y-h*.2,.235,.05,.12,.03,INK,.004)
            box(r,"toggle",bx,y-h*.2+(.02 if (k+i)%4 else -.03),.255,.022,.035,.02,CREAM if (k+i)%4 else AMBER)
        disc(r,x+w*.36,y+h*.36,.226,.012,.01,(GREEN,AMBER,GREEN,INK,GREEN)[i],8)
        panel(r,"note",x-w*.12,y-h*.42,.228,.14,.06,.004,.004,PAPER)
    for a,b,c,m,t in (((-.6,.85),(-.4,.75),(-.5,.66),INK,.018),((-.45,.86),(-.1,.72),(.2,.6),RUST,.014),((0,.97),(.05,.75),(-.35,.66),NAVY,.014),((.12,.97),(.3,.78),(.45,.6),INK,.02),((.5,.78),(.62,.7),(.6,.6),BRASS,.012),((.62,.78),(.75,.6),(.75,.1),INK,.02)):
        wire(r,[(a[0],a[1],.12),(b[0],b[1],.17),(c[0],c[1],.12)],t,m,6)
    for x in (-.4,-.1,.15):
        rod(r,"conduit",(x,1.5,.08),(x,1.98,.05),.022,STEEL,7)
    for x in (.6,):
        rod(r,"conduit",(x,0,.06),(x,.2,.08),.022,STEEL,7)


@model((.35,.15,1),2400)
def hose_reel(r):
    # Hydrant: zielona skrzynka, zwinięty wąż, zawór, siekiera i wiadro z piaskiem.
    box(r,"case",0,.86,.14,.86,.86,.28,TILE,.02)
    panel(r,"inside",0,.86,.285,.72,.72,.01,.02,INK)
    for k in range(5):
        wire(r,ring(0,.86,.3+.012*k,.3-.045*k,24),.024,CREAM,6)
    disc(r,0,.86,.33,.07,.05,BRASS,12)
    wire(r,[(.2,.6,.32),(.28,.44,.34),(.24,.2,.3),(.26,.08,.26)],.024,CREAM,6)
    rod(r,"nozzle",(.26,.1,.26),(.27,-.0,.25),.03,BRASS,10)
    wire(r,ring(-.3,.52,.33,.06,12),.014,AMBER,6)
    for i in range(4):
        a = tau*i/4
        rod(r,"spoke",(-.3,.52,.33),(-.3+.06*cos(a),.52+.06*sin(a),.33),.008,AMBER,4)
    rod(r,"axe",(-.6,.3,.08),(-.6,1.2,.08),.018,WOOD,7)
    prism(r,"blade",[(-.6,1.06),(-.42,1.0),(-.42,1.24),(-.6,1.16),(-.68,1.13),(-.68,1.09)],"z",.06,.1,STEEL)
    for y in (.45,.95):
        box(r,"clip",-.6,y,.05,.08,.03,.1,DARK)
    drum(r,"bucket",.62,.2,0,.3,.12,RUST,14,.16)
    drum(r,"sand",.62,.2,.26,.29,.14,BRASS,14)
    wire(r,[(.46,.29,.2),(.5,.42,.2),(.74,.42,.2),(.78,.29,.2)],.008,STEEL,5)
    panel(r,"sign",0,1.42,.02,.5,.18,.02,.02,CREAM)
    prism(r,"flame",[(-.05,1.36),(.05,1.36),(.06,1.42),(0,1.5),(-.06,1.42)],"z",.03,.036,BRASS)


@model((.5,.2,1),3600)
def target(r):
    # Sylwetka na szynie: blacha po setkach trafień, koła punktowe, licznik lampkowy na słupku.
    slab(r,"base",0,0,0,1.1,.08,.6,.04,DARK)
    for s in SIDES:
        beam(r,"stay",(s*.45,.08,-.2),(s*.08,.7,0),.05,.04,RUST)
        rod(r,"wheel",(s*.42,.06,.24),(s*.42,.06,.34),.06,RUBBER,12)
    rod(r,"post",(0,.08,0),(0,.8,0),.04,STEEL,9)
    prism(r,"plate",[(-.3,.62),(.3,.62),(.36,1.2),(.33,1.42),(.13,1.52),(.12,1.6),(.15,1.74),(.08,1.87),(-.08,1.87),(-.15,1.74),(-.12,1.6),(-.13,1.52),(-.33,1.42),(-.36,1.2)],"z",.04,.07,ALLOY)
    for rad,m,z in ((.24,CREAM,.074),(.17,NAVY,.078),(.1,AMBER,.082),(.04,INK,.086)):
        disc(r,0,1.16,z,rad,.01,m,20)
    disc(r,0,1.72,.074,.06,.01,AMBER,12)
    rng = random.Random(4)
    for i in range(20):
        x,y = rng.gauss(0,.13),1.18+rng.gauss(0,.15)
        disc(r,x,y,.092,.012,.006,INK,6)
        wire(r,ring(x,y,.094,.017,6),.004,STEEL,3)
    box(r,"counter",.52,.7,0,.08,1.3,.08,DARK,.01)
    for i in range(6):
        disc(r,.52,.3+i*.18,.045,.03,.02,GREEN if i<4 else INK,10)
    box(r,"foot",.52,.05,0,.14,.1,.14,ALLOY)
    wire(r,[(.52,.1,-.06),(.4,.02,-.22),(.1,.03,-.26),(-.3,.02,-.24)],.012,INK,5)


@model((.5,.5,1),4200)
def ammo_bench(r):
    # Stół strzelecki: otwarta skrzynia, magazynki, nauszniki, lornetka, tarcza z grubą serią.
    slab(r,"top",0,.84,0,1.9,.06,.7,.03,WOOD)
    for x in SIDES:
        for z in SIDES:
            box(r,"leg",x*.84,.42,z*.26,.07,.84,.07,RUST)
        box(r,"rung",x*.84,.2,0,.05,.05,.52,RUST)
        beam(r,"brace",(x*.84,.2,-.26),(x*.4,.82,-.26),.04,.03,RUST)
    slab(r,"shelf",0,.2,0,1.7,.03,.56,.02,DARK)
    for i,(x,m) in enumerate(((-.5,TILE),(.05,NAVY),(.55,TILE))):
        slab(r,"crate",x,.23,0,.44,.28,.4,.02,m)
        for s in SIDES: box(r,"clasp",x+s*.13,.42,.205,.05,.08,.02,STEEL)
        box(r,"mark",x,.33,.203,.2,.05,.006,CREAM)
    box(r,"tin",-.62,.98,-.05,.42,.22,.3,TILE,.015)
    box(r,"void",-.62,1.085,-.05,.36,.02,.24,INK)
    box(r,"lid",-.62,1.2,-.24,.42,.26,.02,TILE,.01)
    for i in range(18):
        rod(r,"round",(-.77+(i%9)*.038,1.08,-.11+.07*(i//9)),(-.77+(i%9)*.038,1.135,-.11+.07*(i//9)),.013,BRASS,6)
    for i in range(5):
        chunk(r,"mag",(-.18+.075*i,.9,.12-.01*i),(.05,.055,.2),(0,8*i-10,0),INK)
        rod(r,"top round",(-.18+.075*i,.9,.215-.01*i),(-.18+.075*i,.9,.245-.01*i),.011,BRASS,6)
    for s in SIDES:
        disc(r,.38+s*.1,.96,.0,.06,.05,NAVY,14)
        rod(r,"tube",(.7+s*.045,.92,-.1),(.7+s*.045,.92,.1),.036,INK,12)
        rod(r,"lens",(.7+s*.045,.92,.1),(.7+s*.045,.92,.106),.03,BLUE,12)
    wire(r,[(.28,.98,0),(.3,1.1,0),(.38,1.13,0),(.46,1.1,0),(.48,.98,0)],.014,INK,6)
    box(r,"bridge",.7,.93,0,.06,.03,.08,INK)
    panel(r,"score",.72,1.2,-.3,.4,.5,.02,.02,PAPER)
    for rad,m,z in ((.15,NAVY,-.286),(.1,CREAM,-.282),(.05,INK,-.278)):
        disc(r,.72,1.2,z,rad,.006,m,18)
    for i in range(6): disc(r,.68+.02*(i%3),1.23+.02*(i//3),-.27,.01,.008,AMBER,6)
    for i in range(9): rod(r,"case",(.1+.05*(i%5),.872,-.2+.04*(i%3)),(.13+.05*(i%5),.872,-.18+.04*(i%3)),.008,BRASS,5)


@model((.3,.1,1),7000)
def name_tags(r):
    # Trzymetrowa listwa z nieśmiertelnikami, biletami i wstążkami tych, którzy nie wrócili.
    rng = random.Random(9)
    rod(r,"bar",(-1.5,1.75,.08),(1.5,1.75,.08),.018,BRASS,8)
    for x in (-1.45,0,1.45):
        box(r,"hook",x,1.75,.04,.05,.05,.08,DARK)
    for i in range(34):
        x = -1.42+i*.086
        n = rng.randrange(1,4)
        y = 1.73
        z = .08+.02*(i%3)
        for k in range(n):
            l = rng.uniform(.14,.42)
            rod(r,"chain",(x,y,z),(x,y-l,z),.004,STEEL,4)
            y -= l
            kind = (i*3+k)%5
            if kind<2:
                panel(r,"tag",x,y-.04,z,.05,.09,.006,.014,(STEEL,BRASS)[kind])
                for q in range(2): box(r,"text",x,y-.03-.02*q,z+.004,.03,.005,.003,INK)
                y -= .085
            elif kind==2:
                box(r,"ticket",x,y-.06,z,.06,.12,.003,PAPER)
                box(r,"stamp",x,y-.05,z+.003,.036,.03,.002,VIOLET if i%2 else TILE)
                y -= .12
            elif kind==3:
                rod(r,"key",(x,y,z),(x,y-.08,z),.006,BRASS,6)
                wire(r,[(x+.016*cos(t*tau/6),y-.09+.016*sin(t*tau/6),z) for t in range(7)],.004,BRASS,4)
                y -= .11
            else:
                blanket(r,"ribbon",[[(x-.012,y,z),(x+.012,y,z)],[(x-.012,y-.08,z+.012),(x+.012,y-.08,z+.008)],[(x-.01,y-.16,z-.004),(x+.014,y-.16,z)]],(RUST,NAVY,CREAM)[i%3],.004)
                y -= .16
    slab(r,"shelf",0,0,.12,3,.04,.24,.01,WOOD)
    for x in (-1.2,1.2):
        rod(r,"stay",(x,.0,.2),(x,-.0,.01),.012,DARK,5)
    for i,x in enumerate((-1.3,-1.05,-.2,.0,.75,1.25)):
        votive(r,x,.04,.13,.09+.02*(i%3),i)
    for x,w,h in ((-.7,.24,.3),(.38,.2,.26),(1.0,.18,.24)):
        panel(r,"frame",x,.04+h/2,.09,w,h,.03,.01,BRASS)
        panel(r,"photo",x,.04+h/2,.108,w-.05,h-.05,.006,.006,PAPER)
        form(r,"face",x,.114,[(.04+h*.5,.02,.004,0),(.04+h*.62,.028,.004,0),(.04+h*.74,.015,.004,0)],DARK,8)
        slab(r,"shoulders",x,.04+h*.2,.113,w*.45,h*.24,.006,.02,DARK)


if __name__=="__main__":
    H.main()
