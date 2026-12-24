# Sylwetki: jeden wyrazisty element stroju na osobę, widoczny z drugiego końca hali (`<id>__garb`).
# Wykonywane w przestrzeni nazw `residents.py`. Bez czerwieni, cyjanu i magenty.
GARB = {}
# Podwinięte rękawy: strona (-1 prawa, 1 lewa) -> od którego x (m od osi ciała) widać skórę.
BARE = {
    "mira": {-1: .44}, "hela": {-1: .40, 1: .40}, "iga": {-1: .30, 1: .30}, "rudy": {-1: .42, 1: .42},
    "witek": {-1: .27, 1: .27}, "kaja": {-1: .36, 1: .36}, "bruno": {-1: .33, 1: .33}, "lucja": {-1: .43, 1: .43},
    "zofia": {-1: .46, 1: .46}, "kuba": {-1: .47, 1: .47},
}


def garb(f):
    GARB[f.__name__[2:]] = f
    return f


def loft(rows, mat, close, inner=.006, bands=None):
    """Powłoka z rzędów punktów (wiersz = pierścień) z grubością; `bands`: numer pasa -> inny materiał."""
    R, N = len(rows), len(rows[0])
    P = np.array(rows, float)
    # Normalne z sąsiadów, żeby spód tkaniny leżał pod wierzchem.
    du = np.roll(P, -1, 1)-np.roll(P, 1, 1) if close else np.gradient(P, axis=1)
    nn = np.cross(np.gradient(P, axis=0), du)
    nn /= np.linalg.norm(nn, axis=2, keepdims=True)+1e-9
    axis = np.array((0, P[:, :, 1].mean(), 0))
    if (nn*(P-axis)).sum() < 0:
        nn = -nn
    Q = P-nn*inner
    k = N if close else N-1
    for i in range(R-1):
        vs = np.concatenate([P[i], P[i+1], Q[i], Q[i+1]])-np.array(CHEST)
        fs = []
        for j in range(k):
            a, b = j, (j+1) % N
            fs.append((a, b, N+b, N+a))
            fs.append((2*N+a, 3*N+a, 3*N+b, 2*N+b))
            if i == R-2:
                fs.append((N+a, N+b, 3*N+b, 3*N+a))
            if i == 0:
                fs.append((b, a, 2*N+a, 2*N+b))
        if not close:
            for a in (0, N-1):
                fs.append((a, N+a, 3*N+a, 2*N+a))
        m = (bands or {}).get(i, mat)
        add("garb", m, vs, fs)


def drape(d, t, phi, drop, reach, off, back=None):
    """Punkt narzuty: t=0 przy szyi, t=1 na brzegu; phi=0 przód, pi/2 lewe ramię."""
    s, c = sin(phi), cos(phi)
    fall = drop if c > 0 or back is None else back
    side = abs(s)**.8*np.sign(s)
    x = side*(.075+t*(reach-.075))
    y = 1.60*(1-abs(c)**1.1)+(1.535-t*fall)*abs(c)**1.1
    q = mathutils.Vector((x, y, -.03+.34*c))
    hit = d.top.tree.find_nearest(q)[0]
    h = np.array(hit)
    out = np.array(q)-h
    out /= np.linalg.norm(out)+1e-9
    return h+out*off


