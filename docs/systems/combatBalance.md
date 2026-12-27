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
- **Teraz**: po naprawach i korekcie zagrożenia opisanych niżej.

### Cele a wynik

W nawiasach kolejno Rezonans, Strzelec, Ostrze. Cel 5–15 mierzy tu poziom 10.

| Cel                                                        |        Pierwotnie |       Przed taktyką |          Po taktyce |               Teraz |                                                Ocena |
| :--------------------------------------------------------- | ----------------: | ------------------: | ------------------: | ------------------: | ---------------------------------------------------: |
| Poziom 1, średni: 15–35% wygranych                         |               60% |    37% (40, 10, 60) |    47% (40, 40, 60) |    37% (45, 15, 50) |                      2 punkty nad celem, w rozrzucie |
| Poziom 1, dobry: 55–75%                                    |               60% |    60% (60, 50, 70) |    70% (60, 80, 70) |    45% (45, 50, 40) |                 **10 punktów pod celem**, rozrzut ±6 |
| Poziom 10, średni: 35–70%                                  |               87% |    80% (90, 60, 90) |   93% (90, 90, 100) |    57% (90, 50, 30) |                                            spełniony |
| Poziom 10, dobry: 70–95%                                   |               89% |    77% (80, 60, 90) |    83% (90, 80, 80) |    77% (90, 60, 80) |                                            spełniony |
| Poziomy 20–30, średni: 30–70%                              |               86% |    68% (90, 57, 57) |    79% (97, 63, 77) |    63% (93, 47, 50) |             spełniony łącznie; **Rezonans za łatwy** |
| Poziomy 20–30, dobry: 55–85%                               |               83% |    78% (90, 73, 70) |    83% (90, 77, 83) |    78% (97, 67, 70) |                                            spełniony |
| Różnica ścieżek do ok. 25 punktów, średni (1 / 10 / 20–30) |             20–33 |        50 / 30 / 33 |        20 / 10 / 34 |        35 / 60 / 46 |                   **niespełniony**: Rezonans odstaje |
| Obrażenia na pokój 15–40%                                  |             3–38% |              13–73% |              11–65% |              14–81% | **niespełniony** dla Strzelca i Ostrza od poziomu 10 |
| Najgorsza sekunda, 95. centyl do 60%                       |            26–49% |              32–48% |              32–47% |              32–50% |                                            spełniony |
| Cios zwykłego wroga do 30% (Z10 do 45%), 95. centyl        |            16–44% |              32–46% |              29–43% |              28–45% |        na granicy, pojedyncze ciosy przekraczają cel |
| Trafienia bez sygnału poniżej 0,1 na pokój                 |             0,006 |               0,019 |               0,016 |               0,016 |                                            spełniony |
| Czas bez kontaktu do 55%                                   |            69–82% |              40–54% |              40–54% |              39–52% |                                            spełniony |
| Najdłuższa przerwa do 12 s, 95. centyl                     |            12,8 s |               6,9 s |               6,7 s |               6,5 s |                                            spełniony |
| Naraz średnio ponad 2,5, szczyt 6–9                        | 1,0–1,5 / 2,9–4,7 |   2,6–4,1 / 6,3–9,3 |   2,5–4,2 / 6,4–9,5 |   2,5–4,4 / 6,3–9,7 |                       spełniony, od Z6 lekko powyżej |
| Walka z bossem 25–90 s, na poziomach 1 / 10 / 20 / 30      |                 – | 25 / 21 / 25 / 34 s | 22 / 17 / 27 / 36 s | 23 / 20 / 28 / 37 s |           spełniony od Z6, niżej **lekko pod celem** |

Wynik „teraz” poziomu 1 to osobna seria 10 seedów (120 runów). Bot zawyża Rezonans i Ostrze, a zaniża Strzelca ([bot.md](bot.md)), więc różnicę ścieżek trzeba potwierdzić ręczną grą.

### Co zmieniła taktyka oddziału

Licznik w kodzie strzelców, te same seedy przed i po (96 runów na stan), „teraz” z pełnego pomiaru. Wszystkie archetypy strzelców razem.

| Na minutę życia strzelca z celem                | Przed taktyką | Po taktyce | Teraz |
| :---------------------------------------------- | ------------: | ---------: | ----: |
| Zapowiedzi strzału                              |          17,8 |       13,4 |  15,8 |
| Serie                                           |           7,7 |        4,7 |   6,7 |
| Trafienia                                       |          1,35 |       1,03 |  1,78 |
| Zapowiedzi zakończone serią                     |           43% |        35% |   42% |
| Przerwane mimo linii strzału, na 100 zapowiedzi |           7,5 |       10,6 |   1,4 |
| Trafienia na strzał                             |         13,0% |      11,2% | 13,4% |
| Obrażenia na pokój [% zdrowia]                  |          10,1 |        8,2 |  13,6 |
| Czas w osłonie                                  |           35% |        13% |   17% |

