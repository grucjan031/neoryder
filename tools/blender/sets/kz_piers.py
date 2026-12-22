"""Zabudowy filarów nawy: każdy filar ma gospodarza. Środek modelu = oś `kz_pier`, przód +Z = peron.
Cokół ±0,66 do y 0,55, trzon ±0,53, kable z przodu do z 0,64. Metry glTF, Y w górę.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_piers.py -- [--only kz_pier_notices]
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
H.PREVIEWS = REPO/"artifacts/models/kz_piers"
model = H.model


def bench(r, s, mats):
    # Ławka przy boku filara: s = −1 zachód, 1 wschód.
    for z in (-.5,.5):
        beam(r,"leg",(s*1.18,0,z),(s*1.18,.42,z),.05,.05,DARK); beam(r,"arm",(s*.68,.4,z),(s*1.22,.4,z),.05,.05,DARK)
    for i,m in enumerate(mats): box(r,"slat",s*(.76+i*.125),.44,0,.115,.04,1.36,m,.008)


@model((.55,.3,1),9000)
def pier_bench(r):
    # Czytelnia: dwie ławki, skrzynki z książkami na trzonie i lampa z durszlaka.
    bench(r,-1,(WOOD,WOOD,TILE,WOOD)); bench(r,1,(WOOD,NAVY,WOOD,WOOD))
    rng = random.Random(9)
    cols = (TILE,NAVY,RUST,CREAM,WOOD,FABRIC,VIOLET,ALLOY)
    for s in SIDES:
        for y in (.98,1.36):
            x = s*.69
            for z in (-.42,.42): box(r,"end",x,y+.13,z,.28,.3,.025,WOOD)
            for dy in (0,.28): box(r,"plank",x,y+dy-.01,0,.28,.025,.86,WOOD)
            z = -.39
            while z<.34:
                w = rng.uniform(.028,.06); h = rng.uniform(.17,.24); m = cols[rng.randrange(len(cols)-(1 if rng.random()<.8 else 0))]
                if rng.random()<.14: z += .05; continue
                chunk(r,"book",(x+s*.0,y+.005+h/2,z+w/2),(.18,h,w),(rng.choice((0,0,0,9)),0,0),m)
                if rng.random()<.5: box(r,"label",x+s*.092,y+h*.7,z+w/2,.004,.03,w*.7,PAPER)
                z += w+.004
    # Koc, poduszka i książka odłożona grzbietem do góry.
    blanket(r,"throw",[[(1.0+.18*sin(k*.6)*.1+u*.24,.475+.02*sin(k+u*3)-(max(0,abs(v)-.0)*0),v) for u in (-1,-.4,.3,.9)]+[(1.27,.38-.02*sin(k),v),(1.275,.2+.03*sin(k*2),v)] for k,v in enumerate((-.6,-.45,-.3,-.15,-.02))],FABRIC,.014)
    chunk(r,"cushion",(-1.0,.5,-.38),(.36,.09,.36),(0,18,0),NAVY)
    for t in (-28,28): chunk(r,"open",(-.98+(.055 if t>0 else -.055),.49,.25),(.13,.008,.17),(0,0,-t),RUST)
    drum(r,"mug",-.86,.05,.46,.545,.036,CREAM,12); drum(r,"tea",-.86,.05,.53,.538,.031,WOOD,10)
    # Tablica czytelni na froncie i lampa.
    box(r,"board",0,1.55,.685,.86,.42,.03,WOOD,.008); box(r,"face",0,1.55,.702,.79,.35,.008,TILE)
    text(r,"CZYTELNIA",-.33,1.6,.708,.105,PAPER); text(r,"ODDAĆ PRZED KOŃCEM ŚWIATA",-.345,1.52,.708,.04,PAPER); text(r,"KARA: STRESZCZENIE",-.24,1.45,.708,.04,AMBER)
    wire(r,[(.3,1.8,.66),(.32,2.05,.8),(.12,2.12,1.0),(0,2.08,1.05)],.012,INK,6)
    form(r,"colander",0,1.05,[(1.9,.17,.17,0),(1.98,.15,.15,0),(2.06,.07,.07,0),(2.08,.02,.02,0)],ALLOY,16); drum(r,"bulb",0,1.05,1.88,1.94,.05,WHITE,12)


@model((.4,.25,1),11000)
def pier_charge(r):
    # Punkt ładowania Igi: wszystko, co ma baterię, wisi na jednej korbie.
    box(r,"board",0,1.35,.68,1.2,1.06,.035,DARK,.01); box(r,"trim",0,1.9,.7,1.24,.05,.06,RUST,.006)
    text(r,"1 KORBA = 1 GODZINA",-.47,1.79,.7,.07,AMBER)
    rng = random.Random(3)
    kinds = [(TILE,.09,.17),(NAVY,.11,.15),(CREAM,.085,.15),(RUST,.1,.13),(ALLOY,.08,.16)]
    for row in range(3):
        box(r,"ledge",0,1.44-row*.28,.76,1.12,.02,.13,WOOD,.004); beam(r,"lip",(-.56,1.465-row*.28,.82),(.56,1.465-row*.28,.82),.012,.025,STEEL)
        for i in range(5):
            m,w,h = kinds[(i*2+row*3)%5]; x = -.45+i*.225+rng.uniform(-.015,.015); y = 1.45-row*.28
            chunk(r,"radio",(x,y+h/2,.755),(w,h,.045),(-8,0,rng.uniform(-5,5)),m)
            box(r,"screen",x,y+h*.68,.787,w*.7,h*.26,.006,INK); 
            for k in range(2): box(r,"grille",x,y+h*(.2+.14*k),.79,w*.6,.006,.005,INK)
            led = GREEN if (i+row)%3 else AMBER
            if (i,row)!=(3,1): disc(r,x+w*.3,y+h*.9,.782,.007,.008,led,8)
            if (i+row)%2: rod(r,"antenna",(x-w*.35,y+h,.75),(x-w*.35-.01,y+h+.09,.745),.004,STEEL,4)
            # Kabel do listwy z boku; plączą się w warkocz.
            sx = .62; wire(r,[(x,y+.02,.79),(x+.02,y-.03,.84),((x+sx)/2,y-.05-.02*i,.845),(sx-.02,y-.02-.01*i,.77),(sx,1.0-.03*i,.7)],.0045,(INK,BRASS,NAVY,TILE,INK)[i],4)
    # Listwa, licznik, korba z siodełkiem od roweru.
    box(r,"strip",.6,1.05,.6,.1,.8,.1,CREAM,.012)
    for i in range(7): box(r,"socket",.6,.74+i*.1,.654,.05,.05,.008,INK)
    slab(r,"dynamo",.92,.62,.0,.42,.36,.5,.03,TILE); disc(r,.92,.8,.25,.13,.03,CREAM,18); wire(r,[(.92+.13*cos(a*tau/18),.8+.13*sin(a*tau/18),.284) for a in range(19)],.011,INK,5)
    strip(r,.92,.8,.286,.07,.075,.012,INK); box(r,"red",.92,.735,.284,.12,.02,.005,AMBER)
    for x in (.76,1.08): beam(r,"leg",(x,0,-.18),(x,.62,-.12),.045,.045,RUST); beam(r,"leg",(x,0,.2),(x,.62,.14),.045,.045,RUST)
    rod(r,"axle",(1.13,.8,0),(1.22,.8,0),.03,STEEL,10); beam(r,"crank",(1.2,.8,0),(1.2,1.02,.1),.03,.05,ALLOY); rod(r,"grip",(1.2,1.02,.1),(1.36,1.02,.1),.028,RUBBER,10)
    wire(r,[(.74,.9,.1),(.68,1.0,.35),(.62,.98,.56)],.02,INK,6)
    # Z lewej: wieszaki z czołówkami i lampką misia, która też ma prawo.
    for i,z in enumerate((-.32,0,.32)):
        rod(r,"hook",(-.54,1.6,z),(-.68,1.62,z),.01,STEEL,5)
        wire(r,[(-.64+.0*k,1.61-.13*(1-cos(k*tau/12))/1.0*.9,z+.075*sin(k*tau/12)) for k in range(13)],.011,(NAVY,RUST,TILE)[i],5)
        box(r,"lamp",-.67,1.38,z,.05,.055,.07,DARK,.008); rod(r,"lens",(-.695,1.38,z),(-.703,1.38,z),.022,(BLUE,AMBER,BLUE)[i],12)
    form(r,"bear",-.86,.1,[(.0,.1,.09,0),(.12,.12,.11,0),(.24,.07,.07,0),(.28,.09,.085,0),(.38,.09,.085,0),(.43,.04,.04,0)],WOOD,12)
    for s in SIDES:
        rod(r,"ear",(-.86+s*.07,.42,.1),(-.86+s*.07,.42,.13),.032,WOOD,10); rod(r,"paw",(-.86+s*.1,.17,.12),(-.86+s*.13,.1,.21),.034,WOOD,8); disc(r,-.86+s*.03,.35,.183,.009,.006,INK,6)
    disc(r,-.86,.17,.208,.04,.012,AMBER,14); wire(r,[(-.95,.14,.05),(-.8,.02,.4),(-.3,.02,.72),(.3,.02,.74),(.58,.1,.7),(.6,.68,.66)],.007,INK,5)


@model((-.45,.25,1),12000)
def pier_garden(r):
    # Ogródek z puszek: rynny na trzonie, fioletowa świetlówka i konewka z lejka.
    rng = random.Random(21)
    def leaf(x,y,z,s,m):
        a = rng.uniform(0,tau); n = rng.choice((4,5,6))
        for i in range(n):
            t = a+tau*i/n; dx,dz = cos(t),sin(t); h = s*rng.uniform(.7,1.15)
            prism_pts = [(x,y,z),(x+dx*s*.45-dz*s*.2,y+h*.65,z+dz*s*.45+dx*s*.2),(x+dx*s*.8,y+h,z+dz*s*.8),(x+dx*s*.45+dz*s*.2,y+h*.65,z+dz*s*.45-dx*s*.2)]
            loft(r,"leaf",[[(p[0],p[1]+e,p[2]) for p in prism_pts] for e in (0,.006)],m)
    for s in SIDES:
        for i,y in enumerate((.95,1.32,1.69)):
            rod(r,"gutter",(s*.66,y,-.52),(s*.66,y-.015,.52),.075,(RUST,ALLOY,RUST)[i],12); rod(r,"soil",(s*.66,y+.045,-.5),(s*.66,y+.03,.5),.052,WOOD,10)
            for z in (-.36,.36): beam(r,"bracket",(s*.53,y-.08,z),(s*.7,y-.075,z),.03,.02,STEEL)
            for k in range(5): leaf(s*.66,y+.07,-.42+k*.21+rng.uniform(-.03,.03),rng.uniform(.09,.13),GREENERY)
        rod(r,"drip",(s*.66,.9,.5),(s*.66,.72,.52),.012,TILE,6)
        for k in range(3):
            z = -.42+k*.42; drum(r,"can",s*.86,z,0,.25+.05*(k%2),.105,(ALLOY,CREAM,TILE)[k],14); drum(r,"earth",s*.86,z,.23+.05*(k%2),.255+.05*(k%2),.095,WOOD,12); box(r,"label",s*.965,.13,z,.006,.09,.1,(AMBER,PAPER,RUST)[k])
            leaf(s*.86,.24+.05*(k%2),z,.2,GREENERY)
    # Front: półka z rozsadą w kubkach, świetlówka na drucie, tabliczka.
    box(r,"shelf",0,1.02,.76,1.1,.03,.2,WOOD,.006)
    for x in (-.45,.45): beam(r,"bracket",(x,.86,.66),(x,1.0,.82),.03,.02,STEEL)
    for i in range(7):
        x = -.45+i*.15; drum(r,"cup",x,.77,1.035,1.12,.042,(PAPER,CREAM,TILE)[i%3],10,.034); drum(r,"earth",x,.77,1.1,1.112,.036,WOOD,8); leaf(x,1.11,.77,rng.uniform(.05,.09),GREENERY)
    box(r,"hood",0,1.62,.8,1.16,.05,.16,DARK,.01); rod(r,"tube",(-.52,1.58,.8),(.52,1.58,.8),.022,VIOLET,10)
    for x in (-.5,.5): wire(r,[(x,1.64,.8),(x*.95,1.86,.66)],.006,STEEL,4)
    chunk(r,"sign",(0,.86,.79),(.62,.17,.012),(0,0,-2),PAPER); text(r,"NIE CZĘSTUJ SIĘ.",-.28,.88,.798,.055,INK,2); text(r,"TO DOPIERO SAŁATA",-.26,.81,.798,.045,INK,2)
    # Konewka i wąż na haku.
    form(r,"can",.62,.98,[(0,.12,.1,0),(.2,.12,.1,0),(.24,.09,.075,0)],TILE,14); beam(r,"spout",(.72,.08,.98),(.93,.3,1.0),.035,.035,TILE); rod(r,"rose",(.92,.29,1.0),(.95,.32,1.0),.045,BRASS,12)
    wire(r,[(.52,.2,.98),(.45,.3,.98),(.5,.4,.98),(.66,.36,.98),(.7,.24,.98)],.013,DARK,6)
    for k in range(3): wire(r,[(-.38+.13*cos(a*tau/14)*(1-.08*k),1.3+.15*sin(a*tau/14)*(1-.08*k),.69+.022*k) for a in range(15)],.013,AMBER if k==1 else TILE,6)


GREENERY = TILE


@model((.35,.2,1),11000)
def pier_notices(r):
    # Słup ogłoszeń: warstwy kartek na trzech bokach, sznurek, ołówek i lampka na klipsie.
    rng = random.Random(33)
    box(r,"cork",0,1.46,.68,1.14,1.1,.03,WOOD,.008)
    for y in (.89,2.03): box(r,"rail",0,y,.69,1.2,.05,.05,RUST,.006)
    for s in SIDES: box(r,"rail",s*.58,1.46,.69,.045,1.12,.05,RUST,.006); box(r,"cork",s*.55,1.46,0,.03,1.0,.9,WOOD,.006)
    def sheet(x,y,w,h,m,rot,lines,size=.045,ink=INK,z=.7):
        chunk(r,"sheet",(x,y,z),(w,h,.005),(0,0,rot),m); disc(r,x,y+h*.42,z+.003,.011,.01,(AMBER,BLUE,VIOLET,BRASS)[rng.randrange(4)],8)
        for i,l in enumerate(lines): text(r,l,x-w*.44,y+h*.22-i*size*1.32,z+.005,size,ink,-rot)
    # Tło ze starszych kartek, potem ogłoszenia, które da się przeczytać.
    for i in range(16): chunk(r,"old",(rng.uniform(-.44,.44),rng.uniform(1.04,1.88),.696+.0002*i),(rng.uniform(.14,.26),rng.uniform(.12,.24),.002),(0,0,rng.uniform(-12,12)),(CREAM,PAPER,FABRIC,CREAM)[i%4])
    sheet(-.33,1.78,.38,.27,PAPER,3,("ZGINĄŁ KOT.","KOT SIĘ ZNALAZŁ.","ZGINĘŁA RYBA."),.041)
    sheet(.15,1.83,.44,.19,CREAM,-2,("SPRZEDAM CISZĘ.","PYTAĆ GŁOŚNO: TADEK"),.036)
    sheet(.38,1.55,.3,.24,PAPER,5,("ODDAM","SKARPETY","(LEWE)"),.044)
    sheet(-.02,1.52,.36,.26,PAPER,-3,("KURS TAŃCA","CZWARTEK","PARTNER WŁASNY"),.036)
    sheet(-.38,1.41,.3,.28,CREAM,-5,("KTO WZIĄŁ","DRABINĘ,","NIECH ZEJDZIE"),.036)
    sheet(.28,1.23,.42,.22,PAPER,2,("ZEBRANIE ODWOŁANE,","BO WSZYSCY PRZYSZLI"),.034)
    sheet(-.18,1.14,.34,.2,PAPER,-1,("NIE KARMIĆ","GENERATORA"),.045)
    # Kartka z paskami do odrywania; zostały dwa.
    chunk(r,"offer",(-.46,1.07,.703),(.2,.14,.004),(0,0,2),CREAM); text(r,"ODWAGA",-.54,1.07,.707,.038,INK)
    for i in (0,3): chunk(r,"tab",(-.535+i*.05,.965,.703),(.034,.075,.003),(0,0,3*i-4),CREAM)
    for s in SIDES:
        for i in range(8):
            y,z = 1.12+.22*(i//2)+rng.uniform(-.03,.03),(-.2 if i%2 else .2)+rng.uniform(-.05,.05)
            chunk(r,"side",(s*(.568+.001*i),y,z),(.004,rng.uniform(.17,.25),rng.uniform(.2,.3)),(rng.uniform(-8,8),0,0),(PAPER,CREAM,FABRIC)[i%3])
            for k in range(3): box(r,"line",s*(.572+.001*i),y+.04-k*.04,z,.003,.007,.14-.03*k,INK)
    # Ołówek na sznurku, puszka z pinezkami, lampka na klipsie.
    wire(r,[(.52,1.0,.71),(.55,.8,.74),(.5,.62,.76)],.004,CREAM,4); rod(r,"pencil",(.5,.62,.76),(.47,.49,.77),.009,AMBER,6)
    box(r,"ledge",0,.86,.76,.7,.022,.16,WOOD,.004)
    for x,m in ((-.2,ALLOY),(.18,TILE)): drum(r,"tin",x,.77,.872,.95,.042,m,12)
    for i in range(4): rod(r,"stub",(.16+.015*i,.9,.76+.01*(i%2)),(.15+.022*i,1.0,.765),.006,(AMBER,BLUE,WOOD,VIOLET)[i],5)
    box(r,"clip",0,2.07,.7,.07,.08,.07,DARK,.008); wire(r,[(0,2.1,.7),(0,2.28,.78),(0,2.26,.98)],.013,STEEL,6)
    form(r,"shade",0,1.04,[(2.12,.13,.1,0),(2.2,.1,.08,0),(2.27,.045,.045,0)],TILE,14); drum(r,"bulb",0,1.04,2.1,2.15,.045,WHITE,12)
    # Stołek dla tych, którzy piszą długo.
    drum(r,"seat",.95,.35,.42,.47,.17,NAVY,16)
    for a in (.5,2.6,4.7): beam(r,"leg",(.95+.05*cos(a),.42,.35+.05*sin(a)),(.95+.17*cos(a),0,.35+.17*sin(a)),.03,.03,STEEL)


@model((.4,.25,1),10000)
def pier_sink(r):
    # Umywalnia przy filarze: miedziane rury, dwa krany (oba zimne) i kubki z imionami.
    slab(r,"basin",0,.78,.86,1.12,.17,.42,.05,CREAM); slab(r,"well",0,.945,.86,.98,.008,.3,.03,TILE); drum(r,"plug",0,.86,.95,.956,.03,INK,12)
    for x in (-.46,.46): beam(r,"leg",(x,.0,.98),(x,.78,.98),.045,.045,RUST); beam(r,"arm",(x,.76,.66),(x,.76,1.0),.045,.04,RUST)
    rod(r,"waste",(0,.78,.86),(0,.32,.86),.03,ALLOY,10); drum(r,"bucket",0,.86,.0,.3,.17,NAVY,16,.2); drum(r,"water",0,.86,.26,.275,.18,BLUE,16)
    for x,m in ((-.24,BRASS),(.24,BRASS)):
        wire(r,[(x,1.18,.66),(x,1.24,.78),(x,1.2,.88),(x,1.13,.88)],.018,m,8); rod(r,"stem",(x,1.24,.72),(x,1.31,.72),.012,STEEL,6)
        for a in (0,pi/2): beam(r,"tap",(x-.05*cos(a),1.32,.72-.05*sin(a)),(x+.05*cos(a),1.32,.72+.05*sin(a)),.018,.018,TILE if x<0 else NAVY)
    for x,w in ((-.24,.2),(.24,.3)): box(r,"plate",x,1.1,.61,w,.1,.09,ALLOY,.006)
    text(r,"ZIMNA",-.31,1.08,.665,.045,INK); text(r,"TEŻ ZIMNA",.12,1.08,.665,.045,INK)
    wire(r,[(-.24,1.18,.655),(-.24,1.15,.62),(-.6,1.15,.6),(-.62,1.15,.2),(-.62,.7,.1),(-.72,.05,.05)],.022,BRASS,8); wire(r,[(.24,1.18,.655),(.24,1.12,.62),(.6,1.12,.6),(.62,1.12,.2),(.62,2.6,.1)],.022,BRASS,8)
    rod(r,"wheel",(-.65,.9,.12),(-.69,.9,.12),.07,RUST,12)
    # Lustro z trzech odłamków, półka z kubkami.
    box(r,"frame",0,1.74,.68,.86,.56,.03,WOOD,.008)
    for pts in ([(-.38,1.52),(-.06,1.5),(-.12,1.98),(-.39,1.97)],[(-.04,1.5),(.2,1.5),(.38,1.74),(-.09,1.98)],[(.22,1.5),(.39,1.5),(.39,1.72)],[(-.07,1.985),(.385,1.765),(.385,1.98)]): prism(r,"glass",pts,"z",.695,.7,ALLOY)
    for a,b in (((-.3,1.9),(-.2,1.7)),((.1,1.85),(.2,1.65))): strip(r,a[0],a[1],.702,b[0]-a[0],b[1]-a[1],.014,PAPER,.002)
    box(r,"shelf",0,1.42,.76,1.0,.024,.16,WOOD,.005)
    names = ("TEO","OLA","STAŚ","RUDY","NINA")
    for i,n in enumerate(names):
        x = -.4+i*.2; m = (TILE,VIOLET,NAVY,RUST,CREAM)[i]; drum(r,"cup",x,.77,1.432,1.53,.045,CREAM if m!=CREAM else TILE,12); box(r,"name",x,1.48,.817,.07,.035,.006,PAPER); text(r,n,x-.03,1.47,.821,.024,INK)
        beam(r,"brush",(x+.01,1.45,.77),(x+.04,1.62,.765),.01,.008,m); box(r,"bristle",x+.042,1.62,.778,.014,.035,.018,PAPER)
    rod(r,"lamp",(-.3,2.1,.74),(.3,2.1,.74),.026,WHITE,10); box(r,"holder",0,2.13,.71,.72,.05,.06,DARK,.008)
    # Mydło na sznurku, ręcznik i tarka.
    wire(r,[(.5,1.42,.8),(.52,1.2,.84),(.51,1.02,.86)],.005,INK,4); chunk(r,"soap",(.51,.99,.86),(.09,.05,.06),(0,20,8),AMBER if False else CREAM)
    rod(r,"rail",(-.62,1.5,-.3),(-.62,1.5,.36),.012,STEEL,6)
    blanket(r,"towel",[[(-.6,.98+.01*sin(k),z),(-.605,1.49,z),(-.63,1.52,z),(-.655,1.49,z),(-.66+.012*sin(k*1.4),.86+.015*sin(k),z)] for k,z in enumerate((-.24,-.12,0,.12,.24))],TILE,.01)
    for y in (.95,1.0): beam(r,"stripe",(-.672,y,-.24),(-.672,y,.24),.012,.006,CREAM)
    box(r,"board",.78,.32,.35,.03,.6,.36,WOOD,.006)
    for i in range(8): rod(r,"ridge",(.8,.16+i*.05,.22),(.8,.16+i*.05,.48),.012,ALLOY,6)


@model((.35,.2,1),7000)
def pier_growth(r):
    # Miarka: Ola i Staś rosną, reszta twierdzi, że też.
    box(r,"plank",-.12,1.18,.68,.3,2.1,.03,WOOD,.008); box(r,"edge",-.25,1.18,.698,.035,2.06,.008,AMBER)
    for i in range(21): box(r,"tick",-.2 if i%5 else -.17,.18+i*.1,.7,.07 if i%5 else .13,.01,.006,INK)
    for i,n in ((5,"50"),(10,"1M"),(15,"1,5"),(20,"2M")): text(r,n,-.095,.165+i*.1,.698,.06,INK)
    marks = ((1.02,"STAŚ, MAJ",AMBER),(1.07,"STAŚ, WCZORAJ",AMBER),(1.21,"OLA, MAJ",VIOLET),(1.265,"OLA, DZIŚ",VIOLET),(1.62,"HELA (NIE MIERZYĆ)",TILE),(1.79,"TEO W CZAPCE",NAVY),(1.71,"TEO",NAVY),(1.93,"WITEK SKACZE",RUST))
    for y,t,m in marks:
        chunk(r,"flag",(.33,y,.69),(.56,.048,.008),(0,0,0),PAPER if m!=NAVY else CREAM); box(r,"line",-.02,y,.704,.2,.014,.006,m); text(r,t,.07,y-.014,.696,.036,INK)
    disc(r,-.12,2.2,.69,.1,.02,AMBER,16)
    for i in range(8): a=tau*i/8; strip(r,-.12+.12*cos(a),2.2+.12*sin(a),.7,.05*cos(a),.05*sin(a),.018,AMBER,.006)
    for x in (-.155,-.085): disc(r,x,2.22,.712,.012,.006,INK,8)
    wire(r,[(-.16,2.17,.714),(-.12,2.15,.714),(-.08,2.17,.714)],.006,INK,4)
    # Skrzynka do stania, deska nad głowę na sznurku, wiaderko kredy.
    slab(r,"step",-.12,0,.88,.52,.14,.34,.02,NAVY); text(r,"PIĘTY!",-.3,.04,1.052,.07,PAPER)
    wire(r,[(.02,2.28,.68),(.1,1.6,.76),(.16,.72,.8)],.005,CREAM,4); chunk(r,"ruler",(.2,.7,.8),(.3,.06,.025),(0,0,-12),RUST)
    drum(r,"bucket",.5,.86,0,.17,.085,ALLOY,14,.1); 
    for i in range(5): rod(r,"chalk",(.46+.02*i,.1,.86+.02*(i%2)),(.44+.03*i,.23,.86+.03*(i%3-1)),.011,(PAPER,AMBER,BLUE,VIOLET,GREEN)[i],6)
    # Rysunki kredą na trzonie z boku: pociąg i słońce.
    for s in SIDES:
        for k,(z0,y0,z1,y1) in enumerate(((-.3,.95,.3,.95),(.3,.95,.3,1.2),(.3,1.2,-.3,1.2),(-.3,1.2,-.3,.95),(-.3,1.35,.0,1.5),(.0,1.5,.3,1.38))): beam(r,"chalk",(s*.533,y0,z0),(s*.533,y1,z1),.014,.004,(PAPER,PAPER,PAPER,PAPER,BLUE,BLUE)[k])
        for z in (-.18,0,.18): beam(r,"chalk",(s*.533,1.04,z-.04),(s*.533,1.12,z-.04),.05,.004,AMBER)


if __name__=="__main__":
    H.main()
