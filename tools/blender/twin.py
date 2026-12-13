"""TWIN — dwie połowy jednego Rezonanta. Strój i klipy w układzie UAL."""

import math
import os

import bpy
from mathutils import Matrix, Vector

from kane import EXTRA_UAL, _loft, _oval, _stroke, _Pose, _turn


DARK, RED, GLOW, BONE = "mat_enemy_dark", "mat_enemy", "mat_enemy_glow", "mat_helix_shell"
HEAD, CHEST, HIPS = "DEF-head", "DEF-spine.003", "DEF-hips"
SIDES = (("L", 1), ("R", -1))
TAU = math.tau


def _skin(api, rig, name, bm, material, weights):
    obj = api.mesh_object(name, bm, material)
    obj.parent = rig
    for v in obj.data.vertices:
        for joint, weight in weights(v.co).items():
            if weight > 0:
                group = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
                group.add([v.index], weight, "REPLACE")
    obj.modifiers.new(name, "ARMATURE").object = rig
    return obj


def _spine(p):
    if p.z > 1.56:
        return {HEAD: 1}
    joints = ((.99, HIPS), (1.11, "DEF-spine.001"), (1.22, "DEF-spine.002"), (1.31, CHEST))
    for (a, lower), (b, upper) in zip(joints, joints[1:]):
        if p.z < b:
            t = max(0, (p.z-a)/(b-a))
            return {lower: 1-t, upper: t}
    return {CHEST: 1}


def _mask(api, piece):
    # Profile od spiczastego podbródka do ciemienia. Szew leży na krawędzi obu skorup.
    profile = [(.012,.029,.037,-.095), (.045,.070,.078,-.063), (.098,.099,.100,-.052),
               (.136,.106,.126,-.026), (.168,.107,.136,-.016), (.211,.099,.119,-.011),
               (.249,.066,.081,-.005), (.262,.029,.045,-.002)]
    for side,s in SIDES:
        rows = [[(s*rx*math.sin(math.pi*i/12), y-ry*math.cos(math.pi*i/12), z)
                 for i in range(13)] for z,rx,ry,y in profile]
        mask = piece("half_mask_"+side, HEAD, _loft(rows,False,False), DARK if s>0 else BONE)
        for face in mask.data.polygons:
            face.use_smooth = True

    slit = [(.016,-.155,.121),(.050,-.144,.136),(.082,-.116,.153),(.099,-.078,.164)]
    socket = api.bm_ico(1,(-.052,-.140,.137),2,(.041,.019,.042))
    lens = api.bm_ico(1,(-.053,-.159,.137),2,(.021,.009,.021))
    piece("orbital",HEAD,api.bm_merge(socket,_stroke(slit,.013)),DARK)
    piece("visor",HEAD,api.bm_merge(lens,_stroke([(x,y-.009,z) for x,y,z in slit],.006)),GLOW)
    piece("brow",HEAD,_loft([[(.012,-.158,.133),(.051,-.149,.148),(.104,-.098,.177)],
                             [(.021,-.156,.146),(.064,-.139,.166),(.112,-.071,.185)],
                             [(.055,-.113,.195),(.075,-.094,.208),(.095,-.047,.212)]],False,False),DARK)
    for s in (-1,1):
        piece("cheek",HEAD,_stroke([(s*.096,-.094,.117),(s*.083,-.113,.085),
              (s*.043,-.114,.035),(s*.017,-.136,.012)],.007,5),RED if s>0 else DARK)
        piece("temple",HEAD,api.bm_prism(.024,.043,.043,10,"X",False),DARK,(s*.096,.013,.112))
        piece("temple_inset",HEAD,api.bm_prism(.005,.024,.024,10,"X",False),RED,(s*.111,.013,.112))
    for i in range(3):
        x = -.022-.016*i
        piece("mask_vent", HEAD, _stroke([(x,-.154+.005*i,.082+i*.004),
              (x+.007,-.143+.004*i,.038+i*.009)],.004,4),DARK)
    # Dwa rzędy kolców rozchodzą się ku skroniom.
    for s in (-1,1):
        for i in range(4):
            x,y,z = s*(.026+i*.019), -.052+i*.038, .24-i*.012
            tip = (x+s*(.032+.016*i),y+.114+i*.015,z+.096-i*.017)
            fin = _loft([[(x+s*u,y+v,z+w) for u,v,w in
                          ((-.02,-.04,-.026),(.024,-.023,-.038),(.018,.048,-.032),(-.019,.039,-.021))],
                         [(tip[0]+u,tip[1]+v,tip[2]) for u,v in
                          ((-.002,-.004),(.002,-.004),(.002,.004),(-.002,.004))]])
            piece("crest",HEAD,fin,DARK if s>0 else (RED if i==0 else BONE))
    return [(0,y-ry-.004,z) for z,rx,ry,y in profile]


