"""Peron i zaplecze Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_yard.py -- [--only kz_track]
"""
import random
import sys
from math import cos, sin, pi, tau, sqrt
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk, surface
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, loft, spark,
    fan, arc, SIDES, STEEL, DARK, ALLOY, INK, AMBER, RUBBER, RUST, CREAM, BRASS,
    NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_yard"
model = H.model


def shaft(r,x0,x1,y,z,a,m,n=10):
    rod(r,"shaft",(x0,y,z),(x1,y,z),a,m,n)


def loop(r,x,y,z,w,h,t,m,n=16,sides=5):
    wire(r,[(x+w*cos(tau*i/n),y+h*sin(tau*i/n),z) for i in range(n+1)],t,m,sides)


def lathe(r,x,y,z,profile,m,n=12,bands=None,cap=None):
    loft(r,"turned",[[(x+a*cos(tau*i/n),y+b,z+a*sin(tau*i/n)) for i in range(n)]
                     for b,a in profile],m,top_mat=cap,
         face_mat=lambda k,i: bands.get(k) if bands else None)


def edge(r,worn):
    rng = random.Random(72 if worn else 12)
    # Oba warianty mają identyczne przekroje na stykach X = ±2.
    outline = [(-2,-.5),(2,-.5),(2,.471)]
    if worn:
        outline += [(1.49,.471),(1.41,.379),(1.35,.394),(1.16,.306),(1.11,.381),(.96,.471)]
    prism(r,"aggregate",outline+[(-2,.471)],"y",0,.25,ALLOY)
    for i in range(8):
        x = i*.5-1.75
        left = -2 if i==0 else x-.247
        right = 2 if i==7 else x+.247
        box(r,"coping",(left+right)/2,.268,-.24,right-left,.041,.52,CREAM)
        if worn and i==3:
            box(r,"repair",x,.266,.22,.496,.053,.41,DARK)
            for k in range(5):
                for j in range(4):
                    chunk(r,"tread",(x+(k-2)*.091,.295,.073+j*.097),(.071,.01,.021),
                          (0,42*(-1)**(j+k),0),STEEL)
            continue
        path = [(left,.016),(right,.016),(right,.433)]
        if worn and i==6:
            path += [(1.386,.364),(1.33,.38),(1.156,.289),(1.085,.386)]
        prism(r,"ochre",path+[(left,.433)],"y",.246,.2925,BRASS)
        for j in range(4):
            w = rng.uniform(.14,.41) if worn else .42
            z = .072+.101*j
            if worn and (i==6 and j>=2 or (i,j) in ((0,1),(4,2),(5,0))):
                continue
            box(r,"rib",x,.294,z,w,.012,.038,CREAM)
    path = [(-2,0),(2,0)]
    if worn:
        path[1:1] = [(.86,0),(1.04,-.048),(1.17,-.141),(1.32,-.065),(1.49,0)]
    loft(r,"angle",[[(x,y,z+d) for y,z in ((.17,.463),(.17,.5),(.3,.5),(.3,.423),
         (.267,.423),(.267,.463))] for x,d in path],STEEL,face_mat=lambda k,i: DARK if i==1 else None)
    for i in range(8):
        x = -.25+(.5*i-1.5)
        if worn and i==6:
            continue
        disc(r,x,.229,.494,.028,.012,STEEL,6)
        for j in range(2):
            u = x+j*.054
            prism(r,"runoff",[(u-.02,.169),(u+.018,.17),(u,.02+rng.random()*.11)],
                  "z",.467,.476,RUST if j else DARK)
    faces = [(0,1,2),(0,3,1),(1,3,2),(2,3,0)]
    for i in range(48):
        x = rng.uniform(-1.96,1.96)
        z = rng.uniform(-.448,-.032)
        w = rng.uniform(.009,.042)
        m = rng.choice((STEEL,FABRIC,WOOD,ALLOY))
        if i%2:
            surface(r,"fleck",[(x-w,.292,z),(x,.292,z+w),(x+w,.292,z-w*.36),
                    (x,.279,z)],faces,m)
        elif not worn or x<.85:
            surface(r,"chip",[(x-w,.09,.475),(x+w,.076,.475),(x,.09+w,.475),
                    (x,.09,.46)],faces,m)
    for x in (-1.41,.27,1.66):
        for j in range(3):
            chunk(r,"scuff",(x+j*.029,.294,.122),(.018,.008,.075-j*.012),(0,39,0),RUST)
    if worn:
        for i in range(9):
            x = 1.166+i*.018
            z = .35+(x-1.17)*.507
            rod(r,"moss",(x,.207,z),(x+.012*sin(i*3),.102+.051*cos(i*2),z+.035),
                .024,TILE,4,.011)
        for i in range(2):
            rod(r,"tendril",(1.19+i*.076,.184,.368+i*.038),
                (1.21+i*.076,.048,.399+i*.038),.019,TILE,4,.006)


@model((.36,.74,1),1200)
def platform_edge(r):
    edge(r,False)


@model((.36,.74,1),1500)
def platform_edge_worn(r):
    edge(r,True)


@model((.32,.81,1),900)
def track(r):
    for s in SIDES:
        z = s*.7175
        profile = [(-.077,.125),(.077,.125),(.077,.154),(.021,.18),(.021,.245),
                   (.0415,.258),(.0415,.3),(-.0415,.3),(-.0415,.258),(-.021,.245),
                   (-.021,.18),(-.077,.154)]
        loft(r,"rail",[[(x,y,z+d) for d,y in profile] for x in (-2,2)],RUST,
             face_mat=lambda k,i: STEEL if 5<=i<=7 else DARK if i in (3,9) else None)
    for i,w in enumerate((.23,.244,.21,.253,.225,.241)):
        x = (2*i-5)/3
        if i==4:
            for s in SIDES:
                path = [(-w/2,s*1.241),(w/2,s*1.241),(w/2,.27),(.014,.19),(.03,.13),(-w/2,.06)]
                prism(r,"split",[(x+u,v+.009*s) for u,v in path],"y",0,.125,WOOD,{2:INK,3:INK,4:INK})
        else:
            slab(r,"tie",x,0,0,w,.125,2.5,.034,WOOD if i!=1 else FABRIC)
        for s in SIDES:
            for k in SIDES:
                z = s*.7175+k*.099
                box(r,"clip",x,.148,z,.113,.051,.089,ALLOY)
                drum(r,"screw",x,z+k*.014,.169,.205,.035,BRASS,4)


@model((.33,-.46,1),1800)
def pipe_run(r):
    for y,z,a,x,m in ((.224,-.267,.156,-.85,TILE),(.179,.04,.109,.92,ALLOY),
                      (.131,.287,.06,-1.69,BRASS)):
        shaft(r,-2,2,y,z,a,m,12)
        for k in SIDES:
            shaft(r,x+.042*k-.036,x+.042*k+.036,y,z,a+.042,DARK if k<0 else STEEL,8)
        shaft(r,x-.02,x+.021,y,z,a+.032,INK,8)
        for i in range(4):
            t = i*pi/2
            shaft(r,x-.094,x+.094,y+(a+.019)*cos(t),z+(a+.019)*sin(t),.016,BRASS,4)
    shaft(r,-.45,.64,.224,-.267,.179,FABRIC,12)
    for x in (-.43,-.29,.49,.61):
        shaft(r,x-.017,x+.017,.224,-.267,.187,STEEL,12)
    loft(r,"patch",[[(x,.224+a*sin(t),-.267+a*cos(t)) for a,t in
         ((.17,-2.14),(.185,-2.14),(.194,-1.72),(.185,-1.3),(.17,-1.3))]
         for x in (-.217,.264)],WOOD)
    for x in (-1.34,1.51):
        box(r,"hanger",x,.035,0,.113,.07,.94,DARK)
        for s in SIDES:
            drum(r,"stay",x,s*.433,.026,.642,.019,STEEL,6)
            box(r,"mount",x,.65,.413*s,.19,.06,.114,ALLOY)
            drum(r,"nut",x,s*.433,.06,.105,.034,BRASS,6)
        for y,z,a in ((.224,-.267,.17),(.179,.04,.122),(.131,.287,.073)):
            wire(r,[(x,.052,z-a)]+[(x,y+a*sin(i*pi/4),z-a*cos(i*pi/4))
                 for i in range(5)]+[(x,.052,z+a)],.016,STEEL,4)
    wire(r,[(-1.09+i*.084,.131+.068*cos(i*pi/4),.287+.068*sin(i*pi/4))
            for i in range(25)],.012,INK,4)
    disc(r,.41,.179,.28,.048,.141,ALLOY,8)
    disc(r,.41,.179,.266,.072,.086,BRASS,8)
    loop(r,.41,.179,.427,.142,.142,.019,BRASS,12)
    for i in range(3):
        strip(r,.41,.179,.427,.14*sin(i*tau/3),.14*cos(i*tau/3),.026,BRASS,.021)
    disc(r,.41,.179,.407,.037,.055,STEEL,6)


