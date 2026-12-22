"""Prototyp K-09 na lawecie. Metry glTF, Y w górę, kabina skierowana w -X.

blender -b --factory-startup --python-exit-code 1 --python tools/blender/sets/wh_heroes.py -- [--only wh_walker]
"""
import argparse
import json
import sys
from math import cos, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hideout_tech import REPO, ba, bpy, box, slab, panel, prism, rod, beam, wire, loft, studio
from metro_kamienna import color
from construction_power import surface, hollow

PREVIEWS = REPO / "artifacts/models/wh"
OLIVE, MACHINE, METAL, TRIM, AMBER, HAZARD, RUBBER, PLASTIC, CABLE, GLASS, GRAPHITE, PAINT, EYE = [
    "mat_" + n for n in ("container_olive", "machine", "metal", "trim", "hivis", "hazard",
    "rubber", "plastic", "cable", "glass", "container_graphite", "crane_paint", "neon_amber")]


def palette():
    for name, tint, rough, metallic in (
        (OLIVE,"666b43",.66,.25), (MACHINE,"414950",.46,.65),
        (METAL,"85918e",.33,.75), (TRIM,"b5b7a3",.43,.6),
        (AMBER,"d99b35",.49,.18), (HAZARD,"d6ac47",.6,.1),
        (RUBBER,"171d1d",.88,0), (PLASTIC,"4d5342",.92,0),
        (CABLE,"151c20",.8,.05), (GLASS,"263b3b",.18,.35),
        (GRAPHITE,"30373b",.64,.25), (PAINT,"968047",.58,.3),
        (EYE,"ffb13a",.3,0),
    ):
        ba.PALETTE[name] = ((*color(tint),1), 2.4 if name == EYE else 0)
        shader = ba.material(name).node_tree.nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metallic
        shader.inputs["Alpha"].default_value = 1


def bevel(obj, width=.035):
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("Faza", "BEVEL")
    mod.width, mod.segments = width, 1
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def armor(r, name, profile, z, depth, mat=OLIVE, edge=.04):
    return bevel(prism(r,name,profile,"z",z-depth/2,z+depth/2,mat),edge)


def piston(r, a, b, radius=.10):
    def at(t):
        return tuple(a[i]+t*(b[i]-a[i]) for i in range(3))
    rod(r,"silownik",a,at(.64),radius,MACHINE,10)
    rod(r,"tloczysko",at(.57),b,radius*.53,TRIM,10)
    for t in (.04,.56):
        rod(r,"kolnierz",at(t),at(t+.075),radius*1.22,PAINT,10)
    for p in (a,b):
        rod(r,"sworzen",(p[0],p[1],p[2]-.1),(p[0],p[1],p[2]+.1),radius*.72,METAL,8)


def strap(r, points, width=.11):
    for a,b in zip(points,points[1:]):
        beam(r,"pas_transportowy",a,b,width,.032,RUBBER,up=(1,0,0))


