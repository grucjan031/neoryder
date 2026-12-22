"""Architektura hali Kamiennej: filary, arkady, łuki poprzeczne, sklepienie, lampy, wiązki kabli.
Metry glTF, Y w górę, przód +Z. AABB: środek x = z = 0, spód y = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_hall.py -- [--only kz_pier] [--no-preview]
"""
import argparse
import json
import sys
from math import cos, sin, pi, tau, sqrt
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hideout_tech import (
    REPO, ba, bpy, box, slab, panel, prism, rod, beam, drum, studio, palette,
    STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE, VIOLET, STONE, RUBBER, RUST,
    arc, loft, disc, wire, strip, SIDES, bolts,
)

PREVIEWS = REPO / "artifacts/models/kz_hall"
MODELS = {}


def model(view, budget=6000):
    def register(build):
        MODELS["kz_"+build.__name__] = build, budget, view
        return build
    return register


def octagon(w, c):
    h = w/2
    return [(-h+c,-h),(h-c,-h),(h,-h+c),(h,h-c),(h-c,h),(-h+c,h),(-h,h-c),(-h,-h+c)]


def plinth(r, y0, y1, w, c, mat=STONE):
    prism(r,"drum",octagon(w,c),"y",y0,y1,mat)


@model((.6,.2,1))
def pier(r):
    # Filar nawy 1,1 × 9 m: ścięte naroża, wysoki cokół, schodkowa głowica pod arkadę.
    plinth(r,0,.55,1.3,.1)
    plinth(r,.55,.7,1.2,.12)
    plinth(r,.7,7.75,1.06,.15)
    for y0,y1,w in ((7.75,7.95,1.2),(7.95,8.35,1.14),(8.35,8.65,1.34),(8.65,9,1.5)):
        plinth(r,y0,y1,w,.1)
    # Stalowe opaski ze śrubami i pion kablowy na boku od peronu.
    for y in (1.75,5.2):
        plinth(r,y,y+.16,1.12,.16,RUST)
        for s in SIDES:
            disc(r,s*.3,y+.08,.555,.03,.03,STEEL,6)
            disc(r,s*.3,y+.08,-.555,.03,-.03,STEEL,6)
    for i,rad in enumerate((.045,.03,.03)):
        x = -.2+i*.14
        rod(r,"riser",(x,.6,.58),(x,7.75,.58),rad,INK if i else ALLOY,8)
    for y in (1.2,2.9,4.5,6.4):
        box(r,"clip",-.06,y,.575,.46,.06,.12,DARK)
    panel(r,"junction",.27,3.4,.58,.34,.5,.16,.02,ALLOY)
    box(r,"lid",.27,3.4,.67,.26,.4,.02,DARK)


def ring(r, name, cx, spring, rx, ry, w, z0, z1, mat, n=18):
    """Archiwolta: prostokątny przekrój po półelipsie, podzielony na widoczne klińce."""
    for i in range(n):
        a0,a1 = pi*i/n+.008,pi*(i+1)/n-.008
        prof = [(cx+rx*cos(a),spring+ry*sin(a)) for a in (a0,a1)]
        prof += [(cx+(rx+w)*cos(a),spring+(ry+w)*sin(a)) for a in (a1,a0)]
        prism(r,name,prof,"z",z0,z1,mat)


@model((.5,-.15,1))
def arcade(r):
    # Arkada między filarami co 8 m: światło 6,6 m, strzałka 3,3 m.
    pts = [(-4,0),(-3.3,0)]
    pts += [(-3.3*cos(pi*i/24),3.3*sin(pi*i/24)) for i in range(1,24)]
    pts += [(3.3,0),(4,0),(4,5),(-4,5)]
    prism(r,"spandrel",pts,"z",-.42,.42,STONE)
    for s in SIDES:
        z0,z1 = sorted((s*.42,s*.55))
        ring(r,"voussoir",0,0,3.3,3.3,.5,z0,z1,STONE,16)
        box(r,"cornice",0,4.62,s*.5,8,.22,.18,STONE)
        box(r,"cornice",0,4.42,s*.46,8,.12,.1,STONE)
        for i in SIDES:
            disc(r,i*3.35,3.35,s*.42,.34,s*.05,DARK,16)
    prism(r,"keystone",[(-.24,3.2),(.24,3.2),(.36,4.1),(-.36,4.1)],"z",-.62,.62,STONE)


