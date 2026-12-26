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

Stan „przed” to gra z commita 5fa8e4be, stan „po” to dane z 98c7bb30. Oba przeszedł ten sam bot na `hard`: 420 runów na stan (7 poziomów, 3 ścieżki, 2 umiejętności, 2 sektory, 5 seedów) i 108 runów z wymuszonym bossem. Jedna komórka tabeli wygranych to 10 runów, więc jej rozrzut sięga ±15 punktów (jedno odchylenie). Zdrowie bossa Lind, fale misji i stawka NOX zmieniły się później i nie wpływają na run.

### Cele a wynik

| Cel                                        | Przed             | Po                                                          | Ocena                                                   |
| :----------------------------------------- | :---------------- | :---------------------------------------------------------- | :------------------------------------------------------ |
| Poziom 1, średni: 15–35% wygranych         | 60%               | 20% (Rezonans 10, Strzelec 10, Ostrze 40)                   | spełniony łącznie                                       |
| Poziom 1, dobry: 55–75%                    | 60%               | 53% (Rezonans 70, Strzelec 30, Ostrze 60)                   | na granicy, Strzelec za nisko                           |
| Poziomy 5–15, średni: 35–70%               | 87%               | 66% (73, 63, 60)                                            | spełniony                                               |
| Poziomy 5–15, dobry: 70–95%                | 89%               | 87% (90, 83, 87)                                            | spełniony                                               |
| Poziomy 20–30, średni: 30–70%              | 86%               | 71% (87, 43, 83)                                            | łącznie na granicy; Rezonans i Ostrze nadal za łatwe    |
| Poziomy 20–30, dobry: 55–85%               | 83%               | 77% (87, 60, 83)                                            | spełniony, Rezonans na granicy                          |
| Różnica ścieżek do ok. 25 punktów          | 20–33             | 7–13 na poziomach 5–15; 30–40 na poziomie 1; 27–43 na 20–30 | **niespełniony** na poziomie 1 i na 20–30               |
| Obrażenia na pokój 15–40%                  | 3–38%             | Rezonans 13–25%, Strzelec 20–77%, Ostrze 17–60%             | **niespełniony** dla Strzelca i Ostrza od poziomu 15    |
| Najgorsza sekunda, 95. centyl do 60%       | 26–49%            | 32–49%                                                      | spełniony                                               |
| Cios zwykłego wroga do 30% (Z10 do 45%)    | 95. centyl 16–44% | 95. centyl 28–44%, maksimum 35–64%                          | 95. centyl spełniony, pojedyncze ciosy przekraczają cel |
| Trafienia bez sygnału poniżej 0,1 na pokój | 0,006             | 0,017                                                       | spełniony                                               |
| Czas bez kontaktu do 55%                   | 69–82%            | 38–52%                                                      | spełniony                                               |
| Najdłuższa przerwa do 12 s, 95. centyl     | 12,8 s            | 6,7 s                                                       | spełniony                                               |
| Naraz średnio ponad 2,5, szczyt 6–9        | 1,0–1,5 / 2,9–4,7 | 2,6–4,2 / 6,4–9,5                                           | spełniony, na Z10 lekko powyżej                         |
| Walka z bossem 25–90 s                     | 14–45 s           | 24–44 s (wymuszeni)                                         | na dolnej granicy                                       |

Ostrze i Rezonans wypadają u bota lepiej, a Strzelec gorzej niż u człowieka ([bot.md](bot.md)), więc różnicę ścieżek trzeba potwierdzić ręczną grą, zanim liczby zmienią się po raz kolejny.

Postoje wrogów dłuższe niż 6 s: 674 na 2415 pokoi przed, 457 na 2353 po; najdłuższy 411 s przed i 122 s po (gniazdo roju na run27, 2 m od gracza). Runów przerwanych po 420 s: 19 przed, 0 po.

### Wygrane runy, przed → po

| Poziom / zagrożenie | Rezonans, średni | Rezonans, dobry | Strzelec, średni | Strzelec, dobry | Ostrze, średni | Ostrze, dobry |
| :------------------ | ---------------: | --------------: | ---------------: | --------------: | -------------: | ------------: |
| 1 / Z0              |        60% → 10% |       50% → 70% |        50% → 10% |       70% → 30% |      70% → 40% |     60% → 60% |
| 5 / Z1              |        90% → 60% |       80% → 80% |        40% → 30% |       70% → 80% |      90% → 40% |    100% → 70% |
| 10 / Z2             |        90% → 80% |       90% → 90% |       100% → 90% |      60% → 100% |     100% → 70% |    100% → 90% |
| 15 / Z4             |       100% → 80% |     100% → 100% |        80% → 70% |      100% → 70% |      90% → 70% |   100% → 100% |
| 20 / Z6             |       100% → 80% |       90% → 70% |        80% → 60% |       70% → 60% |     100% → 90% |    100% → 90% |
| 25 / Z8             |       100% → 90% |      100% → 90% |        60% → 40% |       60% → 50% |     100% → 90% |     90% → 80% |
| 30 / Z10            |        90% → 90% |     100% → 100% |        60% → 30% |       60% → 70% |      80% → 70% |     80% → 80% |
| **Razem**           |    **90% → 70%** |   **87% → 86%** |    **67% → 47%** |   **70% → 66%** |  **90% → 67%** | **90% → 81%** |

