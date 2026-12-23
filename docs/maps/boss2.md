# boss2 — Złomowisko Kurogane Arms

Druga mapa z puli bossów runu (`roomPools.boss` w Kurogane i Bulwarze: `boss1`, `boss2`).
Boss: **Złomiarz** (`scrapMech`), opis w `docs/systems/enemies.md`.
Test: `?scene=room-test&room=boss2&debug=1`, w konsoli `god`, `boss respawn`,
`boss pattern fan|slam|summon|swarm|malfunction`, `boss phase 2|3`.
Zrzuty do oceny: `node tools/screens/boss2Shots.mjs` → `artifacts/maps/boss2/`.

## Przebudowa z grudnia 2026: „Cmentarz Kolosa”

- Za północnym murem leży głowa pierwszego mecha Kurogane (`boss2_head`, skala 2,1), a Złomiarz stoi w jego klatce żebrowej (`boss2_ribs`, dawniej prosta bramownica). Przy północno-zachodnim narożniku z ziemi sterczy dłoń ściskająca wrak (`boss2_hand`).
- Motyw `scrapyard` ma teraz rdzawą łunę zamiast fioletowego mroku; mapa trzyma się limitu 64 świateł.
- Mechanizmy: **elektromagnes** (dźwignia przy wejściu, raz: wrak spada na środek areny, ogłusza okolicę i zostaje jako osłona) i **prąd w żebrach** (rozdzielnia na zachód od żeber, 4 s, odnowienie 28 s).
- Mur zdobią regały z częściami (`boss2_wall_parts`) i baner złomowiska; suwnica z magnesem spina arenę od zachodu do wschodu.
- Sprawdzone w grze: trzy fazy z osłoną fazową, wzorce fan, slam, swarm i malfunction, śmierć bossa i komunikat końca walki.

## Koncepcja

Stare złomowisko Kurogane Arms nocą w deszczu. Pole walki 44 × 44 m otacza ściana z bel
zgniecionych aut (2–3 warstwy, krzywo ułożone), za nią hałdy złomu i opon oraz ramię starego
dźwigu magnetycznego. Na północy stoi dok serwisowy, w którym na zerwanych łańcuchach wisiał
mech: bramownica z pasem ostrzegawczym, holo Kurogane Arms w fiolecie, generatory z zieloną
poświatą. Gracz wchodzi przez rozdartą bramę z siatki od południa.

## Układ (`tools/arenas/run/boss2.mjs` → `src/data/rooms/boss2.json`)

Generator jest deterministyczny (seed `boss2`), kolizje dużych dekoracji liczy z
`mapModelBounds.json`. Osłony: stos wraków i zatopiony wrak (NW), prasa do aut z belami
(NE), stosy opon (W), kontenery na śmieci, wózek widłowy i skrzynie (E), budka złomiarza
i stos rur (S), trzy niskie zasłony z blach w środku (chronią przed bezpośrednim trafieniem
ciężkim pociskiem, nie przed jego wybuchem).
Światło: ogniska w beczkach (ciepły bursztyn, dym), latarnie sodowe w narożnikach, chłodny
błękit zza północnej hałdy. Pogoda `rain`, motyw `neonStreet`. 6 punktów spawnu sług.

Po pierwszej ocenie (5/10: za ciemno, pusty środek, płaskie mury) doszły: gęsty drobny złom
na ziemi (opony, blachy, worki, kartony, wózki, beczki; omija spawny i oś areny), wraki aut na
koronie murów, wieża z czterech wraków przy zachodnim murze, kolorowe stosy kontenerów za
murem, dźwig wieżowy w tle (kolizja tylko masztu), cztery maszty z reflektorami roboczymi,
trzy lampy na linach nad środkiem oraz neonowe akcenty (bursztyn na prasie, fiolet na ramie
doku, zieleń przy budce). Ocena po poprawkach: 8/10.

## Tekstury (`public/assets/textures/surfaces/`)

Wygenerowane lokalnie w ComfyUI (SDXL, RealVisXL V4) skryptem `tools/textures/boss2.py`
(`gen`, potem `build`: kafelkowanie przez mieszanie z obrazem przesuniętym o pół, zbicie
nasycenia pasm zakazanych). Źródła PNG w `tools/textures/raw/boss2/` (poza repo).

| Id                  | Użycie                              |
| ------------------- | ----------------------------------- |
| `junk_ground`       | grunt: błoto, żwir, olej            |
| `junk_crushed_bale` | bele zgniecionych aut               |
| `junk_rust_plate`   | rdzawa blacha (prasa, dok, zasłony) |
| `junk_tire_wall`    | stosy opon, hałdy                   |
| `mech_armor`        | pancerz Złomiarza (`ScrapMechView`) |
