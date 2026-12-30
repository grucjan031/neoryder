# Generatory aren — ADR 0011 / D5

> **Stan od 28.12.2026:** generatory dawnych pokoi i dużych aren trybów usunięto razem z mapami.
> Opisy partii A–C i aren `arena*` niżej są historią; biblioteka `lib/` i kity `_runKit*` działają dalej.

`tools/arenas/` to narzędzie autorów map: czysty Node ESM, bez nowych zależności.
Nie jest częścią pętli gry. Generator eksportuje `default function generate()`,
która zwraca budowniczego. Zapisany JSON wykorzystuje istniejący `roomSchema`.
Deklaracje `.d.mts` umożliwiają użycie biblioteki w testach TypeScript.

## Budowniczy

```js
import { createArena, vec } from './lib/arena.mjs';
import { createPrimitives } from './lib/prims.mjs';

export default function generate() {
  const arena = createArena({
    id: 'arenaExample',
    name: 'Przykładowa arena',
    theme: 'neonStreet',
    weather: 'storm',
    seed: 'example-v1',
    bounds: { minX: 0, maxX: 340, minZ: 0, maxZ: 220 },
  });
  const p = createPrimitives(arena);
  // Podziel grunt na połączone prostokąty; pozostaw wcięcia i otwory wykopów.
  p.floor({ minX: 0, maxX: 340, minZ: 0, maxZ: 160 }, 0, 'asphalt');
  p.floor({ minX: 0, maxX: 220, minZ: 160, maxZ: 220 }, 0, 'paving');
  arena.roomMeta({ playerSpawn: vec(5, 0, 5), maxAlive: 12 });
  arena.point('A', vec(50, 0, 50), 4);
  arena.point('B', vec(180, 0, 80), 4);
  arena.point('C', vec(300, 0, 100), 4);
  // Dodaj ≥16 spawnów, 4–6 różnych stref i połączenia ≥3 poziomów.
  // Ten skrót nie stanowi kompletnej areny i celowo nie przejdzie check.
  return arena;
}
```

Jednostki: metry i radiany. `vec(x, y = 0, z = 0)` tworzy pozycję XYZ.
`Rect` zawsze ma `{ minX, maxX, minZ, maxZ }`, nie środek i wymiary.
`bounds` opisuje teren gry, nie całą oprawę za granicą.

| Metoda / pole                                                                           | Znaczenie                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `block({size, position, material?, rotation?, model?, instance?, walkable?, visible?})` | Dodaje collider i bryłę w formacie pokoju; pełne wymiary, środek bryły. Zwraca dodany blok.                                                                                                   |
| `decor(model, position, rotationY = 0, {scale?})`                                       | Model bez kolizji, zapisywany z polem `yaw`; pozycja przy podstawie modelu.                                                                                                                   |
| `light(position, color?, intensity?, range?, {flicker?})`                               | Światło; domyślnie ciepła biel, intensywność 30, zasięg 15 m.                                                                                                                                 |
| `spawn(position)`                                                                       | Dodaje zwykły spawn XZ (`room.spawnPoints`). Inna wysokość niż start gracza powoduje błąd.                                                                                                    |
| `arenaSpawn(position)`                                                                  | Dodaje spawn osobnej puli trybu `arena.spawnPoints` z wysokością (domyślnie y startu); wymagany przy spawnach na piętrach lub w wykopie (`spawnRing`).                                        |
| `point(id, position, radiusM = 4)`                                                      | Dodaje unikalny punkt A–E (`pointIdSchema`); inne identyfikatory to błąd.                                                                                                                     |
| `zone(name, rect, kind)`                                                                | Metadane raportu i SVG; `open`, `dense`, `interior`, `high`, `low`.                                                                                                                           |
| `arenaMeta(obj)`                                                                        | Scala pola `arena`, np. parametry nawigacji, taflę `water` i osobną pulę `spawnPoints`.                                                                                                       |
| `roomMeta(obj)`                                                                         | Ustawia np. `playerSpawn`, `doors`, `hazards`, `rainShelters`, `maxAlive`, oprawę. Nie nadpisuje id, geometrii, arena ani spawnPoints.                                                        |
| `rng()`                                                                                 | Deterministyczny PRNG [0,1) (`createRng(seed)`), zależny od seeda i kolejności wywołań; algorytm w sekcji „Determinizm”. Pole budowniczego `arena.rng` (funkcja), nie metoda wołana z `this`. |
| `metadata`                                                                              | `{seed, bounds, zones, warnings}`; nie trafia do JSON-u gry.                                                                                                                                  |
| `warn(code, message)`                                                                   | Dodaje ostrzeżenie narzędzia.                                                                                                                                                                 |
| `toRoom()`                                                                              | Zwraca niezależną kopię danych, z posortowanymi kluczami; nie wykonuje walidacji zod.                                                                                                         |
| `write(path)`                                                                           | Tworzy katalogi i zapisuje UTF-8, 2 spacje, LF, końcowy LF, stabilną kolejność kluczy.                                                                                                        |

