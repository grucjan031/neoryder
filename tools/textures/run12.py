"""Własna oprawa antenowa Wektorium. python tools/textures/run12.py"""
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "public/assets/textures/decals"
INK, BLUE, BONE, GOLD = "#121b2c", "#405c88", "#f3ecd9", "#ffba45"


def font(size, mono=False):
    for name in (("consolab.ttf", "DejaVuSansMono-Bold.ttf") if mono else
                 ("arialbd.ttf", "DejaVuSans-Bold.ttf")):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise OSError("Potrzebna czcionka Arial lub DejaVu Sans.")


def mark(d, x, y, scale, color):
    # Trzy przesunięte zęby znaku przypominają zbocze sygnału.
    for i, h in enumerate((0.52, 0.78, 1)):
        a = x + i * scale * 0.38
        d.polygon([(a, y), (a + scale * 0.26, y),
                   (a + scale * 0.48, y - h * scale),
                   (a + scale * 0.22, y - h * scale)], fill=color)


def save(image, name):
    image.save(OUT / ("tv_" + name + ".webp"), quality=95, method=6)


def on_air():
    im = Image.new("RGB", (1024, 512), INK)
    d = ImageDraw.Draw(im)
    d.polygon([(0, 0), (600, 0), (405, 512), (0, 512)], fill="#263752")
    # Południki i równoleżniki globu na oddzielnej warstwie z maską kuli.
    globe = Image.new("RGB", (450, 450), "#243653")
    g = ImageDraw.Draw(globe)
    for width in range(25, 225, 28):
        g.ellipse((225-width, 0, 225+width, 450), outline=BLUE, width=3)
    for y in range(16, 450, 25):
        g.arc((0, y-30, 450, y+30), 0, 180, BLUE, 2)
    for x, y in ((98, 137), (260, 302), (341, 187), (242, 81)):
        g.line((225, 225, x, y), fill=GOLD, width=2)
        g.ellipse((x-5, y-5, x+5, y+5), fill=BONE)
    mask = Image.new("L", globe.size)
    ImageDraw.Draw(mask).ellipse((1, 1, 448, 448), fill=255)
    im.paste(globe, (623, 41), mask)
    d.ellipse((624, 42, 1071, 489), outline=BLUE, width=3)
    mark(d, 40, 73, 42, GOLD)
    d.text((112, 31), "WEKTORIUM", font=font(37), fill=BONE)
    d.text((780, 14), "ANTENA  01  /  LIVE", font=font(17, True), fill=GOLD)
    d.text((43, 119), "JEDEN GŁOS.", font=font(78), fill=BONE)
    d.text((43, 212), "JEDEN SYGNAŁ.", font=font(78), fill=BONE)
    d.line((48, 334, 595, 334), fill=GOLD, width=5)
    d.text((49, 361), "SERWIS CENTRALNY   /   WYDANIE NOCNE", font=font(23, True), fill=BONE)
    d.rectangle((0, 451, 1024, 512), fill=GOLD)
    d.text((39, 466), "23:40   //   RADA POTWIERDZA CIĄGŁOŚĆ EMISJI     +++", font=font(24, True), fill=INK)
    save(im, "live")


def takeover():
    rng = Random(12)
    im = Image.new("RGB", (1024, 512), "#081d18")
    d = ImageDraw.Draw(im)
    for y in range(0, 512, 6):
        d.line((0, y, 1024, y), fill="#123026")
    for i in range(45):
        x, y = rng.randrange(1024), rng.randrange(512)
        d.rectangle((x, y, x + rng.randrange(4, 120), y+2), fill="#345946")
    d.text((44, 32), "TX / 012     LOKALNE WEJŚCIE     [ PRIORYTET ]", font=font(23, True), fill="#98d4a9")
    # Błyskawica z poszarpanym brzegiem po prawej stronie kadru.
    d.polygon([(920, 81), (815, 248), (882, 240), (807, 414),
               (995, 190), (912, 207), (982, 81)], fill="#80fba2")
    d.text((43, 103), "HACKED BY ISKRA", font=font(79), fill="#caffcf")
    d.text((47, 218), "— WSTAJEMY", font=font(87), fill="#92f3a5")
    d.text((46, 319), "Z KOLAN", font=font(90), fill="#92f3a5")
    for y, dx in ((150, 6), (276, -8), (384, 4)):
        im.paste(im.crop((0, y, 1024, y+4)), (dx, y))
    d.line((44, 450, 980, 450), fill="#79bd84", width=2)
    d.text((45, 468), "ŹRÓDŁO: ISKRA  //  BLOKADA ANTENY ZDJĘTA", font=font(20, True), fill="#98d4a9")
    save(im, "hacked")


def plaque(id_, first, second):
    im = Image.new("RGB", (960, 240), INK)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 12, 240), fill=GOLD)
    mark(d, 37, 166, 98, GOLD)
    d.text((192, 34), first, font=font(66), fill=BONE)
    d.line((195, 139, 912, 139), fill=BLUE, width=2)
    d.text((195, 158), second, font=font(25, True), fill=GOLD)
    save(im, id_)


def patch_panel():
    im = Image.new("RGB", (800, 400), "#152a26")
    d = ImageDraw.Draw(im)
    d.rectangle((15, 15, 785, 385), outline="#557e69", width=3)
    d.text((40, 31), "TX / 012    TRYB SERWISOWY", font=font(25, True), fill="#a0c9ad")
    d.text((38, 89), "MATRYCA TX", font=font(83), fill=BONE)
    d.text((43, 210), "PRZEJMIJ ANTENĘ", font=font(44, True), fill="#98f2a0")
    d.line((43, 291, 755, 291), fill="#557e69", width=3)
    for i, label in enumerate(("LED 01", "LED 02", "LED 03")):
        x = 44 + i*245
        d.rectangle((x, 329, x+14, 343), fill="#98f2a0")
        d.text((x+30, 320), label, font=font(26, True), fill="#a0c9ad")
    save(im, "patch")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    on_air()
    takeover()
    patch_panel()
    for entry in (
        ("ident", "WEKTORIUM", "DOM JEDNEGO SYGNAŁU  /  CENTRALA"),
        ("studio", "STUDIO 01", "EMISJA NA ŻYWO  /  CISZA NA PLANIE"),
        ("server", "SERWEROWNIA", "WĘZEŁ TRANSMISJI  /  DOSTĘP LOKALNY"),
        ("control", "REŻYSERKA", "PODGLĄD  /  MONTAŻ  /  FONIA"),
        ("store", "MAGAZYN", "WYDAWANIE SPRZĘTU ZDJĘCIOWEGO"),
        ("exit", "WYJŚCIE", "ŚLUZA PÓŁNOCNA  /  POZIOM 12"),
    ):
        plaque(*entry)

