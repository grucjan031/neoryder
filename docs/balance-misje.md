# Balans misji — fale i eskorta

Data wygenerowania (UTC): 2026-12-15. Generator: `npm run balance:missions`.

## Założenia

Poziom normalny, bazowe 100 HP gracza. Kolejność wartości w trójkach: Ostrze / Moc / Strzelec. Symulator z [raportu TTK](balance.md) wybiera dla typu wroga najlepsze combo lub ciężkie cięcie, priorytet mocy albo broń odpowiedniego loadoutu w otwartej przestrzeni. Pierwszy cel kosztuje pojedynczy TTK; każdy kolejny tego typu w tej samej turze kosztuje (TTK paczki − pojedynczy TTK) / 4. Boss korzysta z pojedynczego pomiaru. Dodano 1,5 s dojścia na każdego wroga. Dla powtarzanych fal czas wyznacza zegar obrony.

W każdej turze sumujemy DPS najsilniejszych przeciwników do limitu żywych i mnożymy przez skuteczność 35,0% oraz czas czyszczenia daną ścieżką. Sumujemy obrażenia kolejnych tur. To scenariusz utrzymania pełnej presji aż do ostatniego zabójstwa. Tabela pokazuje szczyt DPS po korekcie celności. Kolumna żywych podaje szczyt / maxAlive fali / maxAlive poziomu; dodatkowy limit globalny wynosi 12.

DPS serii = obrażenia pocisku × liczba pocisków / (celowanie + odstępy w serii + odnowienie). W zwarciu cykl obejmuje zapowiedź, aktywne cięcie i dłuższy z czasów odzyskania gotowości i odnowienia. Haker korzysta z cyklu zakłócenia. Dla Brandta sumujemy obrażenia i czasy wzorców każdej fazy, licząc pociski wachlarza i ważąc DPS udziałem fazy w HP. Pomijamy dodatkową osłonę i przywołanych pomocników w presji bossa.

Środek strefy startowej przypisuje starcie do sekcji. W sekcji zachowujemy kolejność wpisów poziomu. W M01 wybuch masztu przekazuje klucz celu przez RoomScene.reinforceMission. W M03 MissionObjectives przekazuje klucz celu i indeks po przekroczeniu progu obrony. MissionScene uruchamia wpis reinforcementFor o tym kluczu; blokada ponownego startu zapobiega podwójnemu naliczeniu posiłków po sabotażu, także przy aktywacji strefy. Spotkania mogą trwać równolegle.

## Top 15 starć o najwyższej presji

Ranking według największej przewidywanej utraty HP na jednej ze ścieżek. Pełne zestawienie poniżej wskazuje także skoki ponad dwukrotne i ścieżki przekraczające budżet zdrowia.

1. **m15-kamienna / napor** (m15Zastawka) — Ostrze, 373,0% HP.
2. **m14-palacz / zasadzka** (m14Zasadzka) — Ostrze, 315,4% HP.
3. **m20-cisza / anteny** (m20Anteny) — Ostrze, 305,0% HP.
4. **m17-przerwa-w-dostawie / huty-obstawa** (m17HutyObstawa) — Ostrze, 278,2% HP.
5. **m16-sala-monitorow / ochrona-sali-2** (m16Ochrona2) — Ostrze, 267,8% HP.
6. **m11-nadajnik / desant** (m11Assault) — Ostrze, 267,4% HP.
7. **m17-przerwa-w-dostawie / huty-patrol** (m17HutyPatrol) — Ostrze, 254,3% HP.
8. **m18-strojenie / wezel** (m18Wezel) — Ostrze, 253,9% HP.
9. **m12-sluza / pompy** (m12Pompy) — Ostrze, 253,2% HP.
10. **m06-odlewnia / formowanie-tyl** (m06Rozdzielnia) — Ostrze, 252,8% HP.
11. **m18-strojenie / pasaz** (m18Pasaz) — Strzelec, 252,8% HP.
12. **m17-przerwa-w-dostawie / bulwar-obstawa** (m17BulwarObstawa) — Ostrze, 249,1% HP.
13. **m16-sala-monitorow / ochrona-sali-1** (m16Ochrona1) — Ostrze, 248,4% HP.
14. **m10-archiwum / blokada-szybu** (m10Exit) — Ostrze, 219,9% HP.
15. **m03-list-przewozowy / poscig** (m03Pursuit) — Ostrze, 209,3% HP.

## Starcia w kolejności sekcji

Flagi ścieżek według niezaokrąglonego wyniku: powyżej 60% HP ciężkie, powyżej 100% zabójcze. Zmiana porównuje średnie z trzech ścieżek z poprzednim starciem, również na granicy misji. Skok oznacza wzrost ponad dwukrotny. Strzałka w składzie oddziela kolejne tury.

### m01-maszty — Maszty

| Sekcja / starcie               | Wyzwalacz                    | Fala i skład tur                                                                          |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-wejscie         | strefa                       | m01Approach: assaulter ×2                                                                 | 120 | 2 / 8 / 12 |  7,4 | 4,1 / 3,4 / 3,5    | 30,2 / 25,4 / 25,8    | — / — / —                      | —                                    |
| targ / oslona-pierwszego       | strefa po patrol-wejscie     | m01MastOne: hunter ×1 → assaulter ×2                                                      | 168 | 2 / 2 / 12 |  7,4 | 5,8 / 5,0 / 5,0    | 37,2 / 31,5 / 31,9    | — / — / —                      | —                                    |
| targ / reinforce-mast-1        | wybuch mast-1                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,0    | 72,1 / 61,2 / 61,9    | ciężkie / ciężkie / ciężkie    | —                                    |
| tunel / patrol-tunel           | strefa po mast-1             | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 12,4 | 9,9 / 8,4 / 8,5    | 102,3 / 86,5 / 87,7   | zabójcze / ciężkie / ciężkie   | —                                    |
| dziedziniec / oslona-drugiego  | strefa po patrol-tunel       | m01MastTwo: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1                             | 355 | 3 / 3 / 12 | 12,4 | 11,8 / 9,9 / 10,0  | 134,4 / 112,6 / 113,9 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / reinforce-mast-2 | wybuch mast-2                | missionPatrol: assaulter ×2, gunner ×1                                                    | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,0    | 72,1 / 61,2 / 61,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,5, presja spadek ×0,5 |
| zaplecze / patrol-rusztowania  | strefa po helix              | m01Patrol: assaulter ×2 → assaulter ×2, gunner ×1                                         | 285 | 3 / 3 / 12 | 12,4 | 9,9 / 8,4 / 8,5    | 102,3 / 86,5 / 87,7   | zabójcze / ciężkie / ciężkie   | —                                    |
| plac / patrol-plac             | strefa po patrol-rusztowania | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 12,4 | 13,6 / 11,4 / 11,5 | 134,0 / 112,8 / 114,0 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / oslona-trzeciego        | strefa po patrol-plac        | m01MastThree: assaulter ×2, turret ×1 → assaulter ×2, gunner ×1 → assaulter ×1, gunner ×1 | 460 | 3 / 4 / 12 | 12,4 | 15,5 / 12,9 / 13,0 | 166,2 / 138,9 / 140,2 | zabójcze / zabójcze / zabójcze | —                                    |
| plac / reinforce-mast-3        | wybuch mast-3                | m01Assault: assaulter ×2, gunner ×1 → assaulter ×2 → assaulter ×1, gunner ×1              | 390 | 3 / 4 / 12 | 12,4 | 13,6 / 11,4 / 11,5 | 134,0 / 112,8 / 114,0 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |

### m02-punkt-kontrolny — Punkt kontrolny

| Sekcja / starcie           | Wyzwalacz               | Fala i skład tur                                   |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------------- | ----------------------- | -------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / patrol-kordon     | strefa                  | m02Patrol: bladeDancer ×1, assaulter ×1            | 102 | 2 / 6 / 12 |  7,6 | 3,7 / 3,0 / 3,0 | 28,0 / 23,2 / 23,2    | — / — / —                      | czas spadek ×0,3, presja spadek ×0,2 |
| bocznica / rampa           | strefa po patrol-kordon | m02Ramp: gunner ×3, turret ×1                      | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 6,9 / 6,7 | 135,6 / 122,8 / 120,4 | zabójcze / zabójcze / zabójcze | czas skok ×2,2, presja skok ×5,1     |
| cele / straz-cel           | strefa po rampa         | m02Guards: bladeDancer ×1, assaulter ×1, gunner ×1 | 147 | 3 / 6 / 12 | 12,6 | 5,4 / 4,5 / 4,5 | 68,2 / 57,3 / 57,3    | ciężkie / — / —                | czas spadek ×0,7, presja spadek ×0,5 |
| cele / poscig-1            | strefa po cell-1        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 7,4 | 124,5 / 107,5 / 110,1 | zabójcze / zabójcze / zabójcze | —                                    |
| cele / poscig-2            | strefa po cell-2        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 7,4 | 124,5 / 107,5 / 110,1 | zabójcze / zabójcze / zabójcze | —                                    |
| dowodztwo / oslona-suwnicy | strefa po cell-2        | m02Ramp: gunner ×3, turret ×1                      | 205 | 4 / 4 / 12 | 17,9 | 7,6 / 6,9 / 6,7 | 135,6 / 122,8 / 120,4 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| dowodztwo / egzekutor      | strefa po cell-3        | m02Executor: executor ×1, gunner ×2                | 310 | 3 / 6 / 12 | 15,6 | 6,8 / 5,6 / 6,2 | 106,1 / 86,7 / 96,6   | zabójcze / ciężkie / ciężkie   | czas spadek ×0,9, presja spadek ×0,8 |
| dowodztwo / poscig-3       | strefa po cell-3        | m02Pursuit: assaulter ×4                           | 240 | 4 / 4 / 12 | 14,8 | 8,4 / 7,3 / 7,4 | 124,5 / 107,5 / 110,1 | zabójcze / zabójcze / zabójcze | —                                    |