def mantle(d, mat, drop=.20, reach=.34, off=.016, flare=.014, back=None, hem=None, bands=None, a0=0., a1=tau, rows=7, cols=40, collar=None, jag=None):
    """Narzuta na barki: szal, pelerynka, ponczo. `hem(j)` skraca albo wydłuża brzeg (0..1)."""
    close = a1-a0 > tau-1e-6
    n = cols if close else cols+1
    P = np.zeros((rows+1, n, 3))
    for i in range(rows+1):
        for j in range(n):
            phi = a0+(a1-a0)*j/cols
            t = i/rows*(hem(j) if hem else 1)
            P[i, j] = drape(d, t, phi, drop, reach, off+flare*t+.004*sin(phi*7+i*.4)*t, back)
    for _ in range(3):
        S = P.copy()
        S[1:-1] = P[1:-1]*.5+(P[:-2]+P[2:])*.25
        if close:
            S = S*.5+(np.roll(S, 1, 1)+np.roll(S, -1, 1))*.25
        # Wygładzenie nie może wciągnąć tkaniny w ciało.
        for i in range(rows+1):
            for j in range(n):
                h, no, _, dist = d.top.tree.find_nearest(mathutils.Vector(S[i, j]))
                v = S[i, j]-np.array(h)
                if dist < off*.8 or np.dot(v, np.array(no)) < 0 and dist < .05:
                    S[i, j] = np.array(h)+np.array(no)*off*.9
        P = S
    if jag:
        # Zębaty brzeg po wygładzeniu: ostatni rząd cofa się ku przedostatniemu, a czubki odstają.
        for j in range(n):
            f = jag(j)
            P[-1, j] = P[-3, j]+(P[-1, j]-P[-3, j])*f
    loft(P, mat, close, .007, bands)
    if collar:
        c, r = collar
        ringp = [P[0, j]+np.array((0, r*.35, 0))-np.array(CHEST) for j in range(n)]
        tube("garb", c, ringp, r, 8, .85, [(sin(a0+(a1-a0)*j/cols), .25, cos(a0+(a1-a0)*j/cols)) for j in range(n)], close=close)
    return P


def ruff(d, tones, drop, reach, a0=0., a1=tau, tufts=13, off=.020, back=None):
    """Futrzany kołnierz: trzy zębate warstwy, od najdłuższej przy tkaninie po najkrótszą przy szyi."""
    per = 4
    for k, mat in enumerate(tones):
        u = (1, .74, .48)[k]
        shift = k*2
        mantle(d, mat, drop=drop*u, reach=.075+(reach-.075)*u, off=off+.009*k, flare=.012, rows=4, cols=tufts*per,
               a0=a0, a1=a1, back=back and back*u, jag=lambda j: (1.25, .78, .30, .78)[(j+shift) % per])


def fringe_(P, mat, L=.045, step=1, r=.004):
    """Frędzle na brzegu narzuty."""
    rng = random.Random(CUR+"f")
    for j in range(0, P.shape[1], step):
        e = P[-1, j]-np.array(CHEST)
        w = P[-1, j]-P[-2, j]
        w = w/(np.linalg.norm(w)+1e-9)
        q = e+(w*.6+np.array((0, -.5, 0)))*L*rng.uniform(.75, 1.2)
        tube("garb", mat, [e-w*.004, (e+q)/2+np.array((rng.uniform(-.003, .003), 0, 0)), q], [r, r*.6], 4)


def skirt(d, mat, y0=1.0, y1=.50, flare=.05, bands=None, slit=0., rows=8, cols=36, folds=9, off=.018):
    """Spódnica albo poły płaszcza; `slit` = kąt rozcięcia z przodu."""
    close = not slit
    n = cols if close else cols+1
    P = np.zeros((rows+1, n, 3))
    for i in range(rows+1):
        u = i/rows
        y = y0+(y1-y0)*u
        for j in range(n):
            a = tau*j/cols if close else slit+(tau-2*slit)*j/cols
            v = np.array((sin(a), 0, cos(a)))
            c = np.array((0, max(y, .88), -.012))
            h = d.all.cast(c+v*.6, -v, .6)
            r = (np.linalg.norm(h-c) if h is not None else .17)+off
            r = max(r, .155+.02*abs(v[0]))
            r += flare*u+(.004+.012*u)*sin(a*folds)
            P[i, j] = np.array((0, y, -.012))+v*r
    loft(P, mat, close, .006, bands)
    return P


def bare(d, side, x0, cuff):
    """Goła skóra przedramienia i gruby podwinięty rękaw."""
    d.sleeve(side, x0, .735, "c_"+SKIN[CUR], .004, rows=5)
    d.sleeve(side, x0-.045, x0+.004, cuff, .017, rows=2)
    d.sleeve(side, x0-.030, x0-.024, "c_"+shade(cuff.split("_")[1], .7), .019, rows=1)


