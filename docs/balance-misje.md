# Balans misji — fale i eskorta

Data wygenerowania (UTC): 2026-12-25. Generator: `npm run balance:missions`.

## Założenia

Poziom normalny, bazowe 100 HP gracza. Kolejność wartości w trójkach: Ostrze / Moc / Strzelec. Symulator z [raportu TTK](balance.md) wybiera dla typu wroga najlepsze combo lub ciężkie cięcie, priorytet mocy albo broń odpowiedniego loadoutu w otwartej przestrzeni. Pierwszy cel kosztuje pojedynczy TTK; każdy kolejny tego typu w tej samej turze kosztuje (TTK paczki − pojedynczy TTK) / 4. Boss korzysta z pojedynczego pomiaru. Dodano 1,5 s dojścia na każdego wroga. Dla powtarzanych fal czas wyznacza zegar obrony.

W każdej turze sumujemy DPS najsilniejszych przeciwników do limitu żywych i mnożymy przez skuteczność 35,0% oraz czas czyszczenia daną ścieżką. Sumujemy obrażenia kolejnych tur. To scenariusz utrzymania pełnej presji aż do ostatniego zabójstwa. Tabela pokazuje szczyt DPS po korekcie celności. Kolumna żywych podaje szczyt / maxAlive fali / maxAlive poziomu; dodatkowy limit globalny wynosi 12.

DPS serii = obrażenia pocisku × liczba pocisków / (celowanie + odstępy w serii + odnowienie). W zwarciu cykl obejmuje zapowiedź, aktywne cięcie i dłuższy z czasów odzyskania gotowości i odnowienia. Haker korzysta z cyklu zakłócenia. Dla Brandta sumujemy obrażenia i czasy wzorców każdej fazy, licząc pociski wachlarza i ważąc DPS udziałem fazy w HP. Pomijamy dodatkową osłonę i przywołanych pomocników w presji bossa.

Środek strefy startowej przypisuje starcie do sekcji. W sekcji zachowujemy kolejność wpisów poziomu. W M01 wybuch masztu przekazuje klucz celu przez RoomScene.reinforceMission. W M03 MissionObjectives przekazuje klucz celu i indeks po przekroczeniu progu obrony. MissionScene uruchamia wpis reinforcementFor o tym kluczu; blokada ponownego startu zapobiega podwójnemu naliczeniu posiłków po sabotażu, także przy aktywacji strefy. Spotkania mogą trwać równolegle.

## Top 15 starć o najwyższej presji

Ranking według największej przewidywanej utraty HP na jednej ze ścieżek. Pełne zestawienie poniżej wskazuje także skoki ponad dwukrotne i ścieżki przekraczające budżet zdrowia.

1. **m15-kamienna / napor** (m15Zastawka) — Ostrze, 373,0% HP.
2. **m14-palacz / zasadzka** (m14Zasadzka) — Ostrze, 310,9% HP.
3. **m20-cisza / anteny** (m20Anteny) — Ostrze, 304,0% HP.
4. **m12-sluza / pompy** (m12Pompy) — Ostrze, 302,4% HP.
5. **m13-kamerton / Magazyn** (m13Magazyn) — Ostrze, 291,2% HP.
6. **m08-kwarantanna / oslona-c** (m08Rampa) — Ostrze, 288,8% HP.
7. **m08-kwarantanna / ewakuacja-1** (m08Rampa) — Ostrze, 288,8% HP.
8. **m17-przerwa-w-dostawie / huty-obstawa** (m17HutyObstawa) — Ostrze, 272,3% HP.
9. **m16-sala-monitorow / ochrona-sali-2** (m16Ochrona2) — Ostrze, 264,2% HP.
10. **m11-nadajnik / desant** (m11Assault) — Ostrze, 262,0% HP.
11. **m18-strojenie / pasaz** (m18Pasaz) — Moc, 262,0% HP.
12. **m18-strojenie / wezel** (m18Wezel) — Moc, 257,3% HP.
13. **m17-przerwa-w-dostawie / huty-patrol** (m17HutyPatrol) — Ostrze, 249,7% HP.
14. **m17-przerwa-w-dostawie / bulwar-obstawa** (m17BulwarObstawa) — Ostrze, 249,1% HP.
15. **m06-odlewnia / formowanie-tyl** (m06Rozdzielnia) — Ostrze, 247,4% HP.

## Starcia w kolejności sekcji

Flagi ścieżek według niezaokrąglonego wyniku: powyżej 60% HP ciężkie, powyżej 100% zabójcze. Zmiana porównuje średnie z trzech ścieżek z poprzednim starciem, również na granicy misji. Skok oznacza wzrost ponad dwukrotny. Strzałka w składzie oddziela kolejne tury.

### m01-maszty — Maszty

| Sekcja / starcie               | Wyzwalacz                    | Fala i skład tur                                                                          |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-wejscie         | strefa                       | m01Approach: assaulter ×2                                                                 | 120 | 2 / 8 / 12 |  6,9 | 4,1 / 3,7 / 3,5    | 28,2 / 25,7 / 24,1    | — / — / —                      | —                                    |
| targ / oslona-pierwszego       | strefa po patrol-wejscie     | m01MastOne: hunter ×1 → assaulter ×2                                                      | 168 | 2 / 2 / 12 |  6,9 | 5,8 / 5,2 / 5,0    | 34,6 / 31,2 / 29,7    | — / — / —                      | —                                    |
| targ / reinforce-mast-1        | wybuch mast-1                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 11,9 | 5,8 / 5,2 / 5,0    | 69,2 / 62,1 / 59,4    | ciężkie / ciężkie / —          | —                                    |
| tunel / patrol-tunel           | strefa po mast-1             | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 11,9 | 9,9 / 8,9 / 8,5    | 97,4 / 87,8 / 83,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| dziedziniec / oslona-drugiego  | strefa po patrol-tunel       | m01MastTwo: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1                             | 355 | 3 / 3 / 12 | 11,9 | 11,8 / 10,5 / 10,0 | 128,7 / 114,0 / 109,1 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / reinforce-mast-2 | wybuch mast-2                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 11,9 | 5,8 / 5,2 / 5,0    | 69,2 / 62,1 / 59,4    | ciężkie / ciężkie / —          | czas spadek ×0,5, presja spadek ×0,5 |
| zaplecze / patrol-rusztowania  | strefa po helix              | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 11,9 | 9,9 / 8,9 / 8,5    | 97,4 / 87,8 / 83,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| plac / patrol-plac             | strefa po patrol-rusztowania | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 11,9 | 13,6 / 12,0 / 11,5 | 128,3 / 113,3 / 109,1 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / oslona-trzeciego        | strefa po patrol-plac        | m01MastThree: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1 → assaulter ×1, gunner ×1 | 460 | 3 / 4 / 12 | 11,9 | 15,5 / 13,5 / 13,0 | 159,5 / 139,5 / 134,6 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / reinforce-mast-3        | wybuch mast-3                | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 11,9 | 13,6 / 12,0 / 11,5 | 128,3 / 113,3 / 109,1 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |

### m02-punkt-kontrolny — Punkt kontrolny

| Sekcja / starcie           | Wyzwalacz               | Fala i skład tur                                   |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------------- | ----------------------- | -------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / patrol-kordon     | strefa                  | m02Patrol: bladeDancer ×1, assaulter ×2            | 162 | 3 / 6 / 12 | 10,4 | 5,8 / 5,2 / 5,0 | 60,9 / 54,7 / 52,3    | ciężkie / — / —                | czas spadek ×0,4, presja spadek ×0,5 |
| bocznica / rampa           | strefa po patrol-kordon | m02Ramp: gunner ×3, turret ×1                      | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 7,1 / 6,7 | 135,6 / 126,7 / 120,4 | zabójcze / zabójcze / zabójcze | presja skok ×2,3                     |
| cele / straz-cel           | strefa po rampa         | m02Guards: bladeDancer ×1, assaulter ×1, gunner ×2 | 192 | 4 / 6 / 12 | 16,9 | 7,4 / 6,6 / 6,4 | 124,7 / 111,2 / 108,3 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0, presja spadek ×0,9 |
| cele / poscig-1            | strefa po cell-1        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 13,8 | 8,4 / 8,1 / 7,4 | 116,3 / 112,1 / 102,8 | zabójcze / zabójcze / zabójcze | presja spadek ×1,0                   |
| cele / poscig-2            | strefa po cell-2        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 13,8 | 8,4 / 8,1 / 7,4 | 116,3 / 112,1 / 102,8 | zabójcze / zabójcze / zabójcze | —                                    |
| dowodztwo / oslona-suwnicy | strefa po cell-2        | m02Ramp: gunner ×3, turret ×1                      | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 7,1 / 6,7 | 135,6 / 126,7 / 120,4 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| dowodztwo / egzekutor      | strefa po cell-3        | m02Executor: executor ×1, gunner ×2, assaulter ×1  | 370 | 4 / 6 / 12 | 19,1 | 8,7 / 7,8 / 7,7 | 166,1 / 148,3 / 146,9 | zabójcze / zabójcze / zabójcze | —                                    |
| dowodztwo / poscig-3       | strefa po cell-3        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 13,8 | 8,4 / 8,1 / 7,4 | 116,3 / 112,1 / 102,8 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0, presja spadek ×0,7 |

