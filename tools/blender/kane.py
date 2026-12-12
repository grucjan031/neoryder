"""KANE — strój, choreografia i podglądy na szkielecie UAL."""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector


EXTRA_UAL = ("Sprint_Loop", "Spell_Simple_Enter", "Spell_Simple_Idle_Loop",
             "Spell_Simple_Shoot", "Spell_Simple_Exit", "Roll", "Jump_Start",
             "Jump_Loop", "Jump_Land", "Punch_Cross", "Push_Loop", "Death01")
DARK, RED, GLOW, BONE = "mat_enemy_dark", "mat_enemy", "mat_enemy_glow", "mat_helix_shell"
HEAD, CHEST, HIPS = "DEF-head", "DEF-spine.003", "DEF-hips"
TAU = math.tau


def _loft(rows, wrap=True, caps=True):
    """Successive cross sections, also used for open, overlapping lengths of cloth."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in row] for row in rows]
    for lower, upper in zip(rings, rings[1:]):
        for i in range(len(lower) if wrap else len(lower) - 1):
            j = (i + 1) % len(lower)
            bm.faces.new((lower[i], lower[j], upper[j], upper[i]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _oval(sections, count=20):
    return _loft([[(rx * math.sin(TAU*i/count), y - ry * math.cos(TAU*i/count), z)
                   for i in range(count)] for z, rx, ry, y in sections])


def _stroke(points, radius, sides=6):
    """A continuous raised wire following a polyline (seals, welts and clasps)."""
    points = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(points):
        tangent = (points[min(i+1, len(points)-1)] - points[max(i-1, 0)]).normalized()
        cross = tangent.cross(Vector((0, 1, 0)))
        if cross.length < .01:
            cross = tangent.cross(Vector((1, 0, 0)))
        cross.normalize()
        other = tangent.cross(cross)
        rings.append([p + radius * (math.cos(TAU*j/sides)*cross + math.sin(TAU*j/sides)*other)
                      for j in range(sides)])
    return _loft(rings)


def _cloth(api, rig):
    # Four curved, pleated gores. Narrow openings widen towards the front and back hems.
    # The dress and its woven borders share geometry, so the marks follow every fold.
    seg = 18
    levels = (0, .09, .27, .48, .68, .84, .89, .904, .94, .958, 1)
    for side, sign in (("L", 1), ("R", -1)):
        for back in (False, True):
            verts, faces, ink, weights = [], [], [], []
            for row, t in enumerate(levels):
                for j in range(seg+1):
                    u = j/seg
                    angle = -.07 + .16*t + (1.78 - .16*t)*u
                    if back:
                        angle = math.pi - angle
                    fold = (.009 + .027*t) * math.cos(TAU*(u*2.7 + .13*t + .15*back))
                    radius = .202 + .21*t + fold
                    depth = .165 + (.09 + .085*back)*t + fold
                    tooth = (.028*(j%3 == 1) + .017*(j%4 == 2) + .056*math.cos(3*angle))
                    z = 1.035 - (.69 + .075*back + tooth*t**5)*t
                    verts.append((sign*radius*math.sin(angle), .02-depth*math.cos(angle), z))
                    thigh = min(.91, max(0,t-.11)*3.1)
                    # The leading edge drapes over the bent knee when kneeling.
                    shin = max(0, (t-.48)/.52)*(.69 if back else .20+.27*u)
                    foot = 0 if back else max(0,(t-.67)/.33)*(.43-.16*u)
                    weights.append((1-thigh, thigh-shin-foot, shin, foot))
                    if row and j:
                        k = len(verts)-1
                        face = (k-seg-2, k-seg-1, k, k-1)
                        faces.append(face[::-1] if (sign == 1) != back else face)
                        ink.append(row in (7, 9) or (j == 2 and row > 1))
            me = bpy.data.meshes.new("coat_gore")
            me.from_pydata(verts, [], faces)
            ob = bpy.data.objects.new("coat_" + ("train_" if back else "skirt_") + side, me)
            bpy.context.scene.collection.objects.link(ob)
            ob.parent = rig
            for name in (DARK, RED):
                me.materials.append(api.material(name))
            for poly, border in zip(me.polygons, ink):
                poly.material_index = int(border)
                poly.use_smooth = True
            groups = [ob.vertex_groups.new(name=n) for n in
                      (HIPS,"DEF-thigh."+side,"DEF-shin."+side,"DEF-foot."+side)]
            for i, values in enumerate(weights):
                for group, value in zip(groups, values):
                    if value > 0:
                        group.add([i], value, "REPLACE")
            skin = ob.modifiers.new("coat_skin", "ARMATURE")
            skin.object = rig


def _head(api, piece):
    # The opening is a pointed arch in the XZ plane; return the lip into the shadow.
    outline = [(0,.325),(.058,.271),(.123,.237),(.157,.173),(.165,.084),
               (.154,-.031),(.182,-.104),(.132,-.089),(.067,-.057),(0,-.077)]
    outline += [(-x,z) for x,z in reversed(outline[1:-1])]
    def ring(sx, sz, depth, crown=0):
        return [(sx*x, depth - .069*max(0,z)/.325 + .022*(abs(x)/.165)**2, .095 + (z-.095)*sz + crown)
                for x,z in outline]
    hood = _loft([ring(.82,.83,-.102), ring(.94,.94,-.174), ring(1,1,-.169),
                  ring(1.09,1.04,-.075,.006),ring(1.07,.95,.051),ring(.85,.76,.14),
                  ring(.39,.39,.189), ring(.07,.08,.20)], caps=False)
    hood = piece("hood", HEAD, hood, DARK)
    for face in hood.data.polygons:
        face.use_smooth = True
    piece("hood_binding", HEAD, _loft([ring(.974,.97,-.178),ring(.99,.984,-.177)], caps=False), RED)
    # Shallow bone face with a projecting brow, tapered cheeks and a chiselled chin.
    mask = piece("votive_mask", HEAD, _oval([
        (.001,.025,.038,-.100),(.029,.063,.056,-.095),(.092,.096,.073,-.077),
        (.142,.112,.082,-.071),(.174,.112,.079,-.067),(.226,.088,.071,-.056),
        (.253,.048,.045,-.045)]), BONE)
    for face in mask.data.polygons:
        face.use_smooth = True
    eye = [(-.102,-.115,.159),(-.076,-.139,.152),(-.034,-.154,.141),(0,-.158,.137),
           (.034,-.154,.141),(.076,-.139,.152),(.102,-.115,.159)]
    piece("eye_recess", HEAD, _stroke(eye,.012), DARK)
    piece("visor", HEAD, _stroke([(x,y-.009,z+.001) for x,y,z in eye],.0048), GLOW)
    for s in (-1,1):
        piece("mask_etch", HEAD, _stroke([(s*.084,-.127,.126),(s*.070,-.139,.103),
                                          (s*.034,-.146,.074),(s*.014,-.146,.042)],.0026), DARK)
        piece("hood_pleat", HEAD, _stroke([(s*.130,-.140,-.087),(s*.167,-.055,-.059),
              (s*.151,.034,-.025),(s*.132,.099,.022),(s*.099,.146,.069)],.008), DARK)


def _regalia(api, piece, plate):
    collar = [(-.12,.154,.118,.004),(-.02,.191,.157,.01),(.102,.244,.168,.02),
              (.149,.216,.145,.024),(.183,.117,.099,.019)]
    piece("surcoat", CHEST, _oval(collar), DARK)
    piece("gorget", CHEST, _oval([(.112,.238,.157,.018),(.143,.215,.146,.019),
                                  (.187,.142,.118,.018),(.214,.121,.113,.018)]), DARK)
    for s in (-1,1):
        path = [(s*.132,-.070,.186),(s*.128,-.113,.143),(s*.111,-.145,.100),
                (s*.076,-.149,.045),(s*.045,-.15,.011)]
        piece("collar_piping", CHEST, _stroke(path,.008), RED)
    # Broken lozenge crossed by a long descending needle. Repeated on the reliquary.
    rune = [(-.043,0,.011),(0,-.003,.064),(.043,0,.011),(.009,-.003,-.035),
            (.009,-.003,.02)]
    seal = api.bm_merge(_stroke(rune,.0055), _stroke([(-.009,0,.026),(-.009,0,-.064)],.005))
    piece("chest_core", CHEST, seal, GLOW, (0,-.160,.016))
    piece("girdle", HIPS, _oval([(.048,.205,.176,-.041),(.063,.222,.193,-.041),
                                  (.126,.214,.187,-.041),(.143,.197,.167,-.041)]), DARK)
    piece("girdle_welt", HIPS, _oval([(.114,.218,.193,-.041),(.124,.217,.193,-.041)]), RED)
    plate("clasp", HIPS, (.082,.022,.052),(0,-.237,.093),mat=BONE,bevel=.009)
    for j in range(3):
        x = -.064-j*.028
        length = (.092,.143,.098)[j]
        piece("amulet_cord", HIPS, _stroke([(x,-.228,.091),(x-.009,-.259,.091-length)],.0035), RED)
        piece("votive_tablet", HIPS, api.bm_ico(1,scale=(.013,.009,.027)), BONE,
              (x-.009,-.259,.089-length))
    book = piece("reliquary", HIPS, api.bm_box(.121,.048,.157,bevel=.009), DARK,
                 (.146,-.231,.009),(-16,-9,25))
    local = api._enemy_local
    local("folio_edges",api.bm_box(.108,.029,.141,bevel=.004),BONE,book,(0,-.015,0))
    local("folio_cover",api.bm_box(.125,.013,.162,bevel=.005),RED,book,(0,-.037,0))
    local("folio_seal",_stroke([(-.023,0,0),(0,0,.034),(.023,0,0),(0,0,-.034),(-.023,0,0)],.004),
          BONE,book,(0,-.047,0))
    for i in range(2):
        scroll = piece("scroll_case", HIPS, api.bm_prism(.175,.021,.022,sides=12,top_at_origin=False),
                       BONE,(-.205-i*.028,-.123+i*.046,-.018),(-12,16,0))
        for z in (-.08,-.013,.08):
            local("scroll_ferrule",api.bm_prism(.015,.025,.025,sides=12,top_at_origin=False),
                  RED,scroll,(0,0,z))
    # Cantilevered shoulder mantle: graduated lames overlap as the arm swings.
    for i,(width,drop) in enumerate(((.168,-.052),(.154,-.007),(.135,.035))):
        piece("mantle_lame", "DEF-upper_arm.L", _oval([
            (drop-.061,width,.141,.005),(drop-.042,width*1.04,.15,.005),
            (drop+.027,width*.90,.127,.005),(drop+.070,width*.49,.083,.005)]),
            DARK,(.074-i*.016,0,0),(0,18,0))
        piece("mantle_braid", "DEF-upper_arm.L", _oval([
            (drop-.059,width*1.008,.144,.005),(drop-.05,width*1.04,.151,.005)]),
            RED,(.074-i*.016,0,0),(0,18,0))
    for s,side in ((1,"L"),(-1,"R")):
        fore = "DEF-forearm."+side
        cen = (s*.15,0,0)
        piece("vambrace_"+side, fore, api.bm_prism(.18,.059,.074,sides=12,axis="X",top_at_origin=False),
              DARK,cen,(0,0,0 if s==1 else 180))
        for j in range(3):
            radius = .071-j*.004
            piece("wrist_sigil", fore, api.bm_prism(.009,radius,radius,sides=12,axis="X",
                  top_at_origin=False), GLOW,(s*(.116+j*.038),0,0),(0,7*s,0))


def _hilt(api, piece):
    # The grip crosses the curled fingers. The emitter points toward the index knuckle.
    hilt = piece("kane_hilt", "DEF-hand.R", api.bm_prism(.203,.023,.024,12,top_at_origin=False),
                 DARK,(-.115,.004,-.043),(90,0,0))
    local = api._enemy_local
    for z, length, lower, upper, mat in (
            (-.106,.020,.030,.025,RED),(.094,.022,.031,.040,RED),
            (.118,.036,.041,.032,DARK),(.139,.010,.030,.027,GLOW)):
        local("hilt_fitting",api.bm_prism(length,upper,lower,16,top_at_origin=False),mat,hilt,(0,0,z))
    for j in range(6):
        local("grip_rib",api.bm_prism(.006,.026,.026,12,top_at_origin=False),
              RED,hilt,(0,0,-.081+j*.029),(6,0,0))
    for s in (-1,1):
        local("emitter_cheek",_stroke([(s*.021,0,.068),(s*.047,0,.099),
              (s*.045,0,.129),(s*.034,0,.154)],.006,5),DARK,hilt)
    socket = api.empty("blade_socket",size=.035)
    socket.parent = hilt
    socket.location.z = .145  # Blender local +Z exports as socket local +Y in glTF.


def _vestments(api, piece):
    # Quilted undercoat bridges the fitted cuirass and the split skirt.
    waist = "DEF-spine.001"
    piece("quilted_wrap",waist,_oval([(-.047,.168,.135,-.016),(.022,.174,.142,-.013),
          (.101,.17,.134,-.008),(.19,.178,.135,.002)]),DARK)
    for z in (.029,.082,.135):
        band = _oval([(z-.021,.174,.146,-.015),(z-.012,.182,.151,-.015),
                      (z+.013,.178,.147,-.014),(z+.026,.169,.138,-.012)])
        piece("wrap_fold",waist,band,DARK,rot=(0,-8,0))
    # A bias-cut inner placket hangs free between the coat fronts.
    sections = [(.089,.070,.0,-.224),(.036,.077,-.004,-.227),(-.081,.072,-.015,-.228),
                (-.24,.063,-.017,-.221),(-.38,.053,-.006,-.209),(-.447,.014,.026,-.197)]
    rows = [[(x+c*w,y+.011*c*c,z+c*.014) for c in (-1,-.7,0,.7,1)] for z,w,x,y in sections]
    piece("inner_stole",HIPS,_loft(rows,False,False),DARK)
    for s in (-1,1):
        piece("stole_piping",HIPS,_stroke([(x+s*w*.72,y+.004,z+s*.010)
              for z,w,x,y in sections],.003),RED)
    for z in (-.22,-.27,-.32):
        piece("stole_brocade",HIPS,_stroke([(-.047,-.223,z+.017),(-.008,-.227,z-.017),
                                            (.028,-.221,z+.017)],.003),RED)
    # Pleated half-cape anchored along a diagonal across the back.
    cape = []
    for t in (0,.16,.45,.72,1):
        row = []
        for i in range(13):
            u = i/12
            x = -.12 + .405*u + t*(.07+.034*u)
            y = .098 + .064*math.sin(math.pi*u) + t*(.063+.019*math.cos(TAU*2.7*u))
            z = .179 - .044*(1-u)**2 - t*(.29+.17*u+.020*math.sin(TAU*1.7*u))
            row.append((x,y,z))
        cape.append(row)
    piece("shoulder_cape",CHEST,_loft(cape,False,False),DARK)
    piece("cape_braid",CHEST,_stroke(cape[-1],.005),RED)
    for i in (3,7,10):
        piece("cape_pleat",CHEST,_stroke([row[i] for row in cape],.006),DARK)
    # The left mantle carries a small ivory chapter badge on its outer face.
    badge = piece("chapter_badge","DEF-upper_arm.L",api.bm_prism(.018,.052,.059,8,top_at_origin=False),
                  RED,(.077,.005,.109),(0,18,0))
    api._enemy_local("chapter_inlay",_stroke([(-.024,0,.01),(0,0,.043),(.024,0,.01),
                    (0,0,-.026),(-.024,0,.01)],.004),BONE,badge,(0,-.001,.014),(90,0,0))
    for s,side in ((1,"L"),(-1,"R")):
        shin = "DEF-shin."+side
        piece("gaiter_"+side,shin,_oval([(-.427,.057,.061,.034),(-.367,.064,.071,.025),
              (-.244,.076,.084,.013),(-.165,.079,.081,.013),(-.15,.068,.071,.012)]),DARK)
        piece("boot_cuff",shin,_oval([(-.196,.081,.085,.014),(-.18,.084,.086,.013),
                                      (-.166,.081,.085,.013)]),RED)
        foot = "DEF-foot."+side
        piece("sabot_"+side,foot,_oval([(-.092,.069,.132,-.068),(-.072,.075,.144,-.071),
              (-.047,.070,.137,-.069),(-.011,.058,.082,-.036)],16),DARK)
        for j in range(2):
            piece("instep_lame",foot,_oval([(-.057,.07,.040,0),(-.047,.072,.044,0),
                      (-.023,.053,.026,.008)],12),DARK,(0,-.092+j*.05,.004+j*.013))


def dress(api, plate, piece, at):
    # Each asset is built in a fresh scene. These four material slots keep the game palette.
    for name,color,rough,metal in (
            (DARK,(.046,.026,.032,1),.70,.14), (RED,(.32,.031,.024,1),.44,.55),
            (BONE,(.74,.62,.44,1),.41,.18), (GLOW,(1,.009,.003,1),.32,.12)):
        mat = api.material(name)
        shader = mat.node_tree.nodes["Principled BSDF"]
        shader.inputs["Base Color"].default_value = mat.diffuse_color = color
        shader.inputs["Roughness"].default_value = rough
        shader.inputs["Metallic"].default_value = metal
        if name == GLOW:
            shader.inputs["Emission Color"].default_value = color
    _head(api, piece)
    _cloth(api, bpy.data.objects["Rig"])
    _regalia(api, piece, plate)
    _vestments(api, piece)
    _hilt(api, piece)


# Wrists are offsets from the shoulders in rig space. Blade directions use the same
# space; keeping them independent of the elbow lets the wrist lead each cut.
# Each beat defines right wrist, blade, left wrist, torso (pitch/twist), pelvis drop.
READY = ((-.11,-.23,-.27),(.04,-.23,1),(.12,-.17,-.30),(4,-9),.048)
LOAD_R = ((-.25,.07,.07),(-.70,.30,.68),(.07,-.24,-.16),(-5,-36),.104)
CROSS = ((.28,-.38,-.16),(.93,-.33,-.43),(.16,.05,-.28),(15,24),.146)
REACH_L = ((.36,-.24,-.23),(.93,.22,-.28),(.18,.09,-.25),(13,36),.131)
SWEEP = ((-.28,-.38,-.08),(-.90,-.43,.04),(.09,-.29,-.20),(12,-23),.114)
RECOIL = ((-.40,-.11,-.055),(-.96,.28,.14),(.09,-.25,-.16),(5,-32),.077)
HIGH = ((-.04,-.09,.39),(.12,.81,.82),(.10,-.22,.07),(-9,-12),.048)
FALL = ((.035,-.48,-.17),(.10,-.82,-.63),(.15,.06,-.24),(22,11),.175)
LOW = ((.07,-.36,-.31),(.13,-.32,-.96),(.18,.08,-.29),(26,16),.187)
DASH_BACK = ((-.27,.21,-.24),(-.24,.96,.08),(.10,-.37,-.10),(27,-29),.215)
DASH_HIT = ((.20,-.44,-.13),(.91,-.41,.03),(.14,.16,-.25),(34,21),.208)
GUARD = ((.14,-.34,-.16),(.03,-.05,1),(-.04,-.30,-.25),(6,-12),.084)
CUP = ((-.22,.13,-.27),(-.36,.51,.84),(-.08,-.19,-.03),(-7,19),.084)
CAST = ((-.25,.19,-.20),(-.24,.78,.62),(.12,-.52,.09),(13,-24),.139)
CAST_END = ((-.24,.10,-.26),(-.34,.66,.72),(.18,-.45,.02),(17,-27),.144)
UP = ((-.25,-.09,.26),(-.42,.12,.90),(.25,-.10,.29),(-6,0),-.037)
POINT = ((-.07,-.49,.045),(.10,-.99,.06),(.09,.03,-.4),(3,-15),.041)
KNEEL = ((-.12,-.25,-.31),(-.13,-.34,.93),(.11,-.23,-.36),(24,-6),.430)
OPEN = ((-.46,-.04,.12),(-.5,.20,.84),(.47,-.08,.14),(-10,1),.012)

# Hit frames relative to the first sample: combo 12/54, 27/54, 44/54;
# dash 13/21; cast release 17/30. The following beats carry the momentum.
def _clips():
    def offset(pose, wrist=(0,0,0), blade=(0,0,0), left=(0,0,0), lift=0):
        return (Vector(pose[0])+Vector(wrist),Vector(pose[1])+Vector(blade),
                Vector(pose[2])+Vector(left),pose[3],pose[4]-lift)
    return {
        "Combo": [(0,READY),(7,LOAD_R),(12,CROSS),(16,REACH_L),(21,REACH_L),(27,SWEEP),
                  (30,RECOIL),(38,HIGH),(40,HIGH),(44,FALL),(47,LOW),(54,READY)],
        "Dash": [(0,READY),(5,DASH_BACK),(9,offset(DASH_BACK,lift=-.025)),(13,DASH_HIT),
                 (16,REACH_L),(21,READY)],
        "Guard": [(0,GUARD),(5,offset(GUARD,(-.07,0,.03),(-.34,.035,0))),
                  (9,GUARD),(14,offset(GUARD,(.08,-.02,.04),(.38,-.06,0))),
                  (18,GUARD),(23,offset(GUARD,(-.03,-.055,.065),(-.12,-.25,0))),(30,GUARD)],
        "Cast": [(0,READY),(8,CUP),(13,offset(CUP,left=(-.05,.05,-.05))),(17,CAST),
                 (20,CAST_END),(24,offset(CAST_END,left=(.02,.04,-.035))),(30,READY)],
        "Channel": [(0,UP),(9,offset(UP,(.018,0,.036),left=(0,-.015,.01),lift=.019)),
                    (18,offset(UP,(-.012,0,.020),left=(.016,0,.041),lift=.033)),
                    (26,offset(UP,(0,-.012,.03),left=(.022,0,.008),lift=.024)),
                    (36,offset(UP,(-.014,0,-.016),left=(0,-.015,.02),lift=.008)),(45,UP)],
        "Taunt": [(0,READY),(8,offset(READY,(.035,.10,.08))),(17,POINT),
                  (33,offset(POINT,(.01,-.015,0),(.03,0,-.06))),(39,POINT),(48,READY)],
        "Vanish": [(0,READY),(11,offset(READY,lift=-.12)),(23,KNEEL),
                   (31,offset(KNEEL,left=(.02,0,-.02))),(40,CUP),(53,OPEN),
                   (60,offset(OPEN,(0,0,-.04),left=(0,0,-.028)))],
    }


def _turn(angles):
    return Euler(tuple(map(math.radians,angles))).to_quaternion()


class _Pose:
    """Analytic two-link posing in armature space, written as ordinary UAL joint keys."""
    def __init__(self, rig, frame, previous):
        self.rig, self.frame, self.previous = rig, frame, previous
        self.matrices = {}

    def inherited(self, bone):
        if bone.parent is None:
            return bone.matrix_local.copy()
        return self.matrix(bone.parent.name) @ bone.parent.matrix_local.inverted() @ bone.matrix_local

    def matrix(self, name):
        if name not in self.matrices:
            self.matrices[name] = self.inherited(self.rig.data.bones[name])
        return self.matrices[name]

    def set(self, name, rotation, shift=None):
        p = self.rig.pose.bones[name]
        inherited = self.inherited(p.bone)
        q = inherited.to_quaternion().inverted() @ rotation
        if name in self.previous:
            q.make_compatible(self.previous[name])
        self.previous[name] = q.copy()
        p.rotation_mode = "QUATERNION"
        p.rotation_quaternion = q
        p.keyframe_insert(data_path="rotation_quaternion", frame=self.frame, group=name)
        pos = inherited.translation
        if shift is not None:
            pos += Vector(shift)
            p.location = inherited.to_3x3().inverted() @ Vector(shift)
            p.keyframe_insert(data_path="location",frame=self.frame,group=name)
        self.matrices[name] = Matrix.LocRotScale(pos,rotation,None)

    def deform(self, name, rotation, shift=None):
        self.set(name,rotation @ self.rig.data.bones[name].matrix_local.to_quaternion(),shift)

    def aim(self, name, child, direction):
        inherited = self.inherited(self.rig.data.bones[name])
        offset = (self.rig.data.bones[name].matrix_local.inverted()
                  @ self.rig.data.bones[child].head_local)
        axis = inherited.to_3x3() @ offset
        self.set(name,axis.rotation_difference(direction) @ inherited.to_quaternion())

    def limb(self, upper, lower, end, target, pole):
        start = self.matrix(upper).translation
        a,b,c = (self.rig.data.bones[n].head_local for n in (upper,lower,end))
        l1,l2 = (b-a).length,(c-b).length
        delta = Vector(target)-start
        axis = delta.normalized()
        distance = min(l1+l2-.001,max(.01,delta.length))
        forward = (l1*l1-l2*l2+distance*distance)/(2*distance)
        normal = (Vector(pole)-axis*axis.dot(Vector(pole))).normalized()
        elbow = axis*forward + normal*math.sqrt(max(0,l1*l1-forward*forward))
        self.aim(upper,lower,elbow)
        self.aim(lower,end,axis*distance-elbow)


def _key_pose(rig, clip, frame, beat, previous):
    right,blade,left,(pitch,twist),drop = beat
    pose = _Pose(rig,frame,previous)
    duration = {"Taunt":48,"Channel":45}.get(clip,1)
    phase = TAU*frame/duration
    sway = math.sin(phase) if clip == "Channel" else 0
    tilt = -13*math.sin(phase/2)**2 if clip == "Taunt" else 0
    pose.deform(HIPS,_turn((pitch*.20,sway*2,twist*.32)),(sway*.013,0,-drop))
    for n,f in (("DEF-spine.001",.43),("DEF-spine.002",.71),(CHEST,1)):
        pose.deform(n,_turn((pitch*f,0,twist*f)))
    pose.deform(HEAD,_turn((pitch*.25+4,tilt+sway*2,twist*.16)))
    for side,s in (("R",-1),("L",1)):
        toe_pitch = max(0,drop-.10)*85 if s<0 else 0
        ankle = Vector((s*.159, .104 if s<0 else -.067,.104 + .246*math.sin(math.radians(toe_pitch))))
        if clip == "Vanish" and s<0:
            ankle.y += max(0,drop-.06)*.88
        if clip == "Dash":
            ankle.y += -s*max(0,drop-.05)*.95
        if clip == "Channel":
            ankle += Vector((s*sway*.021,.022*s*sway,-drop + .018*s*sway))
        thigh,shin,foot = (f"DEF-{n}.{side}" for n in ("thigh","shin","foot"))
        pose.limb(thigh,shin,foot,ankle,(s*.12,-1,.04))
        pose.deform(foot,_turn((toe_pitch,0,s*7)))
        arm,fore,hand = (f"DEF-{n}.{side}" for n in ("upper_arm","forearm","hand"))
        wrist = pose.matrix(arm).translation + Vector(right if s<0 else left)
        pose.limb(arm,fore,hand,wrist,(s*.7,.40,-.88))
        fore_axis = (pose.matrix(hand).translation-pose.matrix(fore).translation).normalized()
        if s<0:
            # Local -Y is the emitter axis in the rest pose. Preserve forearm roll
            # by pointing the palm's long axis down the forearm projected across it.
            y = -Vector(blade).normalized()
            x = -(fore_axis-y*y.dot(fore_axis)).normalized()
            rot = Matrix((x,y,x.cross(y))).transposed().to_quaternion()
        else:
            spread = min(1,max(0,(-left[1]-.2)/.3)) if clip == "Cast" else 0
            if clip in ("Channel","Vanish"):
                spread = min(1,max(0,(left[2]+.2)*3))
            rot = Vector((1,0,0)).rotation_difference(fore_axis)
            if spread:
                # Palm faces the target; fingers open upwards at release.
                palm = _turn((97,-62,-27))
                rot = rot.slerp(palm,spread)
            for digit,fan in (("index",-10),("middle",-2),("ring",6),("pinky",15)):
                for phalanx in (1,2,3):
                    name = f"DEF-f_{digit}.0{phalanx}.L"
                    bend = (6 if phalanx == 1 else 22)*(1-spread)
                    inherited = pose.inherited(rig.data.bones[name]).to_quaternion()
                    rest = rig.data.bones[name].matrix_local.to_quaternion()
                    local = rest.inverted() @ _turn((0,bend,fan*spread if phalanx==1 else 0)) @ rest
                    pose.set(name,inherited @ local)
        pose.deform(hand,rot)


def animate(rig):
    # Carry the closed UAL grip onto only the finger joints; all body poses are authored here.
    scene = bpy.context.scene
    for action in bpy.data.actions:
        # A glTF endpoint of 2.1 s can import as 62.999996 frames. The exporter
        # truncates fractional frame ranges when baking the retained source clips.
        start,end = action.frame_range
        action.use_frame_range = True
        action.frame_start,action.frame_end = round(start),round(end)
    rig.animation_data.action = bpy.data.actions["Sword_Idle"]
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
    scene.frame_set(0)
    grip = {b.name:b.rotation_quaternion.copy() for b in rig.pose.bones
            if b.name.endswith(".R") and b.name.startswith(("DEF-f_","DEF-thumb"))}
    for clip, beats in _clips().items():
        action = bpy.data.actions.new("Kane_"+clip)
        action.use_fake_user = True
        action.use_cyclic = clip in ("Guard","Channel")
        rig.animation_data.action = action
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix.Identity(4)
        for name,q in grip.items():
            p = rig.pose.bones[name]
            p.rotation_quaternion = q
            p.keyframe_insert(data_path="rotation_quaternion",frame=0,group=name)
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


def render_previews(api, root, directory):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 600, 760
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("portrait_studio")
    scene.world.use_nodes = True
    world = scene.world.node_tree.nodes["Background"]
    world.inputs[0].default_value = (.31,.34,.40,1)
    world.inputs[1].default_value = .27
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.013))
    floor = bpy.context.object
    mat = bpy.data.materials.new("studio_floor")
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.032,.039,.051,1)
    floor.data.materials.append(mat)
    for pos,power,size,color in (((-3,-4,5),480,2.8,(1,.89,.76)),
                                 ((3,-1,3),190,2.4,(.75,.82,1)),
                                 ((.5,2.1,3.8),420,1.8,(1,.77,.62))):
        light = bpy.data.lights.new("softbox","AREA")
        light.energy,light.shape,light.size,light.color = power,"DISK",size,color
        ob = bpy.data.objects.new("softbox",light)
        scene.collection.objects.link(ob)
        ob.location = pos
        ob.rotation_euler = (Vector((0,0,1.1))-ob.location).to_track_quat("-Z","Y").to_euler()
    rig = next(ob for ob in root.children_recursive if ob.type == "ARMATURE")
    for suffix,action,frame,direction in (
            ("","Kane_Taunt",0,(.04,-1,.115)),("_side","Kane_Taunt",0,(1,0,.09)),
            ("_combo","Kane_Combo",38,(-.47,-1,.11)),("_cast","Kane_Cast",17,(-.79,-1,.13))):
        api._pose(rig,action,frame)
        graph = bpy.context.evaluated_depsgraph_get()
        points = []
        for ob in root.children_recursive:
            if ob.type == "MESH":
                ev = ob.evaluated_get(graph)
                points.extend(ev.matrix_world @ v.co for v in ev.data.vertices)
        rotation = (-Vector(direction)).to_track_quat("-Z","Y")
        right,up = (rotation @ Vector(v) for v in ((1,0,0),(0,1,0)))
        xs,zs = [p.dot(right) for p in points],[p.dot(up) for p in points]
        center = right*((min(xs)+max(xs))/2) + up*((min(zs)+max(zs))/2)
        cam = api._preview_camera(scene,center,direction,6)
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = max(max(zs)-min(zs),(max(xs)-min(xs))*760/600)*1.12
        scene.render.filepath = os.path.join(directory,"enemy_kane"+suffix+".png")
        bpy.ops.render.render(write_still=True)
