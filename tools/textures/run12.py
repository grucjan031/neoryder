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


def show_base(title, line, foot, bg, ink=BONE):
    im = Image.new("RGB", (640, 960), bg)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 830, 640, 960), fill=INK)
    mark(d, 30, 928, 64, GOLD)
    d.text((140, 868), foot, font=font(27, True), fill=GOLD)
    y = 34
    for row in title:
        size = 104
        while d.textlength(row, font=font(size)) > 580:
            size -= 3
        d.text((30, y), row, font=font(size), fill=ink)
        y += size + 6
    d.text((32, 770), line, font=font(29), fill=ink)
    return im, d


def shows():
    im, d = show_base(("PORANEK",), "Zanim pomyślisz, my już wiemy.", "CODZIENNIE 5:00", "#c98a2c", INK)
    d.pieslice((120, 330, 520, 730), 180, 360, fill=BONE)
    for i in range(9):
        d.rectangle((40, 548 + i*22, 600, 554 + i*22), fill="#8a5a1c")
    save(im, "show_morning")
    im, d = show_base(("KTO", "ZAPŁACI?"), "Teleturniej kredytowy. Wygrywa bank.", "PIĄTEK 21:00", "#4b3a86")
    for i, h in enumerate((130, 230, 330, 180)):
        x = 74 + i*128
        d.rectangle((x, 730-h, x+104, 730), fill=(GOLD if i == 2 else "#7a68bd"))
        d.ellipse((x+22, 640-h, x+82, 700-h), fill=BONE)
    save(im, "show_quiz")
    im, d = show_base(("WIECZÓR Z", "PREZESEM"), "Prezes odpowiada na pytania prezesa.", "NIEDZIELA 20:15", "#26457c")
    for x in (170, 470):
        d.ellipse((x-62, 330, x+62, 454), fill=BONE)
        d.polygon([(x-120, 730), (x-86, 480), (x+86, 480), (x+120, 730)], fill=INK)
        d.polygon([(x-16, 482), (x+16, 482), (x, 610)], fill=GOLD)
    save(im, "show_president")
    im, d = show_base(("POGODA DLA", "ZARZĄDU"), "Słonecznie. Od czterdziestego piętra.", "CO GODZINĘ", "#33614a")
    d.ellipse((330, 300, 520, 490), fill=GOLD)
    for x, y, w in ((90, 500, 300), (260, 580, 330)):
        d.rounded_rectangle((x, y, x+w, y+74), 37, fill=BONE)
        d.ellipse((x+60, y-54, x+180, y+66), fill=BONE)
    for i in range(12):
        d.line((90 + i*42, 676, 76 + i*42, 726), fill="#8fb7a2", width=6)
    save(im, "show_weather")


def programme():
    """Kadry 16:9 na wieżę ekranów w holu."""
    im = Image.new("RGB", (1024, 576), "#33614a")
    d = ImageDraw.Draw(im)
    d.polygon([(90, 90), (560, 60), (640, 260), (520, 500), (180, 470), (60, 280)], fill="#5b8d6c")
    for x, y, t in ((170, 160, "12°"), (380, 150, "14°"), (300, 330, "13°"), (480, 300, "11°")):
        d.ellipse((x-8, y-8, x+88, y+88), fill=GOLD)
        d.text((x+2, y+14), t, font=font(42), fill=INK)
    d.text((680, 70), "POGODA", font=font(70), fill=BONE)
    for i, row in enumerate(("Deszcz: 100%", "Smog: w normie", "Norma: nowa")):
        d.text((684, 190 + i*66), row, font=font(38), fill=BONE)
    d.rectangle((0, 510, 1024, 576), fill=GOLD)
    d.text((30, 522), "WEKTORIUM  /  PARASOL TYLKO DLA ABONENTÓW", font=font(32, True), fill=INK)
    save(im, "programme_weather")
    im = Image.new("RGB", (1024, 576), "#4b3a86")
    d = ImageDraw.Draw(im)
    d.text((44, 34), "KTO ZAPŁACI?", font=font(92), fill=GOLD)
    d.text((48, 160), "Ile wynosi rata za powietrze?", font=font(48), fill=BONE)
    for i, row in enumerate(("A  Za dużo", "B  Tyle samo, ale jutro", "C  Rata jest darem", "D  Pytanie wycofane")):
        x, y = 48 + (i % 2)*480, 260 + (i//2)*110
        d.rounded_rectangle((x, y, x+450, y+84), 20, fill=(GOLD if i == 2 else "#30245c"))
        d.text((x+22, y+22), row, font=font(33), fill=(INK if i == 2 else BONE))
    d.text((48, 510), "Nagroda: umorzenie jednej z trzech opłat", font=font(30, True), fill=BONE)
    save(im, "programme_quiz")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    on_air()
    takeover()
    patch_panel()
    shows()
    programme()
    for entry in (
        ("ident", "WEKTORIUM", "DOM JEDNEGO SYGNAŁU  /  CENTRALA"),
        ("studio", "STUDIO 01", "EMISJA NA ŻYWO  /  CISZA NA PLANIE"),
        ("server", "SERWEROWNIA", "WĘZEŁ TRANSMISJI  /  DOSTĘP LOKALNY"),
        ("control", "REŻYSERKA", "PODGLĄD  /  MONTAŻ  /  FONIA"),
        ("store", "MAGAZYN", "WYDAWANIE SPRZĘTU ZDJĘCIOWEGO"),
        ("exit", "WYJŚCIE", "ŚLUZA PÓŁNOCNA  /  POZIOM 12"),
    ):
        plaque(*entry)

