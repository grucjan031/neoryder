# Obsada: jedna funkcja = jedna postać. Wykonywane w przestrzeni nazw `residents.py`.
HL_M = [(0, .200), (.45, .205), (.8, .185), (1.15, .150), (1.35, .115), (1.7, .120), (2.1, .070), (3.2, .030)]
SIDES = [(0, .186), (.85, .186), (1.0, .165), (1.2, .135), (1.5, .115), (2.1, .06), (3.2, .035)]
HL_F = [(0, .205), (.6, .200), (1.0, .165), (1.3, .120), (1.7, .090), (2.2, .045), (3.2, .020)]


@who
def mira():
    h = Head("9c745c", w=.97, jaw=.92, nose=.95, brow=.8)
    h.face("4f3a22", "1c1412", open_=.30, browang=-.35, browt=1.05, mouth=.020, lipc="6b4038", bags=.5)
    h.shell("1c1412", HL_F, .010)
    h.fringe("1c1412", 5, -.75, .55, .165, .150, .011, .011, 4, -.15)
    for sx in (-1, 1):
        h.lock("1c1412", [(sx*1.0, .20, .012), (sx*1.15, .15, .012), (sx*1.1, .10, .009), (sx*1.02, .06, .006)], .007)
    c = np.array((0, .235, -.118))
    ell("head", "c_1c1412", c, (.036, .032, .034), 14, 9)
    for i in range(9):
        t = tau*i/9
        p = c+np.array((.034*cos(t), .03*sin(t), -.006))
        q = c+np.array((.058*cos(t+.5), .056*sin(t+.5), -.012+.01*sin(3*t)))
        h.lock("1c1412", [c, p, (p+q)/2+np.array((0, .004, -.006)), q], .009)
    tube("head", M_ACC, ring((0, .222, -.092), .024, "z", 14), .005, 6, close=True)
    h.goggles("c_"+BRASS, .202, .022)
    h.patch(-.047, .088, .013, .008, "2a2422", jag=.5, seed=3)
    h.ink([(.040, .080), (.052, .074)], .0016, "2a2422")


@who
def hela():
    h = Head("ad8269", w=1.09, jaw=1.12, cheek=1.6, nose=.9, nosew=1.25, brow=.7, age=.75)
    h.face("4a5340", "5b5048", open_=.32, browang=-.25, browt=1.1, mouth=.019, smile=-.4, lipc="6d4238", bags=.8)
    h.shell("6a625a", HL_F, .008, top=.215)
    h.fringe("6a625a", 4, -.75, -.1, .182, .172, .010, .009, 2, .1, .004, .205)
    h.hat("c_7a4a22", .176, lambda a, y: .014+.0015*sin(a*9), tilt=.026)
    h.band("c_5e3718", .170, .184, .015, .026)
    for sx in (-1, 1):
        h.lock("7a4a22", [np.array((0, .150, -.122)), np.array((sx*.022, .150, -.140)), np.array((sx*.040, .118, -.142)), np.array((sx*.034, .078, -.128))], .015, .35, 8, .7)
    ell("head", "c_7a4a22", (0, .150, -.126), (.013, .012, .010), 10, 7)
    for i in range(7):
        a = -1.2+i*.4
        ell("head", "c_c9a05a", h.P(a, .205+.02*cos(a), .0165), .0038, 7, 5)
    # Ścierka na ramieniu.
    vs, fs = [], []
    for i in range(9):
        t = i/8
        for j in range(4):
            vs.append((.115+.024*j-.02*abs(t-.5), .125-.17*abs(t-.42)**1.4*2+.004*sin(j*2+i), .13-.27*t))
    for i in range(8):
        for j in range(3):
            k = i*4+j
            fs.append((k, k+1, k+5, k+4))
    add("chest", "c_b8a98c", vs, fs)


@who
def tomasz():
    h = Head("a17962", w=1.0, jaw=1.05, nose=1.2, nosew=1.2, brow=1.3, age=1., hook=.4)
    h.face("5a5a50", "a9a196", open_=.18, browang=.45, browt=1.7, mouth=.020, smile=.5, bags=1.)
    h.shell("a39b90", SIDES, .010, top=.19)
    h.beard("a9a196", .062, .010, .078, w=.011)
    h.tache("b5ada2", .0078, .030, .014)
    h.hat("c_3d3a33", .172, lambda a, y: .012+.010*smooth(y, .18, .21), tilt=.012)
    h.band("c_2c2a26", .168, .182, .012, .012)
    ell("head", "c_3d3a33", (0, .240, .010), (.102, .030, .122), 20, 9)
    h.visor("c_2c2a26", .176, .036, .95, .010, .012, .012)
    # Kubek herbaty.
    tube("hand_r", "c_7d8a8c", [(-.045, .085, .055), (-.045, .085, -.055+.07)], .036, 14)


@who
def szron():
    h = Head("a67f69", w=1.03, jaw=1.22, chin=1.05, nose=1.1, brow=1.5, cheek=1.3, age=.7)
    h.face("6a7480", "6e6c6a", open_=.20, browang=-.45, browt=1.25, mouth=.023, smile=-.35, bags=.7)
    h.shell("77757a", HL_M, .006, 60, .5, .012)
    h.stubble("7c6f68")
    # Blizna przez brew.
    h.ink([(-.040, .172), (-.036, .158), (-.040, .146)], .0022, "b89a86", .003)
    h.ink([(-.043, .112), (-.047, .098), (-.045, .088)], .0020, "b89a86")
    w = h.prof(.118)[0]
    tube("head", "c_"+DARK, [(-(w-.001), .118, -.006), (-(w+.014), .118, -.006)], .024, 14)
    tube("head", M_ACC, [(-(w+.013), .118, -.006), (-(w+.0165), .118, -.006)], .010, 10)
    tube("head", "c_"+DARK, [(-(w+.010), .105, .004), (-(w+.006), .068, .05), (-.05, .05, .085), (-.028, .047, .102)], .0022, 5)
    ell("head", "c_"+INK, (-.024, .047, .104), .0055, 9, 6)


@who
def bajt():
    h = Head("ba9c88", w=.94, jaw=.88, nose=1.05, nosew=.9, cheek=.7, brow=.7, long=1.04)
    h.face("4d6a4a", "3a2a1c", open_=.30, browang=.2, mouth=.018, bags=1.6)
    h.shell("3a2a1c", HL_M, .014, 14, .5)
    h.fringe("3a2a1c", 8, -1.0, .9, .165, .150, .013, .014, 11, .25, .014)
    r = random.Random(4)
    for i in range(16):
        a = r.uniform(-pi, pi)
        y = r.uniform(.17, .24)
        h.lock("3a2a1c", [(a, y, .008), (a+.12, y+.006, .024), (a+.3, y-.004, .034), (a+.42, y-.016, .036)], .011)
    h.glasses("c_"+INK, .0215, .0024, None)
    ex, ey, ez, er = h.eye
    for sx in (-1, 1):
        tube("head", M_ACC, ring((sx*.032, ey-.001, ez+er+.0035), .0185, "z", 14, 3.6, 5.8), .0010, 4)
    h.headphones("c_"+DARK, neck=True)


@who
def wolan():
    h = Head("ba9782", w=.95, jaw=.9, nose=1.05, nosew=.85, cheek=1.2, age=.8)
    h.face("56646e", "8d8a88", open_=.26, browang=-.1, browt=.8, mouth=.019, smile=-.15, lipc="7a4e48", bags=.7)
    h.shell("9b9896", [(0, .212), (.5, .205), (.9, .175), (1.2, .11), (1.6, .07), (3.2, .0)], .012, 40, .18)
    h.curtain("9b9896", .95, 5.33, 17, .035, .013, .012, 6)
    h.lock("9b9896", [(.15, .245, .012), (-.35, .225, .017), (-.75, .185, .016), (-1.0, .13, .012), (-1.02, .075, .008)], .017)
    h.lock("9b9896", [(.2, .245, .012), (.55, .225, .017), (.85, .185, .016), (1.05, .13, .012), (1.04, .075, .008)], .015)
    h.lock("c4c0ba", [(.1, .247, .014), (-.45, .22, .020), (-.85, .17, .018), (-1.03, .11, .013)], .006)
    h.glasses("c_"+BRASS, .0165, .0013, None, square=1)
    # Zeszyt w lewej dłoni.
    box("hand_l", "c_3b2f4a", (.035, .10, .0), (.020, .20, .15))
    box("hand_l", "c_b8a98c", (.035, .102, .004), (.015, .19, .148))
    tube("hand_l", M_ACC, [(.024, .02, .045), (.024, .185, .045)], .003, 4)


@who
def jarek():
    h = Head("9e755c", w=.98, jaw=.95, nose=1.15, nosew=1.1, brow=.9)
    h.face("4a3a26", "1a1310", open_=.44, browang=.35, browy=.155, mouth=.024, smile=.8)
    h.shell("1a1310", HL_M, .012, 11, .3)
    h.curls("1a1310", HL_M, 95, .016, (.011, .016))
    h.tache("1a1310", .0032, .022, .004, .02, .0655)
    h.patch(0, .028, .006, .009, "1a1310", .003, .2)
    h.headphones("c_"+DARK, mic=True)


