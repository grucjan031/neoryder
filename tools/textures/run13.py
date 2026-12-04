"""Własne deterministyczne tablice oceanarium; Pillow, bez zasobów zewnętrznych."""
from pathlib import Path
from math import sin, cos, tau
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / 'public/assets/textures/decals'
NAVY, WHITE, GOLD, STEEL = '#10233c', '#fff1d6', '#d2ad64', '#658cac'


def font(size, bold=False):
    for name in (['bahnschrift.ttf', 'DejaVuSans-Bold.ttf'] if bold else ['consola.ttf', 'DejaVuSans.ttf']):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    raise RuntimeError('Brak fontu do tablic oceanarium.')


def text(d, x, y, value, size=27, color=WHITE, bold=False):
    d.text((x, y), value, fill=color, font=font(size, bold))


def silhouette(d, species, x, y, s, color):
    def poly(points, fill=color):
        d.polygon([(x + a * s, y + b * s) for a, b in points], fill=fill)
    if species == 2:
        d.arc((x-s*.7, y-s*.55, x+s*.7, y+s*.55), 180, 360, fill=color, width=8)
        d.line((x-s*.7, y, x+s*.7, y), fill=color, width=5)
        for i in range(-3, 4):
            pts=[(x+i*s*.18+sin(j*.8+i)*s*.08, y+j*s*.08) for j in range(10)]
            d.line(pts, fill=color, width=3)
    elif species == 1:
        poly([(1, 0), (.1, -.9), (-.55, -.2), (-.7, 0), (-.55, .2), (.1, .9)])
        d.line((x-s*.5,y,x-s*1.15,y+s*.12),fill=color,width=3)
    else:
        poly([(1,0),(.7,-.23),(.1,-.28),(-.2,-.65),(-.28,-.22),(-.7,-.12),(-1,-.43),(-.95,0),(-1,.43),(-.7,.12),(-.1,.3),(.55,.22)])
        d.ellipse((x+s*.65,y-s*.08,x+s*.73,y),fill=NAVY)


