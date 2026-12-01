# Balans misji — fale i eskorta

Data wygenerowania (UTC): 2026-12-01. Generator: `npm run balance:missions`.

**Zastosowano 2026-12-01: M15 72 s, M20 28 s.** Napór przy zastawce M15: 1045,7 → 836,6% HP dla każdej ścieżki. Port M20: 169,8 → 135,9% HP dla każdej ścieżki. Łącznie z desantem, przy uprzednio zniszczonych wieżyczkach: 180,3 / 180,2 / 179,2 → 146,0 / 146,0 / 145,2% HP.

## Założenia

Poziom normalny, bazowe 100 HP gracza. Kolejność wartości w trójkach: Ostrze / Moc / Strzelec. Symulator z [raportu TTK](balance.md) wybiera dla typu wroga najlepsze combo lub ciężkie cięcie, priorytet mocy albo broń odpowiedniego loadoutu w otwartej przestrzeni. Pierwszy cel kosztuje pojedynczy TTK; każdy kolejny tego typu w tej samej turze kosztuje (TTK paczki − pojedynczy TTK) / 4. Boss korzysta z pojedynczego pomiaru. Dodano 1,5 s dojścia na każdego wroga. Dla powtarzanych fal czas wyznacza zegar obrony.

W każdej turze sumujemy DPS najsilniejszych przeciwników do limitu żywych i mnożymy przez skuteczność 35,0% oraz czas czyszczenia daną ścieżką. Sumujemy obrażenia kolejnych tur. To scenariusz utrzymania pełnej presji aż do ostatniego zabójstwa. Tabela pokazuje szczyt DPS po korekcie celności. Kolumna żywych podaje szczyt / maxAlive fali / maxAlive poziomu; dodatkowy limit globalny wynosi 12.

DPS serii = obrażenia pocisku × liczba pocisków / (celowanie + odstępy w serii + odnowienie). W zwarciu cykl obejmuje zapowiedź, aktywne cięcie i dłuższy z czasów odzyskania gotowości i odnowienia. Haker korzysta z cyklu zakłócenia. Dla Brandta sumujemy obrażenia i czasy wzorców każdej fazy, licząc pociski wachlarza i ważąc DPS udziałem fazy w HP. Pomijamy dodatkową osłonę i przywołanych pomocników w presji bossa.

Środek strefy startowej przypisuje starcie do sekcji. W sekcji zachowujemy kolejność wpisów poziomu. W M01 wybuch masztu przekazuje klucz celu przez RoomScene.reinforceMission. W M03 MissionObjectives przekazuje klucz celu i indeks po przekroczeniu progu obrony. MissionScene uruchamia wpis reinforcementFor o tym kluczu; blokada ponownego startu zapobiega podwójnemu naliczeniu posiłków po sabotażu, także przy aktywacji strefy. Spotkania mogą trwać równolegle.

## Top 15 starć o najwyższej presji

Ranking według największej przewidywanej utraty HP na jednej ze ścieżek. Pełne zestawienie poniżej wskazuje także skoki ponad dwukrotne i ścieżki przekraczające budżet zdrowia.

1. **m15-kamienna / napor** (m15Zastawka) — Ostrze, 836,6% HP.
2. **m06-odlewnia / formowanie-tyl** (m06Rozdzielnia) — Ostrze, 258,2% HP.
3. **m08-kwarantanna / oslona-a** (m08Skrzydlo) — Strzelec, 226,3% HP.
4. **m08-kwarantanna / oslona-b** (m08Skrzydlo) — Strzelec, 226,3% HP.
5. **m03-list-przewozowy / poscig** (m03Pursuit) — Ostrze, 209,3% HP.
6. **m05-adiutant / oslona-ladowiska** (m05Escort) — Ostrze, 209,3% HP.
7. **m08-kwarantanna / oslona-c** (m08Rampa) — Ostrze, 206,2% HP.
8. **m08-kwarantanna / ewakuacja-1** (m08Rampa) — Ostrze, 206,2% HP.
9. **m06-odlewnia / piece** (m06Piece) — Ostrze, 199,9% HP.
10. **m03-list-przewozowy / posterunek-magazynu** (m03Forecourt) — Ostrze, 189,1% HP.
11. **m06-odlewnia / formowanie-front** (m06Formowanie) — Ostrze, 182,9% HP.
12. **m19-pion / mijanka3p50** (m19Mijanka3p50) — Ostrze, 174,9% HP.
13. **m01-maszty / oslona-trzeciego** (m01MastThree) — Ostrze, 166,2% HP.
14. **m05-adiutant / tarcze-suwnic** (m05Shields) — Strzelec, 160,9% HP.
15. **m04-ladunek-klasy-k / wschodni** (m04Junction) — Ostrze, 159,5% HP.

## Starcia w kolejności sekcji

Flagi ścieżek według niezaokrąglonego wyniku: powyżej 60% HP ciężkie, powyżej 100% zabójcze. Zmiana porównuje średnie z trzech ścieżek z poprzednim starciem, również na granicy misji. Skok oznacza wzrost ponad dwukrotny. Strzałka w składzie oddziela kolejne tury.

### m01-maszty — Maszty

| Sekcja / starcie               | Wyzwalacz                    | Fala i skład tur                                                                          |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-wejscie         | strefa                       | m01Approach: assaulter ×2                                                                 | 120 | 2 / 8 / 12 |  7,4 | 4,1 / 3,4 / 3,7    | 30,2 / 25,4 / 27,2    | — / — / —                      | —                                    |
| targ / oslona-pierwszego       | strefa po patrol-wejscie     | m01MastOne: assaulter ×1, turret ×1 → assaulter ×1, gunner ×1                             | 235 | 2 / 2 / 12 |  8,7 | 7,5 / 6,1 / 6,1    | 57,4 / 46,6 / 46,6    | — / — / —                      | —                                    |
| targ / reinforce-mast-1        | wybuch mast-1                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,8                     |
| tunel / patrol-tunel           | strefa po mast-1             | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 12,4 | 9,9 / 8,4 / 8,9    | 102,3 / 86,5 / 91,5   | zabójcze / ciężkie / ciężkie   | —                                    |
| dziedziniec / oslona-drugiego  | strefa po patrol-tunel       | m01MastTwo: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1                             | 355 | 3 / 3 / 12 | 12,4 | 11,8 / 9,9 / 10,4  | 134,4 / 112,6 / 118,3 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / reinforce-mast-2 | wybuch mast-2                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,5, presja spadek ×0,5 |
| zaplecze / patrol-rusztowania  | strefa po helix              | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 12,4 | 9,9 / 8,4 / 8,9    | 102,3 / 86,5 / 91,5   | zabójcze / ciężkie / ciężkie   | —                                    |
| plac / patrol-plac             | strefa po patrol-rusztowania | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 12,4 | 13,6 / 11,4 / 11,9 | 134,0 / 112,8 / 117,7 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / oslona-trzeciego        | strefa po patrol-plac        | m01MastThree: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1 → assaulter ×1, gunner ×1 | 460 | 3 / 4 / 12 | 12,4 | 15,5 / 12,9 / 13,4 | 166,2 / 138,9 / 144,6 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / reinforce-mast-3        | wybuch mast-3                | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 12,4 | 13,6 / 11,4 / 11,9 | 134,0 / 112,8 / 117,7 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |

### m02-punkt-kontrolny — Punkt kontrolny

| Sekcja / starcie           | Wyzwalacz               | Fala i skład tur                    |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------------- | ----------------------- | ----------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / patrol-kordon     | strefa                  | m02Patrol: assaulter ×2, gunner ×1  | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2 | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,4, presja spadek ×0,5 |
| bocznica / rampa           | strefa po patrol-kordon | m02Ramp: gunner ×3, turret ×1       | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 6,9 / 7,4 | 135,6 / 122,8 / 131,7 | zabójcze / zabójcze / zabójcze | —                                    |
| cele / straz-cel           | strefa po rampa         | m02Guards: assaulter ×2, gunner ×2  | 210 | 4 / 6 / 12 | 17,3 | 7,8 / 6,9 / 7,4 | 134,9 / 118,9 / 127,6 | zabójcze / zabójcze / zabójcze | presja spadek ×1,0                   |
| cele / poscig-1            | strefa po cell-1        | m02Pursuit: assaulter ×4            | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 8,0 | 124,5 / 107,5 / 118,6 | zabójcze / zabójcze / zabójcze | presja spadek ×0,9                   |
| cele / poscig-2            | strefa po cell-2        | m02Pursuit: assaulter ×4            | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 8,0 | 124,5 / 107,5 / 118,6 | zabójcze / zabójcze / zabójcze | —                                    |
| dowodztwo / oslona-suwnicy | strefa po cell-2        | m02Ramp: gunner ×3, turret ×1       | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 6,9 / 7,4 | 135,6 / 122,8 / 131,7 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| dowodztwo / egzekutor      | strefa po cell-3        | m02Executor: executor ×1, gunner ×2 | 310 | 3 / 6 / 12 | 15,6 | 6,8 / 5,6 / 6,5 | 106,1 / 86,7 / 100,7  | zabójcze / ciężkie / zabójcze  | czas spadek ×0,9, presja spadek ×0,8 |
| dowodztwo / poscig-3       | strefa po cell-3        | m02Pursuit: assaulter ×4            | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 8,0 | 124,5 / 107,5 / 118,6 | zabójcze / zabójcze / zabójcze | —                                    |

