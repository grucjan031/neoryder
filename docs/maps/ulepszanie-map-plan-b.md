# Przegląd i ulepszanie map: część B — plan i stan

Uzupełnia `ulepszanie-map-plan.md` (agent A). Mapy: boss1, boss3, boss4, run1, run3, run11, run12, run13, run14, run15, run16. Worktree `neoryder-mapy-b`, gałąź `mapy-b`, push na `origin/main`. Procedura i rubryka: `docs/maps/qa.md`.

Oceny „przed” są surowe, wystawione po obejrzeniu zrzutów oczami gracza (22 XII 2026).

| Mapa  | Znalezione                                                                                                                | Naprawione                                                                                                                                            | Ocena przed | Ocena po | Status | Hash     |
| ----- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------- | ------ | -------- |
| boss1 | brak generatora (JSON ręczny); pusta tarcza bez osłon, granica i portal bez detalu                                        | generator, osłony z heksów, kotwice, brama; rdzenie danych i zatrzymanie symulacji                                                                    | 7,5         | 8,9      | gotowe | 81ca25cd |
| boss3 | płaskie światło (hemisfera 5,4), gołe ściany z jednym powtarzanym panelem, pusty strop i posadzka, tanie białe odłamki    | przebudowa światła, ścian i stropu; zrzut kapsuły i impuls defibrylatora                                                                              | 6           | 8,9      | gotowe | 81ca25cd |
| boss4 | –                                                                                                                         | wybuchowe zarodniki, kolczasta brama                                                                                                                  | 8,5         | 9        | gotowe | 81ca25cd |
| run1  | klockowe biurka sterowni, długie gołe ściany, obrócone K-09 i STOP, za ciemne antresole                                   | nowa paleta i światło, mech na lawecie, paletyzator, karuzela, bramy, taśmociągi, instalacje, sterownia, zrzut kontenera i rozłącznik                 | 6,5         | 8,4      | gotowe | d9a7941c |
| run3  | gołe ściany przy rampach i na antresoli, podwójna biała tablica za plakatem, granatowe skrzydła parteru z czarnym stropem | wrak X-51 na dźwigu, kasetony, ściany techniczne i próbek, własny charakter P1–P4, światło; zrzut wraku, przeciążenie anomalii, para w szatni         | 8           | 8,8      | gotowe | 81ca25cd |
| run11 | niemal czarne sale, granatowa posadzka, puste tafle na ścianach, zdublowana plansza                                       | motyw academy, klepka, orzech i butelkowy marmur, tablice z kredą, dwa freski; chór na pełną głośność, zasilanie aparatury, szafka 19                 | 7,8         | 9        | gotowe | f8bfb7c5 |
| run12 | gołe granatowe ściany, puste studio, ten sam ekran 8×, stół prezentera z klocków, czarny bok głośnika przy wyjściu        | wieża ekranów, krąg planu, łukowy stół, pierścień lamp, trybuna, plan talk-show, kurtyny, nowa paleta; rozdzielnica świateł i barek                   | 6,5         | 8,7      | gotowe | d9a7941c |
| run13 | słup zasłaniał tablicę, prawie czarne ściany                                                                              | motyw nereida, morskie płytki, mural oceanu, pluszowe ryby; pokaz nocny, zrzut zimnej wody, sklepik                                                   | 8,7         | 8,9      | gotowe | f8bfb7c5 |
| run14 | wszystko w jednym granacie, puste narożniki galerii, dyżurka jak pudełko, gołe ściany                                     | wieża nadzoru z pomostem i kładkami, kolor kondygnacji, 12 pomieszczeń z szyldami, murale, emblemat; podłoga porażeniowa, zrzut klatki, szafka straży | 7,5         | 8,7      | gotowe | 9c3c50ab |
| run15 | prawie czarne szatnia, VIP i toalety, płaskie butelki, gołe ściany                                                        | nowa paleta, kula na wciągarce, łuk DJ-a, bar z wnękami i lampami-planetami, tunel wejścia, loże, WC, szatnia; zrzut kuli i działa CO2                | 7           | 8,9      | gotowe | d9a7941c |
| run16 | puste szare pokoje za peronami, powtarzalne panele                                                                        | mozaiki, emblemat i pasy linii, dyspozytura z biurem rzeczy znalezionych, rozdzielnia 750 V; trzecia szyna, światła stacji, automat                   | 8,3         | 8,9      | gotowe | 3090dc2f |