@who
def ewa():
    h = Head("8c6954", w=.95, jaw=.92, nose=.95, cheek=1.3, brow=1.)
    h.face("6d7446", "14100f", open_=.22, browang=-.4, browt=.95, mouth=.018, lashes=.0015)
    h.shell("14100f", HL_F, .009)
    h.fringe("14100f", 5, -.2, .95, .150, .125, .011, .010, 8, .1)
    # Chusta na nosie i ustach, zsunięta pod oczy.
    h.cloth("head", "c_3a4038", lambda a: -.046, lambda a: .100+.012*cos(a)-.004*sin(a*6)**2, lambda a, y, t: .0065+.0016*sin(a*13+y*120)+.003*t*(1-t), 48, 16)
    h.ink([(.041, .110), (.055, .104)], .0018, "a88a74", .001)
    h.ink([(.043, .105), (.056, .098)], .0014, "a88a74", .001)


@who
def rudy():
    h = Head("bd9179", w=1.08, jaw=1.18, nose=1.0, nosew=1.35, cheek=1.6, age=.35)
    h.face("5b7050", "8a4a1e", open_=.33, browang=.15, browt=1.5, mouth=.024, smile=.6)
    h.shell("8a4a1e", [(0, .222), (.5, .222), (.8, .190), (1.1, .150), (1.4, .115), (2.1, .06), (3.2, .03)], .009, 34)
    for i in range(7):
        a = -.75+i*.25
        h.lock("9a5522", [(a, .215, .008), (a*.8+.1, .238, .017), (a*.5+.3, .25, .016), (a+2.2, .235, .012)], .013)
    h.beard("8a4a1e", .030, .012, .080, w=.012)
    h.tache("9a5522", .0075, .042, .006, .10)
    tube("head", "c_c9a05a", ring((-(h.prof(.1)[0]+.004), .096, -.004), .007, "x", 12), .0014, 5, close=True)
    for sx in (-1, 1):
        ell("chest", M_ACC, (sx*.026, .115, .125), (.026, .017, .009), 10, 6)
    ell("chest", "c_"+INK, (0, .115, .130), .009, 8, 6)


@who
def nina():
    h = Head("c69e88", w=.94, jaw=.86, nose=.85, nosew=.85, cheek=1.2, brow=.6, lip=1.3)
    h.face("7a5a2a", "3a2f3c", open_=.36, browang=-.05, browy=.154, browt=.7, mouth=.019, smile=.5, lipc="4d2a44", lashes=.0020)
    h.shell("4a3a78", HL_F, .012, 30, .2)
    h.fringe("5a479a", 7, -.9, .5, .135, .150, .014, .013, 5, -.35, .004)
    h.curtain("4a3a78", 1.0, 3.6, 10, .075, .014, .012, 3)
    h.curtain("5a479a", 3.7, 5.3, 9, .015, .014, .013, 3)
    for sx, y0 in ((-1, .055), (1, .055)):
        tube("head", M_ACC, ring((sx*(h.prof(.09)[0]+.008), y0+.022, .0), .016, "x", 16), .0020, 5, close=True)
    # Okulary przeciwsłoneczne na czole.
    keep = h.eye
    h.eye = (keep[0], .205, h.S(.03, .205)+.004, keep[3])
    h.glasses("c_"+BRASS, .023, .0020, "c_1c1a26", y=.205, z=.004, arms=False)
    h.eye = keep
    for sx in (-1, 1):
        tube("head", "c_"+BRASS, [(sx*.055, .207, h.S(.03, .205)+.004), (sx*.092, .19, .04), (sx*.090, .165, -.01)], .0018, 5)


@who
def lena():
    h = Head("5a3e31", w=.97, jaw=.92, nose=.85, nosew=1.35, cheek=1.3, lip=1.7, brow=.7)
    h.face("33221a", "14100f", open_=.38, browang=.1, browt=.8, mouth=.022, smile=.5, lipc="5c3230", lashes=.0018)
    line = [(0, .215), (.6, .205), (1.0, .165), (1.4, .125), (3.2, .05)]
    h.shell("1b1413", line, .026, 9, .1, .03)
    h.curls("1b1413", line, 170, .040, (.015, .022))
    h.headphones("c_"+DARK, mic=True)
    for sx in (-1, 1):
        tube("head", "c_c9a05a", ring((sx*(h.prof(.08)[0]+.004), .072, .004), .010, "x", 12), .0014, 5, close=True)


@who
def zofia():
    h = Head("b08a76", w=.97, jaw=.95, nose=1.05, cheek=1.0, age=.6)
    h.face("4f5f58", "4a3a30", open_=.24, browang=-.12, browt=.9, mouth=.020, smile=-.2, lipc="6f463e", bags=1.3)
    h.shell("4a3a30", HL_F, .010, 36, top=.225)
    h.hat("c_c4b99f", .188, .013, tilt=.018)
    h.band("c_c4b99f", .180, .200, .014, .018)
    z = h.S(0, .2)+.019
    box("head", M_ACC, (0, .218, z-.006), (.022, .007, .004), rot("X", -.35))
    box("head", M_ACC, (0, .218, z-.006), (.007, .022, .004), rot("X", -.35))
    ell("head", "c_4a3a30", (0, .150, -.122), (.034, .030, .026), 14, 9)
    for sx in (-1, 1):
        h.lock("4a3a30", [(sx*1.0, .19, .010), (sx*1.12, .14, .010), (sx*1.05, .09, .007)], .006)
    # Maseczka opuszczona na brodę.
    h.cloth("head", "c_8fa39a", lambda a: -.006, lambda a: .036-.006*abs(a), lambda a, y, t: .006+.0012*sin(t*18), 26, 12, -.95, .95)
    for sx in (-1, 1):
        tube("head", "c_c4b99f", [h.P(sx*.95, .028, .005), h.P(sx*1.25, .07, .004), h.P(sx*1.5, .10, .004)], .0012, 4)
    # Stetoskop.
    pts = [(-.07, .13, .03), (-.085, .09, .11), (-.05, .0, .16), (0, -.045, .165), (.05, .0, .16), (.085, .09, .11), (.07, .13, .03)]
    tube("chest", "c_"+INK, pts, .006, 6)
    tube("chest", "c_"+INK, [(0, -.045, .165), (.01, -.12, .168)], .005, 6)
    tube("chest", "c_"+STEEL, [(.01, -.135, .162), (.01, -.135, .178)], .020, 14)


@who
def teo():
    h = Head("a77f69", w=.98, jaw=1.0, nose=1.25, nosew=1.1, brow=1.1, age=1., hook=.7)
    h.face("5c564a", "c0b8ac", open_=.24, browang=.2, browt=1.4, mouth=.019, bags=1.)
    h.shell("a8a197", SIDES, .007, top=.19)
    h.tache("c8c0b4", .0095, .034, .012)
    h.tache("b5ada2", .0065, .030, .018)
    h.glasses("c_"+STEEL, .017, .0014, None, y=.122)
    # Czapka motorniczego.
    h.band("c_1f2a3a", .172, .200, .012, .008)
    ell("head", "c_2a3850", (0, .230, -.004), (.120, .030, .130), 24, 9)
    tube("head", "c_1f2a3a", [np.array((.117*cos(t), .226, -.004+.130*sin(t))) for t in np.linspace(0, tau, 28)[:-1]], .004, 5, close=True)
    h.visor("c_"+INK, .176, .045, 1.05, .022, .012, .008)
    z = h.S(0, .19)+.013
    tube("head", M_ACC, [(0, .188, z), (0, .188, z+.006)], .013, 12)
    tube("head", "c_"+BRASS, [(-.05, .180, h.S(.05, .18)+.013), (0, .178, z+.001), (.05, .180, h.S(.05, .18)+.013)], .0022, 5)


@who
def iga():
    h = Head("b48c74", w=.98, jaw=.96, nose=.9, nosew=1.1, cheek=1.1)
    h.face("4a6a58", "5a3a20", open_=.36, browang=-.2, browt=1.1, mouth=.021, smile=.15, lipc="744a40")
    r = random.Random(7)
    for i in range(16):
        x, y = r.uniform(-.05, .05), r.uniform(.088, .112)
        h.patch(x, y, .0015, .0015, "6e4a38", .0012 if abs(x) > .015 else .0014)
    h.shell("5a3a20", HL_M, .012, 16, .5, top=.205)
    for i in range(15):
        a = -1.2+i*.17
        h.lock("5a3a20", [(a, .185 if abs(a) < .8 else .15, .008), (a*1.02, .19, .020), (a*1.1+.1, .175, .028), (a*1.15+.16, .160, .030)], .010)
    # Kask górniczy z lampą.
    h.hat("c_8a6a1e", .190, .018, tilt=.006)
    h.band("c_6e5418", .186, .194, .024, .006)
    h.visor("c_8a6a1e", .192, .024, 1.2, .004, .018, .006)
    for a in (-.35, 0, .35):
        tube("head", "c_6e5418", [h.P(a+(0 if t < .5 else pi), .20+.052*sin(pi*t), .021) for t in np.linspace(0.02, .98, 14)], .003, 5)
    z = h.S(0, .215)+.022
    tube("head", "c_"+DARK, [(0, .215, z-.012), (0, .215, z+.014)], .020, 14)
    tube("head", "c_fff1d6", [(0, .215, z+.013), (0, .215, z+.0165)], .016, 14)
    w = h.prof(.135)[0]
    tube("head", M_ACC, [(w+.008, .150, -.03), (w+.004, .140, .055)], .0035, 6)


