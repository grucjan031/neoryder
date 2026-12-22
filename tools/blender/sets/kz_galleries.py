"""Galerie Kuźni i miejsce Kuriera przy bramie. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_galleries.py -- [--only kz_parts_cabin]
"""
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_school import text, chalk
from metro_kamienna import chunk, WHITE
from hideout_tech import (
    REPO, box, slab, prism, rod, beam, drum, disc, wire, strip, spark, blanket, loft, form,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_galleries"
model = H.model


def circle(x, y, z, rad, n=16, a0=0, a1=tau):
    return [(x+rad*cos(a0+(a1-a0)*i/n),y+rad*sin(a0+(a1-a0)*i/n),z) for i in range(n+1)]


def cog(r, x, y, z, rad, teeth, mat, d=.03):
    pts = []
    for i in range(teeth):
        a = tau*i/teeth
        for k,q in ((-.3,.82),(-.18,1),(.18,1),(.3,.82)): pts.append((x+rad*q*cos(a+k*tau/teeth),y+rad*q*sin(a+k*tau/teeth)))
    prism(r,"cog",pts,"z",z,z+d,mat)


@model((.3,.12,1),9000)
def parts_cabin(r):
    # Kantorek Miry na galerii: blacha z wagonu, ciepłe okno i sylwetki wszystkiego, czego nie oddała.
    for x in (-1.85,-.6,.6,1.85): box(r,"skid",x,.05,0,.12,.1,1.5,WOOD,.01)
    box(r,"floor",0,.13,0,4.0,.06,1.6,DARK,.008)
    box(r,"back",0,1.17,-.76,3.96,2.04,.05,TILE)
    for s in SIDES:
        box(r,"side",s*1.965,1.17,0,.05,2.04,1.52,TILE)
        for i in range(7): box(r,"rib",s*1.995,1.17,-.6+i*.2,.03,1.96,.06,NAVY)
    # Front: blacha do pasa, nad nią trzy szyby i drzwi z prawej.
    box(r,"apron",-.55,.55,.74,2.84,.8,.05,TILE)
    for i in range(13): box(r,"rib",-1.87+i*.22,.55,.775,.07,.74,.028,NAVY)
    box(r,"band",-.55,.97,.77,2.9,.06,.08,RUST,.008)
    box(r,"lintel",0,2.1,.75,3.98,.18,.09,RUST,.01)
    for x in (-1.955,-1.0,-.05,.9,1.955): box(r,"post",x,1.17,.75,.075,1.98,.09,DARK,.008)
    box(r,"lit",-.53,1.51,.2,2.82,1.0,.02,AMBER)
    for x in (-1.48,-.53,.42):
        box(r,"mullion",x,1.51,.765,.03,1.0,.035,INK); box(r,"mullion",x,1.66,.765,.9,.028,.035,INK)
    # Sylwetki za szybą: zębatki, słoje, wentylator, żarówka pod kloszem i ramię robota.
    box(r,"shelf",-1.48,1.24,.42,.9,.025,.3,INK)
    for x,h,w in ((-1.82,.2,.06),(-1.66,.13,.05),(-1.52,.17,.065),(-1.35,.1,.05),(-1.18,.22,.045)):
        drum(r,"jar",x,.42,1.25,1.25+h,w,INK,10); drum(r,"lid",x,.42,1.26+h,1.285+h,w*1.08,BRASS,10)
    for x,y,rad,t in ((-1.72,1.78,.13,10),(-1.44,1.82,.09,8),(-1.18,1.76,.12,9)):
        cog(r,x,y,.45,rad,t,INK); rod(r,"string",(x,y+rad*.8,.46),(x,2.05,.46),.005,INK,4)
    rod(r,"cord",(-.53,2.05,.45),(-.53,1.88,.45),.008,INK,5); drum(r,"shade",-.53,.45,1.77,1.9,.15,DARK,14,.05); drum(r,"bulb",-.53,.45,1.72,1.78,.045,WHITE,10)
    beam(r,"arm",(-.82,1.0,.45),(-.86,1.36,.45),.075,.06,INK); beam(r,"arm",(-.86,1.36,.45),(-.6,1.52,.45),.06,.05,INK); beam(r,"arm",(-.6,1.52,.45),(-.44,1.36,.45),.04,.04,INK)
    disc(r,-.86,1.36,.42,.06,.08,DARK,12); disc(r,-.6,1.52,.42,.048,.08,DARK,12)
    for a in (-.05,.04): beam(r,"claw",(-.44,1.36,.45),(-.42+a,1.25,.45),.02,.03,INK)
    # Czajnik i kot-skarbonka na parapecie, zegar bez wskazówki minutowej.
    form(r,"kettle",.22,.5,[(1.0,.09,.09,0),(1.12,.1,.1,0),(1.19,.05,.05,0)],INK,12); wire(r,[(.13,1.17,.5),(.13,1.27,.5),(.31,1.27,.5),(.31,1.17,.5)],.009,INK,5); beam(r,"spout",(.31,1.08,.5),(.39,1.17,.5),.025,.025,INK)
    form(r,"cat",.62,.52,[(1.0,.07,.06,0),(1.1,.075,.06,0),(1.17,.045,.045,0),(1.24,.055,.05,0),(1.28,.03,.03,0)],INK,10)
    for s in SIDES: chunk(r,"ear",(.62+s*.035,1.29,.52),(.03,.045,.02),(0,0,s*-20),INK)
    disc(r,.42,1.84,.3,.13,.02,CREAM,20); wire(r,circle(.42,1.84,.325,.13,18),.012,INK,5); strip(r,.42,1.84,.33,.05,.05,.014,INK)
    # Drzwi uchylone z małym świetlikiem i kartką.
    box(r,"door",1.43,1.06,.745,.96,1.84,.045,RUST,.01)
    box(r,"pane",1.43,1.6,.76,.5,.42,.03,AMBER); box(r,"bar",1.43,1.6,.78,.025,.42,.02,INK); box(r,"bar",1.43,1.6,.78,.5,.025,.02,INK)
    for y in (.45,.95): box(r,"stay",1.43,y,.772,.84,.05,.02,DARK)
    rod(r,"handle",(1.06,1.0,.79),(1.06,1.18,.79),.014,BRASS,6)
    chunk(r,"note",(1.47,1.2,.785),(.3,.2,.006),(0,0,4),PAPER); text(r,"ZAPUKAJ.\nPOTEM ODEJDŹ.",1.345,1.215,.79,.034,INK)
    # Szyld z drzwi wagonu, na dachu komin, zwoje i zapasowe ramię zwisające z krawędzi.
    box(r,"sign",-.53,2.1,.805,1.5,.17,.02,CREAM,.006); text(r,"CZĘŚCI. MOJE.",-1.05,2.055,.818,.125,INK)
    for i in range(9): slab(r,"sheet",-1.8+i*.45,2.2+(i%2)*.012,0,.47,.035,1.66,.006,DARK)
    drum(r,"flue",1.5,-.35,2.22,2.72,.07,ALLOY,12); drum(r,"cowl",1.5,-.35,2.74,2.82,.13,RUST,12,.04)
    for x,z,rad in ((-1.55,-.2,.24),(-1.0,-.35,.19)):
        for k in range(4): wire(r,[(x+rad*cos(a*tau/14),2.27+k*.04,z+rad*sin(a*tau/14)) for a in range(15)],.021,(INK,NAVY,INK,TILE)[k],5)
    slab(r,"crate",-.2,2.22,-.2,.62,.3,.5,.02,NAVY); box(r,"strap",-.2,2.38,.055,.62,.05,.01,AMBER)
    beam(r,"spare",(.45,2.3,-.1),(.72,2.42,.6),.13,.11,ALLOY); disc(r,.72,2.42,.56,.09,.16,DARK,12)
    beam(r,"spare",(.72,2.4,.72),(.78,1.98,.9),.1,.09,ALLOY); disc(r,.78,1.98,.82,.07,.14,BRASS,12)
    for s in SIDES: beam(r,"finger",(.78+s*.03,1.95,.9),(.78+s*.09,1.8,.93),.03,.04,DARK)
    wire(r,[(1.9,2.2,.6),(1.93,1.8,.8),(1.93,1.0,.8),(1.96,.2,.75)],.018,INK,6)
    disc(r,1.93,1.45,.79,.05,.03,GREEN,10)


def drone(r, x, y, z, s, mat, lit=None):
    form(r,"hull",x,z,[(y,.1*s,.1*s,0),(y+.05*s,.2*s,.17*s,0),(y+.13*s,.21*s,.18*s,0),(y+.19*s,.1*s,.09*s,0)],mat,12)
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4):
        px,pz = x+.36*s*cos(a),z+.26*s*sin(a)
        beam(r,"boom",(x+.12*s*cos(a),y+.1*s,z+.1*s*sin(a)),(px,y+.12*s,pz),.035*s,.03*s,DARK)
        wire(r,[(px+.13*s*cos(t*tau/12),y+.12*s,pz+.13*s*sin(t*tau/12)) for t in range(13)],.013*s,INK,5)
        beam(r,"blade",(px-.11*s,y+.13*s,pz),(px+.11*s,y+.13*s,pz),.02*s,.008*s,ALLOY)
    disc(r,x,y+.09*s,z+.165*s,.055*s,.03*s,INK,12)
    if lit: disc(r,x,y+.09*s,z+.193*s,.028*s,.008*s,lit,10)