def pouch(r,x,y,z,w,h,d,m):
    form(r,"bag",x,z,[(y,w*.43,d*.44,0),(y+h*.14,w*.5,d*.5,0),
         (y+h*.75,w*.49,d*.46,0),(y+h,w*.39,d*.32,-d*.04)],m,10)
    panel(r,"pocket",x,y+h*.47,z+d*.44,w*.67,h*.54,d*.18,h*.065,WOOD)
    box(r,"flap",x,y+h*.67,z+d*.52,w*.69,h*.18,d*.11,FABRIC)
    for s in SIDES:
        box(r,"buckle",x+s*w*.2,y+h*.56,z+d*.56,w*.094,h*.15,d*.097,BRASS)
    wire(r,[(x+u*w,y+v*h,z) for u,v in ((-.23,.9),(-.2,1.15),(.18,1.15),(.23,.89))],.012,RUST)


@model((.47,.54,1),3800)
def field_cot(r):
    for s in SIDES:
        shaft(r,-.95,.95,.421,s*.371,.029,STEEL,12)
        for k in SIDES:
            shaft(r,.903*k-.042,.903*k+.042,.421,s*.371,.033,DARK)
        disc(r,s*.898,.427,-.371,.023,.742,ALLOY)
    for s in SIDES:
        box(r,"hem",s*.884,.463,0,.015,.042,.599,CREAM)
    for x in (-.722,.718):
        for s in SIDES:
            u = x+s*.024
            rod(r,"leg",(u,.025,-s*.333),(u,.42,s*.372),.023,ALLOY,8)
            slab(r,"boot",u,0,-s*.333,.078,.047,.115,.014,RUBBER)
        shaft(r,x-.063,x+.063,.212,0,.037,BRASS,8)
    slab(r,"canvas",0,.419,0,1.825,.061,.639,.042,FABRIC)
    for s in SIDES:
        box(r,"seam",0,.47,s*.299,1.73,.024,.016,WOOD)
        wire(r,[(-.86+.086*i,.48 if i%2 else .442,(.294 if i%2 else .378)*s)
             for i in range(21)],.009,CREAM,5)
    for x,z,w,m in ((.035,.13,.224,TILE),(-.282,-.135,.19,WOOD)):
        slab(r,"patch",x,.476,z,w,.008,.163,.028,m)
        for j in range(5):
            box(r,"thread",x+w*(j-2)*.16,.485,z+.068,.011,.008,.032,PAPER)
    # Poszewka ze ściągniętymi końcami i załamaniem wzdłuż szwu.
    loft(r,"sack",[[(x,.526+.073*h*sin(tau*i/12),-.017+.274*w*cos(tau*i/12))
         for i in range(12)] for x,h,w in ((-.874,.29,.88),(-.806,.81,1),(-.665,1,1.06),
         (-.512,.73,.96),(-.456,.2,.91))],CREAM,face_mat=lambda k,i: WOOD if i==0 else None)
    for j in range(5):
        strip(r,-.839+.067*j,.535,.224,.025,.023,.009,RUST,.06)
    for i,(a,b,m) in enumerate(((-.314,-.226,NAVY),(-.226,-.186,PAPER),(-.186,-.154,TILE),
                               (-.154,.128,NAVY),(.128,.152,BRASS),(.152,.206,CREAM),(.206,.317,NAVY))):
        disc(r,.657,.55,a,.071,b-a,m,16)
    for z in (-.268,.252):
        disc(r,.657,.55,z,.08,.033,WOOD,12)
        box(r,"clasp",.657,.627,z+.016,.052,.016,.045,BRASS)
    wire(r,[(.657+.0013*i*cos(.56*i),.55+.0013*i*sin(.56*i),.318) for i in range(42)],.005,CREAM,4)
    pouch(r,.336,0,.128,.491,.313,.36,TILE)
    for x in (-.42,-.225):
        form(r,"sole",x,.19,[(0,.079,.153,0),(.04,.087,.164,0)],INK,10)
        form(r,"shoe",x,.19,[(.036,.084,.162,0),(.093,.084,.158,0),(.131,.076,.1,-.04),
             (.206,.075,.084,-.064),(.215,.062,.069,-.064),(.171,.06,.059,-.064)],RUST,10)
        drum(r,"sock",x,.126,.17,.176,.059,INK,8)
        for j in range(3):
            wire(r,[(x+u,.11+j*.029,(.313,.267,.241)[j]+v)
                 for u,v in ((-.056,-.04),(0,0),(.056,-.04))],.008,CREAM,5)


def candle(r,x,y,z,h,m):
    lathe(r,x,y,z,[(0,.042),(.009,.049),(h*.71,.047),(h*.76,.052),(h*.8,.05),
          (h*.8,.038),(h*.72,.037)],m,9,{0:DARK,3:STEEL,4:STEEL},INK)
    drum(r,"wax",x,z,y+h*.71,y+h,.031,CREAM,8,.029)
    drum(r,"wick",x,z,y+h-.003,y+h+.019,.005,INK,4)
    form(r,"flame",x,z,[(y+h+.012,.009,.009,0),(y+h+.03,.016,.016,0),
         (y+h+.067,.002,.003,-.012)],AMBER,6)


def flower(r,x,y,z,dx,h,m):
    wire(r,[(x,y,z),(x+dx*.33,y+h*.6,z-.013),(x+dx,y+h,z)],.005,TILE)
    rod(r,"leaf",(x+dx*.33,y+h*.6,z-.012),(x+dx*.33+.057,y+h*.78,z),.015,FABRIC,5,.003)
    for i in range(5):
        a = i*tau/5
        rod(r,"foil",(x+dx,y+h,z),(x+dx+.044*cos(a),y+h+.044*sin(a),z+.009),
            .009,m,5,.022)
    disc(r,x+dx,y+h,z,.019,.027,BRASS,8)


@model((.26,.39,1),3500)
def shrine(r):
    for i in range(3):
        box(r,"board",0,.032+i*.069,-.112,1.3,.064,.39,WOOD)
    for s in SIDES:
        box(r,"cleat",s*.571,.101,.084,.093,.198,.031,RUST)
        for y in (.037,.164):
            disc(r,s*.571,y,.094,.012,.014,STEEL,6)
    loft(r,"linen",[[(x,.201,-.311),(x,.219,-.311),(x,.219,.114),(x,.071+d,.13),
         (x,.071+d,.114),(x,.201,.099)] for x,d in
         [(-.498+i*.083,.018*cos(i*2.7)) for i in range(13)]],CREAM,
         face_mat=lambda k,i: TILE if k in (1,10) else None)
    for x,w,h,m in ((-.23,.278,.371,NAVY),(.117,.25,.318,WOOD)):
        y = .219+h/2
        panel(r,"frame",x,y,-.211,w,h,.043,.014,m)
        panel(r,"fillet",x,y,-.184,w-.031,h-.033,.019,.009,BRASS)
        box(r,"photo",x,y,-.17,w-.053,h-.062,.016,PAPER)
        disc(r,x-.01,y+.033,-.165,.056,.012,DARK,12)
        prism(r,"portrait",[(x+u,y+v) for u,v in ((-.087,-.104),(-.082,-.069),(-.029,-.035),
             (-.022,.01),(.016,.01),(.019,-.034),(.076,-.059),(.087,-.104))],"z",-.166,-.151,DARK)
        beam(r,"stand",(x,y,-.222),(x,.222,-.306),.035,.013,ALLOY)
    for i,(x,z,h) in enumerate(((-.57,-.062,.193),(-.404,.031,.127),(-.25,-.041,.175),
            (-.079,.023,.14),(.106,-.054,.107),(.293,.04,.18),(.566,-.094,.235),
            (-.302,.226,.093),(-.151,.249,.133))):
        candle(r,x,0 if i>6 else .219 if abs(x)<.498 else .202,z,h,(ALLOY,TILE,WOOD)[i%3])
    lathe(r,.394,.219,-.139,[(0,.068),(.093,.076),(.128,.051),(.159,.06)],NAVY,10,{2:BRASS},INK)
    for dx,h in ((-.072,.164),(.064,.14)):
        flower(r,.393,.352,-.133,dx,h,PAPER)
    lathe(r,.402,0,.219,[(0,.064),(.137,.079),(.146,.082),(.146,.069),(.103,.061)],CREAM,12,{1:NAVY},RUST)
    loop(r,.494,.079,.218,.048,.045,.009,ALLOY,10,4)
    box(r,"strap",.104,.008,.222,.315,.016,.043,RUST)
    drum(r,"watch",.083,.222,.01,.036,.056,BRASS,12)
    drum(r,"dial",.083,.222,.032,.04,.045,PAPER,12)
    for u,v in ((.026,.018),(-.012,.037)):
        beam(r,"hand",(.083,.041,.222),(.083+u,.041,.222+v),.006,.007,INK)


def crate(r,x,y,z,m):
    slab(r,"base",x,y,z,.782,.038,.72,.035,RUST)
    for s in SIDES:
        for k in SIDES:
            box(r,"corner",x+.356*s,y+.153,z+.318*k,.067,.304,.075,m)
        for j in range(3):
            b = y+.069+j*.094
            box(r,"lath",x,b,z+s*.362,.8,.075,.039,m if j!=1 else WOOD)
            box(r,"end",x+.374*s,b,z,.043,.077,.63,WOOD)
            for k in SIDES:
                box(r,"pin",x+.356*k,b,z+s*.38,.026,.023,.012,DARK)