@who
def marek():
    h = Head("8a674f", w=.98, jaw=.92, nose=1.35, nosew=1.0, brow=1.1, cheek=.9, age=.6, hook=.8)
    h.face("3a2a1c", "1f1916", open_=.20, browang=-.15, browt=1.0, mouth=.021, smile=.35, bags=.8)
    h.shell("1f1916", HL_M, .010, 44, .15)
    h.curtain("1f1916", 1.7, 4.58, 11, .045, .012, .010, 5)
    h.lock("8d867c", [(.4, .24, .013), (1.0, .20, .014), (1.5, .15, .012), (1.9, .10, .010)], .010)
    h.tache("1f1916", .0040, .024, .006, .05)
    for i in range(3):
        h.lock("1f1916" if i != 1 else "5a534c", [np.array(((i-1)*.007, .028, h.S(0, .03)+.003)), np.array(((i-1)*.008, .008, .092)), np.array(((i-1)*.004, -.018, .094)), np.array((0, -.036, .088))], .008)
    # Lupa jubilerska na opasce.
    h.band("c_"+LEATHER, .182, .192, .012, 0)
    ex, ey, ez, er = h.eye
    c = np.array((ex+.001, ey+.001, ez+er+.002))
    tube("head", "c_"+BRASS, [c, c+np.array((.002, .002, .026))], .016, 14)
    tube("head", M_ACC, [c+np.array((.002, .002, .0255)), c+np.array((.002, .002, .028))], .012, 12)
    tube("head", "c_"+BRASS, [c+np.array((.012, .008, .008)), (.056, .16, .08), (.058, .187, .070)], .0026, 5)


@who
def grzes():
    h = Head("bd977e", w=.93, jaw=.9, nose=.95, cheek=.8, brow=.6, eye=1.14)
    h.face("5a6a78", "5a4632", open_=.52, browang=.55, browy=.158, browt=.8, mouth=.016, smile=-.2, ears=1.35)
    h.shell("5a4632", HL_M, .005, 50, .4, top=.21)
    # Za duży hełm wartownika.
    h.hat("c_3c4636", .176, lambda a, y: .030, tilt=.004)
    h.band("c_2e362a", .168, .178, .036, .004)
    h.visor("c_3c4636", .176, .014, 1.3, .008, .032, .004)
    for sx in (-1, 1):
        tube("head", "c_"+LEATHER, [h.P(sx*1.45, .175, .02), h.P(sx*1.35, .09, .008), h.P(sx*.9, .02, .006), h.P(sx*.35, -.006, .006), h.P(0, -.008, .006)], .0035, 5, .5)
    a = h.P(0, .215, .031)
    box("head", M_ACC, a, (.030, .012, .006), rot("X", -.5))
    # Latarka w prawej dłoni (klip Idle_Torch_Loop trzyma ją przed sobą).
    tube("hand_r", "c_"+DARK, [(-.030, .085, -.07), (-.030, .085, .07)], .017, 12)
    tube("hand_r", "c_"+STEEL, [(-.030, .085, .07), (-.030, .085, .10)], [.018, .028], 14)
    tube("hand_r", "c_fff1d6", [(-.030, .085, .099), (-.030, .085, .103)], .024, 14)


@who
def witek():
    h = Head("8f6851", w=1.05, jaw=1.25, chin=1.05, nose=.95, nosew=1.45, brow=1.6, cheek=1.2, age=.45)
    h.face("4a3624", "231a15", open_=.24, browang=-.3, browt=1.2, mouth=.023, smile=.1, ears=1.1)
    h.stubble("5e4638")
    h.patch(.004, .118, .010, .006, "c4b99f", .0035)
    h.ink([(-.052, .165), (-.040, .160)], .0020, "a88a74")
    h.ink([(.030, .048), (.036, .036)], .0018, "a88a74")
    h.band("c_c9bda4", .178, .200, .006, .004)
    z = h.S(0, .19)+.0075
    box("head", M_ACC, (0, .190, z), (.040, .012, .003))
    # Owijki bokserskie.
    for hand in ("hand_r", "hand_l"):
        k = -1 if hand == "hand_r" else 1
        for i in range(6):
            y = -.03+i*.024
            tube(hand, "c_c9bda4", [(.0+(.036 if i > 2 else .031)*cos(t), y+.004*sin(2*t), (.046 if i > 2 else .034)*sin(t)) for t in np.linspace(0, tau, 14)[:-1]], .009, 6, .5, close=True)


@who
def kuba():
    h = Head("a77e67", w=1.06, jaw=1.12, nose=1.0, nosew=1.4, cheek=1.4, brow=1.)
    h.face("5a4a30", "3a2a1e", open_=.36, browang=.5, browy=.155, browt=1.2, mouth=.022, smile=.35)
    h.stubble("6a5042")
    h.shell("3a2a1e", HL_M, .006, top=.21)
    h.hat("c_4a5a3a", .178, lambda a, y: .014+.0018*sin(a*28), tilt=.012, cols=84)
    h.band("c_3c4a30", .168, .196, .017, .012)
    p = h.P(pi*.9, .249, .026)
    for i in range(14):
        t = tau*i/14
        ell("head", "c_b8a98c", (0+.012*cos(t), .272+.008*sin(2.3*t), -.01+.012*sin(t)), .009, 7, 5)
    tube("head", M_ACC, [h.P(.35, .182+.012, .021), h.P(.6, .180+.012, .021)], .005, 5, .4)
    for x, y in ((.048, .170), (-.055, .150)):
        h.patch(x, y-.012, .002, .004, "c8d0d0", .0016)


@who
def pawel():
    h = Head("b28e79", w=.92, jaw=.95, chin=1.05, nose=1.4, nosew=.9, cheek=.8, age=.4)
    h.face("565e66", "2a211c", open_=.26, browang=.1, browt=1., mouth=.018, smile=-.25)
    h.shell("2a211c", HL_M, .006, 44, top=.20)
    h.tache("2a211c", .0070, .044, .004, .11)
    h.band("c_2c3648", .176, .204, .012, .010)
    ell("head", "c_36445c", (0, .236, .002), (.116, .028, .128), 24, 9, rot("X", .10))
    h.visor("c_"+INK, .180, .042, 1.0, .020, .012, .010)
    z = h.S(0, .194)+.013
    box("head", M_ACC, (0, .193, z), (.030, .014, .004))
    # Gwizdek i notes na sznurku.
    tube("chest", "c_b8a98c", [(-.06, .13, .06), (-.03, .03, .155), (0, -.02, .165), (.03, .03, .155), (.06, .13, .06)], .0022, 4)
    tube("chest", "c_"+BRASS, [(-.012, -.032, .168), (.016, -.032, .168)], .010, 10)
    box("hand_l", "c_"+LEATHER, (.035, .10, 0), (.012, .20, .14))
    box("hand_l", "c_cfc4b0", (.043, .095, 0), (.006, .17, .125))
    box("hand_l", "c_"+STEEL, (.047, .185, 0), (.010, .018, .05))


@who
def ola():
    h = Head("bd957d", w=1.02, jaw=.86, chin=.95, nose=.62, nosew=1.0, cheek=1.7, brow=.3, eye=1.28)
    h.face("4a6a3a", "6a4422", open_=.46, browang=.15, browy=.160, browt=.75, mouth=.018, smile=.9, lipc="7c5046", lashes=.0016)
    r = random.Random(5)
    for i in range(12):
        h.patch(r.uniform(-.042, .042), r.uniform(.090, .108), .0016, .0016, "7a5440", .0013)
    h.shell("6a4422", HL_F, .011, 30)
    h.fringe("6a4422", 7, -.75, .75, .175, .160, .013, .011, 2, 0, .008, .212)
    for sx in (-1, 1):
        b = h.P(sx*1.75, .165, .02)
        tube("head", M_ACC, ring(b, .012, "x", 10), .0045, 6, close=True)
        p = b
        for i in range(5):
            q = p+np.array((sx*.010, -.024-.002*i, -.002))
            ell("head", "c_6a4422", (p+q)/2, (.0145-.0014*i, .017, .0145-.0014*i), 10, 7)
            p = q
        tube("head", M_ACC, ring(p, .008, "y", 10), .0035, 5, close=True)
        h.lock("6a4422", [p, p+np.array((0, -.012, .003)), p+np.array((sx*.004, -.026, 0)), p+np.array((sx*.008, -.036, -.004))], .010)
    # Papierowa czapka konduktorki.
    h.band("c_b8a98c", .206, .236, .018, .006)
    ell("head", "c_a8987a", (0, .243, -.004), (.078, .017, .092), 18, 7)
    h.visor("c_a8987a", .210, .030, .9, .010, .016, .006, .003)
    z = h.S(0, .218)+.018
    tube("head", "c_5a4a8a", [(0, .222, z), (0, .222, z+.003)], .009, 10)