@model((-.3,.15,1),11000)
def drone_racks(r):
    # Regał na południowej galerii: drony po częściach, posegregowane według tego, co jeszcze mrugnie.
    for x in (-2.1,-.7,.7,2.1):
        for z in (-.55,.45): beam(r,"post",(x,0,z),(x,2.1,z),.055,.055,RUST)
        beam(r,"head",(x,2.08,-.55),(x,2.08,.45),.05,.05,RUST)
        for y in (.3,.9,1.5): rod(r,"rung",(x,y,-.55),(x,y,.45),.016,STEEL,6)
    for y in (.28,.95,1.55):
        for z in (-.55,.45): beam(r,"rail",(-2.12,y,z),(2.12,y,z),.05,.04,ALLOY)
        for i in range(3): box(r,"deck",-1.4+i*1.4,y+.03,-.05,1.36,.022,1.0,DARK)
    beam(r,"brace",(-2.1,.3,-.57),(-.7,1.55,-.57),.03,.015,STEEL); beam(r,"brace",(.7,1.55,-.57),(2.1,.3,-.57),.03,.015,STEEL)
    drone(r,-1.45,1.6,-.02,1.15,TILE,BLUE); drone(r,.05,1.6,.0,1.0,CREAM,None); drone(r,1.4,1.6,-.05,1.2,NAVY,AMBER)
    drone(r,-1.5,1.0,.05,.95,ALLOY,None)
    # Skrzynki z przegródkami: oczy, śmigła, nóżki.
    rng = random.Random(5)
    for i,(x,m) in enumerate(((-.42,NAVY),(.0,TILE),(.42,RUST))):
        slab(r,"bin",x,.99,.12,.38,.24,.5,.012,m); box(r,"void",x,1.225,.12,.32,.006,.44,INK); box(r,"tag",x,1.1,.374,.2,.07,.006,PAPER)
        for k in range(6): chunk(r,"bit",(x+rng.uniform(-.12,.12),1.25,.12+rng.uniform(-.17,.17)),(.09,.05,.04),(rng.uniform(0,60),rng.uniform(0,180),20),(STEEL,BRASS,ALLOY)[k%3])
    text(r,"OCZY",-.505,1.082,.379,.05,INK); text(r,"NOGI",-.085,1.082,.379,.05,INK); text(r,"NIE WIEM",.33,1.085,.379,.035,INK)
    # Głowy androidów w rzędzie; jedna z czapką.
    for i,x in enumerate((1.0,1.38,1.76)):
        form(r,"head",x,.0,[(.99,.06,.07,0),(1.06,.085,.1,0),(1.2,.1,.115,0),(1.29,.075,.09,0),(1.33,.03,.04,0)],(CREAM,ALLOY,TILE)[i],12)
        box(r,"visor",x,1.17,.1,.15,.05,.03,INK,.006)
        if i==1: box(r,"gleam",x+.03,1.17,.118,.05,.018,.004,BLUE)
    form(r,"hat",1.76,.0,[(1.27,.115,.13,0),(1.34,.11,.12,0),(1.39,.05,.06,0)],WOOD,12); drum(r,"bobble",1.76,0,1.39,1.45,.035,AMBER,10)
    # Dół: akumulatory, silnik, zwoje i skrzynia.
    for i in range(4):
        slab(r,"cell",-1.85+i*.3,.33,.05,.25,.34,.42,.014,(DARK,NAVY)[i%2]); box(r,"face",-1.85+i*.3,.52,.265,.17,.09,.006,CREAM)
        for s in SIDES: drum(r,"pole",-1.85+i*.3+s*.06,.05,.67,.71,.018,BRASS,8)
        disc(r,-1.85+i*.3,.41,.262,.014,.006,GREEN if i!=2 else DARK,8)
    rod(r,"motor",(-.35,.55,-.1),(.32,.55,-.1),.2,ALLOY,16); rod(r,"collar",(-.2,.55,-.1),(-.08,.55,-.1),.225,RUST,16); rod(r,"shaft",(.3,.55,-.1),(.5,.55,-.1),.04,STEEL,8)
    slab(r,"chest",1.4,.32,0,1.05,.42,.7,.03,WOOD)
    for x in (1.05,1.75): box(r,"band",x,.53,.35,.06,.42,.012,STEEL)
    chunk(r,"arm",(1.55,.8,.1),(.5,.09,.1),(0,20,8),ALLOY); disc(r,1.32,.77,.07,.07,.1,DARK,12)
    # Wielki korpus na łańcuchu przy krawędzi.
    for i in range(5): wire(r,[(2.42+(.02*cos(t*tau/6) if i%2 else 0),2.02-i*.1+.055*sin(t*tau/6),.1+(0 if i%2 else .02*cos(t*tau/6))) for t in range(7)],.007,STEEL,4)
    beam(r,"jib",(2.1,2.08,.1),(2.5,2.08,.1),.05,.05,RUST)
    form(r,"torso",2.42,.1,[(.85,.09,.08,0),(1.0,.16,.12,0),(1.3,.22,.15,0),(1.48,.17,.12,0),(1.55,.06,.05,0)],TILE,14)
    disc(r,2.42,1.3,.24,.07,.03,DARK,14); disc(r,2.42,1.3,.27,.045,.008,VIOLET,12)
    wire(r,[(2.36,.88,.1),(2.33,.7,.12),(2.38,.55,.1)],.014,INK,5); wire(r,[(2.47,.88,.12),(2.5,.66,.1)],.012,BRASS,5)