def bulb(r,x,y,z,a,m):
    form(r,"root",x,z,[(y,a*.41,a*.38,0),(y+a*.66,a,a,0),
         (y+a*1.35,a*.79,a*.81,0),(y+a*1.54,a*.22,a*.23,0)],m,8)


@model((.52,.46,1),5500)
def produce_crates(r):
    for i,(x,z,m) in enumerate(((-.5,-.218,WOOD),(-.375,-.17,TILE),(-.483,-.088,WOOD))):
        crate(r,x,.305*i,z,m)
    box(r,"straw",-.483,.733,-.088,.681,.18,.62,FABRIC)
    for j in range(3):
        for i in range(3):
            x,z = -.691+i*.205,-.282+j*.206
            a = .092+.007*sin(i+4*j)
            bulb(r,x,.818,z,a,CREAM if j==2 else TILE)
            for k in SIDES:
                rod(r,"leaf",(x,.938,z),(x+k*.059,.993+.043*cos(4*i+j+k),z+.016),
                    .024,FABRIC if k==1 else TILE,5,.038)
    for i in range(3):
        x,z = -.655+i*.18,-.147+.084*sin(i*3)
        bulb(r,x,.963,z,.09,FABRIC)
        for k in SIDES:
            rod(r,"heart",(x,.996,z+k*.071),(x+.018*k,1.128,z+k*.041),.047,TILE,6,.037)
        for s in SIDES:
            rod(r,"leaf",(x+.047*s,1.04,z),(x+.018*s,1.178-.014*i,z+.032),
                .035,FABRIC,7,.055)
    # Wiszący kartonik z pięcioma kreskami.
    box(r,"ticket",-.36,.796,.302,.232,.15,.014,PAPER)
    for i in range(4):
        strip(r,-.424+i*.044,.749,.31,.005,.089,.009,DARK)
    strip(r,-.449,.752,.315,.18,.068,.011,INK)
    box(r,"clip",-.36,.874,.301,.036,.067,.033,DARK)
    lathe(r,.586,0,-.275,[(0,.219),(.094,.291),(.513,.278),(.72,.152),
          (.779,.061),(.851,.138)],FABRIC,12,{3:CREAM,4:WOOD},RUST)
    drum(r,"tie",.586,-.275,.756,.797,.092,BRASS,10)
    for i in range(2):
        for j in range(2-i):
            x,z = .118,.255+j*.206+i*.103
            lathe(r,x,i*.236,z,[(0,.085),(.012,.098),(.031,.088),(.211,.088),
                  (.222,.099),(.236,.098)],ALLOY,10,{0:STEEL,3:DARK,4:STEEL})
    # Waga z szalką i widoczną sprężyną.
    slab(r,"foot",.562,0,.31,.676,.096,.515,.054,NAVY)
    panel(r,"scale",.562,.25,.257,.408,.348,.31,.074,TILE)
    for a,z,m in ((.18,.396,BRASS),(.153,.425,PAPER)):
        disc(r,.562,.255,z,a,.036,m,16)
    for i in range(-5,6):
        a = i*.41
        strip(r,.562+.133*sin(a),.255+.133*cos(a),.463,-.026*sin(a),-.026*cos(a),.009,DARK)
    strip(r,.562,.255,.47,-.084,.066,.015,RUST,.024)
    disc(r,.562,.255,.459,.021,.028,BRASS)
    wire(r,[(.562+.088*cos(i*pi/4),.409+.005*i,.31+.088*sin(i*pi/4))
            for i in range(27)],.013,STEEL,5)
    lathe(r,.562,.532,.31,[(0,.108),(.054,.272),(.081,.29),(.081,.272),(.029,.185)],STEEL,14)
    for i in range(7):
        a = i*tau/7
        bulb(r,.562+.151*cos(a),.564,.31+.151*sin(a),.067,BRASS if i%2 else WOOD)
    bulb(r,.562,.56,.31,.094,BRASS)
    for i in range(4):
        a = i*pi/2
        bulb(r,.562+.085*cos(a),.667,.31+.085*sin(a),.077,BRASS)
    for i in range(12):
        a = tau*i/12
        wire(r,[(.562+w*cos(a+t),y,.31+w*sin(a+t)) for w,y,t in
             ((.186,.579,0),(.222,.627,.17),(.18,.721,0),(.12,.79,.17),(.023,.87,0))],.006,CREAM,4)
    for y,a in ((.63,.222),(.72,.184),(.789,.122)):
        wire(r,[(.562+a*cos(i*pi/6),y,.31+a*sin(i*pi/6)) for i in range(13)],.005,CREAM,4)
    drum(r,"knot",.562,.31,.843,.885,.046,RUST,8)
    loop(r,.562,.936,.31,.043,.066,.009,CREAM,9,4)


@model((.97,.68,-.81),8000)
def stairs(r):
    # Wymiary po transformacji w met_stairs_steel. Ostatni stopień kończy bieg.
    run, rise = 8.96262/32, 5.474245/32
    for i in range(32):
        z = (i-16)*run
        y = .019905+(i+1)*rise
        box(r,"riser",0,y-.10544,z+.00841,1.66,rise,.0239,DARK)
        if i==9:
            for j in range(2):
                box(r,"plank",0,y-.03185,z+run*(.25+.5*j),1.66,.0637,run/2-.003,WOOD)
                for s in SIDES:
                    box(r,"nail",.746*s,y-.005,z+run*(.27+.5*j),.025,.018,.024,INK)
            continue
        for offset,w in ((.035,.07),(.139,.021),(run-.019,.038)):
            box(r,"bar",0,y-.03385,z+offset,1.66,.0597,w,ALLOY)
        for k in range(6):
            box(r,"grate",.291*(k-2.5),y-.022,z+.157,.034,.044,.193,STEEL)
        box(r,"lip",0,y-.026,z+.007,1.62,.03085,.0249,BRASS)
        for j in range(4):
            x = (j-1.5)*.394
            loft(r,"grip",[[(x+a,y+v,z+b) for v,b in
                 ((-.009,.005),(0,.03),(-.009,.065))] for a in (-.144,.144)],CREAM)
    for s in SIDES:
        x = .855*s
        def rail(t,h):
            return (x,h+5.474245*t,8.96262*t-4.48131)
        for b,w,h,m in ((.041,.09,.042,DARK),(.105,.047,.138,NAVY),(.168,.09,.042,ALLOY)):
            loft(r,"channel",[[(x+u,v,z) for u,v in ((-w/2,y-h/2),(w/2,y-h/2),
                 (w/2,y+h/2),(-w/2,y+h/2))] for _,y,z in (rail(0,b),rail(1,b))],m)
        rod(r,"handrail",rail(0,1.025175),rail(1,1.025175),.0358,BRASS,10)
        rod(r,"rail",rail(0,.607145),rail(1,.607145),.02,DARK,6)
        for i in range(6):
            z = -4.43151+i*1.772604
            y = .1399+i*1.082684
            drum(r,"post",x,z,y-.004,y+.9356,.026,STEEL,8)
            drum(r,"ferrule",x,z,y-.015,y+.127,.039,ALLOY,6)
        for j in range(32):
            _,y,z = rail((j+.5)/32,.107)
            shaft(r,x+.031*s-.016,x+.031*s+.016,y,z,.029,STEEL,4)
        for t in ((.151,.159,.17,.184,.619,.628) if s==1 else (.56,.57,.581)):
            rod(r,"tape",rail(t,1.025175),rail(t+.008,1.025175),.043,CREAM,8)
    for i in range(4):
        t = .208+i*.197
        pts = [rail(t+.197*j/6,1.025-.264*sin(j*pi/6)) for j in range(7)]
        wire(r,pts,.012,INK,4)
        x,y,z = pts[3]
        drum(r,"socket",x,z,y-.062,y,.038,NAVY,6)
        lathe(r,x,y-.146,z,[(0,.02),(.039,.052),(.088,.031)],AMBER,8)
    for i in (12,18,24):
        z = (i-15.5)*run
        y = (i+1)*rise-.064
        shaft(r,-.843,.843,y,z,.033,ALLOY,6)
        for s in SIDES:
            beam(r,"brace",(s*.83,y-.277,z-.417),(s*.38,y,z),.053,.066,DARK)
        if i!=24:
            x = .339 if i==12 else -.391
            pouch(r,x,y-.672,z,.514,.441,.315,TILE if i==12 else WOOD)
            wire(r,[(x+u,y+v,z) for u,v in ((-.106,-.208),(-.021,.016),(.021,.016),(.105,-.206))],
                 .016,BRASS,4)


