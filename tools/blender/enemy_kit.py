"""Zestaw krawiecko-platnerski wrogow v3: czesci dopasowane do ciala zamiast lewitujacych pudelek.

Uklad: rig w pozie T, przod to -Y, gora +Z, lewa strona +X, metry sprzed skali korzenia (postac ok. 1,83 m).
Kazda metoda tworzy obiekt przypiety do kosci (`bone`) albo skore z wagami (`coat`, `cape`, `shell(skin=True)`).

    k.shell(...)   plyta odlana z powierzchni ciala: wycinek ograniczony plaszczyznami, odsuniety i pogrubiony
    k.coat(...)    poly plaszcza z faldami, skora na biodra / uda / golenie
    k.cape(...)    peleryna z plecow, skora na kregoslup / biodra
    k.hull(...)    bryla z przekrojow poprzecznych (helm, plecak, naramiennik)
    k.strap(...)   pas przylegajacy do ciala wzdluz punktow prowadzacych
    k.ring(...)    obrecz wokol tulowia lub konczyny (pasy, mankiety, kolnierze)
    k.hose / k.lathe / k.block / k.bolts   drobne wyposazenie

Na koncu `bake_surface(root)` zapisuje w wierzcholkach atrybut `_SURF` (cien szczelin, krawedzie, odcien czesci),
ktory gra czyta w materialach wroga (`src/render/enemyRim.ts`). Brak atrybutu = wyglad bez zmian.
"""

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
RED, DARK, GLOW = "mat_enemy", "mat_enemy_dark", "mat_enemy_glow"
SHELL, AMBER, GREEN = "mat_helix_shell", "mat_neon_amber", "mat_neon_green"
HEAD, NECK, CHEST, RIBS, BELLY, HIPS = (
    "DEF-head", "DEF-neck", "DEF-spine.003", "DEF-spine.002", "DEF-spine.001", "DEF-hips")
TORSO = (CHEST, RIBS, BELLY, HIPS, "DEF-shoulder.L", "DEF-shoulder.R", NECK)


def limb(side):
    """Nazwy kosci konczyn strony "L" / "R"."""
    return {n: f"DEF-{n}.{side}" for n in ("shoulder", "upper_arm", "forearm", "hand", "thigh", "shin", "foot", "toe")}


SIDES = (("L", 1), ("R", -1))