@model((.35,.2,1),6000)
def scooter_stand(r):
    # Skuter kurierski na stojaku: bez silnika, za to z nową lampą. Gotowy „w piątek”.
    for s in SIDES:
        beam(r,"stand",(-.35+s*.0,.0,s*.28),(-.1,.5,s*.09),.05,.04,RUST); beam(r,"stand",(.25,.0,s*.28),(0,.5,s*.09),.05,.04,RUST)
    beam(r,"cradle",(-.3,.5,0),(.25,.5,0),.1,.2,DARK)
    for x,rad in ((-.72,.27),(.78,.27)):
        y = .52
        wire(r,circle(x,y,0,rad,22),.055,RUBBER,8); wire(r,circle(x,y,0,rad-.06,18),.018,ALLOY,5)
        rod(r,"hub",(x,y,-.07),(x,y,.07),.055,STEEL,12)
        for i in range(5):
            a = tau*i/5+.3; beam(r,"spoke",(x,y,0),(x+(rad-.05)*cos(a),y+(rad-.05)*sin(a),0),.035,.03,ALLOY)
    # Rama, podłoga, siedzisko z łatą, kierownica z koszem na listy.
    beam(r,"frame",(-.7,.55,0),(-.35,.72,0),.09,.08,DARK); beam(r,"tray",(-.32,.56,0),(.42,.56,0),.06,.3,NAVY)
    loft(r,"leg",[[(.42+u*.05,.55+t*.62,z) for u,z in ((-1,-.17),(-1,.17),(1,.13),(1,-.13))] for t in (0,.5,1)],NAVY)
    beam(r,"fork",(.78,.52,0),(.5,1.22,0),.06,.07,STEEL)
    rod(r,"bar",(.47,1.26,-.32),(.47,1.26,.32),.018,ALLOY,8)
    for s in SIDES:
        rod(r,"grip",(.47,1.26,s*.22),(.47,1.26,s*.34),.026,RUBBER,8); rod(r,"mirror",(.47,1.26,s*.26),(.44,1.46,s*.33),.007,STEEL,5)
        rod(r,"glass",(.43,1.48,s*.33),(.445,1.48,s*.33),.05,ALLOY,12)
    rod(r,"lamp",(.55,1.12,0),(.63,1.1,0),.085,DARK,14); rod(r,"beam",(.63,1.1,0),(.645,1.097,0),.07,WHITE,14)
    loft(r,"cowl",[[(x,y,z*w) for x,y,z in ((-.78,.78,-1),(-.78,.78,1),(-.3,.7,1),(-.3,.7,-1))] if k==0 else [(x,y,z*w) for x,y,z in ((-.82,.98,-1),(-.82,.98,1),(-.28,.92,1),(-.28,.92,-1))] for k,w in ((0,.15),(1,.17))],NAVY)
    blanket(r,"seat",[[(-.84+u*.3,1.0+.05*(1-(2*u/2-1)**2)-.02*abs(v)**3,v*.16) for v in (-1,-.6,0,.6,1)] for u in (0,.4,1,1.6,2)],FABRIC,.05)
    chunk(r,"patch",(-.5,1.055,.03),(.18,.006,.1),(0,15,0),CREAM)
    for y in (1.02,1.2):
        wire(r,[(.62,y,-.2),(.92,y,-.2),(.92,y,.2),(.62,y,.2),(.62,y,-.2)],.009,STEEL,5)
    for x,z in ((.62,-.2),(.72,.2),(.82,.2),(.92,.2),(.92,0),(.92,-.2),(.62,.2)): rod(r,"rib",(x,1.02,z),(x,1.2,z),.006,STEEL,4)
    for i in range(3): chunk(r,"letter",(.74+i*.05,1.16,-.03+.04*i),(.012,.2,.24),(6*i-5,8,12-9*i),(PAPER,CREAM,PAPER)[i])
    # Wyrwa po silniku, kable zawiązane w kokardę, metka.
    box(r,"bay",-.55,.68,.155,.3,.16,.02,INK)
    wire(r,[(-.6,.68,.17),(-.62,.55,.2),(-.5,.5,.21),(-.45,.6,.2),(-.55,.62,.2),(-.4,.5,.2)],.011,BRASS,5)
    chunk(r,"tag",(-.33,.8,.19),(.14,.08,.005),(0,0,-8),PAPER); text(r,"W PIĄTEK",-.39,.79,.195,.026,INK,-8)
    spark(r,.0,.6,.152,.16,AMBER)
    slab(r,"toolbox",.1,0,.42,.42,.2,.24,.015,TILE); wire(r,[(-.02,.2,.42),(-.02,.27,.42),(.22,.27,.42),(.22,.2,.42)],.01,STEEL,5)