@model((.35,.49,1),4200)
def fire_barrel(r):
    for s in SIDES:
        for k in SIDES:
            slab(r,"brick",.388*s,0,.165*k,.124,.104,.307,.019,RUST)
            slab(r,"brick",.165*k,0,.388*s,.307,.104,.124,.017,ALLOY)
    drum(r,"coals",0,0,.113,.586,.337,AMBER,28)
    rng = random.Random(427)
    # Płaszcz z otwartymi szczelinami, osobne krawędzie cięcia od środka.
    for i in range(28):
        t = i*tau/28
        for j,(b,h) in enumerate(((.105,.342),(.357,.682),(.708,.917))):
            gap = .46 if j==0 and i%3 else .31 if j==1 and i%4==1 else 0
            d = rng.uniform(.048,.107)
            section = [(0,b),(1,b),(1,h),(0,h)]
            if gap:
                section = [(0,b),(1,b),(1,h),(0,h),(0,h-.036),
                           (gap,h-.062),(gap+.06,b+d),(0,b+d-.027)]
            loft(r,"skin",[[(a*sin(t+u*tau/28),y,a*cos(t+u*tau/28)) for u,y in section]
                 for a in (.347,.363)],DARK,top_mat=RUST if (i+j)%6 else WOOD,bottom_mat=INK)
    for y,m in ((.094,DARK),(.349,ALLOY),(.692,DARK)):
        drum(r,"band",0,0,y-.03,y+.03,.383,m,28)
    # Otwarty rant i ruszt na Y = 0,95 m.
    loft(r,"rim",[[(a*sin(tau*i/28),y-(.027 if i in (3,4,8) else 0),a*cos(tau*i/28))
         for i in range(28)] for a,y in ((.383,.891),(.384,.95),(.331,.95),(.339,.884))],
         ALLOY,close=False,face_mat=lambda k,i: STEEL if k==1 else INK if k==2 else None)
    drum(r,"embers",0,0,.711,.742,.344,INK,28)
    for i in range(22):
        a = i*2.4
        d = .052*sqrt(i)
        chunk(r,"coal",(d*sin(a),.755,d*cos(a)),(.112,.074,.081),(14,27*i,18),
              AMBER if i%3 else DARK)
    for i in range(-4,5):
        d = sqrt(.349**2-(i*.076)**2)
        shaft(r,-d,d,.909,i*.076,.012,DARK,6)
    for s in SIDES:
        disc(r,.171*s,.886,-.305,.013,.61,ALLOY,6)
    wire(r,[(.369*sin(i*pi/12),.761+i*.002,.369*cos(i*pi/12)) for i in range(34)],.009,BRASS,4)
    lathe(r,.338,.41,.327,[(0,.071),(.024,.105),(.117,.096),(.143,.065),(.153,.081),
          (.168,.064),(.181,.02),(.208,.018)],TILE,12,{0:INK,3:STEEL,4:STEEL,6:DARK})
    rod(r,"spout",(.285,.48,.386),(.199,.562,.425),.035,STEEL,8,.021)
    wire(r,[(.338+.088*cos(i*pi/10),.506+.158*sin(i*pi/10),.327)
            for i in range(11)],.011,INK)
    wire(r,[(.254,.684,.249),(.329,.638,.321),(.35,.677,.339)],.012,BRASS)
    wire(r,[(-.252,.673,.259),(-.284,.651,.3),(-.308,.703,.312)],.013,BRASS)
    for s in SIDES:
        wire(r,[(-.29,.669,.3),(-.291+s*.031,.534,.303-s*.031),
                (-.29-s*.053,.287,.31+s*.052),(-.294-s*.018,.256,.315+s*.02)],.014,STEEL,6)
    disc(r,-.292,.449,.282,.023,.052,DARK,6)


@model((.67,.24,1),1800)
def ladder(r):
    for s in SIDES:
        x = .249*s
        box(r,"stile",x,1.6,-.231,.064,3.2,.078,ALLOY)
        for y in (.16,1.61,3.05):
            box(r,"bracket",x,y,-.34,.046,.065,.201,DARK)
            panel(r,"plate",x,y,-.433,.141,.227,.034,.022,STEEL)
            for k in SIDES:
                disc(r,x,y+k*.071,-.42,.022,.021,BRASS,5)
        box(r,"strap",s*.344,2.104,.219,.034,2.094,.036,NAVY)
    for i in range(11):
        y = .175+.29*i
        shaft(r,-.236,.236,y,-.228,.026,STEEL,6)
        shaft(r,-.151,.136,y,-.228,.032,BRASS if i in (0,1,7,10) else RUBBER,6)
    for y in (1.086,1.782,2.458,3.137):
        wire(r,[(-.259,y,-.244),(-.356,y,-.145),(-.356,y,.209),(-.241,y,.374),
                (0,y,.427),(.241,y,.374),(.356,y,.209),(.356,y,-.145),(.259,y,-.244)],
             .027,BRASS if y<1.1 else ALLOY,4)
    panel(r,"warning",-.166,1.413,-.161,.242,.281,.069,.031,BRASS)
    spark(r,-.175,1.301,-.123,.217,INK)
    for y in (1.312,1.525):
        disc(r,-.253,y,-.132,.014,.017,STEEL,6)
    for y in (.465,1.915,2.495,3.075):
        for j in range(3):
            shaft(r,-.122+.045*j,-.102+.045*j,y,-.228,.037,CREAM,6)
    wire(r,[(.249,3.069,-.188),(.186,2.983,-.124),(.233,2.201,.011),
            (.212,1.016,.057),(.201,.79,.07)],.019,CREAM,6)
    drum(r,"knot",.203,.068,.774,.843,.031,WOOD,6)
    wire(r,[(.2,.793,.069),(.151,.76,.069),(.166,.611,.069),(.234,.602,.069),
            (.268,.65,.069),(.225,.789,.069),(.197,.794,.069)],.012,STEEL)
    rod(r,"gate",(.241,.724,.069),(.265,.651,.069),.02,BRASS,6)


@model((.74,.41,1),3800)
def track_buffer(r):
    for s in SIDES:
        x = s*.96
        slab(r,"foot",x,0,0,.389,.166,1.8,.046,ALLOY)
        for z in (-.79,-.56,.773):
            for k in SIDES:
                drum(r,"anchor",x+k*.128,z,.159,.219,.039,STEEL,6)
        for b in (-.657,.499):
            for u,w,h,m in ((0,.074,.164,RUST),(-.088,.185,.029,DARK),(.088,.185,.029,STEEL)):
                beam(r,"rail",(x,.156-u*(.95 if b<0 else 0),b+u*.661),
                     (x,1.049-u*(.95 if b<0 else 0),.469+u*.661),w,h,m)
        panel(r,"strap",x,.992,.678,.194,.433,.048,.038,ALLOY)
        for y in (.85,1.13):
            disc(r,x,y,.689,.032,.032,STEEL,6)
        disc(r,x,1.031,.699,.156,.041,DARK,12)
        disc(r,x,1.031,.721,.064,.163,STEEL,10)
        wire(r,[(x+.151*cos(i*pi/5),1.031+.151*sin(i*pi/5),.734+i*.0037)
                for i in range(33)],.016,BRASS,5)
        disc(r,x,1.031,.846,.163,.037,ALLOY,16)
        disc(r,x,1.031,.878,.149,.022,RUBBER,16)
        for k in (-1,0,1):
            strip(r,x-.082+k*.025,1.026+k*.038,.901,.117,.035,.012,DARK,.01)
    # Wyszczerbiony kant belki.
    prism(r,"buffer",[(-1.45,.818),(-.357,.818),(-.322,.865),(-.284,.847),(-.218,.818),
          (1.45,.818),(1.45,1.168),(.548,1.168),(.42,1.113),(.372,1.168),
          (-1.398,1.168),(-1.45,1.103)],"z",.478,.68,WOOD,{2:RUST,7:RUST})
    for i in range(14):
        x = -1.361+i*.195
        if abs(abs(x)-.97)>.156:
            strip(r,x-.028,.872,.683,.111,.228,.119,BRASS if i%2 else INK,.012)
    for i in range(6):
        strip(r,-.331+i*.053,.961+.047*sin(i*3),.69,.105+.024*cos(i),.068,.011,RUST,.02)
    # Łańcuch ma naprzemiennie obrócone ogniwa.
    for s in SIDES:
        disc(r,s*.618,.892,.669,.046,.118,STEEL,8)
    for i in range(17):
        t = i/16
        x,y = 1.236*t-.618,.891-.311*sin(t*pi)
        wire(r,[(x+.061*cos(a),y-.046*cos(a)*cos(t*pi)+(.011 if i%2 else .036)*sin(a),
                 .759+(.036 if i%2 else 0)*sin(a)) for a in [tau*j/8 for j in range(9)]],.011,
             DARK if i%2 else STEEL,4)
    lathe(r,-.674,1.168,.576,[(0,.084),(.018,.092),(.159,.092),(.169,.098),(.181,.095)],
          TILE,12,{0:STEEL,3:STEEL},RUST)
    wire(r,[(-.674+.093*cos(i*pi/4),1.19+i*.005,.576+.093*sin(i*pi/4))
            for i in range(23)],.007,ALLOY,4)
    flower(r,-.674,1.342,.578,-.06,.139,CREAM)


