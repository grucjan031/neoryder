# Błędy map run1–run13 (grudzień 2026)

Stan przeglądu kolizji i anomalii wizualnych. Narzędzia: `map:qa`, `playerProbe`, `collisionAudit` (`docs/maps/qa.md`), do tego
skrypty porównujące siatki GLB z bryłami pokoju (naklejki zasłonięte meblem, meble odsunięte od ściany, wiszące grupy, migotanie)
i kadry z `mapTour`. Poprawki są w generatorach `tools/arenas/run/`.

## Wspólne

- `_snapWalls.mjs`: `snapToWalls(k)` dosuwa do ściany meble, które mają plecy (szafy, regały, szafki, sofy), razem z tym, co na nich
  stoi. `reserveWallPrints(k, seen)` rezerwuje miejsce przed plakatem lub szyldem, więc moduł boazerii nie staje przed nadrukiem.
- Kształt pocisku bierze się z siatki GLB, więc strzał obok modelu, pod blatem i przez prześwit leci dalej.
- `_fitBodies.mjs`: `fitBodies(k, { skip, decor })` zamienia pudełko ciała modeli z listy `_bodyShapes.json` na kilka brył
  policzonych z siatki GLB (kształty: `python tools/arenas/run/bakeBodyShapes.py model…`). Dekoracje z listy `decor` dostają własne
  bryły. Bryły zatrzymują tylko ciała (`bullets: false`). Używane w run4–run12. W run14–run27 to samo robi
  `_bodyFit.mjs`.

## Świadome wyjątki

- Modele ażurowe i okrągłe (`wh_pallet_rack` 0,65 m, kokony 0,45–0,5 m, kiosk 0,6 m, donice fikusów 0,46 m) zatrzymują gracza pudełkiem
  trochę szerszym od siatki. Pociski lecą według siatki. Gracz nie ma po co wchodzić między półki regału.
- Leżące regały `ab_rack_tall_toppled` w run10 mają między skrajnymi półkami pełną bryłę (do 0,6 m powietrza): w otwarte od góry
  kieszenie gracz wpadałby bez wyjścia. Słupy hali w run10 mają pełne pudełko (do 0,46 m): węższe wpuszczało gracza na regały, gdzie wróg nie dojdzie.
- `mall_kiosk` w run2 (0,6 m): powietrze jest tylko pod dachem budki, nad ladą.
- `tv_skyline_flat`, moduły ścienne i ekrany: różnica kształtu pocisku do 0,2 m.
- run8: pierścienie reaktora się obracają, więc audyt pokazuje tam przestrzał 0,28 m względem pozy startowej.
- run9: podłoga z ≈ −27, x −26…−13 (36 punktów sondy) to wnętrze zamkniętego lewego wagonu; jest niedostępna celowo.
- `wh_walker` w run1: kształt pocisku odstaje do 0,41 m od siatki (uproszczona siatka).

## run1

| Miejsce                | Błąd                                                                | Poprawka                                |
| ---------------------- | ------------------------------------------------------------------- | --------------------------------------- |
| Mostki między regałami | niewidzialna szyba nie pozwalała zeskoczyć (zgłoszenie użytkownika) | `rackScreen` usunięty                   |
| Ściany hali            | proceduralna blacha migotała i nachodziła na instalacje             | tekstura `run1_wall_sheet`, `wallRun()` |
| Dekoracje ścienne      | kolizja szersza od modelu                                           | bryły dopasowane do siatek              |
| (13,6; 2,2; −38)       | plakat BHP schowany za słupem hali                                  | przesunięty na x 13,0                   |

## run2

| Miejsce         | Błąd                                                                        | Poprawka                                       |
| --------------- | --------------------------------------------------------------------------- | ---------------------------------------------- |
| Klatki schodowe | biegi bez stopni                                                            | `closedFlight` z prawdziwymi stopniami         |
| Fontanna (0; 0) | pudło 6,4 × 6,4 × 3,8 m: niewidzialna ściana nad wodą, zatrzymywało strzały | ośmioboczna misa, trzon, pociski według siatki |
| Schody ruchome  | ukryta rampa i burty zatrzymywały strzały 0,3 m obok                        | `bullets: false`, zostaje siatka modelu        |
| S-01, S-13      | podwójne plakaty, szyld otwarcia za nisko, drzwi 12 cm od ściany            | usunięte lub przesunięte                       |