@model((.25,.15,1),6500)
def gallery_stores(r):
    # Zapasy na galerii: szpule, plandeki, drabina i dywan, którego nikt nie wniósł na antresolę.
    for x,rad,w,m in ((-1.35,.55,.5,NAVY),(-.55,.38,.42,AMBER)):
        for z in (-w/2,w/2): rod(r,"flange",(x,rad,z-.025),(x,rad,z+.025),rad,WOOD,22); disc(r,x,rad,z+.026,rad*.2,.006,INK,12)
        rod(r,"core",(x,rad,-w/2),(x,rad,w/2),rad*.74,INK if m==AMBER else m,20)
        for k in range(5): wire(r,[(px,py,-w/2+.06+k*(w-.12)/4) for px,py,_ in circle(x,rad,0,rad*.76,20)],.022,RUST if m==AMBER else INK,5)
        for i in range(6):
            a = tau*i/6; disc(r,x+rad*.6*cos(a),rad+rad*.6*sin(a),w/2+.026,.018,.01,STEEL,6)
    chalk(r,[(-1.6,.8),(-1.35,.92),(-1.1,.8)],.283); text(r,"402",-1.5,.6,.283,.16,PAPER)
    for i,(x,y,m) in enumerate(((.12,.12,TILE),(.4,.12,FABRIC),(.26,.35,CREAM),(.68,.12,NAVY))):
        rod(r,"roll",(x,y,-.6),(x,y,.55),.125,m,14); wire(r,[(x+.09*cos(t*.9)*(1-t/14),y+.09*sin(t*.9)*(1-t/14),.553) for t in range(12)],.008,INK,4)
        for z in (-.3,.25): wire(r,circle(x,y,z,.128,14),.01,WOOD,4)
    slab(r,"crate",1.35,0,-.05,.8,.5,.7,.02,TILE); slab(r,"crate",1.28,.5,-.1,.6,.36,.5,.02,RUST)
    for y in (.14,.36): box(r,"groove",1.35,y,.302,.7,.02,.006,INK)
    spark(r,1.35,.17,.306,.2,AMBER)
    for x in (1.02,1.54): box(r,"strap",x,.68,.152,.04,.36,.008,CREAM)
    # Lampion i stołek na wierzchu, drabina oparta o ścianę.
    drum(r,"can",1.42,-.05,.86,1.06,.07,ALLOY,12); drum(r,"wick",1.42,-.05,.93,1.0,.074,AMBER,12)
    for s in SIDES: beam(r,"stile",(2.0+s*.18,0,-.05),(2.0+s*.18,2.05,-.62),.045,.03,WOOD)
    for i in range(7): t=(i+.7)/7.4; rod(r,"rung",(1.82,2.05*t,-.05-.57*t),(2.18,2.05*t,-.05-.57*t),.016,WOOD,6)
    wire(r,[(1.86,1.6,-.42),(1.8,1.2,-.25),(1.9,.95,-.2),(2.1,1.0,-.2),(2.16,1.4,-.36)],.02,INK,6)