@model((.78,.31,1),3000)
def signal_lamp(r):
    slab(r,"base",0,0,-.071,.55,.124,.458,.046,NAVY)
    lathe(r,0,.116,-.081,[(0,.174),(.052,.182),(.148,.107),(.171,.078),(.23,.078),
          (.236,.065),(1.522,.065)],STEEL,12,{0:ALLOY,1:DARK,3:BRASS})
    for s in SIDES:
        for k in SIDES:
            drum(r,"bolt",.208*s,-.072+.151*k,.115,.163,.034,BRASS,6)
    panel(r,"back",0,1.863,-.056,.493,1.014,.159,.109,NAVY)
    panel(r,"shield",0,1.86,.026,.441,.948,.037,.091,ALLOY)
    for y,m in ((1.674,INK),(2.087,AMBER)):
        for z,a,d,c in ((.038,.171,.067,DARK),(.093,.143,.032,BRASS),(.116,.123,.039,m)):
            disc(r,0,y,z,a,d,c,20)
        arc(r,"hood","z",.17,.264,.193,.196,y,0,180,.021,INK,12)
        for j in (-1,0,1):
            box(r,"fresnel",0,y+.061*j,.156,.191-.027*abs(j),.011,.012,
                ALLOY if m==INK else AMBER)
    for x in (-.189,.028):
        drum(r,"ladder",x,-.232,.244,1.566,.018,ALLOY,6)
        for y in (.373,1.31):
            rod(r,"strut",(x,y,-.232),(0,y,-.078),.016,STEEL,6)
    for y in (.542,.845,1.145):
        shaft(r,-.205,.044,y,-.232,.016,BRASS,6)
    for y in (.306,.873,1.302):
        drum(r,"collar",0,-.081,y,y+.044,.082,BRASS,10)
    for s in SIDES:
        for i in range(4):
            disc(r,.186*s,1.507+i*.237,.039,.015,.017,STEEL,6)
        for y in (1.674,2.087):
            box(r,"hood_tab",s*.177,y+.028,.075,.05,.083,.086,DARK)
            disc(r,s*.176,y+.019,.112,.017,.024,STEEL,6)
    wire(r,[(.165,.648,-.018),(.167,.85,-.051),(.082,1.061,-.067),
            (.116,1.24,-.064),(.142,1.398,-.084)],.019,RUBBER,6)
    panel(r,"junction",.072,.62,.045,.298,.352,.199,.043,TILE)
    panel(r,"cover",.072,.619,.147,.259,.312,.035,.038,DARK)
    for k in SIDES:
        for s in SIDES:
            disc(r,.072+k*.097,.619+s*.114,.16,.012,.014,STEEL,6)
        drum(r,"hinge",- .056,.128,.586+.08*k,.645+.08*k,.019,BRASS,8)
    spark(r,.093,.535,.166,.163,BRASS)
    for j in range(3):
        x = -.034+j*.078
        wire(r,[(x,.47,.074),(x,.33,.083),(x+.061,.257,.008),(.1,.184,-.039)],.013,
             (RUBBER,STEEL,WOOD)[j],5)
    wire(r,[(-.178,1.392,.023),(-.221,1.219,.124),(-.194,1.061,.158),
            (-.125,.936,.169),(.013,.79,.105)],.008,CREAM)
    for j,(x,y,z) in enumerate(((-.199,1.315,.073),(-.22,1.207,.128),(-.194,1.061,.158),(-.125,.936,.169))):
        prism(r,"flag",[(x-.051,y+.017),(x+.04,y-.019),(x-.041,y-.112)],"z",z-.017,z+.018,
              (BRASS,CREAM,TILE,WOOD)[j])


def gear(r,x,y,a,n):
    prism(r,"gear",[(x+w*cos(tau*(i+t)/n),y+w*sin(tau*(i+t)/n)) for i in range(n)
          for w,t in ((a*.79,0),(a,.12),(a,.47),(a*.79,.58))],"z",.128,.151,BRASS)
    disc(r,x,y,.126,a*.53,.032,ALLOY,n)
    disc(r,x,y,.139,a*.21,.028,STEEL,6)


@model((.17,.23,1),7000)
def departure_board(r):
    panel(r,"case",0,.912,-.039,8,1.824,.262,.111,ALLOY)
    panel(r,"rim",0,.91,.098,7.904,1.711,.04,.078,BRASS)
    panel(r,"well",0,.91,.122,7.811,1.63,.019,.058,INK)
    for x in (-3.46,-1.621,1.621,3.396):
        drum(r,"hanger",x,-.058,1.8,2,.046,STEEL,8)
        drum(r,"nut",x,-.058,1.832,1.897,.084,DARK,6)
    # Obie połówki klapki kończą się na Z=0,1525 jak w met_departure_board.
    for j in range(8):
        y = .224+j*.196
        for i in range(27):
            x = -3.722+i*.268
            if (i,j) in ((0,6),(26,3),(0,1)):
                shaft(r,x-.135,x+.135,y,.133,.014,STEEL,6)
                continue
            for s in SIDES:
                if s<0 and (i,j) in ((0,2),(26,7),(26,4)):
                    chunk(r,"jammed",(x,y-.048,.134),(.244,.083,.024),(14,0,6),ALLOY)
                else:
                    box(r,"flap",x,y+s*.044,.14,.256,.079,.025,DARK if s>0 else NAVY)
    box(r,"lip",-.168,1.776,.063,7.59,.063,.224,NAVY)
    for i in range(9):
        x = -3.52+i*.851
        box(r,"socket",x,1.756,.127,.414,.079,.081,ALLOY)
        box(r,"lamp",x,1.74,.166,.326,.032,.021,AMBER)
    panel(r,"drive",3.636,.899,.126,.461,1.562,.028,.045,DARK)
    for y in (.481,1.273):
        gear(r,3.595,y,.165,9)
        gear(r,3.718,y+.206,.101,6)
    for y in (.23,.94,1.594):
        box(r,"hinge",3.892,y,.137,.064,.17,.061,STEEL)
    box(r,"door",3.945,.905,.014,.049,1.476,.312,TILE)
    for j in range(6):
        wire(r,[(3.51+.051*j,.134,.13),(3.531+.051*j,.214,.153),
              (3.544+.024*j,.285,.15),(3.57+.017*j,.427,.126)],.01,STEEL if j%2 else WOOD,4)
    for i in range(4):
        a = .154+.028*i
        wire(r,[(3.079+a*cos(t),1.83+i*.029+.014*sin(3*t+i),.129*sin(t))
             for t in [tau*j/10+i for j in range(11)]],.016,(WOOD,STEEL,RUST)[i%3],4)


def crack(r,x,y,z,w,h,m):
    for line in (((-.38,.29),(-.24,.104),(-.086,.096),(0,0),(.116,-.202),(.253,-.367)),
                 ((0,0),(.171,.094),(.244,.056),(.382,.183)),((-.24,.104),(-.351,-.127))):
        for (u,v),(a,b) in zip(line,line[1:]):
            strip(r,x+u*w,y+v*h,z,(a-u)*w,(b-v)*h,.007,m,.009)


@model((.44,.19,1),4000)
def station_clock(r):
    x,y = .232,.524
    box(r,"mount",-.684,.59,0,.112,.62,.22,ALLOY,.022)
    box(r,"arm",-.38,.628,0,.611,.081,.116,NAVY,.013)
    strip(r,-.643,.346,0,.415,.281,.054,BRASS,.084)
    disc(r,-.558,.63,-.079,.054,.158,BRASS,8)
    for k in SIDES:
        disc(r,-.677,.371+.41*(k+1)/2,-.12,.025,.24,DARK,6)
    disc(r,x,y,-.114,.505,.228,NAVY,40)
    for s in SIDES:
        for a,b,w,m in ((.108,.135,.477,BRASS),(.128,.141,.443,ALLOY),(.134,.145,.427,CREAM)):
            rod(r,"bezel",(x,y,s*a),(x,y,s*b),w,m,40)
        for i in range(60):
            a = tau*i/60
            u,v = sin(a),cos(a)
            d = .079 if i%5==0 else .024
            strip(r,x+.401*u,y+.401*v,s*.147,-d*u,-d*v,.032 if i%5==0 else .009,INK,.008)
        for t,h,w,z,m in ((5+41/60,.233,.044,.153,NAVY),(41/5,.334,.021,.163,INK)):
            a = tau*t/12
            u,v = s*sin(a),cos(a)
            strip(r,x-.061*u,y-.061*v,z*s,(h+.061)*u,(h+.061)*v,w,m,.013)
        rod(r,"pivot",(x,y,s*.14),(x,y,s*.18),.043,BRASS,12)
    crack(r,x+.18,y+.064,.148,.431,.641,ALLOY)
    wire(r,[(-.119,.174,0),(-.169,.107,0),(-.185,.093,0)],.008,WOOD)
    loop(r,-.186,.071,0,.039,.037,.009,BRASS,12)
    strip(r,-.224,.063,0,-.116,-.036,.02,BRASS,.023)
    for i in range(2):
        strip(r,-.302-i*.029,.0413-i*.009,0,.006,-.031,.013,BRASS,.019)
    # Wiatrowskaz z resztki blachy.
    drum(r,"vane",x,0,1.015,1.082,.014,STEEL,8)
    strip(r,.041,1.055,0,.387,0,.012,BRASS,.018)
    prism(r,"cat",[(x+a,1.047+.8*b) for a,b in
          ((-.092,0),(-.095,.036),(-.128,.061),(-.131,.103),(-.107,.07),(-.079,.07),
           (-.062,.105),(-.058,.053),(-.031,.057),(.011,.074),(.063,.061),(.084,.028),
           (.114,.035),(.138,.073),(.159,.096),(.137,.021),(.091,.011),(.094,0),(.045,0),
           (.031,.028),(-.052,.019),(-.056,0))],"z",-.012,.012,INK)


