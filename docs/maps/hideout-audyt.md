# Audyt kryjówki — XII 2026 (plik roboczy: co zrobione, co zostało)

Wykonawcy: Opus 5.6 (audyt, generator, błędy, integracja), `gpt-6.3-astra` high (modele Blendera).
Zrzuty wyjściowe: `artifacts/maps/hideout/audit-xii-0/` (42 kadry FPP). Narzędzia: `npm run map:qa -- hideout`,
`node tools/screens/hideoutShots.mjs <katalog> fpp`, potem `python tools/screens/sheet.py <katalog> fpp`.

## Błędy

- [x] B1 niebiesko-fioletowe plamy na posadzkach (P1, WC, P2)
- [x] B2 napis znacznika stacji nakłada się na szyld (WARSZTAT, TALENTY) z bliska
- [x] B3 Ściana zaginionych: plakaty NEON FEST, list gończy, „paczka pod ladą” w miejscu pamięci
- [x] B4 szafa zastawia drzwi radio–rozdzielnia (x 15; z −22)
- [x] B5 kiosk na P2 frontem do ściany, szyld METRO ucięty
- [x] B6 szyld „BAR POD PERONEM” w barze „Ostatni Kurs”
- [x] B7 graffiti NURA na plakacie przy trofeach
- [x] B8 plamy światła bez źródła (kryjówka dzieci), zacieki zaczynające się w połowie ściany
- [x] B9 tablica odjazdów ucina „M03 LIST PRZEWOZOWY — PERON 1”
- [x] B10 bateria kondensatorów (M19) wisi, latarnia (M17) przenika baterię
- [x] B11 QA: `modelInWall` naprawione; `outOfBounds` (łódź w tunelu) i 2 × `stairsNoLanding` (koniec rampy pod posadzką) zostają świadomie
- [x] B12 lustro w toalecie to wisząca bryła, wiązka kabli leży na podłodze serwerowni

## Gołe bryły do zastąpienia modelami (Astra: zestawy `hideout_life`, `hideout_tech`)

- [x] jadłodajnia, targ, bar, serwerownia, rozdzielnia, radio, Ściana zaginionych, toaleta, sanitariuszka, kryjówka dzieci, poligon, siedziska

## Pustki i materiały

- [x] duże gładkie ściany i podłogi w pomieszczeniach bocznych, ciemne kafle „kremowe”, korytarz C-N

## Stan po rundzie (21 XII 2026)

- Modele prawie czarne w grze: rozjaśniona paleta motywu, `hemiIntensity` bez zmian.
- Zasłony kwater wyglądały jak pręty: dodana tkanina między fałdami.
- Generator kasował ślady kampanii: przeniesione do `_campaign.mjs`.
- QA: 0 błędów, 3 ostrzeżenia. Zrzuty końcowe: `artifacts/maps/hideout/audit-xii-4/`.

## Do rozważenia później

- Drobne detale daleko od kamery zlewa globalny gruby tusz (`lookPresets.ts`, wariant `b`) — zmiana dotknęłaby całej gry.
- Korytarz C-N i ściana wejściowa miejsca pamięci są nadal spokojne.

## Runda 10 (21 XII 2026, cel 9/10)

- [x] kwadratowa tafla wody na torach, przed M15 i po M15
- [x] gruby kontur zlewał detale: cieńszy tusz tylko w motywie kryjówki
- [x] za ciemne sale i ciemne zielone okładziny
- [x] brak dużego akcentu przy spawnie; puste środki radia, rozdzielni, serwerowni, targu i baru
- [x] krzyżyk i napisy kampanii na całej tablicy misji
- [x] poziom M15 nie nadążał za kryjówką po poprzedniej rundzie: odświeżony, haker przestawiony, bo rdzeń serwerowni zasłaniał mu terminal
- [ ] korytarz C-N nadal najspokojniejszy
