# Rezonans — spelle i energia

Właściciel: Moce. Kod: `src/combat/powers/`, dane: `src/data/powers/*.json`, sceny: `?scene=push-test` (dwa sloty, ściana, `StatusSystem`, łuki błyskawicy) i `?scene=melee-test` (Pchnięcie z F1).

## Rejestr i wspólna baza

- `powerSchema.ts`: `powerSchema` to unia zod po `kind` (17 mocy, 16 rodzajów: `push` i `shockwave` dzielą `cone`). `registry.ts` eksportuje schemat i typ `PowerDefinition`; ładuje wszystkie `src/data/powers/*.json` przez `import.meta.glob` i waliduje je przy starcie. Nieznany `kind`, błędne parametry i powtórzone `id` kończą się błędem.
- `registerPowerKind(kind, factory)` rejestruje mechanizm raz; ponowna rejestracja tego samego rodzaju kończy się błędem. `createPower(id, deps)` tworzy osobny stan mocy przez fabrykę, a nieznane `id` zgłasza błędem. Nowy wariant istniejącego rodzaju wymaga wyłącznie nowego JSON-a. Nowy rodzaj wymaga gałęzi unii i jednej fabryki.
- `Power` udostępnia `def`, `cooldownRemaining`, `active`, `step(dt, input)` i `reset()`. `PowerInput` niesie `pressed`, `held`, `released` konkretnej akcji. `PowerDeps` zawiera `owner`, `bus`, `tuning`, `damage`, wspólną energię, `aim()` (`{ origin, dir }`), `targets()`, `castWall(origin, dir, maxDistance): number | null` (odległość do ściany albo `null`) oraz opcjonalne: `projectiles` (wymagane przez Barierę), `grab` (`GrabPhysics`, wymagane przez Chwyt) i `statuses` (zapytanie o `jammed`). Skupienie komunikuje skalę czasu zdarzeniem `focus`; scena przekazuje mocą `ctx.feel.playerDt(dt)`.
- `PowerBase` jako jedyna obsługuje koszt przez `PlayerEnergy.spend`, odnowienie `cooldownS`, odmowę `power_denied` i zdarzenie `power_used` przy udanym użyciu. Kolejność `use()`: (1) status `jammed` na właścicielu (`deps.statuses.has(owner, 'jammed')`) → `power_denied { reason: 'jammed' }`; (2) trwające odnowienie → `reason: 'cooldown'`; (3) hak `protected canActivate(): boolean` (domyślnie `true`; moce mogą w nim same emitować odmowę, np. Chwyt, albo odmówić po cichu, np. Błyskawica); (4) koszt, brak energii → `reason: 'no_energy'`; (5) jeśli `cooldownOnActivation` (domyślnie tak), start odnowienia i `power_cooldown { power, user, cooldownS }`; (6) `power_used { power, user }` i `activate()`. Nieudana próba nie zużywa energii. Samo trzymanie nie ponawia użycia. Kolejność `step(dt, input)` (przy `dt > 0`): odjęcie `dt` od odnowienia → `stepEffect(dt)` → wykonanie zakolejkowanego wciśnięcia. `Power.step` przyjmuje opcjonalny trzeci argument `worldDt` (czas świata, `PowerSlots` przekazuje go dalej); używa go tylko Chwyt (loty).
- `SpellPower` (`spellBase.ts`) dodaje do bazy to, czego potrzebują spelle: `hostiles()` (żywi wrogowie bez cywili), `inCone`, `blocked` (ściana), `strike`, `burst` (wybuch z osłoną ścian i spadkiem do `burstEdgeScale` na brzegu), `emitEffect`, `summonShare` i `ownerDead`. Podklasa pisze `activate`, `stepEffect(dtGracza)`, `stepWorld(dtŚwiata)` i `resetEffect`.
- Wciśnięcie przy `dt = 0` trafia do kolejki, wykonywanej raz w pierwszym kroku z `dt > 0`. Hitstop zatrzymuje odnowienie i efekt (także lot do ściany). `reset()` usuwa kolejkę, odnowienie i stan efektu; nie uzupełnia energii.
- `ConePower` zawiera wyłącznie efekt stożka i uderzeń w ścianę. Pchnięcie i Fala korzystają z tej samej klasy, `active = false` (efekt natychmiastowy). `ResonancePush` zachowuje konstruktor, `step(dt, InputSnapshot)`, `use(): number | null` i `reset()` z F1. Jego `loadPush` nadal ogranicza kąt do 180° dla zgodności; ogólny rejestr przyjmuje do 360°.

## Spelle i poziomy