def pail(r,x,y,z,a,h,m):
    lathe(r,x,y,z,[(0,a*.73),(h*.85,a*.98),(h*.91,a*1.04),(h,a*1.04),
          (h,a*.92),(h*.31,a*.72)],m,16,{2:STEEL,4:DARK},NAVY)
    wire(r,[(x+a*cos(i*pi/12),y+h*.8-a*.63*sin(i*pi/12),z+a*sin(i*pi/12))
            for i in range(13)],.009,BRASS,5)


def wheel(r,x,y,z,a,m):
    disc(r,x,y,z-.029,a*.32,.056,STEEL,8)
    for i in range(4):
        strip(r,x,y,z,a*cos(i*pi/2),a*sin(i*pi/2),a*.22,m,.012)
    loop(r,x,y,z,a,a,a*.19,m,12)


@model((.36,.27,1),6000)
def washbasins(r):
    for x in (-.834,.834):
        box(r,"frame",x,.94,-.229,.068,1.88,.072,NAVY)
        slab(r,"foot",x,0,-.213,.118,.074,.134,.016,ALLOY)
        beam(r,"gusset",(x,.401,-.223),(x,.728,.144),.045,.051,STEEL)
    for z in (-.203,.153):
        box(r,"beam",0,.726,z,1.79,.061,.071,ALLOY)
    panel(r,"back",0,1.434,-.247,1.8,.932,.066,.058,TILE)
    for w,h,z,m in ((1.588,.684,-.198,ALLOY),(1.524,.637,-.166,INK),(1.452,.564,-.139,STEEL)):
        panel(r,"window",0,1.532,z,w,h,.043,.097,m)
    crack(r,-.237,1.539,-.115,1.181,.612,DARK)
    for x in (-.523,.18,.251,.517):
        strip(r,x,1.432,-.114,.137,.258,.021 if x!=.251 else .054,PAPER,.009)
    for j,(x,a,m,n) in enumerate(((-.575,.247,PAPER,14),(0,.262,ALLOY,8),(.569,.224,CREAM,18))):
        form(r,"basin",x,.036,[(.637,.083,.086,0),(.71,a*.81,.162,0),(.852,a,.222,0),
             (.867,a+.012,.234,0),(.888,a+.011,.234,0),(.888,a-.024,.197,0),
             (.843,a-.031,.192,0),(.682,.079,.081,0)],m,n)
        drum(r,"drain",x,.036,.679,.691,.048,INK,10)
        for k in range(3):
            shaft(r,x-.036,x+.036,.69,.018+.018*k,.005,STEEL,4)
        wire(r,[(x,.645,.036),(x,.396,.036),(x,.34,-.012),(x,.34,-.086),
                (x,.429,-.141),(x,.429,-.245)],.033,ALLOY,8)
        for y in (.402,.553,.611):
            drum(r,"union",x,.036,y,y+.036,.046,BRASS if y>.5 else DARK,8)
        drum(r,"feed",x,-.214,.703,1.097,.029,STEEL,10)
        disc(r,x,1.058,-.234,.053,.164,BRASS,10)
        wheel(r,x,1.058,-.053,.066,(NAVY,BRASS,TILE)[j])
        wire(r,[(x,.989,-.214),(x,.989,-.021),(x,.937,.013)],.024,STEEL,8)
        drum(r,"tap",x,.013,.911,.956,.029,DARK,8)
    for x in (-.287,.278):
        box(r,"shelf",x,1.013,-.136,.174,.022,.159,WOOD)
        lathe(r,x,1.024,-.116,[(0,.044),(.124,.057),(.124,.046),(.084,.042)],CREAM,10,{1:TILE},INK)
        for s in SIDES:
            rod(r,"brush",(x+.014*s,1.112,-.115),(x+.053*s,1.251,-.11),.009,
                NAVY if s==1 else BRASS,6)
            chunk(r,"bristles",(x+.05*s,1.239,-.098),(.019,.042,.026),(0,0,-18*s),PAPER)
    shaft(r,-.852,.852,.429,-.227,.042,NAVY,10)
    for x in (-.575,0,.569):
        disc(r,x,.429,-.271,.066,.089,ALLOY,10)
        disc(r,x,.429,-.189,.048,.036,BRASS,8)
        for k in SIDES:
            box(r,"cradle",x+k*.147,.699,.004,.037,.036,.383,DARK)
    for x in (-.834,.834):
        for y in (.212,.705,1.083,1.769):
            disc(r,x,y,-.211,.022,.031,STEEL,6)
    for s in SIDES:
        for i in range(6):
            disc(r,(i-2.5)*.255,1.531+s*.322,-.178,.012,.014,STEEL,6)
    for s in SIDES:
        wire(r,[(s*.575,.958,-.21),(s*.575,.837,-.259),(s*.418,.75,-.216),
                (s*.418,.286,-.201),(s*.584,.186,-.197),(s*.83,.192,-.209)],.018,BRASS,6)
    pail(r,.569,0,.033,.171,.249,TILE)
    drum(r,"drip",.569,-.021,.285,.328,.009,STEEL,6,.006)
    for x,y,m in ((-.827,1.44,FABRIC),(.824,1.411,NAVY)):
        disc(r,x,y,-.248,.021,.294,BRASS,8)
        disc(r,x,y,.041,.039,.023,STEEL,8)
        loft(r,"towel",[[(x+u*w,y+v,z+.016*cos(i*pi)) for i,(u,z) in enumerate(
             ((-1,.011),(-.54,.02),(0,.007),(.47,.02),(1,.007),(1,-.027),(0,-.031),(-1,-.034)))]
             for w,v in ((.018,.027),(.061,-.106),(.073,-.364),(.069,-.397),(.074,-.439))],
             m,face_mat=lambda k,i: CREAM if k==2 else None)
    wire(r,[(-.337,1.026,-.074),(-.339,.938,.132),(-.344,.691,.247)],.007,WOOD)
    slab(r,"soap",-.344,.624,.247,.131,.079,.064,.023,CREAM)


@model((.5,.25,1),6000)
def training_dummy(r):
    slab(r,"plate",0,0,0,.8,.059,.7,.095,NAVY)
    for x in (-.295,.295):
        for z in (-.253,.253):
            drum(r,"stud",x,z,.053,.091,.032,BRASS,6)
    lathe(r,0,.056,0,[(0,.297),(.053,.277),(.089,.206),(.135,.206),(.139,.061),(.853,.061)],
          ALLOY,16,{1:DARK,2:BRASS,4:STEEL})
    wire(r,[(.144*cos(i*pi/7),.184+i*.006,.144*sin(i*pi/7)) for i in range(77)],.024,DARK,6)
    drum(r,"cup",0,0,.628,.689,.178,ALLOY,16)
    for j in range(3):
        y = .666+j*.204
        lathe(r,0,y,0,[(0,.182),(.043,.235),(.095,.239),(.106,.226),(.122,.24),
              (.18,.235),(.211,.175)],RUBBER,16,{2:ALLOY,3:INK,5:DARK})
        for i in range(16):
            chunk(r,"tread",(.234*sin(i*pi/8),y+.104,.234*cos(i*pi/8)),(.056,.118,.019),
                  (0,i*22.5,12*(-1)**j),DARK)
    shaft(r,-.36,.362,1.365,0,.061,STEEL,12)
    for s in SIDES:
        drum(r,"elbow",.335*s,0,1.279,1.43,.071,ALLOY,10)
        wire(r,[(s*.335,1.326,0),(s*.342,1.087,.078),(s*.256,1.016,.226)],.046,RUST,8)
        shaft(r,.277*s-.027,.277*s+.027,1.365,0,.079,BRASS,10)
    form(r,"stuffing",0,-.026,[(1.18,.162,.151,0),(1.354,.221,.191,0),(1.453,.184,.141,0),
         (1.513,.091,.077,0),(1.594,.149,.143,.023),(1.749,.157,.141,.02),
         (1.802,.11,.095,0)],WOOD,14)
    for y in (1.483,1.507,1.528):
        drum(r,"cord",0,-.026,y-.009,y+.009,.123,CREAM,12)
    for i in range(5):
        strip(r,-.074+.032*i,1.611+.007*i,.118-.003*(i-2)**2,.021,.028,.008,CREAM,.031)
    lathe(r,0,1.708,0,[(0,.198),(.027,.211),(.045,.175),(.159,.158),(.188,.132)],
          ALLOY,20,{0:DARK,1:STEEL,3:NAVY})
    for s in SIDES:
        loop(r,.18*s,1.804,0,.061,.039,.012,DARK,10)
        disc(r,.082*s,1.683,.084,.021,.051,INK,8)
    panel(r,"pad",0,1.225,.189,.435,.512,.153,.068,FABRIC)
    panel(r,"quilt",0,1.227,.261,.387,.47,.047,.061,WOOD)
    for x in (-.113,0,.113):
        for y in (1.139,1.378):
            disc(r,x,y,.278,.016,.018,CREAM,8)
    slab(r,"belt",0,1.19,.023,.494,.083,.554,.078,RUST)
    panel(r,"buckle",0,1.23,.306,.142,.094,.028,.011,BRASS)
    box(r,"tongue",0,1.23,.321,.091,.049,.009,INK)
    for i in range(3):
        strip(r,-.083+.039*i,1.29,.287,.144,.123-.013*i,.014,INK,.011)
    form(r,"sack",-.283,.18,[(.782,.061,.061,.024),(.824,.104,.09,.028),
         (.939,.098,.089,.028),(.988,.062,.059,.022),(1.043,.08,.067,.017)],FABRIC,10)
    for y in (.967,.993):
        drum(r,"tie",-.283,.201,y,y+.018,.081,CREAM,10)
    for i in range(4):
        strip(r,-.312+i*.018,.813+i*.028,.292,.039,-.012,.01,RUST,.023)
    x,y = .204,1.006
    for z,a,d,m in ((.221,.199,.078,DARK),(.291,.181,.028,STEEL),(.312,.163,.024,ALLOY)):
        disc(r,x,y,z,a,d,m,20)
    for i in range(12):
        a = i*pi/6
        strip(r,x+.086*cos(a),y+.086*sin(a),.338,.059*cos(a),.059*sin(a),.027,DARK,.012)
    disc(r,x,y,.332,.071,.021,INK,12)
    for u in (-.039,0,.046):
        strip(r,x-.04+u,y-.027,.353,.082,.054,.009,STEEL,.014)
    for s in SIDES:
        strip(r,-.145,1.395,.299,.047*s,-.141,.038,CREAM,.022)
    disc(r,-.145,1.395,.279,.074,.031,BRASS,12)
    for i in range(10):
        disc(r,-.145+.063*sin(i*pi/5),1.395+.063*cos(i*pi/5),.299,.021,.026,CREAM,6)
    disc(r,-.145,1.395,.307,.052,.023,BRASS,12)