### m03-list-przewozowy — List przewozowy

| Sekcja / starcie                | Wyzwalacz                     | Fala i skład tur                                |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------- | ----------------------------- | ----------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| nabrzeze / patrol-nabrzeze      | strefa                        | m03Quay: shotgunner ×1, assaulter ×2            | 172 | 3 / 3 / 12 | 11,0 | 6,0 / 5,0 / 5,0    | 65,9 / 54,3 / 55,0    | ciężkie / — / —                | czas spadek ×0,7, presja spadek ×0,5 |
| plac-celny / oslona-celna       | strefa po patrol-nabrzeze     | m03Customs: shielder ×2, drone ×2, turret ×1    | 286 | 5 / 5 / 12 | 15,7 | 9,3 / 8,3 / 8,9    | 146,1 / 130,2 / 139,6 | zabójcze / zabójcze / zabójcze | presja skok ×2,4                     |
| przedpole / posterunek-magazynu | strefa po oslona-celna        | m03Forecourt: shielder ×2, gunner ×2, turret ×2 | 410 | 4 / 4 / 12 | 15,9 | 11,9 / 10,5 / 11,1 | 189,1 / 167,3 / 176,7 | zabójcze / zabójcze / zabójcze | —                                    |
| magazyn / pierwsza-zmiana       | strefa po posterunek-magazynu | missionPatrol: assaulter ×2, gunner ×1          | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,0    | 72,1 / 61,2 / 61,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,5, presja spadek ×0,4 |
| magazyn / transfer-1            | terminal:0 przy 25%           | missionPatrol: assaulter ×2, gunner ×1          | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,0    | 72,1 / 61,2 / 61,9    | ciężkie / ciężkie / ciężkie    | —                                    |
| magazyn / transfer-2            | terminal:1 przy 55%           | missionDockShields: shielder ×2, drone ×2       | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 6,8 / 7,4    | 93,9 / 86,1 / 93,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| magazyn / transfer-3            | terminal:2 przy 85%           | missionPatrol: assaulter ×2, gunner ×1          | 165 | 3 / 6 / 12 | 12,4 | 5,8 / 5,0 / 5,0    | 72,1 / 61,2 / 61,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,7 |
| magazyn / poscig                | strefa po terminal            | m03Pursuit: assaulter ×3, gunner ×2             | 270 | 5 / 8 / 12 | 21,0 | 10,0 / 8,8 / 8,8   | 209,3 / 184,6 / 185,6 | zabójcze / zabójcze / zabójcze | presja skok ×3,0                     |

### m04-ladunek-klasy-k — Ładunek klasy K

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | ------------------------------------------------ | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| nastawnia / patrol  | strefa              | m04Patrol: assaulter ×2, bladeDancer ×1          | 162 | 3 / 6 / 12 | 11,3 | 5,8 / 5,0 / 5,0 | 66,1 / 56,1 / 56,8    | ciężkie / — / —                | czas spadek ×0,6, presja spadek ×0,3 |
| rogatka / rogatka   | strefa po barricade | m04Gate: assaulter ×2, gunner ×2                 | 210 | 3 / 3 / 12 | 13,6 | 7,8 / 6,9 / 6,9 | 106,1 / 93,5 / 93,4   | zabójcze / ciężkie / ciężkie   | —                                    |
| wschodni / wschodni | strefa po switch-1  | m04Junction: assaulter ×2, shielder ×1, drone ×2 | 246 | 5 / 6 / 12 | 17,2 | 9,3 / 8,2 / 8,8 | 159,5 / 140,3 / 150,2 | zabójcze / zabójcze / zabójcze | —                                    |
| rozjazd / executor  | strefa po switch-2  | m04Executor: executor ×1, gunner ×2, drone ×1    | 328 | 4 / 6 / 12 | 19,0 | 8,4 / 7,1 / 7,7 | 159,3 / 134,4 / 146,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×1,0 |

### m05-adiutant — Adiutant

| Sekcja / starcie             | Wyzwalacz           | Fala i skład tur                                     |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------------- | ------------------- | ---------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| estakada / tylna-straz       | strefa              | m05RearGuard: leaper ×1, assaulter ×1 → assaulter ×2 | 224 | 2 / 4 / 12 |  7,4 | 7,8 / 6,5 / 6,5 | 51,1 / 42,7 / 43,1    | — / — / —                      | czas spadek ×0,9, presja spadek ×0,3 |
| suwnice / tarcze-suwnic      | strefa po estakada  | m05Shields: shielder ×3, drone ×2                    | 306 | 5 / 5 / 12 | 15,7 | 9,5 / 8,8 / 9,5 | 149,7 / 137,8 / 148,3 | zabójcze / zabójcze / zabójcze | presja skok ×3,2                     |
| ladowisko / snajperzy        | strefa po suwnice   | m05Snipers: sniper ×2, gunner ×1, assaulter ×1       | 175 | 4 / 4 / 12 | 13,9 | 7,3 / 6,3 / 6,4 | 100,8 / 87,0 / 89,0   | zabójcze / ciężkie / ciężkie   | czas spadek ×0,7, presja spadek ×0,6 |
| ladowisko / oslona-ladowiska | strefa po snajperzy | m05Escort: assaulter ×2, hunter ×1, gunner ×2        | 258 | 5 / 8 / 12 | 21,3 | 9,5 / 8,4 / 8,4 | 203,4 / 178,7 / 178,5 | zabójcze / zabójcze / zabójcze | presja skok ×2,0                     |

### m06-odlewnia — Odlewnia

| Sekcja / starcie              | Wyzwalacz                  | Fala i skład tur                                              |  HP | Żywi       |  DPS | Czas (s)          | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------------- | -------------------------- | ------------------------------------------------------------- | --: | ---------- | ---: | ----------------- | --------------------- | ------------------------------ | ------------------------------------ |
| sluza / patrol-sluza          | strefa                     | m06Sluza: flamer ×1, assaulter ×2                             | 180 | 3 / 4 / 12 |  9,7 | 6,0 / 5,0 / 5,0   | 58,4 / 48,2 / 48,7    | — / — / —                      | czas spadek ×0,6, presja spadek ×0,3 |
| piece / piece                 | strefa po patrol-sluza     | m06Piece: crusher ×1, assaulter ×2                            | 205 | 3 / 4 / 12 | 11,1 | 6,0 / 5,0 / 5,5   | 66,7 / 55,1 / 61,3    | ciężkie / — / ciężkie          | —                                    |
| formowanie / formowanie-front | strefa po piece            | m06Formowanie: shielder ×2, gunner ×2, turret ×1              | 340 | 5 / 8 / 12 | 18,8 | 9,7 / 8,5 / 9,0   | 182,9 / 159,9 / 169,5 | zabójcze / zabójcze / zabójcze | presja skok ×2,8                     |
| formowanie / formowanie-tyl   | strefa po formowanie-front | m06Rozdzielnia: drone ×2, assaulter ×2, crusher ×1, gunner ×1 | 286 | 6 / 8 / 12 | 22,9 | 11,0 / 9,7 / 10,3 | 252,8 / 221,9 / 235,1 | zabójcze / zabójcze / zabójcze | —                                    |
| przedpokoj / straz            | strefa po formowanie-tyl   | m06Straz: executor ×1, shielder ×1, sniper ×1, gunner ×1      | 390 | 4 / 8 / 12 | 16,2 | 8,5 / 6,7 / 7,9   | 138,0 / 108,3 / 127,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,7, presja spadek ×0,5 |
| centrum / brandt              | strefa po straz            | m06Brandt: securityChief ×1                                   | 900 | 1 / 1 / 12 |  5,6 | 9,9 / 25,2 / 10,3 | 55,1 / 140,1 / 57,5   | — / zabójcze / —               | presja spadek ×0,7                   |

### m07-nocny-dyzur — Nocny dyżur