def glove(d, side, x0, mat, trim=None, off=.010):
    d.sleeve(side, x0, .735, mat, off, rows=5)
    d.sleeve(side, x0-.004, x0+.022, trim or shade_mat(mat, .7), off+.008, rows=1)


def bands_(d, side, xs, w, mat, off=.009):
    for x in xs:
        d.sleeve(side, x, x+w, mat, off, rows=1)


def pauldron(d, side, mat, plates=3, x0=.15, x1=.36, rim="c_"+BRASS):
    """Naramiennik z zachodzących płatów i nitów."""
    for k in range(plates):
        a, b = x0+(x1-x0)*k/plates, x0+(x1-x0)*(k+1)/plates+.018
        d.sleeve(side, a, b, mat if k % 2 == 0 else shade_mat(mat, .82), .026-.004*k, -.35, pi+.35, 2)
        d.sleeve(side, b-.007, b, shade_mat(mat, .6), .028-.004*k, -.35, pi+.35, 1)
        for ang in (.2, pi/2, pi-.2):
            v = np.array((0, sin(ang), cos(ang)))
            c = np.array((side*(b-.016), *ARM))
            h = d.top.cast(c+v*.3, -v, .3)
            if h is not None:
                ell("garb", rim, h+v*(.031-.004*k)-np.array(CHEST), .0055, 8, 6)


def cape_back(d, mat, y0=1.46, y1=.62, w=.19, flare=.10, bands=None, rows=10, cols=16, hem=None):
    """Peleryna wyłącznie z tyłu."""
    P = np.zeros((rows+1, cols+1, 3))
    for i in range(rows+1):
        u = i/rows
        y = y0+(y1-y0)*u
        for j in range(cols+1):
            v = j/cols*2-1
            x = v*(w+flare*u)
            y_ = y-(hem(j)*u if hem else 0)
            h = d.all.cast((min(.15, abs(x))*np.sign(x), max(y, .95), -.8), (0, 0, 1), .9)
            z = (h[2] if h is not None else -.12)-.022-.07*u-.012*u*sin(v*9)
            P[i, j] = (x, y_, z)
    loft(P, mat, False, .006, bands)
    return P


def ragged(cols, lo=.78, seed="r"):
    r = random.Random(CUR+seed)
    v = [r.uniform(lo, 1.05) for _ in range(cols+1)]
    return lambda j: v[j % len(v)]


# --- obsada ---
@garb
def g_mira(d):
    # Skórzany naramiennik spawalniczy z jednej strony, długa rękawica z drugiej.
    pauldron(d, 1, "c_7a5230", 4, .13, .42)
    glove(d, 1, .50, "c_6a4a2c", "c_c9a04a")
    d.belt(1.02, .075, "c_5a3a22", .016, "c_"+BRASS)


@garb
def g_wolan(d):
    # Biały szal laboratoryjny jak stuła i jasne rękawice; stójka pod brodą.
    skirt(d, d.col, .98, .36, .05, slit=.35, folds=5)
    for sx in (-1, 1):
        glove(d, sx, .60, "c_d8d2c4", "c_8a5a9a" if 0 else "c_7f8fb8", .008)
        d.panel("c_d8d2c4", sx*.055, -.02, .048, .26, .012, n=3, m=8)
    mantle(d, "c_d8d2c4", drop=.05, reach=.12, off=.014, flare=.006, rows=4)


@garb
def g_szron(d):
    # Futrzany kołnierz oficerski i sztywne naramienniki.
    ruff(d, ("c_6f695e", "c_8c8475", "c_a89f8e"), .10, .19)
    for sx in (-1, 1):
        d.sleeve(sx, .17, .30, "c_24324c", .022, .9, 2.2, 3)
        d.sleeve(sx, .285, .298, "c_"+BRASS, .025, .9, 2.2, 1)
    skirt(d, d.col, 1.0, .58, .04, slit=.25, folds=4)


