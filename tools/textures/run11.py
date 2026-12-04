"""Skład plansz Akademii. Atlasy WebP dla materiałów dzielonych przez textureBand."""
from math import cos, sin, tau
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "public/assets/textures/decals"
INK, PAPER, GOLD = "#182033", "#efe3c6", "#d9ad64"
AMBER, VIOLET, GREEN, BLUE, COOL = "#ffae1a", "#a99bf2", "#9bd678", "#7aa2eb", "#dce6fa"
ACCENTS = [GOLD, VIOLET, GREEN, BLUE, COOL]


def font(size, face):
    fonts = {
        "title": ("georgiab.ttf", "DejaVuSerif-Bold.ttf"),
        "label": ("bahnschrift.ttf", "DejaVuSans.ttf"),
        "mono": ("consola.ttf", "DejaVuSansMono.ttf"),
    }
    for name in fonts[face]:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    raise RuntimeError(f"Brak kroju pisma {face}")


def label(draw, xy, words, size, color=PAPER, face="label"):
    draw.text(xy, words, font=font(size, face), fill=color, anchor="lt")


def crest(draw, x, y, s, color, outline=None):
    # Rozłożona książka widziana od grzbietu. Trzy karty po każdej stronie.
    for side in (-1, 1):
        for i in range(3):
            pts = [
                (0.04, 0.39 - i * 0.23),
                (0.81 - i * 0.11, -0.05 - i * 0.23),
                (0.81 - i * 0.11, -0.21 - i * 0.23),
                (0.04, 0.23 - i * 0.23),
            ]
            poly = [(x + side * s * a, y + s * b) for a, b in pts]
            draw.polygon(poly, fill=color, outline=outline)


def diagram(d, i, col):
    x, y, r = 813, 181, 125
    d.ellipse((x - r, y - r, x + r, y + r), outline=col, width=2)
    for n in range(48):
        a = tau * n / 48
        end = r - 10 if n % 4 == 0 else r - 4
        d.line(
            (x + r * cos(a), y + r * sin(a), x + end * cos(a), y + end * sin(a)),
            fill=col,
            width=2,
        )
    if i == 0:
        for j, h in enumerate([26, 42, 58, 76, 98, 124]):
            left = x - 76 + 25 * j
            d.rectangle((left, y + 58 - h, left + 16, y + 58), fill=AMBER if j == 5 else col)
        label(d, (x - 66, y + 68), "NORMA 94%", 18, AMBER, "mono")
    elif i == 1:
        # Trzy wyraźnie nakładające się herby (Pamięć instytucji).
        offsets = [(-36, 22, "#4f4a78"), (0, 2, "#7f72c9"), (36, -18, PAPER)]
        for ox, oy, shade in offsets:
            crest(d, x + ox, y + oy + 12, 74, shade, INK)
    elif i == 2:
        for j in range(3):
            d.ellipse((x - 77 + j * 24, y - 74, x + 77 - j * 24, y + 74), outline=col, width=3)
            d.ellipse((x - 77, y - 57 + j * 18, x + 77, y + 57 - j * 18), outline=col, width=2)
        d.rectangle((x - 18, y - 16, x + 22, y + 18), outline=AMBER, width=3)
    elif i == 3:
        for j in range(-19, 20):
            h = 10 + abs(56 * sin(j * 0.46) * cos(j * 0.11))
            d.line((x + j * 4, y - h, x + j * 4, y + h), fill=col, width=3)
        d.arc((x - 86, y - 62, x + 86, y + 62), 0, 360, fill=PAPER, width=2)
    elif i == 4:
        for j in range(5):
            rr = 16 + j * 18
            d.arc((x - rr, y - rr, x + rr, y + rr), 28 + j * 8, 305 + j * 8, fill=col, width=4)
        d.line((x - 95, y, x + 95, y), fill=col, width=2)
        d.line((x, y - 95, x, y + 95), fill=col, width=2)
        d.ellipse((x - 7, y - 7, x + 7, y + 7), fill=PAPER)
    else:
        crest(d, x, y + 16, 110, col)


