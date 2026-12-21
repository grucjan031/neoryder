"""Życie kryjówki Kamienna. Metry glTF, Y w górę, przód +Z.
Blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/hideout_life.py -- [--only met_jukebox]
"""

import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_kamienna import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, form, drum, studio, color,
    loft, tube, surface, lettering, arc, bolt_outline, palette as station_palette,
    STEEL, DARK, ALLOY, INK, WHITE, GREEN, AMBER, RUBBER, TILE, CREAM, BRASS,
    STONE, FABRIC, WOOD, NAVY, PAPER, RUST,
)
from kurogane_lab import VIOLET, BLUE, GLASS
from construction_power import hollow

PREVIEWS = REPO / "artifacts/models/hideout_life"
MODELS = {}
SIDES = (-1, 1)


def model(size, budget, view=(.48, .39, 1)):
    def register(build):
        MODELS["met_" + build.__name__] = build, size, budget, view
        return build
    return register


def palette():
    station_palette()
    for mat, tint in ((VIOLET, "935aff"), (BLUE, "477aff"), (GLASS, "3d5267")):
        ba.PALETTE[mat] = ((*color(tint), 1), 0 if mat == GLASS else 1.6)
    glass = ba.material(GLASS)
    glass.surface_render_method = "BLENDED"
    glass.use_backface_culling = True
    shader = glass.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Alpha"].default_value = .22
    shader.inputs["Roughness"].default_value = .12


def flash(r, x, y, z, h, mat=BRASS):
    prism(r, "spark", bolt_outline(x, y-h/2, h), "z", z-.006, z+.007, mat)


def stud(r, x, y, z, mat=STEEL, radius=.016):
    rod(r, "rivet", (x,y,z-.012), (x,y,z+.009), radius, mat, 6)


def turned(r, name, x, z, profile, mat, n=16, bands=None, cap=None):
    """Przekrój (wysokość, promień), także dla wnętrz otwartych naczyń."""
    rings = [[(x+a*math.cos(i*math.tau/n), y, z+a*math.sin(i*math.tau/n))
              for i in range(n)] for y,a in profile]
    return loft(r, name, rings, mat, top_mat=cap,
                face_mat=(lambda k, i: bands.get(k)) if bands else None)


def trestles(r, h, depth, count):
    y = h-.079
    span = depth/2
    for i in range(count):
        pitch = (depth-.016)/count
        z = (i-(count-1)/2)*pitch
        joint = .96 if i == 1 else -.82 if i == count-1 else None
        edges = [-1.5, 1.5] if joint is None else [-1.5, joint-.005, joint+.005, 1.5]
        for j in range(0,len(edges),2):
            a,b = edges[j:j+2]
            if count == 5:
                for s in SIDES:
                    if a < s*1.12 < b:
                        end = 1.17*s
                        box(r,"end",s*1.335,h-.036,z,.33,.072,pitch-.01,WOOD,.008)
                        box(r,"strap",s*1.12,h-.042,z,.095,.07,pitch-.012,ALLOY,.006)
                        drum(r,"countersunk",s*1.12,z,h-.018,h,.018,BRASS,8)
                        if s < 0:
                            a = end+.104
                        else:
                            b = end-.104
            box(r,"reclaimed_board",(a+b)/2,h-.036,z,b-a,.072,pitch-.01,
                RUST if joint and (i == 1) == (j == 2) else WOOD,.01)
    for s in SIDES:
        z = s*span*.57
        rod(r,"apron",(-1.35,y-.04,z),(1.35,y-.04,z),.035,ALLOY,8)
        for x in (-1.35,1.35):
            rod(r,"bung",(x,y-.04,z),(x*1.012,y-.04,z),.03,BRASS,8)
    for x in (-1.12,0,1.12):
        box(r,"bearer",x,y-.008,0,.135,.045,depth-.044,TILE,.008)
        for s in SIDES:
            z = s*(span-.063)
            stud(r,x,y-.008,z+s*.041,BRASS,.014)
        if not x:
            continue
        a = span*.57
        b = span-.079
        tube(r,"bent_trestle",[(x,.033,-b),(x,y-.095,-a),(x,y-.055,-a+.043),
             (x,y-.055,a-.043),(x,y-.095,a),(x,.033,b)],.044,TILE,8)
        rod(r,"tie",(x,h*.26,-b+.025),(x,h*.26,b-.025),.029,ALLOY,8)
        for s in SIDES:
            z = s*b
            turned(r,"level_foot",x,z,[(0,.068),(.038,.068),(.045,.054),(.078,.054)],
                   RUBBER,8,{2:STEEL})
            box(r,"weld_plate",x,y-.066,s*a,.155,.112,.115,ALLOY)
            stud(r,x,y-.067,s*a+.057,BRASS,.024)
            rod(r,"knee",(x,y-.137*h-.05,s*(a+.01)),(x*.69,y-.044,s*a),.022,STEEL,6)
    rod(r,"stretcher",(-1.15,h*.26,0),(1.15,h*.26,0),.04,TILE,8)
    for x in (-1.08,-1.03,.82):
        rod(r,"binding",(x,h*.26,0),(x+.036,h*.26,0),.047,BRASS,8)
    for x in (-.82,.96):
        box(r,"splice",x,h-.085,0,.116,.039,depth-.082,ALLOY,.007)
        for s in SIDES:
            box(r,"repair",x,h-.046,s*(span-.016),.119,.047,.021,STEEL,.006)
            for dx in (-.038,.038):
                rod(r,"pin",(x+dx,h-.046,s*(span-.016)),(x+dx,h-.046,s*span),.009,INK,6)


@model((3,1,.9),3500)
def canteen_table(r):
    trestles(r,1,.9,5)


@model((3,.48,.5),2000)
def canteen_bench(r):
    trestles(r,.48,.5,3)



def bin_insert(r,x,y,z,w,d,fill):
    rings = []
    for offset,inset in ((-.106,.044),(.008,0),(.017,.014),(-.003,.036),(-.09,.065)):
        a,b = w/2-inset,d/2-inset
        rings.append([(x+u,y+offset,z+v) for u,v in
                      ((-a+.04,-b),(a-.04,-b),(a,-b+.04),(a,b-.04),
                       (a-.04,b),(-a+.04,b),(-a,b-.04),(-a,-b+.04))])
    loft(r,"recessed_bin",rings,STEEL,top_mat=DARK)
    if fill:
        slab(r,"stew",x,y-.085,z,w-.088,.061,d-.088,.055,fill)
        for k in range(11):
            a = k*math.tau/11
            px,pz = x+.185*math.cos(a),z+.154*math.sin(a)
            drum(r,"vegetable",px,pz,y-.035,y+.006+.008*(k%3),.038,
                 (CREAM,FABRIC,WOOD)[k%3],6,.021)
        rod(r,"serving_spoon",(x+.19,y-.049,z-.08),(x+.27,y+.165,z-.19),.012,INK,7)


