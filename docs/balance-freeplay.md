# Godzina freeplay

Dziesięć prób solo na normalnym poziomie, F6-1 do F6-10. N oznacza ukończone fale w 3600 s. Plan i mutatory używają tego samego seeda bazowego. Arena przygotowuje mutatory, losuje grupy z forka endless:wave:N, po wyczyszczeniu przygotowuje następne mutatory, potem losuje ofertę. Fork zależy od seeda i etykiety, więc inne losowania i tasowanie kolejki spawnów nie przesuwają planu. Gracz wybiera pierwszy implant z oferty.

Czas obejmuje przerwę przed falą, spawn wszystkich jednostek i najszybszy TTK z trzech ścieżek. Wzrost HP i mnożnik wydarzenia skalują czas zadawania obrażeń, dojście jest osobne. Oferta i przyrost liczby pokojów kosztują po 8 s. Pokoje gra rozlicza na końcu próby, symulacja księguje wybór przy zdobyciu uprawnienia. Nowości składu, wydarzenia i zagrożenia liczymy na początku fali, implanty przy ofercie. Liczymy także czas do końca godziny. Powtórzenie kombinacji oznacza ponowne wylosowanie widzianego zestawu.

| Metryka                          | Cel           | Przed |    Po | Wynik |
| -------------------------------- | ------------- | ----: | ----: | ----- |
| Identyczne pary łącznie          | 0             |  1.00 |  0.00 | ✓     |
| Średni Jaccard (ważony parami)   | <0,80 na seed |  0.53 |  0.29 | ✓     |
| Najdłuższa przerwa (min)         | ≤5            |  4.55 |  3.43 | ✓     |
| Najdłuższa seria mutatorów       | ≤6            |  6.00 |  3.00 | ✓     |
| Różne mutatory (minimum na seed) | opis          | 10.00 | 11.00 | opis  |
| Powroty kombinacji łącznie       | opis          | 19.00 |  0.00 | opis  |
| Oferty z powtórką (%)            | opis          | 63.00 | 63.00 | opis  |
| Zmiany światła łącznie           | opis          | 47.00 | 47.00 | opis  |

**Bramka ilościowa F6: ✓.** Jedna arena z arena.json. Liczba zmian motywu, układu osłon i pogody między falami wynosi 0. Zmiany jasności wynikają z włączenia lub wyłączenia mutatora Ciemność. Stała geometria pozostaje ryzykiem powtarzalności.

Co trzy fale freeplay pobiera kolejny zestaw z przetasowanej puli. Wszystkie zestawy tej samej wielkości pojawiają się przed rozpoczęciem następnego cyklu. Rój dronów ze strzelcami co cztery fale rozdziela podobne składy i skraca przerwy bez nowości. Wariant odniesienia używa pierwotnego harmonogramu zachowanego przez profil tygodniowy.

| Seed  | Wariant |   N | Identyczne | Jaccard | Przerwa (min) | Mutatory | Powroty | Seria | Oferty z powtórką | Światło |
| ----- | ------- | --: | ---------: | ------: | ------------: | -------: | ------: | ----: | ----------------- | ------: |
| F6-1  | przed   |  62 |          0 |   0.511 |          2.63 |       10 |       3 |     3 | 14/20 (70%)       |       2 |
| F6-1  | po      |  62 |          0 |   0.267 |          2.37 |       12 |       0 |     3 | 14/20 (70%)       |       5 |
| F6-2  | przed   |  61 |          0 |   0.523 |          2.91 |       12 |       1 |     6 | 12/20 (60%)       |       8 |
| F6-2  | po      |  62 |          0 |   0.287 |          2.53 |       12 |       0 |     3 | 12/20 (60%)       |       5 |
| F6-3  | przed   |  62 |          0 |   0.554 |          2.74 |       11 |       0 |     3 | 11/20 (55%)       |       4 |
| F6-3  | po      |  62 |          0 |   0.299 |          2.46 |       11 |       0 |     3 | 11/20 (55%)       |       4 |
| F6-4  | przed   |  61 |          0 |   0.523 |          4.55 |       12 |       2 |     3 | 13/20 (65%)       |       5 |
| F6-4  | po      |  62 |          0 |   0.271 |          3.43 |       12 |       0 |     3 | 13/20 (65%)       |       4 |
| F6-5  | przed   |  62 |          0 |   0.522 |          2.63 |       11 |       3 |     6 | 13/20 (65%)       |       6 |
| F6-5  | po      |  62 |          0 |   0.292 |          2.48 |       12 |       0 |     3 | 13/20 (65%)       |       8 |
| F6-6  | przed   |  62 |          0 |   0.552 |          3.89 |       11 |       3 |     6 | 14/20 (70%)       |      10 |
| F6-6  | po      |  62 |          0 |   0.310 |          2.45 |       12 |       0 |     3 | 14/20 (70%)       |       6 |
| F6-7  | przed   |  62 |          0 |   0.542 |          2.68 |       12 |       2 |     3 | 14/20 (70%)       |       2 |
| F6-7  | po      |  62 |          0 |   0.301 |          2.42 |       11 |       0 |     3 | 14/20 (70%)       |       4 |
| F6-8  | przed   |  62 |          0 |   0.523 |          2.76 |       12 |       2 |     6 | 12/20 (60%)       |       6 |
| F6-8  | po      |  62 |          0 |   0.286 |          2.38 |       12 |       0 |     3 | 12/20 (60%)       |       2 |
| F6-9  | przed   |  62 |          0 |   0.534 |          2.66 |       11 |       1 |     3 | 12/20 (60%)       |       2 |
| F6-9  | po      |  62 |          0 |   0.272 |          2.40 |       12 |       0 |     3 | 12/20 (60%)       |       3 |
| F6-10 | przed   |  61 |          1 |   0.528 |          2.69 |       11 |       2 |     6 | 11/20 (55%)       |       2 |
| F6-10 | po      |  62 |          0 |   0.293 |          2.36 |       12 |       0 |     3 | 11/20 (55%)       |       6 |
