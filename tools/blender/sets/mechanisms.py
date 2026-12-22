"""Przełączniki elementów interaktywnych (docs/systems/mechanisms.md). Metry glTF, Y w górę, przód +Z.
Początek układu: środek płyty na ścianie (z = 0). Uchwyty mają początek w osi obrotu; miejsce osi zna src/render/mechanismView.ts.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/mechanisms.py -- [--only mech_lever] [--no-preview]
"""
import sys
from math import cos, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, drum, disc, wire, strip, spark, gauge, SIDES,
    STEEL, DARK, ALLOY, INK, AMBER, RUBBER, BRASS, TILE, NAVY,
)
from metro_kamienna import lettering

# Jasna płyta: w grze materiał obiektów interaktywnych z własnym blaskiem.
CREAM = "mat_interactive"

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/mechanisms"


def model(budget, view=(.5,.25,1)):
    def register(build):
        H.MODELS["mech_"+build.__name__] = build, budget, view
        return build
    return register


def corner_bolts(r, w, h, z):
    for x in SIDES:
        for y in SIDES:
            disc(r,x*w,y*h,z,.016,.012,STEEL,6)
            disc(r,x*w,y*h,z+.01,.008,.004,INK,6)


def warning(r, x, y, z, w, h, n=5):
    # Skośne pasy ostrzegawcze przycięte do prostokąta.
    box(r,"band",x,y,z,w,h,.006,BRASS)
    step = w/n
    for i in range(n):
        u = x-w/2+i*step
        prism(r,"stripe",[(u,y-h/2),(u+step*.45,y-h/2),(u+step*.95,y+h/2),(u+step*.5,y+h/2)],"z",z+.003,z+.006,INK)


@model(1600)
def lever(r):
    panel(r,"plate",0,0,.012,.34,.54,.024,.035,ALLOY)
    panel(r,"face",0,.02,.03,.28,.4,.018,.03,CREAM)
    corner_bolts(r,.14,.235,.022)
    warning(r,0,-.215,.027,.26,.05)
    for s in SIDES:
        # Policzki prowadzące dźwignię.
        prism(r,"cheek",[(.036,-.1),(.11,-.1),(.15,-.03),(.15,.03),(.11,.1),(.036,.1)],"x",*sorted((s*.036,s*.058)),DARK)
        disc_x = s*.058
        rod(r,"axle",(disc_x,0,.1),(disc_x+s*.022,0,.1),.03,STEEL,10)
        for i in range(5):
            strip(r,s*.092,.02+(i-2)*.045,.041,s*(.03 if i%2 else .042),0,.007,INK,.003)
    box(r,"slot",0,0,.04,.066,.3,.006,INK)
    for y in (.16,-.13):
        disc(r,0,y,.038,.022,.008,STEEL,8)
    for x in (-.07,.07):
        rod(r,"gland",(x,.27,.03),(x,.31,.03),.022,DARK,8)
        wire(r,[(x,.3,.03),(x,.38,.03),(x*.9,.46,.012)],.013,RUBBER,6)


@model(700)
def lever_handle(r):
    rod(r,"hub",(-.034,0,0),(.034,0,0),.04,STEEL,12)
    rod(r,"shaft",(0,.02,0),(0,.25,0),.016,STEEL,8)
    drum(r,"collar",0,0,.2,.226,.026,BRASS,10)
    drum(r,"grip",0,0,.226,.36,.03,AMBER,12,.026)
    drum(r,"cap",0,0,.36,.378,.026,INK,12,.014)


@model(1400)
def button(r):
    panel(r,"housing",0,0,.045,.26,.3,.09,.03,BRASS)
    panel(r,"face",0,0,.094,.22,.26,.012,.025,CREAM)
    corner_bolts(r,.09,.11,.1)
    drum_z = lambda name,z0,z1,rad,mat,n=18: rod(r,name,(0,-.015,z0),(0,-.015,z1),rad,mat,n)
    drum_z("collar",.09,.115,.082,DARK)
    drum_z("seat",.115,.122,.07,STEEL)
    for i in range(8):
        a = tau*i/8
        disc(r,.075*cos(a),-.015+.075*sin(a),.114,.007,.006,ALLOY,6)
    for s in SIDES:
        # Osłona przed przypadkowym wciśnięciem.
        rod(r,"guard",(s*.1,-.09,.1),(s*.1,-.09,.165),.009,STEEL,6)
        rod(r,"guard",(s*.1,.06,.1),(s*.1,.06,.165),.009,STEEL,6)
        rod(r,"guard",(s*.1,-.09,.165),(s*.1,.06,.165),.009,STEEL,6)
    rod(r,"gland",(0,-.15,.045),(0,-.185,.045),.024,DARK,8)
    wire(r,[(0,-.18,.045),(0,-.27,.045),(.02,-.36,.014)],.014,RUBBER,6)


@model(300)
def button_handle(r):
    rod(r,"stem",(0,0,-.02),(0,0,.02),.04,STEEL,12)
    rod(r,"cap",(0,0,.02),(0,0,.045),.06,AMBER,18)
    rod(r,"dome",(0,0,.045),(0,0,.056),.052,AMBER,18)