def dishes(r,x,z,count,cup=False):
    for i in range(count):
        y = 1+i*.047
        a = .069 if cup else .125
        h = .14 if cup else .113
        turned(r,"crockery",x,z,[(y-.005,.61*a),(y+.021,.73*a),(y+h-.016,a),
               (y+h,a),(y+h,a-.014),(y+.022,.48*a)],TILE if cup else CREAM,12,{2:BRASS,3:PAPER})
        if cup:
            tube(r,"ear",[(x+.049,y+.112,z),(x+.102,y+.102,z),
                 (x+.098,y+.041,z),(x+.04,y+.034,z)],.011,CREAM,6)


@model((5,1.42,1),7000,(.37,.59,1))
def canteen_counter(r):
    box(r,"kick",0,.088,-.13,4.87,.176,.605,INK,.02)
    box(r,"well",0,.489,-.123,4.98,.704,.726,TILE,.024)
    for i in range(64):
        x = (i-31.5)*.076
        box(r,"flute",x,.48,.246,.035,.583,.028,ALLOY if i%16 else BRASS)
    for y in (.16,.812):
        box(r,"fender",0,y,.251,5,.054,.072,STEEL,.008)
    for x in (-1.88,-.65,.65,1.88):
        prism(r,"gusset",[(.23,.54),(.23,.813),(.478,.813),(.46,.764)],"x",x-.024,x+.024,ALLOY)
    box(r,"tray_slide",0,.82,.39,5,.041,.22,STEEL,.008)
    for z in (.33,.395,.46):
        rod(r,"skid",(-2.488,.843,z),(2.488,.843,z),.012,BRASS,8)
    box(r,"under_worktop",0,.852,-.102,4.96,.063,.758,DARK)
    # Otwory w blacie pod pojemniki. Płaskie końce do styku kolejnych modułów.
    for z,d in ((-.422,.156),(.207,.146)):
        box(r,"worktop",0,.934,z,5,.132,d,STEEL,.008)
    for s in SIDES:
        box(r,"landing",s*2.065,.932,-.105,.87,.136,.477,STEEL,.01)
    for i in range(5):
        x = (i-2)*.65
        bin_insert(r,x,1,-.105,.644,.506,(BRASS,TILE,WOOD,FABRIC,RUST)[i])
        panel(r,"tag",x,.929,.283,.28,.072,.018,.012,NAVY)
        for k in range(i%3+1):
            box(r,"portion",x-.082+k*.055,.93,.295,.035,.035,.012,CREAM)
    for x in (-1.654,0,1.654):
        box(r,"sneeze_post",x,1.185,.198,.036,.397,.05,ALLOY,.006)
        box(r,"post_foot",x,1.022,.198,.074,.07,.093,BRASS,.01)
        beam(r,"cantilever",(x,1.29,.2),(x,1.395,-.138),.033,.035,STEEL)
    box(r,"shield",0,1.232,.22,3.346,.334,.012,GLASS)
    box(r,"lower_bead",0,1.069,.22,3.365,.024,.027,BRASS)
    box(r,"hood",0,1.396,.04,3.419,.048,.419,TILE,.011)
    box(r,"task_light",0,1.37,.076,3.235,.018,.046,WHITE)
    for x,z,n in ((-2.27,.064,5),(-1.961,.02,3),(-2.192,-.254,4),(2.23,-.261,2)):
        dishes(r,x,z,n)
    for i in range(3):
        dishes(r,1.81+i*.224,.049-.051*(i%2),1,True)


def stockpot(r,x,a,h,mat):
    for dx in (-.17,.17):
        box(r,"trivet",x+dx,.959,.029,.035,.088,.485,INK)
    drum(r,"burner",x,.03,.925,.976,a*.83,DARK,14)
    drum(r,"heat",x,.03,.966,.992,a*.68,AMBER,14)
    y = .991+h
    turned(r,"kettle",x,.03,[(.99,a-.04),(1.024,a),(y-.04,a),(y-.029,a+.017),
           (y,a+.017),(y,a-.012),(y-.077,a-.02)],mat,20,{0:ALLOY,2:STEEL,3:STEEL,4:STEEL},BRASS)
    for s in SIDES:
        tube(r,"loop",[(x+s*(a-.026),y-.081,-.048),(x+s*(a+.088),y-.066,-.04),
             (x+s*(a+.088),y-.066,.10),(x+s*(a-.026),y-.081,.109)],.021,INK,6)
    if mat != TILE:
        turned(r,"lid",x,.03,[(y-.02,a-.02),(y+.018,a-.008),(y+.064,a*.52)],ALLOY)
        drum(r,"knob",x,.03,y+.053,y+.106,.045,INK,10,.065)
    else:
        rod(r,"paddle",(x,y-.114,.06),(x+.28,y+.268,.1),.024,WOOD,8)


def jar(r,x,y,z,h,mat):
    turned(r,"preserves",x,z,[(y-.004,.071),(y+.02,.084),(y+h-.062,.084),
           (y+h-.037,.063),(y+h-.036,.079),(y+h,.079)],mat,10,{4:BRASS},BRASS)
    panel(r,"label",x,y+h*.46,z+.079,.108,.075,.026,.008,PAPER)
    box(r,"mark",x,y+h*.46,z+.095,.059,.013,.012,INK)


