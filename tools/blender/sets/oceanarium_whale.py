"""Podwieszony szkielet płetwala dla holu Nereidy. Uruchom przez blender -b -P."""
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector

verts, faces, materials = [], [], []
BONE, JOINT, CABLE = range(3)


def bone(points, radii, material=BONE, sides=8):
    """Przekroje kości w płaszczyznach prostopadłych do zakrzywionej osi."""
    start = len(verts)
    pts = list(map(Vector, points))
    for j, p in enumerate(pts):
        tangent = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
        ref = Vector((0, 1, 0)) if abs(tangent.y) < .94 else Vector((0, 0, 1))
        u = tangent.cross(ref).normalized()
        v = tangent.cross(u)
        for k in range(sides):
            a = 2*pi*k/sides
            verts.append(p + radii[j]*(cos(a)*u + sin(a)*v))
            if j:
                i = start + (j-1)*sides + k
                n = start + (j-1)*sides + (k+1)%sides
                faces.append((i,n,n+sides,i+sides))
                materials.append(material)
    faces.extend([tuple(start+i for i in reversed(range(sides))),
                  tuple(start+(len(pts)-1)*sides+i for i in range(sides))])
    materials.extend([material,material])


def joint(x,y,z,r):
    bone([(x-r,y,z),(x-r*.6,y,z),(x+r*.5,y,z),(x+r,y,z)],
         [r*.43,r,r*.91,r*.48],JOINT)


def spine(x):
    return .13 + .24*cos((x+.4)*.72) + max(x-2,0)**2*.048


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Płetwal: długi rostrum, rozwidlona żuchwa, wydłużona klatka i smukły ogon.
    for i in range(34):
        x=-2.7+i*.259
        z=spine(x)
        r=.27*(1-.68*i/33)
        joint(x,.09*sin(x),z,r)
        bone([(x-.04,0,z+r*.5),(x+.035,0,z+r*1.7),(x+.12,0,z+r*2.35)],
             [r*.52,r*.34,r*.12])
        for side in (-1,1):
            bone([(x,0,z),(x+.04,side*r*1.25,z-.02),(x+.07,side*r*1.70,z-.06)],
                 [r*.44,r*.32,r*.10])
    for i in range(12):
        x=-2.65+i*.34
        breadth=.42+.56*sin((i+2)/16*pi)
        drop=.76+.65*sin((i+3)/17*pi)
        z=spine(x)
        for side in (-1,1):
            coords=[(x,side*.16,z),(x+.06,side*breadth*.79,z-.18),
                    (x+.18,side*breadth,z-drop*.46),(x+.32,side*breadth*.85,z-drop*.82),
                    (x+.40,side*breadth*.45,z-drop)]
            bone(coords,[.086,.092,.077,.063,.029])
    for s in (-1,1):
        bone([(-2.60,s*.10,.27),(-3.0,s*.60,.29),(-3.48,s*.78,.12),
              (-4.2,s*.54,.04),(-5.3,s*.30,-.20),(-6.48,s*.055,-.43)],
             [.21,.29,.26,.18,.12,.038])
        bone([(-3,s*.56,.31),(-3.33,s*.50,.61),(-3.85,s*.33,.56),(-4.75,s*.20,.17),(-6.44,s*.04,-.40)],
             [.16,.21,.19,.12,.029])
        bone([(-2.87,s*.66,.08),(-3.08,s*.86,-.41),(-3.95,s*.83,-.63),
              (-5.22,s*.56,-.68),(-6.45,s*.04,-.52)],[.18,.19,.13,.09,.04])
        # Łopatka i wachlarz paliczków płetwy piersiowej.
        bone([(-2.25,s*.73,-.28),(-2.0,s*.88,-.59),(-2.14,s*.93,-.9)],[.13,.29,.13])
        bone([(-2.14,s*.93,-.9),(-1.83,s*1.34,-1.16),(-1.55,s*1.59,-1.23)],[.12,.15,.095])
        for j in range(4):
            bone([(-1.57+j*.042,s*1.58,-1.23),(-1.38+j*.095,s*(1.85+j*.037),-1.3),
                  (-1.30+j*.15,s*(2.08+.22*sin(j)), -1.32-j*.025)],[.045,.038,.019])
    # Zawiesia prowadzą z kręgów do stalowej belki nad obydwoma punktami.
    for x in [-2.7,2.7]:
        bone([(x,0,spine(x)),(x,0,2.88)],[.023,.023],CABLE,6)
    mesh=bpy.data.meshes.new("Cetacea")
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new("Szkielet płetwala",mesh)
    bpy.context.collection.objects.link(obj)
    for name in ['mat_clinic_laminate','mat_plaster','mat_cable']:
        mesh.materials.append(bpy.data.materials.new(name))
    for face,mat in zip(mesh.polygons,materials):
        face.material_index=mat
    out=Path(__file__).resolve().parents[3]/'public/assets/models/city/oc_whale.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True)


if __name__ == '__main__':
    main()
