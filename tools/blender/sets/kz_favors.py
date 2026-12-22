"""Drobne sprawy mieszkańców: kąt szewca, ławka Ireny, legowisko kota, segregator Olka oraz przedmioty i ślady spraw. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_favors.py -- [--only kz_cobbler] [--no-preview]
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
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, spark,
    pillow, blanket, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC, GLASS,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_favors"
model = H.model


def ring(r, name, x, y, z, rad, thick, mat, axis="y", n=14):
    pts = []
    for i in range(n+1):
        c,s = rad*cos(tau*i/n),rad*sin(tau*i/n)
        pts.append((x+c,y,z+s) if axis=="y" else ((x+c,y+s,z) if axis=="z" else (x,y+c,z+s)))
    wire(r,pts,thick,mat,5)


def boot(r, x, y, z, a, mat, h=.24, k=1, sole=INK, laces=CREAM, patch=None):
    # But stojący na podeszwie `y`; czubek w stronę +Z obróconą o `a`.
    c,s = cos(a),sin(a)
    def p(u,v): return (x+(u*c+v*s)*k,z+(-u*s+v*c)*k)
    def oval(name,v,rows,m,sides=14):
        rings = []
        for yy,rx,rz,off in rows:
            rings.append([(*[p(rx*cos(tau*i/sides),v+off+rz*sin(tau*i/sides))[0]],y+yy*k,p(rx*cos(tau*i/sides),v+off+rz*sin(tau*i/sides))[1]) for i in range(sides)])
        blanketless(r,name,rings,m)
    oval("sole",.012,[(0,.046,.138,0),(.012,.05,.142,0),(.028,.05,.142,0)],sole)
    oval("heel",-.08,[(0,.044,.05,0),(.036,.046,.054,0)],sole)
    oval("welt",.012,[(.028,.053,.145,0),(.035,.053,.145,0)],BRASS)
    oval("toe",.07,[(.034,.048,.082,0),(.062,.047,.082,-.004),(.09,.04,.07,-.012),(.108,.026,.05,-.026)],mat)
    oval("shaft",-.07,[(.034,.046,.062,0),(.09,.044,.066,.012),(h*.62,.043,.055,0),(h*.9,.048,.06,-.004),(h,.051,.063,-.006)],mat)
    oval("cuff",-.07,[(h-.004,.054,.066,-.006),(h+.012,.054,.066,-.006)],INK)
    oval("hole",-.07,[(h+.008,.04,.052,-.006),(h+.014,.038,.05,-.006)],INK)
    for i in range(4 if laces else 0):
        v,yy = .045-.017*i,.1+.026*i
        a0,b0 = p(-.03,v),p(.03,v-.004)
        rod(r,"lace",(a0[0],y+yy*k,a0[1]),(b0[0],y+(yy+.008)*k,b0[1]),.0045*k,laces,4)
    q = p(0,-.135)
    rod(r,"tab",(q[0],y+(h-.02)*k,q[1]),(q[0],y+(h+.035)*k,q[1]),.007*k,BRASS,4)
    if patch:
        q = p(.045,.06)
        chunk(r,"patch",(q[0],y+.068*k,q[1]),(.012*k,.035*k,.045*k),(0,a*57.3,0),patch)
    return p


def blanketless(r, name, rings, mat):
    from metro_kamienna import loft
    loft(r,name,rings,mat)


def lift(r, dy):
    # Przedmioty zawieszone powstają wokół punktu zaczepienia; eksport wymaga spodu na y = 0.
    for obj in r.children:
        for v in obj.data.vertices: v.co.z += dy


@model((.35,.3,1),16000)
def cobbler(r):
    # Kąt Feliksa: ściana z kołkami na buty, warsztat ze szwami, kopyta, imadło, maszyna i lampka. Tył -Z przy murze.
    rng = random.Random(41)
    for x in (-1.25,1.25): beam(r,"post",(x,0,-.2),(x,2.06,-.2),.07,.07,WOOD)
    for i in range(6): slab(r,"board",0,.82+i*.205,-.19,2.44,.19,.022,.008,(WOOD,WOOD,RUST,WOOD,FABRIC,WOOD)[i])
    slab(r,"cornice",0,2.05,-.15,2.62,.035,.2,.008,RUST)
    # Cztery rzędy kołków, numery rozmiarów z kresek; jeden kołek pusty od miesięcy.
    pairs = ((RUST,.22),(NAVY,.13),(FABRIC,.26),(INK,.2),(TILE,.12),(WOOD,.24),(None,0),(DARK,.18),(RUST,.12),(NAVY,.25))
    for j in range(2):
        y = 1.18+j*.42
        for i in range(5):
            m,h = pairs[j*5+i]
            x = -.98+i*.49
            for s in SIDES: rod(r,"peg",(x+s*.075,y,-.18),(x+s*.075,y+.03,-.035),.011,BRASS,8)
            chunk(r,"tag",(x,y-.035,-.172),(.07,.04,.005),(0,0,rng.uniform(-6,6)),PAPER)
            for k in range(2+(i+j)%3): box(r,"tick",x-.018+k*.012,y-.035,-.168,.004,.022,.003,INK)
            if not m: continue
            for s in SIDES:
                # Buty wiszą podeszwą na dwóch kołkach, każdy lekko inaczej.
                boot(r,x+s*.075,y+.026,-.115,rng.uniform(-.14,.14)+(0 if m!=TILE else .1),m,h,.74,INK,CREAM if (i+j)%2 else BRASS,BRASS if (i*j)%3==1 and s>0 else None)
    # Warsztat: blat na skrzyni z szufladkami.
    for s in SIDES: slab(r,"side",s*.62,0,.04,.05,.72,.42,.01,WOOD)
    slab(r,"top",0,.72,.05,1.36,.045,.5,.014,WOOD); box(r,"edge",0,.742,.303,1.36,.05,.01,BRASS,.003)
    for i in range(3):
        for j in range(2):
            x,y = -.4+i*.4,.36+j*.18
            panel(r,"drawer",x,y,.215,.37,.155,.035,.012,(RUST,WOOD,TILE)[(i+j)%3]); disc(r,x,y,.232,.014,.018,BRASS,8)
    slab(r,"shelf",0,.05,.04,1.2,.025,.38,.008,WOOD)
    for x,m in ((-.42,CREAM),(-.18,TILE),(.1,NAVY)): drum(r,"tin",x,.06,.075,.2,.075,m,14); drum(r,"lid",x,.06,.2,.215,.078,ALLOY,14)
    slab(r,"leather",.4,.075,.04,.28,.05,.3,.02,RUST); slab(r,"leather",.41,.125,.03,.24,.035,.26,.016,FABRIC)
    # Na blacie: but na żeliwnym kopycie, młotek, szydła w stojaku, nici, kopyta drewniane, lupa z lampką.
    drum(r,"last_foot",-.36,.06,.767,.785,.085,INK,14); rod(r,"last_pole",(-.36,.78,.06),(-.36,.96,.06),.017,INK,8)
    prism(r,"last",[(-.45,.96),(-.27,.96),(-.25,.985),(-.29,.995),(-.45,.99)],"z",.03,.09,INK)
    boot(r,-.36,.99,.06,1.25,FABRIC,.23,1,RUST,CREAM)
    rod(r,"hammer",(-.12,.782,.2),(.1,.782,.13),.012,WOOD,8); chunk(r,"head",(.105,.79,.128),(.035,.032,.1),(0,18,0),STEEL)
    slab(r,"block",.18,.767,-.08,.2,.05,.09,.01,WOOD)
    for i in range(5): rod(r,"awl",(.1+i*.04,.81,-.08),(.1+i*.04+.004*(i-2),.89+.012*(i%3),-.085),.009,(RUST,BRASS,TILE,NAVY,WOOD)[i],8)
    for i,m in enumerate((CREAM,BRASS,NAVY)):
        x = .38+i*.075
        drum(r,"spool",x,-.08,.767,.777,.03,WOOD,12); drum(r,"thread",x,-.08,.777,.825,.024,m,12); drum(r,"spool",x,-.08,.825,.835,.03,WOOD,12)
    for x,a in ((.36,.3),(.5,.12)):
        form(r,"wood_last",x,.14,[(.767,.035,.1,0),(.79,.038,.105,0),(.83,.03,.085,-.01),(.85,.018,.04,-.03)],CREAM,12)
        rod(r,"last_hole",(x-.03,.835,.105),(x+.03,.835,.105),.007,INK,6)
    wire(r,[(.63,.76,-.1),(.66,1.05,-.1),(.54,1.2,.0),(.4,1.14,.08)],.012,INK,6)
    drum(r,"shade",.38,.09,1.07,1.15,.085,TILE,14,.03); form(r,"bulb",.38,.09,[(1.045,.012,.012,0),(1.07,.032,.032,0),(1.1,.02,.02,0)],AMBER,8)
    # Pas z narzędziami, sznur zelówek i kalendarz z krzyżykami.
    wire(r,[(-1.2,2.0,-.16),(-.8,1.93,-.15),(-.3,1.98,-.15)],.005,INK,4)
    for i in range(4):
        x = -1.1+i*.2
        prism(r,"insole",[(x-.035,1.93-.02*(i%2)),(x+.035,1.93-.02*(i%2)),(x+.03,1.8),(x+.036,1.74),(x,1.71),(x-.036,1.74),(x-.028,1.8)],"z",-.152,-.146,(RUST,FABRIC,CREAM,WOOD)[i])
    chunk(r,"calendar",(.98,1.9,-.172),(.24,.2,.006),(0,0,2),PAPER)
    for i in range(12): box(r,"day",.9+(i%4)*.052,1.95-(i//4)*.05,-.167,.026,.026,.003,INK if i!=7 else AMBER if False else BRASS)
    # Nity i ścinki na podłodze.
    for i in range(9):
        x,z = rng.uniform(-.55,.7),rng.uniform(.3,.46)
        chunk(r,"scrap",(x,.004,z),(rng.uniform(.03,.07),.006,rng.uniform(.02,.05)),(0,rng.uniform(0,180),0),(RUST,FABRIC,CREAM)[i%3])


@model((.4,.35,1),2600)
def brown_boots(r):
    # Brązowe, czterdzieści trzy, zapłacone z góry. Stoją osobno, na gazecie, z kwitkiem.
    chunk(r,"paper",(0,.003,0),(.42,.006,.38),(0,7,0),PAPER)
    for i in range(5): box(r,"row",-.08+.01*(i%2),.0075,-.12+i*.06,.2,.002,.008,ALLOY)
    boot(r,-.075,.007,-.01,.06,WOOD,.27,1.08,INK,CREAM); boot(r,.075,.007,.005,-.1,WOOD,.27,1.08,INK,CREAM)
    wire(r,[(.075,.29,-.09),(.12,.24,-.06),(.14,.2,-.03)],.003,CREAM,4)
    chunk(r,"ticket",(.145,.165,-.02),(.004,.07,.045),(8,10,0),CREAM)


@model((.4,.25,1),5200)
def oak_bench(r):
    # Dębowa ławka peronowa dla tych, co nie zdążyli. Siedzisko 0,46 m.
    for x in (-.66,.66):
        for z,t in ((-.19,.04),(.17,-.02)): beam(r,"leg",(x,0,z*1.1),(x,.44,z),.045,.05,INK)
        wire(r,[(x,.44,.2),(x,.62,.23),(x,.67,.14),(x,.66,-.12),(x,.72,-.21)],.02,INK,7)
        beam(r,"stay",(x,.42,-.2),(x,.9,-.29),.045,.04,INK); rod(r,"tie",(x,.12,-.2),(x,.12,.18),.013,INK,6)
        form(r,"scroll",x,.225,[(.6,.012,.012,0),(.625,.026,.026,0),(.65,.012,.012,0)],BRASS,8)
    rod(r,"tie",(-.66,.12,-.01),(.66,.12,-.01),.013,INK,6)
    for i in range(4): box(r,"seat",0,.445,-.165+i*.112,1.6,.03,.1,WOOD if i!=2 else RUST,.01)
    for i in range(3): beam(r,"back",(-.8,.57+i*.14,-.245-.025*i),(.8,.57+i*.14,-.245-.025*i),.026,.105,WOOD)
    # Wydrapane kreski, starty lakier, jedna poduszka i zapomniana rękawiczka.
    for i in range(7): box(r,"notch",-.62+i*.022,.8506,-.283,.005,.05+.012*(i%3),.004,CREAM) if False else None
    for x,w in ((-.15,.3),(.3,.18)): box(r,"wear",x,.4612,-.05,w,.0016,.05,CREAM)
    rows = [[(-.52+.17*u,.462+.055*(1-max(abs(u),abs(v))**4)+.006,-.02+.16*v) for u in (-1,-.85,-.4,0,.4,.85,1)] for v in (-1,-.85,-.4,0,.4,.85,1)]
    blanket(r,"cushion",rows,NAVY,.02)
    for u in (-.4,.4): disc(r,-.52+.17*u,.512,-.02,.008,.004,BRASS,7)
    form(r,"glove",.58,.02,[(.461,.035,.055,0),(.474,.034,.05,0),(.482,.02,.03,0)],RUST,9)
    for k in range(3): rod(r,"finger",(.56+k*.018,.47,.06),(.555+k*.022,.468,.105),.008,RUST,5)


@model((.45,.5,1),5200)
def cat_bed(r):
    # Legowisko Węgielka: szuflada z kasy, sweter, piłka z drutu, miska i pięć śrubek, których nikt nie szukał.
    for s in SIDES: slab(r,"side",0,0,s*.24,.66,.15,.024,.008,WOOD); slab(r,"side",s*.33,0,0,.024,.15,.48,.008,WOOD)
    slab(r,"bottom",0,.005,0,.64,.02,.46,.004,RUST)
    panel(r,"front",0,.075,.252,.7,.19,.02,.02,TILE); disc(r,0,.085,.262,.022,.02,BRASS,10); box(r,"label",0,.135,.264,.13,.034,.004,CREAM)
    for k in range(3): box(r,"tick",-.02+.02*k,.135,.267,.006,.02,.002,INK)
    rows = [[(.3*u*(1-.05*abs(v)),.07+.075*max(abs(u),abs(v))**3+.012*sin(5*u+3*v),.205*v) for u in (-1,-.75,-.4,0,.4,.75,1)] for v in (-1,-.7,-.3,.1,.5,.8,1)]
    blanket(r,"sweater",rows,FABRIC,.03)
    for k,(m,rad) in enumerate(((FABRIC,.036),(CREAM,.026))):
        pts = [((.272-.035*k)*cos(tau*i/18),.15+.028*k+.008*sin(i*2.1+k),(.178-.03*k)*sin(tau*i/18)) for i in range(19)]
        wire(r,pts,rad,m,8)
    rows = [[(.2+.1*u,.19-.02*abs(u)+(-.12 if v>.9 else 0),.12+.18*v) for u in (-1,-.4,.3,1)] for v in (0,.4,.75,1)]
    blanket(r,"sleeve",rows,CREAM,.02)
    # Szczur z gałganka, miska z numerem i odciśnięta łapa.
    form(r,"mouse",.5,.08,[(0,.03,.05,0),(.025,.034,.056,0),(.05,.018,.03,-.01)],ALLOY,9); wire(r,[(.5,.012,.13),(.53,.01,.19),(.5,.01,.24)],.005,INK,4)
    for s in SIDES: disc(r,.5+s*.022,.048,.055,.012,.006,CREAM,8)
    drum(r,"bowl",-.52,.1,0,.045,.075,ALLOY,16,.1); drum(r,"water",-.52,.1,.034,.04,.082,NAVY,14)
    ring(r,"rim",-.52,.045,.1,.1,.006,STEEL)


@model((.35,.35,1),5200)
def hoard(r):
    # Skarb kota: śrubka z lewym gwintem, cztery inne, szkło z lupy. Leży na swetrze.
    rng = random.Random(9)
    for i,(x,z,m,k) in enumerate(((0,0,BRASS,1.5),(.06,.03,STEEL,1),(-.05,.04,STEEL,.9),(.03,-.05,RUST,1),(-.05,-.035,ALLOY,.8))):
        a = rng.uniform(0,tau); dx,dz = cos(a)*.03*k,sin(a)*.03*k
        rod(r,"screw",(x-dx,.008*k,z-dz),(x+dx,.008*k,z+dz),.005*k,m,8); rod(r,"head",(x+dx,.008*k,z+dz),(x+dx*1.25,.008*k,z+dz*1.25),.011*k,m,8)
        for t in range(3): u=-.6+t*.5; ring(r,"thread",x+dx*u,.008*k,z+dz*u,.0062*k,.0012*k,m,"y",6)
    drum(r,"lens",.0,.09,.002,.01,.034,GLASS,16); ring(r,"lens_rim",0,.007,.09,.036,.004,BRASS)


@model((.4,.25,1),11000)
def mail_rack(r):
    # Segregator Olka: przegródki z listami, waga, szelki, mapa schodów z kresek. Tył -Z przy murze; na haku z prawej wisi kubek.
    rng = random.Random(77)
    w = 1.36
    box(r,"back",0,1.12,-.15,w,1.7,.02,NAVY,.006)
    for x in (-w/2,w/2): slab(r,"side",x,0,-.03,.035,2.0,.26,.008,TILE)
    for x in (-w/4,0,w/4): box(r,"wall",x,1.36,-.04,.018,1.2,.2,TILE,.003)
    for j in range(6): box(r,"shelf",0,.76+j*.24,-.04,w,.018,.21,TILE,.003)
    slab(r,"roof",0,2.0,-.02,w+.1,.03,.32,.01,RUST)
    for i in range(4):
        for j in range(5):
            x,y = -w/2+w/8+i*w/4,.77+j*.24
            box(r,"plate",x,y-.005,.069,.12,.03,.006,BRASS)
            for k in range(1+(i+2*j)%4): box(r,"no",x-.03+.018*k,y-.005,.0735,.006,.018,.002,INK)
            n = rng.choice((0,2,3,5,6))
            if (i,j)==(2,3): n = 0
            for k in range(n):
                chunk(r,"letter",(x+rng.uniform(-.03,.03),y+.018+.013*k,-.03+rng.uniform(-.02,.03)),(.2,.009,.14),(0,rng.uniform(-12,12),0),(PAPER,CREAM,PAPER,FABRIC)[rng.randrange(4)])
            if n>4: ring(r,"string",x,y+.05,.0,.055,.003,WOOD,"z",8)
    # Paczka „od Grześka do Grześka” i nieodebrane pudełko.
    slab(r,"parcel",.48,1.73+.01,-.03,.24,.15,.16,.01,FABRIC); box(r,"twine",.48,1.815,-.03,.012,.158,.168,CREAM); box(r,"twine",.48,1.815,-.03,.248,.012,.168,CREAM)
    # Pulpit z wagą i stemplem.
    slab(r,"desk",0,.68,.06,w,.035,.42,.01,WOOD)
    for x in (-w/2+.05,w/2-.05): beam(r,"bracket",(x,.42,-.1),(x,.68,.22),.03,.03,INK)
    drum(r,"scale",-.42,.12,.715,.75,.075,ALLOY,14); rod(r,"scale_pole",(-.42,.75,.12),(-.42,.83,.12),.012,STEEL,8); drum(r,"pan",-.42,.12,.83,.845,.09,BRASS,16)
    disc(r,-.42,.79,.17,.035,.008,CREAM,14); rod(r,"needle",(-.42,.79,.18),(-.4,.812,.18),.003,INK,4)
    drum(r,"ink",.08,.14,.715,.74,.05,INK,14); drum(r,"stamp",.2,.13,.715,.745,.028,WOOD,12); rod(r,"stamp",(.2,.745,.13),(.2,.8,.13),.012,WOOD,8); form(r,"stamp_knob",.2,.13,[(.8,.014,.014,0),(.82,.022,.022,0),(.838,.01,.01,0)],RUST,10)
    for k in range(4): chunk(r,"sheet",(.42+.006*k,.718+.004*k,.12),(.2,.003,.14),(0,-6+5*k,0),(PAPER,CREAM)[k%2])
    # Pod pulpitem: torba listonosza, zapasowe lewe buty i zwój liny do szybu.
    slab(r,"bag",-.36,.02,.06,.42,.32,.2,.05,RUST); blanket(r,"flap",[[(-.57,.35,-.03),(-.15,.35,-.03)],[(-.58,.37,.12),(-.14,.37,.12)],[(-.575,.27,.172),(-.145,.27,.172)],[(-.56,.16,.176),(-.16,.16,.176)]],WOOD,.012)
    for s in SIDES: box(r,"buckle",-.36+s*.11,.17,.19,.035,.045,.01,BRASS)
    wire(r,[(-.57,.3,.0),(-.62,.46,.04),(-.4,.56,.05),(-.18,.47,.04),(-.15,.3,.0)],.012,INK,6)
    for k in range(4): ring(r,"rope",.3,.03+k*.032,.06,.12-.006*(k%2),.017,CREAM,"y",12)
    boot(r,.53,0,.1,.2,NAVY,.12,.95)
    # Hak na prawym boku.
    wire(r,[(w/2+.018,1.5,.03),(w/2+.075,1.5,.03),(w/2+.085,1.53,.03)],.008,BRASS,6)


@model((.4,.3,1),1800)
def fav_boot(r):
    # Pojedynczy but z kanału: leży na boku, z papierową czapką w środku.
    boot(r,0,0,0,.4,RUST,.25,1.15,INK,CREAM)
    x,z = -.031,-.074
    prism(r,"hat",[(x-.045,.3),(x+.045,.3),(x,.375)],"z",z-.005,z+.005,PAPER); prism(r,"brim",[(x-.058,.285),(x+.058,.285),(x+.05,.315),(x-.05,.315)],"z",z-.014,z+.014,CREAM)
    wire(r,[(.02,.2,.02),(.1,.16,.07),(.14,.06,.12),(.2,.012,.16)],.005,CREAM,4)


@model((.4,.3,1),3000)
def fav_boots(r):
    # Para z kanału, sucha: wypchana gazetą, z kwitkiem „41” z kresek.
    boot(r,-.08,0,0,.08,RUST,.25,1.1,INK,CREAM); boot(r,.08,0,.01,-.06,RUST,.25,1.1,INK,CREAM,patch=BRASS)
    for x in (-.08,.08): form(r,"paper",x,-.08,[(.27,.035,.045,0),(.305,.042,.05,0),(.335,.02,.02,0)],PAPER,7)


@model((.45,.35,1),3600)
def fav_lasts(r):
    # Drewniane kopyta przerobione na okręty: maszt z ołówka, żagiel z biletu, sznurek.
    for x,z,a,h in ((-.13,0,.25,.26),(.14,.06,-.35,.2)):
        c,s = cos(a),sin(a)
        rings = []
        for y,rx,rz,off in ((0,.034,.105,0),(.03,.046,.13,0),(.07,.044,.125,0),(.085,.036,.11,0)):
            rings.append([(x+rx*cos(t)*c+(rz*sin(t)+off)*s,y,z-rx*cos(t)*s+(rz*sin(t)+off)*c) for t in [tau*i/14 for i in range(14)]])
        blanketless(r,"hull",rings,CREAM)
        rod(r,"mast",(x,.08,z),(x,.08+h,z),.007,BRASS,6)
        blanket(r,"sail",[[(x-.006,.08+h*.95,z),(x+.07*s,.08+h*.95,z+.07*c)],[(x-.02*c,.08+h*.55,z+.02*s),(x+.11*s+.02*c,.08+h*.55,z+.11*c)],[(x,.08+h*.18,z),(x+.12*s,.08+h*.2,z+.12*c)]],PAPER,.003)
        wire(r,[(x,.08+h,z),(x+.12*s,.09,z+.12*c)],.0025,INK,3)
        prism(r,"pennant",[(x,.08+h),(x+.045,.08+h-.014),(x,.08+h-.028)],"z",z-.002,z+.002,TILE)
    wire(r,[(.14,.03,.18),(.05,.008,.24),(-.1,.006,.2),(-.16,.03,.13)],.004,WOOD,4)


@model((.4,.4,1),500)
def fav_tooth(r):
    # Mleczak między płytami; w grze ma słaby połysk.
    form(r,"crown",0,0,[(.012,.011,.009,0),(.021,.0125,.0105,0),(.027,.009,.008,0)],PAPER,10)
    for s in SIDES: rod(r,"root",(s*.006,.014,0),(s*.008,.001,.002),.0035,CREAM,6)


@model((.4,.25,1),1600)
def fav_tooth_jar(r):
    # Słoik z zębem na poduszeczce z waty, wieczko z wydrapanym dronem.
    drum(r,"jar",0,0,0,.13,.055,GLASS,16); drum(r,"neck",0,0,.13,.145,.045,GLASS,16); drum(r,"lid",0,0,.145,.17,.05,BRASS,16)
    form(r,"wool",0,0,[(.008,.042,.042,0),(.03,.044,.04,0),(.045,.03,.026,0)],PAPER,10)
    form(r,"tooth",.004,.004,[(.045,.012,.01,0),(.06,.0135,.0115,0),(.068,.009,.008,0)],CREAM,9)
    chunk(r,"tag",(0,.075,.056),(.05,.035,.003),(0,0,-6),CREAM)
    for s in SIDES: rod(r,"arm",(0,.17,0),(s*.03,.173,.02),.003,INK,4); drum(r,"rotor",s*.03,.02,.172,.176,.01,INK,8)


@model((.4,.25,1),1700)
def fav_bowl(r):
    # Miska z trzeciego piętra, czysta poza listkiem pietruszki.
    drum(r,"foot",0,0,0,.018,.05,CREAM,18); drum(r,"bowl",0,0,.018,.085,.062,NAVY,20,.105); drum(r,"inside",0,0,.07,.0865,.09,CREAM,20,.099)
    ring(r,"rim",0,.086,0,.103,.004,CREAM,"y",20)
    rod(r,"spoon",(-.06,.09,-.02),(.14,.115,.05),.006,ALLOY,6); form(r,"spoon_cup",-.07,-.024,[(.082,.012,.018,0),(.09,.02,.026,0)],ALLOY,9)
    chunk(r,"parsley",(.03,.0885,-.03),(.022,.002,.012),(0,30,0),TILE)


@model((.4,.25,1),1800)
def fav_cup(r):
    # Kubek z przykrywką na sznurku. Punkt zaczepienia sznurka na y = 0,35.
    wire(r,[(0,0,0),(-.045,-.12,0),(-.052,-.26,0)],.004,CREAM,4); wire(r,[(0,0,0),(.045,-.12,0),(.052,-.26,0)],.004,CREAM,4)
    drum(r,"cup",0,0,-.35,-.23,.04,TILE,16,.05); drum(r,"lid",0,0,-.23,-.212,.054,BRASS,16); form(r,"knob",0,0,[(-.212,.01,.01,0),(-.2,.014,.014,0),(-.19,.007,.007,0)],INK,8)
    for y in (-.32,-.27): ring(r,"stripe",0,y,0,.0445 if y<-.3 else .0485,.003,CREAM,"y",16)
    wire(r,[(.045,-.25,.0),(.085,-.26,.0),(.08,-.31,.0),(.043,-.33,.0)],.007,TILE,6)
    lift(r,.35)


@model((.3,.15,1),900)
def fav_photo(r):
    # Zdjęcie przypięte odwrotem do ludzi. Punkt zaczepienia sznurka na y = 0,35: dolna krawędź tablicy.
    wire(r,[(0,.0,.02),(.03,-.07,.024),(.012,-.15,.02)],.0045,BRASS,4)
    chunk(r,"photo",(.012,-.235,.012),(.17,.21,.006),(0,0,-4),CREAM)
    for s in SIDES: chunk(r,"corner",(.012+s*.066,-.325-s*.004,.0165),(.03,.02,.003),(0,0,-4+s*38),PAPER)
    for k in range(3): chunk(r,"stitch",(-.045+k*.05,-.2-.004*k,.0165),(.026,.004,.003),(0,0,-4),INK)
    form(r,"pin",.012,.02,[(-.152,.01,.006,0),(-.143,.012,.008,0),(-.134,.006,.005,0)],BRASS,8)
    lift(r,.35)


@model((.4,.25,1),1500)
def fav_thermos(r):
    # Termos Ireny: przewrócony, z zakrętką obok.
    rod(r,"body",(-.12,.045,0),(.1,.045,.02),.045,TILE,16); rod(r,"band",(-.05,.045,.006),(-.03,.045,.008),.047,CREAM,16); rod(r,"neck",(.1,.045,.02),(.125,.045,.022),.032,ALLOY,14)
    rod(r,"base",(-.13,.045,-.001),(-.12,.045,0),.047,BRASS,16)
    drum(r,"cup",.2,.07,0,.06,.032,ALLOY,14,.04); drum(r,"tea",.2,.07,.03,.034,.034,RUST,12)
    wire(r,[(-.06,.088,.005),(-.05,.125,.006),(.02,.125,.013),(.03,.09,.014)],.008,INK,5)


@model((.4,.1,1),1900)
def fav_bell(r):
    # Dzwonek z semafora na wsporniku; sznurek znika w szczelinie bramy. Tył -Z przy ścianie, środek płytki na y = 0,39.
    panel(r,"plate",0,0,.008,.09,.2,.014,.015,RUST)
    for y in (-.07,.07): disc(r,0,y,.014,.012,.008,STEEL,6)
    wire(r,[(0,.05,.01),(0,.09,.08),(0,.075,.16)],.012,INK,7)
    form(r,"bell",0,.16,[(-.07,.078,.078,0),(-.055,.068,.068,0),(0,.05,.05,0),(.035,.034,.034,0),(.05,.012,.012,0)],BRASS,16)
    ring(r,"lip",0,-.07,.16,.079,.006,BRASS); rod(r,"clapper",(0,.0,.16),(.008,-.085,.162),.005,INK,5); form(r,"ball",.008,.162,[(-.11,.006,.006,0),(-.095,.015,.015,0),(-.08,.006,.006,0)],STEEL,8)
    wire(r,[(.008,-.105,.162),(.02,-.24,.12),(-.05,-.36,.05),(-.16,-.38,.02)],.005,CREAM,4)
    for t,(x,y,z) in enumerate(((.018,-.2,.133),(-.012,-.3,.086),(-.075,-.37,.042),(-.12,-.376,.03))): form(r,"knot",x,z,[(y-.01,.004,.004,0),(y,.01,.01,0),(y+.01,.004,.004,0)],CREAM,6)
    lift(r,.39)


@model((.4,.25,1),1500)
def fav_record(r):
    # Okładka walca oparta o ścianę, płyta wystaje na trzecią część.
    chunk(r,"sleeve",(0,.152,0),(.31,.31,.01),(-12,0,0),FABRIC)
    disc(r,.06,.165,-.006,.145,.006,INK,24); disc(r,.06,.165,-.0005,.045,.004,BRASS,16)
    chunk(r,"title",(-.03,.24,.0275),(.17,.03,.003),(-12,0,0),CREAM); chunk(r,"note",(.0,.12,.003),(.1,.1,.003),(-12,0,45),TILE)


@model((.4,.6,1),500)
def fav_plate(r):
    # Mosiężna tabliczka na siedzisko: „zarezerwowane” z kresek.
    slab(r,"plate",0,0,0,.24,.006,.085,.003,BRASS); box(r,"rim",0,.0068,0,.22,.0014,.066,INK); box(r,"field",0,.0078,0,.212,.0014,.058,BRASS)
    for i in range(9): box(r,"letter",-.084+i*.021,.0088,0,.012,.0012,.026-.006*(i%3==1),INK)
    for x in SIDES:
        for z in SIDES: drum(r,"screw",x*.111,z*.034,.006,.0088,.0045,STEEL,6)


@model((.3,.8,1),900)
def fav_chalk(r):
    # Linia graniczna zieloną kredą, 2,2 m wzdłuż Z: kilka pociągnięć, na końcu skręca, bo fotel drgnął.
    rng = random.Random(12)
    z = -1.1
    while z<.82:
        d = rng.uniform(.12,.2)
        for k in range(3):
            x = rng.uniform(-.01,.01)+k*.02
            chunk(r,"stroke",(x,.0016+.0008*k,z+d/2),(.026,.0016,d*rng.uniform(.85,1.02)),(0,rng.uniform(-2.5,2.5),0),TILE)
        z += d
    for i,(x,zz,a) in enumerate(((.02,.87,18),(.065,.96,34),(.13,1.03,52))): chunk(r,"curl",(x,.0018,zz),(.05,.0016,.12),(0,a,0),TILE)
    rod(r,"chalk",(.24,.009,.9),(.3,.009,.93),.009,TILE,8)


@model((.4,.3,1),3600)
def fav_wellies(r):
    # Kalosze w kaczki, znowu dwa. Jeden z walizki, drugi z rzeczy znalezionych.
    for x,a,m in ((-.06,.1,AMBER),(.06,-.12,AMBER)):
        p = boot(r,x,0,0,a,CREAM,.2,.72,BRASS,None)
        for u,v,yy in ((-.047,-.02,.1),(.047,-.03,.13),(-.045,-.05,.17)):
            q = p(u,v-.03); s = 1 if u>0 else -1
            form(r,"duck",q[0]+s*.002,q[1],[(yy*.72-.012,.006,.006,0),(yy*.72,.008,.017,0),(yy*.72+.01,.006,.01,0)],BRASS,8)
            form(r,"duck_head",q[0]+s*.002,q[1]+.013,[(yy*.72+.006,.004,.004,0),(yy*.72+.014,.007,.007,0),(yy*.72+.021,.003,.003,0)],BRASS,7)
    for k,(x,z) in enumerate(((-.075,-.05),(-.055,-.045))):
        wire(r,[(x,.15,z),(x-.01+.02*k,.26,z),(x-.03+.05*k,.33+.02*k,z+.01)],.003,TILE,4)
        for t in range(6):
            a = tau*t/6; c = (x-.03+.05*k,.335+.02*k,z+.01)
            chunk(r,"petal",(c[0]+.014*cos(a),c[1],c[2]+.014*sin(a)),(.014,.004,.009),(0,-a*57.3,0),PAPER)
        drum(r,"eye",x-.03+.05*k,z+.01,.333+.02*k,.342+.02*k,.006,BRASS,7)


@model((.35,.5,1),2200)
def fav_notebook(r):
    # Zeszyt trzydziesty pierwszy: gumka, zakładka, ołówek i świeczka w puszce.
    slab(r,"cover",0,0,0,.2,.007,.27,.004,NAVY); slab(r,"pages",.003,.007,0,.188,.022,.258,.002,PAPER); slab(r,"cover",0,.029,0,.2,.007,.27,.004,NAVY)
    box(r,"spine",-.1,.018,0,.008,.034,.27,INK,.003); box(r,"elastic",.075,.018,0,.008,.039,.274,INK)
    slab(r,"label",-.005,.036,-.04,.11,.0016,.07,.002,CREAM)
    for i in range(3):
        for k in range(10 if i<2 else 11): box(r,"tally",-.045+k*.009,.0384,-.06+i*.02,.0025,.0012,.013,INK)
    blanket(r,"mark",[[(.02,.018,.13),(.035,.018,.13)],[(.022,.008,.17),(.037,.008,.17)],[(.03,.002,.2),(.045,.002,.205)]],BRASS,.002)
    rod(r,"pencil",(.13,.006,-.1),(.15,.006,.07),.005,AMBER if False else BRASS,6)
    drum(r,"can",-.17,-.06,0,.05,.034,ALLOY,14); form(r,"wax",-.17,-.06,[(.044,.03,.03,0),(.052,.026,.026,0)],PAPER,10); form(r,"flame",-.17,-.06,[(.055,.003,.003,0),(.068,.008,.008,0),(.09,.002,.002,0)],AMBER,7)


@model((.4,.3,1),900)
def fav_dish(r):
    # Spodek dla kota: „nie moje” śrubki, żeby nie brał następnych.
    drum(r,"dish",0,0,0,.018,.05,CREAM,18,.085); ring(r,"rim",0,.018,0,.085,.003,NAVY,"y",18)
    for i in range(6):
        a = i*1.1; x,z = .035*cos(a),.03*sin(a)
        rod(r,"nut",(x,.018,z),(x,.027,z),.011,(STEEL,BRASS,RUST)[i%3],6)


@model((.4,.15,1),1500)
def fav_bandage(r):
    # Opaska na worku treningowym: środek pierścienia na y = 0,14, promień 0,3, z kokardą od frontu.
    for k,(y,a) in enumerate(((-.05,.05),(0,-.04),(.045,.03))):
        n = 24
        rows = []
        for v in (-1,1):
            rows.append([((.303+.003*k)*cos(tau*i/n),y+v*.033+a*sin(tau*i/n)*.6,(.303+.003*k)*sin(tau*i/n)) for i in range(n+1)])
        blanket(r,"wrap",rows,(CREAM,PAPER,CREAM)[k],.006)
    for s in SIDES:
        blanket(r,"bow",[[(0,-.012,.312),(0,.014,.312)],[(s*.05,.012,.33),(s*.05,.05,.33)],[(s*.09,-.004,.32),(s*.09,.036,.32)],[(s*.04,-.02,.326),(s*.04,.006,.326)]],CREAM,.005)
        blanket(r,"tail",[[(s*.004,-.01,.316),(s*.024,-.01,.316)],[(s*.03,-.07,.32),(s*.05,-.066,.32)],[(s*.035,-.13,.314),(s*.058,-.125,.314)]],CREAM,.005)
    form(r,"knot",0,.318,[(-.014,.012,.01,0),(0,.018,.014,0),(.016,.01,.008,0)],PAPER,8)
    lift(r,.14)


@model((.3,.6,1),7000)
def floor_cables(r):
    # Wiązka na podłodze serwerowni: pięć kabli pod trzema mostkami, zapas zwinięty w pętlę, etykiety z taśmy. 7 m wzdłuż X.
    rng = random.Random(23)
    for i,(m,rad) in enumerate(((INK,.028),(NAVY,.02),(TILE,.016),(BRASS,.012),(INK,.018))):
        ph = rng.uniform(0,tau); off = -.12+i*.06
        pts = [(-3.5+7*k/28,rad+.002,off+.09*sin(k*.42+ph)*(1-abs(k-14)/22)+.05*sin(k*.2)) for k in range(29)]
        wire(r,pts,rad,m,6)
        for k in (5+i,17+i):
            a = pts[k]; b = pts[k+1]
            rod(r,"tape",a,(a[0]+(b[0]-a[0])*.28,a[1],a[2]+(b[2]-a[2])*.28),rad+.004,CREAM if i%2 else BRASS,7)
    for x,a in ((-2.2,4),(.35,-6),(2.6,3)):
        rows = [[(x+s*.17,y,z) for s in SIDES] for y,z in ((.004,-.36),(.07,-.22),(.074,.2),(.004,.34))]
        blanket(r,"bridge",rows,RUBBER,.01)
        for z in (-.24,.22): box(r,"stripe",x,.078,z,.3,.004,.035,BRASS)
    for k in range(3): ring(r,"loop",1.5+.02*k,.022+.03*k,.5,.2-.012*k,.015,NAVY,"y",14)
    wire(r,[(1.32,.02,.44),(1.1,.02,.25),(.95,.03,.08)],.015,NAVY,5); chunk(r,"plug",(1.72,.09,.52),(.09,.045,.055),(0,24,8),CREAM)


if __name__=="__main__":
    H.main()
