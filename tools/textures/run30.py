"""Ekrany i hologramy łaźni „Para” (run30), rysowane proceduralnie w Pillow.

python tools/textures/run30.py
Zapisuje screens/screen_run30.webp i screen_run30b.webp (atlasy ekranów wszczepionych w modele, pola w `CELLS`
i `CELLS_B`), holo/run30_holo_*.webp
oraz wpisy w manifest.json i catalog.json. Pola atlasu czyta tools/blender/sets/run30_para.py.
"""
import json
import sys
from math import cos, pi, sin
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "public/assets/textures"
AMBER, GREEN, VIOLET, BLUE, WHITE = "#ffae1a", "#6dff4a", "#8a5cff", "#3d7bff", "#fff1d6"
DIM, INK = "#7a5a22", "#080c14"
S = 1024
# Pole atlasu: x, y, szerokość, wysokość w pikselach od lewego górnego rogu.
CELLS = {
    "gate": (0, 0, 1024, 160),
    "face_reception": (0, 160, 256, 256), "face_masseur": (256, 160, 256, 256),
    "face_stoker": (512, 160, 256, 256), "dial": (768, 160, 256, 256),
    "pool": (0, 416, 512, 256), "boiler": (512, 416, 512, 256),
    "bio": (0, 672, 256, 256), "cold": (256, 672, 256, 256),
    "wash": (512, 672, 256, 128), "heat": (512, 800, 256, 128),
    "bike": (768, 672, 256, 128), "pipe": (768, 800, 256, 128),
    "lock_free": (0, 928, 192, 96), "lock_taken": (192, 928, 192, 96),
    "lock_gun": (384, 928, 192, 96), "bars": (576, 928, 192, 96), "hair": (768, 928, 256, 96),
}
# Drugi atlas: ulica, dachy i programy pralek.
CELLS_B = {
    "price": (0, 0, 448, 640), "stop": (448, 0, 576, 384), "skylight": (448, 384, 576, 216),
    "smog": (448, 600, 256, 128), "wash_b": (704, 600, 256, 128),
    "wash_c": (448, 728, 256, 128), "wash_d": (704, 728, 256, 128),
}


