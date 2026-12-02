# Godzina freeplay

Dziesięć prób solo na normalnym poziomie, F6-1 do F6-10. N oznacza ukończone fale w 3600 s. Plan i mutatory używają tego samego seeda bazowego. Arena przygotowuje mutatory, losuje grupy z forka endless:wave:N, po wyczyszczeniu przygotowuje następne mutatory, potem losuje ofertę. Fork zależy od seeda i etykiety, więc inne losowania i tasowanie kolejki spawnów nie przesuwają planu. Gracz wybiera pierwszy implant z oferty.

Czas obejmuje przerwę przed falą, spawn wszystkich jednostek i najszybszy TTK z trzech ścieżek. Wzrost HP i mnożnik wydarzenia skalują czas zadawania obrażeń, dojście jest osobne. Oferta i przyrost liczby pokojów kosztują po 8 s. Pokoje gra rozlicza na końcu próby, symulacja księguje wybór przy zdobyciu uprawnienia. Nowości składu, wydarzenia i zagrożenia liczymy na początku fali, implanty przy ofercie. Liczymy także czas do końca godziny. Powtórzenie kombinacji oznacza ponowne wylosowanie widzianego zestawu.

| Metryka                          | Cel           |  Przed |     Po | Wynik |
| -------------------------------- | ------------- | -----: | -----: | ----- |
| Identyczne pary łącznie          | 0             |   1.00 |   0.00 | ✓     |
| Średni Jaccard (ważony parami)   | <0,80 na seed |   0.53 |   0.29 | ✓     |
| Najdłuższa przerwa (min)         | ≤5            |   5.71 |   3.38 | ✓     |
| Najdłuższa seria mutatorów       | ≤6            |   9.00 |   3.00 | ✓     |
| Różne mutatory (minimum na seed) | opis          |   4.00 |   4.00 | opis  |
| Powroty kombinacji łącznie       | opis          | 114.00 | 108.00 | opis  |
| Oferty z powtórką (%)            | opis          |  63.00 |  63.94 | opis  |
| Zmiany światła łącznie           | opis          | 108.00 | 120.00 | opis  |

**Bramka ilościowa F6: ✓.** Jedna arena z arena.json. Liczba zmian motywu, układu osłon i pogody między falami wynosi 0. Zmiany jasności wynikają z włączenia lub wyłączenia mutatora Ciemność. Stała geometria pozostaje ryzykiem powtarzalności.

Co trzy fale freeplay pobiera kolejny zestaw z przetasowanej puli. Wszystkie zestawy tej samej wielkości pojawiają się przed rozpoczęciem następnego cyklu. Rój dronów ze strzelcami co cztery fale rozdziela podobne składy i skraca przerwy bez nowości. Wariant odniesienia używa pierwotnego harmonogramu zachowanego przez profil tygodniowy.

| Seed  | Wariant |   N | Identyczne | Jaccard | Przerwa (min) | Mutatory | Powroty | Seria | Oferty z powtórką | Światło |
| ----- | ------- | --: | ---------: | ------: | ------------: | -------: | ------: | ----: | ----------------- | ------: |
| F6-1  | przed   |  62 |          0 |   0.511 |          2.66 |        4 |      11 |     6 | 14/20 (70%)       |      11 |
| F6-1  | po      |  63 |          0 |   0.266 |          2.76 |        4 |      11 |     3 | 15/21 (71%)       |      12 |
| F6-2  | przed   |  62 |          0 |   0.530 |          3.68 |        4 |      12 |     6 | 12/20 (60%)       |      13 |
| F6-2  | po      |  63 |          0 |   0.285 |          2.56 |        4 |      11 |     3 | 13/21 (62%)       |      10 |
| F6-3  | przed   |  62 |          0 |   0.554 |          3.79 |        4 |      10 |     6 | 11/20 (55%)       |       8 |
| F6-3  | po      |  62 |          0 |   0.299 |          3.01 |        4 |      10 |     3 | 11/20 (55%)       |      10 |
| F6-4  | przed   |  62 |          0 |   0.530 |          5.71 |        4 |      11 |     6 | 13/20 (65%)       |      13 |
| F6-4  | po      |  63 |          0 |   0.269 |          3.38 |        4 |      11 |     3 | 14/21 (67%)       |      13 |
| F6-5  | przed   |  62 |          0 |   0.522 |          3.68 |        4 |      12 |     6 | 13/20 (65%)       |      12 |
| F6-5  | po      |  63 |          0 |   0.290 |          2.64 |        4 |      11 |     3 | 13/21 (62%)       |      10 |
| F6-6  | przed   |  62 |          0 |   0.552 |          5.40 |        4 |      13 |     9 | 14/20 (70%)       |      10 |
| F6-6  | po      |  63 |          0 |   0.309 |          2.90 |        4 |      11 |     3 | 15/21 (71%)       |      12 |
| F6-7  | przed   |  62 |          0 |   0.542 |          3.51 |        4 |      11 |     6 | 14/20 (70%)       |       6 |
| F6-7  | po      |  63 |          0 |   0.299 |          2.90 |        4 |      11 |     3 | 15/21 (71%)       |      12 |
| F6-8  | przed   |  62 |          0 |   0.523 |          3.96 |        4 |      12 |     9 | 12/20 (60%)       |      15 |
| F6-8  | po      |  63 |          0 |   0.285 |          2.64 |        4 |      11 |     3 | 13/21 (62%)       |      17 |
| F6-9  | przed   |  62 |          0 |   0.534 |          3.94 |        4 |      11 |     6 | 12/20 (60%)       |      11 |
| F6-9  | po      |  63 |          0 |   0.271 |          2.86 |        4 |      11 |     3 | 13/21 (62%)       |      16 |
| F6-10 | przed   |  62 |          1 |   0.534 |          3.69 |        4 |      11 |     6 | 11/20 (55%)       |       9 |
| F6-10 | po      |  62 |          0 |   0.293 |          2.72 |        4 |      10 |     3 | 11/20 (55%)       |       8 |
