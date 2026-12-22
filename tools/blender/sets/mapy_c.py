"""Modele do przebudowy map run2, run17–run22, run26, run27, boss6 (elementy główne i interaktywne).
Metry glTF, Y w górę, przód +Z, spód y = 0, środek x = z = 0.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/mapy_c.py -- [--only mall_nova_star] [--no-preview]
"""
import sys
from math import cos, sin, tau, sqrt, pi
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import Vector
import kz_hall as H
from kurogane_fusion import tube
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, surface, SIDES,
    STEEL, DARK, ALLOY, INK, AMBER, RUBBER, CREAM, BRASS, TILE, NAVY,
)

WHITE, VIOLET, BLUE, GREEN = "mat_light_white", "mat_neon_violet", "mat_neon_blue", "mat_neon_green"
WOOD, IVORY, CLOTH = "mat_wood", "mat_plaster", "mat_fabric"
H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/mapy_c"


def model(name, budget, view=(.5,.3,1)):
    def register(build):
        H.MODELS[name] = build, budget, view
        return build
    return register


def shard(r, origin, direction, near, waist, tip, radius, mat, sides=4, twist=0.):
    """Wydłużony kryształ: dwa stożki o wspólnej podstawie na osi `direction`."""
    o, d = Vector(origin), Vector(direction).normalized()
    side = d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized()
    up = d.cross(side)
    ring = [o+d*waist+(side*cos(twist+tau*i/sides)+up*sin(twist+tau*i/sides))*radius for i in range(sides)]
    pts = [tuple(p) for p in ring]+[tuple(o+d*near),tuple(o+d*tip)]
    faces = []
    for i in range(sides):
        j = (i+1)%sides
        faces += [(i,j,sides+1),(j,i,sides)]
    surface(r,"shard",pts,faces,mat)


def directions(n):
    # Równomierne kierunki na sferze (spirala złotego kąta).
    out = []
    for i in range(n):
        y = 1-2*(i+.5)/n
        a = i*2.399963
        q = sqrt(1-y*y)
        out.append((q*cos(a),y,q*sin(a)))
    return out


def hoop(r, centre, radius, tilt, spin, mat, thick, n=40, sides=5):
    c = Vector(centre)
    pts = []
    for i in range(n+1):
        a = tau*i/n
        x,y,z = radius*cos(a),0,radius*sin(a)
        y,z = -z*sin(tilt),z*cos(tilt)
        x,z = x*cos(spin)+z*sin(spin),-x*sin(spin)+z*cos(spin)
        pts.append(tuple(c+Vector((x,y,z))))
    wire(r,pts,thick,mat,sides)


@model("mall_nova_star",9000,(.4,.1,1))
def nova(r):
    # Kinetyczna rzeźba „Nova” Ø 5,2 m: rdzeń, 34 kryształy i trzy orbity.
    c = (0,2.5,0)
    for i,d in enumerate(directions(34)):
        long = 1.0 if i%3==0 else .74 if i%3==1 else .58
        tip = 2.6*long
        shard(r,c,d,.42,.95*long+.2,tip,.15+.1*long,(VIOLET,ALLOY,AMBER)[i%3],4,i)
        if i%3==1:
            # Stalowe kryształy mają świecącą szczelinę wzdłuż krawędzi.
            shard(r,c,(d[0]+.05,d[1]+.05,d[2]),.6,1.05,tip*.82,.12,WHITE,3,i)
    for d in directions(14):
        shard(r,c,d,.0,.5,.86,.3,AMBER,5)
    for radius,tilt,spin,mat,thick in ((2.3,.5,.3,BRASS,.045),(2.05,-.9,1.4,STEEL,.04),(1.72,1.35,2.4,VIOLET,.026)):
        hoop(r,c,radius,tilt,spin,mat,thick)
    # Zawiesie: korona i trzy odciągi do orbity.
    drum(r,"crown",0,0,5.02,5.2,.22,DARK,10)
    drum(r,"eye",0,0,4.7,5.02,.09,STEEL,8)
    for i in range(3):
        a = tau*i/3+.4
        rod(r,"stay",(.12*cos(a),5.05,.12*sin(a)),(1.5*cos(a),3.9,1.5*sin(a)),.018,STEEL,5)
    rod(r,"spine",(0,2.6,0),(0,4.8,0),.05,DARK,8)


if __name__=="__main__":
    H.main()
