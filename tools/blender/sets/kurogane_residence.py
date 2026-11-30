"""Willa Kuroyama: 38 modeli §4.1 run7 i 31 modeli partii 2. Metry glTF, Y-up, front +Z.

Budowa i kontrola budżetów: Blender -b --factory-startup -P ten_plik -- --no-preview.
Bez --no-preview powstają również studyjne PNG, jak w zestawach run3/run4.
"""

import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kurogane_lab import (
    REPO, ba, bpy, Vector, box, slab, panel, pane, prism, rod, tube, beam,
    form, drum, quad, face, print_on, lettering, materials, color, finish_glazing, studio,
    STEEL, DARK, ALLOY, INK, ENAMEL, GOLD, WHITE, GLASS, GREEN, BLUE,
    AMBER, RUBBER, STATUS, MAP, VIOLET, PAPER,
)
from kurogane_office import controls
from construction_power import surface
from mathutils import Euler, Matrix
import bmesh

WOOD, FELT, LEAF, STONE = "mat_wood", "mat_fabric", "mat_paint", "mat_concrete"
RADAR, AUDIO = "mat_screen_res_radar", "mat_screen_res_audio_wave"


def ring(r, name, center, rx, ry, width, mat, axis="y", sides=12):
    x, y, z = center
    points = []
    for radius in (1, 1 - width / min(rx, ry)):
        for i in range(sides):
            a = math.tau * i / sides
            u, v = rx * radius * math.cos(a), ry * radius * math.sin(a)
            points.append((x + u, y, z + v) if axis == "y" else (x + u, y + v, z))
    return surface(r, name, points, [(i, (i+1) % sides, (i+1) % sides+sides, i+sides) for i in range(sides)], mat)


def feet(r, w, d, h, x=0, z=0):
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam(r, "splayed_foot", (x+sx*w*.47, 0, z+sz*d*.47),
                 (x+sx*w*.40, h, z+sz*d*.40), .045, .055, STEEL)


def cushion(r, x, y, z, w, h, d):
    # Cztery przekroje tworzą wypukłą tapicerkę zamiast twardej płyty siedziska.
    cut = min(w, d)*.12
    outline = [(-w/2+cut,-d/2),(w/2-cut,-d/2),(w/2,-d/2+cut),
               (w/2,d/2-cut),(w/2-cut,d/2),(-w/2+cut,d/2),
               (-w/2,d/2-cut),(-w/2,-d/2+cut)]
    vertices = [(x+u*scale,y+height*h,z+v*scale)
                for height,scale in ((0,.94),(.25,1),(.65,1),(1,.88)) for u,v in outline]
    faces = [tuple(reversed(range(8))),tuple(range(24,32))]
    faces += [(row*8+i,row*8+(i+1)%8,(row+1)*8+(i+1)%8,(row+1)*8+i)
              for row in range(3) for i in range(8)]
    surface(r, "piped_cushion", vertices, faces, FELT)
    for s in (-1, 1):
        quad(r, "stitched_welt", (x, y+h+.001, z+s*d*.37), w*.75, .006, "+y", ALLOY)


def book(r, x, y, z, w, h, d, upright=False, mat=WOOD):
    box(r, "book_binding", x, y+h/2, z, w, h, d, mat)
    if upright:
        for dy in (.08, h-.06):
            face(r, "spine_gilding", x, y+dy, z+d/2+.001, w*.72, .012, GOLD)
    else:
        face(r, "page_edges", x, y+h*.5, z+d/2+.001, w*.94, h*.58, PAPER)


def screen(r, x, y, z, w, h, art=STATUS):
    panel(r, "screen_bezel", x, y, z-.02, w, h, .04, .025, DARK)
    face(r, "standby_glass", x, y, z+.001, w*.92, h*.86, INK)
    # UV druk pozostaje oddzielny: etap C dostarcza obrazy bez zmiany geometrii.
    print_on(r, art, x, y, z+.003, w*.91, h*.85)
    for i in range(4):
        face(r, "status_meter", x-w*.37+i*w*.15, y-h*.29, z+.002, w*.10, .012, GREEN if i<3 else AMBER)


def cabinet_frame(r, w, h, d, back=True):
    for x in (-w/2+.055, w/2-.055):
        box(r, "walnut_stile", x, h/2, 0, .11, h, d, WOOD)
    for y in (.07, h-.07):
        slab(r, "cabinet_cap", 0, y-.07, 0, w, .14, d, .035, ENAMEL)
    if back:
        box(r, "recessed_back", 0, h/2, -d/2+.025, w-.20, h-.20, .05, DARK)


def shell(r, name, levels, mat, sides=8, at=(0, 0, 0), rot=(0, 0, 0), outline=None):
    """Zamknięty loft przekrojów (y, rx, rz[, dz[, dx]]) w układzie lokalnym.

    `rot` to kąty XYZ w stopniach wokół punktu `at`; pozwala pochylić poduchy i kończyny."""
    m = Matrix.Translation(Vector(at)) @ Euler([math.radians(a) for a in rot], "XYZ").to_matrix().to_4x4()
    unit = outline or [(math.cos(math.tau*i/sides), math.sin(math.tau*i/sides)) for i in range(sides)]
    rings = []
    for level in levels:
        y, rx, rz = level[:3]
        dz = level[3] if len(level) > 3 else 0
        dx = level[4] if len(level) > 4 else 0
        rings.append([tuple(m @ Vector((dx+rx*u, y, dz+rz*v))) for u, v in unit])
    return ba._city_hull(r, name, rings, mat)


def squircle(n=8, p=3.0):
    """Zaokrąglony prostokąt jednostkowy: boki prawie płaskie, narożniki miękkie."""
    points = []
    for i in range(n):
        a = math.tau*(i+.5)/n
        c, s = math.cos(a), math.sin(a)
        points.append((math.copysign(abs(c)**(2/p), c), math.copysign(abs(s)**(2/p), s)))
    return points


def pillow(r, name, w, h, d, mat, at, rot=(0, 0, 0), n=8, crown=.80, p=5.5):
    """Wypukła poducha leżąca na `at` (środek spodu): baryłkowe boki i niższa, węższa korona."""
    levels = [(0, w/2*.93, d/2*.93), (h*.32, w/2, d/2), (h*.80, w/2*.96, d/2*.96), (h, w/2*crown, d/2*crown)]
    return shell(r, name, levels, mat, at=at, rot=rot, outline=squircle(n, p))


def facet(r, name, points, normal, mat):
    """Płaski wielokąt wypukły zwrócony zgodnie z `normal` (osie glTF)."""
    bm = bmesh.new()
    face_ = bm.faces.new([bm.verts.new(ba._city_point(p)) for p in points])
    face_.normal_update()
    if face_.normal.dot(ba._city_point(normal)) < 0:
        face_.normal_flip()
    return ba.mesh_object(name, bm, mat, parent=r)


def leaf(r, base, direction, length, width, droop=.35, roll=0.0, mat=LEAF, name="broad_leaf"):
    """Soczewkowy liść z grzbietem: zamknięta, wygięta blaszka o 12 trójkątach, czytelna z obu stron."""
    d = Vector(direction).normalized()
    side = d.cross(Vector((0, 1, 0)))
    if side.length < 1e-4:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(d).normalized()
    if up.y < 0:
        side, up = -side, -up
    c, s = math.cos(math.radians(roll)), math.sin(math.radians(roll))
    side, up = side*c+up*s, up*c-side*s
    base, fold = Vector(base), width*.16

    def at(t, u, h):
        return tuple(base+d*(length*t)+side*(width*u)+up*(h-droop*length*t*t))
    vertices = [at(0, 0, 0), at(.30, .48, -fold), at(.70, .38, -fold*.8), at(1, 0, -fold*.3),
                at(.70, -.38, -fold*.8), at(.30, -.48, -fold), at(.46, 0, width*.06), at(.46, 0, -fold*.15)]
    faces = [(i, (i+1) % 6, 6) for i in range(6)] + [((i+1) % 6, i, 7) for i in range(6)]
    return surface(r, name, vertices, faces, mat)


def curved_wall(r, name, path, y0, tops, thick, mat, crown=.03):
    """Gruba ścianka wzdłuż otwartej ścieżki XZ z zaokrągloną koroną (oparcie, podłokietniki)."""
    pts = [Vector(p) for p in path]
    centre = sum(pts, Vector((0, 0)))/len(pts)
    vertices = []
    for i, p in enumerate(pts):
        t = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized()
        inward = Vector((-t.y, t.x))
        if inward.dot(centre-p) < 0:
            inward = -inward
        q = p+inward*thick
        m = (p+q)/2
        top = tops[i]
        vertices += [(p.x, y0, p.y), (p.x, top-crown, p.y), (m.x, top, m.y), (q.x, top-crown, q.y), (q.x, y0, q.y)]
    faces = [tuple(range(5)), tuple(range(len(vertices)-5, len(vertices)))]
    for i in range(len(pts)-1):
        a, b = i*5, (i+1)*5
        faces += [(a+k, a+(k+1) % 5, b+(k+1) % 5, b+k) for k in range(5)]
    return surface(r, name, vertices, faces, mat)


def rim_wall(r, name, outline, y0, y1, thick, mat):
    """Zamknięta burta wzdłuż obrysu XZ (np. skrzynia fortepianu); zwraca obrys wewnętrzny."""
    pts = [Vector(p) for p in outline]
    n = len(pts)
    area = sum(pts[i].x*pts[(i+1) % n].y-pts[(i+1) % n].x*pts[i].y for i in range(n))
    inner = []
    for i, p in enumerate(pts):
        a = (p-pts[i-1]).normalized()
        b = (pts[(i+1) % n]-p).normalized()
        na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x))
        bis = (na+nb).normalized()
        k = thick/max(bis.dot(na), .3)
        inner.append(p+bis*k*(1 if area > 0 else -1))
    vertices = []
    for p, q in zip(pts, inner):
        vertices += [(p.x, y0, p.y), (p.x, y1, p.y), (q.x, y1, q.y), (q.x, y0, q.y)]
    faces = []
    for i in range(n):
        a, b = i*4, (i+1) % n*4
        faces += [(a+k, a+(k+1) % 4, b+(k+1) % 4, b+k) for k in range(4)]
    surface(r, name, vertices, faces, mat)
    return [tuple(q) for q in inner]


def forest_glass_facade(r):
    for x in (-1.95, 1.95):
        box(r, "anodized_mullion", x, 2.4, 0, .10, 4.8, .28, STEEL)
        face(r, "pressure_bead", x, 2.4, .141, .025, 4.6, ENAMEL)
    box(r, "header", 0, 4.68, 0, 4, .24, .36, DARK)
    face(r, "concealed_header_led", 0, 4.58, .181, 3.8, .018, AMBER)
    face(r, "panoramic_glazing", 0, 2.40, 0, 3.90, 4.35, GLASS)
    box(r, "convector_trough", 0, .12, 0, 4, .24, .36, INK)
    for i in range(13):
        box(r, "walnut_convector_grille", (i-6)*.30, .245, 0, .065, .025, .34, WOOD)
    face(r, "floor_led", 0, .07, .181, 3.88, .014, WHITE)


def interior_door_frame(r):
    for s in (-1, 1):
        panel(r, "pocket_jamb", s*1.75, 1.8, 0, .5, 3.6, .28, .035, WOOD)
        box(r, "black_reveal", s*1.53, 1.6, .01, .06, 3.2, .24, DARK)
        face(r, "retracted_glass_leaf", s*1.67, 1.6, .142, .20, 3.1, GLASS)
        box(r, "flush_handle", s*1.59, 1.1, .13, .025, .38, .02, STEEL)
    box(r, "head_track", 0, 3.42, 0, 3.10, .36, .28, ENAMEL)
    face(r, "zone_indicator", 0, 3.45, .141, .8, .025, WHITE)


def glass_balustrade(r):
    slab(r, "base_channel", 0, 0, 0, 4, .15, .16, .02, ENAMEL)
    face(r, "recessed_led", 0, .07, .081, 3.88, .018, WHITE)
    for x in (-1, 1):
        face(r, "glass_panel", x, .61, 0, 1.98, .94, GLASS)
        for dx in (-.7, .7):
            box(r, "glass_clamp", x+dx, .18, 0, .07, .13, .08, STEEL)
    rod(r, "walnut_handrail", (-2, 1.06, 0), (2, 1.06, 0), .04, WOOD, 8)


def elevator_cab(r):
    for y, h in ((0, .12), (2.88, .12)):
        slab(r, "marble_deck", 0, y, 0, 2.6, h, 2.6, .06, ENAMEL)
    for s in (-1, 1):
        for z in (-1.23, 1.23):
            box(r, "brass_pier", s*1.23, 1.5, z, .14, 2.76, .14, GOLD)
        quad(r, "panoramic_side", (s*1.23, 1.5, 0), 2.4, 2.6, "+x", GLASS)
        box(r, "walnut_dado", s*1.22, .42, 0, .13, .52, 2.35, WOOD)
        rod(r, "handrail", (s*1.12, 1.0, -1.08), (s*1.12, 1.0, 1.08), .025, STEEL, 6)
        box(r, "door_lintel", 0, 2.8, s*1.23, 2.45, .14, .14, DARK)
        box(r, "threshold", 0, .125, s*1.23, 2.32, .01, .10, GOLD)
    quad(r, "ceiling_diffuser", (0, 2.875, 0), 2.2, 2.2, "-y", WHITE)
    before = set(r.children)
    controls(r, 0, 1.36, 0, .28)
    bpy.context.view_layer.update()
    transform = Matrix.Translation(ba._city_point((1.12, 0, -.9))) @ Matrix.Rotation(-math.pi/2, 4, "Z")
    for obj in set(r.children)-before:
        obj.matrix_world = transform @ obj.matrix_world


def elevator_shaft_door(r):
    for s in (-1, 1):
        panel(r, "concrete_jamb", s*1.35, 1.6, 0, .5, 3.2, .34, .04, STONE)
        box(r, "brass_reveal", s*1.12, 1.4, .1, .04, 2.8, .05, GOLD)
        leaf = ba.empty("door_left" if s<0 else "door_right")
        for x in (-.515, .515):
            box(leaf, "stile", x, 1.4, 0, .07, 2.8, .10, STEEL)
        for y in (.07, 2.73):
            box(leaf, "rail", 0, y, 0, 1.1, .14, .10, STEEL)
        face(leaf, "laminated_glass", 0, 1.4, 0, 1.03, 2.55, GLASS)
        face(leaf, "safety_band", 0, 1.2, .006, 1.03, .03, WHITE)
        finish_glazing(leaf)
        ba._port_merge(leaf, {})
        leaf.parent = r
        leaf.location.x = s*.55
    box(r, "header", 0, 3, 0, 2.2, .4, .34, ENAMEL)
    face(r, "floor_display", 0, 3, .171, .65, .20, INK)
    # Segmentowe B1: stan początkowy przystanku piwnicznego.
    lettering(r,"B1",0,2.93,.172,.18,AMBER)