Podział czasu strzelców na role (po taktyce → teraz): bez roli 43 → 48%, `hold` 15 → 17%, `suppress` 12 → 16%, obejście 6 → 7%, odwrót i wahanie 23 → 12%.

- **Odwrót** zabrał najwięcej: 23% czasu, a zapowiedzi ubyło 25%. Strażnik Helixu ma w danych `elite`, a chodzi grupami, więc śmierć każdego z nich liczyła się jak śmierć dowódcy i płoszyła cały oddział, czasem raz za razem. Teraz płoszy śmierć ostatniego takiego wroga, a po odwrocie obowiązuje 12 s przerwy ([enemies.md](enemies.md)).
- **Przerwane zapowiedzi**: trasa do gracza odrywała strzelca od celowania, choć miał linię strzału. To starszy błąd, który nowa taktyka nasiliła.
- **Nowe wyloty luf i pozy** nie szkodzą: „lufa w ścianie” przerywa 2,2 zapowiedzi na 100 zamiast 4,0. Celność spada tylko przez rozrzut ognia zaporowego (140%), który jest zamierzony.
- **GOLIAT** walczy tak samo: 13,2 → 12,5 trafienia na minutę i 62% zdrowia na walkę w obu stanach. 15 i 8 śmierci to rozrzut (50 i 53 walki).

Same naprawy przywróciły obrażenia (39,9% zdrowia na pokój wobec 38,5% przed taktyką), ale średni bot dalej wygrywał 80% na poziomie 10 i 76% na 20–30. Dlatego Z1–Z10 dostały większe fale, więcej jednoczesnych ataków wręcz, trochę obrażeń oraz twardszych bossów na Z1–Z6 ([threat.md](threat.md)). Z0 się nie zmienił. Dodatkowy token strzału na Z6–Z10 odpadł w próbie: średni Strzelec spadał do 19%.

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

Postoje dłuższe niż 6 s: 355 na 1677 pokoi przed taktyką, 284 na 1728 po niej, 250 na 1684 teraz. Żaden run nie skończył się po czasie (420 s).

Pomiary wykryły cztery blokady na 420 s i wszystkie są usunięte: Pająk lądował na rampie run7 pod posadzką i spadał bez końca; Złomiarz (boss2) klinował się między skrzyniami; drony wezwane w ciasnym miejscu pojawiały się na dachu run21 (wszystkie trzy: [enemies.md](enemies.md)); bot nie umiał przejść przez minę leżącą na jedynych schodach run2.

### Start nowego gracza

Nowy zapis, poziom 1, pierwszy pokój runu, gracz stoi bez ruchu i nie walczy (168 runów, oba sektory).

| Odcinek                               |   Mediana | 10. centyl | Minimum |
| :------------------------------------ | --------: | ---------: | ------: |
| Pierwszy kontakt → śmierć             | 8,0–8,4 s |      5,6 s |   4,0 s |
| Pierwszy kontakt → pierwsze trafienie | 3,2–3,5 s |  1,2–1,4 s |   0,8 s |
| Pierwsze trafienie → śmierć           | 4,6–5,2 s |  2,9–3,0 s |   2,4 s |

Najszybsze zgony to pięć ciosów po 20 od dwóch wrogów wręcz na zmianę, nie salwa kilku strzelców. Cel „nikt nie ginie z pełnego zdrowia, zanim zdąży zareagować” jest spełniony; pilnuje go test w `tests/unit/fighterBot.test.ts`. Po nowej taktyce (48 runów) mediana od pierwszego trafienia do śmierci to 5,1 s, minimum 1,8 s.

### Sektory

Bulwar jest drugim aktem. Budżet fal ma o 11% mniejszy niż Kurogane, bo jego wrogowie są groźniejsi. Obrażenia i ścieżki: po taktyce → teraz.