Domyślne wartości `createArena`: `theme` `neonStreet`, `weather` `rain`, `seed` = `id`,
`type` `combat`. Domyślne metadane areny: `exclusive: true`, `batchCellM: 20`,
`navigationCellM: 1`, `navigationMaxRiseM: 0.35`, `navigationHeadroomM: 2`,
`navigationClearanceM: 0.8`. Start domyślnie 4 m od minimum X/Z, y=0.
Domyślne drzwi entry/exit są wpisami kontraktu pokoju przy rogach granic;
autor musi ustawić ich rzeczywiste pozycje przez `roomMeta({doors: [...]})`.
Budowniczy nie tworzy automatycznej podłogi ani granic.

## Prymitywy

Można używać `const p = createPrimitives(arena); p.floor(...)` albo nazwanych
eksportów `floor(arena, ...)`. Każdy wynik zawiera `blocks` lub `placements`;
podłogi dodatkowo `rect/y`, rampy `from/to/run/rise/angle`, schody
`count/stepRise/stepDepth`. Wymiary opisują geometrię, nie gabaryty kapsuły.

| Wywołanie                                                                                                                                            | Zachowanie                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slab({rect, y, holes, material, thickness?, walkable?, visible?})`                                                                                  | Strop z otworami: rozłączne prostokąty (`pieces`) pokrywające rect minus holes (`subtractRects` z `geometry.mjs`); szwy leżą na krawędziach otworów.                                                                                                                                                                                                                                                                         |
| `floor(rect, y, material, {thickness = 0.4, walkable = true, visible?})`                                                                             | Górna płaszczyzna dokładnie na y. Duże podłogi warto dzielić na komórki.                                                                                                                                                                                                                                                                                                                                                     |
| `wall(from, to, height, thickness, material, {openings})`                                                                                            | Podstawa pozioma. `openings: [{at, width, height, bottom = 0}]`; `at` w metrach od from, środek otworu. Zachowuje nadproże i pasy pod oknami. Otwory mogą na siebie nachodzić. Ściany osiowe nie mają zbędnego obrotu.                                                                                                                                                                                                       |
| `building({rect, height, floors = 1, wallMaterial, roofMaterial, doors, windows, interior, stairs, y = 0, roofAccessible = false, thickness = 0.4})` | Skorupa z płaskim dachem. `interior: true` dodaje podłogę i stropy co `height/floors`. Dach jest chodzony wyłącznie przy `roofAccessible`.                                                                                                                                                                                                                                                                                   |
| `hall({rect, height, mezzanine: {side, depth, y}, doors, roofTrussModel?, y?, wallMaterial?})`                                                       | Hala z otwartym wnętrzem, antresolą i schodami. Antresola przy dowolnej z czterech ścian; północ/południe mają otwór w płycie. Kratownice dekoracyjne co 8 m, bez colliderów.                                                                                                                                                                                                                                                |
| `ramp({from, to, width, material, thickness = 0.4, visible?})`                                                                                       | from/to leżą na górnej powierzchni, nie osi bryły. Długość i obrót z różnicy XYZ; uwzględnia odsunięcie środka o pół grubości wzdłuż normalnej. `visible: false` daje sam collider (np. pod modelem).                                                                                                                                                                                                                        |
| `stairs({from, to, width, stepRise = 0.2, stepDepth = 0.4, material, visible?})`                                                                     | Działa w obu kierunkach i przy opadaniu. Liczba stopni = ceil(wznios/stepRise), rzeczywisty wznios dzielony równo; stepDepth to minimalna głębokość. Zbyt krótki bieg jest błędem. Pierwszy stopień wystaje o jeden wznios nad from, ostatni kończy się dokładnie na to. Bieg wzdłuż X lub Z daje osiowe bryły bez obrotu (Z: zamienione wymiary), więc oba kierunki przechodzą nawigację; obrót Y tylko dla biegu ukośnego. |
| `bridge({from, to, width, y, railings = true, material, thickness = 0.3})`                                                                           | Pozioma płyta i osobne balustrady poza szerokością przejścia; otwarte końce. y określa górę płyty.                                                                                                                                                                                                                                                                                                                           |
| `containerStack({position, rotationY, layers, length: 20\|40, palette})`                                                                             | ISO: 6,058 / 12,192 × 2,591 × 2,438 m. `position` to podstawa stosu; modele i collidery, `instance: true`. Paleta: navy/olive/ochre/graphite, cykliczna według warstw. Zwraca `roofY`; wierzchy nie są automatycznie powierzchniami AI.                                                                                                                                                                                      |
| `fence({from, to, height, model?, thickness?, moduleM = 4, scale = 1})`                                                                              | Collider ściany; opcjonalne modele bez kolizji co `moduleM`, ze skalą `scale`, wtedy collider niewidoczny. Model musi pasować wymiarami do modułu. Przód modelu (+Z) jest po prawej stronie kierunku from→to.                                                                                                                                                                                                                |
| `pit({rect, depth, ramps, wallMaterial, y = 0})`                                                                                                     | Dno na y−depth i ściany z przerwami ramp. Grunt wokół musi mieć wycięty cały rect wykopu. Każda rampa ma `side`, `at` oraz zwykłe `from/to/width`; at oznacza środek przejścia w danej ścianie.                                                                                                                                                                                                                              |
| `quay({edge, waterSide, length, height, width = 6, material})`                                                                                       | edge to środek górnej krawędzi od strony wody; płyta rozwija się w głąb lądu, height w dół. north/south: długość X; east/west: długość Z. Nie tworzy wody ani modeli.                                                                                                                                                                                                                                                        |
| `safetyBoundary(polygon, height)`                                                                                                                    | Zamknięty obwód niewidocznych ścian, podstawy z XYZ wierzchołków. Zawsze ostrzega o ręcznej ocenie naturalnej granicy przed zabezpieczeniem.                                                                                                                                                                                                                                                                                 |
| `scatter({rect, models, count, minSpacing, rng, avoid, y = 0})`                                                                                      | Losuje pozycje i yaw, odstęp między środkami instancji w tym wywołaniu. `avoid` to prostokąty poszerzone o połowę minSpacing. Ograniczona liczba prób, ostrzeżenie gdy nie mieści count. Modele nie mają colliderów ani sprawdzanych gabarytów.                                                                                                                                                                              |

Boki: `north = minZ`, `south = maxZ`, `west = minX`, `east = maxX`.
Dla north/south `at` biegnie od minX, dla west/east od minZ.
Drzwi budynku/hali: `[{side, at, width, height = 3}]`.
Okna budynku: `[{side, at, width, height, bottom}]`, jako otwory bez szyb.
`windows` jest listą otworów, nie flagą generującą wzór elewacji.

`building.stairs: true | {width, stepRise, stepDepth, material}` wymaga wnętrza.
Klatka leży przy narożniku minX/minZ z odstępem 2 m od ścian; bieg wzdłuż +X,
powtarzany na piętrach. Generator wycina stropy nad całym biegiem, zachowuje
spocznik i kończy schody na ostatnim piętrze albo dostępnym dachu. Stopnie
tworzą cienką płytę schodkową, dzięki czemu kolejny bieg nie zatyka prześwitu.
Dla AI na siatce 1 m zalecane `stepDepth: 1` i szerokość ≥3 m; typowe krótsze
stopnie są trasą gracza i mogą nie przejść limitu wzniosu nawigacji.
Schody z `walkable: false` zachowują bryły i test limitów kontrolera,
ale nie są powierzchnią nawigacji AI. Używaj ich, gdy cel ma osobne
dojście po parterze lub rampie.
Hala domyślnie używa szerokości 3 m, wzniosu ≤0,2 m i głębokości ≥1 m.

```js
p.building({
  rect: { minX: 12, maxX: 48, minZ: 12, maxZ: 40 },
  height: 8,
  floors: 2,
  interior: true,
  doors: [{ side: 'south', at: 18, width: 5 }],
  stairs: { width: 3, stepDepth: 1 },
  roofAccessible: true,
});
p.ramp({ from: vec(0, 0, 70), to: vec(30, 6, 70), width: 5 });
```

## Determinizm

Wynik generatora (JSON i SVG) jest funkcją kodu generatora i seeda; w grze nie ma
losowania geometrii (JSON jest danymi statycznymi), a `Rng` z `src/core/rng.ts`
nie jest tu używany. `createRng(seed)` w `tools/arenas/lib/arena.mjs`:

- stan początkowy 2166136261, dla każdego znaku `seed` (iteracja po punktach
  kodowych, `charCodeAt(0)`): `stan = imul(stan XOR kod, 16777619) >>> 0` (FNV-1a);
- generator: `stan = (stan + 0x6d2b79f5) >>> 0`, `v = imul(stan XOR (stan>>>15), 1|stan)`,
  `v ^= v + imul(v XOR (v>>>7), 61|v)`, wynik `((v XOR (v>>>14)) >>> 0) / 2^32`
  (mulberry32). Każde wywołanie `rng()` przesuwa wspólny strumień budowniczego,
  więc zmiana kolejności lub liczby wywołań zmienia wszystkie dalsze wyniki.
- Seedy: `arenaConstructionSite` `construction-site-v1`, `arenaContainerPort`
  `terminal-0011`, `arenaFloodedDocks` `doki-0011`, `arenaOverpass`
  `overpass-adr0011-v1`, `arenaRailYard` `maglev-winter-1`, `arenaRooftops`
  `arena-rooftops-v2`, `arenaLibDemo` `arena-library-demo-v1`, `arenaPowerPlant`
  domyślny (`arenaPowerPlant`).
- `scatter`: do `max(100, count × 100)` prób; w każdej próbie kolejno `rng()` na X,
  `rng()` na Z (pozycja z `rect`, `y` stałe); próba odrzucana (bez dalszych
  losowań), gdy punkt leży w `avoid` poszerzonym o `minSpacing/2` albo bliżej niż
  `minSpacing` (XZ) od już umieszczonej instancji; przy akceptacji `rng()` wybiera
  model (`floor(r × liczba modeli)`), potem `rng()` daje `yaw = r × 2π`. Po
  wyczerpaniu prób ostrzeżenie `scatter-capacity`. Domyślny `minSpacing` 2 m.
- Generatory wołają `arena.rng` bezpośrednio (np. `arenaRooftops`, `arenaConstructionSite`,
  `arenaPowerPlant`), dlatego kolejność budowy stref jest częścią kontraktu seeda.
- `toRoom()`/`write()` sortują klucze obiektów alfabetycznie, pomijają `undefined`
  i zapisują `-0` jako `0`; liczby nieskończone/NaN są błędem.

## Walidacja i ograniczenia kontraktu

`checkArena(builder)` albo `checkArena(room, metadata)` zwraca
`{metrics, issues, errors, warnings}`. Każdy wpis ma severity/code/message
i opcjonalne details z pozycjami słupów. Błędy zatrzymują zapis JSON-u przez CLI.
Raport obejmuje:

- wymiary obwiedni (240–450 m w najdłuższej osi), powierzchnię ≥40 000 m²;
- obrys: błąd tylko gdy wypełnienie rzutu >90% **i** wydłużenie <1,3; strefy:
  błąd przy <4 strefach lub <4 rodzajach, ostrzeżenie `zone-count` przy >6;
- ≥3 płaskie poziomy odległe o ≥1 m; stopnie i rampy nie udają pięter;
- wysokie, wąskie bryły (≥3 m wysokości, szerokość i głębokość ≤3 m,
  smukłość ≥2), bez bryły opartej na ich wierzchu; lista pozycji;
- udział najczęstszego modelu ≤15% wśród instancji blocks.model + decor;
- 3–5 różnych punktów A–E, granice kół punktów/startu/spawnów/stref i ≥16 spawnów
  (liczone z `arena.spawnPoints`, a gdy ich brak z `room.spawnPoints` — nie sumowane).
  Rozmiar i powierzchnia (240–450 m; ≥ 40 000 m²) to ostrzeżenia tylko w trybie `demo`.

Powierzchnia jest **szacunkiem próbkowanym co 1 m**, z prześwitem nawigacji;
nakładające się płyty na tej samej wysokości liczy raz, przeszkody odejmuje,
piętra sumuje, nachylenie ramp uwzględnia. `sampleM` pozwala zagęścić pomiar.
Wypełnienie obrysu także opiera się na próbkach; małe szczeliny mogą zniknąć.
Raport nie dowodzi osiągalności wszystkich powierzchni: tę trzeba sprawdzić
przez `ArenaNavigation` i test przejścia kapsuły. Landmarki, osie widokowe,
tożsamość kolorystyczna, naturalność granic i budżety GPU wymagają review gry.
Wykrywanie słupów jest heurystyczne i może wskazać cienki komin lub maszt;
nie ma automatycznego ignorowania takich zgłoszeń.

Ograniczenia schematu/silnika:

- `room.spawnPoints` są XZ i walidator pokoju sprawdza je na wysokości startu
  (podłoga z wierzchem dokładnie na y startu, siatka 1 m bez ramp). Spawny
  na innych wysokościach idą wyłącznie do `arena.spawnPoints` (`arenaSpawn`).
- `freeModePosition` (punkty, spawny trybu) wymaga jednej bryły z wierzchem
  na wysokości punktu, która mieści całe koło: punkt nie może leżeć na szwie
  podłóg/stropów (np. krawędzi kawałka `slab`).
- Kontroler wrogów nie ma autostepu: wróg wchodzi po schodach tylko wtedy,
  gdy stopień jest niższy niż ok. 0,29 promienia kapsuły (0,3 m → ok. 0,085 m),
  inaczej potrzebuje rampy. Schody o typowym stopniu są trasą gracza.
- Światło niżej niż podłoga startu kładzie plamę na najwyższej bryle pod sobą;
  wyżej plama zostaje na wysokości startu (bez zmiany dla istniejących map).
- `validateLayout` w roomSchema używa płaskich, nieobróconych obwiedni na
  wysokości gracza. Nie potwierdza pięter; bryły obrócone mogą powodować
  konserwatywne odrzucenie poprawnej geometrii. Osiowe ściany generatora
  zapisują właściwe size XZ bez obrotu, co zachowuje tę walidację.
- `ArenaSurfaceNavigation` przyjmuje powierzchnie obrócone wokół X albo wokół Z
  (rampy wzdłuż osi Z i X, w obu kierunkach); rampa ukośna (obrót Y) jest
  poprawnym colliderem/renderem, ale generator ostrzega (`navigation-rotation`),
  a konstruktor nawigacji rzuca wyjątek dla `walkable` z obrotem Y lub X+Z naraz.
- Walidacja pokoju i `freeModePosition` używają nieobróconych wymiarów.
  Rekwizyt obrócony o 90° zapisuj jako dekorację z osiowym, niewidocznym
  colliderem o zamienionych wymiarach (wzorzec `placeModel` w
  `arenaConstructionSite.mjs`).
- Nachylenie kontrolera to 45°, autostep 0,35 m / minimalna szerokość 0,2 m
  (kopię tych limitów w narzędziu chroni test zgodności z tuning.ts).
  Rampa ostrzega również o wzniosie >navigationMaxRiseM na komórkę.
- Materiały są zamkniętym enumem `blockMaterialSchema`, nie dowolnym nowym
  id tekstury. Modele/dekoracje muszą istnieć w aktualnym katalogu assetów.
  Dekoracje mają tylko yaw i jednolitą skalę; nie mogą być colliderami.
- Seed, bounds i strefy nie mają pól w roomSchema; pozostają w generatorze
  i `metadata`, są konsumowane przy check/SVG, bez nowych pól kontraktu gry.
- CLI nie importuje TypeScript ani zod. Każdą nową arenę trzeba osobno
  objąć testem `roomSchema.parse` i nawigacji, tak jak demonstrację.

## Profil `run` i katalog `tools/arenas/run/`

Pokoje walki i elity zwykłego runu (`combat`/`elite`, losowane przez `RunScene.chooseRoom`)
są większe niż stare pokoje 16–40 m i mają odrębne motywy. Powstają z generatorów w
`tools/arenas/run/<id>.mjs`; JSON trafia do `src/data/rooms/<id>.json`, a rzut SVG do
`docs/arenas/run/<id>.svg`. Ręcznie pisanego JSON-u pokoju runu się nie zostawia.
Projekt i motywy 17 pokoi: `briefs/areny.md` (partie A, B, C).

### Kolizje i wyposażenie run1–run11

W tych generatorach `_fitBodies.mjs` stosuje lokalne bryły z `_bodyShapes.json`.
Kształty odtwarza `python tools/arenas/run/bakeBodyShapes.py <model> …`.
Środek i obrót bryły wynikają z pozycji, skali i kąta modelu. Po osadzeniu
rekwizytów przy ścianach wywołaj `fitBodies(k, opcje)`. Opcja `only` ogranicza
listę bloków, a `include` włącza wybrane modele współdzielone z innymi mapami.
Dekoracje wybiera lista `decor` lub funkcja `includeDecor`, np. tylko we wnętrzu
otwieranego sklepu S-05 na run2. Nie dodawaj ponownie brył tego samego mebla.
Ukryte bryły zatrzymują ciało. Trafienia pocisków sprawdza siatka modelu.
Widoczny blok może mieć rozmiar samego rdzenia, dlatego w testach mocowania
i pokrycia osłonami używaj wymiarów modelu.

Na run1 automat uzupełnia światło, na run10 koryguje blask ognisk.
Regały, balustrady, witryny i szafki dworca run9 nie są nośnikami dodatkowego
wyposażenia. Po zmianie geometrii sprawdź dojścia do mechanizmów oraz trasy
z punktu startu na obie strony przeszkód. [Audyt run1–run11](../maps/audyt-2026-12-29.md#run1run11)
opisuje przypadki do odtworzenia w grze.

### Kolizje i wyposażenie run12–run22

Studio run12 korzysta z `_fitBodies.mjs`. Przy stole prezenterskim kolizje
pochodzą z modelu dekoracji. Trybuna i rusztowanie mają osobne podpory.
Na run14–run22 `_bodyFit.mjs` po `bodyBlocks` rozpoznaje także obrócone
obwiednie. Trzeci argument `fitBodies` włącza dodatkowe modele tylko w danej
lokacji. Przy otwartych wnękach sprawdź wynik w przekroju. Regał run22 ma
na dole puste lewe pole i paletę z prawej. Bryły słupów, półek i ładunku
powstają w generatorze terminala, bo automatyczny podział wypełniał wnękę.

W klubie, metrze, krypcie i pustostanie wyposażenie rozmieszczają funkcje
poszczególnych map. Dodatkowy przebieg `finishRun` zastawiał m.in. drzwi wagonów
i tor regału archiwistki. Przy zmianach sprawdź również dojście wrogów
do kanap w lożach i po podnóżkach na stoły więzienne. W oceanarium dolny
pas za meduzami zasłania punkt posiłków. Przenosząc szafę filtra, przesuń
też zawór i źródło światła.

Testy regresji są w `tests/unit/mapAuditA3.test.ts`, a punkty kontrolne
do obejrzenia w `tests/e2e/mapWalk.spec.ts`. W trybie debug otwórz np.
`?scene=map-walk&map=run18&debug=1` i wpisz `tp 3.5 -10.3 0 -5 3.6`,
żeby obejrzeć dźwignię suwnicy na pomoście.
[Audyt run12–run22](../maps/audyt-2026-12-29.md#run12run22) zawiera
werdykty i wyniki sondy.

Na mapach `run23`–`run27` rozstaw mebli i źródeł światła pozostaje w generatorze
danej areny. Nie dodawaj tam kolejnego przebiegu `finishRun`. Może zastawić
przyciski, ekrany i dojścia. Własne przekroje stoisk, krzeseł i kasy
zostawiają przestrzeń nad ladami i siedziskami. Na run25 bryły paneli
powstają dopiero po wyborze ostatecznej okładziny, a na run27 obie warstwy
sterty gruzu są dostępne dla nawigacji. Zmiany sprawdzają
`mapAuditA4.test.ts` i [kadry kontrolne audytu](../maps/audyt-2026-12-29.md#run23run27-i-kamienna).

`checkArena(arena, metadata, { profile: 'run' })` (CLI wybiera go sam dla generatorów z
`run/`) zastępuje progi dużych aren (240–450 m, 40 000 m², ≥16 spawnów). Profil dużych
aren jest bez zmian. Progi (`RUN_PROFILE` w `lib/check.mjs`):

| Reguła                                                       | combat                                  | elite      |
| ------------------------------------------------------------ | --------------------------------------- | ---------- |
| najdłuższa oś obwiedni (`dimensions`)                        | 70–100 m                                | 90–130 m   |
| powierzchnia chodzenia (`walkable-area`)                     | ≥ 3 500 m²                              | ≥ 6 000 m² |
| strefy (`zones`)                                             | 3–5                                     | 3–5        |
| poziomy (`height-levels`)                                    | ≥ 2                                     | ≥ 3        |
| każdy poziom powyżej/poniżej startu ma rampę (`level-ramps`) | tak                                     | tak        |
| spawny (`spawn-count`)                                       | ≥ 10                                    | ≥ 14       |
| udział jednego modelu (`prop-share`)                         | ≤ 20%                                   | ≤ 20%      |
| linia start → wyjście (`straight-route`)                     | zablokowana ≥ 8 m i przecina ≥ 2 strefy | jw.        |

Sprawdzane nadal: wolnostojące słupy (`unsupported-pillars`), granice spawnów i stref.
Pominięte względem dużych aren: kwadratowy obrys, punkty A–E, rodzaje stref.
`level-ramps`: dla każdego poziomu z `measure.levels` (≠ poziom startu) musi istnieć
`walkable` blok obrócony wokół X lub Z, którego koniec górnej płaszczyzny leży w ±0,3 m
od tego poziomu; schody nie liczą się, bo wrogowie po nich nie chodzą. `straight-route`
próbkuje odcinek od `playerSpawn` do drzwi wyjścia co 0,5 m (bez ostatnich 2 m) i liczy
długość zajętą przez bryły o wysokości człowieka (górą > 1,2 m nad podłogą startu).
Metryki raportu mają dodatkowo `routeBlockedM` i `routeZones`.

### Kształt pokoju runu

- `createArena({ ..., exclusive: false })`: run losuje wyłącznie pokoje bez
  `arena.exclusive` (`RunScene.chooseRoom`), więc pole się pomija. Blok `arena` zostaje:
  jego `spawnRing` włącza w `RoomScene` statyczne batchowanie (`instance` i scalanie
  dekoracji, bez tego każdy blok to osobny obiekt) i wspinanie wrogów po niskich stopniach.
  Schemat wymaga 3–5 punktów A–E, więc generator podaje trzy; w runie nie mają znaczenia.
- Typ (`combat`/`elite`), `doors` (`entry` przy południowej ścianie, `exit` przy północnej,
  4 × 3 × 1 m w otworze muru), `director` (jak w starych pokojach: combat 3/2 żetony,
  elite 4/3), `maxAlive` (combat 9–10, elite 11–12) i `minSpawnDistance` ustawia
  `createRunRoom`/generator. `id` pokoju jest niezmienny (zapisy runów i dane sektora).
- `spawnPoints` (XZ, wysokość startu) leżą wyłącznie na gruncie; wyższe poziomy służą
  graczowi, wrogowie wchodzą tam rampami. Walidacja `roomSchema` sprawdza spawny na siatce 1 m
  od `playerSpawn`.
- Pogoda w polu `weather` (`src/data/weather/`), motyw `neonStreet`; neony i światła tylko
  z palety (bursztyn, zieleń, fiolet, błękit, ciepła biel). Test pilnuje zakazanych kolorów.

### Katalog

| Plik                          | Rola                                                                                                                                                                                                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run/_runKit.mjs`             | wspólny zestaw: `createRunRoom` (arena + drzwi + dyrektor), `mass` (elewacja), `deck` (dach/antresola z podłogą), `ramp`, `prop` (model z kolizją i rezerwacją rzutu), `face/faceNeon` (dodatki na elewacji), `lamp`, `perimeter` (mury z otworami na drzwi), `finish` (strefy, punkty, oprawa) |
| `run/<id>.mjs`                | generator pokoju; eksportuje też `shots` (widoki kontrolne)                                                                                                                                                                                                                                     |
| `run/_shots.mjs`              | zrzuty z gry: `node tools/arenas/run/_shots.mjs <katalog> <id>...` przy `npx vite --port 5192 --strictPort`                                                                                                                                                                                     |
| `run/_wallKit.mjs`            | `dressWall`: dekoracje i neony co kilka metrów wzdłuż ściany (zestawy `KITS`, `maxY` dla niskich budynków); gęsta oprawa ścian                                                                                                                                                                  |
| `tests/unit/arenaRun.test.ts` | testy profilu i aren partii A i B (alleyBackstreet, alleyCrossing, alleyMarket, alleyUnderpass, combatCorridor, combatFloodedTunnel, combatLaserYard, combatPillars, combatPlatforms)                                                                                                           |

