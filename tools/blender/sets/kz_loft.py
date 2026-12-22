"""Balkon pod parasolami, szklarnia i sypialnia na antresoli, łóżko dzieci pod schodami. Metry glTF, Y w górę, przód +Z.
AABB: środek x = z = 0, spód y = 0 (kłódki i zasłona: punkt zaczepienia opisany przy modelu).
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_loft.py -- [--only kz_greenhouse] [--no-preview]
"""
import random
import sys
from math import cos, sin, pi, tau, radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from kz_props import leaf
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, knob, spark,
    pillow, blanket, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC, GLASS,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_loft"
model = H.model


def turned(p, tilt, yaw, at):
    # Obrót punktu: pochylenie wokół X, potem obrót wokół Y, potem przesunięcie.
    x,y,z = p
    y,z = y*cos(tilt)-z*sin(tilt), y*sin(tilt)+z*cos(tilt)
    x,z = x*cos(yaw)+z*sin(yaw), -x*sin(yaw)+z*cos(yaw)
    return (x+at[0],y+at[1],z+at[2])


def umbrella(r, at, rad, tilt, yaw, colors, broken=False, bulb=None):
    # Czasza z ośmiu klinów napiętych na drutach; `at` = czubek, rączka w dół.
    n = 8
    def q(a, k):
        # k 0..1 od czubka do brzegu; brzeg między drutami lekko podcięty.
        return (rad*k*cos(a), -.3*rad*k**1.9*1.35, rad*k*sin(a))
    for i in range(n):
        if broken and i==5: continue
        a0,a1 = tau*i/n,tau*(i+1)/n
        am = (a0+a1)/2
        rows = []
        for k in (.03,.38,.72,1):
            sag = 1-.055*k*k
            rows.append([turned(q(a0,k),tilt,yaw,at),turned((q(am,k)[0]*sag,q(am,k)[1]+.02*k,q(am,k)[2]*sag),tilt,yaw,at),turned(q(a1,k),tilt,yaw,at)])
        blanket(r,"panel",rows,colors[i%len(colors)],.007)
    for i in range(n):
        a = tau*i/n
        tip = turned((q(a,1)[0]*1.03,q(a,1)[1]-.012,q(a,1)[2]*1.03),tilt,yaw,at)
        mid = turned((q(a,.55)[0],q(a,.55)[1]-.012,q(a,.55)[2]),tilt,yaw,at)
        hub = turned((0,-.34*rad,0),tilt,yaw,at)
        rod(r,"rib",mid,tip,.005,STEEL,4)
        rod(r,"stretcher",hub,mid,.004,STEEL,4)
    rod(r,"shaft",turned((0,.09,0),tilt,yaw,at),turned((0,-1.05*rad,0),tilt,yaw,at),.011,INK,6)
    hook = [turned((.05*rad-.05*rad*cos(t*pi/6),-1.05*rad-.07*sin(t*pi/6),0),tilt,yaw,at) for t in range(7)]
    wire(r,hook,.016,WOOD,6)
    if bulb:
        c = turned((.09,-.42*rad,.05),tilt,yaw,at)
        rod(r,"socket",(c[0],c[1]+.03,c[2]),(c[0],c[1]+.09,c[2]),.02,INK,8)
        form(r,"bulb",c[0],c[2],[(c[1]-.05,.012,.012,0),(c[1]-.02,.04,.04,0),(c[1]+.03,.025,.025,0)],bulb,8)