def _torso(api, rig, piece, forehead):
    # Wspólny kontur. Po jednej stronie skośne zwoje płótna, po drugiej sztywne łuski.
    levels = [(1.014,.159,.133,.003),(1.065,.153,.143,-.006),(1.13,.142,.135,-.010),
              (1.19,.151,.136,-.009),(1.255,.181,.144,-.002),(1.325,.201,.162,.006),
              (1.41,.215,.169,.012),(1.47,.179,.139,.022)]
    slopes = (0,.018,.036,.012,-.018,.002,.042,.016)
    for side,s in SIDES:
        layers = []
        for i,(lo,hi) in enumerate(zip(levels,levels[1:])):
            rows = []
            for t,lip in ((0,-.004),(.09,.009),(.25,.008),(1,.001)):
                z,rx,ry,y = (a*(1-t)+b*t for a,b in zip(lo,hi))
                row = []
                for j in range(13):
                    a = j*math.pi/12
                    rise = (.046*min(1,i+t) if s>0 else
                            slopes[i]*(1-t)+slopes[i+1]*t)*math.sin(a)
                    row.append((s*(.004+(rx+lip)*math.sin(a)), y-(ry+lip)*math.cos(a), z+rise))
                rows.append(row)
            layers.append(_loft(rows,False,False))
        _skin(api,rig,"ribcage_"+side,api.bm_merge(*layers),DARK if s>0 else BONE,_spine)

    piece("core_mount",CHEST,api.bm_ico(1,subdiv=2,scale=(.112,.032,.069)),DARK,(0,-.169,.043))
    rings = []
    for s in (-1,1):
        # Łuki przechodzą na przemian nad i pod drugim pierścieniem.
        rings.append(_stroke([(s*.031+.046*math.cos(t),-.204+s*.008*math.sin(t),
                               .043+.046*math.sin(t)) for t in (TAU*i/24 for i in range(25))],.006,5))
    piece("chest_core",CHEST,api.bm_merge(*rings),GLOW)
    head = rig.data.bones[HEAD].head_local
    paths = [[head+Vector(p) for p in forehead]]
    for s in (-1,1):
        path = []
        for i,(z,rx,ry,y) in enumerate(levels):
            path.extend([(0,y+s*(ry+.012),z), ((-1)**i*.007,y+s*(ry+.012),z+.018)])
        paths.append(path)
    _skin(api,rig,"split_seam",api.bm_merge(*(_stroke(p,.007,5) for p in paths)),GLOW,_spine)
    piece("sash",HIPS,_oval([(.027,.182,.145,-.046),(.047,.190,.163,-.046),
          (.108,.185,.164,-.046),(.118,.172,.152,-.046)],16),DARK)
    piece("belt_fold",HIPS,_oval([(.05,.192,.167,-.046),(.074,.19,.168,-.046)],16),RED,rot=(0,6,0))
    for s in (-1,1):
        piece("buckle",HIPS,api.bm_box(.033,.023,.067,bevel=.005),BONE,(s*.023,-.222,.063),(0,s*12,0))


