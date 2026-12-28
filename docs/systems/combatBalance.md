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

Cztery stany, zawsze `hard`, z ekwipunkiem typowym dla poziomu, te same ścieżki, umiejętności, sektory i seedy (300 runów na stan, poziomy 1, 10, 20, 25, 30). Jedna komórka tabeli wygranych to 10 runów, więc jej rozrzut sięga ±15 punktów (jedno odchylenie).

- **Pierwotnie**: gra z commita 5fa8e4be, 420 runów bez ekwipunku, poziomy 1–30.
- **Przed taktyką**: strojenie z 27 XII rano, przed ruchami z klipów, rolami oddziału i morale.
- **Po taktyce**: z nową taktyką, bez korekty liczb.
- **Teraz**: na main z poprawkami strzelców (PR 142) i trafieniami w hełm (PR 144), po korekcie opisanej niżej.

### Cele a wynik

W nawiasach kolejno Rezonans, Strzelec, Ostrze. Cel 5–15 mierzy tu poziom 10.

| Cel                                                        |        Pierwotnie |       Przed taktyką |          Po taktyce |               Teraz |                                                Ocena |
| :--------------------------------------------------------- | ----------------: | ------------------: | ------------------: | ------------------: | ---------------------------------------------------: |
| Poziom 1, średni: 15–35% wygranych                         |               60% |    37% (40, 10, 60) |    47% (40, 40, 60) |    37% (30, 25, 55) |                      2 punkty nad celem, w rozrzucie |
| Poziom 1, dobry: 55–75%                                    |               60% |    60% (60, 50, 70) |    70% (60, 80, 70) |    62% (70, 55, 60) |                                            spełniony |
| Poziom 10, średni: 35–70%                                  |               87% |    80% (90, 60, 90) |   93% (90, 90, 100) |    57% (80, 40, 50) |                                            spełniony |
| Poziom 10, dobry: 70–95%                                   |               89% |    77% (80, 60, 90) |    83% (90, 80, 80) |    77% (80, 80, 70) |                                            spełniony |
| Poziomy 20–30, średni: 30–70%                              |               86% |    68% (90, 57, 57) |    79% (97, 63, 77) |    70% (93, 50, 67) |             spełniony łącznie; **Rezonans za łatwy** |
| Poziomy 20–30, dobry: 55–85%                               |               83% |    78% (90, 73, 70) |    83% (90, 77, 83) |    80% (90, 77, 73) |                                            spełniony |
| Różnica ścieżek do ok. 25 punktów, średni (1 / 10 / 20–30) |             20–33 |        50 / 30 / 33 |        20 / 10 / 34 |        30 / 40 / 43 |                   **niespełniony**: Rezonans odstaje |
| Obrażenia na pokój 15–40%                                  |             3–38% |              13–73% |              11–65% |              14–80% | **niespełniony** dla Strzelca i Ostrza od poziomu 10 |
| Najgorsza sekunda, 95. centyl do 60%                       |            26–49% |              32–48% |              32–47% |              32–50% |                                            spełniony |
| Cios zwykłego wroga do 30% (Z10 do 45%), 95. centyl        |            16–44% |              32–46% |              29–43% |              27–44% |        na granicy, pojedyncze ciosy przekraczają cel |
| Trafienia bez sygnału poniżej 0,1 na pokój                 |             0,006 |               0,019 |               0,016 |               0,014 |                                            spełniony |
| Czas bez kontaktu do 55%                                   |            69–82% |              40–54% |              40–54% |              39–52% |                                            spełniony |
| Najdłuższa przerwa do 12 s, 95. centyl                     |            12,8 s |               6,9 s |               6,7 s |               6,8 s |                                            spełniony |
| Naraz średnio ponad 2,5, szczyt 6–9                        | 1,0–1,5 / 2,9–4,7 |   2,6–4,1 / 6,3–9,3 |   2,5–4,2 / 6,4–9,5 |   2,6–4,3 / 6,3–9,5 |                       spełniony, od Z6 lekko powyżej |
| Walka z bossem 25–90 s, na poziomach 1 / 10 / 20 / 30      |                 – | 25 / 21 / 25 / 34 s | 22 / 17 / 27 / 36 s | 24 / 23 / 27 / 32 s |           spełniony od Z6, niżej **lekko pod celem** |

Wynik „teraz” poziomu 1 to osobna seria 10 seedów (120 runów). Bot zawyża Rezonans i Ostrze, a zaniża Strzelca ([bot.md](bot.md)), więc różnicę ścieżek trzeba potwierdzić ręczną grą.

### Co zmieniła taktyka oddziału