### m03-list-przewozowy — List przewozowy

| Sekcja / starcie                | Wyzwalacz                     | Fala i skład tur                                |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------- | ----------------------------- | ----------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| nabrzeze / patrol-nabrzeze      | strefa                        | m03Quay: assaulter ×3, gunner ×1                | 225 | 3 / 3 / 12 | 12,4 | 8,0 / 6,9 / 7,4    | 98,8 / 84,8 / 91,0    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,9, presja spadek ×0,8 |
| plac-celny / oslona-celna       | strefa po patrol-nabrzeze     | m03Customs: shielder ×2, drone ×2, turret ×1    | 286 | 5 / 5 / 12 | 15,7 | 9,3 / 8,3 / 9,0    | 146,1 / 130,2 / 141,9 | zabójcze / zabójcze / zabójcze | —                                    |
| przedpole / posterunek-magazynu | strefa po oslona-celna        | m03Forecourt: shielder ×2, gunner ×2, turret ×2 | 410 | 4 / 4 / 12 | 15,9 | 11,9 / 10,5 / 11,6 | 189,1 / 167,3 / 185,2 | zabójcze / zabójcze / zabójcze | —                                    |
| magazyn / pierwsza-zmiana       | strefa po posterunek-magazynu | m03Quay: assaulter ×3, gunner ×1                | 225 | 3 / 3 / 12 | 12,4 | 8,0 / 6,9 / 7,4    | 98,8 / 84,8 / 91,0    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,5 |
| magazyn / transfer-1            | terminal:0 przy 25%           | missionPatrol: assaulter ×2, gunner ×1          | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,7 |
| magazyn / transfer-2            | terminal:1 przy 55%           | missionDockShields: shielder ×2, drone ×2       | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 6,8 / 7,5    | 93,9 / 86,1 / 95,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| magazyn / transfer-3            | terminal:2 przy 85%           | missionPatrol: assaulter ×2, gunner ×1          | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,7 |
| magazyn / poscig                | strefa po terminal            | m03Pursuit: assaulter ×3, gunner ×2             | 270 | 5 / 8 / 12 | 21,0 | 10,0 / 8,8 / 9,5   | 209,3 / 184,6 / 200,3 | zabójcze / zabójcze / zabójcze | presja skok ×3,0                     |

### m04-ladunek-klasy-k — Ładunek klasy K

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | ------------------------------------------------ | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| nastawnia / patrol  | strefa              | m04Patrol: assaulter ×2, gunner ×1               | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,2 | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,3 |
| rogatka / rogatka   | strefa po barricade | m04Gate: shielder ×1, gunner ×2, turret ×1       | 250 | 4 / 6 / 12 | 15,9 | 7,5 / 6,5 / 6,7 | 119,8 / 102,7 / 106,7 | zabójcze / zabójcze / zabójcze | —                                    |
| wschodni / wschodni | strefa po switch-1  | m04Junction: assaulter ×2, shielder ×1, drone ×2 | 246 | 5 / 6 / 12 | 17,2 | 9,3 / 8,2 / 8,4 | 159,5 / 140,3 / 144,9 | zabójcze / zabójcze / zabójcze | —                                    |
| rozjazd / executor  | strefa po switch-2  | m04Executor: executor ×1, gunner ×2, drone ×1    | 328 | 4 / 6 / 12 | 19,0 | 8,4 / 7,1 / 8,0 | 159,3 / 134,4 / 151,6 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |

### m05-adiutant — Adiutant

| Sekcja / starcie             | Wyzwalacz           | Fala i skład tur                                                |  HP | Żywi       |  DPS | Czas (s)          | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------------- | ------------------- | --------------------------------------------------------------- | --: | ---------- | ---: | ----------------- | --------------------- | ------------------------------ | ------------------------------------ |
| estakada / tylna-straz       | strefa              | m05RearGuard: assaulter ×2, gunner ×1, turret ×1 → assaulter ×2 | 355 | 4 / 4 / 12 | 15,4 | 11,8 / 9,9 / 10,4 | 149,2 / 124,7 / 130,4 | zabójcze / zabójcze / zabójcze | presja spadek ×0,9                   |
| suwnice / tarcze-suwnic      | strefa po estakada  | m05Shields: shielder ×3, drone ×2                               | 306 | 5 / 5 / 12 | 15,7 | 9,5 / 8,8 / 10,3  | 149,7 / 137,8 / 160,9 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| ladowisko / snajperzy        | strefa po suwnice   | m05Snipers: sniper ×2, gunner ×1, assaulter ×1                  | 175 | 4 / 4 / 12 | 13,9 | 7,3 / 6,3 / 6,7   | 100,8 / 87,0 / 93,4   | zabójcze / ciężkie / ciężkie   | czas spadek ×0,7, presja spadek ×0,6 |
| ladowisko / oslona-ladowiska | strefa po snajperzy | m05Escort: assaulter ×3, gunner ×2                              | 270 | 5 / 8 / 12 | 21,0 | 10,0 / 8,8 / 9,5  | 209,3 / 184,6 / 200,3 | zabójcze / zabójcze / zabójcze | presja skok ×2,1                     |

### m06-odlewnia — Odlewnia

| Sekcja / starcie              | Wyzwalacz                  | Fala i skład tur                                         |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------------- | -------------------------- | -------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-sluza          | strefa                     | m06Sluza: assaulter ×2, gunner ×2                        | 210 | 4 / 4 / 12 | 17,3 | 7,8 / 6,9 / 7,4    | 134,9 / 118,9 / 127,6 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,6 |
| piece / piece                 | strefa po patrol-sluza     | m06Piece: assaulter ×3, gunner ×2, drone ×1              | 288 | 4 / 4 / 12 | 17,3 | 11,5 / 10,3 / 11,1 | 199,9 / 178,4 / 191,3 | zabójcze / zabójcze / zabójcze | —                                    |
| formowanie / formowanie-front | strefa po piece            | m06Formowanie: shielder ×2, gunner ×2, turret ×1         | 340 | 5 / 8 / 12 | 18,8 | 9,7 / 8,5 / 9,5    | 182,9 / 159,9 / 178,3 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,9 |
| formowanie / formowanie-tyl   | strefa po formowanie-front | m06Rozdzielnia: drone ×2, assaulter ×3, gunner ×1        | 261 | 6 / 8 / 12 | 22,9 | 11,3 / 10,1 / 10,6 | 258,2 / 230,7 / 242,5 | zabójcze / zabójcze / zabójcze | —                                    |
| przedpokoj / straz            | strefa po formowanie-tyl   | m06Straz: executor ×1, shielder ×1, sniper ×1, gunner ×1 | 390 | 4 / 8 / 12 | 16,2 | 8,5 / 6,7 / 7,3    | 138,0 / 108,3 / 118,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,7, presja spadek ×0,5 |
| centrum / brandt              | strefa po straz            | m06Brandt: securityChief ×1                              | 900 | 1 / 1 / 12 |  5,6 | 9,9 / 25,2 / 7,8   | 55,1 / 140,1 / 43,1   | — / zabójcze / —               | presja spadek ×0,7                   |

### m07-nocny-dyzur — Nocny dyżur

