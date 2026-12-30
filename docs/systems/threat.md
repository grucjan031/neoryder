# Budżet zagrożenia — F3-08

`src/world/threat.ts` eksportuje `planWaves(room, sector, node, rng)` oraz
`roomPlanner` implementujący `RoomPlanner`. Funkcja jest synchroniczna, nie
używa DOM, Three.js ani EventBus: zwraca dane dla istniejącego `WaveDirector`.
Przyjmuje główny RNG runu i tworzy niezależny `rng.fork('room:<nodeId>')`.
Stan nadrzędnego RNG nie wpływa na wynik i nie jest zmieniany: `Rng.fork(label)`
tworzy `new Rng(hashSeed("<ziarno liczbowe rodzica>:<label>"))`, więc zależy tylko od
ziarna rodzica i etykiety, nie od liczby wcześniejszych losowań.

Kolejność losowań z `fork('room:<nodeId>')` (zmiana kolejności zmienia wynik dla tego samego seeda):

1. `int(waveCount.min, waveCount.max)` — liczba fal;
2. dla każdej fali po kolei, w pętli „kup wroga”: jedno `next()` na wybranego wroga
   (próg = `next() × suma wag affordable`; wagi sumowane w kolejności wpisów puli w JSON,
   wybierany pierwszy wpis, przy którym suma przekroczy próg, domyślnie ostatni).
   Wybrani wrogowie trafiają do `Map` grupy w kolejności pierwszego wystąpienia (gwarantowany
   wróg jest pierwszy w ostatniej fali), a liczba w grupie rośnie przy kolejnych trafieniach.
   Sama funkcja nie ma innych losowań (kolejność i punkty spawnu losuje później `WaveDirector`, patrz niżej).

## Budżet i losowanie

Budżet wynosi `(base[type] + perLayer[type] * (layer - 1)) *
(room.threatMultiplier ?? 1) * budgetMult` (bez zaokrąglania; `budgetMult` z Poziomu
zagrożenia, patrz niżej). `layer` musi być dodatnią liczbą całkowitą. Obsługiwane są combat i elite;
boss ma własny system, pozostałe typy nie planują walki (`RunScene` dla pozostałych typów węzłów, np. misji, wywołuje planner z węzłem przepisanym na `combat`;
sklepy, odpoczynek, pokoje bossa i tryby (`state.modeId`) nie używają planera — dostają pusty plan,
patrz `runScene.md`). Gdy misja ma listę `enemies`, `RunScene` filtruje pule `combat` i `elite` sektora
do tych id i zeruje `unlockLayer` (odblokowania nie obowiązują). Brak wymaganej konfiguracji,
nieznany wróg lub brak kosztu powodują błąd.

Liczba fal jest losowana z przedziału `waveCount[type]`. Dodatnie, niemalejące
`waveWeights` są liniowo próbkowane do tej liczby fal (dla dwóch fal
z [1, 1.3, 1.6] otrzymujemy [1, 1.6]), następnie dzielone przez sumę.
Dla jednej fali cały budżet trafia do niej. Przydział fali `i` (poza ostatnią) to
`min(pozostały budżet, reszta z poprzedniej fali + (budżet do podziału × waga[i] / suma wag))`,
gdzie budżet do podziału w elicie to budżet minus koszt gwarantowanego wroga. Niewydana reszta
przechodzi do następnej fali; ostatnia otrzymuje cały pozostały budżet. Wrogowie są
losowani proporcjonalnie do wag puli, wyłącznie spośród odblokowanych
i mieszczących się w bieżącym przydziale. Wynik grupuje identyczne id.

W ostatniej fali elity planer rezerwuje jednego wroga wskazanego przez opcjonalne
pole sektora `eliteGuarantee` (domyślnie `executor`). Ładowanie sektora odrzuca
nieznane ID. Gwarancja działa niezależnie od `unlockLayer` i obecności w puli.
Planer odejmuje `threatCost` tej jednostki przed podziałem budżetu. Losowanie
może dodać kolejne jednostki tego typu, jeśli są odblokowane w puli.
Jeśli budżet jest mniejszy niż koszt gwarancji, plan zawiera tylko gwarantowaną jednostkę.

