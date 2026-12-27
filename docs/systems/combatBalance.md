# Balans walki w runie

Cele trudności, uzasadnienie i pomiary. Pomiar robi bot walki ([bot.md](bot.md), „Bot walki w runie”): `npm run balance:run`. Liczby żyją w danych: fale w `src/data/sectors/*.json`, zagrożenie w `src/data/meta/threat.json`, trudność w `src/data/difficulty.json`, wrogowie w `src/data/enemies/`.

## Cele

Punktem odniesienia jest trudność `hard`, bo dostaje ją każdy nowy gracz. „Średni” i „dobry” to dwa poziomy umiejętności bota. Zagrożenie rośnie razem z poziomem postaci, jak u gracza, który gra dalej: Z0 na poziomie 1, Z2 na 10, Z6 na 20, Z10 na 30.

| Cel                                                      | Wartość                                            | Dlaczego                                                                                                         |
| -------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Poziom 1, Z0, średni                                     | wygrywa 15–35% runów                               | Pierwszy run ma uczyć i zwykle kończyć się przed bossem, a mimo to dać exp i NOX na pierwszy talent.             |
| Poziom 1, Z0, dobry                                      | wygrywa 55–75%                                     | Umiejętność ma wystarczyć bez ulepszeń, inaczej progresja jest płatną bramką.                                    |
| Poziomy 5–15, średni / dobry                             | 35–70% / 70–95%                                    | Tu gracz najmocniej czuje przyrost siły; nagrodą za build jest częstsza wygrana, nie spacer.                     |
| Poziomy 20–30 przy swoim zagrożeniu, średni / dobry      | 30–70% / 55–85%                                    | Pełny build ma być mocny, ale Z10 to szczyt gry i wolno na nim przegrać.                                         |
| Różnica ścieżek na tym samym poziomie                    | najwyżej ok. 25 punktów                            | Wybór ścieżki to styl, nie trudność.                                                                             |
| Obrażenia na zwykły pokój                                | 15–40% zdrowia                                     | Run ma 7 pokoi i leczenie w odpoczynku, więc pokój bez straty zdrowia jest pusty, a za 60% kończy run w połowie. |
| Najgorsza sekunda w pokoju, 95. centyl                   | do 60% zdrowia                                     | Nikt nie ginie z pełnego zdrowia, zanim zdąży zareagować.                                                        |
| Pojedynczy cios zwykłego wroga / bossa z pełnego zdrowia | do 30% / do 50%                                    | Ciosy bolą, ale błąd jest lekcją. Na Z10 dopuszczalne jest o połowę więcej.                                      |
| Zapowiedź ataku                                          | co najmniej 70% bazowej, bez wyjątku ze skalowania | Schemat danych odrzuca krótsze (`difficulty.json`, pole `telegraph`).                                            |
| Trafienia bez zapowiedzi, zza pleców i bez znacznika     | mniej niż 0,1 na pokój                             | Trudność ma wynikać z presji, nie z niewidocznych strzałów.                                                      |
| Czas bez kontaktu z wrogiem                              | do 55% pokoju, najdłuższa przerwa do 12 s          | Pokój to walka, nie szukanie ostatniego wroga. Część czasu bez kontaktu to osłona i leczenie.                    |
| Wrogowie naraz                                           | średnio ponad 2,5, szczyt 6–9                      | Presja grupy zmusza do wyboru celu i ruchu; ponad 9 ginie czytelność.                                            |
| Walka z bossem                                           | 25–90 s                                            | Krótsza nie pokazuje faz, dłuższa jest siedzeniem na pasku zdrowia.                                              |
| Krok symulacji                                           | budżet `arenaPerf`                                 | Większa liczba wrogów nie może kosztować płynności.                                                              |

Trudność rośnie w tej kolejności: liczba i skład wrogów, tempo dosyłania, tokeny ataku, zachowania (wypad, wyprzedzenie strzału), obrażenia, na końcu zdrowie. Zdrowie pompowane bez reszty wydłuża walkę i niczego nie zmienia w decyzjach gracza.