@model((1,-.1,.35),9000)
def diaphragm(r):
    # Ściana poprzeczna: łuk nad torami i dwa niższe łuki nad peronami. Wierzch wchodzi w sklepienie.
    def crown(z): return 6.12*sqrt(max(0,1-(z/13)**2))
    top = [(13*cos(pi*i/36),crown(13*cos(pi*i/36))) for i in range(37)]
    nave = [(-6.35*cos(pi*i/26),5*sin(pi*i/26)) for i in range(27)]
    aisle = lambda c: [(c-2.5*cos(pi*i/14),2.6*sin(pi*i/14)) for i in range(15)]
    low = [(-13,0)]+aisle(-10.1)+nave+aisle(10.1)+[(13,0)]
    prism(r,"wall",low+top[1:-1],"x",-.36,.36,STONE)
    for s in SIDES:
        x0,x1 = sorted((s*.36,s*.5))
        for c,rx,ry,n,w in ((0,6.35,5,22,.5),(-10.1,2.5,2.6,10,.3),(10.1,2.5,2.6,10,.3)):
            for i in range(n):
                a0,a1 = pi*i/n+.006,pi*(i+1)/n-.006
                prof = [(c+rx*cos(a),ry*sin(a)) for a in (a0,a1)]
                prof += [(c+(rx+w)*cos(a),min((ry+w)*sin(a),crown(c+(rx+w)*cos(a))-.02)) for a in (a1,a0)]
                prism(r,"voussoir",prof,"x",x0,x1,STONE)
    prism(r,"keystone",[(-.35,4.85),(.35,4.85),(.5,5.95),(-.5,5.95)],"x",-.6,.6,STONE)


@model((.8,-.5,.4),5000)
def vault(r):
    # Przęsło sklepienia 7,2 × 26 m: gładka kolebka, podłużne żebra, świetliki zabite blachą.
    arc(r,"shell","x",0,8,13,6.12,0,0,180,.12,STONE,36)
    for a in (24,48,72,108,132,156):
        arc(r,"purlin","x",0,8,12.9,6.02,0,a-1.1,a+1.1,.26,STONE,2)
    for a in (60,120):
        arc(r,"hatch","x",0,2.6,12.92,6.04,0,a-7,a+7,.12,RUST,3)
        for x in (-1.1,0,1.1):
            arc(r,"slat","x",x,.12,12.86,5.98,0,a-7.6,a+7.6,.14,DARK,3)


def lamp(r, lens):
    # Klosz stożkowy na wysięgniku; ściana jest w z = -0,6.
    panel(r,"plate",0,.62,-.58,.26,.4,.05,.02,ALLOY)
    for x in SIDES:
        disc(r,x*.08,.74,-.56,.018,.02,INK,6)
        disc(r,x*.08,.5,-.56,.018,.02,INK,6)
    wire(r,[(0,.62,-.56),(0,.78,-.4),(0,.8,-.1),(0,.7,.15),(0,.52,.18)],.026,DARK,8)
    drum(r,"socket",0,.18,.38,.53,.075,INK,12)
    drum(r,"shade",0,.18,.12,.4,.36,DARK,18,.1)
    drum(r,"lip",0,.18,.09,.13,.375,ALLOY,18)
    drum(r,"lens",0,.18,.03,.1,.17,lens,14)
    for i in range(3):
        a = tau*i/3
        rod(r,"guard",(.3*cos(a),.1,.18+.3*sin(a)),(0,0,.18),.011,STEEL,5)


