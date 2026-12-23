# Ekonomia warsztatu R28-Z3

Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. Jedyną trwałą walutą jest NOX. Kreska oznacza brak wyniku w horyzoncie symulacji.

## Kiedy gracz zdobywa wyposażenie

| Profil      | 1. karabin | 6 karabinów | Dron | Pełny zestaw drona |  50% |  100% |
| ----------- | ---------: | ----------: | ---: | -----------------: | ---: | ----: |
| Strzelec    |       0,13 |        2,40 | 4,70 |               5,17 | 4,70 | 14,80 |
| Kolekcjoner |       0,13 |        3,13 | 7,33 |               8,11 | 4,12 | 13,71 |
| Ostrze/Moc  |       1,60 |        4,12 | 8,50 |               9,69 | 4,34 | 13,32 |

Warsztat obejmuje 75 dostępnych pozycji z unlockDefinitions, w tym skórki i rdzenie mocy. Pomijam ukryte ostrza oraz rdzenie ostrza, dopóki gracz nie odblokuje widocznego ostrza przyjmującego ulepszenia. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.

**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po 38,55 h ma 73/75 pozycji i 16097 NOX. Brakuje power:focus, core:feedbackLoop. Potrzeba zwycięstwa z przewagą mocy, 120 zabójstw mocami. Sama korekta cen nie wystarczy.

## Dochód i ograniczenia

Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnia kolumna liczy zakończone sesje, w których po zakupach zabrakło NOX na pierwszy pozostały cel profilu.

| Profil      |  Czas |  NOX/h | Wydano NOX | Zapas przy 100% | Brak NOX |
| ----------- | ----: | -----: | ---------: | --------------: | -------: |
| Strzelec    | 38,55 | 706,78 |      11709 |              94 |       87 |
| Kolekcjoner | 38,55 | 697,44 |      10709 |             246 |       80 |
| Ostrze/Moc  | 38,55 | 693,94 |      10379 |             188 |       78 |

Po 100% saldo rośnie bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.

### Zapas po zakupach w czasie

Komórki podają NOX i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.

| Godzina |   Strzelec | Kolekcjoner | Ostrze/Moc |
| ------- | ---------: | ----------: | ---------: |
| 1       |     80 (9) |     10 (11) |    162 (7) |
| 2       |   145 (17) |      5 (20) |    99 (15) |
| 5       |    53 (40) |    178 (44) |     8 (42) |
| 8       |    45 (59) |     90 (62) |   185 (59) |
| 10      |   110 (65) |    100 (68) |    40 (67) |
| 15      |   104 (75) |    744 (75) |   939 (75) |
| 20      |  3135 (75) |   3775 (75) |  3970 (75) |
| 25      |  6539 (75) |   7179 (75) |  7374 (75) |
| 30      |  9757 (75) |  10397 (75) | 10592 (75) |
| Koniec  | 15537 (75) |  16177 (75) | 16372 (75) |

### Udział źródeł dochodu

Każda komórka podaje kwotę i udział w przychodzie NOX. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.

| Źródło          |       Strzelec |    Kolekcjoner |     Ostrze/Moc |
| --------------- | -------------: | -------------: | -------------: |
| Runy            | 14347 (52,66%) | 14347 (53,36%) | 14347 (53,63%) |
| Misje fabularne |  4074 (14,95%) |  4074 (15,15%) |  4074 (15,23%) |
| Misje poboczne  |    215 (0,79%) |    215 (0,80%) |    215 (0,80%) |
| 1 z 3           |  7965 (29,23%) |  7605 (28,29%) |  7470 (27,92%) |
| Medale          |    140 (0,51%) |    140 (0,52%) |    140 (0,52%) |
| Osiągnięcia     |    305 (1,12%) |    305 (1,13%) |    305 (1,14%) |
| Tydzień         |     80 (0,29%) |     80 (0,30%) |     80 (0,30%) |
| Freeplay        |    120 (0,44%) |    120 (0,45%) |    120 (0,45%) |

| Wybrane karty | Broń | NOX | Moduł |  XP | Fragment |
| ------------- | ---: | --: | ----: | --: | -------: |
| Strzelec      |    4 | 110 |    11 |   0 |        7 |
| Kolekcjoner   |    4 | 105 |    16 |   0 |        7 |
| Ostrze/Moc    |    4 | 103 |    18 |   0 |        7 |

## Jedna waluta NOX, 2026-12-23

NOX zastępuje Dane i Rdzenie. Ceny i salda w zapisach przeliczono po 25 NOX za Rdzeń, nagrody po 10 NOX. Przedmioty kosztujące wcześniej same Rdzenie: Skupienie 300, ostrze dwustronne 350, drugi slot mocy 200 (kurs 25), a kusza 220, nadprzewodnik 240, ogniwo przeciążeniowe 180, ogniwo ogłuszające 200 i skórka biała ceramika 200 (ustawione ręcznie, żeby nie odstawały od podobnych pozycji). Poniższe wpisy z 15 i 16 grudnia opisują stan sprzed tej zmiany.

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
- MetaManager.applyRun i claimRunRewardCard obsługują wybór po runie i freeplay. Priorytet ma brakująca broń drop, potem NOX, moduł, w końcu pierwsza pozostała karta. Brak gwarancji oferty NOX. Talenty jak w F4. Zakupy po każdej sesji, z kontrolą poziomu, osiągnięć i bazy drona.
- Kolekcjoner wybiera najtańszą osiągalną pozycję według ceny, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, mocy, slotu i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.
- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom 7. Liczba zakupów wynosi 5 i przekracza dawny cel 2–4. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.
