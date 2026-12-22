"""Noże w filar: tarcza ze szpuli, tablica wyników, nóż i linia rzutu. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_range.py -- [--only kz_knife_board]
"""
import random
import sys
from math import cos, sin, pi, tau, hypot
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from kz_school import chalk
from metro_kamienna import chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, disc, wire, strip,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_range"
model = H.model
CY = .55
# Promienie pól: 10, 8, 5, 2, 1 (te same liczby w `src/world/hubKnives.ts`).
RINGS = ((.45,WOOD),(.34,CREAM),(.22,TILE),(.12,CREAM),(.05,AMBER))


@model((.45,.25,1),9000)
def knife_board(r):
    # Wieko szpuli po kablu: deski, stalowa obręcz, pola malowane farbą z peronu.
    n = 40
    for i in range(-4,5):
        x = i*.103
        h = (.47**2-min(abs(x)+.03,.46)**2)**.5
        box(r,"plank",x,CY,.03,.099,2*h,.05,WOOD if i%2 else RUST,.004)
    wire(r,[(.475*cos(tau*i/n),CY+.475*sin(tau*i/n),.035) for i in range(n+1)],.022,DARK,6)
    for i in range(12):
        a = tau*(i+.5)/12
        disc(r,.475*cos(a),CY+.475*sin(a),.05,.012,.012,STEEL,6)
    # Pola: pierścienie z płaskich wycinków, żeby kontur szedł po farbie.
    for (a,m),(b,_) in zip(RINGS,RINGS[1:]+((0,None),)):
        k = 36
        if b:
            for i in range(k):
                p,q = tau*i/k,tau*(i+1)/k
                prism(r,"paint",[(b*cos(p),CY+b*sin(p)),(a*cos(p),CY+a*sin(p)),(a*cos(q),CY+a*sin(q)),(b*cos(q),CY+b*sin(q))],"z",.055,.058,m)
        else: disc(r,0,CY,.055,a,.005,m,20)
    for a,_ in RINGS[1:]: wire(r,[(a*cos(tau*i/36),CY+a*sin(tau*i/36),.0595) for i in range(37)],.0035,INK,4)
    # Blizny po ostrzach, najgęściej koło środka, i odprysk drewna.
    rng = random.Random(41)
    for i in range(34):
        d,a = abs(rng.gauss(0,.15)),rng.uniform(0,tau)
        if d>.43: continue
        x,y,t = d*cos(a),CY+d*sin(a),rng.uniform(-.5,.5)
        strip(r,x-.012*sin(t),y-.016*cos(t),.0615,.024*sin(t),.032*cos(t),.005,INK,.002)
    for x,y,t in ((.3,.8,20),(-.33,.3,-35),(-.12,.93,70)): chunk(r,"chip",(x,y,.06),(.05,.02,.012),(0,0,t),CREAM)
    # Obejmy na filar i podkładka z gumy.
    for y in (.16,.94):
        box(r,"strap",0,y,.004,1.04,.05,.012,DARK,.003)
        for s in SIDES: disc(r,s*.49,y,.01,.018,.016,BRASS,6)
    box(r,"apron",0,.03,.02,.7,.06,.04,RUST,.004)


@model((.3,.2,1),2500)
def knife_chalk(r):
    # Tablica wyników; napisy rysuje gra przed płytą (Z 0,026).
    slab(r,"slate",0,.05,0,.92,.7,.03,.012,INK)
    for y in (.05,.75): box(r,"rail",0,y,.012,.98,.045,.045,WOOD,.006)
    for s in SIDES: box(r,"rail",s*.47,.4,.012,.045,.74,.045,WOOD,.006)
    box(r,"ledge",.1,.035,.045,.5,.016,.06,RUST,.004)
    for i,m in enumerate((PAPER,CREAM,AMBER)): rod(r,"chalk",(.0+i*.09,.052,.05),(.06+i*.09,.052,.055),.008,m,7)
    chunk(r,"rag",(.31,.05,.05),(.1,.025,.05),(0,12,3),FABRIC)
    wire(r,[(-.4,.77,.0),(-.2,.86,-.005),(0,.9,-.01),(.2,.86,-.005),(.4,.77,0)],.006,CREAM,5)
    disc(r,0,.9,-.012,.018,.02,BRASS,8)


@model((.8,.5,1),700)
def throw_knife(r):
    # Czubek w zerze, rękojeść w +Z. Leży na płasko w osi Y=0,012.
    y = .012
    prism(r,"blade",[(0,0),(.014,.035),(.016,.13),(-.012,.13),(-.012,.03)],"y",y-.003,y+.003,STEEL)
    prism(r,"edge",[(0,.0),(.0145,.036),(.0165,.125),(.01,.125),(.009,.04)],"y",y-.0036,y+.0036,PAPER)
    box(r,"guard",.002,y,.133,.04,.014,.008,BRASS,.002)
    rod(r,"grip",(.002,y,.136),(.002,y,.236),.0095,AMBER,8)
    for z in (.15,.17,.19,.21): rod(r,"wrap",(.002,y,z),(.002,y,z+.008),.0118,CREAM,8)
    wire(r,[(.002+.012*cos(tau*i/10),y,.248+.012*sin(tau*i/10)) for i in range(11)],.0035,BRASS,5)


@model((.3,.9,1),1200)
def throw_line(r):
    # Linia i odciski butów farbą; stopy patrzą w +Z.
    slab(r,"line",0,0,.12,.86,.004,.06,.002,AMBER)
    for s in SIDES:
        x = s*.13
        prism(r,"sole",[(x-.04,-.06),(x+.04,-.06),(x+.05,.02),(x+.035,.075),(x-.035,.075),(x-.05,.02)],"y",0,.004,CREAM)
        prism(r,"heel",[(x-.034,-.15),(x+.034,-.15),(x+.036,-.09),(x-.036,-.09)],"y",0,.004,CREAM)


if __name__=="__main__":
    H.main()