Licznik w kodzie strzelców, wszystkie archetypy razem. „Przed” i „po taktyce” to 96 runów na stan, dwie ostatnie kolumny to pełne 300 runów.

| Na minutę życia strzelca z celem                | Przed taktyką | Po taktyce | Main z PR 142 i 144 | Teraz |
| :---------------------------------------------- | ------------: | ---------: | ------------------: | ----: |
| Zapowiedzi strzału                              |          17,8 |       13,4 |                16,2 |  16,5 |
| Serie                                           |           7,7 |        4,7 |                 7,1 |   7,9 |
| Trafienia                                       |          1,35 |       1,03 |                1,39 |  1,89 |
| Zapowiedzi zakończone serią                     |           43% |        35% |                 44% |   48% |
| Przerwane mimo linii strzału, na 100 zapowiedzi |           7,5 |       10,6 |                10,0 |   1,5 |
| Trafienia na strzał                             |         13,0% |      11,2% |               12,8% | 14,4% |
| Obrażenia na pokój [% zdrowia]                  |          10,1 |        8,2 |                 9,4 |  15,4 |
| Czas w osłonie                                  |           35% |        13% |                 23% |   23% |
| Czas w odwrocie lub wahaniu                     |             – |        23% |                  9% |    9% |

- **Odwrót** zabrał po nowej taktyce najwięcej: 23% czasu, także strzelcom siedzącym już za osłoną. Naprawił to PR 142: osłona zostaje, a między odwrotami jest 12 s przerwy ([enemies.md](enemies.md)).
- **Przerwane zapowiedzi**: trasa do gracza odrywała strzelca od celowania, choć miał linię strzału. To osobny, starszy błąd. Jego naprawa daje na tych samych 300 runach +0,54 trafienia na minutę (przedział 95%: 0,34–0,73) i +4,2 punktu obrażeń na pokój (2,7–5,7).
- **Nowe wyloty luf i pozy** nie szkodzą: „lufa w ścianie” przerywa ok. 2 zapowiedzi na 100 zamiast 4.
- **GOLIAT** walczy tak samo: 13,2 → 12,5 trafienia na minutę i 62% zdrowia na walkę w obu stanach. 15 i 8 śmierci to rozrzut (50 i 53 walki).
- **Szeregowa elita**: próba, w której śmierć jednego z kilku Strażników Helixu nie płoszy oddziału, po PR 142 nie zmieniła niczego uchwytnego (−0,04 trafienia na minutę, przedział od −0,13 do +0,05), więc jej nie ma.

Wygrane bez korekty zagrożenia i z nią (średni / dobry):

| Poziom | Main z PR 142 i 144 | Z naprawą zapowiedzi | Teraz, z korektą zagrożenia |
| :----- | ------------------: | -------------------: | --------------------------: |
| 10     |           93% / 90% |            83% / 90% |                   57% / 77% |
| 20–30  |           72% / 87% |            72% / 82% |                   70% / 80% |

Dlatego Z1–Z10 mają większe fale, więcej jednoczesnych ataków wręcz, trochę więcej obrażeń oraz twardszych bossów na Z1–Z6 ([threat.md](threat.md)). Liczby dobrane przed PR 142 pasują też po nim, więc się nie zmieniły. Z0 zostaje bez zmian. Dodatkowy token strzału na Z6–Z10 odpadł w próbie sprzed PR 142: średni Strzelec spadał do 19%.

### Co zmieniono wcześniej i dlaczego

- **Zdrowie bossów rośnie z zagrożeniem mocniej niż zdrowie zwykłych wrogów**, bo walki na poziomach 20–30 trwały poniżej 25 s.
- **Blaster zadaje 28 zamiast 26** ([weapons.md](weapons.md)): Strzelec na poziomie 1 nie wygrywał wcale. Lind z misji M13 ma przez to 3400 zamiast 3150 zdrowia.

Rezonans zostaje za łatwy świadomie. Próby na poziomach 20–30 (średni bot, 30 runów na ścieżkę w próbie, wszystkie sprzed nowej taktyki wrogów) nie wskazały jednej zepsutej liczby:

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

Postoje dłuższe niż 6 s: 355 na 1677 pokoi przed taktyką, 284 na 1728 po niej, 336 na 1672 teraz. Żaden run nie skończył się po czasie (420 s).

Pomiary wykryły cztery blokady na 420 s i wszystkie są usunięte: Pająk lądował na rampie run7 pod posadzką i spadał bez końca; Złomiarz (boss2) klinował się między skrzyniami; drony wezwane w ciasnym miejscu pojawiały się na dachu run21 (wszystkie trzy: [enemies.md](enemies.md)); bot nie umiał przejść przez minę leżącą na jedynych schodach run2.

