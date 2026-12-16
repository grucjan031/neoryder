# Ekonomia warsztatu R28-Z3

Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. D = Dane, R = Rdzenie. Kreska oznacza brak wyniku w horyzoncie symulacji.

## Kiedy gracz zdobywa wyposażenie

| Profil      | 1. karabin | 6 karabinów |  Dron | Pełny zestaw drona |  50% |  100% |
| ----------- | ---------: | ----------: | ----: | -----------------: | ---: | ----: |
| Strzelec    |       0,13 |        2,40 |  5,55 |               6,18 | 5,55 | 15,58 |
| Kolekcjoner |       0,13 |        4,12 | 10,50 |              11,66 | 4,34 | 14,80 |
| Ostrze/Moc  |       1,52 |        4,70 | 10,50 |              11,66 | 4,34 | 14,80 |

Warsztat obejmuje 75 dostępnych pozycji z unlockDefinitions, w tym skórki i rdzenie mocy. Pomijam ukryte ostrza oraz rdzenie ostrza, dopóki gracz nie odblokuje widocznego ostrza przyjmującego ulepszenia. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.

**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po 38,55 h ma 73/75 pozycji i 12682 D oraz 463 R. Brakuje power:focus, core:feedbackLoop. Potrzeba zwycięstwa z przewagą mocy, 120 zabójstw mocami. Sama korekta cen nie wystarczy.

## Dochód i ograniczenia

Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnie kolumny liczą zakończone sesje, w których po zakupach zabrakło danej waluty na pierwszy pozostały cel profilu. Obie mogą wystąpić naraz.

| Profil      |  Czas |    D/h |   R/h | Wydano D / R | Zapas przy 100% D / R | Brak D | Brak R |
| ----------- | ----: | -----: | ----: | -----------: | --------------------: | -----: | -----: |
| Strzelec    | 38,55 | 569,16 | 13,41 |    9474 / 65 |             115 / 190 |     91 |      0 |
| Kolekcjoner | 38,55 | 558,66 | 13,41 |    8754 / 65 |              59 / 180 |     86 |      1 |
| Ostrze/Moc  | 38,55 | 558,66 | 13,41 |    8774 / 59 |              39 / 186 |     86 |      1 |

Najczęściej brakuje Danych. Rdzenie gromadzą się już przed skompletowaniem warsztatu. Po 100% obie waluty rosną bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.

### Zapas po zakupach w czasie

Komórki podają D / R i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.

| Godzina |         Strzelec |      Kolekcjoner |       Ostrze/Moc |
| ------- | ---------------: | ---------------: | ---------------: |
| 1       |      50 / 20 (8) |      50 / 9 (11) |     162 / 12 (7) |
| 2       |    105 / 53 (14) |     59 / 37 (19) |     69 / 25 (17) |
| 5       |    18 / 115 (35) |    168 / 85 (42) |     48 / 73 (42) |
| 8       |    55 / 168 (48) |     0 / 132 (58) |   160 / 120 (57) |
| 10      |   100 / 161 (60) |    65 / 136 (62) |   215 / 142 (61) |
| 15      |   209 / 186 (73) |    69 / 180 (75) |    49 / 186 (75) |
| 20      |  2235 / 235 (75) |  2550 / 235 (75) |  2530 / 241 (75) |
| 25      |  5049 / 294 (75) |  5364 / 294 (75) |  5344 / 300 (75) |
| 30      |  7727 / 348 (75) |  8042 / 348 (75) |  8022 / 354 (75) |
| Koniec  | 12467 / 452 (75) | 12782 / 452 (75) | 12762 / 458 (75) |

### Udział źródeł dochodu

Każda komórka podaje kwotę i udział w przychodzie danej waluty. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.

| Źródło          |     Strzelec D |   Strzelec R |  Kolekcjoner D | Kolekcjoner R |   Ostrze/Moc D | Ostrze/Moc R |
| --------------- | -------------: | -----------: | -------------: | ------------: | -------------: | -----------: |
| Runy            | 10287 (46,88%) | 406 (78,53%) | 10287 (47,77%) |  406 (78,53%) | 10287 (47,77%) | 406 (78,53%) |
| Misje fabularne |  3124 (14,24%) |  95 (18,38%) |  3124 (14,51%) |   95 (18,38%) |  3124 (14,51%) |  95 (18,38%) |
| Misje poboczne  |    195 (0,89%) |    2 (0,39%) |    195 (0,91%) |     2 (0,39%) |    195 (0,91%) |    2 (0,39%) |
| 1 z 3           |  7830 (35,69%) |    0 (0,00%) |  7425 (34,48%) |     0 (0,00%) |  7425 (34,48%) |    0 (0,00%) |
| Medale          |    140 (0,64%) |    0 (0,00%) |    140 (0,65%) |     0 (0,00%) |    140 (0,65%) |    0 (0,00%) |
| Osiągnięcia     |    185 (0,84%) |   12 (2,32%) |    185 (0,86%) |    12 (2,32%) |    185 (0,86%) |   12 (2,32%) |
| Tydzień         |     60 (0,27%) |    2 (0,39%) |     60 (0,28%) |     2 (0,39%) |     60 (0,28%) |    2 (0,39%) |
| Freeplay        |    120 (0,55%) |    0 (0,00%) |    120 (0,56%) |     0 (0,00%) |    120 (0,56%) |    0 (0,00%) |

