"""Neony misji fabularnych: python tools/textures/misje.py (z katalogu repo)."""
import sys

from run31 import AMBER, BLUE, GREEN, HERE, OUT, VIOLET, WHITE, i_bolt, i_tool, register, sign


def i_flame(d, x, y, c):
    d.polygon([(x, y-124), (x+44, y-52), (x+62, y-84), (x+86, y+24), (x+52, y+98), (x-52, y+98), (x-86, y+24), (x-46, y-34)], fill=c)
    d.polygon([(x+4, y-12), (x+38, y+44), (x+20, y+98), (x-24, y+98), (x-38, y+40)], fill="#0a0c14")


def i_ladle(d, x, y, c):
    d.arc((x-84, y-126, x+84, y+42), 180, 360, fill=c, width=16)
    d.polygon([(x-96, y-40), (x+96, y-40), (x+62, y+108), (x-62, y+108)], fill=c)
    d.rectangle((x-70, y-14, x+70, y+4), fill="#0a0c14")


def i_shield(d, x, y, c):
    d.polygon([(x-90, y-104), (x, y-124), (x+90, y-104), (x+76, y+44), (x, y+118), (x-76, y+44)], outline=c, width=16)
    d.polygon([(x-34, y-50), (x+34, y-50), (x+28, y+22), (x, y+52), (x-28, y+22)], fill=c)


def i_flask(d, x, y, c):
    for s in (-1, 1):
        d.rectangle((x-104, y+(8 if s > 0 else -92), x+104, y+(92 if s > 0 else -8)), outline=c, width=14)
    d.ellipse((x-34, y-34, x+34, y+34), fill=c)


def i_mast(d, x, y, c):
    d.line([(x-56, y+118), (x, y-70), (x+56, y+118)], fill=c, width=14)
    d.line([(x-40, y+60), (x+28, y+24)], fill=c, width=10)
    d.line([(x+40, y+60), (x-28, y+24)], fill=c, width=10)
    for r in (54, 96):
        d.arc((x-r, y-70-r, x+r, y-70+r), 200, 250, fill=c, width=13)
        d.arc((x-r, y-70-r, x+r, y-70+r), 290, 340, fill=c, width=13)


def i_crane(d, x, y, c):
    d.rectangle((x-110, y-110, x+110, y-78), fill=c)
    d.line([(x+20, y-78), (x+20, y+10)], fill=c, width=12)
    d.arc((x-30, y+4, x+70, y+104), 300, 180, fill=c, width=18)


def i_pad(d, x, y, c):
    d.ellipse((x-112, y-112, x+112, y+112), outline=c, width=14)
    for s in (-1, 1):
        d.rectangle((x+s*42-11, y-60, x+s*42+11, y+60), fill=c)
    d.rectangle((x-42, y-11, x+42, y+11), fill=c)


def i_rolls(d, x, y, c):
    for s in (-1, 1):
        d.ellipse((x-52, y+s*64-52, x+52, y+s*64+52), outline=c, width=16)
    d.rectangle((x-120, y-9, x+120, y+9), fill=c)


SIGNS = {
    "mis_sign_walcownia": (sign("WALCOWNIA", AMBER, i_rolls), "Neon: walcownia"),
    "mis_sign_odlewnia": (sign("ODLEWNIA", AMBER, i_ladle), "Neon: odlewnia"),
    "mis_sign_piece": (sign("PIECE", AMBER, i_flame), "Neon: piece"),
    "mis_sign_formiernia": (sign("FORMIERNIA", AMBER, i_flask), "Neon: formiernia"),
    "mis_sign_sztab": (sign("SZTAB OCHRONY", BLUE, i_shield), "Neon: sztab ochrony"),
    "mis_sign_maszynownia": (sign("MASZYNOWNIA", GREEN, i_tool), "Neon: maszynownia"),
    "mis_sign_suwnice": (sign("SUWNICE", AMBER, i_crane), "Neon: suwnice"),
    "mis_sign_ladowisko": (sign("LĄDOWISKO", BLUE, i_pad), "Neon: lądowisko"),
    "mis_sign_maszt": (sign("MASZT", WHITE, i_mast), "Neon: maszt radiowy"),
    "mis_sign_rozdzielnia": (sign("ROZDZIELNIA", VIOLET, i_bolt), "Neon: rozdzielnia"),
}


def pad():
    """Płyta lądowiska: koło, H, narożniki i starta farba."""
    import random
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
    n, rng = 1024, random.Random(5)
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d, c, white, amber = ImageDraw.Draw(img), n // 2, (240, 230, 204, 255), (240, 160, 30, 255)
    d.ellipse((c-440, c-440, c+440, c+440), fill=(28, 32, 42, 150), outline=white, width=26)
    for i in range(1, 24, 2):
        d.arc((c-398, c-398, c+398, c+398), i*15, i*15+15, fill=amber, width=12)
    for s in (-1, 1):
        d.rectangle((c+s*130-32, c-215, c+s*130+32, c+215), fill=white)
        for t in (-1, 1):
            x, y = c+s*488, c+t*488
            d.line([(x-s*110, y), (x, y), (x, y-t*110)], fill=amber, width=18)
    d.rectangle((c-130, c-32, c+130, c+32), fill=white)
    wear = Image.new("L", (n, n), 255)
    w = ImageDraw.Draw(wear)
    for _ in range(900):
        x, y, r = rng.random()*n, rng.random()*n, rng.choice((2, 3, 5, 8, 13))
        w.ellipse((x-r*2, y-r, x+r*2, y+r), fill=rng.randrange(60, 200))
    img.putalpha(ImageChops.multiply(img.getchannel("A"), wear.filter(ImageFilter.GaussianBlur(1.4))))
    return img


DECALS = {"mis_ladowisko": (pad, "Oznaczenie płyty lądowiska M05")}


def main():
    from PIL import Image
    from process import dominant
    wanted = set(sys.argv[1:])
    rows = [("signs", *row) for row in SIGNS.items()] + [("decals", *row) for row in DECALS.items()]
    for category, id_, (draw, text) in rows:
        if wanted and id_ not in wanted:
            continue
        image, file = draw(), OUT / category / f"{id_}.webp"
        image.save(file, "WEBP", quality=88, method=6, exact=True)
        with Image.open(file) as saved:
            tone = dominant(saved.convert("RGB"))
        row = {"id": id_, "category": category}
        size = {"width": image.width, "height": image.height}
        register(OUT / "manifest.json", {**row, "path": f"{category}/{id_}.webp", **size, "dominantColor": tone,
                 "description": text, "bytes": file.stat().st_size})
        register(HERE / "catalog.json", {**row, **size, "description": text, "subject": text,
                 "prompt": "Proceduralne: tools/textures/misje.py", "set": "misje"})
        print(id_, image.size, file.stat().st_size)


if __name__ == "__main__":
    main()