def elevator_call_panel(r):
    slab(r, "foot", 0, 0, 0, .42, .07, .20, .03, ENAMEL)
    prism(r, "inclined_pylon", [(-.09,.07),(.09,.07),(.07,1.36),(.02,1.4),(-.08,1.4)], "x", -.19, .19, GOLD)
    controls(r, 0, 1.01, .074, .28)
    face(r, "vertical_inlay", 0, .35, .095, .018, .45, WOOD)


def flame(r, x, y, z, h, w):
    """Język ognia: soczewka w płaszczyźnie XY, lekko wygięta jak płomień w ciągu."""
    lean = w*.35
    pts = [(x, y), (x+w*.5, y+h*.28), (x+w*.32+lean*.5, y+h*.66), (x+lean, y+h),
           (x-w*.22+lean*.4, y+h*.62), (x-w*.5, y+h*.26)]
    vertices = [(u, v, z) for u, v in pts]+[(x+lean*.3, y+h*.42, z+w*.22), (x+lean*.3, y+h*.42, z-w*.22)]
    faces = [(i, (i+1) % 6, 6) for i in range(6)]+[((i+1) % 6, i, 7) for i in range(6)]
    surface(r, "amber_flame", vertices, faces, AMBER)


def fireplace_column(r):
    # Cokół, filary paleniska, gzyms i kanelowany komin tworzą jedną bryłę od podłogi do stropu:
    # bez przeszklonych boków komin nie wygląda już jak płyta zawieszona nad ogniem.
    slab(r, "hearth_plinth", 0, 0, 0, 2.8, .42, 1.8, .08, ENAMEL)
    face(r, "hearth_inlay", 0, .30, .901, 2.5, .022, GOLD)
    for s in (-1, 1):
        box(r, "firebox_pier", s*1.06, 1.08, 0, .48, 1.32, 1.6, STONE)
        quad(r, "firebox_side_soot", (s*.818, 1.07, .12), 1.2, 1.26, "-x" if s > 0 else "+x", DARK)
        box(r, "brass_opening_jamb", s*.80, 1.08, .79, .04, 1.32, .04, GOLD)
        quad(r, "pier_brass_inlay", (s*1.301, 1.08, 0), .025, 1.0, "+x" if s > 0 else "-x", GOLD)
    box(r, "firebox_back_wall", 0, 1.08, -.55, 1.64, 1.32, .50, STONE)
    face(r, "firebox_back_soot", 0, 1.07, -.299, 1.62, 1.26, DARK)
    quad(r, "firebox_floor", (0, .425, .25), 1.62, 1.08, "+y", DARK)
    quad(r, "ember_bed", (0, .43, .05), 1.30, .42, "+y", AMBER)
    face(r, "recessed_firebox_glass", 0, 1.08, .62, 1.60, 1.30, GLASS)
    # Gzyms: wystający kamienny parapet spina palenisko z kominem.
    slab(r, "stone_mantel", 0, 1.74, 0, 2.8, .16, 1.8, .06, ENAMEL)
    face(r, "mantel_amber_reveal", 0, 1.735, .901, 2.6, .018, AMBER)
    # Kanelowany komin: 12 rowków w profilu bryły daje cień i kontur także z bliska.
    front = [(1.10-i*2.2/24, .80 if i % 2 == 0 else .755) for i in range(25)]
    outline = [(-1.30, -.80), (1.30, -.80), (1.30, .72), (1.22, .80)]+front+[(-1.22, .80), (-1.30, .72)]
    prism(r, "fluted_chimney", outline, "y", 1.90, 9.42, STONE)
    for y in (3.10, 6.30):
        slab(r, "brass_band", 0, y, 0, 2.66, .05, 1.66, .06, GOLD)
    slab(r, "ceiling_collar", 0, 9.42, 0, 2.8, .18, 1.8, .06, DARK)
    for x0, x1, z0, z1 in ((-.62, .58, .02, .34), (-.55, .62, .38, .10), (-.30, .20, -.12, .22)):
        rod(r, "charred_log", (x0, .50, z0), (x1, .54, z1), .07, WOOD, 6)
    for i, (h, w) in enumerate(((.42, .20), (.62, .26), (.50, .22), (.72, .28), (.46, .20), (.58, .24), (.38, .18))):
        flame(r, -.60+i*.20, .52, .12+(i % 2)*.12, h, w)


def chandelier_linear(r):
    box(r, "ceiling_rose", 0, .425, 0, 2.8, .05, .18, DARK)
    for x in (-1.2, 1.2):
        rod(r, "suspension", (x,.12,0), (x,.4,0), .009, STEEL, 4)
    box(r, "brass_spine", 0, .10, 0, 3.6, .08, .07, GOLD)
    for x, rz in ((-1.15,.31),(0,.45),(1.15,.31)):
        ring(r, "metal_ellipse", (x,.04,0), .6, rz, .045, DARK)
        ring(r, "opal_diffuser", (x,.035,0), .57, rz-.025, .025, WHITE)
        ring(r, "amber_edge", (x,.045,0), .60, rz, .009, AMBER)


def recessed_led_strip(r):
    slab(r, "recess_housing", 0, .07, 0, 3, .18, .4, .045, DARK)
    box(r, "recess", 0, .05, 0, 2.88, .04, .31, INK)
    quad(r, "opal_diffuser", (0,0,0), 2.78, .24, "-y", WHITE)
    for x in (-1.35, 1.35):
        box(r, "retention_clip", x, .18, 0, .12, .14, .4, STEEL)


def indoor_pool_basin(r):
    for s in (-1, 1):
        slab(r, "marble_coping", s*2.8, 0, 0, .4, .45, 14, .06, ENAMEL)
        slab(r, "end_coping", 0, 0, s*6.8, 5.2, .45, .4, .06, ENAMEL)
        box(r, "blue_underwater_strip", s*2.58, .20, 0, .025, .03, 13.4, BLUE)
    box(r, "pool_floor", 0, .025, 0, 5.2, .05, 13.2, DARK)
    for x in (-1.3, 0, 1.3):
        quad(r, "lane_marking", (x,.055,0), .055, 11, "+y", WHITE)
    for i in range(3):
        box(r, "entry_step", 0, .10+i*.09, 5.15+i*.48, 4.9, .18, .48, STEEL)
    quad(r, "water_surface", (0,.32,0), 5.18, 13.18, "+y", GLASS)
    for i in range(8):
        quad(r, "water_ripple", ((i%3-1)*1.3,.321,-4+i*1.1), .9, .012, "+y", BLUE)


def pool_lounger(r):
    # Teakowe płozy, łamane siedzisko z osobną poduchą oparcia, wałek pod głowę i kółka transportowe.
    for x in (-.36, .36):
        prism(r, "bent_teak_runner", [(-.92,.10),(-.86,.03),(-.60,.20),(.80,.20),(1.02,.05),(.96,.02),(.74,.14),
              (-.58,.14)], "x", x-.035, x+.035, WOOD)
        rod(r, "transport_wheel", (x*1.16, .10, -.92), (x*1.30, .10, -.92), .10, DARK, 8)
        beam(r, "backrest_strut", (x*.8, .20, -.44), (x*.8, .46, -.62), .03, .03, STEEL)
    for z in (-.40, .05, .50, .90):
        box(r, "teak_cross_slat", 0, .225, z, .74, .05, .10, WOOD)
    pillow(r, "seat_cushion", .72, .11, 1.30, FELT, (0, .25, .33), n=8, crown=.86)
    for z in (-.05, .40, .85):
        quad(r, "quilted_seam", (0, .362, z), .56, .008, "+y", ALLOY)
    beam(r, "teak_backrest", (0, .30, -.33), (0, .685, -.955), .74, .04, WOOD)
    pillow(r, "reclined_back_cushion", .72, .11, .72, FELT, (0, .52, -.66), rot=(32, 0, 0), n=8, crown=.86)
    rod(r, "headrest_roll", (-.30, .80, -.96), (.30, .80, -.96), .055, FELT, 8)
    slab(r, "towel_shelf", .43, .30, .55, .12, .03, .44, .02, WOOD)
    rod(r, "rolled_towel", (.43, .37, .38), (.43, .37, .72), .045, PAPER, 6)


def winter_garden_planter(r):
    slab(r, "marble_planter", 0, .05, 0, 2.6, .80, 1, .15, ENAMEL)
    box(r, "recessed_toe", 0, .04, 0, 2.3, .08, .76, DARK)
    quad(r, "soil", (0,.853,0), 2.35, .75, "+y", INK)
    face(r, "planter_led", 0, .17, .501, 2.28, .018, WHITE)
    # Dwie kępy szerokolistnych roślin i trzy łodygi bambusa z wąskimi, łukowatymi liśćmi.
    for cx, cz in ((-.70, .04), (.72, -.04)):
        for k in range(10):
            a = k*2.4
            lean = .30+.22*(k % 3)
            heading = (math.cos(a)*lean, 1, math.sin(a)*lean*.38)
            leaf(r, (cx+math.cos(a)*.04, .86, cz+math.sin(a)*.03), heading, .50-.05*(k % 3), .27,
                 droop=.80, roll=(-1)**k*10, name="hosta_leaf")
    for i, (x, z, top) in enumerate(((-.15, -.14, 1.62), (.12, .14, 1.48), (.36, -.12, 1.30))):
        tube(r, "bamboo_cane", [(x, .85, z), (x+.03, (top+.85)/2, z), (x+.06, top, z)], .02, WOOD, 5)
        for j in range(6):
            y = top-.06-j*.11
            side = (-1)**(i+j)
            leaf(r, (x+.04, y, z), (side, .35, (-1)**j*.30), .32, .10, droop=.55, roll=side*20, name="bamboo_leaf")
    for x, z in ((-1.12, -.30), (-.40, .32), (.50, .30), (1.12, .28)):
        form(r, "pale_pebble", x, z, [(.85,.10,.08,0),(.91,.07,.05,0)], PAPER, 5)


def biometric_arch(r):
    for s in (-1, 1):
        panel(r, "marble_scanner_pylon", s*1.475, 1.35, 0, .45, 2.7, 1.2, .10, ENAMEL)
        face(r, "brass_inlay", s*1.475, 1.35, .601, .028, 2.35, GOLD)
        screen(r, s*1.475, 1.55, .606, .30, .45)
        for y in (.6, 2.25):
            face(r, "scanner_window", s*1.475, y, .608, .22, .06, GREEN)
    slab(r, "scanner_bridge", 0, 2.43, 0, 2.6, .27, .84, .10, DARK)
    face(r, "scan_state", 0, 2.55, .425, .55, .035, AMBER)


def bonsai_pedestal(r):
    slab(r, "walnut_plinth", 0, 0, 0, 1.2, .90, 1.2, .15, WOOD)
    slab(r, "amber_reveal", 0, .90, 0, 1.25, .025, 1.25, .13, AMBER)
    slab(r, "bonsai_tray", 0, .925, 0, 1.6, .075, 1.6, .2, ENAMEL)
    for x in (-.42,-.21,0,.21,.42):
        face(r,"walnut_reeding",x,.46,.601,.009,.77,DARK)
    quad(r, "moss", (0,1.002,0), 1.35, 1.35, "+y", LEAF)
    tube(r, "twisted_trunk", [(0,1,0),(-.18,1.15,0),(-.05,1.35,.05),(.19,1.48,0),(.09,1.65,0)], .065, WOOD, 6)
    for x,z,y in ((-.5,.1,1.38),(.48,-.08,1.5),(-.12,-.4,1.58),(.1,.35,1.67)):
        rod(r, "bonsai_branch", (0,1.30,0), (x,y,z), .025, WOOD, 5)
        form(r, "cloud_pruned_foliage", x, z, [(y-.07,.25,.21,0),(y,.36,.28,0),(y+.08,.18,.17,0)], LEAF, 7)


def luxury_sofa_l(r):
    # Orzechowa rama na nóżkach z cienką szczeliną cienia; tapicerka to baryłkowe poduchy,
    # pochylone oparcie i zwinięte podłokietniki zamiast płaskich płyt.
    slab(r, "long_walnut_base", 0, .10, -.63, 3.8, .16, 1.14, .08, WOOD)
    slab(r, "chaise_base", -1.26, .10, .57, 1.28, .16, 1.26, .08, WOOD)
    box(r, "shadow_plinth", 0, .06, -.63, 3.5, .08, .95, DARK)
    box(r, "chaise_shadow_plinth", -1.26, .06, .45, 1.0, .08, 1.1, DARK)
    for x,z in ((-1.78,-1.10),(1.78,-1.10),(1.78,-.14),(-1.78,1.10)):
        beam(r, "tapered_brass_leg", (x*.99,0,z*.99), (x,.10,z), .05, .05, GOLD)
    face(r,"base_light",.1,.16,-.059,3.3,.018,WHITE)
    prism(r,"upholstered_back_frame",[(-1.20,.26),(-.98,.26),(-.98,.62),(-1.02,.84),(-1.10,.90),(-1.20,.86)],
          "x",-1.90,1.90,FELT)
    for x in (-1.11,0,1.11):
        pillow(r,"seat_cushion",1.09,.20,.84,FELT,(x,.26,-.48),n=8)
        quad(r,"seat_welt",(x,.325,-.058),.94,.008,"+z",ALLOY)
        pillow(r,"reclined_back_cushion",1.05,.20,.50,FELT,(x,.66,-.97),rot=(72,0,0),n=8,crown=.72)
    pillow(r,"chaise_cushion",1.09,.20,1.22,FELT,(-1.11,.26,.56),n=8)
    quad(r,"chaise_welt",(-1.11,.325,1.172),.94,.008,"+z",ALLOY)
    for s,z0,z1 in ((1,-1.20,-.08),(-1,-1.20,1.20)):
        x=s*1.78
        prism(r,"rolled_arm",[(x-.12,.26),(x+.12,.26),(x+.12,.52),(x+.08,.60),(x,.63),(x-.08,.60),(x-.12,.52)],
              "z",z0,z1,FELT)
        quad(r,"arm_piping",(x,.632,(z0+z1)/2),.05,z1-z0-.04,"+y",ALLOY)
    for x,turn in ((-.70,-14),(.72,12)):
        pillow(r,"scatter_pillow",.44,.15,.42,FELT,(x,.52,-.76),rot=(66,turn,0),n=6,crown=.6,p=3)


