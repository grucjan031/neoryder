# Ekonomia warsztatu R28-Z3

Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. D = Dane, R = Rdzenie. Kreska oznacza brak wyniku w horyzoncie symulacji.

## Kiedy gracz zdobywa wyposażenie

| Profil      | 1. karabin | 6 karabinów |  Dron | Pełny zestaw drona |  50% |  100% |
| ----------- | ---------: | ----------: | ----: | -----------------: | ---: | ----: |
| Strzelec    |       0,13 |        2,03 |  6,62 |               7,33 | 6,62 | 18,22 |
| Kolekcjoner |       0,31 |       17,78 | 10,87 |              12,06 | 4,70 | 17,78 |
| Ostrze/Moc  |       1,64 |       17,78 | 10,51 |              12,06 | 4,82 | 17,78 |

Warsztat obejmuje 77 dostępnych pozycji z unlockDefinitions, w tym skórki i cztery rdzenie wyposażenia. Pomijam ukryte twinBlades i staffBlade. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.

**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po 38,55 h ma 74/77 pozycji i 11571 D oraz 459 R. Brakuje power:focus, core:feedbackLoop, core:homingMirror. Potrzeba zwycięstwa z przewagą mocy, 150 parowań i 120 zabójstw mocami. Sama korekta cen nie wystarczy.

## Dochód i ograniczenia

Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnie kolumny liczą zakończone sesje, w których po zakupach zabrakło danej waluty na pierwszy pozostały cel profilu. Obie mogą wystąpić naraz.

| Profil      |  Czas |    D/h |   R/h | Wydano D / R | Zapas przy 100% D / R | Brak D | Brak R |
| ----------- | ----: | -----: | ----: | -----------: | --------------------: | -----: | -----: |
| Strzelec    | 38,55 | 564,47 | 13,41 |   10720 / 71 |               9 / 212 |    104 |      0 |
| Kolekcjoner | 38,55 | 560,97 | 13,41 |   10270 / 71 |              54 / 207 |    101 |      1 |
| Ostrze/Moc  | 38,55 | 559,80 | 13,41 |   10190 / 71 |              89 / 207 |    101 |      1 |

Najczęściej brakuje Danych. Rdzenie gromadzą się już przed skompletowaniem warsztatu. Po 100% obie waluty rosną bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.

### Zapas po zakupach w czasie

Komórki podają D / R i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.

| Godzina |         Strzelec |      Kolekcjoner |       Ostrze/Moc |
| ------- | ---------------: | ---------------: | ---------------: |
| 1       |     162 / 20 (5) |      42 / 9 (10) |     162 / 12 (7) |
| 2       |     301 / 53 (8) |     11 / 35 (18) |     61 / 19 (15) |
| 5       |   112 / 115 (30) |     52 / 81 (41) |     12 / 67 (40) |
| 8       |    39 / 176 (44) |   134 / 132 (55) |   104 / 114 (55) |
| 10      |   154 / 196 (48) |   129 / 136 (59) |   164 / 136 (59) |
| 15      |    58 / 198 (69) |   223 / 181 (72) |   258 / 181 (72) |
| 20      |   809 / 229 (77) |  1124 / 229 (77) |  1159 / 229 (77) |
| 25      |  3623 / 288 (77) |  3938 / 288 (77) |  3973 / 288 (77) |
| 30      |  6301 / 342 (77) |  6616 / 342 (77) |  6651 / 342 (77) |
| Koniec  | 11041 / 446 (77) | 11356 / 446 (77) | 11391 / 446 (77) |

### Udział źródeł dochodu

Każda komórka podaje kwotę i udział w przychodzie danej waluty. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.

| Źródło          |     Strzelec D |   Strzelec R |  Kolekcjoner D | Kolekcjoner R |   Ostrze/Moc D | Ostrze/Moc R |
| --------------- | -------------: | -----------: | -------------: | ------------: | -------------: | -----------: |
| Runy            | 10287 (47,27%) | 406 (78,53%) | 10287 (47,57%) |  406 (78,53%) | 10287 (47,67%) | 406 (78,53%) |
| Misje fabularne |  3124 (14,36%) |  95 (18,38%) |  3124 (14,45%) |   95 (18,38%) |  3124 (14,48%) |  95 (18,38%) |
| Misje poboczne  |    195 (0,90%) |    2 (0,39%) |    195 (0,90%) |     2 (0,39%) |    195 (0,90%) |    2 (0,39%) |
| 1 z 3           |  7650 (35,15%) |    0 (0,00%) |  7515 (34,75%) |     0 (0,00%) |  7470 (34,61%) |    0 (0,00%) |
| Medale          |    140 (0,64%) |    0 (0,00%) |    140 (0,65%) |     0 (0,00%) |    140 (0,65%) |    0 (0,00%) |
| Osiągnięcia     |    185 (0,85%) |   12 (2,32%) |    185 (0,86%) |    12 (2,32%) |    185 (0,86%) |   12 (2,32%) |
| Tydzień         |     60 (0,28%) |    2 (0,39%) |     60 (0,28%) |     2 (0,39%) |     60 (0,28%) |    2 (0,39%) |
| Freeplay        |    120 (0,55%) |    0 (0,00%) |    120 (0,55%) |     0 (0,00%) |    120 (0,56%) |    0 (0,00%) |