Zostaje: napis „AUDIO-HOL” na szyldzie VOLT-X jest w samej teksturze.

## run3

| Miejsce                                       | Błąd                                                          | Poprawka                           |
| --------------------------------------------- | ------------------------------------------------------------- | ---------------------------------- |
| Szafy przy z 13,36 i x −24,6                  | stały na środku albo tyłem do pokoju (zgłoszenie użytkownika) | dosunięte do ścian                 |
| Automat                                       | przodem do ściany                                             | obrócony do pokoju                 |
| Kokony, kapsuła, moduły ścienne               | niewidzialna ściana do 1 m od modelu                          | bryły według siatki, `wallPanel()` |
| Podpory ramp, panele świetlne, listwy neonowe | migotanie                                                     | odsunięte płaszczyzny              |
| (±18; 4,24; 14,21)                            | szyldy Archiwum i Zbrojowni wchodziły w kasetony stropu       | mniejsze i niżej                   |

## run4

| Miejsce                                 | Błąd                                          | Poprawka                                        |
| --------------------------------------- | --------------------------------------------- | ----------------------------------------------- |
| Winda, piętra 60 i 61                   | szyldy wtopione w płytę podestu               | mniejsze, pod płytą                             |
| Drzwi Sky Lounge i IT                   | górna połowa szyldu w stropie                 | mniejsze, niżej                                 |
| (10,2; 5), (10,2; 27,5), (−15,5; −11,7) | szafy na akta zasłaniały ekrany i tablicę     | szafy przeniesione, zdublowana tablica usunięta |
| Meble przy ścianach                     | szpary 0,1–0,7 m za szafami                   | `snapToWalls`                                   |
| Tarcza wahadła (0; −2)                  | ukryte bryły zatrzymywały strzały 0,38 m obok | strzały według siatki tarczy                    |

## run5

| Miejsce                              | Błąd                                                  | Poprawka                              |
| ------------------------------------ | ----------------------------------------------------- | ------------------------------------- |
| Drzewa helisy (±14; −23)             | ukryty walec zatrzymywał strzały do 0,8 m obok drzewa | walec tylko dla ciała, strzały siatka |
| Kołyska kamertonu, skaner rezonansu  | niewidzialna ściana 1,2–1,3 m od modelu               | `fitBodies`                           |
| Ławki ogrodu `run5_bench`            | gracz przechodził przez model                         | `fitBodies`                           |
| Szafy przy ścianach, moduły boazerii | szpary za meblami, moduły przed plakatami             | `snapToWalls`, `reserveWallPrints`    |

## run6

| Miejsce                | Błąd                                  | Poprawka               |
| ---------------------- | ------------------------------------- | ---------------------- |
| Brama wejścia od hali  | szyld „Nocny Targ” schowany w ścianie | na licu ściany, y 4,5  |
| Listy gończe, Kamienna | plakaty zasłonięte skrzyniami         | wyżej                  |
| Plakaty narożne        | wchodziły za słupki i meble           | mniejsze lub pominięte |
| Fotele implantów       | niewidzialna ściana 1 m od modelu     | `fitBodies`            |

## run7

| Miejsce                                    | Błąd                                             | Poprawka                |
| ------------------------------------------ | ------------------------------------------------ | ----------------------- |
| Szafa na broń, szafy na płaszcze, terminal | nachodziły na siebie i na wnęki                  | rozsunięte              |
| Szyld basenu, moduł za sauną               | szyld zasłonięty, moduł widoczny tylko w szparze | wyżej; moduł usunięty   |
| Sofa narożna, fortepian, łóżko, lampy      | niewidzialna ściana do 0,8 m, lampy bez kolizji  | `fitBodies`             |
| Jadalnia (−28,4; 2,8)                      | donica zamykała wrogom przejście za stołem       | przestawiona w narożnik |

## run8