def platform(r):
    slab(r,"laweta_rama",0,.34,0,5.45,.29,3.10,.22,GRAPHITE)
    slab(r,"poklad",0,.63,0,5.55,.07,3.16,.19,MACHINE)
    for z in (-1.20,1.20):
        for x in (-1.94,-.66,.66,1.94):
            if z < 0:
                rod(r,"os",(x,.30,-1.45),(x,.30,1.45),.10,METAL,10)
            rod(r,"opona",(x,.30,z-.25),(x,.30,z+.25),.30,RUBBER,16)
            for side in (-1,1):
                zz=z+side*.251
                rod(r,"felga",(x,.30,zz),(x,.30,zz+side*.02),.18,MACHINE,12)
                rod(r,"piasta",(x,.30,zz),(x,.30,zz+side*.04),.079,TRIM,8)
        box(r,"listwa_boczna",0,.54,z/abs(z)*1.601,5.04,.22,.18,PAINT,.035)
        for j in range(18):
            x=-2.37+j*.265
            armor(r,"ostrzegawczy_pas",[(x,.45),(x+.10,.45),(x+.23,.63),(x+.13,.63)],
                  z/abs(z)*1.696,.008,RUBBER,.004)
    for side in (-1,1):
        for z in (-.90,.90):
            profile=[(side*2.52,.62),(side*3.2,.25),(side*3.2,.18),(side*2.52,.49)]
            armor(r,"rampa",profile,z,.65,MACHINE,.025)
            rod(r,"zawias_rampy",(side*2.55,.60,z-.37),(side*2.55,.60,z+.37),.075,METAL,10)
            for j in range(4):
                x=side*(2.68+j*.12)
                box(r,"prog_rampy",x,.61-(abs(x)-2.52)*.544,z,.037,.035,.59,TRIM,.008)
        for z in (-1.24,1.24):
            wire(r,[(side*2.41,.7,z-.09),(side*2.41,.85,z-.09),
                    (side*2.41,.85,z+.09),(side*2.41,.7,z+.09)],.035,METAL,8)
            box(r,"klodka",side*2.41,.72,z,.13,.14,.13,AMBER,.025)
    for x in (-1.30,1.85):
        for z in (-.72,.72):
            box(r,"podpora_stopy",x,.74,z,.24,.14,.83,PAINT,.04)
    for j in range(9):
        box(r,"rowek_pokladu",-.95+j*.36,.704,0,.022,.008,2.52,CABLE,.002)


def legs(r):
    for s in (-1,1):
        z=s*.75
        armor(r,"stopa",[(-1.06,.77),(.67,.77),(.83,.94),(.40,1.20),(-.65,1.14)],z,.66,MACHINE)
        for k in (-1,0,1):
            zz=z+k*.235
            armor(r,"palec",[(-1.63,.72),(-.64,.72),(-.56,.98),(-1.22,1.07),(-1.60,.91)],zz,.18,OLIVE,.035)
            rod(r,"zawias_palca",(-.83,.94,zz-.105),(-.83,.94,zz+.105),.095,METAL,8)
            box(r,"nakladka_palca",-1.42,.91,zz,.24,.055,.17,TRIM,.015)
        rod(r,"staw_skokowy",(.29,1.17,z-.39),(.29,1.17,z+.39),.25,MACHINE,12)
        armor(r,"golen",[(.04,1.13),(.51,1.22),(.44,1.71),(-.31,2.43),(-.76,2.20)],z,.55)
        armor(r,"pancerz_goleni",[(-.02,1.28),(.18,1.37),(-.30,2.20),(-.72,2.23),(-.69,1.93)],z+s*.31,.11,PAINT)
        piston(r,(.65,1.16,z+s*.24),(-.15,2.38,z+s*.24),.115)
        rod(r,"kolano",(-.44,2.34,z-.43),(-.44,2.34,z+.43),.31,MACHINE,12)
        rod(r,"os_kolana",(-.44,2.34,z+s*.40),(-.44,2.34,z+s*.47),.18,AMBER,10)
        armor(r,"udo",[(-.64,2.45),(-.20,2.18),(.72,3.11),(.63,3.60),(.22,3.61)],z,.62)
        armor(r,"nakladka_uda",[(-.37,2.51),(-.13,2.45),(.55,3.15),(.47,3.45),(.24,3.41)],z+s*.35,.10,MACHINE)
        piston(r,(-.45,2.61,z-s*.26),(.27,3.49,z-s*.26),.12)
        wire(r,[(.62,3.43,z+s*.30),(.90,2.99,z+s*.37),(.53,2.31,z+s*.33),(.37,1.52,z+s*.29)],.055,CABLE,8)
        # Bloki klinowe dotykają pięty i pokładu.
        armor(r,"klin",[(.67,.70),(1.04,.70),(1.04,.97),(.80,.97)],z,.65,HAZARD,.025)
    rod(r,"os_bioder",(.42,3.46,-1.01),(.42,3.46,1.01),.31,MACHINE,12)
    armor(r,"miednica",[(-.47,3.28),(.68,3.20),(1.00,3.58),(.77,3.91),(-.38,3.90),(-.68,3.60)],0,1.22)
    rod(r,"lozysko_tulowia",(.14,3.70,0),(.14,4.14,0),.48,MACHINE,12)