def coffee_table_marble(r):
    slab(r,"recessed_plinth",0,0,0,1.8,.10,.85,.12,DARK)
    slab(r,"marble_base",0,.1,0,2.2,.18,1.2,.18,ENAMEL)
    slab(r,"amber_shadow_gap",0,.28,0,2.07,.018,1.07,.14,AMBER)
    slab(r,"floating_top",0,.298,0,2.2,.11,1.2,.18,ENAMEL)
    for points in (((-.9,.409,-.48),(-.63,.409,-.25),(-.51,.409,.15),(-.12,.409,.52)),
                   ((.02,.409,-.52),(.22,.409,-.31),(.16,.409,-.08),(.38,.409,.34))):
        for a,b in zip(points,points[1:]):
            beam(r,"marble_vein",a,b,.006,.002,ALLOY)
    book(r,-.55,.408,-.08,.55,.045,.40)
    book(r,-.48,.453,-.06,.50,.035,.36,mat=DARK)
    slab(r,"brass_tray",.55,.41,0,.60,.025,.47,.07,GOLD)
    form(r,"decanter",.55,0,[(.435,.10,.08,0),(.51,.09,.07,0),(.53,.035,.035,0),(.55,.035,.035,0)],GLASS,8)


def grand_piano_holo(r):
    # Prosta burta basowa po -X, wygięta burta po +X; klawiatura od frontu (+Z).
    outline=[(-1.0,.50),(1.10,.50),(1.10,-.10),(1.04,-.38),(.90,-.62),(.70,-.84),(.46,-1.04),
             (.18,-1.20),(-.14,-1.28),(-.48,-1.30),(-.74,-1.26),(-.92,-1.14),(-1.0,-.96)]
    prism(r,"lacquered_case_bottom",outline,"y",.66,.84,ENAMEL)
    inner=rim_wall(r,"lacquered_rim",outline,.84,1.0,.05,ENAMEL)
    facet(r,"spruce_soundboard",[(x,.85,z) for x,z in inner],(0,1,0),WOOD)
    facet(r,"brass_harp_plate",[(-.86,.858,.40),(.96,.858,.40),(.92,.858,-.10),(.62,.858,-.62),
          (.14,.858,-.98),(-.40,.858,-1.10),(-.86,.858,-.90)],(0,1,0),GOLD)
    for i in range(14):
        x=-.74+i*.125
        far=-1.02 if x<.2 else -1.02+(x-.2)*.55
        quad(r,"lit_string",(x,.862,(far+.30)/2),.010,.30-far,"+y",AMBER)
    # Klapa uniesiona na krótkiej podpórce, zawias wzdłuż prostej burty.
    tilt=math.atan2(.42,2.1)
    lid=[(x,z) for x,z in outline if z<=.22]
    lid=[(-1.0,.22),(1.10,.22)]+lid
    def hinge(x,z,dy):
        u=x+1.0
        return (-1.0+u*math.cos(tilt)-dy*math.sin(tilt),1.0+u*math.sin(tilt)+dy*math.cos(tilt),z)
    ba._city_hull(r,"raised_lacquer_lid",[[hinge(x,z,0) for x,z in lid],[hinge(x,z,.03) for x,z in lid]],ENAMEL)
    prop=hinge(.80,-.30,0)
    rod(r,"lid_prop",(.80,1.0,-.30),(prop[0],prop[1]-.01,-.30),.014,GOLD,5)
    box(r,"action_cover",0,.93,.36,2.0,.06,.24,ENAMEL)
    box(r,"keybed",.05,.75,.68,2.10,.10,.36,ENAMEL)
    for x in (-.96,1.06):
        slab(r,"key_cheek",x,.80,.68,.08,.11,.36,.02,ENAMEL)
    box(r,"fallboard_rail",.05,.85,.525,1.94,.10,.05,ENAMEL)
    quad(r,"key_fronts",(.05,.792,.861),1.94,.018,"+z",PAPER)
    pitch=1.94/30
    for i in range(30):
        x=-.92+pitch*(i+.5)
        quad(r,"ivory_key",(x,.801,.705),pitch*.90,.31,"+y",PAPER)
        if i%7 in (0,1,3,4,5) and i<29:
            bx=x+pitch*.5
            quad(r,"ebony_key",(bx,.826,.63),.032,.17,"+y",INK)
            quad(r,"ebony_key_front",(bx,.814,.715),.032,.024,"+z",INK)
    face(r,"holographic_score",.05,1.10,.36,.74,.26,GLASS)
    for i in range(5):
        face(r,"score_staff",.05,1.04+i*.03,.365,.62,.005,AMBER)
    for x,z in ((-.88,.38),(.98,.38),(-.36,-1.08)):
        rod(r,"tapered_piano_leg",(x,.10,z),(x,.66,z),.055,ENAMEL,6,tip_radius=.075)
        rod(r,"brass_leg_cup",(x,0,z),(x,.10,z),.05,GOLD,6,tip_radius=.058)
    prism(r,"pedal_lyre",[(-.15,.10),(.15,.10),(.11,.50),(.06,.66),(-.06,.66),(-.11,.50)],"z",.20,.26,ENAMEL)
    box(r,"pedal_box",.0,.07,.26,.34,.06,.16,ENAMEL)
    for x in (-.09,0,.09):
        box(r,"brass_pedal",x,.06,.36,.05,.02,.12,GOLD)
    # Ławka: tapicerowane siedzisko na lakierowanej ramie i toczonych nóżkach.
    slab(r,"bench_frame",.05,.36,1.05,1.0,.08,.42,.04,ENAMEL)
    pillow(r,"bench_cushion",.96,.08,.38,FELT,(.05,.44,1.05),n=8)
    for x in (-.40,.50):
        for z in (.88,1.22):
            rod(r,"bench_leg",(x,0,z),(x,.36,z),.022,ENAMEL,4,tip_radius=.03)


def wall_art_triptych(r):
    for i in range(3):
        x=(i-1)*1.24
        panel(r,"black_frame",x,.9,0,1.12,1.8,.16,.025,STEEL)
        face(r,"canvas",x,.9,.081,1.0,1.66,INK)
        face(r,"backlit_upper_edge",x,1.75,.082,1.02,.018,WHITE)
        for j in range(5):
            px=x+(j-2)*.17
            h=.55+((j+i)%3)*.30
            pane(r,"abstract_conifer",[(px-.12,.30,.084),(px+.12,.30,.084),(px, .30+h,.084)],BLUE if (i+j)%3 else GOLD)
        if i==1:
            pane(r,"corporate_tower",[(x-.12,.27,.085),(x+.14,.27,.085),(x+.07,1.56,.085),(x-.04,1.45,.085)],ALLOY)
        ring(r,"moon",(x+.22,1.43,.086),.16,.16,.035,AMBER,"z",10)


def dining_table_long(r):
    for z in (-1.5,1.5):
        slab(r,"pedestal",0,0,z,.72,.74,.65,.12,ENAMEL)
        face(r,"brass_pedestal_inlay",0,.37,z+.326,.06,.57,GOLD)
    slab(r,"banquet_top",0,.74,0,1.45,.10,5.2,.16,WOOD)
    quad(r,"marble_runner",(0,.841,0),.42,4.95,"+y",ENAMEL)
    quad(r,"runner_led",(0,.842,0),.015,4.8,"+y",WHITE)
    for s in (-1,1):
        for i in range(5):
            z=(i-2)*.94
            box(r,"chair_seat",s*.79,.47,z,.42,.10,.52,FELT)
            box(r,"chair_back",s*.95,.79,z,.10,.52,.50,WOOD)
            for dz in (-.19,.19):
                box(r,"chair_sled",s*.79,.22,z+dz,.035,.44,.035,STEEL)
            ring(r,"dinner_plate",(s*.45,.845,z),.16,.16,.04,PAPER,sides=8)
            quad(r,"cutlery",(s*.45,.847,z+.23),.17,.018,"+y",GOLD)


def kitchen_island(r):
    slab(r,"island_toe",0,0,-.24,3.45,.13,.95,.08,DARK)
    slab(r,"marble_carcass",0,.13,-.24,3.65,.72,1.08,.06,ENAMEL)
    slab(r,"waterfall_worktop",0,.85,-.20,3.8,.10,1.2,.08,ENAMEL)
    for x in (-1.23,0,1.23):
        face(r,"drawer_gap",x,.51,.302,.018,.57,INK)
        box(r,"drawer_pull",x,.76,.32,.55,.025,.04,STEEL)
    quad(r,"induction_glass",(-.95,.952,-.2),1.2,.80,"+y",INK)
    for z in (-.4,.02):
        ring(r,"induction_zone",(-.95,.954,z),.21,.15,.012,AMBER,sides=10)
    slab(r,"sink_rim",.73,.95,-.2,.86,.015,.60,.08,STEEL)
    quad(r,"sink_well",(.73,.967,-.2),.72,.46,"+y",INK)
    tube(r,"mixer_tap",[(.73,.96,-.51),(.73,1.12,-.51),(.73,1.13,-.28),(.73,1.05,-.28)],.017,STEEL,5)
    box(r,"knife_block",1.47,1.0,-.25,.18,.1,.26,WOOD)
    for x in (1.43,1.50):
        box(r,"chef_handle",x,1.10,-.25,.035,.10,.035,DARK)
    for x in (-1.22,0,1.22):
        drum(r,"barstool_base",x,.53,0,.04,.22,STEEL,8)
        rod(r,"barstool_pedestal",(x,.04,.53),(x,.59,.53),.035,STEEL,6)
        slab(r,"barstool_seat",x,.59,.53,.47,.10,.54,.07,FELT)


def smart_fridge(r):
    cabinet_frame(r,1.6,2.2,.95)
    panel(r,"steel_door",.37,1.13,.43,.75,2.06,.09,.04,STEEL)
    face(r,"wine_glass",-.39,1.18,.46,.64,1.88,GLASS)
    for y in (.3,.65,1.0,1.35,1.70):
        box(r,"wine_shelf",-.39,y,0,.62,.04,.82,WOOD)
        for x in (-.56,-.23):
            rod(r,"wine_bottle",(x,y+.10,-.22),(x,y+.10,.22),.06,LEAF,5)
    face(r,"wine_led",-.72,1.18,.44,.018,1.85,AMBER)
    screen(r,.38,1.65,.482,.40,.58,"mat_screen_menu")
    panel(r,"ice_recess",.38,.87,.483,.40,.44,.012,.04,INK)
    face(r,"ice_indicator",.38,.98,.492,.20,.025,BLUE)
    box(r,"drip_tray",.38,.67,.49,.37,.025,.05,ALLOY)
    for x in (-.06,.06):
        box(r,"long_pull",x,1.2,.50,.025,.73,.035,GOLD)


def armored_limo(r):
    # Niska, wydłużona limuzyna bliskiej przyszłości: lofty przekrojów z przetłoczeniami,
    # nadkola wycięte w progach, przyciemniona kabina typu fastback i aerodynamiczne felgi.
    def body_ring(x, w, sill, belt):
        half=[(w*.90,sill),(w,sill+min(.15,(belt-sill)*.3)),(w,sill+(belt-sill)*.62),
              (w*.97,belt-.035),(w*.86,belt),(w*.42,belt+.03)]
        return [(x,y,z) for z,y in half]+[(x,y,-z) for z,y in reversed(half)]
    stations=[(-2.70,.86,.40,.78),(-2.55,.95,.31,.86),(-2.18,1.0,.25,.90),(-2.0,.99,.56,.90),
              (-1.75,.99,.80,.91),(-1.50,.99,.56,.91),(-1.32,1.0,.22,.91),(-.4,1.0,.21,.91),
              (.6,1.0,.21,.90),(1.38,1.0,.22,.89),(1.55,.99,.56,.88),(1.80,.98,.80,.86),
              (2.05,.97,.56,.83),(2.22,.96,.26,.80),(2.55,.92,.30,.70),(2.70,.84,.36,.60)]
    ba._city_hull(r,"armored_body",[body_ring(*st) for st in stations],ENAMEL)
    box(r,"underbody_tub",0,.38,0,4.2,.40,1.50,DARK)

    def cabin_ring(x, roof, half, belt=.91):
        return [(x,belt,.88),(x,roof-.07,half+.12),(x,roof,half),(x,roof,-half),(x,roof-.07,-half-.12),(x,belt,-.88)]
    cabin=[(-1.95,.95,.50),(-1.35,1.34,.58),(-.55,1.60,.62),(.45,1.63,.62),(1.0,1.52,.60),(1.62,.95,.52)]
    ba._city_hull(r,"tinted_armored_glass",[cabin_ring(*c) for c in cabin],INK)
    ba._city_hull(r,"roof_panel",[[(x,roof+.002,half*.92),(x,roof+.016,half*.70),(x,roof+.016,-half*.70),(x,roof+.002,-half*.92)]
                                  for x,roof,half in cabin[1:5]],ENAMEL)
    for s in (-1,1):
        for (x0,y0,z0),(x1,y1,z1) in (((-.15,.93,.897),(-.12,1.53,.765)),((-1.65,.93,.897),(-1.32,1.27,.72))):
            beam(r,"armoured_pillar",(x0,y0,s*z0),(x1,y1,s*z1),.12,.03,ENAMEL)
        beam(r,"chrome_beltline",(-1.92,.925,s*.885),(1.58,.915,s*.885),.012,.02,GOLD)
        for x in (-1.30,.05):
            quad(r,"door_shut_line",(x,.62,s*1.003),.012,.50,"+z" if s>0 else "-z",DARK)
        for x in (-.70,.70):
            quad(r,"flush_door_handle",(x,.80,s*1.003),.20,.025,"+z" if s>0 else "-z",GOLD)
        quad(r,"amber_side_marker",(2.30,.70,s*.985),.30,.02,"+z" if s>0 else "-z",AMBER)
        box(r,"camera_mirror_stalk",1.25,1.0,s*.98,.10,.04,.12,ENAMEL)
        slab(r,"camera_mirror",1.22,.97,s*1.09,.16,.08,.10,.02,ENAMEL)
        for x in (-1.75,1.80):
            rod(r,"low_profile_tyre",(x,.40,s*.78),(x,.40,s*1.10),.40,RUBBER,12)
            rod(r,"aero_rim",(x,.40,s*1.10),(x,.40,s*1.118),.29,STEEL,10)
            rod(r,"rim_hub",(x,.40,s*1.118),(x,.40,s*1.13),.07,GOLD,6)
            for i in range(5):
                a=i*math.tau/5
                c,d=math.cos(a),math.sin(a)
                e,f=math.cos(a+.45),math.sin(a+.45)
                facet(r,"turbine_vane",[(x+.07*c,.40+.07*d,s*1.121),(x+.27*c,.40+.27*d,s*1.121),
                      (x+.27*e,.40+.27*f,s*1.121)],(0,0,s),DARK)
    quad(r,"front_light_blade",(2.703,.52,0),1.30,.035,"+x",WHITE)
    quad(r,"front_intake",(2.703,.43,0),1.10,.08,"+x",DARK)
    quad(r,"rear_light_blade",(-2.703,.62,0),1.36,.035,"-x",AMBER)
    quad(r,"rear_diffuser",(-2.703,.48,0),1.0,.08,"-x",DARK)
    quad(r,"hood_crease",(2.10,.835,0),.80,.012,"+y",DARK)


