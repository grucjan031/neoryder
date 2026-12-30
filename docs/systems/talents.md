# System: Talenty

Rozwój za doświadczenie: trzy zakładki (Rezonant, Strzelec, Walka wręcz), w każdej trzy ścieżki bojowe po pięć perków, a u Strzelca także Laboratorium. Kontrakt zawartości: `docs/plan-xii24.md`, rozdział „Talenty (D)”. Dawne cztery drzewka z hybrydami opisuje już tylko historyczny ADR 0007.

| Plik                                                | Zawartość                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/data/talents/{resonance,gunner,blade}.json`    | nazwy, opisy, koszty, liczby i stałe efekty perków                             |
| `src/progression/talentSchema.ts`                   | schemat zod, `talentTrees`, `talentIndex`, `perkParams(id)`                    |
| `src/progression/talents.ts`                        | `describeTalent`, `resolveTalents`, `TalentSystem` (stałe modyfikatory i tagi) |
| `src/progression/perks/`                            | `PerkSystem`: działanie perków w walce                                         |
| `src/scenes/scenePerks.ts`                          | podłączenie do pokoju i areny                                                  |
| `src/render/perkFxRenderer.ts`, `src/ui/perkHud.ts` | iskry, wybuchy, fale oraz znaczniki na HUD                                     |
| `src/ui/hub/talentsPanel.ts`, `talentState.ts`      | ekran w kryjówce (opis: `docs/systems/hub.md`)                                 |

## Zasady zakupu

- Perki jednej ścieżki kupuje się po kolei, za 1, 1, 2, 2 i 3 punkty (9 na ścieżkę). Ścieżki są od siebie niezależne.
- Pula: `talentPoints(level) = level − 1`. Limit poziomu to 30, więc 29 punktów: trzy pełne ścieżki z dziewięciu i 2 punkty reszty.
- `MetaManager.buyTalent(id)` rzuca `Error` z komunikatem po polsku, gdy perk jest nieznany, już kupiony, brakuje poprzedniego perka ścieżki albo punktów. Sukces emituje `talents_changed`.
- `resetTalents()` jest darmowy i pełny. Druga broń główna i trzeci spell wypadają wtedy z ekwipunku, ale zostają kupione.
- Run i misja zamrażają listę perków na starcie (`RunState.talents`, punkt kontrolny misji). Arena czyta ją z zapisu mety. Presety runu i wyzwanie tygodnia z narzuconym ekwipunkiem grają bez perków.

### Laboratorium

Dodatkowa ścieżka w zakładce Strzelec jest dostępna dla każdego buildu bez wcześniejszych zakupów bojowych. Zapasowa kostka I i II kosztują kolejno 1 i 2 punkty talentów. Każdy poziom daje jedną dodatkową wymianę do wykorzystania w całym runie (łącznie 3 lub 4). Drugi poziom wymaga pierwszego. Ścieżka nie daje tagu bojowego. Reset zwraca punkty, aktywny run zachowuje swoją pulę.

## Dane

Perk to `id`, `name`, `description`, `cost`, `params` i opcjonalne `effects`. Lista perków i nazwy ich liczb są w `PERK_PARAMS`; schemat odrzuca brakujący i nadmiarowy parametr. Opis wstawia liczby przez `{nazwa}` albo `{nazwa%}` (ułamek jako procent), więc tekst nie może rozjechać się z działaniem.

`effects` ma trzy pola:

- `modifiers`: `StatModifier` ze źródłem `talent:<id>`, z wartością z parametru perka;
- `tags`: tag buildu dla synergii, np. `#build_blade`; daje go pierwszy perk każdej ścieżki, a z kilku ścieżek liczy się raz;
- `perks`: zasady ekwipunku `dualPrimary` i `thirdPower`.

Reszta działa w `src/progression/perks/`. Nowa liczba to zmiana danych, nowy perk wymaga wpisu w `PERK_PARAMS` i kodu w jednym z trzech plików zakładek.

## Działanie w walce

`PerkSystem` jest jeden na scenę. Słucha `EventBus`, a mocom, broni, ostrzu i egzekucji podaje małe zaczepy (`spells`, `weapon`, `blade`). Czasowe premie mają źródło `perk:<id>` i trafiają na obie instancje `Stats` gracza.

Zasady wspólne:

- **Bez pętli i bez podwójnego liczenia.** Obrażenia perków mają tagi `#synergy` i `#perk`, a iskry (`resSplit`, `gunArcRelay`) także `#derived`. Synergie i inne perki nie reagują na takie trafienia, a iskra nie dostaje drugi raz premii procentowych policzonych już w trafieniu źródłowym. Wyjątek: zabójstwo wybuchem duszy liczy się jak każde zabójstwo spellem, ale nie zapala kolejnych wybuchów.
- **Wybuchy perków** mają promień ze statystyki `explosionRadius` (Odłamki je powiększają), zatrzymują je ściany, a gracz i drużyna są bezpieczni.
- **Statusy** `brittle` (+20%) i `sundered` (+25%) dokładają się do `marked` i `exposed` tak jak inne statusy obrażeń. Test pilnuje, że liczba w statusie zgadza się z liczbą w opisie perka.
- **Liczniki** Kataklizmu, Awatara i Arsenału Iskry przechodzą między pokojami i są zapisane razem z runem (`RunState.perkCounters`) oraz w punkcie kontrolnym misji, więc odświeżenie strony ich nie kasuje. Pokój wczytany od nowa zaczyna z licznikami z chwili wejścia. Naładowany strzał Arsenału także czeka. Stare zapisy nie mają tego pola i liczą od zera.

Szczegóły, których nie ma w opisach:

- Kataklizm i Awatar dają spelle darmowe: nie liczą się do puli Awatara i nie dają zwrotu z Przepływu. Darmowego spella nie powtarza też Nadmiar.
- Siła spella (`strength`) mnoży obrażenia, odrzut, leczenie i osłonę zależnie od mocy, patrz `docs/systems/powers.md`.
- Zakrzywienie używa tego samego spowolnienia świata co Skupienie; działa mocniejsze z dwóch.
- Przepływ dodaje się do rdzenia sprzężenia zwrotnego; sam perk nie odda więcej, niż gracz zapłacił energią.
- Reakcja łańcuchowa idzie dalej tylko przez wrogów, którzy już płoną.
- Nieśmiertelny odnawia się co pokój, a w arenie co 3 ukończone fale.

## Sygnały dla gracza

- `perk_triggered { perk, user, activeS? }`: bez `activeS` to jednorazowe odpalenie, liczba to czas działania, `Infinity` to ładunek czekający na użycie, `0` to koniec. HUD pokazuje mały znacznik z obrazkiem perka (z odliczaniem albo stałym światłem ładunku), dźwięk to `perkOn` lub cichszy `perkTick`. Ten sam perk zgłasza odpalenie najwyżej co 0,5 s.
- `perk_effect { perk, user, kind, point, … }`: iskra (`arc`), wybuch (`burst`) i fala po ziemi (`ring`) w świecie. Pule obiektów powstają tylko dla perków, które gracz ma.

## Lista perków

### Rezonant (`resonance`)

| Ścieżka   | Nr  | Koszt | Perk             | Id               | Działanie                                                                                                         |
| --------- | --- | ----- | ---------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| Kanał     | 1   | 1     | Kondensator      | `resCapacitor`   | Maksymalna energia rośnie o 40.                                                                                   |
| Kanał     | 2   | 1     | Przepływ         | `resFlow`        | Zabójstwo spellem oddaje 25% jego kosztu, najwyżej tyle, ile za niego zapłacono.                                  |
| Kanał     | 3   | 2     | Trzeci splot     | `resThirdPower`  | Otwiera trzecie miejsce na spell w ekwipunku.                                                                     |
| Kanał     | 4   | 2     | Krwawy rezonans  | `resBloodCast`   | Gdy brakuje energii, każdy brakujący punkt opłacasz 0,6 pkt zdrowia. Zdrowie nie spadnie w ten sposób poniżej 10. |
| Kanał     | 5   | 3     | Nadmiar          | `resOverflow`    | Spell rzucony przy pełnej energii powtarza się za darmo z siłą 50%.                                               |
| Burzyciel | 1   | 1     | Przewodnictwo    | `resConduct`     | Spelle zadają o 15% więcej obrażeń celom z dowolnym statusem.                                                     |
| Burzyciel | 2   | 1     | Rozszczepienie   | `resSplit`       | Trafienie spellem razi najbliższego wroga w promieniu 7 m za 25% zadanych obrażeń.                                |
| Burzyciel | 3   | 2     | Kruchość         | `resBrittle`     | Cel trafiony spellem dostaje przez 4 s o 20% więcej obrażeń z każdego źródła.                                     |
| Burzyciel | 4   | 2     | Wybuch duszy     | `resSoulBurst`   | Wróg zabity spellem wybucha: 35 obrażeń w promieniu 4 m.                                                          |
| Burzyciel | 5   | 3     | Kataklizm        | `resCataclysm`   | Co 5. spell nic nie kosztuje i ma 200% siły.                                                                      |
| Opiekun   | 1   | 1     | Tarcza umysłu    | `resMindShield`  | Każdy spell daje osłonę: przez 2,5 s dostajesz o 10% mniej obrażeń.                                               |
| Opiekun   | 2   | 1     | Odbicie fazowe   | `resPhaseReturn` | Każdy odbity pocisk oddaje 12 energii.                                                                            |
| Opiekun   | 3   | 2     | Echo życia       | `resLifeEcho`    | 4% obrażeń zadanych spellami wraca jako zdrowie, do 2 pkt na sekundę.                                             |
| Opiekun   | 4   | 2     | Zakrzywienie     | `resWarp`        | Gdy zdrowie spadnie poniżej 30%, świat zwalnia do 35% na 3 s. Odnowienie 30 s.                                    |
| Opiekun   | 5   | 3     | Awatar Rezonansu | `resAvatar`      | Po wydaniu 120 energii na spelle przez 5 s rzucasz je za darmo.                                                   |

