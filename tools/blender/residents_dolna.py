# Ludzie Kamiennej Dolnej: dwanaście osób z imieniem i szesnaście głów tłumu (`npc_dolna.glb`).
# Wykonywane w przestrzeni nazw `residents.py` z opcją `--cast dolna`. Bez czerwieni, cyjanu i magenty.
HL_LOW = [(0, .215), (.6, .208), (1.0, .172), (1.4, .125), (3.2, .02)]


def cap_(h, col, y=.176, tilt=.012, visor=True, back=False, puff=.013):
    h.hat("c_"+col, y, lambda a, y_: puff, tilt=tilt)
    h.band("c_"+shade(col, .75), y-.004, y+.010, puff+.002, tilt)
    if visor:
        h.visor("c_"+shade(col, .7), y+.004, .042, .95, .012, puff, tilt, back=back)


def beanie(h, col, y=.172, knit=26):
    h.hat("c_"+col, y, lambda a, y_: .014+.0016*sin(a*knit), tilt=.010, cols=72)
    h.band("c_"+shade(col, .78), y-.008, y+.018, .017, .010)


def helmet(h, col, stripe=None):
    """Stalowy hełm z demobilu: rant, pasek pod brodą, pasek w kolorze dzielnicy."""
    h.hat("c_"+col, .178, .026, tilt=.006)
    h.band("c_"+shade(col, .72), .170, .180, .032, .006)
    h.visor("c_"+col, .178, .014, 1.2, .008, .029, .006)
    for sx in (-1, 1):
        tube("head", "c_"+LEATHER, [h.P(sx*1.45, .175, .018), h.P(sx*1.35, .09, .008), h.P(sx*.9, .02, .006), h.P(sx*.35, -.006, .006), h.P(0, -.008, .006)], .0034, 5, .5)
    if stripe:
        for a in (-.5, .5):
            tube("head", "c_"+stripe, [h.P(a*(1-t)+(pi-a)*t if t > .5 else a, .20+.052*sin(pi*t), .0275) for t in np.linspace(.05, .95, 11)], .0032, 5)


def bun(h, col, c=(0, .205, -.122), r=.036):
    ell("head", "c_"+col, c, (r, r*.9, r*.88), 14, 9)


def mask(h, col, top=.094):
    """Chusta na nosie i ustach."""
    h.cloth("head", "c_"+col, lambda a: -.044, lambda a: top+.012*cos(a), lambda a, y, t: .0065+.0016*sin(a*13+y*120)+.003*t*(1-t), 44, 14)


def kerchief(h, col, y=.150):
    """Chusta na głowie wiązana pod brodą."""
    h.cloth("head", "c_"+col, lambda a: y+.055*cos(a) if abs(a) < 1.2 else y-.13*smooth(abs(a), 1.1, 1.9), lambda a: .2528, lambda a, y_, t: .012+.0014*sin(a*17+y_*60), 52, 16)
    for sx in (-1, 1):
        h.lock(col, [h.P(sx*1.25, .10, .010), h.P(sx*.9, .02, .010), h.P(sx*.25, -.012, .012)], .013, .4)
    ell("head", "c_"+shade(col, .8), h.P(0, -.016, .012), (.014, .012, .010), 10, 7)


# --- osoby z imieniem ---
@who
def halszka():
    h = Head("ab8570", w=.96, jaw=.94, nose=1.05, cheek=1.2, age=.8)
    h.face("56646e", "77726c", open_=.24, browang=-.3, browt=.95, mouth=.019, smile=-.15, lipc="6f463e", bags=.9)
    h.shell("8b8680", HL_F, .011, 40, .2)
    h.lock("a8a39b", [(.1, .247, .013), (-.4, .222, .017), (-.85, .175, .015), (-1.15, .125, .010)], .012)
    bun(h, "8b8680", (0, .222, -.112), .042)
    tube("head", "c_"+BRASS, [(-.058, .238, -.115), (.058, .212, -.118)], .0024, 6)
    h.headphones("c_"+DARK, mic=True)