def gratitude_counter_tile():
    im = Image.new("RGB", (1024, 384), "#131a2b")
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1024, 384), outline=GOLD, width=4)
    d.rectangle((0, 0, 16, 384), fill=AMBER)
    label(d, (38, 20), "LICZNIK WDZIĘCZNOŚCI   /   KLASA 01-B   /   NA ŻYWO", 22, AMBER, "mono")
    d.line((38, 54, 988, 54), fill="#384561", width=2)
    label(d, (38, 72), "94,2%", 92, PAPER, "title")
    label(d, (38, 178), "DZIENNA NORMA PODZIĘKOWAŃ", 22, GOLD, "mono")
    label(d, (38, 214), "Złożono: 452 / 480 kart", 26, PAPER)
    d.rectangle((38, 258, 430, 304), fill="#26221a", outline=AMBER, width=2)
    label(d, (52, 269), "ŁAWKA 01-W: BRAK WPISU (14 MIN)", 20, AMBER, "mono")
    bars = [("Ł.01", 38, AMBER), ("Ł.02", 88, GOLD), ("Ł.03", 96, GREEN),
            ("Ł.04", 91, GOLD), ("Ł.05", 100, GREEN), ("Ł.06", 94, GOLD)]
    for idx, (tag, pct, col) in enumerate(bars):
        bx = 492 + idx * 84
        d.rectangle((bx, 84, bx + 54, 268), fill="#1d263b", outline="#34415e", width=2)
        bh = int(180 * pct / 100)
        d.rectangle((bx + 4, 264 - bh, bx + 50, 264), fill=col)
        label(d, (bx + 5, 276), tag, 19, PAPER, "mono")
    d.rectangle((16, 327, 1024, 384), fill=GOLD)
    label(d, (38, 345), "WRZUĆ PODPISANĄ KARTĘ DO SKRZYNKI PRZY KATEDRZE", 21, INK, "mono")
    return im


def cartography_map_tile():
    im = Image.new("RGB", (1024, 384), "#101a24")
    d = ImageDraw.Draw(im)
    for gx in range(0, 1024, 32):
        d.line((gx, 0, gx, 384), fill="#1c2f3d", width=1)
    for gy in range(0, 384, 32):
        d.line((0, gy, 1024, gy), fill="#1c2f3d", width=1)
    # Dzielnice objęte opieką Kurogane.
    zones = [
        ([(140, 80), (370, 62), (410, 185), (210, 215)], "#234236", GREEN, "SEKTOR CENTRALNY"),
        ([(425, 70), (690, 58), (720, 210), (440, 205)], "#2a3b2c", GREEN, "WIEŻA KUROGANE"),
        ([(200, 232), (510, 222), (545, 336), (175, 332)], "#333824", AMBER, "BULWAR PÓŁNOCNY"),
        ([(738, 92), (945, 112), (922, 312), (712, 295)], "#1c2536", BLUE, "PORT MAGLEV"),
    ]
    for pts, fill_c, out_c, name in zones:
        d.polygon(pts, fill=fill_c, outline=out_c)
        cx = sum(p[0] for p in pts) // len(pts) - 70
        cy = sum(p[1] for p in pts) // len(pts) - 10
        label(d, (cx, cy), name, 18, PAPER, "mono")
    # Linia maglevu przez miasto.
    d.line([(40, 295), (235, 275), (485, 165), (760, 175), (985, 130)], fill=AMBER, width=5)
    for sx, sy in [(235, 275), (485, 165), (760, 175)]:
        d.ellipse((sx - 8, sy - 8, sx + 8, sy + 8), fill=PAPER, outline=INK, width=2)
    d.rectangle((12, 12, 1012, 372), outline=GREEN, width=3)
    label(d, (28, 22), "ATLAS OPIEKI KORPORACYJNEJ   •   SIATKA DZIELNIC NEO-RYD", 20, GREEN, "mono")
    label(d, (640, 340), "KAMIENNA: POZA GRANICĄ OPIEKI", 18, AMBER, "mono")
    return im