## Pomiary

Trzy stany, zawsze `hard` i te same poziomy, ścieżki, umiejętności, sektory i seedy (420 runów na stan). Jedna komórka tabeli wygranych to 10 runów, więc jej rozrzut sięga ±15 punktów (jedno odchylenie).

- **Pierwotnie**: gra z commita 5fa8e4be.
- **Przed**: strojenie z 26 XII, jeszcze bez ekwipunku i osłon strzelców.
- **Teraz**: po dołożeniu ekwipunku, ostrzy żywiołów, osłon i nowych hitboxów oraz po korekcie opisanej niżej. Pierwsza liczba to run bez ekwipunku, druga (po ukośniku) z ekwipunkiem typowym dla poziomu. Na poziomie 1 gracz nie ma ekwipunku, więc obie są takie same.

### Cele a wynik

W nawiasach kolejno Rezonans, Strzelec, Ostrze. Poziom 1 „teraz” ma osobną serię 10 seedów (120 runów).

| Cel                                                 |        Pierwotnie |               Przed | Teraz, bez ekwipunku | Teraz, z ekwipunkiem |                                                     Ocena |
| :-------------------------------------------------- | ----------------: | ------------------: | -------------------: | -------------------: | --------------------------------------------------------: |
| Poziom 1, średni: 15–35% wygranych                  |               60% |     30% (60, 0, 30) |     30% (35, 10, 45) |                    – |                  spełniony; Strzelec wygrywa sporadycznie |
| Poziom 1, dobry: 55–75%                             |               60% |    60% (60, 50, 70) |     55% (60, 40, 65) |                    – |                                         na dolnej granicy |
| Poziomy 5–15, średni: 35–70%                        |               87% |    68% (67, 57, 80) |     73% (83, 63, 73) |     71% (73, 57, 83) |                            na górnej granicy, w rozrzucie |
| Poziomy 5–15, dobry: 70–95%                         |               89% |    81% (80, 80, 83) |     78% (77, 73, 83) |     77% (83, 67, 80) |                                                 spełniony |
| Poziomy 20–30, średni: 30–70%                       |               86% |    78% (97, 47, 90) |     61% (80, 53, 50) |     68% (90, 57, 57) |            spełniony łącznie; **Rezonans nadal za łatwy** |
| Poziomy 20–30, dobry: 55–85%                        |               83% |    82% (90, 70, 87) |     74% (87, 73, 63) |     78% (90, 73, 70) |                                                 spełniony |
| Różnica ścieżek do ok. 25 punktów                   |             20–33 | średni 60 / 23 / 50 |  średni 35 / 20 / 30 |  średni 35 / 26 / 33 |             mniejsza, nadal **niespełniony** na 1 i 20–30 |
| Obrażenia na pokój 15–40%                           |             3–38% |              14–74% |               12–81% |               13–73% |      **niespełniony** dla Strzelca i Ostrza od poziomu 15 |
| Najgorsza sekunda, 95. centyl do 60%                |            26–49% |              32–51% |               32–50% |               32–48% |                                                 spełniony |
| Cios zwykłego wroga do 30% (Z10 do 45%), 95. centyl |            16–44% |              28–47% |               31–45% |               31–46% |             na granicy, pojedyncze ciosy przekraczają cel |
| Trafienia bez sygnału poniżej 0,1 na pokój          |             0,006 |               0,021 |                0,019 |                0,020 |                                                 spełniony |
| Czas bez kontaktu do 55%                            |            69–82% |              38–53% |               38–55% |               39–54% |                                                 spełniony |
| Najdłuższa przerwa do 12 s, 95. centyl              |            12,8 s |               6,6 s |                7,4 s |                7,0 s |                                                 spełniony |
| Naraz średnio ponad 2,5, szczyt 6–9                 | 1,0–1,5 / 2,9–4,7 |   2,5–4,2 / 6,3–9,4 |    2,6–4,2 / 6,3–9,3 |    2,6–4,1 / 6,3–9,3 |                           spełniony, na Z10 lekko powyżej |
| Walka z bossem 25–90 s, w runie na poziomie 30      |                 – |                24 s |                 42 s |                 34 s | spełniony od Z6; na Z1–Z4 19–23 s, **lekko poniżej celu** |

