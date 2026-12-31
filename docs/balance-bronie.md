# Balans uzbrojenia

## Bronie — skuteczność realna (R28)

Raport generuje `npm run balance:weapons`. N = 4096 dla każdej paczki, seed R28 i indeks próby. Maksymalny względny półprzedział 95% dla średniego TTK pojedynczego typu wroga (1,96 × błąd standardowy) wynosi 1.54%. To oszacowanie dla pojedynczej średniej, bez korekty na liczbę porównań.

Cel stoi w miejscu. Tułów to elipsa 0.5 × 0.7 m, głowa to styczne koło o średnicy 0.24 m. T i G oznaczają celowanie w środek tułowia i głowy. B oznacza biodro, cel w środek tułowia. Pocisk może trafić drugą strefę. Liczymy bezpośrednie trafienia w płaszczyznę celu, bez czasu lotu, osłon, przebicia i efektów dodatkowych.

Weapon pracuje przy 60 Hz. Automat ma wciśnięty spust, półautomat ponawia klik co drugi krok. Kompensacja pionu wynosi 60%, poziomu 0%. W krokach bez strzału odchylenie wraca po prostej z prędkością recoverDegPerS. Model rozszerza powrót również na trzymany spust i obie osie. Przy małym odrzucie celownik może w pełni wrócić między strzałami. Bez aktywnego chłodzenia. Limit 3600 s przerywa pomiar błędem. „—” oznacza dystans poza zasięgiem pocisku.

Kolejno 5 celów tego samego typu, bez przerwy i zerowania ciepła. Typy to gunner, heavyGunner, executor. Dla każdego liczymy średni czas z prób, potem średnią geometryczną trzech czasów. Wspólne losowania dla dystansów i typów wroga. **Komórka podaje TTK w sekundach / odsetek trafień ze wszystkich pocisków / średnią liczbę przegrzań na paczkę.**

### Karabiny

| Broń     |                 8 m T |                 8 m G |                20 m T |                20 m G |                35 m T |                35 m G |                55 m T |                55 m G |                 8 m B |
| -------- | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: |
| ACR-X    | 3.054 / 100.0% / 0.67 | 1.643 / 100.0% / 0.00 | 3.054 / 100.0% / 0.67 | 1.643 / 100.0% / 0.00 | 3.114 / 100.0% / 0.67 | 1.643 / 100.0% / 0.00 | 3.864 / 100.0% / 1.00 | 1.910 / 100.0% / 0.33 |  6.635 / 49.2% / 1.83 |
| AK-94    | 3.102 / 100.0% / 0.67 | 1.843 / 100.0% / 0.33 | 3.102 / 100.0% / 0.67 | 1.843 / 100.0% / 0.33 | 3.102 / 100.0% / 0.67 | 1.843 / 100.0% / 0.33 | 3.364 / 100.0% / 1.00 | 1.904 / 100.0% / 0.33 | 10.114 / 40.4% / 3.50 |
| AR-19    | 2.961 / 100.0% / 0.67 | 1.436 / 100.0% / 0.33 | 3.324 / 100.0% / 0.67 | 1.436 / 100.0% / 0.33 | 3.807 / 100.0% / 1.00 | 2.186 / 100.0% / 0.33 | 5.385 / 100.0% / 1.67 | 2.475 / 100.0% / 0.33 |  4.937 / 67.6% / 1.52 |
| AUG-A9   | 2.961 / 100.0% / 0.67 | 1.666 / 100.0% / 0.33 | 2.961 / 100.0% / 0.67 | 1.666 / 100.0% / 0.33 | 3.324 / 100.0% / 0.67 | 1.843 / 100.0% / 0.33 | 3.763 / 100.0% / 1.00 | 2.186 / 100.0% / 0.33 |  5.407 / 62.2% / 1.66 |
| FAMAS-F3 | 3.698 / 100.0% / 0.33 | 1.381 / 100.0% / 0.00 | 3.698 / 100.0% / 0.33 | 1.381 / 100.0% / 0.00 | 4.118 / 100.0% / 0.33 | 1.381 / 100.0% / 0.00 | 4.230 / 100.0% / 0.33 | 1.890 / 100.0% / 0.00 |  5.333 / 70.7% / 0.36 |
| M260     | 2.951 / 100.0% / 0.00 | 1.653 / 100.0% / 0.00 | 2.951 / 100.0% / 0.00 | 1.653 / 100.0% / 0.00 | 3.012 / 100.0% / 0.00 | 1.713 / 100.0% / 0.00 | 3.594 / 100.0% / 0.33 |  3.841 / 59.7% / 0.31 | 15.029 / 23.2% / 1.98 |
| QBZ-195  | 2.884 / 100.0% / 1.00 | 1.334 / 100.0% / 0.33 | 3.108 / 100.0% / 1.33 | 1.514 / 100.0% / 0.33 | 4.749 / 100.0% / 2.00 | 2.188 / 100.0% / 0.67 | 5.292 / 100.0% / 2.33 | 2.257 / 100.0% / 0.67 |  4.609 / 73.9% / 1.71 |
| M417N    | 3.364 / 100.0% / 1.00 | 1.348 / 100.0% / 0.33 | 3.364 / 100.0% / 1.00 | 1.348 / 100.0% / 0.33 | 3.364 / 100.0% / 1.00 | 1.348 / 100.0% / 0.33 | 3.634 / 100.0% / 1.33 | 1.559 / 100.0% / 0.33 |  7.071 / 56.9% / 2.42 |
| SCAR-X   | 3.140 / 100.0% / 1.33 | 1.453 / 100.0% / 0.33 | 3.140 / 100.0% / 1.33 | 1.453 / 100.0% / 0.33 | 3.140 / 100.0% / 1.33 | 1.453 / 100.0% / 0.33 | 3.209 / 100.0% / 1.33 | 1.981 / 100.0% / 0.33 | 11.571 / 36.2% / 4.37 |
| SVD-30   | 3.141 / 100.0% / 1.00 | 1.503 / 100.0% / 0.00 | 3.141 / 100.0% / 1.00 | 1.503 / 100.0% / 0.00 | 3.141 / 100.0% / 1.00 | 1.503 / 100.0% / 0.00 | 3.141 / 100.0% / 1.00 | 1.503 / 100.0% / 0.00 | 18.481 / 23.8% / 7.06 |

