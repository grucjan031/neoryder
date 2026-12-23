# run20 — Pustostan przy Kanałowej

Opuszczony, zdemolowany blok o trzech kondygnacjach (parter i dwa piętra, y = 0; 3,6; 7,2). Generator: `tools/arenas/run/run20.mjs`, bryła i wyposażenie `_run20Squat.mjs`, modele `_run20Models.mjs` (`pst_*`), tekstury Codexa `tools/textures/pst.py` + `pst-prompts.json`. Motyw i pogoda `squat`.

## Układ

- Na każdej kondygnacji korytarz wschód–zachód (z −2,4…2,4), sześć pomieszczeń od północy, cztery od południa, łaźnia i klatka schodowa na południowym zachodzie.
- Klatka: bieg A z parteru na 1. piętro (dół na wschodzie), bieg B z 1. na 2. piętro (dół na zachodzie). Między biegami mur, nad biegami dziury w stropach.
- Zawaliska stropów jako druga droga: rumowisko-pochylnia w N5 (parter → 1) i w S4 (1 → 2), do tego dwie dziury bez przejścia (N2 na 1. piętrze, N3 na 2. piętrze).
- Korytarz parteru przy x = 2 zawalony do połowy szerokości. Wyłomy w ścianach łączą sąsiednie pokoje.
- Wejście od południa (x −7), wyjście na północy (x 20).

## Bezdomni (`docs/systems/civilians.md`)

- `squatterSleeper` śpi na materacu, `squatterSlumped` śpi skulony pod ścianą. Hałas albo podejście gracza budzi część z nich: wstają, gapią się i chwiejnie łażą, a po kilkunastu sekundach spokoju znowu zasypiają.
- `squatterTalker` gada przy beczkach z ogniem: obóz na parterze w N1 i na 1. piętrze w S1. Po alarmie ucieka do `hideSpots`.

## Niespodzianki

- Gumowa kaczka na muszli w łaźni na parterze.
- Automat z grą na 1. piętrze w N6 i zapatrzony w niego bezdomny.
- „Dziupla” nad biegiem A na 2. piętrze: tron z kartonów z koroną z kapsli, piramida z butelek, telewizor kineskopowy.
- Krasnal w fioletowej czapce na niedostępnym występie klatki; patrzy z góry na podest 1. piętra.
- Mieszkanie pani Haliny (2. piętro, N1): jedyne posprzątane wnętrze, z tapetą, kanapą i lampką.

## Podgląd

`?scene=room-test&room=run20&debug=1`; zrzuty: `node tools/screens/run20Shots.mjs [katalog] [filtr]`; komenda `civilian alarm` budzi śpiących.

## Przebudowa, grudzień 2026

`_run20Life.mjs`: tabela `STORIES` (temat pokoju: modele, światło, strefy wolne), `MURALS` i mechanizmy `piano` (pianino spada
przez dziurę z 2. na 1. piętro), `floor-fuses` (światło 1. piętra), `kitchen-gas` (kuchenka z butlą) i `toy-chest` (zapasy).
Lampy mają `visibleFrom` z zakresem wysokości piętra poza klatką i okolicą dziur. Ocena własna po zmianach: 8,6/10.

Druga dogrywka (23 grudnia 2026): Pełne tekstury tynku, tapet i parkietu; każda kondygnacja ma tynk innego koloru
(zielony, niebieski, ochra: `STOREY_PLASTER`). Zawaliska odsunięte od drzwi o 35 cm, więcej gratów w najpustszych
pokojach.
