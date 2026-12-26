# Ekonomia warsztatu R28-Z3

Raport generuje `npm run balance:economy`. Wszystkie czasy oznaczają godziny aktywnej gry od nowego zapisu. Jedyną trwałą walutą jest NOX. Kreska oznacza brak wyniku w horyzoncie symulacji.

## Kiedy gracz zdobywa wyposażenie

| Profil      | 1. karabin | 6 karabinów |  Dron | Pełny zestaw drona |   50% |  100% |
| ----------- | ---------: | ----------: | ----: | -----------------: | ----: | ----: |
| Strzelec    |       0,13 |        2,40 |  4,82 |               5,20 |  8,11 | 38,36 |
| Kolekcjoner |       0,13 |        4,00 | 13,71 |              14,80 |  6,62 | 37,65 |
| Ostrze/Moc  |      24,07 |       27,45 | 32,31 |              33,37 | 11,55 | 36,56 |

Katalog obejmuje 120 pozycji: warsztat (w tym skórki i rdzenie mocy) oraz u mentora trzy poziomy każdego z 17 spelli. Pomijam ukryte ostrza oraz rdzenie ostrza, dopóki gracz nie odblokuje widocznego ostrza przyjmującego ulepszenia. Liczę posiadane pozycje, również moduły z kart i darmowy hunter z bazą. Pełny zestaw oznacza zgodne rdzeń, broń i moduł użytkowy według droneSelectionSchema. Karabiny sklepowe to rifle, ar19, ak94, augA9, scarX i famasF3.

**Blokada przez styl gry.** Strzelec walczący tylko bronią palną, bez parowań, po 38,55 h ma 119/120 pozycji i 366 NOX. Brakuje core:feedbackLoop. Potrzeba zwycięstwa z przewagą mocy. Sama korekta cen nie wystarczy.

## Dochód i ograniczenia

Dochód brutto na godzinę obejmuje cały horyzont. Wydatki i zapas przy 100% pokazują koszt zebrania kompletu. Ostatnia kolumna liczy zakończone sesje, w których po zakupach zabrakło NOX na pierwszy pozostały cel profilu.

| Profil      |  Czas |  NOX/h | Wydano NOX | Zapas przy 100% | Brak NOX |
| ----------- | ----: | -----: | ---------: | --------------: | -------: |
| Strzelec    | 38,55 | 674,85 |      25909 |              51 |      177 |
| Kolekcjoner | 38,55 | 663,17 |      24799 |             227 |      175 |
| Ostrze/Moc  | 38,55 | 656,17 |      23969 |             106 |      171 |

Po 100% saldo rośnie bez kolejnych zakupów w tym katalogu. Inne wydatki, np. na sojuszników, są poza modelem.

### Zapas po zakupach w czasie

Komórki podają NOX i liczbę posiadanych pozycji po ostatniej sesji zakończonej przed wskazaną godziną.

| Godzina |  Strzelec | Kolekcjoner | Ostrze/Moc |
| ------- | --------: | ----------: | ---------: |
| 1       |   73 (10) |     53 (12) |   105 (10) |
| 2       |   60 (19) |    134 (22) |    56 (19) |
| 5       |   35 (40) |    105 (47) |     9 (39) |
| 8       |  118 (58) |    148 (65) |   372 (54) |
| 10      |  147 (67) |    132 (70) |   316 (57) |
| 15      |   59 (82) |     34 (84) |   258 (64) |
| 20      |  206 (93) |    236 (95) |   335 (70) |
| 25      |  45 (103) |   305 (104) |    32 (81) |
| 30      | 296 (110) |   476 (111) |   201 (99) |
| Koniec  | 106 (120) |   766 (120) | 1326 (120) |

### Udział źródeł dochodu

Każda komórka podaje kwotę i udział w przychodzie NOX. Nagrody za pierwsze przejście wchodzą do misji. Osiągnięcia obejmują też nagrodę za zakup. Karty rzeczowe zmniejszają wydatki, nie podnoszą przychodu.

| Źródło          |       Strzelec |    Kolekcjoner |     Ostrze/Moc |
| --------------- | -------------: | -------------: | -------------: |
| Runy            | 13275 (51,03%) | 13275 (51,93%) | 13275 (52,48%) |
| Misje fabularne |  4005 (15,39%) |  4005 (15,67%) |  4005 (15,83%) |
| Misje poboczne  |    215 (0,83%) |    215 (0,84%) |    215 (0,85%) |
| 1 z 3           |  7875 (30,27%) |  7425 (29,04%) |  7155 (28,29%) |
| Medale          |    140 (0,54%) |    140 (0,55%) |    140 (0,55%) |
| Osiągnięcia     |    305 (1,17%) |    305 (1,19%) |    305 (1,21%) |
| Tydzień         |     80 (0,31%) |     80 (0,31%) |     80 (0,32%) |
| Freeplay        |    120 (0,46%) |    120 (0,47%) |    120 (0,47%) |

| Wybrane karty | Broń | NOX | Moduł |  XP | Fragment |
| ------------- | ---: | --: | ----: | --: | -------: |
| Strzelec      |    4 | 108 |    13 |   0 |        7 |
| Kolekcjoner   |    4 | 103 |    18 |   0 |        7 |
| Ostrze/Moc    |    4 |  99 |    23 |   0 |        6 |

## Spelle i poziomy, 2026-12-24

Moce zniknęły z warsztatu. Mentor sprzedaje każdy spell raz i dwa razy go ulepsza (src/data/meta/powerShop.json). To główny cel dla nadwyżki NOX, która wcześniej rosła bez zastosowania. Najtańsze spelle kosztują tyle co karabin, najmocniejsze wymagają poziomu gracza 10–13, a trzecie poziomy 4–18. Skupienie nie wymaga już naszywki. Drugi slot mocy jest darmowy, a gracze, którzy go kupili, dostali zwrot 200 NOX. Profil Ostrze/Moc kończy najpierw wszystkie spelle z poziomami, dlatego pierwszy karabin kupuje dopiero po nich.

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
- Kolekcjoner wybiera najtańszą osiągalną pozycję według ceny, przy remisie według ID. Strzelec oszczędza kolejno na karabiny, moduły broni, drona z modułami i resztę. Ostrze/Moc zaczyna od dostępnych ostrzy, spelli i rdzeni. W grupie obowiązuje reguła kolekcjonera. Pomijam pozycje z niespełnionym warunkiem.
- Kontrola F4 bez misji, kart, skórek i dodatkowych zdarzeń daje poziom 7. Liczba zakupów wynosi 5 i przekracza dawny cel 2–4. Pełny scenariusz od pierwszego runu dolicza karty i aktywności, więc jego pierwszych pięć runów ma inny budżet.