@model((.35,-.35,1),12500)
def umbrella_canopy(r):
    # Dach z parasoli nad balkonem 3,2 x 4,6 m: łapią krople ze sklepienia i odprowadzają je rynną do wiadra.
    # y = 0 to poziom podłogi balkonu; najniższy parasol wisi 2,25 m nad nią.
    for x in SIDES:
        for z in SIDES: rod(r,"hang",(x*1.5,2.98,z*2.2),(x*1.5,4.6,z*2.2),.012,STEEL,6)
        rod(r,"main",(x*1.5,2.98,-2.3),(x*1.5,2.98,2.3),.022,ALLOY,8)
    for z in (-2.2,-.75,.75,2.2): rod(r,"cross",(-1.6,2.98,z),(1.6,2.98,z),.016,ALLOY,6)
    spots = (((-1.0,2.95,-1.65),.72,.1,.3,(NAVY,TILE),None,False),((.45,3.1,-1.75),.78,-.12,1.1,(VIOLET,NAVY),AMBER,False),
             ((1.25,2.9,-.75),.62,.2,2.2,(CREAM,),None,False),((-.35,2.92,-.45),.82,-.08,.2,(WOOD,CREAM),AMBER,False),
             ((-1.3,3.08,.35),.66,.16,1.8,(TILE,),None,True),((.75,3.06,.45),.8,.1,2.9,(NAVY,),AMBER,False),
             ((-.5,3.0,1.2),.7,-.16,.9,(VIOLET,CREAM),None,False),((.95,2.92,1.75),.68,.14,.5,(TILE,WOOD),None,False),
             ((-1.15,2.93,1.95),.6,.18,2.4,(NAVY,CREAM),AMBER,False))
    for at,rad,tilt,yaw,cols,bulb,broken in spots:
        umbrella(r,at,rad,tilt,yaw,cols,broken,bulb)
        rod(r,"tie",(at[0],at[1]+.06,at[2]),(at[0],3.0 if at[1]<2.95 else at[1]+.12,at[2]),.006,INK,4)
    # Przewód z żarówkami wędruje od parasola do parasola.
    pts = [(-1.5,2.98,-2.2),(-.9,2.72,-1.9),(.5,2.8,-1.7),(.2,2.7,-1.0),(-.3,2.62,-.45),(.3,2.72,.1),(.75,2.76,.45),(0,2.7,1.2),(-1.1,2.68,1.9),(-1.5,2.98,2.2)]
    wire(r,pts,.009,INK,5)
    # Rynna z przeciętej rury i łańcuch do wiadra.
    rod(r,"gutter",(-1.52,2.5,-2.1),(-1.52,2.36,2.1),.045,RUST,8)
    for z in (-1.6,0,1.6): rod(r,"strap",(-1.52,2.43-.033*z,z),(-1.5,2.98,z),.007,STEEL,4)
    for i in range(16):
        y = 2.3-i*.125
        wire(r,[(-1.52+(.02*cos(t*tau/6) if i%2 else 0),y+.055*sin(t*tau/6),2.1+(0 if i%2 else .02*cos(t*tau/6))) for t in range(7)],.005,STEEL,4)
    drum(r,"bucket",-1.52,2.1,.0,.32,.14,ALLOY,14,.17); drum(r,"water",-1.52,2.1,.24,.27,.155,BLUE,14)
    wire(r,[(-1.69,.3,2.1),(-1.68,.45,2.1),(-1.52,.52,2.1),(-1.36,.45,2.1),(-1.35,.3,2.1)],.006,STEEL,4)


@model((-.5,.3,1),7000)
def balcony_seat(r):
    # Siedzisko wymontowane ze składu 4407: dwa miejsca, koc na pół, skrzynka z termosem i grą. Przód +Z.
    for x in SIDES:
        beam(r,"leg",(x*.86,0,-.2),(x*.86,.4,-.16),.05,.05,ALLOY); beam(r,"leg",(x*.86,0,.22),(x*.86,.4,.16),.05,.05,ALLOY)
        rod(r,"stay",(x*.86,.12,-.2),(x*.86,.12,.2),.018,STEEL,6)
        wire(r,[(x*.92,.42,.2),(x*.94,.66,.22),(x*.94,.7,.05),(x*.93,.68,-.2),(x*.9,.8,-.27)],.02,BRASS,8)
    rod(r,"stay",(-.86,.12,0),(.86,.12,0),.018,STEEL,6)
    box(r,"tray",0,.39,0,1.84,.05,.44,DARK,.01)
    for s,m in ((-1,NAVY),(1,TILE)):
        rows = [[(s*.45+u*.43,.44+.045*(1-abs(u)**3)+.018*(1-abs(v)),v*.235) for u in (-1,-.8,-.3,.3,.8,1)] for v in (-1,-.8,-.2,.4,.85,1)]
        blanket(r,"seat",rows,m,.03)
        rows = [[(s*.45+u*.43,.55+.24*w,-.235-.09*w+.05*(1-abs(u)**3)) for u in (-1,-.8,-.3,.3,.8,1)] for w in (0,.25,.6,1,1.35)]
        blanket(r,"back",rows,m,.035)
        for k in range(3):
            rod(r,"seam",(s*.45+(-.22+.22*k),.6,-.2),(s*.45+(-.22+.22*k),.84,-.29),.004,INK,4)
    box(r,"backplate",0,.72,-.33,1.8,.46,.02,ALLOY,.008)
    bolts(r,0,.72,-.345,.8,.16,.014)
    # Łata z taśmy, przetarcie i wystająca gąbka.
    for a in (18,-24): chunk(r,"tape",(-.28,.515,.05),(.2,.004,.035),(0,a,0),CREAM)
    form(r,"foam",.72,.12,[(.5,.05,.035,0),(.525,.03,.02,0)],AMBER if False else WOOD,8)
    # Koc przerzucony przez oparcie.
    rows = []
    for i,(y,z) in enumerate(((.62,-.4),(.86,-.38),(.9,-.31),(.78,-.21),(.56,-.14),(.52,.05),(.5,.22),(.36,.27),(.2,.26))):
        rows.append([(.12+.62*k/6+.015*sin(i*1.3+k),y+.012*sin(k*1.7+i),z+.012*cos(k*2.1)) for k in range(7)])
    blanket(r,"throw",rows,WOOD,.018)
    for j in range(4): strip(r,.2+.13*j,.37,.292,.0,.12,.03,CREAM)
    # Skrzynka z termosem, dwoma kubkami i kapslami ułożonymi w grę.
    slab(r,"crate",1.24,0,.02,.44,.4,.42,.015,WOOD)
    for y in (.09,.2,.31): box(r,"gap",1.24,y,.235,.42,.012,.004,INK)
    slab(r,"lid",1.24,.4,.02,.48,.025,.46,.01,RUST)
    drum(r,"thermos",1.34,-.08,.425,.66,.048,TILE,14); drum(r,"cap",1.34,-.08,.66,.72,.05,ALLOY,14); wire(r,[(1.39,.62,-.08),(1.44,.58,-.08),(1.43,.5,-.08),(1.39,.47,-.08)],.009,INK,5)
    for x,z,m in ((1.12,-.1,CREAM),(1.2,.02,NAVY)):
        drum(r,"mug",x,z,.425,.505,.036,m,12); drum(r,"tea",x,z,.49,.498,.03,WOOD,12)
    box(r,"board",1.2,.428,.15,.2,.006,.16,PAPER)
    for i in range(3):
        for j in range(3): drum(r,"cap",1.14+i*.06,.1+j*.05,.431,.439,.014,(BRASS,BLUE,ALLOY)[(i*2+j)%3],8)