### Strzelec (`gunner`)

| Ścieżka | Nr  | Koszt | Perk                     | Id                 | Działanie                                                                                                               |
| ------- | --- | ----- | ------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Snajper | 1   | 1     | Zimna krew               | `gunColdBlood`     | Strzał w głowę zdejmuje z broni 150% ciepła tego strzału, a zabójstwo w głowę leczy 12 pkt zdrowia.                     |
| Snajper | 2   | 1     | Słaby punkt              | `gunWeakSpot`      | Strzały w głowę zadają o 70% więcej obrażeń.                                                                            |
| Snajper | 3   | 2     | Przebicie                | `gunPierce`        | Pociski przechodzą przez pierwszy cel i ranią następny. Pociski, które same nie przebijają, tracą przy tym 30% obrażeń. |
| Snajper | 4   | 2     | Martwe oko               | `gunDeadeye`       | Celowanie przez 1 s bez strzału ładuje strzał krytyczny: +75% obrażeń.                                                  |
| Snajper | 5   | 3     | Znak śmierci             | `gunDeathMark`     | Zabójstwo strzałem w głowę znaczy 4 najbliższych wrogów w promieniu 18 m: przez 8 s dostają o 20% więcej obrażeń.       |
| Szturm  | 1   | 1     | Szybki zamek             | `gunRapidLock`     | Broń palna strzela o 45% szybciej.                                                                                      |
| Szturm  | 2   | 1     | Podwójny arsenał         | `gunDualPrimary`   | Slot broni podręcznej przyjmuje drugą broń główną.                                                                      |
| Szturm  | 3   | 2     | W biegu                  | `gunRunCool`       | Doskok zrzuca 30% pojemności cieplnej broni i na 4 s zmniejsza otrzymywane obrażenia o 60%.                             |
| Szturm  | 4   | 2     | Gorąca lufa              | `gunHotBarrel`     | Im cieplejsza broń, tym mocniejsza: do +100% obrażeń przy pełnym cieple.                                                |
| Szturm  | 5   | 3     | Kontrolowane przegrzanie | `gunOverdrive`     | Zamiast blokady po przegrzaniu strzelasz 4 s bez nagrzewania, a broń schodzi do 50% ciepła. Odnowienie 10 s.            |
| Saper   | 1   | 1     | Odłamki                  | `gunShrapnel`      | Twoje wybuchy mają o 30% większy promień i zadają o 20% więcej obrażeń.                                                 |
| Saper   | 2   | 1     | Amunicja termiczna       | `gunThermal`       | Trafienie z broni palnej podpala cel na 3,5 s.                                                                          |
| Saper   | 3   | 2     | Przekaźnik               | `gunArcRelay`      | Trafienie z broni w płonący cel razi najbliższego wroga w promieniu 7 m za 100% zadanych obrażeń.                       |
| Saper   | 4   | 2     | Reakcja łańcuchowa       | `gunChainReaction` | Płonący wróg po śmierci wybucha: 80 obrażeń w promieniu 4 m i podpalenie na 3 s.                                        |
| Saper   | 5   | 3     | Arsenał Iskry            | `gunSparkArsenal`  | Co 3. zabójstwo z broni ładuje strzał wybuchowy: 90 obrażeń w promieniu 4 m.                                            |

### Walka wręcz (`blade`)