Budowa: `node tools/arenas/build.mjs <id>` (generator z `run/` ma pierwszeństwo przed
głównym katalogiem) albo `node tools/arenas/build.mjs --run` dla wszystkich z `run/`.
Wynik CLI dla runu zawiera liczbę bloków i świateł oraz metryki trasy.

### Wzorzec dla kolejnych pokoi (z partii A)

- Najpierw rzut: obwiednia, strefy, trasa start → wyjście, landmark. Dopiero potem rekwizyty.
- Wszystkie krawędzie podłóg i końce ramp na liczbach całkowitych. Złącze rampy z płytą
  na połowie metra (środek komórki nawigacji) psuje `ArenaSurfaceNavigation`: poziom jest
  nieosiągalny mimo poprawnego colliderów. Rampa o spadku ≤ 0,35 (wznios/długość).
- Pasarele i dachy muszą mieć szerokość ≥ 4–5 m: osłona w środku zwęża korytarz poniżej
  `navigationClearanceM` (0,8 m z każdej strony) i zamyka trasę AI. Osłony na wąskich
  pasarelach pomijamy.
- Filary i inne wolnostojące bryły rejestruj w `k.reserve`; `k.prop` i `k.spawn` ostrzegają,
  gdy rekwizyt lub spawn leży w rzucie bryły albo bliżej niż 1 m od niej. Ostrzeżenia generatora
  są błędami w teście.