@model((5,2.3,.8),9000,(.31,.32,1))
def canteen_range(r):
    box(r,"backplate",0,1.17,-.36,5,2.24,.08,NAVY,.013)
    for i in range(16):
        for j in range(3):
            panel(r,"glaze",(i-7.5)*.31,1.131+j*.396,-.316,.3,.386,.034,
                .01,TILE if j==1 else CREAM)
    box(r,"plinth",-.35,.083,-.018,4.16,.166,.58,INK)
    box(r,"stove_body",-.35,.48,-.012,4.29,.73,.664,ALLOY,.027)
    box(r,"hob",-.963,.877,.02,3.054,.12,.76,STEEL,.021)
    for i in range(5):
        x = -2.046+.833*i
        panel(r,"door",x,.428,.323,.803,.53,.04,.031,DARK if i<3 else TILE)
        panel(r,"window",x,.389,.347,.687,.292,.018,.045,INK if i<3 else NAVY)
        tube(r,"pull",[(x-.251,.605,.332),(x-.251,.605,.376),
             (x+.251,.605,.376),(x+.251,.605,.332)],.017,STEEL,6)
        for dx in (-.235,0,.235):
            rod(r,"dial",(x+dx,.773,.308),(x+dx,.773,.388),.053,INK,10)
            box(r,"index",x+dx,.794,.39,.01,.039,.014,BRASS)
    for x,a,h,m in ((-1.959,.272,.426,ALLOY),(-1.056,.291,.514,TILE),(-.125,.235,.31,STEEL)):
        stockpot(r,x,a,h,m)
    prism(r,"extractor",[(-.345,1.886),(.39,1.886),(.39,2.022),(-.072,2.30),
          (-.345,2.30)],"x",-2.49,.51,ALLOY)
    box(r,"rim",-1,1.937,.385,2.95,.063,.03,STEEL)
    box(r,"work_light",-1,1.887,.31,2.76,.033,.06,WHITE)
    for i in range(19):
        x = -2.32+.147*i
        beam(r,"louvre",(x,2.047,.344),(x,2.258,.001),.065,.028,DARK)
    for x in (-2.36,-1.47,-.58,.309):
        stud(r,x,1.937,.39,BRASS)
    # Zlew i półka z przetworami.
    for z in (-.269,.302):
        box(r,"drainer",1.206,.878,z,1.265,.122,.186,STEEL,.009)
    for x in (.732,1.68):
        box(r,"ledge",x,.875,.016,.315,.128,.383,STEEL,.007)
    bin_insert(r,1.206,.938,.016,.697,.441,None)
    tube(r,"tap",[(1.36,.926,-.229),(1.36,1.21,-.229),(1.36,1.269,-.173),
         (1.36,1.269,.01),(1.36,1.176,.01)],.023,STEEL,8)
    for x in (1.2,1.52):
        drum(r,"valve",x,-.229,.929,1.046,.043,BRASS,8)
    box(r,"shelf",1.54,1.92,-.118,1.848,.058,.448,WOOD,.008)
    for x in (.711,2.358):
        beam(r,"brace",(x,1.715,-.326),(x,1.921,.067),.038,.043,ALLOY)
    for i in range(8):
        jar(r,.784+i*.214,1.949,-.073,.225+.045*(i%3),(FABRIC,RUST,TILE,WOOD)[i%4])
    rod(r,"rail",(.603,1.77,-.085),(2.44,1.77,-.085),.02,BRASS,9)
    for x in (.63,2.406):
        rod(r,"socket",(x,1.77,-.326),(x,1.77,-.085),.031,ALLOY,8)
    for i,x in enumerate((.81,1.175,1.617,1.9,2.12,2.301)):
        y = 1.391+.046*(i%3)
        tube(r,"hook",[(x,1.701,-.113),(x,1.795,-.105),(x,1.8,-.055),
             (x,1.705,-.04)],.012,STEEL,6)
        a = .162 if i<3 else .069
        rod(r,"handle",(x,1.732,-.04),(x,y,-.04),.024,WOOD if i%2 else INK,7)
        rod(r,"pan",(x,y,-.1),(x,y,.015),a,ALLOY if i<3 else STEEL,12,a*.84)
        rod(r,"base",(x,y,0),(x,y,.027),a*.68,DARK,12)
    turned(r,"gas",2.157,.041,[(0,.208),(.044,.208),(.096,.231),(.818,.231),
           (.921,.184),(.97,.071),(1.052,.071)],TILE,16,{0:ALLOY,5:STEEL})
    drum(r,"regulator",2.157,.041,1.04,1.077,.098,BRASS,8)
    tube(r,"hose",[(2.157,1.012,.041),(2.379,1.005,.044),(2.44,.773,.02),
         (2.415,.4,-.23),(1.741,.347,-.235)],.021,INK,7)
    panel(r,"gas_tag",2.157,.544,.267,.218,.2,.04,.032,BRASS)
    flash(r,2.157,.545,.287,.145,INK)




def awning(r, cloth, stripe, shift):
    # Wspólny krój z zakładkami, obwisłym okapem i wszytym pasem kontrastowym.
    cols = 36
    rings = []
    for i in range(cols+1):
        u = i/cols
        fold = .022*math.sin(2.19*i+shift)
        sag = math.sin(math.pi*u)
        hem = 2.084-.137*sag+.038*math.sin(1.05*i+shift)
        row = [(-1,2.52+fold-.07*sag),(-.86,2.574),(-.44,2.59+fold-.06*sag),
               (0,2.7),(.42,2.547+fold-.108*sag),(.864,2.451),
               (.956+fold,2.38+fold),(.97+fold,hem+.09),(.962+fold,hem+.04),
               (1 if i==4 else .97+fold,hem)]
        outer = [(3.6*u-1.8,y,z) for z,y in row]
        inner = [(x,y-.017,z-(.016 if j>=6 else 0)) for j,(x,y,z) in enumerate(outer)]
        rings.append(outer+inner[::-1])
    def seam(i,j):
        if j in (7,11) or i in (3,4,30,31,32):
            return stripe
        if i in (2,29) or j in (8,9,10):
            return BRASS
        return cloth
    loft(r,"tarpaulin",rings,cloth,face_mat=seam)
    for z,y in ((-.86,2.521),(0,2.652),(.864,2.392)):
        rod(r,"batten",(-1.77,y,z),(1.77,y,z),.029,ALLOY,8)
    for s in SIDES:
        x = s*1.656
        tube(r,"lashing",[(x,2.52,-.864),(x,2.586,-.864),(x+.028,2.54,-.862),
             (x+.028,2.48,-.862)],.012,BRASS,6)
        tube(r,"lashing",[(x,2.39,.864),(x,2.46,.864),(x+.028,2.42,.862),
             (x+.028,2.34,.862)],.012,BRASS,6)
        beam(r,"rafter",(x,2.505,-.862),(x,2.625,0),.052,.049,STEEL)
        beam(r,"rafter",(x,2.625,0),(x,2.352,.872),.065,.049,STEEL)
        for t in SIDES:
            z = t*.864
            top = 2.527 if t<0 else 2.394
            drum(r,"post",x,z,.026,top,.044,DARK,8)
            slab(r,"foot",x,0,z,.177,.055,.176,.022,ALLOY)
            for y in (.075,1.34+.1*s,top-.17):
                drum(r,"clamp",x,z,y-.028,y+.028,.056,BRASS,8)
            beam(r,"knee",(x,top-.35,z),(x-s*.34,top,z),.039,.044,WOOD)
    # Skrzynie pod ladą i wymienione klepki.
    box(r,"cabinet",0,.487,.38,3.257,.826,.788,NAVY,.025)
    box(r,"plinth",0,.075,.384,3.18,.15,.73,DARK,.019)
    for i in range(16):
        x = (i-7.5)*.198
        box(r,"plank",x,.487,.787,.186,.75,.049,
            WOOD if i in (1,11,12) else cloth,.009)
    for y in (.178,.826):
        box(r,"crosspiece",0,y,.833,3.322,.081,.066,ALLOY,.01)
        for x in (-1.524,-.736,.736,1.524):
            stud(r,x,y,.866,BRASS,.021)
    for s in SIDES:
        beam(r,"brace",(s*1.54,.21,.847),(s*.598,.793,.847),.061,.049,WOOD,up=(0,0,1))
    panel(r,"plate",0,.51,.828,.491,.437,.061,.055,INK)
    flash(r,0,.51,.858,.332,CREAM if stripe==NAVY else stripe)
    slab(r,"counter",0,.87,.401,3.55,.08,.914,.063,WOOD)
    box(r,"guard",0,.894,.853,3.229,.063,.05,BRASS,.009)