| Sekcja / starcie                | Wyzwalacz                | Fala i skład tur                                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)        | Flagi ścieżek                 | Zmiana                               |
| ------------------------------- | ------------------------ | ---------------------------------------------------------------- | --: | ---------- | ---: | --------------- | -------------------- | ----------------------------- | ------------------------------------ |
| przychodnia / cisza-hala        | strefa                   | m07CiszaHala: assaulter ×1, helixGuard ×1, drone ×1              | 150 | 3 / 3 / 12 | 11,5 | 5,3 / 4,5 / 4,5 | 60,2 / 52,2 / 52,2   | ciężkie / — / —               | czas spadek ×0,3, presja spadek ×0,7 |
| przychodnia / cisza-magazyn     | strefa                   | m07CiszaMagazyn: helixGuard ×1, assaulter ×1                     | 132 | 2 / 2 / 12 |  8,1 | 3,7 / 3,0 / 3,0 | 29,5 / 24,4 / 24,4   | — / — / —                     | czas spadek ×0,7, presja spadek ×0,5 |
| przychodnia / alarm-hala        | po alarmie (przychodnia) | m07Hala: shielder ×1, helixGuard ×1, helixMedic ×1               | 194 | 3 / 6 / 12 |  7,8 | 5,4 / 4,5 / 4,5 | 42,1 / 35,4 / 35,4   | — / — / —                     | —                                    |
| przychodnia / wieza-magazynu    | po alarmie (przychodnia) | m07Magazyn: turret ×1, drone ×1                                  |  88 | 2 / 4 / 12 |  6,4 | 3,5 / 3,0 / 3,0 | 22,4 / 19,4 / 19,4   | — / — / —                     | czas spadek ×0,7, presja spadek ×0,5 |
| serwerownia / czujnik-serwera   | serwer:0 przy 60%        | m07Serwer: assaulter ×2, helixGuard ×1                           | 192 | 3 / 5 / 12 | 11,8 | 5,8 / 5,0 / 5,2 | 68,6 / 58,2 / 61,1   | ciężkie / — / ciężkie         | presja skok ×3,1                     |
| serwerownia / alarm-serwerownia | strefa po serwer         | m07Alarm: shielder ×1, assaulter ×2, gunner ×1                   | 255 | 4 / 6 / 12 | 15,3 | 7,8 / 6,5 / 6,7 | 118,7 / 99,0 / 102,9 | zabójcze / ciężkie / zabójcze | —                                    |
| targ / poscig-targ-1            | strefa po serwer         | m07Poscig1: assaulter ×2, drone ×2                               | 156 | 4 / 6 / 12 | 14,2 | 7,4 / 6,7 / 6,9 | 104,8 / 94,6 / 98,4  | zabójcze / ciężkie / ciężkie  | presja spadek ×0,9                   |
| targ / poscig-targ-2            | strefa po poscig-targ-1  | m07Poscig2: shielder ×1, helixGuard ×1, helixMedic ×1, hacker ×1 | 218 | 4 / 6 / 12 |  7,9 | 7,0 / 6,1 / 6,1 | 55,2 / 47,8 / 47,8   | — / — / —                     | czas spadek ×0,9, presja spadek ×0,5 |
| targ / blokada-windy            | strefa po poscig-targ-2  | m07Blokada: shielder ×2, helixGuard ×1, turret ×1                | 322 | 4 / 6 / 12 | 13,3 | 7,8 / 6,6 / 7,3 | 102,9 / 87,2 / 96,9  | zabójcze / ciężkie / ciężkie  | —                                    |

### m08-kwarantanna — Kwarantanna

| Sekcja / starcie       | Wyzwalacz            | Fala i skład tur                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------- | -------------------- | ------------------------------------------------ | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / kordon        | strefa               | m08Kordon: gunner ×2, shielder ×1                | 180 | 3 / 6 / 12 | 12,9 | 5,6 / 5,0 / 5,2 | 72,4 / 63,8 / 67,0    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,7 |
| skrzydlo-a / oslona-a  | strefa po kordon     | m08Skrzydlo: gunner ×2, rozstrojony ×3           | 225 | 5 / 6 / 12 | 23,7 | 9,4 / 8,8 / 9,5 | 222,5 / 208,5 / 226,3 | zabójcze / zabójcze / zabójcze | presja skok ×3,2                     |
| skrzydlo-b / oslona-b  | strefa po grupa-a    | m08Skrzydlo: gunner ×2, rozstrojony ×3           | 225 | 5 / 6 / 12 | 23,7 | 9,4 / 8,8 / 9,5 | 222,5 / 208,5 / 226,3 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / oslona-c | strefa po grupa-b    | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×2 | 270 | 5 / 6 / 12 | 22,1 | 9,3 / 8,4 / 8,9 | 206,2 / 185,2 / 196,2 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0, presja spadek ×0,9 |
| winda / ewakuacja-1    | ewakuacja:0 przy 20% | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×2 | 270 | 5 / 6 / 12 | 22,1 | 9,3 / 8,4 / 8,9 | 206,2 / 185,2 / 196,2 | zabójcze / zabójcze / zabójcze | —                                    |
| winda / ewakuacja-2    | ewakuacja:1 przy 60% | m08Rozstrojeni: rozstrojony ×4                   | 180 | 4 / 6 / 12 | 18,4 | 7,6 / 7,3 / 8,0 | 140,5 / 133,9 / 147,7 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,7 |

### m09-brat — Brat

| Sekcja / starcie    | Wyzwalacz          | Fala i skład tur                              |  HP | Żywi       |  DPS | Czas (s)         | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------ | --------------------------------------------- | --: | ---------- | ---: | ---------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kladki / kordon     | strefa             | m09Kordon: assaulter ×2, gunner ×1            | 165 | 3 / 8 / 12 | 12,4 | 5,8 / 5,0 / 5,2  | 72,1 / 61,2 / 64,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,5 |
| kontrola / kontrola | strefa po kordon   | m09Kontrola: shielder ×1, gunner ×2, drone ×1 | 198 | 4 / 8 / 12 | 16,3 | 7,2 / 6,5 / 6,7  | 117,4 / 105,3 / 109,4 | zabójcze / zabójcze / zabójcze | —                                    |
| pokaz / oslona      | strefa po kontrola | m09Oslona: assaulter ×3, hacker ×1            | 204 | 4 / 8 / 12 | 11,2 | 7,8 / 6,9 / 7,4  | 87,8 / 76,9 / 82,5    | ciężkie / ciężkie / ciężkie    | presja spadek ×0,7                   |
| pojedynek / tymon   | strefa po oslona   | m09Tymon: securityChief ×1                    | 900 | 1 / 8 / 12 |  5,6 | 9,9 / 25,2 / 7,8 | 55,1 / 140,1 / 43,1   | — / zabójcze / —               | presja spadek ×1,0                   |
| rampa / poscig      | strefa po opaska   | m09Poscig: assaulter ×2, gunner ×2            | 210 | 4 / 8 / 12 | 17,3 | 7,8 / 6,9 / 7,4  | 134,9 / 118,9 / 127,6 | zabójcze / zabójcze / zabójcze | czas spadek ×0,5                     |
| rampa / obrona-1    | brama:0 przy 25%   | m09Poscig: assaulter ×2, gunner ×2            | 210 | 4 / 8 / 12 | 17,3 | 7,8 / 6,9 / 7,4  | 134,9 / 118,9 / 127,6 | zabójcze / zabójcze / zabójcze | —                                    |
| rampa / obrona-2    | brama:1 przy 50%   | missionDockShields: shielder ×2, drone ×2     | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 6,8 / 7,5  | 93,9 / 86,1 / 95,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×1,0, presja spadek ×0,7 |
| rampa / obrona-3    | brama:2 przy 80%   | m09Poscig: assaulter ×2, gunner ×2            | 210 | 4 / 8 / 12 | 17,3 | 7,8 / 6,9 / 7,4  | 134,9 / 118,9 / 127,6 | zabójcze / zabójcze / zabójcze | —                                    |

### m10-archiwum — Archiwum

| Sekcja / starcie       | Wyzwalacz           | Fala i skład tur                     |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)        | Flagi ścieżek                 | Zmiana                               |
| ---------------------- | ------------------- | ------------------------------------ | --: | ---------- | ---: | --------------- | -------------------- | ----------------------------- | ------------------------------------ |
| pasaz / alarm-pasaz    | strefa              | m10Patrol: sniper ×2, drone ×1       |  88 | 3 / 6 / 12 |  8,7 | 5,2 / 4,7 / 5,2 | 44,7 / 41,0 / 45,0   | — / — / —                     | czas spadek ×0,7, presja spadek ×0,3 |
| wieza / straz-archiwum | strefa              | m10Guard: sniper ×2, turret ×2       | 210 | 4 / 6 / 12 | 11,3 | 7,7 / 6,8 / 7,4 | 86,3 / 76,1 / 82,9   | ciężkie / ciężkie / ciężkie   | —                                    |
| archiwum / transfer-1  | transfer:0 przy 10% | m10Transfer: gunner ×2, shielder ×1  | 180 | 3 / 6 / 12 | 12,9 | 5,6 / 5,0 / 5,2 | 72,4 / 63,8 / 67,0   | ciężkie / ciężkie / ciężkie   | czas spadek ×0,7, presja spadek ×0,8 |
| archiwum / transfer-2  | transfer:1 przy 50% | m10Commander: executor ×1, gunner ×2 | 310 | 3 / 6 / 12 | 15,6 | 6,8 / 5,6 / 6,5 | 106,1 / 86,7 / 100,7 | zabójcze / ciężkie / zabójcze | —                                    |
| archiwum / poscig      | wybuch rdzen        | m10Pursuit: shielder ×1, gunner ×2   | 180 | 3 / 6 / 12 | 12,9 | 5,6 / 5,0 / 5,2 | 72,4 / 63,8 / 67,0   | ciężkie / ciężkie / ciężkie   | czas spadek ×0,8, presja spadek ×0,7 |
| szyb / blokada-szybu   | strefa po rdzen     | m10Exit: sniper ×2, drone ×2         | 106 | 4 / 6 / 12 | 12,1 | 6,9 / 6,5 / 6,9 | 82,9 / 77,8 / 83,5   | ciężkie / ciężkie / ciężkie   | —                                    |

