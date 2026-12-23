# Przegląd i ulepszanie map boss1–boss6, run1–run27 — plan i stan

Cel: etap 1 = weryfikacja i naprawa wszystkich 33 map, etap 2 = ulepszanie od najsłabszej do najlepszej (cel ≥ 9, minimum 8,5). Procedura i rubryka: `docs/maps/qa.md`. Plik jest po to, żeby świeży agent mógł przejąć pracę.

**Podział od 18:25 (22 XII):** agent A (ten plik): boss2, run4–run10, run23–run25 i wspólny kod (nawigacja, drzwi, sonda gracza, reguły QA). Agent B: `ulepszanie-map-plan-b.md`, agent C (także elementy interaktywne): `ulepszanie-map-plan-c.md`. Wiersze cudzych map poniżej to stan z chwili podziału; aktualne są w plikach B i C.

**Stan na 2026-12-23, 02:40:** etap 1 i etap 2 zrobione dla wszystkich map agenta A.

## Tabela map

Kolumna „wrogowie”: liczba punktów, do których gracz dochodzi pieszo, a trasa wroga kończy się ponad 2 m dalej (przed → po poprawce nawigacji; mniej = lepiej). Ocena „przed” z dopiskiem „wst.” jest wstępna (obejrzana część zrzutów), brak wpisu = jeszcze nieoceniona.

