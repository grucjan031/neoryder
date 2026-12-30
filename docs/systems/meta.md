# System: Meta-progres (MetaManager)

Źródła: `docs/adr/0007-meta-progres-f4.md`, `docs/api.md` (Kontrakty F4). Kod: `src/progression/meta.ts` (czysta logika, bez Three.js, DOM i UI). Dane: `src/data/meta/{progression,unlocks,threat}.json`. Zapis i podpięcie do gry robią inne zadania F4; ten dokument opisuje wyłącznie logikę.

## Stan

`MetaState` (`src/core/metaTypes.ts`): `campaign { completed: string[], pendingDebrief: string | null }` (ukończone misje liniowe i misja czekająca na odprawę), `xp`, `data` (NOX, jedyna trwała waluta), `talents`, `unlocks`, `loadout { blade, weapons, powers, modules }`, `threat { max, selected }`, `stats { runs, victories, deaths, kills, bestVictoryS | null }`, `lastRuns` (najnowsze pierwsze, do `MAX_LAST_RUNS` = 10; rekord: `runId`, `outcome`, `elapsedS`, `layerReached`, `threatLevel`, `rewards`, opcjonalnie `achievements` = id naszywek zdobytych w runie), `appliedRunIds` (do `MAX_APPLIED_RUN_IDS` = 20, najstarsze wypadają), `achievements { unlocked, counters }` (opis w `achievements.md`). `MetaManager` trzyma kopię stanu; `state` i `serialize()` zwracają `structuredClone`. `MetaManager.restore(data)` waliduje `metaStateSchema` (m.in. `loadout.weapons` 1..3, `loadout.powers` 1..2, `threat.selected <= threat.max`, liczby całkowite >= 0; uszkodzone `achievements` zamieniane na puste). Błędy zmian to wyjątki `Error` z polskim komunikatem (jak w `shop.ts`).

Stan startowy (`createStarterMetaState`, dane `progression.json.starter`): 0 XP, 0 NOX, brak talentów, odblokowania `blade:plasmaBlade`, `weapon:blaster`, `weapon:pistol`, `power:push`; ekwipunek: ostrze `plasmaBlade`, broń `blaster`, moc `push`, brak modułów; zagrożenie `max 0`, `selected 0`; puste statystyki, historia i naszywki. Walidacja startu: `xp` = 0, ekwipunek startowy musi być odblokowany i znany.

## Poziom i punkty talentów

`levelFromXp(xp, xpToNext)` → `{ level, xpIntoLevel, xpForNext }`. Poziom 1 przy 0 XP; `xpToNext[n - 1]` to XP z poziomu n na n + 1; limit poziomu = `xpToNext.length + 1` = 30. Krzywa (`progression.json.levels.xpToNext`, niemalejąca): 50, 115, 130, 150, 175, 200, 230, 265, 305, 350, 405, 465, 535, 615, 710, 815, 935, 1075, 1240, 1290, 1340, 1390, 1440, 1490, 1540, 1590, 1640, 1690, 1740. Od poziomu 20 każdy kolejny kosztuje tylko o 50 XP więcej, więc ostatnie punkty są osiągalne bez stromej końcówki. Na limicie `xpForNext` = `null`, a XP nadal się sumuje. `talentPoints(level) = level - 1`; `freePoints = talentPoints - spentPoints`, gdzie `spentPoints` to suma `cost` kupionych perków (nieznany id = 0).

## Nagrody za run

`computeRunRewards(summary, threatLevel, rules)`, `m` = `rewardMult` poziomu zagrożenia runu:

- `xp = round((roomsCleared·xpPerRoom + elitesCleared·xpPerElite + (zwycięstwo ? xpVictory : 0)) · m)`
- `data = round((roomsCleared·dataPerRoom + elitesCleared·dataPerElite + kills·dataPerKill + (zwycięstwo ? dataVictory : 0)) · m) + (zwycięstwo ? victoryData(poziomu) : 0)`, do tego `headshotKills·dataPerHeadshotKill`

