# Ludzie spoza kryjówki: drużyna (Nadia, Szron) i głowy przechodniów na mapach (`npc_mapy.glb`).
# Wykonywane w przestrzeni nazw `residents.py` z opcją `--cast mapy`. Bez czerwieni, cyjanu i magenty.
# Przechodnie mają tylko głowę: strój dostają z `src/data/civilians/`, więc nakrycia głowy tu nie ma.
HL_LOW = [(0, .215), (.6, .208), (1.0, .172), (1.4, .125), (3.2, .02)]
CLOTH = "a5a5a5"   # neutralna szarość = kolor stroju z danych gry; ciemniejsza i jaśniejsza to jego odcienie
EXTRA = {"nadia": ("jacket", "6f6a5c", "4a5148"),   # postać spoza hideout.json: tułów, wierzch, koszula
         "s_jacket": ("jacket", CLOTH, CLOTH), "s_coat": ("coat", CLOTH, CLOTH),
         "s_hoodie": ("hoodie", CLOTH, CLOTH), "s_shirt": ("none", CLOTH, CLOTH)}


def bun(h, col, c=(0, .205, -.122), r=.036):
    ell("head", "c_"+col, c, (r, r*.9, r*.88), 14, 9)


WHO["szron"] = szron


@who
def nadia():
    # Dyspozytorka z Bulwaru: krótkie ciemne włosy z jasnym pasmem, słuchawka i gogle na czole.
    h = Head("ad806a", w=.95, jaw=.93, chin=.98, nose=.95, cheek=1.35, brow=.75, lip=1.25)
    h.face("6a5a34", "241a17", open_=.30, browang=-.28, browt=1.0, mouth=.019, smile=.12, lipc="77473e", lashes=.0017)
    h.shell("2a1e1c", HL_F, .012, 30, .3)
    h.curtain("2a1e1c", 1.05, 5.23, 17, .040, .013, .011, 7, flare=.004)
    h.fringe("2a1e1c", 6, -.55, .75, .166, .152, .012, .012, 5, .22)
    h.lock("b9a98c", [(.10, .247, .013), (.45, .222, .018), (.80, .180, .017), (1.02, .125, .013), (1.05, .070, .010)], .011)
    h.ink([(.040, .100), (.047, .092), (.050, .083)], .0018, "c9a48f")
    h.goggles("c_"+BRASS, .200, .019)
    w = h.prof(.118)[0]
    tube("head", "c_"+DARK, [((w-.001), .118, -.006), ((w+.016), .118, -.006)], .024, 14)
    tube("head", M_ACC, [((w+.015), .118, -.006), ((w+.0185), .118, -.006)], .010, 10)
    tube("head", "c_"+DARK, [((w+.012), .105, .004), ((w+.008), .068, .05), (.05, .05, .085), (.028, .047, .102)], .0022, 5)
    ell("head", "c_"+INK, (.024, .047, .104), .0055, 9, 6)


@wear
def w_nadia(d):
    for sx in (-1, 1):
        d.pocket(sx*.080, -.02, .072, .076)
        d.seam([(sx*.050, .12), (sx*.095, .075), (sx*.13, .06)], .0028)
    d.strap([(.12, .10), (.03, .0), (-.06, -.10), (-.11, -.17)], .016)
    d.panel("c_2a3040", .075, .052, .070, .046, .012)
    d.patch(-.078, .060, .044, .044, "c_262b36", 0, thread="c_c9a04a")
    p = [d.p(-.078+u, .060+v, .012) for u, v in ((.006, .017), (-.006, .001), (.006, .002), (-.005, -.016))]
    tube("chest", "c_c9a04a", p, .0032, 5, .5)


@garb
def g_nadia(d):
    # Bursztynowa chusta służby ruchu, jeden naramiennik i rękawice strzeleckie.
    mantle(d, "c_8a6f3c", drop=.07, reach=.13, off=.020, flare=.012, back=.14, rows=5, collar=("c_a5843f", .022))
    pauldron(d, 1, "c_4c5260", 3, .14, .34, "c_"+BRASS)
    for sx in (-1, 1):
        glove(d, sx, .56, "c_2a2624", "c_"+BRASS)


# --- przechodnie ---
@who
def m01():
    h = Head("b48d77", w=1.0, jaw=1.04, nose=1.05, brow=1.0)
    h.face("56604a", "33261d", open_=.30, browang=-.05, browt=1.1, mouth=.020)
    h.shell("33261d", HL_M, .012, 34)
    h.fringe("3b2c21", 6, -.7, .8, .182, .172, .012, .012, 4, .28)


@who
def m02():
    h = Head("bd947d", w=.95, jaw=.9, nose=.92, cheek=1.2, brow=.6)
    h.face("5a4a34", "4a3022", open_=.33, browang=.05, browt=.85, mouth=.019, smile=.15, lipc="7a4c42", lashes=.0015)
    h.shell("4a3022", HL_F, .010, 34)
    h.lock("553828", [(.1, .247, .013), (-.4, .222, .017), (-.85, .175, .015), (-1.15, .125, .010)], .013)
    bun(h, "4a3022", (0, .196, -.126), .040)