- `prop` z modelem 90° to dekoracja z niewidocznym, osiowym colliderem o zamienionych wymiarach.
- Udział modelu: lampy (`city_street_lamp`) i tory też liczą się do `prop-share`; urozmaicaj
  modele osłon i dekoracji.
- Dach/ceilings: spód dachu równo z wierzchem kolumn (kolumny są wtedy „podparte” dla testu słupów).
- Pokoje użyte w misjach (`src/data/missions/*.json`, `fixedNodes[].roomId`) mają cele o stałych
  współrzędnych: m01 stawia maszty w `alleyCrossing` i `alleyMarket` w (0, 0, 0) (strefa 1,6 m,
  strażnicy w promieniu 3 m, `helix` +1,5 m), więc środek areny musi zostać wolnym gruntem.
  Test `arenaRun.test.ts` sprawdza to dla każdego pokoju z `fixedNodes`; przy kolejnych partiach
  sprawdź misje (`combatYard` ma maszt 3 i wyjście w m01).
- Testy stare, związane z geometrią pokoju, trzeba dostosować: `rainShelters.test.ts` (punkt pod dachem
  = środek strefy) i `roomStaticBatch.test.ts` (alleyMarket przeszedł na ścieżkę areny z instancjami).
- Hazardy (`electric_field`, `laser_gate`) muszą leżeć w całości na podłodze z wierzchem na poziomie startu (`validateLayout`): nie stawiaj ich na dnie rowu ani na dachach; odstęp od spawnów ≥ 1 m.
- Stary Szturm (`assault.json`, `roomId: combatCorridor`) ma stałe współrzędne stacji i spawnów (|x| ≤ 7, z −15…13); `combatCorridor` zostawia tam wolną podsypkę torów bez wagonów i słupów.
- Modele z innych zestawów (`port_*`, `dock_*`, `hw_*`, `rail_*`, `roof_*`) wymagają wpisu w `SIZE` (`Object.assign(SIZE, …)` w generatorze) albo `deco` z niewidocznym colliderem; punkt odniesienia modelu nie zawsze jest środkiem AABB (patrz `docs/assets.md`).
- Poziomy z `tp ... floorY` w `_shots.mjs`: nie teleportuj na rampę ani w bryłę.

