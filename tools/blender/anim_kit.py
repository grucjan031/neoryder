"""Zestaw do układania ruchów na szkielecie UAL.

Ruch opisują punkty w czasie (beats): każdy ustawia tylko te kanały, które mają się zmienić.
Kanały są wygładzane osobno (PCHIP: bez przestrzeleń, zerowa prędkość w skrajnych pozach),
a gotowa poza jest liczona w każdej klatce. Dzięki temu stopa z tą samą pozycją w dwóch
punktach stoi w miejscu co do milimetra, zamiast pływać między kluczami obrotów.

Układ: przód wroga to -Y, góra +Z, jego prawa ręka jest po stronie -X. Kąty w stopniach:
pochylenie + w przód, przechył + w lewo, skręt + w lewo.
"""
import math

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

HIPS, CHEST, NECK, HEAD = "DEF-hips", "DEF-spine.003", "DEF-neck", "DEF-head"
SPINE = (("DEF-spine.001", 0.3), ("DEF-spine.002", 0.65), (CHEST, 1.0))
SIDES = (("R", -1), ("L", 1))
ANKLE_Z = 0.104
WRIST_LIMIT = 62
# Gniazdo magazynka względem prawego nadgarstka w osiach broni i środek magazynka w lewej dłoni (dłoń: x wnętrze, y palce, z kciuk).
MAG_WELL = (0.0016, -0.1949, -0.0061)
MAG_IN_HAND, MAG_HALF_M = (0.033, 0.071, 0.040), 0.085
HAND_TURN_LIMIT = 40  # stopni na klatkę względem przedramienia
KNEE_Z = 0.075
GRIP_M = 0.075  # środek pięści za nadgarstkiem, w osi kości dłoni
# Kierunek broni w dłoni w pozie spoczynkowej (prawa ręka): w poprzek pięści, czubek lekko ku palcom.
WEAPON_AXIS = (-0.21, -0.977, 0.03)

# Wyprzedzenie kanałów w sekundach: biodra zaczynają, ręka i broń dochodzą za nimi.
LEAD = {"hip": 0.035, "hipr": 0.035, "chest": 0.012, "head": 0.02,
        "hr": 0.0, "wr": -0.012, "hl": -0.02, "wl": -0.03}


def _frame(y, along, s):
    x = s * (along - y * y.dot(along)).normalized()
    return Matrix((x, y, x.cross(y))).transposed()


def fix_mount(rig, mount):
    """Obraca uchwyt broni tak, żeby jej oś (-Y uchwytu) zgadzała się z WEAPON_AXIS. Zwraca obrót w układzie riga."""
    was, rig.data.pose_position = rig.data.pose_position, "REST"
    bpy.context.view_layer.update()
    base = rig.matrix_world.to_quaternion()
    world = mount.matrix_world.copy()
    old = base.inverted() @ (world.to_quaternion() @ Vector((0, -1, 0)))
    spin = old.rotation_difference(Vector(WEAPON_AXIS).normalized())
    mount.matrix_world = Matrix.LocRotScale(world.translation, base @ spin @ base.inverted() @ world.to_quaternion(),
                                            world.to_scale())
    rig.data.pose_position = was
    bpy.context.view_layer.update()
    return spin


def turn(angles):
    return Euler(tuple(map(math.radians, angles))).to_quaternion()