Puste fale są usuwane: `wavesSchema` wymaga niepustych grup, a pustej fali
`WaveDirector` nie mógłby zakończyć przez zabójstwo. Liczba wynikowych fal może
więc być mniejsza niż wylosowana, zwłaszcza przy małym budżecie elity.
Pusty plan combat jest błędem konfiguracji. W każdej fali obowiązuje twardy
limit `tuning.arena.maxEnemies`; konfiguracja, której budżetu nie można
wydać do reszty mniejszej niż najtańszy dostępny wróg z powodu limitu,
jest odrzucana. Pula bez odblokowanych wrogów nie pozwala wydawać reszty.

`spawnPoints` i `minSpawnDistance` pochodzą z pokoju (brak odległości oznacza 0).
`maxAlive` to minimum limitu pokoju i `tuning.arena.maxEnemies`; brak limitu
pokoju oznacza twardy sufit. Plan przechodzi `wavesSchema` przed zwróceniem.

## Dane startowe Kurogane Arms

`src/data/sectors/kurogane.json` zawiera następującą sekcję threat:

```json
{
  "base": {
    "combat": 10.5,
    "elite": 16.5
  },
  "perLayer": {
    "combat": 3.1,
    "elite": 3.9
  },
  "waveCount": {
    "combat": {
      "min": 3,
      "max": 3
    },
    "elite": {
      "min": 3,
      "max": 3
    }
  },
  "pools": {
    "combat": {
      "assaulter": 4,
      "chimera": 1,
      "gunner": 3,
      "drone": 2,
      "shielder": 1,
      "sniper": 1,
      "turret": 1,
      "hacker": 1,
      "hunter": 1,
      "bladeDancer": 1,
      "heavyGunner": 1,
      "leaper": 1,
      "signaler": 1,
      "shade": 1,
      "blinker": 1,
      "illusionist": 1,
      "monk": 1,
      "crusher": 1,
      "flamer": 1
    },
    "elite": {
      "assaulter": 3,
      "chimera": 1,
      "gunner": 2,
      "drone": 1,
      "shielder": 3,
      "sniper": 2,
      "executor": 1,
      "turret": 2,
      "hacker": 1,
      "hunter": 2,
      "bladeDancer": 1,
      "heavyGunner": 1,
      "leaper": 1,
      "signaler": 1,
      "shade": 1,
      "blinker": 1,
      "illusionist": 1,
      "monk": 1,
      "crusher": 1,
      "flamer": 1
    }
  },
  "unlockLayer": {
    "sniper": 3,
    "executor": 4,
    "turret": 4,
    "hunter": 2,
    "bladeDancer": 2,
    "heavyGunner": 3,
    "leaper": 2,
    "signaler": 3,
    "shade": 3,
    "blinker": 4,
    "illusionist": 3,
    "monk": 3,
    "flamer": 3,
    "crusher": 4
  },
  "waveWeights": [1, 1.3, 1.6],
  "pacing": {
    "combat": {
      "firstBreakS": 1.5,
      "breakS": 2.5,
      "spawnIntervalS": 0.5,
      "overlapAlive": 2
    },
    "elite": {
      "firstBreakS": 1.5,
      "breakS": 2.5,
      "spawnIntervalS": 0.5,
      "overlapAlive": 2
    }
  }
}
```

`waveWeights` i `pacing` są opcjonalne. Brak wag daje [1, 1.3, 1.6]; brak
tempa typu lub jego pól daje odpowiednio 2 s, 4 s i 0.8 s. Schemat odrzuca
puste/malejące wagi i niedodatni interwał spawnu. Parametry są balansem danych,
nie wartościami feel w tuning. Koszty w plikach wrogów: assaulter 1, drone 1,
gunner 1.5, shielder 2.5, sniper 2.5, hacker 2.5, turret 3, executor 6. To startowe wartości ADR;
przeliczenie po kolejnych pomiarach `npm run balance` wymaga osobnej decyzji
balansowej (TTK samo w sobie nie mierzy presji ostrzału, tarczy i parowania).

## Weryfikacja i integracja

`tests/unit/threat.test.ts` sprawdza 200 seedów, osiem warstw i oba typy walki:
budżet, odblokowania, gwarancję, poprawność schematu i limity fal. Pozostałe
testy obejmują mnożnik pokoju, deterministyczność, normalizację wag, pacing,
domyślne wartości, błędne konfiguracje, kompletność kosztów we wszystkich
plikach wrogów i przejście `WaveDirector` do done.