@model((.25,.12,1),9000)
def kurier_nook(r):
    # Miejsce Kuriera przy bramie: ławka, wieszak z drzwi wagonu i półka, która zaczyna pusta.
    box(r,"board",0,1.62,.03,2.1,.3,.05,WOOD,.01); box(r,"stripe",0,1.5,.058,2.1,.03,.008,AMBER)
    for x in (-.92,.92):
        for y in (1.54,1.7): disc(r,x,y,.055,.013,.01,BRASS,6)
    chunk(r,"tape",(.44,1.68,.058),(.62,.1,.005),(0,0,-1.5),CREAM); text(r,"KURIER",.22,1.65,.063,.085,INK,1.5)
    for x in (-.82,-.5,-.18):
        wire(r,[(x,1.6,.055),(x,1.57,.13),(x,1.61,.165),(x,1.65,.16)],.011,STEEL,6)
    # Płaszcz przeciwdeszczowy z odblaskiem, wilgotny u dołu, i torba na listy.
    rows = []
    for y,w,d in ((1.6,.05,.05),(1.55,.17,.075),(1.4,.2,.09),(1.1,.21,.095),(.8,.235,.1),(.62,.25,.105)):
        rows.append([(-.82+w*cos(a)+.012*sin(5*a+y*9),y,.115+d*sin(a)+.01*cos(7*a)) for a in (tau*k/16 for k in range(16))])
    loft(r,"coat",rows,NAVY); loft(r,"hem",[[(x*1.004-.82*-.004,y,z+.003) for x,_,z in rows[-2]] if y>.72 else [(x,y,z) for x,_,z in rows[-1]] for y in (.74,.7)],CREAM)
    form(r,"hood",-.82,.13,[(1.52,.1,.07,0),(1.62,.12,.085,0),(1.7,.08,.06,0)],NAVY,12)
    wire(r,[(-.82,1.5,.21),(-.825,1.1,.215),(-.81,.65,.222)],.006,BRASS,4)
    for y in (1.35,1.15,.95): disc(r,-.82,y,.212,.012,.008,BRASS,8)
    wire(r,[(-.5,1.62,.15),(-.62,1.2,.14),(-.62,1.0,.14)],.014,WOOD,5); wire(r,[(-.5,1.62,.15),(-.36,1.2,.14),(-.34,1.0,.14)],.014,WOOD,5)
    slab(r,"bag",-.48,.78,.14,.34,.28,.12,.03,TILE); slab(r,"flap",-.48,.92,.2,.35,.16,.03,.012,RUST); spark(r,-.48,.94,.217,.1,AMBER)
    # Półka z bocznej ścianki skrzyni; żarówka w słoiku.
    box(r,"shelf",.46,1.2,.17,1.12,.03,.3,WOOD,.006)
    for x in (.0,.92): beam(r,"bracket",(x,1.02,.04),(x,1.18,.26),.03,.02,STEEL)
    drum(r,"jar",.93,.2,1.215,1.36,.05,CREAM,12); drum(r,"glow",.93,.2,1.24,1.33,.052,AMBER,12); drum(r,"lid",.93,.2,1.36,1.38,.053,BRASS,12); wire(r,[(.93,1.38,.2),(1.0,1.5,.12),(1.04,1.75,.06)],.006,INK,4)
    # Ławka z siedzenia peronowego, ociekacz na buty i skrzynka pod spodem.
    for x in (-.95,.95):
        beam(r,"leg",(x,0,.12),(x,.42,.12),.05,.04,DARK); beam(r,"leg",(x,0,.44),(x,.42,.44),.05,.04,DARK); beam(r,"tie",(x,.1,.12),(x,.1,.44),.03,.03,DARK)
    for i in range(4): box(r,"slat",0,.44,.11+i*.11,2.08,.04,.09,(WOOD,WOOD,TILE,WOOD)[i],.008)
    slab(r,"tray",-.55,.0,.3,.8,.04,.36,.012,ALLOY); box(r,"wet",-.55,.042,.3,.72,.004,.29,INK)
    slab(r,"trunk",.45,.0,.27,.7,.28,.38,.018,NAVY); box(r,"lip",.45,.22,.465,.7,.02,.012,INK); box(r,"latch",.45,.2,.468,.08,.07,.014,BRASS)
    # Kartka Szrona, przypięta równo pod linijkę.
    chunk(r,"card",(.1,1.42,.012),(.24,.17,.005),(0,0,0),PAPER); text(r,"ZAJĘTE.",.0,1.425,.016,.05,INK); text(r,"SZRON",.06,1.37,.016,.026,INK)