### m11-nadajnik — Nadajnik

| Sekcja / starcie    | Wyzwalacz             | Fala i skład tur                              |  HP | Żywi      |  DPS | Czas (s)        | Utrata HP (%)       | Flagi ścieżek                | Zmiana                               |
| ------------------- | --------------------- | --------------------------------------------- | --: | --------- | ---: | --------------- | ------------------- | ---------------------------- | ------------------------------------ |
| lacznik / patrol    | strefa                | m11Patrol: drone ×1, gunner ×1                |  63 | 2 / 2 / 8 |  8,4 | 3,3 / 3,0 / 3,0 | 27,9 / 25,4 / 25,4  | — / — / —                    | czas spadek ×0,5, presja spadek ×0,3 |
| zaplecze / agregaty | strefa                | m11Guard: gunner ×2                           |  90 | 2 / 2 / 8 |  9,9 | 3,7 / 3,4 / 3,7 | 36,8 / 34,1 / 36,5  | — / — / —                    | —                                    |
| zaplecze / gzyms    | strefa                | m11Lookout: sniper ×1                         |  35 | 1 / 1 / 8 |  2,6 | 1,8 / 1,5 / 1,5 | 4,6 / 4,0 / 4,0     | — / — / —                    | czas spadek ×0,4, presja spadek ×0,1 |
| maszt / zwiad       | transmisja:0 przy 0%  | m11Scout: drone ×4                            |  72 | 4 / 4 / 8 | 13,6 | 6,7 / 6,6 / 6,7 | 91,4 / 90,5 / 91,2  | ciężkie / ciężkie / ciężkie  | czas skok ×4,2, presja skok ×21,7    |
| maszt / zachod      | transmisja:1 przy 10% | m11HackWest: hacker ×2                        |  48 | 2 / 2 / 8 |  0,2 | 3,3 / 3,2 / 3,2 | 0,7 / 0,7 / 0,7     | — / — / —                    | czas spadek ×0,5, presja spadek ×0,0 |
| maszt / ostrzel     | transmisja:2 przy 35% | m11Snipers: sniper ×4                         | 140 | 4 / 4 / 8 | 10,5 | 7,3 / 6,6 / 8,0 | 76,1 / 69,7 / 84,2  | ciężkie / ciężkie / ciężkie  | czas skok ×2,2, presja skok ×104,4   |
| maszt / dwa-wezly   | transmisja:3 przy 35% | m11HackPair: hacker ×2                        |  48 | 2 / 2 / 8 |  0,2 | 3,3 / 3,2 / 3,2 | 0,7 / 0,7 / 0,7     | — / — / —                    | czas spadek ×0,4, presja spadek ×0,0 |
| maszt / desant      | transmisja:4 przy 70% | m11Assault: gunner ×1, assaulter ×1, drone ×2 | 141 | 4 / 4 / 8 | 15,5 | 7,0 / 6,3 / 6,3 | 107,6 / 96,8 / 97,1 | zabójcze / ciężkie / ciężkie | presja skok ×136,8                   |
| zejscie / poscig    | strefa po transmisja  | m11Pursuit: assaulter ×2, drone ×1            | 138 | 3 / 3 / 8 | 10,8 | 5,7 / 5,0 / 5,2 | 61,2 / 53,5 / 56,2  | ciężkie / — / —              | czas spadek ×0,8, presja spadek ×0,6 |

### m12-sluza — Śluza

| Sekcja / starcie     | Wyzwalacz | Fala i skład tur                            |  HP | Żywi      |  DPS | Czas (s)        | Utrata HP (%)      | Flagi ścieżek   | Zmiana                               |
| -------------------- | --------- | ------------------------------------------- | --: | --------- | ---: | --------------- | ------------------ | --------------- | ------------------------------------ |
| filtry / inspekcja   | strefa    | m12Filtry: drone ×2, turret ×1              | 106 | 3 / 3 / 8 |  9,8 | 5,2 / 4,7 / 4,8 | 51,1 / 46,5 / 46,7 | — / — / —       | czas spadek ×0,9, presja spadek ×0,8 |
| komora-a / straz     | strefa    | m12Pomost: gunner ×2                        |  90 | 2 / 2 / 8 |  9,9 | 3,7 / 3,4 / 3,7 | 36,8 / 34,1 / 36,5 | — / — / —       | czas spadek ×0,7, presja spadek ×0,7 |
| komora-b / pompy     | strefa    | m12Pompy: gunner ×1, assaulter ×1, drone ×1 | 123 | 3 / 3 / 8 | 12,1 | 5,3 / 4,5 / 4,5 | 63,3 / 54,9 / 54,9 | ciężkie / — / — | —                                    |
| komora-b / wiezyczki | strefa    | m12Wieze: turret ×2                         | 140 | 2 / 2 / 8 |  6,0 | 4,1 / 3,5 / 3,7 | 24,5 / 21,2 / 22,1 | — / — / —       | czas spadek ×0,8, presja spadek ×0,4 |

### m13-kamerton — Kamerton

| Sekcja / starcie               | Wyzwalacz                | Fala i skład tur                     |   HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)      | Flagi ścieżek               | Zmiana                               |
| ------------------------------ | ------------------------ | ------------------------------------ | ---: | ---------- | ---: | ------------------ | ------------------ | --------------------------- | ------------------------------------ |
| magazyn / Magazyn              | strefa                   | m13Magazyn: gunner ×2, shielder ×1   |  180 | 3 / 6 / 10 | 12,9 | 5,6 / 5,0 / 5,2    | 72,4 / 63,8 / 67,0 | ciężkie / ciężkie / ciężkie | presja skok ×3,0                     |
| skrzydlo-wsch / Wsch1          | skrzydlo-wsch:0 przy 0%  | m13Wsch1: assaulter ×2, gunner ×1    |  165 | 3 / 6 / 10 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2 | ciężkie / ciężkie / ciężkie | presja spadek ×1,0                   |
| skrzydlo-wsch / Wsch2          | skrzydlo-wsch:1 przy 56% | m13Wsch2: assaulter ×2, drone ×1     |  138 | 3 / 6 / 10 | 10,8 | 5,7 / 5,0 / 5,2    | 61,2 / 53,5 / 56,2 | ciężkie / — / —             | czas spadek ×1,0, presja spadek ×0,9 |
| skrzydlo-zach / Galeria        | strefa                   | m13Galeria: gunner ×2                |   90 | 2 / 6 / 10 |  9,9 | 3,7 / 3,4 / 3,7    | 36,8 / 34,1 / 36,5 | — / — / —                   | czas spadek ×0,7, presja spadek ×0,6 |
| skrzydlo-zach / Zach1          | skrzydlo-zach:0 przy 0%  | m13Zach1: assaulter ×2, gunner ×1    |  165 | 3 / 6 / 10 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2 | ciężkie / ciężkie / ciężkie | —                                    |
| skrzydlo-zach / Zach2          | skrzydlo-zach:1 przy 56% | m13Zach2: assaulter ×2, drone ×1     |  138 | 3 / 6 / 10 | 10,8 | 5,7 / 5,0 / 5,2    | 61,2 / 53,5 / 56,2 | ciężkie / — / —             | czas spadek ×1,0, presja spadek ×0,9 |
| skrzydlo-pln / Obstawa         | strefa                   | m13Obstawa: executor ×1, shielder ×1 |  310 | 2 / 6 / 10 |  8,7 | 5,0 / 3,6 / 4,3    | 43,3 / 31,4 / 37,1 | — / — / —                   | czas spadek ×0,8, presja spadek ×0,7 |
| skrzydlo-pln / Wieze           | strefa                   | m13Wieze: turret ×1                  |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5    | — / — / —                   | czas spadek ×0,4, presja spadek ×0,1 |
| skrzydlo-pln / Wieza-wschodnia | strefa                   | m13Wieze: turret ×1                  |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5    | — / — / —                   | —                                    |
| skrzydlo-pln / Pln1            | skrzydlo-pln:0 przy 0%   | m13Pln1: assaulter ×2, gunner ×1     |  165 | 3 / 6 / 10 | 12,4 | 5,8 / 5,0 / 5,2    | 72,1 / 61,2 / 64,2 | ciężkie / ciężkie / ciężkie | czas skok ×3,2, presja skok ×13,3    |
| skrzydlo-pln / Pln2            | skrzydlo-pln:1 przy 56%  | m13Pln2: assaulter ×2, drone ×1      |  138 | 3 / 6 / 10 | 10,8 | 5,7 / 5,0 / 5,2    | 61,2 / 53,5 / 56,2 | ciężkie / — / —             | czas spadek ×1,0, presja spadek ×0,9 |
| hala / Lind                    | strefa po skrzydlo-pln   | m13Lind: lind ×1                     | 2600 | 1 / 6 / 10 |  1,1 | 21,9 / 68,4 / 20,3 | 24,5 / 76,6 / 22,7 | — / ciężkie / —             | czas skok ×7,0, presja spadek ×0,7   |