| Wybrane karty | Broń | Dane | Moduł |  XP | Fragment |
| ------------- | ---: | ---: | ----: | --: | -------: |
| Strzelec      |    4 |  108 |    14 |   0 |        6 |
| Kolekcjoner   |    4 |  103 |    18 |   0 |        7 |
| Ostrze/Moc    |    4 |  103 |    18 |   0 |        7 |

## Przyjęto wariant A, 2026-12-15

Po samej obniżce cen przy 77 pozycjach czas do sześciu karabinów wynosił 0,97 h dla Strzelca, 4,12 h dla Kolekcjonera i 5,17 h dla Ostrza/Mocy. Po ukryciu rdzeni ostrza profil Ostrze/Moc wcześniej przeznacza Dane na karabiny.

Tabela wyposażenia uwzględnia ceny sześciu karabinów obniżone z 80, 160, 240, 300, 360 i 420 D do 32, 64, 96, 120, 144 i 168 D. Pozostałe ceny, koszty w Rdzeniach i nagrody pozostają bez zmian.

## Poziomy karabinów, 2026-12-16

Przy poziomach 1–6 Strzelec kupował dwa karabiny po pierwszej sesji, a komplet miał po 0,97 h. Wymagane poziomy to teraz 1, 3, 5, 7, 9 i 11, ceny bez zmian. Poziom rośnie tak samo w każdym profilu, dlatego próg hamuje tylko gracza, który wydaje wszystko na karabiny. Kolekcjoner i Ostrze/Moc kończą komplet w tym samym czasie co wcześniej.

## Założenia i ograniczenia

- Jeden seed R28-Z3, 120 runów na profilu, zagrożenie 0, bez czasu menu. Pierwsze pięć wyników jak w F4 (śmierć 3, śmierć 5, wygrana, śmierć 6, wygrana). Później szansa wygranej wynosi 20% na poziomie 1 i rośnie o 2.5 pkt proc. na poziom do 65%. Po porażce warstwa 3, 5 lub 6 jest jednakowo prawdopodobna. Czas, pokoje i zabójstwa bierze typicalSummary. To scenariusz, nie średnia populacji.
- Każdy profil rotuje dominującą ścieżkę (gun, melee, power), przypisuje jej wszystkie obrażenia i zabójstwa, zakłada 3 parowania na run oraz pierwszą krew. Bez headshotów, ekstrakcji, synergii, egzekucji i liczników konkretnych broni. Moduły mogą wypaść z kart mimo warunku osiągnięcia przy zakupie.
- Po każdym runie jedna misja w kolejności ID (20 fabularnych, potem 6 pobocznych). Jedno udane przejście, czas normal z docs/bot-misje.json ×1,50, dla pobocznych zastępczo czas wspólnego poziomu. Szacunek 4 zabójstw/min, zero pokoi i elit jak w scenie misji. Bez bonusów opcjonalnych. Następnie osobna próba Na czas po każdym z kolejnych 20 runów, ten sam czas co w fabule, wyłącznie rozliczenie medalu.
- Co 10 runów freeplay do fali 15 (endlessRewardRooms), po pierwszym także jedno udane wyzwanie 2026-W01. Szacunek 45 s/falę. Sesje dodatkowe wliczają się do czasu.
- MetaManager.applyRun i claimRunRewardCard obsługują wybór po runie i freeplay. Priorytet ma brakująca broń drop, potem Dane, moduł, w końcu pierwsza pozostała karta. Brak gwarancji oferty Danych. Talenty jak w F4. Zakupy po każdej sesji, z kontrolą poziomu, osiągnięć i bazy drona.
- Kolekcjoner wybiera najtańszą osiągalną pozycję według sumy D + R, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, mocy, slotu i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.
- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom 7. Liczba zakupów wynosi 5 i przekracza dawny cel 2–4. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.