def cockpit(r):
    # Klin z ośmiokątnych przekrojów: nos w -X, szeroka komora pilota z tyłu.
    def ring(x, bottom, top, half, cut):
        return [(x,bottom,-half+cut),(x,bottom,half-cut),(x,bottom+cut,half),
                (x,top-cut,half),(x,top,half-cut),(x,top,-half+cut),
                (x,top-cut,-half),(x,bottom+cut,-half)]
    bevel(loft(r,"kabina_klin",[ring(-1.34,4.38,4.94,.39,.09),
        ring(-.64,4.06,5.48,.76,.20),ring(.65,4.10,5.49,.71,.18),
        ring(.92,4.33,5.23,.54,.12)],OLIVE),.035)
    # Wizjer leży na przedniej pochyłej ścianie klina.
    loft(r,"uszczelka_wizjera",[
        [(-1.231,5.028,-.45),(-1.231,5.028,.45),(-.998,5.210,.57),(-.998,5.210,-.57)],
        [(-1.256,5.035,-.45),(-1.256,5.035,.45),(-1.023,5.217,.57),(-1.023,5.217,-.57)]],RUBBER)
    surface(r,"szczelina_szyby",[(-1.233,5.068,-.42),(-1.233,5.068,.42),
        (-1.064,5.200,.51),(-1.064,5.200,-.51)],[(0,1,2,3)],GLASS)
    rod(r,"oprawa_oka",(-1.30,4.65,.03),(-1.43,4.65,.03),.17,MACHINE,12)
    rod(r,"oko_czuwania",(-1.43,4.65,.03),(-1.451,4.65,.03),.102,EYE,12)
    for s in (-1,1):
        armor(r,"policzek",[(-1.12,4.42),(-.64,4.20),(.45,4.24),(.64,4.51),(-.62,4.68)],s*.72,.12,MACHINE)
        armor(r,"akcent_kabiny",[(-.68,4.74),(-.43,4.71),(-.20,5.19),(-.45,5.23)],s*.773,.025,AMBER,.007)
        for x in (-.37,.39):
            rod(r,"sruba_pancerza",(x,4.42,s*.77),(x,4.42,s*.80),.042,TRIM,6)
    slab(r,"wlaz_dachowy",.03,5.49,0,.74,.075,.79,.12,MACHINE)
    wire(r,[(-.20,5.56,-.16),(-.20,5.66,-.16),(.23,5.66,-.16),(.23,5.56,-.16)],.035,TRIM,8)
    for i in range(6):
        box(r,"wlot_dachowy",.41,5.56,-.27+i*.105,.19,.018,.048,CABLE,.008)