| Miejsce                                 | Błąd                                                                      | Poprawka                                                      |
| --------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Cokół reaktora                          | kolizja nie zgadzała się z modelem, gracz stawał w środku lub w powietrzu | bryły osiowe według siatki; rzeczy stojące w cokole odsunięte |
| Turbiny, zbiorniki, wymienniki, kapsuła | niewidzialna ściana 0,6–0,9 m                                             | `fitBodies`                                                   |
| Szyldy nad portalami                    | wchodziły w płytę galerii, a koryta kablowe je zasłaniały                 | mniejsze, między nadprożem a galerią; koryta omijają portale  |
| Wnęka wejścia (±2; 36)                  | migotanie ościeży                                                         | odsunięte lica                                                |
| (−37,7; −6), (6,6; 4,8; −22,6)          | szafa zasłaniała tablicę; donica tworzyła ślepą kieszeń                   | przesunięte                                                   |

Zostaje: cztery naklejki i ekrany zasłonięte meblem w 12–21%.

## run9

| Miejsce                        | Błąd                                                  | Poprawka                         |
| ------------------------------ | ----------------------------------------------------- | -------------------------------- |
| Plakaty przy kapsułach i budce | schowane za meblami                                   | `POSTER_SHIFT`                   |
| Winda                          | szyld w całości za ramą modelu, rama bez kolizji      | szyld na licu ramy; `fitBodies`  |
| Szyby peronu, ściany końcowe   | migotanie słupków; ukryte ściany zatrzymywały strzały | odsunięte; `bullets: false`      |
| Kapsuły snu (−28; −7,5)        | gracz klinował się za cennikiem i za narożną kapsułą  | cennik przy kapsule, wolna wnęka |
| Ławki peronów                  | niewidzialna ściana 0,6 m                             | `fitBodies`                      |

## run10

| Miejsce                             | Błąd                                                                                     | Poprawka                                                 |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Oparty regał, rozdarta siatka       | ukryte belki zatrzymywały strzały 0,75 m obok                                            | belki tylko dla ciała, strzały siatka                    |
| Naklejki przy schodach (−29,7; −15) | naklejka w całości za stopniami                                                          | pod graffiti, z −20,5                                    |
| Namiot, wózek widłowy, kładka       | niewidzialna ściana do 1 m                                                               | `fitBodies`                                              |
| Leżące regały                       | niewidzialna ściana do 1,1 m przy otwartych końcach                                      | bryły według siatki: środek i trzy kratownice na końcach |
| Oparty regał (−6,3; −9)             | półki i deski w kolizji miały odwrotny skos (do 0,7 m od modelu), gracz wchodził w półkę | skos zgodny z modelem                                    |
| Blacha (−19,2; 9,7)                 | zagradzała koniec leżącego regału przed wrogami                                          | odsunięta o 1,5 m                                        |
| Wózek (10,5; 16,5)                  | stał w miejscu, na które spada ładunek suwnicy                                           | przesunięty na z 19,4                                    |

## run11

| Miejsce                   | Błąd                                 | Poprawka        |
| ------------------------- | ------------------------------------ | --------------- |
| Tabliczki klas            | nałożone na tryptyki tablic          | y 3,0           |
| Afisze w dalszych klasach | za wysokimi meblami                  | y 3,5, mniejsze |
| Miejsca po `carveOpening` | sprawdzone: nie zostały ukryte bryły | bez zmian       |

## run12

| Miejsce                   | Błąd                                                            | Poprawka    |
| ------------------------- | --------------------------------------------------------------- | ----------- |
| Wnęki wejścia i wyjścia   | wnęka szersza (4,8 m) od otworu (4 m): boki w murze i migotanie | wnęka 4 m   |
| Kran kamerowy (4,3; −3,4) | pudełko szersze od podstawy, przeciwwaga bez kolizji            | `fitBodies` |
| (17,7; 11)                | panel akustyczny schowany za regałem                            | usunięty    |
| Ekrany CCTV, biurko       | bez kolizji                                                     | `fitBodies` |

## run13

Bez błędów w `map:qa`, sondzie i audycie. Szkielet wieloryba ma prześwity między żebrami.
