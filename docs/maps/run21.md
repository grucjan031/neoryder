# run21 — Blok przy Kwiatowej, 7. piętro

Korytarz piętra w bloku mieszkalnym i cztery dostępne mieszkania po nalocie. Drzwi 71–74 są wyrwane z zawiasami i leżą na podłodze; zamknięte 75–78 sugerują dalszych lokatorów w niegrywalnych pionach. Generator: `tools/arenas/run/run21.mjs`, bryła i wyposażenie `_run21Block.mjs`, modele `_run21Models.mjs` (`blk_*`). Motyw i pogoda `block`.

## Generowanie

```sh
node tools/arenas/run/_run21Models.mjs
node tools/arenas/run/run21.mjs
```

Pierwszy skrypt zapisuje GLB do `public/assets/models/city/` i obwiednie do `src/data/render/mapModelBounds.json`; drugi regeneruje `src/data/rooms/run21.json`. Bez nowych tekstur: istniejące `blk_*`, `dc_*`, `res_*`, `met_*` i materiały jednobarwne. Tint ściany korytarza to szarozielony `#68766f`, ciemnego pasa lamperii `blk_city` — `#303e3c`, płytek 71 — `#344250`.

## Układ i wyposażenie

Korytarz: x −16…16, z −1,5…1,5; wejście z klatki na zachodzie, ewakuacja na wschodzie. Lastryko, ciemna lamperia z metalową listwą i cokołem. Pod stropem korytka kablowe, dwie rury z obejmami, czujniki dymu i bryłowe oprawy. Liczniki, tablica ogłoszeń z istniejącym decalem, domofony, gaśnica w bursztynowej szafce, kaloryfer, graffiti oraz ślady trafień. Przy ścianach rower, doniczka, zakupy i worki; przed drzwiami wycieraczki i buty, na podłodze kartki, łuski i grafitowe plamy. Stałe wyposażenie pozostawia co najmniej 1,6 m przejścia, wejścia 71–74 nadal mają 2 m.

Każde mieszkanie zajmuje 8 × 7 m. Ścianka między salonem i tylnymi pomieszczeniami oraz podział sypialnia/łazienka mają osobne parametry. Wszystkie pokoje zachowują wejścia, dostępne kryjówki i połączenie z korytarzem.

| Lokal                  | Obrys x / z        | Ścianka salonu z | Podział sypialnia/łazienka x | Wnętrze i łazienka                                                                                                                                                                       |
| ---------------------- | ------------------ | ---------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 71, technik/gracz      | −12…−4 / −8,5…−1,5 | −5,2             | −8                           | Ciemna guma, akustyka, dwa monitory, fotel, żaluzje, sprzęt i kartki; ciemne płytki, pełna kabina z brodzikiem, szkłem, baterią i słuchawką zamocowaną do panelu. Pralka bliżej wejścia. |
| 72, starsze małżeństwo | 4…12 / −8,5…−1,5   | −5,7             | 8,15                         | Parkiet, tapeta retro, meblościanka, kanapa, dywan, herbata, obrazy, zasłony i akwarium; kremowe płytki retro, wanna na nóżkach i pralka przy bocznej ścianie.                           |
| 73, rodzina            | −12…−4 / 1,5…8,5   | 5,4              | −7,5                         | Szerszy pokój dziecka z łóżkiem piętrowym, zabawkami, lampką i robotem, salon z dywanem, TV i zasłonami; zielonkawe płytki, wanna z dwiema zabawkami kąpielowymi.                        |
| 74, pracownik Kurogane | 4…12 / 1,5…8,5     | 5,8              | 8,7                          | Białe moduły, lastryko, kapsuła, rolety i ścienny TV; węższa biała łazienka z kabiną smart, szklanym frontem i panelem przy baterii.                                                     |

Każdy lokal ma dodatkowo jadalnię z krzesłem i kubkami, półki z książkami, regał, wieszak z kurtkami, buty, kosz, ubrania, garnek, obraz, ręcznik, lampę sufitową i stojącą/stołową. Nalot widać w przewróconych krzesłach, rozbitych naczyniach, rozsypanych papierach i łuskach. Łącznie 44–50 instancji dekoracji na mieszkanie.

Duże meble mają kolizję przez `put()` i obróconą obwiednię. Wyrwane skrzydła, przewrócone krzesła, robot, wycieraczki, dywany, buty, śmieci, zakupy, papiery, ubrania, łuski i plamy są dekoracją bez kolidera. Montowane na ścianach i suficie detale również nie tworzą niewidzialnych przeszkód.

## Światło