def _slopes(ts, vs):
    n = len(ts)
    if n == 1:
        return [0.0]
    h = [ts[i + 1] - ts[i] for i in range(n - 1)]
    d = [(vs[i + 1] - vs[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    for i in range(1, n - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    return m


class Track:
    """Jeden kanał: wektor liczb z własnymi punktami w czasie."""

    def __init__(self, keys, loop):
        self.ts = [t for t, _ in keys]
        self.vs = [tuple(v) for _, v in keys]
        self.loop = loop
        self.span = self.ts[-1] - self.ts[0]
        if loop and len(self.ts) > 2:
            # Trzy okresy, środkowy jest używany: nachylenia na szwie wychodzą równe.
            p = self.span
            ts, vs = self.ts[:-1], self.vs[:-1]
            self.ts = [t - p for t in ts] + ts + [t + p for t in ts] + [ts[0] + 2 * p]
            self.vs = vs * 3 + [vs[0]]
        self.ms = [_slopes(self.ts, [v[k] for v in self.vs]) for k in range(len(self.vs[0]))]

    def at(self, t):
        ts = self.ts
        if self.loop and self.span:
            t %= self.span
        if t <= ts[0]:
            return self.vs[0]
        if t >= ts[-1]:
            return self.vs[-1]
        i = max(k for k in range(len(ts) - 1) if ts[k] <= t)
        h = ts[i + 1] - ts[i]
        u = (t - ts[i]) / h
        a, b = (1 + 2 * u) * (1 - u) ** 2, u * u * (3 - 2 * u)
        c, d = u * (1 - u) ** 2 * h, u * u * (u - 1) * h
        return tuple(a * self.vs[i][k] + b * self.vs[i + 1][k] + c * m[i] + d * m[i + 1]
                     for k, m in enumerate(self.ms))


def livelier(stance, beats, gain):
    """Te same punkty w czasie, odchylone od pozy wyjściowej `gain` razy mocniej (stopy bez zmian)."""
    still = {"fl", "fr", "knees", "gl", "gr", "free"}
    return [(t, {k: v if k in still or k not in stance else
                 tuple(s + (x - s) * gain for s, x in zip(stance[k], v)) for k, v in beat.items()})
            for t, beat in beats]


class Motion:
    """stance: komplet kanałów pozy wyjściowej; beats: [(sekunda, {kanał: wartość})]."""

    def __init__(self, stance, beats, loop=False, lead=None):
        self.beats = beats
        self.length = beats[-1][0]
        self.loop = loop
        self.breath = None
        self.strain = None
        self.lead = {**LEAD, **(lead or {})}
        self.tracks = {}
        for name, value in stance.items():
            keys = [(t, b[name]) for t, b in beats if name in b]
            if not keys or keys[0][0] > 0:
                keys.insert(0, (0.0, value))
            if loop and keys[-1][0] < self.length:
                keys.append((self.length, keys[0][1]))
            self.tracks[name] = Track(keys, loop)

    def straining(self, start, end, gain=1.0):
        """Trzymany zamach nie zamiera: tułów dokręca się, biodra siadają, a mięśnie drżą coraz mocniej aż do uwolnienia."""
        self.strain = (start, end, gain)
        return self

    def tense(self, t, out):
        start, end, gain = self.strain
        u = (t - start) / (end - start)
        if not 0 < u < 1:
            return
        # Narasta do 80% trzymania, potem oddaje energię w cios.
        hold = gain * (math.sin(math.pi / 2 * u / 0.8) if u < 0.8 else math.cos(math.pi / 2 * (u - 0.8) / 0.2))
        shake = math.sin(2 * math.pi * 13 * (t - start)) * hold
        turn = 1.0 if out["chest"][2] > 0 else -1.0
        for name, shift in (("hip", (0.004 * shake, 0.018 * hold, -0.024 * hold)), ("hipr", (0, 0, 5 * turn * hold)),
                            ("chest", (0.5 * shake, 0, 9 * turn * hold + 0.6 * shake)), ("head", (0.4 * shake, 0, -10 * turn * hold)),
                            ("hr", (0.003 * shake, 0.012 * hold, 0.018 * hold)), ("sh", (4 * hold, 5 * hold, 0))):
            if name in out:
                out[name] = tuple(v + d for v, d in zip(out[name], shift))

    def breathing(self, period=2.1, gain=1.0):
        """Ciągły oddech i przenoszenie ciężaru pod kluczami pętli, żeby żadna poza nie zamierała."""
        self.breath = (max(1, round(self.length / period)), max(1, round(self.length / (2.3 * period))), gain)
        return self

    def breathe(self, t, out):
        breaths, sways, gain = self.breath
        turn_of = 2 * math.pi * t / self.length
        # W chwili zero wszystko jest zerem, więc wejście z innych klipów zostaje bez skoku.
        b, s = math.sin(breaths * turn_of) * gain, math.sin(sways * turn_of) * gain
        late = (math.cos(breaths * turn_of) - 1) * 0.5 * gain
        for name, shift in (("hip", (0.014 * s, 0.006 * late, 0.012 * late)), ("hipr", (0.6 * b, 1.4 * s, 1.2 * s)),
                            ("chest", (-2.8 * b, -1.6 * s, 1.8 * s)), ("head", (1.6 * late, 0.8 * s, -2.4 * s)),
                            ("sh", (2.4 * b, 1.2 * b, 2.4 * b))):
            if name in out:
                out[name] = tuple(v + d for v, d in zip(out[name], shift))

    def pose(self, t):
        out = {}
        for name, track in self.tracks.items():
            lead = self.lead.get(name, 0.0)
            # Na końcach klipu przesunięcie zanika, żeby początek i koniec były dokładnie pozą wyjściową.
            fade = 1.0 if self.loop else min(1.0, t / 0.08, (self.length - t) / 0.08)
            out[name] = track.at(t + lead * max(0.0, fade))
        if self.breath:
            self.breathe(t, out)
        if self.strain:
            self.tense(t, out)
        return out


class Poser:
    """Zapisuje pozę jako zwykłe klucze kości, licząc kończyny analitycznie."""

    def __init__(self, rig, grip):
        self.rig, self.grip, self.previous, self.knee, self.palm = rig, grip, {}, {}, {}

    def begin(self, frame):
        self.frame, self.done = frame, {}

    def inherited(self, bone):
        if bone.parent is None:
            return bone.matrix_local.copy()
        return self.matrix(bone.parent.name) @ bone.parent.matrix_local.inverted() @ bone.matrix_local

    def matrix(self, name):
        if name not in self.done:
            self.done[name] = self.inherited(self.rig.data.bones[name])
        return self.done[name]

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
        pos = inherited.translation.copy()
        if shift is not None:
            pos += Vector(shift)
            p.location = inherited.to_3x3().inverted() @ Vector(shift)
            p.keyframe_insert(data_path="location", frame=self.frame, group=name)
        self.done[name] = Matrix.LocRotScale(pos, rotation, None)

    def deform(self, name, rotation, shift=None):
        self.set(name, rotation @ self.rig.data.bones[name].matrix_local.to_quaternion(), shift)

    def aim(self, name, child, direction):
        inherited = self.inherited(self.rig.data.bones[name])
        offset = self.rig.data.bones[name].matrix_local.inverted() @ self.rig.data.bones[child].head_local
        axis = inherited.to_3x3() @ offset
        self.set(name, axis.rotation_difference(direction) @ inherited.to_quaternion())

    def limb(self, upper, lower, end, target, pole, floor=None):
        start = self.matrix(upper).translation
        a, b, c = (self.rig.data.bones[n].head_local for n in (upper, lower, end))
        l1, l2 = (b - a).length, (c - b).length
        delta = Vector(target) - start
        reach = delta.length
        axis = delta.normalized()
        # Miękki zasięg: kończyna nie prostuje się skokiem na ostatnim centymetrze.
        full = l1 + l2 - 0.002
        soft = full * 0.96
        if reach > soft:
            reach = soft + (full - soft) * (1 - math.exp(-(reach - soft) / (full - soft)))
        reach = max(abs(l1 - l2) + 0.02, reach)
        forward = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach)
        pole = Vector(pole)
        normal = (pole - axis * axis.dot(pole)).normalized()
        bow = math.sqrt(max(0, l1 * l1 - forward * forward))
        if floor is not None and start.z + (axis * forward + normal * bow).z < floor:
            # Kolano nad podłogą: zgięcie obraca się wokół osi nogi o najmniejszy potrzebny kąt, zawsze w tę samą stronę.
            sign = self.knee.get(upper, 0)
            for step in range(1, 91):
                for way in ((sign,) if sign else (1, -1)):
                    turned = Quaternion(axis, math.radians(2 * step * way)) @ normal
                    if start.z + (axis * forward + turned * bow).z >= floor:
                        break
                else:
                    continue
                normal, self.knee[upper] = turned, way
                break
        joint = axis * forward + normal * bow
        self.aim(upper, lower, joint)
        self.aim(lower, end, axis * reach - joint)

    def pose(self, frame, p):
        self.begin(frame)
        hip_turn, chest_turn, head_turn = turn(p["hipr"]), turn(p["chest"]), turn(p["head"])
        self.deform(HIPS, hip_turn, p["hip"])
        for name, k in SPINE:
            self.deform(name, hip_turn.slerp(chest_turn, k))
        self.deform(NECK, chest_turn.slerp(head_turn, 0.45))
        self.deform(HEAD, head_turn)

        for side, s in SIDES:
            x, y, z, pitch, yaw = p["f" + side.lower()]
            thigh, shin, foot, toe = (f"DEF-{n}.{side}" for n in ("thigh", "shin", "foot", "toe"))
            facing = turn((0, 0, yaw))
            # Podniesiona pięta: kostka idzie po łuku wokół palców, a same palce zostają na podłodze.
            a = math.radians(max(0.0, pitch))
            heel = facing @ Vector((0, -0.149 * (1 - math.cos(a)) - 0.089 * math.sin(a) * 0.2,
                                    0.149 * math.sin(a)))
            knee = hip_turn.slerp(facing, 0.6) @ Vector((s * p["knees"][0 if s > 0 else -1], -1, 0.05))
            self.limb(thigh, shin, foot, Vector((x, y, z)) + heel, knee, KNEE_Z)
            self.deform(foot, facing @ turn((pitch, 0, 0)))
            # Przy klęku na podbiciu palce leżą w linii stopy, inaczej zostają płasko na podłodze.
            bend = pitch if pitch <= 0 else pitch * max(0.0, min(1.0, (pitch - 90) / 60))
            self.deform(toe, facing @ turn((bend, 0, 0)))

        if "rp" in p:
            self.rifle(p, chest_turn, frame)
            return
        if "pr" in p:
            self.pistols(p, chest_turn, frame)
            return
        # Ręce i broń patrzą tam, gdzie zwrócona jest klatka, ale nie opadają razem z jej pochyleniem.
        heading = turn((0, 0, p["chest"][2]))
        for side, s in SIDES:
            key = side.lower()
            clavicle, arm, fore, hand = (f"DEF-{n}.{side}" for n in ("shoulder", "upper_arm", "forearm", "hand"))
            wrist, blade, pole = Vector(p["h" + key]), Vector(p["w" + key]), Vector(p["e" + key])
            if side == "L" and "two" in p:
                self.second_hand(p, chest_turn, frame)
                continue
            # Bark idzie za ręką: w górę przy zamachu, w przód przy wypadzie.
            lift = max(-6.0, min(20.0, wrist.z * 45))
            push = max(-14.0, min(18.0, (-wrist.y - 0.25) * 45))
            self.deform(clavicle, chest_turn @ turn((0, -s * lift, -s * push)))
            target = self.matrix(arm).translation + heading @ wrist
            if "x" + key in p:
                # Dłoń oparta o podłoże: punkt w świecie i waga, z jaką zastępuje położenie względem barku.
                x, y, z, w = p["x" + key]
                target = target.lerp(Vector((x, y, z)), max(0.0, min(1.0, w)))
            self.limb(arm, fore, hand, target, chest_turn @ pole)
            along = (self.matrix(hand).translation - self.matrix(fore).translation).normalized()
            y = -(heading @ blade).normalized()
            # Dłoń trzyma rękojeść w poprzek: broń może wyprostować się wzdłuż przedramienia tylko do granicy nadgarstka.
            bend = y.dot(along)
            limit = math.sin(math.radians(WRIST_LIMIT))
            if abs(bend) > limit:
                across = (y - along * bend).normalized()
                y = across * math.sqrt(1 - limit * limit) + along * math.copysign(limit, bend)
            axis = Vector((WEAPON_AXIS[0] * -s, WEAPON_AXIS[1], WEAPON_AXIS[2])).normalized()
            rest = _frame(-axis, Vector((s, 0, 0)), s)
            if "b" + key in p:
                # Otwarta dłoń: nadgarstek odgięty ku grzbietowi, palce schodzą z osi przedramienia.
                along = Quaternion(y, math.radians(-s * p["b" + key][0])) @ along
            spin = (_frame(y, along, s) @ rest.transposed()).to_quaternion()
            forearm = self.matrix(fore).to_quaternion()
            local = forearm.inverted() @ spin
            if side in self.palm:
                gap = _angle(self.palm[side], local)
                if gap > HAND_TURN_LIMIT:
                    was = self.palm[side].copy()
                    local.make_compatible(was)
                    local = was.slerp(local, HAND_TURN_LIMIT / gap)
            self.palm[side] = local
            self.deform(hand, forearm @ local)
            self.shaft = forearm @ local @ axis
            self.fingers(side, p["g" + key][0], frame)

    def fingers(self, side, amount, frame):
        for name, q in self.grip[side].items():
            bone = self.rig.pose.bones[name]
            bone.rotation_mode = "QUATERNION"
            bone.rotation_quaternion = Quaternion().slerp(q, amount)
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)

    def second_hand(self, p, chest_turn, frame):
        """Lewa dłoń na tym samym drzewcu: `two` to jej odległość od prawej wzdłuż broni (minus = ku końcowi)."""
        clavicle, arm, fore, hand = (f"DEF-{n}.L" for n in ("shoulder", "upper_arm", "forearm", "hand"))
        right, shaft = self.matrix("DEF-hand.R"), self.shaft
        center = right.translation + right.to_quaternion() @ Vector((0, GRIP_M, 0)) + shaft * p["two"][0]
        self.deform(clavicle, chest_turn @ turn((0, -p["two"][1], -p["two"][2])))
        axis = Vector((-WEAPON_AXIS[0], WEAPON_AXIS[1], WEAPON_AXIS[2])).normalized()
        rest = _frame(-axis, Vector((1, 0, 0)), 1)
        target = center
        # Nadgarstek zależy od obrotu dłoni, a obrót od przedramienia: trzy kroki schodzą poniżej milimetra.
        for _ in range(3):
            self.limb(arm, fore, hand, target, chest_turn @ Vector(p["el"]))
            self.done.pop(hand, None)
            along = (self.matrix(hand).translation - self.matrix(fore).translation).normalized()
            spin = (_frame(-shaft, along, 1) @ rest.transposed()).to_quaternion()
            target = center - (spin @ self.rig.data.bones[hand].matrix_local.to_quaternion()) @ Vector((0, GRIP_M, 0))
        self.limb(arm, fore, hand, target, chest_turn @ Vector(p["el"]))
        self.done.pop(hand, None)
        self.gap = (self.matrix(hand).translation - target).length
        self.slip = max(getattr(self, "slip", 0.0), self.gap)
        self.deform(hand, spin)
        self.fingers("L", p["gl"][0], frame)

    def rifle(self, p, chest_turn, frame):
        """Karabin prowadzi obie ręce: rp to chwyt względem środka barków, rd kierunek lufy, ro jej przechył."""
        hold = self.grip["rifle"]
        for side, s in SIDES:
            lift = p["sh"][0 if side == "R" else 1]
            self.deform(f"DEF-shoulder.{side}", chest_turn @ turn((0, -s * lift, -s * p["sh"][2])))
        yoke = (self.matrix("DEF-upper_arm.R").translation + self.matrix("DEF-upper_arm.L").translation) / 2
        hold_at, muzzle = yoke + Vector(p["rp"]), Vector(p["rd"]).normalized()
        if "floor" in p:
            # Przy upadku broń opiera się o posadzkę: floor to długość lufy przed chwytem i prześwit pod nią.
            length, clear = p["floor"]
            hold_at.z = max(hold_at.z, clear)
            lowest = max(-1.0, (clear - hold_at.z) / length)
            if muzzle.z < lowest:
                flat = Vector((muzzle.x, muzzle.y, 0))
                flat = flat.normalized() if flat.length > 0.05 else Vector((0, -1, 0))
                muzzle = flat * math.sqrt(1 - lowest * lowest) + Vector((0, 0, lowest))
        aim = Vector((0, -1, 0)).rotation_difference(muzzle)
        aim = aim @ Quaternion((0, 1, 0), math.radians(p["ro"][0]))
        right = Matrix.LocRotScale(hold_at, aim @ Quaternion(hold["right"]), None)
        rest = aim.to_matrix().to_4x4()
        left = Matrix.Translation(right.translation) @ rest @ Matrix([list(x) for x in hold["left"]])
        left.translation += aim @ Vector((0, -p["lf"][0], p["lf"][1]))
        free = max(0.0, min(1.0, p["free"][0]))
        if free > 0:
            q = left.to_quaternion().slerp(chest_turn @ turn(p["lt"]) @ left.to_quaternion(), free)
            left = Matrix.LocRotScale(left.translation.lerp(yoke + Vector(p["lp"]), free), q, None)
        if "xl" in p:
            x, y, z, w = p["xl"]
            left.translation = left.translation.lerp(Vector((x, y, z)), max(0.0, min(1.0, w)))
        held = 0.0
        if "well" in p:
            # Lewa dłoń trzyma magazynek w osi gniazda: waga i wysunięcie w dół w metrach.
            held, drop = max(0.0, min(1.0, p["well"][0])), max(0.0, p["well"][1])
            y, z = (aim @ Vector((-0.45, -0.89, 0))).normalized(), aim @ Vector((0, 0, 1))
            grip = Matrix((y.cross(z), y, z)).transposed()
            wrist = right.translation + aim @ Vector(MAG_WELL) - grip @ (Vector(MAG_IN_HAND) + Vector((0, 0, MAG_HALF_M + drop)))
            left = Matrix.LocRotScale(left.translation.lerp(wrist, held), left.to_quaternion().slerp(grip.to_quaternion(), held), None)
        for side, target, pole in (("R", right, p["er"]), ("L", left, p["el"])):
            arm, fore, hand = (f"DEF-{n}.{side}" for n in ("upper_arm", "forearm", "hand"))
            self.limb(arm, fore, hand, target.translation, chest_turn @ Vector(pole))
            self.set(hand, target.to_quaternion())
            for name, q in hold["fingers"].items():
                if name.endswith(side):
                    bone = self.rig.pose.bones[name]
                    bone.rotation_mode = "QUATERNION"
                    bone.rotation_quaternion = Quaternion().slerp(Quaternion(q), 1 - (0.5 * free * (1 - held) if side == "L" else 0))
                    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)


    def pistols(self, p, chest_turn, frame):
        """Dwa pistolety: pr/pl to nadgarstek względem barku, dr/dl kierunek lufy w świecie. Lewa ręka jest odbiciem prawej."""
        right, fingers = Quaternion(self.grip["rifle"]["right"]), self.grip["rifle"]["fingers"]
        heading = turn((0, 0, p["chest"][2]))
        for side, s in SIDES:
            key = side.lower()
            clavicle, arm, fore, hand = (f"DEF-{n}.{side}" for n in ("shoulder", "upper_arm", "forearm", "hand"))
            wrist = Vector(p["p" + key])
            lift, push = max(-6.0, min(20.0, wrist.z * 45)), max(-14.0, min(18.0, (-wrist.y - 0.25) * 45))
            self.deform(clavicle, chest_turn @ turn((0, -s * lift, -s * push)))
            self.limb(arm, fore, hand, self.matrix(arm).translation + heading @ wrist, chest_turn @ Vector(p["e" + key]))
            aim = Vector((0, -1, 0)).rotation_difference(Vector(p["d" + key]).normalized())
            self.set(hand, aim @ (right if side == "R" else mirrored(right)))
            for name, q in fingers.items():
                if name.endswith("R"):
                    bone = self.rig.pose.bones[name[:-1] + side]
                    bone.rotation_mode = "QUATERNION"
                    bone.rotation_quaternion = Quaternion(q) if side == "R" else mirrored(Quaternion(q))
                    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=bone.name)