@model((.25,.12,1),7000)
def lock_rail(r):
    # Siatka na barierce 2 m z kłódkami kurierów: kto wychodzi, wiesza, kto wraca, zdejmuje. Lico +Z, oś barierki z = 0.
    rng = random.Random(11)
    for x in SIDES: rod(r,"frame",(x*.93,.12,.05),(x*.93,1.0,.05),.012,ALLOY,6)
    for y in (.12,1.0): rod(r,"frame",(-.93,y,.05),(.93,y,.05),.012,ALLOY,6)
    for i in range(23):
        for s in SIDES:
            x0 = -.93+i*.085-(.44 if s>0 else -.44)*.0
            a,b = (x0,.12),(x0+s*.42,1.0)
            t0,t1 = 0,1
            if b[0]>.93: t1 = (.93-a[0])/(b[0]-a[0])
            if b[0]<-.93: t1 = (-.93-a[0])/(b[0]-a[0])
            if a[0]>.93: continue
            rod(r,"mesh",(a[0],a[1],.05+s*.003),(a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1,.05+s*.003),.0035,STEEL,3)
    used = []
    tries = 0
    while len(used)<34 and tries<900:
        tries += 1
        x,y = rng.uniform(-.84,.84),.2+.76*rng.random()**.8
        if any(abs(x-a)<.075 and abs(y-b)<.115 for a,b in used): continue
        used.append((x,y))
        k = rng.uniform(.75,1.25)
        m = (BRASS,BRASS,ALLOY,NAVY,TILE,RUST,FABRIC,CREAM)[rng.randrange(8)]
        z = .078
        w,h = .05*k,.045*k
        panel(r,"body",x,y,z,w,h,.022,.008,m)
        wire(r,[(x-w*.32,y+h*.4,z-.004),(x-w*.32,y+h*.95,z-.012),(x,y+h*1.25,z-.02),(x+w*.32,y+h*.95,z-.012),(x+w*.32,y+h*.4,z-.004)],.0042*k,STEEL,5)
        disc(r,x,y-.002,z+.012,.0065*k,.003,INK,8)
        if len(used)%4==0:
            chunk(r,"tag",(x+.012,y-.055*k,z+.004),(.026,.044,.003),(0,0,rng.uniform(-16,16)),PAPER)
            chunk(r,"line",(x+.012,y-.055*k,z+.0065),(.016,.003,.002),(0,0,0),INK)
    # Wstążki, czyjś but dziecka i pęk kluczy, po które nikt nie wrócił.
    for x,m in ((-.6,FABRIC),(.18,AMBER),(.7,TILE)):
        rows = [[(x+.012*sin(i*1.4),.98-i*.055,.07+.012*cos(i*1.1)),(x+.022+.012*sin(i*1.4),.98-i*.055,.074+.012*cos(i*1.1))] for i in range(7)]
        blanket(r,"ribbon",rows,m if m is not AMBER else BRASS,.003)
    drum(r,"ring",-.15,.095,.165,.17,.03,STEEL,12)
    for i,a in enumerate((-.35,0,.3)):
        rod(r,"key",(-.15,.165,.1),(-.15+.07*sin(a),.165-.085,.1+.004*i),.004,BRASS,5)
        disc(r,-.15+.02*sin(a),.15,.1+.004*i,.012,.004,BRASS,8)