| Spell                                  | Energia / odnowienie | Poziom 1                                                                    | Poziom 2                                                                                                              | Poziom 3                                                                                                                           | Cena NOX (poziom gracza): zakup / 2 / 3 |
| -------------------------------------- | -------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `push` (Rezonans)                      | 10 / 0,6 s           | Stożkowa fala, która rani wrogów i ciska nimi o ściany.                     | Zasięg rośnie do 8,5 m. Za falą biegnie druga, o połowę słabsza.                                                      | Stożek poszerza się do 95°, a odrzut o 6. Druga fala uderza z siłą 75%, a trafieni są odsłonięci przez 4 s.                        | 0 (1) / 80 (1) / 220 (4)                |
| `grab` (Chwyt i rzut)                  | 20 / 1,5 s           | Unosisz wroga lub przedmiot i ciskasz nim w innych.                         | Rzut jest szybszy, a w miejscu zderzenia fala o promieniu 3 m zadaje 25 obrażeń.                                      | Chwyta cele do 160 kg i trzyma je za połowę energii. Fala zderzenia sięga 4 m, zadaje 45 obrażeń i ogłusza na 1,2 s.               | 80 (1) / 80 (2) / 220 (5)               |
| `shockwave` (Fala uderzeniowa)         | 40 / 1,5 s           | Pierścień wokół Ciebie odrzuca wszystkich, którzy podeszli za blisko.       | Promień 5,5 m i 20 obrażeń. Po chwili przechodzi drugi pierścień o sile 60%.                                          | Promień 7 m i 30 obrażeń. Fala wybija wrogów w powietrze i ogłusza na 1 s, a drugi pierścień dobija tych, którzy wstają.           | 100 (2) / 120 (4) / 280 (7)             |
| `stun` (Ogłuszenie)                    | 30 / 8 s             | Impuls w stożku wyłącza wrogów na kilka sekund.                             | Zasięg 11 m i 2,8 s ogłuszenia. Trafieni są odsłonięci: przez 5 s dostają 15% więcej obrażeń.                         | Zasięg 13 m i 3,2 s ogłuszenia. Na końcu każdy trafiony wyładowuje się na sąsiadów: 18 obrażeń i 1 s ogłuszenia w promieniu 3,5 m. | 120 (2) / 120 (4) / 280 (7)             |
| `chain` (Błyskawica)                   | 10 / 0,4 s           | Wyładowanie, które przeskakuje z celu na cel i przeciąża wrogów.            | Piorun rozwidla się w pierwszym celu: druga gałąź szuka własnych ofiar. Przeskok sięga 6 m.                           | Dwie dodatkowe gałęzie, a ostatni cel wybucha w promieniu 3 m za 35 obrażeń.                                                       | 140 (3) / 140 (5) / 320 (8)             |
| `fireball` (Kula ognia)                | 25 / 3 s             | Ciężka kula ognia wybucha i podpala wszystko dookoła.                       | Promień 3,8 m. Wybuch zostawia płonącą plamę, która przez 4 s zadaje 14 obrażeń na sekundę.                           | Promień 4,4 m i 60 obrażeń. Z wybuchu wylatuje 5 żarzących się odłamków, z których każdy wybucha za 25.                            | 160 (3) / 160 (5) / 360 (8)             |
| `spectralDaggers` (Widmowe sztylety)   | 18 / 2 s             | Wachlarz widmowych ostrzy, po których wrogowie krwawią.                     | 7 sztyletów, które przebijają jednego wroga i lecą dalej.                                                             | 9 sztyletów. Po chwili wracają do dłoni i tną po raz drugi wszystko na drodze.                                                     | 180 (4) / 160 (6) / 360 (9)             |
| `barrier` (Bariera)                    | 30 / 11 s            | Kopuła wokół Ciebie zatrzymuje wrogie pociski, a Ty możesz z niej strzelać. | Trwa 4,5 s i odbija pociski prosto w strzelców.                                                                       | Trwa 5 s, a na końcu wybucha w promieniu 6 m za 40 obrażeń, plus 6 za każdy zatrzymany pocisk (do +60).                            | 180 (4) / 180 (6) / 400 (9)             |
| `phaseStep` (Skok fazowy)              | 20 / 4 s             | Znikasz i pojawiasz się kilka metrów dalej razem z falą uderzeniową.        | Przenosi o 9 m. W miejscu startu zostaje odbicie, które po 0,7 s wybucha za 40 obrażeń.                               | Fala wyjścia ogłusza na 0,8 s, a w ciągu 2,5 s możesz skoczyć drugi raz za darmo.                                                  | 200 (5) / 180 (7) / 400 (10)            |
| `heal` (Leczenie)                      | 50 / 24 s            | Zamyka rany od razu i jeszcze przez chwilę. Odnawia się tylko w walce.      | 25 zdrowia od razu i 20 w ciągu 5 s. Zdejmuje negatywne efekty, a sojusznicy w promieniu 7 m dostają połowę leczenia. | 32 zdrowia od razu i 28 w ciągu 5 s. Każde uderzenie serca odpycha wrogów w promieniu 4 m i zadaje im 12 obrażeń.                  | 240 (6) / 220 (8) / 480 (11)            |
| `spectralArmor` (Widmowy pancerz)      | 30 / 14 s            | Przez kilka sekund widmowe płyty przyjmują ciosy za Ciebie.                 | Trwa 6 s i pochłania 60%. Kto uderzy Cię wręcz, sam dostaje 25 obrażeń.                                               | Trwa 7 s i pochłania 65%. Śmiertelny cios zostawia 1 zdrowia, a pancerz pęka falą za 60 obrażeń.                                   | 240 (6) / 200 (8) / 440 (11)            |
| `focus` (Skupienie)                    | 20 / 4 s             | Świat zwalnia, a Ty poruszasz się normalnie.                                | Świat zwalnia do 24%. Każde zabójstwo przedłuża Skupienie o 0,6 s.                                                    | Trwa 4 s. Gdy czas wraca do normy, fala o promieniu 6 m zadaje 40 obrażeń i ogłusza na 1 s.                                        | 300 (7) / 220 (9) / 480 (12)            |
| `soulBind` (Więź)                      | 30 / 12 s            | Łączy kilku wrogów: rana jednego boli pozostałych.                          | Wiąże do 5 wrogów na 7 s z udziałem 50% i spowalnia ich na 3 s.                                                       | Wiąże do 6 wrogów na 8 s z udziałem 60%. Śmierć powiązanego zadaje pozostałym 45 obrażeń.                                          | 320 (8) / 240 (10) / 520 (13)           |
| `spectralWolf` (Wilk z innego wymiaru) | 50 / 24 s            | Niezniszczalny wilk przez kilka sekund poluje na Twoich wrogów.             | Ze szczeliny wychodzą dwa wilki, a ich kły wywołują krwawienie na 4 s.                                                | Dwa wilki przez 11 s. Doskakują z 10 m, a lądowanie wzbudza falę za 18 obrażeń w promieniu 2,5 m.                                  | 420 (10) / 300 (12) / 650 (15)          |
| `gravityWell` (Studnia grawitacyjna)   | 45 / 13 s            | Ściąga wrogów w jeden punkt i miażdży ich.                                  | Promień 6 m. Na końcu studnia zapada się i wybucha za 55 obrażeń.                                                     | Promień 7 m przez 3,4 s. Pochłania wrogie pociski, a każdy wzmacnia zapaść (80 obrażeń) o 8.                                       | 460 (11) / 320 (13) / 700 (16)          |
| `timeRewind` (Prąd czasowy)            | 40 / 16 s            | Cofasz się po własnym śladzie i odzyskujesz zdrowie utracone po drodze.     | Cofa o 4 s i oddaje do 60 zdrowia. W miejscu odejścia zostaje echo, które wybucha za 60 obrażeń.                      | Cofa o 5 s i oddaje całe utracone zdrowie. Ślad tnie każdego wroga na drodze za 50 obrażeń, a fala powrotu ogłusza na 1 s.         | 520 (12) / 350 (14) / 750 (17)          |
| `quantumAllies` (Kwantowi pomocnicy)   | 55 / 20 s            | Rezonanci z innych światów szarżują na trafionych wrogów.                   | Wzywa 4 rezonantów, a na końcu każdy rozpada się w fali za 30 obrażeń.                                                | Wzywa 5 rezonantów na 4 s. Szarżują częściej, zadają 40 obrażeń, a fala na końcu 45 i ogłusza na 0,8 s.                            | 560 (13) / 380 (15) / 800 (18)          |

