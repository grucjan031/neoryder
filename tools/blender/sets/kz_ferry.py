"""Łódź z zaopatrzeniem, która dobija do stacji o świcie. Metry glTF, Y w górę.
Łódź wzdłuż X, symetryczna (dziobem w obie strony), linia wody Y=0,2; przewoźnik patrzy w +Z, stopy w Y=0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_ferry.py -- [--only kz_ferry]
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_school import text
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, blanket,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_ferry"
model = H.model


def turned(r,x,z,levels,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y,z+a*sin(tau*i/n)) for i in range(n)]
         for y,a in levels],m,top_mat=cap,face_mat=lambda k,i: bands.get(k) if bands else None)


def sack(r,x,y,z,a,h,turn,m=FABRIC,tie=RUST):
    # Worek: osiada na dole, marszczy się przy wiązaniu.
    def ring(t,k,wob):
        return [(x+a*k*(1+wob*cos(3*q+turn))*cos(q),y+h*t,z+a*k*.82*(1+wob*sin(2*q+turn))*sin(q))
                for q in [tau*i/14 for i in range(14)]]
    loft(r,"sack",[ring(0,.82,.03),ring(.1,1,.05),ring(.4,1.02,.07),ring(.68,.82,.08),
         ring(.82,.42,.12),ring(.87,.24,.1),ring(.93,.36,.22),ring(1,.46,.3)],m,top_mat=INK)
    turned(r,x,z,[(y+h*.835,a*.3),(y+h*.86,a*.34),(y+h*.89,a*.29)],tie,10)


def carrot(r,x,y,z,ang,lean):
    dx,dz = cos(ang),sin(ang)
    pts = [(x,y,z),(x+dx*.05,y+.012*lean,z+dz*.05),(x+dx*.12,y+.02*lean,z+dz*.12),(x+dx*.17,y+.02*lean,z+dz*.17)]
    for (p,q),w in zip(zip(pts,pts[1:]),(.02,.017,.01)): rod(r,"carrot",p,q,w,BRASS,7)
    for k in range(4):
        b = ang+pi+(k-1.5)*.35
        wire(r,[(x,y,z),(x+.05*cos(b),y+.03,z+.05*sin(b)),(x+.1*cos(b),y+.025-.01*k,z+.1*sin(b))],.006,TILE,4)


def leek(r,x,y,z,ang):
    dx,dz = cos(ang),sin(ang)
    rod(r,"stem",(x,y,z),(x+dx*.2,y+.01,z+dz*.2),.018,CREAM,8)
    for k in SIDES+(0,):
        n = (-dz*k*.045,dx*k*.045)
        blanket(r,"leaf",[[(x+dx*(.18+t*.24)+n[0]*t-dz*w,y+.015+.07*t-.09*t*t,z+dz*(.18+t*.24)+n[1]*t+dx*w)
                 for w in (-.016*(1.15-t),.016*(1.15-t))] for t in (0,.3,.6,.85,1)],TILE,.004)


def crate(r,mat=WOOD):
    # Skrzynka 0,62 × 0,34 × 0,42 z listew, z uchwytami i pieczątką.
    slab(r,"floor",0,.03,0,.58,.02,.38,.006,RUST)
    for s in SIDES:
        for i in range(3):
            box(r,"slat",0,.075+i*.105,s*.2,.62,.085,.018,mat,.004)
            box(r,"slat",s*.3,.075+i*.105,0,.018,.085,.38,mat,.004)
        for k in SIDES:
            box(r,"post",s*.275,.17,k*.18,.045,.34,.03,RUST,.004)
            for i in range(3): disc(r,s*.275,.075+i*.105,k*.21-(.004 if k<0 else 0),.008,.005,STEEL,6)
        box(r,"grip",s*.312,.27,0,.02,.03,.15,DARK,.004)
        box(r,"skid",0,.012,s*.15,.6,.024,.05,RUST,.004)


HALF = 2.35
def width(x):
    t = abs(x)/HALF
    return .76*(1-.42*t**3.2)
def rise(x):
    t = max(0,abs(x)-1.15)/(HALF-1.15)
    return .2*t*t
RINGS = [-2.35,-2.2,-1.9,-1.55,-1.15,-.6,0,.6,1.15,1.55,1.9,2.2,2.35]
# (wysokość, ułamek szerokości): dno, obło, trzy klepki.
LINES = [(.0,.6),(.09,.8),(.24,.9),(.39,.96),(.54,1)]


@model((.45,.42,1),14000)
def ferry(r):
    def hull(x,k,s,dy=0,dz=0):
        y,a = LINES[k]
        return (x,y+rise(x)+dy,s*(width(x)*a+dz))
    loft(r,"bottom",[[hull(x,0,s,dy) for s,dy in ((-1,0),(1,0),(1,.04),(-1,.04))] for x in RINGS],WOOD,
         face_mat=lambda k,i: DARK if i==0 else None)
    for s in SIDES:
        for j,m in enumerate((DARK,RUST,TILE,WOOD)):
            loft(r,"strake",[[hull(x,j,s,-.006),hull(x,j,s,-.006,.03),hull(x,j+1,s,.006,.014),hull(x,j+1,s,.006,-.016)]
                 for x in RINGS],m,face_mat=lambda k,i: INK if i==0 else RUST if i==2 else None)
        loft(r,"gunwale",[[hull(x,4,s,y,z) for y,z in ((-.02,-.05),(-.02,.045),(.028,.045),(.045,.02),(.045,-.05))]
             for x in RINGS],RUST,face_mat=lambda k,i: BRASS if i==1 else None)
        # Linka i opony jako odbijacze.
        rope = [hull(x,4,s,-.08+.035*cos(x*7.2),.045) for x in [-2+i*.2 for i in range(21)]]
        wire(r,rope,.013,CREAM,5)
        for x in (-1.45,-.1,1.3):
            cx,cy,cz = hull(x,3,s,-.02,.085)
            wire(r,[(cx+.15*cos(tau*i/16),cy+.15*sin(tau*i/16),cz) for i in range(17)],.045,RUBBER,7)
            wire(r,[(cx,cy+.15,cz),(cx-.02,cy+.26,cz-.02),hull(x,4,s,.05,0)],.012,CREAM,5)
        # Tabliczka z nazwą.
        x = .62
        z = s*(width(x)*.985+.078)
        box(r,"plate",x,.455,z,.92,.15,.022,NAVY,.006)
        for k in SIDES: disc(r,x+k*.42,.455,z+(.011 if s>0 else -.017),.012,.006,BRASS,6)
        text(r,"SPÓŹNIONA",x-s*.385,.415,z+s*.0135,.13,CREAM,0 if s>0 else 180)
    for s in SIDES:
        x = s*HALF
        prof = [(q*width(x)*a,y+rise(x)) for q,ls in ((-1,LINES),(1,LINES[::-1])) for y,a in ls]
        prism(r,"transom",prof,"x",min(x,x+s*.05),max(x,x+s*.05),WOOD)
        box(r,"cap",x+s*.02,.57+rise(x),0,.1,.05,width(x)*2.1,RUST,.01)
        disc(r,x-.01,.66,0,.001,.001,DARK,6)
        turned(r,x-s*.16,0,[(.5,.05),(.74,.045),(.76,.07),(.8,.07),(.82,.04)],RUST,10,{2:BRASS},BRASS)
        for i in range(3):
            wire(r,[(x-s*.16+.058*cos(tau*k/12),.6+i*.035,.058*sin(tau*k/12)) for k in range(13)],.014,CREAM,5)
    # Wręgi i podłoga z desek.
    for x in (-1.7,-1.05,-.4,.25,.9):
        for s in SIDES:
            path = [(s*(a*width(x)-.012),y+rise(x)) for y,a in LINES]+[(s*(a*width(x)-.06),y+rise(x)+.012) for y,a in LINES[::-1]]
            prism(r,"rib",path,"x",x-.025,x+.025,RUST)
    # Szczelne dno nad linią wody: bez niego tafla prześwituje przy burtach.
    loft(r,"bilge",[[(x,y+rise(x),s*width(x)*k) for s,y,k in ((-1,.082,.79),(1,.082,.79),(1,.097,.8),(-1,.097,.8))]
         for x in RINGS],DARK)
    for j in range(-3,4):
        loft(r,"boards",[[(x,.075+rise(x)+y,j*.125*(width(x)/.76)+d) for y,d in ((0,-.057),(0,.057),(.025,.057),(.025,-.057))]
             for x in (-2.05,-1.5,-.75,0,.75,1.5)],WOOD if j%2 else RUST)
    # Podest przewoźnika na rufie, ławka na dziobie.
    slab(r,"deck",1.76,.3,0,.6,.045,.98,.02,WOOD)
    for i in range(5): box(r,"seam",1.52+i*.12,.347,0,.01,.004,.94,INK)
    for s in SIDES: box(r,"trestle",1.6,.2,s*.42,.06,.22,.06,RUST,.006)
    slab(r,"thwart",-1.72,.42,0,.26,.045,1.12,.02,WOOD)
    # Latarnia na pałąku z dziobu.
    wire(r,[(-2.05,.45,.3),(-2.08,1.0,.3),(-2.07,1.5,.29),(-1.98,1.78,.25),(-1.83,1.86,.17),(-1.74,1.8,.13)],.022,RUST,8)
    for y in (.62,.98,1.36): wire(r,[(-2.07+.03*cos(tau*k/8),y,.3+.03*sin(tau*k/8)) for k in range(9)],.009,CREAM,4)
    x,z = -1.74,.13
    rod(r,"hook",(x,1.8,z),(x,1.72,z),.006,INK,5)
    turned(r,x,z,[(1.66,.09),(1.69,.075),(1.73,.02)],DARK,10,{0:TILE},BRASS)
    turned(r,x,z,[(1.42,.068),(1.45,.08),(1.47,.066)],DARK,10,{1:BRASS})
    turned(r,x,z,[(1.47,.05),(1.56,.062),(1.66,.05)],AMBER,12)
    for i in range(6):
        a = tau*i/6
        wire(r,[(x+.068*cos(a),1.46,z+.068*sin(a)),(x+.077*cos(a),1.56,z+.077*sin(a)),(x+.07*cos(a),1.67,z+.07*sin(a))],.006,INK,4)
    # Ładunek, który zostaje na łodzi: worki, kanki, beczka, zwój liny.
    sack(r,-1.25,.1,-.3,.26,.56,.4); sack(r,-1.28,.1,.26,.25,.5,1.9,CREAM,BRASS)
    sack(r,-1.3,.5,-.02,.23,.42,3.1,FABRIC,TILE)
    for x,z in ((1.17,.36),(1.2,.05)):
        turned(r,x,z,[(.1,.13),(.12,.14),(.46,.14),(.54,.09),(.6,.085),(.61,.105),(.66,.105)],ALLOY,14,{0:DARK,2:STEEL,4:STEEL,5:STEEL},STEEL)
        wire(r,[(x-.12,.5,z),(x-.17,.55,z),(x-.17,.62,z),(x-.1,.63,z)],.011,INK,5)
        for y in (.2,.36): turned(r,x,z,[(y,.143),(y+.015,.147),(y+.03,.143)],STEEL,14)
    turned(r,1.16,-.32,[(.1,.17),(.3,.205),(.42,.21),(.56,.2),(.72,.165)],WOOD,14,None,RUST)
    for y,a in ((.16,.186),(.32,.212),(.52,.21),(.67,.182)): turned(r,1.16,-.32,[(y,a),(y+.018,a+.004),(y+.036,a)],DARK,14)
    for i in range(3):
        a = .15-.028*i
        wire(r,[(-1.95+a*cos(tau*k/14),.18+rise(-1.9)+i*.028,-.28+a*sin(tau*k/14)) for k in range(15)],.016,CREAM,5)
    # Rolka brezentu wzdłuż burty.
    rod(r,"tarp",(-.7,.2,.55),(.75,.2,.55),.075,NAVY,12)
    for x in (-.5,.05,.55): rod(r,"strap",(x-.012,.2,.55),(x+.012,.2,.55),.081,BRASS,12)


@model((.4,.55,1),6500)
def ferry_crate_roots(r):
    crate(r)
    slab(r,"soil",0,.2,0,.56,.03,.36,.01,RUST)
    for i in range(9):
        carrot(r,-.2+.05*i,.255+.018*(i%3),-.1+.09*(i%3),(.5+i*1.9)%tau,(i%3)-1)
    for i in range(4): leek(r,-.24+.03*i,.29+.02*(i%2),.1-.075*i,.1+.05*i)
    box(r,"stamp",.02,.18,.2105,.2,.07,.004,PAPER); box(r,"ink",.02,.18,.213,.15,.012,.002,INK)


@model((.4,.55,1),6500)
def ferry_crate_jars(r):
    crate(r,TILE)
    for i in range(4):
        for j in range(2):
            x,z,m = -.2+.133*i,-.09+.17*j,(BRASS,FABRIC,TILE,CREAM)[(i+2*j)%4]
            turned(r,x,z,[(.05,.05),(.07,.057),(.27,.057),(.31,.045),(.33,.045)],m,10,{3:PAPER},PAPER)
            turned(r,x,z,[(.33,.05),(.365,.05)],STEEL if (i+j)%2 else BRASS,10,None,ALLOY)
            box(r,"label",x,.19,z+.057,.06,.055,.006,PAPER)
    chunk(r,"letters",(.03,.385,-.05),(.2,.03,.13),(3,24,2),PAPER); chunk(r,"twine",(.03,.39,-.05),(.206,.034,.012),(3,24,2),RUST)
    chunk(r,"letters",(-.13,.383,.07),(.17,.025,.12),(-2,-17,-3),CREAM)


@model((.35,.2,1),9000)
def ferryman(r):
    # Płaszcz z fałdami, pelerynka i słomkowy kapelusz; twarzy nie widać, tylko szalik.
    N = 26
    def ring(y,ax,az,fold,cz=0,ph=0):
        return [((ax*(1+fold*cos(7*q+ph)))*cos(q),y+.012*fold*8*sin(5*q),cz+(az*(1+fold*cos(7*q+ph)))*sin(q))
                for q in [tau*i/N for i in range(N)]]
    for s in SIDES:
        form(r,"boot",s*.11,.05,[(0,.065,.14,0),(.05,.07,.145,0),(.09,.06,.1,-.03),(.2,.055,.06,-.05)],RUBBER,10)
    loft(r,"coat",[ring(.13,.3,.25,.075),ring(.16,.31,.26,.08),ring(.45,.265,.215,.06),ring(.85,.215,.165,.03),
         ring(1.0,.205,.155,.015),ring(1.2,.225,.16,.01),ring(1.4,.2,.14,.0),ring(1.48,.1,.09,0)],NAVY,
         face_mat=lambda k,i: RUST if k==0 else None)
    loft(r,"belt",[ring(.98,.215,.165,.012),ring(1.03,.215,.165,.012)],RUST)
    panel(r,"buckle",0,1.005,.168,.06,.05,.014,.008,BRASS)
    loft(r,"cape",[ring(1.13,.315,.225,.06,0,1.1),ring(1.16,.318,.228,.06,0,1.1),ring(1.3,.285,.195,.03,0,1.1),
         ring(1.42,.21,.15,.01),ring(1.5,.1,.095,0)],TILE,face_mat=lambda k,i: BRASS if k==0 else None)
    loft(r,"scarf",[ring(1.46,.12,.11,.02),ring(1.5,.135,.125,.03),ring(1.56,.12,.115,.02),ring(1.585,.1,.1,0)],BRASS)
    blanket(r,"scarf_end",[[(-.1+w+.012*sin(t*5),1.49-.3*t,.13+.07*sin(t*2.6)) for w in (-.035,.035)] for t in (0,.2,.45,.7,1)],BRASS,.012)
    form(r,"head",0,.005,[(1.52,.07,.075,0),(1.6,.09,.1,0),(1.72,.088,.1,0),(1.79,.05,.06,0)],INK,12)
    # Kapelusz: stożek z plecionych kręgów.
    turned(r,0,0,[(1.665,.335),(1.678,.34),(1.71,.27),(1.755,.185),(1.81,.1),(1.86,.03),(1.872,.012)],CREAM,22,{0:RUST,1:WOOD,3:WOOD})
    turned(r,0,0,[(1.663,.33),(1.7,.24),(1.72,.1)],INK,22)
    for a,y in ((.305,1.693),(.228,1.733),(.143,1.783)): wire(r,[(a*cos(tau*i/22),y+.006,a*sin(tau*i/22)) for i in range(23)],.005,RUST,4)
    # Rękawy do drąga; dłonie w rękawicach w punktach HAND.
    for s,(hx,hy,hz) in ((1,(.38,1.34,.27)),(-1,(.45,1.0,.3))):
        sh = (s*.2,1.36,.02)
        el = (s*.2+(hx-s*.2)*.45,(1.36+hy)/2-.13,.16 if s>0 else .27)
        pts = [sh,((sh[0]+el[0])/2+.02*s,(sh[1]+el[1])/2,(sh[2]+el[2])/2),el,((el[0]+hx)/2,(el[1]+hy)/2,(el[2]+hz)/2),(hx-.03*(1 if hx>el[0] else -1),hy-.005,hz-.03)]
        wire(r,pts,.064,NAVY,10)
        rod(r,"cuff",pts[-2],pts[-1],.05,RUST,8)
        chunk(r,"glove",(hx,hy,hz),(.085,.1,.085),(0,20,17),DARK)
        for i in range(3): chunk(r,"finger",(hx+.03,hy-.032+.032*i,hz+.035),(.05,.026,.04),(0,20,17),RUST)
    # Torba na listy na skos.
    beam(r,"strap",(.17,1.47,.1),(-.24,.86,.14),.035,.012,RUST)
    slab(r,"bag",-.27,.6,.05,.13,.25,.26,.03,RUST); box(r,"flap",-.335,.78,.05,.016,.13,.25,WOOD,.006); disc(r,-.33,.73,.05,.012,.012,BRASS,6)
    chunk(r,"letter",(-.27,.86,.02),(.02,.09,.15),(8,0,6),PAPER)


@model((.6,.1,1),900)
def ferry_pole(r):
    rod(r,"pole",(0,.02,0),(0,3.3,0),.022,WOOD,8)
    rod(r,"shoe",(0,0,0),(0,.16,0),.028,STEEL,8)
    for y in (.5,1.4,2.3,3.2): rod(r,"wrap",(0,y,0),(0,y+.07,0),.026,RUST,8)


@model((.55,.25,1),7000)
def davit(r):
    # Żurawik Igi: słup z szyny, wciągarka z rowerowej przekładni, silnik z pralki. Ramię to osobny model na Y=2,5.
    slab(r,"plate",0,0,0,.52,.035,.46,.03,DARK)
    for s in SIDES:
        for k in SIDES: drum(r,"bolt",s*.2,k*.17,.03,.065,.025,STEEL,6)
        prism(r,"gusset",[(s*.07,.035),(s*.23,.035),(s*.07,.36)],"z",-.012,.012,RUST)
    box(r,"web",0,1.24,0,.05,2.42,.1,RUST,.004)
    for s in SIDES: box(r,"flange",0,1.24,s*.06,.13,2.42,.022,TILE,.004)
    for y in (.75,1.55,2.15): box(r,"band",0,y,0,.15,.045,.16,BRASS,.006)
    turned(r,0,0,[(2.36,.1),(2.4,.115),(2.46,.115),(2.5,.09)],STEEL,16,{1:BRASS},DARK)
    # Wciągarka od strony peronu (−Z), linka do góry.
    for s in SIDES: slab(r,"cheek",s*.15,.86,-.17,.02,.3,.24,.03,ALLOY)
    rod(r,"drum",(-.14,1.02,-.19),(.14,1.02,-.19),.07,DARK,14)
    for i in range(9): 
        wire(r,[(-.11+i*.027,1.02+.075*cos(tau*k/12),-.19+.075*sin(tau*k/12)) for k in range(13)],.012,CREAM,4)
    wire(r,[(.02,1.09,-.17),(.02,1.7,-.12),(.01,2.44,-.1)],.008,CREAM,5)
    n = 18
    for x,rad,y,z in ((.185,.12,1.02,-.19),(.185,.05,.66,-.17)):
        wire(r,[(x,y+rad*cos(tau*i/n),z+rad*sin(tau*i/n)) for i in range(n+1)],.012,BRASS,5)
        for i in range(5): rod(r,"spoke",(x,y,z),(x,y+rad*cos(tau*i/5),z+rad*sin(tau*i/5)),.006,STEEL,4)
    for s in SIDES: wire(r,[(.185,1.02,-.19+s*.12),(.185,.66,-.17+s*.05)],.006,INK,4)
    rod(r,"motor",(-.12,.66,-.17),(.16,.66,-.17),.085,NAVY,14)
    for i in range(4): rod(r,"fin",(-.09+i*.05,.66,-.17),(-.08+i*.05,.66,-.17),.095,ALLOY,14)
    # Skrzynka: dwa guziki i wskaźnik.
    slab(r,"control",0,1.25,-.12,.2,.27,.09,.02,ALLOY)
    for y,m in ((1.45,AMBER),(1.37,TILE)): rod(r,"button",(-.04,y,-.16),(-.04,y,-.185),.024,m,10)
    rod(r,"dial",(.045,1.41,-.16),(.045,1.41,-.175),.034,PAPER,12); beam(r,"needle",(.045,1.41,-.178),(.063,1.432,-.178),.005,.004,INK)
    wire(r,[(-.05,1.25,-.12),(-.09,1.0,-.1),(-.09,.75,-.13)],.01,INK,5)
    box(r,"tag",0,1.78,-.078,.34,.17,.012,CREAM,.004)
    text(r,"NIE STAĆ",.145,1.795,-.0855,.062,INK,180); text(r,"POD ŁADUNKIEM",.153,1.73,-.0855,.036,RUST,180)


@model((.2,.3,1),4000)
def davit_arm(r):
    # Obrót wokół zera; ramię biegnie w −X, przeciwwaga w +X.
    turned(r,0,0,[(0,.1),(.03,.12),(.09,.12),(.12,.07),(.62,.05),(.66,.07),(.69,.04)],STEEL,14,{1:BRASS,4:BRASS},DARK)
    for z in SIDES: box(r,"rail",-1.12,.12,z*.05,3.0,.085,.026,TILE,.004)
    for i in range(8): box(r,"tie",-2.5+i*.42,.155,0,.05,.014,.11,RUST)
    box(r,"stop",-2.62,.12,0,.03,.14,.15,AMBER,.004)
    for z in SIDES:
        wire(r,[(-2.5,.17,z*.04),(0,.64,z*.03),(.36,.18,z*.04)],.011,INK,5)
    slab(r,"weight",.36,.0,0,.24,.22,.26,.03,RUST); box(r,"stripe",.36,.11,.131,.2,.05,.006,BRASS); box(r,"stripe",.36,.11,-.131,.2,.05,.006,BRASS)
    wire(r,[(-2.55,.06,0),(-1.2,.035,0),(0,.05,0)],.008,CREAM,4)


@model((.4,.2,1),1500)
def davit_trolley(r):
    for z in SIDES: slab(r,"cheek",0,0,z*.075,.2,.16,.014,.03,ALLOY)
    for x in SIDES: rod(r,"wheel",(x*.06,.15,-.09),(x*.06,.15,.09),.035,DARK,12); rod(r,"axle",(x*.06,.15,-.1),(x*.06,.15,.1),.014,BRASS,6)
    rod(r,"sheave",(0,.045,-.03),(0,.045,.03),.045,BRASS,14); rod(r,"axle",(0,.045,-.09),(0,.045,.09),.012,STEEL,6)


@model((.3,.2,1),2500)
def davit_tongs(r):
    # Kleszcze łapią uchwyty skrzynki (X ±0,33). Lina kończy się w (0; 0,56; 0).
    for s in SIDES:
        wire(r,[(s*.315,0,0),(s*.36,.02,0),(s*.35,.14,0),(s*.16,.27,0),(0,.36,0),(-s*.1,.44,0),(0,.52,0)],.016,STEEL if s>0 else ALLOY,7)
        box(r,"jaw",s*.33,.012,0,.03,.024,.13,DARK,.004)
    rod(r,"pin",(0,.36,-.035),(0,.36,.035),.026,BRASS,10)
    wire(r,[(.035*cos(tau*i/12),.53+.035*sin(tau*i/12),0) for i in range(13)],.01,INK,5)


if __name__=="__main__":
    H.main()