### m03-list-przewozowy — List przewozowy

| Sekcja / starcie                | Wyzwalacz                     | Fala i skład tur                                        |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------- | ----------------------------- | ------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| nabrzeze / patrol-nabrzeze      | strefa                        | m03Quay: shotgunner ×1, assaulter ×3                    | 232 | 4 / 4 / 12 | 13,9 | 8,2 / 7,4 / 7,0    | 113,9 / 103,7 / 97,4  | zabójcze / zabójcze / ciężkie  | czas spadek ×0,9, presja spadek ×1,0 |
| plac-celny / oslona-celna       | strefa po patrol-nabrzeze     | m03Customs: shielder ×2, drone ×2, turret ×1, gunner ×1 | 331 | 6 / 6 / 12 | 20,7 | 11,0 / 10,7 / 10,4 | 228,4 / 220,7 / 215,0 | zabójcze / zabójcze / zabójcze | presja skok ×2,1                     |
| przedpole / posterunek-magazynu | strefa po oslona-celna        | m03Forecourt: shielder ×2, gunner ×2, turret ×2         | 410 | 5 / 5 / 12 | 18,9 | 11,9 / 11,6 / 11,1 | 224,2 / 218,6 / 209,6 | zabójcze / zabójcze / zabójcze | presja spadek ×1,0                   |
| magazyn / pierwsza-zmiana       | strefa po posterunek-magazynu | missionPatrol: assaulter ×2, gunner ×1                  | 165 | 3 / 6 / 12 | 11,9 | 5,8 / 5,2 / 5,0    | 69,2 / 62,1 / 59,4    | ciężkie / ciężkie / —          | czas spadek ×0,5, presja spadek ×0,3 |
| magazyn / transfer-1            | terminal:0 przy 25%           | missionPatrol: assaulter ×2, gunner ×1                  | 165 | 3 / 6 / 12 | 11,9 | 5,8 / 5,2 / 5,0    | 69,2 / 62,1 / 59,4    | ciężkie / ciężkie / —          | —                                    |
| magazyn / transfer-2            | terminal:1 przy 55%           | missionDockShields: shielder ×2, drone ×2               | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 7,6 / 7,4    | 93,9 / 97,2 / 93,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| magazyn / transfer-3            | terminal:2 przy 85%           | missionPatrol: assaulter ×2, gunner ×1                  | 165 | 3 / 6 / 12 | 11,9 | 5,8 / 5,2 / 5,0    | 69,2 / 62,1 / 59,4    | ciężkie / ciężkie / —          | czas spadek ×0,7, presja spadek ×0,7 |
| magazyn / poscig                | strefa po terminal            | m03Pursuit: assaulter ×3, gunner ×2                     | 270 | 5 / 8 / 12 | 20,3 | 10,0 / 9,5 / 8,8   | 202,0 / 191,8 / 179,2 | zabójcze / zabójcze / zabójcze | presja skok ×3,0                     |

### m04-ladunek-klasy-k — Ładunek klasy K

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                 |  HP | Żywi       |  DPS | Czas (s)         | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | ------------------------------------------------ | --: | ---------- | ---: | ---------------- | --------------------- | ------------------------------ | ------------------------------------ |
| nastawnia / patrol  | strefa              | m04Patrol: assaulter ×3, bladeDancer ×1          | 222 | 4 / 6 / 12 | 13,9 | 8,0 / 7,4 / 7,0  | 111,2 / 103,3 / 97,1  | zabójcze / zabójcze / ciężkie  | czas spadek ×0,8, presja spadek ×0,5 |
| rogatka / rogatka   | strefa po barricade | m04Gate: assaulter ×2, gunner ×2                 | 210 | 4 / 4 / 12 | 16,8 | 7,8 / 7,3 / 6,9  | 131,1 / 122,2 / 115,4 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0                     |
| wschodni / wschodni | strefa po switch-1  | m04Junction: assaulter ×2, shielder ×1, drone ×2 | 246 | 5 / 6 / 12 | 16,7 | 9,3 / 8,6 / 8,8  | 155,0 / 142,6 / 145,9 | zabójcze / zabójcze / zabójcze | —                                    |
| rozjazd / executor  | strefa po switch-2  | m04Executor: executor ×1, gunner ×2, drone ×2    | 346 | 5 / 6 / 12 | 22,4 | 10,1 / 9,6 / 9,4 | 226,2 / 214,8 / 211,4 | zabójcze / zabójcze / zabójcze | —                                    |

### m05-adiutant — Adiutant

| Sekcja / starcie             | Wyzwalacz           | Fala i skład tur                                                |  HP | Żywi       |  DPS | Czas (s)         | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------------- | ------------------- | --------------------------------------------------------------- | --: | ---------- | ---: | ---------------- | --------------------- | ------------------------------ | ------------------------------------ |
| estakada / tylna-straz       | strefa              | m05RearGuard: leaper ×1, assaulter ×1 → assaulter ×2, gunner ×1 | 269 | 3 / 4 / 12 | 11,9 | 9,5 / 8,3 / 8,0  | 89,2 / 78,7 / 76,0    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,9, presja spadek ×0,4 |
| suwnice / tarcze-suwnic      | strefa po estakada  | m05Shields: shielder ×3, drone ×2                               | 306 | 5 / 5 / 12 | 15,7 | 9,5 / 10,4 / 9,5 | 149,7 / 163,8 / 148,3 | zabójcze / zabójcze / zabójcze | —                                    |
| ladowisko / snajperzy        | strefa po suwnice   | m05Snipers: sniper ×2, gunner ×1, assaulter ×2                  | 235 | 5 / 5 / 12 | 17,1 | 9,4 / 8,6 / 8,4  | 161,2 / 146,4 / 143,4 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×1,0 |
| ladowisko / oslona-ladowiska | strefa po snajperzy | m05Escort: assaulter ×2, hunter ×1, gunner ×2                   | 258 | 5 / 8 / 12 | 20,5 | 9,5 / 8,8 / 8,4  | 195,4 / 179,7 / 171,5 | zabójcze / zabójcze / zabójcze | —                                    |

### m06-odlewnia — Odlewnia

| Sekcja / starcie              | Wyzwalacz                  | Fala i skład tur                                                       |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------------- | -------------------------- | ---------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-sluza          | strefa                     | m06Sluza: flamer ×1, assaulter ×3                                      | 240 | 4 / 5 / 12 | 12,7 | 8,2 / 7,4 / 7,0    | 103,7 / 94,4 / 88,7   | zabójcze / ciężkie / ciężkie   | czas spadek ×0,8, presja spadek ×0,5 |
| piece / piece                 | strefa po patrol-sluza     | m06Piece: crusher ×1, assaulter ×2, gunner ×1                          | 250 | 4 / 5 / 12 | 15,6 | 7,8 / 6,8 / 7,0    | 120,9 / 105,3 / 109,6 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0                     |
| formowanie / formowanie-front | strefa po piece            | m06Formowanie: shielder ×2, gunner ×2, turret ×1                       | 340 | 5 / 8 / 12 | 18,8 | 9,7 / 9,4 / 9,0    | 182,9 / 176,7 / 169,5 | zabójcze / zabójcze / zabójcze | —                                    |
| formowanie / formowanie-tyl   | strefa po formowanie-front | m06Rozdzielnia: drone ×2, assaulter ×2, crusher ×1, gunner ×1          | 286 | 6 / 8 / 12 | 22,4 | 11,0 / 10,1 / 10,3 | 247,4 / 225,6 / 230,1 | zabójcze / zabójcze / zabójcze | —                                    |
| przedpokoj / straz            | strefa po formowanie-tyl   | m06Straz: executor ×1, shielder ×1, sniper ×1, gunner ×1, assaulter ×1 | 450 | 5 / 8 / 12 | 19,7 | 10,4 / 8,8 / 9,4   | 205,2 / 173,0 / 184,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |
| centrum / brandt              | strefa po straz            | m06Brandt: securityChief ×1                                            | 900 | 1 / 1 / 12 |  5,6 | 9,9 / 30,7 / 10,3  | 55,1 / 170,7 / 57,5   | — / zabójcze / —               | presja spadek ×0,5                   |

### m07-nocny-dyzur — Nocny dyżur