@model((.55,.45,1),9000)
def kids_bed(r):
    # Łóżko Oli i Stasia pod schodami: palety, dwa materace, poduszki z gwiazdkami, papierowe łódki, lampka z latarki. Głowy przy -Z.
    for x in (-.57,.57):
        for z in (-.62,-.05,.52): box(r,"block",x*.98,.06,z,.13,.1,.13,WOOD,.006)
        box(r,"block",0,.06,-.62,.13,.1,.13,WOOD,.006); box(r,"block",0,.06,.52,.13,.1,.13,WOOD,.006)
    for i in range(9): box(r,"slat",0,.125,-.67+i*.165,1.4,.024,.12,(WOOD,RUST,WOOD,WOOD)[i%4],.004)
    for x,m,h in ((-.35,TILE,.15),(.35,NAVY,.15)):
        rows = [[(x+u*.33,.14+h*(1-max(abs(u),abs(v))**8*.6)+.006*sin(u*5+v*7),-.02+v*.66) for u in (-1,-.9,-.4,.0,.4,.9,1)] for v in (-1,-.93,-.5,0,.5,.93,1)]
        slab(r,"mattress",x,.14,-.02,.66,h-.03,1.32,.05,m)
        blanket(r,"cover",rows,m,.012)
        for v in (-.4,0,.4): box(r,"stripe",x,.14+h+.006,-.02+v,.6,.004,.03,CREAM)
        pillow(r,x,.285,-.5,.44,.26,CREAM if x<0 else FABRIC)
    # Wezgłowie z drzwiczek szafki, z rysunkami i półką.
    for x,m in ((-.36,RUST),(.36,TILE)): slab(r,"door",x,.13,-.74,.68,.74,.03,.02,m)
    rod(r,"knob",(.1,.5,-.722),(.1,.5,-.69),.018,BRASS,8)
    slab(r,"shelf",0,.87,-.7,1.46,.025,.16,.008,WOOD)
    for x,y,a,m in ((-.52,.68,6,PAPER),(-.25,.64,-5,PAPER),(.42,.67,4,PAPER)):
        chunk(r,"drawing",(x,y,-.72),(.17,.13,.004),(0,0,a),m)
    wire(r,[(-.58,.66,-.716),(-.54,.7,-.716),(-.5,.66,-.716),(-.46,.7,-.716)],.005,BLUE,4)
    disc(r,-.26,.65,-.717,.03,.003,AMBER,10); rod(r,"line",(.36,.64,-.716),(.48,.7,-.716),.005,GREEN,4)
    # Na półce: słój ze świecącymi śrubkami, łódki, but bez pary i pociąg.
    drum(r,"jar",-.52,-.7,.895,1.03,.05,GLASS,14); drum(r,"glow",-.52,-.7,.9,.97,.04,AMBER,12); drum(r,"lid",-.52,-.7,1.03,1.05,.052,BRASS,14)
    for x,k in ((-.25,1),(-.06,.75)):
        prism(r,"boat",[(x-.08*k,.945),(x+.08*k,.945),(x+.045*k,.9),(x-.045*k,.9)],"z",-.72,-.68,PAPER)
        prism(r,"sail",[(x-.035*k,.945),(x+.035*k,.945),(x,.945+.07*k)],"z",-.705,-.695,PAPER)
    for i,m in enumerate((NAVY,TILE,BRASS)):
        slab(r,"car",.25+i*.12,.905,-.7,.1,.055,.06,.01,m)
        for s in SIDES: rod(r,"wheel",(.25+i*.12+s*.028,.903,-.735),(.25+i*.12+s*.028,.903,-.665),.013,INK,8)
    # Sznur z proporczykami i latarka jako lampka nad głową.
    rod(r,"mast",(-.72,.0,-.72),(-.72,1.42,-.72),.018,ALLOY,8); rod(r,"mast",(.72,.0,-.72),(.72,1.42,-.72),.018,ALLOY,8)
    pts = [(-.72+1.44*i/10,1.38-.16*4*(i/10)*(1-i/10),-.72) for i in range(11)]
    wire(r,pts,.006,INK,4)
    for i in range(1,10):
        x,y,z = pts[i]
        prism(r,"flag",[(x-.05,y-.004),(x+.05,y-.004),(x,y-.11)],"z",z-.003,z+.003,(BRASS,TILE,NAVY,CREAM)[i%4])
    rod(r,"torch",(.5,1.24,-.7),(.4,1.16,-.62),.02,INK,10); rod(r,"lens",(.4,1.16,-.62),(.385,1.148,-.608),.027,AMBER,10)
    wire(r,[(.47,1.3,-.72),(.47,1.23,-.68)],.005,STEEL,4)
    # Miś z łatą siedzi w nogach, kapcie stoją na podłodze.
    form(r,"bear",.55,.5,[(.29,.06,.055,0),(.34,.08,.07,0),(.41,.055,.05,0)],FABRIC,10); form(r,"bear_head",.55,.5,[(.4,.045,.04,0),(.45,.06,.055,0),(.5,.03,.03,0)],FABRIC,10)
    for s in SIDES: form(r,"ear",.55+s*.045,.5,[(.485,.018,.012,0),(.515,.016,.01,0)],WOOD,7); form(r,"paw",.55+s*.07,.55,[(.29,.025,.04,0),(.325,.02,.03,0)],WOOD,7)
    for x in (-.5,-.36): slab(r,"slipper",x,.0,.68,.085,.045,.16,.02,FABRIC)