### Pozostałe bronie pociskowe (informacyjnie)

| Broń               |                  8 m T |                 8 m G |                20 m T |                 20 m G |                 35 m T |                 35 m G |                 55 m T |                 55 m G |                 8 m B |
| ------------------ | ---------------------: | --------------------: | --------------------: | ---------------------: | ---------------------: | ---------------------: | ---------------------: | ---------------------: | --------------------: |
| Blaster            |  4.045 / 100.0% / 2.00 | 1.823 / 100.0% / 0.67 | 4.045 / 100.0% / 2.00 |  1.823 / 100.0% / 0.67 |  4.045 / 100.0% / 2.00 |   3.157 / 70.4% / 1.36 |  4.045 / 100.0% / 2.00 |   8.565 / 39.9% / 3.88 | 4.045 / 100.0% / 2.00 |
| Krosno             |  9.022 / 100.0% / 3.33 | 4.092 / 100.0% / 1.33 | 9.022 / 100.0% / 3.33 |  4.092 / 100.0% / 1.33 |  9.022 / 100.0% / 3.33 |  4.092 / 100.0% / 1.33 |                      — |                      — | 9.022 / 100.0% / 3.33 |
| Paralaksa          |  4.203 / 100.0% / 0.00 | 2.495 / 100.0% / 0.00 | 4.203 / 100.0% / 0.00 |  2.495 / 100.0% / 0.00 |  4.203 / 100.0% / 0.00 |  2.495 / 100.0% / 0.00 |  4.203 / 100.0% / 0.00 |  2.495 / 100.0% / 0.00 | 4.203 / 100.0% / 0.00 |
| Pistolet           |  5.274 / 100.0% / 1.67 | 2.560 / 100.0% / 0.67 | 5.274 / 100.0% / 1.67 |  2.560 / 100.0% / 0.67 |  5.274 / 100.0% / 1.67 |  2.560 / 100.0% / 0.67 |  5.274 / 100.0% / 1.67 |   3.373 / 81.5% / 0.98 | 5.274 / 100.0% / 1.67 |
| PM-45 Szerszeń     | 10.970 / 100.0% / 4.33 | 4.866 / 100.0% / 1.67 | 11.966 / 90.2% / 4.81 |  24.341 / 32.8% / 9.67 | 29.501 / 37.0% / 12.10 | 42.792 / 23.4% / 17.45 | 70.151 / 15.7% / 28.98 | 70.473 / 15.6% / 29.09 | 11.971 / 90.1% / 4.82 |
| R-90 Dzwon         |  4.351 / 100.0% / 1.67 | 3.017 / 100.0% / 1.00 | 5.071 / 100.0% / 2.67 |  4.351 / 100.0% / 1.67 |  8.882 / 100.0% / 5.00 |  5.071 / 100.0% / 2.67 |  8.882 / 100.0% / 5.00 |  5.071 / 100.0% / 2.67 | 4.351 / 100.0% / 1.67 |
| Rewolwer           |  5.002 / 100.0% / 0.67 | 2.813 / 100.0% / 0.00 | 5.002 / 100.0% / 0.67 |  2.813 / 100.0% / 0.00 |  5.002 / 100.0% / 0.67 |  2.813 / 100.0% / 0.00 |  5.002 / 100.0% / 0.67 |  2.813 / 100.0% / 0.00 | 5.002 / 100.0% / 0.67 |
| Pistolet maszynowy |  8.630 / 100.0% / 5.67 |  4.782 / 81.6% / 2.99 | 12.880 / 76.8% / 7.48 | 25.922 / 30.0% / 14.73 | 32.754 / 29.6% / 18.69 | 44.295 / 21.4% / 25.16 | 84.291 / 12.0% / 47.94 | 84.450 / 12.0% / 47.98 | 12.893 / 76.7% / 7.49 |