### m14-palacz — Palacz

| Sekcja / starcie        | Wyzwalacz              | Fala i skład tur                                                                   |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)       | Flagi ścieżek                | Zmiana                               |
| ----------------------- | ---------------------- | ---------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | ------------------- | ---------------------------- | ------------------------------------ |
| uliczka / uliczka       | strefa                 | m14Uliczka: assaulter ×2, drone ×1                                                 | 138 | 3 / 8 / 10 | 10,8 | 5,7 / 5,0 / 5,2    | 61,2 / 53,5 / 56,2  | ciężkie / — / —              | czas spadek ×0,1                     |
| przepompownia / przelot | punkt-a:0 przy 30%     | m14Przelot: drone ×1                                                               |  18 | 1 / 8 / 10 |  3,4 | 1,6 / 1,5 / 1,5    | 5,4 / 5,2 / 5,2     | — / — / —                    | czas spadek ×0,3, presja spadek ×0,1 |
| nastawnia / obstawa     | strefa                 | m14Nastawnia: gunner ×1, shielder ×1, sniper ×1                                    | 170 | 3 / 8 / 10 | 10,5 | 5,4 / 4,5 / 4,5    | 57,1 / 48,0 / 48,0  | — / — / —                    | czas skok ×3,1, presja skok ×9,7     |
| wezel / zasadzka        | strefa po przekaznik-b | m14Zasadzka: assaulter ×1, shielder ×1, sniper ×1 → gunner ×1, hacker ×1, drone ×1 | 272 | 3 / 8 / 10 |  9,3 | 10,5 / 9,1 / 9,1   | 93,5 / 80,8 / 80,8  | ciężkie / ciężkie / ciężkie  | —                                    |
| wezel / dowodca         | strefa po zasadzka     | m14Dowodca: orbisStrikeLead ×1, shielder ×2, hacker ×1                             | 889 | 4 / 8 / 10 |  8,5 | 12,3 / 11,1 / 11,1 | 104,2 / 94,2 / 94,0 | zabójcze / ciężkie / ciężkie | —                                    |
| odwrot / niedobitki     | strefa                 | m14Odwrot: assaulter ×2                                                            | 120 | 2 / 8 / 10 |  7,4 | 4,1 / 3,4 / 3,7    | 30,2 / 25,4 / 27,2  | — / — / —                    | czas spadek ×0,3, presja spadek ×0,3 |

### m15-kamienna — Kamienna

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                                                                    |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | --------------------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| stacja / wylom      | strefa              | m15Wylom: assaulter ×1, gunner ×1, drone ×1 → assaulter ×1, drone ×1                                | 201 | 3 / 3 / 12 | 12,1 | 8,8 / 7,6 / 7,6    | 88,2 / 76,4 / 76,4    | ciężkie / ciężkie / ciężkie    | czas skok ×2,1, presja skok ×2,9     |
| stacja / kladka     | strefa po antresola | m15Kladka: sniper ×1, hacker ×2, shielder ×1                                                        | 173 | 4 / 4 / 12 |  5,6 | 7,0 / 6,3 / 6,3    | 38,8 / 34,9 / 35,0    | — / — / —                      | czas spadek ×0,8, presja spadek ×0,5 |
| stacja / ekstrakcja | strefa po lacznosc  | m15Magazyn: executor ×1, shielder ×2, drone ×1                                                      | 418 | 4 / 4 / 12 | 15,0 | 8,8 / 7,2 / 8,6    | 131,4 / 107,7 / 128,4 | zabójcze / zabójcze / zabójcze | presja skok ×3,4                     |
| stacja / napor      | strefa po magazyn   | m15Zastawka: turret ×1, assaulter ×1, gunner ×1, shielder ×1 → assaulter ×1, gunner ×1, shielder ×1 | 460 | 3 / 3 / 12 | 11,7 | 72,0 / 72,0 / 72,0 | 836,6 / 836,6 / 836,6 | zabójcze / zabójcze / zabójcze | czas skok ×8,8, presja skok ×6,8     |

### m16-sala-monitorow — Sala monitorów

| Sekcja / starcie                    | Wyzwalacz                                             | Fala i skład tur                               |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)      | Flagi ścieżek               | Zmiana                               |
| ----------------------------------- | ----------------------------------------------------- | ---------------------------------------------- | --: | ---------- | ---: | --------------- | ------------------ | --------------------------- | ------------------------------------ |
| hala / kameryHali                   | strefa                                                | m16KameryHali: drone ×3                        |  54 | 3 / 6 / 14 | 10,2 | 5,0 / 4,9 / 5,0 | 51,1 / 50,4 / 50,7 | — / — / —                   | czas spadek ×0,1, presja spadek ×0,1 |
| hala / wartownikHali                | strefa                                                | m16WartownikHali: gunner ×1                    |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5 | 8,7 / 7,5 / 7,5    | — / — / —                   | czas spadek ×0,3, presja spadek ×0,2 |
| korytarz / alarm-korytarz           | po alarmie (hala)                                     | m16Grodzie: hacker ×1, assaulter ×1, turret ×1 | 154 | 3 / 6 / 14 |  6,8 | 5,4 / 4,5 / 4,5 | 36,9 / 31,0 / 31,0 | — / — / —                   | czas skok ×3,0, presja skok ×4,2     |
| korytarz / alarm-korytarz-przedpole | po alarmie (przedpole)                                | m16Grodzie: hacker ×1, assaulter ×1, turret ×1 | 154 | 3 / 6 / 14 |  6,8 | 5,4 / 4,5 / 4,5 | 36,9 / 31,0 / 31,0 | — / — / —                   | —                                    |
| przedpole / kameraPrzedpola         | strefa                                                | m16KameraPrzedpola: drone ×1                   |  18 | 1 / 6 / 14 |  3,4 | 1,6 / 1,5 / 1,5 | 5,4 / 5,2 / 5,2    | — / — / —                   | czas spadek ×0,3, presja spadek ×0,2 |
| przedpole / wartaPrzedpola          | strefa                                                | m16WartaPrzedpola: gunner ×1                   |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5 | 8,7 / 7,5 / 7,5    | — / — / —                   | —                                    |
| przedpole / wartaPolnocna           | strefa                                                | m16WartaPolnocna: gunner ×1                    |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5 | 8,7 / 7,5 / 7,5    | — / — / —                   | —                                    |
| sala / ochrona-sali-1               | pobieranie:0 przy 18% po alarmie (hala lub przedpole) | m16Ochrona1: assaulter ×2, gunner ×1           | 165 | 3 / 6 / 14 | 12,4 | 5,8 / 5,0 / 5,2 | 72,1 / 61,2 / 64,2 | ciężkie / ciężkie / ciężkie | czas skok ×3,3, presja skok ×8,3     |
| sala / ochrona-sali-2               | pobieranie:1 przy 64% po alarmie (hala lub przedpole) | m16Ochrona2: hacker ×1, assaulter ×2           | 144 | 3 / 6 / 14 |  7,5 | 5,7 / 5,0 / 5,2 | 42,5 / 37,2 / 39,0 | — / — / —                   | czas spadek ×1,0, presja spadek ×0,6 |

### m17-przerwa-w-dostawie — Przerwa w dostawie

