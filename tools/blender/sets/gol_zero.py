"""Laboratorium GOLIAT: komora, wyrwane wrota i pusta uprząż.

Metry glTF, Y w górę, przód +Z; pivot pośrodku podstawy.
Blender -b --factory-startup --python-exit-code 1 --python tools/blender/sets/gol_zero.py -- [--only gol_zero]
"""
import argparse
import json
import sys
from math import atan2, cos, exp, hypot, pi, sin, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hideout_tech import REPO, ba, bpy, box, slab, panel, prism, rod, beam, drum, disc, wire, loft, studio
from metro_kamienna import form, color
from construction_power import surface
from kurogane_residence import fit_dimensions

PREVIEWS = REPO / "artifacts/models/gol"
SHELL, STEEL, DARK, AMBER, PAD, FLUID = ["mat_gol_" + n for n in ("shell", "steel", "dark", "amber", "pad", "fluid")]
GLASS, GREEN, WARM, WHITE, HAZARD, METAL, RUBBER = ["mat_" + n for n in ("glass_clear", "neon_green", "neon_amber", "light_panel", "hazard", "metal", "rubber")]


def palette():
    arena = json.loads((REPO/"src/data/render/arenaMaterials.json").read_text(encoding="utf-8"))
    for name, tint, rough, metal, glow, alpha in (
        (SHELL, "c9cabc", .42, .20, 0, 1), (STEEL, "616c72", .36, .72, 0, 1),
        (DARK, "20282d", .56, .35, 0, 1), (AMBER, "bc8741", .40, .52, 0, 1),
        (PAD, "424c40", .88, 0, 0, 1), (FLUID, "519c42", .24, .12, .25, 1),
        (GLASS, "bcc9b4", .14, .05, 0, .22), (GREEN, "81ed4f", .30, 0, 1.1, 1),
        (WARM, "ffc060", .30, 0, 1.1, 1), (WHITE, "fff0cf", .34, 0, .65, 1),
        (HAZARD, "d5a94b", .60, .12, 0, 1), (METAL, "a8afb1", .28, .75, 0, 1),
        (RUBBER, "222825", .86, 0, 0, 1),
    ):
        if name[4:] in arena:
            spec = arena[name[4:]]
            tint, rough, metal = spec["tint"].lstrip("#"), spec["roughness"], spec["metalness"]
        ba.PALETTE[name] = ((*color(tint), alpha), glow)
        mat = ba.material(name)
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal
        shader.inputs["Alpha"].default_value = alpha
        if alpha < 1:
            mat.surface_render_method = "BLENDED"
            mat.use_backface_culling = False


def at(a, radius, y):
    return (sin(a)*radius, y, cos(a)*radius)


def band(r, name, radius, width, y0, y1, mat, a0=0, a1=tau, n=48, bevel=.025):
    """Obręcz z fazowanym przekrojem; bez pełnego dysku zasłaniającego wnętrze."""
    c = min(bevel, width*.24, (y1-y0)*.24)
    u, v = radius-width/2, radius+width/2
    section = [(u+c,y0),(v-c,y0),(v,y0+c),(v,y1-c),
               (v-c,y1),(u+c,y1),(u,y1-c),(u,y0+c)]
    if not bevel:
        section = [(u,y0),(v,y0),(v,y1),(u,y1)]
    return loft(r,name,[[at(a0+(a1-a0)*i/n,q,y) for q,y in section] for i in range(n+1)],
                mat,close=abs(a1-a0-tau)>.00001)


def radial_box(r,name,a,q,y,w,h,d,mat,bevel=.025):
    obj = box(r,name,0,y,q,w,h,d,mat,bevel)
    # Obrót zarówno środka, jak i geometrii względem osi komory.
    obj.location = ba._city_point(at(a,q,y))
    obj.rotation_euler.z = a
    return obj