@who
def stas():
    h = Head("c6a088", w=1.05, jaw=.88, chin=.92, nose=.55, nosew=1.1, cheek=1.9, brow=.3, eye=1.32)
    h.face("5a4a3a", "9a7a44", open_=.48, browang=.4, browy=.161, browt=.7, mouth=.017, smile=1., ears=1.2, lipc="8a5a4c")
    box("mouth", "c_e6dcc6", (-.004, .0010, .0012), (.0052, .0042, .002))
    h.shell("9a7a44", [(0, .185), (.7, .182), (1.0, .160), (1.3, .125), (1.7, .10), (2.2, .06), (3.2, .045)], .012, 22, .2, top=.22)
    h.fringe("9a7a44", 9, -.95, .95, .160, .156, .014, .013, 6, 0, .003, .212)
    # Czapka ze śmigłem: dron.
    h.hat("c_"+"3a5a86", .205, .018, tilt=.004)
    h.band("c_c9a05a", .198, .210, .020, .004)
    tube("head", "c_"+STEEL, [(0, .268, -.006), (0, .300, -.006)], .003, 6)
    for k in (0, pi):
        m = rot("Y", .5+k)
        ell("head", M_ACC, np.array((0, .300, -.006))+m@np.array((.030, 0, 0)), (.030, .0022, .010), 12, 6, m@rot("X", .3))
    ell("head", "c_"+STEEL, (0, .302, -.006), .006, 8, 6)


@who
def bogna():
    h = Head("9e765e", w=1.02, jaw=1.0, nose=1.0, nosew=1.15, cheek=1.3, age=.6)
    h.face("4e3c28", "332822", open_=.30, browang=.05, browt=.9, mouth=.022, smile=.45, lipc="6a3f36")
    h.shell("332822", HL_F, .011, 38)
    h.lock("8d867c", [(.05, .247, .012), (.45, .225, .015), (.9, .18, .014), (1.4, .13, .012), (2.0, .12, .012)], .012)
    h.lock("332822", [(.0, .247, .012), (-.45, .225, .015), (-.9, .18, .014), (-1.4, .13, .012), (-2.0, .12, .012)], .013)
    c = np.array((0, .205, -.125))
    ell("head", "c_332822", c, (.040, .036, .034), 16, 10)
    for sx, col in ((-1, STEEL), (1, BRASS)):
        d = norm((sx*1., .55, -.05))
        tube("head", "c_"+col, [c-d*.075, c+d*.075], .0028, 6)
        ell("head", M_ACC, c+d*.078, .007, 9, 6)
    h.glasses("c_7a4a22", .0185, .0022, None, y=.118, z=.006)
    for sx in (-1, 1):
        tube("head", "c_c9a05a", [(sx*(h.prof(.12)[0]+.004), .10, -.01), (sx*.082, .04, .0), (sx*.07, -.02, .03)], .0012, 4)
    # Miarka krawiecka na szyi i poduszka z igłami.
    pts = [(-.05, -.12, .168), (-.075, .0, .162), (-.085, .10, .10), (-.06, .14, .0), (.06, .14, .0), (.085, .10, .10), (.075, .0, .162), (.06, -.17, .165)]
    tube("chest", "c_c9a04a", pts, .012, 6, .15, [(0, 0, 1), (0, 0, 1), (-.4, .4, 1), (0, 1, 0), (0, 1, 0), (.4, .4, 1), (0, 0, 1), (0, 0, 1)])
    ell("chest", "c_5a3a6a", (-.10, .03, .135), (.026, .026, .018), 12, 8)
    for i in range(6):
        b = np.array((-.10+.014*cos(i), .03+.014*sin(i*1.7), .148))
        tube("chest", "c_"+STEEL, [b, b+np.array((.004*cos(i), .004*sin(i), .018))], .0010, 4)
        ell("chest", M_ACC, b+np.array((.004*cos(i), .004*sin(i), .019)), .0026, 6, 4)


@who
def feliks():
    h = Head("ad856e", w=1.0, jaw=1.0, nose=1.25, nosew=1.3, brow=1.6, age=1.)
    h.face("4a4438", "6a6259", open_=.20, browang=-.1, browt=2.1, mouth=.018, smile=-.35, bags=1.2, ears=1.2)
    h.shell("7d756b", SIDES, .013, 24, .4, top=.205)
    h.tache("6a6259", .0085, .028, .016)
    # Opaska z lupą uniesiona na czoło.
    h.band("c_"+LEATHER, .176, .192, .008, 0)
    z = h.S(0, .2)+.012
    box("head", "c_"+DARK, (0, .206, z+.010), (.092, .032, .014), rot("X", -.75))
    box("head", M_ACC, (0, .208, z+.018), (.076, .020, .004), rot("X", -.75))
    # Szydło za uchem i nić.
    w = h.prof(.135)[0]
    tube("head", "c_"+WOODC, [(-(w+.008), .150, -.035), (-(w+.006), .142, .015)], .005, 7)
    tube("head", "c_"+STEEL, [(-(w+.006), .142, .015), (-(w+.004), .137, .05)], .0016, 5)
    box("chest", "c_"+LEATHER, (0, -.06, .150), (.24, .26, .012), rot("X", -.05))
    for sx in (-1, 1):
        tube("chest", "c_"+LEATHER, [(sx*.10, .06, .150), (sx*.095, .13, .06), (sx*.08, .13, -.03)], .010, 6, .3, [(0, 0, 1), (0, 1, .6), (0, 1, 0)])
        tube("chest", "c_"+BRASS, [(sx*.10, .055, .157), (sx*.10, .055, .162)], .007, 8)


WOODC = "7a5a38"


@who
def kaja():
    h = Head("906f5c", w=.98, jaw=.95, nose=.95, cheek=1.2)
    h.face("6a5a2e", "2a201a", open_=.22, browang=-.15, browt=1., mouth=.020, smile=-.1, lipc="5e3c34", bags=.8)
    h.shell("2a201a", HL_F, .010, 22, top=.21)
    h.fringe("2a201a", 4, -.8, .1, .165, .150, .011, .010, 9, 0, .008, .20)
    for i, (x, y, rx, ry) in enumerate([(.045, .092, .014, .010), (-.020, .172, .018, .008), (-.050, .070, .010, .012), (.006, .020, .012, .006)]):
        h.patch(x, y, rx, ry, "221d1c", jag=.55, seed=i+2)
    # Uszanka z opuszczonymi klapami.
    h.hat("c_4a3a2a", .190, .020, tilt=.010)
    def fur(c, n, rad, seed):
        r = random.Random(seed)
        for i in range(n):
            ell("head", "c_8a7050" if i % 3 else "c_6e573c", np.array(c)+np.array([r.uniform(-1, 1)*v for v in rad]), r.uniform(.010, .014), 7, 5)
    for i in range(18):
        a = -1.15+i*2.3/17
        for dy in (0, .015, .028):
            ell("head", "c_8a7050" if (i+int(dy*100)) % 3 else "c_6e573c", h.P(a, .192+dy, .022), (.012, .011, .010), 7, 5)
    for sx in (-1, 1):
        w = h.prof(.12)[0]
        ell("head", "c_4a3a2a", (sx*(w+.014), .115, -.006), (.012, .070, .036), 12, 9)
        fur((sx*(w+.012), .105, .002), 26, (.006, .062, .032), 3)
        tube("head", M_ACC, [(sx*(w+.012), .052, .0), (sx*(w+.006), .0, .012), (sx*(w-.002), -.045, .018)], .0025, 5)


@who
def bruno():
    h = Head("a97f67", w=1.10, jaw=1.28, chin=1.05, nose=1.05, nosew=1.5, cheek=1.5, age=.3)
    h.face("4f6a78", "6a4424", open_=.36, browang=.3, browy=.155, browt=1.5, mouth=.028, smile=1.1)
    box("mouth", "c_ddd2bb", (0, .0012, .0008), (.034, .0036, .002))
    h.beard("6a4424", .012, .009, .074, tache=False, w=.010)
    h.shell("6a4424", HL_M, .007, top=.21)
    h.patch(.044, .153, .010, .006, "a8846e", .0048)
    h.hat("c_9a7a2a", .188, .020, tilt=.006)
    h.band("c_7a601e", .183, .192, .027, .006)
    h.visor("c_9a7a2a", .190, .034, 1.0, .010, .020, .006)
    tube("head", "c_7a601e", [h.P(0 if t < .5 else pi, .20+.052*sin(pi*t), .024) for t in np.linspace(0.02, .98, 16)], .007, 6, .6)
    w = h.prof(.19)[0]
    for sx in (-1, 1):
        tube("head", "c_"+DARK, [(sx*(w+.022), .190, .0), (sx*(w+.030), .165, -.004), (sx*(w+.018), .125, -.006)], .004, 5)
        tube("head", "c_"+DARK, [(sx*(w+.0), .118, -.006), (sx*(w+.022), .118, -.006)], .027, 14)
        tube("head", M_ACC, [(sx*(w+.021), .118, -.006), (sx*(w+.0245), .118, -.006)], .012, 12)