| Sekcja / starcie                 | Wyzwalacz | Fala i skład tur                                   |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)      | Flagi ścieżek               | Zmiana                               |
| -------------------------------- | --------- | -------------------------------------------------- | --: | ---------- | ---: | --------------- | ------------------ | --------------------------- | ------------------------------------ |
| huty-podejscie / huty-patrol     | strefa    | m17HutyPatrol: assaulter ×1, gunner ×1, drone ×1   | 123 | 3 / 8 / 10 | 12,1 | 5,3 / 4,5 / 4,5 | 63,3 / 54,9 / 54,9 | ciężkie / — / —             | czas spadek ×0,9                     |
| huty / huty-obstawa              | strefa    | m17HutyObstawa: gunner ×2, assaulter ×1            | 150 | 3 / 8 / 10 | 13,6 | 5,6 / 5,0 / 5,2 | 76,6 / 67,4 / 70,8 | ciężkie / ciężkie / ciężkie | —                                    |
| huty / huty-elita                | strefa    | m17HutyElita: executor ×1                          | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8 | 17,6 / 12,1 / 15,8 | — / — / —                   | czas spadek ×0,5, presja spadek ×0,2 |
| bulwar-podejscie / bulwar-patrol | strefa    | m17BulwarPatrol: assaulter ×1, gunner ×1, drone ×1 | 123 | 3 / 8 / 10 | 12,1 | 5,3 / 4,5 / 4,5 | 63,3 / 54,9 / 54,9 | ciężkie / — / —             | presja skok ×3,8                     |
| bulwar / bulwar-obstawa          | strefa    | m17BulwarObstawa: sniper ×2, hacker ×2, drone ×1   | 136 | 5 / 8 / 10 |  8,9 | 8,5 / 8,0 / 8,4 | 75,1 / 70,8 / 75,0 | ciężkie / ciężkie / ciężkie | —                                    |
| bulwar / bulwar-elita            | strefa    | m17BulwarElita: executor ×1                        | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8 | 17,6 / 12,1 / 15,8 | — / — / —                   | czas spadek ×0,3, presja spadek ×0,2 |
| tama-podejscie / tama-patrol     | strefa    | m17TamaPatrol: assaulter ×1, gunner ×1, drone ×1   | 123 | 3 / 8 / 10 | 12,1 | 5,3 / 4,5 / 4,5 | 63,3 / 54,9 / 54,9 | ciężkie / — / —             | presja skok ×3,8                     |
| tama / tama-obstawa              | strefa    | m17TamaObstawa: turret ×2, hacker ×1               | 164 | 3 / 8 / 10 |  6,1 | 5,7 / 5,1 / 5,2 | 34,6 / 30,9 / 31,8 | — / — / —                   | presja spadek ×0,6                   |
| tama / tama-elita                | strefa    | m17TamaElita: executor ×1                          | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8 | 17,6 / 12,1 / 15,8 | — / — / —                   | czas spadek ×0,5, presja spadek ×0,5 |

### m18-strojenie — Strojenie

| Sekcja / starcie | Wyzwalacz | Fala i skład tur                                      |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)      | Flagi ścieżek | Zmiana                               |
| ---------------- | --------- | ----------------------------------------------------- | --: | ---------- | ---: | --------------- | ------------------ | ------------- | ------------------------------------ |
| targ / krag      | strefa    | m18Krag: assaulter ×3, gunner ×1                      | 225 | 4 / 8 / 10 |  2,3 | 8,0 / 6,9 / 7,4 | 18,7 / 16,1 / 17,2 | — / — / —     | czas skok ×2,8                       |
| pasaze / pasaz   | strefa    | m18Pasaz: drone ×3                                    |  54 | 3 / 8 / 10 | 10,2 | 5,0 / 4,9 / 5,0 | 51,1 / 50,4 / 50,7 | — / — / —     | czas spadek ×0,7, presja skok ×2,9   |
| wezel / wezel    | strefa    | m18Wezel: shielder ×2, gunner ×1, drone ×1, hacker ×1 | 267 | 5 / 8 / 10 |  5,1 | 9,0 / 8,1 / 8,8 | 45,9 / 41,3 / 45,0 | — / — / —     | presja spadek ×0,9                   |
| plac / tymon     | strefa    | m18Tymon: executor ×1                                 | 220 | 1 / 8 / 10 |  0,8 | 3,1 / 2,1 / 2,8 | 2,6 / 1,8 / 2,3    | — / — / —     | czas spadek ×0,3, presja spadek ×0,1 |
| plac / obstawa   | strefa    | m18Obstawa: gunner ×2, drone ×1                       | 108 | 3 / 8 / 10 |  4,9 | 5,3 / 5,0 / 5,2 | 25,7 / 24,0 / 25,2 | — / — / —     | presja skok ×11,3                    |

### m19-pion — Pion

| Sekcja / starcie      | Wyzwalacz         | Fala i skład tur                                  |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| --------------------- | ----------------- | ------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| winda-1 / mijanka1p30 | winda w1 przy 30% | m19Mijanka1p30: assaulter ×2, drone ×1            | 138 | 3 / 8 / 12 | 10,8 | 5,7 / 5,0 / 5,2 | 61,2 / 53,5 / 56,2    | ciężkie / — / —                | presja skok ×2,3                     |
| winda-1 / mijanka1p60 | winda w1 przy 60% | m19Mijanka1p60: gunner ×1, hacker ×1              |  69 | 2 / 8 / 12 |  5,1 | 3,3 / 3,0 / 3,0 | 16,9 / 15,4 / 15,4    | — / — / —                      | czas spadek ×0,6, presja spadek ×0,3 |
| pomost-bulwar / wieze | strefa po kod-2   | m19Wieze: sniper ×3                               | 105 | 3 / 8 / 12 |  7,9 | 5,4 / 4,9 / 5,8 | 42,7 / 38,9 / 46,1    | — / — / —                      | presja skok ×2,7                     |
| winda-2 / mijanka2p35 | winda w2 przy 35% | m19Mijanka2p35: hacker ×2, drone ×1               |  66 | 3 / 8 / 12 |  3,6 | 4,9 / 4,7 / 4,8 | 17,7 / 17,2 / 17,3    | — / — / —                      | czas spadek ×0,9, presja spadek ×0,4 |
| winda-3 / mijanka3p50 | winda w3 przy 50% | m19Mijanka3p50: assaulter ×2, gunner ×1, drone ×2 | 201 | 5 / 8 / 12 | 19,2 | 9,1 / 8,2 / 8,4 | 174,9 / 156,7 / 161,8 | zabójcze / zabójcze / zabójcze | presja skok ×9,5                     |
| korona / straz        | strefa            | m19Straz: shielder ×1, gunner ×2                  | 180 | 3 / 8 / 12 | 12,9 | 5,6 / 5,0 / 5,2 | 72,4 / 63,8 / 67,0    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,4 |

### m20-cisza — Cisza

| Sekcja / starcie   | Wyzwalacz           | Fala i skład tur                              |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------ | ------------------- | --------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| pierscien / anteny | strefa              | m20Anteny: turret ×2, drone ×2                | 176 | 4 / 8 / 14 | 12,8 | 7,4 / 6,8 / 6,9    | 94,5 / 86,6 / 88,7    | ciężkie / ciężkie / ciężkie    | —                                    |
| bufor / bufor      | strefa              | m20Bufor: assaulter ×2, shielder ×2           | 300 | 4 / 8 / 14 |  1,9 | 8,2 / 7,0 / 8,0    | 15,9 / 13,5 / 15,4    | — / — / —                      | presja spadek ×0,2                   |
| korytarz / galeria | strefa              | m20Galeria: sniper ×1                         |  35 | 1 / 8 / 14 |  2,6 | 1,8 / 1,5 / 1,5    | 4,6 / 4,0 / 4,0       | — / — / —                      | czas spadek ×0,2, presja spadek ×0,3 |
| wezel / szyny      | strefa              | m20Szyny: turret ×4                           | 280 | 4 / 8 / 14 | 12,0 | 8,4 / 7,6 / 8,0    | 101,0 / 90,9 / 96,2   | zabójcze / ciężkie / ciężkie   | czas skok ×5,0, presja skok ×22,9    |
| wezel / obstawa    | strefa              | m20Obstawa: assaulter ×2, gunner ×2, drone ×2 | 246 | 6 / 8 / 14 |  9,3 | 11,1 / 10,1 / 10,6 | 103,5 / 94,2 / 99,0   | zabójcze / ciężkie / ciężkie   | —                                    |
| wezel / port       | strefa po nosnik    | m20Port: hacker ×2, gunner ×2, drone ×1       | 156 | 5 / 8 / 14 |  4,9 | 28,0 / 28,0 / 28,0 | 135,9 / 135,9 / 135,9 | zabójcze / zabójcze / zabójcze | czas skok ×2,6                       |
| wezel / desant     | transfer:0 przy 80% | m20Desant: assaulter ×2, gunner ×1            | 165 | 3 / 8 / 14 |  1,8 | 5,8 / 5,8 / 5,2    | 13,0 / 12,0 / 9,4     | — / — / —                      | czas spadek ×0,2, presja spadek ×0,1 |

Bez walki — biuro.

## Eskorty

| Misja / cel                   |  HP | m/s | Trasa (m) | Jazda bez postojów (s) | Postoje | Celujących | Celowany DPS | Zapas HP | Flaga <25% |
| ----------------------------- | --: | --: | --------: | ---------------------: | ------: | ---------: | -----------: | -------: | ---------- |
| m04-ladunek-klasy-k / payload | 400 | 3,5 |     228,0 |                   65,1 |       6 |          6 |         20,6 |    59,4% | —          |

**m16-sala-monitorow / Bajt** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 159,5 m (35,4 s marszu). Kryjówki: 5.