@model((.4,.12,1),12000)
def greenhouse(r):
    # Szklarnia Bogny i Łucji nad dwiema skrzyniami: rama z ram okiennych, foliowe łaty, wiszące donice. Tył -Z przy murze, przód otwarty +Z.
    w,d = 2.85,.82
    rng = random.Random(5)
    for x in (-w,-w/3,w/3,w):
        rod(r,"post",(x,0,d),(x,2.43,d),.024,TILE,8); rod(r,"post",(x,0,-d+.03),(x,3.07,-d+.03),.024,TILE,8)
        rod(r,"rafter",(x,3.07,-d+.03),(x,2.43,d),.022,TILE,8); drum(r,"foot",x,d,0,.03,.05,DARK,10)
    for y,z in ((2.43,d),(3.07,-d+.03),(2.74,0)): rod(r,"purlin",(-w,y,z),(w,y,z),.02,TILE,8)
    # Dach: szyby w ramach, dwie zastąpione blachą i folią.
    for i in range(6):
        x = -w+w/6+i*w/3
        for j,(z0,y0,z1,y1) in enumerate(((-d+.03,3.07,0,2.74),(0,2.74,d,2.43))):
            kind = (i*2+j*3)%7
            m = RUST if kind==4 else (CREAM if kind==6 else GLASS)
            rows = [[(x-w/6+.03,y0-.012,z0+.02),(x+w/6-.03,y0-.012,z0+.02)],[(x-w/6+.03,y1+.012,z1-.02),(x+w/6-.03,y1+.012,z1-.02)]]
            blanket(r,"pane",rows,m,.012)
            for s in SIDES: rod(r,"bar",(x+s*(w/6-.02),y0,z0),(x+s*(w/6-.02),y1,z1),.01,ALLOY,4)
    # Boki z okien różnej wielkości.
    for s in SIDES:
        for z,y,ww,h,m in ((-.42,.55,.7,.9,GLASS),(.36,.55,.72,.9,GLASS),(-.42,1.72,.7,1.2,GLASS),(.36,1.62,.72,1.0,CREAM if s>0 else GLASS)):
            box(r,"side",s*w,y,z,.012,h,ww,m)
            for k in SIDES: box(r,"sash",s*w,y+k*h/2,z,.035,.035,ww+.03,TILE); box(r,"sash",s*w,y,z+k*ww/2,.035,h,.035,TILE)
        chunk(r,"tape",(s*(w+.012),1.1,-.3),(.008,.5,.05),(24,0,0),CREAM)
    # Wiszące donice z butelek i puszek, pędy pną się po sznurkach.
    for i,x in enumerate((-2.35,-1.55,-.5,.35,1.4,2.3)):
        y = 1.82+.13*(i%3)
        z = .52-.18*(i%2)
        top = 2.43+(d-z)*.39
        for a in (0,tau/3,2*tau/3): rod(r,"string",(x+.07*cos(a),y+.12,z+.07*sin(a)),(x,top,z),.004,INK,3)
        drum(r,"pot",x,z,y,y+.13,.06,(ALLOY,RUST,BLUE if False else NAVY)[i%3],12,.078); drum(r,"soil",x,z,y+.115,y+.128,.07,INK,12)
        for k in range(5):
            a = tau*k/5+i
            leaf(r,(x,y+.13,z),(x+.17*cos(a),y+.2-.03*(k%2),z+.13*sin(a)),.05,(GREEN if False else TILE))
        for k in range(2):
            a = 1.2+i+k*2.4
            tail = [(x+.07*cos(a),y+.12,z+.07*sin(a)),(x+.12*cos(a),y+.02,z+.12*sin(a)),(x+.12*cos(a),y-.2-.08*k,z+.11*sin(a))]
            wire(r,tail,.006,TILE,4)
            for q in range(3): leaf(r,(tail[2][0],y-.02-.08*q,tail[2][2]),(tail[2][0]+.07*(-1)**q,y-.05-.08*q,tail[2][2]+.03),.035,TILE)
    for i in range(9):
        x = -2.5+i*.62
        if abs(x)<.25: continue
        z = -.45
        wire(r,[(x,.62,z),(x+.03,1.2,z+.03),(x-.02,1.8,z),(x,2.88,z)],.004,CREAM,4)
        for k in range(5):
            y = .75+k*.22
            leaf(r,(x,y,z),(x+.12*(-1)**k,y+.05,z+.06+.03*(k%2)),.05,TILE)
        if i%2==0:
            for k in range(3): form(r,"tomato",x+.05*(-1)**k,z+.06,[(.9+k*.3,.008,.008,0),(.925+k*.3,.03,.03,0),(.95+k*.3,.012,.012,0)],AMBER,8)
    # Wąż, konewka, termometr i zeszyt podlewania.
    wire(r,[(w-.1,.05,d+.02),(w-.12,.9,d+.03),(w-.3,1.12,d+.04),(w-.42,.95,d+.04),(w-.3,.8,d+.05),(w-.18,.95,d+.05),(w-.28,1.08,d+.06)],.018,GREEN if False else NAVY,6)
    drum(r,"can",-w+.35,d-.12,0,.24,.11,ALLOY,14); rod(r,"spout",(-w+.45,.06,d-.12),(-w+.68,.3,d-.12),.016,ALLOY,8); drum(r,"rose",-w+.68,d-.12,.29,.32,.035,ALLOY,10)
    wire(r,[(-w+.25,.05,d-.12),(-w+.18,.2,d-.12),(-w+.3,.36,d-.12),(-w+.42,.24,d-.12)],.011,ALLOY,5)
    panel(r,"thermo",w/3,1.35,d+.03,.07,.26,.015,.02,CREAM); rod(r,"mercury",(w/3,1.27,d+.046),(w/3,1.38,d+.046),.006,BLUE,5)
    chunk(r,"notes",(-w/3,1.25,d+.035),(.17,.24,.012),(0,0,-3),PAPER)
    for k in range(5): box(r,"row",-w/3,1.32-k*.034,d+.044,.11-.02*(k%2),.004,.003,INK)
    wire(r,[(-w/3+.1,1.36,d+.04),(-w/3+.12,1.2,d+.05)],.003,INK,3)