@who
def m03():
    h = Head("ac8570", w=1.02, jaw=1.08, nose=1.2, nosew=1.15, brow=1.2, age=.85)
    h.face("5a5a50", "8d8780", open_=.23, browang=.15, browt=1.4, mouth=.020, bags=1.)
    h.shell("8d8780", SIDES, .010, 30, .2, top=.19)
    h.tache("9a948c", .0070, .030, .010)
    h.glasses("c_"+STEEL, .0180, .0015, None)


@who
def m04():
    h = Head("62432f", w=.98, jaw=.94, nose=.9, nosew=1.35, cheek=1.3, lip=1.6, brow=.7)
    h.face("33241a", "17110f", open_=.34, browang=-.1, browt=.85, mouth=.021, smile=.15, lipc="57312c", lashes=.0017)
    line = [(0, .214), (.6, .204), (1.0, .165), (1.4, .125), (3.2, .055)]
    h.shell("1b1413", line, .014, 9, .1, .03)
    h.curls("1b1413", line, 130, .019, (.011, .015), seed=3)


@who
def m05():
    h = Head("70503c", w=1.04, jaw=1.14, nose=1.05, nosew=1.35, brow=1.2, cheek=1.2)
    h.face("38281c", "17120f", open_=.27, browang=-.12, browt=1.25, mouth=.022)
    h.shell("1a1411", HL_M, .005, 60, .4, .012)
    h.beard("1a1411", 0., .006, .080, w=.008)


@who
def m06():
    h = Head("c09984", w=.94, jaw=.9, nose=.95, cheek=1.15, brow=.6, lip=1.1)
    h.face("4f6a72", "a5814e", open_=.32, browang=-.1, browt=.8, mouth=.019, smile=.1, lipc="7f4f46", lashes=.0016)
    h.shell("a07c48", HL_F, .011, 32)
    h.curtain("a07c48", 1.0, 5.28, 17, .012, .013, .011, 7)
    h.fringe("ad8a54", 5, -.5, .6, .178, .160, .012, .012, 4, .24)


@who
def m07():
    h = Head("93694f", w=1.0, jaw=1.0, nose=1.15, nosew=1.15, brow=1.0, age=.3)
    h.face("3a2a1c", "1c1613", open_=.28, browang=.05, browt=1.15, mouth=.020, smile=.05)
    h.shell("1c1613", HL_M, .013, 16, .35)
    h.fringe("241c18", 5, -.9, .4, .188, .176, .013, .013, 9, -.28)
    h.tache("1c1613", .0056, .025, .008)


@who
def m08():
    h = Head("b98f7b", w=.97, jaw=.95, nose=1.1, cheek=1.2, age=.9, brow=.7)
    h.face("5a626a", "a59e95", open_=.27, browang=.2, browt=.9, mouth=.019, smile=.05, lipc="74493f", bags=.9)
    h.shell("a59e95", HL_F, .012, 36, .2)
    h.curtain("a59e95", 1.15, 5.13, 14, .070, .012, .009, 7)
    h.glasses("c_4a3a2a", .0190, .0017, None, square=1)
    for sx in (-1, 1):
        ell("head", "c_cfc4b0", (sx*(h.prof(.08)[0]+.004), .083, .002), .0050, 8, 6)


@who
def m09():
    h = Head("c49c84", w=1.03, jaw=1.12, nose=1.1, brow=1.2)
    h.face("5a6a78", "7a4a26", open_=.26, browang=-.1, browt=1.35, mouth=.021)
    h.shell("7a4a26", HL_M, .009, 34)
    h.beard("85522c", .030, .012, .080, w=.012)


@who
def m10():
    h = Head("a97f63", w=.95, jaw=.91, nose=.85, nosew=1.05, cheek=1.3, brow=.5, eye=.96)
    h.face("2e2018", "14100f", open_=.24, browang=.05, browt=.9, mouth=.018, lipc="70443a", lashes=.0016)
    h.shell("171313", HL_F, .010, 26, .15)
    h.curtain("171313", 1.05, 5.23, 19, .045, .014, .009, 3)
    h.fringe("171313", 9, -.72, .72, .160, .158, .013, .012, 6, 0, .002, .212)


@who
def m11():
    h = Head("b18970", w=.99, jaw=.98, nose=.95, brow=.9)
    h.face("3a2c22", "14100f", open_=.23, browang=-.05, browt=1.15, mouth=.019)
    h.shell("161212", HL_M, .015, 14, .45)
    h.fringe("1c1716", 8, -.95, .95, .176, .166, .013, .014, 11, .15, .010)