def arms(r):
    for s in (-1,1):
        rod(r,"os_barku",(.23,4.62,s*.58),(.23,4.62,s*1.17),.30,MACHINE,12)
        armor(r,"bark",[(-.38,4.34),(.51,4.34),(.66,4.73),(.32,5.03),(-.39,4.92),(-.54,4.61)],s*1.14,.67)
        armor(r,"pas_barku",[(-.39,4.67),(-.27,4.94),(.11,4.98),(.02,4.68)],s*1.483,.022,AMBER,.01)
        beam(r,"ramie",(.17,4.49,s*1.19),(-.03,3.83,s*1.22),.36,.40,MACHINE)
        piston(r,(.52,4.47,s*1.25),(.25,3.73,s*1.25),.09)
        rod(r,"lokiec",(-.06,3.86,s*1.01),(-.06,3.86,s*1.48),.25,MACHINE,12)
    # Lewe ramię: sześć zaślepionych luf ze wspólną obejmą.
    z=1.24
    rod(r,"naped_dzialka",(.21,3.80,z),(-.63,3.80,z),.34,MACHINE,12)
    for i in range(6):
        a=i*tau/6
        y,zz=3.80+.20*cos(a),z+.20*sin(a)
        rod(r,"lufa",(-.52,y,zz),(-1.89,y,zz),.083,METAL,10)
        rod(r,"zatyczka_lufy",(-1.86,y,zz),(-2.01,y,zz),.096,AMBER,10)
    for x in (-.70,-1.58):
        hollow(r,"obejma_luf",(x,3.80,z),(x-.13,3.80,z),.325,.052,MACHINE,16)
    wire(r,[(-1.96,3.57,z),(-1.94,3.34,z),(-1.65,3.30,z),(-1.53,3.50,z)],.025,CABLE,6)
    armor(r,"oslonka_dzialka",[(-.70,3.98),(.20,3.98),(.32,4.17),(-.47,4.26)],z,.65,OLIVE)
    # Prawe ramię: chwytak, dwa rozwidlone palce i przeciwstawny kciuk.
    z=-1.24
    armor(r,"przedramie",[(-1.02,3.39),(-.63,3.31),(.13,3.72),(.10,4.00),(-.27,4.01),(-.99,3.73)],z,.46,MACHINE)
    piston(r,(-.10,3.98,z),(-.96,3.67,z),.09)
    rod(r,"nadgarstek",(-.94,3.56,z),(-1.23,3.48,z),.23,PAINT,10)
    for dz in (-.17,.17):
        armor(r,"palec_chwytaka",[(-1.16,3.60),(-1.57,3.63),(-1.88,3.35),(-1.87,3.10),
              (-1.72,3.12),(-1.68,3.31),(-1.47,3.43),(-1.19,3.42)],z+dz,.13,TRIM,.025)
    armor(r,"kciuk",[(-1.14,3.43),(-1.24,3.03),(-1.57,2.94),(-1.75,3.00),
          (-1.64,3.13),(-1.40,3.16),(-1.34,3.46)],z,.19,MACHINE,.025)


def back_and_transport(r):
    armor(r,"plecak",[(.67,4.10),(1.27,4.12),(1.46,4.44),(1.38,5.17),(.73,5.32)],0,1.10,MACHINE)
    for s in (-1,1):
        for y in (4.38,4.57,4.76,4.95):
            box(r,"radiator",1.43,y,s*.31,.18,.073,.46,METAL,.02)
        wire(r,[(.99,4.37,s*.48),(1.56,4.40,s*.60),(1.62,5.10,s*.60),
                (1.42,5.40,s*.60),(1.42,5.62,s*.60)],.105,MACHINE,10)
        hollow(r,"wylot_wydechu",(1.42,5.50,s*.60),(1.42,5.70,s*.60),.145,.04,METAL,12)
    # Dwa łuki o różnych wysokościach: obejma nóg i tylne jarzmo transportowe.
    for x,top in ((-1.48,2.45),(1.86,5.70)):
        pts=[(x,.70,-1.45),(x,top-.24,-1.45),(x,top,-1.16),
             (x,top,1.16),(x,top-.24,1.45),(x,.70,1.45)]
        for a,b in zip(pts,pts[1:]):
            bevel(beam(r,"luk_transportowy",a,b,.18,.20,PAINT),.018)
        for _,y,z in pts[1:-1]:
            box(r,"lacznik_luku",x,y-.025,z,.235,.20,.25,MACHINE,.025)
            rod(r,"nit_luku",(x-.12,y-.025,z),(x-.145,y-.025,z),.045,TRIM,8)
        for s in (-1,1):
            box(r,"gniazdo_luku",x,.84,s*1.45,.40,.28,.37,MACHINE,.035)
            box(r,"napinacz",x-.13,1.45,s*1.45,.13,.34,.24,AMBER,.025)
            rod(r,"sruba_napinacza",(x-.21,1.19,s*1.45),(x-.21,1.64,s*1.45),.036,TRIM,8)
    for s in (-1,1):
        strap(r,[(1.86,4.65,s*1.44),(.55,4.60,s*1.57),(-.42,4.57,s*1.49)])
        strap(r,[(-1.48,1.45,s*1.44),(-.52,2.34,s*1.23),(.22,3.38,s*1.12)],.13)
    # Zsunięta plandeka przylega do prawego barku, fałdy mają duże płaszczyzny.
    rows=[]
    for i,(z,y,x0,x1) in enumerate(((.86,4.99,-.29,.49),(1.12,5.07,-.32,.56),
                                  (1.43,4.94,-.34,.62),(1.55,4.53,-.28,.65),
                                  (1.52,4.19,-.12,.62),(1.49,3.97,.10,.53))):
        rows.append([(x0+(x1-x0)*j/6,y+(.055 if j%2 else -.025),z) for j in range(7)])
    verts=[p for row in rows for p in row]
    faces=[(i*7+j,i*7+j+1,(i+1)*7+j+1,(i+1)*7+j) for i in range(5) for j in range(6)]
    tarp=surface(r,"plandeka",verts,faces,PLASTIC)
    bpy.context.view_layer.objects.active=tarp
    mod=tarp.modifiers.new("Grubosc", "SOLIDIFY")
    mod.thickness=.018
    bpy.ops.object.modifier_apply(modifier=mod.name)
    wire(r,[row[-1] for row in rows],.022,RUBBER,6)
    box(r,"skrzynka_serwisowa",2.10,1.03,-.39,.71,.66,.72,GRAPHITE,.08)
    panel(r,"panel_serwisowy",2.10,1.03,.001,.54,.43,.065,.07,MACHINE)
    for x in (1.96,2.20):
        rod(r,"gniazdo_serwisowe",(x,1.03,.02),(x,1.03,.13),.082,AMBER,10)
        wire(r,[(x,1.03,.13),(x,.80,.41),(1.61,.76,.54),(1.16,1.16,.50),
                (1.29,2.43,.50),(1.07,3.16,.48),(1.12,4.23,.48)],.049,CABLE,8)
    wire(r,[(1.88,1.37,-.40),(1.88,1.48,-.40),(2.28,1.48,-.40),(2.28,1.37,-.40)],.03,TRIM,8)


