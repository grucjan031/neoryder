"""Elementy budowlane Kamiennej: barierki, słupy, okładziny, okna, świetliki, świetlówki, szyld, krata, stanowiska.
Metry glTF, Y w górę, przód +Z. AABB: środek x = z = 0 (o ile opis nie mówi inaczej), spód y = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_build.py -- [--only kz_rail] [--no-preview]
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge, knob, spark, pull, fan,
    lettering, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN, STONE, RUBBER, RUST,
    CREAM, BRASS, NAVY, PAPER, WOOD, TILE, GLASS, FABRIC, blanket,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_build"
model = H.model
TONES = (("amber",AMBER),("blue",BLUE),("violet",VIOLET),("white",WHITE))


def toned(name, build, view, budget, tones=TONES):
    for tone,mat in tones:
        def make(r, mat=mat): build(r,mat)
        make.__name__ = f"{name}_{tone}"
        model(view,budget)(make)


def tube_lamp(r, lens):
    # Świetlówka warsztatowa 1,3 m na dwóch łańcuchach; żarówki w y ≈ 0,05, mocowanie w y = 0,95.
    prism(r,"hood",[(-.19,.06),(-.12,.17),(.12,.17),(.19,.06),(.17,.06),(.105,.15),(-.105,.15),(-.17,.06)],"x",-.63,.63,DARK)
    box(r,"ballast",0,.2,0,.5,.07,.13,ALLOY,.012)
    for i in range(5):
        box(r,"fin",-.18+i*.09,.245,0,.02,.03,.12,INK)
    for z in SIDES:
        rod(r,"tube",(-.56,.075,z*.075),(.56,.075,z*.075),.027,lens,10)
        for x in SIDES:
            rod(r,"cap",(x*.56,.075,z*.075),(x*.61,.075,z*.075),.034,STEEL,10)
    for x in SIDES:
        box(r,"end",x*.625,.11,0,.03,.12,.36,ALLOY,.008)
        for i in range(8):
            y = .2+i*.092
            a = i%2
            wire(r,[(x*.42+(.022*cos(t*tau/6) if a else 0),y+.05*sin(t*tau/6)+.03,(0 if a else .022*cos(t*tau/6))) for t in range(7)],.007,STEEL,4)
        disc(r,x*.42,.93,-.02,.03,.04,ALLOY,8)
    for i in range(7):
        x = -.54+i*.18
        wire(r,[(x,.06,-.17),(x,.012,-.08),(x,0,0),(x,.012,.08),(x,.06,.17)],.006,STEEL,4)
    for z in SIDES:
        rod(r,"guard",(-.6,.012,z*.08),(.6,.012,z*.08),.006,STEEL,4)
    wire(r,[(.12,.24,0),(.2,.4,.02),(.36,.62,-.02),(.42,.93,0)],.012,INK,5)


toned("tube",tube_lamp,(.6,-.25,1),2600,TONES+(("off",ALLOY),))


@model((.4,.35,1),1500)
def rail(r):
    # Moduł 2 m: pochwyt z rury, dwie poprzeczki, blacha przypodłogowa, słupki na stopach. Oś w z = 0.
    rod(r,"hand",(-1,1.06,0),(1,1.06,0),.036,BRASS,10)
    for y in (.4,.73):
        rod(r,"mid",(-1,y,0),(1,y,0),.02,STEEL,7)
    box(r,"toe",0,.075,0,2,.14,.014,ALLOY)
    for x in (-.96,.04):
        rod(r,"post",(x,0,0),(x,1.04,0),.03,ALLOY,8)
        box(r,"foot",x,.012,0,.17,.024,.15,DARK,.006)
        for s in SIDES:
            rod(r,"nut",(x+s*.056,.02,.045),(x+s*.056,.045,.045),.014,STEEL,6)
        rod(r,"sleeve",(x,1.0,0),(x,1.03,0),.044,DARK,8)
        rod(r,"weld",(x-.07,1.06,0),(x+.07,1.06,0),.041,RUST,10)
        for y in (.4,.73):
            rod(r,"joint",(x-.045,y,0),(x+.045,y,0),.029,DARK,8)
        prism(r,"gusset",[(x,.02),(x+.11,.02),(x,.17)],"z",-.006,.006,ALLOY)
    # Otarty odcinek pochwytu i owinięta taśma.
    rod(r,"tape",(.42,1.06,0),(.62,1.06,0),.039,RUBBER,10)


def column(r, h):
    # Dwuteownik z blachą podstawy, przewiązkami, śrubami i głowicą.
    for s in SIDES:
        box(r,"flange",0,h/2,s*.13,.28,h-.06,.024,RUST)
    box(r,"web",0,h/2,0,.024,h-.06,.24,RUST)
    box(r,"base",0,.02,0,.44,.04,.42,ALLOY,.008)
    box(r,"cap",0,h-.02,0,.46,.04,.42,ALLOY,.008)
    for x in SIDES:
        for z in SIDES:
            rod(r,"anchor",(x*.17,.03,z*.165),(x*.17,.09,z*.165),.02,STEEL,6)
            prism(r,"knee",[(x*.02,.04),(x*.2,.04),(x*.02,.3)],"z",z*.13-.008,z*.13+.008,ALLOY)
            prism(r,"knee",[(x*.02,h-.04),(x*.22,h-.04),(x*.02,h-.36)],"z",z*.13-.008,z*.13+.008,ALLOY)
    n = max(2,int(h/1.3))
    for i in range(1,n+1):
        y = h*i/(n+1)
        for x in SIDES:
            box(r,"batten",x*.075,y,0,.13,.09,.236,DARK)
            for z in SIDES:
                disc(r,x*.09,y,z*.143,.015,z*.014,STEEL,6)
    # Przewód i puszka: słup jest też częścią instalacji.
    rod(r,"conduit",(.09,.1,.17),(.09,h-.1,.17),.017,INK,6)
    panel(r,"box",.06,1.35,.18,.16,.22,.07,.012,ALLOY)
    panel(r,"cover",.06,1.35,.219,.12,.17,.012,.008,DARK)
    disc(r,.06,1.39,.225,.014,.01,AMBER,8)
    for y in (.7,2.2,h-.6):
        box(r,"clip",.09,y,.165,.07,.03,.03,STEEL)


for size in (3.2,4.2,5.25):
    def make_column(r, size=size): column(r,size)
    make_column.__name__ = f"column_{str(size).replace('.','')}"
    model((.6,.2,1),2200)(make_column)


def bay(r, box_too):
    # Przęsło okładziny 2 × 3 m; tył w z = 0. Falista blacha co 0,125 m, więc moduły można nakładać.
    n = 16
    prof = []
    for i in range(n+1):
        x = -1+i*.125
        prof += [(x-.03,.012),(x-.018,.036),(x+.018,.036),(x+.03,.012)]
    prof = [(max(-1,min(1,x)),z) for x,z in prof]
    prism(r,"sheet",[(x,z) for x,z in prof]+[(1,0),(-1,0)],"y",.18,1.22,ALLOY)
    box(r,"skirt",0,.1,.045,2,.2,.09,INK,.012)
    box(r,"belt",0,1.31,.05,2,.16,.1,RUST,.01)
    box(r,"lip",0,1.4,.045,2,.025,.12,STEEL)
    for i in range(8):
        disc(r,-.875+i*.25,1.31,.1,.018,.014,STEEL,6)
    # Słupek w lewym końcu: ceownik z żebrami i śrubami.
    for s in SIDES:
        box(r,"channel",-.88+s*.09,1.5,.08,.022,3,.14,RUST)
    box(r,"channel",-.88,1.5,.022,.18,3,.03,RUST)
    for i in range(6):
        y = .35+i*.5
        box(r,"rib",-.88,y,.07,.16,.02,.11,DARK)
    for y in (.06,1.62,2.9):
        box(r,"plate",-.88,y,.155,.24,.1,.014,ALLOY)
        for s in SIDES:
            disc(r,-.88+s*.085,y,.16,.014,.012,STEEL,6)
    # Korytko i dwa przewody pod stropem, zejście do puszki.
    box(r,"tray",0,2.62,.07,2,.03,.14,DARK)
    box(r,"tray",0,2.67,.138,2,.08,.014,ALLOY)
    for i,rad in enumerate((.024,.017,.02)):
        rod(r,"cable",(-1,2.665,.03+i*.036),(1,2.665,.03+i*.036),rad,(INK,RUBBER,NAVY)[i],6)
    if not box_too:
        return
    wire(r,[(.42,2.66,.08),(.42,2.5,.1),(.42,1.98,.06)],.014,INK,6)
    panel(r,"junction",.42,1.84,.05,.22,.28,.09,.02,ALLOY)
    panel(r,"cover",.42,1.84,.1,.17,.22,.014,.014,DARK)
    disc(r,.42,1.9,.106,.016,.012,GREEN,8)
    box(r,"tag",.42,1.78,.11,.1,.04,.006,PAPER)


@model((.3,.12,1),1600)
def wall_bay(r): bay(r,True)


@model((.3,.12,1),1600)
def wall_bay_plain(r): bay(r,False)


def window(r, lens):
    # Okno mieszkania 1,2 × 0,95 m: rama, krzywe żaluzje, parapet z doniczką; tył w z = 0.
    panel(r,"frame",0,.55,.04,1.24,.98,.08,.03,DARK)
    panel(r,"pane",0,.55,.075,1.06,.8,.02,.012,lens)
    box(r,"mullion",.12,.55,.095,.035,.8,.035,ALLOY)
    box(r,"transom",0,.72,.095,1.06,.03,.035,ALLOY)
    for i in range(5):
        beam(r,"slat",(-.52,.92-i*.045,.105),(.1,.92-i*.045-(.05 if i==4 else 0),.105),.03,.006,CREAM)
    box(r,"sill",0,.035,.13,1.36,.05,.24,ALLOY,.01)
    for x in SIDES:
        box(r,"bracket",x*.5,.0,.1,.03,.03,.18,DARK)
        bolts(r,x*.58,.55,.08,0.001,.42,.012)
    drum(r,"pot",-.4,.16,.06,.2,.06,RUST,10,.075)
    for i in range(7):
        a = i*2.4
        wire(r,[(-.4,.19,.16),(-.4+.05*cos(a),.29,.16+.04*sin(a)),(-.4+.13*cos(a),.31+.02*(i%3),.16+.07*sin(a))],.011,TILE,4)
    drum(r,"can",.42,.16,.06,.17,.033,STEEL,10)
    box(r,"awn",0,1.08,.12,1.3,.02,.24,RUST)
    for x in SIDES:
        rod(r,"stay",(x*.6,.98,.05),(x*.6,1.07,.22),.01,STEEL,5)


toned("window",window,(.5,.2,1),2600,TONES+(("dark",INK),))


def far_window(r, lens):
    # Podwójne okno techniczne wysoko w ścianie: kraty, gzyms, zacieki; tył w z = 0.
    for s in SIDES:
        x = s*.5
        panel(r,"reveal",x,.6,.05,.86,1.12,.1,.03,STONE)
        panel(r,"pane",x,.6,.09,.68,.92,.03,.01,lens)
        for i in range(4):
            rod(r,"bar",(x-.24+i*.16,.14,.14),(x-.24+i*.16,1.06,.14),.014,INK,6)
        for y in (.36,.84):
            box(r,"cross",x,y,.135,.72,.03,.02,INK)
    box(r,"sill",0,.03,.11,2.1,.07,.24,STONE,.015)
    box(r,"head",0,1.2,.09,2.1,.09,.2,STONE,.015)


toned("vent_window",far_window,(.4,-.2,1),1400,(("blue",BLUE),("violet",VIOLET)))


def _skylight(r, sky):
    # Szyb wentylacyjny 3,2 × 3,2 m: rama, krata, świecące niebo nad nią, wiatrak i zwisające korzenie kabli.
    for s in SIDES:
        box(r,"rim",s*1.52,.32,0,.18,.46,3.2,RUST,.02)
        box(r,"rim",0,.32,s*1.52,2.86,.46,.18,RUST,.02)
        box(r,"flange",s*1.56,.12,0,.34,.05,3.3,ALLOY)
        box(r,"flange",0,.12,s*1.56,2.8,.05,.34,ALLOY)
    box(r,"sky",0,.58,0,2.86,.03,2.86,sky)
    for i in range(9):
        x = -1.24+i*.31
        box(r,"slat",x,.2,0,.035,.14,2.9,DARK)
    for z in (-.95,0,.95):
        rod(r,"tie",(-1.44,.2,z),(1.44,.2,z),.018,STEEL,6)
    for i in range(20):
        rod(r,"bolt",(1.56*(1 if i%4<2 else -1),.075,-1.4+.147*i),(1.56*(1 if i%4<2 else -1),.11,-1.4+.147*i),.024,STEEL,6)
    drum(r,"hub",.1,.1,.34,.5,.17,INK,12)
    for i in range(5):
        a = tau*i/5+.3
        c,q = cos(a),sin(a)
        beam(r,"blade",(.1+.16*c,.42,.1+.16*q),(.1+1.15*c,.42,.1+1.15*q),.3,.018,ALLOY,up=(0,1,0) if i%2 else (.2,1,.2))
    wire(r,[(1.3,.2,1.2),(1.2,.0,1.1),(1.05,.05,.8),(.9,.2,.7)],.03,INK,6)


@model((.4,-.7,.6),5200)
def skylight(r): _skylight(r, BLUE)


@model((.4,-.7,.6),5200)
def skylight_dawn(r): _skylight(r, WHITE)


@model((.5,.1,1),5200)
def sign_frame(r):
    # Rama szyldu stacji 7,6 × 1,9 m: czarna tablica z rzędami żarówek; neon wchodzi na z = 0,12.
    panel(r,"board",0,.95,0,7.4,1.66,.12,.12,INK)
    for y in (.05,1.85):
        rod(r,"rail",(-3.8,y,0),(3.8,y,0),.05,RUST,10)
    for x in SIDES:
        rod(r,"rail",(x*3.8,.05,0),(x*3.8,1.85,0),.05,RUST,10)
        rod(r,"rail",(x*3.55,.05,0),(x*3.55,1.85,0),.03,STEEL,8)
    for i in range(22):
        x = -3.36+i*.32
        for y in (.16,1.74):
            disc(r,x,y,.055,.036,.02,BRASS,8)
            disc(r,x,y,.07,.024,.035,INK if i in (4,13) else AMBER,8)
    for x in (-3,-1,1,3):
        box(r,"back",x,.95,-.1,.09,1.8,.09,DARK)
        for y in (.2,1.7):
            disc(r,x,y,-.15,.022,-.02,STEEL,6)
    for x in SIDES:
        box(r,"lug",x*2.9,1.95,0,.16,.16,.05,ALLOY,.01)
        for i in range(3):
            wire(r,[(x*2.9+(.05*cos(t*tau/8) if i%2 else 0),2.1+i*.13+.08*sin(t*tau/8),(0 if i%2 else .05*cos(t*tau/8))) for t in range(9)],.014,STEEL,5)
    wire(r,[(3.6,.95,-.1),(3.9,1.1,-.12),(3.95,1.9,-.08),(3.7,2.3,0)],.022,INK,6)


@model((.5,.8,.8),9500)
def floor_grate(r):
    # Krata 8 × 5 m nad kanałem kablowym. Wierzch y = 0,06; pod prętami bursztynowe żyły i rury.
    box(r,"pit",0,.005,0,7.9,.01,4.9,INK)
    for s in SIDES:
        box(r,"edge",0,.035,s*2.44,8,.07,.12,BRASS,.008)
        box(r,"edge",s*3.94,.035,0,.12,.07,4.76,BRASS,.008)
    for i in range(1,32):
        box(r,"bar",-4+i*.25,.045,0,.03,.03,4.8,STEEL if i%8 else ALLOY)
    for i in range(1,20):
        box(r,"rib",0,.035,-2.5+i*.25,7.8,.03,.018,DARK)
    for x in (-2,0,2):
        box(r,"joist",x,.046,0,.12,.03,4.8,ALLOY)
        for z in (-2.2,-.8,.8,2.2):
            rod(r,"bolt",(x,.05,z),(x,.068,z),.03,DARK,6)
    for z,rad,m in ((-1.7,.02,AMBER),(-1.55,.012,AMBER),(-.4,.016,AMBER),(.55,.02,AMBER),(.7,.012,AMBER),(1.85,.016,AMBER)):
        wire(r,[(-3.8+i*.63,.014,z+.09*sin(i*1.7+z)) for i in range(13)],rad,m,5)
    for z in (-1.05,.05,1.3):
        rod(r,"pipe",(-3.85,.012,z),(3.85,.012,z),.02,RUST,6)


@model((-.6,.25,1),7000)
def range_terminal(r):
    # Pulpit poligonu: skośna klawiatura, trzy ekrany, licznik trafień, dźwignia toru i miska na łuski.
    slab(r,"plinth",0,0,0,1.8,.12,.8,.05,INK)
    box(r,"body",0,.5,-.06,1.64,.78,.6,NAVY,.03)
    for x in (-.52,0,.52):
        panel(r,"door",x,.48,.245,.46,.62,.03,.02,ALLOY)
        pull(r,x+.14,.62,.262,.12)
        for k in range(5):
            box(r,"vent",x-.04,.28+k*.035,.264,.24,.014,.01,INK)
    box(r,"desk",0,.91,.02,1.74,.07,.8,DARK,.02)
    for i in range(3):
        for j in range(9):
            box(r,"key",-.62+j*.075,.955,.12+i*.075,.058,.022,.056,CREAM if (i*j)%7 else AMBER,.005)
    for i in range(4):
        knob(r,.26+i*.13,1.02,-.19,i*.9-1,.034)
    box(r,"stalk",0,1.2,-.26,1.5,.5,.1,ALLOY,.02)
    for x,w,m in ((-.52,.5,BLUE),(.06,.52,AMBER),(.56,.36,GREEN)):
        panel(r,"screen",x,1.36,-.2,w,.44,.09,.03,INK)
        panel(r,"glass",x,1.36,-.15,w-.07,.36,.012,.02,NAVY)
        for k in range(5):
            strip(r,x-w*.36,1.24+k*.055,-.14,w*(.3+.12*((k*3)%5)),0,.018,m,.004)
    for t in range(3):
        a = .03+.045*t
        wire(r,[(-.52+a*cos(k*tau/12),1.38+a*sin(k*tau/12),-.135) for k in range(13)],.005,WHITE,4)
    rod(r,"lever",(.72,.94,.1),(.72,1.16,.22),.018,STEEL,8)
    rod(r,"grip",(.66,1.16,.22),(.78,1.16,.22),.03,AMBER,10)
    drum(r,"bowl",-.72,.3,.945,1.0,.1,STEEL,14,.13)
    for i in range(9):
        a = i*2.4
        rod(r,"case",(-.72+.06*cos(a),.99,.3+.06*sin(a)),(-.72+.06*cos(a)+.03,1.01+.01*(i%3),.3+.06*sin(a)+.02),.009,BRASS,6)
    drum(r,"beacon",.76,-.3,1.45,1.56,.05,AMBER,12,.035)
    wire(r,[(-.8,1.2,-.3),(-.95,1.0,-.32),(-.92,.3,-.34),(-.8,.06,-.3)],.024,INK,6)


@model((.4,.4,1),6500)
def album_table(r):
    # Stół klasera, blat w y = 0,82: stare drzwi na kozłach z nóg wagonowych, lampka i drobiazgi przy krawędziach.
    for i in range(5):
        box(r,"plank",0,.785,-.32+i*.16,1.72,.07,.152,WOOD,.01)
    for x in SIDES:
        box(r,"batten",x*.6,.73,0,.09,.045,.76,RUST)
        for z in SIDES:
            beam(r,"leg",(x*.62,.73,z*.28),(x*.74,.02,z*.36),.055,.055,ALLOY)
            box(r,"shoe",x*.745,.02,z*.362,.1,.04,.1,INK,.008)
        rod(r,"rung",(x*.7,.25,-.33),(x*.7,.25,.33),.02,STEEL,7)
        for z in (-.24,.24):
            rod(r,"screw",(x*.6,.82,z),(x*.6,.828,z),.018,STEEL,6)
    rod(r,"stretcher",(-.7,.25,0),(.7,.25,0),.02,STEEL,7)
    drum(r,"base",.68,-.26,.82,.85,.09,INK,14)
    wire(r,[(.68,.85,-.26),(.72,1.05,-.28),(.62,1.25,-.2),(.5,1.3,-.12)],.014,BRASS,7)
    drum(r,"shade",.47,-.1,1.2,1.31,.09,TILE,14,.035)
    drum(r,"bulb",.47,-.1,1.195,1.22,.045,WHITE,10)
    drum(r,"glass",-.72,.24,.82,.93,.036,GLASS,12)
    for i,(w,d,m) in enumerate(((.24,.17,NAVY),(.21,.16,CREAM),(.22,.15,RUST))):
        slab(r,"book",-.64,.82+i*.035,-.2,w,.033,d,.01,m)
    for i in range(4):
        x = .3+.1*i
        box(r,"photo",x,.823,.28-.03*(i%2),.085,.004,.11,PAPER)
        box(r,"print",x,.8265,.285-.03*(i%2),.066,.003,.07,DARK)
    drum(r,"loupe",.12,.27,.82,.832,.05,STEEL,14)
    rod(r,"loupe",(.15,.828,.3),(.24,.828,.36),.01,INK,6)


@model((.5,-.2,1),3200)
def bag_hoist(r):
    # Wysięgnik worka na ścianie (tył z = 0): belka 1,1 m, zastrzał, bloczek i łańcuch do wysokości haka.
    for y in (.15,.75):
        box(r,"plate",0,y,.02,.34,.24,.04,ALLOY,.01)
        bolts(r,0,y,.04,.12,.08,.018)
    box(r,"boom",0,.8,.55,.1,.13,1.1,RUST,.01)
    beam(r,"strut",(0,.16,.05),(0,.74,.72),.07,.07,RUST)
    box(r,"stop",0,.8,1.09,.14,.17,.03,STEEL)
    rod(r,"axle",(-.1,.68,.92),(.1,.68,.92),.02,STEEL,8)
    rod(r,"sheave",(-.03,.68,.92),(.03,.68,.92),.075,BRASS,14)
    for s in SIDES:
        box(r,"cheek",s*.05,.7,.92,.014,.2,.12,DARK)
    for i in range(6):
        wire(r,[((.02*cos(t*tau/6) if i%2 else 0),.56-i*.09+.055*sin(t*tau/6),.92+(0 if i%2 else .02*cos(t*tau/6))) for t in range(7)],.008,STEEL,4)
    wire(r,[(.08,.68,.92),(.12,.3,.6),(.1,.05,.12)],.012,CREAM,5)


if __name__=="__main__":
    H.main()