- Dane: `src/data/powers/<id>.json`. `levels` ma dokładnie trzy wpisy `{ description, patches }`. Poziom 1 jest pusty, a łatki poziomów 2 i 3 liczą się zawsze od poziomu 1 (format: `patches.md`). `summary` to jedno zdanie do list, `icon` to `powers/<id>`.
- Kolejność: definicja → poziom (`powerAtLevel(id, level)`) → reszta łatek. Perki talentów działają przy rzuceniu, nie zmieniają definicji (niżej). Poziomy są zamrażane na starcie runu i misji (`RunState.powerLevels`, rekord misji), więc zakup w kryjówce nie zmienia trwającego runu.
- Zakup i ulepszanie: `meta.md`, sekcja „Spelle mentora”. Siła spelli według poziomu: `npm run balance:spells` → `docs/balance-spelle.md`.
- Ikona: plik `public/assets/ui/<icon>.webp`. Vite sprawdza przy starcie, które pliki istnieją (`__POWER_ICONS__`). Bez pliku `createPowerIcon` rysuje symbol zastępczy z `src/ui/powerIcon.ts`; po dodaniu obrazka wystarczy ponowne uruchomienie lub build.

### Zasady wspólne

- Spelle nie ranią cywili (`neutral`). Wyjątkiem są pociski rzucone wprost w cywila: Kula ognia i Sztylety, tak jak strzał z broni. Sam wybuch Kuli cywila omija.
- Ściana chroni przed każdym wybuchem i stożkiem spella, także przed wybuchem Kuli ognia (`explode.wallsShield`).
- Boss: Ogłuszenie skrócone do `bossStunS`, udział w Więzi i ciąg Studni × `bossShareScale` (0,4), obrażenia przywołańców × `summonBossScale` (0,5).
- Śmierć gracza kończy efekt. `reset()` i koniec pokoju zdejmują osłony, przechwytywanie pocisków, subskrypcje i przywołańców.
- Efekty na graczu biegną w czasie gracza, a studnia, wilk, pomocnicy, ładunki i odbicia w czasie świata, więc Skupienie je spowalnia.
- Odmowy bez kosztu: `out_of_range` (brak celu), `full_health` (Leczenie), `no_space` (Skok, Prąd czasowy).

### Perki talentów przy rzuceniu

`PowerDeps.perks` (`SpellPerks`) dostaje pytanie o warunki rzucenia: `terms(power)` zwraca koszt energii, siłę `strength` i `commit()`, które wykonuje się dopiero przy udanym użyciu. Koszt zdrowiem, darmowe spelle, Kataklizm i powtórkę Nadmiaru liczy `ResonancePerks`, moce ich nie znają.

`strength` mnoży to, co spell robi: obrażenia i odrzut, a przy spellach bez obrażeń czas osłony lub Skupienia i ilość leczenia. `repeat(strength)` powtarza spell bez kosztu, odnowienia i zdarzenia `power_used`; Bariera i Skupienie wydłużają wtedy trwający efekt.

### Wybrane mechaniki

- **Leczenie** nie jest darmową regeneracją: kosztuje 50 energii, a odnowienie biegnie tylko przez `combatWindowS` od ostatnich obrażeń zadanych wrogowi lub otrzymanych od wroga. Po oczyszczeniu pokoju licznik stoi (`power_cooldown_paused`, na HUD znak pauzy).
- **Prąd czasowy** zapisuje własny ślad co 0,1 s i cofa gracza po nim. Każdy odcinek jest sprawdzany na dzisiejszej geometrii, więc trasa kończy się przed zamkniętymi drzwiami. Teleport dalszy niż `rewindBreakM` (winda, nowy etap) urywa ślad. Wraca tylko gracz: pokój, wrogowie, cele i misja zostają. Oddaje różnicę do najwyższego zdrowia na trasie, najwyżej `maxRestore`.
- **Skok fazowy** sprawdza kapsułę co 0,2 m, przeskakuje przeszkody do 1,2 m i wymaga podłogi najwyżej 6 m niżej.
- **Bariera** to kopuła z każdej strony. Gasi pociski i zatrzymuje laser, ale przepuszcza ciosy wręcz, ciężkie ataki obszarowe i zagrożenia pokoju. Pola `arcDeg` i `costPerReflect` pozwalają nadal opisać łuk z płatnym odbiciem.
- **Zagęszczenie na ekranie:** powłoki spelli i wybuchy perków dzielą wspólny budżet krycia (`src/render/spells/fxDensity.ts`, `tuning.vfx.spellScreenBudget`). Gdy razem zajmują za dużo kadru, wszystkie bledną proporcjonalnie; powłoka, w której stoi gracz, spada do `spellInsideOpacity`. Fragmenty przy samym oku gasi shader, nakładające się plamy ognia rysują się jak jeden pożar, a odłamki lecące w kamerę maleją (`debrisMaxAngle`). Zasięg i obrażenia się nie zmieniają. Podgląd: `?scene=perk-test&perk=all&spells=fireball,spectralWolf,chain&level=3`.
- **Wilk i pomocnicy** nie mają hurtboxów ani kolizji z graczem. Chodzą po siatce nawigacji pokoju, a po utknięciu wchodzą w nową szczelinę obok celu.
- **Więź** przenosi faktycznie zadane obrażenia z tagiem `#soulbind`, który nie przenosi się dalej.
- **Studnia i Kula ognia** kładą się na podłodze pod punktem trafienia.

## Trzy sloty

`PowerSlots` przyjmuje do trzech mocy lub `null`: slot 0 to `power` (F), slot 1 `power2` (E), slot 2 `power3` (C, na padzie wciśnięcie prawej gałki). Każdy krok przekazuje osobne `pressed/held/released`, również w hitstopie. Pusty slot nic nie robi, `get` poza zakresem zwraca `null`. Moce dzielą energię gracza, ale mają osobne odnowienia. `reset()` resetuje wszystkie.

Dwa sloty ma każdy. Trzeci odblokowuje perk `thirdPower` (`MetaManager.powerSlots`).

## Energia (`PlayerEnergy`)

