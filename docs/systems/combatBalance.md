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

Stan „przed” to gra z commita 5fa8e4be, stan „po” to obecne dane razem z pulą map run1–run33. Oba przeszedł ten sam bot na `hard`: 420 runów na stan (7 poziomów, 3 ścieżki, 2 umiejętności, 2 sektory, 5 seedów) i 108 runów z wymuszonym bossem. Jedna komórka tabeli wygranych to 10 runów, więc jej rozrzut sięga ±15 punktów (jedno odchylenie).

### Cele a wynik

W nawiasach kolejno Rezonans, Strzelec, Ostrze.

| Cel                                        | Przed             | Po                                                           | Ocena                                                |
| :----------------------------------------- | :---------------- | :----------------------------------------------------------- | :--------------------------------------------------- |
| Poziom 1, średni: 15–35% wygranych         | 60%               | 30% (60, 0, 30)                                              | spełniony łącznie, ścieżki rozjechane                |
| Poziom 1, dobry: 55–75%                    | 60%               | 60% (60, 50, 70)                                             | spełniony                                            |
| Poziomy 5–15, średni: 35–70%               | 87%               | 68% (67, 57, 80)                                             | spełniony                                            |
| Poziomy 5–15, dobry: 70–95%                | 89%               | 81% (80, 80, 83)                                             | spełniony                                            |
| Poziomy 20–30, średni: 30–70%              | 86%               | 78% (97, 47, 90)                                             | **niespełniony**: Rezonans i Ostrze za łatwe         |
| Poziomy 20–30, dobry: 55–85%               | 83%               | 82% (90, 70, 87)                                             | na górnej granicy                                    |
| Różnica ścieżek do ok. 25 punktów          | 20–33             | dobry 3–20; średni 60 na poziomie 1, 23 na 5–15, 50 na 20–30 | **niespełniony** dla średniego gracza                |
| Obrażenia na pokój 15–40%                  | 3–38%             | Rezonans 14–22%, Strzelec 19–74%, Ostrze 15–58%              | **niespełniony** dla Strzelca i Ostrza od poziomu 15 |
| Najgorsza sekunda, 95. centyl do 60%       | 26–49%            | 32–51%                                                       | spełniony                                            |
| Cios zwykłego wroga do 30% (Z10 do 45%)    | 95. centyl 16–44% | 95. centyl 28–47%, maksimum 48–63%                           | na granicy, pojedyncze ciosy przekraczają cel        |
| Trafienia bez sygnału poniżej 0,1 na pokój | 0,006             | 0,021                                                        | spełniony                                            |
| Czas bez kontaktu do 55%                   | 69–82%            | 38–53%                                                       | spełniony                                            |
| Najdłuższa przerwa do 12 s, 95. centyl     | 12,8 s            | 6,6 s                                                        | spełniony                                            |
| Naraz średnio ponad 2,5, szczyt 6–9        | 1,0–1,5 / 2,9–4,7 | 2,5–4,2 / 6,3–9,4                                            | spełniony, na Z10 lekko powyżej                      |
| Walka z bossem 25–90 s                     | 14–45 s           | 22–41 s (wymuszeni)                                          | na dolnej granicy                                    |

Ostrze i Rezonans wypadają u bota lepiej, a Strzelec gorzej niż u człowieka ([bot.md](bot.md)), więc różnicę ścieżek trzeba potwierdzić ręczną grą, zanim liczby zmienią się po raz kolejny.

Postoje wrogów dłuższe niż 6 s: 674 na 2415 pokoi przed, 494 na 2329 po. Runów przerwanych po 420 s: 19 przed, 3 po: na run21 mały wróg roju stoi ukryty 1 m od gracza, na run2 Migacz stoi 2,2 m nad botem z ostrzem, a na run32 bot zaklinował się w skrzydle śluzy (−11; 14,3). Wszystkie trzy blokady usunięto po pomiarze ([enemies.md](enemies.md), „Postoje”; [rooms.md](rooms.md), „straż ruchu”), liczby w tabelach pochodzą sprzed tej naprawy.

### Sektory

Bulwar jest drugim aktem. Budżet fal ma o 11% mniejszy niż Kurogane, bo jego wrogowie są groźniejsi. Dwa pełne pomiary razem dają 69% (291/420) wygranych na Bulwarze i 73% (306/420) na Kurogane.