def tile(index, title, latin, lines, accent=GOLD):
    im = Image.new('RGB', (1024, 384), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle((3,3,1020,380), outline=STEEL, width=3)
    d.rectangle((0,0,14,384), fill=accent)
    text(d, 40, 20, f'NEREIDA   /   ŻYWE ARCHIWUM OCEANU   /   {index+1:02}', 22, accent)
    d.line((40,60,980,60),fill=STEEL,width=2)
    text(d, 40, 83, title, 44, WHITE, True)
    text(d, 42, 145, latin, 23, accent)
    for j,line in enumerate(lines):
        text(d, 42, 205+j*36, line, 24)
    d.ellipse((754,100,982,328),outline=STEEL,width=2)
    silhouette(d,index if index<3 else 0,868,214,78,accent)
    text(d, 42, 344, 'OBSERWUJ. ODDYCHAJ. POZOSTAW SZYBĘ W SPOKOJU.', 20, accent)
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    entries = [
        ('STRAŻNIK GŁĘBIN', 'Carcharhinus / zbiornik pelagiczny', ['Nie zwalnia. Nie zamyka oczu.', 'Życie starsze od naszych miast.', 'Zachowaj ciszę przy szybie.']),
        ('LOT POD WODĄ', 'Mobula / płaszczki oceaniczne', ['Skrzydła bez nieba.', 'Płetwy pracują jak jedna fala.', 'Spójrz także nad głowę.']),
        ('ŚWIATŁO BEZ SŁOŃCA', 'Aurelia / galeria meduz', ['Puls. Dryf. Kolejny oddech.', 'Bursztyn i fiolet w półmroku.', 'Nie używaj lampy błyskowej.']),
        ('JEDNO CIAŁO, STO SERC', 'Migracja / ławice srebrzyste', ['Wspólny zwrot. Osobny puls.', 'Ocean nie zna linii prostych.', 'Podążaj tunelem do śluzy.']),
        ('PAMIĘĆ W PANCERZU', 'Chelonia / żółwie morskie', ['Powoli nie znaczy bez celu.', 'Na wolności wracają do domu.', 'Czy pamiętają własne wybrzeże?']),
        ('OGRODY ZANURZONE', 'Rafa / strefa ochronna', ['Skały, korale i lasy wodorostów.', 'Tutaj zaczyna się łańcuch życia.', 'Noc to także pora karmienia.']),
        ('N E R E I D A', 'OCEANARIUM / nocna sesja obserwacyjna', ['KASA  /  WEJŚCIE  /  INFORMACJA', 'Twój bilet wspiera żywy ocean.', 'Mecenat: Kurogane / od 2064.']),
        ('DO ZOBACZENIA NA LĄDZIE', 'Śluza północna / sklep oceanarium', ['WYJŚCIE  ↑   TUNEL MIGRACJI', 'Pamiątki, atlasy, adopcje.', 'Zabierz wspomnienia. Zostaw wodę.']),
    ]
    atlas=Image.new('RGB',(1024,384*8))
    for i,entry in enumerate(entries):
        atlas.paste(tile(i,*entry),(0,i*384))
    atlas.save(OUT/'oc_species.webp',quality=95,method=6)
    secrets = [
        ('WYCIECZKA ODWOŁANA', 'Akademia Kurogane / piętro 64 / klasa 01-B', ['Powód: odpowiedzi poza kluczem.', 'Bilety ważne do końca roku.', 'Nauczyciel nie odbiera telefonu.']),
        ('DARCZYŃCA DOSKONAŁY', 'Kurogane Arms / program opieki', ['Każdy okaz ma swój numer.', 'Każdy ruch ma swój zapis.', 'Wolność? Brak pozycji w cenniku.']),
        ('OSOBNIK 19: BRAK SYGNAŁU', 'Dziennik nocny / serwis zbiorników', ['Znacznik znaleziono na dnie.', 'Rekin wciąż pływa przy szybie.', 'Nie wpisuj tego do raportu.']),
    ]
    atlas=Image.new('RGB',(1024,384*8),NAVY)
    for i,entry in enumerate(secrets):
        atlas.paste(tile(i,*entry,accent='#8a79ba'),(0,i*384))
    atlas.save(OUT/'oc_secrets.webp',quality=95,method=6)
    hologram = Image.new('RGB', (1024, 512), '#000000')
    d = ImageDraw.Draw(hologram)
    d.rounded_rectangle((12, 12, 1012, 500), radius=30, outline=GOLD, width=5)
    text(d, 40, 35, 'NEREIDA / TELEMETRIA ŻYCIA', 36, WHITE, True)
    d.line((40, 100, 984, 100), fill=STEEL, width=2)
    silhouette(d, 1, 770, 290, 145, GOLD)
    text(d, 40, 155, 'GŁĘBOKOŚĆ: 18 M', 34, GOLD)
    text(d, 40, 225, 'TLEN: 98,4%', 34)
    text(d, 40, 295, 'SESJA NOCNA / 13', 30)
    text(d, 40, 425, 'OBSERWACJA TRWA. OCEAN NIE ZASYPIA.', 26, GOLD)
    holo_out = OUT.parent / 'holo'
    holo_out.mkdir(parents=True, exist_ok=True)
    hologram.save(holo_out/'oc_telemetry.webp',quality=95,method=6)
    # Mosiężna intarsja widoczna między bramkami, przezroczysta poza rysunkiem.
    floor = Image.new('RGBA', (1024, 1024))
    f = ImageDraw.Draw(floor)
    for r, width in [(474, 4), (456, 2), (416, 5), (405, 2)]:
        f.ellipse((512-r,512-r,512+r,512+r), outline=GOLD, width=width)
    for i in range(96):
        a = i*tau/96
        inner = 426 if i%4 == 0 else 441
        f.line((512+inner*cos(a),512+inner*sin(a),512+454*cos(a),512+454*sin(a)),fill=GOLD,width=4 if i%4==0 else 2)
    for j in range(5):
        pts=[(290+i*4,445+j*13+sin(i*.1+j*.35)*16) for i in range(112)]
        f.line(pts, fill=STEEL, width=3)
    f.polygon([(318,410),(364,366),(415,341),(477,332),(587,348),(647,373),(665,362),(691,330),(691,375),(716,411),(664,393),(638,392),(558,396),(501,410),(459,449),(464,413),(380,426),(333,424)],fill=GOLD)
    f.ellipse((383,387,390,394),fill=NAVY)
    for y,phrase,size,col in [(525,'N E R E I D A',74,WHITE),(640,'GALERIA PELAGICZNA',28,GOLD),(735,'13   /   2064',24,GOLD)]:
        f.text((512,y),phrase,fill=col,font=font(size,True),anchor='mm')
    floor.save(OUT/'oc_gallery.webp',quality=96,method=6)
    print('oc_species.webp, oc_secrets.webp, oc_gallery.webp, holo/oc_telemetry.webp')


if __name__ == '__main__':
    main()