@who
def irena():
    h = Head("bd9e8a", w=.95, jaw=.92, nose=1.05, nosew=.9, cheek=1.2, age=.85)
    h.face("50606a", "8a8580", open_=.30, browang=.12, browt=.8, mouth=.019, smile=.45, lipc="7a4a44")
    h.shell("b4aea6", HL_F, .012, 34, .2, top=.215)
    for sx in (-1, 1):
        h.lock("b4aea6", [(sx*.25, .205, .010), (sx*.75, .195, .016), (sx*1.15, .165, .016), (sx*1.6, .115, .014), (sx*2.3, .10, .012)], .016)
        ell("head", "c_e6dcc6", (sx*(h.prof(.09)[0]+.007), .088, -.002), .0058, 9, 6)
    ell("head", "c_b4aea6", (0, .115, -.120), (.042, .034, .026), 16, 10)
    # Kepi konduktorki.
    h.band("c_2a3850", .196, .236, .015, .012)
    ell("head", "c_36486a", (0, .248, -.004), (.092, .020, .106), 22, 8, rot("X", .12))
    h.band(M_ACC, .200, .208, .0175, .012)
    h.visor("c_"+INK, .200, .034, .9, .016, .015, .012)
    z = h.S(0, .222)+.018
    tube("head", "c_"+BRASS, [(0, .232, z-.003), (0, .232, z+.003)], .012, 12)
    # Broszka z numerem i kasownik na łańcuszku.
    tube("chest", "c_"+BRASS, [(-.075, .04, .152), (-.075, .04, .160)], .015, 12)
    tube("chest", "c_"+BRASS, [(-.05, .13, .07), (0, -.01, .165), (.05, .13, .07)], .0018, 4)
    box("chest", "c_"+STEEL, (0, -.035, .172), (.026, .05, .014))


@who
def olek():
    h = Head("b48a70", w=.94, jaw=.9, nose=1.0, cheek=.9, brow=.6, eye=1.08)
    h.face("4a5a6a", "2f2018", open_=.42, browang=.2, browy=.156, browt=.9, mouth=.021, smile=.7)
    for x, y in ((-.045, .066), (-.040, .058), (.047, .080), (.012, .176), (.043, .060)):
        h.patch(x, y, .0022, .0022, "8a5a48", .0018)
    h.shell("2f2018", HL_M, .011, 18, .4, top=.196)
    h.fringe("2f2018", 5, -.4, .7, .172, .160, .011, .008, 6, .15, .006, .188)
    # Czapka daszkiem do tyłu.
    h.hat("c_3a6a48", .192, .017, tilt=-.012)
    h.band("c_2c5238", .188, .198, .018, -.012)
    h.visor("c_2c5238", .180, .048, .85, .012, .016, 0, .004, back=True)
    ell("head", M_ACC, (0, .268, -.004), .007, 8, 5)
    h.headphones("c_"+DARK, neck=True)


@who
def lucja():
    h = Head("b48b74", w=1.08, jaw=1.06, nose=.95, nosew=1.3, cheek=2.0, brow=.6, age=.95)
    h.face("4c4a3c", "8d867c", open_=.30, browang=.45, browt=1.0, mouth=.020, smile=.7, lipc="74473e")
    h.shell("a39b90", HL_F, .008, top=.225)
    h.fringe("a39b90", 5, -.5, .5, .190, .182, .012, .009, 3, 0, .004, .212)
    # Chusta wiązana pod brodą.
    def scarf(a, y):
        return .017+.0022*sin(a*11+y*60)+.004*smooth(-y, -.09, -.02)
    h.cloth_open("head", "c_4a4a7c", lambda y: float(np.interp(y, [-.046, .0, .02, .06, .12, .17, .200, .212], [.05, .55, .85, 1.12, 1.16, .92, .45, .0])), scarf, -.046, .2528, 48, 26)
    r = random.Random(8)
    for i in range(46):
        a, y = r.uniform(-pi, pi), r.uniform(.0, .245)
        if abs(a) < 1.25 and y < .215:
            continue
        ell("head", "c_c9a05a", h.P(a, y, scarf(a, y)+.0008), (.0042, .0042, .0042), 6, 4)
    ell("head", "c_4a4a7c", (0, -.022, .068), (.016, .014, .012), 10, 7)
    for sx in (-1, 1):
        h.lock("4a4a7c", [np.array((0, -.022, .070)), np.array((sx*.022, -.034, .082)), np.array((sx*.034, -.062, .086)), np.array((sx*.030, -.090, .088))], .014, .35, 8, .6)
    # Klamerki przypięte do fartucha.
    for i in range(6):
        c = np.array((-.10+.036*i, .025-.012*abs(i-2.5)*.4, .150))
        box("chest", "c_"+("b08a56" if i % 2 else "8a6a3a"), c, (.010, .050, .014), rot("Z", (i-2.5)*.05))


@who
def tadek():
    h = Head("9c7158", w=1.0, jaw=.98, nose=1.15, nosew=1.1, cheek=1.3, age=.4)
    h.face("4a3a20", "2a1c14", open_=.36, browang=.55, browy=.157, browt=1.0, mouth=.025, smile=1.)
    box("mouth", "c_ddd2bb", (.0, .001, .0008), (.030, .0034, .002))
    box("mouth", "c_c9a04a", (.007, .001, .0014), (.0055, .0038, .002))
    h.shell("2a1c14", HL_M, .009, 30, top=.215)
    h.tache("2a1c14", .0026, .024, .003, .0, .0650)
    h.glasses("c_"+BRASS, .019, .0016, "c_5a4a1a", z=.002)
    # Kapelusz z metką i znaczkami.
    vs = [np.array((.0, .196, 0))]
    n = 36
    prof_ = [(.086, .196, 1.12), (.150, .186, 1.08), (.152, .191, 1.08), (.090, .204, 1.12), (.086, .240, 1.12), (.074, .272, 1.10), (.040, .268, 1.05), (.0, .262, 1)]
    vs, fs = [], []
    for R, y, k in prof_:
        for j in range(n):
            t = tau*j/n
            vs.append((R*cos(t), y+(.010*cos(2*t) if R > .14 else 0), R*k*sin(t)-.006))
    for i in range(len(prof_)-1):
        for j in range(n):
            m = (j+1) % n
            fs.append((i*n+j, i*n+m, (i+1)*n+m, (i+1)*n+j))
    add("head", "c_4a3a5a", vs, fs)
    tube("head", M_ACC, [(.091*cos(t), .212, .091*1.12*sin(t)-.006) for t in np.linspace(0, tau, 30)[:-1]], .008, 6, .3, [(cos(t), 0, sin(t)) for t in np.linspace(0, tau, 30)[:-1]], close=True)
    box("head", "c_cfc4b0", (.070, .238, .078), (.030, .042, .003), rot("Y", .72)@rot("Z", -.3))
    for i, col in enumerate(("c9a04a", "6a8a5a", "5a6a9a", "8d867c")):
        t = 1.0+i*.42
        c = np.array((.088*cos(t+.9), .235+.008*(i % 2), .088*1.12*sin(t+.9)-.006))
        tube("head", "c_"+col, [c, c*np.array((1.06, 1, 1.06))], .009, 10)
    for i, col in enumerate(("c9a04a", "5a6a9a", "6a8a5a")):
        tube("chest", "c_"+col, [(.07+.012*(i % 2), .03-.036*i, .150), (.07+.012*(i % 2), .03-.036*i, .158)], .013, 10)


@who
def wiesia():
    h = Head("c0a18f", w=.92, jaw=.9, chin=1.0, nose=1.3, nosew=.8, cheek=1.3, age=.8, hook=.6)
    h.face("5a6a6a", "77726c", open_=.20, browang=-.35, browt=.8, mouth=.017, smile=-.5, lipc="70504a", lashes=.0014)
    h.shell("cdc7bd", HL_F, .009, 60, .3)
    c = np.array((0, .240, -.085))
    for i in range(3):
        tube("head", "c_cdc7bd", ring(c+np.array((0, .010*i, -.004*i)), .032-.008*i, "y", 16), .012-.001*i, 7, close=True)
    ell("head", "c_cdc7bd", c+np.array((0, .024, -.008)), .014, 10, 7)
    d = norm((1, .25, 0))
    tube("head", M_ACC, [c-d*.055+np.array((0, .01, 0)), c+d*.055+np.array((0, .01, 0))], .0026, 6)
    h.glasses("c_"+INK, .0165, .0020, None, square=1, y=.121, z=.003)
    # Lornetka na pasku.
    tube("chest", "c_"+LEATHER, [(-.06, .13, .03), (-.07, .05, .13), (-.035, -.06, .165)], .006, 5, .4, (0, 0, 1))
    tube("chest", "c_"+LEATHER, [(.06, .13, .03), (.07, .05, .13), (.035, -.06, .165)], .006, 5, .4, (0, 0, 1))
    for sx in (-1, 1):
        tube("chest", "c_"+DARK, [(sx*.030, -.045, .185), (sx*.034, -.135, .190)], [.018, .021, .028], 14)
        tube("chest", M_ACC, [(sx*.034, -.134, .190), (sx*.034, -.138, .190)], .022, 14)
    tube("chest", "c_"+STEEL, [(-.03, -.075, .186), (.03, -.075, .186)], .010, 8)