- Korytarz: pięć opraw co 7 m zamiast siedmiu silnych lamp. Cztery czynne: intensywność 3,1, jedna migocząca 2,5 (`buzz`, siła 0,4); oprawa na x = 0 jest martwa. Zasięg 4,5 m, ciepła biel, źródła poniżej stropu (y = 2,38). Ciemny strop i przerwy między lampami budują kontrast.
- Podesty: ciepła biel 2,8 / zasięg 4,3. Błękitna siódemka na klatce (światło 0,8 / 2,5) oraz zielone znaki ewakuacji; przy wyjściu poświata 0,65 / 2.
- Salony: model lampy wiszącej, ciepłe wypełnienie 2,2 / 4, źródło na y = 2,22. Sypialnie 1,35 / 3,4 i łazienki 1,6 / 3,2. Lampy stojące i stołowe dają lokalne ciepłe plamy o sile 0,55–0,85.
- Akcenty praktyczne: monitor 71 błękit 0,95 / 2,2; akwarium 72 błękit 0,55 / 1,7; robot-lampka 73 zieleń 0,55 / 1,8; panel 74 fiolet 0,7 / 1,9. Przy oknach słaby błękit miasta 0,65 / 2,7. Główne lampy nie zalewają już lokali jednolitym kolorem.
- Brak czerwieni, cyanu i magenty w dodanym wystroju i oświetleniu. Plamy są grafitowe, gaśnica bursztynowa.

## Nowe modele (40)

Wszystkie meble mają przód w +Z. Modele tworzy `_run21Models.mjs` na istniejącym `_run16ModelKit.mjs`.

- Łazienki: `blk_shower_dark`, `blk_shower_smart`, `blk_bath_retro`, `blk_bath_family`, `blk_towel_rail`.
- Oświetlenie i okna: `blk_pendant`, `blk_floor_lamp`, `blk_table_lamp`, `blk_led_dead`, `blk_curtains`, `blk_blind`.
- Meble i ściany: `blk_bookshelf`, `blk_wall_shelf`, `blk_dining_table`, `blk_dining_chair`, `blk_tv`, `blk_tv_wall`, `blk_coat_rack`, `blk_frame`.
- Codzienność i ślady nalotu: `blk_shoes`, `blk_laundry`, `blk_wastebasket`, `blk_mug`, `blk_pot`, `blk_papers`, `blk_shards`, `blk_mat`, `blk_bags`, `blk_groceries`, `blk_casings`, `blk_stain`.
- Korytarz: `blk_meter`, `blk_doorbell`, `blk_fire_cabinet`, `blk_radiator`, `blk_noticeboard`, `blk_closed_door`, `blk_cable_tray`, `blk_detector`, `blk_bicycle`.

## Lokatorzy

Pole `state` w `civilians[]` (zob. `docs/api.md`, `docs/systems/civilians.md`): `dead` — ciało od pierwszej klatki; `cowering` — skulony lokator, który wstaje i ucieka po `residentCalmS` spokoju. Bez zmian logiki: sześć ofiar i pięcioro skulonych. W 71 są tylko martwi, w 73 tylko żywi, przerażeni. Pozycje części mieszkańców odsunięto od nowych mebli i przesuniętych ścianek.

## Niespodzianki

- Krasnal z pustostanu przy doniczce u starszego małżeństwa.
- Akwarium z jedną rybką i tabliczką „1”.
- Konsola z pudełkiem gry NEORYDER u gracza.
- Rysunek dziecka na lodówce w 73: gość w hełmie z ostrzem plazmowym.
- Kalendarz z zakreślonym dniem w 72.

## Podgląd i ocena

`?scene=room-test&room=run21&debug=1`; `node tools/screens/run21Shots.mjs [katalog] [filtr]`. Nowe kadry 21–24 (filtr np. `noir` lub `kabina`) zapisano w `SHOTS`:

| Kadr                                            | Komenda                |
| ----------------------------------------------- | ---------------------- |
| Rytm lamp, lamperia i zamieszkany korytarz      | `tp -12.8 0 -90 -4`    |
| Kabina i ciemna łazienka 71                     | `tp -6.4 -6.3 -35 -12` |
| Kącik herbaciany, kanapa i głębia mieszkania 72 | `tp 8 -2.4 -35 -10`    |
| Rodzinny salon 73 z detalami po nalocie         | `tp -8.3 2.4 -155 -10` |

Smart-mieszkanie: istniejące kadry 16–18. Do oceny ręcznej: czytelność ciemniejszych powierzchni, kontrast ciepłych lamp i lokalnych akcentów, różnice łazienek, brak przeciskania się przez niewidzialne kolidery. Ocena celu ≥ 7,5/10 wymaga zrzutów lokalnych; sandbox nie weryfikuje renderu Chromium.

## Przebudowa, grudzień 2026

`_run21Life.mjs`: listwy w kolorze lokatora, mural `run21_mural_courtyard` na klatce i przy wyjściu oraz mechanizmy `moved-stove`,
`corridor-heating`, `floor-fuses`, `smart-floor` i `fridge`. Generator używa `openingPad: 0`, więc drzwi wypełniają otwór.
Ocena własna: 8,6/10.

Druga dogrywka (23 grudnia 2026): Pełne tekstury lamperii i tapet oraz cztery murale z lampkami na gołych końcach
korytarza i klatek.