| Sekcja / starcie                | Wyzwalacz                | Fala i skład tur                                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------- | ------------------------ | ---------------------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| przychodnia / cisza-hala        | strefa                   | m07CiszaHala: assaulter ×1, helixGuard ×1, drone ×1              | 144 | 3 / 3 / 12 | 11,2 | 5,4 / 4,5 / 4,5 | 60,8 / 51,0 / 51,0    | ciężkie / — / —                | czas spadek ×0,3, presja spadek ×0,6 |
| przychodnia / cisza-magazyn     | strefa                   | m07CiszaMagazyn: helixGuard ×1, assaulter ×1                     | 126 | 2 / 2 / 12 |  7,8 | 3,8 / 3,0 / 3,0 | 30,0 / 23,7 / 23,7    | — / — / —                      | czas spadek ×0,7, presja spadek ×0,5 |
| przychodnia / alarm-hala        | po alarmie (przychodnia) | m07Hala: shielder ×1, helixGuard ×1, helixMedic ×1, assaulter ×1 | 248 | 4 / 6 / 12 | 11,2 | 7,5 / 6,1 / 6,6 | 84,2 / 68,1 / 73,7    | ciężkie / ciężkie / ciężkie    | czas skok ×2,0, presja skok ×2,9     |
| przychodnia / wieza-magazynu    | po alarmie (przychodnia) | m07Magazyn: turret ×1, drone ×1, gunner ×1                       | 133 | 3 / 5 / 12 | 11,4 | 5,3 / 4,5 / 4,5 | 59,7 / 51,7 / 51,7    | — / — / —                      | czas spadek ×0,7, presja spadek ×0,7 |
| serwerownia / czujnik-serwera   | serwer:0 przy 60%        | m07Serwer: assaulter ×2, helixGuard ×1                           | 186 | 3 / 5 / 12 | 11,3 | 6,0 / 5,2 / 5,0 | 67,6 / 59,0 / 56,4    | ciężkie / — / —                | —                                    |
| serwerownia / alarm-serwerownia | strefa po serwer         | m07Alarm: shielder ×1, assaulter ×2, gunner ×1, helixGuard ×1    | 321 | 5 / 7 / 12 | 19,2 | 9,7 / 8,3 / 8,5 | 185,5 / 158,6 / 163,9 | zabójcze / zabójcze / zabójcze | presja skok ×2,8                     |
| targ / poscig-targ-1            | strefa po serwer         | m07Poscig1: assaulter ×3, drone ×2                               | 216 | 5 / 6 / 12 | 17,2 | 9,5 / 9,2 / 8,7 | 163,9 / 158,6 / 149,5 | zabójcze / zabójcze / zabójcze | presja spadek ×0,9                   |
| targ / poscig-targ-2            | strefa po poscig-targ-1  | m07Poscig2: shielder ×1, helixGuard ×1, helixMedic ×1, hacker ×1 | 212 | 4 / 6 / 12 |  7,9 | 7,2 / 6,1 / 6,6 | 56,5 / 47,8 / 51,8    | — / — / —                      | czas spadek ×0,7, presja spadek ×0,3 |
| targ / blokada-windy            | strefa po poscig-targ-2  | m07Blokada: shielder ×2, helixGuard ×1, turret ×1, gunner ×1     | 361 | 5 / 6 / 12 | 18,2 | 9,7 / 8,9 / 8,7 | 176,3 / 161,8 / 158,0 | zabójcze / zabójcze / zabójcze | presja skok ×3,2                     |

### m08-kwarantanna — Kwarantanna

| Sekcja / starcie       | Wyzwalacz            | Fala i skład tur                                               |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------- | -------------------- | -------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / kordon        | strefa               | m08Kordon: poisoner ×1, gunner ×1, shielder ×1, rozstrojony ×1 | 212 | 4 / 6 / 12 | 12,6 | 7,2 / 6,1 / 6,6    | 90,4 / 76,5 / 82,8    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,5 |
| skrzydlo-a / oslona-a  | strefa po kordon     | m08Skrzydlo: rozstrojony ×2, gunner ×2 → rozstrojony ×2        | 270 | 4 / 6 / 12 | 18,4 | 11,1 / 10,6 / 10,1 | 167,8 / 160,2 / 152,3 | zabójcze / zabójcze / zabójcze | —                                    |
| skrzydlo-b / oslona-b  | strefa po grupa-a    | m08Skrzydlo: rozstrojony ×2, gunner ×2 → rozstrojony ×2        | 270 | 4 / 6 / 12 | 18,4 | 11,1 / 10,6 / 10,1 | 167,8 / 160,2 / 152,3 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / oslona-c | strefa po grupa-b    | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×3               | 315 | 6 / 6 / 12 | 25,6 | 11,3 / 10,6 / 10,6 | 288,8 / 271,8 / 271,2 | zabójcze / zabójcze / zabójcze | —                                    |
| winda / ewakuacja-1    | ewakuacja:0 przy 20% | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×3               | 315 | 6 / 6 / 12 | 25,6 | 11,3 / 10,6 / 10,6 | 288,8 / 271,8 / 271,2 | zabójcze / zabójcze / zabójcze | —                                    |
| winda / ewakuacja-2    | ewakuacja:1 przy 60% | m08Rozstrojeni: rozstrojony ×4                                 | 180 | 4 / 6 / 12 | 16,9 | 7,6 / 7,6 / 7,1    | 129,1 / 128,6 / 119,7 | zabójcze / zabójcze / zabójcze | czas spadek ×0,7, presja spadek ×0,5 |

### m09-brat — Brat

| Sekcja / starcie    | Wyzwalacz          | Fala i skład tur                                   |  HP | Żywi       |  DPS | Czas (s)          | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------ | -------------------------------------------------- | --: | ---------- | ---: | ----------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kladki / kordon     | strefa             | m09Kordon: heavyGunner ×1, assaulter ×2, gunner ×1 | 245 | 4 / 8 / 12 | 16,4 | 7,8 / 6,8 / 6,5   | 127,1 / 110,7 / 107,0 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,9 |
| kontrola / kontrola | strefa po kordon   | m09Kontrola: gunner ×2, signaler ×1, assaulter ×1  | 190 | 4 / 8 / 12 | 13,4 | 7,4 / 6,6 / 6,4   | 98,6 / 87,9 / 85,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×1,0, presja spadek ×0,8 |
| pokaz / oslona      | strefa po kontrola | m09Oslona: assaulter ×2, helixGuard ×2, hacker ×1  | 276 | 5 / 8 / 12 | 15,7 | 9,8 / 8,9 / 8,5   | 153,5 / 140,9 / 133,8 | zabójcze / zabójcze / zabójcze | —                                    |
| pojedynek / tymon   | strefa po oslona   | m09Tymon: securityChief ×1                         | 900 | 1 / 8 / 12 |  5,6 | 9,9 / 30,7 / 10,3 | 55,1 / 170,7 / 57,5   | — / zabójcze / —               | presja spadek ×0,7                   |
| rampa / poscig      | strefa po opaska   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1  | 276 | 5 / 8 / 12 | 21,2 | 9,7 / 8,8 / 8,4   | 205,7 / 185,9 / 177,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,5, presja skok ×2,0   |
| rampa / obrona-1    | brama:0 przy 25%   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1  | 276 | 5 / 8 / 12 | 21,2 | 9,7 / 8,8 / 8,4   | 205,7 / 185,9 / 177,5 | zabójcze / zabójcze / zabójcze | —                                    |
| rampa / obrona-2    | brama:1 przy 50%   | missionDockShields: shielder ×2, drone ×2          | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 7,6 / 7,4   | 93,9 / 97,2 / 93,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,8, presja spadek ×0,5 |
| rampa / obrona-3    | brama:2 przy 80%   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1  | 276 | 5 / 8 / 12 | 21,2 | 9,7 / 8,8 / 8,4   | 205,7 / 185,9 / 177,5 | zabójcze / zabójcze / zabójcze | —                                    |

### m10-archiwum — Archiwum

| Sekcja / starcie       | Wyzwalacz           | Fala i skład tur                                    |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------- | ------------------- | --------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| pasaz / alarm-pasaz    | strefa              | m10Patrol: carapace ×1, sniper ×2, helixGuard ×1    | 256 | 4 / 6 / 12 | 12,3 | 7,9 / 7,0 / 7,1    | 97,4 / 85,5 / 86,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,8, presja spadek ×0,5 |
| wieza / straz-archiwum | strefa              | m10Guard: sniper ×2, turret ×2                      | 210 | 4 / 6 / 12 | 11,3 | 7,7 / 7,0 / 7,0    | 86,3 / 79,1 / 78,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×1,0, presja spadek ×0,9 |
| archiwum / transfer-1  | transfer:0 przy 10% | m10Transfer: gunner ×2, shielder ×1, helixGuard ×1  | 246 | 4 / 6 / 12 | 17,2 | 7,5 / 6,6 / 6,9    | 130,0 / 113,3 / 118,9 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0                     |
| archiwum / transfer-2  | transfer:1 przy 50% | m10Commander: executor ×1, gunner ×2, helixGuard ×1 | 376 | 4 / 6 / 12 | 20,0 | 8,7 / 7,8 / 7,7    | 174,0 / 155,3 / 153,8 | zabójcze / zabójcze / zabójcze | —                                    |
| archiwum / poscig      | wybuch rdzen        | m10Pursuit: shielder ×1, gunner ×2, helixGuard ×2   | 312 | 5 / 6 / 12 | 21,6 | 9,7 / 8,8 / 8,9    | 209,7 / 189,5 / 191,7 | zabójcze / zabójcze / zabójcze | —                                    |
| szyb / blokada-szybu   | strefa po rdzen     | m10Exit: sniper ×2, drone ×2, helixGuard ×2         | 238 | 6 / 6 / 12 | 20,8 | 11,0 / 10,3 / 10,1 | 227,7 / 215,1 / 209,9 | zabójcze / zabójcze / zabójcze | —                                    |