### Halny (informacyjnie)

| Broń  |                 8 m T |                 8 m G |                20 m T |                20 m G |                35 m T |                35 m G |                55 m T |                55 m G |                8 m B |
| ----- | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | --------------------: | -------------------: |
| Halny | 2.872 / 100.0% / 0.00 | 1.643 / 100.0% / 0.00 | 2.872 / 100.0% / 0.00 | 1.643 / 100.0% / 0.00 | 2.872 / 100.0% / 0.00 | 1.643 / 100.0% / 0.00 | 2.872 / 100.0% / 0.00 | 1.643 / 100.0% / 0.00 | 4.273 / 64.0% / 0.00 |

### Bramka R28-B — ZALICZONA

Porównania korzystają z pełnej precyzji. Nisza dopuszcza 5% straty do lidera, M417N do 20% w każdym scenariuszu z celowaniem. Dominacja wymaga co najmniej 3% straty we wszystkich kolumnach. Limit rozrzutu na 20 m T wynosi 1,35. Najlepsza nagroda może skrócić czas sklepu do 10%. Role dystansowe sprawdzamy dla obu stref, AR-19 względem średniej arytmetycznej. Remisy dzielą miejsce.

| Karabin  | Przegrzania w 60 s | Trafienia w tułów heavyGunner 20 m (automaty) |
| -------- | -----------------: | --------------------------------------------: |
| ACR-X    |                 18 |                                             5 |
| AK-94    |                 19 |                                             5 |
| AR-19    |                 18 |                                             6 |
| AUG-A9   |                 18 |                                             6 |
| FAMAS-F3 |                  9 |                                             — |
| M260     |                  8 |                                             6 |
| QBZ-195  |                 21 |                                             7 |
| M417N    |                 19 |                                             5 |
| SCAR-X   |                 20 |                                             4 |
| SVD-30   |                 20 |                                             — |

### Zmiany danych R28-Z1

- ACR-X — bez zmian
- AK-94 — `heatPerShot` 3.6 → 3.3, `headshotMultiplier` 2 → 1.8
- AR-19 — `damage` 12 → 15, `heatPerShot` 3.1 → 2.5
- AUG-A9 — `fireRateHz` 11 → 12, `heatPerShot` 3.3 → 2.5, `headshotMultiplier` 2 → 1.8
- FAMAS-F3 — `damage` 16 → 20, `spreadDeg` 2 → 2.4, `damageFalloff.minScale` 0.72 → 0.84, `headshotMultiplier` 2.1 → 2.5
- M260 — `damage` 16 → 14
- QBZ-195 — `damage` 11 → 14, `spreadDeg` 2 → 1.5, `spreadBloom.maxDeg` 1.6 → 1.3
- M417N — `damage` 14 → 16.9, `damageFalloff.minScale` 0.7 → 0.875, `headshotMultiplier` 2 → 2.5
- SCAR-X — `headshotMultiplier` 2 → 1.8
- SVD-30 — `damage` 55 → 50, `fireRateHz` 4.5 → 3.6, `heatPerShot` 9 → 11, `spreadDeg` 3 → 3.6