def atlas(name, tiles):
    w, h = tiles[0].size
    sheet = Image.new("RGB", (w, h * len(tiles)))
    for i, tile in enumerate(tiles):
        sheet.paste(tile, (0, h * i))
    sheet.save(OUT / f"ak_{name}.webp", quality=94, method=6)


def boards():
    cards = [
        ("Wdzięczność", "korporacyjna", "Wymień trzy rzeczy, które zawdzięczasz firmie."),
        ("Pamięć", "wybiórcza", "Zachowaj tylko zatwierdzone wspomnienie."),
        ("Granice", "opieki", "Zaznacz dzielnice objęte opieką Kurogane."),
        ("Jeden", "głos", "Oddychaj, kiedy oddycha chór."),
        ("Korekta", "postaw", "Poczekaj, aż odpowiedź stanie się twoja."),
        ("Akademia", "Kurogane", "Każdy talent należy do wspólnoty."),
    ]
    tiles = []
    for i, (a, b, caption) in enumerate(cards):
        col = (ACCENTS + [GOLD])[i]
        bg = "#121929" if i == 4 else INK
        im = Image.new("RGB", (1024, 384), bg)
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, 14, 384), fill=col)
        for j in range(640, 1024, 28):
            d.line((j, 0, j, 384), fill="#2c3446")
        for j in range(14, 384, 28):
            d.line((640, j, 1024, j), fill="#2c3446")
        diagram(d, i, col)
        label(d, (41, 24), "KUROGANE ARMS   /   WYDZIAŁ KSZTAŁCENIA", 22, col, "mono")
        d.line((41, 60, 601, 60), fill=col, width=2)
        label(d, (37, 84), a, 64, PAPER, "title")
        label(d, (37, 157), b, 64, PAPER, "title")
        label(d, (41, 265), caption, 25, PAPER)
        d.rectangle((14, 327, 1024, 384), fill=col)
        label(
            d,
            (41, 347),
            f"ARKUSZ  {i+1:02}     /     CYKL ZIMOWY" if i < 5 else "ROK  XXXVIII     /     NEO-RYD",
            20,
            INK,
            "mono",
        )
        label(d, (763, 347), "P I Ę T R O   6 4", 20, INK, "mono")
        tiles.append(im)
    tiles.append(gratitude_counter_tile())
    tiles.append(cartography_map_tile())
    atlas("lekcje", tiles)


def plates():
    titles = [
        "Wdzięczność",
        "Pamięć instytucji",
        "Kartografia",
        "Chór szkolny",
        "Korekta postaw",
        "Sala ćwiczeń",
        "Plan zajęć",
        "Wyjście",
        "Skrzynka podziękowań",
        "Nadzór korekcyjny",
    ]
    tiles = []
    for i, title in enumerate(titles):
        im = Image.new("RGB", (768, 192), "#dce4f5" if i == 9 else PAPER)
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, 163, 192), fill=INK)
        d.rectangle((0, 0, 767, 191), outline=GOLD, width=4)
        if i < 5:
            label(d, (23, 46), f"{i+1:02}", 85, GOLD)
        elif i == 5:
            d.arc((52, 48, 112, 123), 180, 360, fill=GOLD, width=10)
            d.rectangle((42, 86, 122, 142), fill=GOLD)
            d.ellipse((77, 101, 87, 111), fill=INK)
        elif i == 7:
            d.polygon([(40, 89), (82, 41), (125, 89), (99, 89), (99, 143), (66, 143), (66, 89)], fill=GOLD)
        elif i == 8:
            d.rectangle((36, 62, 128, 136), outline=GOLD, width=5)
            d.line((52, 86, 112, 86), fill=AMBER, width=6)
        elif i == 9:
            d.ellipse((46, 66, 118, 126), outline=BLUE, width=5)
            d.ellipse((70, 84, 94, 108), fill=BLUE)
        else:
            label(d, (23, 46), "64", 85, GOLD)
        sub = (
            "WRZUĆ KARTĘ WDZIĘCZNOŚCI"
            if i == 8
            else "STREFA OBSERWACJI  /  CISZA"
            if i == 9
            else "AKADEMIA  /  SALE DYDAKTYCZNE"
        )
        label(d, (188, 28), sub, 19, INK, "mono")
        label(d, (185, 79), title, 48 if len(title) > 16 else 53, INK)
        tiles.append(im)
    atlas("tablice", tiles)