def produce_box(r,x,z,w,d,y,h,mat):
    box(r,"bottom",x,y+.025,z,w-.016,.05 if y==0 else .06,d-.021,DARK)
    for s in SIDES:
        box(r,"end",x+s*(w/2-.022),y+h*.5,z,.044,h-.012,d-.042,mat)
        for t in SIDES:
            box(r,"corner",x+s*(w/2-.054),y+h*.5+.005,z+t*(d/2-.043),.047,h-.01,.048,ALLOY)
        for j in range(3):
            box(r,"slat",x,y+(j+.53)*h/3,z+s*(d/2-.019),w-.014,h*.274,.038,
                WOOD if j==1 else mat)
    panel(r,"ticket",x+.072,y+h*.54,z+d/2,.19,.076,.018,.012,PAPER)
    for i in range(3):
        box(r,"code",x+.024+i*.029,y+h*.54,z+d/2+.011,.012,.043,.012,INK)


def pendant(r,x):
    tube(r,"flex",[(x+.36,2.646,0),(x,2.132,.397),(x,1.803,.52)],.014,INK,6)
    turned(r,"shade",x,.52,[(1.688,.182),(1.711,.182),(1.808,.06),(1.864,.042)],
           TILE,12,{0:BRASS,2:DARK})
    turned(r,"bulb",x,.52,[(1.567,.035),(1.606,.073),(1.703,.071)],AMBER,10)


@model((3.6,2.7,2),7500,(.32,.204,1))
def stall_food(r):
    awning(r,TILE,CREAM,.8)
    pendant(r,-.857)
    for k,x in enumerate((-1.179,-.346,.487)):
        produce_box(r,x,.402,.786,.699,.95,.257,(FABRIC,RUST,TILE)[k])
        box(r,"bed",x,1.071,.404,.691,.199,.614,FABRIC)
        for i in range(4):
            for j in range(3):
                u = x+(i-1.5)*.164+.017*math.sin(i+3*j)
                v = .403+(j-1)*.178+.017*math.cos(3*i+j)
                y = 1.15+.04*math.sin(i+j*3)
                if k==1:
                    drum(r,"stem",u,v,1.131,y+.138,.037,PAPER,6,.026)
                    turned(r,"cap",u,v,[(y+.09,.086),(y+.119,.081),(y+.166,.037)],
                           WOOD if i%2 else BRASS,7,{0:CREAM})
                else:
                    form(r,"crop",u,v,[(y-.022,.049,.048,0),(y+.062,.088,.085,0),
                         (y+.131+.037*k,.047,.048,.016)],TILE if k==0 else BRASS,7)
                    beam(r,"leaf",(u,y+.104,.01+v),(u+.039,y+.176+.041*k,v),
                         .026,.044,FABRIC)
    x = 1.249
    slab(r,"scales",x,.946,.421,.481,.106,.521,.048,TILE)
    drum(r,"spring",x,.421,1.043,1.27,.098,ALLOY,10)
    rod(r,"gauge",(x,1.171,.429),(x,1.171,.64),.153,BRASS,16)
    rod(r,"dial",(x,1.171,.625),(x,1.171,.654),.131,PAPER,16)
    for i in range(9):
        a = i*math.pi/8
        stud(r,x+.105*math.cos(a),1.171+.105*math.sin(a),.654,INK,.009)
    beam(r,"needle",(x,1.157,.664),(x-.069,1.258,.664),.014,.016,INK,up=(0,0,1))
    stud(r,x,1.171,.662,BRASS,.026)
    turned(r,"pan",x,.421,[(1.257,.128),(1.323,.266),(1.343,.264),
           (1.343,.247),(1.278,.121)],STEEL)


def cable_coil(r,x,y,z,mat):
    pts = []
    for i in range(40):
        a = i*math.pi/6
        pts.append((x+.187*math.cos(a),y+.015+.003*i,z+.187*math.sin(a)))
    tube(r,"wire",pts,.021,mat,6)
    for s in SIDES:
        box(r,"tape",x+s*.186,y+.074,z,.054,.157,.058,CREAM)


@model((3.6,2.7,2),7500,(.252,.178,1))
def stall_parts(r):
    awning(r,NAVY,BRASS,1.65)
    panel(r,"pegboard",-1.064,1.4,.099,1.058,.946,.076,.056,ALLOY)
    for i in range(5):
        x = -1.454+i*.194
        y = 1.641-.091*(i%2)
        box(r,"hook",x,y,.166,.096,.036,.089,BRASS)
        rod(r,"tool",(x,y+.047,.194),(x,y-.401,.194),.023,STEEL,6)
        rod(r,"grip",(x,y-.209,.194),(x,y-.413,.194),.042,INK if i%2 else TILE,7)
        if i%2:
            box(r,"mallet",x,y+.031,.201,.241,.077,.068,DARK)
        else:
            for s in SIDES:
                beam(r,"jaw",(x+s*.021,y+.021,.194),(x+s*.069,y+.109,.194),.037,.044,STEEL)
    for x in (-1.313,-.77):
        produce_box(r,x,.498,.504,.449,.95,.264,DARK)
        for j in range(3):
            px = x+(j-1)*.127
            box(r,"board",px,1.176,.464,.104,.306-.042*(j%2),.193,TILE)
            box(r,"chip",px,1.235,.565,.071,.087,.021,INK)
            box(r,"contact",px,1.276,.578,.045,.02,.014,BRASS)
        box(r,"packing",x,1.056,.49,.43,.143,.375,ALLOY)
    cable_coil(r,-.234,.95,.554,BRASS)
    cable_coil(r,.196,.95,.347,INK)
    # Przedramię serwisowe z dłonią, manipulator i gniazda zasilania.
    box(r,"plinth",.078,1.08,.111,.67,.273,.241,DARK,.025)
    rod(r,"joint",(-.242,1.282,.12),(.095,1.282,.12),.123,STEEL,9,.081)
    for x in (-.208,.073):
        rod(r,"socket",(x,1.282,.12),(x+.037,1.282,.12),.121,INK,10)
    box(r,"palm",.183,1.282,.12,.199,.16,.127,CREAM,.021)
    for j in range(4):
        y = 1.218+j*.041
        rod(r,"finger",(.25,y,.12),(.406-.026*abs(2-j),y,.161),.016,STEEL,6)
    box(r,"display",.078,1.115,.231,.431,.039,.023,BLUE)
    # Dron po naprawie, na płozach.
    for s in SIDES:
        tube(r,"runner",[(.987+s*.108,1.221,.267),(.987+s*.199,.958,.221),
             (.987+s*.199,.958,.619),(.987+s*.108,1.221,.537)],.022,ALLOY,6)
        for t in SIDES:
            x,z = .987+s*.354,.419+t*.211
            beam(r,"arm",(.987+s*.108,1.251,.419+t*.064),(x,1.31,z),.083,.062,STEEL)
            drum(r,"motor",x,z,1.236,1.388,.085,INK,9)
            drum(r,"light",x,z,1.317,1.349,.092,BLUE,9)
            hollow(r,"guard",(x,1.351,z),(x,1.401,z),.194,.016,ALLOY,14)
            beam(r,"spar",(x-.18,1.357,z),(x+.18,1.357,z),.027,.023,BRASS)
            beam(r,"rotor",(x-.112,1.389,z-.115*s),(x+.112,1.389,z+.115*s),.051,.023,INK)
    slab(r,"body",.987,1.162,.419,.492,.16,.436,.089,NAVY)
    slab(r,"shell",.987,1.299,.419,.42,.089,.37,.075,CREAM)
    rod(r,"camera",(.987,1.219,.59),(.987,1.219,.725),.106,ALLOY,12)
    rod(r,"lens",(.987,1.219,.718),(.987,1.219,.74),.069,BLUE,12)