class Kit:
    def __init__(self, api, rig, source, plate=None, piece=None, at=None):
        """`source`: siatka manekina w pelnej rozdzielczosci (przed decymacja), z grupami wierzcholkow."""
        self.api, self.rig, self.source = api, rig, source
        self.plate, self.piece, self.at = plate, piece, at
        for name, rgba in ((AMBER, (1.0, 0.68, 0.1, 1)), (GREEN, (0.43, 1.0, 0.29, 1))):
            api.PALETTE.setdefault(name, (rgba, 3.0))
        self.groups = [g.name for g in source.vertex_groups]
        me = source.data
        self.points = [v.co.copy() for v in me.vertices]
        self.normals = [v.normal.copy() for v in me.vertices]
        self.owner = [self.groups[max(v.groups, key=lambda g: g.weight).group] if v.groups else HIPS
                      for v in me.vertices]
        self.tree = BVHTree.FromPolygons(self.points, [tuple(p.vertices) for p in me.polygons])
        self._limb_trees = {}
        self.floor = -rig.location.z + 1e-6  # stopy zdecymowanego ciala stoja na z = 0 korzenia

    # ------------------------------------------------------------------ narzedzia wspolne

    def bone(self, name):
        return self.rig.data.bones[name].head_local.copy()

    def _tree(self, bones):
        """Drzewo powierzchni tylko wskazanych kosci (np. samo udo, bez drugiej nogi)."""
        if not bones:
            return self.tree
        key = tuple(sorted(bones))
        if key not in self._limb_trees:
            keep = set(bones)
            polys = [tuple(p.vertices) for p in self.source.data.polygons
                     if sum(self.owner[i] in keep for i in p.vertices) * 2 > len(p.vertices)]
            self._limb_trees[key] = BVHTree.FromPolygons(self.points, polys)
        return self._limb_trees[key]

    def surface(self, point, bones=None):
        """Najblizszy punkt ciala i normalna na zewnatrz."""
        hit, normal, _, _ = self._tree(bones).find_nearest(Vector(point))
        return hit, normal

    def ray(self, axis_point, direction, bones=None, reach=.6):
        """Punkt ciala widziany z zewnatrz w kierunku osi (promien od `axis_point + direction * reach`)."""
        d = Vector(direction).normalized()
        hit, normal, _, _ = self._tree(bones).ray_cast(Vector(axis_point) + d * reach, -d, reach)
        return (hit, normal) if hit else (Vector(axis_point) + d * .08, d)

    def _object(self, name, bm, mats, smooth=None):
        me = bpy.data.meshes.new(name)
        if smooth is None:
            for f in bm.faces:
                f.smooth = False
        else:
            limit = math.radians(smooth)
            for f in bm.faces:
                f.smooth = True
            for e in bm.edges:
                e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > limit)
        bm.to_mesh(me)
        bm.free()
        obj = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(obj)
        for mat in ((mats,) if isinstance(mats, str) else mats):
            me.materials.append(self.api.material(mat))
        return obj

    def fix(self, obj, bone):
        """Przypina obiekt zbudowany w ukladzie riga do kosci."""
        return self.api._enemy_bone_child(obj, self.rig, bone, self.rig.matrix_world.copy())

    def add(self, name, bone, bm, mat, smooth=None, loc=(0, 0, 0), rot=(0, 0, 0)):
        """Dowolny bmesh: lokalne wspolrzedne -> obrot (stopnie) -> polozenie w ukladzie riga."""
        bm.transform(Matrix.Translation(Vector(loc)) @ self.api._enemy_rot(*rot))
        return self.fix(self._object(name, bm, mat, smooth), bone)

    # ------------------------------------------------------------------ plyty z ciala

    def shell(self, name, bones, bone, mat=RED, cuts=(), lift=.012, thick=.012, shape=None, trim=None,
              trim_width=.012, grooves=(), facet=9, smooth=38, skin=False, rim=True):
        """Plyta odlana z ciala.

        bones     kosci, z ktorych bierzemy powierzchnie (dominujaca waga wierzcholka)
        cuts      [(punkt, normalna)] w ukladzie riga; zostaje strona PRZECIWNA do normalnej (normalna = na zewnatrz)
        lift      odstep od ciala, thick grubosc plyty
        shape     f(punkt, normalna) -> dodatkowe wysuniecie [m] (float) albo Vector (przesuniecie)
        trim      material lamowki przy krawedziach ciec (szerokosc `trim_width`)
        grooves   [(punkt, normalna)] rowki technologiczne: wciety pasek 6 mm wzdluz plaszczyzny
        facet     prog [stopnie] splaszczania w kanciaste fasety (0 = gladko, 14+ = mocno ciosane)
        skin      True: wagi ciala (miekka czesc), False: sztywno na `bone`
        """
        mirrored = not skin and all(b.endswith(".R") for b in bones)
        if mirrored:  # prawa konczyna = odbicie lewej: identyczne fasety po obu stronach
            def flip(p):
                return Vector((-p[0], p[1], p[2]))
            bones = [b[:-1] + "L" for b in bones]
            cuts = [(flip(c), flip(n)) for c, n in cuts]
            grooves = [(flip(c), flip(n)) for c, n in grooves]
            if shape:
                right = shape

                def shape(p, n):
                    extra = right(flip(p), flip(n))
                    return flip(extra) if isinstance(extra, Vector) else extra
        keep = set(bones)
        bm = bmesh.new()
        bm.from_mesh(self.source.data)
        deform = bm.verts.layers.deform.verify()
        bm.verts.ensure_lookup_table()
        out = bm.verts.layers.float_vector.new("out")
        for v in bm.verts:
            v[out] = self.normals[v.index]
        dead = [f for f in bm.faces if sum(self.owner[v.index] in keep for v in f.verts) * 2 <= len(f.verts)]
        bmesh.ops.delete(bm, geom=dead, context="FACES")
        for f in bm.faces:
            f.material_index = 0
        for uv in list(bm.loops.layers.uv):
            bm.loops.layers.uv.remove(uv)

        def split(co, no, clear):
            geom = [*bm.verts, *bm.edges, *bm.faces]
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no, clear_outer=clear)

        cuts = [(Vector(c), Vector(n).normalized()) for c, n in cuts]
        for co, no in cuts:
            split(co, no, True)
        if trim:
            for co, no in cuts:
                split(co - no * trim_width, no, False)
        half = .003
        grooves = [(Vector(c), Vector(n).normalized()) for c, n in grooves]
        for co, no in grooves:
            split(co - no * half, no, False)
            split(co + no * half, no, False)
        if not bm.faces:
            bm.free()
            raise ValueError(f"{name}: ciecia usunely cala powierzchnie")
        for f in bm.faces:
            c = f.calc_center_median()
            if trim and any((c - co).dot(no) > -trim_width for co, no in cuts):
                f.material_index = 1
            if any(abs((c - co).dot(no)) < half for co, no in grooves):
                f.tag = True
        sunk = {v for f in bm.faces if f.tag for v in f.verts}
        bm.normal_update()
        for v in bm.verts:
            n = v[out].normalized() if v[out].length > .1 else v.normal.copy()
            v[out] = n
            push = lift + thick - (.007 if v in sunk else 0)
            extra = shape(v.co.copy(), n) if shape else 0
            v.co += n * push
            v.co += extra if isinstance(extra, Vector) else n * extra
            v.co.z = max(v.co.z, self.floor)  # podeszwa nie wchodzi pod podloge
        if facet:
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(facet), verts=bm.verts, edges=bm.edges,
                                     use_dissolve_boundaries=True, delimit={"MATERIAL"})
            border = [v for v in bm.verts if v.is_boundary and len(v.link_edges) == 2 and v.calc_edge_angle(0) < .17]
            bmesh.ops.dissolve_verts(bm, verts=border)
            # Prosta granica lamowki: bez gestych wierzcholkow po przecieciu siatki.
            seam = [e for e in bm.edges if len(e.link_faces) == 2
                    and e.link_faces[0].material_index != e.link_faces[1].material_index]
            ends = {}
            for e in seam:
                for v in e.verts:
                    ends.setdefault(v, []).append(e)
            loose = [v for v, es in ends.items() if len(es) == 2 and len(v.link_edges) == 2
                     and (es[0].other_vert(v).co - v.co).angle(v.co - es[1].other_vert(v).co, 0) < .17]
            for v in loose:
                if v.is_valid and len(v.link_edges) == 2:
                    bmesh.utils.vert_dissolve(v)
            bmesh.ops.connect_verts_concave(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], ngon_method="EAR_CLIP")
        if rim:
            edges = [e for e in bm.edges if e.is_boundary]
            made = bmesh.ops.extrude_edge_only(bm, edges=edges)["geom"]
            for v in (g for g in made if isinstance(g, bmesh.types.BMVert)):
                v.co -= v[out].normalized() * (thick + lift * .8)
                v.co.z = max(v.co.z, self.floor)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # `recalc` bywa odwrocony na otwartych powloka: normalne maja isc na zewnatrz ciala.
        if sum(f.normal.dot(sum((v[out] for v in f.verts), Vector())) for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        for f in list(bm.faces):  # pojedyncze sciany odwrocone po scaleniu faset
            if f.normal.dot(sum((v[out] for v in f.verts), Vector()).normalized()) < -.35:
                f.normal_flip()
        if mirrored:
            self.mirror(bm)
        if not skin:
            bm.verts.layers.deform.remove(deform)
        obj = self._object(name, bm, (mat, trim) if trim else mat, smooth)
        if not skin:
            return self.fix(obj, bone)
        for g in self.groups:
            obj.vertex_groups.new(name=g)
        obj.parent = self.rig
        obj.modifiers.new("skin", "ARMATURE").object = self.rig
        return obj

    # ------------------------------------------------------------------ tkaniny

    def _skin_grid(self, name, rows, weights, mats, ink, lining, smooth=60):
        """Siatka wiersze x kolumny z wagami `[{kosc: waga}]`; `ink(r, c)` wybiera material lamowki."""
        bm = bmesh.new()
        n = len(rows[0])
        layers = 2 if lining else 1
        grid = []
        for k in range(layers):
            grid.append([[bm.verts.new(p) for p in row] for row in rows])
        for k in range(layers):
            for r in range(len(rows) - 1):
                for c in range(n - 1):
                    q = (grid[k][r][c], grid[k][r][c + 1], grid[k][r + 1][c + 1], grid[k][r + 1][c])
                    f = bm.faces.new(q if k == 0 else q[::-1])
                    f.material_index = int(bool(ink and ink(r, c)))
        bm.normal_update()
        center = sum((Vector(p) for row in rows for p in row), Vector()) / (len(rows) * n)
        center.z = 0
        first = [f for f in bm.faces][: (len(rows) - 1) * (n - 1)]
        outward = sum(f.normal.dot(f.calc_center_median() * Vector((1, 1, 0)) - Vector((0, .02, 0))) for f in first)
        if outward < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.normal_update()
        if lining:
            # Podszewka 6 mm pod spodem: od srodka widac tkanine, a nie dziure.
            for r, row in enumerate(grid[1]):
                for c, v in enumerate(row):
                    v.co -= grid[0][r][c].normal * .006
        obj = self._object(name, bm, mats, smooth)
        groups = {}
        total = len(rows) * n
        for k in range(layers):
            for i, w in enumerate(w for row in weights for w in row):
                for bone, value in w.items():
                    if value > .001:
                        groups.setdefault(bone, obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone))
                        groups[bone].add([k * total + i], value, "REPLACE")
        obj.parent = self.rig
        obj.modifiers.new("skin", "ARMATURE").object = self.rig
        return obj

    def coat(self, name, side, a0, a1, top=1.03, length=.62, waist=(.165, .150), flare=(.13, .12), folds=2.5,
             depth=.02, hem=None, mat=DARK, trim=RED, trim_edges=(True, True), cols=12, rows=9, lining=True,
             center_y=.0, stiff=0.0, tatter=0.0, seed=1):
        """Pola plaszcza po jednej stronie ciala.

        side      "L" / "R" (strona +X / -X); a0..a1: kat w stopniach od przodu (0 = przod, 90 = bok, 180 = tyl)
        waist     promienie (x, y) przy pasie, flare przyrost przy rabku
        folds     liczba fald na pole, depth ich glebokosc przy rabku
        hem       f(u) -> dodatkowa dlugosc [m] (u 0..1 od a0 do a1); tatter: postrzepienie [m]
        stiff     0..1: 1 = sztywna plyta poly (faldy znikaja, noga pociaga ja slabiej)
        """
        sign = 1 if side == "L" else -1
        rnd = random.Random(seed)
        jag = [rnd.uniform(-1, 1) for _ in range(cols + 1)]
        levels = [i / rows for i in range(rows + 1)]
        if trim:
            levels = sorted({*levels, 1 - .03 / max(length, .1)})
        grid, weights = [], []
        for t in levels:
            row, wrow = [], []
            for c in range(cols + 1):
                u = c / cols
                a = math.radians(a0 + (a1 - a0) * u)
                fold = depth * (.25 + .75 * t) * (1 - stiff) * math.cos(TAU * (u * folds + .10 * t) + seed)
                rx = waist[0] + flare[0] * t ** 1.15 + fold
                ry = waist[1] + flare[1] * t ** 1.15 + fold
                drop = length + (hem(u) if hem else 0) + tatter * jag[c]
                row.append((sign * rx * math.sin(a), center_y - ry * math.cos(a), top - drop * t))
                z = top - drop * t
                thigh = min(.88, max(0, (.98 - z) / .22)) * (1 - .45 * stiff)
                back = max(0, -math.cos(a))
                shin = max(0, min(1, (.56 - z) / .30)) * thigh * (.62 - .25 * back)
                mid = max(0, 1 - abs(math.sin(a)) * 2.2) * .5  # przy osi obie nogi ciagna tkanine
                other = "R" if side == "L" else "L"
                wrow.append({HIPS: 1 - thigh, f"DEF-thigh.{side}": (thigh - shin) * (1 - mid),
                             f"DEF-thigh.{other}": (thigh - shin) * mid,
                             f"DEF-shin.{side}": shin * (1 - mid), f"DEF-shin.{other}": shin * mid})
            grid.append(row)
            weights.append(wrow)
        last = len(levels) - 2

        def ink(r, c):
            return bool(trim) and (r == last or (c == 0 and trim_edges[0]) or (c == cols - 1 and trim_edges[1]))

        return self._skin_grid(name, grid, weights, (mat, trim) if trim else mat, ink, lining)

    def cape(self, name, top=1.47, length=.85, half=.19, flare=.16, back=.135, lean=.10, folds=3.5, depth=.022,
             mat=DARK, trim=RED, cols=16, rows=9, wrap=.35, lining=True, hem=None, tatter=0.0, seed=2):
        """Peleryna z plecow: `half` polowa szerokosci przy barkach, `wrap` zawiniecie brzegow do przodu."""
        rnd = random.Random(seed)
        jag = [rnd.uniform(-1, 1) for _ in range(cols + 1)]
        levels = [i / rows for i in range(rows + 1)]
        if trim:
            levels = sorted({*levels, 1 - .03 / max(length, .1)})
        grid, weights = [], []
        for t in levels:
            row, wrow = [], []
            for c in range(cols + 1):
                s = 2 * c / cols - 1
                fold = depth * (.15 + .85 * t) * math.cos(TAU * (s * folds * .5 + .08 * t) + seed)
                x = s * (half + flare * t)
                y = back + lean * t + fold - wrap * .22 * s * s * (1 - .3 * t)
                z = top - (length + (hem(s) if hem else 0) + tatter * jag[c]) * t - .05 * s * s * (1 - t)
                row.append((x, y, z))
                spine = max(0, min(1, (z - 1.12) / .18))
                leg = max(0, min(.55, (.88 - z) / .5))
                left = .5 + .5 * s
                wrow.append({CHEST: spine, HIPS: (1 - spine) * (1 - leg),
                             "DEF-thigh.L": (1 - spine) * leg * left, "DEF-thigh.R": (1 - spine) * leg * (1 - left)})
            grid.append(row)
            weights.append(wrow)
        last = len(levels) - 2
        return self._skin_grid(name, grid, weights, (mat, trim) if trim else mat,
                               (lambda r, c: r == last or c in (0, cols - 1)) if trim else None, lining)

    # ------------------------------------------------------------------ bryly

    @staticmethod
    def hull(sections, count=16, power=2.0, caps=(True, True), front=0.0):
        """bmesh z poziomych przekrojow superelipsy: [(z, rx, ry, cy)] albo [(z, rx, ry, cy, power)].

        power 2 = owal, 3-5 = zaokraglony prostokat, 1.2 = romb; `front` > 0 zaostrza przod (dziob, kil).
        """
        rings = []
        for s in sections:
            z, rx, ry, cy = s[:4]
            p = s[4] if len(s) > 4 else power
            ring = []
            for i in range(count):
                a = TAU * (i + .5) / count
                sx, cx = math.sin(a), math.cos(a)
                x = rx * math.copysign(abs(sx) ** (2 / p), sx)
                y = -ry * math.copysign(abs(cx) ** (2 / p), cx)
                if front and y < 0:
                    y -= front * (1 - min(1, abs(x) / max(rx, 1e-4))) ** 1.5
                ring.append((x, cy + y, z))
            rings.append(ring)
        bm = bmesh.new()
        loops = [[bm.verts.new(p) for p in r] for r in rings]
        for a, b in zip(loops, loops[1:]):
            for i in range(count):
                j = (i + 1) % count
                bm.faces.new((a[i], a[j], b[j], b[i]))
        if caps[0]:
            bm.faces.new(loops[0][::-1])
        if caps[1]:
            bm.faces.new(loops[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    @staticmethod
    def patch(point, nu=8, nv=6, thick=.012, edge=None, edge_rows=1):
        """Wygieta plyta z grubosci: `point(u, v)` -> polozenie (u, v w 0..1), z fazowanym rantem.

        `edge` (indeks materialu 1) barwi zewnetrzny pasek szerokosci `edge_rows` oczek.
        """
        def coords(n):
            base = [i / n for i in range(n + 1)]
            return base if edge is None else sorted({*base, .07, .93})
        us, vs = coords(nu), coords(nv)
        bm = bmesh.new()
        front = [[bm.verts.new(Vector(point(u, v))) for u in us] for v in vs]
        for r in range(len(vs) - 1):
            for c in range(len(us) - 1):
                f = bm.faces.new((front[r][c], front[r][c + 1], front[r + 1][c + 1], front[r + 1][c]))
                if edge is not None and (r < edge_rows or r >= len(vs) - 1 - edge_rows or c < edge_rows
                                         or c >= len(us) - 1 - edge_rows):
                    f.material_index = 1
        bm.normal_update()
        # Strona wypukla to zewnetrze: srodek plata lezy przed plaszczyzna jego brzegu.
        inner = [v for v in bm.verts if not v.is_boundary] or list(bm.verts)
        border = [v for v in bm.verts if v.is_boundary]
        bulge = (sum((v.co for v in inner), Vector()) / len(inner)
                 - sum((v.co for v in border), Vector()) / len(border))
        if bulge.dot(sum((f.normal * f.calc_area() for f in bm.faces), Vector())) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.normal_update()
        normals = {v: v.normal.copy() for v in bm.verts}
        rim = [e for e in bm.edges if e.is_boundary]
        made = bmesh.ops.extrude_edge_only(bm, edges=rim)["geom"]
        for v in (g for g in made if isinstance(g, bmesh.types.BMVert)):
            near = min(normals, key=lambda q: (q.co - v.co).length_squared)
            v.co -= normals[near] * thick
        back = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.contextual_create(bm, geom=back)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # bryla jest zamknieta: normalne na zewnatrz
        return bm

    @staticmethod
    def mirror(bm):
        """Odbicie lewa-prawa w miejscu (czesc strony L -> strona R), z poprawnymi normalnymi."""
        for v in bm.verts:
            v.co.x = -v.co.x
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        return bm

    @staticmethod
    def fin(profile, thick, edge=.35):
        """Pletwa / grzebien w plaszczyznie YZ: wielokat [(y, z)] zwezany ku krawedzi (przekroj soczewki)."""
        bm = bmesh.new()
        cy = sum(p[0] for p in profile) / len(profile)
        cz = sum(p[1] for p in profile) / len(profile)
        rings = []
        for x, k in ((-thick * edge / 2, 1.0), (-thick / 2, .86), (thick / 2, .86), (thick * edge / 2, 1.0)):
            rings.append([bm.verts.new((x, cy + (y - cy) * k, cz + (z - cz) * k)) for y, z in profile])
        n = len(profile)
        for a, b in ((0, 1), (2, 3), (3, 0)):
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((rings[a][i], rings[a][j], rings[b][j], rings[b][i]))
        bm.faces.new(rings[1][::-1])
        bm.faces.new(rings[2])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def visor(self, name, bone, z, rx, ry, cy=0.0, width=.022, arc=120, thick=.010, mat=GLOW, power=2.0, front=0.0,
              droop=0.0, count=12, offset=0.0):
        """Wygiety pas na helmie zbudowanym z `hull` (te same rx, ry, cy, power, front): wizjer, brew, listwa.

        arc: kat [stopnie] pasa; droop: opadanie koncow [m]; offset: srodek luku w stopniach (0 = przod).
        """
        frames = []
        for i in range(count + 1):
            a = math.radians(offset + arc * (i / count - .5))
            sx, cx = math.sin(a), math.cos(a)
            x = rx * math.copysign(abs(sx) ** (2 / power), sx)
            y = -ry * math.copysign(abs(cx) ** (2 / power), cx)
            if front and y < 0:
                y -= front * (1 - min(1, abs(x) / rx)) ** 1.5
            n = Vector((x / rx ** 2, y / ry ** 2, 0)).normalized()
            frames.append((Vector((x, cy + y, z - droop * (2 * i / count - 1) ** 2)), n, Vector((0, 0, 1))))
        return self.fix(self._band(frames, width, thick, False, mat, name), bone)

    @staticmethod
    def block(size, bevel=.008, taper=(1.0, 1.0), segments=1):
        """Skrzynka ze sfazowanymi WSZYSTKIMI krawedziami; `taper` skaluje gorna scianke."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            top = v.co.z > 0
            v.co.x *= size[0] * (taper[0] if top else 1)
            v.co.y *= size[1] * (taper[1] if top else 1)
            v.co.z *= size[2]
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * .45), segments=segments,
                            profile=.5, affect="EDGES", clamp_overlap=True)
        return bm

    @staticmethod
    def lathe(profile, sides=14):
        """Bryla obrotowa wokol Z: [(z, r)] od dolu (butle, luski, soczewki, tuleje)."""
        bm = bmesh.new()
        rings = [[bm.verts.new((r * math.cos(TAU * i / sides), r * math.sin(TAU * i / sides), z))
                  for i in range(sides)] for z, r in profile]
        for a, b in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    @staticmethod
    def tube(points, radius, sides=7, steps=4):
        """Rura po gladkiej krzywej Catmulla-Roma przez punkty; `radius` liczba albo lista na punkt."""
        pts = [Vector(p) for p in points]
        radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(pts)
        path, rad = [], []
        for i in range(len(pts) - 1):
            p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
            for s in range(steps):
                t = s / steps
                path.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                                  + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
                rad.append(radii[i] + (radii[i + 1] - radii[i]) * t)
        path.append(pts[-1])
        rad.append(radii[-1])
        bm = bmesh.new()
        rings, cross = [], None
        for i, p in enumerate(path):
            tangent = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if cross is None:
                cross = tangent.orthogonal().normalized()
            cross = (cross - tangent * cross.dot(tangent)).normalized()
            other = tangent.cross(cross)
            rings.append([bm.verts.new(p + rad[i] * (math.cos(TAU * j / sides) * cross
                                                     + math.sin(TAU * j / sides) * other)) for j in range(sides)])
        for a, b in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def hose(self, name, bone, points, radius=.012, mat=DARK, sides=7, steps=4):
        return self.fix(self._object(name, self.tube(points, radius, sides, steps), mat, 60), bone)

    def bolts(self, name, bone, points, size=.008, mat=DARK, bones=None, lift=.02):
        """Nity na powierzchni: punkty zblizone, dosuwane do ciala + `lift`."""
        bm = bmesh.new()
        for p in points:
            hit, n = self.surface(p, bones)
            m = Matrix.Translation(hit + n * lift) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=size, radius2=size * .7, depth=size, matrix=m)
        return self.fix(self._object(name, bm, mat), bone)

    # ------------------------------------------------------------------ pasy i obrecze

    def _band(self, frames, width, thick, closed, mat_name, name):
        """Tasma o przekroju prostokata po ramkach [(punkt, normalna, kierunek szerokosci)]."""
        bm = bmesh.new()
        rings = []
        for p, n, w in frames:
            rings.append([bm.verts.new(p + w * (width / 2 * a) + n * (thick * b))
                          for a, b in ((-1, 0), (-1, .7), (-.75, 1), (.75, 1), (1, .7), (1, 0))])
        pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
        tops = []
        for k, (a, b) in enumerate(pairs):
            for i in range(5):
                face = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
                if i == 2:
                    tops.append((face, frames[k][1]))
        if not closed:
            bm.faces.new(rings[0])
            bm.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # Glosuja wszystkie lica tasmy: najblizsza sciana krotkiego paska bywa jego zakonczeniem.
        if sum(face.normal.dot(n) * face.calc_area() for face, n in tops) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        return self._object(name, bm, mat_name, 40)

    def strap(self, name, bone, guides, width=.035, thick=.008, lift=.006, mat=DARK, bones=None, step=.035):
        """Pas przez cialo: punkty prowadzace sa zageszczane i dosuwane do powierzchni."""
        g = [Vector(p) for p in guides]
        path = [g[0]]
        for a, b in zip(g, g[1:]):
            count = max(1, round((b - a).length / step))
            path += [a.lerp(b, (i + 1) / count) for i in range(count)]
        hits = [self.surface(p, bones) for p in path]
        pts = [h + n * lift for h, n in hits]
        for _ in range(2):  # lekkie wygladzenie: pas jest napiety, nie wchodzi w dolki
            pts = [pts[0]] + [(pts[i - 1] + 2 * pts[i] + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
        frames = []
        for i, p in enumerate(pts):
            n = hits[i][1]
            tangent = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            frames.append((p, n, tangent.cross(n).normalized()))
        return self.fix(self._band(frames, width, thick, False, mat, name), bone)

    def ring(self, name, bone, center, width=.05, thick=.012, lift=.006, axis=(0, 0, 1), mat=DARK, bones=None,
             count=20, tilt=(0, 0, 0)):
        """Obrecz dopasowana do przekroju ciala w punkcie `center` (uklad riga), prostopadla do `axis`."""
        up = (self.api._enemy_rot(*tilt).to_3x3() @ Vector(axis)).normalized()
        u = up.orthogonal().normalized()
        v = up.cross(u)
        frames = []
        for i in range(count):
            d = math.cos(TAU * i / count) * u + math.sin(TAU * i / count) * v
            hit, _ = self.ray(center, d, bones)
            frames.append((hit + d * lift, d, up))
        return self.fix(self._band(frames, width, thick, True, mat, name), bone)

    def on_body(self, name, bone, bm, mat, center, angle, lift=.0, bones=TORSO, smooth=None, roll=0):
        """Wyposazenie na obwodzie (ladownica, klamra): `angle` w stopniach od przodu ku lewej stronie.

        Lokalne -Y bryly patrzy na zewnatrz; bryla ma srodek w zerze.
        """
        a = math.radians(angle)
        d = Vector((math.sin(a), -math.cos(a), 0))
        hit, _ = self.ray(center, d, bones)
        depth = -min(v.co.y for v in bm.verts)
        bm.transform(Matrix.Translation(hit + d * (depth + lift)) @ Matrix.Rotation(a, 4, "Z")
                     @ Matrix.Rotation(math.radians(roll), 4, "Y"))
        return self.fix(self._object(name, bm, mat, smooth), bone)


# ---------------------------------------------------------------------- cien i krawedzie w wierzcholkach

def bake_surface(root, rig, rays=20, reach=.22, seed=7):
    """`_SURF` = (cien 0..1, krawedz 0..1, odcien czesci 0..1) na kazdym wierzcholku, w pozie T.

    Cien: czesc polkuli zaslonieta przez inne czesci w promieniu `reach`. Krawedz: wypuklosc (przetarta farba).
    """
    pose = rig and rig.data.pose_position
    if rig:
        rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    meshes = [o for o in [root, *root.children_recursive] if o.type == "MESH"]
    verts, polys, spans = [], [], []
    for o in meshes:
        base = len(verts)
        m = o.matrix_world
        verts += [m @ v.co for v in o.data.vertices]
        polys += [tuple(base + i for i in p.vertices) for p in o.data.polygons]
        spans.append((o, base))
    tree = BVHTree.FromPolygons(verts, polys)
    rnd = random.Random(seed)
    dirs = []
    for i in range(rays):
        z = 1 - (i + .5) / rays * .92
        a = i * 2.39996
        r = math.sqrt(1 - z * z)
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    for o, base in spans:
        me = o.data
        normal_m = o.matrix_world.to_3x3().inverted().transposed()
        tint = rnd.random()
        convex = [0.0] * len(me.vertices)
        faces = {}
        for p in me.polygons:
            for key in p.edge_keys:
                faces.setdefault(key, []).append(p)
        for (a, b), pair in faces.items():
            if len(pair) != 2:
                continue
            p, q = pair
            bend = p.normal.angle(q.normal, 0)
            if bend > .35 and (q.center - p.center).dot(p.normal) < 0:
                amount = min(1, bend / 1.3)
                convex[a] = max(convex[a], amount)
                convex[b] = max(convex[b], amount)
        name = "_SURF"
        old = me.attributes.get(name)
        if old:
            me.attributes.remove(old)
        layer = me.attributes.new(name, "FLOAT_VECTOR", "POINT")
        for i, v in enumerate(me.vertices):
            n = (normal_m @ v.normal).normalized()
            p = verts[base + i] + n * .004
            q = n.to_track_quat("Z", "Y")
            shade = total = 0.0
            for d in dirs:
                w = d.z
                total += w
                hit, _, _, dist = tree.ray_cast(p, q @ d, reach)
                if hit:
                    shade += w * (1 - dist / reach) ** .5
            blotch = .5 + .5 * noise.noise(verts[base + i] * 7.0)
            layer.data[i].vector = (min(1, shade / total * 1.25), convex[i], .6 * tint + .4 * blotch)
    if rig:
        rig.data.pose_position = pose
    bpy.context.view_layer.update()
    return meshes


# ---------------------------------------------------------------------- porzadki przed eksportem

PULSING = ("visor", "chest_core", "eye", "baton_tip")


def recenter(root):
    """Poczatek czesci pulsujacych w srodku siatki: gra skaluje je w zapowiedzi ataku wokol poczatku wezla."""
    for obj in root.children_recursive:
        if obj.type != "MESH" or obj.name not in PULSING:
            continue
        # Z wierzcholkow, nie z bound_box: ten nie odswieza sie po data.transform.
        points = [v.co for v in obj.data.vertices]
        centre = Vector([(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in range(3)])
        if centre.length < 1e-4:
            continue
        for child in obj.children:
            child.matrix_parent_inverse = Matrix.Translation(-centre) @ child.matrix_parent_inverse
        obj.data.transform(Matrix.Translation(-centre))
        obj.matrix_basis = obj.matrix_basis @ Matrix.Translation(centre)


def split_materials(root):
    """Czesc z lamowka -> dwie siatki (`nazwa`, `nazwa_trim`): gra scala siatki po jednym materiale."""
    for o in [o for o in root.children_recursive if o.type == "MESH" and len(o.data.materials) > 1]:
        mats = list(o.data.materials)
        for index, mat in reversed(list(enumerate(mats))):
            if not any(p.material_index == index for p in o.data.polygons):
                continue
            part = o if index == 0 else o.copy()
            if index:
                part.data = o.data.copy()
                part.name = f"{o.name}_trim"
                bpy.context.scene.collection.objects.link(part)
            bm = bmesh.new()
            bm.from_mesh(part.data)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != index], context="FACES")
            for f in bm.faces:
                f.material_index = 0
            bm.to_mesh(part.data)
            bm.free()
            part.data.materials.clear()
            part.data.materials.append(mat)


def report(root, top=10):
    """Najciezsze czesci (trojkaty) do pilnowania budzetu; ostrzega, gdy strony L i R roznia sie polem."""
    area = {o.name: sum(p.area for p in o.data.polygons) for o in root.children_recursive if o.type == "MESH"}
    for name, value in area.items():
        twin = name.replace("_L", "_R")
        if twin != name and twin in area and abs(value - area[twin]) > .12 * max(value, area[twin]):
            print(f"[neoryder] Error: rozna powierzchnia {name} {value:.4f} / {twin} {area[twin]:.4f}")
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in root.children_recursive
            if o.type == "MESH"}
    heavy = sorted(tris.items(), key=lambda t: -t[1])[:top]
    print(f"[neoryder] tris={sum(tris.values())} czesci={len(tris)} najciezsze: "
          + ", ".join(f"{n} {t}" for n, t in heavy))
