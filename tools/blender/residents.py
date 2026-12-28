"""Mieszkańcy Kamiennej: własna głowa, włosy, nakrycie i rekwizyty każdej postaci.
Układ lokalny kości: +Y w górę, +Z w przód (jak glTF). Węzły: `<id>__head`, `__lids`, `__mouth`, `__lip`,
`__chest`, `__garb` (duże elementy stroju, widoczne z daleka), `__hand_r`, `__hand_l`. Nazwa materiału niesie kolor (`c_rrggbb`, `skin_rrggbb`) albo rolę (`mat_npc_accent`,
`mat_npc_outer`).
blender -b --factory-startup --python-exit-code 1 -P tools/blender/residents.py -- [--cast dolna|mapy] [--only mira,hela] [--sheet plik.png]
"""
import random
import sys
from math import acos, atan2, cos, pi, sin, sqrt, tau
from pathlib import Path

import bpy
import mathutils
import numpy as np

sys.dont_write_bytecode = True
REPO = Path(__file__).resolve().parents[2]
OUT = REPO/"public/assets/models/npc_residents.glb"
ACCENT, OUTER = "accent", "outer"
INK, DARK, STEEL, BRASS, LEATHER = "17151a", "262b36", "6d737b", "8a6a3a", "4a3426"
CREAM, WHITE, CLOTH = "b8a98c", "cfc4b0", "3a3f4c"

nodes = {}   # nazwa -> {"pivot":(x,y,z), "prims":{mat:[verts,faces]}}
CUR = None   # id postaci


def add(node, mat, verts, faces):
    n = nodes.setdefault(f"{CUR}__{node}", {"pivot": (0, 0, 0), "prims": {}})
    v, f = n["prims"].setdefault(mat, ([], []))
    base = len(v)
    v.extend(tuple(map(float, p)) for p in verts)
    f.extend(tuple(base+i for i in q) for q in faces)


def norm(v):
    v = np.asarray(v, float)
    return v/max(1e-9, np.linalg.norm(v))


def rot(axis, ang):
    return np.array(mathutils.Matrix.Rotation(ang, 3, axis))


def ell(node, mat, c, r, seg=14, rings=9, m=None, keep=None):
    if np.isscalar(r):
        r = (r, r, r)
    vs, idx = [], {}
    for i in range(rings+1):
        p = pi*i/rings
        for j in range(seg):
            t = tau*j/seg
            d = np.array([sin(p)*sin(t), cos(p), sin(p)*cos(t)])
            idx[i, j] = len(vs)
            q = d*np.array(r)
            vs.append((m@q if m is not None else q)+np.array(c))
    fs = []
    for i in range(rings):
        for j in range(seg):
            q = [idx[i, j], idx[i+1, j], idx[i+1, (j+1) % seg], idx[i, (j+1) % seg]]
            if keep is None or keep(sum(np.array(vs[k]) for k in q)/4-np.array(c)):
                fs.append(q)
    add(node, mat, vs, fs)


def cap(node, mat, c, r, d, lim, seg=16, rings=6, m=None):
    """Wycinek sfery wokół kierunku d do cosinusa `lim`."""
    d = norm(d)
    u = norm(np.cross(d, (1, 0, 0) if abs(d[0]) < .9 else (0, 0, 1)))
    w = np.cross(d, u)
    vs, fs = [np.array(c)+d*np.array(r)], []
    amax = acos(lim)
    for i in range(1, rings+1):
        a = amax*i/rings
        for j in range(seg):
            t = tau*j/seg
            q = d*cos(a)+(u*cos(t)+w*sin(t))*sin(a)
            vs.append(np.array(c)+q*np.array(r))
    for j in range(seg):
        fs.append((0, 1+j, 1+(j+1) % seg))
        for i in range(rings-1):
            a, b = 1+i*seg+j, 1+i*seg+(j+1) % seg
            fs.append((a, a+seg, b+seg, b))
    add(node, mat, vs, fs)


def tube(node, mat, pts, rad, seg=6, flat=1., out=None, close=False):
    """Rura po punktach; `rad` liczba albo lista; `flat` spłaszcza w kierunku `out` (wektor albo lista)."""
    P = [np.asarray(p, float) for p in pts]
    n = len(P)
    R = [rad]*n if np.isscalar(rad) else [float(np.interp(i/(n-1), np.linspace(0, 1, len(rad)), rad)) for i in range(n)]
    vs, fs = [], []
    prev = None
    for i in range(n):
        t = norm(P[(i+1) % n]-P[i-1]) if close else norm(P[min(n-1, i+1)]-P[max(0, i-1)])
        o = out[i] if isinstance(out, list) else out
        if o is None:
            o = prev if prev is not None else ((0, 0, 1) if abs(t[2]) < .9 else (0, 1, 0))
        o = np.asarray(o, float)
        o = norm(o-t*np.dot(o, t))
        prev = o
        s = np.cross(t, o)
        for j in range(seg):
            a = tau*j/seg
            vs.append(P[i]+(o*cos(a)*flat+s*sin(a))*max(R[i], 1e-5))
    for i in range(n if close else n-1):
        k = (i+1) % n
        for j in range(seg):
            fs.append((i*seg+j, i*seg+(j+1) % seg, k*seg+(j+1) % seg, k*seg+j))
    if not close:
        fs += [tuple(reversed(range(seg))), tuple((n-1)*seg+j for j in range(seg))]
    add(node, mat, vs, fs)


def box(node, mat, c, s, m=None, bevel=.12):
    x, y, z = (v/2 for v in s)
    b = min(x, y, z)*bevel*2
    vs = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                vs += [(sx*x, sy*(y-b), sz*(z-b)), (sx*(x-b), sy*y, sz*(z-b)), (sx*(x-b), sy*(y-b), sz*z)]
    bm = [np.array(v) if m is None else m@np.array(v) for v in vs]
    import bmesh
    B = bmesh.new()
    for v in bm:
        B.verts.new(v+np.array(c))
    r = bmesh.ops.convex_hull(B, input=B.verts)
    B.verts.index_update()
    add(node, mat, [v.co[:] for v in B.verts], [[v.index for v in f.verts] for f in B.faces])
    B.free()


def ring(c, R, axis="z", n=18, a0=0, a1=tau, ry=None):
    out = []
    ry = ry or R
    full = abs(a1-a0-tau) < 1e-6
    for i in range(n if full else n+1):
        a = a0+(a1-a0)*i/n
        p, q = R*cos(a), ry*sin(a)
        out.append(np.array(c)+np.array({"z": (p, q, 0), "y": (p, 0, q), "x": (0, q, p)}[axis]))
    return out


def smooth(x, a, b):
    t = min(1, max(0, (x-a)/(b-a)))
    return t*t*(3-2*t)


def shade(hexa, k):
    return "%02x%02x%02x" % tuple(min(255, max(0, round(int(hexa[i:i+2], 16)*k))) for i in (0, 2, 4))