@model((3.6,2.7,2),7000,(.36,.207,1))
def stall_cloth(r):
    awning(r,FABRIC,NAVY,2.67)
    rod(r,"rack",(-1.659,2.241,.864),(1.659,2.241,.864),.023,BRASS,10)
    for i,x in enumerate((-1.19,-.502,.172)):
        y = 1.904-.063*(i%2)
        tube(r,"hanger",[(x-.251,y-.106,.785),(x,y+.034,.845),(x+.25,y-.106,.785),
             (x-.251,y-.106,.785)],.016,STEEL,6)
        tube(r,"hook",[(x,y,.845),(x,2.236,.845),(x,2.268,.867),(x,2.221,.898)],.014,STEEL,6)
        poly = [(-.189,0),(-.327,.063),(-.299,.314),(-.105,.425),(-.068,.357),
                (.068,.357),(.105,.425),(.299,.314),(.327,.063),(.189,0),
                (.214,-.283),(-.215,-.283)]
        prism(r,"jacket",[(x+u,y+v-.435) for u,v in poly],"z",.691,.86,(TILE,CREAM,NAVY)[i])
        box(r,"zip",x,y-.242,.864,.023,.658,.014,BRASS)
        for s in SIDES:
            beam(r,"lapel",(x+s*.122,y-.021,.865),(x+s*.023,y-.205,.865),.045,.021,DARK,up=(0,0,1))
            panel(r,"pocket",x+s*.103,y-.477,.869,.124,.145,.024,.021,FABRIC)
            box(r,"flap",x+s*.103,y-.423,.883,.138,.047,.016,DARK)
            stud(r,x+s*.103,y-.425,.891,BRASS,.012)
    for i,x in enumerate((.765,1.301)):
        h = 1.566+.136*i
        tube(r,"loop",[(x-.079,h-.03,.337),(x-.079,h+.086,.337),
             (x+.079,h+.086,.337),(x+.079,h-.03,.337)],.019,INK,7)
        box(r,"pack",x,(h+.944)/2,.344,.481,h-.944,.394,TILE if i else NAVY,.062)
        box(r,"pouch",x,1.16,.562,.382,.337,.144,FABRIC,.042)
        box(r,"lid",x,h-.088,.456,.49,.195,.25,WOOD,.046)
        for s in SIDES:
            u=x+s*.128
            tube(r,"webbing",[(u,h-.021,.235),(u,h+.009,.476),(u,h-.056,.577),
                 (u,1.317,.628),(u,1.018,.628),(u,.974,.498)],.023,INK,6)
            box(r,"buckle",u,1.335,.629,.077,.071,.044,BRASS,.01)
    for i in range(5):
        x = -1.42+.359*i
        for j in range(1+(i==2)):
            y = 1.036+j*.18
            rod(r,"bolt",(x,y,.013+j*.025),(x,y,.631+j*.025),.09,(CREAM,WOOD,TILE,NAVY,FABRIC)[i],12)
            rod(r,"core",(x,y,.616+j*.025),(x,y,.663+j*.025),.039,WOOD,10)
            rod(r,"hollow",(x,y,.655+j*.025),(x,y,.67+j*.025),.023,INK,9)
            rod(r,"wrap",(x,y,.474+j*.025),(x,y,.532+j*.025),.098,BRASS,12)




@model((4,1.12,1),6000,(.41,.367,1))
def bar_counter(r):
    box(r,"toe",0,.075,-.089,3.94,.15,.624,INK,.016)
    box(r,"carcass",0,.557,-.094,3.986,.876,.69,RUST,.024)
    for y,h,d,mat in ((.152,.081,.732,WOOD),(.212,.029,.748,BRASS),
                      (.881,.051,.741,WOOD),(.94,.073,.782,DARK),
                      (.996,.067,.887,WOOD),(1.039,.034,.957,BRASS)):
        box(r,"cornice",0,y,-.066 if d<.8 else -.021,4,h,d,mat,.007)
    box(r,"walnut",0,1.079,0,4,.082,1,WOOD,.012)
    box(r,"underglow",0,.984,.409,3.993,.041,.039,AMBER,.007)
    for i in range(5):
        x = (i-2)*.786
        for w,h,z,m in ((.701,.602,.254,WOOD),(.635,.541,.276,DARK),
                        (.61,.516,.288,BRASS),(.583,.488,.301,RUST)):
            panel(r,"raised_panel",x,.543,z,w,h,.029,.052,m)
        for s in SIDES:
            prism(r,"inlay",[(x+s*u,.543+v) for u,v in
                  ((0,-.191),(.247,0),(0,.191),(0,.174),(.219,0),(0,-.174))],
                  "z",.31,.323,BRASS)
        if i==2:
            prism(r,"spark",bolt_outline(x,.441,.204),"z",.307,.329,BRASS)
        else:
            rod(r,"boss",(x,.543,.309),(x,.543,.334),.067,WOOD,12)
            stud(r,x,.543,.334,BRASS,.036)
    for i in range(6):
        x = (i-2.5)*.778
        box(r,"pilaster",x,.553,.284,.068,.685,.084,WOOD,.008)
        for y in (.26,.828):
            box(r,"capital",x,y,.296,.091,.054,.096,BRASS,.007)
            stud(r,x,y,.344,INK,.012)
        for y in (.337,.753):
            box(r,"collar",x,y,.307,.083,.021,.063,RUST)
        tube(r,"rail_bracket",[(x,.157,.266),(x,.138,.404),(x,.176,.452),
             (x,.205,.452)],.024,DARK,8)
        rod(r,"sleeve",(x-.031,.207,.452),(x+.031,.207,.452),.048,ALLOY,12)
    rod(r,"footrest",(-2,.207,.452),(2,.207,.452),.035,BRASS,16)
    for x in (-1.378,.781,1.344):
        rod(r,"mend",(x,.207,.452),(x+.043,.207,.452),.041,RUST,12)
    for x in (-1.474,-.5,.5,1.474):
        panel(r,"drawer",x,.637,-.438,.921,.41,.026,.045,WOOD)
        tube(r,"pull",[(x-.158,.726,-.441),(x-.158,.726,-.487),
             (x+.158,.726,-.487),(x+.158,.726,-.441)],.012,BRASS,7)