Śmierć daje 100% nagród (bez składników zwycięstwa). Premia `victoryData` nie jest mnożona przez `rewardMult`. Liczby w `progression.json.rewards`: `xpPerRoom` 25, `xpPerElite` 40, `xpVictory` 50, `dataPerRoom` 5, `dataPerKill` 0,75, `dataPerElite` 10, `dataVictory` 60, `dataPerHeadshotKill` 1, `xpPerHeadshotKill` 2. Stawka za zabójstwo jest ułamkiem, bo po zmianie balansu w pokoju jest około dwa razy więcej wrogów; suma za run została na dawnym poziomie, a z nią sens cen spelli i ulepszeń. `rewardMult` i `victoryData` poziomów zagrożenia: patrz „Poziom zagrożenia w meta”.

**Misje liniowe** (misja z polem `level`): pierwsze ukończenie misji liniowej daje zwykłe nagrody runu z `computeRunRewards` oraz jednorazowy bonus `firstClear`, każde kolejne ukończenie daje 25% zwykłych nagród runu (XP i NOX, `missionRepeatMult` w `runRewards.json`), a próba nieukończona daje 0 nagród. Premię za cel dodatkowy `claimMissionBonuses(missionId, bonuses)` wypłaca raz na zapis gry (`campaign.paidBonuses`, klucz `<misja>:<premia>`). Gdy `outcome = victory`, `missionCompleted` i `missionId` są ustawione, a misja nie jest jeszcze w `campaign.completed`, dolicza się jednorazowo `mission.rewards.firstClear` (`data`) do `rewards` i dopisuje misję do `campaign.completed`; każde takie zwycięstwo ustawia `campaign.pendingDebrief` na id misji (`clearDebrief()` zeruje). Nieznana misja przy takim zwycięstwie to błąd.

## applyRun i idempotencja

`applyRun(summary, runId)`; `runIdOf({ seed, startedAtMs })` = `${seed}:${startedAtMs}`. Jeśli `runId` jest w `appliedRunIds`, nic się nie zmienia i wynik ma `applied: false` (zerowe nagrody, `achievements: []`). `summary.threatLevel` spoza `threat.json` to błąd. W przeciwnym razie: dodaje nagrody, aktualizuje `stats` (`runs`, `victories` albo `deaths`, `kills` += `summary.kills`, `bestVictoryS` = najkrótszy czas zwycięstwa), `lastRuns` (nowy rekord na początku, maks. 10), `appliedRunIds` (maks. 20), przyznaje postęp osiągnięć (opis w `achievements.md`; id zdobytych naszywek trafiają do rekordu `lastRuns`) i emituje zdarzenia. Wynik: `{ applied, rewards, levelBefore, levelAfter, threatUnlocked, achievements }` (`achievements`: nowe naszywki z jednorazową nagrodą, doliczoną do `data`/`cores` poza `rewards`).

## Poziom zagrożenia w meta

`threat.max` rośnie o 1 tylko po zwycięstwie runu (nie misji liniowej) na poziomie równym `threat.max`, najwyżej do ostatniego poziomu z `threat.json` (10). `selectThreat(level)` przyjmuje liczbę całkowitą 0..`threat.max`, inaczej błąd.

`threat.json` (poziomy kolejne od 0, poziom 0 neutralny: `enemyHealth` 0, `enemyDamage` 0, `budgetMult` 1, `rewardMult` 1): `enemyHealth` = poziom × 0,1; `enemyDamage` = poziom × 0,05; `budgetMult` = 1 + poziom × 0,1; `rewardMult` = 1 + poziom × 0,15 (poziomy 0–10: 1, 1,15, 1,3, 1,45, 1,6, 1,75, 1,9, 2,05, 2,2, 2,35, 2,5); `victoryData`: 0 (poz. 0), 10 (1–3), 20 (4–6), 30 (7–9), 40 (10). Nazwy: Rutyna, Podwyższona czujność, Alarm, Wzmocniony patrol, Obława, Stan wyjątkowy, Blokada dzielnicy, Pełna mobilizacja, Nocna czystka, Zero tolerancji, Totalna blokada. Działanie poziomów w grze: `docs/systems/threat.md`.

## Odblokowania i sloty