Przy stanowisku Bajta (25 s) alarm sprowadza 2 fale. Gdy Bajt jest bliższy każdemu strzelającemu niż gracz, przejęcie całego modelowanego ostrzału daje 105,4 HP obrażeń i 12,2% zapasu. Bez alarmu te posiłki zadają 0. Podział ognia na trasie zależy od pozycji.

**m18-strojenie / Tymon** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 32,1 m (7,1 s marszu). Kryjówki: 0.

Po uwolnieniu Tymona przeciwnicy nie wybierają go jako celu, a filtr obrażeń NPC zeruje trafienia. Celowany DPS 0, zapas 100%.

Celowany DPS to najwyższa wśród tur oczekiwana suma DPS sabotażystów. Model uśrednia tasowaną kolejkę spawnów i trzy ścieżki gracza. Na zauważenie zasadzki zakłada 1,5 s (jeden odcinek dojścia z modelu). Następnie na każdy cel przypada dojście i pojedynczy TTK. Ekspozycja kolejnego celu uwzględnia odstęp spawnów. Przy czystej linii ognia model zakłada trafienie dużego wagonu każdym atakiem. Osłony, prowokacja i przypadkowe trafienia zmieniają rzeczywisty wynik. HUD pokazuje bieżące i maksymalne HP wagonu.

m04-ladunek-klasy-k: oczekiwana utrata 162,3 HP z 400, zapas 59,4%.

## Krzywa misji

Każde starcie i każda ścieżka mają równą wagę w średniej misji.

| Misja                  | Starcia | Średni czas (s) | Średnia utrata HP (%) | Zmiana względem poprzedniej misji    |
| ---------------------- | ------: | --------------: | --------------------: | ------------------------------------ |
| m01-maszty             |      10 |             8,8 |                  91,1 | —                                    |
| m02-punkt-kontrolny    |       8 |             7,1 |                 112,7 | czas spadek ×0,8                     |
| m03-list-przewozowy    |       8 |             7,8 |                 115,6 | —                                    |
| m04-ladunek-klasy-k    |       4 |             7,2 |                 118,0 | czas spadek ×0,9                     |
| m05-adiutant           |       4 |             9,1 |                 144,0 | —                                    |
| m06-odlewnia           |       6 |            10,0 |                 155,9 | —                                    |
| m07-nocny-dyzur        |       9 |             5,4 |                  61,5 | czas spadek ×0,5, presja spadek ×0,4 |
| m08-kwarantanna        |       6 |             8,2 |                 173,1 | presja skok ×2,8                     |
| m09-brat               |       8 |             7,9 |                 101,4 | czas spadek ×1,0, presja spadek ×0,6 |
| m10-archiwum           |       6 |             6,0 |                  73,3 | czas spadek ×0,8, presja spadek ×0,7 |
| m11-nadajnik           |       9 |             4,5 |                  43,6 | czas spadek ×0,8, presja spadek ×0,6 |
| m12-sluza              |       4 |             4,3 |                  41,1 | czas spadek ×0,9, presja spadek ×0,9 |
| m13-kamerton           |      12 |             7,1 |                  46,7 | —                                    |
| m14-palacz             |       6 |             6,1 |                  53,9 | czas spadek ×0,9                     |
| m15-kamienna           |       4 |            23,7 |                 268,9 | czas skok ×3,9, presja skok ×5,0     |
| m16-sala-monitorow     |       9 |             3,5 |                  27,9 | czas spadek ×0,1, presja spadek ×0,1 |
| m17-przerwa-w-dostawie |       9 |             4,6 |                  44,0 | —                                    |
| m18-strojenie          |       5 |             5,8 |                  27,9 | presja spadek ×0,6                   |
| m19-pion               |       6 |             5,4 |                  60,8 | czas spadek ×0,9, presja skok ×2,2   |
| m20-cisza              |       7 |             9,8 |                  64,5 | —                                    |

Misje — przebieg niemalejący: czas nie, presja nie.

Starcia — przebieg niemalejący: czas nie, presja nie.

## Akt III (M15–M20)

Punkt odniesienia to średnia utrata HP na starcie, uśredniona po trzech ścieżkach. M14 (już akt III w katalogu) daje 53,9%, a średnia siedmiu misji aktu II (M07–M13, równa waga misji) wynosi 77,2%.

**M15 — schody i zastawka.** Schody wymagają 75 s obrony, lecz skończona fala wyczerpuje się po 8,8 / 7,6 / 7,6 s przy stracie 88,2 / 76,4 / 76,4% HP. Przy zastawce natarcie powtarza ostatnią turę do upływu 72 s. Kosztuje 836,6 / 836,6 / 836,6% HP (15,5× M14 i 10,8× średniej aktu II). To pierwszy kandydat do próby bez god. Powódź narasta przez 4 s po otwarciu zastawki.

**M18 — rytm Chóru.** Uczestnik taktu może zacząć atak tak, by trafić w okno. Model mnoży jego średni DPS przez 14,6%. Niezsynchronizowani zachowują pełny DPS. Przy identycznych składach średnia misji zmienia się z 75,5% bez bramki do 27,9% z bramką (0,5× M14 i 0,4× średniej aktu II). M17 osiąga 44,0% — M18 pozostaje poniżej M17. Pojedyncza zsynchronizowana salwa może nadal trafić kilkoma atakami naraz.

**M20 — transfer.** Przez 28 s Moc używa szybszego z ostrza i podstawowej broni swojego zestawu. Jedna grupa portu zajmuje jej 8,5 s wobec 8,2 s z mocami (oba czasy z dojściem). Hakerzy celują w port (100 HP). Ciągłe posiłki kosztują gracza 135,9 / 135,9 / 135,9% HP. Desant dołącza na ostatnie 5,6 s. Razem w oknie transferu, przy uprzednio zniszczonych wieżyczkach: 146,0 / 146,0 / 145,2% HP (2,7× M14 i 1,9× średniej aktu II). Przy pełnej obsadzie powtarzanej fali szybsza likwidacja zmienia liczbę wyczyszczonych grup, a średni DPS trwa do końca zegara.

**M20 — szyny, rdzeń i biuro.** W fazie 1 rdzeń osłania tarcza. 4 wieżyczki dają łącznie 12,0 DPS. Jeśli wszystkie przetrwają transfer i utrzymają linię ognia, przez 28 s dołożą do 336,0 HP obrażeń. W fazie 3 Chór milknie, moce wracają, a rdzeń ma 480 HP. Ocalałe wieżyczki gasną kolejno co 0,4 s (ostatnia po 1,6 s). Przy pełnym składzie to jeszcze do 12,0 HP. Faza 4, biuro — bez walki.

Przy bazowych obrażeniach zniszczenie odsłoniętego rdzenia wymaga 24 celnych trafień blasterem po 20 HP lub 8 bezpośrednich trafień Błyskawicą po 60 HP. Czas zależy również od chłodzenia broni i dostępnej energii.

## Propozycje strojenia

- `src/data/missions/m15-kamienna.json`, `countdown.limitS`: 72 → 58 s (−14 s). Cel: skrócenie najdłuższej ekspozycji. Powtórne obliczenie dla `napor` daje 836,6 → 674,0% HP, przed ewentualnym nakładaniem innych starć.
- `src/data/missions/m20-cisza.json`, `durationS celu transfer`: 28 → 22 s (−6 s). Cel: mniej czasu pod ostrzałem bez mocy. Powtórne obliczenie dla `port` daje 135,9 → 106,7% HP, przed ewentualnym nakładaniem innych starć.

## Ograniczenia

Czas starcia oznacza ekspozycję. Dla repeatUntil odejmujemy początkową przerwę od czasu ostrzału, rozliczamy pierwsze składy do ich modelowego TTK, a ostatni utrzymujemy do końca obrony. HP i skład w tabeli opisują jeden przebieg zapisanych tur. Pomijamy opóźnienia uzupełniania składu, ruch w wodzie, alternatywne wejścia i przerwy postępu obrony. Hakerów atakujących terminal lub port uwzględniamy w TTK, a ich ostrzał pomijamy w utracie HP gracza. Reset portu i opóźnienie transferu mogą wydłużyć ekspozycję.

Udział okna w okresie przybliża średni DPS. Gra sprawdza przewidywany moment trafienia po zapowiedzi. Model pomija serie trafień w jednym takcie, skrócenie walki przy ogłuszeniu Tymona oraz opcjonalne spowolnienie finałowego taktu M18 z 2,4 do 3 s (udział okna spada z 14,6% do 11,7%). Dla desantu M20 część grupy pozostałą po transferze szacujemy proporcją niewykorzystanego TTK. Wspólny ostrzał portu i desantu zakłada równoległą ekspozycję. Zajęcie gracza jedną grupą może wydłużyć życie drugiej. Czas niszczenia odsłoniętego rdzenia zależy od trafień, dystansu i wyposażenia. Nie przypisujemy neutralnemu rdzeniowi TTK wroga. Fale szyn liczymy przy aktywacji, a ich przeżycie do transferu przedstawiamy jako osobny wariant.