| Sekcja / starcie                | Wyzwalacz                | Fala i skład tur                                                 |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)        | Flagi ścieżek                 | Zmiana                               |
| ------------------------------- | ------------------------ | ---------------------------------------------------------------- | --: | ---------- | ---: | --------------- | -------------------- | ----------------------------- | ------------------------------------ |
| przychodnia / cisza-hala        | strefa                   | m07CiszaHala: assaulter ×1, helixGuard ×1, drone ×1              | 150 | 3 / 3 / 12 | 11,5 | 5,3 / 4,5 / 4,5 | 60,2 / 52,2 / 52,2   | ciężkie / — / —               | czas spadek ×0,3, presja spadek ×0,7 |
| przychodnia / cisza-magazyn     | strefa                   | m07CiszaMagazyn: helixGuard ×1, assaulter ×1                     | 132 | 2 / 2 / 12 |  8,1 | 3,7 / 3,0 / 3,0 | 29,5 / 24,4 / 24,4   | — / — / —                     | czas spadek ×0,7, presja spadek ×0,5 |
| przychodnia / alarm-hala        | po alarmie (przychodnia) | m07Hala: shielder ×1, helixGuard ×1, helixMedic ×1               | 194 | 3 / 6 / 12 |  7,8 | 5,4 / 4,5 / 5,0 | 42,1 / 35,4 / 39,3   | — / — / —                     | —                                    |
| przychodnia / wieza-magazynu    | po alarmie (przychodnia) | m07Magazyn: turret ×1, drone ×1                                  |  88 | 2 / 4 / 12 |  6,4 | 3,5 / 3,0 / 3,0 | 22,4 / 19,4 / 19,4   | — / — / —                     | czas spadek ×0,6, presja spadek ×0,5 |
| serwerownia / czujnik-serwera   | serwer:0 przy 60%        | m07Serwer: assaulter ×2, helixGuard ×1                           | 192 | 3 / 5 / 12 | 11,8 | 5,8 / 5,0 / 5,0 | 68,6 / 58,2 / 58,9   | ciężkie / — / —               | presja skok ×3,0                     |
| serwerownia / alarm-serwerownia | strefa po serwer         | m07Alarm: shielder ×1, assaulter ×2, gunner ×1                   | 255 | 4 / 6 / 12 | 15,3 | 7,8 / 6,5 / 7,0 | 118,7 / 99,0 / 107,6 | zabójcze / ciężkie / zabójcze | —                                    |
| targ / poscig-targ-1            | strefa po serwer         | m07Poscig1: assaulter ×2, drone ×2                               | 156 | 4 / 6 / 12 | 14,2 | 7,4 / 6,7 / 6,7 | 104,8 / 94,6 / 95,6  | zabójcze / ciężkie / ciężkie  | czas spadek ×1,0, presja spadek ×0,9 |
| targ / poscig-targ-2            | strefa po poscig-targ-1  | m07Poscig2: shielder ×1, helixGuard ×1, helixMedic ×1, hacker ×1 | 218 | 4 / 6 / 12 |  7,9 | 7,0 / 6,1 / 6,6 | 55,2 / 47,8 / 51,8   | — / — / —                     | czas spadek ×0,9, presja spadek ×0,5 |
| targ / blokada-windy            | strefa po poscig-targ-2  | m07Blokada: shielder ×2, helixGuard ×1, turret ×1                | 322 | 4 / 6 / 12 | 13,3 | 7,8 / 6,6 / 7,2 | 102,9 / 87,2 / 94,9  | zabójcze / ciężkie / ciężkie  | —                                    |

### m08-kwarantanna — Kwarantanna

| Sekcja / starcie       | Wyzwalacz            | Fala i skład tur                                        |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------- | -------------------- | ------------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kordon / kordon        | strefa               | m08Kordon: poisoner ×1, gunner ×1, shielder ×1          | 167 | 3 / 6 / 12 |  8,4 | 5,4 / 4,5 / 5,0 | 45,4 / 38,1 / 42,3    | — / — / —                      | czas spadek ×0,7, presja spadek ×0,4 |
| skrzydlo-a / oslona-a  | strefa po kordon     | m08Skrzydlo: rozstrojony ×1, gunner ×2 → rozstrojony ×2 | 225 | 3 / 6 / 12 | 14,5 | 9,2 / 8,4 / 8,3 | 113,4 / 103,5 / 101,9 | zabójcze / zabójcze / zabójcze | presja skok ×2,5                     |
| skrzydlo-b / oslona-b  | strefa po grupa-a    | m08Skrzydlo: rozstrojony ×1, gunner ×2 → rozstrojony ×2 | 225 | 3 / 6 / 12 | 14,5 | 9,2 / 8,4 / 8,3 | 113,4 / 103,5 / 101,9 | zabójcze / zabójcze / zabójcze | —                                    |
| dziedziniec / oslona-c | strefa po grupa-b    | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×2        | 270 | 5 / 6 / 12 | 22,1 | 9,3 / 8,4 / 8,8 | 206,2 / 185,2 / 193,3 | zabójcze / zabójcze / zabójcze | —                                    |
| winda / ewakuacja-1    | ewakuacja:0 przy 20% | m08Rampa: shielder ×1, gunner ×2, rozstrojony ×2        | 270 | 5 / 6 / 12 | 22,1 | 9,3 / 8,4 / 8,8 | 206,2 / 185,2 / 193,3 | zabójcze / zabójcze / zabójcze | —                                    |
| winda / ewakuacja-2    | ewakuacja:1 przy 60% | m08Rozstrojeni: rozstrojony ×4                          | 180 | 4 / 6 / 12 | 18,4 | 7,6 / 7,3 / 7,1 | 140,5 / 133,9 / 130,2 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,7 |

### m09-brat — Brat

| Sekcja / starcie    | Wyzwalacz          | Fala i skład tur                                  |  HP | Żywi       |  DPS | Czas (s)          | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------ | ------------------------------------------------- | --: | ---------- | ---: | ----------------- | --------------------- | ------------------------------ | ------------------------------------ |
| kladki / kordon     | strefa             | m09Kordon: heavyGunner ×1, assaulter ×2           | 200 | 3 / 8 / 12 | 11,9 | 6,0 / 5,0 / 5,0   | 71,5 / 59,0 / 59,7    | ciężkie / — / —                | czas spadek ×0,7, presja spadek ×0,5 |
| kontrola / kontrola | strefa po kordon   | m09Kontrola: gunner ×2, signaler ×1               | 130 | 3 / 8 / 12 |  9,9 | 5,5 / 5,0 / 4,9   | 54,2 / 49,1 / 48,4    | — / — / —                      | czas spadek ×1,0, presja spadek ×0,8 |
| pokaz / oslona      | strefa po kontrola | m09Oslona: assaulter ×2, helixGuard ×2, hacker ×1 | 288 | 5 / 8 / 12 | 16,2 | 9,4 / 8,5 / 8,6   | 152,1 / 137,7 / 140,0 | zabójcze / zabójcze / zabójcze | presja skok ×2,8                     |
| pojedynek / tymon   | strefa po oslona   | m09Tymon: securityChief ×1                        | 900 | 1 / 8 / 12 |  5,6 | 9,9 / 25,2 / 10,3 | 55,1 / 140,1 / 57,5   | — / zabójcze / —               | presja spadek ×0,6                   |
| rampa / poscig      | strefa po opaska   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1 | 282 | 5 / 8 / 12 | 21,7 | 9,5 / 8,4 / 8,4   | 206,8 / 181,7 / 181,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,6, presja skok ×2,3   |
| rampa / obrona-1    | brama:0 przy 25%   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1 | 282 | 5 / 8 / 12 | 21,7 | 9,5 / 8,4 / 8,4   | 206,8 / 181,7 / 181,5 | zabójcze / zabójcze / zabójcze | —                                    |
| rampa / obrona-2    | brama:1 przy 50%   | missionDockShields: shielder ×2, drone ×2         | 216 | 4 / 6 / 12 | 12,7 | 7,4 / 6,8 / 7,4   | 93,9 / 86,1 / 93,6    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,8, presja spadek ×0,5 |
| rampa / obrona-3    | brama:2 przy 80%   | m09Poscig: assaulter ×2, gunner ×2, helixGuard ×1 | 282 | 5 / 8 / 12 | 21,7 | 9,5 / 8,4 / 8,4   | 206,8 / 181,7 / 181,5 | zabójcze / zabójcze / zabójcze | presja skok ×2,1                     |

### m10-archiwum — Archiwum

| Sekcja / starcie       | Wyzwalacz           | Fala i skład tur                                    |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------------- | ------------------- | --------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| pasaz / alarm-pasaz    | strefa              | m10Patrol: carapace ×1, sniper ×2                   | 190 | 3 / 6 / 12 |  7,9 | 6,0 / 5,2 / 5,6    | 47,7 / 41,0 / 44,1    | — / — / —                      | czas spadek ×0,6, presja spadek ×0,2 |
| wieza / straz-archiwum | strefa              | m10Guard: sniper ×2, turret ×2                      | 210 | 4 / 6 / 12 | 11,3 | 7,7 / 6,8 / 7,0    | 86,3 / 76,1 / 78,6    | ciężkie / ciężkie / ciężkie    | —                                    |
| archiwum / transfer-1  | transfer:0 przy 10% | m10Transfer: gunner ×2, shielder ×1                 | 180 | 3 / 6 / 12 | 12,9 | 5,6 / 5,0 / 5,4    | 72,4 / 63,8 / 69,3    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,9 |
| archiwum / transfer-2  | transfer:1 przy 50% | m10Commander: executor ×1, gunner ×2, helixGuard ×1 | 382 | 4 / 6 / 12 | 20,0 | 8,5 / 7,1 / 7,7    | 170,7 / 141,2 / 153,8 | zabójcze / zabójcze / zabójcze | presja skok ×2,3                     |
| archiwum / poscig      | wybuch rdzen        | m10Pursuit: shielder ×1, gunner ×2, helixGuard ×2   | 324 | 5 / 6 / 12 | 21,6 | 9,3 / 8,5 / 9,0    | 201,6 / 183,3 / 194,4 | zabójcze / zabójcze / zabójcze | —                                    |
| szyb / blokada-szybu   | strefa po rdzen     | m10Exit: sniper ×2, drone ×2, helixGuard ×2         | 250 | 6 / 6 / 12 | 20,8 | 10,6 / 10,0 / 10,2 | 219,9 / 207,5 / 212,5 | zabójcze / zabójcze / zabójcze | —                                    |

### m11-nadajnik — Nadajnik