| Sektor   |         Przed |  Po: pomiar 1 |  Po: pomiar 2 | Obrażenia na pokój, pomiar 2 |    Rezonans |    Strzelec |      Ostrze |
| :------- | ------------: | ------------: | ------------: | ---------------------------: | ----------: | ----------: | ----------: |
| Kurogane | 91% (191/210) | 72% (151/210) | 74% (155/210) |                          36% | 77% (54/70) | 64% (45/70) | 80% (56/70) |
| Bulwar   | 74% (155/210) | 67% (141/210) | 71% (150/210) |                          36% | 83% (58/70) | 51% (36/70) | 80% (56/70) |

### Błyskawica: 50 obrażeń i −45% na przeskok → 60 i −70%

Słabszy pierwszy cel oblewał bramkę F2 ([balance.md](../balance.md)) na pięciu opancerzonych wrogach. Teraz pojedynczy cel dostaje o 20% więcej, a cztery cele razem o 16% mniej. Pomiar: Rezonans, oba sektory, te same seedy. Zestaw bota na poziomie 1 nie ma jeszcze Błyskawicy, więc tam wynik jest identyczny.

| Poziomy | Bot    | Wygrane przed |  Wygrane po | Obrażenia na pokój | Czas pokoju [s] |
| :------ | :----- | ------------: | ----------: | -----------------: | --------------: |
| 1       | średni |    60% (6/10) |  60% (6/10) |          17% → 17% |         31 → 31 |
| 1       | dobry  |    60% (6/10) |  60% (6/10) |          12% → 12% |         28 → 28 |
| 20–30   | średni |   90% (27/30) | 97% (29/30) |          24% → 21% |         27 → 27 |
| 20–30   | dobry  |   87% (26/30) | 90% (27/30) |          19% → 20% |         27 → 28 |

### Wygrane runy, przed → po

| Poziom / zagrożenie | Rezonans, średni | Rezonans, dobry | Strzelec, średni | Strzelec, dobry | Ostrze, średni | Ostrze, dobry |
| :------------------ | ---------------: | --------------: | ---------------: | --------------: | -------------: | ------------: |
| 1 / Z0              |        60% → 60% |       50% → 60% |         50% → 0% |       70% → 50% |      70% → 30% |     60% → 70% |
| 5 / Z1              |        90% → 30% |       80% → 80% |        40% → 40% |       70% → 80% |      90% → 60% |    100% → 80% |
| 10 / Z2             |        90% → 90% |      90% → 100% |       100% → 70% |       60% → 80% |     100% → 90% |    100% → 80% |
| 15 / Z4             |       100% → 80% |      100% → 60% |        80% → 60% |      100% → 80% |      90% → 90% |    100% → 90% |
| 20 / Z6             |      100% → 100% |       90% → 90% |        80% → 30% |       70% → 70% |     100% → 80% |    100% → 90% |
| 25 / Z8             |       100% → 90% |     100% → 100% |        60% → 60% |       60% → 70% |    100% → 100% |     90% → 80% |
| 30 / Z10            |       90% → 100% |      100% → 80% |        60% → 50% |       60% → 70% |      80% → 90% |     80% → 90% |
| **Razem**           |    **90% → 79%** |   **87% → 81%** |    **67% → 44%** |   **70% → 71%** |  **90% → 77%** | **90% → 83%** |

### Zwykły pokój według ścieżek, przed → po

| Poziom / zagrożenie | Rezonans: czas [s] | Strzelec: czas [s] | Ostrze: czas [s] | Rezonans: obrażenia [% zdrowia] | Strzelec: obrażenia [% zdrowia] | Ostrze: obrażenia [% zdrowia] |
| :------------------ | -----------------: | -----------------: | ---------------: | ------------------------------: | ------------------------------: | ----------------------------: |
| 1 / Z0              |            33 → 29 |            39 → 33 |          21 → 21 |                          6 → 14 |                          9 → 19 |                        5 → 15 |
| 5 / Z1              |            34 → 27 |            42 → 35 |          27 → 23 |                          3 → 15 |                         10 → 27 |                        7 → 27 |
| 10 / Z2             |            32 → 24 |            41 → 37 |          24 → 31 |                          5 → 15 |                         11 → 36 |                       10 → 48 |
| 15 / Z4             |            27 → 25 |            48 → 44 |          30 → 33 |                          4 → 21 |                         21 → 74 |                        9 → 40 |
| 20 / Z6             |            33 → 26 |            63 → 43 |          29 → 33 |                          4 → 19 |                         21 → 73 |                       14 → 58 |
| 25 / Z8             |            32 → 27 |            57 → 38 |          35 → 33 |                          7 → 22 |                         35 → 52 |                       18 → 53 |
| 30 / Z10            |            32 → 29 |            55 → 36 |          44 → 34 |                          7 → 20 |                         38 → 55 |                       22 → 55 |