### m11-nadajnik — Nadajnik

| Sekcja / starcie    | Wyzwalacz             | Fala i skład tur                              |  HP | Żywi      |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | --------------------- | --------------------------------------------- | --: | --------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| lacznik / patrol    | strefa                | m11Patrol: gunner ×1, spotter ×1, drone ×2    | 119 | 4 / 4 / 8 | 11,8 | 6,8 / 6,3 / 6,3    | 79,9 / 74,7 / 73,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,4 |
| zaplecze / agregaty | strefa                | m11Guard: gunner ×3, warden ×1                | 180 | 4 / 4 / 8 | 14,9 | 7,4 / 7,1 / 6,7    | 110,4 / 105,4 / 100,2 | zabójcze / zabójcze / zabójcze | —                                    |
| zaplecze / gzyms    | strefa                | m11Lookout: sniper ×1                         |  35 | 1 / 1 / 8 |  2,6 | 1,8 / 1,5 / 1,5    | 4,6 / 4,0 / 4,0       | — / — / —                      | czas spadek ×0,2, presja spadek ×0,0 |
| maszt / zwiad       | transmisja:0 przy 0%  | m11Scout: drone ×6                            | 108 | 6 / 6 / 8 | 20,4 | 10,1 / 10,5 / 10,1 | 206,9 / 214,9 / 207,2 | zabójcze / zabójcze / zabójcze | czas skok ×6,4, presja skok ×50,1    |
| maszt / zachod      | transmisja:1 przy 10% | m11HackWest: hacker ×2 → drone ×4             | 120 | 4 / 4 / 8 | 13,6 | 10,0 / 10,2 / 9,9  | 92,1 / 95,0 / 91,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×1,0, presja spadek ×0,4 |
| maszt / ostrzel     | transmisja:2 przy 35% | m11Snipers: sniper ×4                         | 140 | 4 / 4 / 8 | 10,5 | 7,3 / 6,9 / 7,1    | 76,1 / 72,6 / 74,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,8 |
| maszt / dwa-wezly   | transmisja:3 przy 35% | m11HackPair: hacker ×2 → drone ×5             | 138 | 5 / 5 / 8 | 17,0 | 11,7 / 12,0 / 11,7 | 144,1 / 149,2 / 144,0 | zabójcze / zabójcze / zabójcze | —                                    |
| maszt / desant      | transmisja:4 przy 70% | m11Assault: gunner ×2, assaulter ×2, drone ×2 | 246 | 6 / 6 / 8 | 23,6 | 11,1 / 10,6 / 10,1 | 262,0 / 250,0 / 238,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| zejscie / poscig    | strefa po transmisja  | m11Pursuit: assaulter ×2, drone ×1, gunner ×2 | 228 | 5 / 5 / 8 | 20,2 | 9,4 / 8,8 / 8,4    | 189,7 / 177,6 / 169,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,7 |

### m12-sluza — Śluza

| Sekcja / starcie     | Wyzwalacz | Fala i skład tur                               |  HP | Żywi      |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------- | --------- | ---------------------------------------------- | --: | --------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| filtry / inspekcja   | strefa    | m12Filtry: laserTurret ×1, drone ×3 → drone ×4 | 206 | 4 / 5 / 8 | 13,6 | 13,6 / 13,6 / 13,2 | 168,7 / 168,4 / 163,6 | zabójcze / zabójcze / zabójcze | presja spadek ×0,9                   |
| komora-a / straz     | strefa    | m12Pomost: gunner ×3, shieldDrone ×1           | 165 | 4 / 4 / 8 | 18,3 | 7,4 / 7,1 / 6,7    | 135,6 / 129,5 / 123,1 | zabójcze / zabójcze / zabójcze | czas spadek ×0,5, presja spadek ×0,8 |
| komora-b / pompy     | strefa    | m12Pompy: gunner ×2, assaulter ×2, drone ×3    | 264 | 6 / 6 / 8 | 23,6 | 12,8 / 12,4 / 11,8 | 302,4 / 292,5 / 279,5 | zabójcze / zabójcze / zabójcze | presja skok ×2,3                     |
| komora-b / wiezyczki | strefa    | m12Wieze: turret ×2, drone ×2                  | 176 | 4 / 4 / 8 | 12,8 | 7,4 / 7,0 / 6,9    | 94,5 / 90,1 / 87,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,3 |

### m13-kamerton — Kamerton

| Sekcja / starcie               | Wyzwalacz                | Fala i skład tur                                                |   HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------ | ------------------------ | --------------------------------------------------------------- | ---: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| magazyn / Magazyn              | strefa                   | m13Magazyn: gunner ×2, shielder ×1, helixGuard ×2, assaulter ×1 |  372 | 6 / 6 / 10 | 25,1 | 11,6 / 10,3 / 10,4 | 291,2 / 257,8 / 260,3 | zabójcze / zabójcze / zabójcze | presja skok ×3,0                     |
| skrzydlo-wsch / Wsch1          | skrzydlo-wsch:0 przy 0%  | m13Wsch1: assaulter ×2, gunner ×1, helixGuard ×2                |  297 | 5 / 6 / 10 | 20,6 | 9,9 / 8,9 / 8,5    | 204,2 / 184,3 / 175,0 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,7 |
| skrzydlo-wsch / Wsch2          | skrzydlo-wsch:1 przy 56% | m13Wsch2: assaulter ×2, drone ×2, gunner ×1                     |  201 | 5 / 6 / 10 | 18,7 | 9,1 / 8,6 / 8,3    | 170,4 / 159,7 / 154,1 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,9 |
| skrzydlo-zach / Galeria        | strefa                   | m13Galeria: gunner ×3                                           |  135 | 3 / 6 / 10 | 14,9 | 5,7 / 5,6 / 5,2    | 84,3 / 82,8 / 77,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,5 |
| skrzydlo-zach / Zach1          | skrzydlo-zach:0 przy 0%  | m13Zach1: assaulter ×2, gunner ×2, helixMedic ×1                |  242 | 5 / 6 / 10 | 17,3 | 9,5 / 8,8 / 8,4    | 164,9 / 151,7 / 144,8 | zabójcze / zabójcze / zabójcze | —                                    |
| skrzydlo-zach / Zach2          | skrzydlo-zach:1 przy 56% | m13Zach2: assaulter ×2, drone ×1, helixGuard ×2                 |  270 | 5 / 6 / 10 | 19,0 | 9,8 / 8,9 / 8,5    | 185,6 / 170,3 / 161,8 | zabójcze / zabójcze / zabójcze | —                                    |
| skrzydlo-pln / Obstawa         | strefa                   | m13Obstawa: executor ×1, shielder ×1, gunner ×1                 |  355 | 3 / 6 / 10 | 13,6 | 6,8 / 5,8 / 6,3    | 91,9 / 78,3 / 86,5    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,5 |
| skrzydlo-pln / Wieze           | strefa                   | m13Wieze: turret ×1                                             |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,1 |
| skrzydlo-pln / Wieza-wschodnia | strefa                   | m13Wieze: turret ×1                                             |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5       | — / — / —                      | —                                    |
| skrzydlo-pln / Pln1            | skrzydlo-pln:0 przy 0%   | m13Pln1: assaulter ×2, gunner ×2                                |  210 | 4 / 6 / 10 | 16,8 | 7,8 / 7,3 / 6,9    | 131,1 / 122,2 / 115,4 | zabójcze / zabójcze / zabójcze | czas skok ×4,4, presja skok ×24,8    |
| skrzydlo-pln / Pln2            | skrzydlo-pln:1 przy 56%  | m13Pln2: assaulter ×2, drone ×2, gunner ×1                      |  201 | 5 / 6 / 10 | 18,7 | 9,1 / 8,6 / 8,3    | 170,4 / 159,7 / 154,1 | zabójcze / zabójcze / zabójcze | —                                    |
| hala / Lind                    | strefa po skrzydlo-pln   | m13Lind: lind ×1                                                | 2600 | 1 / 6 / 10 |  1,1 | 21,9 / 81,1 / 31,2 | 24,5 / 90,9 / 34,9    | — / ciężkie / —                | czas skok ×5,2, presja spadek ×0,3   |

### m14-palacz — Palacz