def validate(root):
    bpy.context.view_layer.update()
    meshes=[o for o in root.children if o.type=="MESH"]
    points=[]
    for obj in meshes:
        obj.data.calc_loop_triangles()
        for v in obj.data.vertices:
            p=obj.matrix_world @ v.co
            points.append((p.x,p.z,-p.y))
    bounds=[[round(fn(p[i] for p in points),5) for fn in (min,max)] for i in range(3)]
    triangles=sum(len(o.data.loop_triangles) for o in meshes)
    materials=sorted({m.name for o in meshes for m in o.data.materials})
    known=(REPO/"src/render/urbanMaterials.ts").read_text(encoding="utf-8")
    assert all("'"+m[4:]+"'" in known or m==EYE for m in materials),materials
    assert triangles<=26000,triangles
    assert abs(bounds[1][0])<.0001,bounds
    assert all(abs((b-a)-d)<.0001 for (a,b),d in zip(bounds,(6.4,5.8,3.4))),bounds
    return dict(model="wh_walker",bounds=bounds,dimensions=[round(b-a,5) for a,b in bounds],
                triangles=triangles,budget=26000,materials=materials,front="-X",pivot=[0,0,0])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",choices=["wh_walker"])
    parser.add_argument("--no-preview",action="store_true")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    ba.reset_scene()
    palette()
    root=ba._port_root("wh_walker")
    for build in (platform,legs,cockpit,arms,back_and_transport):
        build(root)
    stats=validate(root)
    ba._port_merge(root,{})
    ba.export_glb(root,str(REPO/"public/assets/models/city/wh_walker.glb"),animations=False)
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    (PREVIEWS/"report.json").write_text(json.dumps(stats,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(stats),flush=True)
    if not args.no_preview:
        def view(direction):
            return (-ba._city_point(direction)).to_track_quat("-Z","Y")
        for label,direction in (("front",(-1,.16,0)),("three_quarter",(-1,.54,1)),("side",(.06,.22,1))):
            for obj in list(bpy.data.objects):
                if obj.type in ("CAMERA","LIGHT"):
                    bpy.data.objects.remove(obj,do_unlink=True)
            root.rotation_mode="QUATERNION"
            root.rotation_quaternion=view((.35,.27,1)) @ view(direction).inverted()
            studio(root,PREVIEWS/("wh_walker_"+label+".png"))


if __name__=="__main__":
    main()
