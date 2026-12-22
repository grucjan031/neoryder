# Przegląd i ulepszanie map boss1–boss6, run1–run27 — plan i stan

Cel: etap 1 = weryfikacja i naprawa wszystkich 33 map, etap 2 = ulepszanie od najsłabszej do najlepszej (cel ≥ 9, minimum 8,5). Procedura i rubryka: `docs/maps/qa.md`. Plik jest po to, żeby świeży agent mógł przejąć pracę.

**Podział od 18:25 (22 XII):** agent A (ten plik): boss2, run4–run10, run23–run25 i wspólny kod (nawigacja, drzwi, sonda gracza, reguły QA). Agent B: `ulepszanie-map-plan-b.md`, agent C (także elementy interaktywne): `ulepszanie-map-plan-c.md`. Wiersze cudzych map poniżej to stan z chwili podziału; aktualne są w plikach B i C.

**Stan na 2026-12-22, ok. 18:35:** pierwszy push (wspólny kod, `doorLook`, naprawy boss2, run4, run7–run10, run23–run25) w trakcie sprawdzania.

## Tabela map

Kolumna „wrogowie”: liczba punktów, do których gracz dochodzi pieszo, a trasa wroga kończy się ponad 2 m dalej (przed → po poprawce nawigacji; mniej = lepiej). Ocena „przed” z dopiskiem „wst.” jest wstępna (obejrzana część zrzutów), brak wpisu = jeszcze nieoceniona.

| Mapa | Znalezione | Naprawione (lokalnie) | Wrogowie | Ocena przed | Ocena po | Status | Hash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| boss1 | brak generatora (JSON ręczny), 24× kolizja bez siatki (info QA) | – | – | 7,5 wst. | | do obejrzenia, fazy | |
| boss2 | wyjście po belach nad bramą poza arenę i upadek w pustkę | niewidoczna granica 18 m i zamknięta luka nad bramą; sonda: 0 upadków | – | 7,5–8 wst. | | naprawa gotowa, fazy do sprawdzenia | |
| boss3 | płaskie szaroniebieskie światło, gołe ściany, podłoga i sufit | – | – | 6 wst. | | etap 2: mocna przebudowa | |
| boss4 | – | – | – | 8,5 wst. | | fazy do sprawdzenia | |
| boss5 | ciemne pudło drzwi na zboczu | `doorLook: none` do ustawienia | – | | | w toku | |
| boss6 | własny model drzwi może nachodzić na nowy | `doorLook` do ustawienia | – | 8,5 wst. | | w toku | |
| run1 | klockowe biurka sterowni, długie gołe ściany, obrócony napis K-09, STOP do góry nogami | – | 196 → 44 | 6,5 wst. | | do naprawy | |
| run2 | monotonne piętra, gołe ściany, strzałka na podłodze w stronę wejścia, wnęki przy x ±18,13 poza obrysem | – | 531 → 104 | 7 wst. | | do naprawy | |
| run3 | – | – | 372 → 93 | | | częściowo obejrzana | |
| run4 | pułapka za donicą (−9,4; 29,6); odcięte kąty foyer | donica dosunięta do szyby | 1050 → 448 | | | sonda do powtórki, kąty foyer do otwarcia | |
| run5 | goła ściana antresoli, duże puste posadzki | – | 493 → 55 | 6,5 wst. | | do naprawy | |
| run6 | niedostępna dla wrogów scena i kąty straganów | – | 366 → 84 | | | częściowo obejrzana | |
| run7 | 5 pułapek za donicami i regałem | meble dosunięte; sonda: 0 pułapek | 448 → 155 | | | naprawa gotowa | |
| run8 | pułapka za wymiennikiem ciepła | wymienniki dosunięte; sonda: 0 pułapek | 568 → 117 | | | naprawa gotowa | |
| run9 | przeskok z wagonu nad szybą na tor i upadek poza mapę | niewidoczna ściana do sufitu na obu końcach toru | 497 → 39 | | | sonda po naprawie do odczytania | |
| run10 | pułapka między regałem, słupem i skrzynią | skrzynia odsunięta; sonda: 0 pułapek | 599 → 279 | | | rampy załadunkowe bez tras wrogów | |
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
| run23 | pułapka przy totemie; slumsy (15–19; 10–19) bez tras wrogów | totem przesunięty; sonda: 0 pułapek | 86 → 46 | | | slumsy w toku | |
| run24 | 3 pułapki za donicami i lampą | meble przesunięte | 69 → 20 | | | sonda do odczytania | |
| run25 | 2 pułapki (stojak na próbki, palma) | meble przesunięte | 44 → 21 | | | sonda do odczytania | |
| run26 | – | – | 181 → 13 | | | do obejrzenia | |
| run27 | – | – | 83 → 12 | 8,5 wst. | | do obejrzenia | |

Wspólne dla wszystkich map: `map:qa` 0 błędów na starcie (przed zmianami); drzwi były płaskim zielonym pudłem.

## Wspólny kod (gotowe w pierwszym pushu)

- Nawigacja wrogów (`src/world/arenaSurfaceNavigation.ts`): punkty odsunięte w zablokowanych komórkach, brzegi schodów, krawędzie do 0,2 m. Tylko mapy runu (`arena.spawnRing` i siatka ≤ 0,5 m); poziomy misji, kryjówka i wielkie areny działają po staremu, bo inaczej zmieniają się trasy i medale (M16). Testy `arenaNavigationGaps`, opis w `docs/systems/arenas.md`.
- Drzwi (`src/render/doorView.ts`, `doorLook` z `tools/arenas/lib/doorLooks.mjs`), test `doorView`, opis w `docs/systems/rooms.md` i `docs/api.md`.
- Sonda gracza i obchód (`tools/maps/playerProbe.*`, `refuge.ts`, `tools/screens/mapTour.mjs`), opis w `docs/maps/qa.md`.

## Następny krok (agent A)

1. Azyle bez tras wrogów: run4 (foyer), run10 (rampy), run23 (slumsy); pułapka run9 (−10,63; −13,45); przerwa między drzwiami a otworem w run23 (widać tło).
2. Sondy map ze zmianami, objazd zrzutów i checklista B, walka z bossem boss2, oceny.
3. Etap 2 od najsłabszych.

## Dziennik

- 2026-12-22: `map:qa` wszystkich map; sonda gracza dla 33 map; nowe drzwi; naprawa ucieczek (boss2, run9) i pułapek (run4, 7, 8, 10, 23, 24, 25); przebudowa siatki nawigacji. Testy nawigacji: ostatni przebieg 257/258, jedyny błąd to próg w `run5Navigation`, zmieniony później i jeszcze nieuruchomiony ponownie. Limit 5h Codexa 94%, reset ok. 18:20.