| Sekcja / starcie    | Wyzwalacz             | Fala i skład tur                              |  HP | Żywi      |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | --------------------- | --------------------------------------------- | --: | --------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| lacznik / patrol    | strefa                | m11Patrol: gunner ×1, spotter ×1, drone ×1    | 101 | 3 / 3 / 8 |  8,4 | 5,1 / 4,5 / 4,5    | 42,5 / 38,1 / 38,1    | — / — / —                      | czas spadek ×0,5, presja spadek ×0,2 |
| zaplecze / agregaty | strefa                | m11Guard: gunner ×2, warden ×1                | 135 | 3 / 3 / 8 |  9,9 | 5,5 / 5,0 / 4,9    | 54,2 / 49,1 / 48,4    | — / — / —                      | —                                    |
| zaplecze / gzyms    | strefa                | m11Lookout: sniper ×1                         |  35 | 1 / 1 / 8 |  2,6 | 1,8 / 1,5 / 1,5    | 4,6 / 4,0 / 4,0       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,1 |
| maszt / zwiad       | transmisja:0 przy 0%  | m11Scout: drone ×6                            | 108 | 6 / 6 / 8 | 20,4 | 10,1 / 10,1 / 10,1 | 206,9 / 205,5 / 207,2 | zabójcze / zabójcze / zabójcze | czas skok ×6,3, presja skok ×49,3    |
| maszt / zachod      | transmisja:1 przy 10% | m11HackWest: hacker ×2 → drone ×4             | 120 | 4 / 4 / 8 | 13,6 | 10,0 / 9,9 / 9,9   | 92,1 / 91,2 / 91,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×1,0, presja spadek ×0,4 |
| maszt / ostrzel     | transmisja:2 przy 35% | m11Snipers: sniper ×4                         | 140 | 4 / 4 / 8 | 10,5 | 7,3 / 6,6 / 7,1    | 76,1 / 69,7 / 74,2    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,8 |
| maszt / dwa-wezly   | transmisja:3 przy 35% | m11HackPair: hacker ×2 → drone ×5             | 138 | 5 / 5 / 8 | 17,0 | 11,7 / 11,6 / 11,7 | 144,1 / 142,9 / 144,0 | zabójcze / zabójcze / zabójcze | —                                    |
| maszt / desant      | transmisja:4 przy 70% | m11Assault: gunner ×2, assaulter ×2, drone ×2 | 246 | 6 / 6 / 8 | 24,1 | 11,1 / 10,1 / 10,1 | 267,4 / 243,5 / 243,7 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9                     |
| zejscie / poscig    | strefa po transmisja  | m11Pursuit: assaulter ×2, drone ×1, gunner ×2 | 228 | 5 / 5 / 8 | 20,7 | 9,4 / 8,4 / 8,4    | 194,3 / 173,7 / 173,5 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,7 |

### m12-sluza — Śluza

| Sekcja / starcie     | Wyzwalacz | Fala i skład tur                               |  HP | Żywi      |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------- | --------- | ---------------------------------------------- | --: | --------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| filtry / inspekcja   | strefa    | m12Filtry: laserTurret ×1, drone ×2 → drone ×4 | 188 | 4 / 4 / 8 | 13,6 | 11,9 / 11,4 / 11,4 | 131,9 / 127,3 / 128,2 | zabójcze / zabójcze / zabójcze | presja spadek ×0,7                   |
| komora-a / straz     | strefa    | m12Pomost: gunner ×2, shieldDrone ×1           | 120 | 3 / 3 / 8 | 13,3 | 5,5 / 5,0 / 4,9    | 72,7 / 66,0 / 65,1    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,4, presja spadek ×0,5 |
| komora-b / pompy     | strefa    | m12Pompy: gunner ×2, assaulter ×1, drone ×3    | 204 | 6 / 6 / 8 | 23,8 | 10,6 / 9,9 / 9,8   | 253,2 / 235,6 / 234,8 | zabójcze / zabójcze / zabójcze | presja skok ×3,6                     |
| komora-b / wiezyczki | strefa    | m12Wieze: turret ×2, drone ×2                  | 176 | 4 / 4 / 8 | 12,8 | 7,4 / 6,8 / 6,9    | 94,5 / 86,6 / 87,9    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,7, presja spadek ×0,4 |

### m13-kamerton — Kamerton

| Sekcja / starcie               | Wyzwalacz                | Fala i skład tur                                  |   HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------------------ | ------------------------ | ------------------------------------------------- | ---: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| magazyn / Magazyn              | strefa                   | m13Magazyn: gunner ×2, shielder ×1, helixGuard ×2 |  324 | 5 / 6 / 10 | 21,6 | 9,3 / 8,5 / 9,0    | 201,6 / 183,3 / 194,4 | zabójcze / zabójcze / zabójcze | presja skok ×2,2                     |
| skrzydlo-wsch / Wsch1          | skrzydlo-wsch:0 przy 0%  | m13Wsch1: assaulter ×2, gunner ×1, helixGuard ×2  |  309 | 5 / 6 / 10 | 21,1 | 9,5 / 8,5 / 8,6    | 201,1 / 178,9 / 181,8 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0, presja spadek ×1,0 |
| skrzydlo-wsch / Wsch2          | skrzydlo-wsch:1 przy 56% | m13Wsch2: assaulter ×2, drone ×2, gunner ×1       |  201 | 5 / 6 / 10 | 19,2 | 9,1 / 8,2 / 8,3    | 174,9 / 156,7 / 158,1 | zabójcze / zabójcze / zabójcze | czas spadek ×1,0, presja spadek ×0,9 |
| skrzydlo-zach / Galeria        | strefa                   | m13Galeria: gunner ×2                             |   90 | 2 / 6 / 10 |  9,9 | 3,7 / 3,4 / 3,4    | 36,8 / 34,1 / 33,4    | — / — / —                      | czas spadek ×0,4, presja spadek ×0,2 |
| skrzydlo-zach / Zach1          | skrzydlo-zach:0 przy 0%  | m13Zach1: assaulter ×2, gunner ×2, helixMedic ×1  |  242 | 5 / 6 / 10 | 17,8 | 9,5 / 8,4 / 8,4    | 169,6 / 149,0 / 148,8 | zabójcze / zabójcze / zabójcze | czas skok ×2,5, presja skok ×4,5     |
| skrzydlo-zach / Zach2          | skrzydlo-zach:1 przy 56% | m13Zach2: assaulter ×2, drone ×1, helixGuard ×2   |  282 | 5 / 6 / 10 | 19,5 | 9,4 / 8,5 / 8,6    | 183,0 / 165,7 / 168,4 | zabójcze / zabójcze / zabójcze | —                                    |
| skrzydlo-pln / Obstawa         | strefa                   | m13Obstawa: executor ×1, shielder ×1              |  310 | 2 / 6 / 10 |  8,7 | 5,0 / 3,6 / 4,8    | 43,3 / 31,4 / 41,8    | — / — / —                      | czas spadek ×0,5, presja spadek ×0,2 |
| skrzydlo-pln / Wieze           | strefa                   | m13Wieze: turret ×1                               |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5       | — / — / —                      | czas spadek ×0,4, presja spadek ×0,1 |
| skrzydlo-pln / Wieza-wschodnia | strefa                   | m13Wieze: turret ×1                               |   70 | 1 / 6 / 10 |  3,0 | 1,9 / 1,5 / 1,5    | 5,7 / 4,5 / 4,5       | — / — / —                      | —                                    |
| skrzydlo-pln / Pln1            | skrzydlo-pln:0 przy 0%   | m13Pln1: assaulter ×2, gunner ×2                  |  210 | 4 / 6 / 10 | 17,3 | 7,8 / 6,9 / 6,9    | 134,9 / 118,9 / 118,8 | zabójcze / zabójcze / zabójcze | czas skok ×4,3, presja skok ×25,1    |
| skrzydlo-pln / Pln2            | skrzydlo-pln:1 przy 56%  | m13Pln2: assaulter ×2, drone ×2, gunner ×1        |  201 | 5 / 6 / 10 | 19,2 | 9,1 / 8,2 / 8,3    | 174,9 / 156,7 / 158,1 | zabójcze / zabójcze / zabójcze | —                                    |
| hala / Lind                    | strefa po skrzydlo-pln   | m13Lind: lind ×1                                  | 2600 | 1 / 6 / 10 |  1,1 | 21,9 / 68,4 / 31,2 | 24,5 / 76,6 / 34,9    | — / ciężkie / —                | czas skok ×4,8, presja spadek ×0,3   |

### m14-palacz — Palacz

| Sekcja / starcie        | Wyzwalacz              | Fala i skład tur                                                                             |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------- | ---------------------- | -------------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| uliczka / uliczka       | strefa                 | m14Uliczka: spider ×1, assaulter ×2 → gunner ×2, drone ×2                                    | 301 | 4 / 4 / 10 | 16,7 | 13,0 / 11,6 / 11,6 | 179,2 / 162,6 / 162,4 | zabójcze / zabójcze / zabójcze | czas spadek ×0,3, presja skok ×3,7   |
| przepompownia / przelot | punkt-a:0 przy 30%     | m14Przelot: drone ×1                                                                         |  18 | 1 / 8 / 10 |  3,4 | 1,6 / 1,5 / 1,5    | 5,4 / 5,2 / 5,2       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| nastawnia / obstawa     | strefa                 | m14Nastawnia: bastion ×1, gunner ×2 → shielder ×1, sniper ×1, gunner ×2                      | 375 | 4 / 4 / 10 | 15,5 | 13,0 / 11,4 / 11,8 | 186,7 / 163,9 / 169,8 | zabójcze / zabójcze / zabójcze | czas skok ×7,8, presja skok ×33,1    |
| wezel / zasadzka        | strefa po przekaznik-b | m14Zasadzka: assaulter ×2, shielder ×1, sniper ×1, drone ×1 → gunner ×3, hacker ×1, drone ×1 | 440 | 5 / 5 / 10 | 18,4 | 18,2 / 16,4 / 16,8 | 315,4 / 285,0 / 291,7 | zabójcze / zabójcze / zabójcze | —                                    |
| wezel / dowodca         | strefa po zasadzka     | m14Dowodca: orbisStrikeLead ×1, shielder ×2, hacker ×1                                       | 889 | 4 / 8 / 10 |  8,5 | 12,3 / 11,1 / 12,5 | 104,2 / 94,2 / 106,2  | zabójcze / ciężkie / zabójcze  | czas spadek ×0,7, presja spadek ×0,3 |
| odwrot / niedobitki     | strefa                 | m14Odwrot: assaulter ×2, gunner ×2                                                           | 210 | 4 / 4 / 10 | 17,3 | 7,8 / 6,9 / 6,9    | 134,9 / 118,9 / 118,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,6                     |