@model((.3,.2,1),900)
def gift_jar(r):
    # Hela: słoik i zapewnienie na etykiecie.
    drum(r,"glass",0,0,0,.17,.062,CREAM,16); drum(r,"stew",0,0,.012,.12,.0635,RUST,16); drum(r,"cloth",0,0,.165,.195,.075,TILE,14,.06); wire(r,[(.066*cos(a*tau/12),.165,.066*sin(a*tau/12)) for a in range(13)],.004,BRASS,4)
    box(r,"label",0,.075,.063,.085,.05,.006,PAPER); text(r,"NIE RZEPA",-.036,.07,.067,.0155,INK)
    rod(r,"spoon",(.085,.0,.03),(.075,.19,-.01),.006,STEEL,5)


@model((.4,.3,1),1500)
def gift_boots(r):
    # Feliks: buty z nową podeszwą. W lewej pięcie dwa gwoździe więcej.
    for s in SIDES:
        x = s*.09
        loft(r,"sole",[[(x+w*u,y,z) for u,z in ((-1,-.13),(1,-.13),(1.1,.02),(.9,.13),(0,.16),(-.9,.13),(-1.1,.02))] for y,w in ((0,.045),(.03,.047))],RUBBER)
        loft(r,"upper",[[(x+w*cos(a),y,c+d*sin(a)) for a in (tau*k/10 for k in range(10))] for y,w,d,c in ((.03,.045,.14,.0),(.075,.043,.12,-.012),(.12,.04,.075,-.05),(.24,.045,.06,-.065),(.25,.042,.056,-.065))],WOOD if s<0 else RUST)
        for k in range(4): strip(r,x-.025,.11+k*.033,.028-.014*k,.05,0,.007,CREAM,.006)
        drum(r,"dark",x,-.065,.235,.252,.036,INK,10)
    wire(r,[(-.05,.2,.0),(0,.17,.05),(.05,.2,.0)],.005,CREAM,4)
    chunk(r,"tag",(0,.13,.07),(.07,.045,.003),(-10,0,6),PAPER)