@model((.5,.48,.5),1500,(.55,.47,1))
def bar_stool(r):
    for s in SIDES:
        for t in SIDES:
            x,z = s*.148,t*.148
            drum(r,"shoe",x,z,0,.043,.039,DARK,8,.043)
            rod(r,"leg",(x,.024,z),(s*.108,.351,t*.108),.029,WOOD,8,.042)
            drum(r,"ferrule",x,z,.039,.068,.038,BRASS,8)
    hollow(r,"rest",(0,.119,0),(0,.148,0),.212,.025,BRASS,20)
    turned(r,"seat",0,0,[(.29,.189),(.32,.23),(.343,.23),(.354,.218),
           (.379,.245),(.404,.25),(.418,.25),(.461,.236),(.48,.196)],
           TILE,24,{0:RUST,1:BRASS,2:INK,5:CREAM})
    for i in range(12):
        a = i*math.pi/6
        rod(r,"tack",(.213*math.cos(a),.331,.213*math.sin(a)),
            (.237*math.cos(a),.331,.237*math.sin(a)),.009,INK,6)


def pedestal(r,x,h,a):
    turned(r,"cast_iron",x,0,[(0,a*.97),(.017,a),(.047,a),(.067,a*.87),
           (.079,a*.72),(.126,.116),(.152,.117),(.185,.079),
           (h-.19,.063),(h-.162,.107),(h-.124,.107),(h-.08,.222),(h-.063,.222)],
           DARK,16,{1:INK,3:BRASS,5:ALLOY,6:BRASS,9:BRASS,11:RUST})
    for i in range(8):
        u,v = math.cos(i*math.pi/4),math.sin(i*math.pi/4)
        beam(r,"fluting",(x+.071*u,.18,.071*v),(x+.061*u,h-.18,.061*v),
             .017,.017,ALLOY)
        drum(r,"nut",x+a*.81*u,a*.81*v,.056,.084,.016,BRASS,6)


@model((.9,1.07,.9),2000,(.5,.54,1))
def bar_table(r):
    pedestal(r,0,1.07,.306)
    turned(r,"round_top",0,0,[(.978,.38),(.998,.428),(1.015,.45),(1.048,.45),
           (1.07,.432),(1.07,.403),(1.07,.393),(1.07,.352),(1.07,.343)],
           WOOD,36,{0:RUST,1:DARK,2:BRASS,5:BRASS,7:RUST})
    for i in range(12):
        a = i*math.pi/6
        rod(r,"pin",(.436*math.cos(a+.26),1.032,.436*math.sin(a+.26)),
            (.456*math.cos(a+.26),1.032,.456*math.sin(a+.26)),.008,DARK,6)


@model((1.6,.76,.8),2000,(.58,.53,1))
def booth_table(r):
    for x in (-.442,.442):
        pedestal(r,x,.76,.257)
    box(r,"spine",0,.642,0,1.022,.066,.079,ALLOY,.012)
    slab(r,"apron",0,.668,0,1.496,.047,.717,.106,RUST)
    slab(r,"rim",0,.702,0,1.6,.041,.788,.089,BRASS)
    slab(r,"edge",0,.736,0,1.586,.019,.77,.085,DARK)
    slab(r,"inset",0,.746,0,1.53,.014,.729,.076,WOOD)
    for s in SIDES:
        for x in (-.646,-.598,.598,.646):
            rod(r,"rivet",(x,.721,s*.391),(x,.721,s*.4),.011,INK,6)


def cushion(r,x,y,z,w,d,h,mat):
    rings = []
    for level,shrink in ((0,.074),(.108,.029),(.398,.006),(.452,0),
                         (.55,0),(.625,.006),(.893,.028),(1,.067)):
        a,b = w/2-shrink,d/2-shrink
        rings.append([(x+a*u,y+h*level,z+b*v) for u,v in
                      ((-.85,-1),(.85,-1),(.966,-.965),(1,-.85),(1,.85),(.966,.965),
                       (.85,1),(-.85,1),(-.966,.965),(-1,.85),(-1,-.85),(-.966,-.965))])
    loft(r,"cushion",rings,mat,face_mat=lambda k,i: NAVY if k==3 else mat)


def patch(r,x,y,z,w,h):
    panel(r,"patch",x,y,z,w,h,.017,.024,FABRIC)
    for s in SIDES:
        for i in (-1,0,1):
            box(r,"stitch",x+i*w*.26,y+s*(h/2-.014),z+.008,.032,.006,.011,CREAM)


@model((2.6,1.05,.95),4500,(.43,.373,1))
def booth_sofa(r):
    for s in SIDES:
        for t in SIDES:
            turned(r,"foot",1.148*s,.344*t,[(0,.066),(.033,.07),(.045,.07),
                   (.132,.097)],RUST,8,{1:BRASS})
    box(r,"skirt",0,.193,0,2.526,.191,.887,WOOD,.033)
    box(r,"welt",0,.257,0,2.565,.033,.913,BRASS,.01)
    box(r,"frame",0,.639,-.364,2.524,.81,.222,NAVY,.059)
    box(r,"roll",0,.976,-.317,2.526,.148,.258,TILE,.064)
    # Pikowanie z wklęsłymi szwami i guzikami w węzłach rombów.
    for j in range(5):
        for i in range(19):
            x = (i-9)*.113
            y = .477+j*.107
            if (i+j)%2:
                if j in (1,2,3):
                    rod(r,"button",(x,y,-.262),(x,y,-.181),.017,BRASS,7)
                continue
            rings = [[(x+a*scale,y+b*scale,z) for a,b in
                      ((-.115,0),(0,-.109),(.115,0),(0,.109))]
                     for z,scale in ((-.279-.006*((i+2*j)%5),.975),(-.201,.96),(-.168,.78),(-.157,.37))]
            loft(r,"quilt",rings,TILE)
    for i in (-1,0,1):
        x = i*.721
        cushion(r,x,.27,.11,.715,.71,.18,TILE)
        for dx in (-.245,.245):
            stud(r,x+dx,.181,.443,BRASS,.014)
    for s in SIDES:
        x = s*1.178
        box(r,"arm",x,.487,.068,.244,.608,.793,NAVY,.058)
        box(r,"armrest",x,.738,.06,.237,.15,.798,TILE,.054)
        panel(r,"endcap",x,.499,.463,.146,.328,.017,.039,WOOD)
        for y in (.39,.615):
            stud(r,x,y,.466,BRASS)
    patch(r,-.862,.363,.4615,.214,.093)
    patch(r,.701,.172,.443,.249,.119)




