# run30 — Łaźnia miejska „Para”

Najstarsza łaźnia w dzielnicy i jedyne miejsce, w którym gangi nigdy nie walczyły: „w wodzie wszyscy jesteśmy goli”. Rozejm trwał, dopóki szatnia przyjmowała broń do skrytek. Kurogane przyszło w butach i broni nie oddało. Woda w niecce jest nadal ciepła, pralka kręci cudze togi, a w kotłowni ktoś dorzuca do „Bożeny”. Na zewnątrz pada śnieg.

Generator: `tools/arenas/run/run30.mjs`, układ `_run30Para.mjs`, zestaw `_placeKit.mjs`. Pogoda i motyw `steamBaths` (śnieg, panorama, hemi 3,5). Barwy: butelkowa zieleń glazury, kobaltowa mozaika, krem i mosiądz; połowa zachodnia jest zimna (biel, błękit), wschodnia ciepła (bursztyn).

## Układ (X na wschód, Z na południe), 50 × 48 m, trzy poziomy

| Miejsce                        | Rzut                         | Treść                                                                                                    |
| ------------------------------ | ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Ulica                          | x −25…25, z 18…27            | front z neonem „PARA”, latarnie, cennik, wiata, rowery, sklepy naprzeciw                                 |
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

## Bliska przyszłość

Łaźnia zostaje starą łaźnią, ale personel, pomiary i część wyposażenia przejęła technika (ok. jednej czwartej obrazu). Świecą krawędzie i ekrany, bez nowych świateł punktowych.

- **Ulica:** dwa projektory na dachach skrzydeł wyświetlają żurawie na tle nieba (prawy na wprost miejsca startu), ekran z cennikiem, podgrzewana wiata z rozkładem i promiennikiem, wokół łuku świetlówka i kamery, fale na panelach z rurek neonu, latarnie z modułem miejskim, dwa słupki ładowania przy rowerach, dron dostawczy. Regulamin został na papierze.
- **Westybul i szatnia:** bramka ze skanerem broni („Skrytki po lewej, wykryto broń”), automat recepcyjny pan Ryszard z wąsami na matrycy i kluczem do nakręcania na plecach, diody pod kluczami, zamki skrytek z ekranem.
- **Golibroda:** dwa ramiona pod sufitem z nożycami, brzytwą i ekranem „Na jeża”.
- **Basen:** fontanna z żurawiami-automatami, trzy drony origami krążące wokół lewitującego księżyca, robot „Sum” z wyłowionym chodakiem, świetlna krawędź niecki, tablica stanu wody („Prezes Kaczka: obecny”), hydroponika pod lampami wzrostowymi w donicach.
- **Sale:** agregat balii (+2,0°), pierścienie i ekrany natrysków, kolektor pary z ziołami i termostat przy gorącej misie, w saunie grzejnik podczerwieni z tętnem i czytnikiem dłoni.
- **Piętro:** robot-masażysta w ręczniku na głowie, holograficzna karta herbat, balia z panelem, dron z ręcznikami, trzy wymienniki z żarzącą się wężownicą zamiast klimatyzatorów. Świetlik sauny ma szkło z ogniwami, uchylną kwaterę i tablicę „Sauna 88°”, komin kołnierz filtra ze stanem dymu.
- **Podziemia:** „Bożena” ma rdzeń w dennicy i sterownik („nastrój: dobry”), dorzuca do niej gąsienicowy palacz „Zenek”; nad pralkami jeździ składarka, każda pralka pokazuje inny program, rozdzielnie mają odczyty.

## Mechanizmy

Zawór pary (sala gorąca i kotłownia) zalewa misę gorącą parą; wyłącznik na galerii albo dźwignia w hali puszcza prąd w nieckę na 4 s; dźwignia na galerii zrzuca żyrandol; skrytka 13 daje zapas. Do tego dwie beczki wybuchowe (kotłownia i podwórze) oraz pulsujące pole elektryczne w pralni.

## Modele, tekstury, silnik

74 modele `run30_*` (`tools/blender/sets/run30_para.py`), 16 tekstur Codexa (`tools/textures/run30-prompts.json`) oraz atlasy ekranów `screen_run30` i `screen_run30b` i dwa hologramy rysowane skryptem `tools/textures/run30.py`. `waterSurface` dostał pola `tint` (podświetlona woda) i `round` (tafla okrągła), `placeKit` opcje `dado` (lamperia z glazury z pasem mozaiki) i `backing` (zaplecze modułu ściany). Ruch: kaczka, bębny pralek i słupki golibrody, żurawie, „Sum”, ramię golibrody i drony (`spinner`), lustra w szatni i u golibrody (`mirror`).

## Weryfikacja (24 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń. Wyjątek: `modelOverlap` kota w legowisku.
- `playerProbe --advanced`: 3966 komórek chodem (w tym 3381 na podłogach), brak upadków, wyjść poza obrys i pułapek; 14 punktów bez trasy wroga: 11 przy fasadzie po bokach portalu (z 18,5…19,1) i 3 na brzegu schodów do pralni (−12,9; −10).
- `collisionAudit`: przestrzały najwyżej 0,12 m (jeden promień przy gorącej misie; sklepienie 0,07 m, kocioł 0,08 m). Fontanna nie ma żadnego: jej siatka pocisków jest zaokrąglana do 7,5 cm (`FINE_GRIDS` w `bakeDecorShapes.mjs`). Blokady w powietrzu to przezroczysty panel neonu „PARA” nad dachem (2,5 m) i do 0,28 m przy kolektorze pary, masażyście, wymiennikach i zaspach. Niewidzialne ściany: krawędzie dachu i witryny po drugiej stronie ulicy (granica mapy), zbiornik na dachu 0,86 m, rower przy wejściu 0,85 m, reszta do 0,7 m.
- Testy: `run30Navigation`, `mapAudit`, `mapQa`, `bulletBlockers`, materiały i modele oraz tłumaczenia (18 plików, 798 testów).
- Zrzuty: `node tools/screens/placeShots.mjs run30` (32 kadry) i 24 kadry dodatkowe, obejrzane; 58–60 kl./s po ustaleniu się obrazu; pojedyncze chwilowe spadki do 40.

## Ocena

9,2/10: bezsensy 1,8; detal 1,9; nastrój 1,9; czytelność 1,7; charakter 1,9.

Znane słabe miejsca: skrzynie i część donic pochodzą z innych map i są prostsze od reszty; ze skrajów ulicy risalit zasłania część jednego z hologramów; żółtozielone światło recepcji przepala automat oglądany z zaplecza; okna łaźni od wewnątrz to witraże, a z ulicy świecą na bursztynowo; dalsze lampy sali gorącej gasną przy limicie świateł, więc jej głąb bywa szara. Wydajność sprawdzono tylko na komputerze deweloperskim. Nie sprawdzono ręcznej rozgrywki z falami.