Czas pokoju liczy też pokoje, w których bot zginął.

### Czas przeżycia: długość runu do śmierci albo wygranej [s], przed → po

| Poziom / zagrożenie |  Rezonans |  Strzelec |    Ostrze |
| :------------------ | --------: | --------: | --------: |
| 1 / Z0              | 226 → 191 | 267 → 180 | 154 → 150 |
| 5 / Z1              | 213 → 153 | 246 → 191 | 184 → 166 |
| 10 / Z2             | 199 → 163 | 264 → 224 | 170 → 210 |
| 15 / Z4             | 182 → 157 | 310 → 265 | 201 → 226 |
| 20 / Z6             | 209 → 185 | 389 → 228 | 198 → 230 |
| 25 / Z8             | 210 → 188 | 352 → 222 | 228 → 233 |
| 30 / Z10            | 207 → 199 | 312 → 200 | 279 → 245 |

### Presja w pokoju, przed → po

| Poziom / zagrożenie | Wrogowie łącznie | Naraz: średnio | Naraz: szczyt | Czas bez kontaktu | Najgorsza sekunda, 95. centyl | Największy cios, 95. centyl / maksimum |
| :------------------ | ---------------: | -------------: | ------------: | ----------------: | ----------------------------: | -------------------------------------: |
| 1 / Z0              |       6,3 → 14,4 |      1,0 → 2,5 |     2,9 → 6,3 |         75% → 53% |                     29% → 32% |                  16% / 51% → 28% / 48% |
| 5 / Z1              |       6,9 → 17,3 |      1,0 → 3,1 |     3,1 → 7,2 |         82% → 52% |                     26% → 34% |                  22% / 55% → 31% / 52% |
| 10 / Z2             |       7,2 → 20,2 |      1,0 → 3,3 |     3,1 → 7,7 |         78% → 49% |                     32% → 39% |                  30% / 50% → 33% / 52% |
| 15 / Z4             |       8,8 → 22,5 |      1,2 → 3,7 |     3,6 → 8,6 |         72% → 42% |                     35% → 42% |                  19% / 63% → 39% / 52% |
| 20 / Z6             |      10,3 → 25,6 |      1,3 → 3,9 |     4,0 → 9,0 |         73% → 38% |                     38% → 45% |                  30% / 56% → 40% / 54% |
| 25 / Z8             |      11,2 → 27,2 |      1,4 → 3,9 |     4,3 → 8,9 |         72% → 42% |                     45% → 46% |                  41% / 76% → 42% / 56% |
| 30 / Z10            |      12,4 → 28,7 |      1,5 → 4,2 |     4,7 → 9,4 |         69% → 41% |                     49% → 51% |                  44% / 77% → 47% / 63% |

### Bossowie wymuszeni (poziomy 1, 15, 30), przed → po

| Boss  |   Walki | Wygrane walki | Czas [s] | Obrażenia [% zdrowia] |
| :---- | ------: | ------------: | -------: | --------------------: |
| boss1 | 14 → 16 |    100% → 94% |  37 → 36 |               31 → 52 |
| boss2 | 14 → 16 |     86% → 81% |  45 → 41 |               30 → 47 |
| boss3 | 14 → 16 |     71% → 50% |  23 → 28 |              69 → 118 |
| boss4 | 14 → 16 |     86% → 81% |  14 → 22 |               45 → 72 |
| boss5 | 14 → 16 |     50% → 50% |  30 → 31 |             113 → 130 |
| boss6 | 14 → 16 |     71% → 75% |  22 → 29 |              97 → 102 |