`buyUnlock(id)`: kolejność kontroli: id istnieje w `unlocks.json` („Nieznane odblokowanie”), nie jest posiadane („Już odblokowane.”), naszywka z `requiresAchievement` zdobyta („Wymagana naszywka: <tytuł>.”), `minLevel` („Wymagany poziom N.”), `cost.data` („Za mało NOX.”); odejmuje walutę, dopisuje id, emituje `unlock_purchased` i przyznaje naszywkę `pierwszy-zakup`. Cennik (`unlocks.json`, id: koszt, `minLevel`; ceny w NOX): `module:collimator` 140, 2; `module:scope` 220, 5; `module:ricochet` 160, 3; `module:pierce` 180, 4; `module:incendiary` 200, 4; `module:superconductor` 240, 5 (naszywka `reka-strzelca`); `weapon:rifle` 32, 1; `weapon:ar19` 64, 3; `weapon:ak94` 96, 5; `weapon:augA9` 120, 7; `weapon:scarX` 144, 9; `weapon:famasF3` 168, 11; `weapon:scatter` 100, 2; `weapon:emp` 120, 3; `weapon:sniper` 190, 3; `weapon:beam` 280, 4; `blade:twinBlades` 200, 4; `blade:staffBlade` 350, 6 (`taniec-ostrza`). Moce i ich sloty nie są towarem warsztatu (niżej: „Spelle mentora”). `powerSlots` = 2 + perk `thirdPower`. Sloty broni są stałe (1 — ostrze, 2 — broń główna, 3 — podręczna); dawne `slot:weapon2`/`slot:weapon3` zostały usunięte ze sklepu, w starych zapisach nic nie robią i warsztat ich nie pokazuje. `dualPrimary` = kupiony węzeł z perkiem `dualPrimary` (`gunnerDualPrimary`).

## Spelle mentora (zapis v12)

- Cennik: `src/data/meta/powerShop.json` (`{ price, minLevel, upgrades: [2, 3] }`, dokładnie jeden wpis na moc, tabela w `powers.md`). Najmocniejsze spelle wymagają wyższego poziomu gracza.
- `powerLevel(id)`: 0 = nieposiadana, 1–3. Posiadanie to nadal odblokowanie `power:<id>`, a poziom ponad 1 zapisuje `MetaState.powerLevels`.
- `buyPower(id)` i `upgradePower(id)` sprawdzają kolejno: znana moc, stan posiadania, `minLevel`, NOX. Błąd niczego nie zmienia. Zdarzenia: `unlock_purchased` przy zakupie i `power_upgraded { power, level }` przy ulepszeniu. Panel mentora (`hub.md`, „Mentor i poważanie”) czyta cenę przez `nextPowerPrice(powerShop.get(id), powerLevel(id))` z `powerShop.ts`.
- `runPowerLevels()` zwraca poziomy wyposażonych mocy; `RunManager.newRun` i rekord misji je zamrażają.
- Po utracie perka `thirdPower` trzecia moc wypada z ekwipunku.
- Migracja meta 11→12: posiadane moce zostają na poziomie 1, a `slot:power2` znika i zwraca 200 NOX (drugi slot jest teraz od początku).

## Ekwipunek

`setLoadout` zapisuje tylko moduły, które przeszły walidację: nieznane i niezgodne z bronią są pomijane, a zgodny moduł bez odblokowania odrzuca całą zmianę.

`setLoadout({ blade, weapons, powers, modules })`: ostrze, bronie i moce muszą być odblokowane; 1–2 unikalne bronie zgodne z regułami slotów (najwyżej jedna podręczna, druga główna tylko z `dualPrimary`; błędy z `loadoutErrors.pl.json` → `weaponSlots`) i 1..`powerSlots` unikalnych mocy. Bronie są zapisywane w kolejności slotów (główne przed podręczną). Konstruktor i `resetTalents()` naprawiają zestaw sprzeczny z regułami (stary zapis z trzema broniami, utrata perka): zostaje pierwsza broń główna i podręczna, a dodatki usuniętych broni znikają. `modules: Record<string, string[]>` przypisuje moduły wybranym broniom. Wymagane są odblokowania `module:<id>`, brak duplikatów w broni oraz limit `progression.json.moduleSlotsPerWeapon` (3), po jednym module na Wylot, Ogniwo i Optykę; klucze `modules` muszą być bronią z ekwipunku. Moduł nieznany lub niezgodny z `weaponKinds` (rodzaj `fireMode` broni) jest przy walidacji pomijany (nie powoduje błędu), a przy budowie `loadout()` odrzucany (`sanitizeModules`: zachowuje pierwszy moduł każdego slotu, najwyżej 3). Jeden moduł może być użyty w kilku broniach. Walidacja jest atomowa (przy błędzie ekwipunek się nie zmienia).