## Jak dodać arenę

1. Dodaj `tools/arenas/<id>.mjs` z default generate i stałym seedem. Zbuduj
   naturalny obrys, strefy, landmarki i drogi między poziomami.
2. Uruchom `node tools/arenas/build.mjs <id>`. Bez błędów zapisze
   `src/data/rooms/<id>.json` i `docs/arenas/<id>.svg`. Przy błędach zapisuje
   tylko SVG do analizy, pozostawiając wcześniejszy JSON nietknięty.
3. Sprawdź rzut, test zod, ścieżki do punktów i test kapsuły. Zmiany seeda
   i kolejności wywołań rng zmieniają rozrzut, więc wymagają ponownego review.
4. Uruchom `npm run check` i `npm run e2e`. Dołącz JSON/SVG do PR oraz opis
   ręcznego przejścia i obserwacji feel. Podpięcie do trybu pozostaje zadaniem
   autora areny zgodnie z kontraktem i etapem roadmapy.

`node tools/arenas/build.mjs --all` uruchamia alfabetycznie wyłącznie
generatory `.mjs` z głównego katalogu tools/arenas (bez lib i build).
Kod wyjścia !=0 oznacza błędy dowolnego generatora; pozostałe są sprawdzane.
Komenda działa również spoza katalogu repozytorium, jeśli wskazać ścieżkę CLI.

