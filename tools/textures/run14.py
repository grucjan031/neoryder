"""Własne deterministyczne tablice więzienia Panoptykon, Pillow."""
from pathlib import Path
from math import exp
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / 'public/assets/textures/decals'
NAVY, WHITE, GOLD, STEEL = '#172234', '#fff1d6', '#d2ad64', '#7890ab'

def font(size, bold=False):
    for name in (['bahnschrift.ttf','DejaVuSans-Bold.ttf'] if bold else ['consola.ttf','DejaVuSans.ttf']):
        try:
            return ImageFont.truetype(name,size)
        except OSError:
            pass
    raise RuntimeError('Brak fontu.')

def text(d,x,y,value,size=26,color=WHITE,bold=False):
    d.text((x,y),value,font=font(size,bold),fill=color)

def tile(title,subtitle,lines=(),index='14',accent=GOLD):
    im=Image.new('RGB',(1024,512),NAVY);d=ImageDraw.Draw(im)
    d.rectangle((5,5,1018,506),outline=STEEL,width=3)
    d.rectangle((0,0,13,512),fill=accent)
    text(d,38,25,'KUROGANE  /  DYREKCJA KONTROLI SPOŁECZNEJ',23,accent)
    d.line((38,68,985,68),fill=STEEL,width=2)
    text(d,38,96,title,51,WHITE,True)
    text(d,40,164,subtitle,26,accent)
    for i,line in enumerate(lines):text(d,40,242+i*44,line,28)
    for i in range(50):
        if i%7 not in (0,3):d.rectangle((40+i*7,457,43+i*7,482),fill=STEEL)
    text(d,760,450,'PR / '+index,25,accent)
    return im