| Ścieżka    | Nr  | Koszt | Perk           | Id                | Działanie                                                                                                       |
| ---------- | --- | ----- | -------------- | ----------------- | --------------------------------------------------------------------------------------------------------------- |
| Szermierz  | 1   | 1     | Idealna parada | `melPerfectParry` | Okno parady jest o 50% dłuższe, a udana parada daje dodatkowe 10 energii.                                       |
| Szermierz  | 2   | 1     | Riposta        | `melRiposte`      | Pierwsze cięcie w ciągu 2,5 s po paradzie zadaje o 120% więcej obrażeń.                                         |
| Szermierz  | 3   | 2     | Zwrot nadawcy  | `melReturnFire`   | Odbite pociski same ścigają strzelca i zadają o 50% więcej obrażeń.                                             |
| Szermierz  | 4   | 2     | Rytm ostrza    | `melRhythm`       | Każde trafienie ostrzem przyspiesza ciosy o 6%, do 5 razy. Rytm gaśnie po 2,5 s bez trafienia.                  |
| Szermierz  | 5   | 3     | Burza cięć     | `melBladeWave`    | Ostatni cios kombo wypuszcza falę na 9 m, która zadaje 80% jego obrażeń.                                        |
| Drapieżnik | 1   | 1     | Lekki krok     | `melLightStep`    | Możesz skoczyć drugi raz w powietrzu.                                                                           |
| Drapieżnik | 2   | 1     | Krwawy impuls  | `melBloodPulse`   | Zabójstwo wręcz leczy 1 pkt zdrowia.                                                                            |
| Drapieżnik | 3   | 2     | Skok na gardło | `melThroatLeap`   | Doskok rani wrogów po drodze za 35 obrażeń, a każde zabójstwo od razu go odnawia.                               |
| Drapieżnik | 4   | 2     | Egzekutor      | `melExecutioner`  | Egzekucja działa przy zdrowiu wyższym o 12% i daje 1 s odporności.                                              |
| Drapieżnik | 5   | 3     | Szał           | `melFrenzy`       | 3 zabójstwa w 6 s dają 6 s furii: +25% obrażeń, +20% szybkości ataku, +15% szybkości ruchu.                     |
| Pancernik  | 1   | 1     | Twarda garda   | `melHardGuard`    | Blok przepuszcza o 35% mniej obrażeń i zużywa o 50% mniej energii.                                              |
| Pancernik  | 2   | 1     | Tytanowe ramię | `melTitanArm`     | Ciężki cios łamie pancerz na 6 s: cel traci odporności i dostaje o 25% więcej obrażeń.                          |
| Pancernik  | 3   | 2     | Bumerang       | `melBoomerang`    | Rzucone ostrze rani drugi raz w drodze powrotnej, za 100% obrażeń.                                              |
| Pancernik  | 4   | 2     | Wstrząs        | `melQuake`        | Ciężki cios puszcza falę po ziemi: 35 obrażeń i odrzut w promieniu 7 m.                                         |
| Pancernik  | 5   | 3     | Nieśmiertelny  | `melUndying`      | Raz na pokój śmiertelny cios zostawia Ci 1 pkt zdrowia, odrzuca wrogów w promieniu 7 m i daje 1,5 s odporności. |

## Zapis

`SAVE_VERSION` 13. Migracja 12→13 czyści `talents` w mecie, trwającym runie i punkcie kontrolnym misji. Punkty wynikają z poziomu, więc całe wracają do puli. Waluta, odblokowania, poziomy spelli, ekwipunek i reszta runu zostają; jedyna korekta to zdjęcie drugiej broni głównej, bo dawał ją dawny perk.

## Sprawdzenie w 30 sekund

`?scene=perk-test&debug=1&perk=melQuake` otwiera salę prób z włączonym perkiem.

| Parametr          | Wartości                                                 |
| ----------------- | -------------------------------------------------------- |
| `perk`            | id perków, ścieżek lub zakładek po przecinku, albo `all` |
| `foes`            | `dummies`, `live`, `crowd`, `boss`, `none`               |
| `held`            | `gun` zaczyna z bronią palną                             |
| `spells`, `level` | do trzech spelli po przecinku i ich poziom 1–3           |
| `implants`        | id implantów po przecinku albo `all`                     |

Klawisze: PageUp i PageDown wybierają perk, Insert go włącza lub wyłącza, Home wyłącza wszystkie, Delete zmienia wrogów. Konsola: `perk <id|ścieżka|zakładka|all>`, `perk none`, `perk foes <rodzaj>`, `perk hurt [ile]`, `perk energy <ile>`, `perk free`. W każdym pokoju działa `talent <id>`, `talent all` i `talent reset`; `query('talents')` zwraca aktywne perki.

## Testy

- `tests/unit/perkEffects.test.ts`: efekt każdego z 45 perków w prawdziwym pokoju, porównany z grą bez perka;
- `tests/unit/perkCombos.test.ts`: trzeci slot, brak podwójnego naliczania, 17 spelli na trzech poziomach z kompletem perków, 40 s losowej walki;
- `tests/unit/talents.test.ts`, `meta.test.ts`, `f4Contracts.test.ts`: dane, schemat, zakup po kolei, koszty, reset;
- `tests/unit/save.test.ts`: migracja mety, runu i misji ze starymi talentami, w tym hybrydowymi;
- `tests/unit/talentsPanel.test.ts`: ekran.