Bot zawyża Rezonans i Ostrze, a zaniża Strzelca ([bot.md](bot.md)), więc różnicę ścieżek trzeba potwierdzić ręczną grą.

### Co zmieniono i dlaczego

Sam ekwipunek i osłony nie rozjechały trudności: wygrane 73% (308/420) wobec 73% (305/420) przed nimi. Za łatwe były nadal poziomy 20–30, stąd dwie zmiany.

- **Zdrowie bossów rośnie z zagrożeniem mocniej** (Z10: +300% zamiast +150%, [threat.md](threat.md)). Walka z bossem na poziomach 20–30 trwała 21–24 s, poniżej celu, a u średniego Ostrza to niemal jedyne miejsce, w którym ginie.
- **Blaster zadaje 28 zamiast 26** ([weapons.md](weapons.md)). To broń startowa, a Strzelec na poziomie 1 nie wygrywał wcale. Bramka F2 ([balance.md](../balance.md)) dalej jest zaliczona. Lind z misji M13 ma przez to 3400 zamiast 3150 zdrowia, żeby walka z nią samym blasterem dalej trwała co najmniej 50 s.

Rezonans zostaje za łatwy świadomie. Próby na poziomach 20–30 (średni bot, 30 runów na ścieżkę w próbie, wszystkie z podanym niżej zdrowiem bossów) nie wskazały jednej zepsutej liczby:

| Próba                                     | Rezonans | Strzelec | Ostrze |
| :---------------------------------------- | -------: | -------: | -----: |
| Dłuższe odnowienie Błyskawicy (1,0 s)     |      87% |        – |      – |
| Obrażenia wrogów +15%                     |      87% |      40% |    40% |
| Budżet fal +20% (szczyt 9,6 wroga naraz)  |      80% |      50% |    57% |
| Słabsze leczenie na 3. poziomie spella    |      87% |      47% |    63% |
| Krótsze ogłuszenie z Przeciążenia (0,7 s) |      87% |        – |      – |
| Bez leczenia w ogóle                      |      53% |        – |      – |
| Bez talentów                              |      57% |        – |      – |

Dopiero zabranie leczenia albo talentów sprowadza Rezonans do celu, a mocniejsi wrogowie biją najpierw w Strzelca i Ostrze.

### Ekwipunek typowy dla poziomu

Symulacja prawdziwych dropów (`npm run balance:gear`, 60 seedów); bot nosi te zestawy po `--gear typical`.

| Poziom | Założone przedmioty |          Rzadkość (od najlepszego) | Bonus 2 części | Bonus 4 części |
| :----- | ------------------: | ---------------------------------: | -------------: | -------------: |
| 1      |                   0 |                                  – |              – |              – |
| 5      |                 1,5 |                                  I |    7–8% graczy |              – |
| 10     |                 2,8 |                           II, I, I |         28–37% |              – |
| 15     |                 3,7 |                       II, II, I, I |         62–73% |              – |
| 20     |                   4 |                   III, II, I–II, I |         73–85% |          do 2% |
| 25     |                   4 |              III, II–III, II, I–II |         83–93% |           3–7% |
| 30     |                   4 | III (Ostrze IV), III, II–III, I–II |         87–95% |           3–8% |

Typowy ekwipunek zmniejsza obrażenia na pokój o kilka punktów i zmienia wygrane w granicach rozrzutu. Żaden przedmiot nie okazał się zepsuty. Nawet komplet rzadkości V na poziomie 30 daje 70% wygranych średniemu i 80% dobremu botowi (30 runów na umiejętność), czyli tyle co cel.

### Krycie się i postoje