def _cloth(api,rig,piece):
    for i in range(3):
        z = .128+i*.031
        piece("scarf_fold",CHEST,_oval([(z,.159-.014*i,.139,.014),
              (z+.021,.172-.014*i,.151,.014),(z+.060,.141-.011*i,.125,.028)],16),
              RED,rot=(0,(-1)**i*10,0))
    for side,s in SIDES:
        rows = []
        for t in (0,.23,.55,.88,1):
            row = []
            for j in range(13):
                u = j/12
                fold = math.sin(15*u+t)*(.009+.024*t)
                x = s*(.015+.212*u + t*(.04+.199*u))
                y = .126-.104*u*u + t*(.168+.083*u)+fold
                tooth = (.085*(j%3==1)+.038*(j%4==0)+.07*u)*t**5
                row.append((x,y,.203-.072*u-t*(.29-.14*u)-tooth))
            rows.append(row)
        piece("torn_mantle_"+side,CHEST,_loft(rows,False,False),RED)

        # Końce szarf zostają w tyle za udami i reagują na zgięcie kolan.
        def drape(p):
            t = max(0,min(1,(1.02-p.z)/.68))
            shin = max(0,t-.55)*.76
            return {HIPS:1-.74*t, "DEF-thigh."+side:.74*t-shin, "DEF-shin."+side:shin}

        rows = []
        for t in (0,.12,.28,.48,.68,.8,.83,.88,.91,1):
            row = []
            for j in range(7):
                u = j/3-1
                x = .155+.194*t+.04*math.sin(5*t)+(.053-.015*t)*u
                y = -.052+.49*t+.05*math.sin(6*t+s)+.012*math.cos(5*u+6*t)
                z = 1.01-(.65+s*.041)*t + (.032*u-.038*(j%3==0))*t**6
                row.append((s*x,y,z))
            rows.append(row)
        tail = _skin(api,rig,"streamer_"+side,_loft(rows,False,False),DARK if s>0 else BONE,drape)
        tail.data.materials.append(api.material(RED))
        for p in tail.data.polygons:
            p.material_index = int(p.index//6 in (5,7) or p.index%6 == 1)
            p.use_smooth = True


def _limbs(api,piece):
    # Każdy przekrój opisuje koniec kolejnej płytki lub zwoju.
    for side,s in SIDES:
        mat = DARK if s>0 else BONE
        for limb,profile in (
                ("upper_arm",[(.012,.094),(.082,.092),(.135,.083),(.196,.075),(.241,.068)]),
                ("forearm",[(.024,.071),(.084,.079),(.142,.069),(.186,.062),(.23,.054),(.264,.051)]),
                ("thigh",[(.067,.096),(.136,.102),(.195,.096),(.251,.085),(.309,.077),(.36,.069)]),
                ("shin",[(.041,.079),(.106,.081),(.168,.083),(.232,.078),(.281,.066),(.333,.059),(.389,.055)])):
            bone = "DEF-"+limb+"."+side
            arm = "arm" in limb
            bands = []
            for i,((a,r),(b,q)) in enumerate(zip(profile,profile[1:])):
                rows = []
                for distance,radius in ((a,r-.006),(a+.009,r+.005),(b,q)):
                    row = []
                    for j in range(10):
                        angle = TAU*j/10
                        x = radius*math.sin(angle)
                        y = -radius*math.cos(angle)
                        bias = .21*x*math.cos(14*distance) if s<0 else -.26*abs(x)
                        d = distance+bias
                        if arm:
                            row.append((s*d,y,x-.007))
                        else:
                            cy = .15*d if limb=="shin" else -.011
                            row.append((x,cy+y*1.14,-d))
                    rows.append(row)
                bands.append(_loft(rows,caps=False))
            piece(limb+"_wrap_"+side,bone,api.bm_merge(*bands),mat)

        foot = "DEF-foot."+side
        piece("boot_"+side,foot,_oval([(-.105,.067,.153,-.086),(-.079,.071,.159,-.085),
              (-.042,.066,.148,-.08),(.016,.054,.072,-.013),(.069,.055,.064,.005)],12),DARK)
        piece("ankle_band",foot,_oval([(.015,.06,.076,-.008),(.043,.061,.071,-.004)],10),RED)
        piece("sole",foot,_oval([(-.105,.068,.157,-.086),(-.088,.074,.163,-.085)],12),RED)
        for i in range(2):
            piece("instep",foot,_oval([(-.069,.068,.044,0),(-.047,.072,.045,0),
                  (-.019,.051,.035,.01)],10),DARK,(0,-.153+i*.05,.004+i*.016))
        piece("knee", "DEF-shin."+side,api.bm_ico(1,subdiv=1,scale=(.078,.054,.096)),
              DARK,(0,-.066,-.004))
        piece("knee_mark","DEF-shin."+side,_stroke([(-.039,-.104,.020),(0,-.12,-.009),
              (.039,-.104,.020)],.005,4),RED)
        piece("cuff","DEF-forearm."+side,api.bm_prism(.032,.059,.059,10,"X",False),RED,(s*.237,0,-.007))

    piece("shoulder_wrap","DEF-upper_arm.R",_oval([(-.077,.091,.092,.0),(-.047,.1,.103,0),
          (.039,.098,.101,.0),(.081,.068,.078,.0)],12),BONE,(-.023,0,.005),(0,-58,0))
    piece("greave","DEF-shin.L",_loft([[(x*w,y+d,z) for x,y in
          ((0,-.024),(.052,0),(.042,.026),(-.042,.026),(-.052,0))]
          for w,d,z in ((.22,-.023,-.35),(.77,-.064,-.259),(1,-.086,-.113),
                        (.87,-.085,-.054))]),DARK)
    for i in range(2):
        piece("greave_stripe","DEF-shin.L",_stroke([(-.034,-.094+i*.005,-.107-i*.039),
              (0,-.111+i*.005,-.137-i*.039),(.04,-.091+i*.005,-.103-i*.039)],.006,4),RED)
    for i in range(3):
        x,r = .144-.063*i,.096+.012*i
        piece("shoulder_scale","DEF-upper_arm.L",_oval([(-.063,r*.92,r,.0),(-.047,r,r*1.04,0),
              (.052,.86*r,.89*r,.0),(.072,.68*r,.76*r,.0)],10),DARK,(x,0,.026),(0,56,0))
        piece("shoulder_stripe","DEF-upper_arm.L",_oval([(.035,.90*r,.93*r,0),
              (.048,.88*r,.91*r,0)],10),RED,(x,0,.026),(0,56,0))
    piece("bracer","DEF-forearm.L",api.bm_prism(.137,.069,.089,10,"X",False),DARK,(.135,0,-.007))
    for i in range(3):
        piece("bracer_light","DEF-forearm.L",api.bm_prism(.009,.089-i*.005,.089-i*.005,10,"X",False),
              GLOW,(.099+i*.034,0,-.008),(0,-12,0))


def _hilts(api,piece):
    for side,s in SIDES:
        suffix = side.lower()
        grip = _oval([(-.128,.026,.026,0),(-.11,.032,.032,0),(-.081,.023,.023,0),
                      (.07,.023,.023,0),(.091,.046,.046,0),(.115,.043,.043,0),
                      (.138,.031,.031,0)],10)
        hilt = piece("twin_hilt_"+suffix,"DEF-hand."+side,grip,DARK,(s*.114,.004,-.043),(90,0,0))
        for z,r,h,mat in ((-.105,.033,.011,RED),(.08,.041,.013,RED),
                          (.115,.044,.009,GLOW),(.14,.031,.015,GLOW)):
            api._enemy_local("fitting",api.bm_prism(h,r,r,10,top_at_origin=False),mat,hilt,(0,0,z))
        for d in (-1,1):
            api._enemy_local("prong",_stroke([(d*.021,0,.049),(d*.053,0,.09),
                             (d*.046,0,.152)],.009,4),DARK,hilt)
        socket = api.empty("blade_socket_"+suffix,size=.025)
        socket.parent = hilt
        socket.location.z = .148  # Lokalna +Z Blendera staje się +Y w glTF.


def dress(api, rig, piece):
    for name,color,rough,metal in (
            (DARK,(.026,.032,.048,1),.43,.47), (RED,(.31,.016,.018,1),.65,.18),
            (BONE,(.79,.681,.48,1),.77,.04), (GLOW,(1,.002,.001,1),.29,.1)):
        mat = api.material(name)
        shader = mat.node_tree.nodes["Principled BSDF"]
        shader.inputs["Base Color"].default_value = mat.diffuse_color = color
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal
        if name == GLOW:
            shader.inputs["Emission Color"].default_value = color
    forehead = _mask(api,piece)
    _torso(api,rig,piece,forehead)
    _cloth(api,rig,piece)
    _limbs(api,piece)
    _hilts(api,piece)


# Nadgarstki względem barków i osie emiterów w przestrzeni riga.
# Po nich pochylenie i skręt tułowia, obniżenie bioder oraz odchylenie głowy.
def _stance(left,right,pitch,twist,drop,look=0):
    return left,right,pitch,twist,drop,look


def _pair(arm,pitch,drop,look=0):
    x,y,z,dx,dy,dz = arm
    return _stance(arm,(-x,y-.045,z,-dx,dy,dz),pitch,0,drop,look)


READY = _stance((.093,-.31,-.302,-.84,-.40,-.44),(-.084,-.37,-.31,.86,-.38,-.37),15,-6,.145)
GUARD = _pair((.035,-.357,-.236,-.60,-.23,.84),9,.125)
CURL = _pair((-.245,-.265,-.163,.58,-.54,.70),33,.235,24)
BURST = _pair((.51,-.053,.14,.56,-.27,.83),-15,.051,-28)
WIDE = _pair((.515,-.09,.037,.66,-.48,.57),-6,.085,-14)
OPEN = _pair((.454,-.11,.021,.67,-.39,.62),-3,.093,-6)
L_LOAD = (.229,.044,.252,.96,.20,.27)
R_LOAD = (-.229,.044,.252,-.96,.20,.27)
L_LOW = (.32,.082,-.21,.85,.39,-.45)
R_LOW = (-.32,.082,-.21,-.85,.39,-.45)
L_CROSS = (-.288,-.389,-.186,-.88,-.41,-.39)
R_CROSS = (.288,-.389,-.186,.88,-.41,-.39)
HIGH = _pair((.26,-.048,.305,.46,.42,.90),-7,.065)
STRIKE = _pair((.073,-.492,-.095,-.71,-.54,-.54),21,.158)
FOLLOW = _pair((-.251,-.31,-.286,-.8,-.25,-.61),24,.188)


def _fall(kneel):
    # Gęste próbki tylko w trakcie zejścia na kolana.
    for f in range(9,19):
        t = (f-9)/9
        t = t*t*(3-2*t)
        arm = tuple(x*(1-t)+y*t for x,y in zip((.16,-.19,-.32,.52,-.42,-.71),kneel[0]))
        yield f,_pair(arm,19+10*t,.181+.27*t,13+7*t)


def _clips():
    spin = [(0,READY),(3,_stance((.226,-.306,-.16,.43,-.89,-.21),R_LOW,23,-26,.181))]
    for f in range(6,26,2):
        wave = math.sin(TAU*(f-6)/10)
        spin.append((f,_stance((.51,-.068,.146*wave,.9,-.38,.29*wave),
                               (-.51,.06,-.146*wave,-.9,.38,-.29*wave),16,8,.132+.032*wave)))
    spin.extend([(26,_stance(L_LOW,(-.29,-.13,-.148,-.8,-.52,.11),17,33,.169)),(30,READY)])
    point = (.10,-.394,.028,.91,-.14,.36)
    invite = _stance(point,(-.138,-.20,-.395,-.33,-.43,-.89),4,-26,.065)
    wind = _stance((-.112,-.35,-.18,.18,-.21,.98),(-.34,.154,.034,-.86,.39,.1),6,-44,.141)
    release = _stance(L_LOW,(.06,-.532,.052,.96,-.27,.02),14,25,.141)
    catch = _stance(L_LOW,(-.24,-.39,.018,-.93,-.42,.03),6,4,.09)
    kneel = _pair((.09,-.264,-.372,.63,-.52,-.65),29,.451,20)
    wind_left = (.34,-.014,-.187,.89,-.36,-.38)
    return {
        "Idle": [(0,READY),(12,_pair((.095,-.305,-.295,-.87,-.37,-.36),12,.126)),
                 (24,_stance((.069,-.332,-.309,-.84,-.41,-.4),READY[1],15,4,.144)),
                 (36,_pair((.096,-.304,-.318,-.8,-.42,-.49),18,.16)),(48,READY)],
        # Akcenty L, R, L, obie na klatkach 9, 18, 27, 40 z 48.
        "Combo": [(0,READY),(5,_stance(L_LOAD,R_LOW,4,32,.106)),
                  (9,_stance((-.08,-.51,-.049,-.68,-.68,-.32),R_LOW,13,-13,.137)),
                  (12,_stance(L_CROSS,R_LOAD,17,-32,.154)),
                  (15,_stance(L_CROSS,R_LOAD,8,-39,.115)),
                  (18,_stance(L_LOW,(.01,-.53,.031,.78,-.56,-.27),14,16,.129)),
                  (21,_stance(wind_left,R_CROSS,16,36,.144)),
                  (23,_stance(wind_left,R_CROSS,18,42,.177)),
                  (27,_stance((-.025,-.53,-.093,-.75,-.62,.37),R_LOW,11,-13,.12)),
                  (30,_stance((-.298,-.308,.143,-.85,-.16,.52),R_LOW,4,-33,.095)),
                  (35,HIGH),(37,_pair((.31,-.08,.32,.82,.16,.66),-4,.077)),
                  (40,STRIKE),(43,FOLLOW),(48,READY)],
        "Spin": spin,
        "Throw": [(0,READY),(5,wind),(8,_stance(wind[0],(-.414,.102,.107,-.92,.1,0),3,-51,.113)),
                  (11,_stance((.06,-.234,-.265,.82,-.44,.34),(-.252,-.442,.05,-.28,-.96,.04),10,1,.118)),
                  (13,release),(16,_stance(L_LOW,(.314,-.308,-.06,.9,.29,0),17,43,.16)),
                  (20,_stance(L_LOW,(.02,-.407,-.008,.03,-.96,0),12,16,.107)),
                  (23,catch),(27,READY)],
        "Guard": [(0,GUARD),(4,_pair((.058,-.32,-.204,-.71,-.13,.77),6,.107)),
                  (9,GUARD),(13,_pair((.047,-.397,-.19,-.57,-.28,.86),12,.148)),
                  (18,GUARD),(24,_pair((.022,-.335,-.244,-.68,-.24,.74),11,.131)),(30,GUARD)],
        "Split": [(0,READY),(7,GUARD),(12,CURL),(14,_pair((-.26,-.245,-.159,.52,-.65,.60),38,.25,28)),
                  (18,WIDE),(20,BURST),(25,WIDE),(30,OPEN)],
        "Merge": [(0,OPEN),(5,BURST),(9,GUARD),(12,CURL),(15,_pair((-.226,-.24,-.185,.49,-.65,.68),35,.25,23)),
                  (20,GUARD),(24,READY)],
        "Dash": [(0,READY),(5,_pair((.256,.206,-.162,.82,.48,.19),28,.217)),
                 (9,_pair((.39,.12,.099,.89,.16,.46),31,.241)),
                 (13,_pair((.063,-.504,-.108,-.75,-.51,-.51),36,.224)),(16,FOLLOW),(21,READY)],
        "Taunt": [(0,READY),(8,_stance(L_LOW,invite[1],10,-12,.119)),(14,invite),
                  (21,_stance((.05,-.369,.074,.94,-.11,.31),invite[1],3,-27,.057)),
                  (26,invite),(33,_stance((.06,-.369,.081,.94,-.11,.31),invite[1],3,-25,.052)),
                  (38,invite),(48,READY)],
        "Vanish": [(0,READY),*_fall(kneel),
                   (22,_pair((.076,-.26,-.34,.68,-.47,-.6),37,.454,28)),(29,kneel),
                   (39,_pair((.38,-.2,-.18,.89,-.42,-.23),9,.451,5)),
                   (52,_pair((.49,.044,.115,.81,-.19,.67),-24,.454,-36)),
                   (60,_pair((.46,.096,.065,.88,-.11,.49),-29,.455,-40))],
    }


def _key_pose(rig,clip,frame,beat,previous):
    pose = _Pose(rig,frame,previous)
    left,right,pitch,twist,drop,look = beat
    # Obrót w biodrach. Korzeń UAL pozostaje nieruchomy.
    angle = 720*min(1,max(0,(frame-4)/22)) if clip=="Spin" else 0
    turn = _turn((0,0,angle))
    sway = math.sin(TAU*frame/48) if clip=="Idle" else 0
    tilt = -18*math.sin(math.pi*frame/48)**2 if clip=="Taunt" else 0
    hip = rig.data.bones[HIPS].head_local
    shift = turn @ hip - hip + Vector((sway*.029,0,-drop))
    pose.deform(HIPS,turn @ _turn((pitch*.2,0,twist*.32)),shift)
    for n,f in (("DEF-spine.001",.43),("DEF-spine.002",.71),(CHEST,1)):
        pose.deform(n,turn @ _turn((pitch*f,0,twist*f)))
    pose.deform(HEAD,turn @ _turn((pitch*.26+look+2,tilt+sway*2,twist*.18)))
    for side,s in SIDES:
        ankle = Vector((s*.246,.182 if s<0 else -.14,.105))
        foot_pitch = 0
        if clip=="Vanish":
            k = max(0,min(1,(frame-9)/9))
            ankle = ankle.lerp(Vector((s*.151,.473,.112)),k)
            foot_pitch = 144*k
            # Podczas przetoczenia stopy to czubek buta wyznacza wysokość kostki.
            a = math.radians(foot_pitch)
            ankle.z = max(ankle.z, .248*math.sin(a)+.104*math.cos(a),
                          .235*math.sin(a)+.042*math.cos(a))
        elif clip=="Dash":
            ankle.y -= s*max(0,drop-.145)*1.96
        elif clip=="Spin":
            k = min(1,frame/6,(30-frame)/6)
            ankle = ankle.lerp(Vector((.221 if s>0 else -.03,.27 if s>0 else 0,
                                        .105+(.21 if s>0 else 0))),k)
        thigh,shin,foot = (f"DEF-{n}.{side}" for n in ("thigh","shin","foot"))
        pose.limb(thigh,shin,foot,turn @ ankle,turn @ Vector((s*.26,-1,.04)))
        pose.deform(foot,turn @ _turn((foot_pitch,0,s*13)))

        arm,fore,hand = (f"DEF-{n}.{side}" for n in ("upper_arm","forearm","hand"))
        target = left if s>0 else right
        wrist = pose.matrix(arm).translation + turn @ Vector(target[:3])
        pose.limb(arm,fore,hand,wrist,turn @ Vector((s*.73,.44,-.87)))
        forearm = (pose.matrix(hand).translation-pose.matrix(fore).translation).normalized()
        y = turn @ -Vector(target[3:]).normalized()
        x = s*(forearm-y*y.dot(forearm)).normalized()
        pose.deform(hand,Matrix((x,y,x.cross(y))).transposed().to_quaternion())


def _grip(rig):
    mirror = Matrix.Diagonal((-1,1,1))
    grip = {}
    for p in rig.pose.bones:
        if p.name.endswith(".R") and p.name.startswith(("DEF-f_","DEF-thumb")):
            left = p.name[:-1]+"L"
            grip[p.name] = p.rotation_quaternion.copy()
            basis = (rig.data.bones[left].matrix_local.to_3x3().inverted()
                     @ mirror @ p.bone.matrix_local.to_3x3())
            grip[left] = (basis @ grip[p.name].to_matrix() @ basis.inverted()).to_quaternion()
    return grip


def animate(rig):
    scene = bpy.context.scene
    for action in bpy.data.actions:
        start,end = action.frame_range
        action.use_frame_range = True
        action.frame_start,action.frame_end = round(start),round(end)
    rig.animation_data.action = bpy.data.actions["Sword_Idle"]
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
    scene.frame_set(0)
    grip = _grip(rig)
    for clip,beats in _clips().items():
        action = bpy.data.actions.new("Twin_"+clip)
        action.use_fake_user = True
        action.use_cyclic = clip in ("Idle","Guard")
        rig.animation_data.action = action
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)
        for name,q in grip.items():
            keys = [(0,1)]
            if clip=="Taunt" and name.endswith(".L") and name.startswith(("DEF-f_index","DEF-f_middle")):
                keys += [(12,.1),(20,.92),(26,.1),(32,.92),(38,.1),(45,1)]
            if clip=="Throw" and name.endswith(".R") and name.startswith("DEF-f_"):
                keys += [(12,1),(14,.08),(21,.12),(23,1)]
            p = rig.pose.bones[name]
            for f,amount in keys:
                p.rotation_quaternion = q.slerp(_turn((0,0,0)),1-amount)
                p.keyframe_insert(data_path="rotation_quaternion",frame=f,group=name)
        previous = {}
        for frame,beat in beats:
            _key_pose(rig,clip,frame,beat,previous)
        bag = action.layers[0].strips[0].channelbag(action.slots[0])
        for curve in bag.fcurves:
            for key in curve.keyframe_points:
                key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"
    rig.animation_data.action = bpy.data.actions["Idle_Loop"]
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
    scene.frame_set(0)