@who
def ida():
    h = Head("cead9a", w=.92, jaw=.86, nose=.85, nosew=.85, cheek=1.3, brow=.5, eye=1.08)
    h.face("6a5a8a", "4a3a30", open_=.28, browang=.45, browt=.7, mouth=.017, smile=-.2, lipc="8a645a", bags=1.6)
    h.shell("4a3a30", HL_F, .0035, 90, .6, .010)
    for y, a0 in ((.200, 1.25), (.182, 1.32)):
        pts = [h.P(a0+.09*i, y+.003*sin(i*2), .0045) for i in range(7)]
        tube("head", "c_c9ada0", pts, .0016, 5)
    for i in range(4):
        c = h.P(1.35+i*.16, .165-.006*i, .004)
        tube("head", "c_"+STEEL, [c, c*np.array((1.05, 1, 1.05))], .0055, 9)
        tube("head", M_ACC, [c*np.array((1.045, 1, 1.045)), c*np.array((1.06, 1, 1.06))], .0032, 8)


@who
def tymon():
    h = Head("9c745c", w=1.0, jaw=1.08, nose=1.0, brow=1.1)
    h.face("4f3a22", "1c1412", open_=.26, browang=-.3, browt=1.2, mouth=.021, smile=-.35, bags=1.2)
    h.stubble("5e463a")
    h.shell("1c1412", HL_M, lambda a, y: .005+.012*smooth(y, .19, .23), 26, .4)
    h.fringe("1c1412", 6, -.7, .3, .190, .180, .012, .014, 13, -.35)
    for i in range(3):
        c = h.P(-1.75, .10-.026*i, .003)
        box("head", "c_"+STEEL, c, (.008, .018, .016))
        box("head", M_ACC, c+np.array((-.004, 0, 0)), (.003, .010, .007))
    h.ink([(-.05, .118), (-.040, .104), (-.044, .090)], .0018, "b89a86")


@who
def ocalala():
    h = Head("7d5d4d", w=.92, jaw=.86, nose=.9, nosew=1.1, cheek=1.5, brow=.6, lip=1.3)
    h.face("33241a", "1c1512", open_=.24, browang=.4, browt=.7, mouth=.018, smile=.05, lipc="5a3a34", bags=1.5)
    h.shell("1c1512", HL_F, .0035, 90, .6, .010)
    for k, (y, t) in enumerate(((.205, .02), (.192, .03), (.180, .012))):
        h.band("c_c4b99f", y-.007, y+.007, .007+.001*k, t)
    h.patch(.044, .094, .013, .009, "c4b99f", .0022)


# --- detale stroju (rzutowane na siatkę cywila) ---
RAG = ["c_6a5a3a", "c_4e5a48", "c_5a4a6a", "c_7a5a38"]


@who
def seweryn():
    h = Head("a08270", w=.96, jaw=.94, chin=1.05, nose=1.25, nosew=.95, cheek=1.35, brow=1.25, long=1.06, age=1., hook=.6)
    h.face("6b5f86", "8d8986", open_=.26, browang=.35, browt=1.5, mouth=.020, smile=.15, bags=1.4)
    # Prawe oko zmętniało: biała rogówka z resztką dawnego blasku.
    ex, ey, ez, r = h.eye
    look = norm((.06, -.02, 1))
    ell("head", "c_cbbfca", np.array((-ex, ey, ez))+look*(r*.86), (.0082, .0082, .0040), 12, 6)
    ell("head", "c_a878a4", np.array((-ex, ey, ez))+look*(r*1.02), (.0030, .0030, .0014), 10, 5)
    # Blizna po odprysku kamertonu, od brwi do policzka.
    h.ink([(-.036, .166), (-.041, .148), (-.044, .112), (-.050, .094)], .0019, "d9c0b0", .002)
    # Długie siwe włosy zaczesane do tyłu i związane nisko sznurkiem.
    h.shell("8f8b89", [(0, .213), (.45, .210), (.75, .186), (1.05, .128), (1.6, .062), (2.2, .020), (pi, .010)], .013, 38, .45)
    for i, (a, w) in enumerate(((-.42, .011), (-.25, .012), (-.08, .012), (.10, .012), (.27, .012), (.44, .011))):
        h.lock(("a19c99", "938f8c")[i % 2], [(a, .204, -.004), (a*1.1, .226, .013), (a*1.3, .251, .012)], w, tip=.5, base=.35)
    h.curtain("827e7d", 1.75, 4.53, 17, -.030, .014, .005, 8, .002, .20)
    h.lock("a19c99", [(-.55, .226, .010), (-.95, .190, .017), (-1.20, .130, .014), (-1.28, .070, .012)], .0085)
    h.lock("a19c99", [(.62, .224, .010), (1.02, .185, .016), (1.24, .125, .013)], .0075)
    tube("head", "c_c9a05a", ring((0, -.012, -.098), .020, "y", 12), .0050, 5, close=True)
    for x in (-.012, 0, .012):
        h.lock("827e7d", [np.array((x*.6, -.008, -.100)), np.array((x, -.045, -.112)), np.array((x*1.2, -.085, -.108)), np.array((x*.5, -.120, -.100))], .013, tip=.2)
    h.beard("938f8c", .034, .009, .070, w=.010)
    h.tache("a5a09c", .0074, .029, .013)
    # Lewa dłoń: jaśniejszy ślad po pierścieniu, który zdjął ostatni.
    tube("hand_l", "c_d8c2b2", ring((.012, .092, .006), .0115, "y", 10), .0026, 5, close=True)


@wear
def w_mira(d):
    d.pocket(-.075, -.03, .07, .075, mat="c_4e4432")
    d.panel("c_4e4432", .078, -.035, .075, .095, .008)
    for i, (c, h) in enumerate((("c_"+STEEL, .05), (M_ACC, .03), ("c_"+BRASS, .06))):
        p = d.p(.056+.021*i, .015, .012)
        tube("chest", c, [p, p+np.array((.003, h, .002))], .006, 7)
    d.patch(-.075, .062, .05, .034, "c_8a6a3a", .06)
    d.seam([(0, .11), (.004, -.16)], .003)
    # Rolka taśmy na karabińczyku.
    c = d.p(.10, -.13, .012)
    tube("chest", "c_9a9488", ring(c, .026, "z", 16), .010, 6, close=True)


@wear
def w_wolan(d):
    for sx in (-1, 1):
        d.panel("c_"+shade(d.base, .75), sx*.050, .035, .055, .17, .010, skew=sx*.5)
        d.seam([(sx*.030, .115), (sx*.062, .02), (sx*.018, -.06)], .0024, d.light, off=.012)
    for y in (-.075, -.125, -.175):
        d.button(.012, y, "c_"+BRASS, .009)
    p = d.p(.075, .04, .016)
    ell("chest", "c_"+BRASS, p, (.014, .014, .005), 10, 6)
    ell("chest", M_ACC, p+np.array((0, 0, .004)), .006, 8, 6)
    d.panel(d.dark, -.085, -.055, .06, .014, .009)
    tube("chest", "c_c4b99f", [d.p(-.10, -.05, .010), d.p(-.085, -.028, .012), d.p(-.07, -.05, .010)], .006, 5, .5)


@wear
def w_szron(d):
    for sx in (-1, 1):
        d.pocket(sx*.082, -.015, .078, .080)
        d.seam([(sx*.055, .125), (sx*.10, .075), (sx*.135, .06)], .003)
    d.patch(.082, .062, .062, .030, "c_c4b99f")
    d.strap([(-.12, .10), (-.03, .0), (.06, -.10), (.11, -.17)], .017)
    for i in range(4):
        p = d.p(-.075+.036*i, .052-.040*i, .016)
        tube("chest", "c_"+BRASS, [p+np.array((-.006, -.016, 0)), p+np.array((.006, .016, 0))], .0065, 8)
    d.panel("c_c4b99f", 0, .06, .22, .036, .006, -1)


@wear
def w_bajt(d):
    d.panel("c_2a3040", -.07, -.02, .085, .07, .012)
    p = d.p(-.07, -.02, .013)
    box("chest", M_ACC, p, (.062, .040, .002))
    for i in range(3):
        d.button(-.095+.025*i, -.075, "c_6d737b", .006)
    pts = [d.p(-.04, -.03, .012), d.p(.03, .02, .02), d.p(.08, .07, .014), np.array((.06, .13, .10))]
    tube("chest", "c_"+INK, pts, .004, 6)
    d.patch(.075, .02, .045, .045, "c_4e5a48", .3)
    d.patch(.085, -.05, .038, .026, "c_7a5a38", -.15)
    d.button(.05, -.01, "c_c9a05a", .011)