### m15-kamienna — Kamienna

| Sekcja / starcie    | Wyzwalacz           | Fala i skład tur                                                     |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------- | ------------------- | -------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| stacja / wylom      | strefa              | m15Wylom: assaulter ×1, gunner ×1, drone ×1 → assaulter ×1, drone ×1 | 201 | 3 / 3 / 12 | 12,1 | 8,8 / 7,6 / 7,6    | 88,2 / 76,4 / 76,4    | ciężkie / ciężkie / ciężkie    | presja spadek ×0,6                   |
| stacja / kladka     | strefa po antresola | m15Kladka: sniper ×1, hacker ×2, shielder ×1                         | 173 | 4 / 4 / 12 |  5,6 | 7,0 / 6,3 / 6,8    | 38,8 / 34,9 / 37,8    | — / — / —                      | czas spadek ×0,8, presja spadek ×0,5 |
| stacja / ekstrakcja | strefa po lacznosc  | m15Magazyn: executor ×1, shielder ×2, drone ×1                       | 418 | 4 / 4 / 12 | 15,0 | 8,8 / 7,2 / 8,4    | 131,4 / 107,7 / 126,9 | zabójcze / zabójcze / zabójcze | presja skok ×3,3                     |
| stacja / napor      | strefa po magazyn   | m15Zastawka: turret ×1, jammer ×1, shielder ×1 → gunner ×1           | 260 | 3 / 3 / 12 |  7,7 | 72,0 / 72,0 / 72,0 | 373,0 / 369,7 / 371,1 | zabójcze / zabójcze / zabójcze | czas skok ×8,9, presja skok ×3,0     |

### m16-sala-monitorow — Sala monitorów

| Sekcja / starcie                    | Wyzwalacz                                             | Fala i skład tur                                                      |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ----------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| hala / kameryHali                   | strefa                                                | m16KameryHali: drone ×3                                               |  54 | 3 / 6 / 14 | 10,2 | 5,0 / 4,9 / 5,0    | 51,1 / 50,4 / 50,7    | — / — / —                      | czas spadek ×0,1, presja spadek ×0,1 |
| hala / wartownikHali                | strefa                                                | m16WartownikHali: gunner ×1                                           |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,2 |
| korytarz / alarm-korytarz           | po alarmie (hala)                                     | m16Grodzie: hacker ×1, assaulter ×1, turret ×1                        | 154 | 3 / 6 / 14 |  6,8 | 5,4 / 4,5 / 4,5    | 36,9 / 31,0 / 31,0    | — / — / —                      | czas skok ×3,0, presja skok ×4,2     |
| korytarz / alarm-korytarz-przedpole | po alarmie (przedpole)                                | m16Grodzie: hacker ×1, assaulter ×1, turret ×1                        | 154 | 3 / 6 / 14 |  6,8 | 5,4 / 4,5 / 4,5    | 36,9 / 31,0 / 31,0    | — / — / —                      | —                                    |
| przedpole / kameraPrzedpola         | strefa                                                | m16KameraPrzedpola: drone ×1                                          |  18 | 1 / 6 / 14 |  3,4 | 1,6 / 1,5 / 1,5    | 5,4 / 5,2 / 5,2       | — / — / —                      | czas spadek ×0,3, presja spadek ×0,2 |
| przedpole / wartaPrzedpola          | strefa                                                | m16WartaPrzedpola: gunner ×1                                          |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | —                                    |
| przedpole / wartaPolnocna           | strefa                                                | m16WartaPolnocna: gunner ×1                                           |  45 | 1 / 6 / 14 |  5,0 | 1,8 / 1,5 / 1,5    | 8,7 / 7,5 / 7,5       | — / — / —                      | —                                    |
| sala / ochrona-sali-1               | pobieranie:0 przy 18% po alarmie (hala lub przedpole) | m16Ochrona1: caller ×1, gunner ×2 → assaulter ×2, gunner ×2, drone ×1 | 358 | 5 / 5 / 14 | 20,7 | 14,8 / 13,3 / 13,3 | 248,4 / 222,8 / 222,0 | zabójcze / zabójcze / zabójcze | czas skok ×8,7, presja skok ×29,2    |
| sala / ochrona-sali-2               | pobieranie:1 przy 64% po alarmie (hala lub przedpole) | m16Ochrona2: hacker ×1, assaulter ×2, gunner ×1 → gunner ×2, drone ×3 | 333 | 5 / 5 / 14 | 20,1 | 16,1 / 14,8 / 14,9 | 267,8 / 249,1 / 249,2 | zabójcze / zabójcze / zabójcze | —                                    |

### m17-przerwa-w-dostawie — Przerwa w dostawie

| Sekcja / starcie                 | Wyzwalacz | Fala i skład tur                                                                    |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| -------------------------------- | --------- | ----------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| huty-podejscie / huty-patrol     | strefa    | m17HutyPatrol: colossus ×1, gunner ×1, drone ×1 → assaulter ×2, gunner ×2, drone ×1 | 381 | 5 / 5 / 10 | 20,7 | 14,6 / 12,9 / 13,4 | 254,3 / 225,7 / 231,3 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,9 |
| huty / huty-obstawa              | strefa    | m17HutyObstawa: gunner ×3, assaulter ×1, spotter ×1 → assaulter ×2, drone ×2        | 389 | 5 / 5 / 10 | 18,6 | 16,7 / 15,0 / 15,0 | 278,2 / 250,3 / 248,9 | zabójcze / zabójcze / zabójcze | —                                    |
| huty / huty-elita                | strefa    | m17HutyElita: executor ×1                                                           | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8    | 17,6 / 12,1 / 16,0    | — / — / —                      | czas spadek ×0,2, presja spadek ×0,1 |
| bulwar-podejscie / bulwar-patrol | strefa    | m17BulwarPatrol: ram ×1, drone ×2 → shieldDrone ×1, gunner ×2, drone ×1             | 274 | 4 / 4 / 10 | 16,7 | 12,5 / 11,2 / 11,7 | 172,1 / 155,3 / 159,3 | zabójcze / zabójcze / zabójcze | czas skok ×4,4, presja skok ×10,7    |
| bulwar / bulwar-obstawa          | strefa    | m17BulwarObstawa: sniper ×2, drone ×3 → hacker ×2, gunner ×2, drone ×1              | 280 | 5 / 5 / 10 | 15,5 | 17,2 / 16,3 / 16,5 | 249,1 / 237,0 / 239,0 | zabójcze / zabójcze / zabójcze | —                                    |
| bulwar / bulwar-elita            | strefa    | m17BulwarElita: executor ×1                                                         | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8    | 17,6 / 12,1 / 16,0    | — / — / —                      | czas spadek ×0,2, presja spadek ×0,1 |
| tama-podejscie / tama-patrol     | strefa    | m17TamaPatrol: assaulter ×2, gunner ×2, drone ×1                                    | 228 | 5 / 5 / 10 | 20,7 | 9,4 / 8,4 / 8,4    | 194,3 / 173,7 / 173,5 | zabójcze / zabójcze / zabójcze | czas skok ×3,3, presja skok ×11,9    |
| tama / tama-obstawa              | strefa    | m17TamaObstawa: turret ×2, caller ×1, gunner ×2                                     | 270 | 5 / 5 / 10 | 15,9 | 9,5 / 8,5 / 8,5    | 151,9 / 135,1 / 135,3 | zabójcze / zabójcze / zabójcze | presja spadek ×0,8                   |
| tama / tama-elita                | strefa    | m17TamaElita: executor ×1                                                           | 220 | 1 / 8 / 10 |  5,7 | 3,1 / 2,1 / 2,8    | 17,6 / 12,1 / 16,0    | — / — / —                      | czas spadek ×0,3, presja spadek ×0,1 |

### m18-strojenie — Strojenie