def render_previews(api,root,directory):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("studio")
    scene.world.use_nodes = True
    world = scene.world.node_tree.nodes["Background"]
    world.inputs[0].default_value = (.31,.35,.45,1)
    world.inputs[1].default_value = .32
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0,0,-.004))
    floor = bpy.context.object
    mat = bpy.data.materials.new("studio_floor")
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.027,.034,.052,1)
    floor.data.materials.append(mat)
    for pos,power,size,color in (((-3,-4,5),430,2.7,(1,.90,.79)),
                                 ((3,-1,3),260,2.3,(.72,.80,1)),
                                 ((.5,2.1,3.8),460,1.8,(1,.68,.54))):
        light = bpy.data.lights.new("softbox","AREA")
        light.energy,light.shape,light.size,light.color = power,"DISK",size,color
        ob = bpy.data.objects.new("softbox",light)
        scene.collection.objects.link(ob)
        ob.location = pos
        ob.rotation_euler = (Vector((0,0,1.1))-ob.location).to_track_quat("-Z","Y").to_euler()
    rig = next(ob for ob in root.children_recursive if ob.type=="ARMATURE")
    # Tylko wizualizacja osi gniazd po eksporcie. W grze klingi dostarcza renderer.
    blades = []
    for side in ("l","r"):
        socket = bpy.data.objects["blade_socket_"+side]
        blades.append(api._enemy_local("preview",_oval([(0,.017,.017,0),(.47,.013,.013,0),
                      (.51,.002,.002,0)],10),GLOW,socket))
    for suffix,action,frame,direction in (
            ("","Idle",0,(.015,-1,.075)),("_side","Idle",0,(1,0,.09)),
            ("_combo","Combo",40,(-.42,-1,.23)),("_spin","Spin",14,(-.72,-1,.39)),
            ("_split","Split",19,(-.2,-1,.17))):
        api._pose(rig,"Twin_"+action,frame)
        graph = bpy.context.evaluated_depsgraph_get()
        points = []
        for ob in [*root.children_recursive,*blades]:
            if ob.type=="MESH":
                ev = ob.evaluated_get(graph)
                points.extend(ev.matrix_world @ v.co for v in ev.data.vertices)
        rotation = (-Vector(direction)).to_track_quat("-Z","Y")
        right,up = (rotation @ Vector(v) for v in ((1,0,0),(0,1,0)))
        xs,zs = [p.dot(right) for p in points],[p.dot(up) for p in points]
        center = right*((min(xs)+max(xs))/2) + up*((min(zs)+max(zs))/2)
        cam = api._preview_camera(scene,center,direction,6)
        cam.data.type = "ORTHO"
        w,h = (960,720) if action in ("Spin","Split") else (660,780)
        scene.render.resolution_x,scene.render.resolution_y = w,h
        cam.data.ortho_scale = max((max(zs)-min(zs))/h,(max(xs)-min(xs))/w)*max(w,h)*1.12
        scene.render.filepath = os.path.join(directory,"enemy_twin"+suffix+".png")
        bpy.ops.render.render(write_still=True)
    for blade in blades:
        bpy.data.objects.remove(blade,do_unlink=True)
