"""Wielka latarnia Kamiennej składana w Kuźni przez całą kampanię. Metry glTF, Y w górę, przód +Z.
Części mają własny spód w Y=0; ich miejsce w całości podaje LEVEL (te same liczby w `_forge.mjs`).
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_lantern.py -- [--only kz_lantern_frame]
"""
import sys
from math import atan2, cos, hypot, pi, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from hideout_tech import (
    REPO, rod, beam, disc, wire, loft, drum, chunk, gauge,
    SIDES, STEEL, DARK, ALLOY, INK, AMBER, WHITE, RUST, CREAM, BRASS, NAVY, PAPER, TILE, FABRIC, VIOLET,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_lantern"
model = H.model
# Szkło: dolna obręcz Y0, górna Y1; promienie naroży sześciokąta.
Y0, Y1, R0, R1 = .6, 1.95, .58, .9
LEVEL = dict(base=0, frame=Y0-.04, glass=Y0, crown=Y1-.02)
COS30 = cos(pi/6)
# Szyba jest wyższa niż szersza: tyle `u` przypada na jednostkę `t`, żeby koło było kołem.
ROUND = 3.4
# Nazwa szkła -> (zgaszone, zapalone). Zieleń, granat i czerń zostają ciemną sylwetką.
GLASS_MATS = dict(sun=(BRASS,AMBER), milk=(CREAM,WHITE), dusk=(NAVY,VIOLET), sea=(TILE,TILE), night=(NAVY,NAVY), ink=(INK,INK), rust=(RUST,RUST))


def hexagon(radius, y):
    return [(radius*cos(tau*i/6), y, radius*sin(tau*i/6)) for i in range(6)]


def tier(r, name, rows, mat, o=0):
    loft(r,name,[hexagon(radius,y-o) for y,radius in rows],mat)


def place(pane, u, t, out, o):
    """Punkt szyby (u −1..1, t 0..1) w przestrzeni; `out` to wysunięcie przed lico."""
    a = tau*(pane+.5)/6
    radius = R0+(R1-R0)*t
    depth, side = radius*COS30+out, u*radius/2*.93
    return (depth*cos(a)-side*sin(a), Y0+.03+t*(Y1-Y0-.06)-o, depth*sin(a)+side*cos(a))


def cell(r, pane, points, glass, lit, layer=0, o=Y0):
    mat = GLASS_MATS[glass][lit]
    loft(r,"glass",[[place(pane,u,t,0 if layer else -.012,o) for u,t in points],[place(pane,u,t,.004+layer*.007,o) for u,t in points]],mat)
    outline = [place(pane,u,t,.006+layer*.007,o) for u,t in (*points,points[0])]
    wire(r,outline,.0055,INK,4)


def edge(cx, cy, a):
    """Przecięcie promienia z brzegiem szyby."""
    dx, dy = cos(a), sin(a)
    k = min(((1-cx)/dx if dx>1e-6 else (-1-cx)/dx if dx<-1e-6 else 9),((1-cy)/dy if dy>1e-6 else -cy/dy if dy<-1e-6 else 9))
    return (cx+dx*k, cy+dy*k)


def burst(r, pane, cx, cy, n, inner, lit, tones, start=0.):
    """Promienie wypełniające całą szybę od punktu (cx, cy)."""
    corners = [(x,y) for x in (-1,1) for y in (0,1)]
    for i in range(n):
        a, b = start+tau*i/n, start+tau*(i+1)/n
        mid = [c for c in corners if 1e-3 < (atan2(c[1]-cy,c[0]-cx)-a)%tau < (b-a)-1e-3]
        mid.sort(key=lambda c: (atan2(c[1]-cy,c[0]-cx)-a)%tau)
        rim = [(cx+inner*cos(q)*ROUND, cy+inner*sin(q)) for q in (b,a)]
        # Wewnętrzny brzeg nie wychodzi poza szybę.
        rim = [(max(-1,min(1,u)),max(0,min(1,t))) for u,t in rim]
        cell(r,pane,[rim[1],edge(cx,cy,a),*mid,edge(cx,cy,b),rim[0]],tones[i%len(tones)],lit)


def round_cell(r, pane, cx, cy, radius, glass, lit, layer, n=10, a0=0., a1=tau):
    k = n if a1-a0<tau else n-1
    cell(r,pane,[(cx+ROUND*radius*cos(a0+(a1-a0)*i/n),cy+radius*sin(a0+(a1-a0)*i/n)) for i in range(k+1)],glass,lit,layer)


def pane_sun(r, pane, lit):
    burst(r,pane,0,.34,14,.17,lit,("sun","milk","sun","dusk"),.1)
    round_cell(r,pane,0,.34,.165,"milk",lit,1,14)
    round_cell(r,pane,0,.34,.09,"sun",lit,2,12)
    # Dachy Niecki u dołu.
    cell(r,pane,[(-1,0),(1,0),(1,.13),(.72,.13),(.72,.2),(.4,.2),(.4,.1),(.08,.1),(.08,.17),(-.22,.17),(-.22,.08),(-.55,.08),(-.55,.22),(-.8,.22),(-.8,.12),(-1,.12)],"night",lit,3)


def pane_train(r, pane, lit):
    burst(r,pane,0,.52,12,.2,lit,("sun","dusk","sun","milk"),.26)
    arch = lambda w,h: [(-w,0),(w,0)]+[(w*cos(pi*i/10),h+.34*w*sin(pi*i/10)) for i in range(11)]
    cell(r,pane,arch(.86,.42),"milk",lit,1)
    cell(r,pane,arch(.7,.42),"night",lit,2)
    cell(r,pane,[(-.46,.05),(.46,.05),(.46,.5),(.3,.6),(-.3,.6),(-.46,.5)],"sea",lit,3)
    for s in SIDES: cell(r,pane,[(s*.06,.34),(s*.37,.34),(s*.37,.49),(s*.06,.49)],"sun",lit,4)
    for s in SIDES: round_cell(r,pane,s*.27,.18,.045,"milk",lit,4,8)
    cell(r,pane,[(-.12,.52),(.12,.52),(.12,.565),(-.12,.565)],"milk",lit,4)
    cell(r,pane,[(-.55,.0),(.55,.0),(.5,.05),(-.5,.05)],"rust",lit,4)


def pane_keeper(r, pane, lit):
    # Latarnik z mozaiki nad tunelami: podniesiona ręka i światło, od którego idą promienie.
    cx, cy = .48, .76
    burst(r,pane,cx,cy,13,.12,lit,("sun","milk","sun","dusk"),.05)
    round_cell(r,pane,cx,cy,.12,"milk",lit,1,12)
    cell(r,pane,[(-.86,0),(.34,0),(.16,.2),(.06,.42),(-.02,.58),(-.2,.63),(-.4,.6),(-.56,.4),(-.72,.18)],"sea",lit,2)
    cell(r,pane,[(-.3,0),(.02,0),(-.1,.3),(-.16,.56),(-.24,.56),(-.26,.3)],"night",lit,3)
    cell(r,pane,[(-.12,.57),(-.02,.5),(.32,.68),(.4,.78),(.31,.79),(.24,.73)],"sea",lit,3)
    round_cell(r,pane,-.2,.7,.062,"milk",lit,3,9)
    cell(r,pane,[(-.46,.725),(.1,.735),(.02,.76),(-.06,.765),(-.1,.8),(-.32,.795),(-.36,.755)],"ink",lit,4)
    cell(r,pane,[(.38,.69),(.58,.69),(.62,.83),(.34,.83)],"sun",lit,4)
    cell(r,pane,[(.32,.83),(.64,.83),(.48,.89)],"ink",lit,4)
    cell(r,pane,[(-1,0),(1,0),(1,.05),(-1,.05)],"night",lit,5)


def pane_patch(r, pane, lit):
    # Blacha w miejscu szyby wybitej podczas obławy; dziurki po gwoździu układają się w gwiazdy.
    o = Y0
    cell(r,pane,[(-.97,.02),(.97,.02),(.97,.98),(-.97,.98)],"rust",lit)
    cell(r,pane,[(-.9,.05),(.92,.03),(.9,.95),(-.93,.97)],"night",lit,1)
    for u,t in [(-.84,.1),(.84,.08),(.82,.9),(-.85,.92),(0,.07),(0,.93),(-.88,.5),(.87,.5)]:
        p, q = place(pane,u,t,.01,o), place(pane,u,t,.026,o)
        rod(r,"rivet",p,q,.014,STEEL,6)
    stars = [(-.45,.72,.1),(.4,.78,.075),(.1,.5,.13),(-.5,.32,.07),(.5,.3,.09)]
    for u,t,s in stars:
        for i in range(5):
            for k in (.45,1):
                a = pi/2+tau*i/5
                p = (u+ROUND*s*k*cos(a),t+s*k*sin(a))
                rod(r,"hole",place(pane,*p,.008,o),place(pane,*p,.019,o),.011,AMBER if lit else INK,6)
        rod(r,"hole",place(pane,u,t,.008,o),place(pane,u,t,.019,o),.016,WHITE if lit else INK,6)
    # Kredą obok: słońce i podpis.
    ring = [place(pane,-.05+.24*cos(tau*i/12),.2+.075*sin(tau*i/12),.016,o) for i in range(13)]
    wire(r,ring,.006,PAPER,4)
    for i in range(8):
        a = tau*i/8
        wire(r,[place(pane,-.05+.32*cos(a),.2+.1*sin(a),.016,o),place(pane,-.05+.46*cos(a),.2+.145*sin(a),.016,o)],.006,PAPER,4)


PANES = (pane_keeper,pane_sun,pane_train,pane_sun,pane_keeper,pane_train)


def glass(r, which, lit=0, patched=None):
    for i in which:
        (pane_patch if i==patched else PANES[i])(r,i,lit)


def frame(r, o=0, tags=True):
    low, high = hexagon(R0,Y0-o), hexagon(R1,Y1-o)
    for i in range(6):
        j = (i+1)%6
        beam(r,"rib",low[i],high[i],.055,.055,DARK)
        beam(r,"hoop",low[i],low[j],.05,.07,ALLOY)
        beam(r,"hoop",high[i],high[j],.05,.07,ALLOY)
        rod(r,"stay",high[i],(0,2.62-o,0),.013,STEEL,6)
        for p,s in ((low[i],1),(high[i],1.15)):
            chunk(r,"shoe",(p[0]*1.02,p[1],p[2]*1.02),(.1*s,.1*s,.1*s),(0,-60*i,0),BRASS)
        for t in (.33,.67):
            q = [low[i][k]+(high[i][k]-low[i][k])*t for k in range(3)]
            rod(r,"stud",q,(q[0]*1.05,q[1],q[2]*1.05),.013,BRASS,6)
    drum(r,"hub",0,0,2.56-o,2.68-o,.07,BRASS,10)
    wire(r,[(.065*cos(tau*i/12),2.75-o+.065*sin(tau*i/12),0) for i in range(13)],.016,STEEL,7)
    if not tags: return
    # Robocze ślady: metki na sznurku, szmata i żarówka montażowa.
    for i,(h,m) in enumerate(((.2,PAPER),(.27,CREAM),(.16,PAPER))):
        a = tau*(i*2+.2)/6
        x, z = R0*1.02*cos(a), R0*1.02*sin(a)
        wire(r,[(x,Y0-o+.02,z),(x*1.03,Y0-o-.01+h*.5,z*1.03),(x*1.03,Y0-o+h,z*1.03)],.004,CREAM,4)
        chunk(r,"tag",(x*1.05,Y0-o+h*.55,z*1.05),(.012,.12,.075),(0,-360*(i*2+.2)/6,8-6*i),m)
    wire(r,[(0,2.56-o,0),(.02,2.2-o,.01),(0,1.62-o,0)],.007,INK,5)
    drum(r,"socket",0,0,1.55-o,1.64-o,.028,BRASS,8)
    drum(r,"bulb",0,0,1.44-o,1.55-o,.02,AMBER,9,.045)
    chunk(r,"rag",(high[4][0]*.98,Y1-o-.1,high[4][2]*1.03),(.14,.24,.03),(0,30,6),FABRIC)


def base(r, o=0):
    tier(r,"collar",((.44,.3),(.5,.5),(.57,.6),(.6,.6)),BRASS,o)
    tier(r,"bowl",((.26,.13),(.34,.24),(.44,.42)),TILE,o)
    drum(r,"burner",0,0,.17-o,.27-o,.1,DARK,12,.15)
    drum(r,"finial",0,0,.1-o,.17-o,.05,BRASS,10,.085)
    drum(r,"tip",0,0,0-o,.1-o,.012,BRASS,8,.042)
    for i in range(6):
        a = tau*(i+.5)/6
        x, z = .47*cos(a), .47*sin(a)
        rod(r,"boss",(x*.9,.47-o,z*.9),(x*1.08,.49-o,z*1.08),.035,CREAM,8)
        rod(r,"boss",(x*1.08,.49-o,z*1.08),(x*1.12,.494-o,z*1.12),.02,RUST,6)
        b = tau*i/6
        wire(r,[(.6*cos(b),.6-o,.6*sin(b)),(.5*cos(b),.36-o,.5*sin(b)),(.26*cos(b),.24-o,.26*sin(b)),(.11*cos(b),.2-o,.11*sin(b))],.013,BRASS,5)
    # Zawór gazowy od starego dworca.
    rod(r,"valve",(0,.23-o,.12),(0,.23-o,.3),.018,STEEL,7)
    wire(r,[(.05*cos(tau*i/10),.23-o+.05*sin(tau*i/10),.3) for i in range(11)],.009,RUST,5)


def crown(r, o=0):
    tier(r,"eave",((1.93,.95),(1.97,1.0),(2.02,.98)),BRASS,o)
    tier(r,"roof",((2.02,.93),(2.14,.66),(2.24,.5),(2.29,.47)),TILE,o)
    tier(r,"gallery",((2.29,.39),(2.45,.37)),DARK,o)
    for i in range(12):
        a = tau*(i+.5)/12
        rod(r,"baluster",(.45*cos(a),2.29-o,.45*sin(a)),(.43*cos(a),2.45-o,.43*sin(a)),.014,BRASS,6)
    tier(r,"cap",((2.45,.48),(2.48,.5),(2.51,.47)),BRASS,o)
    tier(r,"dome",((2.51,.44),(2.58,.33),(2.64,.16),(2.67,.09)),TILE,o)
    for i in range(6):
        a, b = tau*i/6, tau*(i+1)/6
        p = lambda q,radius,y: (radius*cos(q),y-o,radius*sin(q))
        wire(r,[p(a,1.0,2.0),p(a,.945,2.03),p(a,.675,2.155),p(a,.51,2.255),p(a,.48,2.3)],.017,BRASS,6)
        # Zęby nad okapem i kula na narożu, jak na planach dworca.
        drum(r,"knob",1.0*cos(a),1.0*sin(a),2.03-o,2.09-o,.022,BRASS,8,.034)
        drum(r,"knob",1.0*cos(a),1.0*sin(a),2.09-o,2.13-o,.034,BRASS,8,.01)
        for k in (.2,.4,.6,.8):
            x, z = .97*(cos(a)+(cos(b)-cos(a))*k), .97*(sin(a)+(sin(b)-sin(a))*k)
            chunk(r,"crest",(x,2.05-o,z),(.05,.07,.016),(0,-(60*i+120),0),CREAM if k in (.4,.6) else BRASS)
        m = (a+b)/2
        # Lukarna z numerem latarni.
        chunk(r,"dormer",(.68*cos(m),2.13-o,.68*sin(m)),(.16,.13,.1),(0,-(60*i+120),0),DARK)
        chunk(r,"lens",(.72*cos(m),2.13-o,.72*sin(m)),(.09,.07,.09),(0,-(60*i+120),0),BRASS)


@model((.7,.1,1),5000)
def lantern_frame(r): frame(r,LEVEL["frame"])


@model((.7,.05,1),4000)
def lantern_base(r): base(r,LEVEL["base"])


@model((.7,.35,1),6000)
def lantern_crown(r): crown(r,LEVEL["crown"])


@model((.35,.1,1),9000)
def lantern_glass_a(r): glass(r,(0,2,4))


@model((.35,.1,1),9000)
def lantern_glass_b(r): glass(r,(1,3,5))


@model((0,.1,1),9000)
def lantern_glass_c(r): glass(r,(1,3,5),0,1)


@model((0,.1,1),16000)
def lantern_lit(r): glass(r,range(6),1,1)


@model((.35,.05,1),30000)
def lantern_whole(r):
    # Gotowa, już nad kanałem: bez metek i żarówki montażowej.
    base(r)
    frame(r,0,False)
    crown(r)
    real = globals()["place"]
    globals()["place"] = lambda pane,u,t,out,o: real(pane,u,t,out,0)
    try: glass(r,range(6),1,1)
    finally: globals()["place"] = real


@model((.3,.05,1),4000)
def lantern_chain(r):
    # Łańcuch do sklepienia: ogniwa na przemian.
    n = 34
    for i in range(n):
        y, flat = .08+i*.165, i%2
        ring = [(.05*cos(tau*k/8),.1*sin(tau*k/8)) for k in range(9)]
        wire(r,[(0 if flat else u,y+t,u if flat else 0) for u,t in ring],.017,STEEL if i%5 else BRASS,4)


if __name__=="__main__":
    H.main()