def mirrored(q):
    return Quaternion((q.w, q.x, -q.y, -q.z))


def read_rifle(rig):
    """Chwyt karabinu z Pistol_Aim_Neutral: lufa patrzy tam w -Y, więc obrót dłoni jest wzorcem."""
    right, left = (rig.pose.bones[f"DEF-hand.{s}"].matrix.copy() for s in "RL")
    shift = Matrix.Translation(-right.translation)
    return {"right": list(right.to_quaternion()), "left": [list(x) for x in shift @ left],
            "fingers": {p.name: list(p.matrix_basis.to_quaternion()) for p in rig.pose.bones
                        if p.name.startswith(("DEF-f_", "DEF-thumb"))}}


def read_grip(rig):
    """Chwyt prawej dłoni z Sword_Idle, dla lewej odbity w lustrze."""
    mirror = Matrix.Diagonal((-1, 1, 1))
    grip = {"R": {}, "L": {}}
    for p in rig.pose.bones:
        if p.name.endswith(".R") and p.name.startswith(("DEF-f_", "DEF-thumb")):
            left = p.name[:-1] + "L"
            grip["R"][p.name] = p.matrix_basis.to_quaternion()
            basis = (rig.data.bones[left].matrix_local.to_3x3().inverted() @ mirror
                     @ p.bone.matrix_local.to_3x3())
            grip["L"][left] = (basis @ grip["R"][p.name].to_matrix() @ basis.inverted()).to_quaternion()
    return grip