@garb
def g_bajt(d):
    # Za duża bluza: rękawy zjechane na dłonie, kaptur na karku, kable zamiast sznurków.
    for sx in (-1, 1):
        d.sleeve(sx, .52, .75, d.col, .020, rows=6)
        d.sleeve(sx, .735, .752, "c_7fae4a", .023, rows=1)
        d.sleeve(sx, .30, .33, "c_7fae4a", .010, rows=1)
    mantle(d, d.col, drop=.09, reach=.15, off=.022, flare=.016, back=.17, rows=5, collar=(shade_mat(d.col, .75), .020))


@garb
def g_tomasz(d):
    # Koc z wagonu zarzucony na barki.
    P = mantle(d, "c_6f7f4c", drop=.26, reach=.40, off=.018, flare=.02, back=.36, a0=.42, a1=tau-.42, rows=9,
               bands={2: "c_c2ad78", 6: "c_c2ad78", 7: "c_7a5230"})
    fringe_(P, "c_c2ad78", .04, 1)


@garb
def g_hela(d):
    for sx in (-1, 1):
        bare(d, sx, .40, "c_8a5c32")
    skirt(d, "c_5a3f2c", 1.0, .40, .07, folds=11, bands={7: "c_c9b27c"})
    d.belt(1.03, .05, "c_c9b27c", .024, None)


@garb
def g_jarek(d):
    # Zwój kabla przez pierś i odblaskowe opaski montera.
    for k, (m, o) in enumerate((("c_c9a04a", .016), ("c_a5802f", .022), ("c_c9a04a", .028))):
        P = [d.p(.115-.02*k, .10, o), d.p(.05-.02*k, .03, o+.006), d.p(-.03-.015*k, -.06, o+.006), d.p(-.10-.01*k, -.16, o)]
        tube("garb", m, P, .0095, 7)
    for sx in (-1, 1):
        bands_(d, sx, (.30, .345), .022, "c_c9c04a", .011)
        d.sleeve(sx, .60, .735, "c_2f4a34", .014, rows=4)


@garb
def g_ewa(d):
    # Postrzępione ponczo zwiadowcze.
    mantle(d, "c_5a6a3c", drop=.36, reach=.46, off=.020, flare=.03, back=.42, hem=ragged(40, .74), rows=9,
           bands={0: "c_3f4a2c", 4: "c_6d7a44", 6: "c_47532f"}, collar=("c_3f4a2c", .026))


@garb
def g_bogna(d):
    # Szal z resztek i długa spódnica.
    P = mantle(d, "c_a98ac8", drop=.20, reach=.33, off=.017, flare=.016, back=.28, rows=7,
               bands={1: "c_c9a05a", 3: "c_6f8f5a", 5: "c_5f6fae"})
    fringe_(P, "c_c9a05a", .035, 2)
    skirt(d, "c_4f3f7a", .99, .34, .07, folds=12, bands={6: "c_c9a05a"})


@garb
def g_feliks(d):
    # Skórzany fartuch szewski i zarękawki.
    P = skirt(d, "c_7a4f2c", 1.12, .55, .015, slit=pi*.62, rows=6, cols=18, folds=2, off=.022)
    d.belt(1.06, .034, "c_3f2a1a", .026)
    for sx in (-1, 1):
        d.sleeve(sx, .46, .70, "c_3a3a40", .012, rows=4)
        d.sleeve(sx, .455, .475, "c_"+BRASS, .015, rows=1)


@garb
def g_lena(d):
    # Zsunięty z ramion żółty sweter.
    mantle(d, "c_d9b04a", drop=.17, reach=.36, off=.020, flare=.012, back=.20, rows=6, bands={5: "c_b98f30", 0: "c_b98f30"})
    for sx in (-1, 1):
        d.sleeve(sx, .34, .72, "c_d9b04a", .020, rows=7)
        d.sleeve(sx, .69, .735, "c_b98f30", .024, rows=2)
        d.sleeve(sx, .46, .485, "c_e8d49a", .022, rows=1)