def piston(r,a,b,radius=.14):
    mid = tuple(a[i]+(b[i]-a[i])*.66 for i in range(3))
    rod(r,"silownik",a,mid,radius,DARK,10)
    rod(r,"tloczysko",mid,b,radius*.53,METAL,10)
    for t in (.05,.60):
        p = tuple(a[i]+(b[i]-a[i])*t for i in range(3))
        q = tuple(a[i]+(b[i]-a[i])*(t+.05) for i in range(3))
        rod(r,"kolnierz",p,q,radius*1.25,AMBER,10)


def plinth(r):
    obj = form(r,"cokol",0,0,[(0,5.18,5.18,0),(.09,5.3,5.3,0),
         (.36,5.3,5.3,0),(.45,5.18,5.18,0)],DARK,80)
    obj.data.materials.append(ba.material(STEEL))
    for poly in obj.data.polygons:
        if poly.normal.z > .99:
            poly.material_index = 1
    # Niskie nakładki: maksymalnie 14 mm nad płaszczyzną do chodzenia.
    band(r,"pierscien_swietlny",4.17,.085,.451,.463,GREEN,n=80,bevel=0)
    band(r,"odplyw",3.78,.24,.451,.455,DARK,n=80,bevel=0)
    for i in range(64):
        a = i*tau/64
        radial_box(r,"kratka",a,3.78,.46,.035,.008,.23,STEEL,.002)
    for i in range(16):
        a = i*tau/16
        radial_box(r,"kanal_boczny",a,5.24,.23,.69,.15,.07,STEEL,.02)
        radial_box(r,"przewod_boczny",a,5.28,.23,.48,.055,.025,AMBER,.008)
        if abs(atan2(sin(a),cos(a))) > .72:
            x,_,z = at(a,4.99,.45)
            drum(r,"kotwa_podkladka",x,z,.45,.50,.16,DARK,12)
            drum(r,"kotwa",x,z,.50,.59,.105,METAL,6)


def life_support(r):
    # Cały zespół mieści się w kole r=1,0 wokół (0,-3,4).
    slab(r,"podstawa_kolumny",0,.45,-3.4,1.4,.20,1.18,.18,DARK)
    panel(r,"kolumna_tyl",0,3.86,-3.65,1.10,6.42,.51,.19,STEEL)
    panel(r,"kolumna_obudowa",0,3.85,-3.46,.82,6.1,.38,.16,SHELL)
    for s in (-1,1):
        x = s*.58
        form(r,"butla",x,-3.32,[(.72,.18,.18,0),(.86,.25,.25,0),
             (3.12,.25,.25,0),(3.3,.16,.16,0)],STEEL,12)
        drum(r,"zawor",x,-3.32,3.3,3.54,.09,AMBER,8)
        for y in (1,2.7):
            band(r,"opaska_butli",.26,.05,y,y+.12,DARK,n=12).location = ba._city_point((x,0,-3.32))
        piston(r,(s*.33,3.5,-3.23),(s*.33,5.65,-3.23),.13)
    for y in (4.12,5.30):
        panel(r,"monitor_ramka",0,y,-3.13,.72,.74,.15,.09,DARK)
        panel(r,"monitor",0,y,-3.042,.56,.52,.025,.04,PAD)
        for j in range(4):
            box(r,"wskaznik",-.16+j*.105,y-.11,-3.023,.053,.08+j*.047,.018,GREEN,.004)
    for s in (-1,1):
        wire(r,[(s*.28,6.6,-3.4),(s*.45,7.35,-3.1),(s*.85,7.7,-2.1),
                (s*1.1,7.6,-.9),(s*1.2,7.4,0)],.085,RUBBER,8)
        wire(r,[(s*.45,3.4,-3.35),(s*.76,3.75,-3.25),(s*.7,6.3,-3.3)],.048,AMBER,7)