@model((.05,.05,1),1200)
def gift_drawing(r):
    # Ola i Staś: Kurier, pociąg i kontroler w wodzie, kredkami na odwrocie rozkładu.
    chunk(r,"sheet",(0,.17,.0),(.46,.33,.005),(0,0,2),PAPER)
    chalk(r,[(-.19,.1),(.19,.11)],.006,BLUE,.008); chalk(r,[(-.18,.085),(-.1,.095),(0,.082),(.1,.097),(.19,.088)],.006,BLUE,.007)
    box(r,"train",.07,.165,.006,.2,.075,.003,GREEN)
    for x in (.0,.05,.1,.15): box(r,"window",x,.175,.008,.028,.03,.003,PAPER)
    for x in (.0,.14): disc(r,x,.125,.007,.015,.003,INK,10)
    disc(r,-.12,.23,.006,.026,.003,AMBER,12); chalk(r,[(-.12,.205),(-.12,.14)],.007,NAVY,.02); chalk(r,[(-.12,.145),(-.15,.108)],.007,INK,.007); chalk(r,[(-.12,.145),(-.095,.108)],.007,INK,.007); chalk(r,[(-.17,.21),(-.12,.185),(-.06,.215)],.007,INK,.007)
    disc(r,.16,.06,.006,.018,.003,VIOLET,10); chalk(r,[(.13,.035),(.19,.035)],.007,VIOLET,.012)
    disc(r,.17,.29,.006,.024,.003,AMBER,12)
    text(r,"KURIER I MY",-.06,.29,.007,.028,INK)
    for x in (-.2,.2): disc(r,x,.31,.005,.009,.012,BRASS,8)