def garage_tool_wall(r):
    cabinet_frame(r,3.4,2.2,.45)
    slab(r,"diagnostic_bench",0,.90,0,3.4,.08,.45,.025,STEEL)
    for x in (-1.1,0,1.1):
        panel(r,"drawer_front",x,.49,.21,1.04,.68,.035,.03,ALLOY)
        box(r,"drawer_handle",x,.71,.24,.46,.025,.025,DARK)
    for i in range(12):
        for j in range(3):
            face(r,"peg_hole",(i-5.5)*.25,1.15+j*.28,-.194,.022,.022,INK)
    for i in range(6):
        x=-1.3+i*.27
        box(r,"spanner",x,1.52,-.14,.035,.36,.028,STEEL)
        for s in (-1,1):
            box(r,"spanner_jaw",x+s*.045,1.72,-.14,.025,.09,.028,GOLD)
    screen(r,.95,1.6,-.10,.91,.64)
    box(r,"charge_socket",1.35,.95,.06,.30,.10,.28,DARK)
    tube(r,"coiled_charge_lead",[(1.4,.95,.15),(1.55,.74,.18),(1.36,.35,.17),(1.06,.4,.17),(.98,.7,.17)],.019,INK,5)


def investigation_board_iskra(r):
    panel(r,"walnut_frame",0,.9,0,3.2,1.8,.22,.045,WOOD)
    face(r,"evidence_backing",0,.9,.111,3.03,1.63,DARK)
    box(r,"task_light",0,1.76,.10,2.9,.03,.03,WHITE)
    print_on(r,MAP,-.20,.91,.115,1.05,.88)
    print_on(r,"mat_screen_iskra_board",-.20,.91,.117,1.05,.88)
    positions=[(-1.14,1.28),(-1.10,.48),(.92,1.29),(1.11,.50),(.17,.32)]
    for i,(x,y) in enumerate(positions):
        face(r,"evidence_card",x,y,.12,.43,.49,PAPER)
        face(r,"portrait_background",x,y+.06,.122,.34,.29,INK)
        # Fizyczne portrety-sylwetki pozostają czytelne przed etapem tekstur.
        form_obj = [(x-.10,y-.04,.124),(x+.10,y-.04,.124),(x+.07,y+.06,.124),(x-.07,y+.06,.124)]
        pane(r,"portrait_shoulders",form_obj,ALLOY)
        ring(r,"portrait_head",(x,y+.13,.125),.055,.065,.052,ALLOY,"z",8)
        lettering(r,("WOLAN","MIRA","KURIER","SZRON","BAJT")[i],x,y-.21,.128,.058,INK)
        rod(r,"brass_pin",(x,y+.22,.12),(x,y+.22,.15),.018,GOLD,5)
        target=(-.2+(i%2)*.25,.9,.15)
        rod(r,"evidence_thread",(x,y+.22,.15),target,.006,(AMBER,WHITE,GREEN)[i%3],4)
    lettering(r,"ISKRA",-.20,1.52,.128,.12,WHITE)


def colonel_desk(r):
    slab(r,"cantilever_foot",-.85,0,0,.86,.12,1.20,.10,ENAMEL)
    prism(r,"angled_monolithic_support",[(-1.17,.12),(-.62,.12),(-.3,.72),(-.86,.72)],"z",-.50,.50,STONE)
    slab(r,"walnut_desktop",0,.72,0,3,.12,1.35,.14,WOOD)
    face(r,"amber_desk_seam",0,.77,.676,2.65,.016,AMBER)
    box(r,"brass_return_leg",1.20,.36,-.32,.06,.72,.52,GOLD)
    for i in (-1,0,1):
        x=i*.64
        box(r,"monitor_stalk",x,.88,-.36,.045,.12,.045,STEEL)
        screen(r,x,1.0,-.36+abs(i)*.10,.60,.30,RADAR)
    book(r,-1.06,.84,.2,.47,.035,.35,mat=DARK)
    book(r,-1.01,.875,.2,.43,.025,.32,mat=WOOD)
    drum(r,"colonel_mug",1.05,.35,.84,1.03,.075,STEEL,8)
    ring(r,"mug_handle",(1.15,.94,.35),.055,.06,.018,GOLD,"z",8)
    print_on(r,"mat_label_residence_mug",1.05,.93,.426,.09,.10)
    slab(r,"dagger_display",.65,.84,.1,.38,.04,.20,.03,ENAMEL)
    prism(r,"ceremonial_dagger",[(.50,.91),(.73,.91),(.88,.94),(.73,.96),(.5,.96)],"z",.07,.09,STEEL)
    box(r,"dagger_grip",.44,.935,.08,.12,.045,.045,WOOD)


def bookshelf_wall(r):
    cabinet_frame(r,3.2,2.8,.75,False)
    for y in (.35,1.13,1.91,2.65):
        box(r,"shelf",0,y,0,3,.06,.69,WOOD)
        face(r,"shelf_led",0,y-.032,.28,2.84,.014,WHITE)
    for x in (-.55,.55):
        box(r,"vertical_divider",x,1.5,0,.045,2.3,.67,DARK)
    for row in range(3):
        for i in range(9):
            if (row==1 and i in (3,4)) or (row==2 and i==7):
                continue
            x=(i-4)*.32
            book(r,x,.39+row*.78,0,.20,.46+(i%3)*.07,.48,True,(WOOD,FELT,DARK)[(i+row)%3])
    form(r,"library_artifact",-.15,0,[(1.17,.12,.12,0),(1.35,.20,.15,0),(1.58,.07,.07,0)],GOLD,6)


def holo_globe_stand(r):
    form(r,"octagonal_pedestal",0,0,[(0,.55,.55,0),(.12,.7,.7,0),(.48,.45,.45,0),(.60,.54,.54,0)],ENAMEL,8)
    ring(r,"projector_ring",(0,.61,0),.49,.49,.035,GOLD,sides=12)
    for y,rad in ((.78,.35),(1.1,.50),(1.42,.35)):
        ring(r,"latitude",(0,y,0),rad,rad,.012,AMBER,sides=16)
    for i in range(4):
        obj=ring(r,"meridian",(0,1.1,0),.50,.50,.012,BLUE,"z",16)
        obj.rotation_euler.z=i*math.pi/4
    for i in range(8):
        a=i*math.tau/8
        box(r,"city_sector",.39*math.cos(a),1.1,.39*math.sin(a),.045,.12+(i%3)*.035,.045,AMBER)


def trophy_case_tall(r):
    cabinet_frame(r,2.4,2.4,.85)
    for y in (.36,1.05,1.72):
        box(r,"velvet_shelf",0,y,0,2.17,.06,.70,FELT)
        face(r,"museum_light",0,y-.033,.34,2.08,.012,VIOLET)
    face(r,"glass_front",0,1.37,.40,2.16,1.90,GLASS)
    for x in (-1.07,1.07):
        box(r,"brass_glazing_bead",x,1.4,.41,.025,1.92,.02,GOLD)
    # Historyczna broń jako nieruchomy eksponat z oddzielnym stojakiem.
    box(r,"rifle_receiver",-.12,1.30,.10,.63,.14,.12,ALLOY)
    rod(r,"rifle_barrel",(.19,1.32,.10),(.85,1.32,.10),.025,STEEL,6)
    prism(r,"rifle_stock",[(-.85,1.25),(-.85,1.43),(-.43,1.36),(-.43,1.27)],"z",.04,.16,WOOD)
    box(r,"rifle_grip",0,1.17,.10,.10,.18,.10,DARK)
    prism(r,"rifle_magazine",[(.12,1.26),(.26,1.26),(.29,1.08),(.18,1.04)],"z",.07,.14,DARK)
    rod(r,"rifle_scope",(-.26,1.43,.1),(.12,1.43,.1),.035,STEEL,6)
    for x in (-.55,.55):
        rod(r,"display_support",(x,1.08,.10),(x,1.25,.10),.02,GOLD,5)
    form(r,"historic_helmet",-.45,0,[(1.75,.22,.20,0),(2.04,.24,.21,0),(2.15,.12,.12,0)],ALLOY,8)
    panel(r,"helmet_brow",-.45,1.97,.207,.35,.055,.018,.012,DARK)
    panel(r,"helmet_face_guard",-.45,1.84,.205,.22,.13,.025,.035,ENAMEL)
    for i in range(3):
        x=.2+i*.24
        pane(r,"medal_ribbon",[(x-.05,2.08,.1),(x+.05,2.08,.1),(x,1.91,.1)],FELT)
        ring(r,"medal",(x,1.87,.11),.065,.065,.055,GOLD,"z",6)
    slab(r,"blade_pedestal",0,.40,0,1.1,.08,.42,.06,ENAMEL)
    rod(r,"plasmaBlade_hilt",(-.30,.56,0),(.28,.56,0),.047,STEEL,8)


def armor_display_stand(r):
    # Paradna zbroja na stojaku: segmentowe płyty z przewężeniami w stawach zamiast pojedynczych brył.
    slab(r,"display_plinth",0,0,0,1.6,.15,1.2,.16,ENAMEL)
    face(r,"plinth_amber",0,.09,.601,1.25,.025,AMBER)
    rod(r,"mannequin_stand",(0,.15,-.20),(0,1.15,-.12),.035,STEEL,6)
    for s in (-1,1):
        x=s*.15
        shell(r,"articulated_sabaton",[(.15,.075,.15,.04),(.21,.07,.13,.03),(.29,.055,.07,0)],DARK,6,at=(x,0,0))
        shell(r,"fluted_greave",[(.28,.06,.065,0),(.50,.08,.085,.01),(.74,.07,.075,0)],ALLOY,6,at=(x,0,0))
        shell(r,"knee_cop",[(.72,.075,.08,.02),(.80,.095,.10,.04),(.88,.08,.085,.02)],GOLD,6,at=(x,0,0))
        shell(r,"cuisse",[(.86,.08,.09,0),(1.02,.10,.11,0),(1.16,.115,.12,0)],ENAMEL,6,at=(x,0,0))
        arm=(s*.43,1.70,0)
        shell(r,"layered_pauldron",[(0,.15,.16,0),(.08,.18,.19,0),(.15,.16,.17,0),(.19,.08,.09,0)],GOLD,8,
              at=(s*.40,1.60,0),rot=(0,0,-s*14))
        shell(r,"rerebrace",[(-.40,.065,.07,0),(-.06,.075,.08,0)],ALLOY,6,at=arm,rot=(0,0,s*6))
        shell(r,"elbow_couter",[(-.50,.07,.075,.01),(-.44,.09,.095,.03),(-.38,.075,.08,.01)],ENAMEL,6,at=arm,rot=(0,0,s*6))
        shell(r,"vambrace",[(-.76,.06,.065,.02),(-.50,.07,.075,.02)],ALLOY,8,at=arm,rot=(0,0,s*6))
        shell(r,"gauntlet",[(-.92,.05,.07,.03),(-.84,.07,.08,.03),(-.76,.068,.075,.02)],DARK,6,at=arm,rot=(0,0,s*6))
    shell(r,"tasset_skirt",[(1.08,.25,.17,0),(1.20,.27,.18,0),(1.30,.23,.16,0)],ALLOY,8)
    shell(r,"sculpted_cuirass",[(1.28,.21,.15,0),(1.42,.24,.17,.01),(1.60,.32,.21,.03),(1.76,.35,.21,.02),
          (1.88,.29,.17,0)],ENAMEL,10)
    for y in (1.36,1.44):
        quad(r,"abdomen_lame_line",(0,y,.172),.34,.012,"+z",GOLD)
    pane(r,"chest_chevron",[(-.24,1.70,.218),(0,1.56,.248),(.24,1.70,.218),(0,1.63,.248)],GOLD)
    shell(r,"gorget",[(1.86,.15,.13,0),(1.98,.11,.10,0)],DARK,8)
    shell(r,"visored_helmet",[(1.97,.125,.135,.01),(2.08,.155,.17,.015),(2.20,.155,.165,0),
          (2.30,.115,.125,-.01),(2.35,.05,.06,-.01)],STEEL,10)
    beam(r,"helmet_crest",(0,2.33,-.12),(0,2.355,.10),.03,.02,GOLD)
    face(r,"visor_slit",0,2.12,.181,.15,.03,INK)
    face(r,"gold_brow",0,2.165,.174,.14,.018,GOLD)


def master_bed_king(r):
    # Lewitująca rama, zaokrąglony materac, kołdra opadająca na boki i stopę,
    # pochylone poduchy oraz pikowany kanałami zagłówek.
    box(r,"hidden_foot",0,.09,.1,1.9,.18,1.9,DARK)
    slab(r,"floating_walnut_frame",0,.18,0,2.8,.14,2.6,.10,WOOD)
    face(r,"underbed_led",0,.22,1.301,2.55,.020,WHITE)
    pillow(r,"mattress",2.14,.24,2.16,PAPER,(0,.32,.17),n=8,crown=.94,p=6)

    def drape(z, top, fall):
        xs=[(-1.10,fall),(-1.10,top-.12),(-1.04,top-.03),(-.55,top),(.55,top),(1.04,top-.03),(1.10,top-.12),(1.10,fall)]
        return [(x,y,z) for x,y in xs]
    ba._city_hull(r,"draped_duvet",[drape(-.18,.585,.44),drape(.30,.60,.42),drape(.80,.60,.41),
                                    drape(1.18,.59,.40),drape(1.28,.52,.38)],FELT)
    rod(r,"turned_down_sheet",(-1.08,.60,-.22),(1.08,.60,-.22),.045,PAPER,6)
    for x in (-.80,0,.80):
        quad(r,"duvet_stitch",(x,.602,.55),.009,1.1,"+y",ALLOY)
    for x in (-.55,.55):
        pillow(r,"sleeping_pillow",.86,.17,.52,PAPER,(x,.60,-.92),rot=(58,0,0),n=8,crown=.7)
    for x,turn in ((-.30,8),(.30,-8)):
        pillow(r,"accent_cushion",.50,.13,.36,FELT,(x,.58,-.66),rot=(66,turn,0),n=6,crown=.62,p=3)
    box(r,"walnut_headboard",0,.785,-1.24,2.8,.93,.12,WOOD)
    for i in range(6):
        x=(i-2.5)*.33
        prism(r,"channel_tufted_panel",[(x-.16,-1.18),(x+.16,-1.18),(x+.13,-1.13),(x,-1.11),(x-.13,-1.13)],
              "y",.52,1.18,FELT)
    for x in (-1.22,1.22):
        box(r,"bedside_drawer",x,.455,-.82,.35,.15,.54,ENAMEL)
        face(r,"drawer_pull",x,.47,-.549,.14,.012,GOLD)
        rod(r,"reading_stem",(x,.53,-.92),(x,.87,-.92),.015,STEEL,5)
        form(r,"reading_shade",x,-.92,[(.86,.10,.10,0),(.96,.06,.06,0)],AMBER,6)


