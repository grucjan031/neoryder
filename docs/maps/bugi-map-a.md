# Błędy map run1–run13 (grudzień 2026)

Stan przeglądu kolizji i anomalii wizualnych. Narzędzia: `map:qa`, `playerProbe`, `collisionAudit` (`docs/maps/qa.md`), do tego
skrypty porównujące siatki GLB z bryłami pokoju (naklejki zasłonięte meblem, meble odsunięte od ściany, wiszące grupy, migotanie)
i kadry z `mapTour`. Poprawki są w generatorach `tools/arenas/run/`.

## Wspólne

- `_snapWalls.mjs`: `snapToWalls(k)` dosuwa do ściany meble, które mają plecy (szafy, regały, szafki, sofy), razem z tym, co na nich
  stoi. `reserveWallPrints(k, seen)` rezerwuje miejsce przed plakatem lub szyldem, więc moduł boazerii nie staje przed nadrukiem.
- Kształt pocisku bierze się z siatki GLB, więc strzał obok modelu, pod blatem i przez prześwit leci dalej.

## Świadome wyjątki

- Modele ażurowe i okrągłe (`wh_pallet_rack` 0,65 m, kokony 0,45–0,5 m, kiosk 0,6 m, donice fikusów 0,46 m) zatrzymują gracza pudełkiem
  trochę szerszym od siatki. Pociski lecą według siatki. Gracz nie ma po co wchodzić między półki regału.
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

| Miejsce                                 | Błąd                                      | Poprawka                                        |
| --------------------------------------- | ----------------------------------------- | ----------------------------------------------- |
| Winda, piętra 60 i 61                   | szyldy wtopione w płytę podestu           | mniejsze, pod płytą                             |
| Drzwi Sky Lounge i IT                   | górna połowa szyldu w stropie             | mniejsze, niżej                                 |
| (10,2; 5), (10,2; 27,5), (−15,5; −11,7) | szafy na akta zasłaniały ekrany i tablicę | szafy przeniesione, zdublowana tablica usunięta |
| Meble przy ścianach                     | szpary 0,1–0,7 m za szafami               | `snapToWalls`                                   |