@model((.35,.3,1),900)
def gift_headlamp(r):
    # Iga: czołówka z kabla, który „i tak był zbędny”.
    wire(r,[(.1*cos(t*tau/16),.04+.008*sin(3*t*tau/16),.085*sin(t*tau/16)) for t in range(17)],.014,NAVY,6)
    box(r,"case",0,.045,.095,.085,.06,.04,DARK,.01); rod(r,"rim",(0,.045,.112),(0,.045,.135),.027,BRASS,14); rod(r,"lens",(0,.045,.135),(0,.045,.139),.022,BLUE,14)
    box(r,"pack",0,.045,-.088,.09,.05,.035,RUST,.008); wire(r,[(.05,.05,-.09),(.115,.075,0),(.045,.055,.1)],.005,AMBER,4)


@model((.3,.3,1),900)
def gift_mug(r):
    # Kubek Tomasza, odwrócony dnem do góry. Emalia obita od obijania o beczkę.
    drum(r,"mug",0,0,.006,.1,.047,CREAM,16,.043); drum(r,"rim",0,0,0,.008,.05,NAVY,16); drum(r,"base",0,0,.1,.104,.037,NAVY,14)
    wire(r,[(.045,.025,0),(.082,.03,0),(.085,.07,0),(.045,.08,0)],.008,CREAM,6)
    for a,y in ((.8,.03),(1.9,.07),(1.2,.085)): chunk(r,"chip",(.045*cos(a),y,.045*sin(a)),(.014,.011,.006),(0,90-a*57.3,20),INK)
    box(r,"cloth",0,-.002,.0,.18,.004,.16,TILE)


@model((.05,.05,1),900)
def gift_socks(r):
    # Łucja: para, czyli dwie lewe.
    wire(r,[(-.16,.33,0),(.16,.33,0)],.004,STEEL,4)
    for x,m,n in ((-.07,CREAM,TILE),(.08,WOOD,AMBER)):
        prism(r,"sock",[(x-.035,.32),(x+.035,.32),(x+.037,.13),(x+.03,.09),(x-.05,.06),(x-.085,.075),(x-.08,.115),(x-.035,.145)],"z",-.012,.012,m)
        box(r,"cuff",x,.302,0,.076,.035,.03,n,.004)
        for y in (.25,.21): box(r,"band",x,y,0,.074,.014,.027,n)
        chunk(r,"peg",(x,.335,.0),(.014,.05,.034),(0,0,0),WOOD)


@model((.1,.1,1),700)
def gift_bolt(r):
    # Mira: śrubka, której szukała od wtorku. Na łańcuszku.
    wire(r,[(-.045,.2,0),(-.03,.12,.006),(0,.075,.008),(.03,.12,.006),(.045,.2,0)],.0035,BRASS,4)
    rod(r,"head",(0,.062,.008),(0,.044,.008),.018,ALLOY,6); rod(r,"shank",(0,.045,.008),(0,-.0,.008),.0085,STEEL,8)
    for i in range(5): rod(r,"thread",(0,.036-i*.0075,.008),(0,.033-i*.0075,.008),.011,STEEL,8)


if __name__=="__main__":
    H.main()
