# Rewanże: walki z bossami pod rząd

Sześć walk w stałej kolejności: Złomiarz (`boss2`), Paragon (`boss1`), Goliat (`boss3`), Infernex (`boss4`), Kane (`boss5`), Bliźniak (`boss6`), każda na swojej mapie. Zegar liczy kroki symulacji walki: stoi w pauzie, na ekranie wyboru, przy wczytywaniu i w ciszy po śmierci bossa. Śmierć kończy próbę. Nie ma kredytów, sklepu ani drużyny.

Między walkami gracz odzyskuje 35% brakującego zdrowia i wybiera jeden z trzech implantów (ekran nieskończonej strefy, można pominąć). Energia, implanty, ładunek Echa i liczniki perków przechodzą dalej. Ekwipunek, talenty i poziomy spelli pochodzą z kryjówki.

## Odblokowanie i stopnie

Tryb otwiera naszywka `pierwsze-zwyciestwo`. Stopień 2 otwiera ukończenie stopnia 1, stopień 3 ukończenie stopnia 2.

| Stopień | Zwrot | Finał fazę wcześniej | Zdrowie bossa | Przerwy między wzorcami | Nagroda za pierwsze ukończenie |
| --- | --- | --- | --- | --- | --- |
| 1 | nie | nie | ×1 | ×1 | 60 NOX |
| 2 | tak | nie | ×1,1 | ×1 | 120 NOX |
| 3 | tak | tak | ×1,2 | ×0,85 | 200 NOX |

Karta trybu podaje polecany poziom postaci (`recommendedLevel`, teraz 20). To tylko podpowiedź, niższy poziom nie blokuje startu. W pomiarach botem postać na poziomie 5 i 10 nie wygrała ani jednej z 24 walk na poziom z Kane'em i Bliźniakiem, a na poziomie 20 wygrała 9 z 24.

Zagrożenie jest zawsze 3 (`threatLevel`), a ustawiona trudność działa jak w runie. Czasy zapowiedzi i obrażenia ciosów nie zmieniają się na żadnym stopniu. Schemat łatek nie pozwala ich ruszyć i ogranicza zdrowie do ×1,25.

## Zwroty

| Boss | Zwrot | Łatka | Na co gracz reaguje |
| --- | --- | --- | --- |
| Złomiarz | Otwarty hangar | rój dronów kamikaze od pierwszej fazy, częściej w dalszych | najpierw strącić drony, potem bić mecha |
| Paragon | Dwie wysokości | niski i wysoki laser w każdej fazie | odczytać wysokość: skok albo schylenie |
| Goliat | Taran | częstsze szarże (już od 4 m), skok od pierwszej fazy | ustawić ścianę za plecami i zejść z drogi w ostatniej chwili |
| Infernex | Spalona ziemia | większe i trwalsze kałuże po szarży i skoku, skok od pierwszej fazy | pilnować czystej podłogi |
| Kane | Żelazna garda | odbija ok. 90% strzałów z przodu (200°), częstszy teleport | nie strzelać w gardę: parować, obchodzić, karać po serii |
| Bliźniak | Nierozłączni | rozszczepienie i zamiana od pierwszej fazy, połowa żyje 30 s | zniszczyć połowę, zanim wróci i uleczy |

Finał na stopniu 3: Złomiarz salwa czterech pocisków, Paragon tarcza, Goliat wezwanie miotacza ognia, Infernex szeroki strumień ognia (230°), Kane deszcz kolców, Bliźniak seria czterech doskoków.

## Warunki walki

Na karcie rewanży można wybrać jeden warunek na całą próbę. To mutatory areny (`src/data/mutators/`), lista i nagroda są w `rematch.json` (`conditions`): Adrenalina, Kolosy, Szybsi wrogowie, Szkło, Niska grawitacja, Lustro, Przegrzanie, Burza Rezonansu. Poza listą zostają te, które w walce z jednym bossem nie mają sensu (Reakcja łańcuchowa, Cena krwi) albo działają tylko w `Arena` (Ciemność, Ograniczona amunicja).

- Próba z warunkiem nie zmienia najlepszego czasu, stopni ani nagród za stopień. Ukończenie daje znaczek na karcie i raz 40 NOX za każdy warunek, na dowolnym stopniu.
- Bossowie nie czytają statystyki `attackSpeed`, więc „częściej atakują” skraca im przerwy między wzorcami (`conditionCooldownMult`). Czas zapowiedzi się nie zmienia.
- Podział efektów na wrogów, ruch i resztę gracza jest wspólny z areną (`mutatorModifiers` w `src/world/arenaMutators.ts`). `RoomScene` dostaje je opcją `mutators`.
- Zapis: opcjonalne pole meta `rematchConditions` (id ukończonych). `SAVE_VERSION` bez zmian.

## Dane i kod

- `src/data/modes/rematch.json`: kolejność, stopnie i łatki. Operacje: `add` (kopia wzorca z innej fazy), `set` (pola `pool`, `minRangeM`, `echoS`, `mergeHeal`), `deflect`.
- `src/world/rematch.ts`: schemat i `rematchBoss(definicja, stopień)`: klon, łatki, ponowna walidacja `enemySchema`.
- `src/scenes/rematch.ts`: `RematchScene`, host kolejnych `RoomScene`. Definicję bossa podaje opcją `enemyDefinitions`.
- Zapis: opcjonalne pole meta `rematch` (najlepszy czas i liczba pokonanych bossów na stopień), `MetaManager.recordRematch`. `SAVE_VERSION` bez zmian.
- Wynik, którego nie udało się zapisać, czeka na następny zapis: ponowienie, „Jeszcze raz” ani wyjście z menu pauzy go nie gubi. Odświeżenie strony gubi. Pokonani trafiają do bestiariusza po każdej walce.
- Każda komenda sceny robi z próby trening: bez rekordu, nagrody i bestiariusza. Trening trwa do nowej próby, a przy włączonym `god` także po niej.
- Powtórki rewanży nie są nagrywane.
- Teksty: `src/data/ui/rematch.pl.json`.

## Sprawdzanie

`?scene=rematch&tier=2&debug=1`, od wybranego bossa: `&from=boss4` (próba treningowa bez zapisu). `&condition=glass` włącza warunek walki. `&loadout=classic` pomija ekwipunek z kryjówki. Komendy: `god`, `kill all`, `boss phase <n>`, `boss pattern <rodzaj>`, `run clear`, `rematch pick [id]`. Testy: `tests/unit/rematch.test.ts`, `tests/e2e/rematch.spec.ts`.
