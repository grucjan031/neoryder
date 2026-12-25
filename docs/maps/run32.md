# run32 — Fabryka chipów „Krzem”

Tu Kurogane Arms robi układy, na których myśli Wieszcz (`run31`), i sterowniki do własnej broni. Linia nie staje od lat, bo sekunda postoju kosztuje 41 000 kredytów i jest potrącana z pensji. Chip jest chroniony lepiej niż załoga: człowiek przechodzi przez śluzę powietrzną, krzesła na nocnej zmianie są zakazane, bo pylą, a pracownikiem miesiąca zostało Ramię nr 4. Na piętrze stoi druga, zamknięta linia. Składa obroże z chipem, których karta wyrobu mówi: „Przeznaczenie: nie dotyczy”.

Generator: `tools/arenas/run/run32.mjs`, układ `_run32Kit.mjs` (pomieszczenia, przejścia, pomocnicy), `_run32Fabryka.mjs` (linia), `_run32Zaplecze.mjs` (szatnia, piętro, piwnice, rampa, mechanizmy), zestaw `_placeKit.mjs`. Pogoda i motyw `fabRain`. Barwy: krem i mięta sal czystych, bursztyn hali naświetlania, granat maszyn; zaplecze to beton z oliwkową lamperią i zaciekami.

## Układ (X na wschód, Z na południe), 60 × 54 m, trzy poziomy

| Miejsce          | Rzut                     | Treść                                                                                            |
| ---------------- | ------------------------ | ------------------------------------------------------------------------------------------------ |
| Szatnia          | x −12…4, z 14…26         | kombinezony, śluza powietrzna, „drzwi, które nie istnieją”, schody na stołówkę                   |
| Krystalizatornia | x −30…−12, z 14…26       | cztery wyciągarki kryształu na dwa piętra, wlewki na kolei podwieszanej                          |
| Cięcie           | x 4…16, z 14…26          | piły strunowe, ramiona układające wafle, pierwsze pojemniki                                      |
| Płukanie         | x 16…30, z 14…26         | wanny, zanurzane kosze, seledynowe kafle, winda pojemników                                       |
| Hala światła     | x −18…18, z −8…14        | maszyna litograficzna w bursztynowym świetle, spirala pojemników, magazyny, dwa biegi na galerię |
| Trawialnia       | x −30…−18, z −8…14       | komory, ława kwasu, niecka, łuk elektryczny                                                      |
| Media            | x 18…30, z −8…14         | silosy, płuczki gazów, butle, schody na wentylatornię                                            |
| Badanie          | x −30…−14, z −20…−8      | mikroskopy, stół pomiarowy, ekran wady, gilotyna do odrzutów                                     |
| Montaż           | x −14…8, z −20…−8        | pasy z płytkami, cięcie na kostki, prasy, ramiona                                                |
| Testy, pakowanie | x 8…30, z −20…−8         | piec testowy, pakowaczka, suwnica z paletą                                                       |
| Rampa            | x −30…30, z −28…−20      | taśma skrzyń do ciężarówki, wiaty, wyjście na północy (x 16)                                     |
| Galeria          | x −18…18, z −8…14, y 4,4 | obejście hali na wysokości kolei                                                                 |
| Stołówka         | x −12…4, z 14…26, y 4,4  | zupa krzemowa, okno na krystalizatornię                                                          |
| Pralnia          | x −30…−18, z 4…14, y 4,4 | kombinezony jadące na wieszakach                                                                 |
| Linia R          | x −30…−18, z −8…4, y 4,4 | obroże na własnym torze, karta serii R, gablota                                                  |
| Wentylatornia    | x 18…30, z −8…14, y 4,4  | rząd wentylatorów, filtry                                                                        |
| Ścieki, próżnia  | x −18…18, z −8…8, y −4,4 | zbiorniki pod halą, stolik majstra; pompy i stopa maszyny litograficznej                         |

Poziomy łączą: dwa biegi z hali na galerię, schody szatnia–stołówka, trawialnia–pralnia i media–wentylatornia oraz dwa zejścia z hali do piwnic. Parter jest pętlą wokół hali, galeria pętlą nad nią, a piwnice łączą oba zejścia.

## Linia od wlewka do ciężarówki

Pas „za pojemnikami” z numerami etapów na podłodze prowadzi zgodnie z ruchem linii:

1. **Kryształ**: wyciągarki, wlewki odjeżdżają koleją podwieszaną przez szatnię.
2. **Cięcie**: piły strunowe, ramiona wkładają wafle do pojemników.
3. **Płukanie**: kosze zanurzane w wannach.
4. **Naświetlanie**: pojemniki zjeżdżają spiralą, ramiona ładują maszynę litograficzną.
5. **Trawienie**, 6. **badanie**, 7. **cięcie na kostki**, 8. **montaż** na płytkach pod prasami, 9. **testy**, 10. **pakowanie** i taśma skrzyń do ciężarówki.

Ruch dają elementy `conveyor` (7), `shuttle` (15), `arm` (10) i `spinner` (13) z ośmioma zegarami `drive`; opis w `docs/api.md`, sekcja „Ruchome linie”. Pełne bryły to nośniki na taśmach w zasięgu ciała, prasy i krata śluzy. Kurtyna bezpieczeństwa zatrzymuje linię, gdy ktoś stoi na drodze, więc maszyny nikogo nie ranią i nie zamykają w pułapce. Pociski zatrzymuje każdy ruchomy model według swojego kształtu, także w ruchu.

## Easter eggi i program R

„Drzwi, które nie istnieją” (przepisy pożarowe każą je mieć, przepisy czystości zabraniają ich używać); tablica pomysłów załogi: „okno — odrzucono: wpada pył”, „premia — wydrukowano ulotkę o premii”; Ramię nr 4, pracownik miesiąca, i skrzynki „nie karmić”; zupa krzemowa w stołówce. Seria R to czternaście obroży, które „uciszają echo”. Trzynaście zużyto, odbiorcą jest Zbiór R z `run31`, a na karcie ktoś dopisał: „Czternasta wróciła. Pusta. — Irena”.

## Mechanizmy

- **Zatrzymanie linii** (przyciski w hali, pakowalni i na galerii): na 16 s stają taśmy, ramiona, prasy i śluza, otwierają się dwie kraty na torze, gasną łuki elektryczne.
- **Zrzut kwasu** (zawór w trawialni i w ściekach): po zapowiedzi para na 5 s w trawialni i pod podłogą.
- **Paleta na haku** (dźwignie w pakowalni): spada na przejście i zostaje jako osłona.
- **Gablota serii R**: odsłania kartę i zapas.
- **Obiad regeneracyjny**: zdrowie i komunikat.

Do tego cztery beczki wybuchowe i dwa pulsujące pola elektryczne (trawialnia, próżnia).

## Modele i tekstury

107 modeli `run32_*` (`tools/blender/sets/run32_fabryka.py`, `run32_zaplecze.py`), 5,8 MB. Tekstury rysuje `tools/textures/run32.py`: 10 powierzchni, 6 plakatów, 18 neonów i szyldów, hologram, atlas ekranów, atlas naklejek, farba marszruty. Bez obrazów generowanych.