class Head:
    """Głowa z profili przód/tył/szerokość; rzeźba twarzy to przesunięcia w Z, więc `S(x, y)` jest analityczne."""

    def __init__(s, skin="8f6f5c", w=1., jaw=1., chin=1., nose=1., nosew=1., cheek=1., brow=1., lip=1., long=1., age=0., eye=1., hook=0.):
        s.skin, s.w, s.p = "skin_"+skin, w, dict(nose=nose, nosew=nosew, cheek=cheek, brow=brow, lip=lip, eye=eye, hook=hook, age=age)
        s.tone = skin
        SKIN[CUR] = skin
        s.long = long
        ys = np.array([-.05, -.03, -.016, -.006, .004, .016, .034, .056, .082, .11, .14, .165])
        fine = np.linspace(-.05, .165, 216)

        def prof(v):
            q = np.interp(fine, ys, v)
            k = np.exp(-np.linspace(-2, 2, 13)**2)
            return np.convolve(np.pad(q, 6, mode="edge"), k/k.sum(), "valid")
        s.fine = fine
        s.pw = prof([.046, .046, .046, .046*jaw+.002, .046*jaw, .053*jaw, .062*jaw, .068, .0725, .0755, .0775, .078])*w
        s.pf = prof([.03, .032, .045, .072*chin, .083*chin, .087*chin, .085, .087, .091, .092, .094, .0955])
        s.pb = prof([.062, .06, .06, .06, .06, .062, .066, .076, .09, .1, .107, .109])

    def prof(s, y):
        if y > .165:
            t = min(1, (y-.165)/.088)
            k = sqrt(max(0, 1-t**2.1))
            return .078*s.w*k, .0955*sqrt(max(0, 1-t**2.4)), .109*k
        return tuple(float(np.interp(y, s.fine, p)) for p in (s.pw, s.pf, s.pb))

    def D(s, x, y):
        p, g = s.p, lambda dx, dy, a, b: np.exp(-(dx/a)**2-(dy/b)**2)
        ax = abs(x)
        d = -.0125*g(ax-.031, y-.128, .017, .0125)
        d += .0065*p["brow"]*g(ax-.028, y-.149, .024, .0075)
        d += .006*p["cheek"]*g(ax-.046, y-.098, .017, .014)
        d -= .004*(p["age"]+.3)*g(ax-.047, y-.066, .013, .016)
        top, tip = .144, .087
        if y < top:
            k = smooth(y, tip-.013, tip-.002) if y < tip else 1
            h = (.004+.021*((top-y)/(top-tip))**(1.15-.3*p["hook"]) if y >= tip else .025)*p["nose"]
            h += p["hook"]*.006*np.exp(-((y-.118)/.012)**2)
            sx = (.0072+.0045*min(1, max(0, (top-y)/(top-tip))))*p["nosew"]
            d += h*k*np.exp(-(ax/sx)**2)
        d += .011*p["nose"]*g(ax-.0115*p["nosew"], y-.0855, .0068, .0065)
        d += .0045*p["lip"]*g(x, y-.059, .02, .005)+.006*p["lip"]*g(x, y-.0455, .017, .005)
        d -= .003*g(x, y-.036, .018, .004)
        d += .006*g(x, y-.016, .016, .011)
        return float(d)

    def P(s, a, y, off=0.):
        w, f, b = s.prof(y)
        n = 2.25 if y < .165 else 2.08
        ca, sa = cos(a), sin(a)
        x = w*np.sign(sa)*abs(sa)**(2/n)
        z = (f if ca > 0 else -b)*abs(ca)**(2/n)
        if ca > 0:
            z += s.D(x, y)*smooth(ca, 0, .35)
        p = np.array([x, y, z])
        if off:
            # Normalna przybliżona: poziomo od osi, przy ciemieniu coraz bardziej w górę.
            t = min(1, max(0, (y-.15)/.1))
            nrm = norm((x/max(w, .02)**1.2*.12, t**1.6*1.3+.02, z/max(f if ca > 0 else b, .02)**1.2*.12))
            p = p+nrm*off
        return p

    def S(s, x, y):
        w, f, _ = s.prof(y)
        n = 2.25 if y < .165 else 2.08
        q = max(0, 1-(abs(x)/w)**n)
        return f*q**(1/n)+s.D(x, y)*smooth(sqrt(q), 0, .35)

    def rows(s, lo=-.05, step=.0056):
        top = [.165+.088*sin(pi/2*(1-i/9)) for i in range(9)]
        r = list(np.arange(.165, -.0125, -step))+[-.018, -.03, -.05]
        return top+[y for y in r if y >= lo]

    def grid(s, node, mat, off, keep=None, cols=40, lo=-.05, step=.0062):
        ts = [-pi+tau*j/cols for j in range(cols)]
        A = [t-.42*sin(t) for t in ts]
        Y = s.rows(lo, step)
        vs, fs, val = [], [], []
        for y in Y:
            for a in A:
                o = off(a, y) if callable(off) else off
                val.append(o)
                vs.append(s.P(a, y, o))
        for i in range(len(Y)-1):
            for j in range(cols):
                q = (i*cols+j, (i+1)*cols+j, (i+1)*cols+(j+1) % cols, i*cols+(j+1) % cols)
                if keep is None or keep([val[k] for k in q], (A[j]+A[(j+1) % cols])/2 if j < cols-1 else pi, (Y[i]+Y[i+1])/2):
                    fs.append(q)
        if abs(Y[0]-.253) < .002:
            pass
        add(node, mat, vs, fs)

    def cloth(s, node, mat, lo, hi, off, cols=44, rows=14, a0=-pi, a1=pi):
        """Płat nad skórą między krzywymi `lo(a)` i `hi(a)`; brzeg jest gładki, bo siatka idzie za krzywą."""
        full = a1-a0 > tau-1e-6
        n = cols if full else cols+1
        A = [a0+(a1-a0)*j/cols for j in range(n)]
        if full:
            A = [t-.35*sin(t) for t in A]
        vs, fs = [], []
        for i in range(rows+1):
            t = i/rows
            for a in A:
                y0, y1 = lo(a), hi(a)
                k = sin(pi/2*t) if y1 > .25 else t
                y = y0+(y1-y0)*k
                vs.append(s.P(a, y, off(a, y, t)))
        for i in range(rows):
            for j in range(cols):
                k = (j+1) % n
                fs.append((i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j))
        add(node, mat, vs, fs)

    def cloth_open(s, node, mat, gap, off, y0, y1, cols=44, rows=24):
        """Płat z rozcięciem z przodu: kolumny od `gap(y)` do 2π−gap(y)."""
        vs, fs = [], []
        for i in range(rows+1):
            y = y0+(y1-y0)*(sin(pi/2*i/rows) if y1 > .25 else i/rows)
            g = gap(y)
            for j in range(cols+1):
                a = g+(tau-2*g)*j/cols
                a = a-tau if a > pi else a
                vs.append(s.P(a, y, off(a, y)))
        for i in range(rows):
            for j in range(cols):
                k = i*(cols+1)+j
                fs.append((k, k+1, k+cols+2, k+cols+1))
        add(node, mat, vs, fs)

    # --- twarz ---
    def face(s, iris="5a4634", hair="2a1d16", open_=.34, browang=0., browy=.151, browt=1., mouth=.021, smile=0., lipc=None, lashes=.0011, bags=0., ears=1., earc=None, browgap=.011):
        s.grid("head", s.skin, 0)
        dk = "skin_"+shade(s.tone, .82)
        k = s.p["eye"]*1.12
        ex, ey, r = .0315, .127, .0135*k
        ez = s.S(ex, ey)-.0062*k
        s.eye = (ex, ey, ez, r)
        for sx in (-1, 1):
            c = np.array((sx*ex, ey, ez))
            ell("head", "c_"+"c9bfac", c, r, 14, 9, keep=lambda q: q[2] > -.002)
            look = norm((-sx*.06, -.02, 1))
            ell("head", "c_"+iris, c+look*(r*.80), (.0070*k, .0070*k, .0034*k), 12, 6)
            ell("head", "c_0d0b0c", c+look*(r*.97), (.0036*k, .0036*k, .0019*k), 10, 6)
            ell("head", "c_f3ead8", c+look*(r*1.08)+np.array((.0022, .0028, 0))*k, .0011*k, 6, 4)
            cap("head", dk, c, r*1.10, (0, -1, .12), .50, 16, 4)
            if bags:
                tube("head", dk, [(sx*x, ey-.0165-.003*sin(pi*i/5), s.S(x, ey-.0165)+.0012) for i, x in enumerate(np.linspace(.019, .045, 6))], [.0006, .0024*bags, .0006], 5, .6, (0, 0, 1))
        # Powieki górne razem na osi oczu, żeby mrugały jednym obrotem.
        nodes.setdefault(f"{CUR}__lids", {"pivot": (0, ey, ez), "prims": {}})["pivot"] = (0, ey, ez)
        for sx in (-1, 1):
            tilt = norm((sx*browang*.5, 1, 0))
            cap("lids", dk, (sx*ex, 0, 0), r*1.13, tilt, open_, 18, 5)
            A = acos(open_)
            u, w = norm(np.cross(tilt, (1, 0, 0))), (1, 0, 0)
            pts = []
            for i in range(9):
                t = pi*(.08+.84*i/8)
                q = tilt*cos(A)+(np.array(w)*cos(t)-u*sin(t))*sin(A)
                if q[2] < 0:
                    q[2] = -q[2]
                pts.append(np.array((sx*ex, 0, 0))+q*r*1.15)
            tube("lids", "c_"+INK, pts, [.0004, lashes, .0004], 5)
        # Brwi.
        for sx in (-1, 1):
            pts = []
            for i in range(6):
                t = i/5
                x = browgap+t*.040
                y = browy+.006*sin(pi*min(1, t*1.15))-.004*t+browang*(.5-t)*.022
                pts.append((sx*x, y, s.S(x, y)+.0022))
            tube("head", "c_"+hair, pts, [.0016*browt, .0036*browt, .0030*browt, .0006], 6, .65, (0, 0, 1))
        # Usta: ciemna szczelina (skaluje się przy mówieniu), warga górna stała, dolna opada.
        my = .0525
        s.my = my
        lc = "c_"+(lipc or shade(s.tone, .74))
        mz = s.S(0, my)
        nodes.setdefault(f"{CUR}__mouth", {"pivot": (0, my, mz), "prims": {}})["pivot"] = (0, my, mz)
        M = lambda x: smile*(x/mouth)**2*.006
        pts = [(x, M(x), s.S(x, my+M(x))-mz+.0004) for x in np.linspace(-mouth, mouth, 11)]
        tube("mouth", "c_2a1414", pts, [.0006, .0017, .0019, .0017, .0006], 6, 1.3, (0, 0, 1))
        up = [(x, my+.0038-.0014*np.exp(-(x/.004)**2)+M(x)-.0036*(abs(x)/mouth)**2, s.S(x, my+.004+M(x))+.0004) for x in np.linspace(-mouth, mouth, 13)]
        tube("head", lc, up, [.0005, .0026, .0032, .0026, .0005], 6, .8, (0, 0, 1))
        nodes.setdefault(f"{CUR}__lip", {"pivot": (0, my, mz), "prims": {}})["pivot"] = (0, my, mz)
        lo = [(x, -.0046+M(x)+.0036*(abs(x)/mouth)**2, s.S(x, my-.005+M(x))-mz+.0006) for x in np.linspace(-mouth*.94, mouth*.94, 11)]
        tube("lip", lc, lo, [.0005, .0033, .0040, .0033, .0005], 6, .85, (0, 0, 1))
        for sx in (-1, 1):
            ell("head", "c_"+shade(s.tone, .35), (sx*.0085*s.p["nosew"], .0785, s.S(.0085, .083)-.001), (.0036*s.p["nosew"], .0018, .004), 8, 5)
            if ears:
                s.ear(sx, ears)
        a = s.p["age"]
        if a > .3:
            for sx in (-1, 1):
                s.ink([(sx*.0185, .082), (sx*.026, .070), (sx*.0295, .056), (sx*.029, .046)], .0011*a)
                s.ink([(sx*.051, .131), (sx*.058, .134)], .0008*a)
                s.ink([(sx*.051, .126), (sx*.058, .124)], .0008*a)
                s.ink([(sx*.019, .112), (sx*.030, .108), (sx*.040, .111)], .0008*a)
        if a > .6:
            for y in (.178, .188):
                s.ink([(-.03, y), (-.012, y+.002), (.012, y+.002), (.03, y)], .0008*a)
            s.ink([(-.004, .152), (-.005, .163)], .0009*a)
            s.ink([(.005, .151), (.004, .161)], .0009*a)

    def ink(s, pts, w=.0009, col=None, off=.0006):
        q = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            q += [(x0+(x1-x0)*i/3, y0+(y1-y0)*i/3) for i in range(3)]
        q.append(pts[-1])
        tube("head", "c_"+(col or shade(s.tone, .45)), [(x, y, s.S(x, y)+off) for x, y in q], [w*.3, w, w*.3], 5, .7, (0, 0, 1))

    def patch(s, x0, y0, rx, ry, col, off=.0012, jag=0., seed=1):
        """Plama przylegająca do skóry (sadza, bandaż, blizna szersza)."""
        rnd = random.Random(seed)
        n, vs, fs = 16, [(x0, y0, s.S(x0, y0)+off)], []
        for k in (.5, 1):
            for i in range(n):
                q = k*(1-jag*rnd.random())
                x, y = x0+rx*q*cos(tau*i/n), y0+ry*q*sin(tau*i/n)
                vs.append((x, y, s.S(x, y)+(off if k < 1 else .0002)))
        for i in range(n):
            j = (i+1) % n
            fs += [(0, 1+i, 1+j), (1+i, 1+n+i, 1+n+j, 1+j)]
        add("head", "c_"+col, vs, fs)

    def ear(s, sx, k):
        w = s.prof(.115)[0]
        c = np.array((sx*(w+.001), .117, -.006))
        o = norm((sx, 0, .35))
        m = rot("Y", -sx*.42)@rot("X", -.12)
        ell("head", s.skin, c+np.array((sx*.003, 0, -.002)), (.006, .021*k, .0125*k), 10, 8, m)
        arc = [c+m@np.array((sx*.0075, .021*k*sin(t), .0125*k*cos(t))) for t in np.linspace(.35, 5.2, 14)]
        tube("head", s.skin, arc, [.0022, .0036, .003, .0042], 6)
        ell("head", "skin_"+shade(s.tone, .6), c+m@np.array((sx*.0082, -.001, .003)), (.002, .008*k, .0055*k), 8, 6, m)

    # --- włosy ---
    def shell(s, col, line, thick=.012, ridge=26, amp=.3, soft=.02, mat=None, top=.2528, cols=48, rows=15):
        """Włosy jako skorupa nad skórą. `line`: [(|a|, y)] linia włosów; `top` ścina ciemię pod czapką."""
        xa, ya = zip(*line)

        def lo(a):
            return min(top-.004, float(np.interp(abs(a), xa, ya))+.0022*sin(a*23)+.0016*sin(a*41+1))

        def off(a, y, t):
            c = smooth(y, lo(a)-soft*.25, lo(a)+soft)*(smooth(-y, -top-.001, -top+.012) if top < .25 else 1)
            h = thick(a, y) if callable(thick) else thick
            return -.0015+c*h*(1+amp*(sin(a*ridge+y*30)*.6+sin(a*ridge*.43+1.7+y*55)*.4))
        s.cloth("head", mat or "c_"+col, lo, lambda a: top, off, cols, rows)

    def curls(s, col, line, n=120, off=.02, r=(.013, .02), top=.2528, seed=9):
        """Loki: kulki rozłożone równomiernie (spirala) nad linią włosów."""
        rnd = random.Random(seed)
        xa, ya = zip(*line)
        for i in range(n):
            a = (i*2.39996) % tau-pi
            lo = float(np.interp(abs(a), xa, ya))
            y = lo+(top-lo)*sin(pi/2*((i+.5)/n)**.85)
            ell("head", "c_"+(col if rnd.random() < .7 else shade(col, 1.35)), s.P(a, y, off*rnd.uniform(.8, 1.2)), rnd.uniform(*r), 7, 5)

    def lock(s, col, path, w=.01, flat=.5, n=9, tip=.15, mat=None, base=.55, node="head"):
        """Pasmo po ścieżce [(a, y, odsunięcie)] nad głową albo [(x, y, z)] jako np.array."""
        pts, outs = [], []
        m = len(path)-1
        for i in range(n):
            t = i/(n-1)*m
            k = min(m-1, int(t))
            u = t-k
            p0, p1, p2, p3 = (np.array(path[min(m, max(0, k+d))], float) for d in (-1, 0, 1, 2))
            q = .5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u**3)
            if isinstance(path[0], tuple):
                pt = s.P(q[0], min(q[1], .2525), q[2])
                pts.append(pt)
                outs.append(pt-np.array((0, .1, -.005)))
            else:
                pts.append(q)
                outs.append((0, 0, 1) if abs(q[0]) < .03 else (np.sign(q[0]), 0, .3))
        tube(node, mat or "c_"+col, pts, [w*base, w, w*.8, w*tip], 7, flat, outs)

    def fringe(s, col, n, a0, a1, y0, y1, w=.011, off=.012, seed=3, sweep=0., jit=.012, top=None):
        r = random.Random(seed)
        for i in range(n):
            a = a0+(a1-a0)*i/max(1, n-1)
            if top:
                e = (y0 if n < 2 else y0+(y1-y0)*abs(2*i/(n-1)-1))+r.uniform(-jit, jit)
                s.lock(col, [(a, top, off*.5), (a+sweep*.5, (top+e)/2, off*1.1), (a+sweep, e, off*.45)], w*r.uniform(.85, 1.15), base=.9)
                continue
            s.lock(col, [(a*.35+sweep*.2, .247, off*.7), (a*.75+sweep*.5, .225, off*1.35), (a+sweep*.8, (y0+.235)/2, off*1.4), (a+sweep+r.uniform(-.06, .06), (y0 if n < 2 else y0+(y1-y0)*abs(2*i/(n-1)-1))+r.uniform(-jit, jit), off*.45)], w*r.uniform(.85, 1.15))

    def curtain(s, col, a0, a1, n, y1, w=.013, off=.010, seed=5, flare=0., top=.235, mat=None):
        """Dłuższe włosy: pasma od ciemienia po bokach i z tyłu, od kąta a0 do a1."""
        r = random.Random(seed)
        for i in range(n):
            a = a0+(a1-a0)*i/max(1, n-1)
            y = y1+r.uniform(-.006, .006)
            p = [(a*.9, top, off*.7), (a, .19, off*1.25), (a, .13, off*1.2)]
            y = max(y, -.045)
            p += [(a, (.13+y)/2, off*1.25+flare*.5), (a+r.uniform(-.05, .05), y, off*.6+flare)]
            s.lock(col, p, w*r.uniform(.9, 1.15), .45, 11, .25, mat=mat)

    def beard(s, col, len_=.0, thick=.008, low=.075, side=1.35, tache=True, chin=1., n=11, seed=2, w=.009):
        up = lambda a: float(np.interp(abs(a), [0, .35, .6, .95, side], [.0375, .040, .054, low, low+.045]))

        def off(a, y, t):
            c = smooth(up(a)-y, -.002, .010)*smooth(side-abs(a), -.02, .22)
            return -.001+c*thick*(1+.25*sin(a*34)+.15*sin(a*19+y*90))
        s.cloth("head", "c_"+col, lambda a: -.022, up, off, 40, 12, -side, side)
        r = random.Random(seed)
        if len_ > 0:
            for i in range(n):
                t = 2*i/(n-1)-1
                a = t*1.0
                L = len_*(1-.55*t*t)*r.uniform(.85, 1.1)*chin
                b = s.P(a, .03-.012*abs(t), thick*.8)
                q = s.P(a, .0, thick*1.0)
                e = np.array((q[0]*.62, -.004-L, q[2]*.86+.006))
                s.lock(col, [b, q, (q+e)/2+np.array((0, 0, .004)), e], w, .6, 8, .1, base=.7)
        if tache:
            s.tache(col)

    def tache(s, col, w=.0062, span=.026, drop=.010, curl=0., up=.0665):
        for sx in (-1, 1):
            p = []
            for i in range(7):
                t = i/6
                x = .002+span*t
                y = up-drop*t**1.6+curl*max(0, t-.6)**1.5
                xx = min(x, .05)
                p.append((sx*x, y, s.S(xx, max(.03, y))+.0035))
            tube("head", "c_"+col, p, [w*.6, w, w*.75, w*.12], 7, .75, (0, 0, 1))

    def stubble(s, col, seed=4):
        up = lambda a: float(np.interp(abs(a), [0, .35, .6, .95, 1.3], [.0375, .040, .054, .074, .118]))
        s.cloth("head", "skin_"+col, lambda a: -.012-.01*cos(a), up, lambda a, y, t: .0009, 36, 10, -1.3, 1.3)
        s.cloth("head", "skin_"+col, lambda a: .0605, lambda a: .0725-.012*abs(a), lambda a, y, t: .0009, 16, 3, -.42, .42)

    # --- nakrycia ---
    def hat(s, mat, y0, off, tilt=0., cols=40, rows=11):
        """Skorupa od y0 w górę: czapka, chusta, kask."""
        s.cloth("head", mat, lambda a: y0+tilt*cos(a), lambda a: .2528, lambda a, y, t: off(a, y) if callable(off) else off, cols, rows)

    def band(s, mat, y0, y1, off, tilt=0., th=None, cols=44):
        """Opaska zamknięta wokół głowy (z krawędziami)."""
        vs, fs = [], []
        prof_ = [(y0, 0), (y0, off), (y0+(y1-y0)*.5, off*1.15), (y1, off), (y1, 0)]
        for y, o in prof_:
            for j in range(cols):
                a = tau*j/cols
                vs.append(s.P(a, y+tilt*cos(a), o))
        for i in range(len(prof_)-1):
            for j in range(cols):
                k = (j+1) % cols
                fs.append((i*cols+j, i*cols+k, (i+1)*cols+k, (i+1)*cols+j))
        add("head", mat, vs, fs)

    def visor(s, mat, y, out=.055, half=1.0, drop=.012, off=.008, tilt=0., th=.004, back=False):
        vs, fs, n, m = [], [], 16, 4
        for side in (0, 1):
            for i in range(n+1):
                a = -half+2*half*i/n
                e = s.P(a+(pi if back else 0), y+tilt*cos(a), off)
                d = norm((e[0], 0, e[2]+(-.03 if back else .03)))
                for j in range(m+1):
                    t = j/m
                    L = out*sqrt(max(0, 1-(a/half)**2*.92))*t
                    vs.append(e+d*L+np.array((0, -drop*t*t-(th if side else 0), 0)))
        q = (n+1)*(m+1)
        for i in range(n):
            for j in range(m):
                k = i*(m+1)+j
                fs += [(k, k+1, k+m+2, k+m+1), (q+k, q+k+m+1, q+k+m+2, q+k+1)]
            k = i*(m+1)+m
            fs.append((k, q+k, q+k+m+1, k+m+1))
        add("head", mat, vs, fs)

    def glasses(s, mat, r=.018, th=.0018, lens=None, y=None, z=.0, square=0., arms=True):
        ex, ey, ez, er = s.eye
        ey = ey if y is None else y
        zz = max(ez+er+.004, s.S(.012, ey)-.004)+z
        for sx in (-1, 1):
            c = (sx*.032, ey-.001, zz-.002)
            if square:
                pts = []
                for i in range(24):
                    t = tau*i/24
                    k = (abs(cos(t))**5+abs(sin(t))**5)**(-1/5)
                    pts.append(np.array(c)+np.array((r*k*cos(t), r*.78*k*sin(t), -.006*abs(cos(t))*(1 if cos(t)*sx > 0 else 0))))
            else:
                pts = ring(c, r)
            tube("head", mat, pts, th, 6, close=True)
            if lens:
                vs = [np.array(c)+np.array((0, 0, .001))]+[p+np.array((0, 0, 0)) for p in pts]
                k = len(pts)
                add("head", lens, vs, [(0, 1+i, 1+(i+1) % k) for i in range(k)])
            if arms:
                w = s.prof(.12)[0]
                tube("head", mat, [(sx*(.032+r), ey+.002, zz-.003), (sx*(w+.004), ey+.003, .05), (sx*(w+.005), ey+.001, -.004), (sx*(w+.003), ey-.014, -.016)], th*.9, 5)
        tube("head", mat, [(-.032+r, ey+.002, zz), (0, ey+.005, zz+.002), (.032-r, ey+.002, zz)], th, 6)

    def goggles(s, mat, y=.196, r=.021, lens="mat_npc_accent", tilt=-.02, strap=None):
        s.band(strap or "c_"+DARK, y-.009, y+.009, .010, tilt*.3)
        for sx in (-1, 1):
            x = sx*.028
            z = s.S(abs(x), min(.24, y))+.010
            d = norm((sx*.22, .42, 1))
            c = np.array((x, y, z))
            tube("head", mat, [c-d*.008, c+d*.012], r, 14)
            tube("head", "c_"+shade("6d737b", .8), [c+d*.0115, c+d*.0145], r*.92, 14)
            tube("head", lens, [c+d*.013, c+d*.0155], r*.74, 14)
        z = s.S(0, min(.24, y))+.014
        box("head", mat, (0, y, z+.002), (.018, .008, .012))

    def headphones(s, mat, cup="mat_npc_accent", y=.118, neck=False, mic=False):
        if neck:
            pts = [(.066*cos(t), -.035-.008*sin(t), -.02+.07*sin(t)*-1) for t in np.linspace(-.35, pi+.35, 16)]
            tube("head", mat, pts, .006, 6, 1.2)
            for sx in (-1, 1):
                c = np.array((sx*.058, -.030, .035))
                tube("head", mat, [c, c+np.array((-sx*.004, .004, .022))], .026, 14)
                tube("head", cup, [c+np.array((-sx*.004, .004, .021)), c+np.array((-sx*.005, .005, .025))], .016, 12)
            return
        w = s.prof(y)[0]
        R = w+.016
        pts = [(R*cos(t), y+.004+(.253+.016-y)*sin(t), -.006) for t in np.linspace(0, pi, 20)]
        tube("head", mat, pts, .0052, 6, 1.9, (0, 0, 1))
        for sx in (-1, 1):
            tube("head", "c_"+shade(DARK, 1.35), [(sx*(w-.001), y, -.006), (sx*(w+.012), y, -.006)], .029, 16, 1)
            tube("head", mat, [(sx*(w+.010), y, -.006), (sx*(w+.022), y, -.006)], .025, 16)
            tube("head", cup, [(sx*(w+.021), y, -.006), (sx*(w+.0245), y, -.006)], .015, 14)
        if mic:
            tube("head", mat, [(w+.016, y-.012, .004), (w+.014, .07, .05), (.045, .052, .092), (.022, .05, .108)], .0022, 5)
            ell("head", "c_"+INK, (.018, .05, .109), .0065, 10, 7)