def bake(rig, grip, name, motion, fps):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    action.use_cyclic = motion.loop
    rig.animation_data_create()
    rig.animation_data.action = action
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    poser = Poser(rig, grip)
    frames = round(motion.length * fps)
    for f in range(frames + 1):
        poser.pose(f, motion.pose(f / fps))
    if getattr(poser, "slip", 0) > 0.01:
        print("LEWA DLON POZA DRZEWCEM", name, round(poser.slip, 3), "m")
    for curve in action.layers[0].strips[0].channelbag(action.slots[0]).fcurves:
        for key in curve.keyframe_points:
            key.interpolation = "LINEAR"
    action.use_frame_range = True
    action.frame_start, action.frame_end = 0, frames
    return action


def _angle(a, b):
    return math.degrees(2 * math.acos(min(1.0, abs(a.dot(b)))))


def measure(rig, action, fps):
    """Wady, których nie widać na pojedynczym kadrze: przebicie podłogi, szarpnięcia, prosta ręka."""
    scene = bpy.context.scene
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    names = ["DEF-hips", "DEF-head", "DEF-hand.R", "DEF-hand.L", "DEF-forearm.R", "DEF-forearm.L",
             "DEF-shin.R", "DEF-shin.L", "DEF-foot.R", "DEF-foot.L", "DEF-toe.R", "DEF-toe.L"]
    rows, spins = [], []
    for f in range(int(action.frame_start), int(action.frame_end) + 1):
        scene.frame_set(f)
        rows.append({n: rig.pose.bones[n].matrix.translation.copy() for n in names})
        spins.append({n: rig.pose.bones[n].matrix.to_quaternion() for n in names})
    speed = {n: max((b[n] - a[n]).length for a, b in zip(rows, rows[1:])) * fps for n in names}
    spin = max((_angle(a[n], b[n]), n, i + 1)
               for i, (a, b) in enumerate(zip(spins, spins[1:])) for n in names)
    low = min(min(r["DEF-foot.R"].z, r["DEF-foot.L"].z) for r in rows)
    toe = min(min(r["DEF-toe.R"].z, r["DEF-toe.L"].z) for r in rows)
    return {"kostka_min_m": round(low, 3), "palce_min_m": round(toe, 3),
            "kolano_min_m": round(min(min(r["DEF-shin.R"].z, r["DEF-shin.L"].z) for r in rows), 3),
            "dlon_max_ms": round(speed["DEF-hand.R"], 1), "glowa_max_ms": round(speed["DEF-head"], 1),
            "lokiec_max_ms": round(max(speed["DEF-forearm.R"], speed["DEF-forearm.L"]), 1),
            "kolano_max_ms": round(max(speed["DEF-shin.R"], speed["DEF-shin.L"]), 1),
            "obrot_max_st_na_klatke": (round(spin[0], 1), spin[1], spin[2])}