def jug(r,x,y,z,m):
    lathe(r,x,y,z,[(0,.092),(.043,.124),(.246,.132),(.295,.113),(.363,.051),
          (.443,.05),(.448,.062),(.473,.062),(.473,.034)],m,12,{5:BRASS,6:WOOD},INK)
    for i in range(10):
        a = tau*i/10
        rod(r,"reed",(x+.119*cos(a),y+.025,z+.119*sin(a)),(x+.131*cos(a),y+.267,z+.131*sin(a)),
            .012,WOOD,4)
    for i in (0,2,4):
        d = .132+.002*i
        wire(r,[(x+d*cos(j*pi/6),y+.04+i*.05,z+d*sin(j*pi/6))
             for j in range(13)],.009,BRASS if i in (0,4) else WOOD,4)
    loop(r,x+.085,y+.348,z,.051,.056,.013,m,10)


@model((.44,.31,1),6500)
def barrel_rack(r):
    for s in SIDES:
        for k in SIDES:
            box(r,"leg",1.148*s,.824,.479*k,.104,1.648,.119,NAVY)
        for y in (.082,.822,1.596):
            box(r,"rail",0,y,.392*s,2.369,.108,.124,ALLOY)
            for x in (-1.145,-.844,.846,1.148):
                rod(r,"rivet",(x,y,.434*s),(x,y,.469*s),.026,BRASS,6)
        for y in (.127,.871):
            box(r,"shelf",0,y,0,2.2,.044,1.085,WOOD)
        beam(r,"brace",(1.13*s,.137,-.514),(1.13*s,1.556,.503),.055,.052,STEEL)
    # Klepki wybrzuszają się pośrodku, obejmy dopasowane do każdego przekroju.
    for j in range(4):
        x,y = (-.452,.419)[j%2],.461+.744*(j//2)
        m = (ALLOY,BRASS,DARK,STEEL)[j]
        profile = [(-.514,.26),(-.444,.276),(-.265,.302),(0,.314),(.266,.302),(.355,.276),(.396,.262)]
        loft(r,"staves",[[(x+a*sin(i*pi/8),y+a*cos(i*pi/8),z) for i in range(16)]
             for z,a in profile],WOOD,face_mat=lambda k,i: RUST if (i+j*3)%5==0 else None)
        for z,a in ((-.464,.285),(-.088+j*.046,.322),(.345,.289)):
            disc(r,x,y,z-.025,a,.05,m,16)
        disc(r,x,y,.381,.269,.027,RUST,16)
        disc(r,x,y,.401,.233,.018,WOOD if j!=2 else FABRIC,16)
        for i in (-2,-1,0,1,2):
            h = sqrt(.23**2-(i*.086)**2)
            strip(r,x+.086*i,y-h,.421,0,2*h,.007,RUST,.009)
        for i in range(8):
            disc(r,x+.249*sin(i*pi/4),y+.249*cos(i*pi/4),.402,.014,.017,STEEL,4)
        for s in SIDES:
            box(r,"chock",x+.225*s,y-.263,.133,.122,.113,.285,RUST)
        disc(r,x,y-.097,.412,.062,.047,DARK,10)
        disc(r,x,y-.097,.451,.026,.067,BRASS,8)
        drum(r,"tap",x,.511,y-.178,y-.049,.029,BRASS,8)
        shaft(r,x-.066,x+.066,y-.044,.511,.014,STEEL,6)
        if j in (0,3):
            disc(r,x,y+.148,.418,.041,.026,BRASS,8)
            strip(r,x-.022,y+.145,.441,.047,.015,.008,INK)
    jug(r,-.926,.149,.21,TILE)
    jug(r,.929,.893,.047,CREAM)
    lathe(r,-.921,.893,.166,[(0,.061),(.219,.085),(.257,.041),(.318,.04)],TILE,10)
    lathe(r,-.921,1.208,.166,[(0,.021),(.094,.026),(.179,.142),(.192,.142),(.192,.126),
          (.106,.018)],STEEL,12,{2:BRASS,4:ALLOY},INK)
    candle(r,.889,.893,.34,.202,ALLOY)
    pail(r,.867,.149,.282,.187,.351,STEEL)
    wire(r,[(.419,.305,.511),(.419,.266,.511),(.632,.229,.494),(.654,.321,.481),
            (.666,.585,.478),(.808,.627,.327),(.867,.571,.294)],.017,RUBBER,6)
    drum(r,"drop",.867,.294,.541,.576,.01,BRASS,6,.007)


@model((.57,.72,1),2800)
def bar_table(r):
    lathe(r,0,0,0,[(0,.279),(.029,.307),(.065,.302),(.079,.247),(.144,.113),
          (.191,.112),(.217,.087),(.513,.087),(.535,.056),(.91,.047),(.956,.126),(.985,.126)],
          NAVY,16,{0:INK,2:BRASS,3:ALLOY,5:STEEL,7:BRASS,8:STEEL,10:BRASS})
    wire(r,[(.109*cos(i*pi/5),.195+i*.0115,.109*sin(i*pi/5)) for i in range(67)],.017,BRASS,5)
    for i in range(8):
        a = i*pi/4
        drum(r,"nut",.26*cos(a),.26*sin(a),.057,.09,.024,STEEL,6)
        beam(r,"spoke",(0,.995,0),(.418*cos(a),.995,.418*sin(a)),.067,.056,STEEL)
    drum(r,"hub",0,0,.961,1.039,.112,ALLOY,16)
    # Przyciemniona tafla z jasną krawędzią i pasmami odbicia.
    profile = [(.965,.412),(.98,.45),(1.036,.45),(1.052,.423),
               (1.07,.415),(1.07,.379),(1.07,.358),(1.07,.097),(1.07,.084)]
    def glass(k,i):
        if k==6:
            return STEEL if i%4==0 else ALLOY if i in (6,7,21,22) else NAVY
        return (INK,DARK,BRASS,STEEL,PAPER,INK,None,DARK)[k]
    loft(r,"glass",[[(a*cos((i-.5)*pi/16),h,a*sin((i-.5)*pi/16)) for i in range(32)]
         for h,a in profile],ALLOY,face_mat=glass)
    for i in range(8):
        a = i*pi/4
        drum(r,"pin",.39*cos(a),.39*sin(a),1.059,1.073,.016,DARK,6)
    for i in range(20):
        a = tau*i/20
        chunk(r,"tooth",(.434*cos(a),.999,.434*sin(a)),(.038,.054,.074),(0,-18*i,0),ALLOY)
    wire(r,[(-.29,.975,.094),(-.294,.829,.099),(-.36,.786,.105),(-.393,.855,.112)],.016,STEEL,6)
    pouch(r,-.299,.348,.106,.258,.368,.221,TILE)
    panel(r,"brake",.239,.918,.289,.223,.118,.089,.033,DARK)
    box(r,"clip",.239,.966,.271,.13,.067,.067,BRASS)
    for i in range(3):
        chunk(r,"napkin",(.218+i*.024,.89,.34+i*.008),(.132,.176,.007),
              (0,0,-13+i*11),PAPER if i%2 else CREAM)
    box(r,"spring",.241,.924,.352,.209,.029,.035,ALLOY)


@model((.54,.48,1),4500)
def tarp(r):
    # Próbki spodu starej plandeki wzdłuż X przy kolejnych Z.
    grid = ((3.586,3.405,3.25,3.142,3.05,3.117,3.2,3.33,3.486),
            (3.473,3.265,3.137,3.002,2.983,2.977,3.087,3.19,3.373),
            (3.408,3.138,3.072,2.875,2.918,2.85,3.022,3.063,3.308),
            (3.389,3.072,3.053,2.809,2.899,2.784,3.003,2.997,3.289),
            (3.391,3.069,3.055,2.806,2.901,2.781,3.005,2.994,3.291),
            (3.405,3.094,3.069,2.831,2.915,2.806,3.019,3.019,3.305),
            (3.448,3.196,3.112,2.933,2.958,2.908,3.062,3.121,3.348),
            (3.516,3.335,3.18,3.072,2.991,3.047,3.13,3.26,3.416))
    def point(i,j,dy=0):
        k = i//2
        y = grid[j][k] if i%2==0 else .5*(grid[j][k]+grid[j][k+1])+.026*sin(i*7+j*.44)
        return ((i-8)*1.88119/8,y+dy,(-9,-6,-3,0,1,3,6,9)[j]*1.39132/9)
    for a,b,m in ((0,5,NAVY),(5,11,FABRIC),(11,16,WOOD)):
        rings = []
        for i in range(a,b+1):
            rings.append([point(i,j) for j in range(8)]+[point(i,j,.014) for j in reversed(range(8))])
        loft(r,"sheet",rings,m,face_mat=lambda k,t: TILE if a+k in (12,13) and t in (4,5,9,10) else None)
    for i in (0,5,11,16):
        wire(r,[point(i,j,.012) for j in range(8)],.021,WOOD if i==5 else RUST,5)
        for j in range(7):
            p,q = point(i,j,.028),point(i,j+1,.028)
            for t in (.18,.44,.7):
                x,y,z = [a+(b-a)*t for a,b in zip(p,q)]
                chunk(r,"stitch",(x,y,z),(.086,.023,.026),(0,15,0),CREAM)
    for j in (0,7):
        wire(r,[point(i,j) for i in range(17)],.021,DARK,5)
    for i in (12,14):
        wire(r,[point(i,j,.017) for j in (4,5,6)],.012,BRASS,4)
    for j in (4,6):
        wire(r,[point(i,j,.017) for i in (12,13,14)],.012,BRASS,4)
    for i,j,m in ((0,0,STEEL),(16,0,WOOD),(0,7,ALLOY),(16,7,FABRIC)):
        x,h,z = point(i,j,.014)
        if m==WOOD:
            box(r,"timber",x,h/2,z,.111,h,.102,WOOD)
        elif m==FABRIC:
            drum(r,"broom",x,z,0,2.054,.043,WOOD,10)
            drum(r,"extension",x,z,2.031,h,.041,FABRIC,8)
            drum(r,"coupler",x,z,1.916,2.22,.058,NAVY,10)
            for y in (1.951,2.142):
                drum(r,"tape",x,z,y,y+.031,.069,CREAM,8)
        else:
            drum(r,"post",x,z,0,h,.046,m,10)
        for y in (.075,h-.146,h-.082):
            drum(r,"tie",x,z,y,y+.043,.074,BRASS,10)
        u,v = x*1.017,z*1.023
        for k in range(2):
            slab(r,"brick",u,.097*k,v,.177,.097,.154,.018,RUST if k else WOOD)
        # Ucho w połowie słupka utrzymuje odciąg z dala od drewna.
        t = (x*.895,h*.57,z*.966)
        beam(r,"eye",(x,h*.57,z),t,.043,.036,ALLOY)
        wire(r,[(x,h-.115,z),t,(x*.957,.33,z*.973),(x*.978,.153,z*.984)],.016,CREAM,5)
        rod(r,"tensioner",t,(x*.902,h*.416,z*.967),.029,STEEL,8)
        box(r,"strap",u,.126,v,.191,.054,.157,DARK)
    # Rozdarcie zamknięte naszytą łatą, fastryga po obydwu stronach.
    for i in (12,14):
        for j in (4,5):
            p,q = point(i,j,.022),point(i,j+1,.022)
            for t in (.15,.45,.75):
                x,y,z = [a+(b-a)*t for a,b in zip(p,q)]
                box(r,"stitch",x,y,z,.091,.019,.016,CREAM)
    panel(r,"sign",-1.823,2.292,1.456,.353,.333,.053,.092,BRASS)
    panel(r,"enamel",-1.823,2.292,1.483,.302,.288,.021,.081,NAVY)
    for i in range(3):
        strip(r,-1.935+i*.076,2.233,1.495,.069,.112,.033,CREAM)
    drum(r,"cord",0,0,2.634,2.906,.013,INK,6)
    lathe(r,0,2.15,0,[(0,.139),(.046,.154),(.062,.186),(.369,.192),(.436,.162),
          (.453,.149),(.51,.071)],NAVY,16,{2:AMBER,3:AMBER,4:BRASS})
    for i in range(6):
        a = i*pi/3
        drum(r,"cage",.194*cos(a),.194*sin(a),2.192,2.568,.011,ALLOY,5)


@model((.51,.25,1),2800)
def vent_unit(r):
    panel(r,"back",0,.5,-.129,1.6,1,.082,.068,DARK)
    panel(r,"body",0,.526,-.035,1.54,.932,.192,.076,NAVY)
    panel(r,"flange",-.301,.513,.067,.902,.904,.066,.094,ALLOY)
    disc(r,-.301,.513,.089,.406,.025,STEEL,24)
    fan(r,-.301,.513,.116,.374,7)
    for j in range(-5,6):
        a = j*.068
        d = sqrt(.397**2-a*a)
        shaft(r,-.301-d,-.301+d,.513+a,.162,.007,DARK,5)
        rod(r,"guard",(a-.301, .513-d,.174),(a-.301,.513+d,.174),.006,STEEL,4)
    loop(r,-.301,.513,.164,.397,.397,.018,INK,24,5)
    disc(r,-.301,.513,.154,.081,.026,NAVY,16)
    disc(r,-.301,.513,.173,.059,.013,BRASS,12)
    for i in range(3):
        a = i*tau/3
        disc(r,-.301+.038*cos(a),.513+.038*sin(a),.183,.009,.008,DARK,6)
    for s in SIDES:
        for k in SIDES:
            disc(r,-.301+s*.368,.513+k*.354,.086,.024,.044,STEEL,6)
    for y in (.16,.183,.207,.231):
        wire(r,[(.302+.099*cos(i*pi/8),y,.109+.076*sin(i*pi/8)) for i in range(9)],
             .005,CREAM,4)
    for i in range(8):
        a = tau*i/8
        disc(r,-.301+.395*cos(a),.513+.395*sin(a),.093,.022,.094,BRASS,6)
    panel(r,"filter",.453,.654,.078,.547,.601,.073,.053,INK)
    for j in range(8):
        chunk(r,"louver",(.457,.425+j*.067,.124),(.473,.025,.089),(31,0,0),
              STEEL if j not in (2,6) else ALLOY)
    for s in SIDES:
        box(r,"clamp",.453+.207*s,.637,.159,.024,.547,.037,ALLOY)
        for y in (.397,.883):
            disc(r,.453+.207*s,y,.168,.021,.021,BRASS,6)
    # Pończocha naciągnięta na króciec.
    disc(r,.302,.216,.043,.111,.074,DARK,12)
    form(r,"sock",.302,.115,[(.065,.047,.044,.017),(.105,.078,.058,.01),
         (.193,.102,.069,0),(.281,.086,.064,-.012),(.31,.094,.051,-.01)],FABRIC,12)
    for y in (.114,.254,.278):
        box(r,"band",.302,y,.155,.166,.018,.036,WOOD)
    wire(r,[(.539,.37,.056),(.542,.303,.112),(.621,.279,.133),(.621,.202,.125)],.015,BRASS,6)
    drum(r,"drip",.621,.125,.176,.207,.009,STEEL,7,.005)
    lathe(r,.623,0,.088,[(0,.071),(.024,.087),(.124,.087),(.157,.071),(.177,.083),
          (.187,.078),(.187,.065),(.132,.065)],TILE,12,{1:NAVY,3:ALLOY,4:STEEL},INK)
    box(r,"saddle",.623,.028,.004,.211,.041,.217,ALLOY)
    wire(r,[(.554,.121,.043),(.56,.096,.151),(.624,.083,.176),(.695,.107,.144),(.696,.13,.033)],
         .008,STEEL,5)
    loft(r,"ribbon",[[(x,y+w,z+v) for w,v in ((-.019,0),(.019,0),(.019,.009),(-.019,.009))]
         for x,y,z in ((-.708,.774,.091),(-.635,.763,.178),(-.534,.711,.181),
                       (-.456,.689,.177),(-.39,.719,.181))],BRASS)


if __name__=="__main__":
    H.main()