### Zwykły pokój według ścieżek, przed → po

| Poziom / zagrożenie | Rezonans: czas [s] | Strzelec: czas [s] | Ostrze: czas [s] | Rezonans: obrażenia [% zdrowia] | Strzelec: obrażenia [% zdrowia] | Ostrze: obrażenia [% zdrowia] |
| :------------------ | -----------------: | -----------------: | ---------------: | ------------------------------: | ------------------------------: | ----------------------------: |
| 1 / Z0              |            33 → 32 |            39 → 37 |          21 → 22 |                          6 → 17 |                          9 → 20 |                        5 → 17 |
| 5 / Z1              |            34 → 24 |            42 → 39 |          27 → 24 |                          3 → 13 |                         10 → 29 |                        7 → 25 |
| 10 / Z2             |            32 → 24 |            41 → 41 |          24 → 30 |                          5 → 13 |                         11 → 33 |                       10 → 51 |
| 15 / Z4             |            27 → 24 |            48 → 44 |          30 → 30 |                          4 → 15 |                         21 → 62 |                        9 → 48 |
| 20 / Z6             |            33 → 27 |            63 → 47 |          29 → 33 |                          4 → 18 |                         21 → 77 |                       14 → 60 |
| 25 / Z8             |            32 → 28 |            57 → 39 |          35 → 33 |                          7 → 20 |                         35 → 55 |                       18 → 55 |
| 30 / Z10            |            32 → 29 |            55 → 38 |          44 → 35 |                          7 → 25 |                         38 → 59 |                       22 → 55 |

Czas pokoju liczy też pokoje, w których bot zginął.

### Czas przeżycia: długość runu do śmierci albo wygranej [s], przed → po

| Poziom / zagrożenie |  Rezonans |  Strzelec |    Ostrze |
| :------------------ | --------: | --------: | --------: |
| 1 / Z0              | 226 → 191 | 267 → 205 | 154 → 151 |
| 5 / Z1              | 213 → 158 | 246 → 206 | 184 → 159 |
| 10 / Z2             | 199 → 162 | 264 → 263 | 170 → 211 |
| 15 / Z4             | 182 → 167 | 310 → 281 | 201 → 211 |
| 20 / Z6             | 209 → 185 | 389 → 255 | 198 → 233 |
| 25 / Z8             | 210 → 182 | 352 → 228 | 228 → 230 |
| 30 / Z10            | 207 → 199 | 312 → 226 | 279 → 246 |

### Presja w pokoju, przed → po

| Poziom / zagrożenie | Wrogowie łącznie | Naraz: średnio | Naraz: szczyt | Czas bez kontaktu | Najgorsza sekunda, 95. centyl | Największy cios, 95. centyl / maksimum |
| :------------------ | ---------------: | -------------: | ------------: | ----------------: | ----------------------------: | -------------------------------------: |
| 1 / Z0              |       6,3 → 14,5 |      1,0 → 2,6 |     2,9 → 6,4 |         75% → 52% |                     29% → 32% |                  16% / 51% → 28% / 35% |
| 5 / Z1              |       6,9 → 17,3 |      1,0 → 3,1 |     3,1 → 7,1 |         82% → 50% |                     26% → 34% |                  22% / 55% → 29% / 45% |
| 10 / Z2             |       7,2 → 20,4 |      1,0 → 3,3 |     3,1 → 7,8 |         78% → 46% |                     32% → 38% |                  30% / 50% → 33% / 43% |
| 15 / Z4             |       8,8 → 22,5 |      1,2 → 3,7 |     3,6 → 8,5 |         72% → 41% |                     35% → 46% |                  19% / 63% → 38% / 55% |
| 20 / Z6             |      10,3 → 25,7 |      1,3 → 3,9 |     4,0 → 9,0 |         73% → 38% |                     38% → 43% |                  30% / 56% → 40% / 52% |
| 25 / Z8             |      11,2 → 27,0 |      1,4 → 4,1 |     4,3 → 9,2 |         72% → 41% |                     45% → 46% |                  41% / 76% → 42% / 62% |
| 30 / Z10            |      12,4 → 28,7 |      1,5 → 4,2 |     4,7 → 9,5 |         69% → 41% |                     49% → 49% |                  44% / 77% → 44% / 64% |

### Bossowie wymuszeni (poziomy 1, 15, 30), przed → po

| Boss  |   Walki | Wygrane walki | Czas [s] | Obrażenia [% zdrowia] |
| :---- | ------: | ------------: | -------: | --------------------: |
| boss1 | 14 → 14 |    100% → 93% |  37 → 36 |               31 → 48 |
| boss2 | 14 → 14 |     86% → 79% |  45 → 44 |               30 → 47 |
| boss3 | 14 → 14 |     71% → 50% |  23 → 34 |              69 → 114 |
| boss4 | 14 → 14 |     86% → 86% |  14 → 24 |               45 → 67 |
| boss5 | 14 → 14 |     50% → 36% |  30 → 28 |             113 → 115 |
| boss6 | 14 → 14 |     71% → 79% |  22 → 26 |               97 → 98 |