@model((.5,.15,1),4200)
def bunk_curtain(r):
    # Parawan między pryczami: szyna, zasłona zsunięta do połowy z różnych płócien, kieszenie na drobiazgi. Płaszczyzna x = 0, długość wzdłuż Z.
    for z in SIDES: rod(r,"post",(0,0,z*1.0),(0,2.08,z*1.0),.02,ALLOY,8); drum(r,"foot",0,z*1.0,0,.03,.08,DARK,10)
    rod(r,"rail",(0,2.06,-1.02),(0,2.06,1.02),.016,BRASS,8)
    for z0,z1,m,phase in ((-.96,-.3,NAVY,0),(-.3,.32,FABRIC,1.1)):
        rows = []
        for y in (2.0,1.6,1.1,.6,.22):
            rows.append([(.045*sin(phase+k*1.55+(2-y)*.35)*(.6+.4*(2-y)/1.8),y+.01*cos(k*1.55),z0+(z1-z0)*k/9) for k in range(10)])
        blanket(r,"cloth",rows,m,.014)
    for i in range(9): wire(r,[(.02*cos(t*tau/6),2.06+.028*sin(t*tau/6),-.92+i*.15) for t in range(7)],.005,STEEL,4)
    blanket(r,"patch",[[(.06,1.45,-.75),(.062,1.45,-.52)],[(.062,1.2,-.74),(.06,1.2,-.5)]],CREAM,.008)
    # Kieszenie: grzebień, list, zdjęcie, zegarek bez wskazówek.
    for i,m in enumerate((WOOD,NAVY)):
        box(r,"pocket",.062,.98-i*.26,-.0,.02,.2,.36,m,.006)
    chunk(r,"letter",(.068,1.1,.08),(.004,.12,.09),(8,0,0),PAPER); chunk(r,"photo",(.068,.84,-.08),(.004,.1,.08),(-6,0,0),PAPER)
    box(r,"comb",.068,1.09,-.09,.008,.07,.03,RUST)
    # Imienna lampka na szynie.
    rod(r,"cord",(0,2.04,.7),(0,1.72,.7),.005,INK,4); drum(r,"shade",0,.7,1.58,1.72,.085,CREAM,14,.03); form(r,"bulb",0,.7,[(1.54,.01,.01,0),(1.57,.03,.03,0),(1.61,.02,.02,0)],AMBER,8)