@model(2400,(.6,.2,1))
def valve(r):
    # Pionowa rura z zaworem kulowym na dwóch obejmach.
    rod(r,"pipe",(0,-.42,.1),(0,.42,.1),.055,ALLOY,14)
    for y in (-.14,.14):
        rod(r,"flange",(0,y-.022,.1),(0,y+.022,.1),.095,STEEL,16)
        for i in range(6):
            a = tau*(i+.5)/6
            rod(r,"stud",(.077*cos(a),y-.034,.1+.077*sin(a)),(.077*cos(a),y+.034,.1+.077*sin(a)),.009,DARK,6)
    rod(r,"body",(0,-.12,.1),(0,.12,.1),.085,BRASS,16)
    rod(r,"bonnet",(0,0,.17),(0,0,.215),.05,STEEL,12)
    rod(r,"stem",(0,0,.21),(0,0,.27),.018,STEEL,8)
    for y in (-.33,.33):
        box(r,"saddle",0,y,.02,.2,.07,.04,DARK,.006)
        rod(r,"clamp",(0,y-.028,.1),(0,y+.028,.1),.066,DARK,14)
        for s in SIDES:
            box(r,"ear",s*.075,y,.055,.03,.056,.09,DARK)
            disc(r,s*.082,y,.04,.012,.012,STEEL,6)
    gauge(r,.0,.255,.18,.5,.13)
    rod(r,"tap",(0,.255,.12),(0,.255,.17),.014,BRASS,8)


@model(1300)
def valve_handle(r):
    n = 18
    pts = [(.15*cos(tau*i/n),.15*sin(tau*i/n),0) for i in range(n+1)]
    wire(r,pts,.019,AMBER,7)
    for i in range(4):
        a = tau*(i+.5)/4
        rod(r,"spoke",(.03*cos(a),.03*sin(a),-.006),(.145*cos(a),.145*sin(a),0),.011,AMBER,6)
    rod(r,"hub",(0,0,-.022),(0,0,.022),.036,STEEL,12)
    rod(r,"nut",(0,0,.022),(0,0,.036),.018,DARK,6)


@model(3200)
def breaker(r):
    # Otwarta rozdzielnia: bezpieczniki u góry, nożowy wyłącznik na dole.
    box(r,"tray",0,0,.06,.6,.92,.12,ALLOY,.012)
    box(r,"well",0,0,.115,.54,.86,.014,INK)
    for s in SIDES:
        box(r,"jamb",s*.285,0,.135,.03,.9,.05,CREAM,.005)
        box(r,"sill",0,s*.445,.135,.6,.03,.05,CREAM,.005)
    panel(r,"fuse_panel",0,.25,.13,.5,.3,.024,.02,NAVY)
    for i in range(6):
        x = -.19+i*.076
        box(r,"fuse",x,.29,.155,.05,.12,.03,CREAM if i!=4 else BRASS,.005)
        box(r,"toggle",x,.3+(.016 if i%3 else -.016),.178,.016,.03,.022,INK)
        strip(r,x-.02,.2,.146,.04,0,.012,BRASS if i%2 else TILE,.004)
    lettering(r,"400 V",-.13,.125,.145,.05,CREAM)
    spark(r,.17,.12,.146,.06,BRASS)
    panel(r,"slate",0,-.17,.13,.42,.44,.024,.02,TILE)
    for s in SIDES:
        x = s*.1
        for y in (-.02,-.3):
            box(r,"clip",x,y,.158,.05,.05,.04,BRASS,.004)
            disc(r,x,y,.176,.012,.008,STEEL,6)
        rod(r,"bearing",(x-s*.0,-.3,.18),(x+s*.035,-.3,.18),.022,STEEL,10)
        wire(r,[(x,.0,.15),(x*1.3,.05,.16),(x*1.5,.09,.14)],.012,RUBBER,6)
    warning(r,0,-.415,.124,.5,.045,8)
    for x in (-.16,0,.16):
        rod(r,"gland",(x,.45,.06),(x,.5,.06),.03,DARK,8)
        wire(r,[(x,.49,.06),(x*1.05,.62,.05),(x*.9,.74,.02)],.019,RUBBER,6)
    # Drzwiczki odchylone w lewo.
    prism(r,"door",[(-.3,.135),(-.285,.15),(-.38,.56),(-.4,.556)],"y",-.44,.44,ALLOY)
    prism(r,"door_rib",[(-.312,.19),(-.305,.192),(-.372,.5),(-.38,.498)],"y",-.3,.3,DARK)


@model(500)
def breaker_handle(r):
    for s in SIDES:
        box(r,"blade",s*.1,.14,0,.022,.3,.014,BRASS)
    box(r,"yoke",0,.27,.012,.25,.04,.03,DARK,.006)
    rod(r,"neck",(0,.27,.02),(0,.27,.085),.014,STEEL,8)
    rod(r,"grip",(-.075,.27,.095),(.075,.27,.095),.024,AMBER,12)


def export(name, preview):
    build,budget,direction = H.MODELS[name]
    ba,bpy = H.ba,H.bpy
    ba.reset_scene()
    root = ba._port_root(name)
    H.palette()
    build(root)
    ba._port_merge(root,{})
    bpy.context.view_layer.update()
    meshes = list(root.children)
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
    triangles = sum(len(p.vertices)-2 for obj in meshes for p in obj.data.polygons)
    bounds = [(round(min(p[i] for p in points),3),round(max(p[i] for p in points),3)) for i in (0,2,1)]
    print(f"[mechanisms] {name} {triangles}/{budget} {bounds}",flush=True)
    if triangles>budget:
        raise ValueError(f"{name}: {triangles} > {budget}")
    ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
    if preview:
        def view(vector):
            return (-ba._city_point(vector)).to_track_quat("-Z","Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
        H.studio(root,H.PREVIEWS/(name+".png"))
    return dict(model=name,bounds=bounds,triangles=triangles,budget=budget)


H.export = export
if __name__=="__main__":
    H.main()