| Sekcja / starcie | Wyzwalacz | Fala i skład tur                                                                         |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ---------------- | --------- | ---------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| targ / krag      | strefa    | m18Krag: assaulter ×3, gunner ×1                                                         | 225 | 4 / 8 / 10 |  2,3 | 8,0 / 6,9 / 7,0    | 18,7 / 16,1 / 16,3    | — / — / —                      | czas skok ×2,7                       |
| pasaze / pasaz   | strefa    | m18Pasaz: drone ×7 → drone ×3                                                            | 180 | 5 / 5 / 10 | 17,0 | 16,8 / 16,7 / 16,8 | 252,6 / 250,8 / 252,8 | zabójcze / zabójcze / zabójcze | czas skok ×2,3, presja skok ×14,8    |
| wezel / wezel    | strefa    | m18Wezel: drone ×4, shielder ×2, gunner ×2 → shielder ×2, gunner ×1, drone ×1, hacker ×1 | 609 | 5 / 5 / 10 | 14,3 | 23,5 / 21,7 / 22,8 | 253,9 / 236,6 / 247,6 | zabójcze / zabójcze / zabójcze | presja spadek ×1,0                   |
| plac / tymon     | strefa    | m18Tymon: executor ×1                                                                    | 220 | 1 / 8 / 10 |  0,8 | 3,1 / 2,1 / 2,8    | 2,6 / 1,8 / 2,3       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| plac / obstawa   | strefa    | m18Obstawa: gunner ×2, drone ×1                                                          | 108 | 3 / 8 / 10 |  4,9 | 5,3 / 5,0 / 4,9    | 25,7 / 24,0 / 23,7    | — / — / —                      | presja skok ×11,0                    |

### m19-pion — Pion

| Sekcja / starcie      | Wyzwalacz         | Fala i skład tur                                  |  HP | Żywi       |  DPS | Czas (s)        | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| --------------------- | ----------------- | ------------------------------------------------- | --: | ---------- | ---: | --------------- | --------------------- | ------------------------------ | ------------------------------------ |
| winda-1 / mijanka1p30 | winda w1 przy 30% | m19Mijanka1p30: assaulter ×3, drone ×2            | 216 | 5 / 5 / 12 | 17,9 | 9,5 / 8,6 / 8,7 | 170,8 / 153,5 / 155,9 | zabójcze / zabójcze / zabójcze | presja skok ×6,5                     |
| winda-1 / mijanka1p60 | winda w1 przy 60% | m19Mijanka1p60: gunner ×1, hacker ×1, drone ×3    | 123 | 5 / 5 / 12 | 15,3 | 8,3 / 8,0 / 8,0 | 127,4 / 121,8 / 122,3 | zabójcze / zabójcze / zabójcze | czas spadek ×0,9, presja spadek ×0,8 |
| pomost-bulwar / wieze | strefa po kod-2   | m19Wieze: sniper ×2, drone ×3                     | 124 | 5 / 5 / 12 | 15,5 | 8,6 / 8,2 / 8,3 | 132,8 / 126,2 / 128,9 | zabójcze / zabójcze / zabójcze | —                                    |
| winda-2 / mijanka2p35 | winda w2 przy 35% | m19Mijanka2p35: hacker ×2, drone ×1               |  66 | 3 / 8 / 12 |  3,6 | 4,9 / 4,7 / 4,8 | 17,7 / 17,2 / 17,3    | — / — / —                      | czas spadek ×0,6, presja spadek ×0,1 |
| winda-3 / mijanka3p50 | winda w3 przy 50% | m19Mijanka3p50: assaulter ×2, gunner ×1, drone ×2 | 201 | 5 / 8 / 12 | 19,2 | 9,1 / 8,2 / 8,3 | 174,9 / 156,7 / 158,1 | zabójcze / zabójcze / zabójcze | presja skok ×9,4                     |
| korona / straz        | strefa            | m19Straz: shielder ×1, gunner ×2                  | 180 | 3 / 8 / 12 | 12,9 | 5,6 / 5,0 / 5,4 | 72,4 / 63,8 / 69,3    | ciężkie / ciężkie / ciężkie    | czas spadek ×0,6, presja spadek ×0,4 |

### m20-cisza — Cisza

| Sekcja / starcie   | Wyzwalacz           | Fala i skład tur                                                                         |  HP | Żywi       |  DPS | Czas (s)           | Utrata HP (%)         | Flagi ścieżek                  | Zmiana                               |
| ------------------ | ------------------- | ---------------------------------------------------------------------------------------- | --: | ---------- | ---: | ------------------ | --------------------- | ------------------------------ | ------------------------------------ |
| pierscien / anteny | strefa              | m20Anteny: turret ×2, drone ×2 → monk ×1, drone ×2 → laserTurret ×1, drone ×2, gunner ×2 | 464 | 5 / 5 / 14 | 17,7 | 21,3 / 19,7 / 19,7 | 305,0 / 280,8 / 281,4 | zabójcze / zabójcze / zabójcze | czas skok ×3,8, presja skok ×4,2     |
| bufor / bufor      | strefa              | m20Bufor: sentinelMech ×1, assaulter ×1, shielder ×1 → assaulter ×2, gunner ×3           | 630 | 5 / 5 / 14 | 16,0 | 16,7 / 13,9 / 15,1 | 190,3 / 166,0 / 170,8 | zabójcze / zabójcze / zabójcze | czas spadek ×0,8, presja spadek ×0,6 |
| korytarz / galeria | strefa              | m20Galeria: sniper ×1                                                                    |  35 | 1 / 8 / 14 |  2,6 | 1,8 / 1,5 / 1,5    | 4,6 / 4,0 / 4,0       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |
| wezel / szyny      | strefa              | m20Szyny: turret ×4                                                                      | 280 | 4 / 8 / 14 | 12,0 | 8,4 / 7,6 / 7,8    | 101,0 / 90,9 / 93,8   | zabójcze / ciężkie / ciężkie   | czas skok ×5,0, presja skok ×22,8    |
| wezel / obstawa    | strefa              | m20Obstawa: assaulter ×2, gunner ×2, drone ×2                                            | 246 | 6 / 8 / 14 |  9,3 | 11,1 / 10,1 / 10,1 | 103,5 / 94,2 / 94,3   | zabójcze / ciężkie / ciężkie   | —                                    |
| wezel / port       | strefa po nosnik    | m20Port: hacker ×2, gunner ×1, drone ×1                                                  | 111 | 4 / 4 / 14 |  4,1 | 28,0 / 28,0 / 28,0 | 115,6 / 115,6 / 115,6 | zabójcze / zabójcze / zabójcze | czas skok ×2,7                       |
| wezel / desant     | transfer:0 przy 80% | m20Desant: assaulter ×2                                                                  | 120 | 2 / 3 / 14 |  1,1 | 4,1 / 4,0 / 3,5    | 4,4 / 4,3 / 3,8       | — / — / —                      | czas spadek ×0,1, presja spadek ×0,0 |

Bez walki — biuro.

## Eskorty

| Misja / cel                   |  HP | m/s | Trasa (m) | Jazda bez postojów (s) | Postoje | Celujących | Celowany DPS | Zapas HP | Flaga <25% |
| ----------------------------- | --: | --: | --------: | ---------------------: | ------: | ---------: | -----------: | -------: | ---------- |
| m04-ladunek-klasy-k / payload | 400 | 3,5 |     228,0 |                   65,1 |       6 |          6 |         20,6 |    58,3% | —          |

**m16-sala-monitorow / Bajt** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 159,5 m (35,4 s marszu). Kryjówki: 5.

Przy stanowisku Bajta (25 s) alarm sprowadza 2 fale. Gdy Bajt jest bliższy każdemu strzelającemu niż gracz, przejęcie całego modelowanego ostrzału daje 486,4 HP obrażeń i 0,0% zapasu. Bez alarmu te posiłki zadają 0. Podział ognia na trasie zależy od pozycji.

**m18-strojenie / Tymon** — 120 HP, marsz 4,5 m/s. Od startu do celu w linii prostej 32,1 m (7,1 s marszu). Kryjówki: 0.

Po uwolnieniu Tymona przeciwnicy nie wybierają go jako celu, a filtr obrażeń NPC zeruje trafienia. Celowany DPS 0, zapas 100%.

Celowany DPS to najwyższa wśród tur oczekiwana suma DPS sabotażystów. Model uśrednia tasowaną kolejkę spawnów i trzy ścieżki gracza. Na zauważenie zasadzki zakłada 1,5 s (jeden odcinek dojścia z modelu). Następnie na każdy cel przypada dojście i pojedynczy TTK. Ekspozycja kolejnego celu uwzględnia odstęp spawnów. Przy czystej linii ognia model zakłada trafienie dużego wagonu każdym atakiem. Osłony, prowokacja i przypadkowe trafienia zmieniają rzeczywisty wynik. HUD pokazuje bieżące i maksymalne HP wagonu.

m04-ladunek-klasy-k: oczekiwana utrata 166,6 HP z 400, zapas 58,3%.

## Krzywa misji

Każde starcie i każda ścieżka mają równą wagę w średniej misji.

| Misja                  | Starcia | Średni czas (s) | Średnia utrata HP (%) | Zmiana względem poprzedniej misji    |
| ---------------------- | ------: | --------------: | --------------------: | ------------------------------------ |
| m01-maszty             |      10 |             8,6 |                  88,4 | —                                    |
| m02-punkt-kontrolny    |       8 |             6,4 |                  97,1 | czas spadek ×0,7                     |
| m03-list-przewozowy    |       8 |             7,2 |                 106,8 | —                                    |
| m04-ladunek-klasy-k    |       4 |             7,2 |                 113,5 | —                                    |
| m05-adiutant           |       4 |             7,9 |                 117,5 | —                                    |
| m06-odlewnia           |       6 |             8,8 |                 121,5 | —                                    |
| m07-nocny-dyzur        |       9 |             5,5 |                  61,7 | czas spadek ×0,6, presja spadek ×0,5 |
| m08-kwarantanna        |       6 |             7,9 |                 129,9 | presja skok ×2,1                     |
| m09-brat               |       8 |             8,5 |                 125,3 | presja spadek ×1,0                   |
| m10-archiwum           |       6 |             7,5 |                 125,8 | czas spadek ×0,9                     |
| m11-nadajnik           |       9 |             7,7 |                 115,7 | presja spadek ×0,9                   |
| m12-sluza              |       4 |             8,4 |                 132,0 | —                                    |
| m13-kamerton           |      12 |             9,3 |                 107,3 | presja spadek ×0,8                   |
| m14-palacz             |       6 |            10,3 |                 145,0 | —                                    |
| m15-kamienna           |       4 |            23,7 |                 152,7 | czas skok ×2,3                       |
| m16-sala-monitorow     |       9 |             5,6 |                  70,2 | czas spadek ×0,2, presja spadek ×0,5 |
| m17-przerwa-w-dostawie |       9 |             9,3 |                 140,8 | presja skok ×2,0                     |
| m18-strojenie          |       5 |            10,9 |                 108,4 | presja spadek ×0,8                   |
| m19-pion               |       6 |             7,3 |                 110,4 | czas spadek ×0,7                     |
| m20-cisza              |       7 |            12,5 |                 111,6 | —                                    |