M_ACC, M_OUT = "mat_npc_accent", "mat_npc_outer"
CHEST = (0, 1.322, -.005)  # kość DEF-spine.003 w spoczynku (glTF)
UP = .075                  # detale piersi względem kości: mostek jest nad nią, kołnierz jeszcze wyżej
BODY_COLORS = "3b4254 2f3f66 424856 2c3f63 4a4e5a 4b5040 50463c 383c34 55585c 484052".split()
TORSO = {"none": ["top_shirt"], "vest": ["top_shirt", "over_vest"], "apron": ["top_shirt", "over_apron", "over_apron_strap"],
         "jacket": ["top_jacket"], "hoodie": ["top_hoodie", "top_hoodie_pocket"], "coat": ["top_coat"]}
ARM = (1.449, -.069)       # oś rękawa w pozie T: y, z
_glb = {}


def civilian():
    """Siatki i wagi `npc_civilian.glb` wprost z pliku: detale stroju dostają te same indeksy kości co ubranie."""
    if _glb:
        return _glb
    import json
    import struct
    raw = (REPO/"public/assets/models/npc_civilian.glb").read_bytes()
    n = struct.unpack_from("<I", raw, 12)[0]
    doc, blob = json.loads(raw[20:20+n]), raw[28+n:]
    kinds = {5121: "<u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    sizes = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}

    def read(k):
        a = doc["accessors"][k]
        v = doc["bufferViews"][a["bufferView"]]
        t, w = np.dtype(kinds[a["componentType"]]), sizes[a["type"]]
        o, st = v.get("byteOffset", 0)+a.get("byteOffset", 0), v.get("byteStride") or w*t.itemsize
        return np.stack([np.frombuffer(blob, t, w, o+i*st) for i in range(a["count"])])
    for node in doc["nodes"]:
        if "mesh" not in node or "skin" not in node:
            continue
        for q in doc["meshes"][node["mesh"]]["primitives"]:
            at = q["attributes"]
            w = read(at["WEIGHTS_0"]).astype(float)
            if doc["accessors"][at["WEIGHTS_0"]]["componentType"] == 5121:
                w /= 255
            _glb.setdefault(node["name"], []).append((read(at["POSITION"]).astype(float), read(q["indices"]).reshape(-1, 3), read(at["JOINTS_0"]).astype(int), w))
    return _glb


class Garment:
    """Powierzchnia stroju w pozie T (układ glTF): rzutowanie detali i wagi kości najbliższego trójkąta."""

    def __init__(s, parts):
        from mathutils.bvhtree import BVHTree
        V, F, J, W, b = [], [], [], [], 0
        for part in parts:
            for v, f, jo, w in civilian()[part]:
                V.append(v), F.append(f+b), J.append(jo), W.append(w)
                b += len(v)
        s.V, s.F, s.J, s.W = map(np.concatenate, (V, F, J, W))
        s.tree = BVHTree.FromPolygons(s.V.tolist(), s.F.tolist())

    def cast(s, o, d, far):
        hit = s.tree.ray_cast(mathutils.Vector(o), mathutils.Vector(d), far)[0]
        return None if hit is None else np.array(hit)

    def weights(s, p):
        loc, _, k, _ = s.tree.find_nearest(mathutils.Vector(p))
        tri = s.F[k]
        a, b, c = s.V[tri]
        q = np.array(loc)
        A = np.stack([b-a, c-a], 1)
        uv = np.linalg.lstsq(A, q-a, rcond=None)[0]
        bary = np.clip([1-uv.sum(), *uv], 0, 1)
        acc = {}
        for t, k in zip(tri, bary):
            for jo, w in zip(s.J[t], s.W[t]):
                acc[int(jo)] = acc.get(int(jo), 0)+float(w*k)
        top = sorted(acc.items(), key=lambda e: -e[1])[:4]
        top += [(0, 0.)]*(4-len(top))
        total = sum(w for _, w in top) or 1
        return [j for j, _ in top], [w/total for _, w in top]


_cut = {}


def garment(torso):
    if torso not in _cut:
        _cut[torso] = Garment(TORSO[torso]), Garment(["civ_pants"]), Garment(TORSO[torso]+["civ_pants"])
    return _cut[torso]


class Dress:
    """Detale stroju na klatce piersiowej i plecach (przód: side=1, tył: side=-1)."""

    def __init__(s, torso, shade_):
        s.top, s.pants, s.all = garment(torso)
        s.node = "chest"
        s.torso = torso
        outer, shirt = COLORS.get(CUR, (BODY_COLORS[shade_],)*2)
        s.col = "c_"+outer
        # Kamizelka i fartuch odsłaniają rękawy koszuli.
        s.base, s.arm = outer, shirt if torso in ("vest", "apron", "none") else outer
        FIT[CUR] = s.all
        s.dark, s.light = "c_"+shade(s.base, .55), "c_"+shade(s.base, 1.55)

    def z(s, x, y, side=1):
        hit = s.top.cast((x, y+CHEST[1], side*.8), (0, 0, -side), 2)
        return hit[2]-CHEST[2] if hit is not None else side*.12

    def p(s, x, y, off=.004, side=1):
        y += UP
        return np.array((x, y, s.z(x, y, side)+side*off))

    def wrap(s, mat, rows, cols, at, off=.006, close=True):
        """Płat na walcu (rękaw, nogawka, pas): `at(i/rows, j/cols)` daje punkt i kierunek na zewnątrz."""
        vs, fs = [], []
        n = cols if close else cols+1
        rim = [(0, -.004)]+[(i/rows, off) for i in range(rows+1)]+[(1, -.004)]
        for u, o in rim:
            for j in range(n):
                p, d = at(u, j/cols)
                vs.append(p+d*o-np.array(CHEST))
        for i in range(len(rim)-1):
            for j in range(cols):
                k = (j+1) % n
                fs.append((i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j))
        add(s.node, mat, vs, fs)

    def sleeve(s, side, x0, x1, mat, off=.006, a0=0., a1=tau, rows=2):
        """Opaska albo łata na rękawie między x0 i x1 (m od osi ciała); kąt 0 = przód, π/2 = góra."""
        full = a1-a0 > tau-1e-6

        def at(u, v):
            x, a = side*(x0+(x1-x0)*u), a0+(a1-a0)*v
            d = np.array((0, sin(a), cos(a)))
            c = np.array((x, *ARM))
            h = s.top.cast(c+d*.3, -d, .3)
            return (h if h is not None else c+d*.06), d
        s.wrap(mat, rows, 14 if full else 6, at, off, full)

    def leg(s, side, y0, y1, mat, off=.007, a0=-.9, a1=.9, rows=4):
        """Łata na nogawce; kąt 0 = przód."""
        def at(u, v):
            y, a = y0+(y1-y0)*u, a0+(a1-a0)*v
            d = np.array((sin(a), 0, cos(a)))
            c = np.array((side*.095, y, 0))
            h = s.pants.cast(c+d*.3, -d, .3)
            return (h if h is not None else c+d*.07), d
        s.wrap(mat, rows, 6, at, off, False)

    def belt(s, y, h, mat, off=.007, buckle="c_"+BRASS):
        """Pas wokół tułowia na wysokości `y` (glTF)."""
        def at(u, v):
            a = tau*v
            d = np.array((sin(a), 0, cos(a)))
            c = np.array((0, y+h*(u-.5), 0))
            p = s.top.cast(c+d*.5, -d, .5)
            return (p if p is not None else c+d*.17), d
        s.wrap(mat, 1, 30, at, off)
        if buckle:
            c = s.p(0, y-CHEST[1]-UP, off+.004)
            box(s.node, buckle, c, (h*1.5, h*1.25, .008), bevel=.3)
            box(s.node, s.dark, c+np.array((0, 0, .003)), (h*.9, h*.7, .005), bevel=.2)

    def tailor(s):
        """Wspólne krawiectwo: mankiety, szwy rękawów, łaty na łokciach i kolanach, pas."""
        r = random.Random(CUR)
        cuff = "c_"+shade(s.arm, .6)
        for sx in (-1, 1):
            rolled = sx in BARE.get(CUR, {})
            if not rolled:
                s.sleeve(sx, .655, .722, cuff, .010)
                s.sleeve(sx, .650, .656, "c_"+shade(s.arm, 1.55), .011, rows=1)
            s.sleeve(sx, .232, .238, "c_"+shade(s.arm, .55), .003, rows=1)
            if not rolled:
                s.sleeve(sx, .425, .515, "c_"+shade(s.arm, .72), .007, pi*.72, pi*1.28, 4)
            s.leg(sx, .47, .60, "c_"+r.choice(("3a3c44", "3c3830", "343a36")), .008)
            for y in (.46, .61):
                s.leg(sx, y, y+.006, "c_1a1a1c", .009, -1.0, 1.0, 1)
        if s.torso in ("vest", "jacket", "none"):
            s.belt(.985, .036, "c_"+LEATHER)
        elif s.torso == "coat":
            s.belt(1.045, .042, "c_"+shade(s.base, .5))

    def panel(s, mat, x, y, w, h, off=.007, side=1, skew=0., n=5, m=5, rot_=0.):
        """Płat materiału z grubością: kieszeń, łata, klapa."""
        vs, fs = [], []
        c, sn = cos(rot_), sin(rot_)
        for o in (off, 0.):
            for i in range(n+1):
                for j in range(m+1):
                    k = 1 if o else 1.06
                    u, v = (i/n-.5)*w*k, (j/m-.5)*h*k
                    u += skew*(j/m-.5)*w
                    vs.append(s.p(x+u*c-v*sn, y+u*sn+v*c, o-.001, side))
        N = (n+1)*(m+1)
        q = lambda i, j: i*(m+1)+j
        for i in range(n):
            for j in range(m):
                fs.append((q(i, j), q(i+1, j), q(i+1, j+1), q(i, j+1)))
        edge = [q(i, 0) for i in range(n)]+[q(n, j) for j in range(m)]+[q(i, m) for i in range(n, 0, -1)]+[q(0, j) for j in range(m, 0, -1)]
        for a, b in zip(edge, edge[1:]+edge[:1]):
            fs.append((a, N+a, N+b, b))
        add(s.node, mat, vs, fs)

    def seam(s, pts, w=.0022, mat=None, side=1, off=.002):
        q = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            q += [(x0+(x1-x0)*i/5, y0+(y1-y0)*i/5) for i in range(5)]
        q.append(pts[-1])
        tube("chest", mat or s.dark, [s.p(x, y, off, side) for x, y in q], w, 5, .7, (0, 0, side))

    def stitch(s, pts, mat=None, side=1, gap=.012, w=.0014):
        """Fastryga: krótkie ściegi wzdłuż łamanej."""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            L = max(1e-6, sqrt((x1-x0)**2+(y1-y0)**2))
            n = max(1, int(L/gap))
            for i in range(n):
                a, b = i/n, (i+.55)/n
                tube("chest", mat or s.light, [s.p(x0+(x1-x0)*t, y0+(y1-y0)*t, .0105, side) for t in (a, b)], w, 4)

    def button(s, x, y, mat="c_"+BRASS, r=.0065, off=.004, side=1):
        c = s.p(x, y, off, side)
        tube("chest", mat, [c, c+np.array((0, 0, side*.0035))], r, 10)

    def pocket(s, x, y, w=.075, h=.075, flap=True, mat=None, button=True):
        s.panel(mat or s.dark, x, y, w, h, .008)
        if flap:
            s.panel(s.light if mat is None else shade_mat(mat, .75), x, y+h*.42, w*1.08, h*.30, .013)
            if button:
                s.button(x, y+h*.36, off=.013)

    def patch(s, x, y, w, h, mat, rot_=0., side=1, thread="c_c4b99f"):
        s.panel(mat, x, y, w, h, .006, side, rot_=rot_, n=3, m=3)
        c, sn = cos(rot_), sin(rot_)
        k = [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2), (-w/2, -h/2)]
        s.stitch([(x+u*.86*c-v*.86*sn, y+u*.86*sn+v*.86*c) for u, v in k], thread, side)

    def scarf(s, mat, mat2=None, y=.150, tail=.17, r=.030, side=1):
        """Szalik: gruby wałek wokół kołnierza i dwa końce na piersi."""
        pts = []
        for t in np.linspace(0, tau, 22)[:-1]:
            d = np.array((sin(t), 0, cos(t)))
            c = np.array((0, 1.545-.022*cos(t)+.005*sin(3*t), -.02))
            h = s.top.cast(c+d*.5, -d, .5)
            pts.append((h if h is not None else c+d*.11)+d*r*.25-np.array(CHEST))
        tube("chest", mat, pts, r, 9, .8, [(sin(t), .2, cos(t)) for t in np.linspace(0, tau, 22)[:-1]], close=True)
        if tail:
            for k, L in ((.012, tail), (.052, tail*.72)):
                q = [s.p((k+.01*i)*side, .13-L*i/4*1.2, .014) for i in range(6)]
                tube("chest", mat, q, .024, 7, .28, (0, 0, 1))
                if mat2:
                    for i in (2, 3, 4):
                        a = q[i]
                        tube("chest", mat2, [a+np.array((-.022*1, .0, .008)), a+np.array((.022, .0, .008))], .004, 5)

    def strap(s, pts, w=.014, mat="c_"+LEATHER, buckle=True):
        q = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            q += [(x0+(x1-x0)*i/6, y0+(y1-y0)*i/6) for i in range(6)]
        q.append(pts[-1])
        P = [s.p(x, y, .006) for x, y in q]
        tube("chest", mat, P, w, 6, .3, (0, 0, 1))
        if buckle:
            c = P[len(P)//2]
            box("chest", "c_"+BRASS, c+np.array((0, 0, .005)), (w*2.3, w*1.6, .004), bevel=.3)


def shade_mat(mat, k):
    return "c_"+shade(mat.split("_")[1], k)


WHO, WEAR = {}, {}
SKIN = {}
FIT = {}   # postać -> strój, z którego detale biorą wagi kości


def wear(f):
    WEAR[f.__name__[2:]] = f
    return f


def who(f):
    WHO[f.__name__.rstrip("_")] = f
    return f


OUTFIT = {}
COLORS = {}   # postać -> (wierzch, koszula) z danych kryjówki


def outfits():
    """Tułów i odcień z danych kryjówki, żeby detale leżały na właściwej warstwie stroju."""
    import json
    for n in json.loads((REPO/"src/data/hub/hideout.json").read_text(encoding="utf-8"))["npcs"]:
        look = n.get("look", {})
        OUTFIT[n["id"]] = (look.get("torso", "vest"), look.get("shade", 0))
        c = look.get("colors")
        if c:
            COLORS[n["id"]] = (c["outer"][1:], c["shirt"][1:])
    if "--cast" in sys.argv:
        for k, v in _looks.items():
            OUTFIT[k] = (v["look"]["torso"], 0)
            COLORS[k] = (v["look"]["colors"]["outer"][1:], v["look"]["colors"]["shirt"][1:])
        for k, (torso, outer, shirt) in globals().get("EXTRA", {}).items():
            OUTFIT[k] = (torso, 0)
            COLORS[k] = (outer, shirt)
    OUTFIT.update(mira=("vest", 0), wolan=("coat", 1), szron=("jacket", 2), bajt=("vest", 3), tomasz=("vest", 4), ida=("coat", 3), tymon=("jacket", 4), ocalala=("vest", 9))


exec((Path(__file__).with_name("residents_cast.py")).read_text(encoding="utf-8"))
exec((Path(__file__).with_name("residents_garb.py")).read_text(encoding="utf-8"))
if "--cast" in sys.argv:
    # Osobna obsada i osobny plik, np. `--cast dolna` → `npc_dolna.glb`; kolory z `crowdCasts.json`.
    import json as _json
    CAST = sys.argv[sys.argv.index("--cast")+1]
    OUT = REPO/f"public/assets/models/npc_{CAST}.glb"
    WHO.clear()
    exec((Path(__file__).with_name(f"residents_{CAST}.py")).read_text(encoding="utf-8"))
    _looks = _json.loads((REPO/"tools/hub/kamienna/crowdCasts.json").read_text(encoding="utf-8"))


# --- eksport ---
def linear(name):
    """Kolor liniowy z nazwy `c_rrggbb` / `skin_rrggbb`."""
    h = name.split("_")[1]
    return [((v/255+.055)/1.055)**2.4 if v > 10 else v/255/12.92 for v in (int(h[i:i+2], 16) for i in (0, 2, 4))]+[1.]


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    if name == M_ACC:
        b.inputs["Base Color"].default_value = (1, .42, .01, 1)
    else:
        # Kolor siedzi w wierzchołkach, żeby cała głowa była jednym wywołaniem rysowania.
        a = t.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Color"
        t.links.new(a.outputs["Color"], b.inputs["Base Color"])
    return m


def build():
    import bmesh
    total, objs = 0, {}
    for name, n in nodes.items():
        px, py, pz = n["pivot"]
        verts, faces, mi, cols = [], [], [], []
        slots = []
        for mat, (v, f) in n["prims"].items():
            kind = M_ACC if mat == M_ACC else "mat_npc_paint"
            if kind not in slots:
                slots.append(kind)
            col = [1., .42, .01, 1.] if mat == M_ACC else linear(mat)
            if name.endswith("__garb") and mat != M_ACC and mat[2:] not in (SKIN[name.split("__")[0]], COLORS.get(name.split("__")[0], ("",))[0]):
                # Noir: strój przygaszony i lekko odbarwiony, żeby twarz zostawała najjaśniejsza.
                g = col[0]*.3+col[1]*.59+col[2]*.11
                col = [(g+(c-g)*.86)*.66 for c in col[:3]]+[1.]
            b = len(verts)
            verts += [(x, -z, y) for x, y, z in v]
            faces += [tuple(b+i for i in q) for q in f]
            mi += [slots.index(kind)]*len(f)
            cols += [col]*len(v)
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        for m in slots:
            me.materials.append(material(m))
        me.polygons.foreach_set("material_index", mi)
        at = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.array(cols, dtype=np.float32).ravel())
        me.color_attributes.active_color = at
        who_, part = name.split("__")
        if part in ("chest", "garb"):
            fit = FIT[who_]
            jo, we = zip(*(fit.weights((v[0]+CHEST[0], v[2]+CHEST[1], -v[1]+CHEST[2])) for v in verts))
            for key, val in (("_bones", jo), ("_share", we)):
                at = me.attributes.new(key, "FLOAT_COLOR", "POINT")
                at.data.foreach_set("color", np.array(val, dtype=np.float32).ravel())
        B = bmesh.new()
        B.from_mesh(me)
        # Bieguny kul i ciemię: sklejenie tylko zdegenerowanych krawędzi, kolory części się nie mieszają.
        bmesh.ops.dissolve_degenerate(B, edges=B.edges, dist=1e-6)
        bmesh.ops.delete(B, geom=[v for v in B.verts if not v.link_faces], context="VERTS")
        bmesh.ops.recalc_face_normals(B, faces=B.faces)
        for e in B.edges:
            e.smooth = len(e.link_faces) != 2 or e.calc_face_angle(0) < .85
        for f in B.faces:
            f.smooth = True
        B.to_mesh(me)
        B.free()
        o = bpy.data.objects.new(name, me)
        o.location = (px, -pz, py)
        if name.split("__")[0] in SKIN and name.endswith("__head"):
            o["skin"] = "#"+SKIN[name.split("__")[0]]
        bpy.context.scene.collection.objects.link(o)
        objs[name] = o
        me.calc_loop_triangles()
        total += len(me.loop_triangles)
    return objs, total