# Odcinek ciała, promień: klinga nie powinna wejść głębiej. Lewa ręka pominięta, bo bywa przy rękojeści.
BODY = (("glowa", HEAD, None, 0.13), ("tulow", "DEF-spine.001", NECK, 0.14),
        ("udo_R", "DEF-thigh.R", "DEF-shin.R", 0.08), ("udo_L", "DEF-thigh.L", "DEF-shin.L", 0.08),
        ("golen_R", "DEF-shin.R", "DEF-foot.R", 0.06), ("golen_L", "DEF-shin.L", "DEF-foot.L", 0.06),
        ("podloga", None, None, 0.0))


def blade_clearance(rig, action, length):
    """Najmniejszy prześwit klingi o podanej długości: część ciała -> (metry, klatka). Ujemny = przecina."""
    scene = bpy.context.scene
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    bones, rest = rig.pose.bones, rig.data.bones["DEF-hand.R"].matrix_local.to_quaternion()
    axis, out = Vector(WEAPON_AXIS).normalized(), {}
    for f in range(int(action.frame_start), int(action.frame_end) + 1):
        scene.frame_set(f)
        hand = bones["DEF-hand.R"].matrix
        q = hand.to_quaternion()
        root = hand.translation + q @ Vector((0, GRIP_M, 0))
        line = (q @ rest.inverted()) @ axis
        points = [root + line * (0.12 + (length - 0.12) * i / 16) for i in range(17)]
        for name, a, b, radius in BODY:
            if a is None:
                gap = min(p.z for p in points)
            else:
                start = bones[a].matrix.translation
                end = bones[b].matrix.translation if b else bones[a].tail
                span = end - start
                gap = min((p - start - span * max(0.0, min(1.0, (p - start).dot(span) / span.length_squared))).length
                          for p in points) - radius
            if name not in out or gap < out[name][0]:
                out[name] = (round(gap, 3), f)
    return out