def draw_all():
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter, ImageFont

    fonts = {}

    def font(size, bold=True):
        key = size, bold
        if key not in fonts:
            fonts[key] = ImageFont.truetype(str(ROOT / f"public/assets/fonts/Rajdhani-{'SemiBold' if bold else 'Medium'}.ttf"), size)
        return fonts[key]

    atlas, atlas_b = Image.new("RGB", (S, S), "#000000"), Image.new("RGB", (S, S), "#000000")
    fields = {**CELLS, **CELLS_B}

    def cell(name, rim=AMBER, radius=12):
        x, y, w, h = fields[name]
        image = Image.new("RGB", (w, h), INK)
        d = ImageDraw.Draw(image)
        if rim:
            d.rounded_rectangle((5, 5, w-6, h-6), radius, outline=rim, width=3)
        return image, d, w, h

    def put(name, image):
        x, y, w, h = fields[name]
        glow = image.filter(ImageFilter.GaussianBlur(5))
        a = np.asarray(image).astype(float)+np.asarray(glow).astype(float)*.35
        a[::4] *= .82  # linie wyświetlacza
        (atlas_b if name in CELLS_B else atlas).paste(Image.fromarray(np.clip(a, 0, 255).astype("uint8")), (x, y))

    # Bramka ze skanerem.
    im, d, w, h = cell("gate", AMBER, 20)
    d.polygon([(40, 80), (92, 38), (92, 64), (150, 64), (150, 96), (92, 96), (92, 122)], fill=GREEN)
    d.text((180, 82), "SKRYTKI PO LEWEJ", font=font(70), fill=GREEN, anchor="lm")
    d.line((744, 26, 744, 134), fill=DIM, width=4)
    d.text((880, 50), "WYKRYTO", font=font(48), fill=AMBER, anchor="mm")
    d.text((880, 106), "BROŃ", font=font(64), fill=AMBER, anchor="mm")
    put("gate", im)

    # Twarze automatów: proste, z okrągłych punktów matrycy.
    def face(name, tint, eyes, extra):
        im, d, w, h = cell(name, None)
        eyes(d)
        extra(d)
        # Rozbicie na punkty matrycy 32 × 32.
        a = np.asarray(im.resize((32, 32), Image.BOX))
        out = Image.new("RGB", (w, h), INK)
        q = ImageDraw.Draw(out)
        for j in range(32):
            for i in range(32):
                p = a[j, i].astype(int)
                if p.max() > 70:
                    q.rounded_rectangle((i*8+1, j*8+1, i*8+7, j*8+7), 2, fill=tuple(p))
        put(name, out)

    def reception_eyes(d):
        for x in (80, 176):
            d.rounded_rectangle((x-18, 66, x+18, 116), 10, fill=AMBER)
        d.ellipse((140, 54, 212, 128), outline=WHITE, width=9)  # monokl
        d.line((206, 120, 220, 170), fill=WHITE, width=8)

    def reception_extra(d):
        for k in (-1, 1):  # wąsy
            d.polygon([(128+k*4, 152), (128+k*34, 148), (128+k*58, 166), (128+k*78, 150), (128+k*72, 182), (128+k*40, 188), (128+k*4, 170)], fill=AMBER)
        d.line((108, 212, 148, 212), fill=AMBER, width=10)
    face("face_reception", AMBER, reception_eyes, reception_extra)

    def masseur_eyes(d):
        for x in (74, 182):
            d.arc((x-34, 78, x+34, 146), 195, 345, fill=GREEN, width=16)

    def masseur_extra(d):
        d.arc((72, 104, 184, 200), 25, 155, fill=GREEN, width=16)
    face("face_masseur", GREEN, masseur_eyes, masseur_extra)

    def stoker_eyes(d):
        d.rounded_rectangle((40, 88, 104, 128), 8, fill=AMBER)
        d.rounded_rectangle((152, 88, 216, 128), 8, fill=AMBER)
        d.line((36, 66, 108, 82), fill=AMBER, width=12)
        d.line((220, 66, 148, 82), fill=AMBER, width=12)

    def stoker_extra(d):
        for i in range(5):
            d.rectangle((72+i*24, 164, 72+i*24+14, 196), fill=WHITE)
    face("face_stoker", AMBER, stoker_eyes, stoker_extra)

    # Okrągły termostat gorących mis.
    im, d, w, h = cell("dial", None)
    for i in range(41):
        a = pi*(.75+1.5*i/40)
        lit = i <= 29
        for r0, r1 in ((92, 116),):
            d.line((128+r0*cos(a), 128+r0*sin(a), 128+r1*cos(a), 128+r1*sin(a)), fill=AMBER if lit else "#2c2c30", width=6)
    d.text((132, 118), "41°", font=font(92), fill=WHITE, anchor="mm")
    d.text((128, 178), "PARA 3/5", font=font(30), fill=AMBER, anchor="mm")
    d.text((128, 222), "ZIOŁA", font=font(28), fill=GREEN, anchor="mm")
    put("dial", im)

    # Stan niecki.
    im, d, w, h = cell("pool", BLUE)
    d.text((24, 40), "NIECKA GŁÓWNA", font=font(40), fill=WHITE, anchor="lm")
    d.text((24, 112), "38,4°", font=font(96), fill=AMBER, anchor="lm")
    d.text((300, 90), "pH 7,3", font=font(38), fill=BLUE, anchor="lm")
    d.text((300, 130), "FILTR 94%", font=font(38), fill=BLUE, anchor="lm")
    for q in range(3):
        d.line([(24+x, 176+q*9+5*sin(x/17+q*1.3)) for x in range(0, 466, 4)] if False else
               [c for x in range(0, 466, 4) for c in (24+x, 172+q*9+5*sin(x/17+q*1.3))], fill=(BLUE, WHITE, BLUE)[q], width=3)
    d.text((24, 224), "PREZES KACZKA: OBECNY", font=font(36), fill=GREEN, anchor="lm")
    put("pool", im)

    # Sterownik Bożeny.
    im, d, w, h = cell("boiler", AMBER)
    d.text((24, 42), "BOŻENA", font=font(56), fill=WHITE, anchor="lm")
    d.text((488, 42), "RDZEŃ 61%", font=font(40), fill=AMBER, anchor="rm")
    for i in range(24):
        v = 22+44*abs(sin(i*.55+.4))
        d.rectangle((26+i*19, 146-v, 26+i*19+12, 146), fill=AMBER if i < 15 else DIM)
    d.text((24, 180), "5,2 BAR", font=font(44), fill=GREEN, anchor="lm")
    d.text((214, 180), "184°", font=font(44), fill=AMBER, anchor="lm")
    d.text((488, 180), "WĘGIEL: LUBI", font=font(34), fill=WHITE, anchor="rm")
    d.text((24, 224), "NASTRÓJ: DOBRY", font=font(36), fill=GREEN, anchor="lm")
    put("boiler", im)

    # Biometria w saunie.
    im, d, w, h = cell("bio", AMBER)
    d.text((128, 34), "SAUNA 88°", font=font(42), fill=AMBER, anchor="mm")
    beat = [0, 0, 0, -6, 0, 0, 8, -58, 40, -8, 0, 0, -12, -4, 0, 0]
    line = [(20+i*216/31, 112+beat[i % 16]) for i in range(32)]
    d.line(line, fill=GREEN, width=5, joint="curve")
    d.text((22, 178), "TĘTNO", font=font(32), fill=WHITE, anchor="lm")
    d.text((234, 178), "96", font=font(56), fill=GREEN, anchor="rm")
    d.text((128, 224), "WYJDŹ ZA 12 MIN", font=font(30), fill=AMBER, anchor="mm")
    put("bio", im)

    # Agregat zimnych balii.
    im, d, w, h = cell("cold", BLUE)
    for i in range(6):
        a = pi*i/3
        c, s = cos(a), sin(a)
        d.line((128, 84, 128+58*c, 84+58*s), fill=BLUE, width=6)
        for r in (28, 44):
            for k in (-1, 1):
                b = a+k*.95
                d.line((128+r*c, 84+r*s, 128+r*c+15*cos(b), 84+r*s+15*sin(b)), fill=WHITE, width=4)
    d.text((128, 184), "+2,0°", font=font(76), fill=WHITE, anchor="mm")
    d.text((128, 230), "MAKS. 3 MINUTY", font=font(29), fill=AMBER, anchor="mm")
    put("cold", im)

    # Małe odczyty 256 × 128.
    def small(name, big, sub, tint, tint2=WHITE):
        im, d, w, h = cell(name, tint)
        size = 58
        while d.textlength(big, font=font(size)) > 226:
            size -= 1
        d.text((128, 48), big, font=font(size), fill=tint, anchor="mm")
        d.text((128, 98), sub, font=font(32), fill=tint2, anchor="mm")
        put(name, im)
    small("wash", "TOGI 60°", "ZOSTAŁO 12 MIN", GREEN)
    small("wash_b", "RĘCZNIKI 90°", "WIRUJE", AMBER)
    small("wash_c", "SZLAFROKI", "SUSZENIE 4 MIN", BLUE)
    small("wash_d", "TOGA Z DZIURĄ", "DELIKATNIE", WHITE, AMBER)
    small("smog", "DYM 0,2", "FILTR 98%", GREEN)
    small("heat", "71%", "ODZYSK CIEPŁA", AMBER)
    small("bike", "72%", "ŁADOWANIE", GREEN)
    small("pipe", "5,2 BAR", "OBIEG WSCHÓD", AMBER)

    def lock(name, word, tint):
        im, d, w, h = cell(name, tint, 10)
        d.text((96, 48), word, font=font(52), fill=tint, anchor="mm")
        put(name, im)
    lock("lock_free", "WOLNA", GREEN)
    lock("lock_taken", "ZAJĘTA", AMBER)
    lock("lock_gun", "BROŃ", WHITE)
    im, d, w, h = cell("bars", GREEN, 10)
    for i in range(9):
        v = 14+50*abs(sin(i*.8+.6))
        d.rectangle((20+i*17, 78-v, 20+i*17+11, 78), fill=GREEN if i < 6 else AMBER)
    put("bars", im)
    im, d, w, h = cell("hair", AMBER, 10)
    d.text((128, 48), "NA JEŻA", font=font(52), fill=AMBER, anchor="mm")
    put("hair", im)

    # Cennik przed wejściem: te same pozycje co na papierowym, z jedną nową.
    im, d, w, h = cell("price", AMBER, 22)
    d.text((224, 66), "CENNIK", font=font(104), fill=WHITE, anchor="mm")
    d.line((36, 128, 412, 128), fill=AMBER, width=5)
    for i, (name, price) in enumerate((("KĄPIEL", "12"), ("SAUNA", "15"), ("MASAŻ", "30"), ("MILCZENIE", "100"))):
        y = 182+i*82
        d.text((38, y), name, font=font(60), fill=AMBER, anchor="lm")
        d.text((412, y), price, font=font(74), fill=WHITE, anchor="rm")
    d.line([c for x in range(36, 414, 4) for c in (x, 492+9*sin(x/22))], fill=BLUE, width=6)
    d.line([c for x in range(36, 414, 4) for c in (x, 512+9*sin(x/22+1.6))], fill=WHITE, width=4)
    d.text((224, 556), "WOLNE BALIE: 2", font=font(52), fill=GREEN, anchor="mm")
    d.text((224, 604), "W BUTACH NIE WCHODZIĆ", font=font(33), fill=AMBER, anchor="mm")
    put("price", im)

    # Rozkład w podgrzewanej wiacie.
    im, d, w, h = cell("stop", GREEN, 20)
    d.text((30, 50), "ŁAŹNIA PARA", font=font(64), fill=WHITE, anchor="lm")
    d.text((546, 50), "−4°", font=font(60), fill=AMBER, anchor="rm")
    d.line((30, 92, 546, 92), fill=GREEN, width=4)
    for i, (line, goal, wait, tint) in enumerate((("N30", "KRYTA HALA", "4 MIN", GREEN), ("N7", "BULWAR", "11 MIN", GREEN), ("13", "DONIKĄD", "ZARAZ", AMBER))):
        y = 140+i*70
        d.rounded_rectangle((30, y-28, 122, y+28), 10, fill=tint)
        d.text((76, y), line, font=font(50), fill=INK, anchor="mm")
        d.text((144, y), goal, font=font(50), fill=WHITE, anchor="lm")
        d.text((546, y), wait, font=font(52), fill=tint, anchor="rm")
    d.text((288, 346), "ŁAWKA GRZEJE OD 0°", font=font(42), fill=AMBER, anchor="mm")
    put("stop", im)

    # Świetlik nad sauną.
    im, d, w, h = cell("skylight", AMBER, 18)
    d.text((28, 68), "SAUNA", font=font(92), fill=WHITE, anchor="lm")
    d.text((548, 68), "88°", font=font(118), fill=AMBER, anchor="rm")
    d.line((28, 126, 548, 126), fill=DIM, width=4)
    d.text((288, 168), "ŚWIETLIK: NIE ZAGLĄDAĆ", font=font(49), fill=GREEN, anchor="mm")
    put("skylight", im)
    for x, y in ((0, 0), (S-24, 0), (0, S-24), (S-24, S-24)):
        atlas.paste(Image.new("RGB", (4, 4)), (x if x == 0 else S-4, y if y == 0 else S-4))

    return {"screens/screen_run30": (atlas, "Ekrany automatów, skrytek, kotła i niecki łaźni „Para”"),
            "screens/screen_run30b": (atlas_b, "Ekrany łaźni „Para”: cennik, rozkład w wiacie, świetlik, komin i programy pralek"),
            "holo/run30_holo_zuraw": (crane(font), "Hologram: żuraw wzlatujący z pary"),
            "holo/run30_holo_herbata": (tea(font), "Hologram: karta herbat")}