`map:qa` na starcie: 0 błędów na wszystkich jedenastu mapach (ostrzeżenia: boss1 26, boss3 4, boss4 47, run1 6, run3 4, run11 1, run12 1, run13 0, run14 1, run15 2, run16 4).

## Kolejność etapu 2

boss3 → run1 → run12 → run15 → boss1 → run3 → run14 → run16 → boss4, run11, run13.

## Dziennik

- 2026-12-22: worktree, ocena map, zlecenie astrze trzech modeli boss3 (`gol_zero`, `gol_door_torn`, `gol_cradle`).
- 2026-12-22: boss3 przebudowany; `map:qa` 0 błędów, testy boss3/audyt/pogoda zielone, wzorce ataków bossa sprawdzone na zrzutach.
- 2026-12-22: run1 i run12 przebudowane (modele: astra `wh_walker`, reszta własna); pierwsze mechanizmy z bazy C sprawdzone w grze. Limit 5h Codexa wyczerpany do 23:31.
- 2026-12-23: wznowienie po limicie; run3 przebudowany, sonda gracza czysta. Następny krok: scalenie origin/main i push run3 + boss1/3/4, potem run14 → run16 → run13 → run11, na końcu pełny vitest i e2e:smoke pod blokadą `ciezkie`, usunięcie `tools/screens/_play.mjs`.
- 2026-12-23: push 81ca25cd (bossy, run3). run14 przebudowany (modele wieży i klatki: astra; murale: obrazy Codexa). Następny krok: push run14, potem run16 (pokoje za peronami, światło hal, mozaiki, mechanizmy), run13, run11.
- 2026-12-23: push 9c3c50ab (run14). run16 gotowy. Następny krok: push run16, potem run13 (tablica za słupem, mechanizm), run11 (puste tablice, posadzka korytarza, mechanizm), na końcu sondy, FPS, pełne testy.
- 2026-12-23: push 3090dc2f (run16). run11 i run13 gotowe. Następny krok: push, sondy gracza (run1, run11–run13, run15, bossy), krótkie potwierdzenie bossów, pełny vitest, e2e:smoke i FPS pod `ciezkie`, M15 i Kryjówka, usunięcie `tools/screens/_play.mjs`, raport.
- 2026-12-23: bossy potwierdzone ponownie na f8bfb7c5: boss1, boss3, boss4 przechodzą fazy I–III (`boss phase`), po śmierci bossa arena przechodzi w stan końcowy i nie zostają wrogowie. Sondy gracza wszystkich 11 map bez upadków i pułapek; na run1 wypełniona szczelina za przenośnikiem (27,99; −32,4). Zostają celowo: tory run16, stanie na oparciach foteli (run12) i na zawalonym regale (run1). Następny krok: pełny vitest, e2e:smoke, FPS pod `ciezkie`, M15 i Kryjówka, raport.
- 2026-12-23: run14: cel zrzutu klatki obejmuje teraz wciągarkę (0; 13,38; 12,5); wcześniej zasłaniała go klatka i strzał nie działał. Prawdziwy strzał sprawdzony w grze na run14 i run3. Scalone origin/main (e647582f), bramka jedenastu map: 0 błędów, 359/359.
- 2026-12-23: kontrole końcowe na 344e59e3 (pod `ciezkie`): pełny vitest 6956 zielonych, 5 czerwonych pomiarów czasu `arenaPerf` (areny spoza części B; powtórzone osobno 18/18), e2e:smoke 45/45, `missionM15` zielona, Kryjówka startuje bez błędów. FPS bez limitu odświeżania, 1920×1080, po 16–20 kadrów na mapę (najniższy / średni): boss1 449/571, boss3 92/185, boss4 300/563, run1 94/165, run3 114/193, run11 91/156, run12 126/206, run13 206/291, run14 88/113, run15 122/177, run16 69/97. Po scaleniu a70aa852: `map:qa` 0 błędów na 11 mapach, testy 435/435, gra startuje na każdej. Część B zakończona.

## Dogrywka (23 XII 2026, zlecenie koordynatora)