- `ResourcePool` zasilany `Stats`: max = `maxEnergy` (100), regeneracja = `energyRegen` (25/s), startuje po `tuning.powers.energyRegenDelayS` (2 s) od ostatniego **zużycia**.
- Ładowanie z akcji (nie wstrzymuje regeneracji): zabójstwo wręcz (`enemy_killed` z `killer` = gracz i tagiem `#melee`) +`meleeKillEnergy` (15), udane parowanie (`parry_success`) +`parryEnergy` (10).
- Ostrze (blok) zużywa energię przez `PlayerEnergy.pool` — jedna pula dla mocy i bloku.
- `energy_changed { id, current, max }` przy każdej zmianie z akcji, a w trakcie regeneracji co najwyżej co `energyEventIntervalS` (0,1 s) — dla HUD (#15). Zdarzenie jest też emitowane przy tworzeniu puli oraz przy dojściu do maksimum (pomija wtedy limit 0,1 s). `parry_success` ładuje energię tylko, gdy `defender` to gracz. `spend(n)` zwraca `false` bez zmian, gdy `n` > bieżąca energia; `add` i `set` nie wstrzymują regeneracji. Krok regeneracji dostaje czas gracza (`dt` ze sceny).

## Pchnięcie Rezonansu (`ResonancePush`, klawisz F)

| Parametr (dane)                   | Start        | Znaczenie                                                       |
| --------------------------------- | ------------ | --------------------------------------------------------------- |
| `cost`                            | 10           | energia za użycie                                               |
| `cooldownS`                       | 0,6          | odnowienie                                                      |
| `coneAngleDeg`, `range`           | 70°, 7 m     | stożek przed oczami (kąt pełny)                                 |
| `damage`, `knockback`             | 35, 14       | obrażenia i impuls w `damage_dealt`                             |
| `wallSlamDamage`, `wallSlamRange` | 30, 3,5 m    | uderzenie w ścianę dla prostych manekinów                       |
| `knockbackLift`, `shakeDurationS` | 0,15; 0,25 s | minimalna składowa Y kierunku przed normalizacją; czas wstrząsu |

- Odmowa: brak energii → `power_denied { reason: 'no_energy' }`, trwające odnowienie → `reason: 'cooldown'`. Udane użycie → `power_used`, wstrząs kamery (`camera_shake { intensity: pushShake (0,35), durationS: shakeDurationS, dir: null }`, **zawsze**, także bez trafień), a przy co najmniej jednym trafieniu hitstop `pushHitstopMs` (40 ms).
- Cele w stożku (odległość 3D od oka ≤ `range`; filtr kąta: `dot(kierunek do celu, kierunek celowania) ≥ cos(coneAngleDeg/2)`, pomijany przy 360°) dostają obrażenia z tagami definicji (`#power`) i odrzut (`damage_dealt.knockback`; kierunek = od gracza do celu z `y = max(knockbackLift, y)` przed normalizacją). Cel, którego drużyna lub nietykalność odrzuca obrażenia (`canDamage = false` przy `dealt <= 0`), nie liczy się jako trafienie i nie dostaje uderzenia w ścianę. Ruch po odrzucie realizuje odbiorca (wróg, manekin) — ten sam kanał co ostatni cios combo.
- **Uderzenie w ścianę** dla prawdziwego wroga rozlicza kontakt Rapiera na podstawie prędkości odrzutu. Proste manekiny w `push-test` używają promienia i czasu `dystans / knockback`.
- **Rekwizyty:** po udanym użyciu `resonance_push` przekazuje ten sam stożek i impuls. Dynamiczna mała skrzynia dostaje impuls, a wywracalna dekoracja dostaje także moment obrotowy. Przy sprawdzaniu zasięgu liczy się środek obiektu. Skrzynie zachowują HP, duża skrzynia pozostaje nieruchoma. Kontrola w `?scene=room-test&room=combatWarehouse&debug=1`. Wyceluj w małe skrzynie przed punktem startu i naciśnij F. Duże skrzynie stoją obok, a pachołki są w narożnikach magazynu.
- Drużyny filtruje `DamageSystem` (pchnięcie nie rani sojuszników).

Wartości po F2-18 (opcja B): `damage` 35, `cost` 10; `cooldownS` bez zmian (0,6 s). Ograniczenia: `cost` ≥ 10, `cooldownS` ≥ 0,35, żeby Pchnięcie pozostało kontrolą, a nie karabinem.

## Fala uderzeniowa (`shockwave.json`, klawisz E w push-test)

To wyłącznie dane `kind: "cone"`: pełny kąt `coneAngleDeg = 360` pomija filtr kierunku, więc obejmuje także cele dokładnie za plecami. Zasięg nadal liczony jest w 3D od oczu, odrzut biegnie od gracza do danego celu.

| Parametr                          | Wartość startowa                 |
| --------------------------------- | -------------------------------- |
| `cost`, `cooldownS`               | 40 energii, 1,5 s                |
| `coneAngleDeg`, `range`           | 360°, 4 m                        |
| `damage`, `knockback`             | 10, 9                            |
| `wallSlamDamage`, `wallSlamRange` | 20, 2,5 m dla prostych manekinów |
| `knockbackLift`, `shakeDurationS` | 0,15; 0,25 s                     |

Krótszy zasięg i słabszy odrzut w zamian za kontrolę otoczenia; wyższy koszt i dłuższe odnowienie ograniczają częste czyszczenie przestrzeni. Tagi i feedback jak w Pchnięciu. To balans startowy do F2-18.

## Błyskawica (`chain.json`, `kind: 'chain'`, F2-07)

| Parametr (dane)                        | Wartość startowa           | Znaczenie                                                         |
| -------------------------------------- | -------------------------- | ----------------------------------------------------------------- |
| `cost`, `cooldownS`                    | 10 energii, 0,4 s          | koszt użycia i odnowienie                                         |
| `rangeM`, `coneDeg`                    | 14 m, 20°                  | zasięg i pełny kąt stożka wyboru pierwszego celu                  |
| `jumps`, `jumpRangeM`                  | 3, 5 m                     | maksymalna liczba przeskoków i zasięg pojedynczego przeskoku      |
| `damage`, `falloff`                    | 60, 0,25                   | obrażenia bazowe i spadek: n-ty cel dostaje `damage × 0,75^(n−1)` |
| `statuses`                             | `overload` (4 s, 1 stos)   | nakładane przez `DamageSystem.deal` → `StatusSystem`              |
| `tags`                                 | `#power`, `#elektrycznosc` | tagi obrażeń każdego ogniwa                                       |
| `vfx: { arcLifeS, jitterM, segments }` | 0,32 s, 0,12 m, 6          | czas życia łuku, amplituda zygzaka i liczba odcinków na ogniwo    |

- **Pierwszy cel:** spośród żywych celów w `rangeM` i w stożku `coneDeg` wokół osi celowania (`deps.aim().dir`), niezasłoniętych ścianą (`castWall`), wybierany jest cel o najmniejszym kącie do osi celowania (w razie remisu — bliższy).
- **Brak celu w stożku:** `ChainPower.canActivate()` zwraca `false`, więc moc nie strzela — nie pobiera energii, nie ustawia odnowienia i nie emituje `power_used` ani `power_denied`.
- **Łańcuch przeskoków:** z ostatniego trafionego celu łuk skacze do najbliższego jeszcze nietrafionego celu w `jumpRangeM` (maksymalnie `jumps` razy). Każdy cel może zostać trafiony najwyżej raz w jednym użyciu. Ściana między punktami (`deps.castWall(from, dir, dystans)` przed celem) blokuje trafienie i przeskok.
- Brak `hitstop` i `camera_shake` przy użyciu Błyskawicy. `activate()` zwraca liczbę trafionych celów. Cel musi być żywy i możliwy do zranienia przez właściciela (`canDamage` z tagami mocy). Przeskok liczy odległość od pozycji (środka) ostatniego trafionego celu do kandydata (3D, bez filtra kąta), wybiera najbliższego; ściana na odcinku blokuje kandydata. Łuk (`points`) zaczyna się w `aim().origin`, potem środki trafionych celów.
- **Obrażenia i statusy:** każde trafienie idzie przez `DamageSystem.deal` ze źródłem `owner`, tagami `#power`, `#elektrycznosc` i `statuses` (`overload`), dzięki czemu `StatusSystem` nakłada przeciążenie (przy 3 stosach cel zostaje ogłuszony i wyzwala wyładowanie obszarowe).
- **Wizualizacja (`LightningRenderer`):** `ChainPower` przechowuje aktywne łuki w `arcs` (`{ points, ageS }`), postarzane w `step(dt)` i usuwane po `vfx.arcLifeS` (oraz przy `reset()`). `src/render/lightningRenderer.ts` (konstruktor `new LightningRenderer(tuning)`, `render(input, kamera?)`) rysuje każdy łuk jako wstęgę zwróconą do kamery z dwóch siatek: szerokiej poświaty w kolorze materiału `power` (`userData.bloom`, więc świeci w selektywnym bloomie) i jasnego rdzenia (`lightningCoreColor`). Zygzak ma `segments` odcinków na ogniwo z odchyleniem `±jitterM`. Uderzenie rośnie od dłoni wzdłuż łańcucha przez ułamek `lightningStrikeFrac` czasu życia, potem łuk zanika (przezroczystość i szerokość). Z wierzchołków losowane są odnogi (szansa `lightningBranchChance`), a przy każdym trafionym celu i przy starcie pojawia się błysk. Kształt jest losowany tylko przy zmianie kubełka `floor(ageS × lightningFlickerHz)`, więc w hitstopie (dt = 0) łuk zamarza, a poza nim migocze. Z kamerą punkt startu to punkt dłoni (`lightningHandSideM`, `lightningHandDownM`, `lightningHandForwardM` względem kamery), a wstęga i błyski cienieją bliżej niż `lightningNearTaperM` od kamery (do `lightningNearMinScale`). Wszystkie parametry `tuning.vfx.lightning*` są w panelu lil-gui. Renderer jest podpięty w `arena` (obie moce, z kamerą) i w `push-test` (przez `melee-test`, z kamerą), pula ma limit `lightningMaxArcs`.

Wartości po F2-18 (opcja B, `docs/systems/balance.md`): `damage` 60, `cost` 10, `cooldownS` 0,4 s (`chain.cooldownS` ≥ 0,4). Błyskawica jest głównym źródłem obrażeń ścieżki Moc, a energia (pula 100, regeneracja po 2 s bez wydatku) nadal ją ogranicza: 10 użyć z pełnej puli.

## Chwyt i rzut (`grab.json`, `kind: 'grab'`, F2-09)

| Parametr                            | Wartość startowa                                     |
| ----------------------------------- | ---------------------------------------------------- |
| `cost`, `cooldownS`                 | 20 energii, 1,5 s od puszczenia                      |
| `rangeM`, `aimConeDeg`              | 12 m, pełny stożek 36°                               |
| `maxMassKg`                         | 100 kg                                               |
| `drainPerS`, `maxHoldS`             | 12 energii/s czasu gracza, 5 s                       |
| `holdDistanceM`, `throwSpeed`       | 3 m, 22 m/s                                          |
| `minImpactSpeed`, `impactDamage`    | co najmniej 5 m/s, 35 obrażeń                        |
| `landingNormalY`, `landingSpeedMps` | normalna podparcia ≥ 0,5; całkowita prędkość ≤ 1 m/s |

Wciśnięcie F/E wybiera najbliższy środek ciała (pozycja ciała Rapier) w stożku
celowania (`aimConeDeg` = pełny kąt) z linią widzenia (`castWall`) do `rangeM`;
pomijane są cele już przejęte, w locie po rzucie i martwi wrogowie. Martwy gracz
nie może chwycić (brak odmowy). Kolejność odmów: `jammed`, `cooldown`, wybór celu
(`out_of_range` / `too_heavy`), dopiero potem energia (`no_energy`). Wciśnięcie podczas
trzymania nic nie robi. Wrogowie pochodzą z `EnemyManager.grabTargets()`,
a dynamiczne czarne obiekty scena rejestruje przez `GrabPhysics.registerObject`
z masą. Bliższy ciężki cel nie jest pomijany na rzecz dalszego lekkiego.
`grabbable !== true` albo masa ponad limit emituje `too_heavy` („Za ciężki”);
brak widocznego kandydata emituje `out_of_range` („Za daleko”). Te odmowy
nie pobierają energii ani nie zaczynają odnowienia. Koszt i odmowa braku
energii nadal korzystają ze wspólnej bazy `PowerBase`.

Po koszcie początkowym ciało staje się kinematyczne; punkt przed kamerą
podąża za symulowanym celowaniem. Przelot kształtu od oka blokuje przenikanie
ścian, a odstęp od kapsuły gracza wynosi co najmniej `tuning.powers.grabClearanceM`
(0,02 m). Brak miejsca bezpiecznie zwalnia chwyt. Wróg jest przejęty,
nie porusza się przez AI, nie atakuje i natychmiast
oddaje token oraz miejsce w kolejce dyrektora. Tarcza Tarczownika jest
opuszczona. Odpływ energii, limit czasu i odnowienie używają czasu gracza
(`ctx.feel?.playerDt(dt) ?? dt`); hitstop je zatrzymuje. Wciśnięcie i puszczenie
z hitstopu są buforowane tylko dla aktywnego lub zakolejkowanego chwytu.
Sam hitstop wyrównuje snapshoty wrogów, skrzyń i wiązki, więc render nie
interpoluje ich ruchu. Samo przytrzymanie nie ponawia nieudanego chwytu.

Odpływ energii (`drainPerS × dt`, po opłaconym kroku) w kroku aktywacji nie jest
pobierany. Brak energii na cały krok pobiera resztę puli i upuszcza cel; trzymanie
kończy też energia równa 0 albo `maxHoldS`. Odnowienie startuje przy każdym
zwolnieniu (rzut, upuszczenie, odłączenie, wyjątek `holdPosition = null`) i emituje
`power_cooldown`, a `power_released { power, user }` kończy trzymanie.
Punkt trzymania: `oko + kierunek celowania × holdDistanceM`, przycinany przez
`GrabPhysics.holdPosition` (rzut kształtu ciała od oka do punktu po grupie `World`,
korekta od podłogi, odrzucenie przy kolizji z kapsułą gracza w odległości
`grabClearanceM`; `null` = zwolnienie bez rzutu). Pozycje ustawia
`setNextKinematicTranslation`, przed zwolnieniem `placeForRelease`.

Puszczenie klawisza nadaje dynamicznemu ciału prędkość `throwSpeed` zgodną
z aktualnym celowaniem (`normalize(aim.dir) × throwSpeed`, bez prędkości gracza) i włącza CCD. Brak energii lub limit trzymania upuszcza
je z zerową prędkością bez obrażeń. W obu przypadkach zaczyna się odnowienie.
`power_used` pozostaje zdarzeniem kosztu aktywacji; HUD pokazuje „Trzymanie”,
a odliczanie uruchamia dopiero `power_released`. Nowy chwyt zeruje stary licznik
HUD. Puszczenie ma pierwszeństwo przed końcem energii/czasu w tej samej klatce.
Szybki chwyt i puszczenie po hitstopie zatwierdzają punkt trzymania przed rzutem.

Odczyt kontaktów Rapiera i przelot kształtu wykrywają świat oraz wrogów,
w tym sensor Drona i początkowe nakładanie. Lot jest sprawdzany już w klatce
puszczenia, w czasie świata (`worldDt`), niezależnie od Skupienia. Pierwsze
kwalifikujące uderzenie przy prędkości co najmniej równej progowi
zadaje po `impactDamage` rzucanemu wrogowi i trafionemu wrogowi, każdemu raz;
skrzynia nie wymaga własnego `Health`. Oba trafienia wykonują
`DamageSystem.deal` ze źródłem gracza i tagami `#power`, `#grab`; śmierć
rzucanego w pierwszym trafieniu nie przerywa drugiego. Kolejne odbicia
i lądowanie nie powtarzają obrażeń. Upuszczenie bez rzutu nigdy nie rani.
Przy kontakcie ze światem próg dotyczy prędkości w kierunku normalnej
uderzenia; tarcie po podłodze lub styczny kontakt ze ścianą nie wystarczają.
Podłoga i lądowanie wymagają małej całkowitej prędkości po kroku solvera.
Jednoczesny kontakt z wrogiem ma pierwszeństwo przed światem.
Podparcie (także na skrzyni), po wyhamowaniu, kończy przejęcie i przywraca
żywemu wrogowi AI. Skrzynia po pierwszym trafieniu wraca do zwykłej fizyki
dynamicznej, zachowując ruch i tracąc możliwość kolejnych obrażeń tego rzutu.
Kontakt z czarnym obiektem sam w sobie nie zadaje obrażeń Chwytu.

Śmierć/despawn trzymanego celu natychmiast odłącza chwyt. Śmierć gracza
upuszcza cel i wyłącza obrażenia pozostałych lotów. `reset()` przywraca typy
ciał i CCD, zwalnia przejęcia, kolejkę wejścia, wiązkę oraz subskrypcje.
Subskrypcje trwają tylko podczas chwytu/lotu. Nie ma interceptorów pocisków
ani bezpośredniego nakładania statusów.

`GrabRenderer` odczytuje interpolowane `previous/current` wiązki z
`GrabPower.beam`, rysując cyjanową linię od dłoni do celu wyłącznie podczas
trzymania. Geometria jest wielokrotnie używana, a zwalniana przy dispose.
Kolor, przezroczystość i położenie dłoni są w `tuning.vfx.grab*` i lil-gui.

### Scena `grab-test` — kontrola w 30 sekund

1. Otwórz `?scene=grab-test&debug=1`, kliknij canvas, przytrzymaj F na przednim
   Szturmowcu: podąża przed kamerą, nie atakuje, widać wiązkę i odpływ energii.
   Puść w kierunku wroga lub białej ściany; sprawdź pojedyncze obrażenia.
2. Wyceluj w Drona i Tarczownika po bokach, następnie w Egzekutora za plecami
   i dużą skrzynię po prawej: dwa ostatnie cele odmawiają „Za ciężki”.
   Celowanie w pustą przestrzeń daje „Za daleko”, bez kosztu.
3. Chwyć małą czarną skrzynię i rzuć we wroga. Podczas kolejnego chwytu wpisz
   `energy 0` lub trzymaj 5 s: cel opada bez rzutu. `energy 100` uzupełnia energię,
   `kill held` sprawdza śmierć trzymanego wroga, `reset` odtwarza scenę,
   `god` pozwala spokojnie ocenić zachowanie wrogów.

Feel do oceny: czy wybór najbliższego celu i skok do punktu 3 m są czytelne,
czy prędkość 22 m/s i obrażenia 35 dają satysfakcjonujący rzut, czy koszt
20 + 12/s pozwala szybko zdecydować o celu rzutu, i czy puszczenie przy
braku energii wyraźnie różni się od rzutu.

Testy: `grabPower.test.ts` (prawdziwy Rapier: wybór, odmowy, energia, kinematyka,
pięć archetypów, tokeny i kolejka, hitstop, upuszczenie, kolizje, sensory,
jednokrotność obrażeń, śmierć, reset), `grabTest.test.ts` (scena, czas gracza,
komendy, reset bez narastania ciał, HUD, interpolacja i sprzątanie renderera).
E2E i ręczny playtest wykonuje koordynator.

Wyniki przeglądu i testy regresji: `docs/issues/F2/grabReview.md`.

## Scena `push-test`

Wariant `melee-test` ze ścianą 2–3 m za przednimi manekinami, `StatusSystem` i `LightningRenderer`. `src/data/scenes/pushTest.json` ustawia sloty `["push", "shockwave"]`, trzy przednie manekiny i dwa za plecami gracza w odstępach pozwalających łańcuchowi Błyskawicy przeskoczyć przez 4 cele. Kolejność pierwszych trzech manekinów oraz pozycja gracza i ściany pozostają zgodne z testem F1. Manekiny ślizgają się po odrzucie z tarciem i zatrzymują na ścianach (to samo dotyczy odrzutu ostatniego ciosu combo w `melee-test`). Query: `energy`, `dummyHp`, `dummyPos`, `powerSlots`, `powerCooldowns`.

Komenda debug `power <slot 1|2> <id>` wstawia dowolną moc z rejestru do wskazanego slotu jako świeżą instancję. Resetuje zastępowaną moc (usuwa kolejkę i oczekujące uderzenia), zachowuje stan drugiego slotu i bieżącą energię. Błędny slot lub id zwraca pomoc i listę dostępnych mocy. `energy [n]` pokazuje lub ustawia energię. Sceny `melee-test` i `parry-test` zachowują sterowanie F z F1.

### Kontrola w 30 sekund

1. Otwórz `?scene=push-test&debug=1`, kliknij canvas i naciśnij F: środkowy manekin leci do ściany, traci łącznie 65 HP (35 + 30 za ścianę); tylne manekiny pozostają nietknięte.
2. Użyj debug `reset`, naciśnij E i obróć się: wszystkie pobliskie manekiny, także dwa z tyłu, dostają obrażenia i odrzut. Energia spada o 40; natychmiastowe ponowne E jest odrzucone z powodu odnowienia.
3. Wpisz `power 1 chain`, `reset` i naciśnij F patrząc w środkowego manekina: łuk Błyskawicy trafia środkowego manekina i przeskakuje po sąsiednich (łącznie 4 cele ze spadkiem obrażeń i nałożeniem `overload`), a magenta zygzak zanika po 0,32 s. Odwróć wzrok w bok (poza stożek) i naciśnij F — brak strzału i brak kosztu energii. Trzykrotne trafienie grupy (`energy 100` między strzałami) dobija do 3 stosów `overload` i wyzwala wyładowanie. Na `?scene=arena&loadout=resonance` (build Moc) naciśnij F przy wrogu przed sobą: łuk wychodzi z lewej dłoni, rośnie wzdłuż łańcucha, błyska przy trafionych celach i zanika w 0,32 s.

## Scena `spell-test` — kontrola każdego spella w 30 sekund

`?scene=spell-test&debug=1` (parametry `spell`, `level`, `foes`, `demo=1`). Energia i odnowienie są darmowe (`spell free` wyłącza).

1. PageUp i PageDown zmieniają spell, Insert poziom, Delete przeciwników (manekiny, żywi, tłum, boss, nikt), End włącza pokaz: co kilka sekund rzut na kolejnym poziomie.
2. F rzuca. Panel u góry pokazuje nazwę, poziom i jego opis.
3. Konsola: `spell <id> [poziom]`, `spell level <1–3>`, `spell cast`, `spell foes <rodzaj>`, `spell hurt [n]` (do Leczenia i Prądu czasowego), `spell free`, `spell demo`.

**Próba dla gracza:** `trial=1` (z panelu mentora, bez debug) pokazuje kartę spella z obrazkiem, poziomem i opisem. R zmienia poziom,
E przełącza manekiny i żywych wrogów, pokonani wracają po `trialRefillS`. Spelle obronne zaczynają od żywych wrogów. Próba niczego nie
kupuje ani nie zapisuje; menu pauzy prowadzi z powrotem do czerpni.

W całej grze: `power buy|upgrade <id>`, `power level <id> <1–3>`, `power equip <id> [id] [id]`,
`power all [1|2|3]` (wszystkie spelle bez opłaty, domyślnie na poziomie 3). Działają w kryjówce i w runie z `debug=1`.

## Testy

`spells.test.ts` sprawdza każdy spell na każdym poziomie w `SpellLab` (prawdziwy Rapier, pociski i statusy): ściany, brak celu, bossów, cywili, reset, śmierć w trakcie i powtarzalność. `spellScene.test.ts` puszcza każdy spell w prawdziwym pokoju z żywymi wrogami i sprawdza gest, symbol oraz dźwięk. `powerShop.test.ts` sprawdza zakup, ulepszanie, sloty i zamrożenie poziomów.

F2-06 i F2-08: `focusPower.test.ts` sprawdza start, koszt, odpływ według
`playerDt`, wygaśnięcie, wcześniejsze wyłączenie, brak energii, odnowienie od
końca, reset i bufor hitstopu. Istniejące `feel.test.ts` oraz `arenaFocus.test.ts`
pokrywają dystans gracza, powrót czasu i limit `SIM_DT × 2` bez powielania ich
asercji. `focusWorld.test.ts` uzupełnia je o rzeczywisty ruch wroga i pocisku
Rapier (0,3 dystansu w sekundę) oraz hitstop w `GameLoop`; pomiar poziomego
ruchu izoluje skalę czasu przez wyłączenie docisku kapsuły do podłoża.
`barrierPower.test.ts` używa jawnej definicji łuku z płatnym odbiciem i obejmuje
rzeczywiste odbicie do strzelca, właściciela i drużynę gracza, tył, energię, odpinanie interceptora, ignorowanie kolejnego
wciśnięcia, wybuch obszarowy i odczyt stanu przez renderer.
`barrierTest.test.ts` sprawdza scenę, klawisze F/E, reset i sprzątanie.

`tests/unit/powers.test.ts` i `reviewFixes.test.ts` zachowują asercje F1 (energia, odmowy, stożek, ściana, hitstop i reset). `powerRegistry.test.ts` sprawdza ładowanie i błędy rejestru, wspólną bazę na osobnej mocy testowej, sloty i ich wspólną energię, Falę 360° oraz usuwanie oczekujących uderzeń. `chainPower.test.ts` sprawdza wybór pierwszego celu w stożku, kolejność przeskoków bez powtórzeń, przerwanie powyżej `jumpRangeM`, spadek obrażeń, nakładanie `overload` przez `StatusSystem`, blokadę przez ścianę, brak kosztu przy braku celu, wygasanie `arcs`. `lightningRenderer.test.ts` sprawdza `LightningRenderer`: materiały poświaty i rdzenia, rosnące uderzenie i błyski trafień, zanikanie, ponowne użycie geometrii, punkt dłoni i zwężanie z kamerą, zamrożenie kształtu w kubełku migotania, limit `lightningMaxArcs` i `dispose`; `arenaLoadout.test.ts` — podpięcie na arenie. `pushTest.test.ts` sprawdza dane sceny, F ze ścianą, E w hitstopie i za plecami, reset, komendę `power`, sprzątanie i zgodność scen F1. `tests/e2e/pushTest.spec.ts` pozostaje bez zmian (prawdziwe F: odrzut ponad 1 m, −40 HP, zużycie energii); uruchamia go menedżer.

## Rdzenie

W Wyposażeniu można założyć jeden rdzeń mocy. Echo liczy udane aktywacje wszystkich slotów. Po trzeciej trzy kropki na HUD świecą do powtórzenia mocy po 0,5 s czasu gracza. Hitstop zatrzymuje odliczanie. Powtórzenie nie zużywa energii, nie nalicza kolejnej aktywacji i nie uruchamia odnowienia.

Pchnięcie i Fala powtarzają stożek z połową obrażeń i odrzutu, a Błyskawica ponownie wybiera cele i zadaje połowę obrażeń. Echo Skupienia, Bariery i Pancerza dodaje bezpłatny czas działania równy połowie bazowego. Echo Leczenia oddaje połowę porcji natychmiastowej, a Skoku i Prądu czasowego powtarza samą falę. Echo Chwytu rzuca dostępnym obiektem w kierunku celowania z połową obrażeń uderzenia. Drugi chwyt omija obiekt już trzymany. Jeden lub dwa ładunki przechodzą do kolejnego pokoju runu i jego zapisu. Zaplanowane powtórzenie dotyczy wyłącznie bieżącego pokoju.

Pętla zwrotna zwraca za każdego zabitego mocą wroga połowę kosztu jej aktywacji i odejmuje sekundę od jej pozostałego odnowienia. Zabójstwo z opóźnionego uderzenia w ścianę, rzutu lub odbicia Barierą zachowuje identyfikator mocy. Zwrot uwzględnia koszt po modyfikacjach wyposażenia i pojemność puli energii.

## Skupienie (`focus.json`, `kind: 'focus'`, F2-06)

Parametry startowe: `cost = 20`, `durationS = 3`, `drainPerS = 15`,
`worldScale = 0.3`, `cooldownS = 4`. Wszystkie są danymi walidowanymi zod.
Wciśnięcie emituje `focus { worldScale, durationS }` i pobiera koszt startowy.
Kolejne kroki pobierają `drainPerS × dtPlayer`, najwyżej za pozostały czas
działania. Gdy energii nie wystarcza na krok, zużywana jest reszta puli i moc
gaśnie. Opłacony krok pozostawia moc aktywną nawet przy dokładnie zerowej
energii; koniec następuje, gdy następnego kroku nie da się opłacić. Naturalny
koniec, ponowne wciśnięcie, brak energii i reset aktywnej mocy wysyłają
`focus { worldScale, durationS: 0 }`. Samo trzymanie F nie kończy mocy.
Odnowienie zaczyna się dopiero po zakończeniu, niezależnie od jego przyczyny;
reset zeruje je. `startCooldown()` emituje `power_cooldown { power, user,
cooldownS }`, od którego HUD zaczyna odnowienie. Hitstop wstrzymuje odpływ,
zegar mocy oraz odliczanie aktywnego Skupienia i spowolnienia w `FeelSystem`.
Ponieważ pętla nie udostępnia stanu hitstopu, `FeelSystem` śledzi maksymalny
pozostały czas z tych samych zdarzeń `hitstop`. Slowmo F1 bez aktywnego
Skupienia nadal odlicza czas rzeczywisty. Test z sekundą hitstopu wywołuje
`feel.update` przez cały cykl i potwierdza pełne `durationS` czasu gracza oraz
powrót świata do 1 po `slowmoRecoverS`.

Obie moce interpretują wciśnięcie według stanu w chwili jego odebrania, również
w hitstopie. Wciśnięcie podczas Skupienia wyłącza je, a podczas Bariery jest
ignorowane, także jeśli moc naturalnie wygasa w tym samym kroku; bez nowej
aktywacji lub fałszywego `power_denied`. Kolejność `PowerBase.step` pozostałych
mocy pozostaje bez zmian.

`FeelSystem` pozostaje właścicielem skali czasu i płynnego powrotu świata;
sceny przekazują graczowi i mocom `playerDt`, a wrogom i pociskom czas świata.

## Bariera (`barrier.json`, `kind: 'barrier'`)

Kopuła o promieniu `radiusM` wokół gracza na `durationS` (czas gracza). Ponowne
wciśnięcie aktywnej Bariery nic nie robi i nie pobiera kosztu. Odnowienie biegnie od aktywacji.

- Interceptor `ProjectileSystem` łapie trafienia w gracza, a `sweep()` pociski, które
  wleciały pod kopułę i lecą do środka. Poziom 1 gasi pocisk (`dissolve`), poziom 2 i 3
  odbijają go do bieżącej pozycji strzelca (`reflect`), a gdy strzelca nie ma, w kierunku nadlotu.
- Laser zatrzymuje osłona w `DamageSystem` (poza `PIERCE_BLOCK_TAG` i `#hazard`).
- Poziom 3 na końcu wybucha: `burst.damage` + `perBlocked` za każdy zatrzymany pocisk, najwyżej `maxBonus`.
- `grant(s)` (sojusznik, synergia) i `repeat` (rdzeń Echo) dodają bezpłatny czas.
- `ripples` niesie ślady uderzeń, a `BarrierRenderer` rysuje kopułę: rozkłada się w 0,35 s,
  faluje w miejscu trafienia, miga przez ostatnie 0,9 s i rozszerza się, gasnąc.

## Scena `barrier-test` — kontrola obu mocy w 30 sekund

`src/data/scenes/barrierTest.json` ustawia trzy Strzelce przed graczem,
sloty `["focus", "barrier"]`, energię 100 i regenerację 20/s. Scena bazuje na
`AiTest`, pokazuje energię, aktywność i odnowienie F/E. Komenda `energy [n]`
uzupełnia energię; dostępne są również `god` i `spawn` sceny AI. Query:
`energy`, `powerSlots`, `powerActive`, `playerPos`.

1. Otwórz `?scene=barrier-test&debug=1`, kliknij canvas i naciśnij F. Idź w bok:
   gracz reaguje normalnie, przeciwnicy i ich pociski zwalniają. Ponowne F
   kończy efekt; zwróć uwagę na płynny powrót świata i odpływ energii.
2. Ustaw `energy 100`, patrz na Strzelców i naciśnij E tuż przed dolotem salwy.
   Kopuła faluje w miejscach trafień, a pociski gasną. Kolejne E nie odnawia
   czasu osłony. Przed końcem kopuła miga.
3. Odwróć się plecami podczas działania: kopuła zatrzymuje pociski z każdej strony.
   Szturmowiec z bliska nadal rani. W razie potrzeby użyj `god`.

Do oceny przez człowieka: czytelność kopuły, widoczność fal bez
zasłaniania celów, możliwość uników podczas Skupienia i tempo wydawania
wspólnej energii przy obu mocach. E2E uruchamia koordynator (ograniczenie
Playwright EPERM w sandboxie workera).
