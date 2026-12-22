"""Szkoła peronowa i kąt kurierów na końcach peronu 2. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_school.py -- [--only kz_blackboard] [--no-preview]
"""
import math
import random
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, ba, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, spark,
    blanket, SIDES, STEEL, DARK, ALLOY, INK, AMBER, BLUE, VIOLET, GREEN,
    RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_school"
model = H.model


def text(r, body, x, y, z, height, mat, turn=0, res=1):
    """Płaskie pismo zwrócone w +Z, zamienione na siatkę."""
    curve = bpy.data.curves.new("legend","FONT")
    curve.body,curve.size,curve.resolution_u = body,height,res
    obj = bpy.data.objects.new("legend",curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = r
    obj.location = ba._city_point((x,y,z))
    obj.rotation_euler = (pi/2,-turn*pi/180,0)
    curve.materials.append(ba.material(mat))
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    baked = bpy.data.objects.new("legend",mesh)
    bpy.context.scene.collection.objects.link(baked)
    baked.parent = r
    baked.matrix_basis = obj.matrix_basis.copy()
    bpy.data.objects.remove(obj,do_unlink=True)


def chalk(r, pts, z, mat=PAPER, w=.011):
    # Kreda: łamana z płaskich pasków, lekko nierówna.
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
        strip(r,x0,y0,z,x1-x0,y1-y0,w,mat,.003)


def wheel(r, x, y, z, rad, mat=INK, spokes=12, hub=BRASS):
    n = 26
    wire(r,[(x+rad*cos(tau*i/n),y+rad*sin(tau*i/n),z) for i in range(n+1)],.021,mat,6)
    wire(r,[(x+(rad-.026)*cos(tau*i/n),y+(rad-.026)*sin(tau*i/n),z) for i in range(n+1)],.009,ALLOY,4)
    rod(r,"hub",(x,y,z-.05),(x,y,z+.05),.024,hub,8)
    for i in range(spokes):
        a = tau*i/spokes; b = a+(.35 if i%2 else -.35); s = .035 if i%2 else -.035
        rod(r,"spoke",(x+.022*cos(b),y+.022*sin(b),z+s),(x+(rad-.03)*cos(a),y+(rad-.03)*sin(a),z),.0028,STEEL,3)


@model((.25,.2,1),9000)
def blackboard(r):
    # Tablica na kółkach z odwróconych drzwi szafy. Lekcja: skąd jest prąd.
    for s in SIDES:
        beam(r,"stile",(s*1.16,.12,0),(s*1.16,2.12,0),.06,.07,WOOD); beam(r,"foot",(s*1.16,.13,-.33),(s*1.16,.13,.33),.07,.06,WOOD)
        beam(r,"brace",(s*1.16,.16,.27),(s*1.16,.52,.03),.035,.04,RUST)
        for z in SIDES:
            rod(r,"caster",(s*1.16-.02,.05,z*.3),(s*1.16+.02,.05,z*.3),.05,RUBBER,12); rod(r,"axle",(s*1.16-.03,.05,z*.3),(s*1.16+.03,.05,z*.3),.016,BRASS,6)
            box(r,"fork",s*1.16,.1,z*.3,.055,.03,.05,STEEL)
        disc(r,s*1.16,1.42,.035,.045,.02,BRASS,12)
    beam(r,"tie",(-1.16,.42,0),(1.16,.42,0),.05,.045,WOOD); beam(r,"top",(-1.16,2.1,0),(1.16,2.1,0),.05,.05,WOOD)
    slab(r,"slate",0,.76,0,2.2,1.24,.035,.012,INK); slab(r,"face",0,.8,.017,2.1,1.16,.006,.01,TILE)
    for y in (.765,1.985): box(r,"rail",0,y,.02,2.24,.05,.05,WOOD,.008)
    for s in SIDES: box(r,"rail",s*1.1,1.375,.02,.045,1.2,.05,WOOD,.008)
    slab(r,"tray",0,.7,.07,1.5,.022,.1,.01,WOOD); beam(r,"lip",(-.75,.735,.115),(.75,.735,.115),.014,.02,RUST)
    for i,(x,m) in enumerate(((-.5,PAPER),(-.42,BRASS),(-.3,PAPER),(.12,VIOLET))): rod(r,"stick",(x,.732,.08),(x+.055,.732,.07+.01*(i%2)),.008,m,7)
    slab(r,"sponge",.45,.722,.07,.13,.045,.065,.012,FABRIC); slab(r,"sponge",.45,.722,.07,.128,.016,.063,.01,WOOD)
    z = .0225
    text(r,"Temat: SKĄD JEST PRĄD",-.98,1.79,z,.125,PAPER)
    chalk(r,[(-.98,1.755),(-.3,1.763),(.42,1.752)],z)
    for i,(line,m) in enumerate((("1. z gniazdka",PAPER),("2. od Igi",PAPER),("3. NIE DOTYKAĆ",BRASS))): text(r,line,-.98+.01*i,1.58-i*.17,z,.11,m,.8-i*.5)
    chalk(r,[(-.99,1.61),(-.36,1.625)],z,BRASS)
    text(r,"7 x 6 = 42 buty",-.96,1.03,z,.1,PAPER,1.5); text(r,"(pan Feliks: 41)",-.94,.88,z,.07,BRASS,1)
    # Rysunek: pociąg, dym, słońce z okularami i dron.
    cx,cy = .5,1.12
    chalk(r,[(cx-.42,cy),(cx+.42,cy),(cx+.44,cy+.2),(cx+.3,cy+.3),(cx-.42,cy+.3),(cx-.42,cy)],z,PAPER,.014)
    for i in range(3): chalk(r,[(cx-.34+i*.22,cy+.13),(cx-.2+i*.22,cy+.13),(cx-.2+i*.22,cy+.24),(cx-.34+i*.22,cy+.24),(cx-.34+i*.22,cy+.13)],z,BRASS)
    for x in (-.28,-.08,.14,.32): chalk(r,[(cx+x+.05*cos(tau*k/9),cy-.03+.05*sin(tau*k/9)) for k in range(10)],z,PAPER,.012)
    chalk(r,[(cx-.52,cy-.09),(cx+.55,cy-.085)],z,PAPER,.009)
    sx,sy = .86,1.76
    chalk(r,[(sx+.1*cos(tau*k/12),sy+.1*sin(tau*k/12)) for k in range(13)],z,BRASS,.013)
    for k in range(9): chalk(r,[(sx+.13*cos(tau*k/9),sy+.13*sin(tau*k/9)),(sx+.18*cos(tau*k/9),sy+.18*sin(tau*k/9))],z,BRASS)
    chalk(r,[(sx-.07,sy+.02),(sx+.07,sy+.02)],z,PAPER,.03); chalk(r,[(sx-.04,sy-.045),(sx,sy-.06),(sx+.045,sy-.04)],z,PAPER,.009)
    chalk(r,[(.62,1.53),(.78,1.53)],z,VIOLET,.02)
    for s in SIDES:
        chalk(r,[(.7+s*.08,1.53),(.7+s*.13,1.58)],z,VIOLET); chalk(r,[(.7+s*.19,1.585),(.7+s*.07,1.58)],z,VIOLET)
    text(r,"bzzz",.84,1.47,z,.07,VIOLET,8)
    # Smugi po gąbce, kartka z planem i wskaźnik z anteny.
    chunk(r,"note",(1.14,1.72,.06),(.15,.2,.004),(0,0,-5),PAPER); disc(r,1.13,1.8,.062,.012,.008,RUST,8)
    for i in range(4): box(r,"line",1.135,1.76-i*.03,.0635,.1-.02*(i%2),.007,.002,INK)
    rod(r,"pointer",(.72,.735,.1),(1.06,1.02,.12),.007,ALLOY,6); disc(r,1.055,1.016,.11,.014,.02,AMBER,8)


@model((.55,.45,1),7000)
def school_desk(r):
    # Dwuosobowa ławka szkolna: siedzisko za blatem, uczeń patrzy w +Z.
    for s in SIDES:
        wire(r,[(s*.5,.012,-.22),(s*.5,.3,-.14),(s*.5,.335,.02)],.018,INK,7); wire(r,[(s*.5,.012,.7),(s*.5,.32,.6),(s*.5,.57,.36)],.018,INK,7)
        beam(r,"runner",(s*.5,.016,-.27),(s*.5,.016,.74),.034,.03,INK); wire(r,[(s*.5,.2,.65),(s*.5,.2,.3),(s*.5,.31,.08)],.013,INK,6)
        form(r,"scroll",s*.5,.65,[(.18,.01,.01,0),(.2,.024,.024,0),(.22,.01,.01,0)],BRASS,8)
    for z in (-.09,.03): slab(r,"seat",0,.336,z,1.16,.026,.108,.008,WOOD)
    rod(r,"tie",(-.5,.2,.5),(.5,.2,.5),.011,INK,6)
    # Blat pochyły z półką, rowkiem na ołówki i kałamarzem.
    prism(r,"top",[(.26,.575),(.7,.635),(.7,.662),(.26,.602)],"x",-.6,.6,TILE)
    prism(r,"edge",[(.243,.565),(.262,.565),(.262,.612),(.243,.606)],"x",-.605,.605,WOOD)
    slab(r,"flat",0,.633,.755,1.2,.028,.1,.008,WOOD); slab(r,"shelf",0,.47,.52,1.06,.016,.3,.008,WOOD)
    for x in (-.02,): slab(r,"divider",x,.486,.52,.018,.1,.28,.004,WOOD)
    for x,m in ((-.32,NAVY),(.33,BRASS)): drum(r,"inkwell",x,.755,.655,.685,.026,m,12); drum(r,"ink",x,.755,.68,.688,.018,INK,10)
    def on(z): return .604+(z-.26)*.1364
    def leaf(name,x,z,w,d,h,a,m):
        t = a*pi/180
        rows = []
        for v in (-.5,.5):
            row = []
            for u in (-.5,.5):
                px,pz = x+u*w*cos(t)+v*d*sin(t),z-u*w*sin(t)+v*d*cos(t); row.append((px,on(pz)+h,pz))
            rows.append(row)
        blanket(r,name,rows,m,h*.95)
    leaf("book",-.36,.47,.17,.22,.006,6,PAPER); leaf("book",-.19,.47,.17,.22,.006,2,PAPER); 
    for i in range(5):
        for x in (-.36,-.19): leaf("row",x+.004*(i%2),.4+i*.03,.12-.03*(i==4),.005,.008,4,INK)
    leaf("cover",.33,.46,.24,.17,.012,-14,NAVY); leaf("label",.33,.46,.12,.05,.0145,-14,CREAM)
    leaf("plane",.04,.5,.13,.17,.004,24,CREAM)
    for x,z,a,m in ((-.05,.36,.5,AMBER),(.14,.4,-.9,VIOLET),(.2,.62,.2,GREEN)):
        c,s = cos(a)*.055,sin(a)*.055; rod(r,"pencil",(x-c,on(z-s)+.008,z-s),(x+c,on(z+s)+.008,z+s),.006,m if m!=AMBER else BRASS,6)
    # Skarby pod blatem: proca, puszka, kanapka w gazecie.
    drum(r,"tin",-.38,.52,.486,.545,.035,BRASS,12); chunk(r,"bread",(.3,.515,.52),(.15,.05,.1),(0,12,0),PAPER); wire(r,[(.24,.545,.48),(.3,.546,.52),(.36,.545,.57)],.004,RUST,4)
    wire(r,[(-.2,.49,.45),(-.17,.49,.53),(-.21,.49,.6)],.008,WOOD,5); wire(r,[(-.17,.49,.53),(-.12,.49,.59)],.008,WOOD,5)


@model((.45,.3,1),12000)
def globe_shelf(r):
    # Regał ze skrzynek: globus z naniesioną Kamienną, liczydło, książki, słoje z „okazami”.
    for i,(y,w,m) in enumerate(((0,1.1,WOOD),(.42,1.04,RUST),(.84,1.08,WOOD))):
        for yy in (y+.012,y+.4): slab(r,"board",.02*(i%2),yy-.012,-.02,w,.024,.32,.006,m)
        for s in SIDES: slab(r,"side",.02*(i%2)+s*(w/2-.012),y+.012,-.02,.024,.38,.32,.005,m)
        for k in range(3): box(r,"back",.02*(i%2),y+.08+k*.125,-.17,w-.03,.1,.012,INK)
    rng = random.Random(9)
    x = -.48
    for i in range(12):
        w,h = rng.uniform(.03,.055),rng.uniform(.22,.31); m = (NAVY,TILE,RUST,CREAM,FABRIC,WOOD)[i%6]
        if x+w>.2: break
        slab(r,"book",x+w/2,.437,-.03,w,h,.2,.004,m); box(r,"band",x+w/2,.437+h*.76,.071,w*.9,.014,.003,BRASS); x += w+.004
    chunk(r,"book",(.3,.56,-.03),(.05,.27,.2),(0,0,-22),TILE); chunk(r,"book",(.38,.457,0),(.24,.04,.18),(0,12,0),RUST); chunk(r,"book",(.38,.495,.0),(.2,.036,.16),(0,-8,0),NAVY)
    for k,(x,m,c) in enumerate(((-.36,RUST,VIOLET),(-.14,TILE,BRASS),(.08,NAVY,CREAM))):
        drum(r,"jar",x,0,.026,.2,.072,m,14); drum(r,"lid",x,0,.2,.228,.076,ALLOY,14); slab(r,"tag",x,.08,.072,.07,.05,.004,.004,PAPER)
        for i in range(2): box(r,"row",x,.112-i*.02,.0755,.045,.005,.002,INK)
    slab(r,"box",.34,.026,-.01,.3,.2,.22,.012,CREAM); text(r,"KASZTANY",.215,.12,.102,.05,INK)
    # Liczydło z nakrętek na wierzchu trzeciej skrzyni i mapa zwinięta w rulon.
    for s in SIDES: beam(r,"abacus",(.02+s*.21,.88,.02),(.02+s*.21,1.16,-.02),.022,.024,WOOD)
    for y in (.89,1.155): beam(r,"abacus",(-.19,y,.018-.036*(y>1)),(.23,y,.018-.036*(y>1)),.02,.022,WOOD)
    for i in range(4):
        y = .93+i*.058; z = .013-.008*i
        rod(r,"wire",(-.19,y,z),(.23,y,z),.003,STEEL,4)
        for k in range(8): rod(r,"nut",(-.17+k*.028+(.15 if k>3+i%3 else 0),y,z),(-.152+k*.028+(.15 if k>3+i%3 else 0),y,z),.021,(BRASS,TILE,RUST,ALLOY)[i],6)
    rod(r,"roll",(.3,.9,.02),(.5,.9,-.1),.032,PAPER,10); rod(r,"roll",(.29,.955,-.02),(.49,.955,-.08),.028,CREAM,10)
    slab(r,"case",-.36,.864,-.01,.26,.13,.2,.012,NAVY); 
    # Globus.
    gx,gy,gz,R = -.18,1.56,-.02,.19
    form(r,"foot",gx,gz,[(1.24,.11,.11,0),(1.262,.115,.115,0),(1.275,.05,.05,0),(1.33,.02,.02,0)],WOOD,16)
    form(r,"globe",gx,gz,[(gy+R*sin(t),max(.006,R*cos(t)),max(.006,R*cos(t)),0) for t in [(-pi/2)+pi*i/12 for i in range(13)]],NAVY,20)
    tilt = .4
    wire(r,[(gx+(R+.022)*cos(t+tilt),gy+(R+.022)*sin(t+tilt),gz) for t in [-pi/2+pi*i/14 for i in range(15)]],.009,BRASS,6)
    for t in (-pi/2+tilt,pi/2+tilt): disc(r,gx+(R+.022)*cos(t),gy+(R+.022)*sin(t),gz-.012,.014,.024,BRASS,8)
    def land(pts,m):
        ring = [(gx+(R+.004)*cos(b)*sin(a),gy+(R+.004)*sin(b),gz+(R+.004)*cos(b)*cos(a)) for a,b in pts]
        c = [sum(p[k] for p in ring)/len(ring) for k in range(3)]; d = math.dist(c,(gx,gy,gz)); c = [o+(v-o)*(R+.007)/d for v,o in zip(c,(gx,gy,gz))]
        blanket(r,"land",[ring+[ring[0]],[tuple(c)]*(len(ring)+1)],m,.002)
    land([(-.5,.5),(-.15,.75),(.25,.65),(.42,.35),(.2,.2),(.05,.32),(-.2,.15),(-.42,.25)],TILE)
    land([(-.12,.08),(.2,.12),(.36,-.1),(.18,-.55),(.02,-.6),(-.06,-.25)],BRASS); land([(-1.3,.6),(-.85,.7),(-.75,.3),(-1.05,.05),(-1.25,.3)],TILE); land([(-1.05,-.05),(-.75,-.15),(-.85,-.6),(-1.02,-.65)],TILE)
    land([(.6,.75),(1.2,.6),(1.35,.2),(1,.05),(.7,.3)],TILE); land([(1,-.3),(1.3,-.25),(1.35,-.5),(1.05,-.52)],BRASS)
    pin = (gx+R*cos(.52)*sin(.05),gy+R*sin(.52),gz+R*cos(.52)*cos(.05)); rod(r,"pin",pin,(pin[0]+.01,pin[1]+.05,pin[2]+.06),.004,ALLOY,5)
    chunk(r,"flag",(pin[0]+.04,pin[1]+.055,pin[2]+.06),(.065,.035,.003),(0,0,0),AMBER)


@model((.1,.12,1),14000)
def alphabet(r):
    # Elementarz stacji: osiem blaszek z literami, na sznurku ze spinaczami.
    words = (("A","AWARIA",TILE),("B","BRAMA",NAVY),("C","CISZA",CREAM),("D","DREZYNA",RUST),("E","ECHO",TILE),("F","FELIKS",NAVY),("G","GWIZDEK",CREAM),("H","HELA",RUST))
    def rope(x): return .5+.05*((x/2)**2)
    wire(r,[(-2+i*.2,rope(-2+i*.2),0) for i in range(21)],.006,WOOD,5)
    for s in SIDES: disc(r,s*2,rope(2)-.0,-.02,.02,.05,BRASS,8)
    for i,(a,word,m) in enumerate(words):
        x = -1.75+i*.5; y = rope(x); t = (-2,1.5,-1,2,0,-1.5,1,-2)[i]
        chunk(r,"plate",(x,y-.235,.004),(.36,.42,.008),(0,0,t),m); chunk(r,"inset",(x,y-.235,.0085),(.325,.385,.004),(0,0,t),PAPER)
        ink = INK
        text(r,a,x-.085,y-.27,.0118,.24,ink,t,2); w = len(word)*.031
        text(r,word,x-w/2-.005,y-.385,.0118,.052,ink,t)
        for s in SIDES: chunk(r,"peg",(x+s*.12,y-.012,.006),(.014,.06,.022),(0,0,t),WOOD)


@model((.35,.18,1),20000)
def courier_wall(r):
    # Kąt kurierów: plan tras na drzwiach wagonu, rekordy, torby, kaski i peleryna. Tył -Z przy murze.
    slab(r,"board",-.35,.95,-.1,1.86,1.24,.03,.02,WOOD); slab(r,"field",-.35,.99,-.083,1.76,1.16,.008,.014,NAVY)
    z = -.076
    def route(pts,m,w=.016): chalk(r,[(x-.35,y) for x,y in pts],z,m,w)
    # Kanał, siatka ulic i trzy trasy.
    route([(-.88,1.32),(-.5,1.4),(-.1,1.3),(.3,1.42),(.88,1.36)],BLUE,.05)
    for i in range(6): route([(-.8+i*.3,1.02),(-.74+i*.3+.05*(i%2),2.11)],DARK,.008)
    for i in range(4): route([(-.87,1.1+i*.27+.03*(i%2)),(.87,1.14+i*.26)],DARK,.008)
    route([(-.7,1.08),(-.62,1.36),(-.3,1.5),(-.26,1.78),(.1,1.86),(.34,2.04)],AMBER,.016); route([(-.7,1.08),(-.2,1.16),(.16,1.36),(.5,1.52),(.74,1.9)],GREEN,.016); route([(-.7,1.08),(-.5,1.72),(-.66,2.02)],VIOLET,.016)
    for x,y,m in ((-.7,1.08,CREAM),(.34,2.04,AMBER),(.74,1.9,GREEN),(-.66,2.02,VIOLET),(-.26,1.78,AMBER),(.5,1.52,GREEN)):
        disc(r,x-.35,y,z,.026,.012,m,12); rod(r,"pin",(x-.35,y,z),(x-.34,y+.016,z+.05),.006,ALLOY,5)
    for x,y,a,m in ((-.05,2.0,4,PAPER),(.66,1.7,-6,CREAM),(-.52,1.9,8,PAPER),(.2,1.62,-3,CREAM)):
        chunk(r,"note",(x-.35,y,z+.005),(.17,.11,.003),(0,0,a),m)
        for i in range(3): chunk(r,"row",(x-.35-.01*(i%2),y+.026-i*.024,z+.008),(.12-.03*(i==2),.006,.002),(0,0,a),INK)
    text(r,"NIE TĘDY",.03,1.16,z+.003,.06,BRASS,-4)
    # Rekordy trasy.
    slab(r,"slate",.96,1.12,-.1,.62,.98,.03,.016,WOOD); slab(r,"slate",.96,1.16,-.083,.55,.9,.008,.01,INK)
    text(r,"REKORDY",.72,1.93,-.077,.092,BRASS)
    for i,(who,t,m) in enumerate((("OLEK","6:40",PAPER),("OLEK","6:52",PAPER),("OLEK","7:05",PAPER),("BAJT","41:00",PAPER),("SZRON","4:10",AMBER))):
        y = 1.77-i*.115; text(r,who,.72,y,-.077,.072,m); text(r,t,1.04 if len(t)<5 else 1.01,y,-.077,.072,m)
    chalk(r,[(.71,1.27),(1.21,1.275)],-.076,BRASS,.008); text(r,"(kto to dopisał?!)",.74,1.205,-.077,.05,PAPER)
    # Listwa z hakami, torby, kask, gogle i peleryna.
    slab(r,"hooks",0,.78,-.1,2.6,.09,.035,.012,RUST)
    for i in range(8):
        x = -1.15+i*.33; wire(r,[(x,.83,-.08),(x,.81,-.02),(x,.835,.015)],.009,BRASS,5)
    def bag(x,m,flap,h):
        wire(r,[(x-.13,h+.2,.03),(x-.05,.79,.0),(x,.83,.005),(x+.05,.79,.0),(x+.13,h+.2,.03)],.013,INK,6)
        slab(r,"bag",x,h,.02,.38,.29,.15,.035,m); blanket(r,"flap",[[(x-.2,h+.29+dy,zz),(x+.2,h+.29+dy,zz)] for dy,zz in ((.006,-.05),(.016,.03),(0,.1),(-.12,.112),(-.17,.11))],flap,.012)
        box(r,"buckle",x,h+.13,.12,.05,.05,.014,BRASS,.006); strip(r,x-.13,h+.05,.099,.26,0,.022,flap,.005); 
        for s in SIDES: slab(r,"pocket",x+s*.1,h+.03,.1,.12,.12,.03,.01,m)
    bag(-.98,TILE,CREAM,.36); bag(-.32,NAVY,BRASS,.33); bag(.34,RUST,TILE,.38)
    chunk(r,"letter",(-.28,.65,.03),(.16,.12,.01),(8,0,14),PAPER)
    form(r,"helmet",.86,.03,[(.55,.115,.14,0),(.6,.122,.15,0),(.67,.1,.125,-.01),(.72,.05,.07,-.015),(.732,.01,.012,-.015)],BRASS,16); wire(r,[(.75,.57,.03),(.8,.47,.08),(.92,.47,.08),(.97,.57,.03)],.008,INK,5)
    strip(r,.78,.61,.175,.16,0,.045,NAVY,.02); wire(r,[(.86,.73,.0),(.84,.8,.0),(.835,.835,.012)],.007,INK,5)
    # Peleryna z kapturem.
    rows = []
    for y,w,zz in ((.82,.05,-.02),(.74,.12,.02),(.6,.16,.05),(.42,.2,.055),(.2,.235,.05)):
        rows.append([(1.18+w*cos(pi*i/10+pi),y,-.06+(zz+.075)*sin(pi*i/10)*(1+.16*(i%2))) for i in range(11)])
    blanket(r,"cape",rows,BRASS,.012); strip(r,.99,.3,.055,.38,0,.03,PAPER,.012)
    # Skrzynka z zapasem: pompka, łatki, dętka.
    slab(r,"crate",-.02,0,.02,.62,.2,.26,.012,WOOD); slab(r,"well",-.02,.19,.02,.56,.016,.2,.008,INK)
    wire(r,[(-.12+.1*cos(tau*i/14),.225+.012*(i%2),.02+.075*sin(tau*i/14)) for i in range(15)],.018,RUBBER,6); rod(r,"pump",(.06,.23,-.03),(.24,.26,.06),.017,ALLOY,8); rod(r,"pump",(.22,.257,.05),(.28,.268,.08),.028,INK,8)
    slab(r,"tin",.14,.2,-.04,.1,.035,.07,.01,TILE)


@model((.75,.3,1),17000)
def cargo_bike(r):
    # Rower towarowy Olka: skrzynia z przodu (+X), latarnia, dzwonek i flaga. Stoi na nóżkach.
    R = .33
    wheel(r,-.86,R,0,R); wheel(r,.9,.245,0,.245,spokes=10)
    y0 = .33
    tube = lambda pts,rad=.02,m=TILE: wire(r,pts,rad,m,8)
    tube([(-.86,y0,-.05),(-.42,.3,-.03),(-.42,.3,.03),(-.86,y0,.05)],.013); tube([(-.86,y0,-.05),(-.5,.78,-.012)],.011); tube([(-.86,y0,.05),(-.5,.78,.012)],.011)
    tube([(-.42,.3,0),(-.54,.94,0)]); tube([(-.42,.3,0),(-.02,.36,0),(.12,.33,0)],.024); tube([(-.5,.78,0),(-.05,.82,0)],.022); tube([(.12,.33,0),(-.08,.86,0),(-.12,1.02,0)],.024)
    # Rama skrzyni.
    for s in SIDES:
        tube([(.12,.33,0),(.22,.3,s*.24),(.72,.3,s*.24),(.9,.245,s*.045)],.014); wire(r,[(.22,.3,s*.24),(.3,.05,s*.27),(.4,.02,s*.28)],.012,INK,6)
    slab(r,"floor",.46,.31,0,.66,.02,.5,.01,WOOD)
    for s in SIDES:
        prism(r,"side",[(.13,.33),(.79,.33),(.84,.62),(.09,.62)],"z",s*.25-.011,s*.25+.011,WOOD); strip(r,.1,.6,s*.262,.73,0,.03,BRASS,.006)
    text(r,"POCZTA",.2,.43,.263,.115,PAPER)
    beam(r,"end",(.105,.475,-.25),(.105,.475,.25),.022,.29,WOOD,up=(-.13,1,0)); beam(r,"end",(.815,.475,-.25),(.815,.475,.25),.022,.29,WOOD,up=(.17,1,0))
    # Ładunek: paczki, chleb, tuba z mapą, siatka.
    slab(r,"parcel",.26,.33,-.08,.24,.34,.24,.012,CREAM); strip(r,.14,.5,.042,.24,0,.016,RUST,.004); strip(r,.26,.33,.042,0,.34,.016,RUST,.004)
    slab(r,"parcel",.56,.33,.06,.32,.24,.27,.014,PAPER); wire(r,[(.4,.575,.06),(.56,.585,.06),(.72,.575,.06)],.006,RUST,4); slab(r,"parcel",.52,.57,.04,.2,.13,.17,.01,NAVY)
    rod(r,"tube",(.62,.4,-.17),(.75,.95,-.13),.04,TILE,12); rod(r,"cap",(.745,.93,-.131),(.755,.97,-.128),.044,BRASS,12)
    chunk(r,"loaf",(.31,.7,-.07),(.22,.07,.1),(0,20,4),RUST)
    # Kierownica, siodło, pedały, łańcuch, osprzęt.
    wire(r,[(-.36,1.03,-.29),(-.24,1.06,-.24),(-.12,1.04,-.05),(-.12,1.04,.05),(-.24,1.06,.24),(-.36,1.03,.29)],.012,ALLOY,7)
    for s in SIDES: rod(r,"grip",(-.42,1.02,s*.31),(-.31,1.04,s*.27),.019,RUST,8)
    form(r,"saddle",-.56,0,[(.945,.05,.05,0),(.965,.125,.08,0),(.995,.12,.076,0),(1.005,.08,.05,0)],WOOD,14); wire(r,[(-.62,.945,-.05),(-.56,.915,0),(-.62,.945,.05)],.008,STEEL,5)
    disc(r,-.42,.3,.03,.1,.008,BRASS,18); wire(r,[(-.42,.395,.035),(-.86,.38,.035),(-.905,.33,.035),(-.86,.285,.035),(-.42,.205,.035)],.007,INK,4)
    for s in SIDES: beam(r,"crank",(-.42,.3,s*.05),(-.42+s*.13,.3-s*.09,s*.07),.02,.014,ALLOY); box(r,"pedal",-.42+s*.13,.3-s*.09,s*.12,.1,.02,.07,INK,.005)
    form(r,"bell",-.2,.18,[(1.07,.03,.03,0),(1.09,.026,.026,0),(1.105,.008,.008,0)],BRASS,10)
    rod(r,"lamp",(.83,.56,0),(.9,.56,0),.052,INK,12); rod(r,"lens",(.898,.56,0),(.912,.56,0),.043,AMBER,12)
    # Błotniki, bagażnik z sakwą i flaga z nitki.
    for cx,rad,a0,a1,m in ((-.86,R+.03,.5,2.9,TILE),): 
        blanket(r,"guard",[[(cx+rad*cos(a),R+rad*sin(a),z) for z in (-.035,.035)] for a in [a0+(a1-a0)*i/12 for i in range(13)]],m,.006)
    slab(r,"rack",-.9,.72,0,.36,.012,.16,.006,INK); 
    for s in SIDES: rod(r,"stay",(-.86,y0,s*.06),(-.9,.72,s*.075),.007,INK,5)
    slab(r,"pannier",-.9,.42,.13,.3,.28,.1,.025,NAVY); blanket(r,"flap",[[(-1.055,y,z),(-.745,y,z)] for y,z in ((.735,.03),(.725,.13),(.7,.186),(.6,.19))],BRASS,.01)
    rod(r,"mast",(-1.05,.73,-.06),(-1.08,1.75,-.06),.006,ALLOY,5); blanket(r,"flag",[[(-1.08+i*.05,1.74-.02*i,-.06+.02*sin(i*1.6)),(-1.077+i*.05,1.55+.02*i,-.06+.02*sin(i*1.6))] for i in range(6)],BRASS,.004)
    rod(r,"reflector",(-1.19,.62,0),(-1.2,.62,0),.024,AMBER,8); rod(r,"arm",(-1.08,.72,0),(-1.19,.63,0),.006,INK,4)


if __name__=="__main__":
    H.main()