@model((.95,1.8,.7),6000,(.418,.235,1))
def jukebox(r):
    # Głęboka wnęka za szybą z obrotowym magazynkiem płyt.
    spring = 1.325
    contour = [(-.469,.081),(.469,.081)]+[
        (.469*math.cos(i*math.pi/24),spring+.475*math.sin(i*math.pi/24)) for i in range(25)]
    prism(r,"cabinet",contour,"z",-.35,.052,NAVY)
    box(r,"baffle",0,.514,.154,.905,.915,.284,RUST,.024)
    arc(r,"recess","z",.144,.247,.469,.469,spring-.009,0,180,.169,DARK,24)
    for s in SIDES:
        box(r,"jamb",s*.389,1.119,.15,.139,.401,.233,DARK,.015)
    for radius,thick,z,mat in ((.466,.039,.266,BRASS),(.42,.053,.286,VIOLET),
                               (.359,.022,.294,BRASS),(.326,.017,.302,AMBER)):
        arc(r,"halo","z",z,.067,radius,radius,spring,0,180,thick,mat,24)
        for s in SIDES:
            box(r,"reed",s*(radius-thick/2),.735,z,thick,1.18,.065,mat)
    for s in SIDES:
        x = s*.39
        for y in (.22,.792,.958,1.312):
            panel(r,"clasp",x,y,.296,.163,.072,.062,.014,BRASS)
            stud(r,x,y,.329,INK)
        for j in range(8):
            box(r,"vent",s*.466,.438+j*.041,-.131,.018,.017,.289,INK)
        box(r,"hinge",s*.464,.931,-.258,.022,.168,.042,ALLOY,.007)
    for y,w,h,d,m in ((.053,.95,.106,.666,DARK),(.108,.933,.041,.65,BRASS),
                       (.155,.912,.056,.635,WOOD)):
        slab(r,"plinth",0,y-h/2,0,w,h,d,.06,m)
    for i,x in enumerate((-.133,.128,0)):
        y,z = (1.252,.093+i*.047) if i<2 else (1.356,.186)
        rod(r,"vinyl",(x,y,z-.016),(x,y,z+.014),.168,INK,24)
        rod(r,"label",(x,y,z+.006),(x,y,z+.024),.063,(AMBER,VIOLET,TILE)[i],16)
        stud(r,x,y,z+.024,BRASS,.018)
        arc(r,"groove","z",z+.015,.008,.143,.143,y,19,154,.006,ALLOY,12,offset=x)
        rod(r,"spindle",(x,y,.028),(x,y,z),.021,STEEL,8)
    for j in range(5):
        box(r,"magazine",0,1.027+j*.027,.128,.55,.016,.193,ALLOY if j%2 else INK)
    rod(r,"armature",(.216,1.085,.211),(.216,1.343,.211),.014,BRASS,8)
    rod(r,"pickup",(.216,1.332,.211),(.088,1.421,.226),.017,STEEL,8)
    box(r,"stylus",.093,1.421,.225,.064,.03,.042,BRASS)
    glazing = [(-.324,.968),(.324,.968)]+[
        (.324*math.cos(i*math.pi/18),spring+.324*math.sin(i*math.pi/18)) for i in range(19)]
    prism(r,"window",glazing,"z",.24,.252,GLASS)
    panel(r,"control",0,.895,.298,.714,.218,.079,.047,ALLOY)
    panel(r,"dial",0,.932,.337,.566,.091,.022,.015,INK)
    for i in range(13):
        box(r,"key",(i-6)*.044,.841,.336,.036,.056,.028,CREAM if i%4 else AMBER,.006)
    for s in SIDES:
        for i in range(4):
            box(r,"vu",s*(.147+.033*i),.929,.347,.018,.02+.009*i,.006,AMBER)
    sign = lettering(r,"ISKRA",0,.908,.35,.078,CREAM)
    solid = sign.modifiers.new("litery","SOLIDIFY")
    solid.thickness = .012
    bpy.ops.object.modifier_apply(modifier=solid.name)
    panel(r,"speaker",0,.477,.299,.597,.574,.024,.059,BRASS)
    panel(r,"cloth",0,.477,.311,.558,.535,.016,.047,INK)
    for i in range(-9,10):
        for s in SIDES:
            a = .053*i
            b = .244-abs(a)/2
            beam(r,"mesh",(a/2-b,.478+s*(a/2+b),.321+.004*s),
                 (a/2+b,.478+s*(a/2-b),.321+.004*s),.009,.008,ALLOY,up=(0,0,1))
    rod(r,"crest",(0,.478,.297),(0,.478,.332),.129,BRASS,16)
    rod(r,"enamel",(0,.478,.323),(0,.478,.34),.109,NAVY,16)
    flash(r,0,.478,.34,.163,AMBER)


@model((.6,.48,.6),1500,(.58,.446,1))
def crate_seat(r):
    slab(r,"base",0,0,0,.592,.056,.592,.037,DARK)
    for s in SIDES:
        for t in SIDES:
            box(r,"post",s*.258,.188,t*.258,.057,.322,.057,ALLOY,.007)
        for j in range(3):
            y = .084+.086*j
            box(r,"slat",0,y,s*.269,.58,.065,.037,TILE if j!=1 else WOOD)
            box(r,"slat",s*.261,y,0,.04,.063,.49,TILE)
            for x in (-.258,.258):
                rod(r,"pin",(x,y,s*.274),(x,y,s*.3),.012,BRASS,6)
        for t in SIDES:
            box(r,"grip",t*.199,.302,s*.271,.177,.069,.042,TILE)
            box(r,"grip",s*.268,.302,t*.179,.042,.072,.147,TILE)
        box(r,"divider",s*.081,.166,0,.019,.287,.51,RUST)
        box(r,"divider",0,.164,s*.081,.51,.281,.018,RUST)
    slab(r,"lip",0,.321,0,.6,.046,.6,.033,BRASS)
    cushion(r,0,.352,0,.572,.544,.128,FABRIC)
    patch(r,.114,.413,.264,.17,.086)
    for x in (-.173,.173):
        box(r,"strap",x,.168,.289,.039,.312,.019,DARK)
        box(r,"buckle",x,.19,.292,.058,.068,.016,BRASS)


