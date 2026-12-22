"""Panoptykon: wieża nadzoru i ciężka klatka transportowa.

Metry glTF, Y w górę, przód +Z, pivot pośrodku podstawy.
D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python tools/blender/sets/pr_heroes.py -- [--only pr_tower]
"""
import argparse
import json
import sys
from math import cos, sin, pi, tau, radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hideout_tech import REPO, ba, bpy, box, slab, prism, rod, beam, wire, loft, studio
from metro_kamienna import color, lettering
from mathutils import Matrix

PREVIEWS = REPO / "artifacts/models/pr"
METAL, MACHINE, TRIM, PAINT, HAZARD, RUBBER, PLASTIC, CABLE, DARK, SHELL, GLASS, AMBER, GREEN, LIGHT = [
    "mat_" + n for n in ("metal", "machine", "trim", "hivis", "hazard", "rubber", "plastic",
                          "cable", "container_graphite", "gol_shell", "glass_clear", "neon_amber",
                          "neon_green", "light_panel")]


def palette():
    for name, tint, rough, metal, glow, alpha in (
        (METAL,"77838c",.36,.7,0,1), (MACHINE,"414b58",.46,.65,0,1),
        (TRIM,"b7bfca",.38,.55,0,1), (PAINT,"c88d31",.5,.25,0,1),
        (HAZARD,"deb24d",.6,.1,0,1), (RUBBER,"22262c",.85,0,0,1),
        (PLASTIC,"48535a",.76,.05,0,1), (CABLE,"151c25",.78,.1,0,1),
        (DARK,"2d3440",.63,.32,0,1), (SHELL,"c3c9ce",.42,.25,0,1),
        (GLASS,"a7b3bf",.10,.05,0,.055), (AMBER,"ffae32",.3,0,1.3,1),
        (GREEN,"7ce54c",.32,0,.8,1), (LIGHT,"ffe9be",.4,0,.7,1),
    ):
        ba.PALETTE[name] = ((*color(tint),alpha),glow)
        mat = ba.material(name)
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Alpha"].default_value = alpha
        if alpha < 1:
            mat.surface_render_method = "BLENDED"
            mat.use_backface_culling = False