`loadout()` zwraca pełny `Loadout` (`id: 'custom'`, `name: 'Własny'`, `startHeld: 'blade'`, `tags: []`) z głęboką kopią modułów. Brak `modules` w starych zapisach meta v3 uzupełnia się przez `{}` bez migracji. Moduły zostają zamrożone na start runu wraz z ekwipunkiem. Dane, ceny, UI i wykonanie łatek opisuje `docs/systems/weaponModules.md`.

## Nagroda po runie (zapis v9)

Karty są jedyną nagrodą przedmiotową po runie. Wydobycie modułu w warsztacie i dodatkowy moduł za elitę usunięto (zapis v15); migracja oddaje pierwszy brakujący moduł z każdej czekającej oferty.

**Stopnie kart** (`stages` w `runRewards.json`, `rewardStage`): wynik = etap runu (0–1, zwycięstwo 1) × `rewardMult` + pokonane elity × `eliteStageBonus` (0,15). Progi 0 / 0,6 / 1,4 / 2,1 dają stopnie „Zwykły / Dobry / Świetny / Najlepszy łup”. Wyższy stopień losuje droższe dodatki (`itemBias`), podnosi XP i NOX (`stockMult` do ×1,4) i od trzeciego odcina pospolity sprzęt (`minGearRarity`). Nagłówek wyboru pokazuje nazwę stopnia i kreski.

**Trudny run** (`hardRun`): zwycięstwo od `rewardMult` 1,75 (Poziom zagrożenia 5) daje dwa wybory z rzędu, drugi z innymi kartami. Zestaw drugi czeka w `pendingRewardChoice.next` i przetrwa wyjście z gry; fragment legendy może wypaść najwyżej raz.

Po każdym rozliczonym runie (zwycięstwo i porażka z co najmniej 1 ukończonym pokojem; nie misje fabularne i poligon) `applyRun` losuje 3 karty i zapisuje je w `MetaState.pendingRewardChoice { runId, cards }`. Porażka przed ukończeniem choćby 1. pokoju (1. warstwa) nie daje kart dropu ani nie nabija liczników litości — wypłaca jedynie drobne NOX pocieszenia (`earlyDeathData` 3 przy ≥1 zabójstwie, `earlyDeathZeroKillData` 0 bez zabójstw, × `rewardMult`), żeby szybkie umieranie nie zarabiało lepiej niż wygrany run. Dane: `src/data/meta/runRewards.json` (`cardCount` 3, `weights` broń 1 / dodatek 2, `stock` — zapas XP 120, NOX 90, XP 180, sekcja `scaling`). Jakość dropów rośnie wraz z głębokością runu, Poziomem zagrożenia (`rewardMult`) oraz liczbą pokonanych pokoi elitarnych:

- kwoty zapasu (NOX/XP) przy porażce rosną płynnie od 0,30× (1 pokój) do 0,85× (7 pokoi / boss), a każda pokonana elita dodaje +0,15× (również przy zwycięstwie, do 1,30×); całość mnoży `rewardMult`;
- bronie `source: "drop"` oraz fragmenty Klasera odblokowują się od 3 ukończonych pokoi (lub zwycięstwa); szansa na fragment legendy rośnie z głębokością, `rewardMult` i +2,5 pkt proc. za każdą pokonaną elitę (limit 25%);
- sprzęt EQ2 na płytkiej śmierci (1–2 pokoje) jest ograniczony do poziomów I–II i niższej szansy, natomiast głębszy run, wyższe zagrożenie i elity (+0,25 do progu jakości i +10 pkt proc. szansy na elitę) odblokowują próg `minMult: 2,55` (do 12% na Poziom IV przy zwycięstwie).
  Wynik jest uporządkowany: fragment legendy, broń, dodatek/sprzęt, zapas. Losowanie przez `Rng` z seeda runu (ten sam run i stan = te same karty). `claimRunRewardCard(runId, cardId)` dodaje `weapon:<id>`/`module:<id>` do `unlocks` albo XP/NOX do walut (przy awansie na 10. poziom przyznaje też `poziom-10`) i czyści wybór; powtórne wywołanie nic nie zmienia. Nieodebrany wybór nie jest nadpisywany kolejnym runem (nowy run nie dostaje wtedy kart). Bronie z dropu nie są w `unlocks.json`; `buyUnlock` je odrzuca. Uszkodzony `pendingRewardChoice` zamieniany jest na `null` bez utraty reszty meta. Migracja meta v8→v9 dopisuje `pendingRewardChoice: null`. Debug: `reward roll`, `reward claim <n>`, `reward legendary` (wymusza kartę fragmentu legendy, zob. `klaser.md`); `meta unlock all` odblokowuje też bronie z dropu i wszystkie dodatki.