`arenaLibDemo` ma sztywno wyznaczony wyjątek: wynik JSON i SVG trafiają
**wyłącznie do tests/fixtures/**. Nie rejestruje pokoju ani sceny gry.
W trybie demo tylko wymagania skali/powierzchni są ostrzeżeniami;
wszystkie pozostałe reguły pozostają błędami. Bez `{demo: true}` check
odrzuci tę małą mapę zgodnie z ADR. Nie należy używać demo do aren gry.

## Jak czytać SVG i sprawdzić w 30 sekund

```powershell
node tools/arenas/build.mjs arenaLibDemo
npx vitest run tests/unit/arenaLib.test.ts
```

Otwórz `tests/fixtures/arenaLibDemo.svg` w przeglądarce. W pierwszych sekundach
sprawdź wcięcie L w prawym dolnym rogu, wykop po prawej, dwa wnętrza,
pomost ze schodami, strefy i rozproszone spawny. Każdy prymityw występuje
w tym generatorze; dojście na piętra budynku oraz cztery warianty antresoli
mają test `ArenaNavigation`.

Północ jest u góry (−Z), +X w prawo. Siatka ma 10 m, skala 50 m.
Bryły są rysowane od niskich do wysokich: granat → zieleń → bursztyn.
Zielony obrys oznacza `walkable`, cienki szary pozostałe collidery,
przerywany obrys niewidoczne zabezpieczenia. Podpowiedź po najechaniu
podaje materiał/model i wysokość. Strefy mają podpisy nazwa/rodzaj;
okręgi A–E pokazują promień punktu, × to spawny, △ START to gracz,
małe kropki to dekoracje. Dach może zasłaniać wnętrze w rzucie z góry;
SVG nie jest przekrojem i nie zastępuje testu kolizji ani wizyty w grze.
Kolory mapy są legendą analityczną, a nie paletą materiałów świata.

### Partia C (podstacja, magazyn, złomowisko i pięć elit)

Generatory `run/combatSubstation`, `combatWarehouse`, `combatYard` (combat) oraz `eliteChemPlant`,
`eliteCourtyard`, `eliteFoundry`, `eliteHall`, `plazaHolo` (elite) używają `run/_runKitC.mjs` (dodatek do
`_runKit.mjs`, który zostaje bez zmian): rozmiary kolejnych modeli (`SIZE`), `track` (zapis bloków i obrysów
ramp), `blockedAt`/`onFloor`, `scatter` (rekwizyty z kolizją rozsiewane z rng areny, z odstępem od brył,
dróg wejścia/wyjścia i stref `avoid`), `spawns` (korekta spawnu do wolnego gruntu, margines od hazardów),
`dressFace`/`dressPerimeter`/`wallSets`/`tower` (okładzina ścian co kilka metrów: żaluzje, rury, drzwi, ekrany,
klimatyzatory, neony, naklejki ścienne sprawdzane względem bloku-nośnika) i `wallDecal`.
Testy partii: `tests/unit/arenaRunC.test.ts` (kopia testów pokoi z `arenaRun.test.ts`, osobny plik, by nie
kolidować z partią B). `roomStaticBatch.test.ts` mierzy batchowanie na pokojach runu (jeden korzeń `static-world`,
budżet siatek `RUN_SCENE_MESH_BUDGET`). Cele misji: `combatYard` (M01: maszt 3 w (0, 0), właz w (10, 0)) i
`combatWarehouse` (M03: terminal w (0, 0), brama w (0, −10), wartownicy w (±9, −6) i (0, −4)) mają te punkty na
wolnym gruncie; beczki `warehouse-*` zostały w ładowni na dawnych współrzędnych.