def chamber(r):
    plinth(r)
    # Osiem całych przeszkleń od 1,4 rad: masywna dolna i górna oprawa.
    start, end, count = 1.4, tau-1.4, 8
    for i in range(count):
        a0, a1 = start+(end-start)*i/count, start+(end-start)*(i+1)/count
        mid = (a0+a1)/2
        band(r,"pancerz_dolny",4.6,.38,.45,1.10,SHELL,a0+.009,a1-.009,6,.06)
        band(r,"uszczelnienie",4.6,.19,1.10,1.21,RUBBER,a0,a1,6)
        band(r,"szyba",4.6,.10,1.19,9.25,GLASS,a0+.045,a1-.045,6,0)
        for y in (1.24,5.7,9.15):
            band(r,"rygiel",4.61,.26,y,y+.19,STEEL,a0,a1,4)
        band(r,"pas_pancerza",4.61,.32,7.96,8.48,SHELL,a0+.025,a1-.025,6,.04)
        radial_box(r,"kaseta",mid,4.83,2.0,.62,1.1,.24,SHELL,.08)
        radial_box(r,"kaseta_wklad",mid,4.964,2.01,.36,.63,.03,DARK,.015)
        radial_box(r,"sygnal",mid,4.987,2.14,.11,.21,.025,GREEN,.012)
    for i in range(count+1):
        a = start+(end-start)*i/count
        radial_box(r,"slup",a,4.6,5.25,.34,8.3,.45,STEEL,.055)
        radial_box(r,"nakladka",a,4.85,5.10,.23,7.45,.12,SHELL,.035)
        for y in (1.35,4.75,8.8):
            p, q = at(a-.037,4.88,y), at(a+.037,4.88,y)
            rod(r,"zawias",p,q,.13,DARK,10)
            for b in (a-.04,a+.04):
                rod(r,"sworzen",at(b,4.87,y),at(b,5.03,y),.065,METAL,6)
        piston(r,at(a+.045,4.92,2.7),at(a+.045,4.92,4.45),.12)
    # Rozerwane boki: bez geometrii w klinie ±0,62 poniżej 4,5 m.
    for s in (-1,1):
        band(r,"zerwany_prog",4.6,.35,.45,1.1,SHELL,
             min(s*.72,s*1.4),max(s*.72,s*1.4),9,.045)
        for j in range(6):
            a0 = .73+j*.105
            profile = [(a0,1.11),(a0+.095,1.11),(a0+.069,1.43+(j%3)*.35)]
            loft(r,"zab_szkla",[[at(s*a,q,y) for a,y in profile] for q in (4.54,4.66)],GLASS)
        wire(r,[at(s*.86,4.64,.8),at(s*.86,4.74,2.4),
                at(s*.94,5.35,3.2),at(s*1.04,6.04,4.3)],.19,STEEL,8)
        wire(r,[at(s*.86,4.64,9.4),at(s*.88,4.71,7.7),
                at(s*1.02,5.56,6.75)],.17,STEEL,8)
        # Wygięty płat pancerza o grubości 22 cm, zakotwiony w bocznym słupie.
        rings = []
        for a,q,y,w in ((1.38,4.6,2.6,.65),(1.24,4.95,3.0,.80),
                        (1.17,5.65,3.7,.76),(1.15,6.10,4.38,.47)):
            if s > 0:
                y += .35*(q-4.6)
                a += .06*(q-4.6)
            rings.append([at(s*(a+da),q+dq,y+dy) for da,dq,dy in
                          ((-w/9,-.11,-.16),(w/9,-.11,.12),(w/9,.11,.12),(-w/9,.11,-.16))])
        loft(r,"plat_pancerza",rings,SHELL)
        piston(r,at(s*1.4,4.89,2.8),at(s*1.19,5.66,3.92),.16)
        wire(r,[at(s*1.02,4.6,1.0),at(s*1.02,4.8,1.7),
                at(s*1.12,5.1,2.45),at(s*1.19,5.4,3.1)],.055,RUBBER,7)
    # Nad wyrwą poszarpane, grube szkło i odsłonięte poszycie.
    for i in range(12):
        a0 = -1.4+i*2.8/12
        profile = [(a0,9.4),(a0+.229,9.4),(a0+.203,7.1+(i%3)*.46),
                   (a0+.135,7.65),(a0+.057,6.5+(i%4)*.37)]
        loft(r,"gorne_odlamki",[[at(a,q,y) for a,y in profile] for q in (4.53,4.65)],GLASS)
    band(r,"glowica_fartuch",4.68,.64,9.4,9.92,STEEL,bevel=.06)
    band(r,"lampy_obreczy",5.01,.075,9.60,9.73,WARM,bevel=.015)
    form(r,"pokrywa",0,0,[(9.87,4.87,4.87,0),(10.02,4.87,4.87,0),
         (10.85,3.72,3.72,0),(11.17,3.55,3.55,0),(11.82,3.55,3.55,0),
         (12,3.40,3.40,0)],SHELL,64)
    for i in range(24):
        a = tau*i/24
        beam(r,"zebro_chlodzenia",at(a,4.65,10.02),at(a,3.62,10.86),.14,.18,STEEL)
        radial_box(r,"kratownica_glowicy",a,3.58,11.44,.43,.35,.10,DARK,.025)
    for i in range(6):
        a = tau*i/6+pi/6
        wire(r,[at(a,3.45,11.10),at(a,4.36,11.10),at(a,5.20,11.12),
                at(a,5.62,11.36),at(a,5.70,11.66),at(a,5.70,11.92)],.25,STEEL,12)
        rod(r,"kolnierz_rury",at(a,4.04,11.1),at(a,4.22,11.1),.34,AMBER,12)
        x,_,z = at(a,5.7,0)
        drum(r,"kryza_stropowa",x,z,11.84,12,.37,DARK,12)
    life_support(r)
    band(r,"uprzaz_wiszaca",1.23,.20,7.35,7.58,STEEL,n=40)
    for a in (pi/4,3*pi/4,5*pi/4,7*pi/4):
        rod(r,"wieszak",at(a,1.23,7.55),at(a,2.15,9.9),.055,METAL,8)
    for s in (-1,1):
        for j in range(9):
            y = 7.3-j*.18
            x = s*(1.16+j*.018)
            points = [(x+(.065*cos(t) if j%2==0 else 0),y+.115*sin(t),
                       .10+(.065*cos(t) if j%2 else 0)) for t in [tau*k/10 for k in range(11)]]
            wire(r,points,.025,STEEL,5)
        band(r,"pekniete_kajdany",.31,.11,5.56,5.78,AMBER,.35,5.5,20).location = ba._city_point((s*1.34,0,.1))
    for i in range(7):
        a = -1.3+i*.42
        q = 2.45+(i%2)*.75
        y = 5.1+(i%3)*.58
        wire(r,[at(a,q,9.9),at(a,q+.08,8.7),at(a+.05,q+.28,7),at(a+.13,q+.15,y)],
             .035+(i%3)*.025,RUBBER if i%2 else AMBER,7)