Postoje dłuższe niż 6 s: 494 na 2329 pokoi przed, 528 na 2344 teraz bez ekwipunku i 484 na 2345 z ekwipunkiem. W zwykłych runach nic nie zakończyło się po czasie (420 s), wcześniej 3 runy. Strzelcy wychodzą zza osłon: odpowiadają za 11–13% postojów, najdłuższy trwał 17 s. Jedyny postój ponad 40 s to snajper z run2, który cały czas widział bota i strzelał; bot z ostrzem wahał się wtedy między dwoma odległymi celami.

Pomiar wykrył trzy blokady na 420 s i wszystkie są usunięte: Złomiarz (boss2) wchodził między skrzynie i stał tam do końca walki, gdy gracz trzymał się poza jego zasięgiem ([enemies.md](enemies.md)); drony wezwane w ciasnym miejscu pojawiały się na dachu run21 ([enemies.md](enemies.md)), a bot nie umiał przejść przez minę leżącą na jedynych schodach run2.

### Start nowego gracza

Nowy zapis, poziom 1, pierwszy pokój runu, gracz stoi bez ruchu i nie walczy (168 runów, oba sektory).

| Odcinek                               |   Mediana | 10. centyl | Minimum |
| :------------------------------------ | --------: | ---------: | ------: |
| Pierwszy kontakt → śmierć             | 8,0–8,4 s |      5,6 s |   4,0 s |
| Pierwszy kontakt → pierwsze trafienie | 3,2–3,5 s |  1,2–1,4 s |   0,8 s |
| Pierwsze trafienie → śmierć           | 4,6–5,2 s |  2,9–3,0 s |   2,4 s |

Najszybsze zgony to pięć ciosów po 20 od dwóch wrogów wręcz na zmianę, nie salwa kilku strzelców. Cel „nikt nie ginie z pełnego zdrowia, zanim zdąży zareagować” jest spełniony; pilnuje go test w `tests/unit/fighterBot.test.ts`.

### Sektory

Bulwar jest drugim aktem. Budżet fal ma o 11% mniejszy niż Kurogane, bo jego wrogowie są groźniejsi.

| Sektor   |    Pierwotnie |         Przed | Teraz, bez ekwipunku | Teraz, z ekwipunkiem | Obrażenia na pokój | Rezonans | Strzelec |   Ostrze |
| :------- | ------------: | ------------: | -------------------: | -------------------: | -----------------: | -------: | -------: | -------: |
| Kurogane | 91% (191/210) | 74% (155/210) |        70% (146/210) |        73% (154/210) |           36 / 33% | 77 / 81% | 67 / 70% | 64 / 69% |
| Bulwar   | 74% (155/210) | 71% (150/210) |        67% (141/210) |        66% (139/210) |           35 / 35% | 77 / 77% | 54 / 47% | 70 / 74% |

### Błyskawica: 50 obrażeń i −45% na przeskok → 60 i −70%

Słabszy pierwszy cel oblewał bramkę F2 ([balance.md](../balance.md)) na pięciu opancerzonych wrogach. Teraz pojedynczy cel dostaje o 20% więcej, a cztery cele razem o 16% mniej. Pomiar: Rezonans, oba sektory, te same seedy. Zestaw bota na poziomie 1 nie ma jeszcze Błyskawicy, więc tam wynik jest identyczny.

| Poziomy | Bot    | Wygrane przed |  Wygrane po | Obrażenia na pokój | Czas pokoju [s] |
| :------ | :----- | ------------: | ----------: | -----------------: | --------------: |
| 1       | średni |    60% (6/10) |  60% (6/10) |          17% → 17% |         31 → 31 |
| 1       | dobry  |    60% (6/10) |  60% (6/10) |          12% → 12% |         28 → 28 |
| 20–30   | średni |   90% (27/30) | 97% (29/30) |          24% → 21% |         27 → 27 |
| 20–30   | dobry  |   87% (26/30) | 90% (27/30) |          19% → 20% |         27 → 28 |

### Wygrane runy, przed → teraz (bez ekwipunku / z ekwipunkiem)