Misje — przebieg niemalejący: czas nie, presja nie.

Starcia — przebieg niemalejący: czas nie, presja nie.

## Bramka krzywej R28

**R28-M dla całej kampanii — TAK.** Baza w % HP = 90 + 4 × (numer misji − 1). Najgorsze starcie na dowolnej ścieżce może kosztować najwyżej 400% HP. Porównania poprzedzają zaokrąglenie.

| Misja |  Baza |   Przedział | Średnia | Maksimum (% HP)                    | Wyjątek                                                      | Spełnia |
| ----- | ----: | ----------: | ------: | ---------------------------------- | ------------------------------------------------------------ | ------- |
| M01   |  90,0 |  58,5–121,5 |    88,4 | 166,2 · oslona-trzeciego · Ostrze  | —                                                            | TAK     |
| M02   |  94,0 |  61,1–126,9 |    97,1 | 135,6 · rampa · Ostrze             | —                                                            | TAK     |
| M03   |  98,0 |  63,7–132,3 |   106,8 | 209,3 · poscig · Ostrze            | —                                                            | TAK     |
| M04   | 102,0 |  66,3–137,7 |   113,5 | 159,5 · wschodni · Ostrze          | —                                                            | TAK     |
| M05   | 106,0 |  68,9–143,1 |   117,5 | 203,4 · oslona-ladowiska · Ostrze  | —                                                            | TAK     |
| M06   | 110,0 |  71,5–198,0 |   121,5 | 252,8 · formowanie-tyl · Ostrze    | Finał                                                        | TAK     |
| M07   | 114,0 |  45,6–153,9 |    61,7 | 118,7 · alarm-serwerownia · Ostrze | Spokojniejsze otwarcie aktu II po walce z Brandtem.          | TAK     |
| M08   | 118,0 |  76,7–159,3 |   129,9 | 206,2 · oslona-c · Ostrze          | —                                                            | TAK     |
| M09   | 122,0 |  79,3–164,7 |   125,3 | 206,8 · poscig · Ostrze            | —                                                            | TAK     |
| M10   | 126,0 |  81,9–170,1 |   125,8 | 219,9 · blokada-szybu · Ostrze     | —                                                            | TAK     |
| M11   | 130,0 |  84,5–175,5 |   115,7 | 267,4 · desant · Ostrze            | —                                                            | TAK     |
| M12   | 134,0 |  87,1–180,9 |   132,0 | 253,2 · pompy · Ostrze             | —                                                            | TAK     |
| M13   | 138,0 |  89,7–248,4 |   107,3 | 201,6 · Magazyn · Ostrze           | Finał                                                        | TAK     |
| M14   | 142,0 |  92,3–191,7 |   145,0 | 315,4 · zasadzka · Ostrze          | —                                                            | TAK     |
| M15   | 146,0 |  94,9–197,1 |   152,7 | 373,0 · napor · Ostrze             | —                                                            | TAK     |
| M16   | 150,0 |  60,0–202,5 |    70,2 | 267,8 · ochrona-sali-2 · Ostrze    | Eskorta Bajta premiuje omijanie alarmów po obronie zastawki. | TAK     |
| M17   | 154,0 | 100,1–207,9 |   140,8 | 278,2 · huty-obstawa · Ostrze      | —                                                            | TAK     |
| M18   | 158,0 | 102,7–213,3 |   108,4 | 253,9 · wezel · Ostrze             | —                                                            | TAK     |
| M19   | 162,0 | 105,3–218,7 |   110,4 | 174,9 · mijanka3p50 · Ostrze       | —                                                            | TAK     |
| M20   | 166,0 | 107,9–298,8 |   111,6 | 305,0 · anteny · Ostrze            | Finał                                                        | TAK     |

Każda misja ma równą wagę. Wymagany mnożnik średniej poprzedniego aktu wynosi 1,05.

- Akt I — 107,5% HP (punkt odniesienia)
- Akt II — 114,0% HP, minimum 112,8% HP — TAK
- Akt III — 119,9% HP, minimum 119,7% HP — TAK

## Akt III (M15–M20)

Punkt odniesienia to średnia utrata HP na starcie, uśredniona po trzech ścieżkach. M14 (już akt III w katalogu) daje 145,0%, a średnia siedmiu misji aktu II (M07–M13, równa waga misji) wynosi 114,0%.

**M15 — schody i zastawka.** Schody wymagają 75 s obrony, lecz skończona fala wyczerpuje się po 8,8 / 7,6 / 7,6 s przy stracie 88,2 / 76,4 / 76,4% HP. Przy zastawce natarcie powtarza ostatnią turę do upływu 72 s. Kosztuje 373,0 / 369,7 / 371,1% HP (2,6× M14 i 3,3× średniej aktu II). To pierwszy kandydat do próby bez god. Powódź narasta przez 4 s po otwarciu zastawki.

**M18 — rytm Chóru.** Uczestnik taktu może zacząć atak tak, by trafić w okno. Model mnoży jego średni DPS przez 14,6%. Niezsynchronizowani zachowują pełny DPS. Przy identycznych składach średnia misji zmienia się z 171,8% bez bramki do 108,4% z bramką (0,7× M14 i 1,0× średniej aktu II). M17 osiąga 140,8% — M18 pozostaje poniżej M17. Pojedyncza zsynchronizowana salwa może nadal trafić kilkoma atakami naraz.

**M20 — transfer.** Przez 28 s Moc używa szybszego z ostrza i podstawowej broni swojego zestawu. Jedna grupa portu zajmuje jej 6,6 s wobec 6,3 s z mocami (oba czasy z dojściem). Hakerzy celują w port (100 HP). Ciągłe posiłki kosztują gracza 115,6 / 115,6 / 115,6% HP. Desant dołącza na ostatnie 5,6 s. Razem w oknie transferu, przy uprzednio zniszczonych wieżyczkach: 120,0 / 120,0 / 119,4% HP (0,8× M14 i 1,1× średniej aktu II). Przy pełnej obsadzie powtarzanej fali szybsza likwidacja zmienia liczbę wyczyszczonych grup, a średni DPS trwa do końca zegara.

**M20 — szyny, rdzeń i biuro.** W fazie 1 rdzeń osłania tarcza. 4 wieżyczki dają łącznie 12,0 DPS. Jeśli wszystkie przetrwają transfer i utrzymają linię ognia, przez 28 s dołożą do 336,0 HP obrażeń. W fazie 3 Chór milknie, moce wracają, a rdzeń ma 480 HP. Ocalałe wieżyczki gasną kolejno co 0,4 s (ostatnia po 1,6 s). Przy pełnym składzie to jeszcze do 12,0 HP. Faza 4, biuro — bez walki.

Przy bazowych obrażeniach zniszczenie odsłoniętego rdzenia wymaga 24 celnych trafień blasterem po 20 HP lub 8 bezpośrednich trafień Błyskawicą po 60 HP. Czas zależy również od chłodzenia broni i dostępnej energii.

## Propozycje strojenia

- `src/data/missions/m15-kamienna.json`, `countdown.limitS`: 72 → 58 s (−14 s). Cel: skrócenie najdłuższej ekspozycji. Powtórne obliczenie dla `napor` daje 371,3 → 301,8% HP, przed ewentualnym nakładaniem innych starć.
- `src/data/missions/m20-cisza.json`, `durationS celu transfer`: 28 → 22 s (−6 s). Cel: mniej czasu pod ostrzałem bez mocy. Powtórne obliczenie dla `port` daje 115,6 → 90,8% HP, przed ewentualnym nakładaniem innych starć.

## Ograniczenia

Czas starcia oznacza ekspozycję. Dla repeatUntil odejmujemy początkową przerwę od czasu ostrzału, rozliczamy pierwsze składy do ich modelowego TTK, a ostatni utrzymujemy do końca obrony. HP i skład w tabeli opisują jeden przebieg zapisanych tur. Pomijamy opóźnienia uzupełniania składu, ruch w wodzie, alternatywne wejścia i przerwy postępu obrony. Hakerów atakujących terminal lub port uwzględniamy w TTK, a ich ostrzał pomijamy w utracie HP gracza. Reset portu i opóźnienie transferu mogą wydłużyć ekspozycję.