| Sekcja / starcie        | Wyzwalacz              | Fala i skład tur                                                                             |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------- | ---------------------- | -------------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| uliczka / uliczka       | strefa                 | m14Uliczka: spider ×1, assaulter ×3 → gunner ×2, drone ×2                                    | 361 | 4 / 5 / 10 | 16,7 | 15,2 / 14,3 / 13,6 | 225,9 / 213,7 / 203,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,3, presja skok ×4,3   |
| przepompownia / przelot | punkt-a:0 przy 30%     | m14Przelot: drone ×1                                                                         |  18 | 1 / 8 / 10 |  3,4 | 1,6 / 1,5 / 1,5    | 5,4 / 5,2 / 5,2       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| nastawnia / obstawa     | strefa                 | m14Nastawnia: bastion ×1, gunner ×2 → shielder ×1, sniper ×1, gunner ×2                      | 375 | 4 / 5 / 10 | 15,5 | 13,0 / 11,6 / 11,8 | 184,3 / 164,8 / 167,7 | zabójcze / zabójcze / zabójcze | czas skok ×7,9, presja skok ×32,9    |
| wezel / zasadzka        | strefa po przekaznik-b | m14Zasadzka: assaulter ×2, shielder ×1, sniper ×1, drone ×1 → gunner ×3, hacker ×1, drone ×1 | 440 | 5 / 5 / 10 | 18,4 | 18,2 / 16,9 / 16,8 | 310,9 / 289,6 / 287,6 | zabójcze / zabójcze / zabójcze | —                                    |
| wezel / dowodca         | strefa po zasadzka     | m14Dowodca: orbisStrikeLead ×1, shielder ×2, hacker ×1                                       | 889 | 4 / 8 / 10 |  8,5 | 12,3 / 21,4 / 12,5 | 104,2 / 181,8 / 106,2 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,4 |
| odwrot / niedobitki     | strefa                 | m14Odwrot: assaulter ×3, gunner ×2                                                           | 270 | 5 / 5 / 10 | 20,3 | 10,0 / 9,5 / 8,8   | 202,0 / 191,8 / 179,2 | zabójcze / zabójcze / zabójcze | czas spadek ×0,6                     |

### m15-kamienna — Kamienna

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                                                |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | ------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| stacja / wylom      | strefa              | m15Wylom: assaulter ×1, gunner ×1, drone ×1 → assaulter ×1, drone ×1, gunner ×1 | 246 | 3 / 4 / 12 | 11,8 | 10,5 / 9,1 / 9,1   | 124,1 / 107,6 / 107,6 | zabójcze / zabójcze / zabójcze | presja spadek ×0,6                   |
| stacja / kladka     | strefa po antresola | m15Kladka: sniper ×1, hacker ×2, shielder ×1                                    | 173 | 4 / 4 / 12 |  5,6 | 7,0 / 6,3 / 6,8    | 38,8 / 35,5 / 37,8    | — / — / —                      | czas spadek ×0,7, presja spadek ×0,3 |
| stacja / ekstrakcja | strefa po lacznosc  | m15Magazyn: executor ×1, shielder ×2, drone ×2                                  | 436 | 5 / 5 / 12 | 18,4 | 10,5 / 10,4 / 10,2 | 192,7 / 190,8 / 187,5 | zabójcze / zabójcze / zabójcze | presja skok ×5,1                     |
| stacja / napor      | strefa po magazyn   | m15Zastawka: turret ×1, jammer ×1, shielder ×1 → gunner ×1                      | 260 | 3 / 3 / 12 |  7,7 | 72,0 / 72,0 / 72,0 | 373,0 / 369,7 / 371,1 | zabójcze / zabójcze / zabójcze | czas skok ×7,0                       |

### m16-sala-monitorow — Sala monitorów

| Sekcja / starcie                    | Wyzwalacz                                             | Fala i skład tur                                                      |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| hala / kameryHali                   | strefa                                                | m16KameryHali: drone ×3                                               |  54 | 3 / 6 / 14 | 10,2 | 5,0 / 5,1 / 5,0    | 51,1 / 52,3 / 50,7    | — / — / —                      | czas spadek ×0,1, presja spadek ×0,1 |
| hala / wartownikHali                | strefa                                                | m16WartownikHali: gunner ×1                                           |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,2 |
| korytarz / alarm-korytarz           | po alarmie (hala)                                     | m16Grodzie: hacker ×1, assaulter ×1, turret ×1                        | 154 | 3 / 6 / 14 |  6,6 | 5,4 / 4,5 / 4,5    | 35,6 / 29,9 / 29,9    | — / — / —                      | czas skok ×3,0, presja skok ×4,0     |
| korytarz / alarm-korytarz-przedpole | po alarmie (przedpole)                                | m16Grodzie: hacker ×1, assaulter ×1, turret ×1                        | 154 | 3 / 6 / 14 |  6,6 | 5,4 / 4,5 / 4,5    | 35,6 / 29,9 / 29,9    | — / — / —                      | —                                    |
| przedpole / kameraPrzedpola         | strefa                                                | m16KameraPrzedpola: drone ×1                                          |  18 | 1 / 6 / 14 |  3,4 | 1,6 / 1,5 / 1,5    | 5,4 / 5,2 / 5,2       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,2 |
| przedpole / wartaPrzedpola          | strefa                                                | m16WartaPrzedpola: gunner ×1                                          |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | —                                    |
| przedpole / wartaPolnocna           | strefa                                                | m16WartaPolnocna: gunner ×1                                           |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | —                                    |
| sala / ochrona-sali-1               | pobieranie:0 przy 18% po alarmie (hala lub przedpole) | m16Ochrona1: caller ×1, gunner ×2 → assaulter ×2, gunner ×2, drone ×1 | 358 | 5 / 5 / 14 | 20,2 | 14,8 / 13,8 / 13,3 | 243,9 / 227,7 / 217,9 | zabójcze / zabójcze / zabójcze | czas skok ×8,8, presja skok ×29,1    |
| sala / ochrona-sali-2               | pobieranie:1 przy 64% po alarmie (hala lub przedpole) | m16Ochrona2: hacker ×1, assaulter ×2, gunner ×1 → gunner ×2, drone ×3 | 333 | 5 / 5 / 14 | 20,1 | 16,1 / 15,4 / 14,9 | 264,2 / 255,2 / 246,0 | zabójcze / zabójcze / zabójcze | —                                    |

### m17-przerwa-w-dostawie — Przerwa w dostawie

| Sekcja / starcie                 | Wyzwalacz | Fala i skład tur                                                                    |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------------------- | --------- | ----------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| huty-podejscie / huty-patrol     | strefa    | m17HutyPatrol: colossus ×1, gunner ×1, drone ×1 → assaulter ×2, gunner ×2, drone ×1 | 381 | 5 / 5 / 10 | 20,2 | 14,6 / 13,3 / 13,4 | 249,7 / 229,6 / 227,2 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,9 |
| huty / huty-obstawa              | strefa    | m17HutyObstawa: gunner ×3, assaulter ×1, spotter ×1 → assaulter ×2, drone ×2        | 389 | 5 / 5 / 10 | 18,3 | 16,7 / 15,6 / 15,0 | 272,3 / 254,2 / 243,6 | zabójcze / zabójcze / zabójcze | —                                    |
| huty / huty-elita                | strefa    | m17HutyElita: executor ×1                                                           | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,7 / 2,8    | 17,6 / 15,5 / 16,0    | — / — / —                      | czas spadek ×0,2, presja spadek ×0,1 |
| bulwar-podejscie / bulwar-patrol | strefa    | m17BulwarPatrol: ram ×1, drone ×2 → shieldDrone ×1, gunner ×2, drone ×1             | 274 | 4 / 4 / 10 | 16,7 | 12,5 / 12,0 / 11,7 | 172,1 / 164,0 / 159,3 | zabójcze / zabójcze / zabójcze | czas skok ×4,2, presja skok ×10,1    |
| bulwar / bulwar-obstawa          | strefa    | m17BulwarObstawa: sniper ×2, drone ×3 → hacker ×2, gunner ×2, drone ×1              | 280 | 5 / 5 / 10 | 15,5 | 17,2 / 16,8 / 16,5 | 249,1 / 243,9 / 239,0 | zabójcze / zabójcze / zabójcze | —                                    |
| bulwar / bulwar-elita            | strefa    | m17BulwarElita: executor ×1                                                         | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,7 / 2,8    | 17,6 / 15,5 / 16,0    | — / — / —                      | czas spadek ×0,2, presja spadek ×0,1 |
| tama-podejscie / tama-patrol     | strefa    | m17TamaPatrol: assaulter ×2, gunner ×2, drone ×1                                    | 228 | 5 / 5 / 10 | 20,2 | 9,4 / 8,8 / 8,4    | 189,7 / 177,6 / 169,5 | zabójcze / zabójcze / zabójcze | czas skok ×3,1, presja skok ×10,9    |
| tama / tama-obstawa              | strefa    | m17TamaObstawa: turret ×2, caller ×1, gunner ×2                                     | 270 | 5 / 5 / 10 | 15,9 | 9,5 / 8,8 / 8,5    | 151,9 / 139,7 / 135,3 | zabójcze / zabójcze / zabójcze | presja spadek ×0,8                   |
| tama / tama-elita                | strefa    | m17TamaElita: executor ×1                                                           | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,7 / 2,8    | 17,6 / 15,5 / 16,0    | — / — / —                      | czas spadek ×0,3, presja spadek ×0,1 |

### m18-strojenie — Strojenie