@who
def dyszel():
    h = Head("b5876d", w=1.08, jaw=1.16, nose=1.15, nosew=1.35, brow=1.3, cheek=1.4, age=.5)
    h.face("5b6a58", "6a3a1c", open_=.27, browang=-.1, browt=1.5, mouth=.022, smile=.35, bags=.5)
    h.shell("6a3a1c", HL_M, .009, 34, top=.21)
    h.beard("7a4420", .085, .014, .080, w=.014)
    h.tache("8a4e26", .0085, .036, .012)
    h.hat("c_"+LEATHER, .182, .012, tilt=.010)
    h.band("c_2c2018", .176, .188, .015, .010)
    h.goggles("c_"+BRASS, .200, .024)
    h.patch(-.045, .10, .014, .007, "2a2422", jag=.5, seed=4)


@who
def lipa():
    h = Head("b4917d", w=.95, jaw=.92, nose=1.2, nosew=.95, brow=1.0, age=1., hook=.4)
    h.face("5a6a6c", "a9a39a", open_=.24, browang=.25, browt=1.3, mouth=.019, smile=-.1, bags=1.5)
    h.shell("a9a39a", SIDES, .008, 30, .2, top=.17)
    h.glasses("c_"+STEEL, .0175, .0014, None, y=.123)
    h.cloth("head", "c_9fb0a4", lambda a: -.008, lambda a: .038-.006*abs(a), lambda a, y, t: .006+.0012*sin(t*18), 26, 12, -.95, .95)
    # Latarka czołowa chirurga.
    h.band("c_"+DARK, .192, .204, .008, .002)
    z = h.S(0, .2)+.010
    tube("head", "c_"+STEEL, [(0, .199, z-.004), (0, .199, z+.014)], .015, 14)
    tube("head", "c_fff1d6", [(0, .199, z+.013), (0, .199, z+.016)], .011, 12)


@who
def pliszka():
    h = Head("c29a82", w=.92, jaw=.86, nose=.85, nosew=.95, cheek=1.2, brow=.5, eye=1.12)
    h.face("3f5a4a", "1a1618", open_=.40, browang=-.15, browy=.155, browt=.8, mouth=.020, smile=.75, lipc="7a4a40", lashes=.0016)
    h.shell("1a1618", HL_M, .012, 14, .5)
    h.fringe("1a1618", 7, -.95, .8, .150, .142, .013, .013, 8, .22, .010)
    h.curtain("1a1618", 1.5, 4.78, 13, .070, .013, .010, 4)
    h.lock("d8d2c4", [(-.2, .245, .015), (-.5, .215, .019), (-.75, .17, .016), (-.85, .135, .010)], .008)
    h.goggles("c_c9a04a", .200, .019)


@who
def bednarz():
    h = Head("a98069", w=1.0, jaw=1.02, nose=1.25, nosew=1.15, brow=1.0, age=.7)
    h.face("4a3c2c", "3a3230", open_=.28, browang=.3, browt=1.3, mouth=.020, smile=.3, bags=.7)
    h.shell("3a3230", HL_M, .010, 24, .3, top=.215)
    h.tache("3a3230", .0088, .040, .010, .14)
    # Beret z plamą farby i ołówek za uchem.
    ell("head", "c_2c3040", (.010, .222, -.008), (.124, .030, .130), 24, 9, rot("Z", -.10))
    h.hat("c_2c3040", .196, .011)
    h.band("c_22252f", .186, .206, .012, .006)
    ell("head", "c_22252f", (.010, .266, -.010), (.007, .012, .007), 8, 6)
    w = h.prof(.13)[0]
    tube("head", "c_c9a04a", [(w+.010, .150, -.045), (w+.006, .135, .060)], .0036, 6)
    for x, y, r in ((.05, .085, .006), (-.03, .168, .005), (.022, .040, .004)):
        h.patch(x, y, r, r*.8, INK, .0014, .4, int(x*999))


@who
def malwa():
    h = Head("93684f", w=.98, jaw=.92, nose=.95, nosew=1.2, cheek=1.35, brow=.7, lip=1.5)
    h.face("3a2a1e", "1f1512", open_=.34, browang=.05, browt=.85, mouth=.023, smile=.6, lipc="5a3050", lashes=.0019)
    line = [(0, .218), (.6, .205), (1.0, .160), (1.4, .105), (3.2, .03)]
    h.shell("3a2018", line, .022, 9, .15, .03)
    h.curls("4a2a1e", line, 190, .038, (.014, .023), seed=5)
    h.headphones("c_8a5cff", mic=True)
    for sx in (-1, 1):
        tube("head", "c_c9a05a", ring((sx*(h.prof(.08)[0]+.004), .070, .004), .013, "x", 14), .0015, 5, close=True)