### Start nowego gracza

Nowy zapis, poziom 1, pierwszy pokój runu, gracz stoi bez ruchu i nie walczy (168 runów, oba sektory).

| Odcinek                               |   Mediana | 10. centyl | Minimum |
| :------------------------------------ | --------: | ---------: | ------: |
| Pierwszy kontakt → śmierć             | 8,0–8,4 s |      5,6 s |   4,0 s |
| Pierwszy kontakt → pierwsze trafienie | 3,2–3,5 s |  1,2–1,4 s |   0,8 s |
| Pierwsze trafienie → śmierć           | 4,6–5,2 s |  2,9–3,0 s |   2,4 s |

Najszybsze zgony to pięć ciosów po 20 od dwóch wrogów wręcz na zmianę, nie salwa kilku strzelców. Cel „nikt nie ginie z pełnego zdrowia, zanim zdąży zareagować” jest spełniony; pilnuje go test w `tests/unit/fighterBot.test.ts`. Po nowej taktyce (48 runów, przed PR 142) mediana od pierwszego trafienia do śmierci to 5,1 s, minimum 1,8 s.

### Sektory

Bulwar jest drugim aktem. Budżet fal ma o 11% mniejszy niż Kurogane, bo jego wrogowie są groźniejsi. Obrażenia i ścieżki: po taktyce → teraz.

| Sektor   | Przed taktyką | Po taktyce | Teraz | Obrażenia na pokój | Rezonans | Strzelec |   Ostrze |
| :------- | ------------: | ---------: | ----: | -----------------: | -------: | -------: | -------: |
| Kurogane |           74% |        81% |   71% |           32 → 40% | 88 → 84% | 78 → 62% | 76 → 68% |
| Bulwar   |           64% |        75% |   63% |           30 → 42% | 80 → 78% | 64 → 52% | 82 → 60% |

### Błyskawica: 50 obrażeń i −45% na przeskok → 60 i −70%

Słabszy pierwszy cel oblewał bramkę F2 ([balance.md](../balance.md)) na pięciu opancerzonych wrogach. Teraz pojedynczy cel dostaje o 20% więcej, a cztery cele razem o 16% mniej. Pomiar: Rezonans, oba sektory, te same seedy. Zestaw bota na poziomie 1 nie ma jeszcze Błyskawicy, więc tam wynik jest identyczny.

| Poziomy | Bot    | Wygrane przed |  Wygrane po | Obrażenia na pokój | Czas pokoju [s] |
| :------ | :----- | ------------: | ----------: | -----------------: | --------------: |
| 1       | średni |    60% (6/10) |  60% (6/10) |          17% → 17% |         31 → 31 |
| 1       | dobry  |    60% (6/10) |  60% (6/10) |          12% → 12% |         28 → 28 |
| 20–30   | średni |   90% (27/30) | 97% (29/30) |          24% → 21% |         27 → 27 |
| 20–30   | dobry  |   87% (26/30) | 90% (27/30) |          19% → 20% |         27 → 28 |

### Wygrane runy, przed taktyką → po taktyce → teraz

| Poziom / zagrożenie |    Rezonans, średni |     Rezonans, dobry |    Strzelec, średni |     Strzelec, dobry |      Ostrze, średni |       Ostrze, dobry |
| :------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: |
| 1 / Z0              |     40% → 40% → 30% |     60% → 60% → 70% |     10% → 40% → 10% |     50% → 80% → 60% |     60% → 60% → 50% |     70% → 70% → 50% |
| 10 / Z2             |     90% → 90% → 80% |     80% → 90% → 80% |     60% → 90% → 40% |     60% → 80% → 80% |    90% → 100% → 50% |     90% → 80% → 70% |
| 20 / Z6             |   90% → 100% → 100% |    80% → 90% → 100% |     60% → 60% → 50% |     60% → 80% → 90% |    70% → 100% → 90% |     90% → 90% → 80% |
| 25 / Z8             |  100% → 100% → 100% |    100% → 90% → 90% |     60% → 70% → 50% |     70% → 60% → 80% |     50% → 90% → 60% |     60% → 80% → 60% |
| 30 / Z10            |     80% → 90% → 80% |     90% → 90% → 80% |     50% → 60% → 50% |     90% → 90% → 60% |     50% → 40% → 50% |     60% → 80% → 80% |
| **Razem**           | **80% → 84% → 78%** | **82% → 84% → 84%** | **48% → 64% → 40%** | **66% → 78% → 74%** | **64% → 78% → 60%** | **74% → 80% → 68%** |

### Zwykły pokój według ścieżek, po taktyce → teraz