def wardrobe_glass(r):
    cabinet_frame(r,3.2,2.4,.85)
    box(r,"shelf_divider",.60,1.2,0,.08,2.14,.70,WOOD)
    rod(r,"clothing_rail",(-1.42,2.10,0),(.48,2.10,0),.025,GOLD,6)
    for i in range(5):
        x=-1.22+i*.35
        pane(r,"coat_hanger",[(x-.15,1.98,0),(x,2.08,0),(x+.15,1.98,0)],GOLD)
        prism(r,"tailored_uniform",[(x-.14,1.98),(x+.14,1.98),(x+.18,1.75),(x+.13,.60),(x-.13,.60),(x-.18,1.75)],"z",-.06,.10,FELT if i%2 else ENAMEL)
        face(r,"uniform_lapel",x,1.75,.101,.028,.35,GOLD)
    for y in (.38,.98,1.58):
        box(r,"accessory_shelf",1.05,y,0,.9,.05,.7,WOOD)
        face(r,"shelf_led",1.05,y+.04,-.30,.83,.015,WHITE)
        for x in (.83,1.22):
            slab(r,"shoe_or_watch_box",x,y+.03,.02,.23,.11,.40,.05,DARK)
    for x in (-.8,.8):
        face(r,"glass_door",x,1.2,.402,1.52,2.15,GLASS)
    for x in (-.045,.045):
        box(r,"door_pull",x,1.2,.421,.018,.5,.025,GOLD)