Bez pełnego vitest i e2e (robi je koordynator) i bez zmian w bazie mechanizmów (C). Po każdej mapie: testy mapy, `map:qa`, scalenie origin/main, push.

- [x] boss3: zamiast trzech zbiorników stały gołe skrzynie, bo na liście `CITY_MODEL_PREFIXES` brakowało `brc_` (to samo dotyczyło lodówki i stojaka próbek). Prefiks dopisany, zbiorniki zastąpione małymi `gol_tank_*` z widocznymi klonami.
- [x] run1: instalacje, wentylatory, plakaty na płytach, skrzynie i trzy lampy z `visibleFrom` tylko pod galerią.
- [x] run3: jaśniejszy `x51_ceiling`; dodatkowe światła Codexa wycofane, bo zabierały miejsca w puli.
- [x] run12: druga ściana podglądu, wygłuszenie, trzy plakaty w magazynie.
- [x] run15: cztery światła brzegów z priorytetem, każde tylko w swojej połowie; jaśniejsze `dc_hall_wall` i `dc_ceiling`.
- Uwaga do zrzutów: `mapTour --wait 700` łapie kadr przed rozjarzeniem świateł; do oceny jasności używać `--wait 2500`.
- [x] Mechanizmy po zmianie bazy C, prawdziwym E z miejsca gracza (`tp` 1,5 m przed przełącznik, świeże wejście na mapę): każdy przełącznik na run11, run13, run14, run16, a także boss1, boss3, run1, run3, run12, run15 reaguje. `guest-bar` (run12) to niska konsola: trzeba spojrzeć w dół na blat. Strzał w wciągarkę na run14 zrzuca klatkę. Rozłącznik run11 od tyłu: bez podpowiedzi i bez działania.

Dogrywka zakończona; pełny vitest i e2e na końcowej wersji robi koordynator.

## Dogrywka 2 (23 XII 2026, po obchodzie koordynatora)

Koordynator ocenia run1, run12, run14 i run15 na ok. 7,8–8,2; oceny do uczciwej korekty po poprawkach. Jasne postrzępione plamy na ścianach bada A, nie ruszać.

- [x] run1: azyl na skrzyniach i regale (17–20; −30…−22) i skąd wzrost 26 → 36; gołe ściany antresoli (27,6; 3,6; 12,9) i (−15; 4,1; −5); białe skrzynie przy starcie (−15; 27); kierunek STOP i K-09.
- [x] run12: serwerownia (16; −17,5) zielone płaskie ściany; magazyn (16,7; 6,4) pusty.
- [x] run14: pokoje (−23; 9,6; −23), (22,8; 4,8; −21,4), (22,6; 9,6; 22,6) i pozostałe na 2. i 3. kondygnacji: czytelna funkcja.
- [x] run15: magazyn (16,3; −25) i loża VIP (18,8; 1,5; 0,3); różowe klosze.
- [x] run3: rampa (18,9; −5,2; −42,8) i przejście (−30,4; −5,2; −11).
- [x] run13: tył ścian hali widoczny za szkłem przy (2; −3,2) na południe.

Skąd 26 → 36 na run1: ten fragment mapy się nie zmienił; sonda próbkuje skoki i dopiero za drugim razem trafiła przeskok z balustrady podnośnika na dach kontenera i klatki. Po naprawie 0 punktów.

Materiały ścian i posadzek na run1, run3, run12, run13, run14 i run15 nie miały pola `albedo`, więc tekstura była tylko słabym detalem na płaskim kolorze. Teraz mają pełne tekstury o tej samej średniej barwie; dla materiałów używanych też na cudzych mapach powstały własne warianty (`run1_hall_floor`, `run1_quay_floor`, `x51_concrete`, `x51_tile_lit`, `tv_tech_floor`, `pr_deck`, `dc_service_floor`).

Oceny w tabeli po poprawkach dogrywki 2 i pełnych teksturach. Czego brakuje do 9: run1 – alejki regałów są powtarzalne, wysoki szary dach; run12 – pusty środek holu; run14 – powtarzane plakaty i ciemny dół wieży; run15 – długie puste przejście przy wyjściu; run3 – granatowe ściany pod galerią nadal ciemne.

Następny krok: brak, dogrywka 2 zamknięta.