Udział okna w okresie przybliża średni DPS. Gra sprawdza przewidywany moment trafienia po zapowiedzi. Model pomija serie trafień w jednym takcie, skrócenie walki przy ogłuszeniu Tymona oraz opcjonalne spowolnienie finałowego taktu M18 z 2,4 do 3 s (udział okna spada z 14,6% do 11,7%). Dla desantu M20 część grupy pozostałą po transferze szacujemy proporcją niewykorzystanego TTK. Wspólny ostrzał portu i desantu zakłada równoległą ekspozycję. Zajęcie gracza jedną grupą może wydłużyć życie drugiej. Czas niszczenia odsłoniętego rdzenia zależy od trafień, dystansu i wyposażenia. Nie przypisujemy neutralnemu rdzeniowi TTK wroga. Fale szyn liczymy przy aktywacji, a ich przeżycie do transferu przedstawiamy jako osobny wariant.

Dla pieszej eskorty odległość w linii prostej pomija trasę wokół przeszkód, kryjówki, oczekiwanie i sprint. Dla Bajta podajemy scenariusz alarmu przy stanowisku z celnością przyjętą dla gracza. Zapas dla całej trasy zależy od pozycji gracza i NPC. Średnie misji obejmują także opcjonalne alarmy i starcia, które można ominąć.

Model pomija oczekiwanie na spawny, osłony, tokeny ataku, utratę linii widzenia, podział ognia na sojuszników oraz zmniejszanie się liczby żywych. Zawyża ekspozycję, gdy gracz szybko eliminuje najgroźniejszy cel. Z kolei pominięcie nakładania się spotkań może zaniżyć presję. Celność gracza i warunki trafienia pochodzą z symulatora TTK. Wynik powyżej 100% oznacza wyczerpanie bazowego HP w tym scenariuszu, a nie zmierzone prawdopodobieństwo śmierci.

## Wynik generatora

`npm run balance:missions` — liczba misji: 20, starć: 140, eskort: 3. 103 starć przekracza 60% HP dla co najmniej jednej ścieżki.

## Porównanie aren nadajników z poprzednimi misjami

### m10-archiwum — Archiwum

Czas transmisji: 30,0 s.

- m10Transfer · transfer:0 przy 10% · 12,9 DPS · 72,4 / 63,8 / 69,3% HP
- m10Commander · transfer:1 przy 50% · 20,0 DPS · 170,7 / 141,2 / 153,8% HP

### m11-nadajnik — Nadajnik

Czas transmisji: 300,0 s.

- m11Scout · transmisja:0 przy 0% · 20,4 DPS · 206,9 / 205,5 / 207,2% HP
- m11HackWest · transmisja:1 przy 10% · 13,6 DPS · 92,1 / 91,2 / 91,9% HP
- m11Snipers · transmisja:2 przy 35% · 10,5 DPS · 76,1 / 69,7 / 74,2% HP
- m11HackPair · transmisja:3 przy 35% · 17,0 DPS · 144,1 / 142,9 / 144,0% HP
- m11Assault · transmisja:4 przy 70% · 24,1 DPS · 267,4 / 243,5 / 243,7% HP

## Misje z oknem procedur

### m12-sluza — Śluza

Limit okna: 600 s.

- m12Filtry · 13,6 DPS · 131,9 / 127,3 / 128,2% HP
- m12Pomost · 13,3 DPS · 72,7 / 66,0 / 65,1% HP
- m12Pompy · 23,8 DPS · 253,2 / 235,6 / 234,8% HP
- m12Wieze · 12,8 DPS · 94,5 / 86,6 / 87,9% HP

### m15-kamienna — Kamienna

Limit okna: 72 s.

- m15Wylom · 12,1 DPS · 88,2 / 76,4 / 76,4% HP
- m15Kladka · 5,6 DPS · 38,8 / 34,9 / 37,8% HP
- m15Magazyn · 15,0 DPS · 131,4 / 107,7 / 126,9% HP
- m15Zastawka · 7,7 DPS · 373,0 / 369,7 / 371,1% HP

### m17-przerwa-w-dostawie — Przerwa w dostawie

Limit okna: 390 s.

- m17HutyPatrol · 20,7 DPS · 254,3 / 225,7 / 231,3% HP
- m17HutyObstawa · 18,6 DPS · 278,2 / 250,3 / 248,9% HP
- m17HutyElita · 5,7 DPS · 17,6 / 12,1 / 16,0% HP
- m17BulwarPatrol · 16,7 DPS · 172,1 / 155,3 / 159,3% HP
- m17BulwarObstawa · 15,5 DPS · 249,1 / 237,0 / 239,0% HP
- m17BulwarElita · 5,7 DPS · 17,6 / 12,1 / 16,0% HP
- m17TamaPatrol · 20,7 DPS · 194,3 / 173,7 / 173,5% HP
- m17TamaObstawa · 15,9 DPS · 151,9 / 135,1 / 135,3% HP
- m17TamaElita · 5,7 DPS · 17,6 / 12,1 / 16,0% HP

### m13-kamerton — Kamerton

- Skrzydło Wschodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Zachodnie · podłączenie 2,5 s · stabilizacja 15,0 s
- Skrzydło Północne · podłączenie 2,5 s · stabilizacja 15,0 s

- m13Magazyn · strefa · 21,6 DPS · 201,6 / 183,3 / 194,4% HP
- m13Wsch1 · skrzydlo-wsch:0 przy 0% · 21,1 DPS · 201,1 / 178,9 / 181,8% HP
- m13Wsch2 · skrzydlo-wsch:1 przy 56% · 19,2 DPS · 174,9 / 156,7 / 158,1% HP
- m13Galeria · strefa · 9,9 DPS · 36,8 / 34,1 / 33,4% HP
- m13Zach1 · skrzydlo-zach:0 przy 0% · 17,8 DPS · 169,6 / 149,0 / 148,8% HP
- m13Zach2 · skrzydlo-zach:1 przy 56% · 19,5 DPS · 183,0 / 165,7 / 168,4% HP
- m13Obstawa · strefa · 8,7 DPS · 43,3 / 31,4 / 41,8% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Wieze · strefa · 3,0 DPS · 5,7 / 4,5 / 4,5% HP
- m13Pln1 · skrzydlo-pln:0 przy 0% · 17,3 DPS · 134,9 / 118,9 / 118,8% HP
- m13Pln2 · skrzydlo-pln:1 przy 56% · 19,2 DPS · 174,9 / 156,7 / 158,1% HP
- m13Lind · strefa po skrzydlo-pln · 1,1 DPS · 24,5 / 76,6 / 34,9% HP

### m14-palacz — Palacz

- Przejmij tablet · czyszczenie po 20,0 s
- m14Uliczka · strefa · 16,7 DPS · 179,2 / 162,6 / 162,4% HP
- m14Przelot · punkt-a:0 przy 30% · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m14Nastawnia · strefa · 15,5 DPS · 186,7 / 163,9 / 169,8% HP
- m14Zasadzka · strefa po przekaznik-b · 18,4 DPS · 315,4 / 285,0 / 291,7% HP
- m14Dowodca · strefa po zasadzka · 8,5 DPS · 104,2 / 94,2 / 106,2% HP
- m14Odwrot · strefa · 17,3 DPS · 134,9 / 118,9 / 118,8% HP

### m16-sala-monitorow — Sala monitorów

- m16KameryHali · strefa · 10,2 DPS · 51,1 / 50,4 / 50,7% HP
- m16WartownikHali · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Grodzie · po alarmie (hala) · 6,8 DPS · 36,9 / 31,0 / 31,0% HP
- m16Grodzie · po alarmie (przedpole) · 6,8 DPS · 36,9 / 31,0 / 31,0% HP
- m16KameraPrzedpola · strefa · 3,4 DPS · 5,4 / 5,2 / 5,2% HP
- m16WartaPrzedpola · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16WartaPolnocna · strefa · 5,0 DPS · 8,7 / 7,5 / 7,5% HP
- m16Ochrona1 · pobieranie:0 przy 18% po alarmie (hala lub przedpole) · 20,7 DPS · 248,4 / 222,8 / 222,0% HP
- m16Ochrona2 · pobieranie:1 przy 64% po alarmie (hala lub przedpole) · 20,1 DPS · 267,8 / 249,1 / 249,2% HP

### m18-strojenie — Strojenie

- m18Krag · strefa · 2,3 DPS · 18,7 / 16,1 / 16,3% HP
- m18Pasaz · strefa · 17,0 DPS · 252,6 / 250,8 / 252,8% HP
- m18Wezel · strefa · 14,3 DPS · 253,9 / 236,6 / 247,6% HP
- m18Tymon · strefa · 0,8 DPS · 2,6 / 1,8 / 2,3% HP
- m18Obstawa · strefa · 4,9 DPS · 25,7 / 24,0 / 23,7% HP

### m20-cisza — Cisza

- m20Anteny · strefa · 17,7 DPS · 305,0 / 280,8 / 281,4% HP
- m20Bufor · strefa · 16,0 DPS · 190,3 / 166,0 / 170,8% HP
- m20Galeria · strefa · 2,6 DPS · 4,6 / 4,0 / 4,0% HP
- m20Szyny · strefa · 12,0 DPS · 101,0 / 90,9 / 93,8% HP
- m20Obstawa · strefa · 9,3 DPS · 103,5 / 94,2 / 94,3% HP
- m20Port · strefa po nosnik · 4,1 DPS · 115,6 / 115,6 / 115,6% HP
- m20Desant · transfer:0 przy 80% · 1,1 DPS · 4,4 / 4,3 / 3,8% HP

### m19-pion — Pion

- w1 · 40,0 m · 60,0 s
- w2 · 40,0 m · 55,0 s
- w3 · 50,0 m · 70,0 s