| Sekcja / starcie | Wyzwalacz | Fala i skład tur                                                                         |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------- | --------- | ---------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| targ / krag      | strefa    | m18Krag: assaulter ×3, gunner ×1                                                         | 225 | 4 / 8 / 10 |  2,2 | 8,0 / 7,4 / 7,0    | 17,9 / 16,6 / 15,6    | — / — / —                      | czas skok ×2,6                       |
| pasaze / pasaz   | strefa    | m18Pasaz: drone ×7 → drone ×3                                                            | 180 | 5 / 5 / 10 | 17,0 | 16,8 / 17,4 / 16,8 | 252,6 / 262,0 / 252,8 | zabójcze / zabójcze / zabójcze | czas skok ×2,3, presja skok ×15,3    |
| wezel / wezel    | strefa    | m18Wezel: drone ×4, shielder ×2, gunner ×2 → shielder ×2, gunner ×1, drone ×1, hacker ×1 | 609 | 5 / 5 / 10 | 14,3 | 23,5 / 23,7 / 22,8 | 253,9 / 257,3 / 247,6 | zabójcze / zabójcze / zabójcze | presja spadek ×1,0                   |
| plac / tymon     | strefa    | m18Tymon: executor ×1                                                                    | 220 | 1 / 8 / 10 |  0,8 | 3,1 / 2,7 / 2,8    | 2,6 / 2,3 / 2,3       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| plac / obstawa   | strefa    | m18Obstawa: gunner ×2, drone ×1                                                          | 108 | 3 / 8 / 10 |  4,9 | 5,3 / 5,1 / 4,9    | 25,7 / 24,5 / 23,7    | — / — / —                      | presja skok ×10,3                    |

### m19-pion — Pion

| Sekcja / starcie      | Wyzwalacz         | Fala i skład tur                                  |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| --------------------- | ----------------- | ------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| winda-1 / mijanka1p30 | winda w1 przy 30% | m19Mijanka1p30: assaulter ×3, drone ×2            | 216 | 5 / 5 / 12 | 17,2 | 9,5 / 9,2 / 8,7 | 163,9 / 158,6 / 149,5 | zabójcze / zabójcze / zabójcze | presja skok ×6,4                     |
| winda-1 / mijanka1p60 | winda w1 przy 60% | m19Mijanka1p60: gunner ×1, hacker ×1, drone ×3    | 123 | 5 / 5 / 12 | 15,3 | 8,3 / 8,2 / 8,0 | 127,4 / 124,6 / 122,3 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |
| pomost-bulwar / wieze | strefa po kod-2   | m19Wieze: sniper ×2, drone ×3                     | 124 | 5 / 5 / 12 | 15,5 | 8,6 / 8,4 / 8,3 | 132,8 / 130,4 / 128,9 | zabójcze / zabójcze / zabójcze | —                                    |
| winda-2 / mijanka2p35 | winda w2 przy 35% | m19Mijanka2p35: hacker ×2, drone ×1               |  66 | 3 / 8 / 12 |  3,6 | 4,9 / 4,8 / 4,8 | 17,7 / 17,6 / 17,3    | — / — / —                      | czas spadek ×0,6, presja spadek ×0,1 |
| winda-3 / mijanka3p50 | winda w3 przy 50% | m19Mijanka3p50: assaulter ×2, gunner ×1, drone ×2 | 201 | 5 / 8 / 12 | 18,7 | 9,1 / 8,6 / 8,3 | 170,4 / 159,7 / 154,1 | zabójcze / zabójcze / zabójcze | presja skok ×9,2                     |
| korona / straz        | strefa            | m19Straz: shielder ×1, gunner ×2                  | 180 | 3 / 8 / 12 | 12,9 | 5,6 / 5,1 / 5,4 | 72,4 / 65,1 / 69,3    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,4 |

### m20-cisza — Cisza

| Sekcja / starcie   | Wyzwalacz           | Fala i skład tur                                                                         |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------ | ------------------- | ---------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| pierscien / anteny | strefa              | m20Anteny: turret ×2, drone ×2 → monk ×1, drone ×2 → laserTurret ×1, drone ×2, gunner ×2 | 464 | 5 / 5 / 14 | 17,7 | 21,3 / 20,2 / 19,7 | 304,0 / 287,9 / 280,5 | zabójcze / zabójcze / zabójcze | czas skok ×3,8, presja skok ×4,2     |
| bufor / bufor      | strefa              | m20Bufor: sentinelMech ×1, assaulter ×1, shielder ×1 → assaulter ×2, gunner ×3           | 630 | 5 / 5 / 14 | 15,9 | 16,7 / 15,0 / 15,1 | 189,4 / 176,1 / 170,0 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,6 |
| korytarz / galeria | strefa              | m20Galeria: sniper ×1                                                                    |  35 | 1 / 8 / 14 |  2,6 | 1,8 / 1,5 / 1,5    | 4,6 / 4,0 / 4,0       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| wezel / szyny      | strefa              | m20Szyny: turret ×4                                                                      | 280 | 4 / 8 / 14 | 12,0 | 8,4 / 8,1 / 7,8    | 101,0 / 97,4 / 93,8   | zabójcze / ciężkie / ciężkie   | czas skok ×5,1, presja skok ×23,3    |
| wezel / obstawa    | strefa              | m20Obstawa: assaulter ×2, gunner ×2, drone ×2                                            | 246 | 6 / 8 / 14 |  9,3 | 11,1 / 10,6 / 10,1 | 102,7 / 98,0 / 93,6   | zabójcze / ciężkie / ciężkie   | —                                    |
| wezel / port       | strefa po nosnik    | m20Port: hacker ×2, gunner ×1, drone ×1                                                  | 111 | 4 / 4 / 14 |  4,1 | 28,0 / 28,0 / 28,0 | 115,6 / 115,6 / 115,6 | zabójcze / zabójcze / zabójcze | czas skok ×2,6                       |
| wezel / desant     | transfer:0 przy 80% | m20Desant: assaulter ×2                                                                  | 120 | 2 / 3 / 14 |  1,0 | 4,1 / 4,0 / 3,5    | 4,1 / 4,1 / 3,5       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |

Bez walki — biuro.

## Eskorty

| Misja / cel                   |  HP | m/s | Trasa (m) | Jazda bez postojów (s) | Postoje | Celujących | Celowany DPS | Zapas HP | Flaga <25% |
| ----------------------------- | --: | --: | --------: | ---------------------: | ------: | ---------: | -----------: | -------: | ---------- |
| m04-ladunek-klasy-k / payload | 400 | 3,5 |     228,0 |                   65,1 |       6 |          6 |         20,0 |    59,8% | —          |

**m16-sala-monitorow / Bajt** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 159,5 m (35,4 s marszu). Kryjówki: 5.

Przy stanowisku Bajta (25 s) alarm sprowadza 2 fale. Gdy Bajt jest bliższy każdemu strzelającemu niż gracz, przejęcie całego modelowanego ostrzału daje 485,0 HP obrażeń i 0,0% zapasu. Bez alarmu te posiłki zadają 0. Podział ognia na trasie zależy od pozycji.

**m18-strojenie / Tymon** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 32,1 m (7,1 s marszu). Kryjówki: 0.

Po uwolnieniu Tymona przeciwnicy nie wybierają go jako celu, a filtr obrażeń NPC zeruje trafienia. Celowany DPS 0, zapas 100%.

Celowany DPS to najwyższa wśród tur oczekiwana suma DPS sabotażystów. Model uśrednia tasowaną kolejkę spawnów i trzy ścieżki gracza. Na zauważenie zasadzki zakłada 1,5 s (jeden odcinek dojścia z modelu). Następnie na każdy cel przypada dojście i pojedynczy TTK. Ekspozycja kolejnego celu uwzględnia odstęp spawnów. Przy czystej linii ognia model zakłada trafienie dużego wagonu każdym atakiem. Osłony, prowokacja i przypadkowe trafienia zmieniają rzeczywisty wynik. HUD pokazuje bieżące i maksymalne HP wagonu.

m04-ladunek-klasy-k: oczekiwana utrata 160,7 HP z 400, zapas 59,8%.

## Krzywa misji

Każde starcie i każda ścieżka mają równą wagę w średniej misji.

| Misja                  | Starcia | Średni czas (s) | Średnia utrata HP (%) | Zmiana względem poprzedniej misji    |
| ---------------------- | ------: | --------------: | --------------------: | ------------------------------------ |
| m01-maszty             |      10 |             8,8 |                  86,0 | —                                    |
| m02-punkt-kontrolny    |       8 |             7,3 |                 113,9 | czas spadek ×0,8                     |
| m03-list-przewozowy    |       8 |             7,8 |                 127,6 | —                                    |
| m04-ladunek-klasy-k    |       4 |             8,3 |                 148,0 | —                                    |
| m05-adiutant           |       4 |             9,0 |                 141,9 | presja spadek ×1,0                   |
| m06-odlewnia           |       6 |            10,2 |                 150,0 | —                                    |
| m07-nocny-dyzur        |       9 |             6,5 |                  90,5 | czas spadek ×0,6, presja spadek ×0,6 |
| m08-kwarantanna        |       6 |             9,5 |                 180,6 | —                                    |
| m09-brat               |       8 |             9,3 |                 138,3 | czas spadek ×1,0, presja spadek ×0,8 |
| m10-archiwum           |       6 |             8,2 |                 144,6 | czas spadek ×0,9                     |
| m11-nadajnik           |       9 |             8,2 |                 126,4 | czas spadek ×1,0, presja spadek ×0,9 |
| m12-sluza              |       4 |            10,0 |                 169,7 | —                                    |
| m13-kamerton           |      12 |            10,2 |                 121,4 | presja spadek ×0,7                   |
| m14-palacz             |       6 |            11,7 |                 168,3 | —                                    |
| m15-kamienna           |       4 |            24,6 |                 178,0 | czas skok ×2,1                       |
| m16-sala-monitorow     |       9 |             5,6 |                  69,9 | czas spadek ×0,2, presja spadek ×0,4 |
| m17-przerwa-w-dostawie |       9 |             9,4 |                 141,3 | presja skok ×2,0                     |
| m18-strojenie          |       5 |            11,2 |                 110,5 | presja spadek ×0,8                   |
| m19-pion               |       6 |             7,4 |                 110,1 | czas spadek ×0,7, presja spadek ×1,0 |
| m20-cisza              |       7 |            12,6 |                 112,6 | —                                    |

