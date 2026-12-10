"""Proceduralne PNG stacji Rondo Zenit: panele ścienne, tablice miejskie, schemat linii.

Uruchomienie dopisuje też wpisy do mtr-prompts.json (opis zamiast promptu generatora).
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
NAVY = (24, 36, 84)
WHITE = (240, 240, 234)
YELLOW = (255, 190, 40)
INK = (18, 20, 28)
PAPER = (232, 228, 214)


def font(size, bold=True):
    f = ImageFont.truetype("C:/Windows/Fonts/bahnschrift.ttf", size)
    f.set_variation_by_name("Bold" if bold else "SemiBold")
    return f


def fit(draw, text, width, size, bold=True):
    while size > 8 and draw.textlength(text, font=font(size, bold)) > width:
        size -= 2
    return font(size, bold)


def badge(d, x, y, s, label="M"):
    """Własny znak stacji: żółty kwadrat z granatową literą (bez znaku prawdziwego przewoźnika)."""
    d.rounded_rectangle((x, y, x + s, y + s), s // 7, fill=YELLOW)
    d.text((x + s / 2, y + s / 2), label, font=font(int(s * 0.74)), fill=NAVY, anchor="mm")


def arrow(d, cx, cy, s, kind, fill=WHITE):
    v = {"up": (0, -1), "left": (-1, 0), "right": (1, 0), "down": (0, 1)}[kind]
    w = max(6, s // 7)
    tip = (cx + v[0] * s / 2, cy + v[1] * s / 2)
    tail = (cx - v[0] * s / 2, cy - v[1] * s / 2)
    d.line((*tail, *tip), fill=fill, width=w)
    side = (-v[1], v[0])
    for k in (-1, 1):
        d.line((*tip, tip[0] - v[0] * s * 0.36 + k * side[0] * s * 0.36,
                tip[1] - v[1] * s * 0.36 + k * side[1] * s * 0.36), fill=fill, width=w)


def wall(stops, centres, name=None):
    """Miękkie, rozmyte pierścienie barw na całej płycie; nazwa stacji w skali ściany."""
    w, h = 2048, 1024
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    field = np.zeros((h, w), np.float32)
    for cx, cy, r, k in centres:
        d = np.hypot((xx - cx * w) / r, (yy - cy * h) / (r * 0.82))
        field += k * np.cos(np.clip(d, 0, 2.6) * 3.1) * np.exp(-((d / 1.9) ** 2))
    field = (field - field.min()) / (field.max() - field.min())
    pos = np.linspace(0, 1, len(stops))
    rgb = np.dstack([np.interp(field, pos, [s[i] for s in stops]) for i in range(3)])
    img = Image.fromarray(rgb.astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))
    d = ImageDraw.Draw(img)
    for x in range(0, w + 1, w // 4):
        d.line((x, 0, x, h), fill=(16, 18, 30), width=6)
    if name:
        shade = Image.new("L", (w, h), 0)
        ImageDraw.Draw(shade).rectangle((0, h * 0.28, w, h * 0.72), fill=170)
        img.paste(Image.new("RGB", (w, h), (14, 20, 56)), (0, 0), shade.filter(ImageFilter.GaussianBlur(70)))
        d = ImageDraw.Draw(img)
        f = fit(d, name, w * 0.88, 420)
        d.text((w / 2, h / 2), name, font=f, fill=WHITE, anchor="mm")
    d.rectangle((0, 0, w - 1, h - 1), outline=(16, 18, 30), width=6)
    return img


def sign(w, h, text, sub=None, icon=None, way=None, bg=NAVY, fg=WHITE):
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    pad = h // 6
    x0, x1 = pad, w - pad
    if icon:
        badge(d, pad, pad, h - 2 * pad, icon)
        x0 += h - pad
    if way:
        s = int(h * 0.55)
        if way == "right":
            arrow(d, x1 - s / 2, h / 2, s, way, fg)
            x1 -= s + pad
        else:
            arrow(d, x0 + s / 2, h / 2, s, way, fg)
            x0 += s + pad
    if sub:
        d.text((x0, h * 0.36), text, font=fit(d, text, x1 - x0, int(h * 0.44)), fill=fg, anchor="lm")
        d.text((x0, h * 0.74), sub, font=fit(d, sub, x1 - x0, int(h * 0.23), False), fill=fg, anchor="lm")
    else:
        d.text((x0, h / 2), text, font=fit(d, text, x1 - x0, int(h * 0.58)), fill=fg, anchor="lm")
    return img


def centred(w, h, text, bg, fg, sub=None):
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    d.text((w / 2, h * (0.42 if sub else 0.5)), text, font=fit(d, text, w * 0.9, int(h * 0.62)), fill=fg, anchor="mm")
    if sub:
        d.text((w / 2, h * 0.83), sub, font=fit(d, sub, w * 0.86, int(h * 0.17), False), fill=fg, anchor="mm")
    return img


STOPS = ["Port Północny", "Stocznia", "Bulwar", "Atrium Nova", "Rondo Zenit", "Helixa", "Nereida", "Wieża Kurogane", "Kuroyama"]


def line_map():
    w, h = 2048, 1024
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, w, 170), fill=NAVY)
    badge(d, 40, 30, 110)
    d.text((190, 85), "SCHEMAT LINII", font=font(84), fill=WHITE, anchor="lm")
    y = 640
    d.line((140, y, w - 180, y), fill=(226, 150, 20), width=26)
    d.line((560, 960, 900, y + 80, 1010, 330, 1500, 240), fill=(70, 90, 190), width=20, joint="curve")
    step = (w - 320) / (len(STOPS) - 1)
    for i, name in enumerate(STOPS):
        x = 140 + i * step
        here = name == "Rondo Zenit"
        r = 34 if here else 22
        d.ellipse((x - r, y - r, x + r, y + r), fill=WHITE, outline=INK, width=8)
        if here:
            d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(226, 150, 20))
        size = 50 if here else 42
        t = Image.new("RGBA", (620, 80), (0, 0, 0, 0))
        ImageDraw.Draw(t).text((4, 40), name, font=font(size, here), fill=INK, anchor="lm")
        t = t.rotate(38, expand=True, resample=Image.BICUBIC)
        img.paste(t, (int(x - 34), int(y - t.height + 8)), t)
    d.text((1080, 800), "Pociąg co 60 sekund. Postój 15 sekund.", font=font(48, False), fill=INK)
    d.text((1080, 890), "Linia 1 nieczynna od stacji Kamienna", font=font(40, False), fill=(70, 80, 130))
    return img


def ticket_screen():
    img = Image.new("RGB", (1024, 1024), (10, 16, 40))
    d = ImageDraw.Draw(img)
    d.text((512, 90), "WYBIERZ BILET", font=font(84), fill=WHITE, anchor="mm")
    for i, (a, b) in enumerate((("20 min", "4"), ("75 min", "6"), ("Dobowy", "19"), ("Miesięczny", "145"))):
        y = 180 + i * 190
        d.rounded_rectangle((60, y, 964, y + 160), 26, fill=YELLOW if i == 0 else (40, 58, 130))
        c = NAVY if i == 0 else WHITE
        d.text((110, y + 80), a, font=font(76), fill=c, anchor="lm")
        d.text((914, y + 80), b + " kr", font=font(76), fill=c, anchor="rm")
    return img


def notice(title, lines, bg=PAPER):
    img = Image.new("RGB", (1024, 1024), bg)
    d = ImageDraw.Draw(img)
    d.text((512, 130), title, font=fit(d, title, 900, 150), fill=INK, anchor="mm")
    d.line((80, 230, 944, 230), fill=INK, width=8)
    for i, t in enumerate(lines):
        d.text((512, 330 + i * 120), t, font=fit(d, t, 900, 78, False), fill=INK, anchor="mm")
    return img


WARM = [(20, 26, 70), (74, 52, 150), (226, 150, 30), (255, 206, 80), (90, 62, 170), (28, 40, 104)]
COOL = [(16, 26, 66), (38, 70, 180), (88, 120, 235), (236, 226, 190), (70, 92, 214), (84, 60, 172)]
CA = [(0.2, 0.45, 420, 1), (0.72, 0.62, 520, -0.9), (1.0, 0.1, 360, 0.7)]
CB = [(0.0, 0.8, 460, 1), (0.5, 0.3, 480, 0.9), (0.95, 0.7, 420, -1)]

ITEMS = {
    "mtr_wall_warm": (1024, 512, "Podświetlany panel ściany peronu 1, barwy bursztyn i fiolet.", lambda: wall(WARM, CA)),
    "mtr_wall_warm_name": (1024, 512, "Panel ściany peronu 1 z nazwą stacji.", lambda: wall(WARM, CB, "RONDO ZENIT")),
    "mtr_wall_cool": (1024, 512, "Podświetlany panel ściany peronu 2, barwy błękit i fiolet.", lambda: wall(COOL, CB)),
    "mtr_wall_cool_name": (1024, 512, "Panel ściany peronu 2 z nazwą stacji.", lambda: wall(COOL, CA, "RONDO ZENIT")),
    "mtr_sign_name": (1024, 256, "Tablica z nazwą stacji.", lambda: sign(2048, 512, "Rondo Zenit", icon="M")),
    "mtr_sign_exit": (1024, 256, "Kierunek wyjścia.", lambda: sign(2048, 512, "Wyjście", "ul. Wieżowa, plac Kurogane", way="up")),
    "mtr_sign_platforms": (1024, 256, "Kierunek na perony.", lambda: sign(2048, 512, "Perony 1 i 2", "Pociągi co 60 sekund", icon="M", way="up")),
    "mtr_sign_track1": (1024, 256, "Peron 1.", lambda: sign(2048, 512, "Peron 1", "kierunek Kuroyama", icon="1")),
    "mtr_sign_track2": (1024, 256, "Peron 2.", lambda: sign(2048, 512, "Peron 2", "kierunek Port Północny", icon="2")),
    "mtr_sign_tickets": (1024, 256, "Bilety.", lambda: centred(2048, 512, "BILETY", YELLOW, NAVY)),
    "mtr_sign_service": (1024, 256, "Punkt obsługi pasażera.", lambda: centred(2048, 512, "PUNKT OBSŁUGI", NAVY, WHITE)),
    "mtr_sign_zapiekanki": (1024, 256, "Szyld baru z zapiekankami.", lambda: centred(2048, 512, "ZAPIEKANKI", (40, 26, 14), YELLOW, "od 1998 · sos czosnkowy gratis")),
    "mtr_sign_kwiaty": (1024, 256, "Szyld kwiaciarni.", lambda: centred(2048, 512, "KWIATY", (24, 56, 34), WHITE, "czynne do ostatniego pociągu")),
    "mtr_sign_control": (1024, 256, "Dyspozytura.", lambda: sign(2048, 512, "Dyspozytura", "wstęp tylko dla personelu", icon="D")),
    "mtr_sign_power": (1024, 256, "Rozdzielnia.", lambda: sign(2048, 512, "Rozdzielnia 750 V", "nie dotykać urządzeń", icon="R")),
    "mtr_sign_tunnel": (1024, 256, "Zakaz wstępu do tunelu.", lambda: centred(2048, 512, "WSTĘP DO TUNELU WZBRONIONY", YELLOW, INK)),
    "mtr_map": (1024, 512, "Schemat linii metra z miejscami z gry.", line_map),
    "screen_mtr_front": (512, 256, "Wyświetlacz nad szybą maszynisty.", lambda: centred(1024, 512, "LINIA 2", INK, YELLOW)),
    "mtr_ticket_screen": (512, 512, "Ekran biletomatu.", ticket_screen),
    "mtr_menu": (512, 512, "Menu baru z zapiekankami.", lambda: notice("MENU", ["Klasyczna ........ 9", "Z pieczarkami .... 11", "Kurogane XXL .... 19", "Bajt poleca: podwójny ser", "Kartą od 10 kr"])),
    "mtr_ee_cat": (512, 512, "Easter egg: ogłoszenie o kocie i szafka 19.", lambda: notice("ZAGINĄŁ KOT", ["wabi się Pikuś", "ostatnio widziany", "przy szafce nr 19", "nie otwierać szafki", "kot wróci sam"])),
    "mtr_ee_ksero": (512, 512, "Easter egg: ksero w przejściu podziemnym.", lambda: notice("KSERO", ["2. schody w lewo", "potem w dół", "potem zapytać", "pana Henryka", "(nie ma go)"], (250, 220, 110))),
}

if __name__ == "__main__":
    RAW.mkdir(exist_ok=True)
    path = HERE / "mtr-prompts.json"
    spec = json.loads(path.read_text(encoding="utf8"))
    rows = {t["id"]: t for t in spec["textures"]}
    for tid, (w, h, desc, make) in ITEMS.items():
        make().save(RAW / f"{tid}.png")
        rows[tid] = {"id": tid, "category": "screens" if tid.startswith("screen_") else "posters", "width": w, "height": h, "description": desc,
                     "subject": desc, "prompt": "Proceduralnie: tools/textures/mtrProcedural.py"}
    for t in rows.values():
        if t["id"].startswith("mtr_ad_") and (RAW / f"{t['id']}.png").is_file():
            with Image.open(RAW / f"{t['id']}.png") as src:
                t["width"], t["height"] = (round(512 * src.width / src.height / 4) * 4, 512) if src.width > src.height else (512, 768)
    spec["textures"] = list(rows.values())
    path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