for tone,lens in (("amber",AMBER),("blue",BLUE),("violet",VIOLET),("white",WHITE),("off",ALLOY)):
    def make(r, lens=lens): lamp(r,lens)
    make.__name__ = "lamp_"+tone
    model((.7,.1,1),1500)(make)


def sag(x0, x1, y0, y1, z0, z1, drop, n=12):
    out = []
    for i in range(n+1):
        t = i/n
        out.append((x0+(x1-x0)*t, y0+(y1-y0)*t-drop*4*t*(1-t), z0+(z1-z0)*t))
    return out


@model((.2,-.05,1),7000)
def cables_a(r):
    # Wiązka 8 m: końce w skrzynkach na filarach (x = ±4), zwisy o różnej głębokości.
    for s in SIDES:
        box(r,"anchor",s*3.92,1.62,0,.16,.5,.5,ALLOY,.02)
        for i in range(3):
            disc(r,s*3.86,1.5+.12*i,.26,.03,.03,INK,6)
    for i,(rad,drop,z,dy) in enumerate(((.055,1.35,.16,-.1),(.04,.95,.05,.05),(.045,1.1,-.1,.1),
                                         (.022,.6,-.18,.14),(.028,1.5,.0,-.05),(.018,.45,.2,.16))):
        wire(r,sag(-3.9,3.9,1.62+dy,1.62+dy*.6,z,-z*.6,drop,16),rad,(INK,RUBBER,DARK)[i%3],6)
    for x in (-2.1,-.7,.9,2.3):
        t = (x+3.9)/7.8
        box(r,"tie",x,1.62-1.02*4*t*(1-t),0,.05,.42,.34,DARK,.01)


@model((.2,-.05,1),7000)
def cables_b(r):
    # Lżejsza wiązka z odnogą, która zwisa luzem i kończy się zaślepką.
    for s in SIDES:
        box(r,"anchor",s*3.92,1.86,0,.16,.36,.4,RUST,.02)
    for i,(rad,drop,z,dy) in enumerate(((.05,.8,.1,0),(.035,1.2,-.06,.08),(.02,.5,.0,.12))):
        wire(r,sag(-3.9,3.9,1.86+dy,1.86-dy,z,-z,drop,16),rad,(RUBBER,INK,DARK)[i],6)
    wire(r,[(1.2,1.16,.1),(1.32,.9,.14),(1.26,.5,.1),(1.34,.16,.12)],.03,INK,6)
    rod(r,"cap",(1.34,.16,.12),(1.35,0,.12),.045,ALLOY,8)


def export(name, preview):
    build,budget,direction = MODELS[name]
    ba.reset_scene()
    root = ba._port_root(name)
    palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    meshes = list(root.children)
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
    triangles = sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    bounds = [(round(min(p[i] for p in points),3),round(max(p[i] for p in points),3)) for i in (0,2,1)]
    print(f"[kz_hall] {name} {triangles}/{budget} {bounds}",flush=True)
    if triangles>budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    if abs(bounds[1][0])>.08:
        raise ValueError(f"{name}: spód {bounds[1][0]}")
    ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    used = sorted({mat.name for obj in meshes for mat in obj.data.materials})
    if preview:
        def view(vector):
            return (-ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
        studio(root,PREVIEWS/(name+".png"))
    return dict(model=name,bounds=bounds,triangles=triangles,budget=budget,materials=used)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",nargs="+")
    parser.add_argument("--no-preview",action="store_true")
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    only = [n for item in opts.only or [] for n in item.split(",") if n]
    unknown = sorted(set(only)-set(MODELS))
    if unknown:
        parser.error("nieznane modele: "+", ".join(unknown))
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    path = PREVIEWS/"report.json"
    previous = json.loads(path.read_text(encoding="utf-8")) if only and path.exists() else []
    report = {item["model"]:item for item in previous}
    for name in only or MODELS:
        report[name] = export(name,not opts.no_preview)
        path.write_text(json.dumps(list(report.values()),indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