## Dochód kryjówki

`MetaState.hideout?: { tiers, carry, earned }` (opcjonalne, uszkodzone zamieniane na brak; bez zmiany `SAVE_VERSION`). Dane: `src/data/hub/upgrades.json`, funkcje: `src/progression/hideout.ts`.

- **Poziom kryjówki** = `min(10, 1 + ceil(zakupy / 2))`; każdy ponad pierwszy daje +2% dochodu. Stopnie placówek są zablokowane poziomem.
- **Dochód:** 1× podczas gry (na każdym ekranie), 0,5× po wyjściu, najwyżej za 8 h (egzekwowane zarówno przy kumulowaniu przerw w `idleClock`, jak i w `settleHideout`). Komplet kosztuje 5790 NOX i daje ~110,9 NOX/h w grze, ~55,5 NOX/h poza grą (do 444 NOX za jedną nieobecność; czas zwrotu ~52 h aktywnej gry albo ~13 pełnych nieobecności). Model gracza, który najpierw kupuje całą kryjówkę: dochód bierny to ok. 41% przychodu przy 1 h gry dziennie, 30% przy 2 h i 22% przy 4 h.
- **Balans (symulacja):** podczas aktywnej gry kryjówka dokłada ok. 14% bieżącego przychodu (~111 vs ~670 NOX/h), więc misje i runy zostają głównym źródłem, a rozbudowa nie jest już pułapką inwestycyjną (dawniej 9230 NOX / 128 h zwrotu). Zakup placówki przyznaje również naszywkę `pierwszy-zakup`.
- **Zegar:** `src/core/idleClock.ts` (czysta logika) i `src/ui/idleClockHost.ts` (localStorage `neoryder.hideout.clock`, co 10 s). Przerwa do 90 s liczy się jako gra, dłuższa jako nieobecność; cofnięty zegar systemowy nic nie dodaje. Przesunięcie zegara do przodu daje najwyżej 8 h dochodu — gra jest lokalna, więc to akceptujemy.
- **Rozliczenie:** przy wejściu do kryjówki i co `tuning.hub.hideoutIncomeTickS` s. Nieobecność od `hideoutReportMinAwayMin` min pokazuje raport z podziałem na placówki, krótsza — komunikat. Bez placówek zmierzony czas przepada, a zapis nie jest ruszany.
- `buyHideoutUpgrade(id)`, `collectHideout({ playMs, awayMs })`; zdarzenia `hideout_upgraded`, `hideout_income`.

## Zdarzenia

`meta_rewards` (po `applyRun`, potem `level_up` dla każdego zdobytego poziomu, potem `achievement_unlocked` dla każdej nowej naszywki), `unlock_purchased`, `loadout_changed`, `threat_selected`, `talents_changed`, `achievement_unlocked` (także przy zakupie, poziomie 10 i komendzie debug). Brak magistrali = brak emisji.

## Komendy debug (metody)

`debugAddXp` (emituje `level_up`, przyznaje `poziom-10`), `debugAddData`, `debugAddCores` (wartość nieskończona, `NaN` lub ujemna: `Error` bez zmiany stanu; część ułamkowa odcinana), `debugSetThreatMax`, `debugUnlockAll` (dodaje wszystkie id z `unlocks.json`), `debugGrantTalent`, `debugGrantAchievement`, `debugReset` (stan startowy). Podpięcie do konsoli: `registerMetaCommands` (sekcja „Zapis i integracja z runem”).

## Łatki definicji

Format, kolejność i błędy łatek: `docs/systems/patches.md`. Łatki pochodzą z poziomów spelli i z modułów broni.

## Talenty

Zakładki, lista perków, działanie w walce i zasady zakupu: `docs/systems/talents.md`.

- `buyTalent(id)`, `resetTalents()`, `spentInTree(zakładka)`, `debugGrantTalent(id)`: podpisy w `docs/api.md`.
- Talenty zamraża `RunManager.newRun` w `RunState.talents`, a misja w punkcie kontrolnym.
- Zapis v13: stare talenty z czterech drzewek znikają, a ich punkty wracają do puli.

## Zapis i integracja z runem (F4-06)