def posters():
    tiles = []
    im = Image.new("RGB", (512, 768), PAPER)
    d = ImageDraw.Draw(im)
    d.rectangle((10, 10, 502, 758), outline=INK, width=3)
    label(d, (32, 30), "KUROGANE   /   AKADEMIA", 25, INK, "mono")
    label(d, (29, 108), "Plan zajęć", 66, INK, "title")
    for j, (time_s, title) in enumerate(
        [
            ("08.00", "Wdzięczność korporacyjna"),
            ("09.15", "Pamięć instytucji"),
            ("10.30", "Granice opieki"),
            ("12.00", "Chór szkolny"),
            ("13.15", "Korekta postaw"),
        ]
    ):
        y = 242 + 83 * j
        d.line((32, y - 15, 480, y - 15), fill=INK, width=2)
        label(d, (32, y), time_s, 24, INK, "mono")
        label(d, (125, y), title, 26, INK)
    label(d, (32, 699), "OBECNOŚĆ JEST WYRAZEM WDZIĘCZNOŚCI", 20, INK, "mono")
    tiles.append(im)
    for i, (a, b) in enumerate([("Twoje jutro", "ma patrona."), ("Zgodny głos", "lepiej niesie.")]):
        im = Image.new("RGB", (512, 768), [INK, "#2c2842"][i])
        d = ImageDraw.Draw(im)
        d.rectangle((10, 10, 502, 758), outline=GOLD, width=3)
        label(d, (28, 32), "KUROGANE ARMS   /   STYPENDIA", 22, GOLD, "mono")
        for j in range(7):
            d.arc((49 - j * 12, 114 - j * 12, 463 + j * 12, 528 + j * 12), 166, 349, fill="#797369", width=2)
        crest(d, 256, 355, 198, GOLD)
        label(d, (30, 512), a, 61, PAPER, "title")
        label(d, (30, 591), b, 57, PAPER, "title")
        label(d, (33, 711), "SERIA WYCHOWAWCZA    /    64", 21, GOLD, "mono")
        tiles.append(im)
    atlas("afisze", tiles)