@who
def m12():
    h = Head("7c5842", w=.95, jaw=.92, nose=1.0, nosew=1.15, cheek=1.25, brow=.6, lip=1.4)
    h.face("33241a", "1a1311", open_=.31, browang=-.15, browt=.95, mouth=.020, smile=.05, lipc="603630", lashes=.0017)
    h.shell("1f1613", HL_F, .009, 40, .35)
    bun(h, "1f1613", (0, .244, -.070), .046)
    for sx in (-1, 1):
        tube("head", "c_c9a05a", ring((sx*(h.prof(.08)[0]+.004), .074, .004), .008, "x", 12), .0014, 5, close=True)


@who
def m13():
    h = Head("a87d66", w=1.05, jaw=1.1, nose=1.2, nosew=1.25, brow=1.3, cheek=1.2, age=.6)
    h.face("4a4438", "3a2c24", open_=.24, browang=.0, browt=1.3, mouth=.022, smile=-.15, bags=.9)
    h.stubble("7e6456")


@who
def m14():
    h = Head("b0866f", w=1.0, jaw=1.02, nose=1.15, brow=1.1, age=.7, hook=.3)
    h.face("56604a", "6a635b", open_=.23, browang=.3, browt=1.2, mouth=.020, smile=-.1, bags=1.6)
    h.shell("6a635b", HL_LOW, .014, 13, .6)
    h.curtain("6a635b", 1.5, 4.78, 13, .030, .013, .010, 9, flare=.006)
    h.fringe("756d64", 7, -.9, .9, .180, .160, .013, .014, 8, .1, .014)
    h.beard("7d756b", .060, .013, .080, w=.012, n=13)


# --- krawiectwo przechodniów: sam strój bez głowy, barwiony w grze kolorem kurtki ---
def cloth(k):
    return "c_"+shade(CLOTH, k)


def sewn(d, cuff=.062, hem=(.884, .975), yoke=True):
    """Mankiety, szwy, zagniecenia na łokciach i pas dołu, który zakrywa styk bluzy ze spodniami."""
    for sx in (-1, 1):
        d.sleeve(sx, .722-cuff, .722, cloth(.70), .010)
        d.sleeve(sx, .717-cuff, .722-cuff, cloth(1.35), .011, rows=1)
        d.sleeve(sx, .232, .238, cloth(.50), .0065, rows=1)
        for x, a0, a1 in ((.428, -.5, 1.3), (.455, -.9, .9), (.482, -.4, 1.5)):
            d.sleeve(sx, x, x+.005, cloth(.52), .0065, a0, a1, 1)
        for y, w in ((.52, .9), (.485, .7)):
            d.leg(sx, y, y+.004, "c_16161a", .005, -w, w, 1)
        if yoke:
            d.seam([(sx*.045, .085), (sx*.10, .068), (sx*.155, .072)], .0032, cloth(.5), off=.0045)
        d.seam([(sx*.150, -.02), (sx*.128, -.12), (sx*.132, -.24)], .0028, cloth(.55), off=.0045)
    if hem:
        lo, hi = hem

        def at(u, v):
            y, a = lo+(hi-lo)*u, tau*v
            v_ = np.array((sin(a), 0, cos(a)))
            c = np.array((0, y, -.01))
            q = [s.cast(c+v_*.5, -v_, .5) for s in (d.top, d.pants)]
            far = max([np.dot(p-c, v_) for p in q if p is not None] or [.15])
            return c+v_*max(far, .135), v_
        d.wrap(cloth(.78), 4, 40, at, .015)
        for y in (hi-.008,):
            def ring(u, v, y=y):
                p, n = at((y-lo+.003*u)/(hi-lo), v)
                return p, n
            d.wrap(cloth(.5), 1, 32, ring, .0165)


def welt(d, sx, x=.098, y=-.27, w=.074, h=.022, rot_=.35):
    d.panel(cloth(.60), sx*x, y, w, h, .007, rot_=-sx*rot_)
    d.panel(cloth(.92), sx*x, y+.012, w*1.06, h*.55, .011, rot_=-sx*rot_)


def w_s_jacket(d):
    sewn(d)
    for sx in (-1, 1):
        welt(d, sx)
        d.button(sx*.016, -.36, "c_"+BRASS, .0055, .010)


def w_s_coat(d):
    sewn(d, .05, None)
    for sx in (-1, 1):
        d.pocket(sx*.095, -.24, .080, .085)
    d.belt(1.045, .040, cloth(.55))
    for y in (.02, -.06, -.14):
        d.button(.028, y, "c_2b2a30", .0085, .006)


def w_s_hoodie(d):
    sewn(d, .045, yoke=False)


def w_s_shirt(d):
    sewn(d, .035, None)
    d.belt(.985, .034, "c_"+LEATHER)
    for y in (.09, .03, -.03, -.09, -.15, -.21, -.27):
        d.button(0, y, "c_c9c3b4", .0045, .004)


for _k in ("jacket", "coat", "hoodie", "shirt"):
    WHO[f"s_{_k}"], WEAR[f"s_{_k}"] = (lambda: None), globals()[f"w_s_{_k}"]