| Poziom / zagrożenie | Rezonans: czas [s] | Strzelec: czas [s] | Ostrze: czas [s] | Rezonans: obrażenia [% zdrowia] | Strzelec: obrażenia [% zdrowia] | Ostrze: obrażenia [% zdrowia] |
| :------------------ | -----------------: | -----------------: | ---------------: | ------------------------------: | ------------------------------: | ----------------------------: |
| 1 / Z0              |            31 → 29 |            37 → 34 |          21 → 21 |                         12 → 14 |                         15 → 18 |                       16 → 19 |
| 10 / Z2             |            25 → 25 |            42 → 41 |          28 → 29 |                         11 → 16 |                         27 → 43 |                       39 → 53 |
| 20 / Z6             |            28 → 28 |            48 → 49 |          34 → 35 |                         14 → 19 |                         65 → 80 |                       47 → 62 |
| 25 / Z8             |            27 → 29 |            39 → 42 |          33 → 35 |                         14 → 21 |                         46 → 57 |                       42 → 60 |
| 30 / Z10            |            30 → 30 |            43 → 40 |          35 → 35 |                         23 → 26 |                         47 → 58 |                       47 → 66 |

Czas pokoju liczy też pokoje, w których bot zginął.

### Czas przeżycia: długość runu do śmierci albo wygranej [s], po taktyce → teraz

| Poziom / zagrożenie |  Rezonans |  Strzelec |    Ostrze |
| :------------------ | --------: | --------: | --------: |
| 1 / Z0              | 212 → 169 | 231 → 200 | 150 → 147 |
| 10 / Z2             | 165 → 159 | 264 → 231 | 196 → 208 |
| 20 / Z6             | 196 → 195 | 292 → 290 | 240 → 248 |
| 25 / Z8             | 188 → 192 | 228 → 259 | 238 → 243 |
| 30 / Z10            | 212 → 204 | 296 → 232 | 254 → 258 |

### Presja w pokoju, po taktyce → teraz

| Poziom / zagrożenie | Wrogowie łącznie | Naraz: średnio | Naraz: szczyt | Czas bez kontaktu | Najdłuższa przerwa, 95. centyl | Najgorsza sekunda, 95. centyl | Największy cios, 95. centyl / maksimum |
| :------------------ | ---------------: | -------------: | ------------: | ----------------: | -----------------------------: | ----------------------------: | -------------------------------------: |
| 1 / Z0              |      14,5 → 14,4 |      2,5 → 2,6 |     6,4 → 6,3 |         54% → 52% |                  8,3 s → 8,2 s |                     32% → 32% |                  29% / 52% → 27% / 40% |
| 10 / Z2             |      20,3 → 21,2 |      3,3 → 3,3 |     7,9 → 7,9 |         48% → 45% |                  6,7 s → 5,7 s |                     36% → 38% |                  32% / 46% → 35% / 50% |
| 20 / Z6             |      25,8 → 27,0 |      4,0 → 4,1 |     9,1 → 9,3 |         40% → 39% |                  6,1 s → 5,6 s |                     45% → 43% |                  38% / 51% → 39% / 64% |
| 25 / Z8             |      27,0 → 28,6 |      4,0 → 4,1 |     9,1 → 9,1 |         42% → 41% |                  6,1 s → 7,1 s |                     47% → 47% |                  40% / 58% → 42% / 60% |
| 30 / Z10            |      28,8 → 30,0 |      4,2 → 4,3 |     9,5 → 9,5 |         43% → 41% |                  6,4 s → 6,6 s |                     47% → 50% |                  43% / 56% → 44% / 59% |

### Bossowie wymuszeni (poziomy 1, 15, 30), przed → teraz z ekwipunkiem typowym

| Boss  |   Walki | Wygrane walki | Czas [s] | Obrażenia [% zdrowia] |
| :---- | ------: | ------------: | -------: | --------------------: |
| boss1 | 16 → 13 |     94% → 92% |  36 → 30 |               52 → 47 |
| boss2 | 16 → 13 |     81% → 85% |  41 → 84 |               47 → 65 |
| boss3 | 16 → 13 |     50% → 46% |  28 → 30 |              118 → 99 |
| boss4 | 16 → 13 |     81% → 92% |  22 → 25 |               72 → 58 |
| boss5 | 16 → 13 |     50% → 54% |  31 → 35 |             130 → 127 |
| boss6 | 16 → 13 |     75% → 69% |  29 → 30 |             102 → 118 |

Średni czas boss2 zawyża jedna walka przerwana po 420 s (blokada Złomiarza, usunięta po pomiarze). Pomiar pochodzi sprzed nowej taktyki i sprzed podniesienia zdrowia bossów na Z1–Z6.