| Mapa | Znalezione | Naprawione (lokalnie) | Wrogowie | Ocena przed | Ocena po | Status | Hash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| boss1 | brak generatora (JSON ręczny), 24× kolizja bez siatki (info QA) | – | – | 7,5 wst. | | do obejrzenia, fazy | |
| boss2 | wyjście po belach nad bramą poza arenę i upadek w pustkę; środek i dok do wzmocnienia | niewidoczna granica 18 m i zamknięta luka nad bramą; sonda: 0 upadków | – | 7,5 | 8,8 | etap 2 gotowy: „Cmentarz Kolosa” (głowa, żebra i dłoń kolosa, magnes z wrakiem, prąd w żebrach) | 15cf64c7 |
| boss3 | płaskie szaroniebieskie światło, gołe ściany, podłoga i sufit | – | – | 6 wst. | | etap 2: mocna przebudowa | |
| boss4 | – | – | – | 8,5 wst. | | fazy do sprawdzenia | |
| boss5 | ciemne pudło drzwi na zboczu | `doorLook: none` do ustawienia | – | | | w toku | |
| boss6 | własny model drzwi może nachodzić na nowy | `doorLook` do ustawienia | – | 8,5 wst. | | w toku | |
| run1 | klockowe biurka sterowni, długie gołe ściany, obrócony napis K-09, STOP do góry nogami | – | 196 → 44 | 6,5 wst. | | do naprawy | |
| run2 | monotonne piętra, gołe ściany, strzałka na podłodze w stronę wejścia, wnęki przy x ±18,13 poza obrysem | – | 531 → 104 | 7 wst. | | do naprawy | |
| run3 | – | – | 372 → 93 | | | częściowo obejrzana | |
| run4 | pułapka za donicą (−9,4; 29,6); odcięte kąty foyer; ciemne puste fragmenty, gołe drewniane ściany | donica dosunięta do szyby; zatoki przy oknach zamknięte zielenią | 1050 → 448 | 7,5 | 8,8 | etap 2 gotowy: „Czarna Góra” (art déco, wahadło w atrium, pulpit laserów) | e647582f |
| run5 | goła ściana antresoli, duże puste posadzki; gołe szare ściany, puste posadzki, monotonne światło; dobre: kolumna DNA, panorama | – | 493 → 55 | 6 | 8,7 | etap 2 gotowy: „Ogród Helixy”, barwy oddziałów, moduły ścian, mural, nosze, parawany i wyspy sterylizacji | f5bd39a9 |
| run6 | niedostępna dla wrogów scena i kąty straganów; gołe ściany galerii i zaplecza, ciemne puste balkony; dobre: lampiony | – | 366 → 84 | 6,5 | 8,7 | etap 2 gotowy: „Wielki Czajnik”, płachty, smok na muralach; sonda bez azyli | f5bd39a9 |
| run7 | 5 pułapek za donicami i regałem; gołe ściany piwnicy, pusty taras | meble dosunięte; galerie, hol i sypialnia bez azyli | 448 → 155 | 7,5 | 9 | etap 2 gotowy: „Czarna Pantera” (pantera i złoty parawan, papierowe ściany, prąd w basenie, sejf) | bc2bd4ea |
| run8 | pułapka za wymiennikiem ciepła; puste korytarze galerii, powtarzalne ściany; dobry reaktor | wymienniki i transformator dosunięte | 568 → 117 | 7,5 | 8,9 | etap 2 gotowy: „Serce Heliosa” (słońce, heksagony, ekrany, zrzut plazmy, para turbin) | bc2bd4ea |
| run9 | przeskok z wagonu nad szybą na tor i upadek poza mapę; gołe ściany hali i antresoli, pusty hol, jednolity granat | niewidoczna ściana do sufitu na obu końcach toru | 497 → 39 | 6,5 | 8,8 | etap 2 gotowy: „Stacja Żurawi” | 0542a8ae |
| run10 | pułapka między regałem, słupem i skrzynią; bardzo ciemne rogi, gołe ściany | skrzynia odsunięta; sonda: 0 pułapek | 599 → 279 | 7 | 8,8 | etap 2 gotowy: „Ćma”; punkty bez tras wrogów 72 → ok. 30 | b9e2c722 |
| run11 | – | – | 70 → 52 | | | do obejrzenia | |
| run12 | – | – | 12 → 4 | | | do obejrzenia | |
| run13 | – | – | 0 → 0 | | | do obejrzenia | |
| run14 | – (cele zamknięte celowo) | – | 315 → 10 | | | do obejrzenia | |
| run15 | – | – | 50 → 16 | | | do obejrzenia | |
| run16 | – (tory celowo bez tras wrogów) | – | 671 → 448 | | | do obejrzenia | |
| run17 | – | – | 252 → 27 | | | do obejrzenia | |
| run18 | – | – | 143 → 50 | | | do obejrzenia | |
| run19 | – | – | 119 → 37 | | | do obejrzenia | |
| run20 | dwa pokoje na piętrach bez tras wrogów | – | 442 → 123 | | | przyczyna szukana | |
| run21 | – | – | 1 → 1 | | | do obejrzenia | |
| run22 | – | – | 17 → 9 | | | do obejrzenia | |
| run23 | pułapka przy totemie; slumsy (15–19; 10–19) bez tras wrogów; rzadkie boczne sale, jednolity brąz, neon ISKRA w stronę czerwieni | totem przesunięty; sonda: 0 pułapek | 86 → 46 | 6,5 | 8,6 | etap 2 gotowy: „Złoty Sum”, mozaika, dywany; sonda bez azyli, FPS bez obciążenia do pomiaru | f5bd39a9 |
| run24 | 3 pułapki za donicami i lampą; białe gołe ściany, jednolite jasne światło, brak nocnego klimatu | meble przesunięte | 69 → 20 | 5,5 | 8,6 | etap 2 gotowy: „Złota klatka”, żyrandol, skrytka, wyłącznik domu, zabudowa zaplecza | 9256d87d + 5469c89e |
| run25 | 2 pułapki (stojak na próbki, palma); powtarzalne rozciągnięte panele, puste sale, klockowe ściany roślin; dobre: tuby, dżungla | meble przesunięte | 44 → 21 | 6 | 8,7 | etap 2 gotowy: „organizm matka”, azot, kapsuła z suwnicy, zbiorniki z widocznymi okazami | 9256d87d + 5469c89e |
| run26 | – | – | 181 → 13 | | | do obejrzenia | |
| run27 | – | – | 83 → 12 | 8,5 wst. | | do obejrzenia | |

Wspólne dla wszystkich map: `map:qa` 0 błędów na starcie (przed zmianami); drzwi były płaskim zielonym pudłem.

## Wspólny kod (gotowe w pierwszym pushu)

- Nawigacja wrogów (`src/world/arenaSurfaceNavigation.ts`): punkty odsunięte w zablokowanych komórkach, brzegi schodów, krawędzie do 0,2 m. Tylko mapy runu (`arena.spawnRing` i siatka ≤ 0,5 m); poziomy misji, kryjówka i wielkie areny działają po staremu, bo inaczej zmieniają się trasy i medale (M16). Testy `arenaNavigationGaps`, opis w `docs/systems/arenas.md`.
- Drzwi (`src/render/doorView.ts`, `doorLook` z `tools/arenas/lib/doorLooks.mjs`), test `doorView`, opis w `docs/systems/rooms.md` i `docs/api.md`.
- Sonda gracza i obchód (`tools/maps/playerProbe.*`, `refuge.ts`, `tools/screens/mapTour.mjs`), opis w `docs/maps/qa.md`.

## Następny krok (agent A)