@wear
def w_tomasz(d):
    for i in range(6):
        d.seam([(-.12, .07-.042*i), (.12, .07-.042*i)], .0028)
    for y in (.06, .01, -.04, -.09):
        d.button(0, y, "c_7a5a38", .009, .006)
    d.pocket(-.078, -.06, .07, .07, flap=False, mat="c_4e4432")
    tube("chest", "c_c9a05a", [d.p(-.05, -.03, .012), d.p(-.025, -.055, .014), d.p(0, -.04, .012)], .0020, 5)
    d.scarf("c_5a4a6a", "c_8a7a5a", tail=.10)


@wear
def w_hela(d):
    d.pocket(.0, -.10, .15, .085, flap=False, mat="c_6a4a2a")
    d.stitch([(-.10, .06), (.10, .06)])
    for x, h, c in ((-.045, .085, "c_7a5a38"), (-.015, .10, "c_"+STEEL), (.025, .075, "c_8a6a3a")):
        p = d.p(x, -.07, .014)
        tube("chest", c, [p, p+np.array((.004, h*.7, .003))], .005, 6)
        ell("chest", c, p+np.array((.005, h*.8, .004)), (.012, .018, .005), 9, 6)
    for x, y, r in ((.06, .02, .016), (-.06, .015, .010), (.05, -.02, .008)):
        d.patch(x, y, r*2, r*1.7, "c_5a4a34", .4, thread="c_5a4a34")


@wear
def w_jarek(d):
    for sx in (-1, 1):
        d.pocket(sx*.08, .0, .06, .055)
    d.patch(-.078, .062, .055, .040, "c_c9a04a", -.12)
    d.patch(.080, .064, .042, .042, "c_5a4a8a", .2)
    for i, c in enumerate(("c_c4b99f", M_ACC, "c_c9a05a", "c_8d867c")):
        d.button(-.095+.02*i, -.055+.008*(i % 2), c, .009)
    d.strap([(.11, .11), (.02, .0), (-.08, -.12)], .012, "c_3a2e26")


@wear
def w_ewa(d):
    d.strap([(-.11, .11), (-.02, .0), (.09, -.13)], .016, "c_2e2a22")
    for sx in (-1, 1):
        d.pocket(sx*.085, -.055, .062, .07)
    d.seam([(-.12, .06), (-.04, .03), (.05, .055), (.12, .03)], .0024)
    d.patch(.08, .045, .040, .055, "c_4a5040", .1)
    d.stitch([(-.09, .02), (-.075, .06)], "c_a88a74", gap=.008, w=.002)


@wear
def w_bogna(d):
    d.pocket(.045, -.10, .10, .08, flap=False, mat="c_5a4a6a")
    p = d.p(.045, -.06, .016)
    for k in (-1, 1):
        tube("chest", "c_"+STEEL, [p+np.array((k*.004, -.02, 0)), p+np.array((k*.006, .018, .002))], .0035, 5)
        tube("chest", "c_"+BRASS, ring(p+np.array((k*.013, .034, .003)), .013, "z", 12), .0032, 5, close=True)
    for i, c in enumerate(RAG):
        d.patch(-.09+.045*i, .035, .042, .040, c, .08*(-1)**i)


@wear
def w_feliks(d):
    for i, c in enumerate(("c_"+STEEL, "c_"+BRASS, "c_7a5a38")):
        p = d.p(-.03+.03*i, .015, .018)
        tube("chest", c, [p+np.array((0, -.03, .012)), p+np.array((0, .035, .012))], [.0055, .0035], 6)


@wear
def w_lena(d):
    d.panel("c_2a3040", .072, .0, .062, .085, .012)
    p = d.p(.072, .02, .0135)
    box("chest", M_ACC, p, (.040, .018, .002))
    for i in range(3):
        tube("chest", "c_6d737b", [d.p(.054+.018*i, -.018, .012), d.p(.054+.018*i, -.018, .018)], .006, 8)
    tube("chest", "c_"+INK, [d.p(.05, .04, .014), d.p(0, .06, .014), np.array((.03, .13, .10))], .003, 5)
    d.patch(-.075, .01, .06, .06, "c_5a4a8a", .785)
    for i, r in enumerate((.010, .018)):
        tube("chest", "c_c9a05a", [d.p(-.075+r*cos(t), .005+r*sin(t), .011) for t in np.linspace(.6, 2.5, 7)], .0024, 5)


@wear
def w_zofia(d):
    d.pocket(-.080, -.03, .068, .07, flap=False, mat="c_8d9288")
    d.panel("c_cfc4b0", .080, .0, .055, .055, .009)
    for a in (0, pi/2):
        d.panel(M_ACC, .080, .0, .036 if a else .012, .012 if a else .036, .012, n=2, m=2)
    for i, (c, h) in enumerate((("c_"+STEEL, .05), ("c_cfc4b0", .035), ("c_8fa39a", .045))):
        p = d.p(-.10+.02*i, .0, .014)
        tube("chest", c, [p, p+np.array((0, h*.7, .002))], .005, 6)


@wear
def w_seweryn(d):
    for sx in (-1, 1):
        d.panel(d.dark, sx*.052, .085, .058, .070, .011, skew=sx*.5)
        d.pocket(sx*.085, -.085, .070, .060)
    for y in (.02, -.04, -.10):
        d.button(.012, y, "c_6a5a48", .008, .007)
    # Na piersi jaśniejsze kółko: ślad po odprutym hafcie, dookoła dziurki po igle.
    d.panel("c_"+shade(d.base, 1.28), -.086, .015, .050, .050, .0085, n=6, m=6)
    c = np.array((-.086, .015))
    d.seam([tuple(c+np.array((cos(t*tau/12), sin(t*tau/12)))*.021) for t in range(13)], .0016, "c_"+shade(d.base, 1.75), off=.0105)
    d.seam([(-.086, -.003), (-.086, .033)], .0016, "c_"+shade(d.base, 1.75), off=.0105)
    for t in range(12):
        d.button(c[0]+cos(t*tau/12+.2)*.030, c[1]+sin(t*tau/12+.2)*.030, "c_17151a", .0018, .0095)
    # Kamerton na sznurku.
    d.seam([(-.045, .115), (-.022, .055), (-.004, .005)], .0024, "c_c4b99f", off=.013)
    d.seam([(.040, .115), (.018, .055), (-.002, .005)], .0024, "c_c4b99f", off=.013)
    p = d.p(-.003, -.012, .019)
    v = lambda x, y: p+np.array((x, y, 0))
    tube("chest", "c_"+BRASS, [v(0, .016), v(0, -.012)], .0040, 7)
    tube("chest", "c_"+BRASS, [v(-.011, -.074), v(-.011, -.030), v(-.007, -.017), v(0, -.012), v(.007, -.017), v(.011, -.030), v(.011, -.074)], .0036, 6)
    d.patch(.082, .010, .045, .038, "c_4d4a6a", .15)


@wear
def w_teo(d):
    for sx in (-1, 1):
        for y in (.05, -.005, -.06, -.115):
            d.button(sx*.036, y, "c_c9a05a", .009)
        d.panel(d.dark, sx*.048, .095, .06, .045, .010, skew=sx*.4)
    d.panel("c_c9a05a", -.085, .035, .056, .020, .010, n=3, m=2)
    p = d.p(.07, -.03, .014)
    tube("chest", "c_c9a05a", [d.p(.036, -.005, .010), d.p(.055, -.05, .014), d.p(.09, -.03, .010)], .0022, 5)
    d.panel(d.dark, .09, -.05, .06, .014, .009)


@wear
def w_iga(d):
    for y in (.0, -.075):
        d.panel(M_ACC, 0, y, .23, .016, .007, n=10, m=1)
        d.panel("c_c4b99f", 0, y-.018, .23, .008, .0065, n=10, m=1)
    d.pocket(.078, .045, .062, .05)
    d.patch(-.075, .045, .062, .032, "c_c9a04a")
    tube("chest", "c_7a5a38", [d.p(-.11, .10, .010), d.p(-.06, .02, .020), d.p(-.02, -.10, .018), d.p(-.05, -.15, .012)], .010, 8)


@wear
def w_marek(d):
    for i, c in enumerate(("c_c9a05a", "c_"+STEEL, "c_8a6a3a", "c_c9a05a")):
        x = -.095+.033*i
        a = d.p(x, .02-.004*i, .010)
        tube("chest", c, [a, a+np.array((0, -.04-.012*(i % 2), .003))], .0016, 4)
        b = a+np.array((0, -.055-.012*(i % 2), .005))
        tube("chest", c, [b-np.array((0, 0, .004)), b+np.array((0, 0, .004))], .014, 14)
        tube("chest", "c_cfc4b0", [b+np.array((0, 0, .0035)), b+np.array((0, 0, .005))], .011, 12)
    for sx in (-1, 1):
        d.panel(d.dark, sx*.045, .085, .05, .08, .010, skew=sx*.5)
    d.pocket(.085, -.06, .07, .08, mat="c_4a3426")