@garb
def g_zofia(d):
    for sx in (-1, 1):
        bare(d, sx, .46, "c_c4cacc")
    d.sleeve(1, .28, .36, "c_e4e0d4", .014, rows=2)
    for a in (pi/2,):
        d.sleeve(1, .312, .328, "c_8a5cff", .017, a-.45, a+.45, 1)
        d.sleeve(1, .29, .35, "c_8a5cff", .0165, a-.14, a+.14, 2)
    skirt(d, d.col, .98, .48, .045, slit=.3, folds=5)


@garb
def g_seweryn(d):
    # Długi płaszcz po czymś uroczystszym, na nim szal z kurtyny teatralnej z mosiężną frędzlą.
    skirt(d, d.col, 1.04, .30, .075, slit=.26, folds=7, rows=10, bands={8: "c_"+shade(d.base, .7), 9: "c_"+shade(d.base, .7)})
    P = mantle(d, "c_33406a", drop=.17, reach=.33, off=.022, flare=.016, back=.34, a0=.30, a1=tau-.30, rows=8,
               bands={0: "c_2a3558", 6: "c_8a6a3a"}, collar=("c_2a3558", .024))
    fringe_(P, "c_a5843f", .038, 1, .0034)
    for sx in (-1, 1):
        d.sleeve(sx, .60, .722, d.col, .009, rows=3)
        bands_(d, sx, (.612,), .010, "c_"+shade(d.base, 1.6), .012)


@garb
def g_teo(d):
    # Służbowa pelerynka motorniczego ze złotą lamówką.
    mantle(d, "c_3c5478", drop=.22, reach=.35, off=.018, flare=.014, back=.26, rows=7, bands={6: "c_c9a05a"}, collar=("c_2a3a56", .020))
    for sx in (-1, 1):
        d.sleeve(sx, .60, .735, "c_3c5478", .013, rows=3)
        bands_(d, sx, (.615, .645), .012, "c_c9a05a", .016)


@garb
def g_iga(d):
    # Długie gumowe rękawice elektryczki; ramiona gołe.
    for sx in (-1, 1):
        d.sleeve(sx, .235, .735, "c_"+SKIN[CUR], .004, rows=7)
        glove(d, sx, .43, "c_d0a23a", "c_7a5a1e", .014)
    d.belt(1.0, .06, "c_2e2a26", .018)


@garb
def g_marek(d):
    # Kołnierz ze sztucznego futra i szerokie mankiety handlarza.
    ruff(d, ("c_6f5226", "c_8f6c32", "c_b08a48"), .14, .21)
    for sx in (-1, 1):
        d.sleeve(sx, .59, .735, "c_a5803e", .022, rows=3)
        bands_(d, sx, (.50, .525, .55), .012, "c_"+STEEL if sx > 0 else "c_"+BRASS, .012)


@garb
def g_grzes(d):
    # Peleryna przeciwdeszczowa po kimś dużo wyższym.
    mantle(d, "c_6f86ac", drop=.44, reach=.50, off=.022, flare=.045, back=.52, rows=10, bands={9: "c_c9c04a"}, collar=("c_4a5f84", .024))


@garb
def g_rudy(d):
    for sx in (-1, 1):
        bare(d, sx, .42, "c_d8ccae")
        d.sleeve(sx, .285, .305, "c_2a2620", .010, rows=1)
        # Tatuaże: kotwica nie, tylko równe pasy, po jednym na rok bez wódki.
        bands_(d, sx, (.52, .545, .57) if sx > 0 else (.55,), .010, "c_3a4a5a", .006)
    skirt(d, "c_4a5a38", 1.0, .52, .03, slit=.9, folds=3, off=.020)


@garb
def g_nina(d):
    # Kołnierz z puszystego fioletu, reszta wąska i czarna.
    ruff(d, ("c_4c3580", "c_6a4aa6", "c_8f6fd0"), .14, .24, .3, tau-.3, back=.17)
    for sx in (-1, 1):
        d.sleeve(sx, .58, .735, "c_241f2c", .009, rows=3)
        bands_(d, sx, (.60, .625, .65, .675) if sx < 0 else (.64,), .010, "c_d0a24a", .013)