Dogrywka od koordynatora (bez pełnego vitest i e2e, zrobi je koordynator):

1. [x] run8: sonda czysta, 0 pułapek i 0 azyli.
2. [x] run4: oba azyle usunięte, przy okazji trzeci (za biurkami przy szybie południowej); sonda 0 pułapek i 0 azyli.
3. [x] run5: nosze, parawany i wyspy sterylizacji (`floorCover`), godło w posadzce, sadzawki do brodzenia; sonda 0 azyli, map:qa 0 ostrzeżeń, ocena 8,7.
4. [x] boss2: spokojniejszy mur (ciemne bele u dołu, grafitowe pasy), siatki, ognisko, worki i pachołki nie wchodzą w modele, spawn robota za żebrem; przywołanie obejrzane w grze, sonda 0 pułapek. Zostało 13 ostrzeżeń map:qa: hałdy tła leżące na sobie za murem oraz obwiednia żeber, które są puste w środku.
5. [x] Testy map (362 zielone), map:qa 0 błędów, scalenie, push i graf. Zawór pary run23 przesunięty na wolny odcinek ściany (zasłaniały go skrzynie). Pełny vitest i e2e robi koordynator.

Druga dogrywka (po obchodzie koordynatora):

1. [x] Poszarpane plamy pod lampami: przyczyna w pasmowaniu cieni kompozycji (`celBands`), naprawione wspólnie przez `celSoftness`; Kryjówka bez zmian.
2. [x] Krawędź pod horyzontem na mapach na wysokości (run4, run11, run24): miasto w dole rozpływa się we mgle.
3. [x] run4: gablota i szafa na akta stoją plecami do szyby, bez czarnej ściany w szczelinie.
4. [x] run6: słabsze lampiony nad antresolą, zabudowane ściany nad galeriami.
5. [x] Neon ISKRA: `iskra_mono` na run6, run9, run11, run23, eliteCourtyard i arenaRooftops; szyld Sanktuarium na run7 w ciepłej bieli.
6. [x] run25: śluza wejściowa w holu; zamknięte dwa azyle (narożnik wejścia, za kapsułami w sali hodowli).

## Dziennik

- 2026-12-22: `map:qa` wszystkich map; sonda gracza dla 33 map; nowe drzwi; naprawa ucieczek (boss2, run9) i pułapek (run4, 7, 8, 10, 23, 24, 25); przebudowa siatki nawigacji. Testy nawigacji: ostatni przebieg 257/258, jedyny błąd to próg w `run5Navigation`, zmieniony później i jeszcze nieuruchomiony ponownie. Limit 5h Codexa 94%, reset ok. 18:20.
- 2026-12-22 wieczór: pierwszy push 365a1945 (pełny vitest 6919, arenaPerf 18, e2e 28/28), ocena 11 map agenta A. Drugi push: `openingPad` w `_runKit.mjs` (ościeże bez szpary z tłem), pułapki run9 i run25; sondy run9, run23–run25 bez upadków i pułapek.
- 2026-12-23 00:35: scalone origin/main (run1, 12, 15, 17–22, 26), pełny vitest 6943/6943, arenaPerf 18/18, map:qa 0 błędów na run5, 6, 23, 24, 25 (run5: 4 ostrzeżenia o pustych obszarach). Wydajność nawigacji: arenaConstructionSite 105 → 111 ms (mediana). Modele etapu 2 dla run4, run7–run10 i boss2.
- 2026-12-23 01:00: pełny vitest 6943/6943, arenaPerf 18/18, e2e:smoke 45/45 dla 69793755. run10 „Ćma”: 463 testy mapy i wspólne zielone, map:qa 0 błędów i 0 ostrzeżeń.
- 2026-12-23 01:30: run4 „Czarna Góra”: 148 testów mapy i wspólnych zielonych, map:qa 0 błędów i 1 ostrzeżenie (pusty obszar 12; 9,5; −36), wahadło uruchomione w grze.
- 2026-12-23 01:53: pełny vitest dla e647582f: 6942 zielone, 1 przekroczony czas pod obciążeniem (arenaRooftops, osobno zielony); arenaPerf 18/18. run7 i run8: testy map zielone, map:qa 0 błędów, mechanizmy uruchomione w grze.
- 2026-12-23 02:08: boss2 przebudowany; walka przejrzana w grze od pierwszej fazy do śmierci bossa.
- 2026-12-23 02:40: pełne kontrole dla 5469c89e: vitest 6951 zielone, arenaPerf 18/18, e2e:smoke 45/45 (z kryjówką).