def bevel(obj, width=.025):
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("Faza", "BEVEL")
    mod.width, mod.segments = width, 1
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def plate(r,name,x,y,z,w,h,d,mat,cut=.06):
    a,b=w/2,h/2
    c=min(cut,a*.4,b*.4)
    profile=[(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
    return bevel(prism(r,name,[(x+u,y+v) for u,v in profile],"z",z-d/2,z+d/2,mat),min(.018,d*.2))


def octagon(w,cut,y):
    h=w/2
    return [(x,y,z) for x,z in ((-h+cut,-h),(h-cut,-h),(h,-h+cut),(h,h-cut),
                               (h-cut,h),(-h+cut,h),(-h,h-cut),(-h,-h+cut))]


def oct_body(r,name,levels,mat):
    return loft(r,name,[octagon(w,c,y) for y,w,c in levels],mat)


def transform_new(r,before,matrix):
    bpy.context.view_layer.update()
    for obj in set(r.children)-before:
        obj.matrix_world = matrix @ obj.matrix_world


def four_sides(r,build):
    for i in range(4):
        before=set(r.children)
        build(i)
        transform_new(r,before,Matrix.Rotation(i*pi/2,4,"Z"))


def base(r):
    # Dłuższe ściany osiowe mieszczą tablice; osiem ścian, przekrój 5,2 m.
    oct_body(r,"cokol",[(0,5.08,.88),(.12,5.2,.9),(.46,5.2,.9),
                          (.58,5.02,.85),(4.36,5.02,.85),(4.5,5.2,.9)],DARK)
    oct_body(r,"pas_pomostu",[(4.5,5.2,.9),(4.8,5.2,.9)],MACHINE)

    def face(_):
        # Gładka powierzchnia dokładnie 3,0 × 1,3; rama poza jej obrysem.
        box(r,"pole_tablicy",0,1.8,2.525,3,1.3,.03,MACHINE)
        for x in (-1.57,1.57):
            box(r,"rama_tablicy",x,1.8,2.565,.12,1.57,.14,METAL,.025)
        for y in (1.09,2.51):
            box(r,"rama_tablicy",0,y,2.565,3.26,.12,.14,METAL,.025)
        for x in (-.82,.82):
            plate(r,"pancerz_dolny",x,.78,2.545,1.53,.39,.09,MACHINE)
            plate(r,"pancerz_gorny",x,3.75,2.55,1.52,.88,.12,MACHINE,.12)
            box(r,"szczelina_techniczna",x,3.03,2.526,1.31,.43,.04,CABLE,.035)
            for j in range(4):
                box(r,"zaluzja",x,2.89+j*.09,2.572,1.16,.038,.09,METAL,.008)
        for x in (-1.96,1.96):
            wire(r,[(x,.45,2.06),(x,.82,2.30),(x,3.82,2.30),(x,4.27,2.08)],.095,CABLE,8)
            for y in (.91,2.78,3.74):
                box(r,"obejma_przewodu",x,y,2.30,.26,.13,.26,PAINT,.025)
            bevel(beam(r,"zastrzal",(x,.23,2.31),(x,1.04,2.12),.20,.24,MACHINE),.025)
        box(r,"pas_kontrolny",0,4.21,2.535,2.92,.075,.035,PAINT,.01)
    four_sides(r,face)


def seat(r,x,y,z,restraints=False):
    rod(r,"noga_fotela",(x,y,z),(x,y+.42,z),.12,MACHINE,8)
    slab(r,"stopa_fotela",x,y,z,.48,.06,.47,.07,METAL)
    box(r,"siedzisko",x,y+.45,z,.57,.15,.57,PLASTIC,.065)
    plate(r,"oparcie",x,y+.89,z-.25,.57,.78,.15,PLASTIC,.10)
    for s in (-1,1):
        beam(r,"wspornik_podlokietnika",(x+s*.31,y+.38,z-.18),(x+s*.31,y+.68,z-.18),.075,.075,METAL)
        box(r,"podlokietnik",x+s*.31,y+.70,z,.12,.09,.43,RUBBER,.025)
        if restraints:
            wire(r,[(x+s*.23,y+1.12,z-.19),(x+s*.23,y+1.13,z+.02),
                    (x+s*.23,y+.85,z+.20),(x+s*.13,y+.68,z+.20)],.045,PAINT,8)
            rod(r,"zamkniecie_obejmy",(x+s*.13,y+.68,z+.14),(x+s*.13,y+.68,z+.26),.072,METAL,8)


def cabin(r):
    before=set(r.children)
    oct_body(r,"podloga_kabiny",[(4.8,4.6,.8),(4.98,4.6,.8)],MACHINE)
    # Parapet z osobnych ścian; kabina pozostaje pusta w środku.
    outer=octagon(4.41,.8,0)
    for i,a in enumerate(outer):
        b=outer[(i+1)%8]
        pa,pb=(a[0],5.34,a[2]),(b[0],5.34,b[2])
        if i != 0:
            bevel(beam(r,"parapet",pa,pb,.19,.72,MACHINE),.025)
        if i == 0:
            for x in (-1.04,1.04):
                box(r,"parapet_przy_drzwi",x,5.34,-2.205,.85,.72,.18,MACHINE,.025)
            plate(r,"drzwi_serwisowe",0,6.12,-2.20,1.15,2.24,.14,DARK,.08)
            box(r,"uchwyt_drzwi",.40,6.05,-2.27,.07,.34,.06,TRIM,.015)
        else:
            beam(r,"szyba",(a[0],6.56,a[2]),(b[0],6.56,b[2]),.035,1.69,GLASS)
            for y in (5.72,7.40):
                bevel(beam(r,"rama_szyby",(a[0],y,a[2]),(b[0],y,b[2]),.17,.15,METAL),.02)
        box(r,"slupek_kabiny",a[0]*.97,6.25,a[2]*.97,.19,2.54,.19,METAL,.025)
    oct_body(r,"strop_kabiny",[(7.48,4.6,.8),(7.6,4.6,.8)],DARK)
    for x in (-.83,.83):
        seat(r,x,4.98,.12)
        box(r,"podstawa_pulpitu",x,5.36,1.32,.71,.76,.53,MACHINE,.08)
        obj=box(r,"pulpit",x,5.83,1.23,.91,.16,.67,METAL,.04)
        obj.rotation_euler.x=radians(12)
        plate(r,"monitor_rama",x,6.12,1.46,.81,.58,.16,CABLE,.07)
        plate(r,"monitor_tlo",x,6.12,1.369,.65,.40,.025,PLASTIC,.025)
        for j in range(4):
            box(r,"wykres",x-.22+j*.14,6.10,1.349,.075,.10+j*.055,.018,GREEN if x<0 else AMBER,.004)
        box(r,"panel_przyciskow",x,5.89,1.02,.51,.025,.13,LIGHT,.012)
    box(r,"szafa_serwisowa",0,5.66,-1.30,.70,1.35,.46,DARK,.06)
    for x in (-1.05,1.05):
        plate(r,"monitor_scienny",x,6.53,-2.14,.72,.56,.14,CABLE,.055)
        plate(r,"ekran_scienny",x,6.53,-2.058,.59,.42,.025,PLASTIC,.03)
        for j in range(3):
            box(r,"dane_scienne",x-.16+j*.16,6.53,-2.037,.075,.11+j*.075,.018,GREEN if x<0 else AMBER,.004)
        box(r,"lampa_kabiny",x,7.467,.20,.63,.025,.27,LIGHT,.008)
    bpy.context.view_layer.update()
    assert all(max(abs(p.x),abs(p.y))<=2.3001 for obj in set(r.children)-before
               for p in (obj.matrix_world @ v.co for v in obj.data.vertices))


def crown(r):
    oct_body(r,"okap",[(7.6,5.65,1.0),(7.77,6.6,1.05),(8.05,6.6,1.05),
                         (8.18,6.35,1.0),(8.62,5.45,.95),(8.8,5.45,.95)],MACHINE)
    def face(_):
        box(r,"lampa_oprawa",0,7.65,2.72,2.24,.14,.40,CABLE,.045)
        box(r,"lampa_robocza",0,7.572,2.72,1.93,.025,.28,LIGHT,.008)
        box(r,"pas_korony",0,7.96,3.295,3.9,.095,.01,PAINT,.003)
        for j in range(9):
            x=(j-4)*.35
            bevel(beam(r,"radiator",(x,8.19,3.12),(x,8.62,2.68),.075,.15,METAL),.012)
    four_sides(r,face)
    for s in (-1,1):
        slab(r,"gniazdo_anteny",s*2.15,8.58,-1.95,.36,.25,.36,.06,DARK)
        rod(r,"antena",(s*2.15,8.80,-1.95),(s*2.15,9.82,-1.95),.038,METAL,8)
        rod(r,"oslona_anteny",(s*2.15,8.80,-1.95),(s*2.15,9.15,-1.95),.085,RUBBER,8)


def lens_ring(r,name,section,mat,n=48):
    # Przekrój promień / głębokość obrócony wokół osi Z.
    return loft(r,name,[[(radius*cos(a),radius*sin(a),z) for radius,z in section]
                         for a in [tau*i/n for i in range(n+1)]],mat,close=False)


def eye(r):
    slab(r,"lozysko_podstawy",0,8.8,0,2.7,.24,2.22,.40,DARK)
    rod(r,"os_podstawy",(0,8.98,0),(0,9.35,0),.64,METAL,16)
    # Jarzmo obejmuje kulę, a górny zwornik wyznacza wysokość 12,6 m.
    for s in (-1,1):
        pts=[(s*.72,9.13,0),(s*1.78,9.56,0),(s*1.78,11.67,0),(s*.91,12.42,0),(0,12.42,0)]
        for a,b in zip(pts,pts[1:]):
            bevel(beam(r,"jarzmo_oka",a,b,.30,.34,MACHINE,up=(0,0,1)),.035)
        for x,y in ((1.78,9.56),(1.78,11.67),(.91,12.42)):
            box(r,"wezel_jarzma",s*x,y,0,.37,.29,.40,METAL,.035)
        rod(r,"sworzen_kardana",(s*1.24,10.7,0),(s*1.99,10.7,0),.29,METAL,16)
        rod(r,"pokrywa_kardana",(s*1.96,10.7,0),(s*2.04,10.7,0),.22,PAINT,12)
        box(r,"pokrywa_ramienia",s*1.78,11.20,0,.36,.51,.38,SHELL,.055)
    box(r,"zwornik",0,12.43,0,.62,.34,.43,SHELL,.055)
    before=set(r.children)
    # Kula Ø2,8, otwarta na obie soczewki; płaskie segmenty dają komiksowy rysunek.
    levels=[radians(46+i*(110/12)) for i in range(13)]
    loft(r,"skorupa_oka",[[(1.4*sin(t)*cos(a),1.4*sin(t)*sin(a),1.4*cos(t))
                            for a in [tau*j/48 for j in range(48)]] for t in levels],SHELL,close=False)
    for i in range(12):
        a=i*tau/12
        wire(r,[(1.414*sin(t)*cos(a),1.414*sin(t)*sin(a),1.414*cos(t)) for t in levels],.028,MACHINE,6)
    lens_ring(r,"pierscien_pancerny",[(.96,.97),(1.05,.97),(1.10,1.07),(1.07,1.19),(.95,1.21)],MACHINE)
    lens_ring(r,"rant_soczewek",[(.90,1.17),(.97,1.17),(.97,1.26),(.90,1.27)],TRIM)
    rod(r,"komora_przyslony",(0,0,.91),(0,0,1.17),.94,CABLE,48)
    lens_ring(r,"teczowka",[(.40,1.176),(.79,1.176),(.79,1.195),(.40,1.195)],AMBER)
    rod(r,"zrenica",(0,0,1.17),(0,0,1.207),.395,CABLE,32)
    lens_ring(r,"obwod_zrenicy",[(.395,1.20),(.43,1.20),(.43,1.216),(.395,1.216)],PAINT,32)
    for i in range(12):
        a=i*tau/12
        points=[]
        for radius,angle in ((.76,a-.025),(.94,a-.025),(.94,a+.36),(.81,a+.25)):
            points.append((radius*cos(angle),radius*sin(angle)))
        prism(r,"segment_przyslony",points,"z",1.20,1.245,METAL)
        rod(r,"promien_teczowki",(.47*cos(a),.47*sin(a),1.203),(.70*cos(a),.70*sin(a),1.203),.013,PAINT,5)
    rod(r,"tylna_oprawa",(0,0,-1.24),(0,0,-1.39),.60,MACHINE,24)
    lens_ring(r,"tylny_rant",[(.21,-1.42),(.35,-1.42),(.38,-1.34),(.21,-1.34)],TRIM,24)
    rod(r,"male_oko",(0,0,-1.40),(0,0,-1.435),.21,AMBER,24)
    rod(r,"mala_zrenica",(0,0,-1.435),(0,0,-1.443),.085,CABLE,16)
    transform_new(r,before,Matrix.Translation(ba._city_point((0,10.7,0))) @ Matrix.Rotation(radians(15),4,"X"))
    for s in (-1,1):
        wire(r,[(s*.40,9.05,-.62),(s*.72,9.45,-1.06),(s*.86,10.20,-1.40),
                (s*.45,10.73,-1.21)],.09,CABLE,8)


def tower(r):
    for build in (base,cabin,crown,eye):
        build(r)


def cage(r):
    oct_body(r,"podloga_klatki",[(0,2.84,.22),(.09,3,.23),(.31,3,.23),(.40,2.84,.20)],DARK)
    slab(r,"poklad_klatki",0,.40,0,2.66,.06,2.66,.15,METAL)
    for x in (-1.32,1.32):
        for z in (-1.32,1.32):
            box(r,"slup_klatki",x,1.46,z,.24,2.16,.24,MACHINE,.04)
            box(r,"stopa_slupa",x,.49,z,.33,.23,.33,TRIM,.04)
            box(r,"glowica_slupa",x,2.43,z,.33,.22,.33,TRIM,.035)
            bevel(beam(r,"wspornik_dachu",(x,2.34,z),(x*.70,2.60,z*.70),.15,.18,MACHINE),.02)
    def face(i):
        box(r,"odboj",0,.245,1.435,2.40,.19,.13,RUBBER,.035)
        box(r,"listwa_ostrzegawcza",0,.50,1.39,2.46,.16,.08,HAZARD,.015)
        for j in range(10):
            x=-1.14+j*.24
            prism(r,"skos_ostrzegawczy",[(x,.425),(x+.09,.425),(x+.19,.575),(x+.10,.575)],"z",1.432,1.438,CABLE)
        box(r,"belka_gorna",0,2.46,1.31,2.45,.19,.21,MACHINE,.03)
        if i == 0:
            for s in (-1,1):
                x=s*.61
                for dx in (-.54,.54):
                    box(r,"rama_drzwi",x+dx,1.48,1.33,.10,1.81,.12,METAL,.015)
                for y in (.60,1.29,2.34):
                    box(r,"rygiel_drzwi",x,y,1.33,1.17,.105,.12,METAL,.015)
                for j in range(4):
                    xx=x-.36+j*.24
                    rod(r,"pret_drzwi",(xx,.65,1.33),(xx,2.30,1.33),.036,METAL,8)
                for y in (.87,2.03):
                    rod(r,"zawias_drzwi",(s*1.22,y-.10,1.35),(s*1.22,y+.10,1.35),.075,TRIM,10)
                box(r,"zamek_drzwi",s*.14,1.36,1.425,.19,.39,.11,PAINT,.025)
            rod(r,"rygiel_poprzeczny",(-.40,1.35,1.46),(.40,1.35,1.46),.04,METAL,8)
        else:
            for y in (.72,1.37):
                box(r,"pozioma_klatki",0,y,1.32,2.5,.105,.12,METAL,.015)
            for j in range(9):
                x=-1.08+j*.27
                rod(r,"pret_klatki",(x,.53,1.32),(x,2.40,1.32),.036,METAL,8)
    four_sides(r,face)
    for x in (-.66,.66):
        seat(r,x,.46,-.70,True)
        box(r,"podpora_fotela",x,1.02,-1.04,.17,.48,.46,MACHINE,.03)
    # Dach jest kratą nośną, otwartą nad wnętrzem.
    for x in (-.74,0,.74):
        box(r,"belka_dachu",x,2.52,0,.15,.16,2.6,MACHINE,.025)
    for z in (-.70,.70):
        box(r,"trawers_dachu",0,2.54,z,2.62,.17,.15,MACHINE,.025)
    for s in (-1,1):
        bevel(beam(r,"jarzmo_transportowe",(s*1.16,2.57,0),(s*.29,2.89,0),.21,.25,PAINT,up=(0,0,1)),.03)
    box(r,"gniazdo_ucha",0,2.84,0,.66,.20,.40,MACHINE,.035)
    # Otwór haka, 12 cm światła; szczyt na y=3,2.
    bevel(lens_ring(r,"ucho_haka",[(.12,-.10),(.22,-.10),(.22,.10),(.12,.10)],METAL,24),.012).location=ba._city_point((0,2.98,0))
    plate(r,"tabliczka_numeru",0,2.23,1.425,.79,.27,.055,DARK,.035)
    lettering(r,"C-14",0,2.15,1.457,.21,TRIM)
    for z in (-.94,-.47,0,.47,.94):
        box(r,"rowek_pokladu",0,.462,z,2.30,.004,.022,CABLE)


MODELS={"pr_tower":(tower,24000),"pr_transport_cage":(cage,9000)}


def validate(root,name,budget):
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
    used=sorted({m.name for o in meshes for m in o.data.materials})
    known=(REPO/"src/render/urbanMaterials.ts").read_text(encoding="utf-8")
    assert all("'"+m[4:]+"'" in known or m in (AMBER,GREEN) for m in used),used
    assert triangles<=budget,(name,triangles,budget)
    assert abs(bounds[1][0])<.0001,bounds
    if name=="pr_tower":
        assert abs(bounds[1][1]-12.6)<.0001,bounds
        assert all(abs(x)<=2.6001 and abs(z)<=2.6001 for x,y,z in points if 4.4<=y<=7.2)
        # Sprawdzenie także krawędzi przecinających granice pasma pomostu.
        for obj in meshes:
            for edge in obj.data.edges:
                a,b=[obj.matrix_world @ obj.data.vertices[i].co for i in edge.vertices]
                for height in (4.4,7.2):
                    if min(a.z,b.z)<height<max(a.z,b.z):
                        p=a+(b-a)*((height-a.z)/(b.z-a.z))
                        assert max(abs(p.x),abs(p.y))<=2.6001,(obj.name,p)
    else:
        assert all(abs((b-a)-d)<.0001 for (a,b),d in zip(bounds,(3,3.2,3))),bounds
    return dict(model=name,bounds=bounds,dimensions=[round(b-a,5) for a,b in bounds],
                triangles=triangles,budget=budget,materials=used,front="+Z",pivot=[0,0,0])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",choices=MODELS)
    parser.add_argument("--no-preview",action="store_true")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    report_path=PREVIEWS/"report.json"
    report=json.loads(report_path.read_text(encoding="utf-8")) if args.only and report_path.exists() else {}
    for name in [args.only] if args.only else MODELS:
        ba.reset_scene()
        palette()
        root=ba._port_root(name)
        build,budget=MODELS[name]
        build(root)
        stats=validate(root,name,budget)
        ba._port_merge(root,{})
        ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
        report[name]=stats
        report_path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        print(json.dumps(stats),flush=True)
        if not args.no_preview:
            def view(direction):
                return (-ba._city_point(direction)).to_track_quat("-Z","Y")
            for label,direction in (("front",(0,-.13,1)),("three_quarter",(.78,.32,1)),("top",(.30,1.4,1))):
                for obj in list(bpy.data.objects):
                    if obj.type in ("CAMERA","LIGHT"):
                        bpy.data.objects.remove(obj,do_unlink=True)
                root.rotation_mode="QUATERNION"
                root.rotation_quaternion=view((.35,.27,1)) @ view(direction).inverted()
                studio(root,PREVIEWS/(name+"_"+label+".png"))


if __name__=="__main__":
    main()