def pack(path):
    """Ściska atrybuty GLB: normalne do int8, indeksy i wagi kości do uint8 (KHR_mesh_quantization)."""
    import json
    import struct
    raw = path.read_bytes()
    n = struct.unpack_from("<I", raw, 12)[0]
    doc, blob = json.loads(raw[20:20+n]), raw[28+n:]
    out, views = bytearray(), []
    how = {}
    for m in doc["meshes"]:
        for q in m["primitives"]:
            for key, k in q["attributes"].items():
                how[k] = key
    for k, a in enumerate(doc["accessors"]):
        v = doc["bufferViews"][a["bufferView"]]
        o = v.get("byteOffset", 0)+a.get("byteOffset", 0)
        comp, width = {5126: ("<f4", 4), 5123: ("<u2", 2), 5125: ("<u4", 4)}[a["componentType"]], {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        d = np.frombuffer(blob, comp[0], a["count"]*width, o).reshape(-1, width)
        key = how.get(k)
        if key == "NORMAL":
            d = np.concatenate([np.round(d*127).clip(-127, 127), np.zeros((len(d), 1))], 1).astype("i1")
            a.update(componentType=5120, normalized=True)
        elif key == "_BONES":
            d = np.round(d).astype("u1")
            a.update(componentType=5121)
        elif key == "_SHARE":
            d = np.round(d*255).astype("u1")
            a.update(componentType=5121, normalized=True)
        if key in ("_BONES", "_SHARE", "NORMAL"):
            a.pop("min", None), a.pop("max", None)
        view = {"buffer": 0, "byteOffset": len(out), "byteLength": d.nbytes}
        if key:
            view["byteStride"] = d.shape[1]*d.itemsize
            view["target"] = 34962
        else:
            view["target"] = 34963
        out += d.tobytes()
        out += b"\0"*(-len(out) % 4)
        a["bufferView"] = len(views)
        a.pop("byteOffset", None)
        views.append(view)
    doc["bufferViews"] = views
    doc["buffers"] = [{"byteLength": len(out)}]
    for k in ("extensionsUsed", "extensionsRequired"):
        doc[k] = sorted({*doc.get(k, []), "KHR_mesh_quantization"})
    j = json.dumps(doc, separators=(",", ":")).encode()
    j += b" "*(-len(j) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28+len(j)+len(out))+struct.pack("<II", len(j), 0x4E4F534A)+j+struct.pack("<II", len(out), 0x004E4942)+bytes(out))