Integracja: `RunScene` (`src/scenes/run.ts`) wywołuje `planWaves` ze `state.threatLevel`
i przekazuje plan do `RoomScene`; `room-test` używa statycznych fal z `src/data/waves/roomTest.json`.
Playtest powinien sprawdzić tempo narastania presji i czytelność wejścia
Egzekutora w ostatniej fali elity; obecne koszty wymagają oceny człowieka.

## WaveDirector — odtwarzanie planu

`WaveDirector` (`src/world/waves.ts`) konsumuje `WavesDefinition` (plan z `planWaves` lub plik
`src/data/waves/*.json`). Strumień Rng: `RoomScene` i `Arena` podają `ctx.rng.fork('waves')`
(arena przy restarcie `start(1, ctx.rng.fork('waves'))`), posiłki `fork('reinforcement:<klucz>')`.
Fazy: `stopped` → `break` (`firstBreakS`) → `spawning` → `fighting` → `break` (`breakS`) → … → `done`.
Początek fali: zdarzenie `wave_started { wave, count }`, kolejka = grupy rozwinięte do pojedynczych
wrogów (liczność z `scaledCounts`, niżej), potem **`rng.shuffle(queue)`** (Fisher–Yates od końca,
`int(0, i)`). Spawn: gdy licznik `spawnIntervalS` ≤ 0, kolejka niepusta i żywych < `max(1, round(maxAlive × difficulty.maxAlive))`:
`rng.pick` punktu spawnu spośród punktów oddalonych od gracza o ≥ `minSpawnDistance` (gdy żaden nie spełnia — spośród wszystkich;
`y = 0`), `spawn(enemy, punkt)`, zwrot `null` (limit ciał) przerywa próbę do następnego kroku. Fala kończy się, gdy kolejka pusta
i zginął ostatni żywy z fali: `wave_last_kill { wave, id }`, `wave_cleared { wave }`, po ostatniej fali faza `done`.
Poziom trudności zamraża się przy `start()` (parametr `difficulty` albo `combatDifficulty(bus)`).

### Zazębianie fal i liczność

W pokojach walki i elitarnych runu `planWaves` przekazuje do dyrektora
`tuning.run.emptyBreakCapS`. Po zabiciu ostatniego wroga przy pustej kolejce
pozostała przerwa wynosi najwyżej 1,5 s czasu symulacji. Krótsze odliczanie
zostaje zachowane. Początek pokoju, obecność niedobitków, koniec ostatniej
fali oraz osobne definicje misji i areny zachowują swoje czasy.

- `overlapAlive` (dane fal i `pacing` sektora, domyślnie 0): gdy cała fala weszła i zostało z niej najwyżej tylu żywych, rusza przerwa `breakS`, a po niej następna fala. Niedobitki dołączają do niej: `wave_started.count` je dolicza, `wave_cleared` leci bez `wave_last_kill` i bez spowolnienia. Ostatnia fala nadal czeka na śmierć wszystkich. To usuwa polowanie na ostatniego wroga między falami.
- `scaledCounts(groups, difficulty)`: przy mnożniku liczby > 1 ułamek przechodzi na następną grupę fali. Zaokrąglanie każdej grupy osobno gubiło go w falach z pojedynczych wrogów, czyli w większości planów runu. Jednostki z `maxPerWave` zostają bez zmian. Przy mnożniku ≤ 1 obowiązuje stare `max(1, round(count × mnożnik))`.
- `scaledMaxAlive` skaluje limit żywych w `WaveDirector` i w `RoomScene.spawnEnemy`. Wcześniej pokój trzymał limit bez mnożnika i na wyższych trudnościach kolejka stała.

## Poziom zagrożenia (F4-05)

Poziom zagrożenia (0–10, `RunState.threatLevel`, dane `src/data/meta/threat.json`, tabela w [balance.md](../balance.md)) działa na dwa sposoby, oba przez dane:

1. **Budżet fal.** `planWaves(room, sector, node, rng, threatLevel = 0)` mnoży budżet przez `budgetMult` poziomu: `(base + perLayer * (layer - 1)) * (room.threatMultiplier ?? 1) * budgetMult`. Zaokrąglanie bez zmian względem F3; poziom 0 (mnożnik 1) daje plan identyczny jak dotąd. `RoomPlanner.planWaves` ma opcjonalny 5. parametr; `RunScene` przekazuje `state.threatLevel`.
2. **Statystyki wrogów.** `threatModifiers(level)` zwraca `StatModifier[]` ze źródłem `threat:<poziom>`: `maxHealth` (`percent` = `enemyHealth`) i `damage` (`percent` = `enemyDamage`); dla poziomu 0 pustą tablicę. `EnemyManager.setSpawnModifiers(mods)` ustawia je dla każdego nowo spawnowanego wroga (także pomocników i bossa); trafiają do `EnemyDependencies.spawnModifiers` i są dodawane do `Stats` w konstruktorze wroga, przed utworzeniem `Health`, więc wróg startuje z pełnym, powiększonym HP, a `boss_spawned.maxHealth` jest poprawne.