def door(r):
    # Ciągła zdeformowana płyta: dwie pięści z czterema wypchniętymi kostkami.
    nx, nz = 44, 28
    def height(x,z):
        bend = .13+.045*(x/2.1)**2+.11*((z+.25)/1.5)**2+.06*x*z/3.2
        bumps = 0
        for cx,cz in ((-.86,.12),(.85,-.13)):
            bumps += .22*exp(-((x-cx)/.58)**4-((z-cz)/.48)**4)
            for j in range(4):
                bumps += .17*exp(-((x-(cx-.39+j*.26))/.095)**2-((z-(cz+.27))/.17)**2)
            thumb = cx + (.45 if cx<0 else -.45)
            bumps += .14*exp(-((x-thumb)/.19)**2-((z-(cz-.10))/.25)**2)
        return bend+bumps
    verts = []
    for layer in (0,1):
        for j in range(nz+1):
            z = -1.5+3*j/nz
            for i in range(nx+1):
                x = -2.13+4.26*i/nx
                # Ścięte narożniki i skręcenie po wyrwaniu.
                xx = x*(1-.055*(abs(z)/1.5)**12)
                zz = z
                if j == 0:
                    tears = (.02,.08,.20,.03,.12,.02,.28,.16,.03,.15,.02,.09,.22,.02,.08)
                    t = i/nx*(len(tears)-1)
                    k = min(int(t),len(tears)-2)
                    zz += tears[k]+(tears[k+1]-tears[k])*(t-k)
                if i == nx:
                    xx -= .045*(1+sin(j*3.1))
                yy = height(xx,zz)+.19*layer
                verts.append((xx,yy,zz))
    faces = []
    stride, layer_size = nx+1,(nx+1)*(nz+1)
    for j in range(nz):
        for i in range(nx):
            a = j*stride+i
            faces.extend(((a,a+stride,a+stride+1,a+1),
                          (a+layer_size,a+1+layer_size,a+stride+1+layer_size,a+stride+layer_size)))
    boundary = list(range(nx+1))+[j*stride+nx for j in range(1,nz+1)]
    boundary += [nz*stride+i for i in range(nx-1,-1,-1)]+[j*stride for j in range(nz-1,0,-1)]
    for a,b in zip(boundary,boundary[1:]+boundary[:1]):
        faces.append((a,b,b+layer_size,a+layer_size))
    plate = surface(r,"wybita_plyta",verts,faces,SHELL)
    # Krawędziowe ramy śledzą tę samą deformację, oparte na płycie.
    for s in (-1,1):
        wire(r,[(s*2.08,height(s*2.08,z)+.10,z) for z in (-1.25,-.6,0,.6,1.25)],.10,STEEL,8)
        for z in (-1.0,.9):
            rod(r,"zerwany_zawias",(s*2.05,.34,z-.23),(s*2.05,.34,z+.23),.18,STEEL,10)
            rod(r,"sworzen",(s*2.05,.34,z-.29),(s*2.05,.34,z+.29),.08,AMBER,8)
        piston(r,(s*1.65,.32,-1.34),(s*.78,.75 if s>0 else .60,-1.56),.13)
        wire(r,[(s*1.9,.37,-1.28),(s*2.18,.35,-.67),(s*2.24,.29,-.15)],.045,RUBBER,7)
    for z in (1.42,):
        pts = [(x,height(x,z)+.19,z) for x in (-1.95,-1.2,0,1.2,1.95)]
        wire(r,pts,.07,STEEL,8)
    for i in range(12):
        x = -1.8+i*.32
        z = -1.12
        h = height(x,z)+.203
        prism(r,"pas_ostrzegawczy",[(x-.14,z-.10),(x+.07,z-.10),
              (x+.18,z+.10),(x-.03,z+.10)],"y",h,h+.014,HAZARD if i%2==0 else DARK)
    for s,cx,cz in ((-1,-.86,.12),(1,.85,-.13)):
        for k in range(3):
            x = cx-.26+k*.26
            points = []
            for j in range(14):
                z = cz+.12+j*.27/13
                hit, pos, _, _ = plate.ray_cast(ba._city_point((x,2,z)),ba._city_point((0,-1,0)))
                assert hit
                points.append((pos.x,pos.z+.004,-pos.y))
            wire(r,points,.009,STEEL,3)
        for k in range(3):
            pts = []
            for j in range(4):
                x = cx+s*(.40+j*.16)
                z = cz-.30+k*.22-j*.045
                pts.append((x,height(x,z)+.198,z))
            wire(r,pts,.012,STEEL,5)