@wear
def w_grzes(d):
    d.panel("c_4a5240", 0, -.02, .20, .19, .016, n=8, m=8)
    for i in range(3):
        d.pocket(-.064+.064*i, -.085, .054, .065, mat="c_3c4636")
    d.panel(M_ACC, 0, .045, .16, .014, .019, n=8, m=1)
    d.patch(-.045, .012, .07, .026, "c_c4b99f", thread="c_4a5240")


@wear
def w_rudy(d):
    d.stitch([(-.105, .055), (.105, .055)])
    d.pocket(0, -.09, .13, .075, flap=False, mat="c_5a4632")
    p = d.p(.03, -.06, .016)
    tube("chest", "c_"+STEEL, [p, p+np.array((0, .045, .002))], .005, 6)
    tube("chest", "c_"+BRASS, ring(p+np.array((0, .055, .002)), .012, "z", 10), .003, 5, close=True)
    # Ścierka barmańska.
    for i in range(3):
        d.panel("c_c4b99f" if i != 1 else "c_8d867c", -.055+.016*i, -.10-.02*(i % 2), .018, .12, .014, n=2, m=5)


@wear
def w_nina(d):
    for sx in (-1, 1):
        d.panel("c_"+shade(d.base, .5), sx*.055, .06, .06, .13, .010, skew=sx*.45)
        for i in range(5):
            d.button(sx*(.045+.013*i), .115-.026*i, "c_"+STEEL, .0045, .012)
        d.seam([(sx*.12, -.02), (sx*.06, -.045), (sx*.03, -.16)], .0026)
    d.patch(.085, -.045, .05, .05, "c_5a479a", .3)
    d.button(-.075, .0, M_ACC, .013)


@wear
def w_witek(d):
    d.scarf("c_c9bda4", None, tail=0, r=.024)
    for sx in (-1, 1):
        d.panel("c_c9bda4", sx*.075, .025, .044, .21, .012, n=3, m=6)
        d.panel(M_ACC, sx*.075, -.045, .044, .010, .015, n=3, m=1)


@wear
def w_kuba(d):
    d.patch(-.075, .02, .062, .048, "c_7a5a38", .18)
    d.patch(.07, -.05, .055, .062, "c_4e5a48", -.12)
    d.pocket(.075, .045, .06, .05, mat="c_4a4a3a")
    ell("chest", "c_7a5a6a", d.p(.075, .078, .02), (.017, .015, .012), 10, 7)
    for i in range(3):
        a = d.p(.070+.006*i, .088, .02)
        tube("chest", "c_4e7a3a", [a, a+np.array((-.010+.010*i, .030, .004))], .0035, 5)


@wear
def w_pawel(d):
    for sx in (-1, 1):
        d.pocket(sx*.080, .0, .066, .07)
        d.panel(d.dark, sx*.045, .105, .05, .035, .010, skew=sx*.4)
    d.panel("c_c9a05a", .080, .052, .055, .016, .012, n=3, m=2)
    d.strap([(-.11, .10), (.0, -.02), (.10, -.14)], .013)
    tube("chest", "c_cfc4b0", [d.p(-.095, .035, .012), d.p(-.095, .065, .014)], .0045, 6)


@wear
def w_ola(d):
    d.patch(0, -.06, .10, .075, "c_5a4a8a", thread="c_c9a05a")
    for k in range(5):
        a = pi/2+k*tau/5
        p = d.p(.022*cos(a), -.06+.022*sin(a), .011)
        ell("chest", "c_c9a05a", p, .007, 7, 5)
    d.patch(.085, .02, .035, .035, "c_c9a04a", .4)
    for i, c in enumerate(("c_c4b99f", M_ACC, "c_8a6a3a")):
        d.button(-.095+.022*i, .04, c, .010)


@wear
def w_stas(d):
    for i in range(3):
        d.panel("c_c9a05a" if i % 2 else "c_3a5a86", 0, -.02-.036*i, .24, .024, .005, n=10, m=1)
    d.patch(-.08, .05, .045, .038, "c_4e5a48", -.25)
    p = d.p(.06, .045, .012)
    tube("chest", "c_"+BRASS, ring(p, .014, "z", 12), .004, 6, close=True)


@wear
def w_kaja(d):
    d.scarf("c_7a5a2a", "c_4a3a2a", tail=.17, r=.034)
    for sx in (-1, 1):
        d.pocket(sx*.088, -.06, .066, .075)
    d.patch(-.09, .035, .04, .04, "c_4a4a3a", .3)


@wear
def w_bruno(d):
    for sx in (-1, 1):
        d.panel(M_ACC, sx*.085, -.02, .024, .27, .009, n=2, m=9)
    d.panel(M_ACC, 0, -.08, .25, .022, .010, n=10, m=1)
    d.pocket(-.045, .035, .06, .05, flap=False, mat="c_9a7a2a")
    for i in range(2):
        p = d.p(-.057+.022*i, .045, .013)
        tube("chest", "c_c4b99f" if i else "c_7a5a38", [p, p+np.array((0, .035, .002))], .0045, 6)
    for sx in (-1, 1):
        d.panel(M_ACC, sx*.07, -.02, .024, .27, .009, -1, n=2, m=9)
    d.panel(M_ACC, 0, -.06, .25, .022, .010, -1, n=10, m=1)


@wear
def w_irena(d):
    d.scarf("c_8d8ab0", "c_c4b99f", tail=.09, r=.026)
    for y in (.02, -.035, -.09, -.145):
        d.button(.0, y, "c_c9a05a", .010)
    d.panel(d.dark, .088, -.04, .06, .014, .010)
    for i in range(3):
        p = d.p(.074+.014*i, -.034, .012)
        box("chest", ("c_cfc4b0", "c_c9a04a", "c_8fa39a")[i], p+np.array((0, .012, 0)), (.012, .036, .002), rot("Z", (1-i)*.12))


@wear
def w_olek(d):
    d.patch(0, -.05, .12, .085, "c_2c3648", thread=M_ACC)
    # Błyskawica kuriera.
    pts = [(.012, -.018), (-.018, -.052), (.004, -.050), (-.010, -.084), (.022, -.044), (.002, -.046)]
    tube("chest", M_ACC, [d.p(x, y, .012) for x, y in pts], .0045, 5, .5, (0, 0, 1), close=True)
    d.strap([(.11, .11), (.04, .02), (-.05, -.02), (-.12, -.09)], .010, "c_2e2a22")


@wear
def w_lucja(d):
    d.pocket(0, -.105, .16, .08, flap=False, mat="c_5a5a8a")
    d.stitch([(-.10, .055), (.10, .055)])
    for i in range(5):
        ell("chest", "c_c9a05a", d.p(-.07+.035*i, -.10+.012*(i % 2), .011), .006, 7, 5)


@wear
def w_tadek(d):
    for sx in (-1, 1):
        d.panel("c_5a4a2a", sx*.052, .055, .06, .13, .010, skew=sx*.45)
        d.pocket(sx*.088, -.075, .06, .065)
    # Rozchylona poła z towarem.
    for i, c in enumerate(("c_c9a05a", "c_"+STEEL, "c_c9a04a", "c_8a6a3a", "c_c9a05a")):
        d.button(-.10+.012*(i % 2), .03-.030*i, c, .009, .012)
    p = d.p(-.04, .03, .013)
    box("chest", "c_cfc4b0", p, (.028, .040, .002), rot("Z", .2))
    d.panel("c_5a6a9a", .0, .085, .03, .05, .006, n=2, m=3)


@wear
def w_wiesia(d):
    d.scarf("c_7a7468", "c_5a4a6a", tail=0, r=.026)
    for sx in (-1, 1):
        d.pocket(sx*.092, -.11, .058, .065)
    for i in range(3):
        d.button(.0, -.02-.055*i, "c_4a3426", .010)


@wear
def w_ida(d):
    d.panel("c_cfc4b0", -.055, .0, .10, .036, .006, rot_=-.7, n=6, m=2)
    d.panel("c_cfc4b0", .055, .0, .10, .036, .006, rot_=.7, n=6, m=2)
    d.button(.05, .055, M_ACC, .011)


@wear
def w_tymon(d):
    d.strap([(.11, .11), (.02, .0), (-.08, -.12)], .015, "c_2e2a22")
    for sx in (-1, 1):
        d.pocket(sx*.082, -.045, .07, .07)
    d.patch(-.08, .045, .05, .034, "c_4e4432", .1)


@wear
def w_ocalala(d):
    d.patch(.07, .02, .05, .05, "c_6a5a3a", .15)
    d.patch(-.06, -.07, .07, .05, "c_4a5a5a", -.1)
    d.panel("c_c4b99f", -.075, .045, .055, .028, .007, n=3, m=2)
