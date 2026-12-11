# run25 — Centrum badań biologicznych

Tajny kompleks Kurogane Arms do eksperymentów na organizmach żywych, częściowo przejęty przez to, co w nim wyhodowano. Sterylne białe laboratoria zderzają się z korzeniami, grzybami i roślinami, które rozsadzają instalacje. Generator: `tools/arenas/run/run25.mjs`, bryła i wyposażenie `_run25Lab.mjs`, modele `_run25Models.mjs` (`brc_*`, plus rośliny `bio_*` z run19 i kapsuły `lab_*`), tekstury Codexa `tools/textures/bio.py` + `bio-prompts.json`. Pogoda `bioLab`. Alarm świeci bursztynem (czerwień zarezerwowana dla wrogów), laboratoria zielenią i błękitem (bez turkusu).

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Wysokość | Treść |
|---|---|---|---|
| Główny hol laboratoryjny | x −8…8, z −6…20 | 6,5 m | bramka skanera biologicznego, stanowisko ochrony, zbiorniki hodowlane, korzenie wspinające się po ścianie, szyld EDEN, „NATURE ALWAYS FINDS A WAY” |
| Laboratorium biologii komórkowej | x −28…−16, z 8…20 | 3,8 m | stanowiska z mikroskopami, dygestorium, wirówki, lodówka próbek |
| Pokój badaczy | x −16…−8, z 8…20 | 3,8 m | biurko, kanapa, tablica, szafki, notatka „WE WERE NEVER SUPPOSED TO CREATE LIFE”, raport o próbach z magazynu (run3) |
| Magazyn substancji | x 8…16, z 8…20 | 3,8 m | stojaki kriokontenerów, skrzynie BIOLOGICAL, szafa tajnych akt, dokument PROJECT EDEN |
| Kwarantanna | x 16…28, z 8…20 | 3,8 m | prysznic dekontaminacyjny, cela z kratą, prycze, skafandry, pulsujący alarm |
| Zaplecze techniczne | x −28…−16, z −6…8 | 3,8 m | szafy krio-serwerów, agregat, rury oplecione korzeniami, iskry, para |
| Próbki biologiczne | x −16…−8, z −6…8 | 3,8 m | rząd lodówek, rozbity zbiornik ze szkłem na posadzce, mikroskop |
| Pomieszczenie obserwacyjne | x 8…16, z −6…8 | 3,8 m | konsola przy szybie na salę hodowli, terminal „SUBJECT ISKRA – CLASSIFICATION UNKNOWN”, tablica dowodów |
| Laboratorium genetyczne | x 16…28, z −6…8 | 3,8 m | stół holo z helisą, mikroskopy, pusty zbiornik, dygestorium |
| Szklarnia eksperymentalna | x −28…−4, z −20…−6 | 6,5 m | bananowce, bambus, mutowane rośliny z świecącymi pąkami, lampy wzrostu, motyle, chrząszcze, szklana ściana do sali hodowli |
| Sala hodowli organizmów | x −4…28, z −20…−6 | 6,5 m | rząd kapsuł (pęknięta, kriogeniczna), kapsuła izolacyjna, zbiornik z dryfującymi organizmami (system akwarium), zbiornik z humanoidem, wyjście |

## Życie i animacja
- Zbiornik `growth-culture` (pole `aquariums`): meduzopodobne organizmy i ławica drobnych stworzeń.
- Fauna (`fauna`): chrząszcze, pająki i wąż wychodzące z korzeni i roślin, trzy roje motyli w szklarni i nad kapsułami.
- Migające i pulsujące światła alarmowe, iskry, para, kapanie.

## Easter eggi
- Dokument „PROJECT EDEN” (magazyn, genetyka) i szyld EDEN w holu.
- Notatka „WE WERE NEVER SUPPOSED TO CREATE LIFE” (pokój badaczy).
- Raport porównawczy wspominający próby z magazynu Kurogane (run3).
- Terminal „SUBJECT ISKRA – CLASSIFICATION UNKNOWN” (obserwacja).
- „NATURE ALWAYS FINDS A WAY” z mchu w holu i szklarni.
- Zbiornik z humanoidalnym organizmem (sala hodowli).

## NPC
`scientist`: martwi (hol, pokój badaczy, kwarantanna, szklarnia, sala hodowli), ukryci (hol, kwarantanna, obserwacja), żywi przy stanowiskach.