Misje — przebieg niemalejący: czas nie, presja nie.

Starcia — przebieg niemalejący: czas nie, presja nie.

## Bramka krzywej R28

**R28-M dla całej kampanii — NIE.** Baza w % HP = 90 + 4 × (numer misji − 1). Najgorsze starcie na dowolnej ścieżce może kosztować najwyżej 400% HP. Porównania poprzedzają zaokrąglenie.

| Misja |  Baza |   Przedział | Średnia | Maksimum (% HP)                    | Wyjątek                                                      | Spełnia |
| ----- | ----: | ----------: | ------: | ---------------------------------- | ------------------------------------------------------------ | ------- |
| M01   |  90,0 |  58,5–121,5 |    86,0 | 159,5 · oslona-trzeciego · Ostrze  | —                                                            | TAK     |
| M02   |  94,0 |  61,1–126,9 |   113,9 | 166,1 · egzekutor · Ostrze         | —                                                            | TAK     |
| M03   |  98,0 |  63,7–132,3 |   127,6 | 228,4 · oslona-celna · Ostrze      | —                                                            | TAK     |
| M04   | 102,0 |  66,3–137,7 |   148,0 | 226,2 · executor · Ostrze          | —                                                            | NIE     |
| M05   | 106,0 |  68,9–143,1 |   141,9 | 195,4 · oslona-ladowiska · Ostrze  | —                                                            | TAK     |
| M06   | 110,0 |  71,5–198,0 |   150,0 | 247,4 · formowanie-tyl · Ostrze    | Finał                                                        | TAK     |
| M07   | 114,0 |  45,6–153,9 |    90,5 | 185,5 · alarm-serwerownia · Ostrze | Spokojniejsze otwarcie aktu II po walce z Brandtem.          | TAK     |
| M08   | 118,0 |  76,7–159,3 |   180,6 | 288,8 · oslona-c · Ostrze          | —                                                            | NIE     |
| M09   | 122,0 |  79,3–164,7 |   138,3 | 205,7 · poscig · Ostrze            | —                                                            | TAK     |
| M10   | 126,0 |  81,9–170,1 |   144,6 | 227,7 · blokada-szybu · Ostrze     | —                                                            | TAK     |
| M11   | 130,0 |  84,5–175,5 |   126,4 | 262,0 · desant · Ostrze            | —                                                            | TAK     |
| M12   | 134,0 |  87,1–180,9 |   169,7 | 302,4 · pompy · Ostrze             | —                                                            | TAK     |
| M13   | 138,0 |  89,7–248,4 |   121,4 | 291,2 · Magazyn · Ostrze           | Finał                                                        | TAK     |
| M14   | 142,0 |  92,3–191,7 |   168,3 | 310,9 · zasadzka · Ostrze          | —                                                            | TAK     |
| M15   | 146,0 |  94,9–197,1 |   178,0 | 373,0 · napor · Ostrze             | —                                                            | TAK     |
| M16   | 150,0 |  60,0–202,5 |    69,9 | 264,2 · ochrona-sali-2 · Ostrze    | Eskorta Bajta premiuje omijanie alarmów po obronie zastawki. | TAK     |
| M17   | 154,0 | 100,1–207,9 |   141,3 | 272,3 · huty-obstawa · Ostrze      | —                                                            | TAK     |
| M18   | 158,0 | 102,7–213,3 |   110,5 | 262,0 · pasaz · Moc                | —                                                            | TAK     |
| M19   | 162,0 | 105,3–218,7 |   110,1 | 170,4 · mijanka3p50 · Ostrze       | —                                                            | TAK     |
| M20   | 166,0 | 107,9–298,8 |   112,6 | 304,0 · anteny · Ostrze            | Finał                                                        | TAK     |

Każda misja ma równą wagę. Wymagany mnożnik średniej poprzedniego aktu wynosi 1,05.

- Akt I — 127,9% HP (punkt odniesienia)
- Akt II — 138,8% HP, minimum 134,3% HP — TAK
- Akt III — 127,2% HP, minimum 145,7% HP — NIE

## Akt III (M15–M20)

Punkt odniesienia to średnia utrata HP na starcie, uśredniona po trzech ścieżkach. M14 (już akt III w katalogu) daje 168,3%, a średnia siedmiu misji aktu II (M07–M13, równa waga misji) wynosi 138,8%.

**M15 — schody i zastawka.** Schody wymagają 75 s obrony, lecz skończona fala wyczerpuje się po 10,5 / 9,1 / 9,1 s przy stracie 124,1 / 107,6 / 107,6% HP. Przy zastawce natarcie powtarza ostatnią turę do upływu 72 s. Kosztuje 373,0 / 369,7 / 371,1% HP (2,2× M14 i 2,7× średniej aktu II). To pierwszy kandydat do próby bez god. Powódź narasta przez 4 s po otwarciu zastawki.

**M18 — rytm Chóru.** Uczestnik taktu może zacząć atak tak, by trafić w okno. Model mnoży jego średni DPS przez 14,6%. Niezsynchronizowani zachowują pełny DPS. Przy identycznych składach średnia misji zmienia się z 174,7% bez bramki do 110,5% z bramką (0,7× M14 i 0,8× średniej aktu II). M17 osiąga 141,3% — M18 pozostaje poniżej M17. Pojedyncza zsynchronizowana salwa może nadal trafić kilkoma atakami naraz.

**M20 — transfer.** Przez 28 s Moc używa szybszego z ostrza i podstawowej broni swojego zestawu. Jedna grupa portu zajmuje jej 6,4 s wobec 6,3 s z mocami (oba czasy z dojściem). Hakerzy celują w port (100 HP). Ciągłe posiłki kosztują gracza 115,6 / 115,6 / 115,6% HP. Desant dołącza na ostatnie 5,6 s. Razem w oknie transferu, przy uprzednio zniszczonych wieżyczkach: 119,7 / 119,7 / 119,1% HP (0,7× M14 i 0,9× średniej aktu II). Przy pełnej obsadzie powtarzanej fali szybsza likwidacja zmienia liczbę wyczyszczonych grup, a średni DPS trwa do końca zegara.

**M20 — szyny, rdzeń i biuro.** W fazie 1 rdzeń osłania tarcza. 4 wieżyczki dają łącznie 12,0 DPS. Jeśli wszystkie przetrwają transfer i utrzymają linię ognia, przez 28 s dołożą do 336,0 HP obrażeń. W fazie 3 Chór milknie, moce wracają, a rdzeń ma 480 HP. Ocalałe wieżyczki gasną kolejno co 0,4 s (ostatnia po 1,6 s). Przy pełnym składzie to jeszcze do 12,0 HP. Faza 4, biuro — bez walki.

Przy bazowych obrażeniach zniszczenie odsłoniętego rdzenia wymaga 19 celnych trafień blasterem po 26 HP lub 10 bezpośrednich trafień Błyskawicą po 50 HP. Czas zależy również od chłodzenia broni i dostępnej energii.

## Propozycje strojenia

- `src/data/missions/m15-kamienna.json`, `countdown.limitS`: 72 → 58 s (−14 s). Cel: skrócenie najdłuższej ekspozycji. Powtórne obliczenie dla `napor` daje 371,3 → 301,8% HP, przed ewentualnym nakładaniem innych starć.
- `src/data/missions/m20-cisza.json`, `durationS celu transfer`: 28 → 22 s (−6 s). Cel: mniej czasu pod ostrzałem bez mocy. Powtórne obliczenie dla `port` daje 115,6 → 90,8% HP, przed ewentualnym nakładaniem innych starć.

## Ograniczenia

Czas starcia oznacza ekspozycję. Dla repeatUntil odejmujemy początkową przerwę od czasu ostrzału, rozliczamy pierwsze składy do ich modelowego TTK, a ostatni utrzymujemy do końca obrony. HP i skład w tabeli opisują jeden przebieg zapisanych tur. Pomijamy opóźnienia uzupełniania składu, ruch w wodzie, alternatywne wejścia i przerwy postępu obrony. Hakerów atakujących terminal lub port uwzględniamy w TTK, a ich ostrzał pomijamy w utracie HP gracza. Reset portu i opóźnienie transferu mogą wydłużyć ekspozycję.