def sauna_cabin(r):
    cabinet_frame(r,2.8,2.4,2.2)
    for i in range(14):
        box(r,"cedar_back_batten",(i-6.5)*.19,1.2,-1.04,.17,2.15,.04,WOOD)
    for y,z,d in ((.35,.40,.52),(.75,-.30,.72)):
        for j in range(5):
            box(r,"cedar_bench_slat",0,y,z+(j-2)*d/5,2.25,.06,d/5-.012,WOOD)
        box(r,"bench_apron",0,y-.13,z-d*.42,2.25,.20,.05,DARK)
        face(r,"bench_underglow",0,y-.09,z+d*.48,2.12,.015,AMBER)
    face(r,"sauna_glazing",0,1.2,1.07,2.55,2.15,GLASS)
    box(r,"glass_door_stile",.50,1.2,1.08,.025,2.15,.03,GOLD)
    box(r,"cedar_door_pull",.63,1.15,1.10,.04,.43,.04,WOOD)
    form(r,"sauna_heater",-.88,.71,[(.14,.24,.24,0),(.64,.23,.23,0)],DARK,6)
    for i in range(4):
        form(r,"basalt_stone",-.88+(i%2-.5)*.17,.71+(i//2-.5)*.17,[(.64,.11,.10,0),(.75,.08,.07,0)],ALLOY,5)


def interrogation_chair(r):
    slab(r,"bolted_base",0,0,0,1.25,.12,1.35,.12,ALLOY)
    for x in (-.49,.49):
        for z in (-.54,.54):
            drum(r,"anchor_bolt",x,z,.12,.15,.035,STEEL,6)
    prism(r,"raked_support",[(-.35,.12),(.20,.12),(.35,.55),(-.25,.60)],"x",-.19,.19,STEEL)
    cushion(r,0,.53,.12,.64,.12,.65)
    prism(r,"reclined_leather_back",[(-.45,.62),(-.64,1.24),(-.52,1.28),(-.30,.67)],"x",-.33,.33,RUBBER)
    panel(r,"padded_headrest",0,1.34,-.57,.40,.22,.14,.05,RUBBER)
    for s in (-1,1):
        box(r,"arm_support",s*.44,.60,.03,.045,.50,.045,STEEL)
        slab(r,"arm_pad",s*.44,.83,.08,.20,.06,.65,.04,RUBBER)
        box(r,"wrist_band",s*.44,.89,.25,.20,.035,.12,WOOD)
        box(r,"brass_buckle",s*.49,.913,.25,.055,.012,.09,GOLD)
        box(r,"ankle_band",s*.20,.23,.50,.18,.04,.11,WOOD)
        rod(r,"head_sensor_arm",(s*.32,1.2,-.55),(s*.30,1.43,-.40),.018,STEEL,5)
        box(r,"temple_pad",s*.27,1.40,-.4,.07,.08,.08,RUBBER)
    screen(r,.45,1.04,-.32,.34,.24)
    tube(r,"neural_lead",[(.30,1.4,-.42),(.52,1.18,-.50),(.54,.4,-.44),(.2,.2,-.22)],.013,INK,5)


def instrument_trolley(r):
    for x in (-.58,.58):
        for z in (-.26,.26):
            rod(r,"castor",(x-.035,.075,z),(x+.035,.075,z),.075,RUBBER,8)
            box(r,"trolley_post",x,.43,z,.035,.72,.035,STEEL)
    for y in (.24,.77):
        slab(r,"rolled_tray",0,y,0,1.28,.035,.70,.06,STEEL)
        for z in (-.33,.33):
            box(r,"tray_raised_lip",0,y+.04,z,1.20,.05,.02,ALLOY)
    book(r,-.3,.81,-.04,.40,.045,.35,mat=WOOD)
    box(r,"folded_towel",-.22,.29,0,.55,.10,.40,PAPER)
    for i in range(3):
        x=.05+i*.16
        rod(r,"diagnostic_probe",(x,.82,-.17),(x,.82,.14),.012,STEEL,5)
    for x in (.45,.51):
        box(r,"tuning_fork_prong",x,.83,.07,.012,.018,.20,GOLD)
    box(r,"tuning_fork_stem",.48,.83,-.09,.018,.018,.16,GOLD)
    tube(r,"lamp_arm",[(.62,.4,-.28),(.68,.96,-.28),(.37,1.03,-.14)],.016,STEEL,5)
    slab(r,"task_lamp",.28,1.01,-.12,.32,.04,.22,.05,DARK)
    quad(r,"task_diffuser",(.28,1.008,-.12),.27,.17,"-y",WHITE)
    rod(r,"sealed_sample",(.12,.83,.25),(.36,.83,.25),.023,GREEN,6)


def holding_cage_bars(r):
    # Skrzydło otwarte o 180° leży na kracie; przejście 1,25 m mieści się w AABB.
    for x in (-1.95,.6,1.95):
        box(r,"cell_frame",x,1.7,0,.10,3.4,.22,ALLOY)
    for y in (.07,3.33):
        box(r,"frame_rail",0,y,0,4,.14,.22,STEEL)
    for i in range(14):
        x=-1.82+i*.18
        box(r,"vertical_bar",x,1.70,-.025,.032,3.13,.035,STEEL)
    for y in (.17,3.18):
        box(r,"open_leaf_rail",-.025,y,.065,1.25,.07,.06,DARK)
    for x in (-.65,.60):
        box(r,"open_leaf_stile",x,1.675,.065,.045,3.08,.06,DARK)
    for i in range(6):
        box(r,"open_leaf_bar",-.52+i*.18,1.675,.065,.025,2.98,.025,STEEL)
    for y in (.4,2.95):
        rod(r,"cell_hinge",(.60,y-.08,.065),(.60,y+.08,.065),.04,GOLD,6)
    panel(r,"magnetic_lock",.51,1.42,.08,.15,.30,.05,.02,DARK)
    face(r,"lock_state",.51,1.45,.108,.06,.07,AMBER)


def recording_console(r):
    feet(r,2.2,.75,.72)
    slab(r,"recording_worktop",0,.72,0,2.4,.10,.90,.08,ALLOY)
    panel(r,"recorder_chassis",-.68,1.03,-.13,.90,.44,.30,.035,ENAMEL)
    for x in (-.92,-.45):
        rod(r,"reel_disc",(x,1.07,.03),(x,1.07,.055),.16,STEEL,10)
        ring(r,"tape_reel",(x,1.07,.056),.13,.13,.04,WOOD,"z",10)
        for i in range(3):
            a=i*math.tau/3
            face(r,"reel_hole",x+.085*math.cos(a),1.07+.085*math.sin(a),.057,.035,.035,INK)
    face(r,"magnetic_tape",-.68,.98,.059,.43,.009,INK)
    screen(r,.32,1.03,-.10,.72,.43,AUDIO)
    for i in range(5):
        box(r,"mixing_fader",-.2+i*.17,.838,.27,.03,.022,.14,STEEL)
    tube(r,"gooseneck_mic",[(.97,.82,.12),(.97,1.04,.12),(.8,1.18,.12)],.018,STEEL,5)
    rod(r,"microphone_capsule",(.80,1.18,.12),(.70,1.2,.12),.035,INK,8)
    for i in range(3):
        book(r,.9,.82+i*.045,-.25,.33,.04,.23,mat=DARK)


def wine_rack_wall(r):
    cabinet_frame(r,3.2,2.8,.65)
    for y in (.82,1.16,1.50,1.84,2.18,2.52):
        box(r,"bottle_shelf",0,y,0,2.98,.035,.58,WOOD)
        face(r,"cellar_led",0,y-.02,-.28,2.87,.012,AMBER)
    # 126 pełnych sylwetek denek: schowane korpusy w gęstym regale nie potrzebują ścian.
    for row in range(6):
        for col in range(21):
            x,y=(col-10)*.138,.94+row*.34
            pane(r,"recessed_bottle_base",[(x+.055*math.cos(i*math.tau/6),y+.065*math.sin(i*math.tau/6),.305) for i in range(6)],LEAF)
    for x in (-.83,.83):
        # Poziome beczki, każda z wielobocznym klepkowym profilem.
        rod(r,"oak_barrel",(x,.40,-.23),(x,.40,.23),.32,WOOD,8)
        ring(r,"barrel_hoop",(x,.40,.235),.30,.30,.03,STEEL,"z",8)
        for dx in (-.12,0,.12):
            face(r,"barrel_end_stave",x+dx,.40,.236,.009,.48,INK)


def cctv_monitor_wall(r):
    box(r,"video_wall_mount",0,1.2,-.06,4,2.4,.13,STEEL)
    for row in range(3):
        for col in range(3):
            screen(r,(col-1)*1.31,.42+row*.78,.08,1.24,.70,RADAR if (col+row)%2 else STATUS)


def vessel(r, name, x, z, profile, mat, sides=16):
    """Otwarty profil: zewnętrzna ścianka, rant, wnętrze i dno (bez pokrywy)."""
    vertices = [(x+rx*math.cos(i*math.tau/sides), y, z+rz*math.sin(i*math.tau/sides))
                for y,rx,rz in profile for i in range(sides)]
    faces = [(j*sides+i,j*sides+(i+1)%sides,(j+1)*sides+(i+1)%sides,(j+1)*sides+i)
             for j in range(len(profile)-1) for i in range(sides)]
    faces += [tuple(reversed(range(sides))), tuple(range((len(profile)-1)*sides,len(profile)*sides))]
    return surface(r,name,vertices,faces,mat)


def marble_veins(r, x, y, z, w, d):
    for shift in (-.23,.22):
        points = [(x+w*(shift+dx),y,z+d*dz) for dx,dz in ((-.12,-.43),(.02,-.17),(-.04,.09),(.16,.43))]
        for a,b in zip(points,points[1:]):
            beam(r,"fine_stone_vein",a,b,.004,.002,ALLOY)


def bottle(r, x, y, z, h=.3):
    form(r,"bottle",x,z,[(y,.065,.065,0),(y+h*.68,.065,.065,0),
                         (y+h*.79,.025,.025,0),(y+h,.025,.025,0)],LEAF,8)
    face(r,"bottle_label",x,y+h*.38,z+.065,.083,h*.28,PAPER)
    drum(r,"bottle_cap",x,z,y+h*.93,y+h,.027,GOLD,8)


def stem_glass(r, x, y, z):
    drum(r,"glass_foot",x,z,y,y+.009,.055,GLASS,8)
    rod(r,"glass_stem",(x,y+.009,z),(x,y+.11,z),.008,GLASS,6)
    vessel(r,"tasting_bowl",x,z,[(y+.10,.018,.018),(y+.17,.060,.060),
           (y+.24,.045,.045),(y+.24,.039,.039),(y+.17,.052,.052),(y+.12,.014,.014)],GLASS,8)


def dining_chair(r):
    feet(r,.55,.57,.42)
    slab(r,"walnut_seat_shell",0,.40,0,.55,.045,.56,.08,WOOD)
    cushion(r,0,.445,.025,.52,.085,.50)
    for s in (-1,1):
        beam(r,"raked_back_stile",(s*.23,.40,-.21),(s*.26,.94,-.30),.028,.035,WOOD)
        beam(r,"arm_bridge",(s*.27,.66,-.25),(s*.27,.62,.17),.035,.035,WOOD)
        rod(r,"arm_strut",(s*.25,.43,.17),(s*.27,.62,.17),.012,STEEL,6)
    panel(r,"curved_back_shell",0,.80,-.27,.57,.28,.075,.075,WOOD)
    panel(r,"upholstered_back",0,.80,-.223,.50,.21,.045,.06,FELT)
    face(r,"back_welt",0,.79,-.199,.40,.006,ALLOY)


def lounge_armchair(r):
    # Fotel kubełkowy: ciągła orzechowa skorupa przechodzi z oparcia w podłokietniki,
    # wewnątrz tapicerowana wyściółka, baryłkowe siedzisko i obrotowa stopa.
    drum(r,"swivel_disc",0,0,0,.045,.36,STEEL,12)
    drum(r,"swivel_column",0,-.02,.045,.22,.07,GOLD,8,end_radius=.05)
    slab(r,"seat_pan",0,.20,.0,.94,.10,.92,.22,WOOD)

    def path(rx, rz, front):
        arc=[(rx*math.cos(math.radians(a)),.12-rz*math.sin(math.radians(a))) for a in range(0,181,18)]
        return [(rx*.97,front)]+arc+[(-rx*.97,front)]

    def tops(lift, arm):
        return [arm-.02]+[arm+lift*math.sin(math.radians(a))**1.6 for a in range(0,181,18)]+[arm-.02]
    curved_wall(r,"walnut_tub_shell",path(.56,.66,.54),.22,tops(.37,.65),.11,WOOD,crown=.03)
    curved_wall(r,"upholstered_lining",path(.45,.55,.50),.30,tops(.31,.62),.10,FELT,crown=.035)
    crest=[(x,top+.006,z) for (x,z),top in zip(path(.505,.605,.54),tops(.37,.65))]
    tube(r,"brass_piping",crest,.011,GOLD,4)
    pillow(r,"seat_cushion",.70,.17,.84,FELT,(0,.30,.10),n=8)
    quad(r,"seat_welt",(0,.355,.522),.56,.008,"+z",ALLOY)
    pillow(r,"lumbar_pillow",.46,.13,.28,FELT,(0,.62,-.30),rot=(74,0,0),n=6,crown=.62,p=3)


def freestanding_tub(r):
    vessel(r,"sculpted_stone_bath",0,0,[(.03,.76,.36),(.12,.88,.46),(.58,1.10,.60),
           (.72,1.08,.59),(.73,.98,.49),(.59,.94,.45),(.19,.65,.29)],ENAMEL,24)
    drum(r,"drain",0,0,.191,.195,.045,STEEL,10)
    face(r,"overflow_slot",0,.57,-.438,.13,.018,STEEL)
    tube(r,"freestanding_faucet",[(.88,0,-.38),(.88,.81,-.38),(.61,.83,-.38),(.61,.77,-.38)],.026,GOLD,8)
    rod(r,"tap_control",(.88,.67,-.38),(.98,.67,-.38),.014,GOLD,6)
    for x in (-.18,-.06,.06,.18):
        box(r,"bath_bridge_slat",x,.74,0,.10,.025,1.05,WOOD)
    vessel(r,"soap_dish",.06,.2,[(.765,.08,.05),(.79,.09,.06),(.79,.075,.045),(.77,.065,.035)],PAPER,8)


def whisky_bar_counter(r):
    slab(r,"recessed_bar_plinth",0,0,0,2.8,.12,.78,.08,DARK)
    slab(r,"bar_body",0,.12,0,2.9,.84,.82,.08,WOOD)
    for i in range(23):
        box(r,"fluted_walnut_front",(i-11)*.12,.54,.424,.045,.73,.03,ENAMEL)
    slab(r,"marble_bar_top",0,.96,0,3.2,.09,1.05,.14,ENAMEL)
    marble_veins(r,0,1.051,0,3,1)
    face(r,"concealed_bar_led",0,.91,.421,2.78,.018,AMBER)
    rod(r,"brass_footrail",(-1.35,.19,.58),(1.35,.19,.58),.026,GOLD,8)
    for x in (-1.15,1.15):
        rod(r,"footrail_bracket",(x,.19,.4),(x,.19,.58),.018,STEEL,6)
    slab(r,"serving_tray",.65,1.05,0,.7,.025,.48,.05,GOLD)
    bottle(r,.62,1.075,-.08,.33)
    for x in (.40,.84):
        vessel(r,"cut_glass_tumbler",x,.14,[(1.075,.048,.048),(1.20,.055,.055),
               (1.20,.045,.045),(1.09,.04,.04)],GLASS,8)
    book(r,-.85,1.05,0,.46,.025,.32,mat=DARK)


def tactical_gun_cabinet(r):
    cabinet_frame(r,2.2,2.2,.8)
    box(r,"armory_divider",.44,1.1,0,.06,1.94,.63,STEEL)
    for x in (-.78,-.32,.14):
        box(r,"display_mount",x,1.1,-.30,.24,1.6,.04,ALLOY)
        # Stylizowane, zamknięte rekwizyty: bez mechanizmów ani wnętrza.
        panel(r,"inert_carbine_body",x,1.12,.04,.16,.52,.14,.035,STEEL)
        box(r,"carbine_shroud",x,1.61,.04,.075,.47,.08,DARK)
        panel(r,"carbine_stock",x,.73,.04,.20,.27,.11,.04,WOOD)
        beam(r,"angled_grip",(x+.04,1.05,.04),(x+.16,.89,.04),.05,.07,RUBBER)
        for y in (1.31,1.43,1.55):
            face(r,"shroud_vent",x,y,.086,.045,.025,INK)
        box(r,"retaining_clip",x,.94,.13,.26,.035,.035,GOLD)
    for y in (.43,.92,1.41):
        box(r,"supply_shelf",.78,y,0,.55,.04,.58,STEEL)
        slab(r,"sealed_supply_case",.78,y+.02,.04,.40,.18,.36,.035,DARK)
        face(r,"case_latch",.78,y+.12,.221,.08,.05,GOLD)
    face(r,"armory_glass",-.31,1.10,.39,1.42,1.91,GLASS)
    box(r,"door_pull",.32,1.12,.415,.025,.40,.035,STEEL)
    screen(r,.79,1.91,.405,.36,.20)
    face(r,"cabinet_strip",-.32,2.02,-.32,1.40,.018,WHITE)


def interrogation_lamp(r):
    drum(r,"ceiling_canopy",0,0,.55,.63,.17,STEEL,12)
    rod(r,"suspension_stem",(0,.19,0),(0,.55,0),.025,STEEL,8)
    vessel(r,"vented_bell_shade",0,0,[(.22,.11,.11),(.17,.24,.24),(.06,.43,.43),
           (.015,.43,.43),(.015,.38,.38),(.07,.33,.33)],DARK,20)
    drum(r,"opal_diffuser",0,0,.022,.035,.34,WHITE,20)
    for i in range(8):
        a=i*math.tau/8
        rod(r,"shade_rib",(.13*math.cos(a),.20,.13*math.sin(a)),
            (.40*math.cos(a),.07,.40*math.sin(a)),.008,ALLOY,4)


def zen_water_wall(r):
    slab(r,"catch_basin",0,0,.10,2.6,.24,.85,.12,ENAMEL)
    slab(r,"architectural_stone",0,.24,-.22,2.40,2.56,.28,.07,STONE)
    for i in range(9):
        y=.40+i*.25
        box(r,"cascade_ledge",0,y,-.035,2.19,.06,.22,ENAMEL)
        face(r,"falling_water",0,y-.10,.077,2.08,.19,GLASS)
    for x in (-1.14,1.14):
        face(r,"concealed_edge_light",x,1.54,-.07,.018,2.25,AMBER)
    quad(r,"basin_water",(0,.245,.13),2.3,.57,"+y",GLASS)
    for i in range(7):
        x=(i-3)*.30
        form(r,"river_pebble",x,.31,[(.24,.13,.08,0),(.32,.10,.065,0)],ALLOY if i%2 else PAPER,6)


def blade_display_pedestal(r):
    slab(r,"stone_foot",0,0,0,1.2,.10,1.2,.12,ENAMEL)
    slab(r,"fluted_plinth",0,.10,0,.91,.65,.91,.09,WOOD)
    for i in range(7):
        face(r,"plinth_fluting",(i-3)*.115,.42,.456,.014,.54,DARK)
    slab(r,"display_reveal",0,.75,0,1.10,.02,1.10,.08,AMBER)
    slab(r,"display_deck",0,.77,0,1.14,.06,1.14,.10,ENAMEL)
    for x in (-.32,.32):
        rod(r,"cradle",(x,.83,0),(x,1.02,0),.018,GOLD,6)
    rod(r,"plasmaBlade_hilt",(-.48,1.04,0),(-.18,1.04,0),.045,STEEL,8)
    for x in (-.42,-.36,-.30):
        rod(r,"hilt_band",(x-.01,1.04,0),(x+.01,1.04,0),.05,GOLD,8)
    pane(r,"ceremonial_blade",[(-.18,1.01,0),(.43,1.03,0),(.49,1.07,0),(-.18,1.09,0)],ALLOY)
    for z in (-.53,.53):
        face(r,"display_glazing",0,1.14,z,1.06,.62,GLASS)
    for x in (-.53,.53):
        quad(r,"side_glazing",(x,1.14,0),1.06,.62,"+x",GLASS)
    quad(r,"glass_lid",(0,1.45,0),1.06,1.06,"+y",GLASS)
    panel(r,"museum_plaque",0,.89,.54,.34,.09,.018,.012,GOLD)


def coat_closet(r):
    cabinet_frame(r,1.8,2.4,.72)
    box(r,"open_bay_divider",.32,1.2,0,.06,2.12,.59,WOOD)
    panel(r,"reeded_door",.62,1.2,.32,.50,2.10,.07,.025,WOOD)
    for i in range(6):
        face(r,"door_reed",.40+i*.087,1.2,.356,.012,1.98,DARK)
    box(r,"closet_handle",.40,1.13,.38,.018,.32,.025,GOLD)
    rod(r,"coat_rail",(-.74,2.05,0),(.25,2.05,0),.018,GOLD,8)
    for x in (-.56,-.17):
        tube(r,"hanger",[(x-.17,1.90,0),(x,2.01,0),(x+.17,1.90,0),(x-.17,1.90,0)],.009,GOLD,5)
        prism(r,"long_coat",[(x-.13,1.90),(x+.13,1.90),(x+.18,1.67),(x+.14,.65),(x-.14,.65),(x-.18,1.67)],"z",-.06,.06,FELT)
        face(r,"coat_lapel",x,1.69,.061,.023,.30,ALLOY)
    box(r,"shoe_shelf",-.25,.32,0,1.03,.035,.56,WOOD)
    for x in (-.55,-.33):
        slab(r,"shoe",x,.34,.08,.15,.10,.33,.06,DARK)
    face(r,"rail_light",-.25,2.22,-.28,1,.018,WHITE)


def dining_credenza(r):
    feet(r,2.9,.65,.20)
    slab(r,"walnut_case",0,.20,0,3,.62,.72,.06,WOOD)
    for x in (-.99,0,.99):
        panel(r,"inset_door",x,.51,.37,.94,.53,.025,.025,WOOD)
        face(r,"finger_recess",x,.73,.385,.62,.018,INK)
    slab(r,"stone_top",0,.82,0,3.08,.055,.80,.06,ENAMEL)
    marble_veins(r,0,.876,0,3,.75)
    face(r,"lower_light",0,.215,.364,2.75,.012,AMBER)
    for y in (.88,.895,.91):
        drum(r,"stacked_porcelain",-.95,.02,y,y+.012,.21,PAPER,12)
    form(r,"crystal_decanter",.82,-.04,[(.875,.10,.10,0),(1.08,.12,.12,0),(1.14,.035,.035,0),(1.22,.035,.035,0)],GLASS,8)
    drum(r,"decanter_stopper",.82,-.04,1.22,1.27,.055,GOLD,8)
    for x in (.43,1.16):
        stem_glass(r,x,.875,.12)


def drone_charging_dock(r):
    slab(r,"charging_plinth",0,0,0,1.7,.14,1.2,.16,ENAMEL)
    box(r,"dock_spine",0,.72,-.43,.30,1.2,.22,STEEL)
    for y in (.33,.94):
        slab(r,"landing_shelf",0,y,0,1.52,.055,.94,.12,DARK)
        ring(r,"charge_target",(0,y+.058,0),.36,.27,.018,AMBER, sides=16)
        form(r,"patrol_drone_shell",0,0,[(y+.08,.19,.16,0),(y+.19,.25,.20,0),(y+.27,.13,.12,0)],ENAMEL,8)
        for x in (-.48,.48):
            rod(r,"drone_arm",(0,y+.16,0),(x,y+.16,0),.025,STEEL,6)
            ring(r,"ducted_rotor",(x,y+.18,0),.20,.20,.04,STEEL,sides=12)
            rod(r,"rotor_blade",(x-.15,y+.18,0),(x+.15,y+.18,0),.012,ALLOY,4)
        face(r,"optical_sensor",0,y+.17,.203,.09,.035,WHITE)
    screen(r,0,1.44,-.27,.42,.23)
    for x in (-.62,.62):
        face(r,"charge_status",x,.08,.59,.15,.02,GREEN)


def ev_charger_pillar(r):
    slab(r,"charger_foot",0,0,0,.72,.10,.57,.10,ENAMEL)
    panel(r,"charger_pillar",0,.82,0,.48,1.44,.32,.09,STEEL)
    panel(r,"glass_control_face",0,1.21,.17,.39,.49,.035,.04,INK)
    screen(r,0,1.28,.191,.30,.28)
    face(r,"charge_light",0,.52,.162,.018,.65,AMBER)
    tube(r,"looped_charge_cable",[(.23,1.10,0),(.42,.94,.03),(.46,.25,.03),(.32,.14,.07),
         (.13,.22,.11),(.15,.69,.16),(.28,.96,.16)],.027,RUBBER,8)
    beam(r,"holstered_connector",(.28,.96,.16),(.22,1.13,.16),.065,.085,ENAMEL)
    for i in range(5):
        face(r,"lower_vent",-.10,.26+i*.04,.163,.08,.012,INK)


def floor_drain_grate(r):
    for x in (-.67,.67):
        box(r,"grate_frame",x,.03,0,.06,.06,1.4,STEEL)
    for z in (-.67,.67):
        box(r,"grate_frame",0,.03,z,1.28,.06,.06,STEEL)
    for i in range(15):
        box(r,"drain_bar",(i-7)*.085,.04,0,.025,.04,1.28,ALLOY)
    for z in (-.42,0,.42):
        box(r,"cross_support",0,.015,z,1.28,.03,.025,STEEL)
    for x in (-.67,.67):
        for z in (-.60,.60):
            drum(r,"countersunk_screw",x,z,.058,.06,.016,DARK,6)


def foyer_console(r):
    for x in (-.78,.78):
        prism(r,"sculptural_console_leg",[(x-.20,0),(x+.20,0),(x+.07,.78),(x-.07,.78)],"z",-.20,.20,STONE)
    slab(r,"floating_drawer",0,.74,0,2,.15,.48,.075,WOOD)
    slab(r,"stone_console_top",0,.89,0,2.10,.05,.55,.06,ENAMEL)
    face(r,"drawer_gap",0,.81,.241,.012,.10,INK)
    face(r,"concealed_console_led",0,.745,.242,1.75,.012,AMBER)
    marble_veins(r,0,.941,0,2,.5)
    vessel(r,"ceramic_vase",-.66,0,[(.94,.09,.09),(1.10,.15,.15),(1.26,.07,.07),
           (1.26,.055,.055),(1.11,.12,.12),(.96,.07,.07)],PAPER,12)
    for dx,h in ((-.12,1.65),(.06,1.77),(.15,1.54)):
        rod(r,"decorative_branch",(-.66,1.20,0),(-.66+dx,h,.02),.009,WOOD,5)
        pane(r,"branch_leaf",[(-.66+dx,h-.15,.02),(-.51+dx,h-.08,.02),(-.59+dx,h-.02,.04)],LEAF)
    vessel(r,"key_bowl",.64,0,[(.94,.12,.09),(.98,.19,.14),(1.01,.19,.14),(1.01,.17,.12),(.95,.10,.07)],GOLD,12)


def kitchen_cabinet_bank(r):
    cabinet_frame(r,3.6,2.4,.68)
    for x in (-1.18,1.18):
        panel(r,"tall_walnut_door",x,1.2,.30,1.08,2.08,.06,.025,WOOD)
        box(r,"recessed_pull",x-.38,1.19,.34,.018,.63,.018,STEEL)
        for y in (.72,1.73):
            face(r,"joinery_seam",x,y,.331,1.02,.012,INK)
    for y in (.58,1.29):
        panel(r,"oven_surround",0,y,.29,1.11,.64,.12,.035,STEEL)
        face(r,"oven_window",0,y-.06,.351,.91,.39,INK)
        box(r,"oven_handle",0,y+.16,.39,.75,.028,.05,GOLD)
        for x in (-.35,.35):
            rod(r,"oven_dial",(x,y+.25,.35),(x,y+.25,.37),.035,ALLOY,8)
        face(r,"oven_indicator",0,y+.25,.352,.21,.025,AMBER)
    box(r,"open_niche_back",0,1.93,-.25,1.14,.57,.04,ENAMEL)
    box(r,"niche_shelf",0,1.66,0,1.14,.035,.56,WOOD)
    face(r,"niche_led",0,2.16,-.22,1.03,.015,WHITE)
    for x in (-.3,0,.3):
        form(r,"storage_jar",x,0,[(1.68,.10,.10,0),(1.92,.10,.10,0)],PAPER,10)
        drum(r,"jar_lid",x,0,1.92,1.95,.105,WOOD,10)


def luxury_watch_case(r):
    feet(r,1.5,.67,.65)
    slab(r,"watch_drawer",0,.61,0,1.65,.14,.78,.07,WOOD)
    slab(r,"velvet_tray",0,.75,0,1.55,.025,.68,.04,FELT)
    for x in (-.50,0,.50):
        cushion(r,x,.775,0,.32,.075,.36)
        box(r,"watch_strap",x,.856,0,.065,.012,.27,DARK)
        ring(r,"watch_bezel",(x,.87,0),.067,.067,.012,GOLD,sides=12)
        drum(r,"watch_dial",x,0,.86,.866,.053,INK,12)
        beam(r,"watch_hand",(x,.872,0),(x+.031,.872,.025),.005,.003,PAPER)
    for z in (-.37,.37):
        face(r,"watch_case_glass",0,.97,z,1.61,.40,GLASS)
    for x in (-.805,.805):
        quad(r,"case_side",(x,.97,0),.74,.40,"+x",GLASS)
        rod(r,"case_edge",(x,.77,-.37),(x,1.17,-.37),.012,GOLD,5)
    quad(r,"case_lid",(0,1.17,0),1.61,.74,"+y",GLASS)
    face(r,"drawer_pull",0,.69,.391,.48,.015,GOLD)
    face(r,"case_led",0,.79,-.35,1.44,.012,WHITE)


def marble_vanity(r):
    for x in (-1.12,1.12):
        slab(r,"vanity_pier",x,0,-.07,.30,.70,.58,.04,WOOD)
    slab(r,"floating_vanity",0,.38,0,2.72,.39,.69,.06,WOOD)
    for x in (-.68,.68):
        face(r,"drawer_recess",x,.68,.346,1.20,.018,INK)
    slab(r,"marble_counter",0,.77,0,2.8,.06,.75,.05,ENAMEL)
    for x in (-.71,.71):
        vessel(r,"carved_basin",x,.04,[(.83,.25,.19),(.96,.39,.27),(.99,.39,.27),
               (.99,.35,.23),(.86,.21,.15)],PAPER,16)
        drum(r,"basin_drain",x,.04,.861,.864,.027,GOLD,8)
        tube(r,"basin_mixer",[(x,.83,-.28),(x,1.12,-.28),(x,1.12,-.05),(x,1.06,-.05)],.018,GOLD,6)
    panel(r,"mirror_back",0,1.63,-.34,2.65,.94,.05,.10,DARK)
    face(r,"mirror_surface",0,1.63,-.309,2.52,.81,ALLOY)
    face(r,"mirror_glaze",0,1.63,-.307,2.52,.81,GLASS)
    for x in (-1.24,1.24):
        face(r,"mirror_light",x,1.63,-.305,.025,.69,WHITE)
    face(r,"vanity_underglow",0,.40,.347,2.5,.015,AMBER)
    box(r,"folded_hand_towel",0,.85,.10,.30,.04,.32,FELT)


def oneway_mirror(r):
    panel(r,"recessed_mirror_frame",0,1,0,3.2,2,.18,.065,STEEL)
    face(r,"smoked_silver_backing",0,1,.091,2.99,1.79,ALLOY)
    face(r,"oneway_glazing",0,1,.093,2.99,1.79,GLASS)
    for x in (-1.53,1.53):
        face(r,"concealed_side_diffuser",x,1,.094,.015,1.75,WHITE)
    for x in (-1.1,1.1):
        box(r,"glazing_clip",x,.095,.095,.11,.04,.025,DARK)
    face(r,"lower_reveal",0,.058,.093,2.9,.012,INK)


def security_console(r):
    for x in (-1.15,1.15):
        panel(r,"console_pedestal",x,.40,-.1,.40,.8,.75,.09,STEEL)
        for y in (.24,.31,.38):
            face(r,"pedestal_vent",x,y,.276,.24,.015,INK)
    outline=[(-1.6,-.56),(-1.34,-.70),(1.34,-.70),(1.6,-.56),(1.6,.30),
             (1.25,.65),(.70,.48),(-.70,.48),(-1.25,.65),(-1.6,.30)]
    prism(r,"curved_control_desk",outline,"y",.78,.87,ENAMEL)
    for x,z in ((-1.02,-.20),(0,-.35),(1.02,-.20)):
        rod(r,"monitor_arm",(x,.87,z-.10),(x,1.10,z-.10),.025,STEEL,6)
        screen(r,x,1.13,z,.88,.44,RADAR)
        slab(r,"key_deck",x,.873,z+.40,.68,.018,.22,.025,DARK)
        for j in range(3):
            quad(r,"keyboard_row",(x,.893,z+.34+j*.055),.57,.012,"+y",ALLOY)
    tube(r,"console_headset",[(1.28,.88,.22),(1.32,1.03,.22),(1.49,1.03,.22),(1.54,.88,.22)],.015,STEEL,6)
    for x in (1.28,1.54):
        box(r,"ear_cup",x,.89,.22,.055,.10,.08,RUBBER)
    vessel(r,"monitoring_mug",-.52,.23,[(.87,.045,.045),(1.01,.055,.055),(1.01,.044,.044),(.89,.035,.035)],PAPER,10)
    ring(r,"mug_handle",(-.45,.94,.23),.035,.045,.012,PAPER,"z",8)
    print_on(r,"mat_label_residence_mug",-.52,.94,.286,.07,.08)


def tasting_island(r):
    for x in (-1.05,1.05):
        slab(r,"oak_trestle",x,0,0,.36,.78,1.15,.09,WOOD)
        face(r,"trestle_inlay",x,.39,.576,.025,.61,GOLD)
    box(r,"trestle_stretcher",0,.24,0,2.12,.12,.12,STEEL)
    slab(r,"tasting_counter",0,.78,0,3.4,.085,1.6,.15,ENAMEL)
    marble_veins(r,0,.866,0,3.3,1.5)
    slab(r,"oak_serving_board",0,.866,0,1.30,.025,.44,.09,WOOD)
    bottle(r,-.33,.891,0,.35)
    form(r,"wide_decanter",.32,0,[(.891,.12,.12,0),(.96,.19,.16,0),(1.05,.07,.06,0),(1.14,.04,.04,0)],GLASS,12)
    for x,z in ((-1.1,.38),(1.1,.38),(-1.1,-.38),(1.1,-.38)):
        stem_glass(r,x,.866,z)
    book(r,.75,.866,-.32,.31,.015,.24,mat=PAPER)


def wine_barrel_rack(r):
    for x in (-1.13,1.13):
        box(r,"rack_upright",x,.825,0,.10,1.65,1.0,STEEL)
    for y in (.08,.86):
        box(r,"rack_crossbar",0,y,.40,2.4,.09,.09,WOOD)
        box(r,"rear_crossbar",0,y,-.40,2.4,.09,.09,WOOD)
    for x in (-.56,.56):
        for y in (.45,1.23):
            # Obrót profilu zachowuje klepkowy, wybrzuszony przekrój beczki.
            before=set(r.children)
            form(r,"oak_barrel",0,0,[(-.47,.30,.30,0),(-.32,.34,.34,0),
                 (0,.37,.37,0),(.32,.34,.34,0),(.47,.30,.30,0)],WOOD,12)
            bpy.context.view_layer.update()
            transform=Matrix.Translation(ba._city_point((x,y,0))) @ Matrix.Rotation(math.pi/2,4,"X")
            for obj in set(r.children)-before:
                obj.matrix_world=transform @ obj.matrix_world
            for z,rad in ((-.40,.325),(.40,.325),(-.17,.36),(.17,.36)):
                ring(r,"barrel_hoop",(x,y,z),rad,rad,.024,STEEL,"z",12)
            for dx in (-.14,0,.14):
                face(r,"end_stave",x+dx,y,.472,.008,.49,INK)
            rod(r,"barrel_bung",(x,y,.472),(x,y,.495),.035,GOLD,8)
    face(r,"rack_light",0,.09,.449,2.14,.015,AMBER)


def side_table(r):
    drum(r,"stone_base",0,0,0,.055,.30,ENAMEL,20)
    for s in (-1,1):
        beam(r,"offset_table_support",(s*.15,.055,0),(s*.08,.48,0),.04,.08,GOLD)
    drum(r,"walnut_table_edge",0,0,.48,.51,.38,WOOD,24)
    drum(r,"stone_tabletop",0,0,.51,.54,.37,ENAMEL,24)
    marble_veins(r,0,.541,0,.60,.60)
    book(r,-.06,.54,0,.31,.025,.25)


def arc_floor_lamp(r):
    drum(r,"weighted_marble_base",-.52,0,0,.09,.32,ENAMEL,20)
    arc=[(-.52+1.16*(i/20)**2,
          1.12*(1-i/20)**2+4.70*(i/20)*(1-i/20)+1.78*(i/20)**2,0) for i in range(21)]
    tube(r,"arched_brass_stem",[(-.52,.09,0)]+arc,.022,GOLD,8)
    vessel(r,"spun_metal_shade",.64,0,[(1.79,.08,.08),(1.69,.24,.24),(1.56,.29,.29),
           (1.55,.27,.27),(1.67,.21,.21)],ENAMEL,20)
    drum(r,"warm_lamp_diffuser",.64,0,1.56,1.57,.245,WHITE,20)
    drum(r,"foot_switch",-.52,.20,.09,.11,.025,STEEL,8)


def table_lamp(r):
    drum(r,"lamp_foot",0,0,0,.035,.18,ENAMEL,16)
    form(r,"sculpted_walnut_stem",0,0,[(.035,.08,.08,0),(.15,.11,.11,0),(.37,.045,.045,0)],WOOD,12)
    drum(r,"brass_collar",0,0,.34,.39,.051,GOLD,12)
    vessel(r,"opal_shade",0,0,[(.38,.25,.25),(.60,.14,.14),(.63,.07,.07),
           (.61,.06,.06),(.58,.12,.12),(.39,.23,.23)],PAPER,20)
    drum(r,"shade_diffuser",0,0,.381,.386,.23,WHITE,20)
    rod(r,"pull_chain",(.13,.15,0),(.13,.38,0),.005,GOLD,5)


def nightstand(r):
    for x in (-.22,.22):
        box(r,"nightstand_sled",x,.06,0,.025,.12,.42,STEEL)
    slab(r,"nightstand_case",0,.12,0,.64,.42,.50,.065,WOOD)
    for y in (.23,.43):
        panel(r,"drawer_front",0,y,.252,.57,.17,.025,.02,WOOD)
        face(r,"finger_pull",0,y+.04,.266,.22,.012,INK)
    slab(r,"nightstand_top",0,.54,0,.68,.04,.54,.07,ENAMEL)
    marble_veins(r,0,.581,0,.60,.46)
    ring(r,"wireless_charge_inlay",(.13,.582,0),.085,.085,.006,GOLD,sides=12)
    box(r,"resting_tablet",-.12,.59,0,.14,.014,.23,DARK)
    face(r,"drawer_led",0,.135,.251,.50,.008,AMBER)


def bar_stool(r):
    for x in (-.22,.22):
        for z in (-.22,.22):
            beam(r,"tapered_stool_leg",(x*1.2,0,z*1.2),(x,.70,z),.028,.028,STEEL)
    ring(r,"footrest",(0,.28,0),.26,.26,.022,GOLD,sides=12)
    slab(r,"stool_shell",0,.70,0,.52,.045,.49,.07,WOOD)
    cushion(r,0,.745,.02,.47,.08,.43)
    for x in (-.21,.21):
        beam(r,"low_back_stile",(x,.72,-.20),(x,.98,-.25),.025,.025,WOOD)
    panel(r,"low_wrap_back",0,.95,-.24,.50,.17,.065,.05,WOOD)
    panel(r,"stool_back_pad",0,.95,-.201,.43,.12,.025,.035,FELT)


def tv_acoustic_wall(r):
    box(r,"acoustic_backing",0,1.35,-.08,3.6,2.7,.10,FELT)
    for i in range(27):
        box(r,"walnut_acoustic_fin",(i-13)*.131,1.35,0,.045,2.7,.08,WOOD)
    panel(r,"ultrathin_display",0,1.65,.09,2.45,1.38,.055,.035,ENAMEL)
    face(r,"dark_display_glass",0,1.65,.12,2.35,1.28,INK)
    face(r,"standby_mark",1.08,1.03,.121,.025,.008,AMBER)
    slab(r,"floating_media_drawer",0,.28,.12,2.80,.23,.48,.05,ENAMEL)
    face(r,"media_drawer_seam",0,.40,.361,.012,.17,INK)
    panel(r,"soundbar",0,.59,.13,1.80,.12,.13,.04,STEEL)
    for x in (-.70,0,.70):
        face(r,"speaker_grille",x,.59,.196,.26,.055,INK)
    face(r,"media_underglow",0,.29,.362,2.55,.012,WHITE)


def ficus_planter(r):
    vessel(r,"concrete_planter",0,0,[(0,.25,.25),(.46,.35,.35),(.52,.36,.36),
           (.52,.32,.32),(.40,.30,.30)],STONE,14)
    drum(r,"soil",0,0,.40,.41,.31,INK,10)
    trunk=[Vector(p) for p in ((0,.40,0),(-.05,.80,.02),(.03,1.20,-.01),(-.01,1.55,.01),(.02,1.74,0))]
    tube(r,"ficus_trunk",[tuple(p) for p in trunk],.028,WOOD,6)
    # Gałęzie w spirali; szerokie, sfałdowane liście opadają na zewnątrz zamiast sterczeć jak kolce.
    for i in range(8):
        a=i*2.4+.3
        h=.74+i*.115
        out=Vector((math.cos(a),0,math.sin(a)))
        lower,upper=next((p,q) for p,q in zip(trunk,trunk[1:]) if p.y<=h<=q.y)
        start=lower.lerp(upper,(h-lower.y)/(upper.y-lower.y))
        reach=.40-i*.02
        mid=start+out*reach*.55+Vector((0,.10,0))
        tip=start+out*reach+Vector((0,.17,0))
        tube(r,"ficus_branch",[tuple(start),tuple(mid),tuple(tip)],.012,WOOD,4)
        for j,t in enumerate((.22,.45,.66,.86,1.0)):
            p=(start.lerp(mid,t*2) if t<.5 else mid.lerp(tip,(t-.5)*2))
            sway=(-1)**(i+j)*(.95-.15*(j%2))
            heading=out*.9+out.cross(Vector((0,1,0)))*sway*(0 if t==1 else 1)+Vector((0,.35 if t==1 else .08,0))
            leaf(r,tuple(p),tuple(heading),.29-.03*(t==1),.19,droop=.55,roll=sway*16,name="fiddle_leaf")
    for k in range(5):
        a=k*math.tau/5+.4
        leaf(r,tuple(trunk[-1]),(math.cos(a)*.6,1,math.sin(a)*.6),.26,.17,droop=.75,roll=12,name="crown_leaf")


def abstract_sculpture(r):
    slab(r,"sculpture_plinth",0,0,0,.76,.68,.76,.075,STONE)
    slab(r,"plinth_top",0,.68,0,.80,.035,.80,.08,ENAMEL)
    rod(r,"sculpture_anchor",(0,.715,0),(0,.93,0),.035,GOLD,8)
    for j in range(2):
        points=[]
        for i in range(19):
            a=i*math.tau/18
            points.append((.39*math.cos(a),1.28+.49*math.sin(a),.17*math.sin(a*2+j*math.pi)+j*.045))
        tube(r,"interlocking_bronze_loop",points,.045,GOLD if j==0 else STEEL,6)
    face(r,"sculpture_caption",0,.59,.381,.28,.055,GOLD)


def ottoman(r):
    drum(r,"recessed_ottoman_foot",0,0,0,.065,.32,STEEL,16)
    form(r,"rounded_upholstery",0,0,[(.065,.37,.37,0),(.13,.43,.43,0),(.37,.43,.43,0),(.43,.36,.36,0)],FELT,20)
    ring(r,"upholstery_piping",(0,.39,0),.413,.413,.007,ALLOY,sides=20)
    for x in (-.11,.11):
        drum(r,"tuft_button",x,0,.431,.434,.012,DARK,6)
    box(r,"leather_carry_tab",.432,.25,0,.012,.10,.09,WOOD)


def decor_shelf(r):
    for x in (-.85,.85):
        box(r,"open_shelf_upright",x,1.1,-.05,.045,2.2,.40,STEEL)
    for y in (.12,.66,1.20,1.74,2.18):
        slab(r,"walnut_shelf",0,y,0,1.9,.04,.50,.045,WOOD)
    for x in (-.35,.35):
        box(r,"asymmetric_divider",x,1.47,-.05,.035,.50,.40,GOLD)
    for i in range(5):
        book(r,-.63+i*.13,.70,-.02,.10,.29+(i%3)*.04,.26,True,DARK if i%2 else WOOD)
    vessel(r,"shelf_ceramic",.55,0,[(.16,.11,.11),(.37,.16,.16),(.52,.06,.06),
           (.52,.045,.045),(.38,.13,.13),(.18,.08,.08)],PAPER,10)
    for i in range(3):
        book(r,-.50,.16+i*.055,.02,.40,.045,.31,mat=WOOD if i%2 else DARK)
    ring(r,"objet_ring",(.05,1.45,0),.16,.17,.032,GOLD,"z",12)
    slab(r,"objet_base",.05,1.24,0,.22,.035,.16,.02,ENAMEL)
    panel(r,"photo_frame",-.54,1.98,-.03,.28,.35,.035,.02,GOLD)
    face(r,"photo_silhouette",-.54,1.98,-.01,.22,.28,INK)
    bottle(r,.58,1.78,0,.32)
    face(r,"shelf_light",0,2.165,-.18,1.67,.012,WHITE)


# Pierwsza partia: dosłowny kontrakt §4.1; nie zależy od kamery podglądu.
CATALOG = {
    forest_glass_facade: ((4,4.8,.36),380,(.45,.3,1)),
    interior_door_frame: ((4,3.6,.28),420,(.45,.3,1)),
    glass_balustrade: ((4,1.1,.16),260,(.4,.3,1)),
    elevator_cab: ((2.6,3,2.6),860,(.6,.28,1)),
    elevator_shaft_door: ((3.2,3.2,.34),480,(.35,.2,1)),
    elevator_call_panel: ((.42,1.4,.2),320,(.5,.3,1)),
    fireplace_column: ((2.8,9.6,1.8),940,(.65,.23,1)),
    chandelier_linear: ((3.6,.45,.9),380,(.4,-.8,1)),
    recessed_led_strip: ((3,.25,.4),180,(.4,-.8,1)),
    indoor_pool_basin: ((6,.45,14),680,(.7,1,1)),
    pool_lounger: ((.95,.85,2.1),420,(.85,.65,1)),
    winter_garden_planter: ((2.6,1.65,1),760,(.6,.4,1)),
    biometric_arch: ((3.4,2.7,1.2),520,(.6,.3,1)),
    bonsai_pedestal: ((1.6,1.75,1.6),820,(.6,.4,1)),
    luxury_sofa_l: ((3.8,.95,2.4),780,(.65,.75,1)),
    coffee_table_marble: ((2.2,.55,1.2),360,(.55,.7,1)),
    grand_piano_holo: ((2.2,1.45,2.6),980,(.75,.7,1)),
    wall_art_triptych: ((3.6,1.8,.16),340,(.20,.15,1)),
    dining_table_long: ((2,1.05,5.2),1120,(.7,.8,1)),
    kitchen_island: ((3.8,1.15,1.6),860,(.7,.7,1)),
    smart_fridge: ((1.6,2.2,.95),620,(.6,.35,1)),
    armored_limo: ((5.4,1.65,2.3),1240,(1,.6,1)),
    garage_tool_wall: ((3.4,2.2,.45),680,(.4,.25,1)),
    investigation_board_iskra: ((3.2,1.8,.22),740,(.15,.12,1)),
    colonel_desk: ((3,1.15,1.35),880,(.55,.65,1)),
    bookshelf_wall: ((3.2,2.8,.75),760,(.5,.3,1)),
    holo_globe_stand: ((1.4,1.6,1.4),640,(.5,.4,1)),
    trophy_case_tall: ((2.4,2.4,.85),840,(.4,.25,1)),
    armor_display_stand: ((1.6,2.35,1.2),960,(.5,.3,1)),
    master_bed_king: ((2.8,1.25,2.6),680,(.65,.70,1)),
    wardrobe_glass: ((3.2,2.4,.85),740,(.4,.25,1)),
    sauna_cabin: ((2.8,2.4,2.2),820,(.55,.4,1)),
    interrogation_chair: ((1.25,1.45,1.35),960,(.6,.4,1)),
    instrument_trolley: ((1.4,1.05,.75),720,(.6,.6,1)),
    holding_cage_bars: ((4,3.4,.22),540,(.4,.2,1)),
    recording_console: ((2.4,1.25,.9),780,(.5,.45,1)),
    wine_rack_wall: ((3.2,2.8,.65),880,(.4,.25,1)),
    cctv_monitor_wall: ((4,2.4,.25),440,(.25,.18,1)),
}

# Partia 2: jawne wymiary z §3.5; pozostałe dobrane do skali mebli w willi.
# Niezależny kontrakt walidacji: artifacts/models/residence/batch2-specs.json.
BATCH2 = {
    dining_chair: ((.62,.96,.66),520,(.7,.5,1)),
    lounge_armchair: ((1.12,1.02,1.08),700,(.75,.55,1)),
    freestanding_tub: ((2.2,.85,1.2),980,(.65,.9,1)),
    whisky_bar_counter: ((3.2,1.42,1.2),1100,(.6,.6,1)),
    tactical_gun_cabinet: ((2.2,2.2,.8),1120,(.3,.25,1)),
    interrogation_lamp: ((.86,.63,.86),620,(.5,-.65,1)),
    zen_water_wall: ((2.6,2.8,.85),760,(.5,.4,1)),
    blade_display_pedestal: ((1.2,1.45,1.2),700,(.55,.55,1)),
    coat_closet: ((1.8,2.4,.72),760,(.4,.3,1)),
    dining_credenza: ((3.08,1.27,.80),1120,(.5,.55,1)),
    drone_charging_dock: ((1.7,1.6,1.2),980,(.65,.55,1)),
    ev_charger_pillar: ((.9,1.6,.57),760,(.65,.3,1)),
    floor_drain_grate: ((1.4,.06,1.4),480,(.5,1.2,1)),
    foyer_console: ((2.1,1.77,.55),760,(.5,.4,1)),
    kitchen_cabinet_bank: ((3.6,2.4,.68),1000,(.4,.3,1)),
    luxury_watch_case: ((1.65,1.17,.78),980,(.5,.8,1)),
    marble_vanity: ((2.8,2.1,.75),1100,(.5,.6,1)),
    oneway_mirror: ((3.2,2,.18),240,(.25,.2,1)),
    security_console: ((3.2,1.35,1.4),1120,(.6,.7,1)),
    tasting_island: ((3.4,1.1,1.6),1240,(.55,.75,1)),
    wine_barrel_rack: ((2.4,1.65,1.1),1240,(.5,.35,1)),
    side_table: ((.76,.57,.76),700,(.5,.75,1)),
    arc_floor_lamp: ((1.80,2,.64),980,(.4,.3,1)),
    table_lamp: ((.5,.63,.5),760,(.5,.4,1)),
    nightstand: ((.68,.60,.54),480,(.6,.7,1)),
    bar_stool: ((.56,1.04,.58),560,(.7,.5,1)),
    tv_acoustic_wall: ((3.6,2.7,.55),760,(.4,.3,1)),
    ficus_planter: ((1.25,1.90,1.25),1000,(.6,.4,1)),
    abstract_sculpture: ((.90,1.82,.8),1100,(.65,.35,1)),
    ottoman: ((.88,.44,.86),420,(.6,.7,1)),
    decor_shelf: ((1.9,2.22,.5),980,(.4,.35,1)),
}
CATALOG.update(BATCH2)


def fit_dimensions(root, size):
    """Zastosuj końcowe metry do geometrii; root i grupy drzwi zachowują skalę 1."""
    bpy.context.view_layer.update()
    meshes = [o for o in root.children_recursive if o.type == "MESH"]
    points = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    span = hi-lo
    target = Vector((size[0],size[2],size[1]))
    origin = Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    for obj in meshes:
        inv = obj.matrix_world.inverted()
        for vertex in obj.data.vertices:
            p = obj.matrix_world @ vertex.co-origin
            vertex.co = inv @ Vector(tuple(p[i]*target[i]/span[i] for i in range(3)))
    return tuple(round(target[i]/span[i], 3) for i in (0, 2, 1))


def export(builder, preview):
    name = "res_"+builder.__name__
    ba.reset_scene()
    root = ba._port_root(name)
    materials()
    palette = {WOOD:"594532",FELT:"323c50",LEAF:"385846",ENAMEL:"20252e",GOLD:"b19458",STONE:"56606b",WHITE:"fff1d6"}
    for mat,tint in palette.items():
        ba.PALETTE[mat] = ((*color(tint),1), .8 if mat==WHITE else None)
        shader = ba.material(mat).node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*color(tint),1)
        if mat==WHITE:
            shader.inputs["Emission Color"].default_value = (*color(tint),1)
            shader.inputs["Emission Strength"].default_value = .8
    ba.material(GLASS).use_backface_culling = False
    builder(root)
    size,limit,direction = CATALOG[builder]
    groups = [o for o in root.children if o.type=="EMPTY"]
    for group in groups:
        group.parent = None
    finish_glazing(root)
    ba._port_merge(root,{})
    for group in groups:
        group.parent = root
    stretch = fit_dimensions(root,size)
    triangles = sum(len(p.vertices)-2 for o in root.children_recursive if o.type=="MESH" for p in o.data.polygons)
    if triangles>limit:
        raise ValueError(f"{name}: {triangles} > {limit} tri")
    output = REPO/"public/assets/models/city"/(name+".glb")
    ba.export_glb(root,str(output),animations=False)
    print(f"[residence] {name}: {triangles} tri, {output.stat().st_size} bytes, scale XYZ {stretch}",flush=True)
    if preview:
        bpy.context.view_layer.update()
        for group in groups:
            for child in list(group.children):
                world = child.matrix_world.copy()
                child.parent = root
                child.matrix_world = world
            bpy.data.objects.remove(group,do_unlink=True)
        def view(xyz):
            return (-ba._city_point(xyz)).to_track_quat("-Z","Y")
        root.rotation_mode = "QUATERNION"
        root.rotation_quaternion = view((.35,.27,1)) @ view(direction).inverted()
        studio(root,REPO/"artifacts/models/residence"/(name+".png"))
    return {"model":name,"triangles":triangles,"bytes":output.stat().st_size,"size":size,"budget":limit}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--only",nargs="+",choices=["res_"+b.__name__ for b in CATALOG])
    parser.add_argument("--no-preview",action="store_true")
    parser.add_argument("--batch2",action="store_true",help="Eksportuj wyłącznie 31 nowych modeli")
    opts = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    report = []
    for builder in CATALOG:
        if opts.batch2 and builder not in BATCH2:
            continue
        if not opts.only or "res_"+builder.__name__ in opts.only:
            report.append(export(builder,not opts.no_preview))
    if not opts.only and not opts.batch2:
        target = REPO/"artifacts/models/residence/manifest.json"
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