Dla pieszej eskorty odległość w linii prostej pomija trasę wokół przeszkód, kryjówki, oczekiwanie i sprint. Dla Bajta podajemy scenariusz alarmu przy stanowisku z celnością przyjętą dla gracza. Zapas dla całej trasy zależy od pozycji gracza i NPC. Średnie misji obejmują także opcjonalne alarmy i starcia, które można ominąć.

Model pomija oczekiwanie na spawny, osłony, tokeny ataku, utratę linii widzenia, podział ognia na sojuszników oraz zmniejszanie się liczby żywych. Zawyża ekspozycję, gdy gracz szybko eliminuje najgroźniejszy cel. Z kolei pominięcie nakładania się spotkań może zaniżyć presję. Celność gracza i warunki trafienia pochodzą z symulatora TTK. Wynik powyżej 100% oznacza wyczerpanie bazowego HP w tym scenariuszu, a nie zmierzone prawdopodobieństwo śmierci.

## Wynik generatora

`npm run balance:missions` — liczba misji: 20, starć: 140, eskort: 3. 94 starć przekracza 60% HP dla co najmniej jednej ścieżki.

## Porównanie aren nadajników z poprzednimi misjami

### m10-archiwum — Archiwum

Czas transmisji: 30,0 s.

- m10Transfer · transfer:0 przy 10% · 12,9 DPS · 72,4 / 63,8 / 67,0% HP
- m10Commander · transfer:1 przy 50% · 15,6 DPS · 106,1 / 86,7 / 100,7% HP

### m11-nadajnik — Nadajnik

Czas transmisji: 300,0 s.

- m11Scout · transmisja:0 przy 0% · 13,6 DPS · 91,4 / 90,5 / 91,2% HP
- m11HackWest · transmisja:1 przy 10% · 0,2 DPS · 0,7 / 0,7 / 0,7% HP
- m11Snipers · transmisja:2 przy 35% · 10,5 DPS · 76,1 / 69,7 / 84,2% HP
- m11HackPair · transmisja:3 przy 35% · 0,2 DPS · 0,7 / 0,7 / 0,7% HP
- m11Assault · transmisja:4 przy 70% · 15,5 DPS · 107,6 / 96,8 / 97,1% HP

## Misje z oknem procedur

### m12-sluza — Śluza

Limit okna: 600 s.

- m12Filtry · 9,8 DPS · 51,1 / 46,5 / 46,7% HP
- m12Pomost · 9,9 DPS · 36,8 / 34,1 / 36,5% HP
- m12Pompy · 12,1 DPS · 63,3 / 54,9 / 54,9% HP
- m12Wieze · 6,0 DPS · 24,5 / 21,2 / 22,1% HP

### m15-kamienna — Kamienna

Limit okna: 72 s.

- m15Wylom · 12,1 DPS · 88,2 / 76,4 / 76,4% HP
- m15Kladka · 5,6 DPS · 38,8 / 34,9 / 35,0% HP
- m15Magazyn · 15,0 DPS · 131,4 / 107,7 / 128,4% HP
- m15Zastawka · 11,7 DPS · 836,6 / 836,6 / 836,6% HP

### m17-przerwa-w-dostawie — Przerwa w dostawie

Limit okna: 390 s.

- m17HutyPatrol · 12,1 DPS · 63,3 / 54,9 / 54,9% HP
- m17HutyObstawa · 13,6 DPS · 76,6 / 67,4 / 70,8% HP
- m17HutyElita · 5,7 DPS · 17,6 / 12,1 / 15,8% HP
- m17BulwarPatrol · 12,1 DPS · 63,3 / 54,9 / 54,9% HP
- m17BulwarObstawa · 8,9 DPS · 75,1 / 70,8 / 75,0% HP
- m17BulwarElita · 5,7 DPS · 17,6 / 12,1 / 15,8% HP
- m17TamaPatrol · 12,1 DPS · 63,3 / 54,9 / 54,9% HP
- m17TamaObstawa · 6,1 DPS · 34,6 / 30,9 / 31,8% HP
- m17TamaElita · 5,7 DPS · 17,6 / 12,1 / 15,8% HP

### m13-kamerton — Kamerton

- Skrzydło Wschodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Zachodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Północne · podłączenie 2,5 s · stabilizacja 15,0 s

- m13Magazyn · strefa · 12,9 DPS · 72,4 / 63,8 / 67,0% HP
- m13Wsch1 · skrzydlo-wsch:0 przy 0% · 12,4 DPS · 72,1 / 61,2 / 64,2% HP
- m13Wsch2 · skrzydlo-wsch:1 przy 56% · 10,8 DPS · 61,2 / 53,5 / 56,2% HP
- m13Galeria · strefa · 9,9 DPS · 36,8 / 34,1 / 36,5% HP
- m13Zach1 · skrzydlo-zach:0 przy 0% · 12,4 DPS · 72,1 / 61,2 / 64,2% HP
- m13Zach2 · skrzydlo-zach:1 przy 56% · 10,8 DPS · 61,2 / 53,5 / 56,2% HP
- m13Obstawa · strefa · 8,7 DPS · 43,3 / 31,4 / 37,1% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Pln1 · skrzydlo-pln:0 przy 0% · 12,4 DPS · 72,1 / 61,2 / 64,2% HP
- m13Pln2 · skrzydlo-pln:1 przy 56% · 10,8 DPS · 61,2 / 53,5 / 56,2% HP
- m13Lind · strefa po skrzydlo-pln · 1,1 DPS · 24,5 / 76,6 / 22,7% HP

### m14-palacz — Palacz

- Przejmij tablet · czyszczenie po 20,0 s
- m14Uliczka · strefa · 10,8 DPS · 61,2 / 53,5 / 56,2% HP
- m14Przelot · punkt-a:0 przy 30% · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m14Nastawnia · strefa · 10,5 DPS · 57,1 / 48,0 / 48,0% HP
- m14Zasadzka · strefa po przekaznik-b · 9,3 DPS · 93,5 / 80,8 / 80,8% HP
- m14Dowodca · strefa po zasadzka · 8,5 DPS · 104,2 / 94,2 / 94,0% HP
- m14Odwrot · strefa · 7,4 DPS · 30,2 / 25,4 / 27,2% HP

### m16-sala-monitorow — Sala monitorów

- m16KameryHali · strefa · 10,2 DPS · 51,1 / 50,4 / 50,7% HP
- m16WartownikHali · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Grodzie · po alarmie (hala) · 6,8 DPS · 36,9 / 31,0 / 31,0% HP
- m16Grodzie · po alarmie (przedpole) · 6,8 DPS · 36,9 / 31,0 / 31,0% HP
- m16KameraPrzedpola · strefa · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m16WartaPrzedpola · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16WartaPolnocna · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Ochrona1 · pobieranie:0 przy 18% po alarmie (hala lub przedpole) · 12,4 DPS · 72,1 / 61,2 / 64,2% HP
- m16Ochrona2 · pobieranie:1 przy 64% po alarmie (hala lub przedpole) · 7,5 DPS · 42,5 / 37,2 / 39,0% HP

### m18-strojenie — Strojenie

- m18Krag · strefa · 2,3 DPS · 18,7 / 16,1 / 17,2% HP
- m18Pasaz · strefa · 10,2 DPS · 51,1 / 50,4 / 50,7% HP
- m18Wezel · strefa · 5,1 DPS · 45,9 / 41,3 / 45,0% HP
- m18Tymon · strefa · 0,8 DPS · 2,6 / 1,8 / 2,3% HP
- m18Obstawa · strefa · 4,9 DPS · 25,7 / 24,0 / 25,2% HP

### m20-cisza — Cisza

- m20Anteny · strefa · 12,8 DPS · 94,5 / 86,6 / 88,7% HP
- m20Bufor · strefa · 1,9 DPS · 15,9 / 13,5 / 15,4% HP
- m20Galeria · strefa · 2,6 DPS · 4,6 / 4,0 / 4,0% HP
- m20Szyny · strefa · 12,0 DPS · 101,0 / 90,9 / 96,2% HP
- m20Obstawa · strefa · 9,3 DPS · 103,5 / 94,2 / 99,0% HP
- m20Port · strefa po nosnik · 4,9 DPS · 135,9 / 135,9 / 135,9% HP
- m20Desant · transfer:0 przy 80% · 1,8 DPS · 13,0 / 12,0 / 9,4% HP

### m19-pion — Pion

- w1 · 40,0 m · 60,0 s
- w2 · 40,0 m · 55,0 s
- w3 · 50,0 m · 70,0 s