| Wybrane karty | Broń | Dane | Moduł |  XP | Fragment |
| ------------- | ---: | ---: | ----: | --: | -------: |
| Strzelec      |    4 |  106 |    15 |   0 |        7 |
| Kolekcjoner   |    4 |  104 |    17 |   0 |        7 |
| Ostrze/Moc    |    4 |  103 |    18 |   0 |        7 |

## Propozycje do decyzji właścicieli

Warianty są niezależne. Zmieniam wyłącznie ceny w Danych na kopii unlocks.json. Koszty w Rdzeniach, ceny czterech rdzeni wyposażenia i runRewards.json pozostają bez zmian. Ten ostatni plik steruje kartami, a stawki za pokoje i zwycięstwa pochodzą z progression.json.

### A. Sześć karabinów do 8 h dla wszystkich

Ceny karabinów w kolejności z tabeli wyposażenia spadają z 80, 160, 240, 300, 360, 420 do 32, 64, 96, 120, 144, 168 D (×0,4). Pozostałe ceny bez zmian.

| Profil      | 1. karabin | 6 karabinów |  Dron | Pełny zestaw drona |  50% |  100% |
| ----------- | ---------: | ----------: | ----: | -----------------: | ---: | ----: |
| Strzelec    |       0,13 |        0,97 |  5,20 |               5,95 | 5,55 | 17,24 |
| Kolekcjoner |       0,13 |        4,12 | 10,87 |              12,06 | 4,70 | 17,24 |
| Ostrze/Moc  |       1,64 |        5,17 | 11,15 |              12,06 | 4,70 | 17,24 |

### B. Komplet warsztatu w 25–35 h i sześć karabinów Strzelca do 2 h

Karabiny kosztują 60, 120, 180, 225, 270, 315 D (×0,75). Wszystkie pozostałe ceny w Danych w unlocks.json rosną ×1,8, np. baza drona z 300 do 540 D, arc ze 140 do 252 D.

| Profil      | 1. karabin | 6 karabinów |  Dron | Pełny zestaw drona |   50% |  100% |
| ----------- | ---------: | ----------: | ----: | -----------------: | ----: | ----: |
| Strzelec    |       0,13 |        1,64 |  9,69 |              11,70 | 10,07 | 28,68 |
| Kolekcjoner |       0,13 |        8,62 | 19,13 |              20,92 |  5,98 | 25,76 |
| Ostrze/Moc  |       2,27 |        8,50 | 18,78 |              20,92 |  5,98 | 25,58 |

Wariant A ułatwia zmianę karabinu także poza profilem Strzelca. Wariant B wydłuża zbieranie wyposażenia kosztem późniejszego dostępu do drona. W obu przypadkach warto sprawdzić w grze, czy gracz po wyczerpaniu puli modułów regularnie wybiera Dane.

## Założenia i ograniczenia

- Jeden seed R28-Z3, 120 runów na profilu, zagrożenie 0, bez czasu menu. Pierwsze pięć wyników jak w F4 (śmierć 3, śmierć 5, wygrana, śmierć 6, wygrana). Później szansa wygranej wynosi 20% na poziomie 1 i rośnie o 2.5 pkt proc. na poziom do 65%. Po porażce warstwa 3, 5 lub 6 jest jednakowo prawdopodobna. Czas, pokoje i zabójstwa bierze typicalSummary. To scenariusz, nie średnia populacji.
- Każdy profil rotuje dominującą ścieżkę (gun, melee, power), przypisuje jej wszystkie obrażenia i zabójstwa, zakłada 3 parowania na run oraz pierwszą krew. Bez headshotów, ekstrakcji, synergii, egzekucji i liczników konkretnych broni. Moduły mogą wypaść z kart mimo warunku osiągnięcia przy zakupie.
- Po każdym runie jedna misja w kolejności ID (20 fabularnych, potem 6 pobocznych). Jedno udane przejście, czas normal z docs/bot-misje.json ×1,50, dla pobocznych zastępczo czas wspólnego poziomu. Szacunek 4 zabójstw/min, zero pokoi i elit jak w scenie misji. Bez bonusów opcjonalnych. Następnie osobna próba Na czas po każdym z kolejnych 20 runów, ten sam czas co w fabule, wyłącznie rozliczenie medalu.
- Co 10 runów freeplay do fali 15 (endlessRewardRooms), po pierwszym także jedno udane wyzwanie 2026-W01. Szacunek 45 s/falę. Sesje dodatkowe wliczają się do czasu.
- MetaManager.applyRun i claimRunRewardCard obsługują wybór po runie i freeplay. Priorytet ma brakująca broń drop, potem Dane, moduł, w końcu pierwsza pozostała karta. Brak gwarancji oferty Danych. Talenty jak w F4. Zakupy po każdej sesji, z kontrolą poziomu, osiągnięć i bazy drona.
- Kolekcjoner wybiera najtańszą osiągalną pozycję według sumy D + R, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, mocy, slotu i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.
- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom 7 i 4 zakupy. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.