`threatLevelDef(level)` zwraca definicję z danych i rzuca błąd dla nieznanego poziomu.

Scena: `?scene=room-test&threat=<n>` (syntetyczny `RunState.threatLevel`). `RoomScene` wywołuje `setSpawnModifiers(threatModifiers(run.threatLevel))` zaraz po utworzeniu `EnemyManager`.

### Tabela poziomów 0–10

Wartości pochodzą z `src/data/meta/threat.json` (źródło prawdy; strojenie wyłącznie w danych). Poziom 0 jest neutralny. Wzrosty zdrowia i obrażeń to modyfikatory `percent` źródła `threat:<poziom>`; budżet fal mnoży budżet z `planWaves`.

| Poziom | Nazwa                | Zdrowie wrogów | Zdrowie bossów | Obrażenia wrogów | Budżet fal | Wcześniejsza fala | Tokeny wręcz / strzału | Nagrody | NOX za zwycięstwo |
| ------ | -------------------- | -------------- | -------------- | ---------------- | ---------- | ----------------- | ---------------------- | ------- | ----------------- |
| 0      | Rutyna               | —              | —              | —                | ×1         | —                 | —                      | ×1      | 0                 |
| 1      | Podwyższona czujność | +7%            | +35%           | +10%             | ×1.25      | +1                | —                      | ×1.15   | 10                |
| 2      | Alarm                | +14%           | +80%           | +20%             | ×1.5       | +1                | +2 / +1                | ×1.3    | 10                |
| 3      | Wzmocniony patrol    | +21%           | +100%          | +24%             | ×1.6       | +2                | +2 / +1                | ×1.45   | 10                |
| 4      | Obława               | +28%           | +120%          | +28%             | ×1.7       | +2                | +2 / +1                | ×1.6    | 20                |
| 5      | Stan wyjątkowy       | +35%           | +140%          | +32%             | ×1.79      | +2                | +2 / +1                | ×1.75   | 20                |
| 6      | Blokada dzielnicy    | +42%           | +165%          | +37%             | ×1.88      | +2                | +3 / +1                | ×1.9    | 20                |
| 7      | Pełna mobilizacja    | +49%           | +195%          | +42%             | ×1.95      | +3                | +3 / +1                | ×2.05   | 30                |
| 8      | Nocna czystka        | +56%           | +225%          | +48%             | ×2.02      | +3                | +3 / +1                | ×2.2    | 30                |
| 9      | Zero tolerancji      | +63%           | +260%          | +53%             | ×2.09      | +3                | +3 / +1                | ×2.35   | 30                |
| 10     | Totalna blokada      | +70%           | +300%          | +58%             | ×2.15      | +3                | +3 / +1                | ×2.5    | 40                |

Zdrowie bossów rośnie szybciej niż zdrowie zwykłych wrogów, bo gracz przynosi do bossa pełny build i sprzęt: przy dawnym +150% na poziomie 10 Rezonans kończył walkę w 16–21 s ([combatBalance.md](combatBalance.md)).

Strojenie tabeli to zadanie 11 (symulacja balansu meta). Uwaga: `docs/balance.md` jest generowany przez `npm run balance` i sprawdzany testem, dlatego tabela leży tutaj.

## Rezerwacja cech elit

`planTraits` używa osobnego `fork('traits:<nodeId>')` i nie pobiera liczb ze strumienia pokoju. W sektorze z `eliteTraits` rezerwacja zastępuje zwykły koszt gwarancji albo wybiera czempiona. Przed rozdziałem budżetu odejmujemy `threatCost × iloczyn costMult`. Rezerwacja wlicza się do limitu fali i limitu rodzaju. Osobna grupa z `traits` zachowuje jedną sztukę także po skalowaniu trudności i drużyny. Pula bazowa nadal zużywa swój strumień w dotychczasowej kolejności. Misja usuwa konfigurację z kopii sektora. Szczegóły w [opisie cech](eliteTraits.md).