def notes():
    tiles = []
    # 0: eg-01 — Kartka pod ławką w sali 01 (Iskra / Kamienna).
    im = Image.new("RGB", (768, 384), "#dfd3b2")
    d = ImageDraw.Draw(im)
    for y in range(44, 380, 32):
        d.line((18, y, 750, y), fill="#b5ab8f", width=2)
    d.line((88, 0, 88, 384), fill="#b89452", width=3)
    d.rectangle((6, 6, 762, 378), outline="#6e634b", width=4)
    # Znak błysku Iskry.
    d.polygon([(46, 56), (76, 56), (58, 104), (82, 104), (38, 168), (50, 118), (30, 118)], fill=INK)
    label(d, (108, 34), "ISKRA  —  NIE ODDAWAJ KARTY", 36, INK, "title")
    label(d, (108, 118), "Pociąg na Kamienną nadal jeździ.", 38, INK, "title")
    label(d, (108, 198), "Drugi peron Bulwaru po północy. Hasło przy kasie: ZESZYT 64.", 22, "#2a3346")
    label(d, (108, 268), "Dopóki pamiętasz adres domu, nie należysz do patrona.", 22, "#2a3346")
    label(d, (108, 330), "SCHOWAJ POD ŁAWKĄ  •  PRZEKAŻ DALEJ", 20, "#5c4622", "mono")
    tiles.append(im)

    # 1: eg-03 — Rysunek domu w sali 03 (Kartografia).
    im = Image.new("RGB", (768, 384), "#e8dec2")
    d = ImageDraw.Draw(im)
    for y in range(38, 380, 30):
        d.line((14, y, 754, y), fill="#c7bea3", width=2)
    d.rectangle((6, 6, 762, 378), outline="#6d6450", width=4)
    label(d, (28, 26), "Tu jest nasz dom.", 38, INK, "title")
    # Rysunek domu z kominem, oknami i dymem.
    d.polygon([(64, 175), (168, 96), (272, 175)], outline=INK, fill="#d4c297", width=5)
    d.rectangle((88, 175, 248, 292), outline=INK, fill="#f3ead2", width=5)
    d.rectangle((148, 222, 188, 292), outline=INK, fill="#7b6548", width=4)
    for wx in (104, 202):
        d.rectangle((wx, 192, wx + 32, 224), outline=INK, fill=AMBER, width=3)
    d.rectangle((212, 108, 234, 152), outline=INK, fill="#9c8a6e", width=4)
    d.line([(224, 104), (236, 84), (226, 68), (244, 52)], fill="#5b6270", width=3)
    # Czteroosobowa rodzina trzymająca się za ręce.
    people = [(334, 168, 1.0), (408, 176, 0.94), (476, 202, 0.72), (534, 210, 0.66)]
    for px, py, sc in people:
        rad = int(20 * sc)
        d.ellipse((px - rad, py - rad, px + rad, py + rad), outline=INK, width=4)
        body_bottom = int(py + 68 * sc)
        d.line((px, py + rad, px, body_bottom), fill=INK, width=4)
        d.line((px - int(34 * sc), py + int(36 * sc), px + int(34 * sc), py + int(36 * sc)), fill=INK, width=4)
        d.line((px, body_bottom, px - int(20 * sc), py + int(108 * sc)), fill=INK, width=4)
        d.line((px, body_bottom, px + int(20 * sc), py + int(108 * sc)), fill=INK, width=4)
    # Pieczęć korekty nauczyciela (ciemny bursztyn/brąz, zero czerwieni!).
    d.rectangle((392, 22, 750, 110), fill="#261f16", outline="#b97a18", width=4)
    label(d, (408, 34), "ODDANE DO POPRAWY. ZNOWU.", 23, AMBER, "mono")
    label(d, (408, 70), "BRAK DZIELNICY W ATLASIE OPIEKI", 18, PAPER, "mono")
    label(d, (34, 326), "Zadanie: zaznacz wyłącznie sektory zatwierdzone przez Wydział.", 22, "#3c3528")
    tiles.append(im)

    # 2: eg-aula — Bilet na okaziciela w bibliotece auli.
    im = Image.new("RGB", (768, 384), "#e7dcc0")
    d = ImageDraw.Draw(im)
    d.rectangle((10, 10, 758, 374), outline=INK, width=5)
    d.rectangle((10, 10, 758, 86), fill=INK)
    label(d, (32, 26), "KOLEJ MAGLEV  •  STACJA BULWAR PÓŁNOCNY", 28, GOLD, "mono")
    label(d, (32, 108), "BILET NA OKAZICIELA", 39, INK, "title")
    label(d, (34, 168), "KIERUNEK: KAMIENNA  •  WAGON ŚRODKOWY", 22, INK, "mono")
    label(d, (34, 206), "OKAZICIEL: KOD AK-64-019 (BEZ NAZWISKA)", 21, "#303a4f", "mono")
    d.line((560, 88, 560, 372), fill=INK, width=3)
    label(d, (582, 108), "PERON", 22, INK, "mono")
    label(d, (604, 138), "02", 78, INK, "title")
    label(d, (580, 240), "WAŻNY BEZ", 20, INK, "mono")
    label(d, (580, 266), "PIECZĘCI", 20, INK, "mono")
    for j in range(58):
        x = 34 + j * 8
        w_bar = 2 + ((j * 7 + 3) % 4)
        d.rectangle((x, 262, x + w_bar, 344), fill=INK)
    tiles.append(im)

    # 3: eg-05 (NOWY) — Wydrapany napis na ławce w sali 05 Korekty postaw.
    im = Image.new("RGB", (768, 384), "#2b1f17")
    d = ImageDraw.Draw(im)
    for y in range(0, 384, 14):
        shade = "#33251b" if (y // 14) % 2 == 0 else "#251a13"
        d.line((0, y, 768, y), fill=shade, width=7)
    d.rectangle((8, 8, 760, 376), outline="#4a3729", width=4)
    scratch = "#e3cfa6"
    # Kreski odliczanych dni/przesłuchań wydrapane cyrklem.
    for g in range(3):
        gx = 42 + g * 88
        for k in range(4):
            d.line((gx + k * 14, 34, gx + k * 14 - 4, 88), fill=scratch, width=3)
        d.line((gx - 6, 78, gx + 50, 42), fill=scratch, width=3)
    label(d, (38, 114), "NIE MÓW TAK OD RAZU", 48, scratch, "mono")
    label(d, (38, 186), "LICZ ODDECHY DO SIEDMIU.", 34, "#d4bc8e", "mono")
    label(d, (38, 242), "ICH ODPOWIEDŹ NIE JEST TWOJA.", 34, "#d4bc8e", "mono")
    d.line((36, 304, 710, 300), fill="#9e8762", width=2)
    label(d, (38, 320), "WYDRAPANO POD BLATEM  •  KLASA 5  •  NIE ZAMALOWALI", 20, "#a8916c", "mono")
    tiles.append(im)

    # 4: eg-korytarz (NOWY) — Schowek z kontrabandą w szafce nr 19 w korytarzu.
    im = Image.new("RGB", (768, 384), "#1c2434")
    d = ImageDraw.Draw(im)
    d.rectangle((8, 8, 760, 376), outline=GOLD, width=4)
    d.rectangle((22, 22, 746, 82), fill="#2b354d")
    label(d, (38, 36), "SZAFKA 19  •  DRUGIE DNO  •  NIE ZGŁASZAĆ DYŻURNEMU", 23, AMBER, "mono")
    # Rysunek kasety magnetofonowej z miasta.
    d.rounded_rectangle((42, 108, 308, 274), radius=14, fill="#2e2922", outline=GOLD, width=4)
    d.rectangle((66, 126, 284, 172), fill=PAPER)
    label(d, (78, 136), "NOCNE RADIO Z MIASTA", 19, INK, "mono")
    for cx in (118, 232):
        d.ellipse((cx - 26, 192, cx + 26, 244), fill=INK, outline=GOLD, width=3)
        d.ellipse((cx - 9, 209, cx + 9, 227), fill=PAPER)
    label(d, (338, 108), "Lista schowka:", 36, PAPER, "title")
    label(d, (338, 166), "• Taśmy z muzyką spoza chóru (3 szt.)", 23, PAPER)
    label(d, (338, 204), "• Słuchawki bez filtra korekcyjnego", 23, PAPER)
    label(d, (338, 242), "• Plan stacji Bulwar Północny", 23, GREEN)
    label(d, (38, 316), "KLUCZ ZA DONICĄ PRZY SZYBIE  •  ZAMKNIJ PRZED OBCHODEM", 21, GOLD, "mono")
    tiles.append(im)

    # 5: Otwarty zeszyt ćwiczeń i karta lojalności ucznia (na ławki i pulpity).
    im = Image.new("RGB", (768, 384), PAPER)
    d = ImageDraw.Draw(im)
    d.rectangle((6, 6, 762, 378), outline=INK, width=3)
    d.line((384, 12, 384, 372), fill="#9c927a", width=3)
    for side_x in (28, 408):
        for y in range(64, 348, 28):
            d.line((side_x, y, side_x + 332, y), fill="#c2b89e", width=2)
    label(d, (32, 24), "ZESZYT ĆWICZEŃ  /  64", 22, INK, "mono")
    label(d, (32, 74), "1. Patron daje dach i ciszę.", 22, INK)
    label(d, (32, 130), "2. Wspólny oddech tłumi błąd.", 22, INK)
    label(d, (32, 186), "3. Moja odpowiedź = klucz.", 22, INK)
    crest(d, 574, 185, 92, GOLD)
    label(d, (424, 24), "KARTA LOJALNOŚCI  •  WZOROWY", 20, INK, "mono")
    label(d, (446, 304), "ZATWIERDZONO  •  WYDZIAŁ 64", 20, "#5c4920", "mono")
    tiles.append(im)

    atlas("zeszyt", tiles)


def exhibition():
    tiles = []
    works = [
        ("Moje stypendium", "WYMIANA"),
        ("Album rodzinny", "ARCHIWUM"),
        ("Nasze dzielnice", "ATLAS"),
        ("Próba generalna", "PARTYTURA"),
        ("Właściwy profil", "OBSERWACJA"),
    ]
    for i, (title, subject) in enumerate(works):
        im = Image.new("RGB", (640, 448), PAPER)
        d = ImageDraw.Draw(im)
        d.rectangle((13, 13, 627, 435), outline=INK, width=3)
        label(d, (31, 28), f"WYSTAWA UCZNIÓW   /   KL. {i+1}B", 20, INK, "mono")
        d.rectangle((32, 68, 608, 318), fill=INK)
        col = ACCENTS[i]
        if i == 0:
            for j in range(7):
                d.rectangle((65 + j * 61, 283 - j * 19, 126 + j * 61, 302), fill=col)
            d.polygon([(374, 78), (428, 78), (408, 130), (384, 130)], fill=PAPER)
            d.ellipse((350, 114, 444, 208), fill=col)
            crest(d, 397, 164, 42, INK)
        elif i == 1:
            for j in range(3):
                x = 57 + j * 183
                d.rectangle((x, 85, x + 151, 298), fill=col)
                d.ellipse((x + 44, 103, x + 107, 171), fill=INK)
                d.polygon(
                    [
                        (x + 12, 263),
                        (x + 31, 211),
                        (x + 59, 183),
                        (x + 89, 183),
                        (x + 131, 213),
                        (x + 142, 263),
                    ],
                    fill=INK,
                )
                if j == 1:
                    d.rectangle((x + 26, 128, x + 126, 149), fill=PAPER)
                label(d, (x + 13, 275), ["MATKA", "UCZEŃ", "OPIEKUN"][j], 14, INK, "mono")
        elif i == 2:
            for col_i in range(7):
                for row in range(4):
                    x = 44 + col_i * 78
                    y = 81 + row * 55
                    d.polygon(
                        [(x + 7, y), (x + 64, y + 3), (x + 70, y + 35), (x + 38, y + 47), (x + 1, y + 34)],
                        fill=["#626a60", "#839075", col][(row + col_i * 2) % 3],
                    )
            d.line(
                [(39, 266), (160, 198), (239, 200), (310, 140), (384, 146), (472, 106), (594, 104)],
                fill=PAPER,
                width=12,
            )
            for x, y in [(160, 198), (310, 140), (472, 106)]:
                d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=INK, outline=PAPER, width=3)
        elif i == 3:
            for j in range(5):
                y = 121 + j * 27
                d.line((48, y, 590, y), fill=col, width=3)
            for j in range(9):
                x = 75 + j * 59
                y = 204 - 13 * (j % 4)
                d.ellipse((x - 13, y - 8, x + 13, y + 8), fill=PAPER)
                d.line((x + 12, y, x + 12, y - 62), fill=PAPER, width=4)
        else:
            for j in range(3):
                x = 66 + j * 182
                d.rounded_rectangle((x, 88, x + 146, 295), radius=55, outline=col, width=3)
                d.polygon(
                    [
                        (x + 33, 271),
                        (x + 44, 223),
                        (x + 58, 211),
                        (x + 42, 175),
                        (x + 47, 134),
                        (x + 72, 113),
                        (x + 104, 118),
                        (x + 113, 142),
                        (x + 111, 160),
                        (x + 124, 177),
                        (x + 112, 181),
                        (x + 109, 204),
                        (x + 91, 209),
                        (x + 88, 222),
                        (x + 120, 271),
                    ],
                    fill=col,
                )
                d.line((x + 10, 163, x + 136, 163), fill=PAPER, width=3)
        label(d, (32, 340), title, 47, INK, "title")
        label(d, (33, 403), f"ARKUSZ 0{i+1}   /   {subject}       KUROGANE ARMS", 17, INK, "mono")
        tiles.append(im)
    atlas("wystawa", tiles)


if __name__ == "__main__":
    boards()
    plates()
    posters()
    notes()
    exhibition()