| Poziom / zagrożenie |    Rezonans, średni |     Rezonans, dobry |    Strzelec, średni |     Strzelec, dobry |      Ostrze, średni |       Ostrze, dobry |
| :------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: |
| 1 / Z0              |     60% → 40% / 40% |     60% → 60% / 60% |      0% → 10% / 10% |     50% → 50% / 50% |     30% → 60% / 60% |     70% → 70% / 70% |
| 5 / Z1              |     30% → 50% / 50% |     80% → 60% / 70% |     40% → 70% / 50% |     80% → 70% / 60% |     60% → 50% / 60% |     80% → 60% / 60% |
| 10 / Z2             |    90% → 100% / 90% |    100% → 90% / 80% |     70% → 60% / 60% |     80% → 90% / 60% |     90% → 90% / 90% |    80% → 100% / 90% |
| 15 / Z4             |    80% → 100% / 80% |    60% → 80% / 100% |     60% → 60% / 60% |     80% → 60% / 80% |    90% → 80% / 100% |     90% → 90% / 90% |
| 20 / Z6             |    100% → 90% / 90% |     90% → 90% / 80% |     30% → 20% / 60% |     70% → 80% / 60% |     80% → 50% / 70% |     90% → 80% / 90% |
| 25 / Z8             |    90% → 80% / 100% |   100% → 80% / 100% |     60% → 90% / 60% |     70% → 60% / 70% |    100% → 40% / 50% |     80% → 40% / 60% |
| 30 / Z10            |    100% → 70% / 80% |     80% → 90% / 90% |     50% → 50% / 50% |     70% → 80% / 90% |     90% → 60% / 50% |     90% → 70% / 60% |
| **Razem**           | **79% → 76% / 76%** | **81% → 79% / 83%** | **44% → 51% / 50%** | **71% → 70% / 67%** | **77% → 61% / 69%** | **83% → 73% / 74%** |

### Zwykły pokój według ścieżek, przed → teraz (bez / z ekwipunkiem)

| Poziom / zagrożenie | Rezonans: czas [s] | Strzelec: czas [s] | Ostrze: czas [s] | Rezonans: obrażenia [% zdrowia] | Strzelec: obrażenia [% zdrowia] | Ostrze: obrażenia [% zdrowia] |
| :------------------ | -----------------: | -----------------: | ---------------: | ------------------------------: | ------------------------------: | ----------------------------: |
| 1 / Z0              |       29 → 30 / 30 |       33 → 34 / 34 |     21 → 21 / 21 |                    14 → 14 / 14 |                    19 → 20 / 20 |                  15 → 18 / 18 |
| 5 / Z1              |       27 → 23 / 23 |       35 → 39 / 38 |     23 → 23 / 23 |                    15 → 13 / 14 |                    27 → 26 / 28 |                  27 → 21 / 22 |
| 10 / Z2             |       24 → 25 / 24 |       37 → 39 / 38 |     31 → 30 / 28 |                    15 → 12 / 13 |                    36 → 34 / 35 |                  48 → 45 / 42 |
| 15 / Z4             |       25 → 25 / 25 |       44 → 47 / 46 |     33 → 29 / 29 |                    21 → 15 / 16 |                    74 → 74 / 66 |                  40 → 43 / 40 |
| 20 / Z6             |       26 → 27 / 26 |       43 → 47 / 46 |     33 → 33 / 32 |                    19 → 17 / 18 |                    73 → 81 / 73 |                  58 → 53 / 50 |
| 25 / Z8             |       27 → 28 / 27 |       38 → 40 / 39 |     33 → 32 / 32 |                    22 → 21 / 16 |                    52 → 55 / 51 |                  53 → 51 / 46 |
| 30 / Z10            |       29 → 28 / 29 |       36 → 38 / 38 |     34 → 34 / 35 |                    20 → 22 / 22 |                    55 → 57 / 49 |                  55 → 55 / 55 |

Czas pokoju liczy też pokoje, w których bot zginął.

### Czas przeżycia: długość runu do śmierci albo wygranej [s], przed → teraz (bez / z ekwipunkiem)