| Sektor   | Przed taktyką | Po taktyce | Teraz | Obrażenia na pokój | Rezonans | Strzelec |   Ostrze |
| :------- | ------------: | ---------: | ----: | -----------------: | -------: | -------: | -------: |
| Kurogane |           74% |        81% |   66% |           32 → 39% | 88 → 90% | 78 → 56% | 76 → 52% |
| Bulwar   |           64% |        75% |   61% |           30 → 39% | 80 → 80% | 64 → 44% | 82 → 60% |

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
| 1 / Z0              |     40% → 40% → 50% |     60% → 60% → 50% |     10% → 40% → 10% |     50% → 80% → 40% |     60% → 60% → 50% |     70% → 70% → 40% |
| 10 / Z2             |     90% → 90% → 90% |     80% → 90% → 90% |     60% → 90% → 50% |     60% → 80% → 60% |    90% → 100% → 30% |     90% → 80% → 80% |
| 20 / Z6             |    90% → 100% → 90% |    80% → 90% → 100% |     60% → 60% → 30% |     60% → 80% → 70% |    70% → 100% → 50% |     90% → 90% → 80% |
| 25 / Z8             |  100% → 100% → 100% |   100% → 90% → 100% |     60% → 70% → 70% |     70% → 60% → 80% |     50% → 90% → 50% |     60% → 80% → 50% |
| 30 / Z10            |     80% → 90% → 90% |     90% → 90% → 90% |     50% → 60% → 40% |     90% → 90% → 50% |     50% → 40% → 50% |     60% → 80% → 80% |
| **Razem**           | **80% → 84% → 84%** | **82% → 84% → 86%** | **48% → 64% → 40%** | **66% → 78% → 60%** | **64% → 78% → 46%** | **74% → 80% → 66%** |

### Zwykły pokój według ścieżek, po taktyce → teraz

| Poziom / zagrożenie | Rezonans: czas [s] | Strzelec: czas [s] | Ostrze: czas [s] | Rezonans: obrażenia [% zdrowia] | Strzelec: obrażenia [% zdrowia] | Ostrze: obrażenia [% zdrowia] |
| :------------------ | -----------------: | -----------------: | ---------------: | ------------------------------: | ------------------------------: | ----------------------------: |
| 1 / Z0              |            31 → 30 |            37 → 34 |          21 → 20 |                         12 → 14 |                         15 → 18 |                       16 → 19 |
| 10 / Z2             |            25 → 25 |            42 → 41 |          28 → 29 |                         11 → 14 |                         27 → 36 |                       39 → 56 |
| 20 / Z6             |            28 → 27 |            48 → 49 |          34 → 35 |                         14 → 15 |                         65 → 81 |                       47 → 62 |
| 25 / Z8             |            27 → 28 |            39 → 41 |          33 → 34 |                         14 → 16 |                         46 → 53 |                       42 → 57 |
| 30 / Z10            |            30 → 30 |            43 → 40 |          35 → 36 |                         23 → 25 |                         47 → 60 |                       47 → 62 |

Czas pokoju liczy też pokoje, w których bot zginął.

### Czas przeżycia: długość runu do śmierci albo wygranej [s], po taktyce → teraz

| Poziom / zagrożenie |  Rezonans |  Strzelec |    Ostrze |
| :------------------ | --------: | --------: | --------: |
| 1 / Z0              | 212 → 198 | 231 → 190 | 150 → 135 |
| 10 / Z2             | 165 → 168 | 264 → 233 | 196 → 202 |
| 20 / Z6             | 196 → 190 | 292 → 260 | 240 → 248 |
| 25 / Z8             | 188 → 205 | 228 → 268 | 238 → 246 |
| 30 / Z10            | 212 → 203 | 296 → 253 | 254 → 263 |

### Presja w pokoju, po taktyce → teraz

| Poziom / zagrożenie | Wrogowie łącznie | Naraz: średnio | Naraz: szczyt | Czas bez kontaktu | Najdłuższa przerwa, 95. centyl | Najgorsza sekunda, 95. centyl | Największy cios, 95. centyl / maksimum |
| :------------------ | ---------------: | -------------: | ------------: | ----------------: | -----------------------------: | ----------------------------: | -------------------------------------: |
| 1 / Z0              |      14,5 → 14,3 |      2,5 → 2,5 |     6,4 → 6,3 |         54% → 52% |                  8,3 s → 7,8 s |                     32% → 32% |                  29% / 52% → 28% / 52% |
| 10 / Z2             |      20,3 → 21,3 |      3,3 → 3,3 |     7,9 → 7,8 |         48% → 47% |                  6,7 s → 6,6 s |                     36% → 43% |                  32% / 46% → 38% / 49% |
| 20 / Z6             |      25,8 → 26,8 |      4,0 → 4,1 |     9,1 → 9,1 |         40% → 39% |                  6,1 s → 5,8 s |                     45% → 48% |                  38% / 51% → 39% / 53% |
| 25 / Z8             |      27,0 → 28,7 |      4,0 → 4,2 |     9,1 → 9,2 |         42% → 41% |                  6,1 s → 6,2 s |                     47% → 50% |                  40% / 58% → 43% / 60% |
| 30 / Z10            |      28,8 → 30,2 |      4,2 → 4,4 |     9,5 → 9,7 |         43% → 40% |                  6,4 s → 6,6 s |                     47% → 50% |                  43% / 56% → 45% / 64% |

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
