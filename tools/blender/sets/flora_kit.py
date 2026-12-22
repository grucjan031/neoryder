"""Rośliny dla zestawów map: liście, korzenie i świecące strąki. Import: `from flora_kit import *`."""
from map_kit import *  # noqa: F403

BARK, TRUNK, FRAME, SHELL = "mat_bio_bark", "mat_bio_trunk", "mat_bio_frame", "mat_bio_white"
LEAF, LEAF_D, LEAF_L, LEAF_B = ["mat_bio_leaf"+n for n in ("", "_dark", "_lime", "_blue")]
PETAL, GOLD, MOSS, PANEL = "mat_bio_petal", "mat_bio_petal_gold", "mat_run25_moss", "mat_run25_wall"
STEEL, INK = "mat_mtr_steel", "mat_mtr_black"
LEAVES = (LEAF_D, LEAF, LEAF_D, LEAF_L, LEAF_B, LEAF)


def leaf(r, a, b, w, mat=LEAF, fold=.18, droop=.03):
    # Liść załamany na nerwie: pięć przekrojów, czubek opada.
    (x, y, z), (u, v, t) = a, b
    dx, dy, dz = u-x, v-y, t-z
    n = (dx*dx+dz*dz)**.5
    if n < .02:
        px, pz = w*.62, 0
    else:
        px, pz = -dz/n*w*.62, dx/n*w*.62
    rows = []
    for q, k, lift in ((0, .1, 0), (.22, .78, .7), (.5, 1, .9), (.8, .62, .3), (1, .05, -.6)):
        cx, cy, cz = x+dx*q, y+dy*q+lift*droop, z+dz*q
        rows.append([(cx-px*k, cy+fold*w*k, cz-pz*k), (cx, cy, cz), (cx+px*k, cy+fold*w*k, cz+pz*k)])
    blanket(r, "lisc", rows, mat, .006)


def root(r, pts, q0, q1, mat=TRUNK, sides=7):
    """Korzeń zwężający się wzdłuż łamanej wygładzonej Catmull-Romem."""
    fine = []
    p = [pts[0]]+list(pts)+[pts[-1]]
    for i in range(1, len(p)-2):
        for s in range(4):
            t = s/4
            fine.append(tuple(.5*(2*p[i][k]+(p[i+1][k]-p[i-1][k])*t+(2*p[i-1][k]-5*p[i][k]+4*p[i+1][k]-p[i+2][k])*t*t
                              + (3*p[i][k]-p[i-1][k]-3*p[i+1][k]+p[i+2][k])*t**3) for k in range(3)))
    fine.append(tuple(pts[-1]))
    n = len(fine)-1
    rings = []
    for i, c in enumerate(fine):
        a, b = fine[max(0, i-1)], fine[min(n, i+1)]
        d = [b[k]-a[k] for k in range(3)]
        m = sum(v*v for v in d)**.5 or 1
        d = [v/m for v in d]
        up = (0, 1, 0) if abs(d[1]) < .85 else (1, 0, 0)
        s = [d[1]*up[2]-d[2]*up[1], d[2]*up[0]-d[0]*up[2], d[0]*up[1]-d[1]*up[0]]
        m = sum(v*v for v in s)**.5 or 1
        s = [v/m for v in s]
        u = [s[1]*d[2]-s[2]*d[1], s[2]*d[0]-s[0]*d[2], s[0]*d[1]-s[1]*d[0]]
        q = q0+(q1-q0)*i/n
        q *= 1+.13*sin(i*2.1)
        rings.append([tuple(c[k]+q*(cos(tau*j/sides)*s[k]+sin(tau*j/sides)*u[k]) for k in range(3)) for j in range(sides)])
    loft(r, "korzen", rings, mat)
    return fine


def pod(r, x, y, z, s, glow=GREEN):
    # Świecący strąk w łupinie.
    form(r, "pak", x, z, [(y-s, s*.1, s*.1, 0), (y-s*.4, s*.5, s*.5, 0), (y+s*.3, s*.55, s*.55, 0), (y+s, s*.06, s*.06, 0)], glow, 8)
    for i in range(3):
        a = tau*i/3+x
        leaf(r, (x+.3*s*cos(a), y+s*.9, z+.3*s*sin(a)), (x+.75*s*cos(a), y-s*.5, z+.75*s*sin(a)), s*.7, LEAF_D, .1, 0)