| Poziom / zagrożenie |        Rezonans |        Strzelec |          Ostrze |
| :------------------ | --------------: | --------------: | --------------: |
| 1 / Z0              | 191 → 186 / 186 | 180 → 177 / 177 | 150 → 142 / 142 |
| 5 / Z1              | 153 → 141 / 138 | 191 → 252 / 236 | 166 → 157 / 157 |
| 10 / Z2             | 163 → 168 / 162 | 224 → 234 / 226 | 210 → 214 / 199 |
| 15 / Z4             | 157 → 165 / 168 | 265 → 250 / 277 | 226 → 212 / 211 |
| 20 / Z6             | 185 → 187 / 177 | 228 → 265 / 284 | 230 → 233 / 227 |
| 25 / Z8             | 188 → 182 / 192 | 222 → 267 / 246 | 233 → 231 / 231 |
| 30 / Z10            | 199 → 196 / 205 | 200 → 260 / 239 | 245 → 259 / 245 |

### Presja w pokoju, przed → teraz z ekwipunkiem

| Poziom / zagrożenie | Wrogowie łącznie | Naraz: średnio | Naraz: szczyt | Czas bez kontaktu | Najdłuższa przerwa, 95. centyl | Najgorsza sekunda, 95. centyl | Największy cios, 95. centyl / maksimum |
| :------------------ | ---------------: | -------------: | ------------: | ----------------: | -----------------------------: | ----------------------------: | -------------------------------------: |
| 1 / Z0              |      14,4 → 14,2 |      2,5 → 2,6 |     6,3 → 6,3 |         53% → 54% |                  8,6 s → 8,7 s |                     32% → 32% |                  28% / 48% → 32% / 51% |
| 5 / Z1              |      17,3 → 17,3 |      3,1 → 3,1 |     7,2 → 7,2 |         52% → 50% |                  7,3 s → 8,4 s |                     34% → 34% |                  31% / 52% → 31% / 52% |
| 10 / Z2             |      20,2 → 20,1 |      3,3 → 3,2 |     7,7 → 7,8 |         49% → 48% |                  7,4 s → 7,2 s |                     39% → 36% |                  33% / 52% → 32% / 51% |
| 15 / Z4             |      22,5 → 22,7 |      3,7 → 3,8 |     8,6 → 8,6 |         42% → 43% |                  6,9 s → 7,1 s |                     42% → 42% |                  39% / 52% → 38% / 48% |
| 20 / Z6             |      25,6 → 25,7 |      3,9 → 4,0 |     9,0 → 8,9 |         38% → 40% |                  5,1 s → 5,5 s |                     45% → 45% |                  40% / 54% → 40% / 54% |
| 25 / Z8             |      27,2 → 27,0 |      3,9 → 3,9 |     8,9 → 9,1 |         42% → 44% |                  6,0 s → 6,0 s |                     46% → 47% |                  42% / 56% → 44% / 53% |
| 30 / Z10            |      28,7 → 28,7 |      4,2 → 4,1 |     9,4 → 9,3 |         41% → 44% |                  6,0 s → 8,6 s |                     51% → 48% |                  47% / 63% → 46% / 61% |

### Bossowie wymuszeni (poziomy 1, 15, 30), przed → teraz z ekwipunkiem typowym

| Boss  |   Walki | Wygrane walki | Czas [s] | Obrażenia [% zdrowia] |
| :---- | ------: | ------------: | -------: | --------------------: |
| boss1 | 16 → 13 |     94% → 92% |  36 → 30 |               52 → 47 |
| boss2 | 16 → 13 |     81% → 85% |  41 → 84 |               47 → 65 |
| boss3 | 16 → 13 |     50% → 46% |  28 → 30 |              118 → 99 |
| boss4 | 16 → 13 |     81% → 92% |  22 → 25 |               72 → 58 |
| boss5 | 16 → 13 |     50% → 54% |  31 → 35 |             130 → 127 |
| boss6 | 16 → 13 |     75% → 69% |  29 → 30 |             102 → 118 |

Średni czas boss2 zawyża jedna walka przerwana po 420 s (blokada Złomiarza, usunięta po pomiarze).