def vented_shell(r):
    # Dwie warstwy blachy, brzegi okien wywinięte do środka. Bez ciemnych atrap otworów.
    n = 32
    levels = (.075,.198,.267,.441,.646,.742,.831,.931)
    def solid(i,j):
        return not ((j in (1,5) and i%2==0) or (j==3 and i%4 in (1,2)))
    verts = [(a*math.cos(i*math.tau/n),y,a*math.sin(i*math.tau/n))
             for y in levels for a in (.363,.338) for i in range(n)]
    faces = []
    for j in range(len(levels)-1):
        for i in range(n):
            if not solid(i,j):
                continue
            a = 2*j*n+i
            b = 2*j*n+(i+1)%n
            c,d = b+2*n,a+2*n
            faces += [(a,b,c,d),(a+n,d+n,c+n,b+n)]
            if not solid(i-1,j):
                faces.append((a,d,d+n,a+n))
            if not solid(i+1,j):
                faces.append((b,b+n,c+n,c))
            if not j or not solid(i,j-1):
                faces.append((a,a+n,b+n,b))
            if j==len(levels)-2 or not solid(i,j+1):
                faces.append((c,c+n,d+n,d))
    surface(r,"slotted_drum",verts,faces,RUST)


@model((.9,.95,.9),3000,(.47,.65,1))
def fire_barrel(r):
    vented_shell(r)
    for y,m in ((.096,DARK),(.349,ALLOY),(.696,DARK),(.921,ALLOY)):
        hollow(r,"hoop",(0,y-.029,0),(0,y+.029,0),.384,.052,m,20)
    drum(r,"firebed",0,0,.09,.592,.347,AMBER,20)
    for i in range(15):
        a = i*2.4
        d = .261*math.sqrt(i/15)
        x,z = d*math.cos(a),d*math.sin(a)
        drum(r,"coal",x,z,.578-.0041*i,.628+.086*math.sin(1.38*i)**2,.09,
             INK if i%3 else AMBER,6,.053)
    for i in range(4):
        for s in SIDES:
            p = s*.166
            if i%2:
                box(r,"brick",p,.052,(-1 if i==1 else 1)*.388,.294,.104,.124,STONE,.018)
            else:
                box(r,"brick",(-1 if i==0 else 1)*.388,.052,p,.124,.104,.294,RUST,.018)
    for i in range(8):
        a = i*math.pi/4
        x,z = .363*math.cos(a),.363*math.sin(a)
        rod(r,"rib",(x,.111,z),(x,.91,z),.021,DARK,6)


def sack(r,x,y,z,h,a,mat):
    form(r,"sack",x,z,[(y,.72*a,.62*a,0),(y+.059,a,.815*a,0),
         (y+.49*h,.97*a,.87*a,.013),(y+.79*h,.77*a,.71*a,.024),
         (y+.903*h,.24*a,.21*a,.05),(y+h,.367*a,.3*a,.064)],mat,10)
    drum(r,"twine",x,z+.05,y+h*.873,y+h*.926,.076,BRASS,9)
    tube(r,"seam",[(x,y+.042,z+.77*a),(x+.018,y+.49*h,z+.87*a),
         (x-.012,y+.79*h,z+.71*a+.02),(x,y+.9*h,z+.05+.21*a)],.011,CREAM,5)


@model((1.8,1.2,1.2),4000,(.55,.417,1))
def market_crates(r):
    for i in range(3):
        x,z = (-.482,-.226) if i!=1 else (-.447,-.187)
        y = i*.4
        produce_box(r,x,z,.836,.748,y,.4,(WOOD,TILE,RUST)[i])
        for j in range(4):
            box(r,"lid",x+(j-1.5)*.198,y+.374,z,.191,.043,.697,WOOD,.006)
        for s in SIDES:
            box(r,"band",x+s*.274,y+.201,z+.009,.046,.383,.761,ALLOY)
            stud(r,x+s*.274,y+.179,z+.39,BRASS)
    x,z = .487,-.207
    turned(r,"cask",x,z,[(0,.287),(.057,.317),(.39,.358),(.748,.322),
           (.804,.311),(.804,.282),(.774,.269)],WOOD,16,{0:DARK,4:RUST})
    for y,a in ((.088,.332),(.294,.359),(.61,.355),(.752,.335)):
        hollow(r,"hoop",(x,y-.023,z),(x,y+.023,z),a,.029,ALLOY,16)
    for i in range(16):
        u,v = math.cos(i*math.pi/8),math.sin(i*math.pi/8)
        tube(r,"stave",[(x+a*u,y,z+a*v) for y,a in
             ((.046,.319),(.39,.359),(.762,.319))],.007,RUST,5)
    for i in range(3):
        box(r,"lid_seam",x,.774,z+.109*(i-1),.491 if i==1 else .462,.012,.009,RUST)
    drum(r,"stopper",x+.135,z,.77,.801,.046,BRASS,10)
    sack(r,.376,.766,-.24,.434,.226,CREAM)
    sack(r,-.512,0,.371,.563,.246,FABRIC)
    sack(r,-.029,0,.369,.693,.245,CREAM)
    sack(r,.622,0,.34773,.436,.278,FABRIC)



def export(name):
    build,size,budget,direction = MODELS[name]
    ba.reset_scene()
    root = ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    meshes = list(root.children)
    points = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = [min(p[i] for p in points) for i in (0,2,1)]
    hi = [max(p[i] for p in points) for i in (0,2,1)]
    triangles = sum(len(p.vertices)-2 for o in meshes for p in o.data.polygons)
    print(f"[life] {name} {triangles}/{budget} tri, {lo} .. {hi}",flush=True)
    if triangles > budget:
        raise ValueError(f"{name}: przekroczony budżet")
    w,h,d = size
    if max(abs(a-b) for a,b in zip(lo+hi, [-w/2,0,-d/2,w/2,h,d/2])) > .0001:
        raise ValueError(f"{name}: AABB lub środek podstawy")
    used = sorted({m.name for o in meshes for m in o.data.materials})
    ba.export_glb(root,str(REPO / "public/assets/models/city" / (name+".glb")),animations=False)

    def view(vector):
        return (-ba._city_point(vector)).to_track_quat("-Z","Y")
    root.rotation_mode = "QUATERNION"
    root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
    studio(root,PREVIEWS/(name+".png"))
    return {"model":name,"size":size,"triangles":triangles,"materials":used}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",nargs="+")
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only = [n for item in opts.only or [] for n in item.split(",") if n]
    unknown = sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    path = PREVIEWS/"report.json"
    previous = json.loads(path.read_text(encoding="utf8")) if only and path.exists() else []
    report = {entry["model"]:entry for entry in previous}
    for name in only or MODELS:
        report[name] = export(name)
    entries = [report[name] for name in MODELS if name in report]
    path.write_text(json.dumps(entries,indent=2)+"\n",encoding="utf8")


if __name__ == "__main__":
    main()