def clamp(r,cx,y,z,rx,rz):
    # Obejma otwarta ku +Z, wyściółka wewnątrz; połówki trzymają boczne przeguby.
    for a0,a1 in ((.67,pi),(pi,tau-.67)):
        section = []
        for i in range(19):
            a = a0+(a1-a0)*i/18
            section.append([(cx+(rx+dr)*sin(a),y+dy,z+(rz+dr)*cos(a))
                            for dr,dy in ((-.08,-.13),(.08,-.13),(.08,.13),(-.08,.13))])
        loft(r,"otwarta_obejma",section,STEEL)
        inner = [[(cx+(rx-.10+dr)*sin(a0+(a1-a0)*i/18),y+dy,
                    z+(rz-.10+dr)*cos(a0+(a1-a0)*i/18))
                   for dr,dy in ((-.035,-.10),(.035,-.10),(.035,.10),(-.035,.10))] for i in range(19)]
        loft(r,"wysciolka",inner,PAD)
    for s in (-1,1):
        drum(r,"przegub_obejmy",cx+s*rx,z,y-.19,y+.19,.12,AMBER,10)


def cradle(r):
    for s in (-1,1):
        slab(r,"ploza",s*1.5,0,0,1.15,.22,2.2,.23,DARK)
        slab(r,"nakladka_plozy",s*1.5,.22,-.1,.92,.16,1.82,.18,STEEL)
        loft(r,"kolumna",[[(s*1.5+u,y,z) for u,z in
             ((-.34,-.99),(.34,-.99),(.42,-.80),(.34,-.41),(-.34,-.41),(-.42,-.80))]
             for y in (.32,4.68)],SHELL)
        box(r,"prowadnica",s*1.5,2.51,-.375,.22,4.2,.14,DARK,.03)
        piston(r,(s*1.5,.48,-.17),(s*1.5,4.46,-.17),.16)
        for y in (.65,2.6,4.4):
            panel(r,"sanie",s*1.5,y,-.37,.64,.34,.26,.06,STEEL)
            for k in (-1,1):
                disc(r,s*1.5+k*.21,y,-.22,.055,.04,METAL,6)
        # Duże rolki na osiach, pozostają wewnątrz obrysu podstawy.
        for z in (-.64,.66):
            rod(r,"os_rolki",(s*1.24,.29,z),(s*1.96,.29,z),.095,METAL,10)
            rod(r,"rolka",(s*1.66,.29,z),(s*1.95,.29,z),.28,RUBBER,16)
            rod(r,"piasta",(s*1.95,.29,z),(s*2.02,.29,z),.14,AMBER,10)
        form(r,"zbiornik_plynu",s*1.86,-.62,[(2.85,.12,.19,0),(2.98,.20,.23,0),
             (3.96,.20,.23,0),(4.1,.12,.19,0)],FLUID,12)
        for y in (2.94,3.94):
            box(r,"obejma_zbiornika",s*1.86,y,-.62,.45,.09,.50,STEEL,.025)
        wire(r,[(s*1.86,2.9,-.62),(s*1.89,2.5,-.35),(s*1.25,2.1,.12),
                (s*.59,1.35,.17)],.047,RUBBER,7)
    panel(r,"most_gorny",0,4.72,-.70,3.9,.62,.66,.18,SHELL)
    panel(r,"most_wklad",0,4.72,-.345,2.56,.27,.09,.055,DARK)
    for x in (-.76,0,.76):
        box(r,"lampa",x,4.73,-.29,.40,.07,.03,WARM,.015)
    # Zaczepy podnośnika z otworem, przyspawane do górnego mostu.
    for s in (-1,1):
        wire(r,[(s*1.28,4.95,-.7),(s*1.28,5.11,-.7),(s*.92,5.11,-.7),
                (s*.92,4.95,-.7)],.09,STEEL,8)
    panel(r,"kregoslup",0,2.46,-.91,.54,4.12,.32,.11,STEEL)
    for y,w in ((1.25,2.78),(2.75,3.12),(3.68,2.9)):
        panel(r,"trawers",0,y,-.62,w,.28,.40,.07,STEEL)
    for s in (-1,1):
        # Podparcie ramion na 2,75 m, ud na 1,35 m, karku na 3,68 m.
        for x,y,rx,rz in ((s*.58,1.35,.39,.43),(s*1.02,2.75,.34,.35)):
            beam(r,"ramie_obejmy",(x,y,-.61),(x,y,.18),.18,.20,STEEL)
            clamp(r,x,y,.20,rx,rz)
        panel(r,"poduszka_plecow",s*.40,2.31,-.36,.63,1.13,.22,.11,PAD)
        panel(r,"poduszka_barku",s*.49,3.07,-.37,.70,.38,.24,.10,PAD)
    beam(r,"podpora_karku",(0,3.68,-.65),(0,3.68,.07),.26,.22,STEEL)
    clamp(r,0,3.68,.12,.39,.38)
    beam(r,"wspornik_pulpitu",(1.5,1.45,-.5),(1.77,1.46,.74),.13,.13,STEEL)
    panel(r,"pulpit",1.73,1.65,.71,.65,.60,.25,.09,SHELL)
    panel(r,"pulpit_ekran",1.73,1.73,.85,.46,.27,.035,.035,DARK)
    for i in range(3):
        box(r,"pulpit_dane",1.59+i*.13,1.73,.875,.065,.09+i*.035,.02,GREEN,.008)
        disc(r,1.58+i*.145,1.49,.845,.035,.035,AMBER if i==2 else METAL,8)
    wire(r,[(1.73,1.4,.70),(1.66,1.08,.55),(1.52,1.03,-.40)],.045,RUBBER,7)