@who
def zubr():
    h = Head("a37a62", w=1.10, jaw=1.30, chin=1.10, nose=1.05, nosew=1.45, brow=1.6, cheek=1.3, age=.7)
    h.face("5a6068", "4a3a2e", open_=.20, browang=-.4, browt=1.3, mouth=.024, smile=-.1, bags=.6)
    h.stubble("7a5e4c")
    h.tache("4a3a2e", .0078, .030, .016)
    h.ink([(.030, .205), (.040, .172), (.036, .150)], .0024, "c09a86", .001)
    h.ink([(.040, .108), (.046, .088)], .0022, "c09a86", .001)
    # Ucho po dawnych walkach i gwizdek na szyi.
    tube("chest", "c_b8a98c", [(-.06, .13, .06), (-.03, .03, .160), (0, -.03, .170), (.03, .03, .160), (.06, .13, .06)], .0024, 4)
    tube("chest", "c_"+STEEL, [(-.013, -.042, .172), (.017, -.042, .172)], .011, 10)


@who
def kminek():
    h = Head("bd937b", w=1.12, jaw=1.22, nose=.95, nosew=1.4, cheek=1.8, brow=.8, age=.3)
    h.face("5a4a30", "2a1f1a", open_=.33, browang=.35, browt=1.1, mouth=.023, smile=.9)
    h.shell("2a1f1a", HL_M, .007, top=.205)
    h.tache("2a1f1a", .0062, .034, .002, .22)
    h.patch(0, .026, .009, .010, "2a1f1a", .003, .2)
    # Furażerka kucharska z papieru gazetowego.
    h.band("c_cfc4b0", .186, .226, .013, .006)
    ell("head", "c_b8a98c", (0, .232, -.004), (.094, .034, .112), 20, 8)
    for i in range(5):
        a = -.9+i*.45
        tube("head", "c_7a756c", [h.P(a, .196, .0145), h.P(a+.2, .196, .0145)], .0014, 4)


@who
def heban():
    h = Head("543a2e", w=1.03, jaw=1.12, nose=.95, nosew=1.5, cheek=1.2, lip=1.5, brow=1.1, age=.3)
    h.face("2c1f18", "14100f", open_=.28, browang=-.1, browt=1.1, mouth=.023, smile=.2, lipc="4a2c28")
    h.beard("1b1614", 0, .007, .070)
    h.shell("1b1614", HL_M, .006, 60, .4, top=.20)
    helmet(h, "b0802a")
    z = h.S(0, .214)+.030
    box("head", "c_cfc4b0", (0, .212, z), (.044, .024, .004), rot("X", -.45))
    box("head", "c_"+INK, (0, .212, z+.002), (.030, .006, .004), rot("X", -.45))