@garb
def g_witek(d):
    # Gołe ramiona i bandaże bokserskie.
    for sx in (-1, 1):
        d.sleeve(sx, .22, .735, "c_"+SKIN[CUR], .004, rows=8)
        for i in range(7):
            d.sleeve(sx, .52+.031*i, .546+.031*i, "c_d8ccae" if i % 3 else "c_bfb08c", .008+.002*(i % 2), rows=1)
    d.belt(1.02, .085, "c_6f4a28", .018, "c_"+BRASS)


@garb
def g_kuba(d):
    # Jeden bark z poduszką tragarza, pas na kręgosłup.
    for sx in (-1, 1):
        bare(d, sx, .47, "c_5a6a90")
    d.sleeve(1, .10, .31, "c_c9a05a", .038, .25, pi-.2, 5)
    for x in (.13, .19, .25):
        d.sleeve(1, x, x+.006, "c_7a5a2a", .041, .25, pi-.2, 1)
    d.belt(1.05, .13, "c_3a2e26", .020, None)
    d.belt(1.05, .03, "c_c9a05a", .024)


@garb
def g_pawel(d):
    # Zwinięta lina ratownicza i odblaski patrolu.
    for k in range(4):
        o = .014+.004*k
        P = [d.p(-.115+.012*k, .10, o), d.p(-.05+.012*k, .02, o+.008), d.p(.03+.012*k, -.07, o+.008), d.p(.10+.008*k, -.17, o)]
        tube("garb", "c_d8c89a" if k % 2 else "c_b9a66e", P, .009, 6)
    for sx in (-1, 1):
        bands_(d, sx, (.33, .375), .026, "c_d8d49a", .012)
        d.leg(sx, .36, .40, "c_d8d49a", .012, -pi, pi, 1)


@garb
def g_ola(d):
    # Sweter po starszej osobie: rękawy do kolan, dół do pół uda.
    for sx in (-1, 1):
        d.sleeve(sx, .22, .76, "c_d0a648", .018, rows=9)
        for i, m in enumerate(("c_5f6fae", "c_e8dcb8", "c_5f6fae")):
            d.sleeve(sx, .44+.05*i, .465+.05*i, m, .021, rows=1)
        d.sleeve(sx, .735, .775, "c_a5802f", .024, rows=2)
    skirt(d, "c_d0a648", 1.06, .74, .035, folds=6, rows=6, bands={4: "c_5f6fae", 5: "c_a5802f"})


@garb
def g_stas(d):
    # Peleryna z zasłony wagonowej. Wiązana na supeł, bo guzik odpadł.
    cape_back(d, "c_4f6fb8", w=.17, flare=.12, bands={8: "c_d0a648"}, hem=lambda j: .03*sin(j*1.7))
    mantle(d, "c_4f6fb8", drop=.05, reach=.17, off=.014, flare=.006, rows=4)
    ell("garb", "c_d0a648", d.p(0, .075, .022), (.020, .016, .014), 10, 7)
    for sx in (-1, 1):
        tube("garb", "c_d0a648", [d.p(0, .075, .024), d.p(sx*.03, .04, .022), d.p(sx*.036, -.005, .016)], [.009, .006], 6)


@garb
def g_kaja(d):
    # Osmalona skóra na jednym barku i gołe ręce.
    for sx in (-1, 1):
        bare(d, sx, .36, "c_4a3424")
        d.sleeve(sx, .60, .735, "c_3a2c22", .012, rows=3)
    pauldron(d, -1, "c_8a5a2c", 3, .12, .33, "c_"+STEEL)
    skirt(d, d.col, 1.0, .55, .04, slit=.5, folds=4)


@garb
def g_bruno(d):
    # Kamizelka odblaskowa rozmiar większa od największego i ręce jak podkłady.
    for sx in (-1, 1):
        d.sleeve(sx, .245, .735, "c_"+SKIN[CUR], .005, rows=7)
        d.sleeve(sx, .60, .735, "c_5a4630", .014, rows=3)
    mantle(d, "c_85601c", drop=.12, reach=.235, off=.018, flare=.010, rows=5, bands={3: "c_9a967e"})
    d.belt(1.10, .05, "c_9a967e", .014, None)