Udział okna w okresie przybliża średni DPS. Gra sprawdza przewidywany moment trafienia po zapowiedzi. Model pomija serie trafień w jednym takcie, skrócenie walki przy ogłuszeniu Tymona oraz opcjonalne spowolnienie finałowego taktu M18 z 2,4 do 3 s (udział okna spada z 14,6% do 11,7%). Dla desantu M20 część grupy pozostałą po transferze szacujemy proporcją niewykorzystanego TTK. Wspólny ostrzał portu i desantu zakłada równoległą ekspozycję. Zajęcie gracza jedną grupą może wydłużyć życie drugiej. Czas niszczenia odsłoniętego rdzenia zależy od trafień, dystansu i wyposażenia. Nie przypisujemy neutralnemu rdzeniowi TTK wroga. Fale szyn liczymy przy aktywacji, a ich przeżycie do transferu przedstawiamy jako osobny wariant.

Dla pieszej eskorty odległość w linii prostej pomija trasę wokół przeszkód, kryjówki, oczekiwanie i sprint. Dla Bajta podajemy scenariusz alarmu przy stanowisku z celnością przyjętą dla gracza. Zapas dla całej trasy zależy od pozycji gracza i NPC. Średnie misji obejmują także opcjonalne alarmy i starcia, które można ominąć.

Model pomija oczekiwanie na spawny, osłony, tokeny ataku, utratę linii widzenia, podział ognia na sojuszników oraz zmniejszanie się liczby żywych. Zawyża ekspozycję, gdy gracz szybko eliminuje najgroźniejszy cel. Z kolei pominięcie nakładania się spotkań może zaniżyć presję. Celność gracza i warunki trafienia pochodzą z symulatora TTK. Wynik powyżej 100% oznacza wyczerpanie bazowego HP w tym scenariuszu, a nie zmierzone prawdopodobieństwo śmierci.

## Wynik generatora

`npm run balance:missions` — liczba misji: 20, starć: 140, eskort: 3. 114 starć przekracza 60% HP dla co najmniej jednej ścieżki.

## Porównanie aren nadajników z poprzednimi misjami

### m10-archiwum — Archiwum

Czas transmisji: 30,0 s.

- m10Transfer · transfer:0 przy 10% · 17,2 DPS · 130,0 / 113,3 / 118,9% HP
- m10Commander · transfer:1 przy 50% · 20,0 DPS · 174,0 / 155,3 / 153,8% HP

### m11-nadajnik — Nadajnik

Czas transmisji: 300,0 s.

- m11Scout · transmisja:0 przy 0% · 20,4 DPS · 206,9 / 214,9 / 207,2% HP
- m11HackWest · transmisja:1 przy 10% · 13,6 DPS · 92,1 / 95,0 / 91,9% HP
- m11Snipers · transmisja:2 przy 35% · 10,5 DPS · 76,1 / 72,6 / 74,2% HP
- m11HackPair · transmisja:3 przy 35% · 17,0 DPS · 144,1 / 149,2 / 144,0% HP
- m11Assault · transmisja:4 przy 70% · 23,6 DPS · 262,0 / 250,0 / 238,8% HP

## Misje z oknem procedur

### m12-sluza — Śluza

Limit okna: 600 s.

- m12Filtry · 13,6 DPS · 168,7 / 168,4 / 163,6% HP
- m12Pomost · 18,3 DPS · 135,6 / 129,5 / 123,1% HP
- m12Pompy · 23,6 DPS · 302,4 / 292,5 / 279,5% HP
- m12Wieze · 12,8 DPS · 94,5 / 90,1 / 87,9% HP

### m15-kamienna — Kamienna

Limit okna: 72 s.

- m15Wylom · 11,8 DPS · 124,1 / 107,6 / 107,6% HP
- m15Kladka · 5,6 DPS · 38,8 / 35,5 / 37,8% HP
- m15Magazyn · 18,4 DPS · 192,7 / 190,8 / 187,5% HP
- m15Zastawka · 7,7 DPS · 373,0 / 369,7 / 371,1% HP

### m17-przerwa-w-dostawie — Przerwa w dostawie

Limit okna: 390 s.

- m17HutyPatrol · 20,2 DPS · 249,7 / 229,6 / 227,2% HP
- m17HutyObstawa · 18,3 DPS · 272,3 / 254,2 / 243,6% HP
- m17HutyElita · 5,7 DPS · 17,6 / 15,5 / 16,0% HP
- m17BulwarPatrol · 16,7 DPS · 172,1 / 164,0 / 159,3% HP
- m17BulwarObstawa · 15,5 DPS · 249,1 / 243,9 / 239,0% HP
- m17BulwarElita · 5,7 DPS · 17,6 / 15,5 / 16,0% HP
- m17TamaPatrol · 20,2 DPS · 189,7 / 177,6 / 169,5% HP
- m17TamaObstawa · 15,9 DPS · 151,9 / 139,7 / 135,3% HP
- m17TamaElita · 5,7 DPS · 17,6 / 15,5 / 16,0% HP

### m13-kamerton — Kamerton

- Skrzydło Wschodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Zachodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Północne · podłączenie 2,5 s · stabilizacja 15,0 s

- m13Magazyn · strefa · 25,1 DPS · 291,2 / 257,8 / 260,3% HP
- m13Wsch1 · skrzydlo-wsch:0 przy 0% · 20,6 DPS · 204,2 / 184,3 / 175,0% HP
- m13Wsch2 · skrzydlo-wsch:1 przy 56% · 18,7 DPS · 170,4 / 159,7 / 154,1% HP
- m13Galeria · strefa · 14,9 DPS · 84,3 / 82,8 / 77,6% HP
- m13Zach1 · skrzydlo-zach:0 przy 0% · 17,3 DPS · 164,9 / 151,7 / 144,8% HP
- m13Zach2 · skrzydlo-zach:1 przy 56% · 19,0 DPS · 185,6 / 170,3 / 161,8% HP
- m13Obstawa · strefa · 13,6 DPS · 91,9 / 78,3 / 86,5% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Pln1 · skrzydlo-pln:0 przy 0% · 16,8 DPS · 131,1 / 122,2 / 115,4% HP
- m13Pln2 · skrzydlo-pln:1 przy 56% · 18,7 DPS · 170,4 / 159,7 / 154,1% HP
- m13Lind · strefa po skrzydlo-pln · 1,1 DPS · 24,5 / 90,9 / 34,9% HP

### m14-palacz — Palacz

- Przejmij tablet · czyszczenie po 20,0 s
- m14Uliczka · strefa · 16,7 DPS · 225,9 / 213,7 / 203,5% HP
- m14Przelot · punkt-a:0 przy 30% · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m14Nastawnia · strefa · 15,5 DPS · 184,3 / 164,8 / 167,7% HP
- m14Zasadzka · strefa po przekaznik-b · 18,4 DPS · 310,9 / 289,6 / 287,6% HP
- m14Dowodca · strefa po zasadzka · 8,5 DPS · 104,2 / 181,8 / 106,2% HP
- m14Odwrot · strefa · 20,3 DPS · 202,0 / 191,8 / 179,2% HP

### m16-sala-monitorow — Sala monitorów

- m16KameryHali · strefa · 10,2 DPS · 51,1 / 52,3 / 50,7% HP
- m16WartownikHali · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Grodzie · po alarmie (hala) · 6,6 DPS · 35,6 / 29,9 / 29,9% HP
- m16Grodzie · po alarmie (przedpole) · 6,6 DPS · 35,6 / 29,9 / 29,9% HP
- m16KameraPrzedpola · strefa · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m16WartaPrzedpola · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16WartaPolnocna · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Ochrona1 · pobieranie:0 przy 18% po alarmie (hala lub przedpole) · 20,2 DPS · 243,9 / 227,7 / 217,9% HP
- m16Ochrona2 · pobieranie:1 przy 64% po alarmie (hala lub przedpole) · 20,1 DPS · 264,2 / 255,2 / 246,0% HP

### m18-strojenie — Strojenie

- m18Krag · strefa · 2,2 DPS · 17,9 / 16,6 / 15,6% HP
- m18Pasaz · strefa · 17,0 DPS · 252,6 / 262,0 / 252,8% HP
- m18Wezel · strefa · 14,3 DPS · 253,9 / 257,3 / 247,6% HP
- m18Tymon · strefa · 0,8 DPS · 2,6 / 2,3 / 2,3% HP
- m18Obstawa · strefa · 4,9 DPS · 25,7 / 24,5 / 23,7% HP

### m20-cisza — Cisza

- m20Anteny · strefa · 17,7 DPS · 304,0 / 287,9 / 280,5% HP
- m20Bufor · strefa · 15,9 DPS · 189,4 / 176,1 / 170,0% HP
- m20Galeria · strefa · 2,6 DPS · 4,6 / 4,0 / 4,0% HP
- m20Szyny · strefa · 12,0 DPS · 101,0 / 97,4 / 93,8% HP
- m20Obstawa · strefa · 9,3 DPS · 102,7 / 98,0 / 93,6% HP
- m20Port · strefa po nosnik · 4,1 DPS · 115,6 / 115,6 / 115,6% HP
- m20Desant · transfer:0 przy 80% · 1,0 DPS · 4,1 / 4,1 / 3,5% HP

### m19-pion — Pion

- w1 · 40,0 m · 60,0 s
- w2 · 40,0 m · 55,0 s
- w3 · 50,0 m · 70,0 s