def cell_surfaces():
    # The wall carries the broad, static bounce from its ceiling diffuser at every LOD.
    w, h = 768, 512
    wall = Image.new('RGB', (w, h))
    px = wall.load()
    for y in range(h):
        for x in range(w):
            u, v = (x - w / 2) / w, y / h
            falloff = exp(-1.6*v - 2.4*u*u) + .18*exp(-20*(v-.9)**2-8*u*u)
            grain = ((x*37 + y*17 + x*y*7) % 13 - 6) * .55
            px[x,y] = tuple(int(base + gain*falloff + grain) for base,gain in ((48,140),(63,147),(84,149)))
    d = ImageDraw.Draw(wall)
    for x in (11, 138, 620, 755):
        d.line((x,0,x,h), fill='#566777', width=2)
        for y in (22,246,474): d.ellipse((x+4,y,x+8,y+4), fill='#465564')
    for y in (322,331,477): d.line((0,y,w,y), fill='#5c7184', width=3)
    d.rounded_rectangle((479,58,599,110),radius=6,fill='#778a9a')
    for y in range(65,102,7): d.line((488,y,590,y),fill='#394f64',width=3)
    for i in range(14):
        y = 110 + i*12
        d.line((141,y,163 if i%5==0 else 153,y), fill='#475b6d',width=2)
    wall.save(OUT/'pr_cell_return.webp',quality=90,method=6)
    text(d,174,122,'C / 14',38,'#5a7184',True)
    text(d,175,169,'P A N O P T Y K O N',11,'#5a7184')
    wall.save(OUT/'pr_cell_lining.webp',quality=90,method=6)

    floor = Image.new('RGB',(512,512))
    px = floor.load()
    for y in range(512):
        for x in range(512):
            u,v = (x-256)/360,(y-256)/290
            bounce = 48*exp(-1.6*(u*u+v*v)) + ((x*13+y*23+x*y)%17-8)*.48
            px[x,y] = tuple(int(c+bounce) for c in (67,79,91))
    d = ImageDraw.Draw(floor)
    for n in (16,256,496):
        d.line((n,0,n,512),fill='#53616d',width=2)
        d.line((0,n,512,n),fill='#53616d',width=2)
    d.rounded_rectangle((36,38,92,80),radius=4,fill='#43505c')
    for n in range(42,90,6):d.line((n,44,n,74),fill='#243444',width=2)
    floor.save(OUT/'pr_cell_floor.webp',quality=89,method=6)

    glass = Image.new('RGBA',(768,512))
    d = ImageDraw.Draw(glass)
    d.polygon([(0,0),(163,0),(52,63),(0,72)],fill=(216,233,251,43))
    d.polygon([(183,0),(201,0),(72,62)],fill=(231,240,255,42))
    for x in (6,12,755): d.line((x,4,x,506), fill=(199,218,237,80),width=2)
    for x in (36,708):
        for y in (34,476):
            d.line((x-8,y,x+8,y),fill=(229,236,242,160),width=2)
            d.line((x,y-8,x,y+8),fill=(229,236,242,160),width=2)
    text(d,29,443,'VSG  /  160',12,(229,236,242,160))
    glass.save(OUT/'pr_laminate.webp',lossless=True)

    net = Image.new('RGBA',(256,512))
    d = ImageDraw.Draw(net)
    for i in range(-512,768,24):
        d.line((i,0,i+512,512),fill=(49,56,64,245),width=3)
        d.line((i,0,i-512,512),fill=(60,66,73,230),width=3)
    net.save(OUT/'pr_catch_mesh.webp',lossless=True)

    lane = Image.new('RGBA',(256,512))
    d = ImageDraw.Draw(lane)
    d.line((20,0,20,512),fill=(205,182,133,200),width=8)
    d.line((30,0,30,512),fill=(199,179,134,170),width=2)
    for y in (46,72):
        d.line([(46,y+12),(68,y),(90,y+12)],fill=(214,199,160,220),width=5)
    text(d,44,124,'C-14',25,(235,210,157,225),True)
    text(d,45,158,'MESS',15,(220,215,196,230))
    lane.save(OUT/'pr_floor_lane.webp',lossless=True)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    cell_surfaces()
    entries={
      'identity':('P A N O P T Y K O N','ZAKŁAD PENITENCJARNY  /  BLOK C-14',['TWÓJ CZAS NALEŻY DO FIRMY.','36 CEL  /  3 POZIOMY  /  0 MARTWYCH PÓL','SESJA NOCNA  •  NADZÓR CIĄGŁY']),
      'rules':('REGULAMIN BLOKU','PODPIS NIE JEST WYMAGANY.',['01  Nie zasłaniaj twarzy przy szybie.','02  Cisza oznacza zgodę.','03  Ruch rejestrowany przez całą dobę.','04  Skargi: terminal nieczynny.']),
      'exit':('ZWOLNIENIA  ↑','ŚLUZA PÓŁNOCNA  /  TYLKO PERSONEL',[]),
      'status':('ODCZYT AKTYWNY','RYGIEL: ZAMKNIĘTY',['PULS  67  /  TLEN  98%','RACJA: 06:00  /  REJESTR: CIĄGŁY']),
      'alarm':('BRAK ODCZYTU','FUNKCJI ŻYCIOWYCH',['CELA 19  /  OSTATNI SYGNAŁ 02:14','INTERWENCJA: OCZEKUJE','NIE OTWIERAĆ BEZ AUTORYZACJI']),
      'control':('CENTRALA NADZORU','PANOPTYKON  /  WĘZEŁ 00',['MONITORING 36/36  •  DRONY 03','PERSONEL NOCNY: BRAK POTWIERDZENIA']),
      'academy':('ODPOWIEDŹ POZA KLUCZEM','AKADEMIA KUROGANE  /  PIĘTRO 64',['TRANSFER UCZNIA 01-B  →  CELA 14','Stypendium zamieniono na pobyt.','„Wymień trzy rzeczy, które zawdzięczasz firmie.”']),
      'nereida':('N E R E I D A','OCEANARIUM  /  WYJAZD RESOCJALIZACYJNY',['OBSERWUJ. ODDYCHAJ. POZOSTAW SZYBĘ.','WYCIECZKA: ODWOŁANA','Bilety ważne do końca kary.']),
      '19':('19  /  NIE W RAPORCIE','SZAFKA 19 → OKAZ 19 → CELA 19',['Ktoś poprawił numer. Człowieka już nie.']),
    }
    for name,entry in entries.items():tile(*entry).save(OUT/('pr_'+name+'.webp'),quality=95,method=6)
    # Archival student record, a cancelled excursion poster, and a medical monitor
    # each have a distinct silhouette when seen a few metres down the gallery.
    im=Image.new('RGB',(900,480),'#d0c6b3'); d=ImageDraw.Draw(im)
    d.rectangle((15,15,885,465),outline='#424951',width=3)
    d.rectangle((15,15,885,89),fill='#303b49')
    text(d,38,26,'AKADEMIA  KUROGANE',40,WHITE,True)
    text(d,660,43,'ARCHIWUM  /  64',20,GOLD)
    d.rectangle((40,116,194,336),fill='#a59e8e')
    d.ellipse((91,150,146,224),fill='#4e5053')
    d.polygon([(49,318),(72,259),(100,242),(130,242),(167,264),(190,318)],fill='#4e5053')
    for y in range(135,326,23):d.line((44,y,64,y),fill='#6b6c66',width=2)
    text(d,43,348,'UCZEŃ 01-B',23,'#41474c',True)
    text(d,222,115,'ODPOWIEDŹ POZA KLUCZEM',39,'#253340',True)
    text(d,225,182,'TRANSFER   01-B  →  CELA 14',27,'#655235')
    text(d,225,242,'Stypendium zamieniono na pobyt.',24,'#333c44')
    text(d,225,296,'„Wymień trzy rzeczy, które',24,'#333c44')
    text(d,225,331,'zawdzięczasz firmie.”',24,'#333c44')
    d.line((40,402,854,402),fill='#585b5c',width=2)
    text(d,42,416,'ZATWIERDZONO  /  KUROGANE  •  NADZÓR NOCNY',18,'#494c4d')
    im.save(OUT/'pr_academy.webp',quality=94,method=6)

    im=Image.new('RGB',(720,512),'#192a42'); d=ImageDraw.Draw(im)
    for y in range(75,380):
        g=round(33*(1-(y-75)/305))
        d.line((18,y,702,y),fill=(34+g,47+g,70+g))
    for x,y,r in [(570,181,125),(608,223,88),(410,262,53)]:
        d.arc((x-r,y-r,x+r,y+r),185,355,fill='#a2aacc',width=5)
        d.line((x-r,y+2,x+r,y+2),fill='#8091b3',width=3)
        for t in range(-2,3):
            start=x+t*r/3
            points=[(start,y+4),(start-9,y+32),(start+6,y+58),(start-8,y+84)]
            d.line(points,fill='#a1adc8',width=3)
    text(d,38,18,'N E R E I D A',57,WHITE,True)
    text(d,39,113,'O C E A N A R I U M',23,WHITE)
    text(d,40,160,'WYJAZD',23,GOLD); text(d,40,191,'RESOCJALIZACYJNY',23,GOLD)
    text(d,40,324,'POZOSTAW SZYBĘ.',25,WHITE)
    d.rectangle((18,381,702,438),fill='#b69a64')
    text(d,34,385,'WYCIECZKA ODWOŁANA',34,'#222e40',True)
    text(d,30,457,'Bilety ważne do końca kary.  /  C-14',20,WHITE)
    im.save(OUT/'pr_nereida.webp',quality=94,method=6)

    alarm=Image.new('RGB',(720,400),'#211d1a'); d=ImageDraw.Draw(alarm)
    d.rectangle((8,8,711,391),outline=GOLD,width=5)
    text(d,32,28,'19   /   TELEMETRIA',32,GOLD,True)
    d.line([(30,105),(110,105),(123,88),(137,116),(151,96),(168,105),(685,105)],fill='#ffbc56',width=4)
    text(d,28,125,'BRAK ODCZYTU',67,'#ffcb71',True)
    text(d,32,219,'FUNKCJI ŻYCIOWYCH',40,WHITE,True)
    text(d,32,318,'OSTATNI SYGNAŁ   02:14',27,GOLD)
    alarm.save(OUT/'pr_alarm.webp',quality=95,method=6)
    signs=OUT.parent/'signs'
    signs.mkdir(parents=True,exist_ok=True)
    alarm.save(signs/'pr_alarm.webp',quality=95,method=6)
    for i in range(1,37):
        im=Image.new('RGB',(768,192),NAVY);d=ImageDraw.Draw(im)
        d.rectangle((4,4,763,187),outline=STEEL,width=3)
        text(d,28,8,f'{i:02}  /  C-{(i-1)//12}',94,GOLD,True)
        text(d,34,132,'PODMIOT EWIDENCJI  /  DOZÓR STAŁY',27)
        im.save(OUT/f'pr_cell_{i:02}.webp',quality=95,method=6)
    atlas=Image.new('RGB',(1024,4096),NAVY)
    for i in range(3):atlas.paste(tile(f'POZIOM {i:02}',f'BLOK C-{i}  /  CELE {i*12+1:02}–{i*12+12:02}',['SCHODY  ↓  ↑','ZAWSZE W POLU WIDZENIA.']),(0,i*512))
    atlas.save(OUT/'pr_levels.webp',quality=95,method=6)

if __name__=='__main__':main()
