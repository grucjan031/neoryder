"""Miejsca na dachu składu, antresoli, poligonie i w serwerowni. Metry glTF, Y w górę, przód +Z.
AABB: środek x = z = 0, spód y = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_deck.py -- [--only kz_crt_wall] [--no-preview]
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
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, knob, spark, fan,
    pillow, blanket, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_deck"
model = H.model


def crt(r, x, y, z, w, h, body, show):
    # Monitor kineskopowy: ramka z daszkiem, wypukłe szkło, pokrętła i treść ekranu z cienkich brył.
    d = .34
    box(r,"case",x,y,z-d/2,w,h,d,body,.025)
    box(r,"neck",x,y,z-d-.06,w*.6,h*.6,.14,DARK,.02)
    for i in range(5):
        box(r,"vent",x+(i-2)*w*.13,y+h/2+.002,z-d*.55,w*.07,.006,d*.45,INK)
    panel(r,"bezel",x,y+.02,z+.012,w*.93,h*.86,.03,.03,INK)
    gw,gh,gy = w*.8,h*.68,y+.035
    form_rows = [[(x-gw/2,gy+v*gh/2,z+.03),(x-gw/4,gy+v*gh/2,z+.04),(x,gy+v*gh/2,z+.044),(x+gw/4,gy+v*gh/2,z+.04),(x+gw/2,gy+v*gh/2,z+.03)] for v in (-1,-.4,.4,1)]
    blanket(r,"glass",form_rows,NAVY,.012)
    s = z+.05
    def bar(u,v,bw,bh,m): box(r,"px",x+u*gw/2,gy+v*gh/2,s,bw*gw,bh*gh,.004,m)
    if show=="log":
        rng = random.Random(int(x*100)+7)
        for i in range(8):
            n = rng.uniform(.2,.72)
            bar(-.86+n,.78-i*.22,n,.045,GREEN if i!=5 else AMBER)
        bar(-.8,-.92,.05,.06,GREEN)
    elif show=="wave":
        pts = [(x+(-.88+i*.08)*gw/2,gy+(.5*sin(i*.9)*cos(i*.31))*gh/2,s) for i in range(23)]
        wire(r,pts,.005,GREEN,4)
        for v in (-.7,0,.7): bar(0,v,.88,.008,TILE)
        for u in (-.6,0,.6): bar(u,0,.006,.84,TILE)
    elif show=="bars":
        for i,v in enumerate((.3,.62,.44,.85,.7,.38,.55,.9,.5)):
            bar(-.8+i*.2,-.8+v*.8,.062,v*.8,(BLUE,VIOLET,BLUE)[i%3])
        bar(0,-.86,.86,.02,WHITE)
    elif show=="map":
        for a,b in (((-.8,-.5),(-.2,-.5)),((-.2,-.5),(.1,.1)),((.1,.1),(.75,.1)),((.1,.1),(-.1,.7)),((-.2,-.5),(.3,-.8))):
            rod(r,"line",(x+a[0]*gw/2,gy+a[1]*gh/2,s),(x+b[0]*gw/2,gy+b[1]*gh/2,s),.006,AMBER,4)
        for u,v,m in ((-.8,-.5,AMBER),(-.2,-.5,WHITE),(.1,.1,GREEN),(.75,.1,AMBER),(-.1,.7,AMBER),(.3,-.8,AMBER)):
            disc(r,x+u*gw/2,gy+v*gh/2,s-.002,.017,.006,m,10)
    elif show=="cam":
        # Podgląd peronu: filary, tory i sylwetka.
        bar(0,-.35,.88,.02,BLUE)
        for u in (-.7,-.25,.3): bar(u,.15,.05,.48,BLUE)
        prism(r,"rail",[(x-.1*gw,gy-.42*gh),(x+.1*gw,gy-.42*gh),(x+.02*gw,gy-.18*gh),(x-.02*gw,gy-.18*gh)],"z",s-.002,s+.002,BLUE)
        bar(.62,-.12,.05,.2,WHITE); disc(r,x+.31*gw,gy+.03*gh,s-.002,.014,.005,WHITE,8)
        bar(-.62,.8,.2,.05,AMBER)
    for i in range(3): knob(r,x+w*(.22+.1*i),y-h*.41,z+.03,i*1.3,.014)
    disc(r,x-w*.38,y-h*.41,z+.026,.009,.008,GREEN,8)


@model((.35,.2,1),9000)
def crt_wall(r):
    # Podsłuch Kamiennej: siedem kineskopów z różnych epok na kątownikach, każdy pokazuje co innego.
    for x in (-1,0,1):
        for z in (-.32,.02): beam(r,"post",(x*.98,0,z),(x*.98,1.98,z),.04,.04,ALLOY)
    for y in (.42,1.0,1.55):
        slab(r,"shelf",0,y-.03,-.15,2.04,.03,.42,.01,WOOD)
        box(r,"lip",0,y-.016,.065,2.04,.04,.012,ALLOY)
    for args in ((-.66,.68,.04,.6,.46,CREAM,"log"),(.02,.66,.04,.62,.44,NAVY,"wave"),(.68,.67,.04,.56,.45,TILE,"cam"),
                 (-.55,1.23,.04,.74,.42,TILE,"map"),(.28,1.22,.04,.58,.4,CREAM,"bars"),(.8,1.17,.04,.34,.3,RUST,"log"),
                 (-.62,1.73,.04,.46,.34,NAVY,"wave")):
        crt(r,0+args[0],args[1],args[2],*args[3:])
    # Dół: zasilacze, bobina i kłąb kabli.
    for x,w,m in ((-.7,.5,ALLOY),(-.1,.5,NAVY)):
        box(r,"psu",x,.17,-.12,w,.28,.34,m,.015)
        gauge(r,x-.1,.2,.05,.4,.16)
        for i in range(3): knob(r,x+.08+.05*i,.2,.058,i,.012)
    drum(r,"spool",.62,-.1,.02,.05,.2,WOOD,20); drum(r,"wound",.62,-.1,.05,.26,.13,INK,20); drum(r,"spool",.62,-.1,.26,.29,.2,WOOD,20)
    for i,(a,b) in enumerate(((-.8,.45),(-.35,1.05),(.1,.45),(.5,1.05),(.85,.5),(-.6,1.6))):
        wire(r,[(a,b,-.36),(a+.04,b-.2,-.4),(a+.15*(-1)**i,b*.4,-.38),(.55-.1*i,.04,-.3)],.011,(INK,RUBBER,BRASS)[i%3],5)
    # Na górze: antena, kubek, kartki na taśmie i maskotka.
    for s in SIDES: rod(r,"ear",(.25,1.56,-.12),(.25+s*.3,1.96,-.16),.006,STEEL,5)
    drum(r,"base",.25,-.12,1.55,1.6,.06,INK,14)
    drum(r,"mug",.62,-.02,1.55,1.64,.036,CREAM,14)
    form(r,"toy",.86,-.05,[(1.55,.05,.045,0),(1.6,.055,.05,0),(1.66,.035,.035,0),(1.7,.045,.042,0),(1.75,.02,.02,0)],FABRIC,12)
    for x,y,w,a in ((-.98,.86,.1,4),(.99,1.42,.09,-6),(.05,.9,.08,3)):
        chunk(r,"note",(x,y,.075),(w,w*1.2,.004),(0,0,a),PAPER)


@model((.3,.7,.8),1800)
def cable_ramp(r):
    # Najazd kablowy: guma z trzema kanałami, żółte klapy na zawiasach, przeciskające się przewody.
    prism(r,"body",[(-.29,0),(.29,0),(.17,.055),(-.17,.055)],"x",-.45,.45,INK)
    for i in range(3):
        x = -.3+i*.3
        slab(r,"flap",x,.052,0,.285,.014,.3,.01,AMBER if False else BRASS)
        for k in range(4): box(r,"tread",x-.1+k*.066,.069,0,.022,.006,.24,INK)
        for s in SIDES: rod(r,"hinge",(x-.06,.058,s*.155),(x+.06,.058,s*.155),.009,STEEL,8)
    for s in SIDES:
        for k in range(7): chunk(r,"rib",(-.39+k*.13,.03,s*.235),(.02,.008,.13),(s*24,0,0),RUBBER)
        for z,m in ((-.08,INK),(0,RUBBER),(.08,BRASS)):
            wire(r,[(s*.44,.028,z),(s*.6,.02,z*1.3),(s*.78,.014,z*2.1+.02)],.014,m,6)


@model((.5,.35,1),5200)
def lookout(r):
    # Posterunek na dachu wagonu: worki, luneta na trójnogu, termos, koc, płachta na dwóch tyczkach i lampa.
    rng = random.Random(3)
    def bag(x,y,z,yaw,m=CREAM):
        c,s = cos(yaw),sin(yaw)
        rows = []
        for q,k in ((-.5,.25),(-.42,.8),(-.2,1),(.2,1),(.42,.8),(.5,.25)):
            rows.append([(x+q*.52*c-t*.13*k*s,y+.075+u*.075*k,z+q*.52*s+t*.13*k*c) for t,u in ((-1,0),(-.6,.8),(.6,.8),(1,0),(.6,-.8),(-.6,-.8))])
        from hideout_tech import loft
        loft(r,"bag",rows,m)
    for j in range(3):
        for i in range(4-j%2):
            bag(-.78+i*.52+(j%2)*.26,j*.14,.42+rng.uniform(-.02,.02),rng.uniform(-.08,.08),(CREAM,WOOD,CREAM)[rng.randrange(3)])
    for j in range(2): bag(-1.02,j*.14,.08+j*.05,1.45); bag(1.02,j*.14,.08+j*.05,1.7)
    for a in (0,tau/3,2*tau/3): rod(r,"leg",(0,.72,.12),(.24*cos(a+.5),.02,.12+.24*sin(a+.5)),.012,ALLOY,6)
    rod(r,"scope",(0,.76,-.1),(0,.83,.34),.035,INK,14); rod(r,"lens",(0,.83,.34),(0,.838,.39),.048,BRASS,14); rod(r,"eye",(0,.76,-.1),(0,.752,-.15),.024,RUBBER,12)
    slab(r,"mat",0,.0,-.3,1.5,.03,.66,.05,TILE); pillow(r,-.52,.03,-.32,.4,.4,FABRIC)
    blanket(r,"throw",[[(.1,.06,-.58),(.7,.05,-.55)],[(.12,.09,-.4),(.72,.07,-.38)],[(.16,.05,-.18),(.68,.05,-.1)]],RUST,.02)
    drum(r,"flask",.36,.06,0,.24,.045,TILE,14); drum(r,"cap",.36,.06,.24,.3,.034,STEEL,14); drum(r,"cup",.5,.12,0,.06,.034,CREAM,12)
    for s in SIDES:
        rod(r,"pole",(s*.98,0,-.62),(s*.96,1.62,-.6),.018,WOOD,8)
        wire(r,[(s*.96,1.6,-.6),(s*1.02,.9,-.05),(s*1.02,.3,.3)],.006,CREAM,4)
    rows = []
    for i in range(9):
        t = i/8; x = -.98+1.96*t; d = .16*4*t*(1-t)
        rows.append([(x,1.6-d,-.62),(x,1.66-d*1.4,-.3),(x,1.46-d*1.2,.04)])
    blanket(r,"tarp",rows,NAVY,.012)
    for x in (-.5,.1,.55): box(r,"patch",x,1.47,-.3,.16,.006,.14,FABRIC)
    wire(r,[(.3,1.44,-.3),(.3,1.3,-.3)],.006,INK,4); drum(r,"hood",.3,-.3,1.22,1.3,.07,ALLOY,14); form(r,"bulb",.3,-.3,[(1.14,.02,.02,0),(1.17,.038,.038,0),(1.21,.03,.03,0)],AMBER,12)


@model((.4,.45,1),4200)
def hammock(r):
    # Hamak z siatki cargo między dwoma stojakami z rur, z kocem, książką i radyjkiem.
    for s in SIDES:
        for z in SIDES: rod(r,"leg",(s*1.38,0,z*.36),(s*1.22,1.12,0),.028,RUST,8)
        rod(r,"brace",(s*1.36,.12,-.33),(s*1.36,.12,.33),.018,RUST,8); drum(r,"cap",s*1.22,0,1.1,1.16,.045,STEEL,12)
    rod(r,"spine",(-1.36,.06,0),(1.36,.06,0),.026,ALLOY,8)
    rows = []
    for i in range(13):
        t = i/12; x = -1.02+2.04*t; y = .98-.62*4*t*(1-t)*.82; w = .1+.3*(4*t*(1-t))**.5
        rows.append([(x,y+.12,-w),(x,y+.02,-w*.5),(x,y,0),(x,y+.02,w*.5),(x,y+.12,w)])
    blanket(r,"net",rows,TILE,.014)
    for i in range(12):
        for z in SIDES:
            a,b = rows[i],rows[i+1]; k = 0 if z<0 else 4
            rod(r,"hem",a[k],b[k],.012,BRASS,5)
    for s,row in ((-1,rows[0]),(1,rows[-1])):
        for p in row: wire(r,[(s*1.22,1.12,0),p],.007,CREAM,4)
    pillow(r,-.6,.56,0,.36,.34,FABRIC)
    blanket(r,"throw",[[(x,.985-.62*4*((x+1.02)/2.04)*(1-(x+1.02)/2.04)*.82+dy,z) for z,dy in ((-.36,.14),(-.18,.06),(0,.045),(.18,.06),(.36,.14),(.43,-.1),(.45,-.28))] for x in (0,.2,.4,.6)],RUST,.02)
    box(r,"book",-.95,.02,.42,.2,.03,.14,NAVY); chunk(r,"book",(-.94,.05,.43),(.19,.03,.13),(0,14,0),RUST)
    box(r,"radio",.75,.09,.42,.26,.16,.08,CREAM,.02); disc(r,.69,.09,.46,.05,.008,INK,14); knob(r,.82,.12,.462,.6,.014); rod(r,"aerial",(.86,.17,.42),(1.0,.46,.4),.004,STEEL,4)


@model((.45,.4,1),4600)
def water_catch(r):
    # Łapacz wody: płachta na stelażu zbiera krople, wąż prowadzi do beczek z filtrem i kranikiem.
    for x in (-.95,.35):
        for z in SIDES: rod(r,"post",(x,0,z*.6),(x,1.72,z*.6),.022,ALLOY,8)
    for z in SIDES: rod(r,"bar",(-.95,1.72,z*.6),(.35,1.72,z*.6),.018,ALLOY,8)
    for x in (-.95,.35): rod(r,"bar",(x,1.72,-.6),(x,1.72,.6),.018,ALLOY,8)
    rows = []
    for i in range(9):
        u = -1+i/4; rows.append([(-.3+u*.65,1.72-.42*(1-u*u)*(1-v*v),v*.6) for v in (-1,-.6,-.25,0,.25,.6,1)])
    blanket(r,"funnel",rows,BLUE if False else TILE,.012)
    for i in range(6): box(r,"clip",-.85+i*.22,1.735,.6,.05,.04,.05,BRASS)
    drum(r,"drain",-.3,0,1.2,1.3,.05,STEEL,12)
    wire(r,[(-.3,1.2,0),(-.28,1.0,0),(.0,.95,.02),(.5,1.18,0),(.78,1.16,0),(.8,1.02,0)],.026,INK,8)
    for x,h,m in ((.8,.92,NAVY),(-.55,.7,RUST)):
        form(r,"barrel",x,0 if x>0 else .02,[(0,.27,.27,0),(.04,.285,.285,0),(h*.33,.285,.285,0),(h*.35,.3,.3,0),(h*.38,.285,.285,0),(h*.66,.285,.285,0),(h*.68,.3,.3,0),(h*.71,.285,.285,0),(h-.04,.285,.285,0),(h,.27,.27,0)],m,22)
        drum(r,"lid",x,0 if x>0 else .02,h,h+.03,.24,DARK,20)
    drum(r,"filter",.8,0,.95,1.05,.09,CREAM,16)
    rod(r,"tap",(.8,.2,.27),(.8,.2,.4),.018,BRASS,8); rod(r,"spout",(.8,.21,.39),(.8,.13,.41),.014,BRASS,8); box(r,"lever",.8,.235,.35,.1,.014,.02,RUST)
    drum(r,"bucket",.8,.52,0,.04,.12,STEEL,16); form(r,"pail",.8,.52,[(.0,.11,.11,0),(.2,.145,.145,0),(.215,.15,.15,0)],STEEL,18); drum(r,"water",.8,.52,.17,.218,.135,NAVY,18)
    panel(r,"board",-.3,.98,.62,.44,.28,.02,.02,INK)
    for i in range(3): box(r,"chalk",-.34+.03*i,1.06-.07*i,.634,.26-.05*i,.018,.004,PAPER)
    for i in range(4): box(r,"tally",-.16+i*.018,.9,.634,.006,.05,.004,PAPER)


@model((.5,.3,1),3600)
def sandbags(r):
    # Osłona strzelnicy: mur z worków, belka oporowa z numerem toru, rozsypane łuski i wiadro.
    from hideout_tech import loft
    rng = random.Random(9)
    for j in range(4):
        for i in range(5-j%2):
            x,y,z,yaw = -1.04+i*.52+(j%2)*.26,j*.145,rng.uniform(-.03,.03),rng.uniform(-.07,.07)
            c,s = cos(yaw),sin(yaw); rows=[]
            for q,k in ((-.5,.25),(-.43,.8),(-.2,1),(.2,1),(.43,.8),(.5,.25)):
                sagy = .008*rng.uniform(-1,1)
                rows.append([(x+q*.53*c-t*.17*k*s,y+.078+u*.08*k+sagy,z+q*.53*s+t*.17*k*c) for t,u in ((-1,0),(-.62,.82),(.62,.82),(1,0),(.62,-.82),(-.62,-.82))])
            loft(r,"bag",rows,rng.choice((CREAM,CREAM,WOOD)))
            box(r,"seam",x,y+.082,z+.174,.36,.008,.006,RUST)
    box(r,"rest",0,.63,0,2.1,.07,.3,WOOD,.015); box(r,"felt",0,.669,0,1.5,.01,.26,TILE)
    for s in SIDES: box(r,"strap",s*.86,.63,0,.06,.078,.31,INK)
    panel(r,"plate",0,.44,.19,.3,.2,.014,.02,NAVY); spark(r,0,.36,.199,.16,AMBER)
    for i in range(34):
        a,d = rng.uniform(0,tau),rng.uniform(0,.24)
        x,z,q = rng.uniform(-1,1),.32+d,rng.uniform(0,pi)
        rod(r,"brass",(x,.008,z),(x+.034*cos(q),.008,z+.034*sin(q)),.007,BRASS,6)
    form(r,"pail",1.0,.42,[(0,.1,.1,0),(.2,.13,.13,0),(.21,.135,.135,0)],RUST,16); drum(r,"cases",1.0,.42,.15,.19,.118,BRASS,16)


@model((.4,.2,1),4200)
def bookcase(r):
    # Biblioteka antresoli: skrzynki po owocach, książki w dwóch rzędach, globus, lampka i karta wypożyczeń.
    rng = random.Random(21)
    for i in range(3):
        for j in range(3):
            x,y = -.62+i*.62,.2+j*.4
            for s in SIDES: box(r,"side",x+s*.295,y,0,.02,.38,.32,WOOD); box(r,"slat",x,y+s*.185,0,.61,.018,.32,WOOD)
            box(r,"back",x,y,-.155,.6,.37,.014,DARK)
            if (i,j)==(1,2): continue
            u = x-.27
            while u<x+.2:
                w,h = rng.uniform(.022,.055),rng.uniform(.2,.31); m = rng.choice((NAVY,RUST,CREAM,TILE,FABRIC,BRASS,INK))
                box(r,"book",u+w/2,y-.176+h/2,.01+rng.uniform(-.02,.03),w*.94,h,.2,m)
                if w>.035: box(r,"title",u+w/2,y-.176+h*.68,.128,w*.5,h*.26,.004,PAPER)
                u += w+.002
                if rng.random()<.1: u += .06
    drum(r,"foot",0,.02,.82,.85,.09,INK,16); rod(r,"axis",(0,.85,.02),(0,.9,.02),.012,BRASS,6)
    form(r,"globe",0,.02,[(.89,.02,.02,0),(.92,.075,.075,0),(.98,.105,.105,0),(1.04,.075,.075,0),(1.07,.02,.02,0)],TILE,18); wire(r,[(.0,.88,.02),(.11,.92,.02),(.12,1.0,.02),(.05,1.08,.02),(0,1.08,.02)],.007,BRASS,6)
    drum(r,"foot",-.68,0,1.2,1.22,.08,INK,16); wire(r,[(-.68,1.22,0),(-.68,1.46,0),(-.6,1.54,.04),(-.5,1.52,.08)],.009,BRASS,6); form(r,"shade",-.48,.09,[(1.42,.085,.085,0),(1.5,.05,.05,0),(1.53,.02,.02,0)],TILE,16); drum(r,"bulb",-.48,.09,1.41,1.43,.05,AMBER,14)
    for i,(m,h) in enumerate(((RUST,.035),(NAVY,.03),(CREAM,.045),(TILE,.03))): chunk(r,"stack",(.45,1.205+sum((.035,.03,.045,.03)[:i])+h/2,0),(.26,h,.19),(0,(-8,5,12,-4)[i],0),m)
    chunk(r,"card",(.66,1.2,.17),(.16,.2,.006),(0,0,-5),PAPER)
    for i in range(4): box(r,"line",.655,1.25-i*.035,.176,.1,.006,.003,INK)


@model((.35,.45,1),9500)
def hacker_desk(r):
    # Stanowisko Bajta: blat z drzwi, pięć ekranów z różną treścią, klawiatura bez kilku klawiszy, lutownica, kubki po zupie.
    slab(r,"top",0,.72,0,2.36,.045,.86,.02,WOOD)
    box(r,"edge",0,.735,.425,2.36,.05,.014,ALLOY)
    box(r,"hinge",-1.12,.768,.2,.1,.006,.05,BRASS); disc(r,1.02,.766,.3,.03,.004,BRASS,12)
    for s in SIDES:
        for z in SIDES: beam(r,"leg",(s*1.1,0,z*.36),(s*1.06,.72,z*.34),.05,.05,ALLOY)
        rod(r,"stay",(s*1.09,.2,-.35),(s*1.09,.2,.35),.014,ALLOY,6)
    rod(r,"stay",(-1.09,.2,-.35),(1.09,.2,-.35),.014,ALLOY,6)
    for x in (-.62,0,.62): box(r,"riser",x,.8,-.2,.5,.07,.26,DARK,.01)
    crt(r,-.68,1.06,-.04,.6,.44,CREAM,"log"); crt(r,0,1.05,-.02,.62,.44,NAVY,"map"); crt(r,.68,1.05,-.04,.58,.42,TILE,"wave")
    crt(r,-.34,1.46,-.1,.5,.36,TILE,"bars"); crt(r,.36,1.45,-.1,.44,.34,CREAM,"cam")
    for s in SIDES: rod(r,"ear",(.36,1.62,-.22),(.36+s*.2,1.88,-.26),.005,STEEL,5)
    # Klawiatura z ubytkami, mysz, notes i kartki.
    slab(r,"board",-.02,.767,.26,.5,.022,.17,.01,CREAM)
    rng = random.Random(5)
    for j in range(4):
        for i in range(12):
            if (i,j) in ((3,1),(9,2)): continue
            box(r,"key",-.235+i*.039,.795,.2+j*.038,.032,.012,.031,(INK,INK,INK,ALLOY)[rng.randrange(4)] if (i,j)!=(11,0) else AMBER)
    form(r,"mouse",.34,.28,[(.767,.03,.045,0),(.785,.032,.048,0),(.8,.018,.03,0)],CREAM,12); wire(r,[(.34,.79,.23),(.36,.775,.1),(.3,.775,.02)],.004,INK,4)
    box(r,"pad",.62,.773,.28,.17,.012,.22,NAVY); chunk(r,"sheet",(.62,.782,.28),(.15,.004,.2),(0,6,0),PAPER)
    for i in range(4): box(r,"line",.61,.786,.23+i*.032,.09,.003,.005,INK)
    # Lutownica w stojaku, płytka, cewka cyny.
    drum(r,"base",-.9,.27,.767,.78,.05,INK,14); rod(r,"iron",(-.9,.79,.27),(-.98,.95,.2),.011,BLUE,8); rod(r,"tip",(-.9,.79,.27),(-.892,.774,.277),.005,STEEL,6)
    box(r,"pcb",-.66,.772,.29,.16,.008,.12,TILE)
    for i in range(5): box(r,"chip",-.71+i*.025,.781,.27+(i%2)*.035,.016,.01,.022,INK)
    drum(r,"tin",-.5,.34,.767,.8,.022,STEEL,12)
    # Miski i kubki.
    for i in range(3): form(r,"bowl",.93,.2,[(.767+i*.03,.045,.045,0),(.8+i*.03,.085,.085,0),(.81+i*.03,.088,.088,0)],(CREAM,TILE,CREAM)[i],16)
    rod(r,"stick",(.87,.875,.2),(1.02,.895,.14),.004,WOOD,4); rod(r,"stick",(.88,.875,.22),(1.03,.895,.17),.004,WOOD,4)
    form(r,"mug",.86,.36,[(.767,.034,.034,0),(.86,.038,.038,0)],NAVY,14); drum(r,"tea",.86,.36,.84,.862,.032,RUST,14)
    # Pod blatem: jednostka z wiatrakiem, zasilacz, kable i koc na nogi.
    box(r,"tower",-.8,.27,-.05,.24,.5,.5,NAVY,.015); fan(r,-.8,.34,.21,.085); disc(r,-.72,.12,.202,.012,.006,GREEN,8)
    box(r,"tower",.8,.2,-.08,.34,.36,.42,ALLOY,.015); gauge(r,.72,.26,.14,.12,.12); knob(r,.88,.26,.14,.8,.018)
    for i,(a,b2) in enumerate(((-.7,-.8),(0,-.72),(.7,.8),(-.34,.7),(.36,.74))):
        wire(r,[(a,.8,-.3),(a*.9,.6,-.4),(b2,.4,-.38),(b2,.3,-.3)],.01,(INK,RUBBER,BRASS)[i%3],5)
    for x,y,a in ((-1.02,1.0,5),(1.02,1.1,-7)): rod(r,"clip",(x,.767,-.3),(x,y,-.3),.006,STEEL,5); chunk(r,"note",(x,y+.04,-.295),(.13,.16,.004),(0,0,a),PAPER)


if __name__=="__main__":
    H.main()