@who
def zdzisia():
    h = Head("ba937f", w=1.02, jaw=1.0, nose=1.1, nosew=1.15, cheek=1.6, age=1., brow=.5)
    h.face("5a6e7a", "a8a29a", open_=.26, browang=.4, browt=.9, mouth=.020, smile=.55, lipc="7a4c44", bags=1.2)
    h.shell("b5aea4", HL_F, .010, 30)
    kerchief(h, "7a6a9a")
    for i in range(12):
        a, y = -1.0+.35*(i % 6), .215+.018*(i//6)
        ell("head", "c_c9b27c", h.P(a, y, .0135), .0042, 7, 5)
    h.glasses("c_"+BRASS, .0175, .0013, None, y=.120, z=.003)


@who
def wrobel():
    h = Head("c4a08a", w=.93, jaw=.9, nose=1.0, nosew=.95, cheek=.8, brow=.7, eye=1.08, long=1.03)
    h.face("4a5a3a", "7a5a34", open_=.38, browang=.3, browt=1., mouth=.018, smile=.25, ears=1.25)
    h.shell("7a5a34", HL_M, .013, 15, .45)
    h.fringe("8a6a40", 8, -.8, .9, .172, .160, .013, .014, 6, .25, .013)
    h.glasses("c_"+INK, .020, .0024, None, square=1)
    w = h.prof(.13)[0]
    tube("head", M_ACC, [(w+.009, .148, -.035), (w+.005, .136, .050)], .0034, 6)


@who
def kania():
    h = Head("7f5a46", w=.94, jaw=.9, nose=1.0, nosew=1.0, cheek=1.3, brow=.8, lip=1.2)
    h.face("3a2c20", "120f10", open_=.28, browang=-.3, browt=1., mouth=.020, smile=.1, lipc="5a342e", lashes=.0018)
    h.shell("15121a", HL_LOW, .011, 44, .25)
    # Warkocz przez ramię, wpleciony drut z żarówką.
    p = h.P(-2.2, .10, .014)
    for i in range(9):
        q = p+np.array((-.004+.006*(i > 2), -.026, .010 if i < 5 else .004))
        ell("head", "c_15121a", (p+q)/2, (.017-.0010*i, .018, .017-.0010*i), 10, 7)
        if i % 3 == 1:
            tube("head", "c_c9a05a", ring((p+q)/2, .017-.0010*i, "y", 12), .0022, 5, close=True)
        p = q
    h.band("c_3d5a9a", .196, .210, .012, .006)
    for sx in (-1, 1):
        tube("head", "c_c9a05a", ring((sx*(h.prof(.08)[0]+.004), .072, .004), .008, "x", 12), .0014, 5, close=True)


# --- głowy tłumu ---
@who
def tlum01():
    h = Head("b18a73", w=1.0, jaw=1.05, nose=1.05, brow=1.0)
    h.face("56604a", "3a2c20", open_=.30, browang=-.1, browt=1.1, mouth=.020)
    h.stubble("7a6050")
    h.shell("3a2c20", HL_M, .008, top=.20)
    beanie(h, "3f5a48")


@who
def tlum02():
    h = Head("b98f78", w=.95, jaw=.9, nose=.92, cheek=1.2, brow=.6)
    h.face("5a4a34", "5a3a22", open_=.34, browang=.05, browt=.85, mouth=.019, smile=.2, lipc="764a40", lashes=.0015)
    h.shell("5a3a22", HL_F, .010, 34)
    h.fringe("5a3a22", 5, -.7, .3, .172, .160, .012, .011, 3, -.1)
    bun(h, "5a3a22", (0, .190, -.126), .034)
    p = np.array((0, .185, -.150))
    for i in range(6):
        h.lock("6a462a", [p, p+np.array((.012*(i-2.5)/2.5, -.03, -.02)), p+np.array((.022*(i-2.5)/2.5, -.085, -.018))], .011, .6, 7)


@who
def tlum03():
    h = Head("a47b64", w=1.02, jaw=1.08, nose=1.25, nosew=1.2, brow=1.2, age=.9)
    h.face("5a5a50", "8d8780", open_=.22, browang=.2, browt=1.5, mouth=.020, bags=1.)
    h.shell("8d8780", SIDES, .010, top=.19)
    h.beard("9a948c", .050, .012, .080, w=.012)
    cap_(h, "3a3c48")


@who
def tlum04():
    h = Head("604232", w=.98, jaw=.94, nose=.9, nosew=1.35, cheek=1.3, lip=1.6, brow=.7)
    h.face("33241a", "17110f", open_=.34, browang=-.1, browt=.85, mouth=.021, smile=.2, lipc="55302c", lashes=.0017)
    line = [(0, .216), (.6, .206), (1.0, .165), (1.4, .125), (3.2, .055)]
    h.shell("1b1413", line, .016, 9, .1, .03)
    h.curls("1b1413", line, 120, .022, (.011, .016), seed=3)
    h.band("c_c9a04a", .186, .212, .020, .004)
    ell("head", "c_c9a04a", h.P(.7, .20, .030), (.016, .012, .010), 9, 6)


@who
def tlum05():
    h = Head("a87f69", w=1.05, jaw=1.2, nose=1.1, nosew=1.15, brow=1.4)
    h.face("5a6068", "2c221c", open_=.22, browang=-.35, browt=1.2, mouth=.021)
    mask(h, "4c5444")
    helmet(h, "4a5240", "8fae4a")


@who
def tlum06():
    h = Head("bb917b", w=.95, jaw=.92, nose=.95, cheek=1.2, brow=.8)
    h.face("4a5a6a", "2a201c", open_=.28, browang=-.3, browt=.9, mouth=.019, smile=-.1, lipc="704640", lashes=.0015)
    h.curtain("3a2a22", 1.7, 4.58, 11, .055, .012, .009, 5, top=.20)
    helmet(h, "3c4658", "5f7fc0")
    h.goggles("c_"+DARK, .186, .020, "c_c9a04a")


@who
def tlum07():
    h = Head("8f6a52", w=1.06, jaw=1.15, nose=1.1, nosew=1.35, brow=1.2, cheek=1.2, age=.4)
    h.face("4a3a28", "231b17", open_=.27, browang=0, browt=1.3, mouth=.022, smile=.15)
    h.beard("231b17", .022, .012, .078, w=.011)
    h.patch(.044, .150, .010, .006, "2a2422", jag=.5, seed=6)
    h.headphones("c_c9a04a", cup="c_"+DARK, neck=True)


@who
def tlum08():
    h = Head("b28b76", w=.98, jaw=1.0, nose=1.0, brow=1.1)
    h.face("50606a", "2a211c", open_=.27, browang=-.25, browt=1.1, mouth=.020)
    mask(h, "2f3440", .100)
    beanie(h, "2c313c", .166)


@who
def tlum09():
    h = Head("b28c78", w=1.0, jaw=.98, nose=1.05, cheek=1.4, age=.7, brow=.6)
    h.face("5a4e3e", "5a4a40", open_=.28, browang=.25, browt=.9, mouth=.020, smile=.15, lipc="6f463e", bags=.9)
    h.shell("5a4a40", HL_F, .009, 30)
    kerchief(h, "8a6236")


@who
def tlum10():
    h = Head("c29b85", w=.94, jaw=.88, nose=.8, cheek=1.2, brow=.4, eye=1.16)
    h.face("4a5a3a", "6a4422", open_=.42, browang=.2, browy=.156, browt=.8, mouth=.019, smile=.5, ears=1.2)
    h.shell("7a5028", HL_M, .015, 13, .5)
    h.fringe("8a5c30", 9, -1.0, .9, .158, .150, .014, .015, 12, .2, .014)
    h.headphones("c_3f6a4c", cup="c_"+DARK)


@who
def tlum11():
    h = Head("8a6450", w=1.0, jaw=1.0, nose=1.15, nosew=1.2, brow=1.0, age=.3)
    h.face("3a2a1c", "1c1613", open_=.28, browang=.1, browt=1.1, mouth=.020, smile=.1)
    h.shell("1c1613", HL_M, .008, top=.205)
    h.tache("1c1613", .0060, .026, .008)
    cap_(h, "8a7030", back=True)
    h.glasses("c_"+INK, .0185, .0022, None, square=1)


@who
def tlum12():
    h = Head("c09a86", w=.94, jaw=.88, nose=.95, cheek=1.1, brow=.6, lip=1.2)
    h.face("4f6a5a", "7a3e22", open_=.32, browang=-.1, browt=.85, mouth=.019, smile=.1, lipc="7a4a42", lashes=.0017)
    h.shell("8a4826", HL_F, .011, 32)
    h.curtain("8a4826", .95, 5.33, 19, -.010, .014, .012, 7)
    h.fringe("96522c", 5, -.6, .4, .175, .160, .012, .012, 4, -.2)


@who
def tlum13():
    h = Head("a57c68", w=.96, jaw=.92, nose=1.0, cheek=1.1, age=.3, brow=.7)
    h.face("4a4a3a", "2f2520", open_=.29, browang=.05, browt=.9, mouth=.019, bags=.8)
    h.shell("2f2520", HL_F, .009, top=.215)
    mask(h, "9fb0a4", .092)
    h.hat("c_9fb0a4", .182, .013, tilt=.016)
    h.band("c_8a9c90", .176, .190, .015, .016)
    bun(h, "2f2520", (0, .150, -.124), .028)


@who
def tlum14():
    h = Head("c8a28a", w=1.03, jaw=.86, chin=.92, nose=.55, cheek=1.8, brow=.3, eye=1.30)
    h.face("4a5a6a", "8a6a3a", open_=.48, browang=.3, browy=.161, browt=.7, mouth=.017, smile=.9, lipc="8a5a4c")
    h.shell("b08a4a", HL_F, .012, 24, .2)
    h.fringe("b08a4a", 8, -.85, .85, .158, .154, .013, .012, 6, 0, .003, .212)
    for sx in (-1, 1):
        h.lock("b08a4a", [h.P(sx*1.7, .15, .012), h.P(sx*1.7, .15, .012)+np.array((sx*.030, -.03, -.01)), h.P(sx*1.7, .15, .012)+np.array((sx*.034, -.09, -.004))], .018, .8)
        ell("head", "c_8a5cff", h.P(sx*1.7, .15, .018), .009, 8, 6)


@who
def tlum15():
    h = Head("8a6450", w=1.04, jaw=.88, chin=.92, nose=.6, nosew=1.2, cheek=1.8, brow=.3, eye=1.30)
    h.face("33241a", "17110f", open_=.46, browang=.2, browy=.160, browt=.8, mouth=.018, smile=.7, ears=1.2)
    h.shell("17110f", HL_M, .010, 20, .3, top=.21)
    cap_(h, "3d5a86", y=.182, back=True)


@who
def tlum16():
    h = Head("b9917b", w=.97, jaw=.95, nose=1.3, nosew=1.1, brow=1.1, age=1., hook=.5)
    h.face("66727a", "c0b8ac", open_=.23, browang=.35, browt=1.4, mouth=.019, bags=1.3)
    h.shell("b5ada2", SIDES, .008, top=.19)
    h.tache("c8c0b4", .0085, .034, .012)
    h.band("c_4a4238", .172, .190, .012, .012)
    ell("head", "c_5a5044", (0, .216, .006), (.112, .036, .128), 20, 9)
    h.hat("c_5a5044", .182, .010)
    h.visor("c_4a4238", .178, .034, .95, .010, .012, .012)


# --- stroje ---
def stitches(d, rich=1):
    """Kieszenie, szwy i łaty wspólne dla roboczych ubrań."""
    r = random.Random(CUR)
    for sx in (-1, 1):
        d.pocket(sx*.080, -.02 if sx > 0 else .0, .072, .076, mat=None if r.random() < .6 else "c_4e4432")
        d.seam([(sx*.050, .12), (sx*.095, .075), (sx*.13, .06)], .0028)
    if rich:
        d.patch(r.choice((-1, 1))*.070, -.13, .05, .036, "c_"+r.choice(("7a5a38", "4e5a48", "5a4a6a")), r.uniform(-.3, .3))


def badge(d, col="c9a04a", x=.075, y=.066):
    """Naszywka z iskrą: w ruchu nosi ją każdy, komu ktoś zdążył przyszyć."""
    d.patch(x, y, .044, .044, "c_262b36", 0, thread="c_"+col)
    p = [d.p(x+u, y+v, .012) for u, v in ((.006, .017), (-.006, .001), (.006, .002), (-.005, -.016))]
    tube("chest", "c_"+col, p, .0032, 5, .5)


def armband(d, col, side=1):
    d.sleeve(side, .285, .345, "c_"+col, .013, rows=2)


for _id in list(WHO):
    if _id.startswith("tlum") or _id in ("halszka", "dyszel", "lipa", "pliszka", "bednarz", "malwa", "zubr", "kminek", "heban", "zdzisia", "wrobel", "kania"):
        WEAR[_id] = lambda d: (stitches(d), badge(d) if CUR not in ("tlum09", "tlum14", "zdzisia", "lipa") else None)

BARE.update({"dyszel": {-1: .40, 1: .40}, "kminek": {-1: .40, 1: .40}, "zubr": {-1: .30, 1: .30}, "bednarz": {-1: .38, 1: .38}, "tlum07": {-1: .32, 1: .32}, "tlum11": {-1: .44, 1: .44}, "heban": {-1: .42, 1: .42}, "tlum04": {-1: .44, 1: .44}})


def sleeves(d, x, mat=None):
    for sx in (-1, 1):
        bare(d, sx, x, mat or "c_"+shade(d.arm, 1.1))


@garb
def g_halszka(d):
    mantle(d, "c_57648a", drop=.10, reach=.22, off=.016, flare=.010, rows=5, collar=("c_3c4766", .018))
    skirt(d, "c_2e3648", .99, .42, .05, folds=7)
    armband(d, "c9a04a")


@garb
def g_dyszel(d):
    sleeves(d, .40, "c_5a6452")
    skirt(d, "c_6a4526", 1.10, .52, .02, slit=pi*.60, rows=6, cols=18, folds=2, off=.022)
    pauldron(d, -1, "c_6d5a42", 3, .14, .36)
    glove(d, 1, .58, "c_4a3426", "c_c9a04a")
    d.belt(1.03, .06, "c_3f2a1a", .026)


@garb
def g_lipa(d):
    skirt(d, d.col, 1.0, .44, .05, slit=.30, folds=5)
    for sx in (-1, 1):
        glove(d, sx, .62, "c_8fa7a0", "c_70877f", .008)
    d.sleeve(1, .28, .36, "c_e4e0d4", .014, rows=2)
    d.sleeve(1, .312, .328, "c_5fae4a", .017, pi/2-.45, pi/2+.45, 1)
    d.sleeve(1, .29, .35, "c_5fae4a", .0165, pi/2-.14, pi/2+.14, 2)


@garb
def g_pliszka(d):
    mantle(d, "c_c9a04a", drop=.09, reach=.18, off=.018, flare=.014, back=.16, rows=5, collar=("c_9a7a30", .020))
    for sx in (-1, 1):
        bands_(d, sx, (.32, .36), .016, "c_d8d0a0", .012)
        glove(d, sx, .60, "c_2c2a2e")


@garb
def g_bednarz(d):
    sleeves(d, .38, "c_a89a80")
    skirt(d, "c_33363a", 1.10, .50, .02, slit=pi*.60, rows=6, cols=18, folds=2, off=.022)
    for sx in (-1, 1):
        d.sleeve(sx, .60, .72, "c_1c1c22", .006, rows=3)
    d.belt(1.05, .034, "c_c9b27c", .026, None)


@garb
def g_malwa(d):
    mantle(d, "c_c9a04a", drop=.20, reach=.34, off=.018, flare=.018, back=.26, rows=7, bands={2: "c_7a5ab0", 5: "c_7a5ab0"})
    for sx in (-1, 1):
        d.sleeve(sx, .54, .75, d.col, .018, rows=5)


@garb
def g_zubr(d):
    sleeves(d, .30)
    for sx in (-1, 1):
        pauldron(d, sx, "c_4a4e44", 3, .14, .30)
        glove(d, sx, .56, "c_3a3028", "c_8f6f3a")
    d.belt(1.0, .07, "c_3a2a1e", .020)


@garb
def g_kminek(d):
    sleeves(d, .40, "c_7a6650")
    skirt(d, "c_b8a98c", 1.08, .42, .03, slit=pi*.52, rows=7, cols=20, folds=3, off=.024)
    d.belt(1.04, .05, "c_7a5a38", .028, None)


@garb
def g_heban(d):
    sleeves(d, .42)
    pauldron(d, 1, "c_8a6a2a", 4, .13, .42)
    glove(d, -1, .54, "c_5a4028", "c_c9a04a")
    d.belt(1.01, .07, "c_4a3420", .018)


@garb
def g_zdzisia(d):
    P = mantle(d, "c_8f7fae", drop=.22, reach=.36, off=.018, flare=.016, back=.30, rows=7, bands={1: "c_c9b27c", 4: "c_6a5a8a"})
    fringe_(P, "c_c9b27c", .034, 2)
    skirt(d, "c_4a4038", .99, .34, .07, folds=11, bands={6: "c_c9b27c"})


@garb
def g_wrobel(d):
    for sx in (-1, 1):
        d.sleeve(sx, .46, .70, "c_2c3440", .012, rows=4)
    d.belt(1.0, .06, "c_4a3426", .020)
    d.belt(1.06, .022, "c_c9a04a", .016, None)


@garb
def g_kania(d):
    skirt(d, d.col, 1.0, .32, .06, slit=.28, folds=6, bands={7: "c_c9a05a"})
    mantle(d, "c_3d5a9a", drop=.15, reach=.30, off=.018, flare=.014, back=.24, a0=.35, a1=tau-.35, rows=6, bands={5: "c_c9a05a"}, collar=("c_2c4274", .020))


@garb
def g_tlum01(d):
    pauldron(d, 1, "c_4a4e44", 3, .14, .34)
    armband(d, "c9a04a", -1)
    glove(d, 1, .58, "c_3a3028")


@garb
def g_tlum02(d):
    mantle(d, "c_8a7a5a", drop=.08, reach=.15, off=.020, flare=.014, back=.15, rows=5, collar=("c_6a5c44", .020))
    armband(d, "8fae4a")


@garb
def g_tlum03(d):
    skirt(d, d.col, 1.0, .40, .05, slit=.30, folds=5)
    mantle(d, "c_6a5a44", drop=.12, reach=.24, off=.016, flare=.012, rows=5, bands={3: "c_8a7a5a"})


@garb
def g_tlum04(d):
    sleeves(d, .44)
    skirt(d, "c_5a4a34", .99, .46, .05, folds=9, bands={6: "c_c9a04a"})


@garb
def g_tlum05(d):
    for sx in (-1, 1):
        pauldron(d, sx, "c_50563f", 3, .14, .32, "c_"+STEEL)
        glove(d, sx, .56, "c_2c2a26")
    armband(d, "c9a04a")


@garb
def g_tlum06(d):
    pauldron(d, -1, "c_44506a", 3, .14, .34, "c_"+STEEL)
    for sx in (-1, 1):
        glove(d, sx, .56, "c_24262e")
    armband(d, "c9a04a")


@garb
def g_tlum07(d):
    sleeves(d, .32, "c_8a7654")
    for sx in (-1, 1):
        glove(d, sx, .62, "c_5a4028")
    d.belt(1.0, .07, "c_3f2a1a", .018)


@garb
def g_tlum08(d):
    mantle(d, "c_2c323e", drop=.13, reach=.24, off=.020, flare=.014, back=.22, rows=6, collar=("c_22262e", .022))
    for sx in (-1, 1):
        glove(d, sx, .56, "c_1f2026")
    armband(d, "8a7ab8", -1)


@garb
def g_tlum09(d):
    P = mantle(d, "c_a0844a", drop=.24, reach=.38, off=.018, flare=.018, back=.32, rows=8, bands={2: "c_6a4a34", 5: "c_6a4a34"})
    fringe_(P, "c_c9b27c", .034, 2)
    skirt(d, "c_4a3c44", .99, .34, .07, folds=11)


@garb
def g_tlum10(d):
    for sx in (-1, 1):
        d.sleeve(sx, .54, .75, d.col, .018, rows=5)
    d.strap([(-.12, .10), (-.03, .0), (.06, -.10), (.11, -.17)], .015)


@garb
def g_tlum11(d):
    sleeves(d, .44)
    for y in (1.12, 1.20):
        d.belt(y, .020, "c_d8d0a0", .012, None)
    glove(d, 1, .60, "c_6a4a2c")


@garb
def g_tlum12(d):
    skirt(d, "c_3a3a52", .99, .52, .05, folds=8)
    d.scarf("c_c9a04a", "c_7a5a38", tail=.14)


@garb
def g_tlum13(d):
    skirt(d, d.col, 1.0, .46, .045, slit=.30, folds=5)
    d.sleeve(1, .28, .36, "c_e4e0d4", .014, rows=2)
    d.sleeve(1, .312, .328, "c_5fae4a", .017, pi/2-.45, pi/2+.45, 1)
    d.sleeve(1, .29, .35, "c_5fae4a", .0165, pi/2-.14, pi/2+.14, 2)


@garb
def g_tlum14(d):
    for sx in (-1, 1):
        d.sleeve(sx, .52, .75, d.col, .020, rows=5)
    skirt(d, "c_5a6a8a", .99, .56, .07, folds=9, bands={6: "c_c9a04a"})


@garb
def g_tlum15(d):
    d.scarf("c_c9a04a", "c_3d5a86", tail=.15)
    for sx in (-1, 1):
        d.sleeve(sx, .55, .74, "c_2c3a52", .014, rows=4)


@garb
def g_tlum16(d):
    skirt(d, d.col, 1.0, .40, .05, slit=.30, folds=5)
    mantle(d, "c_5a6a5a", drop=.09, reach=.18, off=.016, flare=.010, rows=4, bands={2: "c_8a9a7a"})