Kod: `src/progression/metaSave.ts`, `src/ui/metaCommands.ts`, `src/scenes/run.ts`, `src/ui/runScreens.ts`. Kontrakt: `docs/api.md` („Integracja runu z meta”).

- `loadMetaManager(store, bus?)`: brak zapisu daje stan startowy z danych; zapis nieczytelny (też nowszej wersji albo błąd bazy) daje stan startowy z ostrzeżeniem w konsoli i **nie nadpisuje** zapisu. Dopiero pierwszy `saveMetaManager` go zastępuje (poza zapisem z nowszej wersji, który `SaveStore` odrzuca).
- `saveMetaManager(store, manager)`: `MetaSave` w bieżącej `SAVE_VERSION` (11; migracja 10→11 usuwa `cores` i dolicza 25 NOX za każdy Rdzeń, także w `lastRuns`), `createdAt` zachowany, `updatedAt` ustawiony. Zapisy do jednego `SaveStore` są kolejkowane, a migawka stanu powstaje przy wywołaniu. Z tej pary korzystają `RunScene`, komendy debug i kryjówka (zadania 08–10).
- `RunScene` wczytuje meta przy starcie (każdy run). `?loadout=meta` zamraża w `RunState` ekwipunek (`loadout()`, `loadoutId: 'custom'`), talenty, `threat.selected` i bazowe `maxHealth` gracza (`src/data/scenes/roomPlayer.json`, 100). Presety nie czytają talentów ani poziomu zagrożenia.
- Przy `run_ended` (śmierć i zwycięstwo, także presety): zapis runu ze śladem `ended`, świeży odczyt meta (`loadMetaManagerStrict`), `applyRun(summary, runIdOf(state))`, `saveMetaManager`, `clearRun` (szczegóły, błędy i ponawianie: `docs/systems/reliability.md`). Błąd odczytu, naliczenia lub zapisu meta przerywa rozliczenie przed `clearRun`: ślad `ended` zostaje, a podsumowanie oferuje ponowienie albo „Porzuć nagrodę”. Powtórne zakończenie tego samego runu (`runId` w `appliedRunIds`) nie zmienia meta i nie pokazuje nowych nagród.
- Podsumowanie runu pokazuje Doświadczenie, NOX, awans („Awans: Poziom 3 → 4”, tylko gdy nastąpił) i „Odblokowano Poziom zagrożenia N”; przycisk „Wróć do kryjówki” (`?scene=hub`, zachowuje `debug=1`) jest pierwszy.
- Komendy debug (`registerMetaCommands`, w scenach `run` i `hub`): `meta state`, `meta xp <n>`, `meta data <n>`, `meta threat <n>` (ustawia `threat.max`, `MetaManager.debugSetThreatMax`), `meta unlock all`, `meta reset`, `achievement grant <id>`; każda zmiana zapisuje meta. Argumenty liczbowe to liczby całkowite >= 0. `query('meta')` i `query('level')` w `RunScene` i `HubScene`.
- Ręcznie: `?scene=run&loadout=meta&seed=x&debug=1`, `meta xp 40`, `run end win` → podsumowanie z nagrodami; po ponownym wejściu `query('meta')` pokazuje zapisany stan.

## Zakup broni i dodatków

Bronie i dodatki kupuje się jak inne odblokowania (`buyUnlock`, wpisy `weapon:*` i `module:*`
w `unlocks.json`; koszt w NOX, opcjonalnie `minLevel`).

## Skiny

Pięć skinów ma cenę w `unlocks.json` i korzysta z `buyUnlock`. Jedenaście jest nagrodami naszywek. Profil przechowuje posiadanie jako `skin:<id>`, a wybór osobno dla każdej broni w `loadout.skins`. Usunięcie wpisu przywraca fabryczne materiały. Migawka runu i punkt kontrolny misji zachowują wybór z początku próby. Schematy przyjmują brak mapy jako `{}` w zapisach v7.

## Buildy w warsztacie

Zakładka „Buildy” przechowuje trzy nazwane zestawy ekwipunku. Każdy obejmuje ostrze, kolejność broni i mocy, moduły oraz skiny. Porównanie czyta sloty w kolejności wyposażenia i uwzględnia statystyki broni po założeniu modułów. Założenie zestawu wymaga wszystkich zapisanych odblokowań. Starsza meta otwiera się z pustymi slotami.
