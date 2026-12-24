# run30 — Łaźnia miejska „Para”

Najstarsza łaźnia w dzielnicy i jedyne miejsce, w którym gangi nigdy nie walczyły: „w wodzie wszyscy jesteśmy goli”. Rozejm trwał, dopóki szatnia przyjmowała broń do skrytek. Kurogane przyszło w butach i broni nie oddało. Woda w niecce jest nadal ciepła, pralka kręci cudze togi, a w kotłowni ktoś dorzuca do „Bożeny”. Na zewnątrz pada śnieg.

Generator: `tools/arenas/run/run30.mjs`, układ `_run30Para.mjs`, zestaw `_placeKit.mjs`. Pogoda i motyw `steamBaths` (śnieg, panorama, hemi 3,5). Barwy: butelkowa zieleń glazury, kobaltowa mozaika, krem i mosiądz; połowa zachodnia jest zimna (biel, błękit), wschodnia ciepła (bursztyn).

## Układ (X na wschód, Z na południe), 50 × 48 m, trzy poziomy

| Miejsce                        | Rzut                         | Treść                                                                                                    |
| ------------------------------ | ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Ulica                          | x −25…25, z 18…27            | front z neonem „PARA”, latarnie, tablice z cennikiem, rowery, sklepy naprzeciw                           |
| Westybul                       | x −7…7, z 10,5…18            | recepcja z tablicą kluczy, bramki, regulamin; trzy wyjścia                                               |
| Basen z żurawiami              | x −11…11, z −10,5…10,5       | niecka z wodą do kolan (dno −1,0), fontanna z żurawiami, dwa ukośne biegi na galerię, kolebka z witrażem |
| Szatnia, golibroda             | x ∓21…∓7, z 10,5…18          | skrytki, toaletki z lustrami; fotele, słupki, parawan                                                    |
| Zimna sala, natryski           | x −21…−11, z −10,5…10,5      | dwie balie z zimną wodą, kabiny natrysków, schody do pralni                                              |
| Łaźnia parowa, sauny           | x 11…21, z −10,5…10,5        | okrągła misa, zawór pary, sauna z ławami, schody do kotłowni                                             |
| Galeria i herbaciarnia         | y 4                          | obejście nad basenem, samowary, przeszklenie na ulicę                                                    |
| Sala masażu, gabinet           | x −21…−11, z −10,5…10,5, y 4 | stoły, parawany; biurko właścicielki z podglądem                                                         |
| Taras i zachodni dach          | y 4                          | balia pod lampionami, świetliki, komin; schody zewnętrzne w dół do zaułka; zbiornik wody w śniegu        |
| Pralnia, podbasenie, kotłownia | y −4,4                       | bębny w ruchu, magiel, sznury z pościelą; słupy pod świecącą niecką; kotły, węgiel, rozdzielnie rur      |
| Zaułki i podwórze              | x ±21…±25, z −21…−10,5       | śmietniki, kontener, wyjście na północy                                                                  |

Poziomy łączy sześć tras: dwa biegi w hali, schody z pralni, schody z kotłowni, przejście pod basenem i schody zewnętrzne na taras.

## Easter eggi

Prezes Kaczka w koronie pływający po niecce; plakat „Rozejm pary”; cennik z pozycją „Milczenie 100”; kartka w pralni o todze z dziurą po kuli; kot „Zawór” śpiący przy kotle „Bożena”; skrytka nr 13 z zapasem i cudzą wiadomością.

## Mechanizmy

Zawór pary (sala gorąca i kotłownia) zalewa misę gorącą parą; wyłącznik na galerii albo dźwignia w hali puszcza prąd w nieckę na 4 s; dźwignia na galerii zrzuca żyrandol; skrytka 13 daje zapas. Do tego dwie beczki wybuchowe (kotłownia i podwórze) oraz pulsujące pole elektryczne w pralni.

## Modele, tekstury, silnik

54 modele `run30_*` (`tools/blender/sets/run30_para.py`), 16 tekstur Codexa (`tools/textures/run30-prompts.json`). `waterSurface` dostał pola `tint` (podświetlona woda) i `round` (tafla okrągła), `placeKit` opcje `dado` (lamperia z glazury z pasem mozaiki) i `backing` (zaplecze modułu ściany). Ruch: kaczka, bębny pralek i słupki golibrody (`spinner`), lustra w szatni i u golibrody (`mirror`).

## Weryfikacja (24 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń. Wyjątek: `modelOverlap` kota w legowisku.
- `playerProbe --advanced`: brak upadków, wyjść poza obrys i pułapek; 16 punktów bez trasy wroga, w tym dwie wnęki szerokości ok. 0,7 m po bokach portalu (z 18,5…19,2), oddalone o mniej niż metr od trasy wrogów.
- `collisionAudit`: przestrzały najwyżej 0,07 m (krawędź kopuły, kocioł). Blokady w powietrzu to przezroczysty panel neonu „PARA” nad dachem i 0,2 m przy zaspach. Niewidzialne ściany: krawędzie dachu i witryny po drugiej stronie ulicy (granica mapy), zbiornik na dachu 0,86 m, rower przy wejściu 0,86 m, reszta do 0,7 m.
- Testy `run30Navigation.test.ts`, `waterTint.test.ts`.
- Zrzuty: `node tools/screens/placeShots.mjs run30` (32 kadry), obejrzane.

## Ocena

9,1/10: bezsensy 1,8; detal 1,9; nastrój 1,9; czytelność 1,6; charakter 1,9.

Znane słabe miejsca: donice z roślinami, skrzynie i klimatyzatory pochodzą z innych map i są prostsze od reszty; okna łaźni od wewnątrz to witraże, a z ulicy świecą na bursztynowo; dalsze lampy sali gorącej gasną przy limicie świateł, więc jej głąb bywa szara. Wydajność sprawdzono tylko na komputerze deweloperskim (58–60 kl./s w zrzutach). Nie sprawdzono ręcznej rozgrywki z falami.