@model((.8,.35,1),9000)
def draisine(r):
    # Drezyna bez świateł: jedzie wzdłuż osi X, koła na szynach (y = 0 to główka szyny). Dźwignia jest osobnym modelem.
    for x in (-.82,.82):
        rod(r,"axle",(x,.21,-.74),(x,.21,.74),.035,STEEL,10)
        for z in SIDES:
            rod(r,"wheel",(x,.21,z*.68),(x,.21,z*.75),.21,RUST,20); rod(r,"flange",(x,.21,z*.655),(x,.21,z*.68),.24,DARK,20)
            rod(r,"hub",(x,.21,z*.75),(x,.21,z*.79),.06,BRASS,10)
            for k in range(4):
                a = k*pi/2+.4
                rod(r,"bolt",(x+.12*cos(a),.21+.12*sin(a),z*.75),(x+.12*cos(a),.21+.12*sin(a),z*.765),.018,INK,6)
            box(r,"box",x,.33,z*.6,.24,.16,.08,DARK,.012)
    for z in (-.5,.5): beam(r,"sill",(-1.28,.42,z),(1.28,.42,z),.1,.12,RUST)
    for x in (-1.2,0,1.2): beam(r,"cross",(x,.42,-.6),(x,.42,.6),.08,.1,DARK)
    rng = random.Random(317)
    for i in range(9):
        z = -.6+i*.15; a,b = rng.uniform(0,.05),rng.uniform(0,.05)
        box(r,"plank",(a-b)/2,.505,z,2.64-a-b,.045,.138,WOOD if i%4 else FABRIC,.006)
        for x in (-1.2,1.2): drum(r,"nail",x,z,.526,.534,.01,INK,6)
    for s in SIDES:
        rod(r,"buffer",(s*1.34,.42,0),(s*1.46,.42,0),.05,STEEL,10); rod(r,"pad",(s*1.46,.42,0),(s*1.49,.42,0),.11,RUBBER,14)
    # Kozioł dźwigni.
    for z in (-.16,.16):
        for x in SIDES: rod(r,"trestle",(x*.3,.52,z),(x*.03,1.12,z),.022,TILE,8)
        rod(r,"foot",(-.34,.54,z),(.34,.54,z),.02,TILE,8)
    rod(r,"pivot",(0,1.12,-.22),(0,1.12,.22),.03,BRASS,10)
    # Dębowe deski związane sznurem, jak co noc.
    for i in range(7):
        y,z = .56+.055*(i//3),-.52+.13*(i%3)+.05*(i//3)
        box(r,"oak",-.1+rng.uniform(-.08,.08),y,z,1.9,.05,.12,WOOD,.005,)
    for x in (-.72,.5): wire(r,[(x,.53,-.62),(x,.7,-.6),(x,.745,-.38),(x,.7,-.2),(x,.53,-.18)],.012,CREAM,6)
    # Skrzynia pod plandeką, na niej kask i kubek.
    slab(r,"chest",.9,.53,.32,.56,.36,.44,.02,NAVY)
    rows = [[(.9+u*.33,(.9 if max(abs(u),abs(v))<.9 else .78)+.012*sin(u*7+v*5),.32+v*.26) for u in (-1,-.8,-.3,.3,.8,1)] for v in (-1,-.8,-.2,.4,.85,1)]
    blanket(r,"tarp",rows,TILE,.012)
    form(r,"helmet",.82,.3,[(.905,.15,.12,0),(.96,.13,.11,0),(1.02,.07,.06,0),(1.035,.02,.02,0)],BRASS,12)
    drum(r,"mug",1.04,.36,.9,.985,.036,CREAM,12)
    # Zgaszona latarnia na pręcie i sznur puszek, które powinny dzwonić.
    rod(r,"pole",(-1.18,.52,.5),(-1.18,1.62,.5),.018,INK,8); wire(r,[(-1.18,1.6,.5),(-1.24,1.66,.5),(-1.32,1.64,.5),(-1.34,1.56,.5)],.014,INK,6)
    drum(r,"lamp_top",-1.34,.5,1.5,1.55,.075,RUST,12,.03); drum(r,"lamp_glass",-1.34,.5,1.33,1.5,.06,GLASS,12); drum(r,"lamp_base",-1.34,.5,1.29,1.33,.075,RUST,12)
    for k in range(4): rod(r,"cage",(-1.34+.068*cos(k*pi/2),1.32,.5+.068*sin(k*pi/2)),(-1.34+.068*cos(k*pi/2),1.51,.5+.068*sin(k*pi/2)),.006,INK,4)
    line = [(-1.18,1.2,.5),(-1.05,1.0,.62),(-.8,.88,.66),(-.5,.86,.66),(-.2,.92,.64)]
    wire(r,line,.007,INK,4)
    for k,(x,y,z) in enumerate(line[1:]):
        drum(r,"can",x,z,y-.12,y-.02,.034,(ALLOY,RUST,BRASS,ALLOY)[k],10)
    rod(r,"rail_post",(-.2,.52,.62),(-.2,.92,.64),.012,INK,6)
    spark(r,.9,.72,.549,.1,CREAM)


@model((.5,.2,1),900)
def draisine_lever(r):
    # Belka dźwigni; oś obrotu w (0, 0, 0), końce w osi X.
    beam(r,"arm",(-.78,0,0),(.78,0,0),.06,.07,RUST)
    rod(r,"boss",(0,0,-.07),(0,0,.07),.075,BRASS,12)
    for s in SIDES:
        rod(r,"grip",(s*.76,.01,-.36),(s*.76,.01,.36),.022,WOOD,10)
        for z in SIDES: rod(r,"cap",(s*.76,.01,z*.36),(s*.76,.01,z*.385),.028,INK,8)
    chunk(r,"tape",(.76,.01,.12),(.05,.05,.14),(0,0,0),CREAM)


@model((.5,.6,1),5200)
def boat_stand(r):
    # Skrzynka na nabrzeżu: łódki z biletów, świeczki w słoiku, zapałki i lampion. Woda jest od strony +Z.
    for y in (.05,.17,.29,.41):
        for s in SIDES: slab(r,"plank",0,y-.05,s*.235,.78,.095,.03,.012,WOOD); slab(r,"plank_side",s*.38,y-.05,0,.03,.095,.44,.012,WOOD)
    for sx in SIDES:
        for s in SIDES: slab(r,"corner",sx*.355,0,s*.21,.05,.5,.05,.008,RUST)
    slab(r,"lid",0,.46,0,.84,.03,.54,.012,TILE)
    slab(r,"cloth",-.1,.488,.02,.5,.008,.46,.004,CREAM); slab(r,"cloth_fall",-.1,.3,.272,.5,.19,.008,.004,CREAM)
    # Gotowe łódki dokłada gra (`HubBoatsView`), tą samą siatką co na wodzie.
    # Niedokończona łódka: kartka złożona w pół i drugi bilet na stosie.
    for i in range(6): box(r,"ticket",-.02+.004*i,.5+.006*i,-.13,.15,.005,.075,(PAPER,CREAM)[i%2],.001)
    drum(r,"jar",.27,.08,.49,.64,.062,GLASS,14); drum(r,"jar_rim",.27,.08,.63,.655,.066,BRASS,14)
    for i,(x,z) in enumerate(((.25,.06),(.29,.07),(.27,.11),(.245,.1),(.3,.105))): rod(r,"candle",(x,.5,z),(x+.012*(i-2),.7+.012*i,z+.006*(i-2)),.011,PAPER,8)
    slab(r,"matches",.27,.49,-.08,.1,.028,.065,.004,AMBER); rod(r,"match",(.2,.5,-.15),(.28,.505,-.17),.004,WOOD,4)
    # Lampion na giętym pręcie wisi nad skrzynką.
    wire(r,[(-.39,.0,-.2),(-.4,.8,-.2),(-.36,1.18,-.18),(-.22,1.32,-.1),(-.1,1.28,-.03)],.013,INK,7)
    wire(r,[(-.1,1.28,-.03),(-.1,1.2,-.03)],.004,STEEL,4)
    drum(r,"lamp_cap",-.1,-.03,1.18,1.205,.07,RUST,8,.02); drum(r,"lamp_base",-.1,-.03,.98,1.0,.07,RUST,8)
    drum(r,"lamp_paper",-.1,-.03,1.0,1.18,.058,AMBER,8)
    for k in range(4): rod(r,"lamp_rib",(-.1+.062*cos(k*pi/2),1.0,-.03+.062*sin(k*pi/2)),(-.1+.062*cos(k*pi/2),1.18,-.03+.062*sin(k*pi/2)),.005,INK,4)
    # Zapas biletów wystaje spod wieka.
    box(r,"stub",.36,.43,.262,.05,.09,.004,PAPER,.001)


if __name__=="__main__":
    H.main()
