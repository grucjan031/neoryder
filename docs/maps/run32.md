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

Pas na podłodze z numerami etapów prowadzi zgodnie z ruchem linii:

1. **Kryształ**: wyciągarki, wlewki odjeżdżają koleją podwieszaną przez szatnię.
2. **Cięcie**: piły strunowe, ramiona wkładają wafle do pojemników.
3. **Płukanie**: kosze zanurzane w wannach.
4. **Naświetlanie**: pojemniki zjeżdżają spiralą, ramiona ładują maszynę litograficzną.
5. **Trawienie**, 6. **badanie**, 7. **cięcie na kostki**, 8. **montaż** na płytkach pod prasami, 9. **testy**, 10. **pakowanie** i taśma skrzyń do ciężarówki.

Ruch dają elementy `conveyor` (7), `shuttle` (15), `arm` (10) i `spinner` (13) z ośmioma zegarami `drive`; opis w `docs/api.md`, sekcja „Ruchome linie”. Pełne bryły to nośniki na taśmach w zasięgu ciała, prasy i krata śluzy. Kurtyna bezpieczeństwa zatrzymuje linię, gdy ktoś stoi na drodze, więc maszyny nikogo nie ranią i nie zamykają w pułapce. Pociski zatrzymuje każdy ruchomy model według swojego kształtu, także w ruchu.

## Easter eggi i program R

„Drzwi, które nie istnieją” (przepisy pożarowe każą je mieć, przepisy czystości zabraniają ich używać); tablica pomysłów załogi: „okno — odrzucono: wpada pył”, „premia — wydrukowano ulotkę o premii”; Ramię nr 4, pracownik miesiąca, i skrzynki „nie karmić”; kartka przy wiacie palarni: „drzwi podparte, bo śluza śpiewa”; zupa krzemowa w stołówce. Seria R to czternaście obroży, które „uciszają echo”. Trzynaście zużyto, odbiorcą jest Zbiór R z `run31`, a na karcie ktoś dopisał: „Czternasta wróciła. Pusta. — Irena”.

## Mechanizmy

- **Zatrzymanie linii** (przyciski w hali, pakowalni i na galerii): na 16 s stają taśmy, ramiona, prasy i śluza, otwierają się dwie kraty na torze, gasną łuki elektryczne.
- **Zrzut kwasu** (zawór w trawialni i w ściekach): po zapowiedzi para na 5 s w trawialni i pod podłogą.
- **Paleta na haku** (dźwignie w pakowalni): spada na przejście i zostaje jako osłona.
- **Gablota serii R**: odsłania kartę i zapas.
- **Obiad regeneracyjny**: zdrowie i komunikat.

Do tego cztery beczki wybuchowe i dwa pulsujące pola elektryczne (trawialnia, próżnia).

## Modele i tekstury

110 modeli `run32_*` (`tools/blender/sets/run32_fabryka.py`, `run32_zaplecze.py`), 5,8 MB. Tekstury rysuje `tools/textures/run32.py`: 10 powierzchni, 6 plakatów, 18 neonów i szyldów, hologram, atlas ekranów, atlas naklejek, farba marszruty. Bez obrazów generowanych.

Powtarzalne części linii (koła, kosze, szuflady, wentylatory) i wszystkie ramiona rysuje wspólna instancjonowana siatka. Zeszło to ze średnio 900 do 731 wywołań rysowania, a z 1764 do 1261 w najcięższym kadrze.

## Weryfikacja (25 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń.
- `playerProbe --advanced`: 5137 komórek chodem, najwyżej 9,93 m, bez pułapek, upadków i wyjść poza obrys. W siedmiu punktach gracz stoi poza siatką tras wrogów (przy ścianach i wannach).
- `collisionAudit`: strzały zatrzymane w powietrzu najwyżej 0,37 m (duży szyld od strony placu), modele do 0,33 m. Przestrzały przez widoczne modele do 0,20 m w sześciu miejscach (piła, ramię, półka, maszyna, spirala). Niewidzialne ściany dla ciała do 0,57 m, ciało nie wchodzi w modele.
- `coplanarAudit`: po cofnięciu słupków kratownicy zostaje osiem par po 2–4 promienie z ok. 2 mln, w drobnych detalach maszyn.
- Testy: pełny zestaw 7446 zielonych. Osiem nie zmieściło się w budżecie czasu przy obciążonym komputerze (`arenaPerf`, `mapWalkCivilians`); uruchomione osobno przechodzą (19/19). `tsc` i ESLint bez uwag. Test wieżyczek jezdnych ma dla tej mapy 90 s zamiast 45 s, bo trasy między poziomami są długie.
- Żywa gra: pięć mechanizmów klawiszem E, wszystkie dziewięć wyzwalaczy, 0 błędów strony. Fala z sześciu miejsc na trzech poziomach: za każdym razem czterech z czterech wrogów dochodzi do gracza, najdłużej 20,5 s z 55 m.
- Czas klatki (1920 × 1080, bez limitu, mapy na przemian, mediana z czterech przebiegów, komputer obciążony innymi zadaniami): run32 6,9 ms, run28 7,0, run30 6,9, run31 6,4. W walce mediana 12,3 ms (run28 13,7, run30 12,5, run31 10,4).
- Zrzuty: siedem rund, w ostatniej 54 kadry. Arkusze: `artifacts/maps/run32/`.

## Ocena

8,7/10: bezsensy 1,7; detal 1,8; nastrój 1,8; czytelność 1,6; charakter 1,8.

Po odbiorze (25 grudnia): plac ma łaty asfaltu, numerowane pola załadunku, przejście do wyjścia i plamy światła lamp. Doszło siedem modułów ścian (płukanie, wieszak kombinezonów, płytki krzemowe, kanały nawiewu, śluza podawcza, węże, łaty blach), a każda sala ma własny zestaw. Światło trawialni i linii R jest o 25–50% słabsze: prześwietlonych pikseli najwyżej 0,5% kadru zamiast 1,3%. Szyld „7 Montaż” w linii R zastąpił „SERIA R”.

Oba biegi schodów hali mają teraz stopnie po 15 cm i nachylenie 31° zamiast 37°. Wieżyczka jezdna wjeżdża najwyżej na 32°, więc po zatrzymaniu w połowie dawnego biegu nie umiała ruszyć i stała do 30 s. W śluzie między szatnią a halą wrogowie nadal czekają do kilkunastu sekund, bo jej drzwi nigdy nie są otwarte naraz.

Znane słabe miejsca: hala ma dużo drobnego konturu naraz. Nie sprawdzono ręcznej rozgrywki, e2e, dźwięku na słuch ani innego komputera.