@garb
def g_irena(d):
    # Granatowa pelerynka konduktorska, złoty sznur, spódnica służbowa.
    mantle(d, "c_34507a", drop=.25, reach=.36, off=.018, flare=.018, back=.30, rows=7, bands={5: "c_d0a24a"}, collar=("c_24385a", .018))
    P = [d.p(-.10, .06, .034), d.p(-.06, .0, .040), d.p(-.01, .0, .042), d.p(.0, .045, .038)]
    tube("garb", "c_d0a24a", P, .005, 6)
    skirt(d, "c_24385a", .98, .44, .03, folds=8, bands={7: "c_d0a24a"})


@garb
def g_olek(d):
    # Wiatrówka w dwóch kolorach i mapa schodów na przedramieniu.
    for sx in (-1, 1):
        d.sleeve(sx, .22, .735, "c_d8c84a" if sx > 0 else "c_2f3a56", .009, rows=8)
        d.sleeve(sx, .40, .425, "c_e4e0d4", .012, rows=1)
    d.sleeve(1, .50, .63, "c_e4dcc0", .014, .2, pi-.2, 4)
    r = random.Random(4)
    for k in range(4):
        x = .515+.028*k
        d.sleeve(1, x, x+.004, "c_3a4a6a", .0165, .3+r.random()*.5, 1.6+r.random(), 1)


@garb
def g_lucja(d):
    for sx in (-1, 1):
        bare(d, sx, .43, "c_c9a582")
    P = mantle(d, "c_a5b4da", drop=.17, reach=.24, off=.018, flare=.014, back=.25, rows=6, bands={4: "c_e4e0d4"})
    skirt(d, "c_56507a", 1.0, .32, .08, folds=12, bands={7: "c_a5b4da", 5: "c_8f9fc4"})


@garb
def g_tadek(d):
    # Zegarki po łokieć i kraciasta marynarka po kimś innym.
    for sx in (-1, 1):
        d.sleeve(sx, .48, .735, "c_"+SKIN[CUR], .004, rows=4)
        d.sleeve(sx, .44, .485, d.col, .018, rows=2)
        for i in range(5 if sx < 0 else 3):
            x = .52+.040*i
            d.sleeve(sx, x, x+.012, ("c_3a2a1c", "c_"+STEEL, "c_c9a05a")[i % 3], .009, rows=1)
            v = np.array((0, 1., .2))
            c = np.array((sx*(x+.006), *ARM))
            h = d.top.cast(c+v*.3, -v, .3)
            if h is not None:
                ell("garb", ("c_e4e0d4", "c_c9a05a")[i % 2], h+v*.012-np.array(CHEST), (.013, .006, .013), 10, 5)
    skirt(d, d.col, 1.0, .74, .03, slit=.3, folds=4, rows=5)


@garb
def g_wiesia(d):
    # Wielki szal z frędzlami, spod którego wystaje notes.
    P = mantle(d, "c_9a8ac0", drop=.33, reach=.42, off=.020, flare=.022, back=.42, rows=9,
               bands={1: "c_c9bd9d", 4: "c_6d5f8c", 7: "c_c9bd9d"}, collar=("c_6d5f8c", .024))
    fringe_(P, "c_c9bd9d", .05, 1)
    skirt(d, "c_3c3854", .98, .30, .05, folds=8)


@garb
def g_ida(d):
    mantle(d, "c_c2b48c", drop=.12, reach=.20, off=.016, flare=.010, rows=5)


@garb
def g_tymon(d):
    for sx in (-1, 1):
        d.sleeve(sx, .60, .735, "c_4e4432", .012, rows=3)
        bands_(d, sx, (.33,), .03, "c_c9a04a", .010)


@garb
def g_ocalala(d):
    # Koc termiczny z pryczy.
    mantle(d, "c_b9b4a0", drop=.30, reach=.42, off=.018, flare=.02, back=.40, a0=.35, a1=tau-.35, rows=8, bands={6: "c_8a8f98"})