def far_heads(objs):
    """Uproszczona głowa na dystans: twarz, powieki i usta w jednej siatce `<id>__far`."""
    total = 0
    for name in [n for n in objs if n.endswith("__head")]:
        who_ = name.split("__")[0]
        copies = []
        for part in ("head", "lids", "mouth", "lip"):
            o = objs[f"{who_}__{part}"].copy()
            o.data = o.data.copy()
            bpy.context.scene.collection.objects.link(o)
            copies.append(o)
        bpy.context.view_layer.update()
        for o in copies:
            o.data.transform(o.matrix_world)
            o.matrix_world = mathutils.Matrix()
        with bpy.context.temp_override(active_object=copies[0], selected_editable_objects=copies, selected_objects=copies):
            bpy.ops.object.join()
        o = copies[0]
        o.name = o.data.name = f"{who_}__far"
        for k in list(o.keys()):
            del o[k]
        m = o.modifiers.new("lod", "DECIMATE")
        n = sum(len(f.vertices)-2 for f in o.data.polygons)
        m.ratio = min(1, 1500/n)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me
        me.name = o.name
        me.color_attributes.active_color = me.color_attributes["Color"]
        total += sum(len(f.vertices)-2 for f in me.polygons)
        objs[o.name] = o
    return total


def sheet(objs, path, ids):
    """Arkusz: głowy z przodu w 3/4, po 6 w rzędzie."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light, sh.color_type, sh.show_cavity, sh.cavity_type = "STUDIO", "VERTEX", True, "BOTH"
    sh.show_object_outline = True
    cols = 6
    rows = (len(ids)+cols-1)//cols
    for i, d in enumerate(ids):
        e = bpy.data.objects.new("e", None)
        sc.collection.objects.link(e)
        e.location = ((i % cols)*.42, 0, -(i//cols)*.46)
        e.rotation_euler = (0, 0, .5 if i % 2 else -.45)
        for n, o in objs.items():
            if n.split("__")[0] == d:
                if n.split("__")[1] in ("head", "lids", "mouth", "lip"):
                    o.parent = e
                else:
                    o.hide_render = True
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    W, Hh = cols*.42, rows*.46
    cam.data.ortho_scale = max(W, Hh)
    cam.location = ((cols-1)*.21, -3, .12-(rows-1)*.23)
    cam.rotation_euler = (pi/2, 0, 0)
    sc.render.resolution_x = 2040
    sc.render.resolution_y = int(2040*Hh/W)
    sc.world = bpy.data.worlds.new("w")
    sc.render.film_transparent = False
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    global CUR
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    only = args[args.index("--only")+1].split(",") if "--only" in args else list(WHO)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    outfits()
    for d in only:
        CUR = d
        WHO[d]()
        for v, _ in nodes.get(f"{d}__chest", {"prims": {}})["prims"].values():
            v[:] = [(x, y+UP, z) for x, y, z in v]
        if d in WEAR:
            dress = Dress(*OUTFIT.get(d, ("none", 0)))
            if not d.startswith("s_"):
                dress.tailor()
            WEAR[d](dress)
            if d in GARB:
                dress.node = "garb"
                GARB[d](dress)
    objs, total = build()
    total += far_heads(objs)
    print(f"residents: {len(only)} postaci, {total} trójkątów")
    if "--only" not in args:
        bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_apply=False, export_texcoords=False, export_animations=False, export_materials="EXPORT", export_extras=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_attributes=True)
        pack(OUT)
        print("zapisano", OUT, OUT.stat().st_size)
    if "--sheet" in args:
        sheet(objs, Path(args[args.index("--sheet")+1]), only)


main()