def crane(font):
    """Lecący żuraw z piór-listków nad pasmami pary; linie jak na pozostałych hologramach."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    K = 2
    W, H = 1024*K, 768*K
    base, edge = Image.new("RGB", (W, H)), Image.new("RGB", (W, H))
    db, de = ImageDraw.Draw(base), ImageDraw.Draw(edge)

    def bez(p, n=24):
        out = []
        for i in range(n+1):
            t, q = i/n, [tuple(v) for v in p]
            while len(q) > 1:
                q = [((1-t)*a[0]+t*b[0], (1-t)*a[1]+t*b[1]) for a, b in zip(q, q[1:])]
            out.append(q[0])
        return out

    def px(pts):
        return [(x*K, y*K) for x, y in pts]

    def shape(pts, fill, line, width=3):
        db.polygon(px(pts), fill=fill)
        de.line(px([*pts, pts[0]]), fill=line, width=width*K, joint="curve")

    def feather(root, angle, length, w, fill, line):
        c, s = cos(angle), sin(angle)
        def at(u, v):
            return (root[0]+u*length*c-v*w*s, root[1]+u*length*s+v*w*c)
        pts = [at(0, -.25), at(.35, -.55), at(.8, -.5), at(1, -.05), at(.86, .42), at(.4, .5), at(0, .25)]
        shape(pts, fill, line, 5)

    def wing(arm, a0, a1, l0, l1, n, far):
        path = bez(arm, 60)
        for row, (scale, tone) in enumerate(((1, 0), (.5, 2))):
            for i in range(n):
                t = i/(n-1)
                root = path[int(4+(len(path)-5)*t)]
                a = a0+(a1-a0)*t**1.25
                length = (l0+(l1-l0)*t)*scale*(1-.18*max(0, t-.8)/.2)
                fills = [("#2450c8", "#2a5ce0", "#3d7bff"), ("#16348c", "#1a3ea4", "#2450c8")][far]
                feather(root, a, length, 50*(1 if row == 0 else .8), fills[tone], ("#fff1d6", "#3d7bff")[far])
        de.line(px(path), fill="#ffae1a" if not far else "#3d7bff", width=12*K, joint="curve")

    # Dalsze skrzydło, ogon, tułów z szyją, bliższe skrzydło.
    wing([(500, 390), (560, 270), (630, 200), (716, 128)], .25*pi, -.16*pi, 140, 185, 8, 1)
    for i in range(3):
        feather((380, 456), pi*(.86+.13*i), 150-10*i, 46, "#2450c8", "#fff1d6")
    body = bez([(350, 470), (400, 380), (520, 360), (640, 410)])+bez([(640, 410), (700, 400), (770, 330), (850, 338)])
    back = bez([(850, 352), (780, 356), (720, 440), (640, 456)])+bez([(640, 456), (560, 520), (440, 510), (350, 470)])
    shape(body+back, "#2a5ce0", "#fff1d6", 9)
    shape(bez([(846, 330), (872, 318), (896, 334), (890, 352)], 12)+bez([(890, 352), (872, 362), (856, 360), (846, 352)], 12), "#3d7bff", "#fff1d6", 8)
    shape([(890, 330), (976, 350), (890, 356)], "#ffae1a", "#ffae1a", 4)
    de.ellipse((872*K, 334*K, 880*K, 342*K), fill="#ffae1a")
    shape(bez([(852, 326), (866, 312), (884, 318), (892, 332)], 10), "#ffae1a", "#ffae1a", 5)
    for dx in (0, 14):
        de.line(px(bez([(420+dx, 494), (340+dx, 540), (250+dx, 560), (150+dx, 566)])), fill="#ffae1a", width=8*K)
    wing([(470, 404), (420, 270), (360, 190), (214, 88)], .62*pi, 1.02*pi, 170, 240, 9, 0)
    # Stawy skrzydeł i szyi: znak, że to mechaniczny patron łaźni.
    for x, y, r in ((470, 404, 22), (392, 236, 18), (640, 420, 15)):
        de.ellipse(((x-r)*K, (y-r)*K, (x+r)*K, (y+r)*K), outline="#fff1d6", width=5*K, fill="#ffae1a")
    # Para: pasma fal pod żurawiem.
    for q in range(4):
        y0 = 612+q*38
        pts = [(x, y0+(16-q)*sin(x/64+q*.9)+6*sin(x/23+q)) for x in range(130+q*34, 900-q*30, 6)]
        de.line(px(pts), fill=("#fff1d6", "#3d7bff", "#ffae1a")[q % 3], width=8*K, joint="curve")
    # W każdym punkcie wygrywa jaśniejsza warstwa w całości: mieszanie kanałów dałoby róż i cyjan.
    def over(a, b):
        return np.where((b.max(axis=2) > a.max(axis=2))[..., None], b, a)
    out = np.asarray(base)
    for layer in (edge, edge.filter(ImageFilter.GaussianBlur(4*K)), edge.filter(ImageFilter.GaussianBlur(12*K))):
        out = over(out, np.asarray(layer))
    out = Image.fromarray(out)
    out = out.resize((1024, 768), Image.LANCZOS)
    a = np.asarray(out).copy()
    a[a.max(axis=2) < 12] = 0
    return Image.fromarray(a)


def tea(font):
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
    im = Image.new("RGB", (512, 1024))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((26, 26, 486, 700), 26, outline=AMBER, width=5)
    d.text((256, 84), "HERBATY", font=font(86), fill=WHITE, anchor="mm")
    d.line((60, 140, 452, 140), fill=AMBER, width=4)
    for i, (name, price) in enumerate((("DYMNA", "4"), ("Z MIĘTĄ", "4"), ("NA NERWY", "7"), ("NA PAMIĘĆ", "?"), ("DLA KACZKI", "0"))):
        y = 196+i*84
        d.text((60, y), name, font=font(58), fill=(GREEN, AMBER)[i % 2], anchor="lm")
        d.text((452, y), price, font=font(62), fill=WHITE, anchor="rm")
    d.text((256, 650), "SAMOWAR PAMIĘTA ZA CIEBIE", font=font(32, False), fill=AMBER, anchor="mm")
    # Filiżanka z parą pod kartą; dół hologramu i tak zanika.
    d.arc((176, 740, 336, 900), 0, 180, fill=AMBER, width=8)
    d.line((176, 820, 336, 820), fill=AMBER, width=8)
    d.arc((316, 822, 376, 872), -90, 90, fill=AMBER, width=8)
    for k in range(3):
        d.line([c for t in range(24) for c in (216+k*40+9*sin(t*.5+k), 806-t*3)], fill=WHITE, width=5)
    glow = im.filter(ImageFilter.GaussianBlur(10))
    out = ImageChops.add(im, glow.point(lambda v: int(v*.6)))
    a = np.asarray(out).copy()
    a[a.max(axis=2) < 12] = 0
    return Image.fromarray(a)


def register(path, entry):
    items = json.loads(path.read_text(encoding="utf8"))
    at = next((i for i, item in enumerate(items) if item["id"] == entry["id"]), None)
    if at is None:
        last = max(i for i, item in enumerate(items) if "run30" in item["id"])
        items.insert(last+1, entry)
    else:
        items[at] = entry
    path.write_text(json.dumps(items, ensure_ascii=False, indent=2)+"\n", encoding="utf8", newline="\n")


def main():
    sys.path.insert(0, str(HERE))
    from process import dominant
    for key, (image, text) in draw_all().items():
        category, id_ = key.split("/")
        file = OUT / f"{key}.webp"
        image.save(file, "WEBP", quality=90, method=6, exact=True)
        from PIL import Image
        with Image.open(file) as saved:
            tone = dominant(saved)
        base = {"id": id_, "category": category}
        register(OUT / "manifest.json", {**base, "path": f"{key}.webp", "width": image.width, "height": image.height,
                 "dominantColor": tone, "description": text, "bytes": file.stat().st_size})
        register(HERE / "catalog.json", {**base, "width": image.width, "height": image.height, "description": text,
                 "subject": text, "prompt": "Proceduralne: tools/textures/run30.py", "set": "run30"})
        print(file, file.stat().st_size)


if __name__ == "__main__":
    main()
