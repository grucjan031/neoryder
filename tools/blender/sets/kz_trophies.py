"""Pamiątki do gablot w śluzie: po jednej na trofeum fabularne i zlecenie (`src/data/hub/trophies.json`).
Ok. 0,34 m szerokości, spód y = 0, przód +Z. blender -b ... -P tools/blender/sets/kz_trophies.py -- [--only kz_trophy_brandt]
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
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, bolts, spark, blanket, gauge, fan, SIDES, STEEL, DARK,
    ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_trophies"
VIEW = (.35,.3,1)


def base(r, w=.34, m=WOOD):
    slab(r,"foot",0,0,0,w,.022,.17,.012,m); slab(r,"foot",0,.022,0,w-.03,.012,.145,.01,DARK)
    box(r,"plate",0,.013,.087,.12,.014,.006,BRASS); box(r,"line",0,.013,.091,.08,.003,.002,INK)


def easel(r, y=.034):
    for s in SIDES: rod(r,"leg",(s*.09,y,.03),(s*.03,y+.2,-.03),.005,BRASS,6)
    rod(r,"leg",(0,y,-.06),(0,y+.2,-.03),.005,BRASS,6); rod(r,"rest",(-.1,y+.02,.035),(.1,y+.02,.035),.005,BRASS,6)


@H.model(VIEW,1500)
def trophy_brandt(r):
    # Plakietka szefa ochrony odlewni, przestrzelona, na kawałku blachy z huty.
    base(r); chunk(r,"slab",(0,.18,-.01),(.26,.28,.02),(-8,0,2),RUST)
    form_pts = [(0,.105),(.075,.14),(.085,.235),(.05,.27),(0,.285),(-.05,.27),(-.085,.235),(-.075,.14)]
    prism(r,"shield",form_pts,"z",.012,.03,BRASS); prism(r,"inner",[(x*.78,(y-.195)*.78+.195) for x,y in form_pts],"z",.03,.036,NAVY)
    for i in range(3): box(r,"flame",(i-1)*.026,.19+.012*(i==1),.039,.014,.07+.03*(i==1),.006,AMBER)
    disc(r,.045,.235,.032,.013,.01,INK,10)
    for a in range(5): rod(r,"crack",(.045,.235,.043),(.045+.03*cos(a*1.3),.235+.03*sin(a*1.3),.04),.0015,INK,3)
    for s in SIDES: disc(r,s*.105,.3,.0,.009,.012,STEEL,6)


@H.model(VIEW,1500)
def trophy_lind(r):
    # Karta dostępu dr Lind na smyczy, zawieszona na kamertonie laboratoryjnym.
    base(r,m=NAVY); drum(r,"stem",-.07,0,.034,.12,.012,STEEL,10)
    for s in SIDES: box(r,"tine",-.07+s*.03,.235,0,.013,.21,.013,STEEL)
    box(r,"yoke",-.07,.128,0,.073,.022,.014,STEEL)
    wire(r,[(-.04,.33,.01),(.0,.36,.02),(.06,.31,.025),(.07,.26,.03)],.004,VIOLET,5); wire(r,[(-.04,.33,-.006),(.03,.34,.0),(.075,.3,.02),(.07,.26,.03)],.004,VIOLET,5)
    slab_y=.17
    panel(r,"card",.07,slab_y,.03,.115,.17,.008,.01,WHITE); box(r,"band",.07,slab_y+.065,.036,.115,.028,.004,VIOLET); box(r,"photo",.045,slab_y+.015,.036,.045,.055,.004,NAVY)
    disc(r,.045,slab_y+.025,.038,.012,.003,CREAM,10)
    for i in range(3): box(r,"line",.098,slab_y+.032-i*.014,.036,.035,.004,.003,INK)
    box(r,"chip",.045,slab_y-.045,.036,.022,.018,.004,BRASS); disc(r,.07,.262,.034,.006,.006,STEEL,8)


@H.model(VIEW,1700)
def trophy_orbis(r):
    # Naszywka z munduru dowódcy: wydarta razem z kawałkiem rękawa, przypięta w ramce.
    base(r); easel(r); panel(r,"frame",0,.2,.012,.28,.27,.018,.012,DARK); panel(r,"mat",0,.2,.022,.25,.24,.008,.006,CREAM)
    rng = random.Random(4); pts=[]
    for i in range(16):
        a=i*tau/16; k=rng.uniform(.082,.104); pts.append((k*cos(a),.2+k*sin(a)))
    prism(r,"cloth",pts,"z",.027,.033,NAVY); disc(r,0,.2,.033,.066,.005,ALLOY,20); disc(r,0,.2,.038,.056,.004,NAVY,20)
    ring=[(.04*cos(i*tau/18),.2+.017*sin(i*tau/18),.046) for i in range(19)]; wire(r,ring,.004,WHITE,4); disc(r,0,.2,.043,.012,.006,WHITE,12)
    for i in range(9): box(r,"stitch",-.06+.015*i,.125+.004*(i%2),.036,.008,.002,.002,AMBER)
    for s in SIDES: disc(r,s*.085,.265,.034,.006,.006,BRASS,8)


@H.model(VIEW,1500)
def trophy_executor(r):
    # Opaska z punktu kontrolnego na pękniętym kasku.
    base(r,.36); form(r,"helmet",0,-.005,[(.034,.09,.075,0),(.09,.105,.09,0),(.16,.1,.088,0),(.215,.07,.062,0),(.24,.02,.02,0)],INK,18)
    prism(r,"visor",[(-.085,.09),(.085,.09),(.075,.15),(-.075,.15)],"z",.066,.088,ALLOY); box(r,"slot",0,.122,.09,.13,.014,.006,AMBER)
    for a,b in (((.02,.215),(.045,.17)),((.045,.17),(.03,.15))): rod(r,"crack",(a[0],a[1],.066),(b[0],b[1],.09),.002,WHITE,3)
    ring=[]
    for i in range(15):
        a=-.4+i*(pi+.8)/14; ring.append([(.112*cos(a),.045,.02+.09*sin(a)),(.112*cos(a),.085,.02+.09*sin(a))])
    blanket(r,"armband",ring,CREAM,.005)
    for i in range(3): chunk(r,"stripe",(-.03+i*.03,.065,.115),(.014,.034,.004),(0,0,-25),INK)


@H.model(VIEW,1400)
def trophy_choir(r):
    # Odłamek zgaszonego rdzenia Chóru: ciemny kryształ w obejmie, jedna żyłka jeszcze pamięta światło.
    base(r,.3,INK)
    for s in SIDES: rod(r,"claw",(s*.07,.034,0),(s*.045,.11,.0),.007,BRASS,6)
    for z in SIDES: rod(r,"claw",(0,.034,z*.055),(0,.11,z*.035),.007,BRASS,6)
    form(r,"shard",0,0,[(.045,.012,.01,0),(.11,.05,.038,0),(.2,.062,.044,.004),(.29,.036,.026,.008),(.36,.004,.004,.012)],NAVY,7)
    form(r,"shard",.066,.012,[(.05,.006,.006,0),(.1,.022,.018,0),(.16,.018,.014,0),(.2,.003,.003,0)],INK,6)
    wire(r,[(.012,.09,.045),(-.01,.15,.052),(.014,.21,.048),(.0,.28,.036)],.003,VIOLET,4)
    for i in range(5): chunk(r,"grit",(-.09+i*.011,.038,.03+.012*(i%3)),(.01,.007,.009),(i*30,i*50,0),NAVY)


@H.model(VIEW,1500)
def trophy_z01(r):
    # Lewy prąd (Iga): przepalony bezpiecznik topikowy i kabel z podmienioną wtyczką.
    base(r,m=TILE)
    for s in SIDES: box(r,"clip",s*.085,.06,0,.02,.05,.05,BRASS)
    rod(r,"fuse",(-.075,.1,0),(.075,.1,0),.028,CREAM,14)
    for s in SIDES: rod(r,"cap",(s*.062,.1,0),(s*.1,.1,0),.031,BRASS,14)
    disc(r,.0,.1,.024,.014,.008,INK,10)
    wire(r,[(.1,.1,0),(.14,.16,.0),(.08,.22,.01),(-.02,.2,.02),(-.09,.24,.01),(-.1,.29,.0)],.008,AMBER,6)
    box(r,"plug",-.1,.315,0,.05,.05,.036,INK,.008)
    for s in SIDES: rod(r,"pin",(-.1+s*.012,.34,0),(-.1+s*.012,.37,0),.004,STEEL,6)


@H.model(VIEW,1500)
def trophy_z02(r):
    # Nocny przemiał (Rudy): zębatka z młyna i woreczek mąki.
    base(r); H_=.17
    disc(r,.045,H_,-.012,.105,.024,RUST,24)
    for i in range(12): a=i*tau/12; chunk(r,"tooth",(.045+.112*cos(a),H_+.112*sin(a),0),(.024,.026,.024),(0,0,a*180/pi),RUST)
    disc(r,.045,H_,.012,.05,.008,BRASS,16); disc(r,.045,H_,.018,.02,.008,INK,12)
    form(r,"sack",-.085,.025,[(.034,.05,.04,0),(.07,.058,.046,0),(.12,.05,.04,0),(.145,.018,.016,0),(.17,.032,.026,0)],CREAM,14)
    wire(r,[(-.105,.146,.03),(-.085,.144,.045),(-.065,.146,.03)],.004,RUST,4); spark(r,-.085,.09,.075,.045,AMBER)


@H.model(VIEW,1300)
def trophy_z03(r):
    # Karta Tymona (Mira): identyfikator sklejony taśmą, oparty o jej klucz nastawny.
    base(r); easel(r); chunk(r,"card",(0,.17,.032),(.2,.13,.007),(-10,0,-3),CREAM); chunk(r,"band",(0,.215,.03),(.2,.03,.005),(-10,0,-3),BLUE)
    chunk(r,"photo",(-.055,.155,.039),(.05,.062,.004),(-10,0,-3),NAVY); disc(r,-.055,.168,.043,.012,.003,CREAM,10)
    for i in range(3): chunk(r,"line",(.035,.18-i*.019,.041-i*.003),(.075-.014*i,.005,.003),(-10,0,-3),INK)
    chunk(r,"tape",(.012,.17,.043),(.026,.15,.002),(-10,0,14),PAPER)
    rod(r,"wrench",(.12,.04,-.01),(.15,.25,-.02),.009,STEEL,8); chunk(r,"jaw",(.152,.27,-.02),(.045,.045,.016),(0,0,-8),STEEL); box(r,"gap",.156,.292,-.02,.016,.022,.02,INK)


@H.model(VIEW,1500)
def trophy_z04(r):
    # Druga kopia (Bajt): kaseta z taśmą, z wywleczoną pętlą i karteczką.
    base(r,m=NAVY); easel(r); panel(r,"shell",0,.16,.036,.25,.155,.026,.012,INK); panel(r,"label",0,.185,.051,.2,.07,.004,.006,CREAM); box(r,"stripe",0,.21,.054,.2,.012,.003,GREEN)
    box(r,"window",0,.172,.055,.09,.028,.004,DARK)
    for s in SIDES:
        disc(r,s*.052,.172,.055,.02,.004,WHITE,14); disc(r,s*.052,.172,.059,.01,.003,INK,6)
    prism(r,"trap",[(-.075,.085),(.075,.085),(.062,.115),(-.062,.115)],"z",.049,.056,ALLOY)
    wire(r,[(-.05,.086,.05),(-.08,.05,.075),(-.02,.04,.09),(.05,.042,.08),(.09,.05,.07),(.05,.086,.05)],.003,RUST,4)
    chunk(r,"note",(.1,.255,.045),(.06,.06,.002),(0,0,9),PAPER)


@H.model(VIEW,1500)
def trophy_z05(r):
    # Bez numeru (Wolan): pusta przywieszka szpitalna i suchy kwiat w ampułce.
    base(r,m=WHITE); drum(r,"vial",-.075,0,.034,.13,.026,BLUE,14); drum(r,"neck",-.075,0,.13,.15,.016,STEEL,12)
    wire(r,[(-.075,.14,0),(-.07,.22,.004),(-.085,.29,.0)],.004,TILE,5)
    for i in range(7): a=i*tau/7; chunk(r,"petal",(-.085+.026*cos(a),.3+.026*sin(a),.004),(.026,.015,.005),(0,0,a*180/pi),CREAM)
    disc(r,-.085,.3,.006,.012,.008,AMBER,10); chunk(r,"leaf",(-.055,.215,.004),(.04,.014,.004),(0,0,30),TILE)
    rod(r,"hook",(.07,.034,-.01),(.07,.3,-.01),.005,BRASS,6); rod(r,"hook",(.07,.3,-.01),(.07,.3,.03),.005,BRASS,6)
    wire(r,[(.07,.3,.024),(.055,.26,.026),(.07,.235,.026),(.085,.26,.026),(.07,.3,.024)],.0025,CREAM,4)
    panel(r,"tag",.07,.165,.028,.1,.14,.006,.014,PAPER); disc(r,.07,.222,.031,.009,.004,INK,10); box(r,"blank",.07,.16,.032,.074,.004,.002,INK); box(r,"blank",.07,.13,.032,.074,.004,.002,INK)


@H.model(VIEW,1600)
def trophy_z06(r):
    # Przed świtem (Lena): mikrofon studyjny owinięty szalikiem i zatrzymany budzik.
    base(r,.36); drum(r,"stand",-.08,0,.034,.05,.04,INK,16); rod(r,"arm",(-.08,.05,0),(-.08,.2,0),.007,STEEL,8)
    form(r,"mic",-.08,0,[(.19,.03,.03,0),(.21,.042,.042,0),(.28,.044,.044,0),(.31,.03,.03,0),(.32,.01,.01,0)],ALLOY,16)
    for i in range(4): disc_y=.215+i*.022; drum(r,"band",-.08,0,disc_y,disc_y+.006,.046,INK,16)
    wire(r,[(-.115,.13,.0),(-.08,.12,.03),(-.045,.13,.0),(-.08,.14,-.03),(-.115,.13,.0)],.013,VIOLET,6); wire(r,[(-.06,.125,.025),(-.05,.08,.045),(-.055,.045,.055)],.012,VIOLET,6)
    disc(r,.085,.115,-.02,.066,.045,TILE,22); disc(r,.085,.115,.025,.056,.005,CREAM,22)
    for i in range(12): a=i*tau/12; box(r,"tick",.085+.045*cos(a),.115+.045*sin(a),.031,.005,.005,.002,INK)
    rod(r,"hand",(.085,.115,.033),(.065,.095,.033),.003,INK,4); rod(r,"hand",(.085,.115,.034),(.085,.152,.034),.0025,INK,4)
    for s in SIDES: rod(r,"foot",(.085+s*.03,.034,.0),(.085+s*.035,.06,.0),.006,BRASS,6); drum(r,"bell",.085+s*.035,0,.18,.205,.025,BRASS,12)


if __name__=="__main__":
    H.main()