MODELS = {"gol_zero": (chamber,30000), "gol_door_torn": (door,7000), "gol_cradle": (cradle,14000)}


def validate(root,name,budget):
    bpy.context.view_layer.update()
    meshes = [o for o in root.children if o.type == "MESH"]
    points = []
    for obj in meshes:
        obj.data.calc_loop_triangles()
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            points.append((p.x,p.z,-p.y))
    bounds = [[round(fn(p[i] for p in points),5) for fn in (min,max)] for i in range(3)]
    triangles = sum(len(o.data.loop_triangles) for o in meshes)
    assert triangles <= budget, (name,triangles,budget)
    assert abs(bounds[1][0]) < .0001, bounds
    if name == "gol_zero":
        assert bounds[1][1] <= 12.0001, bounds
        assert max(hypot(x,z) for x,y,z in points if y>.46) <= 6.6001
        assert not any(hypot(x,z)>5.3001 and .46<y<2.3 for x,y,z in points)
        assert not any(.48<y<4.5 and abs(atan2(x,z))<.62 for x,y,z in points)
        floor = [o for o in meshes if o.name.startswith(("cokol","poklad","pierscien_swietlny","odplyw","kratka"))]
        assert all((o.matrix_world @ v.co).z <= .4801 for o in floor for v in o.data.vertices)
    used = sorted({m.name for o in meshes for m in o.data.materials})
    known = (REPO/"src/render/urbanMaterials.ts").read_text(encoding="utf-8")
    assert all("'"+m[4:]+"'" in known or m in (GREEN,WARM,WHITE) for m in used), used
    return dict(model=name,bounds=bounds,dimensions=[round(b-a,5) for a,b in bounds],
                triangles=triangles,budget=budget,materials=used)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only",choices=MODELS,nargs="+")
    parser.add_argument("--no-preview",action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    PREVIEWS.mkdir(parents=True,exist_ok=True)
    report_path = PREVIEWS/"report.json"
    report = json.loads(report_path.read_text(encoding="utf-8")) if args.only and report_path.exists() else {}
    for name in args.only or MODELS:
        ba.reset_scene()
        palette()
        root = ba._port_root(name)
        build,budget = MODELS[name]
        build(root)
        if name == "gol_door_torn":
            fit_dimensions(root,(4.6,.9,3.4))
        elif name == "gol_cradle":
            fit_dimensions(root,(4.2,5.2,2.2))
        stats = validate(root,name,budget)
        ba._port_merge(root,{})
        ba.export_glb(root,str(REPO/"public/assets/models/city"/(name+".glb")),animations=False)
        print(json.dumps(stats),flush=True)
        report[name] = stats
        report_path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        if not args.no_preview:
            def view(vector):
                return (-ba._city_point(vector)).to_track_quat("-Z","Y")
            views = (("front",(0,.12,1)),("three_quarter",(.75,.38,1)),("side",(1,.17,0)))
            if name == "gol_door_torn":
                views = (("front",(0,.35,1)),("three_quarter",(.6,1.1,1)),("side",(1,.25,0)))
            for label,direction in views:
                for obj in list(bpy.data.objects):
                    if obj.type in ("CAMERA","LIGHT"):
                        bpy.data.objects.remove(obj,do_unlink=True)
                root.rotation_mode = "QUATERNION"
                root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
                studio(root,PREVIEWS/(name+"_"+label+".png"))


if __name__ == "__main__":
    main()
